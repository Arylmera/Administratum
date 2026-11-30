//! The one read of a conversation's database (`conversations/<uuid>.db`): the status of its newest step, which
//! says what the transcript cannot (it only holds finished steps): the step waits on a permission, or runs. An
//! integer column; the protobuf columns are never touched.
use rusqlite::{Connection, OpenFlags, OptionalExtension};
use std::{
    path::{Path, PathBuf},
    time::Duration,
};

/// `CORTEX_STEP_STATUS_WAITING`: the status of a tool step while its permission prompt is up (observed on 1.5.19,
/// with 3 done and 7 error).
pub const WAITING: i64 = 9;
/// A tool step that runs, and a model response being generated.
pub const RUNNING: i64 = 2;
pub const GENERATING: i64 = 8;

/// The status of the newest step of the database at `db`. None when it cannot be said: no `-wal` beside it (agy
/// does not have it open, and a read-only open of a closed WAL database would create `-wal` and `-shm` in
/// Antigravity's folder: never opened then), a busy or foreign database, no step.
pub fn newest(db: &Path) -> Option<i64> {
    if !db.is_file() || !wal_of(db).is_file() {
        return None;
    }
    // Read-only, never `immutable` (agy writes it meanwhile); one statement in its own short transaction.
    let newest = || -> rusqlite::Result<Option<i64>> {
        let conn = Connection::open_with_flags(db, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX)?;
        conn.busy_timeout(Duration::from_millis(200))?;
        conn.query_row("SELECT status FROM steps ORDER BY idx DESC LIMIT 1", [], |r| r.get(0)).optional()
    };
    newest().ok().flatten()
}

/// The folder the conversation `id` works in, from `conversation_summaries.db` (`summaries`): the first of its
/// `workspace_uris`, a JSON list of `file:` URIs. The desktop app records it nowhere else, and keeps the database
/// closed between writes (no `-wal`, unlike the CLI's). With a `-wal`: read as `newest` reads. Without one: opened
/// `immutable`, which creates no `-wal` or `-shm` (nothing is pending in a log then); a write that starts meanwhile
/// can only fail this read (None, asked again when the transcript changes), never touch Antigravity's file.
pub fn workspace(summaries: &Path, id: &str) -> Option<String> {
    if !summaries.is_file() {
        return None;
    }
    let live = wal_of(summaries).is_file();
    let uris = || -> rusqlite::Result<Option<String>> {
        let flags = OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX;
        let conn = if live { Connection::open_with_flags(summaries, flags)? } else { Connection::open_with_flags(immutable_uri(summaries), flags | OpenFlags::SQLITE_OPEN_URI)? };
        conn.busy_timeout(Duration::from_millis(200))?;
        conn.query_row("SELECT workspace_uris FROM conversation_summaries WHERE conversation_id = ?1", [id], |r| r.get(0)).optional()
    };
    let list: Vec<String> = serde_json::from_str(&uris().ok().flatten()?).ok()?;
    list.iter().find_map(|u| folder_of_uri(u))
}

/// The `file:` URI that opens `db` as an immutable database: `/` separators, a drive path behind a `/`, and the
/// characters a URI gives a meaning (`%`, `?`, `#`) or SQLite would trip on escaped.
fn immutable_uri(db: &Path) -> String {
    let path = db.to_string_lossy().replace('\\', "/");
    let mut out = String::from("file:");
    if !path.starts_with('/') {
        out.push('/');
    }
    for c in path.chars() {
        match c {
            '%' | '?' | '#' | ' ' => out.push_str(&format!("%{:02X}", c as u32)),
            c => out.push(c),
        }
    }
    out + "?immutable=1"
}

/// A `file:` URI as a path:`file:///c%3A/Users/x` -> `c:/Users/x`, `file:///home/x` -> `/home/x`. None for another
/// scheme or a bad escape.
fn folder_of_uri(uri: &str) -> Option<String> {
    let rest = uri.strip_prefix("file://")?;
    let bytes = rest.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            let hex = std::str::from_utf8(bytes.get(i + 1..i + 3)?).ok()?;
            out.push(u8::from_str_radix(hex, 16).ok()?);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    let path = String::from_utf8(out).ok()?;
    // `/c:/x` is a Windows drive path: its leading slash goes.
    let drive = path.len() >= 3 && path.as_bytes()[0] == b'/' && path.as_bytes()[1].is_ascii_alphabetic() && path.as_bytes()[2] == b':';
    let path = if drive { path[1..].to_string() } else { path };
    (!path.is_empty() && path != "/").then_some(path)
}

