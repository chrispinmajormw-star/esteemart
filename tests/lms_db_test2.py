"""Phase 2 backend tests: live classes, notifications, announcements, discussions, dashboard, reminders."""
import json, sys
sys.argv=[sys.argv[0]]
exec(open(__file__.replace('lms_db_test2.py','lms_db_test.py')).read().split('# ---------- setup')[0])
from datetime import datetime, timedelta, timezone
iso=lambda dt: dt.astimezone(timezone.utc).isoformat()
now=datetime.now(timezone.utc)
STU2='5a000000-0000-0000-0000-000000000005'
sql("select set_config('request.uid',%s,false)",ADMIN)
sql("update lms_courses set status='published' where course_id=%s",C)
for t in ['lms_notifications','lms_reminders_sent','lms_announcements','lms_posts','lms_threads']: sql(f"delete from {t}")
sql("delete from lms_items where course_id=%s and kind='live'",C)
sql("update lms_items set archived=false where course_id=%s",C)
sql("delete from lms_items where course_id=%s and title like '%%(copy)%%'",C)
sql("update lms_items set blocks='[]', settings='{\"min_watch_pct\":0}' where course_id=%s and kind='lesson'",C)
sql("update lms_items set settings = settings - 'attempts' - 'allow_retake_after_pass' where course_id=%s and kind='quiz'",C)
sql("delete from lms_questions where course_id=%s and type='essay'",C)
sql("update lms_reminder_runs set ran_at=null")
mod=sql("select id::text from lms_modules where course_id=%s order by position limit 1",C)[0][0]
def notes(uid): return rpc(uid,'lms_my_notifications',20)
# ---- live class ----
start=now+timedelta(hours=3)
live=as_(INST,"insert into lms_items(course_id,module_id,kind,title,position,mandatory,settings) values (%s,%s,'live','Week 1 live Q&A',99,false,%s) returning id::text",
         C,mod,json.dumps({'provider':'google_meet','url':'https://meet.google.com/abc-defg-hij','starts_at':iso(start),'duration_min':60,'join_opens_min':15}))[0][0]
