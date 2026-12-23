import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {Miniflare} from 'miniflare'
import worker from './cloudflare.mjs'
const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'))
assert.equal(config.assets.run_worker_first,true)
assert.equal(config.preview_urls,false)
assert.equal(config.d1_databases[0].binding,'DB')
const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("test")}}',d1Databases:['DB'],d1Persist:false})
try {
 const DB=await mf.getD1Database('DB')
 for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort()){
  const batch=readFileSync('drizzle/'+f,'utf8').split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean)
  await DB.batch(batch.map(s=>DB.prepare(s)))
 }
 const origin='https://crm.example.com',owner='owner@example.com',url='/api/books?space=work'
 const env={KITCHEN_OWNER:owner,DB,ASSETS:{fetch:async()=>new Response('demo frontend')}}
 const as=email=>({access:{getIdentity:async()=>({email})}})
 const call=(path,ctx,body,source=origin,bindings=env)=>worker.fetch(new Request(origin+path,{
 method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
 headers:{Origin:source,'Content-Type':'application/json','x-kitchen':'1','oai-authenticated-user-email':owner,'Cf-Access-Authenticated-User-Email':owner}
 }),bindings,ctx)
 for(const path of ['/',url,'/assets/test.js']){
  for(const ctx of [{},as('other@example.com'),as(''),{access:{getIdentity:async()=>{throw Error()}}}])assert.equal((await call(path,ctx)).status,403)
  assert.equal((await call(path,as(owner),null,origin,{})).status,403)
 }
 const ok=as(owner.toUpperCase())
 assert.equal((await call('/',ok)).status,200)
 assert.equal((await call(url+'&admin=1',ok)).status,403)
 const initial=await (await call(url,ok)).json()
 assert.equal(initial.role,'Owner')
 assert.equal(initial.books.Products.length,0)
 const update={op:'update',revision:initial.revision,changes:[['Products',1,{id:1,sku:'TEST',name:'Demo',price:200,low:1}]]}
 assert.equal((await call(url,ok,update,'https://other.example.com')).status,403)
 assert.equal((await call(url,ok,update)).status,200)
 assert.equal((await call(url,ok,update)).status,409)
 assert.equal((await (await call(url,ok)).json()).books.Products[0].sku,'TEST')
 assert.equal((await (await call('/api/books?space=demo',ok)).json()).books.Products.length,6)
 console.log('Passed local D1 migrations, simulated Access, origin checks, owner write/read, conflict and workspace isolation')
} finally {await mf.dispose()}
