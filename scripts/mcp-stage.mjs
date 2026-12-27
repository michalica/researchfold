import './sites-env.mjs'
import {execFileSync} from 'node:child_process'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const action=process.argv[2]||'check'
assert(['check','deploy'].includes(action))
const {CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:account,RESEARCHFOLD_D1_ID:id}=process.env
const name='researchfold-mcp-staging',hostname='mcp-staging.researchfold.com'
const config='.sites-runtime/mcp.json'
mkdirSync('.sites-runtime',{recursive:true})
const settings={name,main:'../mcp/index.mjs',compatibility_date:'2026-05-01',compatibility_flags:['nodejs_compat'],
 workers_dev:false,preview_urls:false,d1_databases:[{binding:'DB',database_name:'researchfold-staging',database_id:id||'00000000-0000-0000-0000-000000000000'}],
 ratelimits:[{name:'REGISTRATIONS',namespace_id:'71823',simple:{limit:10,period:60}}]}
function bundle(...flags){
 writeFileSync(config,JSON.stringify(settings))
 execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','deploy','--config',config,...flags],{stdio:'inherit'})
}
bundle('--dry-run')
if(action==='deploy'){
 assert(token&&/^[a-f0-9]{32}$/i.test(account)&&id&&/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))
 const response=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/d1/database/'+id,
  {headers:{Authorization:'Bearer '+token},redirect:'error'})
 assert(response.ok)
 const {result}=await response.json()
 assert(result.name==='researchfold-staging'&&result.uuid===id)
 const gate=await fetch('https://staging.researchfold.com/oauth/authorize',{redirect:'manual'})
 assert([302,303].includes(gate.status)&&new URL(gate.headers.get('location')).hostname.endsWith('.cloudflareaccess.com'))
 settings.routes=[{pattern:hostname,custom_domain:true}]
 bundle()
}
