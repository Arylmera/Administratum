//! How the Orca panel looks (spec docs/superpowers/specs/2026-12-06-orca-panel-design.md, O11, O12): the theme chosen
//! in Administratum (its id picks the banner) and that theme's resolved chrome colours, which the UI sends on start and
//! on each theme change (`set_orca_palette`, ui/chrome.js), so a theme pack is painted too. Both ride in the summary.
//! Only the keys of `PALETTE` pass, each a colour (`#hex`, `rgb()`, `rgba()`) or, for `--display`, one of `FONTS`:
//! the panel sets them as CSS custom properties, never as markup.

use serde::Serialize;
use std::collections::{BTreeMap, HashMap};
use std::sync::Mutex;

/// The chrome colours the panel paints with; ui/chrome.js `ORCA_PALETTE` sends exactly these (a test reads it).
pub const PALETTE: [&str; 36] = [
    "--bg",
    "--bar",
    "--ink",
    "--dim",
    "--light",
    "--edge",
    "--btn",
    "--copper",
    "--outline",
    "--bone",
    "--iron",
    "--green",
    "--red",
    "--pink",
    "--blood",
    "--glow",
    "--wax",
    "--alarm",
    "--flame",
    "--on-blood",
    "--plaque",
    "--yes",
    "--paper",
    "--paper-edge",
    "--paper-hi",
    "--paper-line",
    "--paper-shade",
    "--paper-ink",
    "--paper-ink-2",
    "--paper-accent",
    "--leather",
    "--rod-hi",
    "--rod",
    "--rod-lo",
    "--rod-edge",
    "--display",
];

/// The display fonts a theme may name (ui/themepack.js `FONTS`; a test reads it). The panel ships both.
pub const FONTS: [&str; 2] = ["'VT323', monospace", "'Pirata One', serif"];

#[derive(Serialize, Debug, Clone, Default, PartialEq)]
pub struct Look {
    /// The theme chosen in Administratum: a plain id, or None.
    pub theme: Option<String>,
    /// Its chrome colours by CSS custom property; empty until the UI has sent them.
    pub palette: BTreeMap<String, String>,
}

static LOOK: Mutex<Look> = Mutex::new(Look { theme: None, palette: BTreeMap::new() });

pub fn set_theme(theme: Option<String>) {
    crate::lock(&LOOK).theme = theme;
}

pub fn current() -> Look {
    crate::lock(&LOOK).clone()
}

/// A CSS colour the panel may set: `#` and 3, 4, 6 or 8 hex digits, or `rgb(…)`/`rgba(…)` of numbers.
pub fn colour(v: &str) -> bool {
    if let Some(hex) = v.strip_prefix('#') {
        return matches!(hex.len(), 3 | 4 | 6 | 8) && hex.bytes().all(|b| b.is_ascii_hexdigit());
    }
    let inner = v.strip_prefix("rgba(").or_else(|| v.strip_prefix("rgb(")).and_then(|r| r.strip_suffix(')'));
    // At most 40 inside, as the plugin's own check (protocol.mjs COLOUR, F96).
    inner.is_some_and(|i| (1..=40).contains(&i.len()) && i.bytes().all(|b| b.is_ascii_digit() || b" .,%/".contains(&b)))
}

/// The palette as the UI sent it, filtered: known keys only, valid values only.
pub fn palette_from(raw: HashMap<String, String>) -> BTreeMap<String, String> {
    raw.into_iter().map(|(k, v)| (k, v.trim().to_string())).filter(|(k, v)| PALETTE.contains(&k.as_str()) && if k == "--display" { FONTS.contains(&v.as_str()) } else { colour(v) }).collect()
}

/// ui/chrome.js, on start and on each theme change (not from the remote view).
#[tauri::command]
pub fn set_orca_palette(palette: HashMap<String, String>) {
    crate::lock(&LOOK).palette = palette_from(palette);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn colours_pass_and_anything_else_does_not() {
        for ok in ["#fff", "#0e0a08", "#0e0a08cc", "rgb(14, 10, 8)", "rgba(14,10,8,.5)", "rgb(10% 20% 30% / 50%)"] {
            assert!(colour(ok), "{ok}");
        }
        for bad in [
            "",
            "#ggg",
            "#12345",
            "red",
            "url(x)",
            "rgb()",
            "rgb(1,2,3);background:url(x)",
            "var(--x)",
            "expression(1)",
            "rgb(1,2,3",
            "rgb(1,2,3) url(x)",
            "rgb(var(--x))",
            &format!("rgb({})", "1,".repeat(30)),
            &format!("rgb({})", "1".repeat(41)),
        ] {
            assert!(!colour(bad), "{bad}");
        }
    }

    #[test]
    fn the_palette_keeps_known_keys_and_valid_values() {
        let raw: HashMap<String, String> =
            [("--bg", " #060404 "), ("--ink", "rgb(214, 199, 159)"), ("--display", "'Pirata One', serif"), ("--card", "#cdbb8f"), ("--red", "url(evil)"), ("color", "#fff")]
                .into_iter()
                .map(|(k, v)| (k.to_string(), v.to_string()))
                .collect();
        let p = palette_from(raw);
        assert_eq!(p.keys().map(String::as_str).collect::<Vec<_>>(), ["--bg", "--display", "--ink"], "unknown keys and bad values dropped");
        assert_eq!(p["--bg"], "#060404", "trimmed");
        let font = |f: &str| palette_from([("--display".to_string(), f.to_string())].into());
        assert!(font("Comic Sans").is_empty(), "only a shipped font");
    }

    /// One writer per list: the UI sends `PALETTE` exactly, the plugin keeps exactly it (F96), and `FONTS` is the
    /// theme packs' list.
    #[test]
    fn the_lists_match_the_ui() {
        let root = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..");
        let quoted = |file: &str, marker: &str, quote: char| -> Vec<String> {
            let text = std::fs::read_to_string(root.join(file)).unwrap();
            let line = text.lines().find(|l| l.contains(marker)).unwrap_or_else(|| panic!("{marker} in {file}"));
            let list = &line[line.find('[').unwrap() + 1..line.rfind(']').unwrap()];
            list.split(quote).skip(1).step_by(2).map(str::to_string).collect()
        };
        assert_eq!(quoted("ui/chrome.js", "export const ORCA_PALETTE", '\''), PALETTE.to_vec());
        assert_eq!(quoted("orca-plugin/src/protocol.mjs", "export const PALETTE", '\''), PALETTE.to_vec());
        assert_eq!(quoted("ui/themepack.js", "export const FONTS", '"'), FONTS.to_vec());
    }
}
