# The drawn shelves and hall furniture of Ordo Administratum: gothic bookcases with a silhouette, books in large muted
# masses with real gaps, a heavy refectory table and bench, the urn, the pillar box. Uses tools/hd_art's kit, unchanged.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *
from furniture import flame, candle

OAK, OAKL, OAKD, VOID = '#553420', '#72482a', '#351f15', '#150d0b'
BRASS, IRON, IRONL, PEWTER, PARCH, VELLUM, BONE, WAX, STONE = '#9a7640', '#34343a', '#4a4a52', '#74757a', '#c9b48a', '#a98f66', '#9e8d6d', '#d9c496', '#69645d'
# one muted hue family a mass of books
OX, OLIVE, SLATE, OCHRE, UMBER = ['#643027', '#70392d', '#552a22', '#6b352a'], ['#47563a', '#55633f', '#39492f', '#4f5c44'], ['#4c5045', '#585b4e', '#41453c', '#626254'], ['#a07c4a', '#b08e5c', '#8a6a40', '#bb9e70'], ['#5a3b28', '#6a4730', '#4a2f22', '#73503a']
FARF = [False]  # the far shape: the same masses, no bevel, no small things

def bx(mat, u0, u1, v0, v1, z0, z1, col, bev=.3, jit=.07, **k): box(mat, u0, u1, v0, v1, z0, z1, col, 0 if FARF[0] else bev, jit=jit, **k)
@contextmanager
def painted(z0, z1):  # a painted wash up the piece: a cool, dim foot, a warm light at the top
    b = CUR[0]; n = len(b.c)
    try: yield
    finally:
        for i in range(n, len(b.c)):
            t = np.clip((b.v[i][:, 2]-z0)/(z1-z0), 0, 1)[:, None]; b.c[i] = b.c[i]*(np.array([.8, .8, .94])*(1-t) + np.array([1.2, 1.08, .94])*t)

# ---- books and what lies with them
def spine(u0, u1, z, h, front, col, band=False, back=1.0):
    bx('leather', u0, u1, back, front, z, z+h, col, .38, .05)
    if band and not FARF[0]: box('leather', u0-.04, u1+.04, front-.5, front+.18, z+h*.7, z+h*.7+1.0, '#9c8154', 0, jit=.04)
def mass(u, z, fam, sizes, front=7.0, band=()):  # sizes: (thickness, height) a book, side by side -> where it ends
    for i, (t, h) in enumerate(sizes):
        spine(u, u+t-.12, z, h, front+(.0, -.45, .25, -.2, .1)[i % 5], fam[i % len(fam)], i in band); u += t
    return u
def lean(u, z, t, h, col, a, front=6.6):  # leaning: a > 0 its top to the east, on its foot's east edge at u; a < 0 mirrored
    s = 1 if a > 0 else -1
    with at(tr(u, 0, z), rot('y', a)): bx('leather', -t if s > 0 else 0, 0 if s > 0 else t, 1.0, front, 0, h, col, .38, .05)
def flat(u, z, w, t, col, front=7.2, dv=0.0):  # lying: the cover boards, the leaves, its spine south
    if FARF[0]: bx('leather', u, u+w, 1.0, front+dv, z, z+t, col); return
    bx('leather', u, u+w, 1.0, front+dv, z, z+t*.24, col, .1); bx('leather', u, u+w, 1.0, front+dv, z+t*.76, z+t, col, .1)
    bx('parch', u+.5, u+w-.4, 1.0, front+dv-.5, z+t*.22, z+t*.78, VELLUM, 0); bx('leather', u, u+1.0, 1.0, front+dv+.05, z, z+t, col, .3)
def ngon(u, z, r, n=8): return [(u+r*math.cos(2*math.pi*(i+.5)/n), z+r*math.sin(2*math.pi*(i+.5)/n)) for i in range(n)]
def scrollend(u, z, r, l0, l1, col=PARCH, red=False):  # a roll seen by its end, eight-sided: the lathe would turn it too fine
    if FARF[0]: prism('parch', ngon(u, z, r, 6), l0, l1, 0, col, jit=.05); return
    prism('parch', ngon(u, z, r), l0, l1, 0, col, jit=.05)
    prism('smooth', ngon(u, z, r*.56), l1-.1, l1+.18, 0, '#6d5436'); prism('smooth', ngon(u, z, r*.22, 6), l1+.1, l1+.34, 0, col)
    if red: prism('cloth', ngon(u, z, r+.16), l1-1.8, l1-.9, 0, '#6f1f18')
