# Orca panel — plan

Spec: `docs/superpowers/specs/2026-12-06-orca-panel-design.md`. Branch `orca-panel`. One PR at the end.

- [x] **P0 Probe** (done: F38–F41 in the spec; the panel is a components panel, D24). (nothing committed; asks the user first: the load asks for an approval in Orca). A minimal panel in a
  scratch plugin with its own id `adm-probe`, so the installed `local.administratum` stays as it is; loaded with
  `orca plugin dev load`, removed with `orca plugin dev unload` at the end. Also Q-P4: the bridge's agents against the
  live roster (F37). Answer Q-P1 (timers while hidden), Q-P2 (status bar opens the panel), Q-P3 (`orca plugin
  shot`). Confirm `orca.panels.handle` and `window.orca.plugin.request` on host API 1.10. Findings go in the spec.
- [x] **P1 Summary (Rust).** `orcabridge::summary` (pure: roster + vigil + quiet in, summary out; D21, D22) and
  `publish` from the poll loop; route `GET /orca/summary` in `server.rs`. Tests: the fixture; a sentinel in every path field of a session never reaches the serialized summary (D22, seen red
  by copying `cwd`); `asks` and `title` masked and capped; a session with a handle or a plugin agent never in `outside` (F37); `petitions` by the tray's predicate (moved where both use it); `terminalId` only when valid, the route's auth like the others. `PROTOCOL` stays 1 (D25). Constants gated against `protocol.mjs`.
- [x] **P2 Plugin 0.2.0.** Manifest: `contributes.panels` (`hall`), version 0.2.0 (`PLUGIN_VERSION` follows; the gate
  checks it). Handlers `adm.summary` (GET with the secret; a 404 is "too old for the panel", D25) and `adm.focus` (`terminal.focus`)
  in `bridge.mjs` with injected dependencies; `worker.ts` only registers them with `orca.panels.handle`. `src/panel.tsx`, `src/panelview.mjs` (pure rendering).
  Tests: node for `panelview.mjs` (sections, empty states, order O5 O4 O7, the 404 line; plain strings, no DOM), and the handlers in `bridge.test.mjs`; `orca plugin test` and `orca plugin check` locally.
- [x] **P3 Bundle and docs.** `tauri.conf.json` `bundle.resources` adds the panel files; `the_bundle_ships_a_whole_plugin`
  also follows the manifest's panel `entry` and the page's scripts. Docs: `docs/orca-plugin.md` (the panel),
  `privacy.md` (what the summary carries), `DEVELOPMENT.md`, plugin README, spec status.
- [x] **P4 Live check.** The dev build bundles 0.2.0: Settings > System offers Update 0.1.0 → 0.2.0; the request says
  the panel is new; the user approves; the tab shows in Orca with real sessions; a petition row focuses its terminal.
  This is also the first real update through the Settings button.
- [x] **P5 Whole suite and PR.** (PR #86, merged) `cargo test`, clippy, fmt, every node test, art gate; PR with the checks.
- [ ] **P6 Release 0.20.0** (the user's call): until it ships, the user's Orca may run plugin 0.2.0 against app 0.19.0,
  whose listener has no summary route; the panel says so (D25).

Branch `orca-panel-theme` (one PR): the theme.

- [x] **P7 Banner (O10, O11).** One banner per built-in theme, chosen by the summary's `theme`.
- [x] **P8 Palette.** `look.rs` (`set_orca_palette`, `PALETTE`, `FONTS`, gated against the UI); `chrome.js` sends
  the resolved tokens on start and on each theme change; the plugin checks them again.
- [x] **P9 HTML panel (O12).** `panel/` (page, CSS, layout), `src/panelpoll.mjs`, the fonts; `panel.tsx` removed.
  Antigravity findings F53–F62 applied where accepted. Tests: `panel.test.mjs`, `panelpoll.test.mjs`, the
  rewritten `panelview.test.mjs`, the Trojan Source gate.
- [x] **P10 Docs and preview.** `tools/orca_panel_preview.html`; spec, README, `orca-plugin.md`, DEVELOPMENT,
  privacy.
- [x] **P11 Second reviews.** A design pass and an Antigravity review of the final panel; triage (Q44); applied:
  F70–F99 in the spec.
