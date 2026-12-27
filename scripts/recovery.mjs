// Local D1 only. Create a fresh isolated state directory on every restore.
import {DatabaseSync, backup} from 'node:sqlite'
import {mkdirSync, mkdtempSync, readdirSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
process.umask(0o077)
const [command,source]=process.argv.slice(2)
if(!['backup','restore'].includes(command)||command==='restore'&&!source)
  throw Error('Use backup [state-directory] or restore backup-directory')
const root=resolve(source||'.wrangler/state')
const folder=join(root,'v3','d1')
const files=readdirSync(folder,{recursive:true}).filter(p=>p.endsWith('.sqlite'))
const candidates=files.filter(p=>{
  const db=new DatabaseSync(join(folder,p),{readOnly:true})
  try{
    return db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name IN ('findings','drafts','reports')").get().n===3
  }finally{db.close()}
})
if(candidates.length!==1)throw Error('Expected exactly one Researchfold database')
const path=join('v3','d1',candidates[0])
const parent=command==='backup'?'.sites-runtime/backups':'.sites-runtime/recovery'
mkdirSync(parent,{recursive:true,mode:0o700})
const target=mkdtempSync(join(parent,'local-'))
const dest=join(target,path)
mkdirSync(join(dest,'..'),{recursive:true})
const input=new DatabaseSync(join(root,path),{readOnly:true})
try{await backup(input,dest)}finally{input.close()}
const copy=new DatabaseSync(dest,{readOnly:true})
try{
  if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||
     copy.prepare('PRAGMA foreign_key_check').get())throw Error('Database verification failed')
  for(const name of ['findings','drafts','reports']){
    console.log(name,copy.prepare('SELECT count(*) n FROM '+name).get().n)
  }
}finally{copy.close()}
console.log('Verified local D1 state:',target)
