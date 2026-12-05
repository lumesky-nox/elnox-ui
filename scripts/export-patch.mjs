import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import ts from 'typescript'
import { instrumentSurface, surfaceFile } from './surface-bindings.mjs'
import { surfaceRules, surfaceSelector } from '../src/desktop/surface-style.ts'
import { copyBindings, exportCopy } from './copy-bindings.mjs'
import { parseDesign } from '../src/design.ts'
import { baseline, navSource, navigation, navIds } from '../src/registry.ts'

const sourceDir = dirname(navSource)
const helperFile = `${sourceDir}/studio-presentation.tsx`
const surfaceDir = 'apps/desktop/src/studio-design'
const surfaceHelper = `${surfaceDir}/surface.tsx`
const surfaceContents = `${surfaceDir}/surface-contents.tsx`
const surfaceCss = `${surfaceDir}/surface.css`
const sourceKeys = new Set([
  'label', 'originalText', 'textVisibility', 'display', 'iconPlacement', 'icon', 'iconWidth', 'iconHeight', 'iconColor',
  'iconOpacity', 'iconRotation', 'iconPadding', 'iconMargin', 'iconStroke'
])
const styleKeys = new Set([
  'width','height','minWidth','maxWidth','minHeight','maxHeight','padding','margin','gap','fontSize','fontWeight','lineHeight',
  'letterSpacing','textAlign','textTransform','textDecoration','justifyContent','alignItems','flexDirection','overflow',
  'color','backgroundColor','borderColor','borderWidth','borderStyle','borderRadius','opacity'
])
const layerKeys = new Set(['label','display','icon','iconWidth','iconHeight','iconColor','iconRotation','iconOpacity','iconStroke','iconPadding','iconMargin','style','locked'])
const ariaNames = Object.fromEntries(navigation.map(item => [item.id.slice(4), item.label]))
const fail = message => { throw new Error(message) }
const git = (root, ...arguments_) => execFileSync('git', ['-C', root, ...arguments_], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
const quote = value => String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')

function assetUrl(edit, used) {
  if (!edit.icon) return undefined
  const asset = edit.icon.asset
  const color = edit.iconColor ?? edit.style?.color ?? '#556171'
  const shapes = asset.nodes.map(node => {
    const attrs = { ...node.attributes }
    if (edit.iconStroke && attrs.stroke && attrs.stroke !== 'none') attrs.strokeWidth = edit.iconStroke
    const fields = Object.entries(attrs).map(([key, value]) => `${key.replace(/[A-Z]/g, char => '-' + char.toLowerCase())}="${quote(value === 'currentColor' ? color : value)}"`)
    return `<${node.tag} ${fields.join(' ')}/>`
  }).join('')
  used.set(`${edit.icon.collection}/${edit.icon.name}`, edit.icon.attribution
    ? { license: edit.icon.license, ...edit.icon.attribution } : edit.icon.license)
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${asset.viewBox.join(' ')}" fill="${color}">${shapes}</svg>`)}`
}

export function planDesign(design) {
  const edits = {}
  const copies = {}
  const surfaces = {}
  const copyIds = new Map(copyBindings.flatMap(binding => [
    [binding.id, binding], ...(binding.variant ? [[binding.variant.id, binding]] : [])
  ]))
  const previewOnly = []
  const used = new Map()
  for (const [key, item] of Object.entries(design.layers)) {
    if (/^(source|surface)\./.test(key)) {
      surfaces[key] = item
      if (item.icon) assetUrl(item, used)
      continue
    }
    if (copyIds.has(key)) {
      const binding = copyIds.get(key)
      if (item.label !== undefined || item.textVisibility === 'hide' || (item.textVisibility === 'remove' && binding.removable)) {
        copies[key] = { label: item.label, textVisibility: item.textVisibility }
      }
      for (const property of Object.keys(item)) {
        if (!['label', 'textVisibility'].includes(property) || (property === 'textVisibility' && item.textVisibility === 'remove' && !binding.removable)) {
          previewOnly.push(`${key}.${property}`)
        }
      }
      continue
    }
    if (navIds.includes(key.replace(/\.label$/, '')) && key.endsWith('.label')) continue
    if (!navIds.includes(key)) { previewOnly.push(key); continue }
    const style = Object.fromEntries(Object.entries(item.style ?? {}).filter(([property]) => styleKeys.has(property)))
    for (const property of Object.keys(item.style ?? {})) {
      if (!styleKeys.has(property)) previewOnly.push(`${key}.style.${property}`)
    }
    for (const property of Object.keys(item)) {
      if (!layerKeys.has(property)) previewOnly.push(`${key}.${property}`)
    }
    const iconStyle = {
      width: item.iconWidth ?? design.tokens.iconSize,
      height: item.iconHeight ?? design.tokens.iconSize,
      color: item.iconColor, opacity: item.iconOpacity, padding: item.iconPadding, margin: item.iconMargin,
      transform: item.iconRotation ? `rotate(${item.iconRotation}deg)` : undefined
    }
    edits[key.slice(4)] = { label: item.label, display: item.display, image: assetUrl(item, used), style, iconStyle }
  }
  // Shared tokens have a bounded mapping to the exported navigation rows.
  for (const key of navIds) {
    const id = key.slice(4)
    const item = edits[id] ?? { style: {}, iconStyle: {} }
    const label = design.layers[`${key}.label`]
    if (label) {
      if (label.label !== undefined) item.label = label.label
      if (label.textVisibility === 'hide') item.hideLabel = true
      for (const property of Object.keys(label)) {
        if (!['label', 'textVisibility'].includes(property) || (property === 'textVisibility' && label.textVisibility === 'remove')) {
          previewOnly.push(`${key}.label.${property}`)
        }
      }
    }
    if (design.tokens.iconSize !== undefined) {
      item.iconStyle.width ??= design.tokens.iconSize
      item.iconStyle.height ??= design.tokens.iconSize
    }
    if (design.tokens.radius !== undefined) item.style.borderRadius ??= design.tokens.radius
    if (design.tokens.spacing !== undefined) item.style.gap ??= design.tokens.spacing
    edits[id] = item
  }
  for (const token of Object.keys(design.tokens)) {
    if (!['iconSize','radius','spacing'].includes(token)) previewOnly.push(`tokens.${token}`)
  }
  for (const page of Object.keys(design.pageLayers)) {
    if (Object.keys(design.pageLayers[page]).length) previewOnly.push(`page override ${page}`)
  }
  previewOnly.push(...design.visuals.map(item => item.id))
  return { edits, copies, surfaces, order: design.order.map(id => id.slice(4)), previewOnly, licenses: Object.fromEntries(used) }
}

function helper(plan) {
  const info = JSON.stringify(plan.licenses, null, 2).replaceAll('*/', '* /')
  return `// Generated by elnox UI Studio for Desktop source ${baseline}.
// Icon attribution: ${info.replaceAll('\n', '\n// ')}
import type { CSSProperties, ReactNode } from 'react'

type StudioEdit = { label?: string; hideLabel?: boolean; display?: 'both' | 'text' | 'icon'; image?: string; style?: CSSProperties; iconStyle?: CSSProperties }
const edits: Record<string, StudioEdit> = ${JSON.stringify(plan.edits, null, 2)}
const order = ${JSON.stringify(plan.order)}
const names: Record<string, string> = ${JSON.stringify(ariaNames)}

export function studioNavOrder<T extends { id: string }>(items: T[]): T[] {
  const known = items.filter(item => Object.hasOwn(names, item.id)).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  let position = 0
  return items.map(item => Object.hasOwn(names, item.id) ? known[position++] : item)
}
export const studioNavEdit = (id: string): StudioEdit => Object.hasOwn(edits, id) ? edits[id] : {}
export function StudioNavigationIcon({ id, original }: { id: string; original: ReactNode }) {
  const edit = studioNavEdit(id)
  if (edit.display === 'text') return null
  if (!edit.image && !Object.keys(edit.iconStyle ?? {}).length) return original
  return <span aria-hidden className="inline-flex shrink-0 items-center justify-center [&_i]:text-[length:inherit]" style={{ fontSize: edit.iconStyle?.width, ...edit.iconStyle }}>
    {edit.image ? <img className="h-full w-full" alt="" src={edit.image} /> : original}
  </span>
}
`
}

function patchSidebar(original) {
  let code = original
  function replaceOnce(before, after) {
    if (code.split(before).length !== 2) fail(`Desktop source anchor changed: ${before.slice(0, 80)}`)
    code = code.replace(before, after)
  }
  const imports = "import { navItemActive, NavItemTrailing, useSidebarNavItems } from './nav-items'"
  replaceOnce(imports, imports + "\nimport { StudioNavigationIcon, studioNavEdit, studioNavOrder } from './studio-presentation'")
  replaceOnce('navItems.map(item => {', 'studioNavOrder(navItems).map(item => {')
  replaceOnce("const isNewSession = item.id === 'new-session'\n\n                const button",
    "const isNewSession = item.id === 'new-session'\n                const studioEdit = studioNavEdit(item.id)\n\n                const button")
  replaceOnce('aria-disabled={!isInteractive}\n                    className={cn(',
    "aria-disabled={!isInteractive}\n                    aria-label={studioEdit.display === 'icon' || studioEdit.hideLabel || studioEdit.label !== undefined ? s.nav[item.id] ?? item.label : undefined}\n                    style={studioEdit.style}\n                    className={cn(")
  replaceOnce('<item.icon className="size-4 shrink-0 text-[color-mix(in_srgb,currentColor_72%,transparent)]" />',
    '<StudioNavigationIcon id={item.id} original={<item.icon className="size-4 shrink-0 text-[color-mix(in_srgb,currentColor_72%,transparent)]" />} />')
  replaceOnce('<span className="min-w-0 truncate" data-tip-arrow-only="" data-tour={`sidebar-nav-${item.id}`}>\n                      {s.nav[item.id] ?? item.label}\n                    </span>',
    '{studioEdit.display !== \'icon\' && (\n                      <span className="min-w-0 truncate" data-tip-arrow-only="" data-tour={`sidebar-nav-${item.id}`} style={{ opacity: studioEdit.hideLabel ? 0 : undefined, whiteSpace: studioEdit.label?.includes("\\n") ? "pre-wrap" : undefined }}>\n                        {studioEdit.label ?? s.nav[item.id] ?? item.label}\n                      </span>\n                    )}')
  return code
}

function checkSyntax(code, file) {
  const result = ts.transpileModule(code, { fileName: file, compilerOptions: { jsx: ts.JsxEmit.ReactJSX }, reportDiagnostics: true })
  if (result.diagnostics?.some(item => item.category === ts.DiagnosticCategory.Error)) fail(`Produced invalid syntax in ${file}`)
}

export function exportPatch(input, source, output) {
  const design = parseDesign(input)
  const root = realpathSync(git(source, 'rev-parse', '--show-toplevel').trim())
  const destination = resolve(output)
  const outParent = realpathSync(dirname(destination))
  const rel = relative(root, outParent)
  if (rel === '' || !rel.startsWith('..') && !isAbsolute(rel)) fail('Choose a patch destination outside the Desktop source tree.')
  if (git(root, 'rev-parse', 'HEAD').trim() !== baseline) fail(`Use a disposable source worktree at ${baseline}.`)
  const plan = planDesign(design)
  const selectedCopies = copyBindings.filter(binding => plan.copies[binding.id] || plan.copies[binding.variant?.id])
  const files = new Set(selectedCopies.map(binding => binding.file))
  const surfaces = new Map()
  const targets = new Set(Object.keys(plan.surfaces))
  if (targets.size) {
    const paths = git(root, 'ls-tree', '-r', '--name-only', baseline, '--', 'apps/desktop/src').trim().split('\n')
      .filter(file => file.endsWith('.tsx'))
    for (const file of paths) {
      if (![...targets].some(id => id.startsWith('source.') || surfaceFile(id) === file)) continue
      const current = readFileSync(join(root, file), 'utf8').replace(/\r\n/g, '\n')
      const entry = relative(dirname(file), surfaceHelper).replaceAll('\\', '/').replace(/\.tsx$/, '')
      const next = instrumentSurface(current, file, entry.startsWith('.') ? entry : './' + entry, targets)
      if (next.found.length) {
        surfaces.set(file, next)
        files.add(file)
      }
    }
  }
  const found = new Set([...surfaces.values()].flatMap(item => item.found))
  const appearance = {}
  const css = []
  for (const [id, edit] of Object.entries(plan.surfaces)) {
    const host = id.replace(/\.(label|icon)$/, '')
    const content = found.has(host + '.label') || Boolean(surfaceFile(host)) && found.has(host)
    if (!(found.has(id) || content && /\.(label|icon)$/.test(id))) {
      plan.previewOnly.push(id + ' (no verified source anchor)')
      continue
    }
    const value = Object.fromEntries(Object.entries(edit).filter(([key]) => sourceKeys.has(key)))
    if (value.icon) value.icon = { asset: value.icon.asset }
    if (content) appearance[id] = value
    else for (const key of Object.keys(value)) plan.previewOnly.push(id + '.' + key + ' (no content binding)')
    css.push(...surfaceRules(surfaceSelector(id), edit))
  }
  if (git(root, 'status', '--porcelain', '--', navSource, helperFile, surfaceDir, ...files)) fail('Desktop source contains edits in the export targets.')
  const original = git(root, 'show', `${baseline}:${navSource}`)
  const rendered = patchSidebar(original)
  const newHelper = helper(plan)
  checkSyntax(rendered, navSource)
  checkSyntax(newHelper, helperFile)
  const scratch = mkdtempSync(join(tmpdir(), 'elnox-ui-patch-'))
  try {
    for (const prefix of ['a', 'b']) mkdirSync(join(scratch, prefix, sourceDir), { recursive: true })
    writeFileSync(join(scratch, 'a', navSource), original)
    writeFileSync(join(scratch, 'b', navSource), rendered)
    writeFileSync(join(scratch, 'b', helperFile), newHelper)
    if (surfaces.size) {
      mkdirSync(join(scratch, 'b', surfaceDir), { recursive: true })
      const info = JSON.stringify(plan.licenses).replaceAll('*/', '* /')
      const contents = readFileSync(new URL('../src/desktop/surface-contents.tsx', import.meta.url), 'utf8')
      const component = `// Generated presentation for Desktop ${baseline}.
      // Icon attribution: ${info}
      import './surface.css'
      import { SurfaceContents } from './surface-contents'
      import type { SurfaceProps } from './surface-contents'
      type Edit = Parameters<typeof SurfaceContents>[0]['edit']
      const design: Record<string, Edit> = ${JSON.stringify(appearance, null, 2)}
      export function StudioSurface(props: SurfaceProps) {
        const id = props.id
        if (!id) return props.original ?? props.icon
        return <SurfaceContents {...props} edit={design[id] ?? {}} labelEdit={design[id + '.label'] ?? {}} iconEdit={design[id + '.icon'] ?? {}} />
      }
      `.trimEnd() + '\n'
      checkSyntax(component, surfaceHelper)
      writeFileSync(join(scratch, 'b', surfaceContents), contents)
      writeFileSync(join(scratch, 'b', surfaceHelper), component)
      writeFileSync(join(scratch, 'b', surfaceCss), css.join('\n') + '\n')
    }
    for (const file of files) {
      const previous = git(root, 'show', `${baseline}:${file}`)
      const adjusted = surfaces.get(file)?.source
      const cssPath = relative(dirname(file), surfaceCss).replaceAll('\\', '/')
      const transformed = exportCopy(adjusted ?? previous, selectedCopies.filter(binding => binding.file === file), plan.copies)
      const next = adjusted ? `import ${JSON.stringify(cssPath.startsWith('.') ? cssPath : './' + cssPath)}\n${transformed}` : transformed
      checkSyntax(next, file)
      for (const prefix of ['a', 'b']) mkdirSync(join(scratch, prefix, dirname(file)), { recursive: true })
      writeFileSync(join(scratch, 'a', file), previous)
      writeFileSync(join(scratch, 'b', file), next)
    }
    const diff = spawnSync('git', ['diff', '--no-index', '--no-prefix', '--', 'a', 'b'],
      { cwd: scratch, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
    if (diff.status !== 1 || !diff.stdout) fail('Git could not build the reviewable patch.')
    execFileSync('git', ['-C', root, 'apply', '--check', '-'], { input: diff.stdout, stdio: ['pipe','pipe','pipe'] })
    writeFileSync(join(outParent, destination.split(/[\\/]/).at(-1)), diff.stdout, { flag: 'wx' })
    return plan
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === realpathSync(new URL(import.meta.url))) {
  try {
    const { values } = parseArgs({ options: { design: { type: 'string' }, source: { type: 'string' }, out: { type: 'string' } } })
    if (!values.design || !values.source || !values.out) fail('Usage: npm run export:patch -- --design design.json --source pinned-checkout --out review.patch')
    const design = parseDesign(JSON.parse(readFileSync(values.design, 'utf8')))
    const result = exportPatch(design, values.source, values.out)
    console.log(JSON.stringify({ patch: resolve(values.out), applicableAt: baseline, previewOnly: result.previewOnly, licenses: result.licenses }, null, 2))
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
