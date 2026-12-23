import assert from 'node:assert/strict'
import {ledger,upgrade,empty,day,phone,line} from './lib/books.mjs'
import {prepare,dailyClose,repeat,forecast} from './lib/v4.mjs'
import {previewCSV,templates} from './lib/import.mjs'
import {report} from './lib/report.mjs'
const date=day(),b=upgrade(empty()),p={id:1,name:'Demo',price:2000,low:4,sku:'Demo'}
b.Products=[p];b.Suppliers=[{id:1,name:'Sample'}]
b.Plans=[{id:1,date,supplier:1,product:1,cost:300,qty:10}]
b.Purchases=[{...b.Plans[0],qty:6,plan:1,freight:120,freightAccount:1,receipt:'A'}]
b.Money=[{id:1,date,type:'Supplier payment',amount:1000,batch:1,account:1}]
const L=ledger(b)
assert.deepEqual([L.stock[1].qty,L.stock[1].valuation,L.stock[1].average,L.plans[0].remaining,L.lots[1].balance,L.accounts[0].balance],[6,1920,320,4,800,-1120])
assert.throws(()=>ledger({...b,Purchases:[...b.Purchases,{...b.Purchases[0],id:2,qty:1}]}),/Duplicate/)
assert.throws(()=>ledger({...b,Purchases:[{...b.Purchases[0],qty:11}]}),/exceeds/)
const o={id:1,date,zone:'Outside Dhaka',customer:'Demo',status:'Delivered',items:[line(p)],delivery:0,courier:100,cod:0,discount:0,extra:0,account:1,advance:500,collected:1500,actualFees:100}
const next=prepare(b,{...b,Orders:[o]})
assert.equal(next.Orders[0].parcel,'SK-1')
const csv=templates.Payouts.join(',')+'\n1,'+date+',1350,Cash,REF'
const settled=previewCSV(next,'Payouts',csv).books,ls=ledger(settled),x=ls.orders[1]
assert.deepEqual([x.due,x.payout,x.received,x.balance,x.real],[1500,1400,1350,50,1580])
assert.equal(previewCSV(settled,'Payouts',csv).bad.length,1)
assert.equal(dailyClose(ls,date)[0].ending,730)
assert.equal(forecast(ls.stock[1],ls,7).incoming,4)
assert.throws(()=>prepare(next,{...next,Purchases:[{...b.Purchases[0],cost:310}]}),/fulfilled/)
assert.equal(ledger({...b,Orders:[{...o,advance:2000,collected:0}]}).orders[1].due,0)
assert.equal(prepare(b,{...b,Orders:[{...o,zone:'Pickup'}]}).Orders[0].parcel,undefined)
for(const m of ['01712345678','+8801712345678','০১৭১২৩৪৫৬৭৮'])assert.equal(phone(m),'01712345678')
const copy=repeat(o,{1:{...p,price:2100,qty:1}})
assert.deepEqual([copy.status,copy.items[0].price,copy.advance],['Draft',2100,0])
assert.throws(()=>repeat(o,{1:{...p,qty:0}}))
const ret={...o,items:[{...line(p),qty:2,damaged:1}],status:'Returned',back:date,collected:'',actualFees:''}
const returned=ledger({...settled,Orders:[ret],Money:settled.Money.map(m=>({...m,reversed:1}))})
assert.deepEqual([returned.stock[1].qty,returned.orders[1].real,returned.orders[1].writeoff],[5,-420,320])
const odd=ledger({...b,Purchases:[{...b.Purchases[0],freight:100}],Orders:[o]})
assert.equal(odd.stock[1].value+odd.orders[1].cost,1900)
assert.equal(report(settled,ls,date,date).net,1580)
console.log('Passed landed value, PO receipts, balances, COD, duplicate statement, cash close, cost lock, repeat, return loss and rounding')
import {recover,trash,mergeProfiles} from './lib/v4.mjs'
const profiles={...b,Customers:[{id:1,name:'A',consent:'Opted in'},{id:2,name:'B',consent:'Opted out'}],Orders:[{...o,client:2,address:'Original'}]}
const combined=mergeProfiles(profiles,1,2,'Same buyer')
assert.equal(combined.Customers[0].consent,'Opted out')
assert.equal(combined.Orders[0].client,1)
assert.equal(combined.Orders[0].address,'Original')
const bin=trash(profiles,'Customers',1)
assert.deepEqual(recover(bin,bin.Trash[0]),profiles)
const mixed={...b,Products:[p,{...p,id:2,sku:'Y'}],Purchases:[...b.Purchases,{id:2,product:2,date,supplier:1,qty:3,cost:150}],Orders:[{...o,items:[{...line(p),returned:1},{...line(p),product:2}],back:date}]}
const stats=report(mixed,ledger(mixed),date,date)
assert.equal(stats.pstats[0].sales,0)
assert.equal(stats.pstats[1].sales,2000)
assert.equal(stats.pstats[1].net,1750)
console.log('Passed profile merge, opt-out, recipient snapshots, Trash restore and partial-return attribution')
import {retainSettlement} from './lib/v4.mjs'
const afterReturn=retainSettlement({...o,status:'Returned',back:date},x)
const returnedBook={...settled,Orders:[afterReturn]}
const after=ledger(returnedBook)
assert.deepEqual([after.orders[1].refund,after.orders[1].balance,after.accounts[0].balance,after.stock[1].qty,after.orders[1].real],[2000,50,730,6,-100])
const refund=ledger({...returnedBook,Money:[...settled.Money,{id:3,date,account:1,order:1,type:'Refund',amount:2000}]})
assert.deepEqual([refund.orders[1].refund,refund.accounts[0].balance],[0,-1270])
console.log('Passed post-settlement return, retained deposit, actual fees and refund posting')
