# Orca panel — design

A tab of its own in Orca's right sidebar, contributed by the Administratum plugin (`orca-plugin/`), that shows in
Orca what Administratum knows and Orca does not. Read-only in v1. Built on the Orca plugin bridge
([spec](2026-12-05-orca-plugin-bridge-design.md)); ships as plugin 0.2.0, installed through Settings > System > Orca
plugin (D10 revised).

**Status: built (P1–P3); live check P4 pending.** Plan: `docs/superpowers/plans/2026-12-06-orca-panel.md`.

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
| **D24** | **A components panel** (`"ui": "components"`, as Orca's `worker-panel` template makes): Orca's own components (`List`, `Badge`, `RelativeTime`, …) in TSX with no build step, so it takes Orca's theme by itself and never renders DOM; text from the summary can only be text. *Was:* an HTML panel with Orca's theme variables. |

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

`orca-plugin/src/panel.tsx` (`contributes.panels`, `"ui": "components"`, id `hall`, title `Administratum`,
icon `bot`). Three sections in the order O5, O4, O7: petitions first, since they wait on a person. An empty
section says so in one line. Not connected (Administratum not running): one line and the time of the last answer.
The rendering is split: `src/panelview.mjs` is pure (summary in, sections and rows of plain strings out), tested by node in CI; `panel.tsx` only maps those rows to Orca components, and polls while `ctx.visible` is true (F38). The worker's handlers (`adm.summary`, `adm.focus`) live in `bridge.mjs` with injected dependencies, so CI tests them; `worker.ts` stays wiring.

**Theme (Q40: O10, Q41: O11).** A components panel takes no colours of its own (F43), so the theme is an image: a
banner of the hall, one per built-in theme (`orca-plugin/assets/banners/<theme>.png`, 256x48 art px, the scribe at
its lectern between a brazier and a banner, F46; drawn by `tools/orca_banner.mjs` from each theme's own sprites and
palette). The summary carries the theme chosen in Administratum (`theme`, from `adm.theme` in `settings.json`, read at
start and on each settings save; a plain id or null), and the panel shows its banner; a theme pack, or an unknown id,
gets the Ordo Administratum one, since Orca only shows images shipped in the plugin (R18). `orca-plugin/banner.test.mjs`
checks the plugin's list (`BANNERS`) against `ui/theme.js`'s `THEMES`, each banner against the art, and the bundle.
The banner sits in a bordered `Box`, so the dark strip keeps an edge on a light sidebar (F47). The rest is Orca's grammar: each list
section has a count badge, petitions in `warning` (`danger` at 3 or more) inside a border of that tone, rows with
Orca icons (`bell`, `agent`), the state as a `KeyValue` with `accent` for an armed vigil or quiet hours on. Rows drop
Markdown marks (F45).

## Findings

- **F37** (2026-12-06, live roster) Orca's chat-native sessions carry no terminal handle: here every Claude Code session in an Orca chat, and an Antigravity session in Orca's `chat-scratch` folder, had `orca: null`. "No handle" alone does not mean "outside Orca"; the plugin's agents (joined by session id, as `merge` does) are the other half of the rule. Whether Orca's `agents.list` reports chat-native sessions at all is checked in P0.

## P0 findings (2026-12-06, Orca 1.4.291, host API 1.10, probe `local.adm-probe`, unloaded after)

- **F38** (Q-P1) A panel's timers stop while its tab is hidden: ticks every 2 s with `visible=true`, then nothing for
  18 s while another tab was shown, then ticks again; no tick ever said `visible=false`. The poll of D20 costs nothing
  while hidden; the panel still checks `ctx.visible` in case a later Orca keeps hidden panels running.
- **F39** (Q-P2) No host method opens a plugin's panel: the worker's and the panel's method lists (`orca plugin types`)
  have none, and `commands.run` only toggles Orca's own sidebars (`sidebar.right.toggle`, …). The status-bar item
  cannot open the tab; it stays as it is. The probe's status-bar command logged nothing after the click.
- **F40** (Q-P3) A plugin's tab goes at the end of the right sidebar's icon row, after the other plugins' (screenshot:
  `orca plugin shot --window`). `orca plugin open <key>` shows it.
- **F41** (Q-P4) `agents.list` per workspace lists chat-native Claude Code sessions with their `sessionId` and
  `terminalId: null` (4 of 4 here, this session included). So F37's rule holds for them. An Antigravity session in
  Orca's chat-scratch folder was not listed: it would show under O4. Accepted for v1.
- **F43** A components panel has only Orca's tones (`neutral`, `accent`, `success`, `warning`, `danger`), its icon
  list, `Box` borders and tints, and `Image` from a plugin file; no colour or font of its own. It follows Orca's light
  and dark themes.
- **F44** `orca plugin install` of changed files with the same grants and the same source installs at once
  (`approval: "kept"`): Orca binds consent to the grants and the source, not to the file contents.
- **F45** Petition questions arrive in Markdown (`**Q9**`); a `Text` shows the marks, so the view drops them.

## Open questions for P0 (answered above)

- **Q-P1** Does a panel stay alive (timers run) while its tab is hidden? Decides whether D20 needs a visibility check.
- **Q-P2** Can the status-bar item open the panel (a `command` that shows it)? If yes, clicking **Administratum ✓**
  opens the tab.
- **Q-P3** Where does Orca place a plugin's tab in the sidebar's row? Seen with `orca plugin shot`.
- **Q-P4** Does the plugin's `agents.list` / `agent.status.changed` cover chat-native sessions (F37)? Compare the bridge's agents with the roster live. If not, O4 cannot tell an Orca chat from an outside session, and needs another signal before P1.
