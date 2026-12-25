//! The theme packs in the app: their folder, the commands of Settings > Themes, the download from GitHub, the startup
//! check and its toast. What a pack is and how its files change is packs.rs; this is the part that knows Tauri.
use crate::{lock, packs, quiet, short, status, toast};
use std::{path::PathBuf, sync::Mutex, time::Duration};
use tauri::{AppHandle, Manager};
use tauri_plugin_notification::NotificationExt;

/// The theme packs' folder, `<app data>/themes/` (packs.rs).
pub fn themes_root(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("themes"))
}

/// The theme packs in the themes folder, for the UI's `loadPacks` (none when the folder is missing or unreadable).
#[tauri::command(async)]
pub fn theme_packs(app: AppHandle) -> Vec<packs::Pack> {
    themes_root(&app).map(|root| packs::list(&root)).unwrap_or_default()
}

/// One file of a theme pack, `<dir>/pack.json` or `<dir>/<folder>/<name>.json|png`, as raw bytes; `not found` for
/// anything `packs::read` will not serve (the UI reads that as a missing file).
#[tauri::command(async)]
pub fn theme_pack_file(path: String, app: AppHandle) -> Result<tauri::ipc::Response, String> {
    packs::read(&themes_root(&app)?, &path).map(tauri::ipc::Response::new).ok_or_else(|| "not found".into())
}

/// The archive of a public GitHub repository's default branch (`packs::archive_url`): HTTPS to codeload.github.com
/// only, no redirect followed, `timeout` in all, reading stopped past `packs::MAX_ARCHIVE` (whatever `Content-Length` says).
async fn download_pack(repo: &str, timeout: Duration) -> Result<Vec<u8>, String> {
    let url = packs::archive_url(repo).ok_or_else(|| format!("not a GitHub repository: {repo}"))?;
    // reqwest is built without a crypto provider (as the updater uses it): install the one the updater installs
    if rustls::crypto::CryptoProvider::get_default().is_none() {
        let _ = rustls::crypto::ring::default_provider().install_default();
    }
    let client = reqwest::Client::builder()
        .user_agent(concat!("Administratum/", env!("CARGO_PKG_VERSION"), " (theme packs)"))
        .redirect(reqwest::redirect::Policy::none())
        .https_only(true)
        .timeout(timeout)
        .build()
        .map_err(|e| e.to_string())?;
    let mut res = client.get(&url).send().await.map_err(|e| format!("cannot reach GitHub: {e}"))?;
    if let Some(e) = download_refused(res.status().as_u16(), repo) {
        return Err(e);
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = res.chunk().await.map_err(|e| format!("the download failed: {e}"))? {
        if bytes.len() + chunk.len() > packs::MAX_ARCHIVE {
            return Err(format!("the archive of {repo} is larger than {} MiB", packs::MAX_ARCHIVE >> 20));
        }
        bytes.extend_from_slice(&chunk);
    }
    Ok(bytes)
}

/// What an answer other than 2xx means, in our words only (none of GitHub's text): redirects are not followed, so a
/// 3xx is a repository renamed or moved; 403 and 429 a refusal for now; 404 no such public repository.
fn download_refused(status: u16, repo: &str) -> Option<String> {
    match status {
        200..=299 => None,
        300..=399 => Some(format!("the repository {repo} has moved: type its new name")),
        403 | 429 => Some("GitHub refused for now, try again later".into()),
        404 => Some(format!("no public repository {repo}")),
        s => Some(format!("the download of {repo} failed (GitHub answered {s})")),
    }
}

fn now_utc() -> String {
    chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, true)
}

/// Settings > Themes: install the pack of a public GitHub repository `owner/repo` (`packs::install`), or replace it.
/// Host only (not on the remote view), as are the next three.
#[tauri::command]
pub async fn theme_pack_install(repo: String, app: AppHandle) -> Result<packs::Pack, String> {
    let root = themes_root(&app)?;
    let repo = repo.trim().to_string();
    let archive = download_pack(&repo, PACK_DOWNLOAD).await?;
    tauri::async_runtime::spawn_blocking(move || on_pack_disk(|| packs::install(&root, &repo, &archive, &now_utc()))).await.map_err(|e| e.to_string())?
}

/// One change to the themes folder at a time: the startup toast's Update, Settings' Update, Update all, Install and
/// Remove may be asked for together, and two swaps of one pack would race (`packs::swap` puts the old pack back, but
/// one of them fails and an `.old-*` folder waits for the next start). The downloads run outside it, in parallel.
static PACK_DISK: Mutex<()> = Mutex::new(());
fn on_pack_disk<T>(f: impl FnOnce() -> T) -> T {
    let _held = lock(&PACK_DISK);
    f()
}

