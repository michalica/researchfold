import './sites-env.mjs'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'

// This command never attaches a route, changes DNS or imports user data.
const action=process.argv[2]||'check'
assert(['check','bootstrap','refresh','google'].includes(action))
const bootstrap=action==='bootstrap'
const name='researchfold-production',mcp='researchfold-mcp-production'
const account=process.env.CLOUDFLARE_ACCOUNT_ID
const token=process.env.CLOUDFLARE_API_TOKEN
const runtime='.sites-runtime'
mkdirSync(runtime,{recursive:true})
const wrangler=(...args)=>execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args],{stdio:'inherit'})
async function api(path,body){
 const res=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/'+path,{
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(30000),
  ...(body?{method:path.endsWith('/secrets')?'PUT':'POST',body:JSON.stringify(body)}:{})
 })
 const data=await res.json()
 assert(res.ok&&data.success,path+' HTTP '+res.status+' code '+data.errors?.[0]?.code)
 return data.result
}
const config='dist/server/wrangler.json'
const web=JSON.parse(readFileSync(config,'utf8'))
assert.equal(web.name,name)
assert.equal(web.vars.LOGIN_ORIGIN,'https://researchfold.com')
assert.equal(web.d1_databases.length,1)
const [db]=web.d1_databases
assert.equal(db.database_name,name)
assert.equal(db.binding,'DB')
assert(!web.vars.GOOGLE_CLIENT_ID||/^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(web.vars.GOOGLE_CLIENT_ID))
const googleOnly=action==='google'
const client=web.vars.GOOGLE_CLIENT_ID
if(client)assert(!client.startsWith('747567815415-'),'Use a dedicated Google Cloud production project')
if(googleOnly)assert(client&&client===process.env.RF_GOOGLE_CLIENT_ID,'Missing production Google client')
const workerConfig=join(runtime,'mcp-production.json')
const agent={name:mcp,main:'../mcp/index.mjs',compatibility_date:'2026-05-01',compatibility_flags:['nodejs_compat'],
 workers_dev:false,preview_urls:false,minify:true,define:{__RF_PRODUCTION__:'true'},d1_databases:[{...db,migrations_dir:'../drizzle'}],
 ratelimits:[{name:'REGISTRATIONS',namespace_id:'71824',simple:{limit:10,period:60}}]}
for(const target of [web,agent]){
 assert(target.workers_dev===false&&target.preview_urls===false&&!target.route&&!target.routes?.length)
}
function checkBundle(path){
 let found=false
 for(const file of readdirSync(path,{recursive:true}).filter(f=>f.endsWith('.js')||f.endsWith('.mjs'))){
  const source=readFileSync(join(path,file),'utf8')
  assert(!source.includes('staging.researchfold.com'),'Staging endpoint in production bundle')
  if(source.includes('https://mcp.researchfold.com'))found=true
 }
 assert(found,'Missing production MCP origin')
}
checkBundle('dist/server')
checkBundle('dist/client')
writeFileSync(workerConfig,JSON.stringify(agent))
wrangler('deploy','--dry-run','--config',config)
wrangler('deploy','--dry-run','--config',workerConfig,'--outdir','../.sites-runtime/production-mcp-bundle')
checkBundle(join(runtime,'production-mcp-bundle'))
console.log('Production builds verified with isolated origins and no routes')
if(action!=='check'){
 const id=process.env.RF_PRODUCTION_D1_ID
 assert(token&&/^[a-f0-9]{32}$/.test(account)&&id&&/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))
 assert.equal(db.database_id,id)
 const info=await api('d1/database/'+id)
 assert(info.name===name&&info.uuid===id)
 const query=async sql=>(await api('d1/database/'+id+'/query',{sql}))[0].results
 if(bootstrap){
 const scripts=await api('workers/scripts')
 assert(!scripts.some(s=>[name,mcp].includes(s.id)),'Refusing to overwrite an existing Worker')
 const existing=await query("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'")
 assert.equal(existing.length,0,'Production database already has tables')
 wrangler('d1','migrations','apply','DB','--remote','--config',workerConfig)
 }else{
  assert(web.keep_vars)
  for(const service of [name,mcp]){
   const base='workers/scripts/'+service
   const sub=await api(base+'/subdomain')
   assert(sub.enabled===false&&sub.previews_enabled===false)
   assert(!(await api('workers/domains?service='+service)).some(d=>d.service===service))
   const {bindings}=await api(base+'/settings')
   assert(bindings.some(b=>b.name==='DB'&&b.type==='d1'&&b.id===id))
   if(service===name){
    assert(bindings.some(b=>b.name==='LOGIN_PEPPER'&&b.type==='secret_text'))
    const google=bindings.find(b=>b.name==='GOOGLE_CLIENT_ID')?.text
    assert(!google||google===web.vars.GOOGLE_CLIENT_ID)
   }
  }
 }
 const rows=await query('SELECT name FROM d1_migrations ORDER BY name')
 assert.deepEqual(rows.map(row=>row.name),readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())
 console.log('Verified '+rows.length+' production migrations')
 for(const [service,path] of [[name,config],[mcp,workerConfig]]){
  if(googleOnly&&service!==name)continue
  wrangler('deploy','--config',path)
  const base='workers/scripts/'+service
  const sub=await api(base+'/subdomain')
  assert(sub.enabled===false&&sub.previews_enabled===false)
  if(bootstrap&&service===name)await api(base+'/secrets',{name:'LOGIN_PEPPER',type:'secret_text',text:randomBytes(32).toString('hex')})
  const {bindings}=await api(base+'/settings')
  assert(bindings.some(b=>b.type==='d1'&&b.name==='DB'&&b.id===id))
  if(service===name&&client)assert(bindings.some(b=>b.name==='GOOGLE_CLIENT_ID'&&b.text===client),'Google client binding mismatch')
  if(service===name)assert(bindings.some(b=>b.name==='LOGIN_PEPPER')&&bindings.some(b=>b.name==='EMAIL'))
  const domains=await api('workers/domains?service='+service)
  assert(!domains.some(d=>d.service===service))
  console.log(service+' verified without public hostnames or previews')
 }
 if(bootstrap)assert.equal((await query('SELECT count(*) AS total FROM findings'))[0].total,0)
 console.log('Google login configured: '+Boolean(web.vars.GOOGLE_CLIENT_ID))
}
