//! The live roster, polled once a second. Per-tick work is kept to a few stats: liveness probes
//! only the pids named in `~/.claude/sessions` (no whole-system process snapshot), and transcript
//! tails and helpers are re-read only when their file's (len, mtime) changed. The one process listing
//! is `desktop_running`, at most every DESKTOP_EVERY and only while a session has a claude.ai link.
use crate::git;
use crate::orcalineage::{self, Lineage, OrcaIds};
use crate::registry::{self, FileStat, Helper, Session, Tail};
use std::{
    collections::{HashMap, HashSet},
    path::{Path, PathBuf},
    time::{Duration, Instant},
};
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

/// Branch per cwd is re-read from `.git/HEAD` at most this often.
const BRANCH_EVERY: Duration = Duration::from_secs(5);
/// How long a session whose transcript is in no project folder waits before the folders are scanned again.
const RESCAN_EVERY: Duration = Duration::from_secs(30);
/// Whether the Claude desktop app runs is checked at most this often.
const DESKTOP_EVERY: Duration = Duration::from_secs(5);

/// Transcript files per live session id: the main one (false) and its subagents' (true).
pub type Files = HashMap<String, Vec<(FileStat, bool)>>;

type Memo<T> = HashMap<PathBuf, (u64, i64, T)>;

pub struct Poller {
    sessions: PathBuf,
    projects: PathBuf,
    sys: System,
    completions: registry::Completions,
    /// Orca chat and terminal per pid: environ() is only ever read for a pid not seen yet.
    orca_cache: HashMap<u32, OrcaIds>,
    /// The sessions Orca's orchestration dispatched, and who dispatched each.
    lineage: Lineage,
    /// Session id -> transcript found by the all-projects scan when the direct slug path misses (the
    /// cwd changed since the session started), with when it was scanned. A miss, or a hit whose file
    /// went away, is scanned again after RESCAN_EVERY: the transcript may not exist yet.
    found: HashMap<String, (Instant, Option<PathBuf>)>,
    tails: Memo<Option<Tail>>,
    helpers: Memo<Helper>,
    /// Session id -> the session that forked it (`registry::fork_parent`), once the head gave a final answer.
    forks: HashMap<String, Option<String>>,
    /// Branch per cwd, re-read from `.git/HEAD` at most every BRANCH_EVERY.
    branches: HashMap<String, (Instant, Option<String>)>,
    /// Whether the Claude desktop app ran when last checked, and when (re-checked every DESKTOP_EVERY).
    desktop: Option<(Instant, bool)>,
    /// This tick's transcript files, for the chronicle.
    pub files: Files,
}

impl Poller {
    pub fn new(claude_dir: &Path) -> Self {
        Poller {
            sessions: claude_dir.join("sessions"),
            projects: claude_dir.join("projects"),
            sys: System::new(),
            completions: registry::Completions::default(),
            orca_cache: HashMap::new(),
            lineage: Lineage::new(orcalineage::orca_dir().map(|d| d.join("orchestration.db"))),
            found: HashMap::new(),
            tails: HashMap::new(),
            helpers: HashMap::new(),
            forks: HashMap::new(),
            branches: HashMap::new(),
            desktop: None,
            files: HashMap::new(),
        }
    }

