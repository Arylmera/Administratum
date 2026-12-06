// The banners of the Orca plugin's panel (orca-plugin/assets/banners/<theme>.png): a strip of the hall, one per
// built-in theme, composed from that theme's own sprites and palette, so it follows the art. Orca's components panels
// take no colours of their own (docs/superpowers/specs/2026-12-06-orca-panel-design.md, F43): the image carries
// the theme, and the panel shows the one of the theme chosen in Administratum (O11). A theme pack gets the default
// banner: Orca only shows images shipped in the plugin (R18).
// Run: node tools/orca_banner.mjs [--scale 4] [--out orca-plugin/assets/banners]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAllArt } from '../ui/sprites.js';
import { THEMES, T, setTheme } from '../ui/theme.js';
import '../ui/themes.js';
import { catalog } from '../ui/spritecatalog.js';
import { png, rgba } from './png_write.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const scale = Number(arg('scale', 4)), outDir = path.resolve(root, arg('out', 'orca-plugin/assets/banners'));

// The strip, in art pixels: a wall, its base, a band of floor. The scribe at its lectern is the focal point, a
// brazier and a banner balance it; the rest is empty wall (F46).
const W = 256, H = 48, FLOOR = 42;

function draw(cells) {
  // The first id the theme draws: a world without lit fire uses its unlit prop.
  const cell = (...ids) => {
    for (const id of ids) if (cells.has(id)) return cells.get(id)[0];
    throw new Error(`${T.id}: none of ${ids.join(', ')}`);
  };
  const px = new Array(W * H).fill(null);
  const put = ({ rows, over }, x0, y0) => {
    const pal = { ...T.px, ...over };
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const X = x0 + x, Y = y0 + y;
        if (row[x] !== '.' && X >= 0 && X < W && Y >= 0 && Y < H) px[Y * W + X] = pal[row[x]];
      }
    });
  };
  const tile = (c, y0) => { for (let x = 0; x < W; x += c.rows[0].length) put(c, x, y0); };
  const stand = (c, x) => put(c, x, FLOOR - c.rows.length);

  tile(cell('ROOM.wall'), FLOOR - 60);
  tile(cell('ROOM.floor'), FLOOR);
  tile(cell('ROOM.wall_base'), FLOOR - 6);
  put(cell('BANNER'), 196, 4);
  stand(cell('BRAZIER.fire', 'BRAZIER'), 34);
  stand(cell('SCRIBE.high.right'), 96);
  stand(cell('LECTERN'), 124);
  return png(W * scale, H * scale, (x, y) => rgba(px[Math.floor(y / scale) * W + Math.floor(x / scale)] ?? T.px.A));
}

await loadAllArt();
fs.mkdirSync(outDir, { recursive: true });
for (const id of Object.keys(THEMES)) {
  setTheme(id);
  fs.writeFileSync(path.join(outDir, `${id}.png`), draw(new Map(catalog().map((e) => [e.id, e.cells]))));
}
console.log(`${Object.keys(THEMES).length} banners, ${W}x${H} art px x${scale} -> ${path.relative(root, outDir)}`);
