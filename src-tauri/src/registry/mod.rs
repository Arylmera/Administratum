//! The roster's data: what Claude Code's session files and transcripts say, read without side effects.
use serde::Serialize;

mod files;
mod helpers;
mod prompt;
mod risk;
mod sessions;
mod tail;
#[cfg(test)]
mod testutil;
mod tracker;

#[cfg(test)]
pub(crate) use files::slug; // only chronicle/mod.rs's tests reach it from outside
pub use files::{direct_transcript, file_tail, find_transcript, fork_parent, list_subagents, stat, FileStat};
pub(crate) use helpers::helper_meta;
pub use helpers::{active_helpers, read_helper, Completions};
pub use prompt::{claude_desktop_link, parse_agy_prompt, parse_permission_prompt, valid_claude_web_url, valid_opencode_id, valid_orca_chat, valid_orca_handle, Prompt};
pub use risk::{risk_of, risk_of_commands};
pub use sessions::{adopt, dept_of, keep_context, merge, scan, temp_dept, track_compaction};
pub(crate) use tail::{clip, clip_to, iso_utc_ms};
pub use tail::{read_tail, Tail};
pub use tracker::{Tracker, STALE_MS};

/// The kind a helper reports when its meta names none.
pub const DEFAULT_HELPER_KIND: &str = "agent";

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    pub id: String,
    pub pid: u32,
    pub name: String,
    pub dept: String,
    /// Its cwd is under the temp folder: it sits in the break-out room and `dept` is the temp folder's name (temp_dept).
    pub temp: bool,
    pub cwd: String,
    pub status: String,
    pub waiting_for: Option<String>,
    pub since_ms: i64,
    /// Texts read from transcripts (task, title, asks, question) leave the backend with secrets masked (mask.rs).
    #[serde(serialize_with = "crate::mask::ser")]
    pub task: String,
    /// Claude Code's generated session title (newest `ai-title` in the tail).
    #[serde(serialize_with = "crate::mask::ser_opt")]
    pub title: Option<String>,
    /// While waiting: the pending tool call the petition is about (see `pending_ask`).
    #[serde(serialize_with = "crate::mask::ser_opt")]
    pub asks: Option<String>,
    pub helpers: Vec<Helper>,
    pub context: Option<Context>,
    /// The Orca terminal it runs in (`term_…`).
    pub orca: Option<String>,
    /// The Orca chat it runs in, opened when it has no terminal (orcachat.rs); filled by the poll loop.
    pub orca_chat: Option<String>,
    /// How many items of its Orca bot need the user (botitems.rs), filled by the poll loop. A number only: the roster
    /// goes to the network view.
    pub bot_items: usize,
    pub web: Option<String>,
    /// It has a `web` link and the Claude desktop app runs on this PC: its card opens the session in the app
    /// (`claude://code/<id>`) instead of the browser. Filled by the poll loop (poller.rs `desktop_running`).
    pub app: bool,
    pub background: bool,
    /// Ms timestamp of the newest context compaction seen (see `compacted_at`, `track_compaction`).
    pub compacted_at: Option<i64>,
    /// The closing question of a finished turn (`ends_with_question`), only while idle in the foreground.
    #[serde(serialize_with = "crate::mask::ser_opt")]
    pub question: Option<String>,
    /// The git branch of `cwd` (git.rs, refreshed by the poller every few seconds); None outside a repo.
    pub branch: Option<String>,
    /// Stopped on a subscription usage limit (newest assistant line `"error":"rate_limit"`, no prompt since).
    pub limit: Option<Limit>,
    /// The current or last turn (chronicle/mod.rs), filled by the poll loop.
    pub turn: Option<TurnSummary>,
    /// The agent it runs in: Claude Code (this module) or OpenCode 2.x (`opencode/`).
    pub source: Agent,
    /// An OpenCode session's pending permission request (`per_…`), the one its card answers.
    pub opencode_request: Option<String>,
    /// The OpenCode session that asked it: a helper's own id when a helper asked (the reply goes there). Backend only.
    #[serde(skip)]
    pub opencode_asker: Option<String>,
    /// The live session that forked it through Claude Code desktop (`fork_parent`), filled by the poll loop.
    pub parent: Option<String>,
    /// Tokens it spent today, its subagents included (the Chronicon's `Tithe::by_session`), filled by the poll loop.
    pub tokens_today: Option<u64>,
    /// Busy but making no progress (monitor.rs `stuck_of`), filled by the poll loop.
    pub stuck: Option<Stuck>,
    /// The custom room (Settings > Rooms) its cwd falls in: the first matching rule's id (rooms.rs `assign`), never
    /// for a temp session; filled by the poll loop.
    pub room: Option<String>,
    /// Another live session edited one of the files it edited in the last 20 min (chronicle conflict.rs), filled by
    /// the poll loop: the file's name only, never its path.
    pub same_file: Option<SameFile>,
    /// Its prompt cache clock (`tail::cache_of`). None: nothing cached.
    pub cache: Option<Cache>,
    /// While waiting: why its pending command is risky (`risk.rs`), read once here from the calls' raw input; every
    /// surface reads this field.
    pub risk: Option<String>,
    /// The CI verdict of its latest live push (ci.rs), filled by the poll loop; None until it pushed or when CI is off.
    pub ci: Option<CiState>,
    /// How Orca says its last turn ended (`success`, `failure`, `cancellation`, …), from the Orca plugin while it
    /// reports the agent `done` (orcabridge `merge`); None otherwise. Status stays the files' alone.
    pub orca_outcome: Option<String>,
}