    pub fn roster(&mut self, prev: &[Session], now_ms: i64) -> Vec<Session> {
        let Poller { sessions, projects, sys, completions, orca_cache, lineage, found, tails, helpers, forks, branches, desktop, files } = self;
        files.clear();
        let scanned = registry::scan(
            sessions,
            alive,
            |id, cwd| {
                let (main, subs) = locate(projects, found, id, cwd, Instant::now());
                let tail = main.as_ref().and_then(|m| memo(tails, m, || registry::read_tail(|n| registry::file_tail(&m.path, n))));
                let empty = HashMap::new();
                let completed = main.as_ref().map_or(&empty, |m| completions.scan(id, m));
                let hs = registry::active_helpers(&subs, now_ms, completed, |f, hid| memo(helpers, f, || registry::read_helper(f, hid)));
                files.insert(id.to_string(), listing(main, subs));
                (tail, hs)
            },
            |pid| orca_ids(sys, orca_cache, pid).open_terminal(),
        );
        let mut roster = registry::merge(prev, scanned);
        registry::keep_context(prev, &mut roster);
        registry::track_compaction(prev, &mut roster, now_ms);
        for s in roster.iter_mut() {
            if s.limit.as_ref().and_then(|l| l.reset_ms).is_some_and(|r| r <= now_ms) {
                s.limit = None; // the reset hour has passed: the next prompt will go through
            }
            if branches.get(&s.cwd).is_none_or(|(at, _)| at.elapsed() >= BRANCH_EVERY) {
                branches.insert(s.cwd.clone(), (Instant::now(), git::branch_of(Path::new(&s.cwd))));
            }
            s.branch = branches.get(&s.cwd).and_then(|(_, b)| b.clone());
        }
        branches.retain(|cwd, _| roster.iter().any(|s| &s.cwd == cwd));
        if roster.iter().any(|s| s.web.is_some()) {
            if desktop.is_none_or(|(at, _)| at.elapsed() >= DESKTOP_EVERY) {
                *desktop = Some((Instant::now(), desktop_running(sys)));
            }
            let running = desktop.is_some_and(|(_, r)| r);
            for s in roster.iter_mut() {
                s.app = running && s.web.is_some();
            }
        }
        // Sessions carried over from the last tick (record mid-write) still get their files listed.
        for s in &roster {
            if !files.contains_key(&s.id) {
                let (main, subs) = locate(projects, found, &s.id, &s.cwd, Instant::now());
                files.insert(s.id.clone(), listing(main, subs));
            }
        }
        for s in roster.iter_mut() {
            if !forks.contains_key(&s.id) {
                let main = files.get(&s.id).and_then(|fs| fs.iter().find(|(_, sub)| !sub));
                let head = main.and_then(|(f, _)| std::fs::File::open(&f.path).ok());
                if let Some(parent) = head.and_then(|h| registry::fork_parent(std::io::BufReader::new(h), &s.id)) {
                    forks.insert(s.id.clone(), parent);
                }
            }
            s.parent = forks.get(&s.id).cloned().flatten();
        }
        // A worker Orca's orchestration dispatched is the child of the session that dispatched it (a desktop fork's
        // parent, read from its transcript, comes first).
        let live: Vec<(String, OrcaIds)> = roster.iter().map(|s| (s.id.clone(), orca_ids(sys, orca_cache, s.pid))).collect();
        let dispatched = lineage.parents(&live, Instant::now());
        for (s, (_, ids)) in roster.iter_mut().zip(&live) {
            s.orca_chat = ids.open_chat();
        }
        for s in roster.iter_mut().filter(|s| s.parent.is_none()) {
            s.parent = dispatched.get(&s.id).cloned();
        }
        registry::adopt(&mut roster);
        // Everything cached is evicted with its session or file.
        let ids: HashSet<String> = roster.iter().map(|s| s.id.clone()).collect();
        let pids: HashSet<u32> = roster.iter().map(|s| s.pid).collect();
        let paths: HashSet<&PathBuf> = files.values().flatten().map(|(f, _)| &f.path).collect();
        let mains: HashSet<String> = files.values().flatten().filter(|(_, sub)| !sub).map(|(f, _)| f.path.to_string_lossy().into_owned()).collect();
        orca_cache.retain(|pid, _| pids.contains(pid));
        found.retain(|id, _| ids.contains(id));
        forks.retain(|id, _| ids.contains(id));
        tails.retain(|p, _| paths.contains(p));
        helpers.retain(|p, _| paths.contains(p));
        completions.retain(&ids, &mains);
        roster
    }
}

/// A session's transcript (direct slug path, else the cached all-projects scan) and its subagents.
fn locate(projects: &Path, found: &mut HashMap<String, (Instant, Option<PathBuf>)>, id: &str, cwd: &str, now: Instant) -> (Option<FileStat>, Vec<FileStat>) {
    let direct = registry::direct_transcript(projects, id, cwd);
    let main = registry::stat(&direct).or_else(|| {
        // A hit is kept while its file is there; a miss or a vanished file is scanned again after RESCAN_EVERY.
        let rescan = found.get(id).is_none_or(|(at, p)| now.saturating_duration_since(*at) >= RESCAN_EVERY && !p.as_deref().is_some_and(Path::is_file));
        if rescan {
            found.insert(id.to_string(), (now, registry::find_transcript(projects, id)));
        }
        found.get(id)?.1.as_deref().and_then(registry::stat)
    });
    // `<project>/<id>.jsonl` keeps its subagents in `<project>/<id>/subagents`.
    let dir = main.as_ref().map_or(direct, |m| m.path.clone()).with_extension("").join("subagents");
    (main, registry::list_subagents(&dir))
}

