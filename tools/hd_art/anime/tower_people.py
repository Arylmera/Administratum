# Arcane Tower's five figures drawn as anime mages (after people.py, copied and adapted): tall slim apprentices in open
# robes under a bent pointed hat, their owl familiar, the hooded lookout, the old archmage.
import sys, os
sys.dont_write_bytecode = True  # nothing left beside the kit
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *
import kit, cloth as C, figures as P
from figures import RO, MA, TR, SA, ramp
import inspect
BACK = [(0, 0, 1)]  # which way the back of a hand looks
_src = inspect.getsource(P.hand)
for _a, _b in (('np.sign(round(up[2], 4) or 1)', 'np.sign(up.dot(np.array(BACK[0], float)))'), ("col, ratio=.5)", "col, ratio=RATIO[0])"), ("P.max(0)+1.2, .15,", "P.max(0)+1.2, .2,")):
    assert _a in _src, _a; _src = _src.replace(_a, _b)
RATIO = [.12]
exec(_src.replace('def hand(', 'def my_hand('))
SKIN, HAIR, EYE, LINE = .2, .3, .4, .5  # what the shader draws its own way (material.js vKind)
W_ = '#ffffff'
GOLD, GOLDH, BRIGHT, BROWN, WOOD, TEAL_LIT = '#d8a83a', '#ffd870', '#e4e8f2', '#3a2517', '#5a3a22', '#35d8c4'
@contextmanager
def kind(k):
    b = CUR[0]; n = len(b.x)
    try: yield
    finally:
        for x in b.x[n:]: x[:, 2] = k
def lerp(T, z): return [np.interp(z, [t[0] for t in T], [t[i] for t in T]) for i in range(1, len(T[0]))]
def ridge(x): x = x - np.floor(x); return np.where(x < .68, x/.68, (1-x)/.32)*2-1  # a pleat: a long face and a short one
def shade(k): return lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., k)[:, None]
def diamond(c, w, h, col, mat='metal', t=.35):  # a flat lozenge in the frame's (u, z), facing +v, its middle raised
    u, v, z = c; prism(mat, [(u, z+h), (u-w, z), (u, z-h), (u+w, z)], v, v+t, .12, col, 0)
def ball(c, r, col, mat='smooth', seg=8, k=5): lathe(mat, [(max(.02, r*math.sin(a)), -r*math.cos(a)) for a in np.linspace(0, math.pi, k)], seg, c, col, jit=0)
def lock(Q, w, col, ref=(0, 1, .25), mat='smooth', n=4):  # a large lock: full at the root, to a point
    Q = cat(Q, n); m = len(Q); sweep(mat, Q, [(.62*w, 0), (.25*w, .34), (-.25*w, .34), (-.62*w, 0), (0, -.2)], ref, col, rad=[max(.05, 1-(i/(m-1))**2.2) for i in range(m)], jit=0)

# ---------------------------------------------------------------- the apprentice
BODY = [(1.5, 7.7, 6.9), (10, 6.0, 5.3), (19, 4.6, 3.9), (22.6, 3.95, 3.15), (27, 5.15, 3.6), (30.6, 5.8, 3.6), (32.2, 4.7, 3.1), (33.6, 2.4, 2.2)]  # height, half width, half depth
WAIST = 22.6
def coat_at(a, z, dz=0, out=0.):  # the robe's face at the angle a (0: before), z on a standing body
    rx, ry = lerp(BODY, z); k = np.clip((WAIST-2-z)/19, 0, 1)**1.15; f = ridge(a*8/(2*math.pi)+.22*math.sin(a*2)+.1)*1.1*k
    return (float((rx+f+out)*math.sin(a)), float(-(ry+f*.9+out)*math.cos(a)), float(z+dz))
def hem(W=WAIST): return lambda V: np.stack([np.zeros(len(V))]*3+[ramp(-V[:, 2], -W*.95, -.5)], 1)
def coat(z0=2.4, dz=0, sit=False):
    top = 33.4; lo = 19.5 if sit else z0; n = 11; m = 36; part = None if sit else hem()
    def f(r, c):
        z = top-r*(top-lo); o = math.radians(3+17*float(np.clip((WAIST-z)/20, 0, 1))); return coat_at(o+(2*math.pi-2*o)*(1-c), z, dz)
    p = C.Panel(n, m, f)
    with ext(tint=MA): C.sew(p, p.V, thick=.35, rows=(0, n-2), part=part, shade=shade(.3))
    with ext(tint=TR):
        if not sit: C.sew(p, p.V, thick=.4, proud=.14, rows=(n-2, n-1), part=hem())
        for c in ((0, 1), (m-2, m-1)): C.sew(p, p.V, thick=.4, proud=.14, rows=(0, n-1), cols=c, part=part, inside=False)
    if not sit:  # the rank on the hem: a band above it, two
        for rank, z, tint in ((2, 6.0, RO), (3, 8.6, TR)):
            q = C.Panel(2, m, lambda r, c, z=z: coat_at(math.radians(16)+(2*math.pi-math.radians(32))*(1-c), z-r*1.2, dz, .3))
            with ext(tint=tint, rank=rank): C.sew(q, q.V, thick=.25, part=part, inside=False)
def under(z0=3.0):  # the long tunic seen in the robe's opening, the same colour in shade
    p = C.Panel(7, 14, lambda r, c: coat_at(math.radians(48)-math.radians(96)*c, WAIST-r*(WAIST-z0), 0, -1.15), False)
    with ext(tint=MA): C.sew(p, p.V, col='#8c8ca4', thick=.3, part=hem(), shade=shade(.3), inside=False)
def stole(z0, dz=0, sit=False):  # two bands from the neck, one each side of the robe's opening
    for s in (-1, 1):
        n = 9
        def f(r, c, s=s):
            z = 33.2-r*(33.2-z0); rx = lerp(BODY, z)[0]; a = s*(.42+.16*math.sin(min(1, r*2)*math.pi/2)*(4/rx))-(c-.5)*2.0/rx; return coat_at(a, z, dz, .42)
        p = C.Panel(n, 3, f)
        with ext(tint=SA): C.sew(p, p.V, thick=.25, rows=(0, n-2), part=None if sit else hem(), inside=False)
        with ext(tint=TR): C.sew(p, p.V, thick=.3, proud=.1, rows=(n-2, n-1), part=None if sit else hem(), inside=False)
def arm(s, S, E, W, dz=0, weight=1.):
    S, E, W = (np.array(q, float) for q in (S, E, W)); BACK[0] = (0, 0, 1) if W[2] > 21.5 or W[1] < -10 else (s, 0, 0); d = (W-E)/np.linalg.norm(W-E); path = [np.array(q) for q in cat([tuple(S), tuple(E), tuple(W)], 5)]; n = len(path)
    w = lambda V: weight*ramp(np.linalg.norm(V-S, axis=1), .6, 3.2)
    part = (lambda V: np.stack([0*w(V), w(V), 0*w(V), 0*w(V)], 1)) if s < 0 else (lambda V: np.stack([0*w(V), 0*w(V), w(V), 0*w(V)], 1))
    t = np.linspace(0, 1, n); rad = np.interp(t, [0, .2, .46, .6, .8, 1], [1.95, 2.2, 1.7, 1.95, 2.35, 3.15]); flip = lambda q: (q[0], -q[1], q[2])
    def tube_(i0, i1, g, tint, col=W_, caps=True):
        with ext(tint=tint):
            b = CUR[0]; k = len(b.p); sweep('cloth', [flip(q) for q in path[i0:i1]], circ(1, 9), None, col, rad=[r+g for r in rad[i0:i1]], jit=0, caps=caps); b.p[k:] = [part(V) for V in b.v[k:]]
    tube_(0, n, 0, MA); tube_(n-2, n, .18, TR, caps=False)
    with ext(part=(0, weight, 0, 0) if s < 0 else (0, 0, weight, 0)):
        with kind(SKIN): my_hand(W+d*1.35, d, (-s, 0, .25) if abs(d[2]) < .7 else (0, -1, 0), .9, '#e8c3a4')
def mantle(dz=0, col=None, trim=None, tint=(RO, TR), scale=1., grid=(7, 34)):  # short, cut to a point behind and over each arm
    (n, m), gap = grid, math.radians(14)
    def f(r, c):
        a = gap+(2*math.pi-2*gap)*(1-c); q = math.sin(min(1, r*1.75)*math.pi/2); drop = max(0, (r-.3)/.7); L = 5.6+1.9*max(0, -math.cos(a))**3+.9*abs(math.sin(a))**4
        w = ridge(a*6/(2*math.pi)+.3)*.5*drop; x = (2.5+4.85*q+1.05*drop+w)*math.sin(a)*scale; y = -(2.35+2.35*q+1.05*drop+w)*math.cos(a)*scale+.1; return (x, y, 33.8-1.9*q**2-drop*L+dz)
    p = C.Panel(n, m, f)
    def lift(V): x = np.abs(V[:, 0]); w = .42*ramp(x, 4.4, 8.2); z = 0*w; return np.stack([z, np.where(V[:, 0] < 0, w, 0), np.where(V[:, 0] > 0, w, 0), z], 1)
    def paint(i, c): return (dict(tint=tint[i]), W_) if tint else ({}, c)
    e, c = paint(0, col)
    with ext(**e): C.sew(p, p.V, col=c, thick=.35, rows=(0, n-2), cols=(1, m-2), part=lift, shade=shade(.3))
    e, c = paint(1, trim)
    with ext(**e):
        C.sew(p, p.V, col=c, thick=.4, proud=.13, rows=(n-2, n-1), part=lift)
        for k in ((0, 1), (m-2, m-1)): C.sew(p, p.V, col=c, thick=.4, proud=.13, rows=(0, n-2), cols=k, part=lift, inside=False)
