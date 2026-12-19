// Ordo Malleus's own vista (ui/art/night/vista.*): a fortress-monastery under a violet warp storm (spec
// docs/superpowers/specs/2026-12-19-vista-design.md, phase 2 D16, D19 row D). Not a hive: bastions with a stretch of
// curtain wall, battered feet, machicolated parapets, battlements drawn as a darker parting (never a gap: one span per
// row, the 3D extruder's contract), keeps under pointed roofs, monastery spires; on mid only, the landmark: a great
// armoured cathedral under a hammer crest. near: close bastions with braziers (witch-fire, always lit: 'f') on their
// parapets and purity seals hanging down the shaft. far: distant bastions and spires lost in the storm. low: the crag the fortress stands on, sinking into
// the storm's cloud. Windows are whole 2x2 cells on the even grid (the lit hash's cell, ui/vista.js), few: a fortress,
// not a hive. Seeded, so every run writes the same bytes. Helpers from the pilot (tools/vista_art/tier2.mjs) are copied,
// not shared, so the pilot's bytes never move with this world.
import { SIZES, HORIZON, lcg, int, pick, Layer } from './kit.mjs';

// The chars of each part, per layer: far and low two shades and no window, mid and near four.
const INK = {
  far: { body: '1', lit: '1', dark: '1', ledge: '2', cap: '2', crest: '2', wall: '1', band: '1', deep: '1' },
  mid: { body: '2', lit: '3', dark: '1', ledge: '3', cap: '4', crest: '4', wall: '2', band: '1', deep: '1', walk: '3' },
  near: { body: '3', lit: '4', dark: '2', ledge: '4', cap: '4', crest: '4', wall: '3', band: '2', deep: '1', walk: '4', seal: '1', wax: '4' },
};

// ---- silhouettes: rows bottom up, each { l, r, role, pat? } in px from the shape's left (shaft: the tower's own span) ---

const centred = (bw, w, role, pat) => { const l = Math.floor((bw - w) / 2); return { l, r: l + w - 1, role, pat }; };
// a battlement row: merlons (crest) and crenels (a darker parting), period 3 or 4
const merlons = (w, p = 4) => Array.from({ length: w }, (_, i) => (i % p === p - 1 && i > 0 && i < w - 1 ? 'd' : 'c')).join('');

// A bastion: a battered foot (wider at the ground), a banded shaft, a machicolated parapet that overhangs by one each
// side, a battlement, and on top either a pointed roof ('roof'), a watch turret ('turret') or nothing ('flat').
function bastion(r, bw, H, top) {
  const out = [], push = (w, role, pat) => out.push(centred(bw, w, role, pat));
  const foot = Math.max(3, Math.round(H * 0.16)), sw = bw - 2; // the batter: bw at the ground, sw above
  for (let i = 0; i < foot; i++) push(i < foot - 1 ? bw : sw, i === foot - 1 ? 'ledge' : 'body');
  const roofH = top === 'roof' ? Math.max(5, Math.round(sw * 0.8)) : top === 'turret' ? Math.max(8, Math.round(H * 0.3)) : 0;
  const shaftTop = H - roofH - 3; // the parapet: 3 rows
  for (let k = 0; out.length < shaftTop; k++) push(sw, k % 9 === 8 ? 'ledge' : 'body');
  push(sw + 2, 'ledge'); push(sw + 2, 'body'); push(sw + 2, 'crest', merlons(sw + 2));
  if (top === 'roof') { // a pointed roof: steps of 2 up to a finial
    let w = sw;
    while (out.length < H - 2 && w > 2) { push(w, 'cap'); push(w, 'cap'); w -= 2; }
    while (out.length < H) push(2, 'body');
  } else if (top === 'turret') { // a narrow watch turret with its own parapet and a cone
    const tw = Math.max(4, sw - 2 * Math.max(2, Math.round(sw * 0.25)));
    while (out.length < H - Math.max(4, Math.round(tw * 0.9)) - 2) push(tw, 'body');
    push(tw + 2, 'ledge'); push(tw + 2, 'crest', merlons(tw + 2, 3));
    let w = tw;
    while (out.length < H - 1 && w > 2) { push(w, 'cap'); w -= 2; }
    while (out.length < H) push(2, 'body');
  }
  return out.slice(0, H);
}

