use crate::{no_window, registry};
use serde_json::Value;
use std::{
    io::Read,
    process::{Command, Output, Stdio},
    sync::{
        mpsc::{channel, Receiver},
        Mutex,
    },
    time::{Duration, Instant},
};

// ---- the verdict ------------------------------------------------------------------------------------------------

#[derive(Clone, Debug, PartialEq)]
pub enum Verdict {
    /// No check-run and no status.
    NoCi,
    Running,
    /// One check failed; its name.
    Fail(String),
    /// Every check passed (a watch still waits for a second poll with the same checks).
    Pass,
}

/// One reading of a commit's checks.
#[derive(Clone, Debug, PartialEq)]
pub struct Snapshot {
    pub verdict: Verdict,
    pub done: u32,
    pub total: u32,
    /// Every check, as `run:<name>` / `status:<context>`, sorted: two polls saw "the same set" when these are equal.
    pub ids: Vec<String>,
}

enum Outcome {
    Pending,
    Ok,
    Bad,
}

fn run_outcome(r: &Value) -> Outcome {
    if r["status"] != "completed" {
        return Outcome::Pending;
    }
    match r["conclusion"].as_str() {
        Some("failure" | "timed_out" | "cancelled" | "action_required" | "startup_failure") => Outcome::Bad,
        Some("success" | "neutral" | "skipped") => Outcome::Ok,
        // `stale`, or a conclusion this app does not know: no pass is claimed, the check stays pending (amber)
        _ => Outcome::Pending,
    }
}

fn status_outcome(s: &Value) -> Outcome {
    match s["state"].as_str() {
        Some("success") => Outcome::Ok,
        Some("failure" | "error") => Outcome::Bad,
        _ => Outcome::Pending,
    }
}

/// The verdict over `gh api .../check-runs` and `.../status` output of one commit: fail as soon as any check is
/// completed badly, pass when every check passed, running otherwise. Err when either is no JSON of the expected shape.
pub fn evaluate(check_runs: &str, status: &str) -> Result<Snapshot, String> {
    let runs: Value = serde_json::from_str(check_runs).map_err(|_| "check-runs: not JSON".to_string())?;
    let stat: Value = serde_json::from_str(status).map_err(|_| "status: not JSON".to_string())?;
    let runs_total = runs["total_count"].as_u64();
    let runs = runs["check_runs"].as_array().ok_or("check-runs: no check_runs list")?;
    // the combined `state` of a commit with no statuses is "pending": only the list is read
    let stats_total = stat["total_count"].as_u64();
    let stats = stat["statuses"].as_array().ok_or("status: no statuses list")?;
    // one page only (`per_page=100`, and the status list's own default): checks beyond it were not seen
    let unseen = runs_total.map_or(0, |n| n.saturating_sub(runs.len() as u64)) + stats_total.map_or(0, |n| n.saturating_sub(stats.len() as u64));
    let all = runs.iter().map(|r| ("run", r["name"].as_str(), run_outcome(r))).chain(stats.iter().map(|s| ("status", s["context"].as_str(), status_outcome(s))));
    let (mut ids, mut done, mut failed) = (vec![], 0, None);
    for (kind, name, outcome) in all {
        match outcome {
            Outcome::Ok => done += 1,
            Outcome::Bad => {
                done += 1;
                failed.get_or_insert_with(|| registry::clip(name.filter(|n| !n.is_empty()).unwrap_or("check")));
            }
            Outcome::Pending => {}
        }
        ids.push(format!("{kind}:{}", name.unwrap_or("")));
    }
    ids.sort();
    let total = ids.len() as u32 + unseen.min(u32::MAX as u64 / 2) as u32;
    let verdict = match failed {
        Some(check) => Verdict::Fail(check),
        None if total == 0 => Verdict::NoCi,
        // an incomplete set never passes: `total` counts what was not returned, so `done` stays below it
        None if done == total => Verdict::Pass,
        None => Verdict::Running,
    };
    Ok(Snapshot { verdict, done, total, ids })
}

// ---- gh ---------------------------------------------------------------------------------------------------------

/// Why a `gh` call gave nothing.
#[derive(Clone, Debug, PartialEq)]
pub enum GhError {
    /// `gh` is not installed (no candidate started).
    Missing,
    NotLoggedIn,
    /// 403 or 404: the login has no access to the repository.
    NoAccess,
    /// A rate limit; the reset time (epoch seconds) when `gh` printed it.
    RateLimit(Option<i64>),
    Other(String),
}

