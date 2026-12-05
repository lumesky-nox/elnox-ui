import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, cpSync, writeFileSync } from 'node:fs'
import { dirname, resolve, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { build } from 'vite'
import { instrumentSurface } from './surface-bindings.mjs'
import { copyBindings, prepareCopy } from './copy-bindings.mjs'
import { baseline } from '../src/registry.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const source = resolve(process.argv[2] ?? process.env.ELNOX_DESKTOP_SOURCE ?? resolve(root, '../elnox-desktop-source'))
const desktop = resolve(source, 'apps/desktop')
const output = resolve(root, '.studio/desktop')
const git = (...args) => execFileSync('git', ['-C', source, ...args], { encoding: 'utf8' }).trim()
if (!existsSync(desktop) || git('rev-parse', 'HEAD') !== baseline) {
  throw new Error(`Use a separate elnox-lab checkout at ${baseline}. Pass its path to npm run prepare:desktop -- PATH.`)
}
if (git('status', '--porcelain', '--', 'apps/desktop', 'apps/shared', 'apps/bootstrap-installer', 'pnpm-lock.yaml')) {
  throw new Error('Use an unmodified Desktop source checkout.')
}
const fromDesktop = createRequire(resolve(desktop, 'package.json'))
const driver = resolve(dirname(fromDesktop.resolve('driver.js')), 'driver.js.iife.js')
const fixture = resolve(root, 'src/desktop/boot.ts')
const entry = resolve(desktop, 'src/entry.ts')
const assets = resolve(desktop, 'src')
const sourcePath = path => relative(desktop, path).split(sep).join('/')
const shimPlugin = {
  name: 'elnox-studio-desktop-host',
  enforce: 'pre',
  transform(code, id) {
    if (resolve(id) === entry) return `import ${JSON.stringify(fixture)}\n${code}`
    const path = sourcePath(id)
    const bindings = copyBindings.filter(binding => binding.file === `apps/desktop/${path}`)
    if (bindings.length) {
      const instrumented = instrumentSurface(code, `apps/desktop/${path}`, resolve(root, 'src/desktop/source-surface.tsx'))
      return prepareCopy(instrumented.source, bindings, resolve(root, 'src/desktop/copy-bindings.tsx'))
    }
    const source = JSON.stringify(resolve(root, 'src/desktop/row-bindings.tsx'))
    function replaceOnce(text, previous, next) {
      if (text.split(previous).length !== 2) throw new Error(`Desktop Studio anchor changed in ${path}: ${previous.slice(0, 55)}`)
      return text.replace(previous, next)
    }
    if (path === 'src/components/ui/search-field.tsx') {
      code = replaceOnce(code, "  'aria-label'?: string", "  studioCopyLayer?: string\n  'aria-label'?: string")
      code = replaceOnce(code, "  'aria-label': ariaLabel", "  studioCopyLayer,\n  'aria-label': ariaLabel")
      return replaceOnce(code, '        aria-label={ariaLabel ?? placeholder}', '        aria-label={ariaLabel ?? placeholder}\n        data-studio-layer={studioCopyLayer}')
    }
    if (path === 'src/themes/presets.ts') {
      // The canvas is offline. Keep the theme's inherited fallback stack.
      return code.replace(/^    fontUrl: 'https:\/\/fonts\.googleapis\.com[^']+'\n/gm, '')
    }
    if (path === 'src/app/chat/sidebar/index.tsx') {
      code = replaceOnce(code, 'const navItems = useSidebarNavItems(contributedNav, interfaceMode, navPrefs)',
        'const rawNavItems = useSidebarNavItems(contributedNav, interfaceMode, navPrefs)\n  const navItems = useStudioNavigation(rawNavItems)')
      code = replaceOnce(code, 'aria-disabled={!isInteractive}\n                    className={cn(',
        'aria-disabled={!isInteractive}\n                    data-studio-layer={`nav.${item.id}`}\n                    aria-label={studioNames[item.id]}\n                    className={cn(')
      // All accessible names derive from the original localized nav copy.
      code = replaceOnce(code, 'const navItems = useStudioNavigation(rawNavItems)',
        'const navItems = useStudioNavigation(rawNavItems)\n  const studioNames = useStudioNavNames(rawNavItems, s.nav)')
      const icon = '<item.icon className="size-4 shrink-0 text-[color-mix(in_srgb,currentColor_72%,transparent)]" />'
      code = replaceOnce(code, icon, `<StudioRowContents id={\`nav.\${item.id}\`} label={s.nav[item.id] ?? item.label} icon={${icon}}>`)
      code = replaceOnce(code, '<NavItemTrailing item={item} />', '</StudioRowContents>\n                    <NavItemTrailing item={item} />')
      return `import { StudioRowContents, useStudioNavigation, useStudioNavNames } from ${source}\n${code}`
    }
    if (path === 'src/app/overlays/overlay-split-layout.tsx') {
      code = replaceOnce(code, '}: OverlayNavItemProps) {\n  return (',
        '}: OverlayNavItemProps) {\n  const studioId = studioSettingsId(id)\n  const studioName = useStudioAriaName(studioId, label)\n  return (')
      code = replaceOnce(code, 'aria-current={current', 'aria-label={studioName}\n      data-studio-layer={studioId}\n      aria-current={current')
      code = replaceOnce(code, '      {Icon && (', '      <StudioRowContents id={studioId} label={label} icon={Icon && (')
      code = replaceOnce(code, '      )}\n      <span className="min-w-0 flex-1 truncate">{label}</span>',
        '      )}>\n      <span className="min-w-0 flex-1 truncate">{label}</span>\n      </StudioRowContents>')
      return `import { studioSettingsId, useStudioAriaName, StudioRowContents } from ${source}\n${code}`
    }
    const instrumented = instrumentSurface(code, `apps/desktop/${path}`, resolve(root, 'src/desktop/source-surface.tsx')).source
    return path === 'src/app/capabilities/scope-selector.tsx'
      ? replaceOnce(instrumented, "label: p.is_default ? 'Hermes (default)' : p.name",
        "label: p.name === 'fenko' ? (p.display_name ?? 'Fenko') : p.is_default ? 'Hermes (default)' : p.name")
      : instrumented
  }
}
const emoji = fromDesktop.resolve('emojibase-data/en/data.json')
await build({
  root: desktop,
  base: './',
  configFile: false,
  plugins: [shimPlugin, react(), tailwind()],
  css: { postcss: { plugins: [] } },
  resolve: {
    dedupe: ['react', 'react-dom', 'react-router', '@tanstack/react-query'],
    alias: {
      'studio:layout-store': resolve(assets, 'components/pane-shell/tree/store.ts'),
      'studio:layout-edit-mode': resolve(assets, 'components/pane-shell/edit-mode.tsx'),
      'studio:live-sync': resolve(assets, 'store/live-sync.ts'),
      'studio:theme-request': resolve(assets, 'themes/request.ts'),
      'studio:browser-stubs': resolve(assets, 'lib/browser-bridge-stubs.ts'),
      '@/debug/dev-only': resolve(assets, 'debug/dev-only.noop.ts'),
      '@': assets,
      '@hermes/plugin-sdk': resolve(assets, 'sdk/index.ts'),
      '@hermes/shared/billing': resolve(source, 'apps/shared/src/billing-types.ts'),
      '@hermes/shared/color': resolve(source, 'apps/shared/src/color.ts'),
      '@hermes/shared': resolve(source, 'apps/shared/src'),
      'driver.js/dist/driver.js.iife.js?raw': `${driver}?raw`,
      'driver.js/dist/driver.js.iife.js': driver
    }
  },
  build: { outDir: output, emptyOutDir: true, chunkSizeWarningLimit: 1500, reportCompressedSize: false }
})
for (const name of ['data.json', 'messages.json', 'shortcodes/emojibase.json']) {
  cpSync(resolve(dirname(emoji), name), resolve(output, 'emojibase/en', name))
}
writeFileSync(resolve(output, 'studio-baseline.json'), JSON.stringify({ baseline }))
console.log(`Prepared the pinned Desktop renderer at ${output}`)
