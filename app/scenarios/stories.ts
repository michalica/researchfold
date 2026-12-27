// Each story is a fresh, deep-linkable starting point. Only this metadata goes into the outer navigation.
type Story = {
  id:string
  name:string
  hint:string
  route:string
  stage?:number
  group:string
}
const base='?finding=scan'
const write=base+'&write=scan'
const combine=write+'&mode=synthesis'
const section=(group:string, rows:[string,string,string,string,number?][]):Story[]=>
  rows.map(([id,name,hint,route,stage])=>({id,name,hint,route,stage,group}))

export const stories:Story[]=[
 ...section('Research cycle',[
  ['open-question','Open question','Start with Help answer. Load a sample report or write your own.',base,0],
  ['first-answer','First answer','One contributor has replied. Add another answer to check their work.',base,1],
  ['multiple-answers','Multiple answers','Two answers cite the same source but disagree. Open Data to see why this gets high priority.',base,3],
  ['synthesize','Choose inputs','Select two or more contributions, then load a sample synthesis and publish it.',combine,3],
  ['synthesis','Published synthesis','Follow the links back to the three contributions. The original answers are still available.','?finding=summary',4],
  ['new-evidence','New evidence','A new proposal arrives after synthesis. It ranks below a new result. Open Data to check the suggested inputs.',base,5],
  ['graph','Research graph','Select a shared source to see which entries cite it. Try the local view around a synthesis.','?view=graph'],
  ['tree','Research tree','Start from a linked question. Trace its ancestry, then go to the origin and use Fit tree to see all branches.','?view=graph&layout=tree&focus=quick-one'],
  ['branches','Related questions','Explore a quick check and a deeper investigation growing from one synthesis.','?finding=summary'],
 ]),
 ...section('Questions & reports',[
  ['independent','Independent evidence','Two sample datasets report the same outcome. Open Data to see why an independent check still matters.','?finding=timing',0],
  ['repeat','Repeat after synthesis','A new answer repeats an earlier finding. The queue stays clear and you can still synthesize manually.',base,4],
  ['ask','Ask a question','Choose a quick check or deep research. Try posting both.','?view=questions&mode=ask&write=new'],
  ['quick','Quick check','Try a short source check. Previous answers stay out of an independent quick prompt.','?finding=baseline&write=baseline'],
  ['quick-answers','Repeated answers','Two checks of the same passage. Researchfold suggests an independent check and keeps manual synthesis available.','?finding=baseline'],
  ['deep','Deep research','View the suggested setup. Load a sample report to edit or clear its model and effort before publishing.',write,1],
  ['report','Full report','Expand the report, read the caveat and follow the source back to the protocol.','?finding=exception'],
  ['manual','Write manually','Enter an answer yourself or use a sample as a starting point.','?finding=baseline&write=m-baseline'],
  ['finding','Original finding','Ask your own research question and turn the reply into a new root finding.','?write=new'],
  ['follow-up','Ask a question','Branch from an answer. Choose either depth without changing the original thread.','?finding=exception&mode=ask&write=exception'],
 ]),
 ...section('Agents & access',[
  ['agent','Agent via MCP','See the direct agent byline, then follow its link back to the original question.','?finding=trial'],
  ['draft','Private agent draft','Review a private draft. It joins the chain only when you publish it.',write+'&draft=private',1],
  ['guest','Signed out','Read the answers, then choose Sign in to contribute. Try adding an answer or comparing the evidence with a practice account.',base,3],
  ['reports','Moderator reports','Dismiss a report or open the flagged answer and remove it as a moderator.','?view=moderation'],
  ['withdraw','Author withdrawal','Withdraw this answer. Its place in the chain and the linked question survive.','?finding=exception'],
 ]),
 ...section('Browse & organize',[
  ['questions','Question queue','Filter by depth. Unanswered questions come before questions with replies.','?view=questions'],
  ['chains','Research chains','Open the full chain to move between findings, questions and syntheses.','?view=chains'],
  ['bookmarks','Saved findings','Remove the example bookmarks and save a different finding.','?view=saved'],
  ['spaces','Research spaces','Switch between topics. Each has its own questions and answers.','?view=spaces'],
  ['new-space','Create a space','Name a space, then add a question or finding whenever you are ready.','?view=new-space'],
 ]),
 ...section('Limits & recovery',[
  ['missing-source','Missing source','Try publishing the incomplete draft. Repair it with the sample source.',write,1],
  ['unverified','Unverified reply','Try the unverified response. Researchfold keeps it out of the editor until a source can be checked.',write,1],
  ['limit','Selection limit','13 answers include several repeats. The suggested selection skips repeats. Try selecting up to 12.',combine,3],
  ['withdrawn','Unavailable input','One contribution used in this synthesis was withdrawn. Its text stays hidden.','?finding=summary'],
  ['expired','Expired draft','A draft link has expired. Start a fresh response from the question.',write+'&draft=expired',1],
  ['archived','Archived space','This space was archived. Related posts are readable and new posts are blocked.','?finding=archived-reply'],
  ['empty','No results','Clear the search or change the filter to return to the full feed.','?view=questions&q=zzzz'],
  ['offline','Loading failure','Use Try again to restore the simulated notebook.','?view=questions'],
  ['unavailable','Missing finding','Open an unavailable link and recover through Explore findings.','?finding=missing'],
 ]),
]
export const defaultStory='multiple-answers'
export const findStory=(id?:string)=>stories.find(x=>x.id===id)??stories.find(x=>x.id===defaultStory)!
export type {Story}
