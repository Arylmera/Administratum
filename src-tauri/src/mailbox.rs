//! The Mailbox: a GitHub repo where each issue is a conversation and a `to:<side>` label says whose turn it is.
//! Read only. The pure rules (the config, whose turn, the snapshot, what newly turned to me), then the poller that
//! fills them from `gh api graphql` reads (one call per poll), its cache, the `mailbox` event and the toast.
use crate::ci::{Gh, GhError, RealGh};
use chrono::{DateTime, Duration, Utc};
use serde::Serialize;
use serde_json::Value;
use std::{collections::BTreeMap, sync::Mutex};
use tauri::{AppHandle, Emitter};
use tauri_plugin_notification::NotificationExt;

#[derive(Clone, Debug, PartialEq)]
pub struct Config {
    pub enabled: bool,
    pub repo: Option<String>,
    /// My turn label, `to:<name>`.
    pub me: Option<String>,
    pub toast: bool,
}

/// A `to:<name>` label: `to:` and 1-39 of `[A-Za-z0-9_-]`.
fn label_ok(l: &str) -> bool {
    l.strip_prefix("to:").is_some_and(|n| (1..=39).contains(&n.len()) && n.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-')))
}

/// The config from the saved settings (`adm.*` strings): off by default, toast on unless "0".
pub fn config_from(v: &Value) -> Config {
    let s = |k: &str| v[k].as_str().unwrap_or("").trim();
    Config {
        enabled: s("adm.mailbox") == "1",
        repo: Some(s("adm.mailboxRepo")).filter(|r| crate::packs::repo_ok(r)).map(String::from),
        me: Some(s("adm.mailboxMe")).filter(|l| label_ok(l)).map(String::from),
        toast: s("adm.mailboxToast") != "0",
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Turn {
    Yours,
    Theirs,
    Settled,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Conversation {
    pub number: u64,
    pub title: String,
    pub turn: Turn,
    pub flag: Option<String>,
    pub other: Option<String>,
    pub last_by: String,
    pub last_at: String,
    pub url: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveFile {
    pub year: String,
    pub number: u64,
    pub path: String,
    pub title: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub repo: String,
    pub me: String,
    pub at: String,
    pub status: String,
    pub conversations: Vec<Conversation>,
    pub archive: Vec<ArchiveFile>,
}

/// Whose turn a conversation is, and a flag or the other side's name. `None`: closed over 30 days ago, not shown.
/// An open one with exactly the `me` label is yours; with exactly one other `to:` label, theirs; both or neither is
/// yours, flagged "label?" (it needs a human). Closed within 30 days is settled.
pub fn turn_of(state: &str, labels: &[String], closed_at: Option<&str>, me: &str, now: DateTime<Utc>) -> Option<(Turn, Option<String>)> {
    if state.eq_ignore_ascii_case("closed") {
        return if long_closed(closed_at, now) { None } else { Some((Turn::Settled, None)) };
    }
    // GitHub labels are case-insensitive; a bare `to:` names no side
    let mine = labels.iter().any(|l| l.eq_ignore_ascii_case(me));
    let others: Vec<&str> = labels.iter().map(String::as_str).filter(|l| side_of(l).is_some() && !l.eq_ignore_ascii_case(me)).collect();
    Some(match (mine, others.as_slice()) {
        (true, []) => (Turn::Yours, None),
        (false, [one]) => (Turn::Theirs, side_of(one).map(capitalised)),
        _ => (Turn::Yours, Some("label?".to_string())),
    })
}

/// Closed over 30 days ago: no longer shown. No usable time is not over.
fn long_closed(closed_at: Option<&str>, now: DateTime<Utc>) -> bool {
    closed_at.and_then(|t| t.parse::<DateTime<Utc>>().ok()).is_some_and(|t| now - t > Duration::days(30))
}

/// The name of a `to:<name>` label (`to:` in any case, a non-empty name).
fn side_of(l: &str) -> Option<&str> {
    let (p, n) = (l.get(..3)?, l.get(3..)?);
    (p.eq_ignore_ascii_case("to:") && !n.is_empty()).then_some(n)
}

fn capitalised(s: &str) -> String {
    let mut c = s.chars();
    c.next().map(|f| f.to_uppercase().chain(c).collect()).unwrap_or_default()
}

/// Numbers that are yours in `next` and were not yours in `prev`. No `prev` (the first poll) is a baseline: none.
pub fn newly_yours(prev: Option<&Snapshot>, next: &Snapshot) -> Vec<u64> {
    let Some(prev) = prev else { return vec![] };
    let was = |n: u64| prev.conversations.iter().any(|c| c.number == n && c.turn == Turn::Yours);
    next.conversations.iter().filter(|c| c.turn == Turn::Yours && !was(c.number)).map(|c| c.number).collect()
}

// ---- the poller -------------------------------------------------------------------------------------------------

/// The least time between two polls: the CI watcher shares the rate limit.
const FLOOR_SECS: i64 = 120;

/// What is kept of an issue between polls: the issue, and the last comment's author and time.
#[derive(Clone, Debug)]
struct Cached {
    title: String,
    state: String,
    labels: Vec<String>,
    closed_at: Option<String>,
    last_by: String,
    last_at: String,
}

/// The poller's memory: the issues by number, the archive listing and the last snapshot. A new repo or label starts
/// from nothing.
#[derive(Default)]
pub struct Mailbox {
    key: Option<(String, String)>,
    issues: BTreeMap<u64, Cached>,
    archive: Option<Vec<ArchiveFile>>,
    snap: Option<Snapshot>,
    last: Option<DateTime<Utc>>,
    /// A poll succeeded: the next ones can toast.
    based: bool,
    toast: Option<String>,
    /// The poller went from a snapshot to off: the UI is to be cleared, once.
    cleared: bool,
}

/// The status a panicking poll leaves.
const POLL_FAILED: &str = "mailbox poll failed";

fn status_of(e: &GhError, repo: &str) -> String {
    match e {
        GhError::Missing => "gh not found".into(),
        GhError::NotLoggedIn => "gh not logged in".into(),
        GhError::NoAccess => format!("no access to {repo}"),
        GhError::RateLimit(_) => "gh rate limited".into(),
        GhError::Other(m) => m.clone(),
    }
}

fn json_of(text: &str) -> Result<Value, GhError> {
    serde_json::from_str(text).map_err(|_| GhError::Other("unexpected gh output".into()))
}

fn text(v: &Value, k: &str) -> String {
    v[k].as_str().unwrap_or("").to_string()
}

impl Mailbox {
    /// Whether the floor has passed since the last poll (a failed one counts).
    pub fn due(&self, now: DateTime<Utc>) -> bool {
        self.last.is_none_or(|t| now - t >= Duration::seconds(FLOOR_SECS))
    }

    /// The toast text a poll left, once.
    pub fn take_toast(&mut self) -> Option<String> {
        self.toast.take()
    }

    /// Whether the feature went off since the last call, with a snapshot shown: true once.
    pub fn take_cleared(&mut self) -> bool {
        std::mem::take(&mut self.cleared)
    }

    /// `poll`, but a panic in it is caught: the status says so, the cache stays and the thread goes on.
    pub fn poll_guarded(&mut self, cfg: &Config, gh: &dyn Gh, now: DateTime<Utc>) -> Option<Snapshot> {
        let ran = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| self.poll(cfg, gh, now)));
        let Err(_) = ran else { return ran.unwrap_or(None) };
        let (Some(repo), Some(me)) = (cfg.repo.clone().filter(|_| cfg.enabled), cfg.me.clone()) else { return None };
        let next = match self.snap.clone() {
            Some(p) => Snapshot { status: POLL_FAILED.into(), ..p },
            None => self.build(&repo, &me, now, POLL_FAILED),
        };
        if self.snap.as_ref().is_some_and(|p| Snapshot { at: p.at.clone(), ..next.clone() } == *p) {
            return None;
        }
        self.snap = Some(next.clone());
        Some(next)
    }

    /// One poll when it is due. `Some` only when the snapshot changed (or is the first). Off or incomplete: forgets
    /// everything and calls nothing. A failed call keeps the conversations and sets the status.
    pub fn poll(&mut self, cfg: &Config, gh: &dyn Gh, now: DateTime<Utc>) -> Option<Snapshot> {
        let (Some(repo), Some(me)) = (cfg.repo.clone().filter(|_| cfg.enabled), cfg.me.clone().filter(|_| cfg.enabled)) else {
            let shown = self.snap.is_some() || self.cleared;
            *self = Mailbox { cleared: shown, ..Mailbox::default() };
            return None;
        };
        let key = (repo.clone(), me.clone());
        if self.key.as_ref() != Some(&key) {
            *self = Mailbox { key: Some(key), ..Mailbox::default() };
        }
        if !self.due(now) {
            return None;
        }
        self.toast = None;
        self.last = Some(now);
        let prev = self.snap.clone();
        let next = match self.fetch(gh, &repo, now) {
            Ok((issues, archive)) => {
                self.issues = issues;
                self.archive = Some(archive);
                let next = self.build(&repo, &me, now, "gh ready");
                if self.based && cfg.toast {
                    self.toast = toast_of(prev.as_ref(), &next);
                }
                self.based = true;
                next
            }
            Err(e) => match prev.clone() {
                Some(p) => Snapshot { status: status_of(&e, &repo), ..p },
                None => self.build(&repo, &me, now, &status_of(&e, &repo)),
            },
        };
        let same = prev.as_ref().is_some_and(|p| Snapshot { at: p.at.clone(), ..next.clone() } == *p);
        if same {
            return None;
        }
        self.snap = Some(next.clone());
        Some(next)
    }

    /// The new issue cache and archive, or why not; nothing is kept on failure. One `gh api graphql` call brings the
    /// open issues, the ones closed in the last 30 days, each one's last comment and the archive tree; a list longer
    /// than a page costs one more call per page.
    fn fetch(&self, gh: &dyn Gh, repo: &str, now: DateTime<Utc>) -> Result<(BTreeMap<u64, Cached>, Vec<ArchiveFile>), GhError> {
        let (owner, name) = repo.split_once('/').ok_or_else(|| GhError::Other(format!("not a repo: {repo}")))?;
        let since = (now - Duration::days(30)).format("%Y-%m-%dT%H:%M:%SZ").to_string();
        let mut issues = self.issues.clone();
        let mut archive = vec![];
        // the cursor of the next page of each list; `None` once that list is done
        let mut after: [Option<Option<String>>; 2] = [Some(None), Some(None)];
        for page in 1..=MAX_PAGES {
            let mut args = vec!["api".to_string(), "graphql".into(), "-f".into(), format!("query={POLL_QUERY}")];
            for (k, v) in [("owner", owner), ("name", name), ("since", since.as_str())] {
                args.extend(["-f".into(), format!("{k}={v}")]);
            }
            for (k, a) in ["open", "closed"].iter().zip(&after) {
                args.extend(["-F".into(), format!("{k}={}", a.is_some())]);
                if let Some(Some(c)) = a {
                    args.extend(["-f".into(), format!("{k}After={c}")]);
                }
            }
            args.extend(["-F".into(), format!("archive={}", page == 1)]);
            let data = graphql(gh, &args.iter().map(String::as_str).collect::<Vec<_>>())?;
            let r = &data["repository"];
            if page == 1 {
                archive = archive_of(&r["archive"]);
            }
            for (k, a) in ["open", "closed"].iter().zip(after.iter_mut()) {
                if a.is_none() {
                    continue;
                }
                for it in r[k]["nodes"].as_array().into_iter().flatten() {
                    let Some(n) = it["number"].as_u64() else { continue };
                    let state = text(it, "state");
                    // closed over 30 days ago, only touched since: never shown
                    if state.eq_ignore_ascii_case("closed") && long_closed(it["closedAt"].as_str(), now) {
                        continue;
                    }
                    // the last comment; none: the author
                    let (last_by, last_at) = match it["comments"]["nodes"].as_array().and_then(|c| c.last()) {
                        Some(c) => (text(&c["author"], "login"), text(c, "createdAt")),
                        None => (text(&it["author"], "login"), text(it, "createdAt")),
                    };
                    let labels = it["labels"]["nodes"].as_array().map(|l| l.iter().map(|l| text(l, "name")).collect()).unwrap_or_default();
                    let closed_at = it["closedAt"].as_str().map(String::from);
                    issues.insert(n, Cached { title: text(it, "title"), state, labels, closed_at, last_by, last_at });
                }
                let more = &r[k]["pageInfo"];
                *a = more["endCursor"].as_str().filter(|_| more["hasNextPage"] == true).map(|c| Some(c.to_string()));
            }
            if after.iter().all(Option::is_none) {
                break;
            }
        }
        Ok((issues, archive))
    }

    /// The snapshot of the cache at `now`; issues closed over 30 days ago leave it.
    fn build(&mut self, repo: &str, me: &str, now: DateTime<Utc>, status: &str) -> Snapshot {
        let mut conversations = vec![];
        self.issues.retain(|n, c| match turn_of(&c.state, &c.labels, c.closed_at.as_deref(), me, now) {
            Some((turn, extra)) => {
                let (flag, other) = if turn == Turn::Theirs { (None, extra) } else { (extra, None) };
                conversations.push(Conversation {
                    number: *n,
                    title: c.title.clone(),
                    turn,
                    flag,
                    other,
                    last_by: c.last_by.clone(),
                    last_at: c.last_at.clone(),
                    url: format!("https://github.com/{repo}/issues/{n}"),
                });
                true
            }
            None => false,
        });
        conversations.reverse(); // newest number first
        Snapshot { repo: repo.into(), me: me.into(), at: now.format("%Y-%m-%dT%H:%M:%SZ").to_string(), status: status.into(), conversations, archive: self.archive.clone().unwrap_or_default() }
    }
}

/// A runaway repo cannot make a poll or a thread read endless.
const MAX_PAGES: u32 = 20;

/// The poll's one query. `$open`/`$closed` drop a list already fully read, `$archive` asks the tree on the first page
/// only. Pull requests are not issues here, so none comes back.
const POLL_QUERY: &str =
    "query($owner:String!,$name:String!,$since:DateTime!,$open:Boolean!,$closed:Boolean!,$archive:Boolean!,$openAfter:String,$closedAfter:String){repository(owner:$owner,name:$name){\
open:issues(states:OPEN,first:100,after:$openAfter)@include(if:$open){pageInfo{hasNextPage endCursor}nodes{...I}} \
closed:issues(states:CLOSED,first:100,after:$closedAfter,filterBy:{since:$since})@include(if:$closed){pageInfo{hasNextPage endCursor}nodes{...I}} \
archive:object(expression:\"HEAD:archive\")@include(if:$archive){...on Tree{entries{name type object{...on Tree{entries{name type}}}}}}}} \
fragment I on Issue{number title state closedAt createdAt author{login} labels(first:50){nodes{name}} comments(last:1){nodes{author{login} createdAt}}}";

/// One thread page: the viewer, the issue and up to 100 comments after `$after`.
const THREAD_QUERY: &str = "query($owner:String!,$name:String!,$number:Int!,$after:String){viewer{login} repository(owner:$owner,name:$name){issue(number:$number){\
title body createdAt author{login} comments(first:100,after:$after){pageInfo{hasNextPage endCursor} nodes{author{login} createdAt body}}}}}";

/// A `gh api graphql` call's `data`. GraphQL answers a missing repo with `NOT_FOUND` (and `gh` exits non-zero, its
/// stderr the message), not an HTTP 404: both are mapped back to the REST errors the status line knows.
fn graphql(gh: &dyn Gh, args: &[&str]) -> Result<Value, GhError> {
    let out = gh.run(args).map_err(|e| match e {
        GhError::Other(m) if m.to_ascii_lowercase().contains("could not resolve to a repository") => GhError::NoAccess,
        e => e,
    })?;
    let v = json_of(&out)?;
    if let Some(e) = v["errors"].as_array().and_then(|e| e.first()) {
        return Err(match e["type"].as_str() {
            Some("NOT_FOUND") if e["path"] == serde_json::json!(["repository"]) => GhError::NoAccess,
            Some("RATE_LIMITED") => GhError::RateLimit(None),
            _ => GhError::Other(crate::registry::clip(e["message"].as_str().unwrap_or("gh failed"))),
        });
    }
    Ok(v["data"].clone())
}

/// `archive/<year>/<nnnn>-<slug>.md` files, from the `HEAD:archive` tree. No `archive/` folder is an empty archive.
fn archive_of(tree: &Value) -> Vec<ArchiveFile> {
    let mut files = vec![];
    for dir in tree["entries"].as_array().into_iter().flatten().filter(|e| e["type"] == "tree") {
        let year = text(dir, "name");
        if year.is_empty() || !year.bytes().all(|b| b.is_ascii_digit()) {
            continue;
        }
        for f in dir["object"]["entries"].as_array().into_iter().flatten().filter(|f| f["type"] == "blob").map(|f| text(f, "name")) {
            let digits: String = f.chars().take_while(char::is_ascii_digit).collect();
            let Ok(number) = digits.parse::<u64>() else { continue };
            // a file `mailbox_archive_file` would refuse is not offered
            if f.ends_with(".md") && archive_path_ok(&format!("archive/{year}/{f}")) {
                let slug = f[digits.len()..f.len() - 3].trim_start_matches('-').replace('-', " ");
                files.push(ArchiveFile { path: format!("archive/{year}/{f}"), year: year.clone(), number, title: Some(slug).filter(|t| !t.is_empty()) });
            }
        }
    }
    files.sort_by(|a, b| (&a.year, a.number).cmp(&(&b.year, b.number)));
    files
}

/// The toast for what newly turned to me between two polls: one title, or a count.
fn toast_of(prev: Option<&Snapshot>, next: &Snapshot) -> Option<String> {
    let fresh = newly_yours(prev, next);
    match fresh.as_slice() {
        [] => None,
        [one] => next.conversations.iter().find(|c| c.number == *one).map(|c| format!("{} \u{2014} your turn", c.title)),
        many => Some(format!("{} conversations \u{2014} your turn", many.len())),
    }
}

// ---- the running feature ----------------------------------------------------------------------------------------

struct Shared {
    cfg: Option<Config>,
    snap: Option<Snapshot>,
}

static SHARED: Mutex<Shared> = Mutex::new(Shared { cfg: None, snap: None });

/// The saved settings, applied at start and on every save. A new repo, label or switch drops the cached snapshot.
pub fn set(c: Config) {
    let mut s = crate::lock(&SHARED);
    if s.cfg.as_ref().is_none_or(|o| (o.enabled, &o.repo, &o.me) != (c.enabled, &c.repo, &c.me)) {
        s.snap = None;
    }
    s.cfg = Some(c);
}

fn get() -> Config {
    crate::lock(&SHARED).cfg.clone().unwrap_or_else(|| config_from(&Value::Null))
}

/// The last snapshot, for the UI's first read at start.
#[tauri::command]
pub fn mailbox_snapshot() -> Option<Snapshot> {
    crate::lock(&SHARED).snap.clone()
}

/// The poller's thread on the user's own `gh`. It idles while the feature is off: no `gh` process before that.
pub fn spawn(app: AppHandle) {
    std::thread::spawn(move || {
        let mut mb = Mailbox::default();
        loop {
            let cfg = get();
            if let Some(s) = mb.poll_guarded(&cfg, &RealGh, Utc::now()) {
                let toast = mb.take_toast();
                // a poll the settings moved on from neither shows nor toasts
                if publish(&app, &cfg, &s) {
                    if let Some(t) = toast.filter(|_| cfg.toast && !crate::quiet::active()) {
                        let _ = app.notification().builder().title(t).show();
                    }
                }
            }
            if mb.take_cleared() {
                let _ = app.emit_to("main", "mailbox", Option::<Snapshot>::None);
            }
            std::thread::sleep(std::time::Duration::from_secs(2));
        }
    });
}

/// Keeps the snapshot unless the settings moved on while the poll ran. Whether it was kept.
fn store(shared: &Mutex<Shared>, cfg: &Config, s: &Snapshot) -> bool {
    let mut shared = crate::lock(shared);
    if shared.cfg.as_ref().is_none_or(|c| (&c.repo, &c.me) != (&cfg.repo, &cfg.me) || !c.enabled) {
        return false;
    }
    shared.snap = Some(s.clone());
    true
}

/// The snapshot to the main webview only, when `store` kept it.
fn publish(app: &AppHandle, cfg: &Config, s: &Snapshot) -> bool {
    let kept = store(&SHARED, cfg, s);
    if kept {
        let _ = app.emit_to("main", "mailbox", s);
    }
    kept
}

// ---- the on-demand reads (host only: no remote route calls them) -------------------------------------------------

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Comment {
    pub author: String,
    pub at: String,
    pub body: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Thread {
    pub title: String,
    pub body: String,
    pub author: String,
    pub at: String,
    pub comments: Vec<Comment>,
    /// The signed-in `gh` login, so the panel can put the viewer's own messages on their side. `None` when that call
    /// fails: the thread is still read.
    pub viewer: Option<String>,
}

/// The configured repo while the feature is on.
fn repo_of(cfg: &Config) -> Result<&str, String> {
    cfg.repo.as_deref().filter(|_| cfg.enabled).ok_or_else(|| "mailbox off".to_string())
}

/// One conversation: the issue and its comments, oldest first, and the viewer's login (asked on each read: a
/// `gh auth switch` never leaves it stale). One `gh api graphql` call, one more per 100 comments beyond the first.
pub fn thread(cfg: &Config, gh: &dyn Gh, number: u64) -> Result<Thread, String> {
    let repo = repo_of(cfg)?;
    let fail = |e: GhError| status_of(&e, repo);
    let (owner, name) = repo.split_once('/').ok_or_else(|| format!("not a repo: {repo}"))?;
    let mut head: Option<Thread> = None;
    let mut after: Option<String> = None;
    for _ in 0..MAX_PAGES {
        let mut args = vec!["api".to_string(), "graphql".into(), "-f".into(), format!("query={THREAD_QUERY}")];
        args.extend(["-f".into(), format!("owner={owner}"), "-f".into(), format!("name={name}"), "-F".into(), format!("number={number}")]);
        if let Some(c) = &after {
            args.extend(["-f".into(), format!("after={c}")]);
        }
        let data = graphql(gh, &args.iter().map(String::as_str).collect::<Vec<_>>()).map_err(fail)?;
        let issue = &data["repository"]["issue"];
        if !issue.is_object() {
            return Err(format!("no issue #{number} in {repo}"));
        }
        let t = head.get_or_insert_with(|| Thread {
            title: text(issue, "title"),
            body: text(issue, "body"),
            author: text(&issue["author"], "login"),
            at: text(issue, "createdAt"),
            comments: vec![],
            viewer: Some(text(&data["viewer"], "login")).filter(|l| !l.is_empty()),
        });
        let page = &issue["comments"];
        t.comments.extend(page["nodes"].as_array().into_iter().flatten().map(|c| Comment { author: text(&c["author"], "login"), at: text(c, "createdAt"), body: text(c, "body") }));
        after = page["pageInfo"]["endCursor"].as_str().filter(|_| page["pageInfo"]["hasNextPage"] == true).map(String::from);
        if after.is_none() {
            break;
        }
    }
    let mut t = head.ok_or_else(|| format!("no issue #{number} in {repo}"))?;
    t.comments.sort_by(|a, b| a.at.cmp(&b.at));
    Ok(t)
}

/// The most an archive file may weigh.
const MAX_FILE: u64 = 262_144;

/// `archive/` and plain segments (letters, digits, `.`, `_`, `-`; none empty or starting with a dot).
fn archive_path_ok(p: &str) -> bool {
    let mut segs = p.split('/');
    let plain = |s: &str| !s.is_empty() && !s.starts_with('.') && s.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'_' | b'-'));
    segs.next() == Some("archive") && segs.clone().next().is_some() && segs.all(plain)
}

/// RFC 4648 base64 as `contents` sends it (line breaks allowed). `None` if it is not.
fn unbase64(s: &str) -> Option<Vec<u8>> {
    let (mut out, mut acc, mut bits, mut pad) = (vec![], 0u32, 0u32, false);
    for c in s.bytes().filter(|c| !c.is_ascii_whitespace()) {
        let v = match c {
            b'=' => {
                pad = true;
                continue;
            }
            _ if pad => return None,
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            _ => return None,
        };
        acc = acc << 6 | v as u32;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((acc >> bits) as u8);
            acc &= (1 << bits) - 1;
        }
    }
    Some(out)
}

/// One archived file's text. The path is checked before any call; a file over 256 KiB is not read.
pub fn archive_file(cfg: &Config, gh: &dyn Gh, path: &str) -> Result<String, String> {
    let repo = repo_of(cfg)?;
    if !archive_path_ok(path) {
        return Err("not an archive file".into());
    }
    let fail = |e: GhError| status_of(&e, repo);
    let v = json_of(&gh.run(&["api", &format!("repos/{repo}/contents/{path}")]).map_err(fail)?).map_err(fail)?;
    if v["type"] != "file" || v["encoding"] != "base64" {
        return Err("not a file".into());
    }
    if v["size"].as_u64().is_none_or(|n| n > MAX_FILE) {
        return Err("file too large".into());
    }
    let bytes = unbase64(v["content"].as_str().unwrap_or("")).filter(|b| b.len() as u64 <= MAX_FILE).ok_or("unreadable file")?;
    String::from_utf8(bytes).map_err(|_| "not text".to_string())
}

/// One conversation, for the host's own window.
#[tauri::command(async)]
pub fn mailbox_thread(number: u64) -> Result<Thread, String> {
    thread(&get(), &RealGh, number)
}

/// One archived file's text, for the host's own window.
#[tauri::command(async)]
pub fn mailbox_archive_file(path: String) -> Result<String, String> {
    archive_file(&get(), &RealGh, &path)
}

/// The page a mailbox link may open: `https://github.com/<configured repo>/…` and nothing else. The URL is checked
/// before the shell sees it: printable ASCII, and of that only the characters of a plain GitHub path (so none that
/// `cmd` or a shell reads: `& | ^ % " < >`), the repo compared with an ASCII fold, no `.` or `..` segment. Query and
/// fragment are dropped. Returns the URL to open, written with the configured repo's own case.
pub fn open_target(cfg: &Config, url: &str) -> Result<String, String> {
    let repo = repo_of(cfg)?;
    let refuse = || "not a page of the mailbox repo".to_string();
    let path = url.split(['?', '#']).next().unwrap_or("");
    if !path.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'_' | b'-' | b'~' | b'/' | b':')) {
        return Err(refuse());
    }
    let prefix = format!("https://github.com/{repo}/");
    let rest = path.get(prefix.len()..).filter(|_| path.as_bytes()[..prefix.len()].eq_ignore_ascii_case(prefix.as_bytes())).ok_or_else(refuse)?;
    if rest.split('/').any(|seg| seg == "." || seg == "..") {
        return Err(refuse());
    }
    Ok(format!("{prefix}{rest}"))
}

