# Vista phase 2: the Ordo Machinum (forge world) layer art

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` ("What a vista is", "Colours", "Restraint", Phase 2 D12-D20,
D19 row B). Pilot: `tools/vista_art/tier2.mjs`, plan `2026-12-19-vista-art-administratum.md`.
Write set: `tools/vista_art/forge.mjs`, `ui/art/forge/vista.png`, `ui/art/forge/vista.json`,
`ui/art/forge/theme.json` (the `art` entry, `ink.vistaDay`, `ink.vistaNight`), this plan.

## Tasks

1. Draw the forge world in `tools/vista_art/forge.mjs` (kit.mjs sizes and horizons, helpers copied from tier2.mjs):
   `far` smoke stacks, cooling towers, distant halls (2 shades, no window); `mid` furnace halls with vents, stacks,
   cooling towers and the landmark, a cog-crowned manufactorum; `near` cranes, a blast furnace, close furnace halls with
   pipes down the shafts, the pour's glow small and low below the horizon; `low` slag heaps in the smog.
2. Add `vista` to `art` in `ui/art/forge/theme.json`, with whole `ink.vistaDay` and `ink.vistaNight` (smoggy rust
   dusk by day, near black by night, amber lit, never red). Keep the default `vista3d` (towers).
3. `node tools/vista_art.mjs forge`, then the gates below, one file at a time.
4. Prove each gate by its perturbation (do it, see red, revert).
5. Look at it: `ui/sprites.html` (VISTA rows, column B) and `tools/preview.html` flat, 39° and 3D, day and night,
   beside the pilot. Two passes at least. Screenshots in `%LOCALAPPDATA%\Temp\vista-p1\shots\B-*.png`.
6. Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once.

No new test: the existing gates walk every themed vista once `forge` lists one (`ART.themed.forge.vista`), so the
forge's own art turns them on. `ui/art.test.mjs` and `ui/theme.test.mjs` are outside the write set.

## Gates relied on, and their perturbations

| Gate | File | Perturbation (in forge.mjs or theme.json, reverted) |
|---|---|---|
| checkVista: slots of the inks, seam below the horizon | `ui/art.test.mjs` | a `'5'` pixel in mid; a hole in near's column 0 below the horizon |
| 3D contract: columns 0 and W-1 clear, towers 2 apart, one base, one span per row | `ui/art.test.mjs` towersOf | ink in near column 0 above the horizon; a 1-row bridge between two mid towers; a pixel beside a crane's jib with 1 clear column |
| windows: whole 2x2 cells on the even grid | `ui/art.test.mjs` | one near window shifted 1 px |
| inks: keys, `#rrggbb`, lit not red, night lit dimmer than the flame, haze lighter than slot 3 | `ui/theme.test.mjs` | drop `deep` from vistaNight; a red lit; a night lit brighter than the flame; a day haze darker than slot 3 |
| own vista wins, whole | `ui/sprites.test.mjs` | none needed: it already derives from the art (`mineOf`) |

## As built

- **Structures** (`tools/vista_art/forge.mjs`, seeded): `stack` (flared foot, banded shaft tapering 2 px, a lip,
  sometimes a gallery ring), `cooling` (hyperbolic waist at 72 %), `works` (2-3 tiers stepped back to one side, vents,
  a stack on top), `holder` (a gas holder: guide columns, bands, a low dome; mid only), `hall` (vent wall, gabled roof,
  monitor ridge, one stack), `crane` (lattice mast, cab and machinery house against the mast, jib and counter-jib,
  A-frame peak; near), `furnace` (a blast furnace: bosh swell, top house, bleeder stack; near), and the landmark
  `manufactorum` (mid): buttressed plinth, two tiers, a sloped roof, a tower, a neck and a cog (ten teeth, one on top,
  a rim, six spokes, a hub and its axle). Copied from tier2.mjs: `spansOf`, `windows`, `layout` (paint adapted).
- **Inks** (`ui/art/forge/theme.json`): day a rust-brown smog (sky `#1f1613` -> `#4e3220`, haze `#43332a`), night
  near black with a haze a step above slot 3; lit amber `#cc8a3c` / `#a46c2e` (g >= 0.55 r; night under the flame).
  Slot 4 (roofs in 3D, caps and lit edges in 2D) stays dull rust, never emissive.
