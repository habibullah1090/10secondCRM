// Workers Static Assets inserts a router that drops ctx.access.
// Bundle only the application shell and compiled scripts/styles into the Worker.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { extname } from 'node:path'

const types = { '.css': 'text/css', '.js': 'text/javascript', '.html': 'text/html' }
const paths = ['index.html', ...readdirSync('dist-cloud/assets').map(name => 'assets/' + name)]
const entries = paths.map(path => {
  const type = types[extname(path)]
  if (!type) throw new Error('Unsupported frontend file: ' + path)
  return ['/' + path, [type, readFileSync('dist-cloud/' + path, 'utf8')]]
})
writeFileSync('dist-cloud/frontend.mjs', 'export default new Map(' + JSON.stringify(entries) + ')\n')
