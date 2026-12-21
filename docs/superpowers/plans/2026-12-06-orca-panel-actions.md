# Orca panel actions — plan

Spec: `docs/superpowers/specs/2026-12-06-orca-panel-actions-design.md`. Branch `orca-panel-actions`. One PR at the end,
one commit per step. Load `test-gates` before writing any test; each new gate is seen red once.

- [x] **P1 Transport and A1 (Rust).** `protocol.rs`: `Act` (tagged, `deny_unknown_fields`, the id and dept checks).
  `server.rs`: `Route::Act`, body ≤ 1 KiB, the answers of D26. `mod.rs`: `set_actor`, `set_actions` (the switch),
  `actions()` for the summary. `main.rs` setup: the actor (`vigil_set`), the switch from `adm.orcaActions` at setup and
  after `settings_save`. Fixtures `act-*.json` and the refused bodies. Tests: `route()` cases (secret, Origin, Host,
  method), 403 while off, a fixture per act parsed, each bad body refused, the actor called once with the act.
- [x] **P2 A2 silence (Rust).** `quiet.rs` `silence`, `silenced_until`, `active` with the mute (pure core with the clock
  passed in, tested: on, off, second click, expiry, window plus mute). Summary `silencedUntil`. Status entry `quiet`.
  Tray tooltip: `tray_tooltip(waiting, silenced_until)`, set when the text changes (tested as text).
- [x] **P3 A4 and A5 (Rust).** `Outside.id` and `open`; the actor resolves `open` from `Live` (`app:` / `web:`) and
  `ci` through `Hub::open_url_for`. Summary `ci` from the lamps (none when off or demo); `publish` takes the lamps.
  Tests: D22's sentinel extended (a sentinel in `cwd`, `branch`, `sha7` never serialized), an unknown id is 404, the
  target kind follows `Session.app`, `failed` masked and capped.
- [x] **P4 Settings switch (UI).** Settings > System > Orca plugin: **Allow actions from the Orca panel**
  (`adm.orcaActions`), with one line on what it allows (the Vigil can shut the PC down). Its test beside the
  existing settings tests.
- [x] **P5 Plugin 0.3.0.** `protocol.mjs`: `act()` builder and check (same rules as Rust, same fixtures), `summaryOf`
  reads `actions`, `silencedUntil`, `outside[].id/open`, `ci`. `bridge.mjs` `panelAct` (POST with the secret, no
  redirect, timeout; answers mapped to `{ ok, error }`). `worker.ts` registers `adm.act`. `panelview.mjs`: the buttons
  per D27, the Vigil confirm (D29), busy and error lines (D33), the Forge section. `panel.mjs`: buttons, the model
  that holds `confirm` and `busy`, `poller.now()` after an act. `panel.css`: the buttons and lamps in the theme.
  Manifest and `PLUGIN_VERSION` 0.3.0. Tests: `protocol.test.mjs`, `bridge.test.mjs`, `panelview.test.mjs`,
  `panel.test.mjs` (no `innerHTML`, a button only for a listed act, confirm survives a redraw and expires).
- [x] **P6 Docs and preview.** `docs/orca-plugin.md` (the tab is no longer read-only: actions, the switch, privacy, the
  "does not change" list), `privacy.md`, plugin README (what it does, files), `DEVELOPMENT.md` (`orcabridge/` row,
  `quiet.rs`), `tools/orca_panel_preview.html` sample data with the buttons and lamps, spec status.
- [x] **P7 Whole suite.** `cargo test`, `cargo clippy`, `cargo fmt --check`, every `ui/*.test.mjs` and
  `orca-plugin/*.test.mjs`, `orca plugin validate orca-plugin`.
- [ ] **P8 Live check (the user approves the plugin update in Orca).** Dev build: Settings > System offers the update
  0.2.0 → 0.3.0; switch on; silence from Orca (the tray tooltip changes), open a lamp's page, arm then cancel the Vigil
  (the tray check follows), open a cloud session if one runs. Switch off: the buttons go within a tick.
- [ ] **P9 PR.** Through the ship Rite, with the checks green.
