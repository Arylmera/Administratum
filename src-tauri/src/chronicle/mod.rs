//! Chronicon: events and Tithe (tokens + working time) read incrementally from Claude Code transcripts and
//! OpenCode's message rows (fed in as transcript lines). Read-only on `~/.claude` and OpenCode; everything it
//! writes lives in the app data dir.
use crate::{
    registry::{self, Agent, FileStat, Repeat, Session, TurnSummary},
    status,
};
use chrono::{Local, NaiveDate, NaiveDateTime, TimeZone, Timelike};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    collections::{BTreeMap, HashMap, HashSet, VecDeque},
    fs,
    io::{BufRead, BufReader, Read, Seek, SeekFrom, Write},
    path::{Path, PathBuf},
};

mod antigravity;
mod opencode;
pub use antigravity::{feed_antigravity, AgCursor};
pub use opencode::{feed_opencode, Msg, OcCursor, OPENCODE_BATCH};
mod report;
pub use report::{report, write_capture};
mod honours;
pub use honours::{honours_of, Honours};
pub mod conflict;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Event {
    pub ts: i64,
    pub kind: String,
    pub session_id: String,
    pub name: String,
    pub dept: String,
    /// Subagent kind when the event comes from a subagent transcript.
    pub helper: Option<String>,
    /// Masked on the way out (mask.rs): the WebView, the remote view and the day file on disk get no secret.
    #[serde(serialize_with = "crate::mask::ser")]
    pub detail: String,
    /// A `limit` event's reset hour and the time its transcript line was written (the usage window's ceilings).
    /// Added after 0.6.8: older lines and other kinds have none.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reset_ms: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub hit_ms: Option<i64>,
}

