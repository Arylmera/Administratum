// The hall plan (hallplan.js; docs/superpowers/specs/2026-11-14-hall-plan-toggle-design.md): 'open', the user's open
// space, untouched (every other test runs in it), or 'rooms', the rooms round the Sanctum (the mirror hall): its
// geometry, places, walks, props, and the behaviour that goes with it (a shell at the room's computer, a nap at the desk).
import assert from 'node:assert/strict';
import { layoutDepartments, planLayout, zonesOf, mirrorPlaces, ROOM_NAME_BAND, DEEP, roomNameRect, SANCT_W, MIN_H, MAX_W, MAX_BAYS, SLOT_H, COMPUTER_W, HORS_COLOR, hallOf, route, WALL, WALL_DY, SCENE, roomOf } from './layout.js';
import { setDeep, hallPlan, setHallPlan } from './hallplan.js';
import { setRooms, roomName } from './rooms.js';
import { ZONE_RUG_TOP } from './scene.js';
import { propsOf } from './props.js';
import { MAPS, RES } from './sprites.js';
import { Cast, asleep, SEP } from './actors.js';
import { stripOf } from './strip.js';
import { settings, questions } from './settings.js';
import { t, setTheme } from './theme.js';
import './themes.js';
import { sleepText } from './overlay.js';
import { loadAllArt } from './sprites.js';
await loadAllArt(); // sprites.js loads the active theme's art only: these tests visit every world

const ids = (p, n) => Array.from({ length: n }, (_, i) => `${p}-${i}`);

// the switch: open by default; each plan its own hall, the open one the same object after a round trip
const open0 = hallOf(0);
assert.ok(!hallPlan.rooms && !open0.sanct && open0.refectory.length && open0.cogSpots.length, 'open by default: bank and benches');
setHallPlan('rooms');
assert.ok(hallOf(0).sanct && !hallOf(0).refectory.length && !hallOf(0).cogSpots.length, 'rooms: the Sanctum in the middle, no bank, no bench');
setHallPlan('nonsense'); assert.ok(!hallPlan.rooms, 'an unknown plan is the open space');
assert.equal(hallOf(0), open0, 'back to the open space: the very same hall');
// the open space keeps its west wing, the rooms plan has none
{
  const R = [{ id: 'rA', name: 'A', pattern: '**', color: '#aa0000' }], D = [{ name: 'Ad', color: '#fff', ids: ids('Ad', 2), room: 'rA' }];
  assert.ok(planLayout(null, D, 0, {}, SCENE, layoutDepartments, R).wing, 'open: the west wing');
  setHallPlan('rooms');
  assert.equal(planLayout(null, D, 0, {}, SCENE, layoutDepartments, R).wing, null, 'rooms: no wing');
}
// the words follow the plan, world by world (theme.js inRooms)
for (const [id, openShell, roomsShell] of [['tier2', 'At the cogitator', "At the room's cogitator"], ['vault', 'At the mainframe', "At the room's terminal"], ['darwin', 'At the specimen cabinet', 'At the specimen cabinet']]) {
  setTheme(id);
  setHallPlan('open'); assert.equal(t('status.shell'), openShell, `${id}, open`);
  setHallPlan('rooms'); assert.equal(t('status.shell'), roomsShell, `${id}, rooms`);
}
setTheme('tier2');
assert.equal(t('elsewhere'), 'Elsewhere');

// ---- from here on: the rooms plan -------------------------------------------------------------------------------------
setHallPlan('rooms');
// The mirror hall (personal fork): the Sanctum a full-height column centred on the gate, a corridor each side of it,
// the rooms' sides beyond; the Magos at its top, the petition line two abreast down it; no east column, refectorium,
// cogitator bank or door; at least MIN_H tall (four slot rows of rooms).
for (const S of [SCENE, { w: 700, h: 500 }, { w: MAX_W, h: SCENE.h }, { w: 960, h: 520 }]) for (const bays of [0, 2]) {
  const H = hallOf(bays, S), tag = `${S.w}x${S.h}+${bays}`, { sanct, corridors: [cL, cR], sides: { L: SL, R: SR } } = H;
  assert.equal((sanct.x0 + sanct.x1) / 2, H.entry.x, `${tag}: the Sanctum centred on the gate`);
  assert.equal(sanct.x1 - sanct.x0, SANCT_W);
  assert.ok(SL.x0 === H.x0 && SL.x1 < cL && cL < sanct.x0 && sanct.x1 < cR && cR < SR.x0 && SR.x1 === H.x1, `${tag}: side, corridor, Sanctum, corridor, side`);
  assert.ok(H.baseH >= MIN_H && H.rows >= 4, `${tag}: room for four slot rows`);
  assert.equal(roomOf(H.magos, H), 'sanct'); assert.equal(roomOf({ x: 10, y: 100 }, H), 'hall');
  assert.ok(H.queue.length >= 8 && new Set(H.queue.map(q => `${q.x},${q.y}`)).size === H.queue.length, `${tag}: queue capacity, distinct slots`);
  for (const q of H.queue) assert.ok(roomOf(q, H) === 'sanct' && q.y > H.magos.y && q.y < H.aisleY, `${tag}: slot ${q.x},${q.y} in the column`);
  assert.deepEqual([H.refectory, H.cogSpots, H.recaff, H.doorOut, H.refOut], [[], [], null, null, null], `${tag}: no east rooms`);
}

