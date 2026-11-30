# Mailbox: behind the Magos, drawn for the 39° view

Follows `2026-11-29-mailbox-design.md` ("In the hall"). Short design (a small change).

## Intent

The mailbox is for the Magos (Guillaume): it moves from the gate into his sanctum. In the 2.5D (39°) view it gets
its own drawn art, not the flat frames stood upright.

## Decided

- **Place.** While the hall keeps the mailbox's corner (`hall.mailbox`: the feature on with a repo; the background is
  cached by that key, so not by the snapshot), the two sanctum `PAPER_STACK`s beside the throne (`scene.js PROPS.s`,
  at 246,140 and 300,142) are left out. The rooms plan has no stacks there and keeps its sanctum as it is. The mailbox
  stands on the left stack's spot. The shelf stands against the sanctum's back wall,
  behind and to the right of the throne: in the open hall and the wing under the right banner (`BANNER` 306,112), its
  bottom centre at x 312 + ox, y `split + 33` in the flat view (3 deep, in front of the wall face that ends at
  `split + 30`) and `y39` = `split + 3` in the 39° view (there the sanctum's wall is the low slab ending at `split`);
  in the rooms plan just east of the right hanging, `magos.x + 42`, y `WALL + 3` in both views. The mailbox's foot is
  at x 244 + ox (just west of the candles), y 152 + sd. This holds in the flat view and
  in the 39° view, in every hall that keeps the corner today (open hall, west wing, rooms plan). The strip and the
  column still draw neither.
- **A bigger mailbox.** The pillar box grows from 8×14 to 10×16 logical (art 16×28 to 20×32), in both views: the flat
  frame is redrawn at that size, its `foot` and `seal` anchors moved with it.
- **The archive, a tall bookcase.** The shelf grows from 12×12 to 16×32 logical (art 32×64): four tiers of three
  pigeonholes, four scrolls a hole (48 at full), over a drawer, the sealed scroll on top when full. In the flat open hall
  and wing its top reaches the top of the sanctum's wall face, and the right `BANNER` (306,112) makes way for it while
  the corner is kept; in the 39° view it rises above the low wall. In the rooms plan it stands just east of the right
  hanging, `magos.x + 42`.
- **The gate goes back.** The aisle queue no longer leaves the gate's west side (`layout.js`): the slots are as they
  were before the mailbox. `hallMailbox` stays in the hall's cache key, because the background (the two stacks)
  changes with it.
- **The 39° art (approach O4).** A new optional 39° family `mailbox39` (`ui/art/mailbox39.png|json`, in `FAMILIES39`),
  with the frames `MAILBOX` and `SHELF_ARCHIVE.0` … `.3` and the anchors `mailbox`, `shelf` (each one's foot, the front's
  bottom centre) and `seal` (the red seal's top-left on the pillar box's face). Each
  frame is drawn in the 39° view's perspective, as `magos39` is: the front, the right side and the top in sight, in
  the key palette, so every world recolours it. The base art only: a world may draw its own later (theme `art`).
  A world without its own sheet, or with an incomplete one, uses the base sheet; only with no complete sheet at all do
  the flat frames stand upright (`resolve39`). The tests reject an incomplete committed file (`REQ39`,
  `checkComplete39`).
- **Unchanged.** The flat art, the seal's meaning (yours > 0), the shelf's count bands, and the click: the mailbox opens
  the board, the shelf the archive.

## Approaches

- **O3, a volume from face sheets** (the desks' way): free outline and shading, a derived fallback per world.
  Not chosen.
- **O4, a hand-drawn 39° picture** (the `magos39` way): any shape, drawn in perspective. **Chosen.**

## The builder's calls

- The generator: `tools/mailbox_art` gets the 39° frames in code (`tools/render39.mjs` projects solids as P39 does, their
  colours from the flat frames), written by `sheet_writer.mjs` like the flat ones (`node tools/mailbox_art.mjs tier2_39`).
- The 39° frames' size: as the solids need (the pillar box 38×44, the bookcase 40×78), like `magos39`'s 48×48; the flat
  frames keep the 32×32 limit. The depth-sort footprint is the base solids' (`scene39.js` `FOOT39`: the plinth 19×19,
  the bookcase 32×6), fixed; a 39° click hits the drawn frame's pixels.
- The mailbox's seal: `COMMIT_SEAL` at the `seal` anchor, on the drawn front face.
- The tests: `mailbox.test.mjs` checks the new spots against the layout's own rects (clear of the desk, the throne,
  the candles' feet, the queue and every walk), `layout.test.mjs` the gate's queue as before the mailbox, `art.test` and
  `sprites.test` the new family; the galleries in `docs/sprites/` are regenerated.
