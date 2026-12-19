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

## As built (2026-12-19)

Branch `Arylmera/vista5-terrain`, on vista-p1 (595cb60, then 54cd439 and f6909a0 merged in).

- **Rings** (`vista3d.js` `RELIEF`, Rh): near 2.5-4.3 (cell 0.11, base 0.45 over the sea, row 1 texel, 1 repeat), mid
  4.0-8.0 (0.2, 0.6, 1.0, 2), far 7.5-13.5 (0.38, 0.8, 1.7, 2). Ridge line 0.42 of the band, swinging ±0.28 (three
  periodic sines, seeded per ring and copy); the second copy half a period on, 0.75 as tall; profile `p^0.7`, heights
  rounded to whole rows (floor never reached the art's peak at a cell centre). Rows first tried at 1.4 (mid) and 2.4
  (far) texels: at a low pitch the mountains filled the sky; lowered after the first pass.
- **The eye**: every ring starts past 2.42 Rh, the farthest the attenuated eye stands (`INSIDE` x the field's inner
  radius); near first started at 2.4 Rh, inside that bound (TR8 now gates it strictly).
- **Counts** (hall 692x372, Rh 393): relief 7620 + landmarks 2655 in one draw, pillar 16 in the second; the pilot draws
  8346 towers + 2970 landmarks. Without the x-run merge the relief is 8887 (TR3 red).
- **Frame time** (Chrome, canvas 1278x1228, dpr 1): a synthetic drag on `#scene3d` (a pointermove every animation
  frame, 4 s), the app's own clears and instanced draws counted. Arcane Tower: 240 frames drawn in 238 animation
  frames, interval median 16.6 ms, p90 17.5 ms, max 18.9 ms. The pilot (Ordo Administratum): 238 in 236, 16.6 / 17.4 /
  27.0 ms. Both held at the display's 60 Hz; the GPU's own time was not measured (no timer query).
- **Faces**: kind 4 reads each row's slot from the codes texture's g channel (`slotsOf`); roofs mixed 0.4 toward slot 4,
  x faces x0.86, z faces x0.7 (added in pass 2: the first pass was one flat grey). `w` lit by the windows' hash, `f`
  always lit.
- **Pillar** (`pillarOf`, kind 5): slabs 0.16-0.34 Rh, the top inset 4 % of the hall, the foot 30 %, each slab two
  boxes offset by up to 0.06 Rh. The first pass had side ledges: they read as pale plates and were dropped.
- **Landmarks**: under terrain at [4.7, 5.9] Rh (on the mid ring's front slope), lifted onto the relief, capped at 1.0
  Rh over the sea (1.6 first: the spire dominated the sky), snapped down to the row grid of the ring under the centre;
  relief cells over a footprint cut to that plateau. Under none (coordinator, msg_71f918744ee5): r = max([3.4, 4.4][i %
  2] Rh, 2.42 Rh + R + 0.1 Rh); Orbital's six stand 3.4-4.4 Rh at 60° to 300° from the camera's azimuth. From 4
  landmarks on, the spread covers the arc outside a ±60° wedge round the default camera's azimuth; n <= 3 unchanged.
- **The void** (coordinator, msg_9cdbf2483cf8): under none the sky pass's `space` uniform: below level the sky's bottom
  colour with the stars, no haze band; the sea is not drawn.

### Perturbations (each red, then restored green)

| Perturbation | Red at |
|---|---|
| profile forced 1 | TR1 "the band's front edge low: a slope, not a wall (24 of 24)" |
| slots leave clear 0 | TR2 slots |
| no x-run merge | TR3 "8887 relief + 2655 landmark boxes within the pilot's 11316" |
| ridge swing 0 | TR4 "the mid ridge from 5.52 to 6.13 Rh" |
| no plateau cap | TR5 "a relief box 0.88 Rh into arch" |
| pillar kind 1 | TR6 "kind 5" |
| spire key on the hall size only | TR7 "the relief with the landmarks, then the pillar" |
| near ring from 1.8 Rh | TR8 |
| even spread for every n | TL6 "n 4: 0° at least from the camera" |
| none radius not pushed out | TL7 "cruiser: 3.40 Rh, beyond the farthest eye" |
| sea drawn under none | D17 none "the sky and two sheets" |
| no stars below level under none | TN |
| kind 4 branch removed | TR7 source check |
| themepack without "terrain" | "tower: a shipped world as a pack" |
| art contract skipping only "none" | "tower vista far: columns 0 and 415 clear above the horizon" |

### Deltas from the brief

- A cell spans several art columns (near about 3.6): its height is the highest of them, its face the tallest one's
  column. One voxel column per art column would cost about 25k boxes.
- The art's holes under a column's top are filled (the slot below), not carved: the smoke streaks cross every
  ridge and would cut slits.
- Merged runs show the first cell's art column on their faces.
- Towers stay the same picture, not the same GL stream: the sky pass sets `space` 0, the codes texture carries the
  relief's slots in its g channel, and the shader texts gained the kind 4 and 5 branches; kinds 0-3 read only `.r` and
  take the same paths. The towers' boxes, landmarks and their tests are unchanged.
- One existing assertion changed: under `none` 3 flat draws instead of 4 (no sea), the coordinator's ask
  (msg_9cdbf2483cf8).

### Seen in the browser

`tools/preview.html` in 3D, Arcane Tower and the pilot, day (`mode=full`) and night (`mode=candles`): the default pitch,
zoomed out, zoomed out at a near-level pitch, orbiting; Orbital under none at night. Passes: (1) flat grey relief, the
pillar's ledges as plates; (2) lit roofs and shaded faces, the pillar's slabs offset; (3) mid and far rows lowered (the
mountains filled the sky at a low pitch), the landmarks' lift capped at 1.0 Rh; (4) the near ring moved past the eye
bound, the final shots. Shots: `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\T-*.png` (tower day default, zoomout,
zoomout-low, orbit-1, orbit-2, night default, night low; pilot day and night default; orbital night void). Not looked
at: the flat and 39° views and `ui/sprites.html` (no 2D art and no 2D code changed).

### Gaps

- The kind 4 and 5 colours and the `space` branch are gated by source-text checks and the draw stream; their colours
  were judged by eye only.
- The themepack perturbation went red at "tower: a shipped world as a pack" (the shipped tower theme), before the new
  `terrain` assertion: the attribution is indirect.
- Plateaus with 4 to 6 landmarks under terrain (Vault, Darwin) are not tested: only Arcane Tower's three.
- Commit 20f1024's message names the plan, but holds only the near ring and TR8; the plan's text is in the next commit.
