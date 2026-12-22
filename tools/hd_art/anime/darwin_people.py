# Darwin's people drawn for the anime view: bare apes with a lab collar and a numbered tag, the capuchin, the night
# keeper, Darwin. Few large shapes, drawn eyes, a few broad locks. Imports the kit and the world's ape parts.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); T_ = os.path.join(HERE, '..'); sys.path[:0] = [T_, os.path.join(T_, 'worlds')]
from darwin_people_parts import *  # kit + darwin kit: S, weight, V3, uv, reach, SKIN...
import cloth as C
from figures import front as front_of

LINE = .5  # material.js: an eye or a mouth, drawn flat and not dyed
FACE, FACED, FLANGE = '#86594a', '#4e3028', '#66433a'
PAW = '#6c4438'
FUR = np.array((.42, .46, .66))  # linear, over the livery's dye: russet, brown-black, silver-grey
MA, RO = 2/4, 1/4
HEADP = (1, 0, 0, 0)

@contextmanager
def kind(k):
    b = CUR[0]; n = len(b.x)
    try: yield
    finally:
        for x in b.x[n:]: x[:, 2] = k
def lerp(T, z): return [np.interp(z, [t[0] for t in T], [t[i] for t in T]) for i in range(1, len(T[0]))]

# ---- drawing on a surface
def decal(f, pts, col, up, mat='smooth'):  # a flat shape laid on f's front: pts (u, z) round it, convex
    at_ = lambda u, z: (u, front_of(f, u, z)+up, z); c = np.mean(pts, 0); V = [at_(*c)]+[at_(*q) for q in pts]; n = len(pts); V = np.array(V)*(1, -1, 1)
    F = [(0, 1+i, 1+(i+1) % n) for i in range(n)]
    if np.cross(V[2]-V[1], V[0]-V[1])[1] > 0: F = [q[::-1] for q in F]
    with kind(LINE): add(mat, V, F, np.zeros((3*n, 2)), col, 0)
def stroke(f, top, low, col, up):
    for a, b, c, d in zip(top, top[1:], low[1:], low): decal(f, [a, b, c, d], col, up)
def oval(c, rx, rz, n=10, a0=0, a1=2*math.pi): return [(c[0]+rx*math.cos(t), c[1]+rz*math.sin(t)) for t in np.linspace(a0, a1, n, endpoint=False if a1-a0 > 6 else True)]
def eye(f, cx, cz, s, w, h, iris, white='#efe4d4', lid='#1a0e08', brow=None, browz=1.0, heavy=0.):
    """s: -1 west, 1 east; the pen draws the upper lid, an iris that fills the eye, one light"""
    o = lambda pts: [(cx+s*a*w, cz+b*h) for a, b in pts]
    decal(f, o([(-1, -.1), (-.7, .6), (0, .85-heavy), (.65, .7-heavy), (1, .15), (.6, -.6), (0, -.8), (-.65, -.55)]), white, .05)
    decal(f, oval((cx+s*.04*w, cz-.02*h), .55*w, .8*h*(1-heavy*.3)), iris, .09)
    decal(f, oval((cx+s*.04*w, cz-.02*h), .27*w, .45*h, 8), '#120a08', .12)
    decal(f, oval((cx+s*.04*w-.2*w, cz+.3*h), .15*w, .2*h, 7), '#ffffff', .15)
    stroke(f, o([(-1.15, .1), (-.65, .9-heavy), (0, 1.2-heavy), (.7, 1.0-heavy), (1.3, .25)]), o([(-1.0, -.05), (-.55, .5-heavy), (0, .72-heavy), (.62, .56-heavy), (1.05, .05)]), lid, .17)
    if brow: stroke(f, o([(-1.0, browz+.75), (0, browz+1.0), (1.2, browz+.7)]), o([(-.95, browz+.4), (0, browz+.58), (1.2, browz+.5)]), brow, .13)

def lockk(p, q, out, w, th=.45, shade=1., tint=MA, part=None, rank=0, bow=.55, col=None):
    """one broad lock from p to q (Blender's axes), bowed toward out, tapering to a point"""
    p, q, out = V3(p), V3(q), V3(out); out /= np.linalg.norm(out); m1 = p+(q-p)*.35+out*bow; m2 = p+(q-p)*.7+out*bow*.8
    P = [np.array(x) for x in cat([p, m1, m2, q], 2)]; n = len(P); rad = [max(.05, 1-(i/(n-1))**1.8*.97) for i in range(n)]
    prof = [(w, 0), (w*.45, th), (-w*.45, th), (-w, 0), (0, -th*.5)]
    kw = dict(tint=tint, rank=rank) if part is None else dict(tint=tint, rank=rank, part=part)
    with ext(**kw): sweep('cloth', [uv(x) for x in P], prof, uv(out), np.full(3, shade) if col is None else col, rad=rad, jit=0)
def spike(root, tip, w, face, sh=1., part=(0, 0, 0, 0), rank=0):
    """one pointed tuft of fur: broad as seen along face, root under the skin"""
    p, q, face = V3(root), V3(tip), V3(face); face /= np.linalg.norm(face); side = np.cross(face, q-p); side /= np.linalg.norm(side)+1e-9
    mid = p+(q-p)*.4; V = np.array([p-side*w, p+face*w*.4, p+side*w, q, p-face*w*.4])
    F = [(0, 1, 3), (1, 2, 3), (2, 4, 3), (4, 0, 3), (0, 4, 2, 1)]; c = (V[:3].sum(0)+V[4])/4*.75+q*.25
    F = [f if np.cross(V[f[1]]-V[f[0]], V[f[2]]-V[f[0]]).dot(V[list(f)].mean(0)-c) > 0 else f[::-1] for f in F]
    with ext(tint=MA, rank=rank, part=part): add('cloth', V, F, np.zeros((sum(map(len, F)), 2)), np.tile(FUR*sh, (5, 1)), 0)
def clump(root, out, fall, ln, w, face, sh=1., part=(0, 0, 0, 0), rank=0, n=3):
    root, out, fall = V3(root), V3(out), V3(fall); out /= np.linalg.norm(out); fall /= np.linalg.norm(fall)
    across = np.cross(out, fall); across /= np.linalg.norm(across)+1e-9
    for i in range(n):
        k = i-(n-1)/2; l = ln*(1.0 if abs(k) < .6 else .72)
        p = root+across*k*w*1.1-out*.5-fall*.6
        spike(p, p+fall*l+out*l*(.42-.06*abs(k))+across*k*w*.7, w, face, sh*(1.0-.08*(i % 2)), part, rank)

def on(f, o, d, rmax=10): d = V3(d)/np.linalg.norm(d); return reach(f, V3(o)[None], d[None], rmax)[0]

