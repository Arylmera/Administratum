---
name: hd-world
description: Make or fix the HD art of a theme in an Administratum theme pack (hd.json, hd-models.json, hd-models.bin). Use when asked for a theme's HD version, its 3D models, its people or furniture in the HD view, or when `theme_pack.mjs check` reports an `HD:` problem.
---

# The HD art of a theme

The recipe is `docs/hd-worlds.md` in the Administratum repository; it wins over this file. This is the way to work through it.

## Before

1. A clone of `https://github.com/Arylmera/Administratum` beside the pack (`git pull` it first), Node.js 22 or later, Blender 5.2 or later.
   Work from the clone; write only in the pack.
2. Read in the clone: `docs/hd-worlds.md` in full, `tools/hd_art/kit.py`, one world in `tools/hd_art/worlds/` near yours, its `ui/hd/worlds/<id>/hd.json`.
3. Read the theme: `theme.json` (`notes`, `px`, `rank`), its sprites, and look at it in the 3D view. The HD view must show the same world.
4. A style (`base` in its `theme.json`) needs no models: check it first as it is, then write an `hd.json` only for what should differ.

## Work

1. The script goes in the pack at `.hd/<theme>.py` (the installer leaves dot folders behind; the next author needs it).
2. `hd.json` first (walls, floor, windows, sky), then a rough shape for every piece, then a build and a look at the whole hall.
3. Then the people, one at a time, then the desk, the master's desk and seat, the great machine, then the rest.
4. After each piece: build it alone, look at it near and far, from the front and from behind, by day and by night, and fix what you would not show.
5. End with a whole build and the check.

```sh
# in the clone. PACK: the pack's folder, THEME: the theme's
blender -b --factory-startup --python tools/hd_art/worlds/build.py -- PACK/.hd/THEME.py PACK/THEME scribe desk   # some pieces
blender -b --factory-startup --python tools/hd_art/worlds/build.py -- PACK/.hd/THEME.py PACK/THEME               # all of them
node tools/theme_pack.mjs check PACK/THEME
```

To see it in the app: copy the pack into the app's `themes` folder (the pack's README says where), restart, pick the theme, then View > 3D HD.

## What makes it good

- Your own people, from this world, never another world's with new colours. The model shows in the clothing's colour (`ext(tint=)`), the rank in
  the ornament (`ext(rank=)`), from behind too.
- The master and the watchman stand out from the workers.
- Cloth falls (`cloth.py`), faces hold up near, nothing floats or passes through anything.
- Original shapes: no logo, mascot or costume copied from a franchise.
