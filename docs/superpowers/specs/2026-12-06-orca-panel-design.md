# Orca panel — design

A tab of its own in Orca's right sidebar, contributed by the Administratum plugin (`orca-plugin/`), that shows in
Orca what Administratum knows and Orca does not. Read-only in v1; plugin 0.3.0 adds buttons, behind a switch
([actions spec](2026-12-06-orca-panel-actions-design.md)). Built on the Orca plugin bridge
([spec](2026-12-05-orca-plugin-bridge-design.md)); ships as plugin 0.2.0, installed through Settings > System > Orca
plugin (D10 revised).

**Status: built and live (P1–P5); the panel redrawn as an HTML page in Administratum's look (O12, P7–P10).** Plan: `docs/superpowers/plans/2026-12-06-orca-panel.md`.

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
| **D24** | **An HTML panel in Administratum's look (O12, Q43).** The default `ui: "html"` frame (`panel/index.html`): Orca's sandbox closes the network except the plugin's own files, the page calls the worker with `orca.plugin.request`, and every string reaches the DOM through `textContent` or an attribute, never as markup (`panel.test.mjs` refuses `innerHTML` and its kin). It is painted with the palette of the theme chosen in Administratum, which rides in the summary. *Was:* a components panel (`"ui": "components"`, `src/panel.tsx`), which takes Orca's tones only (F43): the user asked for the whole panel in the theme, not only a banner. |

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
  "quiet": false,
  "theme": "tier2",
  "palette": { "--bg": "#060404", "--display": "'Pirata One', serif" }
}
```

Caps (one writer: `orca-plugin/src/protocol.mjs`, gated from Rust as today): at most `MAX_SNAPSHOT` rows per list,
strings capped like the events'. `terminalId` only when the session has a valid Orca handle. A fixture
`orca-plugin/fixtures/protocol/summary.json` is parsed by both sides.

## Panel

`orca-plugin/panel/` (`contributes.panels`: id `hall`, title `Administratum`, icon `bot`, `entry`
`panel/index.html`, no `ui`, so an HTML frame). Three sections in the order O5, O4, O7: petitions first, since they
wait on a person. An empty section says so in one line. A note card replaces them when there is no summary
(offline, starting, the app too old, the plugin too old).

The work is split so CI tests all of it with node:

- `src/panelview.mjs` (pure): the answer and the time in, a view of plain strings out (sections, rows with stable
  keys, the banner, the palette, the footer with a "last answer" line once the summary is a minute old, F60, F91).
- `src/panelpoll.mjs`: one request at a time, the next only 2 s after the answer, a newer request wins, and one
  failed answer does not blank a panel that shows data (two in a row do) (F54).
- `panel/panel.mjs`: lays the view out with `createElement`; it redraws only when the view changed (F61), keeps the
  keyboard focus on the same row, asks again at once when a focus did not happen (F58), and stops on
  `pagehide` (Orca closes the page while its tab is hidden, F38).
- The worker's handlers (`adm.summary`, `adm.focus`) live in `bridge.mjs` with injected dependencies; `worker.ts`
  stays wiring.

**Theme (Q40: O10, Q41: O11, Q43: O12).** The summary carries the theme chosen in Administratum (`theme`, from
`adm.theme` in `settings.json`, read at start and on each settings save; a plain id or null) and its resolved chrome
colours (`palette`). The UI sends them (`ui/chrome.js`, `invoke('set_orca_palette')`, on start and on each theme
change, so a theme pack is painted too); `src-tauri/src/orcabridge/look.rs` keeps the 36 keys of `PALETTE` only
(gated against `chrome.js` `ORCA_PALETTE` and the plugin's `protocol.mjs` `PALETTE`, F96), each a `#hex`, `rgb()` or `rgba()` colour, and `--display` one of the two
shipped fonts (gated against `themepack.js` `FONTS`). The plugin checks them again (`protocol.mjs` `paletteOf`: the same keys, the same colour rule) and
sets them with `style.setProperty` only. `panel.css` defaults equal `ui/css/base.css` (a test), so a summary with
no palette shows the Ordo Administratum look. The banner (one per built-in theme,
`orca-plugin/assets/banners/<theme>.png`, drawn by `tools/orca_banner.mjs`, F46) heads the page; a theme pack gets
the Ordo Administratum one, since Orca only shows images shipped in the plugin (R18). The fonts (VT323, Pirata One,
OFL) ship in `orca-plugin/assets/fonts/` with their licences.