impl Event {
    /// A session's own event (no helper).
    pub fn for_session(ts: i64, kind: &str, s: &Session, detail: String) -> Self {
        Event { ts, kind: kind.into(), session_id: s.id.clone(), name: s.name.clone(), dept: s.dept.clone(), helper: None, detail, reset_ms: None, hit_ms: None }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Tokens {
    pub input: u64,
    pub output: u64,
    pub cache_read: u64,
    pub cache_write: u64,
}

impl Tokens {
    pub fn total(&self) -> u64 {
        self.input + self.output + self.cache_read + self.cache_write
    }
    /// Everything but cache reads: what the token alert compares (cache reads are cheap and dwarf the rest).
    pub fn fresh(&self) -> u64 {
        self.input + self.output + self.cache_write
    }
    fn minus(&self, o: &Tokens) -> Tokens {
        Tokens {
            input: self.input.saturating_sub(o.input),
            output: self.output.saturating_sub(o.output),
            cache_read: self.cache_read.saturating_sub(o.cache_read),
            cache_write: self.cache_write.saturating_sub(o.cache_write),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Share {
    pub tokens: u64,
    pub busy_ms: u64,
    /// Finished main-session turns (a department's day; zero in `hourly`). Added after 0.6.5, as the next two.
    #[serde(default, skip_serializing_if = "is_zero")]
    pub turns: u32,
    /// Files changed (Edit, Write, MultiEdit, NotebookEdit; subagents included), relative to the session's cwd
    /// when inside it, sorted, at most MAX_DAY_FILES; the rest counted in `more_files`.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub files: Vec<String>,
    #[serde(default, skip_serializing_if = "is_zero")]
    pub more_files: u32,
    /// The longest finished main-session turn (a department's day; zero in `hourly`), for the Hall of Honours.
    /// Added after 0.6.8: older day files read 0.
    #[serde(default, skip_serializing_if = "is_zero_ms")]
    pub max_turn_ms: u64,
}

fn is_zero(n: &u32) -> bool {
    *n == 0
}

fn is_zero_ms(n: &u64) -> bool {
    *n == 0
}

pub const MAX_DAY_FILES: usize = 200;

impl Share {
    fn add_file(&mut self, p: String) {
        match self.files.binary_search(&p) {
            Ok(_) => {}
            // ponytail: past the cap a file edited twice counts twice in more_files; the report only says "+N more".
            Err(_) if self.files.len() >= MAX_DAY_FILES => self.more_files += 1,
            Err(i) => self.files.insert(i, p),
        }
    }
}

/// One session's tokens of the day (subagents included), for the token alert and the Chronicon.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SessionTithe {
    pub name: String,
    pub dept: String,
    pub fresh: u64,
    pub total: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Tithe {
    pub day: String,
    pub tokens: Tokens,
    pub by_project: BTreeMap<String, Share>,
    pub by_model: BTreeMap<String, u64>,
    pub busy_ms: u64,
    pub hourly: Vec<Share>,
    /// By session id. Added after 0.6.5: older day files have none.
    #[serde(default)]
    pub by_session: BTreeMap<String, SessionTithe>,
    /// New tokens (`Tokens::fresh`, Anthropic only) per 5 minutes of local time, FINE_BUCKETS of them, for the usage
    /// window (`window_of`). Added after 0.6.8: older day files have none and give no window share.
    #[serde(default)]
    pub fine: Vec<u64>,
    /// When `fine` started on a day whose file came from before it (its first token then): the buckets before it are
    /// incomplete. None for a day `fine` covers from its start.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub fine_since: Option<i64>,
}

pub const FINE_BUCKETS: usize = 288;

impl Tithe {
    pub fn new(day: &str) -> Self {
        Tithe {
            day: day.into(),
            tokens: Tokens::default(),
            by_project: BTreeMap::new(),
            by_model: BTreeMap::new(),
            busy_ms: 0,
            hourly: vec![Share::default(); 24],
            by_session: BTreeMap::new(),
            fine: vec![0; FINE_BUCKETS],
            fine_since: None,
        }
    }
    fn add_tokens(&mut self, dept: &str, model: &str, t: &Tokens, ts: i64, in_window: bool) {
        let (n, hour) = (t.total(), hour_of(ts));
        if in_window {
            if self.fine.len() != FINE_BUCKETS {
                // a day file from before `fine` loads with none: it is complete only from now on
                self.fine_since.get_or_insert(ts);
                self.fine.resize(FINE_BUCKETS, 0);
            }
            self.fine[fine_of(ts)] += t.fresh();
        }
        self.tokens.input += t.input;
        self.tokens.output += t.output;
        self.tokens.cache_read += t.cache_read;
        self.tokens.cache_write += t.cache_write;
        self.by_project.entry(dept.into()).or_default().tokens += n;
        *self.by_model.entry(model.into()).or_default() += n;
        self.hourly[hour].tokens += n;
    }
    fn add_session(&mut self, s: &Session, t: &Tokens) {
        let e = self.by_session.entry(s.id.clone()).or_default();
        e.name.clone_from(&s.name);
        e.dept.clone_from(&s.dept);
        e.fresh += t.fresh();
        e.total += t.total();
    }
    fn add_busy(&mut self, dept: &str, ms: u64, hour: usize) {
        self.busy_ms += ms;
        self.by_project.entry(dept.into()).or_default().busy_ms += ms;
        self.hourly[hour].busy_ms += ms;
    }
}

/// Token delta of one assistant message, at its transcript timestamp.
#[derive(Debug, PartialEq)]
pub struct Usage {
    pub ts: i64,
    pub model: String,
    pub tokens: Tokens,
    /// Counts toward the Anthropic usage window: a Claude Code line, or an OpenCode row with `providerID` "anthropic".
    pub in_window: bool,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DaySummary {
    pub day: String,
    pub events: u32,
    pub tokens: u64,
    pub busy_ms: u64,
}

// ---- local time -------------------------------------------------------------------------------

fn local(ms: i64) -> chrono::DateTime<Local> {
    Local.timestamp_millis_opt(ms).earliest().unwrap_or_else(Local::now)
}

/// "YYYY-MM-DD" of `ms` in the system's local timezone.
pub fn day_of(ms: i64) -> String {
    local(ms).format("%Y-%m-%d").to_string()
}

fn hour_of(ms: i64) -> usize {
    local(ms).hour() as usize
}

/// The 5-minute bucket of `ms` in its local day (`Tithe::fine`), by local wall-clock time (`day_fine` maps it back).
// shortcut: on the autumn change the repeated hour's two passes share their buckets (mapped to the first); fine for a gauge.
fn fine_of(ms: i64) -> usize {
    let t = local(ms);
    (t.hour() * 60 + t.minute()) as usize / 5
}

/// Ms of local midnight starting the day that contains `ms`.
fn midnight_ms(ms: i64) -> i64 {
    let date = local(ms).date_naive();
    Local.from_local_datetime(&date.and_hms_opt(0, 0, 0).unwrap_or_default()).earliest().map_or(ms, |d| d.timestamp_millis())
}

/// `n` local days ending with the day of `ms`, newest first.
fn last_days(ms: i64, n: u64) -> Vec<String> {
    let today = local(ms).date_naive();
    (0..n).filter_map(|i| today.checked_sub_days(chrono::Days::new(i))).map(|d| d.format("%Y-%m-%d").to_string()).collect()
}

/// A real calendar day written exactly "YYYY-MM-DD" (also keeps command input out of paths).
pub fn valid_day(s: &str) -> bool {
    s.len() == 10 && NaiveDate::parse_from_str(s, "%Y-%m-%d").is_ok()
}

// ---- extraction (pure) ------------------------------------------------------------------------

struct Pending {
    name: String,
    command: String,
}

/// Per-transcript memory carried between polls.
#[derive(Default)]
pub struct Cursor {
    pending: HashMap<String, Pending>,
    msgs: HashMap<String, Tokens>,
    turn: TurnSummary,
    /// Live pushes read from this transcript, not yet taken by `Chronicle::take_ci`.
    ci: Vec<CiPush>,
}

/// A live `git push` of a session, for the CI watcher (ci.rs): who pushed, from where, what the command and git said.
/// A side record next to `Found`: never serialized, never sent to the UI. Not made for a backfill read, for a failed
/// call or for `git -C <dir> push` (the repo is not the session's).
#[derive(Clone, Debug, PartialEq)]
pub struct CiPush {
    pub session_id: String,
    pub name: String,
    pub dept: String,
    /// The session's working directory.
    pub cwd: String,
    /// The push command line, from `git` to the next `&&`, `;`, `|` or newline.
    pub command: String,
    /// What the call printed, as read.
    pub output: String,
}

// ponytail: both maps are cleared when full; only orphaned tool_uses (interrupted turns) pile up.
const CAP: usize = 256;

pub struct Src<'a> {
    pub session_id: &'a str,
    pub name: &'a str,
    pub dept: &'a str,
    pub helper: Option<&'a str>,
    /// The session's current git branch, for a live read only (a backfill may predate a checkout): what a
    /// bare `git push` pushed when neither the command nor its output says.
    pub branch: Option<&'a str>,
    /// The session's working directory (a live push's repo is found from it).
    pub cwd: &'a str,
    /// The line was read on a pass that is not the first read of its transcript (not a backfill): only a live push
    /// starts a CI watch.
    pub live: bool,
}

const TEST_RUNNERS: [&str; 9] = ["cargo test", "npm test", "npm run test", "pnpm test", "yarn test", "pytest", "vitest", "jest", "go test"];
const TASK_DONE_MS: u64 = 300_000;

/// Working time of one finished main-session turn, stamped at the turn's end.
#[derive(Debug, PartialEq)]
pub struct Turn {
    pub ts: i64,
    pub ms: u64,
}

/// Events, token deltas and turn durations found in transcript lines.
/// ..., and the files edited (timestamp, path as written).
pub type Found = (Vec<Event>, Vec<Usage>, Vec<Turn>, Vec<(i64, String)>);

/// `extract_line` over every line of `text`.
#[cfg(test)]
pub fn extract(cur: &mut Cursor, text: &str, min_ts: i64, src: &Src, now_ms: i64) -> Found {
    let mut out = Found::default();
    for line in text.lines().filter(|l| wanted(l)) {
        extract_line(cur, line, min_ts, src, now_ms, &mut out);
    }
    out
}

/// Whether `extract_line` can find anything in `line`: it must hold one of the keys it acts on.
/// A cheap substring check that spares parsing most lines.
pub fn wanted(line: &str) -> bool {
    ["tool_use", "tool_result", "\"usage\"", "turn_duration"].iter().any(|k| line.contains(k))
}

/// Events, token deltas and turn durations of one whole transcript line, into `out`. Entries
/// stamped before `min_ts` are skipped (first scan: today only); tool_use -> tool_result pairing
/// spans calls via `cur`.
pub fn extract_line(cur: &mut Cursor, line: &str, min_ts: i64, src: &Src, now_ms: i64, out: &mut Found) {
    let (events, usage, turns, edits) = out;
    let Ok(v) = serde_json::from_str::<Value>(line) else { return };
    // A fork's file opens with a copy of its parent's history, still under the parent's id: the parent counts it.
    if v["sessionId"].as_str().is_some_and(|id| id != src.session_id) {
        return;
    }
    let ts = v["timestamp"].as_str().and_then(registry::iso_utc_ms);
    if min_ts > i64::MIN && ts.is_none_or(|t| t < min_ts) {
        return;
    }
    let ts = ts.unwrap_or(now_ms);
    let mut emit = |kind: &str, detail: String| {
        events.push(Event {
            ts,
            kind: kind.into(),
            session_id: src.session_id.into(),
            name: src.name.into(),
            dept: src.dept.into(),
            helper: src.helper.map(str::to_string),
            detail,
            reset_ms: None,
            hit_ms: None,
        })
    };
    let msg = &v["message"];
    match v["type"].as_str() {
        Some("assistant") => {
            for b in msg["content"].as_array().into_iter().flatten().filter(|b| b["type"] == "tool_use") {
                if let Some(p) = edited_path(b) {
                    edits.push((ts, p.into()));
                }
                if cur.pending.len() >= CAP {
                    cur.pending.clear();
                }
                let p = Pending { name: b["name"].as_str().unwrap_or("tool").into(), command: b["input"]["command"].as_str().unwrap_or("").into() };
                cur.pending.insert(b["id"].as_str().unwrap_or("").into(), p);
            }
            let model = msg["model"].as_str().unwrap_or("");
            let u = &msg["usage"];
            if u.is_null() || model.is_empty() || model == "<synthetic>" {
                return;
            }
            let f = |k: &str| u[k].as_u64().unwrap_or(0);
            let t = Tokens { input: f("input_tokens"), output: f("output_tokens"), cache_read: f("cache_read_input_tokens"), cache_write: f("cache_creation_input_tokens") };
            // One line per content block of the same message: count each message id once, at its last usage.
            let seen = match msg["id"].as_str() {
                Some(id) => {
                    if cur.msgs.len() >= CAP && !cur.msgs.contains_key(id) {
                        cur.msgs.clear();
                    }
                    cur.msgs.insert(id.into(), t.clone()).unwrap_or_default()
                }
                None => Tokens::default(),
            };
            let d = t.minus(&seen);
            if d.total() > 0 {
                // Claude Code lines carry no providerID; OpenCode's translation always does (opencode.rs).
                let in_window = msg["providerID"].as_str().is_none_or(|p| p == "anthropic");
                usage.push(Usage { ts, model: model.into(), tokens: d, in_window });
            }
        }
        Some("user") => {
            for b in msg["content"].as_array().into_iter().flatten().filter(|b| b["type"] == "tool_result") {
                let p = b["tool_use_id"].as_str().and_then(|id| cur.pending.remove(id));
                for (kind, detail) in classify(p.as_ref(), b, src.branch) {
                    emit(kind, detail);
                }
                if let Some(push) = ci_push(p.as_ref(), b, src).filter(|_| src.live) {
                    cur.ci.push(push);
                }
            }
        }
        Some("system") if v["subtype"] == "turn_duration" => {
            let ms = v["durationMs"].as_u64().unwrap_or(0);
            // A subagent's (sidechain) turn runs inside its parent's turn: counting it would double count.
            if src.helper.is_none() && v["isSidechain"] != true {
                turns.push(Turn { ts, ms });
            }
            if ms >= TASK_DONE_MS {
                emit("task-done", fmt_duration(ms));
            }
        }
        _ => {}
    }
}

pub const MAX_TURN_FILES: usize = 50;
const EDIT_TOOLS: [&str; 4] = ["Edit", "Write", "MultiEdit", "NotebookEdit"];

/// Whether `track_turn` can use `line`: a user line (a prompt starts a turn) or one with a tool call.
pub fn turn_wanted(line: &str) -> bool {
    line.contains("\"type\":\"user\"") || line.contains("tool_use")
}

/// Folds one main-transcript line into the session's turn: a real prompt (not tool results, not a meta or
/// local-command line such as `/clear`) starts a new turn; each tool_use counts; an edit adds its file once.
// ponytail: a line with tool calls is parsed again here (extract_line parsed it too); cheap next to the disk read.
pub fn track_turn(turn: &mut TurnSummary, line: &str, cwd: &str) {
    let Ok(v) = serde_json::from_str::<Value>(line) else { return };
    let ts = v["timestamp"].as_str().and_then(registry::iso_utc_ms);
    let content = &v["message"]["content"];
    match v["type"].as_str() {
        Some("user") => {
            let prompt = match content {
                Value::String(t) => !t.contains("<command-name>") && !t.contains("<local-command"),
                Value::Array(a) => !a.iter().any(|b| b["type"] == "tool_result"),
                _ => false,
            };
            if prompt && v["isMeta"] != true {
                *turn = TurnSummary { started_ms: ts, last_ms: ts, ..Default::default() };
            }
            for b in content.as_array().into_iter().flatten().filter(|b| b["type"] == "tool_result") {
                let shell = b["tool_use_id"].as_str().and_then(|id| turn.calls.get(id)).is_some_and(|(tool, _, _)| conflict::SHELL_TOOLS.contains(&tool.as_str()));
                if let Some(port) = conflict::port_in_use(&result_text(&b["content"])).filter(|_| shell) {
                    turn.port_in_use = Some(port);
                }
                track_result(turn, b);
            }
        }
        Some("assistant") => {
            turn.last_ms = ts.or(turn.last_ms);
            let msg = v["message"]["id"].as_str().unwrap_or("");
            for b in content.as_array().into_iter().flatten().filter(|b| b["type"] == "tool_use") {
                turn.tools += 1;
                track_call(turn, b, msg);
                if let Some(p) = edited_path(b) {
                    add_file(turn, p, cwd);
                }
            }
        }
        _ => {}
    }
}

/// The file a tool_use block changes, if it is an edit.
fn edited_path(b: &Value) -> Option<&str> {
    if !b["name"].as_str().is_some_and(|n| EDIT_TOOLS.contains(&n)) {
        return None;
    }
    b["input"]["file_path"].as_str().or(b["input"]["notebook_path"].as_str())
}

/// Tools that wait on something else by design: calling them again and again is polling, not a loop.
const POLLING_TOOLS: [&str; 3] = ["BashOutput", "TaskOutput", "KillShell"];

/// The key a polling call (a polling tool, a bare `sleep` or `watch`) is kept under: it ends the run, never counts.
const POLLING: &str = "\u{0}polling";

/// Folds one tool call into the loop watch: a polling call ends the run; every call waits for its result
/// (`track_result`), an edit included (a failed edit retried with the same error is a loop too).
fn track_call(turn: &mut TurnSummary, b: &Value, msg: &str) {
    let name = b["name"].as_str().unwrap_or("tool");
    let cmd = b["input"]["command"].as_str().unwrap_or("").trim();
    let polling = POLLING_TOOLS.contains(&name) || (name == "Bash" && (cmd == "sleep" || cmd.starts_with("sleep ") || cmd.starts_with("watch ")));
    if polling {
        turn.repeat = None;
    }
    if turn.calls.len() >= CAP {
        turn.calls.clear(); // ponytail: only interrupted calls pile up
    }
    let key = if polling { POLLING.to_string() } else { format!("{name}{}", b["input"]) };
    turn.calls.insert(b["id"].as_str().unwrap_or("").into(), (name.into(), key, msg.into()));
}

/// Folds a call's result into the run: the same call with the same error (volatile parts masked) adds one, once per
/// message; another error starts a new run; a success ends it (a successful edit included); a polling result is
/// ignored.
fn track_result(turn: &mut TurnSummary, b: &Value) {
    let Some((tool, call, msg)) = b["tool_use_id"].as_str().and_then(|id| turn.calls.remove(id)) else { return };
    if call == POLLING {
        return;
    }
    if b["is_error"] != true {
        turn.repeat = None;
        return;
    }
    let key = format!("{call}\n{}", crate::mask::volatile(&result_text(&b["content"])));
    match &mut turn.repeat {
        Some(r) if r.key == key => {
            if r.msg != msg || msg.is_empty() {
                r.count += 1;
                r.msg = msg;
            }
        }
        run => *run = Some(Repeat { tool, key, count: 1, msg }),
    }
}

/// A file the turn changed, once, relative to `cwd`.
fn add_file(turn: &mut TurnSummary, p: &str, cwd: &str) {
    let p = relative(p, cwd);
    // ponytail: past the cap a file edited twice counts twice in more_files; the card only says "+N more".
    if turn.files.contains(&p) {
        return;
    }
    if turn.files.len() < MAX_TURN_FILES {
        turn.files.push(p);
    } else {
        turn.more_files += 1;
    }
}

/// `p` relative to `cwd` with forward slashes when inside it (ASCII case and either slash ignored), else `p` as is.
fn relative(p: &str, cwd: &str) -> String {
    let norm = |s: &str| s.replace('/', "\\").to_ascii_lowercase();
    let (np, nc) = (norm(p), norm(cwd.trim_end_matches(['\\', '/'])));
    if np.len() > nc.len() + 1 && np.starts_with(&nc) && np.as_bytes()[nc.len()] == b'\\' {
        p[nc.len() + 1..].replace('\\', "/")
    } else {
        p.to_string()
    }
}

/// The events of one tool result: what `classify_call` finds, and a port already in use (the result names it).
fn classify(p: Option<&Pending>, b: &Value, branch: Option<&str>) -> Vec<(&'static str, String)> {
    let mut out = classify_call(p, b, branch);
    // only what a shell printed: a Read or Grep quoting EADDRINUSE is no port in use
    if let Some(port) = p.filter(|p| conflict::SHELL_TOOLS.contains(&p.name.as_str())).and_then(|_| conflict::port_in_use(&result_text(&b["content"]))) {
        out.push(("port-in-use", format!("port {port}")));
    }
    out
}

/// The CI side record of a push result: a successful `git push` in a Bash call, run in the session's own repo.
/// Detected like `classify_call`'s `push` event (same command rules); the caller keeps it for a live read only.
fn ci_push(p: Option<&Pending>, b: &Value, src: &Src) -> Option<CiPush> {
    let p = p.filter(|p| p.name == "Bash")?;
    if b["is_error"].as_bool() == Some(true) {
        return None;
    }
    let head = p.command.split("<<").next().unwrap_or("");
    let (i, j) = git_sub(head, "push")?;
    if head[i..j].contains(" -C") {
        return None;
    }
    Some(CiPush { session_id: src.session_id.into(), name: src.name.into(), dept: src.dept.into(), cwd: src.cwd.into(), command: segment(head, i).into(), output: result_text(&b["content"]) })
}

fn classify_call(p: Option<&Pending>, b: &Value, branch: Option<&str>) -> Vec<(&'static str, String)> {
    let is_error = b["is_error"].as_bool();
    let failed = is_error == Some(true);
    let text = result_text(&b["content"]);
    let (name, cmd) = p.map_or(("tool", ""), |p| (p.name.as_str(), p.command.as_str()));
    if name == "Bash" {
        // Match on the command line itself, not on a heredoc body it feeds (briefs, scripts).
        let head = cmd.split("<<").next().unwrap_or("");
        let mut git = vec![];
        if !failed && git_sub(head, "commit").is_some() && !head.contains("--dry-run") {
            git.push(("commit", commit_message(cmd)));
        }
        if let Some((i, j)) = git_sub(head, "push").filter(|_| !failed) {
            // `git -C <dir>` may push another repo than the session's: its branch says nothing then.
            let branch = branch.filter(|_| !head[i..j].contains(" -C"));
            git.push(("push", push_target(&head[j..], &text, branch)));
        }
        if !git.is_empty() {
            return git;
        }
        if let Some(runner) = test_runner(head) {
            let fail = is_error.unwrap_or_else(|| says_failed(&text));
            return vec![(if fail { "tests-fail" } else { "tests-pass" }, registry::clip(runner))];
        }
    }
    // A rejected permission prompt is the operator's choice, not an error.
    if failed && !text.contains("doesn't want to proceed") {
        let text = text.replace("<tool_use_error>", "").replace("</tool_use_error>", "");
        let line = text.lines().map(str::trim).filter(|l| !l.is_empty());
        let first = line.clone().find(|l| !l.starts_with("Exit code")).or_else(|| line.clone().next()).unwrap_or("");
        return vec![("tool-error", registry::clip(&format!("{name} · {first}")))];
    }
    vec![]
}

/// tool_result content: a plain string or an array of `{type:"text", text}` blocks.
fn result_text(c: &Value) -> String {
    match c {
        Value::String(s) => s.clone(),
        Value::Array(a) => a.iter().filter_map(|b| b["text"].as_str()).collect::<Vec<_>>().join("\n"),
        _ => String::new(),
    }
}

/// One shell command of `cmd` from `i`: up to the next `&&`, `;`, `|` or newline.
fn segment(cmd: &str, i: usize) -> &str {
    let s = &cmd[i..];
    s[..["&&", ";", "|", "\n"].iter().filter_map(|p| s.find(p)).min().unwrap_or(s.len())].trim()
}

/// The test-runner invocation in `cmd`, if any.
fn test_runner(cmd: &str) -> Option<&str> {
    let mjs = |w: &str| w.contains("test") && w.trim_matches(['"', '\'']).ends_with(".mjs");
    let node = cmd.find("node ").filter(|&i| segment(cmd, i).split_whitespace().any(mjs));
    let i = TEST_RUNNERS.iter().filter_map(|r| cmd.find(r)).chain(node).min()?;
    Some(segment(cmd, i))
}

/// "test result: FAILED" (cargo) or any "<n> failed" with n > 0 (cargo / pytest / jest summaries).
fn says_failed(text: &str) -> bool {
    let words: Vec<&str> = text.split(|c: char| c.is_whitespace() || c == ',' || c == ';').filter(|w| !w.is_empty()).collect();
    text.contains("test result: FAILED") || words.windows(2).any(|w| w[1].starts_with("failed") && w[0].parse::<u64>().is_ok_and(|n| n > 0))
}

/// First line of the commit message: heredoc body (`-F - <<'EOF'`, `-m "$(cat <<'EOF'`) or a
/// quoted/bare `-m` / `-am` / `--message` value; else the command clipped.
fn commit_message(cmd: &str) -> String {
    let after = &cmd[git_sub(cmd, "commit").map_or(0, |(i, _)| i)..];
    let heredoc = || after.find("<<").and_then(|i| after[i..].lines().skip(1).map(str::trim).find(|l| !l.is_empty()));
    let line = match message_flag(after) {
        Some(v) if v.starts_with("$(") => heredoc(),
        Some(v) => v.lines().next().map(str::trim),
        None if after.contains(" -F") => heredoc(),
        None => None,
    };
    registry::clip(line.filter(|l| !l.is_empty()).unwrap_or_else(|| segment(after, 0)))
}

/// Value of the first `-m` / `-qam` (any short-flag group ending in m) / `--message` flag.
fn message_flag(after: &str) -> Option<&str> {
    after.match_indices(" -").find_map(|(i, _)| {
        let rest = &after[i + 2..];
        let (flag, val) = match rest.strip_prefix("-message") {
            Some(v) => ("m", v),
            None => rest.split_at(rest.find(|c: char| !c.is_ascii_alphabetic()).unwrap_or(rest.len())),
        };
        if !flag.ends_with('m') {
            return None;
        }
        let val = val.trim_start_matches(['=', ' ']);
        Some(match val.chars().next() {
            Some(q @ ('"' | '\'')) => val[1..].split(q).next().unwrap_or(""),
            _ => val.split_whitespace().next().unwrap_or(""),
        })
    })
}

/// Where `git [global options] <sub>` starts in `cmd` and where it ends (`git -C dir push`, `git -c k=v commit`), if any.
fn git_sub(cmd: &str, sub: &str) -> Option<(usize, usize)> {
    cmd.match_indices("git ").filter(|&(i, _)| i == 0 || cmd[..i].ends_with([' ', '&', ';', '|', '(', '\n'])).find_map(|(i, _)| {
        let mut rest = &cmd[i + 4..];
        loop {
            rest = rest.trim_start_matches(' ');
            let word = rest.split_whitespace().next()?;
            if word == sub {
                return Some((i, cmd.len() - rest.len() + sub.len()));
            }
            if !word.starts_with('-') {
                return None;
            }
            // -C <dir> and -c <key=value> take the next word; --git-dir=… and friends are one word.
            let skip = if word == "-C" || word == "-c" { 2 } else { 1 };
            for _ in 0..skip {
                let w = rest.split_whitespace().next()?;
                rest = &rest[rest.find(w)? + w.len()..];
            }
        }
    })
}

/// What a push sent, "origin/main": the remote and branch from `args` (after `git push`), else from git's output
/// (`main -> main`, `set up to track 'origin/main'`), else `branch` (the session's own); "" when nothing says.
fn push_target(args: &str, output: &str, branch: Option<&str>) -> String {
    let seg = args.split(['&', ';', '|', '\n']).next().unwrap_or("");
    let mut words = vec![];
    let mut it = seg.split_whitespace();
    while let Some(w) = it.next() {
        if w == "-o" || w == "--push-option" || w == "--repo" {
            it.next(); // takes a value
        } else if !w.starts_with('-') && !w.contains('>') {
            words.push(w);
        }
    }
    let mut remote = words.first().map(|r| r.to_string());
    // `src:dst` pushes to dst; `+ref` forces; HEAD is the current branch, which only the output names.
    let mut target = words.get(1).map(|r| r.rsplit(':').next().unwrap_or(r).trim_start_matches('+')).filter(|r| !r.is_empty() && *r != "HEAD").map(str::to_string);
    if let Some(tracked) = output.lines().find_map(|l| l.split("set up to track '").nth(1)?.split('\'').next()) {
        let (r, b) = tracked.split_once('/').unwrap_or(("", tracked));
        remote = remote.or_else(|| Some(r.to_string()).filter(|r| !r.is_empty()));
        target = target.or_else(|| Some(b.to_string()));
    }
    // A ref update line: `   1a2b..3c4d  main -> main`, ` * [new branch]      feat -> feat`, ` + 1a2b...3c4d feat -> feat (forced update)`.
    let updated = || output.lines().find_map(|l| l.split(" -> ").nth(1)?.split_whitespace().next().map(|d| d.trim_start_matches("refs/heads/").to_string()));
    let target = target.or_else(updated).or_else(|| branch.map(str::to_string));
    match (remote, target) {
        (Some(r), Some(b)) => format!("{r}/{b}"),
        (_, Some(b)) => b,
        (Some(r), None) => r,
        (None, None) => String::new(),
    }
}

fn fmt_duration(ms: u64) -> String {
    let s = ms / 1000;
    if s >= 3600 {
        format!("{}h {:02}m", s / 3600, s / 60 % 60)
    } else {
        format!("{}m {:02}s", s / 60, s % 60)
    }
}

/// Lifecycle events between two rosters: arrived, left, petition, petition-answered, compaction
/// (none of arrived, left, compaction for the break-out room's temp sessions).
pub fn lifecycle(prev: &[Session], now: &[Session], now_ms: i64) -> Vec<Event> {
    let ev = |s: &Session, kind: &str, detail: String| Event::for_session(now_ms, kind, s, detail);
    let ask = |s: &Session| s.waiting_for.clone().unwrap_or_else(|| "input needed".into());
    let mut out = vec![];
    for s in now {
        let waiting = s.status == "waiting";
        match prev.iter().find(|p| p.id == s.id) {
            None => {
                if !s.temp {
                    out.push(ev(s, "arrived", s.cwd.clone()));
                }
                if waiting {
                    out.push(ev(s, "petition", ask(s)));
                }
            }
            Some(p) => {
                if waiting && (p.status != "waiting" || p.since_ms != s.since_ms) {
                    out.push(ev(s, "petition", ask(s)));
                }
                if p.status == "waiting" && !waiting {
                    out.push(ev(s, "petition-answered", s.status.clone()));
                }
                if !s.temp && s.compacted_at.is_some() && s.compacted_at != p.compacted_at {
                    out.push(ev(s, "compaction", String::new()));
                }
            }
        }
    }
    out.extend(prev.iter().filter(|p| !p.temp && !now.iter().any(|s| s.id == p.id)).map(|p| ev(p, "left", String::new())));
    out
}

// ---- incremental reading ----------------------------------------------------------------------

/// Streams to `line` each whole line appended to `f` since `stored` (a partial last line waits for
/// the next poll), one line in memory at a time, with whether only today's entries count; returns
/// the new offset. No stored offset, or a file that shrank: read from 0, today only. A file first seen and not touched since before
/// `today_start` has nothing of today: jump to its end without reading.
pub fn read_new(f: &FileStat, stored: Option<u64>, today_start: i64, mut line: impl FnMut(&str, bool)) -> Option<u64> {
    let len = f.len;
    let (start, today_only) = match stored {
        Some(o) if o <= len => (o, false),
        _ => (0, true),
    };
    if start == len {
        return None;
    }
    if stored.is_none() && f.mtime_ms < today_start {
        return Some(len);
    }
    let mut file = fs::File::open(&f.path).ok()?;
    file.seek(SeekFrom::Start(start)).ok()?;
    let mut r = BufReader::with_capacity(64 * 1024, file.take(len - start));
    let (mut buf, mut offset) = (Vec::new(), start);
    // A read error ends the chunk at the last whole line handed out; the rest comes next poll.
    while let Ok(n) = r.read_until(b'\n', &mut buf) {
        if n == 0 || buf.last() != Some(&b'\n') {
            break;
        }
        offset += n as u64;
        let text = String::from_utf8_lossy(&buf[..n - 1]);
        line(text.strip_suffix('\r').unwrap_or(&text), today_only);
        buf.clear();
    }
    Some(offset)
}

// ---- persistence ------------------------------------------------------------------------------

const FLUSH_MS: i64 = 30_000;
const KEEP_DAYS: u64 = 7;

pub struct Chronicle {
    dir: PathBuf,
    offsets: HashMap<String, u64>,
    /// Per transcript: pairing state and, for a subagent's, its kind.
    cursors: HashMap<PathBuf, (Cursor, Option<String>)>,
    /// Per OpenCode session id: the seq read up to and when it was last read (ms), saved with the offsets.
    seqs: HashMap<String, (i64, i64)>,
    oc: HashMap<String, OcCursor>,
    /// Per Antigravity conversation id: its transcript's pairing and turn state (its offset is in `offsets`).
    ag: HashMap<String, AgCursor>,
    tithe: Tithe,
    last_flush_ms: i64,
    /// Tithe or offsets changed since the last flush.
    dirty: bool,
    /// Per session id, the absolute paths it (or its subagents) edited in the last 20 min (conflict.rs).
    recent: HashMap<String, Vec<(i64, String)>>,
    /// Live pushes found since the last `take_ci`.
    ci: Vec<CiPush>,
    /// What a failed write left to write again: event lines by day, and the Tithes of days that ended meanwhile.
    unsaved: VecDeque<(String, String)>,
    ended: Vec<Tithe>,
    /// The last write failed (the status entry `chronicle` says it).
    failing: bool,
}

/// A file untouched since before today needs no offset: first sight skips it to its end anyway.
fn prune_offsets(offsets: &mut HashMap<String, u64>, today_start: i64) {
    offsets.retain(|p, _| registry::stat(Path::new(p)).is_some_and(|f| f.mtime_ms >= today_start));
}

/// Likewise an OpenCode session not read since before today: back in the hall, it is read from today's rows.
fn prune_seqs(seqs: &mut HashMap<String, (i64, i64)>, today_start: i64) {
    seqs.retain(|_, (_, seen)| *seen >= today_start);
}

const SEQS: &str = "opencode-seqs.json";

fn write_atomic(path: &Path, text: &str) -> std::io::Result<()> {
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, text)?;
    fs::rename(&tmp, path)
}

fn load_json<T: serde::de::DeserializeOwned + Default>(p: &Path) -> T {
    fs::read_to_string(p).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
}

fn save_json<T: Serialize>(p: &Path, v: &T) -> std::io::Result<()> {
    write_atomic(p, &serde_json::to_string(v)?)
}

fn tithe_file(dir: &Path, day: &str) -> PathBuf {
    dir.join(format!("{day}.tithe.json"))
}

fn open_events(dir: &Path, day: &str) -> std::io::Result<fs::File> {
    fs::OpenOptions::new().create(true).append(true).open(dir.join(format!("{day}.jsonl")))
}

fn load_tithe(dir: &Path, day: &str) -> Option<Tithe> {
    let t: Tithe = serde_json::from_str(&fs::read_to_string(tithe_file(dir, day)).ok()?).ok()?;
    (t.hourly.len() == 24).then_some(t)
}

/// Deletes day files (`YYYY-MM-DD.*`) older than the last `KEEP_DAYS` local days.
pub fn retain_days(dir: &Path, now_ms: i64) {
    let Some(cutoff) = last_days(now_ms, KEEP_DAYS).pop() else { return };
    for e in fs::read_dir(dir).into_iter().flatten().flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        if name.get(..10).is_some_and(|d| valid_day(d) && d < cutoff.as_str()) {
            let _ = fs::remove_file(e.path());
        }
    }
}

/// Events of `day` in the order they were recorded.
pub fn read_events(dir: &Path, day: &str) -> Vec<Event> {
    fs::read_to_string(dir.join(format!("{day}.jsonl"))).unwrap_or_default().lines().filter_map(|l| serde_json::from_str(l).ok()).collect()
}

impl Chronicle {
    /// Opens (creating) `dir`; `fresh` wipes it first (demo mode keeps its own throwaway dir).
    pub fn open(dir: PathBuf, now_ms: i64, fresh: bool) -> Self {
        if fresh {
            let _ = fs::remove_dir_all(&dir);
        }
        let _ = fs::create_dir_all(&dir);
        retain_days(&dir, now_ms);
        let today_start = midnight_ms(now_ms);
        let mut offsets: HashMap<String, u64> = load_json(&dir.join("offsets.json"));
        prune_offsets(&mut offsets, today_start);
        let mut seqs: HashMap<String, (i64, i64)> = load_json(&dir.join(SEQS));
        prune_seqs(&mut seqs, today_start);
        let today = day_of(now_ms);
        let tithe = load_tithe(&dir, &today).unwrap_or_else(|| Tithe::new(&today));
        Chronicle {
            dir,
            offsets,
            cursors: HashMap::new(),
            seqs,
            oc: HashMap::new(),
            ag: HashMap::new(),
            tithe,
            last_flush_ms: now_ms,
            dirty: false,
            recent: HashMap::new(),
            ci: vec![],
            unsaved: VecDeque::new(),
            ended: vec![],
            failing: false,
        }
    }

    pub fn dir(&self) -> &Path {
        &self.dir
    }

    /// New events from every live session transcript and its subagent transcripts (`files`: per
    /// session id, the poller's listing, subagents flagged true); tokens go to the Tithe.
    pub fn read_transcripts(&mut self, roster: &[Session], files: &HashMap<String, Vec<(FileStat, bool)>>, now_ms: i64) -> Vec<Event> {
        let today_start = midnight_ms(now_ms);
        let mut events = vec![];
        let mut seen = HashSet::new();
        for s in roster {
            for (f, sub) in files.get(&s.id).into_iter().flatten() {
                let path = &f.path;
                seen.insert(path.clone());
                let key = path.to_string_lossy().into_owned();
                let cursors = &mut self.cursors;
                let mut found = Found::default();
                let read = read_new(f, self.offsets.get(&key).copied(), today_start, |line, today_only| {
                    let events = wanted(line);
                    let turn = !*sub && turn_wanted(line);
                    if !events && !turn {
                        return;
                    }
                    if !cursors.contains_key(path) {
                        cursors.insert(path.clone(), (Cursor::default(), sub.then(|| registry::helper_meta(path).agent_type.unwrap_or_else(|| registry::DEFAULT_HELPER_KIND.into()))));
                    }
                    let Some((cur, helper)) = cursors.get_mut(path) else { return };
                    if turn {
                        track_turn(&mut cur.turn, line, &s.cwd);
                    }
                    if events {
                        let branch = s.branch.as_deref().filter(|_| !today_only);
                        let src = Src { session_id: &s.id, name: &s.name, dept: &s.dept, helper: helper.as_deref(), branch, cwd: &s.cwd, live: !today_only };
                        extract_line(cur, line, if today_only { today_start } else { i64::MIN }, &src, now_ms, &mut found);
                    }
                });
                if let Some((cur, _)) = self.cursors.get_mut(path) {
                    self.ci.append(&mut cur.ci);
                }
                let Some(offset) = read else { continue };
                if self.offsets.insert(key, offset) != Some(offset) {
                    self.dirty = true;
                }
                self.absorb(s, found, &mut events); // subagent tokens count toward the parent session and its project
            }
        }
        self.cursors.retain(|p, _| seen.contains(p));
        events
    }

    /// Folds what one read found: events out, tokens and busy time into the Tithe of `s` and its department.
    fn absorb(&mut self, s: &Session, found: Found, events: &mut Vec<Event>) {
        let dept = &s.dept;
        let (ev, usage, turns, edits) = found;
        events.extend(ev);
        for u in usage {
            self.add_session_usage(s, &u);
        }
        for t in turns {
            if let Some(tithe) = self.tithe_at(t.ts) {
                tithe.add_busy(dept, t.ms, hour_of(t.ts));
                let share = tithe.by_project.entry(dept.clone()).or_default();
                share.turns += 1;
                share.max_turn_ms = share.max_turn_ms.max(t.ms);
                self.dirty = true;
            }
        }
        for (ts, p) in edits {
            if let Some(tithe) = self.tithe_at(ts) {
                tithe.by_project.entry(dept.clone()).or_default().add_file(relative(&p, &s.cwd));
                self.dirty = true;
            }
            self.recent.entry(s.id.clone()).or_default().push((ts, p)); // a subagent's under its parent: never a self-conflict
        }
    }

    /// Pairs of live sessions that edited the same file in the last 20 min (conflict.rs); drops older edits.
    pub fn conflicts(&mut self, roster: &[Session], now_ms: i64) -> Vec<conflict::Pair> {
        conflict::prune(&mut self.recent, now_ms);
        conflict::pairs(&self.recent, roster, now_ms)
    }

    /// The live pushes found since the last call, for the CI watcher (ci.rs); empties the list.
    pub fn take_ci(&mut self) -> Vec<CiPush> {
        std::mem::take(&mut self.ci)
    }

    /// Each live session's current turn (from its main transcript's cursor), by session id; none before a first prompt
    /// or tool call has been read.
    pub fn turns(&self, files: &HashMap<String, Vec<(FileStat, bool)>>) -> HashMap<String, TurnSummary> {
        files
            .iter()
            .filter_map(|(id, fs)| {
                let (f, _) = fs.iter().find(|(_, sub)| !sub)?;
                let (cur, _) = self.cursors.get(&f.path)?;
                cur.turn.started().then(|| (id.clone(), cur.turn.clone()))
            })
            .collect()
    }

    /// New events from OpenCode sessions, tokens to the Tithe: `family` lists (session id, its hall session's id,
    /// helper kind for a subagent's) and `rows(id, after)` gives up to OPENCODE_BATCH of that session's rows after
    /// seq `after`. A session first seen (no seq kept) is read from seq 0, today's rows only.
    pub fn read_opencode(&mut self, roster: &[Session], family: &[(String, String, Option<String>)], rows: &mut dyn FnMut(&str, i64) -> Vec<Msg>, now_ms: i64) -> Vec<Event> {
        let today_start = midnight_ms(now_ms);
        let mut events = vec![];
        for (id, root, helper) in family {
            let Some(s) = roster.iter().find(|s| s.id == *root && s.source == Agent::OpenCode) else { continue };
            let stored = self.seqs.get(id).copied();
            let after = stored.map_or(0, |(seq, _)| seq);
            let batch = rows(id, after);
            let st = self.oc.entry(id.clone()).or_insert_with(|| OcCursor { backfill: stored.is_none(), ..Default::default() });
            st.main = helper.is_none();
            let min_ts = if st.backfill { today_start } else { i64::MIN };
            let src = Src { session_id: &s.id, name: &s.name, dept: &s.dept, helper: helper.as_deref(), branch: s.branch.as_deref().filter(|_| !st.backfill), cwd: &s.cwd, live: !st.backfill };
            let mut found = Found::default();
            let next = feed_opencode(st, &batch, after, min_ts, &src, &s.cwd, &mut found);
            self.ci.append(&mut st.cur.ci);
            if batch.len() < OPENCODE_BATCH as usize {
                st.backfill = false;
            }
            if stored.is_none_or(|(seq, seen)| seq != next || seen < today_start) {
                self.seqs.insert(id.clone(), (next, now_ms));
                self.dirty = true;
            }
            self.absorb(s, found, &mut events); // a helper's tokens count toward its hall session and its project
        }
        self.oc.retain(|id, _| family.iter().any(|(f, _, _)| f == id));
        events
    }

    /// Each OpenCode hall session's current turn, by session id (as `turns`).
    pub fn opencode_turns(&self) -> impl Iterator<Item = (String, TurnSummary)> + '_ {
        self.oc.iter().filter(|(_, st)| st.main && st.cur.turn.started()).map(|(id, st)| (id.clone(), st.cur.turn.clone()))
    }

    /// New events from the Antigravity conversations in the hall, tokens to the Tithe: `files` gives each one's
    /// transcript (antigravity `Source::files`), read like a Claude transcript (the same offsets, a first read
    /// keeps today's entries only), each record translated by `feed_antigravity`.
    pub fn read_antigravity(&mut self, roster: &[Session], files: &[(String, FileStat)], now_ms: i64) -> Vec<Event> {
        let today_start = midnight_ms(now_ms);
        let mut events = vec![];
        for (id, f) in files {
            let Some(s) = roster.iter().find(|s| s.id == *id && s.source == Agent::Antigravity) else { continue };
            let key = f.path.to_string_lossy().into_owned();
            let st = self.ag.entry(id.clone()).or_default();
            let mut found = Found::default();
            let read = read_new(f, self.offsets.get(&key).copied(), today_start, |line, today_only| {
                let src = Src { session_id: &s.id, name: &s.name, dept: &s.dept, helper: None, branch: s.branch.as_deref().filter(|_| !today_only), cwd: &s.cwd, live: !today_only };
                feed_antigravity(st, line, if today_only { today_start } else { i64::MIN }, &src, &mut found);
            });
            self.ci.append(&mut st.cur.ci);
            let Some(offset) = read else { continue };
            if self.offsets.insert(key, offset) != Some(offset) {
                self.dirty = true;
            }
            self.absorb(s, found, &mut events);
        }
        self.ag.retain(|id, _| files.iter().any(|(f, _)| f == id));
        events
    }

    /// Each Antigravity hall session's current turn, by session id (as `turns`).
    pub fn antigravity_turns(&self) -> impl Iterator<Item = (String, TurnSummary)> + '_ {
        self.ag.iter().filter(|(_, st)| st.cur.turn.started()).map(|(id, st)| (id.clone(), st.cur.turn.clone()))
    }

    /// The Tithe of `ts`'s day, rolling over (flushing the old one, dropping offsets of files
    /// untouched since) when a new day starts; older days are dropped.
    fn tithe_at(&mut self, ts: i64) -> Option<&mut Tithe> {
        let day = day_of(ts);
        if day > self.tithe.day {
            let saved = self.flush();
            let next = load_tithe(&self.dir, &day).unwrap_or_else(|| Tithe::new(&day));
            let old = std::mem::replace(&mut self.tithe, next);
            if !saved {
                self.ended.push(old);
            }
            prune_offsets(&mut self.offsets, midnight_ms(ts));
            prune_seqs(&mut self.seqs, midnight_ms(ts));
        }
        if day == self.tithe.day {
            Some(&mut self.tithe)
        } else {
            None
        }
    }

    pub fn add_usage(&mut self, dept: &str, u: &Usage) {
        if let Some(t) = self.tithe_at(u.ts) {
            t.add_tokens(dept, &u.model, &u.tokens, u.ts, u.in_window);
            self.dirty = true;
        }
    }

    /// `add_usage` of `s`'s department, and the same tokens on `s` itself.
    pub fn add_session_usage(&mut self, s: &Session, u: &Usage) {
        self.add_usage(&s.dept, u);
        if let Some(t) = self.tithe_at(u.ts) {
            t.add_session(s, &u.tokens);
        }
    }

    /// Demo only (no transcripts): +`elapsed_ms` of working time for each busy or shell session.
    /// Real working time comes from the transcripts' turn durations.
    pub fn add_busy(&mut self, roster: &[Session], elapsed_ms: u64, now_ms: i64) {
        for s in roster.iter().filter(|s| s.status == "busy" || s.status == "shell") {
            if let Some(t) = self.tithe_at(now_ms) {
                t.add_busy(&s.dept, elapsed_ms, hour_of(now_ms));
                self.dirty = true;
            }
        }
    }

    /// Appends `e` to its day's event file. A line that cannot be written, and every one after it while writes fail,
    /// waits for a flush.
    pub fn record(&mut self, e: &Event) {
        let Ok(line) = serde_json::to_string(e) else { return };
        self.unsaved.push_back((day_of(e.ts), format!("{line}\n")));
        if self.failing {
            return;
        }
        let done = self.write_events(true).and(self.write_events(false));
        if done.is_err() {
            self.outcome(done); // the recovery is the next flush's to say: it writes everything
        }
    }

    /// The waiting lines of the live Tithe's day (`today`), or of the other days; in order, up to the first failure.
    fn write_events(&mut self, today: bool) -> std::io::Result<()> {
        let mut i = 0;
        while let Some((day, line)) = self.unsaved.get_mut(i) {
            if (*day == self.tithe.day) != today {
                i += 1;
                continue;
            }
            let mut f = open_events(&self.dir, day)?;
            let before = f.metadata()?.len();
            if let Err(e) = f.write_all(line.as_bytes()) {
                if f.metadata().is_ok_and(|m| m.len() > before) && !line.starts_with('\n') {
                    line.insert(0, '\n'); // cut short: the next try starts on a line of its own
                }
                return Err(e);
            }
            self.unsaved.remove(i);
        }
        Ok(())
    }

    /// Says a write's failure, and its recovery, once each (Settings > Status); whether it was saved.
    fn outcome(&mut self, done: std::io::Result<()>) -> bool {
        match &done {
            Err(e) => status::report_change("chronicle", status::State::Error, format!("not saved, tried again: {e}")),
            Ok(()) if self.failing => status::report("chronicle", status::State::Ok, "saved again"),
            Ok(()) => {}
        }
        self.failing = done.is_err();
        !self.failing
    }

    /// Offsets persist with the Tithe, so the two always agree: tokens are never counted twice. Every 30 s at most
    /// while only tokens moved; at once in a tick that `recorded` transcript events, so a crash cannot replay them
    /// into the day file a second time (the window shrinks to the gap between the append and this write).
    pub fn maybe_flush(&mut self, now_ms: i64, recorded: bool) {
        if (self.dirty || self.failing) && (recorded || now_ms - self.last_flush_ms >= FLUSH_MS) {
            self.last_flush_ms = now_ms;
            self.dirty = !self.flush();
        }
    }

    /// Whether all of it was saved.
    pub fn flush(&mut self) -> bool {
        let past = self.write_past();
        let done = self.write_today().and(past);
        self.outcome(done)
    }

    /// Days that are over: what cannot be written waits, and never holds today back.
    fn write_past(&mut self) -> std::io::Result<()> {
        let mut done = self.write_events(false);
        let dir = &self.dir;
        self.ended.retain(|t| {
            let saved = save_json(&tithe_file(dir, &t.day), t);
            let keep = saved.is_err();
            if keep {
                done = saved;
            }
            keep
        });
        done
    }

    /// No further than the first failure: the offsets never run ahead of the events and tokens they stand for. The
    /// Tithe goes before the lines (saved again it is the same, an appended line is doubled), once their file opens.
    fn write_today(&mut self) -> std::io::Result<()> {
        let today = &self.tithe.day;
        if self.unsaved.iter().any(|(day, _)| day == today) {
            open_events(&self.dir, today)?;
        }
        save_json(&tithe_file(&self.dir, today), &self.tithe)?;
        self.write_events(true)?;
        save_json(&self.dir.join("offsets.json"), &self.offsets)?;
        save_json(&self.dir.join(SEQS), &self.seqs)
    }

    /// Today's live Tithe.
    pub fn tithe(&self) -> &Tithe {
        &self.tithe
    }

    /// Today's tokens of a hall session (`Tithe::by_session`, card.js lineage); none while the live Tithe is still
    /// yesterday's (it rolls over on the new day's first token).
    pub fn tokens_today(&self, session: &str, now_ms: i64) -> Option<u64> {
        (self.tithe.day == day_of(now_ms)).then(|| self.tithe.by_session.get(session).map(|s| s.total)).flatten()
    }

    /// The dir and the live Tithe, so day files are read after the lock is released.
    pub fn snapshot(&self) -> (PathBuf, Tithe) {
        (self.dir.clone(), self.tithe.clone())
    }
}

/// Tithe of `day`: the live one (`live`, from `snapshot`) or the one saved in `dir`.
pub fn tithe_of(dir: &Path, live: &Tithe, day: &str) -> Tithe {
    if day == live.day {
        return live.clone();
    }
    load_tithe(dir, day).unwrap_or_else(|| Tithe::new(day))
}

/// Today and the 6 previous days, newest first.
pub fn days(dir: &Path, live: &Tithe, now_ms: i64) -> Vec<DaySummary> {
    last_days(now_ms, KEEP_DAYS)
        .into_iter()
        .map(|day| {
            let t = tithe_of(dir, live, &day);
            let events = fs::read(dir.join(format!("{day}.jsonl"))).map_or(0, |b| b.iter().filter(|&&c| c == b'\n').count() as u32);
            DaySummary { events, tokens: t.tokens.total(), busy_ms: t.busy_ms, day }
        })
        .collect()
}

// ---- usage window -----------------------------------------------------------------------------

const WINDOW_MS: i64 = 5 * 3_600_000;
const HOUR_MS: i64 = 3_600_000;

/// The current 5-hour usage window as this PC sees it: an estimate (claude.ai and other machines spend the same quota).
#[derive(Serialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Window {
    /// None when no token came in the last 5 h, or when the window began before the buckets were complete.
    pub start_ms: Option<i64>,
    pub tokens: u64,
    /// This PC's share of each past window that hit a limit, lowest first.
    pub ceilings: Vec<u64>,
}