// A curtain wall's stub off one side of a bastion: rows 0..wh-1 widened by len toward `side`, its top a battlement.
// The wall stays one span per row with the bastion (it hugs the shaft), so the 3D view sees one stepped tower.
function walled(rows, bw, wh, len, side) {
  return rows.map((o, i) => {
    if (i >= wh) return { ...o, shaft: [o.l, o.r] };
    const role = i === wh - 1 ? 'wall-top' : i === wh - 2 ? 'wall-walk' : 'wall';
    return side > 0 ? { l: o.l, r: Math.max(o.r, bw - 1 + len), role: o.role, wall: role, shaft: [o.l, o.r] }
      : { l: Math.min(o.l, -len), r: o.r, role: o.role, wall: role, shaft: [o.l, o.r] };
  });
}

// A monastery spire: a narrow tiered tower, a cornice per tier, a crocketed needle.
function spire(r, bw, H) {
  const out = [], push = (w, role) => out.push(centred(bw, w, role));
  const foot = Math.max(3, Math.round(H * 0.12));
  for (let i = 0; i < foot; i++) push(bw, i === foot - 1 ? 'ledge' : 'body');
  let w = bw - 2, k = 0;
  const needle = Math.round(H * (0.3 + 0.1 * r()));
  while (out.length < H - needle) { push(w, k % 10 === 9 ? 'ledge' : 'body'); k++; if (k % 14 === 0 && w > 4) { push(w + 2, 'ledge'); w -= 2; } }
  k = 0;
  while (out.length < H - 3) { push(w, k % 4 === 3 ? 'ledge' : 'body'); k++; if (k % 4 === 0 && w > 2) w -= 2; }
  push(4, 'cap'); push(2, 'body'); push(2, 'body');
  return out.slice(0, H);
}

// The landmark (mid only): the great armoured cathedral. A stepped buttressed foot, a nave banded in armour plate
// (ledges every few rows, a darker rivet line), a rose window of window cells, a great tower with a machicolated
// parapet, a belfry, a plated spire and on its point the hammer crest: a head bound in two bands, a haft. One span per
// row. Returns the rows and the rose window's cells (left, row from the bottom).
function cathedral(bw, H) {
  const out = [], push = (w, role, pat) => out.push(centred(bw, w, role, pat));
  const hammer = ['cc', 'cc', 'cc', 'cc', 'cccccccccc', 'cdccccccdc', 'cccccccccc', 'cdccccccdc', 'cccccccccc', 'cc', 'cccc']
    .reverse(); // top down, then bottom up: the haft's pommel, the haft, the head, the haft's point
  const foot = Math.round(H * 0.2);
  for (let i = 0; i < foot; i++) push(bw - 2 * Math.floor((i * 4) / foot), i % 4 === 3 ? 'ledge' : 'body'); // stepped buttresses
  const nave = bw - 8;
  for (let k = 0; out.length < H * 0.44; k++) push(nave, k % 5 === 4 ? 'ledge' : k % 5 === 2 ? 'plate' : 'body');
  push(nave + 2, 'ledge'); push(nave + 2, 'crest', merlons(nave + 2)); // the nave's parapet
  const tw = nave - 14;
  for (let w = nave - 2; w > tw; w -= 2) push(w, 'cap'); // the nave's pitched roof, up to the great tower
  for (let k = 0; out.length < H * 0.68; k++) push(tw, k % 6 === 5 ? 'plate' : 'body'); // the great tower
  push(tw + 2, 'ledge'); push(tw + 2, 'body'); push(tw + 2, 'crest', merlons(tw + 2, 3));
  for (let k = 0; out.length < H * 0.75; k++) push(tw - 6, 'body'); // the belfry
  push(tw - 4, 'cap');
  let w = tw - 8, k = 0;
  while (out.length < H - hammer.length - 2) { push(w + (k % 4 === 0 ? 2 : 0), k % 4 === 0 ? 'ledge' : 'plate'); k++; if (k % 5 === 0 && w > 2) w -= 2; }
  while (out.length < H - hammer.length) push(2, 'body');
  for (const pat of hammer) push(pat.length, 'crest', pat);
  // the rose window: a ring of 2x2 cells on the nave's front, centred, rows ~ 0.32 H
  // (its centre, from the left and from the bottom; the painter snaps it to the even grid)
  return { rows: out.slice(0, H), rose: [Math.floor(bw / 2), Math.round(H * 0.33)] };
}

