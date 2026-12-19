# Vista: a themed world behind the hall

**Status.** Draft 2026-12-19, revised the same day after the design review (Fable, Antigravity; findings and what
was done with them at the end). Decisions D1-D4 are the user's.

**Why.** Behind the hall there is nothing to see. Around the stage the page shows riveted iron plates
(`chrome.js` `backdrop()`, a 40x40 art px tile as the body's CSS background, under a radial vignette). In the 39°
view the hall's corners are transparent onto those plates. In the 3D view the background is
`gl.clearColor(T.ink.backdrop)` (`hall3d.js`), a flat colour. The back wall's windows paint their own small sky,
which nothing around the hall continues. The hall stands in a theme's world, but you never see that world.

**Goal.** One vista per theme: the world outside the hall, drawn in layers, seen around the hall and through its
windows, in the flat, 39° and 3D views. The first theme is A, Ordo Administratum: a hive city seen from a high spire.

**Non-goals (this round).** Vistas for the themes with their own window art (one issue each, after A is approved in
the real UI). See-through windows in 3D. The mobile and remote views. The desktop strip and column. The bay walls'
extra windows (`scene.js` `bayWall()`): they stay painted.

**Anti-goals.** A moving backdrop (Q3: it stays still; only small lights and smog move). A higher frame rate at rest.
Anything that competes with the hall: the vista is quieter than the candles, the labels, the petitions and the
beacon. Art that copies an existing game's look: the hive city is our own.

## Decisions (user, 2026-12-19)

| Code | Decision |
|---|---|
| D1 (Q1 a) | The vista shows **around the hall** and **through the existing windows**. The back wall stays: no new bay window. |
| D2 (Q2) | **Hand-drawn layers** (O1) are the source. Code adds only what art cannot do well: the sky and depth gradients, the haze, lit windows at night, drifting smog, moving lights. |
| D3 (Q3 a) | **No parallax** in the flat and 39° views. The vista is fixed to the hall: it pans with it, like the back wall. |
| D4 (Q4) | First theme: **A, Ordo Administratum** (the default `BASE` theme). |

## What a vista is

A vista is one optional art family, `vista`: `ui/art/vista.png` + `.json` for the base art; a theme's own in
`ui/art/<theme>/vista.*`, listed in its `theme.json` `art`. All sizes below are **art px** (`RES` = 2 art px per
logical px). It holds up to four **layer** frames, back to front:

| Frame | Width | Administratum content | Key slots |
|---|---|---|---|
| `far` | 416 | Pale spire silhouettes, almost lost in the smog | 2 shades |
| `mid` | 544 | Hive stacks: gothic hab blocks, chimney stacks; the **landmarks** (a cathedral spire with an aquila) live here only | 3-4 shades + `w` |
| `near` | 672 | Close structure: a gantry, chains, a pipe run | 3-4 shades + `w` |
| `low` (optional) | 544 | The top of the underhive smog, the lower stacks fading into it | 2 shades |

- **Drawn once, in key-palette slots** (`ui/art/key.gpl`). Day and night are two palettes, never two drawings.
- **Widths are coprime-ish and wider than a window period** (a window every 80 logical px, `props.js` `alcoves`), so
  neighbouring windows never show the same crop, and the layers' repeats do not line up.
- **Anchored on a horizon**: a `horizon` anchor in each frame's JSON (the row where the layer's base meets the smog).
  Each view places it on its own horizon (below). Spires may rise above it.
- **The sheet is whole.** A theme's own `vista` replaces the base one entirely: no frame of the base vista is merged in
  (unlike other families, `sprites.js` `sheetOf`), so a theme that omits `low` has no `low`.

**Which themes show a vista.** The vista follows the window, as `wallart.js` already pairs the tall window with its
hangings: a theme shows the vista drawn by the same art directory as its `WINDOW`. So B-E (styles of the base art,
same windows) get the hive city, recoloured by their own palette; a theme with its own window art (F-N) keeps the
plates until it has its own vista. A theme pack follows the same rule.

