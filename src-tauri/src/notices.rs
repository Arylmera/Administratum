//! What a poll tick says: the toasts and events of new petitions, questions, stale petitions, usage-limit waves, token
//! alerts, stuck sessions and files edited twice, with the settings panel's switches for them. The poll loop (main.rs)
//! calls these and records the events they return; the wording is toast.rs, the rules are registry::Tracker and monitor.rs.
use crate::{
    chronicle::{self, Event, Tithe},
    emit, mask, monitor, quiet,
    registry::{self, Session, Tracker},
    settings, toast,
};
use std::sync::atomic::{AtomicBool, AtomicI64, Ordering};
use tauri::AppHandle;
use tauri_plugin_notification::NotificationExt;

/// Stale-petition mark in ms, set from the settings panel (default `registry::STALE_MS`).
static STALE_MS: AtomicI64 = AtomicI64::new(registry::STALE_MS);

#[tauri::command]
pub fn set_stale_minutes(minutes: u32) {
    STALE_MS.store(i64::from(minutes.clamp(1, 120)) * 60_000, Ordering::Relaxed);
}

/// Question petitions (a turn ending on a question) from the settings panel: shown at all, and toasted.
static QUESTIONS: AtomicBool = AtomicBool::new(true);
static QUESTION_TOAST: AtomicBool = AtomicBool::new(true);

#[tauri::command]
pub fn set_question_prefs(enabled: bool, toast: bool) {
    QUESTIONS.store(enabled, Ordering::Relaxed);
    QUESTION_TOAST.store(toast, Ordering::Relaxed);
}

/// Whether question petitions are shown at all: the tray and the Orca panel count by it, as the hall does.
pub fn questions_on() -> bool {
    QUESTIONS.load(Ordering::Relaxed)
}

/// The saved choices put in force before the first tick (setup, like quiet hours): the settings panel only pushes them
/// once the webview is up, and a session already waiting at a restart would be told by the defaults.
pub fn seed(saved: &serde_json::Value) {
    let (on, toast) = settings::questions_from(saved);
    set_question_prefs(on, toast);
    if let Some(m) = settings::stale_minutes_from(saved) {
        set_stale_minutes(m);
    }
}

/// Sessions newly past the token alert. The first tick only seeds `alerts`: a session already past the mark
/// before this start toasts no more.
pub fn alerts_after_seed(alerts: &mut monitor::Alerts, tithe: &Tithe, limit: Option<u64>, first: bool) -> Vec<(String, chronicle::SessionTithe)> {
    let over = alerts.over(tithe, limit);
    if first {
        vec![]
    } else {
        over
    }
}

/// Sessions with a new stuck episode. The first tick only seeds `episodes`: a session already stuck before this
/// start toasts no more.
pub fn episodes_after_seed<'a>(episodes: &mut monitor::Episodes, roster: &'a [Session], first: bool) -> Vec<&'a Session> {
    let fresh = episodes.fresh(roster);
    if first {
        vec![]
    } else {
        fresh
    }
}

/// The token alert's toasts (quiet hours respected) and their Chronicon events.
pub fn token_alerts(app: &AppHandle, over: Vec<(String, chronicle::SessionTithe)>, now_ms: i64) -> Vec<Event> {
    let words = toast::get();
    let quiet = quiet::active();
    over.into_iter()
        .map(|(id, s)| {
            let count = monitor::fmt_tokens(s.fresh);
            if !quiet {
                let title = toast::fill(&words.tokens, &s.name).replace("{count}", &count);
                let _ = app.notification().builder().title(title).body(format!("{} · {count} new tokens today", s.dept)).show();
            }
            Event { ts: now_ms, kind: "token-alert".into(), session_id: id, name: s.name, dept: s.dept, helper: None, detail: count, reset_ms: None, hit_ms: None }
        })
        .collect()
}

