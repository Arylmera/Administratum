// The header of the Orca plugin's panel (orca-plugin/assets/banner.png): a strip of the Ordo Administratum hall,
// composed from the app's own sprites and palette, so it follows the art. Orca's components panels take no colours
// of their own (docs/superpowers/specs/2026-12-06-orca-panel-design.md, D24, F43): the image carries the theme.
// Run: node tools/orca_banner.mjs [--scale 4] [--out orca-plugin/assets/banner.png]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAllArt } from '../ui/sprites.js';
import { T, setTheme } from '../ui/theme.js';
import '../ui/themes.js';
import { catalog } from '../ui/spritecatalog.js';
import { png, rgba } from './png_write.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const scale = Number(arg('scale', 4)), out = path.resolve(root, arg('out', 'orca-plugin/assets/banner.png'));

await loadAllArt();
setTheme('tier2');
const cells = new Map(catalog().map((e) => [e.id, e.cells]));
const cell = (id, i = 0) => {
  const c = cells.get(id)?.[i];
  if (!c) throw new Error(`no sprite ${id}[${i}]`);
  return c;
};

// The strip, in art pixels: a wall, its base, a row of floor; props stand on the floor line.
const W = 256, H = 64, FLOOR = 58;
const px = new Array(W * H).fill(null);
function put({ rows, over }, x0, y0) {
  const pal = { ...T.px, ...over };
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const X = x0 + x, Y = y0 + y;
      if (row[x] !== '.' && X >= 0 && X < W && Y >= 0 && Y < H) px[Y * W + X] = pal[row[x]];
    }
  });
}
const tile = (c, y0) => { for (let x = 0; x < W; x += c.rows[0].length) put(c, x, y0); };
const stand = (c, x) => put(c, x, FLOOR - c.rows.length);

tile(cell('ROOM.wall'), FLOOR - 60);
tile(cell('ROOM.floor'), FLOOR);
tile(cell('ROOM.wall_base'), FLOOR - 6);
put(cell('WINDOW.night'), 120, 6);
put(cell('BANNER'), 164, 8);
stand(cell('BRAZIER.fire'), 8);
stand(cell('LECTERN'), 66);
stand(cell('SCRIBE.high.right'), 38);
stand(cell('SHELF'), 188);
put(cell('CANDLES.fire'), 210, FLOOR - 42 - 19 + 4);

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, png(W * scale, H * scale, (x, y) => rgba(px[Math.floor(y / scale) * W + Math.floor(x / scale)] ?? T.px.A)));
console.log(`${W}x${H} art px x${scale} -> ${path.relative(root, out)}`);
