# Antigravity sessions in the hall — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Antigravity CLI (`agy`) conversations show as scribes beside Claude Code's and OpenCode's: busy, waiting
on a permission, idle; task, title, model, context, Chronicon events, Tithe tokens. Watch-only.

**Architecture:** A third source, `src-tauri/src/antigravity/`, built like `opencode/`: pure functions over the
JSONL transcript, the presence locks and one integer read of the conversation database, memoised in a `Source`
that the poll loop merges into the roster. The Chronicon reads the transcript file with the reader the Claude
transcripts use (`read_new`), each record translated to the Claude lines `extract_line` and `track_turn` already
understand, as `chronicle/opencode.rs` does for OpenCode rows.

**Tech Stack:** Rust (Tauri backend; `serde_json`, `rusqlite` and `sysinfo` already in `Cargo.toml`: no new
dependency), plain ES modules in `ui/` (no build step), node `assert` scripts for UI tests.

**Spec:** `docs/superpowers/specs/2026-11-28-antigravity-design.md`. Read it first: the record shapes, the status
table and the "Observed live" table are the reference for every value below.

## Global Constraints

- Read-only: nothing is written, created or locked under `~/.gemini`. Never take or test a presence lock.
- The conversation database is opened only while its `-wal` file exists, read-only, `busy_timeout` 200 ms, never
  `immutable`, one short transaction (`opencode::db::open` already does this: reuse it).
- Never read `transcript_full.jsonl`, `conversation_summaries.db`, the protobuf columns, or the CLI log.
- No directory walk: `presence/` is listed (one level), every other path is built from a conversation uuid.
- A conversation id used in a path must be a uuid (`[0-9a-f-]{36}`): a `presence/` file with another name is
  ignored.
- Transcripts are untrusted input: a malformed line, a missing field, a huge number never panics; the line is
  skipped.
- No answer path: no Tauri command, no remote call, no toast button for an Antigravity session.
- Upstream style: commit subject `Antigravity: what it does`, a wrapped prose body, the docs touched by a task in
  that task's commit, no co-author trailer, no version bump. `cargo fmt` before each commit.
