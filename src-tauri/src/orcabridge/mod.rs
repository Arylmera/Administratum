//! The Orca plugin bridge (spec: docs/superpowers/specs/2026-12-05-orca-plugin-bridge-design.md). The plugin in
//! `orca-plugin/` finds this listener through `bridge.port` and `bridge.secret` in settings.json (backend keys: the
//! UI and the LAN view never see them) and pushes Orca's agent and workspace events to it. `tick`, once a second from
//! the poll loop, drops stale states and keeps the `orca plugin` status entry current.

pub mod commands;
pub mod install;
pub mod look;
pub mod protocol;
pub mod server;
pub mod state;
pub mod summary;

use crate::{registry, remote, settings, status};
use serde_json::Value;
use state::Bridge;
use std::{
    path::Path,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, LazyLock, Mutex,
    },
};

pub const STATUS: &str = "orca plugin";

static STATE: LazyLock<Arc<Mutex<Bridge>>> = LazyLock::new(Default::default);
static SERVER: Mutex<Option<server::Server>> = Mutex::new(None);
static COMMANDS: LazyLock<Arc<commands::Commands>> = LazyLock::new(Default::default);
/// The panel's acts (spec 2026-12-06-orca-panel-actions-design.md): the switch (`adm.orcaActions`, D27) and the app's
/// dispatcher (D28), set at setup.
static ACTIONS: AtomicBool = AtomicBool::new(false);
pub type Actor = Arc<dyn Fn(protocol::Act) -> Result<(), server::ActError> + Send + Sync>;
static ACTOR: Mutex<Option<Actor>> = Mutex::new(None);

/// The switch from the settings: `adm.orcaActions` is `"1"`; anything else is off (D27).
pub fn actions_from(v: &Value) -> bool {
    v["adm.orcaActions"].as_str() == Some("1")
}

/// At setup and after each settings save.
pub fn set_actions(on: bool) {
    ACTIONS.store(on, Ordering::Relaxed);
}

/// At setup: what runs an act (main.rs, with the AppHandle).
pub fn set_actor(actor: Actor) {
    *crate::lock(&ACTOR) = Some(actor);
}

/// The acts the app takes now, as the summary lists them (D27): all of them while the switch is on, none while off.
fn actions_now(on: bool) -> Vec<String> {
    if on {
        protocol::ACTS.iter().map(|a| a.to_string()).collect()
    } else {
        Vec::new()
    }
}

/// The listener's dispatcher (server::Config::act): the switch first, then the actor.
fn run_act(act: protocol::Act) -> Result<(), server::ActError> {
    let actor = crate::lock(&ACTOR).clone();
    dispatch(ACTIONS.load(Ordering::Relaxed), actor.as_deref(), act)
}

fn dispatch(on: bool, actor: Option<&(dyn Fn(protocol::Act) -> Result<(), server::ActError> + Send + Sync)>, act: protocol::Act) -> Result<(), server::ActError> {
    if !on {
        return Err(server::ActError::Off);
    }
    actor.ok_or_else(|| server::ActError::Failed("Administratum is starting".into()))?(act)
}

/// The plugin shipped in the bundle (Q22 a): what Settings installs, and the version an older plugin is offered.
static BUNDLE: Mutex<Option<Bundle>> = Mutex::new(None);

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Bundle {
    pub dir: String,
    pub version: String,
}

