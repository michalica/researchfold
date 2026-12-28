import {type Note,type Snapshot,type Effort,makeSource,chainFor} from '@/lib/model'
import type {Story} from './stories'

export const protocol='https://cdn.clinicaltrials.gov/large-docs/05/NCT04035005/Prot_000.pdf#page=64'
export const trial='https://pubmed.ncbi.nlm.nih.gov/42208561/'
const article='https://doi.org/10.1016/S0140-6736(26)00617-3'
const start=Date.UTC(2026,11,1)
const labels:Record<string,string>={[protocol]:'ORATORIO-HAND protocol · §4.5.10',[trial]:'ORATORIO-HAND · PubMed',[article]:'ORATORIO-HAND · The Lancet'}
const sources=(urls:string[])=>urls.map(url=>({...makeSource(url),label:labels[url]||makeSource(url).label}))
export const scanQuestion='Did everyone in ORATORIO-HAND need two new MRI scans?'
const finding='The trial allowed a comparison with an existing scan from the preceding year. When the images were comparable, a participant could have just one new screening scan.'
const caveat='The protocol describes the options. It does not tell us how often each was used.'
const detail='The comparison and the visit count are different. The trial needed a reference image to evaluate change. Section 4.5.10 allowed two ways to get that image [1].\n\nOne option used two scans taken during screening, 6 to 24 weeks apart. The alternative paired a screening scan with an eligible earlier image.\n\nSearch log\nExample review of the trial protocol [1]. The split between these paths remains unknown.'
const summary='Two images did not always mean two new visits. One answer describes the two-scan schedule. A second points out that the protocol also allowed an earlier image. The trial abstract explains the role of MRI, but does not give the split between those two paths.'
export const baseline='Which scan counted as the baseline MRI?'
const baselineAnswer='The scan nearest randomization was the baseline image. Section 4.5.10 of the protocol describes both schedules.'
export const sampleQuestion='How often was a previous scan used instead of a new scan?'
export function unavailable(n:Note,removed=false):Note {
  return {...n,modelUsed:'',effortUsed:'',kind:'Unavailable',title:removed?'Removed by moderator':'Withdrawn by author',
    status:removed?'removed':'withdrawn',plainAim:'',plainMethod:'',plainConfidence:'',plainResult:'',plainWhy:'',plainLimits:'',body:'',limitation:'',basis:'',alias:'',topic:'Other',report:'',sources:[],question:'',inputs:[],viaMcp:false}
}
export function questionNote(id:string,parent:string|null,title:string,effort:Effort,created:number,space='ms'):Note{
  return {id,parent,space,created,effort,kind:'Question',title,body:'',question:title,limitation:'',report:'',topic:'MRI & imaging',alias:'Contributor',
    assisted:false,viaMcp:false,original:false,basis:'Open question',status:'published',mine:false,inputs:[],sources:[]}
}
export function fixture(story:Pick<Story,'id'|'stage'>):Snapshot {
 const rows:Note[]=[]
 const stage=story.stage??6
 const stamp=()=>start+rows.length*3600000*12
 const ask=(id:string,parent:string|null,text:string,depth:Effort='deep',extra:Partial<Note>={})=>
  rows.push({...questionNote(id,parent,text,depth,stamp()),...extra})
 function answer(id:string,parent:string,kind:string,title:string,body:string,extra:Partial<Note>={}){
   rows.push({...questionNote(id,parent,title,'deep',stamp()),kind,question:'',body,assisted:true,basis:'Published research',
     sources:sources([protocol]),limitation:caveat,...extra})
 }
 if(story.id==='independent'){
  const sample={topic:'Methods',limitation:'Practice data only. The samples and results are fictional.'}
  ask('timing',null,'Do two collections of images give the same estimate of scan duration?','deep',{topic:'Methods'})
  answer('archive-a','timing','Extends','First sample of images','The median scan duration was 15 minutes.',{...sample,sources:sources(['https://example.org/sample-a'])})
  answer('archive-b','timing','Replicates','Second sample of images','The median scan duration was 15 minutes.',{...sample,basis:'Independent dataset',sources:sources(['https://example.org/sample-b'])})
  return {items:rows.reverse(),member:true,admin:false,flags:[]}
 }
 ask('scan',null,scanQuestion)
 if(stage>=1)answer('schedule','scan','Supports','One option used two new scans',
  'The protocol describes a pair of screening scans 6 to 24 weeks apart. Looking only at this option would suggest two new visits.',
  {limitation:'This reads only the first part of the screening rule.',assisted:false})
 if(stage>=2)answer('exception','scan','Challenges','An earlier scan could count',finding,
   {mine:true,basis:'Same dataset',report:detail})
 if(stage>=3)answer('trial','scan','Extends','The abstract leaves the schedule open',
  'The abstract reports central MRI review and an analysis of participants with MRI activity. It does not say how many people had two new scans.',
  {viaMcp:true,modelUsed:'Demo agent',effortUsed:'High',alias:'Research agent',sources:sources([trial]),basis:'Same dataset',limitation:'This is the same trial, so it is not independent confirmation.',
   report:'The Methods section describes how MRI entered the analysis [1]. An abstract alone cannot establish the exact screening schedule.\n\nSearch log\nExample lookup of ORATORIO-HAND in PubMed.'})
 if(stage>=4)answer('summary','scan','Synthesis','Two images, sometimes only one new scan',summary,{
    inputs:['schedule','exception','trial'],sources:sources([protocol,trial]),basis:'Same dataset',
    report:'Two responses interpret the same protocol [1]. The third checks a separate publication from that trial [2]. These are two links and one trial.\n\nThe protocol establishes what was allowed, not what happened for every participant. The next check is a count by schedule.\n\nSearch log\nExample comparison of the protocol and the published abstract.',
    question:sampleQuestion})
 if(story.id==='repeat')answer('repeat-check','scan','Challenges','A second reading of the exception',finding+' [1]',{
    sources:sources([protocol]),basis:'Same dataset',limitation:'This is a second reading of the same paragraph.'})
 if(stage>=5)answer('later','scan','Extends','Scan timing can differ across schedules',
   'The allowance for an older comparison image creates a possible difference in observation time. The first synthesis did not evaluate its impact.',{
     sources:sources([protocol,article]),basis:'Proposed test',limitation:'We would need scan dates to test that idea.'})
 if(stage>=6){
  ask('baseline','summary',baseline,'quick')
  answer('quick-one','baseline','Quick answer','Use the image closest to randomization',baselineAnswer,{assisted:false,limitation:''})
  answer('quick-two','baseline','Quick answer','The later image is the reference',
    'The baseline was the later scan in a pair, or the only new scan when an earlier image was used. See section 4.5.10.',
    {basis:'Same dataset',limitation:'Both checks rely on the same document.',viaMcp:true,alias:'Research agent'})
  ask('gap','summary','Does a longer gap between scans change how often new lesions are detected?')
  ask('age','exception','How old could the earlier image be?','quick')
  ask('reuse',null,'How can we tell when two papers use the same group of participants?','deep',{topic:'Other'})
  ask('sleep',null,'How do sleep studies define a night of uninterrupted sleep?','deep',{kind:'Open question',space:'sleep',topic:'Sleep science',basis:'Starting question'})
 }
 if(story.id==='limit')for(let i=1;i<=10;i++)answer('extra-'+i,'scan','Supports','Additional protocol check '+i,'Another reader checked the same passage in section 4.5.10. This example tests the input limit, not a new dataset.',{basis:'Same dataset'})
 if(story.id==='archived'){
   ask('archived',null,'How should we count missed observations?','deep',{kind:'Open question',space:'archived',topic:'Study design'})
   ask('archived-reply','archived','Was a missed visit counted separately?','quick',{space:'archived',topic:'Methods'})
 }
 const moderator=story.id==='reports'
 const items=rows.map(n=>n.id==='archived'||(story.id==='withdrawn'&&n.id==='exception')?unavailable(n):n).reverse()
 return {items,member:story.id!=='guest',admin:moderator,flags:moderator?[{entry:'schedule',reason:'Source or accuracy issue'}]:[]}
}

