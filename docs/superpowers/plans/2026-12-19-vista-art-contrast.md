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

## Tasks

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

(filled in at the end)