def belt(dz=0):
    rx, ry = lerp(BODY, WAIST); sweep('leather', [((rx+.35)*math.sin(a), (ry+.35)*math.cos(a), WAIST+dz) for a in np.linspace(0, 2*math.pi, 25)[:-1]], [(-.3, -.75), (.3, -.75), (.3, .75), (-.3, .75)], (0, 0, 1), '#4a2f1e', closed=True, jit=0)
    with at(tr(0, ry+.75, WAIST+dz)): diamond((0, -.2, 0), 1.1, 1.3, GOLD)
def boot(K, F, part, col='#2b2024', ratio=.13):  # a leg from the knee to the ground
    def f(X): return smin(cap(X, K, (F[0], F[1], 1.6), 1.5, 1.15), smin(ell(X, (F[0], F[1]-1.0, .8), (1.2, 2.3, .9)), ell(X, (F[0], F[1], 1.0), (1.15, 1.2, 1.15)), .4), .5)
    lo = np.minimum(K, (F[0], F[1], 0))-2.6; hi = np.maximum(K, (F[0], F[1], 0))+2.6; sdf('smooth', f, lo, hi, .45, col, part=part, ratio=ratio)

HZ = 38.0  # the head's middle: its eyes 6.4 above the arms' pivot, where the shader grades them
def front(f, u, z):
    y = np.linspace(-5, 1, 601); d = f([np.full_like(y, u), y, np.full_like(y, z)]); i = np.argmax(d < 0) if (d < 0).any() else np.argmin(d); return -float(y[i])
def skull_at(X):
    x, y, z = X; o = smin(ell(X, (0, .35, HZ+.35), (2.65, 2.95, 2.95)), ell(X, (0, -.75, HZ-1.55), (1.85, 1.75, 1.75)), .9); o = smin(o, ell(X, (0, -1.75, HZ-2.75), (.62, .6, .55)), .85)
    return smin(o, cap(X, (0, -2.55, HZ-.75), (0, -2.98, HZ-1.12), .08, .16), .3)
def decal(pts, col, up, k):  # a flat shape laid on the face: pts (u, z) round it, convex
    at_ = lambda u, z: (u, front(skull_at, u, z)+up, z); c = np.mean(pts, 0); V = [at_(*c)]+[at_(*q) for q in pts]; n = len(pts); V = np.array(V)*(1, -1, 1); F = [(0, 1+i, 1+(i+1) % n) for i in range(n)]
    if np.cross(V[2]-V[1], V[0]-V[1])[1] > 0: F = [f[::-1] for f in F]
    with kind(k): add('smooth', V, F, np.zeros((3*n, 2)), col, 0)
def stroke(top, low, col, up, k=LINE):
    for a, b, c, d in zip(top, top[1:], low[1:], low): decal([a, b, c, d], col, up, k)
def skin(col, ratio=.12):
    with kind(SKIN): sdf('smooth', skull_at, (-3.4, -3.8, HZ-4), (3.4, 4, HZ+3.8), .24, col, ratio=ratio)
def eyes(iris=EYE, ic='#ffffff', tall=1., brow='#3a2a26', lash='#1c1518'):
    for s in (-1, 1):
        c = (s*1.17, HZ-.62); o = lambda pts, s=s: [(c[0]+s*a, c[1]+b*tall) for a, b in pts]
        decal(o([(-.62, -.05), (-.5, .36), (-.1, .56), (.35, .54), (.68, .3), (.66, -.1), (.45, -.45), (.05, -.56), (-.38, -.46)]), '#fbf6ef', .03, LINE)
        decal(o([(.05+.44*math.cos(t), .56*math.sin(t)) for t in np.linspace(0, 2*math.pi, 11)[:-1]]), ic, .06, iris)
        decal(o([(.05+.43*math.cos(t), .06+.5*math.sin(t)) for t in np.linspace(0, math.pi, 7)]), '#22262e', .085, LINE)
        decal(o([(.05+.17*math.cos(t), -.05+.24*math.sin(t)) for t in np.linspace(0, 2*math.pi, 7)[:-1]]), '#14161c', .1, LINE)
        decal(o([(-.12+.13*math.cos(t), .25+.15*math.sin(t)) for t in np.linspace(0, 2*math.pi, 6)[:-1]]), '#ffffff', .125, LINE)
        T = [(-.72, .02), (-.55, .42), (-.12, .66), (.36, .66), (.76, .4), (1.0, .2)]; L = [(-.66, .0), (-.46, .3), (-.1, .46), (.34, .44), (.66, .2), (.78, .02)]; stroke(o(T), o(L), lash, .11)
        stroke(o([(-.1, -.56), (.3, -.52), (.6, -.3)]), o([(-.1, -.63), (.32, -.6), (.66, -.34)]), '#5a3a34', .09)
        stroke(o([(-.7, .98), (-.1, 1.2), (.8, 1.08)]), o([(-.66, .82), (-.1, 1.02), (.8, 1.04)]), brow, .09)
def mouth(col='#8a4a40'):
    m = HZ-2.12; stroke([(-.42, m+.02), (0, m-.03), (.42, m+.03)], [(-.4, m-.05), (0, m-.13), (.4, m-.04)], col, .06)
    stroke([(-.05, HZ-1.2), (.16, HZ-1.24)], [(-.02, HZ-1.27), (.12, HZ-1.29)], '#b57a62', .1)
def on_head(u, z, out=.35): return (u, front(skull_at, float(np.clip(u, -2.2, 2.2)), HZ+max(z, -1.9))+out-(.25 if abs(u) > 2 else 0), HZ+z)
def face(dz=0):
    with at(tr(0, 0, dz)), ext(part=(1, 0, 0, 0)):
        skin('#f6cfae'); eyes(); mouth()
        with kind(HAIR):  # the fringe from under the brim, a long lock before each ear
            for a, b, c, w in (((-1.7, 2.7), (-2.25, 1.1), (-1.95, -.25), 1.1), ((-.8, 3.0), (-1.3, 1.4), (-.85, .15), 1.2), ((.2, 3.1), (-.15, 1.5), (.35, .3), 1.15), ((1.0, 3.0), (1.05, 1.45), (1.45, .2), 1.05), ((1.8, 2.7), (2.15, 1.1), (2.2, -.35), 1.0)):
                lock([on_head(u, z) for u, z in (a, b, c)], w, W_)
            for s, z in ((-1, -4.3), (1, -3.6)): lock([on_head(s*2.2, 1.9), on_head(s*2.85, -.5), on_head(s*2.6, -2.4), (s*2.75, 2.0, HZ+z)], 1.0, W_, n=3)
            def mass(X):
                q = ell(X, (0, 1.0, HZ-.1), (3.2, 2.95, 3.5)); q = smax(q, -ell(X, (0, -2.3, HZ-.9), (3.1, 3.2, 3.9)), .3); return smax(q, HZ-2.6-X[2], .3)
            sdf('smooth', mass, (-3.8, -2.8, HZ-3.2), (3.8, 4.6, HZ+3.8), .45, W_, ratio=.09)
            for a, L, w in ((-1.9, 4.6, 1.7), (-1.15, 5.8, 2.1), (-.35, 5.2, 2.2), (.45, 6.2, 2.1), (1.2, 5.0, 2.0), (1.95, 4.4, 1.6)):  # behind, to the nape
                sa, ca = math.sin(a), math.cos(a); lock([(2.7*sa, -(2.6*ca+.9), HZ+.4), (3.35*sa, -(3.3*ca+.9), HZ-2.2), (3.0*sa, -(3.3*ca+1.1), HZ-L+1.2), (3.9*sa, -(3.9*ca+1.1), HZ-L)], w, W_, (-sa, -ca, 0), n=3)
    with kind(SKIN), ext(part=(1, 0, 0, 0)): lathe('smooth', [(1.2, 0), (1.1, 2.4)], 10, (0, -.2, 33.2+dz), '#e2b28f', jit=0)