/// `gh <args>` and its standard output. Arguments go straight to the process, never through a shell.
pub trait Gh {
    fn run(&self, args: &[&str]) -> Result<String, GhError>;
}

/// What `gh` printed on failure, as an error. The API's own words (`HTTP 404`, `rate limit`) come through stderr.
pub fn classify_failure(code: Option<i32>, stderr: &str) -> GhError {
    let t = stderr.to_ascii_lowercase();
    if t.contains("rate limit") || t.contains("http 429") {
        let reset = t.split("x-ratelimit-reset:").nth(1).and_then(|r| r.split_whitespace().next()).and_then(|n| n.parse().ok());
        GhError::RateLimit(reset)
    } else if code == Some(4) || t.contains("http 401") || t.contains("gh auth login") || t.contains("not logged in") {
        GhError::NotLoggedIn
    } else if t.contains("http 403") || t.contains("http 404") {
        GhError::NoAccess
    } else {
        GhError::Other(registry::clip(stderr.lines().next().unwrap_or("gh failed").trim()))
    }
}

/// Where to look for `gh`: on PATH first, then the known install paths (an app started from Finder or the Dock does
/// not get the shell's PATH).
fn candidates() -> Vec<String> {
    let mut c = vec!["gh".to_string()];
    #[cfg(windows)]
    for var in ["ProgramFiles", "ProgramW6432", "ProgramFiles(x86)"] {
        c.extend(std::env::var(var).map(|p| format!("{p}\\GitHub CLI\\gh.exe")));
    }
    #[cfg(windows)]
    c.extend(std::env::var("LOCALAPPDATA").map(|l| format!("{l}\\Programs\\GitHub CLI\\gh.exe")));
    #[cfg(target_os = "macos")]
    c.extend(["/opt/homebrew/bin/gh", "/usr/local/bin/gh", "/opt/local/bin/gh"].map(String::from));
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        c.extend(["/usr/bin/gh", "/usr/local/bin/gh", "/snap/bin/gh"].map(String::from));
        c.extend(std::env::home_dir().map(|h| h.join(".local/bin/gh").to_string_lossy().into_owned()));
    }
    c
}

/// Calls are serialized, app-wide: one `gh` process at a time.
static RUNNING: Mutex<()> = Mutex::new(());

/// The real `gh`: the user's own login, no token read or kept by the app.
pub struct RealGh;

/// A `gh` call that has not ended after this long is killed and counts as a failed call.
const TIMEOUT: Duration = Duration::from_secs(20);
/// The most one pipe is read for: the check-runs of a commit are far smaller, and a runaway must not fill memory.
const MAX_OUTPUT: u64 = 1 << 20;

/// Why one candidate gave nothing.
enum Fail {
    NotStarted,
    TimedOut,
    Io(String),
}

/// The bytes of one pipe (up to `MAX_OUTPUT`), sent when it closes.
fn drain<R: Read + Send + 'static>(pipe: Option<R>) -> Receiver<Vec<u8>> {
    let (tx, rx) = channel();
    std::thread::spawn(move || {
        let mut buf = vec![];
        if let Some(p) = pipe {
            let _ = p.take(MAX_OUTPUT).read_to_end(&mut buf);
        }
        let _ = tx.send(buf);
    });
    rx
}

/// `cmd` run to its end with stdin closed, killed when it has not ended after `limit`. Output goes through pipes read
/// on their own threads (a full pipe would stall the child); a pipe a grandchild keeps open is given up on shortly
/// after the child ends.
fn run_bounded(mut cmd: Command, limit: Duration) -> Result<Output, Fail> {
    cmd.stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
    let mut child = cmd.spawn().map_err(|_| Fail::NotStarted)?;
    let (out, err) = (drain(child.stdout.take()), drain(child.stderr.take()));
    let deadline = Instant::now() + limit;
    let status = loop {
        match child.try_wait() {
            Ok(Some(s)) => break s,
            Ok(None) if Instant::now() >= deadline => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(Fail::TimedOut);
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(15)),
            Err(e) => return Err(Fail::Io(e.to_string())),
        }
    };
    let grab = |rx: Receiver<Vec<u8>>| rx.recv_timeout(Duration::from_millis(300)).unwrap_or_default();
    Ok(Output { status, stdout: grab(out), stderr: grab(err) })
}

