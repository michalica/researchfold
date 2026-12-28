import {spawnSync} from 'node:child_process'
import {existsSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const run=(...args)=>{
 const result=spawnSync(process.execPath,args,{stdio:'inherit'})
 if(result.error)throw result.error
 if(result.status!==0)process.exit(result.status??1)
}
const d1=(...args)=>run('--import','./scripts/sites-env.mjs','node_modules/wrangler/bin/wrangler.js','d1',...args,'--local','--config','wrangler.local.jsonc','--persist-to','.wrangler/state')
mkdirSync('.sites-runtime',{recursive:true})
if(process.argv[2]==='test'){
 run('node_modules/typescript/bin/tsc','--noEmit')
 run('tests/recovery.mjs')
 run('tests/standalone.mjs')
 for(const name of ['notebook','scenarios']){
  const output='.sites-runtime/'+name+'.mjs'
  const {build}=await import('esbuild')
  await build({entryPoints:['tests/'+name+'.mjs'],bundle:true,platform:'node',format:'esm',packages:'external',outfile:output})
  run(output)
 }
}else if(process.argv[2]==='setup'){
 d1('migrations','apply','DB')
 const file=process.argv[3]
 if(!file||!existsSync(file)){
  if(process.argv[3])throw Error('Missing import file')
  console.log('Using the 12 starter entries only.');process.exit(0)
 }
 const rows=JSON.parse(readFileSync(file,'utf8'))
 const keys='id parent alias topic kind title body limitation question sources created status basis assisted space effort report inputs via_mcp model_used effort_used plain_aim plain_method plain_confidence plain_result plain_why plain_limits'.split(' ')
 const quote=v=>{
  if(v===null)return 'NULL'
  if(Number.isSafeInteger(v))return String(v)
  if(typeof v!=='string'||v.includes('\0'))throw Error('Invalid import value')
  return "'"+v.replaceAll("'","''")+"'"
 }
 const sql=rows.map((r,i)=>{
  if(r.status!=='published'||!r.id)throw Error('Expected published entries')
  return 'INSERT OR IGNORE INTO findings (author_id,'+keys.join(',')+') VALUES ('+[quote('local:import-'+i),...keys.map(k=>quote(k.startsWith('plain_')?r[k]??'':r[k]))].join(',')+');'
 }).join('\n')
 const path='.sites-runtime/local-posts.sql'
 writeFileSync(path,sql,{mode:0o600})
 try{d1('execute','DB','--file',path)}finally{rmSync(path,{force:true})}
}else throw Error('Use setup or test')

