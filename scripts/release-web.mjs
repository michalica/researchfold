import './sites-env.mjs'
import assert from 'node:assert/strict'
import {appendFileSync,readFileSync,readdirSync} from 'node:fs'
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
 const [q]=await api(base+'d1/database/'+id+'/query',{sql:'SELECT name FROM d1_migrations ORDER BY name'})
 assert.deepEqual(q.results.map(r=>r.name),readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())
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
 console.log('Verified '+target+' web release '+sha+(prod?' with new homepage':' behind Cloudflare Access'))
}
