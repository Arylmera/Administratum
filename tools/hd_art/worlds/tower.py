# Arcane Tower in the HD view: a wizards' tower. Night-blue stone, warm wood, gold trim, violet and teal glow,
# candles and parchment; original designs. Its people are in tower_people.py.
import math, random
import numpy as np
from kit import *
from furniture import flame, candle, cloth
from tower_people import PEOPLE
from tower_people_scribe import scribe_far, scribe_sit_far
from tower_people_magos import magos_far

OAK, OAKD, OAKL, DARK = '#6a4428', '#3e2614', '#8a5e38', '#2e1a0c'
GOLD, GOLDH, GOLDD = '#d8a83a', '#ffd870', '#8a6418'
STONE, STONEL, STONED, NAVY, NAVYD = '#3a3e58', '#565c7a', '#2a2e44', '#2a3668', '#181c34'
VIO, VIOD, VIOH, TEAL, TEALD, TEALH = '#9a5aff', '#3a2a6a', '#c89aff', '#3ad8c8', '#0f3a34', '#eafffa'
PARCH, PARCHD, BONE, IRON, INK = '#e0d0a0', '#b8a878', '#e8e0c4', '#2c3048', '#181420'
HIDES = ['#4a2a6a', '#2a3a6a', '#2a5a4a', '#6a4428', '#6a2430', '#8a5e38', '#3a2a6a']
Rn = random.Random(7)

# ---- small shapes
def hoop(mat, u, v, z, r, t, col, n=28, seg=6):  # a ring standing on a front, facing south
    sweep(mat, [(u+r*math.cos(2*math.pi*i/n), v, z+r*math.sin(2*math.pi*i/n)) for i in range(n)], circ(t, seg), (0, 1, 0), col, closed=True)
def flat(mat, u, v, z, r, t, col, n=24, seg=6):  # a ring lying
    sweep(mat, [(u+r*math.cos(2*math.pi*i/n), v+r*math.sin(2*math.pi*i/n), z) for i in range(n)], circ(t, seg), (0, 0, 1), col, closed=True)
def ball(mat, u, v, z, r, col, seg=14, n=8):  # z its centre
    lathe(mat, [(max(.04, r*math.sin(math.pi*i/n)), -r*math.cos(math.pi*i/n)) for i in range(n+1)], seg, (u, v, z), col, jit=0)
def star(u, v, z, r, t=.4, col=GOLD, pts=4, e=0, inner=.3, turn=0, mat='metal'):  # flat on a front
    P = [((r if i % 2 == 0 else r*inner)*math.sin(math.pi*i/pts+turn)+u, (r if i % 2 == 0 else r*inner)*math.cos(math.pi*i/pts+turn)+z) for i in range(2*pts)]
    with ext(e=e): prism(mat, P, v, v+t, 0, col, 0)
def stroke(u0, z0, u1, z1, v, w=.32, col=TEAL, e=.5, t=.35):  # a raised line on a front
    du, dz = u1-u0, z1-z0; d = math.hypot(du, dz) or 1; a, b = -dz/d*w/2, du/d*w/2
    with ext(e=e): prism('smooth', [(u0+a, z0+b), (u0-a, z0-b), (u1-a, z1-b), (u1+a, z1+b)], v, v+t, 0, col, 0)
def rune(u, v, z, s, col=TEAL, e=.5):  # an arcane sigil in a cell s wide, 1.5 s high: shapes no alphabet has
    y = z+.75*s; w = s*.17
    def dot(x, z_, r=.17):
        with ext(e=e): prism('smooth', [(u+x*s, z_+r*s), (u+(x+r)*s, z_), (u+x*s, z_-r*s), (u+(x-r)*s, z_)], v, v+.35, 0, col, 0)
    k = Rn.randrange(4)  # solid lozenges only: strokes and outlines thin into letters at a distance
    for x, h, r in (((0, 0, .48),), ((0, .4, .3), (0, -.3, .4)), ((0, .45, .27), (-.3, -.3, .27), (.3, -.3, .27)),
                    ((0, .55, .22), (-.33, 0, .22), (.33, 0, .22), (0, -.55, .22)))[k]: dot(x, y+h*s, r)
def crystal(u, v, z, h, r, col=TEAL, e=.45, lean=0, turn=0):
    with at(tr(u, v, z), rot('y', lean), rot('z', turn)):
        with ext(e=e): lathe('smooth', [(r*.55, 0), (r, h*.22), (r*.92, h*.66), (.05, h)], 6, col=col, jit=.04)
def knob(u, v, z, r=1.2, col=GOLD):  # a finial
    lathe('metal', [(r*.8, 0), (r*.5, r*.4), (r*.35, r*.7), (r, r*1.4), (r*.9, r*2), (r*.25, r*2.5), (.05, r*3.2)], 10, (u, v, z), col)
def turned(u, v, z, h, r, col=OAK):  # a turned leg
    lathe('wood', [(r*.75, 0), (r, h*.06), (r*.55, h*.14), (r*.9, h*.3), (r*.62, h*.55), (r*.95, h*.74), (r*.6, h*.84), (r, h*.9), (r, h)], 10, (u, v, z), col)
def potion(u, v, z, h, r, col=VIO, kind=0, e=.22):
    with ext(e=e):
        if kind == 0: lathe('smooth', [(r*.6, 0), (r*.88, h*.07), (r, h*.2), (r*.98, h*.34), (r*.82, h*.46), (r*.5, h*.56), (r*.28, h*.64), (r*.26, h*.78), (r*.34, h*.82)], 14, (u, v, z), col, jit=.04)
        elif kind == 1: lathe('smooth', [(r, 0), (r*.9, h*.62), (r*.3, h*.74), (r*.3, h*.82)], 8, (u, v, z), col, jit=.04)
        else: lathe('smooth', [(r*.3, 0), (r*.5, h*.08), (r, h*.34), (r*.8, h*.55), (r*.22, h*.7), (r*.22, h*.82)], 10, (u, v, z), col, jit=.04)
    lathe('wood', [(r*.36, 0), (r*.4, h*.1), (r*.28, h*.18)], 7, (u, v, z+h*.82), OAKL)
def tome(u, v, z, l, w, t, rz=0, col=None):  # lying: boards, leaves, a spine to the south, a gold clasp
    col = col or Rn.choice(HIDES)
    with at(tr(u, v, z), rot('z', rz)):
        box('leather', -l/2, l/2, -w/2, w/2, 0, t*.2, col, 0); box('leather', -l/2, l/2, -w/2, w/2, t*.8, t, col, .1)
        box('parch', -l/2+.3, l/2-.3, -w/2+.35, w/2-.4, t*.2, t*.8, PARCH, 0); box('leather', -l/2, l/2, w/2-.4, w/2+.15, 0, t, col, .12)
        for x in (-l*.3, l*.3): box('metal', x-.22, x+.22, w/2+.1, w/2+.32, -.0, t, GOLD, 0)
def upright(u, v, z, t, d, h, col=None, lean=0, mark=True):  # a book on a shelf, its spine south
    col = col or Rn.choice(HIDES)
    with at(tr(u, v, z), rot('y', lean)):
        box('leather', -t/2, t/2, -d/2, d/2, 0, h, col, .2)
        box('parch', -t/2+.2, t/2-.2, -d/2+.2, d/2-.5, h-.05, h+.12, PARCH, 0)
        if mark:
            for k in (.18, .8): box('metal', -t/2-.04, t/2+.04, d/2-.1, d/2+.14, h*k, h*k+.4, GOLD, 0)
def scroll(u, v, z, l, r, rz=0, ribbon=VIO, col=PARCH):  # lying along u
    with at(tr(u, v, z+r), rot('z', rz)):
        cyl('parch', (0, 0, 0), r*.86, l, 9, .1, col, 'u')
        for s in (-1, 1): cyl('wood', (s*(l/2+.35), 0, 0), r*.34, .8, 7, .1, OAKD, 'u'); cyl('parch', (s*(l/2-.3), 0, 0), r, .5, 9, .1, PARCHD, 'u')
        if ribbon: cyl('cloth', (Rn.uniform(-1, 1), 0, 0), r*.95, .9, 9, .08, ribbon, 'u')
def leaf_page(u, v, z, w, l, rz=0, mark=VIO):  # a written sheet, lying
    with at(tr(u, v, z), rot('z', rz)):
        box('parch', -w/2, w/2, -l/2, l/2, 0, .12, PARCH, 0)
        for k in range(5): box('smooth', -w/2+.7, w/2-.7-Rn.random()*1.6, -l/2+1+k*(l-2)/5, -l/2+1.3+k*(l-2)/5, .1, .16, '#6a5840' if k else mark, 0)
def candlestick(u, v, z, h, dish=2.6, r=.8):
    lathe('metal', [(dish, 0), (dish*1.05, .35), (dish*.8, .55), (.5, .7), (.4, 1.2), (1.1, 1.5), (1.15, 1.8)], 12, (u, v, z), GOLD); candle(u, v, z+1.8, h, r)

