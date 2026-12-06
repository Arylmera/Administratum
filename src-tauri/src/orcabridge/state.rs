//! What the Orca plugin has told Administratum, pure: the agents by session (or terminal, until Orca names the
//! session), the worktree workspaces, the focused one, and whether the plugin counts as connected. The clock is
//! passed in (epoch ms).

use super::protocol::{AgentState, Event, Hello, PROTOCOL};
use std::collections::HashMap;

/// The plugin counts as connected while a long-poll is held, or for this long after the last one ended.
pub const GRACE_MS: i64 = 35_000;

#[derive(Debug, Clone, PartialEq, Eq)]
#[allow(dead_code)] // workspace and title: kept for later use, not read by the roster merge (D17)
pub struct AgentRec {
    pub session_id: Option<String>,
    pub terminal_id: Option<String>,
    pub workspace: Option<String>,
    pub title: Option<String>,
    pub state: AgentState,
    pub outcome: Option<String>,
    pub started_at: u64,
    pub seen_at: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Default)]
#[allow(dead_code)] // the focused workspace is recorded but not read yet
pub struct Focus {
    pub workspace: Option<String>,
    pub path: Option<String>,
}

#[derive(Debug, Default)]
pub struct Bridge {
    agents: HashMap<String, AgentRec>,
    workspaces: HashMap<String, String>,
    focus: Option<Focus>,
    hello: Option<Hello>,
    polls_open: usize,
    last_poll_end: Option<i64>,
    /// The panel's summary (`summary.rs`), serialized, as the last poll tick built it.
    summary: Option<String>,
}

/// The record's key: the session when Orca names it, else the terminal (F9, F16; the first event of a terminal agent
/// can lack the session).
fn key(session: &Option<String>, terminal: &Option<String>) -> Option<String> {
    session.clone().or_else(|| terminal.as_ref().map(|t| format!("term:{t}")))
}

impl Bridge {
    /// Records the plugin's hello; true when its protocol is ours.
    pub fn hello(&mut self, h: Hello) -> bool {
        let ok = h.protocol == PROTOCOL;
        self.hello = Some(h);
        ok
    }

    pub fn accepted(&self) -> bool {
        self.hello.as_ref().is_some_and(|h| h.protocol == PROTOCOL)
    }

    pub fn hello_info(&self) -> Option<&Hello> {
        self.hello.as_ref()
    }

    /// Applies one event; false when it changed nothing (Orca repeats one state 2 to 4 times, F13).
    pub fn apply(&mut self, e: Event, now: i64) -> bool {
        match e {
            Event::Agent(a) => {
                let rec =
                    AgentRec { session_id: a.session_id, terminal_id: a.terminal_id, workspace: a.workspace_list_id, title: a.title, state: a.state, outcome: a.outcome, started_at: 0, seen_at: now };
                self.upsert(rec, Some(a.state_started_at))
            }
            Event::Snapshot { agents } => agents.into_iter().fold(false, |changed, a| {
                let rec = AgentRec { session_id: a.session_id, terminal_id: a.terminal_id, workspace: None, title: a.title, state: a.state, outcome: None, started_at: 0, seen_at: now };
                self.upsert(rec, a.state_started_at) || changed
            }),
            Event::WorkspaceCreated { workspace_list_id, path, .. } => self.workspaces.insert(workspace_list_id, path.clone()).as_ref() != Some(&path),
            Event::WorkspaceRemoved { workspace_list_id, .. } => self.workspaces.remove(&workspace_list_id).is_some(),
            Event::WorkspaceFocus { workspace_list_id, path, .. } => {
                let f = Some(Focus { workspace: workspace_list_id, path });
                let changed = self.focus != f;
                self.focus = f;
                changed
            }
        }
    }

    /// `started` is None when a snapshot did not say: the old start is kept for the same state.
    fn upsert(&mut self, mut rec: AgentRec, started: Option<u64>) -> bool {
        let Some(k) = key(&rec.session_id, &rec.terminal_id) else { return false };
        // A terminal agent first known by its terminal moves under its session once Orca names it.
        let moved = match (&rec.session_id, &rec.terminal_id) {
            (Some(_), Some(t)) => self.agents.remove(&format!("term:{t}")),
            _ => None,
        };
        let was_moved = moved.is_some();
        let old = self.agents.get(&k).cloned().or(moved);
        // An older state never replaces a newer one: a snapshot taken before a live event can arrive after it. The
        // record still takes the session id it now has.
        if let (Some(o), Some(s)) = (&old, started) {
            if s < o.started_at {
                let mut kept = o.clone();
                kept.session_id = rec.session_id.or(kept.session_id);
                self.agents.insert(k, kept);
                return was_moved;
            }
        }
        rec.started_at = started.or_else(|| old.as_ref().filter(|o| o.state == rec.state).map(|o| o.started_at)).unwrap_or(0);
        if let Some(o) = &old {
            // A snapshot knows neither the workspace nor the outcome: keep what the events said.
            rec.workspace = rec.workspace.or_else(|| o.workspace.clone());
            rec.terminal_id = rec.terminal_id.or_else(|| o.terminal_id.clone());
            if rec.outcome.is_none() && o.state == rec.state && o.started_at == rec.started_at {
                rec.outcome = o.outcome.clone();
            }
        }
        let same = old.is_some_and(|o| o.state == rec.state && o.started_at == rec.started_at && o.outcome == rec.outcome);
        self.agents.insert(k, rec);
        !same
    }

