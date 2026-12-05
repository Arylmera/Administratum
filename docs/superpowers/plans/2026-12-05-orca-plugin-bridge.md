# Orca plugin bridge — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> This is the phase plan. Before a phase starts, expand its tasks into test-first steps (exact code, exact
> commands) in this file, then run them.

**Goal:** An Orca plugin in `orca-plugin/` pushes Orca's agent and workspace events to Administratum and runs
focus and screen read for it (answers stay on the CLI, D13), over a loopback-only listener. Without the plugin, nothing changes.

**Architecture:** A new backend module `src-tauri/src/orcabridge/` (listener on `127.0.0.1`, protocol, pure state),
a port in `orca.rs` with two implementations (`Cli`, today's code, and `Plugin`), and a trusted-worker Orca
plugin whose protocol code is plain `.mjs`, tested by `node` in CI.

**Tech stack:** Rust (Tauri backend; std `net`, `serde_json`, no new dependency expected), plain ES modules,
TypeScript for the worker entry (Orca transpiles it, no build step), node `assert` scripts.

**Spec:** `docs/superpowers/specs/2026-12-05-orca-plugin-bridge-design.md`. Read it first: decisions D1–D10 and
findings F7–F18 are the reference for every value below.

## Global constraints

- The listener binds `127.0.0.1` only (D8). A test proves it refuses a non-loopback bind and an `Origin` header.
- The secret never reaches a log, an event, the status store or the UI (D7). A test greps the log after a run.
- Administratum never runs `orca plugin install|enable|--approve` (D10).
- The CLI path keeps working, unchanged, when the plugin is not connected (D4). Its existing tests stay green.
- Safety checks of an answer stay in Rust and run for both ports: handle shape, `registry/prompt.rs` parser on the
  screen just read, petition episode check. The plugin's checks come on top, never instead.
- One writer per value:
  - the protocol version: `orca-plugin/src/protocol.mjs` exports it, and a Rust test reads that file;
  - the plugin version: `orca-plugin.json` is its only writer, independent of the app (D11); the protocol number
    carries compatibility;
  - the message shapes: fixtures in `orca-plugin/fixtures/*.json`, read by both the Rust and the node tests.
- Every new gate is shown failing once (perturb, see red, restore).
- `orca plugin test` needs Orca, so CI cannot run it. Named gap: the worker's Orca-facing code is covered by
  `orca plugin test` run locally before each release of the plugin, and by the P5 live check. CI covers the
  protocol (`.mjs`) and the Rust side.

## Phases

| Phase | Result | Depends on |
|---|---|---|
| P0 | Open spike points closed, written into the spec | — |
| P1 | Loopback listener, discovery keys, protocol, events stored (no UI change) | P0 |
| P2 | Plugin v1: forwarder, status bar, reconnect; events reach `OrcaState` live | P1 |
| P3 | Roster merge: instant waiting, outcome, terminal fill, staleness | P2 |
| P4 | Commands: `OrcaPort`, long-poll, focus and read through the plugin, CLI fallback | P3 |
| P5 | Settings > Integrations, docs, live end-to-end check, release | P4 |
| P6 | Later: chat-session answers (D6), SSH hosts (D5), outcome animations, workspace scribes | P5 |

Each phase ends with: `cargo test`, `cargo clippy -D warnings`, the node checks, a commit on the feature branch.
P1–P5 ship as one PR, or one PR per phase if a phase grows large; the decision is taken when P1 is expanded.

---

## P0 — close the spike

Scratch plugin: the session scratchpad `adm-spike/` (not in the repo). P0 commits the spec's findings (F16, F18,
F21–F25) and the fixtures. Done on 2026-12-05. P0.4 ended on F26: `sendText` refused outside the active worktree; D13 settled: answers stay on the CLI.

