#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod antigravity;
mod botitems;
mod chronicle;
mod ci;
mod ci_main;
mod demo;
#[cfg(windows)]
mod firewall;
mod git;
mod gpu;
mod mailbox;
mod mask;
mod monitor;
mod notices;
mod opencode;
mod orca;
mod orcabridge;
mod orcachat;
mod orcalineage;
mod packs;
mod poller;
mod quiet;
mod registry;
mod remote;
mod rooms;
mod settings;
mod status;
mod strip;
mod toast;
mod vigil;
mod webguard;
mod window;

use chronicle::{Chronicle, DaySummary, Event};
use registry::{Session, Tracker};
use std::{
    path::PathBuf,
    process::Command,
    sync::{Mutex, MutexGuard},
    thread,
    time::{Duration, Instant, SystemTime},
};
use tauri::{menu::CheckMenuItem, AppHandle, Emitter, Manager, RunEvent, State};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_notification::NotificationExt;

#[cfg(windows)]
use std::os::windows::process::CommandExt;
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// Lock a mutex, poisoned or not: a panic elsewhere (a poll tick on untrusted input) must not wedge the app.
fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

#[cfg_attr(not(windows), allow(unused_mut))]
fn no_window(mut cmd: Command) -> Command {
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd
}

type Chron = Mutex<Chronicle>;
/// The newest roster, for commands that act on a live session (open_folder, toast buttons).
type Live = Mutex<Vec<Session>>;

fn now_ms() -> i64 {
    SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_millis() as i64)
}

// Commands below that touch the disk run off the main thread (async) and read files only after
// releasing the chronicle lock, so neither the UI nor the poll loop waits on them.

/// Chronicon events of one local day ("YYYY-MM-DD"), oldest first.
#[tauri::command(async)]
fn chronicle_day(day: String, chron: State<Chron>) -> Result<Vec<Event>, String> {
    if !chronicle::valid_day(&day) {
        return Err("invalid day".into());
    }
    let dir = chron.lock().map_err(|_| "chronicle unavailable")?.dir().to_path_buf();
    Ok(chronicle::read_events(&dir, &day))
}

/// Tithe (tokens + working time) of one local day; today's is live and carries the usage `window`.
#[tauri::command(async)]
fn tithe_day(day: String, chron: State<Chron>) -> Result<serde_json::Value, String> {
    if !chronicle::valid_day(&day) {
        return Err("invalid day".into());
    }
    let (dir, live) = chron.lock().map_err(|_| "chronicle unavailable")?.snapshot();
    Ok(chronicle::tithe_answer(&dir, &live, &day, now_ms()))
}

/// The day report of one local day ("YYYY-MM-DD"), with its markdown (the Chronicon's Copy button).
#[tauri::command(async)]
fn day_report(day: String, chron: State<Chron>) -> Result<serde_json::Value, String> {
    if !chronicle::valid_day(&day) {
        return Err("invalid day".into());
    }
    let (dir, live) = chron.lock().map_err(|_| "chronicle unavailable")?.snapshot();
    let r = chronicle::report(&day, &chronicle::tithe_of(&dir, &live, &day), &chronicle::read_events(&dir, &day));
    Ok(serde_json::json!({ "markdown": r.markdown(), "report": r }))
}

/// The Hall of Honours: the four marks over the kept days (chronicle::honours_of).
#[tauri::command(async)]
fn honours(chron: State<Chron>) -> Result<chronicle::Honours, String> {
    let (dir, live) = chron.lock().map_err(|_| "chronicle unavailable")?.snapshot();
    Ok(chronicle::honours_of(&dir, &live, now_ms()))
}

/// Today and the 6 previous days, newest first.
#[tauri::command(async)]
fn chronicle_days(chron: State<Chron>) -> Result<Vec<DaySummary>, String> {
    let (dir, live) = chron.lock().map_err(|_| "chronicle unavailable")?.snapshot();
    Ok(chronicle::days(&dir, &live, now_ms()))
}

/// Quiet hours from the settings panel (quiet.rs): minutes after midnight, local.
#[tauri::command]
fn set_quiet(enabled: bool, from_min: u16, to_min: u16) {
    quiet::set(enabled, from_min, to_min);
}

/// The toasts' wording from the active theme (toast.rs; chrome.js pushes it on start and on a theme change).
#[tauri::command]
#[allow(clippy::too_many_arguments)]
fn set_toast_text(petition: String, question: String, stale: String, needed: String, limit: String, limit_many: String, failed: String, tokens: Option<String>, stuck: Option<String>) {
    toast::set(toast::Text { petition, question, stale, needed, limit, limit_many, failed, tokens: tokens.unwrap_or_default(), stuck: stuck.unwrap_or_default() });
}

