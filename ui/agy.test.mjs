// The Antigravity scribe's look (agy.js; spec 2026-11-30-antigravity-parity-design D2/D8): in every world and rank,
// its robe recoloured far from the Claude scribe's and its rank order kept, the sash untouched, and the Gemini mark
// laid on the robe only, at the places the body's own sheet gives; a world (or pack) whose scribe has no places for
// it wears the recolour alone.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { THEMES, T, setTheme } from './theme.js';
import './themes.js';
import { SCRIBE, SCRIBE_AT, SCRIBE39, SCRIBE39_AT, MAPS, RES, rankOf, marked, loadAllArt } from './sprites.js';
import { RANKS } from './ranks.js';
import { bodyOf, bodyOf39 } from './actors.js';
import { agyRobe, hsl, MARK_INK } from './agy.js';
await loadAllArt();

const ROBE = new Set(['r', 'R', 'd']);
const model = r => ['opus', 'sonnet', 'haiku'].find(m => rankOf(m) === r);
const scribe = (source, r, pose, dir) => ({ id: 's', s: { status: 'busy', source, context: { model: model(r) } }, sash: '#5fae7a', pose, dir, x: 50, y: 50, wait: 0, walked: 0, fx: [], t: 0 });
// CIE76 distance, sRGB -> Lab (D65)
const lab = h => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92));
  const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [x, y, z] = [(r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, r * 0.2126 + g * 0.7152 + b * 0.0722, (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883].map(f);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const dE = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

const ids = Object.keys(THEMES);
assert.ok(ids.length >= 14, `every world visited (${ids.length})`);

// The colours: far from the Claude robe, the ranks' lightness order kept, the sash never touched.
for (const id of ids) {
  setTheme(id);
  const L = RANKS.map(r => [hsl({ ...T.px, ...T.rank[r].robe }.r)[2], hsl(agyRobe({ ...T.px, ...T.rank[r].robe }).r)[2]]);
  for (const [i, r] of RANKS.entries()) {
    const robe = { ...T.px, ...T.rank[r].robe }, agy = agyRobe(robe);
    assert.ok(dE(robe.r, agy.r) >= 20, `${id} ${r}: agy robe ${agy.r} too close to ${robe.r} (ΔE ${dE(robe.r, agy.r).toFixed(1)})`);
    assert.ok(!('y' in agy), `${id} ${r}: the sash is the project's`);
    assert.ok(hsl(agy.d)[2] <= hsl(agy.r)[2] && hsl(agy.r)[2] <= hsl(agy.R)[2], `${id} ${r}: shadow, body, lit still in that order`);
    for (const [j] of RANKS.entries()) if (L[i][0] < L[j][0]) assert.ok(L[i][1] < L[j][1], `${id}: ${r} stays darker than ${RANKS[j]}`);
  }
}
// a marker gilded by its rank (gold on ivory, a cream rim on an orange robe) keeps its gold; one the robe's colour follows it
setTheme('tier2');
assert.equal(agyRobe({ ...T.px, ...T.rank.high.robe }).t, undefined, 'tier2 high: the gold hood rim stays gold');
assert.ok(agyRobe({ ...T.px, ...T.rank.standard.robe }).t, 'tier2 standard: the robe-red hood rim turns with the robe');
setTheme('contrast');
assert.ok(agyRobe({ ...T.px, ...T.rank.standard.robe }).z, 'contrast standard: the Tier II red cog on its brighter robe turns too');
setTheme('darwin');
assert.equal(agyRobe({ ...T.px, ...T.rank.high.robe }).z, undefined, 'darwin high: the gold cog on the orange robe stays gold');
assert.equal(agyRobe({ ...T.px, ...T.rank.high.robe }).j, undefined, 'darwin high: its hub with it');

// The mark's slots are its own: no body, arm, scroll or gesture frame of any world draws them.
const SLOTS = Object.keys(MARK_INK);
for (const id of ids) {
  setTheme(id);
  const frames = [SCRIBE, SCRIBE39].flatMap(F => [F, ...Object.values(F.rank ?? {})].flatMap(L => [...Object.entries(L).filter(([k]) => k !== 'rank' && k !== 'marks')
    .flatMap(([, v]) => (Array.isArray(v) && Array.isArray(v[0]) ? v : Array.isArray(v) ? [v] : v && typeof v === 'object' ? Object.values(v) : []))]));
  if (MAPS.ARM) frames.push(MAPS.ARM, MAPS.ARM_L);
  for (const f of frames) for (const row of f ?? []) for (const c of SLOTS) assert.ok(!row.includes(c), `${id}: a scribe frame draws the mark's slot '${c}'`);
}

// The mark on the body: only over robe pixels, at the body sheet's place, and mostly seen; the Claude scribe unmarked.
const GLYPH = () => SCRIBE.marks?.['glyph agy'];
function laid(plain, agy, at, tag) {
  const g = GLYPH(), x = at.x * RES, y = at.y * RES;
  let shown = 0, inked = 0;
  plain.forEach((row, j) => [...row].forEach((c, i) => {
    const o = g[j - y]?.[i - x], now = agy[j][i];
    if (o && o !== '.') { inked++; if (ROBE.has(c)) { assert.equal(now, o, `${tag}: robe at ${i},${j} takes the mark`); shown++; } else assert.equal(now, c, `${tag}: ${c} at ${i},${j} is not robe: never painted`); }
    else assert.equal(now, c, `${tag}: ${i},${j} outside the mark unchanged`);
  }));
  assert.equal(inked, g.join('').replace(/\./g, '').length, `${tag}: the whole mark inside the frame`);
  return shown / inked;
}
// The worlds whose body has no clean robe patch for a face (tools/agy_art.mjs says why): the recolour alone there.
// Exactly these: a place lost anywhere else turns this red, and so does one of these gaining a place.
const UNPLACED = { vault: ['up', 'N'] };
const unplaced = (id, face) => !!UNPLACED[id]?.includes(face);
for (const [id, faces] of Object.entries(UNPLACED)) {
  setTheme(id);
  for (const f of faces) assert.ok(!(f === 'N' ? SCRIBE39_AT : SCRIBE_AT)[`glyph ${f}`], `${id}: listed without a place ${f}, yet has one`);
}
for (const id of ids) {
  setTheme(id);
  assert.ok(GLYPH(), `${id}: the mark is drawn`);
  for (const r of RANKS) {
    const A = SCRIBE_AT.rank?.[r] ?? SCRIBE_AT, A39 = SCRIBE39_AT.rank?.[r] ?? SCRIBE39_AT;
    for (const [pose, dir, face] of [['desk', 'up', 'up'], ['walk', 'up', 'up'], ['walk', 'down', 'down'], ['walk', 'right', null]]) {
      const tag = `${id} ${r} ${pose} ${dir}`, c = bodyOf(scribe('claude', r, pose, dir)), a = bodyOf(scribe('antigravity', r, pose, dir));
      assert.equal(a.over.y, c.over.y, `${tag}: the same sash`);
      assert.notEqual(a.over.r, c.over.r, `${tag}: its own robe`);
      if (!face || unplaced(id, face)) { assert.equal(a.map, c.map, `${tag}: ${face ?? 'the side'}: no mark`); continue; }
      assert.ok(A[`glyph ${face}`], `${tag}: a place for the mark`);
      const seen = laid(c.map, a.map, A[`glyph ${face}`], tag);
      assert.ok(seen >= (pose === 'desk' ? 0.85 : 0.8), `${tag}: only ${(seen * 100).toFixed(0)}% of the mark shows`);
      assert.equal(bodyOf(scribe('antigravity', r, pose, dir)).map, a.map, `${tag}: one map per frame (the sprite cache's identity)`);
    }
    if (!SCRIBE39.N) continue;
    for (const [pose, dir, face] of [['desk', 'up', 'N'], ['walk', 'up', 'N'], ['walk', 'down', 'S'], ['walk', 'right', null]]) {
      const tag = `${id} 39° ${r} ${pose} ${dir}`, c = bodyOf39(scribe('claude', r, pose, dir)), a = bodyOf39(scribe('antigravity', r, pose, dir));
      assert.equal(a.over.y, c.over.y, `${tag}: the same sash`);
      if (!face || unplaced(id, face)) { assert.equal(a.map, c.map, `${tag}: ${face ?? 'the side'}: no mark`); continue; }
      assert.ok(A39[`glyph ${face}`], `${tag}: a place for the mark`);
      const seen = laid(c.map, a.map, A39[`glyph ${face}`], tag);
      assert.ok(seen >= (pose === 'desk' ? 0.85 : 0.8), `${tag}: only ${(seen * 100).toFixed(0)}% of the mark shows`);
    }
  }
}
// a gesture at the desk keeps the mark (no flicker while it thinks or stretches): every rank's gesture frames, both views
let gestures = 0;
for (const id of ids) {
  setTheme(id);
  for (const r of RANKS) for (const [F, A, face] of [[SCRIBE, SCRIBE_AT, 'up'], [SCRIBE39, SCRIBE39_AT, 'N']]) {
    const G = F.rank?.[r]?.gesture ?? F.gesture ?? {}, at = (A.rank?.[r] ?? A)[`glyph ${face}`];
    for (const [g, frame] of Object.entries(G)) {
      gestures++;
      const seen = laid(frame, marked(frame, SCRIBE, A.rank?.[r] ?? A, face, 'agy', ROBE), at, `${id} ${r} ${face} ${g}`);
      assert.ok(seen >= 0.85, `${id} ${r} ${face} ${g}: only ${(seen * 100).toFixed(0)}% of the mark shows`);
    }
  }
}
assert.ok(gestures >= 6, `the gestures were visited (${gestures})`);

// A theme pack's own scribe: without places for the mark it loads (never refused) and wears the recolour alone; with
// them, the mark at its own places, never the base sheet's.
{
  const repo = fileURLToPath(new URL('..', import.meta.url));
  const script = `
    const fs = await import('node:fs');
    const { loadPacks, PACKS } = await import('./ui/themes.js');
    const disk = f => new Uint8Array(fs.readFileSync('ui/art/' + f));
    const vault = JSON.parse(fs.readFileSync('ui/art/vault/scribe.json', 'utf8'));
    const strip = j => { const c = structuredClone(j); for (const k of Object.keys(c.meta.anchors)) if (k.startsWith('glyph ')) delete c.meta.anchors[k]; return JSON.stringify(c); };
    const moved = j => { const c = structuredClone(j); c.meta.anchors['glyph up'] = [13, 18]; return JSON.stringify(c); };
    const front = j => JSON.stringify({ frames: { 'down 0': j.frames['down 0'] }, meta: { ...j.meta, anchors: {} } }); // its own front only
    const files = {
      'p/older/theme.json': JSON.stringify({ format: 1, name: 'Older', base: 'vault', art: ['scribe'] }),
      'p/older/scribe.json': strip(vault), 'p/older/scribe.png': disk('vault/scribe.png'),
      'p/moved/theme.json': JSON.stringify({ format: 1, name: 'Moved', base: 'vault', art: ['scribe'] }),
      'p/moved/scribe.json': moved(vault), 'p/moved/scribe.png': disk('vault/scribe.png'),
      'p/front/theme.json': JSON.stringify({ format: 1, name: 'Front', base: 'forge', art: ['scribe'] }),
      'p/front/scribe.json': front(vault), 'p/front/scribe.png': disk('vault/scribe.png'),
    };
    const read = async (dir, p) => { if (!(dir + '/' + p in files)) throw Object.assign(new Error(p + ': not found'), { code: 'ENOENT' }); const v = files[dir + '/' + p]; return typeof v === 'string' ? new TextEncoder().encode(v) : v; };
    await loadPacks([{ id: 'a/p', dir: 'p', themes: ['older', 'moved', 'front'] }], read);
    const { THEMES, setTheme } = await import('./ui/theme.js');
    const { SCRIBE_AT } = await import('./ui/sprites.js');
    const { bodyOf } = await import('./ui/actors.js');
    const a = src => ({ id: 's', s: { status: 'busy', source: src, context: null }, sash: '#5fae7a', pose: 'desk', dir: 'up', x: 50, y: 50, wait: 0, walked: 0, fx: [], t: 0 });
    const out = { themes: Object.keys(THEMES).filter(id => id.startsWith('a/p:')).sort(), problems: PACKS.get('a/p').problems };
    for (const id of out.themes) { setTheme(id); const c = bodyOf(a('claude')), g = bodyOf(a('antigravity'));
      out[id] = { at: SCRIBE_AT['glyph up'] ?? null, front: SCRIBE_AT['glyph down'] ?? null, same: c.map === g.map, recoloured: c.over.r !== g.over.r }; }
    console.log(JSON.stringify(out));`;
  const out = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { cwd: repo, encoding: 'utf8' }));
  assert.deepEqual(out.themes, ['a/p:front', 'a/p:moved', 'a/p:older'], JSON.stringify(out));
  assert.deepEqual(out.problems, [], JSON.stringify(out.problems));
  assert.deepEqual(out['a/p:older'], { at: null, front: null, same: true, recoloured: true }, 'a pack scribe without places: the recolour alone, not the base places');
  assert.deepEqual(out['a/p:moved'], { at: { x: 6.5, y: 9 }, front: { x: 8.5, y: 8.5 }, same: false, recoloured: true }, 'a pack scribe with places: its own');
  assert.deepEqual([out['a/p:front'].at, out['a/p:front'].front], [{ x: 3, y: 4 }, null], 'a pack that redraws only its front: the base back place, none on its own front');
}

console.log('agy: ok');
