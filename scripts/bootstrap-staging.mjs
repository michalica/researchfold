import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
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
const account=process.env.CLOUDFLARE_ACCOUNT_ID
assert(/^[a-f0-9]{32}$/.test(account))
const base='accounts/'+account+'/'
const resource='workers/scripts/'+name
const uuid=/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const id=process.env.RESEARCHFOLD_D1_ID
assert(uuid.test(id))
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
