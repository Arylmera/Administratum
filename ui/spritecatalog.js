// Every sprite of the active theme as the hall draws it (a frame the hall never draws in that world, though the default
// art lends it, is left out, by the hall's own gates: wallArt, halfOf, MAGOS.claw, ADEPT.marks, the flame check), for reviewing them: tools/sprite_sheet.mjs (PNG + gallery)
// and ui/sprites.html (the live viewer, in the app too) both list this. Pure: no fs, no DOM. Call setTheme() first.
// -> [{ id, group, family, src, cells: [{ rows, over }], anim, note, size }]
//    family: the art family ('walls'), as the sprite issues group them; src: its art file for this theme ('cyber/walls').
//    cells: frames, each with its palette overrides; anim: the cells are animation frames (else variants side by side).
import {
  MAPS, PROP_AT, SCRIBE, ADEPT, ADEPT_AT, marked, MAGOS, MAGOS_AT, WATCH, RES, RANKS, rankOf, SHEET_OF, ROOM, ROOM_SHEET_OF, ART,
  SCRIBE39, ADEPT39, ADEPT39_AT, MAGOS39, SKULL39, WATCH39, MAILBOX39, REQ39, OPT39, VISTA, VISTA39,
} from './sprites.js';
import { T } from './theme.js';
import { cellFrame, halfOf } from './room.js';
import { wallArt } from './wallart.js';
import { LENS } from './cilamp.js'; // the CI lamp's lens keeps its signal colours in every world
import { sheetOf, FACES, FACE_OBJECTS } from './faces.js';
import { ENCLAVE_SIZES } from './layout.js';
import { bodyOf, bodyOf39 } from './actors.js';
import { GESTURES } from './gestures.js';