# ---- hands and feet
def paw(Wr, d, back, thumb, curl=.9, k=1., part=None, n=260, col=PAW):
    """a long bare hand: d along it, back: which way its back looks, thumb: toward its thumb"""
    Wr, d, back, side = V3(Wr), V3(d), V3(back), V3(thumb); d /= np.linalg.norm(d); side -= d*side.dot(d); side /= np.linalg.norm(side); up = np.cross(side, d)
    if up.dot(back) < 0: up = -up
    p = lambda a, b, c: Wr+(d*a+side*b+up*c)*k
    F = [(p(1.8, b, .1), p(3.0+l*.5, b*1.12, .2-.35*curl), p(3.5+l*1.1-curl*.6, b*1.2, -.4-curl)) for b, l in ((-.95, .5), (-.32, .9), (.32, .95), (.95, .65))]
    Th = (p(.6, 1.0, -.2), p(1.6, 1.8, -.5), p(2.5, 1.85, -1.0))
    def f(X):
        L = [sum((X[i]-Wr[i])*b[i] for i in range(3))/k for b in (d, side, up)]
        o = smin(ell(L, (1.0, 0, 0), (1.6, 1.4, .72))*k, cap(X, p(-1.3, 0, 0), p(.3, 0, 0), .95*k, 1.05*k), .4)
        for a, b, c in F: o = smin(o, smin(cap(X, a, b, .4*k, .35*k), cap(X, b, c, .35*k, .27*k), .08), .1)
        return smin(o, smin(cap(X, Th[0], Th[1], .55*k, .44*k), cap(X, Th[1], Th[2], .44*k, .32*k), .08), .25)
    P = np.array([p(-1.8, 0, 0), *[x for t in F for x in t], *Th])
    S(f, P.min(0)-1.2, P.max(0)+1.2, .2, n, col, part=part, mat='smooth')

def foot(s, A, part, n=230):
    x, y, z = A
    T = [(V3((x+b*s, y-2.8, .9)), V3((x+b*s*1.2, y-4.4-l*.5, .45))) for b, l in ((-.55, .8), (.25, 1.0), (1.0, .7), (1.65, .2))]
    big = (V3((x-s*.9, y-.8, .9)), V3((x-s*2.5, y-2.6, .55)))
    def f(X):
        q = smin(cap(X, (x, y+.6, 1.0), (x+s*.4, y-2.7, .9), 1.3, 1.25), cap(X, (x, y+.2, 1.2), A, 1.1), .6)
        for a, b in T: q = smin(q, cap(X, a, b, .52, .42), .15)
        q = smin(q, cap(X, (x, y-.2, 1.0), big[0], .85), .3); return smin(q, cap(X, big[0], big[1], .72, .5), .2)
    S(f, (x-4, y-7, -.1), (x+4, y+3, z+1.5), .22, n, PAW, part=part, mat='smooth')

# ---- the apes at the typewriters
def trunk(X):
    x, y, z = X; A = [np.abs(x), y, z]
    q = smin(ell(X, (0, .2, 25.0), (5.8, 4.4, 5.3)), cap(A, (1.4, .7, 29.2), (5.6, .4, 27.0), 3.2, 2.8), 1.7)  # the deep chest, sloping shoulders
    q = smin(q, ell(X, (0, 1.7, 29.0), (4.6, 3.2, 3.3)), 1.5)  # the hump of the shoulders
    q = smin(q, ell(X, (0, .2, 19.8), (5.0, 4.1, 4.8)), 2.0)  # the belly: no waist
    q = smin(q, ell(X, (0, 1.4, 15.0), (4.0, 3.6, 3.0)), 1.4)  # narrow hips
    return smin(q, cap(X, (0, -.2, 28.5), (0, -2.0, 32.0), 3.0, 2.5), 1.2)  # the neck, leaning forward
def skull(X):
    q = smin(ell(X, (0, -.7, 35.3), (3.5, 3.45, 3.5)), ell(X, (0, -.6, 36.6), (2.7, 2.9, 2.6)), .8)
    return smin(q, cap(X, (0, -.6, 30.5), (0, -1.0, 34), 2.3), 1.0)
def mask(X):
    """the bare face: two eye hollows' cheeks, a broad low muzzle, a strong brow"""
    A = [np.abs(X[0]), X[1], X[2]]
    q = smin(ell(A, (1.2, -3.45, 35.05), (1.75, 1.45, 1.65)), ell(X, (0, -4.15, 32.7), (2.5, 2.25, 1.85)), 1.0)
    q = smin(q, ell(X, (0, -3.7, 31.55), (1.9, 2.0, 1.15)), .6)  # chin
    return smin(q, cap(A, (0, -4.75, 36.45), (2.55, -4.0, 36.3), .6, .45), .45)
def both(X): return np.minimum(mask(X), skull(X))

def face_ape():
    f = both
    with ext(part=HEADP):
        def col(V):
            x, z = np.abs(V[:, 0]), V[:, 2]; c = np.tile(hexc(FACE), (len(V), 1))
            dark = np.clip((z-35.85)/.25, 0, 1)*.6+np.clip((31.9-.1*x-z)/.25, 0, 1)*.22
            return c*(1-dark[:, None])+hexc(FACED)*dark[:, None]
        S(mask, (-4.2, -7.6, 29.6), (4.2, -1, 38), .2, 900, colf=col, mat='smooth')
        for s in (-1, 1):
            eye(f, s*1.3, 34.8, s, .84, .54, '#a8641c', '#a8907c', heavy=.36)
            stroke(f, [(s*.3, 35.85), (s*1.3, 36.2), (s*2.55, 35.8)], [(s*.35, 35.55), (s*1.3, 35.85), (s*2.5, 35.6)], '#1c0e08', .16)  # the brow's shadow
            stroke(f, [(s*.55, 34.0), (s*1.3, 33.85), (s*2.0, 34.15)], [(s*.6, 33.88), (s*1.3, 33.72), (s*2.0, 34.05)], FACED, .08)
            decal(f, [(s*.22, 32.95), (s*.55, 33.18), (s*.68, 32.9), (s*.38, 32.74)], '#2a120c', .1)  # nostril
        stroke(f, [(-1.55, 31.85), (-.6, 31.95), (0, 31.88), (.6, 31.95), (1.55, 31.85)], [(-1.5, 31.74), (-.6, 31.72), (0, 31.66), (.6, 31.72), (1.5, 31.74)], '#4a1e16', .1)
        for s in (-1, 1):
            def ear(X, s=s):
                q = ell(X, (s*3.75, -.5, 34.7), (.9, .65, 1.35)); return smax(q, -ell(X, (s*4.0, -1.2, 34.7), (.5, .5, .85)), .15)
            S(ear, (s*3.8-1.6, -2, 32.8), (s*3.8+1.6, 1, 36.6), .2, 120, colf=lambda V: np.where(((V[:, 1] < -.85))[:, None], hexc(FACED), hexc(FACE)), mat='smooth')

