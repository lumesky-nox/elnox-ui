// Exact anchors in the pinned inherited renderer. Only static localized UI
// copy is eligible. The same bindings drive the Studio bundle and source export.
const catalog = 'apps/desktop/src/app/capabilities/catalog/catalog-discovery.tsx'
const sessionImport = 'apps/desktop/src/app/session-import/index.tsx'

const heading = (file, id, expression, english, tag, removable = false) => ({
  file, id, expression, english, removable,
  anchor: `<${tag}>{${expression}}</${tag.split(' ')[0]}>`,
  render: `<${tag} ATTRS>{COPY}</${tag.split(' ')[0]}>`
})

export const copyBindings = [
  {
    ...heading(catalog, 'copy.catalog-discover', 't.catalog.discoverKind(title)', 'Discover Skills', 'h2'),
    idExpression: "kind === 'plugins' ? 'copy.plugins-discover' : 'copy.catalog-discover'",
    variant: { id: 'copy.plugins-discover', english: 'Discover Plugins' }
  },
  heading(catalog, 'copy.catalog-more', 't.catalog.moreToExplore', 'More to explore', 'h2'),
  heading(catalog, 'copy.catalog-description', 't.catalog.moreToExploreBlurb', 'Smaller corners of the catalog, all in one place.', 'p', true),
  heading('apps/desktop/src/components/pane-shell/tree/renderer/edit-bar.tsx', 'copy.layout-title',
    't.zones.editTitle', 'Layouts', 'h2 className="text-sm font-semibold text-foreground"'),
  {
    file: 'apps/desktop/src/app/profiles/index.tsx', id: 'copy.profiles-heading', expression: 'p.title', english: 'Profiles',
    anchor: '<PanelHeader subtitle={p.count(profiles.length)} title={p.title} />',
    render: '<PanelHeader subtitle={p.count(profiles.length)} title={<span ATTRS>{COPY}</span>} />'
  },
  {
    file: 'apps/desktop/src/app/cron/index.tsx', id: 'copy.jobs-heading', expression: 'c.title', english: 'Scheduled jobs',
    anchor: '<PanelHeader subtitle={c.count(totalCount)} title={c.title} />',
    render: '<PanelHeader subtitle={c.count(totalCount)} title={<span ATTRS>{COPY}</span>} />'
  },
  heading(sessionImport, 'copy.import-heading', 'copy.title', 'Continue from another app', 'h1 className="text-3xl font-semibold tracking-tight text-(--ui-text-primary)"'),
  heading(sessionImport, 'copy.import-description', 'copy.subtitle', 'Bring a conversation into Hermes and pick up where you left off.', 'p className="mt-2 text-sm text-(--ui-text-secondary)"', true),
  {
    file: 'apps/desktop/src/app/capabilities/connectors/connectors-tab.tsx',
    id: 'copy.connectors-add', expressionSlot: true, expression: 'copy.add.action', english: 'Add your own',
    anchor: '<Button disabled={mcp.profilePending} onClick={() => setAddOpen(true)} size="xs" variant="outline">\n            {copy.add.action}\n          </Button>',
    render: '<Button aria-label={copy.add.action} disabled={mcp.profilePending} onClick={() => setAddOpen(true)} size="xs" variant="outline"><span ATTRS>{COPY}</span></Button>'
  },
  {
    file: sessionImport, id: 'copy.import-search', expression: 'copy.search', english: 'Search loaded sessions',
    anchor: '<SearchField\n                  aria-label={copy.search}\n                  containerClassName="opacity-100"\n                  onChange={setSearch}\n                  placeholder={copy.search}\n                  value={search}\n                />',
    render: '<SearchField aria-label={copy.search} containerClassName="opacity-100" onChange={setSearch} placeholder={COPY} value={search} ATTRS />',
    placeholder: true, expressionSlot: true
  }
]

export function replaceCopyAnchor(source, binding, replacement) {
  if (source.split(binding.anchor).length !== 2) {
    throw new Error(`Desktop text anchor changed for ${binding.id} in ${binding.file}.`)
  }
  return source.replace(binding.anchor, () => replacement)
}

export function prepareCopy(source, bindings, entry) {
  for (const binding of bindings) {
    const element = binding.render.replace('ATTRS', binding.placeholder ? "studioCopyLayer={studioAttributes['data-studio-layer']}" : '{...studioAttributes}').replace('COPY', 'studioCopy')
    source = replaceCopyAnchor(source, binding,
      `<StudioCopy id={${binding.idExpression ?? JSON.stringify(binding.id)}} original={${binding.expression}} ${binding.removable ? 'removable' : ''} ${binding.placeholder ? 'placeholder' : ''}>{(studioCopy, studioAttributes) => ${element}}</StudioCopy>`)
  }
  return `import { StudioCopy } from ${JSON.stringify(entry)}\n${source}`
}

export function exportCopy(source, bindings, edits) {
  for (const binding of bindings) {
    const variants = [{ id: binding.id, english: binding.english }, ...(binding.variant ? [binding.variant] : [])]
    let replacement = binding.anchor
    for (const variant of variants) {
      const edit = edits[variant.id]
      if (!edit) continue
      const hidden = edit.textVisibility === 'hide'
      const label = hidden && binding.placeholder ? '' : edit.label
      const style = hidden && !binding.placeholder ? { opacity: 0 } : label?.includes('\n') && !binding.placeholder ? { whiteSpace: 'pre-wrap' } : {}
      const attributes = Object.keys(style).length ? `style={${JSON.stringify(style)}}` : ''
      const element = edit.textVisibility === 'remove' && binding.removable ? 'null'
        : binding.render.replace('ATTRS', attributes).replace('COPY', label === undefined ? binding.expression : () => JSON.stringify(label))
      // Override the reviewed English label. Other localized strings retain their original code path.
      replacement = `((${binding.expression}) === ${JSON.stringify(variant.english)} ? (${element}) : (${replacement}))`
    }
    if (replacement !== binding.anchor) source = replaceCopyAnchor(source, binding, binding.expressionSlot ? replacement : `{${replacement}}`)
  }
  return source
}