/// The main transcript (paired with `false`) followed by the subagent files (paired with `true`).
fn listing(main: Option<FileStat>, subs: Vec<FileStat>) -> Vec<(FileStat, bool)> {
    main.into_iter().map(|m| (m, false)).chain(subs.into_iter().map(|f| (f, true))).collect()
}

/// `read()` once per (len, mtime) of `f`; the cached value otherwise.
fn memo<T: Clone>(m: &mut Memo<T>, f: &FileStat, read: impl FnOnce() -> T) -> T {
    if let Some((len, mtime, v)) = m.get(&f.path) {
        if (*len, *mtime) == (f.len, f.mtime_ms) {
            return v.clone();
        }
    }
    let v = read();
    m.insert(f.path.clone(), (f.len, f.mtime_ms, v.clone()));
    v
}

/// The Orca terminal (`ORCA_TERMINAL_HANDLE`) and structured chat (`ORCA_AGENT_SESSION_ID`) a process was started in.
fn orca_ids(sys: &mut System, cache: &mut HashMap<u32, OrcaIds>, pid: u32) -> OrcaIds {
    if let Some(cached) = cache.get(&pid) {
        return cached.clone();
    }
    sys.refresh_processes_specifics(ProcessesToUpdate::Some(&[Pid::from_u32(pid)]), true, ProcessRefreshKind::nothing().with_environ(UpdateKind::Always));
    let env: Vec<String> = sys.process(Pid::from_u32(pid)).map_or_else(Vec::new, |p| p.environ().iter().filter_map(|e| e.to_str().map(str::to_string)).collect());
    let var = |name: &str| env.iter().find_map(|e| e.strip_prefix(name)?.strip_prefix('=').filter(|v| !v.is_empty()).map(str::to_string));
    let ids = OrcaIds { session: var("ORCA_AGENT_SESSION_ID"), terminal: var("ORCA_TERMINAL_HANDLE") };
    cache.insert(pid, ids.clone());
    ids
}

/// Whether the Claude desktop app runs on this PC: one process listing, executable paths read once per process.
fn desktop_running(sys: &mut System) -> bool {
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing().with_exe(UpdateKind::OnlyIfNotSet));
    sys.processes().values().any(|p| p.exe().is_some_and(|e| is_desktop_image(&e.to_string_lossy())))
}

/// An executable path that is the Claude desktop app, not Claude Code (whose Windows binary is also `claude.exe`):
/// the Store package (`...\WindowsApps\Claude_<version>_...\app\Claude.exe`), the older per-user install
/// (`...\AnthropicClaude\app-<version>\claude.exe`), or the macOS bundle (`.../Claude.app/Contents/MacOS/Claude`).
fn is_desktop_image(path: &str) -> bool {
    let p = path.replace('\\', "/");
    let mut parts = p.rsplit('/');
    let name = parts.next().unwrap_or_default();
    let dir: Vec<&str> = parts.collect(); // innermost folder first
    if name.eq_ignore_ascii_case("claude.exe") {
        return dir.first().is_some_and(|d| *d == "app") && dir.get(1).is_some_and(|d| d.starts_with("Claude_")) && dir.get(2).is_some_and(|d| d.eq_ignore_ascii_case("WindowsApps"))
            || dir.first().is_some_and(|d| d.starts_with("app-")) && dir.get(1).is_some_and(|d| *d == "AnthropicClaude");
    }
    name == "Claude" && dir.first() == Some(&"MacOS") && dir.get(1) == Some(&"Contents") && dir.get(2) == Some(&"Claude.app")
}

/// An executable path (or bare name) that is Claude Code: `claude.exe` on Windows, `claude` elsewhere (Homebrew's
/// cask), or the native installer's `.../claude/versions/<version>` binary.
fn is_claude_image(path: &str) -> bool {
    let mut parts = path.rsplit(['\\', '/']);
    let name = parts.next().unwrap_or_default();
    name.eq_ignore_ascii_case("claude.exe") || name == "claude" || (parts.next() == Some("versions") && parts.next() == Some("claude"))
}

