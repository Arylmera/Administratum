# Orbital Station: a flight deck. White modules, orange and blue lines, cyan screens; the people in orbital_people.py.
import math, random
from kit import *
from orbital_people import PEOPLE

WHITE, SHADE, GREY, MID, DARK, INK = '#d8dce2', '#c0c4ce', '#a8aeb8', '#5a5e68', '#2e3038', '#141822'
ORANGE, ORANGE2, BLUE, SKY, NAVY, DEEP = '#ff7a1a', '#b85a10', '#2a5ab8', '#6a9ae0', '#16284e', '#0a1430'
CYAN, ICE, GREEN, RED, LAND = '#5ad8ff', '#eaffff', '#3aa060', '#e0402a', '#3a8a48'
R = random.Random(7)
LOW = False  # the far shape, drawn by hand (FAR): no bevels, no small parts (thinning tears a beveled box)
_tube = tube
def tube(*a, **k):  # cables and straps: not drawn far
    if not LOW: _tube(*a, **k)
def low(fn):
    def far():
        global LOW
        LOW = True
        try: fn()
        finally: LOW = False
    return far

def B(u0, u1, v0, v1, z0, z1, col=WHITE, bev=.35, mat='smooth', **k):
    if min(u1 - u0, v1 - v0, z1 - z0) < .9: bev = 0  # too thin to show a bevel: 12 triangles, not 44
    if LOW:
        a, b, c = sorted((u1 - u0, v1 - v0, z1 - z0)); bev = 0
        if b < 1.6 and c < 30 or c < 6: return
    box(mat, u0, u1, v0, v1, z0, z1, col, bev, jit=.015, **k)
def M(u0, u1, v0, v1, z0, z1, col=GREY, bev=.25, **k): B(u0, u1, v0, v1, z0, z1, col, bev, 'metal', **k)
def C(u, v, z, r, h, col=GREY, ax=None, mat='metal', seg=12, bev=.2):
    if LOW:
        if r < 2: return
        seg, bev = 8, 0
    if r <= 1.6: return lathe(mat, [(r, -h/2), (r, h/2)], 6, (u, v, z), col, ax, .015)  # a knob, a lamp: ten sides are enough
    cyl(mat, (u, v, z), r, h, seg, bev, col, ax, .015)
def glow(u0, u1, v0, v1, z0, z1, col=CYAN, e=.55):
    with ext(e=e): B(u0, u1, v0, v1, z0, z1, col, .1)
def led(u, v, z, col=CYAN, r=.45):  # a lamp on a front
    with ext(e=.6): C(u, v, z, r, .5, col, 'v', 'smooth', 8, .1)
def rr(cx, z0, w, h, r, n=5):  # a rounded rectangle in (u, z), its first point repeated
    P = []
    for (x, z, a) in ((cx + w/2 - r, z0 + r, -90), (cx + w/2 - r, z0 + h - r, 0), (cx - w/2 + r, z0 + h - r, 90), (cx - w/2 + r, z0 + r, 180)):
        P += [(x + r*math.cos(math.radians(a + 90*k/n)), z + r*math.sin(math.radians(a + 90*k/n))) for k in range(n + 1)]
    return P + [P[0]]
def circle(cx, cz, rx, rz=None, n=24): return [(cx + rx*math.cos(2*math.pi*i/n), cz + (rz or rx)*math.sin(2*math.pi*i/n)) for i in range(n + 1)]
def face(u0, u1, z0, z1, v, col=CYAN, k=0, n=1):  # a live screen's glass, facing south
    quad('screen', [(u0, v, z0), (u1, v, z0), (u1, v, z1), (u0, v, z1)], ((k, 0), (k+1, 0), (k+1, n), (k, n)), col)
def dark(u0, u1, z0, z1, v, col=DEEP): B(u0, u1, v - .5, v, z0, z1, col, .1)
def line(P, r, col, e=.55, seg=4):
    if LOW: P, seg = P[::2] + [P[-1]], 3
    with ext(e=e): _tube('smooth', P, r, seg, col, smooth=False)
def monitor(u, v, z, w, h, k=0, col=CYAN):  # its foot's middle at (u, v, z), the screen south
    C(u, v, z + .4, 2.6, .8, MID); C(u, v - .6, z + 2, .7, 3.4, DARK)
    z0 = z + 2.6; prism('smooth', rr(u, z0, w, h, 1.4, 3)[:-1], v - .8, v + .8, .25, WHITE, .015)
    prism('smooth', rr(u, z0 + 1.2, w - 3, h - 3, 1, 2)[:-1], v - 2.2, v - .7, .3, GREY, .015)  # the back's hump
    B(u - w/2 + .9, u + w/2 - .9, v + .5, v + 1, z0 + 1.2, z0 + h - .9, INK, .1); face(u - w/2 + 1.4, u + w/2 - 1.4, z0 + 1.7, z0 + h - 1.4, v + 1.08, col, k)
    B(u - w*.3, u + w*.3, v - 2.5, v - 2.1, z0 + h*.45, z0 + h*.45 + .7, ORANGE, .1)  # the stripe seen from the hall's back
    led(u + w/2 - 1.6, v + .9, z0 + .6, GREEN, .3)
def keys(u0, u1, v0, v1, z, nu, nv):
    B(u0 - .6, u1 + .6, v0 - .6, v1 + .6, z, z + .5, DARK, .15)
    if LOW: return
    du, dv = (u1 - u0)/nu, (v1 - v0)/nv
    for i in range(nu):
        for j in range(nv): B(u0 + i*du + .15, u0 + (i+1)*du - .15, v0 + j*dv + .15, v0 + (j+1)*dv - .15, z + .4, z + .85, ORANGE if (i, j) == (nu-1, 0) else SHADE, .12)
def grate(u0, u1, v0, v1, z=0):  # the foot plate: a dark frame and its bars
    if LOW: return M(u0, u1, v0, v1, z, z + .9, DARK)
    M(u0, u1, v0, v0 + 1.4, z, z + 1.2, MID); M(u0, u1, v1 - 1.4, v1, z, z + 1.2, MID); M(u0, u1, v0 + 1.4, v1 - 1.4, z, z + .3, INK, 0)
    n = max(2, int((u1 - u0) / 3.2))
    for i in range(n + 1): x = u0 + i*(u1 - u0 - 1)/n; M(x, x + 1, v0 + 1.4, v1 - 1.4, z + .2, z + 1, GREY, .15)
def paper(u, v, z, w=5, l=7, rz=0, head=ORANGE):  # a checklist card, lying
    with at(tr(u, v, z), rot('z', rz)):
        B(-w/2, w/2, -l/2, l/2, 0, .3, WHITE, .05, 'parch'); B(-w/2 + .4, w/2 - .4, -l/2 + .5, -l/2 + 1.3, .28, .36, head, 0)
        for k in range(3): B(-w/2 + .5, -w/2 + 1.1, -l/2 + 2.2 + k*1.4, -l/2 + 2.8 + k*1.4, .28, .36, GREEN, 0); B(-w/2 + 1.6, w/2 - .6 - k*.5, -l/2 + 2.3 + k*1.4, -l/2 + 2.7 + k*1.4, .28, .36, MID, 0)
def pouch(u, v, z, col=ORANGE):  # a drink pouch, its straw
    B(u - 1.1, u + 1.1, v - .8, v + .8, z, z + 3.2, SHADE, .7, 'smooth', seg=2); B(u - 1.15, u + 1.15, v - .85, v + .85, z + 1, z + 2.1, col, .2); tube('smooth', [(u, v, z + 3), (u + .2, v, z + 4.4), (u + 1, v + .2, z + 5)], .18, 5, BLUE)

