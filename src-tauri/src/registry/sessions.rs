//! One pass over ~/.claude/sessions into the roster, merged with the last tick's.
use super::tail::{is_shell_call, Tail};
use super::{Agent, Helper, Session};
use serde::Deserialize;
use std::{collections::HashMap, fs, path::Path};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawRecord {
    pub pid: u32,
    pub session_id: String,
    pub cwd: String,
    pub name: Option<String>,
    pub status: Option<String>,
    pub waiting_for: Option<String>,
    pub status_updated_at: Option<i64>,
    pub bridge_session_id: Option<String>,
    /// Process creation time: on Windows a FILETIME (100 ns ticks since 1601) in decimal; on macOS `ps`'s lstart
    /// in UTC ("Wed Oct 14 16:54:12 2026"). See poller.rs `alive`.
    pub proc_start: Option<String>,
}

/// Keeps each session's newest compaction time across polls (the boundary line soon scrolls out of
/// the transcript tail), and stamps `now_ms` when the context falls by more than 40% with no
/// compaction seen in the last minute (fallback when the marker is missed).
pub fn track_compaction(prev: &[Session], roster: &mut [Session], now_ms: i64) {
    for s in roster.iter_mut() {
        let Some(p) = prev.iter().find(|p| p.id == s.id) else { continue };
        if s.compacted_at > p.compacted_at {
            continue; // a fresh marker
        }
        s.compacted_at = p.compacted_at;
        let dropped = matches!((&p.context, &s.context), (Some(a), Some(b)) if b.tokens * 10 < a.tokens * 6);
        if dropped && p.compacted_at.is_none_or(|t| now_ms - t > 60_000) {
            s.compacted_at = Some(now_ms);
        }
    }
}

/// Keeps the context (its model: the scribe's rank and livery) last read of each session and helper while the tail holds
/// none: one tool result longer than the tail hides every assistant line before it.
pub fn keep_context(prev: &[Session], roster: &mut [Session]) {
    for s in roster.iter_mut() {
        let Some(p) = prev.iter().find(|p| p.id == s.id) else { continue };
        if s.context.is_none() {
            s.context = p.context.clone();
        }
        for h in s.helpers.iter_mut().filter(|h| h.context.is_none()) {
            h.context = p.helpers.iter().find(|q| q.id == h.id).and_then(|q| q.context.clone());
        }
    }
}

pub fn parse_record(text: &str) -> Option<RawRecord> {
    serde_json::from_str(text).ok()
}

/// The project a session belongs to: its folder's name, or for a linked git worktree (an Orca workspace) the main
/// repo's name, so `workspaces/Geneseed/verification-law` counts as Geneseed.
pub fn dept_of(cwd: &str) -> String {
    if let Some(name) = crate::git::worktree_repo(Path::new(cwd)).and_then(|r| r.file_name()?.to_str().map(str::to_string)) {
        return name;
    }
    folder_of(cwd)
}

fn folder_of(cwd: &str) -> String {
    let trimmed = cwd.trim_end_matches(['\\', '/']);
    trimmed.rsplit(['\\', '/']).next().unwrap_or(trimmed).to_string()
}

/// The break-out room's name for a session under the temp folder `root` (std::env::temp_dir()), else None: Claude's
/// scratch `<root>\claude\<encoded project>\…` is "<Project> (scratch)" (the encoded path's last `-` piece: a project
/// named with a `-` keeps only its tail), any other its first folder under `root`, a mkdtemp suffix dropped.
pub fn temp_dept(cwd: &str, root: &str) -> Option<String> {
    let (cwd, root) = (cwd.replace('/', "\\"), root.replace('/', "\\"));
    let root = root.trim_end_matches('\\');
    if !cwd.get(..root.len())?.eq_ignore_ascii_case(root) {
        return None;
    }
    let mut segs = cwd[root.len()..].strip_prefix('\\')?.split('\\').filter(|s| !s.is_empty());
    let first = segs.next()?;
    if first.eq_ignore_ascii_case("claude") {
        if let Some(enc) = segs.next() {
            return Some(format!("{} (scratch)", enc.rsplit('-').next().unwrap_or(enc)));
        }
    }
    // mkdtemp's 6 random characters: alphanumeric, with a digit or both cases (so "build-output" stays whole)
    let random = |t: &str| {
        t.len() == 6
            && t.chars().all(|c| c.is_ascii_alphanumeric())
            && (t.chars().any(|c| c.is_ascii_digit()) || (t.chars().any(|c| c.is_ascii_uppercase()) && t.chars().any(|c| c.is_ascii_lowercase())))
    };
    Some(
        match first.rsplit_once('-') {
            Some((head, tail)) if !head.is_empty() && random(tail) => head,
            _ => first,
        }
        .to_string(),
    )
}

