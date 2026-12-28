'use client'
import {LoadingIndicator} from './loading-indicator'
import {PolicyLinks} from './policy-links'
import {useDraftStore,usePractice} from './practice'
import {useEffect,useRef,useState, type MouseEvent} from 'react'
import {Copy, Plus, Trash2, Check, Sparkles, ExternalLink, ChevronDown, Pencil, ClipboardPaste} from 'lucide-react'
import {plainFields,plainMax,kindLabel,nextWork,relationHelp,type Note,type Draft,makeSource,topicList,bases,kinds,replies,normalize,evidenceFor,effortLabel,maxSources,maxReport} from '@/lib/model'
import {adaptDraft,makePrompt,assistantLink,canPrefill,type Assistant,blank,draftFromAnswer,copyText,unableToVerify} from '@/lib/research'

import {Modal} from './modal'
export {Modal} from './modal'
import {RequireCellGemma,CellGemmaLink} from './tool-requirement'
import {checkToolUse} from '@/lib/research-tools'
import {Depth} from './questions'
import {effortOptions,reported,workSize,suggested,defaultSelection,parseModel} from '@/lib/workload'
import {SizeTag} from './workload'
export function Choice({label,items,value,change}:{label:string,items:readonly string[],value:string,change:(s:string)=>void}){
 return <span className="choice"><select aria-label={label} value={value} onChange={e=>change(e.target.value)}>{items.map(i=><option key={i} value={i}>{i}</option>)}</select><ChevronDown size={16}/></span>
}
function source(value:string){try{return makeSource(value)}catch{return null}}
function PromptPreview({prompt,selectInitially=false}:{prompt:string,selectInitially?:boolean}){
 const [expanded,setExpanded]=useState(selectInitially)
 const [feedback,setFeedback]=useState<{text:string,ok:boolean}|null>(selectInitially?{text:prompt,ok:false}:null)
 const body=useRef<HTMLParagraphElement>(null)
 const copied=feedback?.text===prompt&&feedback.ok
 const manual=feedback?.text===prompt&&!feedback.ok
 useEffect(()=>{
  if(!feedback)return
  if(feedback.text!==prompt){setFeedback(null);return}
  if(feedback.ok){
   const timer=setTimeout(()=>setFeedback(null),2400)
   return ()=>clearTimeout(timer)
  }
  if(body.current){
   const range=document.createRange()
   range.selectNodeContents(body.current)
   const selection=window.getSelection()
   selection?.removeAllRanges()
   selection?.addRange(range)
  }
 },[feedback,prompt])
 async function copyPrompt(){
  const ok=await copyText(prompt)
  if(!ok)setExpanded(true)
  setFeedback({text:prompt,ok})
 }
 return <div className="prompt-preview">
  <div className="prompt-tools">
   <button type="button" className="textbtn" aria-expanded={expanded} aria-controls="prepared" onClick={()=>{setExpanded(!expanded);if(manual)setFeedback(null)}}>
    {expanded?'Show less':'View full prompt'}<ChevronDown size={16}/>
   </button>
   <button type="button" className="btn primary copy-prompt" aria-label="Copy prompt" onClick={copyPrompt}>
    {copied?<Check size={16}/>:<Copy size={16}/>}<span role="status">{copied?'Copied':'Copy prompt'}</span>
   </button>
  </div>
  {manual&&<small role="status">Automatic copying is unavailable. Select the full prompt below and copy it manually.</small>}
  <p id="prepared" ref={body} className={expanded?'':'excerpt'}>{expanded?prompt:prompt.split('\n')[0]+'…'}</p>
 </div>
}
type Mode='ask'|'review'
type Props={
 parent:Note|null,notes:Note[],manual:boolean,member:boolean,space:string,subject:string,synthesis:boolean,draftId:string,scope?:string,
 onClose:()=>void,own:()=>void,post:(p:unknown)=>Promise<{id:string}>,signIn:string
}
function missingFields(d:Draft){
 const fields=new Set<string>()
 if(plainFields.some(([key])=>(d[key]?.length??0)>plainMax))fields.add('plain')
 const quick=d.kind==='Quick answer'
 if((!quick&&d.title.trim().length<8)||d.title.length>140)fields.add('title')
 if(d.body.trim().length<(quick?2:40)||d.body.length>(quick?1500:5000))fields.add('body')
 if((!quick&&d.limitation.trim().length<12)||d.limitation.length>850)fields.add('limitation')
 if((d.question.trim()&&d.question.trim().length<10)||d.question.length>340)fields.add('question')
 if((d.report||'').length>maxReport)fields.add('report')
 if(d.sources.length>maxSources||!d.sources.length||d.sources.some(s=>!source(s)))fields.add('sources')
 if(d.kind==='Replicates'&&!['Independent dataset','Same dataset'].includes(d.basis))fields.add('category')
 return fields
}
export function Guide({parent,notes,manual,member,onClose,own,post,signIn,space,subject,synthesis,draftId,scope}:Props){
 const store=useDraftStore(),practice=usePractice()
 const quick=!!parent&&parent.effort==='quick'&&!synthesis
 const eligible=parent&&synthesis?evidenceFor(parent,notes):[]
 const [suggestion]=useState(()=>parent&&synthesis?nextWork(parent,notes):null)
 const [selected,setSelected]=useState<string[]>(()=>suggestion?.suggestedInputs??defaultSelection(parent,eligible))
 const key=(practice?'relay:work4:':'relay:work5:'+scope+':')+space+':'+(parent?.id||'new')+(synthesis?':synthesis':'')+(draftId?':'+draftId:'')
 const available=topicList(space)
 const adapt=(d:Draft)=>adaptDraft(d,space,quick,synthesis)
 const base=()=>adapt(blank(parent))
 const firstQuestion=parent?.question||(synthesis?parent?.title||'':'')
 const [ready,setReady]=useState(false)
 const [q,setQ]=useState(firstQuestion)
 const [editingQuestion,setEditingQuestion]=useState(!parent)
 const [mode,setMode]=useState<Mode>(manual?'review':'ask')
 const [answer,setAnswer]=useState('')
 const [includePlain,setIncludePlain]=useState(true)
 const [draft,setDraft]=useState<Draft>(base)
 const [forcedAI,setForcedAI]=useState(false)
 const [provider,setProvider]=useState<Assistant|''>('')
 const [handoff,setHandoff]=useState<'idle'|'copied'|'copying'|'ready'|'manual'|'blocked'>('idle')
 const [edit,setEdit]=useState(manual)
 const [missing,setMissing]=useState<Set<string>>(new Set())
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 const top=useRef<HTMLDivElement>(null),message=useRef<HTMLDivElement>(null)
 const size=workSize(parent,notes,synthesis?selected:undefined)
 const large=size==='L'||size==='XL'
 const prompt=makePrompt(parent,notes,q,space,subject,synthesis?selected:undefined,includePlain)
 const hasWork=!!(plainFields.some(([key])=>draft[key])||draft.modelUsed||draft.effortUsed||draft.report||draft.title||draft.body||draft.limitation||draft.question||draft.sources.some(Boolean))
 const updated=!includePlain||hasWork||!!answer||!!provider||q!==firstQuestion||synthesis
 const usable=!!prompt&&(synthesis||q.trim().length>=8)
 const direct=quick&&canPrefill(prompt)
 const patch=(changes:Partial<Draft>)=>{setDraft(prev=>({...prev,...changes}));setError('')}
 useEffect(()=>{
  let active=true
  async function restore(){
  try{
   // Always check ownership and expiry before restoring edits to a private agent draft.
   let original:{entry:string,mode:string,reply:string,inputs:string[],error?:string}|undefined
   if(draftId&&!practice){
    const res=await fetch('/api/relay?draft='+encodeURIComponent(draftId),{cache:'no-store',headers:{'x-relay-scope':scope||''}})
    const data=await res.json() as NonNullable<typeof original>
    if(!active)return
    if(!res.ok||data.entry!==parent?.id||data.mode!==(synthesis?'synthesis':'answer'))throw new Error(data.error||'Open the original draft link.')
    original=data
   }
   let saved
   try{saved=JSON.parse(store.getItem(key)||'null')}catch{}

   if(saved?.draft){
    setIncludePlain(saved.includePlain!==false)
    if(synthesis&&Array.isArray(saved.selected))setSelected(saved.selected)
    const d=adapt({...base(),...saved.draft})
    setDraft(d);setAnswer(saved.answer||'');setQ(saved.q||firstQuestion);setForcedAI(!!saved.forcedAI)
    const savedProvider=saved.provider==='Claude'||saved.provider==='ChatGPT'?saved.provider:''
    setProvider(savedProvider)
    const reviewing=manual||saved.mode==='review'||saved.step===3
    setMode(reviewing?'review':'ask')
    setEdit(reviewing&&(manual||!!saved.edit||!saved.forcedAI))
    setMissing(missingFields(d));setEditingQuestion(!parent&&!savedProvider)
   }else if(original){
    const d=adapt({...draftFromAnswer(original.reply,parent),toolsUsed:[]})
    if(synthesis)setSelected(original.inputs)
    setAnswer(original.reply);setDraft(d);setMissing(missingFields(d));setForcedAI(true);setMode('review')
   }else if(draftId)throw new Error('This draft has expired or was already published. Start a new answer from the question.')
  }catch(e){
   if(draftId&&active){setError((e as Error).message);return}
  }
  if(active)setReady(true)
  }
  void restore()
  return ()=>{active=false}
 },[key,manual,draftId])
 function remember(next=provider){
  try{store.setItem(key,JSON.stringify({draft,includePlain,mode,answer,q,forcedAI,provider:next,edit,selected}))}catch{}
 }
 useEffect(()=>{
  if(!ready)return
  if(updated||mode==='review')remember()
  else try{store.removeItem(key)}catch{}
 },[ready,key,draft,includePlain,mode,answer,q,forcedAI,provider,edit,selected])
 useEffect(()=>{const d=top.current?.closest('dialog');if(d)d.scrollTop=0},[mode,edit])
 useEffect(()=>{if(error)message.current?.scrollIntoView({block:'nearest'})},[error])
 function back(){setMode('ask');setError('')}
 async function launch(e:MouseEvent<HTMLAnchorElement>,name:Assistant){
  // Start the clipboard write during the tap. Let the native link open the
  // app. When pasting is the only option, finish copying before leaving.
  const stay=!navigator.clipboard?.writeText||(!direct&&quick)
  if(stay)e.preventDefault()
  const copied=copyText(prompt)
  remember(name)
  setProvider(name);setHandoff('copying');setEditingQuestion(false);setError('')
  const ok=await copied
  setHandoff(stay?(ok?'ready':'manual'):(ok?'copied':'blocked'))
 }
 function importAnswer(value:string){
  if(!value.trim())return
  if(value.trim().replace(/\r\n/g,'\n')===prompt.trim()){
   setError('That’s the prompt. Paste it into your chat, then bring the answer back here.')
   return
  }
  if(value.length>48000){setError('Use a shorter reply, up to 48,000 characters.');return}
  if(unableToVerify(value)){
   if(parent?.requiredTools?.includes('CellGemma')){
    setError('This answer could not be verified. Only publish after using CellGemma and checking the sources.')
    return
   }
   setError('The assistant couldn’t verify a source. Try the prompt with web search enabled or write a finding using a study you’ve checked.')
   return
  }
  if(hasWork&&!window.confirm('Replace the draft you have already started?'))return
  const d=adapt({...draftFromAnswer(value,parent),toolsUsed:[]})
  setDraft(d);setAnswer(value);setMissing(missingFields(d));setForcedAI(true)
  setMode('review');setEdit(false);setError('')
 }
 function write(){
  setMode('review');setError('');setEdit(!hasWork||!forcedAI);setMissing(missingFields(draft))
 }
 function clear(){
  if(!window.confirm('Discard this draft and start again?'))return
  try{store.removeItem(key)}catch{}
  setIncludePlain(true);setDraft(base());setAnswer('');setQ(firstQuestion)
  setEditingQuestion(!parent);setProvider('');setForcedAI(false);setEdit(false);setMissing(new Set());back()
 }
 async function publish(){
  if(busy)return
  try{
   if(synthesis&&!prompt)throw new Error('Go back and select 2–12 published contributions.')
   const payload={...draft,inputs:synthesis?selected:[]}
   if(!includePlain)for(const [field] of plainFields)delete payload[field]
   checkToolUse(parent?.requiredTools,normalize(payload,!!parent).toolsUsed)
   setBusy(true)
   await post({action:'publish',space,id:parent?.id||null,draft:payload,draftId})
   try{store.removeItem(key)}catch{}
  }catch(e){setMissing(missingFields(draft));setEdit(true);setError((e as Error).message);setBusy(false)}
 }
 const msg=error&&<div className="error" role="alert" ref={message}>{error}</div>
 const draftFields=[
  ['title','Title',140,2,'Summarize your finding in one line'],
  ['body','Finding',quick?1500:5000,5,quick?'State the answer and where to check it.':'Explain one result in your own words'],
  ['limitation',quick?'Caveat (optional)':'What’s still uncertain?',850,2,'What can’t this study tell us?'],
  ['question','Question (optional)',340,2,'What could someone else check?'],
 ] as const
 const notDone=missingFields(draft)
 if(!includePlain)notDone.delete('plain')
 const plainChoice=<label className="tool-choice">
  <input type="checkbox" checked={includePlain} onChange={e=>{
   setIncludePlain(e.target.checked)
   if(mode==='ask'){setProvider('');setHandoff('idle')}
   setError('')
  }}/>
  <span>Include Plain English<small>{mode==='ask'?'Ask your assistant to explain how the research was done and what the results mean.':'Show readers an everyday explanation first. You can leave any section blank.'}</small></span>
 </label>
 const sourceFields=edit||missing.has('sources')
 const sample=()=>importAnswer(practice!.sample(parent,synthesis?selected:undefined))
 const assistant=(name:Assistant)=>practice
   ?<button className="btn ai-link" disabled={!usable} onClick={()=>{setProvider(name);setHandoff('ready');setEditingQuestion(false)}}>Try {name}</button>
   :usable
   ?<a className="btn ai-link" href={assistantLink(name,direct?prompt:'')} target="_blank" rel="noopener noreferrer" onClick={e=>launch(e,name)}>{quick?'Ask':'Open'} {name}<ExternalLink size={15}/></a>
   :<button className="btn ai-link" disabled>Ask {name}</button>
 const waiting=provider&&handoff!=='idle'
 const needsLink=handoff==='manual'||handoff==='ready'
 function chatHint(){
  if(!usable)return synthesis?'Select 2–12 related findings.':'Enter at least 8 characters to see the prompt.'
  if(practice)return provider?'Practice mode. Load a sample reply below to simulate a response from '+provider+'.':'Practice mode. Try a sample reply or paste your own. No assistant will be contacted.'
  if(!waiting){
   if(large)return <>Copy the prompt into your chat. If available, use <b>Deep research</b> in ChatGPT or <b>Research</b> in Claude.</>
   return direct?'Ask an assistant below or copy the prompt into a chat where you’re signed in.':'Copy the prompt into a chat where you’re signed in, then send it.'
  }
  if(handoff==='copying')return 'Copying your prompt…'
  if(handoff==='manual'||handoff==='blocked')return 'Copy the prompt below and paste it into '+provider+'.'
  if(large)return <>Prompt copied. Paste it in {provider} with <b>{provider==='ChatGPT'?'Deep research':'Research'}</b> on. If asked to sign in, switch to your usual app or tab.</>
  return direct?'Prompt copied. If '+provider+' opens blank or signed out, paste into your usual app or tab.':'Prompt copied. Paste it into '+provider+'.'
 }
 if(draftId&&!ready)return <Modal slim onClose={onClose} label="Private draft">
  <h2>Private draft</h2>
  {error?<>{msg}<button className="btn full" onClick={onClose}>Back to research</button></>:<LoadingIndicator label="Checking draft access…"/>}
 </Modal>
 const fix=notDone.size===1&&notDone.has('sources')?'Add a study link to finish.':'Fill in the missing details before sharing.'
 return <Modal onClose={()=>{if(!busy)onClose()}} label={mode==='ask'?'Contribute':'Review your finding'} variant={mode==='ask'?'contribute':'review'}>
 <div ref={top} className="eyebrow">{subject} · {synthesis?'Synthesis':effortLabel(parent?.effort)}</div>
 {parent?.requiredTools?.includes('CellGemma')&&<div className="tool-note">
  <strong>CellGemma required</strong>
  <p>Use <CellGemmaLink/> for this question. If you can’t run it, choose another question. Label any predictions clearly.</p>
 </div>}
 {mode==='ask'?<>
  {synthesis?<><div className="given-question"><h2>Compare findings</h2></div>
  <p className="linked-to quiet">{q}</p>
  <details className="picker" open={!usable||practice?.story==='synthesize'||practice?.story==='limit'||undefined}><summary>{selected.length} {selected.length===1?'contribution':'contributions'} selected <ChevronDown size={16}/></summary>
  {eligible.map(n=><label className="check" key={n.id}><input type="checkbox" checked={selected.includes(n.id)} disabled={selected.length>=12&&!selected.includes(n.id)} onChange={e=>{
    setSelected(e.target.checked?[...selected,n.id]:selected.filter(id=>id!==n.id));setProvider('');setError('')
   }}/>{n.title}</label>)}
   {selected.some(id=>!eligible.some(n=>n.id===id))&&<button className="textbtn" onClick={()=>setSelected(selected.filter(id=>eligible.some(n=>n.id===id)))}>Remove unavailable items</button>}
  </details></>:editingQuestion?<div className="question-input">
    <h2><label htmlFor="question">What would you like to know?</label></h2>
    <textarea id="question" rows={2} maxLength={520} value={q} placeholder="Ask a general research question…" onChange={e=>{setQ(e.target.value);setProvider('');setError('')}}/>
    {practice&&!q&&<button className="textbtn" onClick={()=>setQ('How could independent readers check the same source?')}>Use sample question</button>}
   </div>:<div className="given-question"><h2>{q}</h2>{!parent&&<button className="bare" aria-label="Edit question" title="Edit question" onClick={()=>{setEditingQuestion(true);setProvider('')}}><Pencil size={16}/></button>}</div>}
  {usable&&<div className="work-advice" aria-live="polite"><SizeTag size={size}/><span><b>Suggested</b> · {suggested(size)}</span></div>}
  {plainChoice}
  <p className="handoff-note" role="status">{chatHint()}</p>
  {!practice&&waiting&&needsLink&&<a className="btn ai-link open-chat" href={assistantLink(provider,direct?prompt:'')} target="_blank" rel="noopener noreferrer" onClick={()=>setHandoff(handoff==='manual'?'idle':'copied')}>Open {provider}<ExternalLink size={15}/></a>}
  {usable&&<PromptPreview key={waiting?handoff:'preview'} prompt={prompt} selectInitially={!!waiting&&(handoff==='manual'||handoff==='blocked')}/>}
  {!waiting&&<div className="ai-pair">{assistant('ChatGPT')}{assistant('Claude')}</div>}
  {!practice&&!waiting&&usable&&<small className="chat-privacy">Both links copy the prompt. {direct?'ChatGPT may send it immediately.':'Paste it in the new chat to start.'}</small>}
  {practice&&usable&&<div className="practice-fill">
   <button type="button" className="btn full" onClick={sample}><Sparkles size={16}/>Load sample {synthesis?'synthesis':quick?'finding':'report'}</button>
   {practice.story==='unverified'&&<button className="textbtn" onClick={()=>importAnswer('Unable to verify. No public source could be checked.')}>Try unverified response</button>}
  </div>}
  <div className={'return-area '+(waiting?'waiting':'')}>
   <label htmlFor="raw"><ClipboardPaste size={18}/>{quick?'Paste the finding here':'Paste the full report here'}</label>
   <textarea rows={3} id="raw" maxLength={48000} value={answer} onPaste={e=>{
    const v=e.clipboardData.getData('text/plain')
    if(v){e.preventDefault();importAnswer(v)}
   }} onChange={e=>{setAnswer(e.target.value);setError('')}} placeholder={quick?"Include a source link…":"Include the summary, report and source links…"}/>
   <small>Pasting creates an editable draft.</small>
   {answer.trim()&&!hasWork&&<button className="textbtn" onClick={()=>importAnswer(answer)}>Review finding</button>}
  </div>
  {waiting&&<button className="textbtn switch-assistant" onClick={()=>{setProvider('');setEditingQuestion(!parent)}}>Switch assistant</button>}
  {msg}
  <div className="quiet-actions">
   <button className="textbtn" onClick={write}>{hasWork?'Resume draft':'Write it myself'}</button>
   {parent&&<button className="textbtn" onClick={own}>My own question</button>}
  </div>
 </>:<>
  <div className="review-top"><h2>{forcedAI||hasWork?'Review':'Write'} your {synthesis?'synthesis':'finding'}</h2>
   {hasWork&&<button className="textbtn" onClick={()=>{setEdit(!edit);setMissing(missingFields(draft));setError('')}}>{edit?'Preview':'Edit details'}</button>}
  </div>
  {parent&&<p className="based-on">Replying to <b>{parent.title}</b></p>}
  {synthesis&&<details className="picker"><summary>Based on {selected.length} contributions <ChevronDown size={16}/></summary>{selected.map(id=><p key={id}>{eligible.find(x=>x.id===id)?.title||'Unavailable'}</p>)}</details>}
  {practice&&!forcedAI&&!hasWork&&(!synthesis||usable)&&<div className="practice-fill"><button className="btn full" onClick={()=>{setDraft({...adapt(draftFromAnswer(practice.sample(parent,synthesis?selected:undefined),parent)),assisted:false,modelUsed:"",effortUsed:""});setEdit(true)}}>Fill with sample text</button></div>}
  {forcedAI&&notDone.size>0&&!edit&&<div className="notice" role="status">{fix}</div>}
  <div className="draft-fields">
   {draftFields.map(([key,label,max,rows,placeholder])=>
    edit||missing.has(key)||(!draft[key]&&key==='question')?<div className="field" key={key}>
     <label htmlFor={'draft-'+key}>{label}</label>
     <textarea id={'draft-'+key} value={draft[key]} maxLength={max} rows={rows} onChange={e=>patch({[key]:e.target.value})} placeholder={placeholder}/>
     {key==='title'&&quick&&<small>Optional. If empty, we’ll use the start of the answer.</small>}
     {draft[key].length>max&&<small>Shorten this by {draft[key].length-max} characters.</small>}
    </div>:!draft[key]?null:key==='title'?<h3 key={key}>{draft.title}</h3>:<div className="preview-text" key={key}>
     {key!=='body'&&<b>{label}</b>}<p>{draft[key]}</p>
    </div>)}
  </div>
  {plainChoice}
  {includePlain&&<details className="plain-editor" open={missing.has('plain')||plainFields.some(([key])=>!!draft[key])||undefined}>
   <summary>{plainFields.some(([key])=>draft[key])?'Plain English explanation':'Add an explanation'} <span>(optional)</span></summary>
   <small>Use everyday words. Explain the numbers, preserve uncertainty and keep the same facts.</small>
   {plainFields.map(([key,label,hint])=><div className="field" key={key}>
    <label htmlFor={'draft-'+key}>{label}</label>
    <textarea id={'draft-'+key} value={draft[key]??''} maxLength={plainMax} rows={2} placeholder={hint} onChange={e=>patch({[key]:e.target.value})}/>
    {(draft[key]?.length??0)>plainMax&&<small>Shorten this answer to {plainMax} characters.</small>}
   </div>)}
  </details>}
  {draft.question.trim()&&<>
   <Depth value={draft.effort||'deep'} onChange={effort=>patch({effort})}/>
   <RequireCellGemma value={draft.requiredTools} onChange={requiredTools=>patch({requiredTools})}/>
  </>}
  {(parent?.requiredTools?.includes('CellGemma')||!!draft.toolsUsed?.length)&&<label className="tool-choice">
   <input type="checkbox" checked={!!draft.toolsUsed?.includes('CellGemma')} onChange={e=>patch({toolsUsed:e.target.checked?['CellGemma']:[]})}/>
   <span>CellGemma was used for this finding<small>Check the actual run before publishing. Readers will see this as self-reported.</small></span>
  </label>}
  {(edit||draft.report||missing.has('report'))&&(edit||missing.has('report')?<div className="field">
   <label htmlFor="draft-report">Full research report (optional)</label>
   <textarea id="draft-report" rows={8} maxLength={maxReport} value={draft.report||''} onChange={e=>patch({report:e.target.value})} placeholder="Include the evidence, contrasting results and search log. Refer to your sources by number, such as [1]."/>
   <small>{(draft.report||'').length.toLocaleString('en-US')} of 24,000 characters · Visible to readers</small>
  </div>:<details className="full-report"><summary>Full research report <ChevronDown size={16}/></summary><p>{draft.report}</p></details>)}
  <div className="citation-review"><strong>Sources</strong>
  {draft.sources.length>maxSources&&<small role="alert">Keep up to {maxSources} references. Check the citation numbers after editing.</small>}
  {draft.sources.map((src,i)=>{
   const ref=source(src)
   return <div key={i} className="sourceinput">
    {sourceFields&&<div className="inline"><input aria-label={'Source '+(i+1)} value={src} maxLength={620} placeholder="Study link, DOI or PubMed ID" onChange={e=>patch({sources:draft.sources.map((s,j)=>i===j?e.target.value:s)})}/>{draft.sources.length>1&&<button className="bare" aria-label="Remove source" onClick={()=>patch({sources:draft.sources.filter((_,k)=>k!==i)})}><Trash2 size={17}/></button>}</div>}
    {ref&&<a className="textbtn source-ref" href={ref.url} target="_blank" rel="noopener noreferrer nofollow ugc"><span>[{i+1}] {ref.label}</span><ExternalLink size={15}/></a>}
   </div>
  })}
  {practice&&notDone.has('sources')&&<button className="textbtn" onClick={()=>patch({sources:[...draft.sources.filter(s=>source(s)&&s!==practice.sampleSource),practice.sampleSource].slice(0,maxSources)})}>Use sample source</button>}
  {sourceFields&&draft.sources.length<maxSources&&<button className="textbtn" onClick={()=>patch({sources:[...draft.sources,'']})}><Plus size={16}/>Add a source</button>}
  </div>
  {!quick&&!synthesis&&(edit||missing.has('category'))&&<details className="classify" open={missing.has('category')||undefined}><summary>{draft.kind} · {draft.topic} · {draft.basis}</summary>
   <div className="rowfields"><div className="field"><label>{parent?'How it relates':'Contribution'}<Choice label="Contribution type" items={parent?replies:kinds} value={draft.kind} change={kind=>patch({kind})}/></label></div><div className="field"><label>Topic<Choice label="Research topic" items={available} value={draft.topic} change={topic=>patch({topic})}/></label></div></div>
   {parent&&relationHelp[draft.kind]&&<small className="challenge-note">{relationHelp[draft.kind]}</small>}
   <div className="field"><label>Evidence used<Choice label="Evidence used" items={bases} value={draft.basis} change={basis=>patch({basis})}/></label></div>
  </details>}
  {forcedAI&&answer&&<details className="original"><summary>Original reply</summary><p>{answer}</p></details>}
  <details className="classify ai-details">
   <summary><span>AI details {reported(draft)?'· '+reported(draft):'(optional)'}</span></summary>
   <div className="rowfields">
    <div className="field"><label htmlFor="used-model">Model used</label><input id="used-model" autoComplete="off" maxLength={64} placeholder="Leave blank if unknown" value={draft.modelUsed||''} onChange={e=>patch({modelUsed:e.target.value})}/></div>
    <div className="field"><label htmlFor="used-effort">Reasoning effort</label><span className="choice"><select id="used-effort" value={draft.effortUsed||''} onChange={e=>patch({effortUsed:e.target.value})}><option value="">Not specified</option>{effortOptions.map(x=><option key={x}>{x}</option>)}</select><ChevronDown size={16}/></span></div>
   </div>
   <small>Readers can see these settings. Only include what you know was used for this answer.</small>
   {draft.modelUsed?.trim()&&!parseModel(draft.modelUsed)&&<small role="alert">Use only a model name or leave it blank.</small>}
   {(draft.modelUsed||draft.effortUsed)&&<button type="button" className="textbtn" onClick={()=>patch({modelUsed:'',effortUsed:''})}>Clear AI details</button>}
  </details>
  <div className="review-sign">
   {(forcedAI||!!reported(draft))&&<small className="inline"><Sparkles size={15}/>AI-assisted · {kindLabel(draft.kind)}</small>}
   {member&&<small>Published as Contributor. Keep personal details and medical advice out of your post.</small>}
   {!member&&<small>Sign in to publish. Your draft stays here for review.</small>}
 {!practice&&<PolicyLinks/>}
   {msg}
   <div className="review-actions">
   {member?<button className="btn primary" onClick={publish} disabled={busy}>{busy?'Publishing…':synthesis?'Publish synthesis':'Publish finding'}</button>:<a className="btn primary" href={signIn} onClick={()=>remember()} target="_top">Sign in to publish</a>}
   <button className="textbtn" disabled={busy} onClick={back}>{forcedAI?'Back':'Ask AI'}</button>
   {updated&&<button className="bare discard" aria-label="Discard draft" title="Discard draft" disabled={busy} onClick={clear}><Trash2 size={17}/></button>}
   </div>
  </div>
 </>}
 </Modal>
}