- Checks before each commit: `cargo test --manifest-path src-tauri/Cargo.toml`,
  `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, and for UI tasks
  `for t in ui/*.test.mjs; do node "$t" || echo "FAIL $t"; done`.

## Review Focus

1. **A turn interrupted with Esc.** The transcript may end on a `PLANNER_RESPONSE` with `tool_calls` and never get a
   result: the scribe must not stay busy for ever once `agy` has quit (it leaves with the lock), and while `agy`
   runs the existing "stuck when silent" tag is the hint. Test in Task 4 (`a_quit_agy_takes_its_scribe_away`).
2. **A stale lock file with no process** (every past conversation leaves one). Must never produce a scribe. Test in
   Task 2 (`an_unlocked_file_is_nobody`).
3. **Two `agy` in the same folder.** On Linux both show, each with its own pid; elsewhere only the conversation
   `last_conversations.json` names for that folder shows. Test in Task 2.
4. **A transcript line cut mid-write, or not JSON.** Skipped, and the status comes from the last whole record. Test
   in Task 1 (`a_partial_last_line_is_ignored`).
5. **A conversation database without a `-wal`** (agy just quit, or between writes on another platform). No open, no
   `-wal`/`-shm` created in Antigravity's folder, status falls back to busy. Test in Task 3
   (`a_closed_database_is_not_opened`), asserting the folder's file list is unchanged.

## File Structure

| File | Responsibility |
|---|---|
| `src-tauri/src/antigravity/transcript.rs` (new) | Pure: a transcript's text → what the roster needs (status, task, context, pending ask) |
| `src-tauri/src/antigravity/presence.rs` (new) | Which conversations are open, by which pid, in which folder |
| `src-tauri/src/antigravity/steps.rs` (new) | The one database read: is the newest step waiting |
| `src-tauri/src/antigravity/mod.rs` (new) | `Source`: paths, memo, `roster`, the transcript files for the Chronicon |
| `src-tauri/src/chronicle/antigravity.rs` (new) | A transcript record → Claude transcript lines |
| `src-tauri/src/registry/mod.rs` | `Agent::Antigravity` |
| `src-tauri/src/chronicle/mod.rs` | `read_antigravity`, `antigravity_turns` |
| `src-tauri/src/main.rs`, `toast.rs` | Wiring: roster, risk, stuck, Chronicon; the `Agent` match arms |
| `ui/ranks.js`, `ui/card.js`, `ui/settings.js`, `ui/index.html` | Rank, model name, context window setting |
| `README.md`, `docs/DEVELOPMENT.md`, the ACP notes | Docs, in the commits that make them true |

---

### Task 1: The transcript reader

**Files:**
- Create: `src-tauri/src/antigravity/transcript.rs`, `src-tauri/src/antigravity/mod.rs` (only `mod transcript;`
  and the module doc comment for now)
- Modify: `src-tauri/src/main.rs` (`mod antigravity;`), `src-tauri/src/registry/mod.rs` (`Agent`)

**Interfaces:**
- Produces:
  ```rust
  // registry/mod.rs — serialized "antigravity"
  pub enum Agent { Claude, OpenCode, Antigravity }

  // antigravity/transcript.rs
  #[derive(Clone, Debug, PartialEq, Default)]
  pub struct Read {
      pub status: &'static str,          // "busy" | "idle" (never "waiting": Task 4 decides that)
      pub since_ms: i64,                 // created_at of the last whole record, 0 without one
      pub task: String,                  // newest USER_INPUT text, "—" without one
      pub context: Option<Context>,      // newest PLANNER_RESPONSE with tokens
      pub pending: Option<String>,       // Some(ask) when the last record is a PLANNER_RESPONSE with tool_calls
  }
  pub fn read(text: &str) -> Read;
  pub fn arg(v: &serde_json::Value) -> String; // an argument value, JSON-decoded once more when it is a JSON string
  pub fn prompt_text(content: &str) -> &str;   // the text inside <USER_REQUEST>…</USER_REQUEST>, else the content trimmed
  ```
- `pending` wording: `command: <CommandLine>` for `run_command`, `write: <Path>` for `write_file`, `edit: <Path>`
  for `edit_file`, `read: <Path>` for `read_file`, else the tool's name alone. The first tool call only.
- `context.tokens` = `input_tokens + cache_read_tokens` (saturating), `context.model` = `model`.

- [ ] **Step 1: Write the failing tests** in `transcript.rs` (`#[cfg(test)] mod tests`). Build lines with
  `serde_json::json!(...).to_string()` joined by `\n`, shapes from the spec:

  ```rust
  #[test] fn no_transcript_is_idle() { assert_eq!(read(""), Read { status: "idle", task: "—".into(), ..Default::default() }); }
  #[test] fn a_prompt_alone_is_busy_with_its_task() {
      // USER_INPUT, content "<USER_REQUEST>\nlist the files\n</USER_REQUEST>\n<ADDITIONAL_METADATA>…", created_at "2026-11-28T18:48:34Z"
      // => status "busy", task "list the files", since_ms 1795891714000 (that instant in ms), pending None
  }
  #[test] fn a_planner_with_tool_calls_is_busy_and_pending() {
      // + PLANNER_RESPONSE model "gemini-4-neon-high", input_tokens 12184, cache_read_tokens 100, output_tokens 94,
      //   tool_calls [{name:"run_command", args:{CommandLine:"\"ls -la\""}}]
      // => "busy", pending Some("command: ls -la"), context Some(Context{tokens:12284, model:"gemini-4-neon-high"})
  }
  #[test] fn a_tool_result_is_busy_and_not_pending() { /* + GENERIC DONE => "busy", pending None */ }
  #[test] fn a_final_answer_is_idle() { /* + PLANNER_RESPONSE with content, no tool_calls => "idle" */ }
  #[test] fn an_error_or_cancelled_last_step_is_idle() { /* last record status "ERROR", "CANCELED", "INTERRUPTED" => "idle" */ }
  #[test] fn a_partial_last_line_is_ignored() { /* final answer + "\n{\"step_index\":9,\"type\":\"USER_IN" => still "idle" */ }
  #[test] fn garbage_never_panics() { /* "not json\n[1,2]\n{\"type\":7}\n" and input_tokens 1e400 / -5 => read() returns, tokens saturate at 0 */ }
  #[test] fn asks_name_the_path_of_file_tools() { /* write_file Path "\"/tmp/a.txt\"" => "write: /tmp/a.txt"; edit_file => "edit: …"; an unknown tool "mcp_x" => "mcp_x" */ }
  ```
  Also in `registry/mod.rs` tests: `Agent::Antigravity` serializes as `"antigravity"`.

- [ ] **Step 2: Run** `cargo test --manifest-path src-tauri/Cargo.toml antigravity::transcript` — FAIL (no `read`).
- [ ] **Step 3: Implement** `read`, `arg`, `prompt_text` and add `Antigravity` to `Agent`. One pass over the lines;
  a line that is not a JSON object with a string `type` is skipped. `created_at` parsed with `chrono` (RFC 3339).
  The compiler now lists every `match` on `Agent` (toast.rs, chronicle): give each an `Antigravity` arm that does
  what the absence of an answer path means there (`has_buttons` false; no answer call).
- [ ] **Step 4: Run** the same command, then the whole suite and clippy — PASS.
- [ ] **Step 5: Commit** `Antigravity: read a conversation's transcript` (body: what `read` derives and from which
  records; that nothing uses it yet).

