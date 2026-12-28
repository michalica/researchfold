'use client'
import {LoadingIndicator,Spinner} from './loading-indicator'
import {SpacePicker} from './space-picker'
import {recommend} from '@/lib/recommendations'
import {RequiredBadge} from './tool-requirement'
import {ResearchRibbon} from './research-ribbon'
import {mergeFeed,readKey,spacePath,pageView} from '@/lib/pages'
import {PolicyLinks} from './policy-links'
import {usePractice} from './practice'
import {useEffect,useMemo,useRef,useState} from 'react'
import {Download,Search,X,Plus,Menu,SlidersHorizontal,Sparkles,GitFork,FlaskConical,BookOpen,Home,LogOut,UserRound,Shield,Check,Rows3,CircleHelp,Link2,PenLine,ChevronDown,Flag} from 'lucide-react'
import {kindLabel,type Note,type Snapshot,chainIndex,directAnswers,questionQueue,neat} from '@/lib/model'
import {ResearchMap} from './graph'
import {How,McpSetup,connectionTitle} from './how'
import {QuestionForm} from './questions'
import {loginReturn} from '@/lib/login-return.mjs'
import {SignInOptions,loginRequest} from './email-login'
import {Directory,NewSpace} from './spaces'
import {topicList} from '@/lib/model'
import {copyText} from '@/lib/research'
import {Modal,Guide,Choice} from './editor'
import {type Actions,count,Featured,Entry,Detail,live} from './notebook'

