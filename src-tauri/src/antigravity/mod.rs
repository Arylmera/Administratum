//! Antigravity conversations, a third source beside the Claude registry and OpenCode, from two data dirs of the
//! same layout: the CLI's (`agy`, `~/.gemini/antigravity-cli`) and the desktop app's (`~/.gemini/antigravity`). The
//! presence locks say which conversations a live CLI or app holds open (`presence`), the JSONL transcript what each one does
//! (`transcript`), and the newest step of its database whether it waits on a permission (`steps`). Nothing of
//! Antigravity's is ever written, created or locked, and nothing here can answer a prompt.
pub mod presence;
pub mod steps;
pub mod transcript;

use crate::registry::{self, Agent, FileStat, Session};
use presence::Open;
use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    time::{Duration, Instant},
};
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};
use transcript::Read;

/// How much of a transcript's end is read for the roster: the last steps decide the status, and the newest prompt
/// and model response are nearly always within it (else the ones read before are kept).
const TAIL_BYTES: u64 = 512 << 10;

/// How often the agy processes are listed (a scan of every process name, a cwd read once per pid).
const PROCS_EVERY: Duration = Duration::from_secs(5);

/// How many ticks in a row a pending call's step may say neither waiting nor running (or nothing, its database
/// unreadable) before the session counts as idle and its database is left alone: an interrupted turn leaves its
/// last call without a result for ever. Not at once: between two steps the newest one is, for a moment, the finished
/// model response. A settled session is asked once more whenever its `-wal` changes: agy wrote a step since.
const QUIET_TICKS: u32 = 5;

/// What is kept of a shown conversation between ticks: its transcript as last read, and its generated title.
#[derive(Clone, Debug, Default)]
struct Memo {
    /// The transcript's (len, mtime) when `read` was made; None: no transcript yet.
    stamp: Option<(u64, i64)>,
    read: Read,
    title: Option<String>,
    /// The status shown: the transcript's, refined by the newest step while a tool call has no result (`live`).
    status: &'static str,
    /// Ticks in a row that step said nothing (`QUIET_TICKS`), since the transcript last changed.
    quiet: u32,
    /// The database's `-wal` (len, mtime) when its step was last asked: once settled, a change asks it again.
    wal: Option<(u64, i64)>,
    /// The Orca terminal its agy runs in (`ORCA_TERMINAL_HANDLE` of the process), to open it from the card.
    orca: Option<String>,
    /// The folder its summary row records (`steps::workspace`), once read; `asked`: tried since the transcript last
    /// changed.
    folder: Option<String>,
    asked: bool,
}

/// What the newest step's status says of a session whose transcript waits on the call `ask`: `waiting` on its
/// permission prompt, at the `shell` while a command runs (as Claude's unanswered Bash call), `busy` while another
/// tool runs or the model generates; None when the step is neither (done, cancelled) or the database cannot be read.
fn live(ask: &str, step: Option<i64>) -> Option<&'static str> {
    match step {
        Some(steps::WAITING) => Some("waiting"),
        Some(steps::RUNNING) if ask.starts_with("command: ") => Some("shell"),
        Some(steps::RUNNING | steps::GENERATING) => Some("busy"),
        Some(_) | None => None,
    }
}

/// The hall's Antigravity sessions: one per open conversation, in its memo's status; `waiting` (on a permission)
/// since `waiting[id]`. The name is the generated title, the short id until one exists.
fn build(open: &[Open], memos: &HashMap<String, Memo>, waiting: &HashMap<String, i64>) -> Vec<Session> {
    let temp_root = std::env::temp_dir().to_string_lossy().into_owned();
    let mut out: Vec<Session> = open
        .iter()
        .map(|o| {
            let memo = memos.get(&o.id).cloned().unwrap_or_else(Memo::fresh);
            let since = waiting.get(&o.id).copied().filter(|_| memo.status == "waiting");
            let temp = registry::temp_dept(&o.cwd, &temp_root);
            Session {
                id: o.id.clone(),
                pid: o.pid,
                name: memo.title.clone().unwrap_or_else(|| o.id.chars().take(8).collect()),
                temp: temp.is_some(),
                dept: temp.unwrap_or_else(|| registry::dept_of(&o.cwd)),
                cwd: o.cwd.clone(),
                status: memo.status.into(),
                waiting_for: since.map(|_| "permission".into()),
                since_ms: since.unwrap_or(memo.read.since_ms),
                task: memo.read.task.clone(),
                title: memo.title,
                asks: since.and(memo.read.pending.clone()),
                context: memo.read.context.clone(),
                orca: memo.orca,
                source: Agent::Antigravity,
                ..Default::default()
            }
        })
        .collect();
    out.sort_by(|a, b| a.name.cmp(&b.name).then_with(|| a.id.cmp(&b.id)));
    out
}

