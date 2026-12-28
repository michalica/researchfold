import assert from 'node:assert/strict'
import {resolveTxt,resolveMx} from 'node:dns/promises'
const name='researchfold-staging',host='staging.researchfold.com',sender='send.researchfold.com'
const end=Date.now(),start=end-3600000
async function api(path,body){
 const res=await fetch('https://api.cloudflare.com/client/v4/'+path,{
  headers:{Authorization:'Bearer '+process.env.CLOUDFLARE_API_TOKEN,'Content-Type':'application/json'},
  signal:AbortSignal.timeout(20000),redirect:'error',...(body?{method:'POST',body:JSON.stringify(body)}:{})
 })
 const data=await res.json().catch(()=>null)
 if(!res.ok||!data||data.errors?.length||data.success===false){
  const denied=/permission|forbidden|authorized|access denied/i.test(data?.errors?.[0]?.message||'')
  throw Error('HTTP '+res.status+' code '+Number(data?.errors?.[0]?.code||0)+(denied?' access denied':''))
 }
 return data.result??data.data
}
const accounts=await api('accounts?per_page=2')
assert.equal(accounts.length,1)
const base='accounts/'+accounts[0].id+'/'
const domain=(await api(base+'workers/domains?hostname='+host)).find(d=>d.hostname===host)
assert(domain?.service===name)
const settings=await api(base+'workers/scripts/'+name+'/settings')
const binding=k=>settings.bindings.find(b=>b.name===k)
console.log('MAIL settings',JSON.stringify({sender:binding('LOGIN_FROM')?.text==='login@'+sender,origin:binding('LOGIN_ORIGIN')?.text==='https://'+host,
 email:!!binding('EMAIL'),secret:!!binding('LOGIN_PEPPER'),logs:settings.observability?.logs?.enabled??settings.observability?.enabled??'unknown'}))
const id=binding('DB').id
assert.equal((await api(base+'d1/database/'+id)).name,name)
async function check(label,fn){
 try{console.log('MAIL '+label,JSON.stringify(await fn()))}
 catch(e){console.log('MAIL '+label,/^HTTP /.test(e.message)?e.message:'unavailable')}
}
await check('hour',async()=>{
 const sql='SELECT count(*) AS requests, sum(CASE WHEN created>? THEN 1 ELSE 0 END) AS recent, (SELECT count(*) FROM login_links WHERE expires>?) AS outstanding FROM login_requests WHERE created>?'
 return (await api(base+'d1/database/'+id+'/query',{sql,params:[end-900000,end,start]}))[0].results[0]
})
await check('workers',async()=>{
 const filters=[['$workers.scriptName',name],['$workers.event.request.path','/api/email']].map(([key,value])=>({key,value,type:'string',operation:'eq'}))
 const data=await api(base+'workers/observability/telemetry/query',{queryId:crypto.randomUUID(),view:'events',timeframe:{from:start,to:end},parameters:{datasets:['cloudflare-workers'],filters,filterCombination:'and',limit:50}})
 const codes={}
 for(const row of data.events.events){
  const status=Number(row.source?.$workers?.event?.response?.status??row.$workers?.event?.response?.status)
  if(status>=100&&status<600)codes[status]=(codes[status]||0)+1
 }
 return {events:data.events.events.length,codes}
})
await check('delivery',async()=>{
 const iso=t=>new Date(t).toISOString().replace(/\.\d+Z$/,'Z')
 const query='query Recent($zoneTag: string!, $start: Time!, $end: Time!) {viewer {zones(filter:{zoneTag:$zoneTag}) { emailSendingAdaptive(filter:{datetime_geq:$start, datetime_leq:$end},limit:50,orderBy:[datetime_DESC]) {sendingDomain status errorCause} } } }'
 const data=await api('graphql',{query,variables:{zoneTag:domain.zone_id,start:iso(start),end:iso(end)}})
 const safe=x=>/^[a-zA-Z_-]{1,48}$/.test(x||'')?x:null
 return data.viewer.zones[0].emailSendingAdaptive.filter(r=>r.sendingDomain===sender).map(r=>[safe(r.status),safe(r.errorCause)])
})
await check('dns',async()=>{
 const dns=async p=>p.catch(e=>{if(['ENODATA','ENOTFOUND'].includes(e.code))return [];throw e})
 const result={}
 for(const domain of [sender,'researchfold.com']){
  const bounce='cf-bounce.'+domain
  result[domain]={spf:(await dns(resolveTxt(bounce))).some(r=>r.join('').startsWith('v=spf1')),
   mx:(await dns(resolveMx(bounce))).length,dkim:(await dns(resolveTxt('cf-bounce._domainkey.'+domain))).length}
 }
 return result
})
