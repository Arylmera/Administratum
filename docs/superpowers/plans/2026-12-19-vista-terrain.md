# Vista: a 3D relief for the worlds without a city (`vista3d: "terrain"`)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` D21 (Q20), amending D17. Proof world: Arcane Tower (`tower`).

## Design

- **Rings on a grid.** The box program has no rotation (`hall3d.js` `BOX_VS`), so each ring (near, mid, far) is an
  x/z grid of square cells in an annulus round the hall. A cell's angle picks the art column (the layer tiled round
  360°, `reps` times, an offset per ring); its height is that column's silhouette above `horizon` (the highest of the
  columns the cell spans) times a radial profile across the band: a ridge line that wanders with the angle (smooth
  noise), a front and a back slope, and a second copy of the layer offset by half a period on a second ridge line
  (the higher wins). Heights are whole art rows. A cell of no height is left out (the cloud sea shows).
- **Cells grow with the ring** (near fine, far coarse) and **runs of equal height along x merge** into one box.
- **Faces from the art.** A relief box is kind 4: its rect holds the art column, the row at its top, the row height
  and the rows down to the horizon. The program reads each row's slot (a second channel of the codes texture,
  `slotsOf`: clear rows under the column's top take the slot below them, so the smoke never cuts a slit), the roof the
  top row's; `w` lit by the windows' hash, `f` always lit, both in the windows' half fog. Faces shaded by direction.
- **The hall on a rock pillar** (kind 5: no windows, no cornice): stacked rough slabs from under the floor to the sea.
- **Landmarks among the relief**: lifted onto a plateau; relief cells inside a landmark's footprint are capped at
  the plateau's height (never above its base).
- **Mode everywhere three-valued**: `cityOf()` returns `towers`, `none` or `terrain`; `hall3d.js` keys the field and
  the spire buffers on the mode. Towers byte for byte (kinds 0-3 untouched, `LAND.r` and n <= 3 placement untouched).
- **Landmarks, coordinator's ask**: under `none` LAND radii [3.4, 4.4] Rh (pushed out to stay past the farthest eye,
  L4); 4 to 6 landmarks spread on an arc that leaves a wedge round the camera's azimuth free.

## Tasks

1. `themepack.js` accepts `"terrain"`; `art.test.mjs` skips the tower contract for terrain; docs.
2. `vista3d.js`: `RELIEF`, `slotsOf`, `reliefOf`, `pillarOf`, landmark lift and per-mode radii, `cityOf`.
3. `hall3d.js`: kind 4 and 5 in `BOX_FS`, slots in the codes texture, mode keys, the pillar draw.
4. `ui/art/tower/theme.json`: `"vista3d": "terrain"`.
5. Tests (`ui/vista3d.test.mjs`, `ui/themepack.test.mjs`), each gate proven by its perturbation.
6. Browser: Arcane Tower in 3D, day and night, default pitch, zoomed out, orbiting; against the pilot. Two passes.

## Gates and their perturbations

| Gate | Perturbation (must turn red) |
|---|---|
| G-T1 relief columns: a hand-built layer gives cells whose heights are the silhouette x profile, in rows | profile forced to 1 (wall) |
| G-T2 faces: a box's rect names its column, its top row and the rows to the horizon; slots under smoke carried | slotsOf leaves 's' as 0 |
| G-T3 budget: relief + landmarks <= the towers' instance count + 15 % on the same hall | drop the x-run merge |
| G-T4 not walls: along a ring, the ridge's radius varies by >= 20 % of the band | ridge noise amplitude 0 |
| G-T5 landmarks not buried: no relief box over a landmark's footprint above its base | lift 0 and no cap |
| G-T6 pillar: kind 5, from the sea to under the floor, no box wider than the hall + margin, no kind 1 | pillar boxes kind 1 |
| G-T7 hall3d: terrain draws relief+landmarks in one draw and the pillar in a second; switching towers->terrain at the same hall rebuilds the spire buffer | spireKey back to the hall size only |
| G-T8 eye: the relief's inner radius >= the field's inner radius (vistaEye) | near ring from 1.8 Rh |
| G-L6 landmarks 4..6: each at least 50° from the default camera azimuth; n <= 3 unchanged | even spread for every n |
| G-P themepack: "terrain" accepted, "rings" rejected | drop "terrain" from the list |
| art contract skip | skip only "none" (tower art breaks the contract) |
