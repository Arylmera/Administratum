//! Antigravity transcript records (`transcript.jsonl`, one per finished step) turned into the Claude transcript
//! lines the rest of the chronicle reads, as `opencode.rs` does for OpenCode rows.
use super::{extract_line, track_turn, turn_wanted, wanted, Cursor, Found, Src};
use crate::antigravity::transcript::{arg, prompt_text};
use serde_json::{json, Value};
use std::collections::VecDeque;

/// Tool calls kept waiting for their result: one that never comes (an interruption) must not shift the pairing for ever.
const MAX_CALLS: usize = 64;

/// Per Antigravity conversation memory carried between polls: a transcript's pairing and turn state, when the open
/// turn's first prompt came, and the ids given to the tool calls whose results have not been read yet (the
/// transcript names none: a result is the next `GENERIC` record, in call order).
#[derive(Default)]
pub struct AgCursor {
    pub(super) cur: Cursor,
    pub(super) open: Option<i64>,
    pub(super) calls: VecDeque<String>,
}

fn ms_of(rec: &Value) -> Option<i64> {
    chrono::DateTime::parse_from_rfc3339(rec["created_at"].as_str()?).ok().map(|t| t.timestamp_millis())
}

/// The exit code a command result names (`Command exited with code 1.`).
fn exit_code(text: &str) -> Option<i64> {
    let rest = text.split_once("exited with code ")?.1;
    rest[..rest.find(|c: char| !c.is_ascii_digit() && c != '-').unwrap_or(rest.len())].parse().ok()
}

/// One record as the Claude transcript lines `extract_line` and `track_turn` read, so events come from the same
/// code: a prompt, a model response with its usage and tool calls (`run_command` -> Bash, `edit_file`
/// -> Edit, `write_file` -> Write, `read_file` -> Read), a tool result, and at a response without tool calls (the
/// final answer) the turn's duration.
pub(super) fn claude_lines(st: &mut AgCursor, rec: &Value) -> Vec<String> {
    let (Some(kind), Some(ts)) = (rec["type"].as_str(), rec["created_at"].as_str()) else { return vec![] };
    let Some(created) = ms_of(rec) else { return vec![] };
    match kind {
        "USER_INPUT" => {
            // Every prompt opens its turn: one left open (interrupted, refused, or steered into) is dropped, never
            // stretched to the next answer, and no result of it is still to come.
            st.calls.clear();
            st.open = Some(created);
            vec![json!({"type": "user", "timestamp": ts, "message": {"content": prompt_text(rec["content"].as_str().unwrap_or(""))}}).to_string()]
        }
        "PLANNER_RESPONSE" => {
            let step = rec["step_index"].as_i64().unwrap_or(0);
            let mut uses = vec![];
            for (n, call) in rec["tool_calls"].as_array().into_iter().flatten().enumerate() {
                let (id, args) = (format!("agy-{step}-{n}"), &call["args"]);
                let (name, input) = match call["name"].as_str().unwrap_or("tool") {
                    "run_command" => ("Bash", json!({"command": arg(&args["CommandLine"])})),
                    "edit_file" => ("Edit", json!({"file_path": arg(&args["Path"])})),
                    "write_file" => ("Write", json!({"file_path": arg(&args["Path"])})),
                    "read_file" => ("Read", json!({"file_path": arg(&args["Path"])})),
                    n => (n, args.clone()),
                };
                uses.push(json!({"type": "tool_use", "id": id, "name": name, "input": input}));
                st.calls.push_back(id);
                if st.calls.len() > MAX_CALLS {
                    st.calls.pop_front();
                }
            }
            let n = |k: &str| rec[k].as_u64().unwrap_or(0);
            let usage = (rec["input_tokens"].is_number() || rec["output_tokens"].is_number())
                .then(|| json!({"input_tokens": n("input_tokens"), "output_tokens": n("output_tokens"), "cache_read_input_tokens": n("cache_read_tokens"), "cache_creation_input_tokens": 0}));
            let done = uses.is_empty();
            // providerID: never "anthropic", so no Antigravity token counts in the Anthropic usage window (mod.rs).
            let mut out = vec![
                json!({"type": "assistant", "timestamp": ts, "message": {"id": format!("agy-{step}"), "model": rec["model"], "providerID": "google", "content": uses, "usage": usage}}).to_string()
            ];
            if done {
                if let Some(start) = st.open.take() {
                    out.push(json!({"type": "system", "subtype": "turn_duration", "durationMs": created.saturating_sub(start).max(0), "timestamp": ts}).to_string());
                }
            }
            out
        }
        "GENERIC" => {
            let Some(id) = st.calls.pop_front() else { return vec![] };
            // A result opens with its `Created At:` / `Completed At:` lines: not what it says.
            let raw = rec["content"].as_str().or(rec["error"].as_str()).unwrap_or("");
            let text = raw.lines().skip_while(|l| l.starts_with("Created At:") || l.starts_with("Completed At:") || l.trim().is_empty()).collect::<Vec<_>>().join("\n");
            let text = text.as_str();
            // A call the operator refused is no tool error (as an OpenCode decline): it gets no result.
            if text.contains("user denied permission") {
                return vec![];
            }
            let is_error = if rec["status"] == "ERROR" { Some(true) } else { exit_code(text).map(|c| c != 0) };
            vec![json!({"type": "user", "timestamp": ts, "message": {"content": [{"type": "tool_result", "tool_use_id": id, "content": text, "is_error": is_error}]}}).to_string()]
        }
        _ => vec![],
    }
}

/// Folds one transcript line into `out` (events, usage, turns) and the card's turn, like a Claude transcript line.
pub fn feed_antigravity(st: &mut AgCursor, line: &str, min_ts: i64, src: &Src, out: &mut Found) {
    let Ok(rec) = serde_json::from_str::<Value>(line) else { return };
    for l in claude_lines(st, &rec) {
        if turn_wanted(&l) {
            track_turn(&mut st.cur.turn, &l, src.cwd);
        }
        if wanted(&l) {
            extract_line(&mut st.cur, &l, min_ts, src, 0, out); // every line carries its timestamp: no "now" needed
        }
    }
}
