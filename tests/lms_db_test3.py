"""Phase 3 backend tests: certificates, payments, refunds, coupons, bundles, cohorts, approval, analytics, audit.
Run lms_db_test.py first (it leaves a student who has finished every step of the QGIS course)."""
import json, sys
sys.argv=[sys.argv[0]]
exec(open(__file__.replace('db_test3.py','db_test.py').replace('lms_db_test3.py','lms_db_test.py')).read().split('# ---------- setup')[0])
ALEX='a1e00000-0000-0000-0000-000000000001'   # secondary admin (not owner)
sql("select set_config('request.uid',%s,false)",ADMIN)
e_id=sql("select id::text from enrollments where user_id=%s and course_id=%s",STU,C)[0][0]
sql("update enrollments set certificate_no=null, certificate_issued_at=null, certificate_revoked_at=null, status='paid', instructor_completed=false where id=%s",e_id)
sql("update lms_courses set cert_rules = jsonb_set(cert_rules,'{auto_issue}','true') where course_id=%s",C)
sql("delete from lms_cohorts where course_id=%s",C)   # class groups left by other tests would make registration ask for one
sql("do $$ begin if to_regclass('public.app_rate_hits') is not null then delete from public.app_rate_hits; end if; end $$")   # fresh rate limits for repeated runs
# ---- certificate rules ----
st=rpc(STU,'lms_cert_status',e_id)
labels={c['label']:c['ok'] for c in st['checks']}
check('Certificate check lists each rule', st['lms'] and len(st['checks'])>=6)
check('Not eligible while assignments are unmarked (0%)', st['eligible'] is False and labels.get('All required lessons, quizzes and assignments done') is True and any(not v for k,v in labels.items() if k.startswith('Every assignment')))
expect_error('Another student cannot see this certificate check',OUT,'lms_cert_status',e_id,contains='Not allowed')
expect_error('Instructor cannot issue before the rules are met',INST,'lms_issue_certificate',e_id,'',contains='not met')
expect_error('Admin must give a reason to issue early',ADMIN,'lms_issue_certificate',e_id,'',contains='write the reason')
expect_error('Old admin button follows the rules for online courses',ADMIN,'issue_certificate',e_id,contains='online course requirements')
# mark every assignment 80% → the certificate issues itself
subs=sql("select distinct on (item_id) id::text from lms_submissions where user_id=%s and course_id=%s and item_id in (select id from lms_items where kind='assignment') order by item_id, attempt_no desc",STU,C)
for (sid,) in subs: rpc(INST,'lms_grade_work',sid,80,'Good.','grade',json.dumps({}))
row=sql("select certificate_no, certificate_grade, certificate_signatory, certificate_instructor, status from enrollments where id=%s",e_id)[0]
check('Certificate issued automatically once every rule is met', row[0] is not None and row[4]=='completed')
check('Grade, signatory and instructor recorded on the certificate', row[1].endswith('%') and 'Chrispin Mejah' in row[2] and row[3]!='')
v=as_(OUT,"select public.certificate_verify(%s)",row[0])[0][0]
check('Anyone can verify the certificate by number', v and v['full_name'] and v['grade']==row[1] and not v['revoked'])
check('Student is notified that the certificate is ready', sql("select count(*) from lms_notifications where user_id=%s and kind='certificate'",STU)[0][0]>=1)
expect_error('A secondary admin cannot revoke',ALEX,'lms_revoke_certificate',e_id,'Plagiarism found',contains='Only the owner')
rpc(ADMIN,'lms_revoke_certificate',e_id,'Plagiarism found in the final project.')
v=as_(OUT,"select public.certificate_verify(%s)",row[0])[0][0]
check('Revoked certificates show as revoked when verified', v['revoked'] and 'Plagiarism' in v['revoke_reason'])
n2=rpc(ADMIN,'lms_issue_certificate',e_id,'')
check('Re-issuing after revocation gives a new number', n2 and n2!=row[0])
# ---- registration v2: free, coupons, cohorts, approval ----
C2='arcgis-pro-for-beginners-to-advanced'
FREE='microsoft-excel-for-data-analysis'
sql("delete from enrollments where email like '%%@test.mw'")
sql("delete from lms_coupons; delete from lms_cohorts where course_id in (%s,%s)",C2,FREE)
sql("update courses set price='Free' where id=%s",FREE)
r=as_("","select public.enroll2(%s,'Free Learner','free@test.mw','0999000111')",FREE)[0][0]
check('Free course: registration is paid immediately', r['free'] and sql("select status||'/'||payment_status from enrollments where email='free@test.mw'")[0][0]=='paid/free')
sql("insert into lms_coupons(code,kind,value,course_ids,max_uses) values ('EARLY20','percent',20,array[%s],1)",C2)
sql("insert into lms_coupons(code,kind,value) values ('MINUS50K','amount',50000)")
c=as_("","select public.lms_check_coupon('early20',%s,null)",C2)[0][0]
check('Coupon check shows the discount (20% of MWK 250,000)', c.get('discount')==50000 and c.get('amount_due')==200000)
c=as_("","select public.lms_check_coupon('EARLY20',%s,null)",FREE)[0][0]
check('Coupon limited to one course is refused on another', 'not for this course' in c.get('error',''))
r=as_("","select public.enroll2(%s,'Coupon User','c1@test.mw','0999000222','','','','','','EARLY20')",C2)[0][0]
check('Registration with a coupon records the amount due', r['amount_due']==200000 and r['discount']==50000)
try: as_("","select public.enroll2(%s,'Second User','c2@test.mw','0999000333','','','','','','EARLY20')",C2); ok=False
except Exception as e: ok='fully used' in str(e)
check('Coupon use limit is enforced', ok)
coh=sql("insert into lms_cohorts(course_id,name,starts_on,capacity) values (%s,'January 2027',current_date+30,1) returning id::text",C2)[0][0]
try: as_("","select public.enroll2(%s,'No Cohort','n1@test.mw','0999000444')",C2); ok=False
except Exception as e: ok='class group' in str(e)
check('When a course has class groups, one must be chosen', ok)
as_("","select public.enroll2(%s,'Cohort One','k1@test.mw','0999000555','','','','','','',%s)",C2,coh)
try: as_("","select public.enroll2(%s,'Cohort Two','k2@test.mw','0999000666','','','','','','',%s)",C2,coh); ok=False
except Exception as e: ok='full' in str(e)
check('Class group capacity is enforced', ok)
sql("update lms_cohorts set enrol_open=false where id=%s",coh)
# ---- payments ----
tok=sql("select access_token from enrollments where email='c1@test.mw'")[0][0]
try: as_("","select public.lms_report_payment(%s,'Airtel Money','',200000)",tok); ok=False
except Exception as e: ok='reference' in str(e)
check('Payment report needs a reference', ok)
as_("","select public.lms_report_payment(%s,'Airtel Money','AM241223.1532.X55',200000)",tok)
check('Student reports a payment with only their private link', sql("select payment_status from enrollments where access_token=%s",tok)[0][0]=='reported')
eid=sql("select id::text from enrollments where access_token=%s",tok)[0][0]
expect_error('Instructors cannot confirm payments',INST,'lms_verify_payment',eid,None,'',contains='Only the admin')
rpc(ALEX,'lms_verify_payment',eid,200000,'Seen on Airtel statement')
check('Admin confirms the payment: access opens', sql("select status||'/'||payment_status from enrollments where id=%s",eid)[0][0]=='paid/verified')
# ---- bundles ----
b=sql("insert into lms_bundles(title,course_ids,price) values ('GIS starter pack',array[%s,%s],400000) returning id::text",C2,'introduction-to-geographic-information-systems-gis')[0][0]
r=as_("","select public.enroll_bundle(%s,'Bundle Buyer','b1@test.mw','0999000777')",b)[0][0]
rows=sql("select course_id, amount_due from enrollments where email='b1@test.mw' order by course_id")
check('Bundle creates one registration per course sharing the price', len(rows)==2 and sum(float(x[1]) for x in rows)==400000 and r['amount_label']=='MWK 400,000')
btok=r['token']; as_("","select public.lms_report_payment(%s,'TNM Mpamba','MP99887766',400000)",btok)
rpc(ADMIN,'lms_verify_payment',sql("select id::text from enrollments where access_token=%s",btok)[0][0],None,'')
check('Confirming one bundle payment opens every course in it', sql("select count(*) from enrollments where email='b1@test.mw' and status='paid'")[0][0]==2)
# ---- cancellation and refunds ----
r=as_("","select public.enroll2(%s,'Changed Mind','cm@test.mw','0999000888')",'introduction-to-geographic-information-systems-gis')[0][0]
x=as_("","select public.lms_cancel_or_refund(%s,'I registered by mistake')",r['token'])[0][0]
check('Unpaid registration can be cancelled by the student', x['result']=='cancelled')
x=as_("","select public.lms_cancel_or_refund(%s,'Schedule no longer works for me')",tok)[0][0]
check('Paid registration: refund request within the refund window', x['result']=='refund_requested')
expect_error('A secondary admin cannot decide refunds',ALEX,'lms_decide_refund',eid,True,200000,'R1','ok',contains='Only the owner')
expect_error('Declining needs a reason',ADMIN,'lms_decide_refund',eid,False,None,'','',contains='reason')
rpc(ADMIN,'lms_decide_refund',eid,True,180000,'AM-REF-1','Refunded less the admin fee')
check('Approved refund cancels the registration', sql("select status||'/'||refund_status from enrollments where id=%s",eid)[0][0]=='cancelled/refunded')
sql("update enrollments set paid_at=now()-interval '40 days' where email='b1@test.mw'")
try: as_("","select public.lms_cancel_or_refund(%s,'Too late now please')",btok); ok=False
except Exception as e: ok='within' in str(e)
check('Refunds outside the window are refused with the policy', ok)
try: as_("","select public.lms_cancel_or_refund(%s,'I want my money back')",sql("select access_token from enrollments where id=%s",e_id)[0][0]); ok=False
except Exception as e: ok='certificate has been issued' in str(e)
check('No refund once a certificate is issued', ok)
# ---- approval ----
sql("update lms_courses set enrol_approval=true where course_id=%s",C)
SA='5a000000-0000-0000-0000-000000000006'
sql("insert into auth.users(id,email) values (%s,'appr@test.mw') on conflict do nothing",SA)
sql("insert into profiles(id,email,full_name) values (%s,'appr@test.mw','Appr Student') on conflict (id) do nothing",SA)
sql("delete from enrollments where user_id=%s",SA)
as_(SA,"select public.enroll2(%s,'Appr Student','appr@test.mw','0999111222')",C)
ae=sql("select id::text from enrollments where user_id=%s",SA)[0][0]
rpc(ADMIN,'lms_verify_payment',ae,None,'')
expect_error('Paid but not yet approved: course stays closed',SA,'lms_outline',C,contains='not enrolled')
expect_error('Students cannot approve themselves',SA,'lms_set_approval',ae,True,contains='Only the course instructor')
rpc(INST,'lms_set_approval',ae,True)
check('After approval the course opens', rpc(SA,'lms_outline',C)['role']=='student')
sql("update lms_courses set enrol_approval=false where course_id=%s",C)
# ---- group enrolment ----
g=rpc(ADMIN,'lms_group_enrol',C2,None,'Ministry of Lands',json.dumps([{'name':'Staff One','email':'s1@test.mw'},{'name':'Staff Two','email':'s2@test.mw','phone':'0888'}]),True,150000)
check('Group enrolment creates paid registrations with private links', len(g)==2 and all(len(x['token'])>=20 for x in g) and sql("select count(*) from enrollments where group_name='Ministry of Lands' and status='paid'")[0][0]==2)
expect_error('Bad lines are pointed out',ADMIN,'lms_group_enrol',C2,None,'Org',json.dumps([{'name':'X','email':'bad'}]),False,None,contains='Check this line')
expect_error('Instructors cannot enrol groups',INST,'lms_group_enrol',C2,None,'Org',json.dumps([{'name':'Staff','email':'a@b.mw'}]),False,None,contains='Only the admin')
# ---- analytics, reports, audit ----
a=rpc(ADMIN,'lms_admin_analytics')
check('Academy analytics: totals and per-course table', a['totals']['certificates']>=1 and a['totals']['revenue_verified']>0 and len(a['courses'])>0 and len(a['monthly'])==12)
expect_error('Instructors cannot see academy analytics',INST,'lms_admin_analytics',contains='Only the admin')
rep=rpc(INST,'lms_course_report',C)
check('Course report: step funnel, quiz stats and student rows', len(rep['funnel'])>30 and len(rep['quizzes'])>=7 and any(r['certificate_no'] for r in rep['rows']))
expect_error('Another instructor cannot see the course report',INST2,'lms_course_report',C,contains='Only this course')
acts=set(r[0] for r in sql("select entity||':'||action from lms_audit"))
check('Audit log records payments, refunds and certificates', 'registration:update' in acts and sql("select count(*) from lms_audit where details ? 'certificate_no'")[0][0]>=1 and sql("select count(*) from lms_audit where details ? 'refund_status'")[0][0]>=1)
check('Audit log records marks and coupon changes', sql("select count(*) from lms_audit where entity='submission_mark'")[0][0]>=1 and sql("select count(*) from lms_audit where entity='coupon'")[0][0]>=2)
check('Audit entries name who did it', sql("select count(*) from lms_audit where entity='registration' and actor_name<>''")[0][0]>=1)
check('Only admins can read the audit log', as_(INST,"select count(*) from lms_audit")[0][0]==0)
check('Students cannot read coupons', as_(OUT,"select count(*) from lms_coupons")[0][0]==0)
q=rpc(ADMIN,'lms_admin_queue'); check('Admin queue lists issued certificates', len(q['issued'])>=1)
eo=as_("","select public.enrollment_open(%s)",btok)[0][0]
check('Private registration page shows payment, bundle and refund details', eo['bundle']['title']=='GIS starter pack' and eo['payment_status']=='verified' and eo['payment_instructions'])
sql("update courses set price='MWK 180,000' where id=%s",FREE)
print(f"\n{sum(1 for _,ok in results if ok)}/{len(results)} passed")
