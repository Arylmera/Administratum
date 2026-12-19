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

## As built

- **Layers** (`tools/vista_art/darwin.mjs`). `far`: low islands and headlands, an old cone with its top broken flat,
  the sea below with long glints; two shades. `mid`: the landmark, the volcano (92 rows over the horizon, base half
  width 150): the west flank lit, the east in shadow, dithered across the ridge line, gullies drawn down both flanks;
  jungle ridges and crowns below about 30 rows; a crater dip between two rims, its floor 9 `f` pixels on a dark row
  (well under 1.5 %); a plume (`s`) leaning east and thinning as it rises. Open water around a square-rigged ship
  (three masts, tiers of sails with a gap under each yard, a jib on the forestay), standing on the horizon; two stern
  windows (the only `w`). `near`: a jungle headland across the seam (west wall lit, east wall in shadow), a canopy of
  uneven crowns with a few emergent trees, a great umbrella tree, palms leaning over the cliff edges, a rocky islet
  with two palms, four eroded sea stacks (tapered, rough sides, broken strata, a wave-cut notch, a rounded top).
  `low`: the sea, swells longer and further apart toward the bottom.
- **Relief, for the coming terrain mode (spec D21).** `vista3d` stays `"none"` in this task (coordinator). Every line
  is 4-connected; a throwaway flood fill from the bottom row (x wrapping, `s` clear) finds 0 floating pixels in far,
  mid and near. The switch to `"terrain"` and its 3D look come after that mechanism lands.
