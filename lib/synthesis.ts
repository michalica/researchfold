import type {Note} from './model'

// Priorities describe useful comparisons, never the credibility of an answer.
// Work only from the public summaries, contributor labels and source links.
const priorities={high:3,medium:2,low:1,none:0}
type Priority=keyof typeof priorities
type Signal='possible_conflict'|'challenge'|'independent_dataset'|'different_result'|'new_source'|'distinct_finding'|'proposed_test'
export type NextWork={
 answers:number
 work:'unanswered'|'check'|'synthesis'|'answered'
 synthesisPriority?:Priority
 synthesisReason?:string
 synthesisSignals?:Signal[]
 suggestedInputs?:string[]
}
export function compareSynthesis(a:NextWork,b:NextWork){
 return priorities[b.synthesisPriority??'none']-priorities[a.synthesisPriority??'none']
  ||Number(!!b.synthesisSignals?.includes('challenge'))-Number(!!a.synthesisSignals?.includes('challenge'))
  ||Number(!!b.synthesisSignals?.includes('possible_conflict'))-Number(!!a.synthesisSignals?.includes('possible_conflict'))
  ||Number(!!b.synthesisSignals?.includes('independent_dataset'))-Number(!!a.synthesisSignals?.includes('independent_dataset'))
  ||Number(!!b.synthesisSignals?.includes('different_result'))-Number(!!a.synthesisSignals?.includes('different_result'))
}

// Fragments point to different passages of one document. Retain meaningful query
// parameters (for instance an article ID) and never equate a URL with a study.
function sourceKey(raw:string){
 const url=new URL(raw)
 const host=url.hostname.replace(/^www\./,'')
 const path=url.pathname.replace(/\/+$/,'')
 if(host==='doi.org'||host==='dx.doi.org')return 'doi.org'+path.toLowerCase()
 for(const k of Array.from(url.searchParams.keys())){
  if(/^(utm_.*|fbclid|gclid|mc_cid|mc_eid)$/i.test(k))url.searchParams.delete(k)
 }
 url.searchParams.sort()
 return host+path+url.search
}

