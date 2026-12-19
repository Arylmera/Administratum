# Vista art: Rain City (wave 2, column I)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` (D12, D15, D18, D19 row I: a city in the rain, signs,
flying vehicles; all dark). Base: `vista-p1` at 6a6cd88. Write set: `tools/vista_art/rain.mjs`,
`tools/vista39_art/rain.mjs`, `ui/art/rain/vista.*`, `ui/art/rain/vista39.*`, `ui/art/rain/theme.json` (art list, vista
inks, windowVista inks), this file.

## Tasks

1. **Layers** (`tools/vista_art/rain.mjs`, `node tools/vista_art.mjs rain`): the lower levels' city in the rain.
   - `far`: slender wet megablocks, flat roofs and masts, two shades, no window.
   - `mid`: tall towers with setbacks and dense window grids; a few vertical signs (`f`, inset on a facade, on a dark
     frame, never on the bottom rows); the main landmark, a megatower with a crown ring and an antenna.
   - `near`: close towers with landing pads cantilevered off one side, a small flyer parked on each pad with one light
     (`f`); rain streaks (`s`, thin, sparse) in the sky part.
   - `low`: the smog over the street levels, the lower blocks fading into it, two shades.
   - Sky: no body at first; an airship as a sky body is a candidate (a flying vehicle with no tower contract), kept
     only if it reads. No stars (rain clouds).
2. **Inks** (`ui/art/rain/theme.json`, whole `vistaDay` / `vistaNight`): blue-green smog dusk by day, near black by
   night; `lit` sodium amber, the night one dimmer than the flame, never red; haze lighter than slot 3. `vista`,
   `vista39` added to `art`. `vista3d` stays the default (towers).
3. **The window.** Rain City uses the Neon Grid window (`ui/art/cyber/walls`, not edited), whose glass paints a city.
   `ink.windowVistaDay` / `windowVistaNight` (slots `u`, `v`, `g`, `x`) turn its glass to the vista's dusk.
4. **Landmarks** (`tools/vista39_art/rain.mjs`, `node tools/vista39_art.mjs rain`): 2 to 3 — the megatower, a stepped
   arcology block with a landing pad, a signal mast.
5. **Visual check**: `ui/sprites.html` column I (VISTA, VISTA39 rows), `tools/preview.html` flat, 39° and 3D, day and
   night, against Ordo Administratum. Two passes at least. Shots under
   `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\rain-*.png`.

## Gates and their perturbations

| Gate | Command | Perturbation (expect red, then revert) |
|---|---|---|
| Seam rule (checkVista) | `node tools/vista_art.mjs rain` | Clear `low` column 0 at one row |
| `f` restraint (checkVista) | `node tools/vista_art.mjs rain` | A large `f` block on `near` |
| Tower contract (3D extrusion) | `node ui/art.test.mjs` | A pixel in `mid` column 0 above the horizon |
| 2x2 windows on the even grid | `node ui/art.test.mjs` | One window shifted 1 px off the grid |
| checkVista39 (sizes, views) | `node tools/vista39_art.mjs rain` | `E` view one row taller than `S` |
| Vista inks (night lit < flame, not red, haze > slot 3) | `node ui/theme.test.mjs` | Night `haze` darker than slot 3 |
| windowVista slots are the window's own | `node ui/theme.test.mjs` | A slot `q` in `windowVistaDay` |

At the end: every `ui/*.test.mjs` and `orca-plugin/*.test.mjs`, once, with the count.

## As built

- **Layers** (`tools/vista_art/rain.mjs`). `far`: slender slab megablocks with setbacks and banded masts, two shades.
  `mid`: slab towers in one to three setbacks, ledges, roof masts or plant boxes, dense 2x2 window grids; four vertical
  signs (a 2 px `f` strip broken every third row, in a dark frame, inset on a facade, at least 14 rows above the
  horizon: 0.21 % of the layer's ink); the landmark, the megatower (106 rows, every other mid tower at most 80): a
  podium, a long shaft in two setbacks, a crown ring standing out on dark brackets, a spire, an antenna with its
  beacon (`1ff1`). `near`: slab towers, every other one with a landing pad (a 1-row deck on a short corbel) and a flyer
  parked on it against the shaft (keel, hull, canopy, tail fin), its nose light one `f`; rain in `s` (thin vertical
  streaks, the sky part only, never touching a tower). `low`: the smog over the street levels, blocks dithered into it.
- **Inks.** Day: a blue-green smog dusk (sky `#11181b` -> `#2e3b3c`, haze `#303d3e`), lit sodium amber `#c8954a`.
  Night: near black (sky `#030506` -> `#0b1113`, haze `#131b1d`), lit `#9a7240` (luma about 119; the flame `#f0a83c`
  about 175). No sky body, no stars (rain clouds). `vista3d` stays the default (towers).
- **The window.** `windowVistaDay` / `windowVistaNight` over the Neon Grid window's slots: `u` and `v` (the glass and
  the painted building) to the vista's dusk (`#2c393a` / `#0b1113`), `x` (rain streaks on `WINDOW_TALL`) a step
  lighter, `g` (the painted lit windows) a dim amber.
