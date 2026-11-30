// Writes the Antigravity scribe's mark (ui/agy.js, spec 2026-11-30-antigravity-parity-design D2/D8) into the scribe
// sheets:   node tools/agy_art.mjs
// - the 'glyph agy' frame, a Gemini twin-star in its own slots (u arms, + core: agy.js MARK_INK), into the base
//   ui/art/scribe sheet only: one mark for every world and both views (sprites.js SCRIBE.marks);
// - its places, the anchors 'glyph <face>' (art px, the mark's top-left), into the base sheets and every world sheet
//   that draws its own scribe: from behind (up / N: the seated scribe) and from the front (down / S). Each was chosen
//   where the mark lies on the robe (r R d) of every walk frame of every rank and every gesture of that sheet; the mark
//   is clipped to the robe (sprites.js marked), so an arm or the sash in front of it hides that part, never the reverse.
// Reruns give the same sheets: it ends with rank_art.mjs scribe, which lays the sheet out as the art gate expects.
// tools/map_to_art.mjs drops the frame (it repacks the plain frames): rerun this after it. rank_art.mjs and
// gesture_art.mjs keep it.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { writeSheet, artDir } from './sheet_writer.mjs';
import { loadSheet } from '../ui/art.js';

const GLYPH = [
  '.u.....',
  'u+u.u..',
  '.u..+..',
  '..u+++u',
  '....+..',
  '....u..',
];
const PLACES = {
  scribe: { 'glyph up': [6, 8], 'glyph down': [25, 6] },
  scribe39: { 'glyph N': [5, 12], 'glyph S': [21, 10] },
  'cyber/scribe': { 'glyph up': [7, 7], 'glyph down': [18, 19] },
  'cyber/scribe39': { 'glyph N': [7, 7], 'glyph S': [15, 19] },
  'darwin/scribe': { 'glyph up': [8, 7], 'glyph down': [19, 19] },
  'darwin/scribe39': { 'glyph N': [8, 8], 'glyph S': [17, 2] },
  'orbital/scribe': { 'glyph up': [17, 17], 'glyph down': [13, 20] },
  'orbital/scribe39': { 'glyph N': [18, 17], 'glyph S': [16, 24] },
  'tower/scribe': { 'glyph up': [15, 20], 'glyph down': [13, 6] },
  'tower/scribe39': { 'glyph N': [16, 20], 'glyph S': [13, 6] },
  // Vault 111: its back's one robe patch carries the 111 (drawn in the rank marker t), so no mark from behind there
  'vault/scribe': { 'glyph down': [17, 17] },
  'vault/scribe39': { 'glyph S': [16, 17] },
};

for (const [family, places] of Object.entries(PLACES)) {
  const file = path.join(artDir, `${family}.json`), json = JSON.parse(fs.readFileSync(file, 'utf8'));
  // the places as listed here: an old one this list no longer has is dropped
  const anchors = { ...Object.fromEntries(Object.entries(json.meta.anchors).filter(([k]) => !k.startsWith('glyph '))), ...places };
  if (family === 'scribe') { // the frame: a new row under the sheet's own, the rest as it was
    const { frames } = await loadSheet('scribe'), names = Object.keys(json.frames).filter(n => n !== 'glyph agy');
    const rows = [...Object.values(Object.groupBy(names, n => json.frames[n].frame.y)), ['glyph agy']];
    writeSheet(family, { ...frames, 'glyph agy': GLYPH }, rows, { app: json.meta.app, anchors, tiles: json.meta.tiles });
  } else { // only the anchors: the image stays byte for byte
    json.meta.anchors = anchors;
    fs.writeFileSync(file, JSON.stringify(json, null, 2) + '\n');
  }
  console.log(`ui/art/${family}: ${Object.keys(places).join(', ')}${family === 'scribe' ? ', glyph agy' : ''}`);
}
// the scribe sheet in its generator's layout (the art gate reruns rank_art.mjs, which repacks it and keeps the mark)
execFileSync(process.execPath, [fileURLToPath(new URL('./rank_art.mjs', import.meta.url)), 'scribe'], { stdio: 'inherit' });
