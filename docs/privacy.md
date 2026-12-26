# Privacy and safety

Administratum is designed as a read-only local observer for your coding agents, with strict boundaries around what it reads, what it writes, when it touches the network, and how it answers permission prompts.

**Contents:** [Read-only towards your agents](#read-only-towards-your-agents) · [What it writes, and where](#what-it-writes-and-where) · [Webview and local server hardening](#webview-and-local-server-hardening) · [Network calls](#network-calls) · [Safeguards on actions](#safeguards-on-actions)

---

## Read-only towards your agents

Administratum never writes to `~/.claude`, `~/.local/share/opencode`, `~/.gemini`, or `.git`, never changes any agent's configuration, and installs no hooks.

| What it reads | Why |
|---|---|
| `~/.claude/sessions/*.json` | Live Claude Code session list: name, working directory, status, what a petition waits for |
| `~/.claude/projects/<project>/<sessionId>.jsonl` | Transcript tail for the task line, context size, model, compaction marker, risk check and `git push` ref line; appended bytes for Chronicon events and Tithe token usage |
| `.../<sessionId>/subagents/agent-*.jsonl` and `agent-*.meta.json` | Active Claude Code subagents: type, task, model, context |
| `ORCA_TERMINAL_HANDLE` in the environment of running `claude` and `agy` processes | Which Orca terminal a session lives in (read once per process) |
| `ORCA_AGENT_SESSION_ID` in the environment of running `claude` processes | Which Orca chat a session lives in, to link Orca workers and to open the chat on a click (read once per process, with the terminal handle) |
| Orca's `orchestration.db` (`%APPDATA%\orca`, or `ORCA_USER_DATA_PATH`), read-only, only while its `-wal` exists and a live session runs in Orca | Four columns of `dispatch_contexts` (the worker's and its creator's chat id and terminal handle): which session dispatched an Orca worker. Read at most every 5 s; guarded on `-wal` so SQLite never creates files in Orca's folder |
| `orca bot list` and, per bot, `orca bot item list --status needs-you`; `orca agent show` for a running chat whose bot is not known yet (only while an item's own chat is not running) | Which items of your Orca bots need you: number, title, question, the chat they were born in. Read only, every 30 s at most, through Orca's CLI. Titles and questions go through the secret mask, stay in memory (never written to disk or the log) and are shown in the window only: the network view gets numbers |
| Process name and start time of each session's PID | Verifies whether the session process is still alive (guards against PID reuse) |
| `~/.local/share/opencode/opencode.db` (OpenCode 2.x), read-only, only while its `-wal` exists | OpenCode sessions, prompts, context, subagents, Chronicon events and tokens. Guarded on `-wal` so SQLite never creates files in OpenCode's folder |
| `~/.local/state/opencode/service.json` | OpenCode's local service address (accepted only on `127.0.0.1`, `localhost` or `::1`, version 2+) and password, used to query active/waiting sessions and send an answer you clicked. The password never leaves the module and is never stored, logged or shown |
| `~/.gemini/antigravity-cli/presence/*.lock` and `~/.gemini/antigravity/presence/*.lock`; `/proc/locks` on Linux, Restart Manager on Windows | Which Antigravity conversations an `agy` CLI or desktop app (`language_server`) holds open, and which process holds each lock. Lock files are listed, never opened for locking or tested |
| `~/.gemini/antigravity/conversation_summaries.db` (and the CLI's), read-only, once per conversation | The workspace folder (`workspace_uris`) a conversation works in. Opened `immutable` when Antigravity has it closed so no `-wal` or `-shm` file is created beside it |
| `~/.gemini/antigravity-cli/` and `~/.gemini/antigravity/`: `brain/<id>/.system_generated/logs/transcript.jsonl`, `annotations/<id>.pbtxt`, `cache/last_conversations.json` | An Antigravity conversation's status, task, model, context, Chronicon events, tokens, title and folder |
| `~/.gemini/antigravity-cli/` and `~/.gemini/antigravity/`: `conversations/<id>.db`, read-only, only while its `-wal` exists and a tool call has no result yet | One integer (`status` of the newest step): whether that call waits on a permission prompt (`9`) or runs (`2`) |
| `.git/HEAD` in or above each session's working directory (following a worktree's `.git` file) | The branch shown under the department plaque. Read directly as a file; `git` is never executed |
| `.git/config`, `.git/refs/remotes/<remote>/<branch>` and `.git/packed-refs`, only while *Show the CI result after a push* is on | The GitHub `owner/repo`, the pushed commit's full 40-hex SHA and the default branch (`refs/remotes/<remote>/HEAD`) for the CI check. Read directly; `git` is never executed |

---

## What it writes, and where

All application state lives in Administratum's own app-data directory:

| OS | Settings & logs | Chronicon & installed theme packs |
|---|---|---|
| **Windows** | `%APPDATA%\com.arylmera.administratum\` | `%APPDATA%\com.arylmera.administratum\` |
| **macOS** | `~/Library/Application Support/com.arylmera.administratum/` | `~/Library/Application Support/com.arylmera.administratum/` |
| **Linux** | `~/.config/com.arylmera.administratum/` | `~/.local/share/com.arylmera.administratum/` |

Inside those folders:

| Path | Content |
|---|---|
| `settings.json` | UI settings, the remote view's port, switches and pairing token, and the Orca plugin listener's port and secret (`bridge.*`, never shown to the UI or the LAN view). The WebView's `localStorage` holds only a local cache. A damaged `settings.json` is kept beside it as `settings.unreadable-<n>.json` (never deleted by the app; it may hold the same token and secret) and the app starts a new file: the UI settings come back from that cache, the remote view and the Orca plugin are set up again |
| `chronicon/YYYY-MM-DD.jsonl` | That day's events: timestamp, kind, session name, department, and masked short detail (commit subject, test command, tool name...) |
| `chronicon/YYYY-MM-DD.tithe.json` | That day's token and working-time totals, plus 288 five-minute token buckets for the usage window |
| `chronicon/offsets.json` | Byte offsets recording how far each JSONL transcript has been read |
| `chronicon/opencode-seqs.json` | Sequence cursors recording how far each OpenCode session's messages have been read |
| `administratum.log`, `.1`, `.2` | Rotating error/warning log (capped at 1 MiB per file, at most 3 files kept). Every line is run through the secret masker (`•••`) before writing. The same entries power Settings → Status |
| `themes/<owner>__<repo>/` | Installed theme packs (Settings → Themes): validated JSON and PNG files only, removed when you click *Remove* |

**Retention.** Chronicon files older than 7 days are deleted at startup. Demo mode (`--demo` or `ADMINISTRATUM_DEMO=1`) uses a separate `chronicon-demo/` folder wiped at each start.

**Writes outside the app-data folder:**

1. **Autostart entry** (only when you enable *Start at login*): a standard OS autostart entry (Registry run key on Windows, LaunchAgent on macOS, `~/.config/autostart/Administratum.desktop` on Linux).
2. **Desktop shortcut** (Windows only, when you click *Add desktop icon* in Settings → System).
3. **Day report** (only when you enable *Also write the day report to a folder* in Settings → Work → Night Vigil and name an existing absolute folder): writes `YYYY-MM-DD-administratum-day.md` (session names, departments, edited file paths, aggregate counts; no transcript text) when the vigil arms and when it fires.

**Secret masking.** Strings shaped like API keys, GitHub or Slack tokens, AWS key IDs, private key blocks, JWTs, Bearer tokens, and `password=` / `token=` / `secret=` / `api_key=` values are replaced with `•••` (`src-tauri/src/mask.rs`) before any roster, event, peeked prompt or log line is serialized to the WebView, the remote view or disk.

---

## Webview and local server hardening

- **Strict Content-Security-Policy:** both the desktop window (`src-tauri/tauri.conf.json`) and the remote HTTP server (`src-tauri/src/remote/mod.rs`) enforce a strict CSP. The remote view's is `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`. The desktop window's is the same plus Tauri's IPC sources (`connect-src 'self' ipc: http://ipc.localhost`). No inline scripts or external hosts can run.
- **Main webview guards (`src-tauri/src/webguard.rs`):** `on_navigation` blocks every navigation outside the app's own origin (`http://tauri.localhost` or `https://tauri.localhost` on Windows, `tauri://localhost` on macOS and Linux), `on_new_window` refuses every popup window, and release builds run `menuguard.js` to disable the browser context menu outside text inputs and plain-text selections.
- **Untrusted Markdown and theme packs:** GitHub issue text in the Mailbox is HTML-escaped in full before a bounded Markdown subset adds safe tags (`ui/md.js`). Theme packs (`src-tauri/src/packs.rs`, `ui/themepack.js`, `ui/artcheck.js`) are unpacked manually without `tar` extraction (regular files only, 1 level deep, strict size and entry caps, canonical path checks against symlink traversal) and can only supply colours, text strings and sprite sheets—never code.

---

## Network calls

There is **no telemetry**. Nothing about your sessions leaves the machine unless you turn on an optional feature below.

| Feature | Default | What is contacted and what is sent |
|---|---|---|
| **Loopback remote API** | Always on (`127.0.0.1:7770`) | Listens on `127.0.0.1` only (reachable only by processes on this PC that hold the pairing token, such as `tools/adm.mjs`). When **Serve on the local network** is turned on, it listens on your LAN interfaces and answers only private/local network addresses paired with your token |
| **Orca plugin listener** | Always on (`127.0.0.1:7771`), except in demo mode | Bound to `127.0.0.1` itself, whatever the remote view does, so it is never reachable from the network. A request needs a loopback peer, no `Origin` header (a web page's request always has one), a `127.0.0.1:<port>` or `localhost:<port>` Host, and the secret from `settings.json` (`bridge.secret`). It only talks to Administratum's own Orca plugin (`orca-plugin/`, [orca-plugin.md](orca-plugin.md)), which you install and approve yourself (by hand, or from Settings > System, where the app runs `orca plugin install` on the folder it ships and passes `--approve` only when you click **Approve** on Orca's request): the plugin sends agent states (session id, terminal handle, workspace id, title, state, outcome, times) and the paths and branches of worktrees on this machine, and on request focuses one terminal or sends the newest lines of its screen (at most 200). For its sidebar tab it reads `GET /orca/summary`: per session the name, department, agent, state, time and title, and for a waiting one its question and Orca terminal handle, plus the Night Vigil, quiet hours (and a silence's end), app version, the id of the chosen theme and its colours, the session id of a session it can open (a claude.ai one, never its link) and each department's main CI lamp (department, state, failed check's name); never a folder, transcript path, branch or commit, and titles, questions and check names are masked for secrets and capped. With **Allow actions from the Orca panel** on (Settings > System, off by default), its buttons send `POST /orca/act`: arm or cancel the Night Vigil (which shuts the PC down when it ends), silence notifications for an hour (in memory), open a claude.ai session or a department's checks page; each names a session or a department, never a URL, and Administratum builds and checks the target itself. Nothing it receives is written to disk or logged. Any process of your user account that can read `settings.json` can also reach it |
| **App update check** | On (*Check for updates at startup*) | Fetches `latest.json` from `github.com/Arylmera/Administratum/releases`. Can be turned off in Settings → System → Updates |
| **Theme pack install & update check** | On (*Check added themes for updates at startup*, when packs are installed) | Downloads tarballs over HTTPS (no redirects, 20 MiB cap) from `codeload.github.com/<owner>/<repo>/tar.gz/HEAD` when installing, updating, or checking installed packs at startup (at most once every 6 h per pack; startup checks never install without your click on the toast). GitHub sees your IP address, user agent and the pack repository name; no session data is sent |
| **CI after a push** | **Off** (opt-in, Settings → Work) | Runs your own `gh` CLI (`gh auth status`, `gh api repos/<owner>/<repo>/commits/.../check-runs` and `.../status`) one process at a time, arguments passed directly without a shell. `gh` authenticates with its own credentials; Administratum never reads, stores or logs your GitHub token |
| **Mailbox** | **Off** (opt-in, Settings → Work) | Runs your own `gh` CLI for read-only reads of the configured repository: `gh api graphql` queries, never a mutation (issues, comments, the `archive/` listing), and `gh api` GETs for archive files up to 256 KiB at most every 2 minutes and when you open a thread or archive file. Nothing is written to GitHub, nothing is cached on disk beyond the four settings, and none of it is served to the remote view |

---

## Safeguards on actions

- **Answering Claude Code and Antigravity CLI petitions in Orca:** only types a single digit (`1`–`9`), always through the `orca` CLI, after reading the rendered terminal screen (through the Orca plugin when it is connected, else `orca terminal read`; both give the same screen and go through the same checks) and confirming that a live numbered permission dialog of that terminal's agent is at the very bottom of the screen. Each agent's terminals are read with its own parser only (`src-tauri/src/orca.rs`). For Antigravity the digit is chosen by the option's text, never its place, and the option that persists an allow rule to Antigravity's `settings.json` is never typed. The terminal handle is validated (`term_` + hex digits and dashes), arguments go directly to the `orca` binary without a shell, screen contents are never echoed or logged, errors are fixed strings, and toast buttons only act while the exact petition episode they were raised for is still open.
- **Answering OpenCode petitions:** sends the reply only to OpenCode's loopback service (`127.0.0.1` / `localhost` / `::1`) while that request ID is still pending.
- **Antigravity desktop app prompts are never answered:** they are drawn in the app's own window; the widget shows them as petitions only.
- **Risky commands:** petitions flagged by `src-tauri/src/registry/risk.rs` hide *Always*, require a timed two-click *Approve* (0.4–5 s apart) on the PC card, and block every remote, phone or toast approval in the backend.
- **Opening folders and URLs:** clicking a department plaque passes the working directory of a currently active session as a single argument to Explorer/Finder, VS Code or your custom command—never through a shell, and never from the remote view. Outbound browser/app links are validated before opening:
  - `https://claude.ai/code/<id>` or `claude://code/<id>` (ID restricted to `[A-Za-z0-9_-]+`). To choose between them, the app lists this PC's processes and their executable paths every 5 s, only while a session has a claude.ai link, to know whether the Claude desktop app runs. Nothing of it leaves the PC.
  - `https://github.com/<owner>/<repo>/commit/<40 hex>/checks` for CI lamps.
  - `https://github.com/<configured mailbox repo>/...` (plain path segments, no `.` or `..`, query and fragment stripped) for Mailbox links.
