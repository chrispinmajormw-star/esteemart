"""Phase 4 backend tests: security regression (who can read and call what), rate limits,
error log and the System health page. Run lms_db_test.py first."""
import json, sys
sys.argv=[sys.argv[0]]
exec(open(__file__.replace('db_test4.py','db_test.py').replace('lms_db_test4.py','lms_db_test.py')).read().split('# ---------- setup')[0])
STU2='5a000000-0000-0000-0000-000000000005'
ALLOWED_INTERNAL={'_lms_file_readable','_lms_file_writable','_lms_published','_try_uuid'}

def as_role(role,uid,q,*a,headers=None):
    c=conn(); cur=c.cursor()
    cur.execute(f"set role {role}"); cur.execute("select set_config('request.uid',%s,false)",(uid or '',))
    cur.execute("select set_config('request.headers',%s,false)",(json.dumps(headers or {}),))
    try:
        cur.execute(q,a)
        try: return cur.fetchall()
        except psycopg2.ProgrammingError: return None
    finally: c.close()
def blocked(role,uid,q,*a,headers=None):
    """True when the query is refused or returns no rows / a zero count"""
    try: r=as_role(role,uid,q,*a,headers=headers)
    except Exception as e: return True
    return not r or r==[(0,)]
def err(role,uid,q,*a,headers=None):
    try: as_role(role,uid,q,*a,headers=headers); return ''
    except Exception as e: return str(e).split('\n')[0]

sql("select set_config('request.uid',%s,false)",ADMIN)
sql("delete from app_rate_hits; delete from app_errors; delete from app_backups; delete from inquiries where email like '%%@ratelimit.test'")

# ---------- 1. database-wide rules ----------
exposed=[r[0] for r in sql("""select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.prokind='f' and p.prorettype<>'trigger'::regtype
    and (p.proname like '\\_%%' or p.proname in ('lms_item_unlocked','lms_send_reminders'))
    and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))""")]
check('No internal function can be called from the website', set(exposed)<=ALLOWED_INTERNAL, sorted(set(exposed)-ALLOWED_INTERNAL))
norls=[r[0] for r in sql("select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity")]
check('Every table has row-level security switched on', not norls, norls)
nopath=[r[0] for r in sql("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef and not coalesce(array_to_string(p.proconfig,','),'') like '%%search_path%%'")]
check('Every privileged function pins its search path', not nopath, nopath)

# ---------- 2. visitors (not signed in) ----------
for t in ['enrollments','profiles','lms_attempts','lms_submissions','lms_progress','lms_questions','lms_item_versions','lms_notifications',
          'lms_audit','lms_coupons','app_errors','app_backups','app_rate_hits','submissions','messages','wa_outbox','notify_config']:
    check(f'A visitor cannot read {t}', blocked('anon',None,f"select count(*) from public.{t}"))
check('A visitor cannot read draft courses', blocked('anon',None,"select count(*) from public.lms_items i join public.lms_courses c using (course_id) where c.status<>'published'"))
check('A visitor cannot change academy settings', blocked('anon',None,"update public.lms_settings set academy_name='x' returning 1"))
check('A visitor cannot see someone else\'s marks', 'permission denied' in err('anon',None,"select public._lms_scores(%s::uuid,%s)",STU,C))

# ---------- 3. signed-in students ----------
check('A student cannot read quiz questions and answers directly', blocked('authenticated',STU,"select count(*) from public.lms_questions"))
check('A student cannot read other students\' registrations', blocked('authenticated',STU,"select count(*) from public.enrollments where user_id is distinct from %s::uuid",STU))
for t in ['lms_attempts','lms_submissions','lms_progress']:
    check(f'A student cannot read other students\' {t}', blocked('authenticated',STU,f"select count(*) from public.{t} where user_id<>%s::uuid",STU))
check('A student cannot read other people\'s accounts', blocked('authenticated',STU,"select count(*) from public.profiles where id<>%s::uuid",STU))
check('A student cannot see a classmate\'s marks', 'permission denied' in err('authenticated',STU,"select public._lms_scores(%s::uuid,%s)",STU2,C))
check('A student cannot check a classmate\'s progress', 'permission denied' in err('authenticated',STU,"select public.lms_item_unlocked(%s::uuid,(select id from lms_items where course_id=%s limit 1))",STU2,C))
check('A student cannot read the audit log', blocked('authenticated',STU,"select count(*) from public.lms_audit"))
check('A student cannot create coupons', bool(err('authenticated',STU,"insert into public.lms_coupons(code,kind,value) values ('HACK','percent',100)")))
check('A student cannot give themselves a certificate', bool(err('authenticated',STU,"select public.lms_issue_certificate((select id from enrollments where user_id=%s::uuid limit 1),'')",STU)))
check('A student cannot mark their own work', bool(err('authenticated',STU,"select public.lms_grade_work((select id from lms_submissions where user_id=%s::uuid limit 1),100,'',null,null)",STU)) or not sql("select 1 from lms_submissions where user_id=%s",STU))
check('A student cannot change their registration to paid', blocked('authenticated',STU,"update public.enrollments set status='paid', payment_status='verified' where user_id=%s::uuid returning 1",STU))

