# Neon Grid's cast drawn as modern anime characters: the netrunner (standing, and at its desk), the hologram adept, the
# night watchman and the fixer with a screen for a head. Few large shapes, no simulated cloth. Uses tools/hd_art's kit,
# unchanged.
import sys, os, inspect
HERE = os.path.dirname(os.path.abspath(__file__)); T_ = os.path.join(HERE, '..')
sys.path.insert(0, T_); sys.path.insert(0, os.path.join(T_, 'worlds'))
from cyber_kit import *
import kit, cloth as C, figures as P
from figures import ramp

SKIN, HAIR, EYE, LINE = .2, .3, .4, .5  # what the shader draws its own way (material.js vKind)
RO, MA, TR, SA = .25, .5, .75, 1        # the livery's slots: vest (cloth), jacket (cowl), lights (border), strap (department)
HZ = 38.0                               # the human head's middle

@contextmanager
def kind(k):
    b = CUR[0]; n = len(b.x)
    try: yield
    finally:
        for x in b.x[n:]: x[:, 2] = k

# ---------------------------------------------------------------- drawing tools
def lerp(T, z): return [float(np.interp(z, [t[0] for t in T], [t[i] for t in T])) for i in range(1, len(T[0]))]
def shade(k): return lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., k)[:, None]
def flip(q): return (q[0], -q[1], q[2])  # Blender's axes <-> (u, v, z)

def limb(mat, pts, radii, col='#ffffff', seg=12, n=5, part=None, fold=None):
    """a tapered tube through Blender-axis points; radii: (share of the way, radius)"""
    Q = [np.array(q, float) for q in cat(pts, n)]; t = np.linspace(0, 1, len(Q))
    rad = np.interp(t, [r[0] for r in radii], [r[1] for r in radii])
    b = CUR[0]; k = len(b.p)
    sweep(mat, [flip(q) for q in Q], circ(1, seg), None, col, rad=list(rad), jit=0)
    if part is not None: b.p[k:] = [part(V) for V in b.v[k:]]

def loft(mat, T, col='#ffffff', m=28, c=(0, 0), part=None, shad=None, fold=None):
    """a closed body of elliptical sections, Blender axes. T: (z, half width, half depth) from the foot up"""
    V = []; n = len(T)
    for z, rx, ry in T:
        for j in range(m):
            a = 2*math.pi*j/m; f = fold(a, z) if fold else 0
            V.append((c[0]+(rx+f)*math.sin(a), c[1]-(ry+f)*math.cos(a), z))
    F = [(i*m+j, i*m+(j+1) % m, (i+1)*m+(j+1) % m, (i+1)*m+j) for i in range(n-1) for j in range(m)]
    F += [tuple(range(m))[::-1], tuple((n-1)*m+j for j in range(m))]
    V = np.array(V, float); cc = hexc(col)[None]*(np.ones((len(V), 1)) if shad is None else shad(V)[:, None])
    add(mat, V, F, np.zeros((sum(len(f) for f in F), 2)), cc, 0, part)

def shell(at_, n, m, tint=None, mat='cloth', col='#ffffff', thick=.35, part=None, k=.4, proud=0., rows=(0, None), cols=(0, None), e=0.):
    """an analytic panel sewn solid: at_(row share from the top, column share) -> Blender point"""
    p = C.Panel(n, m, at_)
    kw = {'e': e}
    if tint is not None: kw['tint'] = tint
    with ext(**kw): C.sew(p, p.V, mat, col, thick=thick, part=part, shade=shade(k), proud=proud, rows=rows, cols=cols)
    return p

def band(P_, tint, w=.35, e=.16, col='#ffffff', mat='smooth', part=None):
    """a flat ribbon along Blender-axis points"""
    with ext(tint=tint, e=e):
        b = CUR[0]; k = len(b.p); Q = np.array(P_, float); round_ = np.ptp(Q[:, 2]) < .5*max(np.ptp(Q[:, 0]), np.ptp(Q[:, 1]))
        w_ = w*.62 if round_ and e else w  # a lit trim stays thin
        if round_: sweep(mat, [flip(q) for q in P_], [(-.12, -w_), (.12, -w_), (.12, w_), (-.12, w_)], (0, 0, 1), col, jit=0)
        else:  # a strap or an edge running down: flat on the body, its width across the way it goes
            V = [flip(q) for q in P_]
            sweep(mat, V, [(-w_, -.12), (w_, -.12), (w_, .12), (-w_, .12)], (0, 1, 0), col, jit=0)
        if part is not None: b.p[k:] = [part(V) for V in b.v[k:]]

def lock(Q, w, col='#ffffff', k=HAIR, tint=0, e=0.):
    """one lock of hair: a flat blade, pointed, through (u, y, z) Blender points"""
    Q = cat(Q, 4); n = len(Q)
    with kind(k), ext(tint=tint, e=e):
        sweep('smooth', [flip(q) for q in Q], [(.66*w, 0), (.26*w, .3), (-.26*w, .3), (-.66*w, 0), (0, -.18)], (0, 1, .25), col,
              rad=[max(.05, (1-(i/(n-1))**2.4)) for i in range(n)], jit=0)

def decal_on(f, pts, col, up, k=LINE, e=0.):  # a flat convex shape laid on a field's front: pts (u, z)
    at_ = lambda u, z: (u, -front(f, u, z)-up, z); c = np.mean(pts, 0); V = np.array([at_(*c)]+[at_(*q) for q in pts]); n = len(pts)
    F = [(0, 1+i, 1+(i+1) % n) for i in range(n)]
    if np.cross(V[2]-V[1], V[0]-V[1])[1] > 0: F = [t[::-1] for t in F]
    with kind(k), ext(e=e): add('smooth', V, F, np.zeros((3*n, 2)), col, 0)
def stroke_on(f, top, low, col, up, k=LINE):
    for a, b, c, d in zip(top, top[1:], low[1:], low): decal_on(f, [a, b, c, d], col, up, k)
def front(f, u, z):  # where a field's face stands at (u, z), seen from before: v
    y = np.linspace(-9, 2, 551); d = f([np.full_like(y, u), y, np.full_like(y, z)]); i = np.argmax(d < 0) if (d < 0).any() else np.argmin(d); return -float(y[i])

def hand(Wr, d, side, back, curl=.8, glove='#22222c', tip='#d99c7c', k=0, size=1., weight=None):
    """a slender hand from the wrist Wr along d (Blender's axes), thumb toward side, its back toward back"""
    Wr, d, side = (np.array(x, float) for x in (Wr, d, side)); d = d/np.linalg.norm(d); side = side-d*side.dot(d); side /= np.linalg.norm(side)
    up = np.cross(side, d); up = up*(1 if up.dot(np.array(back, float)) >= 0 else -1); s = size
    p = lambda a, b, c: Wr+(d*a+side*b+up*c)*s
    F = [(p(1.7, b, .1), p(2.8+l*.4, b*1.2, .15-.3*curl), p(3.1+l*.9-curl*.5, b*1.3, -.4-curl)) for b, l in ((-.92, .5), (-.31, .9), (.31, .95), (.9, .7))]
    Th = (p(.7, .85, -.1), p(1.7, 1.7, -.35), p(2.6, 1.6, -.85))
    def f(X):
        L = [sum((X[i]-Wr[i])*b[i] for i in range(3))/s for b in (d, side, up)]
        o = smin(ell(L, (1.0, 0, 0), (1.45, 1.2, .6))*s, cap(X, p(-.9, 0, 0), p(.2, 0, 0), .8*s, .9*s), .4)
        for a, b, c in F: o = smin(o, smin(cap(X, a, b, .34*s, .3*s), cap(X, b, c, .3*s, .22*s), .1), .08)
        return smin(o, smin(cap(X, Th[0], Th[1], .42*s, .36*s), cap(X, Th[1], Th[2], .34*s, .27*s), .1), .18)
    Pn = np.array([p(-1.2, 0, 0), *[q for t in F for q in t], *Th])
    def col(V): a = (V-Wr) @ d; return np.where((a > 2.6*s)[:, None], hexc(tip), hexc(glove))
    with kind(k): sdf('smooth', f, Pn.min(0)-1.0, Pn.max(0)+1.0, .17, colf=col, ratio=.3)

# ---------------------------------------------------------------- the human head
SK, SKD = '#f4c9a8', '#dca586'
def skull_at(X, hz=HZ):
    x, y, z = X; o = smin(ell(X, (0, .35, hz+.35), (2.65, 2.9, 2.95)), ell(X, (0, -.75, hz-1.55), (1.75, 1.75, 1.75)), .9)
    o = smin(o, ell(X, (0, -1.8, hz-2.8), (.55, .6, .5)), .85)
    return smin(o, cap(X, (0, -2.55, hz-.75), (0, -2.98, hz-1.12), .08, .16), .3)
