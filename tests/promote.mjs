import {DatabaseSync} from 'node:sqlite'
import {readdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {promote,syncMcp} from '../infra/production/research.mjs'
function database(){
 const db=new DatabaseSync(':memory:')
 for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+file,'utf8'))
 return async(sql,params=[])=>db.prepare(sql).all(...params)
}
const source=database(),target=database()
await source("INSERT INTO spaces(id,title,created,owner_id) VALUES('a','Sample',1,'email:demo')")
await source("INSERT INTO findings(id,space,parent,author_id,alias,topic,kind,title,body,limitation,question,sources,created) VALUES('x','a',NULL,'google:demo','alias','topic','Question','Title','text','','?','[]',1),('y','a','x','google:demo','alias','topic','Finding','Answer','sample','','','[]',2)")
await source("INSERT INTO reports VALUES('y','id','reason',1)")
const result=await promote(source,target)
assert.equal(result.records,2)
assert.equal(result.questions,1)
assert.equal((await promote(source,target)).emailIdentities,1)
assert.equal((await target('SELECT * FROM reports')).length,0)
await target("UPDATE findings SET title='different' WHERE id='y'")
await source("INSERT INTO spaces(id,title,created) VALUES('b','Other',2)")
await assert.rejects(promote(source,target),/conflict/)
assert.equal((await target('SELECT * FROM spaces')).length,2)
await source("UPDATE findings SET parent='missing' WHERE id='y'")
await assert.rejects(promote(source,target),/Invalid research link/)
console.log('Research copy tests passed')

const staging=database(),production=database()
await staging("INSERT INTO findings(id,parent,author_id,alias,topic,kind,title,body,limitation,question,sources,created,via_mcp) VALUES('a',NULL,'google:user','alias','topic','Question','q','','','?','[]',1,0),('b','a','google:user','agent','topic','Analysis','reply','text','','','[]',2,1),('c',NULL,'google:user','alias','topic','Question','unrelated','','','?','[]',3,0)")
const plan=await syncMcp(staging,production)
assert.equal(plan.agent,1)
assert.equal(plan.dependencies,1)
await assert.rejects(syncMcp(staging,production,{...plan,agent:2}),/scope changed/)
await staging("INSERT INTO reports VALUES('b','user','reason',1)")
await assert.rejects(syncMcp(staging,production,{...plan,reports:1}),/moderation/)
await staging('DELETE FROM reports')
assert.equal((await syncMcp(staging,production,plan)).inserted,2)
assert.equal((await syncMcp(staging,production,plan)).agent,0)
assert.equal((await production('SELECT count(*) AS n FROM findings'))[0].n,2)
console.log('Research copy tests passed for live MCP additions')