# ---- the workstations
def desk(lectern=False):
    W = 44 if lectern else 64; T = 21
    grate(.5, W - .5, 2, 23)
    for a, b in ((2, 13), (W - 13, W - 2)) if lectern else ((2, 19), (W - 19, W - 2)):  # the two cabinets, their drawers
        B(a, b, 3, 20, 1.2, T - 3, WHITE, 1.1, seg=2)
        M(a + .6, b - .6, 4, 19, 1, 2.6, DARK)
        for z0, z1 in ((4, 9.4), (10.2, 15.6)):
            B(a + 1.2, b - 1.2, 19.8, 20.5, z0, z1, SHADE, .3); M((a+b)/2 - 3, (a+b)/2 + 3, 20.3, 21.1, z1 - 2.1, z1 - 1.1, DARK, .2); B(a + 2, a + 5.6, 20.4, 20.75, z1 - 1.6, z1 - .9, ORANGE if a < W/2 else BLUE, .05)
        x = a if a < W/2 else b - .6
        B(x - .1, x + .7, 6, 17, 6, 12, SHADE, .2)  # a side hatch
    a, b = (13, W - 13) if lectern else (19, W - 19)
    B(a, b, 3, 7, 4, T - 3, SHADE, .5)  # the back panel, its vents and cable
    for k in range(5): M(a + 3, b - 3, 2.6, 3.2, 7 + k*1.8, 7.7 + k*1.8, DARK, .1)
    tube('leather', [(a + 4, 3, 6), (a + 7, 1.6, 3), (a + 12, 2, 1.4)], .6, 6, INK)
    B(1.6, W - 1.6, 2.6, 21.4, T - 3.2, T - 2.4, BLUE, .2); B(1.6, W - 1.6, 2.5, 21.5, T - 4, T - 3.2, NAVY, .2)
    B(0, W, 1, 23.4, T - 2.4, T - .9, WHITE, .6, seg=2); B(.4, W - .4, 22.9, 23.6, T - 2.1, T - 1.3, ORANGE, .15); M(.8, W - .8, 1.8, 22.6, T - 1, T - .6, GREY, .1)
    B(1, W - 1, 2, 22.4, T - .7, T, SHADE, .15)
    keys(15 if not lectern else 9, 33 if not lectern else 27, 16.4, 21.4, T, 11 if not lectern else 10, 4)
    if lectern:
        monitor(17, 8, T, 19, 13, 1)
        B(30, 42, 4, 13, T, T + 3, GREY, .8); face(31, 41, T + .8, T + 2.4, 13.05)
        C(36, 8.5, T + 3.4, 2.6, .8, WHITE); C(36, 8.5, T + 6, .35, 6, GREY); led(36, 8.8, T + 9.2, ORANGE, .8)
        paper(36, 18, T, rz=.25); pouch(4.5, 8, T)
        return
    monitor(23, 8, T, 23, 15.5, 0)
    with at(tr(46, 7.5, T), rot('z', -.16)):  # the instrument panel
        B(-9, 9, -4, 3.4, 0, 10, SHADE, 1.4, seg=2); B(-8, 8, 3.2, 3.9, 1, 9, DARK, .2)
        for k in range(4): B(-6.6, -.6, -4.25, -3.9, 1.8 + k*1.1, 2.3 + k*1.1, DARK, 0)
        for i in range(3): LOW or lathe('metal', [(.7, -.4), (.7, .4)], 10, (2 + i*2.4, -4.2, 3), MID, 'v', .015)
        tube('leather', [(4.4, -4.3, 3), (6, -5, 1), (8.4, -4, .5)], .4, 5, INK)
        face(-7.2, -.6, 4.4, 8.2, 3.98, GREEN, 2)
        for i in range(3):
            for j in range(2): LOW or lathe('smooth', [(.8, -.35), (.8, .35)], 10, (2 + i*2.4, 4.1, 3 + j*3.2), SHADE, 'v', .015); B(1.85 + i*2.4, 2.15 + i*2.4, 4.4, 4.55, 3 + j*3.2, 3.8 + j*3.2, INK, 0)
        for i, c in enumerate((GREEN, GREEN, CYAN, ORANGE, RED)): led(-6.6 + i*1.6, 3.9, 2.4, c, .4)
        B(-8.6, 8.6, -4.3, -3.9, 6.4, 7.6, ORANGE, .1)
    C(58, 9, T + .4, 2.2, .8, DARK)  # the desk microphone
    tube('metal', [(58, 9, T + .5), (58.4, 8, T + 7), (57, 11, T + 11), (54.6, 13.6, T + 11.6)], .45, 6, DARK)
    C(54.2, 14, T + 11.6, 1.2, 2.2, MID, 'v', 'metal', 10, .7); led(58, 11.3, T + 1, RED, .4)
    paper(9.5, 17, T, 7, 9, .28); paper(10.6, 8, T, 6, 8, -.2, BLUE); pouch(5, 20, T)
    with at(tr(41, 18, T), rot('z', -.22)): B(-5, 5, -3.6, 3.6, 0, .8, NAVY, .5); quad('screen', [(-4.2, 2.9, .86), (4.2, 2.9, .86), (4.2, -2.9, .86), (-4.2, -2.9, .86)], ((3, 0), (4, 0), (4, 1), (3, 1)), CYAN)
    M(52, 61, 16, 21, T, T + .6, GREY); C(54.5, 18.5, T + 1.6, 1.6, 2.4, WHITE, None, 'smooth'); C(54.5, 18.5, T + 2.2, 1.65, .7, BLUE, None, 'smooth'); B(57.4, 60, 17, 20, T + .6, T + 2.4, ORANGE, .5)
def console():  # an adept's: 28 x 14 x 20
    grate(1, 27, 1, 13)
    B(9, 19, 3.5, 9, 1, 6, WHITE, 1.2, seg=2); M(10.5, 17.5, 4.5, 8, 6, 7.4, DARK)
    B(2, 26, 2, 12, 7, 9.2, WHITE, .8, seg=2); B(2.3, 25.7, 11.6, 12.3, 7.4, 8.4, ORANGE, .15)
    keys(7, 21, 8, 11.2, 9.2, 9, 2)
    for u in (3.4, 22.6): B(u, u + 2, 3, 12.6, 6.8, 10, ORANGE, .5)
    prism('smooth', rr(14, 9.6, 19, 10.2, 1.4, 3)[:-1], 3.4, 5.4, .3, WHITE, .015); prism('smooth', rr(14, 10.8, 14, 7, 1, 2)[:-1], 2.2, 3.5, .3, GREY, .015)
    B(5.4, 22.6, 5.2, 5.7, 10.8, 18.8, INK, .1); face(6, 22, 11.3, 18.3, 5.78, CYAN, 1); B(9, 19, 1.9, 2.3, 14, 14.8, BLUE, .1); led(22.4, 5.6, 10.2, GREEN, .3)
def roomcog():  # a department's computer: 32 x 10 x 24
    grate(0, 32, 0, 10)
    B(1, 31, .6, 8, 1, 21, WHITE, 1.4, seg=2); M(1.6, 30.4, 1, 8.4, 3, 4.4, BLUE, .15)
    B(3, 19, 7.8, 8.5, 9, 19, INK, .3); face(4, 18, 10, 18, 8.6, CYAN, 2)
    for k in range(5): B(21, 29, 7.8, 8.4, 9 + k*1.5, 9.8 + k*1.5, DARK, .1)
    for i, c in enumerate((GREEN, GREEN, CYAN, CYAN, ORANGE)): led(21.6 + i*1.7, 8.3, 18.4, c)
    for i in range(4): C(5 + i*3.6, 8.3, 6.6, 1.1, 1, SHADE, 'v')
    B(1.2, 30.8, 8, 8.4, 20, 20.8, ORANGE, .1)
    M(5, 27, 2, 7, 21, 22.4, GREY, .4); C(8, 4, 23, 1, 2, MID); led(24, 6.6, 22.8, RED, .6)

# ---- storage and clutter
def bag(u, v, z, w, d, h, col=WHITE):  # a soft stowage bag, its straps and tag
    B(u - w/2, u + w/2, v - d/2, v + d/2, z, z + h, col, min(1.8, w*.2), 'cloth', seg=3)
    for x in (u - w*.25, u + w*.25): B(x - .5, x + .5, v - d/2 - .15, v + d/2 + .15, z + .1, z + h - .15, GREY if col != GREY else DARK, .2, 'cloth')
    B(u - w*.14, u + w*.14, v + d/2, v + d/2 + .35, z + h*.45, z + h*.7, ORANGE if col != ORANGE else SHADE, .05, 'parch')
