"""Operations Plus: the admins' shared workspace. Run against a LOCAL copy only."""
import sys
sys.argv=[sys.argv[0]]
exec(open(__file__.replace('ops_plus_db_test.py','lms_db_test.py')).read().split('# ---------- setup')[0])
OWNER='11111111-1111-1111-1111-111111111111'
ADM2=sql("select user_id::text from admins where role='admin' limit 1")[0][0]
def err(uid,q,*a):
    try: as_(uid,q,*a); return ''
    except Exception as e: return str(e).split('\n')[0]
sql("delete from ops_messages; delete from ops_tasks; delete from ops_goals; delete from ops_points; delete from ops_activity; delete from ops_docs where title like 'T %%'")

team=rpc(ADM2,'ops_team')
check('Every admin sees the team (owner and admins)', len(team)>=2 and any(t['role']=='owner' for t in team), team)
check('Someone who is not an admin gets no team list', rpc(STU,'ops_team') is None)

g=as_(ADM2,"insert into ops_goals(title,area,start_date,target_date,status) values ('T Launch EstemGIS','gis','2027-01-01','2027-03-31','on_track') returning id::text")[0][0]
check('A secondary admin can create a goal', bool(g))
check('The goal records who made it (cannot be faked)', sql("select created_by::text from ops_goals where id=%s",g)[0][0]==ADM2)
spoof=as_(ADM2,"insert into ops_tasks(title,created_by) values ('T spoof',%s) returning created_by::text",OWNER)[0][0]
check('Nobody can create a task in someone else\'s name', spoof==ADM2)
t=as_(OWNER,"insert into ops_tasks(title,goal_id,assignee,priority,due_date) values ('T Write the MASDAP guide',%s,%s,'high','2027-01-15') returning id::text",g,ADM2)[0][0]
check('The owner can assign a task to a secondary admin', sql("select assignee::text from ops_tasks where id=%s",t)[0][0]==ADM2)
as_(ADM2,"update ops_tasks set status='done' where id=%s",t)
check('Finishing a task records when it was done', sql("select completed_at is not null from ops_tasks where id=%s",t)[0][0] is True)
as_(ADM2,"update ops_tasks set status='doing' where id=%s",t)
check('Reopening clears the finish time', sql("select completed_at is null from ops_tasks where id=%s",t)[0][0] is True)
check('Ordinary signed-in people cannot see tasks', (as_(STU,"select count(*) from ops_tasks") or [[0]])[0][0]==0)
check('Ordinary signed-in people cannot add tasks', bool(err(STU,"insert into ops_tasks(title) values ('T hack')")))
c=conn(); cur=c.cursor(); cur.execute("set role anon")
try: cur.execute("select count(*) from ops_tasks"); anon=False
except Exception: anon=True
c.close()
check('Visitors cannot read Operations Plus at all', anon)

# plans
d=as_(OWNER,"insert into ops_docs(title,body) values ('T Plan','v1') returning id::text")[0][0]
r=rpc(ADM2,'ops_save_doc',d,'T Plan','v2 by admin',1)
check('Saving a plan bumps the version', r['version']==2)
e=err(OWNER,"select public.ops_save_doc(%s,'T Plan','owner edit on old copy',1)",d)
check('Saving over someone else\'s newer save is stopped (conflict)', 'conflict' in e, e)
r=rpc(OWNER,'ops_save_doc',d,'T Plan','owner keeps mine',1,True)
check('...unless they choose to keep their own version', r['version']==3)
check('Every earlier version is kept in the history', sql("select count(*) from ops_doc_versions where doc_id=%s",d)[0][0]==2)
check('History cannot be changed by hand', bool(err(ADM2,"insert into ops_doc_versions(doc_id,version,title,body) values (%s,9,'x','y')",d)))
check('Non-admins cannot save plans', 'Only admins' in err(STU,"select public.ops_save_doc(%s,'x','y',3)",d))

# points
p=as_(ADM2,"insert into ops_points(kind,title,pinned) values ('decision','T Use UTM 36S for all client maps',true) returning id::text")[0][0]
as_(OWNER,"update ops_points set resolved=true where id=%s",p)

# chat
as_(ADM2,"insert into ops_messages(body) values ('Hello team')")
as_(OWNER,"insert into ops_messages(ref_type,ref_id,body) values ('task',%s,'On it?')",t)
check('Team chat and task comments are stored', sql("select count(*) from ops_messages")[0][0]==2)
check('A message is always posted under your own name', bool(err(ADM2,"insert into ops_messages(body,author_id) values ('fake',%s)",OWNER)) or sql("select count(*) from ops_messages where author_id=%s and body='fake'",OWNER)[0][0]==0)
mid=sql("select id::text from ops_messages where body='Hello team'")[0][0]
check('Admins cannot edit each other\'s messages', (as_(OWNER,"update ops_messages set body='changed' where id=%s returning 1",mid) or [])==[])
as_(ADM2,"update ops_messages set body='Hello team!' where id=%s",mid)
check('Editing your own message marks it edited', sql("select edited_at is not null from ops_messages where id=%s",mid)[0][0] is True)
check('The owner may delete any message', (as_(OWNER,"delete from ops_messages where id=%s returning 1",mid) or [])==[(1,)])

# deleting
check('A secondary admin cannot delete the owner\'s task', (as_(ADM2,"delete from ops_tasks where id=%s returning 1",t) or [])==[])
check('The owner can delete any task', (as_(OWNER,"delete from ops_tasks where id=%s returning 1",t) or [])==[(1,)])

acts=[r[0] for r in sql("select verb from ops_activity order by id")]
check('The activity feed records what happened', {'created','status:done','edited','resolved','deleted'} <= set(acts), acts)
sql("delete from ops_messages; delete from ops_tasks; delete from ops_goals; delete from ops_points; delete from ops_activity; delete from ops_docs where title like 'T %%'")
bad=[l for l,ok in results if not ok]; print(f"\n{len(results)-len(bad)}/{len(results)} passed"); sys.exit(1 if bad else 0)
