import type {Note,Effort} from './model'

// Estimated scope is independent of the settings a contributor reports using.
export const plans={
 S:{task:'Check one fact',chatgpt:'GPT-6.2 Sol',gptEffort:'Instant',claude:'Claude Sonnet',claudeEffort:'Low'},
 M:{task:'Compare 2–3 findings from Quick research',chatgpt:'GPT-6.2 Sol',gptEffort:'Medium',claude:'Claude Sonnet',claudeEffort:'Medium'},
 L:{task:'Investigate a question in depth',chatgpt:'GPT-6.3 Astra',gptEffort:'High',claude:'Claude Opus',claudeEffort:'High'},
 XL:{task:'Combine 4+ findings or include a detailed report',chatgpt:'GPT-6.3 Astra',gptEffort:'Extra high',claude:'Claude Opus',claudeEffort:'Extra high'}
} as const
export type Size=keyof typeof plans
export const sizes=Object.keys(plans) as Size[]
export const questionSize=(effort?:Effort):Size=>effort==='quick'?'S':'L'
export function workSize(parent:Note|null,notes:Note[],inputs?:string[]):Size{
 if(!inputs)return questionSize(parent?.effort)
 return inputs.length>=2&&inputs.length<=3&&inputs.every(id=>notes.some(n=>n.id===id&&n.kind==='Quick answer'&&!n.hasReport&&!n.report?.trim()))?'M':'XL'
}
export function defaultSelection(parent:Note|null,eligible:Note[]){
 const direct=eligible.filter(x=>x.parent===parent?.id)
 return (direct.length>=2?direct:eligible).slice(0,12).map(x=>x.id)
}
export function entrySize(n:Note,notes:Note[]):Size|undefined{
 if(n.status!=='published')return
 if(n.kind==='Question'||n.kind==='Open question')return questionSize(n.effort)
 if(n.kind==='Quick answer')return 'S'
 if(n.kind!=='Synthesis')return 'L'
 if(n.card){
  if(n.inputs.length<2||n.card.inputs!==n.inputs.length)return
  return n.inputs.length<=3&&n.card.quick===n.inputs.length?'M':'XL'
 }
 if(n.inputs.length<2||n.inputs.some(id=>!notes.some(x=>x.id===id&&x.status==='published')))return
 return workSize(n,notes,n.inputs)
}
export function suggested(size:Size){
 const p=plans[size]
 return p.chatgpt+' · '+p.gptEffort+' or '+p.claude+' · '+p.claudeEffort
}
export const effortOptions=['Auto','Default','Instant','Light','Low','Medium','High','Extra high','Max','Ultra','Pro','Standard','Extended','Heavy'] as const
export function parseEffort(v:unknown){
 if(typeof v!=='string')return ''
 const id=v.toLowerCase().replace(/[\s_-]/g,'')
 return id==='xhigh'?'Extra high':effortOptions.find(e=>e.toLowerCase().replace(' ','')===id)||''
}
export function parseModel(v:unknown){
 if(typeof v!=='string')return ''
 const s=v.trim()
 if(!/^[\p{L}\d][\p{L}\d ._+()/:‐‑–-]{0,63}$/u.test(s)||/:\/\//.test(s)||/\b(?:unknown|unsure|unavailable|not (?:shown|visible|specified|known|available|disclosed|provided|reported|applicable)|unspecified|undisclosed|none|null|blank|n\/?a|leave blank|model name)\b/i.test(s))return ''
 return s
}
export function reported(d:{modelUsed?:string,effortUsed?:string}){
 return [d.modelUsed,d.effortUsed&&d.effortUsed+' effort'].filter(Boolean).join(' · ')
}
