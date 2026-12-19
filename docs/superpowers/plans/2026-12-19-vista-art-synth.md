# Vista art: Sunset Drive (wave 2, column K)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` (D12, D15, D18, D19 row K: a striped setting sun, wireframe
mountains, palms; all dark). Base: `vista-p1` at dbfcdd7 (contains 6f8d75f). Write set: `tools/vista_art/synth.mjs`,
`tools/vista39_art/synth.mjs`, `ui/art/synth/vista.*`, `ui/art/synth/vista39.*`, `ui/art/synth/theme.json` (art list,
vista inks, windowVista inks), this file.

## Tasks

1. **Layers** (`tools/vista_art/synth.mjs`, `node tools/vista_art.mjs synth`).
   - `far`: wireframe mountains: separate peaks, each quasi-concave (one span per row, so in 3D a stepped spire), 2
     clear columns apart; body slot `1`, the wire (ridge edges, contour rows, a few spurs) in the dim magenta slot `5`.
   - `mid`: low city blocks (2x2 windows), palm silhouettes (a leaning trunk under a crown whose every row is one span),
     the landmark: a tall hotel with a rooftop sign (`f` letters inside a dark board, not on the tower's bottom rows).
   - `near`: big palms, low motel and diner blocks, street lamps whose lamp `f` sits inside the arm's row.
   - `low`: the road toward the horizon: one per tile, widening downward, a centre line of dashes, its edges and a
     perspective grid in slot `5`; no line reaches the seam.
   - Sky: the striped sun (`sky sun`, slots `6` top, `7` bottom, the stripes in its lower half clear), low: `el` 8-12,
     `up` so its lower half sinks behind the mountains; sparse stars.
2. **Inks** (`ui/art/synth/theme.json`, whole `vistaDay` / `vistaNight`, slots 1-7): a violet-rose smog dusk by day,
   near black by night; `lit` a neon pink (not red: g at least 0.55 r), the night one under the flame; haze lighter
   than slot 3. `vista`, `vista39` added to `art`. `vista3d` stays the default (towers).
3. **The window.** `ink.windowVistaDay` / `windowVistaNight` (`u v g x`) to the vista's dusk; `windowVistaGlass`
   inherited from cyber (set only if a char still paints the city in the shots).
4. **Landmarks** (`tools/vista39_art/synth.mjs`, `node tools/vista39_art.mjs synth`): 3 — `hotel` (the mid landmark in
   the round, rooftop sign), `pylon` (a roadside sign tower: a shaft and a lit sign box), `deco` (a stepped tower with a
   needle).
5. **Look**: `ui/sprites.html` column K (VISTA, VISTA39 rows), `tools/preview.html` flat, 39° and 3D, day and night,
   beside the pilot. Two passes. Shots `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\synth-*.png`.
6. Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, with the count.

## Gates and their perturbations

| Gate | Command | Perturbation (expect red, then revert) |
|---|---|---|
| Seam rule (checkVista) | `node ui/art.test.mjs` | `low` column 0 cleared at one row |
| `f` restraint (checkVista) | `node ui/art.test.mjs` | `mid` flooded with `f` past 1.5 % |
| Sky body dark and not red (checkVista) | `node ui/art.test.mjs` | day slot 6 `#ffffff` |
| Tower contract (3D) | `node ui/art.test.mjs` | a `.` inside a palm crown row; ink in `far` column 0 above the horizon |
| 2x2 windows on the even grid | `node ui/art.test.mjs` | one stray `w` |
| checkVista39 | `node ui/art.test.mjs` | the sheet cut to 1 landmark |
| Vista inks (lit not red, night lit < flame, haze > slot 3, same extra slots) | `node ui/theme.test.mjs` | night lit `#ffe0f0`; day lit `#e02080`; night haze under slot 3; slot 7 dropped at night |
| windowVista slots are the window's own | `node ui/theme.test.mjs` | a slot `q` in `windowVistaDay` |

The generators run checkVista / checkVista39 before writing: a perturbation of the art is written past them (a
throwaway script outside the repo edits the sheet), so the art test's own red is seen; each restored from git.
