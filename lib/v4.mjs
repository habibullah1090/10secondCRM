import {ledger,phone,zones,day,sum,round,line} from './books.mjs'
const fulfilled=o=>['Shipped','Delivered','Returned'].includes(o.status)
export function prepare(previous,next,restore=false){
 const old=ledger(previous),fresh=ledger(next)
 const before=new Map(previous.Orders.map(o=>[o.id,o]))
 const snapshot=o=>o.items.map(l=>[l.product,l.qty,Math.round(l.issued*100)])
 const Orders=next.Orders.map(o=>{
  const prior=restore?null:before.get(o.id)
  const locked=prior&&fulfilled(prior)
  const current=snapshot(fresh.orders[o.id])
  const original=locked?JSON.parse(prior.costLock||JSON.stringify(snapshot(old.orders[o.id]))):current
  if(locked&&(!fulfilled(o)||JSON.stringify(original)!==JSON.stringify(current))){
   throw Error('Change would rewrite fulfilled stock cost or quantity on #'+o.id+'. Use a return or restore a verified backup.')
  }
  if(restore&&o.costLock&&JSON.stringify(current)!==o.costLock)throw Error('Cost snapshot mismatch on #'+o.id)
  const result={...o}
  if(fulfilled(o))result.costLock=JSON.stringify(current)
  if(zones.indexOf(o.zone)<2)result.parcel=prior?.parcel||'SK-'+o.id
  else delete result.parcel
  return result
 })
 for(const c of next.Customers){
  const same=previous.Customers.find(x=>x.id===c.id)
  if(!restore&&phone(c.phone)&&phone(c.phone)!==phone(same?.phone)&&next.Customers.some(x=>x.id!==c.id&&phone(x.phone)===phone(c.phone)))throw Error('Phone already on file. Select the existing profile.')
 }
 return {...next,Orders}
}
export function repeat(o,stock){
 const requested=new Map()
 const items=o.items.map(l=>{
  const p=stock[l.product]
  requested.set(p.id,(requested.get(p.id)||0)+l.qty)
  if(requested.get(p.id)>p.qty)throw Error(p.name+' only has '+p.qty+' available.')
  return {...line(p),qty:l.qty}
 })
 return {customer:o.customer,phone:o.phone||'',address:o.address||'',client:o.client||0,items,status:'Draft',advance:0,discount:0}
}
export function dailyClose(L,date){
 return L.accounts.map(a=>{
  const ts=L.transactions.filter(t=>t.account===a.id),today=ts.filter(t=>t.date===date)
  const start=round(a.opening+sum(ts.filter(t=>t.date<date),'amount'))
  const incoming=sum(today.filter(t=>t.amount>0),'amount'),outgoing=-sum(today.filter(t=>t.amount<0),'amount')
  const ending=round(start+incoming-outgoing)
  return {name:a.name,start,incoming,outgoing,ending,difference:date===day()&&a.statement!=null&&a.statement!==''?round(ending-a.statement):null}
 })
}
export function forecast(p,L,days){
 const recent=Object.values(L.orders).filter(o=>fulfilled(o)&&o.date>=day(29))
 const demand=sum(recent,o=>sum(o.items.filter(l=>l.product===p.id),l=>l.qty-l.ret))
 const incoming=sum(L.plans.filter(x=>x.product===p.id),'remaining')
 const suggest=Math.max(0,Math.ceil(demand*days/30)+p.low-p.qty-incoming)
 return {demand,incoming,suggest,cover:demand?round(30*p.qty/demand):null}
}
export function mergeProfiles(b,keep,remove,reason){
 const a=b.Customers.find(c=>c.id===keep),z=b.Customers.find(c=>c.id===remove)
 if(!a||!z||keep===remove||!reason?.trim())throw Error('Select two profiles and give a reason.')
 const consent=[a,z].some(c=>c.consent==='Opted out')?'Opted out':[a,z].every(c=>c.consent==='Opted in')?'Opted in':'Unknown'
 const review=[a,z].find(c=>c.risk==='Review')
 const merged={...a,consent,alternate:a.alternate||z.address||z.alternate||'',tags:[...new Set([a.tags,z.tags].filter(Boolean))].join(', '),note:[a.note,'Merged #'+remove+' · '+[z.name,z.phone,z.address,z.alternate,z.social,z.note,reason].filter(Boolean).join(' · ')].filter(Boolean).join('\n'),...(review?{risk:'Review',reason:review.reason||reason}:{})}
 const next={...b,Customers:b.Customers.filter(c=>c.id!==remove).map(c=>c.id===keep?merged:c)}
 for(const k of ['Orders','Cases','Leads'])next[k]=b[k].map(x=>x.client===remove?{...x,client:keep}:x)
 return next
}
export function trash(b,kind,id){
 const x=b[kind].find(x=>x.id===id)
 const entry={id:Math.max(0,...b.Trash.map(t=>t.id))+1,kind,original:id,date:day(),label:x.name||x.invoice||x.date||'',payload:JSON.stringify(x)}
 return {...b,[kind]:b[kind].filter(x=>x.id!==id),Trash:[...b.Trash,entry]}
}
export function recover(b,t){
 const x=JSON.parse(t.payload),k=t.kind
 if(b[k].some(v=>v.id===x.id))x.id=Math.max(...b[k].map(v=>v.id))+1
 return {...b,[k]:[...b[k],x].sort((a,b)=>a.id-b.id),Trash:b.Trash.filter(v=>v.id!==t.id)}
}

// Retain actual customer money and courier deductions when goods come back after settlement.
export function retainSettlement(item,prior){
 if(!prior||prior.status!=='Delivered'||prior.settledGross!=null||!prior.received)return item
 const returning=item.status==='Returned'||item.items.some((l,i)=>(l.returned||0)>(prior.items[i]?.ret||0))
 if(!returning)return item
 if(prior.collected==null||prior.collected==='')throw Error('Save the verified gross collection on the delivered order before processing the return.')
 if(prior.actualFees==null||prior.actualFees==='')throw Error('Save actual shipping and COD fees before processing this settled return.')
 return {...item,settledGross:prior.collected,settledFees:prior.deductions,settledNet:prior.payout}
}