# ---- the workstations
def desk(lectern=False):
    W = 44 if lectern else 64; T = 21
    for a, b in ((0, 1), (1, 0), (2, -1)):  # the top's planks
        box('wood', 0, W, a*8+.04, (a+1)*8-.04, T-1.6, T, (OAK, '#72492b', OAK)[a], .4)
    box('wood', 1.2, W-1.2, 1.2, 22.8, T-4, T-1.6, OAKD, .35)
    box('metal', 1.4, W-1.4, 22.7, 23.1, T-3.5, T-3.1, GOLD, 0)
    for u in (3.4, W-3.4):
        for v in (3.4, 20.6):
            turned(u, v, 0, T-4, 2.1); box('wood', u-2.2, u+2.2, v-2.2, v+2.2, T-6.4, T-3.9, OAK, .4)
        box('wood', u-.8, u+.8, 4, 20, 3, 4.6, OAKD, .25)
        for v in (3.4, 20.6): box('metal', u-2.35, u+2.35, v-2.35, v+2.35, T-6.6, T-6.2, GOLDD, 0)
    box('wood', 3.4, W-3.4, 5, 8.6, 3.2, 4.4, OAK, .3)  # the low shelf, at the back
    for k, (u, c) in enumerate(((9, '#2a5a4a'), (W-11, '#4a2a6a'))): tome(u, 6.8, 4.4, 7, 4.4, 1.6, .15-k*.3, c)
    box('wood', 6, W-6, 1.6, 2.4, 11, T-4, OAKD, .2)
    for u in np.linspace(12, W-12, 3): star(u, 2.4, 14, 1.5, .25, GOLDD)
    for u in np.linspace(12, W-12, 3):  # lozenges on the far face
        prism('wood', [(u-4, T-7.6), (u, T-9.8), (u+4, T-7.6), (u, T-5.4)], 1.1, 1.65, .15, OAKL); prism('metal', [(u-1.4, T-7.6), (u, T-8.8), (u+1.4, T-7.6), (u, T-6.4)], .85, 1.15, .1, GOLD)
    # the grimoire, open on its stand, facing the apprentice
    c = 16 if lectern else 24; hw = 9 if lectern else 10.5
    box('wood', c-4, c+4, 4.4, 9.4, T, T+.9, OAKD, .3); box('wood', c-1, c+1, 5, 6.2, T+.9, T+9, OAKD, .25)
    with at(tr(c, 9, T+1.2), rot('x', .24)):
        box('wood', -hw*.7, hw*.7, 0, 1.6, -.2, .6, OAK, .2)
        for s in (-1, 1):
            with at(tr(0, 0, .6), rot('z', s*.1)):
                box('leather', min(0, s*(hw+.6)), max(0, s*(hw+.6)), -1.4, -.5, 0, 12.6, '#4a2a6a', .25)
                x0, x1 = sorted((s*1.4, s*(hw-.6)))  # its tooled back
                ring('metal', [(x0, 1.2), (x0, 11.4), (x1, 11.4), (x1, 1.2), (x0, 1.2)], [(x0+.45, 1.65), (x0+.45, 10.95), (x1-.45, 10.95), (x1-.45, 1.65), (x0+.45, 1.65)], -1.65, -1.38, GOLDD)
                m = (x0+x1)/2; prism('metal', [(m-2.2, 6.3), (m, 3.4), (m+2.2, 6.3), (m, 9.2)], -1.7, -1.38, .1, GOLD); prism('cloth', [(m-1.1, 6.3), (m, 4.9), (m+1.1, 6.3), (m, 7.7)], -1.9, -1.6, 0, VIO)
                box('parch', min(.15*s, s*hw), max(.15*s, s*hw), -.6, .3, .5, 12, PARCH, .25)
                for x, z in ((s*(hw+.3), 0), (s*(hw+.3), 12)): box('metal', x-.6, x+.6, -1.45, -.35, z-.1, z+.9, GOLD, 0)
                if s < 0:
                    for r in range(4):
                        x = -hw+1.6
                        while x < -2: rune(x, .3, 2+r*2.4, 1.05, TEAL if (r+int(x)) % 4 else VIO); x += 1.7
                else:
                    hoop('smooth', hw/2, .35, 7.4, 3, .22, TEAL, 20, 4); hoop('smooth', hw/2, .35, 7.4, 1.7, .18, VIO, 14, 4)
                    star(hw/2, .3, 7.4, 2.8, .2, TEAL, 6, .5, .28, mat='smooth')
                    for k in range(2): stroke(1.4, 2.6-k*1.1, hw-1.8+k*.5, 2.6-k*1.1, .3, .25, '#2a5a6a', 0)
        box('metal', -.35, .35, -.5, .6, .4, 12.4, GOLDD, .15)
        stroke(.6, 1.5, 1.4, -.9, .7, .5, VIO, 0)  # its ribbon
    # ink, quill, a potion, the candle, a pile of books
    x = c+hw+4.4
    lathe('smooth', [(1.3, 0), (1.55, .6), (1.3, 1.6), (.6, 2), (.75, 2.4)], 10, (x, 14, T), INK)
    tube('smooth', [(x, 14, T+2), (x+.8, 13.4, T+5), (x+2.6, 12.6, T+8.4)], .16, 5, BONE)
    for k in range(6):
        p = .35+k*.11; a = (x+.8+(p-.35)*3, 13.4-(p-.35)*1.3, T+4.6+k*.72)
        for s in (-1, 1): stroke(a[0], a[2], a[0]+s*(1.1-k*.11)-.2, a[2]+.9, a[1], .5, BONE, 0, .14)
    potion(x+1.6, 6.6, T, 6.6, 2.1, VIO, 2); potion(x-2.4, 4.4, T, 4.6, 1.2, TEAL, 1)
    candlestick(W-(9 if lectern else 12), 11, T, 9.4, 3.2, .95)
    if not lectern:
        tome(7, 9, T, 8, 6.4, 2, .12, '#2a3a6a'); tome(7.2, 9.2, T+2, 7, 5.6, 1.7, -.2, '#6a2430'); tome(6.8, 9, T+3.7, 5.6, 4.6, 1.4, .3, '#2a5a4a')
        scroll(10, 18, T, 8, 1, .5); leaf_page(55, 18, T, 6.6, 8.4, -.2); scroll(W-5, 5, T, 6, .9, 1.4, TEAL)
    else: leaf_page(8, 18, T, 5.6, 7, .3)

def console():  # a familiar's: the scrying orb on its carved foot, 28 x 14 x 20
    for a in range(3):
        k = a*2.094+1.57; turned(11+4.2*math.cos(k), 7+4.2*math.sin(k), 0, 3, 1.1, OAKD)
    lathe('wood', [(5.6, 2.6), (5.8, 3.6), (3, 4.6), (2.2, 6.4), (2.6, 7.4), (4.2, 8.2)], 18, (11, 7, 0), OAK)
    flat('metal', 11, 7, 8.3, 4.1, .35, GOLD, 20, 5)
    for a in range(4):
        k = a*1.571+.79; c, s = math.cos(k), math.sin(k)
        tube('metal', [(11+4*c, 7+4*s, 8.2), (11+5.4*c, 7+5.4*s, 10.6), (11+4.6*c, 7+4.6*s, 13)], .45, 6, GOLD)
    with ext(e=.25): ball('screen', 11, 7, 13.6, 5.4, TEAL, 28, 18)
    box('wood', 17, 27.5, 4, 11, 0, 1.2, OAKD, .3); box('wood', 17.6, 27, 4.6, 10.4, 1.2, 2.2, OAK, .25)
    tome(22.5, 7.4, 2.2, 7.6, 5, 1.6, .1, '#4a2a6a'); rune(22.4, 9.9, 2.4, .7, GOLDH, 0); crystal(25.4, 5.4, 3.8, 4, 1, VIO, .45, .2)

def roomcog():  # a department's: a cabinet and its speaking mirror, 32 x 10 x 24
    box('wood', 0, 32, .2, 9.4, 0, 1.4, OAKD, .35); box('wood', 1.2, 30.8, .4, 8, 1.4, 15, NAVY, .4)
    box('wood', .4, 31.6, .3, 8.8, 15, 16.4, OAK, .35); box('metal', .4, 31.6, 8.7, 9, 15.4, 15.9, GOLD, 0)
    for u in (3, 23):
        box('wood', u, u+6, 7.9, 8.5, 3, 13.4, NAVYD, .2)
        for z in (5.4, 10.6): cyl('metal', (u+3, 8.6, z), .7, .6, 10, .15, GOLD, 'v'); rune(u+1.3, 8.45, z-.7, .8, TEAL)
    P = [(x+16, z) for x, z in [(-6, 3), (-6, 13)] + [(-6*math.cos(math.pi*i/10), 13+6*math.sin(math.pi*i/10)) for i in range(1, 10)] + [(6, 13), (6, 3)]]
    I = [(16+(x-16)*.8, 11+(z-11)*.82) for x, z in P]
    prism('smooth', P, 8.6, 9.15, 0, TEALD); ring('metal', P, I, 9.05, 9.9, GOLD)
    with ext(e=.3): quad('screen', [(11.4, 9.3, 5), (20.6, 9.3, 5), (20.6, 9.3, 16), (11.4, 9.3, 16)], col=TEAL)
    knob(16, 9.4, 18.7, 1.4)  # on the arch's crown
    for u in (3.4, 28.6): lathe('metal', [(1.8, 0), (1.9, .5), (1, 1.2)], 10, (u, 4.6, 16.4), GOLD); crystal(u, 4.6, 17.4, 6, 1.2)

# ---- storage
def case(w, d, h, rows):  # an oak case: back, sides, shelves, a moulded head
    box('wood', .3, w-.3, 0, .8, 0, h-1, DARK, .1)
    box('wood', 0, w, .3, d, 0, 2.4, OAK, .4); box('wood', -0, w, .3, d, h-2, h-.8, OAK, .35); box('wood', 0, w, .3, d-.2, h-.8, h, OAKD, .25)
    box('metal', .3, w-.3, d-.1, d+.2, h-1.7, h-1.2, GOLD, 0)
    for u in (0, w-1.6): box('wood', u, u+1.6, .3, d-.3, 2.4, h-2, OAK, .3)
    for z in rows[1:]: box('wood', 1.6, w-1.6, .6, d-.8, z-1, z, OAKL, .2)
def stock(u0, u1, z, hmax, mode):
    u = u0
    while u < u1-2:
        r = Rn.random()
        if r < (.62 if mode else .42):
            for k in range(Rn.randint(2, 4)):
                t = Rn.uniform(1.2, 2.3); h = Rn.uniform(hmax*.62, hmax*.96)
                if u+t > u1: break
                upright(u+t/2, 4.4, z, t, 5.6, h, mark=Rn.random() < .6); u += t+.12
        elif r < .8 and u+4 < u1: potion(u+2, 5.6, z, Rn.uniform(4, hmax*.95), Rn.uniform(1.2, 1.9), Rn.choice([VIO, TEAL, '#ff8a40', GOLDH, '#ff5a5a']), Rn.randint(0, 2)); u += 4.2
        elif r < .9 and u+5 < u1: scroll(u+2.6, 4.6, z, 3.6, .9, 0, VIO); scroll(u+2.6, 6, z, 3.4, .9, .1, TEAL); scroll(u+2.6, 5.2, z+1.6, 3.6, .9, -.05, None); u += 5.6
        elif u+5 < u1: lathe('metal', [(1.8, 0), (1.9, .5), (.6, 1), (.5, 2)], 8, (u+2.5, 5, z), GOLD); ball('smooth', u+2.5, 5, z+3.7, 1.9, TEAL, 10, 6); u += 5
        else: u += 1
def shelf(b=False):  # 64 x 10 x 42
    rows = [2.4, 15, 27.6] if not b else [2.4, 14, 28]
    case(64, 9.4, 41.6, rows)
    for u in (21, 42): box('wood', u, u+1.4, .6, 8.8, 2.4, 39.6, OAK, .25)
    for i, z in enumerate(rows):
        hm = (rows[i+1]-1 if i < 2 else 39.6)-z-.6
        for a, c in ((1.8, 21), (22.6, 42), (43.6, 62)): stock(a, c, z, hm, b)
