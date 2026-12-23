# Run: pip install psycopg2-binary; set DSN below to a LOCAL copy of the database (never the live one).
"""LMS backend tests: run against a Postgres that has the estemsol schema + lms.sql + lms-curriculum.sql.
Each check runs as a real signed-in role (RLS applies), like the website does."""
import psycopg2, json, sys
DSN="host=/tmp/pg port=5544 dbname=t user=postgres"
C='qgis-open-source-geographic-information-systems'
ADMIN='11111111-1111-1111-1111-111111111111'
INST='1a000000-0000-0000-0000-000000000001'   # instructor on this course
INST2='1a000000-0000-0000-0000-000000000002'  # instructor on another course
STU='5a000000-0000-0000-0000-000000000002'    # paid student
OUT='5a000000-0000-0000-0000-000000000004'    # signed in, not enrolled
results=[]
def conn():
    c=psycopg2.connect(DSN); c.autocommit=True; return c
root=conn()
def sql(q,*a):
    cur=root.cursor(); cur.execute(q,a)
    try: return cur.fetchall()
    except psycopg2.ProgrammingError: return None
def as_(uid,q,*a):
    c=conn(); cur=c.cursor()
    cur.execute("set role authenticated"); cur.execute("select set_config('request.uid',%s,false)",(uid,))
    try:
        cur.execute(q,a)
        try: r=cur.fetchall()
        except psycopg2.ProgrammingError: r=None
        return r
    finally: c.close()
def rpc(uid,fn,*a):
    ph=','.join(['%s']*len(a))
    r=as_(uid,f"select public.{fn}({ph})",*a); return r[0][0]
def expect_error(label,uid,fn,*a,contains=''):
    try: rpc(uid,fn,*a); ok=False; msg='no error'
    except Exception as e: msg=str(e).split('\n')[0]; ok=contains.lower() in msg.lower()
    check(label,ok,msg)
def check(label,ok,detail=''):
    results.append((label,ok)); print(('PASS ' if ok else 'FAIL ')+label+('' if ok else f'  -> {detail}'))

# ---------- setup (as the admin, so the publishing guard allows the reset) ----------
sql("select set_config('request.uid',%s,false)",ADMIN)
sql("delete from lms_attempts; delete from lms_submissions; delete from lms_progress; delete from lms_questions where course_id=%s",C)
sql("update lms_courses set status='draft' where course_id=%s",C)
sql("delete from lms_items where course_id=%s and title like '%%(copy)'",C)
sql("update lms_items set archived=false where course_id=%s",C)
sql("update lms_items set blocks='[]', settings='{\"min_watch_pct\":0}' where course_id=%s and kind='lesson'",C)
sql("update lms_items set settings = settings - 'attempts' - 'allow_retake_after_pass' where course_id=%s and kind='quiz' and title like 'Module%%'",C)
for uid,em in [(INST,'inst1@x.mw'),(INST2,'inst2@x.mw')]:
    sql("insert into auth.users(id,email) values (%s,%s) on conflict do nothing",uid,em)
    sql("insert into profiles(id,email,full_name,role,instructor_status) values (%s,%s,%s,'instructor','approved') on conflict (id) do update set role='instructor', instructor_status='approved'",uid,em,'Instructor '+em[:5])
sql("insert into course_instructors(course_id,instructor_id,status) values (%s,%s,'approved') on conflict do nothing",C,INST)
sql("insert into course_instructors(course_id,instructor_id,status) values ('arcgis-pro-for-beginners-to-advanced',%s,'approved') on conflict do nothing",INST2)
sql("update enrollments set status='paid' where user_id=%s and course_id=%s",STU,C)
assert sql("select count(*) from enrollments where user_id=%s and course_id=%s and status='paid'",STU,C)[0][0]==1

items=sql("select i.id::text,i.kind,i.title from lms_items i join lms_modules m on m.id=i.module_id where i.course_id=%s order by m.position,i.position",C)
quizzes=[i for i in items if i[1]=='quiz']

