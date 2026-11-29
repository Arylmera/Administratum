import assert from 'node:assert/strict';
import { layoutDepartments, planLayout, zonesOf, zoneSequence, DESK_GRACE_MS, DEPT_GRACE_MS, SHRINK_MS, MAX_BAYS, BAY_H, hallOf, route, phaseOf, lightLevel, QUEUE_SLOTS, DOOR_OUT, DOOR_IN, AISLE_Y, HALL, ENTRY, REF_OUT, REF_IN, RECAFF_SPOT, REFECTORY_SPOTS, COG_SPOTS, SCENE, MAX_W, roomOf, WALL, WALL_DY, WING_W, WING_X, WING_CX, WING_DIV, wingZones, SLOT_H, scribeSpots, mainSpots } from './layout.js';
import { setHallPlan, setHallMailbox } from './hallplan.js';
import { layoutStrip, stripOf, FLOOR } from './strip.js';
import { layoutColumn, columnOf, COL_W } from './column.js';
import { LAMP_SIZE, MAIN_SIZE } from './cilamp.js';
import { propsOf, WIN_Y, wallArt } from './scene.js';
import { MAPS, RES, ART } from './sprites.js';
import { setTheme, THEMES } from './theme.js';
import { loadAllArt } from './sprites.js';
await loadAllArt(); // sprites.js loads the active theme's art only: these tests visit every world

const ids = (p, n) => Array.from({ length: n }, (_, i) => `${p}-${i}`);

// one department of six: two rows, six distinct desks, block inside the hall
let L = layoutDepartments([{ name: 'Terra', color: '#d9a84e', ids: ids('t', 6) }]);
assert.equal(L.desks.length, 6);
assert.equal(new Set(L.desks.map(d => `${d.x},${d.y}`)).size, 6);
assert.equal(L.blocks[0].h, 2 * 64 - 8);
assert.equal(L.overflow, 0);
assert.deepEqual(L.seats.get('t-0'), { x: L.desks[0].x + 16, y: L.desks[0].y + 30 });

// many departments overflow instead of drawing outside the hall
L = layoutDepartments(ids('d', 12).map(n => ({ name: n, color: '#ffffff', ids: [n] })));
assert.ok(L.overflow > 0);
for (const b of L.blocks) assert.ok(b.y + b.h <= HALL.y1 && b.x + b.w <= HALL.x1 + 1);
assert.equal(L.desks.length + L.overflow, 12);

// five helpers in one department: two extra desk-sized slots, five consoles clear of the desks
L = layoutDepartments([{ name: 'Terra', color: '#d9a84e', ids: ids('t', 3), helpers: ids('h', 5) }]);
assert.equal(L.consoles.length, 5);
assert.equal(L.consoleSeats.size, 5);
assert.equal(L.blocks[0].w, 4 * 48 + 2);
assert.equal(L.blocks[0].h, 2 * 64 - 8);
assert.equal(new Set(L.consoles.map(c => `${c.x},${c.y}`)).size, 5);
const hit = (a, aw, ah, b, bw, bh) => a.x < b.x + bw && b.x < a.x + aw && a.y < b.y + bh && b.y < a.y + ah;
for (const c of L.consoles) {
  for (const d of L.desks) assert.ok(!hit(c, 14, 10, d, 32, 21), `console ${c.id} overlaps desk ${d.id}`);
  const b = L.blocks[0];
  assert.ok(c.x >= b.x && c.x + 14 <= b.x + b.w && c.y >= b.y && L.consoleSeats.get(c.id).y <= b.y + b.h);
}
assert.deepEqual({ ...L.consoleSeats.get('h-0'), via: undefined }, { x: L.consoles[0].x + 7, y: L.consoles[0].y + 22, via: undefined });
// two-row departments: scribes and adepts walk to and from every seat without crossing a console or a desk
// (upper consoles step into the column gap, first-row seats use the lane between the rows)
for (const D of [L, layoutDepartments([{ name: 'T', color: '#fff', ids: ids('t', 6) }])]) {
  const solid = D.consoles.map(c => [c, 14, 10]).concat(D.desks.map(d => [d, 32, 21]));
  for (const seat of [...D.consoleSeats.values(), ...D.seats.values()]) for (const e of [ENTRY, QUEUE_SLOTS[0], COG_SPOTS[2]]) for (const [a, b] of [[seat, e], [e, seat]]) {
    const rt = [a].concat(route(a, b, D.blocks));
    rt.slice(1).forEach((q, i) => {
      const p = rt[i], x0 = Math.min(p.x, q.x), y0 = Math.min(p.y, q.y);
      for (const [o, w, h] of solid) assert.ok(!(x0 < o.x + w && Math.max(p.x, q.x) > o.x && y0 < o.y + h && Math.max(p.y, q.y) > o.y), `leg ${JSON.stringify([p, q])} crosses ${o.id}`);
    });
  }
}
// a freed console (null) keeps the others in place
const L2 = layoutDepartments([{ name: 'Terra', color: '#d9a84e', ids: ids('t', 3), helpers: [null, 'h-1', 'h-2', 'h-3', 'h-4'] }]);
assert.equal(L2.consoles.length, 4);
assert.deepEqual(L2.consoleSeats.get('h-4'), L.consoleSeats.get('h-4'));
// departments without helpers are unchanged
assert.equal(layoutDepartments([{ name: 'T', color: '#fff', ids: ids('t', 6) }]).consoles.length, 0);

// stable seating (planLayout): departures leave empty desks, arrivals reuse them, the grace period compacts
{
  const at = P => new Map(P.desks.map(d => [d.key, `${d.x},${d.y}`]));
  const D = (a, b, c) => [{ name: 'A', color: '#fff', ids: a }, { name: 'B', color: '#fff', ids: b }, ...(c ? [{ name: 'C', color: '#fff', ids: c }] : [])];
  let P = planLayout(null, D(['a0', 'a1', 'a2'], ['b0', 'b1']), 0);
  const before = at(P), keyA1 = P.desks.find(d => d.id === 'a1').key;
  P = planLayout(P, D(['a0', 'a2'], ['b0', 'b1']), 1000);
  assert.deepEqual(at(P), before, 'a departure moves no desk');
  assert.equal(P.desks.find(d => d.key === keyA1).id, null);
  assert.equal(P.desks.find(d => d.key === keyA1).was, 'a1');
  assert.ok(!P.seats.has('a1'));
  P = planLayout(P, D(['a0', 'a2', 'a9'], ['b0', 'b1']), 2000);
  assert.deepEqual(at(P), before, 'an arrival reuses the empty desk');
  assert.equal(P.desks.find(d => d.key === keyA1).id, 'a9');
  // a new department appends without moving the existing blocks when it fits
  const blocks = P.blocks.map(b => `${b.name}:${b.x},${b.y},${b.w},${b.h}`);
  P = planLayout(P, D(['a0', 'a2', 'a9'], ['b0', 'b1'], ['c0']), 3000);
  assert.deepEqual(P.blocks.slice(0, 2).map(b => `${b.name}:${b.x},${b.y},${b.w},${b.h}`), blocks);
  assert.equal(P.blocks[2].name, 'C');
  assert.deepEqual(new Map([...at(P)].filter(([k]) => before.has(k))), before);
  // b0 leaves; after DESK_GRACE_MS its desk goes and b1 compacts into the first slot
  P = planLayout(P, D(['a0', 'a2', 'a9'], ['b1'], ['c0']), 4000);
  const b0x = P.desks.find(d => d.was === 'b0').x;
  P = planLayout(P, D(['a0', 'a2', 'a9'], ['b1'], ['c0']), 4000 + DESK_GRACE_MS - 1);
  assert.equal(P.desks.filter(d => d.dept === 'B').length, 2);
  P = planLayout(P, D(['a0', 'a2', 'a9'], ['b1'], ['c0']), 4000 + DESK_GRACE_MS);
  assert.deepEqual(P.desks.filter(d => d.dept === 'B').map(d => [d.id, d.x]), [['b1', b0x]]);
  // a department with nobody left keeps its block until DEPT_GRACE_MS
  P = planLayout(P, D(['a0', 'a2', 'a9'], [], ['c0']), 10_000_000);
  assert.ok(P.blocks.some(b => b.name === 'B'));
  P = planLayout(P, D(['a0', 'a2', 'a9'], [], ['c0']), 10_000_000 + DEPT_GRACE_MS);
  assert.deepEqual(P.blocks.map(b => b.name), ['A', 'C']);
  // dozing in the refectorium releases the desk; a waking scribe takes its own desk back if still free, else any free one
  const N = a => [{ name: 'A', color: '#fff', ids: a }];
  P = planLayout(null, N(['a0', 'a1', 'a2']), 0);
  const deskOf = (P, id) => P.desks.find(d => d.id === id)?.key, k0 = deskOf(P, 'a0'), k1 = deskOf(P, 'a1');
  P = planLayout(P, N(['a2']), 1000); // a0 and a1 doze
  assert.ok(!P.seats.has('a0') && P.desks.length === 3);
  P = planLayout(P, N(['a2', 'a9']), 2000); // a newcomer takes the first free desk
  assert.equal(deskOf(P, 'a9'), k0);
  P = planLayout(P, N(['a2', 'a9', 'a1']), 3000); // a1 wakes: its own desk
  assert.equal(deskOf(P, 'a1'), k1);
  P = planLayout(P, N(['a2', 'a9', 'a1', 'a0']), 4000); // a0 wakes, nothing free: a new desk
  assert.equal(P.desks.length, 4);
  assert.ok(P.seats.has('a0'));
  // spare console slots wait too: an adept finishing doesn't shrink the block
  const H = h => [{ name: 'A', color: '#fff', ids: ['a0'], helpers: h }];
  P = planLayout(null, H(['h0']), 0);
  P = planLayout(P, H([]), 1000);
  assert.equal(P.blocks[0].w, 2 * 48 + 2);
  P = planLayout(P, H([]), 1000 + DESK_GRACE_MS);
  assert.equal(P.blocks[0].w, 48 + 2);
  // capacity: empties waiting their grace are dropped at once rather than overflow a newcomer (in the largest hall)
  const many = k => ids('d', k).map(n => ({ name: n, color: '#fff', ids: [n] }));
  P = planLayout(null, many(60), 0);
  assert.equal(P.bays, MAX_BAYS);
  const fit = P.blocks.length;
  P = planLayout(P, many(fit).slice(1), 1000); // d-0 left: its block waits
  assert.equal(P.blocks.length, fit);
  P = planLayout(P, many(fit).slice(1).concat({ name: 'new', color: '#fff', ids: ['n'] }), 2000);
  assert.equal(P.overflow, 0);
  assert.ok(P.seats.has('n') && !P.blocks.some(b => b.name === 'd-0'));
}

