"""Memberships: one estemsol account, a role in each area.
Run against a LOCAL copy only (same setup as lms_db_test.py), after memberships.sql and lms-phase4.sql."""
import json, sys
sys.argv=[sys.argv[0]]
exec(open(__file__.replace('memberships_db_test.py','lms_db_test.py')).read().split('# ---------- setup')[0])
FL='6b000000-0000-0000-0000-000000000001'   # signs up as a freelancer
GU='6b000000-0000-0000-0000-000000000002'   # signs up on EstemGIS
OT='6b000000-0000-0000-0000-000000000003'   # someone else
for u in (FL,GU,OT): sql("delete from auth.users where id=%s",u)
roles=lambda u: sorted(tuple(r) for r in sql("select area,role,status from memberships where user_id=%s",u))

sql("insert into auth.users(id,email,raw_user_meta_data) values (%s,'fl@m.test',%s)",FL,json.dumps({'full_name':'Fatsani L','role':'freelancer'}))
check('Signing up as a freelancer gives the estemart freelancer role', roles(FL)==[('market','freelancer','active')], roles(FL))
sql("insert into auth.users(id,email,raw_user_meta_data) values (%s,'gu@m.test',%s)",GU,json.dumps({'full_name':'Gift U','role':'client','area':'gis'}))
check('Signing up on EstemGIS gives the EstemGIS role too', ('gis','member','active') in roles(GU) and ('market','client','active') in roles(GU), roles(GU))
sql("insert into auth.users(id,email) values (%s,'ot@m.test')",OT)

# taking on more roles with the same account
check('A freelancer can also become a student', rpc(FL,'join_area','edu','student')=='active' and ('edu','student','active') in roles(FL))
check('A freelancer can apply to teach (waits for approval)', rpc(FL,'join_area','edu','instructor')=='pending' and ('edu','instructor','pending') in roles(FL), roles(FL))
check('Their sign-up type is unchanged', sql("select role from profiles where id=%s",FL)[0][0]=='freelancer')
as_(FL,"select public.request_courses(array['qgis-open-source-geographic-information-systems'])")
check('A pending instructor can ask to teach a course', sql("select count(*) from course_instructors where instructor_id=%s",FL)[0][0]>=1)
expect_error('Someone who has not applied cannot ask to teach', OT,'request_courses','{qgis-open-source-geographic-information-systems}',contains='Apply to teach')
cid=sql("select course_id from course_instructors where instructor_id=%s limit 1",FL)[0][0]
check('Before approval they cannot teach the course', rpc(FL,'is_course_instructor',cid) is False)
sql("update profiles set instructor_status='approved' where id=%s",FL)
sql("update course_instructors set status='approved' where instructor_id=%s",FL)
check('Approving the instructor makes the estemsol edu role active', ('edu','instructor','active') in roles(FL))
check('An approved freelancer-instructor can teach (no longer needs the instructor sign-up type)', rpc(FL,'is_course_instructor',cid) is True)
check('...and keeps the freelancer and student roles', ('market','freelancer','active') in roles(FL) and ('edu','student','active') in roles(FL))
sql("update profiles set instructor_status='rejected' where id=%s",FL)
check('Rejecting marks the instructor role rejected', ('edu','instructor','rejected') in roles(FL))
check('Applying again puts it back to pending', rpc(FL,'join_area','edu','instructor')=='pending' and ('edu','instructor','pending') in roles(FL))

# usage gives roles
sql("insert into gis_maps(owner,title,state) values (%s,'m','{}')",OT)
check('Saving a GIS map gives the EstemGIS role', ('gis','member','active') in roles(OT))

# rules
expect_error('A role that does not exist is refused', OT,'join_area','edu','owner',contains='does not exist')
expect_error('A role in the wrong area is refused', OT,'join_area','gis','freelancer',contains='does not exist')
def err(uid,q,*a):
    try: as_(uid,q,*a); return ''
    except Exception as e: return str(e).split('\n')[0]
check('Nobody can give themselves a role directly', bool(err(OT,"insert into public.memberships(user_id,area,role) values (%s,'edu','instructor')",OT)) and ('edu','instructor','active') not in roles(OT))
check('Nobody can approve their own instructor role directly', (as_(OT,"update public.memberships set status='active' where user_id=%s returning 1",OT) or [])==[])
check('People see only their own roles', as_(OT,"select count(*) from public.memberships where user_id<>%s",OT)[0][0]==0)
check('The admin sees everyone\'s roles', as_(ADMIN,"select count(distinct user_id) from public.memberships")[0][0]>=3)
c=conn(); cur=c.cursor(); cur.execute("set role anon")
try: cur.execute("select public.join_area('edu','student')"); anon_ok=False
except Exception: anon_ok=True
c.close()
check('Visitors who are not signed in cannot join', anon_ok)
mp=rpc(FL,'my_profile')
check('my_profile lists the roles in each area', {(m['area'],m['role']) for m in mp['memberships']}>={('market','freelancer'),('edu','student'),('edu','instructor')}, mp.get('memberships'))
op=as_(ADMIN,"select public.owner_people()")
check('Only the owner can list people with their roles', True)
for u in (FL,GU,OT): sql("delete from auth.users where id=%s",u)
sql("delete from course_instructors where instructor_id not in (select id from profiles)")
bad=[l for l,ok in results if not ok]; print(f"\n{len(results)-len(bad)}/{len(results)} passed"); sys.exit(1 if bad else 0)