/// A link or "Open on GitHub" from the panel: opened in the browser only when `open_target` accepts it.
#[tauri::command]
pub fn mailbox_open(url: String) -> Result<(), String> {
    let target = open_target(&get(), &url)?;
    crate::orca::open_url(&target).map(|_| ()).map_err(|e| format!("could not open the page: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn now() -> DateTime<Utc> {
        "2026-11-29T12:00:00Z".parse().unwrap()
    }
    fn l(v: &[&str]) -> Vec<String> {
        v.iter().map(|s| s.to_string()).collect()
    }

    fn on(repo: &str) -> Config {
        Config { enabled: true, repo: Some(repo.into()), me: Some("to:me".into()), toast: true }
    }

    #[test]
    fn open_target_keeps_the_path_and_drops_query_and_fragment() {
        let c = on("Octo/Repo");
        assert_eq!(open_target(&c, "https://github.com/octo/repo/issues/7").as_deref(), Ok("https://github.com/Octo/Repo/issues/7"));
        assert_eq!(open_target(&c, "https://github.com/Octo/Repo/issues/7?x=1&y=2#issuecomment-3").as_deref(), Ok("https://github.com/Octo/Repo/issues/7"));
        assert_eq!(open_target(&c, "https://github.com/Octo/Repo/#frag").as_deref(), Ok("https://github.com/Octo/Repo/"));
    }

    #[test]
    fn open_target_refuses_what_is_not_the_repo() {
        let c = on("o/r");
        for bad in [
            "http://github.com/o/r/issues/1",
            "https://github.com/o/other/issues/1",
            "https://github.com/o/rx/issues/1",
            "https://github.com/o/r",
            "https://github.com@evil.example/o/r/x",
            "https://evil.example/https://github.com/o/r/x",
            "https://github.com/o/r/issues/1 && calc",
            "https://github.com/o/r/a b",
            "https://github.com/o/r/\u{212a}",
            "https://github.com/\u{212a}/r/x",
            "https://github.com/o/r/é",
            "https://github.com/o/r/\t",
            "https://github.com/o/r/a&b",
            "https://github.com/o/r/a|b",
            "https://github.com/o/r/a^b",
            "https://github.com/o/r/%PATH%",
            "https://github.com/o/r/\"x",
            "https://github.com/o/r/<x>",
            "https://github.com/o/r/..",
            "https://github.com/o/r/../x",
            "https://github.com/o/r/a/..?q",
            "https://github.com/o/r/./x",
            "https://github.com/o/r/%2e%2e/x",
            "https://github.com/o/r/%2E/x",
            "https://github.com/o/r/x/..#f",
            "",
        ] {
            assert!(open_target(&c, bad).is_err(), "{bad:?}");
        }
    }

    #[test]
    fn open_target_needs_the_feature_on_and_a_repo() {
        let u = "https://github.com/o/r/issues/1";
        assert!(open_target(&Config { enabled: false, ..on("o/r") }, u).is_err());
        assert!(open_target(&Config { repo: None, ..on("o/r") }, u).is_err());
        assert!(open_target(&config_from(&Value::Null), u).is_err());
    }

    #[test]
    fn config_defaults_off_toast_on() {
        let c = config_from(&Value::Null);
        assert_eq!(c, Config { enabled: false, repo: None, me: None, toast: true });
    }

    #[test]
    fn config_reads_the_four_keys() {
        let c = config_from(&json!({"adm.mailbox":"1","adm.mailboxRepo":" Octo/Repo ","adm.mailboxMe":"to:me","adm.mailboxToast":"0"}));
        assert_eq!(c, Config { enabled: true, repo: Some("Octo/Repo".into()), me: Some("to:me".into()), toast: false });
    }

    #[test]
    fn config_refuses_bad_repo_and_label() {
        assert_eq!(config_from(&json!({"adm.mailboxRepo":"a"})).repo, None);
        assert_eq!(config_from(&json!({"adm.mailboxMe":"to:"})).me, None);
        assert_eq!(config_from(&json!({"adm.mailboxMe":"to:a b"})).me, None);
        assert_eq!(config_from(&json!({"adm.mailboxMe":"me"})).me, None);
        assert_eq!(config_from(&json!({"adm.mailboxMe":format!("to:{}", "a".repeat(40))})).me, None);
        assert!(config_from(&json!({"adm.mailboxMe":format!("to:{}", "a".repeat(39))})).me.is_some());
    }

    #[test]
    fn me_only_is_yours() {
        assert_eq!(turn_of("open", &l(&["to:me"]), None, "to:me", now()), Some((Turn::Yours, None)));
    }

    #[test]
    fn one_other_is_theirs_with_name() {
        assert_eq!(turn_of("open", &l(&["to:alice"]), None, "to:me", now()), Some((Turn::Theirs, Some("Alice".into()))));
    }

    #[test]
    fn both_or_neither_is_yours_flagged() {
        let flagged = Some((Turn::Yours, Some("label?".to_string())));
        assert_eq!(turn_of("open", &l(&["to:me", "to:alice"]), None, "to:me", now()), flagged);
        assert_eq!(turn_of("open", &l(&["bug"]), None, "to:me", now()), flagged);
    }

    #[test]
    fn closed_within_30_days_is_settled_older_is_gone() {
        assert_eq!(turn_of("closed", &l(&["to:alice"]), Some("2026-11-19T12:00:00Z"), "to:me", now()), Some((Turn::Settled, None)));
        assert_eq!(turn_of("closed", &l(&[]), Some("2026-10-20T12:00:00Z"), "to:me", now()), None);
    }

    #[test]
    fn closed_exactly_30_days_ago_is_still_settled() {
        assert_eq!(turn_of("closed", &l(&[]), Some("2026-10-30T12:00:00Z"), "to:me", now()), Some((Turn::Settled, None)));
        assert_eq!(turn_of("closed", &l(&[]), Some("2026-10-30T11:59:59Z"), "to:me", now()), None);
    }

    #[test]
    fn closed_without_a_usable_time_is_settled() {
        assert_eq!(turn_of("closed", &l(&[]), None, "to:me", now()), Some((Turn::Settled, None)));
        assert_eq!(turn_of("closed", &l(&[]), Some("not a time"), "to:me", now()), Some((Turn::Settled, None)));
    }

    #[test]
    fn state_and_labels_compare_ignoring_ascii_case() {
        assert_eq!(turn_of("CLOSED", &l(&[]), Some("2026-11-28T12:00:00Z"), "to:me", now()), Some((Turn::Settled, None)));
        assert_eq!(turn_of("open", &l(&["To:Me"]), None, "to:me", now()), Some((Turn::Yours, None)));
        assert_eq!(turn_of("open", &l(&["TO:alice"]), None, "to:me", now()), Some((Turn::Theirs, Some("Alice".into()))));
    }

    #[test]
    fn an_empty_to_label_is_not_a_side() {
        assert_eq!(turn_of("open", &l(&["to:", "to:me"]), None, "to:me", now()), Some((Turn::Yours, None)));
        assert_eq!(turn_of("open", &l(&["to:"]), None, "to:me", now()), Some((Turn::Yours, Some("label?".into()))));
    }

    #[test]
    fn several_other_sides_without_me_is_flagged() {
        assert_eq!(turn_of("open", &l(&["to:a", "to:b"]), None, "to:me", now()), Some((Turn::Yours, Some("label?".into()))));
    }

    fn snap(v: &[(u64, Turn)]) -> Snapshot {
        Snapshot {
            repo: "a/b".into(),
            me: "to:me".into(),
            at: "t".into(),
            status: "ok".into(),
            conversations: v
                .iter()
                .map(|(n, t)| Conversation { number: *n, title: String::new(), turn: *t, flag: None, other: None, last_by: String::new(), last_at: String::new(), url: String::new() })
                .collect(),
            archive: vec![],
        }
    }

    #[test]
    fn newly_yours_is_empty_on_the_first_poll() {
        assert!(newly_yours(None, &snap(&[(1, Turn::Yours)])).is_empty());
    }

    #[test]
    fn newly_yours_lists_only_new_turns() {
        let prev = snap(&[(1, Turn::Yours), (2, Turn::Theirs), (3, Turn::Theirs)]);
        let next = snap(&[(1, Turn::Yours), (2, Turn::Yours), (3, Turn::Settled), (4, Turn::Yours)]);
        assert_eq!(newly_yours(Some(&prev), &next), vec![2, 4]);
    }

    #[test]
    fn snapshot_serialises_camel_case() {
        let v = serde_json::to_value(snap(&[(1, Turn::Yours)])).unwrap();
        assert_eq!(v["conversations"][0]["lastBy"], "");
        assert_eq!(v["conversations"][0]["turn"], "yours");
    }

    // ---- the poller ----------------------------------------------------------------------------------------------

    use crate::ci::{testgh::Stub, GhError};

    fn cfg() -> Config {
        Config { enabled: true, repo: Some("Octo/Repo".into()), me: Some("to:me".into()), toast: true }
    }
    fn at(secs: i64) -> DateTime<Utc> {
        now() + Duration::seconds(secs)
    }
    /// One issue node of the poll query, with no comment.
    fn issue(n: u64, state: &str, labels: &[&str]) -> Value {
        json!({"number": n, "title": format!("Issue {n}"), "state": state.to_ascii_uppercase(), "createdAt": "2026-11-01T08:00:00Z",
            "closedAt": if state == "closed" { json!("2026-11-27T09:00:00Z") } else { Value::Null }, "author": {"login": "Bob"},
            "labels": {"nodes": labels.iter().map(|l| json!({"name": l})).collect::<Vec<_>>()}, "comments": {"nodes": []}})
    }
    /// The issue with its last comment.
    fn talked(mut v: Value, by: &str, when: &str) -> Value {
        v["comments"]["nodes"] = json!([{"author": {"login": by}, "createdAt": when}]);
        v
    }
    fn ok(v: Value) -> Result<String, GhError> {
        Ok(v.to_string())
    }
    fn page(nodes: Vec<Value>, next: Option<&str>) -> Value {
        json!({"pageInfo": {"hasNextPage": next.is_some(), "endCursor": next}, "nodes": nodes})
    }
    /// One answer of the poll query.
    fn answer(open: Vec<Value>, closed: Vec<Value>, archive: Value) -> Result<String, GhError> {
        ok(json!({"data": {"repository": {"open": page(open, None), "closed": page(closed, None), "archive": archive}}}))
    }
    /// A poll answered in its one call, with no archive folder.
    fn lists(open: Vec<Value>, closed: Vec<Value>) -> Stub {
        Stub::new(vec![answer(open, closed, Value::Null)])
    }
    /// An `archive/` tree of one year folder holding `files`, and a README beside it.
    fn tree(files: &[&str]) -> Value {
        json!({"entries": [
            {"name": "2026", "type": "tree", "object": {"entries": files.iter().map(|f| json!({"name": f, "type": "blob"})).collect::<Vec<_>>()}},
            {"name": "README.md", "type": "blob", "object": {}}
        ]})
    }
    /// The variables of a poll call, as `gh` gets them after the query.
    fn vars(log: &str) -> &str {
        log.split_once(" -f owner=").map(|(_, v)| v).unwrap_or("")
    }

    /// A first poll of two issues: #1 yours with a last comment, #2 theirs with none, and one archived file.
    fn first_poll(mb: &mut Mailbox) -> (Snapshot, Stub) {
        let gh =
            Stub::new(vec![answer(vec![talked(issue(1, "open", &["to:me"]), "Alice", "2026-11-28T10:00:00Z"), issue(2, "open", &["to:alice"])], vec![], tree(&["0007-first-letter.md", "notes.txt"]))]);
        let snap = mb.poll(&cfg(), &gh, now()).expect("a first snapshot");
        (snap, gh)
    }

    #[test]
    fn first_poll_is_one_gh_call() {
        let (s, gh) = first_poll(&mut Mailbox::default());
        let log = gh.log();
        assert_eq!(log.len(), 1, "issues, last comments and archive in one call: {log:#?}");
        assert!(log[0].starts_with("api graphql -f query=query("));
        assert_eq!(vars(&log[0]), "Octo -f name=Repo -f since=2026-10-30T12:00:00Z -F open=true -F closed=true -F archive=true");
        assert_eq!((s.repo.as_str(), s.me.as_str(), s.status.as_str()), ("Octo/Repo", "to:me", "gh ready"));
        assert_eq!(s.conversations.len(), 2);
        let c1 = s.conversations.iter().find(|c| c.number == 1).unwrap();
        assert_eq!((c1.turn, c1.last_by.as_str(), c1.last_at.as_str()), (Turn::Yours, "Alice", "2026-11-28T10:00:00Z"));
        assert_eq!(c1.url, "https://github.com/Octo/Repo/issues/1");
        let c2 = s.conversations.iter().find(|c| c.number == 2).unwrap();
        assert_eq!((c2.turn, c2.other.as_deref(), c2.last_by.as_str(), c2.last_at.as_str()), (Turn::Theirs, Some("Alice"), "Bob", "2026-11-01T08:00:00Z"));
        assert_eq!(s.archive, vec![ArchiveFile { year: "2026".into(), number: 7, path: "archive/2026/0007-first-letter.md".into(), title: Some("first letter".into()) }]);
    }

    #[test]
    fn an_open_issue_quiet_for_60_days_is_in_the_snapshot() {
        let s = Mailbox::default().poll(&cfg(), &lists(vec![issue(5, "open", &["to:alice"])], vec![]), now()).unwrap();
        assert_eq!(s.conversations.iter().map(|c| c.number).collect::<Vec<_>>(), vec![5]);
    }

    #[test]
    fn a_long_list_is_paged_by_its_cursor_and_only_it() {
        let nodes = |from: u64, n: u64| (from..from + n).map(|i| issue(i, "open", &["to:alice"])).collect::<Vec<_>>();
        let first = ok(json!({"data": {"repository": {"open": page(nodes(1, 100), Some("c1")), "closed": page(vec![issue(500, "closed", &[])], None), "archive": Value::Null}}}));
        let second = ok(json!({"data": {"repository": {"open": page(nodes(101, 5), None)}}}));
        let gh = Stub::new(vec![first, second]);
        let s = Mailbox::default().poll(&cfg(), &gh, now()).unwrap();
        assert_eq!(s.conversations.len(), 106);
        let log = gh.log();
        assert_eq!(log.len(), 2);
        assert_eq!(vars(&log[1]), "Octo -f name=Repo -f since=2026-10-30T12:00:00Z -F open=true -f openAfter=c1 -F closed=false -F archive=false");
    }

    #[test]
    fn a_next_page_without_a_cursor_ends_the_list() {
        let first = ok(json!({"data": {"repository": {"open": {"pageInfo": {"hasNextPage": true, "endCursor": null}, "nodes": []}, "closed": page(vec![], None)}}}));
        let gh = Stub::new(vec![first]);
        Mailbox::default().poll(&cfg(), &gh, now()).unwrap();
        assert_eq!(gh.log().len(), 1);
    }

    #[test]
    fn an_archive_name_the_read_would_refuse_is_not_listed() {
        let gh = Stub::new(vec![answer(vec![], vec![], tree(&["0001-ok.md", "0002-a b.md", "0003-\u{e9}.md"]))]);
        let s = Mailbox::default().poll(&cfg(), &gh, now()).unwrap();
        assert_eq!(s.archive.iter().map(|a| a.number).collect::<Vec<_>>(), vec![1]);
    }

    #[test]
    fn the_archive_title_is_the_slug_made_readable() {
        let gh = Stub::new(vec![answer(vec![], vec![], tree(&["0123-a-long-slug-here.md", "0124.md"]))]);
        let s = Mailbox::default().poll(&cfg(), &gh, now()).unwrap();
        assert_eq!(s.archive.iter().map(|a| (a.number, a.title.as_deref())).collect::<Vec<_>>(), vec![(123, Some("a long slug here")), (124, None)]);
    }

    #[test]
    fn only_year_folders_of_the_archive_count() {
        let t = json!({"entries": [{"name": "drafts", "type": "tree", "object": {"entries": [{"name": "0001-x.md", "type": "blob"}]}}]});
        let s = Mailbox::default().poll(&cfg(), &Stub::new(vec![answer(vec![], vec![], t)]), now()).unwrap();
        assert!(s.archive.is_empty());
    }

    #[test]
    fn an_issue_closed_over_30_days_ago_but_touched_since_is_not_shown() {
        let mut old = talked(issue(4, "closed", &["to:alice"]), "Zed", "2026-11-20T10:00:00Z");
        old["closedAt"] = json!("2026-10-01T09:00:00Z");
        let s = Mailbox::default().poll(&cfg(), &lists(vec![], vec![old]), now()).unwrap();
        assert_eq!((s.status.as_str(), s.conversations.len()), ("gh ready", 0));
    }

    #[test]
    fn a_second_poll_before_120_s_makes_no_gh_call() {
        let mut mb = Mailbox::default();
        first_poll(&mut mb);
        assert!(!mb.due(at(119)));
        assert!(mb.due(at(120)));
        assert_eq!(mb.poll(&cfg(), &Stub::new(vec![]), at(119)), None);
    }

    #[test]
    fn a_later_poll_is_one_call_and_takes_the_new_state() {
        let mut mb = Mailbox::default();
        first_poll(&mut mb);
        let gh = lists(vec![talked(issue(2, "open", &["to:me"]), "Alice", "2026-11-29T12:01:00Z")], vec![issue(1, "closed", &["to:me"])]);
        let s = mb.poll(&cfg(), &gh, at(120)).expect("#2 turned");
        assert_eq!(gh.log().len(), 1);
        assert!(vars(&gh.log()[0]).contains("since=2026-10-30T12:02:00Z"));
        assert_eq!(s.conversations.iter().find(|c| c.number == 2).unwrap().turn, Turn::Yours);
        assert_eq!(s.conversations.iter().find(|c| c.number == 1).unwrap().turn, Turn::Settled);
        assert!(s.archive.is_empty(), "the archive is read on every poll: the folder is gone");
    }

    #[test]
    fn gh_errors_keep_snapshot_and_set_status() {
        for (err, text) in [(GhError::NotLoggedIn, "gh not logged in"), (GhError::NoAccess, "no access to Octo/Repo"), (GhError::Missing, "gh not found")] {
            let mut mb = Mailbox::default();
            let (first, _) = first_poll(&mut mb);
            let s = mb.poll(&cfg(), &Stub::always(Err(err)), at(120)).expect("the status changed");
            assert_eq!(s.status, text);
            assert_eq!(s.conversations, first.conversations);
            assert_eq!(s.archive, first.archive);
            // the failed poll is not retried before the floor
            assert!(!mb.due(at(121)));
        }
    }

    #[test]
    fn graphql_errors_map_to_the_rest_statuses() {
        let err = |t: &str, path: Value, m: &str| ok(json!({"data": {"repository": null}, "errors": [{"type": t, "path": path, "message": m}]}));
        for (answer, status) in [
            (err("NOT_FOUND", json!(["repository"]), "Could not resolve to a Repository"), "no access to Octo/Repo"),
            (Err(GhError::Other("gh: Could not resolve to a Repository with the name 'Octo/Repo'.".into())), "no access to Octo/Repo"),
            (err("RATE_LIMITED", json!(null), "API rate limit exceeded"), "gh rate limited"),
            (err("FORBIDDEN", json!(["repository", "open"]), "Resource not accessible"), "Resource not accessible"),
        ] {
            let s = Mailbox::default().poll(&cfg(), &Stub::new(vec![answer]), now()).unwrap();
            assert_eq!(s.status, status);
        }
    }

    #[test]
    fn a_failed_first_poll_gives_an_empty_snapshot_with_the_status() {
        let s = Mailbox::default().poll(&cfg(), &Stub::always(Err(GhError::NotLoggedIn)), now()).unwrap();
        assert_eq!((s.status.as_str(), s.conversations.len()), ("gh not logged in", 0));
    }

    #[test]
    fn repo_change_drops_old_snapshot() {
        let mut mb = Mailbox::default();
        first_poll(&mut mb);
        let other = Config { repo: Some("Bob/Other".into()), ..cfg() };
        let gh = lists(vec![], vec![]);
        let s = mb.poll(&other, &gh, at(5)).expect("a new snapshot at once");
        assert_eq!(s.repo, "Bob/Other");
        assert!(s.conversations.is_empty() && s.archive.is_empty());
        assert!(vars(&gh.log()[0]).starts_with("Bob -f name=Other "));
        assert_eq!(mb.take_toast(), None);
    }

    #[test]
    fn an_off_or_incomplete_config_drops_the_snapshot_and_calls_nothing() {
        let mut mb = Mailbox::default();
        first_poll(&mut mb);
        assert_eq!(mb.poll(&Config { enabled: false, ..cfg() }, &Stub::new(vec![]), at(500)), None);
        assert!(mb.due(at(500)), "back on, it polls at once and from nothing");
        assert_eq!(mb.poll(&Config { repo: None, ..cfg() }, &Stub::new(vec![]), at(500)), None);
    }

    #[test]
    fn empty_repo_without_archive() {
        let s = Mailbox::default().poll(&cfg(), &lists(vec![], vec![]), now()).unwrap();
        assert!(s.archive.is_empty() && s.conversations.is_empty());
        assert_eq!(s.status, "gh ready");
    }

    #[test]
    fn poll_returns_none_when_nothing_changed() {
        let mut mb = Mailbox::default();
        first_poll(&mut mb);
        let gh = Stub::new(vec![answer(vec![talked(issue(1, "open", &["to:me"]), "Alice", "2026-11-28T10:00:00Z"), issue(2, "open", &["to:alice"])], vec![], tree(&["0007-first-letter.md"]))]);
        assert_eq!(mb.poll(&cfg(), &gh, at(120)), None);
        assert_eq!(gh.log().len(), 1);
    }

    #[test]
    fn toast_text_one_three_and_never_on_the_first_poll() {
        let mut mb = Mailbox::default();
        first_poll(&mut mb);
        assert_eq!(mb.take_toast(), None, "the first poll is a baseline");
        let gh = lists(vec![talked(issue(1, "open", &["to:me"]), "Alice", "2026-11-28T10:00:00Z"), talked(issue(2, "open", &["to:me"]), "Alice", "2026-11-29T12:01:00Z")], vec![]);
        mb.poll(&cfg(), &gh, at(120)).unwrap();
        assert_eq!(mb.take_toast().as_deref(), Some("Issue 2 \u{2014} your turn"));
        assert_eq!(mb.take_toast(), None, "taken once");

        // all three theirs, then all three yours
        let all = |side: &str| lists((1..=3).map(|n| issue(n, "open", &[side])).collect(), vec![]);
        mb.poll(&cfg(), &all("to:alice"), at(240)).unwrap();
        mb.take_toast();
        mb.poll(&cfg(), &all("to:me"), at(360)).unwrap();
        assert_eq!(mb.take_toast().as_deref(), Some("3 conversations \u{2014} your turn"));
    }

    #[test]
    fn no_toast_when_the_setting_is_off() {
        let mut mb = Mailbox::default();
        let quiet = Config { toast: false, ..cfg() };
        mb.poll(&quiet, &lists(vec![issue(1, "open", &["to:alice"])], vec![]), now()).unwrap();
        mb.poll(&quiet, &lists(vec![issue(1, "open", &["to:me"])], vec![]), at(120)).unwrap();
        assert_eq!(mb.take_toast(), None);
    }

    #[test]
    fn a_failed_first_poll_is_not_the_baseline() {
        let mut mb = Mailbox::default();
        mb.poll(&cfg(), &Stub::always(Err(GhError::NotLoggedIn)), now()).unwrap();
        mb.poll(&cfg(), &lists(vec![issue(1, "open", &["to:me"])], vec![]), at(120)).unwrap();
        assert_eq!(mb.take_toast(), None, "the first good poll is the baseline");
    }

    // ---- reads and rulings ---------------------------------------------------------------------------------------

    #[test]
    fn long_closed_is_one_predicate() {
        assert!(long_closed(Some("2026-10-30T11:59:59Z"), now()));
        assert!(!long_closed(Some("2026-10-30T12:00:00Z"), now()));
        assert!(!long_closed(None, now()));
        assert!(!long_closed(Some("not a time"), now()));
    }

    struct PanicGh;
    impl Gh for PanicGh {
        fn run(&self, _: &[&str]) -> Result<String, GhError> {
            panic!("boom")
        }
    }

    #[test]
    fn a_panicking_poll_sets_the_status_and_the_next_one_goes_on() {
        let mut mb = Mailbox::default();
        let s = mb.poll_guarded(&cfg(), &PanicGh, now()).expect("a status snapshot");
        assert_eq!(s.status, "mailbox poll failed");
        assert!(!mb.due(at(119)), "the failed poll is not retried before the floor");
        let s = mb.poll_guarded(&cfg(), &lists(vec![issue(1, "open", &["to:alice"])], vec![]), at(120)).expect("recovered");
        assert_eq!((s.status.as_str(), s.conversations.len()), ("gh ready", 1));
    }

    #[test]
    fn a_panicking_poll_keeps_the_conversations() {
        let mut mb = Mailbox::default();
        let (first, _) = first_poll(&mut mb);
        let s = mb.poll_guarded(&cfg(), &PanicGh, at(120)).unwrap();
        assert_eq!((s.status.as_str(), s.conversations), ("mailbox poll failed", first.conversations));
    }

    #[test]
    fn going_off_clears_once() {
        let mut mb = Mailbox::default();
        first_poll(&mut mb);
        assert!(!mb.take_cleared(), "still on");
        mb.poll(&Config { enabled: false, ..cfg() }, &Stub::new(vec![]), at(10));
        assert!(mb.take_cleared());
        assert!(!mb.take_cleared(), "once");
        mb.poll(&Config { enabled: false, ..cfg() }, &Stub::new(vec![]), at(20));
        assert!(!mb.take_cleared(), "already off: nothing to clear");
        // no repo counts the same
        first_poll(&mut mb);
        mb.poll(&Config { repo: None, ..cfg() }, &Stub::new(vec![]), at(30));
        assert!(mb.take_cleared());
    }

    #[test]
    fn a_stale_snapshot_is_not_stored_and_so_not_toasted() {
        let shared = Mutex::new(Shared { cfg: Some(cfg()), snap: None });
        let s = snap(&[(1, Turn::Yours)]);
        assert!(store(&shared, &cfg(), &s));
        assert_eq!(shared.lock().unwrap().snap, Some(s.clone()));
        let other = Config { repo: Some("Bob/Other".into()), ..cfg() };
        assert!(!store(&shared, &other, &s), "the repo changed while the poll ran");
        assert!(!store(&Mutex::new(Shared { cfg: Some(Config { enabled: false, ..cfg() }), snap: None }), &cfg(), &s), "turned off");
        assert!(!store(&Mutex::new(Shared { cfg: None, snap: None }), &cfg(), &s));
    }

    /// One answer of the thread query: the viewer, the issue and a page of comments.
    fn thread_page(viewer: Value, issue: Value, comments: Vec<Value>, next: Option<&str>) -> Result<String, GhError> {
        let mut issue = issue;
        if issue.is_object() {
            issue["comments"] = page(comments, next);
        }
        ok(json!({"data": {"viewer": {"login": viewer}, "repository": {"issue": issue}}}))
    }
    fn hello() -> Value {
        json!({"title": "Hello", "body": "the **body**", "author": {"login": "Bob"}, "createdAt": "2026-11-01T08:00:00Z"})
    }

    #[test]
    fn thread_is_one_gh_call_and_maps_body_and_comments_oldest_first() {
        let gh = Stub::new(vec![thread_page(
            json!("Alice"),
            hello(),
            vec![
                json!({"author": {"login": "Zed"}, "createdAt": "2026-11-03T08:00:00Z", "body": "second"}),
                json!({"author": {"login": "Alice"}, "createdAt": "2026-11-02T08:00:00Z", "body": "first"}),
                json!({"author": null, "createdAt": "2026-11-04T08:00:00Z", "body": null}),
            ],
            None,
        )]);
        let t = thread(&cfg(), &gh, 7).unwrap();
        let log = gh.log();
        assert_eq!(log.len(), 1, "issue, comments and viewer in one call: {log:#?}");
        assert!(log[0].starts_with("api graphql -f query=query(") && log[0].ends_with(" -f owner=Octo -f name=Repo -F number=7"));
        assert_eq!(t.viewer.as_deref(), Some("Alice"));
        assert_eq!(serde_json::to_value(&t).unwrap()["viewer"], "Alice");
        assert_eq!((t.title.as_str(), t.body.as_str(), t.author.as_str(), t.at.as_str()), ("Hello", "the **body**", "Bob", "2026-11-01T08:00:00Z"));
        assert_eq!(t.comments.iter().map(|c| (c.author.as_str(), c.body.as_str())).collect::<Vec<_>>(), vec![("Alice", "first"), ("Zed", "second"), ("", "")]);
        assert_eq!(serde_json::to_value(&t).unwrap()["comments"][0]["at"], "2026-11-02T08:00:00Z");
    }

    #[test]
    fn a_long_thread_is_paged_by_its_cursor() {
        let c = |i: u32| json!({"author": {"login": "Zed"}, "createdAt": format!("2026-11-02T08:{:02}:{:02}Z", i / 60, i % 60), "body": i.to_string()});
        let gh = Stub::new(vec![thread_page(json!("Alice"), hello(), (0..100).map(c).collect(), Some("k1")), thread_page(json!("Alice"), hello(), (100..103).map(c).collect(), None)]);
        let t = thread(&cfg(), &gh, 7).unwrap();
        assert_eq!(t.comments.len(), 103);
        assert_eq!(gh.log().len(), 2);
        assert!(gh.log()[1].ends_with(" -F number=7 -f after=k1"));
    }

    #[test]
    fn thread_without_body_and_errors() {
        let gh = Stub::new(vec![thread_page(Value::Null, json!({"title": "T", "body": null, "author": {"login": "a"}, "createdAt": "x"}), vec![], None)]);
        let t = thread(&cfg(), &gh, 1).unwrap();
        assert_eq!((t.body.as_str(), t.viewer), ("", None), "no login: no viewer");
        assert_eq!(thread(&cfg(), &Stub::always(Err(GhError::NoAccess)), 1).unwrap_err(), "no access to Octo/Repo");
        let gone = ok(
            json!({"data": {"viewer": {"login": "a"}, "repository": {"issue": null}}, "errors": [{"type": "NOT_FOUND", "path": ["repository", "issue"], "message": "Could not resolve to an Issue with the number of 9."}]}),
        );
        assert_eq!(thread(&cfg(), &Stub::new(vec![gone]), 9).unwrap_err(), "Could not resolve to an Issue with the number of 9.");
        let null = ok(json!({"data": {"viewer": {"login": "a"}, "repository": {"issue": null}}}));
        assert_eq!(thread(&cfg(), &Stub::new(vec![null]), 9).unwrap_err(), "no issue #9 in Octo/Repo");
    }

    #[test]
    fn reads_are_refused_while_the_feature_is_off() {
        for c in [Config { enabled: false, ..cfg() }, Config { repo: None, ..cfg() }] {
            let gh = Stub::new(vec![]);
            assert_eq!(thread(&c, &gh, 1).unwrap_err(), "mailbox off");
            assert_eq!(archive_file(&c, &gh, "archive/2026/a.md").unwrap_err(), "mailbox off");
            assert!(gh.log().is_empty());
        }
    }

    /// Base64 as GitHub sends file content: a newline every 60 characters and at the end.
    fn b64(s: &str) -> String {
        let t = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut out = String::new();
        for ch in s.as_bytes().chunks(3) {
            let n = ch.iter().enumerate().fold(0u32, |a, (i, b)| a | (*b as u32) << (16 - 8 * i));
            for i in 0..4 {
                out.push(if i <= ch.len() { t[(n >> (18 - 6 * i) & 63) as usize] as char } else { '=' });
            }
        }
        out.as_bytes().chunks(60).map(|c| std::str::from_utf8(c).unwrap()).collect::<Vec<_>>().join("\n") + "\n"
    }

    #[test]
    fn archive_file_decodes_the_content() {
        let text = "Dear Alice,\n\u{e9}t\u{e9} \u{2014} a long letter ".repeat(6);
        for t in [text.as_str(), "", "a", "ab", "abc"] {
            let gh = Stub::new(vec![ok(json!({"type": "file", "size": t.len(), "encoding": "base64", "content": b64(t)}))]);
            assert_eq!(archive_file(&cfg(), &gh, "archive/2026/0007-first-letter.md").unwrap(), t);
            assert_eq!(gh.log(), vec!["api repos/Octo/Repo/contents/archive/2026/0007-first-letter.md".to_string()]);
        }
    }

    #[test]
    fn archive_file_refuses_paths_outside_the_archive_without_a_call() {
        for bad in [
            "archive/../x",
            "notes/x.md",
            "archive/2026/a b.md",
            "archive",
            "archive/",
            "/archive/a.md",
            "archive//a.md",
            "archive/./a.md",
            "archive/.x/a.md",
            "archive\\a.md",
            "archive/a.md?ref=x",
            "archive/%2e%2e/a.md",
            "Archive/a.md",
            "archive/2026/a.md/",
        ] {
            let gh = Stub::new(vec![]);
            assert!(archive_file(&cfg(), &gh, bad).is_err(), "{bad}");
            assert!(gh.log().is_empty(), "{bad}: no call");
        }
    }

    #[test]
    fn archive_file_refuses_a_big_file_and_a_non_file() {
        let big = Stub::new(vec![ok(json!({"type": "file", "size": 262145, "encoding": "base64", "content": ""}))]);
        assert!(archive_file(&cfg(), &big, "archive/2026/a.md").is_err());
        let edge = Stub::new(vec![ok(json!({"type": "file", "size": 262144, "encoding": "base64", "content": b64("ok")}))]);
        assert_eq!(archive_file(&cfg(), &edge, "archive/2026/a.md").unwrap(), "ok");
        let dir = Stub::new(vec![ok(json!([{"name": "a.md"}]))]);
        assert!(archive_file(&cfg(), &dir, "archive/2026").is_err());
        let bad = Stub::new(vec![ok(json!({"type": "file", "size": 4, "encoding": "base64", "content": "!!!!"}))]);
        assert!(archive_file(&cfg(), &bad, "archive/2026/a.md").is_err());
    }

    /// The app bundles `ui/` (tests and fixtures included), so the mailbox's fixtures name nobody real: no private name in
    /// `ui/*.test.mjs`, `ui/fixtures/` or this file. The names are written reversed here, so this test does not find itself.
    #[test]
    fn fixtures_name_nobody_real() {
        let names: Vec<String> = ["aremlyra", "muirdenys", "emualliug", "naitsirhc", "remel"].iter().map(|n| n.chars().rev().collect()).collect();
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
        let mut files = vec![root.join("src-tauri/src/mailbox.rs")];
        for dir in ["ui", "ui/fixtures"] {
            for e in std::fs::read_dir(root.join(dir)).unwrap().flatten() {
                let name = e.file_name().to_string_lossy().to_string();
                if dir == "ui/fixtures" || name.ends_with(".test.mjs") {
                    files.push(e.path());
                }
            }
        }
        assert!(files.len() > 20, "the scan sees the test files: {}", files.len());
        let found: Vec<String> = files
            .iter()
            .filter_map(|f| {
                let text = std::fs::read_to_string(f).ok()?.to_ascii_lowercase();
                let hit: Vec<&String> = names.iter().filter(|n| text.contains(n.as_str())).collect();
                (!hit.is_empty()).then(|| format!("{}: {hit:?}", f.display()))
            })
            .collect();
        assert!(found.is_empty(), "{found:#?}");
    }
}
