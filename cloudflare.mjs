import frontend from './dist-cloud/frontend.mjs'
import {handle} from './server/api.mjs'
const deny = () => new Response('Access required', {status:403,headers:{'Cache-Control':'no-store'}})
export default {
 async fetch(request,env,ctx) {
  const owner=env.KITCHEN_OWNER?.trim().toLowerCase()
  if (!owner || !ctx.access) return deny()
  let identity
  try { identity=await ctx.access.getIdentity() } catch { return deny() }
  if (!identity?.email || identity.email.toLowerCase()!==owner) return deny()
  const url=new URL(request.url)
  if (url.pathname==='/api/books') {
   if (url.searchParams.has('admin') || !['GET','POST'].includes(request.method)) return deny()
   if (request.method==='POST' && request.headers.get('Origin')!==url.origin) return deny()
   const headers=new Headers({'oai-authenticated-user-id':'cf-owner:'+owner,'oai-authenticated-user-email':owner})
   for(const key of ['content-type','sec-fetch-site','x-kitchen']){
    if(request.headers.has(key)) headers.set(key,request.headers.get(key))
   }
   return handle({headers,url:request.url,method:request.method,json:()=>request.json()},{DB:env.DB,KITCHEN_OWNER:owner})
  }
  if(!['GET','HEAD'].includes(request.method)||url.pathname.startsWith('/api/'))return deny()
  const asset=frontend.get(url.pathname==='/'?'/index.html':url.pathname)
  if (!asset) return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}})
  const [type,body]=asset
  const response=new Response(request.method==='HEAD'?null:body,{
   headers:{'Content-Type':type+'; charset=utf-8'}
  })
  response.headers.set('Cache-Control','private, no-store')
  response.headers.set('X-Frame-Options','DENY')
  response.headers.set('X-Content-Type-Options','nosniff')
  response.headers.set('Referrer-Policy','no-referrer')
  response.headers.set('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'")
  return response
 }
}
