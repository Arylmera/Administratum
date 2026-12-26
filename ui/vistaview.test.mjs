// The vista's canvas side (vistaview.js, spec 2026-12-19-vista-design.md, "39° view: the corners"): the cached layer
// strips, the corners' one horizontal horizon 40 % down the north wall's drop, the corners baked under the hall (sky,
// layers on that line, depths, drop shadow), and the frame's cut: the hall's shape kept, then the corners laid under it.
// A recording canvas (node has none): every call and property write logged, in order.
import assert from 'node:assert/strict';

let made = 0, puts = 0;
function fakeCanvas() {
  const log = [], cv = { width: 0, height: 0, log, id: made++ };
  const state = { canvas: cv, globalCompositeOperation: 'source-over', globalAlpha: 1, imageSmoothingEnabled: true,
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(4 * w * h) }),
    createLinearGradient: (...a) => { const gr = { args: a, stops: [] }; gr.addColorStop = (o, c) => gr.stops.push([o, c]); log.push({ op: 'createLinearGradient', a, gr }); return gr; } };
  const g = new Proxy(state, {
    get: (t, k) => (k in t ? t[k] : (...a) => { if (k === 'putImageData') puts++; log.push({ op: String(k), a }); }),
    set: (t, k, v) => { log.push({ op: `${String(k)}=`, v }); t[k] = v; return true; },
  });
  cv.getContext = () => g;
  return cv;
}
globalThis.document = { createElement: () => fakeCanvas() };

const { T, setTheme, defineTheme } = await import('./theme.js');
await import('./themes.js');
const { VISTA, RES, ART, loadAllArt, loadArt } = await import('./sprites.js');
await loadAllArt();
// A world with no vista, defined here so no shipped world going vista makes it stale: its own window art (a copy of the
// base WINDOW in its own walls sheet) and no vista of its own, so it shows none (sprites.js: the vista follows the window).
const NO_VISTA = 'test-novista';
defineTheme({ id: NO_VISTA, name: 'No vista' });
ART.themed[NO_VISTA] = { walls: { frames: { WINDOW: [...ART.base.walls.frames.WINDOW] }, anchors: {}, tiles: {} } };
await loadArt(NO_VISTA);
setTheme(NO_VISTA);
assert.equal(Object.keys(VISTA).length, 0, `${NO_VISTA}: its own window and no vista of its own, so no vista`);
setTheme('tier2');
const { settings } = await import('./settings.js');
settings.backdrop = 'vista';
const { view, sceneSize, toScreen } = await import('./view.js');
const { hallOf } = await import('./layout.js');
const { REPEATS } = await import('./vista.js');
const { strip, cornerHorizon, bakeCorners, cutToHall, HORIZON_DROP, SKY_H, DEPTH_AT, tiles, syncMargins, backdropChanged } = await import('./vistaview.js');
const { wallArt } = await import('./wallart.js');

assert.deepEqual(Object.keys(VISTA).sort(), ['far', 'low', 'mid', 'near'], 'the default theme has the four layers');
view.mode = '39';

// cornerHorizon: 40 % down the north wall's drop (its two wall-top corners), one value for the scene.
assert.equal(HORIZON_DROP, 0.4);
const drop = hall => { sceneSize(hall); const y0 = toScreen(0, 0)[1], y1 = toScreen(hall.w, 0)[1]; return { y0, y1 }; };
{
  const hall = hallOf(0);
  assert.equal(hall.w, 346, 'the default hall is 346 px');
  const { y0, y1 } = drop(hall);
  assert.equal(y1 - y0, 115, 'the 346 px hall drops 115 logical px from the NW peak to the NE corner (spec: -62 to +53)');
  const h = cornerHorizon(hall);
  assert.equal(h, y0 + 0.4 * 115, 'the horizon is 40 % down the drop');
  assert.ok(h > y0 && h < y1, 'between the two wall tops');
  // a bigger hall: its own drop, the same fraction, a different line
  const big = { w: 500, h: 300 }, d = drop(big), hb = cornerHorizon(big);
  assert.notEqual(d.y1 - d.y0, 115);
  assert.ok(Math.abs((hb - d.y0) / (d.y1 - d.y0) - 0.4) < 1e-9, 'the same fraction on a bigger hall');
  assert.notEqual(hb, h, 'a bigger hall moves the horizon');
  sceneSize(hall);
}