---

### Task 2: Presence

**Files:**
- Create: `src-tauri/src/antigravity/presence.rs`
- Modify: `src-tauri/src/antigravity/mod.rs` (`mod presence;`)

**Interfaces:**
- Produces:
  ```rust
  #[derive(Clone, Debug, PartialEq)]
  pub struct Open { pub id: String, pub pid: u32, pub cwd: String }

  /// The conversations a live agy holds open. `locks`: the text of /proc/locks (None off Linux or unreadable);
  /// `procs`: the running agy processes as (pid, cwd); `last`: cache/last_conversations.json's text.
  pub fn open(presence: &[(String, u64)], locks: Option<&str>, procs: &[(u32, String)], last: &str) -> Vec<Open>;
  pub fn list(dir: &Path) -> Vec<(String, u64)>;   // (uuid, inode) of each `<uuid>.lock`; inode 0 off Unix
  pub fn is_agy(name: &str) -> bool;               // "agy", "antigravity", with or without ".exe", any case
  pub fn valid_id(id: &str) -> bool;               // 36 chars of [0-9a-f-]
  ```
- Pairing rule (the spec's "Backend" section):
  - With `locks`: a `/proc/locks` line `N: FLOCK  ADVISORY  WRITE <pid> <maj>:<min>:<inode> 0 EOF` whose inode is a
    lock file's and whose pid is in `procs` → `Open { id, pid, cwd }`; `cwd` = the folder `last` maps to that id
    (the key whose value is the id), else the process cwd.
  - Without `locks`: for each process, the id `last` gives for its cwd, if that id has a lock file. One `Open` per
    process at most; a folder with no entry in `last` shows nothing.

- [ ] **Step 1: Write the failing tests**
  ```rust
  const A: &str = "10944192-aad7-4bc0-a136-e5cec942218d"; const B: &str = "60d1ae18-3ea5-47bb-a316-880310b2100f";
  const LOCKS: &str = "23: FLOCK  ADVISORY  WRITE 256592 00:1e:7073565 0 EOF\n121: FLOCK  ADVISORY  WRITE 273969 00:1e:7074430 0 EOF\n9: POSIX  ADVISORY  READ 1 00:1e:7073565 0 EOF\n";
  #[test] fn a_held_lock_names_its_pid_and_folder() { /* presence [(A,7073565),(B,7074430)], procs [(256592,"/w/gmail"),(273969,"/w/arch")], last {"/w/gmail":A,"/w/arch":B} => two Open, exact */ }
  #[test] fn an_unlocked_file_is_nobody() { /* presence has (A, 5) with no line for inode 5 => [] ; and a line whose pid is not in procs => [] */ }
  #[test] fn two_agy_in_one_folder_both_show_on_linux() { /* both cwd "/w/x", last {"/w/x":B} => A with cwd "/w/x" (process cwd), B with "/w/x" */ }
  #[test] fn without_proc_locks_the_folder_decides() { /* locks None: procs [(7,"/w/arch")], last {"/w/arch":B}, presence [(B,0)] => [Open{B,7,"/w/arch"}]; a process in "/w/none" => nothing; B without a lock file => nothing */ }
  #[test] fn bad_names_and_bad_json_are_ignored() { /* valid_id("../x") false; last "not json" => no panic, locks path still works with process cwd */ }
  #[test] fn list_reads_one_level_only() { /* temp dir with A.lock, "x.lock", "A.txt", a subfolder => [(A, inode)] */ }
  ```
- [ ] **Step 2: Run** `cargo test --manifest-path src-tauri/Cargo.toml antigravity::presence` — FAIL.
- [ ] **Step 3: Implement.** `list` uses `std::os::unix::fs::MetadataExt::ino` under `#[cfg(unix)]`. Compare
  folders through a local `folder_key` like `opencode/mod.rs`'s (one separator, no trailing one, no case on
  Windows).
