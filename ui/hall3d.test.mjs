// The 3D view's hall (hall3d.js): its floor painting, its light and its floor edge. Plan:
// docs/superpowers/plans/2026-12-19-vista-r3-light.md.
import assert from 'node:assert/strict';

globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };
const { setTheme, T } = await import('./theme.js');
await import('./themes.js');
const { loadAllArt } = await import('./sprites.js');
await loadAllArt();
setTheme('tier2');
const { setHallPlan } = await import('./hallplan.js');
const { hallOf, WALL } = await import('./layout.js');
const { ID } = await import('./isohall.js');
const H3 = await import('./hall3d.js');

// ---- the floors (B3): a strip (the rooms plan's Sanctum carpet, the open plan's channels and sills) over its floor ----
// Every texel a strip covers is painted as the strips alone paint it (their own order kept where they cross) (the 39° view lays a strip over its floor), in
// both plans. The rooms plan's sanctum strip is the carpet the review found missing.
for (const plan of ['rooms', 'open']) {
  setHallPlan(plan);
  const hall = hallOf(plan === 'rooms' ? 12 : 2), floors = H3.roomOf(hall).b.floors, U = 2 * hall.w, V = 2 * (hall.h - WALL);
  const strips = floors.filter(f => f.id === ID.strip);
  assert.ok(strips.length >= 1, `${plan}: the plan has strips (${strips.length})`);
  assert.ok(floors.some(f => f.id === ID.floor), `${plan}: and floors under them`);
  const all = H3.floorPixels(floors, U, V, T.px), own = H3.floorPixels(strips, U, V, T.px); // the strips alone, in their own order
  let n = 0, bad = 0;
  for (let i = 0; i < own.length; i += 4) {
    if (!own[i + 3]) continue;
    n++; if (own[i] !== all[i] || own[i + 1] !== all[i + 1] || own[i + 2] !== all[i + 2]) bad++;
  }
  assert.ok(n > 1000, `${plan}: the strips cover texels (${n})`);
  assert.equal(bad, 0, `${plan}: every strip texel shows the strip, not the floor under it (${bad} of ${n} wrong)`);
}
setHallPlan('open');

