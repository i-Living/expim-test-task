import { join } from 'node:path'

const root = join(import.meta.dir, '..')
const options = { cwd: root, stdout: 'inherit', stderr: 'inherit', stdin: 'inherit' } as const
const api = Bun.spawn([process.execPath, '--watch', 'src/api/server.ts'], options)
const web = Bun.spawn([process.execPath, 'run', 'dev:web'], options)

let closing = false
const shutdown = () => {
  if (closing) return
  closing = true
  api.kill()
  web.kill()
}

process.on('SIGINT', () => {
  shutdown()
  process.exit(0)
})
process.on('SIGTERM', () => {
  shutdown()
  process.exit(0)
})

await Promise.race([api.exited, web.exited])
shutdown()
process.exit(0)