/// One day's `fine` at real times (`day_fine`): the day `[start, end)`, its non-empty buckets (ms, tokens), and from
/// when they hold every token: None for a day file without a full `fine` (0.6.8 and older).
#[derive(Clone, Debug, Default, PartialEq)]
pub struct DayFine {
    pub start: i64,
    pub end: i64,
    pub trust_from: Option<i64>,
    pub buckets: Vec<(i64, u64)>,
}

/// The first instant of the local day starting at `midnight` (midnight itself is skipped in some zones' spring change).
fn first_instant(midnight: NaiveDateTime, resolve: &dyn Fn(NaiveDateTime) -> Option<i64>) -> Option<i64> {
    (0..FINE_BUCKETS as i64).find_map(|i| resolve(midnight + chrono::Duration::minutes(5 * i)))
}

/// `t.fine` of local `date` at real times: bucket i is `date 00:00 + i × 5 min` as `resolve` places it (Local in the app:
/// a time the spring change skips gives none, a repeated autumn time its first instant), kept inside the 23 or 25 h day.
fn day_fine(date: NaiveDate, t: &Tithe, resolve: &dyn Fn(NaiveDateTime) -> Option<i64>) -> Option<DayFine> {
    let midnight = date.and_hms_opt(0, 0, 0)?;
    let start = first_instant(midnight, resolve)?;
    let end = first_instant(midnight + chrono::Duration::days(1), resolve)?;
    let full = t.fine.len() == FINE_BUCKETS;
    let buckets =
        t.fine.iter().enumerate().filter(|(_, n)| full && **n > 0).filter_map(|(i, n)| Some((resolve(midnight + chrono::Duration::minutes(5 * i as i64))?.clamp(start, end - 1), *n))).collect();
    Some(DayFine { start, end, trust_from: full.then(|| t.fine_since.unwrap_or(start).max(start)), buckets })
}

/// The usage window at `now` from `days` (`day_fine`) and `limits`, (reset ms, hit ms) of recorded limit events. A window
/// opens at the hour of the first token after the previous one closed (floored, not before that close) and lasts 5 h;
/// a limit pins it to `[reset − 5 h, reset)`. A ceiling is the tokens in `[reset − 5 h, hit]`, one per wave (same reset;
/// its first hit), kept only when the days given cover that span completely.
pub fn window_of(days: &[DayFine], limits: &[(i64, i64)], now: i64) -> Window {
    let mut buckets: Vec<(i64, u64)> = days.iter().flat_map(|d| d.buckets.iter().copied()).collect();
    buckets.sort_unstable();
    let sum = |from: i64, to: i64| buckets.iter().filter(|(t, _)| (from..=to).contains(t)).map(|(_, n)| n).sum::<u64>();
    // [a, b] holds every token when each instant of it lies in a given day whose buckets are complete by then.
    let complete = |a: i64, b: i64| {
        let mut t = a;
        while t <= b {
            match days.iter().find(|d| d.start <= t && t < d.end) {
                Some(d) if d.trust_from.is_some_and(|f| f <= t) => t = d.end,
                _ => return false,
            }
        }
        true
    };
    let pinned = |t: i64| limits.iter().find(|(r, _)| (r - WINDOW_MS..*r).contains(&t)).map(|(r, _)| r - WINDOW_MS);
    let mut start: Option<i64> = None;
    for &(t, _) in buckets.iter().take_while(|(t, _)| *t <= now) {
        let opened = start.map_or(i64::MIN, |s| s + WINDOW_MS);
        start = pinned(t).or(start.filter(|_| t < opened)).or(Some((t - t.rem_euclid(HOUR_MS)).max(opened)));
    }
    let start = pinned(now).or(start).filter(|s| now < s + WINDOW_MS);
    let mut waves: BTreeMap<i64, i64> = BTreeMap::new();
    for &(reset, hit) in limits {
        let first = waves.entry(reset).or_insert(hit);
        *first = (*first).min(hit);
    }
    let mut ceilings: Vec<u64> = waves.iter().filter(|(r, hit)| complete(*r - WINDOW_MS, **hit)).map(|(r, hit)| sum(r - WINDOW_MS, *hit)).filter(|n| *n > 0).collect();
    ceilings.sort_unstable();
    Window { start_ms: start.filter(|s| complete(*s, now)), tokens: start.map_or(0, |s| sum(s, now)), ceilings }
}

/// (reset, hit) of the limit events that carry both (recorded after 0.6.8, with a reset hour, not a date).
fn limit_points(events: &[Event]) -> Vec<(i64, i64)> {
    events.iter().filter(|e| e.kind == "limit").filter_map(|e| Some((e.reset_ms?, e.hit_ms?))).collect()
}