def shelf(b=False):  # an open rack, its cargo bags behind a net: 64 x 10 x 42
    for u in (0, 20.9, 41.8, 62.4):
        M(u, u + 1.6, 0, 1.6, 0, 42, GREY); M(u, u + 1.6, 8, 9.6, 0, 42, GREY)
        for z in range(4, 40, 5): C(u + .8, 9.7, z, .4, .4, INK, 'v', seg=6, bev=.05)
    for z in (1, 20, 40): M(0, 64, 0, 10, z, z + 1.4, SHADE, .4); B(0, 64, 9.6, 10, z + .2, z + 1, BLUE if z == 1 else GREY, .1)
    B(.4, 63.6, 0, .5, 1, 41, MID, .1, 'metal')
    rnd = random.Random(3 if b else 11)
    for z in (2.4, 21.4):
        u = 2.2
        while u < 58:
            w = min(rnd.uniform(8.5, 13), 62 - u); h = rnd.uniform(11, 16.5); col = rnd.choice((WHITE, WHITE, SHADE, BLUE, ORANGE, GREY) if not b else (WHITE, SHADE, BLUE, BLUE, GREY))
            if b and z > 10 and rnd.random() < .4:
                for k in range(3): B(u + .3, u + w - .3, 1.5, 8, z + k*5, z + k*5 + 4.6, WHITE, .7, seg=2); M(u + w/2 - 2, u + w/2 + 2, 7.8, 8.5, z + k*5 + 2.6, z + k*5 + 3.4, DARK, .15); B(u + 1.4, u + 3.4, 7.9, 8.2, z + k*5 + .9, z + k*5 + 2, (ORANGE, BLUE, GREEN)[k], .05)
            else: bag(u + w/2, 4.8, z, w - .6, rnd.uniform(5.4, 7), h, col)
            u += w + .4
        for u0, u1 in ((1.6, 20.9), (22.5, 41.8), (43.4, 62.4)):  # the net
            for k in range(4): tube('cloth', [(u0 + (u1-u0)*k/4, 9.2, z - .4), (u0 + (u1-u0)*(k+1)/4, 9.2, z + 17)], .16, 4, DARK, smooth=False); tube('cloth', [(u0 + (u1-u0)*(k+1)/4, 9.2, z - .4), (u0 + (u1-u0)*k/4, 9.2, z + 17)], .16, 4, DARK, smooth=False)
def binder(u, v, z, l, w, h, col, rz=0):  # lying
    with at(tr(u, v, z), rot('z', rz)):
        B(-l/2, l/2, -w/2, w/2, 0, h, col, .4); B(-l/2 + .6, l/2 + .12, -w/2 + .5, w/2 - .5, .4, h - .4, WHITE, .1, 'parch'); B(-l*.3, l*.3, w/2 - .05, w/2 + .15, h*.25, h*.75, ORANGE if col != ORANGE else NAVY, .05)
def paper_stack():  # 16 x 14 x 24: flight plans and their binders
    z = 0
    for k, (col, h) in enumerate(((BLUE, 3.4), (SHADE, 3), (NAVY, 3.6), (ORANGE, 2.8), (GREY, 3.2), (BLUE, 2.6))):
        binder(8 + R.uniform(-.6, .6), 7 + R.uniform(-.5, .5), z, 11.5, 9.5, h, col, R.uniform(-.14, .14)); z += h + .05
    paper(8, 7, z, 8, 10, .3); tube('smooth', [(5, 4, z + .7), (10.6, 9.6, z + .7)], .35, 6, DARK, smooth=False)
def scroll_pile():  # sample canisters on their sides: 36 x 10 x 14
    def can(u, v, z, col, l=14):  # plain two-ring drums: a thinning tears rounded ones
        def drum(x, r, h, c, mat='smooth'):
            if not (LOW and r < 2): lathe(mat, [(r, -h/2), (r, h/2)], 8, (x, v, z), c, 'u', .015)
        drum(u, 3.6, l, WHITE)
        for x in (u - l/2 + 1.2, u + l/2 - 1.2): drum(x, 3.85, 1.4, GREY, 'metal')
        drum(u - 1, 3.72, 3, col); drum(u + l/2 + .6, 1.3, 1.4, DARK, 'metal'); drum(u + 3.4, 3.68, .8, DARK)
    can(9, 4.6, 3.9, ORANGE); can(26, 5, 3.9, BLUE); can(17.4, 4.8, 10, GREEN, 13)
    for u in (8, 27): M(u, u + 1.6, 1, 9, 0, .8, DARK)
def books():  # manuals in a strapped row: 20 x 14 x 18
    u = 1
    for col, w, h in ((BLUE, 4.2, 15), (SHADE, 4.6, 17.5), (ORANGE, 4, 13.5), (MID, 5, 15.5)):
        B(u, u + w - .2, 2, 12, 0, h, col, .45); B(u + .5, u + w - .7, 1.85, 12.1, .6, h - .5, WHITE, .1, 'parch') if False else None
        for z in (h - 3.6, h - 5.8): B(u + .6, u + w - .8, 11.9, 12.3, z, z + 1.1, WHITE if col != SHADE else NAVY, .05)
        C(u + w/2 - .1, 12.1, 3, .7, .4, INK, 'v'); B(u + .5, u + w - .7, 2.6, 11.4, h - .1, h + .2, WHITE, .05, 'parch')
        u += w
    B(.6, 19.4, 1.7, 12.5, 6, 8, ORANGE, .2, 'cloth'); M(8.4, 11.6, 12.3, 12.9, 5.6, 8.4, GREY)
def loose_a(): paper(5, 6, 0, 6, 8, .2); paper(5, 14, .05, 6, 8, -.35, BLUE)
def loose_b(): paper(4, 6, 0, 5.4, 7.4, -.25, BLUE); paper(4.2, 18, .05, 5.4, 7.4, .3)
def crate():  # a hard cargo case: 28 x 24 x 24
    B(1, 27, 2, 22, .8, 13.6, SHADE, 2, seg=3); B(1, 27, 2, 22, 14.2, 21, WHITE, 2, seg=3); M(1.6, 26.4, 2.6, 21.4, 13.2, 14.6, DARK)
    for u in (4.6, 21.4): M(u, u + 2, 21.8, 22.8, 11, 17, DARK, .3); M(u + .4, u + 1.6, 22.6, 23.2, 12, 14, GREY)
    for u in (.6, 25.4):
        for v in (1.6, 19.4): B(u, u + 2, v, v + 3, 0, 5, DARK, .6); B(u, u + 2, v, v + 3, 17.6, 22, DARK, .6)
    B(9, 19, 21.7, 22.4, 4, 11.6, ORANGE, .2); B(10.6, 17.4, 22.3, 22.55, 8.6, 9.8, WHITE, 0); B(10.6, 15, 22.3, 22.55, 6, 7.2, INK, 0)
    tube('metal', [(9, 12, 21), (10, 12, 23.2), (18, 12, 23.2), (19, 12, 21)], .6, 8, DARK, smooth=False)
    B(1.2, 26.8, 21.9, 22.2, 17, 18.2, GREY, .05)
def candles():  # a floor light bar: 24 x 24 x 18
    C(12, 12, .6, 6, 1.2, DARK, seg=18); C(12, 12, 1.6, 4.4, 1, MID, seg=18); led(12, 17.8, 1, CYAN, .5)
    C(12, 12, 6.4, .9, 10, GREY); C(12, 12, 11.4, 1.6, 1.6, DARK)
    B(3, 21, 10.2, 13.8, 12.4, 16.6, GREY, 1.2, 'metal', seg=2)
    for u in (1.6, 20.4): B(u, u + 2, 9.6, 14.4, 11.8, 17.2, DARK, .6)
    with ext(e=.45): C(12, 13.6, 14.4, 1.5, 17, '#f4f8ff', 'u', 'smooth', 12, .5); C(12, 10.4, 14.4, 1.5, 17, '#f4f8ff', 'u', 'smooth', 12, .5)
    for u in (8, 12, 16): M(u - .25, u + .25, 9.6, 14.4, 12.6, 16.2, GREY, .1)
    B(10.4, 13.6, 10, 14, 16.4, 17.6, ORANGE, .4)
def brazier():  # the air scrubber and heater: 2..16 x 0..14 x 0..26
    for u in (3, 13): B(u, u + 2, 3, 12, 0, 1.6, DARK, .4)
    B(2.6, 15.4, 2, 11.6, 1.4, 19, WHITE, 1.6, seg=3)
    for k in range(6): B(4 + k*1.8, 5 + k*1.8, 11.4, 12, 14.6, 17.6, DARK, .1)
    C(8, 11.6, 8.6, 4.2, .8, DARK, 'v', seg=20); ring('metal', circle(8, 8.6, 4.6, n=20), circle(8, 8.6, 3.6, n=20), 11.4, 12.6, GREY)
    for k in range(5): a = k*math.tau/5; tube('metal', [(8, 12.2, 8.6), (8 + 1.8*math.cos(a), 12.3, 8.6 + 1.8*math.sin(a)), (8 + 3.3*math.cos(a + .7), 12.1, 8.6 + 3.3*math.sin(a + .7))], .5, 5, MID)
    C(8, 12.6, 8.6, 1, .8, GREY, 'v')
    for z, c in ((11, GREEN), (8.6, CYAN)): led(13.8, 11.8, z, c, .55)
    with ext(e=.55): B(12.6, 15, 11.4, 12, 3.4, 6, ORANGE, .2)
    B(2.8, 15.2, 11.3, 11.8, 2.6, 3.2, BLUE, .05)
    M(3.6, 14.4, 3, 10, 19, 20.2, GREY, .5); C(12.6, 5, 22.6, .45, 5.6, GREY); led(12.6, 5.2, 25.3, ORANGE, .6)
