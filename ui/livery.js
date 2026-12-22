// The liveries: who wears what, by its model. One table for every view: the flat, 39° and 3D views draw a figure in its
// palette (`over`: its rank's colours, theme.js, plus its model's own here); the HD view reads the same palette (inksOf),
// so a colour changed here changes everywhere.
import { T, THEMES } from './theme.js';

const w40k = () => (THEMES[T.id]?.world ?? 'w40k') === 'w40k';
// A model's own colours over its rank's, in the 40k worlds: Fable's mantle is violet where Opus' is crimson (both ivory
// and gold, the high rank); a session whose model is not known yet wears undyed cloth, never another model's.
const OWN = {
  fable: { robe: { x: '#52308f', z: '#e6c26a', t: '#e6c26a' }, adept: { x: '#52308f' } },
  unknown: { robe: { r: '#5b5142', R: '#7a6e5a', d: '#383126', t: '#7a6e5a', T: '#383126', z: '#5b5142', j: '#5b5142' }, adept: { q: '#6e6453', Q: '#453d31', b: '#8a7f6b', x: '#5b5142', J: '#6e6453', I: '#6e6453' } },
};
export const familyOf = model => (!model ? 'unknown' : /fable/i.test(model) ? 'fable' : /gemini/i.test(model) ? 'gemini' : null);
// The storm in the glass a figure has for a face (the HD view): its model at a glance, from the front
const STORM = { fable: '#a45cff', gemini: '#35dcae', high: '#ffa630', standard: '#ff4430', novice: '#4aa8ff', unknown: '#8c97a0', watch: '#ffb35a' };
const NONE = {};
export const ownOf = (model, part) => (w40k() && OWN[familyOf(model)]?.[part]) || NONE;

// What the HD view dyes: the cloth, the cowl, the borders, the stole, the storm in the glass; and how much a figure's rank adds to its dress
// (tools/hd_art/figures.py ext rank). f: a figure of stage3d.js.
export function inksOf(f, sash) {
  const p = { ...T.px, ...f.over }, high = f.rank === 'high', novice = f.rank === 'novice', family = f.kind === 'watch' ? 'watch' : familyOf(f.a?.h ? f.a.h.model ?? f.a.h.context?.model : f.a?.s?.context?.model), known = family !== 'unknown';
  const [cowl, cloth] = f.kind === 'adept' ? [p.q, high ? p.x : p.Q] : [p.R, high ? p.x : p.r];
  return { cloth, cowl, border: !known ? p.b : high ? (f.kind === 'adept' ? p.J : p.t) : novice ? '#8f9aa8' : p.g, stole: sash ?? p.y, storm: STORM[family] ?? STORM[f.rank] ?? STORM.standard, level: !known ? 0 : high ? 3 : novice ? 1 : 2 };
}
