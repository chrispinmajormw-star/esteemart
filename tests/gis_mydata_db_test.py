"""EstemGIS My data: people's own layers. Run against a LOCAL copy only."""
import sys, json
sys.argv=[sys.argv[0]]
exec(open(__file__.replace('gis_mydata_db_test.py','lms_db_test.py')).read().split('# ---------- setup')[0])
OWNER='11111111-1111-1111-1111-111111111111'
def err(uid,q,*a):
    try: as_(uid,q,*a); return ''
    except Exception as e: return str(e).split('\n')[0]
sql("delete from gis_datasets where name like 'T %%'")
P=lambda lon,lat: json.dumps({"type":"Point","coordinates":[lon,lat]})
FIELDS=json.dumps([{"key":"type","label":"Type","type":"choice","options":["Clinic","Hospital"]},{"key":"phone","label":"Phone","type":"phone"}])

d=as_(STU,"insert into gis_datasets(name,geom_type,fields,org_name,owner,feature_count,hidden_by_admin) values ('T Our clinics','Point',%s::jsonb,'Kalibu Health',%s,99,true) returning id::text",FIELDS,OWNER)[0][0]
row=sql("select owner::text, feature_count, hidden_by_admin, visibility from gis_datasets where id=%s",d)[0]
check('A signed-in person creates a layer; owner, count and hidden flag cannot be faked', row==(STU,0,False,'private'), row)
f1=as_(STU,"insert into gis_features(dataset_id,geom,props) values (%s,%s::jsonb,%s::jsonb) returning id::text",d,P(35.32,-15.38),json.dumps({"name":"Zomba Clinic","type":"Clinic","phone":"+265 1 525 000"}))[0][0]
as_(STU,"insert into gis_features(dataset_id,geom,props) values (%s,%s::jsonb,'{\"name\":\"Domasi\"}'::jsonb)",d,P(35.40,-15.28))
check('Features are added, and the layer counts them', sql("select feature_count from gis_datasets where id=%s",d)[0][0]==2)
e=err(STU,"insert into gis_features(dataset_id,geom) values (%s,'{\"type\":\"Polygon\",\"coordinates\":[[[35,-15],[35.1,-15],[35.1,-15.1],[35,-15]]]}'::jsonb)",d)
check('A point layer refuses other shapes', 'point shapes only' in e, e)
check('Broken geometry is refused', bool(err(STU,"insert into gis_features(dataset_id,geom) values (%s,'{\"type\":\"Point\"}'::jsonb)",d)))
as_(STU,"update gis_datasets set geom_type='Polygon', name='T Our clinics (Zomba)' where id=%s",d)
check('The shape type of a layer cannot change; the name can', sql("select geom_type,name from gis_datasets where id=%s",d)[0]==('Point','T Our clinics (Zomba)'))
OTHER=sql("select id::text from profiles where id<>%s and id<>%s and id not in (select user_id from admins) limit 1",STU,OWNER)
OTHER=OTHER[0][0] if OTHER else None
if OTHER:
    check('Private: another signed-in person cannot see the layer or its features', as_(OTHER,"select count(*) from gis_datasets where id=%s",d)[0][0]==0 and as_(OTHER,"select count(*) from gis_features where dataset_id=%s",d)[0][0]==0)
    check('...nor open it through a link', rpc(OTHER,'gis_shared_dataset',d) is None)
    check('...nor add features to it', bool(err(OTHER,"insert into gis_features(dataset_id,geom) values (%s,%s::jsonb)",d,P(35,-15))))
    check('...nor change or delete it', (as_(OTHER,"update gis_datasets set name='T hacked' where id=%s returning 1",d) or [])==[] and (as_(OTHER,"delete from gis_datasets where id=%s returning 1",d) or [])==[])
check('Admins can see private layers (for support)', as_(OWNER,"select count(*) from gis_datasets where id=%s",d)[0][0]==1)
check('...but cannot edit someone else\'s layer', (as_(OWNER,"update gis_datasets set name='T admin edit' where id=%s returning 1",d) or [])==[])
c=conn(); cur=c.cursor(); cur.execute("set role anon"); cur.execute("select count(*) from gis_datasets where id=%s",(d,)); anon=cur.fetchone()[0]; c.rollback()
check('Visitors who are not signed in cannot see private layers', anon==0)

as_(STU,"update gis_datasets set visibility='link' where id=%s",d)
sd=rpc(OTHER or OWNER,'gis_shared_dataset',d)
check('"Anyone with the link": the layer opens from its link, with its features', sd and sd['name']=='T Our clinics (Zomba)' and len(sd['features'])==2 and sd['org_name']=='Kalibu Health', sd)
c=conn(); cur=c.cursor(); cur.execute("set role anon"); cur.execute("select public.gis_shared_dataset(%s)",(d,)); a2=cur.fetchone()[0]; cur.execute("select count(*) from gis_datasets where id=%s",(d,)); listed=cur.fetchone()[0]; c.rollback()
check('...even for visitors who are not signed in', a2 is not None and len(a2['features'])==2)
check('...but link layers are not listed anywhere', listed==0)

as_(STU,"update gis_datasets set visibility='public' where id=%s",d)
c=conn(); cur=c.cursor(); cur.execute("set role anon"); cur.execute("select count(*) from gis_datasets where id=%s",(d,)); pub=cur.fetchone()[0]; cur.execute("select count(*) from gis_features where dataset_id=%s",(d,)); pubf=cur.fetchone()[0]; c.rollback()
check('Public: listed for everyone, with its features', pub==1 and pubf==2)
check('Only admins can hide a public layer', bool(err(STU,"select public.gis_dataset_set_hidden(%s,true)",d)))
rpc(OWNER,'gis_dataset_set_hidden',d,True)
c=conn(); cur=c.cursor(); cur.execute("set role anon"); cur.execute("select count(*) from gis_datasets where id=%s",(d,)); hid=cur.fetchone()[0]; cur.execute("select public.gis_shared_dataset(%s)",(d,)); hl=cur.fetchone()[0]; c.rollback()
check('A hidden layer disappears for everyone else, link included', hid==0 and hl is None)
as_(STU,"update gis_datasets set hidden_by_admin=false where id=%s",d)
check('...and the owner cannot unhide it themselves', sql("select hidden_by_admin from gis_datasets where id=%s",d)[0][0] is True)
check('...but still sees and keeps their own data', as_(STU,"select feature_count from gis_datasets where id=%s",d)[0][0]==2)
rpc(OWNER,'gis_dataset_set_hidden',d,False)

as_(STU,"update gis_features set props=props||'{\"beds\":\"12\"}'::jsonb where id=%s",f1)
check('The owner can edit a feature', sql("select props->>'beds' from gis_features where id=%s",f1)[0][0]=='12')
as_(STU,"delete from gis_features where id=%s",f1)
check('Deleting a feature updates the count', sql("select feature_count from gis_datasets where id=%s",d)[0][0]==1)
as_(STU,"delete from gis_datasets where id=%s",d)
check('Deleting a layer deletes its features', sql("select count(*) from gis_features where dataset_id=%s",d)[0][0]==0)
print(f"\n{sum(1 for r in results if r[1])}/{len(results)} passed")
