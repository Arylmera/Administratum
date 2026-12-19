# Vista round three, task B: the hall's base, its crown, Orbital's station, the vista pass fixes

Spec: `docs/superpowers/specs/2026-12-19-vista-design.md`, "Round three" (D23, D25). Reviews: Fable F1, F3, F6, F7,
B7, B10; Antigravity P5, P7, P8. Branch `Arylmera/vista-r3-b` on `vista-p1` (6387f97).

## Decisions taken here

- **The keys.** `theme.json` already uses `base` (a style's base theme), so the archetype is `"plinth"`:
  `"bastion"`, `"deck"`, `"crag"` or `"station"`; the crown is `"crown"`: one name or a list. Without `plinth` the
  archetype follows `vista3d` (towers: bastion, terrain: crag, none: station); without `crown` a bastion gets
  pinnacles, a station thruster pods, the others none. Ordo Administratum (no `theme.json`) takes the defaults.
- `vista3d.js` reads the keys from the theme's registered object (`THEMES[T.id]`): `theme.js` is not in this task's
  write set, and the raw object carries them (a world theme is its JSON; `themepack.js` `themeOf` passes a style's).
- One base draw (`baseOf`, 12-float boxes as today) replaces the spire and the pillar, in every mode (Orbital too).
  Its boxes are kind 6 (a code in the rect: body, trim, ledge, lancet, lit, a fixed colour) or kind 4 (the crag's
  rock: the relief's slots, as the terrain), drawn with a `base` uniform: no near-ring fog cut, the hall's glow.
- Crowns: outside the floor's footprint, their tops at the floor's level or under it (the hall, drawn after the
  depth clear, would paint over anything higher in front of it).

## Tasks

| # | Task | Gate | Perturbation |
|---|---|---|---|
| 1 | `plinthOf` / `crownsOf` (theme keys, defaults); `checkTheme` learns `plinth` and `crown`; `themeOf` keeps a style's | themepack.test: valid accepted, bad name, bad type refused; a style inherits | drop the check: the refusals go green-less (red) |
| 2 | `baseOf` bastion: corbelled cornice, shaft tiers, flying buttresses from near the top, lancets at the hall windows' scale; xenos `ribs` in place of lancets; forge `pipes` | vista3d.test: under the floor, down to the sea, lancets >= the hall window's width, buttress tops in the top 0.35 Rh; ribs: no lancet | shrink the lancets to 8 px; drop the buttresses' height |
| 3 | `baseOf` deck, crag, station | deck: lit strips vertical; crag: kind 4 on the relief's row grid, narrower toward the foot; station: 30 to 60 boxes, a red and a green light | crag widened at the foot; station without lights |
| 4 | Crowns: pinnacles, chimneys, turrets, braziers, ribs, blades, antenna, aviation, logo, glyphs, lanterns, mast, roots, pylons, thrusters | every crown: outside the footprint, top <= floor; its lit parts dimmer than the badges (no pure red over the lit ink's value) | lift one crown 10 px: red |
| 5 | `hall3d.js` base draw in every mode (none too), `base` uniform, kind 6, the glow on base and near sheet | fake GL: the base draw's count = `baseOf`; glow uniform stronger at night | glow equal day and night: red |
| 6 | The forge's plate (B10): lit texels' fog, split height smog (whole) from distance fog (halved for a lit texel) | B11: the shader's fog split | the old `f * 0.5` on the whole fog: red |
| 7 | Landmarks never under the hall's lower edge (P8): under none lifted `LAND_BY.none.lift` 1 Rh; terrain's first landmark at 3 Rh (Synth's sun) | B12: projected corners never under the floor's outline, Orbital and Arcane Tower, pitch 0.75, 0.6 and 0.2; TR9 | lift 0.6 Rh, pitch 0.6 added: red |
| 7b | The first view at m 1 at pitch 0.60 (G6b): `INSIDE` 1.22, the near relief ring from 2.75 Rh | G6b at 0.75 and 0.6 | INSIDE 1.1: red at 0.6 |
| 7c | Worker S's asks: theme key `seaGrid` (the sea's ground grid, `SEA_GRID`), slots 5 to 7 for the relief and the landmarks | D3, D4: fixture slots, the grid uniforms | slots dropped: red |
| 7d | Worker T's sky bodies weighed by their texels' alpha through dusk | B13: the blend evaluated from the shader source | weight `vis` without `b.a`: red |
| 8 | Budget, docs (theme-packs, template README, DEVELOPMENT rows), visual pass in rooms then open | instance count and frame time measured | — |
