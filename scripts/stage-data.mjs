import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync,writeFileSync,rmSync} from 'node:fs'
import assert from 'node:assert/strict'

const root='.sites-runtime/transfer/'
const output=root+'staging.sql'
rmSync(output,{force:true})
const rows=JSON.parse(readFileSync(root+'findings.json','utf8'))
assert(Array.isArray(rows)&&rows.length)
const db=new DatabaseSync(':memory:')
const sql=file=>readFileSync('drizzle/'+file,'utf8')
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(sql(file))
const columns=db.prepare('PRAGMA table_info(findings)').all().map(c=>c.name)
function quote(v){
 if(v===null)return 'NULL'
 if(Number.isSafeInteger(v))return String(v)
 assert(typeof v==='string'&&!v.includes('\0'))
 return "'"+v.replaceAll("'","''")+"'"
}
const statements=rows.map(row=>{
 // Older exports predate the optional tool fields.
 for(const field of ['required_tools','tools_used']){
  if(!Object.hasOwn(row,field))row[field]='[]'
  const value=JSON.parse(row[field])
  assert(Array.isArray(value)&&value.length<=1&&value.every(tool=>tool==='CellGemma'))
 }
 assert.equal(row.status,'published')
 assert(/^(relay:original|legacy:pending-[0-9]+)$/.test(row.author_id))
 assert.deepEqual(Object.keys(row).sort(),[...columns].sort())
 for(const key of ['sources','inputs'])assert(Array.isArray(JSON.parse(row[key])))
 return 'INSERT INTO findings ('+columns.join(',')+') VALUES ('+columns.map(k=>quote(row[k])).join(',')+');'
})
// Abort before any writes if staging has already been used, including auto-seeding.
const guard="INSERT INTO spaces(id,title,created) SELECT 'ms','',0 WHERE EXISTS(SELECT 1 FROM findings) OR EXISTS(SELECT 1 FROM spaces WHERE id<>'ms');"
const backfill=sql(readdirSync('drizzle').find(f=>/^0008.*\.sql$/.test(f))).split('--> statement-breakpoint').at(-1)
assert(backfill.includes('INSERT INTO spaces'))
const script=[guard,...statements,backfill].join('\n')
db.exec(script)
const find=db.prepare('SELECT * FROM findings WHERE id=?')
for(const row of rows){
 assert.deepEqual({...find.get(row.id)},row)
 if(row.parent)assert(find.get(row.parent))
 assert(db.prepare('SELECT 1 FROM spaces WHERE id=?').get(row.space))
}
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
assert.throws(()=>db.exec(script),/UNIQUE/)
writeFileSync(output,script,{mode:0o600})
console.log('Verified',rows.length,'entries in',db.prepare('SELECT count(*) n FROM spaces').get().n,'spaces, including exact field values and parent links.')
