import {mailbox} from './mail-policy'
import {googleIdentity} from './google'

type Settings={
 LOGIN_ORIGIN?:string
 LOGIN_PEPPER?:string
 LOGIN_FROM?:string
 RESEND_API_KEY?:string
 GOOGLE_CLIENT_ID?:string
}
const minute=60000
const lifetime=7*24*60*minute
const session='__Host-rf-session'
const browser='__Host-rf-browser'
const valid=/^[a-f0-9]{64}$/
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
const bytes=(text:string)=>new TextEncoder().encode(text)
const hash=async(text:string)=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(text))))
async function account(email:string,secret:string){
 const key=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 return 'email:'+hex(new Uint8Array(await crypto.subtle.sign('HMAC',key,bytes(email))))
}
function cookie(headers:Headers,name:string){
 const value=headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)
 return value&&valid.test(value)?value:''
}
function setCookie(name:string,value:string,ms:number){
 return name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+Math.floor(ms/1000)
}
function reply(status:number,message:string,...cookies:string[]){
 const headers=new Headers({'Cache-Control':'private, no-store'})
 for(const c of cookies)headers.append('Set-Cookie',c)
 return Response.json({message},{status,headers})
}
export function emailEnabled(config:Settings){
 try{
  const origin=new URL(config.LOGIN_ORIGIN||'')
  return origin.protocol==='https:'&&origin.origin===config.LOGIN_ORIGIN&&
   !!config.RESEND_API_KEY&&!!config.LOGIN_FROM&&(config.LOGIN_PEPPER?.length??0)>=32
 }catch{return false}
}
export async function sessionIdentity(db:D1Database,headers:Headers){
 const token=cookie(headers,session)
 if(!token)return null
 const user=await db.prepare('SELECT uid FROM login_sessions WHERE digest=? AND expires>?')
  .bind(await hash(token),Date.now()).first<{uid:string}>()
 return user?{uid:user.uid,admin:false}:null
}
async function requestLink(db:D1Database,config:Settings,value:unknown,headers:Headers){
 const email=mailbox(value)
 if(!email)return reply(400,'Use a permanent email address. Temporary email services are not accepted.')
 const now=Date.now()
 const uid=await account(email,config.LOGIN_PEPPER!)
 // Throttle case variants together. Never store the email, raw link or raw cookie.
 const bucket=await account(email.toLowerCase(),config.LOGIN_PEPPER!)
 const binding=cookie(headers,browser)||random()
 const token=random()
 const digest=await hash(token)
 const reservation=crypto.randomUUID()
 const result=await db.batch([
  db.prepare('DELETE FROM login_requests WHERE created<=?').bind(now-60*minute),
  db.prepare('DELETE FROM login_links WHERE expires<=?').bind(now),
  db.prepare('DELETE FROM login_sessions WHERE expires<=?').bind(now),
  db.prepare(`INSERT INTO login_requests(id,bucket,created) SELECT ?,?,?
   WHERE NOT EXISTS(SELECT 1 FROM login_requests WHERE bucket=? AND created>?)
   AND (SELECT count(*) FROM login_requests WHERE bucket=?)<5
   AND (SELECT count(*) FROM login_requests WHERE created>?)<30`)
   .bind(reservation,bucket,now,bucket,now-minute,bucket,now-minute),
  db.prepare(`INSERT INTO login_links(digest,browser,uid,expires)
   SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM login_requests WHERE id=?)`)
   .bind(digest,await hash(binding),uid,now+15*minute,reservation)
 ])
 if(!result[4].meta.changes)return reply(429,'Please wait before requesting another link.')
 try{
  const response=await fetch('https://api.resend.com/emails',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
   headers:{Authorization:'Bearer '+config.RESEND_API_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({from:config.LOGIN_FROM,to:[email],subject:'Sign in to Researchfold',
    text:'Open this link in the browser where you requested it. It expires in 15 minutes and works once.\n\n'+
     config.LOGIN_ORIGIN+'/api/email/confirm#'+token+'\n\nIf you did not request this, ignore this message.'})
  })
  if(!response.ok)throw Error('Delivery failed')
 }catch{
  await db.prepare('DELETE FROM login_links WHERE digest=?').bind(digest).run()
  return reply(503,'Email delivery is unavailable. Try again later.')
 }
 return reply(200,'Check your inbox. Open the link in this browser within 15 minutes.',setCookie(browser,binding,15*minute))
}

export async function webLogin(req:Request,db:D1Database,config:Settings,platformUser:boolean){
 const origin=new URL(req.url).origin
 if(req.headers.get('origin')!==origin||req.headers.get('x-relay-client')!=='notebook'||
    req.headers.get('content-type')?.split(';')[0]!=='application/json')return reply(403,'Use the Researchfold sign-in form.')
 if(Number(req.headers.get('content-length'))>10000)return reply(413,'Request too large.')
 const raw=await req.text()
 if(raw.length>10000)return reply(413,'Request too large.')
 let input
 try{input=JSON.parse(raw)}catch{return reply(400,'Invalid request.')}
 const previous=cookie(req.headers,session)
 if(input?.action==='logout'){
  if(previous)await db.prepare('DELETE FROM login_sessions WHERE digest=?').bind(await hash(previous)).run()
  return reply(200,'Signed out.',setCookie(session,'',0),setCookie(browser,'',0))
 }
 if(platformUser||await sessionIdentity(db,req.headers))return reply(409,'Sign out before switching accounts.')
 const now=Date.now(),token=random(),digest=await hash(token)
 if(input?.action==='google'){
  const user=typeof input.token==='string'?await googleIdentity(input.token,config.GOOGLE_CLIENT_ID||''):null
  if(!user)return reply(401,'Use a verified Google account with a permanent email address.')
  await db.batch([db.prepare('DELETE FROM login_sessions WHERE expires<=?').bind(now),
   db.prepare('INSERT INTO login_sessions(digest,uid,expires) VALUES(?,?,?)').bind(digest,user.uid,now+lifetime)])
 }else{
  if(!emailEnabled(config)||origin!==config.LOGIN_ORIGIN)return reply(503,'Email sign-in is unavailable.')
  if(input?.action==='request')return requestLink(db,config,input.email,req.headers)
  const binding=cookie(req.headers,browser)
  const invalid=()=>reply(401,'Request a new link and open it in the same browser.')
  if(input?.action!=='confirm'||!binding||typeof input.token!=='string'||!valid.test(input.token))return invalid()
  const link=await hash(input.token)
  // D1 batches are transactional. A mismatched browser cannot burn another person's link.
  const [created]=await db.batch([
   db.prepare(`INSERT INTO login_sessions(digest,uid,expires) SELECT ?,uid,? FROM login_links
    WHERE digest=? AND browser=? AND expires>?`).bind(digest,now+lifetime,link,await hash(binding),now),
   db.prepare('DELETE FROM login_links WHERE digest=? AND EXISTS(SELECT 1 FROM login_sessions WHERE digest=?)')
    .bind(link,digest)
  ])
  if(!created.meta.changes)return invalid()
 }
 return reply(200,'Signed in.',setCookie(session,token,lifetime),setCookie(browser,'',0))
}
