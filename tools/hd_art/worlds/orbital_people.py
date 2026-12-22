# Orbital Station's crew. Stage HALL: stand-ins that hold the colours and the moving parts; the people's stage finishes them.
# Slots: 1 = hbody (yoke, panels), 2 = the flight suit, 3 = borders, 4 = the department's sash.
from kit import *

SKIN, HAIR, WHITE, GREY, DARK = '#e0a888', '#141822', '#d8dce2', '#a8aeb8', '#2e3038'

def soft(mat, parts, lo, hi, col='#ffffff', h=.45, part=None):
    def f(X):
        d = None
        for a, b, r0, r1 in parts:
            e = cap(X, (a[0], -a[1], a[2]), (b[0], -b[1], b[2]), r0, r1); d = e if d is None else smin(d, e, .8)
        return d
    sdf(mat, f, (lo[0], -hi[1], lo[2]), (hi[0], -lo[1], hi[2]), h, col, part=part, ratio=.5)
def person(seat=False, scale=1, white=False, lamp=False):
    base = 12 if seat else 0
    with at(sc(scale)):
        for s, k in ((-1, 1), (1, 2)):
            with ext(tint=0 if white else 2/4, part=(0, 0, 0, .0 if seat else .8)):
                if seat: soft('cloth', [((s*3, 0, 13), (s*3.4, 8, 13), 2.6, 2.2), ((s*3.4, 8, 13), (s*3.4, 8.6, 3), 2.1, 1.8)], (-7, -4, 0), (7, 12, 17), WHITE if white else '#ffffff')
                else: soft('cloth', [((s*2.6, 0, 17), (s*3, 0, 3), 2.5, 1.9)], (-7, -4, 0), (7, 4, 20), '#ffffff')
            B = (s*3.4, 9 if seat else .8, 1.6); box('smooth', B[0]-2.2, B[0]+2.2, B[1]-2.6, B[1]+2.8, 0, 3, WHITE, 1)
        top = 29 if seat else 31
        with ext(tint=0 if white else 2/4): soft('cloth', [((0, 0, base+6), (0, 0, top-4), 4.2, 5.4), ((-3, 0, top-3), (3, 0, top-3), 2.8, 2.8)], (-10, -7, base), (10, 7, top+3))
        with ext(tint=0 if white else 1/4):
            box('cloth', -4.6, 4.6, -5.9, -4.6, top-9, top-2, '#ffffff', 1.2, seg=2); box('cloth', -4.6, 4.6, 4.4, 5.6, top-7, top-2, '#ffffff', 1, seg=2)
        with ext(tint=4/4): box('cloth', -5.2, 5.2, -5.4, 5.6, base+7.6, base+9.2, '#ffffff', .6)
        with ext(tint=3/4): lathe('cloth', [(3.6, 0), (3.7, 1.2), (2.6, 1.6)], 16, (0, 0, top-1.4), '#ffffff')
        for n, (s, side) in enumerate(((-1, 1), (1, 2))):
            p = (0, 1 if side == 1 else 0, 1 if side == 2 else 0, 0)
            hand = (s*5, 9.5, 22) if seat else (s*9, 2.6, 17)
            with ext(tint=0 if white else 2/4, part=p): soft('cloth', [((s*6, 0, top-3), (s*8.2, 1, top-9), 2.3, 1.9), ((s*8.2, 1, top-9), hand, 1.9, 1.4)], (-13, -5, 12), (13, 12, top+2))
            with ext(part=p): soft('smooth', [((hand[0], hand[1], hand[2]-1.6), (hand[0], hand[1]+.6, hand[2]-2.4), 1.5, 1.2)], (hand[0]-3, hand[1]-3, hand[2]-6), (hand[0]+3, hand[1]+4, hand[2]+1), WHITE)
        with ext(part=(1, 0, 0, 0)):
            soft('smooth', [((0, .4, top+3.4), (0, .4, top+4.4), 3.7, 3.7)], (-6, -5, top-2), (6, 6, top+10), SKIN, .35)
            for x in (-1.4, 1.4): box('smooth', x-.4, x+.4, 3.8, 4.3, top+4, top+4.9, HAIR, .15)
            if white:
                lathe('smooth', [(4.7, 0), (4.9, 1.6), (4.2, 3.4), (2.4, 4.6), (.3, 5)], 20, (0, -.2, top+5), WHITE)
                box('smooth', -1, 1, -4.6, 4.2, top+9, top+10.2, '#ff7a1a', .5)
            else:
                soft('cloth', [((0, -.6, top+5.4), (0, -.2, top+6), 4.1, 4.1)], (-6, -6, top+1), (6, 3.4, top+11), HAIR, .35)
                for s in (-1, 1): cyl('smooth', (s*4.2, 0, top+4), 1.5, 1.4, 12, .4, DARK, 'u')
                tube('metal', [(-4.4, .6, top+3.4), (-3.4, 3.6, top+1.8), (-.8, 4.8, top+1.6)], .3, 5, DARK)
        box('smooth', -4, 4, -8.6, -5.4, top-10, top-1, WHITE, 1.2, seg=2) if white else None
        if lamp:
            with ext(part=(0, 1, 0, 0)):
                cyl('metal', (9, 3.4, 15.4), 1.2, 3, 10, .3, DARK, 'v')
                with ext(e=.62): cyl('smooth', (9, 5.2, 15.4), 1.1, .6, 10, .1, '#f4f8ff', 'v')