# ---------- permissions on the builder ----------
r=rpc(INST,'lms_builder_load',C); check('Instructor opens the builder for their course', len(r['items'])==len(items))
expect_error('Instructor cannot open another instructor\'s course',INST2,'lms_builder_load',C,contains='Only this course')
expect_error('Student cannot open the builder',STU,'lms_builder_load',C,contains='Only this course')
check('Student cannot read lesson rows directly (RLS)', as_(STU,"select count(*) from lms_items where course_id=%s",C)[0][0]==0)
check('Student cannot read quiz answer keys directly (RLS)', as_(STU,"select count(*) from lms_questions")[0][0]==0)

# ---------- course must be ready and approved ----------
expect_error('Draft course is closed to students',STU,'lms_outline',C,contains='not open yet')
expect_error('Cannot submit for review while required quizzes have no questions',INST,'lms_set_status',C,'review','',contains='Fix these first')

# instructor writes questions (direct table writes, as the builder does)
def add_q(item,typ,prompt,options,answer,points=1,pos=0):
    as_(INST,"insert into lms_questions(course_id,item_id,type,prompt,options,answer,points,position,explanation) values (%s,%s,%s,%s,%s,%s,%s,%s,'Because.')",
        C,item,typ,prompt,json.dumps(options),json.dumps(answer),points,pos)
for qz in quizzes:
    add_q(qz[0],'single','Which file format stores vector features?',[{'id':'a','text':'GeoTIFF'},{'id':'b','text':'Shapefile'},{'id':'c','text':'JPEG'}],{'correct':['b']},1,1)
    add_q(qz[0],'truefalse','A CRS defines how coordinates relate to the Earth.',[],{'correct':True},1,2)
check('Instructor can add questions to their quizzes', sql("select count(*) from lms_questions where course_id=%s",C)[0][0]==2*len(quizzes))
r=rpc(INST,'lms_set_status',C,'review',''); check('Instructor submits the course for review', r['status']=='review')
expect_error('Instructor cannot publish (admin only)',INST,'lms_set_status',C,'published','',contains='Only the estemsol admin')
r=rpc(ADMIN,'lms_set_status',C,'published',''); check('Admin publishes the course', r['status']=='published')

# ---------- access ----------
expect_error('Signed-in visitor who has not paid cannot open the course',OUT,'lms_outline',C,contains='not enrolled')
expect_error('Visitor who has not paid cannot open a lesson',OUT,'lms_open_item',items[0][0],contains='not enrolled')
o=rpc(STU,'lms_outline',C)
flat=[it for m in o['modules'] for it in m['items']]
check('Outline lists every item in order', [x['id'] for x in flat]==[i[0] for i in items])
check('First lesson is unlocked, second is locked', flat[0]['unlocked'] and not flat[1]['unlocked'])
check('Progress starts at 0%', o['progress']['percent']==0 and o['progress']['next']==items[0][0])
expect_error('Opening a locked lesson by its id is refused',STU,'lms_open_item',items[1][0],contains='locked')
expect_error('Starting a locked quiz by its id is refused',STU,'lms_start_quiz',quizzes[0][0],contains='locked')
check('Lesson files of locked items are not readable', not as_(STU,"select public._lms_file_readable(%s)",f'course/{C}/{items[1][0]}/notes.pdf')[0][0])
check('Lesson files of unlocked items are readable', as_(STU,"select public._lms_file_readable(%s)",f'course/{C}/{items[0][0]}/notes.pdf')[0][0])

# ---------- lessons ----------
for it in items[:4]:
    rpc(STU,'lms_open_item',it[0]); rpc(STU,'lms_complete_lesson',it[0])
o=rpc(STU,'lms_outline',C); flat=[it for m in o['modules'] for it in m['items']]
check('Completing the 4 lessons unlocks the module quiz', flat[4]['unlocked'] and flat[4]['kind']=='quiz')
check('Item after the quiz stays locked', not flat[5]['unlocked'])
# minimum watch rule
lesson2=[i for i in items if i[1]=='lesson'][4]
sql("update lms_items set blocks=%s, settings='{\"min_watch_pct\":80}' where id=%s",json.dumps([{'id':'v1','type':'video','url':'https://youtu.be/x','title':'Demo'}]),lesson2[0])

