//! Test fixtures shared by the `ci` test modules: recorded-shape `gh api` JSON, a pushed fake repo, the clock.
use super::{testgh::*, *};
use crate::chronicle::CiPush;
use serde_json::{json, Value};
use std::{fs, path::PathBuf};

pub(super) const SHA: &str = "5d6e7f80123456789abcdef0123456789abcdef0";
pub(super) const PUSHED: &str = "To github.com:o/r.git\n   1a2b3c4..5d6e7f8  main -> main\n";

// ---- recorded-shape `gh api` JSON (trimmed to the fields read) ----

pub(super) type Runs<'a> = &'a [(&'a str, &'a str, Option<&'a str>)];

pub(super) fn runs(list: Runs) -> String {
    let r: Vec<Value> = list.iter().map(|(n, s, c)| json!({"id": 1, "name": n, "status": s, "conclusion": c, "head_sha": SHA})).collect();
    json!({"total_count": r.len(), "check_runs": r}).to_string()
}

pub(super) fn statuses(list: &[(&str, &str)]) -> String {
    let s: Vec<Value> = list.iter().map(|(c, st)| json!({"context": c, "state": st})).collect();
    // GitHub's combined state is "pending" when there are no statuses at all
    json!({"state": "pending", "sha": SHA, "total_count": s.len(), "statuses": s}).to_string()
}

pub(super) fn ok(c: &str) -> (&str, &str, Option<&str>) {
    (c, "completed", Some("success"))
}

pub(super) fn o_r() -> Repo {
    Repo { owner: "o".into(), name: "r".into() }
}

/// One poll's two answers: check-runs, then status.
pub(super) fn poll_answers(r: Runs, s: &[(&str, &str)]) -> Vec<Result<String, GhError>> {
    vec![Ok(runs(r)), Ok(statuses(s))]
}

/// `n` polls of the same answers.
pub(super) fn polls(n: usize, r: Runs, s: &[(&str, &str)]) -> Vec<Result<String, GhError>> {
    (0..n).flat_map(|_| poll_answers(r, s)).collect()
}

pub(super) const T0: i64 = 1_000_000;

/// A fake repo whose `main` has pushed `SHA`, and the live push record for it.
pub(super) fn pushing(name: &str) -> (PathBuf, CiPush) {
    let d = temp(name);
    let r = repo(&d, "main", "git@github.com:o/r.git", Some(("main", SHA)));
    let push = CiPush { session_id: "s1".into(), name: "terra-77".into(), dept: "Terra".into(), cwd: r.to_string_lossy().into_owned(), command: "git push".into(), output: PUSHED.into() };
    (d, push)
}

pub(super) fn ended(f: Vec<Finished>) -> Vec<Ended> {
    f.into_iter().map(|f| f.ended).collect()
}

/// Two watches in two folders of one fake repo, both due at `T0 + 20 s`.
pub(super) fn two_watches(name: &str) -> (PathBuf, Watcher) {
    let d = temp(name);
    let r = repo(&d, "b0", "git@github.com:o/r.git", None);
    let mut w = Watcher::default();
    for i in 0..2 {
        let branch = format!("b{i}");
        let sha = format!("{i:x}").repeat(40);
        fs::write(r.join(".git/refs/remotes/origin").join(&branch), format!("{sha}\n")).unwrap();
        let out = format!("To github.com:o/r.git\n   1a2b3c4..{}  {branch} -> {branch}\n", &sha[..7]);
        let push = CiPush { session_id: format!("s{i}"), name: format!("n{i}"), dept: format!("D{i}"), cwd: r.to_string_lossy().into_owned(), command: "git push".into(), output: out };
        assert!(w.on_push(true, &push, T0));
    }
    (d, w)
}