def skin_head(dz=0, hz=HZ, col=SK, ears=True):
    with at(tr(0, 0, dz)), ext(part=(1, 0, 0, 0)):
        with kind(SKIN):
            sdf('smooth', lambda X: skull_at(X, hz), (-3.4, -3.8, hz-4), (3.4, 4, hz+3.8), .24, col, ratio=.16)
            limb('smooth', [(0, .2, hz-5), (0, .1, hz-2)], [(0, 1.2), (1, 1.05)], '#dca586', 10, 2)
            if ears:
                for s in (-1, 1): sdf('smooth', lambda X, s=s: ell(X, (s*2.62, .45, hz-.75), (.34, .65, .95)), (s*2.62-1, -.8, hz-2.2), (s*2.62+1, 1.7, hz+.7), .2, col, ratio=.2)

# ---------------------------------------------------------------- the netrunner
BODY = [(19.6, 4.15, 2.95), (21.0, 4.25, 3.0), (22.8, 3.85, 2.75), (25.6, 4.45, 3.15), (28.6, 5.35, 3.45), (30.8, 5.75, 3.3), (32.0, 4.9, 2.9), (33.2, 2.4, 2.2)]
def body_at(a, z, out=0., T=BODY):
    rx, ry = lerp(T, z); return ((rx+out)*math.sin(a), -(ry+out)*math.cos(a), z)

def jacket(dz=0):
    """the hoodie, the vest over it (open before), the strap, the cell on the back, the lights"""
    def fold(a, z):  # a few drawn creases above the waist band
        return .28*math.sin(a*5+z*1.1)*math.exp(-((z-22)/1.6)**2)
    with ext(tint=MA):
        loft('cloth', [(z, *lerp(BODY, z)) for z in (19.8, 21.0, 22.0, 22.8, 24, 25.6, 27.2, 28.6, 29.8, 30.8, 31.6, 32.3, 33.0)], '#ffffff', 24, fold=fold)
        loft('cloth', [(19.4, 4.3, 3.1), (19.7, 4.5, 3.3), (21.0, 4.55, 3.35), (21.2, 4.3, 3.1)], '#9c9cae', 24)  # the hem's rib
    # the vest: a cut piece, open in a deep V, shorter at the back
    def vest(r, c):
        top = 32.3
        z_ = top-r*(top-23.4)
        a0 = .2+.55*ramp(z_, 27.0, 32.0)
        a = a0+(2*math.pi-2*a0)*(1-c)
        z = z_
        out = .42+.18*math.sin(math.pi*((z-23.4) % 3.0)/3.0)
        return body_at(a, z, out)
    shell(vest, 13, 34, RO, thick=.3)
    for c in (0, 1):  # its two front edges, piped in light
        band([vest(r, c) for r in np.linspace(0, 1, 9)], TR, .22, .2)
    band([body_at(a, 23.55, .72) for a in np.linspace(.2, 2*math.pi-.2, 36)], TR, .24, .14)
    for z in (26.4,):  # a seam across the back, drawn as a step of shade
        band([body_at(a, z, .66) for a in np.linspace(1.15, 2*math.pi-1.15, 28)], RO, .16, 0, '#6a6a7a', 'cloth')
    # the strap from the shoulder to the hip, a buckle
    S = [body_at(math.asin(np.clip(u/lerp(BODY, z)[0], -1, 1)), z, .85) for u, z in ((3.9, 31.2), (2.0, 29.0), (-.2, 26.6), (-2.3, 24.2), (-3.6, 22.6))]
    band(S, SA, .55, .05, mat='leather')
    band([body_at(math.pi-math.asin(np.clip(u/lerp(BODY, z)[0], -1, 1)), z, .85) for u, z in ((3.9, 31.2), (2.0, 29.0), (-.2, 26.6), (-2.3, 24.2), (-3.6, 22.6))], SA, .55, .05, mat='leather')
    bx_, by_, bz_ = body_at(-.02, 26.8, 1.05); box('metal', bx_-.75, bx_+.75, -by_-.15, -by_+.35, bz_-.6, bz_+.6, LITE, .15)
    # a chest tag, a pouch at the hip
    px_, py_, pz_ = body_at(-.75, 28.6, .7)
    with ext(tint=TR, e=.3): box('smooth', px_-.8, px_+.8, -py_-.1, -py_+.3, pz_-.3, pz_+.3, '#ffffff', 0)
    box('leather', 2.2, 4.6, 2.1, 3.9, 20.0, 22.6, '#2a2a36', .4)
    # the cell on the back: a square of light round a storm
    y = lerp(BODY, 27.6)[1]+.75
    with at(tr(0, -y, 27.8)):
        box('metal', -2.5, 2.5, -.6, .2, -2.5, 2.5, DARK, .55)
        with ext(tint=SA, e=.2):
            ring('smooth', rrect(-2.25, 2.25, -2.25, 2.25, .5), rrect(-1.75, 1.75, -1.75, 1.75, .35), -.95, -.55, '#ffffff')
        with ext(e=STORM): box('smooth', -1.6, 1.6, -.85, -.5, -1.6, 1.6, '#ffffff', .3)
    # the hood's neck, two cords of light
    with ext(tint=MA, part=(1, 0, 0, 0)): loft('cloth', [(32.2, 3.0, 2.6), (33.3, 2.35, 2.2), (34.2, 2.0, 2.0)], '#ffffff', 20)
    for s in (-1, 1):
        band([(s*.75, -2.75, 32.8), (s*1.0, -lerp(BODY, 31)[1]-.55, 31.0), (s*.9, -lerp(BODY, 29)[1]-.95, 28.8+.5*s)], TR, .13, .25)

def mask_visor(dz=0):
    """black glass over the eyes with the model's storm, a sharp half mask over mouth and chin"""
    with at(tr(0, 0, dz)), ext(part=(1, 0, 0, 0)):
        def surf(a, z, out):
            # round the face: the skull's own front near the middle, an ellipse toward the temples
            return ((2.72+out)*math.sin(a), .25-(3.05+out)*math.cos(a)**.8 if math.cos(a) > 0 else .25, z)
        def visor(r, c):
            a = 1.42-2.84*c; q = abs(a)/1.42
            top = HZ+.55+.28*q; low = HZ-1.25+.95*q**3+.4*math.exp(-(a/.16)**2)
            return surf(a, top-(top-low)*r, .24)
        with ext(e=STORM): shell(visor, 4, 25, mat='smooth', thick=.25, k=1., e=STORM)
        P0 = [visor(0, c) for c in np.linspace(0, 1, 17)]
        sweep('metal', [(x, -y+.1, z+.08) for x, y, z in P0], circ(.19, 5), None, '#40424f', jit=0)
        band([(x*1.01, y-.12, z) for x, y, z in [visor(1, c) for c in np.linspace(0, 1, 17)]], 0, .09, 0, '#15151d')
        for s in (-1, 1):  # its hinge at the temple
            box('metal', s*2.85-.3, s*2.85+.3, -.9, .7, HZ-.55, HZ+.75, '#40424f', .22)
            with ext(tint=TR, e=.4): box('smooth', s*3.14-.08, s*3.14+.08, -.7, .5, HZ+0, HZ+.22, '#ffffff', 0)
        def mask(r, c):
            a = 1.2-2.4*c; q = abs(a)/1.2
            top = HZ-1.55-.15*q+.3*math.exp(-(a/.2)**2); low = HZ-3.55+1.7*q**1.6
            z = top-(top-low)*r; w = (1-.3*r)
            return ((2.45*w+.1)*math.sin(a), -.1-(2.9-.9*r*r)*math.cos(a)**.8-.28*math.exp(-(a/.3)**2)*(1-r), z)
        shell(mask, 6, 21, mat='smooth', col='#343646', thick=.3, k=.6)
        band([mask(.5, c) for c in np.linspace(.04, .96, 17)], 0, .08, 0, '#181820')
        for s in (-1, 1):
            for k in range(2):
                a, b = mask(.66+k*.17, .5+s*.2), mask(.58+k*.17, .5+s*.36)
                band([(a[0], a[1]-.22, a[2]), (b[0], b[1]-.22, b[2])], TR, .09, .34)