// space: compact lecterns past capacity, then bays; hysteresis on the way back
{
  const dept = (name, n) => ({ name, color: '#fff', ids: ids(name, n) });
  const D = n => ['A', 'B'].map(name => dept(name, n));
  let P = planLayout(null, D(2), 0);
  assert.equal(P.level, 0);
  assert.ok(!P.compact && P.bays === 0 && !P.desks.some(d => d.compact));
  P = planLayout(P, D(5), 1000); // two blocks of five overflow the hall in full desks
  assert.ok(P.compact && P.bays === 0 && P.overflow === 0, 'compact first');
  assert.ok(P.desks.every(d => d.compact));
  // six lecterns per row, each 31 wide, seats centred on a 22-wide lectern
  const C = layoutDepartments([dept('T', 6)], { compact: true });
  assert.equal(C.blocks[0].w, 6 * 31 + 2);
  assert.equal(C.blocks[0].h, 64 - 8);
  assert.deepEqual(C.seats.get('T-0'), { x: C.desks[0].x + 11, y: C.desks[0].y + 30 });
  // hysteresis: back to 2 x 4 (fits full desks) does not flip back at once, nor while one more department wouldn't fit
  P = planLayout(P, D(4), 2000);
  assert.ok(P.compact, 'no flip right after');
  P = planLayout(P, D(4), 2000 + 10 * SHRINK_MS);
  assert.ok(P.compact, 'one more department would overflow full desks: stay compact');
  P = planLayout(P, D(2), 3_000_000);
  P = planLayout(P, D(2), 3_000_000 + DESK_GRACE_MS); // the freed desks go
  assert.ok(P.compact);
  P = planLayout(P, D(2), 3_000_000 + DESK_GRACE_MS + SHRINK_MS - 1);
  assert.ok(P.compact, 'roomy, but not for SHRINK_MS yet');
  P = planLayout(P, D(2), 3_000_000 + DESK_GRACE_MS + SHRINK_MS);
  assert.ok(!P.compact && P.level === 0, 'back to full desks');
  // a short dip in the middle restarts the wait
  P = planLayout(null, D(5), 0);
  P = planLayout(P, D(2), 1, { desk: 0 });
  P = planLayout(P, D(5), 2, { desk: 0 });
  P = planLayout(P, D(2), 3, { desk: 0 });
  P = planLayout(P, D(2), 3 + SHRINK_MS - 1, { desk: 0 });
  assert.ok(P.compact);
  P = planLayout(P, D(2), 3 + SHRINK_MS, { desk: 0 });
  assert.ok(!P.compact);

  // bays: compact still too full grows the hall downward; the aisle, gate and the hall's queue move with it
  const E = k => ids('e', k).map(name => dept(name, 5)); // a five-desk department fills a compact row with one gap
  P = planLayout(null, E(2), 0);
  assert.ok(P.compact && P.bays === 0);
  P = planLayout(P, E(3), 1000);
  assert.equal(P.bays, 1);
  assert.equal(P.overflow, 0);
  const H1 = hallOf(1);
  assert.equal(H1.h, SCENE.h + BAY_H);
  assert.ok(P.blocks.every(b => b.y + b.h <= H1.y1), 'blocks inside the grown hall');
  assert.ok(P.blocks.some(b => b.y + b.h > HALL.y1), 'the third row stands in the bay');
  assert.deepEqual(H1.entry, { x: ENTRY.x, y: ENTRY.y + BAY_H });
  assert.ok(H1.entry.y > H1.aisleY && H1.entry.y <= H1.h, 'the gate in the new bottom wall');
  assert.deepEqual(H1.queue.slice(0, 3), QUEUE_SLOTS.slice(0, 3), 'the sanctum queue stays');
  for (const q of H1.queue.slice(3)) assert.ok(q.y > H1.aisleY && q.y < H1.h && Math.abs(q.x - H1.entry.x) >= 36);
  // routes in the grown hall: axis-aligned, through no block but the seat's own, and ending where asked
  const seats = [...P.seats.values()];
  const cuts = (b, p, q) => Math.max(p.x, q.x) > b.x && Math.min(p.x, q.x) < b.x + b.w && Math.max(p.y, q.y) > b.y && Math.min(p.y, q.y) < b.y + b.h;
  const inside = (b, p) => p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h;
  for (const s of seats) for (const e of [H1.entry, ...H1.queue, COG_SPOTS[0], RECAFF_SPOT]) for (const [a, b] of [[s, e], [e, s]]) {
    const rt = [a].concat(route(a, b, P.blocks, H1));
    assert.deepEqual(rt.at(-1), { x: b.x, y: b.y });
    rt.slice(1).forEach((q, i) => {
      const p = rt[i];
      if (p.x <= REF_IN.x && q.x <= REF_IN.x) assert.ok(p.x === q.x || p.y === q.y, `diagonal ${JSON.stringify([p, q])}`);
      assert.ok(p.y <= H1.h && q.y <= H1.h);
      for (const blk of P.blocks) if (cuts(blk, p, q)) assert.ok(inside(blk, p) || inside(blk, q), `${JSON.stringify([p, q])} crosses ${blk.name}`);
    });
  }
  assert.equal(route(H1.entry, seats[0], P.blocks, H1)[0].x, H1.entry.x, 'newcomers walk straight up out of the gate');
  // the bay goes again once compact without it holds one more department, after SHRINK_MS
  // (a newcomer's lectern beside a five-lectern block would stand in the corridor: e-1 keeps four)
  const E2 = [dept('e-0', 5), dept('e-1', 4)];
  P = planLayout(P, E2, 2000, { desk: 0, dept: 0 });
  assert.equal(P.bays, 1, 'no shrink right after');
  P = planLayout(P, E2, 2000 + SHRINK_MS - 1, { desk: 0, dept: 0 });
  assert.equal(P.bays, 1);
  P = planLayout(P, E2, 2000 + SHRINK_MS, { desk: 0, dept: 0 });
  assert.ok(P.bays === 0 && P.compact, 'bay gone, still compact (a five-desk department takes two rows of full desks)');
  assert.ok(P.blocks.every(b => b.y + b.h <= HALL.y1));
  P = planLayout(P, E2, 2000 + 9 * SHRINK_MS, { desk: 0, dept: 0 });
  assert.ok(P.compact);
  // lecterns and their consoles: adepts and scribes reach every seat without crossing furniture
  const K = layoutDepartments([{ name: 'T', color: '#fff', ids: ids('t', 4), helpers: ids('h', 8) }], { compact: true });
  assert.equal(K.consoles.length, 8);
  const solid = K.consoles.map(c => [c, 14, 10]).concat(K.desks.map(d => [d, 22, 21]));
  for (const [i, [o, w, h]] of solid.entries()) for (const [p, pw, ph] of solid.slice(i + 1)) assert.ok(!hit(o, w, h, p, pw, ph), 'furniture overlap');
  for (const seat of [...K.consoleSeats.values(), ...K.seats.values()]) for (const e of [ENTRY, QUEUE_SLOTS[0], COG_SPOTS[2]]) for (const [a, b] of [[seat, e], [e, seat]]) {
    const rt = [a].concat(route(a, b, K.blocks));
    rt.slice(1).forEach((q, i) => {
      const p = rt[i], x0 = Math.min(p.x, q.x), y0 = Math.min(p.y, q.y);
      for (const [o, w, h] of solid) assert.ok(!(x0 < o.x + w && Math.max(p.x, q.x) > o.x && y0 < o.y + h && Math.max(p.y, q.y) > o.y), `leg ${JSON.stringify([p, q])} crosses ${o.id}`);
    });
  }
}

const desk = { x: 24, y: 96 + WALL_DY }; // a first-row seat
// desk to queue goes through both door points; queue to queue inside the office goes straight
const r = route(desk, QUEUE_SLOTS[0]);
assert.deepEqual(r.at(-1), QUEUE_SLOTS[0]);
assert.ok(r.some(p => p.x === DOOR_OUT.x && p.y === DOOR_OUT.y));
assert.ok(r.some(p => p.x === DOOR_IN.x && p.y === DOOR_IN.y));
assert.equal(route(QUEUE_SLOTS[1], QUEUE_SLOTS[0]).length, 1);
assert.deepEqual(route(desk, { x: 72, y: desk.y }), [{ x: 24, y: HALL.y0 + 60 }, { x: 72, y: HALL.y0 + 60 }, { x: 72, y: desk.y }]); // the gap under the row

// the gate is centred in the scriptorium's bottom wall, below the aisle; newcomers walk up to the aisle first
assert.equal(ENTRY.x, (HALL.x0 + HALL.x1) / 2);
assert.ok(ENTRY.y > AISLE_Y && ENTRY.y <= SCENE.h);
const inGate = route(ENTRY, desk);
assert.equal(inGate[0].x, ENTRY.x);
assert.deepEqual(inGate.at(-1), desk);
for (const q of QUEUE_SLOTS.slice(3)) assert.ok(Math.abs(q.x - ENTRY.x) >= 36, `queue slot ${q.x} clear of the gate`);

// desk to the refectorium goes through its door; inside the refectorium it walks straight
const has = (rt, p) => rt.some(q => q.x === p.x && q.y === p.y);
const toRef = route(desk, RECAFF_SPOT);
assert.ok(has(toRef, REF_OUT) && has(toRef, REF_IN) && !has(toRef, DOOR_IN));
assert.ok(toRef.indexOf(toRef.find(p => p.x === REF_OUT.x && p.y === REF_OUT.y)) < toRef.findIndex(p => p.x === REF_IN.x && p.y === REF_IN.y));
assert.deepEqual(toRef.at(-1), RECAFF_SPOT);
assert.equal(route(RECAFF_SPOT, REFECTORY_SPOTS[3]).length, 1);
const back = route(REFECTORY_SPOTS[0], desk);
assert.deepEqual(back.slice(0, 2), [REF_IN, REF_OUT]);
const refToQueue = route(REFECTORY_SPOTS[0], QUEUE_SLOTS[0]);
assert.ok(has(refToQueue, REF_IN) && has(refToQueue, DOOR_IN));
assert.equal(REFECTORY_SPOTS.length, 6);
assert.equal(new Set(REFECTORY_SPOTS.map(p => `${p.x},${p.y}`)).size, 6);
for (const p of REFECTORY_SPOTS.concat(RECAFF_SPOT)) assert.ok(p.x > 208 && p.y > WALL && p.y < 100 + WALL_DY, 'refectory spot inside the room');

// lanes: with several departments, every route is axis-aligned and only the legs into a seat touch its own block
L = layoutDepartments([{ name: 'A', color: '#fff', ids: ids('a', 2) }, { name: 'B', color: '#fff', ids: ids('b', 1) }, { name: 'C', color: '#fff', ids: ids('c', 3) }]);
assert.equal(new Set(L.blocks.map(b => b.y)).size, 2, 'two block rows');
const inside = (b, p) => p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h;
const cuts = (b, p, q) => Math.max(p.x, q.x) > b.x && Math.min(p.x, q.x) < b.x + b.w && Math.max(p.y, q.y) > b.y && Math.min(p.y, q.y) < b.y + b.h;
const seats = [...L.seats.values()];
const ends = seats.concat(ENTRY, COG_SPOTS, QUEUE_SLOTS, RECAFF_SPOT);
const hallSide = p => p.x <= REF_IN.x;
for (const s of seats) for (const e of ends) for (const [a, b] of [[s, e], [e, s]]) {
  const rt = [a].concat(route(a, b, L.blocks));
  rt.slice(1).forEach((q, i) => {
    const p = rt[i];
    if (hallSide(p) && hallSide(q)) assert.ok(p.x === q.x || p.y === q.y, `diagonal ${JSON.stringify([p, q])}`);
    for (const blk of L.blocks) if (cuts(blk, p, q)) assert.ok(inside(blk, p) || inside(blk, q), `${JSON.stringify([p, q])} crosses block ${blk.name}`);
  });
}
// a top-row desk reaches the refectorium by the gap under its row and the east corridor, not the bottom aisle
const top = L.seats.get('a-0'), rt = route(top, RECAFF_SPOT, L.blocks);
const oldLen = (AISLE_Y - top.y) + (REF_OUT.x - top.x) + (AISLE_Y - REF_OUT.y);
const len = [top].concat(rt).slice(0, rt.findIndex(p => p.x === REF_OUT.x && p.y === REF_OUT.y) + 2).reduce((s, p, i, arr) => s + (i ? Math.abs(p.x - arr[i - 1].x) + Math.abs(p.y - arr[i - 1].y) : 0), 0);
assert.ok(len < oldLen / 1.5, `refectorium walk ${len} vs ${oldLen}`);
assert.ok(rt.every(p => p.y < AISLE_Y));

