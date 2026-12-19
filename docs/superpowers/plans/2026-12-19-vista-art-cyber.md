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
