import {mcpLimits} from '../lib/mcp-limits.mjs'

// A single conditional write reserves all three windows or none. Use the
// database clock so requests from different Workers share the same boundaries.
export async function reserveCall(db,account,operation){
 const limit=mcpLimits[operation]
 const result=await db.prepare(`INSERT INTO mcp_usage
  (account,operation,second,second_count,hour_count,day_count)
  VALUES(?,?,unixepoch(),1,1,1)
  ON CONFLICT(account,operation) DO UPDATE SET
   second=excluded.second,
   second_count=CASE WHEN second=excluded.second THEN second_count+1 ELSE 1 END,
   hour_count=CASE WHEN second/3600=excluded.second/3600 THEN hour_count+1 ELSE 1 END,
   day_count=CASE WHEN second/86400=excluded.second/86400 THEN day_count+1 ELSE 1 END
  WHERE (second!=excluded.second OR second_count<?)
    AND (second/3600!=excluded.second/3600 OR hour_count<?)
    AND (second/86400!=excluded.second/86400 OR day_count<?)`)
  .bind(account,operation,limit.second,limit.hour,limit.day).run()
 if(result.meta.changes===1)return null
 const row=await db.prepare('SELECT *,unixepoch() AS now FROM mcp_usage WHERE account=? AND operation=?')
  .bind(account,operation).first()
 for(const [window,seconds] of [['day',86400],['hour',3600],['second',1]]){
  const until=(Math.floor(row.second/seconds)+1)*seconds
  if(row[window+'_count']>=limit[window]&&until>row.now)return {window,retryAfter:until-row.now}
 }
 // A window expired between the rejected write and the diagnostic read.
 return {window:'second',retryAfter:1}
}