def head_ape():
    hp = HEADP
    with ext(tint=MA, part=hp): S(skull, (-5, -6, 29), (5, 4, 40.5), .25, 520, colf=lambda V: FUR*np.where((V[:, 1] > .2)[:, None], .7, .88), mat='cloth')
    for x, z0, l, w, h in ((-2.0, 37.3, 3.2, 1.0, .9), (-.7, 38.2, 4.2, 1.2, 1.9), (.9, 38.1, 3.8, 1.15, 1.3), (2.1, 37.0, 2.8, .95, .5)):  # the crown, swept back in points
        p = on(skull, (x*.6, -1.0, 35.5), (x*.45, -.25, z0-35.5)); spike(p-(0, .5, .6), p+V3((x*.5, l, h-.5)), w, (x*.2, -.3, 1), .82, hp)
    for s in (-1, 1):  # the cheek ruff, out past the face
        for z, l, w, sh in ((35.0, 3.0, .9, .9), (33.3, 3.4, 1.0, 1.0), (31.8, 2.6, .85, .8)):
            p = on(skull, (0, -1.2, z), (s, -.35, 0)); spike(p-(s*.8, 0, -.4), p+V3((s*l*.62, .5, -l*.6)), w, (0, -1, 0), sh, hp)
    face_ape()
    with ext(rank=3, part=hp):  # the orang-utan: cheek pads grown out of the face, a short beard
        for s in (-1, 1):
            def pad(X, s=s): return ell(X, (s*3.05, -3.75, 33.4), (1.55, .55, 2.25))
            S(pad, (s*3.4-3, -5, 29.6), (s*3.4+3, -1.0, 37.2), .25, 170, FLANGE, mat='smooth')
    for x, l, w in ((-1.1, 2.6, .65), (0, 3.5, .85), (1.1, 2.8, .65)):
        spike((x, -4.3, 31.3), (x*1.4, -4.9, 31.3-l), w, (0, -1, 0), 1.0, hp, 3)

def collar():
    band = strip(trunk, lambda X: np.abs(X[2]-30.0-.3*X[1])-.75, .38, .65)
    with ext(tint=4/4):
        S(band, (-6, -5.5, 27), (6, 5.5, 33.5), .22, 330, colf=grey(1.), mat='leather')
        for s in (-1, 1):  # the two points of a turned-down collar, their roots under the band
            a = on(trunk, (s*.08, 0, 29.3), (0, -1, 0)); b = on(trunk, (s*2.4, 0, 29.3), (0, -1, 0)); c = on(trunk, (s*.9, 0, 27.3), (0, -1, 0))
            V = np.array([a, b, c])+(0, -.45, 0); W = V+(0, .7, 0); F = [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]
            from kit import fix
            P, F, U = fix(np.vstack([V, W]), F, [(0, 0)]*sum(map(len, F))); add('leather', P, F, U, np.full(3, 1.), 0)
    with ext(rank=2, tint=4/4): tube('leather', [(0, front_of(trunk, 0, z)+.3, z) for z in (28.6, 26.8, 24.8)], .3, 5, '#ffffff', 2)
    for out, z in ((1, 23.6), (-1, 26.2)):  # the numbered tag, before and behind, lying on the chest and the back
        v = front_of(trunk, 0, z, back=out < 0)+out*.3; W_, H_ = 1.35, 1.6
        shield = [(-W_, z+H_), (W_, z+H_), (W_, z-.4), (0, z-H_-.1), (-W_, z-.4)]
        with ext(rank=2):
            prism('metal', shield, v-.25, v+.25, .12, BRASS)
            with ext(tint=3/4): prism('smooth', [(a*.68, z+(b-z)*.68+.05) for a, b in shield], v+out*.25-.12, v+out*.25+.12, .04, '#ffffff')
            for dz in (.35, -.35): box('smooth', -.5, .5, v+out*.42-.07, v+out*.42+.07, z+dz-.13, z+dz+.13, '#2a1e16', 0)
    with ext(rank=3):
        Q = []
        for a in np.linspace(0, 2*math.pi, 29)[:-1]:
            d = (math.sin(a), -math.cos(a), 0); z = 30.8
            for _ in range(3): p = on(trunk, (0, .2, z), d); z = 30.85+.3*p[1]
            Q.append(uv(p+V3(d)*.22))
        sweep('metal', Q, circ(.32, 6), (0, 0, 1), BRASSH, closed=True, jit=0)

def chest(body):
    """the lighter chest and belly, its edge in points"""
    rows = ((29.2, 2.4), (28.0, 4.3), (26.6, 3.0), (25.3, 4.4), (23.9, 2.8), (22.5, 3.9), (21.1, 2.4), (19.8, 3.1), (18.4, 1.7)); m = 7; P = []
    for i, (z, w) in enumerate(rows):
        for j in range(m):
            u = w*(2*j/(m-1)-1); h = z-(1.5 if i == len(rows)-1 and j % 2 else 0); P.append((u, front_of(body, u, h)+.3, h))
    V = np.array(P)*(1, -1, 1); F = []
    for i in range(len(rows)-1):
        for j in range(m-1):
            q = (i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j)
            if np.cross(V[q[1]]-V[q[0]], V[q[2]]-V[q[0]])[1] > 0: q = q[::-1]
            F.append(q)
    with ext(tint=MA): add('cloth', V, F, np.zeros((4*len(F), 2)), np.tile(np.minimum(FUR*2.3, 1), (len(V), 1)), 0)

def upper(legs, part=None):
    def legf(X, H, K, A): return smin(cap(X, H, K, 2.9, 2.0), cap(X, K, A+(0, 0, .2), 2.0, 1.3), .6)
    def body(X): return smin(trunk(X), np.minimum(*[legf(X, *q) for q in legs]), 1.1)
    P = np.array([q for l in legs for q in l]); lo = np.minimum(P.min(0)-3.4, (-9, -6, 9.5)); hi = np.maximum(P.max(0)+3.4, (9, 6.5, 35))
    def col(V):
        x, y, z = V[:, 0], V[:, 1], V[:, 2]; k = np.full(len(V), .95)
        k = np.where((y > .8) | (np.abs(x) > 5.0), .68, k); k = np.where(z < 12.5, .72, k); return FUR*k[:, None]
    with ext(tint=MA): S(body, lo, hi, .34, 2600, colf=col, part=part, mat='cloth')
    chest(body)
    head = at(tr(0, 1.1, -.5))
    with head: head_ape()
    collar()
    for s in (-1, 1):  # the shoulders' points
        p = on(trunk, (s*3.5, .6, 27.2), (s*.7, .1, .75)); clump(p, (s, .2, .5), (s*.75, .5, -.6), 4.6, 1.15, (0, -1, .2), .76)
        p = on(body, (s*1.5, .9, 15.0), (s, .35, -.2)); clump(p, (s, .4, 0), (s*.15, .3, -1), 3.6, .9, (0, -1, 0), .72, tuple(part(p[None])[0]) if part else (0, 0, 0, 0), n=2)
    for z, xs, l, sh in ((30.0, (-2.2, 0, 2.2), 4.4, .62), (26.4, (-3.8, -1.3, 1.3, 3.8), 4.8, .74), (22.2, (-2.8, 0, 2.8), 4.6, .62), (17.8, (-1.6, 1.6), 3.8, .7)):
        for x in xs:  # the shaggy back
            p = on(trunk, (x*.6, .3, z), (x*.25, 1, .15)); spike(p+V3((0, -.9, .6)), p+V3((x*.3, 1.7, -l)), 1.35, (x*.1, 1, .25), sh)
    for x, top, bot, w, sh in ((-4.4, 28.4, 18.0, 1.3, .9), (-2.3, 27.4, 14.4, 1.5, 1.0), (2.3, 27.4, 15.4, 1.5, .96), (4.4, 28.4, 19.0, 1.3, .84), (0, 24.0, 13.4, 1.4, .9)):
        p = on(trunk, (x*.6, .3, top), (x*.2, 1, .1)); spike(p+V3((0, -.8, .4)), V3((x*1.15, p[1]+1.9, bot)), w, (x*.15, 1, 0), sh, rank=3)  # the orang-utan's mantle