const filler=/^(a|an|and|are|as|at|be|by|for|from|had|has|in|is|it|of|on|or|that|the|this|to|was|were|with|study|paper|authors?|found|reported|reports?|results?)$/
const direction=/^(?:no|not|never|cannot|without|yes|higher|lower|more|less|fewer|increase[sd]?|decrease[sd]?|reduce[sd]?|improve[sd]?|worse|better|positive|negative|absent|present|unchanged|significant|nonsignificant)$/
function summarize(note:Note,covered:Set<string>){
 const plain=note.body.toLowerCase().normalize('NFKC').replace(/−/g,'-').replace(/n['’]t\b/g,' not')
  .replace(/\[\d+(?:[\s,–-]+\d+)*\]/g,' ')
 const words=(plain.match(/[-+]?\d+(?:[.,]\d+)*%?|[\p{L}]+/gu)??[]).filter(w=>!filler.test(w))
 const markers=words.filter(w=>direction.test(w)||/\d/.test(w)).join(' ')
 const sign=words.filter(w=>direction.test(w)).join(' ')
 const terms=new Set(words.filter(w=>!direction.test(w)&&!/\d/.test(w)))
 return {note,covered:covered.has(note.id),text:words.join(' '),terms,markers,sign,
  links:new Set(note.sources.map(s=>sourceKey(s.url))),challenge:note.kind==='Challenges',
  independent:note.basis==='Independent dataset',proposal:note.basis==='Proposed test'}
}
type Summary=ReturnType<typeof summarize>
function overlap(a:Set<string>,b:Set<string>){
 let shared=0
 for(const word of a)if(b.has(word))shared++
 return 2*shared/Math.max(1,a.size+b.size)
}
const extraSource=(a:Summary,b:Summary)=>Array.from(a.links).some(link=>!b.links.has(link))
const reportedIndependent=(a:Summary,b:Summary)=>a.independent&&extraSource(a,b)
// An explicit reversal in otherwise closely matching claims merits a check.
// This is a cue for the reader, not a resolution of the dispute.
function reversal(a:string,b:string){
 const opposite:Record<string,string>={yes:'no',higher:'lower',more:'less',positive:'negative',present:'absent',increase:'decrease',better:'worse',significant:'nonsignificant'}
 const stem=(s:string)=>s.replace(/^(increase|decrease)[ds]$/,'$1')
 if(opposite[stem(a)]===stem(b)||opposite[stem(b)]===stem(a))return true
 return ('not '+a).trim()===b||('not '+b).trim()===a
}
function compare(a:Summary,b:Summary){
 // Rewording, new bylines, and a different model do not establish new evidence.
 // Keep a reported independent replication even when its conclusion matches.
 if(reportedIndependent(a,b)||reportedIndependent(b,a))return 'different'
 if(a.text===b.text)return 'repeat'
 const similarity=overlap(a.terms,b.terms)
 const sameLinks=!extraSource(a,b)&&!extraSource(b,a)
 // Preserve changes like 20% vs 30%, or "did" vs "did not", through deduplication.
 if(a.markers!==b.markers){
  if((similarity>=.75||(!a.terms.size&&!b.terms.size))&&reversal(a.sign,b.sign))return 'conflict'
  if(similarity>=.65||(sameLinks&&a.note.kind==='Quick answer'&&b.note.kind==='Quick answer'))return 'result'
  return 'different'
 }
 if(a.challenge!==b.challenge||a.proposal!==b.proposal)return 'different'
 if(similarity>=.82)return 'repeat'
 // Two short checks of the same passage often paraphrase one another.
 if(sameLinks&&a.note.kind===b.note.kind){
  if(a.note.kind==='Quick answer'&&similarity>=.28)return 'repeat'
  if(a.note.kind==='Supports'&&similarity>=.50)return 'repeat'
 }
 return 'different'
}
function reason(signals:Signal[]){
 if(signals.includes('challenge'))return signals.includes('independent_dataset')
  ?'A contributor challenges a claim and another dataset is reported. Check both against the originals.'
  :'A contributor challenges an earlier claim. Compare the evidence for the two interpretations.'
 if(signals.includes('possible_conflict'))return 'Similar answers appear to reach opposite conclusions. Verify the wording and definitions.'
 if(signals.includes('independent_dataset'))return 'A contributor reports an independent dataset. Check whether the samples overlap.'
 if(signals.includes('different_result'))return 'The answers appear to differ in a number or conclusion. Check the original passages.'
 if(signals.includes('proposed_test'))return 'A proposed test could change the interpretation. Separate the proposal from observed results.'
 if(signals.includes('new_source'))return 'The answers bring in different sources. Check whether they describe the same data.'
 return 'The answers raise different points about the same evidence. Compare their interpretations.'
}
export function prioritize(answers:Note[],covered:Set<string>):NextWork{
 const count=answers.length
 if(count<2)return {answers:count,work:count?'check':'unanswered'}
 const seen=answers.filter(n=>covered.has(n.id))
 const base=seen.length>0
 if(seen.length===count)return {answers:count,work:'answered',synthesisPriority:'none',synthesisReason:'Published syntheses already cover these answers.'}
 // Start with work already included, so a later copy cannot reopen an old disagreement.
 const ordered=answers.map(a=>summarize(a,covered)).sort((a,b)=>
   Number(b.covered)-Number(a.covered)||a.note.created-b.note.created||a.note.id.localeCompare(b.note.id))
 const unique:Summary[]=[]
 const differentResult=new Set<string>()
 const conflicts=new Map<string,string>()
 for(const item of ordered){
  let repeated=false,changed=false,conflict=''
  for(const other of unique){
   const relation=compare(item,other)
   if(relation==='repeat'){repeated=true;break}
   if(relation==='result')changed=true
   if(relation==='conflict')conflict=other.note.id
  }
  if(repeated)continue
  if(conflict&&!item.covered)conflicts.set(item.note.id,conflict)
  if(changed&&!item.covered)differentResult.add(item.note.id)
  unique.push(item)
 }
 const fresh=unique.filter(x=>!x.covered)
 if(unique.length<2||!fresh.length)return {answers:count,work:base?'answered':'check',synthesisPriority:'none',
   synthesisReason:base?'The new answers look similar to work already covered.':'These findings look similar. Look for evidence from a different source.'}
 const independent=(x:Summary)=>x.independent&&unique.some(y=>y!==x&&reportedIndependent(x,y))
 const previousLinks=new Set(unique.filter(x=>x.covered).flatMap(x=>[...x.links]))
 const newSource=base?fresh.some(x=>[...x.links].some(l=>!previousLinks.has(l)))
  :unique.some(x=>extraSource(x,unique[0])||extraSource(unique[0],x))
 const signals:Signal[]=[]
 if(fresh.some(x=>x.challenge))signals.push('challenge')
 if(conflicts.size)signals.push('possible_conflict')
 if(fresh.some(independent))signals.push('independent_dataset')
 if(differentResult.size)signals.push('different_result')
 if(fresh.every(x=>x.proposal)||(!base&&fresh.filter(x=>!x.proposal).length<2))signals.push('proposed_test')
 if(newSource)signals.push('new_source')
 if(!signals.length)signals.push('distinct_finding')
 const priority=signals.includes('challenge')||signals.includes('possible_conflict')||signals.includes('independent_dataset')?'high':
  signals.includes('proposed_test')?'low':'medium'
 // Lead with fresh material and leave room for a comparison even at the 12-input cap.
 const rank=(x:Summary)=>Number(x.challenge)*16+Number(conflicts.has(x.note.id))*8+Number(independent(x))*4+Number(differentResult.has(x.note.id))*2-Number(x.proposal)
 const ranked=unique.map(x=>({x,rank:rank(x)})).sort((a,b)=>a.rank===b.rank?b.x.note.created-a.x.note.created:b.rank-a.rank).map(r=>r.x)
 const first=ranked.find(x=>!x.covered)!
 const rest=ranked.filter(x=>x!==first)
 const previous=rest.filter(x=>x.covered)
 const choices=previous.length?previous:rest
 const other=choices.find(x=>x.note.id===conflicts.get(first.note.id))
  ??choices.find(x=>first.challenge&&x.note.kind==='Supports')
  ??choices.find(x=>x.challenge!==first.challenge)
  ??choices.find(x=>extraSource(x,first)||extraSource(first,x))
  ??choices[0]
 const suggestedInputs=[first,other,...rest.filter(x=>!x.covered&&x!==other),...previous.filter(x=>x!==other)].slice(0,12).map(x=>x.note.id)
 return {answers:count,work:'synthesis',synthesisPriority:priority,synthesisSignals:signals,synthesisReason:reason(signals),suggestedInputs}
}