impl Session {
    /// Waits on the user: a petition (`status` waiting) or, while Settings shows them (`questions`), a closing question.
    /// The one rule the tray's count and the Orca panel's petitions share (ui/actors.js isPetitioner: the hall's).
    pub fn waits_on_person(&self, questions: bool) -> bool {
        self.status == "waiting" || (questions && self.question.is_some())
    }
}

/// The CI of a pushed commit: what the card line and the folder's lamp show (ci.rs).
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CiState {
    /// `owner/repo`.
    pub repo: String,
    pub branch: String,
    /// The first 7 characters of the commit.
    pub sha7: String,
    pub state: CiStatus,
    /// Checks finished and checks seen, for `running`.
    pub done: u32,
    pub total: u32,
    /// The name of the first failed check, for `fail`.
    pub failed: Option<String>,
}

/// `running` (amber), `pass` (green), `fail` (red); `timeout` (30 min without a verdict), `error` (3 failed calls in a
/// row) and `none` (no CI found) leave the lamp unlit.
#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum CiStatus {
    Running,
    Pass,
    Fail,
    Timeout,
    Error,
    None,
}

/// A prompt cache: cold at `until_ms`, its newest assistant usage line + `ttl_ms` (1 h when that usage wrote
/// `ephemeral_1h` cache, else 5 min).
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Cache {
    pub until_ms: i64,
    pub ttl_ms: i64,
}

/// A file two live sessions both edited lately: its name, and the other session's name.
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SameFile {
    pub file: String,
    pub other: String,
}

/// Why a busy session looks stuck: `"silent"` (no transcript write since `since_ms`) or `"loop"` (`count` identical
/// calls of `tool` in a row, in the turn started at `since_ms`).
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Stuck {
    pub kind: String,
    pub since_ms: i64,
    pub tool: Option<String>,
    pub count: u32,
}

/// The agent a session runs in, serialized `"claude"` / `"opencode"` / `"antigravity"`.
#[derive(Serialize, Clone, Copy, Debug, PartialEq, Default)]
#[serde(rename_all = "lowercase")]
pub enum Agent {
    #[default]
    Claude,
    OpenCode,
    Antigravity,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Helper {
    pub id: String,
    pub kind: String,
    #[serde(serialize_with = "crate::mask::ser")]
    pub task: String,
    pub model: Option<String>,
    pub context: Option<Context>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Context {
    pub tokens: u64,
    pub model: String,
}

/// A usage limit the session is stopped on (`limit_of`): until `reset_ms` when the message names an hour.
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Limit {
    pub reset_ms: Option<i64>,
    /// When the limit message was written (its transcript line's timestamp).
    pub hit_ms: Option<i64>,
    #[serde(serialize_with = "crate::mask::ser")]
    pub text: String,
}

/// A session's current (or last) turn, folded from its main transcript by the chronicle (`track_turn`): when its
/// prompt came, the newest assistant line, how many tool calls, the files Edit / Write / MultiEdit / NotebookEdit
/// changed (relative to the cwd when inside it; at most MAX_TURN_FILES, the rest counted in `more_files`).
#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct TurnSummary {
    pub started_ms: Option<i64>,
    pub last_ms: Option<i64>,
    pub tools: u32,
    pub files: Vec<String>,
    pub more_files: u32,
    /// A tool result of this turn said a port is already in use: its number, or "?" (chronicle conflict.rs).
    pub port_in_use: Option<String>,
    /// The run of identical failing tool calls ending the turn so far (monitor.rs: a loop). Backend only.
    #[serde(skip)]
    pub repeat: Option<Repeat>,
    /// Tool calls still waiting for their result, by tool_use id: (tool, call key, message id). Backend only.
    #[serde(skip)]
    pub calls: std::collections::HashMap<String, (String, String, String)>,
}

/// Identical tool calls in a row that each got the same error: the tool, its call and error (name + input JSON + the
/// error text with its volatile parts masked, `mask::volatile`), how many, and the message of the last one (parallel
/// identical calls in one message count once).
#[derive(Clone, Debug, PartialEq, Default)]
pub struct Repeat {
    pub tool: String,
    pub key: String,
    pub count: u32,
    pub msg: String,
}

impl TurnSummary {
    /// Whether a prompt or tool call has been read for this turn.
    pub fn started(&self) -> bool {
        self.started_ms.is_some() || self.tools > 0
    }
}

/// A plain idle session for other modules' tests.
#[cfg(test)]
pub fn tests_session(id: &str) -> Session {
    Session { id: id.into(), pid: 1, name: id.into(), dept: "Terra".into(), cwd: r"C:\git\Terra".into(), status: "idle".into(), task: "—".into(), ..Default::default() }
}

#[cfg(test)]
mod tests {
    use super::testutil::*;
    use super::*;

