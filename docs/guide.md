# Administratum user guide

Complete reference for what the hall displays, how each supported agent behaves, every feature in daily use, and every setting across all eight tabs. For installation and a quick overview, see the [project README](../README.md). For privacy and security boundaries, see [privacy.md](privacy.md).

**Contents:** [What the hall shows](#what-the-hall-shows) · [Space, lighting, depth and liveliness](#space-lighting-depth-and-liveliness) · [Views](#views) · [Characters and the card](#characters-and-the-card) · [Answering petitions](#answering-petitions) · [Orca bot items](#orca-bot-items) · [Supported agents](#supported-agents) · [Mailbox](#mailbox) · [Remote view](#remote-view) · [Chronicon and Tithe](#chronicon-and-tithe) · [Settings](#settings) · [Tray menu](#tray-menu) · [Night Vigil](#night-vigil) · [Keyboard and panning](#keyboard-and-panning)

---

## What the hall shows

Each running Claude Code, OpenCode or Antigravity session is a **scribe**. Each project (the last segment of the session's working directory) is a **department**, a coloured rug with its name on a plaque. A session's active subagents are its **adepts**.

| You see | It means |
|---|---|
| Scribe at its desk, screen and candle lit; its screen runs (where the world's desk has one): a line typed for an edit, a page scrolling for a read, a bar sweeping for a search, rings for the web and its arms type (the Imperium's robe) | Session is working (`busy`) |
| Scribe at the cogitator bank (back wall), or at the room's own computer in the Rooms plan | Session is running a shell command. It stays there 10 s after the last one so quick Bash calls do not send it back and forth |
| Scribe dozing at the desk (`z z`), candle out | Turn done, waiting for your next prompt (`idle`) |
| Scribe at its desk thinking now and then, stretching as it dozes off, puzzled for a moment | Gestures, in a world that draws them (the Imperium's do, a theme pack can: [theme-packs.md](theme-packs.md#gestures)). Think: working. Stretch: the turn just ended. Puzzled (wonder): a tool error, or a question waiting at the desk (questions turned off in Settings → Alerts) |
| Small brass cog turning on the desk corner | Idle, but a background shell it started is still running. The scribe stays at its desk |
| Scribe at the recaff dispenser, then asleep on a Refectorium bench (or dozing under `💤 12 min` in the Rooms plan) | Idle for more than 2 min with no background shell. If every bench is taken, it dozes at its desk |
| Scribe queued in the Sanctum holding a sealed scroll, red label above it | **Petition**: the session is waiting on you. The label says what it wants (`approve Bash`, `input needed`...) and for how long |
| Scribe queued behind the petitioners with a question scroll, parchment label `question` | **Question**: the turn ended on a question to you. It queues like a petition, behind the real ones, with a toast and a softer chime; the header counter turns parchment-coloured when only questions wait. Both can be turned off in Settings → Alerts |
| Scribe queued with a question scroll, parchment label with its bot's name and `2 bot items` | **Orca bot items**: its bot has items that need you (Orca's *needs you*). See [Orca bot items](#orca-bot-items) |
| Beacon on the Sanctum wall sweeping red, servo-skull hovering by the petitioner, header counter flashing | The petition has waited past the stale mark (5 min). You get a second toast and a different chime |
| Small grey figures at consoles in the department | **Adepts**: the session's active subagents, four consoles per desk slot. One leaves when the parent transcript reports it completed, or when its own transcript has been quiet for 10 min |
| Desk on a dais, a cable on the floor from it to other scribes' feet | **Suzerain**: a session that forked real child sessions (Claude Code desktop's `start_session`), or dispatched Orca workers (`orca orchestration worker-start`, read from Orca's orchestration database). Its children sit in its department, wherever their own folder is, and the cable runs to each; a pulse runs down it while the Suzerain works. Each world draws its own: a Mechanicus plinth and data cable, a neon plate and optic fibre, a command deck and umbilical, a rune circle and arcane thread, the Overseer's platform and a Vault-Tec pipe, a Persian rug and a hemp rope. Plain subagents stay adepts |
| Fenced corner room in the hall | **Break-out room**: holds sessions working in a temporary folder (`/tmp`, `%TEMP%`), separate from named project departments and custom room rules |
| Paper piled on the desk | The session's context. The desk is full at 50 % of the model's window. Past that, sheets fall around the desk and spread over the department floor. Red sheets from 90 % |
| Scribe carrying its pile to a brazier at the gate and burning it | **Compaction**: the session's context was compacted. If the scribe is away from its desk, the pile goes up in a puff instead |
| Ornate gilded mantle / plain Ordo robe / iron machine body | **Model rank**: each rank has its own colour and, in the Warhammer 40k worlds (and theme packs that draw rank frames), its own silhouette. **High** (*Magos*): Claude Opus or Fable, Gemini 4 Carbon or Orchestrator. **Standard** (*Tech-priest*): Claude Sonnet and others, Gemini 4 Neon. **Novice** (*Novice*): Claude Haiku, Gemini 4 Hydrogen. Adepts carry the same marks. In the 40k worlds, Fable wears violet where Opus wears crimson, and a session whose model is not known yet wears undyed cloth. In **3D HD** the face is a globe of black glass with a storm in it: amber Opus, violet Fable, red Sonnet, blue Haiku, teal Gemini, grey not known yet; the second rank adds a skull clasp, a seal and a chained book, the high one a gilded halo, pauldrons and chains |
| Wizard smoking a long churchwarden pipe, its ember glowing and pale smoke rising, now and then a ring (Arcane Tower only) | A Wizard or the Archmage (not an Apprentice) that is not working: `idle` or a petition waiting. Seen from behind, the pipe pokes out left of the head |
| Scribe walking in through the grand gate / gathering papers and walking out | Session started / session ended |
| Purity seal stamped on a parchment on the desk (up to 3 stay) | A `git commit` succeeded |
| Servo-skull picks up a seal and flies out of the gate | A `git push` |
| Small lamp beside a scribe's desk (in each theme's own art), unlit / amber / green / red | **CI after a push**, opt-in (*Show the CI result after a push*, off by default). Green has a bright check, red a dark X, unlit flat dark glass, amber a round blinking lens. Amber while the CI of the scribe's last push runs, green when every check passed, red as soon as one failed; stays until that scribe's next push or its end. Absent when there is nothing to show or when the push went to the department's default branch (the main beacon shows that one), so a scribe lamp marks a worktree or feature branch. Not drawn in the desktop strip or column (the card line carries it there). Hover or click for `<branch> · <sha7> · <state>`; a click opens the commit's checks page on GitHub. A push that printed no ref line (up-to-date or `-q`) gets no verdict |
| Larger beacon at the east end of each department's block (beside the room's computer in the Rooms plan; on the plaque cell in the strip and column), unlit / amber / green / red | **CI of the main branch** (the GitHub default branch of the folder's repository), same opt-in. Checked every 5 min, and at once (and again 2 min later) when a scribe of the department ends its turn or leaves; a new head is followed every 30 s until its verdict. Unlit during a rate-limit pause, after 3 failed calls, or on a `gh` access error. Absent when the folder is not a GitHub repository or has no default branch. Hover or click for `main · <sha7> · <state>` (the branch's real name); a click opens that commit's checks page. A verdict on a new head records a `ci-pass` or `ci-fail` event in the Chronicon once per commit |
| Line `CI · main · 5d6e7f8 · running 3/5` (or `passed`, `failed: <check>`, `no verdict after 30 min`) on a session's card | The CI result for the commit that session pushed; stays until that session's next push or its end. Clicking it opens the checks page on GitHub |
| Green lamp on the desk (20 s) / blinking red lamp | Test run passed / failed (`cargo test`, `npm test`, `npm run test`, `pnpm test`, `yarn test`, `pytest`, `vitest`, `jest`, `go test`) |
| Spark and smoke puff on the desk | A tool call returned an error |
| Scribe raises its scroll, gold glint, soft chime | A turn that took 5 min or more finished |
| Scribe stays at its desk under a `sealed · resets 14:00` tag | The session hit a subscription usage limit. One toast per wave: sessions sealed until the same hour share it. The tag clears at the reset hour or at the next prompt. The wording follows the theme (*throttled* in the cyberpunk den, *grounded* on the orbital station) |
| Dashed tag over a scribe / dotted `same file` tag | **Stuck session** (busy with no transcript write for 15 min, or 5 identical failing tool calls in a row) / **Same file** edited by two live sessions within 20 min |
| `✎5` by a working scribe's desk | Files the current turn has changed (Edit, Write, MultiEdit, NotebookEdit). The card lists them |
| Pillar box beside the Magos's throne and archive shelf behind him on his right | **Mailbox** (when turned on in Settings → Work → Mailbox): a red seal on the pillar box counts conversations on your turn; the shelf fills as files gather under `archive/` |
| World-specific Watchman patrolling the hall | **Night Vigil** is armed. Click the Watchman to open his card with the countdown or deadline and a *Cancel* button |
| Plaque in the first back-wall alcove, four names on it | **Hall of Honours**: the past 7 days' marks, each held by a department: most commits, longest single task, most petitions answered within a minute, and busiest day by working time (with its date). An empty mark shows `—`; a tie goes to the latest. Each world draws its own plaque and names it (*Honours of the Week*, *Leaderboard*, *Crew Honours*, *Roll of Laurels*, *Employee of the Week*, *Fellows of the Week*). Click it to open the Chronicon on its Week tab. Alcoves exist only in a wide hall; a narrow window and the strip show no plaque |

Adepts play a smaller version of these reactions at their console.

---

## Space, lighting, depth and liveliness

**Space.** A scribe keeps its desk. An empty desk is held 3 min for a newcomer from the same department, and an empty department block stays 5 min, so a short restart does not reshuffle the hall. When the hall is full, desks turn into compact lecterns (6 per row instead of 4). If that is still not enough, the hall grows downward by up to 6 bays. Only past that point does a `+N in the stacks` plaque appear; their petitions still toast and count in the header. The hall shrinks back once it has had room to spare for a minute.

**Lighting.** *Auto* follows the clock: day 08–18 h, dusk 06–08 h and 18–21 h, night otherwise. If you set a latitude and longitude in Settings → Appearance, *Auto* follows the real sun instead: civil dawn and dusk plus the half hour of low sun count as dusk. Its *Auto* entry shows the hour and the phase (`Auto · 22h night`), and its tooltip shows today's sunrise and sunset. *Full light* and *Candles* pin the day or night look; the tray's *Cycle lighting* steps through the three. At night the hall is dark, apart from pools of light around the candles, braziers, screens and coolant channels.

**Depth.** The flat hall is pixel art drawn to read as a volume: a soft shadow under everything that stands on the floor, the floor darkened along the wall feet, shadows cast by the nearest lamp at night (by the window light by day), light pools lying flat on the floor, a bright patch where each window beam meets the floor, walkers that bob, servo-skulls with a shadow below them, a back wall that trails a little behind a pan, and the far end of the hall slightly darker and greyer. Every effect is computed from the existing sprites.

**Liveliness.** Settings → Appearance → Liveliness selects *Off* (no typing arms, running screens, gestures or ambient motion), *Subtle* (less of it) or *Full* (the default). Pulses of light run along the floor channels (open space plan), the window beams breathe and drift by day, sparks rise over the braziers, and a cloud's light drifts over the window glass (not in orbit or the vault). The hall follows the load: the more sessions work (four is full), the faster the pulses and the Magos and the brighter the room; a stale petition dims it a little. A finished adept reports at its owner's desk before it leaves; a newly forked session gets its order by servo-skull from its Suzerain; the Magos leans toward a new petitioner. Ambient motion never raises the frame rate at rest.

---

## Views

Settings → Appearance → View switches the hall between these views, live:

- **Flat** (the default): the 3/4 pixel-art hall.
- **2.5D (39°)**: the same hall turned 39° and seen from above, the back wall receding 3:1 and the west wall 2:1. Walls, floors and props are real volumes: desks, shelves, crates and the cogitator are boxes; candles, drums and censers are cylinders; gauges and cog wheels are discs standing proud of their surface; screens sit recessed in a bezel. The inner walls are cut away to a low height so every room stays in view; doorways keep their posts and lintel. Scribes and adepts walk in four diagonal facings and sit at their desks; everything is depth-sorted by its floor footprint, with contact shadows, cast shadows at night and lights lifted off the floor (each desk-level glow at its own source's height: candle flame, slate, console screen, flying skull; its pool on the floor under it). At *Auto scale* the turned hall shrinks to fit the window, never below the flat view's Auto pixel size or below 2 CSS px per pixel on a big screen: a bigger hall keeps those pixels and pans.
- **3D**: the 39° hall built in voxels and drawn by WebGL2 under a free camera: drag to turn, Shift+drag or the right button to pan, the wheel to zoom, a double click for the first view. Every volume of the 39° view keeps its shape; scribes are carved from their four 39° views and turn to face where they go. The four walls cut away on the camera's side, so the hall is never seen through a wall. A sun lights it by day; by night the moon and every flame. Each room's floor, name and rugs, and each department's plaque, lie painted on the floor; labels, tags, cards and panels float over the scene as in the other views.
- **3D HD**: the same hall, camera and clicks in fine models instead of voxels. Every built-in world has it, each with its own matter, light, machines, people and skyline: gothic halls by candlelight, a neon den, a space station, a wizard's tower, a vault, Darwin's laboratory. A theme pack can bring its own; one that does not is drawn in 3D. Needs a graphics card for comfort: Settings > Appearance has its quality and its frame rate.
- **3D Anime**: the 3D HD hall drawn as in a Japanese animated film: flat colours, one clean shadow, a thin ink line, flames redrawn eight times a second. Same models, same worlds (theme packs with HD art included), same quality and frame rate settings; it asks a little more of the graphics card.
- **Desktop strip**: a thin, transparent, click-through bar pinned to the Windows taskbar, above the macOS Dock on every Space, or as a Wayland `wlr-layer-shell` surface on Linux compositors that support it (Hyprland, Sway, KDE Plasma). Left to right: a handle with its own small menu (Hall view, Night Vigil, Settings, Chronicon, Hide), each department's lecterns and its adepts' consoles on a coloured mat with a name plaque, the cogitator, the recaff and bench where idle scribes nap, the petition line and the Magos at the right end. It is click-through everywhere except over a character, a label, a plaque, a lit CI lamp, the handle and its open menu, or another open panel; a panel (card, Settings, Chronicon) opens by growing the window upward above the strip. On Windows a mouse hook decides click-through on each mouse event so a click lands at once; on Linux the hit rects set the layer surface's input region; on macOS the cursor must rest about 50 ms first. The strip re-places itself when the taskbar, its monitor or its DPI changes. Strip size (S / M / L), an optional backdrop, and on Linux *Keep windows off the strip* are in Settings → Appearance.
- **Desktop column**: the strip stood on end, a narrow transparent click-through column the full height of the work area on the left or right screen edge (Settings → Appearance → *Column side*; right by default). Floors top to bottom: the Sanctum (the Magos and the petition line), one floor per department (its lecterns, its adepts' consoles behind them, its plaque on the floor slab), the cogitator, and the refectory at the bottom, where scribes enter from the screen edge. One lift on the inner side carries the scribes between floors: they queue at its landing (a lamp lights while someone waits), it takes up to three at once and stops on its way for anyone going the same way. Adepts never ride; they appear at their console's floor. A short screen drops the size L → M → S until four department floors fit; departments past the last floor (and scribes past six lecterns on one) are hidden and counted on the cogitator's floor. Panels open beside the column. Each world draws its own shaft, car and floor slab.

The flat and 39° views draw from one art source, and every world has its own 39° art, a tall window on the back wall, and full-height hangings. The remote view keeps its own View.

**Header.** From left to right: petition counter (petitions, questions and [bot items](#orca-bot-items); hover it for the items no scribe shows), the [Mailbox](#mailbox) counter (only while it is on), Tithe plaque (`⛁ tokens · working time` today, with the usage-window bar under it), Night Vigil button, Chronicon, Settings, a moon while quiet hours are on, mute chime, then the window buttons: **–** hides to the tray (the window has no taskbar button), **□** maximizes and restores, **✕** quits. Drag the header to move the window.

---

## Characters and the card

- **Hover** a character to see its name.
- **Click** a scribe, adept or the Night Vigil Watchman to open its card, a small parchment at the bottom of the hall (above the desktop strip, beside the desktop column). If the session runs in an Orca terminal, that terminal is also brought to the front; if it runs in an Orca chat, the chat is (see **Open in Orca** below). Click again, press **Escape**, or click elsewhere to close the card. With *Show the card when I click a character* off (Settings → Hall), a click only brings the terminal or chat to the front; the card still opens for a petition it can answer, for a session outside Orca, for the Watchman, and always in the remote view.
- **Scribe card:** name and department (plus conversation title when present), state and time in state, context (`Context · 184k / 200k (92%)`), model and rank, the last task line (or pending request / usage limit), watch lines (`same file`, `port in use`, `cache warm · 3 min left` / `cache cold`), the turn (`Turn · 4 min · 23 tools · 5 files`, then the edited files), CI verdict line (when CI after a push is on), and the project path.
- **Adept card:** subagent type, owner, model, rank, context and task.
- **Suzerain and child cards:** a Suzerain's card lists its forked children (`Suzerain of: …`), each with its state and tokens spent today; a child's card names its parent (`Summoned by …`); both end with the lineage's total (`Lineage today: 6.1M tokens`, covering the parent and all descendants). Click any name in the lineage to open that session's card.
- **Watchman card:** shows `Shutdown in N s`, `Deadline HH:MM` or `Armed`, with a **Cancel** button (when local or when remote actions are allowed).
- **Open in Orca** switches Orca to the session's terminal. Shown only for Claude Code and Antigravity CLI (`agy`) sessions started inside Orca (detected from the `ORCA_TERMINAL_HANDLE` environment variable of the process), and hidden on a card whose click already switched to the terminal (it returns if an answer fails or if the terminal could not be opened).
  A Claude Code session in an **Orca chat** (`ORCA_AGENT_SESSION_ID`) opens too. A bot's chat opens in the bot's tabs (seen with Orca 1.4.320). For a project's chat, Orca has no command to show the chat itself yet: its workspace comes to the front, on whichever tab was active there. A chat in a folder workspace that is not a bot's cannot be opened from outside Orca: the card shows Orca's error. A chat's permission prompts are answered in the chat, never from the widget.
- **Open on claude.ai** opens the session's `https://claude.ai/code/...` page in your default browser when the session record carries a claude.ai session id (Remote Control on). While the Claude desktop app runs on this PC, the button reads **Open in Claude** and opens the session in the app (`claude://code/<id>`). The remote view always opens the web page on its own device.
- **Bot items:** the card of a chat whose Orca bot has items that need you lists them one by one, each with its number, title and question. Clicking the character opens the chat, where you answer them.
- Clicking a petitioner also copies `name path` to the clipboard.
- **Click a department's plaque** to open its folder (the most recently active session's working directory) in Explorer (Finder on macOS), VS Code or a custom command (Settings → Work). A branch other than `main` / `master` shows under the department's name, read directly from `.git/HEAD` (worktrees included).

---

## Answering petitions

![A scribe's card with Approve, Always and Deny](img/card.png)

When a petition is a **permission prompt** (`approve ...`) in a **Claude Code** session running in an **Orca** terminal, or any **OpenCode 2.x** session, the widget can answer it:

- Use **✓ / ✗** on the queue label in the hall.
- Use **Approve / Always / Deny** on the card (*Approve / Deny / Always* order so *Always* never sits next to *Approve*). *Always* picks the prompt's first "Yes, ..." option (don't ask again / allow all edits); if the prompt has no such option, it returns an error.
- Use **Approve** and **Deny** on the desktop toast notification. *Always* stays on the card so it cannot be clicked on a toast without reading the prompt. On macOS the two toast actions sit in the notification's *Options* menu, *Deny* first so clicking *Options* itself denies rather than approves. On Linux the buttons are D-Bus notification actions (shown by GNOME Shell, KDE Plasma, Omarchy 4.5+, dunst, mako and swaync).
- Use **Approve** and **Deny** on the phone or LAN remote view when **Allow remote actions** is enabled in Settings → Remote view.

**How Orca terminal verification works (Claude Code):**

1. The backend runs `orca terminal read --terminal <handle> --screen --json` to read the terminal as currently rendered.
2. It verifies that the screen ends with a Claude Code permission dialog: the last `Do you want ...` line, followed by options numbered from 1, starting with a plain `Yes` and including a `No`, with nothing under them but a short footer. A dialog that has scrolled up under later output, or an input box below the options, is rejected.
3. Only then does it run `orca terminal send --terminal <handle> --text <digit>`, typing the **single option digit** for your choice.

Nothing read from the screen is stored or sent anywhere. If the check fails, or if the petition was already answered in the terminal, nothing is typed and the card says *No permission prompt visible — open the terminal*. Free-text petitions (`input needed`, open dialogs) cannot be answered from the widget; use **Open in Orca** for those.

**Risky commands (Watchful pack, always on):** if a petition's pending command matches a risky pattern (`rm -r`, `git push --force` or `+ref`, `git reset --hard`, `DROP TABLE`, `terraform destroy`, `curl … | sh`, `irm … | iex`, `bash <(curl …)`, `iex (irm …)`, `iex` on a .NET `DownloadString(…)`, `sudo` and others, checked across every line of the command; an OpenCode request lists its commands without the `|` between them, so there a download with a shell after it counts too, `curl -o f x && bash f` included), its label and card turn red with the reason. *Always* is hidden, *Approve* on the PC requires a second click 0.4 to 5 s after the first (a double-click never sends), and the toast, phone page and remote view offer *Deny* only.

---

## Orca bot items

An Orca bot can leave you an item with a question on it: Orca shows it as *needs you*. Administratum counts these items (an item with three questions is one) and shows them where questions already wait:

- The item belongs to the chat it was born in. If that chat is not running, it goes to another running chat of the same bot.
- That scribe queues in the Sanctum behind the petitioners, once, whatever the number of its items. Its label there has the bot's name instead of the chat's title (the network view keeps the title). While it works it stays at its desk, and joins the queue when its turn ends. It leaves when no item needs you.
- Items of a bot with no running chat have no scribe. The header counter includes them, and its tooltip names them; the tray icon counts them too.
- A snoozed item comes back at its hour, as in Orca.

Items are read only: answer them in Orca. They bring no toast and no chime, never turn stale, and do not hold back the Night Vigil. Administratum asks Orca's CLI every 30 s at most (every minute while Orca is closed or has no bot), so an answered item can stay up to about half a minute, or about two minutes when Orca answers slowly. The items of a bot whose list fails twice in a row leave the hall, and **Settings > Status** says so.

---

## Supported agents

Administratum watches three agent families side by side with zero configuration and without installing hooks or modifying agent files:

| Capability | Claude Code | OpenCode 2.x | Antigravity CLI (`agy`) | Antigravity Desktop IDE |
|---|---|---|---|---|
| Live scribe, status, task, model, context | Yes | Yes | Yes | Yes (Windows & Linux) |
| Subagents shown as adepts | Yes | Yes | Not yet | Not yet |
| Child sessions (Suzerain lineage) | Yes (desktop forks, Orca workers) | — | — | — |
| Permission petitions & desktop toasts | Yes | Yes | Yes | Yes |
| Answer petitions from widget / toast / remote | Yes (in Orca) | Yes (via local service, Orca or not) | Yes (in Orca) | No (answer in the app's window) |
| **Open in Orca** button & click-to-focus | Yes (in Orca) | No | Yes (in Orca) | No |
| **Open on claude.ai** / **Open in Claude** | Yes (when Remote Control is on) | — | — | — |
| Chronicon events & Tithe tokens | Yes | Yes | Yes | Yes |
| Counted in 5-hour Anthropic usage window | Yes | Anthropic models only | Never (Google-billed) | Never (Google-billed) |
| Stuck detection: tool-error loops | Yes | Yes | Yes | Yes |
| Stuck detection: silent while busy | Yes | No (no transcript file) | Yes | Yes |

### OpenCode sessions

Sessions of OpenCode 2.x (the `opencode` TUI) are read from OpenCode's SQLite database (`~/.local/share/opencode/opencode.db`, opened read-only only while its `-wal` exists) and its local loopback service (`~/.local/state/opencode/service.json`).

- A session is shown while it runs or waits on a permission. Once idle, it stays while an `opencode` TUI runs in its folder, for at most 15 minutes; quit the TUI and the scribe leaves within a few seconds. OpenCode does not record which session a TUI has open, so two TUIs in one folder keep its idle sessions until both close.
- Active subagents appear as adepts; a subagent's permission prompt shows on its parent.
- Permission prompts are answered with **✓ / ✗**, the card or the toast through OpenCode's loopback service, whether or not OpenCode runs in Orca. **Deny also refuses the session's other pending requests**, and *Always* approves the matching ones (OpenCode's rule).
- Not seen: OpenCode before 2.0, TUIs started with `--standalone` (they register no service), and sessions while OpenCode is closed.

### Antigravity sessions

Conversations of the Antigravity CLI (`agy`) and the Antigravity desktop app are read from `~/.gemini/antigravity-cli` and `~/.gemini/antigravity`.

- A conversation is shown for as long as `agy` or the desktop app holds its `presence/<uuid>.lock` file open, idle included, and leaves when it closes. A one-shot `agy -p` shows while it runs. On Linux (`/proc/locks`) and Windows (Restart Manager), each lock is paired with the exact process holding it (`agy` or `language_server`), so two `agy` sessions in one folder appear as two scribes. On macOS (not tested yet), the conversation is matched by folder via `cache/last_conversations.json`, and desktop app conversations are not seen.
- A desktop app conversation sits in the department of the folder recorded in `conversation_summaries.db` (`workspace_uris`, read immutable when closed so no file is created).
- Status comes from `brain/<id>/.system_generated/logs/transcript.jsonl` and the newest step status in `conversations/<id>.db`: status `9` raises a permission petition with the command or file path; status `2` on a command sends the scribe to the shell (cogitator). An interrupted turn (Esc) settles to idle after 5 ticks.
- A prompt appears only when Antigravity's mode asks: its *auto* mode and *turbo* preset run commands without one, and on Windows the CLI's default mode asked only when its sandbox blocked a command.
- An `agy` started in an Orca terminal gets **Open in Orca** and click-to-focus, and its permission prompt is **answered from the widget** like a Claude one (card, toast, remote view, phone, with the same risk rules). Administratum reads the prompt on that terminal's screen with Antigravity's own parser and types one digit, chosen by the option's text, never by its place. *Always* is "always allow in this conversation"; the option that writes an allow rule to Antigravity's `settings.json` is never sent, and a prompt that does not read as expected is not answered.
- A desktop app conversation's prompt is drawn in the app's own window: answer it there (no ✓ / ✗ in the widget).
- Commands typed directly by the user with `!` are not in Antigravity's transcript.
- An Antigravity scribe looks like the world's Claude scribe of the same rank, with its robe in another colour and a small twin-star on its back (seated) and front. The colour comes from the world's own robe, so it differs in every world: blue over a red or green robe, rose or violet where the robe is already blue. Vault 111 shows the star only from the front, because its back carries the 111.
- Model rank follows Google's Gemini 4 capability tiers: **Carbon** (and **Orchestrator** without Neon) = high (*Magos*), **Neon** (and other models) = standard (*Tech-priest*), **Hydrogen** = novice (*Novice*). A Claude model run through Antigravity keeps its Claude rank and context window.

---

## Mailbox

Off by default, PC only. A GitHub repository can serve as a two-party mailbox where each issue is a conversation and a `to:<name>` label says whose turn it is. Turn it on in Settings → Work → Mailbox with the repository (`owner/repo`) and your label (`to:<name>`). Administratum reads it through your own [`gh`](https://cli.github.com) CLI (`gh` must be installed and logged in with access to that repository). It is strictly read-only: it never comments, labels, closes or writes anything on GitHub.

- **Whose turn.** An open issue with your label alone is *your turn*; with exactly one other `to:` label, *their turn* (the other side's name is the label part after `to:`, capitalised); with both labels or none, *your turn* marked `label?` so a human can fix it. An issue closed in the last 30 days is *settled*; older closed issues are not shown.
- **In the hall and header.** In the flat and 2.5D views (not the strip or column), a pillar box stands beside the Magos's throne and an archive shelf stands against the back wall behind him on his right. A red seal on the pillar box counts conversations on your turn (hidden at zero); the shelf fills as files gather under `archive/` (empty, 1–4, 5–14, 15+). The header shows `✉ 1 to you · 4 to Christian` (reworded per world). With the feature off, the hall layout is unchanged.
- **The panel.** Click the header counter or the pillar box to open the board: three columns (*Your turn*, *Their turn*, *Settled*), each card showing its subject, `#n`, who spoke last and how long ago (shows a reading state while the first poll runs). Clicking a card opens the thread as a conversation: the opening post and comments appear oldest first as message cards with author initial, name, local day and clock (ISO timestamp in the tooltip), your own messages aligned right, the opener's aligned left, a distinct tint per author, and *Open on GitHub*. Click the archive shelf to browse `archive/<year>/` files, newest year first, with a title filter.
- **Untrusted text.** Issue bodies, comments and archive files render through a small Markdown subset (`ui/md.js`) with every character HTML-escaped first. A link is clickable only when it points to `https://github.com/<your repository>/…` (checked again by the backend before opening); any other link renders as plain text.
- **Polling and toasts.** Polled at most every 2 minutes so the CI watcher keeps its share of GitHub's rate limit. When a conversation turns to you between two reads, one toast fires (`<subject> — your turn`, or `<n> conversations — your turn`), respecting quiet hours and never on the first read after startup.
- **PC only.** The remote view and phone page never receive or query mailbox data.

---

## Remote view

Watch the hall from a tablet or phone on the same local network in its browser:

1. Open **Settings → Remote view → Serve on the local network** (off by default; port 7770). While off, the server still listens on `127.0.0.1` (this PC only) with the same pairing token so `tools/adm.mjs` works locally.
2. **Windows:** click **Allow this port** to add the Windows Firewall rule for the Private network profile (requests administrator permission). **macOS:** if the macOS application firewall is on, allow incoming connections when prompted.
3. Scan the QR code with the device's camera. It opens `http://<this PC>:7770/?t=<token>`, exchanges the token for an `HttpOnly; SameSite=Strict` session cookie, and redirects to `/`.

**Phone page (`<= 640 px` wide):** opens a light mobile interface showing waiting petitions, the Night Vigil, every session with its state and tokens today (forked children grouped under their Suzerain), and today's Chronicon totals in the theme's colours. Its **Full hall** link (`/?hall`) opens the full canvas hall.

**Full remote page:** shows the same live hall, cards and Chronicon as the PC. It keeps its own lighting, scale, theme, view and chime in the device's browser; the PC's settings are shown read-only.

**Allow remote actions** (off by default): lets a paired device on your local network arm or cancel the Night Vigil and approve or deny permission prompts (with the same screen verification as on the PC; risky petitions allow *Deny* only, and *Always* stays on the PC). The prompt text (`peek_petition`) is served only while remote actions are on. *Open in Orca*, opening local folders, theme pack changes and the Mailbox never run from a remote device. **Regenerate token** unpairs every device at once. The HTTP API is documented in [remote-api.md](remote-api.md).

---

## Chronicon and Tithe

![The Chronicon: today's tithe, per-department and per-model bars, hourly charts and the event log](img/chronicon.png)

Click the scroll icon or the Tithe plaque in the header to unroll the Chronicon (or click the Hall of Honours plaque in the back wall to open directly on the **Week** tab). It has one tab per day (today and the 6 previous days) plus a **Week** tab summing all 7 days:

- **Tithe:** tokens (new input/output/cache-write vs. cache-read), working time (time sessions spent busy or in a shell), event count, tokens and time per department and per model, top 10 sessions by new tokens, and 24-hour charts of tokens and working minutes (a tokens-by-day chart on the Week tab). Today's tab includes the usage-window line, e.g. `Window: 2.1M since 13:40 · ceilings 3.4M, 4M`.
- **Day report** (folded): sessions seen and finished, turns, working time, tokens, and per department its turns, tokens and edited files, plus counts of commits, pushes, failed tests, usage limits, stuck sessions and token alerts. *Copy as markdown* copies it to the clipboard; Settings → Work → Night Vigil can also write it to disk each night.
- **Chronicle:** the event log, newest first, filterable by department. Covers commits, pushes, CI passes and failures (`ci-pass` / `ci-fail`), test passes and failures, tool errors, port-in-use notices, same-file conflicts, long tasks finished, arrivals, departures, petitions opened and answered, compactions, usage limits, stuck episodes and token alerts.

Tokens are counted once per assistant message. Subagent tokens count toward the parent's project. A forked session's inherited parent history is skipped so tokens are never double-counted. On first sight of a transcript, only today's entries are read.

**Usage window (5-hour estimate, this PC only).** The thin bar under the header's Tithe plaque shows new Anthropic tokens (input, output and cache writes; cache reads excluded) spent on this PC in the current 5-hour usage window. A window opens at the hour of the first token after the previous window closed (a token at 10:20 opens the 10:00–15:00 window) and lasts 5 hours; a usage limit naming its reset hour pins the window to the 5 hours before that reset. Each tick on the bar is a ceiling (this PC's token count at a usage-limit hit recorded in the last 7 days), with the lowest ceiling marked. OpenCode tokens count only for Anthropic models; Antigravity tokens never count because Antigravity bills through Google.

---

## Settings

![The settings panel](img/settings.png)

Open Settings with the gear icon in the header. Changes apply immediately. The panel has eight tabs: **Appearance**, **Hall**, **Alerts**, **Work**, **Themes** *(PC only)*, **System**, **Remote view** *(PC only)*, and **Status** *(PC only)*. `Tab` and `Shift+Tab` stay inside the open panel, arrow keys move between tabs, and `Escape` closes it.

### Appearance

| Setting | Default | Effect |
|---|---|---|
| World | Warhammer 40k | Warhammer 40k, Cyberpunk, Space, Fantasy, Fallout, Darwin (plus any worlds added by theme packs). Each world outside 40k has its own art |
| Look | Ordo Administratum | A style within the selected world (colours and wording). **Warhammer 40k:** Ordo Administratum, Machinum, Xenos, Malleus, Hereticus. **Cyberpunk:** Neon Grid, Corpo Tower, Rain City, Green Code, Sunset Drive. **Space:** Orbital Station. **Fantasy:** Arcane Tower. **Fallout:** Vault 111. **Darwin:** Darwin |
| Lighting | Auto | Auto / Full light / Candles (see [Space, lighting, depth and liveliness](#space-lighting-depth-and-liveliness)) |
| Sprite gallery *(PC only)* | | A button that opens every sprite of every world side by side in a window of its own: animated, zoomable, with a filter, a pixel grid and the backgrounds. Themes added by theme packs show as extra columns after the shipped ones. A second click brings the window forward |
| Latitude / Longitude *(PC only)* | empty | Coordinates where *Auto* lighting computes civil dawn, sunrise, sunset and dusk (south and west are negative). *Clear* resets both. Empty = fixed clock hours |
| Right now | shown | At the top of View and size while Settings is open: the frames the hall drew over the last second, *idle* when nothing moves. On Linux with an AMD card, also how busy the graphics card is: the whole machine's load, other apps included, averaged over five seconds. To see what a choice below costs, give it some ten seconds |
| View | Flat | Flat / 2.5D (39°) / 3D / 3D HD *(PC only)* / 3D Anime *(PC only)* / Desktop strip *(PC only)* / Desktop column *(PC only)* (on Linux, strip and column require a Wayland compositor with `wlr-layer-shell`) |
| Column side *(column only)* | Right | Left / Right screen edge for the desktop column |
| Strip size *(strip & column)* | M | S / M / L pixel scale for the desktop strip and column (the column drops a size on a short screen) |
| Strip backdrop *(strip & column)* | off | Translucent dark band behind the strip or column for readability over bright wallpapers |
| Keep windows off the strip *(strip & column, Linux only)* | off | Reserves the strip or column's screen edge as an exclusive zone so tiled windows stop short of it |
| Backdrop *(flat and 2.5D)* | Vista | What shows around the hall. **Vista:** the theme's world outside the hall, in the margins, through the windows' glass and, in 2.5D, in the corners (a theme without a vista shows the plates). **Plates:** the riveted plates, as before. **Off (show the desktop)** *(2.5D only)*: no backdrop, the transparent window shows the desktop around the hall. The 3D view keeps its own background |
| Liveliness | Full | Off / Subtle / Full: working scribe animations, desk screens, gestures, floor-channel pulses, window beams, brazier sparks, cloud shadows and hall mood |
| Auto scale | on | Fits pixel scale automatically to the window |
| Scale | 2 (1–3) | Manual pixel scale slider (and `−` / `+` quarter-step buttons); adjusting it turns *Auto scale* off, and a hall larger than the window pans |

### Hall

| Setting | Default | Effect |
|---|---|---|
| Layout *(Hall plan)* | Open space | **Open space:** one shared scriptorium with the cogitator bank and Refectorium, the Sanctum to the east, and custom rooms in a west wing. **Rooms:** only rooms arranged around a central Sanctum column, each room with its own computer on the Sanctum side; scribes nap at their desks (`💤 12 min`) and only leave their room to petition or exit |
| Low walls (3D) | off | In the Rooms plan and the 3D view, walls each room a third of the wall high, a doorway in the middle of each side. Off: the rooms are open floors, as in the other views |
| HD quality *(3D HD, 3D Anime)* | Medium | Low: one pixel a point, no glow, the simplest models. Medium: smooth edges, glow. High: full sharpness, fine models from further away, people cast real shadows |
| HD edge smoothing *(3D HD, 3D Anime)* | Full | Full: the finest edges. Light: edges smoothed on the finished picture, slightly softer, for far less work on the graphics card. At Low quality in 3D HD, Full leaves the edges rough: only Light smooths them. 3D Anime is always smoothed |
| HD frame rate *(3D HD, 3D Anime)* | 30 fps | 30 or 60 while something moves, turning the camera included. At rest, the idle rate applies |
| Find the best settings *(3D HD, 3D Anime, PC only)* | – | Tries the HD looks on this machine, from the finest to the lightest, and proposes the first one that keeps the graphics card under 70 % at the full frame rate. Under a minute, the hall changing look meanwhile; first it weighs the other apps, with the hall at rest. Nothing is saved until **Apply**; closing Settings ends the search, your settings as they were. Shown only where the machine tells its graphics card's load (AMD on Linux) |
| Soft tint floors | on | In the Rooms plan, draws each room's floor as a soft tint of its colour with its name painted small along its top. Off: draws standard floor tiles |
| Rooms *(up to 8 rules)* | none | Groups repositories matching a folder pattern into a named, coloured room. Patterns accept case-insensitive globs (`**/git/Terra/**`, where `*` stays within one segment and `?` matches one character) or regular expressions prefixed with `re:` matched against `/`-separated paths (`re:git/(terra\|geneseed)$`). First matching rule wins; invalid patterns turn red and are not saved; temporary folders stay in the break-out room. Use `↑` / `↓` to reorder and `✕` to delete |
| Idle to the Refectorium after *(PC only)* | 2 min (1–120) | How long an idle scribe stays at its desk before going to nap |
| Stay at the cogitator for *(PC only)* | 10 s (0–120) | How long a scribe stays at the cogitator (or room computer) after its last shell command |
| Show the card when I click a character *(PC only)* | on | Off: clicking a character only brings its Orca terminal or chat to the front; the card still opens for an answerable petition, a session outside Orca, the Watchman, and always in the remote view |

### Alerts

| Setting | Default | Effect |
|---|---|---|
| Petition chime | on | Plays a chime on a new petition, a stale petition, a question and a finished long task (5+ min). Synced with the header bell and tray menu |
| A question at the end of a turn counts as a petition *(PC only)* | on | Queues the scribe in the Sanctum with a parchment question scroll |
| Toast for questions *(PC only)* | on | Sends a desktop notification for each new question |
| Petition turns stale after *(PC only)* | 5 min (1–120) | Threshold for stale escalation (red sweeping beacon, servo-skull, flashing counter, second toast and chime) |
| Quiet hours *(PC only)* | off, 22:00–08:00 | Suppresses toasts and chimes for new petitions, questions, long tasks, usage limits, stuck sessions and Mailbox turns inside the time window. Stale petitions still toast and chime. A moon icon shows in the header while active |
| Flag stuck sessions *(PC only)* | on | Flags a busy session (not one at the shell) with a dashed tag and card line when it writes nothing to its transcript for *Busy with no writing for* (`15 min`, 5–120) or repeats *Identical tool calls in a row* (`5`, 3–20) with the same error (volatile timestamps, hex, numbers and temp paths ignored). Polling (`BashOutput`, `sleep`, `watch`) never counts as a loop. OpenCode sessions are checked for loops only; Claude Code and Antigravity for both |
| Toast when a session gets stuck *(PC only)* | on | Fires one toast and a Chronicon event per stuck episode (quiet hours respected) |
| Token alert *(One session past, PC only)* | off (empty) | Fires one toast and a Chronicon event the first time a session passes the chosen number of new tokens (input, output and cache writes; cache reads excluded) in a day |
| *(always on)* Watchful pack | — | Read-only safety guards: **Risky commands** (red warning, *Always* hidden, two-click *Approve* on PC, *Deny* only on toast/remote/phone), **Same file** (dotted tag, card line, toast and Chronicon event when two live sessions edit the same file within 20 min), **Port in use** (card line and Chronicon event when a shell reports a port conflict), **Secrets masked** (API keys, tokens, private keys, JWTs, Bearer tokens and `password=` values replaced with `•••` across the hall, remote view, Chronicon and logs), and **Cache clock** (an idle scribe's desk light burns down over its 5 min or 1 h prompt-cache lifetime; the card shows `cache warm · N min left` or `cache cold`) |
| Send a test notification *(PC only)* | button | Sends one test desktop notification (ignoring quiet hours) and reports whether it succeeded or why it failed |

### Work

| Setting | Default | Effect |
|---|---|---|
| Show the CI result after a push *(PC only)* | off | Queries GitHub through your own `gh` CLI for the CI status of commits pushed by live sessions (shown as the scribe's desk lamp and card line) and follows each department's default branch every 5 min and on turn end (shown as the department's main beacon). Turning it on runs `gh auth status` once and displays `gh ready`, `gh not found` or `gh not logged in: run gh auth login` under the switch (and in Settings → Status). Off: no `gh` process and no network call |
| Watch a conversation repo *(Mailbox, PC only)* | off | Enables the GitHub issue [Mailbox](#mailbox) in the hall, header and panel, read through your own `gh` CLI |
| Repo *(Mailbox)* | empty | Repository to watch (`owner/repo`) |
| My label *(Mailbox)* | empty | Your turn label (`to:<name>`, letters, digits, `_` and `-`, e.g. `to:guillaume`). Any other `to:` label counts as the other side's turn |
| Toast when it is my turn *(Mailbox)* | on | Fires one toast when a conversation turns to you between polls (quiet hours respected) |
| Deadline *(Night Vigil, PC only)* | empty | Clock time (`HH:MM`) at which an armed Night Vigil starts its 120 s shutdown countdown even if a session is still busy. Empty = wait until all sessions are idle or blocked |
| Also write the day report to a folder *(PC only)* | off | Writes `YYYY-MM-DD-administratum-day.md` into *Folder* (must be an existing absolute directory path) when the Night Vigil is armed and when it fires. Armed before 04:00, the report covers the previous day |
| Context window: Haiku / Other models / Gemini (Antigravity) *(PC only)* | 200 k / 1000 k / 512 k | Token window sizes (8 k–10 000 k) used to compute desk paper piles and card percentages for each model family |
| Open departments with *(PC only)* | Explorer (Finder on macOS) | Explorer (or Finder) / VS Code / Custom command when clicking a department plaque. A custom command receives `{path}` (or the folder appended) as a single argument, never through a shell |

### Themes *(PC only)*

| Setting | Default | Effect |
|---|---|---|
| Added themes | none | Lists installed theme packs (from GitHub or local folders under `themes/`) with their theme count, load warnings, *Update* and *Remove* buttons, plus *Update all* and *Restart to apply* |
| Check added themes for updates at startup | on | Compares GitHub-installed theme packs against GitHub shortly after startup (at most once every 6 hours per pack) and shows an *Update* / *Later* toast if one changed |
| Add from GitHub | empty | Type `owner/repo` (or paste a GitHub URL) and click **Install** to download and verify a theme pack. See [theme-packs.md](theme-packs.md) |

### System

| Setting | Default | Effect |
|---|---|---|
| Always on top *(PC only)* | on | Keeps the window above normal windows (hidden under Wayland, where the compositor controls stacking) |
| Show in taskbar and Alt+Tab *(PC only)* | off | Gives the window a taskbar button and lists it in Alt+Tab and Win+Tab; off, it lives in the tray alone (hidden on macOS, which has no Dock icon for it) |
| Start at login *(PC only)* | off | Launches Administratum at user sign-in (synced with the tray menu) |
| Add desktop icon *(Windows only)* | button | Creates an Administratum shortcut on the Windows desktop |
| Pause when hidden or covered *(PC only)* | on | Stops canvas redraws while the window is minimised, hidden to the tray or completely covered by other windows (checked every 2 s on Windows); toasts still fire |
| Idle frame rate *(PC only)* | 12 fps | 6 / 8 / 12 / 30 fps redraw rate while nothing walks or animates (active motion runs at 30 fps) |
| Show frame rate *(PC only)* | off | The frames the hall drew over the last second, in its bottom right corner, in every hall view. *idle*: nothing moves, the idle rate applies. On Linux with an AMD card, also how busy the graphics card is: the whole machine's load, other apps included, averaged over five seconds |
| Check for updates at startup *(PC only)* | on | Checks `latest.json` on GitHub Releases at startup. **Check now** checks on demand; **Install and restart** downloads (with progress) and applies an available update |

### Remote view & Status *(PC only)*

- **Remote view:** controls *Serve on the local network*, *Allow remote actions*, *Port* (default `7770`), Windows Firewall *Allow this port* / *Remove rule*, pairing URLs, QR code, and *Regenerate token* (see [Remote view](#remote-view)).
- **Status:** live health table for each watched subsystem (notifications, remote view, `gh`, theme packs, strip, Night Vigil, *orca items*, the [bot items](#orca-bot-items) last read, the [Orca plugin](orca-plugin.md): connected or not; **Settings > System > Orca plugin** installs or updates it, showing Orca's approval request before anything is installed), showing an `OK` / `Warning` / `Error` badge, the last masked message and its age, refreshed every 4 s while open.
- **Reset to defaults** (bottom of the tab list): restores all settings except *Start at login* and custom rooms. Requires two clicks within 4 seconds.

---

## Tray menu

The tray icon's tooltip reads `Administratum` when no session waits on you, and `Administratum · N waiting` when `N` petitions, questions or [bot items](#orca-bot-items) wait. A chat's closing question is not counted beside its items.

| Item | Action |
|---|---|
| Show / hide | Brings a hidden, minimised or covered window to the front, or hides a visible window to the tray |
| Chime | Checkbox synced with the header bell and Settings → Alerts |
| Cycle lighting | Steps through Auto → Full light → Candles |
| Desktop strip | Checkbox (Windows, macOS, and Linux Wayland compositors with `wlr-layer-shell`): switches between the hall view held before and the strip kind last used (Desktop strip or Desktop column) |
| Start at login | Checkbox synced with Settings → System |
| Night Vigil | Checkbox synced with the header Night Vigil button; arms or cancels the vigil |
| Quit | Exits Administratum |

---

## Night Vigil

Night Vigil shuts the computer down once every session is idle, waiting on a human (a permission prompt or a question) or stopped on a usage limit, with no transcript written for 5 minutes straight, so the machine does not stay on all night.

- **Arm or cancel** from the header button, the strip handle menu, the tray menu, the Watchman's card, or a paired device in the [Remote view](#remote-view) (when remote actions are enabled).
- **Optional deadline** (Settings → Work → Night Vigil): forces the 120 s shutdown countdown at a set clock time (`HH:MM`) even if a session is still busy.
- **Countdown:** while armed, the world's Watchman patrols the hall. Once no session can progress (or the deadline arrives), he rings his signal, a toast with a *Cancel* button fires, and a 120 s countdown begins (with a chime at 30 s).
- **Safe resume:** no session is forcibly closed before shutdown; the next day, resume sessions from their saved transcripts (e.g. `claude --resume`). Arming does not persist across an app restart.
- **macOS Automation permission:** macOS shuts down through System Events; let one vigil reach zero while you are present so you can approve the macOS Automation prompt (*System Settings → Privacy & Security → Automation*).

---

## Keyboard and panning

When the hall is larger than the window, the view pans:

- **Drag** the scene (click, hold and move; release while moving to coast).
- **Arrow keys** pan in steps; inside tab lists (Chronicon days, Settings categories), arrow keys and `Home` / `End` move between tabs.
- **Double-click** the scene to recentre it.
- **Edge arrows** count characters off-screen beyond that edge and blink red when one of them is petitioning; click an edge arrow to glide to that petitioner (or the nearest character).
- **Enter** or **Space** on a focused scribe or lit CI lamp opens its card or checks page.
- **Escape** closes the open card, Mailbox, Chronicon or Settings panel and returns focus to its opener.
