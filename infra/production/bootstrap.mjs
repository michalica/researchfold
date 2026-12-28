import {execFileSync} from 'node:child_process'
import {appendFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const token=process.env.CLOUDFLARE_API_TOKEN
const name='researchfold-production'
const mode=process.argv[2]
assert(token&&['create','recover'].includes(mode))
assert(!existsSync('terraform.tfstate'),'Use the existing Terraform state')
async function read(path){
 const r=await fetch('https://api.cloudflare.com/client/v4/'+path,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(20000)})
 const data=await r.json()
 assert(r.ok&&data.success,path+' HTTP '+r.status)
 return data.result
}
const accounts=await read('accounts?per_page=2')
assert.equal(accounts.length,1)
const account=accounts[0].id
assert(/^[a-f0-9]{32}$/.test(account))
const base='accounts/'+account+'/'
const domain=(await read(base+'workers/domains?hostname=staging.researchfold.com')).find(d=>d.hostname==='staging.researchfold.com')
assert(domain?.service==='researchfold-staging','Wrong Cloudflare account')
const list=async()=> (await read(base+'d1/database?name='+name)).filter(d=>d.name===name)
const matches=await list()
function tf(...args){
 return execFileSync('terraform',args,{encoding:'utf8',env:{...process.env,TF_VAR_account_id:account}})
}
tf('init','-input=false')
const address='cloudflare_d1_database.production'
if(mode==='recover'){
 assert.equal(matches.length,1)
 tf('import','-input=false',address,account+'/'+matches[0].uuid)
}else{
 assert(process.env.GITHUB_ENV)
 assert.equal(matches.length,0,'Database already exists. Recover state before maintenance.')
 const scripts=await read(base+'workers/scripts')
 assert(!scripts.some(s=>[name,'researchfold-mcp-production'].includes(s.id)),'Worker already exists')
}
tf('plan','-input=false','-out=bootstrap.tfplan')
const plan=JSON.parse(tf('show','-json','bootstrap.tfplan'))
assert.equal(plan.resource_changes.length,1)
const change=plan.resource_changes[0]
assert.equal(change.address,address)
assert.equal(change.change.after.name,name)
assert.deepEqual(change.change.actions,[mode==='create'?'create':'no-op'])
if(mode==='create'){
 tf('apply','-input=false','bootstrap.tfplan')
 const id=tf('output','-raw','researchfold_d1_id').trim()
 assert(/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
 assert.equal((await read(base+'d1/database/'+id)).name,name)
 appendFileSync(process.env.GITHUB_ENV,'CLOUDFLARE_ACCOUNT_ID='+account+'\nRF_PRODUCTION_D1_ID='+id+'\n')
 console.log('Production D1 created under a single-resource create-only plan')
}else console.log('Imported production D1. No resource changes planned.')
