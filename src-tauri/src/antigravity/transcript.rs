//! A conversation's transcript (`brain/<id>/.system_generated/logs/transcript.jsonl`, one JSON record per finished
//! step) read into what the roster shows. Pure: untrusted text in, never a panic.
use crate::registry::Context;
use serde_json::Value;

/// What a transcript says of its conversation.
#[derive(Clone, Debug, PartialEq, Default)]
pub struct Read {
    /// `"busy"` or `"idle"`; whether a busy one waits on a permission is not in the transcript (`steps`).
    pub status: &'static str,
    /// When the last whole record was created, 0 without one.
    pub since_ms: i64,
    /// The newest prompt, "—" without one.
    pub task: String,
    /// Model and context of the newest model response that carries tokens.
    pub context: Option<Context>,
    /// The tool call the turn waits on: the first of the newest model response's calls that has no result yet.
    pub pending: Option<String>,
}

/// The operator refused a tool call: the turn ends there (a tool that merely failed does not end it).
pub fn refused(rec: &Value) -> bool {
    rec["status"] == "ERROR" && rec["error"].as_str().or(rec["content"].as_str()).is_some_and(|t| t.contains("user denied permission"))
}

pub fn read(text: &str) -> Read {
    let mut r = Read { status: "idle", task: "—".into(), ..Default::default() };
    // The asks of the newest model response's tool calls, and how many results have come since.
    let (mut calls, mut results): (Vec<String>, usize) = (vec![], 0);
    // Only whole lines: the last one may still be in the middle of a write.
    let whole = text.rfind('\n').map_or("", |i| &text[..i]);
    for rec in whole.lines().filter_map(|l| serde_json::from_str::<Value>(l).ok()) {
        let stopped = matches!(rec["status"].as_str(), Some("CANCELED" | "INTERRUPTED"));
        // Only the steps of a turn move the status: a system message or an unknown record changes nothing.
        match rec["type"].as_str() {
            Some("USER_INPUT") => {
                if let Some(line) = prompt_text(rec["content"].as_str().unwrap_or("")).lines().map(str::trim).find(|l| !l.is_empty()) {
                    r.task = crate::registry::clip(&format!("“{line}”"));
                }
                (r.status, calls, results) = ("busy", vec![], 0);
            }
            Some("PLANNER_RESPONSE") => {
                if let Some(model) = rec["model"].as_str() {
                    let n = |k: &str| rec[k].as_u64().unwrap_or(0);
                    r.context = Some(Context { tokens: n("input_tokens").saturating_add(n("cache_read_tokens")), model: model.into() });
                }
                calls = if stopped || rec["status"] == "ERROR" { vec![] } else { rec["tool_calls"].as_array().into_iter().flatten().map(ask).collect() };
                results = 0;
                r.status = if calls.is_empty() { "idle" } else { "busy" }; // no call: the turn's final answer
            }
            Some("GENERIC") => {
                results += 1;
                r.status = "busy";
                if stopped || refused(&rec) {
                    (r.status, calls) = ("idle", vec![]);
                }
            }
            _ => continue,
        }
        r.since_ms = rec["created_at"].as_str().and_then(|t| chrono::DateTime::parse_from_rfc3339(t).ok()).map_or(0, |t| t.timestamp_millis());
    }
    r.pending = calls.into_iter().nth(results);
    r
}

/// A tool call as the card words it: what it would run or touch.
fn ask(call: &Value) -> String {
    let name = call["name"].as_str().unwrap_or("tool");
    let (verb, key) = match name {
        "run_command" => ("command", "CommandLine"),
        "write_file" => ("write", "Path"),
        "edit_file" => ("edit", "Path"),
        "read_file" => ("read", "Path"),
        _ => return name.to_string(),
    };
    format!("{verb}: {}", arg(&call["args"][key]))
}

/// A tool argument as text: Antigravity writes each value JSON-encoded once more (`"\"ls -la\""`).
pub fn arg(v: &Value) -> String {
    match v {
        Value::Null => String::new(),
        Value::String(s) => serde_json::from_str::<String>(s).unwrap_or_else(|_| s.clone()),
        other => other.to_string(),
    }
}

