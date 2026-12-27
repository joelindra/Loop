import { proxy } from './provider.mjs'
import { inventory } from './inventory.mjs'
import { createServer } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const local = (port) => ['http://localhost:' + port, 'http://127.0.0.1:' + port]
const send = (res, status, data) => {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(data))
}
export function modelRoute(req, res, port = 5178) {
  if (!req.url.startsWith('/api/v1')) return false
  const origin = req.headers.origin
  if (
    !local(port).includes('http://' + req.headers.host) ||
    !local(port).includes(origin)
  ) {
    send(res, 403, {})
    return true
  }
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS')
  if (req.method === 'OPTIONS') {
    send(res, 200, {})
    return true
  }
  if (
    req.method !== 'POST' ||
    req.url !== '/api/v1/chat/completions' ||
    !req.headers['content-type']?.startsWith('application/json')
  ) {
    send(res, 403, { error: 'Use the local chat interface.' })
    return true
  }
  void proxy(req, res)
  return true
}
export function listenCommunity({ id, port }, root) {
  const execute = inventory(id)
  const base = path.join(root, 'sites', id)
  return createServer(async (req, res) => {
    try {
      if (modelRoute(req, res, port)) return
      if (!local(port).includes('http://' + req.headers.host))
        return send(res, 403, {})
      const pathname = new URL(req.url, 'http://localhost').pathname
      const origin = req.headers.origin
      if (pathname.startsWith('/inventory/')) {
        const op = pathname.slice(11)
        const allowed = ['request', 'status', 'cancel'].includes(op)
          ? local(5178)
          : local(port)
        if (!allowed.includes(origin))
          return send(res, 403, { error: 'Access denied' })
        res.setHeader('Access-Control-Allow-Origin', origin)
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
        res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS')
        if (req.method === 'OPTIONS') return send(res, 200, {})
        if (
          req.method !== 'POST' ||
          !req.headers['content-type']?.startsWith('application/json')
        )
          return send(res, 405, {})
        let body = ''
        req.setEncoding('utf8')
        for await (const part of req) {
          body += part
          if (body.length > 4096) return send(res, 413, {})
        }
        try {
          return send(res, 200, execute(op, JSON.parse(body)))
        } catch (e) {
          return send(res, 409, { error: e.message })
        }
      }
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Cache-Control', 'no-store')
      if (pathname === '/offers.json') return send(res, 200, execute('list'))
      const target = pathname === '/' ? 'index.html' : pathname.slice(1)
      const file = path.resolve(
        target.startsWith('runtime/') ? root : base,
        target,
      )
      if (
        (!file.startsWith(base + path.sep) &&
          !file.startsWith(path.join(root, 'runtime') + path.sep)) ||
        !fs.statSync(file, { throwIfNoEntry: false })?.isFile()
      )
        return send(res, 404, {})
      res.setHeader(
        'Content-Type',
        {
          html: 'text/html; charset=utf-8',
          js: 'text/javascript',
          mjs: 'text/javascript',
          json: 'application/json',
        }[path.extname(file).slice(1)] || 'text/plain',
      )
      fs.createReadStream(file)
        .on('error', () => res.destroy())
        .pipe(res)
    } catch {
      send(res, 400, { error: 'Invalid request' })
    }
  }).listen(port, '127.0.0.1')
}
