<p align="center">
  <img src="docs/img/banner.svg" alt="Administratum: a scribe walks out of the gate toward the Magos between two braziers" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Arylmera/Administratum/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Arylmera/Administratum?style=flat-square&color=b8742e&label=release"></a>
  <a href="https://github.com/Arylmera/Administratum/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/Arylmera/Administratum/total?style=flat-square&color=8e1c16"></a>
  <a href="https://github.com/Arylmera/Administratum/actions/workflows/release.yml"><img alt="Release build" src="https://img.shields.io/github/actions/workflow/status/Arylmera/Administratum/release.yml?style=flat-square&label=build"></a>
  <a href="#install"><img alt="Windows | macOS | Linux" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-3a2a1e?style=flat-square"></a>
  <a href="#macos-with-homebrew-recommended"><img alt="Homebrew cask" src="https://img.shields.io/badge/brew-arylmera%2Fadministratum-6a6f76?style=flat-square&logo=homebrew&logoColor=white"></a>
  <a href="#supported-agents"><img alt="Claude Code | OpenCode | Antigravity" src="https://img.shields.io/badge/agents-Claude%20Code%20%7C%20OpenCode%20%7C%20Antigravity-d97757?style=flat-square&logo=anthropic&logoColor=white"></a>
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-1c1d20?style=flat-square"></a>
</p>

