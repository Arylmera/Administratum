# The HD view — design

The same hall as today, drawn with fine 3D models, real materials and soft light instead of voxels made from the
sprites. It is a new view beside the four that exist; none of them is replaced or changed.

**Status: draft, waits on the user's approval.** Spike: `notebook/hd-spike/` (git-ignored, throwaway): one free corner in
three.js with Blender models, approved for its look on 2026-12-22.

## Intent

- **User's words**: "exactly the same room that we have now", in a version that is not pixelated, "pretty and fine, as if
  we were really in the Warhammer universe", with quality settings and a cap at 30 or 60 fps. "I don't want to remove
  the previous ones."
- **Goal**: open the app, pick the view, and recognise your own hall: the same rooms, desks, scribes and petitions, at
  the same places, doing the same things.
- **Success**: a session that starts, works, asks and ends reads as clearly in HD as in 3D, and the widget stays light
  enough to leave open all day.

**Non-goals**: the worlds outside Warhammer 40k in HD (a later project each), HD in the strip, the column or the phone page, new hall
features, HD theme packs.

**Anti-goals** (a failure even if it works): a second hall whose layout drifts from the first; a pretty view that is
too heavy to leave open; copied Games Workshop designs.

## Decisions

| | Decision |
|---|---|
| **HD1** | **A view, not a theme and not a switch.** Settings > View and size > View gains **3D HD** after **3D** (`adm.view` = `hd`). A theme changes the world, its colours and its words; HD changes only the drawing. As a theme it would copy Ordo Administratum's wording and palette, and could not be read in Flat or 2.5D. A separate switch would be a second control for one choice. *User left the form open; this is the recommendation.* |
| **HD2** | **Ordo Administratum only at first** (`tier2`). With another theme the setting stays on 3D HD, the hall is drawn by today's 3D view, and a hint under the setting says so: "This world has no HD art yet: drawn in 3D." Back on Ordo Administratum, HD returns by itself. The four recoloured Ordos count as other themes. **Since 2026-12-22 the five Warhammer 40k worlds have HD**, each with its own look (`ui/hd/look.js`) and machines (`tools/hd_art/<world>.py`), within HD's 10 MB. |
| **HD3** | **One plan, two drawings.** What stands where in a frame is worked out once and read by both 3D views (see Architecture). HD holds no position, route or rule of its own. |
| **HD4** | **30 fps by default, 60 as an option.** Setting **HD frame rate**: 30 / 60 (`adm.hdFps`). It caps everything, the turning camera too (today's 3D view draws every display frame then; that stays). At rest, the existing **Idle frame rate** applies; hidden or covered, the existing pause. |
| **HD5** | **Three qualities**, setting **HD quality**: Low / Medium / High (`adm.hdQuality`), default Medium. Table below. No automatic change of quality: the user's choice holds. |
| **HD6** | **three.js, vendored, loaded on demand.** Version pinned (0.187.0, MIT). `ui/` has no bundler and the CSP allows no inline import map, so a tool builds one ES module with only what HD uses, committed with its licence. Nothing of HD is loaded until the view is picked. |
| **HD7** | **Original models, made by script** in Blender (`tools/hd_art/`), committed with their output. No Games Workshop file, emblem or traced design. |
| **HD8** | **The art ships in the app**, at most **10 MB** (the 0.28.0 Windows installer is 5.4 MB: it would grow to about 15 MB, and each update downloads it). *Alternative*: a separate download on first use; it keeps the installer small but adds a network call, a failure mode and a signature to check. *Since, with every world in HD*: 22 MB at most, 10 of them shared by every world, 2 MiB a file for a world of its own (`ui/hdview.test.mjs`). |
| **HD9** | **Host only.** Not offered in the remote view, as the strip is not. |
| **HD10** | **Same camera and gestures** as 3D, and the same saved position (`adm.cam3d`): switching between 3D and HD keeps the point of view, a direct before / after. |

## What the user sees

- **The hall**: both plans (Open space, Rooms), growing with the sessions as now. Stone flags, block walls, the brass
  pipe run, stained-glass windows, hangings, the green floor channels, the Sanctum's red floor, the refectory, the gate.
- **Proportions**: today's, not the spike's. A model fills the footprint and the height of the voxel piece it replaces,
  so nothing overlaps and walks stay clear. No ceiling and no wall higher than now. Low inner walls stay low; an outer
  wall is still hidden while the camera is behind it.
- **Look (my call, judged in stage 1)**: the spike's materials, light and level of detail, on bodies a little stockier
  than real ones, so a figure of today's height and width still reads from the default camera. No doll heads, no voxels.
- **Painted surfaces**: what 3D paints from pixel art is redrawn for HD, none is reused as it is: floors, room tints,
  rugs, daises, windows, plaques and room names in stage 1; hangings, papers, screens and link art in stage 2.
- **Characters**: robed scribes, adepts, the Magos, the Watchman. The model's rank and an Antigravity session stay
  readable by robe colour and silhouette, as in 3D. Turning is eased over about 150 ms; places and speeds are unchanged.
- **Every signal kept**: petition labels and queue, stuck, sleep, doze and sheet tags, plaques, room names and colours,
  Suzerain daises and links, the mailbox and its seal, hover and click. The floating labels are today's HTML overlay,
  unchanged. Department plaques and open rooms' names, which 3D paints on its floor, are painted on HD's floor from the
  same data (`overlay.js` `plaques3d`), in smooth lettering.
  What 3D does not show today (the CI lamps) is not added here.
- **Light**: day and night by the app's own lighting setting. By night the moon through the glass, candles, screens. By
  day, sun shafts. **Liveliness** Off stops flicker, dust, sparks and shafts' movement.
- **Backdrop**: Vista or Plates. Until stage 3, Vista shows the plain backdrop colour in HD.

```
Settings > View and size
  View            [ 3D HD       v ]
  HD quality      [ Medium      v ]     only while the view is 3D HD
  HD frame rate   [ 30 fps      v ]     only while the view is 3D HD
  Backdrop        [ Vista       v ]
```

| | Low | Medium (default) | High |
|---|---|---|---|
| Models | light level | light level far, full near | full |
| Resolution | 1x | up to 1.5x | up to 2x |
| Shadows of the room and furniture | soft spots | main light, redrawn only when the layout or the hour changes | the same, and nearby candles |
| Shadows of figures | soft spots | soft spots | main light, every frame |
| Contact shading (AO) | no | no | yes |
| Halo (bloom) | no | yes | yes |
| Shafts, dust | no | shafts | both |

The spike's lowest mode saved almost nothing because it kept every model at full detail. Here detail is the first lever.

## Architecture

```mermaid
flowchart LR
  R[roster] --> L[layout.js] --> P[stage3d.js<br>what stands where]
  C[actors.js] --> P
  P --> V[hall3d.js<br>voxels, 3D]
  P --> H[hd/hall.js<br>models, 3D HD]
  K[cam3d.js<br>camera, picking] --> V
  K --> H
  V --> O[overlay.js labels]
  H --> O
```

- **`ui/stage3d.js`** (new, pure): the part of `hall3d.js` `draw` that decides, lifted out: desks, consoles, room
  computers, props, fences, links, the mailbox, the Magos, each actor with its place, facing, pose, gesture, rank and
  step, the walls in sight, the lights. It returns a list in today's units (art px: `u`, `v`, height). It uploads nothing to
  the GPU. Three of today's decisions are read from built voxels: the lights (from the meshes), the room a resting figure
  keeps from furniture (from its carved body), the Magos's seat (from the throne). The lift moves these measures into
  plain data computed from the same voxels, so both views share the same numbers. This is the largest part of the lift.
- **`ui/cam3d.js`** (new): the camera, its gestures, `project`, `projectWall`, `actorAt`, `mailAt`, lifted from
  `hall3d.js`. Both views get the same behaviour from one file.
- **`ui/hall3d.js`**: keeps its voxels and shaders, reads the two files above. Its picture must not change.
- **`ui/hd/hall.js`** (new): `makeHallHD(canvas)` gives the same functions as `makeHall3D`, so `app.js` treats both
  alike. It has its own canvas (`#scenehd`), made on first use and freed when the view is left.
- **`ui/view.js`**: `hd` is `three` with one more flag (`view.hd`); `mode` stays `'39'` under it, as for 3D. Every
  `view.three` rule in `app.js` then holds in HD.
- **`ui/hd/models.json`**: the list from a piece's kind (`DESK`, `SHELF`, `scribe opus`...) to its model.
- **A piece with no HD model** is drawn from its voxel mesh, under the HD light. The hall is therefore complete from the
  first day, and a new object added later never goes missing. For the release of a stage, the pieces listed in that
  stage must all have their model.

### Characters

One skinned model per figure, one mesh and one material each, colours per vertex so a rank is a recolour plus its own
headpiece. Clips by name, chosen from the stage's pose and gesture: `walk` (its phase from the distance walked, so feet
do not slide), `sit`, `write`, `think`, `wonder`, `stretch`, `doze`, `nap`, `stand`, `queue`, `burn`. A missing clip
falls back to `stand` or `sit`. The robe covers the legs: the walk is carried by the hem, the shoulders and the head.

