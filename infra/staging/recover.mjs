// Reconstruct local state from the singleton database without changing Cloudflare.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const token=process.env.CLOUDFLARE_API_TOKEN
assert(token,'Provide the Cloudflare token through the environment')
assert(!existsSync('terraform.tfstate'),'Use the existing state')
async function read(path){
 const response=await fetch('https://api.cloudflare.com/client/v4/'+path,{
  headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(20000)
 })
 assert(response.ok)
 const data=await response.json()
 assert(data.success)
 return data
}
const accounts=await read('accounts?per_page=2')
assert(accounts.result.length===1 && !(accounts.result_info?.total_count>1))
const account=accounts.result[0].id
assert(/^[a-f0-9]{32}$/.test(account))
const name='researchfold-staging'
const databases=await read('accounts/'+account+'/d1/database?name='+name)
const matches=databases.result.filter(d=>d.name===name)
assert.equal(matches.length,1)
const id=matches[0].uuid
assert(/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
function tf(...args){
 execFileSync('terraform',args,{stdio:'inherit',env:{...process.env,TF_VAR_account_id:account}})
}
tf('init','-input=false')
tf('import','-input=false','cloudflare_d1_database.staging',account+'/'+id)
tf('plan','-input=false')