// strip: REPEATS layer widths, cached by theme, light and layer; a new theme generation builds a new one.
{
  assert.equal(REPEATS, 3);
  const s = strip('mid', true);
  assert.equal(s.width, 3 * 544);
  assert.equal(s.height, VISTA.mid.rows.length);
  assert.equal(strip('mid', true), s, 'the same canvas on a repeat');
  assert.notEqual(strip('mid', false), s, 'night is its own strip');
  assert.ok(s.log.some(e => e.op === 'putImageData'), 'the strip is the layer image');
  const gen = T.gen;
  setTheme(NO_VISTA); setTheme('tier2'); // away and back: the same id is no switch
  assert.ok(T.gen > gen, 'a theme switch bumps the generation');
  assert.equal(VISTA.mid.rows[0].length, 544, 'the tier2 vista is back');
  assert.notEqual(strip('mid', true), s, 'a new generation, a new strip');
}

// The 39° depths' look (round three, Fable B11, Antigravity B7: the corner under the west floor was a flat deep slab):
// a gradient g from the horizon row Y (art px; dev: to the canvas's px) to the scene's bottom. Its colour on the row of
// the hall's SW floor corner (the bottom-left wedge) is clearly not deep; it darkens down the rows and is never lighter
// than the haze; and down to the lowest layer's bottom it is today's tuned depths (haze -> deep over DEPTH_AT).
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
function colourAt(gr, y) { // the gradient's colour at canvas row y, linear between its stops
  const [y0, y1] = [gr.args[1], gr.args[3]], t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0))), st = gr.stops;
  let i = st.findIndex(s => s[0] >= t); if (i <= 0) return hexRgb(st[Math.max(0, i)][1]);
  const [a, b] = [st[i - 1], st[i]], f = b[0] === a[0] ? 1 : (t - a[0]) / (b[0] - a[0]);
  return hexRgb(a[1]).map((v, k) => v + (hexRgb(b[1])[k] - v) * f);
}
function depthsLook(deep, hall, Y, ink, what, dev = a => a) {
  const gr = deep.gr, deepRgb = hexRgb(ink.deep), hazeRgb = hexRgb(ink.haze);
  const corner = dev(toScreen(0, hall.h)[1] * RES), c = colourAt(gr, corner);
  assert.ok(c.reduce((s, v, k) => s + Math.abs(v - deepRgb[k]), 0) >= 9, `${what}: the SW corner's row is not deep (${c.map(Math.round)} vs ${deepRgb})`);
  const rows = Array.from({ length: 50 }, (_, i) => gr.args[1] + (i / 49) * (gr.args[3] - gr.args[1]));
  rows.reduce((prev, y) => { const l = lum(colourAt(gr, y)); assert.ok(l <= prev + 1e-9, `${what}: darker down the rows`); return l; }, lum(hazeRgb));
  const bottom = Math.max(...['far', 'mid', 'near', 'low'].filter(n => VISTA[n]).map(n => Y - VISTA[n].horizon + VISTA[n].rows.length));
  const t = Math.min(1, (bottom - Y) / (DEPTH_AT * RES)), want = hazeRgb.map((v, k) => v + (deepRgb[k] - v) * t);
  colourAt(gr, dev(bottom)).forEach((v, k) => assert.ok(Math.abs(v - want[k]) <= 1.5, `${what}: today's depths at the layers' bottom`));
}

