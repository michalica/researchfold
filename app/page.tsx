import {readKey} from '@/lib/pages'
import {observe} from '@/lib/operations'
import {getSnapshot,emailAvailable,googleClientId} from '@/lib/server'
import Relay from './relay'
import type {Snapshot} from '@/lib/model'
export const dynamic='force-dynamic'
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams
 const query=new URLSearchParams()
 for(const k of ['space','view','layout','focus','finding','write','q','topic','sort','effort','mode','draft'])if(typeof params[k]==='string')query.set(k,params[k])
 let snapshot:Snapshot|null=null
 const start=Date.now()
 try{snapshot=await getSnapshot(readKey(query))}catch{}
 observe('home',start,snapshot?200:503)
 const current='/'+(query.size?'?'+query.toString():'')
 return <Relay emailLogin={emailAvailable()} googleClient={googleClientId()} initial={snapshot} start={current} signIn="#login" signOut="#logout"/>
}
