// What a world changes in the HD hall: its matter, its light and its own machines, over the shared models. The colours a theme already names
// (its palette, theme.js px) are read from it; only what a palette cannot say is set here: the walls' matter, the sky,
// the hour's light. Ordo Administratum is the models' own colours: `own`, nothing repainted.
import { T, THEMES } from '../theme.js';
import { recolour } from '../themepack.js';
import { chainOf, lookIn } from './worlds.js';
import { linear } from './boxes.js';

const SKY = {
  night: { top: '#0b1020', low: '#4a3a3e', fog: '#2c2529', sun: [0.55, 0.68, 1], power: 1.5, dir: [-0.42, 0.8, 0.44], sky: '#4a5a86', ground: '#2a1c12', amb: 0.95, env: 0.6, expo: 1.35 },
  day: { top: '#5c6a7c', low: '#c0a988', fog: '#a4957f', sun: [1, 0.86, 0.66], power: 3.0, dir: [0.45, 0.8, 0.35], sky: '#c5cede', ground: '#6d5a44', amb: 1.15, env: 0.75, expo: 0.82 },
};
// the first world's day in the 3D Anime view: a low strong sun, so that every form throws a clean shade
const DRAWN_DAY = { power: 6, dir: [0.72, 0.55, -0.22], amb: 0.8, env: 0.5 };
export const LOOKS = {
  tier2: { own: true, plate: 0, stone: '#ffffff', glass: [1, 1, 1], models: [], night: {}, day: {} },
  // the forge-archive: riveted plate for stone, molten orange in the floor, amber screens, a sky of smoke and furnaces
  forge: {
    plate: 1, stone: '#d8b8a0', glass: [1.25, 0.72, 0.4],
    models: ['COGITATOR', 'roomcog', 'RECAFF', 'TOWER_0', 'TOWER_1', 'TOWER_2'], // of its own shape (tools/hd_art/forge.py): '<name> <world>' stands for them
    night: { top: '#0d0706', low: '#5c2e18', fog: '#2e1a10', sun: [1, 0.66, 0.42], power: 1.7, sky: '#8a6450', ground: '#5a3018', amb: 1.5, env: 0.9 },
    day: { top: '#6a5a4c', low: '#b08a62', fog: '#947252', sun: [1, 0.8, 0.55], power: 2.8, sky: '#d8c0a4', ground: '#7a5030', amb: 1.5, env: 1.0 },
  },
  // Ordo Xenos
  xenos: {
    plate: 1, rust: 0, stone: '#a6c6da', glass: [0.6, 1, 0.95], flame: '#a8d8ff', wash: 'rgba(14,62,42,.55)', mark: 'rgba(66,160,120,.42)',
    carpet: ['#2a5544', '#1e3d30'], models: ['COGITATOR', 'roomcog', 'RECAFF', 'TOWER_0', 'TOWER_1', 'TOWER_2'], // of its own shape (tools/hd_art/xenos.py)
    night: { top: '#020708', low: '#1b3836', fog: '#0f2222', sun: [0.6, 0.86, 0.92], power: 1.6, sky: '#4c7678', ground: '#102a26', amb: 1.45, env: 0.9 },
    day: { top: '#4a666c', low: '#a6beba', fog: '#7c9694', sun: [0.84, 0.95, 1], power: 2.7, sky: '#d4eaf0', ground: '#4c6664', amb: 1.5, env: 1.15, expo: 0.88 },
  },

  // Ordo Malleus: the vigil's chapel-armoury: slate-blue ashlar, violet witch-fire, the warp low on the sky
  night: {
    plate: 0, stone: '#8d96b4', glass: [0.7, 0.75, 1.2], flame: '#a99aff', wash: 'rgba(12,14,30,.5)', mark: 'rgba(168,176,188,.3)',
    carpet: ['#46527e', '#222b50'], models: ['COGITATOR', 'roomcog', 'RECAFF', 'TOWER_0', 'TOWER_1', 'TOWER_2'],
    night: { top: '#070914', low: '#3b2860', fog: '#1c1930', sun: [0.62, 0.66, 1], power: 1.6, sky: '#6a70a8', ground: '#221c38', amb: 1.5, env: 1.0 },
    day: { top: '#3c4262', low: '#8c78a8', fog: '#6a6286', sun: [0.86, 0.86, 1], power: 2.5, sky: '#c2c6e4', ground: '#4a4460', amb: 1.35, env: 0.95 },
  },

  // Ordo Hereticus
  contrast: {
    plate: 0, stone: '#e4ebff', glass: [1.2, 0.9, 0.6], wash: 'rgba(20,4,2,.5)', mark: 'rgba(224,176,64,.4)', room: 'rgba(70,64,64,.5)',
    models: ['COGITATOR', 'roomcog', 'RECAFF', 'TOWER_0', 'TOWER_1', 'TOWER_2'], // tools/hd_art/contrast.py
    night: { top: '#0a090e', low: '#362628', fog: '#221e22', sun: [0.72, 0.82, 1], power: 2.0, sky: '#8c94b0', ground: '#46424a', amb: 1.55, env: 0.8, expo: 1.3 },
    day: { top: '#48444e', low: '#877872', fog: '#6e6464', sun: [1, 0.97, 0.93], power: 3.4, sky: '#dce0ec', ground: '#8a8482', amb: 1.6, env: 1.0, expo: 0.86 },
  },
};
// The fields: plate 1: walls and floor of metal plates (rust: 0 clean .. 1), 0: of stone; stone: their tint; glass: the windows'
// tint; flame: a cold fire's colour (left out: the models' own warm one); brazier: the gate's fires alone; wash, mark: under the Sanctum's carpet, on it; carpet: its border and
// field (left out: the palette's); room: under a department's tint;
// models: the pieces of its own shape; night, day: what differs from SKY
// a theme's ink as #rrggbb: a pack's may be written rgb() or be a set (then the palette's own)
export const inkOf = (v, other) => {
  if (typeof v !== 'string') return other;
  if (v[0] === '#') return v.slice(0, 7);
  return '#' + v.match(/[\d.]+/g).slice(0, 3).map(n => Math.round(+n).toString(16).padStart(2, '0')).join('');
};
const norm = c => { const m = Math.max(...c, 1e-4); return c.map(x => x / m); };
const MARK = 'rgba(200,150,70,.34)', ROOM = 'rgba(24,16,14,.72)', WARM = { fire: [1, 0.5, 0.17], ember: [1, 0.33, 0.08], spark: [4, 1.5, 0.35] }, cold = hex => { const c = norm(linear(hex)); return { fire: c, ember: c.map(x => x ** 1.4), spark: c.map(x => 4 * x ** 1.4) }; };

