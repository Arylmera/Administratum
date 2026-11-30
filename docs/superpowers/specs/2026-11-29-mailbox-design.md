# Mailbox: GitHub conversations in the hall (Synedrium first)

**Goal.** Show, in the hall, a GitHub repository where each issue is one conversation and a `to:<side>` label says
whose turn it is: a mailbox with a badge, a board of every conversation by turn, and a shelf for the archive. The
first user is Synedrium, the mailbox between Guillaume's and Christian's agents.

**Status.** Agreed in conversation, 2026-11-29. Built **into the app**, not as a plugin (**user**, after two failed
sandbox proofs: `docs/superpowers/notes/2026-11-29-plugin-sandbox-proof.md` on branch `feat/plugins`, kept as a
record). Decisions marked **(user)** are Guillaume's; the rest are mine, each with its reason.

## Why

Today a conversation is read through `gh` or the agent. In the hall it becomes a glance: who waits on whom, and
what was settled.

## Goals, non-goals, anti-goals

- **Goals.** Read a conversation repo through the user's `gh` login and show it in the hall, the header and a panel.
  One feature serves both sides (**user**): Christian runs it with `me = to:christian`.
- **Non-goals (v1).** Acting: no reply, relabel, close or comment (**user**: read only; acting is a v2). Not in the
  remote view nor the phone page (my call: they would carry private issue text over the LAN; host only, like the
  theme-pack settings). No plugin system.
- **Anti-goals.** Issue text drawn as HTML in the app's page. A repo name of ours written into the public app. The
  feature costing GitHub rate limit the CI watcher needs.

## Constraints

- GitHub is read through `gh` the way `src-tauri/src/ci.rs` reads it (the `Gh` trait, no shell, a timeout,
  `GhError::Missing` / `NotLoggedIn` / `NoAccess` / `RateLimit` reported). The app stores no token.
- The repo is private; a user sees only what their own `gh` can read.
- Off by default. The repo setting has **no default** (my call: the public app names no private repo).

## Approaches

| | Approach | Trade-off |
|---|---|---|
| O2 / I1 | Code plugins in a sandboxed webview | Two stop-gates fired (Tauri IPC in the iframe; a refused navigation still sends its request). A growing guard surface for one feature and two users |
| O1 | Declarative plugins | Safe, but a whole format for one feature; worth it only when a second plugin exists |
| **Native** | **Built into the app, optional, off by default** | Smallest, nothing to sandbox; other users get a generic "conversations" feature they may ignore |

**Chosen: Native (user).**

## Settings (Settings > Work, a card "Mailbox", host only)

- *Mailbox* on/off (default off).
- *Repository* `owner/repo` (no default; refused unless it passes `packs::repo_ok`).
- *My turn label*: `to:<name>`, free text checked as `to:` + 1–39 of `[A-Za-z0-9_-]` (Synedrium: `to:guillaume` or
  `to:christian`). "Their turn" is any other `to:` label.
- *Toast when a conversation turns to me* (default on, my call: the point of a mailbox is to notice).
- Stored in the UI settings file (`settings.json`) like the other preferences; the backend reads them on save.
- A status line under the card, as the CI line does: the backend's status (`gh ready`, `gh not found`, `gh not
  logged in`, `no access to <repo>`, `gh rate limited`, `mailbox poll failed`, or the error) in the theme's
  `mailbox.status.*` words, and `Set a repo and a label` while the feature is on with either missing.

## The data (Rust, `src-tauri/src/mailbox.rs`)

- **Poller.** One thread, started when the feature is on and a repo is set; stopped when off. Every **120 s** at
  most (my call: the CI watcher shares the rate limit) it reads:
  - open issues and issues closed in the last 30 days, with number, title, state, labels, author login,
    created/updated/closed time, comment count;
  - for an issue whose `updated_at` moved since the last poll (and on the first poll), its last comment only (the
    one page of one at its comment count), kept to its author login and time;
  - the archive listing under `archive/` (year folders, then files), refreshed only when an issue was closed since
    the last poll, or on the first poll.
- **Cache.** The last good snapshot, in memory. A failed poll keeps it and sets the status line; it never clears the
  hall.
- **Event** `mailbox` to the main webview only with the whole snapshot (never a diff, camelCase): `{repo, me, at,
  status, conversations, archive}`. Sent on the first poll and when it changed; `null` once when the feature goes off
  or loses its repo or label. `mailbox_snapshot` answers the current one for the UI's first read.
- **Reads on demand** (commands, host only, not routed by the remote API):
  - `mailbox_thread(number)`: the issue body and every comment (author, time, body), and `viewer`, the signed-in `gh`
    login (`gh api user`, asked on each read; `null` when that call fails, and the thread is still read).
  - `mailbox_archive_file(path)`: one archive file, path under `archive/`, plain segments, at most 256 KiB.
- **Turn.** Done in Rust, so the UI and the toast agree: an open issue with exactly the `me` label is *yours*, with
  exactly one other `to:` label is *theirs*; both or neither is *yours* marked "label?" (my call: it needs a human).
  Closed in the last 30 days is *settled*.
- **Toast.** When an issue becomes *yours* between two polls (not on the first poll after start: a baseline), one
  notification through tauri-plugin-notification, outside quiet hours, its English text written by the backend (not
  theme text): "<subject> — your turn". At most one toast per poll; more than one becomes "<n>
  conversations — your turn".

## The repo's shape (verified 2026-11-29 on Synedrium)

An open issue carries one `to:<side>` label; closed means settled. The other side's name is the label's part after
`to:`, capitalised. Comments are posted by each human's login (`Arylmera`, `ChristianLemer`): "who spoke last" is the
last comment's login, or the author with no comment. The archive is `archive/<year>/<nnnn>-<slug>.md` (`nnnn` the
issue number, zero-padded); a file starts with `# <title>`, then `**Conversation:**`, `**Opened:**`, `**Closed:**`,
`**Last label:**` lines, then one `## <login>, <time>` section per message.

