# Antigravity sessions in the hall — design

Sessions of the Antigravity CLI (`agy`, Google's agentic coding tool) appear in the hall beside Claude Code's and
OpenCode's, with status (a pending permission prompt included), task, title, context, Chronicon events and Tithe
tokens. In this first version they are watched, not answered: Antigravity has no service that takes an answer;
the prompt is a numbered list in its TUI, so answering through Orca, as for Claude Code, is a possible follow-up.

Picks up `2026-10-07-other-agents-acp-notes.md` step 2 ("read their own session files first"), as
`2026-10-16-opencode-design.md` did for OpenCode.

**Status: implemented** (branch `antigravity`, plan `docs/superpowers/plans/2026-11-28-antigravity.md`), on Linux.
The live behaviour was observed on 2026-11-28 (see "Observed live"); where the code differs from this note's first
draft, "As built" at the end says how.

## Decisions (proposed)

- **D1** Antigravity **CLI only** (`~/.gemini/antigravity-cli/`). The desktop IDE keeps its data in another
  application folder that is not installed on the research machine: out of scope until someone has it.
- **D2** Plain files first: the presence locks, the JSONL transcripts and two small JSON/text files. One SQLite
  read, for the pending permission only: the integer `status` of the conversation's newest step, through
  `rusqlite` (already a dependency). No protobuf decoding (approach A below, with B's smallest part).
- **D3** Roster membership: a conversation is a scribe while a live `agy` process holds its presence lock. Unlike
  OpenCode, Antigravity records presence, so no 15 min idle window: the scribe leaves when the TUI quits.
- **D4** Watch-only in this first version: a waiting scribe shows what it asks, but the card, the toast and the
  remote view have no answer buttons for it.
- **D5** Read-only, as `docs/spec.md` requires: no hook is installed, no Antigravity setting is changed, no lock is
  taken, nothing is written under `~/.gemini`.
- **D6** Polling on the existing 1 s tick; a transcript is re-read only when its (len, mtime) changed, from a byte
  offset, like the Claude transcripts.

## What Antigravity provides (verified on a 1.5.19 install, Linux, 2026-11-28)

No source is public: everything below was read on disk, in `agy --help`, in the CLI's own log, in the names
embedded in the binary, or in the official docs (index `https://antigravity.google/llms.txt`). "Observed" means
seen on two real conversations of that day and two `agy -p` runs.

The transcript path is **documented** (`https://antigravity.google/docs/hooks`):
`<app_data_dir>/brain/<conversationId>/.system_generated/logs/transcript.jsonl`, with `<app_data_dir>` =
`~/.gemini/antigravity-cli` for the CLI. Its record format, the presence locks and the databases are not.

| Fact | Where |
|---|---|
| Data dir `~/.gemini/antigravity-cli/` (`--gemini-dir` default `.gemini`, `--app-data-dir` default `antigravity-cli`). | `agy help acp` |
| `presence/<conversation uuid>.lock`: an empty file, held with an exclusive `flock` by the `agy` process that has the conversation open, for as long as the TUI runs (idle included). Left behind after exit, unlocked. | observed: `/proc/locks` and `/proc/<pid>/fd` name the two running `agy` pids |
| `brain/<uuid>/.system_generated/logs/transcript.jsonl`: one JSON object per step, **append-only, written as each step completes** (it equals the concatenation of `logs/chunks/transcript/NNNNNNNN.jsonl`, 100 KB chunks whose mtimes spread over the session). `transcript_full.jsonl` is the same with untruncated `content`. | observed |
| Transcript record: `step_index`, `source` (`USER_EXPLICIT`, `MODEL`, `SYSTEM`), `type`, `status`, `created_at` (UTC, seconds), `content`, optional `truncated_fields`. | observed |
| `type` `USER_INPUT`: the prompt in `content`. `SYSTEM_MESSAGE`: injected text. `GENERIC`: a tool result as text (`Command exited with code N`, output). | observed |
| `type` `PLANNER_RESPONSE`: `model` (e.g. `gemini-4-carbon-medium`), `input_tokens`, `cache_read_tokens`, `output_tokens`, optional `thinking`, `content`, `tool_calls[]` = `{name, args}`. A turn's last one has text and no `tool_calls`. | observed |
| Tools seen: `run_command` (`CommandLine`), `read_file` (`Path`), `write_file` (`Path`, `Content`, `Overwrite`), `edit_file` (`Path`, `Target`, `Replacement`). Argument values are themselves JSON-encoded strings (`"Path": "\"/home/…\""`). | observed |
| A tool call refused for lack of permission (headless `agy -p`, which cannot prompt) is a `GENERIC` record with status `ERROR` and `permission check failed for …` in `content`. | observed |
| `agy -p` one-shots write the same files (lock, transcript, summary row) and leave them after exit. | observed |
| `annotations/<uuid>.pbtxt`: one text line `title:"…"`, the generated title. | observed |
| `cache/last_conversations.json`: `{workspace folder: conversation uuid}`, the newest conversation of each folder, written when the conversation gets its first prompt. | observed |
| `cache/conversation_metadata.json`: title, preview, `WorkspaceURIs`, `NumSteps` per conversation, but refreshed only when some `agy` starts (stale in between: 31 steps against 69). | observed |
| `history.jsonl`: every prompt typed, `{display, timestamp, workspace, conversationId?}`. | observed |
| `conversation_summaries.db` (SQLite, WAL): one row per conversation with `status` (`CASCADE_RUN_STATUS_IDLE` / `RUNNING` / `BUSY` / `CANCELING`), `parent_conversation_id`, `nesting_depth`, `not_fully_idle`, `killed`, `last_user_input_time`, `workspace_uris`. Its `-wal`/`-shm` exist only during a write. | schema and rows read on a copy; enum names from the binary; only `IDLE` observed |
| `conversations/<uuid>.db` (SQLite, WAL): `steps` (`step_type`, `status`, protobuf blobs `metadata`, `permissions`, `step_payload`), `gen_metadata` (protobuf, token usage and model per generation). No `.proto` is published; the blobs decode only by field number. | read on a copy |
| Step statuses in the binary: `PENDING`, `QUEUED`, `GENERATING`, `RUNNING`, `WAITING`, `DONE`, `ERROR`, `CANCELED`, `INTERRUPTED`, `HALTED`. Step types include `ASK_QUESTION`, `NOTIFY_USER`, `INVOKE_SUBAGENT`. Only `DONE` was observed (both sessions ran with `--dangerously-skip-permissions`). | binary strings |
| Each `agy` process serves a "language server" on two random loopback ports (HTTPS gRPC and HTTP). The ports are written nowhere but the CLI log; the API is undocumented. | `log/cli-*.log`, `ss -ltnp` |
| `agy agentapi`: `get-conversation-metadata`, `new-conversation`, `send-message`. Nothing lists live sessions or answers a permission. | `agy agentapi --help` |
| Hooks (`~/.gemini/config/hooks.json`, a workspace's `.agents/hooks.json`): `SessionStart`, `PreInvocation`, `PostInvocation`, `Stop` (with `fullyIdle`), `PreToolUse`, `PostToolUse`; stdin carries `conversationId`, `workspacePaths`, `transcriptPath`, `artifactDirectoryPath`, `modelName`, `lastUserInput`. A `PreToolUse` hook may return a decision (`allow`, `deny`, `ask`, …). Orca installs its own there. No event fires while a permission request is pending. | docs `/docs/hooks`; the file on disk |
| Permissions: mode `default` (request-review: asks before commands, shows diffs before writes), `accept-edits`, `auto`, `plan`; rules `action(target)` in deny / ask / allow lists; `--dangerously-skip-permissions`. A pending request is a prompt card in the TUI; the docs give no way for another program to answer it (remote control answers it from Google's web UI). | docs `/docs/cli/modes`, `/docs/permissions`, `/docs/remote-control` |
| Models (`agy models`): Gemini 4 Neon (the default, "up to 512K tokens", the only documented window), Carbon and Argon ("maximum reasoning depth"), Hydrogen ("fast, everyday coding", the default executor), Orchestrator (a planner, Neon / Carbon / Argon, paired with an executor), Gemini 3.8 Flash ("fast"), Claude Opus 5.5 / Sonnet 5.5, GPT-OSS 120B. Names end with the effort (`gemini-4-neon-high`). Argon, 3.8 Flash and GPT-OSS are announced as removed on 2026-11-30. | docs `/docs/models`, `agy models` |
| `agy acp`: an ACP stdio server; the client owns the session (see the ACP notes: it cannot be joined from outside). | `agy help acp` |

## Approaches

- **A. Presence locks + JSONL transcripts (chosen).** The same shape as the Claude side (a pid file says who is
  live, the transcript tail says what it does). Plain text, append-only, carries prompts, tools, model and tokens.
  Nothing to configure, no dependency. Its limit: the transcript only shows completed steps, so a pending
  permission is not in it; that one fact is taken from B (the newest step's integer status).
- **B. The SQLite databases.** `conversation_summaries.db` has a real run status and the parent link for
  subagents; `conversations/<uuid>.db` has step statuses and a `permissions` blob. But the useful parts are
  protobuf without a published schema (field numbers can move at any of the near-daily releases: 17 versions in
  20 days on this machine), and a read-only open of a WAL database whose `-wal` is absent recreates `-wal`/`-shm`
  in Antigravity's folder (the OpenCode finding), which happens here between every write. Kept as a possible
  second step for the run status only (a plain text column), if A proves too coarse.
- **C. A hook.** Exact events (`Stop` even says `fullyIdle`), and a `PreToolUse` hook returning a decision is the
  one documented way a program could decide a tool call. But it changes the agent's configuration, which
  `docs/spec.md` rules out ("Read-only. No hooks"), and it would decide every call before Antigravity's own rules,
  not answer the prompt the user sees. An operator decision, as for Claude Code hooks; not in this design.
- **D. The language server or ACP.** Undocumented, ports not discoverable without reading the log, or a relay the
  user must set up. Not now.

## What can be shown, and what cannot

| Hall feature | Antigravity | From |
|---|---|---|
| A scribe per open conversation, in its department | yes | presence lock held by a live `agy`; folder from `last_conversations.json`, else the process cwd |
| Title | yes | `annotations/<uuid>.pbtxt` |
| Task (newest prompt) | yes | newest `USER_INPUT` |
| Running / idle | yes, inferred | transcript tail (rule below) |
| Model and context | yes | newest `PLANNER_RESPONSE`: `input_tokens + cache_read_tokens` (no cache-write figure exists) |
| Chronicon: prompts, turns and their working time, commands, test runs, commits, pushes, written files | yes | transcript records after a byte offset |
| Tithe tokens per department | yes | `PLANNER_RESPONSE` tokens. Never in the Anthropic usage window, whatever the model: Antigravity bills through Google |
| Stuck: identical failing tool calls | yes | `tool_calls` + the following `GENERIC` result (loop check only, as for OpenCode) |
| Waiting on a permission | yes | the newest step of `conversations/<uuid>.db` has status 9; what it asks: the pending `tool_calls` of the last `PLANNER_RESPONSE` |
| Waiting on a question (`ASK_QUESTION`) | **not yet** | not observed |
| Answering a prompt (card, toast, remote, phone) | **not in this version** | no service or command takes an answer; through Orca only (follow-up) |
| Subagents as helpers | **not yet** | `parent_conversation_id` exists in the database only; no subagent run was observed |
| Open in Orca | **not yet** | needs the pid-to-terminal link Orca keeps for Claude; to check when the rest works |
| Conversations nobody has open, `agy -p` one-shots that already ended, the desktop IDE, remote agents | no | no live lock, or not on this machine |

## Design

### Backend: a third source

`src-tauri/src/antigravity/` (new module, with a README-level doc comment like `opencode/`):

- `presence.rs` — which conversations are open, and by which pid.
  - Candidates: the `presence/*.lock` files (a few dozen at most; never a recursive walk).
  - Live processes: the process table filtered on the image name `agy` / `antigravity` (`.exe` on Windows),
    listed at most every 5 s and only while the data dir exists (the `sysinfo` use `opencode/mod.rs` already has).
    No `agy` process: no session, and nothing else is read.
  - Pairing a lock with its pid: on Linux, `/proc/locks` by inode (exact). Elsewhere: the process whose cwd is the
    conversation's folder. Two `agy` in one folder outside Linux: both conversations are shown, the pid is the
    first match (it only feeds the Orca link).
  - **Never takes or tests the lock itself**: a probe could make a starting `agy` fail to lock its own file.
- `transcript.rs` — pure functions over transcript lines: the newest prompt, the newest planner response (model,
  context), the status rule, and the mapping to the Chronicon's `Msg`. Reads `transcript.jsonl` (truncated
  content is enough), never `transcript_full.jsonl`.
- `mod.rs` — `Source::roster(now_ms) -> Vec<Session>`, memoised per conversation on the transcript's (len, mtime).

`Agent` gains `Antigravity`; `Session.source` = `"antigravity"`. `id` = the conversation uuid, `name` = the title
(the uuid's first 8 characters until one exists), `pid` = the `agy` pid, `orca`/`web`/`limit` = None.

Status of a shown conversation, from its last transcript record:

| Status | Rule |
|---|---|
| `idle` | no transcript yet; or the last step record is a `PLANNER_RESPONSE` without `tool_calls`; or a step with status `CANCELED` / `INTERRUPTED`, or a refused call (see "As built") |
| `busy` | otherwise: a `USER_INPUT`, a `PLANNER_RESPONSE` with `tool_calls`, a `GENERIC` tool result |
| `waiting` | a tool call of the newest `PLANNER_RESPONSE` has no result yet, **and** the newest row of `steps` in the conversation database has `status` 9 (`waiting_for` = "permission", `asks` = the tool and its `CommandLine` or `Path`) |

`since_ms` = the last record's `created_at`. The transcript rule matched the database's own run status at every
transition observed (`RUNNING` within a second of the prompt, `IDLE` 0.4 s after the final answer), so
`conversation_summaries.db` is not read.

`steps.rs` — the one database read: `SELECT status FROM steps ORDER BY idx DESC LIMIT 1` (the primary key), on
`conversations/<uuid>.db`, with the OpenCode rules: opened read-only, `busy_timeout` 200 ms, never `immutable`,
a short transaction per read, **only while the database's `-wal` file exists** (it does for as long as `agy` has
the conversation open, and goes when it quits), and only on a tick where the transcript says the session waits
for a tool result.

### Chronicon and Tithe

The transcript is a file, so the existing offset map (keyed and pruned by file) is reused: no separate cursor file
as OpenCode needed. `Chronicle::read_antigravity` maps tool calls to the Claude names `classify` already knows:
`run_command` → `Bash` with `command` = `CommandLine`, `write_file` → `Write` and `edit_file` → `Edit` with
`Path`, `read_file` → `Read`;
an unknown tool passes under its own name. Argument values are JSON-decoded once more when they parse as a JSON
string. A turn's working time is `USER_INPUT` → the next `PLANNER_RESPONSE` without `tool_calls`. Tokens: `input`,
`cache read`, `output` under the session's department, flagged outside the usage window.

### UI

Today nothing shows a session's agent: `source` only changes the petition buttons (`ui/card.js`, `ui/overlay.js`,
`ui/mobile.js`), and an OpenCode scribe looks like a Claude one. With a third agent that is no longer enough.

Decided 2026-11-28 (Christian): the model line of the card is enough to tell the agents apart (`gemini-…` against
Opus / Sonnet / Haiku); no agent name, no mark on the scribe. An Antigravity card has no answer buttons and no Orca
buttons.

Two things the card and the hall derive from the model name get a rule for Antigravity's models:

- **Rank** (`ui/ranks.js` `rankOf`), proposed, to confirm. Google's capability order, as its search AI answer
  reported it from the DeepMind model cards on 2026-11-28 (the cards were not re-read here): Carbon first (the
  frontier model), Neon and Argon second (Neon: the default, faster than Carbon), Hydrogen third (the fast
  everyday model, replacing 3.8 Flash), then 3.8 Flash and GPT-OSS. Three levels, three ranks:

  | Rank | Model name contains |
  |---|---|
  | `high` | `carbon`, an `orchestrator` without `neon` (its planner is Carbon) (and `opus`, `fable`, as today) |
  | `standard` | `neon` (and `sonnet`, anything unknown, as today) |
  | `novice` | `hydrogen` (and `haiku`, as today) |

  Gemini 4 Argon, Gemini 3.8 Flash and GPT-OSS 120B get no rule (decided 2026-11-28): all three are removed on
  2026-11-30, and a session still using one falls to `standard` like any unknown name.

  The alternative reads the Orchestrator pairing instead (Neon plans where Opus does, Hydrogen executes where
  Sonnet does): Neon and Carbon `high`, Hydrogen `standard`. Not kept: every default session would be `high`
  and Carbon would not stand out.

  The effort suffix (`low` … `xhigh`: the same model with a larger thinking budget) does not change the rank. The
  card's short model name (`modelName` in `ui/card.js`) gets the same family words, so the line reads "Neon · …"
  rather than the raw id.
- **Context window** (`ui/card.js` `windowOf`): 512K for every Antigravity session, behind one new setting beside
  the Haiku / other ones. Antigravity documents "up to 512K" for Neon only; the model cards give 1,048,576 for the
  Gemini 4 families, but what Antigravity grants the others is not published.

### Docs in the same commits

README: an "Antigravity sessions" section beside "OpenCode sessions", the requirements line, the files table
(`~/.gemini/antigravity-cli/presence`, `brain/*/.system_generated/logs/transcript.jsonl`, `annotations`,
`cache/last_conversations.json`, all read-only), the "Flag stuck sessions" row. `docs/DEVELOPMENT.md`: the module.
The ACP notes: a "Done for Antigravity" line.

## Observed live (2026-11-28, `agy` 1.5.19, default mode, a scratch folder)

A read-only watcher sampled the files every 0.4 s (the databases through copies) while Christian ran three turns
and answered the prompts himself.

| Moment | On disk |
|---|---|
| Prompt sent | `USER_INPUT` appended to the transcript at once; the summary row turns `CASCADE_RUN_STATUS_RUNNING` (`not_fully_idle` 1) within a second |
| The model generates | newest step: type 15 (planner), status 8 |
| A tool runs | newest step: type 132, status 2; its `PLANNER_RESPONSE` line is already in the transcript |
| **A permission prompt is up** | newest step: type 132, **status 9**, `permissions` empty; the summary row still says `RUNNING`; the transcript ends on the `PLANNER_RESPONSE` whose `tool_calls` is the request |
| Allowed | the step turns 3 (done), a `GENERIC` `DONE` line follows |
| Denied | the step turns 7, a `GENERIC` line with status `ERROR` and `user denied permission to run command` |
| Final answer | `PLANNER_RESPONSE` without `tool_calls`; the summary row turns `IDLE` 0.4 s later |
| `agy` quits | the conversation database's `-wal` goes; the lock file stays, unlocked |

Step status numbers, matched to the names in the binary: 2 running, 3 done, 7 error, 8 generating, 9 waiting.

The prompt on screen is a numbered list ("1. Yes, run command", "2. Yes, and always allow in this conversation
for commands that start with …", "3. … (Persist to settings.json)", "4. No, cancel"): the shape Administratum
already answers for Claude Code through Orca with one digit.

A shell command typed by the user (`! ls -la`) leaves no transcript line. In `auto` mode nothing is asked.

## Still to verify

- **Windows and macOS**: the same layout under the home folder, and that the lock file is readable while held
  (Windows locks are mandatory). Guillaume's machine, or a later check; until then the source stays off when
  `presence/` is missing or unreadable.
- A question (`ASK_QUESTION`), what a subagent run leaves on disk, and that status 9 is also what a diff review before a file write shows.

## Verification

- Unit tests on an in-memory SQLite with the `steps` DDL copied into `src-tauri/src/antigravity/testdata/`, and on
  canned transcript lines (the shapes above, anonymised) for the status rule, task, context and the
  Chronicon mapping; on a temp dir laid out like the data dir for the roster; the Linux lock pairing on a canned
  `/proc/locks` text.
- End to end on the Linux machine with two `agy` sessions; then the checks of "Still to verify".

## As built

What the implementation and its review changed from the design above:

- **Status rule.** Only `USER_INPUT`, `PLANNER_RESPONSE` and `GENERIC` records move the status. A tool result with
  status `ERROR` keeps the session busy (the model goes on), except a refusal (`user denied permission`), which
  ends the turn as observed; `CANCELED` / `INTERRUPTED` end it too. The pending call is the first call of the
  newest model response that has no result yet, so the second of two parallel calls can be a petition.
- **The step status does more than "waiting".** While a call has no result: 9 is `waiting`, 2 is `shell` for a
  command (so a long build is not flagged stuck) and busy for another tool, 8 is busy. Any other status, or a
  database that cannot be read, five ticks in a row means the turn was interrupted: the session is idle and its
  database is not asked again until the transcript changes or its `-wal` does (only stat'ed meanwhile; a write
  means agy made a step, which may be the next call's permission prompt).
- **The task** is the prompt's first non-empty line, quoted and clipped, as for the other agents.
- **The roster reads the transcript's last 512 KB**, keeping the task and context read before when they fall out of
  it.
- **Chronicon.** Every prompt opens its turn (a turn left open by an interruption is dropped, not stretched); a
  refused call gets no result and is no tool error; the transcript's offset is in the existing offset map.
- **Context window.** The 512K setting applies to a model whose name contains `gemini`, not to every Antigravity
  session: the card only knows the model. A Claude model run through Antigravity keeps the Claude window.
- **Two `agy` in one folder off Linux**: one scribe, the conversation `last_conversations.json` names (the design's
  "both are shown" cannot be done without the lock table).

- **Open in Orca** is there: an `agy` started in an Orca terminal has `ORCA_TERMINAL_HANDLE` in its environment,
  read once per process like a Claude session's. Because a session with a handle would otherwise look answerable,
  the interface excludes the source and the backend refuses to peek or answer on such a terminal: Antigravity's
  option 3 is "always allow, persist to settings.json" where Claude Code's is "No".

Known and left: a result is paired with its call by order, so a call that never gets one shifts the pairing until
the next model response's results run out or the next prompt; a command that goes on in the background may read as
finished; the toast of a petition names the department, not the command.

## Out of scope

The desktop IDE, remote agents and remote control, `agy acp` sessions owned by an editor (they may write the same
files: not checked), answering prompts, the language server API, hooks, decoding the protobuf blobs.