impl Memo {
    /// A conversation just opened: no transcript yet.
    fn fresh() -> Self {
        Memo { read: transcript::read(""), status: "idle", ..Default::default() }
    }
}

/// The title in `annotations/<id>.pbtxt`: the text between the quotes of its `title:"…"` line.
fn title_of(text: &str) -> Option<String> {
    let rest = text.lines().find_map(|l| l.trim().strip_prefix("title:"))?.trim();
    // A quoted string up to its closing quote: the desktop app writes more fields after it on the same line.
    let mut chars = rest.strip_prefix('"')?.chars();
    let mut title = String::new();
    loop {
        match chars.next()? {
            '"' => break,
            '\\' => title.push(chars.next()?),
            c => title.push(c),
        }
    }
    (!title.trim().is_empty()).then(|| registry::clip(title.trim()))
}

/// The running processes that may hold a presence lock, as (pid, cwd): every process name is refreshed, a cwd is
/// read once per pid (empty when it cannot be read: the summary row gives the folder). Where no lock table names the
/// holder (macOS), only `agy`: the folder is all that pairs a process with its conversation there.
fn scan_agy(sys: &mut System) -> Vec<(u32, String)> {
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing().with_cwd(UpdateKind::OnlyIfNotSet));
    let wanted = if cfg!(any(windows, target_os = "linux")) { presence::is_holder } else { presence::is_agy };
    let agy = sys.processes().values().filter(|p| wanted(&p.name().to_string_lossy()));
    agy.map(|p| (p.pid().as_u32(), p.cwd().map(|c| c.to_string_lossy().into_owned()).unwrap_or_default())).collect()
}

/// The Orca terminal a process was started in: `ORCA_TERMINAL_HANDLE` in its environment (as the poller reads it
/// for a Claude session).
fn orca_handle(sys: &mut System, pid: u32) -> Option<String> {
    let pid = sysinfo::Pid::from_u32(pid);
    sys.refresh_processes_specifics(ProcessesToUpdate::Some(&[pid]), true, ProcessRefreshKind::nothing().with_environ(UpdateKind::Always));
    sys.process(pid)?.environ().iter().find_map(|e| e.to_str()?.strip_prefix("ORCA_TERMINAL_HANDLE=").map(str::to_string))
}

/// The Antigravity side of each tick. Without `presence/` (no Antigravity CLI) or without a running agy nothing
/// else is read. The processes are listed at most every PROCS_EVERY; a transcript is re-read only when its
/// (len, mtime) changed, its tail only; a conversation's database is asked only while a tool call of its transcript
/// has no result, and no longer once that call's step has said nothing for QUIET_TICKS (an interrupted turn), until
/// its `-wal` changes (only stat'ed meanwhile).
pub struct Source {
    /// `~/.gemini/antigravity-cli`, `~/.gemini/antigravity`.
    roots: Vec<PathBuf>,
    /// Each root's lock holders from the Restart Manager (Windows), listed with the processes.
    held: Vec<Option<Holders>>,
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
    /// Each shown agy's Orca terminal, read once per process (`orca_handle`, a fixed answer in tests).
    handles: HashMap<u32, Option<String>>,
    handle_of: fn(&mut System, u32) -> Option<String>,
    /// The platform's own lock table where `/proc/locks` is not readable (`os_holders`, none in tests).
    holders_of: HoldersOf,
}

/// Each lock file's holder: conversation id -> pid.
type Holders = HashMap<String, u32>;
/// Asks the platform for the holders of a presence dir's lock files (`list`).
type HoldersOf = fn(&Path, &[(String, u64)]) -> Option<Holders>;

/// Each lock's holder from the platform: the Restart Manager on Windows; None elsewhere (no lock table to ask).
fn os_holders(dir: &Path, list: &[(String, u64)]) -> Option<Holders> {
    #[cfg(windows)]
    return Some(presence::held_windows(dir, list));
    #[cfg(not(windows))]
    {
        let _ = (dir, list);
        None
    }
}

