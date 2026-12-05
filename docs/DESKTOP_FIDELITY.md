# Desktop fidelity and fixture coverage

The canvas uses the renderer from elnox-lab commit `1527b04536eaa252f440ee302a81bc7f6ce59211`, with Hermes v0.23.6 lineage. [Pinned Desktop source](https://github.com/lumesky-nox/elnox-lab/tree/1527b04536eaa252f440ee302a81bc7f6ce59211/apps/desktop)

`src/entry.ts` hydrates renderer preferences, then loads `src/main.tsx`. The entry mounts the original router, contributions, app shell, title controls, session sidebar, workspace, Settings rail and overlays. Studio prepares this renderer locally and instruments the sidebar and Settings rows at build time. Element discovery adds selection handles to rendered controls. The canvas sends navigation and selection messages to the editor, and normal activation continues through the component's inherited handler in Preview.

The typed Studio adapter answers selected preload, REST, catalog and gateway requests from memory. The preview provides no Electron process, external services, real models, credentials or filesystem bridge. Unknown and unsupported calls fail locally. The bundle is served from the loopback Studio server under a restrictive content security policy. The renderer shares the Studio origin so it can use browser storage and communicate with its parent. It is shipped only for the pinned trusted source. Studio uses the installed fallback font stack for presets that normally fetch webfonts.

## Coverage

| Surface | Original UI rendered | Fixture state or interaction |
| --- | --- | --- |
| Main shell | Title bar, sidebar, session and bot tabs, navigation, composer and status chrome | Sidebar and app chrome are driven by the original renderer. Platform control changes browser platform glyphs and layout in a fresh frame. |
| Skills | Capability tabs, search, category filters, catalog cards and installed rows | Three synthetic skills and local catalog rows. Remote install, updates and cloud account operations are outside the fixture. |
| Plugins | Original catalog and bundled plugin components | Synthetic catalog and installed-plugin rows, and bundled contributions. Third-party modules and their lifecycle operations lack fixture coverage. |
| Connectors | Managed account availability and local connectors page | Disconnected account and empty local servers. OS and managed connector actions require separate fixtures. |
| Tools | Toolset list, availability and developer-mode controls | Synthetic Files and Web rows. Tool execution remains unavailable. |
| Settings | Original title bar action, overlay, Settings navigation, Memory and Context panels | The Memory and Context views render their schema-backed controls with synthetic values. Config rows keep stable editor IDs from their schema keys. The Showcase opens exact Settings subsections, including Appearance → Theme. Provider login, real config writes and native settings actions remain outside the fixture. |
| Profiles | Original Profiles overlay and persona editor | Three synthetic profiles and read-only sample SOUL content. Durable profile operations remain outside the fixture. |
| Chat | Original transcript, composer and turns | An in-memory fixture conversation accepts typed prompts and emits JSON-RPC start, delta and complete events. Conversation History seeds an example. |
| Scheduled jobs | Job rail, details and run history | One paused fixture job with an empty history. Scheduling and triggering remain unavailable. |
| Agents | Original subagent activity overlay | Empty state. Live subagent graphs and delegated turn replays need additional fixture data. |
| Session Import | Original foreign-session list, source filter and markdown preview | Reads two sample transcripts from memory. Actual file discovery and import remain gated. Opening the overlay while the fixture gateway starts can require using its Retry button. |
| Other fixed routes | The app router mounts original components | Messaging, Inbox, Artifacts, Webhooks, Command Center and Starmap have varying data requirements. Independent interaction tests are pending. |

The Showcase retains the full audit inventory. Feature links retain the available route and Settings subsection. State families with a direct fixture show individual preview buttons and a count. The saved-conversation entry opens the inherited transcript with its seeded messages. Exact state reproduction beyond the verified fixtures above remains pending. Native updater, connector login, device access, window chrome and other Electron-only states require separate verification. Streaming can be triggered by sending a fixture prompt. Disconnection, approval and connection-error presets remain available in the earlier prototype and still need replay fixtures in the inherited renderer.

## Browser comparison

| View | Observed structure |
| --- | --- |
| [Earlier Studio prototype](screenshots/studio-preview.png) | Extracted navigation and visual primitives inside manually assembled fixture pages. Its Capabilities layout and controls differed from the Desktop route. |
| [Pinned renderer standalone](screenshots/pinned-renderer-skills.png) | The actual renderer at the selected source revision with the local fixture host. |
| [Corrected Studio Skills preview](screenshots/studio-authentic-skills.png) | The same renderer and data inside Studio. Chromium compared the sidebar and Skills heading geometry, display, colors, padding and typography at the same viewport size. |
| [Profiles in Studio](screenshots/studio-authentic-profiles.png) and [fixture chat](screenshots/studio-authentic-chat.png) | Original overlay and transcript in the canvas. Studio controls are in the outer page. |

The screenshot referenced in the brief was optional and unavailable. The standalone pinned renderer provides the comparison reference. The comparison covers browser rendering. Native Electron presentation, other platforms and the remaining audited variants are unverified.

## Verification

The pinned build, Studio TypeScript/Vite build, 5 Node tests and 10 Chromium tests passed. The browser regression suite verified original navigation and rendered-page links, a saved icon-only navigation control that retains its accessible name and action, a real Skills details dialog and Settings overlay, an audited Settings deep link, a styled Memory field, a restored fixture transcript, synthetic Session Import browsing, and an inherited chat turn handled by the fixture gateway. Tests use a scratch design store.
