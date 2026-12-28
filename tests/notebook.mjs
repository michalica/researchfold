import {runInNewContext} from 'node:vm'
import {GET as emailConfirmPage} from '../app/api/email/confirm/route'
import {DatabaseSync} from "node:sqlite";
import {strict as assert} from "node:assert";
import {readdirSync,readFileSync} from "node:fs";
import {unzipSync,strFromU8} from 'fflate'
import {rpc,mcpResponse,getPrivateDraft} from "../lib/mcp";
import {googleIdentity} from "../lib/google";
import {snapshot,update} from "../lib/repository";
import {makePrompt,parseReply,draftFromAnswer,assistantLink,canPrefill,copyText,unableToVerify} from "../lib/research";
import {kindLabel,normalize,makeSource,collections,chainFor,questionQueue,directAnswers} from "../lib/model";
import {recommend} from '../lib/recommendations'
import {vault} from "../lib/vault";
const base=new DatabaseSync(':memory:')
for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())base.exec(readFileSync('drizzle/'+f,'utf8').replaceAll('--> statement-breakpoint',''))
const db={prepare(sql){
 const statement=base.prepare(sql)
 let args=[]
 return {bind(...values){args=values;return this},first(){return statement.get(...args)},run(){return {meta:statement.run(...args)}},all(){return {results:statement.all(...args)}}}
},async batch(queries){return queries.map(q=>q.run())}}
const a={uid:'a-user',admin:false},b={uid:'b-user',admin:false},admin={uid:'moderator-test',admin:true}
const first=await snapshot(db,null)
assert.equal(first.items.length,12)
assert.ok(first.items.every(n=>n.alias==='Researchfold'))
assert.equal(first.member,false)
assert.equal(first.admin,false)
assert.deepEqual(first.flags,[])
assert.ok(first.items.every(n=>!n.mine))
for(const action of ['publish','ask','new-space','withdraw','report','dismiss','remove']){
 await assert.rejects(()=>update(db,null,{action}),e=>e.status===401)
}
assert.equal(first.items.filter(x=>!x.parent).length,6)
const mri=first.items.find(x=>x.id==='two-scans')
assert.equal(chainFor(mri,first.items).length,4)
function checkAccessRules(text){
 assert.match(text,/missing data, a download or sign-in/)
 assert.match(text,/If a person is present, ask now for the exact public file or action, link the source if known and wait/)
 assert.match(text,/Never ask for credentials/)
 assert.match(text,/If unattended, start with "Unable to verify" and draft a follow-up question naming the missing input, source and what it would resolve/)
 assert.match(text,/Do not publish/)
 assert.doesNotMatch(text,/without asking me questions|reply only "Unable to verify"/)
}
const prompt=makePrompt(mri,first.items,mri.question)
assert.ok(prompt.includes('Check the original numbers')&&prompt.includes('An earlier trial weakens the MRI signal')&&prompt.includes('https://doi.org/'))
for(const n of first.items){
 const p=makePrompt(n,first.items,n.question)
 assert.ok(p.includes(n.question)&&n.sources.every(s=>p.includes(s.url)))
 checkAccessRules(p)
 if(n.effort==='quick'){
  assert.match(p,/independently/)
  assert.ok(canPrefill(p))
 }else{
  assert.ok(p.includes('what this adds or corrects')&&p.includes('Earlier observation'))
  assert.ok(p.includes('related field')&&p.includes('contrary results')&&p.includes('for the next contributor'))
  assert.ok(p.includes('Use parallel agents')&&p.includes('second targeted search'))
  assert.ok(!canPrefill(p))
 }
 for(const [name,host,path] of [['ChatGPT','chatgpt.com','/'],['Claude','claude.ai','/new']]){
  const url=new URL(assistantLink(name,p))
  assert.equal(url.host,host)
  assert.equal(url.pathname,path)
  assert.deepEqual([...url.searchParams],n.effort==='quick'?[['q',p]]:[])
  assert.ok(url.href.length<=2000)
  if(n.effort==='quick')assert.ok(url.search.includes('%20')&&!url.search.includes('+'))
  assert.equal(url.protocol,'https:')
 }
}
const privateNote={...mri,effort:'quick',alias:'sensitive-alias',body:'private text sample',original:false}
const testQuestion='Čo ukáže MRI? A+B &q=other#fragment 30% 🧠'
const isolated=makePrompt(privateNote,[privateNote],testQuestion)
assert.ok(!isolated.includes('sensitive-alias')&&!isolated.includes('private text sample'))
for(const name of ['Claude','ChatGPT']){
 const url=new URL(assistantLink(name,isolated))
 assert.deepEqual([...url.searchParams],[['q',isolated]])
 assert.ok(url.search.includes('A%2BB')&&!url.hash)
}
const removed={...mri,status:'withdrawn',title:'Withdrawn note title',body:'Withdrawn note text'}
assert.ok(!makePrompt(removed,[removed],testQuestion).includes('Withdrawn note'))
const broad=makePrompt(null,[], 'What could help keep cities cool?', 'urban-heat', 'Urban heat')
checkAccessRules(broad)
assert.match(broad,/overlooked connection/)
assert.match(broad,/Urban heat/)
assert.ok(!/multiple sclerosis|earlier work|linked work|Previous note|MRI & imaging/i.test(broad))
assert.ok(broad.includes('Analysis or Hypothesis')&&broad.includes('related field'))
const extendedQuestion='Which results were replicated? '+ 'Výskum skúseností účastníkov. '.repeat(15)
const long=makePrompt(null,[],extendedQuestion)
assert.ok(long.includes(extendedQuestion.trim())&&long.includes('Unable to verify'))
assert.equal(canPrefill(long),false)
assert.equal(assistantLink('ChatGPT',long),'https://chatgpt.com/')
assert.equal(assistantLink('Claude',long),'https://claude.ai/new')
const longFollowup=makePrompt(mri,first.items,extendedQuestion)
assert.ok(!canPrefill(longFollowup)&&mri.sources.every(s=>longFollowup.includes(s.url)))
const clipboardDescriptor=Object.getOwnPropertyDescriptor(navigator,'clipboard')
try{
 let content=''
 const clipboard={writeText:async text=>{content=text}}
 Object.defineProperty(navigator,'clipboard',{value:clipboard,configurable:true})
 for(const text of [prompt,long,longFollowup]){
  assert.equal(await copyText(text),true)
  assert.equal(content,text)
 }
 clipboard.writeText=async()=>{throw new Error('Clipboard unavailable')}
 assert.equal(await copyText(prompt),false)
 assert.equal(content,longFollowup)
}finally{
 if(clipboardDescriptor)Object.defineProperty(navigator,'clipboard',clipboardDescriptor)
 else delete navigator.clipboard
}
assert.ok(unableToVerify('Unable to verify: No available paper.'))
assert.ok(unableToVerify('**Unable to verify** — Search is unavailable.'))
assert.ok(!unableToVerify('Title: Unable to verify the earlier effect in an independent study'))
assert.ok(!unableToVerify('The study was unable to verify the result.'))
const sample='Source check before sharing.\n[TITLE]\nA look at two MRI studies\n[TYPE]\nChallenges\n[TOPIC]\nMRI & imaging\n[EVIDENCE]\nSame dataset\n[FINDING]\nThe study has two different MRI categories. This is a sample analysis intended for testing.\n[LIMITATION]\nThe raw measurements were not released.\n[NEXT QUESTION]\nCan another study reproduce the difference?\n[SOURCES]\nhttps://doi.org/10.1016/S0140-6736(26)00617-3\nhttps://pubmed.ncbi.nlm.nih.gov/42208561/\n[END]'
const fill=parseReply(sample,mri)
assert.equal(fill.kind,'Challenges')
assert.equal(fill.basis,'Same dataset')
assert.equal(fill.sources[0],'https://doi.org/10.1016/S0140-6736(26)00617-3')
assert.deepEqual(parseReply(sample.replace(/\[([A-Z ]+)\]/g,'**$1:**'),mri),fill)
assert.throws(()=>parseReply('No evidence found.',null))
const plain='Title: The title of a study\nFinding: This example is long enough to serve as a finding for this test.\nLimitation: This is only test data.\nNext question: What should another person check?\nType: Challenges\nSources: [Check the study](https://pubmed.ncbi.nlm.nih.gov/29029896/)'
const formatted=draftFromAnswer(plain,mri)
assert.equal(formatted.kind,'Challenges')
assert.equal(formatted.limitation,'This is only test data.')
assert.equal(formatted.question,'What should another person check?')
assert.equal(formatted.sources[0],'https://pubmed.ncbi.nlm.nih.gov/29029896/')
assert.ok(normalize({...formatted,alias:'Researcher'},true).assisted)
const messy=draftFromAnswer('I found only an abstract. https://pubmed.ncbi.nlm.nih.gov/29029896/',null)
assert.equal(messy.title,'')
assert.equal(messy.body,'I found only an abstract.')
assert.equal(messy.sources[0],formatted.sources[0])
assert.ok(messy.assisted)
assert.throws(()=>normalize({...messy,alias:'Researcher'},false))
assert.deepEqual(draftFromAnswer('No data found.',null).sources,[''])
console.log('PASS | 24 quick/deep links and full prompt delivery, URL encoding, privacy, pasted answers and incomplete drafts.')
assert.throws(()=>makeSource('javascript:test'))
assert.throws(()=>makeSource('https://127.0.0.1/private'))
assert.throws(()=>normalize({...fill,alias:'Ari',sources:[]},true))
const newPost={action:'publish',id:'two-scans',draft:{...fill,alias:'Ari'},consent:true,space:'ms'}
await assert.rejects(()=>update(db,null,newPost))
await assert.rejects(()=>update(db,b,{...newPost,id:'missing'}))
await assert.rejects(()=>update(db,null,{...newPost,consent:true,author_id:'spoofed'}))
const firstPost=await update(db,a,newPost)
await assert.rejects(()=>update(db,a,newPost))
const secondPost=await update(db,b,{...newPost,id:firstPost.id,draft:{...fill,alias:'Bel',title:'Testing a different research question'}})
const publicPosts=(await snapshot(db,null)).items
assert.equal(publicPosts.length,14)
assert.ok(!JSON.stringify(publicPosts).includes(a.uid))
assert.equal(chainFor(mri,publicPosts).length,6)
assert.equal(publicPosts.find(x=>x.id===secondPost.id).parent,firstPost.id)
await assert.rejects(()=>update(db,b,{action:'withdraw',id:firstPost.id}))
await assert.rejects(()=>update(db,b,{action:'remove',id:firstPost.id}))
await update(db,b,{action:'report',id:firstPost.id,reason:'Source or accuracy issue'})
assert.equal((await snapshot(db,a)).flags.length,0)
assert.equal((await snapshot(db,admin)).flags.length,1)
await update(db,a,{action:'withdraw',id:firstPost.id})
const after=await snapshot(db,null)
assert.equal(after.items.find(x=>x.id===firstPost.id).body,'')
assert.equal(chainFor(mri,after.items).length,6)
await assert.rejects(()=>update(db,b,{...newPost,id:firstPost.id}))
assert.equal((await snapshot(db,admin)).flags.length,0)
const sp={action:'new-space',draft:{title:'Sleep research',question:'How do working hours affect sleep?',alias:'Ari'},consent:true}
const {id,questionId}=await update(db,a,sp)
assert.notEqual(id,questionId)
await assert.rejects(()=>update(db,b,sp))
const space=(await snapshot(db,null)).items.find(x=>x.id===questionId)
const opening=makePrompt(space,[space],space.question,id,sp.draft.title)
assert.ok(opening.includes('Sleep research')&&opening.includes('overlooked connection')&&opening.includes('[TYPE]\nExtends'))
assert.ok(!opening.includes('multiple sclerosis')&&!opening.includes('Previous note'))
const extra=await update(db,b,{...newPost,space:id,id:questionId,draft:{...newPost.draft,title:'A follow-up from another person',topic:'Evidence'}})
await assert.rejects(()=>update(db,b,{...newPost,id:questionId,space:'ms'}))
const all=(await snapshot(db,null)).items
const follow=makePrompt(all.find(n=>n.id===extra.id),all,'Which study tested this elsewhere?',id,sp.draft.title)
assert.ok(follow.includes('what this adds or corrects')&&follow.includes('A follow-up from another person'))
assert.ok(follow.includes('Earlier observation')&&follow.includes(newPost.draft.body)&&!follow.includes(a.uid))
console.log('PASS | Broad topics, space openings, follow-ups, complete references, long questions and unverified replies.')
assert.equal(collections(all,(await snapshot(db,null)).spaces).length,2)
assert.equal(all.filter(n=>n.space===id).length,2)
const archive=unzipSync(vault(first.items,'https://example.org'))
assert.equal(Object.keys(archive).length,13)
const md=Object.values(archive).map(str=>strFromU8(str)).join('\n')
const filenames=new Set(Object.keys(archive).map(f=>f.replace('Researchfold/','').slice(0,-3)))
let links=0
for(const x of md.matchAll(/\[\[([^|]+)\|/g)){assert.ok(filenames.has(x[1]));links++}
assert.ok(links>=12)
assert.equal(Object.keys(unzipSync(vault(all.filter(n=>n.space===id),'https://example.org'))).length,3)
console.log('PASS | 6 starter chains, 12 entries, prompt and answer, sign-in boundary, author and moderator rights, multi-user fork and withdrawal, second space, scoped export, all '+links+' wiki links.')

// Exercise several authenticated accounts via the same JSON-RPC paths as agents.
const agent={uid:'one-agent-account',admin:false},agent2={uid:'another-agent-account',admin:false}
const origin='https://relay.example.org'
async function call(method,params,who=agent){
 const result=await rpc({db,who,origin},{jsonrpc:'2.0',id:10,method,params})
 assert(!result.error,JSON.stringify(result.error))
 return result.result
}
const invoke=(name,args,who)=>call('tools/call',{name,arguments:args},who)
async function tool(name,args,who){
 const response=await invoke(name,args,who)
 assert.ok(!response.isError,response.content[0].text)
 return JSON.parse(response.content[0].text)
}
assert.deepEqual((await call('server/discover',{})).capabilities,{tools:{}})
assert.equal((await call('initialize',{})).serverInfo.name,'researchfold')
const definitions=(await call('tools/list',{})).tools
assert.equal(definitions.length,6)
for(const definition of definitions){
 assert.ok((await invoke(definition.name,{},null)).isError)
 assert.equal(definition.inputSchema.type,'object')
 if(!definition.annotations.readOnlyHint)assert.ok(definition.description.includes('/legal'))
 assert.equal(definition.annotations.readOnlyHint,['list_questions','read_branch','research_prompt'].includes(definition.name))
}
const q={question:'Which table lists hours by shift pattern?',effort:'quick'}
await assert.rejects(()=>update(db,null,{action:'ask',space:id,draft:q}),e=>e.status===401)
await assert.rejects(()=>update(db,null,sp),e=>e.status===401)
const q1=await tool('publish_question',{space:id,...q})
assert.equal(q1.published,true)
assert.ok((await invoke('publish_question',{space:id,...q})).isError)
assert.equal((await tool('list_questions',{effort:'quick',space:id,work:'unanswered'})).questions[0].id,q1.id)
const recommended=async()=> (await tool('list_questions',{space:id,search:q.question})).recommendations.find(r=>r.id===q1.id)
assert.equal((await recommended()).action,'research')
const brief=await tool('research_prompt',{id:q1.id})
checkAccessRules(brief.prompt)
assert.equal(brief.mode,'Quick research')
assert.match(brief.prompt,/Omit both Question and Depth unless/)
assert.match(brief.prompt,/\nQuestion: .*\nDepth: Quick .* Deep /)
assert.equal(brief.recommendation.size,'S')
assert.equal(brief.recommendation.gptEffort,'Instant')
assert.match(brief.prompt,/Size S\..*Never copy the suggestion or guess/)
assert.match(brief.prompt,/\nModel:\nEffort:\nSources:/)
assert.match(prompt,/Size L\..*High/)
assert.match(prompt,/\[MODEL\]\s*\[EFFORT\]\s*\[REPORT\]/)
assert.match(prompt,/Use parallel agents if available/)
assert.match(prompt,/Challenges gives evidence that a specific claim may be wrong or too broad/)
assert.match(prompt,/Extends, Supports, Challenges or Replicates/)
assert.equal(first.items.some(n=>!!(n.modelUsed||n.effortUsed)),false)
const quick='Title: Shift comparison\nAnswer: The description in Table 2 uses separate columns for each shift.\nLimitation: Self-reported results.\nSources: https://example.org/study1'
// All six tools require a signed-in account, even for valid read-only queries.
const visitor={db,who:null,origin}
const guestCalls={
 list_questions:{space:id},read_branch:{id:q1.id},research_prompt:{id:q1.id},
 prepare_draft:{id:q1.id,reply:quick},publish_research:{id:q1.id,reply:quick},
 publish_question:{space:id,question:'Do the two shifts have equal hours?',effort:'quick'}
}
const message=(name,args)=>({jsonrpc:'2.0',id:24,method:'tools/call',params:{name,arguments:args}})
const changes=()=>base.prepare('SELECT total_changes() AS n').get().n
const beforeCalls=changes()
assert.deepEqual(definitions.map(t=>t.name).sort(),Object.keys(guestCalls).sort())
for(const [name,args] of Object.entries(guestCalls)){
 const direct=await invoke(name,args,null)
 assert.ok(direct.isError)
 assert.match(direct.content[0].text,/Sign in/)
 const res=await mcpResponse(visitor,message(name,args))
 assert.equal(res.status,401)
 assert.match(res.headers.get('Cache-Control'),/no-store/)
 const denied=await res.json()
 assert.equal(denied.id,24)
 assert.equal(denied.result,undefined)
 assert.match(denied.error.message,/Sign in/)
}
assert.equal(changes(),beforeCalls)
const catalog=await mcpResponse(visitor,{jsonrpc:'2.0',id:1,method:'tools/list'})
assert.deepEqual((await catalog.json()).result,{tools:definitions})
const signedIn=await mcpResponse({...visitor,who:agent},message('read_branch',{id:q1.id}))
assert.equal(signedIn.status,200)
assert.match((await signedIn.json()).result.content[0].text,/Which table lists hours/)
console.log('PASS | Guest website snapshot, seven blocked write actions, six anonymous MCP calls rejected with 401, signed-in MCP read.')
const blockedReply='Unable to verify. Sign-in required.\nQuestion: Can someone obtain the public study metadata from the archive to check which records were included?'
for(const name of ['prepare_draft','publish_research']){
 assert.ok((await invoke(name,{id:q1.id,reply:blockedReply})).isError)
}
assert.ok((await invoke('publish_research',{id:q1.id,reply:'Unable to verify.'})).isError)
assert.ok((await invoke('publish_research',{id:q1.id,reply:quick.split('Sources:')[0]})).isError)
assert.ok((await invoke('publish_research',{id:q1.id,reply:quick+'\nhttp://bad'})).isError)
const matching=(model,effort)=>quick.replace('Sources:', 'Model: '+model+'\nEffort: '+effort+'\nSources:')
for(const reply of [quick,matching('',''),matching('Unknown','Not visible'),matching('N/A','guess'),matching('name@example.org','deep'),matching('https://example.org','private')]){
 const parsed=parseReply(reply,null)
 assert.equal(parsed.modelUsed,'')
 assert.equal(parsed.effortUsed,'')
}
assert.equal(parseReply(matching('Model A','xhigh'),null).effortUsed,'Extra high')
assert.equal(parseReply(JSON.stringify({title:'Quick result',answer:'Found in Table 2',effort:'quick',effortUsed:'high',modelUsed:'Demo v1'}),null).effort,'quick')
const edited={...parseReply(matching('Demo v2','high'),null),kind:'Quick answer',assisted:false}
assert.equal(normalize(edited,true).assisted,true)
assert.equal(normalize({...edited,modelUsed:'',effortUsed:''},true).assisted,false)
assert.throws(()=>normalize({...edited,modelUsed:'me@example.org'},true),/model name/)
assert.throws(()=>normalize({...edited,effortUsed:'junk'},true),/effort/)
const ans1=await tool('publish_research',{id:q1.id,reply:quick})
assert.equal(ans1.next,null)
assert.equal((await recommended()).action,'verify')
assert.equal((await recommended()).reason,'One finding so far. Add another finding.')
assert.equal(ans1.modelUsed,undefined)
assert.equal(ans1.effortUsed,undefined)
assert.ok((await invoke('publish_research',{id:q1.id,reply:quick})).isError)
assert.equal((await tool('research_prompt',{id:q1.id})).prompt,brief.prompt)
assert.equal((await tool('list_questions',{space:id,work:'check',effort:'quick'})).questions[0].id,q1.id)
const followUp='Were night shifts defined the same way in both samples?'
for(const depth of ['Quick','Deep']){
 const draft=parseReply(quick.replace('Sources:', 'Next question: '+followUp+'\nDepth: '+depth+'\nSources:'),null,true)
 assert.equal(draft.question,followUp)
 assert.equal(draft.effort,depth.toLowerCase())
}
const ans2=await tool('publish_research',{id:q1.id,reply:matching('Sample model','High').replace('Model:', 'Question: '+followUp+'\nDepth: Quick\nModel:').replace('The description in Table 2 uses separate columns for each shift.','Table 3 compares the two groups in a different sample.').replace('study1','study2')},agent2)
assert.equal(ans2.next?.question,followUp)
assert.equal((await recommended()).action,'synthesize')
assert.equal((await recommended()).reason,'2 findings so far. Synthesize them.')
assert.deepEqual(new Set((await recommended()).suggestedInputs),new Set([ans1.id,ans2.id]))
assert.equal(ans2.next?.effort,'quick')
const pending=(await tool('list_questions',{space:id,work:'synthesis'})).questions[0]
assert.equal(pending.id,q1.id)
assert.equal(pending.answers,2)
assert.equal(pending.questionSize,'S')
assert.equal(pending.synthesisSize,'M')
assert.equal(pending.synthesisPriority,'medium')
assert.ok(pending.synthesisSignals.includes('new_source'))
assert.ok(!pending.synthesisSignals.includes('independent_dataset'))
assert.equal(ans2.modelUsed,'Sample model')
assert.equal(ans2.effortUsed,'High')
assert.equal((await tool('read_branch',{id:ans2.id})).entry.effortUsed,'High')
assert.deepEqual(new Set(pending.suggestedInputs),new Set([ans1.id,ans2.id]))
const {entry:one}=await tool('read_branch',{id:ans1.id})
assert.equal(one.kind,'Quick answer')
assert.equal(kindLabel(one.kind),'Finding')
assert.equal(one.viaMcp,true)
assert.equal(one.parent,q1.id)
assert(!JSON.stringify(one).includes(agent.uid))
const input={id:q1.id,inputs:[ans1.id,ans2.id]}
const syn=await tool('research_prompt',input)
assert.match(syn.prompt,/Synthesize/)
for(const text of [syn.prompt,prompt]){
 checkAccessRules(text)
 assert.ok(text.includes('Omit both [QUESTION] and [DEPTH] unless'))
 assert.ok(text.includes('\n[QUESTION]\n'))
}
assert.equal(syn.recommendation.size,'M')
assert.equal(syn.synthesisReason,pending.synthesisReason)
assert.match(syn.prompt,/sample overlap/)
assert.match(syn.prompt,/previouslyIncluded/)
assert.ok(!syn.prompt.includes('Sample model'))
 for(const args of [{id:q1.id},input]){
  const off=await tool('research_prompt',{...args,includePlain:false})
  assert.doesNotMatch(off.prompt,/Plain result:|\[PLAIN /i)
 }
 assert.doesNotMatch(makePrompt(mri,first.items,mri.question,'ms','Multiple sclerosis',undefined,false),/\[PLAIN /)
assert.ok(syn.prompt.includes('Table 3')&&syn.prompt.includes('Table 2'))
for(const inputs of [[ans1.id],[ans1.id,ans1.id],[ans1.id,extra.id],[ans1.id,q1.id]])assert.ok((await invoke('research_prompt',{...input,inputs})).isError)
const report='[TITLE]\nShift patterns across samples\n[FINDING]\nThe two papers use different definitions and different samples [1] [2].\n[LIMITATION]\nThe sample size is small.\n[NEXT QUESTION]\nWhich definitions were preregistered?\n[DEPTH]\nQuick\n[REPORT]\nThe two tables use different denominators [1] [2].\nSearch log\nTest query for the two shift patterns. Retrieved both reports.\n[SOURCES]\n[1] https://example.org/study1\n[2] https://example.org/study2\n[END]'
assert.ok((await invoke('publish_research',{...input,reply:quick})).isError)
assert.ok((await invoke('publish_research',{...input,reply:report.replace('[2]','[3]')})).isError)
assert.ok((await invoke('publish_research',{...input,reply:report.replace('Search log','Summary')})).isError)
const withoutQuestion=report.replace(/\[NEXT QUESTION\][\s\S]*?\[REPORT\]/,'[REPORT]')
assert.equal(parseReply(withoutQuestion,null,true).question,'')
const aiReport=report.replace('[NEXT QUESTION]','[QUESTION]').replace('[REPORT]','[MODEL]\nOther model 2.0\n[EFFORT]\nHigh\n[REPORT]')
assert.ok(parseReply(aiReport.replace('Search log','Model: Regression analysis\nSearch log'),null).report.includes('Model: Regression analysis'))
const synthesis=await tool('publish_research',{...input,reply:aiReport})
assert.equal(synthesis.effortUsed,'High')
assert.equal(synthesis.next.questionSize,'S')
assert.equal(synthesis.kind,'Synthesis')
assert.equal(await recommended(),undefined)
assert.equal(synthesis.next.effort,'quick')
assert.equal((await tool('list_questions',{space:id,work:'synthesis'})).total,0)
const quickQueue=await tool('list_questions',{space:id,effort:'quick'})
assert.deepEqual(new Set(quickQueue.questions.map(q=>q.id)),new Set([q1.id,ans2.id,synthesis.id]))
const {entry:combined}=await tool('read_branch',{id:synthesis.id})
assert.deepEqual(combined.inputs,input.inputs)
assert.equal(combined.modelUsed,'Other model 2.0')
assert.equal(combined.effortUsed,'High')
assert.equal(combined.effort,'quick')
assert.equal(combined.size,'M')
assert.equal(combined.questionSize,'S')
assert.equal(combined.report,parseReply(report,null).report)
assert.match(combined.report,/Search log/)
const q2=await tool('publish_question',{id:ans1.id,question:'Are there other independent studies of the same shift patterns?',effort:'deep'})
const q3=await tool('publish_question',{id:q2.id,question:'Does the registry include the sample protocol?',effort:'quick'})
assert.equal(q3.parent,q2.id)
assert.equal((await tool('research_prompt',{id:q2.id})).mode,'Deep research')
const deep=await tool('publish_research',{id:q2.id,reply:report},agent2)
assert.equal(deep.kind,'Extends')
assert.ok(deep.published&&deep.next.id===deep.id)
assert.equal(deep.modelUsed,undefined)
const larger=await tool('research_prompt',{id:q1.id,inputs:[ans1.id,deep.id]})
assert.equal(larger.recommendation.size,'XL')
assert.match(larger.prompt,/Size XL\..*Extra high/)
assert.match(larger.prompt,/Use parallel agents/)
const saved=await tool('prepare_draft',{id:q2.id,reply:withoutQuestion.replace('The two papers','These relevant papers')})
assert.equal(saved.published,false)
const draftId=new URL(saved.review).searchParams.get('draft')
assert.equal(await getPrivateDraft(db,null,draftId),null)
assert.equal(await getPrivateDraft(db,agent2,draftId),null)
const own=await getPrivateDraft(db,agent,draftId)
assert.equal(own.entry,q2.id)
const state=(await snapshot(db,agent)).items
const dpost={action:'publish',draft:parseReply(own.reply,state.find(n=>n.id===q2.id)),id:q2.id,space:id,draftId}
await assert.rejects(()=>update(db,agent2,dpost))
const typed=await update(db,agent,dpost)
assert.ok(typed.id)
assert.equal((await tool('read_branch',{id:typed.id})).entry.question,'')
assert.equal(await getPrivateDraft(db,agent,draftId),null)
await assert.rejects(()=>update(db,agent,dpost))
const saved2=await tool('prepare_draft',{id:q2.id,reply:report})
const expiredId=new URL(saved2.review).searchParams.get('draft')
base.prepare('UPDATE drafts SET created=0 WHERE id=?').run(expiredId)
assert.equal(await getPrivateDraft(db,agent,expiredId),null)
const visible=(await snapshot(db,null)).items
assert.equal(visible.find(n=>n.id===typed.id).alias,'Contributor')
assert.equal(visible.find(n=>n.id===ans1.id).alias,'Research agent')
assert.ok(visible.find(n=>n.id===typed.id).assisted)
assert.equal(directAnswers(visible.find(n=>n.id===q1.id),visible).length,2)
assert.ok(questionQueue(visible).some(n=>n.id===q1.id))
const exported=Object.values(unzipSync(vault(visible.filter(n=>n.space===id),origin))).map(x=>strFromU8(x)).join('\n')
assert.match(exported,/Contributions used in this synthesis/)
assert.match(exported,/Search log/)
assert.match(exported,/via_mcp: true/)
assert.match(exported,/reported_model: "Other model 2.0"/)
assert.match(exported,/reported_effort: "High"/)
assert.match(exported,/task_size: M/)
assert.ok(!exported.includes(agent.uid))
const finalSynthesis=await tool('publish_research',{...input,reply:withoutQuestion.replace('The two papers','Both published studies')},agent2)
assert.equal(finalSynthesis.next,null)
assert.deepEqual((await tool('read_branch',{id:finalSynthesis.id})).entry.inputs,input.inputs)
await update(db,agent2,{action:'withdraw',id:ans2.id})
assert.equal(base.prepare('SELECT model_used || effort_used AS details FROM findings WHERE id=?').get(ans2.id).details,'')
console.log('PASS | Suggested versus reported settings, voluntary imports and clearing, MCP publication, export and withdrawal.')
assert.ok((await invoke('research_prompt',input)).isError)
assert.ok((await invoke('publish_research',{...input,reply:report})).isError)
assert.ok((await invoke('read_branch',{id:ans2.id})).isError)
assert.ok(!(await snapshot(db,null)).items.find(n=>n.id===ans2.id).body)
console.log('PASS | 6 MCP tools, authenticated multi-agent publication, no alias/attestation, independent answers, synthesis queue, follow-ups, private drafts, expiry, provenance, source validation and withdrawals.')
// Check ordering and paging through the real MCP dispatcher with isolated fixture rows.
base.exec('SAVEPOINT priorityQueue')
try{
 const append=base.prepare('INSERT INTO findings(id,parent,title,alias,author_id,kind,topic,body,limitation,question,sources,created,basis) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
 function fixtureRow(key,parent,kind,body,source,basis='Published research'){
  append.run(key,parent,'Queue example '+key,'Contributor','fixture',kind,'Methods',body,'Practice data only.',parent?'':'Queue example '+key,JSON.stringify(source?[{url:source,label:source}]:[]),1000+key.length,basis)
 }
 for(let i=0;i<30;i++){
  const key='candidate-'+i,body='The estimate increased by 10% in the first cohort.'
  const link='https://example.org/study?record=1'
  fixtureRow(key,null,'Question','')
  fixtureRow(key+'-a',key,'Supports',body,link)
  if(i===0)fixtureRow(key+'-b',key,'Challenges','The table gives a decrease of 10% for this comparison.',link)
  else if(i===1)fixtureRow(key+'-b',key,'Replicates',body,'https://example.org/study?record=2','Independent dataset')
  else if(i===2)fixtureRow(key+'-b',key,'Supports',body+' [2]',link+'&utm_source=somewhere#page=5')
  else if(i===3)fixtureRow(key+'-b',key,'Extends','Check whether sample size explains the estimate.',link,'Proposed test')
  else fixtureRow(key+'-b',key,'Extends','A second cohort was measured after six months.','https://example.org/study?record=2','Same dataset')
 }
 const options={space:'ms',search:'Queue example',work:'synthesis'}
 const start=await tool('list_questions',options)
 const end=await tool('list_questions',{...options,offset:25})
 assert.equal(start.total,29)
 assert.equal(start.recommendations.length,3)
 assert.ok(start.recommendations.every(r=>r.space==='ms'&&r.action==='synthesize'&&r.question.includes('Queue example')))
 assert.equal(end.recommendations,undefined)
 assert.equal(start.questions.length,25)
 assert.equal(end.questions.length,4)
 assert.deepEqual(start.questions.slice(0,2).map(x=>x.id),['candidate-0','candidate-1'])
 assert.equal(end.questions.at(-1).synthesisPriority,'low')
 assert.ok(start.questions[2].synthesisPriority==='medium')
 assert.equal(new Set([...start.questions,...end.questions].map(x=>x.id)).size,29)
 assert.equal((await tool('list_questions',{...options,work:'check'})).questions[0].id,'candidate-2')
 const branch=await tool('read_branch',{id:'candidate-2'})
 assert.equal(branch.entry.synthesisPriority,'none')
 assert.equal(branch.entry.suggestedInputs,undefined)
 const manual=await tool('research_prompt',{id:'candidate-2',inputs:['candidate-2-a','candidate-2-b']})
 assert.equal(manual.mode,'Synthesis')
 assert.equal(manual.synthesisPriority,undefined)
 const first=start.questions[0]
 const selected=await tool('research_prompt',{id:first.id,inputs:first.suggestedInputs})
 assert.equal(first.synthesisReason,selected.synthesisReason)
 assert.equal(first.synthesisPriority,(await tool('read_branch',{id:first.id})).entry.synthesisPriority)
 assert.ok(!JSON.stringify(start).includes('author_id'))
 console.log('PASS | Live MCP handler with 30 local questions, ranked before paging. Manual comparison remains available.')
}finally{base.exec('ROLLBACK TO priorityQueue; RELEASE priorityQueue')}
// Verify Google ID-token acceptance with an isolated, synthetic test fixture.
const realFetch=globalThis.fetch
try{
 const alg={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:2048,publicExponent:new Uint8Array([1,0,1])}
 const pair=await crypto.subtle.generateKey(alg,true,['sign','verify'])
 const publicKey=await crypto.subtle.exportKey('jwk',pair.publicKey)
 const client='1234-relaytest.apps.googleusercontent.com'
 const now=Math.floor(Date.now()/1000),identity={iss:'https://accounts.google.com',sub:'testid',email:'test@example.org',email_verified:true,aud:client,exp:now+3600,iat:now}
 globalThis.fetch=async url=>{
  assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs')
  return Response.json({keys:[{...publicKey,kid:'test',use:'sig',alg:'RS256'}]})
 }
 const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
 const sign=async obj=>{
  const data=encode({alg:'RS256',kid:'test'})+'.'+encode(obj)
  const sig=await crypto.subtle.sign(alg,pair.privateKey,new TextEncoder().encode(data))
  return data+'.'+Buffer.from(sig).toString('base64url')
 }
 const good=await sign(identity)
 assert.deepEqual(await googleIdentity(good,client),{uid:'google:testid',admin:false})
 const {webLogin,sessionIdentity}=await import('../lib/web-login')
 const session=await webLogin(new Request('https://example.org/api/email',{method:'POST',
  headers:{origin:'https://example.org','x-relay-client':'notebook','content-type':'application/json'},
  body:JSON.stringify({action:'google',token:good})}),db,{GOOGLE_CLIENT_ID:client},false)
 assert.equal(session.status,200)
 const authHeaders=new Headers({cookie:session.headers.getSetCookie()[0].split(';')[0]})
 assert.deepEqual(await sessionIdentity(db,authHeaders),{uid:'google:testid',admin:false})
 base.exec('UPDATE login_sessions SET expires=0')
 assert.equal(await sessionIdentity(db,authHeaders),null)
 assert.equal(await googleIdentity(good,''),null)
 for(const change of [{email_verified:false},{email:'test@sub.mailinator.com'},{aud:'other'},{iss:'other'},{exp:now-1},{nbf:now+30}])assert.equal(await googleIdentity(await sign({...identity,...change}),client),null)
 assert.equal(await googleIdentity(good.slice(0,-8)+'test',client),null)
}finally{globalThis.fetch=realFetch}
console.log('PASS | Local Google identity fixtures for valid, invalid and expired credentials, no moderator access.')
{

const {mergeFeed,readKey,spacePath}=await import('../lib/pages')
const {webSnapshot}=await import('../lib/repository')
const readFrom=query=>readKey(new URLSearchParams(query))
assert.equal(readFrom(''),'feed=1')
assert.equal(readFrom('view=graph&space=ms'),'space=ms')
assert.equal(readFrom('write=m-two-scans&draft=secret'),'branch=two-scans')
assert.equal(readFrom('view=saved'),'feed=1')
assert.equal(readFrom('view=mine'),'all')
assert.equal(readFrom('view=mine&space=ms'),'space=ms')
assert.equal(readFrom('q=private'),'all')
assert.equal(readFrom('space=ms'),'space=ms')
assert.equal(readFrom('view=graph'),'all')
assert.equal(readFrom('write=new'),'space=ms')
assert.equal(spacePath(''),'/')
assert.equal(spacePath('ms'),'/?space=ms')
assert.equal(spacePath('other','graph'),'/?view=graph&space=other')
assert.equal(spacePath('other','graph',false),'/?view=graph&space=other&layout=network')
assert.equal(spacePath('','how'),'/?view=how')
const branchPage=await webSnapshot(db,a,'branch=two-scans')
assert.equal(branchPage.readKey,'branch=two-scans')
assert.deepEqual(new Set(branchPage.items.map(x=>x.id)),new Set(chainFor(first.items.find(n=>n.id==='two-scans'),(await snapshot(db,a)).items).map(x=>x.id)))
const {chainIndex}=await import('../lib/model')
const {monitored}=await import('../lib/operations')
const original=await snapshot(db,a)
const index=chainIndex(original.items)
for(const n of original.items)assert.deepEqual(index.get(n.id),chainFor(n,original.items))
assert.ok(original.scope&&!original.scope.includes(a.uid))
assert.equal(original.scope,(await snapshot(db,a)).scope)
assert.notEqual(original.scope,(await snapshot(db,b)).scope)
assert.equal((await snapshot(db,null)).scope,undefined)
const add=base.prepare(`INSERT INTO findings(id,parent,title,alias,author_id,kind,topic,body,
 limitation,question,sources,created,report) VALUES(?,?,'Title','Contributor','fixture','Supports',
 'Other','body','','','[{"url":"https://example.org"}]',?,'Private test marker')`)
for(let i=0;i<60;i++)add.run('fixture-'+i,'two-scans',Date.now()+60000)
let page=await snapshot(db,a,{mode:'feed'})
assert.equal(page.feed.length,24)
assert.equal(page.items.length,24)
assert.ok(page.cursor)
assert.ok(!JSON.stringify(page).includes('Private test marker'))
assert.throws(()=>mergeFeed(page,{...page,scope:'other'}))
await assert.rejects(snapshot(db,a,{mode:'feed',cursor:'invalid'}))
const all=await snapshot(db,a)
while(page.cursor){
 const next=await snapshot(db,a,{mode:'feed',cursor:page.cursor})
 assert.ok(next.feed.every(id=>!page.feed.includes(id)))
 page=mergeFeed(page,next)
}
assert.deepEqual(new Set(page.items.map(n=>n.id)),new Set(all.items.filter(n=>all.spaces.some(s=>s.id===n.space)&&n.status==='published').map(n=>n.id)))
for(const n of page.items){
 if(n.status!=='published')continue
 const answers=directAnswers(n,all.items)
 assert.equal(n.card.answers,answers.length)
 assert.equal(n.card.links,new Set(answers.flatMap(a=>a.sources.map(s=>s.url))).size)
 assert.equal(n.card.chain,chainFor(n,all.items).filter(x=>x.status==='published').length)
}
const errors=[]
const logger=console.error
try{
 console.error=msg=>errors.push(msg)
 const handler=monitored('read',async()=>{throw Error('sensitive input')})
 assert.equal((await handler(new Request('https://example.org/?private=1'))).status,500)
 assert.equal(errors.length,1)
 assert.deepEqual(Object.keys(JSON.parse(errors[0])),['event','operation','status','ms'])
 assert.doesNotMatch(errors[0],/sensitive|private/)
}finally{console.error=logger}
console.log('PASS | Account scope, bounded feed, tied cursors, graph equivalence and sanitized diagnostics.')
}

{
 const {webLogin,sessionIdentity,emailEnabled}=await import('../lib/web-login')
 const {mailbox}=await import('../lib/mail-policy')
 for(const email of ['a@mailinator.com','x@Sub.YOPmail.com','a@10minutemail.com','a@temp-mail.org','a@bad..com','a@host.test:82','a@foo.org@bar.org','x@localhost','a@host.org\r\nbcc:bad'])assert.equal(mailbox(email),null,email)
 assert.equal(mailbox('user+group@Example.ORG'),'user+group@example.org')
 assert.equal(mailbox('a@mailinator.com.example.org'),'a@mailinator.com.example.org')
 const origin='https://research.example.org'
 const config={LOGIN_ORIGIN:origin,LOGIN_PEPPER:'z'.repeat(48),LOGIN_FROM:'test@example.org',EMAIL:{async send(message){
  sent.push(message)
  if(fail)throw Error('delivery unavailable')
 }}}
 assert(!emailEnabled({}))
 assert(emailEnabled(config))
 assert(!emailEnabled({...config,EMAIL:undefined}))
 assert(!emailEnabled({...config,LOGIN_PEPPER:''}))
 let sent=[],fail=false
 const post=(body,cookie='',site=origin,platform=false)=>webLogin(new Request(origin+'/api/email',{
  method:'POST',headers:{origin:site,'content-type':'application/json','x-relay-client':'notebook',cookie},body:JSON.stringify(body)
 }),db,config,platform)
 const ask=email=>post({action:'request',email})
 const cookies=r=>r.headers.getSetCookie()[0].split(';')[0]
 const read=cookie=>sessionIdentity(db,new Headers({cookie}))
 const latest=()=>({action:'confirm',token:sent.at(-1).text.split('#')[1].slice(0,64)})
 {
  assert.equal((await post({action:'request',email:'a@example.org'},'','https://other.example')).status,403)
  assert.equal((await post({action:'request',email:'a@example.org'},'',origin,true)).status,409)
  assert.equal((await ask('a@sub.mailinator.com')).status,400)
  assert.equal(sent.length,0)
  const requested=await ask('person@example.org')
  assert.equal(requested.status,200)
  assert.equal((await ask('PERSON@example.org')).status,429)
  assert.equal(sent.length,1)
  assert.equal(sent[0].to,'person@example.org')
  assert.equal(sent[0].from,config.LOGIN_FROM)
  assert(sent[0].text.includes(origin+'/api/email/confirm#'))
  const binding=cookies(requested),confirm=latest()
  assert.match(confirm.token,/^[0-9a-f]{64}$/)
  assert.equal((await post(confirm,'__Host-rf-browser='+'a'.repeat(64))).status,401)
  const stored=JSON.stringify(base.prepare('SELECT * FROM login_links').all())
  assert(!stored.includes(confirm.token)&&!stored.includes('person@example.org'))
  const signed=await post(confirm,binding)
  assert.equal(signed.status,200)
  assert.match(signed.headers.getSetCookie()[0],/Secure; HttpOnly; SameSite=Lax/)
  const session=cookies(signed)
  assert.equal((await post(confirm,binding)).status,401)
  const user=await read(session)
  assert.match(user.uid,/^email:[a-f0-9]{64}$/)
  assert.equal(user.admin,false)
  assert.equal((await post({action:'logout'},session)).status,200)
  assert.equal(await read(session),null)
  const expired=cookies(await ask('late@example.org'))
  base.exec('UPDATE login_links SET expires=0')
  assert.equal((await post(latest(),expired)).status,401)
  fail=true
  assert.equal((await ask('failure@example.org')).status,503)
  assert.equal(base.prepare('SELECT count(*) n FROM login_links').get().n,0)
  fail=false
  for(let n=0;n<5;n++){
   assert.equal((await ask('hourly@example.org')).status,200)
   base.exec('UPDATE login_requests SET created=created-61000')
  }
  const limited=await ask('hourly@example.org')
  assert.equal(limited.status,429)
  assert(Number(limited.headers.get('Retry-After'))>3200)
 }
 console.log('PASS | Cloudflare Email, disposable domain policy, email origin, cooldown, binding, single use, logout, expiry and delivery errors.')
}

{
 const owner={uid:'space-owner',admin:false}
 const create=draft=>update(db,owner,{action:'new-space',draft})
 const room=await create({title:'  Empty   notebook  '})
 const blank=await snapshot(db,owner,{mode:'space',space:room.id})
 assert.equal(blank.items.length,0)
 assert.deepEqual(blank.spaces,[{id:room.id,title:'Empty notebook',description:'',canArchive:true}])
 assert.equal(collections(blank.items,blank.spaces)[0].notes.length,0)
 assert.equal((await snapshot(db,null,{mode:'space',space:room.id})).spaces[0].canArchive,false)
 assert.ok(!JSON.stringify(blank).includes(owner.uid))
 await assert.rejects(create({title:'empty notebook'}),e=>e.status===409)
 for(const draft of [{title:''},{title:'Three',question:'short'},{title:'Invalid',description:'x'.repeat(321)},{title:'Spam',description:'https://example.org'}])
  await assert.rejects(create(draft),e=>e.status===400)
 const list=await tool('list_questions',{space:room.id})
 assert.equal(list.total,0)
 assert.deepEqual(list.recommendations,[])
 assert.ok(list.spaces.some(s=>s.id===room.id))
 const root=await tool('publish_question',{space:room.id,question:'What is the first open question?',effort:'deep'})
 assert.equal(root.parent,null)
 assert.ok((await tool('research_prompt',{id:root.id})).prompt.includes('Empty notebook'))
 const second=await create({title:'Research methods',description:'Open protocols',question:'   '})
 const posted=await update(db,owner,{...newPost,id:null,space:second.id,draft:{...fill,kind:'Analysis',topic:'Evidence'}})
 const contents=await snapshot(db,null,{mode:'space',space:second.id})
 assert.equal(contents.items.length,1)
 assert.equal(contents.items[0].id,posted.id)
 assert.equal(contents.items[0].parent,null)
 assert.equal(contents.spaces[0].description,'Open protocols')
 const third=await create({title:'First study',question:'What should we study first?',effort:'quick'})
 assert.equal((await snapshot(db,null,{mode:'space',space:third.id})).items[0].effort,'quick')
 await update(db,owner,{action:'withdraw',id:third.questionId})
 await update(db,b,{action:'ask',space:third.id,draft:q})
 await assert.rejects(update(db,b,{action:'archive-space',id:third.id}),e=>e.status===403)
 await update(db,owner,{action:'archive-space',id:third.id})
 await assert.rejects(update(db,b,{action:'ask',space:third.id,draft:q}),/archived/)
 await assert.rejects(create({title:'Fourth study'}),e=>e.status===409)
 await assert.rejects(update(db,admin,{action:'archive-space',id:'ms'}))
 const {webSnapshot}=await import('../lib/repository')
 const landing=await webSnapshot(db,null,'feed=1')
 const suggested=(await tool('list_questions',{})).recommendations
 assert.deepEqual(landing.recommendations,suggested.map(({url,...item})=>item))
 assert.equal(suggested.length,3)
 assert.ok(!suggested.some(r=>r.space===third.id))
 let combined=landing
 while(combined.cursor)combined=(await import('../lib/pages')).mergeFeed(combined,await webSnapshot(db,null,'feed=1',combined.cursor))
 assert.deepEqual(combined.recommendations,landing.recommendations)
 assert(combined.items.some(n=>n.id===posted.id&&n.card))
 assert(combined.items.some(n=>n.space==='ms'))
 assert(!combined.items.some(n=>n.space===third.id))
 for(const key of ['space='+second.id,'branch='+posted.id]){
  const scoped=await webSnapshot(db,null,key)
  assert(scoped.spaces.some(s=>s.id===room.id)&&scoped.spaces.some(s=>s.id==='ms'))
  assert(!scoped.spaces.some(s=>s.id===third.id))
  assert.deepEqual(scoped.items.map(n=>n.id),[posted.id])
 }
 const {network}=await import('../lib/graph')
 const visible=combined.items.filter(n=>n.status==='published')
 assert(network(visible,'').nodes.some(n=>n.id===posted.id))
 assert(!network(visible,'ms').nodes.some(n=>n.id===posted.id))
 console.log('PASS | Global paginated discovery, space selector on detail pages, scoped content and graph.')
 console.log('PASS | Empty spaces, optional fields, first web finding, MCP question, withdrawals, archive permissions and daily limit.')
}
{
 const old=new DatabaseSync(':memory:')
 const migrations=readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort()
 const apply=f=>old.exec(readFileSync('drizzle/'+f,'utf8').replaceAll('--> statement-breakpoint',''))
 migrations.filter(f=>f<'0008').forEach(apply)
 const seed=old.prepare(`INSERT INTO findings(id,space,parent,author_id,alias,topic,kind,title,body,limitation,question,sources,created,status)
 VALUES(?,?,?,'fixture','Contributor',?,?,'Title','','','Example question?','[]',1,?)`)
 seed.run('old','old',null,'Legacy','Open question','published')
 seed.run('reply','old','old','Other','Supports','published')
 seed.run('closed','closed',null,'Retired','Open question','withdrawn')
 apply('0008_spaces.sql')
 assert.equal(old.prepare("SELECT title FROM spaces WHERE id='old'").get().title,'Legacy')
 assert.equal(old.prepare("SELECT parent FROM findings WHERE id='reply'").get().parent,'old')
 assert.equal(old.prepare("SELECT archived FROM spaces WHERE id='closed'").get().archived,1)
 assert.equal(old.prepare("SELECT count(*) n FROM spaces").get().n,3)
 old.close()
 console.log('PASS | Legacy migration preserves IDs, parent links, default space and previous archive state.')
}

{
 const row=(id,created,parent=null,kind='Question',inputs=[])=>({id,space:'ms',question:kind==='Question'?id:'',parent,kind,inputs,created,status:'published'})
 const notes=[row('old',1),row('a',2,'old','Supports'),row('b',3,'old','Challenges'),
  row('s',4,'old','Synthesis',['a','b']),row('other',5),row('verify',6),row('c',7,'verify','Supports'),
  row('more',8),row('branch',9,'old'),{...row('hidden',11),status:'withdrawn'},
  {...row('cross',12,'other','Supports'),space:'different'}]
 assert.deepEqual(recommend(notes).map(r=>r.id),['branch','verify','more'])
 assert.deepEqual(recommend(notes,new Set(['old'])),[])
 assert.equal(recommend(notes,new Set(['other']))[0].action,'research')
 notes.push(row('new',13,'old','Supports'))
 const picks=recommend(notes)
 assert.deepEqual(picks.map(r=>r.action),['synthesize','research','verify'])
 assert.equal(picks[0].suggestedInputs[0],'new')
 assert.equal(picks[0].findings,3)
 notes.push(row('s2',14,'old','Synthesis',['a','new']))
 assert.ok(!recommend(notes).some(r=>r.id==='old'))
 notes.at(-1).status='withdrawn'
 assert.equal(recommend(notes)[0].id,'old')
 console.log('PASS | Research, verify and synthesize across branches, coverage, new findings and withdrawals.')
}

// Synthetic tool declarations only. No external model calls.
{
 const owner={uid:'tool-fixture',admin:false}
 const requiredTools=['CellGemma']
 const room=await update(db,owner,{action:'new-space',draft:{title:'Tool disclosure fixture',question:'Which entries need a review?',requiredTools}})
 const space=room.id
 const opening=(await snapshot(db,owner,{mode:'space',space})).items[0]
 assert.deepEqual(opening.requiredTools,requiredTools)
 const args={space,effort:'quick',question:'Which records are described in the first table?',requiredTools}
 assert.ok((await invoke('publish_question',{...args,requiredTools:['unsupported']},owner)).isError)
 const posted=await tool('publish_question',args,owner)
 assert.deepEqual(posted.requiredTools,requiredTools)
 const list=await tool('list_questions',{space},owner)
 assert.equal(list.total,2)
 for(const n of [...list.questions,...list.recommendations])assert.deepEqual(n.requiredTools,requiredTools)
 const {webSnapshot}=await import('../lib/repository')
 let home=await webSnapshot(db,null,'feed=1')
 while(home.cursor&&!home.items.some(n=>n.id===posted.id))home=await webSnapshot(db,null,'feed=1',home.cursor)
 assert.deepEqual(home.items.find(n=>n.id===posted.id).requiredTools,requiredTools)
 const simple={plainAim:'How did shifts differ?',plainMethod:'We compared two tables.',plainConfidence:'Both relied on self-reports.',plainResult:'The groups used different definitions.',plainWhy:'The results may be hard to compare.',plainLimits:'The size of the difference is unknown.'}
 const short='Plain aim: '+simple.plainAim+'\nPlain method: '+simple.plainMethod+'\nPlain confidence: '+simple.plainConfidence+'\nPlain result: '+simple.plainResult+'\nPlain why: '+simple.plainWhy+'\nPlain limits: '+simple.plainLimits+'\n'
 const long='[PLAIN AIM]\n'+simple.plainAim+'\n[PLAIN METHOD]\n'+simple.plainMethod+'\n[PLAIN CONFIDENCE]\n'+simple.plainConfidence+'\n[PLAIN RESULT]\n'+simple.plainResult+'\n[PLAIN WHY]\n'+simple.plainWhy+'\n[PLAIN LIMITS]\n'+simple.plainLimits+'\n'
 assert.match(prompt,/\[PLAIN LIMITS\]/)
 assert.match(brief.prompt,/Plain result:/)
 assert.match(syn.prompt,/\[PLAIN WHY\]/)
 assert.match(brief.prompt,/Plain method:/)
 assert.match(prompt,/\[PLAIN CONFIDENCE\]/)
 const parsed=parseReply(report.replace('[REPORT]',long+'[REPORT]'),null,true)
 for(const key in simple)assert.equal(parsed[key],simple[key])
 assert.equal(normalize({...parsed,plainWhy:''},false).plainWhy,'')
 for(const bad of [{plainLimits:'x'.repeat(501)},{plainResult:'See https://example.org/study'},{plainWhy:'See [3]'}]){
  assert.throws(()=>normalize({...parsed,...bad},false),/Plain English|links/)
 }
 const getBrief=async(id,inputs)=>tool('research_prompt',{id,inputs},owner)
 for(const id of [posted.id,opening.id]){
  const brief=await getBrief(id)
  checkAccessRules(brief.prompt)
  assert.deepEqual(brief.requiredTools,requiredTools)
  assert.match(brief.prompt,/https:\/\/huggingface.co\/google\/cellgemma-e4b/)
  assert.match(brief.prompt,/Never simulate a run/)
  assert.ok(brief.prompt.includes(id===posted.id?'Tools used:':'[TOOLS USED]'))
 }
 const publish=reply=>({id:posted.id,reply})
 for(const claim of ['Model: CellGemma','Tools used: none','Tools used: CellGemma unavailable']){
  const denied=await invoke('publish_research',publish(quick.replace('Sources:',claim+'\nSources:')),owner)
  assert.ok(denied.isError)
  assert.match(denied.content[0].text,/CellGemma is required/)
 }
 const web={action:'publish',space,id:posted.id,draft:{...parseReply(quick,null),kind:'Quick answer'}}
 await assert.rejects(update(db,owner,web),/CellGemma is required/)
 const answer=await tool('publish_research',publish(quick.replace('Sources:',short+'Tools used: CellGemma\nSources:')),owner)
 const entry=(await tool('read_branch',{id:answer.id},owner)).entry
 const saved=(await snapshot(db,null)).items.find(n=>n.id===answer.id)
 for(const key in simple){
  assert.equal(entry[key],simple[key])
  assert.equal(saved[key],simple[key])
 }
 assert.deepEqual(entry.toolsUsed,requiredTools)
 assert.deepEqual(entry.requiredTools,[])
 const second=await update(db,owner,{...web,draft:{...web.draft,...simple,body:'Separate fixture finding.',toolsUsed:requiredTools,question:'Which records should be checked next?',requiredTools}})
 const branch=await webSnapshot(db,null,'branch='+second.id)
 assert.equal(branch.items.find(n=>n.id===second.id).plainWhy,simple.plainWhy)
 let feed=await webSnapshot(db,null,'feed=1')
 while(feed.cursor&&!feed.items.some(n=>n.id===second.id))feed=await webSnapshot(db,null,'feed=1',feed.cursor)
 assert.equal(feed.items.find(n=>n.id===second.id).plainLimits,simple.plainLimits)
 assert.deepEqual((await getBrief(second.id)).requiredTools,requiredTools)
 const inputs=[answer.id,second.id]
 assert.match((await getBrief(posted.id,inputs)).prompt,/CellGemma required/)
 assert.ok((await invoke('publish_research',{...publish(report),inputs},owner)).isError)
 const disclosed=report.replace('[REPORT]',long+'[TOOLS USED]\nCellGemma\n[REPORT]')
 const combined=await tool('publish_research',{...publish(disclosed),inputs},owner)
 assert.equal((await tool('read_branch',{id:combined.id},owner)).entry.plainResult,simple.plainResult)
 assert.deepEqual(combined.toolsUsed,requiredTools)
 assert.deepEqual((await getBrief(combined.id)).requiredTools,[])
 const plain=await tool('publish_question',{space,effort:'quick',question:'What is in the second table?'},owner)
 assert.ok(!(await getBrief(plain.id)).prompt.includes('CellGemma required'))
 await update(db,owner,{action:'withdraw',id:answer.id})
 assert.equal(base.prepare("SELECT plain_method||plain_confidence||plain_aim||plain_result||plain_why||plain_limits AS summary FROM findings WHERE id=?").get(answer.id).summary,'')
 console.log('PASS | Plain English prompt formats, validation, MCP publish, reads, synthesis and withdrawal.')
 assert.equal(base.prepare('SELECT tools_used FROM findings WHERE id=?').get(answer.id).tools_used,'[]')
 console.log('PASS | Optional CellGemma requirements, web and MCP disclosures, prompts, synthesis and withdrawal.')
}

// Run the confirmation page with a synthetic email token, without sending mail.
{
 const source=(await emailConfirmPage().text()).match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]
 const hash='#login:/oauth/authorize?state=synthetic%2Fvalue'
 for(const pending of [null,{hash,expires:Date.now()+60000},{hash,expires:0}]){
  let destination,notified=false
  const button={}
  const context={
   location:{hash:'#synthetic',pathname:'/api/email/confirm',replace:path=>destination=path},
   history:{replaceState(){}},document:{querySelector:()=>button},
   sessionStorage:{getItem:()=>JSON.stringify(pending),removeItem(){}},
   window:{BroadcastChannel:true},BroadcastChannel:class{postMessage(){notified=true} close(){}},
   fetch:async()=>({ok:true})
  }
  runInNewContext(source,context)
  assert.equal(destination,undefined)
  await button.onclick()
  assert.equal(destination,pending?.expires?'/'+hash:'/')
  assert.equal(notified,!pending?.expires)
 }
 console.log('PASS | Email confirmation resumes current MCP tab or signals the original tab.')
}
