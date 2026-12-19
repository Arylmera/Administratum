# Vista art: Vault 111 (wave 2, column M)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` (D17, D18, D19 row M: a wasteland of rocks, pylon carcasses,
a veiled sun; our own style, no copy of any game's look). Base: `vista-p1` at 3e2714c. Write set:
`tools/vista_art/vault.mjs`, `tools/vista39_art/vault.mjs`, `ui/art/vault/vista.*`, `ui/art/vault/vista39.*`,
`ui/art/vault/theme.json` (art list, vista inks, `vista3d`, windowVista inks), this file.

## Tasks

1. **Layers** (`tools/vista_art/vault.mjs`, `node tools/vista_art.mjs vault`): the dead wasteland above the vault.
   - `far`: a broken mesa line (flat tops, steep eroded sides, buttes), two shades, no window.
   - `mid`: the main landmark, a collapsed lattice power pylon, its top folded over; a ruined water tower leaning on a
     broken leg; a roofless concrete shack with a few windows; leaning poles; rubble mounds.
   - `near`: boulders, dead trees, a broken fence with sagging wire, a toppled rusted pylon section, a barrel with a
     few embers (`f`, well under 1.5 %).
   - `low`: the cracked plain, two shades.
   - Sky: a veiled sun (`sky sun`), low in the west (el about 11, so it shows in 3D), a dim disc in a lighter slot 5,
     a halo in slot 6, dust bands across it. No stars (the dust hides them).
2. **Inks** (`ui/art/vault/theme.json`, whole `vistaDay` / `vistaNight`): dark ochre-grey dust by day, near black by
   night; `lit` a dull amber, dimmer than the flame `#ffd890`, never red; haze lighter than slot 3. `vista3d: "none"`
   (no city to extrude: sky, dust sea and smog, plus the landmarks). `vista`, `vista39` added to `art`.
3. **The window.** The vault `WINDOW` / `WINDOW_TALL` paint their own scene (a bright tan sky `u`, a sun `h`/`g`,
   ruins `x`, ground `v`). Set `ink.windowVistaDay` / `windowVistaNight` so the glass turns to the vista's dusk.
4. **Landmarks** (`tools/vista39_art/vault.mjs`, `node tools/vista39_art.mjs vault`): 3 — a pylon carcass, a ruined
   water tower, a rock arch.
5. **Visual check**: `ui/sprites.html` column M (VISTA, VISTA39 rows), `tools/preview.html` flat, 39° and 3D, day and
   night, against Ordo Administratum. Two passes at least. Shots under
   `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\vault-*.png`.

## Gates and their perturbations

| Gate | Command | Perturbation (expect red, then revert) |
|---|---|---|
| Seam rule (checkVista) | `node tools/vista_art.mjs vault` and `node ui/art.test.mjs` | Clear `low` column 0 at one row |
| 2x2 windows on the even grid | `node ui/art.test.mjs` | One shack window shifted one px off the grid |
| `f` restraint (checkVista) | `node tools/vista_art.mjs vault` | Paint a large ember block on `near` |
| Sky body no brighter than lit, not red | `node tools/vista_art.mjs vault` | Slot 5 of the night ink made white |
| checkVista39 (sizes, views) | `node tools/vista39_art.mjs vault` | `E` view one row taller than `S` |
| Vista inks (night lit < flame, not red, haze > slot 3) | `node ui/theme.test.mjs` | Night `haze` darker than slot 3 |
| vista3d "none" skips the tower contract | `node ui/art.test.mjs` | Remove `vista3d` (expect the tower contract red) |

At the end: every `ui/*.test.mjs` and `orca-plugin/*.test.mjs`, once, with the count.

## Resolved (asked of the coordinator)

- **Optional inks leaked across themes.** `setTheme` merged `next.ink` into `T.ink` and never dropped a key, so vault's
  `windowVistaDay` / `windowVistaNight` stayed on every later theme (`ui/vistasky.test.mjs` red). Fixed upstream on
  `vista-p1` (a65109a, with its regression test); merged here.
