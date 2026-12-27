import {mailbox} from "./mail-policy"
// Google Identity Services sends a short-lived ID token. Only accept keys from
// Google's fixed HTTPS endpoint. No user-provided URL or key is trusted.
type SigningKey = JsonWebKey & {kid:string,alg:string}
let cache:{keys:SigningKey[],until:number}|undefined
export class GoogleKeysUnavailable extends Error {}
async function googleKeys(){
 if(cache&&cache.until>Date.now())return cache.keys
 // workerd supports manual and follow. Never follow a redirect for signing keys.
 const r=await fetch('https://www.googleapis.com/oauth2/v3/certs',{redirect:'manual',signal:AbortSignal.timeout(10000)})
 if(!r.ok)throw new Error('Google verification unavailable')
 const {keys}=await r.json() as {keys:SigningKey[]}
 if(!Array.isArray(keys)||!keys.length)throw new Error('Empty Google key set')
 const seconds=Math.min(21600,Number(r.headers.get('cache-control')?.match(/max-age=(\d+)/i)?.[1]||0))
 cache={keys,until:Date.now()+seconds*1000}
 return keys
}
function bytes(part:string){
 if(!/^[a-zA-Z0-9_-]+$/.test(part))throw new Error('Invalid JWT')
 return Uint8Array.from(atob(part.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
}
const decode=(s:string)=>JSON.parse(new TextDecoder().decode(bytes(s)))
export function clientId(value?:string){
 return value&&/^[0-9]+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(value)?value:''
}
export async function googleIdentity(token:string,client:string){
 try{
  if(!clientId(client)||token.length>8192)return null
  const p=token.split('.')
  if(p.length!==3)return null
  const header=decode(p[0])
  if(header.alg!=='RS256'||typeof header.kid!=='string'||header.crit)return null
  const keys=await googleKeys().catch(()=>{throw new GoogleKeysUnavailable()})
  const jwk=keys.find(k=>k.kid===header.kid&&k.alg==='RS256'&&k.use==='sig'&&k.kty==='RSA')
  if(!jwk)return null
  const alg={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'}
  const key=await crypto.subtle.importKey('jwk',jwk,alg,false,['verify'])
  if(!await crypto.subtle.verify(alg,key,bytes(p[2]),new TextEncoder().encode(p[0]+'.'+p[1])))return null
  const v=decode(p[1]), now=Math.floor(Date.now()/1000)
  if(v.email_verified!==true||!mailbox(v.email)||!['https://accounts.google.com','accounts.google.com'].includes(v.iss)||v.aud!==client||
     (v.azp!==undefined&&v.azp!==client)||!Number.isSafeInteger(v.exp)||v.exp<=now||
     !Number.isSafeInteger(v.iat)||v.iat>now+60||v.exp<=v.iat||
     (v.nbf!==undefined&&(!Number.isSafeInteger(v.nbf)||v.nbf>now))||
     typeof v.sub!=='string'||!v.sub||v.sub.length>255)return null
  // Do not link identities by email or grant Google accounts moderation rights.
  return {uid:'google:'+v.sub,admin:false}
 }catch(error){
  if(error instanceof GoogleKeysUnavailable)throw error
  return null
 }
}
