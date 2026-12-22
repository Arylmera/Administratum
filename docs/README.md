# Administratum docs

Start with the [project README](../README.md) (overview, supported agents, quick install, worlds, views, troubleshooting), [guide.md](guide.md) (the full visual dictionary, agent details, feature walkthroughs and eight-tab Settings reference), and [DEVELOPMENT.md](DEVELOPMENT.md) (architecture, modules, tests, art pipeline and releases).

## Living documents

Kept in step with the code.

| Document | What it is |
|---|---|
| [guide.md](guide.md) | User guide & Settings reference: everything the hall shows, views, agent support, petitions, Mailbox, Remote view, Chronicon & Tithe, Night Vigil, all eight Settings tabs, tray menu and keyboard shortcuts |
| [privacy.md](privacy.md) | Privacy and security reference: read-only guarantees, every file read and written across Windows, macOS and Linux, CSP and webview guards, opt-in network calls, and action safeguards |
| [DEVELOPMENT.md](DEVELOPMENT.md) | Developer guide: architecture, backend and UI modules, running, testing, sprites and themes, building and releasing |
| [theme-packs.md](theme-packs.md) | Making a theme pack: format, key palette, art families, checking and publishing a pack; [a template](theme-pack-template/) to copy |
| [hd-worlds.md](hd-worlds.md) | Giving a world its HD art: its models, look, walls and sky, for the app or for a theme pack |
| [orca-plugin.md](orca-plugin.md) | The optional Orca plugin: what it adds and does not change, install and approval, update, removal, privacy, troubleshooting |
| [remote-api.md](remote-api.md) | The remote view's HTTP API: server limits, pairing and auth, endpoints, SSE events |
| [backlog.md](backlog.md) | What was done recently, known limits, what is next, unscheduled ideas |
| [sprites/](sprites/README.md) | Generated sprite gallery, one page per theme with its own art (`node tools/sprite_sheet.mjs`) |

## Design specs

One per feature, written before it was built. Each describes the intent and the decisions taken; the code may have moved on since, and the README, [guide.md](guide.md) and [DEVELOPMENT.md](DEVELOPMENT.md) describe current behaviour.

| Date | Spec |
|---|---|
| 2026-10-05 | [v1 design spec](spec.md): the original widget |
| 2026-10-05 | [Chronicon, events and Tithe](superpowers/specs/2026-10-05-chronicon-design.md) |
| 2026-10-05 | [Remote view (LAN)](superpowers/specs/2026-10-05-remote-view-design.md) |
| 2026-10-05 | [Resizable hall](superpowers/specs/2026-10-05-resizable-hall-design.md) |
| 2026-10-06 | [Quiet hours, department plaques, usage limits, toast actions, turn summary](superpowers/specs/2026-10-06-five-features-design.md) |
| 2026-10-06 | [Release pipeline and in-app updates](superpowers/specs/2026-10-06-release-and-updates-design.md) |
| 2026-10-06 | [Sprites and themes](superpowers/specs/2026-10-06-sprite-themes-design.md) |
| 2026-10-06 | [Three new worlds: Orbital Station, Arcane Tower, Vault](superpowers/specs/2026-10-06-three-worlds-design.md) |
| 2026-10-07 | [Depth pass ("2.5D")](superpowers/specs/2026-10-07-depth-2-5d-design.md) |
| 2026-10-07 | [Other agents and ACP](superpowers/specs/2026-10-07-other-agents-acp-notes.md) |
| 2026-10-08 | [Break-out room](superpowers/specs/2026-10-08-break-out-room-design.md) |
| 2026-10-08 | [Desktop strip](superpowers/specs/2026-10-08-desktop-strip-design.md) |
| 2026-10-09 | [Night Vigil](superpowers/specs/2026-10-09-night-vigil-design.md) |
| 2026-10-16 | [Darwin world](superpowers/specs/2026-10-16-darwin-world-design.md) |
| 2026-10-16 | [OpenCode 2.x sessions](superpowers/specs/2026-10-16-opencode-design.md) |
| 2026-10-17 | [Darwin laboratory](superpowers/specs/2026-10-17-darwin-lab-design.md) |
| 2026-10-17 | [Mobile remote view and lineage](superpowers/specs/2026-10-17-mobile-remote-and-lineage-design.md) |
| 2026-10-17 | [Monitoring: token alerts and stuck sessions](superpowers/specs/2026-10-17-monitoring-design.md) |
| 2026-10-17 | [Suzerain and forked child sessions](superpowers/specs/2026-10-17-suzerain-design.md) |
| 2026-11-08 | [Breaking Bad world](superpowers/specs/2026-11-08-breaking-bad-design.md) (now external theme pack `ChristianLemer/adm-themes`) |
| 2026-11-08 | [Custom rooms and west wing](superpowers/specs/2026-11-08-custom-rooms-design.md) |
| 2026-11-08 | [Hall of Honours](superpowers/specs/2026-11-08-hall-of-honours-design.md) |
| 2026-11-08 | [Answering petitions from the phone page](superpowers/specs/2026-11-08-phone-answers-design.md) |
| 2026-11-08 | [5-hour usage window](superpowers/specs/2026-11-08-usage-window-design.md) |
| 2026-11-08 | [Desktop column (vertical strip) and lift](superpowers/specs/2026-11-08-vertical-strip-design.md) |
| 2026-11-08 | [Watchful pack: risky commands, same file, port in use, secret masking, cache clock](superpowers/specs/2026-11-08-watchful-pack-design.md) |
| 2026-11-14 | [Hall plan toggle: Open space vs. Rooms](superpowers/specs/2026-11-14-hall-plan-toggle-design.md) |
| 2026-11-15 | [Themes as data and external theme packs](superpowers/specs/2026-11-15-theme-packs-design.md) |
| 2026-11-21 | [CI verdict after a push](superpowers/specs/2026-11-21-ci-verdict-design.md) |
| 2026-11-21 | [Parallel waves](superpowers/specs/2026-11-21-parallel-waves-design.md) |
| 2026-11-21 | [Rank art: silhouette and colour per rank](superpowers/specs/2026-11-21-rank-art-design.md) |
| 2026-11-22 | [CI lamps: scribe lamp and department main beacon](superpowers/specs/2026-11-22-ci-lamps-scribe-main-design.md) |
| 2026-11-23 | [Liveliness: working scribes, gestures, interactions, ambience and mood](superpowers/specs/2026-11-23-liveliness-design.md) |
| 2026-11-28 | [Antigravity CLI sessions](superpowers/specs/2026-11-28-antigravity-design.md) |
| 2026-11-29 | [Mailbox: GitHub conversations in the hall](superpowers/specs/2026-11-29-mailbox-design.md) |
| 2026-11-30 | [Antigravity parity and desktop app agents](superpowers/specs/2026-11-30-antigravity-parity-design.md) |
| 2026-11-30 | [Mailbox in the 2.5D (39°) view](superpowers/specs/2026-11-30-mailbox-39-design.md) |
| 2026-12-22 | [The HD view](superpowers/specs/2026-12-22-hd-view-design.md): the same hall in fine 3D models (draft) |

## Implementation plans and notes

Step-by-step plans and verification notes kept as a historical record in [`superpowers/plans/`](superpowers/plans/) and [`superpowers/notes/`](superpowers/notes/) (plus the original [v1 plan](plan.md) and [EXECUTE.md](EXECUTE.md)).