/// Records the bundled plugin when its folder holds a readable manifest (at setup).
pub fn set_plugin_dir(dir: &Path) {
    let manifest = std::fs::read_to_string(dir.join("orca-plugin.json")).ok().and_then(|t| serde_json::from_str::<Value>(&t).ok());
    if let Some(version) = manifest.as_ref().and_then(|m| m["version"].as_str()) {
        let dir = dir.to_string_lossy().trim_start_matches(r"\\?\").to_string();
        *crate::lock(&BUNDLE) = Some(Bundle { dir, version: version.to_string() });
    }
}

/// The bundled plugin's folder: the only one Settings installs from.
pub(crate) fn plugin_dir() -> Option<String> {
    crate::lock(&BUNDLE).as_ref().map(|b| b.dir.clone())
}

/// A plain `x.y.z` version as numbers (`0.10.0` is newer than `0.9.0`); None for anything else.
fn version(v: &str) -> Option<(u64, u64, u64)> {
    let mut p = v.trim().split('.').map(|n| n.parse::<u64>().ok());
    let r = (p.next()??, p.next()??, p.next()??);
    p.next().is_none().then_some(r)
}

/// What Settings offers: an install while no plugin is connected, an update while the connected one is older than
/// the bundled one; else the connected version (`Current`), or nothing when this build ships no plugin.
#[derive(serde::Serialize, Debug, Clone, PartialEq, Eq)]
#[serde(tag = "offer", rename_all = "camelCase")]
pub enum Offer {
    None,
    Current { version: String },
    Install { version: String },
    Update { from: String, to: String },
}

fn offer(bundle: Option<&Bundle>, connected: Option<&str>) -> Offer {
    let Some(b) = bundle else { return Offer::None };
    match connected {
        None => Offer::Install { version: b.version.clone() },
        Some(c) => match (version(c), version(&b.version)) {
            (Some(old), Some(new)) if old < new => Offer::Update { from: c.to_string(), to: b.version.clone() },
            _ => Offer::Current { version: c.to_string() },
        },
    }
}

/// The version of the plugin connected now, if any (`connected` already wants this app's protocol).
fn connected_version(b: &Bridge, now: i64) -> Option<String> {
    b.hello_info().filter(|_| b.connected(now)).map(|h| h.plugin.clone().unwrap_or_default())
}

/// Settings > Status: whether to show Install or Update for the Orca plugin.
#[tauri::command]
pub fn orca_plugin_offer() -> Offer {
    let connected = connected_version(&crate::lock(&STATE), crate::now_ms());
    offer(crate::lock(&BUNDLE).as_ref(), connected.as_deref())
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
    let config = server::Config { port, secret, long_poll: server::LONG_POLL, clock: crate::now_ms, act: run_act };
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
        describe(&b, now, port, crate::lock(&BUNDLE).as_ref())
    };
    status::report_change(STATUS, state, message);
}

/// Builds the Orca panel's summary from this tick's roster (D21): a session is Orca's when it has a terminal handle, a chat id, or
/// the plugin reported an agent under its id (F37, F41).
pub use look::set_theme;

pub fn publish(roster: &[registry::Session], vigil: &crate::vigil::VigilState, quiet: bool, lamps: &[crate::ci::Lamp], app: &str, now: i64) {
    let look = look::current();
    let mut b = crate::lock(&STATE);
    let mut sum = summary_from(&b, roster, crate::notices::questions_on(), vigil, quiet, look, app, now);
    sum.actions = actions_now(ACTIONS.load(Ordering::Relaxed));
    sum.silenced_until = crate::quiet::silenced_until(now);
    sum.ci = summary::lamps(lamps);
    if let Ok(json) = serde_json::to_string(&sum) {
        b.set_summary(json);
    }
}