def archive():  # the petitions' shelf: scrolls in their pigeonholes, 32 x 6 x 40
    case(32, 6, 40, [2.4, 11.6, 20.8, 30])
    for u in (10.4, 20.4): box('wood', u, u+1.2, .6, 5.4, 2.4, 38, OAK, .2)
    for z in (2.4, 11.6, 20.8, 30):
        for a in (1.8, 11.8, 21.8):
            for k, (x, h) in enumerate(((1.9, 0), (4.4, 0), (6.9, 0), (3.1, 2.1), (5.6, 2.1))):
                if k < 3 or Rn.random() < .6:
                    cx, cz = a+x, z+1.25+h
                    prism('parch', [(cx+1.2*math.sin(j*math.pi/3.5), cz+1.2*math.cos(j*math.pi/3.5)) for j in range(7)], .7, 5.3, 0, Rn.choice([PARCH, PARCHD, '#d8c89c']))
                    prism('smooth', [(cx-.5, cz), (cx, cz+.5), (cx+.5, cz), (cx, cz-.5)], 5.3, 5.6, 0, Rn.choice([VIO, VIO, TEAL, OAKD]))

# ---- clutter
def paper_stack():  # grimoires and rune pages, 16 x 14 x 24
    z = 0
    for k in range(5):
        t = Rn.uniform(2.6, 3.6); tome(8+Rn.uniform(-.5, .5), 7+Rn.uniform(-.4, .4), z, 12.4-k*.8, 10-k*.6, t, Rn.uniform(-.2, .2)); z += t
    leaf_page(8, 7, z, 7, 8, .3); crystal(9.4, 6.4, z+.1, 4.4, 1.3, VIO, .45, .15)
def scroll_pile():  # a basket of scrolls, 36 x 10 x 14
    lathe('wood', [(4, 0), (4.6, .6), (4.9, 6), (5.1, 6.6), (4.4, 6.8), (4, 6), (3.6, 1.4)], 16, (7, 5, 0), OAKL)
    for z in (1.6, 3.4, 5.2): flat('wood', 7, 5, z, 4.75, .34, OAKD, 16, 4)
    for k in range(7):
        a = k*.9; q = 0 if k == 0 else 2.2
        with at(tr(7+q*math.cos(a), 5+q*math.sin(a), 2), rot('y', math.pi/2-.12*math.cos(a)), rot('x', .12*math.sin(a))):
            h = Rn.uniform(8, 10.4); cyl('parch', (-h/2, 0, 0), 1, h, 8, .1, PARCH, 'u'); cyl('wood', (-h-.4, 0, 0), .4, .9, 6, .1, OAKD, 'u'); cyl('cloth', (-h*.7, 0, 0), 1.1, .8, 8, .05, Rn.choice([VIO, TEAL]), 'u')
    for u, v, z, rz, c in ((18, 3, 0, .2, VIO), (19, 6.4, 0, -.15, TEAL), (18.6, 4.6, 2, .05, None), (28, 4, 0, .6, VIO), (29, 7, 0, -.3, None)): scroll(u, v, z, 8.6, 1.15, rz, c)
def books():
    z = 0
    for k, c in enumerate(('#6a2430', '#2a3a6a', '#2a5a4a', '#4a2a6a')):
        t = 3.4-k*.3; tome(9+(.5 if k % 2 else -.4), 7, z, 14-k*1.3, 10-k*.8, t, (.1, -.16, .06, -.22)[k], c); z += t
    scroll(10, 7, z, 7, .9, .5, VIO); upright(18, 7, 0, 2.2, 7, 12, '#4a2a6a', -.22)
def loose_a(): leaf_page(5, 6, 0, 7, 9, .2); leaf_page(5, 14, .14, 6.6, 9, -.35, TEAL)
def loose_b(): leaf_page(4, 6, 0, 5.6, 8.4, -.25, TEAL); leaf_page(4.2, 18, .14, 5.8, 8.6, .3)
def crate():  # an iron-bound chest, 28 x 24 x 24
    box('wood', 1, 27, 3, 21, 1.4, 14, OAK, .5)
    n = 10; lid = [(12+9.3*math.cos(math.pi*i/n), 14+6.4*math.sin(math.pi*i/n)) for i in range(n+1)]  # (v, z)
    with at(tr(14, 12, 0), rot('z', math.pi/2)):
        P = [(v-12, z) for v, z in lid]; prism('wood', P, -13, 13, .2, OAKL)
    for u in (3, 13, 23):
        box('metal', u, u+2, 2.7, 21.4, 1.2, 14.2, IRON, .25)
        tube('metal', [(u+1, v, z+.1) for v, z in lid], .75, 6, IRON, smooth=False)
        for z in (3.4, 11.6): ball('metal', u+1, 21.5, z, .5, GOLD, 6, 4)
    for u in (.6, 25.8):
        for v in (2.6, 19.8): box('metal', u, u+1.8, v, v+1.8, 0, 3.4, GOLDD, .3)
    box('metal', 1, 27, 20.9, 21.5, 12.8, 14.6, IRON, .2)
    box('metal', 11.6, 16.4, 21.2, 22.2, 8.4, 14, GOLD, .4); box('smooth', 13.6, 14.4, 22.1, 22.4, 9.6, 11.6, INK, 0)

# ---- lights and the kitchen
def candles():  # a cluster in a gold dish, 24 x 24 x 18
    lathe('metal', [(9, 0), (9.6, .6), (11, 1.6), (11.4, 2.4), (10.4, 2.4), (9.4, 1.6), (1, 1.4)], 22, (12, 12, 0), GOLD)
    lathe('smooth', [(8.6, 0), (8, .5), (3, .9), (.2, 1)], 14, (12, 12, 1.4), BONE)
    for k in range(9):
        a = k*2.4; r = 1.2+k*.82; h = Rn.uniform(5, 11.6)-k*.45; u, v = 12+r*math.cos(a), 12+r*math.sin(a); rr = Rn.uniform(.95, 1.5)
        candle(u, v, 1.8, h, rr)
        for j in range(2):
            b = Rn.uniform(0, 6.28); tube('smooth', [(u+rr*.9*math.cos(b), v+rr*.9*math.sin(b), 1.8+h-.5), (u+rr*1.05*math.cos(b), v+rr*1.05*math.sin(b), 1.8+h-Rn.uniform(2, 4))], .24, 4, BONE, smooth=False)
def brazier():  # a cauldron over its log fire, 14 x 14 x 26, from u 2
    c = (9, 7)
    for a, z in ((.4, 1.3), (1.5, 1.5), (2.6, 1.7)):
        d, e = 5.6*math.cos(a), 5.6*math.sin(a); tube('wood', [(9-d, 7-e, z), (9+d, 7+e, z)], 1.2, 8, OAKD, smooth=False)
        for s in (-1, 1): ball('smooth', 9+s*d, 7+s*e, z, .8, '#ff8a30', 6, 4)
    for k in range(6):
        a = k*1.047+.2
        with ext(e=1): lathe('smooth', [(.5, 0), (1.1, 1.4), (.6, 3.2), (.05, 5 if k % 2 else 4)], 6, (9+3.6*math.cos(a), 7+3.6*math.sin(a), 2.2), '#ffb050' if k % 2 else '#ff7a28', jit=0)
    for k in range(3): a = k*2.094+1.6; tube('metal', [(9+6.2*math.cos(a), 7+6.2*math.sin(a), 0), (9+5.6*math.cos(a), 7+5.6*math.sin(a), 8), (9+4*math.cos(a), 7+4*math.sin(a), 10.4)], .55, 6, IRON)
    lathe('metal', [(1, 7.6), (4.4, 8.4), (6.4, 11.6), (6.6, 14.6), (5.6, 17.4), (5.8, 19), (6.6, 19.6), (6.4, 20.4), (5.4, 20), (5.2, 18.8), (.5, 18.4)], 24, (*c, 0), '#343a58')
    flat('metal', 9, 7, 14.4, 6.65, .3, STONEL, 24, 4)
    for k in range(10):  # rivets under the belly band, and two rings to lift it by
        a = k*.628+.3; ball('metal', 9+6.55*math.cos(a), 7+6.55*math.sin(a), 13.2, .42, GOLDD, 6, 4)
    for q in (-1, 1): tube('metal', [(9+q*(6.3+1.5*math.sin(t)), 7, 16.4-1.9*(1-math.cos(t))) for t in np.linspace(0, math.pi, 8)], .34, 6, GOLD)
    with ext(e=.55): lathe('smooth', [(5.5, 0), (3, .5), (.2, .7)], 18, (9, 7, 19), TEAL, jit=0)
    for u, v, z, r in ((7, 6, 20.4, 1.1), (10.6, 8.4, 20.2, .8), (9.6, 5, 21, .6), (8, 8.6, 23, .7), (10, 6.6, 25, .5)):
        with ext(e=.3): ball('smooth', u, v, z, r, TEAL, 12, 8)
def recaff():  # the kitchen stove and its brass kettle, 32 x 16 x 36
    for u in (1.4, 27.4):
        for v in (2, 12): box('metal', u, u+2.6, v, v+2.6, 0, 3, NAVYD, .4)
    box('metal', 1, 31, 2, 14, 2.6, 15, IRON, .6); box('metal', 0, 32, 1, 15.4, 15, 17, STONEL, .5); box('metal', .6, 31.4, 1.6, 15, 2.4, 3.6, STONEL, .3)
    box('smooth', 4, 19, 13.8, 14.3, 5, 12, INK, 0)
    for k in range(5):
        x = 5.4+k*3.1
        with ext(e=1): prism('smooth', [(x-1.2, 5.4), (x+1.2, 5.4), (x+.7, 8+(k % 2)), (x, 10.6-(k % 3)*.6), (x-.8, 8.4)], 14.2, 14.7, 0, '#ffb050' if k % 2 else '#ff8a30', 0)
    for x in np.linspace(4.4, 18.6, 6): box('metal', x, x+.6, 14.6, 15.1, 4.6, 12.4, NAVYD, 0)
    ring('metal', [(3, 4), (3, 13), (20, 13), (20, 4), (3, 4)], [(4.4, 5.2), (4.4, 11.8), (18.6, 11.8), (18.6, 5.2), (4.4, 5.2)], 14, 15.2, STONEL)
    cyl('metal', (11.5, 15.3, 3.4), .9, .8, 8, .1, GOLD, 'v')
    lathe('metal', [(4.4, 0), (6.2, 1), (6.5, 3.4), (5.6, 6), (3.6, 7.4), (3, 7.8), (3.2, 8.4), (.4, 9.2)], 20, (11, 8, 17), GOLD)
    knob(11, 8, 25.8, .7, OAKD)
    tube('metal', [(5.6, 8, 20), (3, 8, 21.6), (2, 8, 24), (1, 8, 25.4)], .9, 8, GOLD)
    tube('metal', [(7, 8, 24.4), (7.4, 8, 29), (11, 8, 30.8), (14.6, 8, 29), (15, 8, 24.4)], .55, 7, GOLDD)
    lathe('metal', [(2.6, 0), (2.6, 18), (3.2, 18.4), (3.2, 19.6), (2.4, 20)], 14, (26.4, 5, 16), NAVY)
    flat('metal', 26.4, 5, 27, 2.7, .45, GOLD, 14, 5)
    for u, c in ((20.6, PARCH), (23.2, VIO)): lathe('smooth', [(.9, 0), (1.2, .4), (1.15, 2.4), (.95, 2.4), (.9, .8)], 10, (u, 12, 17), c)
