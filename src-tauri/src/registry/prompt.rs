//! What a terminal screen may be read as, and what may be handed to the shell or Orca.

/// Only a well-formed Orca terminal handle may be passed to `orca terminal switch`.
pub fn valid_orca_handle(handle: &str) -> bool {
    handle.strip_prefix("term_").is_some_and(|rest| !rest.is_empty() && rest.chars().all(|c| c.is_ascii_hexdigit() || c == '-'))
}

/// Only an Orca chat id (`ORCA_AGENT_SESSION_ID`, a UUID) may be passed to the Orca CLI: never one that reads as a flag.
pub fn valid_orca_chat(id: &str) -> bool {
    (1..=64).contains(&id.len()) && !id.starts_with('-') && id.chars().all(|c| c.is_ascii_hexdigit() || c == '-')
}

/// Only a claude.ai code-session URL may be opened via the shell.
pub fn valid_claude_web_url(url: &str) -> bool {
    // The id is passed through `cmd /c start`, so only allow characters cmd can't interpret (& | ^ < > etc.).
    url.strip_prefix("https://claude.ai/code/").is_some_and(|id| !id.is_empty() && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-'))
}

/// The Claude desktop app's link for a claude.ai code-session URL: `claude://code/<id>` opens that session in the
/// app (its URL handler routes `session_…` / `cse_…` ids). None for any URL `valid_claude_web_url` refuses.
pub fn claude_desktop_link(url: &str) -> Option<String> {
    let id = url.strip_prefix("https://claude.ai/code/").filter(|_| valid_claude_web_url(url))?;
    Some(format!("claude://code/{id}"))
}

/// Only an OpenCode session, permission or message id may go into a loopback API path: `ses_` / `per_` / `msg_`
/// and 1 to 64 ASCII letters or digits (OpenCode makes 26).
pub fn valid_opencode_id(id: &str) -> bool {
    ["ses_", "per_", "msg_"].iter().any(|p| id.strip_prefix(p).is_some_and(|rest| (1..=64).contains(&rest.len()) && rest.bytes().all(|c| c.is_ascii_alphanumeric())))
}

/// A Claude Code permission dialog: its question line, every numbered option with its label, and
/// the option numbers of plain "Yes", the first "Yes, ..." (don't ask again / allow all edits) if
/// offered (never "switch to auto mode"), and the "No" option.
#[derive(Debug, PartialEq)]
pub struct Prompt {
    pub question: String,
    pub options: Vec<(u8, String)>,
    pub yes: u8,
    pub always: Option<u8>,
    pub no: u8,
}

/// The permission dialog at the bottom of a rendered terminal screen, if that's what it shows.
/// The screen is untrusted: only the question and option labels/numbers come out of it (labels are
/// for display only), and only when the last "Do you want" line is followed (within 3 lines) by options numbered 1, 2, ... starting with a plain
/// "Yes" and including a "No", with nothing but a short footer under them (no input box, no rule):
/// a dialog that scrolled up under later output doesn't count.
pub fn parse_permission_prompt(screen: &str) -> Option<Prompt> {
    // Box borders and the selection cursor are decoration.
    let lines: Vec<&str> = screen.lines().map(|l| l.trim().trim_matches('│').trim()).collect();
    let q = lines.iter().rposition(|l| l.starts_with("Do you want"))?;
    let option = |l: &str| -> Option<(u8, String)> {
        let (n, label) = l.trim_start_matches('❯').trim_start().split_once(". ")?;
        let n: u8 = n.parse().ok().filter(|n| (1..=9).contains(n))?;
        Some((n, label.trim().to_string()))
    };
    let first = (q + 1..lines.len().min(q + 4)).find(|&i| option(lines[i]).is_some())?;
    let mut opts: Vec<(u8, String)> = vec![];
    let mut end = first;
    while end < lines.len() && !lines[end].is_empty() {
        match option(lines[end]) {
            Some((n, label)) if n as usize == opts.len() + 1 => opts.push((n, label)),
            Some(_) => return None, // out of sequence
            None if opts.is_empty() => return None,
            // A footer or box border right under the last option ends the list.
            None if lines[end].starts_with("Esc to") || !lines[end].chars().any(char::is_alphanumeric) => break,
            None => {
                // a wrapped option label
                let last = &mut opts.last_mut()?.1;
                last.push(' ');
                last.push_str(lines[end]);
            }
        }
        end += 1;
    }
    let footer: Vec<&str> = lines[end..].iter().copied().filter(|l| !l.is_empty()).collect();
    // The input box (a "─" rule, a "❯" line) under the options means the dialog is gone.
    if footer.len() > 3 || footer.iter().any(|l| l.starts_with('❯') || l.chars().all(|c| c == '─')) {
        return None;
    }
    let find = |pred: &dyn Fn(&str) -> bool| opts.iter().find(|(_, l)| pred(l)).map(|(n, _)| *n);
    let yes = find(&|l| l == "Yes").filter(|&n| n == 1)?;
    let (always, no) = (find(&|l| l.starts_with("Yes,") && !l.contains("auto mode")), find(&|l| l.starts_with("No"))?);
    // Screen text goes to the card and the phone: secrets masked (an option label can quote the command).
    let options = opts.into_iter().map(|(n, l)| (n, crate::mask::mask(&l).into_owned())).collect();
    Some(Prompt { question: crate::mask::mask(lines[q]).into_owned(), options, yes, always, no })
}

/// The Antigravity CLI's (`agy`) permission card at the bottom of a rendered terminal screen, if that's what it
/// shows: the last line ending in "?" ("Run this command?"), followed within 3 lines by options numbered 1, 2, ...
/// (the selected one behind a `>` cursor), then at most a 3-line footer and no rule. Mapped by each option's text,
/// never its position (observed on 1.5.20, Windows: "1. Yes, run command", "2. Yes, and always allow in this
/// conversation for commands that start with …", "3. … (Persist to settings.json)", "4. No, cancel"):
/// yes is option 1 when it is a plain "Yes, …"; always is the one scoped to this conversation; no starts with "No".
/// An option that writes Antigravity's settings ("Persist", "settings.json") is never chosen, whatever its number.
pub fn parse_agy_prompt(screen: &str) -> Option<Prompt> {
    let lines: Vec<&str> = screen.lines().map(str::trim).collect();
    let option = |l: &str| -> Option<(u8, String)> {
        let (n, label) = l.strip_prefix('>').unwrap_or(l).trim_start().split_once(". ")?;
        let n: u8 = n.parse().ok().filter(|n| (1..=9).contains(n))?;
        Some((n, label.trim().to_string()))
    };
    let starts_list = |i: usize| (i + 1..lines.len().min(i + 4)).any(|j| option(lines[j]).is_some_and(|(n, _)| n == 1));
    let q = (0..lines.len()).rev().find(|&i| lines[i].ends_with('?') && starts_list(i))?;
    let first = (q + 1..lines.len().min(q + 4)).find(|&i| option(lines[i]).is_some())?;
    let mut opts: Vec<(u8, String)> = vec![];
    let mut end = first;
    while end < lines.len() {
        match option(lines[end]) {
            Some((n, label)) if n as usize == opts.len() + 1 => opts.push((n, label)),
            Some(_) => return None, // out of sequence
            None => break,
        }
        end += 1;
    }
    let footer: Vec<&str> = lines[end..].iter().copied().filter(|l| !l.is_empty()).collect();
    // The input box (a "─" rule) under the options means the card is gone.
    if footer.len() > 3 || footer.iter().any(|l| l.chars().all(|c| c == '─')) {
        return None;
    }
    let writes_settings = |l: &str| l.contains("Persist") || l.contains("settings.json");
    let find = |pred: &dyn Fn(&str) -> bool| opts.iter().find(|(_, l)| pred(l) && !writes_settings(l)).map(|(n, _)| *n);
    let yes = find(&|l| l.starts_with("Yes") && !l.contains("always")).filter(|&n| n == 1)?;
    let always = find(&|l| l.starts_with("Yes") && l.contains("always allow in this conversation"));
    let no = find(&|l| l.starts_with("No"))?;
    let options = opts.into_iter().map(|(n, l)| (n, crate::mask::mask(&l).into_owned())).collect();
    Some(Prompt { question: crate::mask::mask(lines[q]).into_owned(), options, yes, always, no })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The agy 1.5.20 card as Orca's screen read returned it (Windows, 2026-11-30), from the prompt on.
    const AGY_CARD: &str = "> Test for Administratum: run the shell command git status and show its output. Change nothing.\n\
○ Thought for 7.2s (Initial command failure stemmed from sandbox restrictions on the version control directory structure. Re-evaluating exe...)\n\
● Ran (git status) (ctrl+o to expand)\n\
Command\n\
────────────────────────────────────────────────────────────\n\
Requesting permission for:\n   git status\n\
Run this command?\n\
> 1. Yes, run command\n\
  2. Yes, and always allow in this conversation for commands that start with 'git status'\n\
  3. Yes, and always allow for commands that start with 'git status' (Persist to settings.json)\n\
  4. No, cancel\n\
  ↑/↓ Navigate · tab Amend · ctrl+g edit/expand command\n\
esc to cancel                                                    Gemini 4 Neon · high";

    #[test]
    fn agy_card_maps_by_text_and_never_the_persisting_option() {
        let p = parse_agy_prompt(AGY_CARD).expect("card");
        assert_eq!((p.yes, p.always, p.no), (1, Some(2), 4));
        assert_eq!(p.question, "Run this command?");
        assert_eq!(p.options.len(), 4);
        // Reordered by a later agy: the text still decides, and option 3's kind is never picked.
        let (conv, persist) =
            ("Yes, and always allow in this conversation for commands that start with 'git status'", "Yes, and always allow for commands that start with 'git status' (Persist to settings.json)");
        let moved = AGY_CARD.replace(&format!("2. {conv}\n3. {persist}"), &format!("2. {persist}\n3. {conv}"));
        assert_ne!(moved, AGY_CARD, "the fixture swap applied");
        let p = parse_agy_prompt(&moved).expect("reordered card");
        assert_eq!((p.yes, p.always, p.no), (1, Some(3), 4));
        assert!(p.options[1].1.contains("Persist"), "the fixture really moved the persisting option to 2");
    }

    #[test]
    fn agy_card_without_a_safe_choice_is_refused() {
        // Only persisting "always": no Always button rather than the settings write.
        let only_persist = AGY_CARD.replace("2. Yes, and always allow in this conversation for commands that start with 'git status'\n", "").replace("3. Yes", "2. Yes").replace("4. No", "3. No");
        let p = parse_agy_prompt(&only_persist).expect("card");
        assert_eq!((p.yes, p.always, p.no), (1, None, 3));
        assert!(parse_agy_prompt(&AGY_CARD.replace("4. No, cancel", "4. Skip")).is_none(), "no No option");
        // Labels where only the settings filter stands between a choice and a settings write:
        let p = parse_agy_prompt(&AGY_CARD.replace("start with 'git status'\n3.", "start with 'git status' (Persist to settings.json)\n3.")).expect("card");
        assert_eq!(p.always, None, "a conversation-scoped option that persists is no Always");
        assert!(parse_agy_prompt(&AGY_CARD.replace("1. Yes, run command", "1. Yes, run command (Persist to settings.json)")).is_none(), "option 1 persists: no Yes, no card");
        assert!(parse_agy_prompt(&AGY_CARD.replace("4. No, cancel", "4. No, and persist the rule to settings.json")).is_none(), "a No that writes settings: no card");
    }

    #[test]
    fn agy_card_gone_or_scrolled_is_none() {
        let answered = format!("{AGY_CARD}\n● Ran (git status) failed\n────────────\n>\n────────────\n? for shortcuts");
        assert_eq!(parse_agy_prompt(&answered), None, "the input box under it: the card is gone");
        assert_eq!(parse_agy_prompt("> git status\n● Ran 2 commands\n────\n>\n────"), None);
        assert_eq!(parse_agy_prompt(""), None);
        assert_eq!(parse_agy_prompt(&AGY_CARD.replace("3. Yes", "5. Yes")), None, "out of sequence");
        assert_eq!(parse_permission_prompt(AGY_CARD), None, "Claude's parser never reads an agy card");
    }

    #[test]
    fn orca_handle_validator() {
        assert!(valid_orca_handle("term_52bf64c5-bacc-4925-bec7-04935a104ae1"));
        assert!(!valid_orca_handle("term_"));
        assert!(!valid_orca_handle("not_a_handle"));
        assert!(!valid_orca_handle("term_abc; rm -rf /"));
        assert!(!valid_orca_handle("structworker_de110688-8eab-494d-9fc5-7ab9ae1c7742"), "a dispatched chat's handle is no terminal");
    }

    #[test]
    fn orca_chat_validator() {
        assert!(valid_orca_chat("e9a04954-8ecc-4af3-999f-83c331aebd13"));
        for bad in ["", "--help", "-a", "abc def", "abc;ls", "orca_session_id:abc", &"a".repeat(65)] {
            assert!(!valid_orca_chat(bad), "{bad}");
        }
    }

    #[test]
    fn claude_web_url_validator() {
        assert!(valid_claude_web_url("https://claude.ai/code/session_01abc"));
        assert!(!valid_claude_web_url("https://claude.ai/code/"));
        assert!(!valid_claude_web_url("https://evil.example.com/code/x"));
        assert!(!valid_claude_web_url("javascript:alert(1)"));
        assert!(!valid_claude_web_url("https://claude.ai/code/x&calc"));
        assert!(!valid_claude_web_url("https://claude.ai/code/x|whoami"));
    }

    #[test]
    fn claude_desktop_link_maps_only_valid_urls() {
        assert_eq!(claude_desktop_link("https://claude.ai/code/session_01abc").as_deref(), Some("claude://code/session_01abc"));
        assert_eq!(claude_desktop_link("https://claude.ai/code/"), None);
        assert_eq!(claude_desktop_link("https://claude.ai/code/x&calc"), None);
        assert_eq!(claude_desktop_link("https://evil.example.com/code/session_01abc"), None);
    }

    #[test]
    fn opencode_id_validator() {
        assert!(valid_opencode_id("ses_01abcXYZ"));
        assert!(valid_opencode_id("per_9"));
        assert!(valid_opencode_id("msg_0a1b2c3d4e5fGHIJKLMNOPqr"));
        assert!(valid_opencode_id(&format!("ses_{}", "a".repeat(64))));
        assert!(!valid_opencode_id(&format!("ses_{}", "a".repeat(65))));
        for bad in ["ses_", "ses_a/b", "ses_a?x", "../", "ses_../x", "prj_abc", "ses_a b", "ses_é", "SES_abc", ""] {
            assert!(!valid_opencode_id(bad), "{bad}");
        }
    }

    // Claude Code permission dialogs as `orca terminal read --screen` renders them (trailing spaces trimmed).
    const BASH_PROMPT: &str = "● Bash(cargo test)\n\
  ⎿  Running…\n\
\n\
────────────────────────────────────────────────────────────────────\n\
 Bash command\n\
\n\
   cargo test --manifest-path src-tauri/Cargo.toml\n\
   Run the Rust tests\n\
\n\
 Do you want to proceed?\n\
 ❯ 1. Yes\n\
   2. Yes, and don't ask again for cargo test commands in\n\
   C:\\Users\\guill\\Documents\\git\\Administratum\n\
   3. No, and tell Claude what to do differently (esc)\n\
\n";

    const EDIT_PROMPT: &str = "────────────────────────────────────────────────\n\
 Edit file\n\
╭──────────────────────────────────────────────╮\n\
│ ui/app.js                                    │\n\
│  12 - const a = 1;                           │\n\
│  12 + const a = 2;                           │\n\
╰──────────────────────────────────────────────╯\n\
 Do you want to make this edit to app.js?\n\
 ❯ 1. Yes\n\
   2. Yes, allow all edits during this session (shift+tab)\n\
   3. No, and tell Claude what to do differently (esc)\n\
\n\
 Esc to cancel";

    const WRITE_PROMPT: &str = "│ Create file                              │\n\
│ notes.md                                 │\n\
│ Do you want to create notes.md?          │\n\
│ ❯ 1. Yes                                 │\n\
│   2. No, and tell Claude what to do differently (esc) │\n\
╰──────────────────────────────────────────╯";

    const NO_PROMPT: &str = "● Done.\n\
✻ Churned for 23s\n\
────────────────────────────────────────\n\
❯\n\
────────────────────────────────────────\n\
  ⏵⏵ auto mode on (shift+tab to cycle)";

    #[test]
    fn prompt_bash_maps_yes_always_no() {
        let p = parse_permission_prompt(BASH_PROMPT).expect("prompt");
        assert_eq!((p.yes, p.always, p.no), (1, Some(2), 3));
        assert_eq!(p.question, "Do you want to proceed?");
        assert_eq!(p.options[1], (2, "Yes, and don't ask again for cargo test commands in C:\\Users\\guill\\Documents\\git\\Administratum".into()), "wrapped label joined");
        assert_eq!(p.options[2], (3, "No, and tell Claude what to do differently (esc)".into()));
    }

    #[test]
    fn prompt_edit_inside_box_and_footer() {
        let p = parse_permission_prompt(EDIT_PROMPT).expect("prompt");
        assert_eq!((p.yes, p.always, p.no), (1, Some(2), 3));
        assert_eq!(p.question, "Do you want to make this edit to app.js?");
        assert_eq!(p.options[1].1, "Yes, allow all edits during this session (shift+tab)");
    }

    #[test]
    fn prompt_write_without_always_option() {
        let p = parse_permission_prompt(WRITE_PROMPT).expect("prompt");
        assert_eq!((p.yes, p.always, p.no), (1, None, 2));
        assert_eq!(p.question, "Do you want to create notes.md?");
        assert_eq!(p.options, [(1, "Yes".into()), (2, "No, and tell Claude what to do differently (esc)".into())]);
    }

    #[test]
    fn prompt_absent_is_none() {
        assert_eq!(parse_permission_prompt(NO_PROMPT), None);
        assert_eq!(parse_permission_prompt(""), None);
    }

    #[test]
    fn prompt_in_scrollback_is_none() {
        let screen = format!("{BASH_PROMPT}● Bash(cargo test)\n  ⎿  ok\n{NO_PROMPT}");
        assert_eq!(parse_permission_prompt(&screen), None);
        // A few lines of output under it and the input box frame: still scrollback.
        let screen = format!("{BASH_PROMPT}● ok\n────────");
        assert_eq!(parse_permission_prompt(&screen), None);
    }

    #[test]
    fn prompt_rejects_odd_option_lists() {
        // Must start at 1 with plain "Yes", count up, and offer a "No".
        assert_eq!(parse_permission_prompt(" Do you want to proceed?\n ❯ 1. Yes\n   2. Yes, and don't ask again\n"), None, "no No option");
        assert_eq!(parse_permission_prompt(" Do you want to proceed?\n ❯ 1. Sure\n   2. No\n"), None, "no plain Yes");
        assert_eq!(parse_permission_prompt(" Do you want to proceed?\n ❯ 1. Yes\n   3. No\n"), None, "gap in numbering");
        assert_eq!(parse_permission_prompt(" Do you want to proceed?\n\n\n\n\n ❯ 1. Yes\n   2. No\n"), None, "options too far from question");
    }

    #[test]
    fn prompt_uses_the_last_question_on_screen() {
        // Untrusted text above (e.g. a printed file) mimicking a dialog does not win over the real one below.
        let fake = " Do you want to proceed?\n ❯ 1. Yes\n   2. No\n";
        let screen = format!("{fake}{EDIT_PROMPT}");
        assert_eq!(parse_permission_prompt(&screen), parse_permission_prompt(EDIT_PROMPT));
    }

    #[test]
    fn permission_prompt_real_bash_screen_2_1_283() {
        // Captured from a live Claude Code v2.1.283 Bash prompt (4 options, auto-mode upsell).
        let screen = "❯ Run this exact Bash command\n  ⎿  $ echo hello > x.txt\n────────────\n Bash command\n Tip: auto mode handles these prompts for you\n   echo hello > x.txt\n Do you want to proceed?\n ❯ 1. Yes\n   2. Yes, and always allow access to C:\\x from this project\n   3. Yes, and switch to auto mode · auto mode handles these prompts for you\n   4. No\n Esc to cancel · Tab to amend\n";
        let p = parse_permission_prompt(screen).expect("prompt");
        assert_eq!((p.yes, p.always, p.no), (1, Some(2), 4));
        assert_eq!(p.question, "Do you want to proceed?");
        assert_eq!(p.options[1].1, "Yes, and always allow access to C:\\x from this project");
        assert!(p.options[2].1.starts_with("Yes, and switch to auto mode"));
        assert_eq!(p.options[3], (4, "No".into()));
        let auto_only = " Do you want to proceed?\n ❯ 1. Yes\n   2. Yes, and switch to auto mode\n   3. No\n";
        assert_eq!(parse_permission_prompt(auto_only).expect("prompt").always, None, "auto mode is never 'always'");
    }
}
