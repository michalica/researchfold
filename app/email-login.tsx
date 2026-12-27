'use client'
import {useState} from 'react'

export function loginRequest(input:Record<string,string>){
 return fetch('/api/email',{method:'POST',headers:{'content-type':'application/json','x-relay-client':'notebook'},body:JSON.stringify(input)})
}
export function EmailLogin(){
 const [email,setEmail]=useState('')
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 return <form style={{display:'grid',gap:10,margin:'18px 0'}} onSubmit={async e=>{
  e.preventDefault()
  if(busy)return
  setBusy(true)
  setMessage('')
  try{
   const response=await loginRequest({action:'request',email})
   setMessage((await response.json() as {message:string}).message)
  }catch{setMessage('Could not send the link. Please try again.')}
  finally{setBusy(false)}
 }}>
  <label htmlFor="login-email">Email address</label>
  <input id="login-email" type="email" autoComplete="email" placeholder="you@example.org"
   style={{padding:12,border:'1px solid #bac9c4',borderRadius:8,fontSize:16,width:'100%',boxSizing:'border-box'}}
   required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/>
  <button className="btn primary full" disabled={busy}>{busy?'Sending…':'Email me a sign-in link'}</button>
  <small role="status">{message||'Use a permanent address. Open the link in this browser.'}</small>
 </form>
}
