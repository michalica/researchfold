import {db} from '@/lib/server'
import {snapshot} from '@/lib/repository'
import {chainFor} from '@/lib/model'
import {vault} from '@/lib/vault'
export const dynamic='force-dynamic'
export async function GET(req:Request){
 const url=new URL(req.url)
 const id=url.searchParams.get('chain')
 const {items}=await snapshot(db(),null)
 const space=url.searchParams.get('space')||'ms'
 const selected=items.find(n=>n.id===id)
 if(id&&!selected)return new Response('No matching chain.',{status:404})
 const bytes=vault(selected?chainFor(selected,items):items.filter(n=>n.space===space),url.origin)
 return new Response(new Uint8Array(bytes),{headers:{
  'Content-Type':'application/zip','Cache-Control':'private, no-store',
  'Content-Disposition':'attachment; filename="'+(selected?'Researchfold-chain':'Researchfold')+'.zip"'
 }})
}