### Lights

A desk has two lights and a hall can hold 40 scribes: one real light each would sink the frame rate. The candle and
screen pools on floor and furniture are painted (a light texture remade when the layout changes, flickering as a
whole); real lights are few and fixed in number per quality. **Rule: the number of real lights and of shadow maps
does not depend on the number of sessions.**

### Constraints from the app

- **CSP** (`tauri.conf.json`), unchanged: no inline script; no `blob:` in `connect-src`, so textures are separate files,
  not embedded in the `.glb`; no `wasm-unsafe-eval`, so no Meshopt or Draco decoder: models use plain or quantised
  geometry. The spike used both and must not be copied on this point. To be proven in the installed app, not a browser.
- **WebViews**: WebView2, WKWebView and WebKitGTK, all through WebGL2.
- **Failure**: no WebGL2, or a file that does not load: the 3D view takes over, once, with the cause in the log, as 3D
  falls back to 2.5D when it cannot start. The saved setting becomes `3d`.
- **Lost context** (a driver reset): nothing handles it in the app today. HD does: it rebuilds itself once; a second loss
  in the same run falls back to 2.5D, which needs no WebGL. The 3D view's own handling is not changed here.
- **While loading**: the 3D view keeps drawing until HD is ready; no black screen.

## Budgets

Measured by the spike on the user's PC (RX 9070 XT, about 1024 x 768): today's 3D 0.85 ms of GPU a frame, the spike 4 to
6 ms for one corner, one scribe, 650 000 triangles.