/// The prompt inside `<USER_REQUEST>…</USER_REQUEST>`, else the whole content, trimmed.
pub fn prompt_text(content: &str) -> &str {
    let inner = content.split_once("<USER_REQUEST>").and_then(|(_, rest)| rest.split_once("</USER_REQUEST>")).map(|(p, _)| p);
    inner.unwrap_or(content).trim()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn text(recs: &[Value]) -> String {
        recs.iter().map(|r| r.to_string()).collect::<Vec<_>>().join("\n") + "\n"
    }
    fn user() -> Value {
        json!({"step_index":0,"source":"USER_EXPLICIT","type":"USER_INPUT","status":"DONE","created_at":"2026-11-28T18:48:34Z",
            "content":"<USER_REQUEST>\nlist the files\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\nThe current local time is: x.\n</ADDITIONAL_METADATA>"})
    }
    fn planner(tools: Value) -> Value {
        json!({"step_index":1,"source":"MODEL","type":"PLANNER_RESPONSE","status":"DONE","created_at":"2026-11-28T18:48:36Z","model":"gemini-4-neon-high",
            "input_tokens":12184,"cache_read_tokens":100,"output_tokens":94,"tool_calls":tools})
    }
    fn ls() -> Value {
        json!([{"name":"run_command","args":{"CommandLine":"\"ls -la\"","WaitMsBeforeAsync":"5000"}}])
    }
    fn result(status: &str) -> Value {
        json!({"step_index":2,"source":"MODEL","type":"GENERIC","status":status,"created_at":"2026-11-28T18:48:40Z","content":"Command exited with code 0."})
    }
    fn answer() -> Value {
        json!({"step_index":3,"source":"MODEL","type":"PLANNER_RESPONSE","status":"DONE","created_at":"2026-11-28T18:48:45Z","model":"gemini-4-neon-high",
            "input_tokens":20000,"cache_read_tokens":0,"output_tokens":10,"content":"Here they are."})
    }
    fn ms(iso: &str) -> i64 {
        chrono::DateTime::parse_from_rfc3339(iso).unwrap().timestamp_millis()
    }

    #[test]
    fn no_transcript_is_idle() {
        assert_eq!(read(""), Read { status: "idle", task: "—".into(), ..Default::default() });
    }

    #[test]
    fn a_prompt_alone_is_busy_with_its_task() {
        let r = read(&text(&[user()]));
        assert_eq!((r.status, r.task.as_str(), r.since_ms, r.pending, r.context), ("busy", "“list the files”", ms("2026-11-28T18:48:34Z"), None, None));
    }

    #[test]
    fn a_planner_with_tool_calls_is_busy_and_pending() {
        let r = read(&text(&[user(), planner(ls())]));
        assert_eq!((r.status, r.pending.as_deref()), ("busy", Some("command: ls -la")));
        assert_eq!(r.context, Some(Context { tokens: 12284, model: "gemini-4-neon-high".into() }));
        assert_eq!(r.since_ms, ms("2026-11-28T18:48:36Z"));
    }

    #[test]
    fn a_tool_result_is_busy_and_not_pending() {
        let r = read(&text(&[user(), planner(ls()), result("DONE")]));
        assert_eq!((r.status, r.pending), ("busy", None));
        assert_eq!(r.context.unwrap().tokens, 12284, "the newest response with tokens");
    }

    #[test]
    fn a_final_answer_is_idle() {
        let r = read(&text(&[user(), planner(ls()), result("DONE"), answer()]));
        assert_eq!((r.status, r.pending, r.task.as_str()), ("idle", None, "“list the files”"));
        assert_eq!(r.context, Some(Context { tokens: 20000, model: "gemini-4-neon-high".into() }));
        assert_eq!(read(&text(&[user(), planner(json!([]))])).status, "idle", "an empty tool_calls list is a final answer");
    }

    #[test]
    fn a_cancelled_step_or_a_refusal_ends_the_turn_a_failed_tool_does_not() {
        for st in ["CANCELED", "INTERRUPTED"] {
            let r = read(&text(&[user(), planner(ls()), result(st)]));
            assert_eq!((r.status, r.pending), ("idle", None), "{st}");
        }
        let failed = read(&text(&[user(), planner(ls()), result("ERROR")]));
        assert_eq!(failed.status, "busy", "the model goes on after a failed tool");
        let refused = json!({"step_index":2,"type":"GENERIC","status":"ERROR","created_at":"2026-11-28T18:48:40Z","error":"permission check failed for unsandboxed \"ls -la\": user denied permission to run command:\nls -la"});
        assert_eq!(read(&text(&[user(), planner(ls()), refused])).status, "idle", "the operator said no");
        let mut cut = planner(ls());
        cut["status"] = "CANCELED".into();
        assert_eq!((read(&text(&[user(), cut])).status, read(&text(&[user(), planner(ls())])).pending.is_some()), ("idle", true));
    }

    #[test]
    fn a_task_is_the_prompts_first_line_quoted_and_clipped() {
        let prompt = |content: String| json!({"type":"USER_INPUT","status":"DONE","created_at":"2026-11-28T18:48:34Z","content":content});
        let r = read(&text(&[prompt("<USER_REQUEST>\n\n  first line  \nsecond line\n</USER_REQUEST>".into())]));
        assert_eq!(r.task, "“first line”");
        let long = read(&text(&[prompt(format!("<USER_REQUEST>{}</USER_REQUEST>", "x".repeat(5000)))])).task;
        assert!(long.chars().count() < 200 && long.starts_with("“x"), "a pasted log does not travel in the roster: {} chars", long.chars().count());
        assert_eq!(read(&text(&[prompt("<USER_REQUEST>\n \n</USER_REQUEST>".into())])).task, "—", "an empty prompt names no task");
    }

    #[test]
    fn pending_follows_the_calls_still_without_a_result() {
        let two = json!([{"name":"run_command","args":{"CommandLine":"\"ls -la\""}}, {"name":"edit_file","args":{"Path":"\"a.rs\""}}]);
        let r = read(&text(&[user(), planner(two.clone())]));
        assert_eq!(r.pending.as_deref(), Some("command: ls -la"));
        let r = read(&text(&[user(), planner(two.clone()), result("DONE")]));
        assert_eq!((r.status, r.pending.as_deref()), ("busy", Some("edit: a.rs")), "the second call may still ask");
        let r = read(&text(&[user(), planner(two), result("DONE"), result("DONE")]));
        assert_eq!((r.status, r.pending), ("busy", None), "all answered: the model's turn");
    }

    #[test]
    fn only_step_records_move_the_status() {
        let note = json!({"step_index":4,"source":"SYSTEM","type":"SYSTEM_MESSAGE","status":"DONE","created_at":"2026-11-28T19:00:00Z","content":"injected"});
        let r = read(&text(&[user(), planner(ls()), result("DONE"), answer(), note.clone()]));
        assert_eq!((r.status, r.since_ms), ("idle", ms("2026-11-28T18:48:45Z")), "a system message after the answer changes nothing");
        let mut other = note;
        other["type"] = "CHECKPOINT".into();
        assert_eq!(read(&text(&[user(), planner(ls()), other])).pending.as_deref(), Some("command: ls -la"), "nor does a record of an unknown type");
    }

    #[test]
    fn a_partial_last_line_is_ignored() {
        let t = text(&[user(), planner(ls()), result("DONE"), answer()]) + "{\"step_index\":9,\"type\":\"USER_IN";
        assert_eq!(read(&t).status, "idle");
    }

    #[test]
    fn garbage_never_panics() {
        let r = read("not json\n[1,2]\n{\"type\":7}\n\n{\"type\":\"PLANNER_RESPONSE\",\"status\":\"DONE\",\"model\":\"m\",\"input_tokens\":1e400,\"cache_read_tokens\":-5}\n");
        assert_eq!(r.status, "idle");
        let big = json!({"type":"PLANNER_RESPONSE","status":"DONE","created_at":"never","model":"m","input_tokens":u64::MAX,"cache_read_tokens":u64::MAX});
        let r = read(&text(&[big]));
        assert_eq!((r.context.unwrap().tokens, r.since_ms), (u64::MAX, 0));
        let neg = json!({"type":"PLANNER_RESPONSE","status":"DONE","model":"m","input_tokens":-5,"cache_read_tokens":7});
        assert_eq!(read(&text(&[neg])).context.unwrap().tokens, 7);
    }

    #[test]
    fn asks_name_the_path_of_file_tools() {
        let ask = |name: &str, args: Value| read(&text(&[user(), planner(json!([{"name":name,"args":args}]))])).pending.unwrap();
        assert_eq!(ask("write_file", json!({"Path":"\"/tmp/a.txt\"","Content":"\"x\""})), "write: /tmp/a.txt");
        assert_eq!(ask("edit_file", json!({"Path":"\"/tmp/a.txt\""})), "edit: /tmp/a.txt");
        assert_eq!(ask("read_file", json!({"Path":"/tmp/plain"})), "read: /tmp/plain");
        assert_eq!(ask("mcp_x", json!({"q":1})), "mcp_x");
        assert_eq!(ask("run_command", json!({})), "command: ");
    }

    #[test]
    fn arguments_and_prompts_are_unwrapped() {
        assert_eq!(arg(&json!("\"ls -la\"")), "ls -la");
        assert_eq!(arg(&json!("plain")), "plain");
        assert_eq!(arg(&json!(5000)), "5000");
        assert_eq!(arg(&Value::Null), "");
        assert_eq!(prompt_text("  hello \n"), "hello");
        assert_eq!(prompt_text("<USER_REQUEST>\nhi\n</USER_REQUEST>\n<ADDITIONAL_METADATA>x</ADDITIONAL_METADATA>"), "hi");
        assert_eq!(prompt_text("<USER_REQUEST>unclosed"), "<USER_REQUEST>unclosed");
    }
}