/// Install the pack in the folder `dir` again from the repository it came from (`packs::update`); a local pack is
/// refused. The pack as `theme_packs` lists it, plus `changed`: false when the repository holds what is installed
/// (nothing replaced, no restart needed).
#[tauri::command]
pub async fn theme_pack_update(dir: String, app: AppHandle) -> Result<packs::Updated, String> {
    update_pack(themes_root(&app)?, dir).await
}

/// How long a pack's download may take when asked for in Settings, and in the check at start (per pack).
const PACK_DOWNLOAD: Duration = Duration::from_secs(60);
const PACK_CHECK: Duration = Duration::from_secs(20);

async fn update_pack(root: PathBuf, dir: String) -> Result<packs::Updated, String> {
    let repo = packs::origin(&root, &dir)?;
    let archive = download_pack(&repo, PACK_DOWNLOAD).await?;
    tauri::async_runtime::spawn_blocking(move || on_pack_disk(|| packs::update(&root, &dir, &archive, &now_utc()))).await.map_err(|e| e.to_string())?
}

/// At start, unless the setting `adm.packCheck` is "0": each pack installed from a repository and not installed nor
/// found unchanged in the last `packs::CHECK_EVERY` (`packs::due`) is downloaded again, one after the other
/// (`PACK_CHECK` each), and compared with what is installed (`packs::changed`); nothing is
/// installed. Any error (offline, GitHub refusing, a broken archive) only skips that pack, in the log. When some
/// changed, a toast asks: "Update" installs those packs from the archives just compared (`update_changed`: what the
/// toast announced, not a later push, and no second download); "Later" or a click on the toast does nothing, and the
/// archives are kept with the toast until then. In quiet hours the toast is dropped, as the others are: the next
/// start checks again.
pub async fn check_packs(app: AppHandle) {
    let Ok(root) = themes_root(&app) else { return };
    let mut found: Vec<packs::Checked> = Vec::new();
    for pack in packs::list(&root) {
        let Some(repo) = pack.repo else { continue };
        // installed or found unchanged under packs::CHECK_EVERY ago: not downloaded again (a restart, the restart after
        // an update)
        if !packs::due(&root, &pack.dir, chrono::Utc::now()) {
            continue;
        }
        let archive = match download_pack(&repo, PACK_CHECK).await {
            Ok(a) => a,
            Err(e) => {
                status::report("packs", status::State::Warn, format!("pack check: {repo}: {e}"));
                continue;
            }
        };
        let (r, d) = (root.clone(), pack.dir.clone());
        // found unchanged: marked checked (packs::mark_checked); a changed pack is not, so the next start asks again
        let compare = move || {
            let c = packs::changed(&r, &d, &archive)?;
            if !c {
                if let Err(e) = packs::mark_checked(&r, &d, &now_utc()) {
                    status::report("packs", status::State::Warn, format!("pack check: {d}: {e}"));
                }
            }
            Ok::<_, String>((c, archive))
        };
        match tauri::async_runtime::spawn_blocking(move || on_pack_disk(compare)).await {
            Ok(Ok((true, archive))) => found.push(packs::Checked { dir: pack.dir, repo, archive }),
            Ok(Ok((false, _))) => {}
            Ok(Err(e)) => status::report("packs", status::State::Warn, format!("pack check: {repo}: {e}")),
            Err(e) => status::report("packs", status::State::Warn, format!("pack check: {repo}: {e}")),
        }
    }
    if found.is_empty() || quiet::active() {
        return;
    }
    let names = found.iter().map(|c| c.repo.as_str()).collect::<Vec<_>>().join(", ");
    let found = std::sync::Arc::new(found);
    let body = format!("{names}: Update installs them and restarts.");
    // macOS shows the buttons as an "Options" menu whose own click reports the first: Later first there, so a
    // stray click never updates and restarts (as `toast::petition_buttons` puts Deny first)
    let buttons = if cfg!(target_os = "macos") { [("Later", "later"), ("Update", "update")] } else { [("Update", "update"), ("Later", "later")] };
    let handle = app.clone();
    toast::with_buttons(&app, "Theme updates available", &body, &buttons, move |arg| {
        if arg == Some("update") {
            tauri::async_runtime::spawn(update_changed(handle.clone(), root.clone(), found.clone()));
        }
    });
}

