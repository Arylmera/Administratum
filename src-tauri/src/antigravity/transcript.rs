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
    /// The first tool call of the last record, when that record is a model response still waiting for its results.
    pub pending: Option<String>,
}

pub fn read(text: &str) -> Read {
    let mut r = Read { status: "idle", task: "—".into(), ..Default::default() };
    // Only whole lines: the last one may still be in the middle of a write.
    let whole = text.rfind('\n').map_or("", |i| &text[..i]);
    for rec in whole.lines().filter_map(|l| serde_json::from_str::<Value>(l).ok()) {
        let Some(kind) = rec["type"].as_str() else { continue };
        let calls = rec["tool_calls"].as_array().filter(|c| !c.is_empty());
        r.since_ms = rec["created_at"].as_str().and_then(|t| chrono::DateTime::parse_from_rfc3339(t).ok()).map_or(0, |t| t.timestamp_millis());
        r.pending = None;
        r.status = "busy";
        match kind {
            "USER_INPUT" => r.task = prompt_text(rec["content"].as_str().unwrap_or("")).to_string(),
            "PLANNER_RESPONSE" => {
                if let Some(model) = rec["model"].as_str() {
                    let n = |k: &str| rec[k].as_u64().unwrap_or(0);
                    r.context = Some(Context { tokens: n("input_tokens").saturating_add(n("cache_read_tokens")), model: model.into() });
                }
                match calls {
                    Some(c) => r.pending = Some(ask(&c[0])),
                    None => r.status = "idle", // the turn's final answer
                }
            }
            _ => {}
        }
        if matches!(rec["status"].as_str(), Some("ERROR" | "CANCELED" | "INTERRUPTED")) {
            (r.status, r.pending) = ("idle", None);
        }
    }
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
        assert_eq!((r.status, r.task.as_str(), r.since_ms, r.pending, r.context), ("busy", "list the files", ms("2026-11-28T18:48:34Z"), None, None));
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
        assert_eq!((r.status, r.pending, r.task.as_str()), ("idle", None, "list the files"));
        assert_eq!(r.context, Some(Context { tokens: 20000, model: "gemini-4-neon-high".into() }));
        assert_eq!(read(&text(&[user(), planner(json!([]))])).status, "idle", "an empty tool_calls list is a final answer");
    }

    #[test]
    fn an_error_or_cancelled_last_step_is_idle() {
        for st in ["ERROR", "CANCELED", "INTERRUPTED"] {
            assert_eq!(read(&text(&[user(), planner(ls()), result(st)])).status, "idle", "{st}");
        }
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
