import assert from 'node:assert/strict'
import worker from '../worker/www.mjs'
const hostname='www.researchfold.com',zone='researchfold.com',service='researchfold-www'
const probe='/research?source=www&check=1'
for(const path of ['/',probe,'//example.org/foo']){
 const r=worker.fetch(new Request('http://'+hostname+path))
 assert.equal(r.status,301)
 assert.equal(r.headers.get('location'),'https://'+zone+path)
}
assert.equal(worker.fetch(new Request('https://'+hostname,{method:'POST'})).status,405)
if(process.argv.includes('--test'))process.exit(0)
const options=()=>({redirect:'manual',signal:AbortSignal.timeout(20000)})
const token=process.env.CLOUDFLARE_API_TOKEN
async function api(path,method='GET',body){
 const headers={Authorization:'Bearer '+token}
 if(body&&!(body instanceof FormData)){
  headers['content-type']='application/json'
  body=JSON.stringify(body)
 }
 const r=await fetch('https://api.cloudflare.com/client/v4/'+path,{...options(),headers,method,body})
 const data=await r.json()
 assert(r.ok&&data.success,'Cloudflare HTTP '+r.status+' code '+data.errors?.[0]?.code+' '+data.errors?.[0]?.message)
 return data.result
}
const accounts=await api('accounts?per_page=2')
assert.equal(accounts.length,1)
const base='accounts/'+accounts[0].id+'/workers/'
const lookup=async()=> (await api(base+'domains?hostname='+hostname)).find(d=>d.hostname===hostname)
const apex=await fetch('https://'+zone+'/',options())
assert(apex.status<500&&new URL(apex.headers.get('location')||'/',apex.url).hostname!==hostname)
if(process.env.INSTALL==='true'&&!await lookup()){
 const resource=base+'scripts/'+service
 const sub=await api(resource+'/subdomain')
 assert(!sub.enabled&&!sub.previews_enabled)
 const origins=[{hostname,zone_name:zone,enabled:true,previews_enabled:false}]
 const changes=await api(resource+'/domains/changeset?replace_state=true','POST',origins)
 assert(!changes.updated.some(item=>item.modified)&&!changes.removed?.length)
 assert(changes.conflicting.every(item=>item.hostname===hostname))
 assert((changes.added||[]).every(item=>item.hostname===hostname))
 console.log('WWW changes checked',changes.conflicting.length)
 await api(resource+'/domains/records','PUT',{
  origins,override_scope:false,override_existing_origin:false,override_existing_dns_record:true
 })
 await new Promise(resolve=>setTimeout(resolve,3000))
 console.log('Attached www hostname')
}
assert.equal((await lookup())?.service,service)
for(const scheme of ['https','http']){
 for(let attempt=0;attempt<8;attempt++){
  const r=await fetch(scheme+'://'+hostname+probe,options())
  if(r.status===301&&r.headers.get('location')==='https://'+zone+probe){
   console.log('Redirect verified',scheme,r.status)
   break
  }
  if(attempt===7)throw Error('Redirect missing for '+scheme+' status '+r.status)
  await new Promise(resolve=>setTimeout(resolve,3000))
 }
}
