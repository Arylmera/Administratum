# Orca plugin bridge — design

An Orca plugin, shipped in this repo, becomes Administratum's adapter to Orca. It pushes Orca's own agent and
workspace events to Administratum over a loopback-only listener. It also runs two of the terminal actions that
`src-tauri/src/orca.rs` runs today through the Orca CLI: focus a terminal and read its screen. Answering a
permission dialog stays on the CLI (D13). Without the plugin, the CLI path stays as it is.

**Status: P1 built (listener, protocol, state); P2 built and checked live (the plugin v1, events only); P3 built (outcome and terminal on the roster, D17); P4 built and checked live (focus and screen read through the plugin); P5 built (bundled plugin, install command, docs: `docs/orca-plugin.md`); install and update from Settings built (D10 revised, F36).** Plan: `docs/superpowers/plans/2026-12-05-orca-plugin-bridge.md`.
Spike done on 2026-12-05 against Orca 1.4.291 (host API 1.10), Windows 11. The findings below are observed, not
documented, unless marked otherwise.

## Why

Today Administratum learns everything from the agents' own files, and reaches Orca only through its CLI:

- `poller.rs` reads `ORCA_TERMINAL_HANDLE` from each `claude` and `agy` process.
- `orca.rs` runs `orca terminal switch | read --screen | send`. Each call takes up to 3 s, and the card peeks
  every 3 s.

Orca already knows things the files cannot say, or say late:

- the exact moment an agent in a terminal starts to wait for a person (F15: about 0.2 s after the tool call);
- the outcome of a turn (`success`, `failure`, `cancellation`, `interruption`…);
- when a worktree workspace is created or removed, and which workspace has the focus.

## Decisions

