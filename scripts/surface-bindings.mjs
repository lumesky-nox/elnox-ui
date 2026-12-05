import ts from 'typescript'
import { createHash } from 'node:crypto'
import { copyBindings } from './copy-bindings.mjs'

const tree = 'apps/desktop/src/components/pane-shell/tree/renderer/tree-group.tsx'
const titlebar = 'apps/desktop/src/app/shell/titlebar-controls.tsx'
const settingsFields = 'apps/desktop/src/app/settings/primitives.tsx'
const configLayer = /^surface\.field-[a-z0-9-]{1,44}$/
export function surfaceFile(id) {
  const host = id.replace(/\.(label|icon)$/, '')
  return configLayer.test(host) ? settingsFields : controls[host]?.file
}
const tabFile = 'apps/desktop/src/components/ui/tab-dropdown.tsx'
const pageTabIds = ['skills', 'plugins', 'connectors', 'toolsets']
const pageTabControl = id => 'surface.capabilities-' + id
export const controls = {
  'surface.files': { file: tree, label: 'Files', icon: false },
  'surface.settings': { file: titlebar, label: 'Settings', icon: true },
  ...Object.fromEntries(pageTabIds.map(id => [pageTabControl(id), { file: tabFile }]))
}

const tags = new Set('a article aside button circle code dd details dialog div dt em fieldset footer form h1 h2 h3 h4 header img input label legend li main nav ol p path rect section select small span strong summary svg table tbody td textarea th thead tr ul'.split(' '))
const forwarded = new Set(['Button'])
const copyTags = new Set('a button Button code dd dt em h1 h2 h3 h4 label legend li p small span strong summary td th'.split(' '))
const blocked = new Set(['dangerouslySetInnerHTML', 'asChild', 'data-studio-layer'])
const digest = value => createHash('sha256').update(value).digest('hex').slice(0, 16)
const containsId = (id, ids) => !ids || ids.has(id) || ids.has(id + '.label') || ids.has(id + '.icon')

function pinned(source, file, ids) {
  if (file === settingsFields) {
    const selected = ids && [...ids].filter(id => surfaceFile(id) === file).map(id => id.replace(/\.(label|icon)$/, ''))
    if (selected?.length === 0) return source
    const root = 'data-tour={dataTour} id={id}>'
    const rowTitle = /<span(?: data-studio-source="[a-z0-9.]+")? className="min-w-0">\{title\}<\/span>/g
    if (source.split(root).length !== 2 || (source.match(rowTitle)?.length ?? 0) !== 1) throw new Error('Settings field anchors changed.')
    const scope = selected ? ` && ${JSON.stringify([...new Set(selected)])}.includes(key)` : ''
    const binding = `
  const key = dataTour && /^field-[a-z0-9_.-]+$/.test(dataTour)
    ? 'surface.field-' + dataTour.slice(6).replace(/[_.-]/g, char => '-' + char.charCodeAt(0).toString(16) + '-')
    : ''
  const studioId = key.length <= 58${scope} ? key : ''
`
    const beforeRow = '  className?: string\n}) {\n  return (\n    // Container-queried'
    if (source.split(beforeRow).length !== 2) throw new Error('Settings ListRow signature changed.')
    return source.replace(beforeRow, beforeRow.replace('  return (', binding + '  return ('))
      .replace(root, 'data-tour={dataTour} data-studio-layer={studioId || undefined} id={id}>')
      .replace(rowTitle, match => match.replace('{title}', '{studioId && typeof title === "string" ? <StudioSurface id={studioId} label={title} original={title} /> : title}'))
  }
  if (file === tabFile) {
    const registered = pageTabIds.filter(id => containsId(pageTabControl(id), ids))
    if (!registered.length) return source
    const wide = '            data-tour={`tab-${tab.id}`}'
    const original = '            {tab.label}'
    const itemInterface = '  separatorBefore?: boolean'
    const trigger = '          type="button"'
    const activeLabel = /(<span[^>]*className="min-w-0 truncate">)\{active\?\.label\}(<\/span>)/g
    const itemLabel = /(<span[^>]*className="min-w-0 flex-1 truncate">)\{item\.label\}(<\/span>)/g
    const select = '              onSelect={item.onSelect}'
    const items = '            onSelect: () => onChange(tab.id)'
    if ([wide, original, itemInterface, trigger, select, items].some(anchor => source.split(anchor).length !== 2) ||
        (source.match(activeLabel)?.length ?? 0) !== 1 || (source.match(itemLabel)?.length ?? 0) !== 1) {
      throw new Error('Capabilities tab anchors changed.')
    }
    // ResponsiveTabs is also used by other pages. The Capabilities group is
    // identified by its complete built-in ID sequence, never by visible copy.
    const helpers = `
function studioCapabilityTab(tabs: ResponsiveTab[], id: string): string | undefined {
  return tabs.map(tab => tab.id).join(',') === ${JSON.stringify(pageTabIds.join(','))} &&
    ${JSON.stringify(registered)}.includes(id) ? 'surface.capabilities-' + id : undefined
}

`
    return source.replace('export function ResponsiveTabs', helpers + 'export function ResponsiveTabs')
      .replace(wide, wide + '\n            data-studio-layer={studioCapabilityTab(tabs, tab.id)}')
      .replace(original, '            <StudioSurface id={studioCapabilityTab(tabs, tab.id) ?? ""} label={tab.label} original={tab.label} retainName />')
      .replace(itemInterface, itemInterface + '\n  studioId?: string')
      .replace(trigger, '          data-studio-layer={active?.studioId}\n' + trigger)
      .replace(activeLabel, '$1{active?.studioId ? <StudioSurface id={active.studioId} label={active.label} original={active.label} retainName /> : active?.label}$2')
      .replace(select, '              data-studio-layer={item.studioId}\n' + select)
      .replace(itemLabel, '$1{item.studioId ? <StudioSurface id={item.studioId} label={item.label} original={item.label} retainName /> : item.label}$2')
      .replace(items, '            studioId: studioCapabilityTab(tabs, tab.id),\n' + items)
  }
  if (file === tree && containsId('surface.files', ids)) {
    const attribute = 'data-tree-tab={paneId}'
    const label = '<PaneTabLabel>{tabLabel(paneId)}</PaneTabLabel>'
    if (source.split(attribute).length !== 3 || source.split(label).length !== 3) throw new Error('Files pane tab anchors changed.')
    return source.replaceAll(attribute, attribute + '\n                      data-studio-layer={paneId === "files" ? "surface.files" : undefined}')
      .replaceAll(label, '<PaneTabLabel>{paneId === "files" ? <StudioSurface id="surface.files" label={tabText(paneId)} original={tabLabel(paneId)} /> : tabLabel(paneId)}</PaneTabLabel>')
  }
  if (file === titlebar && containsId('surface.settings', ids)) {
    const button = '        aria-pressed={tool.active ?? undefined}'
    const content = '        {withCountBadge(tool.icon, tool.badge)}\n      </Button>'
    if (source.split(button).length !== 2 || source.split(content).length !== 2) throw new Error('Settings titlebar anchors changed.')
    return source.replace(button, button + '\n        data-studio-layer={tool.id === "settings" ? "surface.settings" : undefined}')
      .replace(content, '        {tool.id === "settings" ? <StudioSurface id="surface.settings" label={tool.label} icon={withCountBadge(tool.icon, tool.badge)} /> : withCountBadge(tool.icon, tool.badge)}\n      </Button>')
  }
  return source
}