// bakeCorners: sky above the horizon, the layers far to low with their horizon row on it, tiled across from x 0, the
// depths below, then the hall's drop shadow.
for (const day of [true, false]) {
  const hall = hallOf(0), S = sceneSize(hall), h39 = { canvas: { width: S.w * RES, height: S.h * RES } };
  const c = bakeCorners(S, hall, h39, day), log = c.log, ink = day ? T.ink.vistaDay : T.ink.vistaNight;
  assert.deepEqual([c.width, c.height], [S.w * RES, S.h * RES]);
  const Y = Math.round(cornerHorizon(hall) * RES);
  // the sky: a gradient sky[0] -> sky[1] ending on the horizon, filled from y 0 down to it
  const grads = log.filter(e => e.op === 'createLinearGradient');
  const sky = grads.find(e => e.gr.stops.length && e.gr.stops[0][1] === ink.sky[0]);
  assert.ok(sky, 'a sky gradient');
  assert.deepEqual(sky.gr.stops, [[0, ink.sky[0]], [1, ink.sky[1]]]);
  assert.deepEqual(sky.a, [0, Y - SKY_H * RES, 0, Y], 'the sky gradient ends on the horizon');
  const skyFill = log.findIndex((e, i) => e.op === 'fillRect' && log.slice(0, i).reverse().find(f => f.op === 'fillStyle=')?.v === sky.gr);
  assert.ok(skyFill >= 0, 'the sky is filled');
  assert.deepEqual(log[skyFill].a, [0, 0, c.width, Y], 'from y 0 down to the horizon');
  // the depths: haze -> deep from the horizon down to the scene's bottom (39°, round three B7: no flat deep corner)
  const deep = grads.find(e => e.gr.stops.some(s => s[1] === ink.deep));
  assert.ok(deep, 'a depths gradient');
  assert.deepEqual(deep.a, [0, Y, 0, S.h * RES], "the depths reach deep on the scene's bottom");
  assert.deepEqual([deep.gr.stops[0], deep.gr.stops.at(-1)], [[0, ink.haze], [1, ink.deep]]);
  depthsLook(deep, hall, Y, ink, `corners ${day ? 'day' : 'night'}`);
  // the layers: each strip drawn with its horizon row on Y, tiled from x 0 across the canvas, far first
  const draws = log.map((e, i) => ({ ...e, i })).filter(e => e.op === 'drawImage');
  const firsts = [];
  for (const name of ['far', 'mid', 'near', 'low']) {
    const s = strip(name, day), mine = draws.filter(e => e.a[0] === s && e.a[2] === Y - VISTA[name].horizon); // low: its smog sheets lie lower (below)
    assert.ok(mine.length > 0, `${name} is drawn`);
    mine.forEach((e, n) => assert.deepEqual(e.a.slice(1), [n * s.width, Y - VISTA[name].horizon], `${name} tile ${n} on the horizon`));
    const last = mine.at(-1).a[1];
    assert.ok(last < c.width && last + s.width >= c.width, `${name} covers the width`);
    firsts.push(mine[0].i);
  }
  assert.deepEqual([...firsts].sort((a, b) => a - b), firsts, 'far, mid, near, low in that order');
  assert.ok(skyFill < firsts[0], 'the sky under the layers');
  // the drop shadow: the hall's silhouette drawn off canvas, its shadow brought in, 6 logical px down, after the layers
  const sh = draws.find(e => e.a[0] === h39.canvas);
  assert.ok(sh && sh.i > firsts.at(-1), 'the shadow after the layers');
  const before = log.slice(0, sh.i);
  const last = op => before.filter(e => e.op === op).at(-1)?.v;
  assert.equal(last('shadowOffsetY='), 6 * RES);
  assert.equal(sh.a[1] + last('shadowOffsetX='), 0, 'the shadow lands on the hall');
  assert.ok(last('shadowBlur=') > 0);
  assert.ok(sh.a[1] + c.width <= 0, 'the silhouette itself is off the canvas');
}

// The 39° sky's fit (round three, B8): the corners and the margins both place the bodies through skyFit (the hall's width
// centred on the scene, the top under SKY_TOP), on the same art px rows. Xenos: two moons, one high (up 150).
{
  const { skyCanvases, skyFit } = await import('./vistaview.js'), { skyAt } = await import('./vista.js'), { SKY } = await import('./sprites.js');
  setTheme('xenos'); view.mode = '39';
  const hall = { w: 554, h: 366 }, S = sceneSize(hall), Y = Math.round(cornerHorizon(hall) * RES), fit = skyFit(hall);
  assert.ok(SKY.bodies.length >= 2 && fit, 'xenos has bodies; 39° has a fit');
  const c = bakeCorners(S, hall, { canvas: { width: S.w * RES, height: S.h * RES } }, true), cvs = skyCanvases(true).bodyCv;
  SKY.bodies.forEach((b, i) => {
    const at = skyAt(b, S.w * RES, Y, fit), d = c.log.find(e => e.op === 'drawImage' && e.a[0] === cvs[i]);
    assert.deepEqual(d.a.slice(1, 3), [at.x, at.y], `corners: ${b.name} at the fitted place`);
    assert.notDeepEqual(at, skyAt(b, S.w * RES, Y), `${b.name}: the fit moves it (the gate can tell)`);
  });
  setTheme('tier2');
}

