//! Antigravity CLI (`agy`) conversations, a third source beside the Claude registry and OpenCode: the presence
//! locks say which conversations a live `agy` holds open (`presence`), the JSONL transcript what each one does
//! (`transcript`), and the newest step of its database whether it waits on a permission (`steps`). Nothing of
//! Antigravity's is ever written, created or locked, and nothing here can answer a prompt.
pub mod presence;
pub mod steps;
pub mod transcript;

use crate::registry::{self, Agent, FileStat, Session};
use presence::Open;
use std::{
    collections::HashMap,
    path::PathBuf,
    time::{Duration, Instant},
};
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};
use transcript::Read;

/// How much of a transcript's end is read for the roster: the last steps decide the status, and the newest prompt
/// and model response are nearly always within it (else the ones read before are kept).
const TAIL_BYTES: u64 = 512 << 10;

/// How often the agy processes are listed (a scan of every process name, a cwd read once per pid).
const PROCS_EVERY: Duration = Duration::from_secs(5);

/// What is kept of a shown conversation between ticks: its transcript as last read, and its generated title.
#[derive(Clone, Debug, Default)]
struct Memo {
    /// The transcript's (len, mtime) when `read` was made; None: no transcript yet.
    stamp: Option<(u64, i64)>,
    read: Read,
    title: Option<String>,
}

/// The hall's Antigravity sessions: one per open conversation, `waiting` (on a permission, since `waiting[id]`) when
/// it is in that map, else what its transcript says. The name is the generated title, the short id until one exists.
fn build(open: &[Open], memos: &HashMap<String, Memo>, waiting: &HashMap<String, i64>) -> Vec<Session> {
    let temp_root = std::env::temp_dir().to_string_lossy().into_owned();
    let mut out: Vec<Session> = open
        .iter()
        .map(|o| {
            let memo = memos.get(&o.id).cloned().unwrap_or_else(|| Memo { read: transcript::read(""), ..Default::default() });
            let since = waiting.get(&o.id).copied();
            let temp = registry::temp_dept(&o.cwd, &temp_root);
            Session {
                id: o.id.clone(),
                pid: o.pid,
                name: memo.title.clone().unwrap_or_else(|| o.id.chars().take(8).collect()),
                temp: temp.is_some(),
                dept: temp.unwrap_or_else(|| registry::dept_of(&o.cwd)),
                cwd: o.cwd.clone(),
                status: if since.is_some() { "waiting" } else { memo.read.status }.into(),
                waiting_for: since.map(|_| "permission".into()),
                since_ms: since.unwrap_or(memo.read.since_ms),
                task: memo.read.task.clone(),
                title: memo.title,
                asks: since.and(memo.read.pending.clone()),
                context: memo.read.context.clone(),
                source: Agent::Antigravity,
                ..Default::default()
            }
        })
        .collect();
    out.sort_by(|a, b| a.name.cmp(&b.name).then_with(|| a.id.cmp(&b.id)));
    out
}

/// The title in `annotations/<id>.pbtxt`: the text between the quotes of its `title:"…"` line.
fn title_of(text: &str) -> Option<String> {
    let rest = text.lines().find_map(|l| l.trim().strip_prefix("title:"))?.trim();
    let inner = rest.strip_prefix('"')?.strip_suffix('"')?;
    let title = inner.replace("\\\"", "\"").replace("\\\\", "\\");
    (!title.trim().is_empty()).then(|| registry::clip(title.trim()))
}

/// The running agy processes as (pid, cwd): every process name is refreshed, a cwd is read once per pid.
fn scan_agy(sys: &mut System) -> Vec<(u32, String)> {
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing().with_cwd(UpdateKind::OnlyIfNotSet));
    let agy = sys.processes().values().filter(|p| presence::is_agy(&p.name().to_string_lossy()));
    agy.filter_map(|p| Some((p.pid().as_u32(), p.cwd()?.to_string_lossy().into_owned()))).collect()
}