def collar(dz=0):
    def f(r, c):
        a = math.radians(32)+math.radians(296)*c; q = 2.05+.75*r; h = 33.0+r*(1.5+.8*max(0, -math.cos(a)))
        return (q*math.sin(a), -q*.95*math.cos(a)+.1, h+dz)
    p = C.Panel(3, 14, f)
    with ext(tint=RO): C.sew(p, p.V, thick=.3, shade=shade(.55))
    q = C.Panel(2, 14, lambda r, c: f(1+r*.14, c))
    with ext(tint=TR): C.sew(q, q.V, thick=.4, proud=.08, inside=False)

def hat(z, felt=None, lean=0.):  # z: the brim's middle; felt: (felt, band, edge, under) for who wears no livery
    rb = 6/10
    def at_(r, c):
        a = 2*math.pi*(1-c); s, f = math.sin(a), math.cos(a)
        if r <= rb+1e-6:
            t = 1-r/rb; bend = max(0, t-.6)/.4
            q = 3.05*(1-t)**.8+.14; q *= 1-.13*math.exp(-((t-.52)/.09)**2)*(.6-.4*f)
            x, y, h = 3.4*t**2.6+q*s, 4.6*t**2.2-q*f, 11.6*t-3.2*bend**2
        else:
            g = (r-rb)/(1-rb); q = 3.05+3.3*g
            x, y = q*s*1.05, -q*f; h = .1+.35*g-1.1*g*g*(1-max(0, f))+.3*g*g*math.sin(2*a+.9)
        return (x, y+.55, z+h-(.2+lean)*y)
    p = C.Panel(11, 24, at_, True); V = p.V
    head_ = lambda P: np.stack([np.ones(len(P)), *[np.zeros(len(P))]*3], 1)
    paint = lambda t, i: ({}, felt[i]) if felt else (dict(tint=t), W_)
    with ext(part=(1, 0, 0, 0)):
        e, c = paint(MA, 0)
        with ext(**e): C.sew(p, V, col=c, thick=.3, part=head_, rows=(0, 6), inside=False); C.sew(p, V, col=c, thick=.3, part=head_, rows=(6, 9), shade=shade(.45))
        e, c = paint(TR, 2)
        with ext(**e): C.sew(p, V, col=c, thick=.34, proud=.03, part=head_, rows=(9, 10), shade=shade(.6))
        e, c = paint(RO, 1)
        with ext(**e): sweep('cloth', [(x*1.07, -((y-.55)*1.07+.55), z_+.1) for x, y, z_ in V[5]], [(-.25, -.7), (.25, -.7), (.25, .7), (-.25, .7)], (0, 0, 1), c, closed=True, jit=0)
        fv = front_of(V[5])
        if not felt:
            with ext(rank=2): diamond((0, fv+.2, V[5][:, 2].mean()+.9), .9, 1.25, BRIGHT, 'smooth')
            with ext(rank=3): diamond((0, fv, V[5][:, 2].mean()+.9), 1.35, 1.8, GOLD)
        else: diamond((0, fv+.2, V[5][:, 2].mean()+.9), 1.1, 1.5, GOLD)
        tip = V[0].mean(0); T = (float(tip[0]), -float(tip[1]), float(tip[2]))  # the crystal hung at the tip
        tube('metal', [T, (T[0]+.3, T[1]-.2, T[2]-1.6)], .13, 4, GOLD, smooth=False)
        with ext(e=.45 if felt else STORM): lathe('smooth', [(.02, -1.15), (.7, 0), (.02, .8)], 4, (T[0]+.3, T[1]-.2, T[2]-2.4), TEAL_LIT if felt else W_, jit=0)
def front_of(row): return float(-row[:, 1].min())+.15  # the v of a ring's front

def robe_top(dz=0, sit=False):
    belt(dz); stole(20.5 if sit else 9.5, dz, sit); collar(dz); mantle(dz)
    with ext(e=STORM): lathe('smooth', [(.02, -1.15), (.75, 0), (.02, 1.0)], 4, (0, 4.75, 31.2+dz), W_, jit=0)  # the crystal at the throat: the model's colour
    diamond((0, 4.05, 31.2+dz), 1.15, 1.55, GOLD)
    with ext(rank=3):
        for s, i in ((-1, 1), (1, 2)):
            part = [0, 0, 0, 0]; part[i] = .3
            with at(tr(s*6.35, 0, 31.3+dz), rot('y', s*.75)), ext(part=tuple(part)): lathe('metal', [(1.9, 0), (1.7, .6), (.9, 1.15), (.05, 1.35)], 10, (0, 0, 0), GOLD, jit=0)
        P.chain([(-3.6, 4.5, 30+dz), (0, 5.2, 27.9+dz), (3.6, 4.5, 30+dz)], .28, GOLD, 6)
    # behind, on the mantle: the rank
    with at(tr(0, -5.3, 28.3+dz), rot('z', math.pi), rot('x', -.2)):
        with ext(rank=2): diamond((0, .15, 0), 1.3, 2.1, BRIGHT, 'smooth')
        with ext(rank=3): diamond((0, -.15, 0), 2.1, 3.0, GOLD)
def book(dz=0):  # a spell book at the belt: the second rank and up
    with ext(rank=2), at(tr(5.1, 1.5, WAIST+dz-.4), rot('z', -1.25)):
        box('leather', -1.5, 1.5, .1, 1.45, -5.6, -1.4, '#5c2a5c', .25); box('cloth', -1.3, 1.6, .35, 1.2, -5.4, -1.6, '#e8dcb8', .1)
        diamond((0, 1.45, -3.5), .65, .9, GOLD); tube('leather', [(0, .6, 0), (0, .8, -1.5)], .2, 4, BROWN, smooth=False)
def scribe_body(dz=0):
    under(); coat(); robe_top(); book()
    for s in (-1, 1): arm(s, (s*5.3, .2, 30.9), (s*7.1, .9, 25.2), (s*6.5, -2.4, 20.3))
    face(); hat(HZ+2.3)
def scribe():
    for s in (-1, 1): boot((s*2.0, .2, 14), (s*2.25, .2-.5*s, 0), hem())
    scribe_body()
SLAP = ((0, 18.6, 4.3, 3.6), (-.8, 17.2, 4.8, 3.3), (-3.0, 15.6, 5.0, 2.5), (-6.0, 15.2, 4.9, 2.2), (-8.0, 15.1, 4.9, 2.2), (-9.4, 14.0, 4.8, 2.2),
        (-9.8, 11.5, 4.8, 2.0), (-9.6, 8.5, 5.0, 2.1), (-9.6, 6.2, 5.4, 2.3), (-9.6, 4.8, 5.8, 2.5), (-9.6, 2.8, 6.3, 2.8))
def scribe_sit():
    dz = -3.6
    for s in (-1, 1): boot((s*2.3, -7.6, 13.2), (s*2.5, -7.9, 0), None)
    p = mlap(SLAP, 24, ((4.4, 14.0), (2.6, 10.8)))
    with ext(tint=MA): C.sew(p, p.V, thick=.35, rows=(0, p.n-2), shade=shade(.3), inside=2)
    with ext(tint=TR): C.sew(p, p.V, thick=.4, proud=.13, rows=(p.n-2, p.n-1), inside=False)
    for rank, i, tint in ((2, 7, RO), (3, 8, TR)):  # the rank above the hem
        q = C.Panel(2, 13, lambda r, c, i=i: tuple((p.V[i]*(1-.3-.45*r)+p.V[i+1]*(.3+.45*r))[(18+int(round(c*12))) % p.m]+np.array((0, -.3, 0))), False)
        with ext(tint=tint, rank=rank): C.sew(q, q.V, thick=.2, inside=False)
    coat(dz=dz, sit=True); robe_top(dz, True); book(dz)
    for s in (-1, 1): arm(s, (s*5.3, .2, 31+dz), (s*7.4, -4.6, 21.8), (s*4.4, -11.6, 20.9))
    face(dz); hat(HZ+2.3+dz)
    box('wood', -3.8, 3.8, -3.4, 3.4, 10.6, 12, '#4a2f1c', .4); [box('wood', s*2.7-.6, s*2.7+.6, t*2.4-.6, t*2.4+.6, 0, 11, '#33200f', .2) for s in (-1, 1) for t in (-1, 1)]

# ---------------------------------------------------------------- the familiar: the owl, sleek, in a few large shapes
TEAL, DEEP, SEA, PALE, BEAK = '#2a948a', '#186a70', '#38a89a', '#c4ecde', '#f09428'
def blade(P, w, col, ref=(0, -1, 0), n=4, mat='cloth'):  # one large feather plane along P (u, v, z), widest at a third
    Q = cat(P, n); m = len(Q); sweep(mat, Q, [(w, 0), (0, .3), (-w, 0), (0, -.14)], ref, col, rad=[max(.06, math.sin(math.pi*min(1, .2+.8*i/(m-1)))**.75) for i in range(m)], jit=0)
