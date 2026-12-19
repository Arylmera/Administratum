# Vista art: Darwin (wave 2, column N)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` (D18, D19 row N: a volcanic coast, jungle, a sail offshore;
D21: Darwin gets the `terrain` 3D mode later). Base: `vista-p1` at 6a6cd88. Write set: `tools/vista_art/darwin.mjs`,
`tools/vista39_art/darwin.mjs`, `ui/art/darwin/vista.*`, `ui/art/darwin/vista39.*`, `ui/art/darwin/theme.json` (art
list, vista inks, `vista3d`, windowVista inks), this file.

## Tasks

1. **Layers** (`tools/vista_art/darwin.mjs`, `node tools/vista_art.mjs darwin`): a wild volcanic coast at dusk.
   - `far`: distant islands and headlands, a second, older cone; two shades, no window.
   - `mid`: the main landmark, the volcano: a broad cone, a notched crater with a small glow (`f`) and a smoke plume
     (`s`); jungle ridges on its flanks; a sailing ship on the horizon line, a stern lantern (one 2x2 `w`).
   - `near`: sea cliffs under a jungle canopy, palms and a great tree, sea stacks standing in the surf.
   - `low`: the sea, two shades.
   - Sky: a thin low moon (slots 5, 6), el 8 to 15 so it shows in 3D.
   - Relief for the coming `terrain` mode: far, mid and near solid and 4-connected (no pixel joined to the rest by a
     corner only, no floating part; `s` excepted, it is clear in 3D). Checked by a throwaway flood fill.
2. **Inks** (`ui/art/darwin/theme.json`, whole `vistaDay` / `vistaNight`): a dark ash-and-moss dusk by day, near black
   by night; `lit` a dull orange, dimmer than the flame `#f0a840` at night, never red; haze lighter than slot 3.
   `vista3d: "none"` for now (the switch to `"terrain"` comes after that mechanism lands). `vista`, `vista39` in `art`.
3. **The window.** Darwin's `WINDOW` paints an English garden (blue sky `u`, lawn `v`, sun `g`, halo `h`, haze `x`,
   trees `c` / `C`). Set `ink.windowVistaDay` / `windowVistaNight` so the glass turns to the vista's dusk.
4. **Landmarks** (`tools/vista39_art/darwin.mjs`, `node tools/vista39_art.mjs darwin`): 3, a sea stack with a ruined
   tower, a sailing ship, a great tree.
5. **Visual check**: `ui/sprites.html` column N (VISTA, VISTA39 rows), `tools/preview.html` flat, 39° and 3D, day and
   night, against Ordo Administratum. Two passes at least. Shots under
   `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\darwin-*.png`.

## Gates and their perturbations

| Gate | Command | Perturbation (expect red, then revert) |
|---|---|---|
| Seam rule (checkVista) | `node tools/vista_art.mjs darwin` | Clear `low` column 0 at one row |
| 2x2 windows on the even grid | `node ui/art.test.mjs` | The ship's lantern shifted one px off the grid |
| `f` restraint (checkVista) | `node tools/vista_art.mjs darwin` | A large `f` block on the crater |
| Sky body no brighter than lit, not red | `node tools/vista_art.mjs darwin` | Slot 5 of the night ink made white |
| checkVista39 (sizes, views) | `node tools/vista39_art.mjs darwin` | `E` view one row taller than `S` |
| Vista inks (night lit < flame, not red, haze > slot 3) | `node ui/theme.test.mjs` | Night `lit` brighter than the flame |
| vista3d "none" skips the tower contract | `node ui/art.test.mjs` | Remove `vista3d` (expect the tower contract red) |
| Relief, 0 floating pixels (throwaway, not committed) | flood fill from the bottom row | One pixel drawn alone in the sky of `near` |

At the end: every `ui/*.test.mjs` and `orca-plugin/*.test.mjs`, once, with the count.
