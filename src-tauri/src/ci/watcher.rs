use super::*;
use crate::{
    chronicle::CiPush,
    registry::{CiState, CiStatus},
};
use serde_json::Value;
use std::{collections::HashMap, path::Path};

// ---- the watches ------------------------------------------------------------------------------------------------

/// Who a watch was started for: the pushing session.
#[derive(Clone, Debug, PartialEq)]
pub struct Who {
    pub session_id: Option<String>,
    pub name: String,
    pub dept: String,
    pub cwd: String,
}

/// How a watch ended.
#[derive(Clone, Debug, PartialEq)]
pub enum Ended {
    Pass,
    /// The first failed check.
    Fail(String),
    Timeout,
    Error,
    /// No CI for the branch: ends silently.
    NoCi,
    /// `gh` missing, not logged in, or no access: the reason, for Settings > Status.
    Skipped(String),
    /// A main tracker's good answer after a `Skipped` or `Error`: Settings > Status back to ready. Never a Chronicon
    /// record, and never a push watch's ending.
    Ready,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Finished {
    pub who: Who,
    pub target: Target,
    pub ended: Ended,
}

struct Watch {
    id: u64,
    who: Who,
    target: Target,
    started_ms: i64,
    next_ms: i64,
    /// The checks the last poll saw, for the two-stable-polls rule.
    prev_ids: Option<Vec<String>>,
    failures: u32,
}

/// What the card of a session shows; `id` orders them (higher is newer).
struct Entry {
    id: u64,
    who: Who,
    ci: CiState,
    /// The watched commit, for the card's click (`open_target`).
    target: Target,
}

enum Poll {
    Keep,
    End(Ended),
    Pause(i64),
}

/// Every CI watch of the run, and what they show. Driven by `tick` with the clock passed in (epoch ms).
#[derive(Default)]
pub struct Watcher {
    watches: Vec<Watch>,
    entries: Vec<Entry>,
    next_id: u64,
    /// Every watch waits until this time (a rate limit).
    paused_until_ms: i64,
}

fn ci_state(t: &Target, state: CiStatus) -> CiState {
    CiState { repo: t.repo.slug(), branch: t.branch.clone(), sha7: t.sha7().into(), state, done: 0, total: 0, failed: None }
}

pub(crate) fn same_branch(a: &Target, b: &Target) -> bool {
    a.repo.slug().eq_ignore_ascii_case(&b.repo.slug()) && a.branch == b.branch
}

/// The core rate limit's reset (epoch seconds), from `gh api rate_limit` (which GitHub does not count).
pub(crate) fn rate_limit_reset(gh: &dyn Gh) -> Option<i64> {
    let v: Value = serde_json::from_str(&gh.run(&["api", "rate_limit"]).ok()?).ok()?;
    v["resources"]["core"]["reset"].as_i64()
}

impl Watcher {
    /// A live push by a session. With `enabled` false: nothing, and no `gh` call ever follows. Returns whether a watch
    /// started.
    pub fn on_push(&mut self, enabled: bool, push: &CiPush, now_ms: i64) -> bool {
        if !enabled {
            return false;
        }
        let Some(target) = resolve_push(Path::new(&push.cwd), &push.command, &push.output) else { return false };
        let who = Who { session_id: Some(push.session_id.clone()), name: push.name.clone(), dept: push.dept.clone(), cwd: push.cwd.clone() };
        self.start(target, who, now_ms);
        true
    }

    fn start(&mut self, target: Target, who: Who, now_ms: i64) {
        // a new push to the same repo and branch replaces that watch; the same session's last card line goes too
        let replaced: Vec<u64> = self.watches.iter().filter(|w| same_branch(&w.target, &target)).map(|w| w.id).collect();
        self.watches.retain(|w| !replaced.contains(&w.id));
        self.entries.retain(|e| !replaced.contains(&e.id) && (e.who.session_id.is_none() || e.who.session_id != who.session_id));
        while self.watches.len() >= MAX_WATCHES {
            let dropped = self.watches.remove(0).id; // the oldest
            self.entries.retain(|e| e.id != dropped);
        }
        self.next_id += 1;
        let id = self.next_id;
        // running from the push on (a main tracker mirrors it at once), its first call `FIRST_CALL_MS` later
        self.entries.push(Entry { id, who: who.clone(), ci: ci_state(&target, CiStatus::Running), target: target.clone() });
        self.watches.push(Watch { id, who, target, started_ms: now_ms, next_ms: now_ms + FIRST_CALL_MS, prev_ids: None, failures: 0 });
    }