/// The Antigravity side of each tick. Without `presence/` (no Antigravity CLI) or without a running agy nothing
/// else is read. The processes are listed at most every PROCS_EVERY; a transcript is re-read only when its
/// (len, mtime) changed, its tail only; a conversation's database is asked only while its transcript ends on a
/// tool call still waiting for its result.
pub struct Source {
    /// `~/.gemini/antigravity-cli`.
    root: PathBuf,
    /// `/proc/locks`.
    locks: PathBuf,
    memos: HashMap<String, Memo>,
    /// Conversation id -> when it was first seen waiting on its permission: the petition's episode (`since_ms`).
    waiting: HashMap<String, i64>,
    /// The shown conversations' transcripts (`files`).
    shown: Vec<(String, FileStat)>,
    procs: Option<(Instant, Vec<(u32, String)>)>,
    sys: System,
    /// Lists the agy processes: `scan_agy`, a fixed list in tests.
    lister: fn(&mut System) -> Vec<(u32, String)>,
}

impl Source {
    pub fn new() -> Self {
        Source::at(std::env::home_dir().unwrap_or_default().join(".gemini").join("antigravity-cli"), PathBuf::from("/proc/locks"))
    }

    fn at(root: PathBuf, locks: PathBuf) -> Self {
        Source { root, locks, memos: HashMap::new(), waiting: HashMap::new(), shown: vec![], procs: None, sys: System::new(), lister: scan_agy }
    }

    fn agy(&mut self) -> &[(u32, String)] {
        if self.procs.as_ref().is_none_or(|(at, _)| at.elapsed() >= PROCS_EVERY) {
            self.procs = Some((Instant::now(), (self.lister)(&mut self.sys)));
        }
        &self.procs.as_ref().expect("just listed").1
    }

    fn clear(&mut self) -> Vec<Session> {
        self.memos.clear();
        self.waiting.clear();
        self.shown.clear();
        vec![]
    }

    pub fn roster(&mut self, now_ms: i64) -> Vec<Session> {
        let dir = self.root.join("presence");
        if !dir.is_dir() {
            self.procs = None;
            return self.clear();
        }
        let procs = self.agy().to_vec();
        if procs.is_empty() {
            return self.clear();
        }
        let locks = std::fs::read_to_string(&self.locks).ok();
        let last = std::fs::read_to_string(self.root.join("cache").join("last_conversations.json")).unwrap_or_default();
        let open = presence::open(&presence::list(&dir), locks.as_deref(), &procs, &last);
        self.memos.retain(|id, _| open.iter().any(|o| o.id == *id));
        self.waiting.retain(|id, _| open.iter().any(|o| o.id == *id));
        self.shown.clear();
        for o in &open {
            let file = self.root.join("brain").join(&o.id).join(".system_generated").join("logs").join("transcript.jsonl");
            let stat = registry::stat(&file);
            let stamp = stat.as_ref().map(|f| (f.len, f.mtime_ms));
            let memo = self.memos.entry(o.id.clone()).or_insert_with(|| Memo { read: transcript::read(""), ..Default::default() });
            if memo.stamp != stamp || (stamp.is_some() && memo.title.is_none()) {
                let mut read = transcript::read(&registry::file_tail(&file, TAIL_BYTES).unwrap_or_default());
                // A long turn can push the prompt or the last model response out of the tail: keep the ones read before.
                if read.task == "—" {
                    read.task = std::mem::take(&mut memo.read.task);
                }
                read.context = read.context.or(memo.read.context.take());
                let title = std::fs::read_to_string(self.root.join("annotations").join(format!("{}.pbtxt", o.id))).ok().and_then(|t| title_of(&t));
                *memo = Memo { stamp, read, title: title.or(memo.title.take()) };
            }
            let asks = memo.read.pending.is_some() && steps::waiting(&self.root.join("conversations").join(format!("{}.db", o.id)));
            if asks {
                self.waiting.entry(o.id.clone()).or_insert(now_ms);
            } else {
                self.waiting.remove(&o.id);
            }
            self.shown.extend(stat.map(|f| (o.id.clone(), f)));
        }
        build(&open, &self.memos, &self.waiting)
    }

