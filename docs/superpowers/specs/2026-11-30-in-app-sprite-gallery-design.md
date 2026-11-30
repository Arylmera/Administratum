# In-app sprite gallery — design

## Intent

The sprite viewer (every sprite of every world, side by side, animated) was reachable from source only: serve the repo
root, open `tools/sprites.html`, or read the generated `docs/sprites/` pages on GitHub. A user of the installed app
could not see it. Goal: one click from the app shows every sprite of every world.

Non-goals: a new viewer, an editor, a phone entry. Anti-goal: anything that disturbs the running hall (the viewer
switches the global theme `T` once per world while it builds its cells).

## Constraints

- Tauri bundles `ui/` only (`frontendDist: ../ui`); nothing under `tools/` ships.
- The CSP is `script-src 'self'`: no inline script. Inline style is allowed.
- The main webview is guarded (`src-tauri/src/webguard.rs`): app origin only, every new window refused, no default
  context menu in release. No app manifest restricts commands, so every window on the app origin can call every app
  command: a new window needs the same guards.

## Approaches

| | Approach | Trade-off |
| --- | --- | --- |
| **O1 (picked)** | A second Tauri window, label `sprites`, built by a new command `open_sprites`, loading `sprites.html` | Own JS realm: the hall is untouched; a normal resizable window. Needs a Rust command and the guards. |
| O2 | Navigate the main window to `sprites.html`, with a Back button | The widget is 700×500, transparent, always on top; the hall stops while the gallery shows. |
| O3 | An overlay panel inside the hall | The viewer's `setTheme` loop and `loadAllArt` run in the hall's realm and change its theme state. |

## Design

1. **One viewer, in the bundle.** `tools/sprites.html` moves to `ui/sprites.html`; its module script goes to
   `ui/spriteview.js`, its error handler to `ui/spriteboot.js` (CSP). `tools/sprite_catalog.mjs` moves to
   `ui/spritecatalog.js`; `tools/sprite_sheet.mjs` and the tests import it from there. `tools/sprites.html` stays as a
   small redirect to `../ui/sprites.html` that keeps the `#C12` hash, so the source workflow
   (`python -m http.server 8123`) and old links still work.
2. **The window.** `open_sprites` focuses the `sprites` window when it is open, else builds it: decorated, resizable,
   in the taskbar, 1100×800. `webguard.rs` gets one shared `guard(builder)` that both windows go through.
   `capabilities/default.json` does not list `sprites`: it needs no `core:` permission.
3. **Entry point.** A host-only "Sprite gallery" button beside the Look picker (Settings → Appearance → World and
   lighting). The remote view cannot open a desktop window, so it never shows the button.
4. **Links.** In the app, the GitHub "discuss" and "new issue" links are not drawn (the guard refuses new windows). The
   source viewer keeps them.
5. **Added themes.** `themes.js` loads the packs in every app window, so an installed pack's themes show as extra
   columns after N. Their letters depend on what is installed on that machine.

## Calls made by the builder (reversible)

- Entry point in Settings, not the tray menu.
- Redirect kept at `tools/sprites.html` instead of a hard move.
- Pack themes shown (no code to hide them).
