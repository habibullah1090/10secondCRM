import {ledger,phone,zones} from '../lib/books.mjs'
import {Problem,check,input,sql,event,commit,checkRevision} from './storage.mjs'
const enc=new TextEncoder()
const pack=x=>btoa(String.fromCharCode(...new Uint8Array(x)))
const unpack=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0))
async function vault(env,raw,stored){
 check(/^[a-f0-9]{64}$/.test(env.KITCHEN_VAULT),'Vault is unavailable.',503)
 const key=await crypto.subtle.importKey('raw',Uint8Array.from(env.KITCHEN_VAULT.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['encrypt','decrypt'])
 const [nonce,cipher]=stored?stored.split('.'):[]
 const iv=stored?unpack(nonce):crypto.getRandomValues(new Uint8Array(12))
 const alg={name:'AES-GCM',iv}
 if(raw)return pack(iv)+'.'+pack(await crypto.subtle.encrypt(alg,key,enc.encode(JSON.stringify(raw))))
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(alg,key,unpack(cipher))))
}
async function call(keys,path,data){
 try{
 const res=await fetch('https://portal.packzy.com/api/v1/'+path,{method:data?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(12000),headers:{'Api-Key':keys.api,'Secret-Key':keys.secret,'Content-Type':'application/json','Accept':'application/json'},body:data?JSON.stringify(data):undefined})
 const result=await res.json()
 if(!res.ok||Number(result.status)!==200)throw Error()
 return result
 }catch{throw new Problem('Steadfast did not confirm the request. Check your credentials and merchant portal.',502)}
}
export function payload(state,id){
 const o=ledger(state.books).orders[id]
 input(o&&o.status==='Packed'&&o.hold!=='Yes'&&!o.tracking&&zones.indexOf(o.zone)<2,'Choose a packed courier order without a hold or tracking ID.')
 input(o.customer.trim().toLowerCase()!=='guest'&&o.customer.length<=100&&o.address?.trim()&&o.address.length<=490&&/^01[3-9]\d{8}$/.test(phone(o.phone)),'Enter a recipient, Bangladesh mobile and complete address.')
 return {invoice:'10SK-V3-'+o.id,recipient_name:o.customer,recipient_phone:phone(o.phone),recipient_address:o.address,cod_amount:o.due}
}
const log=(db,user,invoice,msg)=>sql(db,'INSERT INTO parcel_events(invoice,actor,event) VALUES (?,?,?)',invoice,user.email,msg)
export async function courier(env,user,sp,state,data){
 check(user.role==='Owner'&&sp==='work','Only the owner can use Steadfast in My records.')
 const db=env.DB
 const config=await sql(db,'SELECT sealed FROM courier_config WHERE id=1').first()
 if(data.op==='disconnect'){
 await db.batch([sql(db,'DELETE FROM courier_config'),event(db,user,'Disconnected Steadfast')]);return {message:'Disconnected'}
 }
 if(data.op==='preview')return payload(state,data.order)
 const keys=data.op==='connect'?{api:data.api?.trim(),secret:data.secret?.trim()}:config&&await vault(env,null,config.sealed)
 input(keys&&[keys.api,keys.secret].every(x=>typeof x==='string'&&/^[!-~]{1,512}$/.test(x)),'Enter both Steadfast keys.')
 if(['connect','test'].includes(data.op)){
 const result=await call(keys,'get_balance')
 input(result.current_balance!=null&&Number.isFinite(+result.current_balance),'Unexpected balance response.')
 if(data.op==='connect'){
 const sealed=await vault(env,keys)
 await db.batch([sql(db,'INSERT OR REPLACE INTO courier_config(id,sealed) VALUES (1,?)',sealed),event(db,user,'Connected Steadfast')])
 }
 return {message:'Connected · Merchant balance ৳'+result.current_balance}
 }
 if(data.op==='lookup'){
 const p=await sql(db,'SELECT * FROM parcels WHERE order_id=?',data.order).first()
 input(p,'No booking for this order')
 const r=await call(keys,'status_by_invoice/'+encodeURIComponent(p.invoice))
 input(typeof r.delivery_status==='string'&&r.delivery_status.length<=100,'No confirmed delivery status. Check the merchant portal.')
 await db.batch([sql(db,'UPDATE parcels SET delivery=?,updated=CURRENT_TIMESTAMP WHERE invoice=?',r.delivery_status,p.invoice),log(db,user,p.invoice,'Lookup: '+r.delivery_status)])
 return {message:'Steadfast reports '+r.delivery_status+'. Review before changing order status.'}
 }
 check(data.op==='book')
 checkRevision(state,data.revision)
 const packet=payload(state,data.order)
 input(JSON.stringify(data.confirm)===JSON.stringify(packet),'Preview this exact booking before submitting.')
 const inv=packet.invoice
 await commit(db,sp,user,state,[],'Reserve booking '+inv,[sql(db,"INSERT INTO parcels(invoice,order_id,revision,state,actor) VALUES (?,?,?,'Checking',?)",inv,data.order,state.revision,user.email),log(db,user,inv,'Submitted')])
 let result
 try{
 result=(await call(keys,'create_order',packet)).consignment
 if(!result?.tracking_code||!result.consignment_id||result.invoice!==inv)throw Error()
 }catch{
 await db.batch([sql(db,"UPDATE parcels SET state='Unconfirmed' WHERE invoice=?",inv),log(db,user,inv,'Unconfirmed')])
 throw new Problem('Booking unconfirmed. Refresh, look up this invoice and check the portal. Do not resubmit.',409)
 }
 const tracking=String(result.tracking_code)
 await db.batch([sql(db,"UPDATE parcels SET state='Booked',tracking=?,consignment=?,updated=CURRENT_TIMESTAMP WHERE invoice=?",tracking,String(result.consignment_id),inv),log(db,user,inv,'Booked')])
 return {message:'Booked · '+tracking+'. Mark shipped only after courier handover.'}
}