- [x] **P0.1 Handle equality (F16).** Start a throwaway `claude` in an Orca terminal; compare the plugin's
  `terminalId`, `orca terminal list --json`, and the process's `ORCA_TERMINAL_HANDLE` (read as `poller.rs` reads
  it). Record the result in the spec.
- [x] **P0.2 Keep-alive (F17).** With the status-bar item, disable then enable the plugin, fire no event, and wait
  60 s: `orca plugin list` must show `running`. Then remove the item and repeat: it must stay `idle`. Both
  directions recorded.
- [x] **P0.3 Long-poll survival.** In the spike worker, hold a `fetch` open for 25 s against a local listener, in a
  loop, for 10 minutes. Record any timeout Orca imposes on a worker.
- [x] **P0.4 Answer by `terminal.sendText`.** Needs `terminal:send` and `workspace:write`, so a new approval:
  ask the user first. On a throwaway agent's own permission dialog for a harmless write in the scratchpad, send the
  digit `3` (No) with no Enter. Check the dialog closes as with the CLI. Never `1` or `2`.
- [x] **P0.5 Antigravity.** If `agy` is installed: does Orca emit `waiting` or `blocked` for an `agy` terminal at
  its "Run this command?" card? Capture `terminal.read` there and check it against `registry::parse_agy_prompt`.
  Otherwise note "not checked", and keep the spec's `agy` fallback rule.
- [x] **P0.6 Chat-native answer (D6).** Search the host API and CLI of the installed Orca for any way to answer a
  chat session's permission dialog. Record the result. If none: draft the feature request text for Orca and ask
  the user before sending it anywhere.
- [x] **P0.7 Fixtures.** Save the observed payloads (agent event per state, `agents.list`, `workspace.list`),
  ids and paths replaced by placeholders, as the first `orca-plugin/fixtures/`. On **one** dialog, take both
  `terminal.read` (plugin) and `orca terminal read --screen` (CLI): this pair settles F18 and feeds P4.4.
- [x] **P0.8 Clean up the spike.** `orca plugin dev unload <scratchpad>/adm-spike`, stop any probe listener,
  close any probe terminal. `orca plugin list` shows no `adm-spike`. Delete the captured screens in the scratchpad.
- [x] **P0.9 Install source.** Check whether `orca plugin install` takes a repo subfolder (a GitHub tree page URL
  of `orca-plugin/`, or `owner/repo` with the manifest below the root). If not, plan a release artifact for the
  plugin folder in P5.3. Trap: without a ref, `orca plugin install owner/repo` takes the newest `vX.Y.Z` tag, which
  in this repo is an app release, so the install would follow app releases and ask for a new approval each time
  (F20). The install command must pin the plugin's own ref (a plugin tag such as `orca-plugin-v0.1.0`, or a commit).

## P1 — listener, discovery, protocol (backend only)

Done on branch `orca-bridge-p1`. As built: the secret is `remote::new_token` (128 bits); the long-poll is already
held 25 s (P4 adds the command queue); the listener ends each connection with a write shutdown and a drain (F27);
the docs rows (`DEVELOPMENT.md`, `privacy.md`) came with the code, not in P5.

Files: create `src-tauri/src/orcabridge/{mod,protocol,server,state}.rs`, `orca-plugin/src/protocol.mjs`,
`orca-plugin/fixtures/`; modify `src-tauri/src/main.rs` (start, wiring), `src-tauri/src/settings.rs` (the two
keys), `src-tauri/src/status.rs` (entry `orca plugin`).

- [x] **P1.1 Protocol.** `protocol.mjs`: `PROTOCOL = 1`, builders for `hello`, `events`, `result`, the validator
  for `Command` (spec, "Command checks"). Node test `orca-plugin/protocol.test.mjs` over the fixtures, included in
  CI's node loop. `protocol.rs`: the same shapes, `deny_unknown_fields`, length caps; Rust test that parses every
  fixture and reads `PROTOCOL` from `protocol.mjs`.
