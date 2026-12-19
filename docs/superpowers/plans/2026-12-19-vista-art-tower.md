# Vista phase 2: the Arcane Tower vista (theme `tower`, column L)

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` ("What a vista is", "Colours", "Restraint", Phase 2
D12-D20, D17, D18, D19 row L). Pilot: `tools/vista_art/tier2.mjs`. Guide: `docs/theme-packs.md` "The vista", "The
sky", "Landmarks".
Write set: `tools/vista_art/tower.mjs`, `tools/vista39_art/tower.mjs`, `ui/art/tower/vista.*`, `ui/art/tower/vista39.*`,
`ui/art/tower/theme.json` (the `vista` and `vista39` art entries, `ink.vistaDay`, `ink.vistaNight`, `vista3d`), this
plan. `ui/art/tower/walls.*` only with the coordinator's agreement.

The world: the wizard's tower stands above a sea of clouds among mountain peaks. No city: `vista3d: "none"` (3D draws
the sky, the sea and the smog, plus the landmarks); the sea and the smog are the cloud sea, in a cold dark blue-grey.
A moon (a sky body) and sparse stars. Dark at every hour: a cold violet-grey dusk by day, near black by night. The only
bright things are small: one or two lit tower windows (`f`) and the moon, dim.

## Tasks

1. Layers in `tools/vista_art/tower.mjs`: `far` a distant range (two shades, small snow caps), `mid` the main peaks
   (lit and shadow faces, snow caps in a lighter slot) with a ruined keep on a crag, `near` close crags and a slender
   far tower with a lit window, `low` the cloud sea's billowing tops. Cloud wisps (`s`) at the mountains' feet.
2. `node tools/vista_art.mjs tower` -> `ui/art/tower/vista.*`; `vista` in the theme's `art`; whole inks; `vista3d`.
3. The moon (`sky moon`) and the stars: needs the writer to carry sky frames and anchors (asked the coordinator).
4. Landmarks in `tools/vista39_art/tower.mjs` (2 to 3: a wizard's tower on a crag, a floating rock with a ruin, a
   stone arch); `node tools/vista39_art.mjs tower`; `vista39` in `art`.
5. The window glass: the theme's WINDOW paints a sunny scene; reconcile (asked the coordinator).
6. Gates one file at a time, each proven by its perturbation; then every `ui/*.test.mjs`, `orca-plugin/*.test.mjs`.
7. Look: `ui/sprites.html` (VISTA, VISTA39 rows, column L), `tools/preview.html` flat, 39°, 3D, day and night, beside
   the pilot; two passes at least; shots `%TEMP%\vista-p1\shots\tower-*.png`.

## Gates relied on, and their perturbations

| Gate | Where | Perturbation (red expected) |
|---|---|---|
| Seam, slots, horizon, `f` restraint (`checkVista`) | `ui/art.test.mjs` | a cut seam column in tower's mid; a `9` char |
| Windows whole 2x2 cells on the even grid | `ui/art.test.mjs` | one `w` shifted by 1 px |
| `vista3d: "none"` skips the tower contract | `ui/art.test.mjs` `towersOf` | `vista3d` removed: the mountain ridges fail the one-span rule (red) |
| Landmarks: 2 to 4, views, sizes, slots (`checkVista39`) | `ui/art.test.mjs` | one landmark only |
| Inks: exact keys, hex, lit not red, night lit dimmer than the flame, haze lighter than slot 3 | `ui/theme.test.mjs` | a night `lit` brighter than the flame; a haze darker than slot 3 |
| Sky body no brighter than `lit`, never red | `checkVista` (`skyBad`) | slot 4 day lighter than `lit` |