// The smog sea (round three, D25 O1, coordinator's gate): the corner wedge under the hall's west floor, as the reference
// view shows it (rooms hall, 1280x800, scale 2, centred: logical x from (S.w - 628) / 2), replayed from the corners'
// recorded draw calls (an oracle apart from the code: the gradient's stops and each strip's own pixels, composited in
// order at their globalAlpha; the drop shadow, a blur, is left out). Every shipped world, day and night: the wedge has
// texture (each row's luminance spread, averaged over the rows, at least TEXTURE of the haze's luminance; the depths
// alone are flat across a row) and stays dark (its mean at most DARK of the haze's luminance). A world with no ground
// (vista3d "none": Orbital, whose `low` is sparse debris in the void) keeps the darkness cap and no texture floor.
// Measured (rooms, the replay): the weakest texture Darwin's by day, 0.74 (1.4 % of its haze: its `low` is 95 % one
// slot); the lightest Tower's by day, 52 % of its haze; the depths alone (104c326) 0.00.
const TEXTURE = 0.012, DARK = 0.55, { WALL } = await import('./layout.js');
function wedgeOf(hall, day) {
  const S = sceneSize(hall), Y = Math.round(cornerHorizon(hall) * RES), c = bakeCorners(S, hall, { canvas: { width: S.w * RES, height: S.h * RES } }, day);
  const ink = day ? T.ink.vistaDay : T.ink.vistaNight, srcOf = new Map();
  for (const s of [...['far', 'mid', 'near', 'low'].filter(n => VISTA[n]).map(n => strip(n, day)), ...(VISTA.low ? [strip('low', day, true)] : [])]) srcOf.set(s, s.log.find(e => e.op === 'putImageData').a[0]);
  const [nx, ny] = toScreen(0, WALL), [sx, sy] = toScreen(0, hall.h), [ex, ey] = toScreen(hall.w, hall.h);
  const below = (x, y) => (x <= sx ? true : x <= nx ? y > sy + (x - sx) * (ny - sy) / (nx - sx) : false) && y > sy + (x - sx) * (ey - sy) / (ex - sx);
  const x0 = Math.ceil((S.w - Math.min(S.w, 1256 / 2)) / 2 * RES), rows = [];
  for (let ay = Y; ay < c.height; ay += 2) {
    const row = [];
    for (let ax = x0; ax < c.width; ax += 2) if (below(ax / RES, ay / RES)) row.push([ax, ay]);
    if (row.length >= 8) rows.push(row);
  }
  let fill = null, alpha = 1;
  const px = new Map();
  for (const e of c.log) {
    if (e.op === 'fillStyle=') fill = e.v;
    else if (e.op === 'globalAlpha=') alpha = e.v;
    else if (e.op === 'fillRect' && fill?.stops) for (const r of rows) for (const [ax, ay] of r) {
      const [fx, fy, fw, fh] = e.a; if (ax >= fx && ax < fx + fw && ay >= fy && ay < fy + fh) px.set(`${ax} ${ay}`, colourAt(fill, ay));
    }
    else if (e.op === 'drawImage' && srcOf.has(e.a[0])) {
      const img = srcOf.get(e.a[0]), [dx, dy] = [e.a[1], e.a[2]];
      for (const r of rows) for (const [ax, ay] of r) {
        const u = ax - dx, v = ay - dy;
        if (u < 0 || v < 0 || u >= img.width || v >= img.height) continue;
        const p = 4 * (v * img.width + u);
        if (!img.data[p + 3]) continue;
        const was = px.get(`${ax} ${ay}`) ?? [0, 0, 0];
        px.set(`${ax} ${ay}`, was.map((w, k) => alpha * img.data[p + k] + (1 - alpha) * w));
      }
    }
  }
  const lums = rows.map(r => r.map(([ax, ay]) => lum(px.get(`${ax} ${ay}`))));
  const all = lums.flat(), mean = all.reduce((a, b) => a + b, 0) / all.length;
  const spread = r => { const m = r.reduce((a, b) => a + b, 0) / r.length; return Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / r.length); };
  return { n: all.length, mean, texture: lums.reduce((a, r) => a + spread(r), 0) / lums.length, haze: lum(hexRgb(ink.haze)) };
}
{
  const { THEMES } = await import('./theme.js');
  view.mode = '39';
  const hall = { w: 554, h: 366 }, seen = [];
  for (const id of Object.keys(THEMES).filter(i => !i.startsWith('test-')).sort()) {
    setTheme(id);
    for (const day of [true, false]) {
      const w = wedgeOf(hall, day), what = `${id} ${day ? 'day' : 'night'}`;
      seen.push(`${what} mean ${w.mean.toFixed(1)} texture ${w.texture.toFixed(2)} haze ${w.haze.toFixed(1)}`);
      if (process.env.SMOG_LOG) console.log(seen.at(-1));
      assert.ok(w.n > 2000, `${what}: the wedge sampled (${w.n})`);
      if (T.vista3d !== 'none') assert.ok(w.texture >= TEXTURE * w.haze, `${what}: the wedge has texture (${w.texture.toFixed(2)} under ${(TEXTURE * w.haze).toFixed(2)})`);
      assert.ok(w.mean <= DARK * w.haze, `${what}: the wedge stays dark (${w.mean.toFixed(1)} over ${(DARK * w.haze).toFixed(1)})`);
    }
  }
  setTheme('tier2');
}

