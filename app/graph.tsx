'use client'
import {useEffect,useMemo,useRef,useState} from 'react'
import type ForceGraph from 'react-force-graph-2d'
import type {NodeObject,ForceGraphMethods} from 'react-force-graph-2d'
import {Plus,Minus,Maximize,Search,ArrowUpRight,Network as GraphIcon,ChevronRight,X} from 'lucide-react'
import {BranchTree} from './branch-tree'
import {treeRoots,ancestry,network,neighborhood,colors,type Point,type Edge,type Network,type SourceMode} from '@/lib/graph'
import {kindLabel,neat,type Note} from '@/lib/model'
import './graph.css'

type Dot=NodeObject<Point>
type Engine=ForceGraphMethods<Dot,Edge>
const opposite={'cites':'Cited by','uses':'Used in synthesis','follows':'Related question','answers':'Finding','combines':'Synthesis','builds on':'Extended by'}
const radius=(p:Point)=>p.url?5+Math.min(p.degree-1,5):8+Math.min(p.degree,7)
function MapCanvas({graph,chosen,pick,path,center,initial}:{initial?:string,path:Set<string>,center:number,graph:Network,chosen:string,pick:(id:string)=>void}){
 const ref=useRef<Engine|undefined>(undefined),box=useRef<HTMLDivElement>(null)
 const [size,resize]=useState({width:0,height:0})
 const physics=useRef<typeof import('d3-force-3d')|undefined>(undefined)
 const [Canvas,load]=useState<typeof ForceGraph>(),[failed,fail]=useState(false)
 const [hover,setHover]=useState('')
 const active=hover||chosen
 const onPath=(e:Edge)=>e.relation!=='uses'&&e.relation!=='cites'&&path.has(e.from)&&path.has(e.to)
 const line=(e:Edge)=>onPath(e)?'#00705e':e.from===active||e.to===active?'#247567':e.relation==='cites'?'#adbfbe':'#859f9d'
 const destination=useRef(initial||'')
 useEffect(()=>{
  if(!center)return
  destination.current=chosen
  const p=data.nodes.find(n=>n.id===chosen)
  if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&ref.current){
   ref.current.centerAt(p.x,p.y,240)
   destination.current=''
  }
 },[center])

 const data=useMemo(()=>({nodes:graph.nodes.map((n):Dot=>({...n})),links:graph.links.map(e=>({...e,source:e.from,target:e.to}))}),[graph])
 const connected=new Set(graph.links.flatMap(e=>e.from===active?[e.to]:e.to===active?[e.from]:[]))
 useEffect(()=>{
  let alive=true
  Promise.all([import('react-force-graph-2d'),import('d3-force-3d')]).then(([m,d3])=>{if(alive){physics.current=d3;load(()=>m.default)}}).catch(()=>fail(true))
  const observer=new ResizeObserver(([entry])=>resize({width:Math.floor(entry.contentRect.width),height:Math.floor(entry.contentRect.height)}))
  observer.observe(box.current!)
  return ()=>{alive=false;observer.disconnect()}
 },[])
 function fit(){
  const api=ref.current
  if(!api||!data.nodes.every(n=>Number.isFinite(n.x)&&Number.isFinite(n.y)))return
  api.zoomToFit(0,size.width<500?45:70)
  if(api.zoom()>4)api.zoom(4)
  const target=data.nodes.find(n=>n.id===destination.current)
  if(target){
   const pad=size.width<500?45:70
   const extent=data.nodes.reduce((limit,n)=>Math.min(limit,
    (size.width/2-pad)/Math.max(1,Math.abs(n.x!-target.x!)),
    (size.height/2-pad)/Math.max(1,Math.abs(n.y!-target.y!))),api.zoom())
   api.zoom(Math.max(.05,extent))
   api.centerAt(target.x,target.y)
   if(settled.current)destination.current=''
  }
 }
 const settled=useRef(false)
 useEffect(()=>{
  setHover('')
  if(!Canvas||!size.width)return
  const d3=physics.current
  if(d3&&ref.current){
   ref.current.d3Force('collide',d3.forceCollide(32).iterations(3))
   ref.current.d3Force('gravityX',d3.forceX(0).strength(.035))
   ref.current.d3Force('gravityY',d3.forceY(0).strength(size.width>size.height*1.3 ? .09 : .035))
  }
  ref.current?.d3Force('link')?.distance(90)
  ref.current?.d3Force('charge')?.strength(-68)
  settled.current=false
  const id=requestAnimationFrame(()=>{if(!settled.current)fit()})
  return ()=>cancelAnimationFrame(id)
 },[data,Canvas,size])
 function zoom(by:number){const g=ref.current;if(g)g.zoom(g.zoom()*by,180)}
 function paint(n:Dot,c:CanvasRenderingContext2D,k:number){
  const r=radius(n),x=n.x!,y=n.y!,color=colors[n.kind]
  c.save()
  if(path.size&&!path.has(n.id)&&n.id!==active)c.globalAlpha=.42
  if(n.note&&!n.note.parent){
   c.beginPath();c.arc(x,y,(r+3)/k,0,Math.PI*2);c.strokeStyle='#102e2a';c.lineWidth=2/k;c.stroke()
  }
  if(n.id===active||n.id===chosen||path.has(n.id)){
   c.fillStyle=color+'22';c.beginPath();c.arc(x,y,(r+7)/k,0,Math.PI*2);c.fill()
   c.strokeStyle=color;c.lineWidth=1.4/k;c.stroke()
  }
  c.fillStyle=color;c.beginPath();c.arc(x,y,r/k,0,Math.PI*2);c.fill()
  c.strokeStyle='#fff';c.lineWidth=1.6/k;c.stroke()
  if(n.url){c.fillStyle='white';c.beginPath();c.arc(x,y,2/k,0,Math.PI*2);c.fill()}
  c.restore()
 }
 function labels(c:CanvasRenderingContext2D,k:number){
  const occupied:number[][]=[]
  const api=ref.current
  if(!api)return
  const origin=api.graph2ScreenCoords(0,0)
  const rank=(n:Dot)=>n.id===active?10000:n.id===chosen?9999:(n.url?0:100)+(connected.has(n.id)?50:0)+n.degree
  const points=data.nodes.map(n=>({n,x:n.x!*k,y:n.y!*k})).sort((a,b)=>rank(b.n)-rank(a.n))
  c.save();c.scale(1/k,1/k);c.textAlign='center';c.textBaseline='middle'
  for(const {n,x,y} of points){
   if(occupied.length>=48)break
   if(x+origin.x<0||x+origin.x>size.width||y+origin.y<0||y+origin.y>size.height)continue
   const selected=n.id===active||n.id===chosen
   if(n.url&&!selected&&!connected.has(n.id)&&n.degree<2&&k<4)continue
   c.font=(selected?'700':'500')+' 13px DM, sans-serif'
   const max=size.width<500?108:157
   let label=n.title.slice(0,44)
   while(label.length>1&&c.measureText(label).width>max)label=label.slice(0,-1)
   if(label!==n.title)label=label.trimEnd()+'…'
   const w=c.measureText(label).width/2+5
   const r=radius(n)+14
   const candidates=[[x,y+r],[x,y-r],[x+w+r-7,y],[x-w-r+7,y]]
   const valid=candidates.filter(([cx,cy])=>!(cx+origin.x-w<145&&cy+origin.y>size.height-64)&&cx+origin.x>w&&cx+origin.x<size.width-w&&cy+origin.y>11&&cy+origin.y<size.height-11)
   const spot=valid.find(([cx,cy])=>!occupied.some(([a,b,d])=>Math.abs(a-cx)<w+d&&Math.abs(b-cy)<22)&&!points.some(p=>Math.abs(p.x-cx)<w+radius(p.n)&&Math.abs(p.y-cy)<10+radius(p.n)))||(selected?valid[0]:undefined)
   if(spot){
    const [cx,cy]=spot
    occupied.push([cx,cy,w])
    c.fillStyle=selected?'#113d38':'#f7faf9ed';c.beginPath();c.roundRect(cx-w,cy-10,w*2,20,5);c.fill()
    c.fillStyle=selected?'white':'#263f40';c.fillText(label,cx,cy)
   }
  }
  c.restore()
 }
 return <div ref={box} className="map-canvas" role="group" aria-label="Interactive graph. Use the list to select nodes by keyboard.">
 {failed?<p>Graph unavailable. Use the list to explore connections.</p>:Canvas&&size.width>0?
 <Canvas<Point,Edge> ref={ref} {...size} graphData={data} warmupTicks={48} cooldownTicks={1} onEngineStop={()=>{if(!settled.current){settled.current=true;requestAnimationFrame(fit)}}} minZoom={0.05} maxZoom={12}
  nodeLabel={()=>''} nodeCanvasObject={paint} onRenderFramePost={labels}
  nodePointerAreaPaint={(n,color,c,k)=>{c.fillStyle=color;c.beginPath();c.arc(n.x!,n.y!,Math.max(radius(n)+3,13)/k,0,Math.PI*2);c.fill()}}
  onNodeClick={n=>{setHover('');pick(n.id)}} onNodeHover={n=>setHover(n?.id||'')}
  linkColor={line}
  linkCanvasObjectMode={()=> 'after'}
  linkCanvasObject={(e,c,k)=>{
   if(e.relation==='cites'||typeof e.source!=='object'||typeof e.target!=='object')return
   const child=e.source,parent=e.target
   const dx=child.x!-parent.x!,dy=child.y!-parent.y!,len=Math.hypot(dx,dy)*k
   if(len<radius(child)+radius(parent)+9)return
   c.save();c.translate(child.x!,child.y!);c.rotate(Math.atan2(dy,dx));c.scale(1/k,1/k)
   const tip=-radius(child)-2
   c.fillStyle=line(e);c.beginPath();c.moveTo(tip,0);c.lineTo(tip-8,-4);c.lineTo(tip-8,4);c.closePath();c.fill();c.restore()
  }}
  linkWidth={e=>onPath(e)?3:e.from===active||e.to===active?2:1.2}
  linkLineDash={e=>e.relation==='cites'?[4,3]:null}
 />:<p>Drawing connections…</p>}
 {Canvas&&<div className="map-zoom">{([[Plus,'Zoom in',()=>zoom(1.35)],[Minus,'Zoom out',()=>zoom(.74)],[Maximize,'Fit graph',fit]] as const).map(([Icon,label,action])=><button key={label} aria-label={label} title={label} onClick={action}><Icon size={18}/></button>)}</div>}
 </div>
}
function Key({kind}:{kind:Point['kind']}){return <i className="map-key" style={{background:colors[kind]}}/>}
type Props={subject:string,tree:boolean,layout:(tree:boolean,id:string)=>void,items:Note[],space:string,focus:string,open:(n:Note)=>void,scope:(id:string)=>void}
export function ResearchMap({items,space,subject,focus,open,scope,tree,layout}:Props){
 const [tracing,trace]=useState(false),[center,recenter]=useState(0)
 const [mode,setMode]=useState<SourceMode>('all'),[depth,setDepth]=useState(2)
 const [query,search]=useState(''),[selection,select]=useState(focus),[list,showList]=useState(false)
 const full=useMemo(()=>network(items,space),[items,space])
 const all=useMemo(()=>new Map(full.nodes.map(n=>[n.id,n])),[full])
 const roots=useMemo(()=>treeRoots(full.nodes),[full])
 const anchor=all.get(focus)?.note?all.get(focus):undefined
 const globalTree=tree&&!anchor
 const filtered=useMemo(()=>neighborhood(full,tree?'none':mode,tree?'':anchor?.id||'',depth),[full,mode,anchor,depth,tree])
 const panel=useRef<HTMLElement>(null)
 const chosen=filtered.nodes.find(n=>n.id===selection)||anchor||filtered.nodes.filter(n=>n.note).sort((a,b)=>b.degree-a.degree)[0]
 const path=useMemo(()=>ancestry(all,chosen?.id||''),[all,chosen])
 const first=path[0]
 const origin=first&&!first.note?.parent?first:undefined
 const graph=useMemo(()=>{
  if(tree&&!globalTree&&first){
   const ids=new Set([first.id])
   const children=new Map<string,string[]>()
   for(const n of filtered.nodes)if(n.note?.parent){
    const p=n.note.parent
    if(!children.has(p))children.set(p,[])
    children.get(p)!.push(n.id)
   }
   for(const id of ids)for(const child of children.get(id)||[])ids.add(child)
   return {nodes:filtered.nodes.filter(n=>ids.has(n.id)),links:filtered.links.filter(e=>ids.has(e.from)&&ids.has(e.to))}
  }
  if(!tracing||!anchor)return filtered
  const ids=new Set([...filtered.nodes,...path].map(n=>n.id))
  return {nodes:full.nodes.filter(n=>ids.has(n.id)),links:full.links.filter(e=>ids.has(e.from)&&ids.has(e.to))}
 },[tree,globalTree,first,filtered,tracing,anchor,path,full])
 const nodes=new Map(graph.nodes.map(n=>[n.id,n]))
 const highlighted=new Set(tree||tracing?path.map(n=>n.id):[])
 if(!chosen)return <div className="empty"><h1>Research graph</h1><p>This space has no published entries yet.</p></div>
 const edges=graph.links.filter(e=>e.from===chosen.id||e.to===chosen.id)
 const matches=graph.nodes.filter(n=>neat([n.title,n.kind,n.note?.topic,n.note?.question,n.url].join(' ')).includes(neat(query)))
 const sources=graph.nodes.filter(n=>n.url)
 const pick=(id:string)=>{
  if(!tree&&!filtered.nodes.some(n=>n.id===id)){scope(id);return}
  if(!all.get(id)?.note)trace(false)
  panel.current?.scrollTo(0,0);select(id);search('');showList(false)}
 const goHome=()=>{
  if(!origin)return
  if(!tree&&!filtered.nodes.includes(origin)){scope(origin.id);return}
  pick(origin.id);recenter(c=>c+1)
 }
 const row=(n:Point,label:string)=><button key={label+n.id} className="map-row" onClick={()=>pick(n.id)}><Key kind={n.kind}/><span><small>{label}</small>{n.title}</span><ChevronRight size={16}/></button>
 return <section className="research-map">
 <div className="map-heading"><div><h1>Research graph</h1><p>{graph.nodes.length-sources.length} {graph.nodes.length-sources.length===1?'entry':'entries'} {!tree&&<>· {sources.length} {sources.length===1?'source':'sources'} </>}· {globalTree?roots.length+' '+(roots.length===1?'starting point':'starting points'):graph.links.length+' '+(graph.links.length===1?'connection':'connections')}</p></div>
 <div className="map-tools">
 <div className="map-switch" aria-label="Layout"><button aria-pressed={tree} title="View the full tree" onClick={()=>!tree&&layout(true,'')}>Tree</button><button aria-pressed={!tree} onClick={()=>tree&&layout(false,globalTree?'':chosen.id)}>Network</button></div>
 {tree?<select className="root-select" value={globalTree?'':first?.id} aria-label="Starting point" onChange={e=>layout(true,e.target.value)}><option value="">Global Tree · All research</option>{roots.map(n=><option key={n.id} value={n.id}>{n.note?.parent?'Partial tree · ':''}{n.title}</option>)}</select>:<>
 <div className="map-switch"><button aria-pressed={!anchor} onClick={()=>scope('')}>Global</button><button aria-pressed={!!anchor} disabled={!anchor&&!chosen.note} onClick={()=>scope(anchor?.id||chosen.id)}>Local</button></div>
 {anchor&&<select aria-label="Connection depth" value={depth} onChange={e=>setDepth(+e.target.value)}>{[1,2,3,4].map(d=><option key={d} value={d}>{d} step{d>1?'s':''}</option>)}</select>}
 <select aria-label="Source visibility" value={mode} onChange={e=>setMode(e.target.value as SourceMode)}><option value="all">All sources</option><option value="shared">Shared sources only</option><option value="none">Hide sources</option></select></>}
 </div></div>
 {!tree&&anchor&&<button className="textbtn map-center" onClick={()=>pick(anchor.id)}>Connections around · {anchor.title}</button>}
 {focus&&!anchor&&<p>This entry is unavailable. Showing the full space.</p>}
 {chosen.note&&<div className="origin-bar">
 <div><small>{origin?(origin===chosen?'Starting point · Selected':'Starting point'):'Origin unavailable · Earliest visible entry'}</small><strong>{first?.title}</strong></div>
 {globalTree&&first&&<button className="btn small" onClick={()=>layout(true,first.id)}>Focus branch</button>}
 {origin&&<button className="btn small" onClick={goHome}>Go to origin</button>}
 {path.length>1&&<button className="textbtn" aria-expanded={tracing} onClick={()=>trace(!tracing)}>{tracing?'Hide ancestry':'Trace ancestry'}</button>}</div>}
 {tracing&&path.length>1&&<ol className="lineage">{path.map((n,i)=><li key={n.id}><button aria-current={n===chosen?'step':undefined} onClick={()=>pick(n.id)}>{i+1}. {n.title}</button></li>)}</ol>}
 <div className="map-grid">
 <div className="map-board">
  {tree&&first?<BranchTree items={graph.nodes} spaceTitle={subject} root={globalTree?undefined:first.id} path={highlighted} center={center} chosen={chosen.id} pick={pick}/>:<MapCanvas initial={anchor?.id} graph={graph} chosen={chosen.id} pick={pick} path={highlighted} center={center}/>}
 <div className="map-legend">{!tree&&<span><i className="root-ring"/>Origin</span>}{(Object.keys(colors) as Point['kind'][]).filter(kind=>graph.nodes.some(n=>n.kind===kind)).map(k=><span key={k}><Key kind={k}/>{k}</span>)}</div>
 </div>
 <section ref={panel} className="map-panel" aria-label="Graph details">
 <div className="map-find"><Search size={17}/><input aria-label="Find a node" placeholder="Find a node" value={query} onChange={e=>{search(e.target.value);showList(true)}} onKeyDown={e=>{if(e.key==='Escape')pick(chosen.id)}}/>
 <button className="textbtn" onClick={()=>list?pick(chosen.id):showList(true)}>{list?<X size={18} aria-label="Close list"/>:'List'}</button></div>
 {list?<><small>{matches.length} {matches.length===1?'result':'results'}</small>{matches.map(n=>row(n,n.kind))}</>:<>
 <div aria-live="polite"><div className="map-type"><Key kind={chosen.kind}/>{origin===chosen?'Origin · ':''}{chosen.note?kindLabel(chosen.note.kind):'Source'}</div>
 <h2>{chosen.title}</h2>
 {chosen.note?<><p>{chosen.note.topic}{chosen.note.question?' · Open for answers':''}</p>
 <button className="btn primary full" onClick={()=>open(chosen.note!)}>Open entry <ArrowUpRight size={16}/></button>
 {(tree||anchor?.id!==chosen.id)&&<button className="textbtn" onClick={()=>scope(chosen.id)}><GraphIcon size={16}/>Show local graph</button>}</>:<>
 <p>{chosen.degree} {chosen.degree===1?'entry cites':'entries cite'} this source across the space.</p>
 <a className="btn primary full" href={chosen.url} target="_blank" rel="noopener noreferrer">Open source <ArrowUpRight size={16}/></a></>}
 </div>
 <h3>Visible connections · {edges.length}</h3>
 {edges.map(e=>e.from===chosen.id?row(nodes.get(e.to)!,e.relation==='combines'?'Synthesis for':e.relation):row(nodes.get(e.from)!,opposite[e.relation]))}
 {!edges.length&&<p>No connections in this view. Try all sources or the global graph.</p>}
 </>}
 </section></div>
 <p className="map-caption"> {globalTree&&'Dashed lines connect the starting points in this space. '}{tree?'Arrows follow the parent of each entry. The highlighted path leads back to the earliest visible entry. Select a synthesis to see its inputs in the details panel.':'Rings mark origins. Arrows lead from earlier contributions to related questions, findings and syntheses. Dashed lines show citations. Shared sources may describe the same study.'}</p>
 </section>
}
