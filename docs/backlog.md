# Backlog

Done recently: answer petitions, stale escalation, model ranks and 40k rank silhouettes (`docs/superpowers/specs/2026-11-21-rank-art-design.md`), compaction ritual, stable desks, break-out room (`docs/superpowers/specs/2026-10-08-break-out-room-design.md`), Chronicon + Tithe + 5-hour usage window + Week tab + Hall of Honours + end-of-day Markdown report (`docs/superpowers/specs/2026-11-08-usage-window-design.md`, `2026-11-08-hall-of-honours-design.md`), space for many agents (compact lecterns, growing hall, pan, edge arrows); quiet hours, plaque click + branch, usage limits, toast actions across Windows, macOS and Linux, turn summary; Depth pass and two hall views, Flat 3/4 and 39° (`docs/superpowers/plans/2026-10-07-view-39.md`), with height-aware 39° lights and Auto scale down to readable pixels; Desktop strip and Desktop column with lift on Windows (instant mouse-hook click-through), macOS and Linux Wayland (`wlr-layer-shell`, with optional exclusive zone) (`docs/superpowers/specs/2026-11-08-vertical-strip-design.md`); six worlds and 14 built-in looks plus external GitHub theme packs with startup update checks (`docs/superpowers/specs/2026-11-15-theme-packs-design.md`); Open space vs. Rooms hall plan and custom rooms in a west wing (`docs/superpowers/specs/2026-11-14-hall-plan-toggle-design.md`, `2026-11-08-custom-rooms-design.md`); Liveliness (typing arms, running desk screens, gestures, interactions, floor pulses, window beams, brazier sparks, clouds, hall mood; `docs/superpowers/specs/2026-11-23-liveliness-design.md`); Watchful pack (risky commands, same-file conflicts, port in use, secret masking, prompt-cache clock) and stuck-session / token alerts (`docs/superpowers/specs/2026-11-08-watchful-pack-design.md`); CI lamps per scribe and main-branch beacons per department (`docs/superpowers/specs/2026-11-22-ci-lamps-scribe-main-design.md`); GitHub issue Mailbox in Flat and 39° views with conversation-card threads and archive reader (`docs/superpowers/specs/2026-11-29-mailbox-design.md`, `2026-11-30-mailbox-39-design.md`); Night Vigil, Suzerain lineage and mobile remote view with phone answers (`docs/superpowers/specs/2026-10-09-night-vigil-design.md`, `2026-10-17-suzerain-design.md`, `2026-11-08-phone-answers-design.md`); OpenCode 2.x sessions (`docs/superpowers/specs/2026-10-16-opencode-design.md`) and Antigravity CLI (`agy`) + desktop app sessions on Linux and Windows (`docs/superpowers/specs/2026-11-28-antigravity-design.md`, `2026-11-30-antigravity-parity-design.md`); eight-tab Settings panel with live integration Status, main webview navigation guards (`webguard.rs`) and strict Content-Security-Policy across desktop and remote view.

## Known limits (strip and column)
- The horizontal strip stands at the bottom of the work area: with a top taskbar (Windows 10) it does not sit on the taskbar. With a side taskbar, use the desktop column (Settings → Appearance → View)
- macOS: not shown over full-screen apps (needs the `FullScreenAuxiliary` collection behaviour, not exposed by Tauri); on a mixed-DPI multi-display Mac the cursor and monitor rects may disagree (tao scales the cursor by the primary display)
- macOS: a click on a character needs the cursor to rest there about 50 ms first (the cursor poll decides click-through on macOS; Windows uses a low-level mouse hook and Linux sets the Wayland surface input region)
- Linux: Desktop strip and column require a Wayland compositor supporting `wlr-layer-shell` (Hyprland, Sway, KDE Plasma); not available on GNOME or X11
- No desk glows or night lighting pass in the strip or column (the hall's lighting pass is skipped there)
- The cogitator (82×50) nearly fills the strip's height and leaves less room for lecterns on narrow screens

## Known limits (39° view)
- Effects drawn on a slanted plane (paper on a desk top, stamps and seals on a desk front, the cogitator's screens) are resampled through a transform and look softer than the pixel-exact background
- Only the candle, slate, console screen and flying skull carry their own 39° light height; other desk-level lights (room computer, CI lamps, reaction sparks, stamps) keep the shared `lift39` default
- Switching views keeps the floor point at the view's centre; a centre on the back-wall band lands near it, not on it

## Next
- Antigravity parity follow-ups (`docs/superpowers/specs/2026-11-30-antigravity-parity-design.md`): answering `agy` permission prompts through Orca (U2), subagents as scribes (U4), and dedicated Antigravity character frames (U5)

## Ideas not scheduled
- Global hotkey to show/hide; petition count badge on the tray icon
- macOS Night Vigil: send a harmless System Events query when a vigil is armed so the Automation prompt shows while the user is present, not at shutdown time
- Binharic sound pack per event
- Other agents (Codex, Gemini CLI…) in the hall (`docs/superpowers/specs/2026-10-07-other-agents-acp-notes.md`)
