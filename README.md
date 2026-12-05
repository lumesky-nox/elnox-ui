# elnox UI Studio

A local browser editor for the inherited elnox Desktop interface. The canvas runs the pinned Desktop React renderer with local fixture data. Edit the original navigation or select controls in the rendered pages. The Studio toolbar, Layers and Properties stay outside the application frame.

## Start

Install Node.js 26+, npm and Git. These commands work in PowerShell, macOS Terminal and Linux shells.

```sh
git clone https://github.com/lumesky-nox/elnox-ui.git
cd elnox-ui
npm ci
git clone --no-checkout https://github.com/lumesky-nox/elnox-lab.git ../elnox-desktop-source
git -C ../elnox-desktop-source checkout --detach 1527b04536eaa252f440ee302a81bc7f6ce59211
cd ../elnox-desktop-source
npx --yes pnpm@12.15.0 install --frozen-lockfile --ignore-scripts --filter hermes...
cd ../elnox-ui
npm run prepare:desktop
npm run dev
```

Open **http://127.0.0.1:5173/**. If port 5173 is occupied, run `npm run dev -- --port 5174` and use the address printed by Vite. If you already have a clean source checkout at the pin, pass it to `npm run prepare:desktop -- /path/to/checkout`. Re-run preparation after editing the fixture or renderer bindings. The compiled renderer is generated under `.studio/desktop`. Keep the development server on loopback. The dev command includes the local persistence API. `npm run build` checks TypeScript and packages the two browser entries. Serving only the static build omits the disk API.

## Edit and save

1. In **Edit**, select **Capabilities** in the canvas or Layers.
2. In **Design → Content**, choose **Icon only**, click **Browse**, then search for `brain`. Pick a family and adjust icon width or height.
3. Drag a layer to offset it from its original position. The layer move buttons still change sidebar order. Use the handle for size, or use the Position, Layout and Appearance fields.
4. Click **Save** or press **Ctrl+S**. Save As creates a separately named design. Version history saves named checkpoints and restores a saved revision or the original template into the editor.
5. Refresh and switch to **Preview**. The edited control keeps its accessible name and opens the original route with the simulated backend.

To edit the original **Files** tab, select the populated fixture, open **Design review** in Preview and choose **Layout editor → Focus → Done**. In Edit, double-click **Files** to rename its label. Alt-click the label to select the whole tab, then browse Assets to add a folder icon. The tab continues to activate the read-only fixture workspace in Preview.

In **Layers**, select a navigation element and use **Edit Element** or **Open Page for Editing**. **Rendered page** lists selectable elements in a hierarchy. Breadcrumbs lead to the parent. Alt-click a label or icon to select its owning control. Right-click for visibility and reset actions. Arrow keys nudge and Shift+Arrow moves by eight pixels. For layout or color changes to available CSS-backed controls, use **Properties**. In **Preview**, click directly in Desktop to navigate, switch tabs, work with overlays and use the composer. The Studio Page selector is optional.

**Assets** includes six local Iconify collections, favorites, comparison, recent icons and reusable custom SVGs. **Showcase** indexes 168 audited feature families and 321 named states. Entries with a supported destination can open the corresponding inherited page. The [coverage ledger](docs/DESKTOP_FIDELITY.md) records which interactions and data states are available. The earlier Studio prototype remains available at `/?prototype=1` with its original fixtures.

Designs and saved revisions live in `.studio/` inside the Studio repository. This directory is ignored by Git. The browser also keeps a recovery draft. Back up a design through **Export → Download design JSON**. Import from the same menu.

## Export a reviewable patch

Download the design JSON. Create a disposable worktree rooted at the pinned lab commit, then generate a patch from the Studio repository.

```sh
git -C ../elnox-lab worktree add --detach ../elnox-preview 1527b04536eaa252f440ee302a81bc7f6ce59211
npm run export:patch -- --design ./elnox-design.json --source ../elnox-preview --out ./navigation.patch
git -C ../elnox-preview apply --check ../elnox-ui/navigation.patch
```

The exporter covers shared sidebar ordering and supported source-bound changes, including Files and the Settings titlebar control. It validates the exact source pin, checks patch applicability and reports preview-only changes. Page overrides, Studio annotations and runtime-only layers stay in the design JSON. Native Electron behavior needs separate verification after applying a reviewed patch.

## Verify

```sh
npm test
npm run build
npx playwright install chromium
npm run prepare:desktop
npm run test:browser
```

The test runner starts a separate loopback server and scratch design store. The inherited-renderer suite needs the prepared bundle. [Browser captures and coverage](docs/DESKTOP_FIDELITY.md) · [Handoff](docs/NEXT_SESSION.md) · [Source provenance](docs/PROVENANCE.md)

## Edit inherited text

In **Edit**, select bound copy and use **Properties → Text**, or double-click it on the canvas and press **Ctrl+Enter** to commit. The Text panel accepts empty and multiline values. **Hide text** keeps the component and its layout box. **Remove text element** is available for approved standalone copy and lets its section reflow. Delete and Backspace remove optional text and hide required labels. Use Undo or Reset to restore the original. For live input, shortcuts and layout controls, switch to **Preview**.

Source bindings include eligible static JSX labels, the Files pane tab, sidebar and Settings navigation labels, the Skills and Plugins discovery headings, catalog helper text, the Connectors action label, Session Import heading, helper and search placeholder, and titles for Profiles, Scheduled jobs and the layout palette. Dynamic records and transcript data remain fixture content. Shared copy edits at reviewed source anchors can be exported. Page overrides, unbound text and Settings overlay navigation label changes stay in the design. The Text panel identifies export availability.

The preview backend switch keeps **Fixture Preview** and **Live Desktop Preview** distinct. [Native admission and layout persistence](docs/LIVE_PREVIEW.md)
