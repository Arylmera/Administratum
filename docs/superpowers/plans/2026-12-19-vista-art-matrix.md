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
