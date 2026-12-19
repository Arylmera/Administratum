# Vista round three, task L: the hall's own light and its floor edge in 3D

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md`, round three, D25. Reviews: Fable B1, B2, B3, F2, F5;
Antigravity P1, P3, P4. Worker L (Orca task `task_ee8dabba673e`), base `6387f97`.

## Causes found (before any edit)

- **Night scribes black (B1).** Every world's desk has the same flame light (faces.json DESK `flame` bill; 10 room
  lights in every world, rooms and open). The cause is the light's colour, not its absence: every light is the fixed
  candle orange (1, 0.62, 0.30), and the only other night term is a blue moon of luminance ~0.06. The cool palettes
  (cyber, corpo, rain, matrix, synth: blue, cyan, green, magenta robes) reflect almost none of the orange. The scribes
  sit with their backs to their desk's flame (0.25 of its light). In cyber the desk's "flame" pixels are a screen
  (`u`, `o`, `c`, `n`), still lit as an orange candle. The consoles' monitors and the room cogitators' screens are no
  lights at all.
- **Sanctum carpet missing (B3).** `isohall.js mirrorPlan` adds the scriptorium floor, then the sanctum strip over it;
  `hall3d.js paintFloors` keeps the first surface laid on a texel, so the strip never shows. The 39° view draws a strip
  over its floor (tdz). The same rule hides the open plan's channels and sills.
- **Paper tray (F5).** The floor is one quad at y = 0, no thickness; the cutaway hides the south and east walls.

## Tasks

1. **Carpet.** `paintFloors` lays the strips first (a strip over a floor wins, as in 39°). Pure core `floorPixels`.
   Gate: rooms plan, every texel of the sanctum strip painted as the strip alone paints it. Perturbation: the old
   order (floors first) -> red.
2. **Light model, one writer** (`hallLight()` in hall3d.js, its values sent as uniforms):
   - day: the sky term tinted toward the day haze (luminance kept, tint k <= 0.3); the sun's azimuth turned toward
     the world's largest sky body by at most 45°, its elevation kept (55°);
   - night: the ambient (was the moon) tinted by the night haze at a fixed luminance, a little higher (B2);
   - a figure fill (uniform `fig` per draw: scribes, adepts, the Magos), so a figure is never black;
   - each light its own colour: a flame its glowing pixels' mean colour (max channel 1), a screen (a console's
     `monitor`, a room computer's `screen`) a dim light (0.5) in its pixels' colour.
   Gates: (a) every shipped theme's scribe front frame, under the night ambient and fill alone (no lamp: the worst
   spot), mean luminance >= floor; and <= cap (the hall stays dark). Perturbation: fill 0 -> red (floor); fill x3 ->
   red (cap). (b) the wiring, on a recording fake WebGL2: the uniforms `amb`, `fill`, `skyT` set to `hallLight()`'s
   values, `fig` 1 for a figure's draw and 0 for the room. Perturbation: fig never set -> red. (c) light colours:
   cyber's desk light is not orange (its pixels' colour), tier2's stays warm. Perturbation: the fixed orange -> red.
   (d) screens: a console's mesh has one light. Perturbation: no screen lights -> red.
3. **Floor edge.** A slab under the floor (10 px, the wall's art), on a 1 px ring outside the floor quad (no z-fight);
   a parapet 6 px on the south and east sides, broken at the gate, drawn when that wall is hidden; corner posts 2x2,
   10 px. Gates: slab depth and ring, parapet height <= 6, gap over the gate's columns, posts at the corners, none
   inside the floor rect. Perturbations: parapet 12 -> red; no gap -> red.
4. Visual check, rooms plan first (day, night, low, far), then open; shots `r3-L-*.png`; instance count, frame time.

## Worklog

Done: causes. Current: 1. Next: 2, 3, 4. Blockers: none. Irreversible: none.
