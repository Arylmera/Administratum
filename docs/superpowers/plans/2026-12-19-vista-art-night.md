# Vista phase 2: the Ordo Malleus layer art (theme `night`, column D)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` ("What a vista is", "Colours", "Restraint", Phase 2
D12-D20, D19 row D). Pilot: `tools/vista_art/tier2.mjs`, plan `2026-12-19-vista-art-administratum.md`.
Write set: `tools/vista_art/night.mjs`, `ui/art/night/vista.png`, `ui/art/night/vista.json`,
`ui/art/night/theme.json` (the `vista` art entry, `ink.vistaDay`, `ink.vistaNight`), this plan. No test file is in
the write set: the gates below already walk every themed vista and every shipped theme's inks.

The world: a fortress-monastery under a violet warp storm. Bastions with a stretch of curtain wall, a great armoured
cathedral (the landmark, in `mid`), storm pillars rising from the horizon in `far`, close buttressed bastions with
braziers and hanging seals in `near`, the rock the fortress stands on sinking into the storm in `low`. Dark at every
hour: a bruised violet dusk by day, near black by night; only the lit cells are bright.

## Tasks

1. Draw the layers in `tools/vista_art/night.mjs` (kit.mjs sizes and horizons, helpers copied from tier2 where needed).
2. `node tools/vista_art.mjs night` -> `ui/art/night/vista.*`; add `vista` to the theme's `art`, write both inks whole.
3. Run the gates one file at a time; prove each by its perturbation (do it, see red, revert).
4. Look at it: `ui/sprites.html` VISTA rows of column D, `tools/preview.html` flat, 39° and 3D, day and night, beside
   the pilot. Two passes at least; screenshots under `%TEMP%\vista-p1\shots-night-*.png`.
5. Every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once; count the files.

## Gates relied on, and their perturbations

| Gate | Where | Perturbation (red expected) |
|---|---|---|
| Seam, slots, horizon (`checkVista`) | `ui/art.test.mjs`, `ui/artcheck.test.mjs` | a char that is not a slot (`5`) in night's mid |
| 3D tower contract: columns 0 and W-1 clear, 2 clear columns apart, one base, one span per row | `ui/art.test.mjs` `towersOf` | ink in mid's column 0 above the horizon; a 1-column gap; a hole in a tower's row |
| Windows: whole 2x2 cells on the even grid | `ui/art.test.mjs` | one `w` shifted by 1 px |
| Inks: keys, hex, lit not red, night lit dimmer than the flame, haze lighter than slot 3 | `ui/theme.test.mjs` | a partial `vistaNight` (no `sky`); a red `lit`; a night `lit` brighter than the flame; a haze darker than slot 3 |
| Own vista wins, whole | `ui/sprites.test.mjs` | none needed: derived from the art (the loop now walks `night`); checked by the run |

## As built

- **Layers** (`tools/vista_art/night.mjs`, seeded): `mid` holds bastions (battered foot, banded shaft, machicolated
  parapet, battlement, then a pointed roof, a watch turret or nothing), half of them with a curtain-wall stub on one
  side, thin monastery spires, and the landmark: the armoured cathedral (50 px base, 106 rows: stepped buttresses, a nave
  banded in plate, a rose window of eight window cells round a dark boss, a pitched nave roof, the great tower, a
  belfry, a plated spire, a hammer crest). `near`: wide bastions with braziers (window cells in the parapet) and purity
  seals hanging down the face. `far`: distant bastions and spires, two shades. `low`: crags sinking into torn cloud
  bands. Below the horizon every layer is one curtain wall (battlement, wall-walk, banded wall, then the crag), periodic
  in W.
- **Inks** (`ui/art/night/theme.json`): a bruised violet dusk by day (sky `#1a1424` -> `#43304e`, haze `#3a2f44`), near
  black by night (sky `#040308` -> `#100b18`, haze `#161220`); lit a pale witch-light, `#a898c8` by day, `#7c6e9c` by
  night (luma about 114, under the flame `#9a8ad0`, about 146). No red.