### Colours

The theme gives two objects, `ink.vistaDay` and `ink.vistaNight`, each holding:

| Key | What |
|---|---|
| slots (`'1'`, `'2'`, ...) | The layer slots' colours |
| `sky` | `[zenith, horizon]` |
| `haze` | The colour layers fade toward with depth |
| `deep` | The underhive depths below the lowest layer |
| `lit` | A lit window |

All values `#rrggbb` (checked by `themepack.js`). Two keys, not five, so a night never gets the day's sky.

**Restraint (art direction).** The vista is dark at every hour (user, 2026-12-19, after seeing phase 1): the day is a
smoggy dusk (a brown-grey sky, an ochre glow at the horizon), the night near black. Every layer gets some haze, `near`
included (at least 0.25); `far` the most. At night at most about 2 % of the `w` pixels are lit, dimmer than the hall's
flame (`theme.js` flame `#f0a83c`). **No red light** in the vista: red belongs to the beacon and the petitions.

### Procedural part

All deterministic, seeded with `rnd()` (`liveliness.js`):

| Part | What | When |
|---|---|---|
| Sky | A vertical gradient above the art, `sky[0]` -> `sky[1]` | Always |
| Depths | Below the lowest layer, a gradient into `deep` | Always |
| Haze | Each layer mixed toward `haze` by depth | Always |
| Lit windows | Lit or dark by a hash of the 2x2 cell at its **world** x (not the tile x), so repeats differ | Always (still) |
| Smog | The back wall's cloud band (`backwall.js` `drawClouds`) is kept for a theme with a vista, tinted with `haze`; 2-3 soft bands drift across the corners | Liveliness > 0 |
| Lights | A few points cross the sky (a shuttle, servo-skull eyes); a searchlight sweeps the smog by night | Liveliness > 0 |

The moving parts follow Liveliness (`ambience.js` `AMOUNT`): off draws none; they run at the idle frame rate.

## Where it shows, per view

### Through the windows (flat and 39°)

The Administratum window is `WINDOW_TALL` (sheet `walls`), a stained-glass lancet. Its glass cannot carry a picture:
444 `u` pixels of 3024, in 214 runs, the longest 6 art px; the `v` panes are a leaded band at rows 54-65, beside the
figure. A mixed-in picture reads as noise by day and black by night. So the window shows a **two-tone silhouette**:

- Each `u` and `v` pixel takes either its glass colour (as today) or a darker **building** shade (the glass colour
  darkened), from the opaque mask of `mid` and `near` at that pixel.
- The lit `w` windows of the vista are drawn over it **untinted**, after the darkness pass (`lighting.js`), so at night
  the glass shows dark stacks and a few warm points.
- The lead, the tracery and the eye stay as drawn. The smog band (kept clouds) crosses the glass.
- **Sampling is in the wall's plane, in both views**: the window band (`WIN_Y` .. `winBottom`, `wallart.js`) shows the
  upper `mid` layer, at the window's x in the hall. In 39° the windows do not sample the corners' screen position (the
  wall top is slanted: a horizontal horizon would give the west window sky and the east ones smog). The city in a
  window is not meant to continue the city in the corner beside it.

### 39° view: the corners

