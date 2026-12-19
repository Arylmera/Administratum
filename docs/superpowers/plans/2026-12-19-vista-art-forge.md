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
  P9 a night lit `#ffe0b0` (dimmer than the flame); P10 / P11 a day / night haze darker than slot 3 (the haze rule).
- **Deltas from the spec / brief**:
  - The pour's glow is a small patch of slot 4 against slot 1 at the foot of a near furnace hall, below the horizon:
    2D only (rows below the horizon are not drawn in 3D) and not emissive. No char is lit by force (`w` lights by a
    hash, 1-2 %), and a warm or bright slot 4 would light every 3D roof. A real glow needs a mechanism (open question).
  - No smoke plumes in far / mid / near: a plume would extrude into a tower in 3D and can join two runs. The smog is
    the procedural part's.
  - Pipe runs only below the horizon (a pipe between halls is the bridge perturbation); above it pipes run down one
    works facade per near works block.
  - No hoist line free under a crane's jib (a second span in its rows).
  - `vista3d` left at the default (towers).
