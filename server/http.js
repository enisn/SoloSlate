import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { read, check, limit, digest } from './files.js'
import { liveUpdates } from './live.js'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
async function payload(req) {
  check(
    req.headers['content-type'] === 'application/json' && req.headers['x-soloslate'] === '1',
    'Expected a local client',
    403,
  )
  let n = 0
  const chunks = []
  for await (const chunk of req) {
    n += chunk.length
    check(n <= limit * 2, 'Request too large', 413)
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks))
  } catch {
    check(false, 'Invalid JSON')
  }
}
export async function serve(project, port = 0) {
  let state = { ...project.snapshot(), sync: 'watch' },
    sequence = 0
  let fingerprint = digest(JSON.stringify(state))
  const clients = new Set()
  function refresh(sync = state.sync) {
    const next = { ...project.snapshot(), sync }
    const hash = digest(JSON.stringify(next))
    state = next
    if (fingerprint === hash) return
    fingerprint = hash
    sequence++
    for (const res of clients) res.write('data: ' + sequence + '\n\n')
  }
  const stopWatching = liveUpdates(project.root, () => state, refresh)
  const server = http.createServer(async (req, res) => {
    const json = (value, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(value))
    }
    try {
      const host = '127.0.0.1:' + server.address().port
      check(req.headers.host === host, 'Use the printed loopback address', 403)
      if (req.headers.origin) check(req.headers.origin === 'http://' + host, 'Unexpected origin', 403)
      check(
        !req.headers['sec-fetch-site'] ||
          ['none', 'same-origin'].includes(req.headers['sec-fetch-site']) ||
          req.headers['sec-fetch-mode'] === 'navigate',
        'Cross-site request',
        403,
      )
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      )
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Referrer-Policy', 'no-referrer')
      const url = new URL(req.url, 'http://' + host),
        route = url.pathname
      if (req.method === 'POST') {
        const { data, key, rev } = await payload(req)
        if (route === '/api/export-preview') {
          const { previewSnapshot } = await import('./snapshot.js')
          return json(previewSnapshot(project, data?.type, key, data?.format, data?.options))
        }
        if (route === '/api/export') {
          const { exportSnapshot } = await import('./snapshot.js')
          const { filename, contentType, bytes } = await exportSnapshot(
            project,
            data?.type,
            key,
            data?.format,
            data?.options,
            data?.revision,
          )
          res.writeHead(200, {
            'Content-Type': contentType,
            'Content-Disposition': 'attachment; filename="' + filename + '"',
            'Content-Length': bytes.length,
          })
          return res.end(bytes)
        }
        let result
        if (route === '/api/boards') result = project.board(data, key, rev)
        else if (route === '/api/document') result = project.updateDocument(data, key, rev)
        else if (route === '/api/canvases') result = project.canvas(data, key, rev)
        else if (route === '/api/notes') result = project.note(data, key, rev)
        else if (route === '/api/init') result = project.init()
        else if (route === '/api/skill') result = project.installSkill()
        else check(false, 'Unknown action', 404)
        refresh()
        return json(result)
      }
      check(req.method === 'GET', 'Method not supported', 405)
      if (route === '/api/state') return json(state)
      if (route === '/api/document') {
        const file = url.searchParams.get('path')
        check(
          state.docs.some((d) => d.path === file),
          'Document missing or excluded',
          404,
        )
        const text = read(project.root, file)
        check(text !== null, 'Document moved', 404)
        return json({ text })
      }
      if (route === '/api/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', Connection: 'keep-alive' })
        res.write('data: ' + sequence + '\n\n')
        clients.add(res)
        res.on('close', () => clients.delete(res))
        return
      }
      check(route === '/' || /^\/assets\/[\w.-]+$/.test(route), 'Not found', 404)
      const file = path.join(dist, route === '/' ? 'index.html' : route)
      const types = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.woff2': 'font/woff2',
        '.svg': 'image/svg+xml',
      }
      check(fs.existsSync(file) && types[path.extname(file)], 'Asset missing. Run npm run build.', 404)
      res.setHeader('Content-Type', types[path.extname(file)])
      res.end(fs.readFileSync(file))
    } catch (error) {
      json(
        {
          error: error.status
            ? error.message
            : error.code
              ? 'Disk operation failed (' + error.code + ')'
              : 'Request failed',
        },
        error.status || 500,
      )
    }
  })
  async function close() {
    for (const client of clients) client.end()
    await stopWatching()
    server.close()
  }
  try {
    await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve))
  } catch (error) {
    await close()
    throw error
  }
  return { url: 'http://127.0.0.1:' + server.address().port, close }
}