    pub fn poll_started(&mut self) {
        self.polls_open += 1;
    }

    pub fn poll_ended(&mut self, now: i64) {
        self.polls_open = self.polls_open.saturating_sub(1);
        self.last_poll_end = Some(now);
    }

    /// Connected: the hello was accepted, and a long-poll is held or ended less than `GRACE_MS` ago.
    pub fn connected(&self, now: i64) -> bool {
        self.accepted() && (self.polls_open > 0 || self.last_poll_end.is_some_and(|t| now - t < GRACE_MS))
    }

    /// Disconnected: every agent state older than `GRACE_MS` is dropped, so the files decide alone.
    pub fn prune(&mut self, now: i64) {
        if !self.connected(now) {
            self.agents.retain(|_, a| now - a.seen_at < GRACE_MS);
        }
    }

    #[cfg(test)]
    pub fn polls_open(&self) -> usize {
        self.polls_open
    }

    /// (agents, worktree workspaces) known.
    pub fn counts(&self) -> (usize, usize) {
        (self.agents.len(), self.workspaces.len())
    }

    /// The agent Orca reports for a session, else for a terminal.
    pub fn set_summary(&mut self, json: String) {
        self.summary = Some(json);
    }

    pub fn summary(&self) -> Option<&str> {
        self.summary.as_deref()
    }

    pub fn agent(&self, session: Option<&str>, terminal: Option<&str>) -> Option<&AgentRec> {
        session.and_then(|s| self.agents.get(s)).or_else(|| terminal.and_then(|t| self.agents.values().find(|a| a.terminal_id.as_deref() == Some(t))))
    }

    #[allow(dead_code)] // the focused workspace is recorded but not read yet
    pub fn focus(&self) -> Option<&Focus> {
        self.focus.as_ref()
    }
}

#[cfg(test)]
mod tests {
    use super::super::protocol::{Agent, Events, SnapshotAgent};
    use super::*;

    const T1: &str = "term_00000000-0000-4000-8000-000000000001";

    fn agent(session: Option<&str>, state: AgentState, started: u64) -> Event {
        Event::Agent(Agent {
            session_id: session.map(Into::into),
            terminal_id: Some(T1.into()),
            workspace_list_id: Some("w1".into()),
            title: None,
            state,
            outcome: None,
            state_started_at: started,
            received_at: started,
        })
    }

    fn hello(protocol: u32) -> Hello {
        Hello { protocol, plugin: Some("0.1.0".into()), orca: Some("1.4.291".into()) }
    }

    #[test]
    fn repeats_change_nothing() {
        let mut b = Bridge::default();
        assert!(b.apply(agent(Some("s1"), AgentState::Working, 10), 100));
        assert!(!b.apply(agent(Some("s1"), AgentState::Working, 10), 101), "same state, same start: a repeat");
        assert!(b.apply(agent(Some("s1"), AgentState::Waiting, 20), 102));
        assert!(b.apply(agent(Some("s1"), AgentState::Waiting, 30), 103), "a new start is a new episode");
        assert_eq!(b.agent(Some("s1"), None).unwrap().state, AgentState::Waiting);
    }

    #[test]
    fn a_terminal_agent_moves_under_its_session() {
        let mut b = Bridge::default();
        b.apply(agent(None, AgentState::Done, 5), 100);
        assert_eq!(b.counts().0, 1);
        assert_eq!(b.agent(None, Some(T1)).unwrap().session_id, None);
        b.apply(agent(Some("s1"), AgentState::Working, 6), 101);
        assert_eq!(b.counts().0, 1, "one agent, not two");
        assert_eq!(b.agent(None, Some(T1)).unwrap().session_id.as_deref(), Some("s1"), "found by terminal too");
        assert_eq!(b.agent(Some("s1"), None).unwrap().state, AgentState::Working);
    }