export const specializedFiles = new Set([
  'apps/desktop/src/app/chat/sidebar/index.tsx',
  'apps/desktop/src/app/overlays/overlay-split-layout.tsx',
  'apps/desktop/src/components/ui/search-field.tsx'
])

export function instrumentSurface(source, file, entry, ids) {
  if (!file.startsWith('apps/desktop/src/') || !file.endsWith('.tsx') || /\.(test|spec)\.tsx$/.test(file) || specializedFiles.has(file)) return { source, found: [] }
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const preserved = copyBindings.filter(binding => binding.file === file).map(binding => {
    const start = source.indexOf(binding.anchor)
    return [start, start + binding.anchor.length]
  })
  const edits = []
  const found = []
  let bindings = false
  const hasI18n = ast.statements.some(node => ts.isImportDeclaration(node) && node.importClause?.namedBindings?.elements?.some(item => item.name.text === 'useI18n'))
  function staticExpression(node) {
    return node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) ||
      hasI18n && ts.isPropertyAccessExpression(node) && /^t(?:\.[\w$]+){2,}$/.test(node.getText(ast)))
  }
  function visit(node) {
    const start = node.getStart(ast)
    if (preserved.some(([low, high]) => low >= 0 && start >= low && start < high)) return
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(ast)
      const attributes = node.attributes.properties
      if ((tags.has(tag) || forwarded.has(tag)) && !attributes.some(prop => ts.isJsxAttribute(prop) && blocked.has(prop.name.getText(ast)))) {
        const id = 'source.' + digest(`${file}:${start}:${tag}`)
        if (containsId(id, ids)) {
          found.push(id)
          edits.push({ at: node.tagName.end, end: node.tagName.end, value: ` data-studio-source="${id}"` })
        }
        const child = ts.isJsxOpeningElement(node) && copyTags.has(tag) &&
          node.parent.children.filter(item => !ts.isJsxText(item) || item.getText(ast).trim())
        if (child && child.length === 1 && containsId(id, ids)) {
          const original = child[0]
          const rawText = ts.isJsxText(original) ? original.getFullText(ast).trim() : ''
          const value = rawText && !/[\n\r&]/.test(rawText) ? JSON.stringify(rawText)
            : ts.isJsxExpression(original) && staticExpression(original.expression) ? original.expression.getText(ast) : undefined
          if (value) {
            found.push(id + '.label')
            bindings = true
            edits.push({ at: original.getFullStart(), end: original.end, value: `<StudioSurface id="${id}" label={${value}} original={${value}}${['Button', 'button', 'a', 'label', 'summary'].includes(tag) ? ' retainName' : ''} />` })
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(ast)
  let next = source
  for (const edit of edits.sort((a, b) => b.at - a.at)) next = next.slice(0, edit.at) + edit.value + next.slice(edit.end)
  const adjusted = pinned(next, file, ids)
  if (adjusted !== next) {
    found.push(...Object.keys(controls).filter(id => controls[id].file === file && containsId(id, ids)))
    if (file === settingsFields && ids) found.push(...[...ids].filter(id => surfaceFile(id) === file).map(id => id.replace(/\.(label|icon)$/, '')))
  }
  const imported = bindings || adjusted !== next
  return { source: imported ? `import { StudioSurface } from ${JSON.stringify(entry)}\n${adjusted}` : adjusted, found }
}
