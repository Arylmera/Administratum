//! I6, the CI verdict after a push: the pure core. Push output parsing, GitHub remote URLs, ref lookup read straight
//! from `.git` (git is never run), the verdict over check-runs and statuses, and the watch state machine with an
//! injected clock. The `gh` CLI sits behind the `Gh` trait: `RealGh` runs it like `orca.rs` runs Orca (arguments
//! straight to the process, `no_window`, candidate paths), tests use a stub. No thread, no timer, no UI here: the
//! watcher thread (`Hub`, `Worker`) owns the clock and calls `Watcher::tick`.

/// First `gh` call after a push (CI needs a moment to register), then one every `POLL_MS`.
pub const FIRST_CALL_MS: i64 = 20_000;
pub const POLL_MS: i64 = 30_000;
/// No check-run and no status this long after the push: the repo has no CI for the branch.
pub const NO_CI_MS: i64 = 180_000;
/// No verdict this long after the push: the watch ends with `timeout`.
pub const CAP_MS: i64 = 30 * 60_000;
pub const MAX_WATCHES: usize = 8;
/// Failed polls in a row that end a watch with `error`.
pub(crate) const MAX_FAILURES: u32 = 3;
/// How long a rate limit pauses every watch when `gh` names no reset time.
pub(crate) const DEFAULT_PAUSE_MS: i64 = 60_000;

mod gh;
mod parse;
mod watcher;
mod worker;

pub use gh::*;
pub use parse::*;
pub use watcher::*;
pub use worker::*;

/// Test doubles shared by `ci` and `ci_main`: the recording `gh` stub and a fake `.git` on disk.
#[cfg(test)]
pub(crate) mod testgh {
    use super::*;
    use std::{cell::RefCell, collections::VecDeque};
    use std::{
        fs,
        path::{Path, PathBuf},
    };

    /// Answers `gh` calls from a script (`default` once it ran dry) and records each call's arguments.
    pub(crate) struct Stub {
        calls: RefCell<Vec<String>>,
        script: RefCell<VecDeque<Result<String, GhError>>>,
        default: Option<Result<String, GhError>>,
    }

    impl Stub {
        pub(crate) fn new(script: Vec<Result<String, GhError>>) -> Self {
            Stub { calls: RefCell::default(), script: RefCell::new(script.into()), default: None }
        }
        /// Every call answered the same way.
        pub(crate) fn always(r: Result<String, GhError>) -> Self {
            Stub { default: Some(r), ..Stub::new(vec![]) }
        }
        pub(crate) fn log(&self) -> Vec<String> {
            self.calls.borrow().clone()
        }
    }

    impl Gh for Stub {
        fn run(&self, args: &[&str]) -> Result<String, GhError> {
            self.calls.borrow_mut().push(args.join(" "));
            self.script.borrow_mut().pop_front().or_else(|| self.default.clone()).expect("an unscripted gh call")
        }
    }

    pub(crate) fn temp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("adm-ci-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    /// A repo at `<d>/repo` on `branch`, remote `origin` -> `url`, with a loose remote ref `(branch, sha)` if given.
    pub(crate) fn repo(d: &Path, branch: &str, url: &str, loose: Option<(&str, &str)>) -> PathBuf {
        let r = d.join("repo");
        fs::create_dir_all(r.join(".git/refs/remotes/origin")).unwrap();
        fs::write(r.join(".git/HEAD"), format!("ref: refs/heads/{branch}\n")).unwrap();
        fs::write(
            r.join(".git/config"),
            format!(
                "[core]\n\tbare = false\n[remote \"origin\"]\n\turl = {url}\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n[branch \"{branch}\"]\n\tremote = origin\n\tmerge = refs/heads/{branch}\n"
            ),
        )
        .unwrap();
        if let Some((b, sha)) = loose {
            let p = r.join(".git/refs/remotes/origin").join(b);
            fs::create_dir_all(p.parent().unwrap()).unwrap();
            fs::write(p, format!("{sha}\n")).unwrap();
        }
        r
    }

    pub(crate) fn origin_head(r: &Path, text: &str) {
        fs::write(r.join(".git/refs/remotes/origin/HEAD"), text).unwrap();
    }
}

#[cfg(test)]
mod fixtures;

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        process::Command,
        time::{Duration, Instant},
    };

    // ---- the bounded run: the test binary stands in for the gh CLI ----

    /// Started with `ADM_FAKE_GH` set (by `fake`), this test plays a fake `gh` and exits; in a normal run the variable
    /// is absent and it does nothing.
    #[test]
    fn fake_gh() {
        use std::io::Write;
        match std::env::var("ADM_FAKE_GH").as_deref() {
            Ok("sleep") => std::thread::sleep(Duration::from_secs(60)),
            Ok("ok") => {
                let _ = std::io::stdout().write_all(b"FAKE-GH-OK\n");
                std::process::exit(0)
            }
            Ok("404") => {
                let _ = std::io::stderr().write_all(b"gh: Not Found (HTTP 404)\n");
                std::process::exit(1)
            }
            _ => {}
        }
    }

    fn fake(mode: &'static str) -> impl Fn(&str) -> Command {
        move |exe| {
            let mut c = Command::new(exe);
            c.args(["--exact", "ci::tests::fake_gh", "--nocapture", "--test-threads=1"]).env("ADM_FAKE_GH", mode);
            c
        }
    }

    fn me() -> String {
        std::env::current_exe().unwrap().to_string_lossy().into_owned()
    }

    #[test]
    fn a_gh_that_hangs_is_killed_and_counts_as_a_failed_call() {
        let started = Instant::now();
        let err = first_of(&[me()], fake("sleep"), Duration::from_millis(400)).unwrap_err();
        assert!(started.elapsed() < Duration::from_secs(5), "returned within the bound, not after the fake's 60 s: {:?}", started.elapsed());
        assert!(matches!(&err, GhError::Other(m) if m.contains("did not answer")), "{err:?}");
        // three such calls in a row end a watch with `error` (Watcher: MAX_FAILURES), as for any other failed call
        assert!(matches!(err, GhError::Other(_)));
    }

    #[test]
    fn the_bounded_run_returns_output_classifies_failures_and_skips_missing_candidates() {
        let nowhere = "this-gh-is-not-installed".to_string();
        assert!(first_of(&[nowhere.clone(), me()], fake("ok"), Duration::from_secs(20)).unwrap().contains("FAKE-GH-OK"));
        assert_eq!(first_of(&[me()], fake("404"), Duration::from_secs(20)).unwrap_err(), GhError::NoAccess);
        assert_eq!(first_of(&[nowhere], fake("ok"), Duration::from_secs(1)).unwrap_err(), GhError::Missing);
        assert_eq!(first_of(&[], fake("ok"), Duration::from_secs(1)).unwrap_err(), GhError::Missing);
    }
}