def table():  # the refectory's trestle, 92 x 22 x 21
    for k in range(3): box('wood', 0, 92, k*7.34, (k+1)*7.34-.1, 14.6, 16.6, (OAK, OAKL, OAK)[k], .45)
    for u in (8, 80):
        box('wood', u-1, u+5, 3, 19, 0, 1.8, OAKD, .4); box('wood', u-1, u+5, 4, 18, 13, 14.6, OAKD, .35)
        prism('wood', [(u, 1.8), (u+4, 1.8), (u+3, 7), (u+4, 13), (u, 13), (u+1, 7)], 8.4, 13.6, .25, OAK)
    box('wood', 6, 86, 10, 12, 5.4, 7.6, OAKD, .3)
    for u in (8.6, 82): box('wood', u+.4, u+2.4, 9.4, 12.6, 5.8, 7.2, OAKL, .2)
    lathe('metal', [(2.6, 0), (2.8, .4), (1.4, .6)], 12, (46, 11, 16.6), GOLD); candle(46, 11, 17.2, 1.2, .8)
    for u, v in ((14, 6), (30, 15), (62, 7), (76, 15)):
        lathe('smooth', [(1.6, 0), (3.4, .6), (3.6, 1.1), (3, 1.1), (1.4, .7)], 12, (u, v, 16.6), PARCHD)
        lathe('wood', [(1.1, 0), (1.4, 1.6), (1.2, 3), (1, 3), (.9, .6)], 9, (u+5, v-1, 16.6), OAKD)
    ball('smooth', 14, 6, 18.6, 1.7, '#b07a38', 8, 5); ball('smooth', 62.4, 7, 18.4, 1.4, '#a83828', 8, 5); tome(70, 8, 16.6, 6, 5, 1.6, .3)
def bench():  # a split log, 92 x 9 x 9
    with at(tr(0, 4.5, 8.4)):
        P = [(3.9*math.cos(math.pi+math.pi*i/8), 3.4*math.sin(math.pi+math.pi*i/8)) for i in range(9)]
        sweep('wood', [(0, 0, 0), (92, 0, 0)], [(a, b) for a, b in P], (0, 0, 1), OAK)
    box('wood', .2, 91.8, .8, 8.2, 8.2, 8.9, OAKL, .25)
    for u in (8, 44, 80):
        for v, s in ((2.4, -1), (6.6, 1)): tube('wood', [(u+2, v+s*1.2, 0), (u+2, v, 6)], 1.1, 8, OAKD, smooth=False)

# ---- the master's
def lord_desk():  # 88 x 26 x 22
    T = 17.2
    box('wood', 0, 88, 0, 26, T-1.8, T, OAK, .7); box('metal', -.0, 88, 25.7, 26, T-1.4, T-.5, GOLD, 0)
    box('wood', 1, 87, 1.4, 24.6, T-3, T-1.8, OAKD, .35); box('wood', 1, 87, 1.4, 24.8, 0, 1.8, OAKD, .5)
    for a, b in ((3, 29), (59, 85)):
        box('wood', a, b, 2, 23.4, 1.8, T-3, OAK, .45); box('wood', a+2, b-2, 23.2, 23.9, 3.4, 12.6, OAK, .25)
        ring('metal', [(a+2, 3.4), (a+2, 12.6), (b-2, 12.6), (b-2, 3.4), (a+2, 3.4)], [(a+2.6, 4), (a+2.6, 12), (b-2.6, 12), (b-2.6, 4), (a+2.6, 4)], 23.8, 24.2, GOLDD)
        m = (a+b)/2  # a carved lozenge with its star, two signs beside it
        prism('wood', [(m-7, 8), (m, 4.8), (m+7, 8), (m, 11.2)], 23.6, 24.3, .25, OAKL)
        prism('cloth', [(m-4.6, 8), (m, 5.9), (m+4.6, 8), (m, 10.1)], 24, 24.5, 0, VIOD)
        star(m, 24.4, 8, 2.3, .35, GOLD)
        for x in (a+5.4, b-5.4):
            star(x, 24, 8, 1.7, .3, GOLDD); ball('smooth', x, 24.3, 8, .45, TEAL, 8, 5)
    box('wood', 29, 59, 21, 22.4, 2, T-3, OAKD, .25)
    hoop('metal', 44, 22.6, 8.2, 4.6, .4, GOLD); hoop('metal', 44, 22.6, 8.2, 3.2, .24, GOLDD, 20, 5)
    star(44, 22.4, 8.2, 4.2, .5, GOLD, 8, 0, .34); ball('smooth', 44, 23.2, 8.2, 1.1, VIO, 10, 6)
    for u in (1.6, 30.4, 57.6, 86.4):
        turned(u, 23.8, 1.8, T-4.8, 1.3, OAKL)
    # what rests on it: the crystal ball, the great tome, his potions and pen
    lathe('metal', [(3.4, 0), (3.6, .4), (1.4, 1), (2.2, 1.6)], 14, (8, 14, T), GOLD)
    with ext(e=.4): ball('screen', 8, 14, T+2.8, 1.95, TEAL, 16, 10)
    tome(20, 9, T, 10, 8, 1.6, .06, '#2a3a6a'); tome(20.4, 9, T+1.6, 8.6, 7, 1.4, -.14, '#4a2a6a')
    box('leather', 31.4, 56.6, 8.4, 20.6, T, T+.6, '#4a2a6a', .25)
    for s in (-1, 1):
        a, b = sorted((44+s*.3, 44+s*11.6))
        with at(tr(0, 0, 0)):
            box('parch', a, b, 9, 20, T+.6, T+1.8, PARCH, .5)
        for k in range(5):
            box('smooth', a+1.2, b-1.4-Rn.random()*2, 10.4+k*1.8, 10.9+k*1.8, T+1.75, T+1.86, VIO if (s > 0 and k < 2) else '#6a5840', 0)
    box('cloth', 43.6, 44.4, 9, 24, T+1.7, T+1.9, '#a82838', 0)
    lathe('smooth', [(1.3, 0), (1.5, .6), (1.2, 1.6), (.6, 2)], 10, (64, 15, T), INK)
    tube('smooth', [(64, 15, T+1.8), (65.6, 14, T+3.4), (68.4, 12.6, T+4.4)], .18, 5, BONE)
    potion(70, 10, T, 4.6, 2, VIO, 0); potion(74.6, 14, T, 4.4, 1.3, TEAL, 1)
    lathe('metal', [(2.6, 0), (2.8, .3), (.6, .7), (.5, 1)], 12, (80, 12, T), GOLD); candle(80, 12, T+1, 2.2, .9, False); flame(80, 12, T+3.4, .5)
    scroll(79, 21, T, 9, 1, -.12); leaf_page(60, 9, T, 6, 8, .2)
def sealprop():  # a rune seal: violet wax on its ribbons, 1..11 x 3 x 20
    for s in (-1, 1): prism('cloth', [(6+s*.4, 13), (6+s*2.6, 13), (6+s*4, 3.6), (6+s*3, 4.6), (6+s*2, 3)], .4+.2*(s > 0), .9+.2*(s > 0), 0, VIO if s < 0 else TEAL)
    cyl('smooth', (6, 1.6, 14.4), 4.4, 1.4, 14, .5, '#7a3ad0', 'v'); hoop('smooth', 6, 2.3, 14.4, 3, .3, VIOH, 16, 4); star(6, 2.1, 14.4, 2.6, .5, VIOH, 4, .3, .32, mat='smooth')
def throne():  # the Archmage's high seat, 36 x 24 x 40, from u 2
    c = 20
    box('wood', 3, 37, 1, 23.4, 0, 2.4, OAKD, .5)
    for u in (7, 33):
        for v in (5, 19.6): turned(u, v, 2.4, 6.6, 1.9)
    box('wood', 5, 35, 3, 21.6, 9, 11.2, OAK, .5); box('metal', 5.2, 34.8, 21.5, 21.9, 9.6, 10.5, GOLD, 0)
    box('cloth', 8, 32, 5.4, 21.4, 11, 13, '#5a3aa0', 1, seg=3)  # the cushion, piped and tasselled
    tube('cloth', [(8.6, 6, 12), (8.6, 21.3, 12), (31.4, 21.3, 12), (31.4, 6, 12)], .34, 6, GOLD, smooth=False)
    for u in (8.4, 31.6):
        ball('metal', u, 21.9, 11.8, .7, GOLD, 8, 5); lathe('cloth', [(.95, 0), (.8, 1.2), (.35, 2), (.2, 2.4)], 9, (u, 22.2, 9), GOLD)
    for u in (11, 20, 29):  # the apron's carving
        prism('wood', [(u-3.4, 10.1), (u, 9.3), (u+3.4, 10.1), (u, 10.9)], 21.5, 22.1, .2, OAKL); star(u, 22.2, 10.1, .8, .25, GOLD)
    def crest(w, top, n=9): return [(c-w/2, 9)] + [(c-w/2*math.cos(math.pi*i/(2*n)), top-6+6*math.sin(math.pi*i/(2*n))**2) for i in range(n+1)] + [(c+w/2*math.sin(math.pi*i/(2*n)), top-6*math.sin(math.pi*i/(2*n))**2) for i in range(1, n+1)] + [(c+w/2, 9)]
    prism('wood', crest(25, 38), 2, 4.6, .4, OAK); prism('leather', crest(17, 33.6), 4.4, 5.4, .3, '#3e2448')
    tube('metal', [(x, 5.3, z) for x, z in crest(18.4, 34.6)], .42, 6, GOLD, smooth=False)
    star(c, 5.4, 25.6, 4.6, .4, GOLD, 4, 0, .26); hoop('metal', c, 5.6, 25.6, 2.6, .24, GOLD, 18, 4)
    for u, z in ((15, 18), (25, 18), (14.6, 31), (25.4, 31)): star(u, 5.4, z, 1.4, .35, GOLDD)
    knob(c, 3.4, 37.4, .8)
    a = np.linspace(.7, 2*math.pi-.7, 17)  # a waxing moon under the arch, piece by piece (it is hollow)
    out = [(c-.2+2*math.cos(t), 31.7+2*math.sin(t)) for t in a]; inn = [(c+.55+1.42*math.cos(t), 31.7+1.53*math.sin(t)) for t in a]
    for k in range(16): prism('metal', [out[k], out[k+1], inn[k+1], inn[k]], 5.2, 5.9, 0, GOLDH)
    for u in (6, 34):
        box('wood', u-1.7, u+1.7, 2, 5.4, 9, 33, OAKD, .4); flat('metal', u, 3.7, 33.2, 1.5, .35, GOLD, 10, 4); crystal(u, 3.7, 33.2, 6.4, 1.5, VIO)
        box('wood', u-1.6, u+1.6, 4, 21, 17, 19, OAK, .6); turned(u, 19, 11, 6, 1.4, OAKL); ball('metal', u, 21, 18, 1.3, GOLD, 10, 6)