The corners lie inside the scene canvas (`view.js` `sceneSize` is the hall's bounding box), so the vista is **baked
into `background()`'s cached canvas** there, under the hall, cut by the hall's shape. The wall top runs from about
y = -62 (west) to +53 (east) logical px for a 346 px hall: there is no sky above the NW peak. The corners' horizon is
**one horizontal line about 40 % down the north wall's drop**, tuned in phase 1 on placeholder art, so the east wedge
shows spires and sky, and the near corners show `low` and the depths. The darkness overlay is cut to the hall
(`app.js`, `lighting.js`): the night vista is therefore drawn complete by `vistaNight`, not dimmed by that pass.

A soft drop shadow under the hall's diamond keeps the hall above the vista.

### Around the stage (flat, and 39° margins)

Outside the scene canvas (a window wider than the scene, an explicit Scale), a `#vista` canvas replaces the plates:

- Drawn at the hall's pixel size (`scale`, `viewport.js`, fractional: about 1.93), `image-rendering: pixelated`, and
  **snapped to the scene's origin** so it never drifts a pixel against the stage while panning.
- Each layer is cached once as a strip (theme, day/night); the canvas tile-blits the strips at the pan offset. Resize
  and pan blit, they never rebuild.
- The radial vignette moves above `#vista`. `#vista` is hidden under `html.strip`, `html.three` and `html.iso.bare`.
- In the flat view its horizon is the windows' band row; below the floor line it is all depths. Checked against the
  brass frame in phase 1.

### 3D view

At the default camera (pitch 0.75 rad, FOV 0.7, `hall3d.js`) the view spans 0.4 to 1.1 rad below level: the
horizon is not in frame. So the 3D vista is mostly **seen from above**:

- **Sky and depths**: one full-screen view-ray pass (sky above the horizon, `deep` below), replacing `clearColor`. It
  covers any pitch.
- **A smog sea**: a horizontal disc below the floor, `low`'s colour fading to `deep` by distance, with the `far` and
  `mid` spires rising through it.
- **Cylinders for the horizon band**: `far`, `mid`, `near` on concentric cylinders, drawn first with no depth write,
  their translation attenuated with the camera so zoom never clips them, 3 to 5 repeats around the circle.
- **Their own small program**, like the floor's, unlit: day and night textures mixed by the `night` uniform (it is
  continuous 0..1, not a switch), the lit windows baked into the night texture's emissive part. Nearest magnification;
  minification tuned in phase 3 against shimmer while orbiting.
- Judged at pitch 0.75, not at level.
- The windows stay painted panes this round (`kind` 2).

## Settings

Settings > Appearance > **Backdrop**: *Vista* (default) / *Plates*, and in the 39° view a third choice *Off (show
the desktop)*.

- *Vista*: this design. A theme with no vista shows the plates.
- *Plates*: exactly today's look, windows and clouds included (the escape hatch).
- The existing `isoBackdrop` boolean migrates: `false` -> *Off*, `true` -> *Vista*.

## Theme packs

