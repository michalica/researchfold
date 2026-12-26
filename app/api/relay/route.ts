import {db,identity} from '@/lib/server'
import {getPrivateDraft} from '@/lib/mcp'
import {update,Problem,snapshot} from '@/lib/repository'
export const dynamic='force-dynamic'
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie, X-Relay-Google'}})
export async function GET(req:Request){
 try{
  const who=await identity(req)
  if(req.headers.has('x-relay-google')&&!who)return reply({error:'Please sign in again.'},401)
  const id=new URL(req.url).searchParams.get('draft')
  if(id){
   const draft=who?await getPrivateDraft(db(),who,id):null
   return draft?reply(draft):reply({error:'Draft unavailable or expired. Open this link with the account that prepared it.'},404)
  }
  return reply(await snapshot(db(),who))
 }catch{return reply({error:'The shared notebook is temporarily unavailable.'},503)}
}
export async function POST(req:Request){
 const site=req.headers.get('sec-fetch-site')
 if((site&&site!=='same-origin')||req.headers.get('x-relay-client')!=='notebook'||!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Submit using the Researchfold form.'},403)
 const who=await identity(req)
 if(!who)return reply({error:'Sign in to contribute.'},401)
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
