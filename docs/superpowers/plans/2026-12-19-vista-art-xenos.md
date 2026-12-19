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

## Resolved (asked of the coordinator)

- `tools/vista_art.mjs` wrote only the four layers: fixed upstream (d812251). `xenos.mjs` exports `sky` (frames and
  anchors), and the tool checks it with `checkVista` before the write.
- `ui/theme.test.mjs` required exactly eight vista ink keys: fixed upstream (d812251). Extra slots 5-9 are allowed and
  must be the same in day and night.

## As built

- **Layers.** `far`: shards, ribbed needles, horns, bulbs (two shades). `mid`: ribbed spires, horns, shards, bulb
  towers, broken arches (a full half and a stump snapped at 50-70 %, so the pair never closes into a pointed arch), and
  the great spire (clawed roots, a collar, a webbed fin, a broken crown). The other mid structures are capped 14 rows
  lower, so the spire stands above them. `near`: spore stalks with glowing seeds, bulbs, an overgrown stump with a
  tendril, shards, and roots along the band. `low`: a mist sea with fungal caps and crystal outcrops. Apertures (`w`)
  are sparse and irregular.
- **Sky.** `sky moon-pale` (radius 22, slot 5, craters in 6; x 0.72, up 118, az 35, el 12) and `sky moon-green`
  (radius 10, slot 6, a crescent with its shadowed side in 3; x 0.2, up 150, az 320, el 15). Stars at density 0.0016.
- **Inks.** Day: a slate-teal dusk (sky `#182024` -> `#3a4a44`, haze `#34403d`), lit `#5fbfa4`. Night: near black (sky
  `#020405` -> `#081010`, haze `#141c1b`), lit `#3f8f7c` (luma about 124; the flame `#bfe0ff` is about 219). Slot 5
  `#c4ccc4` / `#8a9690`, slot 6 `#7fa898` / `#5a7a6e`.
- **Landmarks** (`vista39`): monolith (22 x 118, a slanted top, carved channels, three glyphs), ringgate (72 x 84, a
  broken ring on a plinth, five glyphs on the inner rim), spire (30 x 152, a round plan, a collar of apertures).

## Proof

| Code | Perturbation | Result |
|---|---|---|
| P1 | `far` column 0 inked at row 10 | red: `xenos vista far: columns 0 and 415 clear above the horizon` |
| P2 | a `w` cell at x 1 in `mid` | red: `xenos vista mid: the window at 1,112 is a whole 2x2 cell on the even grid` |
| P3 | night slot 5 `#ffffff` | red: `xenos/vista (artcheck.js checkVista)` (the body brighter than lit) |
| P4 | night haze `#0a0f0f` | red: `xenos: ink.vistaNight.haze #0a0f0f lighter than slot 3 #0d1313` |
| P5 | a fourth and a fifth landmark | red at the tool: `xenos: vista39: 5 landmarks, at most 4` |
| P6 | 20 rows of `f` in `near` | red at the tool: `'near': 11193 'f' pixels, 33.7 % of its ink: at most 1.5 %` |

Each perturbation was reverted with `git checkout`, then the sheets were regenerated: `node ui/art.test.mjs` ->
`art ok`, `node ui/theme.test.mjs` -> `theme ok`. The whole suite, every `ui/*.test.mjs` and `orca-plugin/*.test.mjs`
once: 63 passed, 0 failed.

## Seen

Served on 127.0.0.1:8147. `ui/sprites.html` C245-C248 and C252-C254. `tools/preview.html` with xenos: 39° day and
night, 3D day (default pitch, low pitch, facing each moon) and night, flat day (the glass). The pilot 3D day beside it.
Shots are JPEG, in `C:/Users/guill/AppData/Local/Temp/vista-p1/shots/`: `xenos-39-day-pass1.jpg`,
`xenos-39-night.jpg`, `xenos-3d-day-default.jpg`, `xenos-3d-day-low.jpg`, `xenos-3d-day-moon.jpg`,
`xenos-3d-night-moon.jpg`, `xenos-3d-night-green-moon.jpg`, `xenos-flat-day.jpg`, `xenos-sprites-mid-pass1.jpg`,
`xenos-sprites-mid-pass2.jpg`, `xenos-sprites-near.jpg`, `xenos-sprites-vista39.jpg`.

Pass 1 found three faults: the great spire was never placed (an arch stump took its slot), the arch pairs closed into
a pointed (gothic) arch, and the moons sat at el 24 / 38, above any 3D frame (half the 40° FOV at the lowest pitch).
Pass 2 fixed all three.

## Deltas from the spec

- The moons use two extra slots (5 and 6), not one, so the two moons differ in colour.
- At this window size the flat view had no margins: there the vista showed only in the window glass.
- Not seen: the flat view at night, and the 3D landmarks picked out one by one (seen only in the sprite viewer and
  in passing in the 3D field).