    #[test]
    fn a_snapshot_keeps_what_events_said() {
        let mut b = Bridge::default();
        b.apply(agent(Some("s1"), AgentState::Working, 10), 100);
        let snap =
            Event::Snapshot { agents: vec![SnapshotAgent { session_id: Some("s1".into()), terminal_id: None, title: Some("t".into()), state: AgentState::Working, state_started_at: Some(10) }] };
        assert!(!b.apply(snap, 101), "nothing new");
        let undated = Event::Snapshot { agents: vec![SnapshotAgent { session_id: Some("s1".into()), terminal_id: None, title: None, state: AgentState::Working, state_started_at: None }] };
        assert!(!b.apply(undated, 102), "no start given: the known one stays");
        let a = b.agent(Some("s1"), None).unwrap();
        assert_eq!((a.workspace.as_deref(), a.terminal_id.as_deref(), a.started_at), (Some("w1"), Some(T1), 10));
    }

    #[test]
    fn an_older_state_never_replaces_a_newer_one() {
        let mut b = Bridge::default();
        b.apply(agent(Some("s1"), AgentState::Waiting, 20), 100);
        let stale = Event::Snapshot { agents: vec![SnapshotAgent { session_id: Some("s1".into()), terminal_id: None, title: None, state: AgentState::Working, state_started_at: Some(10) }] };
        assert!(!b.apply(stale, 101), "a snapshot older than the live event changes nothing");
        assert!(!b.apply(agent(Some("s1"), AgentState::Done, 15), 102), "nor does an older event");
        assert_eq!(b.agent(Some("s1"), None).unwrap().state, AgentState::Waiting);
        assert!(b.apply(agent(Some("s1"), AgentState::Done, 30), 103), "a newer one does");
        // The guard holds when the record moves from its terminal to its session too.
        let mut t = Bridge::default();
        t.apply(agent(None, AgentState::Waiting, 20), 100);
        t.apply(agent(Some("s2"), AgentState::Working, 10), 101);
        assert_eq!(t.counts().0, 1, "one agent, moved under its session");
        assert_eq!(t.agent(Some("s2"), None).unwrap().state, AgentState::Waiting, "with the newer state");
    }

    #[test]
    fn workspaces_and_focus() {
        let mut b = Bridge::default();
        let created = || Event::WorkspaceCreated { workspace_list_id: "w2".into(), path: "/p".into(), branch: None };
        assert!(b.apply(created(), 1));
        assert!(!b.apply(created(), 2));
        assert_eq!(b.counts().1, 1);
        assert!(b.apply(Event::WorkspaceRemoved { workspace_list_id: "w2".into(), path: "/p".into() }, 3));
        assert_eq!(b.counts().1, 0);
        let focus = || Event::WorkspaceFocus { workspace_list_id: Some("w1".into()), path: Some("/a".into()), branch: None };
        assert!(b.apply(focus(), 4));
        assert!(!b.apply(focus(), 5));
        assert_eq!(b.focus().unwrap().path.as_deref(), Some("/a"));
    }

    #[test]
    fn connection_needs_hello_and_a_recent_poll() {
        let mut b = Bridge::default();
        b.poll_started();
        assert!(!b.connected(0), "no hello yet");
        assert!(!b.hello(hello(PROTOCOL + 1)), "another protocol is refused");
        assert!(!b.connected(0));
        assert!(b.hello(hello(PROTOCOL)));
        assert!(b.connected(0), "a held poll");
        b.poll_ended(1_000);
        assert!(b.connected(1_000 + GRACE_MS - 1));
        assert!(!b.connected(1_000 + GRACE_MS), "grace over");
    }

    #[test]
    fn stale_states_go_once_disconnected() {
        let mut b = Bridge::default();
        b.hello(hello(PROTOCOL));
        b.apply(agent(Some("s1"), AgentState::Waiting, 1), 0);
        b.poll_started();
        b.prune(GRACE_MS * 3);
        assert_eq!(b.counts().0, 1, "connected: kept, however old");
        b.poll_ended(GRACE_MS * 3);
        b.prune(GRACE_MS * 5);
        assert_eq!(b.counts().0, 0, "disconnected and old: dropped");
    }

    #[test]
    fn the_shared_fixture_applies() {
        let path = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../orca-plugin/fixtures/protocol/events.json");
        let events: Events = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
        let mut b = Bridge::default();
        for e in events.events {
            b.apply(e, 0);
        }
        // 4 agent events (one by terminal only) + 1 snapshot agent already known as the chat session.
        assert_eq!(b.counts(), (4, 0), "the created workspace was removed again");
        assert_eq!(b.agent(None, None), None);
        assert!(b.focus().is_some());
    }
}