def adept():
    def f(X):
        b = smin(ell(X, (0, .3, 14.0), (4.3, 3.7, 6.2)), ell(X, (0, -.1, 21.6), (5.0, 4.2, 4.5)), 2.2); return smin(b, cap(X, (0, .6, 11), (0, 2.6, 8.6), 2.6, .5), 1.2)
    def col(Pn):
        x, y, z = Pn[:, 0], Pn[:, 1], Pn[:, 2]; front_ = ramp(-y, 1.2, 2.0)
        breast = front_*ramp(1-((x/3.4)**2+((z-14)/5.0)**2), 0, .18)
        for i, zz in enumerate((15.6, 13.3, 11.2)):  # two or three scallops across the breast
            breast = breast*(1-.45*np.exp(-((z-zz-.9*np.abs(np.sin(x*1.5+i*1.6)))/.28)**2))
        c = np.outer(ramp(z, 9, 25), hexc(TEAL)-hexc(DEEP))+hexc(DEEP)
        return c+(hexc(PALE)-c)*breast[:, None]
    sdf('cloth', f, (-6, -5, 7), (6, 5.5, 27), .36, TEAL, colf=col, ratio=.085)
    with ext(part=(1, 0, 0, 0)):
        for s in (-1, 1):
            # the face disc: one flat pale shape round each eye, a dark lid slanted over it
            u, z = s*2.15, 21.6
            disc = [(u+2.25*math.cos(a)*(1+.18*max(0, s*math.cos(a))), z+2.25*math.sin(a)*(1+.1*math.sin(a))) for a in np.linspace(0, 2*math.pi, 15)[:-1]]
            prism('smooth', disc, 3.45, 4.15+.05*s, .3, PALE, 0)
            with ext(e=STORM): lathe('smooth', [(1.42, 0), (1.3, .35), (.8, .6), (.02, .7)], 12, (u*.96, 4.1, z), W_, 'v', jit=0)
            ball((u*.86, 4.85, z-.1), .55, '#0c1a20'); ball((u*.86-.3, 5.35, z+.25), .17, W_, seg=5, k=4)
            blade([(u-s*1.9, 4.75, z+.9), (u, 5.15, z+1.55), (u+s*2.2, 4.3, z+1.9)], .55, DEEP, n=3)
            # ear tufts: two planes each, swept out
            blade([(s*2.6, 1.2, 24.6), (s*4.2, .9, 27.2), (s*5.6, .4, 28.6)], 1.25, DEEP)
            blade([(s*2.0, 1.6, 25.0), (s*2.7, 1.5, 27.4), (s*3.2, 1.0, 28.9)], .75, SEA)
            with ext(tint=TR): blade([(s*4.5, 1.05, 27.4), (s*5.2, .8, 28.3), (s*5.95, .5, 28.95)], .55, W_)
        blade([(0, 4.6, 21.0), (0, 5.55, 20.1), (0, 5.2, 18.9)], .85, BEAK, (0, 1, .4), mat='smooth')
        with ext(rank=2): diamond((0, 3.55, 24.5), .7, 1.1, BRIGHT, 'smooth')
        with ext(rank=3): diamond((0, 3.3, 24.5), 1.1, 1.7, GOLD)
    for s in (-1, 1):  # the wings: three layers of long planes
        with ext(part=(0, .5, 0, 0) if s < 0 else (0, 0, .5, 0)):
            for out, z0, L, w, col_ in ((0, 17.4, 10.4, 1.7, DEEP), (.45, 18.0, 7.6, 1.8, TEAL), (.85, 18.6, 4.8, 1.75, SEA)):
                for k, (dv, kk) in enumerate(((1.3, .82), (-.4, 1.0), (-2.1, .9))):
                    blade([(s*(3.9+out), dv*.5, z0+.6-k*.15), (s*(5.3+out), dv*.9-.4, z0-L*kk*.45), (s*(4.7+out+.5*k), dv-1.6, z0-L*kk)], w, col_, (s, 0, .2))
    for tint, z0, drop, q0, q1, pr in ((RO, 19.0, 3.4, 4.3, 5.9, 0.), (MA, 19.5, 2.2, 4.2, 5.4, .2)):  # the capelet, in the livery
        def at_(r, c, z0=z0, drop=drop, q0=q0, q1=q1, pr=pr):
            a = 2*math.pi*(1-c); q = q0+(q1-q0)*r+pr; point = abs(ridge(a*5/(2*math.pi)+.5))
            return (q*math.sin(a)*1.02, -q*.9*math.cos(a)-.1, z0-r*(drop+.9*point+1.2*max(0, -math.cos(a))))
        p = C.Panel(4, 30, at_, True)
        with ext(tint=tint): C.sew(p, p.V, thick=.3, shade=shade(.4))
    with ext(tint=SA):
        v = 5.7
        for s in (-1, 1):
            blade([(0, v, 17.4), (s*1.3, v+.2, 15.7), (s*1.7, v-.3, 13.6)], .6, W_, n=3)
            blade([(0, v, 17.4), (s*1.5, v+.2, 18.3), (s*2.7, v-.3, 17.8)], .75, W_, n=3)
    with ext(tint=TR): ball((0, 6.0, 17.4), .7, W_, 'metal', 8, 6)
    for k in (-1, 0, 1): blade([(k*1.1, -2.6, 11.4), (k*2.4, -4.6, 8.4), (k*3.4, -5.6, 5.6+abs(k)*1.2)], 1.5, DEEP if k else TEAL, (0, -1, .5))
    for ph, r0, col_, e in ((0, 2.0, TEAL, .2), (2.1, 1.1, SEA, .35), (4.2, .75, PALE, .5)):  # the wisp it rides on
        Q = cat([(1.9*math.sin(ph+t*5.2)*math.sin(t*math.pi*.9), .2+1.6*math.cos(ph+t*5.2)*math.sin(t*math.pi*.9), 9.4-9.2*t) for t in np.linspace(0, 1, 7)], 2)
        with ext(e=e): sweep('smooth', Q, circ(r0, 5), None, col_, rad=[max(.06, (1-i/(len(Q)-1))**1.3) for i in range(len(Q))])
    with ext(rank=2): diamond((0, -5.05, 17.0), 1.0, 1.6, BRIGHT, 'smooth')
    with ext(rank=3): diamond((0, -4.85, 17.0), 1.7, 2.5, GOLD)

# ---------------------------------------------------------------- the lookout
CLOAK, LINING, TUNIC, HIDE, TAN, GRIZ, GRIZD = '#73492a', '#3d2614', '#4a4632', '#382314', '#d2a27c', '#b8aa98', '#8a7a68'
def hood(dz, col, edge):
    Q = np.array((0, .4, HZ+.1+dz)); B = np.array((0, .93, -.36)); B /= np.linalg.norm(B); Rr = np.array((3.5, 4.0, 3.95))
    def rim(a): c = math.cos(a); return np.array(((3.05*math.sin(a)*(1+.12*max(0, -c))), -2.75-.75*max(0, c)**2+.5*max(0, -c), 3.25*c if c > 0 else 4.4*c))
    def hang(r, c):
        a = 2*math.pi*c; u0 = rim(a); l = np.linalg.norm(u0); u = P.dirs(u0/l, B, r*.995); s = min(1, r*4); peak = max(0, u.dot((0, .86, .5)))**5
        return Q+u*(l*(1-s)+Rr*s)+np.array((0, 2.2, -1.1))*peak+u*.22*math.sin(5*a)*math.sin(math.pi*r)**2
    q = C.Panel(9, 22, hang, True); part = lambda V: np.stack([ramp(V[:, 2], 33.6+dz, 36+dz), *[np.zeros(len(V))]*3], 1)
    C.sew(q, q.V, col=col, thick=.4, rows=(1, None), part=part, shade=shade(.25))
    C.sew(q, q.V, col=edge, thick=.5, proud=.14, rows=(0, 1), part=part, shade=shade(.4))
def lantern(c):
    u, v, z = c
    with ext(e=.85): lathe('smooth', [(.02, -1.3), (.85, -.5), (.65, .5), (.02, 1.6)], 6, c, '#ffc860', jit=0)
    for dz, p in ((-2.1, [(.02, 0), (1.5, .2), (1.75, .7), (1.4, .8)]), (1.7, [(1.9, 0), (1.3, .7), (.35, 1.4), (.02, 1.6)])): lathe('metal', p, 8, (u, v, z+dz), '#4a3a20')
    for i in range(4): a = i*math.pi/2+math.pi/4; tube('metal', [(u+1.4*math.cos(a), v+1.4*math.sin(a), z-1.4), (u+1.4*math.cos(a), v+1.4*math.sin(a), z+1.8)], .17, 4, GOLD, smooth=False)
def hourglass():
    for dz in (-2.0, 1.6): lathe('wood', [(.02, 0), (1.35, .05), (1.35, .45), (.02, .5)], 7, (0, 0, dz), WOOD)
    lathe('smooth', [(.95, -1.5), (.85, -.9), (.18, 0), (.85, .9), (.95, 1.6)], 6, (0, 0, 0), '#bcd4dc', jit=0)
    lathe('smooth', [(1.0, -1.5), (.6, -.8), (.02, -.55)], 6, (0, .06, 0), '#e0b050', jit=0)
    for a in (.5, 2.6, 4.7): tube('metal', [(1.2*math.cos(a), 1.2*math.sin(a), -1.6), (1.2*math.cos(a), 1.2*math.sin(a), 1.65)], .14, 4, GOLD, smooth=False)