// What each map is in the hall (README "What it shows"), for whoever discusses it.
const ABOUT = {
  ARM: 'Scribe\'s right mechadendrite over the desk, lifted with the scroll when a long turn finishes (a body without arms of its own: the 40k robe)', ARM_L: 'Scribe\'s left mechadendrite',
  SCROLL: 'Sealed petition scroll, held while queued in the Sanctum', SCROLL_HELD: 'The finished scroll a scribe raises when a long turn is done',
  COMMIT_SEAL: 'Purity seal hung on the desk for each commit (up to 3)', COMMIT_TAG: 'The seal\'s strips before the wax lands', COMMIT_STAMP: 'The stamp that seals a commit', QSCROLL: 'Question scroll: the turn ended with a question',
  DESK: 'Scribe\'s desk: screen and candle lit while busy', LECTERN: 'Compact desk once the hall is full (6 a row)',
  SHELF: 'Bookshelf on the back wall', SHELF_B: 'Second back-wall shelf (scroll cubbies, a skull niche, reliquary caskets), every other one on the back walls', SKULL: 'Servo-skull: perched by the Magos, courier on git push, red-eyed over a stale petition',
  COG_MECH: 'Cog Mechanicus above the throne', SEAL: 'Purity seals on the lord desk', CANDLES: 'Candle cluster',
  THRONE: 'The Magos\'s throne (Sanctum)',
  LORD_DESK: 'The Magos\'s desk, petitions queue before it', BRAZIER: 'Brazier at the gate and in the Sanctum; compaction burns here',
  RECAFF: 'Recaff dispenser (Refectorium), first stop of an idle scribe', CONSOLE: 'Adept console, one per subagent',
  COGITATOR: 'Cogitator bank on the back wall: where shell commands run', WINDOW: 'Window: day or night glass, casts a beam by day',
  WINDOW_TALL: 'Tall gothic window on the back walls: day or night glass, casts a beam by day', HANGING: 'Full-height hanging on the back walls', HANGING_B: 'Second full-height hanging (aquila and litany scroll), every other one on the back walls',
  BANNER: 'Wall banner (the Sanctum wall; the back walls of a world without its own hangings)', CRATE: 'Supply crate', PAPER_STACK: 'Paper tower (decor)', SCROLL_PILE: 'Scroll pile (decor)', BOOKS: 'Book pile (decor)',
  LOOSE_A: 'Loose sheet on the floor (decor)', LOOSE_B: 'Loose sheet on the floor (decor)', GAUGE: 'Pressure gauge on the Sanctum pillars',
  CENSER: 'Censer', GATE: 'Grand gate frame: sessions enter and leave here', GATE_L: 'Grand gate, left leaf (slides open)',
  GATE_R: 'Grand gate, right leaf (slides open)', GATE_VOID: 'Grand gate, the ember-lit void beyond the leaves', TABLE: 'Refectorium table', BENCH: 'Refectorium bench: long-idle scribes sleep here',
  DOZE_Z: 'The Z drifting up over a dozing scribe (on the bench, or idle at the desk), drawn twice, fading',
  BREAKOUT_FLOOR: 'Break-out room floor tile (temp-folder sessions)', BREAKOUT_RAIL: 'Break-out room rail, front and back edges',
  BREAKOUT_SIDE: 'Break-out room side rail, seen from above', BREAKOUT_POST: 'Break-out room post: corners and beside each gate',
  BREAKOUT_GATE: 'Break-out room gate, closed, in the side', BREAKOUT_GATE_OPEN: 'Break-out room gate leaf, swung open',
  BREAKOUT_GATE_FRONT: 'Break-out room gate facing the viewer (strip, 39° view)', BREAKOUT_GATE_FRONT_OPEN: 'Break-out room gate facing the viewer, open',
  DAIS: 'Suzerain dais under a desk: a session that forked live child sessions', DAIS_C: 'Suzerain dais under a lectern (crowded hall)',
  LINK_H: 'Suzerain link tile, across: from the dais to a forked child', LINK_V: 'Suzerain link tile, down', LINK_END: "Suzerain link end at the child's feet",
  HONOURS: "Hall of Honours plaque in the scriptorium's first back-wall alcove (a wide hall): the week's four marks are written over it",
  SHAFT: 'Desktop column: the lift shaft, tiled down the inner side', SHAFT_TOP: 'Desktop column: the head of the lift shaft (its pulley)', SHAFT_PIT: 'Desktop column: the foot of the lift shaft',
  CABLE: 'Desktop column: the lift cable from the shaft head down to the car, tiled', CAR_BACK: 'Desktop column: the lift car behind its riders',
  'CAR_FRONT.shut': 'Desktop column: the lift car front over its riders, doors shut', 'CAR_FRONT.half': 'Desktop column: the lift car front, doors half open', 'CAR_FRONT.open': 'Desktop column: the lift car front, doors open',
  SLAB: 'Desktop column: the floor slab under each floor line, tiled', SLAB_L: 'Desktop column: the floor slab, left end', SLAB_R: 'Desktop column: the floor slab, right end',
  'LAMP.off': 'Desktop column: the call lamp by a landing, dark', 'LAMP.on': 'Desktop column: the call lamp, lit while someone waits there or the car stands open',
  ENCLAVE_FLOOR: 'Custom room floor tile (Settings > Hall > Rooms); its sash parts take the rule colour', ENCLAVE_RAIL: 'Custom room rail, front and back edges',
  ENCLAVE_SIDE: 'Custom room side rail, seen from above', ENCLAVE_POST: 'Custom room post: corners and beside each gate',
  ENCLAVE_GATE: 'Custom room gate, closed, in the side', ENCLAVE_GATE_OPEN: 'Custom room gate leaf, swung open',
  ENCLAVE_GATE_FRONT: 'Custom room gate facing the viewer (strip, 39° view)', ENCLAVE_GATE_FRONT_OPEN: 'Custom room gate facing the viewer, open',
  'CILAMP.off': "CI lamp, one per scribe beside its desk (Settings > Work > CI verdict): the verdict of that session's own last push; unlit after a timeout or an error. Not drawn before the session pushes, nor in the desktop strip and column",
  'CILAMP.amber': "CI lamp while the scribe's last push is still in CI (blinks with `CILAMP.amber_dim`, once a second); in the 39° view the same frame stands upright",
  'CILAMP.amber_dim': 'CI lamp, the off beat of the blink while CI runs', 'CILAMP.green': "CI lamp, the scribe's last push passed", 'CILAMP.red': "CI lamp, the scribe's last push failed",
  'CIMAIN.off': "Main lamp, one per department at its block's east end, by its consoles (the strip and the column: on the plaque row): the CI of the head commit of the repository's default branch (`main`); unlit before the first check answers, on a rate-limit pause, after 3 failed checks in a row or a `gh` auth/access error, after a timeout or an error",
  'CIMAIN.amber': "Main lamp while the default branch's head commit is still in CI (blinks with `CIMAIN.amber_dim`, once a second); in the 39° view the same frame stands upright",
  'CIMAIN.amber_dim': 'Main lamp, the off beat of the blink while CI runs', 'CIMAIN.green': "Main lamp, the default branch's head passed", 'CIMAIN.red': "Main lamp, the default branch's head failed",
  ROOMCOG: 'Room computer (rooms plan), one a room on its first computer spot: lit while one of its shells or adepts runs code there', 'ROOMCOG.off': 'Room computer, unlit: nobody runs code in that room',
  MAILBOX: 'Mailbox (Settings > Mailbox), on the south wall west of the gate: the red seal on its front, with the count, while conversations wait on you; a click opens the board. Not drawn while the feature is off, nor in the desktop strip and column',
  'SHELF_ARCHIVE.0': 'Archive shelf beside the mailbox, no archived file yet; a click opens the archive', 'SHELF_ARCHIVE.1': 'Archive shelf, 1 to 4 archived files',
  'SHELF_ARCHIVE.2': 'Archive shelf, 5 to 14 archived files', 'SHELF_ARCHIVE.3': 'Archive shelf, 15 archived files or more: full, a sealed scroll laid on top',
};
const GESTURE_ABOUT = { think: 'thinking, now and then while it works', wonder: 'puzzled, once after a tool error, or now and then while its question waits', stretch: 'stretching, once, as its turn ends and it dozes off' };
const FILL = { repeat: 'repeats both ways', 'repeat-x': 'repeats along x', 'repeat-y': 'repeats along y', nine: 'nine-slice (corners kept, edges and centre repeat)' };

