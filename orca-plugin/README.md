# Administratum plugin for Orca

An Orca worker plugin that sends Orca's agent and workspace states to Administratum, live, over Administratum's
loopback listener. Design: `docs/superpowers/specs/2026-12-05-orca-plugin-bridge-design.md`; plan:
`docs/superpowers/plans/2026-12-05-orca-plugin-bridge.md`. Paths here are relative to the repository root.

Status: 0.3.0. Events, focus and screen read, the sidebar panel and its buttons (actions spec
`docs/superpowers/specs/2026-12-06-orca-panel-actions-design.md`). Answers to permission prompts always stay on the Orca
CLI.

## What it does

- Finds Administratum through `bridge.port` and `bridge.secret` in Administratum's `settings.json`. Administratum
  writes both on its first start; nothing is set up by hand. Until they exist, or while Administratum is not
  running, the plugin waits and tries again after 1 s, 2 s, 5 s, then every 15 s.
- Sends `hello` with its protocol version, then a snapshot of the agents, then every agent state change (the
  effective state, repeats dropped, in batches of at most 50 every 100 ms), worktree creation and removal, and the
  focused workspace.
- Keeps to workspaces on this machine (`hostId: local`). Agents on SSH hosts or paired Orca servers are left out.
- Holds a long-poll on the listener, so Administratum knows the plugin is there.
- Shows its state in one status-bar item: `Administratum ✓` (connected), `Administratum · off` (Administratum not
  running or its settings not found yet), `Administratum · protocol?` (this plugin and Administratum speak
  different protocol versions: update the older one).

- Contributes the **Administratum** panel (`hall`, an HTML page in the right sidebar, `panel/index.html`, painted
  with the palette of the theme chosen in Administratum): while it is open it asks the worker every 2 s (`adm.summary`, which reads `GET /orca/summary` with the secret; 204:
  starting, 404: the app is too old for the panel), and a petition row's click asks it to focus that terminal
  (`adm.focus`, the `terminal.focus` access it already had).
- Draws the panel's buttons only for the acts the summary lists (`actions`, empty while **Allow actions from the Orca
  panel** is off in Administratum): a click asks the worker (`adm.act`), which checks the body (`protocol.mjs` `act`)
  and sends `POST /orca/act` with the secret. Arm or cancel the Night Vigil (arming asks a second click), silence an
  hour or lift it, open a cloud session, open a department's CI checks page (the **Forge** section shows the lamps).

It talks only to `127.0.0.1`. Its capabilities: `agent:read`, `workspace:read`, `workspace:write` (to focus a
terminal, P4), `terminal:read` (to read a screen, P4). It has no `terminal:send`: it cannot type into a terminal. The
panel's acts need no Orca access: Administratum runs them, on its own checks, while its switch is on.

## Files

| File | Role |
|---|---|
| `orca-plugin/orca-plugin.json` | The manifest. Its `version` is the plugin's own (D11), equal to `PLUGIN_VERSION` in `src/bridge.mjs` (a test checks it). |
| `orca-plugin/src/protocol.mjs` | The wire protocol: message builders and the command check. Its `PROTOCOL` and caps (`MAX_EVENTS`, `MAX_SNAPSHOT`, `MAX_BODY`, the string caps) are read by the Rust side's test. |
| `orca-plugin/src/bridge.mjs` | The client: discovery, hello, the forwarder, the long-poll loop. Every effect is passed in. |
| `orca-plugin/src/worker.ts` | Wires `bridge.mjs` to Orca's worker API, and registers the panel's `adm.summary` and `adm.focus`. |
| `orca-plugin/src/panelview.mjs` | What the panel shows, as plain data (sections, rows, notes). |
| `orca-plugin/src/panelpoll.mjs` | When the panel asks: one request at a time, a newer one wins, one failed answer does not blank it. |
| `orca-plugin/src/panelacts.mjs` | The panel's buttons' state: the Vigil's confirm, the busy button, a failed act's line; fed to `view()`. |
| `orca-plugin/panel/` | The panel page: `index.html`, `panel.css` (Administratum's look; its defaults equal `ui/css/base.css`), `panel.mjs` (lays the view out with `createElement`, never markup). |
| `orca-plugin/assets/fonts/` | VT323 and Pirata One, with their OFL licences. |
| `orca-plugin/assets/banners/` | The panel's banners, one per built-in theme, drawn by `node tools/orca_banner.mjs` from the app's sprites; the panel shows the one of the theme chosen in Administratum. `banner.test.mjs` fails while one is stale. |
| `orca-plugin/fixtures/` | Observed Orca payloads (anonymised) and the protocol fixtures both sides parse. |

## Develop

```sh
orca plugin types orca-plugin          # first: writes the typings tsconfig.json extends (git-ignored)
orca plugin validate orca-plugin
node orca-plugin/protocol.test.mjs     # CI runs every orca-plugin/*.test.mjs
node orca-plugin/bridge.test.mjs
node orca-plugin/panelview.test.mjs
node orca-plugin/panelpoll.test.mjs
node orca-plugin/panelacts.test.mjs
node orca-plugin/panel.test.mjs
node orca-plugin/banner.test.mjs
python -m http.server 8123             # then http://localhost:8123/tools/orca_panel_preview.html: the panel in every theme
orca plugin test orca-plugin           # also src/worker.test.ts, with Orca's test kit; local only
orca plugin dev load orca-plugin       # loads the folder into Orca; Orca asks you to approve its access
```

Administratum installs or updates this plugin from Settings > System only on the user's click: it shows Orca's
approval request as Orca words it and passes `--approve` with that fingerprint only (`src-tauri/src/orcabridge/install.rs`).
It never enables the plugin or approves without that click.