def cog_mech():  # the rune circle behind him, 36 x 3 x 36
    c, z = 20, 18
    cyl('stone', (c, .7, z), 16.6, 1.2, 44, .3, '#181430', 'v')
    with ext(e=.45):
        hoop('smooth', c, 1.5, z, 16.8, .55, VIO, 44, 6); hoop('smooth', c, 1.4, z, 12.6, .35, VIO, 36, 5); hoop('smooth', c, 1.4, z, 7, .3, VIOH, 28, 5)
    for k in range(16):
        a = k*math.pi/8; rune(c+14.7*math.sin(a), 1.3, z+14.7*math.cos(a)-1.2, 1.6, TEAL if k % 2 else VIOH, .5)
    star(c, 1.3, z, 12.4, .3, '#7a4ad0', 8, .35, .46, mat='smooth'); star(c, 1.5, z, 9.6, .3, '#241a48', 8, 0, .5)
    star(c, 1.8, z, 6.8, .35, VIOH, 4, .5, .22, mat='smooth')
    crystal(c, 2.2, z-2.6, 5.2, 1.3, TEAL, .6)
    for k in range(4): a = k*math.pi/2; ball('metal', c+16.8*math.sin(a), 1.7, z+16.8*math.cos(a), 1.1, GOLD, 10, 6)

# ---- on the walls
def emblem_eye(s, c, z):
    f = max(s.front(c+x, z+y) for x in np.linspace(-6, 6, 7) for y in np.linspace(-6, 6, 7))
    cyl('metal', (c, f+.6, z), 5.8, .7, 28, .2, GOLD, 'v'); cyl('smooth', (c, f+1.05, z), 4.6, .4, 24, .1, NAVYD, 'v')
    prism('smooth', [(c-3.8, z), (c-2, z+1.9), (c, z+2.5), (c+2, z+1.9), (c+3.8, z), (c+2, z-1.9), (c, z-2.5), (c-2, z-1.9)], f+1.1, f+1.6, 0, BONE)
    with ext(e=.5): cyl('smooth', (c, f+1.8, z), 1.7, .5, 14, .15, TEAL, 'v')
    cyl('smooth', (c, f+2.15, z), .75, .3, 10, .05, INK, 'v')
def hanging(b=False):  # a long tapestry, 26 x 100
    w = 26; c = w/2
    cyl('wood', (c, 2, 97.5), .9, w-1, 10, .2, OAK, 'u')
    for u in (1, w-1): ball('metal', u, 2, 97.5, 1.2, GOLD, 10, 6)
    s = cloth(w-4, 90, 96.6, c, .2, '#342268' if not b else '#1e3a5c', 1)
    def f(z, x=0): return max(s.front(c+x+i, z+j) for i in (-1.5, 0, 1.5) for j in (-1.5, 0, 1.5))+.35
    for z in (86, 22):
        tube('metal', [(c+x, f(z, x), z) for x in np.linspace(-9, 9, 10)], .65, 6, GOLD)
    if not b:
        emblem_eye(s, c, 62)
        for z, x, r in ((78, 0, 3), (45, -4, 2), (37, 4, 2), (29, -3, 1.6)): star(c+x, f(z, x), z, r, .4, GOLD if z > 60 else TEAL, 4)
    else:
        v = max(s.front(c+x, 62+y) for x in range(-6, 7, 2) for y in range(-7, 8, 2))+.4
        hoop('metal', c, v, 62, 6, .55, GOLD); A = np.linspace(-1.9, 1.9, 13); O = [(c-.4+4.6*math.cos(t), 62+4.6*math.sin(t)) for t in A]; I = [(c-1.9+4.7*math.cos(t)*.82, 62+4.35*math.sin(t)/math.sin(1.9)*.99) for t in A]
        for k in range(12): prism('smooth', [O[k], O[k+1], I[k+1], I[k]], v-.2, v+.6, 0, BONE)
        star(c-2.6, v, 62, 2.4, .5, BONE, 4)
        for k, z in enumerate((45, 37, 29)): rune(c, f(z), z-2, 4, TEAL if k != 1 else VIOH, .4)
def banner():  # the tower's own, on its stand, 24 x 30
    for u in (2, 22):
        lathe('metal', [(1.8, 0), (1.8, .5), (.5, 1), (.5, 27.6)], 8, (u, 0, 0), GOLD); knob(u, 0, 27.2, .8)
    cyl('wood', (12, 0, 27.6), .6, 20, 8, .1, OAK, 'u')
    s = cloth(17, 22, 27.2, 12, -1.2, '#3e2a7e', 2, False)
    v = max(s.front(12+x, z) for x in range(-5, 6, 2) for z in range(12, 25, 2))+.35
    ring('metal', [(5.6, 9.4), (5.6, 25), (18.4, 25), (18.4, 9.4), (5.6, 9.4)], [(6.4, 10.2), (6.4, 24.2), (17.6, 24.2), (17.6, 10.2), (6.4, 10.2)], v, v+.5, GOLD)
    prism('smooth', [(9.4, 11.4), (14.6, 11.4), (14, 17.4), (15.2, 17.4), (15.2, 19.6), (13.8, 19.6), (13.8, 18.6), (12.8, 18.6), (12.8, 19.6), (11.2, 19.6), (11.2, 18.6), (10.2, 18.6), (10.2, 19.6), (8.8, 19.6), (8.8, 17.4), (10, 17.4)], v, v+.7, 0, BONE)
    box('smooth', 11.3, 12.7, v+.6, v+.9, 12, 14.6, INK, 0); star(12, v, 22.2, 2.2, .6, GOLDH, 4)
def censer():  # a hanging lantern on its bracket, 10 x 10 x 20
    tube('metal', [(5, .3, 19), (5, 4, 19.6), (5, 5.2, 18.2)], .4, 6, IRON); box('metal', 3.6, 6.4, 0, .6, 16.4, 20, IRON, .2)
    for k in range(4):  # its chain: links turned in and out of each other, from the arm to the cap
        with at(tr(5, 5.2, 17.7-k*1.22), rot('z', (k % 2)*math.pi/2)): hoop('metal', 0, 0, 0, .72, .2, GOLD, 10, 5)
    lathe('metal', [(.4, 13.8), (1.4, 13.4), (3.8, 11.4), (3.6, 10.8)], 8, (5, 5.2, 0), GOLD)
    with ext(e=.62): lathe('smooth', [(2.6, 5), (2.9, 8), (2.6, 10.8)], 8, (5, 5.2, 0), '#ffb050', jit=0)
    for k in range(8):
        a = k*math.pi/4; tube('metal', [(5+2.9*math.cos(a), 5.2+2.9*math.sin(a), 4.8), (5+3.2*math.cos(a), 5.2+3.2*math.sin(a), 8), (5+2.9*math.cos(a), 5.2+2.9*math.sin(a), 11)], .25, 4, GOLDD, smooth=False)
    lathe('metal', [(.3, 2), (1.4, 2.6), (1, 3.6), (3.4, 4.4), (3.4, 5.2), (2.4, 5.4)], 8, (5, 5.2, 0), GOLD)

def honours():  # the Roll of Laurels: an arched oak tablet, its four fields left for the marks
    top = [(36-36*math.cos(math.pi*i/20), 89+7*math.sin(math.pi*i/20)) for i in range(21)]
    prism('wood', [(0, 0)] + top + [(72, 0)], 0, 2.4, .4, OAK)
    for u in np.linspace(9, 63, 7): box('wood', u-.15, u+.15, 2.3, 2.5, 3, 92, OAKD, 0)
    tube('metal', [(2, 3, 2)] + [(36+(x-36)*.945, 3, z-2.2) for x, z in top] + [(70, 3, 2)], .8, 6, GOLD, smooth=False)
    box('metal', 2, 70, 2.2, 3.4, 1.2, 2.8, GOLD, .3)
    box('metal', 11, 61, 2.3, 3, 78, 89.4, VIOD, .3)
    ring('metal', [(10, 77), (10, 90.4), (62, 90.4), (62, 77), (10, 77)], [(11.2, 78.2), (11.2, 89.2), (60.8, 89.2), (60.8, 78.2), (11.2, 78.2)], 2.4, 3.6, GOLD)
    for u in (5, 67): star(u, 2.6, 83.6, 3, .8, GOLD)
    for k in range(4):
        z = 96-(11.5+8.5*k)*2; box('wood', 19, 68, 2.3, 2.9, z-14.6, z+.6, DARK, .3)
        ring('wood', [(18.2, z-15.4), (18.2, z+1.4), (68.8, z+1.4), (68.8, z-15.4), (18.2, z-15.4)], [(19, z-14.6), (19, z+.6), (68, z+.6), (68, z-14.6), (19, z-14.6)], 2.4, 3.3, OAKL)
    z = [96-(11.5+8.5*k)*2-7 for k in range(4)]
    crystal(12, 3.6, z[0]-5.6, 11, 3, VIO, .45); hoop('metal', 12, 3, z[0], 5.4, .5, GOLD)
    for s in (-1, 1):
        box('metal', 7.6, 16.4, 2.4, 5, z[1]+s*5.4-.6, z[1]+s*5.4+.6, GOLD, .3)
        with ext(e=.4): lathe('smooth', [(.5, 0), (3, s*3.6), (2.8, s*4.8)], 12, (12, 3.8, z[1]), TEAL)
    for x in (8.4, 15.6): box('metal', x-.35, x+.35, 3.4, 4.2, z[1]-5, z[1]+5, GOLDD, 0)
    tube('smooth', [(9, 3.4, z[2]-5), (11.6, 3.8, z[2]), (16, 4, z[2]+5.4)], .35, 6, BONE)
    prism('smooth', [(10.6, z[2]-1.6), (13, z[2]+3.6), (16.4, z[2]+6), (14.8, z[2]+1), (12.4, z[2]-1.2)], 2.8, 3.5, 0, BONE, 0)
    star(12, 2.8, z[3], 5.6, 1.4, GOLDH, 5, .2, .44)