def hair(dz=0):
    with at(tr(0, 0, dz)), ext(part=(1, 0, 0, 0)):
        with kind(HAIR):  # the mass under the hood
            sdf('smooth', lambda X: smax(ell(X, (0, .45, HZ+.8), (2.95, 3.1, 2.9)), -ell(X, (0, -2.9, HZ-.9), (3.1, 2.6, 2.7)), .25), (-4, -3.5, HZ-2.6), (4, 4.2, HZ+4.2), .26, '#ffffff', ratio=.12)
        # the fringe: large locks sweeping to the east side, one over the visor
        for Q, w in (([(.9, -2.2, HZ+2.9), (-1.0, -3.55, HZ+2.0), (-2.3, -3.25, HZ+.2)], 1.15),
                     ([(1.1, -2.3, HZ+2.95), (.2, -3.75, HZ+1.9), (-.95, -3.7, HZ+.55)], 1.1),
                     ([(1.2, -2.3, HZ+2.95), (1.5, -3.6, HZ+1.8), (1.05, -3.6, HZ+.85)], .85),
                     ([(1.3, -2.1, HZ+2.8), (2.45, -3.05, HZ+1.5), (2.65, -2.7, HZ-.1)], .9),
                     ([(-1.7, -1.8, HZ+2.2), (-2.75, -2.6, HZ-.2), (-2.55, -2.75, HZ-2.6)], .75)):
            lock(Q, w)
        # one long dyed lock beside the face, in the lights' colour
        lock([(2.2, -1.7, HZ+1.6), (2.95, -2.45, HZ-1.2), (2.6, -2.85, HZ-3.2), (2.95, -3.1, HZ-5.2)], .8, tint=TR, e=.1, k=0)

def hood(dz=0):
    Q = np.array((0, .4, HZ+.1+dz)); B = np.array((0, .93, -.36)); B /= np.linalg.norm(B); Rr = np.array((3.6, 4.1, 4.0))
    def rim(a): c = math.cos(a); return np.array(((3.3*math.sin(a)*(1+.1*max(0, -c))), -2.3-.95*max(0, c)**2+.5*max(0, -c), 3.65*c if c > 0 else 4.3*c))
    def hang(r, c):
        a = 2*math.pi*c; u0 = rim(a); l = np.linalg.norm(u0); u = P.dirs(u0/l, B, r*.995); s = min(1, r*4); peak = max(0, u.dot((0, .86, .5)))**5
        return Q+u*(l*(1-s)+Rr*s)+np.array((0, 1.3, -.2))*peak+u*.16*math.sin(5*a)*math.sin(math.pi*r)**2
    q = C.Panel(12, 36, hang, True); part = lambda V: np.stack([ramp(V[:, 2], 33.6+dz, 36+dz), *[np.zeros(len(V))]*3], 1)
    with ext(tint=MA): C.sew(q, q.V, thick=.35, rows=(1, None), part=part, shade=shade(.2))
    with ext(tint=MA): C.sew(q, q.V, thick=.45, proud=.14, rows=(0, 1), part=part, col='#8e8ea6', shade=shade(.45))
    with ext(tint=TR, e=.15):  # a short light down each side of its edge
        for s in (-1, 1):
            E_ = [q.V[0][j] for j in range(36) if q.V[0][j][0]*s > 2.2 and HZ-1.8+dz < q.V[0][j][2] < HZ+2.4+dz]
            E_ = sorted(E_, key=lambda p: p[2])
            if len(E_) > 1:
                b = CUR[0]; k = len(b.p); tube('smooth', [(x*1.06, -y+.3, z) for x, y, z in E_], .15, 4, '#ffffff', 1); b.p[k:] = [part(V) for V in b.v[k:]]

def arm(s, S, E, W, dz=0, curl=.8, back=None, still=False):
    """a full sleeve gathered at a cuff, a fingerless glove"""
    S, E, W = (np.array(q, float) for q in (S, E, W)); d = (W-E)/np.linalg.norm(W-E); i = 1 if s < 0 else 2
    def part(V):
        o = np.zeros((len(V), 4))
        if not still: o[:, i] = ramp(np.linalg.norm(V-S-(0, 0, dz), axis=1), .6, 3.2)
        return o
    A = W-d*1.3
    with ext(tint=MA):
        limb('cloth', [S+np.array((-s*.9, 0, .25)), S, S*.5+E*.5, E, E*.45+A*.55, A], [(0, .5), (.06, 1.35), (.13, 1.75), (.24, 1.85), (.48, 1.5), (.6, 1.75), (.84, 1.9), (1, 1.25)], '#ffffff', 12, 4, part)
        b = CUR[0]; k = len(b.p); sweep('cloth', [flip(A-d*.2), flip(W+d*.05)], circ(1.12, 12), None, '#8e8ea6', jit=0); b.p[k:] = [part(V) for V in b.v[k:]]
    with ext(tint=TR, e=.18):
        b = CUR[0]; k = len(b.p); sweep('smooth', [flip(W-d*.75), flip(W-d*.45)], circ(1.27, 12), None, '#ffffff', jit=0); b.p[k:] = [part(V) for V in b.v[k:]]
    q = [0, 0, 0, 0]
    if not still: q[i] = 1
    with ext(part=tuple(q)):
        hand(W-d*.1, d, (-s, 0, .25) if abs(d[2]) > .5 else (-s, 0, 0), back if back is not None else (s, 0, 0), curl)

def shoe(x, y, part):
    with ext(part=part):
        def up(X): return smax(smin(cap(X, (x, y+.3, 2.2), (x, y-2.2, 1.5), 1.55, 1.2), cap(X, (x, y+.2, 2.2), (x, y+.25, 4.0), 1.45, 1.4), .6), 1.0-X[2], .15)
        sdf('smooth', up, (x-3, y-5, .6), (x+3, y+3, 6), .26, '#2b2c3a', ratio=.11)
        def slab(z0, z1, g, col):
            T = []
            for v, w in ((-3.6, .7), (-3.0, 1.35+g), (-1.0, 1.65+g), (1.2, 1.6+g), (2.0, .9)): T.append((v, w))
            O = [(x+w, y+v) for v, w in T] + [(x-w, y+v) for v, w in T[::-1]]
            n = len(O); V = [(a, b, z) for z in (z0, z1) for a, b in O]
            F = [(j, (j+1) % n, n+(j+1) % n, n+j) for j in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2*n))]
            V = np.array(V); c = V.mean(0)
            a_, b_, c_ = V[F[0][0]], V[F[0][1]], V[F[0][2]]
            if np.cross(b_-a_, c_-a_).dot((a_+c_)/2-c) < 0: F = [f[::-1] for f in F]
            add('smooth', V, F, np.zeros((sum(map(len, F)), 2)), col, 0)
        slab(0, 1.05, 0, '#d5d7e6')
        with ext(tint=TR, e=.2): slab(.45, .7, .1, '#ffffff')
        band([(x-.85, y-1.7, 2.95), (x+.85, y-1.7, 2.95)], 0, .22, 0, LITE)

def stride_part(k=.8): return lambda V: np.stack([0*V[:, 2]]*3+[k*ramp(-V[:, 2], -19, -4)], 1)

def trousers(legs_, part):
    """legs_: per side (hip, knee, ankle), Blender axes"""
    col = '#3b3e56'
    for H, K, A in legs_:
        H, K, A = (np.array(q, float) for q in (H, K, A)); u = (A-K)/np.linalg.norm(A-K)
        limb('cloth', [H, (H+K)/2, K, K+u*(np.linalg.norm(A-K)*.45), A-u*.9, A], [(0, 2.25), (.3, 2.05), (.5, 1.55), (.66, 1.7), (.87, 1.85), (.93, 1.35), (1, 1.2)], col, 12, 4, part)
    s = legs_[0][0]
    loft('cloth', [(s[2]-2.0, 2.9, 2.0), (s[2]-.6, 4.2, 2.8), (s[2]+1.2, 4.25, 2.95), (s[2]+2.0, 3.9, 2.6)], col, 20, c=(0, s[1]), part=part)

def cargo(s, c, part, tilt=0.):  # one flat pocket on the thigh, its flap and strap
    with at(tr(s*c[0], c[1], c[2]), rot('x', tilt)), ext(part=part):
        box('cloth', -.35, .35, -1.25, 1.25, -1.9, 1.1, '#33354a', .25)
        box('cloth', -.5, .5, -1.4, 1.4, .5, 1.35, '#23242f', .2)

def netrunner_top(dz=0):
    jacket(); skin_head(); hair(); mask_visor(); hood()

