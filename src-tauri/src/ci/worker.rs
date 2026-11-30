use super::*;
use crate::{
    chronicle::{CiPush, Event},
    ci_main::{MainEnded, Mains},
    registry::{self, CiState, CiStatus, Session},
    status,
};
use serde::Serialize;
use std::{
    collections::HashMap,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Condvar, Mutex,
    },
    time::Duration,
};

// ---- the lamps, the opener and the events -----------------------------------------------------------------------

/// One department's lamp (its main tracker, `ci_main`), as the `ci-lamps` event and the `ci_lamps` command give it. `state` `none`, `timeout` and
/// `error` are unlit; `running` amber, `pass` green, `fail` red.
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Lamp {
    pub dept: String,
    pub cwd: String,
    pub state: CiStatus,
    pub branch: String,
    pub sha7: String,
    pub failed: Option<String>,
}

/// A commit the opener may name: a push watch's (its session) or a main tracker's (no session), its folder, the commit.
#[derive(Clone, Debug, PartialEq)]
pub struct Link {
    pub id: u64,
    pub session_id: Option<String>,
    pub dept: String,
    pub state: CiStatus,
    pub target: Target,
}

/// The checks page `ci_open` opens for `who`: a session id (its own watch) or a department name (its main tracker's
/// commit: only links with no session, so a session's push to another branch never takes the folder's lamp). Never a
/// URL from the caller: it is built from the watch and checked before it is returned. An unknown name, a watch with
/// nothing to show, or a URL that fails the check is an error, and nothing is opened.
pub fn open_target(links: &[Link], who: &str) -> Result<String, String> {
    let by_session = || links.iter().filter(|l| l.session_id.as_deref() == Some(who)).max_by_key(|l| l.id);
    let by_dept = || links.iter().filter(|l| l.session_id.is_none() && l.dept == who).max_by_key(|l| l.id);
    let link = by_session().or_else(by_dept).ok_or("no CI watch for that session or folder")?;
    if link.state == CiStatus::None {
        return Err("no CI to show for that folder".into());
    }
    let url = checks_url(&link.target);
    if !valid_checks_url(&url) {
        return Err("not a checks page".into());
    }
    Ok(url)
}

/// The Chronicon event of a push watch's verdict: `ci-pass` or `ci-fail` (the branch, the short SHA and the failed
/// check), for the pushing session. None for any other ending.
pub fn verdict_event(f: &Finished, now_ms: i64) -> Option<Event> {
    let session_id = f.who.session_id.clone()?;
    let base = format!("{} · {}", f.target.branch, f.target.sha7());
    let (kind, detail) = match &f.ended {
        Ended::Pass => ("ci-pass", base),
        Ended::Fail(check) => ("ci-fail", format!("{base} · {check}")),
        _ => return None,
    };
    Some(Event { ts: now_ms, kind: kind.into(), session_id, name: f.who.name.clone(), dept: f.who.dept.clone(), helper: None, detail: registry::clip(&detail), reset_ms: None, hit_ms: None })
}

/// The Chronicon event of a main tracker's verdict on a new head: `ci-pass` or `ci-fail`, no session (like the vigil
/// event), `name` and `dept` the department, detail `<branch> · <sha7>[ · <check>]`. None for any other ending (a
/// `Skipped` or `Error` may carry no commit at all).
pub fn main_verdict_event(m: &MainEnded, now_ms: i64) -> Option<Event> {
    let (kind, check) = match &m.ended {
        Ended::Pass => ("ci-pass", None),
        Ended::Fail(check) => ("ci-fail", Some(check)),
        _ => return None,
    };
    let base = format!("{} · {}", m.target.branch, m.target.sha7());
    let detail = check.map_or(base.clone(), |c| format!("{base} · {c}"));
    Some(Event { ts: now_ms, kind: kind.into(), session_id: String::new(), name: m.dept.clone(), dept: m.dept.clone(), helper: None, detail: registry::clip(&detail), reset_ms: None, hit_ms: None })
}

/// The departments a scribe of was done this tick: each session of `prev` gone from the roster, or that was working
/// (`busy`, or `shell` in a shell call) and is now `idle`, its department once.
pub fn scribes_done(prev: &[Session], now: &[Session]) -> Vec<String> {
    let mut depts: Vec<String> = vec![];
    for p in prev {
        let working = p.status == "busy" || p.status == "shell";
        let done = now.iter().find(|s| s.id == p.id).is_none_or(|s| working && s.status == "idle");
        if done && !depts.contains(&p.dept) {
            depts.push(p.dept.clone());
        }
    }
    depts
}

// ---- the watcher thread -----------------------------------------------------------------------------------------

/// What the poll loop hands the watcher each tick.
#[derive(Default)]
pub struct Input {
    /// `adm.ci`.
    pub enabled: bool,
    /// Live pushes read this tick.
    pub pushes: Vec<CiPush>,
    /// Folders (department, working directory) seen: each department's main tracker (`ci_main::Mains::see`).
    pub folders: Vec<(String, String)>,
    /// Departments a scribe of was done (`scribes_done`): their tracker checks early.
    pub done: Vec<String>,
}

/// What one step of the worker produced.
pub struct Step {
    /// For the `gh` entry of `integration_status`, in order.
    pub notes: Vec<(status::State, String)>,
    pub finished: Vec<Finished>,
    /// The main trackers' endings: verdicts on new heads, and what Settings > Status names.
    pub mains: Vec<MainEnded>,
}

/// The note an ending leaves for the `gh` entry of Settings > Status, push watch or main tracker alike.
fn note_of(ended: &Ended) -> Option<(status::State, String)> {
    match ended {
        Ended::Skipped(reason) => Some((status::State::Warn, format!("CI check skipped: {reason}"))),
        Ended::Error => Some((status::State::Warn, "CI check failed: gh gave no usable answer three times in a row".to_string())),
        // gh answered: any earlier complaint is over
        Ended::Pass | Ended::Fail(_) | Ended::Ready => Some((status::State::Ok, "gh ready".to_string())),
        Ended::Timeout | Ended::NoCi => None,
    }
}