def skull(u, v, z, s=1.0, rz=0):  # its own, coarse: about 5*s high, facing south
    if FARF[0]: bx('smooth', u-1.6*s, u+1.6*s, v-1.5*s, v+1.5*s, z, z+4*s, BONE); return
    with at(tr(u, v, z), rot('z', rz), sc(s)):
        def f(X):
            Y = [np.abs(X[0]), X[1], X[2]]; d = smin(ell(X, (0, .35, 3.0), (1.75, 1.9, 1.7)), ell(X, (0, -.75, 1.5), (1.05, 1.0, 1.15)), .6)
            return smax(smax(d, -ell(Y, (.74, -1.75, 2.6), (.56, 1.0, .46)), .12), -ell(X, (0, -1.9, 1.75), (.2, .6, .32)), .08)
        sdf('smooth', f, (-2.2, -2.4, 0), (2.2, 2.5, 5.0), .34, BONE, ratio=.45)
        for k in (-1, 1): box('smooth', k*.74-.4, k*.74+.4, 1.0, 1.3, 2.3, 2.9, '#21150f', 0)
        box('smooth', -.8, .8, .9, 1.55, .9, 1.15, '#6a5a44', 0)

# ---- the joinery
def curve(u0, u1, zs, h, n=7):  # a pointed arch, lower than an equilateral one if h asks: (u, z) from the left foot over to the right
    m = (u0+u1)/2; L = []
    for i in range(n+1):
        t = i/n; a, b, c = np.array((u0, zs)), np.array((u0, zs+h*.42)), np.array((m, zs+h)); L.append(tuple((1-t)**2*a + 2*t*(1-t)*b + t*t*c))
    return L + [(u0+u1-x, z) for x, z in L[-2::-1]]
def archhead(u0, u1, zs, h, ztop, v, col=OAK):  # the spandrels between a pointed arch and the cornice, and the arch's moulding
    n = 3 if FARF[0] else 7; C_ = curve(u0, u1, zs, h, n); m = (u0+u1)/2
    for side in (C_[:n+1], C_[n:]):
        P = list(side)
        P += [(m, ztop), (u0, ztop)] if side[0][0] == u0 else [(u1, ztop), (m, ztop)]
        prism('wood', P, v-1.0, v, 0, col, jit=.04)
    if not FARF[0]: tube('wood', [(x, v+.1, z) for x, z in C_], .55, 6, OAKL, smooth=False, jit=.04)
def post(u, v, z0, z1, r=.85):  # a slim colonette: base, shaft, capital
    if FARF[0]: bx('wood', u-r, u+r, v-r, v+r*.6, z0, z1, OAKL); return
    lathe('wood', [(r*1.35, 0), (r*1.35, .9), (r*.8, 1.7), (r*.7, z1-z0-2.2), (r*1.05, z1-z0-1.5), (r*.85, z1-z0-1.0), (r*1.45, z1-z0-.3), (r*1.45, z1-z0)], 6, (u, v-.15, z0), OAKL, jit=.05)
def cornice(W, z, top, v):  # stepped out, one flat board over the whole width: paper stacks stand on it
    bx('wood', .7, W-.7, 0, v-.3, z, z+1.0, OAKL, .35)
    bx('wood', 1.1, W-1.1, 0, v-.8, z+.9, top-1.2, OAKD, .2)
    bx('wood', 0, W, 0, v+.5, top-1.3, top, OAK, .4)

