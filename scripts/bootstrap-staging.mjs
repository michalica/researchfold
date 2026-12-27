import assert from 'node:assert/strict'
import {appendFileSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const name='researchfold-staging'
const token=process.env.CLOUDFLARE_API_TOKEN
assert(token)
async function api(path,sql){
 const response=await fetch('https://api.cloudflare.com/client/v4/'+path,{
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  redirect:'error',signal:AbortSignal.timeout(30000),
  ...(sql?{method:'POST',body:JSON.stringify({sql})}:{})
 })
 assert(response.ok,'Cloudflare request failed: HTTP '+response.status)
 const data=await response.json()
 assert(data.success)
 return data
}
const accounts=await api('accounts?per_page=2')
assert(accounts.result.length===1 && !(accounts.result_info?.total_count>1))
const account=accounts.result[0].id
assert(/^[a-f0-9]{32}$/.test(account))
const base='accounts/'+account+'/'
const resource='workers/scripts/'+name
const uuid=/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
if(process.argv[2]==='create'){
 const workers=await api(base+'workers/scripts')
 assert(!workers.result.some(w=>w.id===name),'Worker already exists, refusing to overwrite')
 const databases=await api(base+'d1/database?name='+name)
 assert(!databases.result.some(d=>d.name===name),'Database already exists, import before reuse')
 function tf(...args){
  return execFileSync('terraform',args,{cwd:'infra/staging',encoding:'utf8',
   env:{...process.env,TF_VAR_account_id:account,TF_IN_AUTOMATION:'1'}})
 }
 tf('plan','-input=false','-out=staging.tfplan')
 const plan=JSON.parse(tf('show','-json','staging.tfplan'))
 assert.equal(plan.resource_changes.length,1)
 const [db]=plan.resource_changes
 assert.equal(db.address,'cloudflare_d1_database.staging')
 assert.deepEqual(db.change.actions,['create'])
 assert.equal(db.change.after.name,name)
 assert.equal(db.change.after.account_id,account)
 console.log('Plan verified for one new staging D1 database')
 tf('apply','-input=false','staging.tfplan')
 const id=tf('output','-raw','researchfold_d1_id').trim()
 assert(uuid.test(id))
 appendFileSync(process.env.GITHUB_ENV,'CLOUDFLARE_ACCOUNT_ID='+account+'\nRESEARCHFOLD_D1_ID='+id+'\n')
 console.log('Staging database created')
}else{
 assert.equal(process.argv[2],'verify')
 const id=process.env.RESEARCHFOLD_D1_ID
 assert(account===process.env.CLOUDFLARE_ACCOUNT_ID && uuid.test(id))
 const sub=(await api(base+resource+'/subdomain')).result
 assert.equal(sub.enabled,false)
 assert.equal(sub.previews_enabled,false)
 console.log('workers.dev and preview URLs disabled')
 const settings=(await api(base+resource+'/settings')).result
 assert(settings.bindings.some(b=>b.type==='d1'&&b.name==='DB'&&b.id===id))
 console.log('Worker bound to provisioned staging database')
 const rows=(await api(base+'d1/database/'+id+'/query','SELECT name FROM d1_migrations ORDER BY name')).result[0].results
 assert.deepEqual(rows.map(row=>row.name),readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())
 console.log('Verified '+rows.length+' deployed migrations')
}
