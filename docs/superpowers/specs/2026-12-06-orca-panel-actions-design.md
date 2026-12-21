# Orca panel actions — design

The Administratum tab in Orca's right sidebar ([panel spec](2026-12-06-orca-panel-design.md)) gets buttons that act,
not only rows that read. Ships as plugin 0.3.0 with the app release after 0.20.0.

**Status: built (P1–P6); the live check in Orca (P8) waits on the user.** Plan: `docs/superpowers/plans/2026-12-06-orca-panel-actions.md`.

## Content (user: A1 + A2 + A4 + A5)

| Code | Action | Where in the panel | What runs in the app |
|---|---|---|---|
| **A1** | Arm or cancel the Night Vigil | Status, the Vigil line | `vigil::app::vigil_set` (the path the tray and the remote view take: tray check, Chronicon event, report day) |
| **A2** | Silence 1 h / lift the silence | Status, the quiet line | `quiet::silence` (new, D30) |
| **A4** | Open a session that runs outside Orca | Outside Orca, a row's button | `orca::open_session` with `web:` or `app:`, resolved from the live roster (D31) |
| **A5** | The departments' main CI lamps, and open a lamp's checks page | A new section, **Forge** | `ci::Hub::open_url_for(dept)` then `orca::open_url`, as `ci_open` (D32) |

Left out: answering a petition (A7, D13: still a decision of its own), "open in Administratum" (A3), the animated
banner (O1–O3).

A4 has a narrow reach: only a session with a claude.ai URL (a cloud or desktop-app session) has something to open.
A session in another terminal, an IDE, OpenCode or Antigravity has no opener; its row stays read-only.

## Decisions