// ---- the light (B1, B2, F2; plan tasks 2) ----
const { THEMES } = await import('./theme.js');
const { SCRIBE39, SKY } = await import('./sprites.js');
const SKY_BODIES = () => [...SKY.bodies];
const { rgb } = await import('./theme.js');
const { VoxBuf, meshOf, FLAME } = await import('./vox3d.js');
const { build39, sheetOf } = await import('./faces.js');
const { settings } = await import('./settings.js');
const SHIPPED = ['tier2', 'forge', 'xenos', 'night', 'contrast', 'cyber', 'orbital', 'corpo', 'rain', 'matrix', 'synth', 'tower', 'vault', 'darwin'];
assert.ok(SHIPPED.every(id => THEMES[id]), 'every shipped world registered');
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// a scribe's front (its S frame, the first step), mean luminance 0..255 of its coloured pixels: this test's own reading
const scribeLum = () => {
  let s = 0, n = 0;
  for (const row of SCRIBE39.S[0]) for (const c of row) { if (c === '.' || !T.px[c]) continue; s += lum(rgb(T.px[c])); n++; }
  return s / n;
};
// L1: night, a figure with no lamp near (the worst spot): lit by the night ambient (a vertical face: sky 0.5, the
// shader's 0.6 + 0.4 sky = 0.8) and the figure fill alone, its luminance (0..255) between FIG_LO (never black) and
// FIG_HI (no brighter than Ordo Administratum's and the Arcane Tower's scribes by their candles: the hall stays dark),
// in every shipped world, under Vista and under Plates.
const FIG_LO = 6, FIG_HI = 11;
for (const backdrop of ['vista', 'plates']) {
  settings.backdrop = backdrop;
  for (const id of SHIPPED) {
    setTheme(id);
    if (backdrop === 'vista') { // the night ambient leans toward the world's night haze (Plates: no world, the moon's blue)
      const hue = c => c.map(x => x / lum(c)), d = (a, b) => Math.hypot(...hue(a).map((x, i) => x - hue(b)[i])), hz = rgb(T.ink.vistaNight.haze);
      settings.backdrop = 'plates'; const moon = H3.hallLight().amb; settings.backdrop = 'vista';
      assert.ok(d(H3.hallLight().amb, hz) < d(moon, hz) - 0.05, `${id}: the night ambient toward the world's haze (${d(H3.hallLight().amb, hz).toFixed(2)} < ${d(moon, hz).toFixed(2)})`);
    }
    const L = H3.hallLight(), k = L.amb.map((a, i) => 0.8 * a + L.fill[i]), f = scribeLum() * lum(k);
    assert.ok(f >= FIG_LO, `${backdrop} ${id}: a scribe at night with no lamp near is never black (${f.toFixed(1)} >= ${FIG_LO})`);
    assert.ok(f <= FIG_HI, `${backdrop} ${id}: and no brighter than the candle-lit worlds (${f.toFixed(1)} <= ${FIG_HI})`);
    assert.ok(lum(L.amb) <= 0.14, `${backdrop} ${id}: the night ambient stays dim (${lum(L.amb).toFixed(3)})`);
  }
}
// L2: day, the world tints the hall's sky light (never a cast: each channel within 15 % of the others, its luminance
// 1) and turns the sun toward its largest sky body by at most 25°, its height kept: the scribes' faces the first view
// sees (yaw 0.55) keep at least 0.9 of today's daylight. Under Plates (no world drawn): today's light exactly.
const SUN0 = (s => s.map(x => x / Math.hypot(...s)))([0.45, 0.8, 0.35]), facing = [Math.sin(0.55), 0, Math.cos(0.55)];
const dayOn = (L, n) => lum(L.skyT) * (0.42 * 0.5 + 0.30) + 0.55 * Math.max(0, n[0] * L.sun[0] + n[1] * L.sun[1] + n[2] * L.sun[2]);
const az = s => Math.atan2(s[0], -s[2]) * 180 / Math.PI;
let turned = 0;
for (const id of SHIPPED) {
  setTheme(id);
  settings.backdrop = 'plates';
  const P = H3.hallLight();
  assert.deepEqual(P.skyT, [1, 1, 1], `${id}: Plates, no tint`);
  assert.ok(P.sun.every((x, i) => Math.abs(x - SUN0[i]) < 1e-9), `${id}: Plates, today's sun`);
  settings.backdrop = 'vista';
  const L = H3.hallLight();
  assert.ok(Math.abs(lum(L.skyT) - 1) < 0.02, `${id}: the tint keeps the light's strength (${lum(L.skyT).toFixed(3)})`);
  assert.ok(Math.max(...L.skyT) / Math.min(...L.skyT) <= 1.15, `${id}: a tint, never a cast (${L.skyT.map(x => x.toFixed(2))})`);
  assert.ok(Math.abs(L.sun[1] - SUN0[1]) < 1e-9 && Math.abs(Math.hypot(...L.sun) - 1) < 1e-9, `${id}: the sun as high as today's`);
  const d = ((az(L.sun) - az(SUN0) + 540) % 360) - 180;
  assert.ok(Math.abs(d) <= 25 + 1e-9, `${id}: the sun turned ${d.toFixed(1)}° (25 at most)`);
  const B = SKY_BODIES(), b = B.sort((p, q) => q.rows.length * q.rows[0].length - p.rows.length * p.rows[0].length)[0];
  if (b) { const want = ((b.az - az(SUN0) + 540) % 360) - 180, cap = Math.max(-25, Math.min(25, want)); assert.ok(Math.abs(d - cap) < 1e-6, `${id}: toward its ${b.name} (${want.toFixed(1)}° away): turned ${d.toFixed(1)}°, want ${cap.toFixed(1)}°`); turned++; }
  else assert.ok(Math.abs(d) < 1e-9, `${id}: no sky body, today's sun`);
  const ratio = dayOn(L, facing) / dayOn({ sun: SUN0, skyT: [1, 1, 1] }, facing);
  assert.ok(ratio >= 0.9, `${id}: the faces the first view sees keep ${ratio.toFixed(2)} of today's daylight (>= 0.9)`);
}
assert.ok(turned >= 5, `worlds with a sky body turn the sun (${turned})`);
// L3: each light in its own pixels' colour: a world whose desk 'flame' is a screen (Neon Grid's) lights in the
// screen's colour, not the candles' orange; Ordo Administratum's candle stays warm
{
  const deskTint = id => { setTheme(id); const b = new VoxBuf(); build39(b, sheetOf('DESK'), 0, 0, 1); const m = meshOf([{ b }], p => { const h = T.px[p.c]; if (!h) return null; const c = rgb(h); return c.map(x => x / 255); }); assert.equal(m.tints.length, m.lights.length, `${id}: a colour a light`); return m.tints.slice(0, 3); };
  const t2 = deskTint('tier2'), cy = deskTint('cyber');
  assert.ok(t2[0] >= t2[1] && t2[1] >= t2[2] && t2[0] - t2[2] > 0.4, `tier2: the candle warm (${t2.map(x => x.toFixed(2))})`);
  assert.ok(cy[2] > cy[0] || cy[1] > cy[0], `cyber: its desk's light the screen's cool colour (${cy.map(x => x.toFixed(2))})`);
  assert.ok(Math.hypot(...cy.map((x, i) => x - FLAME[i])) > 0.3, 'cyber: not the fixed flame orange');
}
// L4: the screens (a desk's slate, a console's monitor, a room computer's screen) are dim lights, in their glass's colour
for (const id of ['tier2', 'cyber']) {
  setTheme(id);
  for (const name of ['DESK', 'CONSOLE', 'ROOMCOG']) { // a desk's slate is a screen set in it
    const L = H3.screensOf(sheetOf(name));
    assert.equal(L.length, 1, `${id} ${name}: one screen light (${L.length})`);
    const [u, z, v, map, k] = L[0];
    assert.ok(map.length > 0 && k > 0 && k < 1, `${id} ${name}: dim (${k}), its glass's pixels`);
    assert.ok(z > 0 && v >= 0, `${id} ${name}: in front of its glass, above the floor (u ${u}, z ${z}, v ${v})`);
  }
}
setTheme('tier2'); settings.backdrop = 'vista';

