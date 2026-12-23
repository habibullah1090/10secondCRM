import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {handle} from './server/api.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const host='127.0.0.1:8787', origin='http://'+host
mkdirSync('data',{recursive:true})
const raw=new DatabaseSync('data/kitchen.sqlite')
raw.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS applied(name TEXT PRIMARY KEY)')
for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort()){
 if(raw.prepare('SELECT 1 FROM applied WHERE name=?').get(f))continue
 raw.exec('BEGIN IMMEDIATE')
 try{raw.exec(readFileSync('drizzle/'+f,'utf8'));raw.prepare('INSERT INTO applied VALUES (?)').run(f);raw.exec('COMMIT')}
 catch(e){raw.exec('ROLLBACK');throw e}
}
const DB={prepare(query){
 const s=raw.prepare(query)
 let a=[]
 return {bind(...args){a=args;return this},first(){return s.get(...a)},all(){return {results:s.all(...a)}},run(){return {meta:s.run(...a)}}}
},async batch(stmts){
 raw.exec('BEGIN')
 try{const result=stmts.map(s=>s.all());raw.exec('COMMIT');return result}
 catch(e){raw.exec('ROLLBACK');throw e}
}}
const files=new Map([['/','index.html'],['/index.html','index.html'],...readdirSync('dist/assets').map(n=>['/assets/'+n,'assets/'+n])])
const server=createServer(async(req,res)=>{
 const end=(code,body='',type='text/plain')=>{res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'"});res.end(body)}
 try{
 if(req.headers.host!==host||!['GET','POST'].includes(req.method)||req.url.startsWith('//'))return end(403)
 const url=new URL(req.url,origin)
 if(url.origin!==origin||req.headers.origin&&req.headers.origin!==origin)return end(403)
 if(url.pathname==='/api/books'){
 if(url.searchParams.has('admin')||req.headers['sec-fetch-site']==='cross-site')return end(403)
 const headers=new Headers({'oai-authenticated-user-id':'local-owner','oai-authenticated-user-email':'owner@localhost'})
 let body
 if(req.method==='POST'){
 if(req.headers.origin!==origin||req.headers['x-kitchen']!=='1'||!req.headers['content-type']?.includes('application/json'))return end(403)
 const parts=[]
 for await(const chunk of req)parts.push(chunk)
 body=Buffer.concat(parts)
 headers.set('Content-Type','application/json')
 headers.set('x-kitchen','1')
 }
 const r=await handle(new Request(url,{method:req.method,headers,body}),{DB,KITCHEN_OWNER:'owner@localhost'})
 return end(r.status,await r.text(),'application/json')
 }
 const path=files.get(url.pathname)
 if(!path||req.method!=='GET')return end(404)
 end(200,readFileSync('dist/'+path),path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'text/javascript')
 }catch(e){console.error(e.message);end(500,'Local database error')}
})
server.on('error',err=>{console.error(err.code==='EADDRINUSE'?'Port 8787 is busy. Close the other server first.':err.message);process.exitCode=1})
server.listen(8787,'127.0.0.1',()=>{
 console.log('10Sec Kitchen - V4 LOCAL OWNER MODE\nOpen '+origin+'\nKeep this window open. Press Ctrl+C to stop.')
 if(process.platform==='win32'&&process.argv.includes('--open'))spawn('explorer.exe',[origin],{stdio:'ignore'}).on('error',()=>console.log('Open the URL manually.'))
})