- **Landmarks** (`vista39`): `megatower` (34 x 156, octagonal plan, the mid landmark in the round, beacon `f`),
  `arcology` (60 x 100, a slab block in three setbacks, a pad on a brace off its east side with a parked flyer and its
  nose light; the plan keeps pad and flyer 10 deep), `mast` (18 x 136, a lattice signal mast: four legs, the X braces
  and rings drawn in `S` only, two platforms, a beacon). Checked by slicing the hull (ui/vox3d.js `hull`'s rule): with
  the X in both views the mast carved a 3x3 grid of posts (rods through the core where the diagonals met); now legs
  at the corners and braces on the front and back faces only, the platforms floors.

## Proofs

| Code | Perturbation | Result |
|---|---|---|
| P1 | `low` column 0 cleared at row 70 | `node tools/vista_art.mjs rain` exit 1: "'low': seam: ... the tiled layer shows a cut" |
| P2 | a 120 x 25 `f` block on `near` | `vista_art.mjs` exit 1: "'near': 3006 'f' pixels, 6.8 % of its ink: at most 1.5 %" |
| P3 | a pixel in `mid` column 0 above the horizon | `node ui/art.test.mjs` exit 1: "rain vista mid: columns 0 and 543 clear above the horizon" |
| P4 | one `w` pixel alone on a mid facade | `art.test.mjs` exit 1: "rain vista mid: the window at 45,105 is a whole 2x2 cell on the even grid" |
| P5 | `arcology E` one row taller | `node tools/vista39_art.mjs rain` exit 1: "'arcology E' is 101 rows, not S's height 100" |
| P6 | night haze `#0a0f10` | `node ui/theme.test.mjs` exit 1: "rain: ink.vistaNight.haze #0a0f10 lighter than slot 3 #0c1214" |
| P7 | slot `q` in `windowVistaDay` | `theme.test.mjs` exit 1: "rain: ink.windowVistaDay.q is a slot of ink.windowDay" |
| P8 | night `lit` `#ffd890` | `theme.test.mjs` exit 1: "at night a lit vista window is dimmer than the theme's flame" |
| P9 | day `lit` `#c02020` | `theme.test.mjs` exit 1: "rain: ink.vistaDay.lit #c02020 is not red" |

Each reverted (`git checkout`), then green. Last run: every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, 63
pass, 0 fail.

## Seen

Served on 127.0.0.1:8173. `ui/sprites.html` I245-I248 and the landmark rows. Pass 1: mid towers all one height (the
megatower lost among them), no sign hung (the fit test wanted clean facade under the base shaft; now the row's own
span, ledges allowed), the flyers too small. Pass 2: mid heights capped under the megatower, four signs, bigger
flyers; the pad's brace dropped (the one-span rule filled it into a wedge). `tools/preview.html` rain: 39° day and
night, flat day and night (the window glass zoomed from the scene canvas), 3D day (two orbits, toward the horizon)
and night; the pilot (Ordo Administratum) 39° day and 3D night beside it (not the pilot flat, nor its 3D day). Shots:
`C:\Users\guill\AppData\Local\Temp\vista-p1\shots\rain-*`. Not seen for sure: each landmark singled out in 3D (a
crowned tower and a needle mast show at the horizon, but the zoom limit keeps them small among the towers).

## Deltas from the spec

- No flying vehicle floats free: the tower contract forbids a separate shape, so the flyers sit parked on pads against
  a tower. A flyer as a sky body (fixed in the sky, slots only, no light) was considered and left out.
- No sky body and no stars: a rain sky.

## The window's lower panes (resolved by the coordinator)

The Neon Grid `WINDOW_TALL` paints its city in px chars (`W n c o F a`, and `l` streaks that are also its frame),
out of reach of `windowVistaDay` / `windowVistaNight`. The coordinator's answer: a mechanism, `ink.windowVistaGlass`
(vista-p1 255b0ec, `ui/vista.js` `glassOf`): the listed chars turn to glass (coloured and covered as `u`) under the
vista. The Neon Grid world sets it in `ui/art/cyber/theme.json` (`W n c o F a`, not `l`), and Rain City inherits it
through its base; Rain City does not set it. Merged here (f917ec4); at that merge the cyber setting was not yet on
vista-p1 (`resolve(THEMES.rain).ink.windowVistaGlass` undefined), so the lower panes turn to glass once it lands.
The `l` streaks stay on the glass by design. Rain's own `windowVistaDay` / `windowVistaNight` are kept.