- [x] **P1.2 Discovery keys.** `bridge.port` (default 7771) and `bridge.secret` (`remote::new_token`:
  128 bits, 32 hex characters). Written once if absent, kept on every later start.
  `settings.rs`: the backend-key prefix becomes a list, `remote.` and `bridge.` (D12, F19). Tests: absent →
  written; present → unchanged; a UI save keeps both and cannot forge them; `settings_load` and
  `GET /api/settings_load` never return `bridge.secret` (show red once by removing `bridge.` from the list).
- [x] **P1.3 Listener.** Bound to `127.0.0.1:<port>`. Peer, `Host`, `Origin`, secret, size and connection limits
  as the spec says. Reuse `remote/mod.rs` parsing only if it moves without a behaviour change there (its tests
  stay green untouched); otherwise its own parser. Tests: each refusal (non-loopback peer, `Origin` present, bad
  `Host`, wrong secret, body over 64 KiB, unknown field) with its status code; a valid `hello` accepted; a
  protocol mismatch answered `accepted: false`.
- [x] **P1.4 State.** `state.rs`, pure: apply events (effective state per F12, dedup per F13), keep the last per
  `sessionId`, connection clock (connected while a long-poll is held or ended < 35 s ago). Tests over the fixtures
  with an injected clock.
- [x] **P1.5 Port in use.** `Server::start` on a taken port fails with an error naming `127.0.0.1:<port>`
  (`a_taken_port_is_an_error_naming_it`); `start_saved` reports it as the `orca plugin` status entry's error.
- [x] **P1.6 Secret hygiene gate.** As built: no response ever echoes what a request carried (`the_secret_is_never_echoed`,
  shown red once by echoing the headers), the status messages hold no secret (`describe`, and the port error), and
  `bridge.*` never reaches the UI or the LAN view (`bridge_keys_are_backend_keys`, shown red once). The bridge logs
  no request at all, so there is no log line to check.

## P2 — the plugin v1 (events only)

Files: create `orca-plugin/orca-plugin.json`, `orca-plugin/src/worker.ts`, `orca-plugin/README.md`,
`orca-plugin/src/worker.test.ts` (run by `orca plugin test`, local only).

- [x] **P2.1 Manifest.** Capabilities, events and the status-bar item `adm` from the spec. `orca plugin validate
  orca-plugin` is green. Plugin version `0.1.0`, its own (D11).
- [x] **P2.2 Discovery and hello.** Read `settings.json` from the config folder (same rule as `tools/adm.mjs`);
  retry with back-off when it or the keys are absent; re-read on 401. Status-bar text per state.
- [x] **P2.3 Forwarder.** `agent.status.changed` → effective state (F12) → dedup (F13) → batch (at most 50, sent
  at most every 100 ms). Only `hostId: local` workspaces (D5). `snapshot` after `hello` and each reconnect.
  `workspace.created`, `workspace.removed`, `workspace.focus` (with path from `workspace.list`).
- [x] **P2.4 Worker tests.** `mountWorker` with a mock host: dedup, batching, the local-host filter, the 401
  re-read, the back-off. Run with `orca plugin test orca-plugin`, output kept in the PR.
  Done as two layers: the logic in `src/bridge.mjs`, tested by `orca-plugin/bridge.test.mjs` in plain node (CI,
  each gate shown red by a mutation); the wiring in `src/worker.test.ts` with `mountWorker`, a throwaway
  `settings.json` and a throwaway listener (local only, shown red twice: the agent handler unwired, a capability
  removed).