/// `day`'s limit events; other lines are skipped before parsing.
fn limit_events(dir: &Path, day: &str) -> Vec<Event> {
    let text = fs::read_to_string(dir.join(format!("{day}.jsonl"))).unwrap_or_default();
    text.lines().filter(|l| l.contains("\"kind\":\"limit\"")).filter_map(|l| serde_json::from_str(l).ok()).collect()
}

/// Local midnight of "YYYY-MM-DD".
#[cfg(test)]
fn day_start(day: &str) -> Option<i64> {
    let d = NaiveDate::parse_from_str(day, "%Y-%m-%d").ok()?;
    Local.from_local_datetime(&d.and_hms_opt(0, 0, 0)?).earliest().map(|t| t.timestamp_millis())
}

/// The usage window at `now_ms` from the kept days (the live Tithe for today): limit events from all of them, `fine`
/// only from the days the current window and each wave touch (a span reaching before the kept days gives no ceiling).
pub fn window(dir: &Path, live: &Tithe, now_ms: i64) -> Window {
    let kept = last_days(now_ms, KEEP_DAYS);
    let events: Vec<Event> = kept.iter().flat_map(|d| limit_events(dir, d)).collect();
    let limits = limit_points(&events);
    let mut need: HashSet<String> = [day_of(now_ms - WINDOW_MS), day_of(now_ms)].into();
    for &(reset, hit) in &limits {
        need.extend([day_of(reset - WINDOW_MS), day_of(hit)]); // a 5 h span touches two days at most
    }
    let resolve = |n: NaiveDateTime| Local.from_local_datetime(&n).earliest().map(|t| t.timestamp_millis());
    let days: Vec<DayFine> = kept.iter().filter(|d| need.contains(*d)).filter_map(|d| day_fine(NaiveDate::parse_from_str(d, "%Y-%m-%d").ok()?, &tithe_of(dir, live, d), &resolve)).collect();
    window_of(&days, &limits, now_ms)
}

