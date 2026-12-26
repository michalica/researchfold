'use client'
import {PolicyLinks} from './policy-links'
import {usePractice} from './practice'
import {useEffect,useRef,useState} from 'react'
import {Bookmark,Download,Search,X,Plus,Menu,SlidersHorizontal,Sparkles,GitFork,FlaskConical,BookOpen,Home,LogOut,UserRound,Shield,Check,Rows3,CircleHelp,Link2,PenLine,ChevronDown,Flag} from 'lucide-react'
import {type Note,type Snapshot,chainFor,directAnswers,questionQueue,neat} from '@/lib/model'
import {ResearchMap} from './graph'
import {How} from './how'
import {QuestionForm} from './questions'
import {GoogleButton} from './google'
import {Directory,NewSpace} from './spaces'
import {spaceLabel,topicList} from '@/lib/model'
import {copyText} from '@/lib/research'
import {Modal,Guide,Choice} from './editor'
import {type Actions,count,Featured,Entry,Detail,live} from './notebook'

const tabs=[['explore','Explore'],['chains','Chains'],['graph','Graph'],['spaces','Spaces'],['how','How it works']]
const options=['Recommended','Newest','Most connected']
const searchFor=(n:Note)=>neat([n.alias,n.title,n.topic,n.kind,n.body,n.report,n.question,n.basis,n.limitation,...n.sources.flatMap(s=>[s.url,s.label])].join(' '))
const intro:Record<string,string[]>={
 chains:['Research chains','Follow an original finding through its extensions and challenges. Select any step to continue the chain.'],
 saved:['Saved findings','Your bookmarks are stored in this browser on this device.'],
 mine:['My findings','Start a new question or build on a contribution you’ve already published.'],
 moderation:['Reported findings','Review concerns, dismiss a report or remove a harmful post.'],
}
const empty:Snapshot={items:[],flags:[],admin:false,member:false}
export default function Relay({initial,start,signIn,signOut,googleClient}:{googleClient:string,initial:Snapshot|null,start:string,signIn:string,signOut:string}){
 const practice=usePractice()
 const googleToken=useRef('')
 const [loginOpen,setLoginOpen]=useState(false)
 const googleHeaders=():Record<string,string>=>googleToken.current?{'x-relay-google':googleToken.current}:{}
 const [url,setUrl]=useState(start)
 const [data,setData]=useState<Snapshot>(initial||empty)
 const [failure,setFailure]=useState(!initial)
 const [saved,setSaved]=useState<string[]>(practice?.initialBookmarks||[]),[message,setMessage]=useState(''),[menu,setMenu]=useState(false),[profile,setProfile]=useState(false)
 const [limit,setLimit]=useState(6),[filters,setFilters]=useState(false)
 const [modal,setModal]=useState(''),[error,setError]=useState('')
 const [postBusy,setPostBusy]=useState(false)
 const [shared,setShared]=useState('')
 const search=useRef<HTMLInputElement>(null)
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const params=new URL(url,'https://relay.local').searchParams
 const requestedView=params.get('view')||'explore'
 const view=(requestedView==='moderation'&&!data.admin||requestedView==='mine'&&!data.member)?'explore':requestedView
 const q=params.get('q')||'',topic=params.get('topic')||'All topics',sort=params.get('sort')||options[0]
 const fid=params.get('finding'),write=params.get('write')
 const mode=params.get('mode')||'answer',draftId=params.get('draft')||'',effort=params.get('effort')||'all'
 const finding=data.items.find(n=>n.id===fid)
 const parent=data.items.find(n=>n.id===write||'m-'+n.id===write)||null
 const space=(finding||parent)?.space||params.get('space')||'ms'
 const subject=spaceLabel(space,data.items)
 const archived=space!=='ms'&&!data.items.some(n=>n.id===space&&n.kind==='Open question'&&live(n))
 const activeSpace=data.items.filter(n=>n.space===space)
 const linkFor=(id:string)=>id==='ms'?'/':'/?space='+encodeURIComponent(id)
 const inSpace=(v:string)=>v==='explore'?linkFor(space):'/?view='+v+(space==='ms'?'':'&space='+encodeURIComponent(space))
 const pending=write&&['new','m-new'].includes(write)
 const front=!fid&&['explore','questions'].includes(view)
 const hydrate=(p:URLSearchParams)=>'/'+(p.size?'?'+p.toString():'')
 const backParams=new URLSearchParams(params);backParams.delete('write');backParams.delete('mode');backParams.delete('draft')
 const creatingSpace=!fid&&view==='new-space'
 const needsSignIn=!data.member&&(!!write||creatingSpace)
 const logIn=signIn.split('?')[0]+'?return_to='+encodeURIComponent(url)
 function flash(text:string){if(timer.current)clearTimeout(timer.current);setMessage(text);timer.current=setTimeout(()=>setMessage(''),3200)}
 const invalidate=useRef(0)
 async function loginGoogle(token:string){
  if(practice)return false
  try{
   const res=await fetch('/api/relay',{cache:'no-store',headers:{'x-relay-google':token}})
   if(!res.ok)return false
   const fresh:Snapshot=await res.json()
   if(!fresh.member)return false
   invalidate.current++
   googleToken.current=token
   setLoginOpen(false);setData(fresh);setFailure(false)
   return true
  }catch{return false}
 }
 function clearGoogle(){
  googleToken.current=''
  setProfile(false);setMenu(false)
  setData(s=>({...s,member:false,admin:false,flags:[],items:s.items.map(n=>({...n,mine:false}))}))
  void refresh()
 }
 function authLink(e:React.MouseEvent){
  const href=(e.target as Element).closest('a')?.getAttribute('href')
  if(practice){
   if(href===logIn||href===signOut){
    e.preventDefault();setProfile(false);setMenu(false);setData(practice.setMember(href===logIn))
    flash(href===logIn?'Signed in for practice':'Signed out for practice')
   }
   if(href?.startsWith('#practice-vault?')){e.preventDefault();practice.download(new URLSearchParams(href.split('?')[1]))}
   return
  }
  if(googleClient&&!data.member&&!needsSignIn&&!loginOpen&&href===logIn){e.preventDefault();setLoginOpen(true)}
  if(googleToken.current&&href===signOut){e.preventDefault();clearGoogle()}
 }
 async function refresh(){
  if(practice){setData(practice.read());setFailure(false);return}
  const rev=++invalidate.current
  try{
   const res=await fetch('/api/relay',{cache:'no-store',headers:googleHeaders()})
   if(rev===invalidate.current&&res.status===401&&googleToken.current){clearGoogle();flash('Sign in again to contribute.');return}
   if(!res.ok)throw new Error()
   const fresh:Snapshot=await res.json()
   if(rev===invalidate.current){setData(fresh);setFailure(false)}
  }catch{if(rev===invalidate.current)setFailure(true)}
 }
 useEffect(()=>{
  if(!practice)try{const b=JSON.parse(localStorage.getItem('relay:saved')||'[]');if(Array.isArray(b))setSaved(b)}catch{}
  const pop=()=>{setLoginOpen(false);setUrl(location.pathname+location.search);setMenu(false);setProfile(false);setModal('');setLimit(6)}
  if(!practice)pop()
  const refocus=()=>{if(document.visibilityState==='visible')void refresh()}
  const keys=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){setProfile(false);setMenu(false)}
   if(e.key==='/'&&!document.querySelector('dialog[open]')&&!['INPUT','TEXTAREA','SELECT'].includes((e.target as HTMLElement)?.tagName)){
    e.preventDefault();search.current?.focus()
   }
  }
  if(!practice)window.addEventListener('popstate',pop)
  window.addEventListener('keydown',keys)
  if(!practice)document.addEventListener('visibilitychange',refocus)
  if(!initial&&!practice)void refresh()
  return ()=>{window.removeEventListener('popstate',pop);window.removeEventListener('keydown',keys);document.removeEventListener('visibilitychange',refocus)}
 },[])
 useEffect(()=>{
  if(!practice)return
  const notify=()=>practice.observe(data,url)
  const receive=(e:MessageEvent)=>{if(e.origin===location.origin&&e.source===window.parent&&e.data?.type==='relay:inspect')notify()}
  notify()
  window.addEventListener('message',receive)
  return ()=>window.removeEventListener('message',receive)
 },[data,url,practice])
 function nav(path:string,scroll=true,replace=false){
  setLoginOpen(false)
  if(url!==path){if(!practice)history[replace?'replaceState':'pushState']({},'',path);setUrl(path)}
  setMenu(false);setProfile(false);setModal('');setError('');setLimit(6)
  if(scroll){window.scrollTo(0,0);setFilters(false)}
 }
 function set(k:string,v:string,replace=false){const np=new URLSearchParams(params);if(v)np.set(k,v);else np.delete(k);nav(hydrate(np),false,replace)}
 function go(v:string){nav(inSpace(v))}
 function compose(n:Note|null,mode='answer',manual=false){
  if(archived){flash('This space is archived. Start a new one in Spaces.');return}
  const np=new URLSearchParams(backParams)
  if(!n&&space!=='ms')np.set('space',space)
  if(mode!=='answer')np.set('mode',mode)
  np.set('write',(manual?'m-':'')+(n?.id||'new'))
  nav(hydrate(np),false)
 }
 function closeSignIn(){
  setLoginOpen(false)
  if(creatingSpace)nav(inSpace('spaces'),false,true)
  else if(write)nav(hydrate(backParams),false,true)
 }
 const graphPath=(id:string)=>inSpace('graph')+(id?'&focus='+encodeURIComponent(id):'')
 const a:Actions={
  graph:n=>nav(graphPath(n.id)),
  signIn:data.member?null:logIn,
  saved,save:(n)=>{
   const add=!saved.includes(n.id),next=add?[...saved,n.id]:saved.filter(id=>id!==n.id)
   setSaved(next)
   if(practice){flash(add?'Saved in this scenario':'Bookmark removed');return}
   try{localStorage.setItem('relay:saved',JSON.stringify(next));flash(add?'Saved in this browser':'Removed from saved findings')}catch{flash('Bookmarks are only available until this page reloads.')}
  },
  write:(n,manual=false)=>compose(n,'answer',manual),
  ask:n=>compose(n,'ask'),
  synthesize:n=>compose(n,'synthesis'),
  open:(n,chain=false)=>{nav('/?finding='+n.id);if(chain&&window.innerWidth<900)setTimeout(()=>document.getElementById('chain')?.scrollIntoView(),50)},
  share:async n=>{if(practice&&n.id.startsWith('practice-')){flash('This post is only available in your practice session.');return}const link=location.origin+(practice?.link('/?finding='+n.id)??'/?finding='+n.id);if(await copyText(link))flash('Link copied');else setShared(link)}
 }
 async function shareSpace(){
  if(practice&&space.startsWith('practice-')){flash('This space only exists in your practice session.');return}
  const link=location.origin+(practice?.link(linkFor(space))??linkFor(space))
  if(await copyText(link))flash('Space link copied')
  else setShared(link)
 }
 const act=(name:string)=>{setError('');setModal(name)}
 async function request(p:unknown){
  if(!data.member)throw new Error('Sign in to contribute.')
  if(practice){const result=practice.change(p);setData(practice.read());return result}
  const res=await fetch('/api/relay',{method:'POST',headers:{'content-type':'application/json','x-relay-client':'notebook',...googleHeaders()},body:JSON.stringify(p)})
  const out=await res.json() as {id:string,error?:string}
  if(res.status===401){clearGoogle();setModal('');setLoginOpen(true)}
  if(!res.ok)throw new Error(out.error||'Unable to save this change.')
  await refresh()
  return out
 }
 async function publish(p:unknown){
  const res=await request(p)
  nav('/?finding='+res.id,true,true)
  flash(practice?'Published in this scenario only':'Published. Your contribution has a link of its own.')
  return res
 }
 async function moderate(action:string,id:string){
  setPostBusy(true)
  try{await request({id,action});setModal('');flash(action==='dismiss'?'Reports dismissed':'Post removed')}
  catch(e){setError((e as Error).message)}finally{setPostBusy(false)}
 }
 const flags=new Set(data.flags.map(f=>f.entry))
 const counts=new Map<string,number>()
 const active=(['moderation','mine','saved'].includes(view)?data.items:activeSpace).filter(live)
 let rows=active.filter(n=>{
  if(view==='saved'&&!saved.includes(n.id))return false
  if(view==='mine'&&!n.mine)return false
  if(view==='moderation'&&!flags.has(n.id))return false
  if(view==='questions'&&(!n.question||(effort!=='all'&&n.effort!==effort)))return false
  if(view==='chains'){
   const branch=chainFor(n,data.items)
   if(branch.find(live)?.id!==n.id)return false
  }
  if(topic!=='All topics'&&topic!==n.topic)return false
  if(q&&!neat(q).split(/\s+/).every(word=>searchFor(n).includes(word)))return false
  return true
 })
 const size=(n:Note)=>{if(!counts.has(n.id))counts.set(n.id,chainFor(n,data.items).filter(live).length);return counts.get(n.id)!}
 if(sort===options[2])rows.sort((a,b)=>size(b)-size(a))
 else if(sort!==options[1])rows.sort((a,b)=>a.original!==b.original?(a.original?1:-1):a.original?a.created-b.created:b.created-a.created)
 if(view==='questions'&&sort===options[0])rows=questionQueue(rows,effort,activeSpace)
 const firstOpen=questionQueue(rows.filter(n=>n.space===space),'all',activeSpace)[0]||null
 const brand=<a className="brand" aria-label="Researchfold" href={practice?.link('/')||'/'} onClick={e=>{e.preventDefault();nav('/')}}><img src="/favicon.svg" height="41" width="41" alt=""/>researchfold</a>
 const links=tabs.map(([v,label])=><button key={v} onClick={()=>go(v)} className={(view===v||v==='explore'&&view==='questions')&&!fid?'active':''}>{label}</button>)
 const auth=data.member?<div className="user">
  <button className="bare" aria-expanded={profile} aria-label="Account" onClick={()=>setProfile(!profile)}><UserRound size={20}/><ChevronDown size={14}/></button>
  {profile&&<div className="popover"><button onClick={()=>go('mine')}><PenLine/>My findings</button>{data.admin&&<button onClick={()=>go('moderation')}><Shield/>Reports ({flags.size})</button>}<a target="_top" href={signOut}><LogOut/>Sign out</a></div>}
 </div>:<a className="sign" href={logIn} target="_top">Sign in</a>
 return <div style={{display:'contents'}} onClick={authLink}>
 <header><div className="wrap header">{brand}<nav>{links}</nav>
 <div className="right"><button className={'bare savelink '+(view==='saved'?'active':'')} aria-label="Saved findings" onClick={()=>go('saved')}><Bookmark size={19}/><span>Saved</span></button>{auth}
 {data.member&&finding&&live(finding)&&!archived&&<button className="btn primary publish" onClick={()=>finding.question?a.write(finding):a.ask(finding)}>{finding.question?(directAnswers(finding,data.items).length?'Add an answer':'Help answer'):'Ask follow-up'}</button>}
 <button className="bare mobmenu" aria-label="Menu" aria-expanded={menu} onClick={()=>{setMenu(!menu);setProfile(false)}}>{menu?<X/>:<Menu/>}</button></div>
 </div>{menu&&<div className="mobilelinks">{links}<button onClick={()=>go('saved')}>Saved findings</button>{data.member?<><button onClick={()=>go('mine')}>My findings</button>{data.admin&&<button onClick={()=>go('moderation')}>Reports ({flags.size})</button>}<a href={signOut} target="_top">Sign out</a></>:<a href={logIn} target="_top">Sign in</a>}</div>}</header>
 {front&&<section className={space==='ms'?'hero':'hero generic'}><div className="wrap">
 <div className="hero-nav"><button className="mobile-space" onClick={()=>go('spaces')}><span>{subject}</span><ChevronDown size={14}/></button><button className="textbtn" onClick={()=>go('how')}>How to contribute</button></div>
 {space==='ms'?<h1>MS research, <i>connected.</i></h1>:<h1>{subject}</h1>}
 <p>{space==='ms'?'Explore multiple sclerosis research and build on what others find.':'Help answer a question or start your own.'}</p>
 <div className="hero-tools"><form className="search" role="search" onSubmit={e=>{e.preventDefault();document.getElementById('browse')?.scrollIntoView()}}><Search size={21}/><input ref={search} value={q} aria-label="Search findings" placeholder="Search research" onChange={e=>set('q',e.target.value,true)}/>{q?<button type="button" className="bare" aria-label="Clear search" onClick={()=>set('q','',true)}><X size={17}/></button>:<kbd>/</kbd>}</form>
 {!archived&&<button className="btn primary start" onClick={()=>firstOpen?a.write(firstOpen):a.ask(null)}><Plus size={18}/>Contribute</button>}</div>
 {space!=='ms'&&<button className="textbtn space-share" onClick={shareSpace}><Link2 size={16}/>Copy space link</button>}
 </div></section>}
 <main className="wrap">
 {!front&&<button className="crumb" onClick={()=>go('explore')}><Home size={16}/> {subject}</button>}
  {archived&&!failure&&!['spaces','new-space'].includes(view)&&<div className="notice">This space is closed or unavailable. You can still read any remaining posts. <button className="textbtn" onClick={()=>go('spaces')}>Browse active spaces</button></div>}
 {failure&&<div className="notice" role="alert">Couldn’t load the latest posts. <button className="textbtn" onClick={refresh}>Try again</button></div>}
 {fid?(finding?<Detail n={finding} all={data.items} a={a} act={act} admin={data.admin}/>:<div className="empty"><h2>Finding unavailable</h2><button className="btn" onClick={()=>go('explore')}>Explore findings</button></div>):view==='spaces'||(creatingSpace&&!data.member)?<Directory items={data.items} show={id=>nav(linkFor(id))} create={()=>go('new-space')}/>:view==='new-space'?<NewSpace member={data.member} signIn={logIn} cancel={()=>go('spaces')} save={async p=>{const out=await request(p);nav(linkFor(out.id),true,true);flash(practice?'Practice space created':'Space created. Share the link to invite others.')}}/>:view==='graph'?<ResearchMap key={space+':'+params.get('focus')+':'+params.get('layout')} tree={params.get('layout')==='tree'} layout={(tree,id)=>nav(graphPath(id)+(tree?'&layout=tree':''),false)} items={data.items} space={space} focus={params.get('focus')||''} scope={id=>nav(graphPath(id),false)} open={n=>a.open(n)}/>:view==='how'?<How a={a} space={space} go={go} example={activeSpace.find(n=>live(n)&&!n.parent&&activeSpace.some(x=>x.parent===n.id&&live(x)))}/>:<>
 {intro[view]&&<div className="intro"><h1>{intro[view][0]}</h1><p>{intro[view][1]}</p></div>}
 <div className="grid" id="browse"><section className="feed">
 <div className="toolbar">
 {front?<div className="tabs"><button className={view==='explore'?'active':''} onClick={()=>set('view','')}><Rows3 size={18}/>Findings</button><button className={view==='questions'?'active':''} onClick={()=>set('view','questions')}><CircleHelp size={18}/>Open questions</button></div>:<strong>{count(rows.length,view==='chains'?'chain':'finding')}</strong>}
 <button className={'btn small '+(filters||topic!=='All topics'||sort!==options[0]?'selected':'')} onClick={()=>setFilters(!filters)} aria-expanded={filters}><SlidersHorizontal size={16}/>Filters</button>
 </div>
 {filters&&<div className="filters"><label>Topic<Choice label="Topic filter" items={['All topics',...Array.from(new Set([...topicList(space),...active.map(n=>n.topic)]))]} value={topic} change={v=>set('topic',v)}/></label>
 <label>Sort by<Choice label="Sort by" items={options} value={sort} change={v=>set('sort',v)}/></label>
 <button className="textbtn" onClick={()=>{params.delete('sort');params.delete('topic');nav(hydrate(params),false)}}>Reset</button></div>}
 {(q||topic!=='All topics'||sort!==options[0])&&<div className="results"><span>{count(rows.length,'result')}{topic!=='All topics'?' in '+topic:''}{q?' for “'+q+'”':''} · {sort}</span><button className="textbtn" onClick={()=>go(view)}>Clear</button></div>}
 {view==='questions'&&<>
 <div className="question-actions"><div className="task-filters" role="group" aria-label="Research depth">
 {([['all','All'],['quick','Quick questions'],['deep','Deep research']] as const).map(([v,label])=><button key={v} aria-pressed={effort===v} onClick={()=>set('effort',v==='all'?'':v)}>{label}</button>)}
 </div>{!archived&&<button className="textbtn" onClick={()=>a.ask(null)}><Plus size={16}/>Ask a question</button>}</div>
 <p className="questions-intro">Questions stay open for more answers. Compare the evidence or add an independent check.</p></>}
 {view==='moderation'&&error&&<div className="error">{error}</div>}
 {rows.slice(0,limit).map(n=><div key={n.id}>{view==='moderation'&&data.admin&&<div className="notice">{data.flags.filter(f=>f.entry===n.id).map(f=>f.reason).join(' · ')} <button className="textbtn" disabled={postBusy} onClick={()=>moderate('dismiss',n.id)}>Dismiss reports</button></div>}<Entry n={n} all={data.items} a={a} mode={view}/></div>)}
 {!rows.length&&!failure&&<div className="empty"><BookOpen size={29}/><h2>{view==='saved'?'No saved findings yet':view==='moderation'?'No reports to review':'No matching findings'}</h2><p>{view==='saved'?'Use the bookmark icon on any finding to save it here.':'Try another topic or start a new question.'}</p><button className="btn" onClick={()=>go('explore')}>Explore all findings</button></div>}
 {limit<rows.length&&<button className="btn more" onClick={()=>setLimit(limit+6)}>Show more {view==='questions'?'questions':view==='chains'?'chains':'findings'}<ChevronDown size={16}/></button>}
 </section><Featured all={activeSpace} a={a} space={space} go={go}/></div>
 </>}
 </main>
 <footer><div className="wrap">{brand}<p>For education only. Researchfold does not provide medical advice.</p><a className="textbtn" href={(practice?'#practice-vault':'/vault')+'?space='+encodeURIComponent(space)} download><Download size={16}/> Obsidian vault</a><button className="textbtn" onClick={()=>go('how')}>Guidelines</button><a className="textbtn" href="/legal">Terms &amp; privacy</a></div></footer>
 {data.member&&!archived&&write&&(pending||parent&&live(parent))&&(mode==='ask'?
 <QuestionForm key={space+':'+write} parent={parent} member={data.member} subject={subject} space={space} signIn={logIn} close={()=>nav(hydrate(backParams),false,true)} submit={publish}/>:
 <Guide key={[space,write,mode,draftId].join(':')} parent={parent} own={()=>a.write(null)} subject={subject} space={space} manual={write.startsWith('m-')} notes={data.items} member={data.member} signIn={logIn} post={publish} onClose={()=>nav(hydrate(backParams),false,true)} synthesis={mode==='synthesis'} draftId={draftId}/>)}
 {shared&&<Modal slim onClose={()=>setShared('')} label="Copy link"><h2>Share this link</h2><input aria-label="Share link" autoFocus readOnly value={shared} onFocus={e=>e.target.select()}/></Modal>}
 {data.member&&modal&&finding&&<Modal slim onClose={()=>setModal('')} label="Manage post">
 <h2>{modal==='withdraw'?'Withdraw your post?':'Remove this finding?'}</h2>
 <p>The text and sources will be removed. {finding.kind==='Open question'?'This closes the space to new contributions. ':''}Other people’s follow-ups will remain available. This cannot be undone.</p>
 {error&&<p role="alert">{error}</p>}
 <div className="actions"><button disabled={postBusy} className="btn primary" onClick={()=>moderate(modal,finding.id)}>Confirm removal</button><button className="btn" onClick={()=>setModal('')}>Cancel</button></div>
 </Modal>}
 {!data.member&&(needsSignIn||loginOpen)&&<Modal slim label="Sign in to contribute" onClose={closeSignIn}>
  <h2>Sign in to contribute</h2>
  <p>You can read findings and explore sources while signed out. Sign in to ask a question, share research or start a space.</p>
 {!practice&&<PolicyLinks/>}
  {googleClient&&<GoogleButton client={googleClient} onLogin={loginGoogle}/>}
  <div className="actions">
  <a className={googleClient?'btn full':'btn primary full'} href={logIn} target="_top">{practice?'Sign in for practice':'Continue with ChatGPT'}</a>
  <button className="btn full" onClick={closeSignIn}>Keep reading</button>
  </div>
 </Modal>}
 {message&&<div className="toast" role="status"><Check size={18}/>{message}</div>}
 </div>
}