- **A stale fixture.** `ui/vistaview.test.mjs` used vault as its "no vista" theme. Now a world defined in the test
  (`test-novista`: its own `WINDOW`, no vista), removed after the block that uses it, so no shipped world going vista
  makes it stale. Perturbed: the fixture given a vista turns red at its own check ("its own window and no vista of its
  own"), and with that check removed, at "no vista: nothing drawn".

## As built

- **Layers** (`tools/vista_art/vault.mjs`). `far`: a broken mesa line (flat tops with notches, buttes, a lit west rim,
  strata), two shades. `mid`: the landmark, a lattice power pylon folded over at about 60 % of its height, its left leg
  torn; a second pylon, headless; a water tower leaning on a buckled leg, a hole torn in its drum, a ladder hanging; a
  roofless concrete shack with two windows (the only `w`); leaning poles; rubble. `near`: angular boulders, three dead
  trees, a fence with sagging wires (one strand snapped), a pylon section lying on its side, a barrel with four embers
  (the only `f`, on the barrel's top and narrower than it). `low`: the cracked plain and dust drifts.
- **Relief, for the coming terrain mode (spec D21).** `vista3d` stays `"none"` in this task (coordinator). Every line is
  4-connected (no pixel touches the next by a corner only), the loose power line is gone and the fence wires run post
  to post: a throwaway flood fill from the bottom row finds 0 floating pixels in far, mid and near. The switch to
  `"terrain"` and its 3D look come after that mechanism lands.
- **Sky.** `sky sun`: a disc of radius 17 in slot 5, a dithered halo to radius 27 in slot 6, crossed by dust bands
  (slot 6 across the disc). Anchor x 0.78, up 96, az 250, el 11. No stars (the dust hides them).
- **Inks.** Day: an ochre-grey dust dusk (sky `#221e19` -> `#4c4030`, haze `#463c2f`), lit `#b8935a`. Night: near black
  (sky `#040403` -> `#100d0a`, haze `#1a1611`), lit `#86683a` (luma about 107; the flame `#ffd890` about 218). Slot 5
  `#8c7550` / `#3a3226`, slot 6 `#5e4f39` / `#241f18`.
- **The window.** The vault `WINDOW` and `WINDOW_TALL` are glass that paints a scene (a tan sky `u`, a sun `h` / `g`,
  ruins `x`, ground `v`), so `ink.windowVistaDay` / `windowVistaNight` turn it to the vista's dusk and dark; the
  vista's buildings darken the `u` / `v` glass behind them (a pylon shows through by day).
- **Landmarks** (`vista39`): `arch` (92 x 76, a rock arch with strata, E a slab thinning upward), `pylon` (60 x 150, four
  braced legs from S x E, one cross-arm, the head leaning in S), `watertower` (44 x 108, a round plan, a leaning drum on
  braced legs, a hole in S).

## Proofs

| Code | Perturbation | Result |
|---|---|---|
| P1 | `low` column 0 cleared at one row | `node tools/vista_art.mjs vault` exit 1: "'low': seam: ..." |
| P2 | a shack window 1 px off the grid | `node ui/art.test.mjs` exit 1: "vault vista mid: the window at 203,100 is a whole 2x2 cell" |
| P3 | a 120 x 40 `f` block on `near` | `vista_art.mjs` exit 1: "'near': 4804 'f' pixels, 13.7 % of its ink: at most 1.5 %" |
| P4 | night slot 5 white | `vista_art.mjs` exit 1; `art.test.mjs` exit 1: "vault/vista (artcheck.js checkVista)" |
| P5 | `pylon E` one row taller | `vista39_art.mjs` exit 1: "'pylon E' is 151 rows, not S's height 150" |
| P6 | night haze `#0a0908` | `theme.test.mjs` exit 1: "vault: ink.vistaNight.haze #0a0908 lighter than slot 3" |
| P7 | `vista3d` removed | `art.test.mjs` exit 1: "vault vista far: columns 0 and 415 clear above the horizon" |
| V1, V2 | the test's no-vista world given a vista | `vistaview.test.mjs` exit 1 (see Resolved) |

Each reverted, then green. Last run: every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, 63 pass, 0 fail.

## Seen

Served on 127.0.0.1:8137. `ui/sprites.html` M245-M248 (pass 1: round "haystack" rocks made angular, hatched ground made
speckled, the toppled pylon lifted out of the ground). `tools/preview.html` vault: flat day (the window glass), 39° day
and night (pass 2: mesas raised out of the haze, the sun moved from behind the west wall), the pilot 39° day beside
it, 3D day (the arch, the water tower, the sun at el 11, the pylon at the frame's edge) and 3D night. Shots:
`C:\Users\guill\AppData\Local\Temp\vista-p1\shots\M-vault-*`. Not seen: the flat view at night, the pylon whole in 3D.

## Deltas from the spec

- No stars: optional in the brief; a dust sky hides them.
- The sun sits in the east of the 2D sky (x 0.78) but az 250 (west-south-west) in 3D: in 39° the west wall hides
  anything placed left, and the two views are independent anchors.

## Terrain (wave 3, spec D21)

Base: `vista-p1` at dbfcdd7 (the terrain mechanism, plan `2026-12-19-vista-terrain.md`). Branch
`Arylmera/vista7-terr`. Write set: `ui/art/vault/theme.json` (vista3d, vista inks), `tools/vista_art/vault.mjs`,
`tools/vista39_art/vault.mjs`, `ui/art/vault/vista.*`, `vista39.*`, this file.

### Tasks

1. `"vista3d": "terrain"` in `ui/art/vault/theme.json`.
2. Look in 3D (`tools/preview.html?theme=vault&view=3d`, `yaw3d` / `pitch3d` to aim at a landmark): day and night,
   the default pitch, zoomed out, a low pitch, orbiting; beside Arcane Tower and the pilot.
3. Fix what reads badly in the art only: relief roofs (slot 4), lit texels on relief faces, landmarks on their plateaus.
4. Two passes at least; shots `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\vault-3d-*`.

### Gates and their perturbations

| Gate | Command | Perturbation (expect red, then revert) |
|---|---|---|
| Terrain skips the tower contract | `node ui/art.test.mjs` | `vista3d` back to `"towers"` |
| checkVista (seam, `f` share, sky body) | `node tools/vista_art.mjs vault` | `low` column 0 cleared at one row |
| checkVista39, 2 to 6 landmarks | `node tools/vista39_art.mjs vault`, `node ui/art.test.mjs` | `pylon E` one row taller |
| Lit relief faces (throwaway probe, not committed) | `probe/terr.mjs vault`: relief boxes whose face shows a `w` or `f` slot | the barrel embers put back |

### As built (terrain)

- `"vista3d": "terrain"` (02b7070). The relief reads as eroded mesas in dust; the arch stands in front of the default
  camera, the pylon and the water tower on their plateaus, their tops out of frame at a low pitch.
- **Lit streaks, cause.** A relief box takes its roof from the top row of the one art column it shows. The barrel's
  embers were the top of their columns at 12-13 rows over the horizon, so 25 near cells got an always-lit roof: tall
  amber slabs across the near band (shot `vault-3d-day-ember-streak-pass0`). An A/B (shack windows dark: slabs stay;
  embers dark: slabs gone) named the embers. A `w` or `f` low in a column also shows on the face of every cell that
  rises past it.
- **Fix (art).** The barrel is cold and the shack's windows are dark holes: no `w`, no `f` in the layers. The veiled
  sun is the world's only light. Probe: 0 relief boxes with a lit slot; the windows alone gave 21 faces and 6 roofs
  (lit by the windows' hash, so few by day), the embers alone 26 faces and 25 roofs. The shot `vault-3d-night-pass0`
  shows the art with the embers already removed and the windows still lit.
- Inks, sky and landmarks unchanged. The sun (el 11) shows at night in 3D.

### Proofs (terrain)

| Perturbation | Result |
|---|---|
| `vista3d` back to `"towers"` | `art.test.mjs` exit 1: "vault vista far: columns 0 and 415 clear above the horizon" |
| the barrel's embers put back | probe: 26 relief faces with a lit slot, 25 lit roofs (0 after the fix) |

Each reverted. Last run: every `ui/*.test.mjs` and `orca-plugin/*.test.mjs` once, one at a time: 63 pass, 0 fail.

### Seen (terrain)

`tools/preview.html` on 127.0.0.1:8167, `view=3d`, `yaw3d` / `pitch3d` to aim: default pitch, zoomed out, low pitch,
orbiting, day and night; each landmark aimed at; the pilot and Arcane Tower at the same yaw and pitch; the flat and
39° views (the shack and barrel changes). Shots `C:\Users\guill\AppData\Local\Temp\vista-p1\shots\vault-*-pass0/1.png`.

### Deltas (terrain)

- The barrel embers and the shack's lit windows are gone from the 2D views too (one art for both): the 2x2 window gate
  has no vault window left to check.
