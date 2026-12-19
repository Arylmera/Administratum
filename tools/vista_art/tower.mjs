// The Arcane Tower's own vista (ui/art/tower/vista.*): the wizard's tower stands above a sea of clouds among mountain
// peaks (spec docs/superpowers/specs/2026-12-19-vista-design.md, phase 2 D17, D19 row L; plan
// docs/superpowers/plans/2026-12-19-vista-art-tower.md). No city: the theme sets vista3d "none" (3D draws the sky, the
// cloud sea and the landmarks), so the layers are ranges, not towers, and need not keep the 3D tower contract.
//   far   a distant range, two shades, small snow caps, a needle tower on one peak (one lit window)
//   mid   the main peaks: shadow faces to the west, faces lit by the moon (east) and snow caps in the lighter slots; a
//         ruined keep on a crag (a lit window, a dark one)
//   near  close crags, steep and dark, a slender far tower on one of them (a lit window)
//   low   the cloud sea's billowing tops, small at the horizon, larger toward the viewer
// Cloud wisps ('s', the haze toward slot 2) lap at the mountains' feet. The moon lights the east faces: the sky body is
// to the east (its anchor x 0.72, az 40). Lit windows are 'f' (always lit, a couple, the scene's own light), dark ones
// 'w', whole 2x2 cells on the even grid. Seeded, so every run writes the same bytes. Helpers from kit.mjs only: the
// pilot's bytes never move with this world.
import { SIZES, HORIZON, lcg, int, Layer } from './kit.mjs';

// The chars of each part, per layer: shadow rock, lit rock, rock texture, snow in shadow, snow lit.
const INK = {
  far: { shade: '1', lit: '2', rib: '1', snowShade: '2', snow: '3' },
  mid: { shade: '1', lit: '2', rib: '1', snowShade: '3', snow: '4' },
  near: { shade: '1', lit: '3', rib: '1', snowShade: '3', snow: '4' },
};
// Each layer's peaks: how many, their height above the horizon (px), their slope (px drop per px across), how jagged,
// the share of the height under snow.
const RANGE = {
  far: { n: 9, h: [26, 66], slope: [0.55, 1.1], jag: 2, snow: [0.16, 0.26] },
  mid: { n: 8, h: [34, 92], slope: [0.7, 1.5], jag: 3, snow: [0.18, 0.3] },
  near: { n: 4, h: [30, 96], slope: [1.2, 2.6], jag: 4, snow: [0.06, 0.12] },
};

const wrapDx = (x, cx, W) => ((((x - cx) % W) + W + W / 2) % W) - W / 2;

// A peak's jagged edge: a bounded random walk, one value per px across its span (dx from -span to span).
function jagged(r, span, jag) {
  const out = [];
  let v = 0;
  for (let i = -span; i <= span; i++) { v = Math.max(-jag, Math.min(jag, v + int(r, -1, 1))); out.push(v); }
  return out;
}

// Peaks spaced round the layer (it tiles: x wraps), drawn back to front (tallest first, so lower peaks stand in front
// of the high ones); a peak may carry a flat crag top `crag` px wide (a keep or a tower stands on it).
function peaksOf(r, W, spec, crags = []) {
  const { n, h, slope, jag, snow } = spec, out = [];
  for (let i = 0; i < n; i++) {
    const cx = Math.round(((i + 0.2 + 0.6 * r()) * W) / n), ph = int(r, h[0], h[1]);
    const sl = slope[0] + (slope[1] - slope[0]) * r(), sr = slope[0] + (slope[1] - slope[0]) * r();
    const span = Math.ceil(ph / Math.min(sl, sr)) + 2;
    out.push({ cx, ph, sl, sr, span, edge: jagged(r, span, jag), snow: Math.round(ph * (snow[0] + (snow[1] - snow[0]) * r())), snowEdge: jagged(r, span, 2), crag: 0 });
  }
  for (const { i, w, h } of crags) {
    const p = out[i], span = Math.ceil(h / Math.min(p.sl, p.sr)) + w + 2;
    Object.assign(p, { crag: w, ph: h, span, edge: jagged(r, span, jag), snowEdge: jagged(r, span, 2), snow: Math.round(h * snow[0]) });
  }
  return out.sort((a, b) => b.ph - a.ph);
}

// The height of peak p above the horizon at dx from its centre (0 or less: not there).
function heightAt(p, dx) {
  if (Math.abs(dx) > p.span) return 0;
  const half = p.crag / 2, d = Math.max(0, Math.abs(dx) - half);
  const t = p.ph - d * (dx < 0 ? p.sl : p.sr) + (d > 0 ? p.edge[dx + p.span] : 0);
  return Math.round(t);
}