/// New stuck episodes: a toast each when wanted (quiet hours respected; never for the break-out room), and their
/// Chronicon events.
pub fn stuck_toasts(app: &AppHandle, fresh: &[&Session], toast_on: bool, now_ms: i64) -> Vec<Event> {
    let words = toast::get();
    let quiet = quiet::active();
    fresh
        .iter()
        .filter_map(|s| {
            let detail = monitor::stuck_detail(s.stuck.as_ref()?, now_ms);
            if toast_on && !quiet && !s.temp {
                let _ = app.notification().builder().title(toast::fill(&words.stuck, &s.name)).body(format!("{} · {detail}", s.dept)).show();
            }
            Some(Event::for_session(now_ms, "stuck", s, detail))
        })
        .collect()
}

/// Sets each session's `same_file` (its first pair; the file's name, never its path) and returns the pairs not seen
/// before (`seen`: by both ids and the path key). The first tick only seeds `seen`: an overlap from before this start
/// toasts no more.
// ponytail: `seen` keeps every pair of this run (a few bytes each); one toast per pair and path is the rule.
pub fn same_file<'a>(roster: &mut [Session], pairs: &'a [chronicle::conflict::Pair], seen: &mut std::collections::HashSet<String>, first: bool) -> Vec<&'a chronicle::conflict::Pair> {
    let name = |roster: &[Session], id: &str| roster.iter().find(|s| s.id == id).map(|s| s.name.clone()).unwrap_or_default();
    for p in pairs.iter().rev() {
        // reversed: the first pair of a session is the one it keeps
        let file = chronicle::conflict::file_name(&p.path).to_string();
        let (na, nb) = (name(roster, &p.a), name(roster, &p.b));
        for s in roster.iter_mut() {
            if s.id == p.a {
                s.same_file = Some(registry::SameFile { file: file.clone(), other: nb.clone() });
            } else if s.id == p.b {
                s.same_file = Some(registry::SameFile { file: file.clone(), other: na.clone() });
            }
        }
    }
    let fresh: Vec<_> = pairs.iter().filter(|p| seen.insert(format!("{}\n{}\n{}", p.a, p.b, p.key))).collect();
    if first {
        vec![]
    } else {
        fresh
    }
}

/// New same-file pairs: a toast each (quiet hours respected; never for the break-out room) and a `conflict` event on the first session of the pair.
pub fn conflict_toasts(app: &AppHandle, roster: &[Session], fresh: &[&chronicle::conflict::Pair], now_ms: i64) -> Vec<Event> {
    let quiet = quiet::active();
    fresh
        .iter()
        .filter_map(|p| {
            let (a, b) = (roster.iter().find(|s| s.id == p.a)?, roster.iter().find(|s| s.id == p.b)?);
            let detail = format!("{} · {}", chronicle::conflict::file_name(&p.path), b.name);
            if !quiet && !a.temp && !b.temp {
                // the break-out room is quiet, as for stuck toasts
                let _ = app.notification().builder().title(format!("{} and {} edit the same file", a.name, b.name)).body(&detail).show();
            }
            Some(Event::for_session(now_ms, "conflict", a, detail))
        })
        .collect()
}