// cutToHall: the hall's shape kept (today's destination-in), then the corners laid under it, then back to source-over.
{
  const S = { w: 100, h: 50 }, ops = cv => cv.log.map(e => (e.op === 'drawImage' ? `draw:${e.a[0].id}:${e.a.slice(1).join(',')}` : e.op === 'globalCompositeOperation=' ? e.v : e.op));
  const back = fakeCanvas(), corners = fakeCanvas(), g = fakeCanvas();
  back.vista = corners;
  cutToHall(g.getContext('2d'), back, S);
  assert.deepEqual(ops(g), ['destination-in', `draw:${back.id}:0,0,100,50`, 'destination-over', `draw:${corners.id}:0,0,100,50`, 'source-over']);
  const plain = fakeCanvas(), g2 = fakeCanvas();
  plain.vista = null;
  cutToHall(g2.getContext('2d'), plain, S);
  assert.deepEqual(ops(g2), ['destination-in', `draw:${plain.id}:0,0,100,50`, 'source-over'], 'no vista: today\'s cut, no destination-over');
}

// The margins (#vista, spec "Around the stage"): one strip tiled from the scene's origin in device px.
// tiles: x_n = originX + round(n * tileW * k), each w the gap to the next edge: contiguous, no drift against the exact
// edge n * tileW * k (a per-tile rounded width drifts a fraction of a px per tile), a pan shifts every tile alike.
for (const k of [1, 1.93, 0.965, 2.5]) {
  const W = 1632, step = W * k;
  for (const [o, from, to] of [[0, 0, 4000], [-7, -20000, 20000], [311, 0, 2561], [5, 5, 6]]) {
    const ts = tiles(o, k, W, from, to);
    assert.ok(ts.length > 0, 'some tiles');
    assert.ok(ts[0].x <= from && ts.at(-1).x + ts.at(-1).w >= to, `covers [${from}, ${to}) at k ${k}`);
    assert.ok(ts[0].x + ts[0].w > from && ts.at(-1).x < to, 'no tile wholly outside');
    ts.forEach((t, i) => {
      if (i) assert.equal(t.x, ts[i - 1].x + ts[i - 1].w, `contiguous at k ${k}, tile ${t.n}`);
      if (i) assert.equal(t.n, ts[i - 1].n + 1);
      assert.ok(Math.abs(t.x - (o + t.n * step)) <= 0.5, `tile ${t.n} on its exact edge at k ${k} (no drift)`);
      assert.ok(Number.isInteger(t.x) && Number.isInteger(t.w) && t.w > 0);
    });
    // a pan of d: the same tiles by index, each x + d, the same widths
    for (const d of [1, -1, 13, -250]) {
      const byN = new Map(tiles(o + d, k, W, from + d, to + d).map(t => [t.n, t]));
      assert.equal(byN.size, ts.length, 'the same tiles cover the shifted range');
      for (const t of ts) assert.deepEqual(byN.get(t.n), { n: t.n, x: t.x + d, w: t.w }, `tile ${t.n} shifted by ${d} at k ${k}`);
    }
  }
}