def recaff():  # the galley's dispenser: 32 x 16 x 36
    B(1, 31, 1, 13, 0, 3, BLUE, .5); B(1, 31, 12.6, 13.4, 1, 2, SKY, .1)
    B(7, 25, 1, 9, 3, 23, WHITE, 1.4, seg=3)
    B(9.4, 22.6, 8.8, 9.6, 6, 16.4, INK, .4); M(10, 22, 9.4, 13, 5, 6.4, GREY)
    for u in range(11, 22, 2): M(u, u + .8, 9.4, 12.8, 6.3, 6.7, DARK, .1)
    for u in (12.4, 19.6): C(u, 10.6, 15.4, 1, 2.4, GREY); C(u, 10.6, 13.9, .4, 1, DARK)
    C(12.4, 11, 9, 1.8, 4.8, WHITE, None, 'smooth', 14, .6); C(12.4, 11, 9.4, 1.85, 1.6, BLUE, None, 'smooth', 14)
    face(10, 17.6, 18.2, 21.4, 9.1, CYAN, 0); led(20, 9.1, 20.6, GREEN, .6); led(22.4, 9.1, 20.6, ORANGE, .6)
    B(3, 29, 1, 9.6, 23.6, 33, SHADE, 1.6, seg=3); B(5.4, 10.4, 9.4, 10.2, 25.6, 30.6, ORANGE, .8); C(7.9, 10.4, 28.1, 1.4, .6, INK, 'v')
    for u in (13, 15.6, 18.2): B(u, u + 1.4, 9.4, 10, 25.4, 30.6, GREY, .3)
    B(21, 27.6, 9.4, 10, 26.4, 30, INK, .2); face(21.6, 27, 27, 29.4, 10.05, CYAN, 3)
    M(8, 24, 2, 8, 33, 34.6, GREY, .5)
    for u, cols in ((1.2, (ORANGE, GREEN)), (26.4, (BLUE, ORANGE))):
        for k, c in enumerate(cols):
            z = 3 + k*9.6; B(u, u + 4.4, 4, 10, z, z + 8.4, WHITE, 1.4, seg=2); B(u - .1, u + 4.5, 3.9, 10.15, z + 1.4, z + 4, c, .2); C(u + 2.2, 7, z + 8.9, 1.2, 1.2, DARK)
def bench():  # 92 x 9 x 9: the galley's bench, foot restraints under it
    for u in (8, 45, 82):
        M(u - 2, u + 2, 2, 7, 0, 1, DARK); C(u, 4.5, 3.4, 1.1, 5, GREY)
    B(0, 92, .6, 8.4, 5.6, 7, GREY, .5, 'metal')
    for k in range(4):
        B(.6 + k*23, 22.4 + k*23, 1, 8, 6.6, 8.8, NAVY, .9, 'leather', seg=2); B(8 + k*23, 15 + k*23, 8, 8.5, 7.2, 8, ORANGE, .15, 'cloth')
    for u in (20, 34, 57, 71): tube('cloth', [(u, 8.4, 6), (u + 2, 8.8, 2.4), (u + 5, 8.8, 2.4), (u + 7, 8.4, 6)], .5, 5, ORANGE)
def table():  # 92 x 22 x 21: the galley table, trays held on it
    for u in (16, 74):
        M(u - 6, u + 6, 5, 17, 0, 1.4, DARK, .4); C(u, 11, 9.4, 2.4, 17, GREY, seg=16); C(u, 11, 17.4, 3.6, 1.6, MID, seg=16); C(u, 11, 7, 2.6, 1.4, ORANGE, seg=16)
    B(0, 92, 1, 21, 18, 20, WHITE, .9, seg=2); B(.6, 91.4, 20.6, 21.4, 18.5, 19.5, BLUE, .1); B(.6, 91.4, .6, 1.4, 18.5, 19.5, ORANGE, .1)
    for k, u in enumerate((15, 46, 77)):
        B(u - 11, u + 11, 4, 18, 19.9, 20.6, GREY, .4, 'metal')
        for i, c in enumerate((ORANGE, GREEN, SHADE)): B(u - 9.6 + i*5.2, u - 5.4 + i*5.2, 5.4, 10.6, 20.5, 21, DARK, .1); B(u - 9 + i*5.2, u - 6 + i*5.2, 6, 10, 20.7, 21, (c, '#c88a4a', GREEN)[(i + k) % 3], .6)
        C(u + 8, 9, 20.8, 1.5, .5, DARK); C(u + 8, 9, 20.9, 1.1, .3, BLUE, mat='smooth')
        B(u - 9.6, u + 9.6, 13, 14, 20.6, 21, ORANGE, .1, 'cloth')
        for i in range(2): B(u - 6 + i*7, u - 1 + i*7, 15.4, 16.4, 20.5, 21, WHITE, .3)

# ---- the director's post
def lord_desk():  # 88 x 26 x 22, its top at 17.5
    grate(1, 87, 3, 25)
    for a, b in ((2, 24), (32, 56), (64, 86)):
        B(a, b, 6, 22, 1.2, 15, WHITE, 1.6, seg=3); B(a + 1.6, b - 1.6, 21.8, 22.5, 3.4, 12.6, SHADE, .4); M((a+b)/2 - 4, (a+b)/2 + 4, 22.3, 23, 10, 11, DARK, .2)
        for i in range(4): B(a + 4 + i*2.2, a + 5.6 + i*2.2, 22.4, 22.7, 5, 6.2, GREY, .05)
    for a, b in ((24, 32), (56, 64)): B(a, b, 8, 18, 3, 15, DARK, .5); face(a + 1, b - 1, 5, 13, 18.1, CYAN, 1)
    B(1.4, 86.6, 4.6, 23, 13.4, 14.8, BLUE, .2); B(0, 88, 3, 25, 14.6, 17, WHITE, 1, seg=2); B(.6, 87.4, 24.6, 25.4, 15.2, 16.2, ORANGE, .15)
    B(2, 86, 5, 23.4, 16.9, 17.5, SHADE, .15)
    for k, u in enumerate((11, 27, 44, 61, 77)):  # the row of screens, reclined so the hall reads them
        with at(tr(u, 6.6 - abs(k - 2)*.3, 17.5), rot('z', (.2, .1, 0, -.1, -.2)[k])):
            prism('smooth', [(-7.4, 0), (7.4, 0), (7.4, 1), (-7.4, 1)], -2.6, 3.4, .25, MID, .015)
            with at(tr(0, 0, 1.6), rot('x', .72)):
                B(-7.4, 7.4, -.9, .5, -3.6, 3.6, WHITE, .5); B(-6.6, 6.6, .4, .8, -3, 3, INK, 0); face(-6.1, 6.1, -2.6, 2.6, .86, (CYAN, GREEN, CYAN, ORANGE, CYAN)[k], k)
                B(-3, 3, -1.15, -.85, -.5, .5, ORANGE, 0); led(6.6, .7, -3.2, GREEN, .3)
    keys(33, 55, 14, 20, 17.5, 14, 3)
    for u in (8, 70):
        for i in range(4):
            for j in range(2): C(u + i*2.6, 15 + j*3.4, 18, .8, 1.2, (SHADE, ORANGE, SHADE, CYAN)[i], None, 'smooth')
    paper(24, 18, 17.5, 6, 8, .2); paper(64, 19, 17.5, 6, 8, -.3, BLUE); C(84, 10, 18.6, 1.6, 2.4, WHITE, None, 'smooth'); C(84, 10, 19, 1.65, .7, ORANGE, None, 'smooth')
    C(3.6, 12, 18.6, 1.4, 2.2, DARK); led(3.6, 13.5, 18.6, RED, .7)