/// "Add a desktop icon" in the settings: the installer no longer makes one (src-tauri/installer-hooks.nsh). Windows only.
#[cfg(windows)]
#[tauri::command(async)]
fn desktop_shortcut() -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let exe = firewall::valid_exe(&exe)?;
    let out = firewall::powershell(&format!(
        "$ErrorActionPreference = 'Stop'
$s = (New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop') + '\\Administratum.lnk')
$s.TargetPath = '{exe}'
$s.Save()"
    ))?;
    if out.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).trim().to_string())
    }
}

/// Subscription usage as claude-deck last fetched it (~/.claude/claude-deck/usage-last.json: session and weekly
/// percent and resetsAt), for the strip's banner; None when claude-deck isn't installed or the file is unreadable.
#[tauri::command]
fn usage() -> Option<serde_json::Value> {
    std::fs::read_to_string(claude_dir().join("claude-deck").join("usage-last.json")).ok().and_then(|t| serde_json::from_str(&t).ok())
}

/// The header's close button: quits like the tray's Quit.
#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

/// "Start at login": `enable` = None reads it. Keeps the tray check item in step.
#[tauri::command]
fn start_at_login(enable: Option<bool>, app: AppHandle, login: State<CheckMenuItem<tauri::Wry>>) -> Result<bool, String> {
    let al = app.autolaunch();
    match enable {
        Some(true) => al.enable(),
        Some(false) => al.disable(),
        None => Ok(()),
    }
    .map_err(|e| e.to_string())?;
    let on = al.is_enabled().map_err(|e| e.to_string())?;
    let _ = login.set_checked(on);
    Ok(on)
}

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_config_dir().map_err(|e| e.to_string())?.join("settings.json"))
}

/// Restart the app (a pack installed, updated or removed is loaded at start).
#[tauri::command]
fn restart(app: AppHandle) {
    app.restart();
}

/// `s` cut to at most `max` characters, the last one an ellipsis when it was cut.
fn short(s: &str, max: usize) -> String {
    if s.chars().count() > max {
        s.chars().take(max.saturating_sub(1)).chain(['…']).collect()
    } else {
        s.to_string()
    }
}

/// The toast of a click that only opens a session's terminal and could not (`open_failed`): (title, body).
fn open_failed_toast(name: &str, error: &str) -> (&'static str, String) {
    let name = short(name.trim(), 60);
    let error = short(error.trim(), 120);
    ("Terminal not opened", if name.is_empty() { error } else { format!("{name}: {error}") })
}

/// A click on a character that shows no card (Settings > Show the card when I click a character, off: card.js `pick`)
/// whose terminal did not open: said in a toast, or the click would seem to do nothing. Host only, as every command
/// outside the remote view's list; the texts come from the page, so they are cut short and shown as text.
#[tauri::command]
fn open_failed(name: String, error: String, app: AppHandle) {
    let (title, body) = open_failed_toast(&name, &error);
    let _ = app.notification().builder().title(title).body(body).show();
}

/// UI settings from the config dir ({} if missing or corrupt); localStorage is only a cache.
/// Never includes the backend's `remote.*` keys (the remote view's token among them).
#[tauri::command(async)]
fn settings_load(app: AppHandle) -> Result<serde_json::Value, String> {
    Ok(settings::public(settings::load(&settings_path(&app)?)))
}

#[tauri::command(async)]
fn settings_save(values: serde_json::Value, app: AppHandle) -> Result<(), String> {
    let path = settings_path(&app)?;
    settings::update(&path, |old| settings::merge_ui(&old, &values))?;
    apply_settings(&settings::load(&path));
    Ok(())
}

/// What the backend itself reads of the saved settings, put in force: at start and after each save.
fn apply_settings(saved: &serde_json::Value) {
    orcabridge::set_theme(settings::theme_from(saved));
    monitor::set(monitor::config_from(saved));
    mailbox::set(mailbox::config_from(saved));
    rooms::set(rooms::rules_from(saved));
    orcabridge::set_actions(orcabridge::actions_from(saved));
}

/// Settings > System > Updates: the installed version and the newer one on GitHub Releases, if any.
#[derive(serde::Serialize)]
struct UpdateInfo {
    current: String,
    available: Option<String>,
}

#[tauri::command]
async fn check_update(app: AppHandle) -> Result<UpdateInfo, String> {
    use tauri_plugin_updater::UpdaterExt;
    let update = app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())?;
    Ok(UpdateInfo { current: app.package_info().version.to_string(), available: update.map(|u| u.version) })
}