/// The `-wal` file beside the database at `db`:it exists while agy has the database open, and grows as it writes.
pub fn wal_of(db: &Path) -> PathBuf {
    let mut wal = db.as_os_str().to_owned();
    wal.push("-wal");
    PathBuf::from(wal)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn dir(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("adm-agy-steps-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }
    /// A WAL database as agy keeps it: the returned writer holds it open, so its `-wal` exists.
    fn writer(path: &Path, schema: &str) -> Connection {
        let c = Connection::open(path).unwrap();
        c.pragma_update(None, "journal_mode", "WAL").unwrap();
        c.execute_batch(schema).unwrap();
        c
    }
    fn step(c: &Connection, idx: i64, kind: i64, status: i64) {
        c.execute("INSERT OR REPLACE INTO steps (idx, step_type, status) VALUES (?1, ?2, ?3)", [idx, kind, status]).unwrap();
    }
    fn listing(d: &Path) -> Vec<String> {
        let mut v: Vec<_> = std::fs::read_dir(d).unwrap().flatten().map(|e| e.file_name().to_string_lossy().into_owned()).collect();
        v.sort();
        v
    }
    const SCHEMA: &str = include_str!("testdata/steps.sql");

    #[test]
    fn the_newest_step_decides() {
        let d = dir("newest");
        let db = d.join("c.db");
        let w = writer(&db, SCHEMA);
        for (idx, kind, status) in [(0, 14, 3), (1, 15, 3), (2, 132, WAITING)] {
            step(&w, idx, kind, status);
        }
        assert_eq!(newest(&db), Some(WAITING), "the tool step waits for its permission");
        step(&w, 2, 132, 3);
        assert_eq!(newest(&db), Some(3), "allowed and done");
        step(&w, 2, 132, WAITING);
        step(&w, 3, 132, 2);
        assert_eq!(newest(&db), Some(RUNNING), "an older waiting step under a running one");
        drop(w);
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn an_empty_or_foreign_database_says_nothing() {
        let d = dir("foreign");
        let (empty, foreign) = (d.join("empty.db"), d.join("foreign.db"));
        let (a, b) = (writer(&empty, SCHEMA), writer(&foreign, "CREATE TABLE other (x);"));
        assert_eq!((newest(&empty), newest(&foreign), newest(&d.join("missing.db"))), (None, None, None));
        std::fs::write(d.join("junk.db"), "not a database").unwrap();
        std::fs::write(d.join("junk.db-wal"), "").unwrap();
        assert_eq!(newest(&d.join("junk.db")), None);
        drop((a, b));
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn a_closed_database_is_not_opened() {
        let d = dir("closed");
        let db = d.join("c.db");
        let w = writer(&db, SCHEMA);
        step(&w, 0, 132, WAITING);
        assert_eq!(newest(&db), Some(WAITING));
        drop(w); // agy quits: the last connection checkpoints and removes the -wal
        let before = listing(&d);
        assert_eq!(before, ["c.db"], "no sidecar left by the writer");
        assert_eq!(newest(&db), None, "not read without its -wal");
        assert_eq!(listing(&d), before, "and nothing created in Antigravity's folder");
        let _ = std::fs::remove_dir_all(&d);
    }

    // The columns read, of the observed `conversation_summaries` table (desktop app 2.36.0).
    const SUMMARIES: &str = "CREATE TABLE conversation_summaries (conversation_id TEXT PRIMARY KEY, title TEXT, workspace_uris TEXT, status TEXT);";
    const ID: &str = "24f5e20f-5612-4b8f-ad16-1251f5aa66e4";

    #[test]
    fn the_workspace_comes_from_the_summary_row() {
        let d = dir("workspace");
        let db = d.join("conversation_summaries.db");
        let w = writer(&db, SUMMARIES);
        let row = |uris: &str| w.execute("INSERT OR REPLACE INTO conversation_summaries VALUES (?1, 't', ?2, 'CASCADE_RUN_STATUS_RUNNING')", [ID, uris]).unwrap();
        row(r#"["file:///c%3A/Users/guill/Documents/git/Administratum"]"#);
        assert_eq!(workspace(&db, ID).as_deref(), Some("c:/Users/guill/Documents/git/Administratum"));
        row(r#"["file:///home/x/git/My%20Repo"]"#);
        assert_eq!(workspace(&db, ID).as_deref(), Some("/home/x/git/My Repo"));
        row(r#"["vscode-remote://x/y", "file:///C:/w"]"#);
        assert_eq!(workspace(&db, ID).as_deref(), Some("C:/w"), "the first file: URI");
        for bad in ["[]", "not json", r#"["file:///%zz"]"#, r#"["file:///"]"#] {
            row(bad);
            assert_eq!(workspace(&db, ID), None, "{bad}");
        }
        assert_eq!(workspace(&db, "00000000-0000-0000-0000-000000000000"), None, "no row");
        row(r#"["file:///c%3A/w%20x"]"#);
        drop(w);
        assert_eq!(listing(&d), ["conversation_summaries.db"], "the app closed it: no -wal");
        assert_eq!(workspace(&db, ID).as_deref(), Some("c:/w x"), "still read, as an immutable database");
        assert_eq!(listing(&d), ["conversation_summaries.db"], "and nothing created in Antigravity's folder");
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn an_immutable_uri_survives_odd_folders() {
        let d = dir("odd #1 50%");
        let db = d.join("conversation_summaries.db");
        let w = writer(&db, SUMMARIES);
        w.execute("INSERT INTO conversation_summaries VALUES (?1, 't', ?2, 'x')", [ID, r#"["file:///w"]"#]).unwrap();
        drop(w);
        assert_eq!(workspace(&db, ID).as_deref(), Some("/w"));
        assert_eq!(listing(&d), ["conversation_summaries.db"]);
        let _ = std::fs::remove_dir_all(&d);
    }
}
