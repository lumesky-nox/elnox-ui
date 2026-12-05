import { createReadStream } from 'node:fs'
import { realpath, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import type { Plugin } from 'vite'

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.avif': 'image/avif', '.png': 'image/png', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.webp': 'image/webp',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.opus': 'audio/opus', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm'
}

// All server-shaped data stays in the in-memory fixture, and the document
// cannot open a popup, navigate a form, load a frame or perform network I/O.
// Allow the DOM submit event so inherited React forms can prevent default and
// run local handlers. form-action still denies every form navigation.
const policy = [
  "default-src 'none'", "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "media-src 'self' data: blob:", "font-src 'self' data:",
  "connect-src 'none'", "frame-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
  "frame-ancestors 'self'", 'sandbox allow-scripts allow-same-origin allow-forms'
].join('; ')

export function desktopBundle(directory: string): Plugin {
  return {
    name: 'elnox-studio-desktop-bundle',
    configureServer(server) {
      server.middlewares.use('/__desktop', (req, res) => {
        res.setHeader('Content-Security-Policy', policy)
        res.setHeader('X-Content-Type-Options', 'nosniff')
        res.setHeader('Cache-Control', 'no-store')
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          res.writeHead(405).end(); return
        }

        void (async () => {
          const name = decodeURIComponent(new URL(req.url ?? '/', 'http://studio.invalid').pathname).replace(/^\/+/, '') || 'index.html'
          const type = types[extname(name)]
          if (!type || name.includes('\\') || name.split('/').some(part => part.startsWith('.'))) {
            res.writeHead(404).end(); return
          }
          const root = await realpath(directory)
          const file = await realpath(resolve(root, name))
          if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) {
            res.writeHead(404).end(); return
          }
          res.writeHead(200, { 'Content-Type': type })
          if (req.method === 'HEAD') res.end()
          else createReadStream(file).on('error', () => res.destroy()).pipe(res)
        })().catch(() => {
          if (res.headersSent) { res.destroy(); return }
          if ((req.url ?? '/').split('?')[0] === '/index.html') {
            res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' })
            res.end('<!doctype html><title>Desktop source required</title><main><h1>Prepare the pinned Desktop renderer</h1><p>Run <code>npm run prepare:desktop -- PATH_TO_PINNED_ELNOX_LAB</code> from the Studio checkout, then reload.</p></main>')
          } else res.writeHead(404).end()
        })
      })
    }
  }
}
