'use client'
import {useEffect,useRef} from 'react'
import {Pause,Play} from 'lucide-react'
import {useState} from 'react'

// A family of curves wound around a trefoil. Project a rotating cross-section
// onto the page, with brighter edges and moving points on individual strands.
export function ResearchRibbon(){
 const ref=useRef<HTMLCanvasElement>(null)
 const [paused,setPaused]=useState(false)
 const phase=useRef(0)
 useEffect(()=>{
  const canvas=ref.current
  const ctx=canvas?.getContext('2d')
  if(!canvas||!ctx)return
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const {sin,cos,PI}=Math
  let frame=0,last=0,visible=true
  function draw(t:number){
   const c=ctx!
   const w=canvas!.width,h=canvas!.height
   c.clearRect(0,0,w,h)
   const scale=Math.min(w/7.9,h/6.5)
   c.setTransform(scale,0,0,scale,w*.52,h*.5)
   const tilt=.38+.21*sin(t*.4),rot=.2*sin(t*.31)-.32
   function point(u:number,v:number){
    const r=1.77+.72*cos(3*u+t*.18)+v*.42*cos(3*u+t)
    const x=r*cos(2*u),y=r*sin(2*u)
    const z=1.08*sin(3*u+t*.18)+v*.67*sin(3*u+t)
    const b=y*cos(tilt)-z*sin(tilt),depth=y*sin(tilt)+z*cos(tilt)
    const d=1+depth*.062
    return {x:(x*cos(rot)-b*sin(rot))*d*1.35,y:(x*sin(rot)+b*cos(rot))*d,depth}
   }
   function dot(x:number,y:number,r:number,color:string){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill()
   }
   for(let i=0;i<32;i++){
    const v=i/15.5-1
    c.beginPath()
    for(let j=0;j<=260;j++){
     const p=point(2*PI*j/260,v)
     c.lineTo(p.x,p.y)
    }
    c.strokeStyle=i===0||i===31?'#037769aa':i%6===0?'#07859291':'#00867953'
    c.lineWidth=i%6===0?.018:.012
    c.closePath();c.stroke()
   }
   for(let i=0;i<96;i++){
    const u=i*2.39996+t*(.07+.006*(i%9))
    const p=point(u,sin(i*11))
    const r=.023+.005*(p.depth+2)
    if(i%11===0){
     dot(p.x,p.y,r*3.9,'#e57a3226')
     dot(p.x,p.y,r*2.25,'white')
     dot(p.x,p.y,r*1.63,'#e67838')
    }else dot(p.x,p.y,r,'#007669bb')
   }
   c.resetTransform()
  }
  const running=()=>visible&&!document.hidden&&!paused&&!reduce.matches
  function tick(now:number){
   if(!running())return
   if(now-last>=33){
    phase.current+=Math.min(now-last,65)/1000
    last=now;draw(phase.current)
   }
   frame=requestAnimationFrame(tick)
  }
  function sync(){
   cancelAnimationFrame(frame)
   const ratio=Math.min(devicePixelRatio||1,2)
   canvas!.width=Math.max(1,Math.round(canvas!.clientWidth*ratio))
   canvas!.height=Math.max(1,Math.round(canvas!.clientHeight*ratio))
   draw(phase.current)
   last=performance.now()
   if(running())frame=requestAnimationFrame(tick)
  }
  const size=new ResizeObserver(sync)
  const viewport=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()})
  size.observe(canvas);viewport.observe(canvas)
  reduce.addEventListener('change',sync);document.addEventListener('visibilitychange',sync)
  sync()
  return ()=>{
   size.disconnect();viewport.disconnect();cancelAnimationFrame(frame)
   reduce.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync)
  }
 },[paused])
 return <div className="research-ribbon"><canvas ref={ref} aria-hidden="true"/>
  <button type="button" onClick={()=>setPaused(!paused)} aria-label={paused?'Play animation':'Pause animation'}>
   {paused?<Play size={14}/>:<Pause size={14}/>}
  </button>
 </div>
}
