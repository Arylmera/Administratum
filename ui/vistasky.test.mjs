// The vista's sky (plan 2026-12-19-vista-landmarks.md part 2): its bodies (frames `sky <name>`, a moon, a planet, a
// sun) and its stars in the vista sheet, their check (artcheck.js checkVista, knownVista), which sky shows (sprites.js
// SKY), and the 2D model (vista.js bodyImage, starsImage, skyAt, skyBodyAt, the glass in front of a body). The 3D side
// (vista3d.js skyOf, hall3d.js's sky pass, SKY_DEG against the hall) is in vista3d.test.mjs.
import assert from 'node:assert/strict';

globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };
const { T, setTheme, THEMES, resolve, rgb } = await import('./theme.js');
await import('./themes.js');
const { VISTA, SKY, ART, loadAllArt } = await import('./sprites.js');
await loadAllArt();
setTheme('tier2');
const { checkVista, knownVista, skyRgb, redOf, SKY_MAX, SKY_PX, STARS_MAX, SKY_HAZE } = await import('./artcheck.js');

// ---- checkVista: the sky's frames and anchors, one problem each --------------------------------------------------------
const inks = { day: { 1: '#101010', 2: '#202020', 3: '#303030', 4: '#404040', sky: ['#000000', '#ffffff'], haze: '#202020', deep: '#000000', lit: '#e0e0e0' } };
inks.night = { ...inks.day };
const moon = ['.33.', '3443', '3443', '.33.'];
const at = { x: 0.3, up: 80, az: 120, el: 25 };
const vs = (frames, anchors) => ({ frames, anchors, tiles: {}, meta: {} });
const one = (sheet, word, given = inks) => {
  const p = checkVista(sheet, given);
  assert.equal(p.length, 1, `${word}: ${JSON.stringify(p)}`);
  assert.ok(p[0].startsWith('vista: ') && p[0].includes(word), `${word} in ${p[0]}`);
};
assert.deepEqual(checkVista(vs({ 'sky moon': moon }, { 'sky moon': at }), inks), [], 'one body');
assert.deepEqual(checkVista(vs({}, { stars: { density: 0.002 } }), inks), [], 'stars alone');
assert.deepEqual(checkVista(vs({ 'sky moon': moon, 'sky sun': moon, 'sky gas-giant': moon }, { 'sky moon': at, 'sky sun': at, 'sky gas-giant': at, stars: { density: STARS_MAX } }), inks), [], `${SKY_MAX} bodies and the stars at their most`);
one(vs({ 'sky a': moon, 'sky b': moon, 'sky c': moon, 'sky d': moon }, { 'sky a': at, 'sky b': at, 'sky c': at, 'sky d': at }), `at most ${SKY_MAX}`);
one(vs({ 'sky moon': moon }, {}), "anchors['sky moon'] must be");
one(vs({ 'sky moon': moon }, { 'sky moon': { ...at, x: 2.5 } }), '.x');
one(vs({ 'sky moon': moon }, { 'sky moon': { ...at, up: 10.5 } }), '.up');
one(vs({ 'sky moon': moon }, { 'sky moon': { ...at, up: 600 } }), '.up');
one(vs({ 'sky moon': moon }, { 'sky moon': { ...at, az: 361 } }), '.az');
one(vs({ 'sky moon': moon }, { 'sky moon': { ...at, el: -1 } }), '.el');
one(vs({ 'sky moon': moon }, { 'sky moon': { ...at, size: 3 } }), 'size');
one(vs({ 'sky moon': moon }, { 'sky moon': at, 'sky sun': at }), 'sky sun'); // an anchor with no frame
one(vs({ 'sky Moon': moon }, {}), "'sky Moon'"); // a name: a-z, 0-9, -
one(vs({ 'sky moon': ['.'.repeat(SKY_PX + 1)] }, { 'sky moon': at }), `${SKY_PX}x${SKY_PX}`);
one(vs({ 'sky moon': moon.map((r, y) => (y === 1 ? '3ww3' : r)) }, { 'sky moon': at }), "'w'"); // slots only
one(vs({ 'sky moon': moon.map((r, y) => (y === 1 ? '3f43' : r)) }, { 'sky moon': at }), "'f'");
one(vs({ 'sky moon': moon.map((r, y) => (y === 1 ? '3943' : r)) }, { 'sky moon': at }), "'9'");
one(vs({ 'sky moon': ['ab', 'c'] }, { 'sky moon': at }), 'width');
one(vs({}, { stars: { density: 0 } }), 'anchors.stars');
one(vs({}, { stars: { density: STARS_MAX * 1.01 } }), 'anchors.stars');
one(vs({}, { stars: { density: 0.001, size: 2 } }), 'anchors.stars');
one(vs({}, { stars: 0.001 }), 'anchors.stars');
// bright: a slot, mixed toward the haze, never above the ink's lit, never red (the vista stays dark; red is the beacon's)
{
  const hot = { ...inks.day, 4: '#ffffff' }; // slot 4 hazed: (255 + 32) / 2 = 144, over a lit of 128
  one(vs({ 'sky moon': moon }, { 'sky moon': at }), 'brighter', { day: { ...hot, lit: '#808080' }, night: inks.night });
  one(vs({ 'sky moon': moon }, { 'sky moon': at }), 'red', { day: inks.day, night: { ...inks.night, 4: '#ff0000' } });
  assert.deepEqual(skyRgb(inks.day, '4'), [48, 48, 48], 'slot 4 halfway to the haze');
  assert.equal(SKY_HAZE, 0.5);
  assert.equal(redOf([200, 40, 40]), true); assert.equal(redOf([200, 180, 40]), false);
}
// an extra slot (the guide's fix for a faint body): accepted where both inks hold it, refused where one does not
{
  const pale = moon.map(r => r.replace(/4/g, '5')), five = { day: { ...inks.day, 5: '#a0a0a0' }, night: { ...inks.night, 5: '#909090' } };
  assert.deepEqual(checkVista(vs({ 'sky moon': pale }, { 'sky moon': at }), five), [], "slot '5' in both inks");
  one(vs({ 'sky moon': pale }, { 'sky moon': at }), "'5'", { day: five.day, night: inks.night });
}
// knownVista keeps the sky's frames (an unknown frame still left out)
{
  const k = knownVista(vs({ mid: ['1'], 'sky moon': moon, cloud: ['1'] }, {}));
  assert.deepEqual(k.unknown, ['cloud']); assert.deepEqual(Object.keys(k.sheet.frames), ['mid', 'sky moon']);
}