// The mirror hall's rooms (Task 4): seven rules and Hors zones, four places down each side of the Sanctum; each room a
// cell of its side, its departments inside it, a computer (3 spots) on its Sanctum side.
{
  const R = Array.from({ length: 7 }, (_, i) => ({ id: `r${i}`, name: `R${i}`, pattern: `**/r${i}/**`, color: `#1122${i}0` }));
  const d = (name, n, room, temp) => ({ name, color: '#fff', ids: ids(name, n), ...(room && { room }), ...(temp && { temp }) });
  const sessions = [d('a', 2, 'r0'), d('b', 1, 'r1'), d('c', 3, 'r2'), d('e', 1, 'r4'), d('f', 2, 'r5'), d('g', 1, 'r6'), d('h', 2)];
  const overlap = (p, q) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
  const inside = (b, Z) => b.x >= Z.x && b.y >= Z.y && b.x + b.w <= Z.x + Z.w && b.y + b.h <= Z.y + Z.h;
  for (const size of [{ w: MAX_W, h: SCENE.h }, { w: 700, h: 500 }]) {
    const P = planLayout(null, sessions, 0, {}, size, layoutDepartments, R), H = hallOf(P.bays, size), tag = `${size.w}x${size.h}`;
    const Zs = zonesOf(P.blocks, H).filter(Z => Z.kind === 'room'), S = { x: H.sanct.x0, y: WALL, w: H.sanct.x1 - H.sanct.x0, h: H.aisleY - WALL };
    assert.equal(Zs.length, 8, `${tag}: the 8 places drawn`);
    const L = Zs.filter(Z => Z.x + Z.w <= H.sides.L.x1 && Z.x >= H.sides.L.x0), Rt = Zs.filter(Z => Z.x >= H.sides.R.x0 && Z.x + Z.w <= H.sides.R.x1);
    assert.deepEqual([L.length, Rt.length], [4, 4], `${tag}: 4 cells each side`);
    assert.deepEqual(L.sort((p, q) => p.y - q.y).map(Z => Z.id), ['r0', 'r1', 'r2', 'r3'], `${tag}: rule order down the left`);
    assert.deepEqual(Rt.sort((p, q) => p.y - q.y).map(Z => Z.id), ['hors', 'r4', 'r5', 'r6'], `${tag}: Hors zones heading the right`);
    for (const Z of Zs) {
      assert.ok(!overlap(Z, S), `${tag}: ${Z.id} clear of the Sanctum`);
      assert.ok(Z.y + Z.h <= H.aisleY, `${tag}: ${Z.id} above the bottom aisle`);
      for (const W of Zs) if (W !== Z) assert.ok(!overlap(Z, W), `${tag}: ${Z.id} and ${W.id} overlap`);
      for (const b of P.blocks.filter(b => (b.room ?? 'hors') === Z.id && !b.temp)) assert.ok(inside(b, Z), `${tag}: ${b.name} inside ${Z.id}`);
      const C = P.computers.get(Z.id), left = Z.x < H.entry.x;
      assert.ok(C?.length >= 3, `${tag}: ${Z.id} has its computer`);
      assert.ok(C.every((c, k) => !k || (c.x === C[0].x && c.y === C[k - 1].y + 14)), `${tag}: ${Z.id} its queue a line under it, 14 px apart`);
      const foot = Z.y + Z.h - ROOM_NAME_BAND; // the room's name lies under it (3D)
      assert.ok(C.length === 3 || (C.at(-1).y <= foot && C.at(-1).y + 14 > foot), `${tag}: ${Z.id} its queue down to its name's band, never into it (${C.at(-1).y}, ${foot})`);
      // the room computer's art (scene.js computerAt: 16 x 12 over its first spot, foot 1 px above it) inside the room, 2 px in
      const cog = { x: C[0].x - 8, y: C[0].y - 13, w: 16, h: 12 };
      assert.ok(cog.x >= Z.x + 1 && cog.x + cog.w <= Z.x + Z.w - 1 && cog.y >= Z.y + 2, `${tag}: ${Z.id} computer art inside its room`);
      for (const c of C) {
        assert.ok(c.x > Z.x && c.x < Z.x + Z.w && c.y > Z.y && c.y < Z.y + Z.h, `${tag}: ${Z.id} computer in its cell`);
        assert.ok(left ? c.x > Z.x + Z.w / 2 : c.x < Z.x + Z.w / 2, `${tag}: ${Z.id} computer on its Sanctum side`);
        for (const b of P.blocks) assert.ok(!(c.x > b.x && c.x < b.x + b.w && c.y > b.y && c.y < b.y + b.h), `${tag}: ${Z.id} computer clear of ${b.name}`);
      }
    }
    assert.equal(P.overflow, 0, `${tag}: no overflow (Review 1)`);
  }
  // Review 2: a room with more desks than its cell holds grows down; its side's next room starts below it, the other side unchanged
  const base = planLayout(null, sessions, 0, {}, SCENE, layoutDepartments, R);
  const busy = sessions.concat(Array.from({ length: 7 }, (_, i) => d(`x${i}`, 1, 'r1')));
  const P = planLayout(null, busy, 0, {}, SCENE, layoutDepartments, R), H = hallOf(P.bays);
  const zs = (Q, HH) => Object.fromEntries(zonesOf(Q.blocks, HH).map(Z => [Z.id, Z])), Z0 = zs(base, hallOf(base.bays)), Z1 = zs(P, H);
  assert.ok(Z1.r1.h > Z0.r1.h, 'r1 grows');
  assert.ok(Z1.r2.y >= Z1.r1.y + Z1.r1.h, 'r2 below it');
  for (const k of ['hors', 'r4', 'r5']) assert.ok(Z1[k].y <= Z0[k].y + (H.h - hallOf(base.bays).h) && Z1[k].x === Z0[k].x, `${k} on the other side keeps its column`);
  for (const b of P.blocks.filter(b => b.room === 'r1')) assert.ok(inside(b, Z1.r1), `${b.name} inside r1`);
  assert.equal(P.overflow, 0);
  // Review 5: the break-out room fenced under the right side's last room
  const T = planLayout(null, sessions.concat(d('t', 2, null, true)), 0, {}, SCENE, layoutDepartments, R), HT = hallOf(T.bays);
  const ZT = zonesOf(T.blocks, HT), temp = ZT.find(Z => Z.kind === 'temp'), r6 = ZT.find(Z => Z.id === 'r6');
  assert.ok(temp && temp.gates.length > 0, 'the break-out room fenced, gated');
  assert.ok(temp.x >= HT.sides.R.x0 && temp.y >= r6.y + r6.h - 2, 'under the right side\'s last room');
}

