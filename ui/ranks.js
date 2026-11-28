// Ranks: who a session's scribe (or a subagent's adept) is, by its model. Pure, no imports (artcheck.js reads it).
// Rank by model: opus/fable high, haiku novice, anything else (sonnet, unknown) standard. Antigravity's Gemini 4
// families follow Google's order: carbon high (and an orchestrator, whose planner is carbon unless its name says
// neon), neon standard, hydrogen novice. Edit here.
// Its colours (robe, adept) are the theme's T.rank[rank], its name the theme's wording t(`rank.${rank}`).
const HIGH = /opus|fable|carbon/i, NOVICE = /haiku|hydrogen/i;
export const rankOf = (model = '') => (HIGH.test(model) || (/orchestrator/i.test(model) && !/neon/i.test(model)) ? 'high' : NOVICE.test(model) ? 'novice' : 'standard');
export const RANKS = ['high', 'standard', 'novice'];
// The character families that may draw a rank its own body: frames '<rank> <frame>' (spec 2026-11-21-rank-art), each
// at the size of its plain frame, used only from the plain frame's own source (sprites.js rankLayer). Never ranked:
// the arms, the scroll and the kind glyphs, laid over any body.
export const RANK_FAMILIES = ['scribe', 'adept', 'scribe39', 'adept39'];
export const ranked = n => !['arm', 'armL', 'scroll'].includes(n) && !n.startsWith('glyph ');
// The rank and the plain frame of a rank frame's name ('high up 0' -> ['high', 'up 0']), or null.
export const rankPart = n => { const i = n.indexOf(' '), r = n.slice(0, i); return i > 0 && RANKS.includes(r) ? [r, n.slice(i + 1)] : null; };