// lighting phases and modes
assert.equal(phaseOf(5), 'night');
assert.equal(phaseOf(6), 'dusk');
assert.equal(phaseOf(8), 'day');
assert.equal(phaseOf(17), 'day');
assert.equal(phaseOf(18), 'dusk');
assert.equal(phaseOf(21), 'night');
assert.equal(lightLevel('full', 23).phase, 'day');
assert.equal(lightLevel('candles', 12).phase, 'night');
assert.equal(lightLevel('auto', 12).beams, true);
assert.equal(lightLevel('auto', 12, 'night').phase, 'night'); // the sun overrides fixed hours
assert.equal(lightLevel('full', 2, 'night').phase, 'day');
assert.ok(lightLevel('full', 12).dark > 0, 'Tier II keeps a darkness floor in full light');

// cogitator stations: on the floor in front of the bank (its desk ends 11 px below the wall foot), above the department blocks, reachable
for (const p of COG_SPOTS) {
  assert.ok(p.y > WALL + 11 && p.y < HALL.y0 && p.x - 8 >= HALL.x0 && p.x + 8 <= HALL.x1, `cog spot ${p.x}`);
  assert.deepEqual(route(ENTRY, p).at(-1), p);
}

// no prop under a queued petitioner (scribe sprite 16x17 above the feet)
for (const [name, x, y] of propsOf(hallOf(0)).props) {
  const w = MAPS[name][0].length / RES, h = MAPS[name].length / RES;
  for (const q of QUEUE_SLOTS) assert.ok(!hit({ x, y }, w, h, { x: q.x - 8, y: q.y - 17 }, 16, 17), `${name} at ${x},${y} under queue slot ${q.x},${q.y}`);
}

// The resizable hall: the window sizes the scene. Minimum, 1080p at 2x (uncapped), the capped 1080p and
// ultra-wide scenes app.js makes, a tall window, a middling one; each also with bays.
{
  const SIZES = [SCENE, { w: 960, h: 520 }, { w: MAX_W, h: 297 }, { w: MAX_W, h: SCENE.h }, { w: 346, h: 680 }, { w: 450, h: 400 }];
  const dept = (name, n, h = 0) => ({ name, color: '#fff', ids: ids(name, n), helpers: ids(`${name}h`, h) });
  const sprite = q => ({ x: q.x - 8, y: q.y - 17 });
  const SIX = [dept('A', 3, 5), dept('B', 1), dept('C', 6, 2), dept('D', 2), dept('E', 4, 1), dept('F', 5)];
  for (const S of SIZES) for (const bays of [0, 2]) {
    const H = hallOf(bays, S), tag = `${S.w}x${S.h}+${bays}`;
    assert.equal(H.w, S.w); assert.equal(H.h, S.h + bays * BAY_H);
    assert.equal(H.rx, S.w - 138, 'the right column keeps its width, anchored east');
    assert.equal(H.entry.x, H.x0 + Math.floor((H.x1 - H.x0) / 2), 'the gate centred in the scriptorium');
    // queue: the sanctum's slots in the sanctum, the rest in the hall's bottom aisle clear of the gate; capacity grows
    const sanct = H.queue.filter(q => roomOf(q, H) === 'sanct');
    assert.deepEqual(H.queue.slice(0, sanct.length), sanct, `${tag}: the sanctum's slots first`);
    for (const q of sanct) assert.ok(q.x - 8 >= H.rx + 4 && q.x + 8 <= H.w - 12 && q.y - 17 >= H.split + 40 && q.y <= H.baseH - 30, `${tag}: slot ${q.x},${q.y} in the sanctum`);
    for (const q of H.queue.slice(sanct.length)) assert.ok(q.y > H.aisleY && q.y < H.h && q.x - 8 > 0 && q.x <= H.corridorX && Math.abs(q.x - H.entry.x) >= 36, `${tag}: hall slot ${q.x},${q.y}`);
    assert.equal(new Set(H.queue.map(q => `${q.x},${q.y}`)).size, H.queue.length);
    assert.ok(sanct.length >= 3 && H.queue.length >= QUEUE_SLOTS.length, `${tag}: queue capacity`);
    if (S.h >= 300) assert.ok(sanct.length > 3, `${tag}: the taller sanctum holds more`);
    // refectory: spots in the room, more as it grows; the recaff in it
    for (const p of H.refectory.concat(H.recaff)) assert.ok(roomOf(p, H) === 'ref' && p.x > H.rx + 8 && p.y > WALL && p.y <= H.split - 10, `${tag}: refectory spot ${p.x},${p.y}`);
    assert.ok(H.refectory.length >= REFECTORY_SPOTS.length && H.refectory.length % 3 === 0);
    assert.equal(new Set(H.refectory.map(p => `${p.x},${p.y}`)).size, H.refectory.length);
    if (S.h >= 400) assert.ok(H.refectory.length > REFECTORY_SPOTS.length, `${tag}: the taller refectorium seats more`);
    assert.equal(roomOf(H.doorIn, H), 'sanct'); assert.equal(roomOf(H.refIn, H), 'ref');
    for (const p of H.cogSpots) assert.ok(p.y > WALL + 11 && p.y < H.y0 && p.x - 8 >= H.x0 && p.x + 8 <= H.x1, `${tag}: cog spot`);
    // props inside the scene, none under a queued petitioner
    for (const [name, x, y] of propsOf(H).props) {
      const w = MAPS[name][0].length / RES, h = MAPS[name].length / RES;
      assert.ok(x >= 0 && x + w <= H.w && y >= 0 && y + h <= H.h, `${tag}: ${name} at ${x},${y} inside the scene`);
      for (const q of H.queue) assert.ok(!hit({ x, y }, w, h, sprite(q), 16, 17), `${tag}: ${name} at ${x},${y} under queue slot ${q.x},${q.y}`);
    }
    // a busy hall at this size (desks and lecterns): furniture apart, every walk ends where asked, axis-aligned in
    // the hall, through no desk or console, and into a room by its door
    for (const compact of [false, true]) {
      const D = layoutDepartments(SIX, { compact, bays, size: S });
      const solid = D.consoles.map(c => [c, 14, 10]).concat(D.desks.map(d => [d, compact ? 22 : 32, 21]));
      for (const [i, [o, w, h]] of solid.entries()) for (const [q, qw, qh] of solid.slice(i + 1)) assert.ok(!hit(o, w, h, q, qw, qh), `${tag}: furniture overlap`);
      for (const b of D.blocks) assert.ok(b.x >= H.x0 && b.x + b.w <= H.x1 + 1 && b.y + b.h <= H.y1, `${tag}: block inside the hall`);
      const ends = [H.entry, ...H.cogSpots, ...H.queue, H.recaff, ...H.refectory];
      for (const seat of [...D.seats.values(), ...D.consoleSeats.values()]) for (const e of ends) for (const [a, b] of [[seat, e], [e, seat]]) {
        const rt = [a].concat(route(a, b, D.blocks, H));
        assert.deepEqual(rt.at(-1), { x: b.x, y: b.y });
        rt.slice(1).forEach((q, i) => {
          const p = rt[i];
          if (roomOf(p, H) === 'hall' && roomOf(q, H) === 'hall') assert.ok(p.x === q.x || p.y === q.y, `${tag}: diagonal ${JSON.stringify([p, q])}`);
          assert.ok(p.y <= H.h && q.y <= H.h && p.x <= H.w && q.x <= H.w);
          const x0 = Math.min(p.x, q.x), y0 = Math.min(p.y, q.y);
          for (const [o, w, h] of solid) assert.ok(!(x0 < o.x + w && Math.max(p.x, q.x) > o.x && y0 < o.y + h && Math.max(p.y, q.y) > o.y), `${tag}: leg ${JSON.stringify([p, q])} crosses ${o.id}`);
        });
        const has = d => rt.some(p => p.x === d.x && p.y === d.y);
        if (roomOf(e, H) === 'sanct') assert.ok(has(H.doorOut) && has(H.doorIn), `${tag}: through the sanctum's door`);
        if (roomOf(e, H) === 'ref') assert.ok(has(H.refOut) && has(H.refIn) && !has(H.doorIn), `${tag}: through the refectorium's door`);
      }
    }
  }
  // bigger windows hold more before going compact; a wide one, more desks per row
  const many = k => ids('m', k).map(n => ({ name: n, color: '#fff', ids: [n] }));
  const fits = S => { let k = 1; while (!planLayout(null, many(k + 1), 0, {}, S).level) k++; return k; };
  const atBase = fits(SCENE);
  assert.ok(fits({ w: MAX_W, h: 297 }) > atBase && fits({ w: 346, h: 680 }) > atBase && fits({ w: 960, h: 520 }) > fits({ w: MAX_W, h: 297 }));
  const rowOf = S => layoutDepartments(many(12), { size: S }).blocks.filter(b => b.y === HALL.y0).length;
  assert.ok(rowOf({ w: MAX_W, h: SCENE.h }) > rowOf(SCENE));
  // a resize that doesn't force a reflow moves no desk: taller, or wider while every block already fits its row
  const D = [dept('A', 2), dept('B', 1)];
  const at = P => P.desks.map(d => `${d.key}:${d.x},${d.y}`).join(' ');
  let P = planLayout(null, D, 0);
  const before = at(P);
  for (const S of [{ w: 346, h: 600 }, { w: MAX_W, h: 300 }, { w: 450, h: SCENE.h }]) assert.equal(at(planLayout(P, D, 1000, {}, S)), before, `stable at ${S.w}x${S.h}`);
  // ...and one that does reflows: the second block joins the first row once wide enough, its desks keep their keys
  const R = [dept('A', 4), dept('B', 4), dept('C', 1)];
  P = planLayout(null, R, 0);
  const wide = planLayout(P, R, 1000, {}, { w: MAX_W, h: SCENE.h });
  assert.ok(wide.blocks[1].y === wide.blocks[0].y && P.blocks[1].y > P.blocks[0].y, 'wider: B moves up beside A');
  assert.deepEqual(wide.desks.map(d => d.key), P.desks.map(d => d.key));
  // the minimum is the original hall
  assert.equal(hallOf(0, { w: 100, h: 100 }), hallOf(0));
  assert.deepEqual(propsOf(hallOf(0)).windows, [78, 292]);
  // the Hall of Honours plaque: none in the narrow hall (no alcove), exactly one in a wide one, hung on the back wall in
  // the first (west-most) alcove, which keeps no window or hanging of its own
  const honours = H => propsOf(H).props.filter(p => p[0] === 'HONOURS');
  assert.equal(honours(hallOf(0)).length, 0, 'no plaque without an alcove');
  for (const S of [{ w: MAX_W, h: SCENE.h }, { w: 960, h: 520 }]) {
    const H = hallOf(0, S), [p] = honours(H), [, x, y] = p, F = propsOf(H);
    assert.equal(honours(H).length, 1, `${S.w}: one plaque`);
    assert.ok(y >= 0 && y + MAPS.HONOURS.length / RES <= WALL - 4, `${S.w}: the plaque on the back wall`);
    assert.ok(F.windows.every(wx => wx + 16 <= x || wx >= x + 36) && F.props.every(([n, hx]) => n !== 'HANGING' || hx + 13 <= x || hx >= x + 36), `${S.w}: nothing else in its alcove`);
    // the plaque keeps its alcove's slot in the hangings' A/B alternation: no other hanging changes design
    const row = F.props.filter(([n]) => n === 'HANGING' || n === 'HONOURS').sort((a, b) => a[1] - b[1]);
    row.forEach((h, i) => { if (h[0] === 'HANGING') assert.equal(!!h[3], i % 2 === 1, `${S.w}: hanging at ${h[1]} keeps its design`); });
    assert.ok(x >= 76 && x < 76 + H.dx && F.windows.filter(wx => wx !== 78 + H.dx && wx !== 292 + H.ox).every(wx => wx > x), `${S.w}: the first alcove`);
  }
  // ...its floor the original hall's (two slot rows, 138 px of desks), under a back wall WALL_DY taller
  assert.equal(hallOf(0).rows, 2);
  assert.deepEqual([HALL.y0 - WALL, HALL.y1 - HALL.y0, SCENE.h - WALL], [18, 138, 186]);
}
// The tall back wall holds the gothic window and the full-height hangings above its foot (WALL - 4), in every hall.
assert.ok(WIN_Y + MAPS.WINDOW_TALL.length / RES <= WALL - 4, 'the tall window above the wall foot');
for (const S of [SCENE, { w: MAX_W, h: 400 }]) {
  const hangs = propsOf(hallOf(0, S)).props.filter(([name]) => name === 'HANGING');
  assert.ok(hangs.length >= 2, 'hangings on the scriptorium and refectorium walls');
  for (const [, , y] of hangs) assert.ok(y >= 4 && y + MAPS.HANGING.length / RES <= WALL - 4, `hanging at y ${y}`);
}