A Windows, macOS and Linux desktop widget that turns every active **Claude Code**, **OpenCode** and **Antigravity** session on your machine into a character in a living pixel-art office, and calls you the moment one needs an answer. Pick your world: a tech-priest scribe in a Warhammer 40k scriptorium, a netrunner in a cyberpunk den, crew on an orbital station, an apprentice in a wizard's tower, a dweller in a Fallout vault or a chimpanzee at a typewriter in Darwin's Victorian laboratory ([Worlds and themes](#worlds-and-themes)).

![The hall: departments of scribes at their desks, adepts at their consoles, a petition queued before the Magos](docs/img/hall.png)

Administratum watches your agents' own local files and never writes to them or installs hooks (the optional [Orca plugin](docs/orca-plugin.md) is installed and approved by you, in Orca). A session waiting on you walks to the Sanctum and queues before the Magos with a desktop notification and an optional chime; permission prompts in Claude Code (inside Orca) and OpenCode 2.x can be approved or denied straight from the widget, toast or phone.

**Contents:** [Supported agents](#supported-agents) · [Install](#install) · [Worlds and themes](#worlds-and-themes) · [Views](#views) · [What it shows](#what-it-shows) · [Usage](#usage) · [Privacy and safety](#privacy-and-safety) · [Performance](#performance) · [Troubleshooting](#troubleshooting) · [Development](#development) · [Licenses](#licenses)  
**Docs:** [User guide & Settings reference](docs/guide.md) · [Privacy & security reference](docs/privacy.md) · [Making a theme pack](docs/theme-packs.md) · [Remote HTTP API](docs/remote-api.md) · [Developer guide](docs/DEVELOPMENT.md)

---

## Supported agents

All three agent families appear side by side in the same hall with zero configuration:

| Capability | [Claude Code](https://docs.anthropic.com/en/docs/claude-code) | [OpenCode 2.x](https://opencode.ai) | [Antigravity CLI (`agy`)](https://antigravity.google) | [Antigravity Desktop](https://antigravity.google) |
|---|---|---|---|---|
| Live scribe, status, task, model, context | Yes | Yes | Yes | Yes (Windows & Linux) |
| Subagents shown as adepts | Yes | Yes | Not yet | Not yet |
| Child sessions (Suzerain lineage) | Yes (desktop forks, Orca workers) | — | — | — |
| Permission petitions & desktop toasts | Yes | Yes | Yes | Yes |
| Answer petitions from widget / toast / phone | Yes (in Orca) | Yes (via local service) | Yes (in Orca) | No (answer in the app's window) |
| **Open in Orca** button & click-to-focus | Yes (in Orca) | No | Yes (in Orca) | No |
| Turn outcome and faster focus with the optional [Orca plugin](docs/orca-plugin.md) | Yes (in Orca) | — | Yes (in Orca) | — |
| **Open on claude.ai** / **Open in Claude** | Yes (Remote Control) | — | — | — |
| Chronicon events & Tithe token totals | Yes | Yes | Yes | Yes |
| 5-hour Anthropic usage-window bar | Yes | Anthropic models only | Never (Google-billed) | Never (Google-billed) |
| Stuck detection (loops / silent while busy) | Loops & silent | Loops only | Loops & silent | Loops & silent |

For agent-specific behaviour and edge cases, see [OpenCode sessions](#opencode-sessions), [Antigravity sessions](#antigravity-sessions) and [docs/guide.md](docs/guide.md#supported-agents).

---

## Install

| Platform | Quick install | Details |
|---|---|---|
| **Windows 10 / 11** | Download `Administratum_<version>_x64-setup.exe` from the [latest release](https://github.com/Arylmera/Administratum/releases/latest) and run it | [Windows setup](#windows) |
| **macOS** (Apple silicon & Intel) | `brew install --cask arylmera/administratum/administratum` (or download the `.dmg` from the [latest release](https://github.com/Arylmera/Administratum/releases/latest)) | [Homebrew](#macos-with-homebrew-recommended) · [DMG](#macos-without-homebrew) · [macOS notes](#what-differs-on-macos) |
| **Linux** (x86_64) | Download `Administratum_<version>_amd64.AppImage` (any distro) or `Administratum_<version>_amd64.deb` (Debian / Ubuntu) from the [latest release](https://github.com/Arylmera/Administratum/releases/latest) | [Linux setup](#linux) · [Wayland & Hyprland](#what-differs-on-linux) |

Start a Claude Code, OpenCode or Antigravity session: its scribe walks in through the gate. To explore the hall without any live session, run the app with `--demo`.

<details id="requirements">
<summary><b>Requirements and tested versions</b></summary>

- **OS:** Windows 10 or 11 (tested on Windows 11; WebView2 ships with Windows 11 and is fetched by the installer on Windows 10), macOS (tested on macOS 26, Apple silicon; builds for `aarch64` and `x64`), or Linux (tested on Omarchy 4.5: Arch Linux, Hyprland 0.56, Wayland, WebKitGTK 2.54).
- **Agents (any one or more):** [Claude Code](https://docs.anthropic.com/en/docs/claude-code) (tested with 2.1.283), [OpenCode](https://opencode.ai) 2.x (tested with 2.3.2), [Antigravity](https://antigravity.google) CLI `agy` (tested with 1.5.19 on Linux and 1.5.20 on Windows) or desktop app (tested with 2.36.0 on Windows).
- **Optional — Orca** (tested with 1.4.220): needed to jump to a session's terminal and to answer Claude Code and Antigravity CLI (`agy`) permission prompts from the widget. The optional [Orca plugin](docs/orca-plugin.md) (Orca 1.4.291 or later) adds each turn's outcome and focuses and reads terminals without starting the CLI; Settings > Status shows its install command. The CLI must be on `PATH`, or at `%LOCALAPPDATA%\Programs\orca\resources\bin\orca.exe` (Windows), `/Applications/Orca.app/Contents/Resources/bin/orca`, `/usr/local/bin/orca` or `/opt/homebrew/bin/orca` (macOS). On Linux the CLI is `orca-ide` (on `PATH`, `/opt/Orca/resources/bin/orca-ide` or `~/.local/bin/orca-ide`); `orca` on Linux is GNOME's screen reader and is never run.
- **Optional — GitHub CLI (`gh`):** needed only if you turn on *Show the CI result after a push* or the *Mailbox* (Settings → Work).

</details>

<details id="windows">
<summary><b>Windows step by step</b></summary>

1. Download `Administratum_<version>_x64-setup.exe` from the [latest release](https://github.com/Arylmera/Administratum/releases/latest) and run it. If SmartScreen says "Windows protected your PC": **More info → Run anyway**.
2. The installer needs no administrator rights: it installs in `%LOCALAPPDATA%\Administratum` and adds a Start menu entry.
3. The widget opens as a frameless, always-on-top 700 × 500 window with no taskbar button and lives in the system tray (click `^` by the clock if hidden). Its position and size persist between runs.
4. Optional: tray menu or Settings → System → **Start at login**, and Settings → System → **Add desktop icon**.

**Updates:** Settings → System → Updates checks at startup and installs updates in place (*Check now* checks on demand).  
**Uninstall:** Windows Settings → Apps → Installed apps → Administratum → Uninstall. Settings and Chronicon history stay in `%APPDATA%\com.arylmera.administratum` unless you tick the uninstaller's option to delete application data.

</details>

<details id="macos-with-homebrew-recommended">
<summary><b>macOS with Homebrew (recommended) and without Homebrew</b></summary>

**With Homebrew:**
```sh
brew install --cask arylmera/administratum/administratum
```
This selects the right build for Apple silicon or Intel, places `Administratum.app` in Applications, and clears the quarantine flag so Gatekeeper opens it without notarization warnings. Open **Administratum** from Applications or Spotlight; it has no Dock icon and lives in the menu bar's status area at the top right. Allow notifications on the first toast.

- **Updates:** install in place from Settings → System → Updates, or run `brew upgrade --cask --greedy administratum`.
- **Uninstall:** `brew uninstall --cask administratum` (add `--zap` to also remove settings and Chronicon data).

<div id="macos-without-homebrew"></div>

**Without Homebrew:**
1. Download `Administratum_<version>_aarch64.dmg` (Apple silicon, M1+) or `Administratum_<version>_x64.dmg` (Intel) from the [latest release](https://github.com/Arylmera/Administratum/releases/latest) and drag **Administratum** to **Applications**.
2. On first launch, right-click **Administratum** in Applications → **Open → Open**, or clear the quarantine attribute in Terminal:
   ```sh
   xattr -dr com.apple.quarantine /Applications/Administratum.app
   ```
3. **Uninstall:** quit from the tray menu and drag `Administratum.app` to the Bin.

<div id="what-differs-on-macos"></div>

**What differs on macOS:**
- Settings and Chronicon live in `~/Library/Application Support/com.arylmera.administratum`.
- **Open departments with:** *Finder*, VS Code (`open -a "Visual Studio Code"`), or a custom command.
- **Petition toasts:** *Approve* and *Deny* sit inside the notification's *Options* menu, *Deny* first so clicking *Options* itself denies rather than approves.
- **Night Vigil:** shuts down through System Events; let one vigil reach zero while you are there to approve the macOS Automation prompt (*System Settings → Privacy & Security → Automation*).

</details>

<details id="linux">
<summary><b>Linux step by step, Wayland and Hyprland</b></summary>

1. Download either package from the [latest release](https://github.com/Arylmera/Administratum/releases/latest):
   - **AppImage (any distro, requires FUSE 2):**
     ```sh
     chmod +x Administratum_*_amd64.AppImage && ./Administratum_*_amd64.AppImage
     ```
   - **Debian / Ubuntu (`.deb`, installs WebKitGTK, tray library and launcher entry):**
     ```sh
     sudo apt install ./Administratum_<version>_amd64.deb
     ```
2. **Start at login** writes `~/.config/autostart/Administratum.desktop`.
3. **Updates:** Settings → System → Updates replaces the AppImage in place, or installs the `.deb` via `pkexec`.
4. **Uninstall:** delete the AppImage or run `sudo apt remove administratum`. Settings stay in `~/.config/com.arylmera.administratum` and the Chronicon in `~/.local/share/com.arylmera.administratum`.

<div id="what-differs-on-linux"></div>

**What differs on Linux (Wayland & Hyprland):**
- **Floating widget rule under Wayland:** Wayland compositors control window placement and stacking (*Always on top* is offered only under X11). On Hyprland 0.55+ (Lua config, e.g. `~/.config/hypr/hyprland.lua` on Omarchy 4.5), pin the hall as a floating corner widget:
  ```lua
  hl.window_rule({
    match = { class = "^administratum$" },
    float = true,
    pin = true,
    size = { 700, 500 },
    move = { "(monitor_w-window_w-40)", "(monitor_h-window_h-40)" },
  })
  ```
- **Desktop strip and column:** supported on Wayland compositors with `wlr-layer-shell` (Hyprland, Sway, KDE Plasma). Settings → Appearance → **Keep windows off the strip** reserves that screen edge so tiled windows stop short of it. On GNOME and X11, layer-shell is absent and the strip/column options are hidden.

</details>

---

## Worlds and themes

Settings → Appearance → **World** picks the world, and **Look** picks a colour and wording style within it. Every world has its own pixel art in both views (Flat and 2.5D), the desktop strip and column, and its own vocabulary for scribes, adepts, the Magos and notifications.

<table>
<tr>
<td width="50%"><img src="docs/img/world-tier2.png" alt="Warhammer 40k: the Ordo Administratum scriptorium"><br>
<b>Warhammer 40k</b>: tech-priest scribes at their lecterns, bone-robed adepts, the Magos on his throne, servo-skulls, gothic windows and banners. Looks: <i>Ordo Administratum</i>, <i>Machinum</i>, <i>Xenos</i>, <i>Malleus</i>, <i>Hereticus</i> (high contrast).</td>
<td width="50%"><img src="docs/img/world-cyber.png" alt="Cyberpunk: the netrunner den"><br>
<b>Cyberpunk</b>: netrunners jacked in at their rigs, daemon subagents, the fixer, neon kanji signs and a city window. Looks: <i>Neon Grid</i>, <i>Corpo Tower</i>, <i>Rain City</i>, <i>Green Code</i>, <i>Sunset Drive</i>.</td>
</tr>
<tr>
<td><img src="docs/img/world-orbital.png" alt="Space: the orbital station desk"><br>
<b>Space</b>: crew at the station desks, bot subagents, the Commander, portholes and white hull panels. Look: <i>Orbital Station</i>.</td>
<td><img src="docs/img/world-tower.png" alt="Fantasy: the wizard's tower"><br>
<b>Fantasy</b>: apprentices and pipe-smoking wizards at reading desks, familiars, the Archmage, arched windows and violet hangings. Look: <i>Arcane Tower</i>.</td>
</tr>
<tr>
<td><img src="docs/img/world-vault.png" alt="Fallout: the Overseer's office in Vault 111"><br>
<b>Fallout</b>: vault dwellers at RobCo terminals, Mr. Handy robots, the Overseer with his clipboard, the cog vault door and a Nuka-Cola machine. Look: <i>Vault 111</i>.</td>
<td><img src="docs/img/world-darwin.png" alt="Darwin: chimpanzees at their typewriters in a Victorian laboratory"><br>
<b>Darwin</b>: chimpanzees at typewriters on oak lab benches, capuchin lab assistants, Charles Darwin with his magnifying glass, specimen jars, brass microscopes, gaslight and a Galapagos finch. Look: <i>Darwin</i>.</td>
</tr>
<tr>
<td colspan="2">Browse every sprite across all 14 looks in the <a href="docs/sprites/README.md">sprite gallery</a> (or in the app: Settings → Appearance → <i>Sprite gallery</i>). The remote view keeps its own theme, so a tablet or phone can show a different world from the PC.</td>
</tr>
</table>

**Theme packs from GitHub.** Install community worlds or styles in Settings → Themes → **Added themes** by typing `owner/repo` (for example `ChristianLemer/adm-themes`, which ships the Breaking Bad world) and clicking *Install*, then *Restart to apply*. Packs are validated data only (colours, wording and PNG sheets) and cannot run code; startup update checks notify you when an installed pack changes. To build your own style in five minutes or draw a new world, see [Making a theme pack](docs/theme-packs.md).

---

## Views

Settings → Appearance → **View** switches live between these views:

- **Flat** (default): the 3/4 pixel-art hall with dynamic contact and cast shadows, ambient occlusion, day/dusk/night lighting (fixed hours or real sun position from your coordinates) and ambient liveliness.
- **2.5D (39°)**: the same hall turned 39° with real 3D volumes, cutaway inner walls, four diagonal character facings, depth-sorted props and height-aware light pools.
- **3D**: the 39° hall's volumes as voxels in WebGL2, under a free camera (drag to turn, Shift+drag or right button to pan, wheel to zoom, double click for the first view). Scribes are carved from their four 39° views; the four walls cut away on the camera's side; a sun by day, every flame a light by night. Labels, cards and panels work as in the other views.
- **3D HD** (every built-in world, and the theme packs that bring it): the same hall in fine models, each world with its own machines, people and skyline, drawn with [three.js](https://threejs.org) (MIT); quality and 30 / 60 fps in the settings.
- **3D Anime**: the same hall drawn as a Japanese animated film: slim figures in large folds, clean two-tone shadows, a
  painted hall, and a painted landscape outside, one for each world.
- **Desktop strip**: a thin, transparent, click-through bar docked to the Windows taskbar, above the macOS Dock, or on a Linux Wayland screen edge (`wlr-layer-shell`). Panels open upward above the strip when you click a character or the handle menu.
- **Desktop column**: the strip stood vertically along the left or right screen edge, with one floor per department and an animated lift carrying scribes between floors.

![The 2.5D view: the same hall turned 39°, with real volumes, cutaway walls and a petition in the Sanctum](docs/img/hall39.png)

![The desktop strip: scribes at their lecterns, the cogitator, and a petition queued before the Magos](docs/img/strip.png)

In Settings → Hall → **Layout**, switch the hall between **Open space** (one shared scriptorium with a cogitator bank, Refectorium, and custom rooms in a west wing) and **Rooms** (individual rooms around a central Sanctum column, each with its own computer and soft-tinted floor).

---

## What it shows

Each active session is a **scribe** seated in its project's **department** (or a custom room matching its path, or the fenced **break-out room** for temporary folders). Its subagents sit at consoles as **adepts**; a session that forked child sessions, or dispatched Orca workers, sits on a **Suzerain** dais connected to its children by a pulsing floor cable.

| In the hall | Meaning |
|---|---|
| **At the desk, screen & candle lit** | Working (`busy`): arms type, desk screen animates edits, reads, searches or web calls, with occasional thinking gestures |
| **At the cogitator bank (or room computer)** | Running a shell command (held for 10 s after the command ends; a small brass cog turns on the desk for background shells) |
| **Dozing at the desk (`z z`) → recaff → Refectorium bench** | Turn finished (`idle`); goes to nap after 2 min of inactivity while its prompt-cache candle burns down |
| **Queued in the Sanctum with a red or parchment scroll** | **Petition** (`approve Bash`, `input needed`...) or **Question** at the end of a turn, or items of an Orca bot that need you. After 5 min, for a petition, a red beacon sweeps, a servo-skull hovers and a stale toast fires |
| **Paper piles & gate brazier** | Context window fill (desk full at 50 %, floor sheets past 50 %, red sheets from 90 %). On **compaction**, the scribe carries its pile to the brazier and burns it |
| **Robe colour & silhouette** | **Model rank**: *Magos* (Opus, Fable, Gemini 4 Carbon / Orchestrator), *Tech-priest* (Sonnet, Gemini 4 Neon, others), *Novice* (Haiku, Gemini 4 Hydrogen) |
| **Purity seals, flying skull, desk & department lamps** | `git commit` stamps a seal; `git push` sends a servo-skull out the gate; optional **CI lamps** show the pushed commit's check status by the desk and the default branch's CI on the department beacon |
| **Green / blinking red desk lamp, spark & smoke, raised scroll** | Test suite passed / failed; tool call error; turn lasting 5+ min completed |
| **Tags over a scribe (`sealed`, dashed, dotted, `✎5`)** | Subscription usage limit (`sealed · resets 14:00`), stuck session (silent or tool-error loop), two sessions editing the same file, or count of files edited this turn |
| **Back-wall Hall of Honours plaque** | Top departments over the last 7 days (most commits, longest task, fastest petition answers, busiest day); click to open the Chronicon's Week tab |

For the complete visual dictionary, lighting phases and liveliness rules, see [docs/guide.md](docs/guide.md#what-the-hall-shows).

---

## Usage

### Cards and answering petitions

![A scribe's card with Approve, Always and Deny](docs/img/card.png)

Click any character to open its card (and bring its Orca terminal or chat to the front). The card shows the session's state, context fill, model and rank, current task, edited files, Suzerain lineage, Watchful pack alerts (`same file`, `port in use`, prompt-cache countdown), CI verdict line, and quick links (**Open in Orca**, **Open on claude.ai** / **Open in Claude**). Click a department plaque to open its folder in Explorer, Finder, VS Code or a custom command.

<div id="answering-petitions"></div>

For **Claude Code** and **Antigravity CLI (`agy`)** permission prompts in an Orca terminal and **OpenCode 2.x** permission prompts:
- Answer with **✓ / ✗** on the Sanctum queue label, **Approve / Always / Deny** on the card, **Approve / Deny** on the desktop toast, or from the phone/LAN remote view (when remote actions are enabled).
- For Orca terminals, Administratum reads the rendered screen first (`orca terminal read --screen --json`), verifies that a live numbered dialog of that session's agent sits at the bottom of the screen, and sends only the single option digit. For Antigravity the digit is chosen by the option's text, never its place.
- *Always* is Claude Code's first "Yes, ..." option, or Antigravity's "always allow in this conversation". Antigravity's option that persists a rule to its `settings.json` is never sent.
- **Risky commands** (`rm -r`, `git push --force`, `git reset --hard`, `DROP TABLE`, `curl … | sh`, `sudo`...) turn the label and card red, hide *Always*, require a timed two-click *Approve* on the PC, and allow *Deny* only on toasts and remote devices.

<div id="opencode-sessions"></div>
<div id="antigravity-sessions"></div>

- **OpenCode 2.x sessions** are discovered from `~/.local/share/opencode/opencode.db` and answered through OpenCode's loopback service without needing Orca (*Deny* refuses all pending requests on that session, per OpenCode's rule).
- **Antigravity sessions** (`agy` CLI and the desktop app) are discovered from `~/.gemini/antigravity-cli` and `~/.gemini/antigravity` presence locks and transcripts. Permission prompts raise petitions and toasts. An `agy` session in Orca supports **Open in Orca**, and its prompts are answered from the widget like Claude Code's. A desktop app prompt is answered in the app's own window.

### Mailbox

<div id="mailbox"></div>

Turn on **Settings → Work → Mailbox** with a GitHub repository (`owner/repo`) and your label (`to:<name>`) to use GitHub issues as a read-only two-party mailbox through your `gh` CLI. A pillar box and archive shelf appear in the Magos's sanctum (in Flat and 2.5D views) and a counter (`✉ 1 to you · 4 to Christian`) in the header. Click either to view the three-column board (*Your turn*, *Their turn*, *Settled*), read issue threads rendered as message-card conversations, or browse `archive/<year>/` files. See [docs/guide.md#mailbox](docs/guide.md#mailbox).

### Chronicon and Tithe

<div id="chronicon-and-tithe"></div>

![The Chronicon: today's tithe, per-department and per-model bars, hourly charts and the event log](docs/img/chronicon.png)

Click the header scroll or Tithe plaque (`⛁ tokens · working time`) to open the **Chronicon**: seven daily tabs plus a **Week** rollup showing token and working-time charts by department, model and hour, the top 10 sessions, a copyable Markdown **Day report**, and the filterable **Chronicle** event log. The thin bar under the Tithe plaque tracks new Anthropic tokens spent on this PC in the current **5-hour usage window** against ceilings recorded when sessions hit a subscription limit. See [docs/guide.md#chronicon-and-tithe](docs/guide.md#chronicon-and-tithe).

### Remote view and Night Vigil

<div id="remote-view"></div>
<div id="night-vigil"></div>

- **Remote view** (Settings → Remote view): pair a tablet or phone on your LAN by scanning a QR code (`http://<PC>:7770/?t=<token>`). Phones (`<= 640 px`) get a fast mobile view for petitions, Night Vigil, session status and daily totals, with a link to the full canvas hall. **Allow remote actions** (off by default) lets paired devices answer permission prompts and arm/cancel the Night Vigil.
- **Night Vigil** (header button, tray menu, strip menu or remote view): a Watchman patrols the hall and shuts the computer down after a 120 s countdown once every session has been idle, waiting on you, or sealed on a usage limit for 5 minutes (or at an optional deadline time), optionally saving the day report to disk first.

### Settings

<div id="settings"></div>

![The settings panel](docs/img/settings.png)

Open Settings from the header gear to configure **Appearance** (World, Look, Lighting, sun coordinates, View, strip/column options, Liveliness, scale), **Hall** (Open space vs. Rooms layout, custom room rules, scribe timers), **Alerts** (chimes, questions, stale timer, quiet hours, stuck detection, token alerts, Watchful pack), **Work** (CI after a push, Mailbox, Night Vigil deadline and day-report folder, context windows, folder opener), **Themes** (GitHub theme packs), **System** (always on top, taskbar button, start at login, pause when hidden, idle FPS, in-app updater), **Remote view**, and **Status** (live integration health). Every setting and default is documented in [docs/guide.md#settings](docs/guide.md#settings).

---

## Privacy and safety

- **Strictly read-only towards your agents and repositories:** Administratum never writes to `~/.claude`, `~/.local/share/opencode`, `~/.gemini` or `.git`, installs no hooks, and never executes `git`.
- **Local state only:** settings, the 7-day rotating Chronicon, masked rotating logs (`administratum.log`, 3 × 1 MiB) and installed theme packs live under `%APPDATA%\com.arylmera.administratum\` (Windows), `~/Library/Application Support/com.arylmera.administratum/` (macOS), or `~/.config/` and `~/.local/share/com.arylmera.administratum/` (Linux).
- **Secrets masked everywhere:** strings shaped like API keys, tokens, private keys, JWTs, Bearer headers and `password=` values are masked as `•••` before reaching the WebView, the remote view, Chronicon files or logs.
- **Hardened webview & CSP:** both the desktop WebView and the remote view enforce a strict Content-Security-Policy with no inline scripts or external origins, and `webguard.rs` locks main-window navigation to the app's own origin and blocks popups.
- **Process list, only for *Open in Claude*:** while a session has a claude.ai link, the app lists this PC's processes and their executable paths every 5 s, to know whether the Claude desktop app runs. Nothing of it leaves the PC.
- **No telemetry:** the only network calls are startup update checks against GitHub Releases (can be turned off), theme pack downloads/checks you configure in Settings → Themes, and opt-in GitHub queries (CI after a push and Mailbox, both **off by default**) executed through your own logged-in `gh` CLI.

For the full table of every file read and written, network rules and terminal safeguards, see [docs/privacy.md](docs/privacy.md).

---

## Performance

Measured on Windows 11 with a release build at rest:

- **Backend (~0.1 % CPU):** polls once a second, checks process liveness via native OS handles, re-reads transcript tails only when file size or modification time changes, and streams appended bytes from a saved offset.
- **Rendering (~7–8 % of one core while visible, ~0 % when hidden):** draws at 30 fps during movement, drops to 12 fps (configurable down to 6 fps) at rest, renders the night darkness layer at quarter resolution, and pauses drawing completely when minimised, hidden to the tray or covered by other windows.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| No toasts for petitions | Check OS notification permissions for Administratum and Focus / Do Not Disturb, or click **Settings → Alerts → Send a test notification** (and inspect **Settings → Status**) |
| "No scribes on duty" while an agent runs | **Claude Code:** check that `~/.claude/sessions/` (`%USERPROFILE%\.claude\sessions\` on Windows) holds `<pid>.json` files. **OpenCode:** requires OpenCode 2.x running without `--standalone`. **Antigravity:** requires an open conversation holding a lock in `~/.gemini/antigravity-cli/presence/` or `~/.gemini/antigravity/presence/`. Sessions of another OS user or machine are not seen |
| No **Open in Orca** button, or ✓ / ✗ missing on a petition | **Open in Orca** requires the session to be started inside an Orca terminal (`ORCA_TERMINAL_HANDLE` set) or, for Claude Code, an Orca chat (`ORCA_AGENT_SESSION_ID` set), and `orca` (`orca-ide` on Linux) available. Answer buttons appear only for Claude Code and `agy` permission prompts in an Orca terminal (a chat's prompt is answered in the chat) and OpenCode 2.x permission prompts (not free-text questions, and never for the Antigravity desktop app: answer it in its window) |
| "No permission prompt visible — open the terminal" | The permission dialog is no longer at the bottom of the Orca terminal screen (already answered, scrolled, or covered by other output). Click **Open in Orca** |
| Context fill percentage looks wrong | Adjust the model family's context window in **Settings → Work → Context window** (Haiku, Other models, or Gemini) |
| Remote view: tablet or phone page never loads | **Windows:** click **Settings → Remote view → Allow this port** and verify your Wi-Fi/Ethernet profile is marked *Private* (the firewall rule applies to Private networks only). Use your LAN address (`192.168.x.x`), not a WSL/Hyper-V virtual adapter (`172.x`). **macOS:** allow Administratum in the macOS firewall prompt |
| Settings and Chronicon gone after uninstall | Running the Windows uninstaller with *Delete application data* (or `brew uninstall --zap` on macOS) removes the app-data directory; normal upgrades and reinstalls keep it |

---

## Development

Tauri 2 application: a Rust backend in `src-tauri/` and a vanilla ES-module UI in `ui/` with no bundler and no build step.

```sh
cd src-tauri && cargo tauri dev                      # run live (set ADMINISTRATUM_DEMO=1 for a scripted demo roster)
cargo test --manifest-path src-tauri/Cargo.toml      # backend unit & integration tests
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
for t in ui/*.test.mjs; do node "$t"; done           # UI & art tests
```

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for the architecture, module map, browser preview, sprite pipeline and release process, and [docs/README.md](docs/README.md) for all living docs, design specs and plans.

---

## Licenses

**Administratum**: [MIT](LICENSE), © 2026 Guillaume Lemer (Arylmera). The licence covers this project's code and art only.

**Fonts** (bundled in `ui/fonts/`, under the SIL Open Font License 1.1):

| Font | Files | Licence |
|---|---|---|
| Pirata One, © 2012 Rodrigo Fuenzalida, Nicolas Massi | `pirata-one-latin.woff2` | `OFL-PirataOne.txt` |
| VT323, © 2011 The VT323 Project Authors | `vt323-latin.woff2`, `vt323-latin-ext.woff2` | `OFL-VT323.txt` |

Warhammer 40,000 and the Adeptus Mechanicus are trademarks of Games Workshop. Fallout, Vault-Tec, Nuka-Cola and Pip-Boy are trademarks of Bethesda Softworks, a ZeniMax Media company. Administratum is an unofficial fan project and is not affiliated with or endorsed by any of them.
