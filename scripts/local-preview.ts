import type { Plugin } from 'vite'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'

// Starts the local Customer Care emulators and seed data from the Vite dev server
// when the local preview needs them. Status checks stay on loopback only.
const database = JSON.parse(readFileSync('firebase-applet-config.json','utf8')).firestoreDatabaseId
const marker = 'http://127.0.0.1:8188/v1/projects/demo-kapt-local/databases/' + database + '/documents/previewStatus/local'

async function seeded() {
  try {
    const response = await fetch(marker, {headers: {Authorization: 'Bearer owner'}, signal: AbortSignal.timeout(1500)})
    if (!response.ok) return false
    const document = await response.json()
    return document?.fields?.ready?.booleanValue === true
  } catch {
    return false
  }
}

export function localPreview(): Plugin {
  let child: ChildProcess | null = null
  let error = ''
  return {
    name: 'kapt-local-preview',
    apply: 'serve',
    configureServer(server) {
      const start = () => {
        error = ''
        if (child && child.exitCode === null) return
        const next = spawn(process.execPath, ['scripts/care-local.mjs'], {cwd: server.config.root, stdio: 'inherit', env: {...process.env}})
        child = next
        next.on('exit', code => {
          if (child === next) child = null
          if (code !== 0) error = 'The local preview emulators stopped.'
        })
        next.on('error', () => {
          if (child === next) child = null
          error = 'The local preview emulators could not start.'
        })
      }
      void seeded().then(ready => { if (!ready) start() })
      server.middlewares.use('/__kapt_preview_ready', async (req, res) => {
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Content-Type', 'application/json')
        const ready = await seeded()
        if (!ready && req.url?.includes('start=1')) start()
        res.end(JSON.stringify(ready ? {ready: true} : {ready: false, error: child ? '' : error}))
      })
      server.httpServer?.once('close', () => {
        const running = child
        child = null
        if (!running || running.exitCode !== null) return
        if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(running.pid), '/T', '/F'], {stdio: 'ignore'})
        else running.kill('SIGTERM')
      })
    },
  }
}
