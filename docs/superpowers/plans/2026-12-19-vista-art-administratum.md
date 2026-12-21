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
| G3 windows | every `w` pixel lies in a whole 2x2 cell on the even grid (the lit hash's cell, `vista.js`); far and low use only slots 1-2 and no `w`; mid and near 3-4 slots and `w`; at least 4 % of the ink above the horizon is `w`, denser in each spire's lower third | shift one window by 1 px; a `w` in far; no window above the horizon; the lower third's windows moved up |
| G4 seam | `checkVista` (existing) | already proven in phase 1 |

## As built

- Gates added beyond the table (the contract agreed with the coordinator for the 3D extruder): **one contiguous span per row** above the
  horizon inside each spire (the 3D extruder relies on it); at least 4 % of the ink above the horizon is windows (mid,
  near); the density rule is measured per spire, lower third against the rest, above the horizon (where the glass and
  the 3D towers show it), not against the band below the horizon.
- Perturbations, each red on its own gate then restored from git: bridge two mid spires (one base), ink in near's column
  0 (seam columns), a 20 px wide far block (aspect 1:1.6), a 1 px far needle (aspect 1:40), a 1 px pinnacle beside a mid
  spire (one span), a near window shifted 1 px (2x2 cell), a `w` in far (two shades, no window), every mid window above
  the horizon removed (4 % floor), near's lower-third windows moved up (density), a far mast 1 column from a spire (gap),
  far cut to 3 spires (count).
- Deltas from the spec: near's gantries are arms cantilevered from one spire on a corbel, not a bar across the layer
  (a bar would join the towers into one wall in 3D); chains hang against the shaft face, not free; the aquila's two heads
  are one span parted by a darker shade. `ui/flathall.test.mjs` FLAT_VISTA re-recorded for tier2 (coordinator-approved).
