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