def ranks(dz=0, stand=True):
    with ext(rank=2, part=(1, 0, 0, 0)):  # a headset over the hood
        for s in (-1, 1):
            with at(tr(s*4.15, .1, HZ-.35+dz)):
                cyl('metal', (0, 0, 0), 1.35, .9, 14, .3, DARK, 'u')
                with ext(tint=TR, e=.35): cyl('smooth', (s*.5, 0, 0), .7, .2, 12, .05, '#ffffff', 'u')
        sweep('metal', [(4.15*math.sin(a), 0.1, HZ-.2+dz+4.85*math.cos(a)) for a in np.linspace(-1.45, 1.45, 17)], [(-.3, -.8), (.3, -.8), (.3, .8), (-.3, .8)], (0, 1, 0), '#40424f', jit=0)
    y = -lerp(BODY, 22.4)[1]
    with ext(rank=2):  # the deck, low on the back
        box('metal', -3.0, 3.0, y-2.0, y+.3, 20.0+dz, 23.4+dz, DARK, .5, seg=2)
        box('metal', -2.3, 2.3, y-2.35, y-1.9, 20.5+dz, 22.9+dz, BLK, .15)
        with ext(tint=TR, e=.35):
            for k in range(2): box('smooth', -1.8, 1.5-k*1.1, y-2.55, y-2.3, 20.9+k*.9+dz, 21.3+k*.9+dz, '#ffffff', 0)
    with ext(rank=3):
        def col_(r, c):  # a tall collar behind the hood
            a = 1.25+(2*math.pi-2.5)*(1-c); z0 = 30.9; z1 = 33.2+2.2*ramp(-math.cos(a), -.3, 1)
            z = z1-(z1-z0)*r; q = 1-r
            return ((3.3+1.7*q)*math.sin(a), -(2.9+2.3*q)*math.cos(a), z+dz)
        shell(col_, 4, 24, RO, thick=.45)
        band([col_(0, c) for c in np.linspace(0, 1, 25)], TR, .2, .18)
        for s in (-1, 1): cable([(s*2.4, y-1.4, 23.0+dz), (s*4.0, -5.6, 26+dz), (s*3.0, -5.3, 29.6+dz), (s*1.6, -3.9, 32.6+dz)], BLK, .42, 6, 4)
        tube('metal', [(3.2, y-1.4, 22+dz), (6.0, -5.6, 30+dz), (6.5, -6.0, 40+dz)], .26, 6, LITE, 3)
        with ext(e=STORM): lathe('smooth', [(.05, 0), (.6, .35), (.75, 1.1), (.5, 1.8), (.05, 2.2)], 8, (6.5, -6.0, 39.6+dz), '#ffffff', jit=0)

def pleat(x): x = x-math.floor(x); return (x/.68 if x < .68 else (1-x)/.32)*2-1  # a long face and a short one
def skirt_half(s, top, low, rx0, ry0, gap, part=None):
    def t(r, c):
        cc = c if s > 0 else 1-c  # from the back's middle round to the side
        a = 1.45+(math.pi-1.45-gap(r))*(1-cc); a *= s
        z = top-r*(top-low-1.6*math.sin(a)**2-1.8*(1-cc)*0)
        w = .8*r*pleat((1-cc)*3+.2)
        return ((rx0+2.5*r+w)*math.sin(a), -(ry0+2.7*r+w)*math.cos(a)+.7*r, z)
    with ext(rank=3):
        shell(t, 8, 19, RO, thick=.3, part=part, k=.4)
        band([t(1, c) for c in np.linspace(0, 1, 19)], TR, .24, .13, part=part)
def tails():  # rank 3: the long split coat from under the vest
    def hem(V): o = np.zeros((len(V), 4)); o[:, 3] = .55*ramp(-V[:, 2], -20, -7); return o
    for s in (-1, 1): skirt_half(s, 23.6, 7.0, 4.6, 3.4, lambda r: .02+.3*r*r, hem)

def scribe():
    part = stride_part()
    trousers([((s*1.95, .1, 19.4), (s*2.25, -.25, 11.4), (s*2.55, .3, 3.6)) for s in (-1, 1)], part)
    for s in (-1, 1):
        cargo(s, (4.25, .1, 14.6), (0, 0, 0, .34))
        shoe(s*2.65, .1, (0, 0, 0, .8))
    netrunner_top(); ranks(); tails()
    for s in (-1, 1): arm(s, (s*5.2, .2, 30.8), (s*7.0, .9, 25.0), (s*6.9, -1.4, 19.6), 0, .5)

def scribe_sit():
    dz = -3.6
    legs_ = [((s*2.2, .2, 15.8), (s*3.3, -8.3, 15.2), (s*3.8, -8.8, 3.6)) for s in (-1, 1)]
    trousers(legs_, None)
    for s in (-1, 1): shoe(s*3.8, -8.9, (0, 0, 0, 0))
    with at(tr(0, 0, dz)):
        netrunner_top(); ranks(0, False)
    for s in (-1, 1):
        arm(s, (s*5.2, .2, 30.8+dz), (s*7.0, -3.0, 22.4), (s*3.8, -10.3, 23.2), 0, .45, (0, 0, 1), True)
    # rank 3: the coat's skirts laid either side of the stool
    for s in (-1, 1): skirt_half(s, 19.6, 7.2, 4.6, 3.4, lambda r: .03+.34*r*r)
    lathe('metal', [(3.4, 0), (3.7, .5), (1.1, 1.1), (.8, 9.8), (1.5, 10.8), (.8, 11.4)], 16, (0, -.6, 0), MID)
    lathe('leather', [(.6, 11.4), (4.3, 11.6), (4.7, 12.4), (4.4, 13.2), (.1, 13.4)], 20, (0, -.6, 0), '#24242e')
    with ext(e=.25): lathe('smooth', [(1.6, 0), (1.85, .18), (1.6, .36)], 18, (0, -.6, 5), PINK)

