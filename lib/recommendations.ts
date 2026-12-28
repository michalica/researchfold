import {isAnswer,type Note} from './model'

type Entry=Pick<Note,'id'|'space'|'question'|'parent'|'kind'|'status'|'created'|'inputs'|'requiredTools'>
export type Recommendation={
 id:string,space:string,question:string,action:'research'|'verify'|'synthesize',
 requiredTools?:Entry['requiredTools'],reason:string,findings:number,suggestedInputs?:string[]
}

// Scope the entries to active spaces first. Filters only restrict questions,
// never the evidence counted under them.
export function recommend(entries:Entry[],allowed?:Set<string>):Recommendation[]{
 const published=entries.filter(n=>n.status==='published')
 const questions=published.filter(n=>n.question.trim()&&(!allowed||allowed.has(n.id)))
 const groups=new Map(questions.map(q=>[q.id,{space:q.space,findings:[] as Entry[],covered:new Set<string>()}]))
 for(const item of published){
  if(!item.parent)continue
  const group=groups.get(item.parent)
  if(!group||group.space!==item.space)continue
  if(item.kind==='Synthesis')for(const id of item.inputs)group.covered.add(id)
  else if(isAnswer(item))group.findings.push(item)
 }
 const newest=(a:Entry,b:Entry)=>b.created-a.created||b.id.localeCompare(a.id)
 // A fresh finding can bring an older question back to the top.
 const activity=new Map(questions.map(q=>[q.id,groups.get(q.id)!.findings.reduce((last,n)=>Math.max(last,n.created),q.created)]))
 const first=new Map<Recommendation['action'],Recommendation>()
 const rest:Recommendation[]=[]
 for(const {id,space,question,requiredTools} of questions.sort((a,b)=>activity.get(b.id)!-activity.get(a.id)!||newest(a,b))){
  const {findings,covered}=groups.get(id)!
  const count=findings.length
  if(count&&findings.every(n=>covered.has(n.id)))continue
  const item:Recommendation={id,space,question,requiredTools,findings:count,
   action:count===0?'research':count===1?'verify':'synthesize',
   reason:count===0?'No findings yet. Research this question.':count===1?'One finding so far. Add another finding.':
    findings.some(n=>covered.has(n.id))?'New findings since the last synthesis. Create a new synthesis.':count+' findings so far. Synthesize them.'}
  if(count>=2){
   // Include uncovered evidence first, even on chains over the 12-input limit.
   item.suggestedInputs=findings.sort((a,b)=>Number(covered.has(a.id))-Number(covered.has(b.id))||newest(a,b)).slice(0,12).map(n=>n.id)
  }
  if(!first.has(item.action))first.set(item.action,item)
  else if(rest.length<3)rest.push(item)
  if(first.size===3)break
 }
 return [...first.values(),...rest].slice(0,3)
}
