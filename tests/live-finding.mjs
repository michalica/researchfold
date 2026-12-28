import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const get=async path=>{
 const res=await fetch('https://researchfold.com/'+path,{redirect:'error',signal:AbortSignal.timeout(15000)})
 assert.equal(res.status,200)
 return res
}
const {items}=await (await get('api/relay?feed=1')).json()
const candidates=items.filter(n=>n.sources?.length&&n.status==='published')
const cited=candidates.find(n=>/\[1\]/.test(n.body)&&!n.plainResult)
const entry=cited||candidates[0]
assert(entry)
for(let i=0;;i++){
 const html=await (await get('?finding='+encodeURIComponent(entry.id))).text()
 if(html.includes('class="full-report source-list"')){
  assert.match(html,/<details class="full-report source-list">/)
  assert.match(html,/This is not medical advice/)
  const list=html.split('class="sources">')[1].split('</details>')[0]
  assert.equal((list.match(/target="_blank"/g)||[]).length,entry.sources.length)
  if(cited)assert.match(html,/<a class="citation" href="https:[^"]+" target="_blank"/)
  console.log('Verified collapsed sources, disclaimer, external links:',entry.sources.length,'inline citations:',!!cited)
  break
 }
 if(i>=15)throw Error('Updated finding layout unavailable')
 await wait(3000)
}
