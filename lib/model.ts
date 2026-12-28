import {toolList,type ResearchTool} from './research-tools'
import type {Space} from './spaces'
import {prioritize} from './synthesis'
import {parseEffort,parseModel} from './workload'
export const topics=['MRI & imaging','Hand function','Myelin repair','Biomarkers','Progression','Treatment','Evidence','Mechanisms','Methods','Prevention','Other'] as const
export const kinds=['Analysis','Study summary','Hypothesis','Method'] as const
export const replies=['Extends','Supports','Challenges','Replicates'] as const
export const relationHelp:Record<string,string>={
 Extends:'Adds a new result or explores a related idea.',
 Supports:'Gives evidence in favor of an earlier claim.',
 Challenges:'Gives evidence that an earlier claim may be wrong or too broad.',
 Replicates:'Repeats an earlier analysis and identifies the data used.'
}
export const bases=['Published research','Same dataset','Independent dataset','Partial comparison','Proposed test'] as const
export const reasons=['Unsafe medical advice','Private information','Source or accuracy issue','Spam or abuse'] as const
export type Source={label:string,url:string}
export type Effort='quick'|'deep'
export const maxSources=20
export const maxReport=24000
export const effortLabel=(e?:Effort)=>e==='quick'?'Quick research':'Deep research'
// Preserve the stored kind for validation, synthesis and older records.
export const kindLabel=(kind:string)=>kind==='Quick answer'?'Finding':kind
export const isTask=(n:Pick<Note,'kind'>)=>n.kind==='Open question'||n.kind==='Question'
export const isAnswer=(n:Pick<Note,'kind'>)=>!isTask(n)&&n.kind!=='Synthesis'
export const directAnswers=(n:Note,items:Note[])=>items.filter(x=>x.space===n.space&&x.parent===n.id&&x.status==='published'&&isAnswer(x))
export function nextWork(n:Note,items:Note[]){
 const answers=directAnswers(n,items)
 const covered=new Set(items.filter(x=>x.space===n.space&&x.kind==='Synthesis'&&x.parent===n.id&&x.status==='published').flatMap(x=>x.inputs))
 return prioritize(answers,covered)
}
export function evidenceFor(n:Note,items:Note[]){
 return chainFor(n,items).filter(x=>x.space===n.space&&x.status==='published'&&isAnswer(x)).sort((a,b)=>Number(b.parent===n.id)-Number(a.parent===n.id)||b.created-a.created)
}
export function questionQueue(items:Note[],effort='all',context=items){
 const counts=new Map<string,number>()
 for(const x of context)if(x.parent&&x.status==='published'&&isAnswer(x))counts.set(x.parent,(counts.get(x.parent)||0)+1)
 return items.filter(n=>n.status==='published'&&n.question&&(effort==='all'||n.effort===effort))
  .sort((a,b)=>(a.card?.answers??counts.get(a.id)??0)-(b.card?.answers??counts.get(b.id)??0))
}
export const plainFields=[
 ['plainAim','What was the research asking?','Explain the question and who or what was studied.'],
 ['plainMethod','How was it investigated?','Walk through the comparison and explain technical terms.'],
 ['plainResult','What did we learn?','Describe the result in everyday words.'],
 ['plainWhy','Why does it matter?','Explain what this helps someone understand.'],
 ['plainConfidence','How reliable is this result?','Explain which evidence supports the result and which assumptions affect it.'],
 ['plainLimits','What is still uncertain?','Explain what the evidence cannot tell us.']
] as const
export const plainMax=500
type Plain=Partial<Record<typeof plainFields[number][0],string>>
export const hasPlain=(n:Plain)=>plainFields.some(([key])=>!!n[key]?.trim())
export type Note=Plain&{requiredTools?:ResearchTool[],toolsUsed?:ResearchTool[],hasReport?:boolean,card?:{chain:number,answers:number,links:number,inputs:number,quick:number},modelUsed?:string,effortUsed?:string,viaMcp:boolean,effort:Effort,report:string,inputs:string[],space:string,basis:string,assisted:boolean,id:string,parent:string|null,title:string,topic:string,kind:string,alias:string,created:number,body:string,limitation:string,question:string,sources:Source[],original:boolean,mine:boolean,status:string}
export type Snapshot={recommendations?:import('./recommendations').Recommendation[],spaces?:Space[],webSession?:boolean,readKey?:string,scope?:string,feed?:string[],cursor?:string,items:Note[], member:boolean,admin:boolean,flags:{entry:string,reason:string}[]}
export type Draft=Plain&{requiredTools?:ResearchTool[],toolsUsed?:ResearchTool[],modelUsed?:string,effortUsed?:string,effort?:Effort,report?:string,inputs?:string[],basis:string,assisted:boolean,title:string,topic:string,kind:string,body:string,limitation:string,question:string,sources:string[]}
export const neat=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
export function makeSource(raw:string):Source {
  const clean=raw.trim().replace(/^doi:\s*/i,'').replace(/^pmid:\s*/i,'')
  const src=/^10\.\d{4,9}\//.test(clean)?'https://doi.org/'+clean:/^\d{5,10}$/.test(clean)?'https://pubmed.ncbi.nlm.nih.gov/'+clean+'/':clean
  let url:URL
  try{url=new URL(src)}catch{throw new Error('Use an HTTPS link, a DOI or a PubMed ID for each source.')}
  if(url.protocol!=='https:'||url.port||url.username||url.password||!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(url.hostname)||url.hostname.endsWith('.local')||url.hostname.endsWith('.internal')||url.href.length>620||!url.pathname.slice(1).length)
   throw new Error('Link to a specific source using a public HTTPS address.')
  const host=url.hostname.replace(/^www\./,'')
  const label=host==='doi.org'?'DOI · '+url.pathname.slice(1):host==='pubmed.ncbi.nlm.nih.gov'?'PubMed · '+url.pathname.split('/')[1]:host+' · '+url.pathname.slice(1,84)
  return {url:url.href,label}
}
export function normalize(raw:Draft,follow:boolean) {
 if(!raw||typeof raw!=='object') throw new Error('Fill in the finding before posting.')
 const quick=follow&&raw.kind==='Quick answer',synthesis=follow&&raw.kind==='Synthesis'
 const read=(k:keyof Draft,min:number,max:number,name:string)=>{
  const v=raw[k],t=typeof v==='string'?v.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim():''
  if(t.length<min||t.length>max)throw new Error(name+' needs '+min+'–'+max+' characters.')
  if(/\b[^\s@]+@[^\s@]+\.[^\s@]+|https?:\/\//i.test(t))throw new Error('Keep contact details private and put links in the sources section.')
  return t
 }
 if(!(topics as readonly string[]).includes(raw.topic)||(!quick&&!synthesis&&!((follow?replies:kinds) as readonly string[]).includes(raw.kind)))throw new Error('Choose a topic and contribution type.')
 if(!Array.isArray(raw.sources)||!raw.sources.length||raw.sources.length>maxSources||raw.sources.some(s=>typeof s!=='string'))throw new Error('Cite 1–20 sources.')
 const sources=raw.sources.map(makeSource)
 if(new Set(sources.map(s=>s.url)).size!==sources.length)throw new Error('Each source should appear once.')
 if(!(bases as readonly string[]).includes(raw.basis))throw new Error('Describe the evidence used.')
 if(raw.kind==='Replicates'&&!['Independent dataset','Same dataset'].includes(raw.basis))throw new Error('For a replication, identify the dataset used.')
 const inputs=synthesis?raw.inputs:[]
 if(!Array.isArray(inputs)||inputs.length>12||inputs.some(i=>typeof i!=='string'||!/^[a-z0-9-]{1,60}$/.test(i))||new Set(inputs).size!==inputs.length||(synthesis&&inputs.length<2))throw new Error('Select 2–12 different contributions to synthesize.')
 const body=read('body',quick?2:40,quick?1500:5000,quick?'Answer':'Finding')
 const title=quick&&!raw.title?.trim()?body.replace(/\s+/g,' ').slice(0,90):read('title',quick?2:8,140,'Title').replace(/\s+/g,' ')
 const plainAim=read('plainAim',0,plainMax,'Plain English aim')
 const plainMethod=read('plainMethod',0,plainMax,'Plain English method')
 const plainConfidence=read('plainConfidence',0,plainMax,'Plain English reliability')
 const plainResult=read('plainResult',0,plainMax,'Plain English result')
 const plainWhy=read('plainWhy',0,plainMax,'Plain English relevance')
 const plainLimits=read('plainLimits',0,plainMax,'Plain English uncertainty')
 for(const text of [plainAim,plainMethod,plainConfidence,plainResult,plainWhy,plainLimits]){
  for(const [,index] of text.matchAll(/\[(\d+)\]/g)){
   if(+index<1||+index>sources.length)throw new Error('Check the numbered sources in Plain English.')
  }
 }
 const report=read('report',0,maxReport,'Research report')
 const limitation=read('limitation',quick?0:12,850,'Limitations')
 const question=read('question',raw.question?.trim()?10:0,340,'Question')
 const modelUsed=parseModel(raw.modelUsed),effortUsed=parseEffort(raw.effortUsed)
 if(raw.modelUsed&&(typeof raw.modelUsed!=='string'||(raw.modelUsed.trim()&&!modelUsed)))throw new Error('Enter just the AI model name or leave it blank.')
 if(raw.effortUsed&&(typeof raw.effortUsed!=='string'||(raw.effortUsed.trim()&&!effortUsed)))throw new Error('Choose a listed AI effort or leave it blank.')
 const requiredTools=question?toolList(raw.requiredTools):[],toolsUsed=toolList(raw.toolsUsed)
 return {plainAim,plainMethod,plainConfidence,plainResult,plainWhy,plainLimits,requiredTools,toolsUsed,modelUsed,effortUsed,assisted:!!toolsUsed.length||raw.assisted===true||!!modelUsed||!!effortUsed,basis:raw.basis,topic:raw.topic,kind:raw.kind,title,body,limitation,question,sources,report,inputs,effort:raw.effort==='quick'?'quick':'deep'}
}
export function rootOf(note:Note,byId:Map<string,Note>){
 const seen=new Set<string>()
 while(note.parent && byId.has(note.parent)&& !seen.has(note.id)) {seen.add(note.id);note=byId.get(note.parent)!}
 return note
}
// Index one immutable snapshot at a time. Resolve ancestry once per path.
export function chainIndex(notes:Note[]) {
 const byId=new Map(notes.map(n=>[n.id,n]))
 const roots=new Map<string,string>()
 const groups=new Map<string,Note[]>()
 for(const note of notes){
  let current=note
  const path=new Set<string>()
  while(!roots.has(current.id)&&current.parent&&byId.has(current.parent)&&!path.has(current.id)){
   path.add(current.id)
   current=byId.get(current.parent)!
  }
  const id=roots.get(current.id)??current.id
  roots.set(current.id,id)
  for(const key of path)roots.set(key,id)
  if(!groups.has(id))groups.set(id,[])
  groups.get(id)!.push(note)
 }
 const lookup=new Map<string,Note[]>()
 for(const group of groups.values()){
  group.sort((a,b)=>a.created-b.created)
  for(const n of group)lookup.set(n.id,group)
 }
 return lookup
}
export function chainFor(note:Note,notes:Note[]){
 const map=new Map(notes.map(n=>[n.id,n]))
 const root=rootOf(note,map)
 return notes.filter(n=>rootOf(n,map).id===root.id).sort((a,b)=>a.created-b.created)
}

export const topicList=(space:string)=>space==='ms'?topics.slice(0,6).concat(['Other']):['Evidence','Methods','Mechanisms','Prevention','Treatment','Other']
export function collections(items:Note[],spaces:Space[]){
 const groups=new Map(spaces.map(space=>[space.id,{...space,notes:[] as Note[]}]))
 for(const note of items){
  if(note.status!=='published')continue
  if(!groups.has(note.space))groups.set(note.space,{id:note.space,title:'Archived space',description:'Read-only contributions',notes:[]})
  groups.get(note.space)!.notes.push(note)
 }
 return Array.from(groups.values())
}
