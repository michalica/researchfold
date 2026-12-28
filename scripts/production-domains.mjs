import assert from 'node:assert/strict'
import {resolve4,resolve6} from 'node:dns/promises'
import {setTimeout as wait} from 'node:timers/promises'

const zone='researchfold.com',site='https://'+zone
const targets=[['mcp.'+zone,'researchfold-mcp-production'],[zone,'researchfold-production']]
const token=process.env.CLOUDFLARE_API_TOKEN
const apply=process.argv[2]==='attach'
assert(token)
async function api(path,body,method='PUT'){
 const res=await fetch('https://api.cloudflare.com/client/v4/'+path,{
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  redirect:'error',signal:AbortSignal.timeout(25000),...(body?{method,body:JSON.stringify(body)}:{})
 })
 const data=await res.json()
 assert(res.ok&&data.success,'Cloudflare '+res.status+' code '+data.errors?.[0]?.code)
 return data.result
}
const accounts=await api('accounts?per_page=2')
assert.equal(accounts.length,1)
const base='accounts/'+accounts[0].id+'/'
const workers=(path,body)=>api(base+'workers/'+path,body)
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
  console.log('Before',hostname,type,values.join(','))
 }
 console.log('Preflight passed',service)
}
for(const [hostname,service] of targets){
 if(apply&&!await lookup(hostname)){
  const origin={hostname,zone_name:zone,enabled:true,previews_enabled:false}
  if(hostname===zone){
   try{
    await workers('domains',{...origin,service,override_existing_dns_record:true})
   }catch(e){
    if(!e.message.includes('code 100117'))throw e
    const {zone_id}=await lookup('staging.'+zone)
    assert(/^[a-f0-9]{32}$/.test(zone_id))
    const path='zones/'+zone_id+'/dns_records'
    const records=await api(path+'?type=A&name='+zone)
    const expected=['162.159.143.30','172.66.3.26']
    assert(records.length===2&&records.every(r=>r.type==='A'&&r.name===zone&&expected.includes(r.content)))
    await api(path+'/batch',{deletes:records.map(({id})=>({id}))},'POST')
    console.log('Removed the two former Sites A records')
    await workers('domains',{...origin,service})
   }
  }else await workers('domains',{...origin,service})
 }
 const d=await lookup(hostname)
 assert(d?.service===service&&d.enabled!==false&&!d.previews_enabled,'Check attachment '+hostname)
 console.log('Attached',hostname,service)
 if(hostname!==zone)await import('./mcp-smoke.mjs')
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