/// `build(exe)` for each of `exes` in turn until one starts, within `limit`. A timeout is a failed call
/// (`GhError::Other`, which the watch counts toward its 3 failures), and the next candidate is not tried.
pub(super) fn first_of(exes: &[String], build: impl Fn(&str) -> Command, limit: Duration) -> Result<String, GhError> {
    for exe in exes {
        return match run_bounded(build(exe), limit) {
            Ok(out) if out.status.success() => Ok(String::from_utf8_lossy(&out.stdout).into_owned()),
            Ok(out) => Err(classify_failure(out.status.code(), &String::from_utf8_lossy(&out.stderr))),
            Err(Fail::NotStarted) => continue,
            Err(Fail::TimedOut) => Err(GhError::Other(format!("gh did not answer in {} s", limit.as_secs_f32()))),
            Err(Fail::Io(e)) => Err(GhError::Other(registry::clip(&e))),
        };
    }
    Err(GhError::Missing)
}

impl Gh for RealGh {
    fn run(&self, args: &[&str]) -> Result<String, GhError> {
        let _one_at_a_time = crate::lock(&RUNNING);
        first_of(
            &candidates(),
            |exe| {
                let mut cmd = no_window(Command::new(exe));
                cmd.args(args).env("GH_PROMPT_DISABLED", "1");
                cmd
            },
            TIMEOUT,
        )
    }
}

/// What `gh auth status` says, for the Settings line under the switch.
#[derive(Debug, PartialEq)]
pub enum GhAuth {
    Ready,
    NotFound,
    NotLoggedIn,
}

