// The worlds that bring HD art of their own: a folder each, in one format whether the app ships it (./worlds/<id>/) or a
// theme pack does (docs/theme-packs.md): hd.json, the look; hd-models.json and hd-models.bin, the models
// (tools/hd_art/worlds/build.py). Read when the world is picked, never evaluated, every number checked: a pack's is untrusted.
// The first five worlds' own machines stay in the shared file (look.js LOOKS).
import { THEMES } from '../theme.js';
import { recolour } from '../themepack.js';

export const FIVE = ['tier2', 'forge', 'xenos', 'night', 'contrast'];
export const SHIPPED = ['cyber', 'corpo', 'rain', 'matrix', 'synth', 'orbital', 'tower', 'vault', 'darwin'];
export const LOOK_ALONE = ['corpo', 'rain', 'matrix', 'synth']; // styles with no model of their own (the app's server answers a missing file with its page)
export const DRAWN = ['cyber', 'orbital', 'tower', 'vault', 'darwin']; // and an own set for the 3D Anime view, laid over it: hd-anime.json, hd-anime.bin (tools/hd_art/anime/build.py). A pack brings none.
const readers = new Map(SHIPPED.map(id => [id, async name => { if (LOOK_ALONE.includes(id) && name !== 'hd.json') throw Object.assign(new Error('not found'), { code: 'ENOENT' }); const r = await fetch(new URL(`./worlds/${id}/${name}`, import.meta.url)); if (!r.ok) throw new Error(`${id}/${name}: ${r.status}`); return new Uint8Array(await r.arrayBuffer()); }]));
const looks = new Map(); // id -> its hd.json, checked
// read: name -> its bytes. look: its hd.json when it is known already (a pack's, read at start)
const dropped = new Set(); // failed: none until the app restarts, whatever it is a style of
export const addHD = (id, read, look) => { dropped.delete(id); readers.set(id, read); if (look) looks.set(id, look); };
export const dropHD = id => { dropped.add(id); readers.delete(id); looks.delete(id); };

// Where a world's pieces and look come from, its own first: itself, what it is a style of, what its hd.json is like.
export function chainOf(id) {
  const chain = [];
  for (let at = id; at && !chain.includes(at) && chain.length < 4; at = (looks.get(at)?.like ?? THEMES[at]?.artOf)) if (FIVE.includes(at) || readers.has(at)) chain.push(at); else if (!THEMES[at]?.artOf) break;
  return chain;
}
// a world of its own needs its own people: with none of them it stays in 3D, never drawn with another's; so does a style
// whose base brings none, or failed
export const hasHD = id => !dropped.has(id) && chainOf(id).some(w => FIVE.includes(w) || !(looks.get(w)?.like ?? THEMES[w]?.artOf));
export const lookIn = id => looks.get(id);