// syncMargins: a fake page (root class list, header, #vista with its canvas, the stage), the call log on the canvas.
const classes = new Set(), vcv = fakeCanvas();
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
const vistaEl = { style: { top: '' }, firstElementChild: vcv, querySelector: () => vcv, getBoundingClientRect: () => { const top = Number.parseFloat(vistaEl.style.top) || 0; return rect(0, top, 1000, 600 - top); } }; // fixed, bottom 0 in a 600 px page
const header = { getBoundingClientRect: () => rect(0, 0, 1000, 42) };
Object.assign(globalThis.document, {
  documentElement: { classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), contains: c => classes.has(c) } },
  getElementById: id => (id === 'vista' ? vistaEl : null),
  querySelector: q => (q === 'header' ? header : null),
});
globalThis.devicePixelRatio = 1;
const stage = { getBoundingClientRect: () => rect(140, 90, 700, 500) };
const margins = (o = {}) => syncMargins({ stage, pan: { x: -40, y: 0 }, scale: 2, day: true, hall: hallOf(0), ...o });
const reset = () => { view.mode = 'flat'; view.strip = view.three = false; settings.backdrop = 'vista'; setTheme('tier2'); backdropChanged({}, () => {}); };
{
  reset();
  for (const mode of ['flat', '39']) {
    view.mode = mode; backdropChanged({}, () => {});
    assert.equal(margins(), true, `${mode}: drawn`);
    assert.ok(classes.has('vista'), `${mode}: html.vista with a vista`);
    assert.equal(vistaEl.style.top, '42px', 'under the header');
    assert.deepEqual([vcv.width, vcv.height], [1000, 558], 'the backing store is the element in device px');
  }
  const off = [['plates', () => { settings.backdrop = 'plates'; }], ['off', () => { view.mode = '39'; settings.backdrop = 'off'; }],
    ['no vista', () => setTheme(NO_VISTA)], ['strip', () => { view.strip = true; }], ['three', () => { view.three = true; }]];
  for (const [what, set] of off) {
    reset(); margins(); assert.ok(classes.has('vista'));
    set();
    assert.equal(margins(), false, `${what}: nothing drawn`);
    assert.ok(!classes.has('vista'), `${what}: no html.vista`);
  }
  reset(); // the fixture world goes: later checks walk the built-in themes only
  const { THEMES } = await import('./theme.js');
  delete THEMES[NO_VISTA]; delete ART.themed[NO_VISTA];
}
// the draw: sky and depths fixed to the scene, each layer's horizon row on the scene's horizon, from the scene origin
const odd = { w: 500, h: 301 }; // a hall whose corners' horizon falls between two art px (asserted below)
for (const [mode, dpr, hall] of [['flat', 1, hallOf(0)], ['39', 1, hallOf(0)], ['39', 1.5, hallOf(0)], ['39', 1.5, odd], ['39', 1.25, odd]]) {
  reset(); view.mode = mode; globalThis.devicePixelRatio = dpr;
  sceneSize(hall);
  if (hall === odd) assert.ok(!Number.isInteger(cornerHorizon(hall) * RES), 'the fixture reaches a fractional horizon');
  vcv.log.length = 0;
  const pan = { x: -40.4, y: -3.6 };
  margins({ pan, hall });
  const k = 2 * dpr / RES, ox = Math.round((140 + Math.round(pan.x)) * dpr), oy = Math.round((90 - 42 + Math.round(pan.y)) * dpr);
  const Y = Math.round((mode === '39' ? cornerHorizon(hall) : wallArt().winBottom) * RES), dev = a => oy + Math.round(a * k);
  const log = vcv.log, ink = T.ink.vistaDay;
  const grads = log.filter(e => e.op === 'createLinearGradient');
  assert.deepEqual(grads.find(e => e.gr.stops[0]?.[1] === ink.sky[0]).a, [0, dev(Y - SKY_H * RES), 0, dev(Y)], `${mode} ${dpr}: the sky ends on the horizon`);
  const deep = grads.find(e => e.gr.stops.some(s => s[1] === ink.deep));
  assert.deepEqual(deep.a, [0, dev(Y), 0, dev(mode === '39' ? sceneSize(hall).h * RES : Y + DEPTH_AT * RES)], "the depths start on it, end on the scene's bottom in 39°");
  if (mode === '39') depthsLook(deep, hall, Y, ink, `margins ${dpr}`, dev);
  else assert.deepEqual(deep.gr.stops.map(([o, c]) => [o, c.toLowerCase()]).filter(([o]) => o === 0 || o === 1), [[0, ink.haze], [1, ink.deep]], "flat: today's depths");
  const draws = log.map((e, i) => ({ ...e, i })).filter(e => e.op === 'drawImage'), firsts = [];
  for (const name of ['far', 'mid', 'near', 'low']) {
    const s = strip(name, true), mine = draws.filter(e => e.a[0] === s && e.a[6] === dev(Y - VISTA[name].horizon)); // low: its smog sheets lie lower
    const want = tiles(ox, k, s.width, 0, vcv.width);
    assert.equal(mine.length, want.length, `${mode} ${dpr}: ${name} tiled across`);
    mine.forEach((e, n) => assert.deepEqual(e.a.slice(1), [0, 0, s.width, s.height, want[n].x, dev(Y - VISTA[name].horizon), want[n].w, dev(Y - VISTA[name].horizon + s.height) - dev(Y - VISTA[name].horizon)], `${name} tile ${n}`));
    firsts.push(mine[0].i);
  }
  assert.deepEqual([...firsts].sort((a, b) => a - b), firsts, 'far first, low last');
  if (mode === '39' && dpr === 1) {
    // k = 1: the margin's layer rows land where the corners put them (bakeCorners: Y - horizon), shifted by the origin
    assert.equal(k, 1);
    assert.equal(draws.find(e => e.a[0] === strip('mid', true)).a[6], oy + Y - VISTA.mid.horizon, 'the corners\' horizon, continued');
  }
}
globalThis.devicePixelRatio = 1;
// the margins place the 39° bodies through the same fit as the corners (B8): xenos, from the scene's origin
{
  const { skyCanvases, skyFit } = await import('./vistaview.js'), { skyAt } = await import('./vista.js'), { SKY } = await import('./sprites.js');
  reset(); setTheme('xenos'); view.mode = '39'; backdropChanged({}, () => {});
  const hall = { w: 554, h: 366 }, pan = { x: -40, y: -3 };
  vcv.log.length = 0;
  margins({ pan, hall });
  const S = sceneSize(hall), Y = Math.round(cornerHorizon(hall) * RES), fit = skyFit(hall), k = 2 / RES, ox = 140 - 40, oy = 90 - 42 - 3, cvs = skyCanvases(true).bodyCv;
  SKY.bodies.forEach((b, i) => {
    const at = skyAt(b, S.w * RES, Y, fit), d = vcv.log.find(e => e.op === 'drawImage' && e.a[0] === cvs[i]);
    assert.deepEqual(d.a.slice(1, 3), [ox + Math.round(at.x * k), oy + Math.round(at.y * k)], `margins: ${b.name} at the fitted place`);
  });
  // and continue the corners' smog sea: each sheet's body and crests on the same rows, at the sheet's alpha
  const { smogSheets } = await import('./vistaview.js'), sheets = smogSheets(hall, Y), body = strip('low', true), crest = strip('low', true, true);
  assert.ok(sheets.length >= 2, 'the rooms hall has a smog sea');
  for (const sh of sheets) for (const [cv, a] of [[body, sh.alpha], [crest, sh.crest]]) {
    const i = vcv.log.findIndex(e => e.op === 'drawImage' && e.a[0] === cv && e.a[6] === oy + Math.round(sh.y * k));
    assert.ok(i > 0, `margins: the sheet at ${sh.y} drawn`);
    assert.equal(vcv.log.slice(0, i).reverse().find(e => e.op === 'globalAlpha=').v, a, 'at its alpha');
  }
  reset();
}
// the key: the same call draws nothing; a pan blits the cached strips (no new canvas, no putImageData); night redraws
{
  reset(); view.mode = '39';
  margins(); margins({ day: false }); margins(); // both lights' strips warm
  vcv.log.length = 0;
  assert.equal(margins(), false, 'the same key: no redraw');
  assert.equal(vcv.log.length, 0, 'no call at all');
  const m0 = made, p0 = puts;
  assert.equal(margins({ pan: { x: -41, y: 0 } }), true, 'a 1 px pan redraws');
  assert.ok(vcv.log.some(e => e.op === 'drawImage'), 'by blitting the strips');
  assert.equal(made, m0, 'no canvas made by a pan');
  assert.equal(puts, p0, 'no strip rebuilt by a pan');
  assert.equal(margins({ pan: { x: -41, y: 0 }, scale: 2.5 }), true, 'a new scale redraws');
  assert.equal(margins({ pan: { x: -41, y: 0 }, scale: 2.5, day: false }), true, 'night redraws');
  assert.equal(made, m0, 'still no new canvas');
  // backdropChanged: the cached backgrounds dropped, the margin's key cleared, one redraw at once
  const bg = { 'tier2:day:x': 1, 'tier2:night:x': 2 };
  let redraws = 0;
  backdropChanged(bg, () => { redraws++; });
  assert.deepEqual(Object.keys(bg), [], 'every cached background dropped');
  assert.equal(redraws, 1, 'one redraw at once');
  assert.equal(margins({ pan: { x: -41, y: 0 }, scale: 2.5, day: false }), true, 'the same key draws again after a backdrop change');
}

