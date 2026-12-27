// Fixed destination prevents protocol-relative paths from changing the host.
export default {
  fetch(request) {
    const url = new URL(request.url)
    if (url.hostname !== 'www.researchfold.com') return new Response(null, {status: 404})
    if (!['GET','HEAD'].includes(request.method)) return new Response(null, {status: 405, headers:{Allow:'GET, HEAD'}})
    url.protocol = 'https:'
    url.host = 'researchfold.com'
    url.port = ''
    return Response.redirect(url.href, 301)
  }
}
