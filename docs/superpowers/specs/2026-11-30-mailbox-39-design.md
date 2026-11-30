# Mailbox: behind the Magos, drawn for the 39° view

Follows `2026-11-29-mailbox-design.md` ("In the hall"). Short design (a small change).

## Intent

The mailbox is for the Magos (Guillaume): it moves from the gate into his sanctum. In the 2.5D (39°) view it gets
its own drawn art, not the flat frames stood upright.

## Decided

- **Place.** While the hall keeps the mailbox's corner (`hall.mailbox`: the feature on with a repo; the background is
  cached by that key, so not by the snapshot), the two sanctum `PAPER_STACK`s beside the throne (`scene.js PROPS.s`,
  at 246,140 and 300,142) are left out. The rooms plan has no stacks there and keeps its sanctum as it is. The mailbox
  stands on the left stack's foot (its bottom centre: 250,152). The shelf stands against the sanctum's back wall,
  behind and to the right of the throne, under the right banner (`BANNER` 306,112): its bottom centre about 312,146,
  its back on the wall's foot (`split + 30`). Both `+ ox, + sd` like every sanctum prop. This holds in the flat view and
  in the 39° view, in every hall that keeps the corner today (open hall, west wing, rooms plan). The strip and the
  column still draw neither.
- **A bigger mailbox.** The pillar box grows from 8×14 to 10×16 logical (art 16×28 to 20×32), in both views: the flat
  frame is redrawn at that size, its `foot` and `seal` anchors moved with it. The shelf keeps its size (12×12).
- **The gate goes back.** The aisle queue no longer leaves the gate's west side (`layout.js`): the slots are as they
  were before the mailbox. `hallMailbox` stays in the hall's cache key, because the background (the two stacks)
  changes with it.
- **The 39° art (approach O4).** A new optional 39° family `mailbox39` (`ui/art/mailbox39.png|json`, in `FAMILIES39`),
  with the frames `MAILBOX` and `SHELF_ARCHIVE.0` … `.3` and the anchors `foot` (both) and `seal` (mailbox). Each
  frame is drawn in the 39° view's perspective, as `magos39` is: the front, the right side and the top in sight, in
  the key palette, so every world recolours it. The base art only: a world may draw its own later (theme `art`).
  A missing or incomplete sheet falls back to today's flat frames upright (`resolve39`), and the tests reject an
  incomplete committed file (`REQ39`, `checkComplete39`).
- **Unchanged.** The flat art, the seal's meaning (yours > 0), the shelf's count bands, and the click: the mailbox opens
  the board, the shelf the archive.

## Approaches

- **O3, a volume from face sheets** (the desks' way): free outline and shading, a derived fallback per world.
  Not chosen.
- **O4, a hand-drawn 39° picture** (the `magos39` way): any shape, drawn in perspective. **Chosen.**

## The builder's calls

- The generator: `tools/mailbox_art` gets the 39° frames in code, written by `sheet_writer.mjs` like the flat ones.
- The 39° frames' size: at most 32×32 art px, like the flat family. The depth-sort footprint and the click rect come
  from the drawn frame's width and the `foot` anchor.
- The mailbox's seal: `COMMIT_SEAL` at the `seal` anchor, on the drawn front face.
- The tests: `mailbox.test.mjs` checks the new spots against the layout's own rects (clear of the desk, the throne,
  the candles' feet, the queue and every walk), `layout.test.mjs` the gate's queue as before the mailbox, `art.test` and
  `sprites.test` the new family; the galleries in `docs/sprites/` are regenerated.