/// Download, verify (the plugin checks the signature against tauri.conf.json's pubkey), install, restart.
/// On Windows the NSIS installer (passive) closes the app itself before the restart line.
#[tauri::command]
async fn install_update(app: AppHandle) -> Result<(), String> {
    use tauri_plugin_updater::UpdaterExt;
    let update = app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())?;
    let update = update.ok_or("already up to date")?;
    let mut progress = UpdateProgress::default();
    let events = app.clone();
    update
        .download_and_install(
            move |chunk, total| {
                let _ = events.emit("update-progress", progress.add(chunk, total));
                // the PC's own UI only, never the remote view
            },
            || {},
        )
        .await
        .map_err(|e| e.to_string())?;
    app.restart();
}

/// The `update-progress` event's payload while the update downloads: bytes so far, and the total when the server
/// said it (None: unknown).
#[derive(serde::Serialize, Clone, Debug, Default, PartialEq)]
struct UpdateProgress {
    downloaded: u64,
    total: Option<u64>,
}

impl UpdateProgress {
    /// One more chunk of `chunk` bytes arrived; the payload to emit.
    fn add(&mut self, chunk: usize, total: Option<u64>) -> UpdateProgress {
        self.downloaded += chunk as u64;
        self.total = total;
        self.clone()
    }
}

/// Emit to the webview, and mirror to the remote view's `/events` clients.
fn emit<S: serde::Serialize + Clone>(app: &AppHandle, event: &str, payload: S) {
    remote::publish(event, &payload);
    let _ = app.emit(event, payload);
}

/// Every department's (main) CI lamp now (ci.rs, ci_main.rs), as the `ci-lamps` event sends it every tick. Host only.
#[tauri::command]
fn ci_lamps(hub: State<std::sync::Arc<ci::Hub>>) -> Vec<ci::Lamp> {
    hub.lamps()
}

/// A click on a CI lamp or a card's CI line: open that commit's checks page on GitHub. `who` is a session id or a
/// department name, never a URL: the page is found from the watch, built by `ci::checks_url` and checked by
/// `ci::valid_checks_url` before `orca::open_url` runs; an unknown name or a failed check opens nothing.
#[tauri::command]
fn ci_open(who: String, hub: State<std::sync::Arc<ci::Hub>>) -> Result<(), String> {
    let url = hub.open_url_for(&who)?;
    orca::open_url(&url).map(|_| ()).map_err(|e| format!("could not open the checks page: {e}"))
}

/// What the Orca panel's buttons run (orcabridge, spec 2026-12-06-orca-panel-actions-design.md, D28): the paths the
/// tray and the cards take. The listener has checked the body and the switch first.
fn orca_actor(app: AppHandle) -> orcabridge::Actor {
    use orcabridge::{protocol::Act, server::ActError};
    std::sync::Arc::new(move |act| match act {
        Act::Vigil { arm } => {
            vigil::app::vigil_set(&app, arm);
            Ok(())
        }
        Act::Silence { on } => {
            quiet::silence(on, now_ms());
            Ok(())
        }
        // D31: the session by id in the live roster; the target built here, checked again by open_session
        Act::Open { session } => {
            let target = {
                let state = app.state::<Live>();
                let live = lock(&state);
                let s = live.iter().find(|s| s.id == session).ok_or(ActError::NotFound)?;
                let web = s.web.clone().ok_or(ActError::NotFound)?;
                format!("{}:{web}", if s.app { "app" } else { "web" })
            };
            orca::open_session(target).map_err(|_| ActError::Failed("could not open the session".into()))
        }
        // D32: the department's checks page, found by the CI watcher, never a URL from the caller
        Act::Ci { dept } => {
            let url = app.state::<std::sync::Arc<ci::Hub>>().open_url_for(&dept).map_err(|_| ActError::NotFound)?;
            orca::open_url(&url).map(|_| ()).map_err(|_| ActError::Failed("could not open the checks page".into()))
        }
    })
}

/// A department plaque was clicked: open `path` (a live session's cwd, nothing else) with the program chosen in Settings.
#[tauri::command(async)]
fn open_folder(path: String, app: AppHandle, live: State<Live>) -> Result<(), String> {
    if !live.lock().map_err(|_| "roster unavailable")?.iter().any(|s| s.cwd == path) {
        return Err("not a session folder".into());
    }
    let v = settings::load(&settings_path(&app)?);
    let (program, args) = settings::opener(v["adm.openWith"].as_str().unwrap_or("explorer"), v["adm.openCmd"].as_str().unwrap_or(""), &path)?;
    no_window(Command::new(&program)).args(args).spawn().map_err(|e| format!("{program}: {e}"))?;
    Ok(())
}

