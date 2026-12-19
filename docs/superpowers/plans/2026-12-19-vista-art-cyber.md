# Vista phase 2: Neon Grid (cyber) layer art and landmarks

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` ("What a vista is", "Colours", "Restraint", Phase 2
D12-D20, D18, D19 row F). Pilot: `tools/vista_art/tier2.mjs`. Guide: `docs/theme-packs.md` "The vista", "The sky",
"Landmarks", "A window that paints its own scene".
Write set: `tools/vista_art/cyber.mjs`, `tools/vista39_art/cyber.mjs`, `ui/art/cyber/vista.*`, `ui/art/cyber/vista39.*`,
`ui/art/cyber/theme.json` (the `art` entries, `ink.vistaDay` / `vistaNight`, `ink.windowVistaDay` / `windowVistaNight`),
this plan.

## Tasks

1. Draw the neon megacity in `tools/vista_art/cyber.mjs` (kit.mjs sizes and horizons): `far` slab towers and antenna
   masts (2 shades, no window); `mid` slabs with setbacks, masts, small neon signs (`f`, inset in a facade on a dark
   frame, never a tower's bottom rows), the landmark arcology with its antenna crown; `near` close slabs, sign strips,
   rooftop gear; `low` the ground grid: thin lines in a dim slot (`5`), building bases sinking into it.
2. `theme.json`: add `vista` and `vista39` to `art`; whole `ink.vistaDay` / `vistaNight` (violet smog dusk by day,
   near black by night; `lit` a cool cyan, never red, under the flame at night); `ink.windowVistaDay` /
   `windowVistaNight` so the window's glass turns to the vista's dusk. Default `vista3d` (towers).
3. Landmarks in `tools/vista39_art/cyber.mjs` (3): `arcology` (the mid landmark in the round), `mast` (a broadcast
   antenna tower), `megablock` (a slab under a neon sign strip). `node tools/vista39_art.mjs cyber`.
4. Prove each gate by its perturbation (throwaway script outside the repo, restored from git).
5. Look: `ui/sprites.html` (column F, VISTA and VISTA39 rows), `tools/preview.html` flat, 39°, 3D, day and night,
   beside the pilot; two passes. Shots: `%LOCALAPPDATA%\Temp\vista-p1\shots\cyber-*.png`.
6. Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once.

No new test: the existing gates walk every themed vista and vista39 once `cyber` lists them.

## Gates relied on, and their perturbations

| Gate | Where | Perturbation (reverted) |
|---|---|---|
| checkVista: slots, seam below the horizon, `f` at most 1.5 % | `node ui/art.test.mjs` (and `tools/vista_art.mjs`) | a `9` pixel in mid; a hole in near column 0 below the horizon; mid flooded with `f` past 1.5 % |
| 3D tower contract: seam columns clear, 2 clear columns, one base, one span per row | `node ui/art.test.mjs` `towersOf` | ink in mid column 0 above the horizon; a `.` inside a tower row |
| Windows whole 2x2 cells on the even grid | `node ui/art.test.mjs` | a stray `w` beside a cell |
| Landmarks 2..6, valid views, windows 2x2 | `node ui/art.test.mjs` (checkVista39) | the sheet cut to 1 landmark |
| Vista inks: keys, hex, lit not red, night lit under the flame, haze over slot 3, same extra slots | `node ui/theme.test.mjs` | a night lit `#ffe0f0`; a magenta lit `#ff2e88`; night haze darker than slot 3; slot 5 dropped from night |
| windowVista inks only known slots | `node ui/theme.test.mjs` (OPTIONAL_INK) | a `windowVistaDay` key `q` not in windowDay |

## As built

