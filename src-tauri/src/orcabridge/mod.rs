//! The Orca plugin bridge (spec: docs/superpowers/specs/2026-12-05-orca-plugin-bridge-design.md). The plugin in
//! `orca-plugin/` finds this listener through `bridge.port` and `bridge.secret` in settings.json (backend keys: the
//! UI and the LAN view never see them) and pushes Orca's agent and workspace events to it. `tick`, once a second from
//! the poll loop, drops stale states and keeps the `orca plugin` status entry current.

pub mod protocol;
pub mod server;
pub mod state;

use crate::{remote, settings, status};
use serde_json::Value;
use state::Bridge;
use std::{
    path::Path,
    sync::{Arc, LazyLock, Mutex},
};

pub const STATUS: &str = "orca plugin";

static STATE: LazyLock<Arc<Mutex<Bridge>>> = LazyLock::new(Default::default);
static SERVER: Mutex<Option<server::Server>> = Mutex::new(None);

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
    match server::Server::start(config, STATE.clone()) {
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
        describe(&b, now, port)
    };
    status::report_change(STATUS, state, message);
}

fn describe(b: &Bridge, now: i64, port: u16) -> (status::State, String) {
    let v = |s: &Option<String>| s.clone().unwrap_or_else(|| "?".into());
    match b.hello_info() {
        Some(h) if b.connected(now) => {
            let (agents, worktrees) = b.counts();
            (status::State::Ok, format!("connected: plugin {}, Orca {}; {agents} agents, {worktrees} worktrees", v(&h.plugin), v(&h.orca)))
        }
        Some(h) if h.protocol != protocol::PROTOCOL => (status::State::Warn, format!("the Orca plugin speaks protocol {}, this app speaks {}: update the older one", h.protocol, protocol::PROTOCOL)),
        _ => (status::State::Ok, format!("listening on 127.0.0.1:{port}; the Orca plugin is not connected")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use protocol::Hello;
    use serde_json::json;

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
        assert_eq!(describe(&b, 0, 7771), (status::State::Ok, "listening on 127.0.0.1:7771; the Orca plugin is not connected".into()));
        b.hello(Hello { protocol: protocol::PROTOCOL + 1, plugin: Some("9.0.0".into()), orca: None });
        assert_eq!(describe(&b, 0, 7771).0, status::State::Warn);
        b.hello(Hello { protocol: protocol::PROTOCOL, plugin: Some("0.1.0".into()), orca: Some("1.4.291".into()) });
        b.poll_started();
        assert_eq!(describe(&b, 0, 7771), (status::State::Ok, "connected: plugin 0.1.0, Orca 1.4.291; 0 agents, 0 worktrees".into()));
        let created = protocol::Event::WorkspaceCreated { workspace_list_id: "w1".into(), path: "/p".into(), branch: None };
        b.apply(created, 0);
        assert!(describe(&b, 0, 7771).1.ends_with("; 0 agents, 1 worktrees"), "what the plugin sent is counted");
    }
}
