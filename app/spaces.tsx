'use client'
import {PolicyLinks} from './policy-links'
import {useDraftStore,usePractice} from './practice'
import {useEffect,useState} from 'react'
import {Plus,Search,Globe2,Check,FlaskConical} from 'lucide-react'
import {type Note,type Effort,isTask,collections,neat} from '@/lib/model'
import {Depth} from './questions'
import {count} from './notebook'
export function Directory({items,create,show}:{items:Note[],create:()=>void,show:(id:string)=>void}){
 const [term,set]=useState('')
 const rooms=collections(items).filter(x=>neat(x.title+' '+x.question).includes(neat(term)))
 return <div className="directory">
 <div className="intro"><h1>Research spaces</h1><p>Explore a topic or start one with a single question.</p></div>
 <div className="space-tools"><div className="search"><Search size={20}/><input aria-label="Search spaces" placeholder="Find a topic" value={term} onChange={e=>set(e.target.value)}/></div><button className="btn primary" onClick={create}><Plus size={18}/>New space</button></div>
 <div className="rooms">{rooms.map(r=><button key={r.id} onClick={()=>show(r.id)}>
 <FlaskConical size={22} color="var(--green)"/><div><h2>{r.title}</h2><p>{r.question}</p></div>
 <span>{count(r.notes.filter(n=>!isTask(n)).length,'finding')}</span>
 </button>)}</div>
 {!rooms.length&&<p>No space matches that search. You can start one with a single question.</p>}

 </div>
}
export function NewSpace({member,signIn,save,cancel}:{member:boolean,signIn:string,save:(v:unknown)=>Promise<unknown>,cancel:()=>void}){
 const store=useDraftStore(),practice=usePractice()
 const [title,setTitle]=useState(''),[question,setQuestion]=useState(''),[effort,setEffort]=useState<Effort>('deep'),[busy,setBusy]=useState(false),[error,setError]=useState('')
 useEffect(()=>{try{const d=JSON.parse(store.getItem('relay:new')||'{}');setTitle(d.title||'');setQuestion(d.question||'');setEffort(d.effort==='quick'?'quick':'deep')}catch{}},[])
 function remember(){try{store.setItem('relay:new',JSON.stringify({title,question,effort}))}catch{}}
 async function send(){
  try{setBusy(true);await save({action:'new-space',draft:{title,question,effort}});try{store.removeItem('relay:new')}catch{}}
  catch(e){setError((e as Error).message);setBusy(false)}
 }
 return <div className="how newspace">
 <h1>Start a research space</h1>
 <p>Name a topic and ask the first question. Signed-in contributors can answer it and ask follow-up questions.</p>
 <div className="field"><label htmlFor="topicname">Topic or disease</label><input id="topicname" maxLength={50} placeholder="For example, Parkinson’s disease or sleep science" value={title} onChange={e=>setTitle(e.target.value)}/></div>
 <div className="field"><label htmlFor="startq">Opening question</label><textarea rows={3} id="startq" maxLength={320} value={question} placeholder="What would you like to understand?" onChange={e=>setQuestion(e.target.value)}/><small>Ask a general question without sharing anyone’s medical history. Save claims for a finding with sources.</small></div>
 {practice&&<button type="button" className="textbtn" onClick={()=>{setTitle('Air quality');setQuestion('How do studies measure the air quality around a school?')}}>Use sample space</button>}
 <Depth value={effort} onChange={setEffort}/>
 <small className="depth-help">{effort==='quick'?'Ask for a fact someone can check in a source.':'Ask for a comparison of the evidence and its limitations.'}</small>
 {error&&<div role="alert" className="error">{error}</div>}
 {!practice&&<PolicyLinks/>}
 <div className="actions">{member?<button className="btn primary" disabled={busy} onClick={send}><Globe2 size={17}/>{busy?'Creating…':'Create space'}</button>:<a href={signIn} onClick={remember} target="_top" className="btn primary">Sign in to create a space</a>}<button className="btn" onClick={cancel}>All spaces</button></div>
 </div>
}
