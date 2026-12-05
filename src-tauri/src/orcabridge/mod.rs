//! The Orca plugin bridge (spec: docs/superpowers/specs/2026-12-05-orca-plugin-bridge-design.md). The plugin in
//! `orca-plugin/` finds this listener through `bridge.port` and `bridge.secret` in settings.json (backend keys: the
//! UI and the LAN view never see them) and pushes Orca's agent and workspace events to it. `tick`, once a second from
//! the poll loop, drops stale states and keeps the `orca plugin` status entry current.

pub mod commands;
pub mod protocol;
pub mod server;
pub mod state;

use crate::{registry, remote, settings, status};
use serde_json::Value;
use state::Bridge;
use std::{
    path::Path,
    sync::{Arc, LazyLock, Mutex},
};

pub const STATUS: &str = "orca plugin";

static STATE: LazyLock<Arc<Mutex<Bridge>>> = LazyLock::new(Default::default);
static SERVER: Mutex<Option<server::Server>> = Mutex::new(None);
static COMMANDS: LazyLock<Arc<commands::Commands>> = LazyLock::new(Default::default);
/// The plugin folder shipped in the bundle (Q22 a), for the install command the status shows; None when absent.
static PLUGIN_DIR: Mutex<Option<String>> = Mutex::new(None);

