# Vista phase 2, task A: the 3D tower field and the hall's spire

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md`, "Phase 2" D12, D13, D14, D17. Replaces the rings of the
phase 1 3D vista (plan `2026-12-19-vista-3d.md`). Write set: `ui/vista3d.js`, `ui/vista3d.test.mjs`, `ui/hall3d.js`,
`docs/DEVELOPMENT.md` (module rows), this plan; added by the coordinator: `ui/theme.js`, `ui/theme.test.mjs` (the
night haze), `ui/themepack.js`, `ui/themepack.test.mjs` (the `vista3d` key).

## Tasks

1. **Remove the rings.** Delete `RING`, `ringsOf`, `ringMesh`, `ringImage`, `SEA.fade`, the ring shader mode, the ring
   textures and their loop in `hall3d.js`. Keep `centreOf`, `vistaEye` (rNear = 2.2 Rh, the field's inner radius),
   `inksAt`, `lowColour`, the sky mode, the sea quad, the program fallback, the night mix.
2. **`towersOf(layer)`** (pure): the clear columns above `horizon` split a layer into towers; in a tower, each run of
   rows with one opaque extent is one square tier (width = the extent, height = the run). Rows from the top. A tier
   keeps its art rect, so the facade is the art's own texels, at `TEXEL` = 2 art px. A row is taken by its extent
   (first to last opaque texel), so a row with gaps (art that breaks worker C's one-span rule) renders as one solid
   tier. A tower wider than `MAXW` texels (today's placeholder near layer: a full-width gantry row) is left out.
   **Facade rule** (judgment call): the face picks the colour (roof slot 4, x faces slot 3, z faces slot 2, D12); the
   art's texels give the silhouette (tiers) and the window pattern: a `w` texel is a window (lit by a hash, else slot
   1), a `1` texel stays slot 1 (dark trim); every other slot takes the face's.
3. **`fieldOf(HU, HV, seed)`** (pure, `rnd()` only): a jittered 0.8 Rh grid, the annulus 2.2 to 14 Rh, 75 % filled;
   beyond 4.5 Rh about 14 % great spires (2.4 to 3.7 Rh above the sea, a needle). Each spot: x, z, top, great, a pick.
4. **`boxesOf(field, pool, Rh)`** (pure): the instances of one box draw: each spot gets a tower from the pool (all
   layers' towers), its tiers stacked down from the top, the lowest tier stretched to the sea (its rows repeat).
5. **`spireOf(HU, HV)`** (pure): the cornice, the neck, the shaft to the sea, four buttresses (D14), in world art px.
6. **The night haze** (coordinator: fix the inks, not a 3D-only lift): `vistaNight.haze` `#0b0c11` -> `#13151a`
   (luma 12.1 -> 20.4, above slot 3's 16.1, under slot 4's 22.0); the day haze `#3f342f` (54.0) is already above slot 3
   (46.3). Gate in `theme.test.mjs`, every shipped theme, resolved inks.
6b. **`vista3d` in theme packs**: `themepack.js` accepts `"towers"` / `"none"`, refuses any other value; a style
   inherits its base's unless it sets its own.
7. **`hall3d.js`**: one box program (instanced boxes, the tier code atlas, fog, lit windows), the sky mode with haze on
   its lowest 0.10, the sea quad at -2.2 Rh (haze, deep under the hall), two smog sheets (stepped alpha from block
   noise). Depth test and write on in the vista pass; the depth cleared before the hall. The spire drawn in the
   attenuated frame scaled by 1/m about P: the real camera's picture, depth consistent with the towers.
8. **D17**: `T.vista3d` (`"towers"` default, `"none"`: sky, sea and smog only).
9. Docs: `docs/DEVELOPMENT.md` module and test rows.

## Gates (`node ui/vista3d.test.mjs`) and their perturbations

| Gate | What | Perturbation that must turn it red |
|---|---|---|
| T1 | `towersOf` on a hand-built layer: two towers split by a clear column, tiers by extent, rows from the top, nothing below `horizon` | Do not split on clear columns (one tower) |
| T2 | `towersOf` on every real layer: tiers square, inside the frame, every opaque texel above `horizon` in one tier of a tower within the width cap | Drop the last tier of each tower |
| T3 | `fieldOf`: deterministic, annulus, count 500-750, great share and radius, heights | Use `Math.random` for the jitter; drop the inner radius check |
| T4 | `boxesOf`: tiers stacked without gap, the lowest on the sea, the top at the spot's top, square, texel 2 | Leave the lowest tier unstretched |
| T5 | `spireOf`: under the floor, down to the sea, within the cornice | Shaft stops at -160 |
| H1 | `theme.test.mjs`: haze luma above slot 3, day and night, every theme (at least 5) | The old night haze `#0b0c11` |
| P1 | `themepack.test.mjs`: `vista3d` values, a style inherits | Drop the inheritance in `themeOf` |
| G1 | Plates and a theme with no vista: viewport, clearColor, clear, nothing else | Draw the vista under Plates |
| G2 | Vista: one program, made once; depth test and write on in the vista pass, one instanced box draw, depth cleared before the hall | Leave the depth uncleared before the hall |
| G9 | The program fails: the plain clear for good | Retry the program each frame |
| D17 | `vista3d: "none"`: no box draw, sky, sea and smog drawn | Ignore the key |

