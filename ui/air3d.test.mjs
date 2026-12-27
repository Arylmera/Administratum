// The 3D view's air (air3d.js; hall3d.js draws it): clouds on the sky glass, sparks over the braziers, the floor
// channels' pulses, the day's beams, each as the 39° view's (ambience.js, backwall.js, lighting.js).
import assert from 'node:assert/strict';

const ctx2d = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(4 * w * h), width: w, height: h })
  : k === 'measureText' ? t => ({ width: 3 * String(t).length }) : typeof k === 'string' ? () => ({ addColorStop() {} }) : undefined), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d() }), documentElement: { style: {}, classList: { toggle() {}, contains: () => false } } };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
globalThis.location = { search: '' };
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
globalThis.devicePixelRatio = 1;
const { setTheme, T, rgb } = await import('./theme.js');
await import('./themes.js');
const { loadAllArt } = await import('./sprites.js');
await loadAllArt();
const { setHallPlan } = await import('./hallplan.js');
const { hallOf, layoutDepartments, zonesOf, WALL } = await import('./layout.js');
const { ID, gateOf } = await import('./isohall.js');
const { vkey, meshOf } = await import('./vox3d.js');
const { windowInk } = await import('./vista.js');
const { placeOf } = await import('./scene39.js');
const S = await import('./scene.js');
const H3 = await import('./hall3d.js');
const { store } = await import('./settings.js');
const A = await import('./air3d.js');
const { wallArt } = await import('./wallart.js');
const { sparks, SPARK_N } = await import('./ambience.js');
const vals = b => [...b.vox.values()];

// ---- A1: every wall's windows found and their sky glass tagged for the shader's cloud, the packing read back as
// hall3d.js LIGHT reads it (kind = 2 + cloud: e = kind - 3, id = floor(e), wall = id % 4, a0 = id / 4, phase = fract / 0.99) ----
for (const plan of ['rooms', 'open']) for (const th of ['tier2', 'darwin', 'cyber']) {
  setHallPlan(plan); setTheme(th);
  const hall = hallOf(0, { w: 640, h: 400 }), W = H3.wallsOf(hall), w = wallArt().win[0].length, tag = `${plan} ${th}`;
  const wins = A.cloudTag(A.windowsOf(W.panes, W.U, W.V), w);
  for (const wall of ['north', 'west', 'south', 'east']) {
    const mine = wins.filter(x => x.wall === wall);
    assert.ok(mine.length >= 2, `A1 ${tag}: windows found on the ${wall} wall (${mine.length})`);
    // every pane of the wall in one window, none shared
    assert.equal(mine.reduce((n, x) => n + x.cells.length, 0), W.panes[wall].vox.size, `A1 ${tag}: the ${wall} panes all in its windows`);
  }
  for (const x of wins) {
    assert.ok(x.a1 - x.a0 <= w, `A1 ${tag}: a ${x.wall} window no wider than its art (${x.a1 - x.a0} <= ${w})`);
    for (const p of x.cells) {
      if (p.c !== 'u') { assert.equal(p.cloud, undefined, `A1 ${tag}: only the sky glass ('u') takes the cloud`); continue; }
      const e = 2 + p.cloud - 3, id = Math.floor(e), wall = id % 4, ph = (e - id) / 0.99;
      assert.deepEqual([wall, (id - wall) / 4], [['north', 'west', 'south', 'east'].indexOf(x.wall), x.left], `A1 ${tag}: a pane's window read back`);
      assert.ok(Math.abs(ph - x.phase) < 1e-9 && ph >= 0 && ph < 1, `A1 ${tag}: its phase read back`);
    }
  }
  // one phase a window: neighbours drift apart (backwall.js: rnd by the window)
  assert.ok(new Set(wins.map(x => x.phase)).size === wins.length, `A1 ${tag}: each window its own phase`);
}