/// Records the bundled plugin folder when it holds a manifest (at setup).
pub fn set_plugin_dir(dir: &Path) {
    if dir.join("orca-plugin.json").is_file() {
        *crate::lock(&PLUGIN_DIR) = Some(dir.to_string_lossy().trim_start_matches(r"\\?\").to_string());
    }
}

/// Port and secret from the settings; the secret is created once when absent or malformed (D7: it never rotates by
/// itself), the port falls back to the default when absent or under 1024.
pub fn conf(v: &mut Value) -> (u16, String) {
    if !v["bridge.secret"].as_str().is_some_and(remote::valid_token) {
        v["bridge.secret"] = remote::new_token().into();
    }
    let port = v["bridge.port"].as_u64().and_then(|p| u16::try_from(p).ok()).filter(|&p| p >= 1024).unwrap_or(server::DEFAULT_PORT);
    (port, v["bridge.secret"].as_str().unwrap_or_default().to_string())
}

/// Starts the listener from the saved settings (at setup; never in demo mode). A failure is the status entry's error.
pub fn start_saved(path: &Path) {
    let mut found = None;
    if let Err(e) = settings::update(path, |mut v| {
        found = Some(conf(&mut v));
        v
    }) {
        return status::report(STATUS, status::State::Error, format!("settings: {e}"));
    }
    let Some((port, secret)) = found else { return };
    let config = server::Config { port, secret, long_poll: server::LONG_POLL, clock: crate::now_ms };
    match server::Server::start(config, STATE.clone(), COMMANDS.clone()) {
        Ok(s) => {
            *crate::lock(&SERVER) = Some(s);
            tick(crate::now_ms());
        }
        Err(e) => status::report(STATUS, status::State::Error, e),
    }
}

/// Once a second: stale states dropped, the status entry kept current (one log line per change).
pub fn tick(now: i64) {
    let Some(port) = crate::lock(&SERVER).as_ref().map(server::Server::port) else { return };
    let (state, message) = {
        let mut b = crate::lock(&STATE);
        b.prune(now);
        describe(&b, now, port, crate::lock(&PLUGIN_DIR).as_deref())
    };
    status::report_change(STATUS, state, message);
}

/// What the Orca plugin adds to the roster (P3, D17: the files alone decide every status). A session is joined by its
/// id, then by its terminal handle. Joined by id, a session the process environment gave no handle gets the plugin's
/// terminal; a `done` agent gives its outcome.
pub fn merge(roster: &mut [registry::Session]) {
    merge_from(&crate::lock(&STATE), roster);
}

fn merge_from(b: &Bridge, roster: &mut [registry::Session]) {
    for s in roster.iter_mut() {
        let Some(a) = b.agent(Some(&s.id), None).or_else(|| s.orca.as_deref().and_then(|t| b.agent(None, Some(t)))) else { continue };
        s.orca_outcome = a.outcome.clone().filter(|_| a.state == protocol::AgentState::Done);
        // Without a handle the join can only have been by id.
        if s.orca.is_none() {
            s.orca = a.terminal_id.clone().filter(|t| registry::valid_orca_handle(t));
        }
    }
}

/// Runs one command through the plugin while it is connected (D4). None: not connected, no result within
/// `ANSWER_WAIT`, or the plugin's error; the caller then runs it through the CLI.
fn through_plugin(kind: commands::Kind, terminal: &str) -> Option<Vec<String>> {
    if !crate::lock(&STATE).connected(crate::now_ms()) {
        return None;
    }
    COMMANDS.call(kind, terminal, commands::ANSWER_WAIT)?.ok()
}

/// Shows terminal `handle`'s workspace and focuses it through the plugin; false: use the CLI.
pub fn focus(handle: &str) -> bool {
    through_plugin(commands::Kind::Focus, handle).is_some()
}

/// Terminal `handle`'s screen as the plugin reads it (`terminal.read`, F18: the same text as the CLI's
/// `--screen`); None: use the CLI.
pub fn screen(handle: &str) -> Option<String> {
    through_plugin(commands::Kind::Read, handle).map(|l| l.join("\n"))
}

fn describe(b: &Bridge, now: i64, port: u16, plugin_dir: Option<&str>) -> (status::State, String) {
    let v = |s: &Option<String>| s.clone().unwrap_or_else(|| "?".into());
    match b.hello_info() {
        Some(h) if b.connected(now) => {
            let (agents, worktrees) = b.counts();
            (status::State::Ok, format!("connected: plugin {}, Orca {}; {agents} agents, {worktrees} worktrees", v(&h.plugin), v(&h.orca)))
        }
        Some(h) if h.protocol != protocol::PROTOCOL => (status::State::Warn, format!("the Orca plugin speaks protocol {}, this app speaks {}: update the older one", h.protocol, protocol::PROTOCOL)),
        // Administratum never installs or approves the plugin (D10): it shows the command, the user runs it.
        _ => match plugin_dir {
            Some(dir) => (status::State::Ok, format!("listening on 127.0.0.1:{port}; the Orca plugin is not connected. To install it: orca plugin install \"{dir}\"")),
            None => (status::State::Ok, format!("listening on 127.0.0.1:{port}; the Orca plugin is not connected")),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use protocol::Hello;
    use serde_json::json;

    fn session(id: &str, orca: Option<&str>) -> registry::Session {
        registry::Session { id: id.into(), status: "idle".into(), orca: orca.map(Into::into), ..Default::default() }
    }

    fn agent(session: Option<&str>, terminal: Option<&str>, state: protocol::AgentState, outcome: Option<&str>) -> protocol::Event {
        protocol::Event::Agent(protocol::Agent {
            session_id: session.map(Into::into),
            terminal_id: terminal.map(Into::into),
            workspace_list_id: None,
            title: None,
            state,
            outcome: outcome.map(Into::into),
            state_started_at: 1,
            received_at: 1,
        })
    }

    const T1: &str = "term_00000000-0000-4000-8000-000000000001";
    const T2: &str = "term_00000000-0000-4000-8000-000000000002";

    #[test]
    fn the_plugin_adds_outcome_and_terminal_never_status() {
        use protocol::AgentState::*;
        let mut b = Bridge::default();
        b.apply(agent(Some("chat"), None, Done, Some("success")), 0);
        b.apply(agent(Some("term"), Some(T1), Waiting, None), 0);
        b.apply(agent(None, Some(T2), Done, Some("failure")), 0);
        let mut roster = vec![session("chat", None), session("term", None), session("agy", Some(T2)), session("own", Some(T1)), session("none", None)];
        merge_from(&b, &mut roster);
        assert_eq!(roster[0].orca_outcome.as_deref(), Some("success"), "joined by session id");
        assert_eq!(roster[1].orca.as_deref(), Some(T1), "terminal filled when the process gave none");
        assert_eq!(roster[1].orca_outcome, None, "no outcome unless done");
        assert_eq!(roster[2].orca_outcome.as_deref(), Some("failure"), "joined by terminal handle");
        assert_eq!(roster[4], session("none", None), "unknown to the plugin: untouched");
        assert!(roster.iter().all(|s| s.status == "idle"), "the plugin's waiting never reaches the status (D17)");
        // A handle the process gave is never replaced.
        let mut b2 = Bridge::default();
        b2.apply(agent(Some("own"), Some(T2), Working, None), 0);
        let mut r2 = vec![session("own", Some(T1))];
        merge_from(&b2, &mut r2);
        assert_eq!(r2[0].orca.as_deref(), Some(T1));
        // An outcome without `done` is not shown, and a malformed handle never fills the terminal.
        let mut b4 = Bridge::default();
        b4.apply(agent(Some("x"), Some("term_; rm -rf /"), Working, Some("success")), 0);
        let mut r4 = vec![session("x", None)];
        merge_from(&b4, &mut r4);
        assert_eq!((r4[0].orca_outcome.as_deref(), r4[0].orca.as_deref()), (None, None));
        // The outcome goes once the agent works again.
        b.apply(agent(Some("chat"), None, Working, None), 0);
        let mut r3 = vec![session("chat", None)];
        r3[0].orca_outcome = Some("success".into());
        merge_from(&b, &mut r3);
        assert_eq!(r3[0].orca_outcome, None);
    }

    /// Q22 a: the bundle ships the plugin folder. Every file a shipped source imports (`./x`) is shipped too, and so
    /// is the manifest's `main`, so the installed folder loads.
    #[test]
    fn the_bundle_ships_a_whole_plugin() {
        let root = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        let conf: Value = serde_json::from_str(&std::fs::read_to_string(root.join("tauri.conf.json")).unwrap()).unwrap();
        let shipped: std::collections::HashMap<String, String> =
            conf["bundle"]["resources"].as_object().unwrap().iter().filter_map(|(src, dst)| Some((dst.as_str()?.strip_prefix("orca-plugin/")?.to_string(), src.clone()))).collect();
        for (dst, src) in &shipped {
            assert_eq!(src, &format!("../orca-plugin/{dst}"), "shipped at its own path");
        }
        let manifest: Value = serde_json::from_str(&std::fs::read_to_string(root.join("../orca-plugin/orca-plugin.json")).unwrap()).unwrap();
        assert!(shipped.contains_key("orca-plugin.json"));
        let main = manifest["main"].as_str().unwrap();
        assert!(shipped.contains_key(main), "the worker entry {main}");
        let mut checked = 0;
        for file in shipped.keys().filter(|f| f.ends_with(".ts") || f.ends_with(".mjs")) {
            let text = std::fs::read_to_string(root.join("../orca-plugin").join(file)).unwrap();
            let dir = std::path::Path::new(file).parent().unwrap();
            for import in text.lines().filter_map(|l| l.split(" from './").nth(1)).map(|r| r.trim_end_matches([';', '\'', ' '])) {
                let target = dir.join(import).to_string_lossy().replace('\\', "/");
                assert!(shipped.contains_key(&target), "{file} imports {target}, which the bundle does not ship");
                checked += 1;
            }
        }
        assert!(checked >= 2, "the imports were found ({checked})");
        assert!(!shipped.keys().any(|f| f.contains("test") || f.starts_with("fixtures")), "no tests or fixtures in the bundle");
    }

    #[test]
    fn conf_creates_the_secret_once_and_keeps_it() {
        let mut v = json!({});
        let (port, secret) = conf(&mut v);
        assert_eq!(port, server::DEFAULT_PORT);
        assert!(remote::valid_token(&secret));
        let mut again = v.clone();
        assert_eq!(conf(&mut again), (port, secret.clone()), "kept on the next start");
        let mut bad = json!({"bridge.secret": "short", "bridge.port": 80});
        let (p, s) = conf(&mut bad);
        assert_eq!(p, server::DEFAULT_PORT, "a privileged port falls back");
        assert!(remote::valid_token(&s) && s != "short", "a malformed secret is replaced");
        assert_eq!(conf(&mut json!({"bridge.secret": secret, "bridge.port": 9000})).0, 9000);
    }

    #[test]
    fn the_status_says_what_the_user_can_act_on_and_never_the_secret() {
        let mut b = Bridge::default();
        assert_eq!(describe(&b, 0, 7771, None), (status::State::Ok, "listening on 127.0.0.1:7771; the Orca plugin is not connected".into()));
        assert_eq!(
            describe(&b, 0, 7771, Some(r"C:\Program Files\Administratum\orca-plugin")).1,
            r#"listening on 127.0.0.1:7771; the Orca plugin is not connected. To install it: orca plugin install "C:\Program Files\Administratum\orca-plugin""#,
            "the install command, when the bundle holds the plugin"
        );
        b.hello(Hello { protocol: protocol::PROTOCOL + 1, plugin: Some("9.0.0".into()), orca: None });
        assert_eq!(describe(&b, 0, 7771, None).0, status::State::Warn);
        b.hello(Hello { protocol: protocol::PROTOCOL, plugin: Some("0.1.0".into()), orca: Some("1.4.291".into()) });
        b.poll_started();
        assert_eq!(describe(&b, 0, 7771, Some("x")), (status::State::Ok, "connected: plugin 0.1.0, Orca 1.4.291; 0 agents, 0 worktrees".into()), "connected: no install command");
        let created = protocol::Event::WorkspaceCreated { workspace_list_id: "w1".into(), path: "/p".into(), branch: None };
        b.apply(created, 0);
        assert!(describe(&b, 0, 7771, None).1.ends_with("; 0 agents, 1 worktrees"), "what the plugin sent is counted");
    }
}