# ---------------------------------------------------------------- the adept: a hologram daemon
def adept():
    lathe('metal', [(.2, 0), (7.2, 0), (7.4, .6), (6.6, 1.6), (5.2, 1.9), (4.8, 1.4), (.2, 1.4)], 30, (0, 0, 0), '#2c2e40', jit=0)
    with ext(tint=TR, e=.11):
        lathe('smooth', [(5.75, 1.75), (6.0, 2.0), (6.25, 1.72)], 30, (0, 0, 0), '#ffffff', jit=0)
        lathe('metal', [(.05, 1.45), (1.5, 1.5), (1.3, 1.85), (.05, 1.95)], 18, (0, 0, 0), '#4a4c64', jit=0)
    # the body breaking into blocks above the disc
    rs = np.random.RandomState(5)
    for i in range(14):
        t = i/13; z = 10.6-7.0*t; a = i*2.4; q = (2.7-1.5*t)*(.5+.5*rs.rand()); s = 1.15-.75*t
        with ext(tint=(MA if i % 4 else TR), e=.07+.08*t):
            with at(tr(q*math.cos(a), q*math.sin(a)*.7, z), rot('z', .4)): box('smooth', -s/2, s/2, -s/2, s/2, -s/2, s/2, '#ffffff', 0)
    # the coat of light: slim at the waist, its skirt cut into long points
    B = [(11.0, 3.6, 2.7), (14.0, 3.0, 2.25), (16.6, 2.35, 1.75), (19.0, 3.0, 2.15), (20.8, 3.9, 2.25), (22.0, 3.6, 2.0), (23.0, 1.5, 1.4)]
    with ext(tint=MA, e=.05): loft('smooth', [(z, *lerp(B, z)) for z in (16.2, 17.2, 18.4, 19.4, 20.2, 21.0, 21.7, 22.4, 23.0)], '#c4c9da', 20)
    def skirt(r, c):
        a = .28+(2*math.pi-.56)*(1-c); pt = abs(((c*7) % 1)-.5)*2  # 1 at a point's tip
        low = 11.0+2.6*(1-pt)-1.2*max(0, -math.cos(a)); z = 16.9-(16.9-low)*r
        return ((2.55+2.3*r)*math.sin(a), -(1.95+1.7*r)*math.cos(a)+.5*r, z)
    with ext(tint=MA, e=.05):
        p = C.Panel(6, 29, skirt); C.sew(p, p.V, 'smooth', '#b9bfd4', thick=.22, shade=shade(.4))
    for c in (0, 1): band([skirt(r, c) for r in np.linspace(0, 1, 6)], TR, .17, .28)
    # the belt and the core
    with ext(tint=TR, e=.16): loft('smooth', [(16.4, 2.6, 2.0), (17.1, 2.6, 2.0)], '#ffffff', 20)
    with at(tr(0, lerp(B, 19.9)[1]+.25, 19.8)):
        ring('metal', hexa(0, 0, 1.25), hexa(0, 0, .85), -.3, .4, DARK)
        with ext(tint=SA, e=.4): prism('smooth', hexa(0, 0, .82)[:-1], -.2, .55, .12, '#ffffff')
    # the mantle: a short cape, pointed before and behind
    def cape(r, c):
        a = .35+(2*math.pi-.7)*(1-c); low = 19.7-1.5*max(0, -math.cos(a))**2+1.0*math.sin(a)**2
        z = 23.3-(23.3-low)*r; q = math.sin(min(1, r*1.6)*math.pi/2)
        return ((1.5+3.6*q)*math.sin(a), -(1.4+1.55*q)*math.cos(a), z)
    def cape_part(V): o = np.zeros((len(V), 4)); w = .35*ramp(np.abs(V[:, 0]), 3.0, 5.5); o[:, 1] = np.where(V[:, 0] < 0, w, 0); o[:, 2] = np.where(V[:, 0] > 0, w, 0); return o
    with ext(tint=RO, e=.05): p = C.Panel(6, 25, cape); C.sew(p, p.V, 'smooth', thick=.28, shade=shade(.35), part=cape_part)
    band([cape(1, c) for c in np.linspace(0, 1, 29)], TR, .2, .26, part=cape_part)
    # arms: slim, their sleeves flaring wide at the wrist
    for s, i in ((-1, 1), (1, 2)):
        S, E, W = np.array((s*4.3, 0, 21.4)), np.array((s*5.9, -.3, 18.2)), np.array((s*6.2, -2.4, 15.9)); d = (W-E)/np.linalg.norm(W-E)
        def part(V, i=i, S=S):
            o = np.zeros((len(V), 4)); o[:, i] = .8*ramp(np.linalg.norm(V-S, axis=1), .5, 4); return o
        with ext(tint=MA, e=.06): limb('smooth', [S, E, W], [(0, .95), (.4, .7), (.72, .95), (1, 1.75)], '#c4c9da', 10, 4, part)
        q = [0, 0, 0, 0]; q[i] = .8
        with ext(part=tuple(q)):
            with ext(tint=TR, e=.3): sweep('smooth', [flip(W-d*.25), flip(W+d*.12)], circ(1.85, 12), None, '#ffffff', jit=0)
            with ext(tint=MA, e=.1): hand(W+d*.35, d, (-s, 0, .2), (s, 0, 0), .5, '#e4e8f4', '#f4f6fc', 0, .82)
    # the head: a face of light under a pointed hood, the storm across its eyes, two long tails of light
    k = .84; off = 26.2-HZ*k
    with at(tr(0, 0, off), sc(k)), ext(e=.04):
        skin_head(0, HZ, '#e8ebf6', False)
    with at(tr(0, 0, off), sc(k)), ext(part=(1, 0, 0, 0)):
        def visor(r, c):
            a = 1.35-2.7*c; q = abs(a)/1.35; top = HZ+.45+.25*q; low = HZ-1.15+.85*q**3+.4*math.exp(-(a/.16)**2); z = top-(top-low)*r
            return (2.95*math.sin(a), .25-3.3*max(0, math.cos(a))**.8, z)
        with ext(e=STORM): p = C.Panel(4, 21, visor); C.sew(p, p.V, 'smooth', thick=.25)
        band([visor(0, c) for c in np.linspace(0, 1, 17)], 0, .2, 0, '#32344a')
        stroke_on(skull_at, [(-.55, HZ-2.02), (0, HZ-2.14), (.6, HZ-1.9)], [(-.5, HZ-2.12), (0, HZ-2.3), (.55, HZ-2.0)], '#4a4a6a', .08)
        for Q, w in (([(.6, -2.2, HZ+2.9), (-.9, -3.55, HZ+2.0), (-2.1, -3.3, HZ+.4)], 1.1), ([(.8, -2.3, HZ+2.9), (.6, -3.75, HZ+1.9), (-.3, -3.75, HZ+.65)], 1.0), ([(1.0, -2.2, HZ+2.9), (2.1, -3.3, HZ+1.7), (2.3, -3.1, HZ+.1)], 1.0)):
            lock(Q, w, '#d9def2', 0, MA, .12)
        for s in (-1, 1):
            lock([(s*2.4, -1.2, HZ+1.0), (s*3.3, -2.0, HZ-2.4), (s*3.7, -1.6, HZ-5.6), (s*5.2, -.4, HZ-8.6)], 1.35, '#d9def2', 0, MA, .06)
        hood_Q = np.array((0, .5, HZ+.2))
        def hd(r, c):  # a hood open wide before, drawn back to a point
            a = 2*math.pi*c; ca = math.cos(a); rim = np.array((3.55*math.sin(a), -2.0-1.2*max(0, ca)**2, (3.9 if ca > 0 else 3.8)*ca))
            u0 = rim/np.linalg.norm(rim); B_ = np.array((0, .9, -.1)); B_ /= np.linalg.norm(B_); u = P.dirs(u0, B_, r*.995); s = min(1, r*3.5)
            peak = max(0, u.dot((0, .72, .7)))**6
            return hood_Q+u*(np.linalg.norm(rim)*(1-s)+3.55*s)+np.array((0, 1.0, -.2))*peak
        q = C.Panel(9, 28, hd, True)
        with ext(tint=MA, e=.02): C.sew(q, q.V, 'smooth', col='#b4b9d2', thick=.35, shade=shade(.3))
        with ext(tint=TR, e=.12): sweep('smooth', [flip(q.V[0][j]*1.0) for j in range(28)], circ(.2, 5), None, '#ffffff', closed=True, jit=0)
    # rank 2: flat holo tiles floating at the hips
    with ext(rank=2, tint=RO, e=.03):
        for s in (-1, 1):
            for j, (u, v, z, w, h) in enumerate(((7.2, -1.0, 12.0, 1.0, 1.4), (6.0, -4.0, 9.0, .8, 1.0), (8.2, -2.0, 6.6, .65, .65))):
                with at(tr(s*u, v, z), rot('z', s*(.5+.2*j))):
                    box('smooth', -w, w, -.1, .1, -h, h, '#ffffff', 0)
                    with ext(tint=TR, e=.14): box('smooth', -w*.7, w*.7, .14, .28, h*.35, h*.6, '#ffffff', 0)
    # rank 3: a long split cape of light behind the shoulders
    with ext(rank=3):
        for s in (-1, 1):
            def wing(r, c, s=s):
                cc = c if s > 0 else 1-c  # from the middle of the back outward
                z = 22.6-r*(9.0+2.2*cc); return (s*(.25+(3.4+2.2*r)*cc), 2.5+.5*cc+1.3*r, z)
            with ext(tint=RO, e=.01): p = C.Panel(6, 7, wing); C.sew(p, p.V, 'smooth', '#8f8f9c', thick=.25, shade=shade(.5))
            band([wing(1, c) for c in np.linspace(0, 1, 7)], TR, .2, .12)

# ---------------------------------------------------------------- the night watchman
JACKET, TROUSER, VEST, TAN, GREY = '#35456f', '#3c415a', '#22242e', '#c99478', '#b9b6b4'
WB = [(19.6, 4.9, 3.5), (21.6, 4.5, 3.25), (24.2, 4.5, 3.4), (28.0, 5.4, 3.8), (31.4, 6.35, 3.6), (33.0, 5.2, 3.1), (34.2, 2.5, 2.3)]
WZ = 39.0
def watch_skull(X):
    x, y, z = X; o = smin(ell(X, (0, .35, WZ+.3), (2.75, 2.95, 2.95)), ell(X, (0, -.7, WZ-1.6), (2.2, 1.9, 1.75)), .8)
    o = smin(o, ell(X, (0, -1.8, WZ-2.8), (1.0, .75, .6)), .6)
    return smin(o, cap(X, (0, -2.6, WZ-.45), (0, -3.25, WZ-1.3), .1, .26), .25)
