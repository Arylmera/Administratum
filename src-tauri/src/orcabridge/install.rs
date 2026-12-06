//! Installing and updating the bundled Orca plugin from Settings > Status (D10 as revised: Administratum runs
//! `orca plugin install`, and passes `--approve` only on the user's click, once per version).
//!
//! Two steps, as Orca has them (F36): `preview` runs `orca plugin install <bundled folder> --json`. A plugin that runs
//! code exits 3 with `approval_required`, writes nothing, and lists what it would be granted with a fingerprint bound
//! to that plugin, version, files and access; the same files already installed answer `ok` with `approval: kept`.
//! `approve` runs the same command with `--approve <fingerprint>`.
//! Guards: the folder is always the bundled one (never one the UI names); `approve` takes only the fingerprint the
//! last preview showed, once; only the main window may call either; one run at a time. The remote view has no route
//! to them (remote/mod.rs lists its calls).

use serde::Serialize;
use serde_json::Value;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Mutex,
};
use std::time::Duration;

/// An install copies the plugin into Orca's own folder (F36): more than the 3 s of a terminal command.
const LIMIT: Duration = Duration::from_secs(60);

/// The fingerprint the last preview showed the user: the one `approve` may pass, once.
static OFFERED: Mutex<Option<String>> = Mutex::new(None);
static BUSY: AtomicBool = AtomicBool::new(false);

#[derive(Serialize, Debug, Clone, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Grant {
    pub kind: String,
    pub description: String,
}

#[derive(Serialize, Debug, Clone, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Contribution {
    pub kind: String,
    pub name: String,
}

/// What Orca asks the user to approve, in Orca's own words.
#[derive(Serialize, Debug, Clone, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Approval {
    /// `approval_stale`: the plugin changed since the last preview; this is the new request.
    pub stale: bool,
    pub name: String,
    pub version: String,
    /// The installed version this replaces; None for a first install.
    pub from_version: Option<String>,
    pub publisher: String,
    pub execution: String,
    pub capabilities: Vec<Grant>,
    pub contributions: Vec<Contribution>,
    /// Access this version adds over the installed one (`update.growth.capabilities`).
    pub new_capabilities: Vec<String>,
    pub why: String,
    pub fingerprint: String,
}

#[derive(Serialize, Debug, Clone, PartialEq, Eq)]
#[serde(tag = "step", rename_all = "camelCase")]
pub enum Step {
    /// Installed: `approval` is Orca's word (`kept`: these files were installed and approved already).
    Installed {
        version: String,
        previous: Option<String>,
        approval: String,
    },
    Approve(Approval),
    Failed {
        code: String,
        message: String,
    },
}

const MAX_TEXT: usize = 1000;

fn text(v: &Value) -> String {
    crate::registry::clip_to(v.as_str().unwrap_or_default(), MAX_TEXT)
}

fn opt(v: &Value) -> Option<String> {
    v.as_str().map(|s| crate::registry::clip_to(s, MAX_TEXT))
}

/// A fingerprint as Orca prints it.
pub fn valid_fingerprint(f: &str) -> bool {
    f.strip_prefix("ap1-").is_some_and(|h| h.len() == 32 && h.bytes().all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase()))
}

/// Orca's `--json` answer, whatever its exit code.
pub fn parse(stdout: &str) -> Step {
    let Ok(j) = serde_json::from_str::<Value>(stdout.trim()) else {
        return Step::Failed { code: "unreadable".into(), message: "orca did not answer in JSON".into() };
    };
    if j["ok"] == Value::Bool(true) {
        let r = &j["result"];
        return Step::Installed { version: text(&r["version"]), previous: opt(&r["previousVersion"]), approval: text(&r["approval"]) };
    }
    let (e, d) = (&j["error"], &j["error"]["data"]);
    let code = text(&e["code"]);
    let fingerprint = text(&d["approvalFingerprint"]);
    if !matches!(code.as_str(), "approval_required" | "approval_stale") || !valid_fingerprint(&fingerprint) {
        let code = if code.is_empty() { "failed".into() } else { code };
        return Step::Failed { code, message: text(&e["message"]) };
    }
    let g = &d["grants"];
    let list = |v: &Value| v.as_array().cloned().unwrap_or_default();
    Step::Approve(Approval {
        stale: code == "approval_stale",
        name: text(&d["name"]),
        version: text(&d["version"]),
        from_version: opt(&d["update"]["fromVersion"]),
        publisher: text(&d["source"]["publisher"]),
        execution: text(&g["executionDescription"]),
        capabilities: list(&g["capabilities"]).iter().map(|c| Grant { kind: text(&c["kind"]), description: text(&c["description"]) }).collect(),
        contributions: list(&g["contributions"]).iter().map(|c| Contribution { kind: text(&c["kind"]), name: text(&c["name"]) }).collect(),
        new_capabilities: list(&d["update"]["growth"]["capabilities"]).iter().map(|c| c.as_str().map_or_else(|| text(&c["kind"]), String::from)).collect(),
        why: text(&d["why"]),
        fingerprint,
    })
}

