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

(filled at the end)
