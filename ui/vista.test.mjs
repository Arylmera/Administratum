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
const { vistaOn, layerImage, coverAt, glassMap, glassOver, HAZE, LIT_SHARE, GLASS_DARK } = await import('./vista.js');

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
}
console.log('vista ok');
