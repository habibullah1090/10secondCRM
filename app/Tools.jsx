import React,{useState} from 'react'
import {phone} from '../lib/books.mjs'
const text={
 Overview:'Check revenue and expenses. Choose 7 days and open Revenue to see delivered orders by order date.',
 Alerts:'Review exceptions. Open a supplier due reminder and record a payment.',
 Reports:'Compare margins by order date. Check the stock loss on a returned order before judging ads.',
 Orders:'Enter a Quick sale. Save a draft for a chat enquiry, then select Pending to reserve stock. Only enter an advance after money arrives.',
 Flow:'Choose Needs attention to find holds. Open an order, fix the address and clear its hold.',
 Courier:'Print the queue for packing. Set Packed and then Shipped after handover. Local mode never submits bookings.',
 Templates:'Edit confirmation text. Use {name} for the recipient, then preview on an order.',
 Customers:'Keep addresses and consent. Find a buyer by phone and select an alternate address during checkout.',
 Leads:'Schedule sales follow-up. Set a due date, then convert a qualified lead to a customer.',
 Cases:'Resolve support requests. Link a damaged item to the sale and record the resolution.',
 Inventory:'Review units. Reserving 2 out of 10 leaves 8 available and 10 on hand.',
 Products:'Create a variant with a unique SKU, e.g. CUP-RED. Set its selling price and reorder point.',
 Movements:'Trace FIFO allocations. Open a negative movement to see the sale, or a receipt to see its supplier.',
 Reorder:'Estimate replenishment from the past 30 days. Review the suggestion and create a supplier PO.',
 Purchases:'How do I record a purchase? For goods received now, choose New batch. Find a supplier by phone or create one inline. Enter the item, quantity and goods price. For a future shipment, open Purchase orders and order 10 at ৳300. Save, reopen a line and choose Receive units. Enter 6 and a unique delivery slip. Enter a goods invoice number and due date. Add ৳120 separately paid freight and choose its account. Save. Inventory shows 6 at ৳320 each if there was no prior stock. Four remain on the PO. Reopen the batch and Pay supplier ৳1,000. Check ৳800 left in Suppliers. For multiple SKUs direct freight is split by units. Pay each batch separately.',
 Plans:'Track incoming stock. Add several SKUs to one PO and receive each line against its delivery slip.',
 Suppliers:'Check vendor balances. Open a supplier to change a phone number. Invoices are tracked per receipt line.',
 Campaigns:'Compare attributed sales to spend. Create a Facebook campaign, then select it on a sale.',
 Spend:'Enter one total per campaign each day, e.g. ৳300 from Bank. This also pays it from the account.',
 Money:'Post cash movements. For a ৳500 transfer select different accounts. Reverse errors with a reason.',
 Accounts:'Reconcile balances. Enter the bank statement amount to see any difference.',
 Receivables:'Record a verified net deposit. For ৳1,500 collected less ৳100 fees, a ৳1,350 payout leaves ৳50. A collection alone never credits cash.',
 Activity:'Trace money by date. Search for Advance to see incoming order payments.',
 Close:'Choose a day and compare opening plus inflows less outflows to closing. Statement differences apply to today only.',
 Settings:'Set defaults for new records. Choose WhatsApp and bKash, then open a fresh sale. Choosing an account does not post a payment.',
 Import:'Preview a CSV. Download a template, fill one test row and review errors before importing.',
 History:'Back up before changes. Download JSON from My records. Restoring replaces only the selected workspace.',
 Trash:'Restore a removed record. Select a deleted product to recover it. Linked records must exist first.',
 Guide:'Search by task. Try purchase or refund to find a screen.'
}
export function Help({go,titles}){
 const [query,set]=useState('')
 return <section className="card guide"><h2>Local owner handbook</h2><p>All screens are for the owner of this computer. Demo records are fictional. Use My records for your business.</p>
 <input aria-label="Search help" placeholder="Search help" value={query} onChange={e=>set(e.target.value)}/>
 {Object.entries(text).filter(([k,v])=>(k+' '+(titles[k]||'')+' '+v).toLowerCase().includes(query.toLowerCase())).map(([k,v])=><div className="chapter" key={k}><button className="link" onClick={()=>go(k)}>{titles[k]||k} →</button><p>{v}</p></div>)}</section>
}
export function Finder({b,edit}){
 const [q,set]=useState('')
 const hits=q.trim()?['Orders','Customers','Products','Suppliers','Leads','Cases'].flatMap(k=>b[k].filter(x=>['#'+x.id,x.customer,x.name,x.sku,x.phone,x.external,x.parcel,x.tracking,x.contact].some(v=>String(v||'').toLowerCase().includes(q.toLowerCase()))||phone(q).length>=4&&phone(x.phone).includes(phone(q))).map(x=>[k,x])).slice(0,10):[]
 return <div className="finder"><input aria-label="Global search" placeholder="Order, phone, SKU, tracking…" value={q} onChange={e=>set(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')set('')}}/>
 {q.trim()&&<div>{!hits.length&&<p>No matches</p>}{hits.map(([k,x])=><button key={k+x.id} onClick={()=>{set('');edit(k,x)}}>{k} #{x.id} · {x.customer||x.name}</button>)}<button onClick={()=>set('')}>Close</button></div>}</div>
}