CL = [(8.5, 9.6, 7.8), (16, 8.4, 6.8), (23, 7.0, 5.0), (28, 7.0, 4.6), (31.5, 7.0, 4.3), (33.2, 4.6, 3.6), (35, 2.9, 2.9)]  # the cloak
def cloak():
    n, m = 10, 30
    def f(r, c):
        z = 35-r*26.5; o = math.radians(np.interp(z, [8.5, 20, 29, 32, 35], [66, 50, 34, 30, 30])); a = o+(2*math.pi-2*o)*(1-c); rx, ry = lerp(CL, z)
        k = np.clip((30-z)/20, 0, 1); g = ridge(a*7/(2*math.pi)+.15)*1.15*k
        return (float((rx+g)*math.sin(a)), float(-(ry+g*.9)*math.cos(a)+.3), float(z))
    p = C.Panel(n, m, f)
    part = lambda V: np.stack([0*V[:, 0], 0*V[:, 0], 0*V[:, 0], ramp(-V[:, 2], -20, -8)], 1)
    C.sew(p, p.V, col=CLOAK, thick=.45, rows=(0, n-2), part=part, shade=shade(.3))
    C.sew(p, p.V, col=LINING, thick=.5, proud=.14, rows=(n-2, n-1), part=part)
    for c in ((0, 1), (m-2, m-1)): C.sew(p, p.V, col=LINING, thick=.5, proud=.14, cols=c, rows=(0, n-2), part=part, inside=False)
    q = C.Panel(2, m, lambda r, c: tuple(np.add(f((n-3+r*.55)/(n-1), c), (0, 0, 0))*np.array((1.035, 1.035, 1))))
    with ext(tint=TR, rank=2): C.sew(q, q.V, thick=.3, part=part, inside=False)
WATCH_STAFF = [12.0, 8.0]  # where his staff stands (u, v): watch() sets it for the far shape
def watch():
    dz = .8
    for s in (-1, 1):
        boot((s*2.4, .2, 14), (s*3.0, .2-.6*s, 0), hem(), HIDE)
        lathe('leather', [(1.75, 0), (2.15, .25), (2.05, 1.5), (1.6, 1.7)], 9, (s*2.75, -.2, 7.4), '#5a3820', jit=0)
    T = [(11, 5.6, 4.6), (20, 4.4, 3.5), (26, 5.0, 3.7), (30.8, 5.9, 3.8), (33.8, 2.6, 2.4)]
    def tun(r, c):
        z = 33.8-r*22.8; a = 2*math.pi*(1-c); rx, ry = lerp(T, z); g = ridge(a*9/(2*math.pi)+.2)*.55*np.clip((19-z)/8, 0, 1); return ((rx+g)*math.sin(a), -(ry+g)*math.cos(a), float(z))
    p = C.Panel(11, 22, tun, True)
    C.sew(p, p.V, col=TUNIC, thick=.35, rows=(0, 9), part=hem(20), shade=shade(.4), inside=False); C.sew(p, p.V, col=HIDE, thick=.4, proud=.14, rows=(9, 10), part=hem(20), inside=False)
    bz = 21.5; sweep('leather', [(4.85*math.sin(a), 3.95*math.cos(a), bz) for a in np.linspace(0, 2*math.pi, 25)[:-1]], [(-.3, -.85), (.45, 0), (-.3, .85)], (0, 0, 1), HIDE, closed=True, jit=0)
    diamond((0, 4.15, bz), 1.0, 1.2, GOLD)
    with at(tr(-3.0, 4.5, bz-4)): hourglass()
    tube('leather', [(-3.0, 4.1, bz), (-3.0, 4.5, bz-2.0)], .22, 4, HIDE, smooth=False)
    with at(tr(3.6, 3.2, bz-1.6), rot('z', -.8)): box('leather', -1.2, 1.2, 0, 1.5, -2.2, 1.0, '#5a3820', .5)
    cloak()
    # the arms: the left hangs, the right holds the staff
    E2, W2 = np.array((9.2, -.8, 26.0)), np.array((9.6, -5.6, 26.0))
    def warm(s, S, El, Wr, curl):
        S, El, Wr = (np.array(q, float) for q in (S, El, Wr)); d = (Wr-El)/np.linalg.norm(Wr-El); path = [np.array(q) for q in cat([tuple(S), tuple(El), tuple(Wr)], 5)]; n = len(path)
        t = np.linspace(0, 1, n); rad = np.interp(t, [0, .2, .46, .6, .8, 1], [2.0, 2.3, 1.75, 1.95, 1.8, 2.1]); flip = lambda q: (q[0], -q[1], q[2])
        pp = (0, .5, 0, 0) if s < 0 else (0, 0, .5, 0)
        def part(V): w = .5*ramp(np.linalg.norm(V-S, axis=1), .6, 3.2); z = 0*w; return np.stack([z, w, z, z] if s < 0 else [z, z, w, z], 1)
        b = CUR[0]; k = len(b.p); sweep('cloth', [flip(q) for q in path], circ(1, 10), None, '#8a6040', rad=list(rad), jit=0); sweep('leather', [flip(q) for q in path[n-4:]], circ(1, 10), None, HIDE, rad=[r+.2 for r in rad[n-4:]], jit=0, caps=False); b.p[k:] = [part(V) for V in b.v[k:]]
        BACK[0] = (s, 0, 0)
        with ext(part=pp), kind(SKIN): my_hand(Wr+d*1.3, d, (-s, 0, .25) if s < 0 else (0, 0, 1), curl, TAN)
        return Wr+d*3.0
    warm(-1, (-6.0, .4, 31.6), (-7.4, .2, 25.6), (-6.4, -4.6, 21.4), .9)
    BACK[0] = (1, 0, 0); g = warm(1, (6.0, .4, 31.6), E2, W2, 1.7)
    # the clasp, the hood's cloth on the shoulders, his rank behind
    mantle(.5, '#7c5030', LINING, None, 1.0, (5, 26))
    for s in (-1, 1): ball((s*1.9, 4.7, 32.6), .75, GOLD, 'metal')
    tube('metal', [(-1.9, 4.85, 32.6), (0, 5.15, 31.6), (1.9, 4.85, 32.6)], .18, 4, GOLD)
    with at(tr(0, -5.55, 28.6), rot('z', math.pi), rot('x', -.2)):
        with ext(rank=2): diamond((0, .15, 0), 1.2, 1.9, BRIGHT, 'smooth')
        with ext(rank=3): diamond((0, -.15, 0), 2.0, 2.9, GOLD)
    with at(tr(0, 0, dz)), ext(part=(1, 0, 0, 0)):
        skin(TAN); eyes(LINE, '#4a6a78', .72, GRIZ); mouth('#6a3a30')
        for s in (-1, 1):
            stroke([(s*.55, HZ-1.3), (s*1.0, HZ-1.75), (s*1.25, HZ-2.4)], [(s*.5, HZ-1.36), (s*.92, HZ-1.8), (s*1.17, HZ-2.45)], '#8a5a40', .06)
            lock([(s*.1, 3.05, HZ-1.55), (s*1.0, 3.1, HZ-1.8), (s*1.9, 2.5, HZ-2.8)], .55, GRIZ, (0, 1, .3), n=3)
            lock([on_head(s*1.0, 1.7, .25), on_head(s*1.9, .9, .25), on_head(s*2.5, -.1, .25)], .7, GRIZ, n=3)
        for u, w, L, col in ((-1.9, 1.2, 3.6, GRIZD), (-1.0, 1.4, 4.6, GRIZ), (.05, 1.6, 5.2, '#cfc4b2'), (1.05, 1.4, 4.5, GRIZ), (1.9, 1.2, 3.5, GRIZD)):
            lock([(u, 2.2-.18*u*u, HZ-2.3), (u*1.05, 2.75-.2*u*u, HZ-3.4), (u*.7, 2.6-.2*u*u, HZ-L-1.0)], w, col, (0, 1, .15), n=3)
    hood(dz, CLOAK, '#5a3820')
    X, Y = float(g[0]), -float(g[1])-.2; WATCH_STAFF[:] = X, Y
    with ext(part=(0, 0, .5, 0)):
        tube('wood', [(X+.2, Y, .2), (X-.1, Y, 13), (X+.15, Y, 29), (X, Y, 43), (X+1, Y, 46.4), (X+2.9, Y, 47), (X+4, Y, 45.4)], .62, 6, '#54361e', 2)
        for z in (1, 40): lathe('metal', [(.7, 0), (1.0, .25), (1.0, 1.0), (.7, 1.25)], 8, (X, Y, z), '#4a3a20')
        tube('metal', [(X+4, Y, 45.4), (X+4, Y, 43.7)], .15, 4, GOLD, smooth=False); lantern((X+4, Y, 40.6))