| Whole hall, 12 scribes, same PC and size | Low | Medium | High |
|---|---|---|---|
| GPU a frame | 2 ms | 4 ms | 8 ms |
| Triangles drawn (shadow passes included) | 150 000 | 400 000 | 1 200 000 |

- **Reference scene**: Open space plan, 12 scribes of which 3 walk, by night (the most lights), default camera, device
  pixel ratio 1, 1024 x 768. The Rooms plan, day and a 1.5 ratio are measured and reported, not gating.
- In stage 1, the pieces still drawn from voxels are measured apart and do not count; the HD pieces must then use at most
  60 % of each budget, the rest being kept for stage 2. The whole scene is held to the full budget from stage 2.
- JavaScript: at most 4 ms a frame at Medium. With 40 scribes, at most twice the 12-scribe figures.
- First picture within 3 s of picking the view, from disk. Shipped files at most 10 MB, library included.
- **Amended 2026-12-22 (every world in HD)**: 10 MB for what all worlds share, 2 MiB of models for each world with a set of its own, 22 MB in all. A world's set is read when it is picked and freed when it is left.
- **Amended again 2026-12-22 (3D Anime with art of its own)**: 14 MB shared, 2 MiB more for a world's drawn set, 32 MB in all (`2026-12-22-anime-cast-design.md`).
- **If the art outgrows 10 MB**: smaller textures first, then lighter models, then fewer variants. The spike's one corner
  is about 12 MB with compression HD cannot use, so pieces must be instanced and textures shared from the start. The cap
  is raised, or a separate download added, only by the user's decision. Stage 1 reports the size and a forecast.
- These are targets, not results. GPU time is not watts: no power figure is claimed.

**Measured on the built view** (2026-12-22, `tools/gpu_frame.js`, same PC, 1024 x 726, night, Open space, one run each):

| | GPU a frame | JavaScript a frame | Triangles |
|---|---|---|---|
| Today's 3D, 12 scribes | 0.47 ms | 0.4 ms | 421 000 |
| HD Low, 12 scribes | 0.39 ms | 0.6 ms | 182 000 |
| HD Medium, 12 scribes | 0.65 ms | 0.7 ms | 293 000 |
| HD High, 12 scribes | 0.94 ms | 0.7 ms | 507 000 |
| HD Medium, 40 scribes | 0.68 ms | 1.0 ms | 338 000 |
| HD Medium, Rooms, day | 0.58 ms | 0.7 ms | 271 000 |
| HD Medium, Ordo Machinum | 0.50 ms | 0.7 ms | 164 000 |

