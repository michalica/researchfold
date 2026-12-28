import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'

const fields={
 spaces:'id,title,description,owner_id,created,archived',
 findings:'id,parent,space,author_id,alias,topic,kind,title,body,limitation,question,effort,report,inputs,sources,created,basis,model_used,effort_used,required_tools,tools_used,via_mcp,assisted,status'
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
  if(row.status!=='published')assert(!row.body&&!row.title&&!row.question&&!row.report&&!row.limitation)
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
