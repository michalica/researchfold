import {toolList,checkToolUse} from './research-tools'
import {spaceFields,type Space} from './spaces'
import {normalize, reasons, evidenceFor,topics,neat,type Effort,type Note, type Snapshot} from './model'
import {recommend} from './recommendations'
import {seeds} from './seeds'

export type Identity = {uid:string,admin:boolean} | null
const initAt = Date.UTC(2026,11,25,9)
type Row={plain_aim:string,plain_method:string,plain_confidence:string,plain_result:string,plain_why:string,plain_limits:string,required_tools:string,tools_used:string,input_count?:number,quick_count?:number,chain_count?:number,answer_count?:number,link_count?:number,has_report?:number,model_used:string,effort_used:string,via_mcp:number,effort:string,report:string,inputs:string,space:string,id:string,parent:string|null,title:string,alias:string,author_id:string,sources:string,kind:string,topic:string,body:string,limitation:string,question:string,basis:string,assisted:number,status:string,created:number}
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
export async function draftScope(who:Identity){
 if(!who)return undefined
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('researchfold:drafts:'+who.uid))
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}

// Expand only the requested trees, retaining withdrawn nodes for ancestry.
const trees = `WITH RECURSIVE ancestors(id,parent) AS (
 SELECT id,parent FROM findings WHERE id IN (SELECT value FROM json_each(?))
 UNION SELECT f.id,f.parent FROM findings f JOIN ancestors a ON f.id=a.parent
), branch(id) AS (
 SELECT id FROM ancestors
 UNION SELECT f.id FROM findings f JOIN branch b ON f.parent=b.id
) `
const compact = `plain_aim,plain_method,plain_confidence,plain_result,plain_why,plain_limits,id,space,parent,title,alias,author_id,kind,topic,body,limitation,
 question,sources,created,basis,assisted,effort,inputs,via_mcp,model_used,effort_used,required_tools,tools_used,status,
 '' AS report,length(trim(report))>0 AS has_report`
type Read = {mode:'feed',cursor?:string} | {mode:'branch',id:string} |
 {mode:'queue',space?:string} | {mode:'space',space:string}

export async function webSnapshot(db:D1Database,who:Identity,key:string,cursor?:string){
 const params=new URLSearchParams(key)
 const branch=params.get('branch'),space=params.get('space')
 const read:Read|undefined=params.has('feed')?{mode:'feed',cursor}:
  branch?{mode:'branch',id:branch}:space?{mode:'space',space}:undefined
 const result=await snapshot(db,who,read,true)
 if(read?.mode==='feed'&&!cursor){
  // The landing page only contains 24 cards. Use the complete question set
  // without loading reports, user IDs, source lists or finding bodies.
  const rows=await db.prepare(`SELECT id,space,question,parent,kind,status,created,inputs,required_tools
    FROM findings WHERE status='published' AND space IN (SELECT id FROM spaces WHERE archived=0)
    AND (question!='' OR parent IN (SELECT id FROM findings WHERE status='published' AND question!=''))`)
   .all<Pick<Row,'id'|'space'|'question'|'parent'|'kind'|'status'|'created'|'inputs'|'required_tools'>>()
  result.recommendations=recommend(rows.results.map(n=>({...n,requiredTools:toolList(JSON.parse(n.required_tools)),inputs:JSON.parse(n.inputs)})))
 }
 return {...result,readKey:key}
}

