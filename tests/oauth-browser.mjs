import {build} from 'esbuild'
import {createServer} from 'node:http'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Use the real synthetic consent form. Only the test fixture may auto-submit.
export async function checkPost(html,headers,fragment,expected){
 const bundle=await build({stdin:{contents:`
  import {createRoot} from 'react-dom/client'
  import Relay from './app/relay'
  window.google={accounts:{id:{
   initialize({callback}){this.callback=callback},
   renderButton(){this.callback({credential:'synthetic'})}
  }}}
  createRoot(document.querySelector('main')).render(<Relay initial={{items:[],spaces:[],flags:[],member:false,admin:false,readKey:'feed=1'}} start="/" signIn="#login" signOut="#logout" googleClient="fixture"/>)
 `,loader:'tsx',resolveDir:process.cwd()},bundle:true,jsx:'automatic',write:false,
 define:{'process.env.NODE_ENV':'"production"'},loader:{'.css':'empty'}})
 let loggedIn=false,resumed=false
 const profile=await mkdtemp(join(tmpdir(),'rf-consent-'))
 let received
 const server=createServer((req,res)=>{
  if(req.url==='/start')return res.writeHead(303,{location:'/'+fragment}).end()
  if(req.url==='/')return res.writeHead(200,{'content-type':'text/html','content-security-policy':"script-src 'self'"}).end('<main></main><script src="/fixture.js"></script>')
  if(req.url==='/fixture.js')return res.writeHead(200,{'content-type':'application/javascript'}).end(bundle.outputFiles[0].contents)
  if(req.method==='POST'&&req.url==='/api/email'){
   req.resume()
   loggedIn=true
   return res.writeHead(200,{'set-cookie':'fixture=ok; HttpOnly; Path=/'}).end()
  }
  if(req.method==='POST'&&req.url==='/oauth/authorize'){
   received={origin:req.headers.origin,referer:req.headers.referer}
   req.resume()
   return res.end('Submitted')
  }
  if(req.url!==expected||req.headers.cookie!=='fixture=ok')return res.writeHead(404).end()
  resumed=true
  res.writeHead(200,{'content-type':'text/html','referrer-policy':headers.get('referrer-policy'),
   'content-security-policy':headers.get('content-security-policy')+"; script-src 'nonce-c3VibWl0'"})
  res.end(html.replace('</main>',`</main><script nonce="c3VibWl0">document.querySelector('button[value="approve"]').click()</script>`))
 })
 try{
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  const origin='http://127.0.0.1:'+server.address().port
  await promisify(execFile)(process.env.CHROME_BIN||'google-chrome',['--headless','--disable-gpu','--no-first-run',
   '--user-data-dir='+profile,'--virtual-time-budget=3000','--dump-dom',origin+'/start'],{timeout:30000})
  assert(loggedIn&&resumed,'Signed-out login must return to the exact OAuth request')
  assert.deepEqual(received,{origin,referer:origin+'/'})
  console.log('Chrome resumed consent after sign-in, preserved Origin and omitted the OAuth query')
 }finally{
  server.close()
  await rm(profile,{recursive:true,force:true,maxRetries:3})
 }
}