    /// Runs every due poll, one `gh` call at a time, and returns the watches that ended. With `enabled` false every
    /// watch and its lamp are dropped and no call is made. While a rate limit pauses, nothing runs.
    #[cfg(test)]
    pub fn tick(&mut self, gh: &dyn Gh, now_ms: i64, enabled: bool) -> Vec<Finished> {
        self.tick_with(gh, now_ms, enabled, &mut |_| {})
    }

    /// `tick`, calling `after_poll` with the watcher after each poll, so a slow `gh` call does not hold back what the
    /// polls before it learned.
    pub fn tick_with(&mut self, gh: &dyn Gh, now_ms: i64, enabled: bool, after_poll: &mut dyn FnMut(&Watcher)) -> Vec<Finished> {
        if !enabled {
            self.watches.clear();
            self.entries.clear();
            return vec![];
        }
        let mut finished = vec![];
        if now_ms < self.paused_until_ms {
            return finished;
        }
        let mut i = 0;
        while i < self.watches.len() {
            if now_ms < self.watches[i].next_ms {
                i += 1;
                continue;
            }
            match self.poll(i, gh, now_ms) {
                Poll::Keep => i += 1,
                Poll::End(ended) => {
                    let w = self.watches.remove(i);
                    self.set_ended(&w, &ended);
                    finished.push(Finished { who: w.who, target: w.target, ended });
                }
                Poll::Pause(until) => {
                    self.paused_until_ms = until;
                    break;
                }
            }
            after_poll(self);
        }
        finished
    }

    /// One poll of watch `i`: the cap, the two `gh` calls, the verdict.
    fn poll(&mut self, i: usize, gh: &dyn Gh, now_ms: i64) -> Poll {
        let w = &self.watches[i];
        if now_ms - w.started_ms >= CAP_MS {
            return Poll::End(Ended::Timeout);
        }
        let fetched = gh.run(&["api", &w.target.api("check-runs?per_page=100")]).and_then(|runs| Ok((runs, gh.run(&["api", &w.target.api("status")])?)));
        let snap = fetched.and_then(|(runs, status)| evaluate(&runs, &status).map_err(GhError::Other));
        let w = &mut self.watches[i];
        w.next_ms = (now_ms + POLL_MS).min(w.started_ms + CAP_MS);
        let snap = match snap {
            Ok(s) => s,
            Err(GhError::Missing) => return Poll::End(Ended::Skipped("gh not found".into())),
            Err(GhError::NotLoggedIn) => return Poll::End(Ended::Skipped("gh not logged in".into())),
            Err(GhError::NoAccess) => return Poll::End(Ended::Skipped(format!("no access to {}", w.target.repo.slug()))),
            Err(GhError::RateLimit(reset)) => {
                w.next_ms = now_ms; // due again the moment the pause is over
                let reset_ms = reset.or_else(|| rate_limit_reset(gh)).map_or(now_ms + DEFAULT_PAUSE_MS, |s| s * 1000);
                return Poll::Pause(reset_ms.max(now_ms + 5_000));
            }
            Err(GhError::Other(_)) => {
                w.failures += 1;
                return if w.failures >= MAX_FAILURES { Poll::End(Ended::Error) } else { Poll::Keep };
            }
        };
        w.failures = 0;
        let stable = w.prev_ids.as_ref() == Some(&snap.ids);
        w.prev_ids = Some(snap.ids.clone());
        let (id, started) = (w.id, w.started_ms);
        match snap.verdict {
            Verdict::Fail(check) => Poll::End(Ended::Fail(check)),
            Verdict::Pass if stable => Poll::End(Ended::Pass),
            Verdict::NoCi if now_ms - started >= NO_CI_MS => Poll::End(Ended::NoCi),
            _ => {
                if let Some(e) = self.entries.iter_mut().find(|e| e.id == id) {
                    e.ci.state = CiStatus::Running;
                    (e.ci.done, e.ci.total) = (snap.done, snap.total);
                }
                Poll::Keep
            }
        }
    }