#[allow(clippy::too_many_arguments)]
fn summary_from(b: &Bridge, roster: &[registry::Session], questions: bool, vigil: &crate::vigil::VigilState, quiet: bool, look: look::Look, app: &str, now: i64) -> summary::Summary {
    let in_orca = |s: &registry::Session| s.orca.is_some() || s.orca_chat.is_some() || b.agent(Some(&s.id), None).is_some();
    summary::Summary { petitions: summary::petitions(roster, questions), ..summary::build(roster, &in_orca, vigil, quiet, look, app, now) }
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

fn describe(b: &Bridge, now: i64, port: u16, bundle: Option<&Bundle>) -> (status::State, String) {
    let v = |s: &Option<String>| s.clone().unwrap_or_else(|| "?".into());
    match b.hello_info() {
        Some(h) if b.connected(now) => {
            let (agents, worktrees) = b.counts();
            let line = format!("connected: plugin {}, Orca {}; {agents} agents, {worktrees} worktrees", v(&h.plugin), v(&h.orca));
            match offer(bundle, Some(h.plugin.as_deref().unwrap_or_default())) {
                Offer::Update { to, .. } => (status::State::Warn, format!("{line}. Plugin {to} ships with this app: update it in Settings > System")),
                _ => (status::State::Ok, line),
            }
        }
        Some(h) if h.protocol != protocol::PROTOCOL => (status::State::Warn, format!("the Orca plugin speaks protocol {}, this app speaks {}: update the older one", h.protocol, protocol::PROTOCOL)),
        // D10 (revised): Settings installs it on the user's click; the command stays for a manual install.
        _ => match bundle {
            Some(b) => (status::State::Ok, format!("listening on 127.0.0.1:{port}; the Orca plugin is not connected. Install it in Settings > System, or run: orca plugin install \"{}\"", b.dir)),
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
        let panels = manifest["contributes"]["panels"].as_array().unwrap();
        assert!(!panels.is_empty(), "the panel is contributed");
        for panel in panels {
            let entry = panel["entry"].as_str().unwrap();
            assert!(shipped.contains_key(entry), "the panel entry {entry}");
        }
        // Every relative reference in a shipped page, script or stylesheet resolves to a shipped file: imports
        // (`from './x'`, `from '../x'`), `src="…"` and `href="…"`, CSS `url(…)`. Absolute and data: URLs never load
        // in Orca's frame, so they are not followed.
        let refs = |text: &str| -> Vec<String> {
            let mut out = Vec::new();
            for (open, close) in [(" from '", '\''), ("src=\"", '"'), ("href=\"", '"'), ("url(", ')')] {
                out.extend(text.split(open).skip(1).filter_map(|r| r.split(close).next()).map(|r| r.trim_matches(['\'', '"']).to_string()));
            }
            out.into_iter().filter(|r| r.starts_with("./") || r.starts_with("../") || (!r.contains(':') && !r.starts_with('/') && r.contains('.'))).collect()
        };
        let mut checked = 0;
        for file in shipped.keys().filter(|f| [".ts", ".tsx", ".mjs", ".html", ".css"].iter().any(|e| f.ends_with(e))) {
            let text = std::fs::read_to_string(root.join("../orca-plugin").join(file)).unwrap();
            let dir = std::path::Path::new(file).parent().unwrap();
            for r in refs(&text) {
                let mut parts: Vec<&str> = dir.to_str().unwrap().split(['/', '\\']).filter(|p| !p.is_empty()).collect();
                for p in r.split('/') {
                    match p {
                        "." => {}
                        ".." => assert!(parts.pop().is_some(), "{file}: {r} leaves the plugin"),
                        p => parts.push(p),
                    }
                }
                let target = parts.join("/");
                assert!(shipped.contains_key(&target), "{file} refers to {target}, which the bundle does not ship");
                checked += 1;
            }
        }
        assert!(checked >= 8, "the references were found ({checked})");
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
        let bundle = Bundle { dir: r"C:\Program Files\Administratum\orca-plugin".into(), version: "0.1.0".into() };
        assert_eq!(
            describe(&b, 0, 7771, Some(&bundle)).1,
            r#"listening on 127.0.0.1:7771; the Orca plugin is not connected. Install it in Settings > System, or run: orca plugin install "C:\Program Files\Administratum\orca-plugin""#,
            "the install command, when the bundle holds the plugin"
        );
        b.hello(Hello { protocol: protocol::PROTOCOL + 1, plugin: Some("9.0.0".into()), orca: None });
        assert_eq!(describe(&b, 0, 7771, None).0, status::State::Warn);
        b.hello(Hello { protocol: protocol::PROTOCOL, plugin: Some("0.1.0".into()), orca: Some("1.4.291".into()) });
        b.poll_started();
        assert_eq!(describe(&b, 0, 7771, Some(&bundle)), (status::State::Ok, "connected: plugin 0.1.0, Orca 1.4.291; 0 agents, 0 worktrees".into()), "connected: no install command");
        let newer = Bundle { version: "0.2.0".into(), ..bundle };
        assert_eq!(
            describe(&b, 0, 7771, Some(&newer)),
            (status::State::Warn, "connected: plugin 0.1.0, Orca 1.4.291; 0 agents, 0 worktrees. Plugin 0.2.0 ships with this app: update it in Settings > System".into()),
            "an older plugin is told to update"
        );
        let created = protocol::Event::WorkspaceCreated { workspace_list_id: "w1".into(), path: "/p".into(), branch: None };
        b.apply(created, 0);
        assert!(describe(&b, 0, 7771, None).1.ends_with("; 0 agents, 1 worktrees"), "what the plugin sent is counted");
    }

    /// F37, F41: an Orca chat session has no terminal handle; the plugin's agent under its id says it is Orca's.
    #[test]
    fn a_session_the_plugin_reported_is_not_outside_orca() {
        let mut b = Bridge::default();
        b.apply(agent(Some("chat"), None, protocol::AgentState::Working, None), 1);
        let roster = [session("chat", None), session("elsewhere", None), session("term", Some("term_00000000-0000-4000-8000-000000000001"))];
        let sum = summary_from(&b, &roster, true, &Default::default(), false, Default::default(), "0.20.0", 1);
        assert_eq!(sum.outside.iter().map(|o| o.name.as_str()).collect::<Vec<_>>(), [roster[1].name.as_str()]);
        let known = [registry::Session { orca_chat: Some("db689032".into()), ..session("by-env", None) }];
        let sum = summary_from(&Bridge::default(), &known, true, &Default::default(), false, Default::default(), "0.20.0", 1);
        assert!(sum.outside.is_empty(), "its own chat id says so without the plugin");
    }

    #[test]
    fn the_summary_carries_the_petitions_and_the_questions_while_they_are_on() {
        let ask = registry::Session { question: Some("Which one?".into()), ..session("asks", None) };
        let roster = [registry::Session { status: "waiting".into(), ..session("waits", None) }, ask];
        let count = |questions| summary_from(&Bridge::default(), &roster, questions, &Default::default(), false, Default::default(), "0.20.0", 1).petitions.len();
        assert_eq!((count(true), count(false)), (2, 1));
    }

    #[test]
    fn an_act_runs_only_while_the_switch_is_on() {
        use server::ActError;
        let ran = std::sync::atomic::AtomicUsize::new(0);
        let actor = |_: protocol::Act| -> Result<(), ActError> {
            ran.fetch_add(1, Ordering::Relaxed);
            Ok(())
        };
        let act = || protocol::Act::Vigil { arm: true };
        assert_eq!(dispatch(false, Some(&actor), act()), Err(ActError::Off));
        assert_eq!(ran.load(Ordering::Relaxed), 0, "off: the actor never runs");
        assert_eq!(dispatch(true, Some(&actor), act()), Ok(()));
        assert_eq!(ran.load(Ordering::Relaxed), 1);
        assert!(matches!(dispatch(true, None, act()), Err(ActError::Failed(_))), "no actor yet");
        assert!(actions_from(&serde_json::json!({"adm.orcaActions": "1"})));
        for off in [serde_json::json!({}), serde_json::json!({"adm.orcaActions": "0"}), serde_json::json!({"adm.orcaActions": true})] {
            assert!(!actions_from(&off), "{off}");
        }
        assert_eq!(actions_now(true), protocol::ACTS.to_vec());
        assert!(actions_now(false).is_empty());
    }

    #[test]
    fn versions_compare_as_numbers() {
        assert_eq!(version("0.10.0"), Some((0, 10, 0)));
        assert!(version("0.10.0") > version("0.9.0"));
        for v in ["", "1.2", "1.2.3.4", "1.2.x", "v1.2.3", "1.2.3-rc1"] {
            assert_eq!(version(v), None, "{v}");
        }
    }

    #[test]
    fn settings_offers_an_install_or_an_update() {
        let b = |v: &str| Bundle { dir: "D:/p".into(), version: v.into() };
        assert_eq!(offer(None, None), Offer::None, "no bundled plugin: nothing to offer");
        assert_eq!(offer(Some(&b("0.2.0")), None), Offer::Install { version: "0.2.0".into() }, "not connected: install (or repair)");
        assert_eq!(offer(Some(&b("0.10.0")), Some("0.9.0")), Offer::Update { from: "0.9.0".into(), to: "0.10.0".into() });
        assert_eq!(offer(Some(&b("0.2.0")), Some("0.2.0")), Offer::Current { version: "0.2.0".into() }, "up to date");
        assert_eq!(offer(Some(&b("0.2.0")), Some("0.3.0")), Offer::Current { version: "0.3.0".into() }, "never a downgrade");
        assert_eq!(offer(Some(&b("0.2.0")), Some("")), Offer::Current { version: String::new() }, "an unreadable version is not offered an update");
    }

    #[test]
    fn the_connected_version_needs_the_same_protocol() {
        let mut b = Bridge::default();
        assert_eq!(connected_version(&b, 0), None);
        b.hello(Hello { protocol: protocol::PROTOCOL, plugin: Some("0.1.0".into()), orca: None });
        b.poll_started();
        assert_eq!(connected_version(&b, 0).as_deref(), Some("0.1.0"));
        b.hello(Hello { protocol: protocol::PROTOCOL + 1, plugin: Some("0.1.0".into()), orca: None });
        assert_eq!(connected_version(&b, 0), None, "another protocol is not this app's plugin");
    }

    #[test]
    fn the_bundle_reads_its_version_from_the_manifest() {
        let dir = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../orca-plugin");
        set_plugin_dir(&dir);
        let b = crate::lock(&BUNDLE).clone().expect("the repo's plugin folder is a bundle");
        let manifest: Value = serde_json::from_str(&std::fs::read_to_string(dir.join("orca-plugin.json")).unwrap()).unwrap();
        assert_eq!(Some(b.version.as_str()), manifest["version"].as_str());
        set_plugin_dir(&dir.join("src"));
        assert_eq!(crate::lock(&BUNDLE).as_ref().map(|x| x.version.clone()), Some(b.version), "a folder without a manifest changes nothing");
    }

    /// The version the plugin says in `hello` is the manifest's: else an update would never clear.
    #[test]
    fn the_plugin_says_its_manifests_version() {
        let root = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../orca-plugin");
        let manifest: Value = serde_json::from_str(&std::fs::read_to_string(root.join("orca-plugin.json")).unwrap()).unwrap();
        let bridge = std::fs::read_to_string(root.join("src/bridge.mjs")).unwrap();
        let said = bridge.lines().find_map(|l| l.trim().strip_prefix("export const PLUGIN_VERSION = '")?.strip_suffix("';")).expect("PLUGIN_VERSION in bridge.mjs");
        assert_eq!(Some(said), manifest["version"].as_str());
    }
}
