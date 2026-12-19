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

(filled at the end)
