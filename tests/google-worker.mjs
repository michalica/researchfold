import {googleIdentity} from '../lib/google'
import {webLogin} from '../lib/web-login'
export default {async test(){
 const alg={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:2048,publicExponent:new Uint8Array([1,0,1])}
 const pair=await crypto.subtle.generateKey(alg,true,['sign','verify'])
 const publicKey=await crypto.subtle.exportKey('jwk',pair.publicKey)
 const client='1234-worker-test.apps.googleusercontent.com'
 const now=Math.floor(Date.now()/1000),identity={iss:'https://accounts.google.com',sub:'testid',email:'test.user@example.org',email_verified:true,aud:client,azp:client,iat:now,nbf:now-10,exp:now+3600}
 let redirect=true
 // Exercise the runtime's actual request parser before returning synthetic keys.
 globalThis.fetch=async (url,options)=>{
  const request=new Request(url,options)
  if(request.url!=='https://www.googleapis.com/oauth2/v3/certs'||request.redirect!=='manual')throw Error('Unexpected key request')
  if(redirect)return Response.redirect('https://example.org/',302)
  return Response.json({keys:[{e:publicKey.e,n:publicKey.n,kty:'RSA',kid:'test',use:'sig',alg:'RS256'}]})
 }
 const encode=s=>btoa(s).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
 const data=encode(JSON.stringify({alg:'RS256',kid:'test',typ:'JWT'}))+'.'+encode(JSON.stringify(identity))
 const sig=await crypto.subtle.sign(alg,pair.privateKey,new TextEncoder().encode(data))
 const good=data+'.'+encode(String.fromCharCode(...new Uint8Array(sig)))
 const post=new Request('https://example.org/api/email',{
  method:'POST',headers:{origin:'https://example.org','content-type':'application/json','x-relay-client':'notebook'},
  body:JSON.stringify({action:'google',token:good})
 })
 const unavailable=await webLogin(post,{}, {GOOGLE_CLIENT_ID:client},false)
 if(unavailable.status!==503)throw Error('Key redirects must fail closed as a service error')
 redirect=false
 const user=await googleIdentity(good,client)
 if(user?.uid!=='google:testid'||user.admin)throw Error('Google verifier failed')
}}