// ---- A2: the sparks over the braziers' fires, as ambience.js's (same sparks, doubled to art px), none with the setting off ----
{
  setHallPlan('open'); setTheme('tier2');
  const hall = hallOf(0, { w: 640, h: 400 }), fires = H3.roomOf(hall).b.fires;
  assert.ok(fires.length >= 2, `A2: the braziers' fires found (${fires.length})`);
  assert.deepEqual(A.sparkSpots(fires, 3.2, 0), [], 'A2: no spark with Liveliness off');
  let seen = 0;
  for (let t = 0; t < 6; t += 0.25) {
    const s = A.sparkSpots(fires, t, 1);
    assert.ok(s.length <= fires.length * SPARK_N, 'A2: at most SPARK_N a fire');
    for (const [u, z, v] of s) {
      const f = fires.find(f => f[2] === v && Math.abs(f[0] - u) <= 14 && z >= Math.round(f[1]) && z <= f[1] + 53);
      assert.ok(f, `A2: a spark (${u},${z},${v}) rises over its fire`);
    }
    seen += s.length;
    // the same sparks as the 39° view's: as many as bright enough there
    const bright = fires.reduce((n, [u, , v]) => n + sparks(`${u},${v}`, t, SPARK_N).filter(p => p.a > 0.35).length, 0);
    assert.equal(s.length, bright, `A2: the 39° view's sparks at t ${t}`);
  }
  assert.ok(seen > 20, `A2: sparks over time (${seen})`);
}

// ---- A3: the open plan's floor pulses (ambience.js flowLights), none in the rooms plan nor with the setting off ----
{
  setTheme('tier2');
  setHallPlan('open'); const open = hallOf(0, { w: 640, h: 400 });
  setHallPlan('rooms'); const rooms = hallOf(0, { w: 640, h: 400 });
  assert.equal(A.pulseSpots(open, 120, 0).length, 0, 'A3: no pulse with Liveliness off');
  assert.equal(A.pulseSpots(rooms, 120, 1).length, 0, 'A3: no channel, no pulse in the rooms plan');
  const p = A.pulseSpots(open, 120, 1);
  assert.ok(p.length >= 2 && p.every(x => x.s > 0 && x.s <= 1 && x.u >= 0 && x.u <= 2 * open.w && x.v > 0), `A3: pulses on the open plan's channels (${JSON.stringify(p)})`);
  const beds = H3.roomOf(open).b.floors.filter(f => f.v1 - f.v0 === 10 && f.u1 - f.u0 > 100);
  assert.ok(beds.length >= p.length && p.every(x => beds.some(f => x.v === (f.v0 + f.v1) / 2)), `A3: each pulse in the middle of a channel (${p.map(x => x.v)}; ${beds.map(f => [f.v0, f.v1])})`);
  assert.notDeepEqual(A.pulseSpots(open, 150, 1).map(x => x.u), p.map(x => x.u), 'A3: they run with the flow');
}

