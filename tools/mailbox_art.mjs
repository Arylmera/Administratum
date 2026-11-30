// Writes a world's mailbox and archive shelf (Settings > Mailbox: beside the gate, spec 2026-11-29-mailbox-design.md):
// node tools/mailbox_art.mjs <theme id>. Its frames come from tools/mailbox_art/<id>.mjs (default export: () => { <frame
// name>: rows of key.gpl chars }); tier2's is the base family (ui/art/mailbox.*), every other world's would be
// ui/art/<id>/mailbox.* (none is drawn yet: every world uses the base art, recoloured by its palette). Sizes and
// anchors: tools/mailbox_art/kit.mjs. With tier2_39: the 2.5D family mailbox39 (tier2_39.mjs, drawn by tools/render39.mjs).
import { writeSheet } from './sheet_writer.mjs';
import { SIZES, NAMES, ANCHORS } from './mailbox_art/kit.mjs';

// <world>_39: the 2.5D family instead (mailbox39: tools/mailbox_art/<world>_39.mjs, default export: () => ({ frames,
// anchors })), so the art gate's one run per module regenerates both sheets.
const arg = process.argv[2] ?? 'tier2';
if (arg.endsWith('_39')) {
  const world = arg.slice(0, -3), { frames, anchors } = (await import(`./mailbox_art/${arg}.mjs`)).default();
  writeSheet(world === 'tier2' ? 'mailbox39' : `${world}/mailbox39`, frames, [NAMES], { anchors });
  process.exit(0);
}
const id = arg;
const frames = (await import(`./mailbox_art/${id}.mjs`)).default();
for (const [n, [w, h]] of Object.entries(SIZES)) {
  const f = frames[n];
  if (!f || f.length !== h || f.some(r => r.length !== w)) throw new Error(`${id} ${n}: want ${w}x${h}`);
}
// the base sheet carries the anchors; a world's sheet lays its frames over them (sprites.js sheetOf)
writeSheet(id === 'tier2' ? 'mailbox' : `${id}/mailbox`, frames, [NAMES], id === 'tier2' ? { anchors: ANCHORS } : {});
