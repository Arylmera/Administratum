# The shelves (jars, books, boxes, rolled charts), the tied manuscripts and the other clutter.
import numpy as np
from darwin_kit import *

def case(w, d, h, rows):  # an open walnut case: sides, back, shelves, a moulded head
    for a in (0, w-1.8): box('wood', a, a+1.8, 0, d-.6, 0, h-2, WAL, .3)
    box('wood', 1.8, w-1.8, 0, 1, 1, h-2, WALD, 0)
    box('wood', 0, w, 0, d-.2, 0, 2.2, WALD, .35)
    for z in rows[1:]: box('wood', 1.8, w-1.8, .8, d-.7, z-1.1, z, OAK, .2)
    box('wood', 0, w, 0, d-.3, h-2.6, h-1.2, WAL, .3); box('wood', 0, w, 0, d, h-1.2, h, WALL, .4)

def rod(mat, c, r, l, col, ax='v', seg=5):  # a bare cylinder: a shelf holds dozens
    lathe(mat, [(r, -l/2), (r, l/2)], seg, c, col, ax, .08)

def stock(u0, u1, z, hmax, d, what, seed):
    R = random.Random(seed); u = u0+.3
    while u < u1-2:
        k = what[R.randrange(len(what))]
        if k == 'b':
            for j in range(R.randrange(3, 6)):
                t = 1.4+R.random()*1.1
                if u+t > u1: break
                h = hmax*(.68+R.random()*.3); box('leather', u+.06, u+t-.06, d*.14, d*.76, z, z+h, R.choice(HIDES), 0)
                box('metal', u+.12, u+t-.12, d*.74, d*.79, z+h*.74, z+h*.8, BRASS, 0); u += t
            u += .5
        elif k == 'j':
            r = 1.5+R.random()*.9
            if u+2*r > u1: break
            h = hmax*(.6+R.random()*.36); c = R.choice(['#8aa070', '#b08a5a', '#9a9a60', '#7a9a90', '#9a6a8a', '#c8a050'])
            lathe('smooth', [(r*.9, 0), (r, h*.66), (r*.55, h*.82)], 6, (u+r, d*.58, z), c); rod('metal', (u+r, d*.58, z+h*.89), r*.62, h*.16, BRASSD, None, 6)
            box('parch', u+r*.5, u+r*1.5, d*.58+r*.9, d*.58+r*1.04, z+h*.2, z+h*.46, IVORY, 0); u += 2*r+.5
        elif k == 'x':
            w = 6+R.random()*3
            if u+w > u1: break
            h = hmax*.34
            for j in range(2):
                a = u+j*.5; box('wood', a, a+w-j*1.4, 1.4, d*.82, z+j*(h+.05), z+j*(h+.05)+h, R.choice([OAK, WALL, '#8a6a3a']), .3)
                box('parch', a+w*.3, a+w*.6, d*.8, d*.86, z+j*(h+.05)+h*.3, z+j*(h+.05)+h*.7, IVORY, 0)
            u += w+.6
        else:  # rolled charts, ends out
            if u+6 > u1: break
            for x, zz in ((1.4, 1.3), (4.2, 1.3), (2.8, 3.7)):
                rod('parch', (u+x, d*.45, z+zz), 1.3, d*.72, IVORY); rod('smooth', (u+x, d*.82, z+zz), .55, .2, '#8a7a5a')
            u += 6.4

def shelf(b=False):  # 64 x 10 x 42
    case(64, 10, 42, (2.2, 15.2, 28.2))
    box('wood', 31, 33, .8, 9.2, 2.2, 39.4, WAL, .3)
    for k, z in enumerate((2.2, 15.2, 28.2)):
        hmax = 11.6 if z < 28 else 10.8
        for i, (u0, u1) in enumerate(((1.8, 31), (33, 62.2))):
            what = (('x', 'b'), ('j', 'b', 'j'), ('b', 'r', 'j'))[k] if not b else (('r', 'x', 'b'), ('b', 'b', 'j'), ('j', 'x', 'b'))[k]
            stock(u0, u1, z, hmax, 9.6, what, 11+k*7+i*3+(50 if b else 0))

def shelf_far(b=False):
    case(64, 10, 42, (2.2, 15.2, 28.2))
    for k, z in enumerate((2.2, 15.2, 28.2)):
        for i, c in enumerate((RED, '#8aa070', BLUE, '#b08a5a', GREEN, IVORYD)):
            u = 2.4+i*10+(4 if b else 0)*(i < 5); box('smooth', u, u+7+(i+k) % 3, 1.5, 7.5, z, z+7+((i*3+k) % 4), c, 0)