n=notes(STU)
check('Scheduling a live class notifies enrolled students', any('Live class scheduled' in x['title'] for x in n['items']) and n['unread']>=1)
check('Instructor does not get the student notification', not any('Live class scheduled' in x['title'] for x in notes(INST)['items']))
o=rpc(STU,'lms_outline',C); li=[x for m in o['modules'] for x in m['items'] if x['id']==live][0]
check('Live class is open to students whatever their progress', li['unlocked'])
it=rpc(STU,'lms_open_item',live)
check('Meeting link is hidden from students before joining opens', 'url' not in it['settings'] and it['settings']['join']['open'] is False)
check('Instructor sees the meeting link', rpc(INST,'lms_open_item',live)['settings'].get('url','').startswith('https://meet'))
expect_error('Student cannot join 3 hours early',STU,'lms_join_live',live,contains='Joining opens at')
expect_error('A visitor who has not paid cannot join',OUT,'lms_join_live',live,contains='not enrolled')
as_(INST,"update lms_items set settings = settings || %s where id=%s",json.dumps({'starts_at':iso(now+timedelta(minutes=10))}),live)
check('Moving a class notifies students', any('Live class moved' in x['title'] for x in notes(STU)['items']))
it=rpc(STU,'lms_open_item',live)
check('Within 15 minutes of the start the link is available', it['settings']['join']['open'] and it['settings'].get('url'))
r=rpc(STU,'lms_join_live',live); check('Student joins and gets the meeting link', r['url']=='https://meet.google.com/abc-defg-hij')
check('Joining records attendance', sql("select status from lms_progress where user_id=%s and item_id=%s",STU,live)[0][0]=='completed')
as_(INST,"update lms_items set settings = settings || '{\"status\":\"cancelled\"}' where id=%s",live)
check('Cancelling notifies students', any('cancelled' in x['title'] for x in notes(STU)['items']))
expect_error('Cancelled class cannot be joined',STU2,'lms_join_live',live,contains='cancelled')
as_(INST,"update lms_items set settings = (settings - 'status') || '{\"recording_url\":\"https://youtu.be/dQw4w9WgXcQ\"}' where id=%s",live)
check('Adding a recording notifies students', any('Recording available' in x['title'] for x in notes(STU)['items']))
# ---- reminders ----
as_(INST,"update lms_items set settings = settings || %s where id=%s",json.dumps({'starts_at':iso(now+timedelta(hours=20))}),live)
sql("delete from lms_notifications")
sql("update lms_reminder_runs set ran_at=null")
asg=sql("select id::text from lms_items where course_id=%s and kind='assignment' order by title limit 1 offset 1",C)[0][0]
sql("update lms_items set settings = settings || %s where id=%s",json.dumps({'due_at':iso(now+timedelta(hours=30))}),asg)
notes(STU2)  # opening the bell runs the reminders
n2=notes(STU2)['items']
check('Live class reminder sent the day before', any(x['title'].startswith('Tomorrow: Week 1 live') for x in n2))
check('Deadline reminder sent to students who have not submitted', any(x['title'].startswith('Deadline soon') for x in n2))
sql("update lms_reminder_runs set ran_at=null"); notes(STU2)
check('Reminders are not sent twice', sum(1 for x in notes(STU2)['items'] if x['title'].startswith('Tomorrow: Week 1')) == 1)
# ---- results and feedback ----
qz=sql("select i.id::text from lms_items i join lms_modules m on m.id=i.module_id where i.course_id=%s and i.kind='quiz' order by m.position limit 1",C)[0][0]
sql("delete from lms_attempts where user_id=%s",STU2); sql("delete from lms_progress where user_id=%s and item_id<>%s",STU2,live)
first4=[r[0] for r in sql("select i.id::text from lms_items i join lms_modules m on m.id=i.module_id where i.course_id=%s and i.kind='lesson' and not i.archived order by m.position,i.position limit 4",C)]
for l in first4: rpc(STU2,'lms_open_item',l); rpc(STU2,'lms_complete_lesson',l)
s=rpc(STU2,'lms_start_quiz',qz); rpc(STU2,'lms_submit_quiz',s['attempt_id'],json.dumps({}))
check('Failing a quiz sends a "not passed yet" notification', any(x['kind']=='failed' and 'Not passed yet' in x['title'] for x in notes(STU2)['items']))
s=rpc(STU2,'lms_start_quiz',qz); a={q['id']:('b' if q['type']=='single' else True) for q in s['questions']}
r=rpc(STU2,'lms_submit_quiz',s['attempt_id'],json.dumps(a))
check('Passing sends a result notification', r['passed'] and any(x['kind']=='result' and x['title'].startswith('Passed') for x in notes(STU2)['items']))
a1=sql("select i.id::text from lms_items i join lms_modules m on m.id=i.module_id where i.course_id=%s and i.kind='assignment' and not i.archived order by m.position,i.position limit 1",C)[0][0]
sql("delete from lms_submissions where user_id=%s",STU2)
rpc(STU2,'lms_submit_work',a1,'Brief','',json.dumps([]))
check('New work notifies the course instructor', any(x['kind']=='marking' for x in notes(INST)['items']))
sub=sql("select id::text from lms_submissions where user_id=%s",STU2)[0][0]
rpc(INST,'lms_grade_work',sub,74,'Good work.','grade',json.dumps({}))
check('Marking notifies the student with the score', any(x['kind']=='feedback' and '74/100' in x['title'] for x in notes(STU2)['items']))
# ---- announcements ----
as_(INST,"insert into lms_announcements(course_id,title,body) values (%s,'Week 2 starts Monday','<p>Read module 2 first.</p>')",C)
check('Announcement notifies students', any(x['kind']=='announcement' for x in notes(STU)['items']))
check('Students read announcements', as_(STU,"select count(*) from lms_announcements where course_id=%s",C)[0][0]==1)
check('Non-enrolled users cannot read them', as_(OUT,"select count(*) from lms_announcements where course_id=%s",C)[0][0]==0)
try: as_(STU,"insert into lms_announcements(course_id,title) values (%s,'hack')",C); ok=False
except Exception: ok=True
check('Students cannot post announcements', ok)
# ---- discussions ----
t=rpc(STU,'lms_new_thread',C,None,'How do I reproject a layer?','I get an error when I export.')
check('Student question notifies the instructor', any('New question' in x['title'] for x in notes(INST)['items']))
expect_error('Non-enrolled user cannot post',OUT,'lms_new_thread',C,None,'Spam title','x',contains='Only students and instructors')
rpc(STU2,'lms_reply',t,'Same problem here.')
rpc(INST,'lms_reply',t,'Use Export → Save Features As and choose the CRS.')
check('Instructor reply marks the question answered', sql("select answered, post_count from lms_threads where id=%s",t)[0]==(True,2))
check('Asker and other repliers are notified of the instructor reply', any('Your instructor replied' in x['title'] for x in notes(STU)['items']) and any('Your instructor replied' in x['title'] for x in notes(STU2)['items']))
expect_error('Students cannot moderate',STU2,'lms_moderate','thread',t,'lock',contains='Only the course instructor')
rpc(INST,'lms_moderate','thread',t,'lock')
expect_error('Locked discussion refuses student replies',STU2,'lms_reply',t,'more',contains='locked')
p2=sql("select id::text from lms_posts where thread_id=%s and author_role='student' and user_id=%s",t,STU2)[0][0]
rpc(INST,'lms_moderate','post',p2,'hide')
check('Hidden posts disappear for other students', as_(STU,"select count(*) from lms_posts where thread_id=%s",t)[0][0]==1)
check('The author still sees their hidden post', as_(STU2,"select count(*) from lms_posts where thread_id=%s",t)[0][0]==2)
# rate limit
try:
    for k in range(8): rpc(STU2,'lms_new_thread',C,None,f'Question number {k}','x')
    ok=False