The look: petitions are parchment slips under a wax edge (a button with an arrow when they have a terminal); the count
is a wax seal that turns to alarm and throbs at 3 or more (not with reduced motion); sessions outside Orca are iron
plaques; the state is a ledger where what is on glows green. Rows drop Markdown marks and leading status emoji (F45).

`tools/orca_panel_preview.html` (not shipped) shows the real page with sample data in every built-in theme and every
note: serve the repo root (`python -m http.server 8123`) and open `/tools/orca_panel_preview.html`.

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
- **F65** (O12 probe) The app's chrome colours are CSS custom properties (`ui/css/base.css`, a theme's `T.ui`); their
  resolved values are what the UI sends, so a theme pack needs nothing of its own.
- **F66** The display fonts (VT323, Pirata One) are under the SIL OFL: the plugin may ship them with the licence text.
- **F67** Changing the panel from `components` to `html` kept Orca's approval (`approval: "kept"`), as F44: the
  grants and the source did not change.
- **F68** On this machine, `\u` escapes in heredocs, scripts and some tool writes can turn into the real characters.
  The CONTROL regex is built from char codes, and a Trojan Source gate (`protocol.test.mjs`) fails on any BiDi or
  invisible character in the plugin's sources.
- **F69** (bug, fixed) The panel's 401 retry re-read the settings into the bridge's own `conf`, which reconnected the
  long-poll. The panel now keeps its own `panelConf`; a test asserts no new `hello`.

## Second reviews (P11, Q44: applied as triaged)

A design pass on screenshots of every theme, and Antigravity on the final code (two parts, code inline, no tools).

- **Design, applied:** the wait time reads first (F70); the agent apart from the name, the whole text on hover (F71);
  an outside session's task on two lines (F72); the ledger labels a touch lighter, measured at 5.1:1 or more in every
  theme (F73: the claimed `--dim` failure was measured false elsewhere); the "starting" note with a copper edge
  (F74); the settings path on a line of its own (F75); the urgent seal throbs three times, then rests (F76); one inset
  for every card (F77); a full or hollow mark beside each state, so colour is not the only sign (F78); a mark before
  the stale line (F79). **Not applied:** an alarm edge on old petitions (a new rule), a pulsing dot on "starting".
- **Page and poll, applied:** a throw while drawing is reported and the poll goes on, and that answer is not kept as
  shown (F80); the focus comes back without a scroll jump, or goes to the section heading when its row left (F81);
  one live region that stays in the page announces notes and the stale line (F82); `stop()`/`now()` from inside an
  answer set no stray timer (F83); an empty answer is a failure (F84); a petition's label carries agent and time
  (F85); headings read "Petitions 4 waiting" (F86); `start()` runs once (F87); dark text on the urgent seal, 5.4:1 or
  more (F88); long tokens wrap (F89). **Not applied:** patching rows in place instead of redrawing (F81's larger fix).
- **Worker, view, checks, applied:** any answer but a summary drops the panel's settings, so the secret never keeps
  going to a port another process took (F90); stale from a minute, never "for now" (F91); OSC sequences go whole,
  with U+061C, and nothing is replaced by a space (F92); emphasis marks go around words in any script (F93); row keys
  are unique (F94); an older failure never drops newer settings, and a refused body is let go (F95); the plugin keeps
  exactly `PALETTE`, and both sides cap `rgb()` at 40 (F96); each failed focus is logged, and "starting" clears the
  last log (F98); `ago` of no number is no time (F99). **Rejected:** F97 (a palette landing out of order):
  `set_orca_palette` is a sync command, which Tauri runs on the main thread in arrival order (not proven by a test).
- The protocol test's source gate also refuses control characters, since a mangled escape writes one (F68).

## Open questions for P0 (answered above)

- **Q-P1** Does a panel stay alive (timers run) while its tab is hidden? Decides whether D20 needs a visibility check.
- **Q-P2** Can the status-bar item open the panel (a `command` that shows it)? If yes, clicking **Administratum ✓**
  opens the tab.
- **Q-P3** Where does Orca place a plugin's tab in the sidebar's row? Seen with `orca plugin shot`.
- **Q-P4** Does the plugin's `agents.list` / `agent.status.changed` cover chat-native sessions (F37)? Compare the bridge's agents with the roster live. If not, O4 cannot tell an Orca chat from an outside session, and needs another signal before P1.
