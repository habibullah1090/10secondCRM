import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {Miniflare} from 'miniflare'
import worker from './cloudflare.mjs'
const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'))
assert.equal('assets' in config,false)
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
 const env={KITCHEN_OWNER:owner,DB}
 const as=email=>({access:{getIdentity:async()=>({email})}})
 const call=(path,ctx,body,source=origin,bindings=env)=>worker.fetch(new Request(origin+path,{
 method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
 headers:{Origin:source,'Content-Type':'application/json','x-kitchen':'1','oai-authenticated-user-email':owner,'Cf-Access-Authenticated-User-Email':owner}
 }),bindings,ctx)
 const assets=readdirSync('dist-cloud/assets').map(file=>'/assets/'+file)
 assert.ok(assets.some(path=>path.endsWith('.js'))&&assets.some(path=>path.endsWith('.css')))
 for(const path of ['/',url,...assets]){
  for(const ctx of [{},as('other@example.com'),as(''),{access:{getIdentity:async()=>{throw Error()}}}])assert.equal((await call(path,ctx)).status,403)
  assert.equal((await call(path,as(owner),null,origin,{})).status,403)
 }
 const ok=as(owner.toUpperCase())
 for(const path of ['/',...assets]){
  const response=await call(path,ok)
  assert.equal(response.status,200)
  assert.equal(response.headers.get('Cache-Control'),'private, no-store')
  assert.equal(response.headers.get('Content-Type').split(';')[0],path==='/'?'text/html':path.endsWith('.css')?'text/css':'text/javascript')
  assert.equal(await response.text(),readFileSync(path==='/'?'dist-cloud/index.html':'dist-cloud'+path,'utf8'))
 }
 assert.equal((await call('/frontend.mjs',ok)).status,404)
 assert.equal((await call('/assets/unknown.js',ok)).status,404)
 const head=await worker.fetch(new Request(origin+'/',{method:'HEAD'}),env,ok)
 assert.equal(head.status,200)
 assert.equal(await head.text(),'')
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
