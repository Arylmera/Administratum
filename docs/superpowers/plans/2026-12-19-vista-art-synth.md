# Vista art: Sunset Drive (wave 2, column K)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` (D12, D15, D18, D19 row K: a striped setting sun, wireframe
mountains, palms; all dark). Base: `vista-p1` at dbfcdd7 (contains 6f8d75f). Write set: `tools/vista_art/synth.mjs`,
`tools/vista39_art/synth.mjs`, `ui/art/synth/vista.*`, `ui/art/synth/vista39.*`, `ui/art/synth/theme.json` (art list,
vista inks, windowVista inks), this file.

## Tasks

1. **Layers** (`tools/vista_art/synth.mjs`, `node tools/vista_art.mjs synth`).
   - `far`: wireframe mountains: separate peaks, each quasi-concave (one span per row, so in 3D a stepped spire), 2
     clear columns apart; body slot `1`, the wire (ridge edges, contour rows, a few spurs) in the dim magenta slot `5`.
   - `mid`: low city blocks (2x2 windows), palm silhouettes (a leaning trunk under a crown whose every row is one span),
     the landmark: a tall hotel with a rooftop sign (`f` letters inside a dark board, not on the tower's bottom rows).
   - `near`: big palms, low motel and diner blocks, street lamps whose lamp `f` sits inside the arm's row.
   - `low`: the road toward the horizon: one per tile, widening downward, a centre line of dashes, its edges and a
     perspective grid in slot `5`; no line reaches the seam.
   - Sky: the striped sun (`sky sun`, slots `6` top, `7` bottom, the stripes in its lower half clear), low: `el` 8-12,
     `up` so its lower half sinks behind the mountains; sparse stars.
2. **Inks** (`ui/art/synth/theme.json`, whole `vistaDay` / `vistaNight`, slots 1-7): a violet-rose smog dusk by day,
   near black by night; `lit` a neon pink (not red: g at least 0.55 r), the night one under the flame; haze lighter
   than slot 3. `vista`, `vista39` added to `art`. `vista3d` stays the default (towers).
3. **The window.** `ink.windowVistaDay` / `windowVistaNight` (`u v g x`) to the vista's dusk; `windowVistaGlass`
   inherited from cyber (set only if a char still paints the city in the shots).
4. **Landmarks** (`tools/vista39_art/synth.mjs`, `node tools/vista39_art.mjs synth`): 3 — `hotel` (the mid landmark in
   the round, rooftop sign), `pylon` (a roadside sign tower: a shaft and a lit sign box), `deco` (a stepped tower with a
   needle).
5. **Look**: `ui/sprites.html` column K (VISTA, VISTA39 rows), `tools/preview.html` flat, 39° and 3D, day and night,
   beside the pilot. Two passes. Shots `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\synth-*.png`.
6. Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, with the count.

## Gates and their perturbations

| Gate | Command | Perturbation (expect red, then revert) |
|---|---|---|
| Seam rule (checkVista) | `node ui/art.test.mjs` | `low` column 0 cleared at one row |
| `f` restraint (checkVista) | `node ui/art.test.mjs` | `mid` flooded with `f` past 1.5 % |
| Sky body dark and not red (checkVista) | `node ui/art.test.mjs` | day slot 6 `#ffffff` |
| Tower contract (3D) | `node ui/art.test.mjs` | a `.` inside a mid shape's row (as run, it landed in the hotel); ink in `far` column 0 above the horizon |
| 2x2 windows on the even grid | `node ui/art.test.mjs` | one stray `w` |
| checkVista39 | `node ui/art.test.mjs` | the sheet cut to 1 landmark |
| Vista inks (lit not red, night lit < flame, haze > slot 3, same extra slots) | `node ui/theme.test.mjs` | night lit `#ffe0f0`; day lit `#e02080`; night haze under slot 3; slot 7 dropped at night |
| windowVista slots are the window's own | `node ui/theme.test.mjs` | a slot `q` in `windowVistaDay` |

The generators run checkVista / checkVista39 before writing: a perturbation of the art is written past them (a
throwaway script outside the repo edits the sheet), so the art test's own red is seen; each restored from git.

## As built

- **Layers** (`tools/vista_art/synth.mjs`, seeded). Each shape is drawn in a small `Shape` grid that checks the 3D
  contract itself (one span per row) before it is laid on the horizon. `far`: wireframe mountains, each one peak whose
  column heights rise by random steps to the summit and fall after it (so every row is one span: in 3D a stepped
  spire), 2 to 6 clear columns apart; body `1`, the wire in `5` (the ridge, dotted contours every 7 rows, 2 to 4 spurs
  from the summit). `mid`: low blocks (lit left edge, dark right edge, a cap, a rooftop box), palms (a 2 px trunk
  leaning on a curve, a crown of alternating long and short rows, midribs in `2`), the landmark hotel (a podium, a
  banded shaft, a setback crown, a rooftop sign board with a row of lit dots, a mast with a tip light, a vertical sign
  on the shaft inset on a dark frame, rows 40-62, far above the podium). `near`: big palms (3-4 px trunks, crowns 28-38
  wide), street lamps (the lamp `f` inside the arm's row, never under it), diners with a pole sign, motel blocks;
  window odds lower than mid. `low`: the road once a tile, widening toward the viewer, its edges and a perspective grid
  (rows spaced wider toward the viewer, rays from the vanishing point that stop 8 px short of the seam) in `5`, the
  centre dashes in `4`. `f` share: mid and near well under 1.5 % (the generator's checkVista passes).
- **The sky.** `sky sun` (57 x 57): slot `6` above, slot `7` below, cut by clear bands thickening toward its foot;
  anchor `x 0.58, up 30` (its foot behind the mountains), `az 330, el 12` (seen in the 3D frame near level). Stars
  `density 0.0012`.
- **Inks** (`ui/art/synth/theme.json`). Day: a violet-rose smog dusk (sky `#1a1030` -> `#4a2c48`, haze `#45304a`), lit
  a neon orchid `#d27fc4` (g/r 0.66: not red). Night: near black (sky `#030206` -> `#110a16`, haze `#1a1220`, a step
  over slot 3), lit `#8a5482` (luma about 99; the flame `#f0a83c` about 176). Slot `5` the wire and grid magenta, `6`
  `7` the sun's amber and rose (day `#d08c5c` / `#b85478`, night an ember `#6a4232` / `#5a2840`). `vista3d` stays the
  default (towers).
- **The window.** `windowVistaDay` u, v `#2e1f38`, g `#5a2a52`, x `#3a2a48`; `windowVistaNight` u, v `#0c0812`,
  g `#2a1028`, x `#120c1a`. `windowVistaGlass` is inherited from cyber (`WnoFaxg`), not set here.
- **Landmarks** (`tools/vista39_art/synth.mjs`, 3): `hotel` (40 x 112 front, 28 deep: podium, banded shaft, crown,
  rooftop board as a 4-deep slab with lit dots, mast), `pylon` (26 x 100: a slim shaft carrying a sign box with an
  arrow of 12 lit blocks pointing down to the road, a smaller box, a mast), `deco` (30 x 132: five setbacks under
  ledges, corner fins, a needle). The hotel's vertical sign is drawn before its windows (drawn after, it split a window
  cell: the art test's landmark window gate caught it, as it did for cyber).

## Proofs

| Code | Perturbation | Result |
|---|---|---|
| P1 | `low` column 0 cleared at row 40 | `node ui/art.test.mjs` exit 1: "'low': seam: below the horizon, column 0 is solid at rows ..." |
| P2 | `mid` below row 115 flooded with `f` | exit 1: "'mid': 11251 'f' pixels, 45.4 % of its ink: at most 1.5 %" |
| P3 | ink in `far` column 0 above the horizon | exit 1: "synth vista far: columns 0 and 415 clear above the horizon" |
| P4 | a `.` inside a mid shape's row (the hotel, x 153..192) | exit 1: "synth vista mid: the tower at x 153..192, row 18: one span" |
| P5 | a stray `w` beside a near window | exit 1: "synth vista near: the window at 177,108 is a whole 2x2 cell on the even grid" |
| P6 | the landmarks cut to `hotel` alone | exit 1: "synth/vista39: 1 landmarks, 2 to 6" |
| P7 | day slot `6` `#ffffff` | art exit 1: "'sky sun': slot '6', hazed, is brighter than the ink's lit or red" |
| P8 | night `lit` `#ffe0f0` | `node ui/theme.test.mjs` exit 1: "at night a lit vista window is dimmer than the theme's flame" |
| P9 | day `lit` `#e02080` | theme exit 1: "synth: ink.vistaDay.lit #e02080 is not red" (art red too: checkVista) |
| P10 | night `haze` `#080510` | theme exit 1: "synth: ink.vistaNight.haze #080510 lighter than slot 3 #0f0a17" |
| P11 | slot `7` dropped from night | theme exit 1: "synth: ink.vistaNight has the same extra slots as vistaDay" |
| P12 | `windowVistaDay.q` | theme exit 1: "synth: ink.windowVistaDay.q is a slot of ink.windowDay" |

The sheet perturbations were written past the generators by a throwaway mutator outside the repo; each restored from
git, the tree clean after. A second run of both generators leaves git clean. One file at a time: `art ok`, `theme ok`,
`sprites ok`, `vista ok`, `vista39: ok`, `vista3d: ok`, `vistaview: ok`. Every `ui/*.test.mjs` and
`orca-plugin/*.test.mjs` once, in sequence: 63 passed, 0 failed.

## Seen

Served on 127.0.0.1:8341. Pass 1 (39° day): mountains small and faint, palm crowns read as umbrellas. Pass 2: taller,
wider mountains with a brighter wire slot, crowns of alternating long and short rows. Sprite viewer K246-K248, K273-
K275: near had too many tall thin palms and dense windows (pass 3: fewer, fuller palms, diners and lamps, fewer
windows). 3D near level: the hotel's rooftop sign read as big bright glyphs and the sun was out of frame (pass 4: the
signs a row of lit dots, the sun moved to az 330, el 12: now low and striped over the field). Seen: 39° day and night,
the window glass day and night (39° and flat), flat day full and at `scale=1` (the margins), 3D day (default camera
and near level) and night (default camera), the pilot 39° day and 3D day. Shots:
`C:\Users\guill\AppData\Local\Temp\vista-p1\shots\synth-*` (12 `.png` zooms, 9 `.jpg` full screenshots). Not seen: 3D night near level; each landmark singled out
by orbiting (hotel and deco show behind the hall near level; the pylon not found for sure).

## Deltas and open points

- Palms in the tower contract: no frond droops below the crown (a tip beside the trunk is a second span); the crown is
  a ragged fan, a lollipop in 3D.
- `low` is not seen in 3D (rows below the horizon are the sea); the road shows in the 2D corners only.
- The tall window still paints the Neon Grid city's lit dots (`c`, also its sill row), as in Neon Grid's own plan;
  not reachable from this write set without turning the sill to glass.
- The sprite viewer paints `f` and slots 5-7 from the theme's `px`, not the vista inks (viewer gap noted by Neon Grid).

## Round three (D24: Sunset Drive in 3D as terrain)

Spec: "Round three" D22-D25, D24 for this world. Base: `vista-p1` at 6387f97. Write set: `tools/vista_art/synth.mjs`,
`tools/vista39_art/synth.mjs`, `ui/art/synth/vista.*`, `ui/art/synth/vista39.*`, `ui/art/synth/theme.json`
(`vista3d`, the vista inks, the base and crown keys worker B gives), this file. Galleries and banners: the coordinator.

### What the code does (read, not guessed)

- `vista3d.js` `terrainOf`: each ring cell takes the highest column silhouette it spans (the first inked row from the
  top above `horizon`), times a tent profile across the band. A clear column is a hole in the ring (the sea shows). A
  thin tall shape (a lamp, a palm, the hotel) becomes a radial fin.
- `hall3d.js` BOX_FS `kind == 4`: a face takes its column's slot per row; slots 2, 3, 4 their inks, every other slot
  (`5`, `6`, `7`) falls back to ink `1`. So the far wire in `5` does not show in 3D today.
- The sky pass draws a body only on rays above level. FOV 0.7 (vertical): at pitch 0.75 the top ray is 0.40 rad
  (23°) below level, at 0.55 still 11° below. No sky body can show at the default pitch, whatever its `el`. At pitch
  0.2 the top ray is +8.6°; at the minimum pitch 0.05, +17°. The default yaw 0.55 looks toward az 328.5°.

### Tasks

1. `theme.json`: `"vista3d": "terrain"`.
2. `far`: one continuous wireframe range (every column inked, the profile periodic in W so the seam meets itself),
   several overlapping peaks over a rolling base; the wire in `5` as before (ridge, contours, spurs).
3. `mid`: a continuous mesa line (flat tops, stepped sides) with the low city blocks, palms and a lower hotel standing
   on it; `near`: a continuous dune and rock line with palms, the diner and lamps on it. 2D keeps its look: same
   inks, same kinds of shapes.
4. A relief self-check in the generator (`reliefCheck`, before anything is written): every column above the horizon
   inked (no hole in the ring), every inked texel 4-connected to the horizon row (0 floating pixels), and the two seam
   columns within 3 rows of each other.
5. The sun: `el` 8 (in the brief's 8-15 band, low enough that its lower half enters the frame at pitch 0.2), `az` 330
   (behind the hall from the default yaw). The default camera cannot see it (above): asked to the coordinator, with the
   option of a voxel sun landmark (a striped disc carved in `vista39`).
6. Landmarks: checked on the relief's plateaus (TR5 in `vista3d.test.mjs` already gates it for every terrain world
   when the theme is set; run with synth).
7. Ground grid: a mechanism in the vista pass (worker B). Need, sent to the coordinator: on the sea plane under
   `terrain` (and only for a world that asks, e.g. `ink.vistaGrid` or a theme key B names), lines along x and z every
   0.25 Rh, 1 texel (Rh / 32) wide, in vista slot `5` (`#5c2a54` day, `#26102a` night, mixed by `night`), faded by the
   same distance fog as the boxes, none in the abyss under the hall (r < 3.2 Rh), so it reads as the 2D `low` grid.
   Also: kind 4 faces honouring slots 5-7 (the far wire in `5` as contour stripes on the mountains).

### Gates and perturbations

| Gate | Command | Perturbation (expect red, then revert) |
|---|---|---|
| G1 relief contract (no hole, 0 floating, seam) | `node tools/vista_art.mjs synth` | a floating `5` texel 3 rows over a far peak; one clear column in `mid` above the horizon |
| G2 terrain worlds skip the tower contract | `node ui/art.test.mjs` | `vista3d` back to towers: the tower contract reds on the new continuous layers |
| G3 landmarks on the plateaus (TR5) | `node ui/vista3d.test.mjs` (setTheme synth in a throwaway copy) | lift a landmark's `y` |
| G4 checkVista (seam, `f` share, sky dark) | `node ui/art.test.mjs` | as round two P1-P3 |
| G5 instance budget | the 3D view's instance count, measured | none: a measurement |

### Round three as built

- `theme.json`: `vista3d` `terrain`; worker B's keys `plinth` `crag`, `crown` `pylons`, `seaGrid` `true` (last commit:
  the theme check rejects them until B's `themepack.js` merges).
- `far`: one range of overlapping peaks over rolling foothills, periodic in W; the wire in `5` as before. `mid`: a line
  of mesas (flat tops, sides stepped every 2 rows) under the blocks, palms and hotel. `near`: a line of dunes under the
  palms, diner, motel and lamps. The 2D look holds (39° day and night band seen).
- `reliefCheck` in the generator; the same contract in `ui/art.test.mjs` `reliefOf` for every terrain world (tower,
  vault, darwin, synth): 0 floating texels, seam within 3 rows; no clear column for `UNBROKEN` worlds (synth: tower's
  near and darwin's mid leave holes on purpose, 399 and 29 columns). It found one floating merlon in Arcane Tower's mid
  (x 167, row 25, over the keep's broken corner): removed in `tools/vista_art/tower.mjs` (write set widened by the
  coordinator).
- The sun (coordinator Q1 b): the landmark `corona` (`tools/vista39_art/synth.mjs`), a disc 96 px round, 4 deep, its
  bands from 0.45 R over the centre down, standing on its plateau at `LAND.start` (behind the hall from the default
  yaw); it replaced `pylon` (the hall's crown carries pylons). Slot `1`, not `4`: `4` (`#3a2a4a`) is the haze
  (`#45304a`) once fogged and the disc vanished. Amber and rose (6, 7) once B's landmark pass reads those slots. The 2D
  sky sun stays; its `el` went 12 -> 8 (3D only; it shows in no 3D frame at the default pitch, nor behind `deco` before).

### Round three proofs

| Gate | Perturbation | Result |
|---|---|---|
| G1 generator | a `5` 3 rows over far column 200 | throws "synth far: the texel at 200,.. floats" |
| G1 generator | mid column 300 cleared above the horizon | throws "synth mid: column 300 clear above the horizon" |
| G1 before the redraw | the round-two art | throws "synth far: column 0 clear above the horizon" |
| art test reliefOf | sheet written past the generator, a floating `5` | exit 1 "synth vista far: 1 floating texels ..., first 200,26" |
| art test reliefOf | sheet, mid column 300 cleared | exit 1 "synth vista mid: column 300 clear above the horizon" |
| art test reliefOf | tower before the fix | exit 1 "tower vista mid: 1 floating texels ..., first 167,25" |
| G2 | `vista3d` back to `towers` | exit 1 "synth vista far: columns 0 and 415 clear above the horizon" |
| G3 TR5 (throwaway probe, synth) | corona lifted 0.3 Rh | "lift corona", "not on plateau corona" |

Every sheet and file restored from git after each. Counts at the real hall (692 x 372): relief 8481 + landmarks 2121 +
pillar 16 = 10618 boxes (the pilot towers world 11316; Arcane Tower 10291). Frame time orbiting at pitch 0.75 (239
frames, 4 s): median 16.6 ms, p95 17.5 ms, 59.9 fps. Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, before
B's keys: 63 passed, 0 failed.

### Round three seen

Served on 127.0.0.1:8467, rooms layout, n 12. Shots `%LOCALAPPDATA%\Temp\vista-p1\shots\r3-S-*`. Pass 1: terrain in,
the wire invisible in 3D (slot 5 is ink 1 there), no sun at any pitch (behind `deco`). Pass 2: the corona behind the
hall, striped, at pitch 0.2 day and night; at 0.75 only its lower rim shows (a dark wall from above); the relief at
night shows one lit sign row, no window grid; 39° day and night: the band keeps its look; open layout 3D once; tower 39°
and 3D after the merlon fix. Not seen: the grid and slots 5-7 (B's work, not merged here).

### Round three deltas and open points

- The sun shows at pitch 0.55 and lower, not at 0.75 (D22's mock decides the pitch).
- The corona is slot 1 (dark silhouette), not the coordinator's slot 4 (fogs into the haze).
- Relief faces carry the layers' `w` and `f` (kept for the 2D look): faint lit dots and a rare lit bar in 3D.
- Switch the corona to slots 6 and 7 once B's landmark pass reads them.

### Round three: HEAD and the sun by pitch (after the record above)

- **HEAD is red until worker B's `themepack.js` merges.** Green at `3b1e051`: 63 passed, 0 failed. At `b904279`
  (B's keys `plinth`, `crown`, `seaGrid`) every test that loads the themes throws "theme synth: plinth: unknown key;
  crown: unknown key; seaGrid: unknown key": 23 passed, 40 failed. The app does not boot either (`themes.js:26`, the
  boot watchdog). Merge B's `themepack.js` before or with `b904279`.
- **The corona by pitch** (final art, rooms, day; shots `r3-S-p2-1-3d-day.jpg` 0.75, `r3-S-p3-pitch060.jpg`,
  `r3-S-p3-pitch055.jpg`; the browser frame was 1099 x 1092 for these, it would not return to 1280 x 800): at 0.75 none
  of the disc reads (its foot is at most a sliver above the frame's top over the back wall); at 0.60 and 0.55 its
  bands show as horizontal bars across the top, the disc's lower part, roughly a third. A whole disc at the default
  camera needs the landmark closer and lower (`LAND_BY.terrain` in `vista3d.js`, about 2.5 to 3 Rh) or a lower
  default pitch (D22): both outside this write set.
- Budget: 10618 boxes before B's crag base, crown and grid, already over the brief's "about 10k".
