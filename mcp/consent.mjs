import {auth,site,read,write,scopes,environment} from './provider.mjs'
import {appName} from '../lib/mcp-endpoints.mjs'
import {sessionIdentity} from '../lib/web-login'
import {draftScope} from '../lib/repository'

const esc=value=>String(value).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
function page(title,body,headers=new Headers(),status=200){
 headers.set('Content-Type','text/html; charset=utf-8')
 headers.set('Cache-Control','private, no-store')
 // A no-referrer document sends Origin: null on native form POSTs.
 // Keep the origin for CSRF checks without disclosing OAuth query parameters.
 headers.set('Referrer-Policy','strict-origin')
 headers.set('X-Frame-Options','DENY')
 headers.set('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Researchfold</title>
 <style>body{margin:0;color:#113e37;background:#edf7f4;font:16px/1.55 system-ui}main{max-width:29rem;margin:8vh auto;background:white;border-radius:20px;padding:clamp(20px,5vw,40px);overflow-wrap:anywhere}h1{line-height:1.15;letter-spacing:-.04em}a{color:#006f5e}label,section{display:block;padding:16px;background:#eff7f5;border-radius:12px;margin:18px 0}button,.action{display:inline-block;border:0;padding:12px 19px;font:inherit;border-radius:10px;background:#006f5e;color:white;cursor:pointer;text-decoration:none}button+button{background:white;color:#18423c}small{display:block;margin:10px 0;color:#4d6661}input{accent-color:#006f5e}</style>
 <main><strong>${appName}</strong><h1>${title}</h1>${body}</main></html>`,{headers,status})
}
const invalid=()=>page('Connection expired','Start the connection again from your MCP client.',new Headers(),400)
export async function consent(req,db){
 const url=new URL(req.url)
 if(url.origin!==site||!['/oauth/authorize','/connections'].includes(url.pathname))return new Response(null,{status:404})
 const post=req.method==='POST'
 if(!post&&req.method!=='GET')return new Response(null,{status:405})
 if(post&&(req.headers.get('origin')!==site||!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')))return new Response(null,{status:403})
 if(url.href.length>12000||Number(req.headers.get('content-length'))>4096)return new Response(null,{status:413})
 const user=await sessionIdentity(db,req.headers)
 if(!user)return page('Sign in to Researchfold',`<p>Open Researchfold in another tab and sign in with Google or an email link. Then return here to continue.</p>
 <a class="action" href="/#login" target="_blank" rel="noopener noreferrer">Sign in</a> <a href="${esc(url.href)}">Continue</a>`,new Headers(),401)
 const oauth=auth.getOAuthApi(environment(db))
 const userId=await draftScope(user)
 const account='<input type="hidden" name="account" value="'+userId+'">'
 try{
  const form=post?await req.formData():null
  if(post&&form.get('account')!==userId)return invalid()
  if(url.pathname==='/connections'){
   if(post){
    const id=String(form.get('grant'))
    if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id))return invalid()
    await oauth.revokeGrant(id,userId)
    return Response.redirect(site+'/connections',303)
   }
   const {items,cursor}=await oauth.listUserGrants(userId,{limit:12,cursor:url.searchParams.get('after')||undefined})
   const list=items.map(g=>`<section><b>${esc(g.metadata?.name||'MCP client')}</b>
    <small>${esc(g.redirectUri)} · ${g.scope.includes(write)?'Read and write':'Read only'}</small>
    <form method="post">${account}<button name="grant" value="${esc(g.id)}">Disconnect</button></form></section>`).join('')
   return page('Connected apps',(list||'<p>No active connections.</p>')+
    (cursor?'<a href="?after='+encodeURIComponent(cursor)+'">More connections</a> · ':'')+'<a href="/">Back to Researchfold</a>')
  }
  if(!post){
   const request=await oauth.parseAuthRequest(req)
   if(request.codeChallengeMethod!=='S256'||!request.codeChallenge||request.scope.some(s=>!scopes.includes(s)))return invalid()
   const details=await oauth.describeConsent(request)
   const {handle,headers}=await oauth.beginConsent(request)
   return page('Connect an app?',`<p><b>${esc(details.clientName)}</b> wants access to your ${appName} account. This name was supplied by the app.</p>
    <p>Access will go to <b>${esc(details.redirectHost)}</b>.</p><small>${esc(details.redirectUri)}</small>
    ${details.redirectIsLoopback?'<p>Only proceed if you started this connection on this computer.</p>':''}
    <form method="post" action="/oauth/authorize">${account}<input type="hidden" name="handle" value="${esc(handle)}">
    <p><b>Read</b> published research, questions and sources across all spaces.</p>
    <label><input type="checkbox" name="write" value="yes" checked> <b>Also allow writing</b><br>Save private drafts and publish questions or research immediately under your account, without another review. Uncheck for read-only access.</label>
    <small>Access lasts up to seven days. You can disconnect the app under Connected apps.</small>
    <button name="decision" value="approve">Allow access</button><button name="decision" value="deny">Cancel</button></form>`,headers)
  }
  const handle=String(form.get('handle'))
  if(form.get('decision')!=='approve'){
   const denied=await oauth.denyConsent(req,handle)
   return new Response(null,{status:303,headers:denied.headers})
  }
  const approved=await oauth.approveConsent(req,handle,{scope:form.get('write')==='yes'?scopes:[read]})
  const details=await oauth.describeConsent(approved.request)
  const {redirectTo}=await oauth.completeAuthorization({request:approved.request,userId,scope:approved.request.scope,
   metadata:{name:details.clientName},props:{uid:user.uid}})
  approved.headers.set('Location',redirectTo)
  approved.headers.set('Referrer-Policy','no-referrer')
  return new Response(null,{status:303,headers:approved.headers})
 }catch{return invalid()}
}
