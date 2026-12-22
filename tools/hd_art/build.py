# The HD view's models, built: "blender -b --python tools/hd_art/build.py -- <out> [names...]" writes <out>.bin and <out>.json.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import furniture as F, figures as P, forge as G
MODELS = {  # name: (function, triangles near and far, the voxel piece's box [u0, u1, v0, v1, z0, z1])
    'desk': (F.desk, (8000, 1500), (0, 64, 0, 24, 0, 42)), 'lectern': (lambda: F.desk(True), (7000, 1300), (0, 44, 0, 24, 0, 42)), 'console': (F.console, (3000, 500), (0, 28, 0, 14, 0, 20)), 'roomcog': (F.roomcog, (3500, 600), (0, 32, 0, 10, 0, 24)),
    'SHELF': (F.shelf, (6200, 1300), (0, 64, 0, 10, 0, 42)), 'SHELF_B': (lambda: F.shelf(True), (6200, 1300), (0, 64, 0, 10, 0, 42)), 'PAPER_STACK': (F.paper_stack, (700, 160), (0, 16, 0, 14, 0, 24)), 'SCROLL_PILE': (F.scroll_pile, (2200, 420), (0, 36, 0, 10, 0, 14)),
    'BOOKS': (F.books, (900, 180), (0, 20, 0, 14, 0, 18)), 'LOOSE_A': (F.loose_a, (64, 20), (0, 10, 0, 20, 0, 1)), 'LOOSE_B': (F.loose_b, (64, 20), (0, 8, 0, 25, 0, 1)), 'CRATE': (F.crate, (1800, 350), (0, 28, 0, 24, 0, 24)),
    'CANDLES': (F.candles, (2200, 500), (0, 24, 0, 24, 0, 18)), 'BRAZIER': (F.brazier, (1600, 420), (2, 16, 0, 14, 0, 26)), 'RECAFF': (F.recaff, (2600, 500), (0, 32, 0, 16, 0, 36)), 'BENCH': (F.bench, (300, 100), (0, 92, 0, 9, 0, 9)), 'TABLE': (F.table, (2200, 420), (0, 92, 0, 22, 0, 21)),
    'LORD_DESK': (F.lord_desk, (6200, 1200), (0, 88, 0, 26, 0, 22)), 'SEAL': (F.sealprop, (160, 60), (1, 11, 0, 3, 0, 20)), 'THRONE': (F.throne, (4500, 900), (2, 38, 0, 24, 0, 40)), 'COG_MECH': (F.cog_mech, (2500, 500), (2, 38, 0, 3, 0, 36)),
    'HANGING': (F.hanging, (3000, 500), (0, 26, 0, 9, 1, 100)), 'HANGING_B': (lambda: F.hanging(True), (3000, 500), (0, 26, 0, 9, 1, 100)), 'BANNER': (F.banner, (2200, 400), (0, 24, -2, 5, 0, 30)), 'CENSER': (F.censer, (900, 220), (0, 10, 0, 10, 2, 20)),
    'HONOURS': (F.honours, (1700, 500), (0, 72, 0, 7, 0, 96)), 'WINDOW': (F.window, (2400, 600), None), 'GATE': (F.gate, (5000, 1200), (0, 64, 0, 20, 0, 60)), 'LEAF': (F.leaf, (900, 150), None), 'COGITATOR': (F.cogitator, (16000, 2600), (0, 164, 0, 24, 0, 98)),
    'PILASTER': (F.pilaster, (900, 200), (0, 14, 0, 8, 0, 124)), 'MAILBOX': (F.mailbox, (1700, 450), (0, 20, 0, 19, 0, 32)), 'SHELF_ARCHIVE': (F.archive, (1800, 350), (0, 32, 0, 6, 0, 40)),
    'scribe': (P.scribe, (10000, 1400), None), 'scribe_sit': (P.scribe_sit, (10000, 1400), None), 'adept': (P.adept, (8000, 1000), None), 'watch': (P.watch, (9000, 1300), None), 'MAGOS': (P.magos, (10000, 2200), (-23, 23, -11, 23, 0, 46)),
    # Ordo Machinum's own (ui/hd/look.js models)
    'COGITATOR forge': (G.engine, (5800, 1800), (0, 164, 0, 24, 0, 98)), 'roomcog forge': (G.reels, (1000, 250), (0, 32, 0, 10, 0, 24)), 'RECAFF forge': (G.victualler, (1000, 250), (0, 32, 0, 16, 0, 36)),
    'TOWER_0 forge': (lambda: G.stack(0), (900,), None), 'TOWER_1 forge': (lambda: G.stack(1), (900,), None), 'TOWER_2 forge': (lambda: G.stack(2), (500,), None),
    'TOWER_0': (lambda: F.tower(0), (2600, 700), None), 'TOWER_1': (lambda: F.tower(1), (2600, 700), None), 'TOWER_2': (lambda: F.tower(2), (2600, 700), None),
}
FAR = {'COGITATOR forge': G.engine_far}
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--')+1:]
    bad = []
    for n in a[1:] or MODELS:
        fn, tris, box = MODELS[n]
        try:
            model(n, fn, tris[:1] if n in FAR else tris, box, ao=60 if n.startswith('TOWER') else 9)
            if n in FAR: model(n, FAR[n], tris[1:], box); far = OUT.pop(); OUT[-1][2].extend(far[2])  # its far shape drawn by hand, not thinned
        except AssertionError as e: bad.append(e); print('AssertionError', e, flush=True)
    if bad: sys.stdout.flush(); os._exit(1)  # nothing written: a piece out of its box would stand in its neighbour
    write(a[0])
