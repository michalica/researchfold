import assert from 'node:assert/strict'
import {appendFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'

const token=process.env.CLOUDFLARE_API_TOKEN
const name='researchfold-staging'
const hostname='staging.researchfold.com'
async function api(path,body){
 const r=await fetch('https://api.cloudflare.com/client/v4/'+path,{
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  signal:AbortSignal.timeout(20000),redirect:'error',
  ...(body?{method:'PUT',body:JSON.stringify(body)}:{})
 })
 const data=await r.json()
 assert(r.ok&&data.success,'Cloudflare HTTP '+r.status+' code '+data.errors?.[0]?.code)
 return data.result
}
const accounts=await api('accounts?per_page=2')
assert.equal(accounts.length,1)
const account=accounts[0].id
assert(/^[a-f0-9]{32}$/.test(account))
const base='accounts/'+account+'/'
const resource=base+'workers/scripts/'+name
const domain=(await api(base+'workers/domains?hostname='+hostname)).find(d=>d.hostname===hostname)
assert(domain?.service===name&&domain.enabled!==false&&!domain.previews_enabled)
const access=await fetch('https://'+hostname+'/',{redirect:'manual',headers:{Accept:'text/html'}})
const login=new URL(access.headers.get('location')||'/',access.url)
assert(login.origin==='https://frosty-paper-20af.cloudflareaccess.com'&&login.pathname.startsWith('/cdn-cgi/access/login/'+hostname))
const settings=(await api(resource+'/settings')).bindings
const id=settings.find(b=>b.name==='DB'&&b.type==='d1')?.id
assert(/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
assert.equal((await api(base+'d1/database/'+id)).name,name)
const has=key=>settings.some(b=>b.name===key)
if(process.argv[2]==='prepare'){
 if(!has('LOGIN_PEPPER')){
  await api(resource+'/secrets',{name:'LOGIN_PEPPER',type:'secret_text',text:randomBytes(32).toString('hex')})
 }
 appendFileSync(process.env.GITHUB_ENV,'CLOUDFLARE_ACCOUNT_ID='+account+'\nRESEARCHFOLD_D1_ID='+id+'\n')
 console.log('Staging identity, database, Access and login secret checked')
}else{
 assert.equal(process.argv[2],'verify')
 for(const key of ['LOGIN_PEPPER','LOGIN_ORIGIN','LOGIN_FROM','EMAIL'])assert(has(key),'Missing '+key)
 console.log('Email bindings confirmed')
 console.log('Google client configured',has('GOOGLE_CLIENT_ID'))
}
