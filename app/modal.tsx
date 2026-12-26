'use client'
import {useRef,useEffect,type ReactNode} from 'react'
import {X} from 'lucide-react'
export function Modal({onClose,children,label,slim=false,variant=''}:{onClose:()=>void,children:ReactNode,label:string,slim?:boolean,variant?:string}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const dialog=ref.current!;dialog.showModal()
  const old=document.body.style.overflow
  document.body.style.overflow='hidden'
  return ()=>{dialog.close();document.body.style.overflow=old}
 },[])
 return <dialog ref={ref} aria-label={label} className={slim?'slim':variant} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current)onClose()}}>
 <div className="inside"><button className="bare close" type="button" aria-label="Close dialog" onClick={onClose}><X size={21}/></button>{children}</div>
 </dialog>
}
