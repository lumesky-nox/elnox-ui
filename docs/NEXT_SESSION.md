# UI Studio handoff

**Stage:** browser foundation and first end-to-end editing workflow. Studio is independent at `lumesky-nox/elnox-ui` on `main`. Source and audit pins are in [PROVENANCE.md](PROVENANCE.md).

**Verified:** Chromium opened the inherited SidebarMenuButton, navigated, selected a layer without triggering navigation, replaced Capabilities with a Lucide brain, resized and reordered it, and saved. Reload kept the visual edits. Enter in Preview still opened Capabilities. Other paths covered an inherited overlay, nested selection, direct drag/resize, rejection of incompatible drops, recovery after refresh, Save As and SVG rejection/acceptance. The source exporter generated a checked sidebar-only patch at the exact baseline without modifying the checkout.

**Working environment:** `npm ci && npm run dev` under Node 26, then `http://127.0.0.1:5173/`. Browser verification ran on Linux and used the system Chromium with isolated test fixtures. Windows-native or Electron acceptance is separate. All 13 routes have navigation and partial fixtures, and the capability catalog labels incomplete work.

**Next:** replace partial page bodies in capability and profile routes with larger authentic imports behind typed fixture adapters. Bring in the actual transcript and replay the audit's rich tool/approval states. Keep the iframe and component registry. Expand export with individually tested stable bindings and verify exported edits in a disposable packaged Desktop run.

**Resume:** verify branch and status, read the README and provenance, and run `npm test`, `npm run build` and `npm run test:browser`. Keep patches local to separate worktrees. Workspace UI verification renders synthetic data.