    /// Records how watch `w` ended on its card and lamp (if a later push of the session did not remove the line).
    fn set_ended(&mut self, w: &Watch, ended: &Ended) {
        let Some(e) = self.entries.iter_mut().find(|e| e.id == w.id) else { return };
        (e.ci.state, e.ci.failed) = match ended {
            Ended::Pass => (CiStatus::Pass, None),
            Ended::Fail(c) => (CiStatus::Fail, Some(c.clone())),
            Ended::Timeout => (CiStatus::Timeout, None),
            Ended::Error => (CiStatus::Error, None),
            Ended::NoCi | Ended::Skipped(_) | Ended::Ready => (CiStatus::None, None),
        };
        if *ended == Ended::Pass {
            e.ci.done = e.ci.total;
        }
    }

    /// The card line of a session: its latest push's CI; None before it pushed, or when no CI was found.
    #[cfg(test)]
    pub fn card(&self, session_id: &str) -> Option<CiState> {
        self.entries.iter().find(|e| e.who.session_id.as_deref() == Some(session_id)).map(|e| e.ci.clone()).filter(|c| c.state != CiStatus::None)
    }

    /// The CI of a running watch on `repo`'s `branch`, from the moment its push started it (state `running`, before its
    /// first call), with its commit: a main tracker on that branch shows it, opens that commit, and makes no call of its
    /// own. None once the watch ended.
    pub fn live_on(&self, repo: &Repo, branch: &str) -> Option<(Target, CiState)> {
        let slug = repo.slug();
        let w = self.watches.iter().find(|w| w.target.branch == branch && w.target.repo.slug().eq_ignore_ascii_case(&slug))?;
        self.entries.iter().find(|e| e.id == w.id).map(|e| (w.target.clone(), e.ci.clone()))
    }

    /// Every session's card line (a session id and its CI), the ones with something to show.
    pub fn cards(&self) -> HashMap<String, CiState> {
        self.entries.iter().filter(|e| e.ci.state != CiStatus::None).filter_map(|e| Some((e.who.session_id.clone()?, e.ci.clone()))).collect()
    }

    /// What `ci_open` may open: each watch's commit, with its session and folder.
    pub fn links(&self) -> Vec<Link> {
        self.entries.iter().map(|e| Link { id: e.id, session_id: e.who.session_id.clone(), dept: e.who.dept.clone(), state: e.ci.state, target: e.target.clone() }).collect()
    }

    /// The time (epoch ms) a rate limit holds every watch until; in the past when none does.
    pub fn paused_until(&self) -> i64 {
        self.paused_until_ms
    }

    /// Holds every watch until `until_ms` (a rate limit a main tracker met); the later of the two pauses wins.
    pub fn pause(&mut self, until_ms: i64) {
        self.paused_until_ms = self.paused_until_ms.max(until_ms);
    }