def throne():  # the command chair: 2..38 x 0..24 x 0..40, its seat at 12
    C(20, 13, .8, 9, 1.6, DARK, seg=24); C(20, 13, 1.9, 6.6, 1, GREY, seg=24); C(20, 13, 5.4, 2.6, 6.4, GREY, seg=16); C(20, 13, 8, 3.6, 1.4, MID, seg=16)
    for u in (13, 27): led(u, 19.4, 1.4, ORANGE, .6)
    B(9, 31, 6, 22, 8.4, 10.4, WHITE, .9, seg=2); B(10.4, 29.6, 7, 21.4, 10.2, 12.4, DARK, 1, 'leather', seg=3); B(9.2, 30.8, 21.7, 22.3, 9, 10, ORANGE, .1)
    B(9, 31, 2, 6.4, 8.6, 34, WHITE, 1.8, seg=3)  # the back's shell
    for k in range(4): B(11 + k*4.6, 15 + k*4.6, 5.8, 8, 13, 33, DARK, 1.3, 'leather', seg=3)
    for u in (9.4, 29.4): B(u, u + 1.2, 6, 7, 12, 33, BLUE, .3)
    B(12, 28, 2.6, 7.4, 33.4, 39.6, DARK, 1.8, 'leather', seg=3); B(11.4, 28.6, 1.6, 3.4, 33, 40, WHITE, .8, seg=2); B(14, 26, 1.3, 1.8, 36.4, 37.8, BLUE, .1)
    B(13, 27, 1.4, 2.1, 14, 30, SHADE, .3); B(14.6, 25.4, 1.1, 1.5, 24, 26, ORANGE, .1)
    for s, u in ((-1, 5.6), (1, 34.4)):
        B(u - 3, u + 3, 8, 22.6, 17, 19.6, WHITE, 1, seg=2); B(u - 2.2, u + 2.2, 9, 17, 19.4, 20.6, DARK, .6, 'leather', seg=2); B(u - 2.4, u + 2.4, 18, 22, 19.4, 20.4, DARK, .4)
        for i, c in enumerate((RED, ORANGE, CYAN)): led_u = u - 1.4 + i*1.4; B(led_u - .5, led_u + .5, 19, 20, 20.3, 20.9, c, .15)
        C(u - .6*s, 21, 21.2, .5, 2, GREY); C(u - .6*s, 21, 22.6, .9, 1.2, ORANGE, None, 'smooth')
        tube('metal', [(u, 12, 17.4), (u - 2*s, 9, 13), (20 + 9*s, 9, 9.6)], .9, 8, MID, smooth=False)
def emblem(cx, cz, r, v0, k=1):  # the mission patch: an orange rim, a navy field, a ship over the world, its orbit
    d = v0
    prism('smooth', circle(cx, cz, r, n=40)[:-1], d, d + .7*k, .15, NAVY, .015)
    ring('smooth', circle(cx, cz, r, n=40), circle(cx, cz, r*.82, n=40), d + .4*k, d + 1.4*k, ORANGE, .015)
    ring('smooth', circle(cx, cz, r*.84, n=40), circle(cx, cz, r*.78, n=40), d + .5*k, d + 1.1*k, WHITE, .015)
    q = r*.74; chord = [(cx + q*math.cos(a), cz + q*math.sin(a)) for a in np.linspace(math.radians(215), math.radians(325), 14)]
    top = [(cx + q*.82*x, cz - q*.57 + q*.17*(1 - x*x)) for x in np.linspace(.92, -.92, 9)]
    prism('smooth', chord + top, d + .6*k, d + 1*k, .05, BLUE, .015)
    for x, z, a, b in ((-.3, -.66, .16, .07), (.1, -.62, .1, .09), (.34, -.7, .14, .05)): prism('smooth', circle(cx + q*x, cz + q*z, q*a, q*b, 8)[:-1], d + .9*k, d + 1.15*k, 0, LAND, .015)
    line([(cx + r*.66*math.cos(a) , d + 1.2*k, cz + r*.24*math.sin(a) + r*.14*math.cos(a)) for a in np.linspace(0, math.tau, 33)], r*.028, CYAN)
    prism('smooth', [(cx - r*.1, cz - r*.2), (cx + r*.1, cz - r*.2), (cx + r*.1, cz + r*.34), (cx, cz + r*.56), (cx - r*.1, cz + r*.34)], d + .8*k, d + 1.8*k, .15, WHITE, .015)
    for s in (-1, 1): prism('smooth', [(cx + s*r*.1, cz + r*.02), (cx + s*r*.22, cz - r*.28), (cx + s*r*.1, cz - r*.2)], d + .9*k, d + 1.5*k, .08, ORANGE, .015)
    C(cx, d + 1.8*k, cz + r*.22, r*.055, .3*k, CYAN, 'v', 'smooth', 10, .05)
    with ext(e=.6): prism('smooth', [(cx - r*.07, cz - r*.21), (cx, cz - r*.42), (cx + r*.07, cz - r*.21)], d + 1*k, d + 1.4*k, .05, '#ffe0c0', .015)
    for x, z in ((-.5, .3), (.46, .42), (-.36, .56), (.58, .1), (-.56, -.14), (.24, .62)): C(cx + r*x, d + .85*k, cz + r*z, r*.025, .2, ICE, 'v', 'smooth', 6, .02)
def cog_mech():  # the mission's patch behind the director: 36 x 3 x 36
    emblem(20, 18, 17.6, .1)
def sealprop():  # a commit's trophy: a small patch on its stand
    B(2.6, 9.4, .4, 2.8, 0, 1.6, DARK, .4); C(6, 1.4, 3, .5, 3, GREY)
    P = [(2, 19), (10, 19), (10, 10), (6, 4), (2, 10)]
    prism('smooth', P, .6, 1.8, .2, ORANGE, .015); prism('smooth', [(3, 18), (9, 18), (9, 10.4), (6, 6), (3, 10.4)], 1.6, 2.2, .08, NAVY, .015)
    prism('smooth', [(3.3, 10.3), (6, 6.4), (8.7, 10.3), (6, 11.6)], 2.1, 2.4, 0, BLUE, .015)
    B(5.6, 6.4, 2.1, 2.5, 13, 16.8, WHITE, 0); B(4.1, 7.9, 2.1, 2.5, 14.5, 15.3, WHITE, 0)

# ---- on the walls
LETTERS = {'L': ('100', '100', '100', '100', '111'), 'E': ('111', '100', '110', '100', '111'), 'O': ('111', '101', '101', '101', '111'), 'I': ('111', '010', '010', '010', '111'), 'S': ('111', '100', '111', '001', '111')}
def word(s, cx, z0, px, v, col=WHITE):  # stitched capitals, facing south
    w = (len(s)*4 - 1)*px; u = cx - w/2
    for c in s:
        for j, row in enumerate(LETTERS[c]):
            a = 0
            while a < 3:
                if row[a] == '1':
                    b = a
                    while b < 3 and row[b] == '1': b += 1
                    B(u + a*px, u + b*px, v - .2, v + .25, z0 + (4-j)*px, z0 + (5-j)*px, col, .05); a = b
                else: a += 1
        u += 4*px
def sheet(u0, u1, z0, z1, v, col, fold=.7, n=12, phase=0):  # a hung cloth: soft vertical folds, deeper toward its foot; -> its front at a height
    def y(u, z): s = (u - u0)/(u1 - u0); return v + fold*math.sin(s*math.tau*2.2 + phase)*min(1, (z1 - z)/(z1 - z0)*1.8)
    nz = 5; V = []; F = []; UV = []
    for j in range(nz + 1):
        z = z0 + (z1 - z0)*j/nz
        for i in range(n + 1): u = u0 + (u1 - u0)*i/n; V.append((u, -y(u, z), z))
    for j in range(nz):
        for i in range(n):
            a = j*(n+1) + i; f = (a, a+1, a+n+2, a+n+1)
            for g in (f, f[::-1]): F.append(g); UV += [(V[k][0]*TILE, V[k][2]*TILE) for k in g]
    add('cloth', V, F, UV, col, .02)
    return y
def hanging(b=False):  # the mission banner: 26 x 100, z from its foot
    C(13, 3, 97.6, .9, 25, GREY, 'u')
    for u in (1.2, 24.8): C(u, 3, 97.6, 1.6, 1.4, ORANGE, 'u', 'smooth'); C(u + (1.6 if u < 13 else -1.6), 1.4, 97.6, .5, 3, DARK, 'v')
    sheet(3, 23, 9, 96.4, 3, NAVY, .55, 11)
    for z0, z1, c, f in ((92, 94.4, ORANGE, .55), (12, 14.4, ORANGE, .55), (45, 46.6, WHITE, .55)): sheet(3, 23, z0, z1, 3 + .32, c, .55*(1 if z0 < 20 else .9), 11)
    emblem(13, 70, 9, 4.1, .8)
    word('SOL' if b else 'LEO', 13, 48.6, 1.55, 4.6)
    for i, c in enumerate((ORANGE, WHITE, SKY, BLUE) if not b else (BLUE, SKY, WHITE, ORANGE)): B(5.6 + i*3.7, 8.8 + i*3.7, 3.7, 4.2, 18, 42, c, .2, 'cloth')
    C(13, 3, 8.6, .8, 22, GREY, 'u'); tube('cloth', [(13, 3, 8), (13, 3.4, 4), (13.4, 3.6, 2)], .5, 5, ORANGE)