// ---- hd.json ----
export const PEOPLE = ['scribe', 'scribe_sit', 'adept', 'watch', 'MAGOS'];
const oneOrMore = (n, ok) => v => (Array.isArray(v) ? list(n, ok)(v) : ok(v));
const LAYERS = ['stone', 'wood', 'metal', 'cloth', 'leather', 'parch', 'smooth', 'block', 'flag'];
const num = (lo, hi) => v => (typeof v === 'number' && v >= lo && v <= hi ? '' : `must be a number from ${lo} to ${hi}`);
const hex = v => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? '' : 'must be a #rrggbb colour');
const rgba = v => (typeof v === 'string' && /^rgba\(\d{1,3},\d{1,3},\d{1,3},(0|1|0?\.\d+)\)$/.test(v) ? '' : 'must be rgba(r,g,b,a), no spaces');
const bool = v => (typeof v === 'boolean' ? '' : 'must be true or false');
const one = (...of) => v => (of.includes(v) ? '' : `must be one of ${of.join(', ')}`);
const tup = (n, of) => v => (Array.isArray(v) && v.length === n ? v.map(of).find(Boolean) ?? '' : `must be a list of ${n}`);
const obj = (keys, ...need) => v => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return 'must be an object';
  for (const k of need) if (v[k] === undefined) return `${k}: required`;
  for (const [k, x] of Object.entries(v)) { if (!Object.hasOwn(keys, k)) return `${k.slice(0, 40)}: unknown key`; const e = keys[k](x); if (e) return `${k.slice(0, 40)}: ${e}`; }
  return '';
};
const LIGHTS = ['fire', 'ember', 'green'];
const list = (most, of) => v => (Array.isArray(v) && v.length <= most ? v.map(of).find(Boolean) ?? '' : `must be a list of ${most} at most`);
const lamp = v => (Array.isArray(v) && v.length === 6 ? [num(-60, 260)(v[0]), num(-10, 160)(v[1]), num(-60, 120)(v[2]), one(...LIGHTS)(v[3]), num(0, 6)(v[4]), num(0, 1)(v[5])].find(Boolean) ?? '' : 'must be [u, y, v, "fire" | "ember" | "green", strength, flicker]');
const skin = obj({ hex, layer: one(...LAYERS), tile: num(8, 400) });
const disc = obj({ dir: tup(3, num(-1, 1)), size: num(0.01, 1), hex, low: hex, bands: num(0, 24), glow: num(0, 3) }, 'dir', 'size', 'hex');
const hour = obj({ top: hex, low: hex, fog: hex, sun: tup(3, num(0, 2)), power: num(0, 6), dir: tup(3, num(-1, 1)), sky: hex, ground: hex, amb: num(0, 4), env: num(0, 3), expo: num(0.3, 2.5), cloud: num(0, 2), stars: num(0, 6), disc });
export const LOOK_KEYS = {
  format: v => (v === 1 ? '' : 'must be 1'), like: v => (FIVE.includes(v) || SHIPPED.includes(v) ? '' : 'must be a world the app ships in HD'), notes: v => (typeof v === 'string' || (Array.isArray(v) && v.every(x => typeof x === 'string')) ? '' : 'must be a text or a list of texts'),
  repaint: bool, stone: hex, plate: num(0, 1), rust: num(0, 1), glass: tup(3, num(0, 3)), flame: hex, brazier: hex, wash: rgba, mark: rgba, room: rgba, carpet: tup(2, hex), beam: tup(3, num(0, 3)), night: hour, day: hour,
  light: obj({ fire: hex, ember: hex, green: hex, flow: hex }),
  lights: v => (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).length > 60 ? 'must be an object' : Object.entries(v).map(([k, l]) => { const e = list(8, lamp)(l); return e && `${k.slice(0, 40)}: ${e}`; }).find(Boolean) ?? ''),
  shoulder: obj(Object.fromEntries(PEOPLE.map(p => [p, num(8, 60)]))),
  hall: obj({
    stone: hex, pale: hex, dark: hex, iron: hex, brass: hex, // the walls; their caps; their plinth; the bars and bands; the pipes and rails
    wall: skin, trim: skin, floor: skin,
    seams: oneOrMore(4, obj({ u: num(8, 200), at: list(8, num(8, 118)), hex, wide: num(0.2, 8), deep: num(0.1, 4), glow: num(0, 1), layer: one(...LAYERS) })), // battens on the walls: a pitch along them, heights across
    dado: obj({ h: num(10, 80), hex, layer: one(...LAYERS), tile: num(8, 400), cap: hex }, 'h'), // another matter up to a height
    pipes: bool, tube: obj({ hex, glow: num(0, 1), r: num(0.4, 4) }), pilasters: bool, // tube: the upper pipe as a light
    pattern: obj({ kind: one('grid', 'checker', 'tiles', 'planks'), size: num(6, 120), hex, to: hex, wide: num(0.2, 6), alpha: num(0, 1), glow: num(0, 1) }), // painted on the floor
    channel: tup(3, hex), plate: hex, fringe: bool, ring: one('cog', 'ring', 'none'), motif: one('diamond', 'grid', 'star', 'none'), font: one('serif', 'sans', 'mono'), rail: one('bars', 'panel'),
    ground: obj({ hex, line: hex, size: num(20, 400), glow: num(0, 2), y: num(-420, -14) }), // a plain to the horizon, a lit grid on it when it has a line
    city: one('towers', 'none'), mass: bool, // what stands round the hall; the mass it stands on
    window: obj({ kind: one('stained', 'plain', 'sky'), shape: one('arch', 'rect', 'round'), w: num(6, 34), y0: num(2, 80), y1: num(10, 96), low: hex, top: hex, light: num(0, 2) }),
  }),
};
export function checkLook(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return ['hd: not an object'];
  const bad = Object.entries(json).flatMap(([k, v]) => { const e = Object.hasOwn(LOOK_KEYS, k) ? LOOK_KEYS[k](v) : 'unknown key'; return e ? [`${k.slice(0, 40)}: ${e}`] : []; });
  if (json.format === undefined) bad.push('format: required'); return bad.slice(0, 8);
}

