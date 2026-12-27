import {isTask,type Note} from './model'

export const colors={Question:'#bc640e',Finding:'#3169c6',Support:'#008569',Challenge:'#ce4859',Synthesis:'#8051bb',Source:'#647980'}
export type Category=keyof typeof colors
export type Point={id:string,title:string,kind:Category,note?:Note,url?:string,degree:number}
export type Edge={from:string,to:string,relation:'cites'|'uses'|'follows'|'answers'|'combines'|'builds on'}
export type Network={nodes:Point[],links:Edge[]}
export type SourceMode='all'|'shared'|'none'

// Retain meaningful query parameters. Two different identifiers may describe one study.
export function citationKey(url:string){
 const u=new URL(url)
 u.hash=''
 for(const key of Array.from(u.searchParams.keys()))if(/^utm_|^(fbclid|gclid)$/i.test(key))u.searchParams.delete(key)
 if(/^(dx\.|www\.)?doi\.org$/.test(u.hostname)){
  let path=u.pathname
  try{path=decodeURIComponent(path)}catch{}
  return 'doi:'+path.toLowerCase()
 }
 if(u.hostname==='pubmed.ncbi.nlm.nih.gov'&&/^\/\d+\/?$/.test(u.pathname))return 'pmid:'+u.pathname.split('/')[1]
 const pmc=u.href.match(/^https:\/\/(?:pmc\.ncbi\.nlm\.nih\.gov|www\.ncbi\.nlm\.nih\.gov\/pmc)\/articles\/(PMC\d+)\/?$/i)
 return pmc?pmc[1].toUpperCase():u.href
}
function category(n:Note):Category{
 if(isTask(n))return 'Question'
 if(n.kind==='Synthesis')return 'Synthesis'
 if(n.kind==='Challenges')return 'Challenge'
 if(n.kind==='Supports'||n.kind==='Replicates')return 'Support'
 return 'Finding'
}
export function network(items:Note[],space:string):Network{
 const entries=items.filter(n=>(!space||n.space===space)&&n.status==='published')
 const nodes=new Map<string,Point>(),links:Edge[]=[]
 for(const note of entries)nodes.set(note.id,{id:note.id,title:note.title,kind:category(note),note,degree:0})
 function add(from:string,to:string,relation:Edge['relation']){
  const a=nodes.get(from),b=nodes.get(to)
  if(!a||!b||a===b)return
  a.degree++;b.degree++;links.push({from,to,relation})
 }
 for(const n of entries){
  if(n.parent)add(n.id,n.parent,isTask(n)?'follows':n.kind==='Synthesis'?'combines':nodes.get(n.parent)?.note?.question?'answers':'builds on')
  for(const id of new Set(n.inputs))add(n.id,id,'uses')
  const seen=new Set<string>()
  for(const s of n.sources){
   const id='source:'+citationKey(s.url)
   if(seen.has(id))continue
   seen.add(id)
   if(!nodes.has(id))nodes.set(id,{id,title:s.label,url:s.url,kind:'Source',degree:0})
   add(n.id,id,'cites')
  }
 }
 return {nodes:[...nodes.values()],links}
}
export function neighborhood(graph:Network,mode:SourceMode,focus:string,depth:number):Network{
 let nodes=graph.nodes.filter(n=>!n.url||mode==='all'||mode==='shared'&&n.degree>1||n.id===focus)
 const allowed=new Set(nodes.map(n=>n.id))
 if(focus&&allowed.has(focus)){
  const seen=new Set([focus])
  for(let i=0;i<depth;i++){
   const prev=new Set(seen)
   for(const {from,to} of graph.links){
    if(prev.has(from)&&allowed.has(to))seen.add(to)
    if(prev.has(to)&&allowed.has(from))seen.add(from)
   }
  }
  nodes=nodes.filter(n=>seen.has(n.id))
 }
 const ids=new Set(nodes.map(n=>n.id))
 return {nodes,links:graph.links.filter(e=>ids.has(e.from)&&ids.has(e.to))}
}

// Lineage follows the parent field only. A citation or synthesis input is not a parent.
export function ancestry(points:Map<string,Point>,start:string){
 const path:Point[]=[],seen=new Set<string>()
 let current=points.get(start)
 while(current?.note&&!seen.has(current.id)){
  path.push(current)
  seen.add(current.id)
  current=current.note.parent?points.get(current.note.parent):undefined
 }
 return path.reverse()
}
export function treeRoots(entries:Point[]){
 const ids=new Set(entries.filter(n=>n.note).map(n=>n.id))
 return entries.filter(n=>n.note&&(!n.note.parent||!ids.has(n.note.parent)))
}

// No root means every visible chain. The space label is layout metadata only.
export function branchLayout(entries:Point[],root?:string){
 const children=new Map<string,Point[]>()
 for(const n of entries){
  const p=n.note?.parent
  if(!p)continue
  if(!children.has(p))children.set(p,[])
  children.get(p)!.push(n)
 }
 const positions=new Map<string,{n:Point,x:number,y:number}>()
 let leaves=0,height=0
 function visit(n:Point,level:number){
  const pos={n,x:0,y:level*148+24}
  positions.set(n.id,pos)
  height=Math.max(height,pos.y+128)
  const xs:number[]=[]
  for(const child of children.get(n.id)||[])if(!positions.has(child.id))xs.push(visit(child,level+1))
  pos.x=xs.length?(xs[0]+xs[xs.length-1])/2:124+leaves++*234
  return pos.x
 }
 if(root){
  const first=entries.find(n=>n.id===root&&n.note)
  if(first)visit(first,0)
 }else{
  for(const start of treeRoots(entries))visit(start,1)
 }
 const width=leaves*234+14
 return {positions,width,height}
}
