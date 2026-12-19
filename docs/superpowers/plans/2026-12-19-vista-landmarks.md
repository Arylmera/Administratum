# Vista phase 2: landmarks (`vista39`) and sky bodies

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` D15, D17, D18, D19. Branch: worker M, on `vista-p1` (8e5b609).

## Part 1: landmarks (D15)

### Design

- **Art family `vista39`** (optional, like the 39° families): `ui/art/vista39.*` (base), `ui/art/<id>/vista39.*` (a
  world's own). Frames `<name> S`, `<name> E` (required per landmark), `<name> N`, `<name> W`, `<name> T` (optional).
  Views: S seen from +v (columns +u), E from +u (columns -v, north to the right), N from -v (columns -u), W from -u
  (columns +v), T from above (rows +v, columns +u: the plan). S, N, E, W share one height; S/N one width (U), E/W one
  width (V); T is U x V. A missing N is S mirrored, a missing W is E mirrored, a missing T is no constraint. Chars:
  the vista's slots (`'1'..'4'`, `w` a window, `.` clear). 2 to 4 landmarks a world (artcheck).
- **Carving: a visual hull** (new `vox3d.js hull`, additive; `carve` untouched): a voxel is solid where every given
  view has ink on its line of sight (S, N, E, W at its row, T at its plan cell). Square-cornered, as buildings are
  (carve's superellipse rounds a body). Each surface voxel is coloured from the view facing it (the top from T, else
  the topmost side view's ink there).
- **Selection (D18 rule)**: `sprites.js VISTA39` = the theme's own `vista39` (its folder's, else the folder it
  borrows, artOf); the base's only when the theme's vista is the base's (`VISTA` from `base.vista`); else none.
- **Placement** (`vista3d.js landmarksOf`): deterministic, by index round the hall: azimuths spread evenly from a fixed
  start, radius alternating in [LAND.r0, LAND.r1] Rh, outside the abyss (3.2 Rh) and inside the field; each turned by
  quarter turns so its S face looks at the hall. One voxel = `texelOf` (a tower's row): scaled to the hall. Stands on
  the sea. The field's spots within its footprint (plus a tower's half width) are cleared.
- **Draw**: the hull meshed (`meshOf`: one quad a merged face run) and each quad given to the box program as a
  one-voxel slab, **kind 3**, its code (slot 1..4 or window) in `rect.x`. Same buffer as the towers: **still one
  instanced draw**. Colours: slot 1 -> s1, slot 4 -> s4, slots 2 and 3 -> the towers' face rule (roof s4, x s3, z s2),
  `w` -> lit by the tower hash per 2x2 voxel cell, else s1. Same fog, same nearFog.
- **vista3d "none"** (D17: "plus its landmarks"): the landmarks still drawn, the towers and the spire not.
- **Generator**: `tools/vista39_art.mjs <id>` + `tools/vista39_art/tier2.mjs` (base: cathedral with aquila, a
  hab-spire with a beacon, a manufactorum stack). Writes `ui/art/vista39.*` or `ui/art/<id>/vista39.*`.
- **Packs**: `artcheck.js checkVista39` (frame names, view sizes, slots, 2-4 landmarks), `knownVista39`,
  `tools/theme_pack.mjs` lists the family, `docs/theme-packs.md` + template section.

### Tasks

1. `vox3d.js hull` + test (vox3d.test.mjs additive).
2. `artcheck.js checkVista39` + test (artcheck/themepack).
3. Generator + base art; `art.test.mjs` checks the shipped sheet.
4. `sprites.js VISTA39` + selection test (sprites.test.mjs).
5. `vista3d.js landmarksOf`, `landBoxesOf`, field clearing + tests (vista3d.test.mjs): placement, abyss, hall never
   hidden at the default pitch, one draw.
6. `hall3d.js`: kind 3 in BOX_FS, the landmarks in the towers' buffer, drawn under "none".
7. Catalogue rows after the VISTA rows; docs; browser check.

### Gates and their perturbations

| Gate | Perturbation (must go red) |
|---|---|
| hull: a voxel only where every view inks its line (fixture: an L plan T) | drop the T test in hull |
| hull: S face colour from S, top from T | colour every voxel from S |
| landmarks outside the abyss and the field's inner ring | LAND.r0 = 2 |
| hall never hidden at the default pitch (16 azimuths, eye at the first view's distance) | scale the voxel x3 |
| field cleared under a landmark (no tower box inside its footprint) | skip the clearing |
| one instanced draw holds towers + landmarks; kind 3 present | draw landmarks in their own call |
| selection: base vista39 only with the base vista; own wins | always take base.vista39 |
| checkVista39 rejects a bad view name, a size mismatch, a non-slot char, 5 landmarks | drop each check |

## Part 2: sky bodies (proposal, sent to the coordinator before coding)

- **Data: drawn frames in the theme's `vista` sheet**, named `sky <name>` (`sky moon`, `sky sun`), at most 3, in the
  vista slots (a body may use extra slots, e.g. `'5'`, `'6'`, declared in its `vistaDay` / `vistaNight` inks; checkVista
  already accepts any slot both inks hold). Its anchor `sky <name>: { x, up, az, el }`: x the fraction of the hall's
  width where it stands in 2D (may be < 0 or > 1: the margins), up its centre's art px above the horizon; az, el its
  direction in 3D (degrees; az 0 = north, clockwise). Not tiled (one sun). Day and night are two palettes, as layers.
- **Dark at every hour**: a body is mixed toward the haze by `HAZE.sky` (0.5, between far and mid), and checked: its
  brightest hazed pixel by night darker than the flame, by day no brighter than the day `lit`; no red (the `lit` rule).
- **Flat and 39° (corners, margins)**: drawn after the sky gradient, before `far`, at (x * hall width, horizon - up),
  pixel art at the strips' scale (cached as a strip). Fixed to the hall (D3): pans with it.
- **Through the glass**: `glassMap` marks a glass pixel the body covers (and no building does) `Q`/`R` (from `u`/`v`),
  inked the glass mixed toward the body's mean colour (`glassOver`): a pale disc behind the lead.
- **3D**: in the sky pass (mode 0), up to 3 bodies as uniforms (direction, angular size, atlas rect); the fragment
  projects its view ray on the body's tangent plane and samples the body's frame (a small texture, nearest). A
  direction only: fixed in the sky, never moving with the camera's position; behind the towers (drawn first, no depth).
  Above the horizon haze band it stays; under the sea's rim it is hidden by the sea.
- **Packs**: `checkVista` learns `sky *` frames and their anchors; docs and template.
- **Administratum**: none. Proved by a test fixture and a throwaway preview (not committed art).

**Coordinator's answer (2026-12-19): build as proposed, with three changes.**

1. **Stars**: an optional, procedural, sparse, dim star field (Orbital needs a whole sky of them, a frame cannot carry
   it): a hash on the sky direction in 3D and on the fixed 2D sky. Its density in the vista sheet (an anchor `stars:
   { density }`), never in `theme.js` BASE. Its colour from the vista inks, mixed toward haze like the bodies.
   Administratum has none.
2. **Angular size**: one constant, degrees per art px (`SKY_DEG`), shared by every body, so a 24 px moon has the same
   apparent size relative to the hall in 2D and in 3D. Gated.
3. **Horizon haze**: in 3D fog and smog cover the bodies near the horizon, as they cover the sky: a body with el under
   about 8 degrees sinks into the haze, it does not draw on top of it.

## As built (2026-12-19)

### Part 1: landmarks

- As designed: `vista39` (S, E required; N, W, T optional), carved by `vox3d.js` `hull`, placed by `vista3d.js`
  `landmarksOf` (`LAND`: behind the hall from the first view, radii 5.2 / 6.6 Rh, S toward the hall), drawn as kind 3
  in the towers' one instanced draw, the field cleared under them (`clearOf`). Frame cost: towers 8524 -> 8346, plus
  2970 landmark faces, 11316 instances in one draw (+33 %).
- Delta: the first "never hides the hall" gate (a sight line test) stayed green at 3x height: vacuous. Replaced by
  the structural bound (every landmark beyond the farthest attenuated eye, `INSIDE` x the inner radius), proven red.
- Added by the coordinator: the vista chars `f` (always lit, at most `FIRE_MAX` 1.5 % of a layer's ink) and `s`
  (smoke: the haze `SMOKE` toward slot 2, clear in 3D and in the tower contract).
- Delta: the browser shots of part 1 are `.jpg` (the capture tool's format), not `.png`.

### Part 2: the sky

- Sheet: frames `sky <name>` (at most `SKY_MAX` 3, `SKY_PX` 128 square, slots only) with the anchor `{ x, up, az, el }`;
  the stars `anchors.stars: { density }` (0 < density <= `STARS_MAX` 0.004). Checked by `artcheck.js` `checkVista`
  (`skyRgb`: a slot halfway to the haze, `SKY_HAZE`; no brighter than the ink's `lit`, never red). Selected with the
  vista (`sprites.js` `SKY`).
- Delta from the proposal: the brightness rule is "no brighter than the ink's `lit`" day and night (one rule), not
  "darker than the flame by night". Extra slots work as proposed (`themepack.js` accepts any one-char key in the vista
  inks; `checkVista` wants it in both).
- 2D: `vistaview.js` `drawSky` (stars tiled from the scene's origin, then the bodies at `vista.js` `skyAt`, clipped
  above the horizon) in the corners and the margins; the glass `Q` / `R` in flat (`glassMap`, the whole hall's wall
  width from `scene.js` `winW`) and 39° (`isohall.js` `glassIn39` returns 2).
- 3D: the sky pass reads `vista3d.js` `skyOf` (directions, an atlas day over night on texture unit 3, made only for a
  sky with bodies); stars by `h3` on the ray's cell (`STAR_CELL` px of `SKY_DEG`); both faded in by
  smoothstep(0, 0.14) of sine elevation (about 8 degrees), the haze band laid over them.
- `SKY_DEG` = 0.05 degrees per art px: measured, the default hall's north wall at the first view (800 x 500) is 34.4
  degrees over 692 art px = 0.0497. Gated within 15 % in `vista3d.test.mjs` (0.04 and 0.06 both red).
- Finding (open): with today's inks a body is faint. Each world's slot 4, hazed, is only 18 to 31 luminance above its
  sky's top colour, less near the horizon where the gradient is lighter. A body placed low in 2D (up under ~150 art
  px) nearly vanishes into the gradient. A world that wants a readable moon adds a lighter extra slot (`5`) to both
  vista inks and draws the body in it (documented in the guide's *The sky*); `SKY_HAZE` 0.5 stays.
- Delta: in 3D a star is a whole cell (about 2 art px of angle); in 2D a star is the cell's first px (1 art px).
- Delta: the 3D star (a cell's whole) against the 2D star (its first px), and the 2D stars repeat every `STAR_TILE`
  (256 art px) and do not fade near the horizon (the layers cover the low sky); the 3D stars do not repeat.
- Delta: the `SKY_DEG` gate holds at the test's 800 x 500 aspect only (the first view's distance depends on it). The
  under-8 degrees cover is gated on the shader's source order; its behaviour was seen live (a body at el 4 sunk).

### Part 2: perturbations (each red; tools: a Python mutator, the file restored after each)

| Mutation | File | Red in |
|---|---|---|
| no SKY_MAX count | artcheck.js | vistasky |
| no brightness / red gate | artcheck.js | vistasky |
| stars bound 1 | artcheck.js | vistasky |
| el from -90 | artcheck.js | vistasky |
| bodies unsorted | sprites.js | vistasky |
| body unhazed | vista.js | vistasky |
| star density doubled | vista.js | vistasky |
| glass sky dropped | vista.js | vistasky |
| sky over a building | vista.js | vistasky |
| glass mix 0.5 | vista.js | vistasky |
| 39° glass sky dropped | isohall.js | vistasky |
| drawSky: no stars; body unscaled; clip to the horizon + 1 | vistaview.js | vistasky |
| SKY_DEG 0.04; 0.06 | vista.js | vista3d |
| az sign | vista3d.js | vista3d |
| haze before the bodies; no fade | hall3d.js | vista3d |
| nb unset | hall3d.js | vista3d |
| night atlas = day | vista3d.js | vista3d |

### Proof (2026-12-19)

Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, one at a time: 63 files, 63 exit 0 (the vista ones: `art ok`,
`artcheck ok`, `sprites ok`, `vista ok`, `vista39: ok`, `vista3d: ok`, `vistasky: ok`, `vistaview: ok`, `vox3d ok`,
`isohall ok`, `themepack vista3d ok`, `themes` exit 0 with its expected `boom` line).

Browser (a fixture sky injected at runtime into the page's sheet; no art file edited): flat (the glass, offscreen
render with and without: 331 px change, only at the two windows behind bodies), 39° day and night (bodies, stars,
the margins), 3D day (a moon at el 10 whole, a planet at el 4 sunk) and night. The flat margins were not seen live:
the preview's hall fills the window (the 39° margins, seen, use the same `drawSky`). Shots in
`%LOCALAPPDATA%/Temp/vista-p1/shots/M-*` (.jpg and .png: the capture tool's formats).