def window():  # round-headed, leaded, in moulded stone: it covers the hall's pointed pane (ui/hd/air.js) outside its own opening
    S, R = 70, 14
    def head(r, z0, n=16): return [(18-r, z0)] + [(18-r*math.cos(math.pi*i/n), S+r*math.sin(math.pi*i/n)) for i in range(n+1)] + [(18+r, z0)]
    inner = head(R, 7); out = [(0, 0)]
    for x, z in inner[1:-1]:  # the wall face round the opening: each point thrown out to the square
        dx, dz = x-18, z-S; k = min(18/abs(dx) if abs(dx) > 1e-6 else 1e9, 25/dz if dz > 1e-6 else 1e9); out.append((18+dx*k, S+dz*k))
    out.append((36, 0))
    ring('stone', out, inner, 0, 2.4, STONE); box('stone', 4, 32, .2, 2.4, 2, 7.2, STONE, .3)
    ring('stone', head(R+2.6, 6), head(R, 7), 2.2, 4, STONEL)
    for i in range(1, 16, 2):  # the voussoirs
        a = math.pi*i/16; ball('stone', 18-(R+1.4)*math.cos(a), 4, S+(R+1.4)*math.sin(a), .5, STONE, 6, 4)
    ring('stone', head(R+4.4, 6), head(R+2.6, 6), 2.2, 3.2, STONED)
    for s in (-1, 1):
        x = 18+s*(R+1.3); box('stone', x-2.4, x+2.4, 2, 5, S-1.6, S+.6, STONEL, .45); box('stone', x-2.2, x+2.2, 2, 4.6, 6, 9, STONEL, .45)
    prism('stone', [(15.4, 82.6), (20.6, 82.6), (22.4, 92), (13.6, 92)], 2, 5, .5, STONEL); star(18, 5, 87.6, 2.6, .5, GOLD)
    box('stone', -1.6, 37.6, 0, 6.2, 2.4, 5.6, STONEL, .6); box('stone', .4, 35.6, 0, 4.6, -1.6, 2.4, STONED, .5)
    # the leading: diamond quarries, an iron mullion and two saddle bars
    inside = lambda x, z: 4.2 <= x <= 31.8 and 7 <= z and (z <= S or (x-18)**2+(z-S)**2 <= (R-.3)**2)
    for k in (-1.7, 1.7):
        for c in range(-60, 150, 9):
            P = [(x, k*x+c) for x in np.linspace(4.2, 31.8, 140) if inside(x, k*x+c)]
            if len(P) > 1: tube('metal', [(P[0][0], 1.2, P[0][1]), (P[-1][0], 1.2, P[-1][1])], .22, 4, INK, smooth=False)
    box('metal', 17.6, 18.4, 1, 1.9, 7, 83.6, INK, 0)
    for z in (34, S): box('metal', 4.2, 31.8, 1, 1.8, z-.35, z+.35, INK, 0)
    tube('metal', [(18-R*math.cos(math.pi*i/20), 1.4, S+R*math.sin(math.pi*i/20)) for i in range(21)], .4, 5, INK)
    candlestick(31, 4.2, 5.6, 5, 1.7, .65); tome(8, 4.2, 5.6, 6, 3.6, 1.6, .1, '#4a2a6a'); potion(8.6, 4, 7.2, 3.6, 1.1, TEAL)

def pilaster():  # a stone half-column carrying the oak beam, 14 x 8 x 124
    box('stone', .4, 13.6, 0, 7.6, 0, 5, STONED, .7); box('stone', 1.4, 12.6, 0, 6.6, 5, 9, STONEL, .6)
    with at(tr(7, 3.2, 0), sc(1, .55, 1)):
        lathe('stone', [(5, 9), (5.2, 10.4), (4.2, 11.6), (4, 12), (3.8, 104), (4.2, 106), (5.2, 108), (5.6, 110)], 20, (0, 0, 0), STONE)
        for z in (38, 72): lathe('stone', [(3.9, 0), (4.5, .8), (4.5, 1.8), (3.9, 2.6)], 20, (0, 0, z), STONEL)
    box('stone', .8, 13.2, 0, 7.6, 110, 114, STONEL, .7); box('stone', 1.8, 12.2, 0, 6, 114, 116.4, STONE, .4)
    prism('wood', [(2, 116.4), (12, 116.4), (12.6, 124), (1.4, 124)], 0, 7, .5, OAK)
    box('metal', 1.6, 12.4, 6.9, 7.4, 119, 120.4, IRON, .2); ball('metal', 7, 7.3, 119.7, .9, GOLD, 8, 5)
    crystal(7, 5.4, 44, 9, 2, VIO, .45); lathe('metal', [(.4, 0), (2.4, 2.4), (2.6, 3.2)], 10, (7, 5.4, 41.6), GOLD)