def banner():  # the station's poster on its stand: 24 x 30
    B(1, 23, -1, 1.2, 0, 30, GREY, .8, 'metal', seg=2); B(2.6, 21.4, 1, 1.6, 9, 28.4, NAVY, .2)
    for u, z in ((5, 26), (8.6, 24), (19, 26.6), (17, 13), (4.6, 17), (20, 20)): C(u, 1.7, z, .28, .2, ICE, 'v', 'smooth', 6, .02)
    B(10.4, 13.6, 1.6, 3, 16.6, 22.6, WHITE, 1.2, seg=2); C(12, 2.4, 23.4, 1, 1.6, GREY)
    B(3.8, 20.2, 2, 2.4, 19, 19.8, GREY, .1, 'metal')
    for u in (3.8, 7.2, 15.2, 18.6): B(u, u + 1.8, 2.2, 2.8, 15.4, 23.6, ORANGE, .15); B(u + .75, u + 1.05, 2.75, 2.9, 15.6, 23.4, ORANGE2, 0)
    prism('smooth', [(3, 9.4), (21, 9.4), (21, 11), (17, 12.6), (12, 13.2), (7, 12.6), (3, 11)], 1.5, 2, .1, BLUE, .015)
    for x, z, a in ((7, 11, 1.8), (13, 11.8, 2.6), (18, 10.6, 1.4)): prism('smooth', circle(x, z, a, a*.4, 8)[:-1], 1.9, 2.3, 0, LAND, .015)
    B(2.6, 21.4, 1.1, 1.9, 7.4, 8.6, ORANGE, .1); B(3, 21, 1.1, 1.6, 1.4, 6.8, SHADE, .3)
    for u in (4, 6.4, 8.4, 10.6, 13): B(u, u + 1.4, 1.5, 1.9, 2.8, 5.4, INK, .05)
    ring('smooth', circle(18, 4.1, 2.4, n=16), circle(18, 4.1, 1.2, n=16), 1.4, 2.2, BLUE)
def censer():  # a pendant lamp on its rod: 10 x 10 x 2..20
    C(5, 5, 19.2, 2.6, 1.4, GREY); C(5, 5, 14, .6, 10, DARK); C(5, 5, 9.6, 1.4, 1.6, GREY)
    lathe('smooth', [(4.6, 4.4), (4.4, 5.6), (3.4, 7.6), (1.6, 9), (.4, 9.4)], 20, (5, 5, 0), WHITE, jit=.01)
    lathe('metal', [(4.3, 3.6), (4.95, 4), (4.95, 4.6), (4.5, 4.8)], 20, (5, 5, 0), DARK)
    with ext(e=.62): lathe('smooth', [(1.2, 2.2), (3.2, 2.8), (4.1, 4)], 20, (5, 5, 0), '#f4f8ff')
    led(5, 9.2, 7, ORANGE, .5)
def honours():  # the crew's board: 72 x 96, its title and four fields left bare for the app
    B(0, 72, 0, 2.4, 0, 96, SHADE, 1.2, seg=2); ring('metal', rr(36, 0, 72, 96, 6, 5), rr(36, 2.6, 66.8, 90.8, 4.4, 5), 1.8, 4, WHITE)
    for u in (4, 68):
        for z in (4, 92): C(u, 4.1, z, 1.4, .8, MID, 'v', seg=10); C(u, 4.5, z, .5, .4, INK, 'v', seg=6)
    B(9, 63, 2.2, 3.2, 76.4, 90.4, SKY, .6); B(11, 61, 2.6, 3.5, 78, 88.8, BLUE, .3)
    for u in (16, 56): B(u - 4, u + 4, .2, 2.2, 95.4, 96, GREY, .2)
    for k in range(4):
        z = 96 - (11.5 + 8.5*k)*2
        B(19, 68, 2.2, 3, z - 14.6, z + .6, DARK, .4); ring('metal', rr(43.5, z - 15.4, 50.6, 16.8, 1.6, 3), rr(43.5, z - 14.4, 48.8, 14.8, .8, 3), 2.4, 3.5, GREY)
        B(5.4, 17.6, 2.2, 3.1, z - 14, z, WHITE, .8); c = z - 7
        if k == 0:  # a launch
            prism('smooth', [(10.4, c - 3), (12.6, c - 3), (12.6, c + 2), (11.5, c + 4.6), (10.4, c + 2)], 3, 4, .2, SHADE, .015)
            for s in (-1, 1): prism('smooth', [(11.5 + s*1.1, c - .4), (11.5 + s*3, c - 3.4), (11.5 + s*1.1, c - 2.8)], 3.1, 3.7, .1, BLUE, .015)
            prism('smooth', [(10.6, c - 3.2), (11.5, c - 5.6), (12.4, c - 3.2)], 3.1, 3.7, .1, ORANGE, .015)
        elif k == 1:  # a mission clock
            ring('smooth', circle(11.5, c, 4.8, n=20), circle(11.5, c, 3.9, n=20), 3, 3.8, NAVY); B(11.2, 11.8, 3, 3.6, c - .3, c + 3.2, INK, .05); B(11.5, 14, 3, 3.6, c - .3, c + .3, ORANGE, .05)
        elif k == 2:  # a dish
            prism('smooth', [(7.4, c + 1), (8.4, c - 1.6), (11.4, c - 3), (14, c - 2.4)], 3, 4, .2, GREY, .015); tube('metal', [(10.8, 3.6, c - 1), (13.6, 3.8, c + 2.6)], .35, 5, MID, smooth=False); led(13.8, 4, c + 2.8, CYAN, .6); B(10.2, 11.4, 3, 3.6, c - 5.4, c - 2.4, MID, .1); B(8.4, 13.4, 3, 3.6, c - 6, c - 5, MID, .1)
        else:  # a star
            with ext(e=.45): prism('smooth', [(11.5 + (5 if i % 2 == 0 else 1.5)*math.cos(math.pi/2 + i*math.pi/8*2), c + (5 if i % 2 == 0 else 1.5)*math.sin(math.pi/2 + i*math.pi/8*2)) for i in range(8)], 3, 3.8, .1, '#ffe0c0', .015)
        led(65.6, 3.1, z + 1.8, CYAN, .5)
    B(10, 62, 2.3, 2.9, 3.6, 4.8, ORANGE, .1)
def window():  # the porthole's frame, 36 wide, round the app's pane (hall.window: 22 x 14..84)
    ring('metal', rr(18, 7, 33, 84, 12, 7), rr(18, 11, 27, 76, 10, 7), 0, 3.4, SHADE)
    ring('smooth', rr(18, 10.6, 27.6, 76.8, 10.2, 7), rr(18, 15.4, 20.4, 67.2, 8, 7), .4, 4.8, WHITE, .01)
    ring('leather', rr(18, 15.1, 21, 67.8, 8.2, 7), rr(18, 16.2, 18.8, 65.6, 7.2, 7), .8, 3.4, INK)
    for u, z in ((3.6, 30), (3.6, 49), (3.6, 68), (32.4, 30), (32.4, 49), (32.4, 68), (18, 88.6), (18, 9)): C(u, 3.6, z, 1, .8, MID, 'v', seg=8); C(u, 4, z, .4, .4, INK, 'v', seg=6)
    B(13, 23, 2, 5.6, 87.6, 91, GREY, .8, 'metal'); led(18, 5.7, 89.4, CYAN, .5)
    B(8, 28, 0, 5.6, -2.6, 6.4, SHADE, 1, seg=2); B(10, 26, 5.4, 6, -.6, 3.8, ORANGE, .2)
    for u in (12, 15, 18, 21): B(u, u + 1.4, 5.9, 6.2, -.2, 3.4, DARK, 0)
def pilaster():  # a structural rib of the hull: 14 x 8 x 124
    B(0, 14, 0, 8, 0, 6, MID, .8, 'metal'); B(.6, 13.4, 0, 7.2, 6, 8, ORANGE, .2)
    for s, u in ((0, 1.4), (1, 9.4)): B(u, u + 3.2, 0, 6.4, 8, 116, SHADE, 1, seg=2)
    B(4.4, 9.6, 0, 3.4, 8, 116, DARK, .3, 'metal')
    for u in (5.6, 8.4): tube('leather' if u < 7 else 'metal', [(u, 4.2, 6), (u, 4.2, 118)], .8, 8, INK if u < 7 else GREY, smooth=False)
    for z in (22, 50, 78, 104):
        B(.8, 13.2, 0, 7, z, z + 4, WHITE, 1, seg=2); C(3, 7.2, z + 2, .8, .6, MID, 'v', seg=8); C(11, 7.2, z + 2, .8, .6, MID, 'v', seg=8)
    glow(6, 8, 6.6, 7.4, 90, 102, CYAN, .45); B(5.4, 8.6, 5.4, 6.8, 89, 103, DARK, .3)
    B(.4, 13.6, 0, 7.8, 114, 124, WHITE, 1.4, seg=2); B(1.6, 12.4, 7.4, 8, 117, 118.6, BLUE, .1)
