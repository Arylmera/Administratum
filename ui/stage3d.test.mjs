// The 3D views' stage (stage3d.js): every piece and every actor of the layout once, seated at its own desk, nobody at
// rest inside a piece. The pictures themselves are compared by hand with tools/shot.mjs.
import assert from 'node:assert/strict';

globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };
const { setTheme } = await import('./theme.js');
await import('./themes.js');
const { loadAllArt } = await import('./sprites.js');
await loadAllArt();
setTheme('tier2');
const { setHallPlan } = await import('./hallplan.js');
const { hallOf, WALL } = await import('./layout.js');
const { stageOf, ROT } = await import('./stage3d.js');

const session = (i, more = {}) => ({ id: `s${i}`, name: `s${i}`, dept: ['A', 'B', 'C'][i % 3], cwd: 'C:/x', status: 'busy', sinceMs: 0, helpers: [], context: { tokens: 1, model: 'claude-opus-5-5' }, ...more });
const seen = [];
for (const plan of ['open', 'rooms']) for (const n of [0, 1, 12, 40]) {
  setHallPlan(plan);
  const roster = Array.from({ length: n }, (_, i) => session(i));
  const view = { hall: hallOf(2), desks: [], consoles: [], blocks: [] };
  // the desks in a row, three art widths apart: the stage's own rules, not the layout's (layout.test.mjs)
  view.desks = roster.map((s, i) => ({ id: s.id, x: 10 + 32 * (i % 10), y: WALL + 20 + 40 * Math.floor(i / 10) })).concat([{ id: null, x: 10, y: WALL + 190 }]);
  const actors = new Map(roster.map((s, i) => [s.id, { id: s.id, s, x: view.desks[i].x + 10, y: view.desks[i].y + 30, pose: i % 4 === 3 ? 'walk' : 'desk', dir: 'right', path: [], target: {}, t: 0, walked: 0 }]));
  const st = stageOf(view, actors, 0, { feet: [], halves: () => ({ hu: 10, hv: 8 }) });
  assert.equal(st.pieces.length, n + 1, `${plan} ${n}: every desk once`);
  assert.equal(st.pieces.filter(p => p.on).length, n, `${plan} ${n}: the manned ones lit, not the empty one`);
  assert.deepEqual(st.figures.map(f => f.a.id).sort(), roster.map(s => s.id).sort(), `${plan} ${n}: every scribe once`);
  for (const f of st.figures) {
    if (f.a.pose === 'desk') { assert.equal(f.seat?.id, f.a.id, 'seated at its own desk'); assert.equal(f.rot, ROT.N, 'facing it'); assert.ok(f.z > f.seat.v + f.seat.k.d, 'on its south side'); }
    else { assert.equal(f.seat, null, 'a walker has no seat'); assert.equal(f.x, Math.round(2 * f.a.x), 'a walker keeps its spot'); assert.equal(f.rot, ROT.E, 'facing its way'); }
  }
  seen.push(st.figures.length);
}
assert.deepEqual(seen, [0, 1, 12, 40, 0, 1, 12, 40]);
// one at rest away from its desk is moved out of what it would stand in; one leaving is not drawn
const box = { u0: 180, u1: 220, v0: 80, v1: 120 }, a = { id: 'q', s: session(1), x: 100, y: WALL + 50, pose: 'queue', dir: 'up', path: [], target: {}, t: 0 };
const one = m => stageOf({ hall: hallOf(0), desks: [] }, new Map([['q', m]]), 0, { feet: [box], halves: () => ({ hu: 10, hv: 8 }) }).figures;
const [f] = one(a);
assert.ok(f.x + 10 <= box.u0 || f.x - 10 >= box.u1 || f.z + 8 <= box.v0 || f.z - 8 >= box.v1, `out of the box (${f.x}, ${f.z})`);
assert.equal(one({ ...a, leaving: true }).length, 0, 'leaving: gone');
console.log('stage3d: ok');
