# Vista phase 2: Green Code (matrix) layer art and landmarks

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` ("What a vista is", "Colours", "Restraint", Phase 2
D12-D20, D18, D19 row J). Pilot: `tools/vista_art/tier2.mjs`. Sibling: `tools/vista_art/cyber.mjs` (Green Code's base).
Guide: `docs/theme-packs.md` "The vista", "The sky", "Landmarks", "A window that paints its own scene".
Write set: `tools/vista_art/matrix.mjs`, `tools/vista39_art/matrix.mjs`, `ui/art/matrix/vista.*`,
`ui/art/matrix/vista39.*`, `ui/art/matrix/theme.json` (the `art` entries, `ink.vistaDay` / `vistaNight`,
`ink.windowVistaDay` / `windowVistaNight`), this plan.

## Tasks

1. Draw the green wireframe city in `tools/vista_art/matrix.mjs` (kit.mjs sizes and horizons). Each tower is a dark
   fill (`1`) under its wireframe: edge columns and the roof line in a brighter slot, floor and column grid lines in a
   dim one, so the extruded 3D facade (code 1 trim against the face colour) shows the grid too. `w` windows are code
   cells, whole 2x2 cells inside the grid. Glyph columns: short dashed vertical lines of `f` on a dark frame, few,
   never on a tower's bottom rows (trap 1). `far` two shades, outlines only; `mid` the city and the landmark, a
   monolithic data spire; `near` close wire towers; `low` a dim lattice floor in slot `5`.
2. `theme.json`: add `vista` and `vista39` to `art`; whole `ink.vistaDay` / `vistaNight` (a green-grey smog dusk by
   day, near black by night; `lit` a phosphor green, never red, under the flame at night; haze a step over slot 3);
   `ink.windowVistaDay` / `windowVistaNight` so the Neon Grid window's glass turns to this dusk. `windowVistaGlass`
   inherited from cyber unless a scene char still paints the city in the shots. Default `vista3d` (towers).
3. Sky: sparse stars only (distant data points, low density). No body.
4. Landmarks in `tools/vista39_art/matrix.mjs` (3): `spire` (the mid data spire in the round), `monolith` (a wide
   grid block), `relay` (a thin lattice mast). `node tools/vista39_art.mjs matrix`.
5. Prove each gate by its perturbation (throwaway mutator outside the repo, each reverted from git).
6. Look: `ui/sprites.html` (column J, VISTA and VISTA39 rows), `tools/preview.html` flat, 39°, 3D, day and night,
   beside the pilot; two passes. Shots: `%LOCALAPPDATA%\Temp\vista-p1\shots\matrix-*.png`.
7. Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once.

No new test: the existing gates walk every themed vista and vista39 once `matrix` lists them.

## Gates relied on, and their perturbations

| Gate | Where | Perturbation (reverted) |
|---|---|---|
| checkVista: slots, seam below the horizon, `f` at most 1.5 % | `node ui/art.test.mjs` | a `9` pixel in mid; a hole in near column 0 below the horizon; mid flooded with `f` past 1.5 % |
| 3D tower contract: seam columns clear, 2 clear columns, one base, one span per row | `node ui/art.test.mjs` `towersOf` | ink in mid column 0 above the horizon; a `.` inside a tower row |
| Windows whole 2x2 cells on the even grid | `node ui/art.test.mjs` | a stray `w` beside a cell |
| Landmarks 2..6, valid views | `node ui/art.test.mjs` (checkVista39) | the sheet cut to 1 landmark |
| Vista inks: keys, hex, lit not red, night lit under the flame, haze over slot 3, same extra slots | `node ui/theme.test.mjs` | a night lit brighter than the flame; a red lit; night haze darker than slot 3; slot 5 dropped from night |
| windowVista inks only known slots | `node ui/theme.test.mjs` (OPTIONAL_INK) | a `windowVistaDay` key `q` |

## As built

- **Layers** (`tools/vista_art/matrix.mjs`, seeded): `tower` (a base, 0-2 setbacks each under a cap line, then a flat
  roof, a pyramid point or a mast, sometimes a light `f` on its tip), painted as a wireframe: the block in `1`, its
  edge columns in a brighter slot, the roof and setback lines in `4`, a grid line every 4 px of the world and every 4
  rows in a dim slot (mid `2`, near `3`; far edges and caps only, in `2`). Code cells (`w`) are whole 2x2 cells inside a
  grid cell. Glyph columns: a dashed 1 px line of `f` (runs of 1-3) inside a grid column, the dark fill round it,
  rows above `hz - 12` (trap 1). The landmark, mid only: the data spire, an obelisk on a plinth stepped in five times
  to a pyramid point and a mast, its wires a step brighter (edges `4`, grid `3`), three glyph columns; the ordinary mid
  towers are capped 22 rows under it. `f` share: mid 0.1 %, near 0.04 %, far and low 0. `low`: a lattice floor in slot
  `5` (rows spaced wider toward the viewer, columns every 16 px, dashed in the distance), a few dashed data streaks in
  `2`, the feet of far towers. Sky: no body, stars at density 0.0008.
- **Inks** (`ui/art/matrix/theme.json`): day a green-grey smog dusk (sky `#0c1410` -> `#26352c`, haze `#323f37`, slots
  `#0a110c` `#172419` `#1f3326` `#2a4732`, slot 5 `#16291d`), lit `#7fe08a`; night near black (sky `#000201` ->
  `#070d09`, haze `#142019` a step over slot 3 `#0b1a10`), lit `#3fa052` (luma about 134, the flame `#f0a83c` about
  175). The window's glass under the vista: `windowVistaDay` u, v `#18241d`, g `#1f3a28`, x `#223028`;
  `windowVistaNight` u, v `#050a07`, g `#0b1a10`, x `#0a110c`. `windowVistaGlass` inherited from cyber (`WnoFaxg`),
  not set here. `vista3d` the default (towers). The style's `bands` do not touch these inks (resolved values equal
  the file's).