// wallArt(): for every theme, the tall gothic window and full-height hanging are drawn exactly when the theme's
// own art (or base, for a theme without 'walls' art of its own) defines WINDOW_TALL/HANGING the same way it
// defines the short WINDOW/BANNER; otherwise the short ones. tier2 (no art of its own) -> tall.
for (const id of Object.keys(THEMES)) {
  setTheme(id);
  const own = ART.themed[ART.dirOf(id)]?.walls?.frames ?? {};
  const tallWin = !!own.WINDOW_TALL === !!own.WINDOW, tallHang = !!own.HANGING === !!own.BANNER;
  const a = wallArt();
  assert.equal(a.win, MAPS[tallWin ? 'WINDOW_TALL' : 'WINDOW'], `${id}: win`);
  assert.equal(a.tallHang, tallHang, `${id}: tallHang`);
  if (own.HANGING && !own.HANGING_B) assert.equal(a.hangB, MAPS.HANGING, `${id}: its own hanging, never the base second design`);
  // the second shelf: a world that redraws SHELF keeps its own (never the base SHELF_B); the others alternate
  assert.equal(a.shelfB, own.SHELF && !own.SHELF_B ? 'SHELF' : 'SHELF_B', `${id}: shelfB`);
}
setTheme('tier2');
assert.equal(wallArt().tallHang, true, 'tier2 (no art of its own) -> tall');
assert.equal(wallArt().hangB, MAPS.HANGING_B, 'tier2: the second hanging design');
assert.ok(propsOf(hallOf(0, SCENE)).props.some(([name, , , alt]) => name === 'HANGING' && alt), 'every other hanging is the second design');
{
  const shelves = propsOf(hallOf(0, SCENE)).props.filter(([name]) => name === 'SHELF').sort((a, b) => a[1] - b[1]);
  assert.deepEqual(shelves.map(([, , , alt]) => !!alt), shelves.map((_, i) => i % 2 === 1), 'every other shelf, west to east, is the second design');
  setTheme('vault');
  assert.equal(wallArt().shelfB, 'SHELF', 'vault: its own shelf, never the base second design');
  setTheme('tier2');
  assert.equal(wallArt().shelfB, 'SHELF_B', 'tier2: the second shelf design');
}

// clearCog (the 39° view): no first-row desk before the cogitator bank (x 116..198 + dx); every block stays on the
// slot-row grid (y0 + 64k), the lanes' gaps; without it the layout is unchanged.
{
  const four = n => Array.from({ length: n }, (_, i) => ({ name: 'D' + i, color: '#fff', ids: ['a' + i, 'b' + i, 'c' + i, 'd' + i] }));
  for (const size of [SCENE, { w: MAX_W, h: SCENE.h }]) {
    const H = hallOf(0, size), plain = layoutDepartments(four(3), { size }), clear = layoutDepartments(four(3), { size, clearCog: true });
    assert.ok(plain.desks.some(d => d.y < H.y0 + 64 && d.x + 32 > 114 + H.dx && d.x < 200 + H.dx), 'the plain layout puts a desk there');
    for (const d of clear.desks) assert.ok(!(d.y < H.y0 + 64 && d.x + 32 > 114 + H.dx && d.x < 200 + H.dx), `desk at ${d.x},${d.y} before the cogitator`);
    for (const b of clear.blocks) assert.equal((b.y - H.y0) % 64, 0, `block ${b.name} off the slot grid`);
  }
}

// break-out room: a temp department that arrived first still packs last, on a fresh row, fenced off
{
  const dept = (name, n, temp) => ({ name, color: '#ffffff', ids: ids(name, n), ...(temp && { temp }) });
  let P = planLayout(null, [dept('out', 2, true)], 0);
  P = planLayout(P, [dept('out', 2, true), dept('Terra', 3)], 1);
  assert.deepEqual(P.blocks.map(b => [b.name, !!b.temp]), [['Terra', false], ['out', true]]);
  const [terra, out] = P.blocks, H0 = hallOf(P.bays);
  assert.equal(out.x, terra.x); // a fresh row, not beside Terra
  assert.ok(out.y > terra.y);
  const [Z, ...more] = zonesOf(P.blocks, H0);
  assert.equal(more.length, 0);
  assert.equal(Z.kind, 'temp');
  assert.ok(terra.y + terra.h < Z.y && H0.lanes.some(l => l > terra.y + terra.h && l < Z.y)); // Terra's lane stays outside
  assert.ok(Z.x <= out.x && Z.y > out.y - 1 && Z.x + Z.w < H0.corridorX && Z.y + Z.h < H0.aisleY);
  assert.deepEqual(Z.gates, H0.lanes.filter(l => l > Z.y && l < Z.y + Z.h).map(y => ({ x: Z.x + Z.w, y })));
  assert.equal(Z.gates.length, 1);
  assert.deepEqual(zonesOf([terra], H0), []);
}

// break-out room walks: nobody else ever sets foot in it; its scribes cross the fence only at a gate
{
  const dept = (name, n, temp) => ({ name, color: '#ffffff', ids: ids(name, n), ...(temp && { temp }) });
  const P = planLayout(planLayout(null, [dept('out', 2, true)], 0), [dept('out', 2, true), dept('Terra', 3)], 1);
  const H0 = hallOf(P.bays), [Z] = zonesOf(P.blocks, H0);
  const inZ = p => p.x > Z.x && p.x < Z.x + Z.w && p.y > Z.y && p.y < Z.y + Z.h;
  const walk = (a, path) => { // every point along the path, 1 px apart
    const pts = [a];
    for (const q of path) { const p = pts.at(-1), n = Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)); for (let i = 1; i <= n; i++) pts.push({ x: p.x + (q.x - p.x) * i / n, y: p.y + (q.y - p.y) * i / n }); }
    return pts;
  };
  const tSeat = P.seats.get('Terra-0'), oSeat = P.seats.get('out-1');
  for (const [a, b] of [[ENTRY, tSeat], [tSeat, QUEUE_SLOTS[0]], [tSeat, REFECTORY_SPOTS[0]], [tSeat, COG_SPOTS[0]]])
    assert.ok(!walk(a, route(a, b, P.blocks, H0)).some(inZ), `${a.x},${a.y} -> ${b.x},${b.y} enters the zone`);
  for (const [a, b] of [[ENTRY, oSeat], [oSeat, QUEUE_SLOTS[0]], [oSeat, ENTRY]]) {
    const pts = walk(a, route(a, b, P.blocks, H0));
    let crossings = 0;
    for (let i = 1; i < pts.length; i++) if (inZ(pts[i]) !== inZ(pts[i - 1])) {
      crossings++;
      assert.ok(Z.gates.some(q => Math.abs(pts[i].y - q.y) < 1 && Math.abs(pts[i].x - q.x) <= 1), `fence crossed at ${pts[i].x},${pts[i].y}`);
    }
    assert.equal(crossings, 1);
  }
}

// break-out room: the shrink hysteresis probe (a newcomer's department) must land before the temp block, as a
// real newcomer would; appended after it, the probe sees the break-out zone's own room and wrongly reports fit
{
  const dept = (name, n, temp) => ({ name, color: '#fff', ids: ids(name, n), ...(temp && { temp }) });
  const big = ['A', 'B'].map(n => dept(n, 5)); // force compact (level 1, no bays)
  let P = planLayout(null, big, 0);
  assert.ok(P.compact && P.bays === 0 && P.level === 1, 'starts compact');
  const target = [dept('N0', 2), dept('N1', 1), dept('T', 1, true)];
  const grace = { desk: 0, dept: 0 };
  P = planLayout(P, target, 1000, grace);
  P = planLayout(P, target, 1000 + SHRINK_MS - 1, grace);
  assert.ok(P.compact, 'not yet SHRINK_MS');
  P = planLayout(P, target, 1000 + SHRINK_MS, grace);
  assert.ok(P.compact && P.level === 1, 'full desks would not actually hold a newcomer beside the break-out room');
}

// once the crowd leaves, the hall drops straight to the smallest level that holds it (no minute per bay of empty floor)
{
  const dept = (name, n) => ({ name, color: '#fff', ids: ids(name, n) });
  const grace = { desk: 0, dept: 0 };
  let P = planLayout(null, ['a', 'b', 'c', 'd', 'e', 'f'].map(n => dept(n, 6)), 0, grace);
  assert.ok(P.bays >= 2, 'starts with bays');
  const few = [dept('a', 1), dept('b', 1)];
  P = planLayout(P, few, 1000, grace);
  assert.ok(P.bays >= 2, 'no shrink right after');
  P = planLayout(P, few, 1000 + SHRINK_MS, grace);
  assert.equal(P.level, 0, 'all the way down in one step');
}

