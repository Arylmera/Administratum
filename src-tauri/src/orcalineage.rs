//! Orca's orchestration links: the session that dispatched each Orca worker, read from Orca's own
//! `orchestration.db` (`dispatch_contexts`), opened read-only. The Orca CLI gives the same rows
//! (`orchestration dispatch-show`) but takes 2 to 30 s a call while Orca is busy; the database answers in
//! milliseconds. The schema is Orca's private one: a database without these columns gives no links and one status
//! warning, never an error.
use crate::{registry, status};
use rusqlite::{params, Connection, OpenFlags, OptionalExtension};
use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    time::{Duration, Instant},
};

/// How a live session is known to Orca, from its process environment: the structured chat it runs in
/// (`ORCA_AGENT_SESSION_ID`) and the terminal (`ORCA_TERMINAL_HANDLE`).
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct OrcaIds {
    pub session: Option<String>,
    pub terminal: Option<String>,
}

impl OrcaIds {
    pub fn is_empty(&self) -> bool {
        self.session.is_none() && self.terminal.is_none()
    }

    /// The terminal to switch to, if any: a chat that Orca's orchestration dispatched carries a `structworker_…`
    /// handle, which names a worker for the lineage and no terminal.
    pub fn open_terminal(&self) -> Option<String> {
        self.terminal.clone().filter(|t| registry::valid_orca_handle(t))
    }

    /// The chat to show, if any.
    pub fn open_chat(&self) -> Option<String> {
        self.session.clone().filter(|c| registry::valid_orca_chat(c))
    }
}

/// The links are read again at most this often (a dispatch can reach a session that already runs).
const EVERY: Duration = Duration::from_secs(5);

/// The newest dispatch that names a creator, for the worker known by `?1` (chat) or `?2` (terminal). Both columns
/// have an index in Orca's schema; `= NULL` never matches, so a missing id rules its arm out.
const CREATOR_SQL: &str = "SELECT creator_orca_session_id, creator_handle FROM dispatch_contexts \
     WHERE (assignee_orca_session_id = ?1 OR assignee_handle = ?2) \
     AND (creator_orca_session_id IS NOT NULL OR creator_handle IS NOT NULL) \
     ORDER BY created_at DESC, rowid DESC LIMIT 1";

/// Orca's data folder: `ORCA_USER_DATA_PATH` when Administratum runs inside Orca, else Electron's default for the
/// app named "orca".
pub fn orca_dir() -> Option<PathBuf> {
    if let Some(p) = std::env::var_os("ORCA_USER_DATA_PATH").filter(|p| !p.is_empty()) {
        return Some(PathBuf::from(p));
    }
    #[cfg(windows)]
    return std::env::var_os("APPDATA").map(|a| PathBuf::from(a).join("orca"));
    #[cfg(target_os = "macos")]
    return std::env::home_dir().map(|h| h.join("Library/Application Support/orca"));
    #[cfg(not(any(windows, target_os = "macos")))]
    return std::env::var_os("XDG_CONFIG_HOME").map(PathBuf::from).or_else(|| std::env::home_dir().map(|h| h.join(".config"))).map(|c| c.join("orca"));
}

/// The database at `path`, read-only (never `immutable`: Orca writes it meanwhile), or None when it is missing or
/// Orca has it closed (no `-wal` beside it: SQLite then never creates a file in Orca's folder).
fn open(path: &Path) -> Option<Connection> {
    let mut wal = path.as_os_str().to_owned();
    wal.push("-wal");
    if !path.is_file() || !Path::new(&wal).is_file() {
        return None;
    }
    let conn = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX).ok()?;
    conn.busy_timeout(Duration::from_millis(200)).ok()?;
    Some(conn)
}