    /// The shown conversations' transcripts, for the Chronicon and the stuck check: (session id, its file).
    pub fn files(&self) -> &[(String, FileStat)] {
        &self.shown
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::registry::Context;
    use serde_json::json;
    use std::path::Path;

    const A: &str = "10944192-aad7-4bc0-a136-e5cec942218d";

    fn open_a(cwd: &str) -> Vec<Open> {
        vec![Open { id: A.into(), pid: 42, cwd: cwd.into() }]
    }
    fn busy_memo(title: Option<&str>) -> HashMap<String, Memo> {
        let read = Read {
            status: "busy",
            since_ms: 1000,
            task: "list the files".into(),
            context: Some(Context { tokens: 12284, model: "gemini-4-neon-high".into() }),
            pending: Some("command: ls -la".into()),
        };
        HashMap::from([(A.to_string(), Memo { stamp: Some((1, 1)), read, title: title.map(str::to_string) })])
    }

    #[test]
    fn build_makes_a_scribe_per_open_conversation() {
        let s = &build(&open_a("/home/x/git/Terra"), &busy_memo(Some("Fix the gate")), &HashMap::new())[0];
        assert_eq!((s.id.as_str(), s.name.as_str(), s.title.as_deref(), s.pid, s.cwd.as_str(), s.dept.as_str()), (A, "Fix the gate", Some("Fix the gate"), 42, "/home/x/git/Terra", "Terra"));
        assert_eq!((s.status.as_str(), s.since_ms, s.task.as_str(), &s.waiting_for, &s.asks), ("busy", 1000, "list the files", &None, &None));
        assert_eq!(s.context, Some(Context { tokens: 12284, model: "gemini-4-neon-high".into() }));
        assert_eq!((s.source, &s.orca, &s.web, &s.opencode_request, s.helpers.len(), s.temp), (Agent::Antigravity, &None, &None, &None, 0, false));
    }

    #[test]
    fn a_pending_call_on_a_waiting_step_is_a_petition() {
        let s = &build(&open_a("/w/Terra"), &busy_memo(None), &HashMap::from([(A.to_string(), 5000)]))[0];
        assert_eq!((s.status.as_str(), s.waiting_for.as_deref(), s.asks.as_deref(), s.since_ms), ("waiting", Some("permission"), Some("command: ls -la"), 5000));
    }

    #[test]
    fn without_a_title_or_a_transcript_the_scribe_still_stands() {
        let s = &build(&open_a("/w/Terra"), &busy_memo(None), &HashMap::new())[0];
        assert_eq!(s.name, "10944192");
        let s = &build(&open_a("/w/Terra"), &HashMap::new(), &HashMap::new())[0];
        assert_eq!((s.name.as_str(), s.status.as_str(), s.task.as_str()), ("10944192", "idle", "—"), "just opened: no transcript yet");
    }

    #[test]
    fn the_roster_serializes_its_source() {
        let json = serde_json::to_value(build(&open_a("/w/Terra"), &busy_memo(None), &HashMap::new())).unwrap();
        assert_eq!((&json[0]["source"], &json[0]["opencodeRequest"]), (&json!("antigravity"), &serde_json::Value::Null));
    }

    #[test]
    fn titles_come_from_the_annotation() {
        assert_eq!(title_of("title:\"General Greeting\"").as_deref(), Some("General Greeting"));
        assert_eq!(title_of("x: 1\n  title: \"A \\\"quoted\\\" one\"\n").as_deref(), Some("A \"quoted\" one"));
        assert_eq!((title_of(""), title_of("title:\"\""), title_of("title: unquoted")), (None, None, None));
    }

    // ---- the source over a data dir laid out like Antigravity's ----

    fn data_dir(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("adm-agy-source-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        for sub in ["presence", "cache", "annotations", "conversations"] {
            std::fs::create_dir_all(d.join(sub)).unwrap();
        }
        std::fs::create_dir_all(d.join("brain").join(A).join(".system_generated").join("logs")).unwrap();
        d
    }
    fn transcript(d: &Path) -> PathBuf {
        d.join("brain").join(A).join(".system_generated").join("logs").join("transcript.jsonl")
    }
    fn write_lines(p: &Path, recs: &[serde_json::Value]) {
        std::fs::write(p, recs.iter().map(|r| r.to_string() + "\n").collect::<String>()).unwrap();
    }
    fn prompt() -> serde_json::Value {
        json!({"step_index":0,"type":"USER_INPUT","status":"DONE","created_at":"2026-11-28T18:48:34Z","content":"<USER_REQUEST>\nlist the files\n</USER_REQUEST>"})
    }
    fn call() -> serde_json::Value {
        json!({"step_index":1,"type":"PLANNER_RESPONSE","status":"DONE","created_at":"2026-11-28T18:48:36Z","model":"gemini-4-neon-high","input_tokens":10,"cache_read_tokens":5,"output_tokens":1,
            "tool_calls":[{"name":"run_command","args":{"CommandLine":"\"ls -la\""}}]})
    }
    /// A source whose lock table names the test's own lock file as held by pid 42.
    fn source(d: &Path, lister: fn(&mut System) -> Vec<(u32, String)>) -> Source {
        let lock = d.join("presence").join(format!("{A}.lock"));
        std::fs::write(&lock, "").unwrap();
        let ino = presence::list(&d.join("presence"))[0].1;
        std::fs::write(d.join("locks"), format!("1: FLOCK  ADVISORY  WRITE 42 00:1e:{ino} 0 EOF\n")).unwrap();
        std::fs::write(d.join("cache").join("last_conversations.json"), json!({"/w/Terra": A}).to_string()).unwrap();
        let mut s = Source::at(d.to_path_buf(), d.join("locks"));
        s.lister = lister;
        s
    }
    fn one_agy(_: &mut System) -> Vec<(u32, String)> {
        vec![(42, "/w/Terra".into())]
    }
    fn no_agy(_: &mut System) -> Vec<(u32, String)> {
        vec![]
    }
    fn never(_: &mut System) -> Vec<(u32, String)> {
        panic!("the processes are not listed without Antigravity's data dir")
    }

    #[cfg(unix)]
    #[test]
    fn a_conversation_is_followed_from_its_files() {
        let d = data_dir("follow");
        let mut src = source(&d, one_agy);
        let r = src.roster(100);
        assert_eq!((r.len(), r[0].status.as_str(), r[0].name.as_str()), (1, "idle", "10944192"), "open, nothing asked yet");
        assert!(src.files().is_empty(), "no transcript: nothing for the Chronicon");

        write_lines(&transcript(&d), &[prompt(), call()]);
        std::fs::write(d.join("annotations").join(format!("{A}.pbtxt")), "title:\"List Files\"").unwrap();
        let r = src.roster(200);
        assert_eq!((r[0].status.as_str(), r[0].name.as_str(), r[0].task.as_str(), r[0].cwd.as_str(), r[0].pid), ("busy", "List Files", "list the files", "/w/Terra", 42));
        assert_eq!(r[0].context.as_ref().map(|c| c.tokens), Some(15));
        assert_eq!(src.files().iter().map(|(id, f)| (id.as_str(), f.path.clone())).collect::<Vec<_>>(), [(A, transcript(&d))]);

        // the permission prompt: the newest step waits, in a database agy has open
        let db = d.join("conversations").join(format!("{A}.db"));
        let w = rusqlite::Connection::open(&db).unwrap();
        w.pragma_update(None, "journal_mode", "WAL").unwrap();
        w.execute_batch(include_str!("testdata/steps.sql")).unwrap();
        w.execute("INSERT INTO steps (idx, step_type, status) VALUES (2, 132, 9)", []).unwrap();
        let r = src.roster(300);
        assert_eq!((r[0].status.as_str(), r[0].asks.as_deref(), r[0].since_ms), ("waiting", Some("command: ls -la"), 300));
        assert_eq!(src.roster(400)[0].since_ms, 300, "one episode");
        w.execute("UPDATE steps SET status = 3 WHERE idx = 2", []).unwrap();
        let r = src.roster(500);
        assert_eq!((r[0].status.as_str(), &r[0].asks), ("busy", &None), "allowed: back to work");
        drop(w);
        let _ = std::fs::remove_dir_all(&d);
    }

    #[cfg(unix)]
    #[test]
    fn a_quit_agy_takes_its_scribe_away() {
        let d = data_dir("quit");
        let mut src = source(&d, one_agy);
        write_lines(&transcript(&d), &[prompt(), call()]); // interrupted: it ends on a call that never got its result
        assert_eq!(src.roster(100).len(), 1);
        src.lister = no_agy;
        src.procs = None; // the next listing
        assert!(src.roster(200).is_empty(), "the lock file stays, its holder is gone");
        assert!(src.files().is_empty());
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn nothing_is_read_without_a_data_dir() {
        let mut src = Source::at(std::env::temp_dir().join("adm-agy-source-missing"), PathBuf::from("/nonexistent/locks"));
        src.lister = never;
        assert!(src.roster(100).is_empty());
    }
}