def watch_head():
    with ext(part=(1, 0, 0, 0)):
        with kind(SKIN):
            sdf('smooth', watch_skull, (-3.5, -4.2, WZ-4), (3.5, 4, WZ+3.8), .22, TAN, ratio=.2)
            limb('smooth', [(0, .3, WZ-5.4), (0, .2, WZ-2)], [(0, 1.6), (1, 1.35)], '#b27f66', 10, 2)
            for s in (-1, 1): sdf('smooth', lambda X, s=s: ell(X, (s*2.72, .4, WZ-.8), (.36, .7, 1.05)), (s*2.72-1, -.8, WZ-2.4), (s*2.72+1, 1.7, WZ+.8), .2, TAN, ratio=.2)
        D = lambda pts, col, up: decal_on(watch_skull, pts, col, up)
        St = lambda a, b, col, up: stroke_on(watch_skull, a, b, col, up)
        for s in (-1, 1):
            o = lambda pts, s=s: [(s*(1.2+a), WZ-.65+b) for a, b in pts]
            D(o([(-.6, -.02), (-.4, .24), (.1, .32), (.62, .2), (.5, -.2), (.05, -.3), (-.4, -.24)]), '#f3ece4', .03)
            D(o([(.3*math.cos(t), -.02+.29*math.sin(t)) for t in np.linspace(0, 2*math.pi, 9)[:-1]]), '#2b3546', .06)
            D(o([(-.08+.09*math.cos(t), .1+.09*math.sin(t)) for t in np.linspace(0, 2*math.pi, 7)[:-1]]), '#ffffff', .09)
            St(o([(-.72, .06), (-.35, .34), (.2, .42), (.8, .2)]), o([(-.68, -.02), (-.32, .16), (.2, .24), (.74, .1)]), '#221a1e', .12)  # a heavy lid
            St(o([(-.3, -.56), (.15, -.6), (.6, -.4)]), o([(-.3, -.66), (.15, -.7), (.62, -.48)]), '#9a6552', .07)  # the bag under it
            St(o([(-.75, .7), (.0, 1.02), (.85, .92)]), o([(-.7, .38), (.0, .68), (.85, .66)]), '#77726f', .14)  # brows
        St([(-.55, WZ-2.55), (0, WZ-2.5), (.55, WZ-2.57)], [(-.5, WZ-2.66), (0, WZ-2.66), (.5, WZ-2.69)], '#6e3f36', .07)
        for s in (-1, 1):  # the moustache: two blades
            lock([(s*.02, -3.35, WZ-1.75), (s*.95, -3.3, WZ-1.95), (s*2.0, -2.55, WZ-2.75)], .72, GREY, 0)
            lock([(s*2.35, -1.35, WZ+1.4), (s*2.8, -1.45, WZ-.2), (s*2.6, -1.9, WZ-1.6)], .95, GREY, 0)  # sideburns
        sdf('smooth', lambda X: smax(smax(ell(X, (0, .55, WZ+.5), (3.0, 3.15, 2.9)), .15-X[1], .4), WZ-1.8-X[2], .3), (-4, -1, WZ-2.6), (4, 4.4, WZ+4), .26, '#8f8c8c', ratio=.1)
        lock([(.4, -2.6, WZ+2.0), (-.5, -3.35, WZ+1.55), (-1.4, -3.2, WZ+.8)], .7, GREY, 0)
    # the cap, a little askew
    with at(tr(0, -.1, WZ+1.55), rot('y', -.07), rot('x', -.04)), ext(part=(1, 0, 0, 0)):
        lathe('cloth', [(2.95, 0), (3.1, .2), (3.12, 1.2), (3.9, 2.5), (3.65, 3.1), (2.0, 3.55), (.05, 3.65)], 24, (0, 0, 0), JACKET, jit=0)
        lathe('leather', [(3.18, .12), (3.2, 1.0)], 24, (0, 0, 0), BLK, jit=0)
        def peak(X): return np.maximum(ell(X, (0, -2.4, .25+.2*(X[1]+3)), (3.0, 2.9, .28)), X[1]+2.3)
        sdf('smooth', peak, (-4, -6.4, -1.5), (4, -1, 2), .2, '#15161f', ratio=.14)
        with ext(e=.22): prism('smooth', [(0, 1.3), (.62, 1.95), (.45, 2.6), (-.45, 2.6), (-.62, 1.95)], 3.2, 3.75, .08, CYAN)

def watch():
    part = stride_part()
    col = TROUSER
    for s in (-1, 1):
        limb('cloth', [(s*2.3, .1, 20.4), (s*2.7, -.2, 11.4), (s*3.0, .1, 7.2), (s*3.05, .25, 4.2)], [(0, 2.35), (.45, 1.75), (.7, 1.7), (.92, 1.85), (1, 1.5)], col, 12, 5, part)
        with ext(part=(0, 0, 0, .8)):
            x = s*3.15
            def up(X, x=x): return smax(smin(cap(X, (x, .4, 2.3), (x, -2.2, 1.55), 1.7, 1.35), cap(X, (x, .3, 2.3), (x, .35, 5.0), 1.6, 1.6), .6), .8-X[2], .2)
            sdf('leather', up, (x-3, -5, .3), (x+3, 3.5, 7), .28, '#1a1a24', ratio=.1)
            box('smooth', x-1.75, x+1.75, -1.8, 3.9, 0, .95, '#101018', .45)
    loft('cloth', [(18.4, 3.2, 2.4), (20.0, 4.6, 3.2), (21.8, 4.5, 3.15)], col, 20, part=part)
    loft('cloth', [(z, *lerp(WB, z)) for z in (21.2, 22.4, 24.2, 26, 28, 29.8, 31.4, 32.4, 33.2, 34.2)], JACKET, 28, fold=lambda a, z: .22*math.sin(a*5+z)*math.exp(-((z-23)/1.4)**2))
    def jhem(r, c):  # the jacket's skirt below the belt, open before
        a = .16+(2*math.pi-.32)*(1-c); z = 21.8-r*3.4
        return ((4.85+.55*r)*math.sin(a), -(3.55+.45*r)*math.cos(a), z)
    shell(jhem, 3, 25, None, col=JACKET, thick=.3)
    def vest(r, c):
        z = 32.6-r*9.4; a0 = .22+.4*ramp(z, 28, 33); a = a0+(2*math.pi-2*a0)*(1-c)
        return body_at(a, z, .45, WB)
    shell(vest, 9, 30, None, col=VEST, thick=.3)
    with ext(e=.13): band([body_at(a, 27.6, .85, WB) for a in np.linspace(.26, 2*math.pi-.26, 40)], 0, .46, .13, CYAN)
    band([body_at(a, 21.9, .65, WB) for a in np.linspace(0, 2*math.pi, 36)], 0, .65, 0, BLK, 'leather')
    y = lerp(WB, 21.9)[1]+.75; box('metal', -.9, .9, y, y+.45, 21.25, 22.55, LITE, .18)
    for u, w in ((-3.7, 1.4), (3.5, 1.7)):
        x_, y_, _ = body_at(math.asin(u/lerp(WB, 21.9)[0]), 21.9, .5, WB); box('leather', u-w/2, u+w/2, -y_-.2, -y_+1.1, 20.2, 22.4, '#20202a', .3)
    for s in (-1, 1):  # pouches, the collar turned down
        x_, y_, _ = body_at(s*.55, 25.2, .7, WB); box('leather', x_-1.25, x_+1.25, -y_-.5, -y_+.8, 24.0, 26.2, '#2e303c', .35)
        band([(s*.4, -2.75, 33.3), (s*2.1, -2.7, 33.9), (s*2.9, -.9, 34.5), (s*2.2, 1.2, 34.8), (0, 2.4, 35.0)], 0, .6, 0, '#283556', 'cloth')
    x_, y_, _ = body_at(.55, 30.0, .8, WB); box('smooth', x_-.9, x_+.9, -y_-.1, -y_+.3, 29.55, 30.4, '#d8dcec', .08)  # his name
    # the radio on his shoulder, its cord; the baton at his west hip
    x_, y_, _ = body_at(-.6, 30.6, .8, WB); v = -y_
    box('metal', x_-.85, x_+.85, v-.3, v+.95, 29.4, 32.2, '#1a1b24', .28); tube('metal', [(x_-.5, v+.35, 32.0), (x_-.5, v+.35, 34.8)], .2, 5, BLK, smooth=False)
    lit(x_-.1, x_+.45, v+.95, v+1.1, 31.3, 31.8, PINK, .45)
    cable([(x_, v+.6, 29.5), (-1.6, v+.9, 26.8), (-4.4, 2.8, 23), (-4.9, .4, 22)], BLK, .17, 4, 4)
    tube('leather', [(-5.6, -.4, 21.6), (-6.6, -1.6, 12.8)], .5, 7, '#16161e', smooth=False); tube('metal', [(-5.5, -.3, 22.7), (-5.7, -.5, 20.8)], .66, 7, MID, smooth=False)
    watch_head()
    for s, i, E, W, weight, side, curl in ((-1, 1, (-8.0, 1.0, 25.2), (-8.0, -.6, 19.4), 1., (.6, -1, 0), .9), (1, 2, (8.3, .8, 25.0), (9.0, -3.8, 21.4), .3, (-.3, 0, 1), 1.15)):
        S, E, W = np.array((s*5.8, .3, 31.7)), np.array(E, float), np.array(W, float); d = (W-E)/np.linalg.norm(W-E)
        def part_(V, i=i, S=S, weight=weight):
            o = np.zeros((len(V), 4)); o[:, i] = weight*ramp(np.linalg.norm(V-S, axis=1), .8, 4); return o
        A = W-d*.9
        limb('cloth', [S+np.array((-s*1.0, 0, .25)), S, (S+E)/2, E, (E+A)/2, A], [(0, .5), (.06, 1.45), (.13, 1.9), (.24, 2.0), (.5, 1.6), (.72, 1.6), (1, 1.3)], JACKET, 12, 4, part_)
        q = [0, 0, 0, 0]; q[i] = weight
        with ext(part=tuple(q)):
            sweep('cloth', [flip(A-d*.2), flip(W+d*.1)], circ(1.3, 12), None, '#283556', jit=0)
            with ext(e=.22): sweep('smooth', [flip(W-d*1.9), flip(W-d*1.5)], circ(1.5, 12), None, CYAN, jit=0)
            with kind(SKIN): hand(W-d*.05, d, side, (s, 0, 0), curl, TAN, TAN, SKIN, 1.05)
    with ext(part=(0, 0, .3, 0)):  # the torch, through his fist
        a = (9.0, 3.2, 20.4); b = (9.6, 8.2, 20.6)
        tube('metal', [a, b], .66, 10, '#2a2c38', smooth=False); tube('metal', [b, (9.75, 9.6, 20.66)], 1.1, 12, MID, smooth=False)
        with ext(e=.55): tube('smooth', [(9.74, 9.5, 20.66), (9.79, 9.95, 20.68)], .85, 12, '#eef6ff', smooth=False)

