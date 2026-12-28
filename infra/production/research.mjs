import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'

const fields={
 spaces:'id,title,description,owner_id,created,archived',
 findings:'id,parent,space,author_id,alias,topic,kind,title,body,plain_aim,plain_method,plain_confidence,plain_result,plain_why,plain_limits,limitation,question,effort,report,inputs,sources,created,basis,model_used,effort_used,required_tools,tools_used,via_mcp,assisted,status'
}
async function read(query){
 const snapshot={}
 for(const [table,cols] of Object.entries(fields)){
  const rows=await query('SELECT '+cols+' FROM '+table+' ORDER BY id')
  assert(rows.length===(await query('SELECT count(*) AS n FROM '+table))[0].n,'Incomplete snapshot')
  snapshot[table]=rows
 }
 return snapshot
}
export async function promote(source,target){
 const data=await read(source),current=await read(target)
 const spaces=new Set(data.spaces.map(s=>s.id))
 const parents=new Map(data.findings.map(r=>[r.id,r.space]))
 assert(spaces.has('ms')&&parents.size,'Expected populated staging')
 for(const row of data.findings){
  assert(spaces.has(row.space)&&['published','removed','withdrawn'].includes(row.status))
  if(row.status!=='published')assert(!row.body&&!row.plain_aim&&!row.plain_method&&!row.plain_confidence&&!row.plain_result&&!row.plain_why&&!row.plain_limits&&!row.title&&!row.question&&!row.report&&!row.limitation)
  let inputs
  try{inputs=JSON.parse(row.inputs)}catch{throw Error('Invalid synthesis inputs')}
  assert(Array.isArray(inputs))
  for(const id of [...inputs,...(row.parent?[row.parent]:[])])assert(parents.get(id)===row.space,'Invalid research link')
 }
 const plan=[]
 for(const [table,cols] of Object.entries(fields)){
  const missing=new Map(data[table].map(row=>[row.id,row]))
  for(const row of current[table]){
   assert(same(missing.get(row.id),row),'Production conflict in '+table)
   missing.delete(row.id)
  }
  if(!missing.size)continue
  const values=cols.split(',').map(col=>"json_extract(value,'$."+col+"')")
  const payload=JSON.stringify([...missing.values()])
  assert(Buffer.byteLength(payload)<950000,'Snapshot too large for single import')
  plan.push(['INSERT INTO '+table+' ('+cols+') SELECT '+values.join(',')+' FROM json_each(?)',[payload]])
 }
 for(const args of plan)await target(...args)
 assert(same(data,await read(target)),'Production verification failed')
 assert(same(data,await read(source)),'Staging changed during transfer')
 const users=new Set([...data.spaces.map(s=>s.owner_id),...data.findings.map(f=>f.author_id)].filter(Boolean))
 const published=data.findings.filter(f=>f.status==='published')
 return {spaces:spaces.size,records:parents.size,published:published.length,questions:published.filter(f=>f.kind==='Open question'||f.kind==='Question').length,
  emailIdentities:[...users].filter(id=>id.startsWith('email:')).length,otherIdentities:[...users].filter(id=>!id.startsWith('email:')&&!id.startsWith('google:')&&id!=='relay:original').length}
}

// For live environments only copy missing published agent work and its ancestry.
// Never replace existing rows or propagate deletions from either environment.
export async function syncMcp(source,target,expected=null){
 const from=await read(source),to=await read(target)
 const byId=rows=>new Map(rows.map(r=>[r.id,r]))
 const existing=byId(to.findings),available=byId(from.findings)
 const spaces=byId(from.spaces),liveSpaces=byId(to.spaces)
 const missing=from.findings.filter(r=>!existing.has(r.id))
 const agents=missing.filter(r=>r.via_mcp===1&&r.status==='published'&&spaces.get(r.space)?.archived===0)
 const rows=new Map(),needed=new Map()
 function include(id,space){
  const row=available.get(id)
  assert(row&&row.space===space&&row.status==='published','Missing or withdrawn dependency')
  if(existing.has(id)){
   assert(same(existing.get(id),row),'Dependency differs in production')
   return
  }
  if(rows.has(id))return
  const room=spaces.get(space)
  assert(room&&!room.archived)
  if(liveSpaces.has(space))assert(same(room,liveSpaces.get(space)),'Space differs in production')
  else needed.set(space,room)
  rows.set(id,row)
  if(row.parent)include(row.parent,space)
  let inputs
  try{inputs=JSON.parse(row.inputs)}catch{throw Error('Invalid inputs')}
  assert(Array.isArray(inputs))
  for(const input of inputs)include(input,space)
 }
 for(const entry of agents)include(entry.id,entry.space)
 const selected=[...rows.values()]
 const reports=async()=> (await source('SELECT DISTINCT entry FROM reports')).filter(r=>rows.has(r.entry)).length
 const stats={staging:from.findings.length,production:to.findings.length,missing:missing.length,agent:agents.length,
  dependencies:rows.size-agents.length,newSpaces:needed.size,reports:await reports(),
  questions:selected.filter(r=>['Question','Open question'].includes(r.kind)).length,
  syntheses:selected.filter(r=>r.kind==='Synthesis').length,
  emailOwned:selected.filter(r=>r.author_id.startsWith('email:')).length}
 if(!expected||!rows.size)return stats
 assert(same(stats,expected),'Transfer scope changed since inspection')
 assert(!stats.reports,'Pending moderation')
 assert(same(from,await read(source))&&same(to,await read(target)),'Data changed during preflight')
 for(const [table,list] of [['spaces',[...needed.values()]],['findings',selected]]){
  if(!list.length)continue
  const cols=fields[table],values=cols.split(',').map(col=>"json_extract(value,'$."+col+"')")
  const payload=JSON.stringify(list)
  assert(Buffer.byteLength(payload)<950000,'Batch too large')
  await target('INSERT INTO '+table+' ('+cols+') SELECT '+values.join(',')+' FROM json_each(?)',[payload])
 }
 const after=await read(target)
 for(const [table,added] of [['spaces',needed],['findings',rows]]){
  const records=byId(after[table])
  for(const row of [...to[table],...added.values()])assert(same(records.get(row.id),row),'Verification failed for '+table)
 }
 assert(same(from,await read(source)),'Source changed during copy')
 return {...stats,inserted:rows.size,verifiedTotal:after.findings.length}
}
