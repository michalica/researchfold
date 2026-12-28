import assert from 'node:assert/strict'
import {resolve4,resolve6} from 'node:dns/promises'
import {setTimeout as wait} from 'node:timers/promises'

const zone='researchfold.com',site='https://'+zone
const targets=[['mcp.'+zone,'researchfold-mcp-production'],[zone,'researchfold-production']]
const token=process.env.CLOUDFLARE_API_TOKEN
assert(token)
async function api(path){
 const res=await fetch('https://api.cloudflare.com/client/v4/'+path,{
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  redirect:'error',signal:AbortSignal.timeout(25000)
 })
 const data=await res.json()
 assert(res.ok&&data.success,'Cloudflare '+res.status+' code '+data.errors?.[0]?.code)
 return data.result
}
const accounts=await api('accounts?per_page=2')
assert.equal(accounts.length,1)
const base='accounts/'+accounts[0].id+'/'
const workers=path=>api(base+'workers/'+path)
const lookup=async host=>(await workers('domains?hostname='+host)).find(d=>d.hostname===host)
assert.equal((await lookup('staging.'+zone))?.service,'researchfold-staging')
const db=(await api(base+'d1/database?name=researchfold-production')).filter(d=>d.name==='researchfold-production')
assert.equal(db.length,1)
for(const [hostname,service] of targets){
 const prior=await lookup(hostname)
 assert(!prior||prior.service===service,'Unexpected Worker on '+hostname)
 const sub=await workers('scripts/'+service+'/subdomain')
 assert(!sub.enabled&&!sub.previews_enabled)
 const {bindings}=await workers('scripts/'+service+'/settings')
 assert(bindings.some(b=>b.name==='DB'&&b.type==='d1'&&b.id===db[0].uuid))
 if(hostname===zone){
  assert(bindings.some(b=>b.name==='LOGIN_ORIGIN'&&b.text===site))
  assert(bindings.some(b=>b.name==='GOOGLE_CLIENT_ID'&&b.text==='948393378644-fmbftetuo3p89k911h2lvo6dgs3oiv92.apps.googleusercontent.com'))
  assert(bindings.some(b=>b.name==='LOGIN_PEPPER'&&b.type==='secret_text'))
 }
 for(const [type,resolve] of [['A',resolve4],['AAAA',resolve6]]){
  const values=await resolve(hostname).catch(e=>{if(['ENODATA','ENOTFOUND'].includes(e.code))return [];throw e})
  console.log('DNS',hostname,type,values.join(','))
 }
 console.log('Preflight passed',service)
}
for(const [hostname,service] of targets){
 const d=await lookup(hostname)
 assert(d?.service===service&&d.enabled!==false&&!d.previews_enabled,'Check attachment '+hostname)
 console.log('Attached',hostname,service)
}
for(let i=0;;i++){
 try{
  const res=await fetch(site+'/',{redirect:'manual',signal:AbortSignal.timeout(10000)})
  assert.equal(res.status,200)
  assert.equal(res.headers.get('cross-origin-opener-policy'),'same-origin-allow-popups')
  assert(/researchfold/i.test(await res.text()))
  console.log('Production website HTTPS passed')
  break
 }catch(e){
  if(i===24)throw e
  if(i%5===0)console.log('Waiting for HTTPS',e.cause?.code||e.code,e.actual)
  await wait(5000)
 }
}

const response=await fetch(site+'/api/relay?feed=1',{redirect:'error',signal:AbortSignal.timeout(15000)})
assert.equal(response.status,200)
const feed=await response.json()
assert(feed.member===false&&feed.admin===false&&feed.flags.length===0)
assert(feed.spaces.length&&Array.isArray(feed.items))
console.log('Anonymous feed verified, active spaces:',feed.spaces.length,'feed items:',feed.items.length)
