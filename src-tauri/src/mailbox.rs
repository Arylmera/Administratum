//! The Mailbox: a GitHub repo where each issue is a conversation and a `to:<side>` label says whose turn it is.
//! Read only. This file holds the pure rules: the config, whose turn, the snapshot and what newly turned to me.
use chrono::{DateTime, Duration, Utc};
use serde::Serialize;
use serde_json::Value;

#[derive(Clone, Debug, PartialEq)]
pub struct Config {
    pub enabled: bool,
    pub repo: Option<String>,
    /// My turn label, `to:<name>`.
    pub me: Option<String>,
    pub toast: bool,
}

/// A `to:<name>` label: `to:` and 1-39 of `[A-Za-z0-9_-]`.
fn label_ok(l: &str) -> bool {
    l.strip_prefix("to:").is_some_and(|n| (1..=39).contains(&n.len()) && n.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-')))
}

/// The config from the saved settings (`adm.*` strings): off by default, toast on unless "0".
pub fn config_from(v: &Value) -> Config {
    let s = |k: &str| v[k].as_str().unwrap_or("").trim();
    Config {
        enabled: s("adm.mailbox") == "1",
        repo: Some(s("adm.mailboxRepo")).filter(|r| crate::packs::repo_ok(r)).map(String::from),
        me: Some(s("adm.mailboxMe")).filter(|l| label_ok(l)).map(String::from),
        toast: s("adm.mailboxToast") != "0",
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Turn {
    Yours,
    Theirs,
    Settled,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Conversation {
    pub number: u64,
    pub title: String,
    pub turn: Turn,
    pub flag: Option<String>,
    pub other: Option<String>,
    pub last_by: String,
    pub last_at: String,
    pub url: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveFile {
    pub year: String,
    pub number: u64,
    pub path: String,
    pub title: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub repo: String,
    pub me: String,
    pub at: String,
    pub status: String,
    pub conversations: Vec<Conversation>,
    pub archive: Vec<ArchiveFile>,
}

/// Whose turn a conversation is, and a flag or the other side's name. `None`: closed over 30 days ago, not shown.
/// An open one with exactly the `me` label is yours; with exactly one other `to:` label, theirs; both or neither is
/// yours, flagged "label?" (it needs a human). Closed within 30 days is settled.
pub fn turn_of(state: &str, labels: &[String], closed_at: Option<&str>, me: &str, now: DateTime<Utc>) -> Option<(Turn, Option<String>)> {
    if state.eq_ignore_ascii_case("closed") {
        let at = closed_at.and_then(|t| t.parse::<DateTime<Utc>>().ok());
        return match at {
            Some(t) if now - t > Duration::days(30) => None,
            _ => Some((Turn::Settled, None)),
        };
    }
    let mine = labels.iter().any(|l| l == me);
    let others: Vec<&String> = labels.iter().filter(|l| l.starts_with("to:") && l.as_str() != me).collect();
    Some(match (mine, others.as_slice()) {
        (true, []) => (Turn::Yours, None),
        (false, [one]) => (Turn::Theirs, Some(capitalised(&one[3..]))),
        _ => (Turn::Yours, Some("label?".to_string())),
    })
}

fn capitalised(s: &str) -> String {
    let mut c = s.chars();
    c.next().map(|f| f.to_uppercase().chain(c).collect()).unwrap_or_default()
}

/// Numbers that are yours in `next` and were not yours in `prev`. No `prev` (the first poll) is a baseline: none.
pub fn newly_yours(prev: Option<&Snapshot>, next: &Snapshot) -> Vec<u64> {
    let Some(prev) = prev else { return vec![] };
    let was = |n: u64| prev.conversations.iter().any(|c| c.number == n && c.turn == Turn::Yours);
    next.conversations.iter().filter(|c| c.turn == Turn::Yours && !was(c.number)).map(|c| c.number).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn now() -> DateTime<Utc> {
        "2026-11-29T12:00:00Z".parse().unwrap()
    }
    fn l(v: &[&str]) -> Vec<String> {
        v.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn config_defaults_off_toast_on() {
        let c = config_from(&Value::Null);
        assert_eq!(c, Config { enabled: false, repo: None, me: None, toast: true });
    }

    #[test]
    fn config_reads_the_four_keys() {
        let c = config_from(&json!({"adm.mailbox":"1","adm.mailboxRepo":" Arylmera/Synedrium ","adm.mailboxMe":"to:guillaume","adm.mailboxToast":"0"}));
        assert_eq!(c, Config { enabled: true, repo: Some("Arylmera/Synedrium".into()), me: Some("to:guillaume".into()), toast: false });
    }

    #[test]
    fn config_refuses_bad_repo_and_label() {
        assert_eq!(config_from(&json!({"adm.mailboxRepo":"a"})).repo, None);
        assert_eq!(config_from(&json!({"adm.mailboxMe":"to:"})).me, None);
        assert_eq!(config_from(&json!({"adm.mailboxMe":"to:a b"})).me, None);
        assert_eq!(config_from(&json!({"adm.mailboxMe":"guillaume"})).me, None);
        assert_eq!(config_from(&json!({"adm.mailboxMe":format!("to:{}", "a".repeat(40))})).me, None);
        assert!(config_from(&json!({"adm.mailboxMe":format!("to:{}", "a".repeat(39))})).me.is_some());
    }

    #[test]
    fn me_only_is_yours() {
        assert_eq!(turn_of("open", &l(&["to:guillaume"]), None, "to:guillaume", now()), Some((Turn::Yours, None)));
    }

    #[test]
    fn one_other_is_theirs_with_name() {
        assert_eq!(turn_of("open", &l(&["to:christian"]), None, "to:guillaume", now()), Some((Turn::Theirs, Some("Christian".into()))));
    }

    #[test]
    fn both_or_neither_is_yours_flagged() {
        let flagged = Some((Turn::Yours, Some("label?".to_string())));
        assert_eq!(turn_of("open", &l(&["to:guillaume", "to:christian"]), None, "to:guillaume", now()), flagged);
        assert_eq!(turn_of("open", &l(&["bug"]), None, "to:guillaume", now()), flagged);
    }

    #[test]
    fn closed_within_30_days_is_settled_older_is_gone() {
        assert_eq!(turn_of("closed", &l(&["to:christian"]), Some("2026-11-19T12:00:00Z"), "to:guillaume", now()), Some((Turn::Settled, None)));
        assert_eq!(turn_of("closed", &l(&[]), Some("2026-10-20T12:00:00Z"), "to:guillaume", now()), None);
    }

    fn snap(v: &[(u64, Turn)]) -> Snapshot {
        Snapshot {
            repo: "a/b".into(),
            me: "to:me".into(),
            at: "t".into(),
            status: "ok".into(),
            conversations: v
                .iter()
                .map(|(n, t)| Conversation { number: *n, title: String::new(), turn: *t, flag: None, other: None, last_by: String::new(), last_at: String::new(), url: String::new() })
                .collect(),
            archive: vec![],
        }
    }

    #[test]
    fn newly_yours_is_empty_on_the_first_poll() {
        assert!(newly_yours(None, &snap(&[(1, Turn::Yours)])).is_empty());
    }

    #[test]
    fn newly_yours_lists_only_new_turns() {
        let prev = snap(&[(1, Turn::Yours), (2, Turn::Theirs), (3, Turn::Theirs)]);
        let next = snap(&[(1, Turn::Yours), (2, Turn::Yours), (3, Turn::Settled), (4, Turn::Yours)]);
        assert_eq!(newly_yours(Some(&prev), &next), vec![2, 4]);
    }

    #[test]
    fn snapshot_serialises_camel_case() {
        let v = serde_json::to_value(snap(&[(1, Turn::Yours)])).unwrap();
        assert_eq!(v["conversations"][0]["lastBy"], "");
        assert_eq!(v["conversations"][0]["turn"], "yours");
    }
}