## As built (2026-12-19)

- All gates above went red under their perturbation (Python mutator on a copy, judged on the exit code) and green
  after the revert. T2's perturbation (drop the last tier) trips T1's fixture first.
- **The spire** is drawn in the vista's frame scaled by 1/m about its centre: the real camera's picture (checked
  zoomed out, m = 2.29: the shaft stays under the hall) and one depth buffer with the towers.
- **`vista3d: "none"`** draws no tower and no spire (the spec's "sky, sea and smog only", read literally).
- **The sea** is the phase 1 quad, radius 40 Rh; under the horizon the sky pass is the haze. `low` is no longer drawn
  (inksAt keeps it).
- **Today's placeholder `near`** has a full-width gantry row: one tower wider than `MAXW`, left out of the pool. Worker
  C's art keeps one span per row; a row with gaps renders as one solid tier by its extent.
- **Scale.** Tower widths are in art texels (2 px), heights and the field in Rh: on a large hall (Rh 726 in the
  preview) the towers look thinner against the field than in the mockups (Rh 385).
- **Frame cost** (headless Chrome, software GL, `tools/perf_profile.mjs` with a `backdrop` setting, n = 9, 2 runs
  each): Vista 895-897 ms tasks a second, Plates 834-848; script time equal (20-21 against 23-33 ms).
- **The first view sees the vista at m 1** (the brief): `INSIDE` 0.8 gave m up to 1.34 on a square window (the first
  view stands up to 2.36 Rh out); `INSIDE` is now 1.1 (2.42 Rh). Normal tower tops stay under the floor's height and
  great spires start at 4.5 Rh, so the camera does not meet one. Gate G6b, through the real draw (the spire's `scl`).
- **Found in the browser:** the sheets' blend wrote their alpha into the canvas, so the page behind showed through as a
  dot grid (fixed: `blendFuncSeparate(..., ZERO, ONE)`, gated in G2); lit windows on a stretched tier repeated in
  vertical lines (now hashed by the unwrapped row); the height fog's `smoothstep` had its edges reversed (undefined in
  GLSL ES; now in order).
- **Perf rerun** with a screenshot from the headless run itself (the vista drawn): Vista 899 ms tasks a second, Plates
  825; script 18 against 20 ms.

## A2: towers scaled to the hall, the inner ring's fog, the spire's dots (2026-12-19)

The parent's view at `9316b71`: hair-thin grey needles smeared by fog; orange dots on the spire's shaft.

1. **Scale.** A texel row is `texelOf(HU, HV)` = `FIELD.texel` x Rh = Rh/32 (22.7 px at the preview's Rh 726; it was
   2 px), so the art's 16 to 97 rows stand 0.5 to 3 Rh. A tower's columns are widened or narrowed only so its widest
   tier spans `FIELD.width` 0.16 to 0.5 Rh; tiers stay square in texels, windows one texel. Great spires keep D12's
   heights. On screen at the default view a texel is about 10 to 20 px, a hall voxel about 1 px (estimate).
2. **Inner ring fog.** The box fog times `FIELD.nearFog` 0.35 out to 3 Rh, back to whole by 6 Rh (the spire excluded):
   near facades, tiers and windows read, the far towers still dissolve.
3. **The dots** were the spire's own lit windows, not a depth bug: its z faces were slot 1, the unlit window's colour,
   so only the lit ones showed, a few px each. The spire now takes the towers' faces (x slot 3, z slot 2), its window
   cell half a texel (a window two cells square).
4. **Cost.** 8524 boxes against 932: the field is sorted near to far and the boxes back-face culled, so the depth
   test drops hidden fragments early.

| Gate | What | Perturbation that must turn it red |
|---|---|---|
| T4 | texel row Rh/32; widest tier 0.16 to 0.5 Rh on four spots and the whole field, spread above 0.2 | `texelOf` = 2; no width clamp |
| T3 | the field near to far | No sort |
| G2 | `nearFog` uniform: factor under 0.6, inner radius 3 Rh, back to whole inside the field; boxes back-face culled; one face rule for towers and spire | Factor 1; no `CULL_FACE`; the old spire faces |

All six went red under their perturbation (`mutate2.py`, judged on the exit code) and green after the revert.