except Exception as e: ok='very quickly' in str(e)
check('Posting is rate limited', ok)
# ---- dashboard ----
d=rpc(STU2,'lms_dashboard')
mine=[c for c in d['courses'] if c['course_id']==C][0]
check('Dashboard: real progress and the next step', mine['done']>=6 and mine['next'] is not None)
check('Dashboard: upcoming live class', any(x['item_id']==live for x in d['live']))
check('Dashboard: deadline for unsubmitted work', any(x['item_id']==asg for x in d['deadlines']))
check('Dashboard: quiz results and feedback', len(d['results'])>=2 and any(f['score']==74 for f in d['feedback']))
check('Dashboard: announcements and history', len(d['announcements'])==1 and len(d['history'])>=6)
check('Dashboard: failed quizzes needing review are listed only until passed', all(x['item_id']!=qz for x in d['to_review']))
rpc(STU2,'lms_mark_read',None); check('Mark all read', notes(STU2)['unread']==0)
check('Students only see their own notifications', as_(STU,"select count(*) from lms_notifications where user_id<>%s",STU)[0][0]==0)
expect_error('Students cannot run reminders directly',STU,'lms_send_reminders',contains='')
sched=rpc(INST,'lms_live_schedule',C); check('Instructor live schedule lists the class', len(sched)==1)
# phase-1 behaviour still intact
o=rpc(STU2,'lms_outline',C); flat=[x for m in o['modules'] for x in m['items']]
check('Live classes never block the next step (not required)', flat[0]['unlocked'])
print(f"\n{sum(1 for _,ok in results if ok)}/{len(results)} passed")
