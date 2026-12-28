'use client'
import {useEffect,useState} from 'react'
import {loginReturn} from '@/lib/login-return.mjs'
import {GoogleButton} from './google'

export function SignInOptions({googleClient,emailLogin,onLogin}:{googleClient:string,emailLogin:boolean,onLogin:(token:string)=>Promise<boolean>}){
 if(!googleClient)return emailLogin?<EmailLogin/>:null
 return <>
  <GoogleButton client={googleClient} onLogin={onLogin}/>
  {emailLogin&&<details className="more-sign-in">
   <summary>Other sign-in options</summary>
   <EmailLogin/>
  </details>}
 </>
}

export function loginRequest(input:Record<string,string>){
 return fetch('/api/email',{method:'POST',headers:{'content-type':'application/json','x-relay-client':'notebook'},body:JSON.stringify(input)})
}
const cooldownKey='rf-link-retry-at'
function savedDeadline(){
 try{
  const until=Number(sessionStorage.getItem(cooldownKey))
  return until>Date.now()&&until<=Date.now()+3600000?until:0
 }catch{return 0}
}
export function EmailLogin(){
 const [deadline,setDeadline]=useState(0)
 const [seconds,setSeconds]=useState(0)
 useEffect(()=>{setDeadline(savedDeadline())},[])
 useEffect(()=>{
  if(!deadline)return
  const tick=()=>{
   const left=Math.max(0,Math.ceil((deadline-Date.now())/1000))
   setSeconds(left)
   if(!left)setDeadline(0)
  }
  tick()
  const timer=setInterval(tick,1000)
  return ()=>clearInterval(timer)
 },[deadline])
 const [email,setEmail]=useState('')
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 return <form style={{display:'grid',gap:10,margin:'18px 0'}} onSubmit={async e=>{
  e.preventDefault()
  if(busy||seconds||savedDeadline())return
  setBusy(true)
  setMessage('')
  try{
   const response=await loginRequest({action:'request',email})
   if(response.ok){
    try{
     if(loginReturn(location.hash))sessionStorage.setItem('rf-mcp-resume',JSON.stringify({hash:location.hash,expires:Date.now()+900000}))
     else sessionStorage.removeItem('rf-mcp-resume')
    }catch{/* The original tab can still resume after a session refresh. */}
   }
   if(response.ok||response.status===429||response.status===503){
    const delay=Math.min(3600,Math.max(60,Number(response.headers.get('Retry-After'))||60))
    const until=Date.now()+delay*1000
    setDeadline(until)
    setSeconds(delay)
    try{sessionStorage.setItem(cooldownKey,String(until))}catch{/* Keep the in-memory cooldown. */}
   }
   setMessage((await response.json() as {message:string}).message)
  }catch{setMessage('Could not send the link. Please try again.')}
  finally{setBusy(false)}
 }}>
  <label htmlFor="login-email">Email address</label>
  <input id="login-email" type="email" autoComplete="email" placeholder="you@example.org"
   style={{padding:12,border:'1px solid #bac9c4',borderRadius:8,fontSize:16,width:'100%',boxSizing:'border-box'}}
   required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/>
  <button className="btn primary full" disabled={busy||seconds>0}>{busy?'Sending…':seconds?'Try again in '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'Email me a sign-in link'}</button>
  <small role="status">{message||'Use a permanent address. Open the link in this browser.'}</small>
 </form>
}
