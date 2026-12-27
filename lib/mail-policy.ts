// CC0 snapshot from disposable-email-domains/disposable-email-domains.
// Source blob 9aeedb1b070b7dcc95c79014ae41ddeacd3d6915. Server imports only.
import domains from '../vendor/disposable-domains.json'
const denied = new Set(domains)

export function mailbox(value:unknown){
 if(typeof value!=='string'||value.length>254)return null
 const [local,raw,...rest]=value.trim().split('@')
 if(rest.length||!local||!raw||local.length>64||local.startsWith('.')||
    local.endsWith('.')||local.includes('..')||!/^[a-zA-Z0-9.!#$%&'*+/=?^_{}|~-]+$/.test(local))return null
 // URL normalizes international domains to ASCII. Reject URL syntax in email input.
 if(!/^[\p{L}\p{M}\p{N}.\-]+$/u.test(raw))return null
 let domain:string
 try{domain=new URL('https://'+raw).hostname}catch{return null}
 const labels=domain.split('.')
 if(domain.length+local.length+1>254||labels.length<2||/^\d+$/.test(labels.at(-1)!)||
    labels.some(label=>!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)))return null
 for(let i=0;i<labels.length-1;i++){
  if(denied.has(labels.slice(i).join('.')))return null
 }
 return local+'@'+domain
}
