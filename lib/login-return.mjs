// Retain the client query verbatim in a fragment, scoped to this login tab.
// Only the OAuth provider can redirect to a client's registered callback.
export function loginFragment(url){
 return '#login:'+url.pathname+url.search
}

export function loginReturn(hash){
 for(const path of ['/oauth/authorize','/connections']){
  const prefix='#login:'+path
  if(hash===prefix||hash.startsWith(prefix+'?'))return path+hash.slice(prefix.length)
 }
 return ''
}
