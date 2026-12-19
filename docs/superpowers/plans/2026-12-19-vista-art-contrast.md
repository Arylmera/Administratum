# Vista phase 2, world E: the Ordo Hereticus layer art (theme `contrast`)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` ("What a vista is", "Colours", "Restraint", Phase 2 D12-D20,
D19 row E). Pilot: `tools/vista_art/tier2.mjs`, plan `2026-12-19-vista-art-administratum.md`.
Write set: `tools/vista_art/contrast.mjs`, `ui/art/contrast/vista.png`, `ui/art/contrast/vista.json`,
`ui/art/contrast/theme.json` (the `art` entry, `ink.vistaDay`, `ink.vistaNight`), this plan.

## The world

Distant pyres (small fire glows low), columns of smoke, gibbets and scaffold towers, a grim walled town with a
tribunal tower as the landmark in `mid`. Dark at every hour: a smoggy dusk by day, near black by night; only the fires,
glows and windows are bright, and they stay small. Same sizes and horizons as the pilot (`kit.mjs`).

| Layer | Content |
|---|---|
| `far` (2 shades) | Smoke columns, scaffold towers, small gibbets, watchtowers, lost in the smog |
| `mid` | The walled town: narrow gabled houses, watchtowers, a chapel spire, merlons on the wall top, two pyre smokes, the tribunal tower (landmark); below the horizon the curtain wall with a gate and two torches |
| `near` | Pyres (a stake on a pile, flames, a smoke column), gibbets with a cage, execution scaffolds (lattice, a deck, a hut or a gallows); fire glow on the ground under each pyre |
| `low` (2 shades) | The smog crests |

The tower contract (`ui/art.test.mjs`: one base, one span per row, 2 clear columns between towers, seam columns
clear) shapes the motifs: a cage hangs tight under its arm with a dark brace between it and the post; a scaffold's
lattice is drawn in shades inside a solid silhouette; crenels are shades, merlons on the wall top are tiny towers;
the wall itself lies below the horizon, where nothing is extruded. The generator throws on a row with a gap.

## Tasks (as planned)

1. Add `"vista"` to `art` and the two inks in `theme.json`; draft `contrast.mjs`; run `node tools/vista_art.mjs contrast`.
2. Gates: `node ui/art.test.mjs`, `node ui/theme.test.mjs`, `node ui/sprites.test.mjs`, `node ui/artcheck.test.mjs`. Prove
   each gate sees this theme (perturbations below).
3. Look: `ui/sprites.html` (VISTA rows, column E), `tools/preview.html` flat, 39° and 3D, day and night, beside the pilot.
   Two passes at least. Screenshots `C:\Users\guill\AppData\Local\Temp\vista-p1\shotsE-*.png`.
4. Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once (baseline before any change: 61 files, all green).

## Gates relied on and their perturbations

| Gate | File | Perturbation (each red, then reverted) |
|---|---|---|
| Seam columns clear | art.test `towersOf` | ink in near column 0 above the horizon |
| 2 clear columns | art.test `towersOf` | a mid merlon moved 1 column from a house |
| One base | art.test `towersOf` | a floating cage (row hz-1 cleared under a gibbet) |
| One span per row | art.test `towersOf` | a `.` inside a scaffold row |
| Window 2x2 cell | art.test | a near window shifted 1 px |
| Slots of the inks | `checkVista` | a `5` in mid |
| Night lit not red, dimmer than flame | theme.test | night `lit` `#c03020`; night `lit` `#ffd080` |
| Haze over slot 3 | theme.test | day `haze` darker than slot 3 |

## As built

- **Layers**: as in the table above. `mid` holds the tribunal tower (30 px base, 109 rows: plinth with a great door,
  shaft, gallows balcony with its cage, belfry with a bell, a crown of spikes by shade, a needle with the witch-light)
  over the town gate. Smoke leans with one wind (`WIND`) and billows; its edges are ragged by a seeded jitter.
- **Inks** (`theme.json`): day `1` `#191617`, `2` `#252022`, `3` `#352e2c`, `4` `#4a3424`, sky `#1c1718` -> `#4a3226`,
  haze `#3e3330`, deep `#0e0b0b`, lit `#c8863a`; night `1` `#060505`, `2` `#0b0909`, `3` `#120f0e`, `4` `#1c140f`,
  sky `#030303` -> `#120c09`, haze `#171312`, deep `#020202`, lit `#a8682a` (luma 113, flame 155; g/r 0.62).
- **Fire (coordinator decision, option A)**: a `w` cell lights only by hash (1 % day, 2 % night), so pyres cannot use
  it; slot 4 is every 3D roof (`vista3d.js`), so an ember slot 4 turned every roof orange
  (`shotsE-3d-day-ember4.jpg`). Shipped: slot 4 a dim brown, all fire behind `FIRE` in `contrast.mjs` (pyres,
  torches, witch-light, the fires under the smoke, the ground glow). The pyres are faint in 2D until then
  (`shotsE-39-day-dim4.png`).
- **Open follow-up**: when worker M's always-lit char `'f'` (painted in `ink.lit`, no hash, a lit texel in 3D) is merged,
  set `const FIRE = 'f'` in `tools/vista_art/contrast.mjs` and run `node tools/vista_art.mjs contrast`. Re-check
  restraint: the fire pixels (far 54, mid 52, near 650, counted as slot 4 in the frames) would then all be lit.
- **Perturbations** (each red on its own gate, then restored from git; mutator applied to the drawn frames):
  ink in near column 0 (seam columns); a post 1 clear column from a mid tower (2 clear columns; a first, wrong mutation
  that only widened a tower stayed green and was replaced); a floating pixel over near (one base); a hole in a
  scaffold row (one span); a mid window cell widened by a stray `w` 2 px right (2x2 cell); a `5` in mid (`checkVista`); night lit `#c03020`
  (not red); night lit `#ffd080` (outshines the flame, `OUTSHINE` set); day haze `#201a1a` (haze over slot 3).