- **Layers** (`tools/vista_art/cyber.mjs`, seeded): `slab` (a base, 0-2 setbacks each under a ledge, a roof, a
  rooftop box, a mast with crossbars, some with a light `f` on the tip), `needle` (a thin antenna tower: a tapered
  shaft, a platform, a long mast), the landmark `arcology` (mid only: a plinth, four terraces, a crown ring of `f`
  between dark ends, a shaft, a great antenna with its light). Signs: `sign()` sets a 1 px line of `f` (vertical or
  horizontal) on a 1 px dark frame, only where the whole box is plain facade, on rows above `hz - 8`, so a dark facade
  row always stands under it (trap 1: never a tower's bottom rows). `f` share: mid 0.27 %, near 0.12 %, far and low 0.
  low: the ground grid, rows spaced wider toward the viewer, columns every 32 px (544 = 17 x 32), thinned to every
  other or fourth px with distance, in slot `5`; the feet of far towers dark over its far rows. No sky body, no stars
  (a smog city).
- **Inks** (`ui/art/cyber/theme.json`): day a violet smog dusk (sky `#1b1428` -> `#46304a`, haze `#433a4e`), night
  near black (haze `#1b1828`, a step over slot 3); lit a cool cyan `#6cc4d2` / `#3496a8`; slot 5 the grid's dim
  magenta (`#36203e` / `#1e0e24`). The window's glass under the vista: `windowVistaDay` u, v `#2a2136`, x `#352c48`,
  g `#4e2650`; `windowVistaNight` u, v `#0b0913`, x `#110e1d`, g `#24102a` (windowDay / windowNight unchanged).
- **The styles** (Corpo Tower, Rain City, Green Code, Sunset Drive rehue cyber's inks, so they inherit this vista and
  these inks rehued): first draft broke two theme gates through them, not through cyber: corpo's rehued night lit
  (`#3fa8bc` -> a grey of luma 176) equalled the flame, and corpo's day haze fell under its slot 3. Fixed in cyber's
  inks (night lit `#3496a8`, a greyer haze); every style now passes (corpo day haze 49.1 against slot 3 45.6: the
  smallest margin).
- **Landmarks** (`tools/vista39_art/cyber.mjs`, 3): `arcology` (S, E, T octagonal plan; terraces, crown ring, antenna,
  a sign on the front), `mast` (S, E: a braced lattice shaft tapering 20 -> 6 px, an observation pod with windows, a
  long antenna, a tip light), `megablock` (S, E: floor bands, dense windows, a vertical sign on the front, a rooftop box
  and mast). The arcology's sign is drawn before its windows (drawn after, it split a window cell: the art test's
  landmark window gate caught it).
- **The scene's glass** (after vista-p1 255b0ec, `ink.windowVistaGlass`): `"WnoFaxg"`, the scene chars of `WINDOW` and
  `WINDOW_TALL` that the frame does not use (`k l m M` frame them, `c` is also `WINDOW_TALL`'s sill row, so it stays
  out). Seen flat and 39°, day and night (`cyber-glass-flat-day.png`, `cyber-glass-flat-night.png`,
  `cyber-glass-39-day.png`, `cyber-glass-39-night.png`): the painted city now takes the dusk glass and the vista's
  silhouette. What remains: the scene's 70 cyan `c` dots (lit windows of the painted city), bright at night; turning
  them to glass would turn the sill too. The four styles inherit the string through their base.
- **Visual passes** (served on 127.0.0.1:8263). Pass 1: the city, the arcology's ring and the signs read in 39° day;
  the ground grid (columns every 16 px, slot 5 `#46224e`) read as a fence wall under the skyline. Pass 2: columns
  every 32 px, thinned with distance, slot 5 darker; seen 39° day and night, flat day and night, 3D day and night at
  the saved camera and near level (both landmarks found by orbiting), the pilot 39° and 3D day beside it.

## Proof

- `node tools/vista_art.mjs cyber`, `node tools/vista39_art.mjs cyber` (`cyber: 3 landmarks, 7 views, 146x392`); a
  second run leaves git clean.
- One file at a time: `node ui/art.test.mjs` -> `art ok`; `node ui/theme.test.mjs` -> `theme ok`;
  `node ui/sprites.test.mjs` -> `sprites ok`; `node ui/vista.test.mjs` -> `vista ok`; `node ui/vista39.test.mjs` ->
  `vista39: ok`; `node ui/vista3d.test.mjs` -> `vista3d: ok`; `node ui/vistaview.test.mjs` -> `vistaview: ok`.
- Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, in sequence: 63 passed, 0 failed.
- Perturbations (throwaway mutator outside the repo, each restored from git, tree clean after), each red on its gate:
  P1 a `9` in mid (checkVista: not a slot); P2 a hole in near column 0 below the horizon (checkVista: seam); P3 mid's
  band flooded with `f` to 2.5 % (checkVista: at most 1.5 %) — P1-P3 are refused by the generator first, so the sheet
  was written past it to prove the art test's own `cyber/vista (artcheck.js checkVista)` red; P4 ink in mid column 0
  above the horizon (seam columns); P5 a `.` inside a mid tower row (one span); P6 a stray `w` beside a cell (2x2
  cell); P7 the landmarks cut to 1 (`1 landmarks, 2 to 6`); P8 a night lit `#ffe0f0` (dimmer than the flame); P9 a
  magenta lit `#ff2e88` (not red); P10 a night haze under slot 3 (the haze rule); P11 slot 5 dropped from night (same
  extra slots); P12 a `windowVistaDay` key `q` (a slot of windowDay).
- Shots in `%LOCALAPPDATA%\Temp\vista-p1\shots\`: `cyber-39-day-pass1-full.jpg`, `cyber-39-day-pass1-corner.png`,
  `cyber-39-day-left.png` (pass 1), `cyber-39-day-corner-pass2.png`, `cyber-39-night-full.jpg` (pass 1),
  `cyber-39-night-corner-pass2.png`, `cyber-flat-day.jpg`, `cyber-flat-day-windows.png`, `cyber-flat-night-windows.png`,
  `cyber-3d-day.jpg`, `cyber-3d-night.jpg`, `cyber-3d-day-low-pitch.jpg`, `cyber-3d-day-arcology.jpg`,
  `cyber-pilot-39-day-corner.png`, `cyber-pilot-3d-day.jpg`.
- Seen after the first report draft: the flat view's `#vista` margins at `scale=1`, day (the skyline at the windows'
  band row, depths below, under the vignette): `cyber-flat-margin-left-day.png`, `cyber-flat-margin-right-day.png`,
  `cyber-flat-scale1-night.jpg`; a near-level 3D orbit, `cyber-3d-day-level-arcology-orbit.jpg`. Six shots are `.jpg`
  (full screenshots), the zooms `.png`.
- Not looked at, or not certain: the four styles that inherit this vista, in a browser (their inks pass the theme
  gates); the `megablock` landmark in 3D: arcology and mast are plainly seen, but in a near-level orbit I could not tell
  the megablock from the tower field's slabs (it carves: `vista39: ok`); `ui/sprites.html` paints `f` and slot `5` from
  the theme's `px`, not the vista inks (`spritecatalog.js` `vistaOver` maps only 1-4 and `w`), so its VISTA cells show
  the signs orange and the grid in another colour: a viewer gap, mechanism, not in this write set.

## Deltas from the spec and brief

- **Open question (window, answered by `ink.windowVistaGlass`, see As built; the `c` dots remain).** Before it, the window was only half reconciled. `windowVista*` reaches only
  the window ink slots (`u v g x`; the theme gate holds them to windowDay's slots, `vista.js` `glassMap` rewrites only
  `u` / `v`). In `WINDOW_TALL` (cyber's walls art) 703 glass px are reachable (`u` 538, `v` 106, `g` 38, `x` 21) and
  1108 px, 61 % of the glass, are the painted city (`W` 485, `n` 507, `c` 70, `o` 34, `F` 10, `a` 2), out of reach:
  that lit neon city stays in front of the vista by day and night. `WINDOW` is fully reachable (`u v x g` only). The
  fix needs a mechanism or art outside this write set: (a) let `windowVista*` name the window's `px` chars
  (`windowInk` / `overOf`, the theme gate's OPTIONAL_INK rule); (b) give cyber's world a `WINDOW_TALL` whose city is
  `u` / `v` glass; (c) accept the gap.
- No sky body and no stars: the brief names none for this world; a smog city's sky stays empty.
- The ground grid is not perspective rays (a tiled layer cannot converge): rows spaced wider toward the viewer and
  straight columns thinned with distance.
- **Cross-worker risk.** Corpo Tower, Rain City, Green Code and Sunset Drive rehue cyber's inks: they now inherit
  this vista's inks and `windowVista*` rehued (before, the base inks). A worker drawing one of them who tested against
  the inherited inks sees other colours after the merge unless its theme sets whole `vistaDay` / `vistaNight`; re-run
  `node ui/theme.test.mjs` after each style merges (corpo's day haze margin over slot 3 is thin: luma 49.1 to 45.6).
