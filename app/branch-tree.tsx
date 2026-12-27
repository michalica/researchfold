'use client'
import {useEffect,useMemo,useRef,useState} from 'react'
import {Minus,Plus,Maximize} from 'lucide-react'
import {branchLayout,colors,type Point} from '@/lib/graph'

export function BranchTree({items,root,spaceTitle,chosen,path,pick,center}:{items:Point[],root?:string,spaceTitle:string,chosen:string,path:Set<string>,pick:(id:string)=>void,center:number}){
 const {positions,width,height}=useMemo(()=>branchLayout(items,root),[items,root])
 const scroll=useRef<HTMLDivElement>(null)
 const [scale,zoom]=useState(1)
 const [fit,setFit]=useState(!root)
 useEffect(()=>{
  const el=scroll.current!
  function locate(){
   const p=positions.get(chosen)
   if(!p)return
   if(fit){zoom(Math.min(1,el.clientWidth/width,el.clientHeight/height));el.scrollTo(0,0);return}
   el.scrollTo(Math.max(0,p.x*scale-el.clientWidth/2),Math.max(0,(p.y+50)*scale-el.clientHeight/2))
  }
  locate()
  const observer=new ResizeObserver(locate)
  observer.observe(el)
  return ()=>observer.disconnect()
 },[positions,chosen,center,scale,width,height,fit])
 useEffect(()=>{if(center){setFit(false);zoom(1)}},[center])
 function change(delta:number){setFit(false);zoom(Math.min(1.5,Math.max(.1,scale+delta)))}
 const nodes=Array.from(positions.values())
 return <div className="branch-view">
 <div className="branch-scroll" ref={scroll} role="region" aria-label="Research tree" tabIndex={0}>
 <div style={{width:width*scale,height:height*scale,margin:'0 auto',overflow:'hidden'}}>
 <div className="branch-plane" style={{width,height,transform:'scale('+scale+')'}}>
 <svg width={width} height={height} aria-hidden="true">
 {nodes.map(({n,x,y})=>{
  const p=positions.get(n.note!.parent||'')
  if(!root&&!p)return <path key={n.id} d={'M'+width/2+' 124 V148 H'+x+' V'+y} stroke="#76a09a" strokeDasharray="5 5" strokeWidth={2} fill="none"/>
  if(!p||n.id===root)return null
  const color=path.has(n.id)?'#00705e':'#8faeaa'
  return <g key={n.id}><path d={'M'+p.x+' '+(p.y+100)+' V'+(y-24)+' H'+x+' V'+(y-7)} stroke={color} fill="none" strokeWidth={path.has(n.id)?3:1.6}/><path d={'M'+(x-5)+' '+(y-9)+'h10l-5 8Z'} fill={color}/></g>
 })}
 </svg>
 {!root&&<div className="branch-space" style={{left:width/2,top:24}}>
  <span>Research space</span><strong>{spaceTitle}</strong>
 </div>}
 {nodes.map(({n,x,y})=><button key={n.id} style={{left:x-105,top:y}} className={'branch-card'+(path.has(n.id)?' on-path':'')} aria-pressed={chosen===n.id} title={n.title} onClick={()=>{pick(n.id);if(scale<.7){setFit(false);zoom(1)}}}>
 <small><i className="map-key" style={{background:colors[n.kind]}}/>{!n.note?.parent?'Origin · ':!positions.has(n.note.parent)?'Partial · ':''}{n.note?.kind}</small><b>{n.title}</b></button>)}
 </div></div></div>
 <div className="branch-controls"><button aria-label="Zoom out" onClick={()=>change(-.15)}><Minus size={17}/></button><button onClick={()=>{setFit(false);zoom(1)}}>{Math.round(scale*100)}%</button><button aria-label="Zoom in" onClick={()=>change(.15)}><Plus size={17}/></button><button aria-label="Fit tree" onClick={()=>setFit(true)}><Maximize size={17}/></button></div>
 </div>
}
