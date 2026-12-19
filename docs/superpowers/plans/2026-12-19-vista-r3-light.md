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

5. **The first view** (added by the coordinator, the user's choice from the camera mock): pitch 0.60, the distance
   fitted to the rooms plan's rooms in use (layout.js `zonesOf`, kind room, not empty), the whole hall when none is in
   use and in the open hall; a saved camera untouched; the zoom range still reaches the whole hall. Gates C0-C5 in
   `hall3d.test.mjs`. Perturbations: whole hall always, empty rooms counted, pitch 0.75, a zoom keeping the fit live,
   the saved camera ignored, no live refit: each red.

## As built (spec deltas)

- **Light numbers.** `AMB` 0.07 (the moon was 0.06), `NIGHT_TINT` 0.5, `FIG_LUM` 10.5 (was 8, raised for night legibility, below) with `FILL` 0.04..0.25 (the fill
  is per world: what the ambient leaves short of 8 on the world's scribe art), `DAY_TINT` 0.25 capped by `CAST` 1.12
  (Orbital's blue haze tints less), `TURN` 25° (the plan said 45: at 45 the faces the first view sees kept 0.8 of
  their daylight; 25 keeps 0.9), `SCREEN` 0.25. Lights keep the old candle's luminance in their own hue. The fill is
  a floor, not an addition: a figure's light is `max(L, ambient + fill)`, so a scribe by a lamp is no brighter than
  before and only a scribe in the dark is lifted.
- **Screens.** A desk's slate is a recessed screen in every world, so a manned desk has two lights (candle, slate):
  `MAXL` 64 -> 96 (2 x 96 vec3 uniforms, under WebGL2's guaranteed 224).
- **Strips.** The fix also shows the open plan's channels and sills in 3D (the same rule hid them).
- **The edge.** `SLAB` 10, `PARAPET` 6, `POST` 10; slab ring 1 px outside the floor's quad (no z-fight); the
  parapets and posts replace the south and east walls while those are cut away.
- **The first view** is fitted again when the set of rooms in use changes, until the user turns, pans or zooms (the
  roster arrives after the first frame: a one-shot fit would see no room in use). The coordinator's terms (msg
  msg_421be0e8240d): keyed on the rooms' ids, not their sizes (`roomsInUse`); a freed room stays in use for the rooms'
  own grace, which planLayout already applies (`DEPT_GRACE_MS`: the room's zone stays not empty until then, measured), so
  the camera adds none; the camera eases over `EASE_MS` 800 (smoothstep, the distance on its log), never jumps. Gates C6,
  C7. Perturbations: a jump (K8), freed rooms ignored (K9), no frames drawn during the ease (K10): red. Keyed on the
  rooms' geometry (K7) stays green: in the rooms plan a room's cell changes size only when the hall does (30 scribes:
  366 -> 430 high), and the hall's size is in the key anyway, so K7 is an equivalent mutant.
- **G6b** (`vista3d.test.mjs`, worker B's): at pitch 0.60 the first view on a square canvas saw the vista from an eye
  attenuated by m 1.06 to 1.08; worker B raised the inner radius (INSIDE 1.22, G6b over pitch 0.75 and 0.60), merged
  from vista-p1: green with this camera.

## Measured (rooms, n = 12, night, the same kept camera on both builds: yaw 0.55, pitch 0.75, dist 1539)

The scribe bay's luminance (box 700..960 x 360..590 of a 1280 x 800 frame, canvas pixels), before (`6387f97`) -> after
(`efcf184`), mean / p90:

| world | before | after | world | before | after |
| --- | --- | --- | --- | --- | --- |
| tier2 | 14.0 / 21.9 | 17.2 / 27.5 | orbital | 10.8 / 12.5 | 17.1 / 23.8 |
| forge | 13.7 / 21.6 | 16.9 / 27.2 | corpo | 6.2 / 7.1 | 10.1 / 13.2 |
| xenos | 13.7 / 21.6 | 16.8 / 25.8 | rain | 5.8 / 5.9 | 9.6 / 12.1 |
| night | 13.5 / 21.7 | 16.7 / 27.3 | matrix | 5.9 / 6.4 | 9.8 / 12.7 |
| contrast | 13.8 / 22.4 | 17.0 / 28.3 | synth | 5.7 / 5.6 | 9.3 / 11.8 |
| cyber | 5.6 / 5.7 | 9.2 / 11.5 | tower | 18.7 / 28.8 | 19.1 / 29.3 |
| vault | 11.1 / 13.5 | 15.9 / 21.4 | darwin | 7.4 / 9.4 | 8.7 / 13.6 |

The spread between worlds falls from 3.3x to 2.2x; the dark worlds gain about 65 %, the candle worlds about 23 % (the
ambient 0.07 and its haze tint light the floor too). Open plan (the whole-hall view on both): cyber 2.4 -> 3.4, tier2
5.7 -> 6.3.

Frame time (the frame's callback plus `gl.finish()`, 30 frames): median 0.5 to 0.7 ms on both builds in every world.
Instances (tier2, rooms, 12): 112,022 -> 113,316 (+1,294: the slab and the parapets). 40 scribes: 207,379, 0.9 ms.

Lights: a manned desk sends two (candle, slate). Rooms 12 scribes: 39; 24: 67; 32: 86; 40: 105 (open 40: 107), over
`MAXL` 96 from about 36 scribes. Past the cap `sendLights` drops the dim screens first, never a candle (gate L6).

## Night legibility (coordinator, task_019f92e0bb77 item 3)

Reference: the review pack's shot 2 (the before build, the same kept camera): tier2 14.0, tower 18.7 (bay mean).
At `FIG_LUM` 8 the dark worlds stood at cyber 9.2, corpo 10.1, rain 9.6: 0.66, 0.72 and 0.69 of tier2's 14.0, about
half of tower's 18.7 (0.49, 0.54, 0.51). Under both.

Cause of the rest of the gap: the fill already evens out the dark-spot scribes (every world's figure under the ambient
and fill alone at 8.0, vault 8.5), and the fill is a floor under the lamps' light, so a lamp-lit scribe takes none of
it. What stays darker is the art under the same lamps: the scribe's art luminance is 29 (cyber), 34 (corpo), 37 (rain)
against 44 (tier2) and 69 (tower), and the bay's floor and desks follow their palettes.

Raised `FIG_LUM` 8 -> 10.5, the most the figure ceiling allows: cyber's and corpo's fill at the 0.25 cap, rain's 0.23,
every world's dark-spot figure at most 10.5 (gate L1, `FIG_HI` 11; `FIG_LUM` 12 -> red). Measured (same camera, mean/p90):
tier2 17.1/27.5 -> 17.3/27.7, tower 19.1/29.2 -> 19.1/29.3, cyber 9.2/11.5 -> 9.4/12.1, corpo 10.1/13.2 -> 10.5/14.1,
rain 9.6/12.1 -> 9.9/12.9. Within the cap the fill buys 0.2 to 0.4 of bay luminance: the dark worlds stay at 0.67 to
0.75 of the pack's tier2 and about 0.5 of its tower. Closing it needs a change beyond the fill's cap (a lamp-lit
figure lift, or the palettes): an open question to the coordinator.

## Worklog

Done: 1-5, docs, the eased refit. Blockers: none. Irreversible: none.
