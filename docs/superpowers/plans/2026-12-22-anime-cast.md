# 3D Anime, really drawn: plan

Design: `../specs/2026-12-22-anime-cast-design.md`. Branch `feat/anime-cast`.

1. **Sources**: the trial's scripts to `tools/hd_art/anime/`, one `build.py` that writes the shared set and the five worlds'.
2. **Models in the app**: `models.js` and `worlds.js` read them in anime only; `sets.js` asks for the style's set; arms turn at each set's own height.
3. **Hall**: `room.js` and `boxes.js` build the drawn architecture in anime only.
4. **Look and pen**: `look.js` daylight, `material.js`, `stone.js`, `air.js`, `anime.js`, each behind the style.
5. **Sky**: `vista.js` gives the world's sky, `backdrop.js` paints it once a frame for every material to read.
6. **Switch**: `app.js` makes the view again when the style changes; a refused shader still falls back to 3D HD.
7. **Weight**: thin, compare, set the new ceiling.
8. **Tests, docs, preview tools**, then the 14 worlds by eye and the frame time.