// ---- hd-models.* ----
export const RAW_MAX = 12e6, TRIS_MAX = 260000, STRIDE = 28;
// one detail of a piece: the hall stands dozens of some, a hundred towers
const most = name => (PEOPLE.includes(name) ? 80000 : name.startsWith('TOWER') ? 5000 : 25000);
// The problems of a models file: its head parsed, `bin` its bytes unpacked; known: the names the hall draws.
export function checkModels(head, bin, known) {
  const isInt = (v, hi) => Number.isInteger(v) && v >= 0 && v <= hi, n = bin.byteLength;
  if (!head || head.stride !== STRIDE || !head.models || typeof head.models !== 'object' || Array.isArray(head.models)) return ['hd-models.json: not a models file of this version'];
  const bad = []; let tris = 0;
  if (head.shoulder !== undefined) { const e = obj(Object.fromEntries(PEOPLE.map(p => [p, num(8, 60)])))(head.shoulder); if (e) bad.push(`shoulder: ${e}`); }
  for (const [name, m] of Object.entries(head.models)) {
    const no = why => bad.push(`${name.slice(0, 40)}: ${why}`);
    if (known && !known.has(name)) { no('not a piece of the hall'); continue; }
    if (!Array.isArray(m?.box) || m.box.length !== 6 || !m.box.every(x => Number.isFinite(x) && Math.abs(x) < 256)) { no('its box'); continue; }
    if (!Array.isArray(m.lods) || !m.lods.length || m.lods.length > 2) { no('one or two details'); continue; }
    for (const L of m.lods) {
      if (!L || !isInt(L.v, n) || !isInt(L.nv, 400000) || !isInt(L.i, n) || !isInt(L.ni, 600000) || !L.ni || L.ni % 3 || L.nv > L.ni || (L.w !== 2 && L.w !== 4) || L.v % 4 || L.i % L.w || L.v + L.nv * STRIDE > n || L.i + L.ni * L.w > n) { no('its place in the file'); break; }
      if (L.ni / 3 > most(name)) { no(`${L.ni / 3} triangles: ${most(name)} at most`); break; }
      tris += L.ni / 3; const ix = L.w === 4 ? new Uint32Array(bin, L.i, L.ni) : new Uint16Array(bin, L.i, L.ni); let top = 0; for (const k of ix) if (k > top) top = k; if (top >= L.nv) { no('a corner that does not exist'); break; }
      const lay = new Int16Array(bin, L.v, L.nv * STRIDE / 2); let ok = true; for (let k = 3; k < lay.length; k += STRIDE / 2) if (lay[k] < 0 || lay[k] > 9) ok = false; if (!ok) { no('a layer that does not exist'); break; }
    }
  }
  if (tris > TRIS_MAX) bad.push(`${tris} triangles: ${TRIS_MAX} at most`);
  return bad;
}
// gzip, read by the browser's own decoder, given up past `most` bytes
export async function gunzip(packed, most = Infinity) {
  const r = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > most) { await r.cancel(); throw new Error(`more than ${most} bytes once unpacked`); } parts.push(value); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out.buffer;
}
const text = bytes => JSON.parse(new TextDecoder().decode(bytes));
const absent = e => e?.code === 'ENOENT';
export async function readLook(read) { // -> hd.json, or null when the theme has none; throws what is wrong with it
  let b; try { b = await read('hd.json'); } catch (e) { if (absent(e)) return null; throw e; }
  const json = text(b), bad = checkLook(json); if (bad.length) throw new Error(`hd.json: ${bad.join('; ')}`); const { notes, ...look } = json; return look;
}
// One world's own set, whole or not at all. -> { head, bin, drawn: the same of its 3D Anime set } (none: a look alone)
export async function readSet(id, known, anime = false) {
  const read = readers.get(id); if (!read) return null;
  if (!looks.has(id)) { const l = await readLook(read); if (!l) throw new Error(`${id}: no hd.json`); looks.set(id, l); }
  let h; try { h = await read('hd-models.json'); } catch (e) { if (absent(e)) h = null; else throw e; }
  const head = h && text(h), bin = h && await gunzip(await read('hd-models.bin'), RAW_MAX), bad = h ? checkModels(head, bin, known) : [];
  if (!looks.get(id).like && !THEMES[id]?.artOf) for (const p of PEOPLE) if (!head?.models?.[p]) bad.push(`${p}: a world of its own brings its people`);
  if (bad.length) throw new Error(`${id}: ${bad.slice(0, 6).join('; ')}`);
  if (!h || !anime || !DRAWN.includes(id)) return h ? { head, bin } : null;
  try { // its drawn models cannot be used: its HD ones, in the anime pen; the world is not lost for that
    const drawn = { head: text(await read('hd-anime.json')), bin: await gunzip(await read('hd-anime.bin'), RAW_MAX) }, wrong = checkModels(drawn.head, drawn.bin, known);
    if (wrong.length) throw new Error(wrong.slice(0, 6).join('; '));
    return { head, bin, drawn };
  } catch (e) { console.warn(`${id}: its 3D Anime models`, e); return { head, bin }; }
}
// A style's colours over its base's models: the same hue ranges its palette moved by (theme.json bands). Colours are stored as
// the square roots of their linear parts.
export function rehued(bands) {
  const seen = new Map(), up = x => { x /= 255; x *= x; return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); }, down = x => { x /= 255; return Math.round(255 * Math.sqrt(x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); };
  return c => { for (let i = 0; i < c.length; i += 4) { const k = c[i] << 16 | c[i + 1] << 8 | c[i + 2]; let o = seen.get(k); if (!o) { const h = recolour('#' + [c[i], c[i + 1], c[i + 2]].map(x => up(x).toString(16).padStart(2, '0')).join(''), bands); seen.set(k, o = [1, 3, 5].map(j => down(parseInt(h.slice(j, j + 2), 16)))); } c[i] = o[0]; c[i + 1] = o[1]; c[i + 2] = o[2]; } };
}