// Custom rooms (O10c): the west wing's rooms in rule order whatever the arrival order, then the open hall, the
// break-out room last; each room walled, entered only through its door.
{
  const R = [{ id: 'rA', name: 'A', pattern: '**', color: '#aa0000' }, { id: 'rB', name: 'B', pattern: '**', color: '#00bb00' }];
  const dept = (name, n, room, temp) => ({ name, color: '#fff', ids: ids(name, n), ...(room && { room }), ...(temp && { temp }) });
  const arrive = [dept('Terra', 2), dept('out', 1, null, true), dept('Bd', 2, 'rB'), dept('Ad', 3, 'rA')];
  const plan = (depts, rooms = R, prev = null, now = 0, lay = layoutDepartments) => planLayout(prev, depts, now, {}, SCENE, lay, rooms);
  const P = plan(arrive), H = hallOf(P.bays, SCENE, P.wing);
  assert.deepEqual(P.blocks.map(b => b.name), ['Ad', 'Bd', 'Terra', 'out'], 'rule order first, whatever the arrival order; temp still last');
  assert.deepEqual(P.blocks.map(b => b.room ?? null), ['rA', 'rB', null, null]);
  assert.equal(P.blocks[0].roomColor, '#aa0000');
  assert.deepEqual(wingZones(H, P.blocks).map(q => [q.id, q.color]), [['rA', '#aa0000'], ['rB', '#00bb00']], 'the wing in rule order');
  // the wing west of the scriptorium's west wall, the rooms stacked down it with no row lost; each room's blocks inside it
  // (a block's first 8 px, over its desks, lie under the room's divider)
  assert.equal(H.wx, WING_X); assert.equal(H.w, SCENE.w + WING_X);
  for (const [i, q] of H.rooms.entries()) {
    if (i) assert.ok(q.top === H.rooms[i - 1].y + H.rooms[i - 1].h && q.y === q.top + WING_DIV && q.k === H.rooms[i - 1].k + H.rooms[i - 1].rows, `${q.id} right below ${H.rooms[i - 1].id}, under its own top wall`);
    for (const b of P.blocks.filter(b => b.room === q.id)) assert.ok(b.x >= 0 && b.x + b.w <= WING_CX + 1 && b.y + 8 >= q.y && b.y + b.h <= q.y + q.h, `${b.name} inside ${q.id}`);
    assert.ok(H.lanes.includes(q.doorOut.y) && q.lanes.includes(q.doorIn.y), `${q.id}: its door on a scriptorium lane and its own`);
  }
  for (const b of P.blocks.filter(b => !b.room)) assert.ok(b.x >= H.x0 && b.x + b.w <= H.x1 + 1, `${b.name} in the scriptorium`);
  assert.deepEqual(zonesOf(P.blocks, H).map(Z => Z.id), ['temp'], 'the break-out room alone is fenced');
  // walks: a room is entered and left through its door only (the wing/hall line crossed at its door's lane, a room's
  // band at its door), every route ends where asked; nobody else ever sets foot in a room
  const walk = (a, path) => {
    const pts = [a];
    for (const q of path) { const p = pts.at(-1), n = Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)); for (let i = 1; i <= n; i++) pts.push({ x: p.x + (q.x - p.x) * i / n, y: p.y + (q.y - p.y) * i / n }); }
    return pts;
  };
  const inRoom = q => p => p.x < H.wx - 4 && p.y >= q.top && p.y < q.y + q.h;
  const ends = [H.entry, H.queue[0], H.refectory[0], H.cogSpots[0], H.recaff];
  const tSeat = P.seats.get('Terra-0');
  for (const b of ends) for (const pts of [walk(tSeat, route(tSeat, b, P.blocks, H)), walk(b, route(b, tSeat, P.blocks, H))])
    assert.ok(!pts.some(p => p.x < H.wx), 'a normal walk enters the wing');
  const seatsOf = id => [...P.seats].filter(([k]) => k.startsWith(id)).map(([, s]) => s);
  for (const [dname, q] of [['Ad', H.rooms[0]], ['Bd', H.rooms[1]]]) for (const seat of seatsOf(dname)) {
    const other = H.rooms.find(r => r !== q);
    for (const b of [...ends, ...seatsOf(dname === 'Ad' ? 'Bd' : 'Ad'), ...seatsOf(dname)]) for (const [s, e] of [[seat, b], [b, seat]]) {
      const rt = route(s, e, P.blocks, H), pts = walk(s, rt);
      assert.deepEqual(rt.at(-1) ?? s, { x: e.x, y: e.y }, `${dname}: the walk ends where asked`);
      for (let i = 1; i < pts.length; i++) {
        const [p0, p1] = [pts[i - 1], pts[i]];
        if ((p0.x < H.wx - 8) !== (p1.x < H.wx - 8) || (p0.x <= H.wx) !== (p1.x <= H.wx))
          assert.ok(H.rooms.some(r => Math.abs(p1.y - r.doorOut.y) < 1), `${dname}: the west wall crossed at ${p1.x},${p1.y}, off any door`);
        if (p0.x < H.wx - 8 && p1.x < H.wx - 8) for (const r of H.rooms) if (inRoom(r)(p0) !== inRoom(r)(p1)) assert.fail(`${dname}: a room's wall crossed at ${p1.x},${p1.y}`);
      }
      for (const Z of zonesOf(P.blocks, H)) assert.ok(!pts.some(p => p.x > Z.x && p.x < Z.x + Z.w && p.y > Z.y && p.y < Z.y + Z.h), `${dname}: walks through the break-out room`);
      const throughOther = pts.some(inRoom(other)) && !seatsOf(dname === 'Ad' ? 'Bd' : 'Ad').some(o => o === s || o === e);
      assert.ok(!throughOther, `${dname} walks through ${other.id}`);
      const has = d => rt.some(p => p.x === d.x && p.y === d.y);
      if (!seatsOf(dname).includes(e) || !seatsOf(dname).includes(s)) assert.ok(has(q.doorIn) && has(q.doorOut), `${dname}: through its door`);
    }
  }
  // walls never cover a desk, a seat, a console, a queue slot or a prop: the west wall, each room's top wall, the wing below
  const walls = [{ x: H.wx - 8, y: 0, w: 8, h: H.h }, ...H.rooms.map(r => ({ x: 0, y: r.top, w: WING_W, h: r.y - r.top })), { x: 0, y: H.rooms.at(-1).y + H.rooms.at(-1).h, w: WING_W, h: H.h }];
  const things = [...P.desks.map(d => [d, 32, 21]), ...[...P.seats.values()].map(s => [s, 1, 1]), ...P.consoles.map(c => [c, 14, 10]), ...H.queue.map(q => [{ x: q.x - 8, y: q.y - 17 }, 16, 17]),
    ...propsOf(H).props.map(([name, x, y]) => [{ x, y }, MAPS[name][0].length / RES, MAPS[name].length / RES])];
  for (const W of walls) for (const [o, w, h] of things) assert.ok(!hit(o, w, h, W, W.w, W.h), `a wall at ${W.x},${W.y} covers ${JSON.stringify(o)}`);
  // a route recomputed while a scribe crosses a door (in the west wall, wx - 8 .. wx + 1): it keeps to its door's lane
  // while in the wall, out to a hall seat or in to a room seat, either way
  const hallSeats = [...P.seats].filter(([k]) => !k.startsWith('Ad') && !k.startsWith('Bd')).map(([, s]) => s);
  const inWall = p => p.x >= H.wx - 8 && p.x <= H.wx + 1;
  // the hall side of a door takes only its lane: a walk from it never moves up or down along the west wall (x = wx + 1)
  for (const R of H.rooms) for (const e of [...hallSeats, H.entry, H.queue[0]]) {
    const pts = walk(R.doorOut, route(R.doorOut, e, P.blocks, H));
    assert.ok(!pts.some(p => p.x === H.wx + 1 && p.y !== R.doorOut.y), `${R.id}: from its door up or down the wall to ${e.x},${e.y}`);
  }
  for (const R of H.rooms) for (const dx of [-2, -6]) {
    const s = { x: H.wx + dx, y: R.doorOut.y };
    for (const e of [...hallSeats, ...seatsOf('Ad'), ...seatsOf('Bd'), H.entry]) for (const [p, q] of [[s, e], [e, s]]) {
      const rt = route(p, q, P.blocks, H), pts = walk(p, rt);
      assert.deepEqual(rt.at(-1), { x: q.x, y: q.y }, `${R.id} ${dx}: the walk ends where asked`);
      for (const pt of pts) if (inWall(pt)) assert.ok(H.rooms.some(r => Math.abs(pt.y - r.doorOut.y) < 1), `${R.id} ${dx}: inside the wall off any door's lane at ${pt.x},${pt.y}`);
    }
  }
  // geometry only: a room filling, emptying or changing colour keeps the very same hall (no background rebuilt, nobody re-routed)
  const geo = P.wing.map(r => ({ ...r, color: '#010203', empty: !r.empty }));
  assert.equal(hallOf(P.bays, SCENE, geo), H, 'colour and emptiness do not make a new hall');
  assert.notEqual(hallOf(P.bays, SCENE, P.wing.map(r => ({ ...r, rows: r.rows + 1 }))), H, 'a row more does');
  // reorder: the rooms follow the rules; a deleted rule's departments join the open hall in arrival order
  assert.deepEqual(plan(arrive, [R[1], R[0]]).blocks.map(b => b.name), ['Bd', 'Ad', 'Terra', 'out']);
  const gone = plan(arrive, [R[1]]);
  assert.deepEqual(gone.blocks.map(b => [b.name, b.room ?? null]), [['Bd', 'rB'], ['Terra', null], ['Ad', null], ['out', null]]);
  const none = plan(arrive, []);
  assert.deepEqual(none.blocks.map(b => b.name), ['Terra', 'Bd', 'Ad', 'out'], 'no rooms: today\'s order');
  assert.equal(none.wing, null, 'no rule, no wing');
  // a live department no longer in its room (its sessions moved, the rule changed) leaves it at once
  const moved = plan([dept('Ad', 3)], R, plan([dept('Ad', 3, 'rA')]), 1);
  assert.deepEqual(moved.blocks.map(b => [b.name, b.room ?? null]), [['room:rA', 'rA'], ['room:rB', 'rB'], ['Ad', null]]);
}

// The winged hall is the hall without it, every x moved east by the wing (the scriptorium keeps its own width rules),
// every y the same; one more room row in the wing changes no field of the scriptorium.
{
  for (const S of [SCENE, { w: 960, h: 520 }]) for (const bays of [0, 2]) {
    const B = hallOf(bays, S), H = hallOf(bays, S, [{ id: 'r', color: '#fff', rows: 1 }]), X = H.wx;
    const pt = (k, p, q) => assert.deepEqual([q.x, q.y], [p.x + X, p.y], `${k}: moved east`);
    for (const k of ['w', 'sw', 'rx', 'ox', 'dx', 'x0', 'x1', 'corridorX']) assert.equal(H[k], B[k] + X, k);
    for (const k of ['h', 'baseH', 'split', 'sd', 'sb', 'hy', 'rows', 'y0', 'y1', 'aisleY', 'bays', 'dy']) assert.equal(H[k], B[k], k);
    assert.deepEqual(H.lanes, B.lanes);
    for (const k of ['entry', 'doorOut', 'doorIn', 'refOut', 'refIn', 'recaff']) pt(k, B[k], H[k]);
    for (const k of ['refectory', 'cogSpots', 'queue']) { assert.equal(H[k].length, B[k].length); H[k].forEach((q, i) => pt(`${k}[${i}]`, B[k][i], q)); }
    const keys = o => Object.keys(o).filter(k => !['base', 'rooms', 'key', 'wx'].includes(k)).sort();
    assert.deepEqual(keys(H), keys(B), 'no field left behind');
    assert.equal(roomOf({ x: 10, y: 100 }, H), 'w:r'); assert.equal(roomOf(H.rooms[0].doorOut, H), 'hall');
    const props = propsOf(H).props, base = propsOf(B).props;
    assert.deepEqual(props, base.map(([n, x, ...m]) => [n, x + X, ...m]), 'the props move with the scriptorium');
  }
}

