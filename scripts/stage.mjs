import './sites-env.mjs'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const action=process.argv[2]||'check'
assert(['check','deploy'].includes(action))
const config='dist/server/wrangler.json'
const worker=JSON.parse(readFileSync(config,'utf8'))
const name='researchfold-staging'
assert.equal(worker.name,name)
assert.equal(worker.workers_dev,false)
assert.equal(worker.preview_urls,false)
assert(!worker.route&&!worker.routes?.length)
assert.equal(worker.d1_databases.length,1)
const [db]=worker.d1_databases
assert.equal(db.binding,'DB')
assert.equal(db.database_name,name)
function wrangler(...args){
 execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args],{stdio:'inherit'})
}
wrangler('deploy','--dry-run','--config',config)
if(action==='deploy'){
 const {CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:account,RESEARCHFOLD_D1_ID:id}=process.env
 assert(token&&/^[a-f0-9]{32}$/i.test(account)&&id&&/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id),'Missing staging credentials or D1 ID')
 assert.equal(db.database_id,id)
 const response=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/d1/database/'+id,
  {headers:{Authorization:'Bearer '+token},redirect:'error'})
 assert(response.ok,'Unable to verify staging D1')
 const {result}=await response.json()
 assert(result.name===name&&result.uuid===id,'Wrong database')
 const migrationConfig='.sites-runtime/staging.json'
 writeFileSync(migrationConfig,JSON.stringify({name,compatibility_date:worker.compatibility_date,
  d1_databases:[{...db,migrations_dir:'../drizzle'}]}))
 wrangler('d1','migrations','apply','DB','--remote','--config',migrationConfig)
 wrangler('deploy','--config',config)
}