// The mirror hall's walks (Task 5): from a seat in every place to the queue and back, and from the entry: never through
// another room's cell, into the Sanctum only from the own side's corridor, no diagonal leg.
{
  const R = Array.from({ length: 7 }, (_, i) => ({ id: `r${i}`, name: `R${i}`, pattern: `**/r${i}/**`, color: '#123456' }));
  const d = (name, n, room) => ({ name, color: '#fff', ids: ids(name, n), ...(room && { room }) });
  const sessions = R.map((r, i) => d(`d${i}`, 2, r.id)).concat(d('h', 2));
  const P = planLayout(null, sessions, 0, {}, SCENE, layoutDepartments, R), H = hallOf(P.bays);
  const Zs = zonesOf(P.blocks, H).filter(Z => Z.kind === 'room');
  const walk = (a, path) => {
    const pts = [a];
    for (const q of path) {
      const p = pts.at(-1);
      assert.ok(p.x === q.x || p.y === q.y, `diagonal leg ${p.x},${p.y} -> ${q.x},${q.y}`);
      const n = Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y));
      for (let i = 1; i <= n; i++) pts.push({ x: p.x + (q.x - p.x) * i / n, y: p.y + (q.y - p.y) * i / n });
    }
    return pts;
  };
  const strictIn = (p, Z) => p.x > Z.x + 1 && p.x < Z.x + Z.w - 1 && p.y > Z.y + 1 && p.y < Z.y + Z.h - 1;
  const check = (pts, own, tag) => {
    for (const p of pts) for (const Z of Zs) if (Z !== own) assert.ok(!strictIn(p, Z), `${tag}: crosses ${Z.id} at ${p.x},${p.y}`);
    const cx = own.x < H.entry.x ? H.corridors[0] : H.corridors[1];
    for (let i = 1; i < pts.length; i++) if (roomOf(pts[i], H) === 'sanct' && roomOf(pts[i - 1], H) !== 'sanct')
      assert.ok(Math.abs(pts[i - 1].x - cx) <= SANCT_W / 2 + 6 && (cx < H.entry.x ? pts[i].x <= H.sanct.x0 + 1 : pts[i].x >= H.sanct.x1 - 1), `${tag}: enters the Sanctum from its own side (${pts[i].x},${pts[i].y})`);
    for (let i = 1; i < pts.length; i++) if ((roomOf(pts[i], H) === 'sanct') !== (roomOf(pts[i - 1], H) === 'sanct') && pts[i].y > WALL)
      assert.ok(H.lanes.some(l => Math.abs(l - pts[i].y) < 1), `${tag}: crosses the rail off a lane's opening (${pts[i].x},${pts[i].y})`);
  };
  for (const Z of Zs) {
    const b = P.blocks.find(b => (b.room ?? 'hors') === Z.id && !b.empty), id = P.desks.find(k => k.dept === b.name && k.id)?.id, seat = P.seats.get(id);
    for (const q of [H.queue[0], H.queue.at(-1)]) {
      check(walk(seat, route(seat, q, P.blocks, H)), Z, `${Z.id} -> queue`);
      check(walk(q, route(q, seat, P.blocks, H)), Z, `queue -> ${Z.id}`);
    }
    for (const pts of [walk(H.entry, route(H.entry, seat, P.blocks, H)), walk(seat, route(seat, H.entry, P.blocks, H))]) {
      for (const p of pts) for (const W of Zs) if (W !== Z) assert.ok(!strictIn(p, W), `entry <-> ${Z.id}: crosses ${W.id}`);
      const cx = Z.x < H.entry.x ? H.corridors[0] : H.corridors[1];
      assert.ok(pts.some(p => p.x === cx), `entry <-> ${Z.id}: by its side's corridor`);
    }
  }
}