/// The state of the watcher thread: the push watches, the main trackers, and whether `gh auth status` ran for this
/// time the setting is on. `step` takes the `gh` runner and the clock as arguments, so tests drive it without a thread
/// or a process.
#[derive(Default)]
pub struct Worker {
    watcher: Watcher,
    mains: Mains,
    on: bool,
    /// The rate-limit pause already noted (its end, epoch ms).
    pause_noted: i64,
}

impl Worker {
    /// One round: the hand-in, then every due poll. With `enabled` false no `gh` call is made and every watch and
    /// tracker is dropped; turning it on runs `gh auth status` once (never in the settings-save path: this runs on the
    /// watcher thread).
    #[cfg(test)]
    pub fn step(&mut self, gh: &dyn Gh, now_ms: i64, input: Input) -> Step {
        self.step_with(gh, now_ms, input, &mut |_| {})
    }

    /// `step`, calling `after_poll` with the watches after each push watch's poll (the hub publishes the cards then).
    /// The order: the pushes, the folders seen, the scribes done, the push watches' polls, their endings handed to the
    /// trackers, the trackers' checks (a branch a push watch runs on is mirrored, not polled). One rate-limit pause
    /// holds both.
    pub fn step_with(&mut self, gh: &dyn Gh, now_ms: i64, input: Input, after_poll: &mut dyn FnMut(&Watcher)) -> Step {
        let mut notes = vec![];
        if input.enabled && !self.on {
            notes.push(match auth_status(gh) {
                GhAuth::Ready => (status::State::Ok, "gh ready".to_string()),
                GhAuth::NotFound => (status::State::Warn, "gh not found".to_string()),
                GhAuth::NotLoggedIn => (status::State::Warn, "gh not logged in: run gh auth login".to_string()),
            });
        }
        self.on = input.enabled;
        if !input.enabled {
            self.watcher.tick_with(gh, now_ms, false, after_poll);
            self.mains.clear();
            self.pause_noted = 0;
            return Step { notes, finished: vec![], mains: vec![] };
        }
        for push in &input.pushes {
            self.watcher.on_push(true, push, now_ms);
        }
        for (dept, cwd) in &input.folders {
            self.mains.see(dept, cwd, now_ms);
        }
        for dept in &input.done {
            self.mains.scribe_done(dept, now_ms);
        }
        let finished = self.watcher.tick_with(gh, now_ms, true, after_poll);
        for f in &finished {
            self.mains.adopt(f);
        }
        // a rate limit the push watches met holds the trackers too, and the other way round
        self.mains.pause(self.watcher.paused_until());
        let watcher = &self.watcher;
        let mains = self.mains.tick(gh, now_ms, &|repo, branch| watcher.live_on(repo, branch));
        self.watcher.pause(self.mains.paused_until());
        notes.extend(finished.iter().map(|f| &f.ended).chain(mains.iter().map(|m| &m.ended)).filter_map(note_of));
        let until = self.watcher.paused_until();
        if until > now_ms && until != self.pause_noted {
            self.pause_noted = until;
            notes.push((status::State::Warn, format!("CI checks paused: GitHub rate limit, back in about {} min", (until - now_ms + 59_999) / 60_000)));
        }
        Step { notes, finished, mains }
    }
}

/// What the watcher thread shares with the poll loop and the commands: an inbox it drains, and the view it fills.
/// No lock is held across a `gh` call.
#[derive(Default)]
pub struct Hub {
    /// `adm.ci` as the poll loop last said it, read before every `gh` call: the inbox's own flag is behind a lock the
    /// worker only takes between steps, and a batch of polls must stop the moment the setting goes off.
    on: AtomicBool,
    inbox: Mutex<Input>,
    wake: Condvar,
    view: Mutex<View>,
}

#[derive(Default)]
struct View {
    cards: HashMap<String, CiState>,
    /// The departments' (main) lamps.
    lamps: Vec<Lamp>,
    /// The push watches' commits (a session's card).
    push_links: Vec<Link>,
    /// The main trackers' commits (a department's lamp).
    main_links: Vec<Link>,
    verdicts: Vec<Finished>,
    main_verdicts: Vec<MainEnded>,
}

impl Hub {
    /// The poll loop's hand-in, once per tick. With `enabled` false whatever was waiting is dropped, so nothing from
    /// the time the setting was off ever reaches a `gh` call.
    pub fn submit(&self, enabled: bool, pushes: Vec<CiPush>, folders: Vec<(String, String)>, done: Vec<String>) {
        let mut inbox = crate::lock(&self.inbox);
        inbox.enabled = enabled;
        self.on.store(enabled, Ordering::SeqCst);
        if enabled {
            inbox.pushes.extend(pushes);
            for (dept, cwd) in folders {
                if !inbox.folders.iter().any(|(d, _)| *d == dept) {
                    inbox.folders.push((dept, cwd));
                }
            }
            for dept in done {
                if !inbox.done.contains(&dept) {
                    inbox.done.push(dept);
                }
            }
        } else {
            inbox.pushes.clear();
            inbox.folders.clear();
            inbox.done.clear();
        }
        drop(inbox);
        self.wake.notify_one();
    }

    /// The card line of a session.
    pub fn card(&self, session_id: &str) -> Option<CiState> {
        crate::lock(&self.view).cards.get(session_id).cloned()
    }

    /// Every department's (main) lamp now: the `ci-lamps` event, sent every tick, and the `ci_lamps` command.
    pub fn lamps(&self) -> Vec<Lamp> {
        crate::lock(&self.view).lamps.clone()
    }

    /// The push watches' verdicts since the last call, for their Chronicon events.
    pub fn take_verdicts(&self) -> Vec<Finished> {
        std::mem::take(&mut crate::lock(&self.view).verdicts)
    }

    /// The main trackers' verdicts on new heads since the last call (`main_verdict_event`).
    pub fn take_main_verdicts(&self) -> Vec<MainEnded> {
        std::mem::take(&mut crate::lock(&self.view).main_verdicts)
    }

