'use client'
import {useState} from 'react'
import {reported} from '@/lib/workload'
import {usePractice} from './practice'
import {BookOpen,Link2,GitFork,FlaskConical,ChartNoAxesCombined,FileText,Lightbulb,Plus,Scale,BookOpenCheck,Sparkles,Microscope,GitBranch,Check,CircleHelp,Download,ChevronDown,ExternalLink} from 'lucide-react'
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
   {a.signIn?<button className="take" onClick={()=>a.open(n)}>{task?'View question':'Read finding'}</button>:<button className="take" onClick={()=>n.question?a.write(n):a.ask(n)}>{!n.question?'Add follow-up question':answerCount?'Answer this question':'Help answer'}</button>}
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
function Branches({node,all,chosen,a,level}:{node:Note,all:Note[],chosen:Note,a:Actions,level:number}){
 const children=all.filter(x=>x.parent===node.id)
 const current=node.id===chosen.id
 const label=isTask(node)?'Question':node.kind==='Synthesis'?'Synthesis':'Finding'
 const embedded=live(node)&&!isTask(node)&&!!node.question.trim()
 const renderChildren=(rows:Note[],depth:number)=>rows.length>0&&<ul className={depth>=4?'flat':''}>
  {rows.map(c=><Branches key={c.id} node={c} chosen={chosen} all={all} a={a} level={depth+1}/>)}
 </ul>
 return <li><button className={'treeitem '+(current?'selected':'')} aria-current={current?'page':undefined} onClick={()=>a.open(node)}>
  <span><b>{label}{current?' · You’re here':''}</b><span>{node.title}</span></span>
 </button>
 {embedded?<ul className={level>=4?'flat':''}>
  <li><button className="treeitem tree-question" onClick={()=>a.open(node,'question')}>
   <span><b>Question</b><span>{node.question}</span></span>
  </button>
  {renderChildren(children.filter(x=>!isTask(x)),level+1)}</li>
  {children.filter(isTask).map(c=><Branches key={c.id} node={c} chosen={chosen} all={all} a={a} level={level+1}/>)}
 </ul>:renderChildren(children,level)}
 </li>
}
function SourceList({n}:{n:Note}){
 return <div className="sources">{n.sources.map((s,i)=><a href={s.url} target="_blank" key={s.url} rel="noreferrer noopener nofollow ugc"><span>[{i+1}] {s.label}</span><ExternalLink size={16}/></a>)}</div>
}
function FollowUp({row,total,a}:{row:Note,total:number,a:Actions}){
 return <div className="follow-up">
  <div><div className="eyebrow">Follow-up question</div>
   <button className="follow-title" onClick={()=>a.open(row,isTask(row)?undefined:'question')}>{row.question}</button>
   <div className="follow-meta">{effortLabel(row.effort)} · {total?count(total,'finding'):'No findings yet'}<RequiredBadge tools={row.requiredTools}/></div>
  </div>
  <button className="btn small" onClick={()=>total?a.open(row,isTask(row)?undefined:'question'):a.write(row)}>{total?'Explore':'Help answer'}</button>
 </div>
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
   return text?<section key={key}><h2>{label}</h2><p>{text}</p></section>:null
  })}
 </div>:<>
 <div className="articlebody">{n.body.split(/\\n\\n|\n\n/).map((text,i)=><p key={i}>{text}</p>)}</div>
 {n.limitation&&<section className="limits"><h3>What remains uncertain</h3><p>{n.limitation}</p></section>}
 {n.report&&<details className="full-report"><summary>Full research report <ChevronDown size={18}/></summary><p>{n.report}</p></details>}
 </>}
 </>
}
export function Detail({n,all,a,act,admin}:{n:Note,all:Note[],a:Actions,act:(name:string)=>void,admin:boolean}){
 const practice=usePractice()
 const path=chainFor(n,all),root=path.find(x=>!x.parent)??path[0],above=path.find(x=>x.id===n.parent),children=path.filter(x=>x.parent===n.id&&live(x))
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
 function followUps(parent:Note){
  const posted=questions.get(parent.id)??[]
  const rows=parent!==n&&parent.question.trim()?[parent,...posted]:posted
  return rows.map(row=><FollowUp key={row.id} row={row} total={counts.get(row.id)??0} a={a}/>)
 }
 const syntheses=children.filter(x=>x.kind==='Synthesis')
 const inputs=(n.inputs||[]).map(id=>path.find(x=>x.id===id)).filter((x):x is Note=>!!x)
 const choices=n.question?answers:evidenceFor(n,all)
 const task=isTask(n)
 const synthesis=live(n)&&!a.signIn&&choices.length>=2?<button className="textbtn" onClick={()=>a.synthesize(n)}><GitFork size={16}/>Compare findings</button>:null
 return <div className="grid detail">
 <article className="article">
 <div className="entry-top">{task&&<Badge kind={effortLabel(n.effort)}/>}<span className="topic">{n.topic}</span><span className="date">{date(n.created)}</span>
 <button className="bare share" title="Copy link" aria-label="Copy link" onClick={()=>a.share(n)}><Link2 size={20}/></button></div>
 <div className="eyebrow entry-role">{task?'Research question':n.kind==='Synthesis'?'Synthesis':'Finding'}</div>
 <h1>{n.title}</h1>
 {task&&<RequiredBadge tools={n.requiredTools}/>}
 <ToolDisclosure tools={n.toolsUsed}/>
 {live(n)?<>
 <div className="by"><Byline n={n}/><span>{n.basis}</span><span>Not peer reviewed</span>{reported(n)&&<span className="reported-ai">Contributor reported · {reported(n)}</span>}</div>
 <div role="note" className="care-note"><strong>This is not medical advice.</strong> Talk to a qualified healthcare professional before making decisions about your care.</div>
 {above&&<button className="context previous" onClick={()=>a.open(above)}><GitBranch size={18}/><span>{task?'Follows':'Linked to'} <b>{above.title}</b>{n.kind==='Challenges'&&<small className="challenge-note">{relationHelp[n.kind]}</small>}</span></button>}
 {!task&&<FindingText key={n.id} n={n}/>}
 <Related label="Contributions used in this synthesis" rows={inputs} a={a}/>
 {!!n.sources.length&&<><h3 className="sourcetitle"><BookOpen size={19}/>Sources</h3><SourceList n={n}/></>}
 <section id="research-question" tabIndex={-1} className="questionbox">
 {n.question&&!task&&<><span className="eyebrow">Follow-up question · {effortLabel(n.effort)}</span><h2>{n.question}</h2><RequiredBadge tools={n.requiredTools}/></>}
 {n.question?<p className="answer-count">{answers.length?count(answers.length,'finding'):'No findings yet.'}</p>:<h2>Where should this research go next?</h2>}
 <div className="actions">
 {a.signIn?<a className="btn primary" href={a.signIn} target="_top">Sign in to contribute</a>:<>
 {n.question&&<button className="btn primary" onClick={()=>a.write(n)}>{answers.length?'Answer this question':'Help answer'}</button>}
 {!n.question&&<button className="btn primary" onClick={()=>a.ask(n)}>Add follow-up question</button>}
 </>}
 </div></section>
 {followUps(n)}
 {answers.length>0&&<section className="comparisons"><h2>{n.question?'Findings for this question':'Related findings'}</h2>
 {answers.map(x=><article key={x.id} className="response">
 <div className="response-head"><Byline n={x}/></div>
 <ToolDisclosure tools={x.toolsUsed}/>
 {reported(x)&&<small className="reported-ai">Contributor reported · {reported(x)}</small>}
 <button onClick={()=>a.open(x)}>{x.title}</button>
 {x.plainResult?<p>{x.plainResult}</p>:x.body!==x.title&&<p>{x.body.split(/\n\n/)[0]}</p>}
 {x.plainLimits?<small>{x.plainLimits}</small>:x.limitation&&<small>{x.limitation}</small>}
 <div className="response-foot"><button className="textbtn" onClick={()=>a.open(x)}>Open finding · {count(x.sources.length,'source')}</button></div>
 {followUps(x)}
 </article>)}
 {n.question&&synthesis&&<div className="actions">{synthesis}</div>}
 </section>}
 {!!syntheses.length&&<section className="comparisons"><h2>Syntheses</h2>
 {syntheses.map(x=><article key={x.id} className="response">
  <button onClick={()=>a.open(x)}>{x.title}</button>
  {followUps(x)}
 </article>)}</section>}
 {n.question&&!a.signIn&&<button className="textbtn add-follow-up" onClick={()=>a.ask(n)}><Plus size={16}/>Add follow-up question</button>}
 {!a.signIn&&(n.mine||admin)&&<div className="actions manage">{n.mine&&<button className="textbtn" onClick={()=>act('withdraw')}>Withdraw my post</button>}{admin&&<button className="textbtn" onClick={()=>act('remove')}>Remove as moderator</button>}</div>}
 </>:<p>The original text is unavailable. You can still read related contributions.</p>}
 </article>
 <aside className="rail"><section className="panel chain" id="chain">
 <h3><GitFork size={21} color="var(--green)"/>Related research</h3>
 {live(n)&&<button className="textbtn" onClick={()=>a.graph(n)}><GitFork size={16}/>View graph</button>}
 <ul className="tree"><Branches node={root} all={path} chosen={n} a={a} level={0}/></ul>
 {!n.question&&synthesis}
 </section><div className="arch"><a href={(practice?'#practice-vault':'/vault')+'?chain='+n.id} download className="textbtn"><Download size={17}/>Export to Obsidian</a></div><div className="railnote">Several findings can rely on the same study. Check the original sources.</div></aside>
 </div>
}
