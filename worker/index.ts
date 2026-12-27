import handler from 'vinext/server/fetch-handler'

export default {
  async fetch(request:Request,env:Cloudflare.Env,ctx:ExecutionContext){
    const response=await handler.fetch(request,env,ctx)
    if(new URL(request.url).pathname!=='/'||!response.headers.get('content-type')?.includes('text/html'))return response
    const page=new Response(response.body,response)
    page.headers.set('Cross-Origin-Opener-Policy','same-origin-allow-popups')
    return page
  }
}