fn claude_dir() -> PathBuf {
    std::env::home_dir().unwrap_or_default().join(".claude")
}

/// The OS the backend runs on (`std::env::consts::OS`: windows, macos, linux), so the settings can hide what only
/// works on Windows (firewall rule, desktop icon) and name the file manager.
#[tauri::command]
fn platform() -> &'static str {
    std::env::consts::OS
}

fn main() {
    let demo = std::env::args().any(|a| a == "--demo") || std::env::var("ADMINISTRATUM_DEMO").is_ok();
    tauri::Builder::default()
        // First: a second launch just raises the running window, then exits.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| window::reveal(app)))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_window_state::Builder::default().with_denylist(&["strip"]).build()) // the strip's window (Linux): the compositor places it
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            orca::open_session,
            open_folder,
            webguard::open_sprites,
            orca::peek_petition,
            orca::answer_petition,
            opencode::answer_opencode,
            chronicle_day,
            tithe_day,
            chronicle_days,
            day_report,
            honours,
            notices::set_stale_minutes,
            notices::set_question_prefs,
            set_quiet,
            set_toast_text,
            start_at_login,
            vigil::app::vigil_arm,
            vigil::app::vigil_cancel,
            usage,
            quit,
            platform,
            gpu::gpu_load,
            #[cfg(windows)]
            desktop_shortcut,
            settings_load,
            settings_save,
            packs::app::theme_packs,
            packs::app::theme_pack_file,
            packs::app::theme_pack_install,
            packs::app::theme_pack_update,
            packs::app::theme_pack_remove,
            restart,
            open_failed,
            rooms::rooms_test,
            orcabridge::orca_plugin_offer,
            orcabridge::look::set_orca_palette,
            orcabridge::install::orca_plugin_preview,
            orcabridge::install::orca_plugin_approve,
            remote::app::remote_status,
            remote::app::remote_set,
            remote::app::remote_regenerate_token,
            #[cfg(windows)]
            remote::app::firewall_status,
            #[cfg(windows)]
            remote::app::firewall_allow,
            #[cfg(windows)]
            remote::app::firewall_remove,
            check_update,
            install_update,
            strip::strip_supported,
            strip::place_strip,
            strip::place_column,
            strip::place_hall,
            strip::set_click_through,
            strip::set_strip_hits,
            strip::set_strip_reserve,
            strip::set_strip_menu,
            window::on_top_supported,
            window::set_chime_menu,
            status::integration_status,
            toast::test_notification,
            ci_lamps,
            ci_open,
            mailbox::mailbox_snapshot,
            mailbox::mailbox_thread,
            mailbox::mailbox_archive_file,
            mailbox::mailbox_open
        ])
        .setup(move |app| {
            // No Dock icon or app menu: a widget that lives in the tray (skipTaskbar is ignored on macOS).
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            // a pack an interrupted install left moved aside is back before the UI lists the packs (single instance:
            // no install is running now)
            if let Ok(root) = packs::app::themes_root(app.handle()) {
                packs::recover(&root);
            }
            if let Ok(dir) = app.path().app_data_dir() {
                status::init(&dir); // the log file, before the first thing that can fail
            }
            // the main window, guarded (webguard.rs): before build_tray, reveal and watch_visibility look it up
            webguard::main_window(app.handle())?;
            app.manage::<vigil::app::VigilBox>(Mutex::new(vigil::Vigil::default())); // before build_tray: the tray item reads it
            #[cfg(target_os = "linux")]
            strip::init(); // before build_tray: the tray's strip item asks strip_supported
            window::build_tray(app)?;
            // Demo mode keeps a throwaway chronicle of its own, wiped at each start.
            let dir = app.path().app_data_dir()?.join(if demo { "chronicon-demo" } else { "chronicon" });
            app.manage::<Chron>(Mutex::new(Chronicle::open(dir, now_ms(), demo)));
            app.manage::<Live>(Mutex::new(Vec::new()));
            // Apply quiet hours, the question choices and the stale mark before the poll thread's first tick, so a restart
            // does not toast against them until the webview gets around to pushing them.
            let saved = settings_path(app.handle()).map(|p| settings::load(&p)).unwrap_or_default();
            let (on, from, to) = settings::quiet_from_settings(&saved);
            quiet::set(on, from, to);
            notices::seed(&saved);
            apply_settings(&saved);
            orcabridge::set_actor(orca_actor(app.handle().clone()));
            #[cfg(not(windows))]
            toast::actions::hook(app.handle()); // before the first toast: toasts shown earlier report no click
            if demo && std::env::var_os("ADMINISTRATUM_TEST_TOAST").is_some() {
                toast::test_toast(app.handle());
            }
            // the CI watcher's thread idles until `adm.ci` is on: no `gh` process before that (ci.rs)
            let hub = std::sync::Arc::new(ci::Hub::default());
            app.manage(hub.clone());
            ci::spawn(hub);
            let items = std::sync::Arc::new(botitems::Hub::default());
            app.manage(items.clone());
            if !demo {
                botitems::spawn(items);
            }
            // the mailbox poller idles until `adm.mailbox` is on and a repo is set: no `gh` process before that
            mailbox::spawn(app.handle().clone());
            let handle = app.handle().clone();
            thread::spawn(move || poll_loop(handle, demo));
            remote::app::start_saved(app.handle());
            // the Orca plugin's loopback listener (orcabridge/): never in demo mode, where a real instance may hold its port
            if !demo {
                match settings_path(app.handle()) {
                    Ok(path) => {
                        if let Ok(dir) = app.path().resolve("orca-plugin", tauri::path::BaseDirectory::Resource) {
                            orcabridge::set_plugin_dir(&dir);
                        }
                        orcabridge::start_saved(&path)
                    }
                    Err(e) => status::report(orcabridge::STATUS, status::State::Error, format!("settings: {e}")),
                }
            }
            // theme packs changed on GitHub: asked about in a toast, a few seconds after start (packs/app.rs check_packs)
            if !demo && saved["adm.packCheck"].as_str() != Some("0") {
                let handle = app.handle().clone();
                thread::spawn(move || {
                    thread::sleep(Duration::from_secs(5));
                    tauri::async_runtime::block_on(packs::app::check_packs(handle));
                });
            }
            #[cfg(windows)]
            {
                let handle = app.handle().clone();
                thread::spawn(move || window::watch_visibility(handle));
            }
            strip::start_cursor_poll(app.handle().clone());
            strip::start_watcher(app.handle().clone());
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building Administratum")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                if let Ok(mut c) = app.state::<Chron>().lock() {
                    c.flush();
                }
            }
        });
}