# ---------------------------------------------------------------- the archmage, seated; his own colours
ROBE, MANT, GOLD_, WHITE, WHITED = '#2c4a96', '#1e3068', '#d8a83a', '#eceae2', '#c4c2bc'
MLAP = ((0, 18.6, 6.4, 5.0), (-1.0, 17.4, 6.9, 4.8), (-3.8, 15.8, 7.6, 3.3), (-7.0, 15.5, 7.6, 3.1), (-10.0, 15.3, 7.5, 3.1), (-11.8, 14.2, 7.4, 3.0),
        (-12.5, 12.0, 7.4, 2.7), (-12.6, 8.5, 7.9, 2.6), (-12.7, 5.6, 8.7, 2.9), (-12.9, 3.1, 9.6, 3.3), (-13.1, 1.3, 10.4, 3.6))
MB = [(17, 6.4, 5.0), (21, 5.2, 4.2), (26, 6.2, 4.4), (31, 7.0, 4.6), (33.4, 6.0, 3.9), (35.6, 2.7, 2.5)]  # his trunk
def mlap(rows, m, rear=((7.2, 15.0), (4.4, 12.4))):
    def at_(r, c):
        i = int(round(r*(len(rows)-1))); y, z, rx, ry = rows[i]; t = np.subtract(rows[min(i+1, len(rows)-1)][:2], rows[max(i-1, 0)][:2]); t = t/np.linalg.norm(t)
        a = 2*math.pi*(1-c); s, f = math.sin(a), math.cos(a); x = math.copysign(abs(s)**.7, s)*rx; d = math.copysign(abs(f)**.7, f)*ry
        k = 1+.09*float(ridge(a*9/(2*math.pi)+.2))*min(1, i/6); d -= .9*math.exp(-(x/1.8)**2)*max(0, f)*(2 <= i <= 5)
        if f < 0 and i in (1, 2): g = abs(f)**.7; return (x*k, y+(rear[i-1][0]-y)*g, z+(rear[i-1][1]-z)*g)
        return (x*k, y+t[1]*d*k, z-t[0]*d*k)
    p = C.Panel(len(rows), m, at_, True); p.V[:, :, 1:] = np.minimum.accumulate(p.V[:, :, 1:], 0); return p
def magos():
    bz = 21.
    with at(tr(0, -.5, 0)):
        p = mlap(MLAP, 40); n = p.n-1; hm = hem(11)
        C.sew(p, p.V, col=ROBE, part=hm, shade=shade(.35), thick=.4, inside=2)
        C.sew(p, p.V, col=GOLD_, part=hm, rows=(n-1, n), proud=.14, thick=.4, inside=False)
        def tr_(r, c):
            z = 35.6-r*18.6; a = 2*math.pi*(1-c); rx, ry = lerp(MB, z); return (rx*math.sin(a), -ry*math.cos(a), float(z))
        q = C.Panel(9, 28, tr_, True)
        C.sew(q, q.V, col=ROBE, thick=.4, shade=shade(.3), inside=False)
        for s in (-1, 1):  # two gold bands down the breast, over the lap
            b = C.Panel(9, 3, lambda r, c, s=s: (s*(2.6+.5*r)+(c-.5)*1.3, -(lerp(MB, 33.5-r*14)[1]+.42), 33.5-r*14))
            C.sew(b, b.V, col=GOLD_, thick=.25, inside=False)
        sweep('leather', [(5.6*math.sin(a), 4.6*math.cos(a), bz) for a in np.linspace(0, 2*math.pi, 25)[:-1]], [(-.3, -1.1), (.5, 0), (-.3, 1.1)], (0, 0, 1), '#8a6418', closed=True, jit=0)
        with ext(e=.45): lathe('smooth', [(.02, -1.3), (1.05, 0), (.02, 1.3)], 4, (0, 5.2, bz), TEAL_LIT, jit=0)
        for u, v, z, k in ((-4.2, 9.0, 18.9, 1.0), (3.4, 6.4, 19.0, .75), (-4.8, 15.6, 9.0, .9), (4.4, 15.7, 12.0, .7), (5.6, 16.3, 6.4, 1.1), (-1.6, 16.1, 5.0, .65)):  # a few flat stars sewn on
            prism('smooth', [(u+k*(1 if i % 2 == 0 else .36)*math.sin(math.pi*i/4)*1.0, z+k*(1.35 if i % 2 == 0 else .36)*math.cos(math.pi*i/4)) for i in range(8)], v-.6 if z > 17 else v-.35, v+.15, 0, GOLD_, 0)
        # the mantle: two tiers, points over the arms
        for col, trim, dz, sc_ in ((MANT, GOLD_, 2.3, 1.28),): mantle(dz, col, trim, None, sc_)
        for s, i in ((-1, 1), (1, 2)):
            part = [0, 0, 0, 0]; part[i] = .2
            with ext(part=tuple(part)), at(tr(s*7.6, 0, 33.2), rot('y', s*.7)): lathe('metal', [(2.2, 0), (2.0, .7), (1.1, 1.4), (.05, 1.7)], 10, (0, 0, 0), GOLD_, jit=0)
        with at(tr(0, -7.55, 29.4), rot('z', math.pi), rot('x', -.2)): diamond((0, 0, 0), 2.2, 3.2, GOLD_)
        # arms and hands: the left on the knee, the right round the staff
        def marm(s, S, El, Wr, curl, side):
            S, El, Wr = (np.array(q, float) for q in (S, El, Wr)); d = (Wr-El)/np.linalg.norm(Wr-El); path = [np.array(q) for q in cat([tuple(S), tuple(El), tuple(Wr)], 6)]; n = len(path)
            t = np.linspace(0, 1, n); rad = np.interp(t, [0, .2, .46, .62, .82, 1], [2.3, 2.7, 2.1, 2.4, 2.9, 3.9]); flip = lambda q: (q[0], -q[1], q[2])
            def part(V): w = .4*ramp(np.linalg.norm(V-S, axis=1), .6, 3.2); z = 0*w; return np.stack([z, w, z, z] if s < 0 else [z, z, w, z], 1)
            b = CUR[0]; k = len(b.p); sweep('cloth', [flip(q) for q in path], circ(1, 10), None, ROBE, rad=list(rad), jit=0); sweep('cloth', [flip(q) for q in path[n-3:]], circ(1, 10), None, GOLD_, rad=[r+.22 for r in rad[n-3:]], jit=0, caps=False); b.p[k:] = [part(V) for V in b.v[k:]]
            BACK[0] = (0, 0, 1) if s < 0 else (1, 0, 0)
            with ext(part=(0, .4, 0, 0) if s < 0 else (0, 0, .4, 0)), at(tr(*(Wr*(-.25, .25, -.25))), sc(1.25)): my_hand(Wr+d*1.2, d, side, curl, '#dcae8c')
            return Wr+d*3.4
        marm(-1, (-7.0, .2, 33.0), (-10.8, -2.6, 24.6), (-10.6, -10.6, 21.4), .7, (1, 0, .25))
        g = marm(1, (7.0, .2, 33.0), (12.6, -.4, 26.0), (13.2, -7.4, 27.0), 1.7, (0, 0, 1))
        with ext(part=(1, 0, 0, 0)), at(tr(0, -.2, 40.2), sc(1.12), tr(0, 0, -HZ)):
            with kind(0.): sdf('smooth', skull_at, (-3.4, -3.8, HZ-4), (3.4, 4, HZ+3.8), .24, '#dcaa86', ratio=.13)
            eyes(LINE, '#3c6a8a', .68, WHITE, '#6a5a50')
            for s in (-1, 1):
                lock([on_head(s*.45, .55, .3), on_head(s*1.5, .95, .3), on_head(s*2.7, .1, .3), (s*3.1, 1.7, HZ-1.0)], .75, WHITE, n=3)  # the brows
                lock([(s*.1, 3.2, HZ-1.5), (s*1.4, 3.25, HZ-2.0), (s*2.4, 3.1, HZ-3.4), (s*3.1, 3.2, HZ-5.2)], .8, WHITE, (0, 1, .3), n=3)  # the moustache
                lock([(s*2.3, 1.2, HZ+1.4), (s*3.1, .4, HZ-1.6), (s*3.0, .2, HZ-4.6), (s*3.7, -.4, HZ-7.0)], 1.7, WHITE, (s, .3, 0), n=3)  # hair over the collar
        with ext(part=(1, 0, 0, 0)):
            def hairback(X):
                q = ell(X, (0, 1.2, 39.4), (3.6, 3.2, 4.2)); q = smax(q, -ell(X, (0, -2.4, 39.0), (3.4, 3.4, 4.4)), .3); return smin(q, ell(X, (0, 3.0, 35.4), (3.3, 1.5, 3.6)), 1.4)
            sdf('smooth', hairback, (-4.8, -2.6, 31), (4.8, 5.6, 44.5), .45, WHITED, ratio=.09)
            # the beard: one mass to the belt, a few long locks on it
            def beard(X):
                x, y, h = X[0], -X[1], X[2]; t = np.clip((37.5-h)/13, 0, 1); w = 2.9*(1-t**1.6)+.35; yc = 2.9+3.6*np.sqrt(t)
                q = (np.sqrt((x/w)**2+((y-yc)/(1.4*(1-.5*t)))**2)-1)*1.1; return smax(smax(q, h-37.2+1.2*np.exp(-(x/1.2)**2), .5), 24.5-h, .5)
            sdf('smooth', beard, (-3.8, -9, 23.5), (3.8, 0, 39), .35, WHITED, ratio=.09)
            for u, L, w, col in ((-2.3, 9.0, 1.5, WHITE), (-1.0, 12.5, 1.7, WHITE), (.25, 14.6, 1.8, WHITE), (1.45, 11.4, 1.6, WHITE), (2.45, 8.2, 1.3, WHITE)):
                lock([(u*.8, 4.0, 36.8), (u, 6.2, 37-L*.35), (u*.75, 7.5, 37-L*.7), (u*.35+.3, 7.3, 37-L)], w, col, (0, 1, .15), n=3)
        with at(tr(0, .2, 43.3), sc(1.13), tr(0, 0, -43.3)): hat(43.3, (ROBE, '#8a6418', GOLD_, MANT), -.04)
        X, Y = float(g[0]), -float(g[1])-.2
        with ext(part=(0, 0, .4, 0)):
            tube('wood', [(X+.3, Y, .2), (X-.1, Y, 12), (X+.15, Y, 27), (X-.2, Y, 40), (X, Y, 49)], .68, 7, WOOD, 3)
            for z in (1, 22, 47.6): lathe('metal', [(.75, 0), (1.1, .3), (1.1, 1.1), (.75, 1.4)], 10, (X, Y, z), GOLD_)
            for s in (-1, 1): blade([(X+s*.5, Y, 48.4), (X+s*2.5, Y, 51.6), (X+s*1.1, Y, 56.0)], .55, GOLD_, n=4, mat='metal')
            with ext(e=.45): lathe('smooth', [(.02, -3.0), (1.55, -.5), (1.3, 1.5), (.02, 3.8)], 5, (X, Y, 53.0), TEAL_LIT, jit=0)
    for s in (-1, 1):  # slippers, pointed
        x = s*3.8; a = (x, -12.6, 1.4); b = (x+s*.6, -17.0, 1.3); e = (x+s*.9, -18.4, 2.8)
        sdf('leather', lambda X: smax(smin(cap(X, a, b, 1.7, 1.2), cap(X, b, e, 1.0, .25), .5), .05-X[2], .15), (x-3, -20, -.1), (x+3.5, -10, 5), .4, '#8a6418', ratio=.12)