def back(W, top):  # the dark inside, and behind it a panelled back: some stand free in the hall
    bx('wood', .6, W-.6, .5, .9, 0, top, VOID, 0, 0); bx('wood', .5, W-.5, 0, .45, 0, top, OAK, 0, .03)
    if FARF[0]: return
    for z in ((2.0, top*.5, top-3.0) if W > 40 else (2.0, top-3.0)): box('wood', .9, W-.9, -.45, .1, z, z+1.6, OAKL, 0, jit=.03)
    n = int(W//21)+2 if W > 40 else 2
    for k in range(n): u = 1.0+k*(W-3.6)/(n-1); box('wood', u, u+1.6, -.7, .05, .2, top-.4, OAKD, 0, jit=.03)

def shelf():  # 64 x 10 x 42: three lancets of books
    with painted(0, 41):
        back(64, 40)
        bx('wood', .2, 63.8, 0, 9.5, 0, 2.2, OAKD, .45); bx('wood', .8, 63.2, 0, 9.0, 2.1, 3.3, OAK, .35)
        P = (1.1, 21.9, 42.1, 62.9)
        for u in P:
            bx('wood', u-1.0, u+1.0, 0, 8.0, 3.2, 37.6, OAKD, .25); post(u, 9.0, 3.2, 37.5)
        for z in (13.4, 23.6):
            for a, b in zip(P, P[1:]): bx('wood', a+.9, b-.9, 0, 8.2, z-1.1, z, OAK, .25)
        for a, b in zip(P, P[1:]): archhead(a+.9, b-.9, 27.6, 9.4, 37.7, 8.7)
        cornice(64, 37.4, 41, 9.3)
        # bay 1, u 2 .. 20.9: low; middle; under the arch
        mass(2.3, 3.3, OX, [(2.7, 8.3), (2.3, 8.3), (3.0, 8.6), (2.2, 7.8)], band=(1,)); lean(17.9, 3.3, 2.3, 8.2, OCHRE[0], .30)
        e = mass(2.3, 13.4, OLIVE, [(2.2, 7.4), (2.2, 7.4), (2.4, 7.7)]); flat(e+2.0, 13.4, 8.4, 2.4, UMBER[1]); flat(e+2.6, 15.8, 7.4, 2.0, OX[0], 6.8); flat(e+2.3, 17.8, 6.6, 1.7, OCHRE[2], 6.6)
        mass(4.6, 23.6, SLATE, [(2.4, 8.4), (2.8, 9.8), (2.4, 9.8), (2.6, 9.2)], band=(1, 2)); lean(19.4, 23.6, 2.2, 8.4, SLATE[1], -.0001)
        # bay 2
        scrollend(25.6, 5.3, 2.0, 1.2, 7.4, red=True); scrollend(29.6, 5.3, 2.0, 1.2, 6.6, VELLUM); scrollend(27.6, 8.7, 2.0, 1.2, 7.0)
        mass(33.6, 3.3, SLATE, [(2.8, 7.2), (2.4, 8.4), (2.4, 8.4)], band=(1,))
        lean(27.6, 13.4, 2.4, 8.4, OX[1], .34); mass(27.7, 13.4, OCHRE, [(2.5, 8.6), (2.6, 8.6), (2.2, 7.6), (2.8, 8.4)], band=(0,));
        mass(23.0, 23.6, UMBER, [(2.6, 8.0), (2.2, 8.0), (2.6, 9.4)]); skull(35.8, 5.6, 23.6, .95, -.45)
        # bay 3
        mass(43.2, 3.3, UMBER, [(2.4, 7.6), (2.4, 7.6), (3.0, 8.6), (2.2, 8.0), (2.4, 8.0)], band=(2,)); flat(55.8, 3.3, 5.4, 2.6, SLATE[0], 6.8)
        mass(50.2, 13.4, SLATE, [(2.4, 8.2), (2.4, 8.2), (2.6, 8.8), (2.2, 7.4)], band=(2,)); lean(46.3, 13.4, 2.3, 8.0, OLIVE[1], .0001)
        mass(45.0, 23.6, OX, [(2.3, 8.6), (2.6, 10.4), (2.3, 10.4)], band=(1,)); lean(56.0, 23.6, 2.3, 8.8, OCHRE[1], -.28); flat(56.4, 23.6, 4.6, 1.8, OLIVE[0], 6.6)

def cupboard(a, b, z0, z1, v):  # a closed door, a pointed field let into it
    bx('wood', a, b, 0, v, z0, z1, OAK, .3)
    w = b-a-3.0; m = (a+b)/2; C_ = curve(m-w/2, m+w/2, z0+(z1-z0)*.45, (z1-z0)*.42, 3 if FARF[0] else 6)
    prism('wood', [(m-w/2, z0+1.3)] + C_ + [(m+w/2, z0+1.3)], v-.2, v+.3, .0, OAKD, jit=.03)
    if not FARF[0]: tube('wood', [(x, v+.35, z) for x, z in [(m-w/2, z0+1.3)] + C_ + [(m+w/2, z0+1.3)]], .38, 4, OAKL, smooth=False, jit=.03)
def shelfb():  # two broad arches over closed cupboards: ledgers lying, great rolls
    with painted(0, 41):
        back(64, 40)
        bx('wood', .2, 63.8, 0, 9.6, 0, 2.2, OAKD, .45)
        for k, (a, b) in enumerate(((2.6, 16.8), (17.2, 31.4), (32.6, 46.8), (47.2, 61.4))):
            cupboard(a, b, 2.1, 13.2, 8.4)
            if not FARF[0]: cyl('metal', (b-2.0 if k % 2 == 0 else a+2.0, 8.9, 7.6), .9, .7, 8, .15, BRASS, 'v')
        bx('wood', .5, 63.5, 0, 9.7, 13.1, 14.8, OAKL, .4)  # the ledge
        for u in (1.3, 32, 62.7):
            bx('wood', u-1.2, u+1.2, 0, 8.6, 2.1, 37.6, OAKD, .25); post(u, 9.0, 14.8, 37.5, .95)
        for a, b in ((2.4, 30.9), (33.1, 61.6)): bx('wood', a, b, 0, 8.0, 24.2, 25.4, OAK, .25); archhead(a, b, 25.6, 11.5, 37.7, 8.7)
        cornice(64, 37.4, 41, 9.4)
        # west: folios standing, ledgers lying; a pyramid of great rolls above
        mass(3.0, 14.8, OCHRE, [(3.0, 8.8), (3.4, 8.8), (2.8, 8.2)], band=(1,)); lean(14.6, 14.8, 2.6, 8.4, UMBER[1], -.0001); flat(19.2, 14.8, 11.2, 2.8, OX[0]); flat(20.0, 17.6, 9.8, 2.4, UMBER[0], 6.8); flat(19.6, 20.0, 9.0, 2.0, SLATE[1], 6.4)
        for u, z, c, r in ((9.0, 27.6, PARCH, True), (13.5, 27.6, VELLUM, False), (18.0, 27.6, PARCH, False), (22.5, 27.6, PARCH, True), (11.3, 31.5, PARCH, False), (15.8, 31.5, VELLUM, True)): scrollend(u, z, 2.2, 1.0, 7.0, c, r)
        # east: rolls loose below, a skull by a candle stub on ledgers above
        scrollend(36.0, 16.9, 2.1, 1.0, 7.4, VELLUM); scrollend(40.3, 16.9, 2.1, 1.0, 6.4, PARCH, True)
        mass(45.6, 14.8, SLATE, [(3.0, 8.0), (2.6, 9.0), (3.2, 9.0), (2.6, 8.4)], band=(2,)); lean(59.8, 14.8, 2.4, 8.2, OX[2], -.2)
        flat(36.0, 25.4, 10.4, 2.4, OLIVE[2]); skull(41.0, 5.2, 27.8, .95, .5)
        mass(50.0, 25.4, OX, [(2.6, 8.4), (2.8, 9.6), (2.4, 8.8), (2.6, 7.8)], band=(1,))

def archive_far():
    with painted(0, 38.5):
        back(32, 37)
        for u in (1.0, 31.0): bx('wood', u-1.0, u+1.0, 0, 6.0, 0, 35.2, OAKD)
        for z0, z1 in ((0, 2.2), (11.4, 12.6), (35.2, 38.5)): bx('wood', 0, 32, 0, 6.2, z0, z1, OAK)
        for u, w, h, c in ((2.3, 7.8, 8.4, OX[0]), (12.4, 5.8, 8.6, UMBER[0]), (22.4, 7.6, 4.4, SLATE[0])): bx('leather', u, u+w, 1, 4.8, 2.2, 2.2+h, c)
        for u, z, c in ((13.6, 15.0, PARCH), (18.4, 15.0, VELLUM), (16, 18.6, PARCH), (10.0, 24.6, PARCH), (4.6, 24.6, PARCH), (22.0, 24.6, PARCH), (27.0, 24.6, VELLUM), (16, 27.0, VELLUM), (4.4, 15.2, PARCH)):
            quad('parch', [(u-1.9, 5.0, z-1.9), (u+1.9, 5.0, z-1.9), (u+1.9, 5.0, z+1.9), (u-1.9, 5.0, z+1.9)], col=c)
        for a, b in ((1.9, 16), (16, 30.1)): prism('wood', [(a, 27), (a, 35.4), (b, 35.4)] if a < 16 else [(a, 35.4), (b, 35.4), (b, 27)], 5.0, 5.8, 0, OAK)

def archive():  # 32 x 6 x 40: one tall arch over a lattice of rolls, ledgers at its foot
    with painted(0, 38.5):
        back(32, 37)
        bx('wood', 0, 32, 0, 6.0, 0, 2.2, OAKD, .45)
        for u in (1.0, 31.0): bx('wood', u-1.0, u+1.0, 0, 5.0, 2.1, 35.2, OAKD, .25); post(u, 5.2, 2.2, 35.1, .7)
        bx('wood', 1.8, 30.2, 0, 5.5, 11.4, 12.6, OAKL, .25)
        mass(2.3, 2.2, OX, [(2.8, 8.4), (2.4, 8.4), (2.6, 7.6)], front=4.8, band=(1,)); mass(12.4, 2.2, UMBER, [(2.6, 7.4), (3.2, 8.6)], front=4.8); lean(21.6, 2.2, 2.4, 8.4, OCHRE[0], .26, 4.6); flat(22.4, 2.2, 7.6, 2.4, SLATE[0], 4.8); flat(23.0, 4.6, 6.4, 2.0, OLIVE[0], 4.4)
        # the lattice: diagonals clipped to the field
        U0, U1, Z0, Z1 = 2.0, 30.0, 12.6, 35.0; step = 12.0
        for s in (1, -1):
            for k in range(-4, 6):
                c = 16 + k*step  # u = c + s*(z - Z0)
                za, zb = sorted(((U0-c)/s + Z0, (U1-c)/s + Z0)); za, zb = max(za, Z0), min(zb, Z1)
                if zb-za < 2: continue
                ua, ub = c+s*(za-Z0), c+s*(zb-Z0); L = math.hypot(ub-ua, zb-za)
                with at(tr((ua+ub)/2, 0, (za+zb)/2), rot('y', s*math.pi/4)): bx('wood', -.42, .42, .5+(.12 if s > 0 else 0), 4.7+(.2 if s > 0 else 0), -L/2, L/2, OAK, 0)
        for u, z, n in ((4, 18.6, 1), (16, 18.6, 3), (28, 18.6, 0), (10, 24.6, 2), (22, 24.6, 3), (4, 30.6, 0), (16, 30.6, 1), (10, 14.9, 1), (22, 14.9, 2)):  # a cell's middle, the rolls in it
            for k, (du, dz) in enumerate(((0, -2.9), (-1.75, -.1), (1.75, -.1))[:n]):
                scrollend(u+du, z+dz if z > 16 else z+(0 if k == 0 else 3.1), 1.7, .7, 4.9+(.0, .5, -.4)[k], (PARCH, VELLUM, PARCH)[(k+int(u)) % 3], k == 1)
        archhead(1.9, 30.1, 23.5, 11.8, 35.4, 5.8)
        bx('wood', .5, 31.5, 0, 5.8, 35.2, 36.2, OAKL, .35); bx('wood', 0, 32, 0, 6.4, 37.2, 38.5, OAK, .4); bx('wood', 1.0, 31, 0, 5.4, 36.1, 37.3, OAKD, .2)

# ---- the refectory
def turned(u, z_poly, v0, v1, col, at_v=11.0, bev=.3):  # a slab across the table: its outline (v about at_v, z)
    with at(tr(u, at_v, 0), rot('z', math.pi/2)): prism('wood', z_poly, v0, v1, bev, col, jit=.05)
def bench():  # 92 x 9 x 9
    with painted(0, 9):
        bx('wood', 0, 92, .4, 8.6, 5.9, 8.7, '#5e4030', .55)
        leg = [(-4.0, 0), (-1.6, 0), (0, 2.2), (1.6, 0), (4.0, 0), (3.0, 6.1), (-3.0, 6.1)]
        for u in (8.5, 83.5):
            with at(tr(u, 4.5, 0), rot('z', math.pi/2)): prism('wood', leg, -1.9, 1.9, 0, OAKD, jit=.04)
        box('wood', 8, 84, 3.9, 5.1, 3.0, 4.8, OAK, 0)
        for u in (5.6, 86.4): box('wood', u-.6, u+.6, 3.5, 5.5, 2.4, 5.6, OAKL, 0)
def plate(u, v, z, r=2.9):
    lathe('metal', [(r*.7, 0), (r, .55), (r*.82, .6), (r*.6, .3), (.2, .28)], 10, (u, v, z), PEWTER, jit=.05)
def tankard(u, v, z):
    lathe('metal', [(1.35, 0), (1.15, .5), (1.05, 2.8), (1.35, 3.2), (.9, 3.0)], 8, (u, v, z), '#6c6a68'); tube('metal', [(u+1.0, v, z+2.6), (u+2.2, v, z+2.0), (u+1.1, v, z+.8)], .3, 4, '#6c6a68', smooth=False)
def table():  # 92 x 22 x 21
    with painted(0, 18):
        for v0, v1, z1, c, du in ((0, 7.0, 16.4, '#5c3f2e', 0), (7.3, 14.7, 16.28, '#513726', .3), (15.0, 22, 16.4, '#654532', -.2)):
            bx('wood', 3.1+du*.1, 88.9+du*.1, v0, v1, 13.9, z1, c, .45)
        for u in (0, 89.1): bx('wood', u, u+2.9, -.05, 22.05, 13.8, 16.55, OAKD, .5)
        bx('wood', 7, 85, 3.4, 18.6, 12.6, 13.9, OAKD, .25)
        end = [(-8.6, 0), (-5.2, 0), (-3.4, 1.6), (3.4, 1.6), (5.2, 0), (8.6, 0), (8.0, 2.2), (4.4, 3.4), (3.0, 7.0), (4.4, 10.8), (7.4, 12.7), (-7.4, 12.7), (-4.4, 10.8), (-3.0, 7.0), (-4.4, 3.4), (-8.0, 2.2)]
        for u in (12, 80): turned(u, end, -1.7, 1.7, OAK)
        bx('wood', 7.8, 84.2, 9.9, 12.1, 4.8, 7.3, '#553a2a', .35)
        for u in (8.9, 83.1): bx('wood', u-.75, u+.75, 9.4, 12.6, 3.9, 8.4, OAKL, .25)
    # a meal left: little, askew
    plate(17, 14.5, 16.4); plate(31, 7.0, 16.28); plate(70, 15.0, 16.4, 2.6)
    tankard(22.4, 12.6, 16.4); tankard(34.6, 9.8, 16.28); tankard(74.4, 12.0, 16.3)
    lathe('metal', [(2.7, 0), (2.4, .5), (.6, .7), (.5, 1.2)], 10, (46, 11, 16.3), BRASS)
    for d, e, h in ((0, 0, 2.4), (-1.5, .7, 1.2), (1.5, .4, 1.7)): candle(46+d, 11+e, 17.0, h, .6)
    with at(tr(57, 9.5, 16.28), rot('z', .35), sc(1.5, 1.0, 1.0)):  # a loaf
        lathe('smooth', [(2.0, 0), (2.35, .6), (2.1, 1.5), (1.3, 2.2), (.1, 2.5)], 10, (0, 0, 0), '#8c5f30')
    with at(tr(82, 7, 16.4), rot('z', -.22)):
        box('leather', -4.6, 4.6, -3.2, 3.2, 0, .6, '#4a2f22', .15)
        for s in (-1, 1): box('parch', s*2.2-2.1, s*2.2+2.1, -2.8, 2.8, .55, 1.25, PARCH, .3)

# ---- the urn and the pillar box
def recaff():  # 32 x 16 x 36
    with painted(0, 30):
        bx('wood', .2, 31.8, 1.2, 15.0, 0, 1.6, OAKD, .4); bx('wood', 1.0, 31, 1.6, 13.8, 1.5, 12.8, OAK, .35)
        for u in (1.8, 18.4, 30.2): bx('wood', u-.9, u+.9, 13.0, 14.5, 1.5, 12.8, OAKD, .3)
        for a, b in ((19.6, 24.0), (24.4, 28.9)):
            prism('wood', [(a, 3.0)] + curve(a, b, 8.2, 2.8, 5) + [(b, 3.0)], 13.7, 14.15, 0, OAKD, jit=.03)
        bx('stone', 0, 32, .8, 15.6, 12.7, 14.6, '#57524d', .5)
        # the firebox under the urn
        prism('metal', [(5.0, 1.8)] + curve(5.0, 15.0, 7.4, 4.2, 6) + [(15.0, 1.8)], 13.6, 14.5, .2, IRON)
    with ext(e=.08): prism('smooth', [(7.2, 3.4)] + curve(7.2, 12.8, 6.4, 2.6, 6) + [(12.8, 3.4)], 14.4, 14.65, 0, '#a8380f', jit=0)
    for u in (8.9, 11.1): box('metal', u-.3, u+.3, 14.6, 15.0, 3.0, 10.0, IRON, 0)
    with painted(12, 36):
        for k in range(3):
            a = k*2.094+1.57; tube('metal', [(10+4.0*math.cos(a), 8+4.0*math.sin(a), 14.6), (10+3.0*math.cos(a), 8+3.0*math.sin(a), 15.6), (10+2.2*math.cos(a), 8+2.2*math.sin(a), 17)], .55, 5, IRON, smooth=False)
        C_ = '#8c6236'
        lathe('metal', [(2.0, 16), (3.0, 17), (4.3, 19), (4.5, 21.5), (3.6, 25), (2.8, 27), (3.4, 27.9), (3.3, 28.5), (2.2, 29.6), (1.0, 31.6), (.55, 32.2), (1.0, 33.2), (.15, 35.2)], 12, (10, 8, 0), C_, jit=.04)
        for z, r in ((19.0, 4.45), (25.0, 3.72)): lathe('metal', [(r-.2, 0), (r+.25, .45), (r-.2, .9)], 12, (10, 8, z), BRASS)
        tube('metal', [(10, 12, 20), (10, 14.0, 19.8), (10, 14.6, 18.4)], .55, 6, BRASS, n=3); box('metal', 9.0, 11.0, 13.4, 14.2, 20.7, 21.4, IRON, .2)
        for s in (-1, 1): tube('metal', [(10+s*3.6, 8, 25.4), (10+s*5.6, 8, 24.4), (10+s*5.4, 8, 21.2), (10+s*4.3, 8, 20)], .3, 5, '#7a5a30', n=3)
        tube('metal', [(12.6, 7, 28), (17, 4, 30.5), (20, 2.6, 27), (20.4, 2.4, 14.5)], .6, 6, '#6e5236', n=4)
    for u, v, c in ((17.6, 11.6, PEWTER), (20.6, 12.6, '#7a3a2a'), (19.8, 8.6, PEWTER)):
        lathe('metal', [(1.0, 0), (1.15, 2.2), (.9, 2.0), (.8, .4)], 9, (u, v, 14.6), c)
    lathe('smooth', [(2.0, 0), (2.5, .8), (2.4, 4.2), (1.6, 5.0), (1.6, 5.8)], 10, (26.6, 6.6, 14.6), '#7d6a4a'); lathe('wood', [(1.9, 0), (1.9, .9), (.6, 1.2)], 10, (26.6, 6.6, 20.3), OAKD)
    flat_tin = (24.6, 12.2); bx('wood', 23.2, 29.2, 10.6, 13.6, 14.6, 15.4, OAKL, .2)

def mailbox():  # 20 x 19 x 32: a slender iron post under a pointed hood, deep oxblood
    R_, R_D = '#5c211d', '#43181a'
    with painted(0, 32):
        bx('stone', 2.4, 17.6, 2.6, 16.4, 0, 2.0, STONE, .6); bx('stone', 3.6, 16.4, 3.6, 15.4, 1.9, 3.4, '#777168', .5)
        bx('metal', 5.0, 15.0, 5.0, 14.0, 3.3, 23.0, R_, .5, .04)
        for u in (5.0, 15.0):
            for v in (5.0, 14.0): lathe('metal', [(1.15, 0), (1.15, 1.4), (.75, 2.2), (.75, 18.6), (1.2, 19.4), (1.2, 20)], 6, (u, v, 3.3), IRON)
        bx('metal', 4.0, 16.0, 4.0, 15.0, 22.9, 24.2, IRONL, .35)
        # the hood: a steep gable to the south, its ridge running back
        G = curve(3.0, 17.0, 24.1, 7.4, 6)
        prism('metal', G, 3.4, 15.6, .3, R_D, jit=.03)
        tube('metal', [(x, 15.8, z) for x, z in curve(2.9, 17.1, 24.2, 7.5, 6)], .5, 4, IRONL, smooth=False)
        lathe('metal', [(.8, 0), (.4, .5), (.8, 1.0), (.1, 2.2)], 8, (10, 14.6, 30.6), BRASS)
        prism('metal', [(6.3, 5.0)] + curve(6.3, 13.7, 11.4, 3.4, 5) + [(13.7, 5.0)], 13.9, 14.35, .1, R_D)
        bx('metal', 5.9, 14.1, 13.9, 15.6, 19.4, 21.2, BRASS, .4); box('metal', 6.9, 13.1, 15.5, 15.75, 19.9, 20.55, '#0e0b0a', 0)
        with at(tr(10, 0, 10.0)): ring('metal', [(x, z) for x, z in gear(2.6, 9, .24)] + [gear(2.6, 9, .24)[0]], [(1.2*math.cos(2*math.pi*k/36), 1.2*math.sin(2*math.pi*k/36)) for k in range(37)], 14.3, 14.85, BRASS)
        box('parch', 8.4, 12.0, 15.0, 15.5, 18.2, 19.8, PARCH, 0)  # a letter not pushed home

def far_of(f):
    def g():
        FARF[0] = True
        try: f()
        finally: FARF[0] = False
    return g

PIECES = {  # name: function, triangles near and far, box (as tools/hd_art/build.py MODELS)
    'SHELF': (shelf, (10500, 1300), (0, 64, 0, 10, 0, 42)), 'SHELF_B': (shelfb, (10800, 1300), (0, 64, 0, 10, 0, 42)), 'SHELF_ARCHIVE': (archive, (2700, 350), (0, 32, 0, 6, 0, 40)),
    'BENCH': (bench, (300, 100), (0, 92, 0, 9, 0, 9)), 'TABLE': (table, (3300, 420), (0, 92, 0, 22, 0, 21)), 'RECAFF': (recaff, (3900, 500), (0, 32, 0, 16, 0, 36)), 'MAILBOX': (mailbox, (2550, 450), (0, 20, 0, 19, 0, 32)),
}
FARS = {'SHELF': 1300, 'SHELF_B': 1300, 'SHELF_ARCHIVE': 350}  # their far shape drawn by hand, not thinned (a box thinned loses its faces)
if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]
    for n, (f, tris, bb) in PIECES.items():
        model(n, f, tris[:1] if n in FARS else tris, bb)
        if n in FARS: model(n, far_of(archive_far if n == 'SHELF_ARCHIVE' else f), (FARS[n],), bb, whole=True); far = OUT.pop(); OUT[-1][2].extend(far[2])
    write(out)
