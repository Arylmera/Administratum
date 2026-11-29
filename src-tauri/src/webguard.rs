//! The main webview can call every app command, so it loads only the app's own pages: `on_navigation` allows the
//! app's origin alone, `on_new_window` refuses every window, and in release builds the default context menu is
//! suppressed except where text is selected or edited. A link the UI shows (the mailbox, the CI lamps) opens only
//! through its own command, which checks the URL. Proof on Windows: docs/superpowers/notes/2026-11-29-main-webview-guards.md.

use tauri::{webview::NewWindowResponse, AppHandle, Url, WebviewWindow, WebviewWindowBuilder};

/// The window this module builds: tauri.conf.json declares it with `create: false`.
pub const MAIN: &str = "main";

/// Release builds only: run before any page script (menuguard.js, tested by ui/menuguard.test.mjs).
#[cfg(not(debug_assertions))]
const MENU_GUARD: &str = include_str!("menuguard.js");

/// The origin the app's own pages are served from: Tauri's custom protocol, `http(s)://tauri.localhost` on Windows
/// and Android, `tauri://localhost` elsewhere.
fn app_origin(https: bool) -> Url {
    let s = if cfg!(any(windows, target_os = "android")) {
        if https {
            "https://tauri.localhost/"
        } else {
            "http://tauri.localhost/"
        }
    } else {
        "tauri://localhost/"
    };
    Url::parse(s).expect("a fixed URL")
}

/// True when `to` is on one of `origins`: scheme, host and port all equal, never a prefix match. Compared by part,
/// not by `Url::origin`, which is opaque (equal to nothing) for a custom scheme like `tauri:`.
pub fn allowed(to: &Url, origins: &[Url]) -> bool {
    to.host_str().is_some() && origins.iter().any(|o| o.scheme() == to.scheme() && o.host_str() == to.host_str() && o.port_or_known_default() == to.port_or_known_default())
}

/// The origins the main webview may load: the app's own, plus the dev server in a dev build (`cargo tauri dev`) that has one.
fn origins(app: &AppHandle, https: bool) -> Vec<Url> {
    let mut v = vec![app_origin(https)];
    // `dev`: the cfg tauri-build sets, the one Tauri itself loads the dev URL under (manager/mod.rs get_app_url)
    if cfg!(dev) {
        if let Some(dev) = app.config().build.dev_url.clone() {
            v.push(dev);
        }
    }
    v
}

/// Build the main window as tauri.conf.json describes it, guarded. Called at setup and when the Linux strip hands
/// back to the hall (strip/linux.rs).
pub fn main_window(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    let config = app.config().app.windows.iter().find(|w| w.label == MAIN).cloned().ok_or_else(|| tauri::Error::WindowNotFound)?;
    let ok = origins(app, config.use_https_scheme);
    let builder = WebviewWindowBuilder::from_config(app, &config)?
        .on_navigation(move |to| {
            let pass = allowed(to, &ok);
            if !pass {
                crate::status::note("webguard", format!("navigation refused: {to}"));
            }
            pass
        })
        .on_new_window(|to, _| {
            crate::status::note("webguard", format!("new window refused: {to}"));
            NewWindowResponse::Deny
        });
    #[cfg(not(debug_assertions))]
    let builder = builder.initialization_script(MENU_GUARD);
    builder.build()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn u(s: &str) -> Url {
        Url::parse(s).unwrap()
    }

    #[test]
    fn only_the_app_origin_passes() {
        let ok = [u("http://tauri.localhost/")];
        for pass in ["http://tauri.localhost/", "http://tauri.localhost/index.html?hall", "http://tauri.localhost/mobile.html#x"] {
            assert!(allowed(&u(pass), &ok), "{pass} must pass");
        }
        for refuse in [
            "https://example.com/",
            "https://tauri.localhost/",         // another scheme
            "http://tauri.localhost:8080/",     // another port
            "http://tauri.localhost.evil.com/", // a prefix of the host
            "http://evil.com/?http://tauri.localhost/",
            "http://127.0.0.1:8123/",
            "about:blank",
            "data:text/html,x",
            "blob:http://tauri.localhost/0b1c", // opaque origin
            "javascript:alert(1)",
            "file:///C:/Windows/win.ini",
        ] {
            assert!(!allowed(&u(refuse), &ok), "{refuse} must be refused");
        }
    }

    #[test]
    fn a_dev_server_passes_only_on_its_own_port() {
        let ok = [u("tauri://localhost/"), u("http://localhost:1420/")];
        assert!(allowed(&u("tauri://localhost/index.html"), &ok));
        assert!(allowed(&u("http://localhost:1420/index.html"), &ok));
        assert!(!allowed(&u("http://localhost:1421/"), &ok));
        assert!(!allowed(&u("tauri://evil/"), &ok));
    }

    #[test]
    fn the_app_origin_follows_the_platform_and_scheme() {
        if cfg!(windows) {
            assert_eq!(app_origin(false).as_str(), "http://tauri.localhost/");
            assert_eq!(app_origin(true).as_str(), "https://tauri.localhost/");
        } else {
            assert_eq!(app_origin(false).as_str(), "tauri://localhost/");
        }
    }
}