/// The creator of each worker in `workers` (live session id -> its Orca ids), as Orca ids; a session no dispatch
/// names is left out.
pub fn creators(conn: &Connection, workers: &[(String, OrcaIds)]) -> rusqlite::Result<HashMap<String, OrcaIds>> {
    let mut st = conn.prepare_cached(CREATOR_SQL)?;
    let mut out = HashMap::new();
    for (id, ids) in workers.iter().filter(|(_, ids)| !ids.is_empty()) {
        let row = st.query_row(params![ids.session, ids.terminal], |r| Ok(OrcaIds { session: r.get(0)?, terminal: r.get(1)? })).optional()?;
        out.extend(row.map(|c| (id.clone(), c)));
    }
    Ok(out)
}

/// Child session id -> parent session id: each creator matched to the live session that carries its chat id, else
/// its terminal. A creator no live session carries, or a session named as its own creator, gives no link.
pub fn parents(live: &[(String, OrcaIds)], creators: &HashMap<String, OrcaIds>) -> HashMap<String, String> {
    let carrier = |c: &OrcaIds| {
        let by = |pick: fn(&OrcaIds) -> &Option<String>| pick(c).as_ref().and_then(|want| live.iter().find(|(_, ids)| pick(ids).as_ref() == Some(want)));
        by(|i| &i.session).or_else(|| by(|i| &i.terminal)).map(|(id, _)| id.clone())
    };
    creators.iter().filter_map(|(child, c)| Some((child.clone(), carrier(c).filter(|p| p != child)?))).collect()
}

/// The links, read again every `EVERY` or when a session Orca knows appears.
pub struct Lineage {
    path: Option<PathBuf>,
    conn: Option<Connection>,
    read: Option<(Instant, Vec<String>)>,
    links: HashMap<String, String>,
}

impl Lineage {
    pub fn new(path: Option<PathBuf>) -> Self {
        Lineage { path, conn: None, read: None, links: HashMap::new() }
    }

    /// Child -> parent among `live` (session id -> its Orca ids), from Orca's dispatches.
    pub fn parents(&mut self, live: &[(String, OrcaIds)], now: Instant) -> &HashMap<String, String> {
        let known: Vec<String> = live.iter().filter(|(_, ids)| !ids.is_empty()).map(|(id, _)| id.clone()).collect();
        if known.is_empty() {
            self.links.clear();
            return &self.links;
        }
        let due = self.read.as_ref().is_none_or(|(at, seen)| now.saturating_duration_since(*at) >= EVERY || known.iter().any(|k| !seen.contains(k)));
        if due {
            self.read = Some((now, known));
            self.links = self.read_links(live);
        }
        &self.links
    }