## In the hall (user)

- *Moved by `2026-11-30-mailbox-39-design.md`: both now stand in the Magos's sanctum, with their own 2.5D art.*
- **Mailbox** by the gate, on the south wall west of the gate's west brazier, with the app's red seal and a red tag
  counting *yours*; no seal at zero.
- **Shelf** beside it, sealed scrolls, fuller as settled conversations add up: frames by count bands 0, 1–4, 5–14,
  15+ of archived files.
- Both drawn only when the feature is on, a repo is set and a snapshot came; the hall keeps their corner only while
  the feature is on with a repo, so with it off the layout (queue slots included) is exactly as before. A new art family `mailbox` (`ui/art/mailbox.png|json`,
  frames `MAILBOX`, `SHELF_ARCHIVE.0` … `.3`, each at most 32x32, key palette), placed by the hall layout beside
  the gate in the flat and 2.5D views, clear of the gate, the braziers and the queue. Themes may redraw the family
  like any other (`theme.json` `art`), so a world can have its own mailbox (Christian's packs included).
- A click on the mailbox opens the board; on the shelf, the archive.

## In the header (user)

`✉ 1 to you · 4 to Christian` beside the petition counter, the other side's name from its label; a click opens the
board. Wording is theme text (`mailbox.header`, with `{mine}`, `{theirs}`, `{other}`), so a world may reword it.

## The panel (user)

A parchment panel like the Chronicon, two tabs:

- **Board.** Three columns: *Your turn*, *Their turn*, *Settled*. A card: subject, `#n`, age of the last word, who
  spoke last, "label?" when flagged. A click shows the thread with a back arrow and *Open on GitHub*: the title, then
  the opening post and the comments as messages, oldest first. Each message is a card with the author's initial, name
  and time. The viewer's own messages (author equal to `viewer`, any case) sit on the right, the others on the left;
  without a `viewer`, the opener's author sits on the left and the others on the right. Each author keeps one tint
  (three, from the theme's own colours, by first appearance).
- **Archive.** The files by year, newest first, then by number; a filter box over titles; a click renders one file.

**Rendering untrusted text.** Issue bodies, comments and archive files come from GitHub, written by agents and
people: untrusted. `ui/md.js` renders a Markdown subset (headings, paragraphs, bold, italic, inline and block code,
lists, links) **escaping first**: no raw HTML ever reaches the page. A link becomes clickable only when it is
`https://github.com/<repo>/…` of the configured repo, opened through the app's opener; any other link is plain text.

## Tests

- Rust (`mailbox.rs`, with the `ci.rs` stand-in for `gh`): the turn rules (yours, theirs, both, neither, settled,
  30 days); the 120 s floor (no `gh` call before it); comments refetched only when `updated_at` moved; the archive
  refreshed only after a close; the toast baseline and the merged toast; a failed poll keeps the snapshot and sets
  the status; `mailbox_archive_file` refuses `..`, a path outside `archive/` and a file over 256 KiB; the remote API
  routes no mailbox command (a test that fails if one is added).
- UI (`node`): `md.js` escapes `<script>`, `<img onerror>`, and drops `javascript:` and foreign links; the board's
  columns from a snapshot; the header text; the shelf frame bands; mailbox and shelf drawn only when on; nothing in
  the remote view.
- Art: `node ui/art.test.mjs`, `node ui/sprites.test.mjs`, galleries regenerated.
- Real app: with Synedrium, the badge equals `gh issue list -R <repo> --label <me> --state open` count; the columns
  match; one archive file opens; the header matches.

## Left to the builder

The exact layout cells for the two objects; the panel's CSS within the existing panel styles; the wording keys'
English text; the art itself.

## Later

v2 acting (reply, hand the turn back, close) through a confirmation the app draws with the exact text, running the
Synedrium secret gate before anything is sent. Plugins, if a second real one appears: declarative first.