def arm(s, E, Wr, i, k=1., curl=.9, seated=False):
    Sh, E, Wr = V3((s*5.4, .2, 26.6)), V3(E), V3(Wr); pt = weight(i, Sh, 1, 6, k); ptw = weight(i, (0, 0, 999), 0, 1, k)
    d = (Wr-E)/np.linalg.norm(Wr-E); mid = E+(Wr-E)*.35; u = (E-Sh)/np.linalg.norm(E-Sh)
    W = lambda p: tuple(pt(p[None])[0])
    def f(X):
        q = smin(cap(X, Sh, E, 2.75, 1.9), ell(X, Sh+(E-Sh)*.14+(0, 0, -.3), (2.8, 2.75, 3.0)), .8)
        q = smin(q, cap(X, E, mid, 1.9, 2.35), .7); return smin(q, cap(X, mid, Wr-d*.3, 2.35, 1.25), .7)
    P = np.array([Sh, E, Wr])
    with ext(tint=MA): S(f, P.min(0)-3.4, P.max(0)+3.4, .34, 700, colf=lambda V: FUR*np.where((s*V[:, 0] > s*(Sh[0]+E[0])/2-.2)[:, None], .74, .86), part=pt, mat='cloth')
    p = on(f, Sh+(E-Sh)*.45, (s, .35, 0), 5); clump(p, (s, .3, 0), (s*.2, .25, -1), 3.6, .9, (0, -1, 0), .82, W(p), n=2)
    p = on(f, E+u*.2, (s*.7, .75, -.1), 5); clump(p, (s*.7, 1, 0), u*.6+V3((s*.25, .7, -.5)), 4.6, 1.05, (s*.4, -1, .3) if seated else (s*.5, -1, 0), .7, W(p))
    p = on(f, E+(Wr-E)*.45, (s, .5, -.4 if seated else 0), 5); clump(p, (s, .35, 0), d*.55+V3((s*.15, .45, -.55)), 3.6, .9, (s*.3, -1, 0), .9, W(p))
    for t0, l, w, sh in ((.3, 6.0, 1.15, .92), (.65, 7.4, 1.3, .8), (.95, 7.8, 1.25, .95), (1.2, 7.0, 1.15, .82), (1.45, 5.0, .9, .92)):  # the orang-utan's long hanging locks
        A_ = Sh+(E-Sh)*t0 if t0 < 1 else E+(Wr-E)*(t0-1)*1.6; p = on(f, A_, (s*.5, .35, -.8 if seated else -.2), 5); g_ = W(p)
        tip = p+V3((s*.9, .9, -l)); tip[2] = max(tip[2], 5.0 if not seated else 11.5)
        spike(p+V3((-s*.6, -.3, .8)), tip, w, (s*.25, -1, 0), sh, g_, 3)
    back, thumb = ((0, 0, 1), (-s, 0, .1)) if seated else ((s, 0, 0), (0, -1, 0))
    paw(Wr+d*.2, d, back, thumb, curl, 1.08, ptw)

def leg(s, H, K, A, part, seated=False):
    H, K, A = V3(H), V3(K), V3(A)
    W = lambda p: (0, 0, 0, 0) if part is None else tuple(part(p[None])[0])
    def f(X): return smin(cap(X, H, K, 2.9, 2.0), cap(X, K, A+(0, 0, .2), 2.0, 1.3), .6)
    u = (A-K)/np.linalg.norm(A-K)
    p = on(f, K, (s, .4 if not seated else 0, .2), 5); clump(p, (s, .5, 0), (s*.2, .7, -.6), 3.4, .8, (0, -1, 0), .7, W(p), n=2)
    p = on(f, K+(A-K)*.4, (s*.5, 1, 0), 5); clump(p, (s*.6, 1, 0), u*.6+V3((s*.35, .6, -.3)), 4.0, 1.0, (s, -.5, 0), .78, W(p), n=2)
    foot(s, A, part)

def scribe():
    def part(P): o = np.zeros((len(P), 4)); o[:, 3] = .8*np.clip((13-P[:, 2])/10, 0, 1); return o
    L = [(V3((s*2.6, 1.6, 13.4)), V3((s*4.8, -2.6, 8.0)), V3((s*3.8, 1.2, 2.3))) for s in (-1, 1)]
    for s, q in zip((-1, 1), L): leg(s, *q, part)
    upper(L, part)
    for s in (-1, 1): arm(s, (s*9.0, 1.2, 17.6), (s*8.8, -2.4, 8.4), 1 if s < 0 else 2)

def scribe_sit():
    L = [(V3((s*2.5, 1.2, 14.0)), V3((s*4.5, -6.8, 13.7)), V3((s*4.2, -7.8, 2.3))) for s in (-1, 1)]
    for s, q in zip((-1, 1), L): leg(s, *q, None, True)
    upper(L)
    for s in (-1, 1): arm(s, (s*8.2, -2.2, 18.6), (s*3.7, -10.4, 23.6), 1 if s < 0 else 2, 0., .75, seated=True)
    lathe('wood', [(.1, 9.4), (4.6, 9.5), (5.0, 10.3), (4.7, 11.2), (.1, 11.4)], 20, (0, -1.6, 0), WAL)
    for a in range(4):
        x, y = math.cos(a*math.pi/2+.78), math.sin(a*math.pi/2+.78)
        tube('wood', [(x*4.6, -1.6+y*4.6, .1), (x*3.0, -1.6+y*3.0, 9.6)], .62, 7, WALD, smooth=False)
    flat('wood', 0, -1.6, 4.0, 3.7, .34, WALD, 16)

# ---- the capuchin
def atrunk(X): return smin(smin(ell(X, (0, -.2, 15.2), (3.5, 2.8, 3.8)), ell(X, (0, .8, 10.6), (2.7, 2.4, 3.0)), 1.6), cap(X, (0, -.4, 17), (0, -.9, 20), 1.7), .8)
def askull(X): return ell(X, (0, -1.0, 23.5), (3.5, 3.3, 3.35))
def aring(X):
    A = [np.abs(X[0]), X[1], X[2]]
    q = smin(ell(A, (1.05, -3.0, 23.6), (1.75, 1.4, 1.85)), ell(X, (0, -3.2, 21.9), (2.2, 1.55, 1.55)), .8)
    return smin(q, ell(X, (0, -3.95, 22.3), (1.3, 1.0, .9)), .5)
def aboth(X): return np.minimum(aring(X), askull(X))

