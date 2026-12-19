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

(filled at the end)
