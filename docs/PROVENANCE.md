# Source provenance

| Material | Verified source |
| --- | --- |
| elnox Desktop | [elnox-lab at 1527b04536](https://github.com/lumesky-nox/elnox-lab/tree/1527b04536eaa252f440ee302a81bc7f6ce59211/apps/desktop) |
| Original Hermes line | [Hermes v0.23.6 at a6d60eda2](https://github.com/NousResearch/hermes-agent/tree/a6d60eda2aa6d0bf59189a79647ca8e35600a141/apps/desktop) |
| Routes, classifications and fixture opportunities | [elnox Desktop audit at a2e392cf](https://github.com/lumesky-nox/elnox-lab/tree/a2e392cf5934186c780fc0a1fc556c3c498d2957/docs/internal/desktop-ui-audit) |

- `src/inherited/components/ui/sidebar.tsx` extracts `SidebarMenu`, `SidebarMenuItem`, the original button variants and `SidebarMenuButton` from `apps/desktop/src/components/ui/sidebar.tsx`. The expansion/tooltip bridge is Studio-only.
- `src/inherited/navigation-classes.ts` preserves the normal and active class recipes from `apps/desktop/src/app/chat/sidebar/index.tsx`. Stable item IDs, destinations and English labels are mapped from `nav-items.tsx`, `inbox-nav-badge.tsx`, `routes.ts` and `i18n/en.ts`. The canvas callback runs a local route change. Export changes only presentation and ordering around the existing Desktop callback.
- `src/inherited/components/ui/{button,codicon,input,control}.*`, `src/inherited/app/overlays/overlay-view.tsx`, `src/inherited/app/shell/titlebar-icon.tsx`, and `src/inherited/lib/{utils,escape-layers}.ts` are copied from identically named Desktop `src` paths. Links to native haptics, titlebar geometry, tooltip context and localization use small fixture adapters. Canvas surface variables reproduce the inherited class semantics with browser fixture values.
- `src/inherited/app/overlays/settings-layout.tsx` extracts the split layout, sidebar, main pane and `OverlayNavItem` from `apps/desktop/src/app/overlays/overlay-split-layout.tsx`. Studio adds content and style slots while retaining the inherited activation callback and active row. The nine Settings groups correspond to the audited `settings/constants.ts` config groups. Their record bodies are read-only fixture data.
- `src/routes.json` is extracted from the 13 fixed entries in `apps/desktop/src/app/routes.ts`. `src/audit-catalog.json` derives 168 feature entries and 321 named states from the pinned audit matrices. Editing, data, persistence and preview page content outside the imported components are owned by Studio.

The inherited code retains the original Nous Research copyright in [LICENSE](../LICENSE). No native gateway, installation, credentials, Electron main process or application services are included.

`scripts/prepare-desktop.mjs` builds the current canvas directly from the pinned checkout. It runs the original `src/entry.ts` and `src/main.tsx`, resolves the original assets and theme, and instruments the original sidebar and Settings rows during that build. `src/desktop/` supplies Studio bindings and local responses at the renderer's host boundary. The extracted `src/inherited/` files above belong to the earlier prototype and source exporter. The prepared bundle and any local fixture designs are excluded from Git.

## Icon collections

| Family | Attribution | License |
| --- | --- | --- |
| Lucide | Lucide Contributors | [ISC](https://github.com/lucide-icons/lucide/blob/main/LICENSE) |
| Tabler | Paweł Kuna | [MIT](https://github.com/tabler/tabler-icons/blob/master/LICENSE) |
| Phosphor | Phosphor Icons | [MIT](https://github.com/phosphor-icons/core/blob/main/LICENSE) |
| Material Symbols | Google | [Apache-2.0](https://github.com/google/material-design-icons/blob/master/LICENSE) |
| Heroicons | Refactoring UI Inc | [MIT](https://github.com/tailwindlabs/heroicons/blob/master/LICENSE) |
| Remix Icon | Remix Design | [Apache-2.0 for the pinned Iconify set](https://github.com/cyberalien/RemixIcon/blob/master/License) |
| Codicons | Microsoft | [Codicons license](https://github.com/microsoft/vscode-codicons#license) |

The dependency lock pins the collections. The endpoint loads collections when requested and returns bounded search results. SVG imports accept numeric geometry and safe paint attributes, and are stored as validated shape data. Selected assets alone enter an application patch with collection license, author and source metadata when available. Review applicable notices and the selected asset's rights at distribution.
