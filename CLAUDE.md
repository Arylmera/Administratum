# Administratum — notes for Claude

Developer guide: `docs/DEVELOPMENT.md` (architecture, modules, tests, build, release). Docs index: `docs/README.md`.

## Working on sprites, animations, characters

Whenever a task touches the art (sprites, room tiles, characters, animations, a theme's palette or its own art),
open the live sprite viewer first and keep it open, so the discussion is about what is actually drawn:

1. Serve the repo root in the background: `python -m http.server 8123` (skip if port 8123 already answers).
2. Open `http://localhost:8123/ui/sprites.html` in the browser (Claude in Chrome); filter, zoom, screenshot.
3. After editing an art file, reload the page and look again before calling it done.

References the user may give:
- **Cell refs** like `C12`: column = theme in `THEMES` order (A Ordo Administratum, B Ordo Machinum, C Ordo Xenos,
  D Ordo Malleus, E Ordo Hereticus, F Neon Grid, G Orbital Station, H Corpo Tower,
  I Rain City, J Green Code, K Sunset Drive, L Arcane Tower, M Vault 111, N Darwin), row = sprite number (the same sprite in every column; one a world never draws is an empty "not in this world" cell). `node tools/sprite_sheet.mjs --list` prints the key;
  `sprites.html#C12` jumps to and outlines the cell.
- **Sprite ids** like `SCRIBE.high.left`, `WINDOW.night`, `ROOM.floor` (the viewer and `docs/sprites/` galleries).

Where things live:
- Art: `ui/art/<family>.png` + `.json` (frames, anchors, tile fill rules), drawn in the key palette
  `ui/art/key.gpl` (one char per colour slot). A theme's own art: `ui/art/<theme>/<family>.*`, holding only the
  frames it redraws, listed in the theme's `art` in `ui/art/<theme>/theme.json`.
- Colours per theme: `ui/theme.js` (Ordo Administratum, `BASE`) and `ui/art/<theme>/theme.json` (the list:
  `ui/art/themes.json`; loader `ui/themes.js`, format and check `ui/themepack.js`).
- Theme packs (themes from outside, `docs/theme-packs.md`): loaded by `ui/themes.js` `loadPacks`, scoped and checked
  by `ui/themepack.js` (`scoped`, `checkTheme` with `LOCKED`), their sheets' shape by `ui/artcheck.js`; the author's
  check `node tools/theme_pack.mjs check <folder>`; the backend side `src-tauri/src/packs.rs`.
- Sprite list shared by the viewer and the gallery: `ui/spritecatalog.js`. The viewer `ui/sprites.html` ships with the app too (Settings > Appearance > Sprite gallery).
- To read a sprite as text rows: `node -e "import('./ui/sprites.js').then(m => console.log(m.MAPS.SHELF.join('\n')))"`.
- After an art change: run `node ui/art.test.mjs` and `node ui/sprites.test.mjs`, then regenerate the committed
  galleries with `node tools/sprite_sheet.mjs` (and `--theme <id>` for each theme with its own art: every theme under `ui/art/<theme>/`, see `docs/sprites/`),
  and the Orca panel's banners (one per theme) with `node tools/orca_banner.mjs` (`orca-plugin/banner.test.mjs` fails while one is stale).
- Discussion: one GitHub issue per family (Sprite board #3); design note
  `docs/superpowers/specs/2026-10-06-sprite-themes-design.md`.

## Talking to the running app

`node tools/adm.mjs status | vigil arm|cancel | chronicle [day] | days`: the running app over its local remote API
(needs the remote view on; `vigil` needs remote actions). Use it instead of CDP. It deliberately cannot answer
petitions: never approve a permission prompt on the user's behalf.