def hazard(u0, u1, z0, z1, v0, v1, n):  # slanted orange and black
    d = (u1 - u0)/n; lean = min(d, z1 - z0)
    B(u0, u1 + lean, v0, v1 - .2, z0, z1, INK, .05)
    for i in range(n): x = u0 + i*d; prism('smooth', [(x, z0), (x + d*.55, z0), (x + d*.55 + lean, z1), (x + lean, z1)], v0 + .1, v1, 0, ORANGE, .015)
def gate():  # the airlock: 64 x 20 x 60, its opening 32 wide
    c = 32
    B(3, 61, 0, 17, 0, 1.4, DARK, .4, 'metal')
    for u in range(18, 46, 4): M(u, u + 2, 1, 16.6, 1.2, 1.7, GREY, .15)
    o = [(c - 27, 1), (c - 27, 44), (c - 17, 56), (c + 17, 56), (c + 27, 44), (c + 27, 1)]; i = [(c - 16, 1), (c - 16, 39), (c - 10, 48), (c + 10, 48), (c + 16, 39), (c + 16, 1)]
    for k in range(5): prism('smooth', [o[k], o[k+1], i[k+1], i[k]], 1, 11, .9, WHITE, .015)
    for s in (-1, 1):  # the striped inner lip
        x = c + s*16
        for k in range(10): z = 2 + k*3.7; prism('smooth', [(x, z), (x, z + 3.6), (x + s*2.6, z + 5.4), (x + s*2.6, z + 1.8)][::s], 10.6, 12.4, .1, ORANGE if k % 2 else INK, .015)
    for k in range(8): x = c - 9.6 + k*2.4; prism('smooth', [(x, 48), (x + 2.4, 48), (x + 3.4, 50.6), (x + 1, 50.6)], 10.6, 12.4, .08, ORANGE if k % 2 else INK, .015)
    for s in (-1, 1):
        x = c + s*23
        B(x - 4.6, x + 4.6, 0, 14, 0, 7, GREY, 1.2, 'metal', seg=2); B(x - 3.4, x + 3.4, 10.6, 13, 14, 34, SHADE, .8, seg=2)
        B(x - 2.4, x + 2.4, 12.8, 13.6, 26, 32, INK, .2); face(x - 2, x + 2, 26.4, 31.6, 13.7, CYAN, 1)
        for j, col in enumerate((GREEN, ORANGE, RED)): led(x - 1.8 + j*1.8, 13.1, 23, col, .55)
        with ext(e=.5): B(x - 1, x + 1, 12.6, 13.4, 36, 44, ORANGE, .4)
        tube('metal', [(c + s*25.6, 6, 7), (c + s*28.6, 6, 12), (c + s*28.6, 6, 38), (c + s*26, 6, 43)], 1.2, 10, MID, smooth=False)
    B(c - 9, c + 9, 10, 12.6, 51, 55.4, NAVY, .5); word('LEO', c, 51.7, .62, 12.9)
    for s in (-1, 1): led(c + s*13, 11.8, 52.6, RED, 1.2)
def leaf():  # one leaf of the lock, 16 x 47, hinged at u 0; the two make the round port
    B(0, 15.8, -1, 1, 1.4, 46.6, WHITE, .35)
    for f in (1, -1):
        B(1.4, 13.6, .8*f - .35, .8*f + .35, 17, 20, SHADE, .15); B(1.4, 13.6, .8*f - .35, .8*f + .35, 33.4, 44, SHADE, .15)
    arc = lambda r: [(16 + r*math.cos(a), 26 + r*math.sin(a)) for a in np.linspace(math.pi/2, math.pi*1.5, 17)]
    prism('smooth', arc(5.2)[:], .9, 1.4, 0, DEEP, .015)
    ring('metal', [(min(x, 15.8), z) for x, z in arc(7.4)], [(min(x, 15.8), z) for x, z in arc(5)], .8, 2, GREY)
    for a in (110, 160, 200, 250): C(16 + 6.2*math.cos(math.radians(a)), 2.1, 26 + 6.2*math.sin(math.radians(a)), .5, .4, DARK, 'v', seg=8)
    C(4, 1.5, 36.6, 1.8, 1, MID, 'v'); C(4, 2, 36.6, .8, .6, INK, 'v')
    M(6.4, 12, 1, 2, 11.6, 14, DARK, .4); hazard(0, 12.4, 3.4, 8, .7, 1.45, 4); M(0, 15.8, .7, 1.5, 1.4, 3, GREY)

# ---- the great machine: the flight-control wall
def fan(cx, cz, r, v):
    if LOW: return C(cx, v, cz, r, 1, INK, 'v')
    C(cx, v - .4, cz, r, 1, INK, 'v', seg=24); ring('metal', circle(cx, cz, r + 1.4, n=18), circle(cx, cz, r - .2, n=18), v - .6, v + 1.6, DARK)
    for k in range(7):
        a = k*math.tau/7; P = lambda q, b: (cx + q*math.cos(a + b), cz + q*math.sin(a + b))
        prism('metal', [P(1.6, 0), P(r*.6, -.1), P(r*.9, .15), P(r*.88, .7), P(r*.5, .62)], v + .1, v + .6, .1, MID, .015)
    C(cx, v + .9, cz, 2.2, 1.4, GREY, 'v')
    for q in (r*.45, r*.8): ring('metal', circle(cx, cz, q + .25, n=14), circle(cx, cz, q - .25, n=14), v + 1.2, v + 1.7, GREY)
    for a in (0, math.pi/2): tube('metal', [(cx - r*math.cos(a), v + 1.6, cz - r*math.sin(a)), (cx + r*math.cos(a), v + 1.6, cz + r*math.sin(a))], .35, 5, GREY, smooth=False)
