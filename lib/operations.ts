// Fixed event names only. Never log request bodies, URLs, credentials or identities.
type Operation = 'home' | 'read' | 'write' | 'mcp' | 'vault' | 'login'
export function observe(operation: Operation, start: number, status: number) {
  const ms = Date.now() - start
  if (status < 500 && ms < 1500) return
  const log = status >= 500 ? console.error : console.warn
  log(JSON.stringify({event: 'researchfold.request', operation, status, ms}))
}
export function monitored(operation: Operation, handler: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    const start = Date.now()
    try {
      const result = await handler(req)
      observe(operation, start, result.status)
      return result
    } catch {
      observe(operation, start, 500)
      return new Response('Temporarily unavailable', {status: 500, headers: {'Cache-Control':'no-store'}})
    }
  }
}