/// The preview's arguments: never `--approve`.
fn preview_args(dir: &str) -> Vec<String> {
    ["plugin", "install", dir, "--json"].map(String::from).to_vec()
}

/// The approval's arguments, when `fingerprint` is the one offered (taken: it serves once); else why not.
fn approve_args(dir: &str, offered: &mut Option<String>, fingerprint: &str) -> Result<Vec<String>, String> {
    if !valid_fingerprint(fingerprint) {
        return Err("not a fingerprint".into());
    }
    if offered.as_deref() != Some(fingerprint) {
        return Err("this approval was not shown: install again to see what it grants".into());
    }
    *offered = None;
    Ok(["plugin", "install", dir, "--json", "--approve", fingerprint].map(String::from).to_vec())
}

/// Keeps the fingerprint a step shows (the next approval may pass it), or forgets any.
fn remember(offered: &mut Option<String>, step: &Step) {
    *offered = match step {
        Step::Approve(a) => Some(a.fingerprint.clone()),
        _ => None,
    };
}

fn run(args: Vec<String>) -> Step {
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    let step = match crate::orca::orca_output(&args, LIMIT) {
        Ok(out) => parse(&String::from_utf8_lossy(&out.stdout)),
        Err(e) => Step::Failed { code: "orca".into(), message: e },
    };
    remember(&mut crate::lock(&OFFERED), &step);
    step
}

/// One run at a time: a second click while Orca works is refused.
fn exclusive(f: impl FnOnce() -> Result<Step, String>) -> Result<Step, String> {
    if BUSY.swap(true, Ordering::SeqCst) {
        return Err("an install is already running".into());
    }
    let r = f();
    BUSY.store(false, Ordering::SeqCst);
    r
}

fn bundled() -> Result<String, String> {
    super::plugin_dir().ok_or_else(|| "this build ships no Orca plugin".into())
}

fn main_window(label: &str) -> Result<(), String> {
    (label == "main").then_some(()).ok_or_else(|| "only the main window installs the Orca plugin".into())
}

/// Step 1: what installing the bundled plugin would grant (or that it is installed already).
#[tauri::command]
pub async fn orca_plugin_preview(window: tauri::Window) -> Result<Step, String> {
    main_window(window.label())?;
    let dir = bundled()?;
    tauri::async_runtime::spawn_blocking(move || exclusive(|| Ok(run(preview_args(&dir))))).await.map_err(|e| e.to_string())?
}