- [ ] **Step 4: Run** the tests, the suite, clippy — PASS.
- [ ] **Step 5: Commit** `Antigravity: which conversations a live agy holds open`.

---

### Task 3: The waiting step

**Files:**
- Create: `src-tauri/src/antigravity/steps.rs`, `src-tauri/src/antigravity/testdata/steps.sql`
- Modify: `src-tauri/src/antigravity/mod.rs` (`mod steps;`), `src-tauri/src/opencode/db.rs` and `opencode/mod.rs`
  (make `db::open` reachable: `pub(crate) mod db;` or re-export `open`)

**Interfaces:**
- Consumes: `crate::opencode::db::open(path: &Path) -> Option<rusqlite::Connection>`.
- Produces:
  ```rust
  pub const WAITING: i64 = 9;                       // CORTEX_STEP_STATUS_WAITING, observed on 1.5.19
  /// Whether the newest step of `conversations/<uuid>.db` waits on the user. False when the database has no
  /// `-wal` beside it (never opened then), cannot be opened, or has no step.
  pub fn waiting(db: &Path) -> bool;
  ```
- `testdata/steps.sql`: the `steps` table DDL copied verbatim from the spec's source (header comment: Antigravity
  CLI 1.5.19, read 2026-11-28):
  ```sql
  CREATE TABLE `steps` (`idx` integer,`step_type` integer NOT NULL DEFAULT 0,`status` integer NOT NULL DEFAULT 0,`has_subtrajectory` numeric NOT NULL DEFAULT false,`metadata` blob,`error_details` blob,`permissions` blob,`task_details` blob,`render_info` blob,`step_payload` blob,`step_format` integer NOT NULL DEFAULT 0,PRIMARY KEY (`idx`));
  ```

- [ ] **Step 1: Write the failing tests** on a temp-dir database created in WAL mode from `steps.sql` (keep the
  writer connection open so the `-wal` exists):
  ```rust
  #[test] fn the_newest_step_decides() { /* rows (0,14,3),(1,15,3),(2,132,9) => true; then update idx 2 to 3 => false; add (3,132,2) => false */ }
  #[test] fn an_empty_or_foreign_database_is_not_waiting() { /* no rows => false; a database without a steps table => false */ }
  #[test] fn a_closed_database_is_not_opened() {
      // close the writer (the -wal goes), list the folder, call waiting(), list again: false, and the two listings are equal
  }
  ```
- [ ] **Step 2: Run** `cargo test --manifest-path src-tauri/Cargo.toml antigravity::steps` — FAIL.
- [ ] **Step 3: Implement** with `SELECT status FROM steps ORDER BY idx DESC LIMIT 1`.
- [ ] **Step 4: Run** the tests, the suite (the OpenCode tests still pass with the visibility change), clippy — PASS.
- [ ] **Step 5: Commit** `Antigravity: a pending permission from the newest step's status`.

