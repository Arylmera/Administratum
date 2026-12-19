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