/// Step 2, on the user's click: install with the fingerprint the preview showed.
#[tauri::command]
pub async fn orca_plugin_approve(window: tauri::Window, fingerprint: String) -> Result<Step, String> {
    main_window(window.label())?;
    let dir = bundled()?;
    tauri::async_runtime::spawn_blocking(move || {
        exclusive(|| {
            let args = approve_args(&dir, &mut crate::lock(&OFFERED), &fingerprint)?;
            Ok(run(args))
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture(name: &str) -> String {
        std::fs::read_to_string(std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../orca-plugin/fixtures/install").join(name)).unwrap()
    }

    const FP: &str = "ap1-92b13a3a60ec3715c560746607dacb3e";

    #[test]
    fn an_update_to_approve_in_orcas_words() {
        let Step::Approve(a) = parse(&fixture("approval-update.json")) else { panic!("an approval") };
        assert_eq!((a.stale, a.version.as_str(), a.from_version.as_deref(), a.fingerprint.as_str()), (false, "0.1.1", Some("0.1.0"), FP));
        assert_eq!(a.capabilities.iter().map(|g| g.kind.as_str()).collect::<Vec<_>>(), ["agent:read", "workspace:read", "workspace:write", "terminal:read"]);
        assert!(a.capabilities[3].description.starts_with("Read the output of your terminals"), "Orca's own text");
        assert!(a.execution.contains("separate Node.js process"));
        assert_eq!(a.contributions.len(), 5);
        assert!(a.new_capabilities.is_empty(), "this update asks for no new access");
        assert_eq!((a.name.as_str(), a.publisher.as_str()), ("Administratum", "local"));
    }

    #[test]
    fn a_first_install_has_no_previous_version() {
        let mut j: Value = serde_json::from_str(&fixture("approval-update.json")).unwrap();
        j["error"]["data"].as_object_mut().unwrap().remove("update");
        let Step::Approve(a) = parse(&j.to_string()) else { panic!() };
        assert_eq!(a.from_version, None);
    }

    #[test]
    fn a_stale_fingerprint_is_a_new_request() {
        let Step::Approve(a) = parse(&fixture("approval-stale.json")) else { panic!() };
        assert!(a.stale);
        assert!(valid_fingerprint(&a.fingerprint));
    }

    #[test]
    fn installed_already_is_kept() {
        assert_eq!(parse(&fixture("installed-kept.json")), Step::Installed { version: "0.1.0".into(), previous: Some("0.1.0".into()), approval: "kept".into() });
    }

    #[test]
    fn anything_else_is_a_failure_with_orcas_code() {
        let other = r#"{"ok":false,"error":{"code":"plugin_not_found","message":"no plugin there"}}"#;
        assert_eq!(parse(other), Step::Failed { code: "plugin_not_found".into(), message: "no plugin there".into() });
        assert!(matches!(parse("Error: boom"), Step::Failed { .. }));
        // An approval code with a malformed fingerprint is not offered.
        let bad = fixture("approval-update.json").replace(FP, "ap1-NOT");
        assert!(matches!(parse(&bad), Step::Failed { .. }));
    }

    #[test]
    fn fingerprints() {
        assert!(valid_fingerprint(FP));
        for f in ["", "ap1-", "ap1-92B13A3A60EC3715C560746607DACB3E", "ap2-92b13a3a60ec3715c560746607dacb3e", "ap1-92b13a3a60ec3715c560746607dacb3e --x", "sha256-abc"] {
            assert!(!valid_fingerprint(f), "{f}");
        }
    }

    #[test]
    fn the_preview_never_approves() {
        let a = preview_args("D:/p");
        assert_eq!(a, ["plugin", "install", "D:/p", "--json"]);
        assert!(!a.iter().any(|x| x.starts_with("--approve")));
    }

    #[test]
    fn only_the_offered_fingerprint_approves_and_only_once() {
        let mut offered = None;
        assert!(approve_args("D:/p", &mut offered, FP).is_err(), "nothing was shown");
        remember(&mut offered, &parse(&fixture("approval-update.json")));
        let other = "ap1-00000000000000000000000000000000";
        assert!(approve_args("D:/p", &mut offered, other).is_err(), "not the one shown");
        assert!(approve_args("D:/p", &mut offered, "--approve").is_err());
        assert_eq!(approve_args("D:/p", &mut offered, FP).unwrap(), ["plugin", "install", "D:/p", "--json", "--approve", FP]);
        assert!(approve_args("D:/p", &mut offered, FP).is_err(), "taken: a second click needs a new preview");
    }

    #[test]
    fn a_step_without_a_request_forgets_the_offer() {
        let mut offered = Some(FP.to_string());
        remember(&mut offered, &parse(&fixture("installed-kept.json")));
        assert_eq!(offered, None);
    }

    #[test]
    fn one_run_at_a_time() {
        let r = exclusive(|| exclusive(|| Ok(Step::Failed { code: "x".into(), message: String::new() })));
        assert_eq!(r, Err("an install is already running".into()));
        assert!(exclusive(|| Ok(Step::Failed { code: "x".into(), message: String::new() })).is_ok(), "free again after");
    }

    #[test]
    fn only_the_main_window() {
        assert!(main_window("main").is_ok());
        for l in ["sprites", "strip", ""] {
            assert!(main_window(l).is_err(), "{l}");
        }
    }
}
