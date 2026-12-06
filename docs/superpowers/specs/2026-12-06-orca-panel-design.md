# Orca panel — design

A tab of its own in Orca's right sidebar, contributed by the Administratum plugin (`orca-plugin/`), that shows in
Orca what Administratum knows and Orca does not. Read-only in v1. Built on the Orca plugin bridge
([spec](2026-12-05-orca-plugin-bridge-design.md)); ships as plugin 0.2.0, installed through Settings > System > Orca
plugin (D10 revised).

**Status: designed; not built.** Plan: `docs/superpowers/plans/2026-12-06-orca-panel.md`.

## Content (user, Q31: O4 + O5 + O7)

| Code | Section | Rows |
|---|---|---|
| **O4** | Agents outside Orca | Every session Orca does not host (F37: no Orca terminal handle **and** no agent the plugin reported under its session id): OpenCode, Antigravity, Claude Code started elsewhere. Name, department, agent, status, since when, task title |
| **O5** | Petitions | Every session waiting on a person by the tray's own rule (`window::waiting_count`'s predicate, one writer), Orca's own included: name, agent, waiting since, the question when known. A row whose session has an Orca terminal focuses it on click; the others say where they run |
| **O7** | Administratum | Night Vigil armed or not (and its deadline), quiet hours on or off now, the app's version |

Left out: usage and cost (the Cogitator panel shows them), answering a petition (D13 and the remote-action gate: a
decision of its own), the Chronicon (O6, later).

## Decisions

| | Decision |
|---|---|
| **D20** | **Pull, while the panel asks.** The panel asks the worker (`window.orca.plugin.request('adm.summary')`) when it opens and every 2 s while it is visible; the worker answers from `GET /orca/summary`. Nothing is sent when no panel is open. The long-poll (`/orca/next`) stays for commands only. |
| **D21** | **One summary, built by Administratum.** The poll loop keeps a summary of the roster after each tick (`orcabridge::publish`); the route serves the last one. The plugin never sees the roster itself, only the summary's fields. |
| **D22** | **No path field is ever copied.** No `cwd`, transcript path or worktree path goes into the summary: a name, a department and a title say which session it is. `title` and the petition's `asks` come from transcripts and may hold a path or a command: both pass `mask::mask` and the card's caps. A test puts a sentinel in every path field of a session and fails if it reaches the serialized summary. |
| **D23** | **Focus uses the plugin's own access.** A click on an Orca session's petition calls `terminal.focus` from the worker (already granted: `workspace:write`). No new capability; the panel is a contribution, so 0.2.0 still needs a new approval (F20), which the Settings button asks for. |
| **D25** | **The protocol stays at 1.** `/orca/summary` is a new route on the same listener; a plugin 0.2.0 talking to an app without it (0.19.0 until 0.20.0 ships) gets 404, and the panel says "this Administratum is too old for the panel" while the bridge keeps working. A protocol bump would turn the whole bridge to `protocol?` for a mismatch the panel can handle alone. |
| **D24** | **The panel draws with Orca's theme variables** (`--orca-*`, as the Cogitator does), and follows `window.orca.on('theme')`. Text from the summary is set as text, never as markup. |

## Wire

`GET /orca/summary` (same listener, same checks and secret as the other `/orca/` routes) answers 200 with:

```json
{
  "protocol": 1,
  "app": "0.20.0",
  "at": 1765000000000,
  "outside": [{ "name": "terra-3b", "dept": "Terra", "agent": "opencode", "status": "busy", "sinceMs": 1765000000000, "title": "…" }],
  "petitions": [{ "name": "adm-7", "dept": "Administratum", "agent": "claude", "sinceMs": 1765000000000, "asks": "…", "terminalId": "term_…" }],
  "vigil": { "armed": false, "deadline": null },
  "quiet": false
}
```

Caps (one writer: `orca-plugin/src/protocol.mjs`, gated from Rust as today): at most `MAX_SNAPSHOT` rows per list,
strings capped like the events'. `terminalId` only when the session has a valid Orca handle. A fixture
`orca-plugin/fixtures/protocol/summary.json` is parsed by both sides.

## Panel

`orca-plugin/src/panel.html` + `panel.js` (`contributes.panels`, `"ui": "html"`, id `hall`, title
`Administratum`). Three sections in the order O5, O4, O7: petitions first, since they wait on a person. An empty
section says so in one line. Not connected (Administratum not running): one line and the time of the last answer.
The rendering is split: `src/panelview.mjs` is pure (summary in, sections and rows of plain strings out), tested by node in CI with no DOM; `panel.js` builds the nodes with `textContent` only, and a test fails if it holds `innerHTML` or `insertAdjacentHTML`. The worker's handlers (`adm.summary`, `adm.focus`) live in `bridge.mjs` with injected dependencies, so CI tests them; `worker.ts` stays wiring.

## Findings

- **F37** (2026-12-06, live roster) Orca's chat-native sessions carry no terminal handle: here every Claude Code session in an Orca chat, and an Antigravity session in Orca's `chat-scratch` folder, had `orca: null`. "No handle" alone does not mean "outside Orca"; the plugin's agents (joined by session id, as `merge` does) are the other half of the rule. Whether Orca's `agents.list` reports chat-native sessions at all is checked in P0.

## Open questions for P0

- **Q-P1** Does a panel stay alive (timers run) while its tab is hidden? Decides whether D20 needs a visibility check.
- **Q-P2** Can the status-bar item open the panel (a `command` that shows it)? If yes, clicking **Administratum ✓**
  opens the tab.
- **Q-P3** Where does Orca place a plugin's tab in the sidebar's row? Seen with `orca plugin shot`.
- **Q-P4** Does the plugin's `agents.list` / `agent.status.changed` cover chat-native sessions (F37)? Compare the bridge's agents with the roster live. If not, O4 cannot tell an Orca chat from an outside session, and needs another signal before P1.
