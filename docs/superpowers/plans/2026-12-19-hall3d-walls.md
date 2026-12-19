# 3D view: every wall dressed (task W)

The user: "dans la vision 3D je voudrais aussi que tous les murs soient décorés, pas que celui du fond".
Scope: `ui/hall3d.js` only (plus one field in `isohall.js` `buildHallInto`'s return, which does not change what it
draws). The 39° and flat views are unchanged.

## Approach

1. **Pieces from the north wall.** `roomOf` builds the room as today. A pure `wallsOf(hall, b, feet)` (hall3d.js)
   splits the north wall's dressing into pieces by their source, not by voxel shape:
   - a window: `propsOf(hall).windows`, its art's columns; its frame (`ID.window`) and panes (`kind: 'pane'`);
   - a hung prop (`placeProps` `on: 'wall'`: HANGING, HONOURS, BANNER, CENSER, decals): its columns;
   - a standing prop against the north wall (`on: 'floor'`, `v0 <= WALL_V0`: shelves, cabinets) and what rests on it;
   - the run: the pipe and its fittings (`ID.box` in the pipe's band), copied column by column.
   A voxel belongs to a piece by its prop's id (`buildHallInto` returns `placed`: each prop with its id) or, for the
   windows and decals (fixed ids), by its column. Pieces whose columns overlap merge into one group.
2. **Turned, not reflected.** A group keeps its offset along the wall from the wall's left end as seen from inside
   (the north wall's rhythm), and is turned to face into the hall:
   - west (plane u = 0, left end the south corner): (u, v) -> (v, V - u), a quarter turn;
   - east (plane u = U, left end the north corner): (u, v) -> (U - v, u), a quarter turn the other way;
   - south (plane v = V): (u, v) -> (U - u, V - v), a half turn. The brief says "a mirror": a half turn keeps each
     piece's art the right way round (a reflection would flip banners and plaques); the positions are mirrored.
   A group that does not fit the wall's length (margin 5 px at each end) is left out.
3. **The gate.** On the south wall no group and no run cell over the gate's columns (`edgeOf` gate, plus 4 px).
4. **Standing props only on free floor.** A group's standing part goes only where its turned footprint (plus 2 px)
   misses: every existing foot, every floor strip (the Sanctum carpet, the open plan's channels), the gate and the
   floor in front of it, the rooms plan's sides between y0 and y1 (where its room cells lie) and its corridors, the
   open plan's desk area and its east column, the walk lanes, the petition queue. Else the group hangs only.
   The standing part joins its wall's mesh (cut away with it: at the default yaw the south and east walls are cut, and a
   shelf row there would stand between the camera and the desks); its feet join `r.feet` (figures stand off it).
5. **Meshes and cutaway.** The hung part goes into that wall's own mesh (`room.west`, `room.south`, `room.east`), so
   the cutaway takes it with the wall. The new panes go into a pane buffer per wall, remeshed with the north's by
   `panesOf` (the same `windowInk(day)` and vista rule), drawn only with their wall. A cut wall still shows its bare
   parapet (`edgeOf`, unchanged).
6. **Lights.** A group's lights (VoxBuf lights inside its columns) are turned with it and join the room's lights;
   `sendLights` keeps the cap (MAXL) and drops the screens first.

## Gates (ui/hall3dwalls.test.mjs) and the perturbation that must turn each red

| Gate | Asserts | Perturbation |
| --- | --- | --- |
| G1 dressed | every shipped world, both plans: west, south and east each carry window frames and panes, and hung props | skip the west wall's groups |
| G2 turned | every dressed voxel maps back, by the test's own turn, onto a north voxel of the same colour and id; each wall's voxels lie within its plane's depth band | swap the west turn for a reflection (v instead of V - v) |
| G3 gate | no south voxel (hung, pane, run, standing) over the gate's columns; the gate's opening stays empty | drop the gate filter |
| G4 free floor | each added standing foot misses the strips, the gate front, the rooms sides, the existing feet; the rooms plan's south wall gets at least one (the rule is not vacuous) | drop the keep-out test |
| G5 cutaway | through the real `draw` (fake WebGL2): with the camera south of the hall, the instances drawn drop by the south wall's mesh plus its panes, and the parapet is drawn | draw the south panes outside the wall's test |
| G6 panes | the new panes are `kind: 'pane'`, out of the static walls; day and night colour them by `windowInk` | put the panes into the wall's static buffer |
| G7 lights | no shipped world has a light on its north wall's dressing (probed): a light put on a north hanging (fixture) is turned onto the west and east walls; past MAXL the screens drop first (existing test kept) | drop the copied lights |
| G8 39° unchanged | `isohall.test.mjs` pixel hashes stay green | change the 39° draw in buildHallInto (see red, revert) |

## Checks in the browser

`tools/preview.html`, `adm.settings` `hallPlan: 'rooms'`, `adm.cam3d` removed, `n=12`, day `?mode=full`, night
`?mode=candles`, `?yaw3d=` 0.55, 2.0, 3.6, 5.2 (each wall faces the camera once). Worlds: tier2, forge, cyber,
orbital, vault, darwin. Then the open plan once. Frame budget: the added instances, the frame time.
