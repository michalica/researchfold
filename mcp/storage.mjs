// Request-local adapter for the string/JSON KV operations used by the provider.
// Never reuse the version map across requests. A stale grant cannot be restored
// after another request consumes an authorization code or revokes the grant.
export function storage(db){
 const versions=new Map()
 const now=()=>Math.floor(Date.now()/1000)
 const query=(sql,...args)=>db.prepare(sql).bind(...args)
 return {
  async get(key,options){
   const row=await query('SELECT value,version FROM mcp_oauth WHERE key=? AND expires>?',key,now()).first()
   if(!row)return null
   // Reject orphaned tokens even if cleanup raced a refresh.
   if(key.startsWith('token:')){
    const [,user,grant]=key.split(':')
    if(!await query('SELECT 1 FROM mcp_oauth WHERE key=? AND expires>?','grant:'+user+':'+grant,now()).first())return null
   }
   versions.set(key,row.version)
   return (options?.type??options)==='json'?JSON.parse(row.value):row.value
  },
  async put(key,value,options={}){
   if(typeof value!=='string')throw Error('Unexpected OAuth record')
   const expires=options.expiration??(now()+(options.expirationTtl??30*86400))
   const version=crypto.randomUUID()
   const metadata=JSON.stringify(options.metadata??null)
   const result=versions.has(key)?
    await query('UPDATE mcp_oauth SET value=?,metadata=?,expires=?,version=? WHERE key=? AND version=? AND expires>?',
     value,metadata,expires,version,key,versions.get(key),now()).run():
    await query('INSERT INTO mcp_oauth(key,value,metadata,expires,version) VALUES(?,?,?,?,?)',
     key,value,metadata,expires,version).run()
   if(!result.meta.changes)throw Error('OAuth record changed')
   versions.set(key,version)
   await query('DELETE FROM mcp_oauth WHERE key IN (SELECT key FROM mcp_oauth WHERE expires<=? LIMIT 32)',now()).run()
  },
  async delete(key){
   const version=versions.get(key)
   const result=version?await query('DELETE FROM mcp_oauth WHERE key=? AND version=?',key,version).run():
    await query('DELETE FROM mcp_oauth WHERE key=?',key).run()
   if(!result.meta.changes&&key.startsWith('transaction:'))throw Error('Expired authorization')
   versions.delete(key)
  },
  async list({prefix='',cursor='',limit=1000}={}){
   const count=Math.max(1,Math.min(1000,limit))
   const rows=(await query(`SELECT key,expires,metadata FROM mcp_oauth
    WHERE key>? AND substr(key,1,length(?))=? AND expires>? ORDER BY key LIMIT ?`,
    cursor||'',prefix,prefix,now(),count+1).all()).results
   const keys=rows.slice(0,count).map(row=>({name:row.key,expiration:row.expires,metadata:JSON.parse(row.metadata??'null')}))
   return {keys,list_complete:rows.length<=count,cursor:rows.length>count?keys.at(-1).name:''}
  }
 }
}