# ---------------------------------------------------------------- the far shapes, by hand: the same outline, liveries and moving parts
def skin_of(p, col, rows=(0, None), part=None, proud=0.):  # a panel's outer face alone
    V = p.V[rows[0]:None if rows[1] is None else rows[1]+1]; n, m = V.shape[:2]; Pn = V.reshape(-1, 3).copy(); out = (V-V.mean(1, keepdims=True)).reshape(-1, 3); Pn += proud*out/(np.linalg.norm(out, axis=1)[:, None]+1e-9)
    F = [(i*m+j, i*m+(j+1) % m, (i+1)*m+(j+1) % m, (i+1)*m+j) for i in range(n-1) for j in range(m)]
    add('cloth', Pn, F, [(Pn[v][0]*C.TILE, Pn[v][2]*C.TILE) for f in F for v in f], col, 0, part)
def rings(rows, col, m=10, part=None, proud=0.):  # rows: (z, half width, half depth, v of the middle), downward
    def at_(r, c):
        z, rx, ry, v = rows[int(round(r*(len(rows)-1)))]; a = 2*math.pi*(1-c); return (rx*math.sin(a), -v-ry*math.cos(a), z)
    skin_of(C.Panel(len(rows), m, at_, True), col, part=part, proud=proud)
def gem(c, r, col, mat='metal', k=1.5): lathe(mat, [(.02, -r*k), (r*.8, 0), (.02, r*k)], 4, c, col, jit=0)
def far_hat(z, felt, band, edge, lit):
    with ext(part=(1, 0, 0, 0)):
        with ext(**felt[0]):
            lathe('cloth', [(2.9, -.2), (6.4, -.3), (6.45, .15), (3.1, .6)], 8, (0, -.5, z), felt[1], jit=0)
            t = np.linspace(0, 1, 6); Q = [(3.4*u**2.6, -.5-4.6*u**2.2, z+11.6*u-3.2*(max(0, u-.6)/.4)**2) for u in t]
            sweep('cloth', Q, circ(1, 6), None, felt[1], rad=[3.05*(1-u)**.8+.16 for u in t])
        with ext(**band[0]): lathe('cloth', [(3.25, 0), (2.85, 1.3)], 6, (0, -.5, z+.6), band[1], jit=0)
        with ext(**edge[0]): sweep('cloth', [(6.5*math.sin(a), -.5+6.5*math.cos(a), z) for a in np.linspace(0, 2*math.pi, 13)[:-1]], circ(.32, 3), None, edge[1], closed=True)
        x, v, h = Q[-1]
        with ext(e=.45): gem((x+.3, v-.3, h-2.4), .8, lit, 'smooth', 1.3)
def far_head(z, skin_col, hair_col, k=1.):
    with ext(part=(1, 0, 0, 0)):
        ball((0, .35, z), 2.9*k, skin_col, seg=6, k=5); ball((0, -1.0, z), 3.25*k, hair_col, 'cloth', 6, 5)
        for s in (-1, 1): box('smooth', s*1.15-.4, s*1.15+.4, 2.9*k, 3.4*k, z-.9, z, '#201410', 0)
def far_arm(s, S, E, W, col, edge, skin_col, weight, paint={}, epaint={}, g=1.):
    pp = (0, weight*.8, 0, 0) if s < 0 else (0, 0, weight*.8, 0); S, E, W = (np.array(q, float) for q in (S, E, W))
    f = lambda q: (q[0], -q[1], q[2]); d = (W-E)/np.linalg.norm(W-E)
    with ext(part=pp):
        with ext(**paint): sweep('cloth', [f(S), f(E), f(W)], circ(1, 5), None, col, rad=[2.0*g, 1.9*g, 3.0*g])
        with ext(**epaint): sweep('cloth', [f(W-d*1.2), f(W+d*.2)], circ(1, 5), None, edge, rad=[3.1*g, 3.3*g], caps=False)
        ball(f(W+d*1.6), 1.2*g, skin_col, seg=4, k=4)
