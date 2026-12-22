# The anime hall's paper, wax and fire: drawn shapes, hand placed (no random clones). Uses tools/hd_art's kit,
# unchanged.
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *
from furniture import BRASS, GOLD, IRON, OAK, DARK, RED, PAPER, flame, Q4

PAGE, PAGE2, EDGE, EDGE2, LINE = '#e6c682', '#d0aa66', '#c49c5a', '#a57c42', '#76552e'
WAXY, WAXP = '#f0d492', '#dfbd7c'
OX, MOSS, RIB, RIB2, INK, COAL = '#632420', '#34483c', '#8c2016', '#65160f', '#2a1d14', '#241c1a'
FLIP = np.array((1, -1, 1))

def solid(mat, V, F, col, jit=.02, uv=None):  # a closed shape in (u, v, z), turned outward
    V = np.array(V, float)*FLIP; UV = [(V[i][0]*TILE+V[i][1]*TILE*.3, V[i][2]*TILE) for f in F for i in f] if uv is None else uv
    V, F, UV = fix(V, F, UV); add(mat, V, F, UV, col, jit)
def loft(mat, rings, col, jit=.02, cap0=True, cap1=True):  # rings of (u, v, z), all of one count
    n = len(rings[0]); V = [p for r in rings for p in r]; F = []
    for i in range(len(rings)-1):
        for j in range(n): k = (j+1) % n; F.append((i*n+j, i*n+k, (i+1)*n+k, (i+1)*n+j))
    if cap0: F.append(tuple(range(n))[::-1])
    if cap1: F.append(tuple((len(rings)-1)*n+j for j in range(n)))
    solid(mat, V, F, col, jit)
