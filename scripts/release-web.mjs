import './sites-env.mjs'
import assert from 'node:assert/strict'
import {appendFileSync,writeFileSync,mkdirSync,readFileSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'

const {RF_TARGET:target,CLOUDFLARE_API_TOKEN:token,GITHUB_SHA:sha}=process.env
const action=process.argv[2]
assert(token&&['staging','production'].includes(target)&&['prepare','deploy'].includes(action))
assert(/^[a-f0-9]{40}$/.test(sha))
const prod=target==='production',name='researchfold-'+target
const host=prod?'researchfold.com':'staging.researchfold.com',origin='https://'+host
async function api(path,body){
 const res=await fetch('https://api.cloudflare.com/client/v4/'+path,{
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(20000),
  ...(body?{method:'POST',body:JSON.stringify(body)}:{})
 })
 const data=await res.json()
 assert(res.ok&&data.success,'Cloudflare HTTP '+res.status+' code '+data.errors?.[0]?.code)
 return data.result
}
const accounts=await api('accounts?per_page=2')
assert.equal(accounts.length,1)
const account=accounts[0].id
assert(/^[a-f0-9]{32}$/.test(account))
const base='accounts/'+account+'/',script=base+'workers/scripts/'+name
async function inspect(){
 const domain=(await api(base+'workers/domains?hostname='+host)).find(d=>d.hostname===host)
 assert(domain?.service===name&&domain.enabled!==false&&!domain.previews_enabled)
 const sub=await api(script+'/subdomain')
 assert(!sub.enabled&&!sub.previews_enabled)
 const {bindings}=await api(script+'/settings')
 const get=k=>bindings.find(b=>b.name===k)
 assert(get('LOGIN_PEPPER')?.type==='secret_text'&&get('EMAIL'))
 assert(get('LOGIN_ORIGIN')?.text===origin&&get('LOGIN_FROM')?.text==='login@send.researchfold.com')
 const google=get('GOOGLE_CLIENT_ID')?.text
 assert(/^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(google))
 const id=get('DB')?.id
 assert(get('DB')?.type==='d1'&&/^[a-f0-9-]{36}$/.test(id))
 assert.equal((await api(base+'d1/database/'+id)).name,name)
 const service='researchfold-mcp-'+target
 const hostname=prod?'mcp.researchfold.com':'mcp-staging.researchfold.com'
 const route=(await api(base+'workers/domains?hostname='+hostname)).find(d=>d.hostname===hostname)
 assert(route?.service===service&&route.enabled!==false&&!route.previews_enabled)
 const mcp=base+'workers/scripts/'+service
 const exposure=await api(mcp+'/subdomain')
 assert(!exposure.enabled&&!exposure.previews_enabled)
 assert((await api(mcp+'/settings')).bindings.some(b=>b.name==='DB'&&b.type==='d1'&&b.id===id))
 const query=async sql=>(await api(base+'d1/database/'+id+'/query',{sql}))[0].results
 const applied=async()=>(await query('SELECT name FROM d1_migrations ORDER BY name')).map(r=>r.name)
 const migrations=readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort()
 const current=await applied()
 assert.deepEqual(current,migrations.slice(0,current.length))
 const pending=migrations.slice(current.length)
 if(pending.length){
  assert(action==='prepare'&&pending.length===1&&pending[0]==='0013_mcp_account_limits.sql')
  mkdirSync('.sites-runtime',{recursive:true})
  const file='.sites-runtime/plain-migrations.json'
  writeFileSync(file,JSON.stringify({name,compatibility_date:'2026-05-01',d1_databases:[{binding:'DB',database_name:name,database_id:id,migrations_dir:'../drizzle'}]}))
  execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','d1','migrations','apply','DB','--remote','--config',file],{stdio:'inherit',env:{...process.env,CLOUDFLARE_ACCOUNT_ID:account}})
  assert.deepEqual(await applied(),migrations)
 }
 const fields=await query('PRAGMA table_info(findings)')
 for(const key of ['aim','method','result','why','confidence','limits']){
  const col=fields.find(c=>c.name==='plain_'+key)
  assert(col&&col.type.toUpperCase()==='TEXT'&&col.notnull===1)
 }
 const usage=await query('PRAGMA table_info(mcp_usage)')
 assert.deepEqual(usage.map(c=>c.name),['account','operation','second','second_count','hour_count','day_count'])
 console.log('Verified account rate limit table on '+target)
 console.log('Verified all six Plain English columns and both Worker bindings on '+target)
 return {google,id}
}
const {google,id}=await inspect()
if(action==='prepare'){
 const key=prod?'RF_PRODUCTION_D1_ID':'RESEARCHFOLD_D1_ID'
 appendFileSync(process.env.GITHUB_ENV,'CLOUDFLARE_ACCOUNT_ID='+account+'\n'+key+'='+id+'\nRF_GOOGLE_CLIENT_ID='+google+'\n')
 console.log('Verified existing hostname, database, migrations and sign-in bindings for '+target)
}else{
 const path='dist/server/wrangler.json',config=JSON.parse(readFileSync(path,'utf8'))
 assert.equal(process.env.CLOUDFLARE_ACCOUNT_ID,account)
 assert(config.name===name&&config.keep_vars&&config.workers_dev===false&&config.preview_urls===false&&!config.route&&!config.routes?.length)
 assert(config.vars.LOGIN_ORIGIN===origin&&config.vars.GOOGLE_CLIENT_ID===google)
 const [db]=config.d1_databases
 assert(config.d1_databases.length===1&&db.database_id===id&&db.database_name===name&&db.binding==='DB')
 const agentPath=prod?'.sites-runtime/mcp-production.json':'.sites-runtime/mcp.json'
 const agent=JSON.parse(readFileSync(agentPath,'utf8'))
 assert(agent.name==='researchfold-mcp-'+target&&agent.workers_dev===false&&agent.preview_urls===false&&!agent.route&&!agent.routes?.length)
 assert.equal(agent.define?.__RF_PRODUCTION__==='true',prod)
 assert.equal(agent.d1_databases.length,1)
 assert.equal(agent.d1_databases[0].database_id,id)
 execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','deploy','--config',agentPath,'--message','Researchfold MCP '+sha],{stdio:'inherit'})
 execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','deploy','--config',path,'--message','Researchfold web '+sha],{stdio:'inherit'})
 assert.deepEqual(await inspect(),{google,id})
 for(let i=0;;i++){
  const r=await fetch(origin+'/',{redirect:'manual',signal:AbortSignal.timeout(15000)})
  if(!prod){
   assert([302,303].includes(r.status)&&new URL(r.headers.get('location')).hostname==='frosty-paper-20af.cloudflareaccess.com')
   break
  }
  const html=await r.text()
  if(r.status===200&&html.includes('Build on what')&&html.includes('others discover.')&&html.includes('Search findings and questions'))break
  if(i>=15)throw Error('Homepage did not serve the new release, status '+r.status)
  await wait(3000)
 }
 if(prod){
  const keys=['plainAim','plainMethod','plainResult','plainWhy','plainConfidence','plainLimits']
  async function checkFields(query){
   for(let i=0;i<20;i++){
    const res=await fetch(origin+'/api/relay?'+query+'&release='+sha,{redirect:'error',signal:AbortSignal.timeout(15000)})
    assert(res.ok)
    const {items}=await res.json()
    if(items.length&&items.every(item=>keys.every(key=>typeof item[key]==='string')))return items
    if(i===0)console.log('Waiting for current API version. Rows:',items.length,'fields present:',keys.filter(k=>typeof items[0]?.[k]==='string').length)
    await wait(3000)
   }
   throw Error('Plain English fields missing on '+query.split('=')[0])
  }
  const feed=await checkFields('feed=1')
  const example=feed.find(item=>item.id==='two-scans')||feed[0]
  await checkFields('branch='+encodeURIComponent(example.id))
  console.log('Verified Plain English fields on public finding API')
 }
 console.log('Verified '+target+' web release '+sha+(prod?' with new homepage':' behind Cloudflare Access'))
}
