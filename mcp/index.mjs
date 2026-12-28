import {OAuthResourceServer,insufficientScope} from '@cloudflare/workers-oauth-provider'
import {auth,issuer,resource,site,read,write,scopes,environment} from './provider.mjs'
import {appName} from '../lib/mcp-endpoints.mjs'
import {reserveCall} from './usage.mjs'
import {mcpResponse} from '../lib/mcp'

const headers={'Cache-Control':'private, no-store'}
const readable=new Set(['list_questions','read_branch','research_prompt'])
const metadata='/.well-known/oauth-protected-resource'
const server=new OAuthResourceServer({
 resourceMetadata:{resource,authorization_servers:[issuer],resource_name:appName},
 requiredScopes:[read],
 validateToken:env=>(audience,token)=>auth.validateToken(audience,token,environment(env.DB)),
 handler:{async fetch(req,env,ctx){
  if(req.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST'}})
  const {uid}=ctx.props
  if(typeof uid!=='string'||! /^(google|email):.+$/.test(uid)||!ctx.auth.scope.includes(read))
   return insufficientScope(ctx.auth,[read])
  if(req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return new Response(null,{status:415})
  const raw=await req.text()
  if(raw.length>55000)return new Response(null,{status:413})
  let msg
  try{msg=JSON.parse(raw)}catch{return Response.json({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}},{status:400,headers})}
  if(msg?.method==='tools/call'){
   const operation=readable.has(msg.params?.name)?'read':'write'
   if(operation==='write'&&!ctx.auth.scope.includes(write))return insufficientScope(ctx.auth,[read,write])
   const blocked=await reserveCall(env.DB,uid,operation)
   if(blocked){
    const {window,retryAfter}=blocked
    const id=['string','number'].includes(typeof msg.id)?msg.id:null
    const message='Account '+operation+' limit reached for this '+window+'. Retry in '+retryAfter+' seconds.'
    return Response.json({jsonrpc:'2.0',id,error:{code:-32029,message,data:{operation,window,retryAfter}}},
     {status:429,headers:{...headers,'Retry-After':String(retryAfter)}})
   }
  }
  const result=await mcpResponse({db:env.DB,who:{uid,admin:false},origin:site},msg)
  if(msg?.method!=='tools/list'||result.status!==200)return result
  const body=await result.json()
  for(const tool of body.result?.tools??[]){
   const securitySchemes=[{type:'oauth2',scopes:readable.has(tool.name)?[read]:scopes}]
   Object.assign(tool,{securitySchemes,_meta:{...tool._meta,securitySchemes}})
  }
  return Response.json(body,{headers})
 }}
})

// Dedicated Worker. Only protocol endpoints are reachable on this hostname.
export default {
 async fetch(req,env,ctx){
  const u=new URL(req.url)
  if(u.origin!==issuer)return new Response(null,{status:404})
  try{
   if(u.pathname==='/mcp'&&req.headers.has('origin')&&
      ![issuer,site,'https://chatgpt.com','https://claude.ai'].includes(req.headers.get('origin')))
    return new Response(null,{status:403})
   if(req.method==='POST'){
    const limit=u.pathname==='/mcp'?210000:16384
    if(+req.headers.get('content-length')>limit)return new Response(null,{status:413})
    if(req.body){
     const reader=req.body.getReader(),chunks=[]
     let size=0
     for(;;){
      const {done,value}=await reader.read()
      if(done)break
      size+=value.length
      if(size>limit){void reader.cancel();return new Response(null,{status:413})}
      chunks.push(value)
     }
     req=new Request(req.url,{method:'POST',headers:req.headers,body:new Blob(chunks)})
    }
   }
   if(u.pathname===metadata)return Response.json({resource,authorization_servers:[issuer],scopes_supported:[read]},{headers})
   if(u.pathname==='/mcp'||u.pathname===metadata+'/mcp')return await server.fetch(req,env,ctx)
   if(['/.well-known/oauth-authorization-server','/oauth/token','/oauth/register'].includes(u.pathname)){
    if(u.pathname==='/oauth/register'&&req.method==='POST'&&env.REGISTRATIONS){
     const check=await env.REGISTRATIONS.limit({key:req.headers.get('cf-connecting-ip')||'unknown'})
     if(!check.success)return new Response(null,{status:429,headers:{'Retry-After':'60'}})
    }
    return await auth.fetch(req,environment(env.DB),ctx)
   }
   return new Response(null,{status:404})
  }catch{return new Response('Temporarily unavailable',{status:503,headers})}
 }
}