// The mirror places: the first ceil(n / 2) rules down the left, Hors zones heading the right, then the other rules.
{
  const ids7 = ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6'];
  assert.deepEqual(mirrorPlaces(ids7), [{ key: 'r0', side: 'L', row: 0 }, { key: 'r1', side: 'L', row: 1 }, { key: 'r2', side: 'L', row: 2 },
    { key: 'r3', side: 'L', row: 3 }, { key: 'hors', side: 'R', row: 0 }, { key: 'r4', side: 'R', row: 1 }, { key: 'r5', side: 'R', row: 2 },
    { key: 'r6', side: 'R', row: 3 }]);
  assert.deepEqual(mirrorPlaces([]), [{ key: 'hors', side: 'R', row: 0 }]);
  for (let n = 1; n <= 8; n++) {
    const ids = Array.from({ length: n }, (_, i) => `r${i}`), P = mirrorPlaces(ids), count = s => P.filter(p => p.side === s).length;
    assert.deepEqual(P.map(p => p.key).sort(), ids.concat('hors').sort(), `${n}: every rule once, Hors zones once`);
    assert.deepEqual(P.find(p => p.key === 'hors'), { key: 'hors', side: 'R', row: 0 }, `${n}: Hors zones heads the right`);
    assert.ok(Math.abs(count('L') - count('R')) <= 1, `${n}: balanced`);
  }
}

// The mirror hall's walks to the bottom aisle (final review): the gate, the braziers' spots and the Watchman's post lie under
// the Sanctum; a desk's walk there keeps to its side's corridor then the aisle, never through the Sanctum nor past
// its target and back; from a queue slot, out by the Sanctum's open bottom.
{
  const R = Array.from({ length: 7 }, (_, i) => ({ id: `r${i}`, name: `R${i}`, pattern: `**/r${i}/**`, color: '#123456' }));
  const d = (name, n, room) => ({ name, color: '#fff', ids: ids(name, n), ...(room && { room }) });
  const P = planLayout(null, R.map((r, i) => d(`d${i}`, 3, r.id)).concat(d('h', 3)), 0, {}, SCENE, layoutDepartments, R), H = hallOf(P.bays);
  const low = [H.entry, { x: H.entry.x - 23, y: H.aisleY }, { x: H.entry.x + 23, y: H.aisleY }, { x: H.entry.x + 36, y: H.entry.y - 6 }];
  const pts = (a, path) => { const out = [a]; for (const q of path) { const p = out.at(-1), n = Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)); assert.ok(p.x === q.x || p.y === q.y, 'diagonal'); for (let i = 1; i <= n; i++) out.push({ x: p.x + (q.x - p.x) * i / n, y: p.y + (q.y - p.y) * i / n }); } return out; };
  for (const [id, seat] of P.seats) for (const q of low) for (const [a, b] of [[seat, q], [q, seat]]) {
    const w = pts(a, route(a, b, P.blocks, H)), tag = `${id} ${a === seat ? '->' : '<-'} ${q.x},${q.y}`;
    assert.ok(!w.some(p => roomOf(p, H) === 'sanct'), `${tag}: through the Sanctum`);
    const xs = w.filter(p => p.y >= H.aisleY).map(p => p.x), dir = Math.sign(xs.at(-1) - xs[0]);
    assert.ok(xs.every((x, i) => !i || (x - xs[i - 1]) * dir >= 0), `${tag}: past its target and back along the aisle`);
    assert.deepEqual(w.at(-1), { x: b.x, y: b.y }, tag);
  }
  for (const slot of [H.queue[0], H.queue.at(-1)]) for (const [a, b] of [[slot, H.entry], [H.entry, slot]]) {
    const w = pts(a, route(a, b, P.blocks, H));
    assert.ok(w.every(p => p.x >= H.sanct.x0 && p.x <= H.sanct.x1), 'queue <-> gate: by the Sanctum\'s open bottom, never out to a corridor');
  }
}

// The mirror hall's props: none under a queue slot, nor in the Sanctum but its own furniture round the Magos's desk.
for (const size of [SCENE, { w: 700, h: 500 }, { w: 900, h: 700 }]) {
  const H = hallOf(0, size), { props } = propsOf(H);
  for (const [name, x, y] of props) {
    const m = MAPS[name], w = m[0].length / RES, h = m.length / RES;
    for (const q of H.queue) assert.ok(!(q.x > x - 2 && q.x < x + w + 2 && q.y > y && q.y < y + h + 4), `${size.w}x${size.h}: ${name} at ${x},${y} under queue slot ${q.x},${q.y}`);
    if (y > WALL && y + h < H.aisleY - 30) assert.ok(x + w <= H.sanct.x0 || x >= H.sanct.x1 || y + h < H.magos.y + 60, `${size.w}x${size.h}: ${name} at ${x},${y} in the Sanctum's line`);
  }
}