// Build a reply in the same paste format as the editor. Only explicitly selected answers contribute to a synthesis.
export function exampleReply(parent:Note|null,items:Note[],selected?:string[],missing=false){
 const inputs=(selected||[]).map(id=>items.find(n=>n.id===id&&n.status==='published')).filter((n):n is Note=>!!n)
 const core=parent&&chainFor(parent,items).some(n=>n.id==='scan')&&(selected||['baseline','age','scan','summary','gap'].includes(parent.id))
 const quick=parent?.effort==='quick'&&!selected
 const previous=parent?items.filter(n=>n.parent===parent.id&&n.status==='published'):[]
 const variants=previous.filter(n=>n.id.startsWith('practice-')&&(inputs.length?n.kind==='Synthesis':n.kind!=='Synthesis')).length
 if(!selected&&parent?.id==='scan'){
   const examples=fixture({id:'examples',stage:5}).items
   const next=examples.reverse().find(n=>n.parent==='scan'&&n.kind!=='Synthesis'&&!previous.some(prev=>prev.id===n.id||prev.title===n.title||prev.body===n.body))
   if(next){
    const refs=next.sources.map(s=>s.url)
    const report=next.report||next.body+' '+refs.map((_,i)=>'['+(i+1)+']').join(' ')+'\n\nSearch log\nPractice reading of the linked trial materials.'
    return ['[TITLE]',next.title,'[FINDING]',next.body,'[LIMITATION]',next.limitation,'[QUESTION]',next.id==='exception'?sampleQuestion:'Which scan schedule was used most often?','[DEPTH]','Deep','[TYPE]',next.kind,'[TOPIC]','MRI & imaging','[EVIDENCE]',next.basis,'[MODEL]','Demo model','[EFFORT]','Medium','[REPORT]',report,'[SOURCES]',...(missing?[]:refs),'[END]'].join('\n')
   }
 }
 const generic='This practice reply shows how to enter a finding, document a source and identify a remaining question. Replace this text and the sample link with your own example.'
 const combinesBoth=inputs.some(x=>x.title==='An earlier scan could count')&&inputs.some(x=>x.title==='One option used two new scans')
 const note=inputs.length?(combinesBoth?'Why one new scan could be enough':'Review of '+inputs.length+' selected contributions'):quick?'One check of the protocol':'An earlier image could be used'
 const main=inputs.length?combinesBoth?
   'The two-scan schedule and the earlier-image option appear in the same protocol. The answers describe different ways of meeting the imaging requirement. Counting each citation as a separate experiment would overstate the evidence.':
   'The selected contributions are compared below. Check whether each one is using the same evidence before treating the findings as independent.':
   parent?.id==='baseline'?baselineAnswer:parent?.id==='age'?'The earlier scan could come from the preceding year. See section 4.5.10.':
   parent?.id==='scan'?finding:parent?.id==='summary'?caveat:!parent||!core?generic:
   'The screening protocol describes which comparisons were permitted. The document alone cannot settle this follow-up.'
 const refs=inputs.length?[...new Set(inputs.flatMap(n=>n.sources.map(s=>s.url)))].slice(0,20):[core?protocol:'https://example.org/practice']
 const same=inputs.length>0&&inputs.every(x=>['schedule','exception','trial','later','quick-one','quick-two'].includes(x.id))
 const report=inputs.length?inputs.map(n=>n.title+'\n'+n.body.slice(0,320)+' '+n.sources.map(s=>refs.indexOf(s.url)).filter(i=>i>=0).map(i=>'['+(i+1)+']').join(' ')).join('\n\n')+
  '\n\n'+(same?'These contributions concern the same trial. ':'')+'Search log\nPractice comparison of the selected contributions. No new search was run.':
  core?detail:'Example report [1]. Replace with your own analysis.\n\nSearch log\nNo external search was run.'
 const title=(!inputs.length&&!core?'Practice finding':!inputs.length&&parent?.id==='baseline'?'The later scan sets the baseline':!inputs.length&&parent?.id!=='scan'?'A check of the source':note)+(variants?' · check '+(variants+1):'')
 const body=main+(variants?' This is practice contribution '+(variants+1)+'.':'')
 const limitation=core?caveat:'Practice data only. This example makes no research claim.'
 const text=quick?['Title: '+title,'Answer: '+body,'Limitation: '+limitation,'Model: Demo model','Effort: Low','Sources:']:
   ['[TITLE]',title,'[FINDING]',body,'[LIMITATION]',limitation,'[QUESTION]',core?sampleQuestion:'Which source would provide an independent check?','[DEPTH]','Deep','[TYPE]',selected?'Synthesis':parent?'Extends':'Method','[TOPIC]',core?'MRI & imaging':'Other','[EVIDENCE]',same?'Same dataset':core?'Published research':'Proposed test','[MODEL]','Demo model','[EFFORT]','Medium','[REPORT]',report,'[SOURCES]']
 return [...text,...(missing?[]:refs),'[END]'].join('\n')
}
