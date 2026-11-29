// Ordo Administratum and every world that does not redraw it: an iron pillar post box with a brass cap and a brass
// cog boss, and a wooden pigeonhole shelf of sealed scrolls, fuller by the archive's count (0, 1-4, 5-14, 15 and more
// files: ui/mailbox.js shelfFrame), full with a sealed scroll laid on top.
import { mailbox, shelf } from './kit.mjs';

export default () => ({
  MAILBOX: mailbox(),
  'SHELF_ARCHIVE.0': shelf(0),
  'SHELF_ARCHIVE.1': shelf(2),
  'SHELF_ARCHIVE.2': shelf(7),
  'SHELF_ARCHIVE.3': shelf(15, true),
});