def adept():
    def legw(P): o = np.zeros((len(P), 4)); o[:, 3] = .8*np.clip((9-P[:, 2])/7, 0, 1); return o
    for s in (-1, 1):
        H, K, A = V3((s*1.8, .9, 9.8)), V3((s*2.8, -1.7, 5.6)), V3((s*2.6, .8, 1.6))
        x, y = s*2.7, .8
        def ft(X, x=x, y=y, s=s):
            q = cap(X, (x, y+.4, .75), (x, y-1.5, .6), .8, .7)
            for b in (-.55, 0, .55): q = smin(q, cap(X, (x+b, y-1.4, .6), (x+b*1.3, y-3.0, .35), .34, .28), .12)
            return smin(q, cap(X, (x-s*.4, y-.3, .6), (x-s*1.6, y-1.4, .35), .42, .3), .18)
        with ext(part=(0, 0, 0, .8)): S(ft, (x-2.8, y-4, -.1), (x+2.8, y+2, 2), .2, 90, SKIND, mat='smooth')
        with ext(part=(0, 0, 0, .8)): tube('cloth', [(s*2.6, -.8, 2.0), (s*2.65, -.8, 1.0)], .68, 6, col=SKIND, smooth=False)
    def body(X): return smin(atrunk(X), np.minimum(*[smin(cap(X, (s*1.8, .9, 9.8), (s*2.8, -1.7, 5.6), 1.65, 1.05), cap(X, (s*2.8, -1.7, 5.6), (s*2.6, .8, 1.6), 1.05, .7), .5) for s in (-1, 1)]), .8)
    with ext(tint=RO): S(body, (-6, -5, 0), (6, 5, 22.5), .26, 720, colf=grey(.92), part=legw, mat='cloth')
    def bib(X): return smax(atrunk(X)-.22, np.maximum(np.maximum(np.abs(X[0])-(.25+(X[2]-10.5)*.24), X[1]+.9), X[2]-18.3), .15)
    with ext(tint=2/4): S(bib, (-4, -5, 9.5), (4, 1, 20.5), .2, 200, colf=grey(1.), mat='cloth')
    with at(tr(0, .9, 20.8), sc(.8), tr(0, -.9, -20.8)):
        with ext(part=HEADP):
            hcol = lambda V: np.where((V[:, 2] > 25.0-.45*np.clip(V[:, 1], -3, 3))[:, None], .34, .82)*np.ones((1, 3))  # the dark cap
            with ext(tint=RO): S(askull, (-4.5, -5, 19.5), (4.5, 3.5, 27.5), .2, 340, colf=hcol, mat='cloth')
            lockk((0, -3.0, 26.2), (.2, .6, 27.3), (0, -.3, 1), 1.3, .3, .34, tint=RO, part=HEADP, bow=.35)
            with ext(tint=2/4): S(aring, (-4, -5.6, 19.6), (4, -1, 26.6), .18, 320, colf=grey(1.), mat='cloth')
            for s in (-1, 1):
                eye(aboth, s*1.12, 23.55, s, .62, .48, '#2e160a', '#a89078', heavy=.3)
                stroke(aboth, [(s*.4, 24.55), (s*1.15, 24.62), (s*2.0, 24.5)], [(s*.45, 24.36), (s*1.15, 24.42), (s*1.95, 24.34)], '#4a2a1c', .14)
                decal(aboth, [(s*.14, 22.4), (s*.42, 22.6), (s*.5, 22.38), (s*.25, 22.28)], '#2a120c', .12)
                lockk((s*2.5, -1.9, 22.0), (s*3.0, -1.0, 20.3), (s, -.3, 0), .75, .3, .82, tint=RO, part=HEADP, bow=.3)
                def ear(X, s=s): return smax(ell(X, (s*3.55, -.6, 23.8), (.85, .6, 1.15)), -ell(X, (s*3.75, -1.2, 23.8), (.5, .5, .75)), .12)
                S(ear, (s*3.6-1.5, -2, 22), (s*3.6+1.5, 1, 25.6), .2, 90, SKIN, mat='smooth')
            stroke(aboth, [(-.75, 21.55), (0, 21.7), (.75, 21.55)], [(-.7, 21.44), (0, 21.48), (.7, 21.44)], '#4a1e16', .12)
    for s, E, Wr, i in ((-1, (-5.0, .2, 12.8), (-5.0, -1.6, 7.6), 1), (1, (5.2, -.6, 13.2), (3.8, -4.2, 14.0), 2)):
        Sh, E, Wr = V3((s*3.0, -.3, 17.0)), V3(E), V3(Wr); pt = weight(i, Sh, .5, 4, 1 if s < 0 else .2)
        d = (Wr-E)/np.linalg.norm(Wr-E)
        def f(X, Sh=Sh, E=E, Wr=Wr, d=d): return smin(cap(X, Sh, E, 1.35, .95), cap(X, E, Wr-d*.2, 1.05, .7), .4)
        P = np.array([Sh, E, Wr])
        with ext(tint=RO): S(f, P.min(0)-2.2, P.max(0)+2.2, .26, 200, colf=grey(.9), part=pt, mat='cloth')
        lockk(E-(E-Sh)*.25+V3((s*.4, .3, 0)), E+V3((s*1.1, 1.3, -1.2)), (s, .6, 0), .6, .28, .86, tint=RO, part=tuple(pt(E[None])[0]), bow=.3)
        hp = weight(i, (0, 0, 999), 0, 1, 1 if s < 0 else .2)
        paw(Wr+d*.1, d, (s, 0, 0) if s < 0 else (0, -1, .3), (0, -1, 0) if s < 0 else (-1, 0, .3), .9 if s < 0 else 1.4, .58, hp, 140)
    with ext(part=(0, 0, .2, 0)):  # the hand lens he carries
        hoop('metal', 3.3, 6.0, 17.1, 1.55, .24, BRASSH, 18, 5); disc('smooth', 3.3, 5.9, 17.1, 1.35, .2, '#a8c4c8', 16, .05)
        tube('wood', [(3.35, 5.9, 13.0), (3.3, 6.0, 15.5)], .34, 7, WALD, smooth=False)
    Tl = [(0, -2.8, 8.8), (1.4, -5.4, 7.2), (3.8, -6.6, 7.4), (6.4, -6.2, 9.4), (8.2, -5.0, 13.0), (8.3, -4.2, 16.8), (6.8, -3.8, 19.0), (5.2, -3.8, 17.9), (5.4, -3.9, 15.9), (6.8, -4.0, 15.6)]
    Q = [np.array(q, float) for q in cat(Tl, 3)]
    with ext(tint=RO): sweep('cloth', Q, circ(1, 8), (0, 1, 0), np.full(3, .8), rad=list(np.interp(np.linspace(0, 1, len(Q)), [0, .5, .85, 1], [.95, 1.1, .75, .25])), jit=0)
    K = Q[13]; u, v, z = K[0]+.2, K[1]+.9, K[2]  # its ribbon
    D = Q[14]-Q[12]; D /= np.linalg.norm(D); e1 = np.cross(D, (0, 1, 0)); e1 /= np.linalg.norm(e1); e2 = np.cross(D, e1)
    with ext(tint=3/4):
        sweep('cloth', [K+(e1*math.cos(a)+e2*math.sin(a))*1.1 for a in np.linspace(0, 2*math.pi, 13)[:-1]], [(.16, -.45), (.16, .45), (-.16, .45), (-.16, -.45)], tuple(D), '#ffffff', closed=True, jit=0)
        flat('cloth', u, v+.2, z, .65, .4, '#ffffff', 10, 6)
        for s in (-1, 1):
            sweep('cloth', [(u+s*.3, v, z), (u+s*2.0, v+.4, z+.8), (u+s*1.9, v+.4, z-.8), (u+s*.3, v, z-.1)], [(.15, -.45), (.15, .45), (-.15, .45), (-.15, -.45)], (0, 1, 0), '#ffffff', jit=0)
            sweep('cloth', [(u+s*.3, v+.1, z-.2), (u+s*1.0, v+.6, z-2.2), (u+s*1.4, v+.6, z-4.0)], [(.14, -.5), (.14, .5), (-.14, .5), (-.14, -.5)], (0, 1, 0), '#ffffff', jit=0)
        with ext(rank=2): lathe('cloth', [(2.0, 0), (2.15, .4), (1.9, .8)], 18, (0, .9, 18.5), '#ffffff')
    with ext(rank=3): disc('metal', 0, 3.4, 16.8, .85, .45, BRASSH, 12, .15)

