import {toolList,checkToolUse} from '@/lib/research-tools'
import {spaceFields} from '@/lib/spaces'
import type {Practice} from '../practice'
import {type Note,type Snapshot,type Draft,chainFor,evidenceFor,normalize,reasons,topics} from '@/lib/model'
import {draftFromAnswer} from '@/lib/research'
import {fixture,unavailable,questionNote,exampleReply,protocol} from './fixtures'
import type {Story} from './stories'

// A fresh browser-only notebook per scenario. No production transport, credentials or persistent storage.
export function makePractice(story:Story):Practice{
 const initial=fixture(story)
 initial.spaces=[{id:'ms',title:'Multiple sclerosis',description:''},
  ...initial.items.filter(n=>n.kind==='Open question'&&n.status==='published').map(n=>({id:n.space,title:n.topic,description:''}))]
 let state=initial
 let serial=0
 const ownerIds=new Set(initial.items.filter(n=>n.mine).map(n=>n.id))
 const memory=new Map<string,string>()
 const storage={getItem:(key:string)=>memory.get(key)??null,setItem:(key:string,value:string)=>{memory.set(key,value)},removeItem:(key:string)=>{memory.delete(key)}}
 const link=(path:string)=>'/scenarios?story='+story.id+'&at='+encodeURIComponent(path)
 let pendingFlags=initial.flags
 const setMember=(member:boolean)=>{
   if(state.admin)pendingFlags=state.flags
   state={...state,member,admin:member&&initial.admin,flags:member&&initial.admin?pendingFlags:[],items:state.items.map(n=>({...n,mine:member&&ownerIds.has(n.id)}))}
   return state
 }
 if(!initial.member)setMember(false)
 if(['draft','missing-source'].includes(story.id)){
   const parent=initial.items.find(n=>n.id==='scan')!
   const answer=exampleReply(parent,initial.items,undefined,story.id==='missing-source')
   storage.setItem('relay:work4:ms:scan'+(story.id==='draft'?':private':''),JSON.stringify({answer,draft:draftFromAnswer(answer,parent),mode:'review',forcedAI:true}))
 }
 const insert=(entry:Note)=>{
  const item={...entry,mine:true}
  ownerIds.add(item.id)
  state={...state,items:[item,...state.items]}
  return {id:item.id}
 }
 function change(raw:unknown){
  if(!state.member)throw Error('Sign in to contribute.')
  const {action,id,draft,reason,space='ms'}=raw as {action:string,id:string|null,draft:Draft,reason:string,space?:string}
  const now=Date.now()
  const key='practice-'+(++serial)
  const parent=state.items.find(n=>n.id===id)
  if(action==='archive-space'){
   if(!state.spaces?.some(s=>s.id===id&&s.canArchive))throw Error('You cannot archive this space.')
   state={...state,spaces:state.spaces.filter(s=>s.id!==id)}
   return {id:id!}
  }
  if(id&&parent?.status!=='published')throw Error('This finding is no longer available.')
  if(action==='new-space'){
   const {title,description,question,effort,requiredTools}=spaceFields(draft)
   if(state.spaces?.some(s=>s.title.toLowerCase()===title.toLowerCase()))throw Error('That space already exists.')
   state={...state,spaces:[...(state.spaces??[]),{id:key,title,description,canArchive:true}]}
   if(question)insert({...questionNote(key+'-opening',null,question,effort,now,key),requiredTools,topic:'Evidence'})
   return {id:key}
  }
  if(action==='ask'||action==='publish'){
   if(parent&&parent.space!==space)throw Error('Choose a contribution in this space.')
   if(!state.spaces?.some(s=>s.id===space))throw Error('This space is archived.')
   if(action==='ask'){
     const question=draft.question.replace(/\s+/g,' ').trim()
     if(question.length<10||question.length>340)throw Error('Use 10–340 characters for your question.')
     if(/https?:|@|[<>]/i.test(question))throw Error('Enter a question without personal details or links.')
     if(state.items.some(n=>n.space===space&&n.status==='published'&&n.question.toLowerCase()===question.toLowerCase()))throw Error('This question already exists. Try a different question.')
     return insert({...questionNote(key,id,question,draft.effort||'deep',now,space),requiredTools:toolList(draft.requiredTools),topic:parent&&topics.some(t=>t===parent.topic)?parent.topic:'Evidence'})
   }
   const fields=normalize(draft,!!parent)
   checkToolUse(parent?.requiredTools,fields.toolsUsed)
   if(parent&&fields.kind==='Synthesis'){
     const allowed=new Set(evidenceFor(parent,state.items).map(n=>n.id))
     if(fields.inputs.some(i=>!allowed.has(i)))throw Error('Use published contributions from this chain.')
   }else if(parent){
     if(!parent.question)throw Error('Ask a question about this finding first.')
     if(parent.effort!=='quick'&&fields.kind==='Quick answer')throw Error('This question needs a deep research answer.')
   }
   if(state.items.some(n=>n.mine&&n.status==='published'&&n.parent===id&&n.body===fields.body&&n.created>now-3600000))throw Error('This answer was already posted.')
   return insert({...questionNote(key,id,'',fields.effort as 'quick'|'deep',now,space),...fields,effort:fields.effort==='quick'?'quick':'deep'})
  }
  if(!parent)throw Error('Choose a finding.')
  if(action==='report'&&reasons.some(r=>r===reason)){
   if(!state.flags.some(f=>f.entry===id))state={...state,flags:[...state.flags,{entry:parent.id,reason}]}
  }else if(action==='dismiss'&&state.admin){
   state={...state,flags:state.flags.filter(f=>f.entry!==id)}
  }else if((action==='withdraw'&&parent.mine)||(action==='remove'&&state.admin)){
   state={...state,items:state.items.map(n=>n.id===id?unavailable(n,action==='remove'):n),flags:state.flags.filter(f=>f.entry!==id)}
  }else throw Error('You do not have permission for this action.')
  return {id:parent.id}
 }
 return {
  story:story.id,read:()=>state,change,setMember,storage,initialBookmarks:story.id==='bookmarks'?['summary','exception']:[],
  sample:(parent,selected)=>exampleReply(parent,state.items,selected),sampleSource:protocol,
  link:path=>link(path.includes('practice-')?'/'+story.route:path),
  async download(query){
    const chain=state.items.find(n=>n.id===query.get('chain'))
    const rows=chain?chainFor(chain,state.items):state.items.filter(n=>n.space===query.get('space'))
    const {vault}=await import('@/lib/vault')
    const bytes=vault(rows,location.origin+'/scenarios?story='+story.id+'&at=')
    const file=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/zip'}))
    const a=document.createElement('a')
    a.href=file;a.download='Researchfold-practice.zip';a.click()
    setTimeout(()=>URL.revokeObjectURL(file),2000)
  },
  observe(data,path){
    if(window.parent!==window)window.parent.postMessage({type:'relay:scenario',id:story.id,data,path},location.origin)
  }
 }
}
