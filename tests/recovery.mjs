import {DatabaseSync} from 'node:sqlite'
import {execFileSync} from 'node:child_process'
import {mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'

const state=mkdtempSync('.sites-runtime/drill-')
const file='v3/d1/fixture/fixture.sqlite'
const scratch=[state]
function run(command,input){
 const output=execFileSync(process.execPath,['scripts/recovery.mjs',command,input],{encoding:'utf8'})
 const path=output.match(/Verified local D1 state: (.*)/)?.[1]
 assert.match(path,/^\.sites-runtime[/\\](backups|recovery)[/\\]local-[a-zA-Z0-9]+$/)
 scratch.push(path)
 return path
}
try{
 mkdirSync(join(state,'v3/d1/fixture'),{recursive:true})
 const db=new DatabaseSync(join(state,file))
 db.exec('PRAGMA journal_mode=WAL')
 for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())
  db.exec(readFileSync('drizzle/'+f,'utf8').replaceAll('--> statement-breakpoint',''))
 db.exec("INSERT INTO reports(entry,user_id,reason,created) VALUES('sample','fixture','Spam or abuse',1)")
 const copy=run('backup',state)
 db.exec('DELETE FROM reports')
 const restored=run('restore',copy)
 const recovered=new DatabaseSync(join(restored,file),{readOnly:true})
 assert.equal(recovered.prepare('SELECT entry FROM reports').get().entry,'sample')
 assert.equal(db.prepare('SELECT count(*) n FROM reports').get().n,0)
 recovered.close()
 db.close()
 console.log('PASS | WAL backup, isolated restore and unchanged source.')
}finally{
 for(const path of scratch)rmSync(path,{recursive:true,force:true})
}