# ---------------------------------------------------------------- the fixer: the master
SUIT, COAT, EDGE, SHIRT, GLOVE = '#2e3044', '#55587a', '#8d91aa', '#e3e6f2', '#23232d'
MB = [(14.0, 5.6, 4.0), (19.0, 4.9, 3.5), (23.0, 5.4, 3.8), (27.4, 7.2, 4.3), (30.4, 8.2, 4.1), (32.4, 6.6, 3.4), (33.8, 2.8, 2.5)]

def crt(w, h, d, shell_='#c4bfae'):
    """an old monitor about the origin, its glass facing +v"""
    box('smooth', -w, w, 0, d*.55, -h, h, shell_, min(.9, w*.14), seg=2)
    box('smooth', -w*.7, w*.7, -d*.45, .2, -h*.66, h*.68, '#8d897d', min(1.2, w*.18), seg=1)
    v = d*.55
    ring('smooth', rrect(-w*.9, w*.9, -h*.7, h*.86, w*.12), rrect(-w*.77, w*.77, -h*.56, h*.73, w*.09), v-.3, v+.55, shell_)
    ring('metal', rrect(-w*.77, w*.77, -h*.56, h*.73, w*.09), rrect(-w*.73, w*.73, -h*.52, h*.69, w*.08), v-.2, v+.3, BLK)
    box('smooth', -w*.75, w*.75, v-.1, v+.12, -h*.54, h*.71, GLASS, .05)

def screen_head():
    with ext(part=(1, 0, 0, 0)), at(tr(0, 1.4, 41.6)):
        crt(7.0, 5.9, 8.0)
        v = 8.0*.55+.3
        def shape(pts, col, dv=0., e=.42):
            with ext(e=e): prism('smooth', pts, v-.2, v+dv, 0, col, 0)
        for s in (-1, 1):  # anime eyes: a heavy slanted lid, a tall iris under it, a spark
            o = lambda P_, s=s: [(s*(2.55+a), .9+b) for a, b in P_] if s > 0 else [(s*(2.55+a), .9+b) for a, b in P_][::-1]
            shape(o([(-1.45, .55), (-1.3, 1.15), (1.55, 1.75), (2.0, 1.35), (1.5, 1.05)]), CYAN, .22)
            shape(o([(-.75, -1.05), (.35, -1.15), (.85, -.55), (.95, .92), (-1.0, .52), (-1.05, -.55)]), CYAN, .14, .3)
            shape(o([(-.25, -.7), (.3, -.7), (.35, .55), (-.3, .45)]), '#063844', .26, 0)
            shape(o([(-.75, .0), (-.3, .0), (-.3, .45), (-.75, .4)]), '#f2feff', .34, .5)
        for a, b in (((-2.0, -1.9), (.3, -2.25)), ((.3, -2.25), (2.4, -1.2))):
            with ext(e=.4): tube('smooth', [(a[0], v+.15, a[1]), (b[0], v+.15, b[1])], .22, 5, CYAN, smooth=False, jit=0)
        with ext(e=.4): tube('smooth', [(2.4, v+.2, -1.2), (2.75, v+.2, -.7)], .16, 4, CYAN, smooth=False, jit=0)
        lit(4.0, 4.9, v+.1, v+.55, -5.2, -4.7, PINK, .4)
        for k in range(3): box('smooth', -5.6+k*.8, -5.1+k*.8, v+.1, v+.55, -5.25, -4.55, DARK, .08)
        for s in (-1, 1): cyl('metal', (s*7.25, 1.6, .6), 1.0, .8, 10, .2, MID, 'u')
        for s, tip in ((-1, (-8.6, -1.6, 13.6)), (1, (6.8, -2.0, 12.4))):
            cyl('metal', (s*3.0, 1.2, 6.1), .85, .7, 10, .2, DARK)
            tube('metal', [(s*3.0, 1.2, 6.3), tip], .2, 5, LITE, smooth=False)
            lit(tip[0]-.35, tip[0]+.35, tip[1]-.35, tip[1]+.35, tip[2]-.2, tip[2]+.6, PINK, .45)
    with ext(part=(1, 0, 0, 0)):
        lathe('leather', [(2.4, 0), (2.1, 1.0), (2.45, 1.5), (2.05, 2.4), (2.3, 2.9), (2.0, 3.9)], 16, (0, .5, 32.8), '#2a2a36', jit=0)

def magos_legs():
    for s in (-1, 1):
        limb('cloth', [(s*3.0, -.2, 15.2), (s*4.2, -5.4, 15.4), (s*5.0, -10.4, 15.0)], [(0, 3.1), (.6, 2.4), (1, 2.15)], SUIT, 14, 4)
        limb('cloth', [(s*5.0, -10.2, 15.6), (s*5.35, -10.9, 10.0), (s*5.65, -11.3, 3.6), (s*5.7, -11.4, 2.8)], [(0, 2.25), (.45, 1.75), (.82, 1.8), (.92, 1.4), (1, 1.3)], SUIT, 14, 4)
        x = s*5.75
        def up(X, x=x): return smax(cap(X, (x, -11.2, 2.2), (x, -14.6, 1.5), 1.8, 1.1), .7-X[2], .2)
        sdf('smooth', up, (x-3.2, -17, .3), (x+3.2, -8, 5), .28, '#1a1b26', ratio=.1)
        box('smooth', x-1.6, x+1.6, 10.0, 15.4, 0, .75, BLK, .3)
    loft('cloth', [(12.4, 4.0, 3.0), (13.6, 5.9, 4.1), (16.4, 6.0, 4.0), (17.4, 5.0, 3.4)], SUIT, 24, c=(0, .2))

def magos_suit():
    loft('cloth', [(z, *lerp(MB, z)) for z in (15.6, 17, 19, 21, 23, 25, 27.4, 29, 30.4, 31.4, 32.4, 33.6)], SUIT, 32, fold=lambda a, z: .25*math.sin(a*6+z*.8)*math.exp(-((z-19.5)/2.0)**2))
    def face_(u, z, out):
        rx, ry = lerp(MB, z); a = math.asin(np.clip(u/rx, -.98, .98)); return ((rx+out)*math.sin(a), -(ry+out)*math.cos(a), z)
    def vee(u0, u1, out, col, mat, thick):  # a panel on the chest between two edges, functions of z
        def t(r, c):
            z = 33.0-r*(33.0-21.6); a, b = u0(z), u1(z); return face_(a+(b-a)*c, z, out)
        p = C.Panel(9, 5, t); C.sew(p, p.V, mat, col, thick=thick, shade=shade(.55))
    half = lambda z: max(.12, (z-22.0)*.3)
    vee(lambda z: -half(z), half, .28, SHIRT, 'smooth', .25)
    for s in (-1, 1):
        wide = lambda z: half(z)+.5+1.7*math.exp(-((z-29.4)/2.6)**2)-.9*math.exp(-((z-30.9)/.35)**2)
        if s > 0: vee(half, wide, .62, '#151622', 'cloth', .35)
        else: vee(lambda z: -wide(z), lambda z: -half(z), .62, '#151622', 'cloth', .35)
    # the tie: a slim blade
    T_ = [(31.5, .55), (30.4, .42), (28.6, .75), (25.4, 1.1), (23.2, .06)]
    def tie(r, c):
        z = np.interp(r*4, range(5), [t[0] for t in T_]); w = np.interp(r*4, range(5), [t[1] for t in T_]); return face_((c*2-1)*w, float(z), .78+.14*(1-abs(c*2-1)))
    p = C.Panel(5, 3, tie); C.sew(p, p.V, 'smooth', PINK, thick=.2, shade=shade(.5))
    for s in (-1, 1): band([face_(s*.35, 32.2, .6), face_(s*1.9, 31.3, 1.0), face_(s*2.1, 32.9, .8)], 0, .4, 0, SHIRT, 'smooth')
    x_, y_, _ = face_(4.4, 27.6, .7); box('smooth', x_-1.0, x_+1.0, -y_-.1, -y_+.35, 27.2, 28.1, CYAN, .1)

