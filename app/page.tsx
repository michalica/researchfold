import {getSnapshot,googleClientId} from '@/lib/server'
import {chatGPTSignInPath,chatGPTSignOutPath} from './chatgpt-auth'
import Relay from './relay'
import type {Snapshot} from '@/lib/model'
export const dynamic='force-dynamic'
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams
 const query=new URLSearchParams()
 for(const k of ['space','view','layout','focus','finding','write','q','topic','sort','effort','mode','draft'])if(typeof params[k]==='string')query.set(k,params[k])
 let snapshot:Snapshot|null=null
 try{snapshot=await getSnapshot()}catch{}
 const current='/'+(query.size?'?'+query.toString():'')
 return <Relay googleClient={googleClientId()} initial={snapshot} start={current} signIn={chatGPTSignInPath(current)} signOut={chatGPTSignOutPath()}/>
}