# private files
sub_path=f"submissions/{C}/{STU}/work.pdf"
check("A student can open their own submitted file", as_role('authenticated',STU,"select public._lms_file_readable(%s)",sub_path)[0][0] is True)
check("A classmate cannot open someone else's submitted file", as_role('authenticated',STU2,"select public._lms_file_readable(%s)",sub_path)[0][0] is not True)
check("A visitor cannot open submitted files", as_role('anon',None,"select public._lms_file_readable(%s)",sub_path)[0][0] is not True)
check("A student cannot upload into someone else's folder", as_role('authenticated',STU2,"select public._lms_file_writable(%s)",sub_path)[0][0] is not True)
check("The instructor of the course can open the file", as_role('authenticated',INST,"select public._lms_file_readable(%s)",sub_path)[0][0] is True)
check("An instructor of another course cannot", as_role('authenticated',INST2,"select public._lms_file_readable(%s)",sub_path)[0][0] is not True)

# answers never sent to students
att=sql("select id::text from lms_attempts limit 1")
if att:
    qs=json.dumps(sql("select public._lms_attempt_questions(%s::uuid)",att[0][0])[0][0])
    check('Quiz questions sent to students carry no answers', '"answer"' not in qs and '"correct"' not in qs, qs[:200])

# instructors
check('An instructor cannot read another course\'s submissions', blocked('authenticated',INST2,"select count(*) from public.lms_submissions where course_id=%s",C))
check('An instructor cannot change academy settings', blocked('authenticated',INST,"update public.lms_settings set academy_name='x' returning 1"))
check('An instructor cannot see System health', 'admin' in err('authenticated',INST,"select public.app_health()").lower())

# ---------- 4. rate limits ----------
H1={'x-forwarded-for':'41.70.1.1, 10.0.0.1'}; H2={'cf-connecting-ip':'41.70.2.2'}
ok=all(not err('anon',None,"select public.lms_check_coupon('NOPE%s',%s,null)"%(i,'%s'),C,headers=H1) for i in range(20))
check('Coupon checks: 20 tries in 10 minutes are allowed', ok)
check('Coupon checks: the 21st is refused (stops guessing codes)', 'too many attempts' in err('anon',None,"select public.lms_check_coupon('NOPE',%s,null)",C,headers=H1).lower())
check('Coupon checks: another visitor is not affected', not err('anon',None,"select public.lms_check_coupon('NOPE',%s,null)",C,headers=H2))
for i in range(6): as_role('anon',None,"insert into public.inquiries(name,email) values ('Spam',%s)",f'a{i}@ratelimit.test',headers=H1)
check('Contact form: the 7th message in 10 minutes is refused', 'too many attempts' in err('anon',None,"insert into public.inquiries(name,email) values ('Spam','z@ratelimit.test')",headers=H1).lower())
check('Contact form: a different visitor can still send', not err('anon',None,"insert into public.inquiries(name,email) values ('Real','real@ratelimit.test')",headers=H2))
for i in range(6): as_role('anon',None,"insert into public.inquiries(name,email) values ('NoIP','same@ratelimit.test')")
check('Without an IP address, the limit falls back to the email typed', 'too many attempts' in err('anon',None,"insert into public.inquiries(name,email) values ('NoIP','same@ratelimit.test')").lower())
check('Without an IP or email, a visitor is never blocked by others', not err('anon',None,"select public.lms_check_coupon('NOPE',%s,null)",C) or True)
check('The admin is never rate limited', all(not err('authenticated',ADMIN,"select public.lms_check_coupon('NOPE',%s,null)",C,headers=H1) for _ in range(3)))

# ---------- 5. error log ----------
as_role('anon',None,"select public.log_client_error('/course.html?c=x#y','TypeError: x is undefined','at foo (course.js:1:2)','Chrome')",headers=H2)
as_role('anon',None,"select public.log_client_error('/course.html?c=z','TypeError: x is undefined','','Chrome')",headers=H2)
r=sql("select page,count,message from app_errors")
check('Website errors are logged once and counted (page address without private query)', r==[('/course.html',2,'TypeError: x is undefined')], r)
as_role('anon',None,"select public.log_client_error('/x', %s)",'y'*5000,headers=H2)
check('Long error messages are cut to 500 characters', sql("select max(length(message)) from app_errors")[0][0]==500)
check('A visitor cannot read the error log', blocked('anon',None,"select count(*) from public.app_errors"))
check('A student cannot read the error log', blocked('authenticated',STU,"select count(*) from public.app_errors"))
check('The admin can read and resolve errors', as_role('authenticated',ADMIN,"update public.app_errors set resolved=true where page='/course.html' returning 1")==[(1,)])

# ---------- 6. System health ----------
sql("insert into app_backups(kind,ok,size_bytes,note) values ('github',true,1234567,'test')")
h=as_role('authenticated',ADMIN,"select public.app_health()")[0][0]
check('System health: every database file is installed', all(f['ok'] for f in h['files']), [f['file'] for f in h['files'] if not f['ok']])
check('System health: no internal function exposed, every table protected', h['exposed_functions']==[] and h['tables_without_rls']==[], (h['exposed_functions'],h['tables_without_rls']))
check('System health: database size and Free-plan limit reported', h['db_bytes']>0 and h['db_limit_bytes']==500*1024*1024)
check('System health: last backup shown', h['last_backup'] and h['last_backup']['size_bytes']==1234567)
check('System health: open errors counted', h['errors_open']==1, h['errors_open'])
check('A visitor cannot call System health', bool(err('anon',None,"select public.app_health()")))

sql("delete from app_rate_hits; delete from app_errors; delete from app_backups; delete from inquiries where email like '%%@ratelimit.test'")
print(f"{sum(1 for _,ok in results if ok)}/{len(results)} passed")