# ---- the humans
TAN, TROUSW = '#eec09c', '#3a3630'
def shoe(x, y, part=None, col='#1c1612'):
    def up(X): return smax(smin(cap(X, (x, y+.3, 2.2), (x, y-2.6, 1.3), 1.6, 1.2), cap(X, (x, y+.2, 2.2), (x, y+.3, 4.2), 1.6, 1.6), .6), .75-X[2], .2)
    S(up, (x-3, y-5, .4), (x+3, y+3, 6.2), .25, 110, col, part=part, mat='leather')
    def sole(X): return smax(cap([X[0], X[1], 0*X[2]+.5], (x, y+.7, .5), (x, y-2.7, .5), 1.85, 1.5), np.abs(X[2]-.45)-.42, .2)
    S(sole, (x-3, y-5.5, -.2), (x+3, y+3.5, 1.4), .25, 40, '#0c0a08', part=part, mat='leather')

def sleeve(Sh, E, Wr, i, k, col, cuff, curl=.9, thumb=(0, -1, 0), back=None, n=420, r0=2.3):
    """a full sleeve in two broad folds, its cuff and the hand"""
    Sh, E, Wr = V3(Sh), V3(E), V3(Wr); w = (Wr-E)/np.linalg.norm(Wr-E); s = np.sign(Sh[0])
    pt = weight(i, Sh, 1, 5, k); q = [0, 0, 0, 0]; q[i] = k
    def f(X):
        o = smin(cap(X, Sh, E, r0, 1.75), ell(X, Sh+(0, 0, -.8), (r0-.3, 2.2, 2.2)), .8)
        o = smin(o, cap(X, E, Wr-w*.6, 1.85, 1.75), .5)
        b = sum((X[j]-Wr[j])*w[j] for j in range(3)); return smax(o, b+.4, .12)
    P = np.array([Sh, E, Wr]); S(f, P.min(0)-3.2, P.max(0)+3.2, .3, n, col, part=pt)
    with ext(part=tuple(q)):
        tube('cloth', [uv(Wr-w*1.1), uv(Wr-w*.05)], 1.85, 10, cuff, 1, smooth=False)
        paw(Wr-w*.1, w, back or (s, 0, 0), thumb, curl, .92, weight(i, (0, 0, 999), 0, 1, k), 210, TAN)

def head_shape(z):
    def f(X):
        x, y, h = X[0], X[1], X[2]-z
        o = smin(ell(X, (0, .35, z+4.0), (2.75, 3.05, 3.25)), ell(X, (0, -.75, z+1.9), (2.0, 1.85, 1.9)), .9); o = smin(o, ell(X, (0, -1.75, z+.55), (.75, .7, .6)), .85)
        return smin(o, cap(X, (0, -2.6, z+2.9), (0, -3.25, z+2.2), .12, .28), .35)
    return f

def human_face(z, brow, iris, skin=TAN, kd=0., heavy=.1, bw=1.0):
    f = head_shape(z)
    with ext(part=HEADP):
        with kind(kd): S(f, (-3.4, -4, z-.6), (3.4, 4, z+7.8), .2, 750, skin, mat='smooth')
        for s in (-1, 1):
            eye(f, s*1.15, z+3.0, s, .62, .5, iris, '#f4ece0', heavy=heavy)
            stroke(f, [(s*.35, z+3.9), (s*1.1, z+4.25*bw+(1-bw)*4.0), (s*2.2, z+3.95)], [(s*.4, z+3.55), (s*1.1, z+3.8), (s*2.15, z+3.65)], brow, .2)
            def ear(X, s=s): return ell(X, (s*2.75, .2, z+2.8), (.45, .7, 1.0))
            S(ear, (s*2.75-1, -1, z+1.5), (s*2.75+1, 1.4, z+4.2), .2, 70, skin, mat='smooth')
        stroke(f, [(.05, z+2.2), (.3, z+1.95), (.02, z+1.85)], [(-.02, z+2.15), (.15, z+1.98), (-.05, z+1.95)], '#a86a52', .08)
    return f

def lantern():
    u, v = 8.9, 5.0
    hoop('metal', u, v, 21.4, 1.3, .2, IRONL, 14, 5)
    lathe('metal', [(.3, 0), (.9, .2), (2.0, 1.0), (2.1, 1.3), (1.5, 1.5)], 14, (u, v, 18.6), IRON)
    with ext(e=.97): lathe('smooth', [(1.3, 0), (1.55, 1.4), (1.3, 2.9)], 14, (u, v, 15.7), '#ffc868', jit=0)
    lathe('metal', [(.1, 0), (1.9, .1), (2.0, .6), (1.4, 1.0)], 14, (u, v, 14.8), IRON)
    for a in range(4):
        x, y = math.cos(a*math.pi/2+.78)*1.6, math.sin(a*math.pi/2+.78)*1.6; tube('metal', [(u+x, v+y, 15.6), (u+x, v+y, 18.8)], .17, 4, BRASSD, smooth=False)

def finch(u, v, z):
    def f(X): Y = [X[0]-u, X[1]+v, X[2]-z]; return smin(smin(ell(Y, (0, 0, 1.2), (1.05, 1.5, 1.05)), ell(Y, (0, -1.0, 2.3), (.8, .85, .8)), .4), cap(Y, (0, 1.0, 1.0), (0, 2.8, .7), .4, .2), .3)
    S(f, (u-2, -v-3, z), (u+2, -v+4, z+4), .18, 200, colf=lambda P: np.where((P[:, 2] < z+1.0)[:, None], hexc('#b8a078'), np.where((P[:, 2] > z+2.5)[:, None], hexc('#3a2a1c'), hexc('#6a4a2c'))), mat='smooth')
    lathe('wood', [(.34, 0), (.24, .45), (.03, 1.0)], 7, (u, v+1.6, z+2.2), '#c8904a', ax='v')
    for s in (-1, 1):
        ball('smooth', u+s*.66, v+1.35, z+2.5, .19, '#0c0806', 6, 4)
        tube('wood', [(u+s*.4, v+.2, z+.5), (u+s*.45, v+.4, z-.35)], .13, 4, '#8a5a3a', smooth=False)

NAVY, NAVYD, HAIRW = '#2c3858', '#1c2438', '#6a4228'
COATW = [(8.0, 7.0, 6.0), (15, 5.6, 4.6), (22.4, 4.1, 3.4), (27, 5.6, 4.0), (30.6, 6.5, 3.9), (32.2, 5.4, 3.3), (33.8, 2.3, 2.2)]  # height, half width, half depth
def pleat(x): x = x-np.floor(x); return np.where(x < .68, x/.68, (1-x)/.32)*2-1
def coat_w(a, z, out=0.):
    rx, ry = lerp(COATW, z); k = np.clip((21-z)/13, 0, 1); f = pleat(a*8/(2*math.pi)+.15)*.85*k
    return (float((rx+f+out)*math.sin(a)), float(-(ry+f*.8+out)*math.cos(a)), float(z))