| Code | Decision |
|---|---|
| **D1** | Adapter: the plugin sends events in, and runs focus and screen read for Administratum (answers: D13). |
| **D2** | The plugin lives in this repo, under `orca-plugin/`, versioned and released with the app. |
| **D3** | Transport: HTTP on loopback. The plugin is the client; Administratum is the server. |
| **D4** | Without the plugin (absent, disabled, disconnected), Administratum uses today's CLI path, unchanged. |
| **D5** | v1 is local only: sessions on SSH hosts or paired Orca servers are out of scope. |
| **D6** | Investigate how to answer a chat-native Orca session (no terminal). v1 shows it, without answer buttons. |
| **D7** | A fixed shared secret, generated once. Rotation only if the endpoint ever leaves loopback. |
| **D8** | Its own listener, bound to `127.0.0.1` only, whatever the LAN remote view setting is. |
| **D9** | Commands reach the plugin by long-poll: the worker holds `GET /orca/next` open. |
| **D10** | *(revised 2026-12-06, user Q27 "O1")* Settings > System > Orca plugin installs and updates the bundled plugin on the user's click. Administratum runs `orca plugin install <bundled folder> --json`, shows Orca's approval request in Orca's words, and passes `--approve <fingerprint>` only when the user clicks **Approve**, with the fingerprint shown, once per version. It never installs another folder and never approves without that click. *Was:* Administratum never installs or approves the plugin. |
| **D11** | The plugin has its own version, bumped only when the plugin changes (F20: each version needs a new approval). Compatibility rides on the protocol number in `hello`, not on the app version. |
| **D12** | The bridge keys are backend keys: `settings::public` and `merge_ui` treat them as they treat `remote.*` (F19). |
| **D17** | The files decide every status, waiting included, as before the plugin (user, 2026-12-05, Q19 a; F32–F34). The plugin only adds what the files lack: the outcome of a turn and a missing terminal handle. When it is off, nothing changes. |
| **D13** | Answers stay on the Orca CLI (user, 2026-12-05). The plugin does events, focus and screen read, and has no `terminal:send` (F26: the worker cannot type outside the focused workspace; bringing it to the front would steal the user's focus). |

D8 follows from D7. The remote server binds `0.0.0.0` while the LAN view is on (`docs/remote-api.md`), so a route
added there would be reachable from the LAN with a fixed secret. A second listener on `127.0.0.1` keeps
"loopback only" true by construction.

Limit of D7: loopback stops the network, not other processes of the same user. The secret stops a local process
that has not read `settings.json`, and a web page (see "Listener").

## What Orca gives a plugin (spike, Orca 1.4.291)

- **F7** A `trusted-worker` worker can write files (`node:fs`). Node v24.
- **F8** A worker can call `http://127.0.0.1:<port>` with `fetch`. A panel cannot: panels have no network.
- **F9** `agents.list` gives each agent's `sessionId`. For Claude Code it is the Claude session id, the same id as in
  `~/.claude/sessions/*.json`. This is the join key.
- **F10** `workspace.list` with `includeStatus` gives every workspace on every host: id, project, path, branch,
  `hostId` (`local`, `ssh:…`, `runtime:…`).
- **F11** A chat-native session (Orca's own chat view) has `terminalId: null`.
- **F12** For a chat-native session, the top-level `state` stays `working` while `mainAgent.state` goes to `done`
  with `outcome: "success"`. Read `mainAgent` first.
- **F13** Orca sends the same state 2 to 4 times in a row. Deduplicate on
  (`sessionId`, effective state, `stateStartedAt`).
- **F14** A chat-native session waiting on the user (a question dialog) did not report `waiting`.
- **F15** A Claude Code agent in an Orca terminal reports `waiting` about 0.2 s after a tool call that needs
  permission. The top-level `state` and `mainAgent.state` agree there.
- **F16** The `terminalId` in events and in `terminal.list` is the CLI's terminal handle (`term_<uuid>`), and a
  terminal's `ORCA_TERMINAL_HANDLE` is that same handle (P0.1: a probe terminal printed its own handle). So
  `terminalId` = `Session.orca`.
- **F17** A worker whose plugin has a `contributes.statusBarItems` entry started again by itself after a restart.
  The host API says such a worker is "kept running while it stays enabled". This keeps the long-poll alive.
- **F18** `terminal.read` while the permission dialog is up returns `{ lines: string[], truncated: false }`. Its
  last lines are the rendered dialog: `Do you want to create probe2.txt?`, `❯ 1. Yes`, `2. Yes, and …`, `3. No`,
  `Esc to cancel · Tab to amend`. Verified in P0.7: on one dialog, `terminal.read` and `orca terminal read
  --screen` (its `tail`) give the same non-empty lines, the dialog included (fixtures `terminal-read-dialog.json`,
  `cli-screen-dialog.json`).
- **F19** `settings::public` hides only the keys that start with `remote.` from the UI and the LAN view
  (`settings_load`, `GET /api/settings_load`), and `settings::merge_ui` keeps only those keys from a UI save. A key
  with another prefix goes to the webview and to paired LAN clients, and a UI save can drop or forge it.
- **F20** An Orca approval is bound to the plugin's version, files and access (`orca plugin install --help`). A new
  plugin version needs a new approval, even with the same capabilities.
- The first event of a new terminal agent can carry `sessionId: null`. Later events carry it.
- **F21** (P0.5) Orca reports an Antigravity (`agy`) terminal: `working` and `done`, with a `sessionId`, but no
  `mainAgent` (fixture `agent-agy-terminal.json`). Whether it reports `waiting` at `agy`'s permission card is not
  observed: `agy` runs in auto mode on the test machine and asked no permission. The spec's `agy` fallback rule
  stays.
- **F22** (P0.6) Nothing answers the permission dialog of a chat-native session: not host API 1.10, not the CLI.
  The hook `agent.tool.before` (Claude Code in an Orca terminal only) can refuse a tool call or change its input
  before it runs, but "the person is still asked as usual": it cannot approve. `workspace.list` with
  `includeStatus` gives a per-workspace `status.state` that includes `permission`.
- **F23** (P0.9) `orca plugin install` does not take a repo subfolder: a GitHub tree URL of a subfolder fails with
  `plugin_not_found` (the path is read as a ref name). A subfolder installs through a catalog entry
  (`orca plugin release-entry` prints its `source.path`), or from a local folder path.
- **F24** (P0.2) The keep-alive by a status-bar item has no clean negative test while other agents run: their events
  start an idle worker too. Evidence: the host API text and F17.
- **F26** (P0.4) `terminal.sendText` from the worker was refused on a probe terminal's dialog:
  `Error: terminal is outside the active worktree`, although `terminal.focus` on it had just answered
  `{ focused: true }`. The one retry (focus, wait 1 s, send) did not run: the dialog had already been answered from
  elsewhere (by the user). Expected, not verified: `sendText` only reaches terminals of the focused workspace, as
  `terminal.close` does. The CLI's `orca terminal send` has no such limit. Hence D13.
- **F27** (P1) On Windows, a server that closes a connection right after its answer can make the client get a
  reset instead of the answer, under load. Seen in the full test suite (3 runs of 3); a write shutdown then a short
  drain of what the peer still sends fixed it (4 runs of 4). The remote view's own test ignores read errors for
  this reason.
- **F28** (P1) The real worker's `fetch` sends no `Origin` and the Host `127.0.0.1:<port>`, so the listener's two
  strictest rules let it through (one POST logged from a worker with no capabilities). It sends `Connection:
  keep-alive`; the listener answers one request per connection with `Connection: close`.
- **F29** (P2, from the host API typings) `agents.list` answers for the focused workspace, or for the one
  `workspaceId` names, never for all of them. The snapshot therefore asks it once per local workspace from
  `workspace.list`, which is also how the snapshot keeps to `hostId: local` (D5).
- **F32** (P3.0) Claude Code's waiting is no heuristic: Claude Code writes `status: waiting` and `waitingFor`
  (`permission prompt`, `input needed`) into its own session record, `~/.claude/sessions/<pid>.json`, which
  `registry/sessions.rs` reads. Antigravity (its step database) and OpenCode (its server's permission request) have
  direct signals too.
- **F33** (P3.0) Orca's chat sessions have a record as well (`entrypoint: orca`), and it reports their waits: the
  Chronicon of 2026-12-05 holds three petitions of this very chat session, at the times of its questions. Orca
  reports none of them (F14).
- **F34** (P3.0) A terminal Claude Code at a permission prompt: its record said `waiting` 19 ms before Orca did.
  Both are read on the same 1 s poll tick, so the plugin makes no wait show sooner.
- **F35** (P3.3) There is no `turn-end` Chronicon event; the outcome goes on the session only.
- **F36** (2026-12-06, Orca 1.4.291) `orca plugin install <folder> --json` copies the plugin into Orca's own folder
  (`%APPDATA%\orca\plugins\local.administratum\<content hash>\`); it keeps no link to the source folder, so an app
  update never changes an installed plugin. A plugin that runs code: the first call exits 3 with `approval_required`
  and writes nothing; `error.data` has `version`, `approvalFingerprint` (`ap1-` and 32 hex), `grants`
  (`executionDescription`, `capabilities[{kind, description}]`, `contributions`), `update.fromVersion` and
  `update.growth.capabilities` (new access) for an update, and `why`. The same call with `--approve <fingerprint>`
  installs (exit 0, `result.approval`); a fingerprint that no longer matches exits 3 with `approval_stale` and a new
  request. The same files installed again answer exit 0 with `approval: "kept"`. Real outputs:
  `orca-plugin/fixtures/install/` (machine paths replaced).
- **F25** (P0.3) A worker held a 25 s `fetch` to a loopback listener in a loop for 10 minutes: 24 long-polls, each
  answered in 24 994–25 027 ms, no error, no timeout imposed by Orca.

### Event payload (shape observed, ids replaced)

```json
{
  "workspaceId": "<repo-id>::<path>",
  "workspaceListId": "identity:wt2:local:<uuid>",
  "paneKey": "<uuid>:<uuid>",
  "terminalId": "term_<uuid>",
  "title": "Echo adm-spike command",
  "state": "waiting",
  "receivedAt": 1796492344270,
  "mainAgent": { "state": "waiting", "stateStartedAt": 1796492344262 },
  "sessionId": "<claude session uuid>"
}
```

## Architecture

```
 Orca ── events ──▶ orca-plugin worker ── POST /orca/events ─────▶ ┐
                     │  ▲                                          │ orcabridge/ (127.0.0.1 listener)
                     │  └── GET /orca/next (long-poll) ◀── command ┤        │
                     └───── POST /orca/result ───────────────────▶ ┘        ▼
                                                              poll loop merges OrcaState into the roster
                                                              orca.rs: Port = Plugin | Cli (D4)
```

### Backend: `src-tauri/src/orcabridge/`

- `protocol.rs`: the message types, `serde`, `deny_unknown_fields` on what Administratum receives. Protocol
  version `1`.
- `server.rs`: the listener. It binds `127.0.0.1:<bridge.port>` only. It reuses the request parsing of
  `remote/mod.rs` where that code can be shared without a behaviour change there; otherwise it keeps its own small
  parser. Limits: head 8 KiB, body 64 KiB, 8 connections. Each connection ends with a write shutdown and a short
  drain (F27).
- `state.rs`: pure. The `OrcaState` per `sessionId` (effective state, outcome, `stateStartedAt`, `terminalId`,
  `workspaceListId`, title, last seen), the dedup (F13), the connection state, the command queue.
- `mod.rs`: wiring, and the `integration_status` entry `orca plugin` (connected, version, last error).

### Listener rules

- Bound to `127.0.0.1` only. The peer must be `127.0.0.1`; anything else is closed unanswered.
- Each request carries `X-Adm-Bridge: <secret>`, compared in constant time. Wrong or missing: 401.
- A request with an `Origin` header is refused (403). A browser always sends `Origin` on a cross-origin `fetch`,
  so a web page cannot drive the listener even if it guesses the port. The Node worker sends no `Origin`.
- `Host` must be `127.0.0.1:<port>` or `localhost:<port>` (DNS rebinding).
- JSON only; unknown fields refused; every string length-capped.
- The secret is never logged. `mask.rs` already masks values that look like secrets; the status entry never holds it.

### Discovery

`settings.json` in the app config folder, read by the plugin the way `tools/adm.mjs` reads `remote.port`:

- `bridge.port`: default `7771`.
- `bridge.secret`: 128 random bits as 32 hex characters (the remote view's `new_token`). Written once, at the
  first start that finds it absent or malformed (D7).

`settings.rs` gets the `bridge.` prefix beside `remote.` in its backend-key list (D12), so neither key reaches the
webview or the LAN view, and a UI save keeps them. A test proves `settings_load` and `GET /api/settings_load` never
return `bridge.secret`.

The plugin reads both on each connect and after each 401, so a port change or a manual reset of the secret needs
no step in Orca. If the file or the keys are absent, the plugin waits and retries (Administratum not installed or
not started yet).

### Routes

| Route | Body | Answer |
|---|---|---|
| `POST /orca/hello` | `{ protocol, plugin, orca }` (`orca`: the worker API gives only the host API version, sent as `api <major>.<minor>`) | `{ protocol, accepted }`. A protocol mismatch is `accepted: false`; the plugin then stays idle and says so in its status-bar item. |
| `POST /orca/events` | `{ events: Event[] }`, at most 50 | 204 |
| `GET /orca/next` | — | Holds up to 25 s. 200 with one `Command`, or 204 on timeout. |
| `POST /orca/result` | `{ id, ok, lines?, error? }`: `lines` for a `read` (its newest, at most 200, each at most 1000 characters, under 64 KiB), `error` a fixed string or Orca's error code | 204; a result nobody waits for any more is dropped |

`Event` is one of `agent` (the fields of `agent.status.changed`, with the effective state already chosen by
F12), `workspace.created`, `workspace.removed`, `workspace.focus` (the focused workspace with its path, which the
plugin adds through `workspace.list`), and `snapshot` (the `agents.list` result, sent after `hello` and after each
reconnect).

`Command` is one of:

- `focus { id, terminalId }`, run with `terminal.focus`;
- `read { id, terminalId }`, run with `terminal.read`, which returns `lines`.

There is no `answer` command (D13): the digit is always typed by the CLI, `orca terminal send`, as today.

### Connection and fallback (D4)

The plugin is **connected** while a `GET /orca/next` is held, or ended less than 35 s ago. Then `orca.rs` sends
`focus` and `read` through the plugin. A command that gets no result within 3 s (today's CLI timeout) fails, and
runs once more through the CLI: both change nothing, so a second run is harmless. Not connected: the CLI path,
exactly as today.

`orca.rs` gets a small port, `trait OrcaPort { focus, read_screen }`, with `Cli` (today's code) and `Plugin` (the
bridge). `send_key` stays a plain CLI call. The safety checks of an answer stay as they are: the handle shape, the
parser of `registry/prompt.rs` on the screen just read (by either port), the episode check of the toast buttons.

### Merge into the roster

- Join on `sessionId`, then on `terminalId` = `Session.orca` (F16) for an agent whose Orca `sessionId` is null or
  is not the id of its files (Antigravity, OpenCode). An Orca event that joins no session is kept in `OrcaState`
  but makes no scribe in v1 (D5: remote sessions have no local files).
- **Status (D17).** The files decide every status, waiting included (F32–F34): the plugin's state never reaches
  it, for any agent. `orcabridge::merge` runs in the poll loop after the roster is built.
- **Outcome.** The plugin's `outcome` while it reports the agent `done` goes on the session
  (`Session.orcaOutcome`); no Chronicon event (F35). The UI may use it later.
- **Terminal.** Joined by session id, the plugin's `terminalId` fills `Session.orca` when the process environment
  gave none (shape checked by `valid_orca_handle`). A handle the process gave is never replaced.
- **Staleness.** When the plugin disconnects, its states older than 35 s are dropped. The files decide alone.

### The plugin: `orca-plugin/`

- `orca-plugin.json`: `execution: trusted-worker`, `main: src/worker.ts`; capabilities `agent:read`,
  `workspace:read`, `workspace:write` (for `terminal.focus`), `terminal:read`; no `terminal:send` (D13); events
  `agent.status.changed`, `workspace.created`, `workspace.removed`, `workspace.changed`; one status-bar item
  `adm` (keep-alive, F17, and the connection state: `Administratum ✓`, `Administratum · off`, `Administratum · protocol?`).
- `src/protocol.mjs`: plain JavaScript, no build step. It builds outgoing messages and validates incoming
  commands. The worker imports it; `node` runs its test in CI without Orca.
- `src/bridge.mjs`: plain JavaScript with every effect passed in: discovery, `hello`, the event forwarder with
  dedup (F13) and batching, the long-poll loop with back-off (1 s, 2 s, 5 s, then 15 s), the command runner (P4).
  `node` runs its test in CI. `src/worker.ts` only wires it to the worker API.
- The plugin forwards only agents whose workspace has `hostId: local` (D5). An unknown workspace is looked up in
  `workspace.list` once more, then left out. A focused workspace that is not local is sent as a `workspace.focus`
  with no id and no path. A refused protocol is tried again every 15 s, so updating either side reconnects.
- A batch holds at most 50 events and stays under the listener's 64 KiB body limit; the snapshot goes in pieces of
  25 agents. A batch the listener refuses (400, 413) is dropped, never retried; a 401 keeps it for the next
  connection. A terminal handle of the wrong shape is sent as null, and strings are capped in code points.
- The listener never lets an older state replace a newer one for the same agent (`state.rs`), so a snapshot taken
  before a live event cannot undo it.

**Command checks in the plugin.** A command is run only when all of these hold; otherwise the result is
`ok: false` with a fixed error string:

- the kind is `focus` or `read`, with no other field;
- `terminalId` matches `^term_[0-9a-f-]{36}$`.

Without `terminal:send`, the plugin cannot type into a terminal at all, even with a forged command.

### Install and approval (D10)

The user installs the plugin once: `orca plugin install` from this repo's `orca-plugin/` folder, a Git URL or a
GitHub tree page, then approves its access in Orca. A repo subfolder does not install by URL (F23). Chosen in P5 (Q22 a): the app ships the
plugin's runtime files in its bundle, and Settings shows `orca plugin install "<that folder>"`. The other way, an
`orca-catalog.json` with a `source.path` entry that the user adds once, was set aside. Each new plugin version needs a
new approval (F20), so the plugin changes version rarely (D11). Settings > Integrations shows whether the plugin is
connected, and the install command when it is not. A new capability in a later version needs a new approval in Orca;
the release notes say so.

Installed from Settings (D10 as revised, `src-tauri/src/orcabridge/install.rs`, F36):

- `orca_plugin_offer` (Settings > System > Orca plugin; the `orca plugin` status entry points there): **Install** while no plugin is connected, **Update** while the connected plugin's version (from
  `hello`) is older than the bundled manifest's, compared as numbers. A test gates `PLUGIN_VERSION` in `bridge.mjs`
  against the manifest's `version`, so an update always clears.
- `orca_plugin_preview` runs `orca plugin install <bundled folder> --json` (never `--approve`) and returns Orca's
  request: the grants as Orca words them, the new access of an update, the fingerprint. The UI shows them as text.
- `orca_plugin_approve(fingerprint)` passes `--approve` only with the fingerprint the last preview returned, once;
  any other value, or a second click, is refused and needs a new preview. A stale answer is a new request to show.
- Guards: the folder is always the bundled one; only the main window may call them; one run at a time; the remote
  view has no route to them. `enable` is never run.

### Chat-native sessions (D6)

No terminal means `terminal.sendText` cannot answer. Neither host API 1.10 nor the CLI answers a permission dialog of
a chat (`orca agent send` sends a message, not an answer; F22). v1: the scribe shows the petition with "answer in
Orca" and the card's open button calls `workspace.open`. The way out is a feature request to Orca: a host API that
answers a chat session's pending permission by `sessionId`. It is drafted only, and sent only with the user's yes.

## Docs to change with the code

- `README.md`: the supported-agents table (a row for the Orca plugin), "never writes to them or installs hooks"
  (the plugin runs inside Orca, installed and approved by the user; Administratum still writes nothing into any
  agent's folder).
- `docs/privacy.md`: the new loopback listener, the secret in `settings.json`, what the plugin reads and sends,
  that the plugin cannot type into terminals (no `terminal:send`).
- `docs/DEVELOPMENT.md`: the `orcabridge/` row, the `orca.rs` row (the port), the tests.
- A new `docs/orca-plugin.md`: install, approval, the protocol, troubleshooting.

## Out of scope (v1)

- Sessions on SSH hosts and paired Orca servers (D5).
- Answering chat-native sessions (D6, investigation only).
- A sidebar panel in Orca showing the hall.
- `orca reference list` (tickets and PRs on a workspace): CLI only, no host API; a later phase.
- Publishing to an Orca plugin catalog.