    /// Watches running now.
    #[cfg(test)]
    pub fn len(&self) -> usize {
        self.watches.len()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ci::{fixtures::*, testgh::*};
    use serde_json::json;
    use std::fs;

    // ---- the watch state machine, with a fake clock and a recording stub ----

    #[test]
    fn the_first_call_is_20_seconds_after_the_push_then_every_30() {
        let (d, push) = pushing("clock");
        let mut w = Watcher::default();
        assert!(w.on_push(true, &push, T0));
        let gh = Stub::new(polls(3, &[("a", "in_progress", None)], &[]));
        assert!(w.tick(&gh, T0, true).is_empty() && w.tick(&gh, T0 + 19_999, true).is_empty());
        assert!(gh.log().is_empty(), "nothing before 20 s");
        w.tick(&gh, T0 + 20_000, true);
        assert_eq!(gh.log().len(), 2, "check-runs and status");
        assert_eq!(gh.log()[0], format!("api repos/o/r/commits/{SHA}/check-runs?per_page=100"), "the real repo path, never {{owner}}/{{repo}}");
        assert_eq!(gh.log()[1], format!("api repos/o/r/commits/{SHA}/status"));
        w.tick(&gh, T0 + 49_999, true);
        assert_eq!(gh.log().len(), 2, "next poll 30 s later");
        w.tick(&gh, T0 + 50_000, true);
        assert_eq!(gh.log().len(), 4);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn pass_needs_two_polls_that_saw_the_same_checks() {
        let (d, push) = pushing("stable");
        let mut w = Watcher::default();
        w.on_push(true, &push, T0);
        let both = [ok("build"), ok("e2e")];
        let gh = Stub::new(
            [
                poll_answers(&[ok("build")], &[]),                          // 20 s: all passed, but a first look
                poll_answers(&[ok("build"), ("e2e", "queued", None)], &[]), // 50 s: a workflow registered late
                poll_answers(&both, &[]),                                   // 80 s: all passed, the set as at 50 s
            ]
            .concat(),
        );
        assert!(w.tick(&gh, T0 + 20_000, true).is_empty());
        assert_eq!(w.card("s1").map(|c| (c.state, c.done, c.total)), Some((CiStatus::Running, 1, 1)), "one poll is not a pass");
        assert!(w.tick(&gh, T0 + 50_000, true).is_empty());
        assert_eq!(w.card("s1").map(|c| (c.state, c.done, c.total)), Some((CiStatus::Running, 1, 2)));
        let done = w.tick(&gh, T0 + 80_000, true);
        assert_eq!(done.iter().map(|f| f.ended.clone()).collect::<Vec<_>>(), [Ended::Pass]);
        assert_eq!(w.card("s1").map(|c| (c.state, c.done, c.total)), Some((CiStatus::Pass, 2, 2)));
        assert_eq!(w.len(), 0, "the watch ended");
        assert_eq!((done[0].who.dept.as_str(), done[0].who.name.as_str()), ("Terra", "terra-77"));
        assert_eq!(checks_url(&done[0].target), format!("https://github.com/o/r/commit/{SHA}/checks"));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_pass_with_a_changed_set_waits_one_more_poll() {
        let (d, push) = pushing("changed");
        let mut w = Watcher::default();
        w.on_push(true, &push, T0);
        let gh = Stub::new([poll_answers(&[ok("a")], &[]), polls(2, &[ok("a"), ok("b")], &[])].concat());
        assert!(w.tick(&gh, T0 + 20_000, true).is_empty());
        assert!(w.tick(&gh, T0 + 50_000, true).is_empty(), "b appeared: not the same set");
        assert_eq!(w.tick(&gh, T0 + 80_000, true).len(), 1);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_failure_ends_the_watch_at_the_first_poll_that_sees_it() {
        let (d, push) = pushing("fail");
        let mut w = Watcher::default();
        w.on_push(true, &push, T0);
        let gh = Stub::new(poll_answers(&[("build", "completed", Some("failure")), ("e2e", "in_progress", None)], &[]));
        assert_eq!(ended(w.tick(&gh, T0 + 20_000, true)), [Ended::Fail("build".into())]);
        let card = w.card("s1").unwrap();
        assert_eq!((card.state, card.failed.as_deref(), card.branch.as_str(), card.sha7.as_str(), card.repo.as_str()), (CiStatus::Fail, Some("build"), "main", "5d6e7f8", "o/r"));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn no_ci_ends_silently_after_three_minutes() {
        let (d, push) = pushing("noci");
        let mut w = Watcher::default();
        w.on_push(true, &push, T0);
        let gh = Stub::new(polls(40, &[], &[]));
        for s in [20, 50, 80, 110, 140, 170] {
            assert!(w.tick(&gh, T0 + s * 1000, true).is_empty(), "{s} s: still waiting for a check to register");
            assert_eq!(w.card("s1").map(|c| c.state), Some(CiStatus::Running), "amber while it may still register");
        }
        assert_eq!(ended(w.tick(&gh, T0 + 200_000, true)), [Ended::NoCi], "the first poll after 3 min");
        assert_eq!(w.card("s1"), None, "no card line");
        assert_eq!(w.live_on(&o_r(), "main"), None, "ended: nothing for a main tracker to mirror");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn thirty_minutes_without_a_verdict_is_a_timeout() {
        let (d, push) = pushing("cap");
        let mut w = Watcher::default();
        w.on_push(true, &push, T0);
        let gh = Stub::new(polls(100, &[("slow", "in_progress", None)], &[]));
        let mut at = T0 + 20_000;
        while at < T0 + CAP_MS {
            assert!(w.tick(&gh, at, true).is_empty(), "running at {}", at - T0);
            at += 30_000;
        }
        let calls = gh.log().len();
        assert_eq!(ended(w.tick(&gh, T0 + CAP_MS - 1, true)), [], "not yet");
        assert_eq!(ended(w.tick(&gh, T0 + CAP_MS, true)), [Ended::Timeout], "due exactly at the cap");
        assert_eq!(gh.log().len(), calls, "no call to say so");
        assert_eq!(w.card("s1").map(|c| c.state), Some(CiStatus::Timeout));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_new_push_to_the_same_branch_replaces_the_watch() {
        let (d, push) = pushing("replace");
        let mut w = Watcher::default();
        w.on_push(true, &push, T0);
        let again = CiPush { session_id: "s2".into(), name: "other".into(), ..push.clone() };
        assert!(w.on_push(true, &again, T0 + 5_000));
        assert_eq!(w.len(), 1, "one watch per repo and branch");
        assert_eq!(w.card("s1"), None, "the replaced push has no line");
        assert!(w.card("s2").is_some());
        w.on_push(true, &push, T0 + 6_000);
        assert_eq!((w.len(), w.card("s2")), (1, None));
        assert!(w.card("s1").is_some());
        let gh = Stub::new(poll_answers(&[ok("a")], &[]));
        w.tick(&gh, T0 + 6_000 + 19_999, true);
        assert!(gh.log().is_empty(), "the new watch starts its own 20 s");
        w.tick(&gh, T0 + 6_000 + 20_000, true);
        assert_eq!(gh.log().len(), 2);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn at_most_eight_watches_a_ninth_drops_the_oldest() {
        let d = temp("eight");
        let r = repo(&d, "b0", "git@github.com:o/r.git", None);
        let mut w = Watcher::default();
        for i in 0..9 {
            let branch = format!("b{i}");
            let sha = format!("{i:x}").repeat(40);
            fs::write(r.join(".git/refs/remotes/origin").join(&branch), format!("{sha}\n")).unwrap();
            let out = format!("To github.com:o/r.git\n   1a2b3c4..{}  {branch} -> {branch}\n", &sha[..7]);
            let push = CiPush { session_id: format!("s{i}"), name: format!("n{i}"), dept: format!("D{i}"), cwd: r.to_string_lossy().into_owned(), command: "git push".into(), output: out };
            assert!(w.on_push(true, &push, T0 + i), "{i}");
            assert_eq!(w.len(), (i as usize + 1).min(MAX_WATCHES));
        }
        assert_eq!(w.card("s0"), None, "the oldest was dropped, its line with it");
        assert!((1..9).all(|i| w.card(&format!("s{i}")).is_some()));
        assert_eq!(w.live_on(&o_r(), "b0"), None, "the dropped watch is not mirrored");
        assert!(w.live_on(&o_r(), "b8").is_some());
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_rate_limit_pauses_every_watch_until_the_reset() {
        let (d, push) = pushing("rate");
        let mut w = Watcher::default();
        w.on_push(true, &push, T0);
        let reset = (T0 + 120_000) / 1000;
        let gh = Stub::new([vec![Err(GhError::RateLimit(Some(reset)))], poll_answers(&[("a", "in_progress", None)], &[])].concat());
        assert!(w.tick(&gh, T0 + 20_000, true).is_empty());
        assert_eq!(gh.log().len(), 1, "the call that hit the limit");
        w.tick(&gh, T0 + 50_000, true);
        w.tick(&gh, T0 + 119_999, true);
        assert_eq!(gh.log().len(), 1, "paused until the reset");
        assert_eq!(w.card("s1").map(|c| c.state), Some(CiStatus::Running), "a pause is not a failure");
        w.tick(&gh, T0 + 120_000, true);
        assert_eq!(gh.log().len(), 3, "resumed: both calls");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_rate_limit_without_a_reset_asks_gh_for_it() {
        let (d, push) = pushing("rate2");
        let mut w = Watcher::default();
        w.on_push(true, &push, T0);
        let reset = (T0 + 300_000) / 1000;
        let gh = Stub::new(vec![Err(GhError::RateLimit(None)), Ok(json!({"resources": {"core": {"reset": reset}}}).to_string())]);
        w.tick(&gh, T0 + 20_000, true);
        assert_eq!(gh.log()[1], "api rate_limit");
        w.tick(&gh, T0 + 299_999, true);
        assert_eq!(gh.log().len(), 2, "still paused");
        // gh cannot say either: a minute
        let mut w2 = Watcher::default();
        w2.on_push(true, &push, T0);
        let gh2 = Stub::new(vec![Err(GhError::RateLimit(None)), Err(GhError::Other("no".into()))]);
        w2.tick(&gh2, T0 + 20_000, true);
        w2.tick(&gh2, T0 + 20_000 + DEFAULT_PAUSE_MS - 1, true);
        assert_eq!(gh2.log().len(), 2);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn three_failures_in_a_row_end_the_watch_with_error() {
        let (d, push) = pushing("errors");
        let mut w = Watcher::default();
        w.on_push(true, &push, T0);
        let boom = || Err(GhError::Other("boom".into()));
        let mut script = vec![boom(), boom()];
        script.extend(poll_answers(&[("a", "in_progress", None)], &[])); // a poll that works resets the count
        script.extend([boom(), boom(), boom()]);
        let gh = Stub::new(script);
        let mut tick = |s: i64| w.tick(&gh, T0 + s * 1000, true);
        assert!(tick(20).is_empty() && tick(50).is_empty(), "two failures");
        assert!(tick(80).is_empty(), "then a good poll");
        assert!(tick(110).is_empty() && tick(140).is_empty());
        assert_eq!(ended(tick(170)), [Ended::Error]);
        assert_eq!(w.card("s1").map(|c| c.state), Some(CiStatus::Error));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn an_unreadable_answer_counts_as_a_failure() {
        let (d, push) = pushing("junk");
        let mut w = Watcher::default();
        w.on_push(true, &push, T0);
        let gh = Stub::always(Ok("<html>".into()));
        assert!(w.tick(&gh, T0 + 20_000, true).is_empty() && w.tick(&gh, T0 + 50_000, true).is_empty());
        assert_eq!(ended(w.tick(&gh, T0 + 80_000, true)), [Ended::Error]);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn gh_missing_logged_out_or_no_access_ends_the_watch_with_its_reason() {
        for (err, reason) in [(GhError::Missing, "gh not found"), (GhError::NotLoggedIn, "gh not logged in"), (GhError::NoAccess, "no access to o/r")] {
            let (d, push) = pushing("skip");
            let mut w = Watcher::default();
            w.on_push(true, &push, T0);
            let gh = Stub::always(Err(err));
            assert_eq!(ended(w.tick(&gh, T0 + 20_000, true)), [Ended::Skipped(reason.into())]);
            assert_eq!(gh.log().len(), 1, "no retry");
            assert_eq!(w.card("s1"), None, "no card line");
            assert_eq!(w.live_on(&o_r(), "main"), None, "ended: nothing for a main tracker to mirror");
            let _ = fs::remove_dir_all(&d);
        }
    }

    #[test]
    fn with_ci_off_nothing_starts_and_no_gh_process_is_spawned() {
        let (d, push) = pushing("off");
        let mut w = Watcher::default();
        assert!(!w.on_push(false, &push, T0));
        assert_eq!(w.len(), 0);
        let gh = Stub::always(Err(GhError::Missing));
        for s in [0, 20, 50, 500, 5000] {
            assert!(w.tick(&gh, T0 + s * 1000, false).is_empty());
        }
        assert!(gh.log().is_empty(), "the stub saw no call");
        // turned off mid-run: the watches and lamps go, and no call follows
        assert!(w.on_push(true, &push, T0));
        assert!(w.tick(&gh, T0 + 1000, false).is_empty());
        assert_eq!((w.len(), w.cards().len(), gh.log().len()), (0, 0, 0));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_push_that_resolves_to_nothing_starts_nothing() {
        let (d, push) = pushing("nothing");
        let mut w = Watcher::default();
        for out in ["Everything up-to-date\n", ""] {
            assert!(!w.on_push(true, &CiPush { output: out.into(), ..push.clone() }, T0));
        }
        assert!(!w.on_push(true, &CiPush { cwd: d.join("nowhere").to_string_lossy().into_owned(), ..push.clone() }, T0));
        assert_eq!(w.len(), 0);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn the_watches_are_published_after_each_poll() {
        let (d, mut w) = two_watches("per-poll");
        let mut script = poll_answers(&[("a", "in_progress", None)], &[]);
        script.extend(poll_answers(&[("a", "in_progress", None)], &[]));
        let gh = Stub::new(script);
        let mut seen = vec![];
        w.tick_with(&gh, T0 + 20_000, true, &mut |w| seen.push(gh.log().len() + 100 * w.len()));
        assert_eq!(seen, [202, 204], "called after the first poll's two gh calls, then after the second's");
        let _ = fs::remove_dir_all(&d);
    }
}
