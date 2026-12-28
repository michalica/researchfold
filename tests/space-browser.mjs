// Exercise the shared notebook with synthetic practice data in the runner's Chrome.
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const root=resolve('.sites-runtime/space-ui')
mkdirSync(root,{recursive:true})
const assets=pathToFileURL(resolve('public')).href
const css=readFileSync('app/globals.css','utf8').replaceAll("url('/","url('"+assets+"/")
writeFileSync(root+'/style.css',css)
await build({
 stdin:{contents:`
 import {createRoot} from 'react-dom/client'
 import {RequireCellGemma} from './app/tool-requirement'
 import {Depth} from './app/questions'
 import {LoadingIndicator} from './app/loading-indicator'
 import Canvas from './app/scenarios/preview/canvas'
 const $=s=>document.querySelector(s)
 const check=(v,why)=>{if(!v)throw Error(why)}
 const tick=()=>new Promise(resolve=>setTimeout(resolve,130))
 async function choose(value){
  const picker=$('.space-picker select')
  picker.value=value
  picker.dispatchEvent(new Event('change',{bubbles:true}))
  await tick()
  check(picker.value===value,'picker value')
 }
 async function run(){
  createRoot($('#root')).render(<Canvas storyId="spaces" at="/"/>)
  await tick()
  await document.fonts.ready
  check($('.space-picker select').value==='','global default')
  const labels=[...document.querySelectorAll('.entry-space')].map(e=>e.textContent)
  check(labels.includes('Sleep science')&&labels.includes('Multiple sclerosis'),'cross-space labels')
  check($('.research-ribbon canvas').width>1,'hero canvas')
  check(document.documentElement.scrollWidth<=innerWidth+1,'overflow '+document.documentElement.scrollWidth+' / '+innerWidth)
  const cards=document.querySelectorAll('.research-next a')
  check(cards.length>0&&cards.length<=3,'global recommendations')
  check([...cards].every(card=>card.getAttribute('href').startsWith('/?finding=')),'question links')
  $('.hero-links button').click()
  await tick()
  check($('dialog[open] .mcp-setup')&&$('dialog h2').textContent==='Connect your AI with MCP','MCP guide')
  $('dialog .close').click()
  await tick()
  $('.hero-tools button.start').click()
  await tick()
  check($('dialog select')?.value==='','explicit destination')
  $('dialog .close').click()
  await tick()
  await choose('sleep')
  check($('.hero h1').textContent==='Sleep science'&&document.querySelectorAll('.entry').length===1,'scoped feed')
  check(document.querySelectorAll('.research-next a').length===1&&$('.research-next a').getAttribute('href')==='/?finding=sleep','space recommendation')
  $('.entry .summary').click()
  await tick()
  check(!$('.hero')&&$('.space-picker select').value==='sleep','detail selection')
  await choose('ms')
  check($('.hero h1').textContent==='Multiple sclerosis','switch from detail')
  document.querySelectorAll('.header nav button')[1].click()
  await tick()
  await choose('sleep')
  check($('main h1').textContent==='Research chains','keep chains view')
  $('.brand').click()
  await tick()
  check($('.space-picker select').value==='','home reset')
  const panel=document.createElement('div')
  panel.style.width='min(310px,100%)'
  document.body.append(panel)
  createRoot(panel).render(<><Depth value="quick" onChange={()=>{}}/><RequireCellGemma value={[]} onChange={v=>panel.dataset.tools=v.join(',')}/><LoadingIndicator label="Loading notebook…"/></>)
  await tick()
  const depth=panel.querySelector('.depth')
  check(depth.textContent.includes('Quick research')&&depth.textContent.includes('Deep research'),'research labels')
  check(depth.scrollWidth<=depth.clientWidth+1,'depth overflow')
  const tool=panel.querySelector('.tool-choice input')
  check(!tool.checked&&panel.scrollWidth<=panel.clientWidth+1,'tool default and layout')
  tool.click()
  check(panel.dataset.tools==='CellGemma','required tool selection')
  const icon=panel.querySelector('[role=status] .research-spinner')
  check(icon.getBoundingClientRect().width>0&&icon.getAttribute('aria-hidden')==='true','loading indicator')
  check(getComputedStyle(icon).animationName===(matchMedia('(prefers-reduced-motion: reduce)').matches?'none':'research-orbit'),'spinner motion')
  document.body.dataset.result='pass'
 }
 run().catch(error=>document.body.dataset.result=error.message)
 `,loader:'tsx',resolveDir:process.cwd()},
 bundle:true,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},
 outfile:root+'/app.js',loader:{'.css':'empty'}
})
writeFileSync(root+'/index.html','<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="style.css"><div id="root"></div><script src="app.js"></script>')
for(const width of [1280,820,375]){
 const html=execFileSync(process.env.CHROME_BIN||'google-chrome',[
  '--headless','--disable-gpu','--disable-background-networking','--no-first-run',
  '--user-data-dir='+root+'/profile-'+width,'--window-size='+width+',900',
  '--virtual-time-budget=5000','--dump-dom',pathToFileURL(root+'/index.html').href
 ],{encoding:'utf8',timeout:45000,stdio:['ignore','pipe','pipe']})
 const result=html.match(/data-result="([^"]+)"/)?.[1]
 assert.equal(result,'pass','Space navigation at '+width+'px: '+result)
 console.log('PASS | Space picker, labels, contribution, layout and navigation at '+width+'px')
}
