// The 39° view's west wall dressed (isohall.js westInto): the north wall's windows and their hangings, at the places the
// 3D view gives its own west wall's (hall3d.js wallsOf; both by isohall.js unitsAlong).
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
const A = await import('./air3d.js');
const { westInto, roomPlan, renderHall39 } = await import('./isohall.js');
const { VS39 } = await import('./iso.js');

for (const plan of ['rooms', 'open']) for (const size of [{ w: 346, h: 248 }, { w: 640, h: 400 }, { w: 554, h: 330 }, { w: 900, h: 520 }, { w: 554, h: 792 }]) for (const th of ['tier2', 'darwin', 'cyber']) {
  setHallPlan(plan); setTheme(th);
  const hall = hallOf(0, size), tag = `${plan} ${size.w}x${size.h} ${th}`, P = roomPlan(hall);
  const calls = [], buf = { VX: VS39 / 2, decal: (map, plane, at, from, ztop, id) => calls.push({ map, plane, at, from, ztop, id }) };
  const { placed } = H3.roomOf(hall), out = westInto(buf, hall, placed, P), V = P.surfaces.find(s => s.name === 'west').v1;
  // W1: windows on it, on its plane, the north's window art, all inside the wall and none over another
  const wins = calls.filter(c => c.id === ID.window);
  assert.ok(wins.length >= 1, `W1 ${tag}: windows on the west wall (${wins.length} on ${V}; how many: W2)`);
  assert.ok(calls.every(c => c.plane === 'u' && c.at === 0), `W1 ${tag}: painted on the west wall's plane`);
  const spans = out.map(o => [o.v0, o.v1]).sort((a, b) => a[0] - b[0]);
  assert.ok(spans.every(([a, b]) => a >= 0 && b <= V), `W1 ${tag}: inside the wall (${JSON.stringify(spans)} in ${V})`);
  assert.ok(spans.every(([, b], i) => i === 0 || spans[i - 1][1] <= spans[i][0]), `W1 ${tag}: nothing over another (${JSON.stringify(spans)})`);
  assert.ok(calls.some(c => c.id === ID.decal), `W1 ${tag}: hangings beside them`);
  // W2: the same places as the 3D west wall's windows: each one's middle along the wall (from its south end) within 2 px
  const W = H3.wallsOf(hall), w3 = A.windowsOf(W.panes, W.U, W.V).filter(x => x.wall === 'west').map(x => (x.a0 + x.a1) / 2);
  const w2 = out.filter(o => o.name === 'window').map(o => V - (o.v0 + o.v1) / 2);
  // (one at an end may be left bare: twice as deep on this plane, it would pass the wall's end)
  assert.ok(w2.length <= w3.length && w2.length >= w3.length - 1, `W2 ${tag}: as many windows as the 3D west wall's, or one fewer (${w2.length}, ${w3.length})`);
  for (const a of w2) assert.ok(w3.some(b => Math.abs(a - b) <= 2), `W2 ${tag}: a window at ${a}, as the 3D view's (${w3})`);
}
// W3: the 39° view's hall drawn with it (renderHall39): window and hanging pixels on the west wall's plane, as on the north's
for (const plan of ['rooms', 'open']) {
  setHallPlan(plan); setTheme('tier2');
  const { buf } = renderHall39(hallOf(0, { w: 640, h: 400 })), on = id => { let n = 0; for (let i = 0; i < buf.id.length; i++) if (buf.id[i] === id && buf.world[3 * i] === 0 && buf.world[3 * i + 1] > 4) n++; return n; };
  assert.ok(on(ID.window) > 200 && on(ID.decal) > 50, `W3 ${plan}: the west wall drawn dressed (${on(ID.window)} window px, ${on(ID.decal)} hanging px)`);
}
// ---- the west wall's windows given the north ones' life (westwin.js): W4 a cloud on its glass, W5 a beam by day,
// W6 a light by night ----
{
  const { westFace, westBeamOf, westLight } = await import('./westwin.js');
  const { wallArt, WIN_Y } = await import('./wallart.js');
  const { drawLighting, project } = await import('./lighting.js');
  const { view, toScreen } = await import('./view.js');
  const { RES } = await import('./sprites.js');
  setHallPlan('rooms'); setTheme('tier2');
  const hall = hallOf(0, { w: 640, h: 400 }), { anchors } = renderHall39(hall), west = anchors.west, art = wallArt(), w = art.win[0].length;
  // the anchors: the windows westInto painted
  const calls = [], { placed } = H3.roomOf(hall);
  const painted = westInto({ VX: VS39 / 2, decal() {} }, hall, placed, roomPlan(hall)).filter(o => o.name === 'window').map(({ v0, v1 }) => ({ v0, v1 }));
  assert.deepEqual(west, painted, 'W4: renderHall39 anchors the west windows painted');
  assert.ok(west.length >= 2, `W4: west windows to give life (${west.length})`);
  const at = (F, lx, ly) => F.p0.map((p, i) => p + lx * F.du[i] + ly * F.dv[i]);
  for (const o of west) {
    // W4: the art drawClouds lays at (x + winDx, WIN_Y), w / RES wide, lands on the painted window: its left column
    // at the span's v1 end, its right at v0, its top row at the decal's top
    const F = westFace(o), l = F.x + art.winDx;
    assert.deepEqual(at(F, l, WIN_Y).map(Math.round), [0, o.v1, 2 * (WALL - WIN_Y)], `W4: the cloud's art top-left on the window (${at(F, l, WIN_Y)})`);
    assert.equal(Math.round(at(F, l + w / RES, WIN_Y)[1]), o.v0, 'W4: its right edge at the other end of the span');
    // W5: the beam from the glass inside the span, at the glass's foot, out on the floor
    const b = westBeamOf(o), [A, B, C, D] = b.pts;
    assert.ok(A[1] > WALL + o.v0 / 2 && B[1] < WALL + o.v1 / 2 && A[1] < B[1], `W5: the beam's top along the glass (${A[1]}..${B[1]})`);
    assert.ok(A[0] === 0 && A[2] === WALL - (art.winBottom - 1) && C[2] === 0 && C[0] === 76 && D[0] === 76, 'W5: from the wall at the foot of the glass to the floor 76 px out');
    // W6: its night light on the wall, as high as a north window's (scene.js staticLights), at the window's middle
    const L = westLight(o), wh = art.winBottom - WIN_Y;
    assert.ok(L.z === 2 && L.h === WALL - (WIN_Y + wh * 12 / 17) && Math.abs(2 * (L.y - WALL) - (o.v0 + o.v1) / 2) < 1e-9, `W6: the light on the wall at the window (${JSON.stringify(L)})`);
  }
  // W5: drawn by drawLighting by day, one shape a window; none by night
  const fills = (level, beams) => { let n = 0; const g = new Proxy({}, { get: (o, k) => (k === 'fill' ? () => n++ : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : typeof k === 'string' ? () => {} : undefined), set: () => true }); drawLighting(g, [], level, 1, 100, 100, [], 0, beams); return n; };
  const bs = west.map(westBeamOf);
  assert.equal(fills({ beams: true, dark: 0.1, glow: 0 }, bs), bs.length, 'W5: a beam a west window by day');
  assert.equal(fills({ beams: false, dark: 0.8, glow: 0 }, bs), 0, 'W5: none by night');
  // W6: in the 39° view the light sits h up the wall: the same point h px higher on screen than its foot
  const was = view.mode; view.mode = '39';
  const L = westLight(west[0]), p = project(L), [, y0] = toScreen(L.x, L.y);
  view.mode = was;
  assert.ok(Math.abs(y0 - p.y - L.h) < 1, `W6: the light up the wall, not on the floor (${y0} - ${p.y} vs ${L.h})`);
}
console.log('westwall: ok');