    /// The checks URL for a session id or a department name (`open_target`).
    pub fn open_url_for(&self, who: &str) -> Result<String, String> {
        let v = crate::lock(&self.view);
        open_target(&[v.push_links.as_slice(), v.main_links.as_slice()].concat(), who)
    }

    /// Waits up to a second for the poll loop's hand-in, then takes it.
    fn next(&self) -> Input {
        let mut inbox = crate::lock(&self.inbox);
        if inbox.pushes.is_empty() && inbox.folders.is_empty() && inbox.done.is_empty() {
            inbox = self.wake.wait_timeout(inbox, Duration::from_secs(1)).unwrap_or_else(|e| e.into_inner()).0;
        }
        Input { enabled: inbox.enabled, pushes: std::mem::take(&mut inbox.pushes), folders: std::mem::take(&mut inbox.folders), done: std::mem::take(&mut inbox.done) }
    }

    /// What the push watches show now: the cards and what `ci_open` may open for a session.
    fn publish_watches(&self, w: &Watcher) {
        let mut v = crate::lock(&self.view);
        v.cards = w.cards();
        v.push_links = w.links();
    }

    /// The end of a step: the watches, the departments' lamps and links, the verdicts for the Chronicon.
    fn publish(&self, worker: &Worker, finished: Vec<Finished>, mains: Vec<MainEnded>) {
        self.publish_watches(&worker.watcher);
        let mut v = crate::lock(&self.view);
        v.lamps = worker.mains.lamp_rows();
        v.main_links = worker.mains.links();
        v.verdicts.extend(finished);
        v.main_verdicts.extend(mains.into_iter().filter(|m| matches!(m.ended, Ended::Pass | Ended::Fail(_))));
    }

    /// A step's result into the view and Settings > Status. The setting went off during the step: what it learned or
    /// complained of is moot, and the trackers go now (their lamps with them); the next step drops the rest.
    fn settle(&self, worker: &mut Worker, step: Step) {
        if !self.on.load(Ordering::SeqCst) {
            worker.mains.clear();
            self.publish(worker, vec![], vec![]);
            return;
        }
        for (state, message) in step.notes {
            // an unchanged message leaves no new line: a tracker's `Skipped` comes back every 5 min while it lasts
            status::report_change("gh", state, message);
        }
        self.publish(worker, step.finished, step.mains);
    }

    /// The watcher thread's loop: it owns the `Worker`, the clock and every `gh` call (one at a time).
    fn run(&self, gh: &dyn Gh) {
        let mut worker = Worker::default();
        loop {
            let input = self.next();
            // transcripts are untrusted input: a panic is logged and skipped, the watcher goes on
            let gated = Gated { inner: gh, on: &self.on };
            let stepped = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| worker.step_with(&gated, crate::now_ms(), input, &mut |w| self.publish_watches(w))));
            match stepped {
                Ok(step) => self.settle(&mut worker, step),
                Err(_) => status::report("gh", status::State::Error, "CI watcher panicked, skipped"),
            }
        }
    }
}

/// A `gh` runner that refuses every call once the setting is off: no process is spawned for the rest of a batch.
struct Gated<'a> {
    inner: &'a dyn Gh,
    on: &'a AtomicBool,
}

impl Gh for Gated<'_> {
    fn run(&self, args: &[&str]) -> Result<String, GhError> {
        if !self.on.load(Ordering::SeqCst) {
            return Err(GhError::Other("CI checks are off".into()));
        }
        self.inner.run(args)
    }
}