# ---------- quiz: fail, stay locked, retry, pass ----------
s=rpc(STU,'lms_start_quiz',quizzes[0][0])
qs=s['questions']
check('Quiz questions reach the student without the answer key', all('answer' not in q and 'explanation' not in q for q in qs) and len(qs)==2)
s2=rpc(STU,'lms_start_quiz',quizzes[0][0]); check('Reopening an unfinished quiz resumes the same attempt', s2['attempt_id']==s['attempt_id'])
single=[q for q in qs if q['type']=='single'][0]; tf=[q for q in qs if q['type']=='truefalse'][0]
rpc(STU,'lms_save_answers',s['attempt_id'],json.dumps({single['id']:'a'}))
r=rpc(STU,'lms_submit_quiz',s['attempt_id'],json.dumps({single['id']:'a',tf['id']:False}))
check('Wrong answers fail the quiz (0%)', r['passed'] is False and r['percent']==0)
check('Failed attempt is recorded', sql("select count(*) from lms_attempts where user_id=%s and passed=false",STU)[0][0]==1)
o=rpc(STU,'lms_outline',C); flat=[it for m in o['modules'] for it in m['items']]
check('After failing, the next item stays locked', not flat[5]['unlocked'] and flat[4]['state']['failed'])
expect_error('Resubmitting a finished attempt is refused',STU,'lms_submit_quiz',s['attempt_id'],json.dumps({}),contains='already been submitted')
s=rpc(STU,'lms_start_quiz',quizzes[0][0]); qs=s['questions']
ans={}
for q in qs:
    ans[q['id']]= 'b' if q['type']=='single' else True
r=rpc(STU,'lms_submit_quiz',s['attempt_id'],json.dumps(ans))
check('Right answers pass the quiz (100%)', r['passed'] and r['percent']==100)
check('Answer key and explanation shown after passing', all(x['answer'] is not None and x['explanation'] for x in r['review']))
o=rpc(STU,'lms_outline',C); flat=[it for m in o['modules'] for it in m['items']]
check('Passing unlocks the next item (Assignment 1)', flat[5]['unlocked'] and flat[5]['kind']=='assignment')
expect_error('A passed quiz cannot be retaken',STU,'lms_start_quiz',quizzes[0][0],contains='already passed')
# time limit + attempts
sql("update lms_items set settings = settings || '{\"attempts\":1}' where id=%s",quizzes[1][0])

# ---------- assignments ----------
asg=flat[5]['id']
expect_error('Empty submission is refused',STU,'lms_submit_work',asg,'','',json.dumps([]),contains='Please add')
expect_error('Files outside the student\'s own folder are refused',STU,'lms_submit_work',asg,'x','',json.dumps([{'path':f'submissions/{C}/{OUT}/a.pdf','name':'a.pdf'}]),contains='not recognised')
expect_error('Bad links are refused',STU,'lms_submit_work',asg,'','ftp://x',json.dumps([]),contains='http')
r=rpc(STU,'lms_submit_work',asg,'My learning brief','https://example.org/brief',json.dumps([{'path':f'submissions/{C}/{STU}/brief.pdf','name':'brief.pdf','size':1000}]))
check('Student submits Assignment 1 (file + text + link)', r['status']=='submitted' and r['done'])
check('Student can read their own submission file', as_(STU,"select public._lms_file_readable(%s)",f'submissions/{C}/{STU}/brief.pdf')[0][0])
check('Another student cannot read it', not as_(OUT,"select public._lms_file_readable(%s)",f'submissions/{C}/{STU}/brief.pdf')[0][0])
check('Instructor of the course can read it', as_(INST,"select public._lms_file_readable(%s)",f'submissions/{C}/{STU}/brief.pdf')[0][0])
check('Instructor of another course cannot read it', not as_(INST2,"select public._lms_file_readable(%s)",f'submissions/{C}/{STU}/brief.pdf')[0][0])
check('Student cannot upload into another student\'s folder', not as_(STU,"select public._lms_file_writable(%s)",f'submissions/{C}/{OUT}/x.pdf')[0][0])
check('Student cannot upload course files', not as_(STU,"select public._lms_file_writable(%s)",f'course/{C}/{asg}/x.pdf')[0][0])
o=rpc(STU,'lms_outline',C); flat=[it for m in o['modules'] for it in m['items']]
check('Submitting Assignment 1 unlocks module 2', flat[6]['unlocked'])
sub=sql("select id::text from lms_submissions where item_id=%s",asg)[0][0]
expect_error('Student cannot grade their own work',STU,'lms_grade_work',sub,100,'',  'grade',json.dumps({}),contains='Only the course instructor')
expect_error('Another course\'s instructor cannot grade it',INST2,'lms_grade_work',sub,100,'','grade',json.dumps({}),contains='Only the course instructor')
expect_error('Score above the maximum is refused',INST,'lms_grade_work',sub,150,'','grade',json.dumps({}),contains='between 0 and')
rpc(INST,'lms_grade_work',sub,55,'Good start; tighten the risks section.','grade',json.dumps({}))
it=rpc(STU,'lms_open_item',asg)
check('Student sees grade and feedback', it['submissions'][0]['score']==55 and 'risks' in it['submissions'][0]['feedback'])
r=rpc(STU,'lms_submit_work',asg,'Revised brief','',json.dumps([]))
check('Student resubmits after grading (attempt 2)', r['attempt_no']==2)

