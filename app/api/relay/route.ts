import {monitored} from '@/lib/operations'
import {db,identity} from '@/lib/server'
import {getPrivateDraft} from '@/lib/mcp'
import {draftScope,update,Problem,webSnapshot} from '@/lib/repository'
export const dynamic='force-dynamic'
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie'}})
async function handleGET(req:Request){
 try{
  const who=await identity(req)
  const id=new URL(req.url).searchParams.get('draft')
  if(id){
   if(!who||req.headers.get('x-relay-scope')!==await draftScope(who))return reply({error:'Reload after switching accounts.'},409)
   const draft=await getPrivateDraft(db(),who,id)
   return draft?reply(draft):reply({error:'Draft unavailable or expired. Open this link with the account that prepared it.'},404)
  }
  const params=new URL(req.url).searchParams
  const cursor=params.get('cursor')||undefined
  const key=params.has('feed')?'feed=1':params.has('branch')?'branch='+encodeURIComponent(params.get('branch')!):
   params.has('space')?'space='+encodeURIComponent(params.get('space')!):'all'
  return reply(await webSnapshot(db(),who,key,cursor))
 }catch(e){if(e instanceof Problem)return reply({error:e.message},e.status);return reply({error:'The shared notebook is temporarily unavailable.'},503)}
}
async function handlePOST(req:Request){
 const site=req.headers.get('sec-fetch-site')
 if((site&&site!=='same-origin')||req.headers.get('x-relay-client')!=='notebook'||!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Submit using the Researchfold form.'},403)
 const who=await identity(req)
 if(!who)return reply({error:'Sign in to contribute.'},401)
 if(req.headers.get('x-relay-scope')!==await draftScope(who))return reply({error:'Account changed. Reload before submitting.'},409)
 if(Number(req.headers.get('content-length'))>180000)return reply({error:'Submission too large.'},413)
 try{
  const raw=await req.text()
  if(raw.length>54000)throw new Problem('Submission too large.',413)
  return reply(await update(db(),who,JSON.parse(raw)))
 }catch(e){
   if(e instanceof Problem)return reply({error:e.message},e.status)
   if(e instanceof SyntaxError)return reply({error:'Invalid submission.'},400)
   return reply({error:'Unable to save. Reload to check your contribution before retrying.'},503)
 }
}

export const GET=monitored('read',handleGET)

export const POST=monitored('write',handlePOST)
