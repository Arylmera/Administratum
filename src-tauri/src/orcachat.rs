//! Shows an Orca chat in Orca's window, as `orca terminal switch` shows a terminal. Only Orca's CLI is used, never its
//! runtime socket (private methods, behind an access token). Orca 1.4.320 has no one command for it, so the
//! chat is first placed (`agent show`), then: a bot's chat opens with `bot chats open`; a project's with the command
//! Orca is adding (`SHOW_CHAT`) once it is there, until then only its workspace comes to the front.
use crate::{mask, orca, registry, status};
use serde_json::Value;
use std::time::Duration;

/// How long one call may take: Orca may have to load a closed chat first.
const TIMEOUT: Duration = Duration::from_secs(10);

/// The `orca agent <verb> <id>` proposed to show any chat, neither released yet: stablyai/orca#48675 (`reveal`) and
/// #59416 (`focus`), for issue #33717. An Orca without them answers "Unknown command" and does nothing.
const SHOW_CHAT: [&str; 2] = ["reveal", "focus"];

/// One CLI call: its arguments in, the `result` of its JSON answer out.
pub(crate) type Ask<'a> = &'a dyn Fn(&[&str]) -> Result<Value, String>;

/// Shows chat `id` in Orca's window. The outcome is recorded in the `orca` status entry.
pub fn open(id: &str) -> Result<(), String> {
    if !registry::valid_orca_chat(id) {
        return Err("invalid orca chat".into());
    }
    let shown = show(id, &|args| answer(&orca::orca_output(args, TIMEOUT)?.stdout));
    match &shown {
        Ok(()) => status::report_change("orca", status::State::Ok, "answers"),
        Err(e) => status::report_change("orca", status::State::Warn, e),
    }
    shown
}

/// The `result` of a `--json` answer, else Orca's error message (masked, one line, clipped). Orca writes both on stdout.
pub(crate) fn answer(stdout: &[u8]) -> Result<Value, String> {
    let v: Value = serde_json::from_slice(stdout).map_err(|_| "orca gave no readable answer".to_string())?;
    if v["ok"] == true {
        return Ok(v["result"].clone());
    }
    let first = v["error"]["message"].as_str().and_then(|m| m.lines().map(str::trim).find(|l| !l.is_empty())).unwrap_or("no reason given");
    Err(format!("orca failed: {}", registry::clip_to(&mask::mask(first), 200)))
}

/// Where Orca shows a chat, from its worktree id: a folder workspace (each bot has one, named after it) or a project's.
#[derive(Debug, PartialEq)]
pub(crate) enum Place {
    Folder { name: String },
    Project { worktree: String },
}

pub(crate) fn place(shown: &Value) -> Option<Place> {
    let p = shown["places"].as_array()?.iter().find(|p| p["kind"] == "chat")?;
    let worktree = p["worktreeId"].as_str().filter(|w| !w.is_empty())?;
    if worktree.starts_with("folder:") {
        // a name that reads as a flag is never passed on
        let name = p["workspace"].as_str().filter(|n| !n.is_empty() && !n.starts_with('-'))?;
        return Some(Place::Folder { name: name.into() });
    }
    Some(Place::Project { worktree: worktree.into() })
}

