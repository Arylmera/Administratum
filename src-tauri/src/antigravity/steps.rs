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

/// The `-wal` file beside the database at `db`: it exists while agy has the database open, and grows as it writes.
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
}
