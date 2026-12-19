import type { IncomingMessage, ServerResponse } from 'node:http'

export function handleRequest(req: IncomingMessage, res: ServerResponse) {
  if (req.url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end('OK')
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' })
    res.end('Not Found')
  }
}