def magos_coat():
    def fx(a, z, out):
        rx, ry = lerp(MB, z); return ((rx+out)*math.sin(a), -(ry+out)*math.cos(a), z)
    def body(r, c):
        z = 33.0-r*(33.0-17.0); a0 = float(np.interp(z, [17, 22, 28, 33], [1.05, .78, .9, 1.25])); a = a0+(2*math.pi-2*a0)*(1-c)
        return fx(a, z, .95+.25*ramp(-z, -22, -17))
    shell(body, 11, 34, None, col=COAT, thick=.45, k=.5)
    for c in (0, 1): band([(x, y-.25, z) for x, y, z in [body(r, c) for r in np.linspace(0, 1, 11)]], 0, .42, 0, EDGE, 'cloth')
    def collar(r, c):
        a = 1.15+(2*math.pi-2.3)*(1-c); top = 34.0+2.4*ramp(-math.cos(a), -.5, 1); z = top-(top-31.2)*r; q = 1-r
        return ((3.9+2.3*q+1.6*r)*math.sin(a), -(2.9+1.9*q+.8*r)*math.cos(a), z)
    shell(collar, 4, 25, None, col=COAT, thick=.45)
    band([collar(0, c) for c in np.linspace(0, 1, 25)], 0, .25, 0, EDGE, 'cloth')
    # the skirts: from the hips out over the chair's arms and down, three large folds
    for s in (-1, 1):
        def sk(r, c, s=s):
            cc = c if s > 0 else 1-c
            y0 = -4.4+9.0*cc  # front to back
            fold = math.sin(cc*math.pi*5)
            K = [(0, 4.2, y0*.75, 23.4), (.1, 7.4, y0*.85-.2, 21.2), (.2, 11.0, y0*.9-.6, 19.6), (.4, 16.0, y0-1.0, 19.2), (.55, 17.0, y0-1.0, 16.8), (1, 16.9+1.4*cc, y0*1.15-.4+4.4*cc*cc, 11.4-8.8*cc)]
            x = float(np.interp(r, [k[0] for k in K], [k[1] for k in K])); y = float(np.interp(r, [k[0] for k in K], [k[2] for k in K])); z = float(np.interp(r, [k[0] for k in K], [k[3] for k in K]))
            w = ramp(r, .45, 1)*fold*.9
            return (s*(x+w), y, z)
        p = C.Panel(12, 21, sk)
        C.sew(p, p.V, 'cloth', COAT, thick=.45, shade=shade(.45))
        band([sk(1, c) for c in np.linspace(0, 1, 21)], 0, .4, 0, EDGE, 'cloth')
        band([(x, y-.2, z) for x, y, z in [sk(r, 0 if s > 0 else 1) for r in np.linspace(0, 1, 12)]], 0, .35, 0, EDGE, 'cloth')
    # sleeves and gloves
    for s in (-1, 1):
        S, E, W = np.array((s*7.6, .2, 30.0)), np.array((s*12.6, 2.2, 22.4)), np.array((s*12.7, -9.6, 20.9)); d = (W-E)/np.linalg.norm(W-E)
        limb('cloth', [S+np.array((-s*1.2, 0, .2)), S, (S+E)/2+(s*.5, 0, .3), E, (E+W)/2, W-d*.6], [(0, .8), (.05, 2.0), (.11, 2.5), (.22, 2.7), (.5, 2.2), (.75, 2.05), (1, 1.85)], COAT, 14, 4)
        sweep('cloth', [flip(W-d*2.0), flip(W-d*.2)], circ(2.15, 14), None, EDGE, jit=0)
        sweep('cloth', [flip(W-d*.6), flip(W+d*.6)], circ(1.3, 12), None, SHIRT, jit=0)
        hand(W+d*.4, d+np.array((0, 0, -.12)), (-s, 0, .15), (0, 0, 1), .7, GLOVE, GLOVE, 0, 1.15)

def joint(p, r=1.3, col=PINK):
    cyl('metal', p, r, r*1.4, 10, .3, MID, 'v')
    with ext(e=.35): cyl('smooth', (p[0], p[1]+r*.8, p[2]), r*.42, .25, 8, .05, col, 'v')
def strut(a, b, r):
    tube('metal', [a, b], r, 8, LITE, smooth=False)
    a, b = np.array(a, float), np.array(b, float); m = (a+b)/2; d = (b-a)*.2
    tube('metal', [tuple(m-d), tuple(m+d)], r*1.7, 8, DARK, smooth=False)

def magos_rig():
    box('metal', -6.4, 6.4, -7.4, -4.6, 22, 35, DARK, .8, seg=2)
    lit(-3.6, 3.6, -7.9, -7.35, 31.6, 32.3, CYAN, .35)
    for k in range(3): box('metal', -4.0, 4.0, -7.95, -7.3, 25+k*1.8, 25.8+k*1.8, MID, .1)
    for s, E, T, w, h, col in ((-1, (-16.6, -7.6, 42.4), (-18.8, -3, 50.6), 4.4, 3.3, CYAN), (1, (17.4, -7.6, 45), (19.4, -3.6, 49.4), 3.7, 2.9, PINK)):
        A = (s*6.8, -6.2, 33.8); joint(A, 1.8); strut(A, E, .65); joint(E, 1.4); strut(E, T, .55); joint(T, 1.0)
        with at(tr(T[0], T[1]+1, T[2]), rot('z', s*.3)):
            box('smooth', -w, w, -.6, 1.6, -h, h, '#54566e', .7, seg=2); box('smooth', -w*.84, w*.84, 1.5, 1.85, -h*.8, h*.8, GLASS, .1)
            v = 2.0
            if s < 0:
                for k, l in enumerate((5.2, 3.4, 4.4)): lit(-w*.66, -w*.66+l*.9, v-.1, v+.1, h*.4-k*1.4, h*.4-k*1.4+.5, col, .4)
            else:
                neon([(-w*.66, v, -.4), (-w*.28, v, -.4), (-w*.1, v, 1.3), (w*.1, v, -1.3), (w*.28, v, .4), (w*.66, v, .4)], col, .22, .4, 4)
    for s in (-1, 1):  # the lower arms: a gripper and a probe
        A, E, T = (s*6.8, -6.2, 24.4), (s*19.4, -6, 27.6), (s*22.4, 3.4, 33.0)
        joint(A, 1.4); strut(A, E, .55); joint(E, 1.2, CYAN); strut(E, T, .46); joint(T, .9, CYAN)
        if s < 0:
            for a in (-1, 1): tube('metal', [T, (T[0]+a*1.5, T[1]+2.0, T[2]), (T[0]+a*.6, T[1]+3.9, T[2]-.5)], .32, 5, MID, 3)
        else:
            tube('metal', [T, (T[0], T[1]+3.0, T[2]-.7)], .5, 8, MID, smooth=False)
            lit(T[0]-.3, T[0]+.3, T[1]+2.8, T[1]+4.0, T[2]-1.05, T[2]-.5, CYAN, .5)
    def part(V): o = np.zeros((len(V), 4)); o[:, 0] = ramp(V[:, 2], 35, 42); return o
    for s, c, k in ((-1, VIOL, 0), (1, PINK, 0)):
        b = CUR[0]; n = len(b.p)
        cable([(s*5.0, -6.2, 34.6), (s*7.4, -8.4, 39.6), (s*4.8, -6.4, 44.0), (s*3.4, -2.4, 43.0)], c, .45, 6, 5)
        b.p[n:] = [part(V) for V in b.v[n:]]

def magos():
    with at(tr(0, 1, 0)):
        magos_legs(); magos_suit(); magos_coat(); screen_head()
    magos_rig()

PEOPLE = {
    'scribe': (scribe, (10500, 1700), None), 'scribe_sit': (scribe_sit, (10000, 1200), None), 'adept': (adept, (4500, 600), None),
    'watch': (watch, (7500, 750), None), 'MAGOS': (magos, (9400, 950), (-26, 26, -11, 24, 0, 60)),
}
if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--')+1:]; out = args[0]
    for n, (f, tris, box_) in PEOPLE.items():
        model(n, f, tris, box_, figure=True)
        b = CUR[0]; print('RAW', n, sum(len(f_)-2 for f_ in b.f), flush=True)
    write(out)