/// The session record's `procStart` (Windows: FILETIME; Linux: clock ticks since boot; decimal) against the
/// process's creation time in the same unit: a mismatch means the pid was reused. No or unreadable `procStart`: trust
/// the name check alone.
#[cfg_attr(not(any(windows, target_os = "linux")), allow(dead_code))]
fn same_start(proc_start: Option<&str>, created: u64) -> bool {
    proc_start.and_then(|s| s.parse::<u64>().ok()).is_none_or(|s| s == created)
}

/// Whether `pid` is a running `claude.exe` started at `proc_start`: one process handle, no snapshot.
#[cfg(windows)]
pub fn alive(pid: u32, proc_start: Option<&str>) -> bool {
    use windows_sys::Win32::{
        Foundation::{CloseHandle, FILETIME, STILL_ACTIVE},
        System::Threading::{GetExitCodeProcess, GetProcessTimes, OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION},
    };
    // SAFETY: plain Win32 calls on a handle opened and closed here; every out-pointer is a live local.
    unsafe {
        let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if h.is_null() {
            return false;
        }
        let mut code = 0u32;
        let mut name = [0u16; 1024];
        let mut len = name.len() as u32;
        let zero = FILETIME { dwLowDateTime: 0, dwHighDateTime: 0 };
        let (mut created, mut exited, mut kernel, mut user) = (zero, zero, zero, zero);
        let ok = GetExitCodeProcess(h, &mut code) != 0
            && code == STILL_ACTIVE as u32
            && QueryFullProcessImageNameW(h, PROCESS_NAME_WIN32, name.as_mut_ptr(), &mut len) != 0
            && is_claude_image(&String::from_utf16_lossy(&name[..len as usize]))
            && GetProcessTimes(h, &mut created, &mut exited, &mut kernel, &mut user) != 0
            && same_start(proc_start, (u64::from(created.dwHighDateTime) << 32) | u64::from(created.dwLowDateTime));
        CloseHandle(h);
        ok
    }
}

/// Off Windows the record's `procStart` is `ps -o lstart= -p <pid>` run by Claude Code with `LC_ALL=C TZ=UTC`
/// ("Wed Oct 14 16:54:12 2026"): its start second, UTC. Another format: None.
#[cfg_attr(windows, allow(dead_code))]
fn lstart_secs(s: &str) -> Option<u64> {
    let s = s.split_whitespace().collect::<Vec<_>>().join(" "); // ps pads a one-digit day: "Oct  4"
    let t = chrono::NaiveDateTime::parse_from_str(&s, "%a %b %e %H:%M:%S %Y").ok()?;
    u64::try_from(t.and_utc().timestamp()).ok()
}

/// `procStart` (lstart) against the process's start time, seconds since the epoch: a mismatch means the pid was
/// reused. No or unparseable `procStart`: trust the name check alone. 1 s of slack for rounding.
#[cfg_attr(windows, allow(dead_code))]
fn same_lstart(proc_start: Option<&str>, started: u64) -> bool {
    proc_start.and_then(lstart_secs).is_none_or(|s| s.abs_diff(started) <= 1)
}

/// Whether `pid` is a running Claude Code started at `proc_start`: a one-pid sysinfo refresh, no snapshot.
#[cfg(not(windows))]
pub fn alive(pid: u32, proc_start: Option<&str>) -> bool {
    let mut sys = System::new();
    let pid = Pid::from_u32(pid);
    sys.refresh_processes_specifics(ProcessesToUpdate::Some(&[pid]), true, ProcessRefreshKind::nothing().with_exe(UpdateKind::OnlyIfNotSet));
    sys.process(pid).is_some_and(|p| {
        let image = is_claude_image(&p.name().to_string_lossy()) || p.exe().is_some_and(|e| is_claude_image(&e.to_string_lossy()));
        image && same_lstart(proc_start, p.start_time()) && same_ticks(pid.as_u32(), proc_start)
    })
}

/// Field 22 of a `/proc/<pid>/stat` line, the start time in clock ticks since boot: the 20th field after the
/// command name, which is in parentheses and may hold spaces or parentheses itself (hence the last `)`).
#[cfg_attr(not(target_os = "linux"), allow(dead_code))]
fn stat_starttime(stat: &str) -> Option<u64> {
    stat.rsplit_once(')')?.1.split_whitespace().nth(19)?.parse().ok()
}

