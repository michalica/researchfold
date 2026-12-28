import {monitored} from '@/lib/operations'
import {db} from '@/lib/server'
import {snapshot} from '@/lib/repository'
import {chainFor} from '@/lib/model'
import {vault} from '@/lib/vault'
export const dynamic='force-dynamic'
async function handleGET(req:Request){
 const url=new URL(req.url)
 const id=url.searchParams.get('chain')
 const space=url.searchParams.get('space')||'ms'
 const {items}=await snapshot(db(),null,id?{mode:'branch',id}:{mode:'space',space})
 const selected=items.find(n=>n.id===id)
 if(id&&!selected)return new Response('No matching research.',{status:404})
 const bytes=vault(selected?chainFor(selected,items):items.filter(n=>n.space===space),url.origin,space)
 return new Response(new Uint8Array(bytes),{headers:{
  'Content-Type':'application/zip','Cache-Control':'private, no-store',
  'Content-Disposition':'attachment; filename="'+(selected?'Researchfold-related':'Researchfold')+'.zip"'
 }})
}

export const GET=monitored('vault',handleGET)
