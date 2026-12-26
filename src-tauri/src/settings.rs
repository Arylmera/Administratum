//! UI settings file (`settings.json` in the app config dir): survives a reinstall that wipes the
//! WebView's localStorage. The UI owns the keys; this side only checks shape and size. Keys under
//! `remote.` (remote view: enabled, port, actions, token) and `bridge.` (the Orca plugin's listener: port, secret)
//! belong to the backend: the UI never sees them (`public`) and never overwrites them (`merge_ui`).

use crate::status;
use serde_json::{Map, Value};
use std::{fs, io::ErrorKind, path::Path, sync::Mutex};

pub const MAX_BYTES: usize = 16 * 1024;
const BACKEND: [&str; 2] = ["remote.", "bridge."];

fn backend_key(k: &str) -> bool {
    BACKEND.iter().any(|p| k.starts_with(p))
}

/// The settings as the UI (local or remote) may see them: without the backend's keys.
pub fn public(mut v: Value) -> Value {
    if let Some(o) = v.as_object_mut() {
        o.retain(|k, _| !backend_key(k));
    }
    v
}

/// What the UI saves (`new`, its backend keys ignored) plus the backend keys already in `old`.
pub fn merge_ui(old: &Value, new: &Value) -> Value {
    let mut out = public(new.clone());
    if let (Some(o), Some(old)) = (out.as_object_mut(), old.as_object()) {
        o.extend(old.iter().filter(|(k, _)| backend_key(k)).map(|(k, v)| (k.clone(), v.clone())));
    }
    out
}

/// Read-modify-write of the file, serialised so the UI's saves and the backend's never lose each other's keys. A file
/// that is there is never saved over unread: a damaged one is set aside first, one that cannot be read fails the save.
pub fn update(path: &Path, f: impl FnOnce(Value) -> Value) -> Result<(), String> {
    static LOCK: Mutex<()> = Mutex::new(());
    let _g = crate::lock(&LOCK);
    let old = match fs::read(path) {
        Ok(bytes) => match parse(&bytes) {
            Some(v) => v,
            None => {
                set_aside(path)?;
                Value::Object(Map::new())
            }
        },
        Err(e) if e.kind() == ErrorKind::NotFound => Value::Object(Map::new()),
        Err(e) => return Err(format!("settings.json cannot be read: {e}")),
    };
    save(path, &f(old))
}

/// Renames a damaged settings file to the first free `settings.unreadable-<n>.json` beside it (it may hold the remote
/// view's token and the bridge's secret), and says so in the status store.
fn set_aside(path: &Path) -> Result<(), String> {
    let kept = (1..).map(|n| path.with_file_name(format!("settings.unreadable-{n}.json"))).find(|p| !p.exists()).ok_or("no free name")?;
    fs::rename(path, &kept).map_err(|e| format!("settings.json is damaged and cannot be set aside: {e}"))?;
    let name = kept.file_name().unwrap_or_default().to_string_lossy();
    status::report(
        "settings",
        status::State::Warn,
        format!("settings.json was damaged: kept as {name}, a new file is in use. Set the remote view and the Orca plugin up again, or repair that file and put it back"),
    );
    Ok(())
}

/// An object of primitive values (string, number, bool, null), at most `MAX_BYTES` serialized.
pub fn validate(v: &Value) -> Result<String, String> {
    let obj = v.as_object().ok_or("settings must be an object")?;
    if obj.values().any(|x| x.is_object() || x.is_array()) {
        return Err("settings values must be primitives".into());
    }
    let text = serde_json::to_string_pretty(obj).map_err(|e| e.to_string())?;
    if text.len() > MAX_BYTES {
        return Err("settings too large".into());
    }
    Ok(text)
}

/// The saved object, or {} when missing, unreadable, corrupt or invalid.
pub fn load(path: &Path) -> Value {
    fs::read(path).ok().and_then(|b| parse(&b)).unwrap_or_else(|| Value::Object(Map::new()))
}

/// A settings file's object, None when it is damaged: not JSON, or not the shape `save` writes.
fn parse(bytes: &[u8]) -> Option<Value> {
    serde_json::from_slice::<Value>(bytes).ok().filter(|v| validate(v).is_ok())
}