export async function snapshot(db:D1Database, who:Identity, read?:Read, includeDirectory=false):Promise<Snapshot>{
 await init(db)
 let feed:string[]|undefined,cursor:string|undefined
 let query=db.prepare("SELECT * FROM findings ORDER BY created DESC,id DESC")
 if(read?.mode==='feed'){
  const match=read.cursor?.match(/^(\d{1,15}):([a-z0-9-]{1,60})$/)
  if(read.cursor&&!match)throw new Problem('Invalid page cursor.')
  const page=await db.prepare(`SELECT id,created FROM findings
   WHERE space IN (SELECT id FROM spaces WHERE archived=0) AND status='published' AND author_id!='relay:original'
   AND (created,id)<(?,?) ORDER BY created DESC,id DESC LIMIT 25`)
   .bind(match?Number(match[1]):Number.MAX_SAFE_INTEGER,match?.[2]??'').all<{id:string,created:number}>()
  feed=page.results.slice(0,24).map(x=>x.id)
  if(page.results.length>24)cursor=page.results[23].created+':'+page.results[23].id
  else feed.push(...seeds.map(x=>x.id))
  // Only cards cross the wire. Compute counts on complete trees, including
  // ancestry through tombstones. Synthesis sizing uses its selected input IDs.
  query=db.prepare(`WITH RECURSIVE cards AS (
    SELECT * FROM findings WHERE id IN (SELECT value FROM json_each(?))
   ), ancestors(id,parent) AS (
    SELECT id,parent FROM cards
    UNION SELECT f.id,f.parent FROM findings f JOIN ancestors a ON f.id=a.parent
   ), branch(id,root,status) AS (
    SELECT f.id,f.id,f.status FROM findings f JOIN ancestors a ON a.id=f.id WHERE a.parent IS NULL
    UNION ALL SELECT f.id,b.root,f.status FROM findings f JOIN branch b ON f.parent=b.id
   ), sizes AS (
    SELECT root,sum(status='published') AS total FROM branch GROUP BY root
   ), answers AS (
    SELECT f.parent,count(distinct f.id) AS total,count(distinct json_extract(s.value,'$.url')) AS links
    FROM findings f LEFT JOIN json_each(f.sources) s
    WHERE f.parent IN (SELECT id FROM cards) AND f.status='published'
     AND f.kind NOT IN ('Question','Open question','Synthesis') GROUP BY f.parent
   )
   SELECT ${compact},
    (SELECT total FROM branch JOIN sizes USING(root) WHERE branch.id=c.id) AS chain_count,
    coalesce((SELECT total FROM answers WHERE parent=c.id),0) AS answer_count,
    coalesce((SELECT links FROM answers WHERE parent=c.id),0) AS link_count,
    (SELECT count(*) FROM findings i WHERE i.id IN (SELECT value FROM json_each(c.inputs))
     AND i.status='published') AS input_count,
    (SELECT count(*) FROM findings i WHERE i.id IN (SELECT value FROM json_each(c.inputs))
     AND i.status='published' AND i.kind='Quick answer' AND trim(i.report)='') AS quick_count
    FROM cards c ORDER BY created DESC,id DESC`).bind(JSON.stringify(feed))
 }else if(read?.mode==='branch'){
  query=db.prepare(trees+`SELECT * FROM findings WHERE id IN (SELECT id FROM branch)
   ORDER BY created DESC,id DESC`).bind(JSON.stringify([read.id]))
 }else if(read?.mode==='queue'){
  query=db.prepare(`SELECT ${compact} FROM findings WHERE status='published' AND
   ((? IS NULL OR space=?) AND
    (question!='' OR parent IN (SELECT id FROM findings WHERE question!='' AND status='published')))
    ORDER BY created DESC,id DESC`).bind(read.space??null,read.space??null)
 }else if(read?.mode==='space'){
  query=db.prepare('SELECT * FROM findings WHERE space=? ORDER BY created DESC,id DESC').bind(read.space)
 }
 const rows=await query.all<Row>()
 const items=rows.results.map((r):Note=>{
  const visible=r.status==='published'
  const card=visible&&read?.mode==='feed'?{
   chain:r.chain_count??1,answers:r.answer_count??0,links:r.link_count??0,
   inputs:r.input_count??0,quick:r.quick_count??0
  }:undefined
  return {card,plainAim:visible?r.plain_aim:'',plainMethod:visible?r.plain_method:'',plainConfidence:visible?r.plain_confidence:'',plainResult:visible?r.plain_result:'',plainWhy:visible?r.plain_why:'',plainLimits:visible?r.plain_limits:'',requiredTools:visible?toolList(JSON.parse(r.required_tools)):[],toolsUsed:visible?toolList(JSON.parse(r.tools_used)):[],
   hasReport:visible&&!!r.has_report,modelUsed:visible?r.model_used:'',effortUsed:visible?r.effort_used:'',viaMcp:visible&&!!r.via_mcp,effort:depth(r),report:visible?r.report:"",inputs:visible?JSON.parse(r.inputs):[],space:r.space,id:r.id,parent:r.parent,title:visible?r.title:(r.status==='withdrawn'?'Withdrawn by author':'Removed by moderator'),alias:visible?(r.author_id==='relay:original'?'Researchfold':r.alias):'',kind:visible?r.kind:'Unavailable',topic:visible?r.topic:'Other',body:visible?r.body:'',limitation:visible?r.limitation:'',question:visible?r.question:'',sources:visible?JSON.parse(r.sources):[],created:r.created,assisted:!!r.assisted,basis:visible?r.basis:'',status:r.status,mine:!!who&&who.uid===r.author_id,original:r.author_id==='relay:original'}
 })
 const flags=who?.admin?(await db.prepare("SELECT entry,reason FROM reports ORDER BY created DESC").all<{entry:string,reason:string}>()).results:[]
 const current=includeDirectory?undefined:read?.mode==='space'?read.space:read?.mode==='branch'?items[0]?.space:undefined
 const spaces=(await db.prepare(`SELECT id,title,description,
  CASE WHEN id!='ms' AND (owner_id=? OR ?=1) THEN 1 ELSE 0 END AS permitted
  FROM spaces WHERE archived=0
  AND (? IS NULL OR id=?) ORDER BY created,id`).bind(who?.uid??null,who?.admin?1:0,current??null,current??null)
  .all<Space & {permitted:number}>()).results.map(({permitted,...s})=>({...s,canArchive:!!permitted}))
 return {spaces,webSession:!!who&&/^(email|google):/.test(who.uid),scope:await draftScope(who),feed,cursor,items,flags,member:!!who,admin:!!who?.admin}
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
  let fields
  try{fields=spaceFields(draft)}catch(e){throw new Problem((e as Error).message)}
  const {title,description,question,effort,requiredTools}=fields
  const sid='s-'+crypto.randomUUID(),now=Date.now()
  const create=db.prepare(`INSERT INTO spaces(id,title,description,owner_id,created)
   SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM spaces WHERE archived=0 AND lower(title)=lower(?))
   AND (SELECT count(*) FROM spaces WHERE owner_id=? AND created>?)<3`)
   .bind(sid,title,description,who.uid,now,title,who.uid,now-86400000)
  const questionId=question?crypto.randomUUID():undefined
  const writes=[create]
  if(questionId){
   writes.push(db.prepare(`INSERT INTO findings(id,space,parent,title,alias,author_id,kind,topic,body,limitation,question,sources,created,basis,assisted,effort,required_tools)
    SELECT ?,?,NULL,?,?,?,'Question','Evidence','','',?,'[]',?,'Open question',0,?,?
    WHERE EXISTS(SELECT 1 FROM spaces WHERE id=?)`)
    .bind(questionId,sid,question,alias,who.uid,question,now,effort,JSON.stringify(requiredTools),sid))
  }
  const [record]=await db.batch(writes)
  if(!record.meta.changes)throw new Problem('That space exists or you have reached the daily limit of three new spaces.',409)
  return {id:sid,questionId}
 }
 if(id!=null && (typeof id!=='string'|| !/^[a-z0-9-]{1,60}$/.test(id)))throw new Problem('Invalid finding.')
 if(action==='archive-space'&&typeof id==='string'){
  const result=await db.prepare(`UPDATE spaces SET archived=1,title='',description=''
   WHERE id=? AND id!='ms' AND archived=0 AND (owner_id=? OR ?=1)`).bind(id,who.uid,who.admin?1:0).run()
  if(!result.meta.changes)throw new Problem('You cannot archive this space.',403)
  return {ok:true}
 }
 if(action!=='publish'&&action!=='ask'&&!id)throw new Problem('Choose a finding.')
 if(action==='publish'&&id===undefined)throw new Problem('Choose a starting point.')
 const existing=id?await db.prepare("SELECT * FROM findings WHERE id=?").bind(id).first<Row>():null
 if(id && existing?.status!=='published')throw new Problem('This finding is no longer available.',404)
 if(action==='publish'||action==='ask'){
  if(typeof space!=='string'||(existing&&existing.space!==space))throw new Problem('The selected finding belongs to another space.')
  if(!(await db.prepare("SELECT id FROM spaces WHERE id=? AND archived=0").bind(space).first()))throw new Problem('This space is archived.')
  if(action==='ask'){
   const d=draft as {question:string,effort:Effort,requiredTools?:unknown}
   if(!d||!['quick','deep'].includes(d.effort)||[d.question].some(v=>typeof v!=='string'||/https?:|@|[<>\u0000-\u0008\u202a-\u202e]/i.test(v)))throw new Problem('Enter a question without personal details or links.')
   const question=d.question.replace(/\s+/g,' ').trim()
   if(question.length<10||question.length>340)throw new Problem('Use 10–340 characters for your question.')
   let required
   try{required=toolList(d.requiredTools)}catch(e){throw new Problem((e as Error).message)}
   const topic=existing&&topics.some(t=>t===existing.topic)?existing.topic:'Evidence'
   const qid=crypto.randomUUID(),now=Date.now()
   const record=await db.prepare(`INSERT INTO findings(id,space,parent,title,alias,author_id,kind,topic,body,limitation,question,sources,created,basis,effort,assisted,via_mcp,required_tools)
    SELECT ?,?,?,?,?,?,'Question',?,'','',?,'[]',?,'Open question',?,?,?,?
    WHERE EXISTS (SELECT 1 FROM spaces WHERE id=? AND archived=0) AND (SELECT count(*) FROM findings WHERE author_id=? AND created>?)<12
    AND NOT EXISTS (SELECT 1 FROM findings WHERE space=? AND status='published' AND lower(question)=lower(?))
    AND (? IS NULL OR EXISTS (SELECT 1 FROM findings WHERE id=? AND status='published'))`)
    .bind(qid,space,id??null,question,alias,who.uid,topic,question,now,d.effort,agent,agent,JSON.stringify(required),space,who.uid,now-3600000,space,question,id??null,id??null).run()
   if(!record.meta.changes)throw new Problem('Check for a duplicate question, a withdrawn post or the hourly limit.',409)
   return {id:qid}
  }
  let p
  try{
   p=normalize(draft as Parameters<typeof normalize>[0],Boolean(id))
   if(existing)checkToolUse(toolList(JSON.parse(existing.required_tools)),p.toolsUsed)
  }
  catch(e){throw new Problem(e instanceof Error?e.message:'Check the form fields.')}
  if(p.kind==='Synthesis'){
   const {items}=await snapshot(db,who,{mode:"branch",id:String(id)})
   const anchor=items.find(n=>n.id===id&&n.status==='published')
   const allowed=new Set(anchor?evidenceFor(anchor,items).map(n=>n.id):[])
   if(p.inputs.some(i=>!allowed.has(i)))throw new Problem('Use related, published findings. Reload to check for withdrawals.',409)
  }else if(existing){
   if(!existing.question)throw new Problem('Ask a question about this finding first.')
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
  const stmt=db.prepare(`INSERT INTO findings(id,space,parent,title,alias,author_id,kind,topic,body,limitation,question,sources,created,basis,assisted,effort,report,inputs,via_mcp,model_used,effort_used,required_tools,tools_used,plain_aim,plain_method,plain_confidence,plain_result,plain_why,plain_limits)
   SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE
   EXISTS (SELECT 1 FROM spaces WHERE id=? AND archived=0) AND (SELECT count(*) FROM findings WHERE author_id=? AND created>?) < 12 AND NOT EXISTS
   (SELECT 1 FROM findings WHERE author_id=? AND body=? AND parent IS ? AND status='published' AND created>?)
   AND (? IS NULL OR EXISTS (SELECT 1 FROM findings WHERE id=? AND status='published'))
   AND (? IS NULL OR EXISTS (SELECT 1 FROM drafts WHERE id=? AND author_id=? AND entry=? AND created>?))
   AND (SELECT count(*) FROM findings WHERE id IN (SELECT value FROM json_each(?)) AND status='published' AND space=?)=?`)
  const insert=stmt.bind(rid,space,id,p.title,alias,who.uid,p.kind,p.topic,p.body,p.limitation,p.question,JSON.stringify(p.sources),now,p.basis,p.assisted||agent?1:0,p.effort,p.report,JSON.stringify(p.inputs),agent,p.modelUsed,p.effortUsed,JSON.stringify(p.requiredTools),JSON.stringify(p.toolsUsed),p.plainAim,p.plainMethod,p.plainConfidence,p.plainResult,p.plainWhy,p.plainLimits,
    space,who.uid,now-3600000,who.uid,p.body,id,now-3600000,id,id,draftId||null,draftId||null,who.uid,id,now-604800000,JSON.stringify(p.inputs),space,p.inputs.length)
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
  await db.batch([db.prepare("UPDATE findings SET status=?,title='',plain_aim='',plain_method='',plain_confidence='',plain_result='',plain_why='',plain_limits='',body='',limitation='',question='',report='',model_used='',effort_used='',required_tools='[]',tools_used='[]',inputs='[]',sources='[]',alias='' WHERE id=? AND status='published'").bind(action==='remove'?'removed':'withdrawn',id),db.prepare("DELETE FROM reports WHERE entry=?").bind(id)])
  return {ok:true}
 }
 throw new Problem('You do not have permission for this action.',403)
}
