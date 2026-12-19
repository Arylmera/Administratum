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
   haze lighter than slot 3. Checked on the resolved inks (`ui/theme.test.mjs` reads them resolved).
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

## As built

- **Layers** (`tools/vista_art/corpo.mjs`). `far`: thin glass towers with flat, mast and crown tops, two shades.
  `mid`: setback towers under chrome cornices with masts, helipads, crowns, plant rooms, roof gardens and a few
  rooftop logos; the landmark, the rival's tower (30 px, the tallest), ribbed, two setbacks, a dark crown band with a
  6 px logo (`f`), a crown of chrome fins stepping in, a needle. `near`: short wide roofs just above the horizon
  (helipad decks on a stem, roof gardens, louvred plant rooms with fan cowls, masts, a crown, rooftop logos on a dark
  plinth); each tower's lowest 10 rows a plain shaft. Windows: ribbon or punched, 2x2 cells on the even grid. `low`:
  the smog with sinking shafts. No sky body, no stars.
- **Inks.** Day: warm graphite under a brown-copper dusk (sky `#181415` -> `#4a3b33`, haze `#3d3431`), lit a pale
  warm white `#c4bba8`. Night: near black, lit `#8a8272` (dimmer than the flame `#f0a83c`). The resolved inks equal the
  written ones (printed).
- **The window.** `windowVistaDay` / `windowVistaNight` set `u v g x` to the dusk glass (`#352d2a`, `#0e0c0c`): the
  Neon Grid sky, painted towers and neon go dark and the vista's silhouette shows in the glass.
- **Landmarks** (`tools/vista39_art/corpo.mjs`): `rival` (40x40x156), `helipad` (a deck on a stepped corbel, edge
  lights; struts drawn in S and E carved as plates along the faces, seen in a hull slice, so they were replaced), `mast` (a lattice antenna to a beacon, a name board). No T plan (it would open the roofs the camera sees).

### Perturbation proofs (each reverted, the tree clean after)

| # | Perturbation | Result |
|---|---|---|
| P1 | `low` row 10, column 0 cleared | `vista_art.mjs` exit 1: "'low': seam: ... the tiled layer shows a cut" |
| P2 | a 60x20 `f` block on `near` (a 40x12 one, 480 px, stayed under 1.5 %) | exit 1: "'near': 1208 'f' pixels, 3.5 % of its ink: at most 1.5 %" |
| P3 | one px cleared in a `near` roof row | `art.test.mjs`: "corpo vista near: the tower at x 21..54, row 110: one span" |
| P4 | one `w` off the even grid on `mid` | `art.test.mjs`: "corpo vista mid: the window at 168,60 is a whole 2x2 cell on the even grid" |
| P5 | `mast E` one row taller | `vista39_art.mjs`: "'mast E' is 153 rows, not S's height 152" |
| P6 | night haze `#0a0909` | `theme.test.mjs`: "corpo: ink.vistaNight.haze #0a0909 lighter than slot 3 #100f0f" |

### Seen in the browser

`ui/sprites.html` column H (VISTA mid and near, VISTA39 rival, helipad, mast); `tools/preview.html` flat day and night
(the windows), 2.5D day and night (the corner) beside the pilot 2.5D day, 3D day (default and low pitch, two bearings)
and 3D night; each landmark framed in 3D at its bearing (yaw 0.55 helipad, 2.64 mast, 4.74 rival; `ui/vista3d.js`
`landmarksOf`), the rival also at night. Pass 1 found `near` too plain (flat boxes) and the 3D logo the brightest thing: the roofs got plant
rooms, bigger pads, gardens and crowns; the mid logo went from 8 to 6 px. Shots:
`C:\Users\guill\AppData\Local\Temp\vista-p1\shots\corpo-*`. Not seen: the margins round the hall (the preview's hall
fills the window at first; seen later, after the merges, with the hall drawn smaller: the dusk skyline), the rival's
crown fins whole in 3D (above the frame at the lowest pitch). After merging vista-p1 (cyber's `windowVistaGlass`
`WnoFaxg`), the tall windows are dusk glass over their whole height with the vista behind, day and night.

### Open

- `WINDOW_TALL`'s lower half paints its city in `px` chars, which `windowVistaDay` / `windowVistaNight` cannot reach.
  The mechanism `ink.windowVistaGlass` (vista-p1 255b0ec) turns them to glass; the Neon Grid worker sets it in
  `ui/art/cyber/theme.json` and corpo, a style of cyber, inherits it. Not set in corpo (the coordinator's call).
  Seen merged: the city is gone. Scattered `l` specks (rain) stay light on the glass, day and night; `l` also draws
  the frame's inner column, so listing it would recolour the frame. A cyber-side call, left open.
- The pool reuses the mid layer's rival tower across the 3D field (as tier2's cathedral), so its logo shows several times.

### Deltas from the spec

- No sky body and no stars (D19 asks neither; the smog hides them).
- No `T` plan on any landmark: a plan would open the roofs the 3D camera looks down on.
- 3 landmarks (the brief's 2 to 3).
- The tall window's lower half reconciled only through cyber's `windowVistaGlass`, not in corpo.
- The 3D field repeats the mid layer's rival tower and its lit logo, as it repeats tier2's cathedral.