fn show(id: &str, ask: Ask) -> Result<(), String> {
    match place(&ask(&["agent", "show", id, "--json"])?).ok_or("this chat is not open in Orca")? {
        // A folder that is no bot's fails here with Orca's reason; the CLI cannot open such a folder either.
        Place::Folder { name } => {
            let opened = ask(&["bot", "chats", "open", id, "--bot", &name, "--focus", "--json"])?;
            if opened["focused"] == false {
                return Err("orca opened the chat but has no window to show it in".into());
            }
            Ok(())
        }
        Place::Project { worktree } => {
            // `focus` answers `focused: false` when no window took the chat
            if SHOW_CHAT.iter().any(|verb| ask(&["agent", verb, id, "--json"]).is_ok_and(|r| r["focused"] != false)) {
                return Ok(());
            }
            let asked = ask(&["worktree", "activate", "--worktree", &format!("id:{worktree}"), "--json"])?;
            if matches!(asked["hostWindow"].as_str(), Some("none" | "unavailable")) {
                return Err("orca has no window to show the chat in".into());
            }
            Ok(())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::cell::RefCell;

    const ID: &str = "e9a04954-8ecc-4af3-999f-83c331aebd13";
    const UNKNOWN: &str = "orca failed: Unknown command: agent";

    /// Runs `show` on a fake CLI: `replies` by the first words of the call; a call with none is an unknown command.
    fn run(replies: &[(&str, Result<Value, String>)]) -> (Result<(), String>, Vec<String>) {
        let calls = RefCell::new(vec![]);
        let got = show(ID, &|args| {
            let line = args.join(" ");
            calls.borrow_mut().push(line.clone());
            replies.iter().find(|(p, _)| line.starts_with(p)).map_or_else(|| Err(UNKNOWN.into()), |(_, r)| r.clone())
        });
        (got, calls.into_inner())
    }

    /// `orca agent show --json`'s result as Orca 1.4.320 gives it, its texts left out.
    fn at(worktree: &str, workspace: &str) -> Result<Value, String> {
        Ok(
            json!({"orcaSessionId": ID, "kind": "chat", "places": [{"orcaSessionId": ID, "kind": "chat", "agent": "claude", "state": "done", "worktreeId": worktree, "workspace": workspace, "hostId": "local"}]}),
        )
    }

    #[test]
    fn a_bots_chat_opens_in_the_bots_tabs() {
        let (got, calls) = run(&[("agent show", at("folder:c1afe3f3", "Ranger")), ("bot chats open", Ok(json!({"bot": "Ranger", "focused": true})))]);
        assert_eq!(got, Ok(()));
        assert_eq!(calls, [format!("agent show {ID} --json"), format!("bot chats open {ID} --bot Ranger --focus --json")]);
    }

    #[test]
    fn a_bots_chat_no_window_shows_is_a_failure() {
        let (got, _) = run(&[("agent show", at("folder:c1afe3f3", "Ranger")), ("bot chats open", Ok(json!({"focused": false})))]);
        assert!(got.unwrap_err().contains("no window"));
    }

    #[test]
    fn a_folder_that_is_no_bots_says_why_and_tries_nothing_else() {
        let (got, calls) = run(&[("agent show", at("folder:c1afe3f3", "Notes")), ("bot chats open", Err("orca failed: No bot named Notes".into()))]);
        assert_eq!(got, Err("orca failed: No bot named Notes".into()));
        assert_eq!(calls.len(), 2, "a folder workspace cannot be activated from the CLI: {calls:?}");
    }

    #[test]
    fn a_projects_chat_falls_back_to_its_workspace() {
        let (got, calls) = run(&[("agent show", at("r1::/home/me/my app", "my app")), ("worktree activate", Ok(json!({"hostWindow": "requested"})))]);
        assert_eq!(got, Ok(()));
        assert_eq!(
            calls,
            [format!("agent show {ID} --json"), format!("agent reveal {ID} --json"), format!("agent focus {ID} --json"), "worktree activate --worktree id:r1::/home/me/my app --json".into()]
        );
    }

    #[test]
    fn a_projects_chat_uses_orcas_own_command_once_it_exists() {
        for (verb, last) in [("agent reveal", 2), ("agent focus", 3)] {
            let (got, calls) = run(&[("agent show", at("r1::/p", "p")), (verb, Ok(json!({"worktreeId": "r1::/p"})))]);
            assert_eq!((got, calls.len()), (Ok(()), last), "{verb}: the workspace is not opened as well: {calls:?}");
        }
        let (_, calls) = run(&[("agent show", at("r1::/p", "p")), ("agent focus", Ok(json!({"focused": false}))), ("worktree activate", Ok(json!({})))]);
        assert!(calls.last().unwrap().starts_with("worktree activate"), "not shown: the workspace is tried: {calls:?}");
    }

    #[test]
    fn no_orca_window_is_a_failure() {
        for window in ["none", "unavailable"] {
            let (got, _) = run(&[("agent show", at("r1::/p", "p")), ("worktree activate", Ok(json!({"hostWindow": window})))]);
            assert!(got.is_err(), "{window}");
        }
    }

    #[test]
    fn a_chat_orca_cannot_place_opens_nothing() {
        let terminal = json!({"places": [{"kind": "terminal", "worktreeId": "r1::/p", "workspace": "p"}]});
        for shown in [json!({"places": []}), json!({}), terminal, at("folder:x", "--all").unwrap()] {
            let (got, calls) = run(&[("agent show", Ok(shown))]);
            assert!(got.is_err() && calls.len() == 1, "{calls:?}");
        }
        let (got, calls) = run(&[("agent show", Err("orca not found".into()))]);
        assert_eq!((got, calls.len()), (Err("orca not found".into()), 1));
    }

    #[test]
    fn an_answer_is_its_result_or_orcas_reason_masked() {
        assert_eq!(answer(br#"{"ok":true,"result":{"focused":true}}"#), Ok(json!({"focused": true})));
        assert_eq!(answer(br#"{"ok":false,"error":{"code":"agent_unknown","message":"No agent x.\nmore"}}"#), Err("orca failed: No agent x.".into()));
        assert!(!answer(br#"{"ok":false,"error":{"message":"bad token=Abcdefghij0123456789xyz"}}"#).unwrap_err().contains("Abcdefghij"));
        assert_eq!(answer(br#"{"ok":false}"#), Err("orca failed: no reason given".into()));
        assert!(answer(b"Orca CLI is not ready").is_err());
    }

    #[test]
    fn a_malformed_id_never_reaches_orca() {
        assert_eq!(open("--help"), Err("invalid orca chat".into()));
    }
}