pub fn normalize_status(s: Option<&str>) -> &'static str {
    match s {
        Some("busy") => "busy",
        Some("shell") => "shell",
        Some("waiting") => "waiting",
        _ => "idle",
    }
}

pub struct Scan {
    pub sessions: Vec<Session>,
    pub unreadable_pids: Vec<u32>,
}

/// One pass over `~/.claude/sessions`. A file that fails to parse is reported by the pid in its
/// name (only if that pid is still alive) so the caller can keep that session's last known state
/// (Claude Code may be mid-write) without resurrecting a session whose process already died.
/// `alive(pid, procStart)`; `details(session id, cwd)` gives the transcript tail and active helpers.
pub fn scan(dir: &Path, alive: impl Fn(u32, Option<&str>) -> bool, mut details: impl FnMut(&str, &str) -> (Option<Tail>, Vec<Helper>), mut orca_handle: impl FnMut(u32) -> Option<String>) -> Scan {
    let mut out = Scan { sessions: vec![], unreadable_pids: vec![] };
    let Ok(entries) = fs::read_dir(dir) else { return out };
    let temp_root = std::env::temp_dir().to_string_lossy().into_owned();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|x| x.to_str()) != Some("json") {
            continue;
        }
        let stem_pid = path.file_stem().and_then(|s| s.to_str()).and_then(|s| s.parse::<u32>().ok());
        let Some(rec) = fs::read_to_string(&path).ok().and_then(|t| parse_record(&t)) else {
            if let Some(pid) = stem_pid {
                if alive(pid, None) {
                    out.unreadable_pids.push(pid);
                }
            }
            continue;
        };
        if !alive(rec.pid, rec.proc_start.as_deref()) {
            continue;
        }
        let mut status = normalize_status(rec.status.as_deref()).to_string();
        let (tail, helper_list) = details(&rec.session_id, &rec.cwd);
        // Claude Code 2.1.28x writes "busy" through a shell command too: an unanswered Bash/PowerShell call means "shell".
        if status == "busy" && tail.as_ref().and_then(|t| t.asks.as_deref()).is_some_and(is_shell_call) {
            status = "shell".to_string();
        }
        let background = status == "shell" && tail.as_ref().is_some_and(|t| t.turn_done);
        let compacted = tail.as_ref().and_then(|t| t.compacted_at);
        let limit = tail.as_ref().and_then(|t| t.limit.clone());
        let cache = tail.as_ref().and_then(|t| t.cache.clone());
        let risk = tail.as_ref().and_then(|t| t.risk).filter(|_| status == "waiting").map(str::to_string);
        if background {
            status = "idle".to_string();
        }
        let question = tail.as_ref().and_then(|t| t.question.clone()).filter(|_| status == "idle" && !background);
        let (task, context, title, asks) = tail.map_or_else(|| ("—".to_string(), None, None, None), |t| (t.task, t.context, t.title, t.asks));
        let orca = orca_handle(rec.pid);
        let web = rec.bridge_session_id.map(|id| format!("https://claude.ai/code/{id}"));
        out.sessions.push(Session {
            task,
            title,
            asks: if status == "waiting" { asks } else { None },
            dept: temp_dept(&rec.cwd, &temp_root).unwrap_or_else(|| dept_of(&rec.cwd)),
            temp: temp_dept(&rec.cwd, &temp_root).is_some(),
            name: rec.name.clone().unwrap_or_else(|| folder_of(&rec.cwd)),
            id: rec.session_id,
            pid: rec.pid,
            cwd: rec.cwd,
            waiting_for: if status == "waiting" { rec.waiting_for } else { None },
            since_ms: rec.status_updated_at.unwrap_or(0),
            status,
            helpers: helper_list,
            context,
            orca,
            orca_chat: None,
            bot_items: 0,
            web,
            app: false,
            background,
            compacted_at: compacted,
            question,
            branch: None,
            limit,
            turn: None,
            source: Agent::Claude,
            opencode_request: None,
            opencode_asker: None,
            parent: None,
            tokens_today: None,
            stuck: None,
            room: None,
            same_file: None,
            orca_outcome: None,
            cache,
            risk,
            ci: None,
        });
    }
    out.sessions.sort_by(|a, b| a.name.cmp(&b.name));
    out
}