- **Deltas from the spec**: cages hang tight under their arm with a dark brace between cage and post, and scaffold
  lattices and crenels are shades inside solid silhouettes (the one-span rule); the curtain wall lies below the horizon
  (above it, a wall would extrude to a cube in 3D); smoke columns extrude to leaning towers in 3D; the pyres are not the
  lit colour yet (above).
- **Looked at** (final art, hard reload each): `ui/sprites.html` VISTA rows of column E (`shotsE-sprites-mid-final.jpg`);
  `tools/preview.html` 39° day (`shotsE-39-day-dim4.png`) and night (`shotsE-39-night-final.png`), 3D day
  (`shotsE-3d-day-final.jpg`) and night (`shotsE-3d-night-final.jpg`), flat day and night (`shotsE-flat-night-final.png`:
  the glass shows only the two-tone silhouette, the vista barely reads there); the pilot in 39° day
  (`shotsE-pilot-39-day.png`) and 3D day (`shotsE-pilot-3d-day.jpg`). Earlier passes: `shotsE-39-day-pass1.png`,
  `shotsE-39-day-pass2.png`, `shotsE-39-night-pass2.png` (night slot 4 then `#3a200e`), `shotsE-3d-day-ember4.jpg`
  (option a). All in `C:\Users\guill\AppData\Local\Temp\vista-p1\`. Not seen: the flat view's margins (the window was
  too narrow to show them).
- **Tests**: `node ui/art.test.mjs` -> `art ok`; `node ui/theme.test.mjs` -> `theme ok`; `node ui/sprites.test.mjs` ->
  `sprites ok`; `node ui/artcheck.test.mjs` -> `artcheck ok`; `node ui/themes.test.mjs` exit 0 (its last stderr lines
  are fixture output). Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once at the end: 61 files, 0 failures (61/61
  at baseline too). Galleries and Orca banners not regenerated (the coordinator's, at integration).
- **Open questions**
  - **Q1 — the FIRE switch.** One line only if M's mechanism makes `checkVista` accept `'f'` and keeps `'f'` out of the
    2x2 even-grid cell gate: the flame tongues, torches and ground glow sit on odd offsets. Run `node ui/art.test.mjs`
    after the switch; snap the fire shapes if a cell gate applies.
  - **Q2 — smoke in 3D.** The smoke columns extrude into solid leaning voxel towers. Keep them, or later add a
    non-extruded char (a mechanism change)? A choice for the coordinator or the user.
  - **Q3 — fire at night.** Until `'f'` lands, the pyres are invisible at night: slot 4 `#1c140f` is darker than the
    haze. Accepted under the interim slot 4; not a bug.

## Wave 2 (task R: Forge, Malleus, Hereticus follow-up)

Gates and their perturbations: the forge plan's Wave 2 section (shared by the three worlds). Answers Q1 and Q2 above:
`f` and `s` landed (commit 211baf6).

**Tasks**
1. `FIRE = 'f'`. In `f`, the near layer measures 1.85 % (650 px): the pyres' flames and the ground glow shrink under
   1.5 % (embers in slot 1 at the flames' edges, a thinner glow).
2. Smoke columns in `s` (the `k`/`K` shape chars): clear in 3D, so the leaning stair-stepped towers go. The plume keeps
   its lit and shade sides in 2D only if a second smoke tone exists; `s` is one colour, so the roll bands go.
3. Slot 4 leaves the fire: in 2D the layers no longer use it, it is only the 3D roofs. Pick a neutral roof tone a step
   over slot 3 instead of the ember brown.
4. Landmarks `tools/vista39_art/contrast.mjs` -> `ui/art/contrast/vista39.*`, `vista39` in the art list: `tribunal`
   (the tribunal tower, sorts first: behind the hall), `watchtower`, `witchpyre` (a pyre on its scaffold, `f` flames).
5. The browser passes.

### Wave 2 as built

- **Fire in `f`**: far 54 px (0.35 %), mid 52 (0.16 %), near 190 (0.55 %). The pyres' flames narrowed (10 at the
  foot down to 2, a dark edge on each tongue, the stake dark through them), the ground glow one dithered row.
- **Smoke in `s`**: one char, so a plume's shade is thin smoke (`K`, dithered with clear) on its right edge, its
  waists and its head. In 3D the smoke is clear: the stair-stepped smoke towers of wave 1 are gone.
- **The lit columns** (first 3D pass, `contrast-3d-day-pass1-litcolumns.jpg`): a far or mid plume's fire sat on the
  horizon, so with the smoke clear its tower was only `f` rows, and the lowest tier stretches to the sea: huge lit
  columns. Every fire now stands on a dark pile (2 rows).
- **Slot 4** is no layer's any more (in 2D the layers never draw it): it is the 3D roofs' only. The ember brown
  `#4a3424` / `#1c140f` gave orange roofs; now a neutral step over slot 3, `#433a37` / `#181413`.
- **Landmarks** (`tools/vista39_art/contrast.mjs`): `tribunal` (48x132; a `T` plan cuts the gallows arm to its beam
  and the cage to its own square), `watchtower` (octagonal), `witchpyre` (a braced trestle, the pile, the stake, 12 px
  of fire per view). The witch-light on the tribunal's needle trimmed to 2x2 after the 3D look.
- Q1 and Q2 above are answered by the mechanism (commit 211baf6). Q3 (fire at night) is gone: `f` is lit at night.
- Proof, tests, shots: the forge plan's "Wave 2 as built".
