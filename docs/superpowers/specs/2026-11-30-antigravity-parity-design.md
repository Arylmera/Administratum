# Antigravity at parity with Claude Code — design

**Status: decided** (2026-11-30, Q1–Q4 answered below; "Observed live" supersedes F3). Follows `2026-11-28-antigravity-design.md` (watch-only CLI
source, verified on Linux only).

Goal (Guillaume, 2026-11-30): an Antigravity session gets the same integration as a Claude Code one, and its
scribe gets its own character set, derived from the Claude one but distinct enough to tell apart at a glance.

## Findings on this machine (Windows 11, 2026-11-30)

- **F1** `presence.rs` `is_agy` accepts `antigravity` / `antigravity.exe`. On Windows the desktop IDE's process is
  `Antigravity.exe`: with the IDE open, it can pass for a live CLI process and pair with a CLI lock by cwd. A bug
  today, independent of the rest.
- **F2** `~/.gemini/antigravity-cli/` has the documented layout (`presence/*.lock`, `brain/`, `cache/`,
  `conversations/`, `conversation_summaries.db`): the CLI source should find it. Not yet seen with a live `agy`:
  none runs now, and `~/.gemini/antigravity-cli/bin/` holds only `agentapi.bat` (the PATH entry
  `%LOCALAPPDATA%\agy\bin` does not exist).
- **F3** The desktop IDE keeps its agents in `~/.gemini/antigravity/` with the same `brain/*/…/transcript.jsonl`
  format, `annotations/`, `conversations/` and `conversation_summaries.db`, but **no `presence/`**: the CLI's
  liveness rule cannot see them.

## Parity table

| Claude Code feature | Antigravity CLI today | Proposed |
|---|---|---|
| Scribe, status, task, title, model, context | yes (Linux) | verify on Windows (U1) |
| Petition: what it asks, risk, toast | yes, watched | unchanged |
| Answer from card / toast / remote / phone | no | through Orca (U2) |
| Open in Orca | yes | unchanged |
| Chronicon, Tithe tokens | yes | unchanged |
| Stuck detection | yes | unchanged |
| Usage window (5 h / weekly) | no | **never**: Google bills it, nothing to read |
| Answer outside Orca | no | **never**: `agy` has no service that takes an answer |
| Subagents as helpers (adepts) | no | open (Q3) |
| Own character | no | U4 |
| Desktop IDE agents | no | open (Q1) |

## Units (one PR each, in this order)

- **U1 Windows verification and F1.** Restrict `is_agy` to the CLI's real image name on Windows (measured, not
  guessed). With a live `agy` in an Orca terminal, default permission mode, scratch folder: check that held locks
  can be listed and stat'ed, that `sysinfo` returns the cwd, that a command prompt and a file-write diff review
  both show step status 9. Needs Guillaume to start the session (it calls Google).
- **U2 Answering through Orca.** Never reuse Claude's digit map: Antigravity's option 3 is "always allow, persist
  to settings.json", where Claude's 3 is "No". At answer time, peek the terminal, parse the numbered list, pick
  the digit by the option's text ("Yes, run command" / "No, cancel"); if the list does not parse, or the wanted
  option is missing, refuse and leave the petition to the user. `set_watch_only` lifts only for terminals that
  pass this check. Gate test: a deny that would send 2 or 3 turns red, on the card, toast, remote and phone paths.
  Whether "always allow in this conversation" (option 2) is offered: Q2.
- **U3 Desktop IDE agents** (D5): the second data dir, holder `language_server`, folder from `workspace_uris`.
  Can land before U2: it touches the roster, not the answer path.
- **U4 Subagents as scribes** (D7).
- **U5 Characters** (D8). Built: see "U5 as built" below.

