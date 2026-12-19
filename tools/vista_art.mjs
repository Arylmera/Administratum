// Writes the vista, the world outside the hall (spec docs/superpowers/specs/2026-12-19-vista-design.md):
// node tools/vista_art.mjs <theme id>. Its layers come from tools/vista_art/<id>.mjs (default export: () => { <layer>:
// rows of layer chars }); tier2's is the base family (ui/art/vista.*), any other world's its own (ui/art/<id>/vista.*,
// whole: no base frame merged in; it always wins over the base's, spec D18). Sizes and the horizon anchors:
// tools/vista_art/kit.mjs. An optional named export `sky` ({ frames: { 'sky <name>': rows }, anchors: { 'sky <name>':
// { x, up, az, el }, stars: { density } } }, docs/theme-packs.md "The sky") adds the world's sky bodies and stars,
// checked by checkVista against the theme's own vista inks before anything is written.
import { writeSheet } from './sheet_writer.mjs';
import { SIZES, NAMES, ANCHORS } from './vista_art/kit.mjs';
import { checkVista } from '../ui/artcheck.js';

const id = process.argv[2] ?? 'tier2';
const mod = await import(`./vista_art/${id}.mjs`), frames = mod.default();
for (const [n, [w, h]] of Object.entries(SIZES)) {
  const f = frames[n];
  if (!f || f.length !== h || f.some(r => r.length !== w)) throw new Error(`${id} ${n}: want ${w}x${h}`);
}
const sky = mod.sky ?? { frames: {}, anchors: {} };
for (const n of Object.keys(sky.frames)) if (!n.startsWith('sky ')) throw new Error(`${id} sky: frame '${n}' must be named 'sky <name>'`);
for (const n of Object.keys(sky.anchors)) if (n !== 'stars' && !(n in sky.frames)) throw new Error(`${id} sky: anchor '${n}' has no frame`);
const all = { ...frames, ...sky.frames }, anchors = { ...ANCHORS, ...sky.anchors };
if (id !== 'tier2') {
  const { readFileSync } = await import('node:fs'), ink = JSON.parse(readFileSync(new URL(`../ui/art/${id}/theme.json`, import.meta.url))).ink ?? {};
  const bad = checkVista({ frames: all, anchors }, { day: ink.vistaDay, night: ink.vistaNight });
  if (bad.length) throw new Error(`${id}:\n  ${bad.join('\n  ')}`);
}
writeSheet(id === 'tier2' ? 'vista' : `${id}/vista`, all, [NAMES, ...(Object.keys(sky.frames).length ? [Object.keys(sky.frames)] : [])], { anchors });
