// The vista's pure model (vista.js, spec 2026-12-19-vista-design.md): the layers' pixels by world x (R1) and the
// window glass's two-tone silhouette, sampled in the wall's plane (R3). A hand-built VISTA: a mid with a spire and a
// stack whose top edge crosses the window, a near with one opaque column where mid is clear, a field of 'w' pixels
// big enough (4000 px, 1000 lit cells drawn) that day, night and two repeats each light a few.
import assert from 'node:assert/strict';

globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };
const { T, setTheme } = await import('./theme.js');
await import('./themes.js');
const { VISTA, loadAllArt } = await import('./sprites.js');
await loadAllArt(); // before the fixture: no late art load refills VISTA over it
setTheme('tier2');
const { settings } = await import('./settings.js');
const { WIN_Y, wallArt } = await import('./wallart.js');
const { vistaOn, windowInk, layerImage, coverAt, glassMap, glassOver, HAZE, LIT_SHARE, GLASS_DARK, SMOKE, smokeOf } = await import('./vista.js');
const { checkVista, FIRE_MAX } = await import('./artcheck.js');
const { THEMES, resolve } = await import('./theme.js');

const fill = (w, h, at) => Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => at(r, c)).join(''));
const P = 120; // the near column, in plane px
const LAYERS = {
  far: { rows: fill(16, 10, () => '2'), horizon: 5 },
  // mid, 40 wide: a spire at columns 10..13 from row 30, the stack from row 70 down
  mid: { rows: fill(40, 120, (r, c) => (r >= 70 || (r >= 30 && c >= 10 && c <= 13) ? '3' : '.')), horizon: 100 },
  // near, 200 wide: slot 2 in its top-left corner (above any window), one opaque column at P, a 'w' field below the horizon
  near: { rows: fill(200, 120, (r, c) => (r >= 100 ? 'w' : c === P ? '4' : r === 0 && c < 4 ? '2' : '.')), horizon: 100 },
};
const use = layers => { for (const k of Object.keys(VISTA)) delete VISTA[k]; Object.assign(VISTA, layers); };
use(LAYERS);
settings.backdrop = 'vista';
assert.equal(vistaOn(), true, 'a vista and the Vista setting');

// R1: layerImage
{
  const a = layerImage('near', false, 0, 200), b = layerImage('near', false, 0, 200);
  assert.deepEqual([a.width, a.height], [200, 120]);
  assert.deepEqual(a.data, b.data, 'the same layer, day and span give the same bytes');
  const day = layerImage('near', true, 0, 200);
  assert.notDeepEqual(day.data, a.data, 'day and night differ');
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const litSet = (img, isDay) => {
    const [r, g, b] = hex((isDay ? T.ink.vistaDay : T.ink.vistaNight).lit), out = new Set();
    for (let i = 0; i < img.width * img.height; i++) if (img.data[4 * i] === r && img.data[4 * i + 1] === g && img.data[4 * i + 2] === b && img.data[4 * i + 3] === 255) out.add(i);
    return out;
  };
  const lit = { night: litSet(a, false), day: litSet(day, true) };
  assert.ok(lit.night.size >= 5 * 4 && lit.day.size >= 5 * 4, `a few lit cells by day (${lit.day.size / 4}) and night (${lit.night.size / 4})`);
  assert.ok(lit.night.size <= 4 * 1000 * 0.05, 'few lit at night');
  assert.notDeepEqual([...lit.night].sort(), [...lit.day].sort(), 'day and night light different windows');
  // only 'w' pixels light, never '.' (transparent) nor a slot
  for (const i of lit.night) assert.equal(LAYERS.near.rows[Math.floor(i / 200)][i % 200], 'w');
  assert.equal(a.data[3], 255, 'slot 2 opaque'); assert.equal(a.data[4 * 10 + 3], 0, "'.' transparent");
  // a 'w' pixel not lit is slot 1, hazed: every unlit 'w' pixel has the one colour
  const unlit = new Set();
  for (let i = 100 * 200; i < 120 * 200; i++) if (!lit.night.has(i)) unlit.add([0, 1, 2, 3].map(k => a.data[4 * i + k]).join());
  assert.equal(unlit.size, 1, 'an unlit window is one colour (slot 1)');
  // two repeats of the layer light different cells: world x, not the wrapped x
  const next = litSet(layerImage('near', false, 200, 200), false);
  assert.ok(next.size >= 5 * 4, 'the second repeat lights some');
  assert.notDeepEqual([...next].sort(), [...lit.night].sort(), 'the second repeat lights other windows');
  // a span starting mid-layer: column c is world x0 + c (the same pixels as the full layer's, shifted)
  const part = layerImage('near', false, 50, 20);
  for (let r = 0; r < 120; r++) for (let c = 0; c < 20; c++) for (let k = 0; k < 4; k++) assert.equal(part.data[4 * (r * 20 + c) + k], a.data[4 * (r * 200 + 50 + c) + k]);
  // haze: far's slot 2 closer to haze than near's slot 2, in both inks
  assert.ok(HAZE.near >= 0.25 && Object.values(HAZE).every(h => h <= HAZE.far), 'every layer hazed, far the most');
  for (const isDay of [true, false]) {
    const ink = isDay ? T.ink.vistaDay : T.ink.vistaNight, hz = hex(ink.haze);
    const d = px => Math.hypot(...[0, 1, 2].map(k => px[k] - hz[k]));
    const far = layerImage('far', isDay, 0, 16).data, near = layerImage('near', isDay, 0, 200).data;
    assert.ok(d(far.slice(0, 3)) < d(near.slice(0, 3)), `${isDay ? 'day' : 'night'}: far nearer the haze than near`);
    assert.deepEqual([...near.slice(0, 3)], hex(ink[2]).map((v, k) => Math.round(v + (hz[k] - v) * HAZE.near)), 'near slot 2 mixed toward haze by HAZE.near');
  }
  assert.ok(LIT_SHARE.night <= 0.02 && LIT_SHARE.day < LIT_SHARE.night);
}

