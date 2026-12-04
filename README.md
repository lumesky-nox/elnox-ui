# elnox UI Studio

A local browser editor for the inherited elnox Desktop interface. Edit the original Desktop sidebar and Settings navigation while keeping each control's action. Scene data is synthetic. The browser canvas uses an isolated document for the app preview and overlays.

## Start

Install Node.js 26+, npm and Git. These commands work in PowerShell, macOS Terminal and Linux shells.

```sh
git clone https://github.com/lumesky-nox/elnox-ui.git
cd elnox-ui
npm ci
npm run dev
```

Open **http://127.0.0.1:5173/**. If port 5173 is occupied, run `npm run dev -- --port 5174` and use the address printed by Vite. Keep the development server on loopback. The dev command includes the local persistence API. `npm run build` checks TypeScript and packages the two browser entries. Serving only the static build omits the disk API.

## Edit and save

1. In **Edit**, select **Capabilities** in the canvas or Layers.
2. In **Design → Content**, choose **Icon only**, click **Browse**, then search for `brain`. Pick a family and adjust icon width or height.
3. Drag the row within the sidebar. The layer move buttons provide the same structured action. Use the handle to resize the row, or use the Layout and Appearance fields.
4. Click **Save** or press **Ctrl+S**. Save As creates a separately named design. Version history saves named checkpoints and restores a saved revision or the original template into the editor.
5. Refresh and switch to **Preview**. The edited control keeps its accessible name and opens the original route with the simulated backend.

The six Iconify families load from local packages on demand. **Assets** supports favorites, comparison, recent icons and reusable custom SVGs made from small basic shapes. **Showcase** indexes the audited features and state variants, with fixture availability. The page selector lists all 13 audited built-in routes. Route bodies are partial fixtures built around the authentic imported sidebar, Settings navigation, overlay and UI primitives. Native services, credentials, PTYs and real model or tool calls are outside the browser fixture.

Designs and saved revisions live in `.studio/` inside the Studio repository. This directory is ignored by Git. The browser also keeps a recovery draft. Back up a design through **Export → Download design JSON**. Import from the same menu.

## Export a reviewable patch

Download the design JSON. Create a disposable worktree rooted at the pinned lab commit, then generate a patch from the Studio repository.

```sh
git -C ../elnox-lab worktree add --detach ../elnox-preview 1527b04536eaa252f440ee302a81bc7f6ce59211
npm run export:patch -- --design ./elnox-design.json --source ../elnox-preview --out ./navigation.patch
git -C ../elnox-preview apply --check ../elnox-ui/navigation.patch
```

The exporter covers shared sidebar ordering, labels, icon substitutions, dimensions and supported styles. It reports preview-only changes, validates the exact source pin and writes a patch outside the Desktop checkout. Page overrides, arbitrary component moves, visual annotations and Settings edits remain in the portable JSON. Native Electron behavior needs separate verification after applying a reviewed patch.

## Verify

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

The browser suite starts a separate loopback server and scratch design store. Actual browser captures show the [edited Capabilities row](docs/screenshots/studio-preview.png), [icon search](docs/screenshots/studio-icons.png), [icon-only Memory action](docs/screenshots/studio-memory.png), and [Profiles overlay](docs/screenshots/studio-overlay.png). The actual verified flow and outstanding work are in the [handoff](docs/NEXT_SESSION.md). [Source provenance](docs/PROVENANCE.md)
