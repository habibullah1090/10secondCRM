import {empty,ledger,day,demo} from './lib/books.mjs'
import assert from 'node:assert/strict'
const b=empty()
b.Products.push({name:'Test',id:1,sku:'A',price:200,low:1})
b.Suppliers=[{name:'A',id:1},{name:'B',id:2}]
for(let i=1;i<=2;i++)b.Purchases.push({id:i,date:day(4-i),product:1,supplier:i,qty:2,cost:i===1?100:120})
const run=()=>ledger(b)
assert.equal(run().stock[1].value,440)
let x={id:1,product:1,date:day(1),customer:'Test',qty:3,price:200,delivery:50,courier:70,cod:1,discount:0,extra:30,status:'Pending'}
b.Orders.push(x)
assert.equal(run().orders[1].real,0)
x.status='Delivered'
assert.equal(run().orders[1].real,253.5)
x.discount=50
const r=run()
assert.deepEqual([r.stock[1].qty,r.stock[1].value,r.orders[1].cost,r.orders[1].total,r.orders[1].fee,r.orders[1].real],[1,120,320,600,6,204])
x.qty=5;assert.throws(run,/Only/)
x.qty=3;x.discount=605;assert.throws(run,/Discount/)
x.discount=50;x.status='Returned';x.back=day()
const t=run()
assert.deepEqual([t.stock[1].qty,t.stock[1].value,t.lots[1].left,t.lots[2].left,t.orders[1].real],[4,440,2,2,-100])
ledger(demo())
console.log('Passed purchases, FIFO, pending, delivered, discounts, fees, stock limits, full return, demo')
b.Orders.push({...x,id:2,date:day(),status:'Delivered',qty:4,discount:0})
assert.equal(run().stock[1].qty,0)
assert.equal(run().orders[2].cost,440)
import {upgrade,line} from './lib/books.mjs'
import {report,parseText} from './lib/report.mjs'
const v=upgrade(b)
v.Orders.pop()
const o=v.Orders[0]
o.status='Pending';o.extra=0;o.basis='Net COD';o.advance=30
assert.equal(ledger(v).stock[1].reserved,3)
assert.equal(ledger(v).stock[1].onHand,4)
o.status='Delivered'
o.items.push({...line(v.Products[0]),off:20})
assert.equal(ledger(v).orders[1].fee,6.8)
v.Campaigns.push({id:1,name:'Ad',date:day(2)})
o.campaign=1
v.Spend.push({id:1,campaign:1,amount:80,account:1,date:day(1)})
v.Money.push({id:1,type:'Expense',amount:10,account:1,date:day(1)})
const q=report(v,ledger(v),day(2),day())
assert.equal(q.net,173.2)
assert.equal(q.campaigns[0].roas,9.75)
o.items[0].returned=2
assert.equal(ledger(v).stock[1].qty,2)
o.items[0].damaged=1
assert.equal(ledger(v).stock[1].qty,1)
v.Money.push({id:2,type:'Payout',amount:100,account:2,date:day(),order:1})
assert.equal(ledger(v).accounts[1].balance,100)
v.Money[1].reversed=1
assert.equal(ledger(v).accounts[1].balance,0)
assert.equal(parseText('নাম: Demo\n০১৭১২৩৪৫৬৭৮',[]).changes.customer,'Demo')
console.log('Passed multi-line sale, partial damage, fees, ads, expense, settlement and reversal')
import {previewCSV,templates} from './lib/import.mjs'
const imp=previewCSV(v,'Products',templates.Products.join(',')+'\nB,"Item, red",220,2,Red\nB,Duplicate,100,1,Blue')
assert.equal(imp.good.length,1)
assert.equal(imp.bad.length,1)
assert.equal(imp.books.Products.at(-1).name,'Item, red')
const settle=previewCSV(v,'Payouts',templates.Payouts.join(',')+'\n1,'+day()+',100,Cash,Statement1\n1,'+day()+',100,Cash,Statement1')
assert.equal(settle.good.length,1)
assert.equal(settle.bad.length,1)
console.log('Passed CSV import, quoted values, duplicate SKU and payout matching')
