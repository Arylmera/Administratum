// The Antigravity scribe's look (spec 2026-11-30-antigravity-parity-design, D2/D8): the Claude scribe of the world,
// its robe recoloured and a Gemini twin-star laid on its back and chest (sprites.js marked, the 'glyph agy' frame).
// Derived, never redrawn per world: every world, a theme pack's too, gets it from its own robe colours.

// The robe slots (key.gpl r R d) and the rank markers that wear the robe's colour unless the rank gilds them (t T z j:
// theme.js). The department sash (y) is never touched: it still names the project.
const ROBE = ['r', 'R', 'd'];
// The mark's own slots (u its arms, + its core), which no scribe body, arm or scroll draws (agy.test.mjs), coloured the
// same in every world: pale on a dark robe, deep blue on a light one (the high ranks' ivory turned).
export const MARK_INK = { u: '#9cc0ff', '+': '#ffffff' };
const MARK_INK_DARK = { u: '#2456b8', '+': '#0e2a66' };
// Gemini's hues, in order of preference: the first at least HUE_GAP° from the world's own robe is the agy robe's.
const HUES = [217, 275, 330, 190], HUE_GAP = 60;
// A robe greyer than this has no hue to avoid; the agy robe is at least this saturated, and no slot darker than LIGHT.
const GREY = 0.15, SAT = 0.55, LIGHT = 0.22;

const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const rgb2hex = c => `#${c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
export function hsl(hex) {
  const [r, g, b] = hex2rgb(hex), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function fromHsl([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return rgb2hex([r + m, g + m, b + m]);
}
const gap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

// The agy hue for a robe colour: the first Gemini hue far enough from it (a grey robe: the first).
export function hueFor(robe) {
  const [h, s] = hsl(robe);
  return s < GREY ? HUES[0] : HUES.find(c => gap(c, h) >= HUE_GAP) ?? (h + 180) % 360;
}

// The agy palette over a scribe's: `robe` its palette (theme px with the rank's robe laid over; at least r R d), the
// result the slots to lay over it. Each robe slot keeps its lightness (one shift up for the whole rank when its body is
// lightness mapped into [LIGHT, 1] the same way for every slot and rank, so a near-black robe shows its colour and the
// shading and the ranks' order hold), takes the agy hue and at least SAT saturation; a rank marker the robe's colour
// follows it, a gilded one stays.
export function agyRobe(robe) {
  const hue = hueFor(robe.r), out = {};
  const turn = c => { const [, s, l] = hsl(c); return fromHsl([hue, Math.max(s, SAT), LIGHT + l * (1 - LIGHT)]); };
  for (const k of ROBE) out[k] = turn(robe[k]);
  Object.assign(out, hsl(out.r)[2] > 0.6 ? MARK_INK_DARK : MARK_INK);
  const robed = k => robe[k] && ROBE.some(o => near(robe[k], robe[o]));
  for (const k of ['t', 'T', 'z']) if (robed(k)) out[k] = turn(robe[k]);
  if (out.z && robe.j) out.j = turn(robe.j); // the cog's hub goes with its cog
  return out;
}
// A rank marker wears the robe's colour when it is that colour or close to one of its slots (a world that recoloured
// its robe but kept the Tier II markers: Contrast); a gilded one (gold on ivory or on an orange robe, a cream rim, a
// neon cog) is far in hue, saturation or lightness and stays.
function near(a, b) {
  if (a.toLowerCase() === b.toLowerCase()) return true;
  const [h1, s1, l1] = hsl(a), [h2, s2, l2] = hsl(b);
  return Math.abs(s1 - s2) < 0.25 && Math.abs(l1 - l2) < 0.2 && (Math.max(s1, s2) < GREY || gap(h1, h2) < 12);
}
