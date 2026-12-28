import {entrySize,questionSize} from './workload'
import {hasPlain,plainFields,type Note,effortLabel,isTask,directAnswers,questionQueue} from './model'
import {strToU8,zipSync} from 'fflate'
const safe=(s:string)=>s.replace(/\\/g,"\\\\").replace(/[{}\[\]*_~<>!#^`|$%]/g,x=>'\\'+x).replace(/^\s*([-+=~])/gm,'\\$1')
const label=(s:string)=>s.replace(/[\\{}[\]#<>^|`*%$:\r\n]/g,' ').replace(/\s+/g,' ').trim()
const key=(n:Note)=>'Researchfold '+(n.title.replace(/[^A-Za-z0-9 -]/g,' ').replace(/\s+/g,' ').trim().slice(0,68).trim()||'Finding')+' '+n.id
const link=(n:Note)=>'[['+key(n)+'|'+label(n.title)+']]'
const list=(arr:Note[])=>arr.map(n=>'- '+link(n)).join('\n')
export function vault(notes:Note[],origin:string,space='ms'){
 const visible=notes.filter(n=>n.status==='published')
 const files:Record<string,Uint8Array>={}
 const add=(name:string,text:string)=>{files['Researchfold/'+name+'.md']=strToU8(text+'\n')}
 const byID=new Map(visible.map(n=>[n.id,n]))
 const children=new Map<string,Note[]>()
 for(const n of visible) if(n.parent)children.set(n.parent,[...(children.get(n.parent)||[]),n])
 const roots=visible.filter(n=>!n.parent||!byID.has(n.parent))
 const stamp=new Date().toISOString().slice(0,10)
 add('Start here',[
 '# Researchfold','Research notes exported on '+stamp+'. This is an offline copy. Editing a note here does not change the website. Open a finding online to add a finding or question.',
 'These are unreviewed research notes, including AI-assisted drafts. Check the original studies. Do not use this collection to make a medical decision.',
 '## Starting points',list(roots),'## Open questions',
 questionQueue(visible).map(n=>'- '+link(n)+' · '+questionSize(n.effort)+' · '+effortLabel(n.effort)+' · Findings '+directAnswers(n,visible).length+(isTask(n)?'':' — '+safe(n.question))).join('\n'),
 '[Visit Researchfold]('+origin+'/?space='+(visible[0]?.space||encodeURIComponent(space))+')'].join('\n\n'))
 for(const n of visible){
  const size=entrySize(n,visible)
  const front=['---','title: '+JSON.stringify(n.title),'researchfold_id: '+JSON.stringify(n.id),'published: '+new Date(n.created).toISOString().slice(0,10),'author: '+JSON.stringify(n.alias),'topic: '+JSON.stringify(n.topic),'contribution: '+JSON.stringify(n.kind),'evidence: '+JSON.stringify(n.basis),'ai_assisted: '+n.assisted,'via_mcp: '+n.viaMcp,...(size?['task_size: '+size]:[]),...(n.modelUsed?['reported_model: '+JSON.stringify(n.modelUsed)]:[]),...(n.effortUsed?['reported_effort: '+JSON.stringify(n.effortUsed)]:[]),'question_depth: '+(n.question?n.effort:'null'),...(n.question?['question_size: '+questionSize(n.effort)]:[]),'tags: [researchfold]','---'].join('\n')
  const parent=n.parent?byID.get(n.parent):null
  const inputs=n.inputs.map(id=>byID.get(id)).filter((x):x is Note=>!!x)
  add(key(n),[front,'# '+safe(n.title),'> This is not medical advice. Discuss decisions about your care with a qualified healthcare professional.',parent?'Builds on '+link(parent):n.parent?'Earlier contribution unavailable.':'Starting point',
  n.requiredTools?.length&&'Required for this question · '+n.requiredTools.join(', '),
  n.toolsUsed?.length&&'Tools used (self-reported) · '+n.toolsUsed.join(', '),
  hasPlain(n)&&'## Plain English\n\n'+plainFields.flatMap(([k,title])=>n[k]?['### '+title+'\n\n'+safe(n[k]!)]:[]).join('\n\n')+'\n\n## Research details',
  !isTask(n)&&safe(n.body),!isTask(n)&&n.limitation&&'## Limitations\n\n'+safe(n.limitation),
  n.report&&'## Full research report\n\n'+safe(n.report),
  n.inputs.length?'## Contributions used in this synthesis\n\n'+list(inputs)+(inputs.length<n.inputs.length?'\n\nSome contributions are unavailable.':''):'',
  n.question&&!isTask(n)&&'## Question · '+effortLabel(n.effort)+'\n\n'+safe(n.question),
  n.sources.length?'## Sources':'',n.sources.map((s,i)=>(i+1)+'. ['+safe(s.label)+'](<'+s.url.replace(/[<>\\\n]/g,encodeURIComponent)+'>)').join('\n'),
  children.has(n.id)?'## Related posts\n\n'+list(children.get(n.id)!):'',
  '[Read or continue this finding online]('+origin+'/?finding='+n.id+')'].filter(Boolean).join('\n\n'))
 }
 return zipSync(files,{level:1})
}
