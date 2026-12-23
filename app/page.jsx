'use client'
import React from 'react'
import {prepare,dailyClose,forecast,repeat,mergeProfiles,trash,recover,retainSettlement} from '../lib/v4.mjs'
import {Help,Finder} from './Tools'
import {Admin,Staff} from './Operations'
import {diff} from '../lib/delta.mjs'
import {useState,useEffect} from 'react'
import {LayoutDashboard,ShoppingBag,Boxes,Package,Truck,ArrowLeftRight,ShoppingCart,ChefHat,Plus,Download,CalendarDays,Menu,X,ChartNoAxesCombined,Wallet,Search,Pencil,ChevronDown,BookOpen,LockKeyhole,TriangleAlert,PackagePlus,RotateCcw,Store,Trash2} from 'lucide-react'
const cloud=import.meta.env.MODE==='cloudflare'
const colors=['#f3ab43','#6487df','#179e83','#dc6770']
const cash=n=>(n<0?'−':'')+'৳'+Math.abs(round(n)).toLocaleString('en-US',{minimumFractionDigits:round(n)%1?2:0})
const date=d=>new Date(d+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
function csv(rows,title){
 if(!rows.length)return
 const quote=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,m=>typeof v==='number'?m:"'"+m).replaceAll('"','""')+'"'
 const keys=[...new Set(rows.flatMap(Object.keys))];if(title.endsWith('-template'))rows=[]
 const url=URL.createObjectURL(new Blob(['\uFEFF'+[keys,...rows.map(r=>keys.map(k=>r[k]))].map(a=>a.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a');a.href=url;a.download=title+'-'+day()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function Chart({data}){
 const [hover,H]=useState(null)
 const max=Math.max(1000,...data.map(x=>x.sales),...data.map(x=>x.profit)),step=Math.ceil(max/4000)*1000
 const low=Math.min(0,Math.floor(Math.min(...data.map(d=>d.profit))/step))
 const y=v=>170*(4-v/step)/(4-low),x=i=>i*600/(data.length-1)
 const path=k=>data.map((v,i)=>i?'C'+(x(i)-x(1)/2)+' '+y(data[i-1][k])+' '+(x(i)-x(1)/2)+' '+y(v[k])+' '+x(i)+' '+y(v[k]):'M0 '+y(v[k])).join(' ')
 const d=data[hover]
 return <section className="card chart"><div className="row"><h2>Sales performance</h2><div className="legend"><span>Revenue</span><span>Profit</span></div></div>
 <div className="plot" onPointerLeave={()=>H(null)} onPointerMove={e=>{const b=e.currentTarget.getBoundingClientRect();H(Math.round((e.clientX-b.left)/b.width*(data.length-1)))}}>
 {Array.from({length:5-low},(_,i)=><div className="grid" key={i} style={{top:i*100/(4-low)+'%'}}><small>৳{4-i?((4-i)*step/1000)+'k':0}</small></div>)}
 <svg viewBox="0 0 600 170" preserveAspectRatio="none"><defs><linearGradient id="fill" x2="0" y2="1"><stop stopColor="#ff752d" stopOpacity=".24"/><stop offset="1" stopColor="#ff752d" stopOpacity=".01"/></linearGradient></defs>
 <path d={path('sales')+' L600 '+y(0)+' L0 '+y(0)+' Z'} fill="url(#fill)"/>
 {['sales','profit'].map((k,i)=><path key={k} d={path(k)} fill="none" stroke={i?'#15977c':'#f76a26'} strokeWidth="3" vectorEffect="non-scaling-stroke"/>)}</svg>
 {data.map((v,i)=>Array.from({length:7},(_,j)=>Math.round(j*(data.length-1)/6)).includes(i)?<small className="tick" key={i} style={{left:x(i)/6+'%'}}>{date(v.day)}</small>:null)}
 {d&&<div className="tip" style={{left:Math.min(75,hover*75/(data.length-1))+'%'}}>{date(d.day)}<br/>Revenue {cash(d.sales)}<br/>Profit {cash(d.profit)}</div>}
 </div></section>
}
import {Users,Megaphone,Headphones,Settings,Printer,Bell,Contact,Landmark,ClipboardList,History,FileText,ArrowUpRight,Check} from 'lucide-react'
import {ledger,upgrade,day,round,demo,sum,active,closed,phone,line,stages,zones,sources,defaults} from '../lib/books.mjs'
import {previewCSV,templates} from '../lib/import.mjs'
import {report,divide,daysBetween,between,parseText} from '../lib/report.mjs'
const groups=[
 ['Overview',LayoutDashboard,'Overview','Alerts','Reports'],
 ['Orders',ShoppingBag,'Orders','Flow','Courier','Templates'],
 ['Customers',Users,'Customers','Leads','Cases'],
 ['Inventory',Boxes,'Inventory','Products','Movements','Reorder'],
 ['Purchases',ShoppingCart,'Purchases','Plans','Suppliers'],
 ['Advertising',Megaphone,'Campaigns','Spend'],
 ['Finance',Wallet,'Money','Accounts','Receivables','Activity','Close'],
 ['Workspace',Settings,'Settings','Import','History','Trash','Guide']]
const titles={Close:'Daily close',Flow:'Order Flow',Alerts:'Today',Import:'CSV import',Money:'Transactions',Spend:'Daily spend',Cases:'Support cases',Plans:'Purchase orders',History:'Backup & history',Settings:'Preferences',Activity:'Cash flow',Receivables:'Collections',Guide:'Help',Courier:'Courier queue'}
const names={Orders:'order',Customers:'customer',Leads:'lead',Cases:'case',Templates:'template',Products:'product',Suppliers:'supplier',Purchases:'batch',Plans:'purchase order',Campaigns:'campaign',Spend:'daily spend',Accounts:'account',Money:'transaction',Settings:'preferences'}
const tx=['Expense','Payout','Supplier payment','Refund','Contribution','Withdrawal','Transfer','Adjustment +','Adjustment −','Courier payment']
const statuses={Flow:['To do','With courier','Needs attention','Closed'],Leads:['New','Contacted','Qualified','Interested','Won','Lost'],Cases:['Open','Waiting','Resolved'],Customers:['All','Opted in','Opted out','Repeat','Review'],Orders:stages,Courier:['Ready','Hold','Packed','Shipped','Exception'],Money:tx,Inventory:['In stock','Low stock','Out of stock'],Receivables:['Overdue','Due','Refund','Settled']}
const pct=(a,b)=>b?round(100*a/b)+'%':'—',mult=n=>n==null?'—':n+'×',money=n=>n==null?'—':cash(n)
const sorted=a=>[...a].sort((x,y)=>y.date.localeCompare(x.date)||y.id-x.id)
const nextId=a=>Math.max(0,...a.map(x=>x.id))+1
const formatLines=(o,L)=>o.items.map(l=>L.stock[l.product]?.name+' × '+l.qty).join(', ')
function download(value,file){
 const a=document.createElement('a');a.download=file;a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function Bars({rows,title,format=cash,onPick}){
 const max=Math.max(1,...rows.map(x=>Math.abs(x[1])))
 return <section className="card bars"><h2>{title}</h2>{!rows.length&&<small>No records in range</small>}{rows.map(([k,n,id],i)=><button key={i} disabled={!onPick} onClick={()=>onPick?.(id)}><span>{k}</span><div><div style={{width:Math.abs(n)*100/max+'%',background:n<0?'#e26767':i%2?'#25a18a':'#f47b3f'}}/></div><b>{format(n)}</b></button>)}</section>
}
function Table({rows,click,limit}){
 if(!rows.length)return <center>No matching records</center>
 return <div className="scroll"><table><thead><tr>{Object.keys(rows[0].cells).map(k=><th key={k}>{k}</th>)}{click&&<th/>}</tr></thead><tbody>{rows.slice(0,limit).map(({cells,x},i)=><tr key={i} onClick={()=>click?.(x)}>{Object.entries(cells).map(([k,v])=><td key={k}>{['Status','Queue','Stage'].includes(k)?<em className={v}>{v}</em>:typeof v==='string'&&v.startsWith('−৳')?<b className="loss">{v}</b>:v||v===0?v:'—'}</td>)}{click&&<td><button aria-label="Open record"><Pencil/></button></td>}</tr>)}</tbody></table></div>
}
function ImportPanel({book,save,busy,space}){
 const [kind,K]=useState('Products'),[result,R]=useState(null),[error,E]=useState('')
 function reset(){R(null);E('')}
 async function load(file){
 reset()
 if(!file)return
 try{

 R(previewCSV(book,kind,await file.text()))
 }catch(e){E(e.message)}
 }
 return <section className="card guide"><h2>Preview CSV import</h2><p>Use the template headers exactly. Enter BDT amounts without currency symbols and dates as YYYY-MM-DD. Up to 500 rows per file.</p>
 <div className="tools"><select value={kind} aria-label="Record type" onChange={e=>{K(e.target.value);reset()}}>{Object.keys(templates).map(v=><option key={v}>{v}</option>)}</select><button className="secondary" onClick={()=>csv([Object.fromEntries(templates[kind].map(k=>[k,'']))],kind+'-template')}>CSV template</button><input key={kind} aria-label="Choose CSV" type="file" accept=".csv" onChange={e=>{load(e.target.files[0]);e.target.value=''}}/></div>
 <p>{({Orders:'One SKU per unique external order ID. Import stock first. Status must be Draft, Pending, Packed, Shipped, Delivered, Returned or Cancelled. Full COD basis, outside Dhaka, returns on order date. Enter older orders first.',Customers:'Keep leading zeros in phone numbers. Consent can be Unknown, Opted in or Opted out.',Products:'Use one row per unique SKU. Low is the reorder threshold.',Payouts:'Map the courier statement to the template. Use internal numeric order IDs, net deposits, exact account names and unique payout references per order. Partial deposits are allowed.'})[kind]}</p>
 {error&&<p className="loss">{error}</p>}
 {result&&<><h3>{result.good.length} accepted · {result.bad.length} rejected</h3>
 {result.bad.length>0&&<><button className="secondary" onClick={()=>csv(result.bad,'rejected-'+kind)}>Export rejected rows</button><Table rows={result.bad.map(cells=>({cells}))}/></>}
 {result.good.length>0&&<><h3>Ready to add</h3><Table rows={result.good.map(cells=>({cells}))}/><button className="primary" disabled={busy} onClick={()=>confirm('Add these '+result.good.length+' records to '+space+'?')&&save(result.books,'Import '+kind+' × '+result.good.length)}>Import accepted rows</button></>}</>}
 </section>
}

export default function App(){
 const [space,S]=useState('demo'),[db,B]=useState(null),[page,P]=useState('Overview'),[modal,M]=useState(''),[draft,D]=useState({}),[q,Q]=useState(''),[filter,F]=useState('All'),[menu,U]=useState(false),[error,E]=useState(''),[busy,W]=useState(false),[from,A]=useState(day(6)),[to,Z]=useState(day()),[history,H]=useState([]),[focus,G]=useState(0),[paste,T]=useState(''),[hint,I]=useState(''),[template,J]=useState(1),[notice,N]=useState(''),[scope,V]=useState(false)
 const [showLater,later]=useState(false),[mergeId,setMergeId]=useState(0)
 const [supplierSearch,searchSupplier]=useState(''),[touched,touch]=useState({}),[closeDate,setCloseDate]=useState(day())
 const url='/api/books?space='+space
 useEffect(()=>{let live=true;fetch(url,{cache:'no-store'}).then(r=>r.json()).then(r=>{if(r.error){if(live)E(r.error);return}if(r.books){r.books=upgrade(r.books);ledger(r.books)}if(live)B(r)}).catch(()=>live&&E('Could not load this book. Reload to retry.'));return()=>{live=false}},[space])
 useEffect(()=>{let live=true;if(page==='History')fetch(url+'&history=1').then(r=>r.json()).then(x=>{if(live)H(x)}).catch(()=>E('History unavailable'));return()=>{live=false}},[page,space,db])
 useEffect(()=>{if(notice){const timer=setTimeout(()=>N(''),3000);return()=>clearTimeout(timer)}},[notice])
 if(!db)return <center>{error?<section className="card guide"><h2>10Sec Kitchen · Private</h2><p>{error}</p><a target="_top" href="/">Reload</a></section>:'Opening 10Sec Kitchen…'}</center>
 if(!db.books)return <Staff initial={db}/>
 const owner=db.role==='Owner'
 const b=db.books,L=ledger(b),s=b.Settings[0],pr=Object.values(L.stock),all=sorted(Object.values(L.orders)),lots=sorted(Object.values(L.lots)),r=report(b,L,from,to),group=groups.find(g=>g.slice(2).includes(page))
 const find=(k,id)=>b[k].find(x=>x.id===id),name=(k,id)=>find(k,id)?.name||'',customerOrders=c=>all.filter(o=>o.client===c.id||phone(c.phone)&&phone(c.phone)===phone(o.phone))
 const route=o=>o.hold==='Yes'?'Hold':!phone(o.phone).match(/^01[3-9]\d{8}$/)||!o.address?.trim()||o.status==='Shipped'&&!o.tracking?'Exception':o.status==='Pending'?'Ready':o.status
 const queue=all.filter(o=>['Pending','Packed','Shipped'].includes(o.status)&&zones.indexOf(o.zone)<2)
 const age=o=>daysBetween(o.completed||o.date,day()),due=o=>o.refund?'Refund':o.balance?age(o)>=s.days?'Overdue':'Due':'Settled'
 const low=pr.filter(p=>p.qty<=p.low),alerts=[]
 const alert=(type,target,x,detail)=>alerts.push({type,target,x,detail})
 function updateAlert(a,patch){
 const k=a.target
 save({...b,[k]:b[k].map(x=>x.id===a.x.id?{...x,...patch}:x)},'Reminder '+k+' #'+a.x.id)
 }
 low.forEach(p=>alert('Low stock','Products',p,p.name+' · '+p.qty+' available'))
 lots.forEach(p=>{if(!p.cost)alert('Missing cost','Purchases',p,'Batch '+p.id+' · '+name('Products',p.product));if(p.balance&&p.due&&p.due<=day())alert('Supplier due','Purchases',p,'B'+p.id+' · '+cash(p.balance))})
 queue.filter(o=>['Exception','Hold'].includes(route(o))).forEach(o=>alert('Courier '+route(o),'Orders',o,'#'+o.id+' · '+o.customer))
 all.filter(o=>['Refund','Overdue'].includes(due(o))).forEach(o=>alert(due(o),'Orders',o,'#'+o.id+' · '+cash(o.refund||o.balance)))
 for(const k of ['Leads','Cases'])b[k].filter(x=>x.due&&x.due<=day()&&!['Won','Lost','Resolved'].includes(x.status)).forEach(x=>alert(k==='Leads'?'Follow-up':'Support',k,x,x.name+' · '+x.due))
 all.filter(o=>['Draft','Pending'].includes(o.status)).forEach(o=>alert('Confirm / pack','Orders',o,'#'+o.id+' · '+o.customer))
 all.filter(o=>o.uncollected).forEach(o=>alert('Collection short','Orders',o,'#'+o.id+' · '+cash(o.uncollected)))
 for(const c of b.Customers){
 if(c.consent!=='Opted in')continue
 const history=customerOrders(c),last=history.find(o=>o.status==='Delivered')
 if(!last||last.client!==c.id||!last.completed||last.followed||daysBetween(last.completed,day())<(s.followDays??7))continue
 if(b.Cases.some(t=>t.status!=='Resolved'&&(t.client===c.id||history.some(o=>o.id===t.order))))continue
 if(history.some(o=>o.id!==last.id&&o.date>=last.completed&&active(o)))continue
 alert('Buyer check-in','Orders',last,c.name+' · #'+last.id)
 }
 const priority=['Refund','Collection short','Courier Exception','Courier Hold','Support','Overdue','Supplier due','Missing cost','Follow-up','Confirm / pack','Low stock','Buyer check-in']
 alerts.sort((a,b)=>priority.indexOf(a.type)-priority.indexOf(b.type))
 const reminders=alerts.filter(a=>!a.x.snooze||a.x.snooze<=day())
 const overview=page==='Overview',ad=page==='Spend'||page==='Campaigns',ranged=overview||ad||['Reports','Money','Activity'].includes(page)||scope
 function go(k,f='All',text='',id=0,period=false){P(k);F(f);Q(text);G(id);U(false);M('');E('');V(period);window.scrollTo(0,0)}
 function close(){M('');E('');I('');T('')}
 function zone(z){return {zone:z,delivery:z===zones[0]?s.outside:z===zones[1]?s.inside:0,courier:z===zones[0]?s.outsideFee:z===zones[1]?s.insideFee:0,cod:zones.indexOf(z)<2?s.rate:0}}
 const newOrder=()=>({customer:'Guest',date:day(),items:[line(pr.find(x=>x.qty)||pr[0])],source:s.source||sources[0],status:'Pending',discount:0,extra:0,back:day(),advance:0,account:s.payment||1,basis:'Net COD',...zone(s.zone)})
 function edit(k,x,extra={}){
 const init={Products:{price:0,low:s.low??5},Suppliers:{},Purchases:{date:day(),qty:1,cost:0,freight:0,freightAccount:s.payment||1},Plans:{date:day(),qty:1,cost:0},Orders:newOrder(),Cases:{status:'Open',priority:'Normal',owner:'Owner'},Customers:{consent:'Unknown',risk:'Standard'},Leads:{source:sources[0],status:'New',owner:'Owner',due:day()},Campaigns:{date:day(),platform:'Facebook'},Spend:{account:4,amount:0,date:day(),campaign:focus||b.Campaigns[0]?.id||0},Money:{type:'Expense',date:day(),amount:0,account:1},Accounts:{opening:0}}
 searchSupplier('');touch({});setMergeId(0)
 const d=x?find(k,x.id):init[k]||{}
 D({...(k==='Settings'?{source:sources[0],payment:1,low:5,leadDays:7,reviewAt:2,followDays:7}:{}),...d,...extra});E('');M(k);I('');T('');U(false)
 }
 async function save(next,action){
 try{
 W(true);E('');next=prepare(b,next,['Restore backup','Reset demo'].includes(action));ledger(next)
 const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-kitchen':'1'},body:JSON.stringify({revision:db.revision,op:'update',changes:diff(b,next),action})})
 const v=await res.json()
 if(!res.ok)throw Error(v.error||'Save failed')
 B({books:next,role:db.role,revision:v.revision});close();N('Saved · '+action)
 }catch(e){E(e.message)}finally{W(false)}
 }
 function candidate(){
 const id=draft.id||nextId(b[modal]),{newSupplier,newContact,more,...fields}=draft,item={...fields,id}
 if(modal==='Orders'&&item.status!=='Delivered')delete item.collected
 if(newSupplier?.trim())item.supplier=nextId(b.Suppliers)
 if(modal==='Orders'){
 const old=find('Orders',id)
 Object.assign(item,retainSettlement(item,L.orders[id]))
 if(item.status==='Delivered'&&!item.completed)item.completed=day()
 if(item.items.some(l=>l.returned)||item.status==='Returned'){
 if(!old||old.status!=='Returned'&&!old.items.some(l=>l.returned))item.after=Math.max(id,...all.map(o=>o.id))
 }
 }
 const next={...b,[modal]:draft.id?b[modal].map(x=>x.id===id?item:x):[...b[modal],item]}
 if(newSupplier?.trim())next.Suppliers=[...b.Suppliers,{id:item.supplier,name:newSupplier.trim(),contact:newContact||''}]
 if(more?.length){
 const lines=[item,...more.map((v,i)=>({...item,...v,id:id+1+i}))]
 if(new Set(lines.map(l=>l.product)).size!==lines.length)throw Error('Combine duplicate SKUs on a single line.')
 let cents=Math.round((item.freight||0)*100),qty=sum(lines,'qty')
 for(const l of lines){
 l.groupId=id
 if(modal==='Purchases'){const share=Math.round(cents*l.qty/qty);l.freight=share/100;cents-=share;qty-=l.qty}
 }
 next[modal]=[...b[modal],...lines]
 }
 if(draft.lead&&['Orders','Customers'].includes(modal)&&!draft.id)next.Leads=b.Leads.map(x=>x.id===draft.lead?{...x,status:'Won',...(modal==='Orders'?{order:id}:{client:id})}:x)
 return next
 }
 function submit(e){e.preventDefault();if(busy||!names[modal])return
 if(modal==='Money'&&draft.type==='Payout'&&!draft.id&&!draft.reference?.trim()){E('Enter a bank or deposit reference to prevent duplicates.');return}
 if(modal==='Orders'&&draft.status==='Cancelled'&&draft.id&&!draft.cancelReason?.trim()){E('Add a cancellation reason.');return}
 if(modal==='Customers'&&draft.risk==='Review'&&!draft.reason?.trim()){E('Add the reason for review.');return}

 if(modal==='Purchases'&&draft.plan&&(!draft.id||find('Purchases',draft.id)?.receipt)&&!draft.receipt?.trim()){E('Enter a unique delivery slip reference for this receipt.');return}
 if(modal==='Orders'&&riskWarning&&['Pending','Packed'].includes(draft.status)&&!draft.override?.trim()){E('Explain why this flagged sale may proceed.');return}
 let next
 try{next=candidate()}catch(e){E(e.message);return}
 if(modal==='Orders'&&draft.archive==='Yes'&&!['Delivered','Cancelled','Returned'].includes(draft.status)){E('Finish or cancel the order before archiving.');return}
 save(next,(draft.id?'Edit ':'Add ')+modal+' #'+(draft.id||nextId(b[modal]))+' '+(draft.status||draft.type||draft.risk||''))
 }
 async function restore(input){
 try{const v=await input;if(v.version>4)throw Error('Newer backup version');if(!v.books?.Orders||!v.books?.Products||!v.books?.Purchases||!v.books?.Suppliers)throw Error('Incomplete backup');if(v.space!==space)throw Error('Choose a backup from this workspace.');const books=upgrade(v.books);ledger(books)
 if(confirm('Replace '+space+' records with '+books.Orders.length+' orders and '+books.Products.length+' products? The previous saved version remains in History.'))await save(books,'Restore backup')
 }catch(e){E('Backup rejected. '+e.message)}
 }
 const daily=Array.from({length:daysBetween(from,to)+1},(_,i)=>{const d=new Date(Date.parse(from)+i*86400000).toISOString().slice(0,10),os=r.all.filter(x=>x.date===d&&(!ad||x.campaign&&(!focus||x.campaign===focus))),sp=sum(r.spend.filter(x=>x.date===d&&(!focus||!ad||x.campaign===focus)),'amount')
 return {day:d,sales:sum(os,'revenue'),profit:round(sum(os,'real')-sp-(ad?0:sum(b.Money.filter(x=>!x.reversed&&x.date===d&&x.type==='Expense'),'amount'))),sp}})
 const cstats=r.campaigns.filter(c=>!focus||c.id===focus),cost=sum(cstats,'spend'),adSales=sum(cstats,'sales'),adProfit=sum(cstats,'profit')
 const cardData=overview?[[Wallet,'Revenue',cash(r.sales),r.delivered.length+' delivered',()=>go('Orders','Delivered','',0,true)],[ChartNoAxesCombined,'Profit after ads',cash(r.net),cash(r.before)+' before costs¹',()=>go('Reports')],[Megaphone,'Ad spend',cash(r.ads),mult(divide(adSales,r.ads))+' delivered ROAS',()=>go('Spend')],[Boxes,'Available stock',sum(pr,'qty'),low.length+' low stock · '+sum(pr,'reserved')+' reserved',()=>go('Inventory')]]:
 ad?[[Megaphone,'Ad spend',cash(cost),'Daily entries',()=>go('Spend','All','',focus)],[ShoppingBag,'Attributed sales',cash(adSales),sum(cstats,'delivered')+' delivered',()=>go('Orders','Delivered','',focus,true)],[ChartNoAxesCombined,'Delivered ROAS',mult(divide(adSales,cost)),money(divide(cost,sum(cstats,'delivered')))+' / delivery',()=>go('Campaigns')],[Wallet,'After ads',cash(adProfit),'Before overhead',()=>go('Reports')]]:[]
 const stockStatus=x=>!x.qty?'Out of stock':x.qty<=x.low?'Low stock':'In stock'
 const block=o=>!active(o)||closed(o)||zones.indexOf(o.zone)>1?'':o.hold==='Yes'?'On hold':!/^01[3-9]\d{8}$/.test(phone(o.phone))?'Check phone':!o.address?.trim()?'Missing address':o.status==='Shipped'&&!o.tracking?'Missing tracking':''
 const flow=o=>block(o)||o.uncollected||o.refund||due(o)==='Overdue'?'Needs attention':o.status==='Shipped'?'With courier':closed(o)||o.status==='Cancelled'?'Closed':'To do'
 const category=overview?'Orders':page
 const data={Flow:all,Reorder:pr,Close:dailyClose(L,closeDate),Orders:all.filter(o=>(!ranged||between(o,from,to))&&(!focus||o.campaign===focus)&&(filter==='Archived'?o.archive==='Yes':o.archive!=='Yes')),Courier:queue,Customers:b.Customers,Products:pr,Inventory:pr,Purchases:lots,Plans:L.plans,Suppliers:b.Suppliers,Movements:[...L.moves].reverse(),Campaigns:cstats,Spend:sorted(r.spend.filter(x=>!focus||x.campaign===focus)),Accounts:L.accounts,Activity:sorted(L.transactions.filter(x=>between(x,from,to))),Receivables:all.filter(o=>closed(o)||o.refund),Money:sorted(b.Money.filter(x=>between(x,from,to))),Alerts:showLater?alerts:reminders,History:history,Reports:r.pstats}
 const match=x=>filter==='All'||filter==='Archived'||(page==='Flow'?flow(x)===filter:page==='Customers'?(filter==='Repeat'?customerOrders(x).filter(o=>o.status==='Delivered').length>1:x.consent===filter||x.risk===filter):page==='Inventory'?stockStatus(x)===filter:page==='Courier'?route(x)===filter:page==='Receivables'?due(x)===filter:(x.type||x.status)===filter)
 const cells=x=>{
 switch(category){
 case 'Close':return {Account:x.name,Opening:cash(x.start),In:cash(x.incoming),Out:cash(x.outgoing),Closing:cash(x.ending),Difference:money(x.difference)}
 case 'Reorder':{const a=forecast(x,L,s.leadDays??7);return {Product:x.name,SKU:x.sku,Available:x.qty,Incoming:a.incoming,'30d units':a.demand,'Days left':a.cover??'No demand',Suggested:a.suggest,History:a.demand<5?'Small sample':'30 days'}}
 case 'Flow':return {Order:'#'+x.id,Customer:x.customer,Status:x.status,Owner:x.owner||'Owner',Group:flow(x),Next:block(x)||(x.uncollected?'Check collection':x.refund?'Refund':x.balance?'Settle':({Draft:'Confirm',Pending:'Pack',Packed:'Hand over',Shipped:'Check delivery'})[x.status]||'Review'),Parcel:x.parcel,Tracking:x.tracking,Outstanding:cash(x.balance)}
 case 'Orders':if(overview)return {Order:'#'+x.id,Date:x.date,Customer:x.customer,Items:formatLines(x,L),Status:x.status,Total:cash(x.total),Profit:closed(x)?cash(x.real):'—'};return {Order:'#'+x.id,Date:x.date,Customer:x.customer,Items:formatLines(x,L),Status:x.status,Total:cash(x.total),Profit:!active(x)||closed(x)?cash(x.real)+(x.provisional?' *':''):'—',Source:x.source,Campaign:name('Campaigns',x.campaign),Phone:x.phone,Address:x.address,External:x.external,Discount:cash(x.discount+sum(x.items,'off')),Delivery:cash(x.delivery),Advance:cash(x.advance),'COD fee':cash(x.fee),Courier:cash(x.courier),Tracking:x.tracking,'Stock loss':cash(x.writeoff),'FIFO cost':cash(x.cost),'Ad allocation':r.all.includes(x)?cash(x.ad):'—'}
 case 'Courier':return {Order:'#'+x.id,Parcel:x.parcel||'SK-'+x.id,Queue:route(x),Customer:x.customer,Phone:x.phone,Address:x.address,Items:formatLines(x,L),COD:cash(x.due),Tracking:x.tracking,Notes:x.note}
 case 'Receivables':return {Order:'#'+x.id,Customer:x.customer,Status:due(x),'Days old':age(x),Due:cash(x.due),Collected:x.settledGross!=null?cash(x.settledGross):x.collected==null||x.collected===''?'Unverified':cash(x.collected),Uncollected:cash(x.uncollected),Fees:cash(x.deductions),'Net expected':cash(x.payout),Settled:cash(x.received),Outstanding:cash(x.balance),'Refund due':cash(x.refund),Tracking:x.tracking}
 case 'Customers':{const os=customerOrders(x);return {Customer:x.name,Phone:x.phone,Orders:os.length,Revenue:cash(sum(os,'revenue')),Returns:os.filter(o=>o.status==='Returned').length,Review:x.risk,Consent:x.consent,Tags:x.tags,Address:x.address,Alternate:x.alternate}}
 case 'Leads':case 'Cases':return {Title:x.name,Stage:x.status,Assigned:x.owner,Due:x.due,Details:x.priority||x.source,Phone:x.phone,Order:x.order,Notes:x.note}
 case 'Templates':return {Message:x.name,Template:x.body}
 case 'Products':return {Product:x.name,SKU:x.sku,Variant:x.variant,Price:cash(x.price),Available:x.qty,Reorder:x.low}
 case 'Inventory':return {Product:x.name,SKU:x.sku,'On hand':x.onHand,Reserved:x.reserved,Available:x.qty,Status:stockStatus(x),'Avg cost':cash(x.average),Value:cash(x.valuation)}
 case 'Movements':return {Date:x.date,Action:x.action,Reference:x.reference,SKU:x.sku,Product:x.product,Batch:x.batch,Units:x.units,Available:x.balance,Cost:cash(x.unitCost)}
 case 'Purchases':return {Batch:'B'+x.id,Date:x.date,Product:name('Products',x.product),Supplier:name('Suppliers',x.supplier),Units:x.qty,Goods:cash(x.invoiceTotal),Freight:cash(x.freight||0),'Landed/unit':cash(x.unitLanded),Receipt:x.receipt,Remaining:x.left,Balance:cash(x.balance),Invoice:x.invoice,Due:x.due}
 case 'Plans':return {PO:x.groupId||x.id,Line:x.id,Date:x.date,Product:name('Products',x.product),Supplier:name('Suppliers',x.supplier),Ordered:x.qty,Remaining:x.remaining,Cost:cash(x.cost)}
 case 'Suppliers':return {Supplier:x.name,Contact:x.contact,Due:cash(sum(lots.filter(l=>l.supplier===x.id),'balance')),Invoices:lots.filter(l=>l.supplier===x.id).length}
 case 'Campaigns':return {Campaign:x.name,Sample:x.delivered<5?'Small sample':'5+ delivered',Platform:x.platform,Spend:cash(x.spend),Placed:x.placed,Delivered:x.delivered,'Cost / delivery':money(x.cpa),'Placed ROAS':mult(x.placedROAS),'Delivered ROAS':mult(x.roas),'Before ads':cash(x.margin),'After ads':cash(x.profit),Product:name('Products',x.product)}
 case 'Spend':return {Date:x.date,Campaign:name('Campaigns',x.campaign),Platform:find('Campaigns',x.campaign)?.platform,Account:name('Accounts',x.account),Spend:cash(x.amount),Notes:x.note}
 case 'Money':return {Date:x.date,Type:x.type,Reference:x.reference,Account:name('Accounts',x.account),Amount:cash(x.amount),Status:x.reversed?'Reversed':'Posted',Category:x.category,Order:x.order,Batch:x.batch,Notes:x.note}
 case 'Activity':return {Date:x.date,Account:name('Accounts',x.account),Activity:x.detail,Amount:cash(x.amount)}
 case 'Accounts':return {Account:x.name,Opening:cash(x.opening),Balance:cash(x.balance),Statement:x.statement==null||x.statement===''?'—':cash(x.statement),Difference:x.statement==null||x.statement===''?'—':cash(x.balance-x.statement)}
 case 'Trash':return {Removed:x.date,Type:x.kind,Original:x.original,Record:x.label,Action:'Select to restore'}
 case 'Alerts':return {Alert:x.type,Record:x.detail,Section:x.target,Owner:x.x.owner||'Owner',State:x.x.snooze>day()?'Until '+x.x.snooze:x.x.readOn===day()?'Read':'New'}
 case 'History':return {'Before change':x.revision,'UTC':x.stamp,Actor:x.actor,Action:x.action,Recovery:'Restore previous version'}
 case 'Reports':{const p=L.stock[x.id],inside=s.zone===zones[1],ship=zones.indexOf(s.zone)<2,delivery=ship?(inside?s.inside:s.outside):0,fee=ship?(inside?s.insideFee:s.outsideFee):0,net=p.price+delivery-fee,limit=round(net-Math.max(0,net)*(ship?s.rate:0)/100-p.average-s.loss*s.risk/(100-s.risk))
 return {Product:x.name,Sold:x.units,Sales:cash(x.sales),'Before ads':cash(x.margin),Ads:cash(x.ads),'After ads':cash(x.net),'Max CPA':p.average?cash(limit):'—','Break-even ROAS':p.average&&limit>0?mult(round((p.price+delivery)/limit)):'—','Stock value':cash(x.stock)}}
 }}
 const rows=(data[category]||b[category]||[]).filter(match).map(x=>({x,cells:cells(x)})).filter(row=>Object.values(row.cells||{}).join(' ').toLowerCase().includes(q.toLowerCase()))
 function pick(x){
 if(page==='Flow')return edit('Orders',x)
 if(page==='Reorder'){const last=lots.find(l=>l.product===x.id);return edit('Plans',null,{product:x.id,supplier:last?.supplier||0,cost:last?.cost||0,qty:forecast(x,L,s.leadDays??7).suggest||1})}
 if(page==='Close'){period(closeDate,closeDate);return go('Activity','All',x.name)}
 
 if(page==='Trash')return confirm('Restore '+x.kind+' #'+x.original+'? If its ID is in use a new one will be assigned.')&&save(recover(b,x),'Recover '+x.kind+' #'+x.original)
 if(page==='Alerts')return edit(x.target,x.x)
 if(page==='History')return restore(fetch(url+'&restore='+x.revision).then(async res=>({space,books:await res.json()})))
 if(page==='Movements')return edit(x.action==='Receipt'?'Purchases':'Orders',{id:+x.reference.slice(1)})
 edit(['Inventory','Reports'].includes(page)?'Products':['Courier','Receivables'].includes(page)?'Orders':category,x)
 }
 const d=draft,set=patch=>D({...d,...patch}),opts=(k,label=x=>x.name)=>b[k].map(x=>[x.id,label(x)]),products=opts('Products',x=>x.name+' · '+x.sku+' · '+L.stock[x.id].qty+' available')
 function field(k,title,type='text',wide=false,cb=null,obj=d){
 const options=Array.isArray(type),number=type==='number',value=obj[k]??''
 const change=e=>{
 let val=e.target.value
 if(number||options&&type.some(Array.isArray))val=val===''?'':Number(val)
 if(cb)return cb(val)
 if(['courier','delivery','cod'].includes(k))touch({...touched,[k]:true})
 set({[k]:val})
 }
 return <label key={k} className={wide?'wide':''}>{title}{options?<select value={value} onChange={change}>{!type.includes('')&&<option value="">Select…</option>}{type.map(a=>{const [v,t]=Array.isArray(a)?a:[a,a];return <option key={v} value={v}>{t}</option>})}</select>:type==='area'?<textarea rows="3" maxLength={3000} value={value} onChange={change}/>:<input type={type} step={number?'.01':undefined} min={number?0:undefined} maxLength={240} value={value} onChange={change}/>}</label>
 }
 const f=field,n=(k,t)=>f(k,t,'number'),when=f('date','Date','date'),contact=<>{f('phone','Phone')}{f('social','Social profile URL')}{f('address','Address','text',true)}</>,notes=f('note','Notes / tasks','area',true),acc=f('account','Money account',opts('Accounts')),people=f('client','Customer',[[0,'Guest'],...opts('Customers')],true,id=>{const c=find('Customers',id);set({client:id,...(c&&modal==='Orders'?{customer:c.name,phone:c.phone||'',address:c.address||''}:{})})}),product=f('product','Product',products,true),orderList=all.map(o=>[o.id,'#'+o.id+' · '+o.customer]),orderField=f('order','Order',orderList,true)
 const link=(title,fn)=><button className="secondary" type="button" disabled={busy} onClick={fn}>{title}</button>
 const linked=modal==='Orders'?L.orders[d.id]:null
 let preview,warning=''
 if(modal==='Orders')try{const temp=candidate();preview=ledger(temp).orders[d.id||temp.Orders.at(-1).id]}catch(e){warning=e.message}
 const matchPhone=b.Customers.find(x=>phone(d.phone)&&phone(d.phone)===phone(x.phone)&&x.id!==(modal==='Customers'?d.id:d.client))
 const number=phone(d.phone),profiles=b.Customers.filter(c=>number&&phone(c.phone)===number)
 const prior=/^01[3-9]\d{8}$/.test(number)?all.filter(o=>o.id!==d.id&&(phone(o.phone)===number||profiles.some(c=>c.id===o.client))):[]
 const failures=prior.filter(o=>o.status==='Returned')
 const riskWarning=failures.length>=(s.reviewAt||2)||profiles.some(c=>c.risk==='Review')
 const similar=all.find(o=>phone(d.phone)&&phone(o.phone)===phone(d.phone)&&o.id!==d.id&&o.date===d.date)
 const target=({Overview:'Orders',Inventory:'Purchases',Movements:'Purchases',Receivables:'Money',Activity:'Money',Courier:'Orders',Campaigns:'Campaigns'})[page]||page
 function intake(){
 const {changes,found,qty}=parseText(paste,pr)
 set({...changes,items:found.length?found.map(p=>({...line(p),qty:found.length===1?qty:1})):[line()],status:'Draft'})
 I((found.length?found.length+' product matches.':'No exact product match.')+' Verify quantity, price and contact before confirming.')
 }
 const lineEditor=(l,i)=>{
 const update=patch=>set({items:d.items.map((v,j)=>j===i?{...v,...patch}:v)})
 const unit=(k,t)=>f(k,t,'number',false,v=>{if(k==='returned'&&v&&!d.items.some(x=>x.returned))set({back:day(),items:d.items.map((x,j)=>i===j?{...x,returned:v}:x)});else update({[k]:v})},l)
 return <div className="wide line" key={i}>{f('product','Product '+(i+1),products,false,id=>update({product:id,price:L.stock[id]?.price||0}),l)}
 {unit('qty','Units')}{unit('price','Price ৳')}{unit('off','Line off ৳')}
 {d.items.length>1&&link('Remove',()=>set({items:d.items.filter((_,j)=>j!==i)}))}
 {d.status==='Delivered'&&unit('returned','Returned')}{closed(d)&&unit('damaged','Damaged')}{closed(d)&&unit('lost','Missing')}</div>
 }
 const selectedMessage=(find('Templates',template)?.body||'').replace(/\{(name|id|due|tracking)\}/g,(_,k)=>({name:d.customer,id:d.id,due:preview?.due,tracking:d.tracking})[k]??'—')
 const detail=()=>{
 switch(modal){
 case 'Orders':return <>
 {!d.id&&<details className="wide"><summary>Paste a chat or website order</summary><textarea value={paste} onChange={e=>T(e.target.value)} placeholder={'Name: …\nPhone: …\nAddress: …\nSKU or product name\nQty: 1'}/>{link('Preview draft',intake)}<small>{hint}</small></details>}
 {when}{f('status','Status',stages,false,status=>set({status,...(status==='Delivered'?{completed:d.completed||day()}:{}),...(closed({status})?{back:linked&&closed(linked)?d.back:day()}:{items:d.items.map(i=>({...i,damaged:0,lost:0,returned:0}))})}))}
 {d.status==='Cancelled'&&f('cancelReason','Cancellation reason','text',true)}{people}{f('customer','Recipient / guest')}{f('phone','Phone')}
 {profiles.length>1&&<small className="wide warning">Multiple matching profiles. Choose carefully.</small>}
 {profiles.map(c=><div key={c.id} className="wide">{link('Use '+c.name+' · '+(c.address||'primary'),()=>set({client:c.id,customer:c.name,address:c.address||''}))}</div>)}
 {!!prior.length&&<div className="wide summary"><b>Returning buyer · {prior[0].date}</b><br/>{prior.filter(o=>o.status==='Delivered').length} delivered · {failures.length} returns · {failures.filter(o=>o.outcome==='Refused').length} refused · Open orders {cash(sum(prior.filter(o=>['Shipped','Pending','Packed'].includes(o.status)),'due'))} · Refunds {cash(sum(prior,'refund'))}
 <details open><summary>Previous items and addresses</summary>{prior.map(o=><div key={o.id}>#{o.id} · {o.date} · {o.status} · {formatLines(o,L)} {o.address&&link('Use address',()=>set({address:o.address}))} {!d.id&&link('Repeat #'+o.id,()=>{try{const fresh=repeat(o,L.stock);D({...newOrder(),...fresh,phone:d.phone});touch({});E('');I('');T('')}catch(e){E(e.message)}})}</div>)}</details></div>}
 {riskWarning&&<><small className="wide warning">Internal review · {failures.length} returns {profiles.filter(c=>c.risk==='Review').map(c=>c.reason).join(' ')}</small>{f('override','Reason to proceed','text',true)}</>}
 {similar&&<small className="wide warning">Same phone and date as #{similar.id}. Check for a duplicate.</small>}
 {f('address','Recipient address','text',true)}
 {find('Customers',d.client)?.alternate&&link('Use alternate address',()=>set({address:find('Customers',d.client).alternate}))}
 {f('source','Source',sources)}{f('external','External order ID')}{f('campaign','Ad attribution',[[0,'Organic / unknown'],...opts('Campaigns')],true)}
 {d.items.map(lineEditor)}{link('+ Add item',()=>set({items:[...d.items,line(pr[0])]}))}
 {n('discount','Order discount ৳')}
 {f('zone','Delivery method',zones,true,z=>set(Object.fromEntries(Object.entries(zone(z)).filter(([k])=>k==='zone'||!d.id&&!touched[k])) ))}
 {n('delivery','Customer delivery ৳')}{n('courier','Courier charge ৳')}{n('advance','Advance paid ৳')}{acc}
 {n('cod','COD %')}{f('basis','Fee calculation',['Net COD','Full COD'])}
 {n('extra','Extra costs / return fees ৳')}{f('tracking','Tracking ID or URL')}
 {f('owner','Assigned to')}{d.status==='Returned'&&f('outcome','Return reason',['Refused','Damaged','Other'])}
 {closed(d)&&d.settledGross!=null&&<div className="wide summary">Pre-return collection {cash(d.settledGross)} · fees {cash(d.settledFees)} · expected deposit {cash(d.settledNet)}. Add return costs separately.</div>}
 {closed(d)&&d.settledGross==null&&<>{d.status==='Delivered'&&n('collected','Verified collected ৳')}{n('actualFees','Actual shipping + COD ৳')}{f('freightMode','Shipping payment',['Deducted','Separate'])}<small className="wide">Blank uses estimates. Enter total fees including shipping. For Separate, log courier payment in Finance.</small></>}
 {f('hold','Courier hold',['No','Yes'])}{f('archive','Archive',['No','Yes'])}
 {closed(d)&&<>{f('back','Restock date','date',false,back=>set({back,after:Math.max(d.id||0,...all.map(o=>o.id),0)}))}{d.status==='Delivered'&&f('completed','Delivered on','date')}{f('inspection','Return inspection notes','text',true)}</>}
 {notes}
 {preview?<div className="wide summary">Total <b>{cash(preview.total)}</b> · Balance to collect <b>{cash(preview.due)}</b> · Shipping + COD {cash(preview.deductions)}<br/>FIFO {cash(preview.cost)} · {closed(d)?'Realized':'Projected'} profit <b>{cash(closed(d)?preview.real:preview.profit)}</b>{preview.provisional?' · Missing cost':''}{preview.refund>0?' · Refund '+cash(preview.refund):''}
 {linked&&<div>Stock loss {cash(linked.writeoff)} · Net settlement left {cash(linked.balance)} · Allocated ads {money(linked.ad)} · After ads {money(linked.afterAds)}</div>}</div>:<small className="wide warning">{warning}</small>}
 {linked&&<div className="wide extras">
 {linked.balance>0&&link('Record collection',()=>edit('Money',null,{order:d.id,type:'Payout',amount:linked.balance}))}
 {linked.refund>0&&link('Record refund',()=>edit('Money',null,{order:d.id,type:'Refund',amount:linked.refund}))}
 {d.status==='Delivered'&&find('Customers',d.client)?.consent==='Opted in'&&<details><summary>Buyer check-in</summary><p>Hello {d.customer}, did everything arrive in good condition for order #{d.id}?</p>{link(d.followed?'Reopen reminder':'Mark reviewed',()=>set({followed:d.followed?'':day()}))}<small> Save the order to finish. No message will be sent.</small></details>}
 {link('Open support case',()=>edit('Cases',null,{order:d.id,client:d.client||0}))}
 {/^https:\/\//i.test(d.tracking)&&<a href={d.tracking} target="_blank" rel="noreferrer">Track parcel</a>}
 <details><summary>Message preview</summary><select value={template} onChange={e=>J(+e.target.value)}>{b.Templates.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select><p>{selectedMessage}</p>{link('Copy text',async()=>{try{await navigator.clipboard.writeText(selectedMessage);N('Copied')}catch{E('Select the message and copy it manually.')}})}</details></div>}
 </>
 case 'Customers':case 'Leads':return <>
 {f('name','Name','text',true)}{contact}
 {matchPhone&&<div className="wide warning">Phone already on file · {matchPhone.name} {link('Open existing customer',()=>edit('Customers',matchPhone))}</div>}
 {modal==='Leads'?<>{f('source','Source',sources)}{f('status','Stage',statuses.Leads)}{f('owner','Assignee')}{f('due','Follow-up','date')}{d.status==='Lost'&&f('lostReason','Lost reason')}</>:<>{f('alternate','Second address','text',true)}{f('tags','Tags')}{f('consent','Marketing',['Unknown','Opted in','Opted out'])}{f('risk','Manual review',['Standard','Review'])}{f('reason','Reason for review')}</>}
 {notes}
 {d.id&&<div className="wide extras">
 {modal==='Leads'&&!d.client&&link('Convert to customer',()=>edit('Customers',null,{lead:d.id,name:d.name,address:d.address||'',phone:d.phone||'',social:d.social||'',note:d.note||''}))}
 {link('Create order',()=>edit('Orders',null,{customer:d.name,phone:d.phone||'',address:d.address||'',source:d.source||sources[0],...(modal==='Customers'?{client:d.id}:{lead:d.id,client:d.client||0})}))}
 {/^01[3-9]\d{8}$/.test(phone(d.phone))&&<a target="_blank" rel="noreferrer" href={'https://wa.me/88'+phone(d.phone)}>WhatsApp</a>}
 {/^https:\/\//i.test(d.social)&&<a href={d.social} target="_blank" rel="noreferrer">Social profile</a>}
 </div>}
 {modal==='Customers'&&d.id&&<div className="wide"><h2>Customer timeline</h2>
 {customerOrders(d).flatMap(o=>[{date:o.date,label:'#'+o.id+' · '+o.status+' · '+(o.address||'')+' · '+(o.tracking||o.parcel||'')+' · advance '+cash(o.advance)},...b.Money.filter(m=>m.order===o.id).map(m=>({date:m.date,label:m.type+' '+cash(m.amount)+(m.reversed?' reversed':'')+' · #'+o.id}))]).sort((a,b)=>b.date.localeCompare(a.date)).map((v,i)=><p key={i}>{v.date} · {v.label}</p>)}
 {b.Cases.filter(c=>c.client===d.id||c.order&&customerOrders(d).some(o=>o.id===c.order)).map(c=><div key={c.id}>{link(c.status+' · '+c.name,()=>edit('Cases',c))}</div>)}
 <details><summary>Merge another saved profile into this one</summary><p>Save edits first. The current saved profile stays. Order recipients are preserved and opt-out wins.</p>
 <select aria-label="Profile to merge" value={mergeId} onChange={e=>setMergeId(+e.target.value)}><option value={0}>Choose profile</option>{b.Customers.filter(c=>c.id!==d.id).map(c=><option key={c.id} value={c.id}>#{c.id} {c.name} · {c.phone}</option>)}</select>
 {!!mergeId&&link('Merge profiles',()=>{const reason=prompt('Merge #'+mergeId+' into #'+d.id+'? Enter an audit reason.')?.trim();if(reason)save(mergeProfiles(b,d.id,mergeId,reason),'Merge #'+mergeId+' into #'+d.id+' '+reason)})}</details>
 <h2>Order history</h2>{customerOrders(d).map(o=><button key={o.id} type="button" onClick={()=>edit('Orders',o)}>#{o.id} · {o.date} · {o.status} · {cash(o.total)}</button>)}</div>}
 </>
 case 'Cases':return <>{f('name','Issue','text',true)}{people}{orderField}{d.order&&<small className="wide">Parcel {find('Orders',d.order)?.parcel||'—'}</small>}{f('priority','Priority',['Normal','High','Urgent'])}{f('status','Status',statuses.Cases)}{f('owner','Assignee')}{f('due','Due date','date')}{notes}{f('resolution','Resolution','area',true)}
 {d.order&&link('Replacement draft',()=>{const o=find('Orders',d.order);edit('Orders',null,{customer:o.customer,client:o.client||0,phone:o.phone||'',address:o.address||'',status:'Draft',replacementFor:o.id,items:o.items.map(l=>({...line(L.stock[l.product]),qty:l.qty,price:0})),delivery:0,note:'Replacement for #'+o.id})})}</>
 case 'Products':return <>{f('name','Product','text',true)}{f('sku','Unique SKU')}{f('variant','Variant')}{n('price','Price ৳')}{n('low','Reorder at')}</>
 case 'Suppliers':return <>{f('name','Supplier')}{f('contact','Contact details')}{f('address','Address','text',true)}</>
 case 'Purchases':case 'Plans':return <>{when}
 <label>Find supplier<input placeholder="Name or phone" value={supplierSearch} onChange={e=>searchSupplier(e.target.value)}/></label>
 {!d.newSupplier&&f('supplier','Supplier',b.Suppliers.filter(x=>x.id===d.supplier||(x.name+' '+x.contact).toLowerCase().includes(supplierSearch.toLowerCase())||phone(supplierSearch)&&phone(x.contact).includes(phone(supplierSearch))).map(x=>[x.id,x.name+' · '+(x.contact||'')]),true)}
 <details className="wide"><summary>+ Create supplier with this purchase</summary>{f('newSupplier','New supplier name')}{f('newContact','Phone or contact')}</details>
 {product}{n('qty','Quantity')}{n('cost','Goods unit price ৳')}
 {(d.more||[]).map((v,i)=>{const patch=k=>value=>set({more:d.more.map((x,j)=>i===j?{...x,[k]:value}:x)});return <div key={i} className="wide summary">{f('product','Item '+(i+2),products,true,patch('product'),v)}{f('qty','Quantity','number',false,patch('qty'),v)}{f('cost','Goods unit price','number',false,patch('cost'),v)}{link('Remove line',()=>set({more:d.more.filter((_,j)=>i!==j)}))}</div>})}
 {!d.id&&!d.plan&&link('+ Another SKU',()=>set({more:[...d.more||[],{qty:1,cost:0,product:0}]}))}
 {modal==='Purchases'?<>{f('invoice','Invoice / opening stock')}{f('receipt','Delivery slip reference')}{n('freight','Inbound costs paid ৳')}{f('freightAccount','Paid from',opts('Accounts'))}<small className="wide">Freight is paid separately now and allocated by quantity. Do not enter it again as an expense. Use a distinct slip for each PO receipt.</small>{f('due','Payment due','date')}
 {!d.more?.length&&f('plan','Purchase order',[[0,'Direct receipt'],...b.Plans.map(x=>[x.id,'PO '+x.id+' · '+name('Products',x.product)])],true,plan=>{const v=L.plans.find(x=>x.id===plan);set(v?{plan,product:v.product,supplier:v.supplier,qty:v.remaining,cost:v.cost}:{plan})})}
 {d.id&&L.lots[d.id].balance>0&&link('Pay supplier',()=>edit('Money',null,{type:'Supplier payment',batch:d.id,amount:L.lots[d.id].balance}))}</>:d.id&&L.plans.find(x=>x.id===d.id).remaining>0&&link('Receive units',()=>edit('Purchases',null,{plan:d.id,supplier:d.supplier,product:d.product,cost:d.cost,qty:L.plans.find(x=>x.id===d.id).remaining}))}
 <div className="wide summary">Goods {cash(d.cost*d.qty+sum(d.more||[],x=>x.cost*x.qty))} · Landed total {cash(d.cost*d.qty+sum(d.more||[],x=>x.cost*x.qty)+(d.freight||0))}</div></>
 case 'Templates':return <>{f('name','Event','text',true)}{f('body','Message · use {name}, {id}, {due}, {tracking}','area',true)}</>
 case 'Accounts':return <>{f('name','Account','text',true)}{n('opening','Opening balance')}{n('statement','Statement balance')}</>
 case 'Money':return <>{when}{f('type','Type',tx,false,type=>set({type,batch:0,order:0,to:0}))}{acc}{n('amount','Amount ৳')}
 {d.type==='Transfer'&&f('to','Destination',opts('Accounts'))}{['Payout','Refund','Courier payment'].includes(d.type)&&orderField}
 {d.type==='Supplier payment'&&f('batch','Invoice',lots.map(x=>[x.id,'B'+x.id+' · '+name('Suppliers',x.supplier)+' · '+cash(x.balance)]),true)}
 {d.type==='Payout'&&f('reference','Unique deposit reference','text',true)}{f('category','Category or statement reference','text',true)}{notes}
 {d.id&&link(d.reversed?'Reinstate transaction':'Reverse transaction',()=>{const reason=prompt('Reason for reversing or reinstating?')?.trim();if(reason)save({...b,Money:b.Money.map(x=>x.id===d.id?{...x,reversalReason:reason,reversed:x.reversed?0:1}:x)},'Toggle posting #'+d.id+' '+reason)})}</>
 case 'Campaigns':return <>{f('name','Campaign','text',true)}{f('platform','Platform')}{f('product','Featured product',[[0,'Multiple'],...products])}{f('date','Start','date')}{f('end','End (optional)','date')}{d.id&&<div className="wide extras">{link('Add spend',()=>edit('Spend',null,{campaign:d.id}))}{link('View daily spend',()=>go('Spend','All','',d.id))}{link('View orders',()=>go('Orders','All','',d.id,true))}</div>}</>
 case 'Spend':return <>{f('campaign','Campaign',opts('Campaigns'),true)}{when}{n('amount','Total spent that day ৳')}{acc}{notes}<small className="wide">Enter one BDT total per campaign per day. Edit the row to correct it. This also records the cash outflow.</small></>
 case 'Settings':return <>{f('name','Workspace','text',true)}{n('inside','Dhaka charged')}{n('insideFee','Dhaka cost')}{n('outside','Outside charged')}{n('outsideFee','Outside cost')}{n('rate','COD rate %')}{n('days','Payout overdue days')}{n('risk','Expected returns %')}{n('loss','Loss per return ৳')}{n('target','Target ad cost / delivery')}{f('zone','Default zone',zones)}{f('source','Default source',sources)}{f('payment','Default payment account',opts('Accounts'))}{n('low','Default low stock')}{n('reviewAt','Review after returns')}{n('leadDays','Supplier lead days')}{n('followDays','Opt-in check-in after days')}</>
 }}
 const period=(a,z)=>{if(a&&z&&a<=z&&z<=day()&&daysBetween(a,z)<=365){A(a);Z(z)}else N('Choose a valid range up to 366 days ending by today.')}
 const cards=<div className="cards">{cardData.map(([Icon,t,v,n,fn],i)=><button key={t} className={'card metric m'+i} onClick={fn}><div><i><Icon/></i>{t}</div><strong>{v}</strong><small>{n}</small></button>)}</div>
 const summary=items=><section className="card stats">{items.map(([k,v],i)=><div key={i}><small>{k}</small><b>{v}</b></div>)}</section>
 const custom=['Settings','Import','Guide','Team','Steadfast'].includes(page)
 const periodPicker=<div className="dates"><select aria-label="Reporting range" value={to===day()&&[7,14,30,90].includes(daily.length)?daily.length:0} onChange={e=>+e.target.value&&period(day(+e.target.value-1),day())}><option value={0}>Custom dates</option>{[7,14,30,90].map(n=><option value={n} key={n}>Last {n} days</option>)}</select>
 <input aria-label="Start date" type="date" min={new Date(Date.parse(to)-365*86400000).toISOString().slice(0,10)} max={to} value={from} onChange={e=>period(e.target.value,to)}/><span>–</span><input aria-label="End date" type="date" min={from} max={day()} value={to} onChange={e=>period(from,e.target.value)}/></div>
 const ringRows=stages.map((v,i)=>[v,r.all.filter(o=>o.status===v).length,['#afb8c6','#edb044','#8874d6','#6487df','#179e83','#dc6770','#7c899d'][i]]).filter(x=>x[1]).reverse()
 let angle=0
 const gradient=ringRows.map(([,v,c])=>{const a=angle;angle+=v*360/r.all.length;return c+' '+a+'deg '+angle+'deg'}).join(',')
 const trend=daily.length===1?[{...daily[0]},daily[0]]:daily
 const barDays=daily.map(x=>[date(x.day),x.sp,x.day])
 const moneyRows=rows.map(x=>x.x)
 const changeSpace=e=>{B(null);S(e.target.value);go('Overview');H([]);close()}
 return <div className="shell">
 {menu&&<div className="shade" onClick={()=>U(false)}/>}
 <aside className={menu?'show':''}><div className="brand"><i><ChefHat/></i>10Sec Kitchen</div>
 <nav>{groups.map(([p,Icon,first],i)=><div key={p}>{[0,3,5].includes(i)&&<small>{i===0?'Operations':i===3?'Stock control':'Business'}</small>}<button onClick={()=>go(first)} className={group[0]===p?'active':''}><Icon/>{p}{i===1&&queue.length>0&&<small>{queue.length}</small>}</button></div>)}</nav>
 <div className="bottom"><button onClick={()=>go('Guide')}><BookOpen/>Workspace guide</button><div className="owner"><i>HK</i><div>{db.role}<small>{cloud?'Cloudflare D1':'Local'} · Single user</small></div></div></div></aside>
 <main><header><b style={{color:'#b04412',fontSize:13}}>{cloud?'Private V4':'Local V4'}</b><button className="mobile" aria-label="Menu" onClick={()=>U(true)}><Menu/></button><div className="crumb"><Store/>{s.name} <span>/</span><b>{group[0]}</b></div>
 <div className="spacer"/><button onClick={()=>go('Alerts')} aria-label="Alerts"><Bell/><b className="badge">{reminders.length}</b></button>
 <label className="switch"><LockKeyhole/><select disabled={busy} value={space} onChange={changeSpace} aria-label="Workspace"><option value="demo">Demo data</option><option value="work">My records</option></select></label>
 <button aria-label="Print or save PDF" title="Print or save PDF" onClick={()=>window.print()}><Printer/></button>
 {!custom&&<button className="export" disabled={!rows.length} onClick={()=>csv(rows.map(o=>overview?{...o.cells,Phone:o.x.phone,Address:o.x.address,Campaign:name('Campaigns',o.x.campaign),Discount:o.x.discount,Delivery:o.x.delivery,Fee:o.x.fee,Courier:o.x.courier,FIFO:o.x.cost}:o.cells),space+'-'+category)}><Download/><span>Export CSV</span></button>}</header>
 <article>
 <div className="lookup"><Finder key={space} b={b} edit={edit}/>{target!=='Orders'&&link('+ Quick sale',()=>edit('Orders'))}</div>
 <div className="top"><h1>{titles[page]||page}</h1><div className="actions">
 {ranged&&periodPicker}
 {ad&&<select aria-label="Campaign" value={focus} onChange={e=>G(+e.target.value)}><option value={0}>All campaigns</option>{b.Campaigns.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>}
 {page==='Campaigns'&&link('Log spend',()=>edit('Spend'))}
 {names[target]&&(owner||target!=='Settings')&&<button className="primary" onClick={()=>edit(target,target==='Settings'?s:null)}>{target==='Settings'?<Pencil/>:<Plus/>}{target==='Settings'?'Edit':target==='Spend'?'Log':target==='Orders'?'Quick sale':'New '+names[target]}</button>}
 </div></div>
 <div className="tabs">{group.slice(2).filter(k=>owner||!['Team','Steadfast','History','Import'].includes(k)).map(k=><button className={page===k?'chosen':''} key={k} onClick={()=>go(k)}>{titles[k]||k}{k==='Alerts'?' ('+reminders.length+')':''}</button>)}</div>
 {error&&!modal&&<p className="loss">{error}</p>}
 {ranged&&r.provisional&&<p className="warning">Provisional margin · Some stock has no cost. Check Alerts.</p>}
 {overview&&<>{cards}<div className="graphs"><Chart data={trend}/><section className="card status"><h2>Order status</h2><div className="statusbody"><div className="ring" style={{background:gradient?'conic-gradient('+gradient+')':'#eee'}}><div><strong>{r.all.length}</strong><small>Orders</small></div></div><div className="keys">{ringRows.map(([v,n,c])=><button key={v} onClick={()=>go('Orders',v,'',0,true)}><span style={{background:c}}/>{v}<b>{n}</b></button>)}</div></div></section></div>
 {summary([['Order profit',cash(r.before)],['Expenses',cash(r.expense)],['After expenses & ads',cash(r.net)],['Collections due · all',cash(sum(all,'balance'))],['Return rate',pct(r.returned.length,r.returned.length+r.delivered.length)]])}</>}
 {ad&&<>{cards}<div className="graphs"><Chart data={trend}/><Bars title="Daily ad spend" rows={barDays} onPick={day=>go('Spend','All',day,focus)}/></div>
 <p className="caption">Target ≤ {cash(s.target)} per delivery. {cstats.filter(c=>c.cpa>s.target).length} above target · {cstats.filter(c=>c.spend&&!c.delivered).length} spending without deliveries. Click a campaign to inspect its orders.</p></>}
 {page==='Alerts'&&<section className="card guide">{link(showLater?'Hide snoozed':'Include snoozed',()=>later(!showLater))}<input aria-label="Search reminders" placeholder="Search reminders" value={q} onChange={e=>Q(e.target.value)}/>{!rows.length&&<p>No reminders</p>}<p>Open a row to resolve it. Read and snooze apply to all reminders for the same record.</p>{rows.map(({x:a},i)=><div className="taskrow" key={i}><button className="link" onClick={()=>pick(a)}>{a.type} · {a.detail} · {a.x.owner||'Owner'}</button>{link(a.x.readOn===day()?'Unread':'Read',()=>updateAlert(a,{readOn:a.x.readOn===day()?'':day()}))}{link(a.x.snooze>day()?'Resume':'Tomorrow',()=>updateAlert(a,{snooze:a.x.snooze>day()?'':day(-1)}))}</div>)}</section>}
 {page==='Customers'&&<section className="card tools">{link('Save filter',()=>{const name=prompt('Filter name')?.trim();if(name)save({...b,Views:[...b.Views,{name,id:nextId(b.Views),filter,q}]},'Save customer filter')})}{b.Views.map(v=><span key={v.id}>{link(v.name,()=>go('Customers',v.filter,v.q))}{link('×',()=>confirm('Remove saved filter?')&&save({...b,Views:b.Views.filter(x=>x.id!==v.id)},'Remove saved filter'))}</span>)}</section>}
 {page==='Close'&&<section className="card guide"><label>Business date <input type="date" max={day()} value={closeDate} onChange={e=>{if(e.target.value&&e.target.value<=day())setCloseDate(e.target.value)}}/></label><p>Choose an account to see activity. Statement differences use today’s saved balances only. Open settlements now {cash(sum(all,'balance'))}.</p></section>}
 {page==='Reorder'&&<p className="caption">30-day shipped and delivered units net of returns × {s.leadDays??7}/30, rounded up, plus reorder level less available and incoming. Select a row for a PO. Zero suggestions open with one unit for review.</p>}
 {page==='Flow'&&<p className="caption">Select a row to update the order. Local parcel references are internal only.</p>}
 {page==='Reports'&&<>
 {summary([['Blended sales / spend',mult(divide(r.sales,r.ads))],['Attributed ROAS',mult(divide(adSales,r.ads))],['Write-offs',cash(sum(r.all,'writeoff'))],['Mean delivery days',divide(sum(r.delivered.filter(o=>o.completed),o=>daysBetween(o.date,o.completed)),r.delivered.filter(o=>o.completed).length)??'—'],['Timed deliveries',r.delivered.filter(o=>o.completed).length]])}
 {summary([['Delivered revenue',cash(r.sales)],['Order profit',cash(r.before)],['Advertising',cash(r.ads)],['Expenses',cash(r.expense)],['Net result',cash(r.net)]])}
 <div className="graphs equal"><Bars title="Delivery outcomes" rows={[['Delivered',r.delivered.length,'Delivered'],['Returned',r.returned.length,'Returned'],['Shipped',r.placed.filter(o=>o.status==='Shipped').length,'Shipped'],['Pending',r.placed.filter(o=>o.status==='Pending').length,'Pending'],['Packed',r.placed.filter(o=>o.status==='Packed').length,'Packed']]} format={String} onPick={id=>go('Orders',id,'',0,true)}/>
 <Bars title="Return rate by method" format={v=>v+'%'} rows={zones.map(z=>{const os=r.all.filter(o=>closed(o)&&o.zone===z);return [z,divide(100*os.filter(o=>o.status==='Returned').length,os.length)||0]})}/>
 <Bars title="Identified buyers" rows={[['Repeat',r.repeat],['One purchase',r.known-r.repeat]]} format={String}/>
 <Bars title="Current stock value" rows={r.pstats.map(x=>[x.name,x.stock,x.id])} onPick={id=>edit('Products',{id})}/></div>
 <p className="caption">Max CPA assumes one full-price item, weighted on-hand cost, {s.zone}, {s.risk}% returns and {cash(s.loss)} lost per return. Adjust in Workspace. Sales include delivery.</p></>}
 {page==='Receivables'&&summary([['Outstanding',cash(sum(moneyRows,'balance'))],['Overdue',cash(sum(moneyRows.filter(o=>due(o)==='Overdue'),'balance'))],['Refunds due',cash(sum(moneyRows,'refund'))]])}
 {page==='Activity'&&summary(L.accounts.map(a=>[a.name+' · net flow',cash(sum(moneyRows.filter(t=>t.account===a.id),'amount'))]))}
 {page==='Inventory'&&summary([['On hand',sum(pr,'onHand')],['Reserved',sum(pr,'reserved')],['Available',sum(pr,'qty')],['Value',cash(sum(pr,'valuation'))]])}
 {page==='Courier'&&<p className="caption">Filter and print a packing list. Mark ready orders Packed. Manual courier queue only. Mark shipped after handover.</p>}
 {owner&&['Team','Steadfast'].includes(page)&&<Admin key={page+space} space={space} page={page} db={db} update={value=>B(previous=>previous&&previous.role==='Owner'&&value.role==='Owner'&&value.revision>previous.revision?value:previous)} open={(o,tracking)=>edit('Orders',o,tracking?{tracking}:{})}/>}
 {page==='Import'&&<ImportPanel key={db.revision} book={b} space={space} save={save} busy={busy}/>}
 {page==='History'&&<section className="card tools">{link('Download JSON backup',()=>download({version:4,space,revision:db.revision,books:b},space+'-'+day()+'.json'))}<label>Restore JSON <input type="file" accept=".json" onChange={e=>{const f=e.target.files[0];if(f)restore(f.text().then(JSON.parse));e.target.value=''}}/></label><small>Latest 100 changes with pre-edit copies. Keep backups private. Restoring replaces this workspace only.</small></section>}
 {page==='Settings'&&<section className="card guide"><h2>{s.name}</h2><p>Delivery charged / courier cost</p><p>Inside Dhaka · {cash(s.inside)} / {cash(s.insideFee)}<br/>Outside Dhaka · {cash(s.outside)} / {cash(s.outsideFee)}</p><p>COD {s.rate}% · Payout threshold {s.days} days · Target cost per delivery {cash(s.target)}</p><p>Model assumptions · {s.zone} · {s.risk}% returns · {cash(s.loss)} loss per return</p>{owner&&link('Backup & history',()=>go('History'))}{owner&&space==='demo'&&link('Restore demo examples',()=>confirm('Replace only the demonstration book?')&&save(demo(),'Reset demo'))}</section>}
 {page==='Guide'&&<Help go={go} titles={titles}/>}{page==='Guide'&&<section className="card guide"><h2>Getting started</h2><p>Demo data is fictional. Choose My records for your separate private book. {cloud?'This private workspace stores records in Cloudflare D1. It does not sync with the local edition.':'This local copy is single-user. Live booking and cloud sync are disabled.'}</p>
 <h3>Receive and sell</h3><p>Under Inventory add a product for each variant with a unique SKU. Add a supplier in Purchases. Enter the goods price and freight separately. For opening stock, use an opening supplier and invoice label. Record payment separately in Finance. Optional purchase orders can receive multiple batches.</p>
 <p>Quick sale accepts one or more products. Paste labeled lines for name, address, phone, quantity and exact product name or SKU. Verify every field. Pending and packed units are reserved. Shipping removes physical stock. Delivery recognizes profit. Drafts and cancellations release reservations. Same-day receipts come first. Changes that rewrite fulfilled item costs are blocked. Use Workspace history to recover errors.</p>
 <h3>Returns and cash</h3><p>For a partial return keep Delivered and specify returned units including damaged units. Enter the restock date. Returned reverses the whole sale. Sellable units go back to their lots. Damaged units stay expensed. Discounts are prorated. Correct delivery and actual charges manually.</p>
 <p>Net COD applies the percentage after subtracting courier cost from the remaining customer payment. Full COD uses the entire remaining amount. Enter advances separately on the order. Record the net deposit in Collections, including cash pickup. Record separately paid shipping as Courier payment. For a return after a deposit, first save the verified gross collection and actual fees while still Delivered. Then record the return. The original payout stays linked. Record the refund only when you pay it. Expenses reduce profit, settlements and transfers only affect cash.</p>
 <h3>Measure advertising</h3><p>Create a campaign, assign it to orders and record one BDT amount per day. Placed ROAS uses confirmed orders including returns. Delivered ROAS uses delivered revenue after returns. Both divide by spend in the selected period. Allocation divides spend equally among placed campaign orders, then across items by discounted value. Unmatched spend stays in overall totals. Product allocations are estimates. Profit is grouped by order date. Other expenses follow their payment dates.</p>
 <p>Use the printer for PDF and CSV for spreadsheets. The database saves individual records. Download JSON backups regularly. This edition has no employee accounts or live tracking. Automatic payouts are unavailable.</p></section>}
 {!custom&&page!=='Alerts'&&<section className="card table"><div className="row toolbar">{overview?<><h2>Recent orders</h2><button className="link" onClick={()=>go('Orders','All','',0,true)}>View all orders</button></>:<>
 {page==='Reports'?<h2>Product profitability</h2>:<label className="search"><Search/><input placeholder={'Search '+page.toLowerCase()} value={q} onChange={e=>Q(e.target.value)}/></label>}
 {page==='Orders'&&link(scope?'Show all dates':'Filter dates',()=>V(!scope))}
 {page==='Orders'&&focus>0&&link('Clear campaign',()=>G(0))}
 {statuses[page]&&<select aria-label="Filter" value={filter} onChange={e=>F(e.target.value)}>{[...new Set(['All',...statuses[page],...(page==='Orders'?['Archived']:[])])].map(v=><option key={v}>{v}</option>)}</select>}</>}</div>
 <Table rows={rows} limit={overview?6:undefined} click={page==='Activity'?null:pick}/></section>}
 <footer>{space==='demo'?'Demonstration data · Fictional transactions':'Private owner records'} · BDT · FIFO {overview?'· ¹ Before advertising and overhead. Stock is current.':''}</footer>
 </article></main>
 {modal&&<div className="overlay"><form role="dialog" key={modal+d.id} onSubmit={submit} className={modal==='Orders'?'orderform':''}>
 <div className="row"><h2>{d.id?'Edit ':'New '}{names[modal]} {d.id?'#'+d.id:''}</h2><button type="button" aria-label="Close" onClick={close} disabled={busy}><X/></button></div>
 <div className="fields">{modal==='Orders'&&!pr.length?link('Add a product first',()=>go('Products')):['Plans','Purchases'].includes(modal)&&!pr.length?link(!pr.length?'Add a product first':'Add a supplier first',()=>go(!pr.length?'Products':'Suppliers')):modal==='Spend'&&!b.Campaigns.length?link('Create a campaign first',()=>edit('Campaigns')):detail()}</div>
 <div className="sticky">{preview&&<small className="totalbar">Total {cash(preview.total)} · Due {cash(preview.due)}</small>}{error&&<p role="alert" className="loss">{error}</p>}
 <div className="row end">{owner&&d.id&&!['Settings','Money','Accounts','Orders'].includes(modal)&&<button className="loss" type="button" disabled={busy} onClick={()=>confirm('Move this record to Trash and recalculate? Linked records may prevent removal.')&&save(trash(b,modal,d.id),'Remove '+modal+' #'+d.id)}><Trash2/>Remove</button>}
 <div className="spacer"/><button type="button" onClick={close} disabled={busy}>Cancel</button><button className="primary" disabled={busy}>{busy?'Saving…':'Save '+names[modal]}</button></div></div></form></div>}
 {notice&&<div className="toast">{notice}</div>}</div>
}