/// Starts the watcher thread on the user's own `gh`. Nothing runs until `Hub::submit` says `adm.ci` is on.
pub fn spawn(hub: Arc<Hub>) {
    std::thread::spawn(move || hub.run(&RealGh));
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ci::{fixtures::*, testgh::*};
    use serde_json::{json, Value};
    use std::{
        cell::RefCell,
        fs,
        path::{Path, PathBuf},
    };

    // ---- the watcher thread's worker, the lamps, the opener, the events ----

    fn input(enabled: bool, pushes: Vec<CiPush>, folders: &[(&str, &Path)]) -> Input {
        input_done(enabled, pushes, folders, &[])
    }

    fn input_done(enabled: bool, pushes: Vec<CiPush>, folders: &[(&str, &Path)], done: &[&str]) -> Input {
        let folders = folders.iter().map(|(d, p)| (d.to_string(), p.to_string_lossy().into_owned())).collect();
        Input { enabled, pushes, folders, done: done.iter().map(|d| d.to_string()).collect() }
    }

    fn cwd_of(push: &CiPush) -> PathBuf {
        PathBuf::from(&push.cwd)
    }

    /// `gh auth status` answers, then every poll finds one check still running.
    fn running() -> Vec<Result<String, GhError>> {
        let mut script = vec![Ok("ok".to_string())];
        script.extend(polls(20, &[("a", "in_progress", None)], &[]));
        script
    }

    #[test]
    fn with_adm_ci_off_the_worker_makes_no_gh_call_at_all() {
        let (d, push) = pushing("worker-off");
        let gh = Stub::new(vec![]); // an unscripted call panics: the stub would also record it
        let mut w = Worker::default();
        let cwd = cwd_of(&push);
        for i in 0..5 {
            let step = w.step(&gh, T0 + i * 60_000, input(false, vec![push.clone()], &[("Terra", &cwd)]));
            assert!(step.notes.is_empty() && step.finished.is_empty());
        }
        assert!(gh.log().is_empty(), "no gh process: {:?}", gh.log());
        assert_eq!(w.watcher.len(), 0);
        assert!(w.mains.lamp_rows().is_empty() && w.watcher.cards().is_empty());
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn turning_it_off_drops_every_watch_and_stops_the_calls() {
        let (d, push) = pushing("worker-off-after");
        let gh = Stub::new(running());
        let mut w = Worker::default();
        w.step(&gh, T0, input(true, vec![push], &[]));
        assert_eq!(w.watcher.len(), 1);
        let before = gh.log().len();
        w.step(&gh, T0 + 20_000, input(false, vec![], &[]));
        w.step(&gh, T0 + 80_000, input(false, vec![], &[]));
        assert_eq!(w.watcher.len(), 0);
        assert!(w.watcher.cards().is_empty(), "the cards go dark");
        assert_eq!(gh.log().len(), before, "no call after it is off");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn turning_it_on_runs_gh_auth_status_once_and_records_the_result() {
        let gh = Stub::new(vec![Ok("Logged in".into()), Err(GhError::Missing), Err(GhError::NotLoggedIn)]);
        let mut w = Worker::default();
        let note = |s: Step| s.notes;
        assert_eq!(note(w.step(&gh, T0, input(true, vec![], &[]))), [(status::State::Ok, "gh ready".to_string())]);
        assert!(note(w.step(&gh, T0 + 1000, input(true, vec![], &[]))).is_empty(), "once, not at each step");
        assert_eq!(gh.log(), ["auth status"]);
        w.step(&gh, T0 + 2000, input(false, vec![], &[]));
        assert_eq!(note(w.step(&gh, T0 + 3000, input(true, vec![], &[]))), [(status::State::Warn, "gh not found".to_string())], "on again: once more");
        w.step(&gh, T0 + 4000, input(false, vec![], &[]));
        assert_eq!(note(w.step(&gh, T0 + 5000, input(true, vec![], &[]))), [(status::State::Warn, "gh not logged in: run gh auth login".to_string())]);
        assert_eq!(gh.log(), ["auth status"; 3]);
    }

    #[test]
    fn a_push_handed_in_starts_exactly_one_watch() {
        let (d, push) = pushing("worker-push");
        let gh = Stub::new(running());
        let mut w = Worker::default();
        w.step(&gh, T0, input(true, vec![push.clone()], &[]));
        assert_eq!(w.watcher.len(), 1);
        assert_eq!(gh.log(), ["auth status"], "the first call to GitHub is 20 s after the push");
        w.step(&gh, T0 + 1000, input(true, vec![], &[]));
        assert_eq!(w.watcher.len(), 1, "nothing new, nothing started");
        assert_eq!(w.watcher.card("s1").map(|c| c.state), Some(CiStatus::Running));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_failed_gh_is_recorded_for_the_status_entry_never_as_more() {
        let (d, push) = pushing("worker-skipped");
        let gh = Stub::new(vec![Ok("ok".into()), Err(GhError::NotLoggedIn)]);
        let mut w = Worker::default();
        w.step(&gh, T0, input(true, vec![push], &[]));
        let step = w.step(&gh, T0 + 20_000, input(true, vec![], &[]));
        assert_eq!(step.notes, [(status::State::Warn, "CI check skipped: gh not logged in".to_string())]);
        assert!(matches!(step.finished[0].ended, Ended::Skipped(_)));
        assert!(w.watcher.card("s1").is_none(), "the lamp stays unlit");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_rate_limit_is_noted_once_with_its_pause() {
        let (d, push) = pushing("worker-rate");
        let reset = (T0 / 1000) + 600; // epoch seconds, ten minutes on
        let gh = Stub::new(vec![Ok("ok".into()), Err(GhError::RateLimit(Some(reset)))]);
        let mut w = Worker::default();
        w.step(&gh, T0, input(true, vec![push], &[]));
        let first = w.step(&gh, T0 + 20_000, input(true, vec![], &[])).notes;
        assert_eq!(first.len(), 1);
        assert!(first[0].1.contains("rate limit") && first[0].1.contains("min"), "{first:?}");
        assert!(w.step(&gh, T0 + 21_000, input(true, vec![], &[])).notes.is_empty(), "noted once per pause");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_verdict_comes_out_as_a_finished_watch_and_clears_the_complaint() {
        let (d, push) = pushing("worker-verdict");
        let mut script = vec![Ok("ok".into())];
        script.extend(poll_answers(&[("build", "completed", Some("failure"))], &[]));
        let gh = Stub::new(script);
        let mut w = Worker::default();
        w.step(&gh, T0, input(true, vec![push], &[]));
        let step = w.step(&gh, T0 + 20_000, input(true, vec![], &[]));
        assert_eq!(ended(step.finished), [Ended::Fail("build".into())]);
        assert_eq!(step.notes, [(status::State::Ok, "gh ready".to_string())]);
        assert_eq!(w.watcher.card("s1").map(|c| (c.state, c.failed)), Some((CiStatus::Fail, Some("build".into()))));
        let _ = fs::remove_dir_all(&d);
    }

    fn link(id: u64, session: Option<&str>, dept: &str, state: CiStatus) -> Link {
        let target = Target { repo: Repo { owner: "o".into(), name: "r".into() }, branch: "main".into(), sha: SHA.into() };
        Link { id, session_id: session.map(String::from), dept: dept.into(), state, target }
    }

    #[test]
    fn ci_open_refuses_an_unknown_id_and_never_takes_a_url() {
        let links = [link(1, Some("s1"), "Terra", CiStatus::Pass)];
        for who in ["nope", "", "https://github.com/o/r/commit/x/checks", "s1 ", "terra"] {
            assert!(open_target(&links, who).is_err(), "{who:?}");
        }
        assert!(open_target(&[], "s1").is_err());
    }

    #[test]
    fn ci_open_builds_the_checks_url_from_the_watch() {
        let url = format!("https://github.com/o/r/commit/{SHA}/checks");
        let links = [link(1, Some("s1"), "Terra", CiStatus::Pass), link(2, Some("s2"), "Terra", CiStatus::Fail), link(3, None, "Other", CiStatus::Running)];
        assert_eq!(open_target(&links, "s1").unwrap(), url, "a session id");
        assert!(open_target(&links, "Terra").is_err(), "a department: only its main tracker's link, and Terra has none");
        assert!(open_target(&links, "Other").is_ok(), "Other's is a tracker's (no session)");
        assert!(valid_checks_url(&open_target(&links, "s2").unwrap()));
    }

    #[test]
    fn ci_open_refuses_a_watch_with_nothing_to_show_and_a_url_that_fails_the_check() {
        assert!(open_target(&[link(1, None, "Terra", CiStatus::None)], "Terra").is_err(), "unlit: no CI found");
        let mut bad = link(1, Some("s1"), "Terra", CiStatus::Pass);
        bad.target.repo.name = "r&calc".into(); // cannot come from parse_remote_url, but the opener must not trust it
        assert!(open_target(&[bad], "s1").is_err(), "no & can reach cmd /c start");
        let mut short = link(1, Some("s1"), "Terra", CiStatus::Pass);
        short.target.sha = "abc".into();
        assert!(open_target(&[short], "s1").is_err());
    }

    // ---- the main trackers wired in: the worker, the hub, the opener, the events ----

    const OLD: &str = "1a2b3c40123456789abcdef0123456789abcdef0";
    const FAILED: Runs<'static> = &[("build", "completed", Some("failure"))];
    const MAIN_STATUS: &str = "api repos/o/r/commits/main/status";

    fn main_runs(sha: &str) -> String {
        format!("api repos/o/r/commits/{sha}/check-runs?per_page=100")
    }

    /// One main tracker check's two answers, in its order: the branch's combined status (naming `sha`), then that
    /// commit's check-runs.
    fn main_poll(sha: &str, r: Runs) -> Vec<Result<String, GhError>> {
        let runs: Vec<Value> = r.iter().map(|(n, s, c)| json!({"id": 1, "name": n, "status": s, "conclusion": c, "head_sha": sha})).collect();
        vec![Ok(json!({"state": "pending", "sha": sha, "total_count": 0, "statuses": []}).to_string()), Ok(json!({"total_count": runs.len(), "check_runs": runs}).to_string())]
    }

    /// A fake repo checked out on `feat` whose default branch is `main` (`origin/HEAD`).
    fn on_feat(name: &str) -> (PathBuf, PathBuf) {
        let d = temp(name);
        let r = repo(&d, "feat", "git@github.com:o/r.git", None);
        origin_head(&r, "ref: refs/remotes/origin/main\n");
        (d, r)
    }

    /// A push of `dev` (at `SHA`) by session `s1` of Terra, from `r`.
    fn push_dev(r: &Path) -> CiPush {
        fs::write(r.join(".git/refs/remotes/origin/dev"), format!("{SHA}\n")).unwrap();
        let output = "To github.com:o/r.git\n   1a2b3c4..5d6e7f8  dev -> dev\n".into();
        CiPush { session_id: "s1".into(), name: "terra-77".into(), dept: "Terra".into(), cwd: r.to_string_lossy().into_owned(), command: "git push".into(), output }
    }

    #[test]
    fn worker_feeds_the_trackers() {
        let (d, r) = on_feat("feed");
        let gh = Stub::new([vec![Ok("ok".to_string())], main_poll(OLD, FAILED), main_poll(OLD, FAILED)].concat());
        let mut w = Worker::default();
        let terra = [("Terra", r.as_path())];
        w.step(&gh, T0, input(true, vec![], &terra));
        assert_eq!(gh.log(), ["auth status".to_string(), MAIN_STATUS.into(), main_runs(OLD)], "first sight: the tracker's 2 calls at once");
        for s in [30, 59] {
            w.step(&gh, T0 + s * 1000, input(true, vec![], &terra));
        }
        assert_eq!(gh.log().len(), 3, "a red head is idle: its next check is 5 min away");
        w.step(&gh, T0 + 60_000, input_done(true, vec![], &terra, &["Terra"]));
        assert_eq!(gh.log()[3..], [MAIN_STATUS.to_string(), main_runs(OLD)], "a scribe of Terra done: 2 more at once");
        let rows = w.mains.lamp_rows();
        assert_eq!(rows.iter().map(|l| (l.dept.as_str(), l.state, l.branch.as_str(), l.sha7.as_str())).collect::<Vec<_>>(), [("Terra", CiStatus::Fail, "main", "1a2b3c4")]);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_lamp_row_is_the_departments_main_in_the_ci_lamps_shape() {
        let (d, r) = on_feat("lamp-row");
        let gh = Stub::new([vec![Ok("ok".to_string())], main_poll(OLD, FAILED)].concat());
        let (hub, mut w) = (Hub::default(), Worker::default());
        let step = w.step(&gh, T0, input(true, vec![], &[("Terra", &r)]));
        hub.publish(&w, step.finished, step.mains);
        let rows = hub.lamps();
        let cwd = r.to_string_lossy().into_owned();
        assert_eq!(rows, [Lamp { dept: "Terra".into(), cwd: cwd.clone(), state: CiStatus::Fail, branch: "main".into(), sha7: "1a2b3c4".into(), failed: Some("build".into()) }]);
        let json = serde_json::to_value(&rows[0]).unwrap();
        assert_eq!(json, json!({"dept": "Terra", "cwd": cwd, "state": "fail", "branch": "main", "sha7": "1a2b3c4", "failed": "build"}));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_push_to_main_is_one_record() {
        let (d, push) = pushing("one-record");
        let r = cwd_of(&push);
        origin_head(&r, "ref: refs/remotes/origin/main\n");
        let terra = [("Terra", r.as_path())];
        let mut script = vec![Ok("ok".to_string())];
        script.extend(main_poll(OLD, FAILED)); // T0: the tracker's first look, idle after it
        script.extend(polls(2, &[ok("build")], &[])); // the push watch at 80 s and 110 s: a pass
        script.extend(main_poll(SHA, &[ok("build")])); // 181 s: the second early check finds the pushed commit
        let gh = Stub::new(script);
        let (hub, mut w) = (Hub::default(), Worker::default());
        let (mut records, mut main_records) = (0, 0);
        let mut run = |w: &mut Worker, at: i64, input: Input| {
            let step = w.step(&gh, T0 + at * 1000, input);
            hub.publish(w, step.finished, step.mains);
            records += hub.take_verdicts().iter().filter_map(|f| verdict_event(f, T0)).count();
            main_records += hub.take_main_verdicts().len();
            gh.log().len()
        };
        assert_eq!(run(&mut w, 0, input(true, vec![], &terra)), 3);
        run(&mut w, 60, input(true, vec![push], &terra));
        // a scribe done right after its push: the tracker is due, inside the push watch's first 20 s
        run(&mut w, 61, input_done(true, vec![], &terra, &["Terra"]));
        assert_eq!(hub.lamps().iter().map(|l| (l.state, l.sha7.as_str())).collect::<Vec<_>>(), [(CiStatus::Running, "5d6e7f8")], "the department lamp shows the push");
        assert_eq!(run(&mut w, 70, input(true, vec![], &terra)), 3, "no tracker call for the commit the push watch follows");
        assert_eq!(run(&mut w, 80, input(true, vec![], &terra)), 5, "one gh pair a poll, not two");
        assert_eq!(gh.log()[3..], [format!("api repos/o/r/commits/{SHA}/check-runs?per_page=100"), format!("api repos/o/r/commits/{SHA}/status")], "the push watch's");
        assert_eq!(run(&mut w, 110, input(true, vec![], &terra)), 7);
        assert_eq!(hub.lamps()[0].state, CiStatus::Pass);
        assert_eq!(run(&mut w, 181, input(true, vec![], &terra)), 9, "the second early check");
        assert_eq!(gh.log()[7..], [MAIN_STATUS.to_string(), main_runs(SHA)]);
        assert_eq!((records, main_records), (1, 0), "one Chronicon record, the push's");
        assert_eq!(hub.lamps()[0].state, CiStatus::Pass);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_push_watch_is_live_from_its_push_until_it_ends() {
        let (d, push) = pushing("live-on");
        let mut w = Watcher::default();
        assert_eq!(w.live_on(&o_r(), "main"), None);
        w.on_push(true, &push, T0);
        let (target, live) = w.live_on(&Repo { owner: "O".into(), name: "R".into() }, "main").expect("before its first call");
        assert_eq!((live.state, live.sha7.as_str(), target.sha.as_str()), (CiStatus::Running, "5d6e7f8", SHA));
        assert_eq!(w.live_on(&o_r(), "dev"), None, "another branch");
        let gh = Stub::new(poll_answers(FAILED, &[]));
        w.tick(&gh, T0 + 20_000, true);
        assert_eq!(w.live_on(&o_r(), "main"), None, "ended: the tracker takes it by `adopt`");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn off_mid_step_drops_the_trackers() {
        let (d, r) = on_feat("off-mid");
        let hub = Hub::default();
        let stub = Stub::new([vec![Ok("ok".to_string())], main_poll(OLD, FAILED)].concat());
        let gated = Gated { inner: &stub, on: &hub.on };
        let mut w = Worker::default();
        let folders = vec![("Terra".to_string(), r.to_string_lossy().into_owned())];
        hub.submit(true, vec![], folders.clone(), vec![]);
        let step = w.step(&gated, T0, hub.next());
        hub.settle(&mut w, step);
        assert_eq!(hub.lamps().len(), 1);
        assert_eq!(stub.log().len(), 3);
        // the setting goes off after the hand-in was taken: the step still runs with it on, its tracker due
        hub.submit(true, vec![], folders, vec!["Terra".into()]);
        let input = hub.next();
        hub.submit(false, vec![], vec![], vec![]);
        let step = w.step(&gated, T0 + 60_000, input);
        hub.settle(&mut w, step);
        assert!(hub.lamps().is_empty(), "the lamps go with the setting");
        assert!(hub.open_url_for("Terra").is_err());
        assert_eq!(stub.log().len(), 3, "no call reached gh");
        let step = w.step(&gated, T0 + 61_000, Input::default());
        hub.settle(&mut w, step);
        assert!(hub.lamps().is_empty() && w.mains.lamp_rows().is_empty());
        assert_eq!(stub.log().len(), 3);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn the_folder_lamp_opens_main() {
        let (d, r) = on_feat("opens-main");
        let gh = Stub::new([vec![Ok("ok".to_string())], main_poll(OLD, FAILED)].concat());
        let (hub, mut w) = (Hub::default(), Worker::default());
        let terra = [("Terra", r.as_path())];
        let step = w.step(&gh, T0, input(true, vec![], &terra));
        hub.publish(&w, step.finished, step.mains);
        // later, a session of Terra pushes another branch
        let step = w.step(&gh, T0 + 1000, input(true, vec![push_dev(&r)], &terra));
        hub.publish(&w, step.finished, step.mains);
        assert_eq!(hub.open_url_for("Terra").unwrap(), format!("https://github.com/o/r/commit/{OLD}/checks"), "the folder's lamp: main's head");
        assert_eq!(hub.open_url_for("s1").unwrap(), format!("https://github.com/o/r/commit/{SHA}/checks"), "the session's card: its push");
        let mut later = link(9, Some("s1"), "Terra", CiStatus::Running);
        (later.target.branch, later.target.sha) = ("dev".into(), OLD.into());
        let links = [link(1, None, "Terra", CiStatus::Fail), later];
        assert_eq!(open_target(&links, "Terra").unwrap(), checks_url(&links[0].target), "never a session's link, newer or not");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn one_pause_holds_watches_and_trackers() {
        let (d, r) = on_feat("one-pause");
        let terra = [("Terra", r.as_path())];
        let reset = (T0 + 600_000) / 1000;
        // the push watch meets the limit: the tracker waits
        let gh = Stub::new([vec![Ok("ok".to_string())], main_poll(OLD, FAILED), vec![Err(GhError::RateLimit(Some(reset)))]].concat());
        let mut w = Worker::default();
        w.step(&gh, T0, input(true, vec![], &terra));
        w.step(&gh, T0 + 1000, input(true, vec![push_dev(&r)], &terra));
        let paused = w.step(&gh, T0 + 21_000, input(true, vec![], &terra)).notes;
        assert_eq!(gh.log().len(), 4, "the push watch's call that met the limit");
        assert!(paused.iter().any(|(_, m)| m.contains("rate limit")), "{paused:?}");
        w.step(&gh, T0 + 60_000, input_done(true, vec![], &terra, &["Terra"]));
        assert_eq!(gh.log().len(), 4, "the tracker is held by the same pause");
        assert_eq!(w.mains.lamp_rows()[0].state, CiStatus::None, "unlit while paused");
        // the tracker meets the limit: the push watch waits
        let gh2 = Stub::new(vec![Ok("ok".to_string()), Err(GhError::RateLimit(Some(reset)))]);
        let mut w2 = Worker::default();
        w2.step(&gh2, T0, input(true, vec![push_dev(&r)], &terra));
        assert_eq!(gh2.log(), ["auth status", MAIN_STATUS]);
        w2.step(&gh2, T0 + 21_000, input(true, vec![], &terra));
        assert_eq!(gh2.log().len(), 2, "the push watch is held by the same pause");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_tracker_that_answers_again_clears_its_warning() {
        let (d, r) = on_feat("ready-again");
        let terra = [("Terra", r.as_path())];
        let ready = vec![(status::State::Ok, "gh ready".to_string())];
        // logged out, then logged in: the next good poll on the same head says so, once, and records nothing
        let gh = Stub::new([vec![Ok("ok".to_string()), Err(GhError::NotLoggedIn)], main_poll(OLD, FAILED), main_poll(OLD, FAILED)].concat());
        let mut w = Worker::default();
        assert_eq!(w.step(&gh, T0, input(true, vec![], &terra)).notes[1].0, status::State::Warn);
        let back = w.step(&gh, T0 + crate::ci_main::IDLE_MS, input(true, vec![], &terra));
        assert_eq!(gh.log().len(), 4);
        assert_eq!(back.notes, ready);
        assert!(back.mains.iter().all(|m| main_verdict_event(m, T0).is_none()), "not a Chronicon record: {:?}", back.mains);
        let later = w.step(&gh, T0 + 2 * crate::ci_main::IDLE_MS, input(true, vec![], &terra));
        assert_eq!(gh.log().len(), 6);
        assert!(later.notes.is_empty(), "said once: {:?}", later.notes);
        // three unusable answers, then a good one
        let other = || Err(GhError::Other("boom".into()));
        let gh = Stub::new([vec![Ok("ok".to_string()), other(), other(), other()], main_poll(OLD, FAILED)].concat());
        let mut w = Worker::default();
        w.step(&gh, T0, input(true, vec![], &terra));
        w.step(&gh, T0 + POLL_MS, input(true, vec![], &terra));
        assert_eq!(w.step(&gh, T0 + 2 * POLL_MS, input(true, vec![], &terra)).notes[0].0, status::State::Warn);
        let back = w.step(&gh, T0 + 2 * POLL_MS + crate::ci_main::IDLE_MS, input(true, vec![], &terra));
        assert_eq!(gh.log().len(), 6);
        assert_eq!(back.notes, ready);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_tracker_skip_every_five_minutes_leaves_one_status_line() {
        let (d, r) = on_feat("skip-note");
        let gh = Stub::new(vec![Ok("ok".to_string()), Err(GhError::NotLoggedIn), Err(GhError::NotLoggedIn)]);
        let mut w = Worker::default();
        let terra = [("Terra", r.as_path())];
        let first = w.step(&gh, T0, input(true, vec![], &terra)).notes;
        let skipped = (status::State::Warn, "CI check skipped: gh not logged in".to_string());
        assert_eq!(&first[1..], std::slice::from_ref(&skipped));
        assert!(w.step(&gh, T0 + 60_000, input(true, vec![], &terra)).notes.is_empty());
        let again = w.step(&gh, T0 + crate::ci_main::IDLE_MS, input(true, vec![], &terra)).notes;
        assert_eq!(gh.log().len(), 3, "checked again 5 min later");
        assert_eq!(again, std::slice::from_ref(&skipped), "the same note, word for word");
        // what `Hub::settle` hands it to: an unchanged note leaves the entry (and the log) as it was
        let name = "ci-test-skip-note";
        status::report_change(name, skipped.0, &skipped.1);
        let at = status::entry(name).unwrap().time_ms;
        std::thread::sleep(Duration::from_millis(5));
        status::report_change(name, again[0].0, &again[0].1);
        assert_eq!(status::entry(name).unwrap().time_ms, at, "no second line");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn scribes_done_cases() {
        let s = |id: &str, dept: &str, status: &str| Session { id: id.into(), dept: dept.into(), status: status.into(), ..Default::default() };
        let prev = [
            s("a", "Terra", "busy"),
            s("b", "Mars", "busy"),
            s("c", "Luna", "idle"),
            s("d", "Io", "waiting"),
            s("e", "Terra", "busy"),
            s("f", "Venus", "busy"),
            s("g", "Ceres", "shell"),
            s("h", "Pluto", "waiting"),
            s("i", "Eris", "busy"),
        ];
        let now = [s("a", "Terra", "idle"), s("c", "Luna", "idle"), s("d", "Io", "idle"), s("e", "Terra", "idle"), s("f", "Venus", "busy"), s("g", "Ceres", "idle"), s("i", "Eris", "shell")];
        // a: busy to idle; b: busy to gone; c: idle to idle; d: waiting to idle; e: Terra again; f: still busy;
        // g: shell to idle; h: waiting to gone (any session that leaves the roster); i: busy to shell, still working
        assert_eq!(scribes_done(&prev, &now), ["Terra", "Mars", "Ceres", "Pluto"]);
        assert!(scribes_done(&[], &now).is_empty(), "the first tick");
        assert!(scribes_done(&now, &now).is_empty());
    }

    #[test]
    fn a_main_verdict_is_a_chronicon_event_of_the_department() {
        let target = Target { repo: Repo { owner: "o".into(), name: "r".into() }, branch: "main".into(), sha: SHA.into() };
        let m = |ended: Ended| MainEnded { dept: "Terra".into(), target: target.clone(), ended };
        let pass = main_verdict_event(&m(Ended::Pass), 7).unwrap();
        assert_eq!((pass.kind.as_str(), pass.session_id.as_str(), pass.name.as_str(), pass.dept.as_str(), pass.ts), ("ci-pass", "", "Terra", "Terra", 7));
        assert_eq!(pass.detail, "main · 5d6e7f8");
        let fail = main_verdict_event(&m(Ended::Fail("build (ubuntu)".into())), 8).unwrap();
        assert_eq!((fail.kind.as_str(), fail.detail.as_str()), ("ci-fail", "main · 5d6e7f8 · build (ubuntu)"));
        for e in [Ended::Timeout, Ended::Error, Ended::NoCi, Ended::Skipped("gh not found".into())] {
            assert!(main_verdict_event(&m(e.clone()), 1).is_none(), "{e:?}");
        }
        // an ending before any head: no commit, no event, no panic
        let early = MainEnded { dept: "Terra".into(), target: Target { sha: String::new(), ..target.clone() }, ended: Ended::Skipped("gh not found".into()) };
        assert!(main_verdict_event(&early, 1).is_none());
    }

    fn finished(session: Option<&str>, ended: Ended) -> Finished {
        let who = Who { session_id: session.map(String::from), name: "terra-77".into(), dept: "Terra".into(), cwd: "/w".into() };
        Finished { who, target: Target { repo: Repo { owner: "o".into(), name: "r".into() }, branch: "feat/x".into(), sha: SHA.into() }, ended }
    }

    #[test]
    fn a_verdict_is_a_chronicon_event_of_the_pushing_session() {
        let pass = verdict_event(&finished(Some("s1"), Ended::Pass), 7).unwrap();
        assert_eq!((pass.kind.as_str(), pass.session_id.as_str(), pass.name.as_str(), pass.dept.as_str(), pass.ts), ("ci-pass", "s1", "terra-77", "Terra", 7));
        assert_eq!(pass.detail, "feat/x · 5d6e7f8");
        let fail = verdict_event(&finished(Some("s1"), Ended::Fail("build (ubuntu)".into())), 8).unwrap();
        assert_eq!(fail.kind, "ci-fail");
        assert_eq!(fail.detail, "feat/x · 5d6e7f8 · build (ubuntu)", "the branch and the failed check");
        for e in [Ended::Timeout, Ended::Error, Ended::NoCi, Ended::Skipped("gh not found".into())] {
            assert!(verdict_event(&finished(Some("s1"), e.clone()), 1).is_none(), "{e:?}");
        }
        assert!(verdict_event(&finished(None, Ended::Pass), 1).is_none(), "no session: not a push watch's");
    }

    #[test]
    fn the_hub_drops_what_waits_when_the_setting_goes_off_and_keeps_each_folder_once() {
        let (d, push) = pushing("hub");
        let hub = Hub::default();
        let folders = vec![("Terra".to_string(), "/w".to_string())];
        let done = vec!["Terra".to_string()];
        hub.submit(true, vec![push.clone()], folders.clone(), done.clone());
        hub.submit(true, vec![], folders.clone(), done.clone());
        {
            let i = crate::lock(&hub.inbox);
            assert!(i.enabled);
            assert_eq!((i.pushes.len(), i.folders.len(), i.done.len()), (1, 1, 1), "the folder and its scribe done wait once");
        }
        hub.submit(false, vec![push], folders, done);
        let got = hub.next();
        assert!(!got.enabled && got.pushes.is_empty() && got.folders.is_empty() && got.done.is_empty(), "nothing from before reaches gh");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn the_hub_shows_what_the_worker_published() {
        let (d, push) = pushing("hub-view");
        let gh = Stub::new(running());
        let (hub, mut w) = (Hub::default(), Worker::default());
        assert!(hub.card("s1").is_none() && hub.lamps().is_empty());
        let step = w.step(&gh, T0, input(true, vec![push], &[]));
        hub.publish(&w, step.finished, step.mains);
        assert_eq!(hub.card("s1").map(|c| c.state), Some(CiStatus::Running));
        assert!(hub.lamps().is_empty(), "a push lights no department lamp of its own: the lamps are the main trackers'");
        assert!(hub.take_verdicts().is_empty() && hub.take_main_verdicts().is_empty());
        assert!(hub.open_url_for("s1").unwrap().ends_with("/checks"));
        assert!(hub.open_url_for("nobody").is_err());
        let _ = fs::remove_dir_all(&d);
    }

    // ---- review fixes: the switch mid-batch, a publish per poll, the repo's source, a truncated list ----

    /// Records each call and flips the switch off during the first one.
    struct Flip<'a> {
        calls: RefCell<Vec<String>>,
        on: &'a AtomicBool,
    }

    impl Gh for Flip<'_> {
        fn run(&self, args: &[&str]) -> Result<String, GhError> {
            self.calls.borrow_mut().push(args.join(" "));
            self.on.store(false, Ordering::SeqCst);
            Ok(runs(&[("a", "in_progress", None)]))
        }
    }

    #[test]
    fn a_batch_stops_at_the_switch_no_gh_call_after_it_goes_off() {
        let (d, mut w) = two_watches("flip");
        let on = AtomicBool::new(true);
        let flip = Flip { calls: RefCell::default(), on: &on };
        let gated = Gated { inner: &flip, on: &on };
        w.tick(&gated, T0 + 20_000, true);
        assert_eq!(flip.calls.borrow().len(), 1, "the call that flipped it was the last: {:?}", flip.calls.borrow());
        w.tick(&gated, T0 + 50_000, true);
        assert_eq!(flip.calls.borrow().len(), 1, "and none on the next round either");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn the_hub_gate_follows_submit() {
        let hub = Hub::default();
        let stub = Stub::always(Ok("x".into()));
        let gated = Gated { inner: &stub, on: &hub.on };
        hub.submit(true, vec![], vec![], vec![]);
        assert!(gated.run(&["api", "x"]).is_ok());
        hub.submit(false, vec![], vec![], vec![]);
        assert!(gated.run(&["api", "x"]).is_err());
        assert_eq!(stub.log().len(), 1, "the refused call never reached gh");
    }
}
