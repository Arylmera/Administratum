# Template pack

A theme pack for [Administratum](https://github.com/Arylmera/Administratum): two themes to copy and make your own.

- `vault-pink/`: **Pink Vault**, a style of Vault 111 (Fallout). Its green turns pink, its blue plum. No art of its own.
- `workshop/`: **Workshop**, a small world of its own, with one sheet of art (the break-out room, copied from Ordo
  Machinum to start from). Its `ink.vistaDay` and `ink.vistaNight` colour the world seen outside the hall (the
  vista): Workshop has no vista of its own and keeps the default windows, so it shows the default vista in these
  colours, with the default landmarks in 3D (the cathedral). To draw your own, add a `vista` sheet; it shows with the
  default windows too (the guide's *The vista*). Your own vista drops the default landmarks: add a `vista39` sheet for
  your own (the guide's *Landmarks*). Besides the slots and `w`, a layer may hold `f` (always lit: fires, glows, signs,
  at most 1.5 % of its ink) and `s` (smoke and steam, clear in 3D). A vista may also hold up to 3 sky bodies (`sky
  <name>` frames: a moon, a planet, a sun) and sparse stars (the guide's *The sky*); the default has none. In 3D the
  layers stand as towers; a world with no city sets `"vista3d": "terrain"` (its layers raised as a rock relief round
  the hall) or `"none"` (the void: no ground, only the sky and the landmarks). The hall stands on a base of its world:
  set `"plinth"` (`bastion`, `deck`, `crag` or `station`) and `"crown"` (one name or a list) to choose it (the guide's
  *The hall's base*); without them the base follows `vista3d`.

## Install

From GitHub: in Administratum, Settings → Hall → **Added themes**, type this repository's `owner/repo`, *Install*,
then *Restart to apply*.

By hand: copy this folder into the app's `themes` folder, then quit and restart the app.

| OS | Folder |
|---|---|
| Linux | `~/.local/share/com.arylmera.administratum/themes/` |
| macOS | `~/Library/Application Support/com.arylmera.administratum/themes/` |
| Windows | `%APPDATA%\com.arylmera.administratum\themes\` |

Then pick *Fallout* → *Pink Vault*, or *Workshop*, in Settings → Hall.

## Make it yours

Rename the theme folders, edit their `theme.json`, put your name in `LICENSE`, and rewrite this README. The guide:
[Making a theme pack](https://github.com/Arylmera/Administratum/blob/main/docs/theme-packs.md).

For the HD view (fine 3D models), ask Claude Code in this folder to "make the HD art of <theme>": the skill
`.claude/skills/hd-world/` holds the method. The recipe itself:
[A world in the HD view](https://github.com/Arylmera/Administratum/blob/main/docs/hd-worlds.md).

## Licence

MIT: see [LICENSE](LICENSE).
