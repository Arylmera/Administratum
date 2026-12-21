//! Quiet hours: a daily window (minutes after midnight, local clock) in which a new petition, question or usage limit
//! neither toasts nor chimes; a petition turning stale still does. The UI owns the setting and pushes it (set_quiet).
//! Beside it, a silence of an hour from the Orca panel (spec 2026-12-06-orca-panel-actions-design.md, D30): in memory
//! only, never written to the settings, so the window the UI owns stays its own.
use chrono::{Local, TimeZone, Timelike};
use std::sync::atomic::{AtomicBool, AtomicI64, AtomicU16, Ordering};

static ON: AtomicBool = AtomicBool::new(false);
static FROM: AtomicU16 = AtomicU16::new(22 * 60);
static TO: AtomicU16 = AtomicU16::new(8 * 60);
/// The silence's end (ms), 0 for none.
static SILENT_UNTIL: AtomicI64 = AtomicI64::new(0);
/// How long one silence lasts.
pub const SILENCE_MS: i64 = 60 * 60 * 1000;

/// Whether `now` lies in [from, to); a window with to < from spans midnight; from == to is never quiet.
pub fn in_window(now: u16, from: u16, to: u16) -> bool {
    if from < to {
        now >= from && now < to
    } else if from > to {
        now >= from || now < to
    } else {
        false
    }
}

/// From the settings panel (set_quiet); out-of-range minutes are clamped to the day's last minute.
pub fn set(enabled: bool, from: u16, to: u16) {
    ON.store(enabled, Ordering::Relaxed);
    FROM.store(from.min(1439), Ordering::Relaxed);
    TO.store(to.min(1439), Ordering::Relaxed);
}

/// Quiet right now, by the PC's clock: the window, or a silence not yet over.
pub fn active() -> bool {
    let n = Local::now();
    let window = ON.load(Ordering::Relaxed) && in_window((n.hour() * 60 + n.minute()) as u16, FROM.load(Ordering::Relaxed), TO.load(Ordering::Relaxed));
    window || silenced_until(crate::now_ms()).is_some()
}

/// The silence's end after a click: an hour from `now` when `on` (a second click restarts the hour, never adds one),
/// none when not.
pub fn silence_end(on: bool, now: i64) -> i64 {
    if on {
        now + SILENCE_MS
    } else {
        0
    }
}

/// The end of a silence still running at `now`, else None.
pub fn running(until: i64, now: i64) -> Option<i64> {
    (until > now).then_some(until)
}

/// Silence for an hour, or lift the silence (the Orca panel's button).
pub fn silence(on: bool, now: i64) {
    SILENT_UNTIL.store(silence_end(on, now), Ordering::Relaxed);
}

/// The end of the silence running now, if any.
pub fn silenced_until(now: i64) -> Option<i64> {
    running(SILENT_UNTIL.load(Ordering::Relaxed), now)
}

/// `hh:mm` of `ms` on the PC's clock, as the status entry and the tray tooltip say it.
pub fn clock(ms: i64) -> String {
    Local.timestamp_millis_opt(ms).single().map(|t| t.format("%H:%M").to_string()).unwrap_or_default()
}

/// The `quiet` status entry's message (D30): the silence while it runs, else that none runs.
pub fn status_line(until: Option<i64>) -> String {
    match until {
        Some(t) => format!("silenced until {} (from the Orca panel)", clock(t)),
        None => "not silenced".into(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn window() {
        assert!(in_window(600, 540, 1020), "plain window");
        assert!(!in_window(1020, 540, 1020), "end is exclusive");
        assert!(in_window(540, 540, 1020), "start is inclusive");
        assert!(in_window(1380, 1320, 480) && in_window(0, 1320, 480) && in_window(479, 1320, 480), "over midnight");
        assert!(!in_window(480, 1320, 480) && !in_window(720, 1320, 480), "outside the night window");
        assert!(!in_window(600, 600, 600), "from == to is never quiet");
    }

    #[test]
    fn a_silence_lasts_an_hour_and_can_be_lifted() {
        let now = 1_765_000_000_000;
        let end = silence_end(true, now);
        assert_eq!(end, now + SILENCE_MS);
        assert_eq!(silence_end(true, now + 1000), now + 1000 + SILENCE_MS, "a second click restarts the hour, it never adds one");
        assert_eq!(running(end, now), Some(end));
        assert_eq!(running(end, end - 1), Some(end), "still running a millisecond before its end");
        assert_eq!(running(end, end), None, "over at its end");
        assert_eq!(running(silence_end(false, now), now), None, "lifted");
        assert_eq!(status_line(None), "not silenced");
        assert!(status_line(Some(end)).starts_with("silenced until ") && status_line(Some(end)).ends_with(" (from the Orca panel)"));
    }
}
