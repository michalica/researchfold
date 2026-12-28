import assert from 'node:assert/strict'
import {appendFileSync,readdirSync} from 'node:fs'
import {promote} from './research.mjs'
const token=process.env.CLOUDFLARE_API_TOKEN
const mode=process.argv[2]
assert(token&&['inspect','copy'].includes(mode))
async function api(path,body){
 const res=await fetch('https://api.cloudflare.com/client/v4/'+path,{
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(30000),
  ...(body?{method:'POST',body:JSON.stringify(body)}:{})
 })
 const data=await res.json().catch(()=>null)
 assert(res.ok&&data?.success,'Cloudflare '+res.status+' code '+Number(data?.errors?.[0]?.code))
 return data.result
}
const accounts=await api('accounts?per_page=2')
assert.equal(accounts.length,1)
const account=accounts[0].id
assert(/^[a-f0-9]{32}$/.test(account))
const get=(path,body)=>api('accounts/'+account+'/'+path,body)
const domains=await get('workers/domains')
assert(domains.some(d=>d.hostname==='staging.researchfold.com'&&d.service==='researchfold-staging'))
const migrations=readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort()
async function database(name){
 const matches=(await get('d1/database?name='+name)).filter(d=>d.name===name)
 assert(matches.length===1)
 const id=matches[0].uuid
 assert(/^[a-f0-9-]{36}$/.test(id))
 const query=async(sql,params=[])=>{
  const [result]=await get('d1/database/'+id+'/query',{sql,params})
  assert(result.success)
  return result.results
 }
 assert.deepEqual((await query('SELECT name FROM d1_migrations ORDER BY name')).map(r=>r.name),migrations)
 return {query,id}
}
const stage=await database('researchfold-staging'),prod=await database('researchfold-production')
assert(stage.id!==prod.id)
for(const service of ['researchfold-staging','researchfold-production','researchfold-mcp-production']){
 const base='workers/scripts/'+service
 const {bindings}=await get(base+'/settings')
 const staging=service==='researchfold-staging'
 assert(bindings.some(b=>b.name==='DB'&&b.type==='d1'&&b.id===(staging?stage.id:prod.id)))
 if(staging)continue
 const sub=await get(base+'/subdomain')
 assert(sub.enabled===false&&sub.previews_enabled===false&&!domains.some(d=>d.service===service))
 if(service==='researchfold-production'){
  assert(bindings.some(b=>b.name==='LOGIN_PEPPER'&&b.type==='secret_text')&&bindings.some(b=>b.name==='EMAIL'))
  const google=bindings.find(b=>b.name==='GOOGLE_CLIENT_ID')?.text
  assert(!google||google===process.env.RF_GOOGLE_CLIENT_ID,'Preserve configured Google client')
 }
}
console.log('Verified private Workers and distinct databases with '+migrations.length+' migrations')
if(mode==='inspect'){
 appendFileSync(process.env.GITHUB_ENV,'CLOUDFLARE_ACCOUNT_ID='+account+'\nRF_PRODUCTION_D1_ID='+prod.id+'\n')
}else{
 assert(process.env.CLOUDFLARE_ACCOUNT_ID===account&&process.env.RF_PRODUCTION_D1_ID===prod.id)
 for(const table of ['reports','drafts','login_requests','login_sessions','login_links','mcp_oauth']){
  assert((await prod.query('SELECT count(*) AS n FROM '+table))[0].n===0,'Production already in use')
 }
 console.log('Staging moderation reports excluded:',(await stage.query('SELECT count(*) AS n FROM reports'))[0].n)
 console.log('Verified copy',JSON.stringify(await promote(stage.query,prod.query)))
}