/// One tick's Chronicon events once the sources are read: theirs, then the roster's lifecycle (arrived, left,
/// petitions; not on the first scan, which only backfills today), then the rate-limit notices.
fn tick_events(mut events: Vec<Event>, prev: &[Session], roster: &[Session], first: bool, limits: Vec<Event>, now: i64) -> Vec<Event> {
    if !first {
        events.extend(chronicle::lifecycle(prev, roster, now));
    }
    events.extend(limits);
    events
}

/// The first scan backfills today; only fresh events (under 2 min old) play live in the scene.
fn is_live(e: &Event, now: i64) -> bool {
    now - e.ts < 120_000
}

/// Newest transcript write among the files the poller already stats (subagents included), 0 when none.
fn last_write(files: &poller::Files) -> i64 {
    files.values().flatten().map(|(f, _)| f.mtime_ms).max().unwrap_or(0)
}

fn poll_loop(app: AppHandle, demo: bool) {
    let mut poller = poller::Poller::new(&claude_dir());
    let mut opencode = opencode::Source::new();
    let mut antigravity = antigravity::Source::new();
    let mut tracker = Tracker::default();
    let mut alerts = monitor::Alerts::default();
    let mut episodes = monitor::Episodes::default();
    let mut prev: Vec<Session> = Vec::new();
    let start = Instant::now();
    let mut first = true;
    let mut first_stuck = true; // like `first`: a session already stuck before this start toasts no more
    let mut seen_pairs = std::collections::HashSet::new(); // (a, b, path key) already toasted: one toast per pair and path
    let mut last_tick = Instant::now();
    let mut last_t = 0;
    let mut tip: Option<String> = None; // the tray tooltip's text now
    let hub = app.state::<std::sync::Arc<ci::Hub>>();
    let bot_items = app.state::<std::sync::Arc<botitems::Hub>>();
    loop {
        // A panic in one tick (transcripts are untrusted input) is logged and skipped; the next
        // tick runs as usual instead of the widget freezing on stale state.
        let tick = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            let now = now_ms();
            let mut roster = if demo {
                demo::roster(start.elapsed().as_secs())
            } else {
                let mut roster = poller.roster(&prev, now);
                let mut theirs = opencode.roster(now);
                theirs.extend(antigravity.roster(now));
                registry::track_compaction(&prev, &mut theirs, now); // the poller ran it on Claude's sessions
                roster.extend(theirs);
                orcabridge::merge(&mut roster); // outcome and terminal from the Orca plugin; never a status
                roster
            };
            rooms::assign(&mut roster, &rooms::get()); // before anything reads the roster: toasts, the remote view, prev
            request_risk(&mut roster);
            // An Antigravity CLI session's terminal is read with its own parser (orca.rs): its option numbers differ.
            orca::set_agy_terminals(roster.iter().filter(|s| s.source == registry::Agent::Antigravity).filter_map(|s| s.orca.clone()).collect());
            let limit_events = notices::notify(&app, &mut tracker, &roster, first, now);
            let mut turns = std::collections::HashMap::new();
            let mut pairs = vec![];
            let mut pushes = vec![]; // live `git push` records, for the CI watcher
            {
                let elapsed = (last_tick.elapsed().as_millis() as u64).min(5_000); // a sleep/resume gap is not work
                last_tick = Instant::now();
                let chron = app.state::<Chron>();
                let mut c = lock(&chron);
                let events = if demo {
                    let t = start.elapsed().as_secs();
                    for (dept, u) in demo::usage(&roster, now) {
                        c.add_usage(&dept, &u);
                    }
                    c.add_busy(&roster, elapsed, now);
                    let ev = demo::chronicle(last_t, t, &roster, now);
                    last_t = t;
                    ev
                } else {
                    let mut ev = c.read_transcripts(&roster, &poller.files, now);
                    let family = opencode.family();
                    ev.extend(opencode.with_messages(|rows| c.read_opencode(&roster, &family, rows, now)));
                    ev.extend(c.read_antigravity(&roster, antigravity.files(), now));
                    turns = c.turns(&poller.files);
                    turns.extend(c.opencode_turns());
                    turns.extend(c.antigravity_turns());
                    pairs = c.conflicts(&roster, now);
                    pushes = c.take_ci();
                    ev
                };
                let from_transcripts = !demo && !events.is_empty();
                let events = tick_events(events, &prev, &roster, first, limit_events, now);
                for e in &events {
                    c.record(e);
                    if is_live(e, now) {
                        emit(&app, "chronicle", e);
                    }
                }
                // The first tick seeds the alerts: a session already past the mark before this start toasts no more.
                let over = notices::alerts_after_seed(&mut alerts, c.tithe(), monitor::get().token_alert, first);
                for e in notices::token_alerts(&app, over, now) {
                    c.record(&e);
                    emit(&app, "chronicle", &e);
                }
                c.maybe_flush(now, from_transcripts);
                first = false;
                fill_tokens_today(&mut roster, &c, now);
            }
            let cfg = monitor::get();
            // the CI watcher gets the pushes, the folders seen, the scribes done and the setting; it answers on its own
            // thread (never in demo)
            hub.submit(cfg.ci && !demo, pushes, roster.iter().map(|s| (s.dept.clone(), s.cwd.clone())).collect(), ci::scribes_done(&prev, &roster));
            for s in roster.iter_mut() {
                s.ci = hub.card(&s.id);
                s.turn = turns.remove(&s.id);
                // Newest write among its transcripts, subagents' included: a working subagent is progress.
                let last_write = match s.source {
                    registry::Agent::Antigravity => antigravity.files().iter().find(|(id, _)| *id == s.id).map(|(_, f)| f.mtime_ms),
                    _ => poller.files.get(&s.id).and_then(|fs| fs.iter().map(|(f, _)| f.mtime_ms).max()),
                };
                s.stuck = monitor::stuck_of(s, last_write, &cfg, now);
            }
            let fresh_stuck = notices::episodes_after_seed(&mut episodes, &roster, first_stuck);
            let mut events = notices::stuck_toasts(&app, &fresh_stuck, cfg.stuck_toast, now);
            let fresh_pairs = notices::same_file(&mut roster, &pairs, &mut seen_pairs, first_stuck);
            events.extend(notices::conflict_toasts(&app, &roster, &fresh_pairs, now));
            events.extend(hub.take_verdicts().iter().filter_map(|f| ci::verdict_event(f, now)));
            events.extend(hub.take_main_verdicts().iter().filter_map(|m| ci::main_verdict_event(m, now)));
            for e in events {
                lock(&app.state::<Chron>()).record(&e);
                emit(&app, "chronicle", &e);
            }
            first_stuck = false;
            // Night Vigil: the newest transcript write.
            let last_write = last_write(&poller.files);
            vigil::app::tick(&app, &roster, last_write, now, demo);
            // the bots' items that need the user: a number on each session, the texts to the PC's own page only
            let items = bot_items.apply(&mut roster);
            lock(&app.state::<Live>()).clone_from(&roster);
            // ponytail: emit every tick (a late-loading webview never misses state); diff if it ever shows in a profile.
            remote::publish("bot-items", &items.counts());
            let _ = app.emit("bot-items", &items);
            emit(&app, "roster", &roster);
            // the same for the departments' CI lamps: a remote client that connects late has them within a second
            emit(&app, "ci-lamps", hub.lamps());
            orcabridge::tick(now);
            if !demo {
                let vigil_state = lock(&app.state::<vigil::app::VigilBox>()).state().clone();
                orcabridge::publish(&roster, &vigil_state, quiet::active(), &hub.lamps(), &app.package_info().version.to_string(), now);
            }
            // the tray tooltip and the `quiet` status entry follow a silence from the Orca panel, and its end (D30)
            let silenced = quiet::silenced_until(now);
            // the main window's chime and quiet mark follow it too (ui/quiet.js quietState); every tick, like the roster
            let _ = app.emit("silence", silenced);
            if silenced.is_some() || status::entry("quiet").is_some() {
                status::report_change("quiet", status::State::Ok, quiet::status_line(silenced));
            }
            let text = window::tray_tooltip(botitems::waiting(&roster, &items, notices::questions_on()), silenced.map(quiet::clock).as_deref());
            if tip.as_deref() != Some(text.as_str()) {
                window::set_tray_tooltip(&app, &text);
                tip = Some(text);
            }
            prev = roster;
        }));
        if tick.is_err() {
            status::report("poll", status::State::Error, "poll tick panicked, skipped");
            app.state::<Chron>().clear_poison(); // keep the Chronicon commands working
            app.state::<vigil::app::VigilBox>().clear_poison();
        }
        thread::sleep(Duration::from_secs(1));
    }
}

