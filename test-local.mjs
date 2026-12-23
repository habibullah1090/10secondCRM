import {mkdtempSync,cpSync,rmSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {day,line,ledger} from './lib/books.mjs'
import {diff} from './lib/delta.mjs'
const tmp=mkdtempSync(join(tmpdir(),'crm-test-')),base='http://127.0.0.1:8787',url=base+'/api/books?space=work'
let proc
async function start(){
 proc=spawn(process.execPath,['local.mjs'],{cwd:tmp,stdio:['ignore','pipe','inherit']})
 await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('Use a free port 8787 for this isolated test')})])
}
async function stop(){
 if(proc?.exitCode===null&&!proc.killed){proc.kill();await once(proc,'exit')}
}
const get=async(path='')=>(await fetch(url+path)).json()
const send=(revision,changes,action='Test')=>fetch(url,{method:'POST',headers:{origin:base,'Content-Type':'application/json','x-kitchen':'1'},body:JSON.stringify({op:'update',revision,changes,action})})
try{
 for(const path of ['local.mjs','drizzle','dist','lib','server'])cpSync(fileURLToPath(new URL(path,import.meta.url)),join(tmp,path),{recursive:true})
 await start()
 assert.equal((await fetch(url+'&admin=1')).status,403)
 assert.equal((await fetch(url,{method:'POST'})).status,403)
 const state=await get()
 assert.equal(state.books.Products.length,0)
 const date=day(),product={id:1,price:2000,low:1,name:'Demo',sku:'DEMO'}
 const initial=[['Products',1,product],['Suppliers',1,{id:1,name:'Demo'}],['Purchases',1,{id:1,qty:1,cost:300,supplier:1,product:1,date}]]
 assert.equal((await send(0,initial)).status,200)
 const stocked=await get()
 const order={id:1,items:[line(product)],date,status:'Pending',zone:'Outside Dhaka',customer:'Demo',courier:100,delivery:0,discount:0,extra:0,advance:500,account:1,cod:0}
 const sales=[1,2].map(id=>[['Orders',id,{...order,id}]])
 const result=await Promise.all(sales.map(c=>send(1,c)))
 assert.deepEqual(result.map(x=>x.status).sort(),[200,409])
 const win=result.findIndex(r=>r.ok)
 assert.equal((await send(1,sales[win])).status,409)
 assert.equal((await send(2,sales[1-win])).status,400)
 const after=await get()
 assert.equal(after.books.Orders.length,1)
 assert.equal(after.books.Orders[0].parcel,'SK-'+(win+1))
 assert.equal(ledger(after.books).accounts[0].balance,500)
 assert.equal(ledger(after.books).stock[1].reserved,1)
 const old=await get('&restore=1')
 assert.deepEqual(old,stocked.books)
 assert.equal((await send(2,diff(after.books,old),'Restore backup')).status,200)
 assert.equal((await send(3,diff(old,after.books),'Restore backup')).status,200)
 await stop();await start()
 assert.deepEqual((await get()).books,after.books)
 assert.equal((await get('&history=1')).length,4)
 assert.equal((await (await fetch(base+'/api/books?space=demo')).json()).books.Products.length,6)
 console.log('Passed isolated SQLite install, two concurrent writes, stale retry, overselling, one parcel/advance, local guards, history restore, restart, demo isolation')
}finally{await stop();rmSync(tmp,{recursive:true,force:true})}