/// Validate, then write atomically (temp file + rename), creating the directory if needed.
pub fn save(path: &Path, v: &Value) -> Result<(), String> {
    let text = validate(v)?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, text).map_err(|e| e.to_string())?;
    fs::rename(&tmp, path).map_err(|e| e.to_string())
}

#[cfg(windows)]
const FILE_MANAGER: &str = "explorer.exe";
#[cfg(target_os = "macos")]
const FILE_MANAGER: &str = "/usr/bin/open";
#[cfg(not(any(windows, target_os = "macos")))]
const FILE_MANAGER: &str = "xdg-open";

/// The program and arguments that open a department's folder (Settings: adm.openWith = explorer | code | custom,
/// adm.openCmd). `path` is always one argument: `{path}` in a custom command is replaced inside its word, and
/// appended as the last argument when the command has none. Nothing goes through a shell. On macOS "explorer" is
/// the Finder and VS Code goes through `open -a` (an app started from Finder does not get the shell's PATH).
pub fn opener(kind: &str, custom: &str, path: &str) -> Result<(String, Vec<String>), String> {
    match kind {
        #[cfg(target_os = "macos")]
        "code" => Ok(("/usr/bin/open".into(), vec!["-a".into(), "Visual Studio Code".into(), path.into()])),
        #[cfg(not(target_os = "macos"))]
        "code" => Ok((if cfg!(windows) { "code.cmd" } else { "code" }.into(), vec![path.into()])),
        "custom" => {
            let words = split_words(custom);
            let (program, rest) = words.split_first().ok_or("no custom command set")?;
            let mut args: Vec<String> = rest.iter().map(|w| w.replace("{path}", path)).collect();
            if !rest.iter().any(|w| w.contains("{path}")) {
                args.push(path.into());
            }
            Ok((program.clone(), args))
        }
        _ => Ok((FILE_MANAGER.into(), vec![path.into()])),
    }
}

/// Words of a command line; double quotes group (no escapes): `"C:\Program Files\x.exe" -n {path}`.
fn split_words(s: &str) -> Vec<String> {
    let (mut out, mut cur, mut quoted, mut any) = (vec![], String::new(), false, false);
    for c in s.chars() {
        match c {
            '"' => {
                quoted = !quoted;
                any = true;
            }
            c if c.is_whitespace() && !quoted => {
                if any {
                    out.push(std::mem::take(&mut cur));
                    any = false;
                }
            }
            c => {
                cur.push(c);
                any = true;
            }
        }
    }
    if any {
        out.push(cur);
    }
    out
}