// ---- A4: the day's beams: from the glass of each window on a wall in sight to the floor, FOOT px out, faded there;
// still with the setting off, breathing with it on ----
{
  setHallPlan('rooms'); setTheme('tier2');
  const hall = hallOf(0, { w: 640, h: 400 }), W = H3.wallsOf(hall), wins = A.cloudTag(A.windowsOf(W.panes, W.U, W.V), wallArt().win[0].length);
  const all = () => true, verts = f => Array.from({ length: f.length / 7 }, (_, i) => [...f.slice(7 * i, 7 * i + 7)]);
  const a = A.beamTris(wins, W.U, W.V, 5, 0, all), n = verts(a);
  assert.equal(n.length, wins.length * 12, 'A4: a shaft and a patch (two triangles each) a window');
  for (const [x, y, z, al, kind] of n) {
    assert.ok(x >= -40 && x <= W.U + 40 && z >= -40 && z <= W.V + 40, `A4: a beam inside the hall (${x},${z})`);
    if (kind === 1) assert.ok(y > 0 && y < 1 && al > 0, 'A4: the patch just over the floor');
    else assert.ok((y === 0) === (al === 0), `A4: a shaft lit at the glass, faded on the floor (${y}, ${al})`);
  }
  // the north wall's shafts fall FOOT px out from it, under their window
  const nN = verts(A.beamTris(wins, W.U, W.V, 5, 0, w => w === 'north'));
  for (const x of wins.filter(x => x.wall === 'north')) {
    const foot = nN.filter(([u, y, v, al, kind]) => kind === 0 && y === 0 && u >= x.a0 - 20 && u <= x.a1 + 20);
    assert.ok(foot.length && foot.every(p => p[2] === 152), `A4: a north shaft's foot 152 px out (${foot.map(p => p[2])})`);
  }
  assert.deepEqual([...A.beamTris(wins, W.U, W.V, 9, 0, all)], [...a], 'A4: still with Liveliness off');
  assert.notDeepEqual([...A.beamTris(wins, W.U, W.V, 9, 1, all)], [...A.beamTris(wins, W.U, W.V, 5, 1, all)], 'A4: moving with it on');
  const north = A.beamTris(wins, W.U, W.V, 5, 0, w => w === 'north');
  assert.equal(north.length / 7, wins.filter(x => x.wall === 'north').length * 12, 'A4: only the walls in sight');
}

// ---- A5: through the real draw (a fake WebGL2): the air drawn with the setting on, none of it off; the beams by day only ----
{
  const log = [];
  const gl = new Proxy({}, { get: (o, k) => (typeof k !== 'string' ? undefined : /^[A-Z0-9_]+$/.test(k) ? k
    : (...a) => { log.push([k, ...a]); return k.startsWith('create') || k === 'getUniformLocation' ? {} : { getShaderParameter: true, getProgramParameter: true, getParameter: 4096 }[k] ?? null; }) });
  setHallPlan('open'); setTheme('tier2');
  const hall = hallOf(0, { w: 640, h: 400 }), W = H3.wallsOf(hall);
  store.set('adm.cam3d', JSON.stringify({ yaw: 0.5, pitch: 0.6, dist: 1500, target: [W.U / 2, 0, W.V / 2], hall: `${hall.w}x${hall.h}` }));
  const h3 = H3.makeHall3D({ clientWidth: 1280, clientHeight: 715, width: 1, height: 1, addEventListener() {}, setPointerCapture() {}, getContext: () => gl });
  const run = (k, day) => {
    log.length = 0;
    h3.draw({ hall, level: { beams: day, dark: day ? 0.18 : 0.78 }, desks: [], blocks: [], consoles: [], live: { k, flow: 120, t: 4.1 } }, new Map(), 1);
    const inst = log.filter(l => l[0] === 'drawArraysInstanced').length, beams = log.filter(l => l[0] === 'blendFuncSeparate' && l[1] === 'ONE').length; // the beams' pass alone blends so
    const cloud = log.filter(l => l[0] === 'uniform4f' && l[2] === 4.1).map(l => l[3]); // cloud (t, alpha, w, h): its alpha
    return { inst, beams, cloud };
  };
  const off = run(0, true), on = run(1, true), night = run(1, false);
  const want = A.sparkSpots(H3.roomOf(hall).b.fires, 4.1, 1).length + A.pulseSpots(hall, 120, 1).length;
  assert.ok(want > 0, 'A5: the air has something to draw at t 4.1');
  assert.equal(on.inst - off.inst, want, `A5: one draw a spark and a pulse (${on.inst} - ${off.inst})`);
  assert.equal(off.beams, 1, `A5: by day the beams, the setting off too (as the 39° view's: still) (${off.beams})`);
  assert.equal(night.beams, 0, `A5: no beam by night (${night.beams})`);
  assert.ok(on.cloud.length >= 2 && on.cloud.every(a => a > 0) && off.cloud.length >= 2 && off.cloud.every(a => a === 0), `A5: the clouds' alpha with the setting on, none off (${on.cloud}; ${off.cloud})`);
}
console.log('air3d: ok');
