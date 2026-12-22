# 3D Anime, really drawn: design

**Asked:** the 3D Anime view looked like toys. It was a filter over the realistic HD models. It must look like a modern
animated film: slim figures, few large folds, two-tone shade, a painted hall and a painted sky. The style only, never the
characters of a show. Approved on a trial (`notebook/anime-cast/`, not in the repository), all 14 worlds.

## Decisions

| | Decision | Why, and what was set aside |
|---|---|---|
| **AN1** | **3D Anime has art of its own**: figures, furniture, walls, hall and sky. 3D HD keeps its realistic art, unchanged. | A better filter leaves the squat figures and the realistic folds, the first cause of the toy look. |
| **AN2** | **The hood stays, with the globe of light for a face; the camera does not move.** | The user's call. |
| **AN3** | **The style is fixed when the view is made.** Going from 3D HD to 3D Anime loads the view again. | Each holds only its own models, and no HD code path changes. Switching live would keep both sets in memory. |
| **AN4** | **Files:** `ui/hd/anime/models.{bin,json}` (what the worlds share) and `ui/hd/worlds/<id>/hd-anime.{bin,json}` for the five worlds with models of their own. Laid over the HD set: a piece not redrawn stays the HD one. | A world is read when it is picked, as in HD. |
| **AN5** | **The sky is painted in GLSL, one file a world** (`ui/hd/vista/<id>.js`), and follows the theme. A style takes its base's; a world without one gets the shared sea of clouds. | A picture would weigh more and would not move. It is drawn once a frame into a texture and read from there: held by each material, a change of theme compiled six programs again, up to 18 s. |
| **AN6** | **Theme packs:** a pack's world keeps its own HD models under the anime pen, in the drawn hall, under its base's sky. No GLSL and no anime set from a pack. | A shader is code: a pack brings none. |
| **AN7** | **Weight:** the near models are thinned where it does not show, then the ceiling of `ui/hd/` goes from 22 MB to 32 MB (shared: 10 to 14). It weighs 30.6 MB: about 11 MB more in the installer and in each update. | Lossless re-encoding gains 16 % for a second file format: not worth it. A download on first use adds a network path and a signature: not worth it yet. |
| **AN8** | **Sources** in `tools/hd_art/anime/`, built by its `build.py` in Blender; a hash in each file tells when it is older than its script (CI has no Blender). | As for the HD models. |

## Not in this change

New walk or gesture animations, the 2.5D and 3D views, anime art from theme packs, a release.

## Proof

- `ui/hdanime.test.mjs` and `ui/hdview.test.mjs`: the sets are whole, in range, in place, as new as their scripts; the weight; each world's sky is found and follows the theme.
- 3D HD drawn before and after: same picture.
- 14 worlds looked at, day and night. Frame time against the view it replaces.