---

### Task 4: The source, in the roster

**Files:**
- Modify: `src-tauri/src/antigravity/mod.rs`, `src-tauri/src/main.rs` (`poll_loop`, `opencode_risk`, the
  `stuck_of` call), `README.md`, `docs/DEVELOPMENT.md`,
  `docs/superpowers/specs/2026-10-07-other-agents-acp-notes.md`

**Interfaces:**
- Consumes: Task 1 `transcript::read`, Task 2 `presence::{list, open, is_agy}`, Task 3 `steps::waiting`,
  `registry::{stat, FileStat, dept_of, temp_dept, Session, Agent, Context}`.
- Produces:
  ```rust
  pub struct Source { /* data dir, per-conversation memo keyed on the transcript's (len, mtime), process table */ }
  impl Source {
      pub fn new() -> Self;                                   // ~/.gemini/antigravity-cli
      fn at(root: PathBuf, locks: PathBuf) -> Self;           // tests: a temp dir and a canned locks file
      pub fn roster(&mut self, now_ms: i64) -> Vec<Session>;
      /// The shown conversations' transcripts, for the Chronicon and the stuck check: (session id, its file).
      pub fn files(&self) -> Vec<(String, FileStat)>;
  }
  pub fn build(open: &[presence::Open], reads: &HashMap<String, (transcript::Read, Option<String>)>, waiting: &HashMap<String, i64>, now_ms: i64) -> Vec<Session>;
  ```
- Paths under the data dir: `presence/`, `cache/last_conversations.json`, `annotations/<id>.pbtxt`,
  `brain/<id>/.system_generated/logs/transcript.jsonl`, `conversations/<id>.db`.
- `Session` fields: `id` = the uuid; `name` = the title, else the uuid's first 8 characters; `title` = the text
  between the quotes of the annotation's `title:"…"` line (None without the file); `pid`, `cwd` from `Open`;
  `dept`/`temp` through `temp_dept` / `dept_of` as `opencode::build` does; `task`, `context` from `Read`;
  `source: Agent::Antigravity`; `orca`, `web`, `limit`, `helpers` empty.
- Status: `Read.status`, except **`waiting`** when `Read.pending` is some **and** `steps::waiting(db)`: then
  `waiting_for = Some("permission")`, `asks = Read.pending`, `since_ms` = when this tick first saw it waiting (kept
  in the `Source`, dropped when it stops). Otherwise `since_ms = Read.since_ms`.
- Cost rules: the process table is listed at most every 5 s and only while `presence/` exists; with no `agy`
  process the tick reads nothing else; `/proc/locks` and `presence/` are read each tick only when an `agy` runs;
  a transcript is re-read only when its (len, mtime) changed; `steps::waiting` is called only when `Read.pending`
  is some.

- [ ] **Step 1: Write the failing tests** in `mod.rs`:
  ```rust
  #[test] fn build_makes_a_scribe_per_open_conversation() { /* one Open, Read busy with task/context, title "Fix the gate" => Session exact on id, name, title, pid, cwd, dept, status "busy", source Antigravity, orca None */ }
  #[test] fn a_pending_call_on_a_waiting_step_is_a_petition() { /* waiting {id: 5000} => status "waiting", waiting_for "permission", asks "command: ls -la", since_ms 5000 */ }
  #[test] fn without_a_title_the_name_is_the_short_id() { /* name "10944192" */ }
  #[test] fn a_quit_agy_takes_its_scribe_away() { /* Source::at on a temp dir: lock + transcript ending on a pending call, locks file naming pid P, lister giving P => 1 session; lister giving nothing => 0 sessions */ }
  #[test] fn nothing_is_read_without_a_data_dir() { /* Source::at(missing) => roster empty, lister never called */ }
  #[test] fn the_roster_serializes_its_source() { /* JSON contains "source":"antigravity" and no "opencodeRequest" value */ }
  ```
  In `main.rs` tests, beside `an_opencode_petition_gets_its_risk_from_its_request`: a waiting Antigravity session
  with `asks` `"command: git push --force"` gets `risk` `Some("git push --force")`; with `"edit: /a"` None.

