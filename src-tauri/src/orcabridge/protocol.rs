//! The wire protocol with the Orca plugin: the Rust half of `orca-plugin/src/protocol.mjs`. That file is the one
//! writer of the protocol number (a test reads it), and both sides parse `orca-plugin/fixtures/protocol/`.
//! What the plugin sends is untrusted shape-wise: unknown fields are refused and every string is capped.

use serde::Deserialize;

pub const PROTOCOL: u32 = 1;
pub const MAX_EVENTS: usize = 50;
pub(super) const MAX_ID: usize = 128;
pub(super) const MAX_TITLE: usize = 200;
const MAX_PATH: usize = 1024;
pub(super) const MAX_SNAPSHOT: usize = 200;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AgentState {
    Working,
    Blocked,
    Waiting,
    Done,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Hello {
    pub protocol: u32,
    pub plugin: Option<String>,
    pub orca: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Agent {
    pub session_id: Option<String>,
    pub terminal_id: Option<String>,
    pub workspace_list_id: Option<String>,
    pub title: Option<String>,
    pub state: AgentState,
    pub outcome: Option<String>,
    pub state_started_at: u64,
    pub received_at: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct SnapshotAgent {
    pub session_id: Option<String>,
    pub terminal_id: Option<String>,
    pub title: Option<String>,
    pub state: AgentState,
    pub state_started_at: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", rename_all_fields = "camelCase", deny_unknown_fields)]
pub enum Event {
    Agent(Agent),
    Snapshot { agents: Vec<SnapshotAgent> },
    WorkspaceCreated { workspace_list_id: String, path: String, branch: Option<String> },
    WorkspaceRemoved { workspace_list_id: String, path: String },
    WorkspaceFocus { workspace_list_id: Option<String>, path: Option<String>, branch: Option<String> },
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Events {
    pub events: Vec<Event>,
}

fn capped(s: &Option<String>, max: usize) -> bool {
    s.as_ref().is_none_or(|s| !s.is_empty() && s.chars().count() <= max)
}

/// `term_` and a uuid, as Orca's terminal handles are (F16).
pub fn valid_terminal(t: &str) -> bool {
    t.len() == 41 && t.starts_with("term_") && t[5..].bytes().all(|c| matches!(c, b'0'..=b'9' | b'a'..=b'f' | b'-'))
}

fn terminal_ok(t: &Option<String>) -> bool {
    t.as_deref().is_none_or(valid_terminal)
}

impl Hello {
    pub fn check(&self) -> Result<(), &'static str> {
        (capped(&self.plugin, MAX_ID) && capped(&self.orca, MAX_ID)).then_some(()).ok_or("hello: field too long")
    }
}

impl Event {
    fn check(&self) -> bool {
        match self {
            Event::Agent(a) => capped(&a.session_id, MAX_ID) && capped(&a.workspace_list_id, MAX_ID) && capped(&a.title, MAX_TITLE) && capped(&a.outcome, MAX_ID) && terminal_ok(&a.terminal_id),
            Event::Snapshot { agents } => agents.len() <= MAX_SNAPSHOT && agents.iter().all(|a| capped(&a.session_id, MAX_ID) && capped(&a.title, MAX_TITLE) && terminal_ok(&a.terminal_id)),
            Event::WorkspaceCreated { workspace_list_id, path, branch } => capped(&Some(workspace_list_id.clone()), MAX_ID) && capped(&Some(path.clone()), MAX_PATH) && capped(branch, MAX_ID),
            Event::WorkspaceRemoved { workspace_list_id, path } => capped(&Some(workspace_list_id.clone()), MAX_ID) && capped(&Some(path.clone()), MAX_PATH),
            Event::WorkspaceFocus { workspace_list_id, path, branch } => capped(workspace_list_id, MAX_ID) && capped(path, MAX_PATH) && capped(branch, MAX_ID),
        }
    }
}

impl Events {
    pub fn check(&self) -> Result<(), &'static str> {
        if self.events.len() > MAX_EVENTS {
            return Err("too many events");
        }
        self.events.iter().all(Event::check).then_some(()).ok_or("event field out of bounds")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{fs, path::PathBuf};

    fn plugin_dir() -> PathBuf {
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../orca-plugin")
    }

    fn fixture(name: &str) -> String {
        fs::read_to_string(plugin_dir().join("fixtures/protocol").join(name)).unwrap()
    }

    #[test]
    fn the_protocol_number_has_one_writer() {
        let js = fs::read_to_string(plugin_dir().join("src/protocol.mjs")).unwrap();
        let line = js.lines().find(|l| l.starts_with("export const PROTOCOL = ")).expect("PROTOCOL in protocol.mjs");
        let n: u32 = line.trim_start_matches("export const PROTOCOL = ").trim_end_matches(';').parse().unwrap();
        assert_eq!(n, PROTOCOL);
        // The plugin cuts its batches by these; each is written once in protocol.mjs and checked here.
        let has = |line: String| assert!(js.lines().any(|l| l == line), "protocol.mjs: {line}");
        has(format!("export const MAX_EVENTS = {MAX_EVENTS};"));
        has(format!("export const MAX_SNAPSHOT = {MAX_SNAPSHOT};"));
        has(format!("export const MAX_BODY = {};", super::super::server::MAX_BODY));
        has(format!("export const MAX_ID = {MAX_ID};"));
        has(format!("export const MAX_TITLE = {MAX_TITLE};"));
        has(format!("export const MAX_PATH = {MAX_PATH};"));
        has(format!("export const MAX_LINES = {};", super::super::commands::MAX_LINES));
        has(format!("export const MAX_LINE = {};", super::super::commands::MAX_LINE));
    }

    #[test]
    fn the_shared_fixtures_parse_and_pass() {
        let hello: Hello = serde_json::from_str(&fixture("hello.json")).unwrap();
        assert_eq!(hello.protocol, PROTOCOL);
        assert_eq!(hello.check(), Ok(()));
        let events: Events = serde_json::from_str(&fixture("events.json")).unwrap();
        assert_eq!(events.check(), Ok(()));
        let kinds: Vec<_> = events.events.iter().map(std::mem::discriminant).collect();
        assert_eq!(events.events.len(), 8);
        assert_eq!(kinds.iter().collect::<std::collections::HashSet<_>>().len(), 5, "every event kind is covered");
        let Event::Agent(chat) = &events.events[2] else { panic!("third is the chat agent") };
        assert_eq!((chat.state, chat.outcome.as_deref(), chat.terminal_id.as_deref()), (AgentState::Done, Some("success"), None));
    }

    #[test]
    fn unknown_fields_and_kinds_are_refused() {
        let agent = r#"{"type":"agent","sessionId":null,"terminalId":null,"workspaceListId":null,"title":null,"state":"working","outcome":null,"stateStartedAt":1,"receivedAt":1"#;
        assert!(serde_json::from_str::<Event>(&format!("{agent}}}")).is_ok());
        assert!(serde_json::from_str::<Event>(&format!("{agent},\"extra\":1}}")).is_err(), "unknown field");
        assert!(serde_json::from_str::<Event>(&agent.replace("working", "sleeping").replace("\"receivedAt\":1", "\"receivedAt\":1}")).is_err(), "unknown state");
        assert!(serde_json::from_str::<Event>(r#"{"type":"answer","terminalId":"x"}"#).is_err(), "unknown kind");
        assert!(serde_json::from_str::<Hello>(r#"{"protocol":1,"plugin":"0.1.0","orca":"1","secret":"x"}"#).is_err());
        assert!(serde_json::from_str::<Events>(r#"{"events":[],"more":1}"#).is_err());
    }

    #[test]
    fn caps_and_terminal_shape_are_checked() {
        let base: Events = serde_json::from_str(&fixture("events.json")).unwrap();
        let with = |f: &dyn Fn(&mut Agent)| {
            let mut e = base.clone();
            let Event::Agent(a) = &mut e.events[0] else { unreachable!() };
            f(a);
            e.check()
        };
        assert!(with(&|a| a.title = Some("x".repeat(MAX_TITLE))).is_ok());
        assert!(with(&|a| a.title = Some("x".repeat(MAX_TITLE + 1))).is_err());
        assert!(with(&|a| a.session_id = Some(String::new())).is_err(), "an empty id is not an id");
        assert!(with(&|a| a.terminal_id = Some("term_x; rm -rf /".into())).is_err());
        assert!(with(&|a| a.terminal_id = Some("TERM_00000000-0000-4000-8000-000000000001".into())).is_err());
        let mut many = base.clone();
        many.events = std::iter::repeat_n(base.events[0].clone(), MAX_EVENTS + 1).collect();
        assert_eq!(many.check(), Err("too many events"));
        assert!(valid_terminal("term_00000000-0000-4000-8000-000000000001"));
    }
}