// An empty room keeps its place (one row, no desk, never in the plan), first in its rule's order; past the hall's
// capacity its placeholder is not drawn and the overflow counts live sessions only.
{
  const R = [{ id: 'rA', name: 'A', pattern: '**', color: '#aa0000' }, { id: 'rB', name: 'B', pattern: '**', color: '#00bb00' }];
  const d = (name, n, room) => ({ name, color: '#fff', ids: ids(name, n), ...(room && { room }) });
  let P = planLayout(null, [d('Terra', 2), d('Bd', 1, 'rB')], 0, {}, SCENE, layoutDepartments, R);
  for (const now of [1000, DEPT_GRACE_MS * 3]) P = planLayout(P, [d('Terra', 2), d('Bd', 1, 'rB')], now, { desk: 0, dept: 0 }, SCENE, layoutDepartments, R);
  const [ph] = P.blocks;
  assert.deepEqual([ph.name, ph.room, ph.empty], ['room:rA', 'rA', true], 'the placeholder, first');
  assert.deepEqual(P.wing.map(r => [r.id, r.empty, r.rows]), [['rA', true, 1], ['rB', false, 1]], 'the empty room keeps its row');
  assert.ok(!P.desks.some(k => k.dept === 'room:rA'), 'no desk');
  assert.equal(P.plan.some(p => p.name === 'room:rA'), false, 'never in the plan');
  const H = hallOf(P.bays, SCENE, P.wing);
  assert.deepEqual(wingZones(H, P.blocks).map(q => [q.id, q.empty]), [['rA', true], ['rB', false]]);
  assert.deepEqual(zonesOf(P.blocks, H), [], 'no fenced zone for a room');
  const many = Array.from({ length: 12 }, (_, i) => d(`D${i}`, 6));
  const full = planLayout(null, many, 0, {}, SCENE, layoutDepartments, R);
  assert.ok(full.overflow > 0 && full.level === 1 + MAX_BAYS, 'past capacity');
  assert.equal(full.overflow % 6, 0, 'the overflow counts live sessions only');
}

// Past MAX_BAYS empty rooms give way: six empty rules never push a live department into the overflow.
{
  const six = Array.from({ length: 6 }, (_, i) => ({ id: `e${i}`, name: `E${i}`, pattern: `**/none${i}/**`, color: '#123456' }));
  const d = (name, n) => ({ name, color: '#fff', ids: ids(name, n) });
  for (const set of [['a', 'b', 'c', 'd'].map(n => d(n, 3)), Array.from({ length: 12 }, (_, i) => d(`D${i}`, 6))]) {
    const bare = planLayout(null, set, 0, {}, SCENE), roomy = planLayout(null, set, 0, {}, SCENE, layoutDepartments, six);
    assert.equal(roomy.overflow, bare.overflow, `${set.length} departments: the overflow counts live sessions only`);
    assert.deepEqual(roomy.blocks.filter(b => !b.empty).map(b => b.name), bare.blocks.map(b => b.name), 'the same departments drawn');
  }
  // a wing taller than the tallest hall: the live room's department is drawn whole, the empty rooms past it give way
  const big = planLayout(null, [{ name: 'Big', color: '#fff', ids: ids('Big', 14), room: 'e0' }], 0, {}, SCENE, layoutDepartments, six);
  assert.equal(big.overflow, 0, 'no live session in the overflow');
  assert.ok(big.blocks.some(b => b.name === 'Big') && big.wing.length < six.length, 'Big drawn, some empty rooms not');
}

// The shrink probe with rooms: the level kept is the smallest that still holds the rooms, the open hall and a newcomer.
{
  const R = [{ id: 'rA', name: 'A', pattern: '**', color: '#aa0000' }];
  const d = (name, n, room) => ({ name, color: '#fff', ids: ids(name, n), ...(room && { room }) });
  const grace = { desk: 0, dept: 0 };
  let P = planLayout(null, ['a', 'b', 'c', 'd', 'e'].map(n => d(n, 6)).concat(d('ra', 3, 'rA')), 0, grace, SCENE, layoutDepartments, R);
  assert.ok(P.bays >= 2, 'starts with bays');
  const few = [d('a', 2), d('ra', 3, 'rA')];
  P = planLayout(P, few, 1000, grace, SCENE, layoutDepartments, R);
  P = planLayout(P, few, 1000 + SHRINK_MS, grace, SCENE, layoutDepartments, R);
  const opt = l => ({ compact: l > 0, bays: Math.max(0, l - 1), wing: R }), probe = zoneSequence(P.plan.concat({ name: '+', desks: [{ key: '+', id: '+' }] }), R);
  assert.equal(layoutDepartments(probe, opt(P.level)).overflow, 0, 'the level kept holds a newcomer');
  if (P.level > 0) assert.ok(layoutDepartments(probe, opt(P.level - 1)).overflow > 0, 'the level below would not');
  assert.ok(P.level < 3, 'it stepped down');
}

// 39°: the break-out room never straddles the cogitator bank (x 116..198 + dx in the first row): east of it when it fits
// in the first row, else from row 1; with the west wing too.
{
  const layIso = (plan, o) => layoutDepartments(plan, { ...o, clearCog: true });
  const d = (name, n, temp) => ({ name, color: '#fff', ids: ids(name, n), ...(temp && { temp }) });
  const R = [{ id: 'rA', name: 'A', pattern: '**', color: '#aa0000' }];
  for (const rooms of [[], R]) for (const size of [SCENE, { w: MAX_W, h: SCENE.h }]) for (const set of [[d('t', 2, true)], [d('t', 4, true), d('u', 4, true)],
    'abcde'.split('').map(n => d(n, 1, true))]) { // small blocks west of the bank, then one past it
    const P = planLayout(null, set, 0, {}, size, layIso, rooms), H = hallOf(P.bays, size, P.wing);
    for (const Z of zonesOf(P.blocks, H)) assert.ok(!(Z.y < H.y0 + 64 && Z.x < 198 + H.dx && Z.x + Z.w > 116 + H.dx), `${set.map(x => x.name)} (${size.w}): zone ${Z.id} before the bank`);
  }
}

// The wing costs no row of its own: two rules, a one-desk department in each (or both empty), fit the minimum hall
// with full desks; three need one row more.
{
  const R = n => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, color: '#123456' }));
  const d = (name, n, room) => ({ name, color: '#fff', ids: ids(name, n), ...(room && { room }) });
  assert.equal(planLayout(null, [d('A', 1, 'r0'), d('B', 1, 'r1')], 0, {}, SCENE, layoutDepartments, R(2)).level, 0, 'two rooms: full desks, no bay');
  assert.equal(planLayout(null, [d('X', 2)], 0, {}, SCENE, layoutDepartments, R(2)).level, 0, 'two empty rooms: full desks, no bay');
  assert.equal(planLayout(null, [d('A', 1, 'r0'), d('B', 1, 'r1'), d('C', 1, 'r2')], 0, {}, SCENE, layoutDepartments, R(3)).level, 2, 'three rooms: one bay');
}

// The rooms take the wing's full height (O10c, 2026-11-09): from under the back wall to the hall's bottom (bays
// included), no band above the first or below the last; each its desk rows, the spare rows shared evenly (the last
// takes the remainder); its desks packed from its top; its door on the scriptorium lane nearest its vertical middle;
// every walk in or out still through its door only.
{
  const R = n => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, color: '#123456' }));
  const d = (name, n, room) => ({ name, color: '#fff', ids: ids(name, n), ...(room && { room }) });
  const cases = [
    ['one room', SCENE, R(1), [d('G', 2, 'r0'), d('Terra', 3)]],
    ['one room, tall', { w: 700, h: 600 }, R(1), [d('G', 2, 'r0'), d('Terra', 3)]],
    ['three rooms, one empty', { w: 700, h: 600 }, R(3), [d('A', 3, 'r0'), d('C', 1, 'r2'), d('Terra', 2)]],
    ['three rooms, one empty, short', { w: 700, h: 400 }, R(3), [d('A', 2, 'r0'), d('C', 2, 'r2'), d('Terra', 2)]],
    ['bays', SCENE, R(2), [d('A', 5, 'r0'), d('B', 1, 'r1'), ...'abcde'.split('').map(n => d(n, 4))]],
  ];
  const walk = (a, path) => {
    const pts = [a];
    for (const q of path) { const p = pts.at(-1), n = Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)); for (let i = 1; i <= n; i++) pts.push({ x: p.x + (q.x - p.x) * i / n, y: p.y + (q.y - p.y) * i / n }); }
    return pts;
  };
  for (const [tag, size, rules, depts] of cases) {
    const P = planLayout(null, depts, 0, {}, size, layoutDepartments, rules), H = hallOf(P.bays, size, P.wing);
    if (tag === 'bays') assert.ok(P.bays > 0, `${tag}: grows bays`);
    // the break-out room's fence never takes in a door's lane (a walk from a door along it would cross the fence)
    for (const extra of [[d('t1', 2, null)], [d('t1', 2, null), d('t2', 4, null), d('t3', 1, null)]]) {
      const Q = planLayout(null, depts.concat(extra.map(t => ({ ...t, temp: true }))), 0, {}, size, layoutDepartments, rules), HQ = hallOf(Q.bays, size, Q.wing);
      for (const Z of zonesOf(Q.blocks, HQ)) for (const q of HQ.rooms) assert.ok(!(q.doorOut.y > Z.y && q.doorOut.y < Z.y + Z.h), `${tag}: ${q.id}'s door lane ${q.doorOut.y} inside the break-out room ${Z.y}..${Z.y + Z.h}`);
    }
    assert.equal(H.rooms.length, rules.length, `${tag}: every room drawn`);
    assert.equal(H.rooms[0].y, WALL, `${tag}: the first room right under the back wall`);
    assert.equal(H.rooms.at(-1).y + H.rooms.at(-1).h, H.h, `${tag}: the last room down to the hall's bottom`);
    assert.equal(H.rooms.reduce((s, q) => s + q.rows, 0), H.rows, `${tag}: every grid row in a room`);
    const spare = H.rows - P.wing.reduce((s, r) => s + r.rows, 0), even = Math.floor(spare / rules.length);
    H.rooms.forEach((q, i) => {
      if (i) assert.equal(q.top, H.rooms[i - 1].y + H.rooms[i - 1].h, `${tag}: ${q.id} right under ${H.rooms[i - 1].id}`);
      assert.equal(q.rows, P.wing[i].rows + even + (i === H.rooms.length - 1 ? spare % rules.length : 0), `${tag}: ${q.id} its desk rows and its share`);
      const mid = q.y + q.h / 2, door = q.doorOut.y; // the door's frame: door - 18 .. door + 2, its centre door - 8
      assert.ok(Math.abs(door - 8 - mid) <= SLOT_H / 2, `${tag}: ${q.id}'s door centred at ${door - 8}, the room's middle ${mid}`);
      for (const l of q.lanes) assert.ok(Math.abs(door - 8 - mid) <= Math.abs(l - 8 - mid), `${tag}: ${q.id}'s lane ${l} nearer its middle than its door's ${door}`);
      assert.ok(H.lanes.includes(door) && q.lanes.includes(door) && q.doorIn.y === door, `${tag}: ${q.id}'s door on a scriptorium lane and its own`);
      assert.ok(door - 18 >= q.y && door + 2 <= q.y + q.h, `${tag}: ${q.id}'s door frame inside its band`);
      const mine = P.blocks.filter(b => b.room === q.id);
      assert.equal(Math.min(...mine.map(b => b.y)), H.y0 + SLOT_H * q.k, `${tag}: ${q.id}'s desks from its top`);
      for (const b of mine) assert.ok(b.y + 8 >= q.y && b.y + b.h <= q.y + q.h, `${tag}: ${b.name} inside ${q.id}`);
      // walks between its seats and the hall: across the west wall only at a door, never through a room's top wall
      const seats = [...P.seats].filter(([k]) => mine.some(b => k.startsWith(`${b.name}-`))).map(([, s]) => s);
      for (const s of seats) for (const [a, e] of [[s, H.entry], [H.entry, s], [s, H.queue[0]]]) {
        const rt = route(a, e, P.blocks, H), pts = walk(a, rt), has = p => rt.some(o => o.x === p.x && o.y === p.y);
        assert.deepEqual(rt.at(-1), { x: e.x, y: e.y }, `${tag}: the walk ends where asked`);
        assert.ok(has(q.doorIn) && has(q.doorOut), `${tag}: through ${q.id}'s door`);
        for (let j = 1; j < pts.length; j++) {
          const [p0, p1] = [pts[j - 1], pts[j]];
          if ((p0.x < H.wx - 8) !== (p1.x < H.wx - 8) || (p0.x <= H.wx) !== (p1.x <= H.wx)) assert.ok(Math.abs(p1.y - door) < 1, `${tag}: the west wall crossed at ${p1.x},${p1.y}`);
          if (p1.x < H.wx - 8) for (const o of H.rooms) assert.ok(!(p1.y >= o.top && p1.y < o.y && o.top > 0), `${tag}: in ${o.id}'s top wall at ${p1.x},${p1.y}`);
        }
      }
    });
  }
}

