import {build} from 'esbuild'
import assert from 'node:assert/strict'
const output='.sites-runtime/routes.mjs'
await build({
 stdin:{contents:"export {POST as write} from './app/api/relay/route'; export {POST as mcp} from './app/mcp/route'",resolveDir:process.cwd()},
 bundle:true,platform:'node',format:'esm',outfile:output,
 plugins:[{name:'mock-runtime',setup(b){
  b.onResolve({filter:/^(cloudflare:workers|next\/headers)$/},args=>({path:args.path,namespace:'mock'}))
  b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const env={DB:{}};export const headers=()=>new Headers()'}))
 }}]
})
const {write,mcp}=await import('../'+output)
const headers={'content-type':'application/json','x-relay-client':'notebook',
 'oai-authenticated-user-id':'test','oai-authenticated-user-email':'test@example.org'}
const request=body=>new Request('https://example.org/',{method:'POST',headers,body:JSON.stringify(body)})
assert.equal((await write(request({}))).status,401)
for(const name of ['list_questions','read_branch','research_prompt','prepare_draft','publish_research','publish_question']){
 const response=await mcp(request({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:{}}}))
 assert.equal(response.status,401)
}
console.log('PASS | Standalone routes ignore untrusted Sites identity headers for web writes and MCP calls.')