// L5: the real draw() on a recording fake WebGL2: the light's uniforms are hallLight()'s, in both programs (the voxels'
// and the floor's); fig is 1 for a figure's draw (the Magos) and 0 for the room's; every light sent has its colour
{
  const ctx2d = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(4 * w * h), width: w, height: h })
    : k === 'measureText' ? t => ({ width: 3 * String(t).length }) : typeof k === 'string' ? () => ({ addColorStop() {} }) : undefined), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.document.createElement = () => ({ width: 1, height: 1, getContext: () => ctx2d() });
  globalThis.document.documentElement ??= { style: {}, classList: { toggle() {}, contains: () => false } };
  globalThis.getComputedStyle ??= () => ({ getPropertyValue: () => '' });
  globalThis.location ??= { search: '' };
  const mem = new Map();
  globalThis.localStorage ??= { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  globalThis.devicePixelRatio = 1;
  const log = []; let id = 0;
  const gl = new Proxy({}, { get: (o, k) => {
    if (typeof k !== 'string') return undefined;
    if (/^[A-Z0-9_]+$/.test(k)) return k === 'COLOR_BUFFER_BIT' ? 0x4000 : k === 'DEPTH_BUFFER_BIT' ? 0x100 : k;
    return (...a) => {
      log.push([k, ...a]);
      if (k.startsWith('create')) return { id: ++id };
      if (k === 'getUniformLocation') return { id: ++id, name: a[1], prog: a[0].id };
      return { getShaderParameter: true, getProgramParameter: true, getExtension: null, getParameter: 4096, getShaderInfoLog: '', getProgramInfoLog: '' }[k];
    };
  } });
  const canvas = { clientWidth: 800, clientHeight: 500, width: 1, height: 1, addEventListener() {}, setPointerCapture() {}, getContext: () => gl };
  setHallPlan('rooms'); setTheme('cyber'); settings.backdrop = 'vista';
  const hall = hallOf(4), h3 = H3.makeHall3D(canvas), L = H3.hallLight();
  h3.draw({ hall, level: { beams: false, dark: 0.78 }, desks: [], blocks: [], consoles: [] }, new Map(), 1000);
  const sets = (name, fn) => log.filter(l => l[0] === fn && l[1]?.name === name);
  for (const [name, want] of [['amb', L.amb], ['fill', L.fill], ['skyT', L.skyT], ['sun', L.sun]]) {
    const s = sets(name, 'uniform3fv');
    assert.equal(s.length, 2, `${name}: set in both programs (${s.length})`);
    for (const l of s) assert.deepEqual([...l[2]], want, `${name}: hallLight()'s value`);
  }
  const progs = new Set(sets('fig', 'uniform1f').map(l => l[1].prog));
  assert.equal(progs.size, 2, 'fig: set in both programs');
  const draws = log.map((l, i) => [l, i]).filter(([l]) => l[0] === 'drawArraysInstanced' && l[2] === 0 && l[3] === 6).map(([, i]) => i);
  const figAt = i => { for (let j = i; j >= 0; j--) if (log[j][0] === 'uniform1f' && log[j][1]?.name === 'fig') return log[j][2]; return null; };
  const vals = draws.map(figAt);
  assert.ok(vals.includes(1) && vals.includes(0), `fig: 0 for the room, 1 for the Magos (${vals.join('')})`);
  assert.equal(vals[0], 0, 'the room drawn unfilled');
  const lp = sets('lp', 'uniform3fv'), lc = sets('lc', 'uniform3fv'), nl = sets('nl', 'uniform1i');
  assert.ok(nl[0][2] > 0 && lp.length === 2 && lc.length === 2 && lp[0][2].length === lc[0][2].length && lp[0][2].length === 3 * nl[0][2], `every light (${nl[0][2]}) has its colour`);
  setTheme('tier2'); setHallPlan('open');
}

console.log('hall3d: ok');
