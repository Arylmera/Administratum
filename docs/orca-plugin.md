# The Orca plugin

An optional plugin for [Orca](https://github.com/stablyai/orca) that sends Orca's agent and workspace states to
Administratum over a local loopback connection, and lets Administratum focus an Orca terminal and read its screen
without starting the Orca CLI. Administratum works without it, exactly as before.

Design and findings: [the spec](superpowers/specs/2026-12-05-orca-plugin-bridge-design.md). The plugin's source and
its developer notes: [`orca-plugin/`](../orca-plugin/README.md).

## What it adds

| With the plugin | Without it |
|---|---|
| A session's card knows how Orca says its last turn ended (`success`, `failure`, `cancellation`, …) | Not shown |
| A session started where the process environment had no `ORCA_TERMINAL_HANDLE` still gets its Orca terminal | No **Open in Orca** for that session |
| **Open in Orca** and the screen read before an answer go through the plugin (about 30 ms) | Through the Orca CLI, one process per action (about 0.5 s) |
| An **Administratum** tab in Orca's right sidebar (plugin 0.2.0, app 0.20.0): the petitions waiting on you (click one to go to its terminal), the sessions running outside Orca, and the Night Vigil, quiet hours and app version | Not shown |
| Buttons in that tab (plugin 0.3.0, once you allow them in Settings): arm or cancel the Night Vigil, silence notifications for an hour, open a cloud session, open a department's CI checks page; and the departments' CI lamps | Not shown |

What it does **not** change:

- **Every status comes from the agents' own files, as before.** Claude Code writes its own waits (chat sessions in
  Orca included) a few milliseconds before Orca reports them, so the plugin never sets a status.
- **Answers are always typed by the Orca CLI**, after the screen check, as before. The plugin cannot type into a
  terminal: it does not ask Orca for that access.
- When the plugin is off, crashed, or slower than 3 s, Administratum uses the Orca CLI for that action.
- **The tab's buttons act only while you allow them**, in Settings > System > Orca plugin (**Allow actions from the
  Orca panel**, off by default). They never answer a petition: that stays in the terminal.

## Install

1. Start Administratum once. It creates the listener's port and secret by itself; there is nothing to set up.
2. Open **Settings > System**. Under **Orca plugin**, click **Install the Orca plugin…**. Nothing is installed yet: Administratum asks
   Orca what installing would grant.
3. Read Orca's request, shown in Orca's own words: what the plugin may do, the access it asks for, and a
   fingerprint bound to exactly these files and this access. Click **Approve** to install it, or **Cancel**.
   Administratum installs only the plugin that ships inside it, and approves only on your click, once per version.
4. The status bar of Orca shows **Administratum ✓**, and the `orca plugin` entry in Settings > Status says
   `connected: plugin <version>, Orca <api>; <n> agents, <m> worktrees`.

By hand instead: the `orca plugin` entry shows the command, with the plugin folder that ships inside Administratum,
for example `orca plugin install "C:\Program Files\Administratum\orca-plugin"`. Orca lists the access and prints a
fingerprint; run the same command again with `--approve <fingerprint>`.

Orca copies the plugin into its own folder: updating Administratum never changes the installed plugin by itself.

The access it asks for: agent status (`agent:read`); your projects, workspaces and their terminals (`workspace:read`);
focusing a terminal (`workspace:write`, which Orca describes broadly: it also covers opening and renaming
workspaces, which the plugin never does); and reading a terminal's output (`terminal:read`).

## Update

The plugin has its own version and changes rarely. When an Administratum update ships a newer plugin than the one
connected, the `orca plugin` entry in Settings > Status says so, and Settings > System > Orca plugin shows **Update the Orca plugin <old> → <new>…**.
Orca asks you to approve it again, because an approval is bound to the plugin's exact files and access; the request
says which access, if any, the new version adds.

## Remove

```sh
orca plugin uninstall local.administratum
```