- [ ] **Step 2: Run** `cargo test --manifest-path src-tauri/Cargo.toml antigravity` — FAIL.
- [ ] **Step 3: Implement** `Source` (a `lister: fn(&mut System) -> Vec<(u32, String)>` field replaced in tests,
  as `opencode::Source` does) and `build`.
- [ ] **Step 4: Wire `poll_loop`**: `let mut antigravity = antigravity::Source::new();`, its roster appended after
  OpenCode's (through `registry::track_compaction` like `theirs`); `opencode_risk` renamed `request_risk` and
  applied to `Agent::OpenCode | Agent::Antigravity`; where `monitor::stuck_of` gets `last_write`, an Antigravity
  session gets its transcript's `mtime_ms` from `antigravity.files()` (so "silent" works for it, unlike OpenCode).
- [ ] **Step 5: Docs.** README: the optional-requirement line beside OpenCode's; a section "Antigravity sessions"
  after "OpenCode sessions" (what shows; the scribe leaves when `agy` quits; a permission prompt shows as a
  petition **answered in Antigravity's own terminal**; not seen: the desktop IDE, remote agents, conversations
  nobody has open; Linux pairs lock and process exactly, other systems by folder, unverified there); the files
  table rows for the five paths, read-only; the "Flag stuck sessions" row (Antigravity: both checks).
  `docs/DEVELOPMENT.md`: the module row. ACP notes: "Done for the Antigravity CLI (2026-11-28) … see
  `2026-11-28-antigravity-design.md`".
- [ ] **Step 6: Run** the suite and clippy — PASS. Then on this machine: `cargo tauri dev` with an `agy` open in a
  scratch folder; the scribe appears, turns busy on a prompt, shows the petition on a permission prompt, leaves on
  quit. `node tools/adm.mjs status` shows it with `source` `antigravity`.
- [ ] **Step 7: Commit** `Antigravity: its conversations in the roster`.

---

### Task 5: Chronicon and Tithe

**Files:**
- Create: `src-tauri/src/chronicle/antigravity.rs`
- Modify: `src-tauri/src/chronicle/mod.rs`, `src-tauri/src/main.rs` (`poll_loop`), `README.md` (Chronicon / Tithe
  lines that name OpenCode)

**Interfaces:**
- Consumes: `antigravity::Source::files()`, `antigravity::transcript::{arg, prompt_text}`, the chronicle's
  `read_new`, `extract_line`, `track_turn`, `wanted`, `turn_wanted`, `Cursor`, `Src`, `Found`.
- Produces:
  ```rust
  // chronicle/antigravity.rs
  #[derive(Default)] pub struct AgCursor { pub(super) cur: Cursor, pub(super) open: Option<i64>, pub(super) calls: std::collections::VecDeque<String> }
  /// One transcript record as Claude transcript lines.
  pub(super) fn claude_lines(st: &mut AgCursor, rec: &serde_json::Value) -> Vec<String>;

  // chronicle/mod.rs
  pub fn read_antigravity(&mut self, roster: &[Session], files: &[(String, FileStat)], now_ms: i64) -> Vec<Event>;
  pub fn antigravity_turns(&self) -> impl Iterator<Item = (String, TurnSummary)> + '_;
  ```
- Translation (ids are synthetic: the transcript has none):
  | Record | Claude lines |
  |---|---|
  | `USER_INPUT` | `{"type":"user","timestamp":created_at,"message":{"content":prompt_text(content)}}`; sets `open` when none |
  | `PLANNER_RESPONSE` | `{"type":"assistant","timestamp":…,"message":{"id":"agy-<step_index>","model":model,"providerID":"google","content":[tool_use…],"usage":{"input_tokens","output_tokens","cache_read_input_tokens":cache_read_tokens,"cache_creation_input_tokens":0}}}`; each tool call gets id `agy-<step_index>-<n>`, pushed on `calls`. Without `tool_calls` and with `open` set: also `{"type":"system","subtype":"turn_duration","durationMs":created − open,…}` and `open` cleared |
  | `GENERIC` | pops the oldest id of `calls`: `{"type":"user",…,"message":{"content":[{"type":"tool_result","tool_use_id":id,"content":content or error,"is_error":…}]}}`. `is_error`: true for status `ERROR`, else from `Command exited with code N` in the content (N ≠ 0), else null. With `calls` empty: nothing |
  | anything else | nothing |