/// The startup toast's "Update": each pack of `found` installed from the archive the check compared (`packs::apply`),
/// a failure not stopping the rest. All went well and one was replaced: restart at once. One failed: no restart, a
/// toast names the failed repos and why (and says to restart to apply what was replaced).
async fn update_changed(app: AppHandle, root: PathBuf, found: std::sync::Arc<Vec<packs::Checked>>) {
    let applied = tauri::async_runtime::spawn_blocking(move || on_pack_disk(|| packs::apply(&root, &found, &now_utc()))).await;
    let (replaced, failed) = match applied {
        Ok(r) => r,
        Err(e) => (false, vec![("theme packs".to_string(), e.to_string())]),
    };
    for (repo, e) in &failed {
        status::report("packs", status::State::Warn, format!("pack update: {repo}: {e}"));
    }
    match updated(replaced, &failed) {
        Updated::Restart => app.restart(),
        Updated::Failed(body) => {
            let _ = app.notification().builder().title("Theme update failed").body(body).show();
        }
        Updated::Nothing => {}
    }
}

/// What the startup toast's Update does once every pack was tried (`update_changed`).
#[derive(Debug, PartialEq)]
enum Updated {
    /// All went well and one was replaced: restart at once, to load it.
    Restart,
    /// One failed: no restart; the toast's body names each failed repo and why (cut short), and asks for a restart
    /// when the others replaced something.
    Failed(String),
    /// Nothing replaced, nothing failed (the packs were already as checked).
    Nothing,
}
fn updated(replaced: bool, failed: &[(String, String)]) -> Updated {
    if failed.is_empty() {
        return if replaced { Updated::Restart } else { Updated::Nothing };
    }
    let mut body = failed.iter().map(|(repo, e)| format!("{repo}: {}", short(e, 80))).collect::<Vec<_>>().join("; ");
    if replaced {
        body.push_str(". The others are updated: restart to apply them.");
    }
    Updated::Failed(body)
}

/// Remove the pack in the folder `dir` (`packs::remove`); a local pack (a folder made by hand) is refused, never deleted.
#[tauri::command(async)]
pub fn theme_pack_remove(dir: String, app: AppHandle) -> Result<(), String> {
    let root = themes_root(&app)?;
    on_pack_disk(|| packs::remove(&root, &dir))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::thread;

    #[test]
    fn the_startup_update_restarts_only_when_all_went_well() {
        let f = |r: &str, e: &str| (r.to_string(), e.to_string());
        assert_eq!(updated(true, &[]), Updated::Restart, "one replaced, none failed: restart");
        assert_eq!(updated(false, &[]), Updated::Nothing, "nothing replaced: no restart");
        assert_eq!(updated(false, &[f("a/b", "no public repository a/b")]), Updated::Failed("a/b: no public repository a/b".into()));
        assert_eq!(
            updated(true, &[f("a/b", "x"), f("c/d", "y")]),
            Updated::Failed("a/b: x; c/d: y. The others are updated: restart to apply them.".into()),
            "a failure never restarts; what was replaced waits for a restart"
        );
        let Updated::Failed(body) = updated(false, &[f("a/b", &"e".repeat(200))]) else { panic!() };
        assert_eq!(body.chars().count(), "a/b: ".len() + 80, "a long error cut to 80");
        assert!(body.ends_with('…'));
    }

    #[test]
    fn pack_changes_run_one_at_a_time() {
        use std::sync::atomic::{AtomicUsize, Ordering::SeqCst};
        static IN: AtomicUsize = AtomicUsize::new(0);
        static MOST: AtomicUsize = AtomicUsize::new(0);
        let runs: Vec<_> = (0..4)
            .map(|_| {
                thread::spawn(|| {
                    on_pack_disk(|| {
                        MOST.fetch_max(IN.fetch_add(1, SeqCst) + 1, SeqCst);
                        thread::sleep(Duration::from_millis(30));
                        IN.fetch_sub(1, SeqCst);
                    })
                })
            })
            .collect();
        for r in runs {
            r.join().unwrap();
        }
        assert_eq!(MOST.load(SeqCst), 1, "never two changes to the themes folder at once");
        assert_eq!(on_pack_disk(|| 7), 7, "the result comes back");
    }

    #[test]
    fn a_download_refused_is_said_in_our_words() {
        assert_eq!(download_refused(200, "a/b"), None);
        assert_eq!(download_refused(301, "a/b").as_deref(), Some("the repository a/b has moved: type its new name"));
        assert_eq!(download_refused(302, "a/b").as_deref(), Some("the repository a/b has moved: type its new name"));
        assert_eq!(download_refused(403, "a/b").as_deref(), Some("GitHub refused for now, try again later"));
        assert_eq!(download_refused(429, "a/b").as_deref(), Some("GitHub refused for now, try again later"));
        assert_eq!(download_refused(404, "a/b").as_deref(), Some("no public repository a/b"));
        assert_eq!(download_refused(500, "a/b").as_deref(), Some("the download of a/b failed (GitHub answered 500)"));
    }
}