- **Landmarks** (`tools/vista39_art/matrix.mjs`, 3): `spire` (S, E: the mid spire in the round, glyph columns on its
  front and one on its side, code cells), `monolith` (S, E: a wide black block under a coarse 6 px wire grid, a
  stepped crown, two glyph columns on the front, one on the side, code cells one a grid cell at most, two columns
  clear of the glyphs: a free scatter read as noise in the viewer), `relay` (S, E: a square lattice mast tapering 14 ->
  6 px, a platform, an upper shaft and ring, a light on its tip). Names shared with other worlds' landmarks
  (`spire`, `monolith`, `relay`), so the sprite viewer adds no row. The monolith's first glyphs (40 rows) were 1.7 %
  of its ink: checkVista39 refused it; cut to 26 rows (1.0 %).
- **Visual passes** (served on 127.0.0.1:8317). Pass 1: the 39° corner day showed the wireframe city clearly; the
  sprite viewer showed the mid row as a flat band of towers at the cap; 3D day read strongly green, brighter in hue
  than Neon Grid. Pass 2: mid heights varied (aspect 2.2..7.2), day slots desaturated, stars sparser; seen 39° day and
  night, flat day and the flat margins at `scale=1` by night, 3D day at the saved camera and near level (two orbits),
  3D night, beside the pilot's 3D day and Neon Grid's 3D day and night. Pass 3 (a fresh origin, 127.0.0.1:8319,
  after an advisor review: are the views stale?): the sprite viewer's column J for every row (far, mid, near, low, and
  the three landmarks): the monolith's code cells, a free scatter, were reordered on its grid. A browser cache check:
  the page's fetches return the current files (`vista.png` 12747 bytes, the current haze); the 39° corner changes when
  mid is blanked (a throwaway perturbation, restored), so it reads the current file: the mid height change (2919 px,
  several towers 5 to 19 rows lower) sits behind the near layer in the corner and is too small to see there; it shows
  in the viewer. The art the viewer showed was stale once: the monolith after its regeneration, until the files were
  fetched with `cache: 'reload'`. Then 39° day and night, 3D day, flat day margins at `scale=1`, and the pilot in 39°
  day, flat day and 3D night.

## Proof

- `node tools/vista_art.mjs matrix`, `node tools/vista39_art.mjs matrix` (`matrix: 3 landmarks, 6 views, 73x328`); a
  second run leaves git clean.
- One file at a time: `node ui/art.test.mjs` -> `art ok`; `node ui/theme.test.mjs` -> `theme ok`;
  `node ui/sprites.test.mjs` -> `sprites ok`; `node ui/vista.test.mjs` -> `vista ok`; `node ui/vista39.test.mjs` ->
  `vista39: ok`; `node ui/vista3d.test.mjs` -> `vista3d: ok`; `node ui/vistaview.test.mjs` -> `vistaview: ok`.
- Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, in sequence: 63 passed, 0 failed.
- Perturbations (throwaway mutators outside the repo, `%LOCALAPPDATA%\Temp\vista-p1\matrix-perturb\`, each restored
  from git, tree clean after), each exit 1 on its gate: P1 a `9` in mid (`'9' is not a slot`); P2 a hole in near
  column 0 below the horizon (`seam`); P3 mid flooded with `f` (`6.4 % of its ink: at most 1.5 %`); P4 ink in mid
  column 0 above the horizon (`columns 0 and 543 clear`); P5 a `.` inside a mid tower row (`one span`); P6 a stray
  `w` (`a whole 2x2 cell`); P7 the landmarks cut to 1 (`1 landmarks, 2 to 6`); P8 night lit `#ffe0f0` (`dimmer than
  the theme's flame`); P9 day lit `#ff2e2e` (`is not red`); P10 night haze `#08100a` (`lighter than slot 3`); P11
  slot 5 dropped from night (`same extra slots`); P12 a `windowVistaDay` key `q` (`a slot of ink.windowDay`). P1-P3
  and P7 are refused by the generators first; the sheet was written past them to prove the art test's own red.
- Shots in `%LOCALAPPDATA%\Temp\vista-p1\shots\` (`matrix-*`). Sprite viewer: `matrix-sprites-far.jpg`,
  `matrix-sprites-mid-pass2.jpg`, `matrix-sprites-low.jpg`, `matrix-sprites-vista39-spire.jpg`,
  `matrix-sprites-vista39-monolith-before.jpg`, `matrix-sprites-vista39-monolith-after.png`,
  `matrix-sprites-vista39-relay.jpg`. 39°: `matrix-39-day-pass1-corner.png`, `matrix-39-day-pass2-corner.png`,
  `matrix-39-day-blankmid-proof.jpg` (mid blanked, the cache proof), `matrix-39-night-full.jpg`,
  `matrix-39-night-corner.png`, `matrix-39-night-pass2.jpg`, `matrix-glass-39-night.png`. Flat: `matrix-flat-day.jpg`,
  `matrix-glass-flat-day.png`, `matrix-flat-scale1-night.jpg`, `matrix-flat-margin-left-night.png`,
  `matrix-flat-margin-left-day.png`, `matrix-flat-margin-right-day.png`. 3D: `matrix-3d-day-pass1.jpg`,
  `matrix-3d-day-pass2.jpg`, `matrix-3d-night.jpg`, `matrix-3d-day-level.jpg`, `matrix-3d-day-level-orbit1.jpg`,
  `matrix-3d-day-level-orbit2.jpg`. Pilot: `matrix-pilot-39-day-corner.png`, `matrix-pilot-flat-day.jpg`,
  `matrix-pilot-3d-day.jpg`, `matrix-pilot-3d-night.jpg`.
- Not looked at, or not certain: each landmark singled out in 3D (in two near-level orbits a tall dark shaft and a
  lit mast tip showed, but I could not tell them from the tower field's own towers; the views are seen in the
  viewer); the window glass after pass 1 (its inks did not change since). Beside the pilot, the 39° corner carries
  more line contrast (the wireframe is the world's look) but stays dark.

## Deltas from the spec and brief

- **The window's scene, not fully glass.** Under the vista the glass takes this dusk (`windowVista*`) and the
  inherited `windowVistaGlass` turns the painted city to glass. What remains in `WINDOW_TALL` (cyber's walls art):
  scattered `l` and `m` dots in the panes (the same chars draw the frame's inner line and the mullions), and the `c`
  dots (also the sill row): turning them to glass would turn the frame too. In Green Code they read as falling code on the glass;
  brightest at night in the lower panes. Fix, if wanted: cyber's walls art (shared by five themes) or a mechanism.
- **The sprite viewer** paints `f` and slot `5` from the theme's `px` (the Neon Grid worker's note): the VISTA cells
  show the glyphs orange; in the app they are this ink's `lit` green.
- A wireframe that stays a "solid" tower: the tower contract needs one span a row, so each tower is a dark block under
  its wires (no see-through frames); in 3D the wires read as face colour on the dark trim.