- Tool names: `run_command` → `Bash` with `{"command": arg(CommandLine)}`; `write_file` → `Write`, `edit_file` →
  `Edit`, `read_file` → `Read`, each with `{"file_path": arg(Path)}`; any other name unchanged with its args.
- `providerID` `"google"` keeps every Antigravity token out of the Anthropic usage window (the existing
  `in_window` rule), whatever the model.
- `read_antigravity`: for each `(id, file)` whose session is in the roster with `source == Agent::Antigravity`,
  `read_new(file, self.offsets.get(path), today_start, …)` exactly as `read_transcripts` does for a session's main
  transcript (same offset map, same today-only backfill, `Src.live` false during it), each line through
  `claude_lines`, then `track_turn` / `extract_line`, then `self.absorb`. Cursors live in a new
  `ag: HashMap<String, AgCursor>` on `Chronicle`, pruned to the ids in `files`.

- [ ] **Step 1: Write the failing tests** in `chronicle/mod.rs` tests, beside the OpenCode ones and with the same
  helpers:
  ```rust
  #[test] fn antigravity_tools_give_the_same_events_as_claude_ones() { /* a turn: prompt, planner run_command "cargo test" + result "exited with code 0", planner run_command "git commit -m \"agy: x\"" + result, final answer => the same event kinds read_opencode's twin test expects for a test run and a commit */ }
  #[test] fn antigravity_tokens_turns_and_files() { /* planner tokens 100 in / 20 out / 50 cache read => Tithe usage of the dept; write_file + edit_file paths in the card's turn files; a turn_duration of created(final) − created(prompt) */ }
  #[test] fn antigravity_tokens_never_count_in_the_usage_window() { /* model "claude-opus-5-5-high" run through Antigravity => usage.in_window false */ }
  #[test] fn a_denied_call_is_an_error_result() { /* GENERIC status ERROR "user denied permission…" => tool_result is_error true, the next record pairs with the next call */ }
  #[test] fn chronicle_reads_an_antigravity_transcript_once() { /* a temp transcript file: first read gives events, second none; appended lines give only the new ones; a session not in the roster is not read */ }
  ```
- [ ] **Step 2: Run** `cargo test --manifest-path src-tauri/Cargo.toml chronicle` — FAIL.
- [ ] **Step 3: Implement** `chronicle/antigravity.rs`, `read_antigravity`, `antigravity_turns`.
- [ ] **Step 4: Wire `poll_loop`**: after `read_opencode`,
  `ev.extend(c.read_antigravity(&roster, &antigravity.files(), now));` and `turns.extend(c.antigravity_turns());`.
- [ ] **Step 5: Docs.** README: where the Chronicon and the Tithe sections say what OpenCode contributes, the same
  for Antigravity; the usage-window sentence ("OpenCode tokens count only from Anthropic models") gains
  "Antigravity tokens never count".
- [ ] **Step 6: Run** the suite and clippy — PASS. Live: a turn in `agy` that runs a command and edits a file shows
  in the Chronicon (`node tools/adm.mjs chronicle`) and in the Tithe of its department.
- [ ] **Step 7: Commit** `Antigravity: Chronicon events and Tithe tokens from the transcript`.

---

### Task 6: Rank, model name and context window

**Files:**
- Modify: `ui/ranks.js`, `ui/card.js`, `ui/settings.js`, `ui/index.html`, their tests (`ui/card.test.mjs`, the
  test that covers `rankOf`, the settings panel test), `README.md` (settings table), `docs/DEVELOPMENT.md` if it
  describes `rankOf`