def gate():  # the rune arch round the oak doors, 64 x 20 x 60; its opening 32 wide, round from z 30
    c = 32
    for s in (-1, 1):
        x = c+s*22.4; box('stone', x-7.6, x+7.6, 0, 16, 0, 5, STONED, .8)
        for k in range(4): box('stone', x-6+.0, x+6, 1, 13+.3*(k % 2), 5+k*6.25, 5+(k+1)*6.25-.25, STONE if k % 2 else '#34385a', .6)
        box('stone', x-7.2, x+7.2, .4, 15, 30, 33, STONEL, .6)
        for z in (7.6, 14, 20.2): rune(x, 13.2, z, 2.6, TEAL, .5)
        turned_x = c+s*17.4; lathe('stone', [(1.8, 0), (1.4, 1.4), (1.35, 23), (1.9, 25)], 12, (turned_x, 13, 5), STONEL)
    n = 9
    for k in range(n):
        a0 = math.pi*k/n+.008; a1 = math.pi*(k+1)/n-.008; o = 27.6+(.8 if k == n//2 else 0)
        P = [(c-r*math.cos(a), 30+r*math.sin(a)) for r, a in ((16, a0), (o, a0), (o, (a0+a1)/2), (o, a1), (16, a1), (16, (a0+a1)/2))]
        P[0], P[4] = P[0], P[4]; prism('stone', P, 1, 13.6+.4*(k % 2), .5, STONE if k % 2 else '#34385a')
        am = (a0+a1)/2
        if k != n//2: rune(c-21.6*math.cos(am), 14, 30+21.6*math.sin(am)-1.8, 2.4, TEAL if k % 2 else VIOH, .5)
    tube('metal', [(c-16.6*math.cos(math.pi*i/20), 13.8, 30+16.6*math.sin(math.pi*i/20)) for i in range(21)], .7, 6, GOLD, smooth=False)
    prism('stone', [(c-4, 47), (c+4, 47), (c+5.2, 59), (c-5.2, 59)], 1, 16, .7, STONEL)
    flat('metal', c, 16.4, 50.6, 2.6, .5, GOLD, 12, 5); crystal(c, 16.8, 49.2, 8.6, 2.2, VIO, .55)
    box('stone', 9, 55, 0, 19.4, 0, 1.6, STONED, .5)
    with ext(e=.55): box('smooth', 17, 47, 17.6, 18.6, 1.55, 1.75, TEAL, 0)
def gate_leaf():  # one oak leaf, 16 x 47, hinged at u 0, its head the arch's
    def top(u): return 30+math.sqrt(max(0, 256-(16-u)**2))
    for k in range(4):
        a, b = k*3.95+.04, (k+1)*3.95-.04
        prism('wood', [(a, 1.6), (b, 1.6), (b, top(b)-.2), ((a+b)/2, top((a+b)/2)-.2), (a, top(a)-.2)], -.8, .8+.12*(k % 2), .2, OAK if k % 2 else '#5c3a22')
    for z in (6, 19, 31):
        prism('metal', [(0, z), (11, z), (13.6, z+1.2), (11, z+2.4), (0, z+2.4)], .7, 1.5, .15, IRON)
        for k in range(4): ball('metal', 1.6+k*2.8, 1.5, z+1.2, .45, GOLDD, 6, 4)
    hoop('metal', 12.4, 1.7, 24, 1.9, .42, GOLD, 16, 5); ball('metal', 12.4, 1.4, 25.9, .8, GOLD, 8, 5)
    with ext(e=.4): star(9, .9, 38.6, 2.4, .4, TEAL, 4, .4, mat='smooth')

def cogitator():  # the orrery wall, 164 x 24 x 98: three scrying mirrors over the rune counter
    box('wood', 0, 164, 0, 22, 0, 3.4, NAVYD, .6)
    box('wood', 24, 140, .4, 17, 3.4, 26, '#242a4c', .5)
    box('wood', 23, 141, .4, 21, 26, 29, OAK, .6); box('metal', 23, 141, 20.8, 21.3, 26.6, 28.2, GOLD, .2)
    for k in range(3):  # the drawers, each with its sigil
        u = 27+k*37.4; box('wood', u, u+35, 16.6, 18, 5.6, 23.4, NAVYD, .4)
        ring('metal', [(u+1.6, 7.2), (u+1.6, 21.8), (u+33.4, 21.8), (u+33.4, 7.2), (u+1.6, 7.2)], [(u+2.4, 8), (u+2.4, 21), (u+32.6, 21), (u+32.6, 8), (u+2.4, 8)], 17.8, 18.5, GOLDD)
        with ext(e=.45): hoop('smooth', u+17.5, 18.4, 14.5, 4.8, .55, VIO, 26, 6)
        star(u+17.5, 18, 14.5, 3, .6, TEAL, 4, .5, mat='smooth')
        for d in (-11, -7.4, 7.4, 11): rune(u+17.5+d, 18, 12.6, 2.6, TEAL, .45)
        cyl('metal', (u+17.5, 19, 7.4+1.2), .9, 1.4, 10, .2, GOLD, 'v')
    box('wood', 24, 140, .2, 8, 29, 78, NAVY, .4)  # the starred board
    pts = [(30, 34), (35, 41), (33, 47), (40, 44), (62, 33), (66, 38), (98, 34), (103, 31), (100, 40), (126, 35), (132, 42), (129, 48), (135, 33), (45, 33), (118, 33)]
    for u, z in pts: star(u, 8, z, 1.2, .5, GOLDH if u % 3 else TEALH, 4, .45)
    for a, b in ((0, 1), (1, 2), (1, 3), (4, 5), (6, 7), (6, 8), (9, 10), (10, 11), (9, 12)): stroke(*pts[a], *pts[b], 8, .22, '#8a92c0', 0, .25)
    for cu, w, z0, zs in ((46, 27, 44, 64), (82, 34, 33, 68), (118, 27, 44, 64)):
        r = w/2
        def head(r, z0, n=16): return [(cu-r, z0)] + [(cu-r*math.cos(math.pi*i/n), zs+r*math.sin(math.pi*i/n)) for i in range(n+1)] + [(cu+r, z0)]
        o, i = head(r, z0), head(r-2.6, z0+2.6)
        prism('smooth', i, 9, 11, 0, TEALD); ring('metal', o, i, 8, 13, GOLD); ring('metal', head(r-2.4, z0+2.4), head(r-3.4, z0+3.4), 10.8, 12.2, GOLDD)
        with ext(e=.22): quad('screen', [(cu-r+3.2, 11.15, z0+3.2), (cu+r-3.2, 11.15, z0+3.2), (cu+r-3.2, 11.15, zs), (cu-r+3.2, 11.15, zs)], col=TEAL)
        box('wood', cu-r-1, cu+r+1, 8, 14.4, z0-2, z0+.2, OAK, .5); crystal(cu, 13, z0-7.4, 5.4, 1.6, VIO, .5)
        for d in (-r+.6, r-.6): ball('metal', cu+d, 13.4, zs, 1.4, GOLDH, 10, 6)
    for u in (63, 101):  # gilt colonnettes between the mirrors
        lathe('metal', [(2.2, 0), (2.4, 1), (1.5, 1.8), (1.1, 3), (1.25, 16), (1, 34), (1.7, 35), (1.3, 36), (2.3, 38), (2.4, 39.4)], 14, (u, 10, 30), GOLD)
        for z in (42, 56): flat('metal', u, 10, z, 1.35, .35, GOLDD, 14, 5)
        crystal(u, 10, 69.4, 6, 1.4, VIO, .45)
    for cu, top in ((46, 77.5), (82, 85), (118, 77.5)):  # keystones
        if cu != 82: prism('metal', [(cu-1.8, top-3), (cu+1.8, top-3), (cu+2.8, top+1.6), (cu-2.8, top+1.6)], 9, 13.6, .3, GOLD); star(cu, 13.6, top-.6, 1.3, .3, TEALH, 4, .45)
    for k in range(29): box('wood', 25+k*4, 27+k*4, 20.6, 21.8, 24.4, 26, OAKL, .2)  # dentils under the counter
    with ext(e=.55):  # the crescent in the middle mirror, the sparks of the others
        prism('smooth', [(82+6.6*math.cos(a), 70+6.6*math.sin(a)) for a in np.linspace(1.2, 5.1, 14)] + [(83.6+5*math.cos(a), 70.4+5*math.sin(a)) for a in np.linspace(4.7, 1.6, 10)], 11.2, 11.7, 0, TEALH, 0)
    for u, z in ((41, 66), (50, 58), (43, 52), (90, 62), (76, 52), (88, 44), (114, 68), (123, 56), (112, 50)): star(u, 11.2, z, 1, .3, TEALH, 4, .55, mat='smooth')
    for k in range(9): box('metal', 66+k*3.8, 68.6+k*3.8, 14.2, 15, 29.4, 31.8, IRON, .2); ball('smooth', 67.3+k*3.8, 15.2, 30.6, .8, TEAL if k % 2 else VIO, 8, 4)
    for s in (0, 1):  # the two piers with their astrolabes
        u0 = 1 if s == 0 else 141; c = u0+11
        box('wood', u0, u0+22, .6, 19, 3.4, 26, '#2a3052', .7); box('wood', u0+1.4, u0+20.6, .6, 16, 26, 78, '#2a3052', .6)
        box('wood', u0-.6, u0+22.6, .4, 20, 26, 29, OAK, .5); box('wood', u0-.6, u0+22.6, .4, 19, 77, 80.6, OAK, .6); box('metal', u0-.6, u0+22.6, 18.8, 19.3, 78, 79.6, GOLD, .2)
        for k in range(4): rune(c, 18.9 if k < 1 else 18.9, 6+k*4.8, 2.4, TEAL if (k+s) % 2 else VIO, .45)
        for k, z in enumerate((42, 63)):
            cyl('metal', (c, 16.2, z), 8.4, 1, 30, .2, NAVYD, 'v')
            hoop('metal', c, 17, z, 8.6, .8, GOLD, 30, 6); hoop('metal', c, 17.2, z, 5.6, .45, GOLDD, 24, 5); hoop('metal', c, 17.4, z, 2.8, .35, GOLD, 16, 5)
            for j in range(8): a = j*math.pi/4+(.4 if k else 0); stroke(c+2.8*math.cos(a), z+2.8*math.sin(a), c+8*math.cos(a), z+8*math.sin(a), 16.7, .45, GOLDD, 0, .5); ball('metal', c+8.6*math.cos(a), 17.6, z+8.6*math.sin(a), .6, GOLDH, 6, 4)
            with ext(e=.5): ball('smooth', c, 17.4, z, 1.7, VIO if k else TEAL, 10, 6)
        lathe('metal', [(5.6, 0), (6, .8), (3.4, 2), (4.2, 2.8)], 14, (c, 9, 80.6), GOLD)
        crystal(c, 9, 82.8, 14.6, 2.9, TEAL, .5); crystal(c-3.6, 9.6, 82.6, 9, 1.8, TEALH, .45, -.3); crystal(c+3.6, 8.4, 82.6, 10, 1.9, TEAL, .45, .3)
    box('wood', 23, 141, .3, 10, 78, 81, OAK, .6); box('metal', 23, 141, 9.8, 10.4, 78.8, 80.2, GOLD, .2)
    for cu in (46, 118):  # the brass orbs
        lathe('metal', [(3.6, 0), (3.8, .6), (1.2, 1.8), (1, 3.6), (2.6, 4.2), (4, 6.6), (3.6, 9), (1.4, 10.4), (.8, 11), (1.4, 12), (.2, 14)], 16, (cu, 6, 81), GOLD)
        ball('smooth', cu, 10, 87.6, 1.2, VIO, 8, 5)
    hoop('metal', 82, 7, 88, 9, .9, GOLD, 36, 7); hoop('metal', 82, 7.4, 88, 6, .45, GOLDD, 28, 5)  # the astrolabe on top
    with at(tr(82, 7, 88), rot('z', 1.15)): hoop('metal', 0, 0, 0, 7.6, .4, GOLD, 28, 5)
    with at(tr(82, 7, 88), rot('x', 1.2)): flat('metal', 0, 0, 0, 7.4, .4, GOLDH, 28, 5)
    with ext(e=.55): ball('smooth', 82, 7, 88, 2.8, TEAL, 16, 10)
    box('metal', 80.6, 83.4, 5.6, 8.4, 80.6, 79.4+.6+1, GOLD, .3)

def mailbox():  # the petitions' cabinet, under its gold dome, 20 x 19 x 32
    box('wood', 1.4, 18.6, 1.4, 18.4, 0, 2.6, NAVYD, .6); box('wood', 2.6, 17.4, 2.6, 16.8, 2.6, 23.4, NAVY, .7)
    box('metal', 2, 18, 2, 17.6, 3, 4.6, GOLD, .4); box('wood', 1.4, 18.6, 1.4, 18.2, 23.4, 25.6, STONEL, .6)
    lathe('metal', [(8.2, 0), (8, 1), (6.6, 3.2), (3.6, 4.8), (.8, 5.4)], 20, (10, 9.7, 25.6), GOLD); knob(10, 9.7, 30.6, .42)
    box('metal', 5, 15, 16.6, 17.4, 17.4, 20, GOLD, .3); box('smooth', 6, 14, 17.3, 17.6, 18.3, 19.1, INK, 0)
    box('parch', 7.4, 12.6, 17.4, 18, 18.6, 18.9, PARCH, 0)
    hoop('metal', 10, 17, 11.6, 3.6, .6, GOLD, 22, 5); star(10, 16.8, 11.6, 3.2, .8, GOLDH, 4); ball('smooth', 10, 17.8, 11.6, .9, VIO, 10, 6)
    for u in (3.6, 16.4):
        for z in (7, 21): ball('metal', u, 16.9, z, .55, GOLD, 6, 4)

def tower_(k):  # wizards' towers on their crags: 100 wide, 1000 to 1275 high, seen from above and afar
    rnd = random.Random(11+k)
    def crag(x, y, r, h, col='#2a2c40'):
        n = 9; V = []; F = []; UV = []
        for i, (q, z) in enumerate(((1.25, 0), (1.0, .34), (.95, .4), (.68, .72), (.6, .78), (.5, 1.0))):
            for j in range(n):
                a = 2*math.pi*j/n+i*.21; w = r*q*(1+rnd.uniform(-.24, .2)); V.append((x+w*math.cos(a), y+w*math.sin(a), z*h*(1+rnd.uniform(-.04, .04) if 0 < i < 5 else 1)))
            if i:
                for j in range(n): a_, b_ = (i-1)*n+j, (i-1)*n+(j+1) % n; F.append((a_, b_, b_+n, a_+n))
        F.append(tuple(5*n+j for j in range(n)))
        for f in F: UV += [(V[t][0]*.01, V[t][2]*.01) for t in f]
        V, F, UV = fix(V, F, UV); add('stone', V, F, UV, col)
    def spire(x, y, z, r, h, roof):
        lathe('stone', [(r*1.15, 0), (r, h*.06), (r*.82, h*.9), (r*1.2, h*.93), (r*1.24, h)], 10, (x, y, z), '#4a4e6c')
        flat('stone', x, y, z+h*.62, r*.9, r*.09, '#5e6386', 10, 4)
        lathe('leather', [(r*1.45, 0), (r*.9, r*.9), (r*.34, r*2.6), (.6, r*4.4)], 10, (x, y, z+h), roof, jit=.06)
        ball('metal', x, y, z+h+r*4.6, r*.16, GOLD, 6, 4)
        for i in range(7):
            a = 1.57+rnd.uniform(-1.3, 1.3); q = rnd.uniform(.14, .86); w = r*(1-.18*q)
            with ext(e=.6): box('smooth', x+w*math.cos(a)-r*.09, x+w*math.cos(a)+r*.09, y+w*math.sin(a)-r*.05, y+w*math.sin(a)+r*.09, z+h*q, z+h*q+r*.55, rnd.choice(['#ffc86a', '#ffc86a', '#6ae8d8', '#c89aff']), 0)
    base = (520, 640, 430)[k]
    crag(0, 0, (42, 36, 46)[k], base)
    crag((-30, 28, -26)[k], 8, 18, base*.66, '#222436')
    T, Rr, roof = [(440, 17, '#4a2a7a'), (420, 13, '#2a3a6a'), (500, 19, '#5a2a6a')][k]
    spire(0, 0, base-4, Rr, T, roof)
    for s, d, f, q in ((-1, 1.2, .55, .5), (1, 1.15, .38, .42)):
        x = s*Rr*d*1.3; spire(x, 4, base-6, Rr*q, T*f, roof)
    spire((-30, 28, -26)[k], 8, base*.66-4, 8, 130, '#4a2a7a')
    tube('stone', [((-30, 28, -26)[k]*.7, 8, base*.74), (0, 6, base*.84)], 3.4, 6, '#3a3e58', smooth=False)
def tower(k):  # at a fifth of its size: a coordinate holds 255 at most
    with at(np.diag([.2, .2, .2, 1.])): tower_(k)

MODELS = {  # name: (function, triangles near and far)
    'desk': (desk, (3000, 480)), 'lectern': (lambda: desk(True), (2100, 380)), 'console': (console, (1300, 220)), 'roomcog': (roomcog, (1700, 260)),
    'SHELF': (shelf, (2900, 500)), 'SHELF_B': (lambda: shelf(True), (2900, 500)), 'SHELF_ARCHIVE': (archive, (3400, 560)), 'PAPER_STACK': (paper_stack, (600, 120)),
    'SCROLL_PILE': (scroll_pile, (1200, 220)), 'BOOKS': (books, (600, 120)), 'LOOSE_A': (loose_a, (130, 30)), 'LOOSE_B': (loose_b, (130, 30)), 'CRATE': (crate, (900, 180)),
    'CANDLES': (candles, (1050, 280)), 'BRAZIER': (brazier, (1300, 240)), 'RECAFF': (recaff, (1600, 280)), 'BENCH': (bench, (300, 80)), 'TABLE': (table, (1400, 240)),
    'LORD_DESK': (lord_desk, (3600, 560)), 'SEAL': (sealprop, (220, 60)), 'THRONE': (throne, (2700, 400)), 'COG_MECH': (cog_mech, (2000, 300)),
    'HANGING': (hanging, (1500, 250)), 'HANGING_B': (lambda: hanging(True), (1500, 250)), 'BANNER': (banner, (1400, 200)), 'CENSER': (censer, (800, 140)),
    'HONOURS': (honours, (1600, 280)), 'WINDOW': (window, (2000, 350)), 'GATE': (gate, (3000, 450)), 'LEAF': (gate_leaf, (600, 110)), 'COGITATOR': (cogitator, (6600, 1100)),
    'PILASTER': (pilaster, (900, 160)), 'MAILBOX': (mailbox, (1200, 200)),
    'TOWER_0': (lambda: tower(0), (750, 250)), 'TOWER_1': (lambda: tower(1), (750, 250)), 'TOWER_2': (lambda: tower(2), (750, 250)),
}
MODELS.update(PEOPLE)
def archive_far():  # the case and a block of scrolls in each hole: decimation would tear the near one
    case(32, 6, 40, [2.4, 11.6, 20.8, 30])
    for z in (2.4, 11.6, 20.8, 30):
        for a in (2, 12, 22): box('parch', a, a+7.6, 1, 5.2, z, z+4, PARCHD, 0)
def desk_far(lectern=False):
    W = 44 if lectern else 64; T = 21
    box('wood', 0, W, 0, 24, T-1.6, T, OAK, 0); box('wood', 1.2, W-1.2, 1.2, 22.8, T-4, T-1.6, OAKD, 0)
    for u in (3.4, W-3.4):
        for v in (3.4, 20.6): box('wood', u-1.7, u+1.7, v-1.7, v+1.7, 0, T-4, OAK, 0)
        box('wood', u-.8, u+.8, 5.2, 18.8, 3, 4.6, OAKD, 0)
    box('wood', 6, W-6, 1.6, 2.4, 11, T-4, OAKD, 0)
    c = 16 if lectern else 24; hw = 9 if lectern else 10.5
    box('wood', c-1, c+1, 5, 6.2, T, T+9, OAKD, 0)
    with at(tr(c, 9, T+1.2), rot('x', .24)):
        box('leather', -hw-.6, hw+.6, -1.4, -.5, 0, 12.6, '#4a2a6a', 0)
        for a in (-hw, .15): box('parch', a, a+hw-.15, -.5, .3, .5, 12, PARCH, 0)
        with ext(e=.5): box('smooth', hw/2-2, hw/2+2, .3, .5, 5.4, 9.4, TEAL, 0)
    x = c+hw+4.4
    box('smooth', x+.4, x+2.8, 5.4, 7.8, T, T+5.4, VIO, 0)
    k = W-(9 if lectern else 12)
    box('metal', k-2.6, k+2.6, 8.4, 13.6, T, T+1, GOLD, 0); box('smooth', k-.95, k+.95, 10, 11.9, T+1, T+10.4, BONE, 0)
    with ext(e=.9): box('smooth', k-.4, k+.4, 10.5, 11.3, T+10.4, T+12.6, '#ffb862', 0)
    if not lectern: box('cloth', 3, 11, 5.8, 12.2, T, T+5, '#2a3a6a', 0)

def shelf_far(b=False):
    rows = [2.4, 15, 27.6] if not b else [2.4, 14, 28]
    box('wood', .3, 63.7, 0, .8, 0, 40.6, DARK, 0)
    box('wood', 0, 64, .3, 9.4, 0, 2.4, OAK, 0); box('wood', 0, 64, .3, 9.4, 39.6, 41.6, OAK, 0)
    for u in (0, 21, 42, 62.4): box('wood', u, u+1.5, .5, 9, 2.4, 39.6, OAK, 0)
    cols = ['#4a2a6a', '#2a5a4a', '#6a2430', '#2a3a6a', TEAL, '#ff8a40', GOLDH, VIO]
    for i, z in enumerate(rows):
        if i: box('wood', 1.6, 62.4, .6, 8.6, z-1, z, OAKL, 0)
        hm = (rows[i+1]-1 if i < 2 else 39.6)-z-.6
        for j, (a, c) in enumerate(((1.8, 21), (22.6, 42), (43.6, 62))):
            u = a
            for k in range(3):
                w = (c-a)/3; n = (i*5+j*3+k*(3 if b else 1)) % 8; h = hm*(.9, .7, .8)[(i+j+k) % 3]
                if n < 4: box('leather', u+.2, u+w-.2, 1.6, 7.2, z, z+h, cols[n], 0)
                else:
                    with ext(e=.22): box('smooth', u+w*.3, u+w*.7, 4.4, 6.8, z, z+h*.7, cols[n], 0)
                u += w

def gem(mat, u, v, z, r, col, n=4):  # a flat stone on a front
    prism(mat, [(u+r*math.sin(j*2*math.pi/n), z+r*math.cos(j*2*math.pi/n)) for j in range(n)], v, v+.6, 0, col, 0)
def cogitator_far():
    box('wood', 0, 164, 0, 22, 0, 3.4, NAVYD, 0); box('wood', 24, 140, .4, 17, 3.4, 26, '#242a4c', 0)
    box('wood', 23, 141, .4, 21, 26, 29, OAK, 0); box('wood', 24, 140, .2, 8, 29, 78, NAVY, 0); box('wood', 23, 141, .3, 10, 78, 81, OAK, 0)
    for k in range(3):
        u = 27+k*37.4; box('wood', u, u+35, 16.6, 18, 5.6, 23.4, NAVYD, 0)
        with ext(e=.45): gem('smooth', u+17.5, 18, 14.5, 5, VIO, 6)
    for cu, w, z0, zs in ((46, 27, 44, 64), (82, 34, 33, 68), (118, 27, 44, 64)):
        r = w/2
        def head(r, z0): return [(cu-r, z0)] + [(cu-r*math.cos(math.pi*i/6), zs+r*math.sin(math.pi*i/6)) for i in range(7)] + [(cu+r, z0)]
        prism('metal', head(r, z0), 8, 10.6, 0, GOLD)
        with ext(e=.22): prism('smooth', head(r-2.6, z0+2.6), 10.6, 11.2, 0, TEALD, 0)
        h = r-3.2
        with ext(e=.22): quad('screen', [(cu-h, 11.35, z0+3.2), (cu+h, 11.35, z0+3.2), (cu+h, 11.35, zs), (cu-h, 11.35, zs)], col=TEAL)
        box('wood', cu-r-1, cu+r+1, 8, 14.4, z0-2, z0+.2, OAK, 0)
    with ext(e=.55):
        O = [(82+6.6*math.cos(a), 70+6.6*math.sin(a)) for a in np.linspace(1.2, 5.1, 7)]; I = [(83.6+5*math.cos(a), 70.4+5*math.sin(a)) for a in np.linspace(1.6, 4.7, 7)]
        for k in range(6): prism('smooth', [O[k], O[k+1], I[k+1], I[k]], 11.2, 11.7, 0, TEALH, 0)
    for s in (0, 1):
        u0 = 1 if s == 0 else 141; c = u0+11
        box('wood', u0, u0+22, .6, 19, 3.4, 26, '#2a3052', 0); box('wood', u0+1.4, u0+20.6, .6, 16, 26, 78, '#2a3052', 0)
        box('wood', u0-.6, u0+22.6, .4, 20, 26, 29, OAK, 0); box('wood', u0-.6, u0+22.6, .4, 19, 77, 80.6, OAK, 0)
        for k, z in enumerate((42, 63)):
            gem('metal', c, 16.2, z, 9, GOLD, 8)
            with ext(e=.5): gem('smooth', c, 16.8, z, 3, VIO if k else TEAL)
        crystal(c, 9, 80.6, 16.8, 2.9, TEAL, .5)
    for cu in (46, 118): gem('metal', cu, 6, 87, 5, GOLD)
    gem('metal', 82, 6.4, 88, 9.6, GOLD, 8)
    with ext(e=.55): gem('smooth', 82, 7, 88, 4, TEAL)

def throne_far():  # unbevelled and whole: decimation tears the carving, the arms and the finials
    c = 20
    box('wood', 3, 37, 1, 23.4, 0, 2.4, OAKD, 0)
    for u in (7, 33):
        for v in (5, 19.6): box('wood', u-1.7, u+1.7, v-1.7, v+1.7, 2.4, 9, OAK, 0)
    box('wood', 5, 35, 3, 21.6, 9, 11.2, OAK, 0); box('cloth', 8, 32, 5.4, 21.4, 11, 13, '#5a3aa0', 0)
    def crest(w, top): return [(c-w/2, 9), (c-w/2, top-6), (c-w/4, top-3), (c, top), (c+w/4, top-3), (c+w/2, top-6), (c+w/2, 9)]
    prism('wood', crest(25, 38), 2, 4.6, 0, OAK); prism('leather', crest(17, 33.6), 4.4, 5.4, 0, '#3e2448')
    gem('metal', c, 5.2, 25.6, 4.6, GOLD)
    for u in (6, 34):
        box('wood', u-1.7, u+1.7, 2, 5.4, 9, 33.4, OAKD, 0); crystal(u, 3.7, 33, 6.6, 1.7, VIO)
        box('wood', u-1.6, u+1.6, 4, 21.6, 17, 19.4, OAK, 0); box('wood', u-1.3, u+1.3, 17.6, 20.4, 11, 17, OAKL, 0)

FAR = {'scribe': scribe_far, 'scribe_sit': scribe_sit_far, 'MAGOS': magos_far, 'THRONE': throne_far, 'SHELF_ARCHIVE': archive_far, 'desk': desk_far, 'lectern': lambda: desk_far(True), 'COGITATOR': cogitator_far, 'SHELF': shelf_far, 'SHELF_B': lambda: shelf_far(True)}
