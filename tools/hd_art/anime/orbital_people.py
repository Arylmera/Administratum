# Orbital Station's crew drawn as space-anime characters: slim flight suits in clean panels, hair in large locks, a
# simple anime face. The world's own design, colours and livery slots (tools/hd_art/worlds/orbital_people*.py, read
# only).
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); TOP = os.path.join(HERE, '..')
sys.path.insert(0, TOP); sys.path.insert(0, os.path.join(TOP, 'worlds'))
from kit import *
from orbital_people_scribe import pane

# Slots (tint k/4): 1 the flight vest, 2 the suit, 3 borders, 4 the department's colour.
VEST, SUIT, TRIM, DEPT = 1/4, 2/4, 3/4, 4/4
SKIN, HAIR, EYE, LINE = .2, .3, .4, .5  # what the shader draws its own way (material.js vKind)
WHITE, COOL, DARK, SILVER, GREY, STEEL, ORANGE, BLUE, GOLD_ = '#e4e8ee', '#b4bace', '#262a36', '#eef2f8', '#5a6070', '#a8aeb8', '#ff7a1a', '#2a4a8a', '#ffc83a'
W1, W2 = '#ffffff', '#c4c6da'  # a dyed piece: full, and its cool shade
HEM = .8

@contextmanager
def kind(k):
    b = CUR[0]; n = len(b.x)
    try: yield
    finally:
        for x in b.x[n:]: x[:, 2] = k

