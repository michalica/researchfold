import {headers} from 'next/headers'
import {clientId} from './google'
import {env} from 'cloudflare:workers'
import {webSnapshot,type Identity} from './repository'
import {emailEnabled,sessionIdentity} from './web-login'

export function db(){if(!env.DB)throw new Error('D1 unavailable');return env.DB}
export function loginConfig(){return env as Cloudflare.Env & Parameters<typeof emailEnabled>[0]}
export function googleClientId(){return clientId(loginConfig().GOOGLE_CLIENT_ID)}
export function emailAvailable(){return emailEnabled(loginConfig())}

// No trusted identity proxy exists on our standalone Worker.
export async function identity(req:Request):Promise<Identity>{
 return browserIdentity(req.headers)
}
async function browserIdentity(requestHeaders:Headers):Promise<Identity>{
 const user=await sessionIdentity(db(),requestHeaders)
 if(!user)return null
 const moderator=(env as Cloudflare.Env & {MODERATOR_UID?:string}).MODERATOR_UID
 return {...user,admin:!!moderator&&user.uid===moderator}
}
export async function getSnapshot(key:string){
 return webSnapshot(db(),await browserIdentity(new Headers(await headers())),key)
}