/// Quiet-hours settings as saved by the UI (adm.quiet/"1", adm.quietFrom/adm.quietTo, minutes after
/// midnight as strings): defaults to off, 1320 (22:00), 480 (8:00) on a missing or unparsable value.
/// The theme chosen in the UI (`adm.theme`), for the Orca panel's banner (O11): an id of at most 32 lowercase
/// letters, digits, `-` or `_`, else None. The plugin shows a banner only for the built-in ids it ships.
pub fn theme_from(v: &serde_json::Value) -> Option<String> {
    v["adm.theme"].as_str().filter(|t| !t.is_empty() && t.len() <= 32 && t.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-' || b == b'_')).map(str::to_string)
}

/// Question petitions as saved by the UI (`adm.questions`, `adm.questionToast`: "0" is off): (shown at all, toasted).
pub fn questions_from(v: &serde_json::Value) -> (bool, bool) {
    let on = |key: &str| v[key].as_str() != Some("0");
    (on("adm.questions"), on("adm.questionToast"))
}

/// The stale-petition mark in minutes (`staleMin` inside `adm.settings`, the UI's own JSON string), None when unset.
pub fn stale_minutes_from(v: &serde_json::Value) -> Option<u32> {
    let ui: Value = serde_json::from_str(v["adm.settings"].as_str()?).ok()?;
    ui["staleMin"].as_f64().map(|m| m.round() as u32)
}

pub fn quiet_from_settings(v: &serde_json::Value) -> (bool, u16, u16) {
    let num = |key: &str, default: u16| v[key].as_str().and_then(|s| s.parse().ok()).unwrap_or(default);
    (v["adm.quiet"].as_str() == Some("1"), num("adm.quietFrom", 1320), num("adm.quietTo", 480))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn validate_shape_and_size() {
        assert!(validate(&json!({"adm.mode": "auto", "n": 3, "b": true, "z": null})).is_ok());
        assert!(validate(&json!({})).is_ok());
        assert!(validate(&json!([1])).is_err());
        assert!(validate(&json!("x")).is_err());
        assert!(validate(&json!({"a": {"b": 1}})).is_err());
        assert!(validate(&json!({"a": [1]})).is_err());
        assert!(validate(&json!({"a": "x".repeat(MAX_BYTES)})).is_err());
    }

    #[test]
    fn save_load_roundtrip_and_corrupt() {
        let dir = std::env::temp_dir().join(format!("adm-settings-test-{}", std::process::id()));
        let path = dir.join("sub").join("settings.json");
        assert_eq!(load(&path), json!({}));
        let v = json!({"adm.settings": "{\"onTop\":false}", "adm.muted": "1"});
        save(&path, &v).unwrap();
        assert_eq!(load(&path), v);
        assert!(save(&path, &json!([1])).is_err());
        assert_eq!(load(&path), v, "a rejected save leaves the file alone");
        fs::write(&path, "{oops").unwrap();
        assert_eq!(load(&path), json!({}));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn backend_keys_hidden_and_kept() {
        let file = json!({"adm.muted": "1", "remote.token": "secret", "remote.port": 7770});
        assert_eq!(public(file.clone()), json!({"adm.muted": "1"}));
        // The UI cannot drop or forge backend keys.
        let ui = json!({"adm.muted": "0", "remote.token": "forged"});
        assert_eq!(merge_ui(&file, &ui), json!({"adm.muted": "0", "remote.token": "secret", "remote.port": 7770}));
        let dir = std::env::temp_dir().join(format!("adm-settings-upd-{}", std::process::id()));
        let path = dir.join("settings.json");
        update(&path, |v| merge_ui(&v, &json!({"a": 1}))).unwrap();
        update(&path, |mut v| {
            v["remote.port"] = json!(8000);
            v
        })
        .unwrap();
        assert_eq!(load(&path), json!({"a": 1, "remote.port": 8000}));
        let _ = fs::remove_dir_all(&dir);
    }

    /// H5: a file broken by hand or a crash holds the pairing token and the bridge secret: kept, never saved over.
    #[test]
    fn a_damaged_file_is_set_aside_before_anything_is_saved() {
        let dir = std::env::temp_dir().join(format!("adm-settings-bad-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("settings.json");
        let set = |v: Value| {
            update(&path, |mut old| {
                old["n"] = v.clone();
                old
            })
        };
        let kept = |n: u32| fs::read(dir.join(format!("settings.unreadable-{n}.json"))).unwrap();
        let broken = r#"{"remote.token": "t0k", "adm.muted": "1",}"#;
        fs::write(&path, broken).unwrap();
        set(json!(1)).unwrap();
        assert_eq!(kept(1), broken.as_bytes(), "the damaged file, byte for byte");
        assert_eq!(load(&path), json!({"n": 1}), "the app goes on from an empty file");
        assert_eq!(status::entry("settings").map(|e| e.state), Some(status::State::Warn), "said in Settings > Status");
        set(json!(2)).unwrap();
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 2, "a good file is not set aside");
        for bad in [&b"\xff\xfe{}"[..], b"[1]", b""] {
            fs::write(&path, bad).unwrap();
            set(json!(3)).unwrap();
        }
        assert_eq!((kept(1), kept(2), kept(3), kept(4)), (broken.into(), b"\xff\xfe{}".to_vec(), b"[1]".to_vec(), vec![]), "each under a name of its own");
        fs::remove_file(&path).unwrap();
        fs::create_dir(&path).unwrap(); // there, but it cannot be read as a file: nothing is saved, nothing is moved
        assert!(set(json!(4)).is_err());
        assert!(path.is_dir());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn bridge_keys_are_backend_keys() {
        let file = json!({"adm.muted": "1", "bridge.secret": "s3cr3t", "bridge.port": 7771, "bridgework": "ui"});
        assert_eq!(public(file.clone()), json!({"adm.muted": "1", "bridgework": "ui"}), "the UI and the LAN view never see bridge.*");
        let ui = json!({"adm.muted": "0", "bridge.secret": "forged", "bridgework": "ui"});
        assert_eq!(merge_ui(&file, &ui), json!({"adm.muted": "0", "bridge.secret": "s3cr3t", "bridge.port": 7771, "bridgework": "ui"}), "a UI save neither drops nor forges them");
    }

    #[test]
    fn theme_from_takes_a_plain_id_only() {
        assert_eq!(theme_from(&json!({"adm.theme": "tier2"})).as_deref(), Some("tier2"));
        assert_eq!(theme_from(&json!({"adm.theme": "pack_a-1"})).as_deref(), Some("pack_a-1"));
        for bad in [json!({}), json!({"adm.theme": ""}), json!({"adm.theme": "../x"}), json!({"adm.theme": "Tier2"}), json!({"adm.theme": "a".repeat(33)}), json!({"adm.theme": 3})] {
            assert_eq!(theme_from(&bad), None, "{bad}");
        }
    }

    #[test]
    fn quiet_from_settings_defaults_and_parses() {
        assert_eq!(quiet_from_settings(&serde_json::json!({})), (false, 1320, 480), "missing keys: off, defaults");
        assert_eq!(quiet_from_settings(&serde_json::json!({"adm.quiet": "1", "adm.quietFrom": "60", "adm.quietTo": "120"})), (true, 60, 120));
        assert_eq!(quiet_from_settings(&serde_json::json!({"adm.quiet": "0", "adm.quietFrom": "oops"})), (false, 1320, 480), "unparsable falls back");
    }

    #[test]
    fn question_and_stale_choices_read_as_the_ui_saves_them() {
        assert_eq!((questions_from(&json!({})), stale_minutes_from(&json!({}))), ((true, true), None), "nothing saved: the defaults");
        assert_eq!(questions_from(&json!({"adm.questions": "0", "adm.questionToast": "1"})), (false, true));
        assert_eq!(questions_from(&json!({"adm.questions": "1", "adm.questionToast": "0"})), (true, false));
        assert_eq!(stale_minutes_from(&json!({"adm.settings": r#"{"onTop":true,"staleMin":12}"#})), Some(12));
        assert_eq!(stale_minutes_from(&json!({"adm.settings": "not json"})), None);
        assert_eq!(stale_minutes_from(&json!({"adm.settings": r#"{"staleMin":"x"}"#})), None);
    }

    #[test]
    fn opener_keeps_the_path_one_argument() {
        let p = r"C:\My Projects\x & y";
        #[cfg(windows)]
        assert_eq!(opener("explorer", "", p).unwrap(), ("explorer.exe".to_string(), vec![p.to_string()]));
        #[cfg(target_os = "macos")]
        assert_eq!(opener("explorer", "", p).unwrap(), ("/usr/bin/open".to_string(), vec![p.to_string()]));
        #[cfg(windows)]
        assert_eq!(opener("code", "", p).unwrap(), ("code.cmd".to_string(), vec![p.to_string()]));
        #[cfg(target_os = "macos")]
        assert_eq!(opener("code", "", p).unwrap(), ("/usr/bin/open".to_string(), vec!["-a".to_string(), "Visual Studio Code".to_string(), p.to_string()]));
        assert_eq!(opener("custom", r#""C:\Program Files\Ed\ed.exe" -n {path}"#, p).unwrap(), (r"C:\Program Files\Ed\ed.exe".to_string(), vec!["-n".to_string(), p.to_string()]));
        assert_eq!(opener("custom", "ed --dir={path}", p).unwrap().1, vec![format!("--dir={p}")]);
        assert_eq!(opener("custom", "ed", p).unwrap().1, vec![p.to_string()], "no {{path}}: appended");
        assert!(opener("custom", "  ", p).is_err());
    }
}
