// The vista's canvas side (vistaview.js, spec 2026-12-19-vista-design.md, "39° view: the corners"): the cached layer
// strips, the corners' one horizontal horizon 40 % down the north wall's drop, the corners baked under the hall (sky,
// layers on that line, depths, drop shadow), and the frame's cut: the hall's shape kept, then the corners laid under it.
// A recording canvas (node has none): every call and property write logged, in order.
import assert from 'node:assert/strict';

let made = 0;
function fakeCanvas() {
  const log = [], cv = { width: 0, height: 0, log, id: made++ };
  const state = { canvas: cv, globalCompositeOperation: 'source-over', globalAlpha: 1, imageSmoothingEnabled: true,
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(4 * w * h) }),
    createLinearGradient: (...a) => { const gr = { args: a, stops: [] }; gr.addColorStop = (o, c) => gr.stops.push([o, c]); log.push({ op: 'createLinearGradient', a, gr }); return gr; } };
  const g = new Proxy(state, {
    get: (t, k) => (k in t ? t[k] : (...a) => { log.push({ op: String(k), a }); }),
    set: (t, k, v) => { log.push({ op: `${String(k)}=`, v }); t[k] = v; return true; },
  });
  cv.getContext = () => g;
  return cv;
}
globalThis.document = { createElement: () => fakeCanvas() };

const { T, setTheme } = await import('./theme.js');
await import('./themes.js');
const { VISTA, RES, loadAllArt } = await import('./sprites.js');
await loadAllArt();
setTheme('tier2');
const { settings } = await import('./settings.js');
settings.backdrop = 'vista';
const { view, sceneSize, toScreen } = await import('./view.js');
const { hallOf } = await import('./layout.js');
const { REPEATS } = await import('./vista.js');
const { strip, cornerHorizon, bakeCorners, cutToHall, HORIZON_DROP, SKY_H } = await import('./vistaview.js');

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
  setTheme('vault'); setTheme('tier2'); // away and back: the same id is no switch
  assert.ok(T.gen > gen, 'a theme switch bumps the generation');
  assert.equal(VISTA.mid.rows[0].length, 544, 'the tier2 vista is back');
  assert.notEqual(strip('mid', true), s, 'a new generation, a new strip');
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
  // the depths: haze -> deep below the horizon
  const deep = grads.find(e => e.gr.stops.some(s => s[1] === ink.deep));
  assert.ok(deep, 'a depths gradient');
  assert.deepEqual(deep.gr.stops, [[0, ink.haze], [1, ink.deep]]);
  // the layers: each strip drawn with its horizon row on Y, tiled from x 0 across the canvas, far first
  const draws = log.map((e, i) => ({ ...e, i })).filter(e => e.op === 'drawImage');
  const firsts = [];
  for (const name of ['far', 'mid', 'near', 'low']) {
    const s = strip(name, day), mine = draws.filter(e => e.a[0] === s);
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

console.log('vistaview: ok');