// ---- behaviour: a shell at the room's computer, a nap at the desk (actors.js) ----
// The mirror hall (personal fork): a shell runs at its room's computer, a nap at its own desk.
const R = [{ id: 'rA', name: 'A', pattern: '**', color: '#aa0000' }, { id: 'rB', name: 'B', pattern: '**', color: '#00bb00' }];
const depts = [{ name: 'Ad', color: '#fff', ids: ids('Ad', 3), room: 'rA' }, { name: 'Bd', color: '#fff', ids: ids('Bd', 1), room: 'rB' },
  { name: 'out', color: '#fff', ids: ids('out', 1), temp: true }, { name: 'h', color: '#fff', ids: ids('h', 1) }];
const P = planLayout(null, depts, 0, {}, SCENE, layoutDepartments, R), H = hallOf(P.bays);
const now = Date.now(), napped = now - (settings.napMin + 1) * 60_000;
const sess = (id, dept, status, extra) => ({ id, dept, status, sinceMs: now, context: null, ...extra });
const roster = [sess('Ad-0', 'Ad', 'shell'), sess('Ad-1', 'Ad', 'busy'), sess('Ad-2', 'Ad', 'shell'), sess('Bd-0', 'Bd', 'shell'),
  sess('out-0', 'out', 'shell', { temp: true }), sess('h-0', 'h', 'idle', { sinceMs: napped })];
