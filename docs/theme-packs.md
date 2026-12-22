# Making a theme pack

A guide for anyone who uses Administratum and wants to make a theme of their own: new colours for a world the app
ships, or a world of your own. You need a text editor, and for your own art a pixel editor. No programming.

**Contents:** [What a pack is](#what-a-pack-is) · [Your first style in five minutes](#your-first-style-in-five-minutes) ·
[The theme.json keys](#the-themejson-keys) · [A world of your own](#a-world-of-your-own) ·
[Drawing art](#drawing-art) · [HD art](#hd-art) · [Checking a pack](#checking-a-pack) · [Publishing](#publishing) ·
[What a pack cannot do](#what-a-pack-cannot-do)

---

## What a pack is

A **pack** is a folder holding one or more themes, each in a folder of its own. A theme is one of two kinds:

- A **style** takes a theme that exists and recolours it: Rain City is Neon Grid with its pink turned to amber. It
  keeps that theme's world, art and wording, and can change any of them. No drawing needed.
- A **world theme** starts from the default hall and says everything it changes: colours, wording, art. A theme can
  join a world the app ships (as the Ordos join Warhammer 40k) or start a new one, which then appears in the Theme
  list beside Fallout and the others.

To vary an existing world, copy its folder from `ui/art/<id>/` in the
[Administratum repository](https://github.com/Arylmera/Administratum) into your pack and change what you like.

A pack looks like this (the template, [`docs/theme-pack-template/`](theme-pack-template/), is one to copy):

```
my-pack/
  pack.json          { "format": 1, "name": "My pack" }
  LICENSE            the terms others may use your work under
  vault-pink/        a style
    theme.json
  workshop/          a world theme with one sheet of its own art
    theme.json
    breakout.json
    breakout.png
```

For a real pack holding a full world, see [`ChristianLemer/adm-themes`](https://github.com/ChristianLemer/adm-themes):
its `breakingbad/` folder is Breaking Bad, a world the app used to ship, with every sheet of its own art. Install it by
that name.

A theme folder's name is its theme's id inside the pack. Every name in a pack, folders and files, takes letters,
digits, `-`, `_` and `.` only, not starting with `.`; a folder's name does not end with `.`, and no name is one
Windows keeps for a device (`CON`, `PRN`, `AUX`, `NUL`, `COM1` to `COM9`, `LPT1` to `LPT9`, with any extension). No
folder takes the name of a file at the top of a pack (`pack.json`, `pack-source.json`, `LICENSE`, `LICENSE.md`,
`LICENSE.txt`). A theme folder named otherwise is not read (one ending in `.`, named for a device or for a file at
the top is read from a local folder, but the installer drops it), and other files named otherwise are left out by the installer: the check names both. `pack.json`'s `name` is informational: the app shows the repository's `owner/repo`, not that name.

---

## Your first style in five minutes

1. Find the app's themes folder:

   | OS | Folder |
   |---|---|
   | Linux | `~/.local/share/com.arylmera.administratum/themes/` (or `$XDG_DATA_HOME/com.arylmera.administratum/themes/`) |
   | macOS | `~/Library/Application Support/com.arylmera.administratum/themes/` |
   | Windows | `%APPDATA%\com.arylmera.administratum\themes\` |

   The app creates `themes` the first time you install a pack from GitHub. If it is not there yet, create it
   yourself: the folder above it is already there (the Chronicon lives in it).

2. In `themes`, make a folder for your pack, `my-pack`, and in it a folder `vault-pink`.

3. In `vault-pink`, save this as `theme.json`:

   ```json
   {
     "format": 1,
     "name": "Pink Vault",
     "base": "vault",
     "bands": [
       { "hue": [110, 170], "to": 330, "sat": 1 },
       { "hue": [195, 250], "to": 290, "sat": 0.8 }
     ],
     "text": { "motto": "Prepare for the future, in pink" }
   }
   ```

   `base` says which theme to recolour (Vault 111). Each band takes the colours whose hue falls in a range and turns
   them to another hue: here the Pip-Boy green (hues 110 to 170) becomes pink (330), and the Vault-Tec blue (195 to
   250) becomes plum (290). Hues are degrees on the colour wheel: red 0, yellow 60, green 120, cyan 180, blue 240,
   magenta 300.

4. Quit Administratum (tray → *Quit*) and start it again. Packs are read when the app starts, never while it runs.

5. Settings → Appearance: in the World list pick *Fallout*, in the Look list *Pink Vault*. Under Settings → Themes → **Added themes**,
   `my-pack` is listed as a local folder with its theme count. If a theme did not load, its reason is on that line.

Change a number, restart, look again. That is the whole loop.

---

## The theme.json keys

Every key but `format`, `name` and one of `world` / `base` is optional: a theme says only what it changes.

| Key | Meaning |
|---|---|
| `format` | `1` |
| `name` | The theme's name in Settings |
| `world`, `worldName` | A world theme: the world's id, and its name when the world is new. An id the app ships (below) joins that world |
| `base` | A style: the theme it recolours, a folder of the same pack or a theme the app ships (below). It takes that theme's world, art and wording, and its whole look |
| `bands` | A style: the hue ranges to turn, each `{ "hue": [from, to], "to": degrees, "sat": factor, "light": shift }`. Hues are degrees, 0 to 360: `[from, to]` takes the hues from `from` up to, not including, `to`, and `to` is the hue they turn to. `sat` multiplies the saturation, 0 to 10 (default 1), `light` adds to the lightness, -1 to 1 (default 0). A range whose `from` is above its `to` wraps past red (`[345, 15]`). Greys, skin tones, the department sashes and the art are never turned |
| `art` | The art families this folder redraws (see [Drawing art](#drawing-art)) |
| `px` | The art's colours, one per palette slot: `{ "c": "#5aff7a" }`. `#rrggbb` |
| `sash` | The department colours, a list of `#rrggbb` |
| `rank` | Per model rank (`high`, `standard`, `novice`): `robe` and `adept` colours by slot |
| `ink` | Colours drawn by the app rather than the art (screens, coolant, lamps), by name; `vistaDay` and `vistaNight` colour the vista (see [The vista](#the-vista)) |
| `light` | The light pools and glows, by name |
| `ui` | The colours of the panels around the hall, by CSS name (`"--green": "#ffb347"`); `--display` picks one of the bundled fonts, `"'VT323', monospace"` or `"'Pirata One', serif"` |
| `text` | The wording: `subtitle`, `motto`, the names of rooms and characters, the notifications... |
| `vista3d` | The 3D view's city: `"towers"` (the default: towers extruded from the vista's layers), `"terrain"` (a world with no city but with land: `far`, `mid` and `near` raised as a voxel relief in three rings round the hall; the check holds the art to a relief rule, see *Landmarks*) or `"none"` (a world with no ground: sky and smog only, space below the horizon, its stars all round). A style keeps its base's unless it sets its own |
| `plinth` | What the hall stands on in 3D (see [The hall's base](#the-halls-base)): `"bastion"`, `"deck"`, `"crag"` or `"station"`. Without it, the base follows `vista3d` (towers a bastion, terrain a crag, none a station). A style keeps its base's unless it sets its own |
| `crown` | What dresses the base: one name or a list (see [The hall's base](#the-halls-base)). Without it a bastion has `pinnacles`, a station `thrusters`, a deck and a crag nothing. A style keeps its base's unless it sets its own |
| `seaGrid` | `true`: lines of a ground grid on the 3D sea, in your vista's slot `5` (see [The hall's base](#the-halls-base)). Default `false` |
| `notes` | Free text for you and other authors. The app never reads it |

A colour is `#rrggbb`, `rgb(r, g, b)`, `rgba(r, g, b, a)` or `r,g,b`; `px`, `sash` and `rank` take `#rrggbb` only. In a
style, every part you give is laid over the recoloured base.

Some `ui` keys are optional, because the page has a default for each (`ui/css/base.css`): a pack written before them, or one
that leaves them out, loads as it did and takes the default.

| `ui` key | What it colours | Default |
|---|---|---|
| `--focus` | The keyboard focus ring on the dark chrome: the header, the labels, the page. At least 3:1 on `--bar`, `--label` and `--bg` | `--green` |
| `--focus-paper` | The same ring on parchment (the card, the Chronicon, Settings). At least 3:1 on `--card`, `--paper`, `--paper-tab`, `--paper-hi`, `--paper-q` and `--paper-edge` | `--paper-accent` |
| `--em`, `--em-paper` | The emphasis colour (the card's name and question, an alert's underline) on the chrome and on parchment. VT323 has one weight, so emphasis is colour, spacing and underline, never bold or italic | `--light`, `--paper-accent` |
| `--chart-new`, `--chart-cache` | The Chronicon's bars and plots (new and cached tokens; the cached part is also hatched). At least 3:1 on `--paper` | red, green |
| `--chart-red`, `--chart-green` | The Chronicon's "tests fail" cross and "tests pass" tick. At least 3:1 on `--paper` | red, green |
| `--chart-ink`, `--chart-red-deep`, `--chart-light`, `--chart-gold`, `--chart-orange`, `--chart-brown`, `--chart-brass` | The rest of the Chronicon's event icons (ink, deep red, light, gold, orange, brown, brass) | the Tier II colours |

The repository's `ui/theme.test.mjs` checks every shipped theme against these minimums; `node tools/theme_pack.mjs check` checks a pack's format, not its contrast.

The names `px`, `ink`, `light` and `text` accept are the app's own: an unknown one is refused, by name. To see them
all with their values, open a world theme of the Administratum repository: `ui/art/vault/theme.json` has a full set
of wording, `ui/art/forge/theme.json` a short world. `ui/theme.js` holds the defaults (Ordo Administratum) they all start from.

Wording keys added for the panels (a pack that lacks them keeps the defaults, so an older pack still loads): `prefs.theme`
(the Settings label of the world list, "World") and `prefs.look` (of the style list, "Look"), `prefs.resetArmed` (the
*Reset to defaults* button after its first click), `log.empty` (a Chronicon day with no events), `mobile.empty` (the phone
page with no petition waiting; reword it where your world renames petitions) and `petition.armed` (a risky *Approve* after
its first click). Added with the CI verdict and Settings > Status, all optional: `ci.running`, `ci.pass`, `ci.fail`, `ci.timeout`, `ci.error` (the card's CI line; they keep their `{branch}`, `{sha}`, `{done}`, `{total}` and `{check}` placeholders, which are filled by name), `ci.open` (the title of the click that opens the checks), `event.ci-pass` and `event.ci-fail` (the Chronicon's labels), `log.error` (a Chronicon day that could not be read, with `{error}`), `prefs.cat.status` (the Settings tab) and the wording of that tab under `prefs.status`, `prefs.saveFailed`, `prefs.remote`, `prefs.update`, `prefs.test` and `prefs.ci`. A world rewords the CI events and the Status tab where it rewords their neighbours; the rest keeps the defaults. The new/cache bars of the Chronicon are told apart by a hatch as well as by `--chart-new` and
`--chart-cache`, so the two colours may be close in hue.
Added with the Settings tabs regrouped, all optional: `prefs.cat.look`, `prefs.cat.alerts`, `prefs.cat.work` and
`prefs.cat.themes` (the Appearance, Alerts, Work and Themes tabs). `prefs.cat.petitions`, `prefs.cat.scribes` and
`prefs.cat.rooms` now title the cards inside the Alerts and Hall tabs.
Added with the Mailbox, all optional: `mailbox.header` (the header counter, with `{mine}`, `{theirs}` and `{other}`,
the other side's name, filled by name), `mailbox.reading` (the counter while the first read of the repo runs),
`mailbox.them` (that name when no conversation gives one), `mailbox.title`,
`mailbox.board`, `mailbox.archive`, `mailbox.yours`, `mailbox.theirs`, `mailbox.settled`, `mailbox.empty`,
`mailbox.back`, `mailbox.openGithub`, `mailbox.filter` and `mailbox.close` (the panel), and the Settings card's status
line under `mailbox.status` (`notSet`, `reading`, `ready`, `notFound`, `notLoggedIn`, `noAccess` with `{repo}`, `rateLimit`,
`failed`). None of them is locked. The mailbox's toast is not theme text yet: it is written by the backend in English.
The art is the `mailbox` family (below): `MAILBOX` and the shelf's four fill levels `SHELF_ARCHIVE.0` to `.3`; in the 2.5D
view the `mailbox39` family, the same five frames drawn in 3D, with the anchors `mailbox` and `shelf` (each one's foot,
the front's bottom centre) and `seal` (the red seal's top-left on the pillar box's face). Without its own, a world uses
the base `mailbox39` in its palette (as with every 2.5D family), so a redrawn flat `mailbox` alone does not change the
2.5D view.

**A style** (the template's `vault-pink/theme.json`):

```json
{
  "format": 1,
  "name": "Pink Vault",
  "base": "vault",
  "bands": [
    { "hue": [110, 170], "to": 330, "sat": 1 },
    { "hue": [195, 250], "to": 290, "sat": 0.8 },
    { "hue": [35, 65], "to": 20, "sat": 0.9, "light": 0.02 }
  ],
  "text": { "subtitle": "Pink Vault · Overseer's Office", "motto": "Prepare for the future, in pink" }
}
```

**A world theme** (the template's `workshop/theme.json`, shortened). Its `art` lists `breakout`, so `breakout.png` and
`breakout.json` must sit beside it, as in the template; without them, leave `art` out:

```json
{
  "format": 1,
  "name": "Workshop",
  "world": "workshop",
  "worldName": "Workshop",
  "art": ["breakout"],
  "px": { "1": "#3a2c20", "2": "#241a12", "c": "#e0a040" },
  "text": { "subtitle": "Workshop · Benches and sawdust", "motto": "Measure twice, cut once", "breakout": "Tool Shed" }
}
```

**The themes the app ships**, by the id `base` and `world` name them:

| Id | Theme | World (`world` id) | Can be a `base` |
|---|---|---|---|
| `tier2` | Ordo Administratum | Warhammer 40k (`w40k`) | yes |
| `forge` | Ordo Machinum | Warhammer 40k (`w40k`) | yes |
| `xenos` | Ordo Xenos | Warhammer 40k (`w40k`) | yes |
| `night` | Ordo Malleus | Warhammer 40k (`w40k`) | yes |
| `contrast` | Ordo Hereticus | Warhammer 40k (`w40k`) | yes |
| `cyber` | Neon Grid | Cyberpunk (`cyber`) | yes |
| `corpo` | Corpo Tower | Cyberpunk (`cyber`) | no, a style itself |
| `rain` | Rain City | Cyberpunk (`cyber`) | no, a style itself |
| `matrix` | Green Code | Cyberpunk (`cyber`) | no, a style itself |
| `synth` | Sunset Drive | Cyberpunk (`cyber`) | no, a style itself |
| `orbital` | Orbital Station | Space (`space`) | yes |
| `tower` | Arcane Tower | Fantasy (`arcane`) | yes |
| `vault` | Vault 111 | Fallout (`vault`) | yes |
| `darwin` | Darwin | Darwin (`darwin`) | yes |

A style's base may also be a world theme of the same pack, by its folder name. Your pack's world and theme ids are
your pack's own: two packs that both say `steampunk` make two worlds, and neither can touch the other. In the app, a
theme's full id is `<pack>:<folder>`, the pack being `owner/repo` for one installed from GitHub, lower-cased whatever
case it was typed in (`Alice/Themes` and `alice/themes` are one pack, `alice/themes:pink`), or `local/<folder>` for a
folder you put there yourself. Settings remembers the theme picked by that id.

---

## A world of your own

A world theme with a new `world` id and its `worldName` adds a world to the Theme list. It starts from the default
hall, Ordo Administratum: its characters and furniture, its wording. Everything you do not redraw or rename stays
Warhammer. The template's `workshop` changes the colours, a few words and one sheet of art, the break-out room's;
copy it to start.

To build on a world the app ships instead, copy its folder from `ui/art/<id>/` (all its art, its `theme.json`) into
your pack under a new folder name and edit from there. Keep its `world` to add your theme to that world as one more
style, or give it a new `world` and `worldName` to make it a world of its own.

---

## HD art

In View > 3D HD the hall is drawn in fine models. A **style** of a world that has HD art needs nothing: it wears that
world's models in its own hues. A **world of your own** is drawn in 3D until it brings its models: its people, its
furniture, its walls and sky, in three more files beside `theme.json`:

```
  workshop/
    theme.json
    hd.json            the look: walls, floor, windows, sky, lights
    hd-models.json     the models, built by a Blender script
    hd-models.bin
```

The recipe, the names and the limits: [A world in the HD view](hd-worlds.md). The template holds a skill for Claude Code
(`.claude/skills/hd-world/`) that follows it with you. A broken file never breaks the theme: the app says what is wrong on the
pack's line and draws the world in 3D. A version of the app older than HD packs ignores the three files.

---

## Drawing art

The art is PNG sheets drawn in a fixed palette, the **key palette** `ui/art/key.gpl` (load it in Aseprite, Piskel or
GIMP). Each of its colours is a slot, named by one character: `c` phosphor, `w` wood, `m` iron... The art never
holds real colours: the theme's `px` says what colour each slot is, so the same drawing serves every theme.

- Draw with the key palette's exact colours only. Every pixel is one of them, or fully transparent. Anything else
  (a blended edge, a half-transparent pixel) is refused, with the file and the pixel's position.
- A sheet is a family's `<family>.png` with its `<family>.json` (Aseprite's "JSON hash" export: the rectangle of each
  frame in the PNG). Put both in the theme's folder and add the family to `art`.
- A sheet holds only the frames you redraw, each named and sized as the default art's (the table below). Every frame
  you leave out stays the default one.
- A frame name this version of the app does not know is ignored, with a warning: the theme still loads, without that
  frame. So a pack drawn for a newer Administratum, whose sheets carry frames added since, still works in an older
  one (the older one just does not show them). The same goes for a misspelt name, so read the warnings: the check
  below lists them. Everything else stays a refusal: a known frame at another size, a fill rule or anchor naming a
  frame or key the default lacks, a pixel off the palette, the limits.
- The `.json` may also carry `meta.anchors` (where a character holds its scroll, where a light sits) and, for the
  room's tiles, `meta.tiles` (how a tile fills: `repeat`, `nine`...), each with the default's shape. The simplest
  start is the default's own file: `ui/art/<family>.json`, or the same family in a world's folder.
- The 2.5D view's furniture is cut from the flat frames by `faces.json` / `faces.png`. A world copied from
  `ui/art/<id>/` brings its own; a new world uses the default ones.
- An Antigravity session's scribe is your scribe with its robe (`r R d`) recoloured, worked out from your colours, and
  a small twin-star, the `glyph agy` frame, laid on the robe. The star goes where your `scribe` / `scribe39` sheet
  puts the anchors `glyph up` and `glyph down` (`glyph N` and `glyph S` in 2.5D): its top-left, in art pixels, on a
  patch of robe. It shows only on robe pixels, so an arm or a sash in front of it hides that part. A sheet that
  redraws the scribe without these anchors gets the recolour alone, never the default body's places. You may also
  redraw `glyph agy`, in the palette slots `u` (its arms) and `+` (its core): the app colours those, not your theme.

To see every sprite as the app draws it, serve a clone of the Administratum repository (`python -m http.server 8123`
at its root) and open `http://localhost:8123/ui/sprites.html`, or browse the gallery in [`docs/sprites/`](sprites/README.md).
`node tools/sprite_sheet.mjs --list` names every sprite and its family. Served from source, the viewer shows the
shipped themes only. In the app, Settings → Appearance → *Sprite gallery* shows your installed themes too, as extra
columns after the shipped ones: the quickest way to check every sprite of your pack.

**The families and their frames**, from the default art. Regenerate this table with
`node tools/theme_pack.mjs families`. A frame you redraw keeps the size given here (width x height, in art pixels);
the families marked 2.5D are the characters of the 2.5D view. The frames listed as optional are the scribe's
gestures (below): the default art draws them for its own scribe, never for yours.

| Family | Frames (name width x height, in art pixels) |
|---|---|
| `scribe` | `down 0` 32x34, `down 1` 32x34, `down 2` 32x34, `up 0` 32x34, `up 1` 32x34, `up 2` 32x34, `right 0` 32x34, `right 1` 32x34, `right 2` 32x34, `arm` 8x16, `glyph agy` 7x6; optional: `up think` 32x34, `up wonder` 32x34, `up stretch` 32x34; ranks: `<rank> <frame>` at its frame size (see Ranks) |
| `adept` | `down 0` 24x28, `down 1` 24x28, `down 2` 24x28, `up 0` 24x28, `up 1` 24x28, `up 2` 24x28, `right 0` 24x28, `right 1` 24x28, `right 2` 24x28, `glyph explore` 10x5, `glyph plan` 10x5, `glyph general` 10x5, `glyph custom` 10x5; ranks: `<rank> <frame>` at its frame size (see Ranks) |
| `magos` | `body` 48x48, `arm` 10x48, `claw` 6x3 |
| `watch` | `down 0` 32x36, `down 1` 32x36, `down 2` 32x36, `up 0` 32x36, `up 1` 32x36, `up 2` 32x36, `right 0` 32x36, `right 1` 32x36, `right 2` 32x36, `ring` 32x36 |
| `workstations` | `DESK` 64x42, `LECTERN` 44x42, `CONSOLE` 28x20, `SHELL_COG_0` 12x12, `SHELL_COG_1` 12x12, `SHELL_COG_2` 12x12, `SHELL_COG_3` 12x12, `SHELL_COG_4` 12x12, `SHELL_COG_5` 12x12, `SHELL_COG_6` 12x12, `SHELL_COG_7` 12x12, `SHELL_COG_8` 12x12, `SHELL_COG_9` 12x12, `SHELL_COG_10` 12x12, `SHELL_COG_11` 12x12, `SHELL_COG_12` 12x12, `SHELL_COG_13` 12x12, `SHELL_COG_14` 12x12, `SHELL_COG_15` 12x12 |
| `cogitator` | `COGITATOR` 164x100 |
| `sanctum` | `THRONE` 40x40, `LORD_DESK` 88x26, `COG_MECH` 40x36, `SEAL` 12x20 |
| `gate` | `GATE` 64x60, `GATE_L` 16x44, `GATE_R` 16x44, `GATE_VOID` 32x44 |
| `refectorium` | `RECAFF` 32x36, `TABLE` 92x16, `BENCH` 92x8, `DOZE_Z` 7x7 |
| `walls` | `WINDOW` 32x34, `BANNER` 24x30, `SHELF` 64x42, `GAUGE` 12x12, `CENSER` 10x20, `WINDOW_TALL` 36x84, `HANGING` 26x100, `HANGING_B` 26x100, `SHELF_B` 64x42 |
| `clutter` | `PAPER_STACK` 16x24, `SCROLL_PILE` 36x14, `BOOKS` 20x18, `LOOSE_A` 10x8, `LOOSE_B` 8x10, `CRATE` 28x24 |
| `skull` | `SKULL` 20x20 |
| `petitions` | `SCROLL` 12x14, `QSCROLL` 12x14, `SCROLL_HELD` 28x14 |
| `fire` | `BRAZIER` 20x26, `CANDLES` 24x18, `BRAZIER_FIRE_1` 10x9, `BRAZIER_FIRE_2` 10x9, `CANDLES_FIRE_1` 24x8, `CANDLES_FIRE_2` 24x8 |
| `commits` | `COMMIT_SEAL` 8x15, `COMMIT_TAG` 8x15, `COMMIT_STAMP` 8x12 |
| `breakout` | `BREAKOUT_FLOOR` 16x16, `BREAKOUT_RAIL` 16x10, `BREAKOUT_SIDE` 4x16, `BREAKOUT_POST` 6x14, `BREAKOUT_GATE` 4x16, `BREAKOUT_GATE_OPEN` 16x10, `BREAKOUT_GATE_FRONT` 16x20, `BREAKOUT_GATE_FRONT_OPEN` 16x20 |
| `suzerain` | `DAIS` 80x54, `DAIS_C` 60x54, `LINK_H` 8x6, `LINK_V` 6x8, `LINK_END` 10x8 |
| `honours` | `HONOURS` 72x96 |
| `lift` | `SHAFT` 56x16, `SHAFT_TOP` 56x12, `SHAFT_PIT` 56x8, `CABLE` 2x4, `CAR_BACK` 52x40, `CAR_FRONT.shut` 52x40, `CAR_FRONT.half` 52x40, `CAR_FRONT.open` 52x40, `SLAB` 16x12, `SLAB_L` 8x12, `SLAB_R` 8x12, `LAMP.off` 6x6, `LAMP.on` 6x6 |
| `enclave` | `ENCLAVE_FLOOR` 16x16, `ENCLAVE_RAIL` 16x10, `ENCLAVE_SIDE` 4x16, `ENCLAVE_POST` 6x14, `ENCLAVE_GATE` 4x16, `ENCLAVE_GATE_OPEN` 16x10, `ENCLAVE_GATE_FRONT` 16x20, `ENCLAVE_GATE_FRONT_OPEN` 16x20 |
| `cilamp` | `CILAMP.off` 10x20, `CILAMP.amber` 10x20, `CILAMP.amber_dim` 10x20, `CILAMP.green` 10x20, `CILAMP.red` 10x20 |
| `cimain` | `CIMAIN.off` 14x28, `CIMAIN.amber` 14x28, `CIMAIN.amber_dim` 14x28, `CIMAIN.green` 14x28, `CIMAIN.red` 14x28 |
| `roomcog` | `ROOMCOG` 32x24, `ROOMCOG.off` 32x24 |
| `mailbox` | `MAILBOX` 20x32, `SHELF_ARCHIVE.0` 32x64, `SHELF_ARCHIVE.1` 32x64, `SHELF_ARCHIVE.2` 32x64, `SHELF_ARCHIVE.3` 32x64 |
| `room-floor` | `floor` 8x8, `channel h` 8x4, `channel v` 4x8, `sanctum passage` 4x4, `sill` 24x4, `floor vent` 8x8, `floor bolts` 8x8, `sanctum floor` 40x40 |
| `room-walls` | `wall top` 24x20, `wall` 24x20, `wall east top` 24x20, `wall east` 24x20, `wall sanctum top` 24x20, `wall sanctum` 24x20, `wall foot` 4x4, `wall dark` 4x4, `wall base` 4x6, `sanctum base` 4x6, `pillar` 20x8, `pilaster` 8x39, `beacon off` 14x20, `beacon on` 14x20, `beacon cage` 14x20 |
| `room-pipes` | `pipe h` 8x6, `pipe v` 6x8, `fitting h` 6x10, `fitting v` 10x6, `fitting wide` 20x4 |
| `room-doors` | `door sanctum closed` 20x80, `door sanctum half` 20x80, `door sanctum open` 20x80, `door refectory closed` 20x48, `door refectory half` 20x48, `door refectory open` 20x48 |
| `scribe39` (2.5D) | `E 0` 32x34, `E 1` 32x34, `E 2` 32x34, `W 0` 32x34, `W 1` 32x34, `W 2` 32x34, `S 0` 32x34, `S 1` 32x34, `S 2` 32x34, `N 0` 32x34, `N 1` 32x34, `N 2` 32x34, `arm` 10x16, `armL` 8x16, `scroll` 10x14; optional: `N think` 32x34, `N wonder` 32x34, `N stretch` 32x34; ranks: `<rank> <frame>` at its frame size (see Ranks) |
| `adept39` (2.5D) | `E 0` 24x28, `E 1` 24x28, `E 2` 24x28, `W 0` 24x28, `W 1` 24x28, `W 2` 24x28, `S 0` 24x28, `S 1` 24x28, `S 2` 24x28, `N 0` 24x28, `N 1` 24x28, `N 2` 24x28, `glyph explore` 10x5, `glyph plan` 10x5, `glyph general` 10x5, `glyph custom` 10x5; ranks: `<rank> <frame>` at its frame size (see Ranks) |
| `magos39` (2.5D) | `body` 48x48, `arm` 10x48, `claw` 6x3 |
| `skull39` (2.5D) | `skull` 20x20 |
| `watch39` (2.5D) | `E 0` 32x36, `E 1` 32x36, `E 2` 32x36, `W 0` 32x36, `W 1` 32x36, `W 2` 32x36, `S 0` 32x36, `S 1` 32x36, `S 2` 32x36, `N 0` 32x36, `N 1` 32x36, `N 2` 32x36, `ring` 32x36 |
| `mailbox39` (2.5D) | `MAILBOX` 38x44, `SHELF_ARCHIVE.0` 40x78, `SHELF_ARCHIVE.1` 40x78, `SHELF_ARCHIVE.2` 40x78, `SHELF_ARCHIVE.3` 40x78 |
| `vista` | `far`, `mid`, `near`, `low`: layers of any size, see [The vista](#the-vista); optional `sky <name>` bodies, see [The sky](#the-sky) |
| `vista39` (3D) | landmarks, `<name> S`, `<name> E` (and `N`, `W`, `T`), views of any size, see [Landmarks](#landmarks) |

### The vista

The vista is the world outside the hall: a city, a landscape, whatever your world looks out on. The app shows it
through the windows' glass (a dark silhouette of the buildings behind each window), in the corners of the 2.5D view,
and in the page margins around the hall, and in the 3D view around the hall. It is optional: a theme without one shows
the default vista or the riveted plates (see *Which vista shows* below). The player can always turn it off (Settings > Appearance > *Backdrop*: *Plates*).

**The sheet.** `vista.png` + `vista.json` in your theme's folder, with `vista` in its `art`. It holds up to four
layers, back to front:

| Layer | What it is for |
|---|---|
| `far` | The farthest skyline, faded the most toward the haze |
| `mid` | The main skyline; put your landmarks here |
| `near` | Close structures, faded the least |
| `low` | The top of the ground or the smog below the skyline. In 2.5D it also fills the corners under the hall as a smog sea, repeated downward and fading into the depths; its less common pixels (ripples, crests) show there in the `haze` colour, so give it some variation |

- **Free sizes.** Unlike the other families, a layer has no fixed size: any width and height up to 2048 x 512 art
  pixels. Each layer repeats along x. Give the layers different widths, each wider than the space between two
  windows (160 art pixels), so neighbouring windows never show the same crop and the repeats do not line up. The
  default uses 416, 544, 672 and 544.
- **The sheet is whole.** Your vista replaces the default one entirely: a layer you leave out is not drawn (no
  default layer is lent to you).
- **Sizes are yours.** A layer is any size, up to 2048 x 512 art pixels, drawn in any tool. The `tools/vista_art.mjs`
  kit in the repository is for the shipped worlds only: it reads only the repository's own worlds
  (`tools/vista_art/<id>.mjs`, `ui/art/<id>/theme.json`), it holds each layer to a fixed size (the default's), and it
  writes into the repository's `ui/art`, never into your pack. Do not use it for a pack. Instead, draw `vista.png` and
  `vista.json` in your theme's folder, by hand or with a script of your own that writes there, then run
  `node tools/theme_pack.mjs check` on the pack (see [Checking a pack](#checking-a-pack)): it holds the sheet to the
  same rules as the app.
- **The horizon.** Each layer needs a `horizon` anchor in `meta.anchors`: the row of the frame that the view puts on
  its horizon (the windows' bottom row, the line across the 2.5D corners). Spires may rise above it. Example:
  `"anchors": { "far": { "horizon": 100 }, "mid": { "horizon": 110 } }`. A layer has no other anchor.
- **The characters.** Draw with these key palette slots only: `1`, `2`, `3`, `4` (four shades of your buildings,
  coloured by `ink.vistaDay` / `ink.vistaNight`, not by `px`), `w` a window (a few are lit, chosen by their place in
  the world, the others take slot `1`), `f`, `s` and transparency. Any other colour is refused. An extra slot (`5`, `6`,
  `7`: see *Extra slots* under *Landmarks*) is allowed when both `vistaDay` and `vistaNight` define it: the check
  refuses a character that is missing from either one, so it never falls back to slot `1`.
  - `f` **always lit**: a fire, a furnace's pour, a glow, a sign. Painted in the ink's own `lit` colour, by day and by
    night, never dimmed by the haze; in 3D a lit face of the tower it is on, in half the fog. Restraint: at most 1.5 %
    of a layer's ink (its pixels that are not transparent) is `f`; more is refused. The vista stays dark.
  - `s` **smoke and steam**: plumes, a pyre's smoke column. Painted in the `haze` mixed a third of the way toward slot
    `2` (slot `1` if you have no `2`), by day and by night: never lighter than the haze. In 3D it is clear: a plume is
    never extruded into a tower, so it may float, lean and touch a tower in the drawing. The window glass does not
    darken behind it (it is no building).
- **The seam rule.** A layer repeats, so its two ends must meet: at and below the horizon, the rows that are solid in
  the first column must be the rows solid in the last column. A building cut by the frame's edge is refused
  (`seam: ... the tiled layer shows a cut`). Above the horizon, spires may stop at the edge.
- **Which vista shows.** Your theme's own vista always shows, whatever windows the theme has (its own or the
  default's). Without a vista of its own, a theme whose windows are the default's (a style of Warhammer 40k, or a
  world of its own without a `WINDOW`) shows the default vista, in its own `vistaDay` / `vistaNight` colours, and a
  theme whose windows are its own shows the plates. A theme of a shipped world uses that world's vista when it has
  one. The window glass always shows the silhouette of the vista that shows.
- **A window that paints its own scene.** If your `WINDOW` paints a picture (a blue sky, hills, a sun), it fights
  the dark vista behind it. Set `ink.windowVistaDay` / `ink.windowVistaNight` (the same slots as your window's day and
  night inks, any of them): they are laid over your window's own colours while the vista shows, so the glass can turn
  to dusk and let the vista through. Under *Plates* the window keeps its own colours. If the scene is painted in
  chars other than the glass's `u` and `v` (a city drawn in the pane), list them in `ink.windowVistaGlass`
  (`"Wncoa"`): under the vista they become glass, coloured and covered by the vista's buildings as `u` is. Those chars
  need no entry in `windowVistaDay` / `windowVistaNight`: the app sets their colour to the window's `u` after it merges
  those inks, so an entry for them is overwritten. To colour the glass under the vista, set `u` there.

**What a style inherits.** A style (a theme with a `base`) takes from its base: the `vista3d`, `plinth`, `crown` and
`seaGrid` fields (its own value wins), and the base's vista sheet and landmarks (`vista`, `vista39`), as it takes
the rest of the base's art. It does not merge what it overrides. A style that lists `vista` in its `art` replaces the whole sheet
(no layer, sky body or anchor is kept), and one that sets `ink.vistaDay` or `ink.vistaNight` replaces that whole object
(the shallow merge: a missing slot is not lent). A `bands` recolour turns the hues of everything it reaches in the
theme, the vista inks, the sky and `windowVistaDay` / `windowVistaNight` included, so the vista follows the style's
colours; greys do not move.

**The colours.** `ink.vistaDay` and `ink.vistaNight` in `theme.json`, each a whole object (a partial one is refused:
the app does not merge it with the default's):

| Key | What |
|---|---|
| `1`, `2`, `3`, `4` | The colours of the layer slots (`1` is required; give every slot your layers use) |
| `sky` | Two colours, `[top, horizon]`: the sky's gradient above the layers |
| `haze` | The colour the layers fade toward with distance |
| `deep` | The depths below the lowest layer |
| `lit` | A lit window |

Every value is `#rrggbb`. Day and night are two palettes for the same drawing, never two drawings. Two art direction
rules the pack check does not enforce, but the shipped themes keep (the app's own tests hold them): the day sky is a
low-saturation overcast, and the night `lit` stays dimmer than the theme's flame (`ink.flame`, by default `px.f`) and
is never red (red light belongs to the hall's beacon and petitions). What the check does enforce on colour is the sky
bodies, below. The template's `workshop/theme.json` has a complete pair.

### The sky

Your vista may hang **bodies** in its sky (a moon, a planet, a sun: up to 3) and scatter **stars**. Both are optional
and live in the `vista` sheet; the default vista has neither (the hive's sky is smog).

- **A body.** A frame `sky <name>` (a name of `a`-`z`, `0`-`9` and `-`) in `vista.png`, at most 128 x 128 art pixels,
  drawn in slots and transparency only (no `w`, `f` or `s`). Its colours are the vista inks' slots mixed halfway
  toward the `haze`, day and night, so a body sits in the sky's mist. The building slots `1` to `4` are dark, so a
  body in them is faint; for a moon that reads, give your vista inks an extra slot (`5`, `6`: any one character, in
  both `vistaDay` and `vistaNight`) in a lighter colour and draw the body in it. Each mixed colour must be no
  brighter than the ink's `lit` and never red; a brighter or red body is refused. The test is on the mixed colour:
  luminance 0.2126 R + 0.7152 G + 0.0722 B on the plain sRGB values (0 to 255, not linearised), day and night each;
  red is a red channel above 1.6 times each of the others and above 60. The vista stays dark. Only bodies are
  checked: the layers' own slots are not.
- **Its anchor.** `meta.anchors["sky <name>"]`: `{ "x": 0.3, "up": 80, "az": 120, "el": 25 }`.
  - `x` and `up` place it in the flat and 2.5D views, `up` art pixels above the horizon (a whole number, 0 to 512).
    In the flat view its centre stands at `x` of the hall's width (-1 to 2; 0 the left edge, 1 the right). In 2.5D
    `x` runs across the hall's width (clamped to 0 to 1), and the body is kept inside the view, under the header and
    clear of the hall's roof: one too low for its place slides along the roof until it shows. The window glass in
    front of a body takes its tint where no building covers it.
  - `hours`, optional: `"day"` or `"night"`, the only hour the body shows (absent: both). A sun is `"day"`: at night it
    is not drawn in any view, and the glass in front of it keeps its plain colour.
  - `az` and `el` place it in the 3D view, fixed in the sky: `az` the compass bearing in degrees (0 north, the hall's
    back wall; 90 east; 0 to 360), `el` degrees above the horizon (0 to 90). Under about 8 degrees a body sinks into
    the haze: keep `el` above 10 for a body that shows whole.
  - **One size in every view.** A body's pixel is the same angle in 3D in every world (`SKY_DEG`, 0.05 degrees): a
    body 40 pixels wide covers as much of the hall's width at the 3D first view as it does in the flat view.
- **Stars.** `meta.anchors.stars`: `{ "density": 0.002 }`, the share of the sky's 2x2 pixel cells that hold a star
  (above 0, at most 0.004: sparse). A star is one pixel of the ink's `lit` mixed halfway toward the `haze`, by day
  and by night, fixed in the sky (it pans with the world in 2D; in 3D it keeps its direction). Bodies are drawn over
  the stars; the buildings over both.

### Landmarks

The 3D view extrudes your vista's layers into a field of towers. **Landmarks** are what stands out among them: 2 to 6
buildings of your world (a cathedral, a reactor, a lighthouse), true 3D models carved from small views you draw. They
are 3D only (the flat and 2.5D views already show your landmarks in the `mid` layer). Optional: a theme without them
has none.

**The sheet.** `vista39.png` + `vista39.json` in your theme's folder, with `vista39` in its `art`. Per landmark, frames
named `<name> <view>` (a name of `a`-`z`, `0`-`9` and `-`):

| View | Seen from | Required |
|---|---|---|
| `S` | the front (the side that faces the hall) | yes |
| `E` | the right side (its left column is the front) | yes |
| `N` | the back | no: `S` seen from behind |
| `W` | the left side | no: `E` seen from behind |
| `T` | above: the plan, the front at the bottom | no: no limit |

- **The shape.** A cell of the model is solid where every view you drew has ink on its line of sight: the views are
  cut out of a block, square-cornered (a visual hull). So a part stands only where all views agree: two towers in `S`
  and one tower in `E` give two towers; a `T` plan cuts what the side views cannot (a cross plan, an octagon). Where
  runs in `S` and in `E` cross at the same height, a block appears there: place parts so they do not cross.
- **The sizes.** `S`, `N`, `E` and `W` share one height. `N` is as wide as `S`, `W` as wide as `E`, and `T` is as wide
  as `S` and as tall as `E` is wide. At most 96 art pixels wide and 160 tall; at most 4 landmarks.
- **The scale.** One pixel of a view is one row of a tower (about a thirty-second of the hall's half diagonal): a view
  140 pixels tall stands about four times the hall's half diagonal above the smog sea. Most of its lower third is lost
  in the fog.
- **The characters.** The vista's: `1`, `2`, `3`, `4`, `w`, and `f` (a beacon, a lit sign; at most 1.5 % of a view's ink).
  No `s`: a landmark is solid. `2` and `3` are shaded by the face they are on, as the
  towers are (roofs in `4`, the sides in `3` and `2`); `1` is a dark trim, `4` a light ledge or ornament. Draw windows as
  whole 2x2 cells on the even grid, counted from the bottom-left of the view: a few are lit at night.
- **Where they stand.** The app places them round the hall, in name order, past the deep under the hall and clear of
  the nearest towers, each turned so its `S` view faces the hall. You do not place them.
- **Which landmarks show.** Your theme's own `vista39` always. Without one, a theme that shows the default vista shows
  the default landmarks, and a theme with its own vista shows none (never another world's cathedral).
- **With `"vista3d": "none"`** (a world with no ground) the landmarks stand in the void, closer to the hall (about 3.4
  to 4.4 Rh, a wide one pushed out so it never stands between the eye and the hall). Up to 6 a world: from 4 on they
  spread over the arc behind the hall, never in front of it.
- **With `"vista3d": "terrain"`** the layers become a relief: each column of a layer's art a column of rock as tall as
  its silhouette above `horizon`, on a ridge line that wanders round the hall (near, mid and far, each its own ring, the
  further the coarser), a copy of the layer half a turn on standing lower behind it. The rock takes the art's slots row
  by row from its top (the roofs lighter, the faces shaded by direction), `w` and `f` lit as the towers' windows, `s`
  and holes under a column's top filled by the slot below. The landmarks stand on plateaus cut into the relief. The
  tower contract (one span a row, gaps between towers) does not apply: draw the ridges joined, and the check holds
  you to it, in the app and in the check, for `far`, `mid` and `near`, the theme's own vista only (smoke `s` counts as clear). Every inked pixel
  above the horizon must be joined by its four sides, through inked pixels, to the row just above the horizon: a
  pixel on its own stands as a whole column, a spike. The two end columns of a layer must be within 3 rows of each
  other in height (the ring meets itself). The app refuses a relief that breaks this, as it refuses any bad vista (the theme is left out, with the reason). A
  column is as tall as the first inked pixel above the horizon, so a thin thing (a pole, a mast, an antenna, a
  rope, a banner) becomes a full-height spike: put it in a landmark, not in the layer. The first landmark (the
  one behind the hall from the first view, the first by name) stands closer, about 3 Rh, so it shows in the default
  frame.
- **Extra slots.** A vista ink may have slots `5`, `6` and `7` (both `vistaDay` and `vistaNight`; the check refuses a
  character that is in one only). Every view draws a slot in its own colour: the flat and 2.5D views, the towers, the terrain relief and the
  landmarks. In 3D a tower's face in slot `5`, `6` or `7` is flat (not shaded by its direction like slots `2` to `4`).

### The hall's base

In 3D the hall stands on a base made of your world, chosen by `plinth` in `theme.json`, and dressed by `crown`. The
base is code, not art: it takes your vista's colours and your vista's own towers and relief.

| `plinth` | The base |
|---|---|
| `bastion` | A gothic bastion: a corbelled cornice right under the floor, a band of tall lancets at the scale of the hall's windows, your vista's four tallest towers as its mass, flying buttresses on a foot that sinks into the smog |
| `deck` | A megastructure deck: a dark deck and machine layer with ribs, your vista's towers as its corner piers and core, vertical trim strips in your vista's `lit` colour |
| `crag` | A stepped crag: a voxel rock at the scale of the relief, narrowing toward the foot, in your relief's slots |
| `station` | A station module: a hull, ribs, a keel and its spine, two truss arms with solar panels, a docking arm toward the nearest landmark, a red and a green nav light |

`crown` names, any of them on any base: `pinnacles` (on the bastion's buttresses), `chimneys` (lit mouths),
`turrets`, `braziers`, `ribs` (rib horns at the corners, and the bastion's band ribbed instead of its lancets),
`blades` (thin lit blades), `antenna`, `aviation` (red aviation lights), `logo` (a sign box in a lit frame), `glyphs`,
`lanterns`, `collar` (a crenellated ring), `bunker` (a poured concrete collar), `mast`, `roots`, `pylons` (striped
lights), `thrusters`; and two that dress the base's faces: `pipes` and `struts`. A crown stands outside the floor and
never rises above it (the hall is drawn over the world: anything higher in front of it would be painted over).

The hall glows on its base and on the smog sheet under it, a little by day and more by night, in your vista's `lit`
colour. `"seaGrid": true` draws a ground grid on the sea, lines every quarter of the hall's half diagonal, in slot `5`
(slot `1` without it), from the base's edge outward in the fog.


### Gestures

A scribe sitting at its desk can move a little, if your world draws it. Three optional frames, a closed list, each
with one meaning in every world. Draw any of them, or none: a gesture your world does not draw is simply not played,
and the scribe keeps its seated frame.

| Gesture | Flat (`scribe`) | 2.5D (`scribe39`) | When the app plays it |
|---|---|---|---|
| think | `up think` | `N think` | The session is working (`busy`) and the scribe is at its desk: every 8 to 15 s, for 2.5 s |
| wonder | `up wonder` | `N wonder` | Puzzled, at its desk: once after a tool error (just after the sparks on its screen), for 2 s; and while its turn's question waits at the desk (when questions do not queue in the Sanctum), every 10 to 15 s, for 2 s |
| stretch | `up stretch` | `N stretch` | Once, when its turn ends (busy, then idle) and it dozes off at its desk, for 2 s, before the Zs. Never just for sitting down |

- Each is the scribe seen from behind at its desk, the size of the frame it replaces (`up 0` flat, `N 0` 2.5D) with the
  feet at the same place: draw it over a copy of that frame.
- The 2.5D gestures may be copies of the flat ones when your 2.5D scribe reuses the flat drawing (your `N 0` is your
  `up 0`). Otherwise draw each over your own `N 0`.
- Each scribe keeps its own beat, so a department never thinks in unison.
- A gesture frame is the whole scribe: the arms the default robe lays over a seated scribe and the dozing Zs are not
  drawn over it. So draw the arms into the gesture frame yourself (the app's `arm` flat, `arm` and `armL` 2.5D are
  not added). The ranks recolour it like every scribe frame.
- They go in the sheet that holds your own scribe: the flat sheet with your `up 0`, the 2.5D sheet (which always holds
  every 2.5D frame, `N 0` among them, or none), with `scribe` (or `scribe39`) in `art`. A gesture is played only with
  the body it was drawn for: one in a sheet without your own `up 0` (or `N 0`) is never seen, and
  `node tools/theme_pack.mjs check` warns about it.
- An app older than 0.10.0 does not know the gesture frames and refuses a theme whose sheet carries them. From 0.10.0
  on, a frame the app does not know is ignored with a warning (see Drawing art).

### Ranks

A rank is the session's model: high (Opus, Fable), standard (Sonnet and any other), novice (Haiku). Each rank has its
own colours (`rank` in `theme.json`). It can also have its **own drawing**: optional frames named `<rank> <frame>`, in
the scribe and adept sheets (`scribe`, `adept`, `scribe39`, `adept39`).

| Example | Replaces | For |
|---|---|---|
| `high up 0`, `high up 1`, `high up 2` | `up 0`, `up 1`, `up 2` | an Opus scribe walking away, and seated (`up 0`) |
| `novice N 0` | `N 0` | a Haiku scribe at its desk, 2.5D |
| `high up think` | `up think` | an Opus scribe's gesture |

- A rank frame has the size of the frame it replaces, and the same feet. Draw it over a copy of that frame.
- Draw any of them, or none. A frame your rank does not draw is the plain one: a rank that draws only `high up 0`
  sits in its own body and walks in the plain one. Flat `left` is `right` mirrored, as for every scribe.
- A rank frame is used only with the body it belongs to: it must be in the same sheet as the plain frame it replaces.
  A world with its own scribe never wears the default robe's rank bodies.
- A rank's gestures play only with that rank's own seated frame (`high up 0`, `high N 0`). Without it, the rank keeps
  the plain gestures.
- The arms, the scroll and the subagent kind glyphs are never drawn per rank: they lie over any body. Move them on a
  rank's body with that rank's anchors in the sheet's JSON, `"anchors": { "high": { "arm": [26, 18] } }`: only the
  sheet's own anchor names, each in its usual shape.
- `standard` frames are allowed, but rarely needed: the plain frames are standard.
- A rank's anchors follow the same rule: only those of the sheet that draws the body are used.
- `node tools/theme_pack.mjs check` warns about a rank gesture without its rank seat, a rank drawn in one view (flat or
  2.5D) but not in the other, a rank frame whose plain frame your sheet does not draw (never shown), and a rank's
  anchors with no frame of that rank.
- A world outside Warhammer 40k keeps the rank colours it always had: the 40k ladder (black novice, ivory high) is only
  the Ordos' own.

---

## Checking a pack

From a clone of the Administratum repository (`git clone https://github.com/Arylmera/Administratum`), with
[Node.js](https://nodejs.org) 22 or later:

```sh
node tools/theme_pack.mjs check path/to/my-pack            # every theme of the pack
node tools/theme_pack.mjs check path/to/my-pack/vault-pink # one theme, in its pack
```

It loads the pack the way the app does, with the same checks, art included, and prints one line per problem, then a
count:

```
workshop: workshop/theme.json: px.r: not a #rrggbb colour
1 theme ok, 1 with problems
```

For a theme with `"vista3d": "terrain"`, the app, and so the check, also holds its own vista to the relief rule (see
*Landmarks*): a floating pixel or a seam gap is a problem (`workshop: workshop/vista: 'mid': relief: ...`), and the
theme is left out. It ends with exit code 0 only when there is none. Lines starting `warning:` name the files the installer would leave
out (a `.js`, a file two folders deep, a file over 2 MiB), a missing `pack.json` or licence, and a frame this version
of the app does not know (`is not a frame this version of the app knows: ignored`: a frame of a newer version, or a
typo). They do not fail the check, but those files will not reach anyone who installs the pack, and those frames are
not drawn by this version. A vista adds one warning: a layer name this version does not know (ignored). The app says
the same under Settings > Themes, on the pack's line.

---

## Publishing

1. Put the pack in a **public GitHub repository**: `pack.json`, the licence and the theme folders at its root. The
   template's `README.md` is a start for yours.
2. Add a **licence** file (`LICENSE`, `LICENSE.md` or `LICENSE.txt`) saying what others may do with your work. The
   template is MIT, with your name to fill in. Art you copied from Administratum stays MIT, © 2026 Guillaume Lemer
   (Arylmera): keep its line in your licence.
3. Run the check one last time and push.

Others install it from Settings → Themes → **Added themes**: type `owner/repo`, *Install*, then *Restart to apply*. The
app downloads the repository's default branch as it is at that moment. There is no catalogue of packs: share your `owner/repo`
yourself.

When you publish a change, others get it in one of three ways, all from GitHub, all followed by a restart:

- *Update* on your pack's line in Settings → Themes → **Added themes**.
- *Update all* under the list, for every pack installed from GitHub, one after the other. A pack that fails is
  reported; the others carry on. If one changed and none failed, the app restarts at once.
- The startup check, on by default (*Check added themes for updates at startup*). A few seconds after start, the app
  downloads each pack from GitHub and compares it with the installed one; it installs nothing. A pack installed or
  found unchanged in the last 6 hours is not downloaded again (its `pack-source.json` keeps the time, `checked`); a
  changed one is asked about at every start until it is updated. If at least one
  changed, a toast names them: *Update* installs those packs as the check downloaded them (no second download, so
  a push made after the check is not taken) and restarts, *Later* (or ignoring the toast) leaves
  everything as it is. A pack it cannot reach is skipped without a word.

A download identical to the installed pack replaces nothing: the folder and its install date stay. A local pack is
never checked nor updated.

Once your local draft is published and you install it from GitHub, its themes' ids change from
`local/<folder>:<theme>` to `owner/repo:<theme>`: pick the theme again in Settings, and delete the draft folder yourself,
or you have two copies.

A local pack, a folder you put in the themes folder yourself, has no *Remove* button in Settings, and the app never
deletes it: to remove a draft, delete its folder yourself, then restart. *Remove* is for packs installed from GitHub.

---

## What a pack cannot do

- **Run code.** A pack is data: JSON parsed, PNG decoded, nothing evaluated. The installer keeps only `pack.json`, a
  licence, and `.json`, `.png` and `hd-models.bin` files one folder deep; the rest of the repository is left behind.
- **Change behaviour.** A theme changes colours, wording and pixel art. Where characters walk, what the hall shows and
  when, the rooms' layout: those are the app's, the same for every theme.
- **Reword what keeps you safe.** A pack's `text` may not set `risky` (the warning on a risky command), `rejectAll`
  (what *Deny* also refuses), `toast.failed` (an answer not sent) nor anything under `prefs.packs` (this list's own
  buttons and lines): a theme that does is left out, with its reason. A world may reword the Night Vigil button's
  tooltip (`watch.button`), since it names the world's watchman.
- **Depend on another pack.** A style's base is a theme of its own pack or one the app ships.
- **Apply without a restart.** Install, update, remove, or a change in a local folder: all take effect at the next
  start.
- **Be larger than** 2000 files, 50 MiB unpacked, 20 MiB as GitHub's archive; a file over 2 MiB is left out. A PNG is
  at most 2048 px a side, a sheet at most 1024 frames. HD models: 2 MiB packed, 260 000 triangles. A style: 36 bands.

A theme that fails its check is left out, with its reason on its pack's line in Settings; the other themes of the
pack, and the app, carry on. If a theme fails while the hall is drawn, the app goes back to Ordo Administratum and
marks that theme as failing.