- [x] **P2.5 Live check.** `orca plugin dev load orca-plugin` (approval by the user, D10), Administratum running from
  `tauri dev`: events from a throwaway terminal agent appear in `OrcaState` (a debug line, removed before commit, or
  the status entry's counter).
  Done 2026-12-05 with the status entry's counter (`connected: plugin 0.1.0, Orca api 1.10; N agents, M worktrees`):
  the dev build held 127.0.0.1:7771; after the approval the plugin connected in 18 s; a rebuild restarted the app and
  the plugin reconnected 12 s later by its back-off, with a snapshot of 2 agents; a throwaway `claude` terminal
  raised the count to 3 within seconds. The plugin logged one line, during the restart.

## P3 — roster merge

Files: modify `src-tauri/src/main.rs` (poll loop merge), `src-tauri/src/registry/mod.rs` or the `Session` type
(`orcaOutcome`), `src-tauri/src/chronicle/` (outcome detail on `turn-end`).

Settled by P3.0 (D17, F32–F35): the files decide every status, so P3.1's waiting half and P3.2 were dropped, and the
outcome has no Chronicon event to join. Done 2026-12-05: `orcabridge::merge`, `Session.orcaOutcome`, the terminal
fill; each guard shown red by a mutation; live, a chat session going idle showed `orcaOutcome: success`.

- [x] **P3.0 Settle the waiting rule.** Read how `registry/tail.rs` tells "a tool runs long" from "waits on a
  permission". Choose between the "files or plugin" rule and the per-kind rule (spec, "Merge into the roster"), and
  write the choice into the spec.
- [x] **P3.1 Join** (waiting dropped, D17). Implement the rule of P3.0. Join on `sessionId`, then `terminalId` = `Session.orca`.
  Tests: each source alone, both, a stale plugin state ignored, the second join key. The petition text still comes
  from the files.
- [-] **P3.2 Episode rule.** Dropped: the plugin raises no wait (D17). The tracker's one-notification-per-episode rule holds when the plugin raises waiting
  before the files do, and when the files confirm it a tick later: one toast, not two. Test.
- [x] **P3.3 Outcome** (session only, F35). `Session.orcaOutcome` and the Chronicon `turn-end` detail. Older day files still load
  (`serde(default)`). Test.
- [x] **P3.4 Terminal fill.** `Session.orca` from the plugin's `terminalId` when the process gave none. Test.
- [x] **P3.5 UI contract.** `ui/` reads the roster unchanged; `node` UI tests stay green. No visual change in P3.

## P4 — commands through the plugin

Files: modify `src-tauri/src/orca.rs` (port), `src-tauri/src/orcabridge/{server,state}.rs` (queue, long-poll,
results), `orca-plugin/src/worker.ts` (command loop).

D13 is settled: answers stay on the CLI. The plugin runs `focus` and `read` only and has no `terminal:send`.

- [x] **P4.1 Port.** Built as two functions, not a trait: `orcabridge::focus` and `orcabridge::screen` answer
  None when the plugin cannot, and `orca.rs` then runs today's CLI code, unchanged. `trait OrcaPort { focus, read_screen }`; `Cli` holds today's code, moved without change; its
  tests stay green. `peek_petition` and `open_session` call the port chosen per call: `Plugin` when connected,
  else `Cli`. `answer_petition` reads the screen through the port, then types the digit through the CLI, as today.
- [x] **P4.2a Orphan polls.** A worker that dies or restarts leaves its held poll counted for up to 25 s, then
  the 35 s grace: about a minute of "connected" with nobody there, and restarts stack held polls toward the 8
  connections. Make the newest poll replace the older ones (the older ones answer 204 at once), and test it.
- [x] **P4.2 Long-poll and queue.** (`orcabridge/commands.rs`; a plugin error falls back to the CLI too.) `GET /orca/next` holds up to 25 s; one command per answer; a result matched by
  `id`; 3 s without a result fails that action, which then runs once through `Cli`. Tests with an injected clock and
  a recording `Cli` stub: delivery, timeout, fallback, a second long-poll replacing the first.
- [x] **P4.3 Plugin command runner.** Validation by `protocol.mjs` (kinds `focus` and `read` only, `terminalId`
  shape), then `terminal.focus`, `terminal.read`. Node tests for the validator (each refusal shown red once, an
  `answer` kind among them), `orca plugin test` for the runner.
- [x] **P4.4 Screen parity.** The `terminal.read` fixture of P0.7 goes through `registry/prompt.rs` (and
  `parse_agy_prompt` if P0.5 captured one) and gives the same `Prompt` as the CLI's `--screen` fixture of the same
  dialog. Test.
- [x] **P4.5 Live answer check.** The user answered **No** from the dev widget on a throwaway Write dialog with the\n  plugin connected (2026-12-05): the dialog closed, no file was written, the Chronicon logged `petition-answered`.\n  The plugin-off half was covered by the B peek below (the CLI fallback, live). Screen read checked live 2026-12-05 by an A/B on the app's child processes: with
  the plugin connected, two peeks of a throwaway dialog took 40 and 31 ms and started no `orca.exe`; a peek of an
  unknown terminal got the plugin's `not_found`, fell back to the CLI and started one (532 ms). On a throwaway agent's harmless dialog, answer **No** from the widget with the plugin
  connected (screen read by the plugin, digit by the CLI); then disable the plugin and answer **No** again (both
  by the CLI). Both close the dialog. Never approve a real petition on the user's behalf.

## P5 — settings, docs, release

- [x] **P5.1 Settings > Integrations.** The `orca plugin` entry: connected / not connected / protocol mismatch, the
  plugin version, and the install command when absent. Done in Settings > Status (legend *Integrations*): the entry
  already said connected / not connected / protocol mismatch; it now adds the install command with the bundled
  folder (Q22 a). Backend text, tested in `orcabridge`; the UI renders entries unchanged, its tests green.
- [x] **P5.2 Docs (same change).** `README.md` (supported-agents row, the "installs no hooks" sentence),
  `docs/privacy.md` (listener, secret, what the plugin reads and sends, the answer path), `docs/DEVELOPMENT.md`
  (`orcabridge/` row, `orca.rs` row, tests table), new `docs/orca-plugin.md` (install, approval, protocol,
  troubleshooting), `docs/README.md` index.
- [x] **P5.3 Release.** The plugin keeps its own version (D11); the install source follows P0.9. Release notes say
  the plugin is optional, how to install it, and that a new plugin version needs a new approval in Orca (F20).
  Install source (user, Q22 a): the app's bundle ships the plugin's runtime files. The release notes are generated
  from PR titles at release time; their text is drafted in PR #83's description.
- [x] **P5.4 Whole suite.** `cargo test`, `cargo clippy --all-targets -D warnings`, every `ui/*.test.mjs`,
  `orca-plugin/protocol.test.mjs`, `node tools/art_gate.mjs`, and `orca plugin test orca-plugin` locally. Output
  in the PR.

## P6 — later (each its own spec)

- D6: answering chat-native sessions, depending on P0.6.
- D5: sessions on SSH hosts and paired Orca servers as Orca-only scribes.
- Outcome in the scene (a scribe's reaction to `success` / `failure`).
- Workspace lifecycle in the scene (a scribe enters on `workspace.created`), focused workspace highlight.
- `orca reference list` on the card (tickets, PRs).
- Secret rotation, only if the endpoint ever leaves loopback (D7).

## Risks

| Code | Risk | Mitigation |
|---|---|---|
| R5 | Orca changes event shapes or the host API between versions | `engines.orca` floor; `host.has` before newer calls; protocol `hello` with `orcaVersion`; the CLI fallback |
| R6 | The worker is stopped by Orca (crash, update, disable) | Connection clock (35 s) and the CLI fallback; status-bar state |
| R7 | Double toast when the plugin and the files both see one wait | P3.2 episode test |
| R8 | A local process reads `settings.json` and drives the listener | Accepted under D7 (same user, same trust as `remote.token`); written in `privacy.md` |
| R9 | `terminal.read` content drifts from `--screen` in a future Orca | P4.4 parity test on fixtures; the parser refuses what it does not recognise, so the answer path fails closed |
