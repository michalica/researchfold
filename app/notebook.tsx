'use client'
import {useState} from 'react'
import {reported} from '@/lib/workload'
import {usePractice} from './practice'
import {ArrowRight,BookOpen,Link2,GitFork,FlaskConical,ChartNoAxesCombined,FileText,Lightbulb,Plus,Scale,BookOpenCheck,Sparkles,Microscope,GitBranch,Check,CircleHelp,Download,ChevronDown,ExternalLink} from 'lucide-react'
import {RequiredBadge,ToolDisclosure} from './tool-requirement'
import {hasPlain,plainFields,kindLabel,relationHelp,type Note,chainIndex,chainFor,directAnswers,effortLabel,evidenceFor,isTask,isAnswer} from '@/lib/model'
export type Actions={
 graph:(n:Note)=>void
 signIn:string|null
 ask:(n:Note|null)=>void,synthesize:(n:Note)=>void,open:(n:Note,target?:"chain"|"question")=>void,write:(n:Note|null,manual?:boolean)=>void,share:(n:Note)=>void
}
export const live=(n:Note)=>n.status==='published'
export const count=(n:number,s:string)=>n+' '+(n===1?s:s==='entry'?'entries':s+'s')
export function date(t:number){return new Date(t).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'})}
export const colors:Record<string,string>={'Quick research':'orange','Deep research':'purple','Quick answer':'blue','Synthesis':'green','Analysis':'green','Study summary':'blue','Hypothesis':'purple','Challenges':'orange','Extends':'green','Supports':'green','Replicates':'blue','Method':'purple'}
export function KindIcon({kind,size=15}:{kind:string,size?:number}){
 const I=kind==='Quick research'?CircleHelp:kind==='Synthesis'?GitFork:kind==='Deep research'?Microscope:kind==='Hypothesis'?Lightbulb:kind==='Challenges'?Scale:kind==='Study summary'?BookOpen:kind==='Analysis'?ChartNoAxesCombined:kind==='Extends'?GitBranch:kind==='Supports'?Check:kind==='Replicates'?BookOpenCheck:FlaskConical
 return <I size={size} strokeWidth={2}/>
}
export function Badge({kind}:{kind:string}){return <span title={relationHelp[kind]} className={'badge '+(colors[kind]||'gray')}><KindIcon kind={kind}/>{kindLabel(kind)}</span>}
function tile(n:Note){
 if(isTask(n))return -1
 return ['MRI & imaging','Hand function','Myelin repair','Biomarkers','Treatment','Progression'].indexOf(n.topic)
}
export function Byline({n}:{n:Note}){
 return <span className="byline">{n.original?<img src="/favicon.svg" height="19" width="19" alt=""/>:<span className="av">{n.alias.slice(0,1).toUpperCase()}</span>}<b>{n.alias}</b>{n.assisted&&<span className={n.viaMcp?'assisted agent':'assisted'} title={n.viaMcp?'Published directly by an agent via MCP':'AI-assisted'}><Sparkles size={14}/> {n.viaMcp?'Agent via MCP':'AI-assisted'}</span>}</span>
}
export function Entry({n,all,a,mode,spaceLink}:{n:Note,all:Note[],a:Actions,mode:string,spaceLink?:React.ReactNode}){
 const practice=usePractice()
 const qs=mode==='questions',length=n.card?.chain??chainFor(n,all).filter(live).length,ext=length-1
 const refs=new Set(n.sources.map(s=>s.url))
 const t=tile(n),task=qs||isTask(n),answers=n.card?[]:directAnswers(n,all)
 const answerCount=n.card?.answers??answers.length
 return <article className="entry">
  {spaceLink}
  <div className="entry-top">{task?<Badge kind={effortLabel(n.effort)}/>:<Badge kind={n.kind}/>}<span className="topic">{n.topic}</span><span className="date">{date(n.created)}</span></div>
  <RequiredBadge tools={n.requiredTools}/>
  <a className="summary"  href={practice?.link('/?finding='+n.id)??'/?finding='+n.id} onClick={e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();a.open(n)}}}>
   <div><h2>{qs?n.question:n.title}</h2>{task?<p>{count(answerCount,'finding')}{answerCount>0?' · '+count(n.card?.links??new Set(answers.flatMap(a=>a.sources.map(s=>s.url))).size,'distinct link'):''}{!isTask(n)?' · '+n.title:''}</p>:<p>{n.plainResult||n.body.split('\n')[0]}</p>}</div>
   {!qs&&t>=0&&<div className={'tile t'+t} aria-hidden="true"/>}
  </a>
  <div className="meta"><Byline n={n}/>{!!refs.size&&<button className="source-count" onClick={()=>a.open(n)}><FileText size={16}/>{count(refs.size,'source')}</button>}
   {!task&&ext>0?<button onClick={()=>a.open(n,'chain')}><GitFork size={17}/>{count(ext,'related post')}</button>:null}
   {a.signIn?<button className="take" onClick={()=>a.open(n)}>{task?'View question':'Read finding'}</button>:<button className="take" onClick={()=>n.question?a.write(n):a.ask(n)}>{n.question?'Answer question':'Ask follow-up question'}</button>}
  </div>
 </article>
}
export function Featured({all,a,space,go}:{all:Note[],a:Actions,space:string,go:(s:string)=>void}){
 const index=chainIndex(all)
 const root=all.filter(n=>live(n)&&!n.parent).map(n=>index.get(n.id)!.filter(live)).sort((a,b)=>b.length-a.length)[0]||[]
 const path:Note[]=[]
 let head:Note|undefined=root[0]
 while(head&&path.length<3){
  const current:Note=head
  path.push(current)
  head=root.find(x=>x.parent===current.id)
 }
 const active=path.length>=2
 return <aside className="rail">
 {active&&<section className="panel featured">
   <h3><GitFork size={21} color="var(--green)"/>Featured research</h3>
   <div className="timeline">{path.map((n,i)=><button onClick={()=>a.open(n)} key={n.id}>
    <span className={'node '+colors[n.kind]}><KindIcon kind={n.kind} size={16}/></span>
    <div><b className={colors[n.kind]}>{isTask(n)?effortLabel(n.effort):kindLabel(n.kind)}</b><span>{n.title}</span></div>
   </button>)}</div>
   <button className="btn full" onClick={()=>a.open(path[0],'chain')}><GitBranch size={17}/>View related research</button>
 </section>}
 <section className="panel begin">
 <h3>How to contribute</h3>
 <p>Check a fact, investigate a question or bring several findings together. Use your own AI assistant or write it yourself.</p>
 <button className="textbtn" onClick={()=>go('how')}>Read the guide</button></section>

 <div className="railnote"><strong>For education only.</strong> These notes may contain errors and do not provide medical advice.</div>
 </aside>
}
function ResearchPath({n,path,a}:{n:Note,path:Note[],a:Actions}){
 const byId=new Map(path.map(x=>[x.id,x]))
 const seen=new Set<string>()
 const parents:Note[]=[]
 let node:Note|undefined=n
 while(node&&!seen.has(node.id)){
  seen.add(node.id)
  parents.push(node)
  node=node.parent?byId.get(node.parent):undefined
 }
 const next=path.filter(x=>x.parent===n.id&&live(x)&&!seen.has(x.id))
 function step(row:Note){
  const current=row.id===n.id
  const label=!live(row)?'Unavailable':isTask(row)?'Question':row.kind==='Synthesis'?'Synthesis':'Finding'
  return <li key={row.id}><button className={'treeitem'+(current?' selected':'')} aria-current={current?'page':undefined} onClick={()=>a.open(row)}>
   <span><b>{label}{current?' · You’re here':''}</b><span>{row.title}</span></span>
  </button></li>
 }
 return <ol className="tree">
  {parents.reverse().map(step)}
  {live(n)&&!isTask(n)&&n.question&&<li><button className="treeitem tree-question" onClick={()=>a.open(n,'question')}>
   <span><b>Follow-up question</b><span>{n.question}</span></span>
  </button></li>}
  {next.map(step)}
 </ol>
}