// ---- which sky shows (sprites.js SKY) ---------------------------------------------------------------------------------
// The sky is the vista's: its sheet's bodies (by name) and stars. Ordo Administratum's vista has none (the hive's sky is
// smog): no body, no star. A fixture sheet with a sky, swapped in for the base vista: its bodies and density, in order.
const show = id => { setTheme(id === 'night' ? 'tier2' : 'night'); setTheme(id); };
show('tier2');
assert.deepEqual(SKY.bodies, [], 'Ordo Administratum: no body');
assert.equal(SKY.stars, 0, 'Ordo Administratum: no star');
assert.ok(!Object.keys(ART.base.vista.frames).some(n => n.startsWith('sky ')) && !ART.base.vista.anchors.stars, 'the base vista sheet has no sky');
{
  const base = ART.base.vista;
  const sky = { ...base, frames: { ...base.frames, 'sky sun': moon, 'sky moon': moon }, anchors: { ...base.anchors, 'sky sun': { x: 0.8, up: 40, az: 200, el: 12 }, 'sky moon': at, stars: { density: 0.003 } } };
  ART.base.vista = sky;
  try {
    show('tier2');
    assert.deepEqual(SKY.bodies.map(b => b.name), ['moon', 'sun'], 'by name');
    assert.deepEqual(SKY.bodies[0], { name: 'moon', rows: moon, ...at });
    assert.equal(SKY.stars, 0.003);
    assert.deepEqual(Object.keys(VISTA).sort(), ['far', 'low', 'mid', 'near'], 'VISTA keeps the layers alone');
    assert.deepEqual(checkVista(sky, { day: T.ink.vistaDay, night: T.ink.vistaNight }), [], 'the fixture passes the check with the real inks');
  } finally { ART.base.vista = base; show('tier2'); }
  assert.deepEqual(SKY.bodies, [], 'back: none');
}
// every shipped vista checks (art.test.mjs runs checkVista on each); here each world's sky as it resolves
for (const id of Object.keys(THEMES)) {
  show(id);
  for (const b of SKY.bodies) assert.ok(b.rows?.length && typeof b.az === 'number', `${id}: sky ${b.name} has rows and an anchor`);
}
show('tier2');

