# Vista art: Ordo Xenos (wave 2, column C)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` (D12-D20, D18, D19 row C: alien ruins, two moons, strange
growth). Base: `vista-p1` at 3a4203a. Worker C, write set: `tools/vista_art/xenos.mjs`, `tools/vista39_art/xenos.mjs`,
`ui/art/xenos/vista.*`, `ui/art/xenos/vista39.*`, `ui/art/xenos/theme.json` (art list, vista inks), this file.

## Tasks

1. **Layers** (`tools/vista_art/xenos.mjs`, `node tools/vista_art.mjs xenos`): the ruins of a dead xenos city.
   - `far`: crystalline shards and ribbed needles, two shades, no window.
   - `mid`: ribbed spires, horn towers curving to one side, broken arch halves leaning at each other (two towers 2+
     clear columns apart, so the 3D field keeps them apart), bulb towers; the landmark: a great ruined spire, ribbed, its
     crown broken, a few bioluminescent `f` points.
   - `near`: growth: spore stalks with bulbs (`f` on a few), a tendril-wrapped ruin, a leaning shard.
   - `low`: a mist sea with fungal caps and crystal outcrops sinking into it, two shades.
   - Sky: two moons (`sky <name>` frames, anchors `x up az el`) in a lighter slot `5`; sparse stars.
2. **Inks** (`ui/art/xenos/theme.json` `ink.vistaDay` / `vistaNight`, whole): cold teal-grey dusk by day, near black by
   night; `lit` a cold teal, dimmer than the flame `#bfe0ff`, never red; haze lighter than slot 3; slot `5` pale for the
   moons. `vista` added to `art`.
3. **Landmarks** (`tools/vista39_art/xenos.mjs`, `node tools/vista39_art.mjs xenos`): 3 — a monolith, a ribbed spire,
   a broken ring gate. `vista39` added to `art`.
4. **Visual check**: `ui/sprites.html` column C (VISTA, VISTA39 rows), `tools/preview.html` flat, 39° and 3D, day and
   night, against Ordo Administratum. Two passes at least. Shots under
   `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\xenos-*.png`.

## Gates and their perturbations

| Gate | Command | Perturbation (expect red, then revert) |
|---|---|---|
| Tower contract (3D extrusion) | `node ui/art.test.mjs` | A tower touching column 0 above the horizon (fill `far` column 0 at row 10) |
| 2x2 windows on the even grid | `node ui/art.test.mjs` | One `w` shifted one px off the grid in `mid` |
| checkVista (frames, seam, `f` restraint, sky bodies) | `node ui/art.test.mjs` | Moon slot made lighter than `lit` in the night ink |
| checkVista39 (sizes, views, 2-4 landmarks) | `node ui/art.test.mjs` / `node tools/vista39_art.mjs xenos` | A fifth landmark, or `E` one px wider than `S` is tall |
| Vista inks (keys, hex, night lit < flame, not red, haze > slot 3) | `node ui/theme.test.mjs` | Night `haze` darker than slot 3 |
| Sprite catalogue | `node ui/sprites.test.mjs` | (no perturbation: runs as a regression check) |

At the end: every `ui/*.test.mjs` and `orca-plugin/*.test.mjs`, once, with the count.

## Open (asked of the coordinator)

- `tools/vista_art.mjs` writes only the four layers: sky bodies and the stars anchor need it to accept them.
- `ui/theme.test.mjs` requires exactly eight vista ink keys: the extra slot `5` for the moons turns it red.
