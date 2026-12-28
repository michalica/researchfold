'use client'
import {RequireCellGemma} from './tool-requirement'
import {toolList,type ResearchTool} from '@/lib/research-tools'
import {PolicyLinks} from './policy-links'
import {useDraftStore,usePractice} from './practice'
import {useEffect,useState} from 'react'
import {Plus,Search,Globe2,Check,FlaskConical} from 'lucide-react'
import {type Note,type Effort,isTask,collections,neat} from '@/lib/model'
import type {Space} from '@/lib/spaces'
import {Depth} from './questions'
import {count} from './notebook'
export function Directory({items,spaces,create,show}:{spaces:Space[],items:Note[],create:()=>void,show:(id:string)=>void}){
 const [term,set]=useState('')
 const rooms=collections(items,spaces).filter(x=>neat(x.title+' '+x.description).includes(neat(term)))
 return <div className="directory">
 <div className="intro"><h1>Research spaces</h1><p>Explore a topic or start a space of your own.</p></div>
 <div className="space-tools"><div className="search"><Search size={20}/><input aria-label="Search spaces" placeholder="Find a topic" value={term} onChange={e=>set(e.target.value)}/></div><button className="btn primary" onClick={create}><Plus size={18}/>New space</button></div>
 <div className="rooms">{rooms.map(r=><button key={r.id} onClick={()=>show(r.id)}>
 <FlaskConical size={22} color="var(--green)"/><div><h2>{r.title}</h2><p>{r.description||r.notes.find(n=>n.question)?.question||(r.notes.length?'Browse contributions':'No contributions yet')}</p></div>
 <span>{count(r.notes.filter(n=>!isTask(n)).length,'finding')}</span>
 </button>)}</div>
 {!rooms.length&&<p>No space matches that search. You can create a new space.</p>}

 </div>
}
export function NewSpace({member,signIn,save,cancel}:{member:boolean,signIn:string,save:(v:unknown)=>Promise<unknown>,cancel:()=>void}){
 const store=useDraftStore(),practice=usePractice()
 const [requiredTools,setTools]=useState<ResearchTool[]>([])
 const [title,setTitle]=useState(''),[description,setDescription]=useState(''),[question,setQuestion]=useState(''),[effort,setEffort]=useState<Effort>('deep'),[busy,setBusy]=useState(false),[error,setError]=useState('')
 useEffect(()=>{try{const d=JSON.parse(store.getItem('relay:new')||'{}');setTitle(d.title||'');setDescription(d.description||'');setQuestion(d.question||'');setTools(toolList(d.requiredTools));setEffort(d.effort==='quick'?'quick':'deep')}catch{}},[])
 function remember(){try{store.setItem('relay:new',JSON.stringify({title,description,question,effort,requiredTools}))}catch{}}
 async function send(){
  try{setBusy(true);await save({action:'new-space',draft:{title,description,question,effort,requiredTools}});try{store.removeItem('relay:new')}catch{}}
  catch(e){setError((e as Error).message);setBusy(false)}
 }
 return <div className="how newspace">
 <h1>Start a research space</h1>
 <p>Only the space name is required. You can add questions and findings later.</p>
 <div className="field"><label htmlFor="topicname">Space name</label><input required minLength={3} id="topicname" maxLength={50} placeholder="For example, Parkinson’s disease or sleep science" value={title} onChange={e=>setTitle(e.target.value)}/></div>
 <div className="field"><label htmlFor="description">Description (optional)</label><textarea rows={2} id="description" maxLength={320} placeholder="What topics belong in this space?" value={description} onChange={e=>setDescription(e.target.value)}/></div>
 <div className="field"><label htmlFor="startq">Opening question (optional)</label><textarea rows={3} id="startq" maxLength={320} value={question} placeholder="What would you like to understand?" onChange={e=>setQuestion(e.target.value)}/><small>Ask a general question without sharing anyone’s medical history. Save claims for a finding with sources.</small></div>
 {practice&&<button type="button" className="textbtn" onClick={()=>{setTitle('Air quality');setQuestion('How do studies measure the air quality around a school?')}}>Use sample space</button>}
 {question.trim()&&<><Depth value={effort} onChange={setEffort}/>
 <RequireCellGemma value={requiredTools} onChange={setTools}/>
 <small className="depth-help">{effort==='quick'?'Ask for a fact someone can check in a source.':'Ask for a comparison of the evidence and its limitations.'}</small></>}
 {error&&<div role="alert" className="error">{error}</div>}
 {!practice&&<PolicyLinks/>}
 <div className="actions">{member?<button className="btn primary" disabled={busy||title.trim().length<3} onClick={send}><Globe2 size={17}/>{busy?'Creating…':'Create space'}</button>:<a href={signIn} onClick={remember} target="_top" className="btn primary">Sign in to create a space</a>}<button className="btn" onClick={cancel}>All spaces</button></div>
 </div>
}
