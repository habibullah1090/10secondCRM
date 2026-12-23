import {readFileSync} from 'node:fs'
const config=JSON.parse(readFileSync(new URL('./wrangler.jsonc', import.meta.url),'utf8'))
const db=config.d1_databases?.find(item=>item.binding==='DB')
if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(db?.database_id||'') || /^00000000-0000-/.test(db.database_id)) {
 throw new Error('Set the actual 10secondcrm-db UUID in wrangler.jsonc before building for Cloudflare.')
}
if (config.assets?.run_worker_first!==true || config.preview_urls!==false)throw Error('Restore private Worker asset routing and disable preview URLs.')