export function catalog() {
  const out = [], theme = T;
  const dir = ART.dirOf(theme.id), srcOf = f => (ART.themed[theme.id]?.[f] ? `${theme.id}/${f}` : ART.themed[dir]?.[f] ? `${dir}/${f}` : f);
  const add = (id, group, src, cells, anim, note) => {
    const r0 = cells[0].rows;
    out.push({ id, group, family: src.split('/').pop(), src, cells, anim, note, size: `${Math.max(...r0.map(r => r.length)) / RES}×${r0.length / RES}` });
  };

  const sash = theme.sash[0];
  for (const r of RANKS) {
    const robe = { ...theme.rank[r].robe, y: sash }, model = ['opus', 'sonnet', 'haiku'].find(m => rankOf(m) === r);
    for (const dir of ['down', 'up', 'right', 'left']) add(`SCRIBE.${r}.${dir}`, 'Scribe (one per session)', srcOf('scribe'), (SCRIBE.rank?.[r] ?? SCRIBE)[dir].map(rows => ({ rows, over: robe })), true, `${theme.text.rank[r]} (${model}), walking ${dir}, 3 frames`);
  }
  add('SCRIBE.sashes', 'Scribe (one per session)', srcOf('scribe'), theme.sash.map(y => ({ rows: SCRIBE.down[0], over: { y } })), false, 'Department colours (theme sash), one per project');
  for (const r of RANKS) for (const dir of ['down', 'up', 'right', 'left']) add(`ADEPT.${r}.${dir}`, 'Adept (one per subagent)', srcOf('adept'), (ADEPT.rank?.[r] ?? ADEPT)[dir].map(rows => ({ rows, over: theme.rank[r].adept })), true, `${theme.text.rank[r]} adept, walking ${dir}, 3 frames`);

  // The subagent kind's mark (sprites.js marked), where the adept's own sheet draws glyphs: seen from the front and from behind.
  const KINDS = ['explore', 'plan', 'general', 'custom'], kinds = (name, F, A, faces, src) => {
    if (Object.keys(F.marks ?? {}).length) add(`${name}.kinds`, name === 'ADEPT' ? 'Adept (one per subagent)' : '39° characters', src, faces.flatMap(f => KINDS.map(k => ({ rows: marked(F[f][0], F, A, f, k), over: name === 'ADEPT' ? theme.rank.standard.adept : {} }))), false, `Subagent kind glyphs (Explore, Plan, general-purpose, any other agent), facing ${faces.join(', then ')}`);
  };
  kinds('ADEPT', ADEPT, ADEPT_AT, ['down', 'up'], srcOf('adept'));

  for (const dir of ['down', 'up', 'right', 'left']) add(`WATCH.${dir}`, 'Watchman (Night Vigil, while armed)', srcOf('watch'), WATCH[dir].map(rows => ({ rows, over: {} })), true, `The Watchman, walking ${dir} with his light, 3 frames`);
  add('WATCH.ring', 'Watchman (Night Vigil, while armed)', srcOf('watch'), [{ rows: WATCH.ring, over: {} }], false, 'The Watchman: his signal pose (bell, walkie-talkie, wrist panel, hourglass or whistle)');

  // The Magos as seen (the arm over the body at its anchor), and the arm alone.
  const ax = MAGOS_AT.arm.x * RES, ay = MAGOS_AT.arm.y * RES;
  const seated = MAGOS.body.map((row, j) => [...row].map((c, i) => { const a = MAGOS.arm[j - ay]?.[i - ax]; return a && a !== '.' ? a : c; }).join(''));
  add('MAGOS', 'Magos (on the throne)', srcOf('magos'), [{ rows: seated, over: {} }], false, 'Seated Magos: the drill arm swings, the chest screen scans, the optics pulse (body and arm frames)');
  add('MAGOS.arm', 'Magos (on the throne)', srcOf('magos'), [{ rows: MAGOS.arm, over: {} }], false, 'The drill forearm, its own frame so it can swing');
  if (MAGOS.claw) { // the base Magos only: his right pincer, open (the body) and snapped shut (the claw frame over it)
    const cx = MAGOS_AT.claw.x * RES, cy = MAGOS_AT.claw.y * RES;
    const shut = seated.map((row, j) => [...row].map((c, i) => { const a = MAGOS.claw[j - cy]?.[i - cx]; return a && a !== '.' ? a : c; }).join(''));
    add('MAGOS.claw', 'Magos (on the throne)', srcOf('magos'), [{ rows: seated, over: {} }, { rows: shut, over: {} }], false, 'The claw snapping: open, then shut (the claw frame over the body)');
  }

  // 39° characters (wave 2): one generic section, listing every frame present for the active theme. Empty until an
  // art agent's PNG exists (sprites.js checkComplete39), so the viewer shows a world's frames the moment they land.
  // The frame names come from OPT39 and REQ39 (sprites.js), not repeated here: a walk frame is '<dir> <n>', everything else
  // ('arm', 'armL', 'scroll', 'body', 'skull'...) is a static extra.
  const CH39 = [
    { name: 'SCRIBE39', family: 'scribe39', obj: SCRIBE39 },
    { name: 'ADEPT39', family: 'adept39', obj: ADEPT39 },
    { name: 'MAGOS39', family: 'magos39', obj: MAGOS39 },
    { name: 'SKULL39', family: 'skull39', obj: SKULL39 },
    { name: 'WATCH39', family: 'watch39', obj: WATCH39 },
    { name: 'MAILBOX39', family: 'mailbox39', obj: MAILBOX39 },
  ];
  for (const { name, family, obj } of CH39) {
    if (!Object.keys(obj).length) continue;
    const src = srcOf(family), extra = [...(OPT39[family] ?? []), ...REQ39[family].frames.filter(n => !/^[EWSN] \d$/.test(n))];
    for (const d of ['E', 'W', 'S', 'N']) if (obj[d]) add(`${name}.${d}`, '39° characters', src, obj[d].map(rows => ({ rows, over: {} })), true, `${name}, 39° view, walking ${d}, 3 frames`);
    // an optional extra a world leaves out (the arms of a body that has its own) has no row
    for (const n of extra) if (obj[n]) add(`${name}.${n}`, '39° characters', src, [{ rows: obj[n], over: {} }], false, `${name}, ${n}`);
    if (name === 'ADEPT39') kinds(name, obj, ADEPT39_AT, ['S', 'E', 'N', 'W'], src);
  }

  const VARIANTS = { // extra renders of maps that are drawn with overrides
    WINDOW: [['day', theme.ink.windowDay], ['night', theme.ink.windowNight]],
    WINDOW_TALL: [['day', theme.ink.windowDay], ['night', theme.ink.windowNight]],
    DESK: [['unlit', { f: null, F: null, c: theme.ink.screenOff }]],
    LECTERN: [['unlit', { f: null, F: null, c: theme.ink.screenOff }]],
    CONSOLE: [['unlit', { c: theme.ink.screenOff }]],
    SKULL: [['alarm', { o: theme.ink.alarm, O: theme.ink.alarmGlow }]],
  };
  // The back wall's art as the hall picks it (wallart.js): a tall window or hanging, or a second design, only from the
  // world's own art; false = never drawn in this world.
  const art = wallArt(), drawn = { WINDOW_TALL: art.win === MAPS.WINDOW_TALL, HANGING: art.tallHang, HANGING_B: art.hangB === MAPS.HANGING_B, SHELF_B: art.shelfB === 'SHELF_B' };
  for (const [name, rows] of Object.entries(MAPS)) {
    if (/_FIRE_\d$|^SHELL_COG_\d+$|^DOZE_Z$|^HONOURS$|^ENCLAVE_|^CILAMP\.|^CIMAIN\.|^ROOMCOG|^MAILBOX$|^SHELF_ARCHIVE\./.test(name) || SHEET_OF[name]?.endsWith('lift') || drawn[name] === false) continue; // fire: drawn over their prop, its '.fire' row below; the effects and the plaque: last (below)
    add(name, 'Props and furniture', SHEET_OF[name], [{ rows, over: {} }], false, ABOUT[name] ?? '?');
    for (const [v, over] of VARIANTS[name] ?? []) add(`${name}.${v}`, 'Props and furniture', SHEET_OF[name], [{ rows, over }], false, `${name}, ${v}`);
  }
  // The licking flames (scene.js flameOf): the prop with its <NAME>_FIRE_n frames over it, as the hall cycles them.
  for (const name of ['BRAZIER', 'CANDLES']) {
    const f = n => MAPS[`${name}_FIRE_${n}`], at = PROP_AT[name]?.fire;
    if (!at || !f(1) || SHEET_OF[`${name}_FIRE_1`] !== SHEET_OF[name]) continue; // a world's own fire: still (scene.js flameOf's gate)
    const [ax, ay] = at.map(v => v * RES), base = Array(-ay).fill('.'.repeat(MAPS[name][0].length)).concat(MAPS[name]);
    const lick = m => base.map((r, j) => [...r].map((c, i) => { const o = m?.[j]?.[i - ax]; return o && o !== '.' ? o : c; }).join(''));
    add(`${name}.fire`, 'Props and furniture', SHEET_OF[name], [null, f(1), null, f(2)].map(m => ({ rows: lick(m), over: {} })), true, `${name}: the flame licking, 4 frames (still, ${name}_FIRE_1 over it, still, ${name}_FIRE_2)`);
  }

  // Room tiles: each tile, and for tiles that repeat a 3x3 (or 6-long) sample of the fill, as it covers the floor or a wall.
  // A `mix` tile's variants show in its sample (8x4 cells, as the hall lays them), not as rows of their own (nor in a
  // world whose own floor drops them).
  const mixed = new Set(Object.values(ART.base).flatMap(s => Object.values(s.tiles ?? {}).flatMap(t => t.mix ?? [])));
  for (const [name, rows] of Object.entries(ROOM.frames)) {
    if (mixed.has(name) || (/^door .+ half$/.test(name) && !halfOf(name.split(' ')[1]))) continue; // a half the doors never swing through
    const t = ROOM.tiles[name] ?? {};
    const how = t.fill ? FILL[t.fill] + (t.top ? `, first row from \`${t.top}\`` : '') + (t.mix?.length ? `, mixed with ${t.mix.map(m => `\`${m}\``).join(', ')}` : '') + (t.glow ? `, glows (${t.glow})` : '') : 'drawn as is';
    const n = t.fill === 'repeat' ? 3 : 1, nx = t.fill === 'repeat-x' ? 6 : t.mix?.length ? 8 : n, ny = t.fill === 'repeat-y' ? 6 : t.mix?.length ? 4 : n;
    const th = rows.length;
    const sample = Array.from({ length: th * ny }, (_, j) => Array.from({ length: nx }, (_, cx) => ROOM.frames[cellFrame(name, cx, (j / th) | 0)][j % th]).join(''));
    add(`ROOM.${name.replace(/ /g, '_')}`, 'Room tiles', ROOM_SHEET_OF[name], [{ rows: sample, over: {} }], false, `\`${name}\`: ${how}${nx * ny > 1 ? ' (shown repeated)' : ''}`);
  }

  // Face sheets (ui/faces.js): the faces only the 39° view draws, side by side per object (main box side and top, its
  // screens' bezel sides and floors, then its details' sides, tops and disc rims). A world without its 39° art lists none.
  for (const name of FACE_OBJECTS) {
    if (name.endsWith('_B')) continue; // a second design (SHELF_B) has its first's carcass and faces (faces.test): no row of its own
    const s = sheetOf(name), src = FACES.worlds[dir]?.objects[name] ? `${dir}/faces` : 'faces';
    const bezel = (pre, list = []) => list.flatMap(r => [[`${pre}${r.name} wall`, r.wallFrame], [`${pre}${r.name} floor`, r.floorFrame]]);
    const F = (FACES.worlds[dir]?.objects[name] ? FACES.worlds[dir] : FACES.base).frames; // a detail's drawn front, if any
    const faces = [['side', s.side], ['top', s.top], ...bezel('', s.recess), ...s.details.flatMap(d => (d.parts ?? [d]).flatMap(p =>
      [[`${p.name} front`, F[`${name} ${p.name} front`]], [`${p.name} side`, p.side], [`${p.name} top`, p.top], [`${p.name} rim`, p.rimFrame], ...bezel(`${p.name} `, p.recess)]))].filter(([, f]) => f);
    if (faces.length) add(`FACES.${name}`, 'Face sheets (39° side and top faces)', src, faces.map(([, rows]) => ({ rows, over: {} })), false, `${name}, 39° view only: ${faces.map(([k]) => k).join(', ')}`);
  }

  // Effects moved from code to art (issue #21), listed last so the sprite numbers before them (cell refs) keep their
  // meaning: the dozing Z, and the background-shell cog's turn (scene.js spinCog) frame by frame.
  add('DOZE_Z', 'Props and furniture', SHEET_OF.DOZE_Z, [{ rows: MAPS.DOZE_Z, over: {} }], false, ABOUT.DOZE_Z);
  const turn = [];
  for (let k = 0; MAPS[`SHELL_COG_${k}`]; k++) turn.push({ rows: MAPS[`SHELL_COG_${k}`], over: {} });
  add('SHELL_COG', 'Props and furniture', SHEET_OF.SHELL_COG_0, turn, true, `Cog turning on a desk corner while a background shell runs, ${turn.length} frames a revolution (~3 s)`);
  // Added after the effects (O8), last so every earlier cell ref keeps its row.
  add('HONOURS', 'Props and furniture', SHEET_OF.HONOURS, [{ rows: MAPS.HONOURS, over: {} }], false, ABOUT.HONOURS);
  // The desktop column's lift (O9), after the plaque so every earlier cell ref keeps its row.
  for (const name of ['SHAFT', 'SHAFT_TOP', 'SHAFT_PIT', 'CABLE', 'CAR_BACK', 'CAR_FRONT.shut', 'CAR_FRONT.half', 'CAR_FRONT.open', 'SLAB', 'SLAB_L', 'SLAB_R', 'LAMP.off', 'LAMP.on']) add(name, 'Desktop column (lift)', SHEET_OF[name], [{ rows: MAPS[name], over: {} }], false, ABOUT[name]);
  // Custom rooms (O10), after the lift so every earlier cell ref keeps its row: as drawn, then dyed in two rule colours.
  for (const name of Object.keys(ENCLAVE_SIZES)) add(name, 'Custom rooms', SHEET_OF[name], [{}, { y: theme.sash[1] }, { y: theme.sash[2] }].map(over => ({ rows: MAPS[name], over })), false, ABOUT[name]);
  // The scribe's optional gestures at its desk (gestures.js), after the custom rooms so every earlier cell ref keeps its
  // row: only where the world draws them (the viewer gives the others a "not in this world" cell), each in the three ranks.
  const robes = RANKS.map(r => ({ ...theme.rank[r].robe, y: sash }));
  for (const g of GESTURES) if (SCRIBE.gesture[g]) add(`SCRIBE.up.${g}`, 'Scribe (one per session)', srcOf('scribe'), robes.map(over => ({ rows: SCRIBE.gesture[g], over })), false, `Gesture at the desk, seen from behind (\`up ${g}\`, instead of \`up 0\`): ${GESTURE_ABOUT[g]}; high, standard, novice`);
  for (const g of GESTURES) if (SCRIBE39.gesture?.[g]) add(`SCRIBE39.N.${g}`, '39° characters', srcOf('scribe39'), [{ rows: SCRIBE39.gesture[g], over: {} }], false, `SCRIBE39, gesture at the desk (\`N ${g}\`, instead of \`N 0\`): ${GESTURE_ABOUT[g]}`);
  // Rank bodies in the 39° view (rank art, sprites.js rankLayer), after the gestures so every earlier cell ref keeps its
  // row: only the ranks the world draws, each walking in its rank's colours.
  for (const [name, F, f, over] of [['SCRIBE39', SCRIBE39, 'scribe39', r => ({ ...theme.rank[r].robe, y: sash })], ['ADEPT39', ADEPT39, 'adept39', r => theme.rank[r].adept]])
    for (const r of RANKS) if (F.rank?.[r]) for (const d of ['E', 'W', 'S', 'N']) add(`${name}.${r}.${d}`, '39° characters', srcOf(f), F.rank[r][d].map(rows => ({ rows, over: over(r) })), true, `${name}, ${theme.text.rank[r]}, 39° view, walking ${d}, 3 frames`);
  // The CI lamp (I6, ui/cilamp.js), after the rank bodies so every earlier cell ref keeps its row.
  for (const name of ['CILAMP.off', 'CILAMP.amber', 'CILAMP.amber_dim', 'CILAMP.green', 'CILAMP.red']) add(name, 'CI lamp', SHEET_OF[name], [{ rows: MAPS[name], over: LENS[name] ?? {} }], false, ABOUT[name]);
  // The department's main lamp (CIMAIN), after the scribe's CI lamp so every earlier cell ref keeps its row.
  for (const name of ['CIMAIN.off', 'CIMAIN.amber', 'CIMAIN.amber_dim', 'CIMAIN.green', 'CIMAIN.red']) add(name, 'CI lamp', SHEET_OF[name], [{ rows: MAPS[name], over: LENS[name] ?? {} }], false, ABOUT[name]);
  // The rooms plan's room computer (scene.js drawComputers), after the CI lamps so every earlier cell ref keeps its row.
  for (const name of ['ROOMCOG', 'ROOMCOG.off']) add(name, 'Props and furniture', SHEET_OF[name], [{ rows: MAPS[name], over: {} }], false, ABOUT[name]);
  // The mailbox and its archive shelf (ui/mailbox.js), after the room computer so every earlier cell ref keeps its row;
  // the mailbox again with its red seal (the seal's frame laid on at its anchor, as scene.js drawMailbox).
  for (const name of ['MAILBOX', 'SHELF_ARCHIVE.0', 'SHELF_ARCHIVE.1', 'SHELF_ARCHIVE.2', 'SHELF_ARCHIVE.3']) add(name, 'Mailbox', SHEET_OF[name], [{ rows: MAPS[name], over: {} }], false, ABOUT[name]);
  if (MAPS.MAILBOX && PROP_AT.MAILBOX?.seal) {
    const [sx, sy] = PROP_AT.MAILBOX.seal.map(v => v * RES), seal = MAPS.COMMIT_SEAL;
    const rows = MAPS.MAILBOX.map((r, j) => [...r].map((c, i) => { const s = seal[j - sy]?.[i - sx]; return s && s !== '.' ? s : c; }).join(''));
    add('MAILBOX.sealed', 'Mailbox', SHEET_OF.MAILBOX, [{ rows, over: {} }], false, 'Mailbox with its red seal: conversations wait on you (the count rides above it as a tag)');
  }
  // The Antigravity scribe (ui/agy.js), after the mailbox so every earlier cell ref keeps its row: drawn as the hall draws
  // it (actors.js bodyOf, bodyOf39), each pose the Claude scribe of that rank then the Antigravity one: its robe
  // recoloured, the Gemini mark on its back (queued: as seated, without a gesture) and front, none from the side.
  const actor = (r, source, pose, dir) => ({ id: 'catalog', s: { status: 'busy', source, context: { model: ['opus', 'sonnet', 'haiku'].find(m => rankOf(m) === r) } }, sash, pose, dir, x: 0, y: 0, wait: 0, walked: 0, fx: [], t: 0 });
  const pair = (body, r, pose, dir) => ['claude', 'antigravity'].map(src => { const b = body(actor(r, src, pose, dir)); return { rows: b.map, over: b.over }; });
  for (const r of RANKS) add(`SCRIBE.agy.${r}`, 'Scribe (one per session)', srcOf('scribe'), [['queue', 'up'], ['walk', 'down'], ['walk', 'right']].flatMap(([p, d]) => pair(bodyOf, r, p, d)), false, `Antigravity scribe, ${theme.text.rank[r]}: Claude, then Antigravity, from behind, from the front, from the side`);
  if (SCRIBE39.N) for (const r of RANKS) add(`SCRIBE39.agy.${r}`, '39° characters', srcOf('scribe39'), [['queue', 'up'], ['walk', 'down'], ['walk', 'right']].flatMap(([p, d]) => pair(bodyOf39, r, p, d)), false, `Antigravity scribe, 39° view, ${theme.text.rank[r]}: Claude, then Antigravity, facing N, S, E`);
  // The vista (ui/vista.js), the world outside the hall, last so every earlier cell ref keeps its row: one row a layer,
  // back to front, by day then by night in the theme's vista inks (a window `w` shown lit); none in a world whose own
  // windows have no vista (sprites.js VISTA: the theme's own vista, else the base one where its windows are the base's).
  const vistaOver = k => ({ 1: k[1], 2: k[2], 3: k[3], 4: k[4], w: k.lit });
  for (const [l, { rows, horizon }] of Object.entries(VISTA)) add(`VISTA.${l}`, 'Vista (outside the hall)', srcOf('vista'), [theme.ink.vistaDay, theme.ink.vistaNight].map(k => ({ rows, over: vistaOver(k) })), false, `Vista, ${l} layer: by day, then by night (windows shown lit); its row ${horizon} sits on the horizon`);
  // The landmarks (sprites.js VISTA39, carved in 3D by vista3d.js), after the vista's layers: one row a landmark, its
  // drawn views side by side (S, N, E, W, T: the plan) in the day inks.
  for (const [name, views] of Object.entries(VISTA39)) add(`VISTA39.${name}`, 'Vista (outside the hall)', srcOf('vista39'), ['S', 'N', 'E', 'W', 'T'].filter(v => views[v]).map(v => ({ rows: views[v], over: vistaOver(theme.ink.vistaDay) })), false, `Landmark ${name} (3D only): its views ${['S', 'N', 'E', 'W', 'T'].filter(v => views[v]).join(', ')}, carved as a visual hull (T: the plan)`);
  return out;
}