- `vista` is an **optional** family: a pack without it is valid. No existing key becomes required.
- `themepack.js` learns `ink.vistaDay` / `ink.vistaNight` (shape and `#rrggbb` values); `artcheck.js` learns the frame
  names, free layer sizes (not the base's), the `horizon` anchor and the seam rule (R5);
  `tools/theme_pack.mjs check` reports them.
- `docs/theme-packs.md` and `docs/theme-pack-template/` get a vista section.

## Proof (round one)

| Code | Gate |
|---|---|
| R1 | `ui/vista.test.mjs`: the same theme, size and day give the same pixels; lit windows differ by day and night and between two repeats of a layer; Liveliness off draws no moving part. |
| R2 | A theme with no vista, and the *Plates* setting, draw the plates exactly as before (pixel compare against today's `backdrop()` tile). |
| R3 | The window glass: with a vista, a `u` pixel is glass or building by the mask behind it; the lead (`k`) never changes. Perturb: an empty vista leaves all glass as today. |
| R4 | `themepack` / `artcheck` accept a pack with a valid vista and with none; reject a bad frame name, a missing `horizon`, a non-hex colour, a broken seam. |
| R5 | Seam: for each layer, the solid occupancy below `horizon` at column 0 matches column `W-1` (no cut silhouette). The gate fails on a deliberately cut sheet. |
| R6 | Themes B-E show the hive city recoloured; F-N show the plates (until their own vista). |
| R7 | After the art: `node ui/art.test.mjs`, `node ui/sprites.test.mjs`, the galleries (`node tools/sprite_sheet.mjs`), the Orca banners (`node tools/orca_banner.mjs`), the whole suite. |
| R8 | Seen in the real app, flat, 39° and 3D (at the default pitch), day and night, by the user. |

The sprite viewer (`ui/sprites.html`, `ui/spritecatalog.js`) lists the vista's layers as cells.

## Phases

1. **Mechanism + placeholder art**: the family, the inks, the glass silhouette, the 39° corners in the cached
   background, `#vista` for the margins, the setting. Placeholder layers (blocks) to tune the horizons in every view.
2. **Administratum art**: the layers, the day and night palettes, lit windows, smog, lights.
3. **3D**: the sky pass, the smog sea, the cylinders.
4. **Other themes**, one issue each (Orbital: a planet and stars; Rain City / Corpo: the megacity; Darwin: a volcanic
   coast; ...). Themes whose windows already paint a city (Neon Grid, Corpo Tower, Rain City, Green Code, Sunset
   Drive) get their window art reconciled with their vista then.

## Phase 2 (approved 2026-12-19, after seeing phase 1 and the first 3D)

The user saw the installed phase 1. The rings in 3D "look like nothing": at pitch 0.75 the horizon is never in frame,
the far rings have the coarsest texels (about 4 px on screen against 1.6 px for a hall voxel), the blocks are bigger
than the hall's wall and hug it, and there is no fog (Fable's 3D design pass, mockups kept outside the repo). Phase 2
replaces the rings and draws the real art. Decisions:

| Code | Decision |
|---|---|
| D12 (Q12) | **3D: a field of voxel towers in fog** replaces the rings. About 600 towers in an annulus 2.2 to 14 Rh (Rh: the hall's half diagonal) on a jittered 0.8 Rh grid, 75 % filled; each tower extruded from the layer art (the clear columns above `horizon` split a layer into towers; each run of rows of one width is one square tier), at 2 px texels so nothing is coarser than a hall voxel. Roofs slot 4, x faces slot 3, z faces slot 2. Beyond 4.5 Rh about 14 % are great spires (2.4 to 3.7 Rh with a needle). Depth test and write on in the vista pass, depth cleared before the hall. |
| D13 | **Fog toward a lighter smog**: `f = max(smoothstep(-0.9 Rh, -2.0 Rh, y), 1 - exp(-d / 9 Rh))` toward `haze`, lit windows taking half of it; the sea plane at -2.2 Rh in `haze`, darkened toward `deep` in the abyss under the hall (r 0.6 to 3.2 Rh); two smog sheets at -1.0 and -1.5 Rh (stepped alpha from block noise); the sky gets `haze` over its lowest 0.10 of sine elevation. The night must keep the towers readable: its smog stays a step lighter than its towers. |
| D14 (Q15) | **The hall stands on its own spire** in 3D: a cornice, a neck, a shaft down to the sea and four buttresses, code only, drawn with the real camera. |
| D15 (Q18) | **Two levels of 3D city**: the ordinary towers above, for every theme, from the layers alone; and **2 to 4 landmarks per theme**, true voxel models carved from small drawn views like the scribes (`vox3d.js` `carve`), a new optional family `vista39` (for Administratum: a cathedral with an aquila). |
| D16 (Q13) | **The layers are redrawn as thin separate spires** (aspect 1:3 to 1:8), which also serves the 2D views. |
| D17 (Q14) | A theme without a city sets `vista3d: "none"` in its `theme.json` (default `"towers"`): sky, sea and smog only, plus its landmarks. |
| D18 (Q11 b, Q17 a) | **A theme's own vista always wins**, built-in themes and packs alike: B-E get their own scenes though they keep the base windows. The window rule and its `theme_pack check` warning ("never shown") are removed (this reverses Q6). |
| D19 (Q10) | The 14 vistas: A hive-city spires, cathedral, chimneys, gantries, smog. B forge world: stacks, furnaces, a pour's glow. C alien ruins, two moons, strange growth. D a fortified cathedral under a violet warp storm. E distant pyres, smoke, gibbets. F neon megacity, ground grid, antenna towers. G stars, a planet, far stations (no ground: the sea is the void). H skyscraper roofs from above, corporate signs. I a city in the rain, signs, flying vehicles. J a green wireframe city, glyphs. K a striped setting sun, wireframe mountains, palms. L mountains, a sea of clouds, a moon. M a wasteland of rocks, pylon carcasses, a veiled sun (our own style, not a copy of any game). N a volcanic coast, jungle, a sail offshore. All stay dark (dusk by day, near black by night). |
| D20 (Q16) | The night share of lit windows is tuned later, by eye. |
| D21 (Q20) | **3D relief for the worlds without a city** (amends D17): a third mode `vista3d: "terrain"` extrudes far, mid and near as a voxel landscape (mountains, mesas, rocks, a coast) in rings around the hall, which stands on a rock pillar. Arcane Tower, Vault and Darwin use it. Orbital keeps `none` (the void) with 4 to 6 stations as landmarks, closer to the hall. Reason: under `none` the hall floated over a flat grey void (the user's "looks like nothing" again). |


**Round three: the hall in its world (review 2026-12-19).** Fable and Antigravity reviewed a uniform pack of the 14
worlds (6 shots each, rooms layout, `%LOCALAPPDATA%\Temp\vista-review\`). Both found the vista dark at every hour as
designed, and the hall the weak part: a generic block under it, about ten times darker than the world at night, no
edge, and a default camera that never sees the horizon (so landmarks and sky bodies stay hidden). The user's decisions:

| Code | Decision |
|---|---|
| D22 (Q21) | The default 3D pitch (0.75) changes only after a mock: 3 worlds at 0.75, 0.60 and 0.55, rooms layout, 12 scribes. |
| D23 (Q22) | **Four base archetypes** under the hall replace the spire shaft and the rock pillar: a gothic bastion (the Ordo worlds), a megastructure deck (the neon worlds), a stepped crag (the terrain worlds), a station module (Orbital); each world adds its own **crown** on top (pinnacles, chimneys, braziers, signs, aviation lights, a bunker collar, roots...). |
| D24 (Q23) | **Sunset Drive** switches to `vista3d: "terrain"`, its striped sun placed where the default camera sees it, grid lines on its ground plane. |
| D25 (Q24) | Every batch runs: the fixes (night scribes lit by screens as well as flames, the 3D Sanctum carpet, the forge's floating plate, the terrain pillar, sky bodies cut in 39°, the 39° rooms framing), light both ways (the world tints the hall, the hall glows on the near smog), a real floor edge (slab, low parapet, corner posts), the bases and crowns, Orbital's station, bridges from the hall's door to the world, and motion (rain, glyphs, plumes, warp flashes) on a low tick that keeps the idle frame rate. |

**Order.** (1) The tower field and the spire in 3D, the own-vista rule, and the Administratum layer art as the
pilot, in parallel; the user checks the pilot in the three views. (2) The landmarks (`vista39`, Administratum's
cathedral). (3) The other themes in waves of four, each with its layers, inks and landmarks; the themes whose windows
paint a city get their window art reconciled with their vista.

## Round two

- See-through windows in 3D.
- A dawn and dusk sky between day and night.

## Phase 1 as built (2026-12-19)

What changed from this design during phase 1 (plan `docs/superpowers/plans/2026-12-19-vista-p1.md`, its "Spec
deltas" F1-F14 hold the details):

- **The Backdrop setting** is one select, `backdrop`: *Vista* (default) / *Plates* in the flat and 39° views, *Off
  (show the desktop)* in 39° only (`settings.js` `backdropOf` migrates `isoBackdrop`). Shown in 3D too (Vista /
  Plates; a saved *Off* shows as *Plates* there). Not shown in the strip or the column.
- **The vignette.** The flat view keeps the plates' radial vignette, now over the `#vista` margins. The 39° margins
  have no vignette: the stage has no frame there and its corners are the vista too, so a vignette would outline the
  stage's rectangle (`hall.css` `html.iso #vista::after`).
- **The window rule, for packs** (phase 1; removed in phase 2 by D18: a theme's own vista always wins). A theme's
  vista showed only when its windows came from the same art folder, and `tools/theme_pack.mjs check` warned.
- **The night lit colour.** The night `lit` stays dimmer than the theme's flame (`ink.flame`) and never red
  (`theme.test.mjs`, every shipped theme, no exception since the darker inks). For packs it is
  art direction in the guide, not a check.
- **Lit windows through the glass** and the moving parts are phase 2: in phase 1 the glass silhouette is dark only.
- **The 3D view** got its vista in the same branch (plan `docs/superpowers/plans/2026-12-19-vista-3d.md`): a sky and
  depth view-ray pass, a smog sea 0.6 half diagonals under the floor (at one wall height the spires barely showed at
  pitch 0.75), far / mid / near rings (4 / 3 / 3 repeats, so each texture stays within 2048 px), one unlit program.
  "Translation attenuated" is an attenuated eye: past 0.8 x the near radius the vista is seen from an eye scaled
  toward its centre, so zoom never clips it. Rows below `horizon` are not drawn in 3D; `low` is the sea's colour.
  Plates keeps today's `clearColor` exactly.
- **The sprite viewer** lists the vista last (`VISTA.<layer>`, a day and a night cell), so every earlier cell ref
  keeps its row; a world whose own windows have no vista lists none.

## Design review (2026-12-19)

Fable (`Fa`) and Antigravity (`Ag`) read the first draft and the code. Their key code claims were checked:
the 3D default pitch 0.75 (`hall3d.js:424`), frame merging from the base (`sprites.js` `sheetOf`), a window every
other 40 px alcove (`props.js` `alcoves`), the 39° bounding box (`view.js` `sceneSize`).

| Finding | Source | Outcome |
|---|---|---|
| 39° horizon at the wall top is a slanted line: no sky at NW | Fa F1, Ag F1 | Accepted: windows sample in the wall's plane; corners get one horizontal horizon ~40 % down the drop |
| 3D default pitch never shows the horizon | Fa F2, Ag F4 | Accepted: sky/depth view-ray pass, smog sea, cylinders for the band only |
| Stained glass cannot carry a picture; 0.5 mix is mud | Fa F3, Ag F3 | Accepted: two-tone silhouette (Fa); lights untinted after the darkness pass |
| `VW` 320 repeats per window; lights cloned | Fa F4, Ag F7 | Accepted: coprime widths, landmarks in `mid`, world-x hash, art px stated |
| Base frames merge into every theme | Fa F5, Ag F5 | Accepted: the sheet is whole; the vista follows the window's art directory |
| Sky / haze / deep had no night value | Ag F2 | Accepted: `vistaDay` / `vistaNight` objects, hex checked |
| Night continuity window <-> corner fails | Fa F6 | Accepted: the claim is dropped; `vistaNight` is complete |
| `#vista` drifts against a fractional scale; corners are inside the scene | Fa F7, Ag F8 | Accepted: corners baked in `background()`; `#vista` margins only, snapped, strip-cached |
| 3D `night` is continuous; `kind` is per voxel | Fa F8, Ag F4 | Accepted: own program, textures mixed by `night` |
| Clouds were the only motion in the glass | Fa F9, Ag F8 | Accepted: kept, tinted with `haze` |
| The vista competes with the hall | Ag F6 | Accepted: restraint rules, no red, drop shadow |
| `v` panes are not low | Fa F10 | Accepted: text corrected |
| *Off* is the same as *Plates* outside 39° | Fa F11 | Accepted: *Off* offered in 39° only |
| Margin horizon unspecified | Fa F12 | Accepted: the windows' band row, checked in phase 1 |
| Bay walls' extra windows | Ag F9 | Accepted: stated as a non-goal (they stay painted) |
