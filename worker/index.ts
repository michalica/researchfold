import {consent} from '../mcp/consent.mjs'
import handler from 'vinext/server/fetch-handler'

export default {
  async fetch(request:Request,env:Cloudflare.Env,ctx:ExecutionContext){
    if(['/oauth/authorize','/connections'].includes(new URL(request.url).pathname)){
      return env.DB ? consent(request,env.DB) : new Response(null,{status:503})
    }
    const response=await handler.fetch(request,env,ctx)
    if(new URL(request.url).pathname!=='/'||!response.headers.get('content-type')?.includes('text/html'))return response
    const page=new Response(response.body,response)
    page.headers.set('Cross-Origin-Opener-Policy','same-origin-allow-popups')
    return page
  }
}
