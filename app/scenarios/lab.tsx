'use client'
import {useEffect,useRef,useState} from 'react'
import {Search,X,Monitor,Smartphone,RotateCcw,PanelLeft,Braces,PanelLeftClose,
 CircleHelp,MessageCircle,MessagesSquare,GitFork,ListChecks,FileCheck2,FilePlus2,Network,
 BookOpen,Microscope,PenLine,FileText,FolderOpen,Layers,Plus,Bookmark,History,Lock,
 UserRound,Shield,Trash2,FlaskConical,Split,TriangleAlert,Bot,Database,ChevronDown,Copy} from 'lucide-react'
import {nextWork,directAnswers,chainFor,evidenceFor,neat,type Snapshot} from '@/lib/model'
import {copyText} from '@/lib/research'
import {Modal} from '../modal'
import {findStory,stories,type Story} from './stories'

const icons:Record<string,typeof Search>={
 'open-question':CircleHelp,'first-answer':MessageCircle,'multiple-answers':MessagesSquare,synthesize:ListChecks,
 synthesis:GitFork,'new-evidence':FilePlus2,tree:Network,graph:Network,branches:Network,ask:Plus,quick:Search,'quick-answers':MessagesSquare,independent:Database,repeat:History,
 deep:Microscope,report:BookOpen,manual:PenLine,finding:FileText,'follow-up':Split,agent:Bot,draft:FileCheck2,
 guest:UserRound,reports:Shield,withdraw:Trash2,questions:ListChecks,chains:Network,bookmarks:Bookmark,
 spaces:Layers,'new-space':FolderOpen,expired:History,archived:Lock
}
const groups=Array.from(new Set(stories.map(s=>s.group)))
type Inspection={data:Snapshot,path:string}
function details({data,path}:Inspection){
 const params=new URL(path,'https://relay.local').searchParams
 const entry=data.items.find(n=>n.id===params.get('finding'))
 const focus=entry?.kind==='Synthesis'?data.items.find(n=>n.id===entry.parent):entry
 const items=data.items.filter(n=>n.status==='published')
 if(!focus||!focus.question)return {visible:items.length,focus:null}
 const answers=directAnswers(focus,items)
 const links=new Set(answers.flatMap(a=>a.sources.map(s=>s.url)))
 const syntheses=items.filter(n=>n.parent===focus.id&&n.kind==='Synthesis')
 const included=new Set(syntheses.flatMap(n=>n.inputs))
 return {visible:items.length,focus:{id:focus.id,question:focus.question,links:links.size,chain:chainFor(focus,items).length,
  ...nextWork(focus,items),eligible:evidenceFor(focus,items).map(n=>n.id),
  syntheses:syntheses.map(n=>({id:n.id,inputs:n.inputs})),uncovered:answers.filter(a=>!included.has(a.id)).map(a=>a.id)}}
}
const statusText:Record<string,string>={unanswered:'Needs an answer',check:'Independent check suggested',synthesis:'Synthesis suggested',answered:'No new synthesis suggested'}
const count=(n:number,s:string)=>n+' '+s+(n===1?'':'s')
function Inspect({state,story,close}:{state:Inspection,story:Story,close:()=>void}){
 const {data,path}=state
 const info=details(state)
 const focus=info.focus
 const json=JSON.stringify({scenario:story.id,path,question:focus,snapshot:data},null,2)
 const [copy,setCopy]=useState('')
 return <Modal label="Inspect mock data" onClose={close}>
  <div className="lab-inspect">
   <div className="lab-micro">Mock data</div>
   <h2>{story.name}</h2>
   <p>{focus?.question||'Browse the entries in this scenario, including your own changes.'}</p>
   {focus&&<>
    <div className="lab-stats">{[[focus.answers,'Direct answers'],[focus.links,'Unique links'],[focus.syntheses.length,'Syntheses']].map(([n,label])=><div key={label}><b>{n}</b>{label}</div>)}</div>
    <h3>Agent queue</h3>
    <p>{focus.work==='synthesis'?<b>{focus.synthesisPriority==='high'?'High':focus.synthesisPriority==='medium'?'Medium':'Low'} priority for synthesis. </b>:<b>{statusText[focus.work]}. </b>}{focus.synthesisReason||'More answers can still be added.'}</p>
    {!!focus.syntheses.length&&<p>{focus.uncovered.length?count(focus.uncovered.length,'answer')+' outside the published syntheses.':'All current answers are included.'}</p>}
    {focus.suggestedInputs&&<p><b>Suggested inputs</b> · {focus.suggestedInputs.map(id=>data.items.find(n=>n.id===id)?.title).join(' · ')}</p>}
    <h3>Contributions in this chain</h3>
    <ul>{chainFor(data.items.find(n=>n.id===focus.id)!,data.items).map(n=><li key={n.id}><div>{n.title}</div><span>{n.kind}{n.inputs.length?' · '+count(n.inputs.length,'input'):''}{n.viaMcp?' · Agent via MCP':''}</span></li>)}</ul>
   </>}
   <details><summary>View JSON <ChevronDown size={16}/></summary><button className="textbtn" onClick={async()=>setCopy(await copyText(json)?'Copied':'Select the JSON to copy it')}><Copy size={16}/>{copy||'Copy JSON'}</button><pre tabIndex={0}>{json}</pre></details>
  </div>
 </Modal>
}

