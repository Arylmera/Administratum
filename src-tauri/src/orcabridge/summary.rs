//! What the Orca panel shows (spec docs/superpowers/specs/2026-12-06-orca-panel-design.md): the sessions Orca does
//! not host (O4), every session waiting on the user (O5) and the app's own state (O7). Built from the roster after
//! each poll tick and served by `GET /orca/summary` (D20, D21).
//! D22: no path field of a session is ever copied (no `cwd`, transcript, worktree, task line); `title` and `asks`
//! come from transcripts, so they pass `mask::mask` and are capped.

use crate::registry::{self, Session};
use serde::Serialize;

use super::protocol::{valid_session, MAX_ID, MAX_SNAPSHOT, MAX_TITLE, PROTOCOL};

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Summary {
    pub protocol: u32,
    pub app: String,
    pub at: i64,
    pub outside: Vec<Outside>,
    pub petitions: Vec<Petition>,
    pub vigil: Vigil,
    pub quiet: bool,
    /// The acts the app takes now (D27 of the actions spec): set by `publish` from the switch, empty while off.
    pub actions: Vec<String>,
    /// The end of a silence from the panel (D30), apart from `quiet`: the panel can lift the silence, never the window.
    pub silenced_until: Option<i64>,
    /// The departments' main CI lamps (D32): the department and the state, never the folder, branch or commit.
    pub ci: Vec<CiLamp>,
    /// The theme chosen in Administratum and its colours (O11, O12).
    #[serde(flatten)]
    pub look: super::look::Look,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Outside {
    /// The session id, only when the panel can open the session (D31: a claude.ai URL); the panel sends it back,
    /// never a URL.
    pub id: Option<String>,
    pub name: String,
    pub dept: String,
    pub agent: registry::Agent,
    pub status: String,
    pub since_ms: i64,
    pub title: Option<String>,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Petition {
    pub name: String,
    pub dept: String,
    pub agent: registry::Agent,
    pub since_ms: i64,
    /// The petition's question, else the closing question of the turn.
    pub asks: Option<String>,
    /// Its Orca terminal, when it has a valid one: the panel focuses it on click.
    pub terminal_id: Option<String>,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CiLamp {
    pub dept: String,
    pub state: registry::CiStatus,
    /// The failed check's name, masked and capped.
    pub failed: Option<String>,
}

/// The lamps as the panel may see them (D32); at most `MAX_SNAPSHOT`.
pub fn lamps(all: &[crate::ci::Lamp]) -> Vec<CiLamp> {
    all.iter().take(MAX_SNAPSHOT).map(|l| CiLamp { dept: text(&l.dept, MAX_ID), state: l.state, failed: opt(&l.failed, MAX_ID) }).collect()
}

/// The id the panel may name to open a session (D31): a valid claude.ai URL and an id of the checked shape.
fn openable(s: &Session) -> Option<String> {
    (s.web.as_deref().is_some_and(registry::valid_claude_web_url) && valid_session(&s.id)).then(|| s.id.clone())
}

#[derive(Serialize, Debug, Clone, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Vigil {
    pub armed: bool,
    pub deadline: Option<i64>,
}

/// Masked and capped in characters.
fn text(s: &str, max: usize) -> String {
    registry::clip_to(&crate::mask::mask(s), max)
}

fn opt(s: &Option<String>, max: usize) -> Option<String> {
    s.as_deref().filter(|t| !t.trim().is_empty()).map(|t| text(t, max))
}

/// Who waits on the user, for the panel, by the tray's rule (`Session::waits_on_person`); at most `MAX_SNAPSHOT`.
pub fn petitions(roster: &[Session], questions: bool) -> Vec<Petition> {
    roster
        .iter()
        .filter(|s| s.waits_on_person(questions))
        .take(MAX_SNAPSHOT)
        .map(|s| Petition {
            name: text(&s.name, MAX_ID),
            dept: text(&s.dept, MAX_ID),
            agent: s.source,
            since_ms: s.since_ms,
            asks: opt(&s.asks, MAX_TITLE).or_else(|| opt(&s.question, MAX_TITLE)),
            terminal_id: s.orca.clone().filter(|t| registry::valid_orca_handle(t)),
        })
        .collect()
}

/// `in_orca`: whether Orca hosts the session (F37: a terminal handle, or an agent the plugin reported under its id).
pub fn build(roster: &[Session], in_orca: &dyn Fn(&Session) -> bool, vigil: &crate::vigil::VigilState, quiet: bool, look: super::look::Look, app: &str, at: i64) -> Summary {
    let outside = roster
        .iter()
        .filter(|s| !in_orca(s))
        .take(MAX_SNAPSHOT)
        .map(|s| Outside {
            id: openable(s),
            name: text(&s.name, MAX_ID),
            dept: text(&s.dept, MAX_ID),
            agent: s.source,
            status: text(&s.status, MAX_ID),
            since_ms: s.since_ms,
            title: opt(&s.title, MAX_TITLE),
        })
        .collect();
    Summary {
        protocol: PROTOCOL,
        app: text(app, MAX_ID),
        at,
        outside,
        petitions: Vec::new(),
        vigil: Vigil { armed: vigil.armed, deadline: vigil.deadline },
        quiet,
        actions: Vec::new(),
        silenced_until: None,
        ci: Vec::new(),
        look,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const T1: &str = "term_00000000-0000-4000-8000-000000000001";
    const SENTINEL: &str = "C:/SENTINEL-PATH/secret-project";

    fn session(id: &str, status: &str) -> Session {
        Session { id: id.into(), name: format!("n-{id}"), dept: "Dept".into(), status: status.into(), since_ms: 5, ..Default::default() }
    }

    fn nobody(_: &Session) -> bool {
        false
    }

    #[test]
    fn outside_is_every_session_orca_does_not_host() {
        let mut a = session("a", "busy");
        a.orca = Some(T1.into());
        let b = session("b", "busy");
        let c = session("c", "idle");
        let in_orca = |s: &Session| s.orca.is_some() || s.id == "c"; // c: a chat session the plugin reported (F37)
        let sum = build(&[a, b, c], &in_orca, &Default::default(), false, Default::default(), "0.20.0", 1);
        assert_eq!(sum.outside.iter().map(|o| o.name.as_str()).collect::<Vec<_>>(), ["n-b"]);
    }

    #[test]
    fn petitions_follow_the_trays_rule_orcas_own_included() {
        let mut a = session("a", "waiting");
        a.orca = Some(T1.into());
        a.asks = Some("Allow Bash: cargo test?".into());
        let mut b = session("b", "idle");
        b.question = Some("Shall I push?".into());
        let c = session("c", "busy");
        let mut d = session("d", "waiting");
        d.orca = Some("not-a-handle".into());
        let roster = [a, b, c, d];
        let all = petitions(&roster, true);
        assert_eq!(all.len(), crate::botitems::waiting(&roster, &Default::default(), true), "the tray and the panel count the same sessions");
        assert_eq!(all[0].asks.as_deref(), Some("Allow Bash: cargo test?"));
        assert_eq!(all[0].terminal_id.as_deref(), Some(T1));
        assert_eq!(all[1].asks.as_deref(), Some("Shall I push?"), "a question when there is no petition text");
        assert_eq!(all[2].terminal_id, None, "an invalid handle is not passed on");
        assert_eq!(petitions(&roster, false).iter().map(|p| p.name.as_str()).collect::<Vec<_>>(), ["n-a", "n-d"], "questions off in Settings: petitions only, as in the hall");
    }

    /// D22: a sentinel in every path-like field never reaches the serialized summary.
    #[test]
    fn no_path_field_is_ever_copied() {
        let mut s = session("a", "waiting");
        s.cwd = SENTINEL.into();
        s.task = format!("Bash · ls {SENTINEL}");
        s.web = Some(format!("https://x/{SENTINEL}"));
        s.branch = Some(SENTINEL.into());
        s.waiting_for = Some(SENTINEL.into());
        let roster = [s];
        let mut sum = build(&roster, &nobody, &Default::default(), false, Default::default(), "0.20.0", 1);
        sum.petitions = petitions(&roster, true);
        // the CI lamps (D32): their folder, branch and commit stay home
        let lamp = crate::ci::Lamp { dept: "Dept".into(), cwd: SENTINEL.into(), state: registry::CiStatus::Fail, branch: SENTINEL.into(), sha7: "SENTINEL".into(), failed: Some("test".into()) };
        sum.ci = lamps(&[lamp]);
        let json = serde_json::to_string(&sum).unwrap();
        assert!(json.contains(r#""ci":[{"dept":"Dept","state":"fail","failed":"test"}]"#), "the lamp itself is there: {json}");
        assert!(!json.contains("SENTINEL"), "{json}");
    }

    /// D31: a session the panel can open carries its id; the URL never leaves.
    #[test]
    fn only_a_claude_ai_session_can_be_opened_and_only_by_id() {
        let mut cloud = session("session_01abc", "busy");
        cloud.web = Some("https://claude.ai/code/session_01abc".into());
        let mut odd = session("../x", "busy");
        odd.web = cloud.web.clone();
        let mut bad = session("s2", "busy");
        bad.web = Some("https://evil.example/code/s2".into());
        let local = session("s3", "busy");
        let sum = build(&[cloud, odd, bad, local], &nobody, &Default::default(), false, Default::default(), "0.20.0", 1);
        assert_eq!(sum.outside.iter().map(|o| o.id.as_deref()).collect::<Vec<_>>(), [Some("session_01abc"), None, None, None]);
        assert!(!serde_json::to_string(&sum).unwrap().contains("https://"), "no URL in the summary");
    }

    #[test]
    fn a_lamps_failed_check_is_masked_and_capped() {
        let lamp = crate::ci::Lamp {
            dept: "d".repeat(500),
            cwd: String::new(),
            state: registry::CiStatus::Pass,
            branch: String::new(),
            sha7: String::new(),
            failed: Some(format!("ghp_{} {}", "a".repeat(36), "x".repeat(500))),
        };
        let l = &lamps(&[lamp])[0];
        assert!(l.dept.chars().count() <= MAX_ID + 1);
        let failed = l.failed.clone().unwrap();
        assert!(!failed.contains(&"a".repeat(36)) && failed.chars().count() <= MAX_ID + 1, "{failed}");
    }

    #[test]
    fn transcript_text_is_masked_and_capped() {
        let mut s = session("a", "waiting");
        s.asks = Some(format!("token ghp_{} {}", "a".repeat(36), "x".repeat(500)));
        s.title = Some("y".repeat(500));
        let roster = [s];
        let mut sum = build(&roster, &nobody, &Default::default(), false, Default::default(), "0.20.0", 1);
        sum.petitions = petitions(&roster, true);
        let asks = sum.petitions[0].asks.clone().unwrap();
        assert!(!asks.contains(&"a".repeat(36)), "masked: {asks}");
        assert!(asks.chars().count() <= MAX_TITLE + 1);
        assert!(sum.outside[0].title.as_ref().unwrap().chars().count() <= MAX_TITLE + 1);
    }

    #[test]
    fn lists_are_capped_and_the_state_is_carried() {
        let roster: Vec<Session> = (0..MAX_SNAPSHOT + 5).map(|i| session(&i.to_string(), "waiting")).collect();
        let vigil = crate::vigil::VigilState { armed: true, deadline: Some(9), ..Default::default() };
        let sum = build(&roster, &nobody, &vigil, true, Default::default(), "0.20.0", 42);
        assert_eq!((sum.outside.len(), petitions(&roster, true).len()), (MAX_SNAPSHOT, MAX_SNAPSHOT));
        assert_eq!((sum.protocol, sum.app.as_str(), sum.at, sum.quiet), (PROTOCOL, "0.20.0", 42, true));
        assert_eq!(sum.vigil, Vigil { armed: true, deadline: Some(9) });
    }

    /// The shape both sides read: the fixture the plugin's tests parse is this one.
    #[test]
    fn the_shared_fixture() {
        let path = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../orca-plugin/fixtures/protocol/summary.json");
        let fixture: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
        let mut a = session("a", "waiting");
        a.name = "adm-7".into();
        a.dept = "Administratum".into();
        a.orca = Some(T1.into());
        a.asks = Some("Allow Bash: cargo test?".into());
        a.since_ms = 1765000000000;
        let mut b = session("b", "busy");
        b.name = "terra-3b".into();
        b.dept = "Terra".into();
        b.source = registry::Agent::OpenCode;
        b.title = Some("Refresh the NAS dashboards".into());
        b.since_ms = 1765000000000;
        let mut c = session("session_01abc", "busy");
        c.name = "cloud-1".into();
        c.dept = "Terra".into();
        c.web = Some("https://claude.ai/code/session_01abc".into());
        c.since_ms = 1765000000000;
        let roster = [a, b, c];
        let mut sum = build(
            &roster,
            &|s| s.orca.is_some(),
            &Default::default(),
            false,
            super::super::look::Look { theme: Some("tier2".into()), palette: [("--bg".to_string(), "#060404".to_string())].into() },
            "0.20.0",
            1765000000000,
        );
        sum.petitions = petitions(&roster, true);
        sum.actions = super::super::protocol::ACTS.map(String::from).to_vec();
        sum.silenced_until = Some(1765003600000);
        sum.ci = lamps(&[crate::ci::Lamp {
            dept: "Administratum".into(),
            cwd: String::new(),
            state: registry::CiStatus::Fail,
            branch: String::new(),
            sha7: String::new(),
            failed: Some("test (windows)".into()),
        }]);
        assert_eq!(serde_json::to_value(&sum).unwrap(), fixture);
    }
}