/// This tick's toasts and UI events: new petitions, questions, stale petitions, and usage-limit waves. Returns the
/// waves' Chronicon events. `first`: the app's first tick, whose limits were reached before it started.
pub fn notify(app: &AppHandle, tracker: &mut Tracker, roster: &[Session], first: bool, now_ms: i64) -> Vec<Event> {
    let words = toast::get();
    let quiet = quiet::active();
    for s in tracker.new_petitions(roster) {
        if !quiet {
            let body = petition_body(&s, &words);
            toast::petition_toast(app, &s, toast::fill(&words.petition, &s.name), body);
        }
        emit(app, "petition", &s);
    }
    // Questions never go stale: one toast (if wanted) and one chime per episode.
    for s in tracker.new_questions(roster) {
        if !questions_on() {
            continue;
        }
        if QUESTION_TOAST.load(Ordering::Relaxed) && !quiet {
            let q = s.question.clone().unwrap_or_default();
            let q = registry::clip_to(&mask::mask(&q), 120);
            let _ = app.notification().builder().title(toast::fill(&words.question, &s.name)).body(format!("{} · {q}", s.dept)).show();
        }
        emit(app, "question", &s);
    }
    // ponytail: the tracker compares against registry::STALE_MS; shifting "now" applies the user's mark.
    let shift = registry::STALE_MS - STALE_MS.load(Ordering::Relaxed);
    for s in tracker.stale_petitions(roster, now_ms + shift) {
        if s.temp {
            continue; // the break-out room is quiet: a temp petition toasts once, never as stale
        }
        let body = petition_body(&s, &words);
        toast::petition_toast(app, &s, toast::fill(&words.stale, &s.name), body);
        emit(app, "petition-stale", &s);
    }
    let mut limit_events = vec![];
    if first {
        // A session already sealed before this app start is not a new wave: seed the tracker,
        // but skip the toast, the chime event and the Chronicon record for it.
        tracker.new_limits(roster);
    } else {
        for wave in tracker.new_limits(roster) {
            let reset = wave[0].limit.as_ref().and_then(|l| l.reset_ms);
            let time = reset.map_or_else(|| "later".to_string(), toast::hhmm);
            let loud: Vec<&Session> = wave.iter().filter(|s| !s.temp).collect(); // the break-out room seals in silence
            if !quiet && !loud.is_empty() {
                let names: Vec<&str> = loud.iter().map(|s| s.name.as_str()).collect();
                let body = if loud.len() == 1 { format!("{} · {}", loud[0].dept, loud[0].limit.as_ref().map_or("", |l| l.text.as_str())) } else { names.join(", ") };
                let _ = app.notification().builder().title(toast::limit_title(&words, &names, &time)).body(body).show();
            }
            if !loud.is_empty() {
                emit(app, "limit", loud.len());
            }
            for s in &wave {
                limit_events.push(limit_event(now_ms, s, time.clone()));
            }
        }
    }
    limit_events
}

/// A petition toast's body: the department, what it waits for, and the reason when its command is risky.
pub fn petition_body(s: &Session, words: &toast::Text) -> String {
    let body = format!("{} · {}", s.dept, s.waiting_for.clone().unwrap_or_else(|| words.needed.clone()));
    s.risk.as_ref().map_or_else(|| body.clone(), |r| format!("{body} · risky: {r}"))
}