// The rooms' full height costs the break-out room no capacity: level and overflow as recorded from the hall before it
// (b8927f1), for heavy break-out rooms (temp departments of 3) beside 1 to 3 rules. The doors give way to its fence
// instead: every room keeps a door lane outside it, the spare rows capped when one would have none.
{
  const BEFORE = [[346, 248, 1, 1, 5, 4, 0], [346, 248, 1, 1, 3, 2, 0], [346, 248, 1, 2, 4, 3, 0], [346, 248, 2, 1, 3, 4, 0], [346, 248, 3, 1, 4, 6, 0], [554, 400, 1, 2, 4, 0, 0], [554, 400, 3, 1, 4, 1, 0], [700, 600, 2, 3, 5, 0, 0]];
  for (const [w, h, nr, rd, nt, level, over] of BEFORE) {
    const rules = Array.from({ length: nr }, (_, i) => ({ id: `r${i}`, color: '#123456' })), tag = `${w}x${h} ${nr} rules, ${nt} temp`;
    const depts = rules.map((r, i) => ({ name: `R${i}`, color: '#fff', ids: ids(`R${i}`, rd), room: r.id })).concat(Array.from({ length: nt }, (_, i) => ({ name: `T${i}`, color: '#fff', ids: ids(`T${i}`, 3), temp: true })));
    const P = planLayout(null, depts, 0, {}, { w, h }, layoutDepartments, rules), H = hallOf(P.bays, { w, h }, P.wing);
    assert.deepEqual([P.level, P.overflow], [level, over], `${tag}: level and overflow as before`);
    assert.equal(H.rooms.at(-1).y + H.rooms.at(-1).h, H.h, `${tag}: the last room down to the hall's bottom`);
    for (const Z of zonesOf(P.blocks, H)) for (const q of H.rooms) assert.ok(!(q.doorOut.y > Z.y && q.doorOut.y < Z.y + Z.h), `${tag}: ${q.id}'s door lane ${q.doorOut.y} inside the break-out room`);
  }
  // two rules, the second empty, two temp departments in the minimum hall: the even share would put every lane of the
  // second room inside the fence; capped, it starts above it
  const rules = [{ id: 'r0', color: '#123456' }, { id: 'r1', color: '#123456' }];
  const P = planLayout(null, [{ name: 'R0', color: '#fff', ids: ids('R0', 1), room: 'r0' }, ...[0, 1].map(i => ({ name: `T${i}`, color: '#fff', ids: ids(`T${i}`, 3), temp: true }))], 0, {}, SCENE, layoutDepartments, rules);
  const H = hallOf(P.bays, SCENE, P.wing), [Z] = zonesOf(P.blocks, H);
  assert.ok(Z && H.rooms[1].lanes.some(l => l > Z.y && l < Z.y + Z.h), 'the fence takes in some of the second room\'s lanes');
  for (const q of H.rooms) assert.ok(!(q.doorOut.y > Z.y && q.doorOut.y < Z.y + Z.h), `${q.id}: its door outside the fence`);
}

// An empty open hall beside the west wing: the scriptorium narrows by the wing, so hall + wing keep the window's width;
// a department in the open hall widens it back. Not the strip's lay (no `hall` tag).
{
  const rooms = [{ id: 'r1', color: '#aa0000' }], size = { w: 700, h: 400 };
  const d = (name, room) => ({ name, color: '#123456', ids: [`${name}-1`], room });
  const A = planLayout(null, [d('a', 'r1')], 0, {}, size, layoutDepartments, rooms);
  assert.equal(A.size.w, 700 - WING_X, 'all in the wing: narrowed');
  assert.equal(hallOf(A.bays, A.size, A.wing).w, 700, 'hall + wing fill the window');
  const B = planLayout(null, [d('a', 'r1'), d('b')], 0, {}, size, layoutDepartments, rooms);
  assert.equal(B.size.w, 700, 'someone in the open hall: full width');
  assert.equal(planLayout(null, [], 0, {}, size, layoutDepartments, []).size.w, 700, 'no wing: untouched');
  const S = planLayout(null, [d('a', 'r1')], 0, {}, size, (l, o) => { assert.equal(o.size.w, 700); return layoutDepartments(l, o); }, rooms);
  assert.equal(S.size.w, 700, 'an untagged lay keeps the size');
}

