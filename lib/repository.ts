import {normalize, reasons, evidenceFor,topics,neat,type Effort,type Note, type Snapshot} from './model'
import {seeds} from './seeds'

export type Identity = {uid:string,admin:boolean} | null
const initAt = Date.UTC(2026,11,25,9)
type Row={model_used:string,effort_used:string,via_mcp:number,effort:string,report:string,inputs:string,space:string,id:string,parent:string|null,title:string,alias:string,author_id:string,sources:string,kind:string,topic:string,body:string,limitation:string,question:string,basis:string,assisted:number,status:string,created:number}
const seedEfforts=new Map(seeds.map(s=>[s.id,s.effort]))
function depth(row:Row):Effort{
 return row.effort==='quick'||(row.author_id==='relay:original'&&seedEfforts.get(row.id)==='quick')?'quick':'deep'
}
async function init(db:D1Database){
 const present=await db.prepare("SELECT id FROM findings WHERE author_id='relay:original' LIMIT 1").first()
 if(present)return
 await db.batch(seeds.map((s,i)=>db.prepare("INSERT OR IGNORE INTO findings (id,parent,title,alias,author_id,kind,topic,body,limitation,question,sources,created,basis,assisted) VALUES (?,?,?,'Researchfold','relay:original',?,?,?,?,?,?,?,?,1)")
    .bind(s.id,s.parent,s.title,s.kind,s.topic,s.body,s.limitation,s.question,JSON.stringify(s.sources),initAt+i,s.basis)))
}
export async function snapshot(db:D1Database, who:Identity):Promise<Snapshot>{
 await init(db)
 const rows=await db.prepare("SELECT * FROM findings ORDER BY created DESC").all<Row>()
 const items=rows.results.map((r):Note=>{
  const visible=r.status==='published'
  return {modelUsed:visible?r.model_used:'',effortUsed:visible?r.effort_used:'',viaMcp:visible&&!!r.via_mcp,effort:depth(r),report:visible?r.report:"",inputs:visible?JSON.parse(r.inputs):[],space:r.space,id:r.id,parent:r.parent,title:visible?r.title:(r.status==='withdrawn'?'Withdrawn by author':'Removed by moderator'),alias:visible?(r.author_id==='relay:original'?'Researchfold':r.alias):'',kind:visible?r.kind:'Unavailable',topic:visible?r.topic:'Other',body:visible?r.body:'',limitation:visible?r.limitation:'',question:visible?r.question:'',sources:visible?JSON.parse(r.sources):[],created:r.created,assisted:!!r.assisted,basis:visible?r.basis:'',status:r.status,mine:!!who&&who.uid===r.author_id,original:r.author_id==='relay:original'}
 })
 const flags=who?.admin?(await db.prepare("SELECT entry,reason FROM reports ORDER BY created DESC").all<{entry:string,reason:string}>()).results:[]
 return {items,flags,member:!!who,admin:!!who?.admin}
}
export class Problem extends Error {
 status:number
 constructor(message:string,status=400){super(message);this.status=status}
}
export async function update(db:D1Database,who:Identity,raw:unknown,channel:'web'|'mcp'='web'){
 const agent=channel==='mcp'?1:0
 if(!who)throw new Problem('Please sign in to contribute.',401)
 if(!raw||typeof raw!=='object')throw new Problem('Invalid request.')
 const alias=agent?'Research agent':'Contributor'
 const {action,id,draft,reason,space='ms'}=raw as Record<string,unknown>
 if(action==='new-space'){
  const d=draft as {title:string,question:string,effort?:Effort}
  if(!d||[d.title,d.question].some(v=>typeof v!=='string'||/https?:|@|[<>]/i.test(v)))throw new Problem('Use a name and a question with no private information or links.')
  const title=d.title.replace(/\s+/g,' ').trim(),question=d.question.trim()
  if(title.length<3||title.length>50||question.length<10||question.length>320)throw new Problem('Check the space name and research question.')
  if(['multiple sclerosis','ms','sclerosis multiplex','archived space'].includes(title.toLowerCase()))throw new Problem('That space already exists. Try adding a finding there.')
  const sid='s-'+crypto.randomUUID(),now=Date.now()
  const record=await db.prepare(`INSERT INTO findings(id,space,parent,title,alias,author_id,kind,topic,body,limitation,question,sources,created,basis,assisted,effort)
   SELECT ?,?,NULL,?,?,?,'Open question',?,'This question starts a new research space. Look for published evidence and share a finding that could help answer it.','This is a question for investigation. It makes no claim about the answer.',?,'[]',?,'Starting question',0,?
   WHERE NOT EXISTS (SELECT 1 FROM findings WHERE kind='Open question' AND status='published' AND lower(topic)=lower(?))
   AND (SELECT count(*) FROM findings WHERE author_id=? AND kind='Open question' AND created>?)<3`).bind(sid,sid,question,alias,who.uid,title,question,now,d.effort==='quick'?'quick':'deep',title,who.uid,now-86400000).run()
  if(!record.meta.changes)throw new Problem('That space exists or you have reached the daily limit of three new spaces.',409)
  return {id:sid}
 }
 if(id!=null && (typeof id!=='string'|| !/^[a-z0-9-]{1,60}$/.test(id)))throw new Problem('Invalid finding.')
 if(action!=='publish'&&action!=='ask'&&!id)throw new Problem('Choose a finding.')
 if(action==='publish'&&id===undefined)throw new Problem('Choose a starting point.')
 const existing=id?await db.prepare("SELECT * FROM findings WHERE id=?").bind(id).first<Row>():null
 if(id && existing?.status!=='published')throw new Problem('This finding is no longer available.',404)
 if(action==='publish'||action==='ask'){
  if(typeof space!=='string'||(existing&&existing.space!==space))throw new Problem('The selected finding belongs to another space.')
  if(space!=='ms'&&!(await db.prepare("SELECT id FROM findings WHERE id=? AND kind='Open question' AND status='published'").bind(space).first()))throw new Problem('This space is archived.')
  if(action==='ask'){
   const d=draft as {question:string,effort:Effort}
   if(!d||!['quick','deep'].includes(d.effort)||[d.question].some(v=>typeof v!=='string'||/https?:|@|[<>\u0000-\u0008\u202a-\u202e]/i.test(v)))throw new Problem('Enter a question without personal details or links.')
   const question=d.question.replace(/\s+/g,' ').trim()
   if(question.length<10||question.length>340)throw new Problem('Use 10–340 characters for your question.')
   const topic=existing&&topics.some(t=>t===existing.topic)?existing.topic:'Evidence'
   const qid=crypto.randomUUID(),now=Date.now()
   const record=await db.prepare(`INSERT INTO findings(id,space,parent,title,alias,author_id,kind,topic,body,limitation,question,sources,created,basis,effort,assisted,via_mcp)
    SELECT ?,?,?,?,?,?,'Question',?,'','',?,'[]',?,'Open question',?,?,?
    WHERE (SELECT count(*) FROM findings WHERE author_id=? AND created>?)<12
    AND NOT EXISTS (SELECT 1 FROM findings WHERE space=? AND status='published' AND lower(question)=lower(?))
    AND (? IS NULL OR EXISTS (SELECT 1 FROM findings WHERE id=? AND status='published'))`)
    .bind(qid,space,id??null,question,alias,who.uid,topic,question,now,d.effort,agent,agent,who.uid,now-3600000,space,question,id??null,id??null).run()
   if(!record.meta.changes)throw new Problem('Check for a duplicate question, a withdrawn post or the hourly limit.',409)
   return {id:qid}
  }
  let p
  try{p=normalize(draft as Parameters<typeof normalize>[0],Boolean(id))}
  catch(e){throw new Problem(e instanceof Error?e.message:'Check the form fields.')}
  if(p.kind==='Synthesis'){
   const {items}=await snapshot(db,who)
   const anchor=items.find(n=>n.id===id&&n.status==='published')
   const allowed=new Set(anchor?evidenceFor(anchor,items).map(n=>n.id):[])
   if(p.inputs.some(i=>!allowed.has(i)))throw new Problem('Use published contributions from this chain. Reload to check for withdrawals.',409)
  }else if(existing){
   if(!existing.question)throw new Problem('Start a follow-up question on this finding first.')
   if(p.kind==='Quick answer'&&depth(existing)!=='quick')throw new Problem('This question needs a deep research answer.')
  }
  const draftId=(raw as {draftId?:string}).draftId
  if(draftId){
   if(typeof draftId!=='string')throw new Problem('Invalid draft.')
   const original=await db.prepare("SELECT id FROM drafts WHERE id=? AND author_id=? AND entry=? AND created>?").bind(draftId,who.uid,id,Date.now()-604800000).first()
   if(!original)throw new Problem('This draft has expired or was already published.')
   p.assisted=true
  }
  const rid=crypto.randomUUID(),now=Date.now()
  const stmt=db.prepare(`INSERT INTO findings(id,space,parent,title,alias,author_id,kind,topic,body,limitation,question,sources,created,basis,assisted,effort,report,inputs,via_mcp,model_used,effort_used)
   SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE
   (SELECT count(*) FROM findings WHERE author_id=? AND created>?) < 12 AND NOT EXISTS
   (SELECT 1 FROM findings WHERE author_id=? AND body=? AND parent IS ? AND status='published' AND created>?)
   AND (? IS NULL OR EXISTS (SELECT 1 FROM findings WHERE id=? AND status='published'))
   AND (? IS NULL OR EXISTS (SELECT 1 FROM drafts WHERE id=? AND author_id=? AND entry=? AND created>?))
   AND (SELECT count(*) FROM findings WHERE id IN (SELECT value FROM json_each(?)) AND status='published' AND space=?)=?`)
  const insert=stmt.bind(rid,space,id,p.title,alias,who.uid,p.kind,p.topic,p.body,p.limitation,p.question,JSON.stringify(p.sources),now,p.basis,p.assisted||agent?1:0,p.effort,p.report,JSON.stringify(p.inputs),agent,p.modelUsed,p.effortUsed,
    who.uid,now-3600000,who.uid,p.body,id,now-3600000,id,id,draftId||null,draftId||null,who.uid,id,now-604800000,JSON.stringify(p.inputs),space,p.inputs.length)
  const result=draftId?(await db.batch([insert,db.prepare('DELETE FROM drafts WHERE id=? AND author_id=? AND EXISTS (SELECT id FROM findings WHERE id=?)').bind(draftId,who.uid,rid)]))[0]:await insert.run()
  if(!result.meta.changes)throw new Problem('Could not post. Check for a duplicate answer, a withdrawn contribution or the limit of 12 posts per hour.',409)
  return {id:rid}
 }
 if(action==='report'){
  if(!reasons.includes(reason as typeof reasons[number]))throw new Problem('Select a reason.')
  await db.prepare("INSERT OR IGNORE INTO reports(entry,user_id,reason,created) VALUES(?,?,?,?)").bind(id,who.uid,reason,Date.now()).run()
  return {ok:true}
 }
 if(action==='dismiss'&&who.admin){
  await db.prepare("DELETE FROM reports WHERE entry=?").bind(id).run()
  return {ok:true}
 }
 if((action==='withdraw'&&existing?.author_id===who.uid)||(action==='remove'&&who.admin)){
  await db.batch([db.prepare("UPDATE findings SET status=?,title='',body='',limitation='',question='',report='',model_used='',effort_used='',inputs='[]',sources='[]',alias='' WHERE id=? AND status='published'").bind(action==='remove'?'removed':'withdrawn',id),db.prepare("DELETE FROM reports WHERE entry=?").bind(id)])
  return {ok:true}
 }
 throw new Problem('You do not have permission for this action.',403)
}