- **Gates**: no test file changed; the existing gates walk night now that it has a vista. Perturbations, each red on
  its own gate, then restored (the regenerated sheet byte-identical, `git status` clean): ink in mid's column 0 (seam
  columns), a `5` in mid (checkVista slots), a hole in a mid tower's row (one span), a merlon gap as a clear pixel (one
  span), near towers 1 column apart (2 clear columns), a curtain wall joining two mid bastions (one base), one near
  window pixel removed (2x2 cell); inks: no `sky` in vistaNight (the loader: `ink.vistaNight.sky: required`), a red
  day lit, a night lit brighter than the flame, a night haze darker than slot 3, an uppercase hex.
- **Deltas from the spec / brief**:
  - Battlements are a darker parting (merlons slot 4, crenels slot 1), never clear gaps: the 3D extruder needs one span
    per row.
  - Curtain walls are stubs off one bastion above the horizon, and one continuous wall below it. A wall between two
    bastions would join them into one tower with two tops.
  - `far` holds distant bastions, not torn clouds (coordinator, option a). In 3D the storm is only the sky and the haze.
    A storm cloud can come later as a sky body, with worker M's mechanism.
  - Windows are fewer than the hive's: 12 to 38 % odds by height, against 18 to 60 %. Some `mid` windows are lancets,
    two cells tall. The lit hash lights each cell on its own, so a lancet can show half lit.
  - The D16 aspect (1:3 to 1:8) is gated only on the base. Here mid bastions run 1:2.6 to 1:6.2, and near ones 1:2.6
    to 1:4.8 (squatter: a fortress).
- **Seen**: the sprite viewer (column D, VISTA rows), and `tools/preview.html` in the flat, 39° and 3D views, day and
  night, with the pilot in 3D by day. Screenshots: `%TEMP%\vista-p1\shots-night-*` (png and jpg).

## Wave 2 (task R: Forge, Malleus, Hereticus follow-up)

Gates and their perturbations: the forge plan's Wave 2 section (shared by the three worlds).

**Tasks**
1. Braziers on the near bastions' parapets in `f` (always lit, in the witch-light `lit`), a few, under the 1.5 %
   restraint; the brazier cells that were `w` become fire bowls.
2. Night `lit` stays the pale violet witch-light (`#7c6e9c`, the coordinator's recommendation; the user may change it).
3. Landmarks `tools/vista39_art/night.mjs` -> `ui/art/night/vista39.*`, `vista39` in the art list: `cathedral` (the
   armoured cathedral under the hammer, sorts first: behind the hall), `keep` (a bastion keep), `spire` (a monastery
   spire).
4. Slot 4 as the 3D roofs, checked; the browser passes.

### Wave 2 as built

- **Braziers**: the near bastions' parapets carry two witch-fires each (`f`, 2 px in the merlon row, a dark bowl
  under), 40 px, 0.11 % of near, inside the parapet's span (the one-span rule holds). Lit in the pale violet `lit`.
- **Night lit** kept `#7c6e9c` (day `#a898c8`), as the coordinator recommended; `theme.test.mjs` keeps it under the
  flame and not red.
- **Slot 4** (`#352c40` day, `#16121e` night) kept: in 3D the roofs read as dark violet slate, never brighter than the
  witch-light.
- **Landmarks** (`tools/vista39_art/night.mjs`): `cathedral` (44x156: plinth plated, low aisles, a rose window, the
  great tower flush with the front, a belfry, a plated spire, the hammer), `keep` (36x112, four corner turrets as two
  runs times two, a witch-fire brazier on the parapet), `spire` (octagonal `T`, two-cell lancets, the witch-light).
- **Deltas**: no gable on the nave (with a tower over the front, a gable's runs and the tower's cross into a slab);
  the parapets' merlons are shades (real crenels would grid the whole roof).
- Proof, tests, shots: the forge plan's "Wave 2 as built".