def scribe_far(seat=False):
    dz = -3.6 if seat else 0
    if seat:
        with ext(tint=MA):
            for s in (-1, 1): sweep('cloth', [(s*2.2, 0, 14.6), (s*2.7, 8.4, 14), (s*2.6, 8.8, 3)], circ(1, 6), None, W_, rad=[2.8, 2.3, 1.9])
        with ext(tint=MA): rings(((18, 4.6, 3.9, 0), (10, 7.2, 6, -1.6), (2, 8.4, 7, -1.9)), W_)
        for s in (-1, 1): box('leather', s*2.5-1.2, s*2.5+1.2, 7, 11, 0, 2, '#2b2024', 0)
        box('wood', -3.8, 3.8, -3.4, 3.4, 10.6, 12, '#4a2f1c', 0); [box('wood', s*2.7-.6, s*2.7+.6, -3, 3, 0, 10.6, '#33200f', 0) for s in (-1, 1)]
    else:
        with ext(tint=MA): rings(((22.6, 4.2, 3.4, 0), (10, 6.2, 5.5, 0), (3.6, 7.6, 6.8, 0)), W_, part=hem())
        with ext(tint=TR): rings(((3.6, 7.65, 6.85, 0), (2.2, 7.9, 7.1, 0)), W_, part=hem(), proud=.1)
        for s in (-1, 1): box('leather', s*2.25-1.2, s*2.25+1.2, -1, 3, 0, 2.6, '#2b2024', 0)
    with ext(tint=MA): rings(((33.4+dz, 2.4, 2.2, 0), (30.6+dz, 5.8, 3.6, 0), (22.6+dz, 4.2, 3.4, 0)), W_, 8)
    with ext(tint=RO): rings(((34.3+dz, 2.4, 2.3, 0), (31.9+dz, 7.4, 4.8, -.2), (27.4+dz, 8.3, 5.6, -.3)), W_)
    with ext(tint=TR): rings(((27.4+dz, 8.35, 5.65, -.3), (26.5+dz, 8.55, 5.8, -.3)), W_, proud=.1)
    with ext(tint=SA):
        for s in (-1, 1):
            Q = [(s*1.9, 4.6, 27+dz), (s*2.1, 4.0, 22.6+dz)] + ([(s*2.6, 6, 18.5)] if seat else [(s*2.8, 6.4, 10)])
            sweep('cloth', Q, [(-.9, -.2), (.9, -.2), (.9, .2), (-.9, .2)], (0, 1, 0), W_)
    lathe('leather', [(4.4, -.7), (4.6, 0), (4.4, .7)], 7, (0, 0, 22.6+dz), BROWN, jit=0)
    for s in (-1, 1):
        a = ((s*5.3, .2, 31+dz), (s*7.4, -4.6, 21.8), (s*4.4, -11.6, 20.9)) if seat else ((s*5.3, .2, 30.9), (s*7.1, .9, 25.2), (s*6.5, -2.4, 20.3))
        far_arm(s, *a, W_, W_, '#e8c3a4', 1, dict(tint=MA), dict(tint=TR))
    with kind(HAIR):
        with ext(part=(1, 0, 0, 0)): ball((0, -1.1, HZ-.6+dz), 3.4, W_, 'cloth', 7, 5)
    with kind(SKIN), ext(part=(1, 0, 0, 0)): ball((0, .45, HZ-.4+dz), 2.85, '#f6cfae', seg=7, k=5)
    with kind(HAIR), ext(part=(1, 0, 0, 0)): box('smooth', -2.4, 2.4, 2.6, 3.5, HZ+.6+dz, HZ+1.9+dz, W_, 0)
    for s in (-1, 1):
        with ext(part=(1, 0, 0, 0)): box('smooth', s*1.1-.34, s*1.1+.34, 2.9, 3.35, HZ-.95+dz, HZ-.25+dz, '#2a1c1c', 0)
    far_hat(HZ+2.3+dz, (dict(tint=MA), W_), (dict(tint=RO), W_), (dict(tint=TR), W_), '#35d8c4')
    with at(tr(0, -5.7, 28.6+dz), rot('z', math.pi)):
        with ext(rank=2): gem((0, .3, 0), 1.6, BRIGHT, 'smooth')
    with ext(rank=3):
        with at(tr(0, 3.6, HZ+5+dz)), ext(part=(1, 0, 0, 0)): gem((0, 0, 0), 1.3, GOLD)
def scribe_sit_far(): scribe_far(True)
def watch_far():
    for s in (-1, 1): sweep('leather', [(s*2.4, 0, 14), (s*2.9, .2, 1.4), (s*3.0, 2.2, 1.0)], circ(1, 5), None, HIDE, rad=[1.5, 1.4, 1.1])
    with ext(part=(0, 0, 0, 0)):
        rings(((33.8, 2.6, 2.4, 0), (30.8, 5.9, 3.8, 0), (21, 4.5, 3.6, 0), (11, 5.6, 4.6, 0)), TUNIC, 8, part=hem(20))
    def back(r, c):  # the cloak: open before
        z, rx, ry = ((35, 3.0, 3.0), (31.5, 7.3, 4.6), (23, 7.3, 5.3), (16, 8.7, 7.1), (8.5, 10.0, 8.2))[int(round(r*4))]; o = math.radians(np.interp(z, [8.5, 20, 29, 35], [66, 50, 34, 30])); a = o+(2*math.pi-2*o)*(1-c)
        return (rx*math.sin(a), -ry*math.cos(a)+.3, z)
    p = C.Panel(5, 10, back); part = lambda V: np.stack([0*V[:, 0], 0*V[:, 0], 0*V[:, 0], ramp(-V[:, 2], -20, -8)], 1)
    skin_of(p, CLOAK, (0, 3), part); skin_of(p, LINING, (3, 4), part, .12)
    rings(((34.5, 2.8, 2.8, -.2), (32, 7.9, 5.2, -.2), (28.6, 8.6, 5.9, -.3)), '#7c5030', 8)
    lathe('leather', [(4.75, -.8), (4.95, 0), (4.75, .8)], 7, (0, 0, 21.5), HIDE, jit=0)
    far_arm(-1, (-6.0, .4, 31.6), (-7.4, .2, 25.6), (-6.4, -4.6, 21.4), '#8a6040', HIDE, TAN, .6, g=.95)
    far_arm(1, (6.0, .4, 31.6), (9.2, -.8, 26.0), (9.6, -5.6, 26.0), '#8a6040', HIDE, TAN, .6, g=.95)
    with ext(part=(1, 0, 0, 0)):
        ball((0, .4, 39.0), 3.1, TAN, seg=6, k=5); ball((0, -.9, 39.2), 3.8, CLOAK, 'cloth', 6, 5)
        for s in (-1, 1): box('smooth', s*1.1-.34, s*1.1+.34, 2.9, 3.4, 37.9, 38.5, '#2a1c1c', 0)
        sweep('cloth', [(0, 2.9, 37.0), (0, 3.6, 34.8), (0, 3.4, 32.2)], circ(1, 5), None, GRIZ, rad=[2.1, 1.7, .4])
    X, Y = WATCH_STAFF
    with ext(part=(0, 0, .5, 0)):
        tube('wood', [(X, Y, .2), (X, Y, 45), (X+4, Y, 46.6)], .7, 4, '#54361e', smooth=False)
        with ext(e=.85): gem((X+4, Y, 41), 1.1, '#ffc860', 'smooth', 1.5)
        lathe('metal', [(1.8, 0), (.2, 1.4)], 5, (X+4, Y, 42.6), '#4a3a20', jit=0)
    with at(tr(0, -5.7, 28.6), rot('z', math.pi)):
        with ext(rank=2): gem((0, .3, 0), 1.6, BRIGHT, 'smooth')
    with ext(rank=3):
        with at(tr(0, 4.9, 32.6)): gem((0, 0, 0), 1.0, GOLD)
def magos_far():
    with at(tr(0, -.5, 0)):
        p = mlap(tuple(MLAP[i] for i in (0, 2, 4, 6, 8, 10)), 10); n = p.n-1
        skin_of(p, ROBE, (0, n-1), hem(11)); skin_of(p, GOLD_, (n-1, n), hem(11), .12)
        rings(((35.6, 2.7, 2.5, 0), (31, 7, 4.6, 0), (21, 5.2, 4.2, 0), (17, 6.4, 5, 0)), ROBE, 8)
        rings(((36.2, 3, 2.9, 0), (34, 9.4, 6, -.2), (29, 10.8, 7.2, -.3)), MANT); rings(((29, 10.85, 7.25, -.3), (27.8, 11.1, 7.4, -.3)), GOLD_, proud=.12)
        lathe('leather', [(5.4, -.9), (5.7, 0), (5.4, .9)], 7, (0, 0, 21), '#8a6418', jit=0)
        with ext(e=.45): gem((0, 6.0, 21), 1.2, TEAL_LIT, 'smooth')
        far_arm(-1, (-7, .2, 33), (-10.8, -2.6, 24.6), (-10.6, -10.6, 21.4), ROBE, GOLD_, '#dcae8c', .4, g=1.2)
        far_arm(1, (7, .2, 33), (12.6, -.4, 26), (13.2, -7.4, 27), ROBE, GOLD_, '#dcae8c', .4, g=1.2)
        far_head(40.0, '#dcae8c', WHITE, 1.1)
        with ext(part=(1, 0, 0, 0)):
            sweep('cloth', [(0, 3.2, 38), (0, 6.4, 34), (0, 7.8, 29), (0, 7.4, 23)], circ(1, 6), None, WHITE, rad=[2.4, 2.8, 2.0, .3])
        far_hat(43.4, ({}, ROBE), ({}, '#8a6418'), ({}, GOLD_), TEAL_LIT)
        X, Y = 14.3, 9.6
        with ext(part=(0, 0, .4, 0)):
            tube('wood', [(X, Y, .2), (X, Y, 49)], 1.0, 5, WOOD, smooth=False)
            lathe('metal', [(1.1, 0), (1.8, .8), (1.1, 1.6)], 5, (X, Y, 47), GOLD_, jit=0)
            with ext(e=.45): gem((X, Y, 53), 2.2, TEAL_LIT, 'smooth', 1.8)
    for s in (-1, 1): box('leather', s*4-1.5, s*4+1.5, 10, 18, 0, 2.6, '#8a6418', 0)

PEOPLE = (('scribe', scribe, scribe_far, (11000, 1200), None), ('scribe_sit', scribe_sit, scribe_sit_far, (11000, 1200), None), ('adept', adept, None, (4500, 560), None),
          ('watch', watch, watch_far, (8000, 800), None), ('MAGOS', magos, magos_far, (11000, 1200), (-26, 26, -11, 24, 0, 60)))
if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]
    for n, f, far, tris, box_ in PEOPLE:
        model(n, f, tris[:1] if far else tris, box_, figure=True)
        if far: model(n, far, tris[1:], box_, figure=True, whole=True); d = kit.OUT.pop(); kit.OUT[-1][2].extend(d[2])
    write(out)