    fn read_links(&mut self, live: &[(String, OrcaIds)]) -> HashMap<String, String> {
        if self.conn.is_none() {
            self.conn = self.path.as_deref().and_then(open);
        }
        let Some(conn) = &self.conn else { return HashMap::new() }; // no Orca, or not orchestrated yet
        match creators(conn, live) {
            Ok(c) => {
                status::report_change("orca-lineage", status::State::Ok, "reads Orca's worker links");
                parents(live, &c)
            }
            Err(e) => {
                status::report_change("orca-lineage", status::State::Warn, format!("Orca's orchestration database cannot be read, no worker links: {e}"));
                self.conn = None; // opened again next read: Orca may have replaced the file
                HashMap::new()
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The columns of Orca 1.4's `dispatch_contexts` that the read touches, with its two assignee indexes.
    const SCHEMA: &str = "CREATE TABLE dispatch_contexts (id TEXT PRIMARY KEY, task_id TEXT NOT NULL, assignee_handle TEXT,
        created_at TEXT NOT NULL, creator_handle TEXT, assignee_orca_session_id TEXT, creator_orca_session_id TEXT);
        CREATE INDEX idx_dispatch_assignee_handle ON dispatch_contexts(assignee_handle);
        CREATE INDEX idx_dispatch_assignee_orca_session_id ON dispatch_contexts(assignee_orca_session_id) WHERE assignee_orca_session_id IS NOT NULL;";

    fn ids(session: Option<&str>, terminal: Option<&str>) -> OrcaIds {
        OrcaIds { session: session.map(Into::into), terminal: terminal.map(Into::into) }
    }

    fn db() -> Connection {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(SCHEMA).unwrap();
        c
    }

    fn dispatch(c: &Connection, id: &str, at: &str, assignee: (Option<&str>, Option<&str>), creator: (Option<&str>, Option<&str>)) {
        c.execute(
            "INSERT INTO dispatch_contexts (id, task_id, created_at, assignee_orca_session_id, assignee_handle, creator_orca_session_id, creator_handle) VALUES (?1, 't', ?2, ?3, ?4, ?5, ?6)",
            params![id, at, assignee.0, assignee.1, creator.0, creator.1],
        )
        .unwrap();
    }

    #[test]
    fn a_dispatched_chat_opens_as_a_chat_never_as_a_terminal() {
        let chat = "db689032-1111-4222-8333-444455556666";
        let worker = ids(Some(chat), Some("structworker_4df9"));
        assert_eq!((worker.open_terminal(), worker.open_chat().as_deref()), (None, Some(chat)));
        let term = ids(None, Some("term_4df9"));
        assert_eq!((term.open_terminal().as_deref(), term.open_chat()), (Some("term_4df9"), None));
        assert_eq!(ids(Some("--help"), None).open_chat(), None);
    }

    #[test]
    fn a_chat_worker_is_linked_to_the_chat_that_dispatched_it() {
        let c = db();
        // The rows of the two sessions this feature was built from (Orca 1.4.292, 2026-12-06).
        dispatch(&c, "ctx_ffb1e1ddce5d", "2026-12-06 19:33:04", (Some("db689032"), Some("structworker_4df9")), (Some("ffac7dac"), None));
        let live = [("0fb0732e".to_string(), ids(Some("ffac7dac"), None)), ("f13a2e7e".to_string(), ids(Some("db689032"), None)), ("plain".to_string(), OrcaIds::default())];
        let got = parents(&live, &creators(&c, &live).unwrap());
        assert_eq!(got, HashMap::from([("f13a2e7e".to_string(), "0fb0732e".to_string())]));
    }

    #[test]
    fn a_terminal_worker_is_linked_through_the_handles() {
        let c = db();
        dispatch(&c, "d1", "2026-12-06 10:00:00", (None, Some("term_kid")), (None, Some("term_lead")));
        let live = [("lead".to_string(), ids(None, Some("term_lead"))), ("kid".to_string(), ids(None, Some("term_kid")))];
        assert_eq!(parents(&live, &creators(&c, &live).unwrap()), HashMap::from([("kid".to_string(), "lead".to_string())]));
    }

    #[test]
    fn the_newest_dispatch_wins_and_a_gone_creator_gives_no_link() {
        let c = db();
        dispatch(&c, "old", "2026-12-06 09:00:00", (Some("kid"), None), (Some("first"), None));
        dispatch(&c, "new", "2026-12-06 11:00:00", (Some("kid"), None), (Some("second"), None));
        dispatch(&c, "none", "2026-12-06 12:00:00", (Some("kid"), None), (None, None)); // no creator: never chosen
        let live = [("k".to_string(), ids(Some("kid"), None)), ("a".to_string(), ids(Some("first"), None)), ("b".to_string(), ids(Some("second"), None))];
        assert_eq!(parents(&live, &creators(&c, &live).unwrap()), HashMap::from([("k".to_string(), "b".to_string())]));
        let without = [live[0].clone(), live[1].clone()];
        assert!(parents(&without, &creators(&c, &without).unwrap()).is_empty(), "its creator is not live");
    }

    #[test]
    fn a_session_is_never_its_own_parent() {
        let c = db();
        dispatch(&c, "d", "2026-12-06 10:00:00", (Some("me"), None), (Some("me"), None));
        let live = [("s".to_string(), ids(Some("me"), None))];
        assert!(parents(&live, &creators(&c, &live).unwrap()).is_empty());
    }

    #[test]
    fn the_read_goes_through_the_assignee_indexes() {
        let c = db();
        let plan: Vec<String> = c.prepare(&format!("EXPLAIN QUERY PLAN {CREATOR_SQL}")).unwrap().query_map(params!["a", "b"], |r| r.get(3)).unwrap().map(Result::unwrap).collect();
        let plan = plan.join("; ");
        assert!(plan.contains("idx_dispatch_assignee_orca_session_id") && plan.contains("idx_dispatch_assignee_handle"), "{plan}");
    }

    /// A WAL database file, with Orca's writer connection still open (its `-wal` exists while it is).
    fn file_db(name: &str, sql: &str) -> (PathBuf, Connection) {
        let path = std::env::temp_dir().join(format!("adm-orcalineage-{name}-{}.db", std::process::id()));
        let _ = std::fs::remove_file(&path);
        let c = Connection::open(&path).unwrap();
        c.execute_batch(&format!("PRAGMA journal_mode = WAL; {sql}")).unwrap();
        (path, c)
    }

    #[test]
    fn lineage_reads_the_file_read_only_and_survives_a_changed_schema() {
        let live = [("lead".to_string(), ids(Some("L"), None)), ("kid".to_string(), ids(Some("K"), None))];
        let t0 = Instant::now();
        assert!(Lineage::new(Some(std::env::temp_dir().join("adm-orcalineage-missing.db"))).parents(&live, t0).is_empty(), "no Orca");
        let (path, c) = file_db("ok", SCHEMA);
        dispatch(&c, "d", "2026-12-06 10:00:00", (Some("K"), None), (Some("L"), None));
        let mut l = Lineage::new(Some(path.clone()));
        assert_eq!(l.parents(&live, t0).get("kid").map(String::as_str), Some("lead"));
        assert_eq!(status::entry("orca-lineage").map(|e| e.state), Some(status::State::Ok));
        assert!(l.conn.as_ref().unwrap().execute("DELETE FROM dispatch_contexts", []).is_err(), "the connection cannot write");
        // Within EVERY and no new session: the links are not read again.
        c.execute("DELETE FROM dispatch_contexts", []).unwrap();
        assert_eq!(l.parents(&live, t0 + EVERY / 2).len(), 1);
        assert!(l.parents(&live, t0 + EVERY).is_empty(), "read again after EVERY");
        // A session Orca knows appears: read again at once.
        dispatch(&c, "d2", "2026-12-06 10:01:00", (Some("K"), None), (Some("L"), None));
        assert!(l.parents(&live, t0 + EVERY + EVERY / 2).is_empty(), "same sessions, within EVERY: not read");
        let more = [live[0].clone(), live[1].clone(), ("new".to_string(), ids(Some("N"), None))];
        assert_eq!(l.parents(&more, t0 + EVERY + EVERY / 2).get("kid").map(String::as_str), Some("lead"), "a new session: read at once");
        drop(l);
        drop(c); // Orca, the last to close it, removes its -wal
        assert!(Lineage::new(Some(path.clone())).parents(&live, t0).is_empty(), "Orca closed it (no -wal): not opened");
        assert!(!Path::new(&format!("{}-shm", path.display())).exists(), "and no file created beside it");
        let _ = std::fs::remove_file(path);
        let (old, c) = file_db("old", "CREATE TABLE dispatch_contexts (id TEXT PRIMARY KEY, assignee_handle TEXT);");
        let mut l = Lineage::new(Some(old.clone()));
        assert!(l.parents(&live, t0).is_empty(), "a schema without the columns: no links, no panic");
        assert_eq!(status::entry("orca-lineage").map(|e| e.state), Some(status::State::Warn), "the changed schema is reported");
        assert!(l.conn.is_none(), "and the connection dropped, to be opened again");
        drop((c, l));
        let _ = std::fs::remove_file(old);
    }
}