def scribe(): person()
def scribe_sit():
    cyl('metal', (0, -.6, 5), 1.4, 10, 12, .3, GREY); cyl('metal', (0, -.6, .7), 4.6, 1.4, 16, .4, DARK); box('leather', -5, 5, -5, 3, 10, 11.6, DARK, .6)
    person(seat=True)
def adept():
    with ext(part=(0, 0, 0, 0)):
        lathe('smooth', [(.3, 13), (4, 14), (6.4, 17.6), (6.6, 20), (6, 23), (3.6, 25.6), (.3, 26.4)], 24, (0, 0, 0), WHITE)
        box('smooth', -4, 4, 4.6, 6.8, 19.4, 23.4, '#0a0c12', 1.6, seg=2)
        with ext(e=.6): cyl('smooth', (0, 7, 21.4), 1.1, .5, 14, .1, '#5ad8ff', 'v')
        with ext(tint=1/4): lathe('smooth', [(6.6, 0), (6.9, .9), (6.6, 1.8)], 24, (0, 0, 17.4), '#ffffff')
        with ext(tint=2/4): lathe('smooth', [(3.7, 0), (1.6, 1.4), (.3, 1.7)], 20, (0, 0, 25.2), '#ffffff')
        cyl('metal', (2, -1, 27.6), .3, 3, 8, .1, GREY); cyl('smooth', (2, -1, 29.2), .7, .9, 10, .3, '#e0402a')
        for s, p in ((-1, (0, 1, 0, 0)), (1, (0, 0, 1, 0))):
            with ext(part=p): tube('metal', [(s*6, 0, 20), (s*8.6, 1, 17.6), (s*8, 4, 15)], .7, 8, GREY); cyl('metal', (s*8, 4.4, 14.6), 1, 1.6, 10, .3, DARK)
        with ext(e=.55): lathe('smooth', [(.3, 10.6), (1.8, 12), (2.6, 13.4)], 16, (0, 0, 0), '#5ad8ff')
def watch(): person(scale=1.14, white=True, lamp=True)
def magos():
    cyl('metal', (0, -1, 6), 2.2, 12, 16, .4, GREY); box('smooth', -7, 7, -7, -4, 9, 34, WHITE, 1.6, seg=2); box('leather', -6, 6, -6, 3, 10, 12.4, DARK, .8)
    person(seat=True, white=True)
    tube('smooth', [(-19, 4, 0), (-19, 4, 22), (-16, 2, 40), (-10, 6, 48)], 1.8, 12, WHITE, smooth=False); tube('metal', [(-10, 6, 48), (-7, 9, 44)], .7, 8, DARK, smooth=False)
    for u, v, z in ((-19, 4, 22), (-16, 2, 40), (-10, 6, 48)): cyl('smooth', (u, v, z), 2.6, 4.4, 14, .6, '#ff7a1a', 'v')
    cyl('metal', (-19, 4, 1), 4.6, 2, 18, .5, DARK)

PEOPLE = {'scribe': (scribe, (7000, 1600)), 'scribe_sit': (scribe_sit, (7000, 1600)), 'adept': (adept, (4000, 900)), 'watch': (watch, (7000, 1600)), 'MAGOS': (magos, (9000, 2000))}
