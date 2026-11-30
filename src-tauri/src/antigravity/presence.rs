//! Which conversations a running Antigravity holds open. Each open conversation has `presence/<uuid>.lock`, an
//! empty file its holder keeps locked until it quits (the CLI's `agy`, or the desktop app's `language_server`); the
//! file stays afterwards, unlocked. On Linux the kernel's lock table pairs a file with its holder, on Windows the
//! Restart Manager does (it names the processes that have a file open, without opening it); elsewhere the folder an
//! `agy` runs in decides. The locks are only looked at: taking or testing one could make a starting `agy` fail to
//! lock its own file.
use std::{collections::HashMap, path::Path};

/// A conversation a live `agy` (`pid`) holds open, and the folder it works in.
#[derive(Clone, Debug, PartialEq)]
pub struct Open {
    pub id: String,
    pub pid: u32,
    pub cwd: String,
}

/// A conversation id as it may enter a path: a uuid's 36 hex digits and hyphens.
pub fn valid_id(id: &str) -> bool {
    id.len() == 36 && id.bytes().all(|b| b == b'-' || b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

/// The Antigravity CLI's executable: `agy`, `.exe` or not. Not `antigravity`: on Windows that is the desktop app's
/// window process, which holds no lock.
pub fn is_agy(name: &str) -> bool {
    let name = name.to_ascii_lowercase();
    name.strip_suffix(".exe").unwrap_or(&name) == "agy"
}

/// A process that may hold a presence lock: `agy`, or the desktop app's `language_server` (observed on Windows,
/// `resources/bin/language_server.exe`). Only a holder the lock table names is shown, so another product's language
/// server cannot pass for one.
pub fn is_holder(name: &str) -> bool {
    is_agy(name) || name.to_ascii_lowercase().starts_with("language_server")
}

/// The lock files of `dir` (one level): each conversation id and its file's inode (0 where there is none).
pub fn list(dir: &Path) -> Vec<(String, u64)> {
    let Ok(entries) = std::fs::read_dir(dir) else { return vec![] };
    let mut out: Vec<_> = entries
        .flatten()
        .filter_map(|e| {
            let name = e.file_name().into_string().ok()?;
            let id = name.strip_suffix(".lock").filter(|id| valid_id(id))?.to_string();
            let m = e.metadata().ok().filter(|m| m.is_file())?;
            #[cfg(unix)]
            let ino = std::os::unix::fs::MetadataExt::ino(&m);
            #[cfg(not(unix))]
            let ino = {
                let _ = &m;
                0
            };
            Some((id, ino))
        })
        .collect();
    out.sort();
    out
}

/// A folder as compared between a process cwd and Antigravity's own record: one separator, no trailing one, and on
/// Windows no case.
fn folder_key(p: &str) -> String {
    let p = p.replace('\\', "/");
    let p = p.trim_end_matches('/');
    if cfg!(windows) {
        p.to_lowercase()
    } else {
        p.to_string()
    }
}

/// The holders of exclusive `flock`s in `/proc/locks` text, by inode:
/// `23: FLOCK  ADVISORY  WRITE 256592 00:1e:7073565 0 EOF`.
fn holders(locks: &str) -> HashMap<u64, u32> {
    locks
        .lines()
        .filter_map(|l| {
            let f: Vec<&str> = l.split_whitespace().collect();
            (f.len() >= 6 && f[1] == "FLOCK" && f[3] == "WRITE").then(|| Some((f[5].rsplit(':').next()?.parse().ok()?, f[4].parse().ok()?)))?
        })
        .collect()
}

/// Each lock file's holder from the text of `/proc/locks`: conversation id -> pid.
pub fn held_linux(presence: &[(String, u64)], locks: &str) -> HashMap<String, u32> {
    let by_ino = holders(locks);
    presence.iter().filter_map(|(id, ino)| Some((id.clone(), *by_ino.get(ino)?))).collect()
}

/// Each lock file of `dir`'s holder, from the Restart Manager: conversation id -> pid. One query over every file
/// first (nobody holds any: done), then one per file; a file two processes hold is skipped.
#[cfg(windows)]
pub fn held_windows(dir: &Path, presence: &[(String, u64)]) -> HashMap<String, u32> {
    let path = |id: &str| dir.join(format!("{id}.lock"));
    let all: Vec<_> = presence.iter().map(|(id, _)| path(id)).collect();
    if all.is_empty() || rm::holders(&all).is_empty() {
        return HashMap::new();
    }
    presence
        .iter()
        .filter_map(|(id, _)| match rm::holders(&[path(id)])[..] {
            [pid] => Some((id.clone(), pid)),
            _ => None,
        })
        .collect()
}

#[cfg(windows)]
mod rm {
    use std::{os::windows::ffi::OsStrExt, path::PathBuf};
    use windows_sys::Win32::{Foundation::ERROR_MORE_DATA, System::RestartManager::*};

    /// The pids that have any of `files` open; empty on any failure. Read-only: the session only lists, it never
    /// shuts down or restarts anything.
    pub fn holders(files: &[PathBuf]) -> Vec<u32> {
        let wide: Vec<Vec<u16>> = files.iter().map(|f| f.as_os_str().encode_wide().chain([0]).collect()).collect();
        let ptrs: Vec<*const u16> = wide.iter().map(|w| w.as_ptr()).collect();
        let mut key = [0u16; CCH_RM_SESSION_KEY as usize + 1];
        let mut session = 0u32;
        // SAFETY: every pointer is to a live, NUL-terminated buffer of this frame, `infos` holds `n` entries, and
        // the session is always ended.
        unsafe {
            if RmStartSession(&mut session, 0, key.as_mut_ptr()) != 0 {
                return vec![];
            }
            let mut out = vec![];
            if RmRegisterResources(session, ptrs.len() as u32, ptrs.as_ptr(), 0, std::ptr::null(), 0, std::ptr::null()) == 0 {
                let (mut needed, mut n, mut reasons) = (0u32, 0u32, 0u32);
                let mut infos: Vec<RM_PROCESS_INFO> = vec![];
                // The list can grow between two calls: a few tries.
                for _ in 0..3 {
                    let r = RmGetList(session, &mut needed, &mut n, infos.as_mut_ptr(), &mut reasons);
                    if r == 0 {
                        out = infos[..n as usize].iter().map(|i| i.Process.dwProcessId).collect();
                        break;
                    }
                    if r != ERROR_MORE_DATA {
                        break;
                    }
                    infos = vec![std::mem::zeroed(); needed as usize];
                    n = needed;
                }
            }
            RmEndSession(session);
            out
        }
    }
}

/// The conversations a live Antigravity holds open. `presence`: the lock files (`list`); `held`: each lock's holder,
/// conversation id -> pid (`held_linux`, `held_windows`; None where there is no lock table or it cannot be read);
/// `procs`: the running holder processes as (pid, cwd); `last`: the text of `cache/last_conversations.json`,
/// `{folder: newest conversation id}`.
///
/// With the lock table: a lock file held by one of `procs`, in the folder `last` records for it, else the process
/// cwd. Without it: for each process, the conversation `last` gives for its cwd, when it has a lock file.
pub fn open(presence: &[(String, u64)], held: Option<&HashMap<String, u32>>, procs: &[(u32, String)], last: &str) -> Vec<Open> {
    let last: HashMap<String, String> = serde_json::from_str(last).unwrap_or_default();
    let mut out: Vec<Open> = match held {
        Some(held) => presence
            .iter()
            .filter_map(|(id, _)| {
                let pid = *held.get(id)?;
                let (_, cwd) = procs.iter().find(|(p, _)| *p == pid)?;
                let folder = last.iter().find(|(_, v)| *v == id).map_or(cwd, |(k, _)| k);
                Some(Open { id: id.clone(), pid, cwd: folder.clone() })
            })
            .collect(),
        None => procs
            .iter()
            .filter_map(|(pid, cwd)| {
                let id = last.iter().find(|(k, _)| folder_key(k) == folder_key(cwd)).map(|(_, v)| v)?;
                presence.iter().any(|(p, _)| p == id).then(|| Open { id: id.clone(), pid: *pid, cwd: cwd.clone() })
            })
            .collect(),
    };
    out.sort_by(|a, b| a.id.cmp(&b.id));
    out.dedup_by(|a, b| a.id == b.id);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    const A: &str = "10944192-aad7-4bc0-a136-e5cec942218d";
    const B: &str = "60d1ae18-3ea5-47bb-a316-880310b2100f";
    const LOCKS: &str = "23: FLOCK  ADVISORY  WRITE 256592 00:1e:7073565 0 EOF\n121: FLOCK  ADVISORY  WRITE 273969 00:1e:7074430 0 EOF\n9: POSIX  ADVISORY  READ 1 00:1e:5 0 EOF\n";

    fn both() -> Vec<(String, u64)> {
        vec![(A.into(), 7073565), (B.into(), 7074430)]
    }
    fn last(pairs: &[(&str, &str)]) -> String {
        serde_json::to_string(&pairs.iter().copied().collect::<HashMap<_, _>>()).unwrap()
    }
    fn o(id: &str, pid: u32, cwd: &str) -> Open {
        Open { id: id.into(), pid, cwd: cwd.into() }
    }

    #[test]
    fn a_held_lock_names_its_pid_and_folder() {
        let procs = [(256592, "/w/gmail".to_string()), (273969, "/w/arch".to_string())];
        let got = open(&both(), Some(&held_linux(&both(), LOCKS)), &procs, &last(&[("/w/gmail", A), ("/w/arch", B)]));
        assert_eq!(got, [o(A, 256592, "/w/gmail"), o(B, 273969, "/w/arch")]);
        // the folder Antigravity recorded wins over where the process happens to stand
        let moved = [(256592, "/elsewhere".to_string())];
        assert_eq!(open(&both(), Some(&held_linux(&both(), LOCKS)), &moved, &last(&[("/w/gmail", A)])), [o(A, 256592, "/w/gmail")]);
    }

    #[test]
    fn an_unlocked_file_is_nobody() {
        let procs = [(256592, "/w/gmail".to_string())];
        assert!(open(&[(A.into(), 5)], Some(&held_linux(&[(A.into(), 5)], LOCKS)), &procs, &last(&[("/w/gmail", A)])).is_empty(), "a POSIX read lock is not agy's");
        assert!(open(&[(A.into(), 99)], Some(&held_linux(&[(A.into(), 99)], LOCKS)), &procs, "{}").is_empty(), "no lock on its inode");
        assert!(open(&both(), Some(&held_linux(&both(), LOCKS)), &[(1, "/w/gmail".into())], "{}").is_empty(), "held by a process that is not an agy");
        assert!(open(&both(), Some(&held_linux(&both(), "")), &procs, &last(&[("/w/gmail", A)])).is_empty(), "an empty lock table");
    }

    #[test]
    fn two_agy_in_one_folder_both_show_on_linux() {
        let procs = [(256592, "/w/x".to_string()), (273969, "/w/x".to_string())];
        assert_eq!(open(&both(), Some(&held_linux(&both(), LOCKS)), &procs, &last(&[("/w/x", B)])), [o(A, 256592, "/w/x"), o(B, 273969, "/w/x")]);
    }

    #[test]
    fn without_proc_locks_the_folder_decides() {
        let l = last(&[("/w/arch", B)]);
        assert_eq!(open(&[(B.into(), 0)], None, &[(7, "/w/arch/".into())], &l), [o(B, 7, "/w/arch/")]);
        assert!(open(&[(B.into(), 0)], None, &[(7, "/w/none".into())], &l).is_empty(), "a folder Antigravity never recorded");
        assert!(open(&[(A.into(), 0)], None, &[(7, "/w/arch".into())], &l).is_empty(), "its conversation has no lock file");
        let two = [(7, "/w/arch".to_string()), (8, "/w/arch".to_string())];
        assert_eq!(open(&[(B.into(), 0)], None, &two, &l), [o(B, 7, "/w/arch")], "one scribe per conversation");
    }

    #[test]
    fn bad_names_and_bad_json_are_ignored() {
        assert!(valid_id(A) && !valid_id("../x") && !valid_id(&A.to_uppercase()) && !valid_id(&format!("{A}0")) && !valid_id(""));
        assert!(!is_agy("Antigravity.exe") && !is_holder("Antigravity.exe"), "the desktop app window process holds no lock");
        assert!(is_holder("language_server.exe") && is_holder("agy") && !is_holder("node.exe"));
        assert!(is_agy("agy") && is_agy("AGY.exe") && !is_agy("agy-helper") && !is_agy("opencode"));
        let procs = [(256592, "/w/gmail".to_string())];
        assert_eq!(open(&both(), Some(&held_linux(&both(), LOCKS)), &procs, "not json"), [o(A, 256592, "/w/gmail")], "the process cwd without the record");
        assert!(open(&both(), None, &procs, "[1]").is_empty());
        assert!(holders("x\n1: FLOCK ADVISORY WRITE nope 00:1e:zz 0 EOF\n: \n").is_empty());
    }

    #[test]
    fn list_reads_one_level_only() {
        let dir = std::env::temp_dir().join(format!("adm-agy-presence-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(dir.join(format!("{B}.lock"))).unwrap(); // a folder named like a lock
        for f in [format!("{A}.lock"), "x.lock".into(), format!("{A}.txt")] {
            std::fs::write(dir.join(f), "").unwrap();
        }
        let got = list(&dir);
        assert_eq!(got.iter().map(|(id, _)| id.as_str()).collect::<Vec<_>>(), [A]);
        #[cfg(unix)]
        assert!(got[0].1 > 0);
        assert!(list(&dir.join("missing")).is_empty());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(windows)]
    #[test]
    fn the_restart_manager_names_the_holder() {
        let dir = std::env::temp_dir().join(format!("adm-agy-rm-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        for id in [A, B] {
            std::fs::write(dir.join(format!("{id}.lock")), "").unwrap();
        }
        let held = std::fs::File::open(dir.join(format!("{A}.lock"))).unwrap(); // this process holds A, nobody B
        let got = held_windows(&dir, &list(&dir));
        assert_eq!(got, HashMap::from([(A.to_string(), std::process::id())]));
        drop(held);
        assert!(held_windows(&dir, &list(&dir)).is_empty(), "a closed file has no holder");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
