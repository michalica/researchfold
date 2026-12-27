import {createServer} from 'node:http'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Use the real synthetic consent form. Only the test fixture may auto-submit.
export async function checkPost(html,headers){
 const profile=await mkdtemp(join(tmpdir(),'rf-consent-'))
 let received
 const server=createServer((req,res)=>{
  if(req.method==='POST'&&req.url==='/oauth/authorize'){
   received={origin:req.headers.origin,referer:req.headers.referer}
   req.resume()
   return res.end('Submitted')
  }
  if(!req.url.startsWith('/oauth/authorize?'))return res.writeHead(404).end()
  res.writeHead(200,{'content-type':'text/html','referrer-policy':headers.get('referrer-policy'),
   'content-security-policy':headers.get('content-security-policy')+"; script-src 'nonce-c3VibWl0'"})
  res.end(html.replace('</main>',`</main><script nonce="c3VibWl0">document.querySelector('button[value="approve"]').click()</script>`))
 })
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const origin='http://127.0.0.1:'+server.address().port
  await promisify(execFile)(process.env.CHROME_BIN||'google-chrome',['--headless','--disable-gpu','--no-first-run',
   '--user-data-dir='+profile,'--virtual-time-budget=3000','--dump-dom',origin+'/oauth/authorize?state=synthetic'],{timeout:30000})
  assert.deepEqual(received,{origin,referer:origin+'/'})
  console.log('Chrome consent POST preserved Origin and omitted the OAuth query')
 }finally{
  server.close()
  await rm(profile,{recursive:true,force:true,maxRetries:3})
 }
}