const c = new Cast();
assert.equal(c.napping(roster, H.refectory, now).size, 0, 'no bench on the mirror hall: nobody leaves their desk to nap');
c.sync(roster, P.seats, () => '#fff', P.consoleSeats, P.blocks, H, P.computers);
const dest = id => c.actors.get(id).target;
const A = P.computers.get('rA'), B = P.computers.get('rB');
assert.deepEqual([dest('Ad-0'), dest('Ad-2')].map(d => [d.x, d.y, d.pose]), [[A[0].x, A[0].y, 'cog'], [A[1].x, A[1].y, 'cog']], 'room A\'s shells at A\'s computer');
assert.deepEqual([dest('Bd-0').x, dest('Bd-0').y, dest('Bd-0').pose], [B[0].x, B[0].y, 'cog'], 'room B\'s shell at B\'s');
assert.deepEqual([dest('out-0').x, dest('out-0').y, dest('out-0').pose], [P.seats.get('out-0').x, P.seats.get('out-0').y, 'desk'], 'the break-out room runs its shells at its desk');
assert.deepEqual([dest('h-0').x, dest('h-0').y, dest('h-0').pose], [P.seats.get('h-0').x, P.seats.get('h-0').y, 'desk'], 'a napper keeps its desk');
// a Hors zones shell goes to Hors zones' computer
c.sync(roster.map(s => (s.id === 'h-0' ? { ...s, status: 'shell' } : s)), P.seats, () => '#fff', P.consoleSeats, P.blocks, H, P.computers);
assert.deepEqual([dest('h-0').x, dest('h-0').y], [P.computers.get('hors')[0].x, P.computers.get('hors')[0].y]);
// six shells of one room: each on its own spot of the room's line (the computer, then its queue), none on another
{
  const six = [{ name: 'Ad', color: '#fff', ids: ids('Ad', 6), room: 'rA' }], P6 = planLayout(null, six, 0, {}, SCENE, layoutDepartments, [R[0]]), c6 = new Cast();
  const C = P6.computers.get('rA');
  assert.ok(C.length >= 6, `a tall room's line holds six (${C.length})`);
  c6.sync(ids('Ad', 6).map(id => sess(id, 'Ad', 'shell')), P6.seats, () => '#fff', P6.consoleSeats, P6.blocks, hallOf(P6.bays), P6.computers);
  const at = ids('Ad', 6).map(id => c6.actors.get(id).target).map(d => `${d.x},${d.y}`);
  assert.equal(new Set(at).size, 6, `six shells, six spots (${at.join(' ')})`);
  assert.deepEqual(at, C.slice(0, 6).map(q => `${q.x},${q.y}`), "in the line's order");
}
// a room's name (3D: its cell's bottom corner on the Sanctum side, layout.js roomNameRect) clear of its blocks as the room fills, the
// last room of a side included (it runs down to the bottom aisle): a room grows a row only when a block would cover its
// name, and one that no longer fits overflows, so planLayout grows the hall
{
  const named = ['rA', 'rX', 'rB', 'rY'].map(id => ({ id, name: id === 'rB' ? 'Geneseed' : 'Administratum', pattern: id, color: '#33aa55' })); // rA, rX west of the Sanctum, rB, rY east (after the Hors zones): rA and rB not their side's last
  setRooms(named);
  const in3d = f => { setDeep(true); try { return f(); } finally { setDeep(false); } }; // as app.js lays the 3D views out
  const covered = (L, H, is3d = false) => zonesOf(L.blocks, H).filter(Z => Z.kind === 'room' && roomName(Z.id)).flatMap(Z => {
    const [nx, ny, nw, nh] = roomNameRect(roomName(Z.id), Z.x, Z.y, Z.w, Z.h, is3d && Z.side === 'R');
    return L.blocks.filter(b => b.room === Z.id && !b.empty && b.x < nx + nw && nx < b.x + b.w && b.y < ny + nh && ny < b.y + b.h).map(b => `${b.name} over ${Z.id}'s name`);
  });
  let grew = 0;
  for (let n = 1; n <= 40; n++) {
    const s = [{ name: 'Ad', color: '#fff', ids: ids('Ad', n), room: 'rA' }, { name: 'Bc', color: '#fff', ids: ids('Bc', 6), room: 'rA' }, { name: 'Gs', color: '#fff', ids: ids('Gs', n), room: 'rB' }, { name: 'Xx', color: '#fff', ids: ids('Xx', 1), room: 'rX' }, { name: 'Yy', color: '#fff', ids: ids('Yy', 1), room: 'rY' }];
    const swap = { rA: 'rX', rX: 'rA', rB: 'rY', rY: 'rB' }, last = s.map(d => ({ ...d, room: swap[d.room] })); // the full rooms their side's last
    for (const [L, H, tag] of [s, last].flatMap((s, k) => [[layoutDepartments(s), hallOf(0), `raw ${k} ${n}`], [layoutDepartments(s, { bays: 1, size: { w: 900, h: 400 } }), hallOf(1, { w: 900, h: 400 }), `900x400 ${k} ${n}`],
      ...[planLayout(null, s, 0, {}, SCENE, layoutDepartments, named)].map(P => [P, hallOf(P.bays), `plan ${k} ${n}`])])) {
      if (tag.startsWith('plan') && L.bays) grew++;
      for (const Z of zonesOf(L.blocks, H).filter(Z => Z.kind === 'room')) assert.ok(Z.y + Z.h <= H.aisleY, `${tag}: ${Z.id} above the bottom aisle (${Z.y + Z.h} > ${H.aisleY})`);
      assert.deepEqual(covered(L, H), [], tag);
    }
    for (const d of [s, last]) in3d(() => { const P = planLayout(null, d, 0, {}, SCENE, layoutDepartments, named); assert.deepEqual(covered(P, hallOf(P.bays), true), [], `3D ${n}`); });
  }
  assert.ok(grew > 0, 'the hall grew for a full room at least once');
  // the 3D views (deep): the flat hall's rooms, columns and bays on taller rows; each room's floor holds its rugs with their
  // desks and consoles, room to spare between two consoles, its name under them and clear of every room's computers
  in3d(() => {
    const s = named.map((r, i) => ({ name: `N${i}`, color: '#fff', ids: ids(`N${i}`, 1 + i), helpers: Array.from({ length: 4 }, (_, k) => `N${i}|${k}`), room: r.id }));
    const P = planLayout(null, s, 0, {}, SCENE, layoutDepartments, named), H = hallOf(P.bays);
    setDeep(false); const F = planLayout(null, s, 0, {}, SCENE, layoutDepartments, named), FH = hallOf(F.bays); setDeep(true);
    assert.deepEqual([P.bays, P.overflow, H.rows, P.blocks.map(b => [b.name, b.x, b.w])], [F.bays, F.overflow, FH.rows, F.blocks.map(b => [b.name, b.x, b.w])], 'the flat hall, on taller rows');
    assert.ok(H.h > FH.h && P.consoles.length === 16, 'a deeper hall, every helper at a console');
    assert.deepEqual(covered(P, H, true), [], 'its name under its blocks');
    const cells = zonesOf(P.blocks, H).filter(Z => Z.kind === 'room');
    for (const b of P.blocks.filter(b => !b.empty)) {
      const Z = cells.find(Z => Z.id === b.room), within = (o, w, h, tag) => assert.ok(o.x >= b.x && o.x + w <= b.x + b.w && o.y >= b.y + 2 && o.y + h <= b.y + b.h - 2, `${b.name}: ${tag} on its rug`);
      assert.ok(b.y >= Z.y && b.y + b.h <= Z.y + Z.h && b.x >= Z.x && b.x + b.w <= Z.x + Z.w, `${b.name}'s rug inside ${Z.id}`);
      for (const d of P.desks.filter(d => d.dept === b.name)) within(d, 32, 30, 'its desk and scribe');
      const cs = P.consoles.filter(c => c.dept === b.name); for (const c of cs) within(c, 14, 22, 'its console and helper');
      const ys = [...new Set(cs.map(c => c.y))]; assert.equal(Math.abs(ys[1] - ys[0]), 22 + DEEP.gap, 'more room between two rows of consoles');
    }
    for (const Z of cells.filter(Z => roomName(Z.id))) {
      const [nx, ny, nw, nh] = roomNameRect(roomName(Z.id), Z.x, Z.y, Z.w, Z.h, Z.side === 'R');
      for (const C of [...P.computers.values()].flat()) assert.ok(C.x < nx || C.x > nx + nw || C.y < ny || C.y > ny + nh, `${Z.id}'s name clear of the computers' queues`);
    }
    const ends = [...P.seats.values(), ...[...P.computers.values()].flat(), H.entry, H.magos];
    for (const a of ends) for (const b of ends) if (a !== b) { let p = a; for (const q of route(a, b, P.blocks, H)) { if (q.y === p.y) for (const d of P.desks) assert.ok(p.y <= d.y || p.y >= d.y + 16 || Math.max(p.x, q.x) <= d.x || Math.min(p.x, q.x) >= d.x + 32, 'no walk through a desk'); p = q; } }
  });
  // never larger than it needs: eight rooms of one scribe each (long names) hold in the smallest hall, no row added
  const eight = Array.from({ length: 7 }, (_, i) => ({ id: `q${i}`, name: 'Administratum', pattern: `q${i}`, color: '#33aa55' }));
  setRooms(eight);
  const P8 = planLayout(null, eight.map((r, i) => ({ name: `D${i}`, color: '#fff', ids: ids(`D${i}`, 1), room: r.id })), 0, {}, SCENE, layoutDepartments, eight);
  assert.equal(P8.bays ?? 0, 0, 'one-scribe rooms: the hall does not grow');
  assert.deepEqual(covered(P8, hallOf(0)), [], 'and no name covered');
  setRooms([]);
}
// the rooms plan's rows: a department's plaque (its block's bottom 11 px, overlay.js) lies under its seated scribes, never over them
{
  const many = [{ name: 'Ad', color: '#fff', ids: ids('Ad', 9), room: 'rA' }, { name: 'h', color: '#fff', ids: ids('h', 6) }];
  const P9 = planLayout(null, many, 0, {}, SCENE, layoutDepartments, [R[0]]);
  for (const b of P9.blocks.filter(b => !b.empty)) for (const [id, s] of P9.seats) {
    if (s.x < b.x || s.x > b.x + b.w || s.y < b.y || s.y > b.y + b.h) continue;
    const row = Math.floor((s.y - b.y) / P9.blocks[0].rowH);
    if (row === Math.floor((b.h - 1) / P9.blocks[0].rowH)) assert.ok(s.y <= b.y + b.h - 11, `${b.name}: ${id} seated over its plaque (${s.y} > ${b.y + b.h - 11})`);
  }
}
// walkers side by side, never inside one another (actors.js spread): two set off from one spot on one way
{
  const w = new Cast();
  w.hall = hallOf(0);
  const end = { a: 156, b: 164 }, way = id => [{ x: 160, y: 200 }, { x: 160, y: 130 }, { x: end[id], y: 120 }]; // one way, two desks
  for (const id of ['a', 'b']) w.actors.set(id, { id, x: 60, y: 200, path: way(id), target: { x: end[id], y: 120, pose: 'desk' }, destKey: '', dir: 'right', t: 0, pose: 'walk', leaving: false });
  const A = w.actors.get('a'), B = w.actors.get('b');
  let near = Infinity, frames = 0;
  for (let k = 0; k < 400 && (A.path.length || B.path.length); k++) {
    w.update(1 / 60); frames++;
    if (A.path.length && B.path.length && k > 30) near = Math.min(near, Math.hypot(A.x - B.x, A.y - B.y));
  }
  assert.ok(near >= SEP - 1.5, `two walkers on one way keep about SEP apart once under way, a corner too (${near.toFixed(2)})`);
  assert.deepEqual([A.x, A.y, B.x, B.y], [156, 120, 164, 120], 'each still ends on its own spot');
  assert.ok(frames < 400, 'and both get there');
}
// six walkers leaving one spot together: apart once under way, none twitching back and forth; none pushed in the strip
{
  const w = new Cast();
  w.hall = hallOf(0);
  const ids6 = ['a', 'b', 'c', 'd', 'e', 'f'], end = id => 130 + 8 * ids6.indexOf(id);
  for (const id of ids6) w.actors.set(id, { id, x: 60, y: 200, path: [{ x: 160, y: 200 }, { x: 160, y: 130 }, { x: end(id), y: 120 }], target: { x: end(id), y: 120, pose: 'desk' }, destKey: '', dir: 'right', t: 0, pose: 'walk', leaving: false });
  const all = () => ids6.map(id => w.actors.get(id));
  let near = Infinity, corner = Infinity, turns = 0;
  const prev = new Map();
  for (let k = 0; k < 120; k++) {
    w.update(1 / 60);
    const A = all(), straight = (k >= 20 && k <= 45) || k >= 100; // along a leg; nearing, rounding and leaving the corner (k 46..99) apart
    if (k >= 20) for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const d = Math.hypot(A[i].x - A[j].x, A[i].y - A[j].y); if (straight) near = Math.min(near, d); else corner = Math.min(corner, d); }
    // twitching: a walker's sideways step (y on the east leg, x on the north one) changing direction from one frame to the next
    for (const a of A) { const q = k <= 45 ? a.y : a.x, p = prev.get(a.id), d = p ? q - p.q : 0; if (straight && p && d * p.d < -1e-9 && Math.abs(d) > 0.05) turns++; prev.set(a.id, { q, d }); }
  }
  assert.ok(near >= SEP - 1.5, `six walkers along a leg keep apart (${near.toFixed(2)})`);
  assert.ok(corner >= 3, `and round a corner never more than half inside one another (${corner.toFixed(2)})`);
  assert.ok(turns <= 6, `and walk on without twitching (${turns} reversals)`);
  const st = new Cast();
  st.hall = stripOf(800);
  for (const id of ['a', 'b']) st.actors.set(id, { id, x: 60, y: st.hall.h - 10, path: [{ x: 300, y: st.hall.h - 10 }], target: { x: 300, y: st.hall.h - 10, pose: 'desk' }, destKey: '', dir: 'right', t: 0, pose: 'walk', leaving: false });
  st.update(1 / 60);
  assert.ok([...st.actors.values()].every(a => a.y === st.hall.h - 10), 'the strip: walkers keep their floor line');
}
// the strip keeps its benches
assert.deepEqual([...new Cast().napping([sess('n', 'a', 'idle', { sinceMs: napped })], stripOf(800).refectory, now)], ['n'], 'strip: napping still on a bench');