- **Sky.** `sky moon`: a thin crescent (radius 12) in slot 5, its inner edge and a sparse earthshine in slot 6. Anchor
  x 0.9, up 104 (moved off the volcano's plume after pass 1), az 110, el 12. No stars.
- **Inks.** Day: an ash-and-moss dusk (sky `#1f1b1d` -> `#4a3a2e`, haze `#3c3530`), lit `#c07c3a`. Night: near black
  (sky `#030304` -> `#0e0c0c`, haze `#191714`), lit `#7e5228` (luma about 88; the flame `#f0a840` about 176).
- **The window.** Darwin's `WINDOW` paints an English garden; `ink.windowVistaDay` / `windowVistaNight` cover all its
  scene slots (`u h g x v c C`) with the vista's dusk and dark. `windowDay` / `windowNight` unchanged.
- **Landmarks** (`vista39`): `ship` (90 x 64: S the broadside, E the bow, T a hull pointed at the bow and square at the
  stern; sails edge on in E, so they carve as thin slabs), `stack` (40 x 108: a stratified pillar, a ruined round
  watchtower with a broken crown and one window; T an ellipse), `tree` (88 x 92: buttressed trunk, a three-tier
  umbrella crown; T an ellipse).

## Proofs

| Code | Perturbation | Result |
|---|---|---|
| P1 | `low` column 0 cleared at row 10 | `vista_art.mjs darwin` exit 1: "'low': seam: below the horizon, column 0 is solid at rows [...]" |
| P2 | the stern windows 1 px off the grid | `art.test.mjs` exit 1: "darwin vista mid: the window at 513,104 is a whole 2x2 cell on the even grid" |
| P3 | a 120 x 40 `f` block on `mid` | `vista_art.mjs` exit 1: "'mid': 4809 'f' pixels, 15.0 % of its ink: at most 1.5 %" |
| P4 | night slot 5 white | `vista_art.mjs` exit 1: "'sky moon': slot '5', hazed, is brighter than the ink's lit or red" |
| P5 | `stack E` one row taller | `vista39_art.mjs` exit 1: "'stack E' is 109 rows, not S's height 108" |
| P6 | night lit `#f8d8a0` | `theme.test.mjs` exit 1: "at night a lit vista window is dimmer than the theme's flame" |
| P7 | `vista3d` removed | `art.test.mjs` exit 1: "darwin vista far: columns 0 and 415 clear above the horizon" |
| P8 | night haze `#0a0a09` | `theme.test.mjs` exit 1: "darwin: ink.vistaNight.haze #0a0a09 lighter than slot 3 #10130e" |
| R1 | one lone pixel at near 300,5 | the throwaway relief check exit 1: "near: 1 floating 300,5" |

Each reverted, then green. Last run: every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, 63 pass, 0 fail.

## Seen

Served on 127.0.0.1:8147. `ui/sprites.html` N245-N248 and the landmark rows (pass 1: the volcano's hard vertical
shading seams dithered away, gullies drawn instead of a column pattern, the ship's merged sails split into tiers, the
lit cliff face swapped to the west wall; the ship's plan fixed at the stern). `tools/preview.html` darwin: 39° day and
night (pass 1: the headland lowered and rounded so the volcano shows, the moon moved off the plume; pass 2: the sea
stacks read as chimneys, redrawn eroded; the canopy made uneven), flat day and night (the window glass), the pilot 39°
day beside it, 3D day (the first view: the ship under the hall, in the haze; at the horizon after a tilt: the ship
and the stack stand on the sea; the hall floats over sky, sea and smog, as `none` draws it) and 3D night (near black,
the hall's own lights only). The pilot in the same views: flat day, 39° day and night, 3D day and night. Shots, under
`C:\Users\guill\AppData\Local\Temp\vista-p1\shots\`: `darwin-39-day`, `darwin-39-night`, `darwin-flat-day-window`,
`darwin-flat-night-window`, `darwin-3d-day-first-view`, `darwin-3d-day-horizon-ship`, `darwin-3d-night`,
`darwin-sprites-vista`, `darwin-sprites-vista39`, `darwin-pilot-tier2-{flat-day,39-day,39-night,3d-day,3d-night}`.

Deleted later (wave 3, by the terrain worker's shot cleanup, a pattern `darwin-3d*.jpg`; not recoverable):
`darwin-3d-day-first-view`, `darwin-3d-day-horizon-ship`, `darwin-3d-night`.

Not seen: the tree in 3D (never in frame in the orbits tried), the moon in 3D (one search to the east, not found), the
vista in the flat view's margins (the hall fills the viewport; `scale=0.5` did not free them), the ship's plan fix in 3D.

## Deltas from the spec

- No stars: optional; a dusk under volcanic haze.
- The sail stands in `mid` and is also a landmark (`ship`), so it shows in 2D and 3D alike.

## Open questions

- **Q1.** The `tree` landmark never came into frame in 3D: the app places landmarks by name order (ship, stack, tree),
  and the tree may stand under or behind the hall at the first view. Rename it to move it, or leave placement to the
  terrain mode?
- **Q2.** The sprite viewer paints the plume (`s`) a light tan, much brighter than the faint haze plume the app draws in
  39° and the window. If the viewer should show `s` as the app does, that is a viewer change (outside this write set).
- **Q3.** Under `none` the 3D view is sky, sea and smog with three landmarks; the coast itself shows only once
  `vista3d` switches to `"terrain"` (spec D21), after that mechanism lands.

## Terrain (wave 3, spec D21)

Base: `vista-p1` at dbfcdd7 (the terrain mechanism, plan `2026-12-19-vista-terrain.md`). Branch
`Arylmera/vista7-terr`. Write set: `ui/art/darwin/theme.json` (vista3d, vista inks), `tools/vista_art/darwin.mjs`,
`tools/vista39_art/darwin.mjs`, `ui/art/darwin/vista.*`, `vista39.*`, this file.

### Tasks

1. `"vista3d": "terrain"` in `ui/art/darwin/theme.json`.
2. Look in 3D: day and night, default pitch, zoomed out, low pitch, orbiting; each landmark aimed at by `yaw3d`
   (its azimuth from `landmarksOf`, less pi); beside Arcane Tower and the pilot. Answer Q1 (the tree in 3D).
3. Fix in the art only: landmarks on plateaus (a ship on a hill top), the volcano's `f` glow and `s` plume in 3D, the
   relief's roofs and the sea level.
4. Two passes at least; shots `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\darwin-3d-*`.

### Gates and their perturbations

| Gate | Command | Perturbation (expect red, then revert) |
|---|---|---|
| Terrain skips the tower contract | `node ui/art.test.mjs` | `vista3d` back to `"towers"` |
| checkVista (seam, `f` share, sky body) | `node tools/vista_art.mjs darwin` | a large `f` block on `mid` |
| checkVista39 (sizes, views) | `node tools/vista39_art.mjs darwin` | a new landmark's `E` view one row taller than `S` |
| 2 to 6 landmarks | `node ui/art.test.mjs` | the landmarks cut to one |
| Lit relief faces and roofs (throwaway probe) | `probe/terr.mjs darwin` | the summit glow moved under a clear gap |

### As built (terrain)

- `"vista3d": "terrain"` (02b7070). Green jungle relief under a brown dusk; the volcano's tall cones among it.
- **The ship on a hill (fixed).** Under terrain every landmark is lifted onto a plateau of the mid ring, so the ship
  stood on a hill top in front of the default camera (shot `darwin-3d-day-ship-on-hill-pass0`). The `ship` landmark is
  gone; the ship still sails in the mid layer (2D).
- **Q1, the tree (answered).** Landmarks stand in name order from the default camera's azimuth (`azimuthOf`, n = 3:
  the first in front). The tree is now `banyan`, first: it stands in front of the default view (aimed at by
  `yaw3d=0.55`, the default). Placement printed by a throwaway probe from `landmarksOf`.
- **The volcano's glow in 3D.** The crater's `f` is never the top of a column a relief cell picks (the rims stand
  higher), so the relief shows no glow (probe: 0 lit faces). A new landmark, `cone` (84 x 40, S x E x an elliptic T): a
  cinder cone with gullies and a notched crater, 6 `f` pixels on the vent floor, under the rims. In 3D it is a dim cone
  in the haze with a small amber vent, by day and by night (shot `darwin-3d-night-cone-glow-zoom-pass1`).
- **The plume.** `s` is clear in 3D by design (`vista3d.js` CLEAR, test F/S): no plume in 3D. Not an art matter.
- **Sea level.** The relief covers the band; the cloud sea shows under the rings as in Arcane Tower. No change.
- Inks, sky and the layers' pixels unchanged (header comment only).

### Proofs (terrain)

| Perturbation | Result |
|---|---|
| `vista3d` back to `"towers"` | `art.test.mjs` exit 1: "darwin vista far: columns 0 and 415 clear above the horizon" |
| `cone E` one row taller | `vista39_art.mjs darwin` exit 1: "'cone E' is 41 rows, not S's height 40" |
| the landmarks cut to `stack` only | `art.test.mjs` exit 1: "darwin/vista39: 1 landmarks, 2 to 6" |

The planned "summit glow" probe row was dropped: the glow went into a landmark, not the relief. Each reverted. Last
run: every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, one at a time: 63 pass, 0 fail.

### Seen (terrain)

`tools/preview.html` on 127.0.0.1:8167, `view=3d`: default pitch, zoomed out, low pitch, orbiting, day and night; each
landmark aimed at by `yaw3d`; the pilot and Arcane Tower at the same yaw and pitch; the 39° view at night;
`ui/sprites.html` VISTA39.cone (N column). Shots `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\darwin-*-pass0/1.png`.

### Deltas (terrain)

- 3 landmarks: banyan, cone, stack (was ship, stack, tree). D19 row N's sail stays in 2D only.
- The sprite catalogue's VISTA39 rows change (ship and tree out, banyan and cone in): cell refs after them shift; the
  galleries are the coordinator's to regenerate.