pub fn auth_status(gh: &dyn Gh) -> GhAuth {
    match gh.run(&["auth", "status"]) {
        Ok(_) => GhAuth::Ready,
        Err(GhError::Missing) => GhAuth::NotFound,
        Err(_) => GhAuth::NotLoggedIn,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ci::{fixtures::*, testgh::*};
    use serde_json::json;

    const NONE: &[(&str, &str)] = &[];

    fn verdict(r: Runs, s: &[(&str, &str)]) -> (Verdict, u32, u32) {
        let snap = evaluate(&runs(r), &statuses(s)).unwrap();
        (snap.verdict, snap.done, snap.total)
    }

    #[test]
    fn pass_when_every_check_passed() {
        assert_eq!(verdict(&[ok("build"), ok("lint")], NONE), (Verdict::Pass, 2, 2));
    }

    #[test]
    fn a_failed_check_fails_at_once_even_while_others_run() {
        let r = [("build", "completed", Some("failure")), ("e2e", "in_progress", None), ("lint", "queued", None)];
        assert_eq!(verdict(&r, NONE), (Verdict::Fail("build".into()), 1, 3));
        for c in ["failure", "timed_out", "cancelled", "action_required", "startup_failure"] {
            assert_eq!(verdict(&[("x", "completed", Some(c))], NONE).0, Verdict::Fail("x".into()), "{c}");
        }
    }

    #[test]
    fn running_counts_done_over_total() {
        let r = [ok("a"), ("b", "in_progress", None), ("c", "queued", None), ("d", "completed", Some("neutral")), ("e", "waiting", None)];
        assert_eq!(verdict(&r, NONE), (Verdict::Running, 2, 5));
    }

    #[test]
    fn no_ci_is_no_check_run_and_no_status() {
        assert_eq!(verdict(&[], NONE), (Verdict::NoCi, 0, 0), "the combined state is `pending` here: it must not read as a status");
    }

    #[test]
    fn statuses_alone_decide() {
        assert_eq!(verdict(&[], &[("ci/jenkins", "success"), ("ci/lint", "success")]), (Verdict::Pass, 2, 2));
        assert_eq!(verdict(&[], &[("ci/jenkins", "pending")]), (Verdict::Running, 0, 1));
        assert_eq!(verdict(&[], &[("ci/jenkins", "failure")]).0, Verdict::Fail("ci/jenkins".into()));
        assert_eq!(verdict(&[], &[("ci/jenkins", "error")]).0, Verdict::Fail("ci/jenkins".into()));
    }

    #[test]
    fn check_runs_and_statuses_mix() {
        assert_eq!(verdict(&[ok("build")], &[("ci/x", "success")]), (Verdict::Pass, 2, 2));
        assert_eq!(verdict(&[ok("build")], &[("ci/x", "pending")]), (Verdict::Running, 1, 2), "a pending status holds the verdict");
        assert_eq!(verdict(&[ok("build")], &[("ci/x", "failure")]).0, Verdict::Fail("ci/x".into()));
        let failed = [("build", "completed", Some("failure"))];
        assert_eq!(verdict(&failed, &[("ci/x", "failure")]).0, Verdict::Fail("build".into()), "the first failed check is named");
    }

    #[test]
    fn a_skipped_or_neutral_check_counts_as_passed() {
        let r = [ok("build"), ("deploy", "completed", Some("skipped")), ("note", "completed", Some("neutral"))];
        assert_eq!(verdict(&r, NONE), (Verdict::Pass, 3, 3));
    }

    #[test]
    fn an_unknown_conclusion_is_no_pass() {
        // `stale` (GitHub's word for a check suite that waited too long) or any conclusion this app does not know: the
        // lamp must not claim a success that did not happen, it stays amber
        for c in ["stale", "something_new"] {
            let r = [ok("build"), ("lint", "completed", Some(c))];
            assert_eq!(verdict(&r, NONE), (Verdict::Running, 1, 2), "{c}");
        }
    }

    #[test]
    fn unreadable_answers_are_errors_not_verdicts() {
        assert!(evaluate("not json", &statuses(&[])).is_err());
        assert!(evaluate(&runs(&[]), "{}").is_err(), "no statuses list");
        assert!(evaluate("{\"message\":\"Not Found\"}", &statuses(&[])).is_err());
    }

    // ---- gh errors, candidates ----

    #[test]
    fn gh_failures_are_classified() {
        let c = classify_failure;
        assert_eq!(c(Some(1), "gh: Not Found (HTTP 404)"), GhError::NoAccess);
        assert_eq!(c(Some(1), "gh: Resource not accessible (HTTP 403)"), GhError::NoAccess);
        assert_eq!(c(Some(1), "gh: Bad credentials (HTTP 401)"), GhError::NotLoggedIn);
        assert_eq!(c(Some(4), ""), GhError::NotLoggedIn);
        assert_eq!(c(Some(1), "To get started with GitHub CLI, please run:  gh auth login"), GhError::NotLoggedIn);
        assert_eq!(c(Some(1), "gh: API rate limit exceeded for user (HTTP 403)"), GhError::RateLimit(None), "a 403 that is a rate limit");
        assert_eq!(c(Some(1), "gh: too many requests (HTTP 429)\nx-ratelimit-reset: 1700000000"), GhError::RateLimit(Some(1_700_000_000)));
        assert!(matches!(c(Some(1), "dial tcp: lookup api.github.com: no such host"), GhError::Other(_)));
    }

    #[test]
    fn gh_candidates_start_with_path() {
        let c = candidates();
        assert_eq!(c[0], "gh");
        assert!(c.len() > 1, "install paths follow: {c:?}");
    }

    #[test]
    fn auth_status_names_the_cause() {
        let st = |r: Result<String, GhError>| auth_status(&Stub::new(vec![r]));
        assert_eq!(st(Ok("Logged in".into())), GhAuth::Ready);
        assert_eq!(st(Err(GhError::Missing)), GhAuth::NotFound);
        assert_eq!(st(Err(GhError::Other("x".into()))), GhAuth::NotLoggedIn);
    }

    #[test]
    fn a_truncated_check_list_never_passes() {
        let page = |n: usize, total: usize| {
            let r: Vec<Value> = (0..n).map(|i| json!({"name": format!("c{i}"), "status": "completed", "conclusion": "success"})).collect();
            json!({"total_count": total, "check_runs": r}).to_string()
        };
        let snap = evaluate(&page(100, 150), &statuses(&[])).unwrap();
        assert_eq!((snap.verdict, snap.done, snap.total), (Verdict::Running, 100, 150), "50 checks were not seen");
        assert_eq!(evaluate(&page(100, 100), &statuses(&[])).unwrap().verdict, Verdict::Pass, "a full set still passes");
        // statuses are cut too (30 per page by default)
        let st = json!({"state": "success", "total_count": 45, "statuses": [{"context": "ci", "state": "success"}]}).to_string();
        assert_eq!(evaluate(&runs(&[ok("a")]), &st).unwrap().verdict, Verdict::Running);
        // a failure in the page is still a failure
        let bad = json!({"total_count": 150, "check_runs": [{"name": "x", "status": "completed", "conclusion": "failure"}]}).to_string();
        assert_eq!(evaluate(&bad, &statuses(&[])).unwrap().verdict, Verdict::Fail("x".into()));
    }
}