**Interfaces:**
- `rankOf(model)` (`ui/ranks.js`), spec table "Rank":
  - `high`: `/opus|fable|carbon/i`, or `/orchestrator/i` without `/neon/i`
  - `novice`: `/haiku|hydrogen/i`
  - `standard`: everything else (`neon`, `sonnet`, unknown)
- `modelName(model)` (`ui/card.js`): the family words gain `carbon|neon|hydrogen|orchestrator` (capitalised as
  today: "Neon").
- `windowOf(model)` (`ui/card.js`): `settings.ctxGemini` when `/gemini/i` matches, before the existing rule.
- New setting `ctxGemini`: `[512, 8, 10_000]` in `NUM` (`ui/settings.js`), an input in `ui/index.html` after
  "Other models", label `Gemini (Antigravity)`, unit `k tok`.
- A waiting Antigravity session has no Orca handle and no `opencodeRequest`: `answerable(s)` must be false for it
  (card, toast row, phone) with no code change expected; the test pins it.

- [ ] **Step 1: Write the failing tests**
  ```js
  // ranks
  for (const [m, r] of [['gemini-4-carbon-high','high'],['gemini-pro-orchestrator','high'],['gemini-pro-orchestrator-neon','standard'],
                        ['gemini-4-neon-xhigh','standard'],['gemini-4-hydrogen-low','novice'],['gemini-4-argon-high','standard'],
                        ['claude-opus-5-5-high','high'],['claude-haiku-5-5','novice'],[undefined,'standard']]) assert.equal(rankOf(m), r, m);
  // card: a session with context {tokens: 256000, model: 'gemini-4-neon-high'} and settings.ctxGemini 512
  //   => the context line reads "256k / 512k (50%)" and the model line starts with "Neon · "
  // card: {status:'waiting', waitingFor:'permission', source:'antigravity', asks:'command: ls -la'} => answerable(s) === false, the asks text is shown, no answer button visible
  // settings: ctxGemini defaults to 512, saves, and clamps to 8..10000
  ```
- [ ] **Step 2: Run** `for t in ui/*.test.mjs; do node "$t" || echo "FAIL $t"; done` — FAIL on the new cases only.
- [ ] **Step 3: Implement** the four changes.
- [ ] **Step 4: Run** the node tests — all PASS. Open the remote view or `cargo tauri dev`: an Antigravity scribe
  on Carbon wears the high rank, its card shows the Gemini window.
- [ ] **Step 5: Docs.** README settings table: the `Gemini (Antigravity)` context row, and the rank sentence where
  the ranks are described (Carbon high, Neon standard, Hydrogen novice).
- [ ] **Step 6: Commit** `Antigravity: its models' ranks and context window`.

---

### Task 7: End to end

**Files:** none expected; a fix goes in its own commit `Antigravity: …`.

- [ ] **Step 1:** Full checks from a clean tree: `cargo fmt --check --manifest-path src-tauri/Cargo.toml`, the
  Rust tests, clippy, the node tests, `node tools/art_gate.mjs`.
- [ ] **Step 2:** Build and install as the developer guide says, run the app beside two `agy` conversations (one
  default mode, one `--mode auto`) and a Claude Code session. Check against the spec's "What can be shown" table,
  row by row, and that `ls -la ~/.gemini/antigravity-cli ~/.gemini/antigravity-cli/conversations` shows no file
  the app created (no `-wal`/`-shm` left after both `agy` quit).
- [ ] **Step 3:** Leave the app running 10 minutes with an idle `agy`: `administratum.log` has no Antigravity line
  repeating each tick, CPU stays where it was without `agy`.
- [ ] **Step 4:** Update the spec's status line to "implemented" with what the end-to-end run confirmed or
  corrected, commit `Spec: Antigravity sessions, as built`.

## Not in this plan (the spec's open points)

Answering a prompt through Orca, questions (`ASK_QUESTION`), subagents as helpers, the "Open in Orca" link, the
desktop IDE, Windows and macOS verification.
