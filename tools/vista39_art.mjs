// Writes the vista's landmarks (spec docs/superpowers/specs/2026-12-19-vista-design.md D15, plan
// docs/superpowers/plans/2026-12-19-vista-landmarks.md): node tools/vista39_art.mjs <theme id>. Its frames come from
// tools/vista39_art/<id>.mjs (default export: () => { '<name> <view>': rows of vista slot chars }); tier2's is the base
// family (ui/art/vista39.*), any other world's its own (ui/art/<id>/vista39.*). Each landmark's views (S and E, N, W, T
// optional) are carved in 3D as a visual hull (ui/vox3d.js hull); the sheet is checked (ui/artcheck.js checkVista39)
// before it is written, against no inks (the theme's own are checked by ui/vista39.test.mjs).
import { writeSheet } from './sheet_writer.mjs';
import { checkVista39, VISTA39_VIEWS } from '../ui/artcheck.js';

const id = process.argv[2] ?? 'tier2';
const frames = (await import(`./vista39_art/${id}.mjs`)).default();
const bad = checkVista39({ frames, anchors: {} });
if (bad.length) throw new Error(`${id}: ${bad.join('; ')}`);
// one row a landmark, its views in VISTA39_VIEWS order
const names = [...new Set(Object.keys(frames).map(n => n.split(' ')[0]))];
const rows = names.map(m => VISTA39_VIEWS.map(v => `${m} ${v}`).filter(n => frames[n]));
const out = writeSheet(id === 'tier2' ? 'vista39' : `${id}/vista39`, frames, rows, { anchors: {} });
console.log(`${id}: ${names.length} landmarks, ${out.frames} views, ${out.W}x${out.H}`);