def watch():
    def legw(P): o = np.zeros((len(P), 4)); o[:, 3] = .8*np.clip((19-P[:, 2])/14, 0, 1); return o
    for s in (-1, 1):
        def low(X, s=s): return smin(cap(X, (s*2.3, .2, 20), (s*2.75, -.1, 11.4), 2.1, 1.6), cap(X, (s*2.75, -.1, 11.4), (s*3.0, .3, 3.6), 1.6, 1.3), .5)
        S(low, (s*2.7-3.5, -3.5, 2), (s*2.7+3.5, 3.5, 22.5), .3, 260, TROUSW, part=legw)
        with ext(part=(0, 0, 0, .8)): shoe(s*3.0, .1)
    def hemw(V): return np.stack([0*V[:, 2]]*3+[.4*np.clip((19-V[:, 2])/11, 0, 1)], 1)
    n, m = 8, 32
    def fc(r, c):
        z = 33.6-r*25.6; o = math.radians(1.5+11*float(np.clip((21-z)/13, 0, 1))); a = o+(2*math.pi-2*o)*(1-c); return coat_w(a, z)
    p = C.Panel(n, m, fc)
    sh = lambda k: (lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., k)[:, None])
    C.sew(p, p.V, col=NAVY, thick=.35, part=hemw, shade=sh(.4))
    for c in ((0, 1), (m-2, m-1)): C.sew(p, p.V, col=NAVYD, thick=.4, proud=.14, cols=c, part=hemw)
    for s in (-1, 1):  # lapels
        pts = [(s*x, coat_w(s*x/lerp(COATW, z)[0], z, .3)[1]*-1, z) for x, z in ((.3, 27.0), (1.9, 29.6), (2.6, 31.8), (1.4, 33.6))]
        sweep('cloth', pts, [(.14, -.3), (.3, -.9), (.45, 0), (.3, .9), (.14, .3)], (0, 1, 0), NAVYD, rad=[.3, 1.0, 1.2, .5], jit=0)
    rx, ry = lerp(COATW, 22.4); sweep('leather', [((rx+.35)*math.sin(a), (ry+.35)*math.cos(a), 22.4) for a in np.linspace(0, 2*math.pi, 29)[:-1]], [(-.3, -.8), (.3, -.8), (.3, .8), (-.3, .8)], (0, 0, 1), '#1a1410', closed=True, jit=0)
    with at(tr(0, ry+.8, 22.4)): ring('metal', [(-1.1, -1.0), (1.1, -1.0), (1.1, 1.0), (-1.1, 1.0), (-1.1, -1.0)], [(-.6, -.55), (.6, -.55), (.6, .55), (-.6, .55), (-.6, -.55)], -.2, .28, BRASS)
    for s in (-1, 1):
        for z in (24.8, 27.6): ball('metal', s*1.6, -coat_w(s*1.6/lerp(COATW, z)[0], z, .2)[1], z, .42, BRASSH, 8, 5)
    lathe('cloth', [(2.45, 0), (2.5, 1.0), (2.15, 1.7)], 16, (0, -.1, 33.0), NAVYD)  # the standing collar
    hoop('metal', 4.4, 4.0, 19.6, 1.25, .2, BRASSH, 14, 5)  # keys on his east hip
    for k, a in enumerate((-.45, 0, .45)):
        with at(tr(4.4+a*1.6, 4.0+k*.2, 18.5), rot('y', a*.5)):
            box('metal', -.18, .18, -.13, .13, -2.9, 0, BRASSD if k == 1 else IRONL, .05); box('metal', .1, .8, -.11, .11, -2.9, -2.2, IRONL, .05)
    Z = 34.9
    f = human_face(Z, HAIRW, '#3a5a6a', kd=.2, heavy=.12)
    with ext(part=HEADP):
        for s in (-1, 1):  # the moustache: two broad wings
            lockk((s*.05, -3.2, Z+1.65), (s*2.7, -2.4, Z+.35), (0, -1, .2), .75, .4, part=HEADP, tint=0, bow=.45, col=np.array(hexc(HAIRW)))
        def hair(X): return smax(smax(ell(X, (0, .6, Z+4.3), (3.05, 3.25, 3.0)), .1-X[1], .4), Z+.5-X[2], .4)
        S(hair, (-4, -1, Z+1), (4, 5, Z+8), .25, 100, HAIRW)
        for s in (-1, 1): lockk((s*2.7, -1.2, Z+5.0), (s*2.65, -1.5, Z+1.6), (s, -.2, 0), .65, .3, part=HEADP, tint=0, bow=.3, col=np.array(hexc(HAIRW)))
        with at(tr(0, -.1, Z+5.4), rot('x', -.07)):  # the peaked cap, a little back
            lathe('cloth', [(2.95, 0), (3.2, .2), (3.2, 1.4), (4.0, 2.5), (3.8, 3.1), (2.3, 3.55), (.05, 3.7)], 24, (0, 0, 0), NAVY)
            lathe('leather', [(3.27, .2), (3.3, 1.3)], 24, (0, 0, 0), '#14100c')
            S(lambda X: smax(ell(X, (0, -2.1, .3+.2*(X[1]+3)), (3.1, 3.0, .3)), X[1]+2.2, .1), (-4, -6, -2), (4, -1, 2.5), .2, 160, '#14100c', mat='leather')
            disc('metal', 0, 3.1, 2.0, .7, .45, BRASSH, 10, .15)
    sleeve((-5.0, .3, 30.2), (-8.3, .9, 24.6), (-8.5, -1.0, 18.4), 1, 1., NAVY, NAVYD, .9, r0=1.9, n=340)
    sleeve((5.0, .3, 30.2), (8.6, .2, 25.0), (8.9, -4.2, 23.0), 2, .3, NAVY, NAVYD, 1.35, thumb=(0, 0, 1), back=(1, 0, 0), r0=1.9, n=340)
    with ext(part=(0, 0, .3, 0)): lantern()
    finch(-5.6, -.2, 32.6)

COAT, VEST, TROUS, BEARD = '#38323a', '#6a5034', '#4a444c', '#e6dfd0'
def mtrunk(X):
    x, y, z = X; A = np.abs(x)
    q = smin(ell(X, (0, .9, 28.2), (5.4, 3.9, 6.0)), cap([A, y, z], (1.6, 1.1, 32.0), (5.6, 1.1, 30.8), 2.5), 1.8)
    q = smin(q, ell(X, (0, .8, 21.6), (4.4, 3.3, 4.6)), 1.8); q = smin(q, ell(X, (0, .8, 16.4), (5.2, 3.9, 2.9)), 1.4)
    return smax(q, 14.6-X[2], .4)