impl Source {
    pub fn new() -> Self {
        let gemini = std::env::home_dir().unwrap_or_default().join(".gemini");
        Source::at(vec![gemini.join("antigravity-cli"), gemini.join("antigravity")], PathBuf::from("/proc/locks"))
    }

    fn at(roots: Vec<PathBuf>, locks: PathBuf) -> Self {
        Source {
            held: vec![None; roots.len()],
            roots,
            locks,
            memos: HashMap::new(),
            waiting: HashMap::new(),
            shown: vec![],
            procs: None,
            sys: System::new(),
            lister: scan_agy,
            handles: HashMap::new(),
            handle_of: orca_handle,
            holders_of: os_holders,
        }
    }

    /// The holder processes, listed at most every PROCS_EVERY; true when listed now.
    fn agy(&mut self) -> (Vec<(u32, String)>, bool) {
        let stale = self.procs.as_ref().is_none_or(|(at, _)| at.elapsed() >= PROCS_EVERY);
        if stale {
            self.procs = Some((Instant::now(), (self.lister)(&mut self.sys)));
        }
        (self.procs.as_ref().expect("just listed").1.clone(), stale)
    }

    fn clear(&mut self) -> Vec<Session> {
        self.handles.clear();
        self.memos.clear();
        self.waiting.clear();
        self.shown.clear();
        vec![]
    }

    pub fn roster(&mut self, now_ms: i64) -> Vec<Session> {
        if !self.roots.iter().any(|r| r.join("presence").is_dir()) {
            self.procs = None;
            return self.clear();
        }
        let (procs, listed) = self.agy();
        if procs.is_empty() {
            return self.clear();
        }
        let locks = std::fs::read_to_string(&self.locks).ok();
        // (root index, conversation): a conversation id is a uuid, unique across both roots.
        let mut open: Vec<(usize, Open)> = vec![];
        for (i, root) in self.roots.iter().enumerate() {
            let dir = root.join("presence");
            if !dir.is_dir() {
                continue;
            }
            let list = presence::list(&dir);
            // The platform's table (Windows' Restart Manager) is asked with the process listing, not every tick.
            if locks.is_none() && (listed || self.held[i].is_none()) {
                self.held[i] = (self.holders_of)(&dir, &list);
            }
            let held = match &locks {
                Some(text) => Some(presence::held_linux(&list, text)),
                None => self.held[i].clone(),
            };
            let last = std::fs::read_to_string(root.join("cache").join("last_conversations.json")).unwrap_or_default();
            open.extend(presence::open(&list, held.as_ref(), &procs, &last).into_iter().map(|o| (i, o)));
        }
        self.memos.retain(|id, _| open.iter().any(|(_, o)| o.id == *id));
        self.handles.retain(|pid, _| open.iter().any(|(_, o)| o.pid == *pid));
        self.waiting.retain(|id, _| open.iter().any(|(_, o)| o.id == *id));
        self.shown.clear();
        for (i, o) in &mut open {
            let root = &self.roots[*i];
            let file = root.join("brain").join(&o.id).join(".system_generated").join("logs").join("transcript.jsonl");
            let stat = registry::stat(&file);
            let stamp = stat.as_ref().map(|f| (f.len, f.mtime_ms));
            let memo = self.memos.entry(o.id.clone()).or_insert_with(Memo::fresh);
            let changed = memo.stamp != stamp;
            if changed {
                let mut read = transcript::read(&registry::file_tail(&file, TAIL_BYTES).unwrap_or_default());
                // A long turn can push the prompt or the last model response out of the tail: keep the ones read before.
                if read.task == "—" {
                    read.task = std::mem::take(&mut memo.read.task);
                }
                read.context = read.context.or(memo.read.context.take());
                *memo = Memo { stamp, status: read.status, read, title: memo.title.take(), folder: memo.folder.take(), ..Default::default() };
            }
            // The title comes a little after the first prompt: only its small file is tried again until then.
            if changed || (stamp.is_some() && memo.title.is_none()) {
                let title = std::fs::read_to_string(root.join("annotations").join(format!("{}.pbtxt", o.id))).ok().and_then(|t| title_of(&t));
                memo.title = title.or(memo.title.take());
            }
            if let Some(ask) = memo.read.pending.as_deref() {
                let db = root.join("conversations").join(format!("{}.db", o.id));
                let wal = registry::stat(&steps::wal_of(&db)).map(|f| (f.len, f.mtime_ms));
                // Settled, but agy wrote its database since: asked once more (one tick, so a step that still says
                // nothing settles again at once, with no flicker back to busy).
                if memo.quiet >= QUIET_TICKS && wal != memo.wal {
                    memo.quiet = QUIET_TICKS - 1;
                }
                if memo.quiet < QUIET_TICKS {
                    match live(ask, steps::newest(&db)) {
                        Some(status) => (memo.status, memo.quiet) = (status, 0),
                        None => {
                            memo.quiet += 1;
                            memo.status = if memo.quiet < QUIET_TICKS { "busy" } else { "idle" };
                        }
                    }
                    memo.wal = wal;
                }
            }
            let (sys, handle_of) = (&mut self.sys, self.handle_of);
            memo.orca = self.handles.entry(o.pid).or_insert_with(|| handle_of(sys, o.pid).filter(|h| registry::valid_orca_handle(h))).clone();
            if memo.status == "waiting" {
                self.waiting.entry(o.id.clone()).or_insert(now_ms);
            } else {
                self.waiting.remove(&o.id);
            }
            // The folder the summary row records wins over the process cwd (the desktop app's holder runs elsewhere).
            // Asked once, and again each time the transcript changes until it answers.
            if memo.folder.is_none() && !memo.asked {
                memo.folder = steps::workspace(&root.join("conversation_summaries.db"), &o.id);
                memo.asked = true;
            }
            if let Some(folder) = &memo.folder {
                o.cwd.clone_from(folder);
            }
            self.shown.extend(stat.map(|f| (o.id.clone(), f)));
        }
        let open: Vec<Open> = open.into_iter().map(|(_, o)| o).collect();
        build(&open, &self.memos, &self.waiting)
    }