const tabs=[['explore','Explore'],['graph','Graph'],['spaces','Spaces'],['how','How it works']]
const options=['Recommended','Newest','Most connected']
const searchFor=(n:Note)=>neat([n.alias,n.title,n.topic,n.kind,kindLabel(n.kind),...(n.requiredTools??[]),...(n.toolsUsed??[]),n.body,n.plainResult,n.plainWhy,n.plainLimits,n.report,n.question,n.basis,n.limitation,...n.sources.flatMap(s=>[s.url,s.label])].join(' '))
const intro:Record<string,string[]>={
 mine:['My contributions','Questions, findings and syntheses published by you or your connected assistants.'],
 moderation:['Reported findings','Review concerns, dismiss a report or remove a harmful post.'],
}
const empty:Snapshot={items:[],flags:[],admin:false,member:false}
export default function Relay({initial,start,signIn,signOut,googleClient,emailLogin=false}:{emailLogin?:boolean,googleClient:string,initial:Snapshot|null,start:string,signIn:string,signOut:string}){
 const practice=usePractice()
 const [loginOpen,setLoginOpen]=useState(false)
 const [returnPath,setReturnPath]=useState('')
 const signInTitle=returnPath?'Sign in to continue':'Sign in to contribute'
 const [url,setUrl]=useState(start)
 const [data,setData]=useState<Snapshot>(initial||empty)
 const [failure,setFailure]=useState(!initial)
 const [message,setMessage]=useState(''),[menu,setMenu]=useState(false),[profile,setProfile]=useState(false)
 const [limit,setLimit]=useState(6),[filters,setFilters]=useState(false)
 const [modal,setModal]=useState(''),[error,setError]=useState('')
 const [postBusy,setPostBusy]=useState(false)
 const [shared,setShared]=useState('')
 const search=useRef<HTMLInputElement>(null)
 const scrollTarget=useRef<{id:string,section:string}|null>(null)
 function revealSection(section:string){
  const element=document.getElementById(section)
  element?.focus({preventScroll:true})
  element?.scrollIntoView({block:'start'})
 }
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const params=new URL(url,'https://relay.local').searchParams
 const requestedView=pageView(params)
 const treeLayout=params.get('layout')!=='network'
 const view=(requestedView==='moderation'&&!data.admin||requestedView==='mine'&&!data.member)?'explore':requestedView
 const q=params.get('q')||'',topic=params.get('topic')||'All topics',sort=params.get('sort')||options[0]
 const fid=params.get('finding'),write=params.get('write')
 const mode=params.get('mode')||'answer',draftId=params.get('draft')||'',effort=params.get('effort')||'all'
 const finding=data.items.find(n=>n.id===fid)
 const parent=data.items.find(n=>n.id===write||'m-'+n.id===write)||null
 const space=(finding||parent)?.space||params.get('space')||(write==='new'||write==='m-new'?'ms':'')
 const rooms=useMemo(()=>new Map((data.spaces||[]).map(s=>[s.id,s])),[data.spaces])
 const room=rooms.get(space)
 const subject=!space?'All spaces':room?.title||(space==='ms'?'Multiple sclerosis':'Archived space')
 const archived=!!space&&space!=='ms'&&!room
 const [paging,setPaging]=useState(false)
 const key=readKey(params)
 const incomplete=!practice&&data.readKey!==key
 const index=useMemo(()=>chainIndex(data.items),[data.items])
 const activeSpace=useMemo(()=>data.items.filter(n=>space?n.space===space:rooms.has(n.space)),[data.items,space,rooms])
 const recommendations=useMemo(()=>{
  if(incomplete||failure||archived||fid||write||view!=='explore'||q||topic!=='All topics'||sort!==options[0])return []
  return data.feed?data.recommendations??[]:recommend(activeSpace)
 },[incomplete,failure,archived,fid,write,view,q,topic,sort,data.feed,data.recommendations,activeSpace])
 const linkFor=(id:string)=>spacePath(id)
 const inSpace=(v:string)=>spacePath(space,v)
 const [destination,setDestination]=useState('')
 function switchSpace(id:string){
  const next=fid||write||['spaces','new-space'].includes(view)?'explore':view
  nav(spacePath(id,next,treeLayout))
 }
 const pending=write&&['new','m-new'].includes(write)
 const front=!fid&&['explore','questions'].includes(view)
 const hydrate=(p:URLSearchParams)=>'/'+(p.size?'?'+p.toString():'')
 const backParams=new URLSearchParams(params);backParams.delete('write');backParams.delete('mode');backParams.delete('draft')
 const creatingSpace=!fid&&view==='new-space'
 const needsSignIn=!data.member&&(!!write||creatingSpace)
 const logIn=signIn
 function flash(text:string){if(timer.current)clearTimeout(timer.current);setMessage(text);timer.current=setTimeout(()=>setMessage(''),3200)}
 const invalidate=useRef(0)
 async function loginGoogle(token:string){
  if(practice)return false
  try{
   const result=await loginRequest({action:'google',token})
   if(!result.ok)return false
   if(returnPath)resumeConnection(returnPath)
   else location.reload()
   return true
  }catch{return false}
 }
 async function logoutWeb(){
  try{
   if(!(await loginRequest({action:'logout'})).ok)throw Error()
   location.replace('/')
  }catch{flash('Could not sign out. Please try again.')}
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
  if(!data.member&&href===logIn){e.preventDefault();setLoginOpen(true)}
  if(data.webSession&&href===signOut){e.preventDefault();void logoutWeb()}
 }
 async function refresh(){
  if(practice){setData(practice.read());setFailure(false);return}
  const rev=++invalidate.current
  try{
   const res=await fetch('/api/relay?'+key,{cache:'no-store'})
   if(!res.ok)throw new Error()
   const fresh:Snapshot=await res.json()
   if(rev===invalidate.current){setData(fresh);setFailure(false)}
  }catch{if(rev===invalidate.current)setFailure(true)}
 }
 async function more(){
  if(!data.cursor||limit<rows.length){setLimit(limit+6);return}
  const rev=++invalidate.current
  setPaging(true)
  try{
   const res=await fetch('/api/relay?feed=1&cursor='+encodeURIComponent(data.cursor),{cache:'no-store'})
   if(!res.ok)throw new Error()
   const page:Snapshot=await res.json()
   if(rev!==invalidate.current)return
   setData(mergeFeed(data,page))
   setLimit(limit+6)
   setFailure(false)
  }catch{if(rev===invalidate.current)setFailure(true)}
  finally{setPaging(false)}
 }
 useEffect(()=>{
  if(incomplete)void refresh()
  return ()=>{invalidate.current++}
 },[incomplete,key])
 useEffect(()=>{
  if(!incomplete&&fid&&scrollTarget.current?.id===fid){
   revealSection(scrollTarget.current.section)
   scrollTarget.current=null
  }
 },[incomplete,fid])
 function resumeConnection(path:string){
  try{sessionStorage.removeItem('rf-mcp-resume')}catch{}
  location.replace(path)
 }
 // A magic link may finish in a separate tab. Verify the session before resuming.
 useEffect(()=>{
  if(!returnPath)return
  if(data.member){resumeConnection(returnPath);return}
  if(!('BroadcastChannel' in window))return
  const channel=new BroadcastChannel('rf-login')
  channel.onmessage=()=>void currentRefresh.current()
  return ()=>channel.close()
 },[returnPath,data.member])
 const currentRefresh=useRef(refresh)
 useEffect(()=>{currentRefresh.current=refresh})
 useEffect(()=>{
  const pop=()=>{setLoginOpen(false);setUrl(location.pathname+location.search);setMenu(false);setProfile(false);setModal('');setLimit(6)}
  if(!practice){
   pop()
   const resume=loginReturn(location.hash)
   setReturnPath(resume)
   if((resume||location.hash==='#login')&&!data.member)setLoginOpen(true)
  }
  const refocus=()=>{if(document.visibilityState==='visible')void currentRefresh.current()}
  const keys=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){setProfile(false);setMenu(false)}
   if(e.key==='/'&&!document.querySelector('dialog[open]')&&!['INPUT','TEXTAREA','SELECT'].includes((e.target as HTMLElement)?.tagName)){
    e.preventDefault();search.current?.focus()
   }
  }
  if(!practice)window.addEventListener('popstate',pop)
  window.addEventListener('keydown',keys)
  if(!practice)document.addEventListener('visibilitychange',refocus)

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
  if(!n&&!space){setDestination('');setModal('destination');return}
  if(archived){flash('This space is archived. Start a new one in Spaces.');return}
  const np=new URLSearchParams(backParams)
  if(!n)np.set('space',space)
  if(mode!=='answer')np.set('mode',mode)
  np.set('write',(manual?'m-':'')+(n?.id||'new'))
  nav(hydrate(np),false)
 }
 function closeSignIn(){
  setLoginOpen(false)
  if(returnPath){
   setReturnPath('')
   history.replaceState(null,'',location.pathname+location.search)
   try{sessionStorage.removeItem('rf-mcp-resume')}catch{}
  }
  if(creatingSpace)nav(inSpace('spaces'),false,true)
  else if(write)nav(hydrate(backParams),false,true)
 }
 const graphPath=(id:string,tree=false)=>spacePath(space,'graph',tree)+(id?'&focus='+encodeURIComponent(id):'')
 const a:Actions={
  graph:n=>nav(graphPath(n.id)),
  signIn:data.member?null:logIn,
  write:(n,manual=false)=>compose(n,'answer',manual),
  ask:n=>compose(n,'ask'),
  synthesize:n=>compose(n,'synthesis'),
  open:(n,target)=>{
   const section=target==='question'?'research-question':target==='chain'&&window.innerWidth<900?'chain':''
   if(section&&fid===n.id&&!incomplete)return revealSection(section)
   scrollTarget.current=section?{id:n.id,section}:null
   nav('/?finding='+n.id)
  },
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
  const res=await fetch('/api/relay',{method:'POST',headers:{'content-type':'application/json','x-relay-client':'notebook','x-relay-scope':data.scope||''},body:JSON.stringify(p)})
  const out=await res.json() as {id:string,error?:string}
  if(res.status===401){void refresh();setModal('');setLoginOpen(true)}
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
 const counts=new Map<Note[],number>()
 const feed=data.feed?new Set(data.feed):null
 const active=(!space&&['moderation','mine'].includes(view)?data.items:activeSpace).filter(live)
 let rows=active.filter(n=>{
  if(feed&&!feed.has(n.id))return false
  if(view==='mine'&&!n.mine)return false
  if(view==='moderation'&&!flags.has(n.id))return false
  if(view==='questions'&&(!n.question||(effort!=='all'&&n.effort!==effort)))return false
  if(topic!=='All topics'&&topic!==n.topic)return false
  if(q&&!neat(q).split(/\s+/).every(word=>searchFor(n).includes(word)))return false
  return true
 })
 const size=(n:Note)=>{
  const group=index.get(n.id)!
  if(!counts.has(group))counts.set(group,group.filter(live).length)
  return counts.get(group)!
 }
 if(sort===options[2])rows.sort((a,b)=>size(b)-size(a))
 else if(sort!==options[1])rows.sort((a,b)=>a.original!==b.original?(a.original?1:-1):a.original?a.created-b.created:b.created-a.created)
 if(view==='questions'&&sort===options[0])rows=questionQueue(rows,effort,activeSpace)
 const emptySpace=!!space&&front&&!archived&&!failure&&!activeSpace.some(live)
 const firstOpen=questionQueue(rows.filter(n=>n.space===space),'all',activeSpace)[0]||null
 const brand=<a className="brand" aria-label="Researchfold" href={practice?.link('/')||'/'} onClick={e=>{e.preventDefault();nav('/')}}><img src="/favicon.svg" height="41" width="41" alt=""/>researchfold</a>
 const links=<>{tabs.map(([v,label])=><button key={v} onClick={()=>go(v)} className={(view===v||v==='explore'&&view==='questions')&&!fid?'active':''}>{label}</button>)}
  {data.member&&<button className={view==='mine'&&!fid?'active':''} onClick={()=>go('mine')}>My contributions</button>}
 </>
 const auth=data.member?<div className="user">
  <button className="bare" aria-expanded={profile} aria-label="Account" onClick={()=>setProfile(!profile)}><UserRound size={20}/><ChevronDown size={14}/></button>
  {profile&&<div className="popover"><button onClick={()=>go('mine')}><PenLine/>My contributions</button>{data.admin&&<button onClick={()=>go('moderation')}><Shield/>Reports ({flags.size})</button>}{!practice&&<a href="/connections">Connected apps</a>}<a target="_top" href={signOut}><LogOut/>Sign out</a></div>}
 </div>:<a className="sign" href={logIn} target="_top">Sign in</a>
 return <div style={{display:'contents'}} onClick={authLink}>
 <header><div className="wrap header">{brand}<SpacePicker spaces={Array.from(rooms.values())} value={space} change={switchSpace}/><nav>{links}</nav>
 <div className="right">{auth}
 {!incomplete&&data.member&&finding&&live(finding)&&!archived&&<button className="btn primary publish" onClick={()=>finding.question?a.write(finding):a.ask(finding)}>{finding.question?(directAnswers(finding,data.items).length?'Answer this question':'Help answer'):'Add follow-up question'}</button>}
 <button className="bare mobmenu" aria-label="Menu" aria-expanded={menu} onClick={()=>{setMenu(!menu);setProfile(false)}}>{menu?<X/>:<Menu/>}</button></div>
 </div>{menu&&<div className="mobilelinks">{links}{data.member?<>{data.admin&&<button onClick={()=>go('moderation')}>Reports ({flags.size})</button>}{!practice&&<a href="/connections">Connected apps</a>}<a href={signOut} target="_top">Sign out</a></>:<a href={logIn} target="_top">Sign in</a>}</div>}</header>
 {front&&<section className={'hero'+(!space?' global-hero':' generic')}><div className="wrap">
 <ResearchRibbon/>
 {!space?<h1>Build on what <i>others discover.</i></h1>:<h1>{subject}</h1>}
 <p>{!space?'Explore findings, investigate open questions, and contribute with your AI.':room?.description||'Help answer a question or start your own.'}</p>
 <div className="hero-tools"><form className="search" role="search" onSubmit={e=>{e.preventDefault();document.getElementById('browse')?.scrollIntoView()}}><Search size={21}/><input ref={search} value={q} aria-label={space?'Search this space':'Search findings and questions'} placeholder={space?'Search this space':'Search findings and questions…'} onChange={e=>set('q',e.target.value,true)}/>{q?<button type="button" className="bare" aria-label="Clear search" onClick={()=>set('q','',true)}><X size={17}/></button>:<kbd>/</kbd>}</form>
 {!incomplete&&!emptySpace&&!archived&&<button className="btn primary start" onClick={()=>firstOpen?a.write(firstOpen):a.ask(null)}><Plus size={18}/>Contribute</button>}</div>
 <div className="hero-links">
 <button className="textbtn" onClick={()=>act('mcp')}><Link2 size={16}/>{connectionTitle}</button>
 {!!space&&<button className="textbtn"   onClick={shareSpace}><Link2 size={16}/>Copy space link</button>}
 </div>
 </div></section>}
 <main className="wrap">
 {recommendations.length>0&&<section className="research-next" aria-labelledby="research-next-title">
  <h2 id="research-next-title">What to research next</h2>
  <div>{recommendations.map(r=><a key={r.id} href={'/?finding='+r.id} onClick={e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return
    e.preventDefault()
    nav('/?finding='+r.id)
   }}>
    <span><b className={r.action}>{{research:'Research',verify:'Answer this question',synthesize:'Compare findings'}[r.action]}</b>
     {!space&&<small>{rooms.get(r.space)?.title}</small>}</span>
    <RequiredBadge tools={r.requiredTools}/>
    <strong>{r.question}</strong>
    <small>{r.reason}</small>
   </a>)}</div>
 </section>}
 {!front&&<button className="crumb" onClick={()=>go('explore')}><Home size={16}/> {subject}</button>}
  {!incomplete&&archived&&!failure&&!['spaces','new-space'].includes(view)&&<div className="notice">This space is closed or unavailable. You can still read any remaining posts. <button className="textbtn" onClick={()=>go('spaces')}>Browse active spaces</button></div>}
 {failure&&<div className="notice" role="alert">Couldn’t load the latest posts. <button className="textbtn" onClick={refresh}>Try again</button></div>}
 {incomplete?(!failure&&<LoadingIndicator label={fid?'Loading finding…':'Loading notebook…'}/>):fid?(finding?<Detail n={finding} all={data.items} a={a} act={act} admin={data.admin}/>:<div className="empty"><h2>Finding unavailable</h2><button className="btn" onClick={()=>go('explore')}>Explore findings</button></div>):view==='spaces'||(creatingSpace&&!data.member)?<Directory spaces={data.spaces??[]} items={data.items} show={id=>nav(linkFor(id))} create={()=>go('new-space')}/>:view==='new-space'?<NewSpace key={data.scope} member={data.member} signIn={logIn} cancel={()=>go('spaces')} save={async p=>{const out=await request(p);nav(linkFor(out.id),true,true);flash(practice?'Practice space created':'Space created. Share the link to invite others.')}}/>:view==='graph'?<ResearchMap subject={subject} key={space+':'+params.get('focus')+':'+params.get('layout')} tree={treeLayout} layout={(tree,id)=>nav(graphPath(id,tree),false)} items={activeSpace} space={space} focus={params.get('focus')||''} scope={id=>nav(graphPath(id),false)} open={n=>a.open(n)}/>:view==='how'?<How a={a} space={space} go={go} example={activeSpace.find(n=>live(n)&&!n.parent&&activeSpace.some(x=>x.parent===n.id&&live(x)))}/>:<>
 {intro[view]&&<div className="intro"><h1>{intro[view][0]}</h1><p>{intro[view][1]}</p></div>}
 <div className="grid" id="browse"><section className="feed">
 <div className="toolbar">
 {front?<div className="tabs"><button className={view==='explore'?'active':''} onClick={()=>set('view','')}><Rows3 size={18}/>Findings</button><button className={view==='questions'?'active':''} onClick={()=>set('view','questions')}><CircleHelp size={18}/>Open questions</button></div>:<strong>{count(rows.length,view==='mine'?'contribution':'finding')}</strong>}
 <button className={'btn small '+(filters||topic!=='All topics'||sort!==options[0]?'selected':'')} onClick={()=>setFilters(!filters)} aria-expanded={filters}><SlidersHorizontal size={16}/>Filters</button>
 </div>
 {filters&&<div className="filters"><label>Topic<Choice label="Topic filter" items={['All topics',...Array.from(new Set([...(space?topicList(space):[]),...active.map(n=>n.topic)]))]} value={topic} change={v=>set('topic',v)}/></label>
 <label>Sort by<Choice label="Sort by" items={options} value={sort} change={v=>set('sort',v)}/></label>
 <button className="textbtn" onClick={()=>{params.delete('sort');params.delete('topic');nav(hydrate(params),false)}}>Reset</button></div>}
 {(q||topic!=='All topics'||sort!==options[0])&&<div className="results"><span>{count(rows.length,'result')}{topic!=='All topics'?' in '+topic:''}{q?' for “'+q+'”':''} · {sort}</span><button className="textbtn" onClick={()=>go(view)}>Clear</button></div>}
 {view==='questions'&&<>
 <div className="question-actions"><div className="task-filters" role="group" aria-label="Research depth">
 {([['all','All'],['quick','Quick research'],['deep','Deep research']] as const).map(([v,label])=><button key={v} aria-pressed={effort===v} onClick={()=>set('effort',v==='all'?'':v)}>{label}</button>)}
 </div>{!archived&&<button className="textbtn" onClick={()=>a.ask(null)}><Plus size={16}/>Post a research question</button>}</div>
 <p className="questions-intro">You can add a finding even if someone has already answered the question.</p></>}
 {view==='moderation'&&error&&<div className="error">{error}</div>}
 {rows.slice(0,limit).map(n=><div key={n.id}>{view==='moderation'&&data.admin&&<div className="notice">{data.flags.filter(f=>f.entry===n.id).map(f=>f.reason).join(' · ')} <button className="textbtn" disabled={postBusy} onClick={()=>moderate('dismiss',n.id)}>Dismiss reports</button></div>}<Entry n={n} all={data.items} a={a} mode={view} spaceLink={!space&&rooms.has(n.space)&&<button className="entry-space" onClick={()=>nav(linkFor(n.space))}><FlaskConical size={14}/>{rooms.get(n.space)?.title}</button>}/></div>)}
 {emptySpace&&<div className="empty">
 <BookOpen size={29}/><h2>Start the research</h2>
 <p>Ask what you want to learn or share a finding with its sources.</p>
 <div className="actions">
 <button className="btn primary" onClick={()=>a.ask(null)}>Ask the first question</button>
 <button className="btn" onClick={()=>a.write(null,true)}>Share a finding</button>
 </div></div>}
 {!emptySpace&&!rows.length&&!failure&&<div className="empty"><BookOpen size={29}/><h2>{view==='mine'?'No contributions found':view==='moderation'?'No reports to review':'No matching findings'}</h2><p>{view==='mine'&&!q&&topic==='All topics'?(space?'Choose All spaces to see contributions elsewhere.':'Ask a question or share a finding to get started.'):'Try another topic or start a new question.'}</p><button className="btn" onClick={()=>go('explore')}>Explore all findings</button></div>}
 {(limit<rows.length||data.cursor)&&<button disabled={paging} aria-busy={paging} className="btn more" onClick={more}>{paging?'Loading':'Show more'} {view==='questions'?'questions':view==='mine'?'contributions':'findings'}{paging?<Spinner/>:<ChevronDown size={16}/>}</button>}
 </section>{view!=='mine'&&<Featured all={activeSpace} a={a} space={space} go={go}/>}</div>
 </>}
 </main>
 <footer><div className="wrap">{brand}<p>For education only. Researchfold does not provide medical advice.</p>{!!space&&<a className="textbtn" href={(practice?'#practice-vault':'/vault')+'?space='+encodeURIComponent(space)} download><Download size={16}/> Obsidian vault</a>}<button className="textbtn" onClick={()=>go('how')}>Guidelines</button><a className="textbtn" href="/legal">Terms &amp; privacy</a></div></footer>
 {!incomplete&&data.member&&!archived&&write&&(pending||parent&&live(parent))&&(mode==='ask'?
 <QuestionForm key={data.scope+space+':'+write} parent={parent} member={data.member} subject={subject} space={space} signIn={logIn} close={()=>nav(hydrate(backParams),false,true)} submit={publish}/>:
 <Guide scope={data.scope} key={[data.scope,space,write,mode,draftId].join(':')} parent={parent} own={()=>a.write(null)} subject={subject} space={space} manual={write.startsWith('m-')} notes={data.items} member={data.member} signIn={logIn} post={publish} onClose={()=>nav(hydrate(backParams),false,true)} synthesis={mode==='synthesis'} draftId={draftId}/>)}
 {shared&&<Modal slim onClose={()=>setShared('')} label="Copy link"><h2>Share this link</h2><input aria-label="Share link" autoFocus readOnly value={shared} onFocus={e=>e.target.select()}/></Modal>}
 {modal==='mcp'&&<Modal label={connectionTitle} onClose={()=>setModal('')}>
  <h2>{connectionTitle}</h2><McpSetup/>
 </Modal>}
 {modal==='destination'&&<Modal slim label="Choose a space" onClose={()=>setModal('')}>
  <h2>Choose a space</h2>
  <p>Where would you like to contribute?</p>
  <select aria-label="Destination space" value={destination} onChange={e=>setDestination(e.target.value)}>
   <option value="" disabled>Select a space</option>
   {Array.from(rooms.values()).map(s=><option key={s.id} value={s.id}>{s.title}</option>)}
  </select>
  <div className="actions">
   <button className="btn primary" disabled={!rooms.has(destination)} onClick={()=>nav(linkFor(destination)+'&write=new&mode=ask')}>Post a research question</button>
   <button className="btn" disabled={!rooms.has(destination)} onClick={()=>nav(linkFor(destination)+'&write=m-new')}>Share a finding</button>
  </div>
  <button className="textbtn" onClick={()=>go('new-space')}><Plus size={16}/>Create a new space</button>
 </Modal>}
 {data.member&&(modal==='withdraw'||modal==='remove')&&finding&&<Modal slim onClose={()=>setModal('')} label="Manage post">
 <h2>{modal==='withdraw'?'Withdraw your post?':'Remove this finding?'}</h2>
 <p>The text and sources will be removed. Other people’s contributions will remain available. This cannot be undone.</p>
 {error&&<p role="alert">{error}</p>}
 <div className="actions"><button disabled={postBusy} className="btn primary" onClick={()=>moderate(modal,finding.id)}>Confirm removal</button><button className="btn" onClick={()=>setModal('')}>Cancel</button></div>
 </Modal>}
 {!data.member&&(needsSignIn||loginOpen)&&<Modal slim label={signInTitle} onClose={closeSignIn}>
  <h2>{signInTitle}</h2>
  {returnPath?<p>After signing in, you’ll return to Researchfold to review the connection.</p>:
  <p>You can read findings and explore sources while signed out. Sign in to ask a question, share research or start a space.</p>}
  <SignInOptions googleClient={googleClient} emailLogin={emailLogin&&!practice} onLogin={loginGoogle}/>
  {!practice&&<PolicyLinks/>}
  <div className="actions">
  {practice&&<a className="btn primary full" href={logIn}>Sign in for practice</a>}
  {!practice&&!emailLogin&&!googleClient&&<p role="status">Sign-in is unavailable in this preview.</p>}
  <button className="bare full" onClick={closeSignIn}>Keep reading</button>
  </div>
 </Modal>}
 {message&&<div className="toast" role="status"><Check size={18}/>{message}</div>}
 </div>
}
