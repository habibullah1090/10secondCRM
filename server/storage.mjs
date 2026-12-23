import {prepare} from '../lib/v4.mjs'
import {upgrade,demo,empty,ledger,day,line,zones,sources,phone,round} from '../lib/books.mjs'
import {diff,apply,kinds} from '../lib/delta.mjs'
export class Problem extends Error {constructor(message,status=400){super(message);this.status=status}}
export function check(ok,message='Access denied',status=403){if(!ok)throw new Problem(message,status)}
export const input=(ok,m)=>check(ok,m,400)
export const sql=(db,q,...a)=>db.prepare(q).bind(...a)
export const event=(db,user,action)=>sql(db,'INSERT INTO security_events(actor,action) VALUES (?,?)',user.email,action)
const blank=()=>Object.fromEntries(kinds.map(k=>[k,[]]))
export const full=u=>['Owner','Manager'].includes(u.role)
export async function auth(req,env){
 const id=req.headers.get('oai-authenticated-user-id')
 const email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
 check(id&&email,'Sign in with your authorized Cloudflare Access account.',401)
 const db=env.DB
 if(email===env.KITCHEN_OWNER?.toLowerCase())return {email,id,role:'Owner'}
 const member=await sql(db,'SELECT * FROM members WHERE email=? AND suspended=0',email).first()
 check(member,'This account has no active role. Ask the owner to grant access.')
 if(!member.identity){
 const res=await sql(db,'UPDATE members SET identity=? WHERE email=? AND identity IS NULL AND suspended=0',id,email).run()
 check(res.meta.changes)
 }else check(member.identity===id)
 return {email,id,role:member.role}
}
const latest=(db,sp)=>sql(db,'SELECT revision FROM revisions WHERE space=? ORDER BY revision DESC LIMIT 1',sp)
function writes(db,sp,rev,changes,initial=false){
 const chunks=[]
 let lines=[],size=0
 for(const change of changes){
 const str=JSON.stringify(change)
 if(size+str.length>220000&&lines.length){chunks.push('['+lines.join(',')+']');lines=[];size=0}
 lines.push(str);size+=str.length+1
 }
 if(lines.length)chunks.push('['+lines.join(',')+']')
 const statements=[]
 if(!initial)for(const chunk of chunks){
 statements.push(sql(db,`INSERT INTO change_log(space,revision,kind,entity,prior)
 SELECT ?,?,j.value->>0,j.value->>1,r.data FROM json_each(?) j
 LEFT JOIN records r ON r.space=? AND r.kind=(j.value->>0) AND r.entity=(j.value->>1)`,sp,rev,chunk,sp))
 statements.push(sql(db,`DELETE FROM records WHERE space=? AND (kind,entity) IN
 (SELECT value->>0,value->>1 FROM json_each(?))`,sp,chunk))
 }
 for(const chunk of chunks)statements.push(sql(db,`INSERT INTO records(space,kind,entity,revision,data)
 SELECT ?,value->>0,value->>1,?,value->2 FROM json_each(?) WHERE value->>2 IS NOT NULL`,sp,rev,chunk))
 return statements
}
export async function load(db,sp){
 let head=await latest(db,sp).first()
 if(!head){
 const legacy=await sql(db,'SELECT * FROM books WHERE space=?',sp).first()
 const b=upgrade(legacy?JSON.parse(legacy.body):sp==='demo'?demo():empty())
 ledger(b)
 const rev=legacy?.revision||0
 try{await db.batch([sql(db,'INSERT INTO revisions(space,revision,actor,action) VALUES (?,?,?,?)',sp,rev,'system',legacy?'Migrate V2':'Initialize'),...writes(db,sp,rev,diff(blank(),b),true)])}
 catch(e){if(!String(e).includes('UNIQUE constraint failed: revisions'))throw e}
 }
 const [h,rows]=await db.batch([latest(db,sp),sql(db,'SELECT kind,data FROM records WHERE space=? ORDER BY kind,entity',sp)])
 const books=blank()
 for(const row of rows.results)books[row.kind].push(JSON.parse(row.data))
 return {books,revision:h.results[0].revision}
}
export async function history(db,sp){
 return (await sql(db,`SELECT revision-1 revision,stamp,action,actor FROM revisions WHERE space=? AND actor!='system'
 UNION ALL SELECT revision,stamp,action,'Legacy' FROM history WHERE space=? ORDER BY revision DESC LIMIT 100`,sp,sp).all()).results
}
export async function restore(db,sp,revision){
 const old=await sql(db,'SELECT previous FROM history WHERE space=? AND revision=?',sp,revision).first()
 if(old)return JSON.parse(old.previous)
 const [version,rows,back]=await db.batch([sql(db,'SELECT 1 FROM revisions WHERE space=? AND revision=?',sp,revision),sql(db,'SELECT kind,data FROM records WHERE space=?',sp),sql(db,`SELECT kind,entity,prior FROM change_log WHERE space=? AND revision>? ORDER BY revision DESC`,sp,revision)])
 input(version.results.length,'Unknown revision')
 const books=blank()
 for(const row of rows.results)books[row.kind].push(JSON.parse(row.data))
 return apply(books,back.results.map(r=>[r.kind,r.entity,JSON.parse(r.prior)]))
}
export function validateChanges(changes){
 input(Array.isArray(changes),'Update required. Reload the app.')
 const seen=new Set()
 for(const c of changes){
 input(Array.isArray(c)&&c.length===3,'Invalid change')
 const [k,id,v]=c
 input(kinds.includes(k)&&Number.isSafeInteger(id)&&id>0&&(v===null||v?.id===id)&&!seen.has(k+id),'Invalid or repeated record')
 seen.add(k+id)
 }
}
export function checkRevision(state,revision){
 check(state.revision===revision,'Workspace changed. Check current stock and payments before retrying. Reload to refresh.',409)
}
export async function commit(db,sp,user,state,changes,action,additional=[]){
 validateChanges(changes)
 const next=apply(state.books,changes)
 try{
 const updated=prepare(state.books,next,user.role==='Owner'&&(action==='Restore backup'||sp==='demo'&&action==='Reset demo'))
 changes=diff(state.books,updated)
 ledger(updated)
 }catch(e){throw new Problem(e.message)}
 const rev=state.revision+1
 const tasks=[sql(db,'INSERT INTO revisions(space,revision,actor,action) VALUES (?,?,?,?)',sp,rev,user.email,String(action||'Update').slice(0,160)),...writes(db,sp,rev,changes),...additional]
 try{await db.batch(tasks)}catch(e){if(String(e).includes('UNIQUE constraint failed'))throw new Problem('Conflict or duplicate. Reload to check the latest records.',409);throw e}
 return {revision:rev}
}
export function staffView(user,state){
 const b=state.books,L=ledger(b),orders=Object.values(L.orders)
 const common={role:user.role,revision:state.revision}
 if(user.role==='Analyst')return {...common,metrics:{delivered:orders.filter(o=>o.status==='Delivered').length,revenue:round(orders.reduce((a,o)=>a+o.revenue,0)),returned:orders.filter(o=>o.status==='Returned').length,units:Object.values(L.stock).reduce((a,p)=>a+p.qty,0)}}
 check(['Sales','Fulfillment'].includes(user.role))
 const items=o=>o.items.map(l=>L.stock[l.product].name+' × '+l.qty).join(', ')
 return {...common,products:Object.values(L.stock).map(({id,sku,name,qty,price})=>({id,sku,name,qty,price})),orders:orders.filter(o=>['Pending','Packed','Shipped'].includes(o.status)).reverse().map(o=>({id:o.id,customer:o.customer,phone:o.phone,address:o.address,items:items(o),due:o.due,status:o.status,hold:o.hold,tracking:o.tracking})),zones:zones.map((name,i)=>({name,charge:[b.Settings[0].outside,b.Settings[0].inside,0,0][i]}))}
}
export function staffChanges(user,state,data){
 const b=state.books
 if(user.role==='Sales'&&data.op==='sale'){
 const {customer,phone:mobile,address,qty,product,source,zone}=data
 const p=b.Products.find(p=>p.id===product),z=zones.indexOf(zone),s=b.Settings[0]
 input(p&&z>=0&&sources.includes(source)&&Number.isInteger(qty)&&qty>0&&typeof customer==='string'&&customer.trim()&&typeof address==='string'&&(z>1||address.trim())&&/^01[3-9]\d{8}$/.test(phone(mobile)),'Check recipient, mobile, product and quantity.')
 const id=b.Orders.reduce((m,o)=>Math.max(m,o.id),0)+1
 return [['Orders',id,{id,date:day(),customer,phone:phone(mobile),address,zone,source,items:[{...line(p),qty}],status:'Pending',discount:0,extra:0,back:day(),advance:0,account:1,basis:'Net COD',delivery:[s.outside,s.inside,0,0][z],courier:[s.outsideFee,s.insideFee,0,0][z],cod:z<2?s.rate:0}]]
 }
 if(user.role==='Fulfillment'&&data.op==='pack'){
 const o=b.Orders.find(o=>o.id===data.order)
 input(o&&o.status==='Pending'&&o.hold!=='Yes','Order is unavailable or held')
 return [['Orders',o.id,{...o,status:'Packed'}]]
 }
 throw new Problem('Role does not permit this action.',403)
}