`orca plugin disable local.administratum` turns it off without removing it. Administratum notices within 35 seconds
and goes back to the CLI.

## The Administratum tab

Plugin 0.2.0 adds a tab at the end of the icon row of Orca's right sidebar (the `bot` icon). It wears the theme you
chose in Administratum: its colours and fonts, under a banner of the hall (a theme pack gets its colours and the Ordo
Administratum banner). It shows:

- **Petitions**: every session waiting on you, the same count as the tray. Click a row with an Orca terminal to go
  to it.
- **Outside Orca**: the sessions Administratum sees that Orca does not host (another terminal, an IDE, the desktop
  app).
- **Forge** (plugin 0.3.0, while Administratum watches CI): each department's main CI lamp, its state, and the
  failed check.
- **Status**: Night Vigil (and its deadline), quiet hours; the app version below.

### Actions (plugin 0.3.0)

Turn on **Allow actions from the Orca panel** in Settings > System > Orca plugin, and the tab gets buttons. Off (the
default), it only shows, as before.

| Button | Where | What it does |
|---|---|---|
| **Arm…**, then **Confirm: shut down after the vigil** | Status, Night Vigil | Arms the Night Vigil, as the tray does. It takes a second click within 5 s, because the vigil shuts this PC down when it ends |
| **Cancel the vigil** | Status, Night Vigil | Cancels it, in one click |
| **Silence 1 h** / **Lift the silence** | Status, Quiet hours | No toast and no chime for an hour from the click, beside your quiet hours (a second click restarts the hour). Kept in memory only: a restart ends it. The tray tooltip and Settings > Status say until when. The button never turns off your nightly quiet hours: those stay in Settings |
| **Open** | Outside Orca, a cloud session | Opens that claude.ai session in the browser, or the Claude desktop app when the card would. Only a session with a claude.ai link has the button |
| **Checks** | Forge, a lamp | Opens that department's checks page on GitHub |

A button waits (`…`) until Administratum shows the result, about a second. When an act fails, a line under its section
says why, for a few seconds.

The tab asks Administratum every 2 seconds while you can see it, and not at all while it is hidden. An Administratum
older than 0.20.0 answers nothing: the tab says so. Orca has no way for a plugin to open its own tab, so the
status-bar item does not open it.

## Privacy

- The plugin talks only to `127.0.0.1`, to Administratum's listener, which is bound to `127.0.0.1` itself and so is
  never reachable from the network. Each request carries the secret from Administratum's `settings.json`.
- It sends agent states (session id, terminal handle, workspace id, title, state, outcome, times), worktree paths and
  branches of workspaces on this machine, and, when Administratum asks, the newest lines of one terminal's screen.
  Agents on SSH hosts or paired Orca servers are left out.
- The tab receives, per session, its name, department, agent, state, time and title, and for a petition its question
  and Orca terminal; for a session it can open, its session id (never its link); for each CI lamp, the department,
  its state and the failed check's name. Never a folder, a transcript path, a branch or a commit. Titles, questions and
  check names are masked for secrets first.
- An action names a session or a department, never a link or a path: Administratum finds the page itself. Any process
  of your user account that can read `settings.json` could send the same request; the switch is off until you turn
  it on.
- Administratum keeps all of it in memory only. See [privacy.md](privacy.md).

## Troubleshooting

| Orca's status bar, or Settings > Status | Meaning |
|---|---|
| `Administratum · off` / `the Orca plugin is not connected` | Administratum is not running, or the plugin is not installed or enabled. The plugin retries after 1, 2, 5, then every 15 seconds |
| `Administratum · protocol?` / `speaks protocol N` | The plugin and Administratum are different generations: update the older one |
| `cannot listen on 127.0.0.1:7771` | Another program holds the port: set another one (`bridge.port`, 1024 or above) in `settings.json` and restart Administratum; the plugin reads it again by itself |

`orca plugin logs local.administratum` shows what the plugin logged: one line per distinct problem, never the secret.
