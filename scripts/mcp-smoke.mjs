import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const production=process.env.RF_TARGET==='production'
const site=production?'https://researchfold.com':'https://staging.researchfold.com'
const issuer=production?'https://mcp.researchfold.com':'https://mcp-staging.researchfold.com',resource=issuer+'/mcp'
const get=(path,init={})=>fetch(issuer+path,{redirect:'manual',signal:AbortSignal.timeout(8000),...init})
for(let attempt=0;;attempt++){
 try{
  const res=await get('/.well-known/oauth-authorization-server')
  assert.equal(res.status,200)
  const meta=await res.json()
  assert.equal(meta.issuer,issuer)
  assert.equal(meta.authorization_endpoint,site+'/oauth/authorize')
  assert.equal(meta.token_endpoint,issuer+'/oauth/token')
  assert.equal(meta.registration_endpoint,issuer+'/oauth/register')
  assert(meta.code_challenge_methods_supported.includes('S256'))
  const info=await (await get('/.well-known/oauth-protected-resource/mcp')).json()
  assert.equal(info.resource,resource)
  assert.deepEqual(info.authorization_servers,[issuer])
  console.log('HTTPS, protected resource and OAuth discovery passed')
  break
 }catch(e){
  if(attempt>=30)throw e
  await wait(5000)
 }
}
for(const method of ['initialize','tools/list','tools/call']){
 const res=await get('/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream'},
  body:JSON.stringify({jsonrpc:'2.0',id:1,method,params:{name:'list_questions',arguments:{}}})})
 assert.equal(res.status,401)
 assert.match(res.headers.get('www-authenticate'),/resource_metadata/)
}
for(const path of ['/api/relay','/oauth/authorize','/connections'])assert.equal((await get(path)).status,404)
console.log('Anonymous requests challenged and website routes isolated')