| | Decision |
|---|---|
| **D26** | **One route, a closed list.** `POST /orca/act` on the bridge listener, with the same checks as every `/orca/` route (loopback peer, no `Origin`, Host, secret) and a body of at most 1 KiB. The body is one of four shapes, internally tagged by `act`, unknown fields refused (`deny_unknown_fields`): `{"act":"vigil","arm":true}`, `{"act":"silence","on":true}`, `{"act":"open","session":"<id>"}`, `{"act":"ci","dept":"<name>"}`. Answers: 204 done, 400 a bad body, 403 actions off (D27), 404 an unknown session or department, 409 the act failed (`{"error": "<short text>"}`, masked). The protocol stays at 1 (as D25): it is a new route, and the panel shows buttons only when the summary says the app takes them. |
| **D27** | **Off until the user turns it on.** A switch in Settings > System > Orca plugin, **Allow actions from the Orca panel** (`adm.orcaActions`, `"1"` on, off by default, read at setup and after each `settings_save`, as `adm.mailbox`). The summary carries `actions`: the acts the app takes now (`["vigil","silence","open","ci"]`, or `[]` while off). The panel draws a button only for an act in that list, so an older app (no `actions`) or the switch off gives the panel of 0.2.0. The route answers 403 while off, whatever the panel shows. *Why:* until now the secret only read a summary and sent events; with A1 it can lead to a forced shutdown. |
| **D28** | **The app's own dispatcher, not the remote one.** `orcabridge::set_actor` takes one function, built in `main.rs` setup with the `AppHandle`, that runs an `Act`. The listener thread calls it after the route and the body check. It is not `remote::Backend`: that one leaves `open_session` out on purpose, and the LAN view must not gain A4 or A5. |
| **D29** | **Arming the Vigil takes two clicks.** The first click turns the button into **Confirm: shut down after the vigil** for 5 s; the second arms it. The pending state lives in the panel's model, which feeds `view()`, so a redraw keeps it and its end redraws (a state held only in the DOM would vanish on the next changed poll). Cancelling the Vigil and every other act take one click. |
| **D30** | **Silence is a mute beside the nightly window, in memory.** The UI owns quiet hours and pushes them (`set_quiet`); a write from Orca would be overwritten and drift from `settings.json`. So `quiet.rs` gains `SILENT_UNTIL` (ms): `silence(true, now)` sets it to now + 60 min (a second click moves nothing more than the clock), `silence(false, _)` clears it; `active()` is the window **or** `now < SILENT_UNTIL`. A restart drops it. The panel can lift the mute, never the window: the summary gives `quiet` (active now, as before) and `silencedUntil` (ms, or null). The main window shows it: the status entry `quiet` (`silenced until 14:30`) and the tray tooltip (`Administratum · silenced until 14:30`, after the waiting count when both). The tooltip is set when its text changes, so the mute's end updates it too. |
| **D31** | **A4 names a session, never a URL.** `Outside` gains `id`: the session id, only when the session has a valid claude.ai URL, else null (checked on both sides: 1–64 of `[A-Za-z0-9_.:-]`). *Was:* `id` always and an `open` flag; one field says both and sends fewer ids. The panel sends only the id. The app finds the session in the live roster and builds the target itself: `app:` when the card would (`Session.app`), else `web:`; `open_session` validates it as for a card click. An id not in the roster: 404. The session id is not a path; D22's sentinel test still covers every path field. |
| **D32** | **A5 copies the lamp, not the repository.** The summary gains `ci`: one entry per department's main lamp (`ci::Hub::lamps`), `{dept, state, failed}` only: no `cwd`, no branch, no sha (D22). `failed` (a job name) is masked and capped. Empty when CI watching is off and in demo. The lamps show whatever the switch (read only); a lamp is a button when `ci` is in `actions`: the app opens that department's checks page through `open_url_for`, which never takes a URL from the caller. |
| **D33** | **After an act, the panel waits for a newer summary.** `GET /orca/summary` serves what the poll loop built at its last tick, so an immediate re-read would show the old state. The panel marks the button busy, asks again at once (`poller.now()`), and keeps it busy until a summary whose `at` is later than the click arrives (one tick, about 1 s) or 5 s pass. A 403, 404 or 409 shows one line under the section (`could not open the checks page`) for 6 s or until the next click (*was:* until the next summary, which comes within a second: too short to read). The state lives in `src/panelacts.mjs`. |
| **D34** | **Plugin 0.3.0.** The manifest's version and `PLUGIN_VERSION` move to 0.3.0; no new capability (the worker sends the act to the app with the secret; Orca grants nothing more). Orca asks for a new approval because the files changed (F20), through Settings > System > Orca plugin as before. |

## Wire

`POST /orca/act`, body as D26, header `X-Adm-Bridge: <secret>`, `Content-Type: application/json`. Fixtures in
`orca-plugin/fixtures/protocol/`: `act-vigil.json`, `act-silence.json`, `act-open.json`, `act-ci.json`, parsed by
both sides; one bad body per rule (unknown `act`, extra field, bad id) refused by both.

The summary, new fields only:

```json
{
  "actions": ["vigil", "silence", "open", "ci"],
  "silencedUntil": 1765003600000,
  "outside": [{ "id": "session_01abc", "name": "…", "dept": "…", "agent": "claude", "status": "busy", "sinceMs": 0, "title": null }],
  "ci": [{ "dept": "Administratum", "state": "fail", "failed": "test (windows)" }]
}
```

`protocol.mjs` `summaryOf` checks each new field like the others (an unknown act dropped, a bad id or state nulled);
plugin 0.2.0 ignores them (it copies only the fields it knows).

## Risks

| | Risk | Answer |
|---|---|---|
| **R19** | A process that reads `settings.json` can arm a shutdown through the listener | It could already shut the PC down itself; the switch is off by default (D27) and the Vigil's own calm checks still run before the shutdown |
| **R20** | A double click acts twice | Every act is idempotent: arm an armed Vigil, silence a silenced app (moves the end), open a page twice (two tabs, harmless) |
| **R21** | The panel shows a stale button after the switch goes off | The route answers 403 at once; the next summary drops the buttons |
