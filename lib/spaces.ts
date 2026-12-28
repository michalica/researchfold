import {toolList} from './research-tools'
export type Space = {id:string,title:string,description:string,canArchive?:boolean}

export function spaceFields(value:unknown){
 const draft=(value??{}) as Record<string,unknown>
 function field(raw:unknown,label:string,min:number,max:number,optional=false){
  if(optional&&raw===undefined)return ''
  if(typeof raw!=='string')throw Error('Check the '+label+'.')
  const text=raw.trim().replace(/\s+/g,' ')
  if(!text&&optional)return ''
  if(text.length<min||text.length>max)throw Error('Use '+min+'–'+max+' characters for the '+label+'.')
  if(/https?:|@|[<>\u0000-\u001f\u202a-\u202e]/i.test(text))throw Error('Leave links and personal information out of the '+label+'.')
  return text
 }
 const title=field(draft.title,'space name',3,50)
 if(['multiple sclerosis','ms','sclerosis multiplex','archived space'].includes(title.toLowerCase()))
  throw Error('That space name is reserved.')
 const question=field(draft.question,'opening question',10,320,true)
 return {title,requiredTools:question?toolList(draft.requiredTools):[],description:field(draft.description,'description',1,320,true),
  question,
  effort:draft.effort==='quick'?'quick' as const:'deep' as const}
}