/// Linux: the record's `procStart` is that field 22 (verified on v2.1.308), so it is compared exactly, as on
/// Windows. An unreadable stat: the other checks alone.
#[cfg(target_os = "linux")]
fn same_ticks(pid: u32, proc_start: Option<&str>) -> bool {
    std::fs::read_to_string(format!("/proc/{pid}/stat")).ok().as_deref().and_then(stat_starttime).is_none_or(|t| same_start(proc_start, t))
}
#[cfg(not(any(windows, target_os = "linux")))]
fn same_ticks(_pid: u32, _proc_start: Option<&str>) -> bool {
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn claude_image_by_file_name() {
        assert!(is_claude_image(r"C:\Users\x\AppData\Roaming\npm\node_modules\@anthropic-ai\claude-code\bin\claude.exe"));
        assert!(is_claude_image("CLAUDE.EXE"));
        assert!(!is_claude_image(r"C:\x\notclaude.exe"));
        assert!(!is_claude_image(r"C:\claude.exe\node.exe"));
        assert!(is_claude_image("/opt/homebrew/Caskroom/claude-code/2.1.285/claude"));
        assert!(is_claude_image("claude"));
        assert!(is_claude_image("/Users/x/.local/share/claude/versions/2.1.285"));
        assert!(!is_claude_image("/usr/bin/claudette"));
        assert!(!is_claude_image("/Users/x/versions/2.1.285"));
    }

    #[test]
    fn desktop_image_is_the_app_never_claude_code() {
        assert!(is_desktop_image(r"C:\Program Files\WindowsApps\Claude_6.28899.2.0_x64__pzs8sxrjxfjjc\app\Claude.exe"));
        assert!(is_desktop_image(r"C:\Users\x\AppData\Local\AnthropicClaude\app-0.14.1\claude.exe"));
        assert!(is_desktop_image("/Applications/Claude.app/Contents/MacOS/Claude"));
        // Claude Code, wherever it lives, even the copy the desktop app manages
        assert!(!is_desktop_image(r"C:\Users\x\AppData\Roaming\Claude\claude-code\2.1.328\23e64dd91c09\claude.exe"));
        assert!(!is_desktop_image(r"C:\Users\x\.local\bin\claude.exe"));
        assert!(!is_desktop_image("/Users/x/.local/share/claude/versions/2.1.285"));
        assert!(!is_desktop_image(r"C:\Program Files\WindowsApps\Claude_6.2\app\node.exe"));
        assert!(!is_desktop_image(r"C:\Program Files\WindowsApps\Other_1.0\app\Claude.exe"));
        assert!(!is_desktop_image("/Applications/Claude.app/Contents/Helpers/Claude"));
    }

    #[test]
    fn lstart_guards_pid_reuse() {
        assert_eq!(lstart_secs("Wed Oct 14 16:54:12 2026"), Some(1_791_996_852));
        assert_eq!(lstart_secs("Sun Oct  4 09:05:01 2026"), Some(1_791_104_701), "one-digit day, padded");
        assert!(same_lstart(Some("Wed Oct 14 16:54:12 2026"), 1_791_996_852));
        assert!(same_lstart(Some("Wed Oct 14 16:54:12 2026"), 1_791_996_853), "1 s of slack");
        assert!(!same_lstart(Some("Wed Oct 14 16:54:12 2026"), 1_791_996_900), "same pid, another process");
        assert!(same_lstart(None, 1), "no procStart");
        assert!(same_lstart(Some("134356821919957930"), 1), "unparseable: the name check alone");
    }

    /// Claude Code's own `ps` call against sysinfo's start time, on this test process.
    #[cfg(target_os = "macos")]
    #[test]
    fn lstart_matches_sysinfo_for_a_real_process() {
        let me = std::process::id();
        let out = std::process::Command::new("ps").args(["-o", "lstart=", "-p", &me.to_string()]).env("LC_ALL", "C").env("TZ", "UTC").output().unwrap();
        let lstart = String::from_utf8_lossy(&out.stdout).trim().to_string();
        let mut sys = System::new();
        sys.refresh_processes_specifics(ProcessesToUpdate::Some(&[Pid::from_u32(me)]), true, ProcessRefreshKind::nothing());
        let started = sys.process(Pid::from_u32(me)).unwrap().start_time();
        assert!(lstart_secs(&lstart).is_some(), "parses {lstart:?}");
        assert!(same_lstart(Some(&lstart), started), "{lstart:?} vs {started}");
        assert!(!same_lstart(Some(&lstart), started + 60));
    }

    #[test]
    fn stat_starttime_is_field_22() {
        let stat = "1406261 (claude) S 1406139 1406261 1406139 34817 1406261 4194304 1 2 3 4 5 6 7 8 20 0 18 0 56120425 74 3";
        assert_eq!(stat_starttime(stat), Some(56_120_425));
        assert_eq!(stat_starttime("7 (a) b) c) S 1 7 7 0 -1 0 0 0 0 0 0 0 0 0 20 0 1 0 3489 9"), Some(3489), "a ')' in the name");
        assert_eq!(stat_starttime("7 (claude) S 1 7"), None, "too short");
    }

    /// Claude Code's own procStart (field 22) against /proc, on this test process.
    #[cfg(target_os = "linux")]
    #[test]
    fn ticks_match_proc_for_a_real_process() {
        let me = std::process::id();
        let ticks = stat_starttime(&std::fs::read_to_string("/proc/self/stat").unwrap()).unwrap();
        assert!(same_ticks(me, Some(&ticks.to_string())));
        assert!(!same_ticks(me, Some(&(ticks + 1).to_string())), "same pid, another process");
        assert!(same_ticks(me, None), "no procStart");
        assert!(same_ticks(me, Some("Wed Oct 14 16:54:12 2026")), "lstart: same_lstart's job");
    }

    #[test]
    fn proc_start_guards_pid_reuse() {
        assert!(same_start(Some("134356821919957930"), 134356821919957930));
        assert!(!same_start(Some("134356821919957930"), 134356821919957931), "same pid, another process");
        assert!(same_start(None, 1), "older records have no procStart");
        assert!(same_start(Some("garbage"), 1));
    }

    #[test]
    fn this_test_process_is_not_a_claude_session() {
        assert!(!alive(std::process::id(), None), "not claude.exe");
        assert!(!alive(u32::MAX - 3, None), "no such pid");
    }

    #[test]
    fn memo_rereads_only_when_len_or_mtime_change() {
        let mut m = Memo::new();
        let f = FileStat { path: "a".into(), len: 1, mtime_ms: 1 };
        let mut reads = 0;
        for f in [f.clone(), f.clone(), FileStat { len: 2, ..f.clone() }, FileStat { mtime_ms: 2, len: 2, ..f }] {
            memo(&mut m, &f, || reads += 1);
        }
        assert_eq!(reads, 3);
    }

    #[test]
    fn locate_scans_other_projects_once_per_session() {
        let d = std::env::temp_dir().join(format!("adm-poller-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        let moved = d.join("C--elsewhere");
        std::fs::create_dir_all(moved.join("s1").join("subagents")).unwrap();
        std::fs::write(moved.join("s1.jsonl"), "{}\n").unwrap();
        std::fs::write(moved.join("s1").join("subagents").join("agent-a.jsonl"), "{}\n").unwrap();
        let mut found = HashMap::new();
        let t = Instant::now();
        let (main, subs) = locate(&d, &mut found, "s1", r"C:\moved", t);
        assert_eq!(main.map(|m| m.path), Some(moved.join("s1.jsonl")));
        assert_eq!(subs.len(), 1, "subagents next to the transcript found");
        std::fs::remove_dir_all(&moved).unwrap();
        std::fs::create_dir_all(d.join("C--other")).unwrap();
        std::fs::write(d.join("C--other").join("s1.jsonl"), "{}\n").unwrap();
        assert!(locate(&d, &mut found, "s1", r"C:\moved", t).0.is_none(), "cached path, no second scan");
        assert!(locate(&d, &mut found, "s1", r"C:\moved", t + RESCAN_EVERY).0.is_some(), "file gone: scanned again later");
        let (none, _) = locate(&d, &mut found, "s2", r"C:\x", t);
        assert!(none.is_none() && found["s2"].1.is_none());
        // The transcript is only written at the first prompt: a miss must not stick for the session's life.
        std::fs::write(d.join("C--other").join("s2.jsonl"), "{}\n").unwrap();
        assert!(locate(&d, &mut found, "s2", r"C:\x", t + RESCAN_EVERY / 2).0.is_none(), "miss cached for a while");
        assert!(locate(&d, &mut found, "s2", r"C:\x", t + RESCAN_EVERY).0.is_some(), "then found");
    }
}
