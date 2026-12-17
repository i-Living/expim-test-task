import { join } from 'node:path'
import { importFixtures } from '../connectors/normalize'
import { openDb } from '../db/client'
import { migrate } from '../db/migrate'
import { createApp } from './routes'

const dbPath = process.env.EXPIM_DB ?? join(import.meta.dir, '../../data/expim.db')
const db = openDb(dbPath)
migrate(db)
const rawPayloadCount = (db.query('SELECT COUNT(*) AS count FROM raw_payloads').get() as { count: number }).count
if (rawPayloadCount === 0) importFixtures(db)

const app = createApp(db)
const distDir = join(import.meta.dir, '../../web/dist')

const serveStatic = async (pathname: string): Promise<Response> => {
  let decoded: string
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    decoded = pathname
  }
  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '')
  if (relative.includes('..')) return new Response('Not found', { status: 404 })
  const candidate = join(distDir, relative)
  if (!candidate.startsWith(distDir)) return new Response('Not found', { status: 404 })
  let file = Bun.file(candidate)
  if (!(await file.exists())) {
    if (relative.includes('.')) return new Response('Not found', { status: 404 })
    file = Bun.file(join(distDir, 'index.html'))
  }
  if (!(await file.exists())) return new Response('Not found', { status: 404 })
  return new Response(file, { headers: { 'content-type': file.type } })
}

const port = Number(process.env.PORT ?? 3000)

Bun.serve({
  port,
  async fetch(request) {
    const url = new URL(request.url)
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return app.fetch(request)
    return serveStatic(url.pathname)
  },
})

console.log(`EXPIM API listening on http://localhost:${port}`)