/// A session's `limit` event, with its reset hour and hit time (the usage window's ceilings, chronicle::window_of).
fn limit_event(now_ms: i64, s: &Session, time: String) -> Event {
    let (reset_ms, hit_ms) = s.limit.as_ref().map_or((None, None), |l| (l.reset_ms, l.hit_ms));
    Event { reset_ms, hit_ms, ..Event::for_session(now_ms, "limit", s, time) }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn session(id: &str, status: &str) -> Session {
        Session { id: id.into(), name: id.into(), dept: "Terra".into(), status: status.into(), waiting_for: Some("approve Bash".into()), ..Default::default() }
    }

    #[test]
    fn saved_choices_hold_before_the_panel_pushes_them() {
        let now = || (QUESTIONS.load(Ordering::Relaxed), QUESTION_TOAST.load(Ordering::Relaxed), STALE_MS.load(Ordering::Relaxed));
        assert_eq!(now(), (true, true, registry::STALE_MS), "the defaults");
        seed(&serde_json::json!({"adm.questions": "0", "adm.questionToast": "0", "adm.settings": r#"{"staleMin":12}"#}));
        assert_eq!(now(), (false, false, 12 * 60_000));
        seed(&serde_json::json!({}));
        assert_eq!(now(), (true, true, 12 * 60_000), "nothing saved: questions on; the mark is left as it is");
        set_stale_minutes(5);
    }

    #[test]
    fn same_file_tags_both_sessions_and_toasts_once_per_pair_and_path() {
        use chronicle::conflict::Pair;
        let pair = |a: &str, b: &str, path: &str| Pair { a: a.into(), b: b.into(), path: path.into(), key: path.to_lowercase() };
        let mut roster = [session("a", "busy"), session("b", "busy"), session("c", "idle")];
        let pairs = [pair("a", "b", r"C:\git\Terra\ui\app.js")];
        let mut seen = std::collections::HashSet::new();
        assert!(same_file(&mut roster, &pairs, &mut seen, true).is_empty(), "the first tick seeds");
        assert_eq!(roster[0].same_file, Some(registry::SameFile { file: "app.js".into(), other: "b".into() }), "the name, never the path");
        assert_eq!(roster[1].same_file.as_ref().map(|f| f.other.as_str()), Some("a"));
        assert_eq!(roster[2].same_file, None);
        let more = [pairs[0].clone(), pair("a", "c", r"C:\git\Terra\ui\app.js"), pair("a", "b", r"C:\git\Terra\ui\b.js")];
        let fresh: Vec<_> = same_file(&mut roster, &more, &mut seen, false).into_iter().map(|p| (p.b.as_str(), p.key.as_str())).collect();
        assert_eq!(fresh, [("c", r"c:\git\terra\ui\app.js"), ("b", r"c:\git\terra\ui\b.js")], "a new pair or a new path toasts; a seen one does not");
        assert!(same_file(&mut roster, &more, &mut seen, false).is_empty(), "once each");
    }

    #[test]
    fn a_limit_event_carries_the_reset_and_the_hit() {
        let limit = Some(registry::Limit { reset_ms: Some(9_000), hit_ms: Some(4_000), text: "x".into() });
        let e = limit_event(10, &Session { limit, ..session("a", "idle") }, "14:00".into());
        assert_eq!((e.kind.as_str(), e.ts, e.reset_ms, e.hit_ms, e.detail.as_str()), ("limit", 10, Some(9_000), Some(4_000), "14:00"));
    }

    fn tithe(day: &str, fresh: &[(&str, u64)]) -> Tithe {
        let mut t = Tithe::new(day);
        for (id, n) in fresh {
            t.by_session.insert((*id).into(), chronicle::SessionTithe { name: (*id).into(), dept: "Terra".into(), fresh: *n, total: *n });
        }
        t
    }

    #[test]
    fn the_first_tick_seeds_the_token_alerts() {
        let mut alerts = monitor::Alerts::default();
        let ids = |v: Vec<(String, chronicle::SessionTithe)>| v.into_iter().map(|(id, _)| id).collect::<Vec<_>>();
        let t = tithe("2026-10-17", &[("a", 500), ("b", 10)]);
        assert!(alerts_after_seed(&mut alerts, &t, Some(100), true).is_empty(), "already over at start: no toast");
        assert!(alerts_after_seed(&mut alerts, &t, Some(100), false).is_empty(), "and none on the next tick either");
        let t = tithe("2026-10-17", &[("a", 600), ("b", 150)]);
        assert_eq!(ids(alerts_after_seed(&mut alerts, &t, Some(100), false)), ["b"], "a later crossing toasts");
    }

    #[test]
    fn the_first_tick_seeds_the_stuck_episodes() {
        let mut episodes = monitor::Episodes::default();
        let stuck = Some(registry::Stuck { kind: "silent".into(), since_ms: 5, tool: None, count: 0 });
        let a = Session { stuck: stuck.clone(), ..session("a", "busy") };
        let ids = |v: Vec<&Session>| v.into_iter().map(|s| s.id.clone()).collect::<Vec<_>>();
        assert!(episodes_after_seed(&mut episodes, std::slice::from_ref(&a), true).is_empty(), "already stuck at start: no toast");
        assert!(episodes_after_seed(&mut episodes, std::slice::from_ref(&a), false).is_empty(), "and none on the next tick either");
        let roster = [a, Session { stuck, ..session("b", "busy") }];
        assert_eq!(ids(episodes_after_seed(&mut episodes, &roster, false)), ["b"], "a later episode toasts");
    }
}
