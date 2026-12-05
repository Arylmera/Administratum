//! Commands for the Orca plugin (P4): `focus` and `read` (D13: never an answer), handed to the plugin's held
//! `GET /orca/next` and matched to its `POST /orca/result` by id. A caller waits `ANSWER_WAIT` at most; past that the
//! command is withdrawn (a late result is dropped) and the caller runs it through the CLI instead (D4).
//! Only the newest long-poll is served: a new one releases the older ones at once, so a worker that restarted leaves
//! no orphan poll behind (P4.2a).

use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, VecDeque},
    sync::{mpsc, Condvar, Mutex},
    time::{Duration, Instant},
};

/// How long a caller waits for the plugin's result (today's CLI timeout).
pub const ANSWER_WAIT: Duration = Duration::from_secs(3);
const MAX_ID: usize = 128;
pub(super) const MAX_LINES: usize = 200;
pub(super) const MAX_LINE: usize = 1000;
const MAX_ERROR: usize = 200;
/// A held poll re-checks the stop flag this often.
const SLICE: Duration = Duration::from_millis(250);

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Focus,
    Read,
}

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Command {
    pub id: String,
    pub kind: Kind,
    pub terminal_id: String,
}

/// The body of `POST /orca/result`.
#[derive(Deserialize, Debug, Clone, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct Reply {
    pub id: String,
    pub ok: bool,
    pub lines: Option<Vec<String>>,
    pub error: Option<String>,
}

impl Reply {
    pub fn check(&self) -> Result<(), &'static str> {
        let id_ok = !self.id.is_empty() && self.id.len() <= MAX_ID;
        let lines_ok = self.lines.as_ref().is_none_or(|l| l.len() <= MAX_LINES && l.iter().all(|x| x.chars().count() <= MAX_LINE));
        let error_ok = self.error.as_ref().is_none_or(|e| e.chars().count() <= MAX_ERROR);
        (id_ok && lines_ok && error_ok).then_some(()).ok_or("result out of bounds")
    }
}

/// The screen's lines (none for `focus`), or the plugin's error.
pub type Outcome = Result<Vec<String>, String>;

#[derive(Default)]
struct Inner {
    next: u64,
    pending: VecDeque<Command>,
    waiters: HashMap<String, mpsc::Sender<Outcome>>,
    poll: u64,
}

#[derive(Default)]
pub struct Commands {
    inner: Mutex<Inner>,
    wake: Condvar,
}

impl Commands {
    /// Queues one command and waits up to `wait` for its result. None: no result in time; the command is withdrawn,
    /// so it never runs late, and a result that still comes is dropped.
    pub fn call(&self, kind: Kind, terminal: &str, wait: Duration) -> Option<Outcome> {
        let (tx, rx) = mpsc::channel();
        let id = {
            let mut g = crate::lock(&self.inner);
            g.next += 1;
            let id = format!("c{}", g.next);
            g.pending.push_back(Command { id: id.clone(), kind, terminal_id: terminal.to_string() });
            g.waiters.insert(id.clone(), tx);
            id
        };
        self.wake.notify_all();
        let got = rx.recv_timeout(wait).ok();
        if got.is_none() {
            let mut g = crate::lock(&self.inner);
            g.pending.retain(|c| c.id != id);
            g.waiters.remove(&id);
        }
        got
    }

    /// A new long-poll: the older ones are released at once. Its number, for `take`.
    pub fn poll_begin(&self) -> u64 {
        let n = {
            let mut g = crate::lock(&self.inner);
            g.poll += 1;
            g.poll
        };
        self.wake.notify_all();
        n
    }

    /// Holds poll `me` until a command comes (Some), or a newer poll, `stop` or `hold` ends it (None).
    pub fn take(&self, me: u64, hold: Duration, stop: &dyn Fn() -> bool) -> Option<Command> {
        let deadline = Instant::now() + hold;
        let mut g = crate::lock(&self.inner);
        loop {
            if g.poll != me || stop() {
                return None;
            }
            if let Some(c) = g.pending.pop_front() {
                return Some(c);
            }
            let left = deadline.saturating_duration_since(Instant::now());
            if left.is_zero() {
                return None;
            }
            g = self.wake.wait_timeout(g, left.min(SLICE)).unwrap_or_else(|e| e.into_inner()).0;
        }
    }

    #[cfg(test)]
    fn waiting(&self) -> usize {
        crate::lock(&self.inner).waiters.len()
    }

