# A world in the HD view

The HD view (View > 3D HD) draws the same hall as the 3D view, in fine models. The 3D Anime view has drawn models, a drawn hall and a painted sky of its own; a world without them (a theme pack brings none) is drawn with its own HD models in the anime pen, the drawn ones of the world it is a style of for the rest, under the sky of the world it is a style of, or a sea of clouds: it needs nothing more ([below](#the-3d-anime-view)). This is the recipe for giving one more
world its HD art, whether the app ships the world or a [theme pack](theme-packs.md) brings it. You need Blender 5.2 or
later and a clone of this repository; the models are Python scripts, nothing is modelled by hand.

## What a world brings

| File | What it is |
|---|---|
| `hd.json` | the look: what the walls and floor are made of, the windows, the sky, the lights |
| `hd-models.json`, `hd-models.bin` | the models of its people and its furniture |

They sit in the theme's folder: `ui/hd/worlds/<id>/` for a world of the app, `<folder>/` beside `theme.json` in a pack.
The app reads them when the world is picked. A world that has none is drawn in 3D, and Settings says so.

- **A style** (its `theme.json` has a `base`) needs nothing: it wears its base's models, in its own hues (`bands`).
  It can bring an `hd.json` with only what differs (its sky, often), and models of its own for some pieces.
- **A world of its own** brings its five people. Without them it stays in 3D: it is never drawn with another world's. Every other
  piece it leaves out is the Ordo Administratum's, so bring them all unless the world is a gothic hall too. `"like": "<world>"` in `hd.json`
  takes the missing pieces and the look from another HD world of the app instead.

The plan of the hall, who stands where, who wears what colour, the labels and the clicks are the app's: the 3D and HD views share them.

## The people

Five models: `scribe` (a session, standing), `scribe_sit` (the same one seated), `adept` (its helper, smaller), `watch` (the watchman), `MAGOS`
(the hall's master, seated). They must be your world's own characters, and one must be able to tell at a glance from any side:

- **the model**, from the clothing's colour. Never paint it: put the garment in `ext(tint=n/4)` with a white `col`, and the app dyes it. Slot 1:
  the main cloth, 2: the hood, hair or second cloth, 3: the borders, 4: the stole or sash (its department's colour). The colours are the
  theme's (`rank` and `px` in `theme.json`, read by `ui/livery.js`), the same as in the 3D view.
- **the rank**, from the ornament. `ext(rank=1)`, `2`, `3`: a piece worn from novice, standard, high up. A plain figure is a novice;
  each rank adds something one sees.
- **the watchman and the master** from everyone else: another silhouette, not a recoloured worker.

`ext(part=(head, left arm, right arm, hem))` says what moves, 0 to 1 each, also as a function of the corners (`add(..., part=fn)`): the head turns
and nods, the arms lift from the shoulder, the hem swings with the step. Legs in trousers use the hem: 0 at the hip, 1 at the foot; each side goes its
own way. On the left arm the last number is how much a writing hand carries it (sleeve and hand up to .9), 1 the pen itself: the app moves it along
its line and shows the pen only while the session works (`figures.py` `scribe_sit`). The arms turn at the shared heights (`SHOULDER` in `ui/hd/figures.js`): `scribe` 31, `scribe_sit` 28.5, `adept` 21.4, `watch` 31.8, `MAGOS` 33;
say yours in `hd.json` `shoulder` when they differ. Figures stand at u 0, v 0, feet on z 0, facing south (+v). Heights: scribe about 42, adept 28 to 30,
watch 44 to 50. `scribe_sit` has its seat at z 11 to 12, its hands forward at z 21 to 23 on the desk. `MAGOS` sits inside its box, his origin on the middle of the
throne's seat (`THRONE` u 20, v 10): his head over u 0, his back to the cushion. The left hand of `watch` holds a light.
A glow of exactly `STORM` (.7) on a face or a visor shows a storm in the model's colour: good for a visor, not needed. Only the people may use .65 to .75.

## The pieces

The names, and the room each one has (u right, v south toward the viewer, z up, in art px; the build refuses a piece out of its box):
`MODELS` in [`tools/hd_art/build.py`](../tools/hd_art/build.py). Walls stand at v 0 behind a piece. What each one is in the hall:

desk, lectern: a session's workstation, seen from behind its scribe (the scribe sits at its south side, looks north) · console: an adept's · roomcog: a department's computer ·
COGITATOR: the great machine · SHELF, SHELF_B, SHELF_ARCHIVE: storage · PAPER_STACK, SCROLL_PILE, BOOKS, LOOSE_A, LOOSE_B, CRATE: clutter (LOOSE: flat on the floor) ·
CANDLES, BRAZIER: standing lights · RECAFF: the drinks machine · TABLE, BENCH: the canteen · LORD_DESK, THRONE, COG_MECH: the master's desk, seat, and what hangs behind ·
SEAL: a commit's trophy on a desk · CENSER: hangs from the ceiling · HANGING, HANGING_B, BANNER: on the walls · HONOURS: the leaderboard, its panel left plain (the app writes on it) ·
WINDOW: a window's frame, centred at u 18, 36 wide, the pane drawn by the app (`hall.window`) at v 0.9 · GATE, LEAF: the entrance, one leaf (the app mirrors it for the other) ·
PILASTER: on the walls · MAILBOX: the petitions' · TOWER_0, 1, 2: what stands on the horizon, about 1190 high (drawn at 0.2: `with at(sc(.2))` as `tower` in `furniture.py`).

## The script

In the app, a new world is also named in `SHIPPED` in [`ui/hd/worlds.js`](../ui/hd/worlds.js), and a style with an `hd.json` alone in `LOOK_ALONE` too: without it the world stays in 3D. A pack's needs neither.

One Python file with `MODELS = {'desk': (desk, (1200, 200)), ...}`: each piece's function and its triangles near and far; `FAR` may hold a far shape drawn by hand,
for boxy machines a thinning would break. In the app: `tools/hd_art/worlds/<id>.py`; a long one may be cut in parts it imports, `<id>_people.py` beside it. [`kit.py`](../tools/hd_art/kit.py) has the shapes (`box`, `cyl`, `lathe`, `sweep`, `tube`, `prism`,
`ring`, `sdf` for soft bodies: `cap`, `ell`, `smin`), [`cloth.py`](../tools/hd_art/cloth.py) lets cloth fall under gravity on a body, [`figures.py`](../tools/hd_art/figures.py) and
[`furniture.py`](../tools/hd_art/furniture.py) are the first world's, to read and to borrow helpers from.

- Matters (the first argument): stone, wood, metal, cloth, leather, parch, smooth (paint, plastic, skin, glass), screen (a live screen: `col` its ink, its `uv` the picture's).
- `ext(e=x)`: glows in its colour, up to .63. Above .9: a flame, which flickers. The lights the glow throws are `LIT` in [`ui/hd/light.js`](../ui/hd/light.js), at the first world's candles and screens: say
  your own in `hd.json` `lights` for each lit piece you move (`[]`: none).
- Colours are painted as you write them. No two faces in one plane, nothing floating, no hole one can see into, nothing behind the wall (v below 0).
- At most 25 000 triangles for one detail of a piece, 5 000 for a tower, 80 000 for a person; 2 MiB packed and 260 000 triangles in all: about 130 000 triangles. A figure of 9 000 to 13 000 is fine, the master 16 000, a desk 1 500 to 2 500, the great machine 6 000 to 8 000.

```
blender -b --factory-startup --python tools/hd_art/worlds/build.py -- <id>                       # an app's world
blender -b --factory-startup --python tools/hd_art/worlds/build.py -- my-hd.py path/to/pack/folder   # a pack's
```
Names after it build only these pieces (quick, to try); end with a whole build.

## hd.json

`format` (1) is the only required key. Every key, its form and its bounds: `LOOK_KEYS` in [`ui/hd/worlds.js`](../ui/hd/worlds.js); an unknown one is refused.

- `night`, `day`: the sky (`top`, `low`, `fog`), the sun or moon (`sun`, `power`, `dir`), what fills the shadows (`sky`, `ground`, `amb`), the mirrors (`env`), the exposure (`expo`), `cloud`, `stars`,
  and a `disc` in the sky: a sun, a moon, a planet, with `bands` a sunset's. What you leave out is the first world's (`SKY` in `ui/hd/look.js`).
- `hall`: the walls (`stone`, `pale`, `dark`, `iron`, `brass`, `wall`, `trim`, `seams` (one, or a list of up to four), `dado`, `pipes`, `tube`, `pilasters`), the floor (`floor`, `pattern`, `channel`), the windows (`window`: `stained`, `plain` or `sky`, `arch`, `rect` or `round`), the
  master's carpet (`motif`, `ring`, `fringe`), the lettering (`font`), the rails (`rail`), and what is outside (`city`, `mass`, `ground`: a plain to the horizon, with a grid of light).
- `light`: the colours of what the pieces throw (`fire`, `ember`, `green`: the screens, `flow`: the channels). `lights`: where, piece by piece. `brazier`: the colour of the gate's fires, when they do not burn as the model does.
- `carpet`, `wash`, `mark`, `room`: the floor's paint. `plate`, `rust`: walls and floor of metal plates. `glass`: the stained glass' tint.

## Looking at it

Serve the repository's root (`python -m http.server 8123`), then open `tools/hd_models.html?theme=<id>` for the models alone (`&names=scribe@fable,scribe@haiku`: a figure as a model; `&pose=walk` or `raise`: in a stride, a hand up) and
`tools/preview.html?view=hd&theme=<id>` for the hall. Look near and far, by day and by night, from every side, beside the 3D view of the same world. Then `node ui/hdview.test.mjs`.

## The 3D Anime view

Only the worlds the app ships have anime art of their own. Three things, each left out falls back:

| What | Where | Without it |
|---|---|---|
| Drawn models | `tools/hd_art/anime/<id>_{people,things,wall}.py`, built into `ui/hd/worlds/<id>/hd-anime.{bin,json}`; what the worlds share: `people`, `magos`, `seat`, `watch`, `desk`, `shelf`, `papers`, `wall` into `ui/hd/anime/models.{bin,json}` | the HD model, in the anime pen |
| A painted sky | `ui/hd/vista/<id>.js`: `sky`, GLSL that defines `vec3 skyAt(vec3 n)`; add it to `ui/hd/vista.js` | its base world's, or the clouds |
| The masonry | `ui/hd/drawnhall.js`: gothic for the Ordo worlds and Arcane Tower, panelled for the others | (every world has it) |

Build one set (about half a minute), then look at it:

```
blender -b --factory-startup --python-exit-code 1 --python tools/hd_art/anime/build.py -- <shared or id> [names]
tools/hd_models.html?anime=1&theme=<id>&names=scribe@opus,MAGOS
```

- Draw a garment as a few large folds: a simulated cloth breaks the two-tone shade into stains.
- Same places and same boxes as the HD piece. Where the arms turn is `SHOULDER` in `build.py`.
- A figure of 8 000 to 15 000 triangles near and 1 000 to 2 400 far is enough. 2 MiB packed for a world.
- `ui/hdanime.test.mjs` checks all of it, and that the 3D HD view gets none of it.
