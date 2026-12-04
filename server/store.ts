import { randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { initialDesign, parseDesign } from '../src/design.ts'
import type { Design } from '../src/design.ts'

const key = z.string().regex(/^(baseline|[a-f\d-]{36})$/)
const revisionSchema = z.object({ number: z.number().int().positive(), name: z.string(), time: z.string(), design: z.unknown() })
const stateSchema = z.object({ id: key, revisions: z.array(revisionSchema).min(1).max(30) })
export type Revision = { number: number; name: string; time: string; design: Design }
export type Stored = { id: string; revisions: Revision[] }

export class Conflict extends Error {}

export function createStore(root: string) {
  const pending = new Map<string, Promise<unknown>>()
  const filename = (id: string) => join(root, `${key.parse(id)}.json`)

  async function load(id: string): Promise<Stored> {
    let raw
    try {
      raw = await readFile(filename(id), 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT' && id === 'baseline') {
        return { id, revisions: [{ number: 0, name: 'Original template', time: '', design: initialDesign() }] }
      }
      throw error
    }
    const stored = stateSchema.parse(JSON.parse(raw))
    if (stored.id !== id) throw new Error('Stored design ID mismatch')
    return { id, revisions: stored.revisions.map(rev => ({ ...rev, design: parseDesign(rev.design) })) }
  }

  async function persist(stored: Stored) {
    await mkdir(root, { recursive: true, mode: 0o700 })
    const temporary = join(root, `.save-${randomUUID()}.tmp`)
    try {
      await writeFile(temporary, JSON.stringify(stored, null, 2), { flag: 'wx', mode: 0o600, flush: true })
      await rename(temporary, filename(stored.id))
    } finally {
      await unlink(temporary).catch((error: NodeJS.ErrnoException) => { if (error.code !== 'ENOENT') throw error })
    }
    return stored
  }

  function save(id: string, expected: number, name: string, input: unknown) {
    key.parse(id)
    const design = parseDesign(input)
    const previous = pending.get(id)
    const task = Promise.resolve(previous).catch(() => undefined).then(async () => {
      const stored = await load(id)
      const current = stored.revisions.at(-1)!
      if (current.number !== expected) throw new Conflict('This design changed in another tab. Save As to keep your edits.')
      const revision = { number: expected + 1, name, time: new Date().toISOString(), design }
      return persist({ id, revisions: [...stored.revisions.filter(row => row.number > 0).slice(-29), revision] })
    })
    pending.set(id, task)
    void task.finally(() => { if (pending.get(id) === task) pending.delete(id) }).catch(() => undefined)
    return task
  }

  async function saveAs(input: unknown, name: string) {
    const design = parseDesign(input)
    return persist({ id: randomUUID(), revisions: [{ number: 1, time: new Date().toISOString(), name, design }] })
  }

  async function list() {
    await mkdir(root, { recursive: true, mode: 0o700 })
    const ids = (await readdir(root)).filter(file => file.endsWith('.json'))
      .map(file => file.slice(0, -5)).filter(id => id !== 'baseline' && key.safeParse(id).success)
    return Promise.all(['baseline', ...ids].map(async id => {
      const current = (await load(id)).revisions.at(-1)!
      return { id, name: current.design.name, number: current.number, time: current.time }
    }))
  }

  return { load, save, saveAs, list }
}
