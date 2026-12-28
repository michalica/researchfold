// A GET (including an email scanner preview) never redeems a link.
// The fragment stays out of HTTP request URLs and is cleared before redemption.
export const dynamic='force-dynamic'
export function GET(){
 const nonce=crypto.randomUUID()
 return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
 <meta name="viewport" content="width=device-width,initial-scale=1">
 <title>Sign in · Researchfold</title>
 <style nonce="${nonce}">body{font:17px/1.5 system-ui;color:#162f2c;background:#f8faf8;margin:0}
 main{max-width:28rem;margin:14vh auto;padding:24px}strong{color:#086756}
 button{font:inherit;background:#086756;color:white;border:0;border-radius:9px;padding:12px 24px;cursor:pointer}
 button:disabled{opacity:.55}a{color:#086756}</style></head>
 <body><main><strong>Researchfold</strong><h1>Finish signing in</h1>
 <p role="status">Continue only if you requested this link in this browser.</p>
 <button type="button">Sign in</button><p><a href="/">Return to Researchfold</a></p></main>
 <script nonce="${nonce}">
 const token=location.hash.slice(1)
 history.replaceState(null,'',location.pathname)
 const button=document.querySelector('button'),statusText=document.querySelector('[role=status]')
 button.onclick=async()=>{
  button.disabled=true
  try{
   const response=await fetch('/api/email',{method:'POST',headers:{'content-type':'application/json','x-relay-client':'notebook'},body:JSON.stringify({action:'confirm',token})})
   if(response.ok){
    let hash=''
    try{
     const pending=JSON.parse(sessionStorage.getItem('rf-mcp-resume')||'null')
     sessionStorage.removeItem('rf-mcp-resume')
     if(pending?.expires>Date.now()&&pending.hash.startsWith('#login:'))hash=pending.hash
    }catch{}
    if(!hash&&'BroadcastChannel' in window){
     const channel=new BroadcastChannel('rf-login')
     channel.postMessage('signed-in')
     channel.close()
    }
    location.replace('/'+hash)
    return
   }
   statusText.textContent=(await response.json()).message
  }catch{statusText.textContent='Unable to sign in. Please try again.';button.disabled=false}
 }
 </script></body></html>`,{headers:{
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"
 }})
}