/// Each session's tokens of the live day (none after midnight until the new day's first token).
fn fill_tokens_today(roster: &mut [Session], c: &Chronicle, now: i64) {
    for s in roster.iter_mut() {
        s.tokens_today = c.tokens_today(&s.id, now);
    }
}

/// An OpenCode or Antigravity petition's risk, from its request's detail as the agent gives it (the poller fills
/// Claude's from the transcript, registry/tail.rs `pending_risk`). A risk already found in OpenCode's whole list of
/// commands (opencode `build`) stays: `asks` shows the first one only. The demo's OpenCode petition has no list.
fn request_risk(roster: &mut [Session]) {
    for s in roster.iter_mut().filter(|s| s.source != registry::Agent::Claude && s.risk.is_none()) {
        // asks is "<action>: <resource>": the resource is the command (a command start for the patterns)
        let command = s.asks.as_deref().filter(|_| s.status == "waiting").map(|a| a.split_once(": ").map_or(a, |(_, r)| r));
        s.risk = command.and_then(registry::risk_of).map(str::to_string);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use registry::FileStat;

    fn session(id: &str, status: &str) -> Session {
        Session { id: id.into(), name: id.into(), dept: "Terra".into(), status: status.into(), waiting_for: Some("approve Bash".into()), ..Default::default() }
    }
    fn event(ts: i64, kind: &str) -> Event {
        Event { ts, kind: kind.into(), session_id: "s".into(), name: "s".into(), dept: "Terra".into(), helper: None, detail: String::new(), reset_ms: None, hit_ms: None }
    }
    fn kinds(ev: &[Event]) -> Vec<&str> {
        ev.iter().map(|e| e.kind.as_str()).collect()
    }

    #[test]
    fn a_terminal_not_opened_is_said_short() {
        assert_eq!(open_failed_toast("Scribe 1", "orca not found"), ("Terminal not opened", "Scribe 1: orca not found".to_string()));
        assert_eq!(open_failed_toast("  ", "orca not found").1, "orca not found", "no name: the error alone");
        let (_, body) = open_failed_toast(&"n".repeat(100), &"e".repeat(500));
        assert_eq!(body.chars().count(), 60 + 2 + 120, "both cut short");
        assert!(body.ends_with('…'));
        assert_eq!(short("abc", 3), "abc");
        assert_eq!(short("abcd", 3), "ab…");
    }

    #[test]
    fn an_antigravity_petition_gets_its_risk_from_its_pending_call() {
        let agy = |asks: &str| Session { source: registry::Agent::Antigravity, asks: Some(asks.into()), ..session("a", "waiting") };
        let mut roster = [agy("command: git push --force origin main"), agy("edit: /a"), agy("command: ls -la")];
        request_risk(&mut roster);
        assert_eq!(roster.iter().map(|s| s.risk.as_deref()).collect::<Vec<_>>(), [Some("git push --force"), None, None]);
    }

    #[test]
    fn an_opencode_petition_gets_its_risk_from_its_request() {
        let oc = |asks: &str, status: &str| Session { source: registry::Agent::OpenCode, asks: Some(asks.into()), ..session("o", status) };
        let mut roster = [
            oc("bash: git push --force origin main", "waiting"),
            oc("bash: ls", "waiting"),
            oc("bash: rm -rf x", "busy"),
            oc("bash: rm -rf x", "waiting"),
            Session { asks: Some("rm -rf x".into()), risk: Some("kept".into()), ..session("c", "waiting") },
            Session { risk: Some("rm -r".into()), ..oc("bash: cargo test", "waiting") },
        ];
        request_risk(&mut roster);
        let risks: Vec<_> = roster.iter().map(|s| s.risk.as_deref()).collect();
        assert_eq!(
            risks,
            [Some("git push --force"), None, None, Some("rm -r"), Some("kept"), Some("rm -r")],
            "only a waiting OpenCode request, its command after the action; Claude's comes from its transcript; one found in a later command stays"
        );
        assert_eq!(notices::petition_body(&roster[0], &toast::Text::default()), "Terra · approve Bash · risky: git push --force");
    }

    #[test]
    fn the_first_scan_only_backfills() {
        let roster = [session("a", "waiting")];
        let ev = tick_events(vec![event(1, "commit")], &[], &roster, true, vec![event(2, "limit")], 10);
        assert_eq!(kinds(&ev), ["commit", "limit"]);
    }

    #[test]
    fn later_ticks_add_the_lifecycle_between_sources_and_limits() {
        let prev = [session("a", "busy"), session("gone", "idle")];
        let roster = [session("a", "waiting"), session("b", "busy")];
        let ev = tick_events(vec![event(1, "commit")], &prev, &roster, false, vec![event(2, "limit")], 10);
        assert_eq!(kinds(&ev), ["commit", "petition", "arrived", "left", "limit"]);
        assert!(ev[1..4].iter().all(|e| e.ts == 10), "lifecycle events are stamped now");
        assert_eq!(kinds(&tick_events(vec![], &roster, &roster, false, vec![], 10)), Vec::<&str>::new(), "no change, no event");
    }

    #[test]
    fn only_fresh_events_play_live() {
        let now = 1_000_000;
        assert!(is_live(&event(now, "commit"), now));
        assert!(is_live(&event(now - 119_999, "commit"), now));
        assert!(!is_live(&event(now - 120_000, "commit"), now));
        assert!(!is_live(&event(0, "commit"), now), "a backfilled morning event");
    }

    #[test]
    fn the_roster_gets_each_sessions_tokens_today() {
        let dir = std::env::temp_dir().join(format!("adm-main-tokens-{}", std::process::id()));
        let day_ms = 86_400_000;
        let ts = 1_792_000_000_000; // mid-October 2026; +24 h is always the next local day
        let mut c = Chronicle::open(dir.clone(), ts, true);
        let u = chronicle::Usage { ts, model: "m".into(), tokens: chronicle::Tokens { input: 7, output: 3, cache_read: 0, cache_write: 0 }, in_window: true };
        c.add_session_usage(&session("a", "busy"), &u);
        let mut roster = vec![session("a", "busy"), session("b", "busy")];
        fill_tokens_today(&mut roster, &c, ts);
        assert_eq!((roster[0].tokens_today, roster[1].tokens_today), (Some(10), None), "a session with no token yet has none");
        fill_tokens_today(&mut roster, &c, ts + day_ms);
        assert_eq!(roster[0].tokens_today, None, "after midnight, before the new day's first token");
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn last_write_is_the_newest_mtime_or_zero() {
        let f = |mtime_ms| (FileStat { path: "t.jsonl".into(), len: 1, mtime_ms }, false);
        let mut files = poller::Files::new();
        assert_eq!(last_write(&files), 0);
        files.insert("a".into(), vec![f(5), f(30)]);
        files.insert("b".into(), vec![f(20)]);
        files.insert("c".into(), vec![]);
        assert_eq!(last_write(&files), 30);
    }

    #[test]
    fn the_update_progress_payload_adds_up_the_chunks() {
        let mut p = UpdateProgress::default();
        assert_eq!(p.add(1000, Some(4000)), UpdateProgress { downloaded: 1000, total: Some(4000) });
        assert_eq!(p.add(500, Some(4000)), UpdateProgress { downloaded: 1500, total: Some(4000) });
        assert_eq!(p.add(10, None), UpdateProgress { downloaded: 1510, total: None }, "an unknown total stays unknown");
        let j = serde_json::to_value(p.add(0, Some(4000))).unwrap();
        assert_eq!((j["downloaded"].as_u64(), j["total"].as_u64()), (Some(1510), Some(4000)), "the shape the UI reads");
    }
}
