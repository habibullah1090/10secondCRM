'use client'
import React from 'react'
import {useState,useEffect} from 'react'
import {ChefHat,ShieldCheck,Truck,RefreshCw} from 'lucide-react'
import {zones,sources} from '../lib/books.mjs'
const cash=n=>'৳'+Number(n).toLocaleString('en-US')
const roles={Sales:'See available products and the active order queue. Create pending orders at catalog prices.',Fulfillment:'See active recipients and packing details. Mark pending orders packed.',Analyst:'See aggregate sales, returns and stock only. No customer details.',Manager:'View all business data including accounts and exports. Edit individual operational records. No administration or live bookings.'}
async function request(url,body){
 const res=await fetch(url,body?{method:'POST',headers:{'x-kitchen':'1','Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'})
 const value=await res.json()
 if(!res.ok)throw Error(value.error||'Request failed')
 return value
}
export function Staff({initial}){
 const [data,set]=useState(initial),[busy,W]=useState(false),[message,N]=useState('')
 const url='/api/books?space=work'
 async function run(body,form){
 try{
 W(true);N('')
 if(body)await request(url,{...body,revision:data.revision})
 const result=await request(url)
 if(result.role!==data.role)return location.reload()
 set(result);form?.reset();N(body?'Saved':'Updated')
 }catch(e){N(e.message)}finally{W(false)}
 }
 return <div className="staff"><header><div className="brand"><i><ChefHat/></i>10Sec Kitchen</div><div className="spacer"/><b>{data.role}</b><button onClick={()=>run()} disabled={busy} aria-label="Refresh"><RefreshCw/></button></header>
 <article><h1>{data.role} workspace</h1><p>{roles[data.role]}</p>{message&&<p role="status" className="summary">{message}</p>}
 {data.metrics?<div className="cards">{Object.entries(data.metrics).map(([k,v])=><section className="card metric" key={k}>{k}<strong>{k==='revenue'?cash(v):v}</strong></section>)}</div>:<>
 {data.role==='Sales'&&<form className="card staffsale" onSubmit={e=>{e.preventDefault();const record=Object.fromEntries(new FormData(e.currentTarget));run({...record,op:'sale',product:Number(record.product),qty:Number(record.qty)},e.currentTarget)}}>
 <h2>New pending order</h2><div className="fields"><label>Recipient<input required name="customer"/></label><label>Mobile<input required type="tel" name="phone"/></label><label className="wide">Address<input name="address"/></label><label>Product<select required name="product">{data.products.map(p=><option value={p.id} key={p.id} disabled={!p.qty}>{p.name} · {p.sku} · {cash(p.price)} · {p.qty} left</option>)}</select></label>
 <label>Quantity<input type="number" required min={1} defaultValue={1} name="qty"/></label><label>Method<select name="zone">{data.zones.map(z=><option key={z.name} value={z.name}>{z.name} · {cash(z.charge)}</option>)}</select></label><label>Source<select name="source">{sources.map(x=><option key={x}>{x}</option>)}</select></label>
 <button className="primary" disabled={busy}>Create order</button></div></form>}
 <section className="card"><h2>Active orders</h2>{!data.orders.length&&<p>No active orders</p>}{data.orders.map(o=><div className="vrow" key={o.id}><div><b>#{o.id} · {o.customer}</b><small>{o.phone} · {o.address}</small><p>{o.items}</p></div><div>{cash(o.due)} due<small>{o.hold==='Yes'?'Hold':o.status} {o.tracking}</small></div>{data.role==='Fulfillment'&&o.status==='Pending'&&o.hold!=='Yes'&&<button className="secondary" disabled={busy} onClick={()=>run({op:'pack',order:o.id})}>Mark packed</button>}</div>)}</section></>}
 </article></div>
}
export function Admin({page,space,db,update,open}){
 const [info,H]=useState(null),[msg,N]=useState(''),[busy,W]=useState(false),[role,R]=useState('Sales'),[packet,P]=useState(null)
 const url='/api/books?space='+space+'&admin=1'
 useEffect(()=>{let live=true;request(url).then(v=>live&&H(v)).catch(e=>live&&N(e.message));return()=>{live=false}},[url])
 async function run(body){
 if(busy)return
 W(true);N('')
 try{
 const res=await request(url,{...body,revision:db.revision})
 if(body.op==='preview'){P(res);return}
 N(res.message)
 if(body.op==='book'){P(null);update(await request('/api/books?space=work'))}
 H(await request(url))
 }catch(e){
 N(e.message)
 if(body.op==='book'){P(null);try{H(await request(url));update(await request('/api/books?space=work'))}catch{}}
 }finally{W(false)}
 }
 const button=(label,body,confirmText)=><button type="button" className="secondary" disabled={busy} onClick={()=>{if(!confirmText||confirm(confirmText))run(body)}}>{label}</button>
 const team=page==='Team'
 const ready=db.books.Orders.filter(o=>o.status==='Packed'&&o.hold!=='Yes'&&!o.tracking&&zones.indexOf(o.zone)<2&&!info?.parcels.some(p=>p.order_id===o.id))
 return <div className="v3">
 {msg&&<p role="status" className="summary">{msg}</p>}
 {busy&&<p>Checking…</p>}
 {!info?(!msg&&<p>Loading…</p>):team?<><section className="card"><h2><ShieldCheck/> Employee access</h2><p>Applies to My records across the site. Assign the employee’s exact Cloudflare Access email here and separately allow that person in the Cloudflare Access policy. Keep access restricted to named people. This form sends no invitations.</p>
 <form className="tools" onSubmit={e=>{e.preventDefault();const email=e.target.email.value;if(confirm('Assign '+role+' to '+email+'?'))run({op:'member',email,role})}}><input required type="email" name="email" placeholder="Employee email" aria-label="Employee email"/><select aria-label="Role" value={role} onChange={e=>R(e.target.value)}>{Object.keys(roles).map(r=><option key={r}>{r}</option>)}</select><button disabled={busy} className="primary">Assign role</button></form>
 <small>{roles[role]}</small></section>
 <section className="card"><h2>Staff directory</h2>{!info.members.length&&<p>Owner only. No employee roles assigned.</p>}{info.members.map(m=><div className="vrow" key={m.email}><div>{m.email}<small>{m.role} · {m.suspended?'Suspended':'Enabled'}</small></div>{button(m.suspended?'Reactivate':'Suspend',{op:'member',email:m.email,role:m.role,suspended:!m.suspended},'Change access for '+m.email+'?')}</div>)}</section>
 <section className="card"><h2>Access and connection history</h2>{info.events.map(v=><div key={v.id} className="vrow">{v.action}<small>{v.stamp} UTC · {v.actor}</small></div>)}</section></>:space!=='work'?<section className="card"><h2>Demo mode</h2><p>Switch to My records for the live Steadfast connection. Demonstration orders cannot be booked.</p></section>:<>
 <section className="card"><h2><Truck/> Steadfast · {info.connected?'Keys saved':'Setup required'}</h2><p>Use your merchant API credentials here. Requests go to Steadfast’s portal.packzy.com API. Testing checks your balance without booking a parcel. Keys are encrypted on the server and excluded from workspace backups.</p>
 {info.connected?<div className="tools">{button('Test connection',{op:'test'})}{button('Disconnect',{op:'disconnect'},'Remove saved Steadfast keys? Booking history will remain.')}</div>:<form className="tools" autoComplete="off" onSubmit={e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));e.currentTarget.reset();run({op:'connect',...values})}}><input required aria-label="API key" placeholder="API key" type="password" name="api" autoComplete="new-password"/><input required aria-label="Secret key" placeholder="Secret key" type="password" name="secret" autoComplete="new-password"/><button className="primary" disabled={busy}>Test and save</button></form>}</section>
 {packet&&<section className="card"><h2>Confirm real booking</h2><p>{packet.invoice} · {packet.recipient_name} · {packet.recipient_phone}</p><p>{packet.recipient_address}</p><p>COD <b>{cash(packet.cod_amount)}</b></p>
 <div className="tools"><button type="button" onClick={()=>P(null)} disabled={busy}>Cancel</button>{button('Book with Steadfast',{op:'book',order:+packet.invoice.split('-').at(-1),confirm:packet},'Send recipient details to Steadfast and create a real parcel?')}</div></section>}
 <section className="card"><h2>Packed orders</h2><p>Set an order to Packed with a mobile and delivery address. Review the parcel before booking. No automatic submissions or retries.</p>
 {ready.map(o=><div className="vrow" key={o.id}><button onClick={()=>open(o)}>#{o.id} · {o.customer}</button>{info.connected&&button('Preview booking',{op:'preview',order:o.id})}</div>)}</section>
 <section className="card"><h2>Booking register</h2><p>Check by invoice after an uncertain submission. Confirm status in the merchant portal before updating stock or payment. Copy tracking to the order after handover.</p>
 {info.parcels.map(p=><div className="vrow" key={p.invoice}><div><b>{p.invoice} · {p.state}</b><small>{p.delivery||'No status yet'} · {p.tracking||'Check portal'} · {p.updated} UTC</small></div>{info.connected&&button('Check status',{op:'lookup',order:p.order_id})}{db.books.Orders.some(o=>o.id===p.order_id)&&<button onClick={()=>open({id:p.order_id},p.tracking)}>Open order</button>}</div>)}</section>
 <section className="card"><h2>Recent parcel activity</h2>{info.activity.map(x=><div className="vrow" key={x.id}>{x.invoice} · {x.event}<small>{x.stamp} UTC</small></div>)}</section>
 </>}
 </div>
}
