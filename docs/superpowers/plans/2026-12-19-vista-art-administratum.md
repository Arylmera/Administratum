# Vista phase 2, task C: the Ordo Administratum layer art

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md` ("What a vista is", "Restraint", Phase 2 D16, D19 row A).
Write set: `tools/vista_art.mjs`, `tools/vista_art/*`, `ui/art/vista.png`, `ui/art/vista.json`, `ui/art.test.mjs`
(a new block for the base vista only, approved by the coordinator), this plan.

## Tasks

1. Gates first: a block in `ui/art.test.mjs` on the base vista (`ART.base.vista`), run on the placeholder: it fails.
2. Draw the hive city in `tools/vista_art/tier2.mjs` (helpers in `kit.mjs`), same sizes and horizons:
   `far` 416, `mid` 544, `near` 672, `low` 544 art px wide. Thin separate spires, stepped gothic tiers, buttresses,
   pinnacles, chimney stacks with a cap, gantries and chains on `near`, a cathedral spire with an aquila on `mid` only,
   `w` window cells in rows and columns, denser low.
3. Regenerate `ui/art/vista.*`, run the gates: pass. Perturb each gate, see red, revert.
4. Look at it: `ui/sprites.html` (VISTA rows), `tools/preview.html` flat and 39°, day and night. Two passes.
5. Every `ui/*.test.mjs` once.

## Gates (base vista only) and their perturbations

| Gate | Rule | Perturbation |
|---|---|---|
| G1 separation | far, mid, near: the columns with ink above the horizon form runs split by >= 2 clear columns; column 0 and the last column clear above the horizon (no tower cut by the seam) | join two spires with a 1-row bridge; put ink in column 0 above the horizon |
| G2 aspect | each run stands on one contiguous base (row horizon - 1), its height over that base width from 3 to 8; at least 10 / 8 / 5 runs in far / mid / near | a wide low block; a 1 px needle alone |
| G3 windows | every `w` pixel lies in a whole 2x2 cell on the even grid (the lit hash's cell, `vista.js`); far and low use only slots 1-2 and no `w`; mid and near 3-4 slots and `w`; `w` denser below the horizon than above | shift one window by 1 px; a `w` in far |
| G4 seam | `checkVista` (existing) | already proven in phase 1 |
