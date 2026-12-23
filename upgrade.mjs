import { DatabaseSync,backup } from 'node:sqlite'
import { existsSync,mkdirSync,renameSync,rmSync } from 'node:fs'
import { join,resolve,dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { upgrade,ledger,empty } from './lib/books.mjs'
import { kinds } from './lib/delta.mjs'
import { createInterface } from 'node:readline/promises'
const root=dirname(fileURLToPath(import.meta.url))
const target=join(root,'data','kitchen.sqlite')
async function copy(){
 if(existsSync(target))throw Error('V4 already has a database. Use a fresh extraction to avoid overwriting it.')
 let path=process.argv[2]
 if(!path){
  const ui=createInterface({input:process.stdin,output:process.stdout})
  try{path=await ui.question('Close V3. Drag its kitchen.sqlite file or V3 folder here, then press Enter: ')}finally{ui.close()}
 }
 if(!path?.trim())throw Error('No source selected')
 const input=resolve(path.trim().replace(/^"|"$/g,''))
 const source=[join(input,'data','kitchen.sqlite'),join(input,'kitchen.sqlite'),input].find(x=>existsSync(x))
 if(!source)throw Error('Source not found')
 const db=new DatabaseSync(source,{readOnly:true})
 const tmp=target+'.'+Date.now()
 try{
 if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Source failed integrity check')
 for(const space of ['demo','work']){
 const rows=db.prepare('SELECT kind,data FROM records WHERE space=? ORDER BY entity').all(space)
 if(rows.length){
 const b=Object.fromEntries(kinds.map(k=>[k,[]]))
 for(const r of rows)b[r.kind].push(JSON.parse(r.data))
 ledger(b)
 console.log(space, b.Products.length,'products,',b.Orders.length,'orders')
 }else{
 const old=db.prepare('SELECT body FROM books WHERE space=?').get(space)
 if(old)ledger(upgrade(JSON.parse(old.body)))
 }
 }
 mkdirSync(dirname(target),{recursive:true})
 await backup(db,tmp)
 const check=new DatabaseSync(tmp,{readOnly:true})
 try{if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Copy failed integrity check')}finally{check.close()}
 if(existsSync(target))throw Error('V4 already started. Use a fresh folder.')
 renameSync(tmp,target)
 console.log('Copy verified. V3 was opened read-only. Run Start-CRM.cmd now.')
 }finally{db.close();rmSync(tmp,{force:true})}
}
copy().catch(e=>{console.error('Copy stopped:',e.message);process.exitCode=1})
