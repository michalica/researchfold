import {loginReturn} from '../lib/login-return.mjs'
import {DatabaseSync} from "node:sqlite";
import {strict as assert} from "node:assert";
import {mkdirSync,readdirSync,readFileSync} from "node:fs";
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {storage} from '../mcp/storage.mjs'
const production=process.argv.includes('--production')
const site=production?'https://researchfold.com':'https://staging.researchfold.com'
const issuer=production?'https://mcp.researchfold.com':'https://mcp-staging.researchfold.com'
const resource=issuer+'/mcp'
const live=process.argv.includes('--workerd')
const outfile='.sites-runtime/oauth-test.mjs'
mkdirSync('.sites-runtime',{recursive:true})
await build({define:{__RF_PRODUCTION__:JSON.stringify(production)},stdin:{contents:`
 import server from './mcp/index.mjs'
 import {consent} from './mcp/consent.mjs'
 export default {fetch(req,env,ctx){
  return new URL(req.url).origin==='${site}'?consent(req,env.DB):server.fetch(req,env,ctx)
 }}`,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',outfile,
 external:live?['cloudflare:workers']:[],plugins:live?[]:[{name:'workers',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'workers',namespace:'stub'}))
 b.onLoad({filter:/.*/,namespace:'stub'},()=>({contents:'export class WorkerEntrypoint {}'}))
 }}]})