// resized: a hall actor stays on its side, a Sanctum actor keeps its slot
{
  const W = { w: 760, h: SCENE.h }, H1 = hallOf(0, W), cast = new Cast();
  cast.hall = H;
  const left = { id: 'l', x: H.sides.L.x1 - 4, y: 120 }, right = { id: 'r', x: H.sides.R.x0 + 4, y: 120 }, q = { id: 'q', ...H.queue[2] };
  for (const a of [left, right, q]) cast.actors.set(a.id, a);
  cast.resized(H, H1);
  assert.ok(left.x >= H1.sides.L.x0 && left.x <= H1.corridors[0], 'left stays left');
  assert.ok(right.x >= H1.corridors[1] && right.x <= H1.sides.R.x1, 'right stays right');
  assert.deepEqual([q.x, q.y], [H1.queue[2].x, H1.queue[2].y], 'its queue slot');
  assert.equal(roomOf(q, H1), 'sanct');
}

// ---- the sleep tag (overlay.js): only in the rooms plan ----
// The sleep tag (Review 4): past napMin idle, '💤 N min' in whole minutes; nothing busy, asking, backgrounded or under napMin.
{

  const napMin = settings.napMin, q = questions.on;
  settings.napMin = 10; questions.on = true;
  const now = 10 ** 13, a = (min, s = {}) => ({ id: 'x', pose: 'desk', s: { status: 'idle', sinceMs: now - min * 60_000, ...s } });
  assert.equal(sleepText(a(9), now), '');
  assert.equal(sleepText(a(12.5), now), '💤 12 min');
  assert.equal(sleepText(a(12.5, { status: 'busy' }), now), '');
  assert.equal(sleepText(a(12.5, { question: 'ok?' }), now), '');
  assert.equal(sleepText(a(12.5, { background: true }), now), '');
  assert.equal(sleepText({ ...a(12.5), pose: 'walk' }, now), '', 'gone the tick it gets up');
  assert.equal(sleepText({ ...a(12.5), h: {} }, now), '', 'adepts never sleep');
  settings.napMin = napMin; questions.on = q;
}
{
  const now = 10 ** 13, a = { id: 'x', pose: 'desk', s: { status: 'idle', sinceMs: now - 600 * 60_000 } };
  assert.ok(asleep(a, now));
  setHallPlan('open');
  assert.ok(!asleep(a, now) && sleepText(a, now) === '', 'open space: a scribe at its desk is never a tagged sleeper (it naps on a bench)');
  setHallPlan('rooms');
}
// a department's plaque may run past its block: to the next block on its row, else to its room's edge
{
  const { plaqueRoom } = await import('./overlay.js');
  const zone = { x: 10, y: 80, w: 200, h: 58 }, a = { x: 13, y: 80, w: 50, h: 56, zone }, b = { x: 67, y: 80, w: 50, h: 56, zone }, c = { x: 13, y: 144, w: 50, h: 56, zone };
  assert.equal(plaqueRoom(a, [a, b, c]), b.x - 4 - (a.x + 2), 'up to the next block on its row');
  assert.equal(plaqueRoom(b, [a, b, c]), zone.x + zone.w - 2 - (b.x + 2), 'the last on its row: up to the cell\'s edge');
  assert.equal(plaqueRoom(c, [a, b, c]), zone.x + zone.w - 2 - (c.x + 2), 'alone on its row');
  assert.ok(plaqueRoom(a, [a, b, c]) >= a.w - 4, 'never narrower than its block');
}
// no floor channel in the rooms plan: nothing runs through a room (flat props, 39° plan)
{
  const { roomPlan } = await import('./isohall.js');
  for (const size of [SCENE, { w: 760, h: 520 }]) {
    assert.deepEqual(propsOf(hallOf(0, size)).channels, [], 'no vertical channel');
    assert.ok(!roomPlan(hallOf(0, size)).surfaces.some(s => s.name === 'channel'), '39°: no channel strip');
  }
  setHallPlan('open');
  assert.ok(propsOf(hallOf(0)).channels.length && roomPlan(hallOf(0)).surfaces.some(s => s.name === 'channel'), 'the open space keeps its channels');
}
setHallPlan('open');
console.log('hallplan ok');