// A near bastion with braziers and seals: a bastion whose parapet carries braziers (an always-lit pair in the crest row,
// a dark bowl under it), and purity seals hanging down one face (a ribbon and a wax disc).
function sealed(r, bw, H) {
  return bastion(r, bw, H, pick(r, ['flat', 'turret', 'roof', 'flat']));
}

// ---- painting ---------------------------------------------------------------------------------------------------------

const spansOf = (rows, x0, hz) => rows.map((o, i) => ({ ...o, y: hz - 1 - i, l: x0 + o.l, r: x0 + o.r, shaft: o.shaft ? [x0 + o.shaft[0], x0 + o.shaft[1]] : [x0 + o.l, x0 + o.r] }));

function paintTower(L, spans, ink, face) {
  for (const { y, l, r, role, pat, shaft, wall } of spans) for (let x = l; x <= r; x++) {
    const inShaft = x >= shaft[0] && x <= shaft[1];
    let c;
    if (!inShaft) { // the curtain wall's stub: its top a battlement, a wall-walk under it
      const d = x - shaft[0] < 0 ? shaft[0] - x : x - shaft[1];
      c = wall === 'wall-top' ? (d % 4 === 2 ? ink.dark : ink.crest) : wall === 'wall-walk' ? ink.ledge : d % 7 === 0 ? ink.dark : ink.wall;
    } else if (pat) c = { c: ink.crest, d: ink.dark, l: ink.ledge, b: ink.body }[pat[x - shaft[0] - Math.floor((shaft[1] - shaft[0] + 1 - pat.length) / 2)] ?? 'c'];
    else if (role === 'ledge' || role === 'cap' || role === 'crest') c = ink[role];
    else if (role === 'plate') c = (x - shaft[0]) % 3 === 1 ? ink.dark : ink.body; // armour plate: a rivet line
    else if (x === shaft[0]) c = ink.lit;
    else if (x === shaft[1] && shaft[1] - shaft[0] >= 3) c = ink.dark;
    else { c = ink.body; face.set(`${x},${y}`, shaft[0]); }
    L.set(x, y, c);
  }
}

// Windows: whole 2x2 cells on the even grid, on a tower's plain face, in columns every 4 px and rows every 4 (lancets
// two cells tall where `tall`), placed with odds p(y).
function windows(L, r, face, cells, p, tall) {
  for (const [x, y] of cells) {
    const l = face.get(`${x},${y}`);
    if (l === undefined || x % 2 || y % (tall ? 8 : 4) || ![1, 2].includes((((x - l) % 4) + 4) % 4) || r() >= p(y)) continue;
    const h = tall && r() < 0.6 ? 4 : 2, px = [];
    for (let b = y; b < y + h; b++) px.push([x, b], [x + 1, b]);
    const ok = px.every(([a, b]) => face.has(`${a},${b}`)) && L.get(x - 1, y) !== '.' && L.get(x + 2, y) !== '.';
    if (ok) for (const [a, b] of px) { L.set(a, b, 'w'); face.delete(`${a},${b}`); }
  }
}

// Towers left to right from x 2, each `make(i)` -> { rows }, a gap of `gap()` between; none cut by the seam, then all
// shifted so the leftover splits evenly at the seam.
function layout(W, hz, make, gap) {
  const placed = [];
  for (let x = 2, i = 0; ; i++) {
    const s = make(i), spans = spansOf(s.rows, 0, hz);
    const lo = Math.min(...spans.map(o => o.l)), hi = Math.max(...spans.map(o => o.r));
    if (x + hi - lo > W - 3) break;
    placed.push({ ...s, x0: x - lo, ext: [x, x + hi - lo] });
    x += hi - lo + 1 + gap();
  }
  const shift = Math.floor((W - 3 - placed.at(-1).ext[1]) / 2);
  return placed.map(p => ({ ...p, x0: p.x0 + shift, ext: [p.ext[0] + shift, p.ext[1] + shift] }));
}