def slab(P, t, col, mat='smooth', top=None, jit=.02):  # a bent sheet: a grid of (u, v, z), t thick under it; top: its written face's quarter
    P = np.array(P, float); n, m = P.shape[0]-1, P.shape[1]-1
    N = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)); N /= np.linalg.norm(N, axis=2)[..., None]+1e-9
    if N[..., 2].sum() < 0: P = P[:, ::-1]; N = -N[:, ::-1]; m = P.shape[1]-1
    V = np.concatenate([P.reshape(-1, 3), (P-N*t).reshape(-1, 3)]); o = (n+1)*(m+1); I = lambda i, j: i*(m+1)+j
    Ft = [(I(i, j), I(i+1, j), I(i+1, j+1), I(i, j+1)) for i in range(n) for j in range(m)]
    edge = [(I(i, 0), I(i+1, 0)) for i in range(n)]+[(I(n, j), I(n, j+1)) for j in range(m)]+[(I(i+1, m), I(i, m)) for i in range(n)]+[(I(0, j+1), I(0, j)) for j in range(m)]
    rest = [tuple(k+o for k in f[::-1]) for f in Ft]+[(b, a, a+o, b+o) for a, b in edge]
    if top is None: solid(mat, V, Ft+rest, col, jit); return
    (a, b), _, (c, d), _ = Q4[top]; W = V*FLIP; vol = sum(W[f[0]].dot(np.cross(W[f[i]], W[f[i+1]])) for f in Ft+rest for i in range(1, len(f)-1))
    for mt, F, uv, col in (('parch', Ft, [(a+(c-a)*(k % (m+1))/m, b+(d-b)*(k//(m+1))/n) for f in Ft for k in f], PAPER), (mat, rest, None, col)):
        if vol < 0: F = [f[::-1] for f in F]; uv = None if uv is None else [q for f in range(len(Ft)) for q in uv[4*f:4*f+4][::-1]]
        add(mt, W, F, [(0.02, .02)]*sum(len(f) for f in F) if uv is None else uv, col, jit)
def outline(w, l, c=.6, skew=(0, 0, 0, 0)):  # a rectangle with its corners cut, not quite square: (u, v) round it
    x, y = w/2, l/2; a, b, d, e = skew
    return [(-x+c, -y+a), (x-c, -y+b), (x+a, -y+c), (x+b, y-c), (x-c, y+d), (-x+c, y+e), (-x+d, y-c), (-x+e, -y+c)]
def at_z(P, z, s=1., du=0, dv=0): return [(u*s+du, v*s+dv, z) for u, v in P]

def bundle(h, w, l, col, skew, sag=.35, cap=PAGE, marks=4):  # a slipped ream: its leaves sheared in a soft S, a few broken strokes for their edges
    x, y = w/2, l/2; a, b, d, e = skew
    P = [(-x, -y+a), (x-.5, -y+b), (x+a, -y+.7), (x+b, y+d), (-x+.7, y+e), (-x+d, y-.6)]
    n = int(abs(h*10+w*3)) % 6; turn = lambda T: T[n:]+T[:n]
    drop = [q*min(1, h/5) for q in turn([0, .5, .05, .2, .6, 0])]; ang = n*1.9+.6; du, dv = math.cos(ang)*sag, math.sin(ang)*sag*.6
    def ring_(f): k = (0, .8, .3, -.2); i = f*3; j = min(2, int(i)); q = k[j]+(k[j+1]-k[j])*(i-j); return [(u+du*q, v+dv*q, max(.05*f, h*f-dz*f)) for (u, v), dz in zip(P, drop)]
    R_ = [ring_(f) for f in (0, 1/3, 2/3, 1)]
    loft('smooth', R_, col, cap1=False)
    loft('smooth', [R_[-1], [(u*.92+du*.02, v*.92+dv*.02, z+.08) for u, v, z in R_[-1]]], cap, cap0=False)
    for i, f, t0, t1 in ((3, .3, .08, .6), (2, .55, .25, .9), (5, .42, .1, .75), (3, .7, .5, .96), (3, .5, .12, .3))[:marks]:
        r = ring_(f); A, B = np.array(r[i]), np.array(r[(i+1) % 6]); out = np.array((B[1]-A[1], A[0]-B[0], 0)); out *= .07/np.linalg.norm(out)
        p0, p1 = A+(B-A)*t0+out, A+(B-A)*t1+out; up = np.array((0, 0, .11)); quad('smooth', [p1-up, p0-up, p0+up*.4, p1+up], col=LINE)
def strip(path, w, t, col, side=(1, 0, 0), mat='smooth'):  # a flat ribbon along (u, v, z) points, w wide along side
    s = np.array(side, float)/np.linalg.norm(side); slab([[np.array(p)-s*w/2, np.array(p)+s*w/2] for p in path], t, col, mat)
def tail(u, v, z0, z1, w=1.3, bow=.5, lean=0):  # a ribbon's end hanging on a south face, cut to a fork
    rows = [(z1, 0, 1), ((z0+z1)/2, bow, .95), (z0+.9, bow*.5, 1.05)]
    P = [[(u+lean*(z1-z)/(z1-z0)-w*k/2, v+b, z), (u+lean*(z1-z)/(z1-z0), v+b, z), (u+lean*(z1-z)/(z1-z0)+w*k/2, v+b, z)] for z, b, k in rows]
    e = P[-1]; P.append([(e[0][0]+lean*.1, v, z0), (e[1][0]+lean*.1, v, z0+.85), (e[2][0]+lean*.1, v, z0)]); slab(P, .22, RIB)

def paper_stack():  # 16 x 14 x 24: a leaning tower, a few thick bundles, a few sheets sliding, one curl at its head
    cu, cv = 8, 7
    def lay(z, h, w, l, du, dv, rz, col, skew, **k):
        with at(tr(cu+du, cv+dv, z), rot('z', rz)): bundle(h, w, l, col, skew, **k)
    def sheet(z, du, dv, rz, w, l, droop, q=None, col=PAGE):  # leaf lying, its far end hanging out toward +v
        with at(tr(cu+du, cv+dv, z), rot('z', rz)):
            ys = [(-l/2, 0), (l*.2, .05), (l*.38, 0), (l*.47, -droop*.4), (l*.5, -droop*.9), (l*.54, -droop*1.02)]
            slab([[(x*w/2+.5*x*(y > l*.3)+.5*(x > 0)*(y > l*.52), y, d+.05*x+.7*(x > 0)*(y > l*.52)) for x in (-1, 1)] for y, d in ys], .3, col, top=q)
    box('smooth', 1.4, 14.2, 1.1, 12.9, 0, .8, '#5c3c24', 0)  # a board under it all
    lay(.86, 6.2, 13.0, 11.2, -.4, 0, -.04, EDGE, (.2, -.15, .1, 0), sag=.35)
    sheet(7.2, -.6, .4, .2, 7.0, 12.0, 3.6, q=2)
    lay(7.4, 1.3, 9.6, 8.8, .5, -.6, .34, EDGE2, (-.2, .2, 0, .15), sag=.4, cap=PAGE2, marks=1)
    lay(8.8, 5.6, 11.6, 10.2, -.1, .1, -.17, PAGE2, (.15, .1, -.2, .1), sag=.55, marks=5)
    sheet(14.55, .3, .2, -.62, 6.4, 11.6, 4.2, col=PAGE)
    lay(14.75, 3.4, 8.8, 8.6, 1.7, -.3, .2, EDGE, (0, .2, -.1, -.1), sag=0, marks=3)
    with at(tr(cu+1.7, cv-.3, 14.75), rot('z', .2)):  # the ribbon round this one
        for t in (-1, 1): box('smooth', -.75, .75, t*4.42-.16, t*4.42+.16, .1, 3.55, RIB, 0)
        box('smooth', -.75, .75, -4.5, 4.5, 3.45, 3.67, RIB, 0); box('smooth', -1.05, 1.05, 4.35, 4.85, 2.8, 4.0, RIB2, 0)
        tail(.1, 4.95, .15, 3.1, 1.3, .35, -1.4); tail(.5, 5.15, .9, 3.0, 1.1, .2, 1.1)
    sheet(18.3, 2.2, -.4, -1.5, 6.6, 10.8, 2.4, col=PAGE2)
    lay(18.5, 1.6, 10.6, 8.0, 1.6, -.2, -.3, PAGE2, (.2, 0, .15, -.15), sag=.3, marks=1)
    for u, v, z, a, L, dip in ((2.6, 9.5, 4.6, 2.5, 4.4, 1.3), (14.0, 5.0, 3.1, -.3, 3.6, .8), (12.6, 10.6, 11.6, .85, 4.2, 1.7), (3.3, 5.2, 12.9, 3.3, 3.8, .9), (13.6, 9.6, 18.0, .55, 3.6, 1.2), (4.6, 10.0, 8.0, 2.1, 4.0, 1.0), (14.2, 3.6, 7.2, -.6, 3.0, .5)):  # slips poking out: paper, not boxes
        du, dv = math.cos(a), math.sin(a); su, sv = -dv*1.3, du*1.3
        quad('smooth', [(u-su, v-sv, z), (u+su, v+sv, z), (u+du*L*.8+su, v+dv*L*.8+sv, z-dip), (u+du*L-su, v+dv*L-sv, z-dip*1.15)], col=PAGE, two=True)
    with at(tr(cu+1.9, cv-.1, 20.45), rot('z', .3)):  # the top leaf: flat, then lifting into a curl
        path = [(-5.0, 0), (-.8, .03), (2.0, .3), (3.5, 1.3), (3.9, 2.6), (3.2, 3.5), (2.2, 3.2)]
        slab([[(x-.15*y*(x > 2), y*3.5, z+(.45 if y < 0 and x > 1.5 else 0)) for y in (-1, 0, 1)] for x, z in path], .26, PAGE, top=0)

def roll(r, L, col, ribbon=False, flap=0.):  # a scroll lying along v, its middle at the origin: ends show the roll
    T = lambda rr, y, du=0, dz=0, n=10: [(du+rr*math.cos(2*math.pi*i/n), y, dz+rr*math.sin(2*math.pi*i/n)) for i in range(n)]
    h = L/2
    loft('smooth', [T(r*.9, -h), T(r, -h+.45), T(r, h-.45), T(r*.9, h)], col)
    for s in (-1, 1):
        for k, (rr, out, c) in enumerate(((.68, .1, '#7d5a30'), (.45, .25, EDGE if col != EDGE else PAGE2), (.17, .34, '#4a3018'))):
            du = r*.14*s*(k > 0); dz = -r*.1*(k > 0); n = 8 if k < 2 else 5
            loft('smooth', [T(r*rr, s*(h-.2), du, dz, n), T(r*rr, s*(h+out*min(1.4, r*.7)), du, dz, n)], c, 0, cap0=s < 0, cap1=s > 0)
    if ribbon: loft('smooth', [T(r+.14, -.7), T(r+.14, .7)], RIB, 0, False, False); strip([(r+.2, .2, 0), (r+.65, .5, -r*.6), (r+1.3, 1.0, -r+.15)], 1.1, .18, RIB, (0, 1, 0))
def scroll(u, v, z, r, L, rz=0, tilt=0, col=PAGE, **k):
    with at(tr(u, v, z), rot('z', rz), rot('x', tilt)): roll(r, L, col, **k)

def scroll_pile():  # 36 x 10 x 14: scrolls of many girths, a slack one spilling its leaf
    scroll(3.4, 4.6, 2.1, 2.1, 7.6, .14)
    scroll(7.7, 5.2, 1.5, 1.5, 9.0, -.05, col=PAGE2)
    scroll(12.0, 4.8, 2.5, 2.5, 8.4, .03, ribbon=True)
    scroll(16.8, 5.0, 1.7, 1.7, 7.4, -.16, col=EDGE)
    scroll(21.0, 4.6, 2.2, 2.2, 8.8, .08, col=PAGE2)
    scroll(25.2, 5.3, 1.4, 1.4, 9.2, -.04)
    scroll(7.0, 4.6, 4.9, 1.7, 7.6, -.2, col=EDGE)
    scroll(14.6, 4.8, 5.6, 1.85, 9.0, .11, col=PAGE2)
    scroll(19.0, 4.6, 5.2, 1.6, 8.0, -.07)
    scroll(10.6, 4.4, 6.6, 1.25, 7.0, .3, col=PAGE)
    scroll(17.0, 4.8, 8.3, 1.5, 7.8, -.34, col=EDGE, ribbon=True)
    scroll(13.0, 5.0, 8.9, 1.4, 12.0, 1.33, col=PAGE)  # the long one, thrown across the heap
    scroll(31.6, 2.3, 1.35, 1.35, 8.4, 1.5708+.2, col=PAGE2, ribbon=True)  # one rolled off the heap
    # the slack one: its roll on the floor, its leaf run out to a curled end
    scroll(29.6, 5.2, 1.3, 1.3, 7.2, 1.5708-.22, col=PAGE)
    path = [(29.4, 6.3, 2.1), (29.9, 7.3, .75), (30.6, 8.2, .34), (32.0, 8.4, .34), (33.6, 8.2, .55), (34.6, 8.0, 1.5), (33.9, 7.9, 2.2), (33.0, 8.0, 1.75)]
    slab([[(u-.2*(i > 1), v-2.4*(i < 2)-1.9*(i >= 2), z), (u+.0, v+2.4*(i < 1)+1.7*(i >= 1), z)] for i, (u, v, z) in enumerate(path)], .25, PAGE, top=2)

def volume(w, l, t, col, band=False):  # a lying book, its spine at -v (south is its fore edge turned away), origin at its middle, foot at 0
    x, y = w/2, l/2; b = min(.55, t*.2)
    for z0 in (0, t-b): loft('leather', [at_z(outline(w, l, .35), z0), at_z(outline(w, l, .35), z0+b*.6), at_z(outline(w, l, .5), z0+b)], col)
    S = [(y-.2, 0), (y+.55, t*.18), (y+.85, t*.5), (y+.55, t*.82), (y-.2, t)]  # the round spine, at +v
    loft('leather', [[(u, v, z) for v, z in S] for u in (-x, -x+.3, x-.3, x)], col)
    loft('smooth', [at_z(outline(w-.9, l-.7, .3), b-.02, 1, .0, -.1), at_z(outline(w-1.3, l-1.1, .3), t*.5, 1, 0, -.1), at_z(outline(w-.9, l-.7, .3), t-b+.02, 1, 0, -.1)], PAGE2, cap0=False, cap1=False)
    if band:
        for q in (-.3, .3): loft('metal', [[(u, v+.1, z) for v, z in S]+[(u, y-.6, t+.08), (u, y-.6, -.08)] for u in (q*w-.3, q*w+.3)], '#b08a48')

def books():  # 20 x 14 x 18: two quiet colours, one askew, one leaning
    z = 0
    for w, l, t, du, dv, rz, col, band in ((14.4, 11, 3.6, 0, 0, .02, OX, True), (12.6, 10, 2.3, .5, -.2, -.14, MOSS, False), (13.4, 9.4, 3.0, -.3, .1, .05, OX, False), (10.2, 8.0, 1.9, .9, -.3, .42, MOSS, False)):
        with at(tr(8.4+du, 6.2+dv, z), rot('z', rz)): volume(w, l, t, col, band)
        z += t+.03
    with at(tr(8.4+.6, 5.8, z), rot('z', -.3)):  # a note on the top
        slab([[(x, y, .1+.5*max(0, x-1.6)**1.5*(y > 0)) for y in (-2.4, 0, 2.4)] for x in (-3.2, -1, 1.2, 2.4, 3.4)], .22, PAGE, top=3)
    with at(tr(18.3, 6.4, .15), rot('y', -.27)):  # the one leaning on the heap: on its edge, spine out
        with at(tr(-.0, 0, 5.6), rot('y', 1.5708)): volume(11.2, 9.4, 2.2, MOSS, True)

def leaf_sheet(u, v, w, l, rz, lift, q, col=PAGE):  # one leaf on the floor, one end curled up
    with at(tr(u, v, .24), rot('z', rz)):
        slab([[(-w/2, y, z), (w/2, y+.25, z+lift*.45*(z > .1))] for y, z in ((-l/2, 0), (-l*.05, 0), (l*.3, lift*.2), (l/2, lift*.75))], .2, col, top=q)
def loose_a(): leaf_sheet(4.8, 6.4, 5.6, 7.6, .25, .8, 0); leaf_sheet(5.4, 13.6, 4.8, 7.0, -.55, .55, 2, PAGE2)
def loose_b(): leaf_sheet(3.9, 7, 5.0, 7.2, -.2, .7, 1, PAGE2); leaf_sheet(4.2, 17.4, 5.4, 7.6, .42, .85, 3)

def crate():  # 28 x 24 x 24: wide planks, thin irons, papers standing out of it
    box('smooth', 3, 25, 3, 21, .5, 12, '#1d120c', 0)
    for z0, z1, c in ((.6, 8.4, OAK), (9.1, 17.2, '#76502f')):
        box('wood', 2.2, 25.8, 21.0, 22.4, z0, z1, c, .3); box('wood', 2.3, 25.7, 1.6, 3.0, z0, z1, c, .3)
        box('wood', 1.8, 3.2, 3.05, 20.95, z0, z1, c, .3); box('wood', 24.8, 26.2, 3.05, 20.95, z0, z1, c, .3)
    for u in (1.4, 24.8):
        for v in (1.0, 21.2): box('wood', u, u+1.9, v, v+1.9, 0, 18.3, DARK, .35)
    for u in (6.2, 20.6):  # the irons
        box('metal', u, u+1.1, 22.42, 22.75, .4, 17.6, IRON, .08)
        for z in (2.2, 7.0, 11.0, 15.8): cyl('metal', (u+.55, 22.85, z), .36, .3, 6, .08, '#8a6a3a', 'v')
    box('wood', 1.4, 26.7, 21.2, 23.1, 17.2, 18.6, DARK, .3); box('wood', 1.4, 26.7, .9, 2.8, 17.2, 18.6, DARK, .3)
    for u in (1.3, 24.9): box('wood', u, u+1.8, 2.85, 21.15, 17.3, 18.5, DARK, .3)
    box('smooth', 3, 25, 3, 21, 11.5, 14.6, '#8f7750', .3)
    # what is in it
    scroll(8.0, 8.0, 17.6, 2.0, 11.6, .35, 1.38, PAGE, ribbon=True)
    scroll(13.0, 7.0, 16.4, 1.5, 10.5, -.2, 1.25, PAGE2)
    scroll(6.6, 14.0, 17.0, 1.55, 9.0, -.5, .95, EDGE)
    scroll(14.5, 15.5, 16.3, 1.75, 16.0, 1.42, .0, PAGE2)
    with at(tr(19.6, 8.6, 14.4), rot('z', -.3), rot('y', .12)): bundle(4.6, 8.6, 8.0, PAGE2, (.2, -.2, .1, 0)); box('smooth', -.7, .7, -4.2, 4.2, 4.55, 4.85, RIB, 0)
    with at(tr(19.6, 16.0, 14.8), rot('z', .25), rot('x', -.18)): volume(9, 7.4, 2.4, OX, True)
    path = [(19.5, 18.6), (21.0, 19.3), (23.1, 18.9), (23.55, 16.6), (23.85, 12.4), (23.75, 9.6), (24.5, 8.4)]  # a leaf run over the front
    slab([[(9.2+.22*i*(x > 0)+x, v, z) for x in (-0., 2.6, 5.2)] for i, (v, z) in enumerate(path)], .25, PAGE, top=1)
    tail(20.4, 23.45, 8.0, 17.4, 1.7, .3, .5); prism('smooth', [(20.4+1.6*math.cos(a)*k, 16.6+1.7*math.sin(a)*k) for a, k in ((i*.7, 1+.16*math.sin(i*2.3)) for i in range(9))], 23.1, 23.95, .3, RIB)

def pool(cu, cv, z0, z1, R_, col, wob, n=20, s=1.0):  # wax run out: an uneven flat shape
    P = [(cu+R_*(1+wob*math.sin(3*a+.7)+wob*.6*math.sin(5*a))*math.cos(a), cv+R_*(1+wob*math.sin(3*a+.7)+wob*.6*math.sin(5*a))*math.sin(a)*s) for a in (2*math.pi*i/n for i in range(n))]
    loft('smooth', [at_z(P, z0), at_z(P, (z0+z1)/2), [((u-cu)*.9+cu, (v-cv)*.9+cv, z1) for u, v in P]], col, 0)
def taper(u, v, z, h, r, ph, lean=(0, 0), drips=2):  # a candle: a soft column, its rim burnt uneven, a few runs down it
    n = 12; A = [2*math.pi*i/n for i in range(n)]; lu, lv = lean
    def ring_(rr, zz, k, tip=0): return [(u+lu*k+rr*math.cos(a)*(1+.05*math.sin(2*a+ph+k*5)), v+lv*k+rr*math.sin(a)*(1+.05*math.sin(2*a+ph+k*5)), z+zz+tip*math.sin(a+ph)) for a in A]
    lip = min(.5, h*.12)
    loft('smooth', [ring_(r*1.35, 0, 0), ring_(r*1.04, min(.9, h*.3), .05), ring_(r*.9, h*.55, .55), ring_(r*.96, h-lip, 1, lip*.55), ring_(r*.86, h, 1, lip*.9), ring_(r*.45, h-lip*.8, 1)], WAXY, 0)
    for i in range(drips):
        a = ph+i*2.3+1.2; c, s = math.cos(a), math.sin(a); top = z+h+.6*lip*math.sin(a+ph); L = min(h*.75, h*(.34+.3*abs(math.sin(ph*3+i*2))))
        pts = [(u+lu*k+c*r*g, v+lv*k+s*r*g, top-L*q) for q, g, k in ((0, .82, 1), (.15, .98, 1), (.65, .94, .6), (.92, 1.02, .5), (1, .92, .5))]
        sweep('smooth', pts, circ(1, 7), None, '#f6dc9c', rad=[.16*r, .3*r, .19*r, .34*r, .08*r], jit=0)
    top = (u+lu, v+lv, z+h-lip*.7)
    tube('smooth', [top, (top[0]+.12, top[1], top[2]+.75)], .11, 4, INK, smooth=False, jit=0); flame(top[0]+.1, top[1], top[2]+.65, .95 if r > 1 else .8)

def candles():  # 24 x 24 x 18: a thin iron dish, a pool, candles of many ages
    c = (12, 12)
    lathe('metal', [(9.6, 0), (11.2, .45), (11.5, 1.2), (11.1, 1.25), (10.6, .75), (2, .7)], 24, (*c, 0), IRON)
    pool(11.6, 11.8, .6, 1.5, 9.0, WAXP, .11); pool(10.8, 10.6, 1.4, 2.3, 5.4, WAXY, .14)
    pool(16.6, 18.4, .4, 1.75, 3.0, WAXP, .16, 12, .9)  # over the dish's lip
    for u, v, h, r, ph, lean in ((10.2, 9.4, 11.8, 1.25, .4, (.0, 0)), (13.8, 10.8, 8.2, 1.5, 2.2, (.35, .1)), (8.4, 13.0, 6.4, 1.1, 4.1, (-.4, 0)), (12.0, 14.6, 3.6, 1.7, 1.3, (0, 0)), (16.8, 13.6, 5.4, .95, 3.3, (.3, .2))):
        taper(u, v, 2.0, h, r, ph, lean, 3 if h > 6 else 2)
    pool(6.8, 16.6, 1.3, 2.7, 1.7, WAXY, .1, 10); tube('smooth', [(6.8, 16.6, 2.6), (7.1, 16.7, 3.3)], .12, 4, INK, smooth=False)  # a stub gone out

def tongue(u, v, z, h, r, sway, col, ph=0.):  # a flame drawn: one bent tongue
    n = 9; R_ = []
    for q, k in ((0, .35), (.16, .9), (.34, 1.0), (.56, .66), (.78, .34), (1, .03)):
        du = sway*math.sin(q*3.6+ph)*q*1.6; R_.append([(u+du+r*k*math.cos(2*math.pi*i/n), v+r*k*.7*math.sin(2*math.pi*i/n), z+h*q) for i in range(n)])
    with ext(e=.62): loft('smooth', R_, col, 0)

def brazier():  # 14 x 14 x 26 from u 2: a slim iron stand, a shallow bowl, a few dark coals and one tall flame
    cu, cv = 9, 7
    for k in range(3):
        a = k*2.094+.55; P = lambda r, z: (cu+r*math.cos(a), cv+r*math.sin(a), z)
        tube('metal', [P(6.0, .5), P(4.6, .45), P(3.1, 2.8), P(1.7, 7.5), P(2.0, 11.5), P(4.6, 15.6), P(6.3, 17.4), P(6.9, 16.6)], .4, 5, IRON, n=3)
        tube('metal', [P(6.0, .5), P(6.9, .7), P(6.6, 1.7), P(5.7, 1.5)], .3, 5, IRON, n=3)
    ringz = lambda r, z, t, col: sweep('metal', [(cu+r*math.cos(2*math.pi*i/14), cv+r*math.sin(2*math.pi*i/14), z) for i in range(14)], circ(t, 5), (0, 0, 1), col, closed=True, jit=0)
    ringz(1.9, 7.8, .3, BRASS)
    lathe('metal', [(.5, 10.8), (1.6, 11.6), (4.2, 13.0), (5.8, 15.0), (6.2, 15.9), (5.7, 15.9), (4.8, 14.8), (1.0, 14.2)], 18, (cu, cv, 0), '#34343a'); ringz(6.15, 15.9, .3, BRASS)
    lathe('metal', [(.15, 8.4), (.75, 9.6), (.35, 10.9)], 8, (cu, cv, 0), BRASS)
    def coal(du, dv, z, s, hot):
        with ext(e=.22 if hot else 0):
            P = [(math.cos(a)*s*k, math.sin(a)*s*k) for a, k in ((i*1.05+du, 1+.22*math.sin(i*2.7+dv)) for i in range(6))]
            loft('smooth', [at_z(P, z, .7, cu+du, cv+dv), at_z(P, z+s*.55, 1.0, cu+du, cv+dv), at_z(P, z+s*1.15, .45, cu+du+.2, cv+dv)], '#501004' if hot else COAL, 0)
    for du, dv, s, h in ((-3.3, .4, 1.6, False), (3.1, 1.2, 1.7, False), (.4, 3.4, 1.5, False), (-1.2, -3.0, 1.5, False), (2.3, -2.3, 1.3, True), (-1.9, 2.4, 1.3, True), (.2, .1, 2.1, True)): coal(du, dv, 14.6, s, h)
    tongue(cu-.1, cv, 16.0, 9.0, 2.1, .9, '#b45208', .4); tongue(cu+2.3, cv+.9, 15.9, 4.8, 1.15, .7, '#b45608', 2.6); tongue(cu-2.4, cv+1.0, 15.8, 3.9, 1.0, -.7, '#b45008', 1.5)
    tongue(cu+.1, cv+1.55, 16.0, 4.2, 1.15, .45, '#c89018', 2.0)

def censer():  # 10 x 10 x 20 on its chains from the wall: a slim gothic lamp, three narrow lights in its belly
    cu, cv = 5, 5.2
    box('metal', 3.8, 6.2, 0, .6, 17.4, 20, IRON, .2)
    tube('metal', [(cu, .4, 18.0), (cu, 2.6, 19.7), (cu, 4.9, 19.7), (cu, cv+.2, 18.7)], .34, 6, IRON, n=4)
    for k in range(3):
        a = k*2.094+1.5708; tube('metal', [(cu, cv, 18.7), (cu+2.75*math.cos(a), cv+2.75*math.sin(a), 9.6)], .14, 4, BRASS, smooth=False, jit=0)
    def body(prof, col, mat='metal', n=8): loft(mat, [[(cu+r*math.cos(2*math.pi*i/n+.3927), cv+r*math.sin(2*math.pi*i/n+.3927), z) for i in range(n)] for r, z in prof], col, 0)
    body([(.12, 2.2), (.55, 3.0), (.22, 3.6), (.5, 4.1)], BRASS)
    body([(.5, 4.0), (2.1, 5.2), (2.55, 6.2)], IRON)
    body([(2.8, 6.15), (2.8, 6.6)], BRASS)
    body([(2.5, 6.55), (2.75, 8.0), (2.55, 9.3)], IRON)
    body([(2.85, 9.25), (2.85, 9.75)], BRASS)
    body([(2.5, 9.7), (1.7, 11.2), (.7, 13.0), (.3, 14.2)], IRON)
    body([(.3, 14.1), (.62, 14.7), (.1, 15.8)], BRASS)
    for k in range(8):  # the lights: a narrow pointed slot on every other face
        if k % 2: continue
        with at(tr(cu, cv, 0), rot('z', k*math.pi/4)):
            with ext(e=.5): prism('smooth', [(-.36, 6.9), (.36, 6.9), (.36, 8.4), (0, 9.05), (-.36, 8.4)], 2.45, 2.68, 0, '#b45408', 0)

def sealprop():  # 11 x 3 x 20: one thick blot of wax, two strips of parchment under it
    for u, lean, L, w, v, col in ((5.0, -1.7, 12.2, 2.5, .55, PAGE), (7.0, 1.4, 9.0, 2.2, .9, PAGE2)):
        P = [[(u+lean*k-w/2, v+b, 14-L*t), (u+lean*k+w/2, v+b, 14-L*t+f)] for t, b, k, f in ((0, 0, 0, 0), (.4, .5, .35, 0), (.75, .05, .75, 0), (1, .4, 1, 1.1))]
        slab(P, .25, col)
    def blot(r, v0, v1, col, wob, n, du=0, dz=0):
        P = [(6+du+r*(1+wob*math.sin(3*a+1)+wob*.7*math.sin(5*a+2))*math.cos(a), 14.2+dz+r*(1+wob*math.sin(3*a+1)+wob*.7*math.sin(5*a+2))*math.sin(a)) for a in (2*math.pi*i/n for i in range(n))]
        loft('smooth', [[(a, v0, b) for a, b in P], [(a, v1-.3, b) for a, b in P], [((a-6)*.86+6, v1, (b-14.2)*.86+14.2) for a, b in P]], col, 0, cap0=False)
    blot(2.9, .9, 1.9, RIB, .09, 10); blot(1.8, 1.8, 2.4, '#6e170f', .02, 7, .1, -.1); blot(.9, 2.3, 2.75, '#a82c1e', 0, 5, .1, -.1)

if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]
    for n, f, tris, bx in (('PAPER_STACK', paper_stack, (700, 160), (0, 16, 0, 14, 0, 24)), ('SCROLL_PILE', scroll_pile, (3300, 420), (0, 36, 0, 10, 0, 14)),
            ('BOOKS', books, (900, 180), (0, 20, 0, 14, 0, 18)), ('LOOSE_A', loose_a, (64, 20), (0, 10, 0, 20, 0, 1)), ('LOOSE_B', loose_b, (64, 20), (0, 8, 0, 25, 0, 1)),
            ('CRATE', crate, (2700, 350), (0, 28, 0, 24, 0, 24)), ('CANDLES', candles, (3300, 500), (0, 24, 0, 24, 0, 18)), ('BRAZIER', brazier, (2400, 420), (2, 16, 0, 14, 0, 26)),
            ('CENSER', censer, (900, 220), (0, 10, 0, 10, 2, 20)), ('SEAL', sealprop, (160, 60), (1, 11, 0, 3, 0, 20))):
        model(n, f, tris, bx)
    write(out)