pub fn merge(prev: &[Session], scan: Scan) -> Vec<Session> {
    let mut out = scan.sessions;
    for pid in scan.unreadable_pids {
        if let Some(p) = prev.iter().find(|s| s.pid == pid) {
            out.push(p.clone());
        }
    }
    out.sort_by(|a, b| a.name.cmp(&b.name));
    out
}

/// Keeps each `parent` (raw, from `fork_parent`) only while that session is live, and seats a child in its
/// root ancestor's department, whatever its own cwd. A chain is followed at most 8 links (a cycle stops there).
pub fn adopt(roster: &mut [Session]) {
    let live: HashMap<String, (Option<String>, String, bool)> = roster.iter().map(|s| (s.id.clone(), (s.parent.clone(), s.dept.clone(), s.temp))).collect();
    for s in roster.iter_mut() {
        s.parent = s.parent.take().filter(|p| live.contains_key(p));
        let mut root = s.parent.clone();
        for _ in 0..8 {
            let Some((Some(up), ..)) = root.as_ref().and_then(|r| live.get(r)) else { break };
            if !live.contains_key(up) {
                break;
            }
            root = Some(up.clone());
        }
        if let Some((_, dept, temp)) = root.and_then(|r| live.get(&r)) {
            (s.dept, s.temp) = (dept.clone(), *temp);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::registry::testutil::*;
    use crate::registry::Context;
    use std::fs;

    const LIVE: &str = r#"{"pid":43976,"sessionId":"63d0cfff","cwd":"C:\\Users\\guill\\Documents\\git\\Geneseed","name":"geneseed-51","status":"waiting","waitingFor":"approve Bash","statusUpdatedAt":1791186419659,"kind":"interactive"}"#;

    #[test]
    fn parse_record_reads_live_fields() {
        let r = parse_record(LIVE).expect("parses");
        assert_eq!(r.pid, 43976);
        assert_eq!(r.session_id, "63d0cfff");
        assert_eq!(r.name.as_deref(), Some("geneseed-51"));
        assert_eq!(r.waiting_for.as_deref(), Some("approve Bash"));
        assert_eq!(r.status_updated_at, Some(1791186419659));
    }

    #[test]
    fn parse_record_rejects_half_written_file() {
        assert!(parse_record(r#"{"pid":43976,"sessionId":"63d0"#).is_none());
    }

    #[test]
    fn dept_is_last_path_segment() {
        assert_eq!(dept_of(r"C:\Users\guill\Documents\git\Terra"), "Terra");
        assert_eq!(dept_of(r"C:\Users\guill\Documents\git\Terra\"), "Terra");
        assert_eq!(dept_of("/home/x/Token-Dashboard"), "Token-Dashboard");
    }

    #[test]
    fn temp_dept_names_the_break_out_room() {
        let root = r"C:\Users\guill\AppData\Local\Temp";
        assert_eq!(temp_dept(r"C:\Users\guill\AppData\Local\Temp\gs-triggers-PV9zh9\out", root).as_deref(), Some("gs-triggers"));
        assert_eq!(temp_dept(r"C:\Users\guill\AppData\Local\Temp\claude\C--Users-guill-Documents-git-Administratum\5704\scratchpad", root).as_deref(), Some("Administratum (scratch)"));
        // no random suffix (no digit, one case): kept whole; separators and case don't matter, nor a trailing slash
        assert_eq!(temp_dept("c:/users/guill/appdata/local/temp/build-output", r"C:\Users\guill\AppData\Local\Temp\").as_deref(), Some("build-output"));
        assert_eq!(temp_dept(r"C:\Users\guill\AppData\Local\Temp\claude", root).as_deref(), Some("claude"));
        assert_eq!(temp_dept(r"C:\Users\guill\Documents\git\Terra", root), None);
        assert_eq!(temp_dept(root, root), None);
        assert_eq!(temp_dept(r"C:\Users\guill\AppData\Local\TempX\a", root), None);
        assert_eq!(temp_dept("/tmp/gs-triggers-a1b2c3/out", "/tmp").as_deref(), Some("gs-triggers"));
    }

    #[test]
    fn unknown_status_is_idle() {
        assert_eq!(normalize_status(Some("busy")), "busy");
        assert_eq!(normalize_status(Some("shell")), "shell");
        assert_eq!(normalize_status(Some("waiting")), "waiting");
        assert_eq!(normalize_status(Some("compacting")), "idle");
        assert_eq!(normalize_status(None), "idle");
    }

    #[test]
    fn scan_sets_title_always_and_asks_only_while_waiting() {
        let d = temp_dir("scan-asks");
        fs::write(d.join("10.json"), record(10, "a", "terra-a", "waiting")).unwrap();
        fs::write(d.join("11.json"), record(11, "b", "terra-b", "busy")).unwrap();
        let t = [r#"{"type":"ai-title","aiTitle":"Fix the card"}"#.to_string(), tool("Bash", "x", r#"{"command":"rm -rf build","description":"Clean"}"#)].join("\n");
        let out = scan(&d, |_, _| true, |_, _| (tail_of(&t), vec![]), |_| None);
        assert_eq!(out.sessions[0].asks.as_deref(), Some("Bash: rm -rf build — Clean"));
        assert_eq!(out.sessions[0].risk.as_deref(), Some("rm -r"), "the risk, read from the raw command, while waiting");
        assert_eq!(out.sessions[0].title.as_deref(), Some("Fix the card"));
        assert_eq!(out.sessions[1].asks, None);
        assert_eq!(out.sessions[1].risk, None, "not waiting: no risk");
        assert_eq!(out.sessions[1].title.as_deref(), Some("Fix the card"));
        assert!(out.sessions.iter().all(|s| s.source == Agent::Claude && s.opencode_request.is_none()));
    }

    fn record(pid: u32, id: &str, name: &str, status: &str) -> String {
        format!(r#"{{"pid":{pid},"sessionId":"{id}","cwd":"C:\\git\\Terra","name":"{name}","status":"{status}","waitingFor":"input needed","statusUpdatedAt":{pid}000}}"#)
    }

    #[test]
    fn scan_keeps_live_skips_dead_and_reports_unreadable() {
        let d = temp_dir("scan");
        fs::write(d.join("10.json"), record(10, "a", "terra-b", "busy")).unwrap();
        fs::write(d.join("11.json"), record(11, "b", "terra-a", "waiting")).unwrap();
        fs::write(d.join("12.json"), record(12, "c", "dead", "idle")).unwrap();
        fs::write(d.join("13.json"), r#"{"pid":13,"sess"#).unwrap();
        fs::write(d.join("10.key"), "not a record").unwrap();
        let out = scan(&d, |pid, _| pid != 12, |id, _| ((id == "a").then(|| tail_of(r#"{"type":"user","message":{"content":"hello"}}"#)).flatten(), vec![]), |_| None);
        let names: Vec<_> = out.sessions.iter().map(|s| s.name.as_str()).collect();
        assert_eq!(names, ["terra-a", "terra-b"]);
        assert_eq!(out.unreadable_pids, [13]);
        let a = &out.sessions[0];
        assert_eq!(a.dept, "Terra");
        assert_eq!(a.waiting_for.as_deref(), Some("input needed"));
        assert_eq!(a.since_ms, 11000);
        assert_eq!(out.sessions[1].task, "“hello”");
        assert_eq!(out.sessions[1].waiting_for, None, "waitingFor only kept while waiting");
    }

    #[test]
    fn scan_of_missing_dir_is_empty() {
        let out = scan(&std::env::temp_dir().join("adm-does-not-exist"), |_, _| true, |_, _| (None, vec![]), |_| None);
        assert!(out.sessions.is_empty() && out.unreadable_pids.is_empty());
    }

    #[test]
    fn scan_skips_unreadable_pid_if_dead() {
        let d = temp_dir("scan-dead-unreadable");
        fs::write(d.join("13.json"), r#"{"pid":13,"sess"#).unwrap();
        let out = scan(&d, |pid, _| pid != 13, |_, _| (None, vec![]), |_| None);
        assert!(out.unreadable_pids.is_empty(), "dead pid's malformed file is not carried forward");
    }

    #[test]
    fn scan_fills_session_context_from_the_same_tail() {
        let d = temp_dir("scan-context");
        fs::write(d.join("10.json"), record(10, "a", "terra-b", "busy")).unwrap();
        let tail = r#"{"type":"assistant","message":{"model":"claude-opus-5-5","usage":{"input_tokens":5,"cache_creation_input_tokens":0,"cache_read_input_tokens":0}}}"#;
        let out = scan(&d, |_, _| true, |_, _| (tail_of(tail), vec![]), |_| None);
        assert_eq!(out.sessions[0].context, Some(Context { tokens: 5, model: "claude-opus-5-5".to_string() }));
    }

    #[test]
    fn merge_keeps_previous_state_for_unreadable_file() {
        let prev = vec![session("x", 13, "busy", 1)];
        let merged = merge(&prev, Scan { sessions: vec![session("y", 10, "idle", 2)], unreadable_pids: vec![13, 99] });
        let ids: Vec<_> = merged.iter().map(|s| s.id.as_str()).collect();
        assert_eq!(ids, ["x", "y"]);
    }

    #[test]
    fn scan_sets_question_only_for_a_foreground_idle_session() {
        let d = temp_dir("scan-question");
        fs::write(d.join("10.json"), record(10, "a", "idle-one", "idle")).unwrap();
        fs::write(d.join("11.json"), record(11, "b", "shell-one", "shell")).unwrap();
        fs::write(d.join("12.json"), record(12, "c", "busy-one", "busy")).unwrap();
        let tail = turn_ending(&["Keep the old names?"]);
        let out = scan(&d, |_, _| true, |_, _| (tail_of(&tail), vec![]), |_| None);
        let q: Vec<_> = out.sessions.iter().map(|s| (s.name.as_str(), s.question.is_some())).collect();
        assert_eq!(q, [("busy-one", false), ("idle-one", true), ("shell-one", false)]);
        assert_eq!(serde_json::to_value(&out.sessions[1]).unwrap()["question"], "Keep the old names?");
    }

    #[test]
    fn scan_turns_finished_shell_into_idle_background() {
        let d = temp_dir("scan-shell-background");
        fs::write(d.join("10.json"), record(10, "a", "terra-b", "shell")).unwrap();
        let out = scan(&d, |_, _| true, |_, _| (tail_of(REAL_SHELL_TAIL), vec![]), |_| None);
        assert_eq!(out.sessions[0].status, "idle");
        assert!(out.sessions[0].background);
    }

    #[test]
    fn scan_fills_orca_handle_and_web_url() {
        let d = temp_dir("scan-orca-web");
        fs::write(d.join("10.json"), r#"{"pid":10,"sessionId":"a","cwd":"C:\\git\\Terra","status":"idle","bridgeSessionId":"session_01abc"}"#).unwrap();
        let out = scan(&d, |_, _| true, |_, _| (None, vec![]), |pid| (pid == 10).then(|| "term_abc-123".to_string()));
        assert_eq!(out.sessions[0].orca.as_deref(), Some("term_abc-123"));
        assert_eq!(out.sessions[0].web.as_deref(), Some("https://claude.ai/code/session_01abc"));
    }

    #[test]
    fn scan_fills_compacted_at_from_the_tail() {
        let d = temp_dir("scan-compact");
        fs::write(d.join("10.json"), record(10, "a", "terra-b", "busy")).unwrap();
        let out = scan(&d, |_, _| true, |_, _| (tail_of(COMPACT_TAIL), vec![]), |_| None);
        assert_eq!(out.sessions[0].compacted_at, Some(1775844528679));
    }

    #[test]
    fn track_compaction_carries_marker_and_falls_back_to_a_token_drop() {
        // the marker scrolled out of the tail: keep the last one seen
        let mut r = vec![with_ctx("a", 500_000, None)];
        track_compaction(&[with_ctx("a", 500_000, Some(7))], &mut r, 1_000_000);
        assert_eq!(r[0].compacted_at, Some(7));
        // no marker, context fell by more than 40%: stamp now
        let mut r = vec![with_ctx("a", 200_000, None)];
        track_compaction(&[with_ctx("a", 500_000, None)], &mut r, 1_000_000);
        assert_eq!(r[0].compacted_at, Some(1_000_000));
        // a 30% drop is just noise
        let mut r = vec![with_ctx("a", 350_000, None)];
        track_compaction(&[with_ctx("a", 500_000, None)], &mut r, 1_000_000);
        assert_eq!(r[0].compacted_at, None);
        // a fresh marker wins over the drop (no second stamp)
        let mut r = vec![with_ctx("a", 50_000, Some(990_000))];
        track_compaction(&[with_ctx("a", 500_000, Some(7))], &mut r, 1_000_000);
        assert_eq!(r[0].compacted_at, Some(990_000));
        // marker seen first, the drop lands a few polls later: same compaction, not a new one
        let mut r = vec![with_ctx("a", 50_000, Some(990_000))];
        track_compaction(&[with_ctx("a", 500_000, Some(990_000))], &mut r, 1_000_000);
        assert_eq!(r[0].compacted_at, Some(990_000));
    }

    #[test]
    fn a_model_once_known_stays_when_a_long_result_pushes_it_out_of_the_tail() {
        let helper = |ctx: bool| crate::registry::Helper { id: "h".into(), kind: "Explore".into(), task: "t".into(), model: None, context: ctx.then(|| with_ctx("a", 9, None).context.unwrap()) };
        let known = Session { helpers: vec![helper(true)], ..with_ctx("a", 500_000, None) };
        let mut r = vec![Session { context: None, helpers: vec![helper(false)], ..known.clone() }, Session { context: None, ..with_ctx("new", 1, None) }];
        keep_context(std::slice::from_ref(&known), &mut r);
        assert_eq!((&r[0].context, &r[0].helpers[0].context), (&known.context, &known.helpers[0].context));
        assert_eq!(r[1].context, None, "another session's is never borrowed");
        // a newer one always wins
        let mut r = vec![with_ctx("a", 20, None)];
        keep_context(&[known], &mut r);
        assert_eq!(r[0].context.as_ref().unwrap().tokens, 20);
    }

    #[test]
    fn adopt_keeps_live_parents_and_seats_children_with_their_root() {
        let s = |id: &str, parent: Option<&str>, dept: &str| Session { parent: parent.map(Into::into), dept: dept.into(), ..crate::registry::tests_session(id) };
        let mut roster =
            [s("root", None, "Geneseed"), s("kid", Some("root"), "kid-tree"), s("grand", Some("kid"), "x"), s("orphan", Some("gone"), "Terra"), s("a", Some("b"), "A"), s("b", Some("a"), "B")];
        adopt(&mut roster);
        let got: Vec<_> = roster.iter().map(|s| (s.id.as_str(), s.parent.as_deref(), s.dept.as_str())).collect();
        assert_eq!(got, [("root", None, "Geneseed"), ("kid", Some("root"), "Geneseed"), ("grand", Some("kid"), "Geneseed"), ("orphan", None, "Terra"), ("a", Some("b"), "B"), ("b", Some("a"), "A")]);
    }
}
