// What a world changes in the HD hall: its matter and its light, over the same models. The colours a theme already names
// (its palette, theme.js px) are read from it; only what a palette cannot say is set here: the walls' matter, the sky,
// the hour's light. Ordo Administratum is the models' own colours: `own`, nothing repainted.
import { T } from '../theme.js';
import { linear } from './boxes.js';

const SKY = {
  night: { top: '#0b1020', low: '#4a3a3e', fog: '#2c2529', sun: [0.55, 0.68, 1], power: 1.5, dir: [-0.42, 0.8, 0.44], sky: '#4a5a86', ground: '#2a1c12', amb: 0.95, env: 0.6, expo: 1.35 },
  day: { top: '#5c6a7c', low: '#c0a988', fog: '#a4957f', sun: [1, 0.86, 0.66], power: 3.0, dir: [0.45, 0.8, 0.35], sky: '#c5cede', ground: '#6d5a44', amb: 1.15, env: 0.75, expo: 0.82 },
};
export const LOOKS = {
  tier2: { own: true, plate: 0, stone: '#ffffff', night: {}, day: {} },
  // the forge-archive: riveted plate for stone, molten orange in the floor, amber screens, a sky of smoke and furnaces
  forge: {
    plate: 1, stone: '#d8b8a0',
    night: { top: '#0d0706', low: '#7a3a18', fog: '#3a1d10', sun: [1, 0.62, 0.36], power: 1.1, sky: '#6a4a3a', ground: '#4a2410', amb: 1.0 },
    day: { top: '#6a5a4c', low: '#c88a50', fog: '#a87a50', sun: [1, 0.8, 0.55], power: 2.8, sky: '#d8c0a4', ground: '#7a5030' },
  },
};
const norm = c => { const m = Math.max(...c, 1e-4); return c.map(x => x / m); };

// -> the world's look. red, brass, phosphor: what takes the place of the models' own (null: kept); light: what a flame, an
// ember and a screen throw; paint: the carpet, its trim, the channels' two inks
export function lookOf(theme = T) {
  const L = LOOKS[theme.id] ?? LOOKS.tier2, px = theme.px, sky = { night: { ...SKY.night, ...L.night }, day: { ...SKY.day, ...L.day } };
  const base = { sky, plate: L.plate, stone: linear(L.stone) };
  if (L.own) return { ...base, own: true, red: [0, 0, 0], brass: [0, 0, 0], phos: [0, 0, 0], light: { fire: [1, 0.5, 0.17], ember: [1, 0.33, 0.08], green: [0.16, 1, 0.38] }, paint: { carpet: '#6d120d', deep: '#4a0b09', wash: 'rgba(58,12,10,.5)', trim: '#b98a3a', trim2: '#8a6326', flow: [40, 150, 78], core: [130, 255, 170] } };
  const phos = norm(linear(px.c)), hot = phos.map(x => Math.round(255 * Math.sqrt(x)));
  return {
    ...base, own: false, red: linear(px.R), brass: linear(px.X ?? px.g), phos,
    light: { fire: [1, 0.5, 0.17], ember: [1, 0.33, 0.08], green: phos },
    paint: { carpet: px.r, deep: px.d, wash: 'rgba(30,14,8,.5)', trim: px.g, trim2: px.G, flow: hot.map(x => Math.round(x * 0.6)), core: hot.map(x => Math.round(155 + x * 0.39)) },
  };
}