// ---- the 2D model (vista.js) -------------------------------------------------------------------------------------------
const { settings } = await import('./settings.js');
const { WIN_Y, wallArt } = await import('./wallart.js');
const { bodyImage, starsImage, starRgb, skyAt, skyBodyAt, glassMap, glassOver, skyMean, GLASS_SKY, STAR_TILE, STAR_CELL, SKY_DEG } = await import('./vista.js');
const { rnd } = await import('./liveliness.js');
settings.backdrop = 'vista';
const fill = (w, h, f) => Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => f(r, c)).join(''));
const layers = { ...VISTA };
const useLayers = l => { for (const k of Object.keys(VISTA)) delete VISTA[k]; Object.assign(VISTA, l); };
const keepSky = { bodies: SKY.bodies, stars: SKY.stars };
try {
  // bodyImage: each slot as artcheck's skyRgb, '.' clear
  const body = { name: 'moon', rows: moon, ...at };
  for (const day of [true, false]) {
    const img = bodyImage(body, day), ink = day ? T.ink.vistaDay : T.ink.vistaNight;
    assert.deepEqual([img.width, img.height], [4, 4]);
    assert.deepEqual([...img.data.subarray(0, 4)], [0, 0, 0, 0], "'.': clear");
    assert.deepEqual([...img.data.subarray(4, 8)], [...skyRgb(ink, '3'), 255], 'a 3: hazed');
    assert.deepEqual([...img.data.subarray(4 * 5, 4 * 6)], [...skyRgb(ink, '4'), 255], 'a 4: hazed');
  }
  // starsImage: none at density 0; else a star (starRgb) on a cell's first px exactly where its hash is under the density
  Object.assign(SKY, { bodies: [], stars: 0 });
  assert.ok(starsImage(true).data.every(v => v === 0), 'no density: no star');
  Object.assign(SKY, { stars: 0.004 });
  for (const day of [true, false]) {
    const img = starsImage(day), c = starRgb(day), n = STAR_TILE, cells = n / STAR_CELL;
    assert.deepEqual([img.width, img.height], [n, n]);
    let lit = 0;
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      const p = 4 * (j * STAR_CELL * n + i * STAR_CELL), on = rnd(`star ${i} ${j}`) < 0.004;
      assert.deepEqual([...img.data.subarray(p, p + 4)], on ? [...c, 255] : [0, 0, 0, 0], `cell ${i} ${j}`);
      lit += on;
    }
    const alpha = img.data.filter((v, k) => k % 4 === 3 && v).length;
    assert.equal(alpha, lit, 'one px a star, nothing else');
    assert.ok(lit > 0.5 * 0.004 * cells * cells && lit < 1.5 * 0.004 * cells * cells, `about the density: ${lit} of ${cells * cells}`);
    const ink = day ? T.ink.vistaDay : T.ink.vistaNight, mix = rgb(ink.lit).map((v, k) => Math.round(v + (rgb(ink.haze)[k] - v) * SKY_HAZE));
    assert.deepEqual(c, mix, 'the stars: the lit toward the haze, as a body');
  }
  // skyAt: the body's centre at x of the width, up above the horizon row
  assert.deepEqual(skyAt(body, 1000, 500), { x: 298, y: 418 });
  // the glass: a window in front of the body shows Q / R where no building covers, U / V where one does
  const art = wallArt(), win = art.win, base = 2 * art.winBottom, W = 2000;
  useLayers({ mid: { rows: fill(40, 120, (r, c) => (c < 20 ? '3' : '.')), horizon: 100 } }); // a building in every other 20 px, the window's height and more
  const glassRows = win.map((r, j) => [...r].map((c, i) => ['u', 'v'].includes(c) ? [i, j] : null)).flat().filter(Boolean);
  assert.ok(glassRows.length > 0, 'the window has glass');
  // a body that fills the whole window: centred on it
  const [gx, gy] = [win[0].length / 2, win.length / 2], px0 = 400;
  const big = { name: 'sun', rows: fill(SKY_PX, SKY_PX, () => '4'), x: (px0 + gx) / W, up: base - (2 * WIN_Y + gy), az: 0, el: 30 };
  Object.assign(SKY, { bodies: [big], stars: 0 });
  const g = glassMap(win, px0, W);
  let q = 0, u = 0;
  for (const [i, j] of glassRows) {
    const c = g[j][i], cover = /[UV]/.test(c), inSky = skyBodyAt(px0 + i, 2 * WIN_Y + j, W) >= 0;
    if (cover) u++; else if (/[QR]/.test(c)) { q++; assert.ok(inSky, `Q/R only in front of a body (${i}, ${j})`); } else assert.ok(!inSky, `in front of the body: Q/R (${i}, ${j})`);
    assert.equal(c.toLowerCase() === 'q' ? 'u' : c.toLowerCase() === 'r' ? 'v' : c.toLowerCase(), win[j][i], 'the same glass slot');
  }
  assert.ok(q > 0, 'some glass shows the body');
  assert.ok(u > 0, 'and a building in front of the body hides it (U / V, not Q / R)');
  // the 39° glass (isohall.js glassIn39): 1 a building, 2 the body and no building, 0 neither, in the wall's plane
  {
    const { glassIn39, ID } = await import('./isohall.js'), { WALL } = await import('./layout.js');
    const pts = [[px0 + 2, 2 * WIN_Y + gy], [px0 + 25, 2 * WIN_Y + gy], [px0 + 25, 2 * WIN_Y + gy - SKY_PX]]; // a building; the body only; above it, neither
    pts[0][0] = px0 + [...Array(40).keys()].find(i => (px0 + i) % 40 < 20 && skyBodyAt(px0 + i, pts[0][1], W) >= 0);
    pts[1][0] = px0 + [...Array(40).keys()].find(i => (px0 + i) % 40 >= 20 && skyBodyAt(px0 + i, pts[1][1], W) >= 0);
    const world = new Float32Array(3 * (pts.length + 1)), ch = ['u', 'v', 'u', 'u'], id = new Uint8Array([ID.window, ID.window, ID.window, ID.wall]);
    [...pts, pts[1]].forEach(([x, y], i) => world.set([x, 0, 2 * WALL - 1 - y], 3 * i));
    assert.deepEqual([...glassIn39({ ch, id, world }, W)], [1, 2, 0, 0], 'building, body, sky, a wall pixel never');
    Object.assign(SKY, { bodies: [] });
    assert.deepEqual([...glassIn39({ ch, id, world }, W)], [1, 0, 0, 0], 'no body: the building alone');
    Object.assign(SKY, { bodies: [big] });
  }
  Object.assign(SKY, { bodies: [] });
  assert.ok(!glassMap(win, px0, W).join('').match(/[QR]/), 'no body: no Q / R');
  // glassOver: Q / R the glass toward the bodies' mean colour by GLASS_SKY; none with no body
  for (const day of [true, false]) {
    assert.ok(!('Q' in glassOver(day)), 'no body: no Q');
    Object.assign(SKY, { bodies: [big] });
    const o = glassOver(day), glass = day ? T.ink.windowDay : T.ink.windowNight, m = skyMean(day);
    assert.deepEqual(m, skyRgb(day ? T.ink.vistaDay : T.ink.vistaNight, '4'), 'one slot: its colour');
    const hx = h => rgb(h), want = c => '#' + hx(c).map((v, k) => Math.round(v + (m[k] - v) * GLASS_SKY).toString(16).padStart(2, '0')).join('');
    assert.equal(o.Q, want(glass.u)); assert.equal(o.R, want(glass.v));
    assert.equal(glassOver(day), o, 'stable');
    Object.assign(SKY, { bodies: [] });
  }
  assert.ok(SKY_DEG > 0, 'SKY_DEG is gated in vista3d.test.mjs');
  // drawSky (vistaview.js): on a recording canvas, clipped above the horizon, the stars tiled over it from the origin,
  // then each body at skyAt, scaled by k from the origin
  {
    const calls = [], ctx = { save() {}, restore() {}, beginPath() {}, clip() { calls.push(['clip']); }, rect: (...a) => calls.push(['rect', ...a]), drawImage: (cv, ...a) => calls.push(['draw', cv.tag, ...a]),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(4 * w * h), width: w, height: h }), putImageData() {} };
    let made = 0;
    globalThis.document.createElement = () => ({ tag: `cv${made++}`, width: 0, height: 0, getContext: () => ctx });
    const { drawSky } = await import('./vistaview.js');
    const sun = { ...big, rows: fill(10, 6, () => '4'), x: 0.5, up: 50 };
    Object.assign(SKY, { bodies: [sun], stars: 0.004 });
    const k = 1.5, ox = 7, oy = 11, Wd = 1000, Y = 300, Sw = 400;
    drawSky(ctx, true, { ox, oy, k, W: Wd, Y, Sw });
    const top = oy + Math.round(Y * k), clipRect = calls.find(c => c[0] === 'rect');
    assert.deepEqual(clipRect, ['rect', 0, 0, Wd, top], 'clipped to above the horizon');
    const draws = calls.filter(c => c[0] === 'draw'), stars = draws.filter(c => c[1] === draws[0][1]), bodies = draws.filter(c => c[1] !== draws[0][1]);
    const xs = [...new Set(stars.map(c => c[6]))].sort((a, b) => a - b), ys = [...new Set(stars.map(c => c[7]))].sort((a, b) => a - b);
    assert.ok(xs[0] <= 0 && xs.at(-1) + Math.round(STAR_TILE * k) >= Wd, 'the stars across the width');
    assert.ok(ys[0] <= 0 && ys.at(-1) + Math.round(STAR_TILE * k) >= top, 'and down to the horizon');
    assert.ok(stars.every(c => (c[6] - ox) % 1 === 0), 'tiles on whole px');
    const want = skyAt(sun, Sw, Y);
    assert.deepEqual(bodies.map(c => c.slice(2)), [[ox + Math.round(want.x * k), oy + Math.round(want.y * k), Math.round(10 * k), Math.round(6 * k)]], 'the body at skyAt, scaled');
    assert.ok(draws.indexOf(bodies[0]) > draws.indexOf(stars.at(-1)), 'the body over the stars');
    calls.length = 0;
    drawSky(ctx, true, { ox, oy: -1000, k, W: Wd, Y, Sw });
    assert.equal(calls.length, 0, 'the horizon above the canvas: nothing');
  }
} finally { useLayers(layers); Object.assign(SKY, keepSky); }
setTheme('tier2');