    /// The shown conversations' transcripts, for the Chronicon and the stuck check: (session id, its file).
    pub fn files(&self) -> &[(String, FileStat)] {
        &self.shown
    }
}

#[cfg(test)]
#[cfg_attr(not(unix), allow(dead_code))] // the tests over a data dir pair a lock with its holder by inode: Unix only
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
        HashMap::from([(A.to_string(), Memo { stamp: Some((1, 1)), read, title: title.map(str::to_string), status: "busy", ..Default::default() })])
    }

    #[test]
    fn build_makes_a_scribe_per_open_conversation() {
        let s = &build(&open_a("/home/x/git/Terra"), &busy_memo(Some("Fix the gate")), &HashMap::from([(A.to_string(), 5000)]))[0];
        assert_eq!((s.id.as_str(), s.name.as_str(), s.title.as_deref(), s.pid, s.cwd.as_str(), s.dept.as_str()), (A, "Fix the gate", Some("Fix the gate"), 42, "/home/x/git/Terra", "Terra"));
        assert_eq!((s.status.as_str(), s.since_ms, s.task.as_str(), &s.waiting_for, &s.asks), ("busy", 1000, "list the files", &None, &None), "a waiting time left over is not shown on a busy scribe");
        assert_eq!(s.context, Some(Context { tokens: 12284, model: "gemini-4-neon-high".into() }));
        assert_eq!((s.source, &s.orca, &s.web, &s.opencode_request, s.helpers.len(), s.temp), (Agent::Antigravity, &None, &None, &None, 0, false));
    }

    #[test]
    fn a_pending_call_on_a_waiting_step_is_a_petition() {
        let mut memos = busy_memo(None);
        memos.get_mut(A).unwrap().status = "waiting";
        let s = &build(&open_a("/w/Terra"), &memos, &HashMap::from([(A.to_string(), 5000)]))[0];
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
        assert_eq!(title_of("title:\"Unclosed"), None);
        // the desktop app's line (2.36.0): more fields after the title
        let app = "title:\"Project Review Request\"  last_user_view_time:{seconds:1796028743  nanos:425000000}";
        assert_eq!(title_of(app).as_deref(), Some("Project Review Request"));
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
        let mut s = Source::at(vec![d.to_path_buf()], d.join("locks"));
        s.holders_of = |_, _| None;
        s.lister = lister;
        s.handle_of = no_handle;
        s
    }
    fn no_handle(_: &mut System, _: u32) -> Option<String> {
        None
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
        assert_eq!((r[0].status.as_str(), r[0].name.as_str(), r[0].task.as_str(), r[0].cwd.as_str(), r[0].pid), ("busy", "List Files", "“list the files”", "/w/Terra", 42));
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
        w.execute("INSERT INTO steps (idx, step_type, status) VALUES (3, 132, 2)", []).unwrap();
        assert_eq!(src.roster(600)[0].status, "shell", "its command runs: at the shell, never flagged silent");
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
    fn the_step_refines_a_pending_call() {
        assert_eq!((live("command: ls", Some(9)), live("edit: a.rs", Some(9))), (Some("waiting"), Some("waiting")));
        assert_eq!((live("command: cargo build", Some(2)), live("edit: a.rs", Some(2)), live("command: ls", Some(8))), (Some("shell"), Some("busy"), Some("busy")));
        assert_eq!(live("command: ls", None), None, "a database that cannot be read says nothing: QUIET_TICKS settles it");
        assert_eq!((live("command: ls", Some(3)), live("command: ls", Some(6)), live("command: ls", Some(i64::MIN))), (None, None, None));
    }

    #[cfg(unix)]
    #[test]
    fn an_interrupted_call_settles_idle_and_is_asked_no_more() {
        let d = data_dir("esc");
        let mut src = source(&d, one_agy);
        write_lines(&transcript(&d), &[prompt(), call()]); // Esc: the call never gets its result
        let db = d.join("conversations").join(format!("{A}.db"));
        let w = rusqlite::Connection::open(&db).unwrap();
        w.pragma_update(None, "journal_mode", "WAL").unwrap();
        w.execute_batch(include_str!("testdata/steps.sql")).unwrap();
        w.execute("INSERT INTO steps (idx, step_type, status) VALUES (2, 132, 6)", []).unwrap(); // cancelled
        let seen: Vec<String> = (0..QUIET_TICKS as i64 + 1).map(|t| src.roster(100 + t)[0].status.clone()).collect();
        assert_eq!(seen, ["busy", "busy", "busy", "busy", "idle", "idle"], "not at once: between two steps the newest one is a finished one");
        assert_eq!(src.roster(150)[0].status, "idle", "settled: nothing written, the database is left alone");
        w.execute("UPDATE steps SET status = 9 WHERE idx = 2", []).unwrap();
        assert_eq!(src.roster(200)[0].status, "waiting", "agy wrote its database: asked again");
        // the next prompt changes the transcript: asked again
        write_lines(&transcript(&d), &[prompt(), call(), prompt(), call()]);
        assert_eq!(src.roster(300)[0].status, "waiting");
        drop(w);
        let _ = std::fs::remove_dir_all(&d);
    }

    /// A source that pairs the lock file with its agy by folder (no lock table, as off Linux): runs on every OS.
    fn source_by_folder(d: &Path) -> Source {
        let mut s = source(d, one_agy);
        s.locks = d.join("no-lock-table");
        s
    }

    #[test]
    fn a_settled_session_is_asked_again_once_agy_writes_its_database() {
        let d = data_dir("resettle");
        let mut src = source_by_folder(&d);
        write_lines(&transcript(&d), &[prompt(), call()]);
        let db = d.join("conversations").join(format!("{A}.db"));
        let w = rusqlite::Connection::open(&db).unwrap();
        w.pragma_update(None, "journal_mode", "WAL").unwrap();
        w.execute_batch(include_str!("testdata/steps.sql")).unwrap();
        w.execute("INSERT INTO steps (idx, step_type, status) VALUES (2, 132, 3)", []).unwrap(); // a step done, the next not yet made
        let seen: Vec<String> = (0..QUIET_TICKS as i64).map(|t| src.roster(100 + t)[0].status.clone()).collect();
        assert_eq!(seen.last().map(String::as_str), Some("idle"), "settled: {seen:?}");
        assert_eq!(src.roster(150)[0].status, "idle", "nothing written: still settled");
        w.execute("INSERT INTO steps (idx, step_type, status) VALUES (3, 132, 9)", []).unwrap(); // the next call's prompt
        let r = src.roster(200);
        assert_eq!((r[0].status.as_str(), r[0].asks.as_deref()), ("waiting", Some("command: ls -la")), "a prompt after settling is a petition");
        drop(w);
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn an_interrupted_call_without_a_readable_database_settles_idle() {
        let d = data_dir("nodb");
        let mut src = source_by_folder(&d);
        write_lines(&transcript(&d), &[prompt(), call()]); // Esc, and no database agy has open
        let seen: Vec<String> = (0..QUIET_TICKS as i64 + 1).map(|t| src.roster(100 + t)[0].status.clone()).collect();
        assert_eq!(seen, ["busy", "busy", "busy", "busy", "idle", "idle"], "an unreadable database says nothing, as a finished step");
        let _ = std::fs::remove_dir_all(&d);
    }

    #[cfg(unix)]
    #[test]
    fn a_title_that_comes_later_is_picked_up() {
        let d = data_dir("title");
        let mut src = source(&d, one_agy);
        write_lines(&transcript(&d), &[prompt()]);
        assert_eq!(src.roster(100)[0].name, "10944192");
        std::fs::write(d.join("annotations").join(format!("{A}.pbtxt")), "title:\"Later\"").unwrap();
        assert_eq!(src.roster(200)[0].name, "Later", "without any change of the transcript");
        let _ = std::fs::remove_dir_all(&d);
    }

    #[cfg(unix)]
    #[test]
    fn a_session_in_an_orca_terminal_carries_its_handle() {
        let d = data_dir("orca");
        let mut src = source(&d, one_agy);
        assert_eq!(src.roster(100)[0].orca, None, "not started from Orca");
        src.handle_of = |_, pid| (pid == 42).then(|| "term_4cab6b29-c25b".to_string());
        assert_eq!(src.roster(200)[0].orca, None, "read once per process");
        src.handles.clear();
        assert_eq!(src.roster(300)[0].orca.as_deref(), Some("term_4cab6b29-c25b"));
        src.handle_of = |_, _| Some("term_; rm -rf".to_string());
        src.handles.clear();
        assert_eq!(src.roster(400)[0].orca, None, "a handle that is not one never leaves the backend");
        let _ = std::fs::remove_dir_all(&d);
    }

    /// The desktop app's data dir, beside an empty CLI one: no `last_conversations.json`, a holder the platform's
    /// table names (its `language_server`, cwd unknown), and the folder only in the summary row.
    #[test]
    fn a_desktop_app_conversation_takes_its_folder_from_its_summary_row() {
        let cli = data_dir("app-cli");
        std::fs::remove_dir_all(cli.join("presence")).unwrap(); // the CLI never ran here
        let app = data_dir("app");
        std::fs::write(app.join("presence").join(format!("{A}.lock")), "").unwrap();
        write_lines(&transcript(&app), &[prompt(), call()]);
        let summaries = app.join("conversation_summaries.db");
        let w = rusqlite::Connection::open(&summaries).unwrap(); // the app holds it open: its -wal exists
        w.pragma_update(None, "journal_mode", "WAL").unwrap();
        w.execute_batch("CREATE TABLE conversation_summaries (conversation_id TEXT PRIMARY KEY, workspace_uris TEXT);").unwrap();
        w.execute("INSERT INTO conversation_summaries VALUES (?1, ?2)", [A, r#"["file:///w/Administratum"]"#]).unwrap();

        let mut src = Source::at(vec![cli.clone(), app.clone()], app.join("no-lock-table"));
        src.holders_of = |_, list| Some(list.iter().map(|(id, _)| (id.clone(), 66972)).collect());
        src.lister = |_| vec![(66972, String::new())];
        src.handle_of = no_handle;
        let r = src.roster(100);
        assert_eq!(r.len(), 1);
        assert_eq!((r[0].pid, r[0].cwd.as_str(), r[0].dept.as_str(), r[0].status.as_str()), (66972, "/w/Administratum", "Administratum", "busy"));
        drop(w);
        assert_eq!(src.roster(200)[0].cwd, "/w/Administratum", "kept once read, even after the database closes");

        src.holders_of = |_, _| Some(HashMap::new());
        src.procs = None;
        assert!(src.roster(300).is_empty(), "the platform's table names no holder: the app closed it");
        for d in [cli, app] {
            let _ = std::fs::remove_dir_all(&d);
        }
    }

    #[test]
    fn nothing_is_read_without_a_data_dir() {
        let mut src = Source::at(vec![std::env::temp_dir().join("adm-agy-source-missing")], PathBuf::from("/nonexistent/locks"));
        src.lister = never;
        assert!(src.roster(100).is_empty());
    }
}