// R3: the glass silhouette
{
  const win = wallArt().win, horizonPy = 2 * (WIN_Y + win.length / 2); // the windows' bottom, in plane px
  assert.equal(horizonPy, 2 * wallArt().winBottom);
  const opaque = (L, px, py) => { const c = L.rows[py - horizonPy + L.horizon]?.[((px % L.rows[0].length) + L.rows[0].length) % L.rows[0].length]; return c !== undefined && c !== '.'; };
  const px0 = 100, out = glassMap(win, px0);
  assert.equal(glassMap(win, px0), out, 'cached: the same rows object');
  assert.equal(out.length, win.length);
  let changed = 0, kept = 0;
  const nearOnly = new Set();
  for (let j = 0; j < win.length; j++) for (let i = 0; i < win[j].length; i++) {
    const c = win[j][i], o = out[j][i], px = px0 + i, py = 2 * WIN_Y + j;
    if (c === 'u' || c === 'v') {
      const cover = opaque(LAYERS.mid, px, py) || opaque(LAYERS.near, px, py);
      assert.equal(o, cover ? c.toUpperCase() : c, `glass cell ${i},${j}`);
      if (cover) { changed++; if (!opaque(LAYERS.mid, px, py)) nearOnly.add(i); } else kept++;
    } else assert.equal(o, c, `cell ${i},${j} ('${c}') untouched`);
  }
  assert.ok(changed > 0 && kept > 0, `some glass building (${changed}), some glass (${kept})`);
  assert.deepEqual([...nearOnly], [P - px0], 'near covers only its own column');
  assert.ok(new Set(win.join('')).has('k'), 'the fixture window has lead');
  // the near column moved one px east: its cells move with it
  const out2 = glassMap(win, px0 - 1);
  assert.notDeepEqual(out2, out);
  // off: the input itself
  settings.backdrop = 'plates';
  assert.equal(vistaOn(), false); assert.equal(glassMap(win, px0), win, 'Plates: the window as drawn');
  settings.backdrop = 'vista';
  use({});
  assert.equal(vistaOn(), false); assert.equal(glassMap(win, px0), win, 'no vista: the window as drawn');
  use(LAYERS);
  assert.notEqual(glassMap(win, px0), win, 'the vista back: the silhouette again');
  // glassOver: the glass inks plus the darker building shades, one object per day and theme
  const mixHex = (h, a) => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, '0')).join('');
  for (const day of [true, false]) {
    const glass = day ? T.ink.windowDay : T.ink.windowNight, o = glassOver(day);
    assert.equal(glassOver(day), o, 'stable');
    assert.deepEqual(o, { ...glass, U: mixHex(glass.u, GLASS_DARK), V: mixHex(glass.v, GLASS_DARK) });
  }
  // windowInk: a window that paints its own scene sets windowVistaDay / Night, laid over its glass inks under the vista
  // only (Plates keeps the window's own, spec R2); glassOver follows it
  const keep = [T.ink.windowVistaDay, T.ink.windowVistaNight];
  T.ink.windowVistaDay = { u: '#101820', g: '#101820' }; T.ink.windowVistaNight = { u: '#05080c' };
  try {
    for (const day of [true, false]) {
      const own = day ? T.ink.windowDay : T.ink.windowNight, over = day ? T.ink.windowVistaDay : T.ink.windowVistaNight;
      assert.deepEqual(windowInk(day), { ...own, ...over }, `${day ? 'day' : 'night'}: the vista's glass over the window's`);
      T.gen++; assert.equal(glassOver(day).u, over.u, 'glassOver takes it'); assert.equal(glassOver(day).v, own.v, 'a slot it leaves keeps the window glass');
      settings.backdrop = 'plates'; assert.deepEqual(windowInk(day), own, 'Plates: the window own inks'); settings.backdrop = 'vista';
    }
  } finally { [T.ink.windowVistaDay, T.ink.windowVistaNight] = keep; if (!keep[0]) delete T.ink.windowVistaDay; if (!keep[1]) delete T.ink.windowVistaNight; T.gen++; }
  // windowVistaGlass: the chars a window paints its scene with turn to glass under the vista, covered and coloured as
  // 'u'; a window of only such a char ('n') goes through glassMap as a window of 'u' does
  const nWin = win.map(r => r.replace(/u/g, 'n')), uOut = glassMap(win.map(r => r.replace(/v/g, 'u')), px0);
  T.ink.windowVistaGlass = 'n'; T.gen++;
  try {
    assert.deepEqual(glassMap(nWin.map(r => r.replace(/v/g, 'n')), px0), uOut, 'the scene chars cover and clear as u');
    assert.equal(windowInk(true).n, windowInk(true).u, 'coloured as the glass');
    settings.backdrop = 'plates'; assert.equal(glassMap(nWin, px0), nWin, 'Plates: the scene as drawn'); settings.backdrop = 'vista';
  } finally { delete T.ink.windowVistaGlass; T.gen++; }
}
// F/S: the always-lit char 'f' (fires, pours, glows, signs) and the smoke char 's' (plumes, steam)
{
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // a layer of 'f', 's' and a slot: 'f' is the ink's own lit colour at every pixel, day and night, unhazed and never
  // hashed; 's' the fixed smoke (haze toward slot 2 by SMOKE), unhazed again; both opaque
  use({ near: { rows: fill(64, 4, (r, c) => (r === 0 ? 'f' : r === 1 ? 's' : r === 2 ? '2' : '.')), horizon: 3 } });
  for (const isDay of [true, false]) {
    const ink = isDay ? T.ink.vistaDay : T.ink.vistaNight, img = layerImage('near', isDay, 0, 64).data, px = i => [...img.slice(4 * i, 4 * i + 4)];
    for (let c = 0; c < 64; c++) assert.deepEqual(px(c), [...hex(ink.lit), 255], `${isDay ? 'day' : 'night'}: f at ${c} lit`);
    for (let c = 0; c < 64; c++) assert.deepEqual(px(64 + c), [...smokeOf(isDay), 255], `${isDay ? 'day' : 'night'}: s at ${c} the smoke`);
    const want = hex(ink.haze).map((v, k) => Math.round(v + (hex(ink[2] ?? ink[1])[k] - v) * SMOKE));
    assert.deepEqual(smokeOf(isDay), want, 'the smoke: haze mixed toward slot 2 by SMOKE');
  }
  // smoke is no building behind the glass; a fire is
  use({ mid: { rows: fill(8, 4, (r, c) => (c < 4 ? 's' : 'f')), horizon: 4 } });
  const base = 2 * wallArt().winBottom;
  assert.equal(coverAt(1, base - 2), false, 'smoke: the glass stays glass');
  assert.equal(coverAt(5, base - 2), true, 'a fire: building');
  use(LAYERS);
  // the smoke never lighter than the haze, day and night, in every theme
  assert.ok(SMOKE > 0 && SMOKE < 1);
  for (const id of Object.keys(THEMES)) {
    setTheme(id);
    for (const isDay of [true, false]) assert.ok(lum(smokeOf(isDay)) <= lum(hex((isDay ? T.ink.vistaDay : T.ink.vistaNight).haze)) + 1e-9, `${id} ${isDay ? 'day' : 'night'}: the smoke no lighter than the haze`);
  }
  setTheme('tier2');
  // checkVista: f and s in any layer (not slots); f at most FIRE_MAX of a layer's ink (the restraint)
  const inks = { day: { 1: '#000000', 2: '#111111', sky: ['#000000', '#ffffff'], haze: '#222222', deep: '#000000', lit: '#eeeeee' } };
  inks.night = { ...inks.day };
  const sheet = rows => ({ frames: { mid: rows }, anchors: { mid: { horizon: rows.length - 1 } }, tiles: {}, meta: {} });
  const body = (n, f) => [...Array.from({ length: n - 1 }, (_, r) => (r < f ? 'f' : r < f + 3 ? 's' : '2').padEnd(1, '.')), '1'];
  const at = Math.floor(FIRE_MAX * 200); // 200 px of ink: at most this many f
  assert.deepEqual(checkVista(sheet(body(200, at)), inks), [], `${at} f in 200 px of ink: within FIRE_MAX`);
  const over = checkVista(sheet(body(200, at + 1)), inks);
  assert.equal(over.length, 1, JSON.stringify(over)); assert.match(over[0], /^vista: 'mid': .*'f'.* at most/, over[0]);
  assert.ok(FIRE_MAX >= 0.01 && FIRE_MAX <= 0.015, 'about 1.5 % at most');
}
console.log('vista ok');
