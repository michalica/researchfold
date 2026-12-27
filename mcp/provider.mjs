import {OAuthAuthorizationServer} from '@cloudflare/workers-oauth-provider'
import {storage} from './storage.mjs'

export const site='https://staging.researchfold.com'
export const issuer='https://mcp-staging.researchfold.com'
export const resource=issuer+'/mcp'
export const read='research:read',write='research:write'
export const scopes=[read,write]
export const auth=new OAuthAuthorizationServer({
 issuer,resources:[resource],defaultResource:resource,
 authorizeEndpoint:site+'/oauth/authorize',
 tokenEndpoint:'/oauth/token',clientRegistrationEndpoint:'/oauth/register',
 scopesSupported:scopes,clientIdMetadataDocumentEnabled:false,
 accessTokenTTL:3600,refreshTokenTTL:7*86400,clientRegistrationTTL:30*86400,
 clientRegistrationCallback({clientMetadata:c}){
  if(!Array.isArray(c.redirect_uris)||!c.redirect_uris.length||c.redirect_uris.length>8||
     c.redirect_uris.some(value=>{
      try{
       const u=new URL(value)
       const local=['localhost','127.0.0.1','[::1]'].includes(u.hostname)
       return !!(u.username||u.password||u.hash)||!(u.protocol==='https:'||local&&u.protocol==='http:')
      }catch{return true}
     }))return {code:'invalid_redirect_uri',description:'Use HTTPS or a loopback callback.'}
 }
})
export function environment(db){return {OAUTH_KV:storage(db)}}
