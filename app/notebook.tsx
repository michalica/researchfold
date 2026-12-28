'use client'
import {SizeTag} from './workload'
import {entrySize,workSize,questionSize,defaultSelection,reported,type Size} from '@/lib/workload'
import {usePractice} from './practice'
import {Bookmark,BookOpen,Link2,GitFork,FlaskConical,ChartNoAxesCombined,FileText,Lightbulb,Plus,Scale,BookOpenCheck,Sparkles,Microscope,GitBranch,Check,CircleHelp,Download,ChevronDown,ExternalLink} from 'lucide-react'
import {RequiredBadge,ToolDisclosure} from './tool-requirement'
import {kindLabel,nextWork,relationHelp,type Note,chainIndex,chainFor,directAnswers,effortLabel,evidenceFor,isTask,isAnswer} from '@/lib/model'
export type Actions={
 graph:(n:Note)=>void
 signIn:string|null
 ask:(n:Note|null)=>void,synthesize:(n:Note)=>void,open:(n:Note,chain?:boolean)=>void,save:(n:Note)=>void,write:(n:Note|null,manual?:boolean)=>void,share:(n:Note)=>void,saved:string[]
}
export const live=(n:Note)=>n.status==='published'
export const count=(n:number,s:string)=>n+' '+(n===1?s:s==='entry'?'entries':s+'s')
export function date(t:number){return new Date(t).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'})}
export const colors:Record<string,string>={'Quick research':'orange','Deep research':'purple','Quick answer':'blue','Synthesis':'green','Analysis':'green','Study summary':'blue','Hypothesis':'purple','Challenges':'orange','Extends':'green','Supports':'green','Replicates':'blue','Method':'purple'}
export function KindIcon({kind,size=15}:{kind:string,size?:number}){
 const I=kind==='Quick research'?CircleHelp:kind==='Synthesis'?GitFork:kind==='Deep research'?Microscope:kind==='Hypothesis'?Lightbulb:kind==='Challenges'?Scale:kind==='Study summary'?BookOpen:kind==='Analysis'?ChartNoAxesCombined:kind==='Extends'?GitBranch:kind==='Supports'?Check:kind==='Replicates'?BookOpenCheck:FlaskConical
 return <I size={size} strokeWidth={2}/>
}
export function Badge({kind,size}:{kind:string,size?:Size}){return <span title={relationHelp[kind]} className={'badge '+(colors[kind]||'gray')}><KindIcon kind={kind}/>{kindLabel(kind)}<SizeTag size={size}/></span>}
function tile(n:Note){
 if(isTask(n))return -1
 return ['MRI & imaging','Hand function','Myelin repair','Biomarkers','Treatment','Progression'].indexOf(n.topic)
}
export function Save({n,a}:{n:Note,a:Actions}){
 const b=a.saved.includes(n.id)
 return <button aria-pressed={b} aria-label={b?'Remove bookmark':'Save finding'} title={b?'Remove bookmark':'Save finding'} className={'bare bookmark '+(b?'has':'')} onClick={()=>a.save(n)}><Bookmark size={20} fill={b?'currentColor':'none'}/></button>
}
export function Byline({n}:{n:Note}){
 return <span className="byline">{n.original?<img src="/favicon.svg" height="19" width="19" alt=""/>:<span className="av">{n.alias.slice(0,1).toUpperCase()}</span>}<b>{n.alias}</b>{n.assisted&&<span className={n.viaMcp?'assisted agent':'assisted'} title={n.viaMcp?'Published directly by an agent via MCP':'AI-assisted'}><Sparkles size={14}/> {n.viaMcp?'Agent via MCP':'AI-assisted'}</span>}</span>
}
export function Entry({n,all,a,mode,spaceLink}:{n:Note,all:Note[],a:Actions,mode:string,spaceLink?:React.ReactNode}){
 const practice=usePractice()
 const qs=mode==='questions',group=mode==='chains',branch=n.card?[]:chainFor(n,all).filter(live),length=n.card?.chain??branch.length,ext=length-1
 const refs=new Set((group?branch:[n]).flatMap(b=>b.sources.map(s=>s.url)))
 const t=tile(n),task=qs||isTask(n),answers=n.card?[]:directAnswers(n,all)
 const answerCount=n.card?.answers??answers.length
 return <article className="entry">
  {spaceLink}
  <div className="entry-top">{task&&!group?<Badge kind={effortLabel(n.effort)} size={questionSize(n.effort)}/>:group?<span className="badge green"><GitFork size={15}/>Research chain</span>:<Badge kind={n.kind} size={entrySize(n,all)}/>}<span className="topic">{n.topic}</span><span className="date">{date(n.created)}</span><Save n={n} a={a}/></div>
  <RequiredBadge tools={n.requiredTools}/>
  <a className="summary"  href={practice?.link('/?finding='+n.id)??'/?finding='+n.id} onClick={e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();a.open(n,group)}}}>
   <div><h2>{qs?n.question:n.title}</h2>{task?<p>{count(answerCount,'finding')}{answerCount>0?' · '+count(n.card?.links??new Set(answers.flatMap(a=>a.sources.map(s=>s.url))).size,'distinct link'):''}{!isTask(n)?' · '+n.title:''}</p>:<p>{n.body.split('\n')[0]}</p>}</div>
   {!qs&&t>=0&&<div className={'tile t'+t} aria-hidden="true"/>}
  </a>
  <div className="meta"><Byline n={n}/>{!!refs.size&&<button className="source-count" onClick={()=>a.open(n)}><FileText size={16}/>{count(refs.size,'source')}</button>}
   {!task&&(group||ext>0)?<button onClick={()=>a.open(n,true)}><GitFork size={17}/>{count(length,'entry')} in chain</button>:null}
   {a.signIn?<button className="take" onClick={()=>a.open(n,group)}>{group?'View chain':task?'View question':'Read finding'}</button>:<button className="take" onClick={()=>n.question?a.write(n):a.ask(n)}>{!n.question?'Ask a question':answerCount?'Add a finding':'Help answer'}</button>}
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
   <h3><GitFork size={21} color="var(--green)"/>Featured chain</h3>
   <div className="timeline">{path.map((n,i)=><button onClick={()=>a.open(n)} key={n.id}>
    <span className={'node '+colors[n.kind]}><KindIcon kind={n.kind} size={16}/></span>
    <div><b className={colors[n.kind]}>{isTask(n)?effortLabel(n.effort):kindLabel(n.kind)}</b><span>{n.title}</span></div>
   </button>)}</div>
   <button className="btn full" onClick={()=>a.open(path[0],true)}><GitBranch size={17}/>View full chain</button>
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
 return <li><button className={'treeitem '+(node.id===chosen.id?'selected':'')} onClick={()=>a.open(node)}>
  <span className={'node '+colors[node.kind]}><KindIcon kind={node.kind} size={15}/></span>
  <span><b className={colors[node.kind]}>{isTask(node)?effortLabel(node.effort):kindLabel(node.kind)}</b><span>{node.title}</span></span>
 </button>{!!children.length&&<ul className={level>=3?'flat':''}>{children.map(c=><Branches key={c.id} node={c} chosen={chosen} all={all} a={a} level={level+1}/>)}</ul>}</li>
}
function SourceList({n}:{n:Note}){
 return <div className="sources">{n.sources.map((s,i)=><a href={s.url} target="_blank" key={s.url} rel="noreferrer noopener nofollow ugc"><span>[{i+1}] {s.label}</span><ExternalLink size={16}/></a>)}</div>
}
function Related({label,rows,a}:{label:string,rows:Note[],a:Actions}){
 if(!rows.length)return null
 return <section className="follow"><h3>{label}</h3>{rows.map(x=><button key={x.id} onClick={()=>a.open(x)}><Badge kind={isTask(x)?effortLabel(x.effort):x.kind}/><b>{x.title}</b></button>)}</section>
}
export function Detail({n,all,a,act,admin}:{n:Note,all:Note[],a:Actions,act:(name:string)=>void,admin:boolean}){
 const practice=usePractice()
 const path=chainFor(n,all),root=path.find(x=>!x.parent)??path[0],above=path.find(x=>x.id===n.parent),children=path.filter(x=>x.parent===n.id&&live(x))
 const answers=directAnswers(n,all)
 const links=new Set(answers.flatMap(x=>x.sources.map(s=>s.url)))
 const inputs=(n.inputs||[]).map(id=>path.find(x=>x.id===id)).filter((x):x is Note=>!!x)
 const choices=evidenceFor(n,all)
 const canSynthesize=choices.length>=2
 const guidance=nextWork(n,all)
 const task=isTask(n)
 return <div className="grid detail">
 <article className="article">
 <div className="entry-top"><Badge kind={task?effortLabel(n.effort):n.kind} size={entrySize(n,all)}/><span className="topic">{n.topic}</span><span className="date">{date(n.created)}</span>
 <button className="bare share" title="Copy link" aria-label="Copy link" onClick={()=>a.share(n)}><Link2 size={20}/></button>{live(n)&&<Save n={n} a={a}/>}</div>
 <h1>{n.title}</h1>
 {task&&<RequiredBadge tools={n.requiredTools}/>}
 <ToolDisclosure tools={n.toolsUsed}/>
 {live(n)?<>
 <div className="by"><Byline n={n}/><span>{n.basis}</span><span>Not peer reviewed</span>{reported(n)&&<span className="reported-ai">Contributor reported · {reported(n)}</span>}</div>
 <div role="note" className="care-note"><strong>This is not medical advice.</strong> Talk to a qualified healthcare professional before making decisions about your care.</div>
 {above&&<button className="context previous" onClick={()=>a.open(above)}><GitBranch size={18}/><span>{task?'Follows':'Linked to'} <b>{above.title}</b>{n.kind==='Challenges'&&<small className="challenge-note">{relationHelp[n.kind]}</small>}</span></button>}
 {!task&&<div className="articlebody">{n.body.split(/\\n\\n|\n\n/).map((text,i)=><p key={i}>{text}</p>)}</div>}
 {n.limitation&&!task&&<section className="limits"><h3>What remains uncertain</h3><p>{n.limitation}</p></section>}
 {n.report&&<details className="full-report"><summary>Full research report <ChevronDown size={18}/></summary><p>{n.report}</p></details>}
 <Related label="Contributions used in this synthesis" rows={inputs} a={a}/>
 {!!n.sources.length&&<><h3 className="sourcetitle"><BookOpen size={19}/>Sources</h3><SourceList n={n}/></>}
 <section className="questionbox">
 {n.question&&!task&&<><span className="eyebrow">Question · {effortLabel(n.effort)} <SizeTag size={questionSize(n.effort)}/></span><h2>{n.question}</h2><RequiredBadge tools={n.requiredTools}/></>}
 {n.question?<p className="answer-count">{count(answers.length,'finding')} · {count(links.size,'distinct source link')} · Open for more findings</p>:<h2>Where should this research go next?</h2>}
 {guidance.synthesisReason&&<p className="synthesis-note">{guidance.work==='synthesis'&&<b>{guidance.synthesisPriority==='high'?'High priority for synthesis. ':guidance.synthesisPriority==='low'?'Optional comparison. ':'Suggested synthesis. '}</b>}{guidance.synthesisReason}</p>}
 <div className="actions">
 {a.signIn?<a className="btn primary" href={a.signIn} target="_top">Sign in to contribute</a>:<>
 {n.question&&<button className="btn primary" onClick={()=>a.write(n)}>{answers.length?'Add a finding':'Help answer'}</button>}
 <button className={'btn '+(!n.question?'primary':'')} onClick={()=>a.ask(n)}>Ask a question</button>
 {canSynthesize&&<button className="textbtn" aria-label="Synthesize findings" onClick={()=>a.synthesize(n)}><GitFork size={16}/>Synthesize findings <SizeTag size={workSize(n,all,guidance.suggestedInputs??defaultSelection(n,choices))}/></button>}
 </>}
 </div></section>
 {answers.length>0&&<section className="comparisons"><h3>{answers.length>1?'Compare findings':'Finding'}</h3>
 {answers.length>1&&<small>Different links may describe the same study. Check which data each finding uses.</small>}
 {answers.map(x=><article key={x.id} className="response">
 <div className="response-head"><Badge kind={x.kind} size={entrySize(x,all)}/><Byline n={x}/></div>
 <ToolDisclosure tools={x.toolsUsed}/>
 {reported(x)&&<small className="reported-ai">Contributor reported · {reported(x)}</small>}
 <button onClick={()=>a.open(x)}>{x.title}</button>
 {x.body!==x.title&&<p>{x.body}</p>}
 {x.limitation&&<small>{x.limitation}</small>}
 <div className="response-foot"><button className="textbtn" onClick={()=>a.open(x)}>Open {x.report?'report':'finding'} · {count(x.sources.length,'source')}</button>{!a.signIn&&<button className="textbtn" onClick={()=>a.ask(x)}>Ask a question</button>}</div>
 </article>)}</section>}
 <Related label="Related questions" rows={children.filter(isTask)} a={a}/>
 <Related label="Syntheses" rows={children.filter(x=>x.kind==='Synthesis')} a={a}/>
 {!a.signIn&&(n.mine||admin)&&<div className="actions manage">{n.mine&&<button className="textbtn" onClick={()=>act('withdraw')}>Withdraw my post</button>}{admin&&<button className="textbtn" onClick={()=>act('remove')}>Remove as moderator</button>}</div>}
 </>:<p>The original text is unavailable. Related contributions are preserved in the chain.</p>}
 </article>
 <aside className="rail"><section className="panel chain" id="chain">
 <h3><GitFork size={21} color="var(--green)"/>Research chain</h3>
 <p>{count(path.filter(live).length,'entry')} · Select a step to read it</p>
 {live(n)&&<button className="textbtn" onClick={()=>a.graph(n)}><GitFork size={16}/>View local graph</button>}
 <ul className="tree"><Branches node={root} all={path} chosen={n} a={a} level={0}/></ul>

 </section><div className="arch"><a href={(practice?'#practice-vault':'/vault')+'?chain='+n.id} download className="textbtn"><Download size={17}/>Save chain for Obsidian</a></div><div className="railnote">Each link is a contribution. A long chain can still rely on a single study. Check where each result comes from.</div></aside>
 </div>
}