function CitedText({text,n}:{text:string,n:Note}){
 return <>{text.split(/(\[\d+\])/).map((part,i)=>{
  if(i%2===0)return part
  const number=Number(part.slice(1,-1))
  const source=n.sources[number-1]
  return source?<a className="citation" key={i} href={source.url} target="_blank" rel="noopener noreferrer nofollow ugc"
   aria-label={'Source '+number+' · '+source.label+' (opens in a new tab)'}>{part}</a>:part
 })}</>
}
function SourceList({n}:{n:Note}){
 return <div className="sources">{n.sources.map((s,i)=><a href={s.url} target="_blank" key={s.url} rel="noreferrer noopener nofollow ugc"><span>[{i+1}] {s.label}</span><ExternalLink size={16}/></a>)}</div>
}
function AnswerCard({row,a,openCount}:{row:Note,a:Actions,openCount:number}){
 const meta=[row.sources.length?count(row.sources.length,'source'):'',openCount?count(openCount,'open question'):''].filter(Boolean)
 return <button className="answer-card" onClick={()=>a.open(row)}>
  <Byline n={row}/>
  <strong>{row.title}</strong>
  <span className="answer-footer">
   <span>{meta.join(' · ')}</span>
   <span className="read-link">{row.kind==='Synthesis'?'Read synthesis':'Read finding'} <ArrowRight size={17}/></span>
  </span>
 </button>
}
function Related({label,rows,a}:{label:string,rows:Note[],a:Actions}){
 if(!rows.length)return null
 return <section className="follow"><h3>{label}</h3>{rows.map(x=><button key={x.id} onClick={()=>a.open(x)}><b>{x.title}</b></button>)}</section>
}
function FindingText({n}:{n:Note}){
 const [details,setDetails]=useState(false)
 const available=hasPlain(n)
 return <>
 {available&&<div className="reading-mode" role="group" aria-label="Reading mode">
  <button type="button" aria-pressed={!details} onClick={()=>setDetails(false)}>Plain English</button>
  <button type="button" aria-pressed={details} onClick={()=>setDetails(true)}>Research details</button>
 </div>}
 {available&&!details?<div className="plain-reading">
  {plainFields.map(([key,label])=>{
   const text=n[key]||(key==='plainResult'?n.body:key==='plainLimits'?n.limitation:'')
   return text?<section key={key}><h2>{label}</h2><p><CitedText text={text} n={n}/></p></section>:null
  })}
 </div>:<>
 <div className="articlebody">{n.body.split(/\\n\\n|\n\n/).map((text,i)=><p key={i}><CitedText text={text} n={n}/></p>)}</div>
 {n.limitation&&<section className="limits"><h3>What remains uncertain</h3><p><CitedText text={n.limitation} n={n}/></p></section>}
 </>}
 {n.report&&<details className="full-report"><summary>Full research report <ChevronDown size={18}/></summary><p><CitedText text={n.report} n={n}/></p></details>}
 </>
}
export function Detail({n,all,a,act,admin}:{n:Note,all:Note[],a:Actions,act:(name:string)=>void,admin:boolean}){
 const practice=usePractice()
 const path=chainFor(n,all).filter(x=>x.space===n.space),above=path.find(x=>x.id===n.parent),children=path.filter(x=>x.parent===n.id&&live(x))
 const answers=directAnswers(n,all)
 // A follow-up can be embedded in an answer or posted separately.
 const counts=new Map<string,number>()
 const questions=new Map<string,Note[]>()
 for(const row of path){
  if(!row.parent||!live(row)||row.space!==n.space)continue
  if(isAnswer(row))counts.set(row.parent,(counts.get(row.parent)??0)+1)
  if(isTask(row)&&row.question.trim()){
   const siblings=questions.get(row.parent)??[]
   siblings.push(row)
   questions.set(row.parent,siblings)
  }
 }
 function card(row:Note){
  const followUps=questions.get(row.id)??[]
  const openCount=Number(!!row.question.trim()&&!counts.has(row.id))+followUps.filter(q=>!counts.has(q.id)).length
  return <AnswerCard key={row.id} row={row} openCount={openCount} a={a}/>
 }
 const additional=questions.get(n.id)??[]
 const syntheses=children.filter(x=>x.kind==='Synthesis')
 const inputs=(n.inputs||[]).map(id=>path.find(x=>x.id===id)).filter((x):x is Note=>!!x)
 const choices=n.question?answers:evidenceFor(n,all)
 const task=isTask(n)
 const synthesis=live(n)&&!a.signIn&&choices.length>=2?<button className="textbtn" onClick={()=>a.synthesize(n)}><GitFork size={16}/>Compare findings</button>:null
 return <div className="grid detail">
 <article className="article" key={n.id}>
 <div className="entry-top">{task&&<Badge kind={effortLabel(n.effort)}/>}<span className="topic">{n.topic}</span><span className="date">{date(n.created)}</span>
 <button className="bare share" title="Copy link" aria-label="Copy link" onClick={()=>a.share(n)}><Link2 size={20}/></button></div>
 <div className="eyebrow entry-role">{task?'Research question':n.kind==='Synthesis'?'Synthesis':'Finding'}</div>
 <h1>{n.title}</h1>
 {task&&<RequiredBadge tools={n.requiredTools}/>}
 <ToolDisclosure tools={n.toolsUsed}/>
 {live(n)?<>
 <div className="by"><Byline n={n}/><span>{n.basis}</span><span>Not peer reviewed</span>{reported(n)&&<span className="reported-ai">Contributor reported · {reported(n)}</span>}</div>
 <div role="note" className="care-note"><strong>This is not medical advice.</strong> Talk to a qualified healthcare professional before making decisions about your care.</div>
 {above&&<button className="context previous" onClick={()=>a.open(above)}><GitBranch size={18}/><span>{task?'Follows':'Builds on'} <b>{above.title}</b>{n.kind==='Challenges'&&<small className="challenge-note">{relationHelp[n.kind]}</small>}</span></button>}
 {!task&&<FindingText key={n.id} n={n}/>}
 <Related label="Contributions used in this synthesis" rows={inputs} a={a}/>
 {!!n.sources.length&&<details className="full-report source-list">
  <summary><span className="inline"><BookOpen size={18}/>Sources ({n.sources.length})</span><ChevronDown size={18}/></summary>
  <SourceList n={n}/>
 </details>}
 <section id="research-question" tabIndex={-1} className="questionbox">
 {n.question&&!task&&<><span className="eyebrow">Follow-up question · {effortLabel(n.effort)}</span><h2>{n.question}</h2><RequiredBadge tools={n.requiredTools}/></>}
 {n.question?<p className="answer-count">{answers.length?count(answers.length,'finding'):'No findings yet.'}</p>:<h2>Where should this research go next?</h2>}
 <div className="actions">
 {a.signIn?<a className="btn primary" href={a.signIn} target="_top">Sign in to contribute</a>:<>
 {n.question&&<button className="btn primary" onClick={()=>a.write(n)}>Answer question</button>}
 <button className={n.question?'textbtn':'btn primary'} onClick={()=>a.ask(n)}><Plus size={16}/>{n.question?'Ask another question':'Ask follow-up question'}</button>
 </>}
 </div></section>
 {answers.length>0&&<section className="comparisons"><h2>{n.question?'Findings for this question':'Related findings'}</h2>
 {answers.map(card)}
 {n.question&&synthesis&&<div className="actions">{synthesis}</div>}
 </section>}
 {!!syntheses.length&&<section className="comparisons"><h2>Syntheses</h2>{syntheses.map(card)}</section>}
 {!!additional.length&&<section className="comparisons"><h2>Other questions</h2>
 {additional.map(q=><button key={q.id} className="answer-card" onClick={()=>a.open(q)}>
  <strong>{q.question}</strong>
  <span className="answer-footer"><span>{effortLabel(q.effort)} · {count(counts.get(q.id)??0,'finding')}</span><span className="read-link">View question <ArrowRight size={17}/></span></span>
  <RequiredBadge tools={q.requiredTools}/>
 </button>)}</section>}
 {!a.signIn&&(n.mine||admin)&&<div className="actions manage">{n.mine&&<button className="textbtn" onClick={()=>act('withdraw')}>Withdraw my post</button>}{admin&&<button className="textbtn" onClick={()=>act('remove')}>Remove as moderator</button>}</div>}
 </>:<p>The original text is unavailable. You can still read related contributions.</p>}
 </article>
 <aside className="rail"><section className="panel chain" id="chain">
 <h3><GitFork size={21} color="var(--green)"/>Research path</h3>
 {live(n)&&<button className="textbtn" onClick={()=>a.graph(n)}><GitFork size={16}/>View graph</button>}
 <ResearchPath n={n} path={path} a={a}/>
 {!n.question&&synthesis}
 </section><div className="arch"><a href={(practice?'#practice-vault':'/vault')+'?chain='+n.id} download className="textbtn"><Download size={17}/>Export to Obsidian</a></div><div className="railnote">Several findings can rely on the same study. Check the original sources.</div></aside>
 </div>
}
