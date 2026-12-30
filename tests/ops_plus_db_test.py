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

# shared files
# like Supabase: signed-in users reach storage.objects, limited by its policies (local copy setup)
sql("grant usage on schema storage to authenticated; grant select, insert, update, delete on storage.objects to authenticated")
sql("delete from ops_files where title like 'T %%'; delete from storage.objects where bucket_id='ops-files'")
check('The private ops-files storage exists', sql("select public from storage.buckets where id='ops-files'")[0][0] is False)
f=as_(ADM2,"insert into ops_files(title,kind,version,path,locked_by) values ('T Q1 budget','upload',9,'x/evil.pdf',%s) returning id::text",OWNER)[0][0]
row=sql("select version,path,locked_by from ops_files where id=%s",f)[0]
check('A new file cannot fake its version, location or lock', row==(0,None,None), row)
def put(uid,path):
    as_(uid,"insert into storage.objects(bucket_id,name) values ('ops-files',%s)",path)
put(ADM2,f+'/1-budget.xlsx')
v=rpc(ADM2,'ops_file_version',f,f+'/1-budget.xlsx','budget.xlsx','application/vnd.ms-excel',1200,'')
check('Recording an upload makes version 1', v==1 and sql("select path from ops_files where id=%s",f)[0][0]==f+'/1-budget.xlsx')
check('An upload that never arrived is refused', 'did not arrive' in err(ADM2,"select public.ops_file_version(%s,%s,'a','b',1,'')",f,f+'/2-missing.xlsx'))
check('A file cannot point outside its own folder', 'Wrong file location' in err(ADM2,"select public.ops_file_version(%s,'other/x.pdf','a','b',1,'')",f))
as_(ADM2,"update ops_files set path='hack', version=99, locked_by=%s where id=%s",OWNER,f)
check('Location, version and lock cannot be changed directly', sql("select version,path from ops_files where id=%s",f)[0]==(1,f+'/1-budget.xlsx'))
before=sql("select updated_by::text, updated_at from ops_files where id=%s",f)[0]
rpc(ADM2,'ops_file_lock',f,True)
check('Taking the lock does not count as an update', sql("select updated_by::text, updated_at from ops_files where id=%s",f)[0]==before)
check('"I am editing this" locks the file to that admin', sql("select locked_by::text from ops_files where id=%s",f)[0][0]==ADM2)
put(OWNER,f+'/2-owner.xlsx')
check('The owner can still upload over a lock (to unblock the team)', rpc(OWNER,'ops_file_version',f,f+'/2-owner.xlsx','budget.xlsx','x',1300,'fixed totals')==2)
check('A new version releases the lock', sql("select locked_by from ops_files where id=%s",f)[0][0] is None)
rpc(OWNER,'ops_file_lock',f,True)
e=err(ADM2,"select public.ops_file_lock(%s,true)",f)
check('Someone else cannot take a file another admin is editing', 'locked' in e, e)
put(ADM2,f+'/3-adm.xlsx')
check('...nor upload a new version over the lock', 'locked' in err(ADM2,"select public.ops_file_version(%s,%s,'b','x',1,'')",f,f+'/3-adm.xlsx'))
sql("select set_config('ops.file_internal','1',false), (select 1 from (select 1) x); update ops_files set locked_at=now()-interval '25 hours' where id=%s",f)
check('A lock older than 24 hours no longer blocks', rpc(ADM2,'ops_file_version',f,f+'/3-adm.xlsx','budget.xlsx','x',1,'')==3)
check('Every version is kept with who uploaded it', [r[0] for r in sql("select uploaded_by::text from ops_file_versions where file_id=%s order by version",f)]==[ADM2,OWNER,ADM2])
check('Non-admins cannot see files or their versions', (as_(STU,"select count(*) from ops_files") or [[0]])[0][0]==0 and (as_(STU,"select count(*) from ops_file_versions") or [[0]])[0][0]==0)
check('Non-admins cannot upload into ops-files', bool(err(STU,"insert into storage.objects(bucket_id,name) values ('ops-files',%s)",f+'/x.pdf')))
check('Non-admins cannot read stored files', (as_(STU,"select count(*) from storage.objects where bucket_id='ops-files'") or [[0]])[0][0]==0)
lk=as_(OWNER,"insert into ops_files(title,kind,url) values ('T Budget in Google Sheets','link','https://docs.google.com/spreadsheets/d/abc/edit') returning id::text")[0][0]
check('A Google Drive link can be shared', bool(lk))
check('Links must be https', bool(err(OWNER,"insert into ops_files(title,kind,url) values ('T bad','link','javascript:alert(1)')")))
put(OWNER,lk+'/x.pdf')
check('Links have no uploaded versions', 'no versions' in err(OWNER,"select public.ops_file_version(%s,%s,'a','b',1,'')",lk,lk+'/x.pdf'))
check('A secondary admin cannot remove the owner\'s stored copies', (as_(ADM2,"delete from storage.objects where bucket_id='ops-files' and name=%s returning 1",lk+'/x.pdf') or [])==[])
as_(OWNER,"insert into ops_messages(ref_type,ref_id,body) values ('file',%s,'Please check the totals')",f)
check('Files can have comments', sql("select count(*) from ops_messages where ref_type='file'")[0][0]==1)
check('A secondary admin cannot delete the owner\'s file', (as_(ADM2,"delete from ops_files where id=%s returning 1",lk) or [])==[])
check('Deleting a file removes its version list too', (as_(ADM2,"delete from ops_files where id=%s returning 1",f) or [])==[(1,)] and sql("select count(*) from ops_file_versions where file_id=%s",f)[0][0]==0)
fa=[r[0] for r in sql("select verb from ops_activity where ref_type='file' order by id")]
check('The activity feed records new files and new versions', {'created','version','deleted'} <= set(fa), fa)
sql("delete from ops_files where title like 'T %%'; delete from storage.objects where bucket_id='ops-files'")

acts=[r[0] for r in sql("select verb from ops_activity order by id")]
check('The activity feed records what happened', {'created','status:done','edited','resolved','deleted'} <= set(acts), acts)
sql("delete from ops_messages; delete from ops_tasks; delete from ops_goals; delete from ops_points; delete from ops_activity; delete from ops_docs where title like 'T %%'")
bad=[l for l,ok in results if not ok]; print(f"\n{len(results)-len(bad)}/{len(results)} passed"); sys.exit(1 if bad else 0)
