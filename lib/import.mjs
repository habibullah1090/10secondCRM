import {ledger,line,day,phone,zones,stages} from './books.mjs'
export const templates={
 Products:['sku','name','price','low','variant'],
 Customers:['name','phone','address','tags','consent'],
 Orders:['external','date','customer','phone','sku','qty','price','discount','delivery','courier','cod','status','address'],
 Payouts:['order','date','amount','account','reference']
}
function parse(text){
 const records=[],row=[]
 let cell='',quoted=false
 for(let i=0;i<text.length;i++){
 const c=text[i]
 if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
 else if(!quoted&&[',','\n','\r'].includes(c)){
 row.push(cell.trim());cell=''
 if(c!==','){if(row.some(Boolean))records.push([...row]);row.length=0}
 }else cell+=c
 }
 if(quoted)throw Error('Unclosed quoted field')
 row.push(cell.trim());if(row.some(Boolean))records.push(row)
 return records
}
export function previewCSV(book,kind,text){
 const [head,...rows]=parse(text.replace(/^\uFEFF/,''))
 if(!rows.length||head.join(',')!==templates[kind].join(','))throw Error('Use the exact template columns and at least one data row.')
 if(rows.length>500)throw Error('Import up to 500 rows at once.')
 const key=kind==='Payouts'?'Money':kind
 let books=book,id=Math.max(0,...book[key].map(x=>x.id))
 const good=[],bad=[]
 for(const [i,values] of rows.entries()){
 const x=Object.fromEntries(head.map((k,j)=>[k,values[j]||'']))
 try{
 if(values.length!==head.length)throw Error('Column count mismatch')
 const needFields=(...keys)=>{for(const k of keys)if(!x[k])throw Error('Missing '+k)}
 let item
 if(kind==='Products'){
 needFields('sku','name','price');item={...x,price:+x.price,low:+x.low}
 }else if(kind==='Customers'){
 needFields('name','phone');if(!/^01[3-9]\d{8}$/.test(phone(x.phone)))throw Error('Invalid Bangladesh mobile')
 if(!['Unknown','Opted in','Opted out',''].includes(x.consent))throw Error('Invalid consent')
 item={...x,consent:x.consent||'Unknown',risk:'Standard'}
 }else if(kind==='Orders'){
 needFields('external','date','customer','sku','qty','price','status')
 const p=book.Products.find(p=>p.sku.toLowerCase()===x.sku.toLowerCase())
 if(!p)throw Error('Unknown SKU')
 if(!stages.includes(x.status))throw Error('Invalid order status')
 item={external:x.external,date:x.date,customer:x.customer,phone:x.phone,address:x.address,items:[{...line(p),qty:+x.qty,price:+x.price}],status:x.status,zone:zones[0],delivery:+x.delivery,courier:+x.courier,cod:+x.cod,discount:+x.discount,advance:0,extra:0,basis:'Full COD',back:x.date,source:'Other',account:1}
 }else{
 needFields('order','date','account','reference','amount')
 const account=book.Accounts.find(a=>a.name===x.account)
 if(!account)throw Error('Unknown account')
 if(books.Money.some(t=>!t.reversed&&t.type==='Payout'&&t.order===+x.order&&(t.reference||t.note)?.trim().toLowerCase()===x.reference.trim().toLowerCase()))throw Error('Duplicate allocation')
 item={type:'Payout',date:x.date,amount:+x.amount,account:account.id,order:+x.order,reference:x.reference,note:x.reference}
 }
 const next={...books,[key]:[...books[key],{...item,id:id+1}]}
 ledger(next);books=next;id++;good.push(x)
 }catch(e){bad.push({...x,row:i+2,reason:e.message})}
 }
 return {books,good,bad}
}