# ---- clean surfaces: everything is (u right, v front, z up)
def grid(P, col, part=None, closed=True, cap=(False, False), mat='smooth', inward=False):
    """rings P [n][m] -> a surface facing outward; col: one, or one a ring"""
    P = np.asarray(P, float); n, m = P.shape[:2]; V = P.reshape(-1, 3) * (1, -1, 1); F = []
    for i in range(n - 1):
        for j in range(m if closed else m - 1): F.append((i*m + j, i*m + (j+1) % m, (i+1)*m + (j+1) % m, (i+1)*m + j))
    if cap[0]: F.append(tuple(range(m))[::-1])
    if cap[1]: F.append(tuple(range((n-1)*m, n*m)))
    # outward: away from the rings' middles
    mid = V.reshape(n, m, 3).mean(1); s = 0
    for f in F[:(n-1)*(m if closed else m-1)]:
        q = V[list(f)]; s += np.dot(np.cross(q[2] - q[0], q[3] - q[1]), q.mean(0) - mid[min(f[0]//m, n-1):min(f[0]//m, n-1)+2].mean(0))
    if (s < 0) != inward: F = [f[::-1] for f in F]
    if isinstance(col, list): c = np.repeat(np.array([hexc(x) for x in col]), m, 0)
    else: c = col
    if isinstance(part, tuple): part = (lambda W, t=part: np.tile(t, (len(W), 1)))
    add(mat, V, F, np.zeros((sum(len(f) for f in F), 2)), c, 0, part)

def limb(pts, rads, col, part=None, seg=10, cap=(True, True), mat='smooth'):
    """a round limb through pts (u, v, z), each with its radius (or (across, deep))"""
    P = np.array(pts, float); n = len(P); D = np.gradient(P, axis=0); D /= np.linalg.norm(D, axis=1)[:, None]; R_ = []
    x = np.array((1., 0, 0))
    for p, d, r in zip(P, D, rads):
        a = x - d*d.dot(x); a /= np.linalg.norm(a); b = np.cross(d, a); ra, rb = r if isinstance(r, tuple) else (r, r); x = a
        R_.append([p + a*ra*math.cos(t) + b*rb*math.sin(t) for t in np.linspace(0, 2*math.pi, seg + 1)[:-1]])
    grid(R_, col, part, True, cap, mat)

def along(A, B, t): return tuple(np.array(A, float)*(1-t) + np.array(B, float)*t)
def band(A, B, t0, t1, r0, r1, col, part=None, out=.18, seg=10):  # a stripe round the limb A-B (radii r0 at A, r1 at B), a little proud
    R0, R1 = r0 + (r1-r0)*t0 + out, r0 + (r1-r0)*t1 + out
    limb([along(A, B, t0), along(A, B, t1)], [R0, R1], col, part, seg, (True, True))

def part_arm(s, sh):
    def p(W):
        o = np.zeros((len(W), 4)); o[:, 1 if s < 0 else 2] = np.clip((sh - .2 - W[:, 2]) / 2.4, 0, 1); return o
    return p
def part_leg(W):
    o = np.zeros((len(W), 4)); o[:, 3] = HEM * np.clip((17.5 - W[:, 2]) / 13, 0, 1); return o

# ---- the torso: (height on a standing body, half width, half depth)
BODY = [(16.8, 2.0, 1.5), (18.0, 3.75, 2.55), (19.6, 4.2, 2.75), (22.6, 3.3, 2.3), (25.0, 3.9, 2.75), (27.6, 4.65, 3.15), (29.6, 4.75, 2.95), (31.0, 4.25, 2.55), (32.2, 2.9, 2.05), (33.6, 1.5, 1.45)]
SWAY = [0., 0.]
def lerp(z): return (np.interp(z, [b[0] for b in BODY], [b[1] for b in BODY]), np.interp(z, [b[0] for b in BODY], [b[2] for b in BODY]))
def pt(a, z, dz=0, out=0., k=1.):  # the torso's face at the angle a (0 before), z on a standing body
    rx, ry = lerp(z); s, c = math.sin(a), math.cos(a); q = .85
    x = (rx*k + out)*math.copysign(abs(s)**q, s); f = min(1, max(0, (26 - z)/5))
    return (x + SWAY[0]*f, (ry*k + out)*math.copysign(abs(c)**q, c), z + dz - SWAY[1]*x*f)
def vat(u, z, dz=0, out=0., back=False, k=1.):  # the torso's front (back) at u
    rx, ry = lerp(z); t = min(1, abs(u)/(rx*k + out))**(1/.85); v = (ry*k + out)*math.sqrt(max(0, 1 - t*t))**.85; return -v if back else v
def trunk(col, z0, z1, dz=0, k=1., out=0., seg=20, rows=None, part=None, cap=(True, True)):
    zs = rows or [z0] + [b[0] for b in BODY if z0 + .3 < b[0] < z1 - .3] + [z1]
    grid([[pt(a, z, dz, out, k) for a in np.linspace(0, 2*math.pi, seg + 1)[:-1]] for z in zs], col, part, True, cap)
def plate(col, zs, arc, dz=0, out=.3, m=14, k=1.):
    """a panel laid on the torso between the angles arc(z) -> (from, to), with its edges turned in"""
    R_ = []
    for z in zs:
        a0, a1 = arc(z); ring_ = [pt(a, z, dz, out, k) for a in np.linspace(a0, a1, m)]
        R_.append([pt(a0, z, dz, -.1, k)] + ring_ + [pt(a1, z, dz, -.1, k)])
    lo = [pt(a, zs[0], dz, -.1, k) for a in np.linspace(*arc(zs[0]), m)]; hi = [pt(a, zs[-1], dz, -.1, k) for a in np.linspace(*arc(zs[-1]), m)]
    grid([[lo[0]] + lo + [lo[-1]]] + R_ + [[hi[0]] + hi + [hi[-1]]], col, None, False)

# ---- the head
def skull(HZ):
    def f(X):
        x, y, z = X; o = smin(ell(X, (0, .35, HZ+.35), (2.65, 2.95, 2.95)), ell(X, (0, -.75, HZ-1.55), (1.85, 1.75, 1.75)), .9); o = smin(o, ell(X, (0, -1.75, HZ-2.75), (.62, .6, .55)), .85)
        return smin(o, cap(X, (0, -2.55, HZ-.75), (0, -2.98, HZ-1.12), .08, .16), .3)
    return f
def front(f, u, z):
    y = np.linspace(-5, 1, 601); d = f([np.full_like(y, u), y, np.full_like(y, z)]); i = np.argmax(d < 0) if (d < 0).any() else np.argmin(d); return -float(y[i])
def decal(f, pts, col, up, k):  # a flat shape laid on the face: pts (u, z) round it, convex
    at_ = lambda u, z: (u, front(f, u, z)+up, z); c = np.mean(pts, 0); V = [at_(*c)]+[at_(*q) for q in pts]; n = len(pts); V = np.array(V)*(1, -1, 1); F = [(0, 1+i, 1+(i+1) % n) for i in range(n)]
    if np.cross(V[2]-V[1], V[0]-V[1])[1] > 0: F = [x[::-1] for x in F]
    with kind(k): add('smooth', V, F, np.zeros((3*n, 2)), col, 0)
def stroke(f, top, low, col, up, k=LINE):
    for a, b, c, d in zip(top, top[1:], low[1:], low): decal(f, [a, b, c, d], col, up, k)
def face(HZ, old=False):
    f = skull(HZ)
    with kind(SKIN): sdf('smooth', f, (-3.4, -3.8, HZ-4), (3.4, 4, HZ+3.8), .22, '#f6cfae', ratio=.146)
    for s in (-1, 1):
        c = (s*1.17, HZ-.62); o = lambda pts, s=s: [(c[0]+s*a, c[1]+b) for a, b in pts]
        decal(f, o([(-.62, -.05), (-.5, .36), (-.1, .56), (.35, .54), (.68, .3), (.66, -.1), (.45, -.45), (.05, -.56), (-.38, -.46)]), '#fbf6ef', .03, LINE)
        e = [(.05+.44*math.cos(t), .56*math.sin(t)) for t in np.linspace(0, 2*math.pi, 13)[:-1]]; decal(f, o(e), '#ffffff', .06, EYE)
        decal(f, o([(.05+.43*math.cos(t), .06+.5*math.sin(t)) for t in np.linspace(0, math.pi, 8)]), '#22262e', .085, LINE)
        decal(f, o([(.05+.17*math.cos(t), -.05+.24*math.sin(t)) for t in np.linspace(0, 2*math.pi, 9)[:-1]]), '#14161c', .1, LINE)
        decal(f, o([(-.12+.13*math.cos(t), .25+.15*math.sin(t)) for t in np.linspace(0, 2*math.pi, 8)[:-1]]), '#ffffff', .125, LINE)
        T = [(-.72, .02), (-.55, .42), (-.12, .66), (.36, .66), (.76, .4), (1.0, .2)]; L = [(-.66, .0), (-.46, .3), (-.1, .46), (.34, .44), (.66, .2), (.78, .02)]; stroke(f, o(T), o(L), '#1c1518', .11)
        stroke(f, o([(-.1, -.56), (.3, -.52), (.6, -.3)]), o([(-.1, -.63), (.32, -.6), (.66, -.34)]), '#5a3a34', .09)
        brow = '#6a6e78' if old else '#3a2a26'
        stroke(f, o([(-.7, .98), (-.1, 1.16), (.8, 1.1)]), o([(-.66, .8), (-.1, .98), (.8, 1.03)]), brow, .09)
    m = HZ-2.12; stroke(f, [(-.45, m+.03), (0, m-.02), (.45, m+.04)], [(-.43, m-.05), (0, m-.13), (.43, m-.04)], '#8a4a40', .06)
    stroke(f, [(-.05, HZ-1.2), (.16, HZ-1.24)], [(-.02, HZ-1.27), (.12, HZ-1.29)], '#b57a62', .1)
    if old:  # two lines from the nose, the years
        for s in (-1, 1): stroke(f, [(s*.55, HZ-1.35), (s*.95, HZ-2.0)], [(s*.5, HZ-1.42), (s*.9, HZ-2.05)], '#b57a62', .09)

def lock(HZ, pts, w, col='#ffffff', ref=(0, 1, .25)):  # a large lock of hair tapering to a point
    Q = cat([(u, v, HZ+z) for u, v, z in pts], 3); n = len(Q)
    sweep('smooth', Q, [(.62*w, 0), (.25*w, .34), (-.25*w, .34), (-.62*w, 0), (0, -.16)], ref, col, rad=[max(.05, 1-(i/(n-1))**2.2) for i in range(n)], jit=0)

def hair(HZ, style=0, col=None):
    """the mass of the hair and its locks; style 0: a swept fringe, 1: short back swept (the director), 2: inside a helmet"""
    def f(X):
        x, y, z = X; v = -y; h = z - HZ
        d = smin(ell(X, (0, .45, HZ+.55), (3.05, 3.4, 3.15)), ell(X, (0, 1.25, HZ-.7), (2.65, 2.55, 2.5)), .8)
        line_ = np.where(v > 1.0, 1.55 if style != 1 else 1.75, np.where(v > -.5, -.2 if style != 1 else .5, -2.5 if style == 0 else -1.6))
        return smax(d, line_ - h, .25)
    k = kind(HAIR) if col is None else kind(0)
    with k:
        c = col or '#ffffff'
        sdf('smooth', f, (-3.9, -4.2, HZ-3.6), (3.9, 4.6, HZ+4.4), .26, c, ratio=.072)
        front_ = lambda u, z, up=.3: (u, front(skull(HZ), float(np.clip(u, -2.2, 2.2)), HZ+max(min(z, 2.3), -1.9)) + up, z)
        if style == 1:  # parted on one side, swept back
            for a_, b_, c_, w_ in (((-1.3, 2.5), (.3, 2.0), (2.45, .75), 2.3), ((-1.3, 2.5), (-2.1, 1.9), (-2.5, .8), 1.5)):
                lock(HZ, [(a_[0], 2.3, a_[1]+.4), front_(b_[0], b_[1], .4), front_(c_[0], c_[1], .3)], w_, c)
            lock(HZ, [(-1.0, 2.75, 2.35), (.9, 2.55, 3.5), (2.6, .9, 2.9), (2.8, -1.4, 1.5)], 2.2, c, (0, .5, 1))
            lock(HZ, [(-1.3, 2.7, 2.35), (-2.45, 1.7, 2.85), (-3.0, -.2, 2.0), (-2.7, -2.0, .8)], 1.6, c, (-.5, .3, 1))
            for u, e in ((-1.6, -1.2), (0, -1.7), (1.6, -1.2)): lock(HZ, [(u*.5, -1.8, 3.6), (u, -3.5, 1.4), (u*1.1, -3.05, e)], 1.5, c, (0, -1, 0))
        else:
            for a, b, cc, w in (((-.5, 2.9), (-1.9, 1.7), (-2.35, -.3), 1.35), ((.3, 3.0), (-.75, 1.8), (-1.25, .15), 1.35), ((.5, 3.0), (.3, 1.6), (-.15, .35), 1.15), ((.8, 2.9), (1.4, 1.8), (1.75, .0), 1.3), ((1.3, 2.7), (2.3, 1.3), (2.45, -.55), 1.1)):
                lock(HZ, [(a[0], 1.6, a[1]+.45), front_(b[0], b[1], .45), front_(cc[0], cc[1], .3)], w, c)
            if style == 0:
                for s in (-1, 1): lock(HZ, [(s*2.6, 1.3, 1.6), (s*2.85, 1.75, -.8), (s*2.35, 2.25, -3.1)], .85, c, (s, .3, 0))
                for u, e in ((-2.1, -3.3), (-.75, -3.9), (.7, -3.6), (2.15, -3.2)):
                    lock(HZ, [(u*.6, -2.0, 2.8), (u*1.05, -3.45, .2), (u*1.15, -2.95, e)], 1.6, c, (0, -1, 0))
        if style == 0: lock(HZ, [(-.2, -.4, 3.4), (.7, .6, 4.45), (2.0, 1.2, 3.7)], 1.1, c, (0, 0, 1))

def headset(HZ):
    band_ = [(-3.3, -.2, .1), (-3.25, -.35, 2.3), (-2.2, -.45, 3.8), (0, -.45, 4.3), (2.2, -.45, 3.8), (3.25, -.35, 2.3), (3.3, -.2, .1)]
    sweep('smooth', cat([(u, v, HZ+z) for u, v, z in band_], 2), [(-.4, -.13), (.4, -.13), (.4, .13), (-.4, .13)], (0, 1, 0), DARK, jit=0)
    for s in (-1, 1):
        cyl('smooth', (s*3.15, -.2, HZ-.75), 1.25, .65, 8, .22, DARK, 'u', 0)
        cyl('smooth', (s*3.55, -.2, HZ-.75), 1.0, .4, 9, .14, WHITE, 'u', 0)
        with ext(e=.45): cyl('smooth', (s*3.8, -.2, HZ-.75), .38, .2, 8, .06, '#5ad8ff', 'u', 0)
    limb([(-3.5, .1, HZ-1.2), (-3.25, 2.0, HZ-2.3), (-2.2, 3.3, HZ-2.65), (-1.05, 3.55, HZ-2.55)], [.15]*4, STEEL, seg=5)
    limb([(-1.45, 3.45, HZ-2.55), (-.7, 3.65, HZ-2.5)], [.34, .34], DARK, seg=8)

def head(sh, style=0, set_=True, col=None, old=False):
    HZ = sh + 7.0  # the eyes come at sh + 6.38, where the shader's iris gradient lies
    with ext(part=(1, 0, 0, 0)):
        face(HZ, old)
        hair(HZ, style, col)
        with kind(SKIN): limb([(0, -.15, sh+1.6), (0, -.1, HZ-1.9)], [1.42, 1.25], '#e2b28f', seg=12)
        if set_: headset(HZ)

# ---- the body's pieces
def boot(s, u, v, z=0., part=(0, 0, 0, HEM), col=WHITE, acc=ORANGE, k=1.):
    ang = np.linspace(0, 2*math.pi, 13)[:-1]
    rings = lambda T: [[(u + ru*k*math.sin(a), v + vc + rv*k*math.cos(a), z + h) for a in ang] for h, ru, rv, vc in T]
    grid(rings([(.55, 1.6, 2.55, .85), (1.35, 1.55, 2.4, .8), (2.1, 1.4, 1.95, .6), (2.5, 1.33, 1.65, .36), (2.9, 1.3, 1.45, .15), (3.9, 1.45, 1.5, 0), (6.3, 1.72, 1.78, 0)]), col, part, cap=(False, True))
    grid(rings([(0, 1.62, 2.55, .9), (.2, 1.78, 2.75, .9), (.7, 1.72, 2.68, .9)]), DARK, part, cap=(True, True))
    grid(rings([(5.5, 1.82, 1.9, 0), (6.45, 1.9, 1.98, 0)]), acc, part, cap=(True, True))

def crease(c, d, rad, t0, t1, col, part=None, w=.32, slant=.35):  # one drawn fold: a tapering ridge partly round a limb
    d = np.array(d, float); d /= np.linalg.norm(d); a = np.array((1., 0, 0)) - d*d[0]; a /= np.linalg.norm(a); b = np.cross(d, a); c = np.array(c, float)
    P = [c + (a*math.cos(t) + b*math.sin(t))*rad + d*slant*(t - (t0 + t1)/2) for t in np.linspace(t0, t1, 5)]
    limb(P, [.05, w*.8, w, w*.6, .05], col, part, seg=5)

def bunch(c, rows, col, part, ph=0.):  # cloth gathered over a boot: rings (height over c, radius), lobed
    A = np.linspace(0, 2*math.pi, 15)[:-1]
    grid([[(c[0] + r*(1 + lob*math.sin(3*a + ph + h*2))*math.sin(a), c[1] + r*(1 + lob*math.sin(3*a + ph + h*2))*math.cos(a), c[2] + h + lob*1.6*math.sin(2*a + ph)) for a in A] for h, r, lob in rows], col, part)

def leg(s, hip, knee, ankle, col, part=part_leg, k=1.0, seat=False):
    """a thigh, a knee, a calf and a thin ankle; seated: the thigh flattened on the seat"""
    calf = lambda t: (np.array(along(knee, ankle, t)) + ((0, -.22, 0) if not seat else (0, -.3, 0)))
    pts = [hip, along(hip, knee, .45), along(hip, knee, .84), knee, calf(.2), calf(.42), along(knee, ankle, .76), ankle]
    R_ = [(2.15, 2.3), (1.9, 2.05), (1.42, 1.52), (1.38, 1.48), (1.55, 1.75), (1.55, 1.7), (1.12, 1.2), (.95, 1.05)]
    if seat: R_[:3] = [(2.5, 1.75), (2.3, 1.65), (1.6, 1.5)]
    limb(pts, [(a*k, b*k) for a, b in R_], col, part, 10)

def bend(root, Sh, El, s):  # five points rounding the shoulder, sloping down from the neck
    A, C_, B = np.array(along(root, Sh, .35)), np.array(along(Sh, El, .3)), np.array(Sh, float) + (s*.25, 0, .25)
    return [root] + [tuple((1-t)**2*A + 2*t*(1-t)*B + t*t*C_) for t in np.linspace(0, 1, 4)]

def arm(s, sh, Sh, El, Wr, col, col2, k=1.0, part=None):
    part = part or part_arm(s, sh); root = (s*2.2, Sh[1], Sh[2] + 1.45)
    limb(bend(root, Sh, El, s) + [along(Sh, El, .65), El], [x*k for x in (1.0, 1.3, 1.48, 1.48, 1.4, 1.24, 1.08)], col, part, 10)
    limb([El, along(El, Wr, .24), along(El, Wr, .52), along(El, Wr, .84), Wr], [x*k for x in (1.1, 1.3, 1.14, .84, .76)], col2, part, 10)

def mitten(W, d, side, col, part, flat, k=1.0, curl=.45):
    """a drawn hand: the palm and three fingers one shape, the index and the thumb their own; side: the thumb's, flat: its back"""
    W, d, side = (np.array(x, float) for x in (W, d, side)); d /= np.linalg.norm(d); side -= d*side.dot(d); side /= np.linalg.norm(side)
    n = np.cross(side, d); n *= np.sign(n.dot(flat) or 1)
    p = lambda a, b, c: W + (d*a + side*b + n*c)*k
    A = np.linspace(0, 2*math.pi, 9)[:-1]
    ring_ = lambda a, b, c, wb, wc: [p(a, b + wb*math.sin(t), c + wc*math.cos(t)) for t in A]
    grid([ring_(-.45, 0, 0, .6, .48), ring_(.5, .05, .02, .86, .46), ring_(1.4, -.05, 0, .92, .4), ring_(2.2, -.3, -.22*curl*2, .68, .34), ring_(2.85 - curl*.5, -.38, -.9*curl, .42, .24)], col, part, True, (True, True))
    limb([p(1.2, .62, 0), p(2.25, .68, -.1*curl), p(3.15 - curl*.4, .62, -.75*curl)], [.36*k, .31*k, .2*k], col, part, seg=6)
    limb([p(.35, .55, -.1), p(1.15, 1.18, -.2), p(2.0, 1.2, -.45 - .3*curl)], [.46*k, .34*k, .2*k], col, part, seg=6)

def glove(s, Wr, El, col, part, seat=False, k=1.0, curl=.45):
    d = np.subtract(Wr, El); d = d/np.linalg.norm(d)
    if seat: mitten(np.add(Wr, d*.1), (d[0], d[1], 0), (-s, 0, 0), col, part, (0, 0, 1), k*1.05, .4)
    else: mitten(np.add(Wr, d*.1), d, (-s*.3, 1, 0), col, part, (s, 0, .25), k, curl)

# ---- the flight controller
def jacket(dz):
    """a short open flight jacket hanging off the shoulders: its hem and fronts stand off the body, its lining shows"""
    gap = lambda z: float(np.interp(z, [22.4, 24, 25.8, 27, 29, 30.5, 32.5], [.72, .46, .28, .23, .34, .46, .7]))
    flare = lambda z: float(np.interp(z, [22.4, 23.6, 25.4, 27.6, 32.5], [1.35, 1.0, .55, .36, .32]))
    zs = [22.4, 23.4, 24.6, 26.0, 27.6, 29.4, 31.2, 32.4]
    for s in (-1, 1):
        def rows(off):
            return [[pt(s*a, z + (.4*math.cos(2*a) if z == zs[0] else 0), dz, flare(z) - off + (.14*math.sin(5*a)*(z < 25.5))) for a in np.linspace(gap(z), math.pi, 12)] for z in zs]
        with ext(tint=VEST): grid(rows(0), W1, None, False)
        grid(rows(.24), COOL, None, False, inward=True)
        # the front turned back: the lining, a lapel
        lz = [25.4, 27.0, 29.0, 30.6, 32.3]; lw = (.02, .16, .3, .42, .3)
        grid([[pt(s*(gap(z) + w*t), z, dz, flare(z) + .1 + .3*t*(1 - t)) for t in (0, .5, 1)] for z, w in zip(lz, lw)], COOL, None, False)
        with ext(tint=TRIM):
            limb([pt(s*gap(z), z, dz, flare(z) + .04) for z in zs], [.22]*len(zs), W1, seg=5)
            limb([pt(s*a, 22.4 + .4*math.cos(2*a), dz, 1.33 + .14*math.sin(5*a)) for a in np.linspace(gap(22.4), math.pi, 12)], [.24]*12, W1, seg=5)
    with ext(tint=TRIM): limb([pt(a, 32.4 + .5*(1 - math.cos(a))*.5, dz, .3, .98) for a in np.linspace(.75, 2*math.pi - .75, 17)], [.46]*17, W1, seg=6)

def waist(dz):  # the suit bloused over the belt in a few lobes
    A = np.linspace(0, 2*math.pi, 25)[:-1]
    grid([[pt(a, z, dz, o + lob*math.sin(4*a + 1 + z*1.7)) for a in A] for z, o, lob in ((22.2, .15, 0), (22.8, .6, .2), (23.5, .45, .28), (24.4, -.05, 0))], W1)

def suit_legs(legs, seat=True):
    with ext(tint=SUIT):
        for s, hip, knee, ankle in legs:
            part = None if seat else part_leg
            leg(s, hip, knee, ankle, W1, part, seat=seat)
            down, shin = np.subtract(knee, hip), np.subtract(ankle, knee)
            if not seat:  # behind the knee, and one across the thigh's top
                crease(along(hip, knee, .93), down, 1.45, .15, 2.9, W2, part)
                crease(along(knee, ankle, .1), shin, 1.55, .5, 2.6, W2, part, .26, -.3)
                crease(along(hip, knee, .16), down, 2.15, -2.7, -.9, W2, part, .26, s*.6)
            else: crease(along(knee, ankle, .1), shin, 1.55, .3, 2.8, W2, part)
            bunch(ankle, [(.5, 1.25, 0), (1.15, 1.72, .12), (1.9, 1.35, .08), (2.6, 1.12, 0)], W1, part, s)
    # the legs' stripe down the outer side
    for s, hip, knee, ankle in legs:
        part = None if seat else part_leg
        o = lambda p, rr, s=s: (p[0] + s*rr, p[1], p[2]) if not seat else (p[0] + s*rr*.8, p[1], p[2] + rr*.6)
        with ext(tint=DEPT): limb([o(along(hip, knee, .1), 1.95), o(knee, 1.28), o(along(knee, ankle, .35), 1.42), o(along(knee, ankle, .7), 1.12)], [(.25, .4)]*4, W1, part, 8)

def suit_upper(sh):
    dz = sh - 31.0
    with ext(tint=SUIT): trunk(W1, 16.8, 33.4, dz); waist(dz)
    # belt and department sash
    with ext(tint=DEPT): trunk(W1, 21.0, 22.4, dz, out=.2, cap=(True, True))
    trunk(DARK, 20.1, 21.05, dz, out=.3, cap=(False, True))
    bz = 20.95 + dz; v = vat(0, 21, dz, .35)
    box('smooth', -1.05 + SWAY[0], 1.05 + SWAY[0], v - .2, v + .5, bz - .85, bz + .85, STEEL, .22, jit=0)
    jacket(dz)
    with ext(tint=SUIT): limb([pt(0, z, dz, .12) for z in (24.2, 25.4, 27, 28.6)], [.13]*4, W2, seg=5)  # the zip
    # the chest: the model's glass, a name strip
    v = vat(2.7, 28, dz, .42); pane(-2.7, vat(2.7, 27.6, dz, .5), 27.6 + dz, .56, .6)
    box('smooth', 2.0, 3.4, v - .25, v + .22, 27.55 + dz, 28.35 + dz, SILVER, .1, jit=0)
    # behind: the lamp high on the back, the rank in bars, the radio
    vb = vat(0, 29.2, dz, .36, True); pane(0, vb - .05, 29.2 + dz, 2.1, 1.15, True)
    for r in (1, 2, 3):
        z = 26.9 - (r - 1)*1.1 + dz
        with ext(rank=r): box('smooth', -2.3, 2.3, vat(0, z - dz, dz, .36, True) - .22, vat(0, z - dz, dz, .36, True) + .2, z - .34, z + .34, SILVER, .1, jit=0)
    vr = vat(0, 21.2, dz, .3, True)
    box('smooth', -2.2, 2.2, vr - 1.3, vr + .1, 19.4 + dz, 22.6 + dz, DARK, .55, jit=0); pane(0, vr - 1.33, 21.2 + dz, 1.5, .62, True)
    head(sh)

def suit(sh, arms, legs):
    suit_legs(legs, False); suit_upper(sh)

def sleeves(sh, arms, seat=False):
    for s, (Sh, El, Wr) in zip((-1, 1), arms):
        part = part_arm(s, sh); hp = (0, 1, 0, 0) if s < 0 else (0, 0, 1, 0)
        with ext(tint=SUIT):
            arm(s, sh, Sh, El, Wr, W1, W1)
            up, low = np.subtract(El, Sh), np.subtract(Wr, El)  # the elbow's folds
            crease(along(Sh, El, .9), up, 1.08, -2.8, -.4, W2, part, .26, s*.3)
            crease(along(El, Wr, .12), low, 1.18, -2.5, -.6, W2, part, .22, -s*.3)
        with ext(tint=VEST): limb(bend((s*2.2, Sh[1], Sh[2] + 1.5), Sh, El, s), [1.1, 1.42, 1.66, 1.68, 1.58], W1, part)
        with ext(tint=TRIM):
            band(Sh, El, .3, .4, 1.6, 1.2, W1, part, .14)
            band(El, Wr, .76, 1.0, 1.2, .78, W1, part, .24)
        with ext(tint=DEPT): band(Sh, El, .5, .74, 1.55, 1.15, W1, part)
        with ext(tint=TRIM, rank=2): band(El, Wr, .5, .62, 1.3, .9, SILVER, part, .2)
        glove(s, Wr, El, '#e8b596', hp, seat)
        with ext(tint=TRIM, rank=3):  # the shoulder boards of the high rank
            box('smooth', s*4.05 - 1.25, s*4.05 + 1.25, -1.15 + Sh[1], 1.15 + Sh[1], Sh[2] + 1.15, Sh[2] + 1.75, W1, .25, jit=0)
            for t in (-.55, .2): cyl('smooth', (s*(4.05 + t), Sh[1], Sh[2] + 1.85), .3, .28, 8, .06, '#fff4c0', None, 0)

STAND_ARMS = [((-4.15, -.15, 30.0), (-5.45, -.8, 24.6), (-5.9, 1.35, 19.3)), ((4.15, -.15, 30.0), (5.5, -.6, 24.6), (5.75, .9, 19.0))]
# contrapposto: the left leg bears, straight, its hip up; the right knee soft, its foot forward and out
STAND_LEGS = [(-1, (-2.0, 0, 19.7), (-2.3, .05, 11.7), (-2.5, -.15, 5.6)), (1, (1.9, .05, 19.0), (2.8, .95, 11.4), (3.3, .4, 5.6))]

def foot(s, u, v, turn, **k):  # a boot turned out
    with at(tr(u, v, 0), rot('z', s*turn), tr(-u, -v, 0)): boot(s, u, v, **k)

def scribe():
    SWAY[:] = [-.3, .1]
    suit(31.0, STAND_ARMS, STAND_LEGS); sleeves(31.0, STAND_ARMS)
    for s, hip, knee, ankle in STAND_LEGS: foot(s, ankle[0], ankle[1], .2 if s < 0 else .34)
    SWAY[:] = [0, 0]

def scribe_sit():
    cyl('metal', (0, -.9, 6.0), 1.3, 9.6, 8, .2, STEEL); lathe('metal', [(.4, 0), (4.6, .2), (4.8, .9), (4.2, 1.4), (1.6, 1.8), (.4, 1.9)], 14, (0, -.9, 0), DARK)
    box('smooth', -4.8, 4.8, -5.0, 3.2, 11.0, 12.8, DARK, 1.0, jit=0); box('metal', -3.4, 3.4, -3.8, 2, 10.2, 11.2, STEEL, .3)
    legs = [(s, (s*2.15, -.3, 14.6), (s*2.85, 7.4, 14.4), (s*3.0, 7.9, 5.0)) for s in (-1, 1)]
    arms = [((s*4.15, 1.35, 26.3), (s*5.45, 3.0, 22.3), (s*4.9, 7.2, 22.0)) for s in (-1, 1)]
    with at(tr(0, 0, 16), rot('x', .13), tr(0, 0, -16)): suit_upper(27.4)  # leaning over the keys
    suit_legs(legs); sleeves(27.4, arms, True)
    for s in (-1, 1): foot(s, s*3.0, 7.9, .16, z=.1, part=(0, 0, 0, 0))

# ---- the night watchman
def helmet(HZ):
    c = (0, -.35, HZ + .15)
    def f(u, v, z):
        d = ell((u, -v, z), (0, -c[1], c[2]), (4.35, 4.45, 4.35))
        d = smax(d, -ell((u, -v, z), (0, -c[1] - .35, c[2] - .2), (3.85, 3.9, 3.85)), .1)
        d = smax(d, -ell((u, -v, z), (0, -4.4, HZ - .7), (3.25, 3.2, 3.1)), .12)
        return smax(d, HZ - 3.5 - z, .1)
    sdf('smooth', lambda X: f(X[0], -X[1], X[2]), (-4.8, -4.8, HZ - 4), (4.8, 5.2, HZ + 5), .26, WHITE, ratio=.062)
    O = []
    for a in np.linspace(0, 6.283, 25)[:-1]:
        u, z = 3.2*math.cos(a), -.7 + 3.05*math.sin(a); v = -.35 + 4.45*math.sqrt(max(.04, 1 - (u/4.35)**2 - ((z - .15)/4.35)**2)); O.append((u, v, HZ + z))
    sweep('metal', O, circ(.34, 6), (0, 1, 0), STEEL, closed=True)
    sweep('smooth', [(1.0*0 + 0, -.35 + 4.55*math.cos(a), c[2] + 4.45*math.sin(a)) for a in np.linspace(.85, 3.05, 12)], [(-.75, -.12), (.75, -.12), (.75, .12), (-.75, .12)], (1, 0, 0), ORANGE, jit=0)
    for s in (-1, 1): cyl('smooth', (s*4.3, -.6, HZ - .9), 1.35, .6, 10, .25, STEEL, 'u', 0); cyl('smooth', (s*4.68, -.6, HZ - .9), (.65), .3, 8, .1, DARK, 'u', 0)
    box('smooth', -1.3, 1.3, 1.9, 3.7, HZ + 3.5, HZ + 4.9, GREY, .5, jit=0)
    with ext(e=.6): cyl('smooth', (0, 3.8, HZ + 4.2), .62, .3, 14, .08, '#fff4d0', 'v', 0)

def watch():
    sh = 31.8; dz = sh - 31.0; NAVY, BLUE_, BLUE2 = '#1c2c58', '#2a4a8a', '#3a64ae'
    legs = [(s, (h[0]*1.1, h[1], h[2]), (k_[0]*1.1, k_[1], k_[2]), (a[0]*1.1, a[1], a[2])) for s, h, k_, a in STAND_LEGS]
    SWAY[:] = [-.3, .1]
    trunk(BLUE_, 16.8, 33.4, dz, k=1.07)
    for s, hip, knee, ankle in legs:
        leg(s, hip, knee, ankle, BLUE_, part_leg, 1.08)
        foot(s, ankle[0], ankle[1], .2 if s < 0 else .34, k=1.08, acc=STEEL)
        bunch(ankle, [(.5, 1.35, 0), (1.2, 1.9, .12), (2.0, 1.5, .08), (2.8, 1.25, 0)], BLUE_, part_leg, s)
        limb([along(hip, knee, .84), knee, along(knee, ankle, .16)], [(1.8, 1.9), (1.75, 1.85), (1.95, 2.15)], WHITE, part_leg, 12)
        band(knee, ankle, .5, .66, 1.85, 1.45, ORANGE, part_leg, .2)
        crease(along(hip, knee, .7), np.subtract(knee, hip), 1.85, .1, 2.9, NAVY, part_leg)
    gap = lambda z: .02
    plate(BLUE2, [23.2, 25, 27.6, 29.8, 31.5], lambda z: (-1.15, 1.15), dz, .4, 14, 1.07)
    plate(NAVY, [22.0, 23.3], lambda z: (-math.pi, math.pi), dz, .42, 24, 1.07)
    plate(ORANGE, [31.4, 32.2], lambda z: (-1.35, 1.35), dz, .45, 14, 1.07)
    v = vat(0, 26.4, dz, .45, k=1.07)
    box('smooth', -2.6, 2.6, v - .5, v + 1.0, 25.0 + dz, 28.6 + dz, WHITE, .5, jit=0); box('smooth', -1.9, .5, v + .7, v + 1.15, 26.4 + dz, 28.0 + dz, DARK, .12, jit=0)
    with ext(e=.45): box('smooth', -1.6, .15, v + 1.05, v + 1.3, 26.9 + dz, 27.45 + dz, '#5ad8ff', .05, jit=0)
    cyl('smooth', (1.55, v + 1.05, 27.2 + dz), .5, .5, 10, .1, '#ff3a20', 'v', 0)
    for u in (-1.4, 0, 1.4): cyl('smooth', (u, v + 1.05, 25.7 + dz), .42, .45, 8, .1, STEEL, 'v', 0)
    box('smooth', -1.0, 1.0, vat(0, 21, dz, .3, k=1.07) - .2, vat(0, 21, dz, .3, k=1.07) + .55, 20.0 + dz, 21.7 + dz, STEEL, .22, jit=0)
    trunk(DARK, 20.3, 21.4, dz, k=1.07, out=.3)
    for s in (-1, 1):
        limb([pt(s*.62, z, dz, .7, 1.07) for z in (23.2, 26, 29, 31.4)] + [(s*3.3, -.4, 33.2), (s*3.0, -3.2, 31.6)], [(.55, .25)]*6, GREY, seg=6)
    vb = vat(0, 27, dz, .3, True, 1.07)
    box('smooth', -4.4, 4.4, vb - 3.3, vb + .2, 22.4 + dz, 32.8 + dz, WHITE, 1.2, jit=0); box('smooth', -3.0, 3.0, vb - 3.65, vb - 3.0, 25.6 + dz, 31.0 + dz, COOL, .35, jit=0)
    box('smooth', -4.55, 4.55, vb - 3.45, vb - 1.0, 23.4 + dz, 24.4 + dz, ORANGE, .3, jit=0)
    pane(0, vb - 3.7, 28.3 + dz, 1.55, .8, True)
    limb([(3.4, vb - 2.0, 32.6 + dz), (3.7, vb - 2.3, 37.4 + dz)], [.2, .2], DARK, seg=6); cyl('smooth', (3.7, vb - 2.3, 37.8 + dz), .45, .8, 8, .2, ORANGE, None, 0)
    arms = [((-4.7, -.15, 30.8), (-6.2, -.7, 25.2), (-6.6, 1.4, 20.0)), ((4.7, -.15, 30.8), (6.3, -.3, 25.2), (6.8, 2.6, 20.8))]
    for s, (Sh, El, Wr) in zip((-1, 1), arms):
        part = part_arm(s, sh); arm(s, sh, Sh, El, Wr, BLUE_, BLUE_, 1.12)
        limb(bend((s*2.4, -.1, Sh[2] + 1.6), Sh, El, s), [1.2, 1.75, 2.0, 2.0, 1.85], WHITE, part)
        crease(along(Sh, El, .9), np.subtract(El, Sh), 1.25, -2.8, -.4, NAVY, part, .28)
        band(Sh, El, .42, .66, 1.7, 1.3, ORANGE, part)
        band(El, Wr, .62, .74, 1.45, 1.0, '#5ad8ff', part)
        band(El, Wr, .74, 1.02, 1.3, .9, WHITE, part, .3)
        glove(s, Wr, El, WHITE, (0, 1, 0, 0) if s < 0 else (0, 0, 1, 0), k=1.15, curl=.9 if s > 0 else .45)
    with ext(part=(0, 0, 1, 0)):  # the hand lamp
        cyl('smooth', (7.3, 4.1, 18.8), 1.05, 3.4, 14, .3, GREY, 'v', 0); cyl('smooth', (7.3, 6.2, 18.8), 1.65, 1.1, 16, .3, STEEL, 'v', 0); cyl('smooth', (7.3, 3.2, 18.8), 1.2, .8, 14, .2, ORANGE, 'v', 0)
        with ext(e=.62): cyl('smooth', (7.3, 6.8, 18.8), 1.28, .35, 16, .1, '#fff4d0', 'v', 0)
    SWAY[:] = [0, 0]
    head(sh, style=2, set_=False)
    with ext(part=(1, 0, 0, 0)):
        helmet(sh + 7.0)
        lathe('metal', [(2.2, 0), (3.45, .1), (3.6, .75), (2.9, 1.15), (2.2, 1.05)], 24, (0, -.2, sh + 1.9), STEEL)
        lathe('smooth', [(2.9, 0), (3.18, .2), (2.9, .42)], 24, (0, -.2, sh + 2.95), ORANGE)

# ---- the flight director: on the hall's THRONE (its seat at 12), a little back from its origin; no chair of his own
def joint(c, rr, w):
    cyl('smooth', c, rr, w, 11, .5, WHITE, 'v', 0)
    for s in (-1, 1): cyl('smooth', (c[0], c[1] + s*w/2, c[2]), rr*.62, .5, 9, .14, DARK, 'v', 0); cyl('smooth', (c[0], c[1] + s*(w/2 + .2), c[2]), rr*.28, .4, 8, .1, ORANGE, 'v', 0)
def beam(a, b, r0, r1):
    limb([along(a, b, t) for t in (0, .14, .86, 1)], [r0*.8, r0, r1, r1*.8], WHITE, seg=10)
    for t, col in ((.3, ORANGE), (.72, GREY)): band(a, b, t - .035, t + .035, r0, r1, col, out=.2)
def robot():
    base, mid, top, wr = (-19.5, 2, 6.4), (-20.5, 1.5, 29), (-15.5, 1, 49), (-10.6, 5.6, 45.5)
    lathe('smooth', [(.4, 0), (5.4, .2), (5.5, 1.6), (4.6, 2.2), (4.4, 3.4), (3.0, 4.0), (.4, 4.1)], 20, (-19.5, 2, 0), DARK)
    lathe('smooth', [(4.62, 2.35), (4.75, 2.8), (4.62, 3.25)], 20, (-19.5, 2, 0), ORANGE); cyl('smooth', (-19.5, 2, 5), 2.9, 2.4, 12, .5, WHITE, None, 0)
    beam(base, mid, 2.3, 1.9); beam(mid, top, 1.9, 1.55); beam(top, wr, 1.4, 1.1)
    for c, rr, w in ((base, 2.7, 5.2), (mid, 2.6, 4.8), (top, 2.2, 4.2), (wr, 1.5, 3.0)): joint(c, rr, w)
    limb([(-21.5, -1.2, 5), (-23.6, -.8, 17), (-23.2, -.6, 30), (-20, -1.6, 43), (-15.5, -1.8, 51), (-11, 1, 48.6), (-9, 2.6, 46)], [.42]*7, DARK, seg=6)
    d = np.array((.42, .62, -.66)); d /= np.linalg.norm(d); h = np.array(wr) + d*3.2
    limb([np.array(wr) + d, h], [1.05, 1.05], STEEL)
    for s in (-1, 1):
        side = np.array((.83, -.55, 0))*s; P = [h - d*.2 + side*.6, h + d*1.1 + side*1.7, h + d*2.8 + side*1.4, h + d*3.9 + side*.45]
        limb(P, [.48, .42, .32, .2], DARK, seg=7)
    cyl('smooth', tuple(h + np.array((0, 0, 1.0))), .95, 1.5, 10, .25, DARK, 'v', 0)
    with ext(e=.45): cyl('smooth', tuple(h + np.array((0, .8, 1.0))), .55, .3, 8, .08, '#5ad8ff', 'v', 0)

NAVY_, DEEP_ = '#1e2f66', '#131d40'
def coat():
    """the command coat, open: off his shoulders, past the chair's sides to the deck. rows: height, front edge, side, back (u, v)"""
    R_ = [(35.6, (2.2, 1.4), (3.9, -1.0), -2.8), (33.0, (3.6, 3.0), (5.7, -2.2), -4.2), (27.0, (4.6, 4.2), (6.4, -2.8), -4.8), (21.0, (6.2, 3.6), (8.6, -2.4), -5.2),
          (15.0, (8.4, 4.2), (10.8, -1.4), -5.6), (8.0, (9.2, 5.8), (12.0, -.4), -6.2), (1.0, (9.6, 7.2), (13.4, .6), -7.0)]
    for s in (-1, 1):
        def rows(off):
            out_ = []
            for z, F, S_, bv in R_:
                F_, B_ = np.array(F), np.array((0., bv)); C_ = 2*np.array(S_) - (F_ + B_)/2; row = []
                for t in np.linspace(0, 1, 15):
                    q = (1-t)**2*F_ + 2*t*(1-t)*C_ + t*t*B_; w = math.sin(t*math.pi*5 + .6)*.75*max(0, (24 - z)/23); m = np.linalg.norm(q) + 1e-6
                    q = q*(1 + (w - off)/m); row.append((s*float(q[0]), float(q[1]), z))
                out_.append(row)
            return out_
        grid(rows(0), NAVY_, None, False); grid(rows(.3), '#c85a14', None, False, inward=True)
        O = rows(-.05)
        limb([r_[0] for r_ in O], [.36]*len(O), GOLD_, seg=6)
        limb(O[-1], [.34]*len(O[-1]), GOLD_, seg=6)
        limb(O[-2], [.2]*len(O[-2]), GOLD_, seg=5)
    limb([(4.1*math.sin(a), -.3 - 3.0*math.cos(a), 35.4 + 1.5*math.cos(a)**2*(math.cos(a) > 0)) for a in np.linspace(-1.9, 1.9, 13)], [(.55, .8)]*13, NAVY_, seg=8)

def director_body():
    sh = 33/1.16; dz = sh - 31.0
    legs = [(s, (s*2.3, .6, 13.4), (s*2.95, 11.2, 13.4), (s*3.1, 12.2, 5.4)) for s in (-1, 1)]
    for s, hip, knee, ankle in legs:
        leg(s, hip, knee, ankle, WHITE, None, 1.06, seat=True)
        for t, col in ((.4, ORANGE), (.58, BLUE)): band(knee, ankle, t, t + .11, 1.85, 1.3, col, None, .2)
        crease(along(knee, ankle, .12), np.subtract(ankle, knee), 1.65, .3, 2.8, COOL)
        crease(along(hip, knee, .2), np.subtract(knee, hip), 1.95, -2.6, -.6, COOL, None, .28)
        bunch(ankle, [(.5, 1.35, 0), (1.15, 1.8, .12), (1.9, 1.45, .08), (2.6, 1.2, 0)], WHITE, None, s)
        foot(s, s*3.1, 12.2, .18, z=.4, part=(0, 0, 0, 0), acc=GOLD_, k=1.04)
    trunk(WHITE, 16.8, 33.4, dz, k=1.05)
    ell_ = lambda h, ru, rv: [(ru*math.sin(a), .5 + rv*math.cos(a), h) for a in np.linspace(0, 2*math.pi, 21)[:-1]]
    grid([ell_(11.9, 3.0, 2.2), ell_(12.8, 4.4, 3.2), ell_(14.6, 4.3, 3.0), ell_(15.8, 3.6, 2.6)], COOL, cap=(True, True))
    plate(WHITE, [22.6, 25, 27.6, 29.8, 31.6, 32.5], lambda z: (.04, math.pi), dz, .34, 16, 1.05)
    plate(WHITE, [22.6, 25, 27.6, 29.8, 31.6, 32.5], lambda z: (math.pi, 2*math.pi - .04), dz, .34, 16, 1.05)
    for z, col, h in ((29.6, '#6a9ae0', .5), (28.5, '#2a5ab8', .55), (27.1, ORANGE, .75), (22.4, GOLD_, .45)):
        plate(col, [z - h, z + h], lambda zz: (-math.pi, math.pi), dz, .48, 28, 1.05)
    trunk(DARK, 20.4, 21.6, dz, k=1.05, out=.34)
    v = vat(0, 21, dz, .4, k=1.05); box('smooth', -1.3, 1.3, v - .2, v + .7, 20.1 + dz, 21.9 + dz, GOLD_, .25, jit=0)
    v = vat(0, 24.4, dz, .5, k=1.05)  # the chest console
    box('smooth', -2.7, 2.7, v - .5, v + .9, 22.9 + dz, 26.0 + dz, STEEL, .45, jit=0); box('smooth', -1.8, 1.8, v + .6, v + 1.1, 23.8 + dz, 25.6 + dz, DARK, .12, jit=0)
    with ext(e=.45):
        for i, b in enumerate((.7, 1.4, -.1)): box('smooth', -1.5, b, v + .95, v + 1.2, 25.05 + dz - i*.48, 25.3 + dz - i*.48, '#5ad8ff', .05, jit=0)
    for u, col in ((-1.9, '#ff3a20'), (-.8, GOLD_), (.8, '#5ad8ff'), (1.9, '#3a8a4a')): cyl('smooth', (u, v + 1.0, 23.35 + dz), .33, .4, 8, .08, col, 'v', 0)
    lathe('metal', [(1.8, 0), (2.9, .1), (3.05, .65), (2.4, 1.05), (1.8, .95)], 24, (0, -.1, 32.2 + dz), STEEL)
    lathe('smooth', [(2.38, 0), (2.66, .18), (2.38, .4)], 24, (0, -.1, 33.15 + dz), ORANGE)
    for s in (-1, 1):
        Sh, El, Wr = (s*4.55, -.1, sh - 1.1), (s*6.15, 1.1, 20.6), (s*3.9, 6.4, 17.0)
        part = part_arm(s, 33.0)  # add() weighs the points after the 1.16 scale
        arm(s, sh, Sh, El, Wr, NAVY_, NAVY_, 1.14, part)  # his coat's sleeves
        crease(along(Sh, El, .9), np.subtract(El, Sh), 1.25, -2.8, -.4, DEEP_, part, .3)
        band(Sh, El, .36, .5, 1.72, 1.28, ORANGE, part, .14); band(Sh, El, .57, .66, 1.72, 1.28, '#6a9ae0', part, .14)
        band(El, Wr, .66, .78, 1.3, .9, GOLD_, part, .28); band(El, Wr, .84, 1.0, 1.15, .88, GOLD_, part, .3)
        mitten(np.add(Wr, (0, .3, -.1)), (-s*.1, 1, -.12), (-s, 0, 0), '#e8b596', (0, 1, 0, 0) if s < 0 else (0, 0, 1, 0), (0, 0, 1), 1.05, .4)
        # the shoulder plates of command
        u = s*4.3
        limb([(u - s*1.9, -.2, sh + 1.15), (u, -.2, sh + 1.35), (u + s*1.75, -.2, sh + .4)], [(.45, 1.7), (.55, 1.9), (.35, .9)], STEEL, seg=10)
        limb([(u - s*1.5, -.2, sh + 1.7), (u, -.2, sh + 1.95), (u + s*1.3, -.2, sh + 1.2)], [(.25, 1.15), (.3, 1.3), (.2, .6)], GOLD_, seg=8)

def director():
    with at(tr(-1.0, -4.0, 0)): robot()
    with at(tr(0, -2.5, 0)):
        with at(sc(1.16)): director_body()
        coat()
        head(33.0, style=1, col='#8d93a6', old=True)

# ---- the adept: a small white drone that hovers; a visor with one eye, two slim grippers, a soft thruster
CZ = 20.0
SHELL = [(14.6, 1.9), (15.4, 3.9), (17.0, 5.45), (19.2, 6.15), (21.8, 6.05), (24.0, 5.15), (25.6, 3.5), (26.5, 1.5), (26.75, .3)]
def rad(z): return np.interp(z, [s[0] for s in SHELL], [s[1] for s in SHELL])
def on(a, z, out=0.): r = rad(z) + out; return (r*math.sin(a), r*.94*math.cos(a), z)
def skin(col, zs, a0=-math.pi, a1=math.pi, out=0., seg=32):
    closed = a1 - a0 > 6.2
    grid([[on(a, z, out) for a in (np.linspace(a0, a1, seg + 1)[:-1] if closed else np.linspace(a0, a1, seg))] for z in zs], col, None, closed, (closed, closed))

def inset(col, zs, a0, a1, out, seg):  # a panel on the shell, all its edges turned in
    rows = [(zs[0], -.12)] + [(z, out) for z in zs] + [(zs[-1], -.12)]
    grid([[on(a0, z, -.12)] + [on(a, z, o) for a in np.linspace(a0, a1, seg)] + [on(a1, z, -.12)] for z, o in rows], col, None, False)

def adept():
    with ext(tint=SUIT):
        skin(W2, [14.6, 15.4, 17.0, 17.9]); skin(W1, [18.25, 19.2, 21.8, 24.0, 25.6, 26.5, 26.75])
    skin(DARK, [17.85, 18.3], out=-.18)  # the waist's seam
    def oval(half, hh, out, col, m):  # the visor's shape: a soft rounded oval
        grid([[on(a, 21.8 + hh*t, out) for a in np.linspace(-1, 1, m)*half*max(.3, 1 - abs(t)**2.6)**.5] for t in np.sin(np.linspace(-math.pi/2, math.pi/2, 11))], col, None, False)
    oval(.99, 2.55, .18, DARK, 20)
    with ext(e=STORM): oval(.83, 2.1, .34, W1, 18)
    v = on(0, 21.8, .4)[1]
    with ext(e=.55):
        cyl('smooth', (0, v + .1, 21.8), 1.05, .3, 20, .1, '#eaffff', 'v', 0)
    cyl('smooth', (0, v + .32, 21.8), .48, .2, 14, .06, DARK, 'v', 0)
    with ext(tint=TRIM): skin(W1, [15.9, 16.9], out=.2)
    with ext(tint=DEPT): skin(W1, [17.0, 17.7], out=.2)
    with ext(tint=TRIM, rank=2): skin(W1, [24.7, 25.2], out=.22)
    for s, p in ((-1, (0, 1, 0, 0)), (1, (0, 0, 1, 0))):
        with ext(tint=VEST):
            a = s*math.pi/2; inset(W1, [18.7, 19.5, 21.4, 23.0, 23.6], a - .5, a + .5, .42, 8)
        cyl('smooth', (s*6.75, 0, 20.6), 1.25, .8, 16, .25, DARK, 'u', 0); cyl('smooth', (s*7.2, 0, 20.6), .55, .35, 10, .1, ORANGE, 'u', 0)
        with ext(part=p):
            A, B, C_ = (s*7.0, 0, 20.0), (s*9.0, .5, 17.4), (s*8.4, 3.4, 15.4)
            limb([A, B], [.55, .45], STEEL, seg=8); cyl('smooth', B, .8, 1.2, 12, .3, WHITE, 'u', 0)
            limb([B, along(B, C_, .35), along(B, C_, .7), C_], [.45, .95, .9, .6], WHITE, seg=10)
            for t in (-1, 1): limb([(C_[0] + t*.4, C_[1], C_[2]), (C_[0] + t*1.05, C_[1] + 1.1, C_[2] - .55), (C_[0] + t*.35, C_[1] + 2.1, C_[2] - .95)], [.36, .32, .14], DARK, seg=6)
    with ext(tint=VEST): inset(W1, [18.6, 20.4, 22.6, 23.8], math.pi - .55, math.pi + .55, .3, 10)  # a hatch behind
    vb = on(math.pi, 22.3, .34)[1]
    with ext(e=STORM): box('smooth', -1.5, 1.5, vb - .45, vb + .2, 21.6, 23.0, W1, .25, jit=0)
    for i in range(3): box('smooth', -1.6, 1.6, on(math.pi, 19.2, .3)[1] - .4, on(math.pi, 19.2, .3)[1] + .2, 19.0 + i*.55, 19.28 + i*.55, DARK, .08, jit=0)
    for r in (1, 2, 3):
        with ext(rank=r): cyl('smooth', ((r - 2)*1.25, on(math.pi, 20.9, .34)[1] - .25, 20.9), .42, .4, 10, .1, SILVER, 'v', 0)
    limb([(2.0, -1.2, 26.0), (2.7, -1.6, 28.6)], [.22, .14], GREY, seg=6)
    with ext(e=.45): lathe('smooth', [(.1, -.5), (.45, -.25), (.45, .25), (.1, .5)], 10, (2.75, -1.62, 29.0), '#ff4a2a')
    with ext(tint=TRIM, rank=3):  # the high rank's fin
        limb([(0, .8, 26.3), (0, -.5, 27.8), (0, -1.9, 28.8)], [(.3, 1.6), (.26, 1.1), (.1, .25)], W1, seg=8)
    lathe('smooth', [(.4, 12.7), (2.2, 12.9), (2.9, 13.7), (2.6, 14.7), (1.6, 15.0)], 24, (0, 0, 0), DARK)
    lathe('smooth', [(2.75, 13.35), (3.08, 13.65), (2.9, 14.1)], 24, (0, 0, 0), ORANGE)
    with ext(e=.5): lathe('smooth', [(.1, 9.4), (.75, 10.6), (1.45, 11.9), (1.65, 12.75), (.3, 12.95)], 16, (0, 0, 0), '#5ad8ff')

PEOPLE = {'scribe': (scribe, (9200, 1100), None), 'scribe_sit': (scribe_sit, (9200, 1100), None), 'adept': (adept, (5200, 700), None),
          'watch': (watch, (10000, 1100), None), 'MAGOS': (director, (16000, 1200), (-26, 26, -11, 24, 0, 60))}
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--')+1:]; out, names = a[0], a[1:]
    for n, (fn, tris, box_) in PEOPLE.items():
        if not names or n in names: model(n, fn, tris, box_, figure=True)
    write(out)