/// `tithe_day`'s answer: the day's Tithe, and for today the usage window as `window` (computed, never saved).
pub fn tithe_answer(dir: &Path, live: &Tithe, day: &str, now_ms: i64) -> Value {
    let mut v = serde_json::to_value(tithe_of(dir, live, day)).unwrap_or_default();
    if day == day_of(now_ms) {
        v["window"] = serde_json::to_value(window(dir, live, now_ms)).unwrap_or_default();
    }
    v
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{Duration, SystemTime, UNIX_EPOCH};

    fn iso(ms: i64) -> String {
        chrono::DateTime::from_timestamp_millis(ms).unwrap().to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
    }

    fn now() -> i64 {
        SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis() as i64
    }

    const SRC: Src = Src { session_id: "s1", name: "terra-77", dept: "Terra", helper: None, branch: None, cwd: r"C:\git\Terra", live: false };

    // Real-shape lines (trimmed): Claude Code 2.1.283 transcripts.
    fn bash_use(id: &str, cmd: &str, ts: i64) -> String {
        serde_json::json!({"type":"assistant","timestamp":iso(ts),"message":{"model":"claude-opus-5-5","id":format!("msg_{id}"),"type":"message","role":"assistant",
            "content":[{"type":"tool_use","id":id,"name":"Bash","input":{"command":cmd,"description":"run"}}]}})
        .to_string()
    }

    fn result(id: &str, content: Value, is_error: Option<bool>, ts: i64) -> String {
        let mut b = serde_json::json!({"tool_use_id":id,"type":"tool_result","content":content});
        if let Some(e) = is_error {
            b["is_error"] = e.into();
        }
        serde_json::json!({"type":"user","timestamp":iso(ts),"message":{"role":"user","content":[b]},"sessionId":"s1"}).to_string()
    }

    fn run(cur: &mut Cursor, lines: &[String]) -> Vec<Event> {
        extract(cur, &lines.join("\n"), i64::MIN, &SRC, 0).0
    }

    fn kinds(ev: &[Event]) -> Vec<(&str, &str)> {
        ev.iter().map(|e| (e.kind.as_str(), e.detail.as_str())).collect()
    }

    #[test]
    fn commit_pairs_across_polls_and_reads_the_message() {
        let mut cur = Cursor::default();
        let t = 1_791_000_000_000;
        assert!(run(&mut cur, &[bash_use("toolu_1", "git add a && git commit -q -m \"feat: seals\nbody\" -- a", t)]).is_empty(), "waits for its result");
        let ev = run(&mut cur, &[result("toolu_1", "[main 1a2b] feat: seals".into(), Some(false), t + 5)]);
        assert_eq!(kinds(&ev), [("commit", "feat: seals")]);
        assert_eq!(ev[0].ts, t + 5);
        assert_eq!((ev[0].name.as_str(), ev[0].dept.as_str(), ev[0].session_id.as_str(), ev[0].helper.as_ref()), ("terra-77", "Terra", "s1", None));
    }

    #[test]
    fn commit_message_from_heredoc_and_quotes() {
        assert_eq!(commit_message("git commit -F - <<'EOF'\nfix: chain\n\nbody\nEOF"), "fix: chain");
        assert_eq!(commit_message("git commit -m \"$(cat <<'EOF'\ndocs: x\nEOF\n)\""), "docs: x");
        assert_eq!(commit_message("git commit -am 'wip'"), "wip");
        assert_eq!(commit_message("cd x && npm run -s lint && git commit -qam \"printer: GyroidVault\n\nbody\" && git push -q"), "printer: GyroidVault");
        assert_eq!(commit_message("git commit --message=fix && python - <<'EOF'\nx\nEOF"), "fix");
        assert_eq!(commit_message("ssh nas 'cleanup' && git commit --amend --no-edit && git push"), "git commit --amend --no-edit");
    }

    #[test]
    fn failed_or_dry_run_commit_is_not_a_commit() {
        let mut cur = Cursor::default();
        let ev = run(&mut cur, &[bash_use("a", "git commit -m x", 0), result("a", "Exit code 1\nnothing to commit".into(), Some(true), 0)]);
        assert_eq!(kinds(&ev), [("tool-error", "Bash · nothing to commit")]);
        let ev = run(&mut cur, &[bash_use("b", "git commit --dry-run -m x", 0), result("b", "ok".into(), None, 0)]);
        assert!(ev.is_empty());
    }

    #[test]
    fn push_shows_remote_and_branch() {
        let mut cur = Cursor::default();
        let ev = run(&mut cur, &[bash_use("a", "git push -u origin main 2>&1 | tail -2", 0), result("a", "ok".into(), Some(false), 0)]);
        assert_eq!(kinds(&ev), [("push", "origin/main")]);
        let ev = run(&mut cur, &[bash_use("b", "git commit -qm \"x\" && git push -q", 0), result("b", "".into(), Some(false), 0)]);
        assert_eq!(kinds(&ev), [("commit", "x"), ("push", "")], "one command, both events");
        assert_eq!(push_target("", "", None), "");
    }

    #[test]
    fn push_target_from_the_command_then_the_output_then_the_branch() {
        let up = "To github.com:arylmera/Administratum.git\n   1a2b3c4..5d6e7f8  main -> main\n";
        assert_eq!(push_target(" origin feat", up, Some("x")), "origin/feat", "the command wins");
        assert_eq!(push_target(" origin src:dst", "", None), "origin/dst");
        assert_eq!(push_target(" --force origin +feat", "", None), "origin/feat");
        assert_eq!(push_target(" -o ci.skip origin main", "", None), "origin/main", "-o takes a value");
        assert_eq!(push_target("", up, Some("x")), "main", "bare push: the ref update line");
        assert_eq!(push_target(" origin", up, None), "origin/main");
        assert_eq!(push_target(" -u origin HEAD", " * [new branch]      claude/x -> claude/x\nbranch 'claude/x' set up to track 'origin/claude/x'.\n", None), "origin/claude/x");
        assert_eq!(push_target("", " + 1a2b...3c4d feat -> feat (forced update)\n", None), "feat");
        assert_eq!(push_target("", "Everything up-to-date\n", Some("dev")), "dev", "nothing in the output: the session's branch");
        assert_eq!(push_target(" -q", "", None), "");
    }

    #[test]
    fn git_with_global_options_still_matches() {
        assert_eq!(git_sub("git push", "push"), Some((0, 8)));
        assert!(git_sub("cd x && git -C ../repo push origin main", "push").is_some());
        assert!(git_sub("git -c user.name=x commit -m y", "commit").is_some());
        assert!(git_sub("git --no-pager push", "push").is_some());
        assert!(git_sub("git log --grep push", "push").is_none(), "push as an argument, not the subcommand");
        assert!(git_sub("legit push", "push").is_none());
        assert!(git_sub("echo 'git status' && git commit -m x", "commit").is_some());
        let mut cur = Cursor::default();
        let ev = run(&mut cur, &[bash_use("a", "git -C ../other push", 0), result("a", "".into(), Some(false), 0)]);
        assert_eq!(kinds(&ev), [("push", "")]);
    }

    #[test]
    fn bare_push_uses_the_output_or_the_live_branch() {
        let mut cur = Cursor::default();
        let live = Src { branch: Some("dev"), ..SRC };
        let mut out = Found::default();
        for l in [bash_use("a", "git push", 0), result("a", "Everything up-to-date".into(), Some(false), 0)] {
            extract_line(&mut cur, &l, i64::MIN, &live, 0, &mut out);
        }
        assert_eq!(out.0[0].detail, "dev");
        let mut out = Found::default();
        for l in [bash_use("b", "git -C ../other push", 0), result("b", "".into(), Some(false), 0)] {
            extract_line(&mut cur, &l, i64::MIN, &live, 0, &mut out);
        }
        assert_eq!(out.0[0].detail, "", "another repo: the session's branch says nothing");
    }

    const PUSHED: &str = "To github.com:o/r.git\n   1a2b3c4..5d6e7f8  main -> main\n";

    fn ci_of(src: &Src, lines: &[String]) -> Vec<CiPush> {
        let mut cur = Cursor::default();
        extract(&mut cur, &lines.join("\n"), i64::MIN, src, 0);
        cur.ci
    }

    #[test]
    fn a_live_push_hands_out_its_ci_record() {
        let live = Src { live: true, ..SRC };
        let got = ci_of(&live, &[bash_use("a", "cd x && git push -u origin HEAD && echo done", 0), result("a", PUSHED.into(), Some(false), 0)]);
        assert_eq!(
            got,
            [CiPush { session_id: "s1".into(), name: "terra-77".into(), dept: "Terra".into(), cwd: r"C:\git\Terra".into(), command: "git push -u origin HEAD".into(), output: PUSHED.into() }]
        );
        // OpenCode and Claude Code results alike: the content may be an array of text blocks
        let blocks = serde_json::json!([{"type":"text","text":PUSHED}]);
        assert_eq!(ci_of(&live, &[bash_use("b", "git push", 0), result("b", blocks, None, 0)])[0].output, PUSHED);
    }

    #[test]
    fn a_backfilled_push_hands_out_nothing_but_still_emits_its_event() {
        let mut cur = Cursor::default();
        let lines = [bash_use("a", "git push origin main", 0), result("a", PUSHED.into(), Some(false), 0)];
        let ev = extract(&mut cur, &lines.join("\n"), i64::MIN, &SRC, 0).0;
        assert_eq!(kinds(&ev), [("push", "origin/main")]);
        assert!(cur.ci.is_empty(), "not live: no CI record");
    }

    #[test]
    fn only_a_successful_push_in_the_sessions_own_repo_hands_out_a_ci_record() {
        let live = Src { live: true, ..SRC };
        let ci = |cmd: &str, err: Option<bool>| ci_of(&live, &[bash_use("a", cmd, 0), result("a", PUSHED.into(), err, 0)]).len();
        assert_eq!(ci("git push", Some(true)), 0, "a failed push");
        assert_eq!(ci("git -C ../other push", Some(false)), 0, "another repo");
        assert_eq!(ci("git status", Some(false)), 0);
        assert_eq!(ci("git log --grep push", Some(false)), 0);
        assert_eq!(ci("cat <<'EOF'\ngit push\nEOF", Some(false)), 0, "a heredoc body is no command");
        let read = [
            serde_json::json!({"type":"assistant","message":{"content":[{"type":"tool_use","id":"r","name":"Read","input":{"command":"git push"}}]}}).to_string(),
            result("r", PUSHED.into(), Some(false), 0),
        ];
        assert!(ci_of(&live, &read).is_empty(), "only Bash");
    }

    #[test]
    fn chronicle_takes_ci_pushes_from_live_reads_only() {
        let root = temp_dir("chronicle-ci");
        let cwd = r"C:\git\Terra";
        let base = root.join("projects").join(registry::slug(cwd));
        fs::create_dir_all(&base).unwrap();
        let t = now();
        let file = base.join("s1.jsonl");
        let push = |id: &str| format!("{}\n{}\n", bash_use(id, "git push origin main", t), result(id, PUSHED.into(), Some(false), t));
        fs::write(&file, push("a")).unwrap();
        let mut c = Chronicle::open(root.join("chronicon"), t, true);
        let s = Session { cwd: cwd.into(), dept: "Terra".into(), name: "terra-77".into(), ..crate::registry::tests_session("s1") };
        let read = |c: &mut Chronicle| c.read_transcripts(std::slice::from_ref(&s), &HashMap::from([("s1".to_string(), vec![(registry::stat(&file).unwrap(), false)])]), t);
        assert_eq!(read(&mut c).len(), 1, "the first read finds the push event");
        assert!(c.take_ci().is_empty(), "first read: a backfill, no CI record");
        fs::write(&file, format!("{}{}", push("a"), push("b"))).unwrap();
        assert_eq!(read(&mut c).len(), 1);
        let got = c.take_ci();
        assert_eq!(got.iter().map(|p| (p.session_id.as_str(), p.dept.as_str(), p.cwd.as_str(), p.command.as_str())).collect::<Vec<_>>(), [("s1", "Terra", cwd, "git push origin main")]);
        assert!(c.take_ci().is_empty(), "taken once");
    }

    #[test]
    fn tests_pass_or_fail_from_is_error_or_summary() {
        let mut cur = Cursor::default();
        let cases = [
            ("cargo test --manifest-path src-tauri/Cargo.toml", "test result: ok. 5 passed; 0 failed;", Some(false), "tests-pass"),
            ("cargo test", "Exit code 101\ntest result: FAILED. 4 passed; 1 failed;", Some(true), "tests-fail"),
            ("cargo test", "test result: FAILED. 4 passed; 1 failed;", None, "tests-fail"),
            ("pytest -q", "== 2 failed, 3 passed in 0.4s ==", None, "tests-fail"),
            ("pytest -q", "== 3 passed, 0 failed in 0.4s ==", None, "tests-pass"),
            ("npm run test", "ok", None, "tests-pass"),
            ("node scratch/test-scene.mjs", "ok", None, "tests-pass"),
        ];
        for (i, (cmd, out, err, want)) in cases.iter().enumerate() {
            let id = format!("t{i}");
            let ev = run(&mut cur, &[bash_use(&id, cmd, 0), result(&id, (*out).into(), *err, 0)]);
            assert_eq!(ev.len(), 1, "{cmd}");
            assert_eq!(ev[0].kind, *want, "{cmd} / {out}");
            assert_eq!(ev[0].detail, *cmd);
        }
        let ev = run(&mut cur, &[bash_use("c", "cd x && cargo test 2>&1 | tail -3; echo done", 0), result("c", "ok".into(), Some(false), 0)]);
        assert_eq!(kinds(&ev), [("tests-pass", "cargo test 2>&1")], "detail is the runner invocation");
        let brief = "cat > brief.md <<'EOF'\nrun cargo test then git commit -m x and git push\nEOF";
        assert!(run(&mut cur, &[bash_use("h", brief, 0), result("h", "".into(), Some(false), 0)]).is_empty(), "heredoc body is not a command");
    }

    #[test]
    fn other_errors_are_tool_errors_rejections_and_successes_are_not() {
        let mut cur = Cursor::default();
        let edit = serde_json::json!({"type":"assistant","message":{"model":"claude-opus-5-5","content":[{"type":"tool_use","id":"e1","name":"Edit","input":{"file_path":"a"}}]}}).to_string();
        let blocks = serde_json::json!([{"type":"text","text":"<tool_use_error>String to replace not found</tool_use_error>"}]);
        let ev = run(&mut cur, &[edit, result("e1", blocks, Some(true), 0)]);
        assert_eq!(kinds(&ev), [("tool-error", "Edit · String to replace not found")]);
        let reject = "The user doesn't want to proceed with this tool use. The tool use was rejected.";
        assert!(run(&mut cur, &[bash_use("r", "rm x", 0), result("r", reject.into(), Some(true), 0)]).is_empty());
        assert!(run(&mut cur, &[bash_use("ok", "ls", 0), result("ok", "a\nb".into(), Some(false), 0)]).is_empty());
        let ev = run(&mut cur, &[result("unknown", "boom".into(), Some(true), 0)]);
        assert_eq!(kinds(&ev), [("tool-error", "tool · boom")], "result whose tool_use was never seen");
    }

    #[test]
    fn a_port_in_use_is_an_event_and_a_line_of_its_turn() {
        let mut cur = Cursor::default();
        let out = "Error: listen EADDRINUSE: address already in use :::3000";
        let ev = run(&mut cur, &[bash_use("n", "npm run dev", 0), result("n", out.into(), Some(true), 0)]);
        assert_eq!(kinds(&ev).last(), Some(&("port-in-use", "port 3000")), "beside its tool-error");
        assert_eq!(kinds(&ev)[0].0, "tool-error");
        assert!(run(&mut cur, &[bash_use("o", "ls", 0), result("o", "all fine on port 3000".into(), Some(false), 0)]).is_empty());
        let mut t = TurnSummary::default();
        for l in [r#"{"type":"user","message":{"content":"start it"}}"#.to_string(), bash_use("n", "npm run dev", 0), result("n", out.into(), Some(true), 0)] {
            track_turn(&mut t, &l, r"C:\git\Terra");
        }
        assert_eq!(t.port_in_use.as_deref(), Some("3000"));
        track_turn(&mut t, r#"{"type":"user","message":{"content":"next"}}"#, r"C:\git\Terra");
        assert_eq!(t.port_in_use, None, "for that turn only");
        // A Read or Grep quoting the words is no port in use: only a shell's output counts.
        let read = serde_json::json!({"type":"assistant","message":{"content":[{"type":"tool_use","id":"r1","name":"Read","input":{"file_path":"conflict.rs"}}]}}).to_string();
        assert!(run(&mut cur, &[read.clone(), result("r1", out.into(), Some(false), 0)]).is_empty());
        for l in [read, result("r1", out.into(), Some(false), 0)] {
            track_turn(&mut t, &l, r"C:\git\Terra");
        }
        assert_eq!(t.port_in_use, None);
        let poll = serde_json::json!({"type":"assistant","message":{"content":[{"type":"tool_use","id":"o1","name":"BashOutput","input":{"bash_id":"b"}}]}}).to_string();
        let ev = run(&mut cur, &[poll.clone(), result("o1", out.into(), Some(false), 0)]);
        assert_eq!(kinds(&ev), [("port-in-use", "port 3000")], "a background shell's output counts");
        for l in [poll, result("o1", out.into(), Some(false), 0)] {
            track_turn(&mut t, &l, r"C:\git\Terra");
        }
        assert_eq!(t.port_in_use.as_deref(), Some("3000"));
    }

    #[test]
    fn edits_reach_the_conflict_watch_under_the_parent_session() {
        let d = temp_dir("conflict-watch");
        let mut c = Chronicle::open(d.clone(), 0, true);
        let edit =
            |p: &str| serde_json::json!({"type":"assistant","timestamp":iso(now()),"message":{"id":"m","content":[{"type":"tool_use","id":"t","name":"Edit","input":{"file_path":p}}]}}).to_string();
        let (a, b) = (crate::registry::tests_session("a"), crate::registry::tests_session("b"));
        let found = |p: &str, helper| extract(&mut Cursor::default(), &edit(p), i64::MIN, &Src { session_id: "x", helper, ..SRC }, 0);
        let mut ev = vec![];
        c.absorb(&a, found(r"C:\git\Terra\ui\app.js", None), &mut ev);
        c.absorb(&a, found(r"C:\git\Terra\ui\app.js", Some("Explore")), &mut ev); // its subagent: still a
        assert!(c.conflicts(&[a.clone(), b.clone()], now()).is_empty(), "a session and its subagent are one");
        c.absorb(&b, found("c:/git/terra/ui/APP.js", None), &mut ev);
        let p = c.conflicts(&[a.clone(), b.clone()], now());
        assert_eq!(p.iter().map(|p| (p.a.as_str(), p.b.as_str())).collect::<Vec<_>>(), [("a", "b")]);
        assert!(c.conflicts(&[a, b], now() + conflict::WINDOW_MS + 60_000).is_empty(), "older than 20 min");
        let _ = fs::remove_dir_all(d);
    }

    #[test]
    fn long_turns_are_task_done() {
        let mut cur = Cursor::default();
        let line = |ms: u64| serde_json::json!({"type":"system","subtype":"turn_duration","durationMs":ms,"messageCount":28,"timestamp":iso(0)}).to_string();
        assert!(run(&mut cur, &[line(299_999)]).is_empty());
        assert_eq!(kinds(&run(&mut cur, &[line(372_000)])), [("task-done", "6m 12s")]);
        assert_eq!(fmt_duration(3_900_000), "1h 05m");
    }

    #[test]
    fn turn_durations_are_working_time_of_main_sessions_only() {
        let line = |ms: u64, side: bool| serde_json::json!({"isSidechain":side,"type":"system","subtype":"turn_duration","durationMs":ms,"timestamp":iso(7_000)}).to_string();
        let text = [line(42_000, false), line(9_000, true)].join("\n");
        let (_, _, turns, _) = extract(&mut Cursor::default(), &text, i64::MIN, &SRC, 0);
        assert_eq!(turns, [Turn { ts: 7_000, ms: 42_000 }], "a sidechain turn overlaps its parent's");
        let sub = Src { helper: Some("Explore"), ..SRC };
        assert!(extract(&mut Cursor::default(), &line(5_000, false), i64::MIN, &sub, 0).2.is_empty(), "subagent transcript");
    }

    #[test]
    fn usage_counts_each_message_id_once_at_its_last_usage() {
        let mut cur = Cursor::default();
        let line = |id: &str, out: u64| {
            serde_json::json!({"type":"assistant","timestamp":iso(1_791_000_000_000),"message":{"model":"claude-opus-5-5","id":id,
                "usage":{"input_tokens":2,"cache_creation_input_tokens":100,"cache_read_input_tokens":1000,"output_tokens":out}}})
            .to_string()
        };
        let (_, a, _, _) = extract(&mut cur, &[line("m1", 5), line("m1", 5)].join("\n"), i64::MIN, &SRC, 0);
        let (_, b, _, _) = extract(&mut cur, &[line("m1", 589), line("m2", 10)].join("\n"), i64::MIN, &SRC, 0);
        let sum: u64 = a.iter().chain(&b).map(|u| u.tokens.total()).sum();
        assert_eq!(sum, (2 + 100 + 1000 + 589) + (2 + 100 + 1000 + 10));
        assert_eq!(a[0].tokens, Tokens { input: 2, output: 5, cache_read: 1000, cache_write: 100 });
        assert_eq!(b[0].tokens, Tokens { input: 0, output: 584, cache_read: 0, cache_write: 0 });
        let synthetic = r#"{"type":"assistant","message":{"model":"<synthetic>","id":"m3","usage":{"input_tokens":9}}}"#;
        assert!(extract(&mut cur, synthetic, i64::MIN, &SRC, 0).1.is_empty());
    }

    #[test]
    fn a_fork_skips_the_history_it_copied_from_its_parent() {
        // A forked session's file opens with its parent's lines, still stamped with the parent's sessionId.
        let line = |sid: &str, id: &str| {
            serde_json::json!({"sessionId":sid,"type":"assistant","timestamp":iso(0),"message":{"model":"claude-opus-5-5","id":id,
                "content":[{"type":"tool_use","id":"a","name":"Bash","input":{"command":"git commit -m x"}}],"usage":{"input_tokens":7}}})
            .to_string()
        };
        let text = [line("parent", "m1"), result("a", "[main 1a2b3c4] x".into(), Some(false), 0), line("s1", "m2")].join("\n");
        let (ev, usage, _, _) = extract(&mut Cursor::default(), &text, i64::MIN, &SRC, 0);
        assert_eq!(usage.iter().map(|u| u.tokens.total()).sum::<u64>(), 7, "only the fork's own message");
        assert!(ev.is_empty(), "the parent's commit is the parent's event");
    }

    #[test]
    fn first_scan_keeps_only_entries_stamped_today() {
        let mut cur = Cursor::default();
        let today = midnight_ms(now());
        let lines = [bash_use("y", "git push", today - 60_000), result("y", "ok".into(), None, today - 50_000), bash_use("t", "git push", today + 1), result("t", "ok".into(), None, today + 2)];
        let (ev, ..) = extract(&mut cur, &lines.join("\n"), today, &SRC, 0);
        assert_eq!(ev.len(), 1);
        assert_eq!(ev[0].ts, today + 2);
    }

    fn temp_dir(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("adm-chron-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    /// `read_new` with the streamed lines joined back into one text.
    fn read_text(f: &FileStat, stored: Option<u64>, today_start: i64) -> Option<(String, u64, Option<bool>)> {
        let (mut text, mut today) = (String::new(), None);
        let offset = read_new(f, stored, today_start, |l, t| {
            text.push_str(&format!("{l}\n"));
            today = Some(t);
        })?;
        Some((text, offset, today))
    }

    #[test]
    fn read_new_whole_lines_only_and_restarts_when_the_file_shrinks() {
        let d = temp_dir("read-new");
        let p = d.join("a.jsonl");
        fs::write(&p, "one\ntwo\npart").unwrap();
        let st = || registry::stat(&p).unwrap();
        assert_eq!(read_text(&st(), None, 0).unwrap(), ("one\ntwo\n".into(), 8, Some(true)));
        assert_eq!(read_text(&st(), Some(8), 0).unwrap(), ("".into(), 8, None), "partial line waits");
        fs::OpenOptions::new().append(true).open(&p).unwrap().write_all(b"ial\n").unwrap();
        assert_eq!(read_text(&st(), Some(8), 0).unwrap(), ("partial\n".into(), 16, Some(false)));
        assert!(read_text(&st(), Some(16), 0).is_none(), "nothing new");
        fs::write(&p, "new\r\n").unwrap();
        assert_eq!(read_text(&st(), Some(16), 0).unwrap(), ("new\n".into(), 5, Some(true)), "shrank: from 0, today only; CRLF like lines()");
    }

    #[test]
    fn read_new_skips_a_file_untouched_since_before_today() {
        let d = temp_dir("read-old");
        let p = d.join("old.jsonl");
        fs::write(&p, "old\n").unwrap();
        fs::OpenOptions::new().write(true).open(&p).unwrap().set_modified(SystemTime::now() - Duration::from_secs(3 * 86_400)).unwrap();
        assert_eq!(read_text(&registry::stat(&p).unwrap(), None, midnight_ms(now())).unwrap(), ("".into(), 4, None));
    }

    #[test]
    fn tithe_sums_tokens_by_project_model_hour_and_busy_time() {
        let mut c = Chronicle::open(temp_dir("tithe"), now(), true);
        let ts = now();
        let u = |out| Usage { ts, model: "claude-opus-5-5".into(), tokens: Tokens { input: 1, output: out, cache_read: 10, cache_write: 100 }, in_window: true };
        c.add_usage("Terra", &u(5));
        c.add_usage("Geneseed", &u(6));
        let s = |id: &str, dept: &str, status: &str| Session { dept: dept.into(), status: status.into(), ..crate::registry::tests_session(id) };
        c.add_busy(&[s("a", "Terra", "busy"), s("b", "Terra", "shell"), s("c", "Geneseed", "waiting"), s("d", "Geneseed", "idle")], 1000, ts);
        let t = tithe_of(&c.dir, &c.tithe, &day_of(ts));
        assert_eq!(t.tokens, Tokens { input: 2, output: 11, cache_read: 20, cache_write: 200 });
        assert_eq!(t.by_project["Terra"], Share { tokens: 116, busy_ms: 2000, ..Default::default() });
        assert_eq!(t.by_project["Geneseed"], Share { tokens: 117, busy_ms: 0, ..Default::default() });
        assert_eq!(t.by_model["claude-opus-5-5"], 233);
        assert_eq!(t.busy_ms, 2000);
        assert_eq!(t.hourly[hour_of(ts)], Share { tokens: 233, busy_ms: 2000, ..Default::default() });
        assert_eq!(t.hourly.len(), 24);
        let json = serde_json::to_value(&t).unwrap();
        assert_eq!(json["tokens"]["cacheRead"], 20);
        assert_eq!(json["byProject"]["Terra"]["busyMs"], 2000);
        // Persisted and resumed by the next open of the same day.
        c.flush();
        let again = Chronicle::open(c.dir().to_path_buf(), now(), false);
        assert_eq!(tithe_of(&again.dir, &again.tithe, &day_of(ts)), t);
        assert_eq!(days(&again.dir, &again.tithe, ts)[0], DaySummary { day: day_of(ts), events: 0, tokens: 233, busy_ms: 2000 });
    }

    #[test]
    fn day_counts_turns_and_files() {
        let mut c = Chronicle::open(temp_dir("day-files"), now(), true);
        let ts = now();
        let s = Session { cwd: r"C:\git\Terra".into(), ..crate::registry::tests_session("a") };
        let edit = |p: &str| (ts, p.to_string());
        let found: Found = (vec![], vec![], vec![Turn { ts, ms: 10 }, Turn { ts, ms: 20 }], vec![edit(r"C:\git\Terra\src\a.rs"), edit(r"C:\git\Terra\src\a.rs"), edit(r"D:\x.md")]);
        c.absorb(&s, found, &mut vec![]);
        let t = &c.tithe.by_project["Terra"];
        assert_eq!((t.turns, t.busy_ms), (2, 30));
        assert_eq!(t.files, [r"D:\x.md", "src/a.rs"], "relative inside the cwd, once, sorted");
        let json = serde_json::to_value(&c.tithe).unwrap();
        assert!(json["hourly"][0].get("files").is_none(), "empty lists stay out of the day file");
    }

    #[test]
    fn day_files_cap_counts_the_rest() {
        let mut sh = Share::default();
        for i in 0..=MAX_DAY_FILES {
            sh.add_file(format!("f{i:03}"));
        }
        sh.add_file("f000".into());
        assert_eq!((sh.files.len(), sh.more_files), (MAX_DAY_FILES, 1));
    }

    #[test]
    fn edits_are_found_in_main_and_subagent_transcripts() {
        let line = serde_json::json!({"type":"assistant","timestamp":iso(5_000),"message":{"id":"m","content":[
            {"type":"tool_use","id":"t1","name":"Edit","input":{"file_path":"C:/git/Terra/a.rs"}},
            {"type":"tool_use","id":"t2","name":"Read","input":{"file_path":"C:/git/Terra/b.rs"}}]}})
        .to_string();
        let sub = Src { helper: Some("Explore"), ..SRC };
        assert_eq!(extract(&mut Cursor::default(), &line, i64::MIN, &sub, 0).3, [(5_000, "C:/git/Terra/a.rs".to_string())]);
    }

    #[test]
    fn old_tithe_files_still_load() {
        let d = temp_dir("old-tithe");
        let _ = fs::create_dir_all(&d);
        let hourly = vec![serde_json::json!({"tokens": 0, "busyMs": 0}); 24];
        let old = serde_json::json!({"day": "2026-10-16", "tokens": {"input": 1, "output": 2, "cacheRead": 3, "cacheWrite": 4},
            "byProject": {"A": {"tokens": 10, "busyMs": 2}}, "byModel": {"m": 10}, "busyMs": 2, "hourly": hourly});
        fs::write(d.join("2026-10-16.tithe.json"), old.to_string()).unwrap();
        let t = load_tithe(&d, "2026-10-16").expect("a 0.6.5 day file loads");
        assert_eq!((t.tokens.total(), t.by_project["A"].tokens, t.by_project["A"].busy_ms, t.by_model["m"], t.busy_ms), (10, 10, 2, 10, 2));
        assert!(t.by_session.is_empty());
        // Old event lines (0.6.5: no resetMs / hitMs) and the new kinds (O13) load side by side; an old unmasked detail
        // loads as written and is masked only when it goes out.
        let lines = [
            r#"{"ts":1,"kind":"commit","sessionId":"s","name":"n","dept":"A","helper":null,"detail":"fix token='abc'"}"#,
            r#"{"ts":2,"kind":"conflict","sessionId":"s","name":"n","dept":"A","helper":null,"detail":"app.js · other"}"#,
            r#"{"ts":3,"kind":"port-in-use","sessionId":"s","name":"n","dept":"A","helper":null,"detail":"port 3000"}"#,
        ];
        fs::write(d.join("2026-10-16.jsonl"), lines.join("\n")).unwrap();
        let ev = read_events(&d, "2026-10-16");
        assert_eq!(ev.iter().map(|e| e.kind.as_str()).collect::<Vec<_>>(), ["commit", "conflict", "port-in-use"]);
        assert_eq!(ev[0].detail, "fix token='abc'");
        assert!(serde_json::to_string(&ev[0]).unwrap().contains("token=•••"));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn usage_counts_per_session() {
        let mut c = Chronicle::open(temp_dir("by-session"), now(), true);
        let ts = now();
        let u = |out| Usage { ts, model: "m".into(), tokens: Tokens { input: 1, output: out, cache_read: 1000, cache_write: 10 }, in_window: true };
        let a = Session { name: "terra-77".into(), ..crate::registry::tests_session("a") };
        c.add_session_usage(&a, &u(5));
        c.add_session_usage(&a, &u(5));
        c.add_session_usage(&crate::registry::tests_session("b"), &u(1));
        let t = &c.tithe;
        assert_eq!(t.by_session["a"], SessionTithe { name: "terra-77".into(), dept: "Terra".into(), fresh: 32, total: 2032 });
        assert_eq!(t.by_session["b"].fresh, 12);
        assert_eq!(t.by_project["Terra"].tokens, 3044, "the department still counts everything");
        assert_eq!(c.tokens_today("a", ts), Some(2032));
        assert_eq!(c.tokens_today("a", ts + 86_400_000), None, "after midnight, before any new token: not yesterday's");
        assert_eq!(c.tokens_today("z", ts), None);
    }

    #[test]
    fn flushes_only_when_something_changed() {
        let d = temp_dir("dirty");
        let t = now();
        let mut c = Chronicle::open(d.clone(), t, true);
        let saved = d.join("offsets.json");
        c.maybe_flush(t + FLUSH_MS, true);
        assert!(!saved.exists(), "idle: no write, even after events");
        c.add_usage("Terra", &Usage { ts: t, model: "m".into(), tokens: Tokens { input: 1, ..Default::default() }, in_window: true });
        c.maybe_flush(t + 2 * FLUSH_MS, false);
        assert!(saved.exists());
        fs::remove_file(&saved).unwrap();
        c.maybe_flush(t + 3 * FLUSH_MS, false);
        assert!(!saved.exists(), "clean again after a flush");
    }

    /// H8: a full disk or a locked folder, here a folder that is gone: nothing counts as saved, all of it is written later.
    #[test]
    fn a_failed_write_is_kept_said_and_retried() {
        let d = temp_dir("failing");
        let t = now();
        let mut c = Chronicle::open(d.clone(), t, true);
        let used = |ts: i64| Usage { ts, model: "m".into(), tokens: Tokens { input: 1, ..Default::default() }, in_window: true };
        let e = |ts: i64, id: &str| Event::for_session(ts, "commit", &crate::registry::tests_session(id), String::new());
        c.add_usage("Terra", &used(t));
        fs::remove_dir_all(&d).unwrap();
        c.record(&e(t, "a"));
        c.record(&e(t + 1, "b"));
        assert!(c.failing);
        c.maybe_flush(t + FLUSH_MS, false);
        assert!(!d.exists());
        assert_eq!(status::entry("chronicle").map(|s| s.state), Some(status::State::Error), "said in Settings > Status");
        c.add_usage("Terra", &used(t + DAY)); // a new day while it still fails: the old day's Tithe waits too
        fs::create_dir_all(&d).unwrap();
        c.maybe_flush(t + FLUSH_MS + 1_000, false);
        assert!(fs::read_dir(&d).unwrap().next().is_none(), "retried every 30 s, not every tick");
        c.maybe_flush(t + 2 * FLUSH_MS, false);
        assert_eq!(read_events(&d, &day_of(t)).iter().map(|e| e.session_id.as_str()).collect::<Vec<_>>(), ["a", "b"], "each event once, in order");
        let tokens = |ts: i64| load_tithe(&d, &day_of(ts)).map(|t| t.tokens.total());
        assert_eq!((tokens(t), tokens(t + DAY)), (Some(1), Some(1)), "both days' Tithes");
        assert!(d.join("offsets.json").exists());
        assert_eq!(status::entry("chronicle").map(|s| s.state), Some(status::State::Ok));
        let _ = fs::remove_dir_all(&d);
    }

    /// H8: one file that cannot be written (here: a folder of its name) neither doubles the rest nor stops another day.
    #[test]
    fn one_blocked_file_neither_doubles_nor_stops_the_others() {
        let d = temp_dir("blocked");
        let t = now();
        let used = |ts: i64| Usage { ts, model: "m".into(), tokens: Tokens { input: 1, ..Default::default() }, in_window: true };
        let e = |ts: i64, id: &str| Event::for_session(ts, "commit", &crate::registry::tests_session(id), String::new());
        let ids = |ts: i64| read_events(&d, &day_of(ts)).into_iter().map(|e| e.session_id).collect::<Vec<_>>();
        let (day, next) = (day_of(t), day_of(t + DAY));
        let offsets = d.join("offsets.json");

        // today's Tithe: the offsets wait, so a restart reads again; the events must not pile up in the file meanwhile
        let mut c = Chronicle::open(d.clone(), t, true);
        fs::create_dir(tithe_file(&d, &day)).unwrap();
        c.add_usage("Terra", &used(t));
        for id in ["a", "b", "c"] {
            c.record(&e(t, id));
            c.maybe_flush(t, true);
        }
        assert_eq!((ids(t), offsets.exists()), (vec!["a".to_string()], false), "only what was written before the failure was known");
        fs::remove_dir(tithe_file(&d, &day)).unwrap();
        assert!(c.flush());
        assert_eq!((ids(t).join(""), offsets.exists()), ("abc".into(), true));

        // today's events: its Tithe and the offsets wait for them
        let mut c = Chronicle::open(d.clone(), t, true);
        fs::create_dir(d.join(format!("{day}.jsonl"))).unwrap();
        c.add_usage("Terra", &used(t));
        c.record(&e(t, "a"));
        assert!(!c.flush());
        assert!(!tithe_file(&d, &day).exists() && !offsets.exists());

        // a day that is over: its lines and its Tithe wait, today goes on
        fs::create_dir(tithe_file(&d, &day)).unwrap();
        c.add_usage("Terra", &used(t + DAY));
        c.record(&e(t + DAY, "n"));
        assert!(!c.flush(), "still said to fail");
        assert_eq!(ids(t + DAY), ["n"]);
        assert!(tithe_file(&d, &next).is_file() && offsets.is_file());
        fs::remove_dir(tithe_file(&d, &day)).unwrap();
        fs::remove_dir(d.join(format!("{day}.jsonl"))).unwrap();
        assert!(c.flush());
        assert_eq!((ids(t), ids(t + DAY)), (vec!["a".to_string()], vec!["n".to_string()]));
        assert_eq!(load_tithe(&d, &day).map(|t| t.tokens.total()), Some(1));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn recorded_events_flush_at_once() {
        let d = temp_dir("events");
        let t = now();
        let mut c = Chronicle::open(d.clone(), t, true);
        let saved = d.join("offsets.json");
        c.add_usage("Terra", &Usage { ts: t, model: "m".into(), tokens: Tokens { input: 1, ..Default::default() }, in_window: true });
        c.maybe_flush(t + 1_000, false);
        assert!(!saved.exists(), "tokens only: wait for the 30 s");
        c.maybe_flush(t + 2_000, true);
        assert!(saved.exists(), "events recorded this tick: their offsets are saved with them");
    }

    #[test]
    fn day_validation() {
        assert!(valid_day("2026-10-05"));
        for bad in ["2026-13-01", "2026-02-30", "2026-1-05", "../../x", "2026-10-05.jsonl", ""] {
            assert!(!valid_day(bad), "{bad}");
        }
    }

    #[test]
    fn retention_keeps_the_last_seven_days() {
        let d = temp_dir("retain");
        let days = last_days(now(), 9);
        for day in &days {
            fs::write(d.join(format!("{day}.jsonl")), "").unwrap();
            fs::write(d.join(format!("{day}.tithe.json")), "").unwrap();
        }
        fs::write(d.join("offsets.json"), "{}").unwrap();
        retain_days(&d, now());
        for (i, day) in days.iter().enumerate() {
            assert_eq!(d.join(format!("{day}.jsonl")).exists(), i < 7, "{day}");
            assert_eq!(d.join(format!("{day}.tithe.json")).exists(), i < 7, "{day}");
        }
        assert!(d.join("offsets.json").exists());
    }

    #[test]
    fn lifecycle_events_between_rosters() {
        let s = |id: &str, status: &str, since: i64, comp: Option<i64>| Session { status: status.into(), since_ms: since, compacted_at: comp, ..crate::registry::tests_session(id) };
        let prev = [s("a", "busy", 1, None), s("b", "waiting", 1, None), s("gone", "idle", 1, None), s("c", "busy", 1, Some(5))];
        let now = [s("a", "waiting", 2, None), s("b", "busy", 3, None), s("new", "idle", 1, None), s("c", "busy", 1, Some(9))];
        let ev = lifecycle(&prev, &now, 42);
        let got: Vec<(&str, &str)> = ev.iter().map(|e| (e.session_id.as_str(), e.kind.as_str())).collect();
        assert_eq!(got, [("a", "petition"), ("b", "petition-answered"), ("new", "arrived"), ("c", "compaction"), ("gone", "left")]);
        assert!(ev.iter().all(|e| e.ts == 42));
        assert!(lifecycle(&now, &now, 0).is_empty(), "steady roster is quiet");
    }

    #[test]
    fn lifecycle_is_quiet_for_the_break_out_room() {
        let s = |id: &str, status: &str, comp: Option<i64>| Session { status: status.into(), compacted_at: comp, temp: true, ..crate::registry::tests_session(id) };
        let prev = [s("old", "idle", None), s("c", "busy", Some(1))];
        let now = [s("c", "busy", Some(2)), s("new", "waiting", None)];
        let got: Vec<(String, String)> = lifecycle(&prev, &now, 1).into_iter().map(|e| (e.session_id, e.kind)).collect();
        assert_eq!(got, [("new".to_string(), "petition".to_string())], "a temp petition still logs; arrivals, departures, compactions don't");
    }

    #[test]
    fn event_serializes_camel_case() {
        let e = Event { ts: 1, kind: "commit".into(), session_id: "s".into(), name: "n".into(), dept: "d".into(), helper: Some("Explore".into()), detail: "x".into(), reset_ms: None, hit_ms: None };
        let j = serde_json::to_value(&e).unwrap();
        assert_eq!(j["sessionId"], "s");
        assert_eq!(j["helper"], "Explore");
    }

    /// An assistant line of message `msg` with one tool call per (name, input).
    fn calls(msg: &str, uses: &[(&str, Value)]) -> String {
        let content: Vec<Value> = uses.iter().enumerate().map(|(i, (n, inp))| serde_json::json!({"type":"tool_use","id":format!("{msg}_{i}"),"name":n,"input":inp})).collect();
        serde_json::json!({"type":"assistant","timestamp":"2026-10-06T11:00:00.000Z","message":{"id":msg,"content":content}}).to_string()
    }

    fn repeat_after(lines: &[String]) -> Option<(String, u32)> {
        let mut t = TurnSummary::default();
        for l in lines {
            track_turn(&mut t, l, r"C:\git\Terra");
        }
        t.repeat.map(|r| (r.tool, r.count))
    }

    /// A user line with the results of message `msg`'s calls (ids `{msg}_{i}`): (is_error, text) each.
    fn results(msg: &str, outs: &[(bool, &str)]) -> String {
        let content: Vec<Value> = outs.iter().enumerate().map(|(i, (err, t))| serde_json::json!({"type":"tool_result","tool_use_id":format!("{msg}_{i}"),"is_error":err,"content":t})).collect();
        serde_json::json!({"type":"user","timestamp":"2026-10-06T11:00:01.000Z","message":{"content":content}}).to_string()
    }
    /// Message `m`: one `tool` call with `input`, then its result.
    fn ran(m: &str, tool: &str, input: Value, err: bool, out: &str) -> [String; 2] {
        [calls(m, &[(tool, input)]), results(m, &[(err, out)])]
    }
    fn runs(list: &[[String; 2]]) -> Option<(String, u32)> {
        repeat_after(&list.concat())
    }

    #[test]
    fn repeat_counts_the_same_call_with_the_same_error() {
        let read = |m: &str, f: &str, err: bool, out: &str| ran(m, "Read", serde_json::json!({"file_path": f}), err, out);
        let fail = |m: &str| read(m, "a", true, "File does not exist.");
        assert_eq!(runs(&[fail("m1"), fail("m2"), fail("m3")]), Some(("Read".into(), 3)), "same call, same error: a loop");
        assert_eq!(runs(&[fail("m1"), fail("m2"), read("m3", "a", true, "Permission denied")]), Some(("Read".into(), 1)), "another error starts a new run");
        assert_eq!(runs(&[fail("m1"), fail("m2"), read("m3", "b", true, "File does not exist.")]), Some(("Read".into(), 1)), "another input breaks the run");
        assert_eq!(runs(&[fail("m1"), fail("m2"), read("m3", "a", false, "ok"), fail("m4")]), Some(("Read".into(), 1)), "a success between resets it");
        let ok = |m: &str| read(m, "a", false, "contents");
        assert_eq!(runs(&[ok("m1"), ok("m2"), ok("m3"), ok("m4"), ok("m5")]), None, "identical calls that succeed are no loop");
        let edit = |m: &str, err: bool, out: &str| ran(m, "Edit", serde_json::json!({"file_path": "a", "old_string": "x", "new_string": "y"}), err, out);
        assert_eq!(runs(&[fail("m1"), fail("m2"), edit("e1", false, "ok"), fail("m3")]), Some(("Read".into(), 1)), "a successful edit between resets it");
        let bad = |m: &str| edit(m, true, "String to replace not found in file.");
        assert_eq!(runs(&[bad("e1"), bad("e2"), bad("e3")]), Some(("Edit".into(), 3)), "a failed edit retried with the same error is a loop");
        assert_eq!(runs(&[bad("e1"), bad("e2"), edit("e3", false, "ok")]), None, "only a successful edit clears it");
        let write = calls("e2", &[("Write", serde_json::json!({"file_path": "a", "content": "z"}))]);
        assert_eq!(repeat_after(&[fail("m1"), fail("m2")].concat().into_iter().chain([write]).collect::<Vec<_>>()), Some(("Read".into(), 2)), "an edit's call alone, no result yet, clears nothing");
        let prompt = r#"{"type":"user","timestamp":"2026-10-06T11:00:00.000Z","message":{"content":"go on"}}"#.to_string();
        assert_eq!(repeat_after(&[fail("m1"), fail("m2")].concat().into_iter().chain([prompt]).collect::<Vec<_>>()), None, "a new prompt resets it");
        assert_eq!(repeat_after(&[calls("m1", &[("Read", serde_json::json!({"file_path": "a"}))])]), None, "a call without its result yet");
    }

    #[test]
    fn the_error_is_compared_with_its_volatile_parts_masked() {
        let test = |m: &str, out: &str| ran(m, "Bash", serde_json::json!({"command": "cargo test"}), true, out);
        let list = [test("m1", "test failed, took 1234 ms"), test("m2", "test failed, took 5678 ms"), test("m3", "test failed, took 91011 ms")];
        assert_eq!(runs(&list), Some(("Bash".into(), 3)));
        assert_eq!(runs(&[test("m1", "test a failed"), test("m2", "test b failed")]), Some(("Bash".into(), 1)), "a different error is no loop");
    }

    #[test]
    fn repeat_parallel_calls_count_once() {
        let read = serde_json::json!({"file_path": "a"});
        // Claude Code writes one line per block of the same message; two identical calls in one message count once.
        let one = calls("m1", &[("Read", read.clone()), ("Read", read)]);
        let both = results("m1", &[(true, "File does not exist."), (true, "File does not exist.")]);
        assert_eq!(repeat_after(&[one, both]), Some(("Read".into(), 1)));
    }

    #[test]
    fn polling_tools_never_count() {
        let poll = |m: &str| ran(m, "BashOutput", serde_json::json!({"bash_id": "b1"}), true, "no output yet");
        assert_eq!(runs(&(1..=6).map(|i| poll(&format!("m{i}"))).collect::<Vec<_>>()), None);
        let sleep = |m: &str| ran(m, "Bash", serde_json::json!({"command": "sleep 30"}), true, "interrupted");
        assert_eq!(runs(&(1..=6).map(|i| sleep(&format!("m{i}"))).collect::<Vec<_>>()), None);
        let test = |m: &str| ran(m, "Bash", serde_json::json!({"command": "cargo test"}), true, "1 failed");
        assert_eq!(runs(&(1..=6).map(|i| test(&format!("m{i}"))).collect::<Vec<_>>()), Some(("Bash".into(), 6)));
    }

    #[test]
    fn turn_summary() {
        use crate::registry::TurnSummary;
        let cwd = r"C:\git\Terra";
        let lines = [
            r#"{"type":"user","timestamp":"2026-10-06T10:00:00.000Z","message":{"content":"fix the plaque"}}"#,
            r#"{"type":"assistant","timestamp":"2026-10-06T10:00:05.000Z","message":{"content":[{"type":"tool_use","id":"1","name":"Read","input":{"file_path":"C:\\git\\Terra\\ui\\app.js"}},{"type":"tool_use","id":"2","name":"Edit","input":{"file_path":"C:\\git\\Terra\\ui\\app.js"}}]}}"#,
            r#"{"type":"user","timestamp":"2026-10-06T10:00:06.000Z","message":{"content":[{"type":"tool_result","tool_use_id":"2","content":"ok"}]}}"#,
            r#"{"type":"assistant","timestamp":"2026-10-06T10:01:00.000Z","message":{"content":[{"type":"tool_use","id":"3","name":"Edit","input":{"file_path":"c:/git/terra/ui/app.js"}},{"type":"tool_use","id":"4","name":"Write","input":{"file_path":"D:\\other\\notes.md"}},{"type":"tool_use","id":"5","name":"NotebookEdit","input":{"notebook_path":"C:\\git\\Terra\\nb.ipynb"}}]}}"#,
            r#"{"type":"user","timestamp":"2026-10-06T10:02:00.000Z","message":{"content":"<command-name>/clear</command-name>"}}"#,
            r#"{"type":"user","timestamp":"2026-10-06T10:02:01.000Z","isMeta":true,"message":{"content":"caveat"}}"#,
        ];
        let mut t = TurnSummary::default();
        for l in lines {
            track_turn(&mut t, l, cwd);
        }
        assert_eq!(t.started_ms, registry::iso_utc_ms("2026-10-06T10:00:00.000Z"));
        assert_eq!(t.last_ms, registry::iso_utc_ms("2026-10-06T10:01:00.000Z"));
        assert_eq!(t.tools, 5);
        assert_eq!(t.files, ["ui/app.js", r"D:\other\notes.md", "nb.ipynb"], "relative inside the cwd, once each, any slash or case");
        assert_eq!(t.more_files, 0);

        track_turn(&mut t, r#"{"type":"user","timestamp":"2026-10-06T11:00:00.000Z","message":{"content":[{"type":"text","text":"next"}]}}"#, cwd);
        assert_eq!((t.tools, t.files.len(), t.started_ms), (0, 0, registry::iso_utc_ms("2026-10-06T11:00:00.000Z")), "a real prompt starts a new turn");

        for i in 0..(MAX_TURN_FILES + 3) {
            track_turn(
                &mut t,
                &format!(r#"{{"type":"assistant","message":{{"content":[{{"type":"tool_use","id":"w{i}","name":"Write","input":{{"file_path":"C:\\git\\Terra\\f{i}.txt"}}}}]}}}}"#),
                cwd,
            );
        }
        assert_eq!((t.files.len(), t.more_files), (MAX_TURN_FILES, 3));

        assert!(turn_wanted(lines[0]) && turn_wanted(lines[1]));
        assert!(!turn_wanted(r#"{"type":"ai-title","aiTitle":"x"}"#));
    }

    #[test]
    fn chronicle_reads_session_and_subagent_transcripts_incrementally() {
        let root = temp_dir("chronicle");
        let projects = root.join("projects");
        let cwd = r"C:\git\Terra";
        let base = projects.join(registry::slug(cwd));
        let subs = base.join("s1").join("subagents");
        fs::create_dir_all(&subs).unwrap();
        let t = now();
        let turn = |ms: u64| serde_json::json!({"type":"system","subtype":"turn_duration","durationMs":ms,"timestamp":iso(t)}).to_string();
        fs::write(base.join("s1.jsonl"), format!("{}\n{}\n{}\n", bash_use("a", "git push origin main", t), result("a", "ok".into(), Some(false), t), turn(90_000))).unwrap();
        let usage = serde_json::json!({"type":"assistant","timestamp":iso(t),"message":{"model":"claude-haiku-4-5","id":"m1","usage":{"input_tokens":3,"output_tokens":4}}}).to_string();
        fs::write(subs.join("agent-x1.jsonl"), format!("{usage}\n{}\n{}\n", result("q", "boom".into(), Some(true), t), turn(60_000))).unwrap();
        fs::write(subs.join("agent-x1.meta.json"), r#"{"agentType":"Explore"}"#).unwrap();
        let mut c = Chronicle::open(root.join("chronicon"), t, true);
        let s = Session { cwd: cwd.into(), dept: "Terra".into(), name: "terra-77".into(), ..crate::registry::tests_session("s1") };
        let files = |c: &mut Chronicle| {
            let mut v = vec![(registry::stat(&base.join("s1.jsonl")).unwrap(), false)];
            v.extend(registry::list_subagents(&subs).into_iter().map(|f| (f, true)));
            c.read_transcripts(std::slice::from_ref(&s), &HashMap::from([("s1".to_string(), v)]), t)
        };
        let ev = files(&mut c);
        let got: Vec<(&str, Option<&str>)> = ev.iter().map(|e| (e.kind.as_str(), e.helper.as_deref())).collect();
        assert_eq!(got, [("push", None), ("tool-error", Some("Explore"))]);
        let tithe = tithe_of(&c.dir, &c.tithe, &day_of(t));
        assert_eq!(
            tithe.by_project["Terra"],
            Share { tokens: 7, busy_ms: 90_000, turns: 1, max_turn_ms: 90_000, ..Default::default() },
            "subagent tokens go to the parent's project, its turns add no time"
        );
        assert_eq!((tithe.busy_ms, tithe.hourly[hour_of(t)].busy_ms), (90_000, 90_000));
        assert!(files(&mut c).is_empty(), "nothing new");
        for e in &ev {
            c.record(e);
        }
        assert_eq!(read_events(c.dir(), &day_of(t)), ev);
        c.flush();
        let again = Chronicle::open(c.dir().to_path_buf(), t, false);
        assert_eq!(again.offsets.len(), 2, "offsets persisted");
    }

    // ---- OpenCode rows (shapes from schema/src/session-message.ts at v2.0.29) ----

    fn oc_tool(id: &str, name: &str, input: Value, state: Value) -> Value {
        let mut st = serde_json::json!({"input": input});
        st.as_object_mut().unwrap().extend(state.as_object().unwrap().clone());
        serde_json::json!({"type":"tool","id":id,"name":name,"state":st,"time":{"created":1}})
    }

    fn oc_shell(id: &str, cmd: &str, text: &str, exit: i64) -> Value {
        oc_tool(id, "shell", serde_json::json!({"command": cmd}), serde_json::json!({"status":"completed","content":[{"type":"text","text":text}],"metadata":{"exit":exit}}))
    }

    /// An assistant row: `completed` None while OpenCode is still writing it.
    fn oc_assistant(id: &str, ts: i64, completed: Option<i64>, tools: Vec<Value>, tokens: Option<Value>) -> Value {
        let mut d = serde_json::json!({"id":id,"type":"assistant","agent":"build","model":{"id":"claude-sonnet-5","providerID":"anthropic"},"content":tools,"time":{"created":ts}});
        if let Some(c) = completed {
            d["time"]["completed"] = c.into();
        }
        if let Some(t) = tokens {
            d["tokens"] = t;
        }
        d
    }

    fn oc_tokens(input: u64, output: u64, reasoning: u64, read: u64, write: u64) -> Value {
        serde_json::json!({"input":input,"output":output,"reasoning":reasoning,"cache":{"read":read,"write":write}})
    }

    fn oc_feed(st: &mut OcCursor, rows: &[Msg], after: i64) -> (Found, i64) {
        let mut out = Found::default();
        let next = feed_opencode(st, rows, after, i64::MIN, &SRC, r"C:\git\Terra", &mut out);
        (out, next)
    }

    #[test]
    fn opencode_tools_give_the_same_events_as_claude_ones() {
        let cases = [
            ("cargo test", "test result: FAILED. 4 passed; 1 failed;\n\nExited with code 101", 101),
            ("cargo test", "test result: ok. 5 passed; 0 failed;", 0),
            ("git commit -m \"opencode: read sessions\"", "[opencode 1a2b] opencode: read sessions", 0),
            ("git push origin opencode", "", 0),
            ("cargo build", "error[E0425]: cannot find value\n\nExited with code 101", 101),
        ];
        for (i, (cmd, text, exit)) in cases.iter().enumerate() {
            let id = format!("t{i}");
            let claude = run(&mut Cursor::default(), &[bash_use(&id, cmd, 5), result(&id, (*text).into(), Some(*exit != 0), 5)]);
            let row = (1, "assistant".to_string(), oc_assistant("msg_a", 5, Some(5), vec![oc_shell(&id, cmd, text, *exit)], None));
            let ((ev, _, _, _), next) = oc_feed(&mut OcCursor::default(), &[row], 0);
            assert_eq!(kinds(&ev), kinds(&claude), "{cmd}");
            assert!(!ev.is_empty(), "{cmd}: the case must yield an event");
            assert_eq!(next, 1);
        }
        // a failing command whose output says nothing: the exit code alone makes it a failed run
        let row = (1, "assistant".to_string(), oc_assistant("msg_a", 5, Some(5), vec![oc_shell("x", "npm test", "boom", 1)], None));
        assert_eq!(kinds(&oc_feed(&mut OcCursor::default(), &[row], 0).0 .0), [("tests-fail", "npm test")]);
    }

    #[test]
    fn opencode_declines_and_interruptions_are_not_tool_errors() {
        let aborted = serde_json::json!({"status":"error","error":{"type":"aborted","message":"The user declined this tool call"}});
        let failed = serde_json::json!({"status":"error","error":{"type":"unknown","message":"File not found: a.rs"}});
        let background = serde_json::json!({"status":"completed","content":[{"type":"text","text":"Command moved to the background"}],"metadata":{"status":"running"}});
        let tools = vec![
            oc_tool("d", "shell", serde_json::json!({"command":"git commit -m x"}), aborted),
            oc_tool("e", "edit", serde_json::json!({"path":"a.rs"}), failed),
            oc_tool("b", "shell", serde_json::json!({"command":"cargo test"}), background),
        ];
        let row = (1, "assistant".to_string(), oc_assistant("msg_a", 5, Some(5), tools, None));
        assert_eq!(kinds(&oc_feed(&mut OcCursor::default(), &[row], 0).0 .0), [("tool-error", "Edit · File not found: a.rs")]);
    }

    #[test]
    fn opencode_tokens_turns_and_files() {
        let mut st = OcCursor { main: true, ..Default::default() };
        let patch = "*** Begin Patch\n*** Update File: ui/card.js\n@@\n-a\n+b\n*** Add File: C:\\git\\Terra\\ui\\new.js\n+x\n*** End Patch";
        let ok = || serde_json::json!({"status":"completed","content":[{"type":"text","text":"ok"}]});
        let tools = vec![
            oc_tool("1", "edit", serde_json::json!({"path":"C:\\git\\Terra\\src\\a.rs"}), ok()),
            oc_tool("2", "write", serde_json::json!({"path":"notes.md"}), ok()),
            oc_tool("3", "patch", serde_json::json!({"patchText":patch}), ok()),
            oc_tool("4", "read", serde_json::json!({"path":"x"}), ok()),
        ];
        let rows: Vec<Msg> = vec![
            (1, "user".into(), serde_json::json!({"type":"user","text":"fix the card","time":{"created":1_000}})),
            (2, "assistant".into(), oc_assistant("msg_a", 2_000, Some(3_000), tools, Some(oc_tokens(10, 20, 5, 100, 7)))),
            (3, "user".into(), serde_json::json!({"type":"user","text":"and the toast","time":{"created":4_000}})), // steered in: same turn
            (4, "assistant".into(), oc_assistant("msg_b", 5_000, Some(6_000), vec![], Some(oc_tokens(1, 1, 0, 0, 0)))),
            (5, "idle".into(), serde_json::json!({"type":"idle","outcome":"succeeded","time":{"created":61_000}})),
        ];
        let ((ev, usage, turns, _), next) = oc_feed(&mut st, &rows, 0);
        assert!(ev.is_empty());
        assert_eq!(next, 5);
        assert_eq!(
            usage,
            [
                Usage { ts: 3_000, model: "claude-sonnet-5".into(), tokens: Tokens { input: 10, output: 25, cache_read: 100, cache_write: 7 }, in_window: true },
                Usage { ts: 6_000, model: "claude-sonnet-5".into(), tokens: Tokens { input: 1, output: 1, cache_read: 0, cache_write: 0 }, in_window: true },
            ],
            "reasoning counts as output, as Claude's thinking does"
        );
        assert_eq!(turns, [Turn { ts: 61_000, ms: 60_000 }], "first prompt to idle, the steered prompt inside it");
        assert_eq!((st.cur.turn.started_ms, st.cur.turn.tools), (Some(1_000), 4));
        assert_eq!(st.cur.turn.files, ["src/a.rs", "notes.md", "ui/card.js", "ui/new.js"]);
        // a helper's log: its tokens count, its turn is no one's
        let mut helper = OcCursor::default();
        let mut out = Found::default();
        feed_opencode(&mut helper, &rows, 0, i64::MIN, &Src { helper: Some("explore"), ..SRC }, r"C:\git\Terra", &mut out);
        assert_eq!((out.1.len(), out.2.len(), helper.cur.turn.tools), (2, 0, 0));
    }

    #[test]
    fn opencode_rows_still_being_written_are_read_once_finished() {
        let mut st = OcCursor::default();
        let user: Msg = (1, "user".into(), serde_json::json!({"type":"user","text":"go","time":{"created":1_000}}));
        let running = oc_tool("t", "shell", serde_json::json!({"command":"cargo test"}), serde_json::json!({"status":"running","metadata":{}}));
        let partial: Msg = (2, "assistant".into(), oc_assistant("msg_a", 2_000, None, vec![running], None));
        let ((ev, usage, _, _), next) = oc_feed(&mut st, &[user, partial], 0);
        assert_eq!((ev.len(), usage.len(), next), (0, 0, 1), "the row being written is not consumed");
        // the same seq rewritten: completed, with its usage and the finished tool
        let done: Msg =
            (2, "assistant".into(), oc_assistant("msg_a", 2_000, Some(9_000), vec![oc_shell("t", "cargo test", "test result: ok. 1 passed; 0 failed;", 0)], Some(oc_tokens(3, 4, 0, 0, 0))));
        let ((ev, usage, _, _), next) = oc_feed(&mut st, &[done], next);
        assert_eq!((kinds(&ev), usage.len(), next), (vec![("tests-pass", "cargo test")], 1, 2));
        assert_eq!(usage[0].tokens.total(), 7);
        // a row that never finished (a crash) does not hold back the turn's end
        let stuck: Msg = (3, "assistant".into(), oc_assistant("msg_c", 3_000, None, vec![], Some(oc_tokens(1, 0, 0, 0, 0))));
        let idle: Msg = (4, "idle".into(), serde_json::json!({"type":"idle","outcome":"interrupted","time":{"created":10_000}}));
        assert_eq!(oc_feed(&mut st, std::slice::from_ref(&stuck), 2).1, 2);
        let ((_, usage, turns, _), next) = oc_feed(&mut st, &[stuck, idle], 2);
        assert_eq!((usage.len(), turns, next), (1, vec![Turn { ts: 10_000, ms: 9_000 }], 4));
        // malformed rows are skipped, never a panic
        let junk: Msg = (5, "assistant".into(), serde_json::json!({"content":"x","time":{"created":"soon","completed":1}}));
        assert_eq!(oc_feed(&mut st, &[junk, (6, "idle".into(), Value::Null)], 4).1, 6);
    }

    #[test]
    fn opencode_extreme_numbers_never_panic() {
        let mut st = OcCursor { main: true, ..Default::default() };
        let huge = oc_tokens(0, u64::MAX, u64::MAX, 0, 0); // output + reasoning past i64 (Tokens::total itself is unguarded, shared with Claude)
        let rows: Vec<Msg> = vec![
            (1, "user".into(), serde_json::json!({"type":"user","text":"go","time":{"created":1e300}})),
            (2, "assistant".into(), oc_assistant("msg_a", 2_000, Some(3_000), vec![oc_shell("t", "ls", "x", i64::MAX)], Some(huge))),
            (3, "idle".into(), serde_json::json!({"type":"idle","outcome":"succeeded","time":{"created":-1e300}})),
        ];
        assert_eq!(oc_feed(&mut st, &rows, 0).1, 3);
    }

    #[test]
    fn chronicle_reads_opencode_sessions_and_keeps_their_seqs() {
        let root = temp_dir("opencode");
        let t = now();
        let mut c = Chronicle::open(root.clone(), t, true);
        let s = Session { source: Agent::OpenCode, ..crate::registry::tests_session("ses_main") };
        let family = vec![("ses_main".to_string(), "ses_main".to_string(), None), ("ses_kid".to_string(), "ses_main".to_string(), Some("explore".to_string()))];
        let yesterday = midnight_ms(t) - 3_600_000;
        let log: HashMap<&str, Vec<Msg>> = HashMap::from([
            (
                "ses_main",
                vec![
                    (1, "assistant".to_string(), oc_assistant("msg_old", yesterday, Some(yesterday), vec![oc_shell("o", "git commit -m old", "", 0)], Some(oc_tokens(50, 0, 0, 0, 0)))),
                    (2, "assistant".to_string(), oc_assistant("msg_a", t, Some(t), vec![oc_shell("a", "git commit -m today", "", 0)], Some(oc_tokens(1, 2, 0, 3, 4)))),
                ],
            ),
            ("ses_kid", vec![(7, "assistant".to_string(), oc_assistant("msg_k", t, Some(t), vec![], Some(oc_tokens(5, 5, 0, 0, 0))))]),
        ]);
        let mut rows = |id: &str, after: i64| log.get(id).into_iter().flatten().filter(|(seq, _, _)| *seq > after).cloned().collect::<Vec<_>>();
        let ev = c.read_opencode(std::slice::from_ref(&s), &family, &mut rows, t);
        assert_eq!(kinds(&ev), [("commit", "today")], "first sight: today's rows only");
        assert_eq!(ev[0].session_id, "ses_main");
        let tithe = tithe_of(&c.dir, &c.tithe, &day_of(t));
        assert_eq!(tithe.by_project["Terra"].tokens, 20, "the helper's tokens go to its hall session's project");
        assert!(c.read_opencode(std::slice::from_ref(&s), &family, &mut rows, t).is_empty(), "nothing new");
        assert!(c.read_opencode(&[], &family, &mut rows, t).is_empty(), "not in the hall: not read");
        assert_eq!(c.seqs.get("ses_main").map(|v| v.0), Some(2));
        c.flush();
        // a restart: the seqs come back with the Tithe, nothing is counted twice
        let mut again = Chronicle::open(root.clone(), t, false);
        assert_eq!(again.seqs.len(), 2, "seqs persisted");
        assert!(again.read_opencode(std::slice::from_ref(&s), &family, &mut rows, t).is_empty());
        assert_eq!(tithe_of(&again.dir, &again.tithe, &day_of(t)).tokens.total(), 20);
        // not read since before today: dropped at the next open, like a stale offset
        again.seqs.insert("ses_gone".into(), (9, yesterday));
        again.flush();
        let third = Chronicle::open(root, t, false);
        assert!(!third.seqs.contains_key("ses_gone") && third.seqs.contains_key("ses_main"));
    }

    // ---- usage window (pure: a day's buckets sit at its given start, here 0 for today) ----

    const H: i64 = 3_600_000;
    const MIN: i64 = 60_000;
    const DAY: i64 = 86_400_000;

    /// A day's `fine` with `n` tokens at each (local minute of the day, n).
    fn fine(at: &[(i64, u64)]) -> Vec<u64> {
        let mut f = vec![0; FINE_BUCKETS];
        for &(min, n) in at {
            f[(min / 5) as usize] += n;
        }
        f
    }
    fn hm(h: i64, m: i64) -> i64 {
        h * 60 + m
    }
    fn at(h: i64, m: i64) -> i64 {
        h * H + m * MIN
    }
    /// A 24 h day starting at `start`, complete from its start when `f` is a full `fine`.
    fn day(start: i64, f: &[u64]) -> DayFine {
        let full = f.len() == FINE_BUCKETS;
        let buckets = f.iter().enumerate().filter(|(_, n)| full && **n > 0).map(|(i, n)| (start + i as i64 * 5 * MIN, *n)).collect();
        DayFine { start, end: start + DAY, trust_from: full.then_some(start), buckets }
    }
    fn win(yesterday: &[u64], today: &[u64], limits: &[(i64, i64)], now: i64) -> Window {
        window_of(&[day(-DAY, yesterday), day(0, today)], limits, now)
    }

    #[test]
    fn a_window_opens_only_after_the_previous_one_closed() {
        let today = fine(&[(hm(10, 0), 100), (hm(14, 30), 50), (hm(15, 10), 7)]);
        let w = win(&[], &today, &[], at(14, 45));
        assert_eq!((w.start_ms, w.tokens), (Some(at(10, 0)), 150), "a gap of 4 h does not open a new window");
        let w = win(&[], &today, &[], at(15, 20));
        assert_eq!((w.start_ms, w.tokens), (Some(at(15, 0)), 7), "10:00 + 5 h has passed: 15:10 opens the next, at 15:00");
        let w = win(&fine(&[(hm(22, 0), 10)]), &fine(&[(hm(1, 0), 5)]), &[], at(1, 30));
        assert_eq!((w.start_ms, w.tokens), (Some(at(22, 0) - DAY), 15), "yesterday's buckets count");
    }

    #[test]
    fn a_window_starts_at_its_first_tokens_hour_and_closes_exactly_5_h_later() {
        let today = fine(&[(hm(10, 20), 1), (hm(14, 55), 2), (hm(15, 0), 4)]);
        let w = win(&[], &today, &[], at(14, 58));
        assert_eq!((w.start_ms, w.tokens), (Some(at(10, 0)), 3), "10:20 opens the 10:00 window; 14:55 is still in it");
        let w = win(&[], &today, &[], at(15, 1));
        assert_eq!((w.start_ms, w.tokens), (Some(at(15, 0)), 4), "a token exactly at start + 5 h opens a new window");
    }

    #[test]
    fn no_token_in_five_hours_gives_zero_and_no_start() {
        let w = win(&[], &fine(&[(hm(8, 0), 100)]), &[], at(13, 5));
        assert_eq!(w, Window::default());
        assert_eq!(win(&[], &[], &[], at(13, 5)), Window::default(), "an old day file (no fine): nothing invented");
    }

    #[test]
    fn a_limit_with_a_reset_pins_the_window() {
        let today = fine(&[(hm(9, 0), 1), (hm(10, 30), 20), (hm(15, 0), 3)]);
        let limit = [(at(15, 0), at(12, 0))];
        let w = win(&[], &today, &limit, at(12, 30));
        assert_eq!((w.start_ms, w.tokens), (Some(at(10, 0)), 20), "[reset − 5 h, reset), not the 09:00 window");
        let w = win(&[], &today, &limit, at(14, 59));
        assert_eq!((w.start_ms, w.tokens), (Some(at(10, 0)), 20), "a token exactly at the reset is not the pinned window's");
        let w = win(&[], &today, &limit, at(15, 1));
        assert_eq!((w.start_ms, w.tokens), (Some(at(15, 0)), 3), "it opens the next one");
        let w = win(&[], &fine(&[(hm(11, 0), 1), (hm(14, 40), 2)]), &[(at(14, 30), at(12, 0))], at(14, 50));
        assert_eq!((w.start_ms, w.tokens), (Some(at(14, 30)), 2), "after a 14:30 reset, the floored hour never reaches back into it");
    }

    #[test]
    fn a_ceiling_is_the_sum_inside_its_window() {
        let today = fine(&[(hm(9, 55), 1000), (hm(10, 0), 3), (hm(11, 0), 4), (hm(12, 0), 5), (hm(12, 10), 99)]);
        let w = win(&[], &today, &[(at(15, 0), at(12, 2))], at(16, 0));
        assert_eq!(w.ceilings, [12], "from reset − 5 h to the hit");
        let w = win(&fine(&[(hm(20, 55), 1000), (hm(21, 30), 6)]), &fine(&[(hm(0, 30), 7)]), &[(at(2, 0), at(1, 0))], at(9, 0));
        assert_eq!(w.ceilings, [13], "a window across midnight reads the day before");
        assert_eq!(win(&[], &[], &[(at(15, 0), at(12, 2))], at(16, 0)).ceilings, Vec::<u64>::new(), "no fine: no ceiling");
    }

    #[test]
    fn one_wave_gives_one_ceiling() {
        let today = fine(&[(hm(10, 0), 3), (hm(12, 15), 4), (hm(17, 0), 1)]);
        let wave = [(at(15, 0), at(12, 2)), (at(15, 0), at(12, 20))]; // first hit first: the later one must not win
        assert_eq!(win(&[], &today, &wave, at(16, 0)).ceilings, [3], "same reset: one ceiling, at its first hit");
        let two = [(at(15, 0), at(12, 20)), (at(20, 0), at(17, 1))];
        assert_eq!(win(&[], &today, &two, at(21, 0)).ceilings, [1, 7], "lowest first");
    }

    #[test]
    fn a_day_file_from_before_fine_is_trusted_only_from_its_first_bucket() {
        let mut today = day(0, &fine(&[(hm(11, 0), 5), (hm(12, 30), 1), (hm(13, 30), 2), (hm(16, 0), 8)]));
        today.trust_from = Some(at(12, 0));
        let limits = [(at(15, 0), at(14, 0)), (at(18, 0), at(17, 0))];
        let w = window_of(&[today.clone()], &limits, at(19, 0));
        assert_eq!(w.ceilings, [10], "10:00–14:00 began before the buckets were complete: dropped; 13:00–17:00 kept");
        let w = window_of(&[today], &[], at(13, 0));
        assert_eq!((w.start_ms, w.tokens), (None, 6), "a window begun before 12:00: its count, no start");
        // The Tithe side: an old day file's first token marks the day, a new day needs no mark.
        let mut old = Tithe { fine: vec![], ..Tithe::new("2026-10-17") };
        old.add_tokens("Terra", "m", &Tokens { input: 1, ..Default::default() }, 5_000, true);
        old.add_tokens("Terra", "m", &Tokens { input: 1, ..Default::default() }, 9_000, true);
        assert_eq!((old.fine_since, old.fine.len()), (Some(5_000), FINE_BUCKETS));
        let mut new = Tithe::new("2026-10-17");
        new.add_tokens("Terra", "m", &Tokens { input: 1, ..Default::default() }, 5_000, true);
        assert_eq!(new.fine_since, None);
        assert!(serde_json::to_value(&new).unwrap().get("fineSince").is_none(), "nothing written for a complete day");
    }

    #[test]
    fn a_wave_reaching_before_the_kept_days_gives_no_ceiling() {
        let today = fine(&[(hm(0, 30), 7)]);
        let w = window_of(&[day(0, &today)], &[(at(2, 0), at(1, 0))], at(9, 0));
        assert_eq!(w.ceilings, Vec::<u64>::new(), "21:00 yesterday is not among the days given");
        // Through `window`: the 8th day back is never read, even with its file still on disk.
        let d = temp_dir("window-kept");
        let _ = fs::create_dir_all(&d);
        let now_ms = now();
        let kept = last_days(now_ms, KEEP_DAYS);
        let (oldest, gone) = (kept[kept.len() - 1].clone(), last_days(now_ms, KEEP_DAYS + 1).pop().unwrap());
        let midnight = day_start(&oldest).unwrap();
        for (name, minute) in [(&gone, hm(21, 30)), (&oldest, hm(0, 30))] {
            let mut t = Tithe::new(name);
            t.fine[(minute / 5) as usize] = 7;
            save_json(&d.join(format!("{name}.tithe.json")), &t).unwrap();
        }
        let e = Event { reset_ms: Some(midnight + 2 * H), hit_ms: Some(midnight + H), ..Event::for_session(midnight + H, "limit", &crate::registry::tests_session("a"), String::new()) };
        fs::write(d.join(format!("{oldest}.jsonl")), serde_json::to_string(&e).unwrap() + "\n").unwrap();
        assert_eq!(window(&d, &Tithe::new(&day_of(now_ms)), now_ms).ceilings, Vec::<u64>::new());
        let _ = fs::remove_dir_all(&d);
    }

    /// Europe/Paris around the 2026 changes, as `resolve` sees it: +1 h, then +2 h from 29 March 03:00 (02:00–02:59
    /// skipped), back to +1 h from 25 October 03:00 (02:00–02:59 twice; the first pass is +2 h).
    fn paris(n: NaiveDateTime) -> Option<i64> {
        let (spring, autumn) = (NaiveDate::from_ymd_opt(2026, 3, 29).unwrap(), NaiveDate::from_ymd_opt(2026, 10, 25).unwrap());
        let two = |d: NaiveDate| d.and_hms_opt(2, 0, 0).unwrap();
        let three = |d: NaiveDate| d.and_hms_opt(3, 0, 0).unwrap();
        let offset = if n < two(spring) || n >= three(autumn) {
            1
        } else if n < three(spring) {
            return None;
        } else {
            2
        };
        Some(n.and_utc().timestamp_millis() - offset * H)
    }

    #[test]
    fn buckets_take_their_real_time_across_the_dst_changes() {
        let utc = |s: &str| chrono::DateTime::parse_from_rfc3339(s).unwrap().timestamp_millis();
        let mut t = Tithe::new("2026-03-29");
        t.fine = fine(&[(hm(1, 55), 1), (hm(2, 30), 99), (hm(3, 0), 2)]);
        let d = day_fine(NaiveDate::from_ymd_opt(2026, 3, 29).unwrap(), &t, &paris).unwrap();
        assert_eq!((d.start, d.end - d.start), (utc("2026-03-28T23:00:00Z"), 23 * H), "a 23 h day");
        assert_eq!(d.buckets, [(utc("2026-03-29T00:55:00Z"), 1), (utc("2026-03-29T01:00:00Z"), 2)], "02:30 does not exist");
        let w = window_of(&[d], &[], utc("2026-03-29T01:10:00Z"));
        assert_eq!((w.start_ms, w.tokens), (Some(utc("2026-03-29T00:00:00Z")), 3), "01:55 and 03:00 are 5 min apart");
        let mut t = Tithe::new("2026-10-25");
        t.fine = fine(&[(hm(2, 30), 1), (hm(3, 0), 2), (hm(23, 55), 4)]);
        let d = day_fine(NaiveDate::from_ymd_opt(2026, 10, 25).unwrap(), &t, &paris).unwrap();
        assert_eq!((d.start, d.end - d.start), (utc("2026-10-24T22:00:00Z"), 25 * H), "a 25 h day");
        let times: Vec<i64> = d.buckets.iter().map(|b| b.0).collect();
        assert_eq!(times, [utc("2026-10-25T00:30:00Z"), utc("2026-10-25T02:00:00Z"), utc("2026-10-25T22:55:00Z")]);
        assert!(times.iter().all(|t| (d.start..d.end).contains(t)), "inside the day");
    }

    #[test]
    fn only_limits_with_a_reset_hour_and_a_hit_give_ceilings() {
        let e = |kind: &str, reset_ms, hit_ms| Event { reset_ms, hit_ms, ..Event::for_session(0, kind, &crate::registry::tests_session("a"), String::new()) };
        let date = None; // what `reset_after` gives "resets Oct 8, 2pm" (registry/tail.rs test)
        let events = [e("limit", Some(5), Some(2)), e("limit", date, Some(2)), e("limit", Some(5), None), e("commit", Some(5), Some(2))];
        assert_eq!(limit_points(&events), [(5, 2)], "a reset given as a date: no ceiling");
    }

    #[test]
    fn fine_buckets_count_new_anthropic_tokens_only() {
        let ts = now();
        let mut t = Tithe::new(&day_of(ts));
        t.add_tokens("Terra", "m", &Tokens { input: 1, output: 2, cache_read: 1000, cache_write: 4 }, ts, true);
        t.add_tokens("Terra", "gpt", &Tokens { input: 50, ..Default::default() }, ts, false);
        assert_eq!((t.fine[fine_of(ts)], t.fine.iter().sum::<u64>()), (7, 7), "cache reads and other providers out");
        assert_eq!(t.tokens.total(), 1057, "every total still counts both");
        // From the rows: a Claude Code line and an Anthropic OpenCode row count, another provider's row does not.
        let claude = serde_json::json!({"type":"assistant","timestamp":iso(5_000),"message":{"id":"m1","model":"claude-opus-5-5","usage":{"input_tokens":3}}});
        assert!(extract(&mut Cursor::default(), &claude.to_string(), i64::MIN, &SRC, 0).1[0].in_window);
        let row = |provider: &str, id: &str| {
            let mut d = oc_assistant(id, 1_000, Some(2_000), vec![], Some(oc_tokens(5, 1, 0, 0, 0)));
            d["model"]["providerID"] = provider.into();
            (1, "assistant".to_string(), d)
        };
        let usage = |r| oc_feed(&mut OcCursor::default(), &[r], 0).0 .1;
        assert!(usage(row("anthropic", "a"))[0].in_window);
        assert!(!usage(row("openai", "b"))[0].in_window);
        let mut no_provider = row("x", "c");
        no_provider.2["model"].as_object_mut().unwrap().remove("providerID");
        assert!(!usage(no_provider)[0].in_window, "an OpenCode row without providerID is not counted as Anthropic");
    }

    #[test]
    fn the_longest_turn_is_kept_per_department() {
        let t = now();
        let mut c = Chronicle::open(temp_dir("maxturn"), t, true);
        let s = |dept: &str| Session { dept: dept.into(), ..crate::registry::tests_session("s1") };
        let turns = |ms: &[u64]| (vec![], vec![], ms.iter().map(|&ms| Turn { ts: t, ms }).collect(), vec![]);
        c.absorb(&s("Terra"), turns(&[40_000, 90_000, 20_000]), &mut vec![]);
        c.absorb(&s("Geneseed"), turns(&[30_000]), &mut vec![]);
        let max = |d: &str| c.tithe.by_project[d].max_turn_ms;
        assert_eq!((max("Terra"), max("Geneseed"), c.tithe.by_project["Terra"].turns), (90_000, 30_000, 3));
        assert!(c.tithe.hourly.iter().all(|h| h.max_turn_ms == 0), "hourly shares keep none");
        let _ = fs::remove_dir_all(c.dir());
    }

    #[test]
    fn current_day_files_and_limit_lines_still_load() {
        let d = temp_dir("compat");
        let _ = fs::create_dir_all(&d);
        let text = include_str!("testdata/2026-11-08.tithe.json");
        let old: Value = serde_json::from_str(text).unwrap();
        assert!(old.get("fine").is_none(), "the fixture is the format before `fine`");
        fs::write(d.join("2026-11-08.tithe.json"), text).unwrap();
        let mut t = load_tithe(&d, "2026-11-08").expect("a current-format day file loads");
        assert!(t.fine.is_empty(), "no window share for an old day");
        assert!(old["byProject"].as_object().unwrap().values().all(|s| s.get("maxTurnMs").is_none()), "the fixture is the format before `max_turn_ms`");
        assert!(t.by_project.values().all(|s| s.max_turn_ms == 0), "an old day's longest turn reads 0");
        let again = serde_json::to_value(&t).unwrap();
        for (k, v) in old.as_object().unwrap() {
            assert_eq!(&again[k], v, "{k} kept as it was");
        }
        // Loaded as today, it takes new tokens on top of its totals.
        let before = t.tokens.total();
        let ts = day_start("2026-11-08").unwrap() + 13 * H;
        t.add_tokens("Terra", "m", &Tokens { input: 5, ..Default::default() }, ts, true);
        assert_eq!((t.tokens.total(), t.fine.len(), t.fine[fine_of(ts)], t.fine_since), (before + 5, FINE_BUCKETS, 5, Some(ts)));
        // An empty `fine` is accepted too.
        let mut empty = old.clone();
        empty["fine"] = serde_json::json!([]);
        fs::write(d.join("2026-11-07.tithe.json"), empty.to_string()).unwrap();
        assert_eq!(load_tithe(&d, "2026-11-07").map(|t| t.tokens.total()), Some(before));
        // Event lines: a limit without resetMs / hitMs parses, and lines write back byte for byte (no null keys).
        let lines = include_str!("testdata/2026-11-08.jsonl");
        fs::write(d.join("2026-11-08.jsonl"), lines).unwrap();
        let events = read_events(&d, "2026-11-08");
        assert_eq!(events.len(), 2);
        assert_eq!((events[1].kind.as_str(), events[1].reset_ms, events[1].hit_ms), ("limit", None, None));
        for (e, line) in events.iter().zip(lines.lines()) {
            assert_eq!(serde_json::to_string(e).unwrap(), line);
        }
        assert!(limit_points(&events).is_empty(), "a limit from before this release gives no ceiling");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn todays_tithe_answer_carries_the_window_and_the_day_file_does_not() {
        let d = temp_dir("window");
        let ts = now();
        let mut c = Chronicle::open(d.clone(), ts, true);
        c.add_usage("Terra", &Usage { ts, model: "m".into(), tokens: Tokens { input: 4, cache_read: 100, ..Default::default() }, in_window: true });
        let e = Event { reset_ms: Some(ts + H), hit_ms: Some(ts), ..Event::for_session(ts, "limit", &crate::registry::tests_session("a"), String::new()) };
        c.record(&e);
        let (dir, live) = c.snapshot();
        let v = tithe_answer(&dir, &live, &day_of(ts), ts);
        assert_eq!((v["window"]["tokens"].as_u64(), v["window"]["ceilings"][0].as_u64()), (Some(4), Some(4)));
        assert!(v["window"]["startMs"].is_i64());
        assert!(tithe_answer(&dir, &live, &day_of(ts - 2 * DAY), ts).get("window").is_none(), "a past day: no window");
        c.flush();
        let saved = fs::read_to_string(d.join(format!("{}.tithe.json", day_of(ts)))).unwrap();
        assert!(!saved.contains("window") && saved.contains("\"fine\""), "fine is saved, the window never");
        let _ = fs::remove_dir_all(&d);
    }

    // ---- Antigravity records (shapes read from the CLI 1.5.19's transcript.jsonl) ----

    fn ag(kind: &str, step: i64, ts: i64, extra: Value) -> String {
        let mut d = serde_json::json!({"step_index":step,"source":"MODEL","type":kind,"status":"DONE","created_at":iso(ts)});
        d.as_object_mut().unwrap().extend(extra.as_object().unwrap().clone());
        d.to_string()
    }
    fn ag_prompt(step: i64, ts: i64, text: &str) -> String {
        ag("USER_INPUT", step, ts, serde_json::json!({"content": format!("<USER_REQUEST>\n{text}\n</USER_REQUEST>\n<ADDITIONAL_METADATA>x</ADDITIONAL_METADATA>")}))
    }
    /// A model response: its tool calls as (name, argument key, value), arguments JSON-encoded once more as agy does.
    fn ag_planner(step: i64, ts: i64, model: &str, tokens: (u64, u64, u64), calls: &[(&str, &str, &str)]) -> String {
        let calls: Vec<Value> = calls.iter().map(|(n, k, v)| serde_json::json!({"name": n, "args": {*k: Value::from(*v).to_string()}})).collect();
        ag("PLANNER_RESPONSE", step, ts, serde_json::json!({"model":model,"input_tokens":tokens.0,"cache_read_tokens":tokens.1,"output_tokens":tokens.2,"tool_calls":calls}))
    }
    fn ag_result(step: i64, ts: i64, text: &str, exit: i64) -> String {
        ag("GENERIC", step, ts, serde_json::json!({"content": format!("Created At: x\nCommand exited with code {exit}.\n\nCommand output:\n{text}")}))
    }
    fn ag_feed(st: &mut AgCursor, lines: &[String]) -> Found {
        let mut out = Found::default();
        for l in lines {
            feed_antigravity(st, l, i64::MIN, &SRC, &mut out);
        }
        out
    }

    #[test]
    fn antigravity_tools_give_the_same_events_as_claude_ones() {
        let cases = [
            ("cargo test", "test result: FAILED. 4 passed; 1 failed;", 101),
            ("cargo test", "test result: ok. 5 passed; 0 failed;", 0),
            ("git commit -m \"agy: read sessions\"", "[agy 1a2b] agy: read sessions", 0),
            ("git push origin agy", "", 0),
            ("cargo build", "error[E0425]: cannot find value", 101),
        ];
        for (i, (cmd, text, exit)) in cases.iter().enumerate() {
            let id = format!("t{i}");
            let claude = run(&mut Cursor::default(), &[bash_use(&id, cmd, 5), result(&id, (*text).into(), Some(*exit != 0), 5)]);
            let lines = [ag_planner(1, 5, "gemini-4-neon-high", (1, 0, 1), &[("run_command", "CommandLine", cmd)]), ag_result(2, 5, text, *exit)];
            let (ev, _, _, _) = ag_feed(&mut AgCursor::default(), &lines);
            assert_eq!(kinds(&ev).iter().map(|(k, _)| *k).collect::<Vec<_>>(), kinds(&claude).iter().map(|(k, _)| *k).collect::<Vec<_>>(), "{cmd}");
            assert!(!ev.is_empty(), "{cmd}: the case must yield an event");
        }
    }

    #[test]
    fn antigravity_tokens_turns_and_files() {
        let mut st = AgCursor::default();
        let lines = [
            ag_prompt(0, 1_000, "fix the card"),
            ag_planner(1, 2_000, "gemini-4-carbon-high", (100, 50, 20), &[("edit_file", "Path", "C:\\git\\Terra\\src\\a.rs"), ("write_file", "Path", "notes.md"), ("read_file", "Path", "x")]),
            ag("GENERIC", 2, 2_500, serde_json::json!({"content":"edited"})),
            ag("GENERIC", 3, 2_600, serde_json::json!({"content":"written"})),
            ag("GENERIC", 4, 2_700, serde_json::json!({"content":"read"})),
            ag_planner(6, 61_000, "gemini-4-carbon-high", (1, 0, 1), &[]),
            ag("SYSTEM_MESSAGE", 7, 62_000, serde_json::json!({"content":"injected"})),
        ];
        let (ev, usage, turns, _) = ag_feed(&mut st, &lines);
        assert!(ev.is_empty(), "{:?}", kinds(&ev));
        assert_eq!(
            usage,
            [
                Usage { ts: 2_000, model: "gemini-4-carbon-high".into(), tokens: Tokens { input: 100, output: 20, cache_read: 50, cache_write: 0 }, in_window: false },
                Usage { ts: 61_000, model: "gemini-4-carbon-high".into(), tokens: Tokens { input: 1, output: 1, cache_read: 0, cache_write: 0 }, in_window: false },
            ]
        );
        assert_eq!(turns, [Turn { ts: 61_000, ms: 60_000 }], "first prompt to the final answer");
        assert_eq!((st.cur.turn.started_ms, st.cur.turn.tools), (Some(1_000), 3));
        assert_eq!(st.cur.turn.files, ["src/a.rs", "notes.md"]);
        assert!(st.open.is_none() && st.calls.is_empty());
    }

    #[test]
    fn antigravity_an_interrupted_turn_does_not_merge_into_the_next() {
        let mut st = AgCursor::default();
        let lines = [
            ag_prompt(0, 1_000, "build it"),
            ag_planner(1, 2_000, "m", (1, 0, 1), &[("edit_file", "Path", "old.rs")]), // Esc: no result, no answer
            ag_prompt(2, 14_400_000, "something else"),
            ag_planner(3, 14_405_000, "m", (1, 0, 1), &[("run_command", "CommandLine", "ls")]),
            ag_result(4, 14_406_000, "", 0),
            ag_planner(5, 14_410_000, "m", (1, 0, 1), &[]),
        ];
        let (_, _, turns, _) = ag_feed(&mut st, &lines);
        assert_eq!(turns, [Turn { ts: 14_410_000, ms: 10_000 }], "four idle hours are no working time");
        assert_eq!((st.cur.turn.started_ms, st.cur.turn.tools, st.cur.turn.files.len()), (Some(14_400_000), 1, 0), "the card's turn is the new one");
    }

    #[test]
    fn antigravity_results_lose_their_time_header() {
        let call = ag_planner(1, 5, "m", (1, 0, 1), &[("run_command", "CommandLine", "make")]);
        let failed = ag(
            "GENERIC",
            2,
            6,
            serde_json::json!({"content":"Created At: 2026-11-28T19:57:17+01:00\nCompleted At: 2026-11-28T19:57:18+01:00\nCreated At: 2026-11-28T19:57:17+01:00\nCompleted At: 2026-11-28T19:57:18+01:00\nCommand exited with code 2.\n\nCommand output:\nmake: *** No rule to make target"}),
        );
        let (ev, _, _, _) = ag_feed(&mut AgCursor::default(), &[call, failed]);
        assert_eq!(kinds(&ev).len(), 1);
        assert!(!ev[0].detail.contains("Created At") && ev[0].detail.contains("exited with code 2"), "{}", ev[0].detail);
    }

    #[test]
    fn antigravity_tokens_never_count_in_the_usage_window() {
        let (_, usage, _, _) = ag_feed(&mut AgCursor::default(), &[ag_planner(1, 5, "claude-opus-5-5-high", (10, 0, 5), &[])]);
        assert_eq!(usage.len(), 1);
        assert!(!usage[0].in_window, "a Claude model run through Antigravity is billed by Google");
    }

    #[test]
    fn antigravity_refusals_pair_and_are_not_tool_errors() {
        let two = [("run_command", "CommandLine", "curl x"), ("edit_file", "Path", "a.rs")];
        let denied = ag("GENERIC", 2, 6, serde_json::json!({"status":"ERROR","error":"permission check failed for unsandboxed \"curl x\": user denied permission to run command:\ncurl x"}));
        let failed = ag("GENERIC", 3, 7, serde_json::json!({"status":"ERROR","error":"File not found: a.rs"}));
        let (ev, _, _, _) = ag_feed(&mut AgCursor::default(), &[ag_planner(1, 5, "m", (1, 0, 1), &two), denied, failed]);
        assert_eq!(kinds(&ev), [("tool-error", "Edit · File not found: a.rs")], "the refusal is no error, and the next result is the next call's");
        // garbage and records of no interest never panic and leave nothing
        let mut st = AgCursor::default();
        let junk = [
            "not json".to_string(),
            "[1]".into(),
            "{}".into(),
            ag("GENERIC", 1, 5, serde_json::json!({"content":"orphan result"})),
            serde_json::json!({"type":"PLANNER_RESPONSE","created_at":"never"}).to_string(),
        ];
        let (ev, usage, turns, _) = ag_feed(&mut st, &junk);
        assert!(ev.is_empty() && usage.is_empty() && turns.is_empty());
    }

    #[test]
    fn chronicle_reads_an_antigravity_transcript_once() {
        let root = temp_dir("antigravity");
        let t = now();
        let mut c = Chronicle::open(root.join("chron"), t, true);
        let s = Session { source: Agent::Antigravity, ..crate::registry::tests_session("conv-a") };
        let file = root.join("transcript.jsonl");
        let commit = |step: i64, msg: &str| {
            [ag_planner(step, t, "gemini-4-neon-high", (1, 3, 2), &[("run_command", "CommandLine", &format!("git commit -m {msg}"))]), ag_result(step + 1, t, "", 0)].join("\n") + "\n"
        };
        fs::write(&file, commit(1, "first")).unwrap();
        let files = |file: &Path| vec![("conv-a".to_string(), crate::registry::stat(file).unwrap())];
        let ev = c.read_antigravity(std::slice::from_ref(&s), &files(&file), t);
        assert_eq!(kinds(&ev), [("commit", "first")]);
        assert_eq!(ev[0].session_id, "conv-a");
        assert_eq!(tithe_of(&c.dir, &c.tithe, &day_of(t)).by_project["Terra"].tokens, 6);
        assert!(c.read_antigravity(std::slice::from_ref(&s), &files(&file), t).is_empty(), "nothing new");
        fs::write(&file, commit(1, "first") + &commit(3, "second")).unwrap();
        assert_eq!(kinds(&c.read_antigravity(std::slice::from_ref(&s), &files(&file), t)), [("commit", "second")], "only what was appended");
        assert!(c.read_antigravity(&[], &files(&file), t).is_empty(), "not in the hall: not read");
        let claude = crate::registry::tests_session("conv-a");
        assert!(c.read_antigravity(std::slice::from_ref(&claude), &files(&file), t).is_empty(), "another agent's session of that id: not read");
        assert_eq!(tithe_of(&c.dir, &c.tithe, &day_of(t)).by_project["Terra"].tokens, 12);
        assert!(c.antigravity_turns().any(|(id, turn)| id == "conv-a" && turn.tools == 2));
        assert!(c.read_antigravity(std::slice::from_ref(&s), &[], t).is_empty());
        assert_eq!(c.antigravity_turns().count(), 0, "gone from the hall: its cursor is dropped");
    }
}
