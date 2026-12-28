'use client'
import {useEffect,useRef,useState} from 'react'
type ButtonAPI={
 initialize:(o:{client_id:string,callback:(r:{credential:string})=>void,auto_select:boolean})=>void,
 renderButton:(el:HTMLElement,o:Record<string,string>)=>void
}
const language='en'
export function GoogleButton({client,onLogin}:{client:string,onLogin:(token:string)=>Promise<boolean>}){
 const ref=useRef<HTMLDivElement>(null)
 const login=useRef(onLogin)
 login.current=onLogin
 const [error,setError]=useState(false)
 useEffect(()=>{
  if(!client)return
  let active=true
  let observer:ResizeObserver|undefined
  function mount(){
   if(!active||!ref.current)return
   const api=(window as Window & {google?:{accounts:{id:ButtonAPI}}}).google?.accounts.id
   if(!api){setError(true);return}
   api.initialize({client_id:client,auto_select:false,callback:async ({credential})=>{
    if(active&&!(await login.current(credential)))setError(true)
   }})
   const container=ref.current
   let previous=0
   const render=()=>{
    const width=Math.min(400,container.clientWidth)
    if(!active||!width||width===previous)return
    previous=width
    container.replaceChildren()
    api.renderButton(container,{theme:'filled_blue',size:'large',text:'continue_with',type:'standard',locale:language,width:String(width)})
   }
   observer=new ResizeObserver(render)
   observer.observe(container)
   render()
  }
  const fail=()=>{if(active)setError(true)}
  const id='google-identity-services'
  let script=document.getElementById(id) as HTMLScriptElement|null
  if(!script){
   script=document.createElement('script')
   script.id=id
   script.async=true
   script.src='https://accounts.google.com/gsi/client?hl='+language
   script.referrerPolicy='strict-origin-when-cross-origin'
   document.head.appendChild(script)
  }
  if('google' in window)mount()
  else{script.addEventListener('load',mount);script.addEventListener('error',fail)}
  return ()=>{active=false;observer?.disconnect();script?.removeEventListener('load',mount);script?.removeEventListener('error',fail)}
 },[client])
 return <><div className="google-login" ref={ref}/>{error&&<small role="alert">Google sign-in is unavailable. Please try again.</small>}</>
}
