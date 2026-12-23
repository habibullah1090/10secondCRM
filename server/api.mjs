import {auth,full,load,check,input,sql,event,history,restore,commit,staffView,staffChanges,checkRevision,Problem} from './storage.mjs'
import {courier} from './courier.mjs'
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private,no-store','Vary':'Cookie'}})
export async function handle(req,env){
 try{
 const user=await auth(req,env),db=env.DB,params=new URL(req.url).searchParams
 const sp=params.get('space'),owner=user.role==='Owner',isFull=full(user)
 input(['demo','work'].includes(sp),'Unknown workspace')
 const post=req.method==='POST'
 if(post)check(req.headers.get('x-kitchen')==='1'&&req.headers.get('content-type')?.includes('application/json')&&['same-origin','none',null].includes(req.headers.get('sec-fetch-site')),'Invalid origin')
 const body=post?await req.json():{}
 if(params.has('admin')){
 check(owner)
 if(!post){
 const [members,events,connection,parcels,activity]=await db.batch(['SELECT email,role,suspended,updated FROM members ORDER BY email','SELECT * FROM security_events ORDER BY id DESC LIMIT 30','SELECT updated FROM courier_config','SELECT * FROM parcels ORDER BY updated DESC','SELECT * FROM parcel_events ORDER BY id DESC LIMIT 50'].map(q=>db.prepare(q)))
 return reply({members:members.results,events:events.results,connected:!!connection.results.length,parcels:parcels.results,activity:activity.results})
 }
 if(body.op==='member'){
 const email=String(body.email).trim().toLowerCase()
 input(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)&&email!==user.email&&email.length<=254,'Enter a different, valid staff email.')
 input(['Manager','Sales','Fulfillment','Analyst'].includes(body.role),'Invalid role')
 const suspended=body.suspended?1:0
 await db.batch([sql(db,'INSERT INTO members(email,role,suspended) VALUES (?,?,?) ON CONFLICT(email) DO UPDATE SET role=excluded.role,suspended=excluded.suspended,updated=CURRENT_TIMESTAMP',email,body.role,suspended),event(db,user,(suspended?'Suspend ':'Assign '+body.role+' to ')+email)])
 return reply({message:'Employee role saved'})
 }
 return reply(await courier(env,user,sp,['preview','book'].includes(body.op)?await load(db,sp):null,body))
 }
 if(params.has('history')||params.has('restore')){
 check(owner&&!post)
 return reply(params.has('history')?await history(db,sp):await restore(db,sp,Number(params.get('restore'))))
 }
 const actual=isFull?sp:'work'
 const state=await load(db,actual)
 if(!post)return reply(isFull?{...state,role:user.role}:staffView(user,state))
 checkRevision(state,body.revision)
 if(!isFull){
 const changes=staffChanges(user,state,body)
 return reply(await commit(db,actual,user,state,changes,body.op+' #'+changes[0][1]))
 }
 check(body.op==='update')
 if(!owner){
 check(body.changes?.length===1&&body.changes[0][2]!==null&&body.changes[0][0]!=='Settings','Only the owner can change preferences, import or remove records.')
 }
 return reply(await commit(db,actual,user,state,body.changes,body.action))
 }catch(e){
 if(e instanceof Problem)return reply({error:e.message},e.status)
 return reply({error:'Could not complete the request. Refresh to check the latest saved state.'},500)
 }
}