    #[test]
    fn session_serializes_context_as_camel_case() {
        let s = Session { context: Some(Context { tokens: 42, model: "claude-opus-5-5".into() }), ..session("a", 1, "idle", 0) };
        let json = serde_json::to_value(&s).unwrap();
        assert_eq!(json["context"]["tokens"], 42);
        assert_eq!(json["context"]["model"], "claude-opus-5-5");
    }

    #[test]
    fn session_serializes_its_source_claude_by_default() {
        let json = serde_json::to_value(tests_session("a")).unwrap();
        assert_eq!((&json["source"], &json["opencodeRequest"]), (&serde_json::json!("claude"), &serde_json::Value::Null));
        let oc = Session { source: Agent::OpenCode, opencode_request: Some("per_1".into()), ..tests_session("b") };
        let json = serde_json::to_value(oc).unwrap();
        assert_eq!((&json["source"], &json["opencodeRequest"]), (&serde_json::json!("opencode"), &serde_json::json!("per_1")));
        let agy = Session { source: Agent::Antigravity, ..tests_session("c") };
        let json = serde_json::to_value(agy).unwrap();
        assert_eq!((&json["source"], &json["opencodeRequest"]), (&serde_json::json!("antigravity"), &serde_json::Value::Null));
    }

    #[test]
    fn the_opencode_asker_is_never_serialized() {
        let oc = Session { source: Agent::OpenCode, opencode_request: Some("per_1".into()), opencode_asker: Some("ses_asker9".into()), ..tests_session("b") };
        let json = serde_json::to_string(&oc).unwrap();
        assert!(json.contains("per_1") && !json.contains("ses_asker9") && !json.to_lowercase().contains("asker"), "{json}");
    }

    #[test]
    fn session_serializes_its_ci_state_as_camel_case() {
        assert_eq!(serde_json::to_value(tests_session("a")).unwrap()["ci"], serde_json::Value::Null);
        let ci = CiState { repo: "o/r".into(), branch: "main".into(), sha7: "1a2b3c4".into(), state: CiStatus::Running, done: 3, total: 5, failed: None };
        let json = serde_json::to_value(Session { ci: Some(ci), ..tests_session("a") }).unwrap();
        assert_eq!(json["ci"], serde_json::json!({"repo": "o/r", "branch": "main", "sha7": "1a2b3c4", "state": "running", "done": 3, "total": 5, "failed": null}));
        let fail = CiState { repo: "o/r".into(), branch: "b".into(), sha7: "abcdef0".into(), state: CiStatus::Fail, done: 1, total: 2, failed: Some("build".into()) };
        let json = serde_json::to_value(fail).unwrap();
        assert_eq!((&json["state"], &json["failed"]), (&serde_json::json!("fail"), &serde_json::json!("build")));
    }

    #[test]
    fn session_serializes_compacted_at_as_camel_case() {
        let json = serde_json::to_value(with_ctx("a", 1, Some(5))).unwrap();
        assert_eq!(json["compactedAt"], 5);
    }
}
