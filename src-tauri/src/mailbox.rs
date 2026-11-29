//! The Mailbox: a GitHub repo where each issue is a conversation and a `to:<side>` label says whose turn it is.
//! Read only. The pure rules (the config, whose turn, the snapshot, what newly turned to me), then the poller that
//! fills them from `gh api` GETs, its cache, the `mailbox` event and the toast.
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
    updated_at: String,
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

    /// The new issue cache and archive, or why not; nothing is kept on failure.
    fn fetch(&self, gh: &dyn Gh, repo: &str, now: DateTime<Utc>) -> Result<(BTreeMap<u64, Cached>, Vec<ArchiveFile>), GhError> {
        let since = (now - Duration::days(30)).format("%Y-%m-%dT%H:%M:%SZ");
        // open ones whatever their age, and the ones closed in the last 30 days
        let mut list = paged(gh, &format!("repos/{repo}/issues?state=open&per_page=100"))?;
        list.extend(paged(gh, &format!("repos/{repo}/issues?state=closed&since={since}&per_page=100"))?);
        let mut issues = self.issues.clone();
        let mut closed_now = false;
        for it in list.iter().filter(|i| i.get("pull_request").is_none()) {
            let Some(n) = it["number"].as_u64() else { continue };
            let updated = text(it, "updated_at");
            let old = issues.get(&n);
            if old.is_some_and(|o| o.updated_at == updated) {
                continue;
            }
            let state = text(it, "state");
            // closed over 30 days ago, only touched since: never shown, so no call is spent on it
            if state.eq_ignore_ascii_case("closed") && long_closed(it["closed_at"].as_str(), now) {
                continue;
            }
            closed_now |= state.eq_ignore_ascii_case("closed") && !old.is_some_and(|o| o.state.eq_ignore_ascii_case("closed"));
            // the last comment is the one page of one at the comment count; none: the author
            let count = it["comments"].as_u64().unwrap_or(0);
            let last = if count == 0 { Value::Null } else { json_of(&gh.run(&["api", &format!("repos/{repo}/issues/{n}/comments?per_page=1&page={count}")])?)? };
            let (last_by, last_at) = match last.as_array().and_then(|c| c.last()) {
                Some(c) => (text(&c["user"], "login"), text(c, "created_at")),
                None => (text(&it["user"], "login"), text(it, "created_at")),
            };
            let labels = it["labels"].as_array().map(|l| l.iter().map(|l| text(l, "name")).collect()).unwrap_or_default();
            let closed_at = it["closed_at"].as_str().map(String::from);
            issues.insert(n, Cached { title: text(it, "title"), state, labels, closed_at, updated_at: updated, last_by, last_at });
        }
        let archive = match (&self.archive, closed_now) {
            (Some(a), false) => a.clone(),
            _ => list_archive(gh, repo)?,
        };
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

/// Every item of a list endpoint: pages of 100 until a short one (pull requests count, they are dropped later).
fn paged(gh: &dyn Gh, base: &str) -> Result<Vec<Value>, GhError> {
    let mut all = vec![];
    for page in 1..=MAX_PAGES {
        let url = if page == 1 { base.to_string() } else { format!("{base}&page={page}") };
        let got = json_of(&gh.run(&["api", &url])?)?;
        let got = got.as_array().ok_or_else(|| GhError::Other("unexpected gh output".into()))?;
        all.extend(got.iter().cloned());
        if got.len() < 100 {
            break;
        }
    }
    Ok(all)
}

/// A runaway repo cannot make a poll endless.
const MAX_PAGES: u32 = 20;

/// `archive/<year>/<nnnn>-<slug>.md` files. No `archive/` folder is an empty archive.
fn list_archive(gh: &dyn Gh, repo: &str) -> Result<Vec<ArchiveFile>, GhError> {
    let top = match gh.run(&["api", &format!("repos/{repo}/contents/archive")]) {
        Ok(t) => json_of(&t)?,
        Err(GhError::NoAccess) => return Ok(vec![]),
        Err(e) => return Err(e),
    };
    let mut files = vec![];
    for year in top.as_array().into_iter().flatten().filter(|e| e["type"] == "dir").map(|e| text(e, "name")).filter(|y| !y.is_empty() && y.bytes().all(|b| b.is_ascii_digit())) {
        let listing = match gh.run(&["api", &format!("repos/{repo}/contents/archive/{year}")]) {
            Ok(t) => json_of(&t)?,
            Err(GhError::NoAccess) => continue,
            Err(e) => return Err(e),
        };
        for f in listing.as_array().into_iter().flatten().filter(|f| f["type"] == "file").map(|f| text(f, "name")) {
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
    Ok(files)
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
/// `gh auth switch` never leaves it stale).
pub fn thread(cfg: &Config, gh: &dyn Gh, number: u64) -> Result<Thread, String> {
    let repo = repo_of(cfg)?;
    let fail = |e: GhError| status_of(&e, repo);
    let issue = json_of(&gh.run(&["api", &format!("repos/{repo}/issues/{number}")]).map_err(fail)?).map_err(fail)?;
    let mut comments: Vec<Comment> = paged(gh, &format!("repos/{repo}/issues/{number}/comments?per_page=100"))
        .map_err(fail)?
        .iter()
        .map(|c| Comment { author: text(&c["user"], "login"), at: text(c, "created_at"), body: text(c, "body") })
        .collect();
    comments.sort_by(|a, b| a.at.cmp(&b.at));
    let viewer = gh.run(&["api", "user"]).ok().and_then(|o| json_of(&o).ok()).map(|u| text(&u, "login")).filter(|l| !l.is_empty());
    Ok(Thread { title: text(&issue, "title"), body: text(&issue, "body"), author: text(&issue["user"], "login"), at: text(&issue, "created_at"), comments, viewer })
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
    /// One item of an issues list, with no comment.
    fn issue(n: u64, state: &str, labels: &[&str], updated: &str) -> Value {
        json!({"number": n, "title": format!("Issue {n}"), "state": state, "comments": 0, "labels": labels.iter().map(|l| json!({"name": l})).collect::<Vec<_>>(),
            "user": {"login": "Bob"}, "created_at": "2026-11-01T08:00:00Z", "updated_at": updated, "closed_at": if state == "closed" { json!("2026-11-27T09:00:00Z") } else { Value::Null }})
    }
    fn talked(mut v: Value, comments: u64) -> Value {
        v["comments"] = json!(comments);
        v
    }
    fn ok(v: Value) -> Result<String, GhError> {
        Ok(v.to_string())
    }
    /// The open list, then the closed list: the first two answers of a poll.
    fn lists(open: Vec<Value>, closed: Vec<Value>) -> Vec<Result<String, GhError>> {
        vec![ok(json!(open)), ok(json!(closed))]
    }
    fn with(mut v: Vec<Result<String, GhError>>, more: Vec<Result<String, GhError>>) -> Stub {
        v.extend(more);
        Stub::new(v)
    }
    fn comment(by: &str, when: &str) -> Value {
        json!({"user": {"login": by}, "created_at": when, "body": "x"})
    }
    fn archive_dirs() -> Result<String, GhError> {
        ok(json!([{"name": "2026", "type": "dir", "path": "archive/2026"}, {"name": "README.md", "type": "file", "path": "archive/README.md"}]))
    }
    fn archive_year() -> Result<String, GhError> {
        ok(json!([{"name": "0007-first-letter.md", "type": "file", "path": "archive/2026/0007-first-letter.md"}, {"name": "notes.txt", "type": "file", "path": "archive/2026/notes.txt"}]))
    }
    const OPEN: &str = "api repos/Octo/Repo/issues?state=open&per_page=100";
    const CLOSED: &str = "api repos/Octo/Repo/issues?state=closed&since=2026-10-30T12:00:00Z&per_page=100";

    /// A first poll of two issues: #1 yours with two comments, #2 theirs with none, and one archived file.
    fn first_poll(mb: &mut Mailbox) -> (Snapshot, Stub) {
        let gh = with(
            lists(vec![talked(issue(1, "open", &["to:me"], "2026-11-28T10:00:00Z"), 2), issue(2, "open", &["to:alice"], "2026-11-28T11:00:00Z"), json!({"number": 9, "pull_request": {}})], vec![]),
            vec![ok(json!([comment("Alice", "2026-11-28T10:00:00Z")])), archive_dirs(), archive_year()],
        );
        let snap = mb.poll(&cfg(), &gh, now()).expect("a first snapshot");
        (snap, gh)
    }

    #[test]
    fn first_poll_builds_the_snapshot_with_the_gh_calls_of_the_brief() {
        let (s, gh) = first_poll(&mut Mailbox::default());
        assert_eq!(
            gh.log(),
            vec![
                OPEN.to_string(),
                CLOSED.into(),
                "api repos/Octo/Repo/issues/1/comments?per_page=1&page=2".into(),
                "api repos/Octo/Repo/contents/archive".into(),
                "api repos/Octo/Repo/contents/archive/2026".into(),
            ],
            "#2 has no comment: no call"
        );
        assert_eq!((s.repo.as_str(), s.me.as_str(), s.status.as_str()), ("Octo/Repo", "to:me", "gh ready"));
        assert_eq!(s.conversations.len(), 2, "the pull request is dropped");
        let c1 = s.conversations.iter().find(|c| c.number == 1).unwrap();
        assert_eq!((c1.turn, c1.last_by.as_str(), c1.last_at.as_str()), (Turn::Yours, "Alice", "2026-11-28T10:00:00Z"));
        assert_eq!(c1.url, "https://github.com/Octo/Repo/issues/1");
        let c2 = s.conversations.iter().find(|c| c.number == 2).unwrap();
        assert_eq!((c2.turn, c2.other.as_deref(), c2.last_by.as_str(), c2.last_at.as_str()), (Turn::Theirs, Some("Alice"), "Bob", "2026-11-01T08:00:00Z"));
        assert_eq!(s.archive, vec![ArchiveFile { year: "2026".into(), number: 7, path: "archive/2026/0007-first-letter.md".into(), title: Some("first letter".into()) }]);
    }

    #[test]
    fn an_open_issue_quiet_for_60_days_is_in_the_snapshot() {
        let gh = with(lists(vec![issue(5, "open", &["to:alice"], "2026-09-30T10:00:00Z")], vec![]), vec![Err(GhError::NoAccess)]);
        let s = Mailbox::default().poll(&cfg(), &gh, now()).unwrap();
        assert_eq!(s.conversations.iter().map(|c| c.number).collect::<Vec<_>>(), vec![5]);
    }

    #[test]
    fn the_open_list_is_paged_until_a_short_page() {
        let page = |from: u64, n: u64| ok(json!((from..from + n).map(|i| issue(i, "open", &["to:alice"], "2026-11-28T10:00:00Z")).collect::<Vec<_>>()));
        let gh = Stub::new(vec![page(1, 100), page(101, 5), ok(json!([])), Err(GhError::NoAccess)]);
        let s = Mailbox::default().poll(&cfg(), &gh, now()).unwrap();
        assert_eq!(s.conversations.len(), 105);
        assert_eq!(gh.log()[..3], [OPEN.to_string(), format!("{OPEN}&page=2"), CLOSED.to_string()]);
    }

    #[test]
    fn the_last_comment_of_a_long_thread_is_fetched_directly() {
        let gh = with(lists(vec![talked(issue(3, "open", &["to:me"], "2026-11-28T10:00:00Z"), 150)], vec![]), vec![ok(json!([comment("Zed", "2026-11-28T09:30:00Z")])), Err(GhError::NoAccess)]);
        let s = Mailbox::default().poll(&cfg(), &gh, now()).unwrap();
        assert_eq!(gh.log()[2], "api repos/Octo/Repo/issues/3/comments?per_page=1&page=150");
        assert_eq!((s.conversations[0].last_by.as_str(), s.conversations[0].last_at.as_str()), ("Zed", "2026-11-28T09:30:00Z"));
    }

    #[test]
    fn an_archive_name_the_read_would_refuse_is_not_listed() {
        let year = ok(json!([{"name": "0001-ok.md", "type": "file"}, {"name": "0002-a b.md", "type": "file"}, {"name": "0003-\u{e9}.md", "type": "file"}]));
        let gh = with(lists(vec![], vec![]), vec![archive_dirs(), year]);
        let s = Mailbox::default().poll(&cfg(), &gh, now()).unwrap();
        assert_eq!(s.archive.iter().map(|a| a.number).collect::<Vec<_>>(), vec![1]);
    }

    #[test]
    fn the_archive_title_is_the_slug_made_readable() {
        let year = ok(json!([{"name": "0123-a-long-slug-here.md", "type": "file"}, {"name": "0124.md", "type": "file"}]));
        let gh = with(lists(vec![], vec![]), vec![archive_dirs(), year]);
        let s = Mailbox::default().poll(&cfg(), &gh, now()).unwrap();
        assert_eq!(s.archive.iter().map(|a| (a.number, a.title.as_deref())).collect::<Vec<_>>(), vec![(123, Some("a long slug here")), (124, None)]);
    }

    #[test]
    fn an_issue_closed_over_30_days_ago_but_touched_since_costs_no_call_after_the_lists() {
        let mut old = talked(issue(4, "closed", &["to:alice"], "2026-11-20T10:00:00Z"), 3);
        old["closed_at"] = json!("2026-10-01T09:00:00Z");
        let mut mb = Mailbox::default();
        let first = with(lists(vec![], vec![old.clone()]), vec![Err(GhError::NoAccess)]);
        let s = mb.poll(&cfg(), &first, now()).unwrap();
        assert_eq!((s.status.as_str(), s.conversations.len()), ("gh ready", 0), "not shown, no comment call");
        let again = Stub::new(lists(vec![], vec![old]));
        assert_eq!(mb.poll(&cfg(), &again, at(120)), None);
        assert_eq!(again.log().len(), 2, "the two lists only: no comments, no archive");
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
    fn comments_are_fetched_again_only_for_an_issue_whose_updated_at_moved() {
        let mut mb = Mailbox::default();
        first_poll(&mut mb);
        let gh = with(
            lists(vec![talked(issue(1, "open", &["to:me"], "2026-11-28T10:00:00Z"), 2), talked(issue(2, "open", &["to:me"], "2026-11-29T12:01:00Z"), 1)], vec![]),
            vec![ok(json!([comment("Alice", "2026-11-29T12:01:00Z")]))],
        );
        let s = mb.poll(&cfg(), &gh, at(120)).expect("#2 turned");
        assert_eq!(
            gh.log(),
            vec![OPEN.to_string(), "api repos/Octo/Repo/issues?state=closed&since=2026-10-30T12:02:00Z&per_page=100".into(), "api repos/Octo/Repo/issues/2/comments?per_page=1&page=1".into()]
        );
        assert_eq!(s.conversations.iter().find(|c| c.number == 2).unwrap().turn, Turn::Yours);
        assert_eq!(s.conversations.len(), 2, "#1 stays from the cache");
        assert_eq!(s.archive.len(), 1, "the archive is not listed again");
    }

    #[test]
    fn the_archive_is_listed_again_only_after_an_issue_closed() {
        let mut mb = Mailbox::default();
        first_poll(&mut mb);
        let gh = with(
            lists(vec![issue(2, "open", &["to:alice"], "2026-11-28T11:00:00Z")], vec![talked(issue(1, "closed", &["to:me"], "2026-11-29T12:01:00Z"), 3)]),
            vec![ok(json!([comment("Alice", "2026-11-29T12:01:00Z")])), archive_dirs(), archive_year()],
        );
        let s = mb.poll(&cfg(), &gh, at(120)).unwrap();
        assert_eq!(gh.log().len(), 5);
        assert!(gh.log()[2].ends_with("/issues/1/comments?per_page=1&page=3"));
        assert!(gh.log()[3].ends_with("/contents/archive") && gh.log()[4].ends_with("/contents/archive/2026"));
        assert_eq!(s.conversations.iter().find(|c| c.number == 1).unwrap().turn, Turn::Settled);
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
    fn a_failed_first_poll_gives_an_empty_snapshot_with_the_status() {
        let s = Mailbox::default().poll(&cfg(), &Stub::always(Err(GhError::NotLoggedIn)), now()).unwrap();
        assert_eq!((s.status.as_str(), s.conversations.len()), ("gh not logged in", 0));
    }

    #[test]
    fn repo_change_drops_old_snapshot() {
        let mut mb = Mailbox::default();
        first_poll(&mut mb);
        let other = Config { repo: Some("Bob/Other".into()), ..cfg() };
        let gh = with(lists(vec![], vec![]), vec![Err(GhError::NoAccess)]);
        let s = mb.poll(&other, &gh, at(5)).expect("a new snapshot at once");
        assert_eq!(s.repo, "Bob/Other");
        assert!(s.conversations.is_empty() && s.archive.is_empty());
        assert!(gh.log().iter().all(|c| c.contains("Bob/Other")));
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
        let gh = with(lists(vec![], vec![]), vec![Err(GhError::NoAccess)]);
        let s = Mailbox::default().poll(&cfg(), &gh, now()).unwrap();
        assert!(s.archive.is_empty() && s.conversations.is_empty());
        assert_eq!(s.status, "gh ready");
    }

    #[test]
    fn poll_returns_none_when_nothing_changed() {
        let mut mb = Mailbox::default();
        first_poll(&mut mb);
        let gh = Stub::new(lists(vec![talked(issue(1, "open", &["to:me"], "2026-11-28T10:00:00Z"), 2), issue(2, "open", &["to:alice"], "2026-11-28T11:00:00Z")], vec![]));
        assert_eq!(mb.poll(&cfg(), &gh, at(120)), None);
        assert_eq!(gh.log().len(), 2);
    }

    #[test]
    fn toast_text_one_three_and_never_on_the_first_poll() {
        let mut mb = Mailbox::default();
        first_poll(&mut mb);
        assert_eq!(mb.take_toast(), None, "the first poll is a baseline");
        let gh = with(
            lists(vec![talked(issue(1, "open", &["to:me"], "2026-11-28T10:00:00Z"), 2), talked(issue(2, "open", &["to:me"], "2026-11-29T12:01:00Z"), 1)], vec![]),
            vec![ok(json!([comment("Alice", "2026-11-29T12:01:00Z")]))],
        );
        mb.poll(&cfg(), &gh, at(120)).unwrap();
        assert_eq!(mb.take_toast().as_deref(), Some("Issue 2 \u{2014} your turn"));
        assert_eq!(mb.take_toast(), None, "taken once");

        // all three theirs, then all three yours
        let all = |side: &str, t: &str| lists((1..=3).map(|n| issue(n, "open", &[side], t)).collect(), vec![]);
        mb.poll(&cfg(), &Stub::new(all("to:alice", "2026-11-29T12:03:00Z")), at(240)).unwrap();
        mb.take_toast();
        mb.poll(&cfg(), &Stub::new(all("to:me", "2026-11-29T12:05:00Z")), at(360)).unwrap();
        assert_eq!(mb.take_toast().as_deref(), Some("3 conversations \u{2014} your turn"));
    }

    #[test]
    fn no_toast_when_the_setting_is_off() {
        let mut mb = Mailbox::default();
        let quiet = Config { toast: false, ..cfg() };
        let first = with(lists(vec![issue(1, "open", &["to:alice"], "2026-11-28T10:00:00Z")], vec![]), vec![Err(GhError::NoAccess)]);
        mb.poll(&quiet, &first, now()).unwrap();
        let next = Stub::new(lists(vec![issue(1, "open", &["to:me"], "2026-11-29T12:01:00Z")], vec![]));
        mb.poll(&quiet, &next, at(120)).unwrap();
        assert_eq!(mb.take_toast(), None);
    }

    #[test]
    fn a_failed_first_poll_is_not_the_baseline() {
        let mut mb = Mailbox::default();
        mb.poll(&cfg(), &Stub::always(Err(GhError::NotLoggedIn)), now()).unwrap();
        let gh = with(lists(vec![issue(1, "open", &["to:me"], "2026-11-28T10:00:00Z")], vec![]), vec![Err(GhError::NoAccess)]);
        mb.poll(&cfg(), &gh, at(120)).unwrap();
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
        let gh = with(lists(vec![issue(1, "open", &["to:alice"], "2026-11-28T10:00:00Z")], vec![]), vec![Err(GhError::NoAccess)]);
        let s = mb.poll_guarded(&cfg(), &gh, at(120)).expect("recovered");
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

    fn issue_json() -> Result<String, GhError> {
        ok(json!({"number": 7, "title": "Hello", "body": "the **body**", "user": {"login": "Bob"}, "created_at": "2026-11-01T08:00:00Z"}))
    }

    #[test]
    fn thread_maps_body_and_comments_oldest_first() {
        let gh = Stub::new(vec![
            issue_json(),
            ok(json!([
                {"user": {"login": "Zed"}, "created_at": "2026-11-03T08:00:00Z", "body": "second"},
                {"user": {"login": "Alice"}, "created_at": "2026-11-02T08:00:00Z", "body": "first"},
                {"user": null, "created_at": "2026-11-04T08:00:00Z", "body": null}
            ])),
            ok(json!({"login": "Alice"})),
        ]);
        let t = thread(&cfg(), &gh, 7).unwrap();
        assert_eq!(gh.log(), vec!["api repos/Octo/Repo/issues/7".to_string(), "api repos/Octo/Repo/issues/7/comments?per_page=100".into(), "api user".into()]);
        assert_eq!(t.viewer.as_deref(), Some("Alice"));
        assert_eq!(serde_json::to_value(&t).unwrap()["viewer"], "Alice");
        assert_eq!((t.title.as_str(), t.body.as_str(), t.author.as_str(), t.at.as_str()), ("Hello", "the **body**", "Bob", "2026-11-01T08:00:00Z"));
        assert_eq!(t.comments.iter().map(|c| (c.author.as_str(), c.body.as_str())).collect::<Vec<_>>(), vec![("Alice", "first"), ("Zed", "second"), ("", "")]);
        assert_eq!(serde_json::to_value(&t).unwrap()["comments"][0]["at"], "2026-11-02T08:00:00Z");
    }

    #[test]
    fn thread_without_body_and_errors() {
        let gh = Stub::new(vec![ok(json!({"title": "T", "body": null, "user": {"login": "a"}, "created_at": "x"})), ok(json!([])), Err(GhError::NoAccess)]);
        let t = thread(&cfg(), &gh, 1).unwrap();
        assert_eq!((t.body.as_str(), t.viewer), ("", None), "a failed `gh api user` still reads the thread");
        let gh = Stub::new(vec![ok(json!({"title": "T", "user": {"login": "a"}})), ok(json!([])), ok(json!({"login": null}))]);
        assert_eq!(thread(&cfg(), &gh, 1).unwrap().viewer, None, "no login: no viewer");
        assert_eq!(thread(&cfg(), &Stub::always(Err(GhError::NoAccess)), 1).unwrap_err(), "no access to Octo/Repo");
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
