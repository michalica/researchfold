import {monitored} from '@/lib/operations'
import {db} from '@/lib/server'
import {mcpResponse} from '@/lib/mcp'
export const dynamic='force-dynamic'
const headers={'Cache-Control':'private, no-store'}
async function handlePOST(req:Request){
 const origin=new URL(req.url).origin
 if(req.headers.has('origin')&&req.headers.get('origin')!==origin)return new Response(null,{status:403})
 if(!req.headers.get('content-type')?.includes('application/json'))return new Response(null,{status:415})
 if(Number(req.headers.get('content-length'))>210000)return new Response(null,{status:413})
 const raw=await req.text()
 if(raw.length>55000)return new Response(null,{status:413})
 let msg:unknown
 try{msg=JSON.parse(raw)}catch{return Response.json({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}},{status:400,headers})}
 // Keep tool calls closed until a verified OAuth token supplies the account.
 return mcpResponse({db:db(),who:null,origin},msg)
}

export const POST=monitored('mcp',handlePOST)