// Below the horizon: the curtain wall that runs the whole layer (its battlement on the horizon, a wall-walk, the wall
// banded, then the crag), every pattern periodic in W so the seam never cuts.
function wallBelow(L, ink, W, H, hz) {
  for (let x = 0; x < W; x++) {
    L.set(x, hz, x % 4 === 3 ? ink.dark : ink.ledge);
    L.set(x, hz + 1, ink.walk ?? ink.ledge);
    for (let y = hz + 2; y < H; y++) L.set(x, y, y < hz + 14 ? ((y - hz) % 6 === 5 ? ink.dark : ink.wall) : ink.band);
  }
}

function fortress(name, seed) {
  const r = lcg(seed), [W, H] = SIZES[name], hz = HORIZON[name], ink = INK[name], L = new Layer(W, H);
  const face = new Map(), maxH = hz - 4;
  wallBelow(L, ink, W, H, hz);
  let make, gap, rose;
  if (name === 'far') {
    make = () => {
      const bw = int(r, 4, 9), h = Math.min(maxH, Math.round(bw * (3 + 4 * r())));
      return { rows: bw <= 5 ? spire(r, bw, h) : bastion(r, bw, h, pick(r, ['roof', 'turret', 'flat'])) };
    };
    gap = () => int(r, 4, 18);
  } else if (name === 'mid') {
    const at = 7; // the cathedral's place in the row
    make = i => {
      if (i === at) { const c = cathedral(50, 106); rose = c.rose; return { rows: c.rows, landmark: true }; }
      const bw = int(r, 6, 16), h = Math.min(maxH, Math.round(bw * (2.6 + 3.6 * r())));
      if (bw <= 7) return { rows: spire(r, bw, Math.min(maxH, Math.round(bw * (5 + 3 * r())))) };
      const rows = bastion(r, bw, h, pick(r, ['roof', 'turret', 'flat', 'roof']));
      return r() < 0.5 ? { rows: walled(rows, bw, int(r, 8, 14), int(r, 6, 14), r() < 0.5 ? 1 : -1) } : { rows };
    };
    gap = () => int(r, 2, 8);
  } else {
    make = () => {
      const bw = int(r, 14, 26), h = Math.min(maxH, Math.round(bw * (2.6 + 2.2 * r())));
      const rows = sealed(r, bw, h);
      return { rows: r() < 0.6 ? walled(rows, bw, int(r, 12, 22), int(r, 10, 20), r() < 0.5 ? 1 : -1) : rows, seals: true };
    };
    gap = () => int(r, 20, 52);
  }
  const placed = layout(W, hz, make, gap);
  for (const p of placed) {
    const spans = spansOf(p.rows, p.x0, hz);
    paintTower(L, spans, ink, face);
    if (p.landmark) { // the rose: a ring of cells round a dark boss, on the even grid
      const cx = (p.x0 + rose[0]) & ~1, cy = (hz - 1 - rose[1]) & ~1;
      for (const [dx, dy] of [[-2, -4], [0, -4], [-4, -2], [2, -2], [-4, 0], [2, 0], [-2, 2], [0, 2]]) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { L.set(cx + dx + a, cy + dy + b, 'w'); face.delete(`${cx + dx + a},${cy + dy + b}`); }
      for (const [a, b] of [[-2, -2], [-1, -2], [0, -2], [1, -2], [-2, -1], [1, -1], [-2, 0], [1, 0], [-2, 1], [-1, 1], [0, 1], [1, 1]]) if (L.get(cx + a, cy + b) !== 'w') L.set(cx + a, cy + b, ink.ledge);
      for (const [a, b] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) L.set(cx + a, cy + b, ink.dark);
    }
    if (p.seals && name === 'near') {
      // braziers: a witch-fire ('f', always lit, ink.lit) in the parapet's merlon row, its dark bowl under it, two per
      // bastion; inside the parapet's span, so the 3D tower keeps one span per row
      const crest = spans.find(o => o.role === 'crest' && o.r - o.l > 8);
      if (crest) for (const x of [crest.l + 2, crest.r - 3]) {
        const y = crest.y;
        if ([[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].every(([a, b]) => L.get(a, b) !== '.')) { L.set(x, y, 'f'); L.set(x + 1, y, 'f'); L.set(x, y + 1, ink.seal); L.set(x + 1, y + 1, ink.seal); }
      }
      // purity seals: a ribbon down the face from under the parapet, a wax disc at its foot
      const sh = spans[Math.floor(spans.length * 0.3)].shaft;
      for (const sx of [sh[0] + 3, sh[1] - 4]) {
        const top = (crest ? crest.y : hz - spans.length) + 4, len = int(r, 10, 22);
        for (let y = top; y < top + len; y++) { L.set(sx, y, ink.seal); face.delete(`${sx},${y}`); face.delete(`${sx - 1},${y}`); face.delete(`${sx + 1},${y}`); }
        for (const [dx, dy] of [[-1, 0], [0, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [0, 2]]) { L.set(sx + dx, top + len + dy, ink.wax); face.delete(`${sx + dx},${top + len + dy}`); }
      }
    }
    // its tower continues down through the wall below the horizon: the base width, lit edge
    const base = spans[0];
    for (let y = hz; y < H; y++) for (let x = base.shaft[0]; x <= base.shaft[1]; x++) L.set(x, y, x === base.shaft[0] ? ink.lit : y === hz ? ink.ledge : ink.body);
  }
  if (name !== 'far') {
    const cells = [];
    for (let y = 0; y < hz - 1; y++) for (let x = 0; x < W - 1; x++) cells.push([x, y]);
    windows(L, r, face, cells, y => (y >= hz - 30 ? 0.38 : y >= hz - 60 ? 0.24 : 0.12), name === 'mid');
    // a few lit embrasures in the curtain wall below the horizon (on the even grid)
    for (let x = 6; x < W - 6; x += int(r, 18, 40)) {
      const cx = x & ~1, y = (hz + 6) & ~1;
      if ([[cx, y], [cx + 1, y], [cx, y + 1], [cx + 1, y + 1]].every(([a, b]) => L.get(a, b) === ink.wall)) for (const [a, b] of [[cx, y], [cx + 1, y], [cx, y + 1], [cx + 1, y + 1]]) L.set(a, b, 'w');
    }
  }
  return L.rows();
}

// low: the crag the fortress stands on, sinking into the storm's cloud. Two shades; every pattern periodic in W.
function low(seed) {
  const r = lcg(seed), [W, H] = SIZES.low, L = new Layer(W, H);
  L.fill(0, 0, W, H, '1');
  // crags: jagged rock teeth going down, dithered out in 2x2 cells as they sink
  for (let x = 4; x < W - 10;) {
    const bw = int(r, 6, 18), d = int(r, 18, 56);
    for (let y = 0; y < d; y++) {
      const inset = Math.floor((y / d) * bw * 0.45) + (y % 5 === 0 ? int(r, 0, 1) : 0);
      for (let c = inset; c < bw - inset; c++) if (y < d * 0.45 || ((x + c) >> 1) % 2 === ((y >> 1) % 2)) L.set(x + c, y, '2');
    }
    x += bw + int(r, 2, 12);
  }
  // the storm's torn cloud: bands whose edge rolls with periods that divide W, ragged by a second harmonic
  for (const [y0, amp, k] of [[18, 3, 3], [36, 4, 2], [54, 3, 6]]) for (let x = 0; x < W; x++) {
    const e = y0 + Math.round(amp * Math.sin((2 * Math.PI * k * x) / W) + 2 * Math.sin((2 * Math.PI * 4 * k * x) / W) + Math.sin((2 * Math.PI * 17 * x) / W));
    for (let y = e; y < e + 2; y++) L.set(x, y, '2');
    for (let y = e + 2; y < e + 6; y++) L.set(x, y, '1');
  }
  return L.rows();
}

export default () => ({ far: fortress('far', 0x3a11e0), mid: fortress('mid', 0x3a11e1), near: fortress('near', 0x3a11e2), low: low(0x3a11e3) });
