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
 const gate=await fetch('https://staging.researchfold.com/oauth/authorize',{redirect:'manual',headers:{Accept:'text/html'}})
 assert([302,303].includes(gate.status)&&new URL(gate.headers.get('location')).hostname.endsWith('.cloudflareaccess.com'))
 const base='https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/'
 async function api(path,body){
  const res=await fetch(base+path,{headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   redirect:'error',...(body?{method:'PUT',body:JSON.stringify(body)}:{})})
  const data=await res.json()
  assert(res.ok&&data.success,path+' HTTP '+res.status+' code '+data.errors?.[0]?.code)
  return data.result
 }
 const lookup=async()=> (await api('domains?hostname='+hostname)).find(d=>d.hostname===hostname)
 const prior=await lookup()
 assert(!prior||prior.service===name)
 if(!prior)assert(!(await api('scripts')).some(s=>s.id===name),'Worker name already in use')
 bundle()
 const script='scripts/'+name
 const sub=await api(script+'/subdomain')
 assert(sub.enabled===false&&sub.previews_enabled===false)
 assert((await api(script+'/settings')).bindings.some(b=>b.name==='DB'&&b.type==='d1'&&b.id===id))
 if(!prior)await api('domains',{hostname,service:name,zone_name:'researchfold.com',enabled:true,previews_enabled:false})
 const domain=await lookup()
 assert(domain?.service===name&&domain.enabled!==false&&!domain.previews_enabled)
 console.log('Verified MCP custom domain, staging D1 binding and disabled preview URLs')
 await import('./mcp-smoke.mjs')
}
