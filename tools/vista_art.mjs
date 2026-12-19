// Writes the vista, the world outside the hall (spec docs/superpowers/specs/2026-12-19-vista-design.md):
// node tools/vista_art.mjs <theme id>. Its layers come from tools/vista_art/<id>.mjs (default export: () => { <layer>:
// rows of layer chars }); tier2's is the base family (ui/art/vista.*). Only tier2 exists: a theme with its own window
// art gets its own vista later (ui/art/<id>/vista.*, whole: no base frame merged in, sprites.js useArt). Sizes and the
// horizon anchors: tools/vista_art/kit.mjs.
import { writeSheet } from './sheet_writer.mjs';
import { SIZES, NAMES, ANCHORS } from './vista_art/kit.mjs';

const id = process.argv[2] ?? 'tier2';
if (id !== 'tier2') throw new Error(`vista_art: no world '${id}' (only tier2)`);
const frames = (await import(`./vista_art/${id}.mjs`)).default();
for (const [n, [w, h]] of Object.entries(SIZES)) {
  const f = frames[n];
  if (!f || f.length !== h || f.some(r => r.length !== w)) throw new Error(`${id} ${n}: want ${w}x${h}`);
}
writeSheet('vista', frames, [NAMES], { anchors: ANCHORS });
