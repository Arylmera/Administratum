# Vista art: Corpo Tower (wave 2, column H)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` (D12, D15, D16, D18, D19 row H: skyscraper roofs seen from
above, corporate signs; "Restraint"). Base: `vista-p1` at 6a6cd88. Write set: `tools/vista_art/corpo.mjs`,
`tools/vista39_art/corpo.mjs`, `ui/art/corpo/vista.*`, `ui/art/corpo/vista39.*`, `ui/art/corpo/theme.json` (art list,
vista inks, windowVista inks), this file.

## Tasks

1. **Layers** (`tools/vista_art/corpo.mjs`, `node tools/vista_art.mjs corpo`): the hall is high in a corporate tower,
   so the vista is the tops of other towers. Default `vista3d` (towers): the tower contract applies.
   - `far`: a dense skyline of thin glass towers lost in the smog, two shades, no window.
   - `mid`: setback towers with crowns, antenna masts, a helipad deck; the landmark, a rival corporation's tower,
     the tallest, under a crown of fins (the gaps drawn as a darker parting inside one span: one span a row) with a
     small logo sign (`f`).
   - `near`: short, wide roofs just above the horizon (seen from above): helipads (a cantilevered deck with a dark
     H mark), a roof garden (a canopy row with darker partings, one span), rooftop plant boxes, antenna crowns, a few
     small logo signs (`f`, each on a dark row, narrower than its tier, never at a tower's foot).
   - `low`: the smog below the roofs, the lower shafts sinking into it, two shades.
   - No sky body, no stars: the smog hides them.
2. **Inks** (`ui/art/corpo/theme.json`, whole `vistaDay` / `vistaNight`): a smoggy dusk of warm graphite by day,
   near black by night; slot 4 a chrome edge; `lit` a pale cold white, dimmer than the flame at night, never red;
   haze lighter than slot 3. Checked on the resolved inks (corpo's hue `bands` recolour its inks).
3. **The window.** Corpo uses the Neon Grid `WINDOW` / `WINDOW_TALL` (`u` sky, `v` painted towers, `g` neon, `x`
   cyan). Set `ink.windowVistaDay` / `windowVistaNight` to the vista's dusk so the glass lets the vista through.
   `windowDay` / `windowNight` stay.
4. **Landmarks** (`tools/vista39_art/corpo.mjs`, `node tools/vista39_art.mjs corpo`): 3 — the rival's crown tower,
   a helipad tower, an antenna mast tower. `vista`, `vista39` added to `art`.
5. **Visual check**: `ui/sprites.html` column H (VISTA, VISTA39 rows), `tools/preview.html` flat, 39° and 3D, day and
   night, against Ordo Administratum. Two passes at least. Shots under
   `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\corpo-*.png`.

## Gates and their perturbations

| Gate | Command | Perturbation (expect red, then revert) |
|---|---|---|
| Seam rule (checkVista) | `node tools/vista_art.mjs corpo` | Clear `low` column 0 at one row |
| `f` restraint (checkVista) | `node tools/vista_art.mjs corpo` | A large sign block on `near` |
| Tower contract (one span a row, 2 clear columns, columns 0 and W-1 clear) | `node ui/art.test.mjs` | A gap in one row of a `near` roof |
| 2x2 windows on the even grid | `node ui/art.test.mjs` | One window shifted one px off the grid |
| checkVista39 (sizes, views) | `node tools/vista39_art.mjs corpo` | `E` view one row taller than `S` |
| Vista inks (night lit < flame, not red, haze > slot 3) | `node ui/theme.test.mjs` | Night `haze` darker than slot 3 |

At the end: every `ui/*.test.mjs` and `orca-plugin/*.test.mjs`, once, with the count.
