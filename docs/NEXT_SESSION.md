# UI Studio handoff

**Current stage** Full pinned Desktop renderer mounted in the Studio canvas. Work belongs in `lumesky-nox/elnox-ui` on `main`. Desktop source remains pinned at `1527b04536eaa252f440ee302a81bc7f6ce59211`. [Source provenance](PROVENANCE.md)

**Completed** Generated the inherited renderer from its real entry point with the Studio fixture bridge. Added rendered layers and page destinations for inherited navigation. Chromium exercised Capabilities, Settings, Profiles, Scheduled Jobs, Agents, a fixture response through the inherited composer, and a saved sidebar edit that retained its original action. The earlier Studio prototype and patch exporter still have separate regression coverage. [Coverage and captures](DESKTOP_FIDELITY.md)

**Pending** Add state replay fixtures for approval cards, connector and plugin details, scheduled-job histories and live subagent graphs. Bind stable IDs for more panels where upstream exposes a route or tour marker. Verify more overlay interactions and map additional editable properties to source export only when they have stable anchors. Individual Showcase states beyond covered fixtures and native Electron presentation remain unverified.

**Resume** Inspect Git status and the latest Studio commit before editing. Run `npm ci` from Studio, then `npm run prepare:desktop -- PATH_TO_PINNED_CHECKOUT`. Run `npm test`, `npm run build` and `npm run test:browser`. Set `ELNOX_TEST_CHROME` to an installed Chromium path if using the system browser. Open Studio on the loopback Vite address. Rebuild the prepared renderer after changing fixture bindings. Use a separate disposable checkout for source patch verification.