# ---------- lesson with a required video ----------
mod2=[x for x in flat if x['kind']=='lesson'][4]['id']
assert mod2==lesson2[0]
rpc(STU,'lms_open_item',mod2)
expect_error('Video lesson cannot be completed before watching enough',STU,'lms_complete_lesson',mod2,contains='watch at least')
rpc(STU,'lms_save_watch',mod2,'v1',120,85)
rpc(STU,'lms_save_watch',mod2,'v1',10,20)
w=rpc(STU,'lms_open_item',mod2)['watch']
check('Video position saved; watched % never goes backwards', w['v1']['pos']==10 and w['v1']['pct']==85)
r=rpc(STU,'lms_complete_lesson',mod2); check('Video lesson completes after watching 85%', r['done'])

# ---------- walk to the end: essay quiz, project approval ----------
def finish_until(kind_stop=None):
    while True:
        o=rpc(STU,'lms_outline',C); nxt=o['progress']['next']
        if not nxt: return o
        it=[x for m in o['modules'] for x in m['items'] if x['id']==nxt][0]
        if kind_stop and it['kind']==kind_stop: return o,it
        if it['kind']=='lesson':
            rpc(STU,'lms_open_item',nxt); rpc(STU,'lms_complete_lesson',nxt)
        elif it['kind']=='quiz':
            s=rpc(STU,'lms_start_quiz',nxt); a={q['id']:('b' if q['type']=='single' else True) for q in s['questions'] if q['type'] in ('single','truefalse')}
            r=rpc(STU,'lms_submit_quiz',s['attempt_id'],json.dumps(a))
            if r['status']=='needs_grading': return o,it
        elif it['kind'] in ('assignment','project'):
            r=rpc(STU,'lms_submit_work',nxt,'Work','',json.dumps([]))
            if not r['done']: return o,it