const base=new DatabaseSync(':memory:')
for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())base.exec(readFileSync('drizzle/'+f,'utf8').replaceAll('--> statement-breakpoint',''))
let db={prepare(sql){
 const statement=base.prepare(sql)
 let args=[]
 return {bind(...values){args=values;return this},first(){return statement.get(...args)},run(){return {meta:statement.run(...args)}},all(){return {results:statement.all(...args)}}}
},async batch(queries){return queries.map(q=>q.run())}}
let mf,worker
if(live){
 const {Miniflare}=await import('miniflare')
 mf=new Miniflare({modules:true,scriptPath:outfile,compatibilityDate:'2026-05-01',compatibilityFlags:['nodejs_compat'],d1Databases:['DB']})
 db=await mf.getD1Database('DB')
 for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort()){
  for(const sql of readFileSync('drizzle/'+f,'utf8').split('--> statement-breakpoint')){
   if(sql.trim())await db.prepare(sql).run()
  }
 }
}else worker=(await import('../'+outfile)).default
try{
const send=(url,init={})=>live?mf.dispatchFetch(url,{...init,redirect:'manual'}):worker.fetch(new Request(url,init),{DB:db},{waitUntil:p=>p.catch(console.error)})
const json=async(url,init,status=200)=>{
 const res=await send(url,init)
 assert.equal(res.status,status,url+' returned '+res.status)
 return res.json()
}
const post=(values,headers={})=>({method:'POST',body:new URLSearchParams(values).toString(),headers:{'content-type':'application/x-www-form-urlencoded',...headers}})
const rpc=(token,method,params={})=>({method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
const challenge=await send(resource,rpc(null,'tools/list'))
assert.equal(challenge.status,401)
assert.match(challenge.headers.get('www-authenticate'),/resource_metadata/)
assert.equal((await send(issuer+'/api/relay')).status,404)
assert.equal((await json(issuer+'/.well-known/oauth-protected-resource/mcp')).resource,resource)
const meta=await json(issuer+'/.well-known/oauth-authorization-server')
assert.equal(meta.issuer,issuer)
assert.equal(meta.authorization_endpoint,site+'/oauth/authorize')
const redirect_uri='http://127.0.0.1:8765/callback'
const register=uri=>({method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({client_name:'Test <app>',redirect_uris:[uri],token_endpoint_auth_method:'none',grant_types:['authorization_code','refresh_token'],response_types:['code']})})
assert.equal((await send(meta.registration_endpoint,register('http://example.org/cb'))).status,400)
const {client_id}=await json(meta.registration_endpoint,register(redirect_uri),201)
const hash=(v,format)=>createHash('sha256').update(v).digest(format)
const cookie='__Host-rf-session='+'a'.repeat(64),verifier='b'.repeat(64)
await db.prepare('INSERT INTO login_sessions(digest,uid,expires) VALUES(?,?,?)').bind(hash('a'.repeat(64),'hex'),'google:test-user',Date.now()+60000).run()
const params={client_id,redirect_uri,response_type:'code',resource,scope:'research:read research:write',state:'test-state',code_challenge:hash(verifier,'base64url'),code_challenge_method:'S256'}
const authorize=meta.authorization_endpoint
const start=authorize+'?'+new URLSearchParams(params)
const login=await send(start)
assert.equal(login.status,303)
assert.equal(login.headers.get('referrer-policy'),'no-referrer')
const loginUrl=new URL(login.headers.get('location'))
assert.equal(loginUrl.origin+loginUrl.pathname+loginUrl.search,site+'/')
const resumed=site+loginReturn(loginUrl.hash)
assert.equal(resumed,start)
for(const hash of ['#login',' #login:/connections','#login://example.org','#login:/oauth/authorize/../bad','#login:https://example.org','#login:/connections.evil'])assert.equal(loginReturn(hash),'')
assert.equal(loginReturn(new URL((await send(site+'/connections')).headers.get('location')).hash),'/connections')
assert.equal((await send(authorize,post({decision:'approve'},{origin:site}))).status,400)
const headers={cookie,origin:site}
assert.equal((await send(start.replace('S256','plain'),{headers})).status,400)
const field=(html,key)=>html.match(new RegExp('name="'+key+'" value="([^"]+)"'))[1]
async function grant(write,decision='approve'){
 const page=await send(resumed,{headers})
 assert.equal(page.status,200)
 assert.equal(page.headers.get('referrer-policy'),'strict-origin')
 const html=await page.text()
 assert.match(html,/<input type="checkbox" name="write" value="yes" checked>/)
 if(process.argv.includes('--browser')&&decision==='deny'){
  const {checkPost}=await import('./oauth-browser.mjs')
  await checkPost(html,page.headers,loginUrl.hash,loginReturn(loginUrl.hash))
 }
 assert.ok(!html.includes('<app>'))
 const cookies=page.headers.get('set-cookie').split(';')[0]
 const data={account:field(html,'account'),handle:field(html,'handle'),decision,...(write?{write:'yes'}:{})}
 const submit=post(data,{origin:site,cookie:cookie+'; '+cookies})
 assert.equal((await send(authorize,post(data,{cookie,origin:'https://example.com'}))).status,403)
 assert.equal((await send(authorize,post(data,{...submit.headers,origin:'null'}))).status,403)
 const result=await send(authorize,submit)
 assert.equal(result.status,303)
 assert.equal((await send(authorize,submit)).status,400)
 const u=new URL(result.headers.get('location'))
 assert.equal(u.searchParams.get('state'),params.state)
 if(decision==='deny')return assert.equal(u.searchParams.get('error'),'access_denied')
 return {grant_type:'authorization_code',code:u.searchParams.get('code'),client_id,code_verifier:verifier,redirect_uri,resource}
}
await grant(false,'deny')
const bad=await grant(false)
assert.equal((await send(meta.token_endpoint,post({...bad,code_verifier:'x'.repeat(64)}))).status,400)
const question={name:'publish_question',arguments:{space:'ms',question:'Which measures are recorded at baseline in this study?',effort:'quick'}}
for(const write of [false,true]){
 const code=await grant(write)
 const token=await json(meta.token_endpoint,post(code))
 const access=token.access_token
 assert.equal(token.scope.includes('research:write'),write)
 const tools=(await json(resource,rpc(access,'tools/list'))).result.tools
 assert.equal(tools.length,6)
 const requirement=tools.find(t=>t.name==='publish_question').inputSchema.properties.requiredTools
 assert.deepEqual(requirement.items.enum,['CellGemma'])
 assert.equal(tools.find(t=>t.name===question.name).securitySchemes[0].scopes.length,2)
 const list=await json(resource,rpc(access,'tools/call',{name:'list_questions',arguments:{space:'ms'}}))
 assert.ok(!list.result.isError,JSON.stringify(list).slice(0,200))
 if(!write)assert.equal((await send(resource,rpc(access,'tools/call',question))).status,403)
 else{
  const result=await json(resource,rpc(access,'tools/call',question))
  assert.ok(!result.result.isError,JSON.stringify(result).slice(0,250))
 }
 const count=await db.prepare("SELECT count(*) AS n FROM findings WHERE via_mcp=1 AND author_id=?").bind('google:test-user').first()
 assert.equal(count.n,Number(write))
 const refresh=post({client_id,grant_type:'refresh_token',refresh_token:token.refresh_token,resource})
 const next=await json(meta.token_endpoint,refresh)
 const connections=site+'/connections'
 const html=await (await send(connections,{headers})).text()
 assert.ok(html.includes(write?'Read and write':'Read only'))
 assert.equal((await send(connections,post({account:field(html,'account'),grant:field(html,'grant')},headers))).status,303)
 assert.equal((await send(resource,rpc(next.access_token,'tools/list'))).status,401)
 assert.equal((await send(meta.token_endpoint,post({...Object.fromEntries(new URLSearchParams(refresh.body)),refresh_token:next.refresh_token}))).status,400)
 assert.equal((await send(meta.token_endpoint,post(code))).status,400)
}
const stale=storage(db)
await stale.put('race','v1')
await storage(db).delete('race')
await assert.rejects(stale.put('race','v2'))
console.log('MCP OAuth consent, scopes, tool calls, refresh and revocation passed')
}finally{await mf?.dispose()}