    /// Hands a result to its caller; false when nobody waits for that id any more.
    pub fn reply(&self, r: Reply) -> bool {
        let Some(tx) = crate::lock(&self.inner).waiters.remove(&r.id) else { return false };
        let outcome = if r.ok { Ok(r.lines.unwrap_or_default()) } else { Err(r.error.unwrap_or_else(|| "failed".into())) };
        tx.send(outcome).is_ok()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{sync::Arc, thread};

    const T1: &str = "term_00000000-0000-4000-8000-000000000001";
    const LONG: Duration = Duration::from_secs(5);
    const NEVER: &dyn Fn() -> bool = &|| false;

    fn reply(id: &str, ok: bool, lines: Option<Vec<&str>>) -> Reply {
        Reply { id: id.into(), ok, lines: lines.map(|l| l.into_iter().map(Into::into).collect()), error: (!ok).then(|| "terminal not found".into()) }
    }

    #[test]
    fn a_command_reaches_the_poll_and_its_result_the_caller() {
        let c = Arc::new(Commands::default());
        let caller = {
            let c = c.clone();
            thread::spawn(move || c.call(Kind::Read, T1, LONG))
        };
        let me = c.poll_begin();
        let cmd = c.take(me, LONG, NEVER).expect("delivered");
        assert_eq!((cmd.kind, cmd.terminal_id.as_str()), (Kind::Read, T1));
        assert!(c.reply(reply(&cmd.id, true, Some(vec!["a", "b"]))));
        assert_eq!(caller.join().unwrap(), Some(Ok(vec!["a".into(), "b".into()])));
    }

    #[test]
    fn an_error_result_is_the_callers_error() {
        let c = Arc::new(Commands::default());
        let caller = {
            let c = c.clone();
            thread::spawn(move || c.call(Kind::Focus, T1, LONG))
        };
        let cmd = c.take(c.poll_begin(), LONG, NEVER).unwrap();
        c.reply(reply(&cmd.id, false, None));
        assert_eq!(caller.join().unwrap(), Some(Err("terminal not found".into())));
    }

    #[test]
    fn no_result_in_time_withdraws_the_command() {
        let c = Commands::default();
        assert_eq!(c.call(Kind::Focus, T1, Duration::from_millis(30)), None, "nobody polled");
        assert_eq!(c.waiting(), 0, "its waiter is gone too");
        let me = c.poll_begin();
        assert_eq!(c.take(me, Duration::from_millis(30), NEVER), None, "withdrawn: it never runs late");
        assert!(!c.reply(reply("c1", true, None)), "a late result is dropped");
    }

    #[test]
    fn a_newer_poll_releases_the_older_one() {
        let c = Arc::new(Commands::default());
        let first = c.poll_begin();
        let held = {
            let c = c.clone();
            thread::spawn(move || {
                let t = Instant::now();
                (c.take(first, LONG, NEVER), t.elapsed())
            })
        };
        thread::sleep(Duration::from_millis(50));
        let second = c.poll_begin();
        let (got, took) = held.join().unwrap();
        assert_eq!(got, None);
        assert!(took < Duration::from_secs(1), "released at once, not at the end of its hold");
        // The newer one is the one served.
        let caller = {
            let c = c.clone();
            thread::spawn(move || c.call(Kind::Focus, T1, LONG))
        };
        let cmd = c.take(second, LONG, NEVER).unwrap();
        c.reply(reply(&cmd.id, true, None));
        assert_eq!(caller.join().unwrap(), Some(Ok(vec![])));
    }

    #[test]
    fn stop_ends_a_held_poll() {
        let c = Commands::default();
        let t = Instant::now();
        assert_eq!(c.take(c.poll_begin(), LONG, &|| true), None);
        assert!(t.elapsed() < Duration::from_secs(1));
    }

    #[test]
    fn the_shared_fixtures_and_the_bounds() {
        let read = |n: &str| std::fs::read_to_string(std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../orca-plugin/fixtures/protocol").join(n)).unwrap();
        let ok: Reply = serde_json::from_str(&read("result-read.json")).unwrap();
        assert_eq!((ok.check(), ok.ok, ok.lines.as_ref().map(|l| !l.is_empty())), (Ok(()), true, Some(true)));
        let err: Reply = serde_json::from_str(&read("result-error.json")).unwrap();
        assert_eq!((err.check(), err.error.as_deref()), (Ok(()), Some("terminal not found")));
        let focus: serde_json::Value = serde_json::from_str(&read("command-focus.json")).unwrap();
        let ours = serde_json::to_value(Command { id: "c1".into(), kind: Kind::Focus, terminal_id: "term_00000000-0000-4000-8000-000000000001".into() }).unwrap();
        assert_eq!(ours, focus, "the command the plugin parses");
        assert!(serde_json::from_str::<Reply>(r#"{"id":"c1","ok":true,"extra":1}"#).is_err());
        let mut big = ok.clone();
        big.lines = Some(vec!["x".into(); MAX_LINES + 1]);
        assert!(big.check().is_err());
        big.lines = Some(vec!["x".repeat(MAX_LINE + 1)]);
        assert!(big.check().is_err());
        big.lines = None;
        big.id = String::new();
        assert!(big.check().is_err());
    }
}
