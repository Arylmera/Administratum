//! Antigravity CLI (`agy`) conversations, a third source beside the Claude registry and OpenCode: the presence
//! locks say which conversations a live `agy` holds open (`presence`), the JSONL transcript what each one does
//! (`transcript`), and the newest step of its database whether it waits on a permission (`steps`). Nothing of
//! Antigravity's is ever written, created or locked, and nothing here can answer a prompt.
#![allow(dead_code)] // until the roster reads it (the next commits)
pub mod presence;
pub mod steps;
pub mod transcript;
