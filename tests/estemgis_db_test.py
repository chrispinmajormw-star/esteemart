"""EstemGIS database tests: inquiries, saved maps, favourites and admin stats.
Run against a LOCAL copy only (same setup as lms_db_test.py), after estemgis.sql and lms-phase4.sql."""
import json, sys
sys.argv=[sys.argv[0]]
exec(open(__file__.replace('estemgis_db_test.py','lms_db_test.py')).read().split('# ---------- setup')[0])
STU2='5a000000-0000-0000-0000-000000000005'

def as_role(role,uid,q,*a,headers=None):
    c=conn(); cur=c.cursor()
    cur.execute(f"set role {role}"); cur.execute("select set_config('request.uid',%s,false)",(uid or '',))
    cur.execute("select set_config('request.headers',%s,false)",(json.dumps(headers or {}),))
    try:
        cur.execute(q,a)
        try: return cur.fetchall()
        except psycopg2.ProgrammingError: return None
    finally: c.close()
def blocked(role,uid,q,*a):
    try: r=as_role(role,uid,q,*a)
    except Exception: return True
    return not r or r==[(0,)]
def err(role,uid,q,*a,headers=None):
    try: as_role(role,uid,q,*a,headers=headers); return ''
    except Exception as e: return str(e).split('\n')[0]

sql("delete from gis_inquiries where email like '%%@gis.test'; delete from gis_maps; delete from gis_favorites; delete from app_rate_hits")
INS="insert into public.gis_inquiries(contact_name,email,project_title,description,service,status,notes) values (%s,%s,%s,%s,%s,%s,%s)"
D='We need flood exposure maps for three TAs in Nsanje district.'
ip={'x-forwarded-for':'10.0.0.1'}

# visitors
check('A visitor can send a GIS project request', err('anon',None,INS,'Ama Phiri','ama@gis.test','Nsanje flood map',D,'Disaster risk and hazard mapping','new','',headers=ip)=='')
check('The email is stored in lower case', sql("select email from gis_inquiries where contact_name='Ama Phiri'")==[('ama@gis.test',)])
check('A visitor cannot read requests', blocked('anon',None,"select * from public.gis_inquiries"))
err('anon',None,INS,'Bad','bad@gis.test','Title here',D,'','won','hello',headers={'x-forwarded-for':'10.0.0.2'})
check('A visitor cannot mark their own request as won or add internal notes (reset to new)', sql("select status,notes from gis_inquiries where email='bad@gis.test'") in ([], [('new','')]))
check('A too-short description is refused', bool(err('anon',None,INS,'Short','s@gis.test','Title',"too short",'','new','',headers={'x-forwarded-for':'10.0.0.4'})))
check('An invalid email is refused', bool(err('anon',None,INS,'Mail','not-an-email','Title here',D,'','new','',headers={'x-forwarded-for':'10.0.0.5'})))
# rate limit: 4 per hour per email
for i in range(4): err('anon',None,INS,'Spam','spam@gis.test',f'Spam {i} title',D,'','new','',headers={'x-forwarded-for':'10.0.9.9'})
check('The fifth request in an hour from one email is refused', 'too many' in err('anon',None,INS,'Spam','spam@gis.test','Spam 5 title',D,'','new','',headers={'x-forwarded-for':'10.0.9.9'}).lower())
check('A visitor cannot call the admin stats', 'permission denied' in err('anon',None,"select public.gis_admin_stats()"))

# signed-in users
check('A signed-in student cannot read requests', blocked('authenticated',STU,"select * from public.gis_inquiries"))
check('A student gets no admin stats', as_role('authenticated',STU,"select public.gis_admin_stats()")==[(None,)])
check('A student can save a map', err('authenticated',STU,"insert into public.gis_maps(owner,title,state) values (%s,'Chikwawa health','{\"z\":9}')",STU)=='')
check('A student cannot save a map as someone else', bool(err('authenticated',STU,"insert into public.gis_maps(owner,title,state) values (%s,'x','{}')",STU2)))
check('A student sees their own map', as_role('authenticated',STU,"select count(*) from public.gis_maps")==[(1,)])
check('Another student cannot see it', as_role('authenticated',STU2,"select count(*) from public.gis_maps")==[(0,)])
check('Another student cannot delete it', (as_role('authenticated',STU2,"delete from public.gis_maps returning 1") or [])==[] and sql("select count(*) from gis_maps")==[(1,)])
check('A map made public can be read by others', (as_role('authenticated',STU,"update public.gis_maps set is_public=true returning 1") or [])==[(1,)] and as_role('authenticated',STU2,"select count(*) from public.gis_maps")==[(1,)])
check('Others still cannot change a public map', (as_role('authenticated',STU2,"update public.gis_maps set title='hacked' returning 1") or [])==[])
check('A huge map state is refused', bool(err('authenticated',STU,"insert into public.gis_maps(owner,title,state) values (%s,'big',%s::jsonb)",STU,json.dumps({'x':''.join(chr(65+(i*7919)%26) for i in range(300000))}))))
check('A student can keep favourite datasets', err('authenticated',STU,"insert into public.gis_favorites(dataset_key,title,source) values ('masdap:geonode:roads','Roads','masdap')")=='' and as_role('authenticated',STU2,"select count(*) from public.gis_favorites")==[(0,)])

# requests linked to the signed-in account
err('authenticated',STU,INS,'Stu Dent','stu@gis.test','Mapping my village',D,'','new','',headers={'x-forwarded-for':'10.1.0.1'})
check('A request sent while signed in is linked to that account', sql("select user_id::text from gis_inquiries where email='stu@gis.test'")==[(STU,)])
check('The person sees their own request', as_role('authenticated',STU,"select count(*) from public.gis_inquiries")==[(1,)])
check('Another person cannot see it', blocked('authenticated',STU2,"select * from public.gis_inquiries"))
err('authenticated',STU2,"insert into public.gis_inquiries(contact_name,email,project_title,description,user_id) values ('Fake','fake@gis.test','Pretend title',%s,%s)",D,STU,headers={'x-forwarded-for':'10.1.0.2'})
check('Nobody can file a request under someone else\'s account', sql("select user_id::text from gis_inquiries where email='fake@gis.test'")==[(STU2,)])
err('anon',None,INS,'Anon','anon2@gis.test','Anon title here',D,'','new','',headers={'x-forwarded-for':'10.1.0.3'})
check('A visitor\'s request has no account', sql("select user_id is null from gis_inquiries where email='anon2@gis.test'")==[(True,)])

# admin
check('The admin reads every request', as_role('authenticated',ADMIN,"select count(*) from public.gis_inquiries")[0][0]>=5)
st=as_role('authenticated',ADMIN,"select public.gis_admin_stats()")[0][0]
check('The admin sees the numbers', st and st['maps_total']==1 and st['inquiries_new']>=5, st)
check('The admin can update a request', (as_role('authenticated',ADMIN,"update public.gis_inquiries set status='quoted', notes='Sent quote' where email='ama@gis.test' returning status") or [])==[('quoted',)])
check('Updating sets updated_at', sql("select updated_at>created_at from gis_inquiries where email='ama@gis.test'")==[(True,)])

sql("delete from gis_inquiries where email like '%%@gis.test'; delete from gis_maps; delete from gis_favorites")
bad=[l for l,ok in results if not ok]
print(f"\n{len(results)-len(bad)}/{len(results)} passed"); sys.exit(1 if bad else 0)