// ---- the 39° sky inside the view (round three, Fable B8, Antigravity B8) ------------------------------------------------
// In 39° the scene is the hall's projected box, wider than the hall (802 px for the 554 px rooms hall) and wider than the
// view at the READABLE scale, so the stage pans. A body placed across the box's width fell past the view's edge
// (Darwin's moon at x 0.9), and one high above the horizon rose over the scene's top, under the header (Xenos's and
// Orbital's small moons). The rule (vista.js skyAt with vistaview.js skyFit): x across the hall's own width, centred
// on the scene, the body inset; its top never above the scene's top plus SKY_TOP. Reference view: the rooms and the open
// halls at 1280x800, Auto, as measured in tools/preview.html (scale 2, the stage 1256 x 734 CSS px, centred). The corners
// lie under the hall, so a body must also clear its roofline: the north wall's top (NW peak to NE corner) and the west
// wall's top (the peak to the SW end, the floor's west edge raised by WALL), measured here through view.js toScreen.
{
  const { view, sceneSize, toScreen } = await import('./view.js');
  const { WALL } = await import('./layout.js');
  const { RES } = await import('./sprites.js');
  const { cornerHorizon, skyFit } = await import('./vistaview.js');
  const SCALE = 2, VIEW = { w: 1256 / SCALE, h: 734 / SCALE };
  const HALLS = { rooms: { w: 554, h: 366 }, open: { w: 554, h: 323 } }; // hallOf at that window, each plan
  const inView = (b, hall, what) => {
    const S = sceneSize(hall), Y = Math.round(cornerHorizon(hall) * RES), at = skyAt(b, S.w * RES, Y, skyFit(hall));
    const vw = Math.min(S.w, VIEW.w), vh = Math.min(S.h, VIEW.h), x0 = (S.w - vw) / 2, y0 = (S.h - vh) / 2;
    const box = { l: at.x / RES, t: at.y / RES, r: (at.x + b.rows[0].length) / RES, b: (at.y + b.rows.length) / RES };
    assert.ok(box.l >= x0 && box.r <= x0 + vw, `${what}: inside the view across (${box.l.toFixed(1)}..${box.r.toFixed(1)} in ${x0}..${x0 + vw})`);
    assert.ok(box.t >= y0 + 4, `${what}: its top ${box.t.toFixed(1)} at least 4 px under the stage's top ${y0}`);
    const [px, py] = toScreen(0, 0), [ex, ey] = toScreen(hall.w, 0), [wx, wy] = toScreen(0, hall.h, WALL);
    const roof = x => (x >= px ? py + (x - px) * (ey - py) / (ex - px) : py + (px - x) * (wy - py) / (px - wx));
    const low = Math.min(roof(box.l), roof(box.r), box.l <= px && box.r >= px ? py : Infinity); // the roof's highest point over the box
    assert.ok(box.b <= low, `${what}: above the hall's roofline (bottom ${box.b.toFixed(1)}, roof ${low.toFixed(1)})`);
  };
  view.mode = '39';
  let seen = 0;
  for (const id of Object.keys(THEMES).sort()) {
    setTheme(id);
    for (const b of SKY.bodies) for (const [plan, hall] of Object.entries(HALLS)) { inView(b, hall, `${id} ${b.name} ${plan}`); seen++; }
  }
  assert.ok(seen >= 2 * 8, `the shipped bodies walked (${seen})`);
  // any anchor a pack may give (artcheck.js: x -1..2, up 0..512) and the biggest body
  const big = { name: 'big', rows: fill(SKY_PX, SKY_PX, () => '4'), up: 0, az: 0, el: 0 };
  for (const x of [-1, 0, 0.5, 1, 2]) for (const up of [0, 150, 512]) for (const [plan, hall] of Object.entries(HALLS)) inView({ ...big, x, up }, hall, `x ${x} up ${up} ${plan}`);
  // the flat view keeps its rule: no fit, the body across the scene's width, up above the horizon
  view.mode = 'flat';
  assert.equal(skyFit(HALLS.rooms), null, 'flat: no fit');
  assert.deepEqual(skyAt({ ...big, x: 0.5, up: 50 }, 1000, 500, null), skyAt({ ...big, x: 0.5, up: 50 }, 1000, 500));
  setTheme('tier2');
}
// ---- a body for one hour (round three, Fable B9, Antigravity B9: Vault's sun drawn at night) -----------------------------
// The anchor's optional `hours`: "day" or "night" (absent: both). At the other hour the body is not drawn: bodyImage is
// clear (so the 2D corners, the margins and the 3D atlas, vista3d.js skyOf, all follow), and the glass in front of it
// keeps its plain colour (skyMean counts only the bodies shown).
{
  for (const hours of ['day', 'night']) assert.deepEqual(checkVista(vs({ 'sky moon': moon }, { 'sky moon': { ...at, hours } }), inks), [], `hours ${hours}`);
  for (const hours of ['dusk', 'Day', true, 1, null]) one(vs({ 'sky moon': moon }, { 'sky moon': { ...at, hours } }), '.hours');
  const sun = { name: 'sun', rows: fill(6, 6, () => '4'), x: 0.5, up: 40, az: 0, el: 10 };
  const opaque = img => img.data.some((v, k) => k % 4 === 3 && v);
  for (const [hours, byDay, byNight] of [[undefined, true, true], ['day', true, false], ['night', false, true]]) {
    const b = { ...sun, ...(hours && { hours }) };
    for (const [day, want] of [[true, byDay], [false, byNight]]) {
      const img = bodyImage(b, day);
      assert.deepEqual([img.width, img.height], [6, 6], 'the same size at every hour');
      assert.equal(opaque(img), want, `hours ${hours}, ${day ? 'day' : 'night'}: ${want ? 'drawn' : 'clear'}`);
    }
  }
  const was = { bodies: SKY.bodies, stars: SKY.stars };
  try {
    const dayOnly = { ...sun, hours: 'day' };
    Object.assign(SKY, { bodies: [dayOnly], stars: 0 });
    assert.ok(skyMean(true), 'by day the body tints the glass');
    assert.equal(skyMean(false), null, 'at night no body is shown: no mean');
    const night = glassOver(false), glass = T.ink.windowNight;
    assert.equal(night.Q, glass.u, 'at night the glass in front of it is plain glass');
    assert.equal(night.R, glass.v);
    // 3D: the atlas's night half clear, its day half the body
    const { skyOf } = await import('./vista3d.js'), k = skyOf(), W = k.atlas.width;
    const half = y0 => Array.from({ length: 6 * 6 }, (_, p) => k.atlas.data[4 * ((y0 + Math.floor(p / 6)) * W + (p % 6)) + 3]);
    assert.ok(half(0).some(Boolean), '3D: drawn by day');
    assert.ok(half(k.nightOff).every(v => v === 0), '3D: clear at night');
  } finally { Object.assign(SKY, was); }
  // Vault's veiled sun is a day body (B9)
  setTheme('vault');
  assert.deepEqual(SKY.bodies.map(b => [b.name, b.hours]), [['sun', 'day']], 'vault: the sun by day only');
  setTheme('tier2');
}
console.log('vistasky: ok');