// The page: #vista before the stage (under it, no z-index), its three hide rules, the vignette (not in 39°); app.js wires
// the margins before the frame's throttle and the Backdrop setting's hook to backdropChanged.
{
  const fs = await import('node:fs');
  const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
  const html = read('./index.html');
  assert.ok(html.includes('<div id="vista" aria-hidden="true"><canvas></canvas></div>'), '#vista markup');
  assert.ok(html.indexOf('id="vista"') < html.indexOf('<main id="stage">'), '#vista before the stage');
  const css = read('./css/hall.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].split(',').map(s => s.trim()), body: m[2] }));
  const hides = sel => rules.some(r => r.sel.includes(sel) && /display:\s*none/.test(r.body));
  assert.ok(hides('html.three .edge'), 'H2: hall.css hides the edge arrows in 3D (the 2D pan\'s, last placed there)');
  for (const sel of ['html.strip #vista', 'html.three #vista', 'html.iso.bare #vista']) assert.ok(hides(sel), `hall.css hides ${sel}`);
  assert.ok(rules.some(r => r.sel.includes('html.vista #vista') && /display:\s*block/.test(r.body)), 'html.vista shows it');
  assert.ok(rules.some(r => r.sel.includes('#vista::after') && r.body.includes('radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,.65))')), 'the vignette over the vista');
  // not in 39°: the frameless stage's corners are vista too, above the vignette, so it would outline the stage (seen)
  assert.ok(rules.some(r => r.sel.includes('html.iso #vista::after') && /display:\s*none/.test(r.body)), 'no vignette over the 39° margins');
  assert.ok(!rules.some(r => r.sel.some(s => s.includes('#vista')) && /z-index/.test(r.body)), 'no z-index: the DOM order keeps the stage above');
  const app = read('./app.js');
  const draw = app.slice(app.indexOf('const draw = guarded('));
  assert.match(app, /const margins = \(\) => \(level \? syncMargins\(\{ stage, pan, scale, day: level\.beams, hall \}\)/, 'margins() is syncMargins on the live stage, pan, scale, light and hall');
  const call = draw.search(/\n {2}margins\(\);/); // a statement of its own in draw()
  assert.ok(call > 0 && call < draw.indexOf('if (!due) return'), 'the margins follow every display frame, before the throttle');
  assert.match(app, /backdropChanged: \(\) => backdropChanged\(bg, /, 'the Backdrop setting drops the backgrounds and redraws');
}

// R2: the plates are today's. chrome.js backdrop()'s calls for every theme, hashed as recorded from main before this
// plan's first commit (a historical reference, never re-recorded).
{
  const { createHash } = await import('node:crypto');
  const { THEMES } = await import('./theme.js');
  const { backdrop } = await import('./chrome.js');
  const log = [], ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => log.push(`${String(k)}(${a.join(',')})`)), set: (t, k, v) => { log.push(`${String(k)}=${v}`); t[k] = v; return true; } });
  const doc = globalThis.document;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:x' }), body: { style: {} } };
  const ids = Object.keys(THEMES).sort();
  assert.equal(ids.length, 14, 'the fourteen built-in themes');
  for (const id of ids) { setTheme(id); log.push(`theme ${id}`); backdrop(); log.push(document.body.style.backgroundImage); }
  assert.equal(createHash('sha256').update(log.join('\n')).digest('hex'), '09062650f7292848797669887c36897ed4362478183d1af53eef6f5488885cde', 'the plates as on main');
  globalThis.document = doc; setTheme('tier2');
}

console.log('vistaview: ok');
