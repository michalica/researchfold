import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {syncMcp} from './research.mjs'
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
const base='accounts/'+accounts[0].id+'/'
const domains=await api(base+'workers/domains')
async function database(target){
 const name='researchfold-'+target
 const host=target==='production'?'researchfold.com':'staging.researchfold.com'
 assert(domains.some(d=>d.hostname===host&&d.service===name))
 const settings=await api(base+'workers/scripts/'+name+'/settings')
 const id=settings.bindings.find(b=>b.name==='DB'&&b.type==='d1')?.id
 assert(/^[a-f0-9-]{36}$/.test(id))
 const path=base+'d1/database/'+id
 assert.equal((await api(path)).name,name)
 const query=async(sql,params=[])=>{
  const [result]=await api(path+'/query',{sql,params})
  assert(result.success)
  return result.results
 }
 assert.deepEqual((await query('SELECT name FROM d1_migrations ORDER BY name')).map(r=>r.name),readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())
 return {id,query}
}
const stage=await database('staging'),prod=await database('production')
assert(stage.id!==prod.id)
const expected={staging:20,production:19,missing:1,agent:1,dependencies:0,newSpaces:0,reports:0,questions:0,syntheses:0,emailOwned:0}
console.log('Research summary',JSON.stringify(await syncMcp(stage.query,prod.query,mode==='copy'?expected:null)))
if(mode==='copy'){
 const after=await syncMcp(stage.query,prod.query)
 assert.equal(after.agent,0)
 console.log('Verified no missing published MCP records')
}
