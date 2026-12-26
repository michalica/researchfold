import {clientId,googleIdentity} from './google'
import {env} from 'cloudflare:workers'
import {getChatGPTUser} from '@/app/chatgpt-auth'
import {snapshot, type Identity} from './repository'
export function db(){if(!env.DB)throw new Error('D1 unavailable');return env.DB}
export function googleClientId(){return clientId((env as Cloudflare.Env & {GOOGLE_CLIENT_ID?:string}).GOOGLE_CLIENT_ID)}
export async function identity(req?:Request):Promise<Identity>{
 const user=await getChatGPTUser()
 if(!user){
  const token=req?.headers.get('x-relay-google')
  return token?googleIdentity(token,googleClientId()):null
 }
 const moderator=(env as Cloudflare.Env & {RELAY_MODERATOR?:string}).RELAY_MODERATOR
 return {uid:user.userId,admin:!!moderator&&moderator===user.email.trim().toLowerCase()}
}
export async function getSnapshot(){return snapshot(db(),await identity())}