def archive():  # the petitions' shelf: rolled queries in their pigeonholes, 32 x 6 x 40
    case(32, 6, 40, (2.2, 11.6, 21, 30.4))
    for u in (11, 21): box('wood', u-.5, u+.5, .8, 5.3, 2.2, 37.4, OAK, .15)
    R = random.Random(5)
    for z in (2.2, 11.6, 21, 30.4):
        for u0 in (2, 11.6, 21.6):
            for x, zz in ((1.6, 1.35), (4.4, 1.35), (7, 1.35), (3, 3.7), (5.8, 3.7)):
                if R.random() < .25 and zz > 2: continue
                v = 4.4+R.random()*1
                rod('parch', (u0+x, v/2+.4, z+zz), 1.25, v-.8, IVORY if R.random() < .7 else IVORYD)
                if R.random() < .45: rod('cloth', (u0+x, v-.6, z+zz), 1.34, .6, RED if R.random() < .6 else GREEN)

def archive_far():
    case(32, 6, 40, (2.2, 11.6, 21, 30.4))
    for z in (2.2, 11.6, 21, 30.4):
        for a in (2.4, 12, 22): box('parch', a, a+8, 1, 4.8, z, z+4.6, IVORYD, 0)

def bundle(u, v, z, w, l, h, rz=0, tie=RED):  # a manuscript: its leaves, a board, tied crosswise with tape
    with at(tr(u, v, z), rot('z', rz)):
        box('parch', -w/2, w/2, -l/2, l/2, 0, h*.5, IVORYD, .2); box('parch', -w/2+.2, w/2-.1, -l/2+.15, l/2-.2, h*.5, h, IVORY, .2)
        box('cloth', -.45, .45, -l/2-.1, l/2+.1, -.0, h+.15, tie, 0); box('cloth', -w/2-.1, w/2+.1, -.45, .45, .02, h+.18, tie, 0)
        for s in (-1, 1): tube('cloth', [(0, 0, h+.2), (s*1.3, .7, h+.9), (s*.7, 1.5, h+.25)], .2, 3, tie, n=3)

def paper_stack():  # tied manuscripts, 16 x 14 x 24
    z = 0
    for k in range(6):
        h = 2.6+(k*7) % 3*.6; bundle(8+((k*5) % 3-1)*.6, 7+((k*3) % 3-1)*.5, z, 11.6-k*.35, 9.6-k*.2, h, ((k*7) % 5-2)*.07, RED if k % 3 else GREEN); z += h+.2
    jar(7.4, 6.6, z, 5.4, 1.7, '#9a9a60', 1, 7)

def scroll_pile():  # rolled charts in a long wicker tray, 36 x 10 x 14
    box('wood', .2, 35.8, .4, 9.6, 0, 1.2, OAKD, .3)
    for v in (.4, 8.6): box('wood', .2, 35.8, v, v+1, 1.2, 3.6, OAK, .35)
    for u in (.2, 34.8): box('wood', u, u+1, 1.4, 8.6, 1.2, 4.4, OAK, .35)
    R = random.Random(9)
    for row, (z, vs, n) in enumerate(((1.2, (3, 7), 2), (4.3, (5,), 2), (7.2, (4.6,), 1))):
        for v in vs:
            for k in range(n):
                l = (33/n)-1.5-R.random()*2; u = 1.6+(k+.5)*33/n if n > 1 else 17+R.random()*3
                roll(u, v+R.uniform(-.3, .3), z, l, 1.55+R.random()*.25, R.uniform(-.03, .03), RED if (row+k) % 2 else BLUE)

def books():  # 20 x 14 x 18
    z = 0
    for k in range(7):
        t = 1.8+(k*5) % 3*.45; tome(10+((k*7) % 5-2)*.45, 7, z, 14-(k*3) % 4, 10-(k % 3), t, ((k*11) % 7-3)*.06, HIDES[(k*3) % 7]); z += t+.03
    ball('smooth', 10, 7, z+2, 2.1, BONE, 9, 7); box('smooth', 9, 11, 7.6, 9, z, z+1.4, BONE, .5)
    for s in (-1, 1): disc('smooth', 10+s*.85, 8.6, z+2.1, .55, .5, INK, 7, .05)

def loose_a():
    sheet(5, 6, .02, 7, 9, .2); sheet(5, 14, .16, 6.6, 9, -.35)
def loose_b():
    sheet(4, 6, .02, 5.6, 8.4, -.25); sheet(4.2, 18, .16, 5.8, 8.6, .3)

MODELS = {'SHELF': (shelf, (2500, 560)), 'SHELF_B': (lambda: shelf(True), (2500, 560)), 'SHELF_ARCHIVE': (archive, (2000, 540)),
    'PAPER_STACK': (paper_stack, (500, 110)), 'SCROLL_PILE': (scroll_pile, (1100, 180)), 'BOOKS': (books, (600, 110)), 'LOOSE_A': (loose_a, (100, 24)), 'LOOSE_B': (loose_b, (100, 24))}
FAR = {'SHELF': shelf_far, 'SHELF_B': lambda: shelf_far(True), 'SHELF_ARCHIVE': archive_far}
