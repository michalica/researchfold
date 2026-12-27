import assert from 'node:assert/strict'
const hostname='www.researchfold.com',zone='researchfold.com'
const options=()=>({redirect:'manual',signal:AbortSignal.timeout(15000)})
for(const h of [zone,hostname]){
 try{
  const r=await fetch('https://'+h+'/',options())
  console.log('Site',h,r.status,r.headers.get('server'),new URL(r.headers.get('location')||'/',r.url).hostname)
 }catch(e){console.log('Site',h,e.cause?.code||'unreachable')}
}
const token=process.env.CLOUDFLARE_API_TOKEN
async function api(path){
 const r=await fetch('https://api.cloudflare.com/client/v4/'+path,{...options(),headers:{Authorization:'Bearer '+token}})
 const data=await r.json()
 assert(r.ok&&data.success,'Cloudflare HTTP '+r.status+' code '+data.errors?.[0]?.code)
 return data.result
}
const accounts=await api('accounts?per_page=2')
assert.equal(accounts.length,1)
const base='accounts/'+accounts[0].id+'/workers/'
const domains=await api(base+'domains?hostname='+hostname)
console.log('Custom hostname already bound',domains.some(d=>d.hostname===hostname))
const settings=(await api(base+'scripts/researchfold-staging/settings')).bindings
for(const key of ['GOOGLE_CLIENT_ID','LOGIN_PEPPER','EMAIL'])console.log('Configured',key,settings.some(b=>b.name===key))
try{
 const zones=await api('zones?name='+zone)
 console.log('Zone readable',zones.length===1)
 if(zones.length===1){
  const records=await api('zones/'+zones[0].id+'/dns_records?name='+hostname)
  for(const record of records)console.log('WWW record',record.type,record.proxied,record.content)
 }
}catch{console.log('Zone data unavailable')}