// Paint peak p: rows above the horizon down to the horizon (and on below it, so the feet stay solid). West face in
// shadow, east face lit by the moon; snow over the top `snow` rows (with a jagged line), streaks of snow down a few
// gullies; ribs of darker rock across the lit face.
function paintPeak(L, r, p, ink, hz) {
  // snow tongues: a few V-shaped couloirs below the snow line, each `depth` rows at its axis, narrowing 1 px a row
  const tongues = Array.from({ length: Math.max(2, Math.round(p.span / 10)) }, () => ({ at: int(r, -p.span + 4, p.span - 4), depth: int(r, 3, Math.max(4, Math.round(p.snow * 1.4))) }));
  const dip = dx => Math.max(0, ...tongues.map(g => g.depth - 2 * Math.abs(dx - g.at)));
  // spurs: ridges running down a face, a facet in shadow on their west side (the moon is east), 2 to 4 px wide
  const spurs = Array.from({ length: Math.max(1, Math.round(p.span / 14)) }, () => ({ at: int(r, 2, p.span - 2) * (r() < 0.7 ? 1 : -1), run: int(r, 2, 3), w: int(r, 2, 4) }));
  // the main ridge down from the summit: the line between the shadow and the lit face wanders as it falls
  const ridge = [];
  for (let k = 0, v = 0; k <= p.ph; k++) { if (k % 2 === 1) v = Math.max(-Math.round(p.span / 4), Math.min(Math.round(p.span / 4), v + int(r, -1, 1) + (k % 6 === 1 ? 1 : 0))); ridge.push(v); }
  for (let dx = -p.span; dx <= p.span; dx++) {
    const t = heightAt(p, dx);
    if (t <= 0) continue;
    const x = p.cx + dx;
    const snowLine = p.ph - p.snow + p.snowEdge[dx + p.span] - dip(dx);
    for (let y = hz - t; y < hz; y++) {
      const up = hz - y, down = hz - t - y; // px above the horizon; rows under this column's top (<= 0)
      const east = dx > ridge[Math.max(0, Math.min(p.ph, p.ph - up))];
      // the spur through this column at this row: it leans east as it falls, its west facet in shadow
      const facet = spurs.some(s => { const sx = s.at + Math.floor(-down / s.run); return dx < sx && dx >= sx - s.w && heightAt(p, s.at) > 0 && -down > 1; });
      let lit = east !== facet;
      let c = lit ? ink.lit : ink.shade;
      if (up >= snowLine) c = lit ? ink.snow : ink.snowShade;
      L.set(x, y, c);
    }
  }
}

// A cloud wisp: a thin tapered band of 's' at row y, len px from x0, 1 to 3 rows thick in the middle.
function wisp(L, x0, y, len, thick) {
  for (let i = 0; i < len; i++) {
    const f = Math.sin((Math.PI * (i + 0.5)) / len), rows = Math.max(1, Math.round(thick * f));
    for (let k = 0; k < rows; k++) L.set(x0 + i, y - k, 's');
  }
}

// 2x2 cells on the even grid (frame coords): c 'f' lit or 'w' a dark window.
const cell = (L, x, y, c) => { const x0 = x & ~1, y0 = y & ~1; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) L.set(x0 + a, y0 + b, c); return [x0, y0]; };

// A ruined keep standing on a crag top at row `base` (the crag's top row), centred on cx: a squat keep, one corner's
// turret still standing, the other broken off in steps, a broken curtain wall stub, a lit window and a dark one.
function keep(L, cx, base, ink) {
  const l = cx - 7, w = 14, h = 14;
  for (let y = base - h; y < base; y++) for (let x = l; x < l + w; x++) L.set(x, y, x < cx ? ink.shade : ink.lit);
  // crenels left (broken: every other merlon gone), the turret right, the broken corner left in steps
  for (let x = l + 3; x < l + w; x += 3) L.set(x, base - h - 1, x < cx ? ink.shade : ink.lit); // none over the broken corner: it would float
  for (let y = base - h - 9; y < base - h; y++) for (let x = l + w - 5; x < l + w; x++) L.set(x, y, x === l + w - 5 ? ink.shade : ink.lit);
  for (let x = l + w - 6; x <= l + w; x++) L.set(x, base - h - 10, ink.snow); // the turret's cap under snow
  for (let x = l + w - 5; x < l + w; x += 2) L.set(x, base - h - 11, ink.snow);
  for (const [dy, a] of [[0, 0], [1, 0], [1, 1], [2, 0], [2, 1], [2, 2], [3, 0]]) L.set(l + a, base - h + dy, '.');
  // a curtain wall stub off the west side, ruined
  for (let x = l - 5; x < l; x++) for (let y = base - 5 + ((x - l) % 3 === 0 ? 2 : 0); y < base; y++) L.set(x, y, ink.shade);
  cell(L, l + w - 4, base - h - 6, 'f'); // the turret's lit window
  cell(L, l + 4, base - h + 6, 'w');
}

