import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { z } from 'zod'
import { Conflict, createStore } from './store.ts'
import { findIcons } from './icons.ts'

const saveBody = z.strictObject({
  expected: z.number().int().nonnegative(),
  name: z.string().trim().min(1).max(80),
  design: z.unknown()
})
const MAX_REQUEST_BODY = 1024 * 1024

function json(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  res.end(JSON.stringify(data))
}

async function readJson(req: IncomingMessage) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new Error('Expected application/json.')
  const chunks: Buffer[] = []
  let bytes = 0
  for await (const chunk of req) {
    bytes += chunk.length
    if (bytes > MAX_REQUEST_BODY) throw new Error('This design exceeds the 1 MiB request limit.')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export function requestAllowed(req: IncomingMessage, previewOrigin?: string) {
  const host = req.headers.host ?? ''
  const origin = req.headers.origin
  if (req.headers['sec-fetch-site'] === 'cross-site') return false

  const local = /^(127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/.test(host)
  const preview = previewOrigin ? URL.parse(previewOrigin) : null
  const admitted = local ? `http://${host}` :
    preview?.protocol === 'https:' && preview.origin === previewOrigin && preview.host === host ? preview.origin : undefined
  if (!admitted) return false
  return req.method === 'GET' && !origin || origin === admitted
}

export function studioApi(root: string): Plugin {
  const store = createStore(process.env.ELNOX_STUDIO_TEST_STORE || root)
  return {
    name: 'elnox-studio-local-api',
    configureServer(server) {
      const previewOrigin = process.env.ELNOX_STUDIO_PREVIEW_ORIGIN
      server.middlewares.use('/api', (req, res) => {
        if (!requestAllowed(req, previewOrigin)) return json(res, 403, { error: 'Use the approved Studio address.' })
        const url = new URL(req.url ?? '/', 'http://localhost')
        const path = url.pathname
        const entry = /^\/designs\/(baseline|[a-f\d-]{36})$/.exec(path)
        const handle = async () => {
          if (req.method === 'GET' && path === '/designs') return json(res, 200, await store.list())
          if (req.method === 'GET' && entry) return json(res, 200, await store.load(entry[1]))
          if (req.method === 'GET' && path === '/icons') {
            return json(res, 200, findIcons(url.searchParams.get('q')?.slice(0, 80) ?? '',
              url.searchParams.get('family') ?? '', url.searchParams.get('variant') ?? ''))
          }
          if (req.method === 'POST' && (entry || path === '/designs')) {
            const { expected, name, design } = saveBody.parse(await readJson(req))
            return json(res, 200, entry ? await store.save(entry[1], expected, name, design) : await store.saveAs(design, name))
          }
          return json(res, 404, { error: 'Studio route unavailable.' })
        }
        void handle().catch((error: unknown) => {
          if (res.destroyed || res.writableEnded) return
          if (error instanceof Conflict) return json(res, 409, { error: error.message })
          if (error instanceof z.ZodError) return json(res, 400, { error: 'Design or request data is invalid.' })
          if (error instanceof SyntaxError) return json(res, 400, { error: 'Design JSON is invalid.' })
          if ((error as NodeJS.ErrnoException).code === 'ENOENT') return json(res, 404, { error: 'Design not found.' })
          json(res, 500, { error: 'Studio could not complete the disk operation.' })
        })
      })
    }
  }
}
