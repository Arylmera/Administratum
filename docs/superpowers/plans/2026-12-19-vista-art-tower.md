# Vista phase 2: the Arcane Tower vista (theme `tower`, column L)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` ("What a vista is", "Colours", "Restraint", Phase 2
D12-D20, D17, D18, D19 row L). Pilot: `tools/vista_art/tier2.mjs`. Guide: `docs/theme-packs.md` "The vista", "The
sky", "Landmarks".
Write set: `tools/vista_art/tower.mjs`, `tools/vista39_art/tower.mjs`, `ui/art/tower/vista.*`, `ui/art/tower/vista39.*`,
`ui/art/tower/theme.json` (the `vista` and `vista39` art entries, `ink.vistaDay`, `ink.vistaNight`, `vista3d`), this
plan. `ui/art/tower/walls.*` only with the coordinator's agreement.

The world: the wizard's tower stands above a sea of clouds among mountain peaks. No city: `vista3d: "none"` (3D draws
the sky, the sea and the smog, plus the landmarks); the sea and the smog are the cloud sea, in a cold dark blue-grey.
A moon (a sky body) and sparse stars. Dark at every hour: a cold violet-grey dusk by day, near black by night. The only
bright things are small: one or two lit tower windows (`f`) and the moon, dim.

## Tasks

1. Layers in `tools/vista_art/tower.mjs`: `far` a distant range (two shades, small snow caps), `mid` the main peaks
   (lit and shadow faces, snow caps in a lighter slot) with a ruined keep on a crag, `near` close crags and a slender
   far tower with a lit window, `low` the cloud sea's billowing tops. Cloud wisps (`s`) at the mountains' feet.
2. `node tools/vista_art.mjs tower` -> `ui/art/tower/vista.*`; `vista` in the theme's `art`; whole inks; `vista3d`.
3. The moon (`sky moon`) and the stars: needs the writer to carry sky frames and anchors (asked the coordinator).
4. Landmarks in `tools/vista39_art/tower.mjs` (2 to 3: a wizard's tower on a crag, a floating rock with a ruin, a
   stone arch); `node tools/vista39_art.mjs tower`; `vista39` in `art`.
5. The window glass: the theme's WINDOW paints a sunny scene; reconcile (asked the coordinator).
6. Gates one file at a time, each proven by its perturbation; then every `ui/*.test.mjs`, `orca-plugin/*.test.mjs`.
7. Look: `ui/sprites.html` (VISTA, VISTA39 rows, column L), `tools/preview.html` flat, 39°, 3D, day and night, beside
   the pilot; two passes at least; shots `%TEMP%\vista-p1\shots\tower-*.png`.

## Gates relied on, and their perturbations

| Gate | Where | Perturbation (red expected) |
|---|---|---|
| Seam, slots, horizon, `f` restraint (`checkVista`) | `ui/art.test.mjs` | a cut seam column in tower's mid; a `9` char |
| Windows whole 2x2 cells on the even grid | `ui/art.test.mjs` | one `w` shifted by 1 px |
| `vista3d: "none"` skips the tower contract | `ui/art.test.mjs` `towersOf` | `vista3d` removed: the mountain ridges fail the one-span rule (red) |
| Landmarks: 2 to 4, views, sizes, slots (`checkVista39`) | `ui/art.test.mjs` | one landmark only |
| Inks: exact keys, hex, lit not red, night lit dimmer than the flame, haze lighter than slot 3 | `ui/theme.test.mjs` | a night `lit` brighter than the flame; a haze darker than slot 3 |
| Sky body no brighter than `lit`, never red | `checkVista` (`skyBad`) | slot 4 day lighter than `lit` |

## As built

- **Layers** (`tools/vista_art/tower.mjs`, seeded): every layer is a range of peaks laid round the tiling width (x
  wraps), drawn tallest first so lower peaks stand in front. A peak: jagged slopes (a bounded walk), a main ridge that
  wanders down from the summit (west of it in shadow, east of it lit by the moon), spurs with a shadowed facet on their
  west side, a snow cap with a jagged line and V-shaped snow tongues down the couloirs. `far` (slots 1, 2, snow 2/3)
  carries a needle tower with one lit window; `mid` (1, 2, snow 3/4) a ruined keep on a crag (a turret with a lit
  window, a dark window, a broken wall stub); `near` (1, 3, snow 3/4, little snow) a slender tower with a balcony, a lit
  window and a dark one. Cloud wisps (`s`) at the feet. `low`: five bands of billows, small at the horizon, larger
  toward the viewer, rims toward the moon in `3`, solid everywhere.
- **Sky**: `sky moon` (27 px, a gibbous moon: the lit part in the extra slot `5`, the shadowed limb and maria in `4`),
  anchor `{ x: 0.72, up: 122, az: 40, el: 13 }` (el 22 was above the 3D frame at every pitch I tried); stars 0.0015.
- **Landmarks** (`tools/vista39_art/tower.mjs`): `spire` a wizard's tower on a crag (lit window under the eaves),
  `isle` a floating rock with a ruined hall and broken tower, `arch` a great stone arch.
- **Inks**: a cold violet-grey dusk by day (`haze #363b4c`, sky `#15162a` -> `#3c3a4e`), near black by night; `lit`
  warm candle (`#c89a5c` day, `#9c7444` night: dimmer than the flame `#ffb050`, not red); slot `5` the moon.
- **Window**: `ink.windowVistaDay` / `windowVistaNight` (coordinator's mechanism ff194dd): all glass slots one dark
  dusk colour, so the painted sun, hills and stars go and the vista's silhouette and moon tint show. Plates keeps the
  sunny pane.
- **vista3d "none"**: 3D shows the sky, the moon, the stars, the cloud sea (haze) and the three landmarks. The hall
  floats over the cloud sea (no spire under it in a world with no city).

## Proof

| Gate | Perturbation | Result |
|---|---|---|
| windows 2x2 (`art.test.mjs`) | a lone `w` in mid at 5,131 | red: "the window at 5,131 is a whole 2x2 cell on the even grid" |
| `vista3d: none` skips the tower contract | `vista3d` removed | red: "tower vista far: columns 0 and 415 clear above the horizon" |
| 2 to 4 landmarks | `spire` alone | red: "tower/vista39: 1 landmarks, 2 to 4" |
| night lit < flame (`theme.test.mjs`) | night lit `#ffd890` | red: "at night a lit vista window is dimmer than the theme's flame" |
| haze > slot 3 | night haze `#0a0b10` | red: "tower: ink.vistaNight.haze #0a0b10 lighter than slot 3" |
| sky body dark (`checkVista` in `art.test.mjs`) | slot 5 day `#ff2020`; slot 5 night `#ffffff` | red both: "slot '5', hazed, is brighter than the ink's lit or red" |
| seam | mid row 130 cut at column 0 | refused by the writer (`tools/vista_art.mjs` runs checkVista before it writes): "seam: below the horizon ... the tiled layer shows a cut" |
| `f` restraint | 30x27 `f` in mid | refused by the writer: "814 'f' pixels, 2.0 % of its ink: at most 1.5 %" |

Note: slot 5 day `#ffffff` stays green: hazed, it is still under the day `lit` (luma 157 vs 159). The gate is right;
the perturbation was too weak, the red one is above.

## Seen

Sprite viewer rows L245-L248 (layers), L254-L256 (landmarks); preview flat (windows), 39° day and night (corners),
3D day (default camera, orbit, the moon at yaw -0.7 pitch 0.12) and night; the pilot in 39° and 3D for comparison.
Shots: `%TEMP%\vista-p1\shots\tower-*`.