# make module 3 quiz contain an essay (manual marking)
q3=quizzes[2][0]
add_q(q3,'essay','Explain why you would reproject data before measuring area.',[],{},4,3)
o,it=finish_until()
o=rpc(STU,'lms_outline',C); st=[x for m in o['modules'] for x in m['items'] if x['id']==q3][0]['state']
check('Quiz with an essay waits for the instructor', it['id']==q3 and st['pending'])
expect_error('Next item stays locked while the essay is unmarked',STU,'lms_open_item',[x for m in o['modules'] for x in m['items']][[x['id'] for m in o['modules'] for x in m['items']].index(q3)+1]['id'],contains='locked')
qq=rpc(INST,'lms_marking_queue',C)
check('Essay appears in the instructor marking queue', len(qq['attempts'])==1)
att=qq['attempts'][0]; essay=[q for q in att['questions'] if q['type']=='essay'][0]
r=rpc(INST,'lms_grade_attempt',att['id'],json.dumps({essay['id']:3}),'Clear reasoning.')
check('Instructor marks the essay; attempt passes (5/6 = 83%)', r['passed'] and abs(r['percent']-83.3)<0.1)
o,it=finish_until()
check('Capstone project needs instructor approval before the exam opens', it['kind']=='project')
pj=sql("select id::text from lms_submissions where item_id=%s order by attempt_no desc limit 1",it['id'])[0][0]
expect_error('Revision request needs feedback',INST,'lms_grade_work',pj,None,'','revision',json.dumps({}),contains='Tell the student')
rpc(INST,'lms_grade_work',pj,None,'Add the limitations section.','revision',json.dumps({}))
o=rpc(STU,'lms_outline',C); check('Revision keeps the exam locked', o['progress']['next']==it['id'])
rpc(STU,'lms_submit_work',it['id'],'Work v2 with limitations','',json.dumps([]))
rpc(INST,'lms_grade_work',sql("select id::text from lms_submissions where item_id=%s order by attempt_no desc limit 1",it['id'])[0][0],78,'Well done.','approve',json.dumps({'Quality and validation':16}))
o=finish_until()
check('After approval and the final exam the course is 100% complete', o['progress']['percent']==100 and o['progress']['done']==o['progress']['total'])

# ---------- attempts limit ----------
sql("update lms_items set settings = settings || '{\"attempts\":1,\"allow_retake_after_pass\":true}' where id=%s",quizzes[1][0])
expect_error('Quiz attempt limit is enforced',STU,'lms_start_quiz',quizzes[1][0],contains='used all')

# ---------- builder operations ----------
lesson=[i for i in items if i[1]=='lesson'][0][0]
before=sql("select version from lms_items where id=%s",lesson)[0][0]
as_(INST,"update lms_items set blocks=%s where id=%s",json.dumps([{'id':'t1','type':'text','html':'<p>Hello</p>'}]),lesson)
check('Editing a lesson keeps the old version', sql("select count(*) from lms_item_versions where item_id=%s",lesson)[0][0]>=1 and sql("select version from lms_items where id=%s",lesson)[0][0]==before+1)
r=rpc(INST,'lms_remove','item',lesson); check('Removing a lesson students have done archives it instead', r=='archived')
check('Student progress on it is kept', sql("select count(*) from lms_progress where item_id=%s",lesson)[0][0]==1)
d=rpc(INST,'lms_duplicate_item',quizzes[0][0]); check('Duplicating a quiz copies its questions', sql("select count(*) from lms_questions where item_id=%s",d)[0][0]==2)
r=rpc(INST,'lms_remove','item',d); check('Removing an unused item deletes it', r=='deleted')
expect_error('Instructor of another course cannot reorder it',INST2,'lms_reorder',C,'module',[],None,contains='Only this course')
t=rpc(INST,'lms_my_teaching'); check('Instructor sees only their own courses', [x['id'] for x in t]==[C])
t=rpc(ADMIN,'lms_my_teaching'); check('Admin sees all 42 courses', len(t)==42)
st=rpc(INST,'lms_course_students',C); me=[x for x in st if x['user_id']==STU][0]
check('Instructor student table shows real progress', me['done']==me['total'])
ml=as_(STU,"select public.lms_my_learning()")[0][0]; mine=[x for x in ml if x['course_id']==C][0]
check('Student dashboard shows real progress', mine['done']==mine['total'] and mine['open'])
expect_error('Teacher cannot change course status of another course',INST2,'lms_set_status',C,'draft','',contains='Only this course')
expect_error('Instructor cannot unpublish a published course',INST,'lms_set_status',C,'draft','',contains='Only the estemsol admin')

print(f"\n{sum(1 for _,ok in results if ok)}/{len(results)} passed")
sys.exit(0 if all(ok for _,ok in results) else 1)