The 12-scribe HD rows were measured again after the figures' cloth was simulated (46 000 triangles a figure near, 80 000 the
master); the last three rows are from before. A close-up of the scribes: Low 0.80 ms and 474 000 triangles, Medium 1.56 ms and
1.09 million, High 2.35 ms and 2.66 million, over this design's 1.2 million at High: accepted for the folds, Low keeps
the light models. A 1.5 pixel ratio and a PC with no graphics card
are not measured.

## Stages

Each stage ends with the user looking at the installed app. A stage starts only on their yes. Stage 1 has an earlier look:
one desk and one walking scribe at true size in the real hall, approved before any other model is made.

| | Content | Done when |
|---|---|---|
| **1. The real hall** | `stage3d.js` and `cam3d.js` lifted out; the view, its settings, loading and fallback; walls, floors, windows, desks; one scribe that walks, sits and writes, in rank colours; the rest from voxels | The hall matches 3D piece for piece at the same camera; budgets met at Low and Medium; seen with real sessions |
| **2. The furniture and the cast** | Cogitator, shelves, hangings, papers, Sanctum and Magos, throne, refectory, gate, mailbox, consoles, fences, links; adepts, Watchman, rank silhouettes | No voxel piece and no pixel-art surface left in either plan |
| **3. The finish** | All gestures, day shafts, dust, sparks, the vista in HD, High quality, docs and screenshots | Every signal of 3D checked in HD; all budgets met |

**Stop rule, end of stage 1**: if Medium misses its GPU budget after two rounds of work, or the walk does not convince
the user, or the forecast size cannot fit the cap they accept, HD stops there. The lifted files stay (they simplify `hall3d.js`), the view is taken out, nothing else moved.
The view is released to other users only after stage 2; before that it is built and installed locally.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A, chosen** | A new renderer in three.js over the shared plan | A 0.7 MB library and models to make; materials, shadows, skinning and loaders come proven |
| B | Fine meshes in today's own WebGL2 renderer | No dependency; but skinning, shadows, materials and halo written and kept by hand, inside the file that must not change |
| C | Smooth the voxels | Cheap; soft shapes with no added detail, not what was asked |
| D | High-definition 2D pictures | Beautiful at a fixed angle; loses the free camera, and each pose of each figure is redrawn |

The user chose A on 2026-12-22, after the spike.

## Proof

| | Check |
|---|---|
| T1 | `stage3d.test.mjs`: on fixed rosters, both plans, 1, 12 and 40 scribes: every desk, prop and actor once, at the place 3D gives it today (values recorded before the lift). |
| T2 | 3D unchanged: the existing `hall3d`, `hall3dwalls`, `vox3d`, `air3d` tests pass untouched, and a pinned camera gives the same pixels before and after the lift, in every shipped world. |
| T3 | `hd.test.mjs`: every model of `models.json` exists, stays inside its piece's footprint and height, and is within its triangle and file budget; the total within 10 MB. An oversized fixture turns it red. |
| T4 | The models' sources and outputs agree: `models.json` holds a hash of the sources each output came from. CI has no Blender, so it checks the hash, not a rebuild. |
| T5 | Settings: values checked, defaults, rows shown only in HD, the theme without HD art, the fallback on a failed load. |
| T6 | CSP: `csp.test.mjs` unchanged and green; no `blob:` or WebAssembly in the vendored module's paths used by HD. |
| T7 | A performance page (`tools/preview.html?view=hd`) reports GPU time, JavaScript time, draw calls and triangles; run before each stage's review. |
| T8 | Live, in the installed app: a session starts, works, asks, is answered, sleeps and ends. |

`tools/preview.html` does not start since 0.27.0 (its fake Tauri lacks `setSkipTaskbar`): repaired first, as its own
change, since T2 and T7 need it.

## Risks

| | Risk | Answer |
|---|---|---|
| R1 | The scribe's walk or cloth looks poor up close | It is in stage 1, with the stop rule |
| R2 | Too heavy on a laptop with no graphics card | Low quality, 30 fps; not measured yet, no such machine at hand. The view is never the default |
| R3 | The lift changes the 3D view | T1 and T2, in a change of its own, before any HD code |
| R4 | A new hall object needs a second art | It shows from its voxels meanwhile |
| R5 | macOS or Linux WebView differs | Fallback to 3D; tried on the user's Mac before release |

## Left to the builder

File names inside `ui/hd/`, the bundling tool's form, texture sizes, the skeleton, how the light texture is remade, the
exact split of models. Docs to update in the same changes: `docs/DEVELOPMENT.md`, `docs/guide.md`, `README.md`.