// A slender tower on a crag top at row `base`, centred on cx, `w` wide (even), `h` tall to its eaves: a cone roof in
// steps, a ledge (a balcony) two thirds up, a lit window under the roof and a dark one lower.
function needle(L, cx, base, w, h, ink, lit = true) {
  const l = cx - w / 2;
  for (let y = base - h; y < base; y++) for (let x = l; x < l + w; x++) L.set(x, y, x < cx ? ink.shade : ink.lit);
  if (w >= 6) for (let x = l - 1; x <= l + w; x++) L.set(x, base - Math.round(h * 0.66), x < cx ? ink.shade : ink.lit);
  for (let k = 0, rw = w + 2; rw > 0; k++) { // the roof, its eaves one px over each side
    const rl = cx - rw / 2;
    for (let x = rl; x < rl + rw; x++) L.set(x, base - h - 1 - k, x < cx ? ink.snowShade : ink.snow);
    if (k % (w >= 6 ? 2 : 1) === 1 || w < 6) rw -= 2;
  }
  if (lit) cell(L, cx + (w >= 6 ? 0 : -1), base - h + 4, 'f');
  if (w >= 6) cell(L, cx - 2, base - Math.round(h * 0.4), 'w');
}

// A range: its peaks back to front, solid below the horizon (the feet, hidden by the cloud sea in front), then cloud
// wisps at the feet and the buildings on their crags.
function range(name, seed, build) {
  const r = lcg(seed), [W, H] = SIZES[name], hz = HORIZON[name], ink = INK[name], L = new Layer(W, H);
  L.fill(0, hz, W, H - hz, ink.shade);
  const peaks = peaksOf(r, W, RANGE[name], build.crags ?? []);
  for (const p of peaks) paintPeak(L, r, p, ink, hz);
  for (let x = int(r, 0, 20); x < W - 20; x += int(r, 50, 110)) wisp(L, x, hz - int(r, 1, build.wispUp), int(r, 24, 70), int(r, 1, 3));
  build.after?.(L, peaks, hz, ink, r);
  return L.rows();
}

function far() {
  return range('far', 0x70e1, {
    crags: [{ i: 5, w: 6, h: 54 }], wispUp: 8,
    after(L, peaks, hz, ink) { const p = peaks.find(q => q.crag); needle(L, p.cx, hz - p.ph, 4, 12, ink); },
  });
}

function mid() {
  return range('mid', 0x70e2, {
    crags: [{ i: 2, w: 16, h: 70 }], wispUp: 12,
    after(L, peaks, hz, ink) { const p = peaks.find(q => q.crag); keep(L, p.cx, hz - p.ph, ink); },
  });
}

function near() {
  return range('near', 0x70e3, {
    crags: [{ i: 1, w: 10, h: 62 }], wispUp: 10,
    after(L, peaks, hz, ink) { const p = peaks.find(q => q.crag); needle(L, p.cx, hz - p.ph, 8, 30, ink); },
  });
}

// low: the cloud sea's tops, seen from above: bands of billows, small near the horizon (row 0, far away) and larger
// toward the viewer, each band overlapping the one behind it; a billow's body in '2', its rim toward the moon (east)
// in '3', the troughs between them '1'. Solid everywhere (the seam: every column solid in every row).
function low(seed) {
  const r = lcg(seed), [W, H] = SIZES.low, L = new Layer(W, H);
  L.fill(0, 0, W, H, '1');
  for (const [y0, rmin, rmax] of [[2, 3, 6], [10, 5, 9], [22, 8, 13], [38, 11, 17], [56, 14, 22]]) {
    for (let x = int(r, 0, rmax); x < W; ) {
      const rad = int(r, rmin, rmax), cy = y0 + rad + int(r, -1, 1);
      for (let dx = -rad; dx <= rad; dx++) {
        const e = Math.round(cy - Math.sqrt(rad * rad - dx * dx)), bottom = cy + Math.round(rad * 0.25);
        for (let y = Math.max(0, e); y < Math.min(H, bottom); y++) {
          const rim = y - e < (dx > 0 ? 2 : 1) && dx > -rad * 0.3;
          L.set(x + dx, y, y >= bottom - 2 ? '1' : rim ? '3' : '2');
        }
      }
      x += Math.round(rad * (1.1 + 0.6 * r()));
    }
  }
  return L.rows();
}

export default () => ({ far: far(), mid: mid(), near: near(), low: low(0x70e4) });

// The sky: a gibbous moon to the east (it lights the east faces), dim at every hour: its lit part in the extra slot
// '5' (the vista inks' lighter slot, so it reads over the dark sky), the shadowed limb and the maria in '4'. Sparse
// stars. docs/theme-packs.md "The sky".
function moon(R = 13) {
  const n = 2 * R + 1, rows = [];
  const maria = [[-3, -3, 3], [2, -1, 2.5], [-1, 4, 2], [4, 4, 1.5]];
  for (let y = 0; y < n; y++) {
    let row = '';
    for (let x = 0; x < n; x++) {
      const dx = x - R, dy = y - R, d = Math.hypot(dx, dy);
      if (d > R + 0.3) { row += '.'; continue; }
      const shadow = Math.hypot(dx + R * 0.55, dy) > R * 1.05 && dx < 0; // the terminator: the west limb in shadow
      const mare = maria.some(([mx, my, mr]) => Math.hypot(dx - mx, dy - my) <= mr);
      row += shadow || mare ? '4' : '5';
    }
    rows.push(row);
  }
  return rows;
}
export const sky = {
  frames: { 'sky moon': moon() },
  anchors: { 'sky moon': { x: 0.72, up: 122, az: 40, el: 13 }, stars: { density: 0.0015 } },
};
