# Live Desktop Preview

Studio's **Fixture Preview** mounts the actual pinned Desktop renderer in a browser frame. It uses the inherited layout palette, pane tree, presets, shortcuts and settings components. The fixture substitutes explicit in-memory backend responses. **Live Desktop Preview** reports its admission status and keeps the fixture frame and draft in place.

## Native admission

The latest lab branch points to `1527b04536eaa252f440ee302a81bc7f6ce59211`. Its Windows evidence covers the sandboxed source-installed window, verified launcher and desktop lease, plus separate transport and SQLite lease proofs. The Windows transport still needs to be connected to the canonical authority and restricted preload for the real retained chat session. The sandboxed Windows probe is a separate surface. [Windows run 47364397751](https://github.com/lumesky-nox/elnox-lab/actions/runs/47364397751) · [Lab handoff](https://github.com/lumesky-nox/elnox-lab/blob/1527b04536eaa252f440ee302a81bc7f6ce59211/docs/internal/NEXT_SESSION.md)

The admitted Linux window uses its restricted chat bridge, pins a validated local document and denies navigation, external resources, new windows, downloads and renderer permission grants. The full inherited main has separate storage, migration, singleton, discovery and updater paths. Running it from Studio would fall outside the verified startup contract. The current Linux verification host also refuses creation of an unprivileged user namespace at the UID map. [Ownership contract](https://github.com/lumesky-nox/elnox-lab/blob/1527b04536eaa252f440ee302a81bc7f6ce59211/docs/internal/BOOTSTRAP_OWNERSHIP.md#native-window-and-gateway-handoff)

The next native checkpoint requires a receipt-bound full-renderer startup and a reviewed admission path for the renderer capabilities the layout and settings flows invoke. Start on disposable Windows with the existing enrolled mock provider. Compare the same route, viewport, fonts and theme against the native reference, then exercise the layout template, mode switching, app restart and data isolation. The current verification covers the browser fixture. Native Electron parity, Windows full-renderer activation and persistent native operations remain pending.

## Layout state in the fixture

The canvas observes the inherited layout tree, active preset and layout edit mode. The original Desktop code owns layout persistence in the fixture origin. Studio saves its visual overrides as design revisions. An explicit Studio width or style can affect the resulting view of an inherited pane. Reset that Studio override to inspect the inherited layout by itself. The editor sends no layout writes into a native profile.

The fixture allows the browser to dispatch local form submission events for inherited React handlers, such as naming a layout template. CSP continues to block form navigation and network connections.

## Verification

The Chromium suite selected the inherited Focus layout, named a template through the original layout form, switched Studio modes and preview backends, then reopened the template after reload. The source-copy test exercised double-click editing, empty values, removal and reflow, undo and redo, accessible navigation and dialog activation, save, reload and JSON export.

Run the prepared renderer and verification from Studio using the pinned source checkout.

```sh
npm run prepare:desktop -- /path/to/pinned-lab
npm run build
npm test
npm run test:browser
```

Source patch verification uses the README export command, `git apply --check` and the inherited Desktop renderer TypeScript check in a disposable source checkout. Export reports unsupported scoped or surface-specific edits as preview-only. A shared text replacement targets the reviewed original string and leaves other localized values in place.

Studio defaults to loopback. When an owner-authenticated preview proxy is available, `ELNOX_STUDIO_PREVIEW_ORIGIN` admits its exact HTTPS origin to the Studio design API. The service rejects other origins. The variable does not enable native integration.