def cogitator():  # 164 x 24 x 98
    grate(2, 162, 10, 24)
    B(26, 138, 0, 7, 0, 92, MID, 1, 'metal'); B(28, 136, 6.6, 7.4, 26, 68, DARK, .2)
    for s, a in ((0, 0), (1, 138)):  # the fan cabinets
        B(a, a + 26, 0, 11, 1, 84, WHITE, 2.2, seg=3); B(a + 1.4, a + 24.6, 10.7, 11.4, 34, 80, SHADE, .5)
        fan(a + 13, 68, 9, 11.6); fan(a + 13, 45, 9, 11.6)
        B(a + 3, a + 23, 10.8, 11.8, 8, 28, INK, .4); face(a + 4.4, a + 21.6, 9.4, 26.6, 11.9, CYAN, s + 1)
        B(a + 1.4, a + 24.6, 10.9, 11.5, 30.6, 32.4, ORANGE, .1); B(a + 1.4, a + 24.6, 10.9, 11.5, 3, 5, BLUE, .1)
        for i in range(5): B(a + 5 + i*3.6, a + 7 + i*3.6, 10.9, 11.6, 80.6, 82.4, DARK, .1)
        M(a + 6, a + 20, 2, 9, 84, 86, GREY, .6); C(a + 13, 5, 89, .5, 6, GREY); led(a + 13, 5.6, 92.4, RED if s == 0 else GREEN, 1)
    # the world-track board
    prism('smooth', rr(82, 70, 108, 24, 3)[:-1], 5, 9.6, .5, WHITE, .015); B(31, 133, 9.3, 10, 73, 91, DEEP, .15)
    v = 10.1
    for u in range(42, 130, 11): B(u, u + .2, v - .2, v, 73.4, 90.6, BLUE, 0)
    for z in (77.5, 82, 86.5): B(31.4, 132.6, v - .2, v, z, z + .2, BLUE, 0)
    for blob in (((40, 87), (46, 89), (53, 87), (51, 84), (47, 83), (45, 80), (42, 84)), ((50, 80), (55, 79), (56, 76), (52, 74), (50, 77)), ((70, 87), (78, 89), (82, 86), (76, 84), (71, 84)), ((73, 83), (80, 82), (81, 78), (77, 74), (74, 79)),
                 ((84, 87), (98, 89.6), (110, 87), (106, 83), (97, 84), (92, 80), (88, 84)), ((110, 79), (118, 80), (119, 76), (112, 75))):
        prism('smooth', list(blob), 9.8, 10.2, 0, LAND, .03)
    line([(u, 10.5, 82 + 6.4*math.sin((u - 34)/15.2)) for u in range(33, 132, 3)], .34, CYAN)
    line([(u, 10.4, 82 + 5.4*math.sin((u - 62)/15.2)) for u in range(33, 132, 4)], .2, ORANGE, .45)
    C(93, 10.8, 82 + 6.4*math.sin(59/15.2), 1.3, .6, ICE, 'v', 'smooth', 10); led(60, 10.7, 85, ORANGE, .8); led(116, 10.7, 77, GREEN, .8)
    for k, u in enumerate((44.5, 82, 119.5)):  # three screens: the globe, the telemetry, the attitude
        w = 30 if k != 1 else 39
        prism('smooth', rr(u, 36, w, 32, 3)[:-1], 6.6, 10.4, .6, WHITE, .015); B(u - w/2 + 2, u + w/2 - 2, 10, 10.8, 38.4, 65.6, DEEP, .2)
        for x in (u - w/2 + 3, u + w/2 - 3): led(x, 10.6, 37.2, GREEN if k else CYAN, .35)
    C(44.5, 10.9, 52, 9.4, .5, BLUE, 'v', 'smooth', 28, .1)
    for x, z, a, b in ((-3, 3, 4, 2.6), (2, -2, 2.4, 3.6), (4.6, 4, 2.2, 1.6), (-4, -4, 2.6, 1.4)): prism('smooth', circle(44.5 + x, 52 + z, a, b, 9)[:-1], 10.8, 11.4, 0, LAND, .03)
    ring('smooth', circle(44.5, 52, 10.2), circle(44.5, 52, 9.3), 10.8, 11.5, SKY)
    line([(44.5 + 12.6*math.cos(a), 11.8, 52 + 3.6*math.sin(a) + 3.4*math.cos(a)) for a in np.linspace(0, math.tau, 33)], .3, CYAN)
    led(55, 12, 55.4, ORANGE, 1)
    face(64.5, 99.5, 40.4, 63.6, 10.9, CYAN, 0)
    C(119.5, 10.9, 52, 10.4, .5, BLUE, 'v', 'smooth', 28, .1)
    prism('smooth', [(119.5 + 10.3*math.cos(a), 52 + 10.3*math.sin(a)) for a in np.linspace(math.radians(190), math.radians(370), 20)], 10.9, 11.3, 0, '#8a5a30', .015)
    ring('metal', circle(119.5, 52, 12.4), circle(119.5, 52, 10.2), 10.6, 12, GREY)
    for z, hw in ((58, 3), (55, 1.8), (49, 1.8), (46, 3)): glow(119.5 - hw, 119.5 + hw, 11.2, 11.6, z, z + .4, ICE, .4)
    glow(111, 116, 11.4, 12, 51.4, 52.4, ORANGE, .6); glow(123, 128, 11.4, 12, 51.4, 52.4, ORANGE, .6); led(119.5, 11.9, 51.9, ORANGE, .8)
    # the lamp strip and the console ledge
    B(30, 134, 6.8, 9, 29.6, 35, DARK, .6, 'metal')
    for i in range(30): B(33 + i*3.3, 35 + i*3.3, 8.8, 9.6, 31.2, 33.4, (SHADE, SHADE, CYAN, SHADE, ORANGE, GREY, GREEN)[(i*3) % 7], .2)
    for a, b in ((29, 63), (65, 99), (101, 135)):
        B(a, b, 7, 18, 2, 19, WHITE, 1.6, seg=3); B(a + 2, b - 2, 17.8, 18.5, 5, 15.6, SHADE, .4); M((a+b)/2 - 5, (a+b)/2 + 5, 18.3, 19, 12.4, 13.6, DARK, .2)
    B(27, 137, 6, 21.4, 19, 20.4, BLUE, .3); B(26.4, 137.6, 6, 23.2, 20.2, 23, WHITE, 1.1, seg=2); B(27, 137, 22.8, 23.7, 21, 22.2, ORANGE, .2)
    for a in (32, 68, 104): keys(a, a + 26, 14.6, 21, 23, 14, 3); face(a + 2, a + 12, 25, 29, 12.2, CYAN, 2); B(a + 1, a + 13, 10, 12, 23, 30, GREY, .6, 'metal');
    for a in (48, 84, 120):
        for i in range(4):
            C(a + i*2.8, 11.6, 24.4, 1, 2.6, (SHADE, DARK, ORANGE, DARK)[i], None, 'smooth')
def mailbox():  # the petitions' pillar: 20 x 19 x 32
    C(10, 9.5, .7, 9.2, 1.4, GREY, seg=24); C(10, 9.5, 2, 8.2, 1.4, BLUE, seg=24)
    lathe('metal', [(7.4, 2.4), (7.2, 3.4), (7.2, 22), (7.6, 23)], 24, (10, 9.5, 0), MID)
    C(10, 9.5, 23.8, 8.4, 1.8, DARK, seg=24); C(10, 9.5, 21, 7.5, 1.2, SHADE, seg=24)
    lathe('smooth', [(7.4, 24.4), (6.9, 26.8), (5.4, 29), (3, 30.6), (.4, 31.2)], 24, (10, 9.5, 0), BLUE, jit=.01)
    led(10, 9.5, 31.4, CYAN, .7)
    B(5.6, 14.4, 15.8, 17.4, 17.6, 19.8, DARK, .3); B(6.4, 13.6, 17.2, 17.6, 18.4, 19, INK, 0)
    ring('smooth', circle(10, 11, 3.6, n=20), circle(10, 11, 1.6, n=20), 16, 17.3, SKY); C(10, 17.2, 11, 1.4, .6, ORANGE, 'v', 'smooth')
def archive():  # the cartridge rack behind the petitions: 32 x 6 x 40
    B(0, 32, 0, 1, 0, 40, INK, .3, 'metal')
    for u in (0, 10.2, 20.4, 30.6): M(u, u + 1.4, 0, 5.4, 0, 40, DARK)
    for z in (2, 11, 20, 29, 38): M(0, 32, 0, 6, z, z + 1, MID, .3)
    for r, z in enumerate((3, 12, 21, 30)):
        for c, u in enumerate((1.6, 11.8, 22)):
            for k in range((c + r*2) % 4 + 1 if r < 3 else 2):
                x = u + k*2.1; B(x, x + 1.8, 1, 4.6 + (k % 2)*.4, z, z + 6.8, WHITE if (k + r) % 3 else SHADE, .3); B(x + .3, x + 1.5, 4.5 + (k % 2)*.4, 4.9 + (k % 2)*.4, z + 4.4, z + 5.6, (ORANGE, BLUE, GREEN)[(c + k) % 3], 0)
    glow(12, 20, 5.2, 5.8, .6, 1.4, CYAN, .5); B(.4, 31.6, 0, 6, 39, 40, GREY, .3)
def tower(k):  # nothing of it is seen (city: none): a distant module, small
    with at(sc(.2)):
        cyl('metal', (50, 50, 600 + k*100), 40, 300, 10, 4, GREY)
        for z in (500, 700): box('metal', -60, 160, 45, 55, z + k*100, z + k*100 + 40, BLUE, 2)

FAR = {'desk': low(desk), 'lectern': low(lambda: desk(True)), 'LORD_DESK': low(lord_desk), 'COGITATOR': low(cogitator)}
MODELS = {
    'desk': (desk, (4200, 1300)), 'lectern': (lambda: desk(True), (3200, 1000)), 'console': (console, (1700, 350)), 'roomcog': (roomcog, (1600, 350)),
    'SHELF': (shelf, (3200, 550)), 'SHELF_B': (lambda: shelf(True), (3200, 550)), 'PAPER_STACK': (paper_stack, (900, 200)), 'SCROLL_PILE': (scroll_pile, (1400, 280)),
    'BOOKS': (books, (800, 180)), 'LOOSE_A': (loose_a, (200, 40)), 'LOOSE_B': (loose_b, (200, 40)), 'CRATE': (crate, (1600, 300)),
    'CANDLES': (candles, (1100, 250)), 'BRAZIER': (brazier, (1300, 280)), 'RECAFF': (recaff, (2000, 400)), 'BENCH': (bench, (500, 140)), 'TABLE': (table, (1600, 320)),
    'LORD_DESK': (lord_desk, (3600, 650)), 'SEAL': (sealprop, (220, 80)), 'THRONE': (throne, (2600, 450)), 'COG_MECH': (cog_mech, (1500, 350)),
    'HANGING': (hanging, (1800, 350)), 'HANGING_B': (lambda: hanging(True), (1800, 350)), 'BANNER': (banner, (1000, 220)), 'CENSER': (censer, (600, 160)),
    'HONOURS': (honours, (2200, 450)), 'WINDOW': (window, (1700, 380)), 'GATE': (gate, (2800, 500)), 'LEAF': (leaf, (700, 160)), 'COGITATOR': (cogitator, (7200, 2900)),
    'PILASTER': (pilaster, (900, 220)), 'MAILBOX': (mailbox, (1100, 250)), 'SHELF_ARCHIVE': (archive, (1300, 260)),
    'TOWER_0': (lambda: tower(0), (100, 40)), 'TOWER_1': (lambda: tower(1), (100, 40)), 'TOWER_2': (lambda: tower(2), (100, 40)),
    **PEOPLE,
}