// What the hall is built of (room.js, air.js): a world with art of its own says what it changes (worlds.js LOOK_KEYS hall)
export const HALL = {
  stone: '#8b867c', pale: '#9a958a', dark: '#5f5b54', iron: '#3b3e44', brass: '#c08a3e', wall: { layer: 'block', tile: 78 }, trim: { layer: 'stone' }, floor: { hex: '#a29c92', layer: 'flag', tile: 112 },
  pipes: true, pilasters: true, channel: ['#6e5024', '#15110d', '#2b241a'], plate: '#15100c', fringe: true, ring: 'cog', motif: 'diamond', font: 'serif', rail: 'bars', city: 'towers', mass: true, window: { kind: 'stained', shape: 'arch', light: 1 },
};
const isObj = v => v && typeof v === 'object' && !Array.isArray(v), over = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b ?? {})) if (v !== undefined) o[k] = isObj(v) && isObj(o[k]) ? over(o[k], v) : v; return o; };

// A world's look as written: its own over what it is a style of (its colours moved as the style's palette is) or like.
export function written(id) {
  const chain = chainOf(id).reverse(); let L = {}, bands = null, at = null;
  for (const c of chain) { if (at !== null && (bands = THEMES[c]?.bands)) L = recolour(L, bands); L = over(L, LOOKS[c] ?? lookIn(c)); at = c; }
  if (at !== null && at !== id && THEMES[id]?.bands) L = recolour(L, THEMES[id].bands);
  if (LOOKS[chain[0]] && id !== 'tier2') L = { ...L, own: false, repaint: true }; // the five's shared models take the palette's colours
  return L;
}

// -> the world's look. red, brass, phosphor, flame: what takes the place of the models' own (null: kept); light: what a flame, an
// ember, a spark and a screen throw; paint: the carpet, its trim, the channels' two inks
export function lookOf(theme = T, drawn = false) { // drawn: for the 3D Anime view
  const chain = chainOf(theme.id), L = chain.length ? written(theme.id) : LOOKS.tier2, first = drawn && (chain.at(-1) ?? 'tier2') === 'tier2' ? DRAWN_DAY : {}, px = theme.px, sky = { night: { ...SKY.night, ...L.night }, day: { ...SKY.day, ...first, ...L.day } }, own = L.own ?? !L.repaint;
  const base = { sky, plate: L.plate ?? 0, stone: linear(L.stone ?? '#ffffff'), glass: L.glass ?? [1, 1, 1], models: L.models ?? [], rust: L.rust ?? 1, flame: L.flame ? linear(L.flame) : [0, 0, 0], brazier: L.brazier ? parseInt(L.brazier.slice(1), 16) : 0, hall: over(HALL, L.hall), lights: L.lights ?? {}, shoulder: L.shoulder ?? {}, beam: L.beam ?? [1.1, 0.9, 0.62] };
  if (theme.id === 'tier2' || !theme.ink) return { ...base, own: true, red: [0, 0, 0], brass: [0, 0, 0], phos: [0, 0, 0], light: { ...WARM, green: [0.16, 1, 0.38], flow: [0.16, 1, 0.38] }, paint: { carpet: '#6d120d', deep: '#4a0b09', wash: 'rgba(58,12,10,.5)', trim: '#b98a3a', trim2: '#8a6326', mark: MARK, room: ROOM, flow: [40, 150, 78], core: [130, 255, 170] } };
  const said = Object.fromEntries(Object.entries(L.light ?? {}).map(([k, h]) => [k, norm(linear(h))])), flow = said.flow ?? norm(linear(inkOf(theme.ink.coolant, px.c))), phos = said.green ?? norm(linear(px.c)).map((x, i) => (x + flow[i]) / 2), hot = flow.map(x => Math.round(255 * Math.sqrt(x)));
  return {
    ...base, own, red: linear(px.R), brass: linear(px.g), phos,
    light: { ...(L.flame ? cold(L.flame) : WARM), ...said, green: phos, flow, ...(L.brazier && { brazier: cold(L.brazier).fire, spark: cold(L.brazier).spark }) },
    paint: { carpet: L.carpet?.[0] ?? px.r, deep: L.carpet?.[1] ?? px.d, wash: L.wash ?? 'rgba(30,14,8,.5)', mark: L.mark ?? MARK, room: L.room ?? ROOM, trim: px.g, trim2: px.G, flow: hot.map(x => Math.round(x * 0.9)), core: hot.map(x => Math.round(89 + x * 0.65)) },
  };
}
