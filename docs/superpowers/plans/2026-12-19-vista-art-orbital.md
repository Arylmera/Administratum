# Vista art: Orbital Station (theme `orbital`, column G)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` D17, D18, D19 row G. The station hangs in space: stars, a
planet low in the sky, far stations. No city and no ground (`vista3d: "none"`).

## Tasks

1. `tools/vista_art/orbital.mjs`: the four layers (far, mid, near: station modules, trusses, solar arrays, docking
   arms, a ship or two, floating in space; low: the station's own truss edge), and the `sky` export: an Earth-like planet
   low in the sky (it agrees with the porthole's Earth, coordinator Q2 a), a small moon, the stars.
2. `ui/art/orbital/theme.json`: `vistaDay` / `vistaNight` (space near black, a faint blue nebula tint; slot 5 to 7
   for the planet), `vista3d: "none"`, `vista` and `vista39` in `art`.
3. `tools/vista39_art/orbital.mjs`: 2 to 3 floating landmarks (a ring station, a docking spar, a cruiser), lifted off
   the sea by clear bottom rows.
4. Write the sheets (`node tools/vista_art.mjs orbital`, `node tools/vista39_art.mjs orbital`), then look in the
   browser: `ui/sprites.html` column G, `tools/preview.html` flat, 39° and 3D, day and night, beside the pilot.

## Gates and their perturbations

| Gate | Perturbation (do, see red, revert) |
|---|---|
| `ui/theme.test.mjs` vista ink keys | add slot `5` to `vistaDay` only (day and night must hold the same slots) |
| `ui/theme.test.mjs` haze lighter than slot 3 | set `vistaNight.3` lighter than its haze |
| `ui/theme.test.mjs` night lit not red / under the flame | set `vistaNight.lit` to `#ff2010` |
| `ui/art.test.mjs` 2x2 windows | shift one `w` cell to an odd column in the written sheet |
| `checkVista` (`ui/art.test.mjs`, the write tool) | an `f` share above 1.5 % in one layer; a sky body brighter than `lit` |
| `checkVista39` / 2 to 4 landmarks | drop the sheet to one landmark |
| tower contract does not apply | `vista3d` removed: `ui/art.test.mjs` must then go red on the floating shapes |

## As built

- **Layers** (`tools/vista_art/orbital.mjs`): far, seven tiny distant stations; mid, a ring station seen nearly edge on
  (the layer's landmark), a modular station on a truss spine with two solar wing pairs, a node tower and dish, a docking
  arm with a shuttle, a transfer ship; near, a cruiser passing, a solar array on a truss with a radiator, cargo pods, a
  utility craft; low, the station's own lower girder across the layer (periodic in 544), the void under it. Nothing
  stands on a ground. 'f' only for engine glows and beacons.
- **Sky** (the `sky` export, merged by `tools/vista_art.mjs` since d812251): an Earth 128 px (ocean '5', cloud '6',
  land '7', a curved terminator, a thin night crescent in '1' under the atmosphere's rim in '5', so the disc reads
  round), `x 0.72, up 52, az 312, el 10`: in 3D it stands in the first view's bearing (yaw 0.55 looks toward az 328),
  left of the cruiser, and shows once the camera is tilted level; a moon 14 px, `x 0.2, up 150, az 230, el 34`; stars at
  density 0.003.
- **Inks**: space near black, a faint blue nebula glow at the horizon (`sky[1]`) so the stations read as silhouettes;
  slots 1 to 3 darker than the haze (the gate), slot 4 the sunlit edges, slots 5 to 7 the planet, the same slots by day
  and night. `vista3d: "none"`.
- **Landmarks** (`tools/vista39_art/orbital.mjs`): cruiser (S, E, N with lit engines, T wedge plan), ring (a torus by
  its T plan, hub, masts), spar (a truss mast with module arms at three heights, solar wings, a beacon). They **float**:
  their views keep clear bottom rows (cruiser 18, ring 17, spar 10), so the carved hull starts that high above the sea.
  No mechanism change. They were first drawn at the hall's height (40 to 62 rows up); at the spec's judging pitch
  (0.75) that left the default view with the hall alone over the sea, so each is lowered (`lower`: cruiser 40, ring and
  spar 30). The cruiser behind the hall now reaches into the default frame, its keel flat and its prow sloping up to the
  deck (seen from above, not a stepped underside); at a pitch near 0.25 the hall hides it but for its mast.
- **Six landmarks (spec D21).** Since 54cd439 the cap is 6: cruiser, ring, spar, freighter (a truss spine with five
  containers, a drive lit at the stern), solar (a cross of four array wings round a core, the cells drawn in the plan T),
  relay (an octagonal core, a long mast, a dish on an arm). `ORDER` ships the first `VISTA39_MAX.count` of them, each
  lowered by its own drop. The distance is the mechanism's (`ui/vista3d.js` `LAND.r`, the terrain worker's file): the
  proposal under `vista3d: "none"` is `[3.4, 4.4]` Rh. Checked with that radius set locally and reverted, at pitch 0.75:
  from each landmark's own yaw (0.55 + k x 60°) it stands behind the hall at the top of the frame, its neighbours at the
  edges (the freighter, the relay, the ring, the solar platform, the spar, the cruiser); at night the ring still reads.
  At the current 5.2 / 6.6 Rh only the cruiser reaches the first view.
- **Window** (coordinator Q2 a): the walls art is unchanged. The porthole keeps its own Earth; the glass silhouette
  darkens that Earth where the mid and near stations stand behind it (checked in the browser: 36 to 192 glass px
  covered per window). `windowVistaDay` / `windowVistaNight` were not needed.

### Proof

Each perturbation was made, seen red, and reverted:

| # | Perturbation | Red |
|---|---|---|
| P1 | an extra slot `8` by day only | `orbital: ink.vistaNight has the same extra slots as vistaDay` |
| P2 | night slot 3 lighter than the haze | `orbital: ink.vistaNight.haze #070a11 lighter than slot 3 #202838` |
| P3 | night lit `#ff2010` | `orbital: ink.vistaNight.lit #ff2010 is not red` |
| P4 | the low lamps on an odd column | `orbital vista low: the window at 25,6 is a whole 2x2 cell on the even grid` |
| P5 | beacons 40x20 of 'f' | the write refused: `'mid': 2402 'f' pixels, 37.2 % of its ink: at most 1.5 %` |
| P6 | one landmark only | `orbital/vista39: 1 landmarks, 2 to 4` |
| P7 | `vista3d` removed | `orbital vista far: the tower at x 14..35 stands on one base` (the tower contract applies again) |
| P8 | night lit `#202428`, under the hazed cloud slot | the write refused: `'sky earth': slot '6', hazed, is brighter than the ink's lit or red` |

A white cloud slot (`6` `#ffffff`) alone did not turn P8 red: hazed, it stays under the night lit. The gate is
correct; the perturbation had to cross the limit.

Whole suite after the last change (six landmarks, vista-p1 at 54cd439 merged): 63 test files (`ui/*.test.mjs`, `orca-plugin/*.test.mjs`), 63 passed.

### Seen in the browser (port 8163, `tools/preview.html`, `ui/sprites.html`)

Flat day and night (the windows: the porthole's own Earth, darkened by the stations behind it), 39° day and night (the
corners: the stations against the horizon glow, the ring, the Earth, the moon, the stars), 3D day at the default pitch
(only the cruiser's prow over the hall, the rest the dark sea), at pitch 0.3 toward each landmark, level toward the
Earth, 3D night (the cruiser). The pilot beside it: 39° day, 3D day, flat night. Not seen: the flat view's margins
(the window was never wider than the scene at the default scale), the moving parts (smog, lights) at length.

### Deltas from the spec

- The planet is an Earth, not "a banded or cratered world", so it agrees with the porthole's Earth and the theme's
  "Low Earth Orbit" (coordinator Q2 a).
- A floating landmark is open underneath (`ui/vista3d.js` `landBoxesOf` draws no underside). The default camera looks
  down and never shows it.

### Open questions (for the coordinator)

- **The 3D void (a mechanism gap).** Under `vista3d: "none"` the view below the horizon is the haze sea, a flat
  near-black blue, and the stars show only above the horizon (the sky pass). At the default pitch 0.75 the user sees the
  hall over that flat sea, the cruiser's prow at the top edge, no star. Space looking down should have stars: the sea
  would need the star field too (or no sea under "none"). Not in my write set (`ui/hall3d.js`, `ui/vista3d.js`).
- **The landmarks' height.** Lowered so they show at the default pitch; the cost is that the hall hides the one behind
  it at a pitch near 0.25. Tuned against `LAND.r = [3.4, 4.4]` (not yet in `vista-p1`): retune the drops in `ORDER` if
  the terrain worker lands another radius.
- The night share of lit windows (D20) is left to the user's eye.