U1's Windows half no longer waits on a live `agy`: the IDE's lock gave the pairing method; one `agy` run in an Orca
terminal is still needed for U2 (the prompt's text on Windows).

## Characters (U5)

- **D1** Supersedes the 2026-11-28 decision "the model line is enough, no mark on the scribe" (Christian):
  Antigravity scribes get their own look.
- **D2 (proposed)** Derived, not redrawn per world: the agent picks a palette remap of the scribe's robe slots plus
  one overlay frame (a small mark: a Gemini twin-star on the hood or chest), drawn once per family in the key
  palette. Every one of the 14 worlds gets it, including the 9 that draw the base scribe; a world that redraws its
  scribe (cyber, darwin, orbital, tower, vault) may also redraw the mark. Rank stays readable (the rank sash is
  unchanged).
- **D3 (proposed)** Families: `scribe` and `scribe39` (flat and 2.5D). `adept` / `adept39` only if subagents land
  (Q3).
- **D4 (proposed)** The new frames are optional in a theme pack: a pack without them falls back to the Claude
  scribe, so `checkTheme` / `LOCKED` reject no existing pack.
- Art workflow per `CLAUDE.md`: sprite viewer open, `node ui/art.test.mjs`, `node ui/sprites.test.mjs`, galleries
  regenerated, one issue on the Sprite board.

Alternative set aside: a fully redrawn character per world (24 sheets). Distinct, but 5–10× the art, and every
future world owes two characters.

## Observed live (2026-11-30, desktop IDE 2.36.0, a review of this repo)

| Fact | How seen |
|---|---|
| The IDE **does** keep `~/.gemini/antigravity/presence/<uuid>.lock` (the folder appears with the first conversation; F3 saw a machine where none had run yet). | listing |
| The lock is held by `resources\bin\language_server.exe` (`--app_data_dir antigravity`), **not** by `Antigravity.exe`. | Windows Restart Manager (`RmGetList`), which names the processes holding a file open without opening or locking it |
| A held lock can be listed and opened for read with share read-write: Windows locks do not hide it. | `File.Open` |
| Same transcript format and step database as the CLI; `cache/last_conversations.json` does not exist. New tool `update_focus` (`focus`). A `GENERIC` step can be `RUNNING`. | transcript, `conversations/` |
| The workspace is only in `conversation_summaries.db` `workspace_uris` (`file:///c%3A/…`), not in the transcript or the process arguments. Its `-wal` exists while the IDE runs. | a copy of the database |
| Subagents (`agent_name` `reader` / `writer`, `parent_conversation_id`) are summary rows with their own `conversations/<uuid>.db`, but **no lock and no transcript**. | a copy of the database, `presence/`, `brain/` |

Consequences:

- **Pairing on Windows** uses Restart Manager for every lock of both data dirs: exact, like `/proc/locks` on Linux,
  and it never takes the lock. The cwd pairing stays as macOS's only path.
- **F1 fix**: only `agy` and the CLI's / IDE's `language_server` holders count; `Antigravity.exe` never does.
- **The IDE's folder** comes from `workspace_uris`, read with the `steps.rs` rules (read-only, only while `-wal`
  exists, `busy_timeout` 200 ms, short transaction). This is the database the 2026-11-28 design left unread; the
  `-wal` guard keeps D5 (nothing created in Antigravity's folder).

## Decisions (2026-11-30, Guillaume)

- **Q1 → D5** Desktop IDE agents are in scope: a second data dir under the same source (`antigravity` beside
  `antigravity-cli`). An IDE agent has no terminal, so it cannot be answered (no Orca, no service): watched only.
  This is the one parity row the IDE cannot reach.
- **Q2 → D6** Same answers as Claude: Approve / Always / Deny, with the same risk and phone rules
  (`ui/petition.js` `allowed`). Mapped by the option's **text**: Approve → "Yes, …", Always → "Yes, and always
  allow in this conversation …" (scoped to the conversation, like Claude's session-scoped always), Deny → "No, …".
  The "Persist to settings.json" option is never sent.
- **Q3 → D7** Subagents show as ordinary scribes, not helpers. A subagent has no lock and no transcript: it is on
  the roster while its parent is, and its summary row says `RUNNING` or `not_fully_idle`; status from its step
  database. Name: the parent's title + `agent_name`. Chronicon and Tithe for subagents: none until their token
  figures are found in plain columns (no protobuf decoding). A "helper" presentation is a later step.
- **Q4 → D8** Recoloured scribe (D2), with the mark.

## As built — U1 + U3

- Windows pairing: `presence::held_windows`, one Restart Manager query over every lock of a data dir (nobody holds
  any: done), then one per lock; asked with the 5 s process listing. Behind `Source::holders_of`, so the source tests
  run on every platform. Measured: 336 ms for the first tick with 46 CLI locks and 1 desktop lock.
- The desktop app **closes its databases between writes**: at idle neither `conversation_summaries.db` nor
  `conversations/<id>.db` has a `-wal`. So `workspace` reads the summary row `immutable` when no `-wal` exists (no
  log pending; creates nothing, tested), and normally when one does.
- **R2 (open)**: `steps::newest` still reads only while a `-wal` exists. For the desktop app that may miss a
  permission prompt (a pending step shows as working). Verify with a prompt in the app before U2; the same
  `immutable` read is the likely fix.
- The desktop app's annotation line carries more fields after the title (`last_user_view_time:{…}`): `title_of`
  reads the quoted string up to its closing quote.

## R2 resolved, U2 as built

- **R2**: the desktop app's permission prompt (request-review preset, 2026-11-30) leaves its newest step at
  `(132, 9)` with the `-wal` present for as long as the card is up; a deny turns it to `(132, 7)` with a `GENERIC`
  `ERROR` "user denied permission". The existing rule shows it waiting, then idle. Its card is in the app's own
  window, so it stays unanswered from the widget (D5).
- **The CLI card on Windows** (agy 1.5.20): "Run this command?", `> 1. Yes, run command`, `2. Yes, and always allow
  in this conversation for commands that start with '…'`, `3. … (Persist to settings.json)`, `4. No, cancel`; one digit
  answers it without Enter (4: step 9 -> 7, transcript "user denied permission"). The TUI's modes cycle with
  shift+tab: auto -> plan -> default (no label) -> accept-edits. On Windows, default mode ran `git status`,
  `git ls-remote`, a listing outside the workspace and a file write **without** a card; the one card seen came from a
  sandbox escalation (git in a worktree whose `.git` points outside the sandbox). So a card is rarer than in the
  Linux note.
- **U2**: `registry::parse_agy_prompt` reads that card, by text (D6); `orca.rs` reads the terminals the poll loop
  names (`set_agy_terminals`, which replaces `set_watch_only`) with it, and every other terminal with Claude's parser;
  neither parser accepts the other's dialog. The UI, the toast and the remote view treat an `agy` card in Orca as
  answerable, under the same risk and phone rules.
- **Not verified live**: the whole widget path against a live card (the card could not be made to appear again in
  three tries).

## U5 as built — the Antigravity scribe (D8)

- **Recolour** (`ui/agy.js` `agyRobe`), worked out from each world's rank robe, never stored per world:
  - The hue is the first of Gemini's blue 217°, violet 275°, rose 330° and cyan 190° that is at least 60° from the
    robe's own hue. A grey robe takes blue.
  - Saturation is at least 0.55. Lightness maps into [0.22, 1] the same way for every slot, so near-black robes show
    colour, and the shading and the rank order hold.
  - A rank marker (`t T z`) follows the robe when it is close in hue, saturation and lightness. Example: Contrast
    keeps the Tier II red cog on a brighter red robe. A gilded marker stays, such as gold on ivory, or gold on
    Darwin's orange. The hub `j` goes with its cog. The sash `y` is never touched.
  - Claude to agy is at least ΔE 20 in every world and rank.
- **Mark**: `glyph agy`, a 7x6 twin-star drawn only in the base `scribe` sheet, in its own slots `u` and `+`. Their
  colours are fixed: pale on a dark robe, deep blue on a light one. It is laid at `glyph up` / `glyph down`
  (`glyph N` / `glyph S`), clipped to the robe (`sprites.js` `marked`, `onto`), so an arm or the sash covers it as
  it would in front of the robe. There is no mark from the side.
- **Placement** (`tools/agy_art.mjs`): searched per sheet for the most visible spot on every rank's walk frames and
  every gesture. All backs are 100% visible, except vault, and fronts are 93–100%. This departs from D2's "hood or
  chest": the seated scribe shows its back, and the back of the hood carries the rank cog, so the mark goes on the
  upper back. From the front it is on the hood side (40k), on the hat (Arcane Tower), on the head (Darwin 2.5D) or
  on the chest.
- **Exceptions**:
  - Vault 111 has no mark from behind: its one robe patch on the back is the 111.
  - Darwin's "robe" is the ape's fur, so the agy ape is blue.
  - Where two ranks of a world already share near-identical robes (Corpo, Rain, Green Code, Xenos standard and
    novice), their agy robes do too; the rank body frames and markers still tell them apart.
- **Packs (D4)**: the places come only from the sheet that draws the body. A pack scribe without them gets the
  recolour alone and is never refused (`agy.test.mjs`, a pack fixture). The places are base anchor names, so a
  pack may set them, and it may redraw `glyph agy`.
- **Seen in**: the viewer and gallery rows `SCRIBE.agy.<rank>` and `SCRIBE39.agy.<rank>`, each with Claude and then
  Antigravity from behind, the front and the side. Covered instead: the parser on the captured screen (and on reordered and persisting variants: the
  settings filter is proven to be what refuses them), the per-terminal parser choice, the Orca read and one-digit
  answer that the Claude path already uses, and a deny typed through Orca's `terminal send` on the live card.