export default function Lab({initial,at}:{initial:string,at:string}){
 const [id,setId]=useState(findStory(initial).id)
 const [locationHint,setLocationHint]=useState(at)
 const [phone,setPhone]=useState(false)
 const [term,setTerm]=useState('')
 const [run,setRun]=useState(0)
 const [drawer,setDrawer]=useState(false)
 const [collapsed,setCollapsed]=useState(false)
 const [inspect,setInspect]=useState(false)
 const [state,setState]=useState<Inspection|null>(null)
 const [slow,setSlow]=useState(false)
 const frame=useRef<HTMLIFrameElement>(null)
 const pane=useRef<HTMLDivElement>(null)
 const search=useRef<HTMLInputElement>(null)
 const story=findStory(id)
 const pos=stories.indexOf(story)
 const matches=stories.filter(s=>neat([s.group,s.name,s.hint].join(' ')).includes(neat(term)))
 const src='/scenarios/preview?story='+id+(locationHint?'&at='+encodeURIComponent(locationHint):'')
 const info=state?details(state):null
 const focus=info?.focus
 const role=state?.data.admin?'Moderator':state?.data.member?'Contributor':'Guest'
 function load(next:Story,path=''){
  setInspect(false);setDrawer(false);setState(null);setSlow(false);setTerm('')
  setId(next.id);setRun(n=>n+1);setLocationHint(path)
 }
 function change(next:Story,reset=false){
  if(!next)return
  const path='/scenarios?story='+next.id
  if(location.pathname+location.search!==path)history[reset?'replaceState':'pushState']({},'',path)
  load(next)
 }
 useEffect(()=>{
  function receive(e:MessageEvent){
   if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||e.data?.type!=='relay:scenario'||e.data.id!==id)return
   setState({data:e.data.data,path:e.data.path});setSlow(false)
  }
  function back(){
   const p=new URLSearchParams(location.search)
   load(findStory(p.get('story')||''),p.get('at')||'')
  }
  function keys(e:KeyboardEvent){
   if(e.key==='Escape')setDrawer(false)
   if(e.key==='/'&&!document.querySelector('dialog[open]')&&e.target!==search.current){
    e.preventDefault();setCollapsed(false)
    if(matchMedia('(max-width: 860px)').matches)setDrawer(true)
    requestAnimationFrame(()=>search.current?.focus())
   }
  }
  window.addEventListener('message',receive);window.addEventListener('popstate',back);window.addEventListener('keydown',keys)
  // The child may have hydrated before the outer document.
  const check=()=>frame.current?.contentWindow?.postMessage({type:'relay:inspect'},location.origin)
  check()
  const timer=setTimeout(()=>{check();setSlow(true)},6500)
  return ()=>{clearTimeout(timer);window.removeEventListener('message',receive);window.removeEventListener('popstate',back);window.removeEventListener('keydown',keys)}
 },[id,run])
 useEffect(()=>{
  if(!term)pane.current?.querySelector('[aria-current=page]')?.scrollIntoView({block:'nearest'})
 },[id,drawer,term,collapsed])
 const toggle=()=>matchMedia('(max-width: 860px)').matches?setDrawer(x=>!x):setCollapsed(x=>!x)
 return <div className={'lab'+(collapsed?' lab-compact':'')+(drawer?' lab-open':'')}>
 {drawer&&<button className="lab-shade" onClick={()=>setDrawer(false)} aria-label="Close scenarios"/>}
 <div className="lab-side" ref={pane}>
   <div className="lab-brand"><img src="/favicon.svg" height="32" width="32" alt=""/><div>researchfold<span>Scenarios</span></div>
    <button className="lab-icon lab-hide" aria-label="Hide scenarios" title="Hide scenarios" onClick={toggle}><PanelLeftClose size={18}/></button>
   </div>
   <div className="lab-search"><Search size={16}/><input ref={search} value={term} onChange={e=>setTerm(e.target.value)} placeholder="Find a scenario" aria-label="Find a scenario" onKeyDown={e=>{if(e.key==='Enter'&&matches.length)change(matches[0])}}/>
   {term?<button aria-label="Clear search" onClick={()=>setTerm('')}><X size={15}/></button>:<kbd>/</kbd>}</div>
   <div className="lab-list" role="navigation" aria-label="Scenarios">
   {!matches.length&&<p>No scenarios found. <button onClick={()=>setTerm('')}>Clear search</button></p>}
   {groups.map(group=>{
    const rows=matches.filter(s=>s.group===group)
    return rows.length?<div key={group} className="lab-group"><h2>{group}</h2>
    {rows.map(s=>{
     const Icon=icons[s.id]||TriangleAlert
     return <a key={s.id} href={'/scenarios?story='+s.id} aria-current={id===s.id?'page':undefined} onClick={e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();change(s)}}}><Icon size={17}/>{s.name}</a>
    })}</div>:null
   })}
   </div>
   <div className="lab-foot"><Database size={17}/><div><b>Mock data only</b><span>Switching scenarios clears edits.</span></div></div>
 </div>
 <div className="lab-stage">
  <div className="lab-top">
   <button className="lab-icon lab-expand" aria-label="Show scenarios" title="Show scenarios" onClick={toggle}><PanelLeft size={20}/></button>
   <div className="lab-lead"><div className="lab-micro">{story.group}<span>{pos+1} / {stories.length}</span></div><h1>{story.name}</h1></div>
   <div className="lab-links">
    <button onClick={()=>change(stories[pos-1])} disabled={!pos}>Previous</button>
    <button className="lab-next" onClick={()=>change(stories[(pos+1)%stories.length])}>{pos===stories.length-1?'Start over':'Next'}</button>
   </div>
   <p>{story.hint}</p>
  </div>
  <div className="lab-tools">
   <span className="lab-flag"><FlaskConical size={15}/>Mock data</span>
   {state&&<span className="lab-role">{role}</span>}
   {focus&&<span className="lab-count" aria-live="polite">{count(focus.answers,'answer')} · {count(focus.links,'link')}</span>}
   <div className="lab-actions">
    <div className="lab-size" role="group" aria-label="Preview width">
      <button title="Fit preview" aria-label="Fit preview" aria-pressed={!phone} className="lab-icon" onClick={()=>setPhone(false)}><Monitor size={18}/></button>
      <button title="Phone preview" aria-label="Phone preview" aria-pressed={phone} className="lab-icon" onClick={()=>setPhone(true)}><Smartphone size={17}/></button>
    </div>
    <button className="lab-action" onClick={()=>setInspect(true)} disabled={!state} title="Inspect mock data" aria-label="Inspect mock data"><Braces size={18}/><span>Data</span></button>
    <button className="lab-action" onClick={()=>change(story,true)} title="Reset scenario" aria-label="Reset scenario"><RotateCcw size={16}/>Reset</button>
   </div>
  </div>
  <div className={'lab-bed'+(phone?' lab-phone':'')}>
   {!state&&slow&&<div className="lab-loading">Preview taking a while? <a href={src}>Open it separately</a></div>}
   <iframe key={run} title="Interactive Researchfold preview" ref={frame} src={src} allow="clipboard-read 'self'; clipboard-write 'self'"/>
  </div>
 </div>
 {state&&inspect&&<Inspect story={story} state={state} close={()=>setInspect(false)}/>}
 </div>
}
