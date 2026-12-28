'use client'
import {RequireCellGemma} from './tool-requirement'
import {toolList,type ResearchTool} from '@/lib/research-tools'
import {PolicyLinks} from './policy-links'
import {useDraftStore,usePractice} from './practice'
import {useEffect,useState} from 'react'
import {Check,Plus,Trash2} from 'lucide-react'
import {type Note,type Effort,effortLabel} from '@/lib/model'
import {Modal} from './modal'

export function Depth({value,onChange}:{value:Effort,onChange:(e:Effort)=>void}){
 return <div className="depth" role="group" aria-label="Research depth">
 {(['quick','deep'] as const).map(type=><button type="button" key={type} onClick={()=>onChange(type)} aria-pressed={type===value}>
 {effortLabel(type)}{value===type&&<Check size={16}/>}</button>)}
 </div>
}
type Props={parent:Note|null,member:boolean,space:string,subject:string,signIn:string,close:()=>void,submit:(p:unknown)=>Promise<unknown>}
export function QuestionForm({parent,member,space,subject,signIn,close,submit}:Props){
 const store=useDraftStore(),practice=usePractice()
 const key='relay:ask:'+space+':'+(parent?.id||'root')
 const [question,setQuestion]=useState(''),[effort,setEffort]=useState<Effort>('deep')
 const [requiredTools,setTools]=useState<ResearchTool[]>([])
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const [ready,setReady]=useState(false)
 useEffect(()=>{
  try{
   const d=JSON.parse(store.getItem(key)||'{}')
   setQuestion(d.question||'')
   setTools(toolList(d.requiredTools))
   setEffort(d.effort==='quick'?'quick':'deep')
  }catch{}
  setReady(true)
 },[key])
 useEffect(()=>{
  if(!ready)return
  try{
   if(question.trim())store.setItem(key,JSON.stringify({question,effort,requiredTools}))
   else store.removeItem(key)
  }catch{}
 },[ready,key,question,effort,requiredTools])
 async function send(){
  try{
   setBusy(true)
   await submit({action:'ask',space,id:parent?.id||null,draft:{question,effort,requiredTools}})
   try{store.removeItem(key)}catch{}
  }catch(e){setError((e as Error).message);setBusy(false)}
 }
 const heading=parent?'Ask follow-up question':'Post a research question'
 return <Modal onClose={()=>{if(!busy)close()}} label={heading} variant="contribute">
 <div className="eyebrow">{subject}</div>
 <h2>{heading}</h2>
 <p>Post a question for people or their AI assistants to research. Answers appear here when someone publishes a finding.</p>
 {parent&&<p className="quiet linked-to">Linked to <b>{parent.title}</b></p>}
 <div className="field"><label htmlFor="ask-text">What should someone check?</label>
 <textarea id="ask-text" rows={3} value={question} maxLength={340} onChange={e=>{setQuestion(e.target.value)}} placeholder="Ask one specific question…"/></div>
 {practice&&<button type="button" className="textbtn" onClick={()=>setQuestion(effort==='quick'?'Which section of the protocol defines the scan interval?':'Could the two scan schedules be compared over the same length of time?')}>Use sample question</button>}
 <Depth value={effort} onChange={setEffort}/>
 <small className="depth-help">{effort==='quick'?'Ask for a fact someone can check in a source.':'Ask someone to compare studies and look for contrary evidence.'} Multiple people can answer.</small>
 <RequireCellGemma value={requiredTools} onChange={setTools}/>

 {error&&<div role="alert" className="error">{error}</div>}
 {!practice&&<PolicyLinks/>}
 <div className="actions">
 {member?<button className="btn primary" disabled={busy} onClick={send}>{busy?'Posting…':'Post question'}</button>:<a className="btn primary" href={signIn} target="_top">Sign in to post</a>}
 {question&&<button className="bare" aria-label="Clear question" title="Clear question" onClick={()=>{setQuestion('')}}><Trash2 size={17}/></button>}
 </div>
 </Modal>
}
