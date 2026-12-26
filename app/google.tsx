'use client'
import {useEffect,useRef,useState} from 'react'
type ButtonAPI={
 initialize:(o:{client_id:string,callback:(r:{credential:string})=>void,auto_select:boolean})=>void,
 renderButton:(el:HTMLElement,o:Record<string,string>)=>void
}
export function GoogleButton({client,onLogin}:{client:string,onLogin:(token:string)=>Promise<boolean>}){
 const ref=useRef<HTMLDivElement>(null)
 const login=useRef(onLogin)
 login.current=onLogin
 const [error,setError]=useState(false)
 useEffect(()=>{
  if(!client)return
  let active=true
  function mount(){
   if(!active||!ref.current)return
   const api=(window as Window & {google?:{accounts:{id:ButtonAPI}}}).google?.accounts.id
   if(!api){setError(true);return}
   api.initialize({client_id:client,auto_select:false,callback:async ({credential})=>{
    if(active&&!(await login.current(credential)))setError(true)
   }})
   ref.current.replaceChildren()
   api.renderButton(ref.current,{theme:'outline',size:'large',text:'continue_with',type:'standard'})
  }
  const fail=()=>{if(active)setError(true)}
  const id='google-identity-services'
  let script=document.getElementById(id) as HTMLScriptElement|null
  if(!script){
   script=document.createElement('script')
   script.id=id
   script.async=true
   script.src='https://accounts.google.com/gsi/client'
   script.referrerPolicy='strict-origin-when-cross-origin'
   document.head.appendChild(script)
  }
  if('google' in window)mount()
  else{script.addEventListener('load',mount);script.addEventListener('error',fail)}
  return ()=>{active=false;script?.removeEventListener('load',mount);script?.removeEventListener('error',fail)}
 },[client])
 return <><div className="google-login" ref={ref}/>{error&&<small role="alert">Google sign-in is unavailable. Try again or continue with ChatGPT.</small>}</>
}
