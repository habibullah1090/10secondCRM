export const empty=()=>({Products:[],Suppliers:[],Purchases:[],Orders:[]})
export const states=['Pending','Shipped','Delivered','Returned']
export const day=(n=0)=>new Date(Date.now()+21600000-n*86400000).toISOString().slice(0,10)
export const round=n=>Math.round(n*100)/100
function fifo(b){
 const stock={},moves=[],orders={},lots={},events=[]
 function check(ok,msg){if(!ok) throw Error(msg)}
 const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&new Date(d).toISOString().slice(0,10)===d&&d<=day()
 const num=(n,max=1e8)=>typeof n==='number'&&n>=0&&n<=max&&round(n)===n
 for(const k of Object.keys(empty())){
 const ids=new Set()
 for(const x of b[k]){
 check(/^\d+$/.test(String(x.id))&&Number.isSafeInteger(x.id)&&!ids.has(x.id),'Invalid record ID')
 ids.add(x.id)
 for(const v of Object.values(x))check(typeof v==='number'||typeof v==='string'&&v.length<=250,'Invalid field')
 if(k==='Products'||k==='Suppliers'){
 check(typeof x.name==='string'&&x.name.trim(),'Enter a name')
 if(k==='Products'){
 check(x.sku?.trim()&&b.Products.every(p=>p===x||p.sku.trim().toLowerCase()!==x.sku.trim().toLowerCase()),'Enter a unique SKU')
 check(num(x.price)&&num(x.low)&&Number.isInteger(x.low),'Check price and reorder level')
 stock[x.id]={...x,qty:0,value:0,batches:[]}
 }
 continue
 }
 check(stock[x.product]&&valid(x.date)&&Number.isInteger(x.qty)&&x.qty>0&&x.qty<=10000,'Check the product, date and quantity')
 if(k==='Purchases'){
 check(b.Suppliers.some(s=>s.id===x.supplier)&&num(x.cost),'Check supplier and unit cost')
 events.push([x.date,0,x])
 }else{
 check(x.customer?.trim()&&states.includes(x.status)&&[x.price,x.discount,x.delivery,x.courier,x.extra].every(v=>num(v))&&num(x.cod,100),'Check order amounts and customer')
 check(x.discount<=round(x.qty*x.price),'Discount exceeds product subtotal')
 events.push([x.date,1,x])
 if(x.status==='Returned'){
 check(valid(x.back)&&x.back>=x.date,'Return date must fall between order date and today')
 events.push([x.back,2,x])
 }
 }
 }}
 const sequence=(event)=>{const [,kind,x]=event;return kind===0?0:kind===1?x.id:Math.max(x.id,x.after||0)+0.5}
 events.sort((a,b)=>a[0].localeCompare(b[0])||sequence(a)-sequence(b)||a[2].id-b[2].id)
 for(const [date,type,x] of events){
 const p=stock[x.product],id=x.id
 function move(l,q,amount){
 const cents=amount??(q>0?l.billCents+Math.round((l.freight||0)*100):-Math.round(l.remainingCents*(-q)/l.left))
 l.remainingCents+=cents
 l.left+=q;p.qty+=q;p.value=round(p.value+cents/100)
 moves.push({date,product:p.name,sku:p.sku,action:['Receipt','Order','Return'][type],reference:(type?'#':'B')+id,batch:'B'+l.id,units:q,balance:p.qty,unitCost:round(cents/q/100),amount:cents/100});return cents
 }
 if(!type){
 const l=lots[id]={...x,left:0,billCents:Math.round(x.cost*100)*x.qty,remainingCents:0};p.batches.push(l);move(l,x.qty)
 }else if(type===1){
 check(p.qty>=x.qty,'Only '+p.qty+' units of '+p.name+' available on '+date+' for #'+Math.floor(id/1000)+'. Check earlier batches and orders.')
 let q=x.qty,cost=0,parts=[]
 for(const l of p.batches){
 const n=Math.min(q,l.left)
 if(n){const cents=-move(l,-n);cost+=cents/100;parts.push([l.id,n,cents]);q-=n}
 if(!q)break
 }
 const total=round(x.price*x.qty-x.discount+x.delivery),fee=round(total*x.cod/100)
 const profit=round(total-cost-x.courier-fee)
 orders[id]={...x,total,cost:round(cost),parts,fee,profit,real:x.status==='Delivered'?profit:x.status==='Returned'?round(-x.courier-x.extra):0}
 }else for(const [batch,n,cents] of orders[id].parts)move(lots[batch],n,cents)
 }
 return {stock,moves,orders,lots}
}
function seed(){
 const b=empty()
 b.Suppliers=['Demo Wholesale A','Demo Wholesale B','Demo Wholesale C'].map((name,i)=>({id:i+1,name,contact:''}))
 b.Products=['Wonder Chopper 8-in-1','Glass Health Pot','Hand Blender','Coffee Frother','Electric Kettle','Wonder Chopper 6-in-1'].map((name,i)=>({id:i+1,name,sku:'SK-0'+(i+1),price:[2890,1490,1650,450,1190,2250][i],low:5}))
 b.Purchases=b.Products.flatMap((p,i)=>[0,1].map(j=>({id:201+i*2+j,product:p.id,supplier:1+(i+j)%3,date:day(35-8*j),qty:j?[27,9,16,35,5,18][i]:5,cost:Math.round(p.price*.72)+j*30})))
 let id=1040
 for(let i=13;i>=0;i--)for(let j=0;j<[6,4,7,3,6,4,2][i%7];j++){
 const p=b.Products[[0,3,2,5,1,0,4,3,5,2,3][id%11]]
 b.Orders.push({id:++id,date:day(i),customer:'Demo Customer '+(id%47+1),product:p.id,qty:1,price:p.price,delivery:100,discount:[0,50,100][id%3],courier:140,cod:1,status:id%13===0?'Returned':i<3&&j%3===0?'Pending':i<4&&j%3===1?'Shipped':'Delivered',back:day(i),extra:40})
 }
 return b
}
export const stages=['Draft','Pending','Packed','Shipped','Delivered','Returned','Cancelled']
export const sources=['Facebook','WhatsApp','Website','Phone','Instagram','Other']
export const zones=['Outside Dhaka','Inside Dhaka','Pickup','No shipping']
export const closed=o=>['Delivered','Returned'].includes(o.status)
export const active=o=>!['Draft','Cancelled'].includes(o.status)
export const reserved=o=>['Pending','Packed'].includes(o.status)
export const sum=(xs,k)=>round(xs.reduce((s,x)=>s+(typeof k==='function'?k(x):x[k]),0))
export const phone=s=>String(s||'').replace(/[০-৯]/g,c=>String('০১২৩৪৫৬৭৮৯'.indexOf(c))).replace(/[^0-9]/g,'').replace(/^880/,'0')
export const keyFor=o=>phone(o.phone)||o.client&&'c'+o.client||''
export const line=p=>({product:p?.id||0,price:p?.price||0,qty:1,off:0,returned:0,damaged:0})
export const defaults=()=>({
 Trash:[],Views:[],Leads:[],Customers:[],Cases:[],Campaigns:[],Spend:[],Money:[],Plans:[],
 Accounts:['Cash','bKash','Nagad','Bank'].map((name,i)=>({id:i+1,name,opening:0})),
 Templates:['Confirmed','Dispatched','Tracking','Returned'].map((name,i)=>({id:i+1,name,body:['Hello {name}, order #{id} is confirmed. Balance ৳{due}.','Order #{id} has shipped. Tracking: {tracking}','Hello {name}, your tracking reference is {tracking}.','We received the return for #{id}. Thank you.'][i]})),
 Settings:[{id:1,name:'10Sec Kitchen',inside:95,outside:150,insideFee:135,outsideFee:155,rate:1,risk:15,loss:180,target:150,days:7,zone:zones[0]}]
})
export function upgrade(raw){
 const b={...defaults(),...raw}
 b.Orders=raw.Orders.map(x=>{
 if(x.items)return x
 const {product,price,qty,...rest}=x
 return {source:'Other',zone:zones[0],advance:0,basis:'Full COD',account:1,items:[{product,price,qty,off:0,returned:0,damaged:0}],...rest,extra:x.status==='Returned'?x.extra:0}
 })
 return b
}
const assert=(cond,msg)=>{if(!cond)throw Error(msg)}
const money=(n,max=1e8)=>typeof n==='number'&&n>=0&&n<=max&&round(n)===n
const count=n=>Number.isInteger(n)&&n>=0&&n<=10000
const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&new Date(d).toISOString().slice(0,10)===d
const unique=(xs,k)=>{let keys=new Set();for(const x of xs){let v=String(k(x)||'').trim().toLowerCase();if(v){assert(!keys.has(v),'Duplicate entry: '+v);keys.add(v)}}}
export function ledger(raw){
 const b=upgrade(raw),base=empty(),mapping={},orders={},transactions=[],s=b.Settings[0]
 const has=(k,id)=>b[k].some(x=>x.id===id)
 for(const k of Object.keys({...empty(),...defaults()})){
 assert(Array.isArray(b[k]),'Missing '+k)
 unique(b[k],x=>x.id)
 for(const x of b[k]){
 assert(Number.isSafeInteger(x.id)&&x.id>0,'Invalid '+k+' ID')
 for(const [f,v] of Object.entries(x))assert((k==='Orders'&&f==='items')||typeof v==='number'||typeof v==='string'&&v.length<(k==='Trash'&&f==='payload'?50000:k==='Orders'&&f==='costLock'?10000:4001),'Invalid '+k+' field')
 if(['Customers','Leads','Cases','Accounts','Templates','Campaigns','Settings'].includes(k))assert(x.name?.trim(),'Enter a name or title')
 if(['Spend','Money','Plans','Purchases','Orders','Campaigns'].includes(k))assert(valid(x.date)&&x.date<=day(),'Check '+k+' date')
 if(k==='Trash')assert(['Products','Suppliers','Purchases','Customers','Plans','Campaigns','Spend','Cases','Leads','Templates'].includes(x.kind)&&JSON.parse(x.payload)?.id===x.original,'Invalid Trash entry')
 if(x.due)assert(valid(x.due),'Check due date')
 if(x.client)assert(has('Customers',x.client),'Customer still linked')
 if(x.campaign)assert(has('Campaigns',x.campaign),'Campaign still linked')
 if(x.order)assert(has('Orders',x.order),'Order still linked')
 if(x.account)assert(has('Accounts',x.account),'Account still linked')
 }}
 assert(s&&[s.inside,s.insideFee,s.outside,s.outsideFee,s.loss,s.target].every(v=>money(v))&&money(s.rate,100)&&money(s.risk,99)&&count(s.days),'Check settings')
 assert([s.low??5,s.reviewAt??2,s.leadDays??7,s.followDays??7].every(count)&&(s.reviewAt??2)>0&&(!s.payment||has('Accounts',s.payment)),'Check defaults: use whole numbers and an existing account')
 unique(b.Customers,x=>String(x.phone||'').replace(/[^0-9]/g,'').replace(/^880/,'0'));unique(b.Orders,x=>x.external?.trim()?x.source+'|'+x.external.trim():'');unique(b.Accounts,x=>x.name)
 unique(b.Spend,x=>x.campaign+' / '+x.date)
 for(const c of b.Campaigns)assert((!c.product||has('Products',c.product))&&(!c.end||valid(c.end)&&c.end>=c.date),'Check campaign product or dates')
 for(const a of b.Accounts)assert(money(a.opening)&&(a.statement==null||a.statement===''||money(a.statement)),'Invalid opening balance')
 for(const p of b.Plans)assert(has('Products',p.product)&&has('Suppliers',p.supplier)&&count(p.qty)&&p.qty&&money(p.cost),'Check purchase order')
 for(const p of b.Purchases)if(p.plan)assert(b.Plans.some(v=>v.id===p.plan&&v.product===p.product&&v.supplier===p.supplier&&v.date<=p.date),'Receipt must match purchase order')
 unique(b.Purchases,x=>x.receipt?.trim()?x.supplier+'|'+x.receipt.trim()+'|'+x.product:'')
 unique(b.Money,x=>x.type==='Payout'&&!x.reversed&&x.reference?.trim()?x.order+'|'+x.reference.trim():'')
 for(const p of b.Purchases){
 assert(money(p.freight??0),'Invalid inbound costs')
 if(p.freight)assert(has('Accounts',p.freightAccount),'Choose the account used to pay freight')
 }
 base.Products=b.Products;base.Suppliers=b.Suppliers;base.Purchases=b.Purchases
 for(const o of b.Orders){
 if(o.completed)assert(valid(o.completed)&&o.completed>=o.date&&o.completed<=day(),'Check delivery date')
 assert(o.customer?.trim()&&stages.includes(o.status)&&zones.includes(o.zone),'Check customer and order status')
 assert(o.items?.length&&o.items.length<=100,'Enter 1–100 lines')
 assert([o.discount,o.delivery,o.courier,o.advance,o.extra].every(v=>money(v))&&money(o.cod,100),'Check order amounts')
 const items=o.items.map((l,i)=>{
 assert(has('Products',l.product)&&count(l.qty)&&l.qty&&money(l.price)&&money(l.off)&&l.off<=round(l.price*l.qty),'Check product, quantity or line discount')
 const lost=l.lost??0
 const ret=o.status==='Returned'?l.qty:o.status==='Delivered'?l.returned:0
 assert(count(ret)&&ret<=l.qty&&count(l.damaged)&&count(lost)&&l.damaged+lost<=ret,'Check returned and damaged units')
 const id=o.id*1000+i*3
 for(const [j,n] of [l.qty-ret,ret-l.damaged-lost,l.damaged+lost].entries()){
 if(!n||!active(o))continue
 const x={id:id+j,customer:o.customer,date:o.date,product:l.product,qty:n,price:l.price,discount:0,delivery:0,courier:0,extra:0,cod:0,status:j===1?'Returned':'Delivered',back:o.back||o.date,after:Math.max(o.id,o.after||0)*1000+999}
 base.Orders.push(x);mapping[x.id]={id:o.id,i,j}
 }
 return {...l,ret,net:round(l.price*l.qty-l.off),cost:0,issued:0,loss:0,parts:[],missing:false}
 })
 const subtotal=sum(items,'net')
 assert(o.discount<=subtotal,'Discount exceeds subtotal')
 const total=round(subtotal-o.discount+o.delivery)
 assert(o.advance<=total,'Advance exceeds total')
 if(items.some(l=>l.ret))assert(valid(o.back)&&o.back>=o.date&&o.back<=day(),'Check return date')
 assert(o.status!=='Delivered'||items.some(l=>l.qty>l.ret),'Select Returned for a full return')
 orders[o.id]={...o,items,subtotal,total}
 }
 const {stock,moves,lots,orders:parts}=fifo(base)
 for(const p of Object.values(stock)){p.reserved=0;p.heldValue=0}
 for(const [id,x] of Object.entries(parts)){
 const ref=mapping[id],o=orders[ref.id],l=o.items[ref.i],p=stock[l.product]
 l.issued=round(l.issued+x.cost);if(ref.j===2)l.loss=x.cost
 if(ref.j!==1){l.cost=round(l.cost+x.cost);l.missing||=x.parts.some(([id])=>!lots[id].cost)}
 l.parts.push(...x.parts)
 if(reserved(o)){p.reserved+=x.qty;p.heldValue=round(p.heldValue+x.cost)}
 }
 for(const p of Object.values(stock)){
 p.onHand=p.qty+p.reserved;p.valuation=round(p.value+p.heldValue);p.average=p.onHand?round(p.valuation/p.onHand):0
 }
 for(const m of moves)if(m.action!=='Receipt'){
 const ref=mapping[+m.reference.slice(1)],o=orders[ref.id]
 m.reference='#'+o.id
 if(reserved(o))m.action='Reserved'
 if(ref.j===2)m.action='Write-off'
 }
 function post(date,account,amount,detail){assert(has('Accounts',account),'Select account');transactions.push({date,account,amount:round(amount),detail})}
 for(const o of Object.values(orders)){
 const ratio=o.subtotal?1-o.discount/o.subtotal:1
 o.goods=round(sum(o.items,l=>l.net*(l.qty-l.ret)/l.qty*ratio))
 o.revenue=o.status==='Delivered'?round(o.goods+o.delivery):0
 o.writeoff=sum(o.items,'loss');o.cost=sum(o.items,'cost');o.parts=o.items.flatMap(l=>l.parts)
 o.provisional=o.items.some(l=>l.missing)
 const target=closed(o)?o.revenue:o.status==='Cancelled'?0:o.total
 const settled=o.settledGross!=null
 if(settled)assert(closed(o)&&money(o.settledGross)&&money(o.settledNet)&&money(o.settledFees)&&o.settledNet<=o.settledGross,'Invalid retained settlement')
 o.due=round(Math.max(0,target-o.advance-(o.settledGross||0)))
 o.refund=round(Math.max(0,o.advance+(o.settledGross||0)-target))
 o.fee=zones.indexOf(o.zone)<2?round(Math.max(0,o.due-(o.basis==='Net COD'?o.courier:0))*o.cod/100):0
 const verified=o.collected!=null&&o.collected!==''
 if(o.freightMode==='Separate'&&o.actualFees!=null&&o.actualFees!=='')assert(o.actualFees>=o.courier,'Total actual fees must include the separate shipping charge.')
 if(verified&&!settled)assert(o.status==='Delivered'&&money(o.collected)&&o.collected<=o.due,'Check actual collection against delivered balance')
 if(o.actualFees!=null&&o.actualFees!=='')assert(money(o.actualFees),'Check actual courier deductions')
 o.deductions=settled?o.settledFees:o.actualFees==null||o.actualFees===''?round(o.courier+o.fee):o.actualFees
 o.uncollected=settled?o.due:verified?round(o.due-o.collected):0
 o.profit=round(target-o.cost-o.deductions-o.extra)
 o.real=closed(o)?o.profit:o.status==='Cancelled'?-o.extra:0
 o.payout=settled?o.settledNet:o.status==='Delivered'?round(Math.max(0,(verified?o.collected:o.due)-o.deductions+(o.freightMode==='Separate'?o.courier:0))):0
 if(o.advance&&o.status!=='Draft')post(o.date,o.account,o.advance,'Advance #'+o.id)
 }
 for(const a of b.Spend){
 const c=b.Campaigns.find(c=>c.id===a.campaign)
 assert(c&&a.date>=c.date&&(!c.end||a.date<=c.end)&&money(a.amount),'Check spend and campaign period')
 post(a.date,a.account,-a.amount,'Ads · '+c.name)
 }
 const types=['Expense','Payout','Supplier payment','Refund','Contribution','Withdrawal','Transfer','Adjustment +','Adjustment −','Courier payment']
 for(const m of b.Money){
 assert(types.includes(m.type)&&money(m.amount)&&m.amount>0,'Check transaction type and amount')
 if(m.type==='Transfer')assert(m.account!==m.to&&has('Accounts',m.to),'Choose a different destination')
 if(m.type==='Supplier payment')assert(has('Purchases',m.batch),'Select invoice')
 if(['Refund','Payout','Courier payment'].includes(m.type))assert(m.order&&orders[m.order],'Select order')
 if(m.reversed)continue
 if(m.type==='Payout')assert((orders[m.order].status==='Delivered'||orders[m.order].settledGross!=null)&&m.date>=(orders[m.order].completed||orders[m.order].date),'Reverse payout before changing delivery')
 const value=['Payout','Contribution','Adjustment +'].includes(m.type)?m.amount:-m.amount
 post(m.date,m.account,value,m.type+' #'+m.id+' '+(m.note||''))
 if(m.type==='Transfer')post(m.date,m.to,m.amount,'Transfer #'+m.id)
 }
 const paid=(type,k,id)=>sum(b.Money.filter(m=>m.type===type&&m[k]===id&&!m.reversed),'amount')
 for(const o of Object.values(orders)){
 o.received=paid('Payout','order',o.id);o.balance=round(o.payout-o.received)
 o.refund=round(o.refund-paid('Refund','order',o.id))
 assert(o.balance>=0&&o.refund>=0,'Payment exceeds balance. Reverse linked entries first.')
 }
 for(const l of Object.values(lots)){
 l.invoiceTotal=l.billCents/100
 l.landed=round(l.invoiceTotal+(l.freight||0))
 l.unitLanded=round(l.landed/l.qty)
 if(l.freight)post(l.date,l.freightAccount,-l.freight,'Inbound costs B'+l.id)
 l.balance=round(l.invoiceTotal-paid('Supplier payment','batch',l.id));assert(l.balance>=0,'Invoice overpaid')
 }
 const plans=b.Plans.map(p=>{const remaining=p.qty-sum(b.Purchases.filter(l=>l.plan===p.id),'qty');assert(remaining>=0,'Receipt exceeds purchase order');return {...p,remaining}})
 const accounts=b.Accounts.map(a=>({...a,balance:round(a.opening+sum(transactions.filter(t=>t.account===a.id),'amount'))}))
 return {stock,moves,lots,orders,accounts,transactions,plans}
}
export function demo(){
 const b=upgrade(seed())
 b.Customers=Array.from({length:47},(_,i)=>({id:i+1,name:'Demo Customer '+(i+1),phone:'',consent:'Unknown',tags:i%2?'Repeat':'Online'}))
 b.Campaigns=['Chopper demo','Kitchen essentials'].map((name,i)=>({id:i+1,name,platform:i?'Instagram':'Facebook',product:i?0:1,date:day(16)}))
 for(let i=0;i<14;i++)for(const c of b.Campaigns)b.Spend.push({id:b.Spend.length+1,campaign:c.id,date:day(i),amount:[240,180,360,230,145,290,190][(i+c.id)%7],account:4})
 for(const o of b.Orders){o.client=+o.customer.split(' ').at(-1);o.source=o.id%3?'Facebook':'WhatsApp';o.campaign=o.items[0].product===1?1:o.id%4?2:0;o.address='Demo delivery area';if(o.status!=='Returned')o.extra=0}
 b.Leads=[{id:1,name:'Demo enquiry',source:'Facebook',status:'Contacted',due:day(),note:'Confirm colour preference',owner:'Owner'}]
 b.Cases=[{id:1,name:'Demo tracking enquiry',order:b.Orders.at(-1).id,status:'Open',priority:'High',due:day(1),owner:'Owner'}]
 b.Money=[{id:1,type:'Expense',account:1,amount:130,date:day(1),note:'Demo packing materials'}]
 return b
}