- **First draft passed every gate**; the visual passes changed the art, not the gates. Pass 1 (sprites viewer):
  mid read as a village of gabled houses with thin sticks; the cog was cut by the frame top and read as a blob.
  Pass 2: works blocks, gas holders and thicker tapered stacks; vents sparser; the cog redrawn with spokes and its
  heights derived from the space left (it throws if it overflows); the day sky toned down toward the pilot's
  brown-grey after comparing the 39° corners.
- **Perturbations**, each red on its own gate, then restored from git (throwaway script outside the repo):
  P1 ink in near column 0 above the horizon (seam columns); P2 a 1-row bridge between the first two mid towers (one
  base); P3 a far pixel 1 clear column from a tower (2 clear columns); P4 the top row of a near window moved 2 px, its cell split (2x2 cell);
  P5 a `'5'` in mid (checkVista: not a slot); P6 a hole in near column 0 below the horizon (checkVista: seam);
  P7 `deep` dropped from vistaNight (the theme loader: `ink.vistaNight.deep: required`); P8 a red day lit (not red);
  P9 a night lit `#ffe0b0` (dimmer than the flame); P10 / P11 a day / night haze darker than slot 3 (the haze rule); P12 a `.` inside the cog's hub row, above the
  horizon (one span per row: `the tower at x 176..225, row 7: one span`).
- **Deltas from the spec / brief**:
  - The pour's glow is a small patch of `GLOW` (slot 4 for now) against slot 1 at the foot of a near furnace hall, below the horizon:
    2D only (rows below the horizon are not drawn in 3D) and not emissive. No char is lit by force (`w` lights by a
    hash, 1-2 %), and a warm or bright slot 4 would light every 3D roof. Seen: a faint rust shape by day, gone at night: not a glow yet.
  - No smoke plumes in far / mid / near: a plume would extrude into a tower in 3D and can join two runs. The smog is
    the procedural part's.
  - Pipe runs only below the horizon (a pipe between halls is the bridge perturbation); above it pipes run down one
    works facade per near works block.
  - No hoist line free under a crane's jib (a second span in its rows).
  - `vista3d` left at the default (towers).
- **Open follow-up: the glow switch.** Worker M adds `f`, an always-lit layer char painted in the vista ink's `lit`.
  When it lands, set `GLOW = 'f'` in `tools/vista_art/forge.mjs` (every glow pixel is painted with it), regenerate
  (`node tools/vista_art.mjs forge`) and look at the pour again.
- **Judgment call**: the day sky (`#1f1613` -> `#4e3220`) is warmer and more rust than the spec's brown-grey with
  an ochre glow, as this world's identity; toned down once after comparing with the pilot. One line to revert.

## Proof

- `node tools/vista_art.mjs forge`: writes `ui/art/forge/vista.png` + `.json`; a second run leaves git clean.
- One file at a time: `node ui/art.test.mjs` -> `art ok`; `node ui/theme.test.mjs` -> `theme ok`;
  `node ui/sprites.test.mjs` -> `sprites ok`; `node ui/vista.test.mjs` -> `vista ok`; `node ui/vista3d.test.mjs` ->
  `vista3d: ok`; `node ui/vistaview.test.mjs` -> `vistaview: ok`; `node ui/flathall.test.mjs` -> `flathall ok`.
- Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, in sequence: 61 passed, 0 failed.
- Looked at (served on 127.0.0.1:8247): `ui/sprites.html` VISTA rows B245-B248, `tools/preview.html` forge 39° day
  and night, 3D day and night, flat day and night (the windows' glass), the pilot 39° day and 3D day beside it.
  Shots in `%LOCALAPPDATA%\Temp\vista-p1\shots\`: `B-sprites-mid-pass1.png`, `B-sprites-mid-pass2.png`,
  `B-sprites-low-slag.png`, `B-39-day-pass1-full.png`, `B-39-day-pass1-corner.png`, `B-39-day-pass2-left.png`,
  `B-39-day-pass2-right.png`, `B-39-night-full.png`, `B-39-night-corner.png`, `B-3d-day.png`, `B-3d-night.png`,
  `B-flat-day-windows.png`, `B-flat-night-windows.png`, `B-pilot-39-day-corner.png`, `B-pilot-3d-day.png`,
  `B-pour-near-day-night-x8.png` (rendered from the inks by a throwaway script, not the app).
- Not looked at: the flat view's `#vista` margins (the browser window filled the stage, so no margin showed); the
  pilot in the flat view.

## Wave 2 (task R: Forge, Malleus, Hereticus follow-up)

One worker for the three wave-1 worlds; each plan gets its own section, this one also holds the shared gates.

**Tasks**
1. The pour's glow: `GLOW = 'f'` (always lit, `ink.lit`). Plumes in `s` (smoke and steam, clear in 3D) off the stacks,
   the cooling towers and the furnace: the plumes wave 1 had to leave out.
2. Slot 4 with the glow gone from it: check it still reads as the 3D roofs (39°, 3D, day and night).
3. Landmarks `tools/vista39_art/forge.mjs` -> `ui/art/forge/vista39.*`, `vista39` in the art list: `manufactorum`
   (the cog-crowned works, sorts first, so it stands behind the hall), `refinery` (a cooling tower and its stacks),
   `titancrane` (a titan-sized gantry crane).
4. Look in the browser (sprites.html, preview.html: flat, 39°, 3D, day and night), two passes at least, against the
   pilot.

**Gates relied on (shared by the three worlds), and the perturbation that must turn each red**

| Gate | Where | Perturbation |
|---|---|---|
| `f` restraint, at most 1.5 % of a layer's ink | `checkVista` via `node ui/art.test.mjs` | contrast near with its wave-1 pyres in `f` (1.85 %) |
| 3D tower contract (seam columns, 2 clear columns, one base, one span) | `towersOf`, `node ui/art.test.mjs` | an `f` pixel one clear column off a tower |
| Smoke is clear in 3D | `towersOf` (`s` -> `.`), `vista3d.js` `CLEAR` | a plume char changed to slot 2 where it touches a tower: one-span red |
| Windows whole 2x2 cells on the even grid | `node ui/art.test.mjs` | a stray `w` beside a cell |
| Landmarks: 2 to 4, views valid, `f` share, no `s`, windows 2x2 | `checkVista39` and the art test's landmark loop | one `s` in a view; a world cut to 1 landmark |
| Vista inks: keys, hex, lit not red, night lit under the flame, haze over slot 3 | `node ui/theme.test.mjs` | a night `lit` of `#c03020` |

### Wave 2 as built (shared proof for the three worlds)

- **Forge.** `GLOW = 'f'` (20 px, 0.05 % of near). Plumes in `s`: `plumes()` in `tools/vista_art/forge.mjs`, its own
  seeded stream (the layout and the windows keep their bytes), painted only into clear cells, off 70 % of the stacks'
  lips and every cooling tower that has 8 rows of room; far 1782, mid 1149, near 457 `s` px. Slot 4 kept (`#463024`
  day): in 3D the stepped roofs read as rust, in keeping with the world. Landmarks: `manufactorum` (56x160, a cog
  with open spokes, its furnace mouth in `f`), `refinery` (a round plan `T`), `titancrane` (a ladle brimming in `f`).
- **Perturbations**, each red on its own, then restored with `git checkout` and regenerated (the tree came back clean:
  the regenerated sheets are byte-identical), mutator `%TEMP%\vista-p1\perturb.py`:
  - P1 `f` restraint, layer: the wave-1 Hereticus pyres in `f` (650 px, 1.8 %): `node ui/art.test.mjs` red,
    `vista: 'near': 650 'f' pixels, 1.8 % of its ink: at most 1.5 %`.
  - P1b `f` restraint, landmark: the witchpyre's flames x6: `node tools/vista39_art.mjs contrast` refuses,
    `'witchpyre S': 92 'f' pixels, 5.2 % of its ink`.
  - P2 tower contract: an `f` pixel one clear column off a near tower: `towers at x 67 and 86 at least 2 clear columns apart`.
  - P3 smoke clear in 3D: Hereticus mid smoke as slot 2: `the tower at x 46..64, row 13: one span`.
  - P4 no `s` in a landmark: `contrast/vista39 (artcheck.js checkVista39)`.
  - P5 2 to 4 landmarks: Malleus cut to one: `night/vista39: 1 landmarks, 2 to 4`.
  - P6 landmark windows: a stray `w`: `forge/vista39 manufactorum S: the window at 21, row 36 is a whole 2x2 cell`.
  - P7 vista inks: Malleus night `lit` `#c03020`: `night: ink.vistaNight.lit #c03020 is not red`.
- **Tests** (last line): `node ui/art.test.mjs` -> `art ok`; `node ui/theme.test.mjs` -> `theme ok`;
  `node ui/sprites.test.mjs` -> `sprites ok`; `node ui/vista.test.mjs` -> `vista ok`; `node ui/vista39.test.mjs` ->
  `vista39: ok`; `node ui/vista3d.test.mjs` -> `vista3d: ok`; `node ui/artcheck.test.mjs` -> `artcheck ok`;
  `node orca-plugin/banner.test.mjs` -> `orca-plugin banner: ok` (the banners do not draw the vista). Every
  `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, in sequence: 63 passed, 0 failed.
- **Looked at** (served with `Cache-Control: no-store` on 127.0.0.1:8264: Chrome kept the old theme.json under plain
  `http.server`), each world in each view, the final art unless named a pass:
  - Forge: sprites VISTA near (B247) and VISTA39 rows; 39° day and night; 3D day (default pitch, and a low pitch for
    the landmarks) and night; flat day and night.
  - Malleus: sprites VISTA near (D247, the braziers up close) and VISTA39 rows; 39° day and night; 3D day and night;
    flat day and night.
  - Hereticus: sprites VISTA near (E247) and VISTA39 rows; 39° day (pass 1 and final) and night; 3D day (three passes:
    lit columns, slot 4, final) with the landmarks, and night; flat day and night.
  - The pilot (Ordo Administratum) beside them: 3D day, 39° day, flat day.
  - Shots in `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\` (`forge-*`, `night-*`, `contrast-*`; the pilot's as `forge-pilot-*`). Most are `.jpg` (the
    browser tool's screenshots), the zoomed crops `.png`.
  - Not seen: the flat view's `#vista` margins (the window filled the stage).
- **A trap for every world** (worth a line in `docs/theme-packs.md`, not in this write set): in 3D a tower's lowest
  tier is stretched down to the sea (`vista3d.js` `boxesOf`). A tower whose base rows are `f` (a fire on the horizon
  under a clear `s` plume) becomes a lit column the height of the field. Stand every fire on a dark row. And a flame
  as wide as its tower lights whole tiers: keep `f` narrower than the tier it sits in.
- **Catalogue rows.** Each new landmark name adds a VISTA39 row after the base ones; `cathedral` and `manufactorum`
  share the base rows. The numbers move as other worlds' landmarks merge: `node tools/sprite_sheet.mjs --list`. The
  galleries are the coordinator's to regenerate.
- **Open questions**
  - **Q1 — the lit-column trap, for every world** (above): workers drawing fires and smoke now should stand each fire on
    a dark row and keep it narrower than its tier. Worth a line in `docs/theme-packs.md` (outside this write set).
  - **Q2 — the Hereticus near pyre in 3D** still shows a few lit bands (each flame row is its own tier, its faces lit in
    the middle: `contrast-3d-day-pass3.jpg`). It reads as a pyre burning on its pile, small beside the hall; its tower
    is short (about 17 rows), so it is never a great spire (those come from the tallest third of the pool). Keep it, or
    keep the flames to 2D only (a mechanism: an `f` the extruder treats as body)?
  - **Q3 — slot 4.** Hereticus slot 4 is now a neutral roof (`#433a37` / `#181413`); Forge (rust) and Malleus (violet
    slate) keep theirs. The user may prefer one rule for all roofs.
  - **Q4 — Malleus night lit** stays the pale violet witch-light `#7c6e9c`, as recommended; the user may change it.