// The CI lamps' spots (ui/cilamp.js): scribeSpots, a scribe lamp (CILAMP, LAMP_SIZE) beside each occupied desk, in the
// gap after it; mainSpots, the department's main lamp (CIMAIN, MAIN_SIZE), one per department block at its east end
// (the console side), the strip's and the column's on the plaque row. All of them clear of desks, the walking lanes, the
// vertical corridors and one another (a main lamp 1 px at least from a scribe lamp); a scribe lamp clear of the consoles
// too, the main lamp not (it keeps its spot when an adept comes or goes, the console in front); two departments in one
// room get two distinct main spots.
{
  const box = (s, [w, h]) => ({ x: s.x - w / 2, y: s.y - h, w, h });
  const hits = (a, b, bw, bh) => a.x < b.x + bw && b.x < a.x + a.w && a.y < b.y + bh && b.y < a.y + a.h;
  const dep = (name, n, extra = {}) => ({ name, color: '#336699', ids: ids(name, n), ...extra });
  const walks = H => [H.corridorX, ...(H.corridors ?? []), ...(H.rooms ?? []).map(R => R.corridorX)].filter(Number.isFinite);
  const clear = (tag, L, H, scribe, main) => {
    const depts = L.blocks.filter(b => !b.empty && !b.cell);
    assert.equal(L.overflow ?? 0, 0, `${tag}: the fixture fits`);
    assert.equal(main.length, depts.length, `${tag}: one main lamp per department block`);
    assert.ok(main.length > 0, `${tag}: the fixture has departments`);
    assert.equal(new Set(main.map(s => s.dept)).size, main.length, `${tag}: no department twice`);
    if (!H.strip && !H.column) {
      assert.deepEqual(scribe.map(s => s.id), L.desks.filter(d => d.id).map(d => d.id), `${tag}: one scribe lamp per occupied desk`);
      assert.ok(scribe.length > 0, `${tag}: the fixture has scribes`);
    } else assert.deepEqual(scribe, [], `${tag}: no scribe lamp`);
    const all = scribe.map(s => [s, LAMP_SIZE, `${s.id}'s scribe lamp`, false]).concat(main.map(s => [s, MAIN_SIZE, `${s.dept}'s main lamp`, true]));
    assert.equal(new Set(all.map(([s]) => `${s.x},${s.y}`)).size, all.length, `${tag}: distinct spots`);
    all.forEach(([s, size, name, isMain], i) => {
      const q = box(s, size);
      for (const d of L.desks) assert.ok(!hits(q, d, d.compact ? 22 : 32, 21), `${tag}: ${name} on desk ${d.key ?? d.id}`);
      if (!isMain) for (const c of L.consoles) assert.ok(!hits(q, c, 14, 10), `${tag}: ${name} on console ${c.id}`);
      for (const l of H.lanes) if (!H.strip) assert.ok(Math.abs(s.y - l) >= 4, `${tag}: ${name}'s foot ${s.y} on the lane ${l}`);
      for (const [o, osize, oname, oMain] of all.slice(i + 1)) {
        const r = box(o, osize), gap = isMain !== oMain ? 1 : 0; // a main lamp and a scribe lamp: 1 px apart at least
        assert.ok(!hits(q, { ...r, x: r.x - gap, w: r.w + 2 * gap }, r.w + 2 * gap, r.h), `${tag}: ${name} on (or touching) ${oname}`);
      }
    });
    if (H.strip || H.column) return;
    for (const s of main) {
      const b = L.blocks.find(q => q.name === s.dept), q = box(s, MAIN_SIZE);
      if (b.mainAt) { // the rooms plan: in its room's computer strip, beside the room computer, inside the room, clear of every block
        const Z = b.zone, pc = L.computers.get(b.room ?? 'hors')[0], cog = { x: pc.x - 8, y: pc.y - 13, w: 16, h: 12 };
        assert.ok(q.x >= Z.x && q.x + q.w <= Z.x + Z.w && q.y >= Z.y && s.y <= Z.y + Z.h, `${tag}: ${s.dept}'s main lamp inside its room`);
        for (const o of L.blocks) assert.ok(!hits(q, o, o.w, o.h), `${tag}: ${s.dept}'s main lamp on block ${o.name}`);
        assert.ok(!hits(q, cog, cog.w, cog.h) && Math.abs(s.x - pc.x) <= 14, `${tag}: ${s.dept}'s main lamp beside the room computer, not on it`);
        continue;
      }
      assert.ok(q.x >= b.x && q.x + q.w <= b.x + b.w && s.y === b.y + 8, `${tag}: ${s.dept}'s main lamp inside its block, its foot on the desks' line`);
      for (const x of walks(H)) assert.ok(q.x + q.w < x - 1 || q.x > x + 1, `${tag}: ${s.dept}'s main lamp in the corridor at x ${x}`);
    }
  };
  const spots = (L, H) => [scribeSpots(L.desks, H), mainSpots(L.blocks, H, L.desks)];

  // scribeSpots, by hand: the gap after each occupied desk, foot on the desk's top line; a free desk has none
  const H0 = hallOf(0, SCENE);
  assert.deepEqual(scribeSpots([{ id: 's1', dept: 'a', x: 10, y: 20 }, { id: null, key: 'a#1', dept: 'a', x: 58, y: 20 }, { id: 's3', dept: 'b', x: 100, y: 84, compact: true }], H0),
    [{ id: 's1', dept: 'a', x: 44.5, y: 20 }, { id: 's3', dept: 'b', x: 124.5, y: 84 }]);

  // the open hall: the main lamp at its block's east end (the normal grid: the last 7 px of the block), whatever the
  // last slot holds; a block reaching the corridor steps its lamp west of it
  const OPEN = { w: SCENE.w, h: 600 }; // tall enough for every block (SCENE itself holds one)
  const open = layoutDepartments([dep('a', 3), dep('b', 6, { helpers: ids('h', 2) }), dep('c', 1), dep('e', 4), dep('d', 2, { temp: true })], { size: OPEN });
  const Ho = hallOf(0, OPEN), [ro, so] = spots(open, Ho);
  assert.equal(open.blocks.length, 5, 'open hall: every block');
  clear('open hall', open, Ho, ro, so);
  const east = s => { const b = open.blocks.find(q => q.name === s.dept); return b.x + b.w - 3.5; };
  for (const s of so) {
    const b = open.blocks.find(q => q.name === s.dept);
    if (b.x + b.w < Ho.corridorX - 2) assert.equal(s.x, east(s), `open hall: ${s.dept}'s main lamp at the block's east end`);
  }
  assert.ok(so.some(s => s.x === east(s)), 'open hall: some lamp stands at its east end');
  assert.ok(open.blocks.some(b => b.x + b.w > Ho.corridorX), 'open hall: a block reaches the corridor (the step west is exercised)');

  // a wide hall with bays and the compact lecterns
  const wide = planLayout(null, ids('w', 9).map(n => dep(n, 4)), 0, {}, { w: 554, h: 400 }, layoutDepartments, []);
  assert.ok(wide.compact, 'bays: compact lecterns');
  clear('bays', wide, hallOf(wide.bays, wide.size), ...spots(wide, hallOf(wide.bays, wide.size)));

  // a block whose helpers fill its last slots (its first row ends on consoles), the normal grid and the compact one
  for (const compact of [false, true]) {
    const F = layoutDepartments([dep('a', 2, { helpers: ids('h', 8) }), dep('b', 1, { helpers: ids('k', 16) }), dep('c', 3, { helpers: ids('m', 4) })], { size: OPEN, compact });
    assert.ok(F.consoles.length >= 20, 'the consoles are there');
    clear(`helpers ${compact ? 'compact' : 'normal'}`, F, Ho, ...spots(F, Ho));
  }
  // a first row ending on a console slot: the main lamp at the east end, the same spot with 1, 2, 3 or 4 adepts there
  // (the same block width), in both grids
  for (const compact of [false, true]) for (const n of [1, 2]) {
    const at = [1, 2, 3, 4].map(h => {
      const F = layoutDepartments([dep('a', n, { helpers: ids('h', h) })], { size: OPEN, compact }), b = F.blocks[0];
      assert.equal(F.consoles.length, h);
      assert.ok(F.consoles.every(c => c.y < b.y + SLOT_H), 'the consoles in the first row');
      const [s] = mainSpots(F.blocks, Ho, F.desks);
      assert.equal(s.x, b.x + b.w - 3.5, `${compact ? 'compact' : 'normal'}, ${n} desks, ${h} adepts: the main lamp at the east end`);
      clear(`${compact ? 'compact' : 'normal'} ${n}+${h}`, F, Ho, ...spots(F, Ho));
      return [s.x, s.y, b.x + b.w];
    });
    assert.ok(at.every(p => p.join() === at[0].join()), `${compact ? 'compact' : 'normal'}, ${n} desks: one spot whatever the adepts ${JSON.stringify(at)}`);
  }

  // custom rooms (the west wing): inside the room, a main lamp per department; a room holding two departments has two
  const rules = [{ id: 'r1', color: '#aa0000' }, { id: 'r2', color: '#00aa00' }];
  const P = planLayout(null, [dep('a', 2, { room: 'r1' }), dep('b', 2, { room: 'r1' }), dep('c', 1, { room: 'r2' }), dep('d', 2)], 0, {}, { w: 700, h: 500 }, layoutDepartments, rules);
  const Hw = hallOf(P.bays, P.size, P.wing), [rw, sw] = spots(P, Hw);
  clear('west wing', P, Hw, rw, sw);
  const inRoom = (id, list) => list.filter(s => P.blocks.find(b => b.name === s.dept)?.room === id);
  assert.deepEqual(inRoom('r1', sw).map(s => s.dept).sort(), ['a', 'b'], 'the room holding two departments has two lamps');
  for (const R of Hw.rooms) for (const s of inRoom(R.id, sw.concat(rw))) assert.ok(s.x >= R.x && s.x <= R.x + R.w && s.y >= R.y && s.y <= R.y + R.h, `room ${R.id}: ${s.dept}'s lamp inside it`);
  assert.notDeepEqual(inRoom('r1', sw)[0], inRoom('r1', sw)[1], 'two departments of one room: two distinct spots');

  // the rooms plan: inside the room's cell, two departments of one room two lamps
  setHallPlan('rooms');
  try {
    const Pm = planLayout(null, [dep('a', 2, { room: 'r1' }), dep('b', 2, { room: 'r1', helpers: ids('h', 3) }), dep('c', 1, { room: 'r2' }), dep('d', 2)], 0, {}, { w: 700, h: 500 }, layoutDepartments, rules);
    const Hm = hallOf(Pm.bays, Pm.size, Pm.wing), [rm, sm] = spots(Pm, Hm);
    clear('rooms plan', Pm, Hm, rm, sm);
    for (const s of rm) { // the scribe lamp's whole box under the room's top line, not only its foot
      const Z = Pm.blocks.find(q => q.name === s.dept).zone;
      assert.ok(s.y - LAMP_SIZE[1] >= Z.y + 1, `rooms plan: ${s.id}'s scribe lamp below its room's top line`);
    }
    for (const s of sm.concat(rm)) {
      const b = Pm.blocks.find(q => q.name === s.dept), Z = b.zone;
      assert.ok(Z && s.x >= Z.x && s.x <= Z.x + Z.w && s.y >= Z.y && s.y <= Z.y + Z.h, `rooms plan: ${s.dept}'s lamp inside its room's cell`);
    }
    const two = sm.filter(s => Pm.blocks.find(b => b.name === s.dept)?.room === 'r1');
    assert.equal(two.length, 2, 'rooms plan: a room holding two departments has two lamps');
    assert.notDeepEqual(two[0], two[1]);
  } finally { setHallPlan('open'); }

  // an empty room's placeholder has no department, so no lamp
  const E = planLayout(null, [dep('a', 1)], 0, {}, { w: 700, h: 500 }, layoutDepartments, rules);
  assert.deepEqual(mainSpots(E.blocks, hallOf(E.bays, E.size, E.wing), E.desks).map(s => s.dept), ['a'], 'a room with nobody in it: no lamp');

  // a desk freed in its grace: no scribe lamp there, the main lamp stays where it was
  const full = planLayout(null, [dep('a', 3)], 0, {}, SCENE, layoutDepartments, []);
  const left = planLayout(full, [dep('a', 2)], 1000, {}, SCENE, layoutDepartments, []);
  assert.equal(left.desks.length, 3, 'the freed desk waits');
  assert.deepEqual(scribeSpots(left.desks, H0).map(s => s.id), ['a-0', 'a-1'], 'the free desk: no scribe lamp');
  assert.deepEqual(mainSpots(left.blocks, H0, left.desks), mainSpots(full.blocks, H0, full.desks), 'the main lamp does not move');

  // the desktop strip: on the plaque row, past the department's lecterns (I6's spots, their values then); a room's
  // cell carries none; no scribe lamp
  const strip = layoutStrip([dep('a', 2), dep('b', 1, { room: 'r1', roomColor: '#aa0000' }), dep('c', 3, { room: 'r1', roomColor: '#aa0000' })], { size: { w: 1400 } });
  const Hs = stripOf(1400), [rs, ss] = spots(strip, Hs);
  clear('strip', strip, Hs, rs, ss);
  assert.deepEqual(ss, [{ dept: 'a', x: 579, y: 20 }, { dept: 'b', x: 715, y: 20 }, { dept: 'c', x: 871, y: 20 }], 'strip: the spots of I6');
  for (const s of ss) {
    const b = strip.blocks.find(q => q.name === s.dept);
    assert.equal(s.y, FLOOR - 33, `strip: ${s.dept}'s lamp on the plaque row`);
    assert.ok(s.x > b.x + b.w - 1, `strip: ${s.dept}'s lamp past its lecterns`);
    for (const d of strip.desks) assert.ok(!hits(box(s, MAIN_SIZE), d, 22, 30), `strip: ${s.dept}'s lamp on a lectern`);
  }

  // the desktop column: on the plaque's row under the floor line, at the block's outer end, both sides (I6's spots)
  for (const [side, x] of [['left', 94], ['right', 122]]) {
    const size = { w: COL_W, h: 420 }, C = layoutColumn([dep('a', 3), dep('b', 6, { helpers: ids('h', 4) })], { size, side }), Hc = columnOf(size, C.floors, side), [rc, sc] = spots(C, Hc);
    clear(`column ${side}`, C, Hc, rc, sc);
    assert.deepEqual(sc, [{ dept: 'a', x, y: 115 }, { dept: 'b', x, y: 159 }], `column ${side}: the spots of I6`);
    sc.forEach((s, k) => {
      const fy = Hc.stops.get(`d:${C.floors[k]}`), q = box(s, MAIN_SIZE);
      assert.equal(s.y, fy + 13, `column ${side}: ${s.dept}'s lamp under its floor line`);
      assert.ok(q.x >= 0 && q.x + q.w <= COL_W, `column ${side}: ${s.dept}'s lamp inside the column`);
      assert.ok(s.y <= fy + 44 - 30, `column ${side}: ${s.dept}'s lamp above the next floor's lecterns`);
    });
  }
}

// The mailbox's corner (hallplan.js hallMailbox: Settings > Mailbox on with a repo set). Off, every hall's queue is
// exactly the base branch's: ui/fixtures/queue-base.json was written by running 7973248's ui/layout.js (before the
// mailbox), not this one. On, the open hall's west aisle slots start past the shelf (entry - 62); a switch either way
// gives the other hall (its own cache key), never a stale one.
{
  const fs = await import('node:fs');
  const BASE_QUEUE = JSON.parse(fs.readFileSync(new URL('./fixtures/queue-base.json', import.meta.url), 'utf8'));
  const SIZES = [SCENE, { w: 960, h: 520 }, { w: MAX_W, h: 297 }, { w: 450, h: 400 }, { w: 346, h: 680 }];
  const halls = () => {
    const out = {};
    for (const plan of ['open', 'rooms']) {
      setHallPlan(plan);
      for (const S of SIZES) for (const bays of [0, 2]) for (const wing of plan === 'open' ? [null, [{ id: 'rA', rows: 1 }]] : [null]) out[`${plan} ${S.w}x${S.h}+${bays}${wing ? ' wing' : ''}`] = hallOf(bays, S, wing);
    }
    setHallPlan('open');
    return out;
  };
  assert.ok(Object.keys(BASE_QUEUE).length >= 25, 'the fixture holds every case');
  setHallMailbox(false);
  const off = halls();
  assert.deepEqual(Object.keys(off), Object.keys(BASE_QUEUE));
  for (const [tag, H] of Object.entries(off)) {
    assert.deepEqual(H.queue.map(q => [q.x, q.y]), BASE_QUEUE[tag], `${tag}: the mailbox off, the queue as before the mailbox`);
    assert.ok(!H.mailbox, `${tag}: no mailbox corner`);
  }
  setHallMailbox(true);
  for (const [tag, H] of Object.entries(halls())) {
    assert.ok(H.mailbox, `${tag}: the mailbox corner kept`);
    assert.notEqual(H.key, off[tag].key, `${tag}: its own cache key`);
    const west = H.queue.filter(q => q.y > H.aisleY && q.x < H.entry.x);
    if (tag.startsWith('open')) assert.ok(west.every(q => q.x <= H.entry.x - 62), `${tag}: the west slots past the shelf`);
    else assert.deepEqual(H.queue.map(q => [q.x, q.y]), BASE_QUEUE[tag], `${tag}: the rooms plan's queue is in the Sanctum, unchanged`);
  }
  setHallMailbox(false);
  for (const [tag, H] of Object.entries(halls())) assert.deepEqual(H.queue.map(q => [q.x, q.y]), BASE_QUEUE[tag], `${tag}: switched off again, the queue as before`);
}

console.log('layout ok');