def magos():
    for s in (-1, 1):
        def lg(X, s=s): return smin(cap(X, (s*2.4, .6, 15.6), (s*3.6, -8.8, 15.2), 2.5, 2.0), cap(X, (s*3.6, -8.8, 15.0), (s*3.9, -9.4, 3.6), 1.9, 1.4), .5)
        S(lg, (s*3.3-4, -12, 2), (s*3.3+4, 3.5, 19), .3, 340, TROUS)
        shoe(s*3.9, -9.6)
    S(lambda X: ell(X, (0, .4, 15.4), (4.5, 3.3, 2.5)), (-6, -4, 12), (6, 5, 19), .35, 140, TROUS)
    def skirt(X):
        x, y, z = X; A = np.abs(x); e = 4.9+(15-z)*.13+.35*np.sin(y*1.1+z*.2)*g(z, 9, 5)
        return smax(smax(np.abs(A-e)-.4, np.maximum(z-(17.4-.14*np.maximum(0, -y)), 7.0+.06*(y+2)**2-z), .3), np.maximum(-5.5-y, y-4.6), .5)
    S(skirt, (-8, -7, 5), (8, 6, 19), .25, 340, COAT)
    lo, hi = (-10, -6, 14), (10, 8, 36)
    vee = lambda X: .9+np.maximum(0, X[2]-22)*.26
    S(lambda X: mtrunk(X)+.6*np.maximum(np.clip(np.abs(X[0])-vee(X)+.5, 0, 1), np.clip(X[1]+1, 0, 1)), lo, hi, .34, 320, VEST)
    S(strip(mtrunk, lambda X: mn(vee(X)-np.abs(X[0]), -X[1])+0*X[2], .55, .5), lo, hi, .32, 1100, COAT)
    for s in (-1, 1):  # lapels
        pts = [(s*(.9+max(0, z-22)*.26+.55), front_of(mtrunk, s*(.9+max(0, z-22)*.26+.55), z)+.75, z) for z in (22.6, 26, 29, 31.6)]
        sweep('cloth', pts, [(.12, -.35), (.3, -.9), (.5, 0), (.3, .9), (.12, .35)], (0, 1, 0), '#221e24', rad=[.3, .9, 1.3, .8], jit=0)
    for z in (18.6, 21.0): ball('metal', 0, front_of(mtrunk, 0, z)+.2, z, .36, BRASS, 7, 5)
    tube('metal', [(0, front_of(mtrunk, 0, 21)+.55, 21.0), (1.5, front_of(mtrunk, 1.5, 19.4)+.6, 19.4), (3.0, front_of(mtrunk, 3.0, 20.0)+.8, 20.1)], .17, 5, BRASSH, 5)
    for s in (-1, 1): prism('smooth', [(s*.15, 34.6), (s*2.2, 34.9), (s*1.6, 32.6), (s*.3, 33.4)][::s], 1.9, 2.4, .12, '#e4ded2')
    lathe('cloth', [(2.4, 0), (2.3, 1.6), (1.9, 2.2)], 16, (0, -.3, 33.4), '#1a161a')
    # the head: bald, a high dome; heavy white brows, the long beard in broad locks
    Z = 35.3; skin = '#e6b494'
    f = human_face(Z, BEARD, '#34526a', skin, kd=LINE*0, heavy=.2)
    bc = np.array(hexc(BEARD)); bd = bc*.82
    with ext(part=HEADP):
        def beard(X): return smin(smin(ell(X, (0, -1.6, Z+.2), (2.7, 2.0, 1.9)), cap(X, (0, -2.6, Z-.2), (0, -3.6, Z-5.4), 2.25, .8), 1.1), cap(X, (-2.4, -.5, Z+2.0), (2.4, -.5, Z+2.0), .6), .7)
        S(lambda X: smax(beard(X), -ell(X, (0, -3.4, Z+1.75), (1.4, 1.6, .55)), .25), (-4.5, -6, Z-7), (4.5, 2, Z+4), .24, 480, col=bc*.9)
        for x, z0, z1, w, col in ((-1.7, 0.7, -5.6, 1.0, bc), (0, .5, -8.4, 1.35, bc), (1.7, .7, -6.2, 1.0, bc), (-.9, -.9, -6.8, .8, bd), (1.0, -1.4, -7.2, .75, bd)):
            p = on(beard, (x*.6, -2.0, Z+z0), (x*.3, -1, 0), 6)
            lockk(p+(0, .35, .2), (x*.8, -4.6+abs(x)*.5, Z+z1), (x*.15, -1, 0), w, .45, part=HEADP, tint=0, bow=.55, col=col)
        for s in (-1, 1):
            lockk((s*.05, -3.35, Z+1.95), (s*2.9, -2.5, Z-1.1), (0, -1, .2), .8, .45, part=HEADP, tint=0, bow=.6, col=bc)  # moustache
            lockk((s*2.6, -1.2, Z+3.2), (s*2.2, -2.2, Z-1.6), (s, -.6, 0), .85, .4, part=HEADP, tint=0, bow=.5, col=bd)  # whisker
        def hair(X): return smax(smax(ell(X, (0, .75, Z+3.4), (3.15, 3.2, 2.4)), .3-X[1]-np.abs(X[0])*.45, .4), X[2]-(Z+4.9), .5)
        S(hair, (-4, -2, Z), (4, 5, Z+6), .24, 260, col=bc*.92)
        for s in (-1, 1): lockk((s*2.8, .6, Z+4.4), (s*3.0, 2.2, Z+1.0), (s, .3, 0), .8, .35, part=HEADP, tint=0, bow=.4, col=bc)
    sleeve((-6.1, 1.0, 31.0), (-8.5, .2, 23.6), (-5.0, -6.0, 23.2), 1, 0, COAT, '#e4ded2', 1.0, thumb=(0, 0, 1), back=(-1, 0, 0), n=380)
    sleeve((6.1, 1.0, 31.0), (8.4, -.4, 23.4), (4.2, -6.4, 19.0), 2, 0, COAT, '#e4ded2', .45, thumb=(-1, 0, 0), back=(0, 0, 1), n=380)
    with at(tr(-3.9, 7.9, 24.6)):
        hoop('metal', 0, 0, 2.6, 2.0, .34, BRASSH, 20, 6); disc('smooth', 0, -.1, 2.6, 1.75, .2, '#a8c4c8', 18, .06)
        tube('wood', [(0, 0, -1.6), (0, 0, .7)], .42, 8, WALD, smooth=False)
    with at(tr(2.6, 8.6, 18.6), rot('z', .25), rot('x', -.12)):
        for s in (-1, 1):
            with at(rot('y', -s*.16)):
                box('leather', min(0, s*3.4), max(0, s*3.4), -2.4, 2.4, 0, .35, '#4a2418', .1); box('parch', min(s*.1, s*3.15), max(s*.1, s*3.15), -2.2, 2.2, .3, .75, IVORY, .12)
                for r in range(3): box('smooth', min(s*.5, s*2.7), max(s*.5, s*2.7), -1.4+r*1.1, -1.18+r*1.1, .72, .8, '#4a3c2c', 0)

if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]
    for n, f, t in (('scribe', scribe, (10500, 1200)), ('scribe_sit', scribe_sit, (10500, 1200)), ('adept', adept, (4500, 700)), ('watch', watch, (7500, 800)), ('MAGOS', magos, (9500, 1000))):
        model(n, f, t, (-26, 26, -11, 24, 0, 60) if n == 'MAGOS' else None, figure=True)
    write(out)
