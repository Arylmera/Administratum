# Darwin's apes: what the figures share. Fields (sdf) are in Blender's axes, the front is -y; box, tube and lathe in (u, v, z).
from darwin_kit import *
import kit, functools
from figures import front, strip

SKIN, SKIND, DARKS = '#c89078', '#8a5446', '#2a1810'
def V3(p): return np.array(p, float)
def g(x, c, w): return np.exp(-((x-c)/w)**2)
def uv(p): return (p[0], -p[1], p[2])
def mn(*q): return functools.reduce(np.minimum, q)
def mx(*q): return functools.reduce(np.maximum, q)

def S(f, lo, hi, h, n, col='#ffffff', colf=None, part=None, mat='cloth'):
    """a smooth piece thinned to about n triangles"""
    P, F = kit.sdf_mesh(f, lo, hi, h); full = sum(len(t)-2 for t in F)
    sdf(mat, f, lo, hi, h, col, colf=colf, part=part, ratio=min(1, n/max(full, 1)))
def grey(s): return lambda P: np.full((len(P), 3), s)

def around(f, A, B, t, th, rmax):
    """where f's surface stands, th round the axis A-B (0: the back) at t along it -> (point, outward)"""
    A, B = V3(A), V3(B); a = B-A; a /= np.linalg.norm(a)
    e1 = V3((0, 1, 0))-a*a[1]
    if np.linalg.norm(e1) < .2: e1 = V3((0, 0, 1))-a*a[2]
    e1 /= np.linalg.norm(e1); e2 = np.cross(a, e1); d = e1*math.cos(th)+e2*math.sin(th); o = A+(B-A)*t
    r = np.linspace(0, rmax, 90); Q = o[:, None]+d[:, None]*r; out = f([Q[0], Q[1], Q[2]]) > 0
    i = int(np.argmax(out)) if out.any() else 89
    return o+d*r[i], d

def fur(f, A, B, ts, teeth, ln, lift=.45, th=(-math.pi, math.pi), tint=2, shade=1., part=None, rank=0, hang=0., rmax=9, col='#ffffff'):
    """shingled rows of locks round a limb or a trunk: the root under the skin, the hem cut into points that fall along A -> B"""
    closed = th[1]-th[0] > 6.2; ln_ = ln; base = hexc(col)
    for k, t in enumerate(ts):
        n = teeth*2; ang = [th[0]+(th[1]-th[0])*(j+(k % 2))/n for j in range(n if closed else n+1)]
        V = []; C = []; L = np.linalg.norm(V3(B)-V3(A))
        for j, a in enumerate(ang):
            tip = (j % 2 == 0); l = ln_*(R.uniform(.85, 1.3) if tip else R.uniform(.45, .65)); s = shade*R.uniform(.82, 1.12)
            for q, off, sh in ((0, -.2, .72), (.5, lift, 1.), (1, .14, 1.12 if tip else .8)):
                p, d = around(f, A, B, t+(l*q+(R.uniform(-.5, .5) if q < 1 else 0))/L, a+(R.uniform(.1, .9)/teeth if q == 1 and tip else R.uniform(-.2, .2)/teeth if q else 0), rmax)
                p = p+d*off*(R.uniform(.7, 1.3) if q else 1)
                if q: p = p+V3((0, 0, -hang*(q*q)*(1 if tip else .4)))
                V.append(p); C.append(base*min(1., s*sh))
        F = []; U = []; m = len(ang)
        for j in range(m if closed else m-1):
            x, y = j*3, ((j+1) % m)*3
            for q in (0, 1):
                face = [x+q, x+q+1, y+q+1, y+q]
                P = [V[i] for i in face]; nrm = np.cross(P[2]-P[0], P[3]-P[1]); _, d = around(f, A, B, t, ang[j], rmax)
                if nrm.dot(d) < 0: face = face[::-1]
                F.append(tuple(face)); U += [(V[i][0]*TILE, V[i][2]*TILE) for i in face]
        W = np.array(V); M_ = M[-1]
        with ext(tint=tint/4 if tint else 0, rank=rank):
            add('cloth', W, F, U, np.array(C), 0, part)

def lock(p, q, w, shade=1., tint=2, part=None, rank=0, mat='cloth'):
    """one long lock from p to q (Blender's axes), a flat tapered tongue"""
    p, q = V3(p), V3(q); m = (p+q)/2+(q-p)*0+V3((0, 0, .6))
    P = [p, m, q]; kw = {} 
    with ext(tint=tint/4 if tint else 0, rank=rank, **({'part': part} if part else {})):
        sweep(mat, [uv(x) for x in P], [(w, 0), (0, w*.45), (-w, 0), (0, -w*.45)], None, np.full(3, shade), rad=[1, .92, .28], jit=0)
def weight(i, o, lo=1, hi=5, k=1.):  # how far a vertex goes with a moving limb: 0 at its socket
    o = V3(o)
    def part(P):
        q = np.zeros((len(P), 4)); q[:, i] = k*np.clip((np.linalg.norm(P-o, axis=1)-lo)/(hi-lo), 0, 1); return q
    return part

def hand(Wr, d, side, curl=.9, k=1., part=None):
    """a bare ape's hand: a broad palm, four long fingers with knuckles, a short thumb"""
    Wr, d, side = V3(Wr), V3(d), V3(side); d /= np.linalg.norm(d); side -= d*side.dot(d); side /= np.linalg.norm(side)
    up = np.cross(side, d); up *= 1 if up[2] >= 0 else -1; p = lambda a, b, c: Wr+(d*a+side*b+up*c)*k
    F = [(p(1.8, b, .1), p(3.0+l*.5, b*1.15, .2-.35*curl), p(3.5+l*1.1-curl*.6, b*1.25, -.5-curl)) for b, l in ((-.95, .5), (-.32, .9), (.32, .95), (.95, .65))]
    T = (p(.6, 1.0, -.2), p(1.5, 1.85, -.5), p(2.3, 1.9, -1.0))
    def f(X):
        L = [sum((X[i]-Wr[i])*b[i] for i in range(3))/k for b in (d, side, up)]
        o = smin(ell(L, (1.0, 0, 0), (1.55, 1.4, .72))*k, cap(X, p(-1.2, 0, 0), p(.3, 0, 0), .95*k, 1.0*k), .4)
        for a, b, c in F: o = smin(o, smin(cap(X, a, b, .38*k, .33*k), cap(X, b, c, .33*k, .24*k), .08), .1)
        return smin(o, smin(cap(X, T[0], T[1], .52*k, .42*k), cap(X, T[1], T[2], .42*k, .3*k), .08), .25)
    P = np.array([p(-1.8, 0, 0), *[x for t in F for x in t], *T])
    S(f, P.min(0)-1.2, P.max(0)+1.2, .16, 260, SKIN, part=part, mat='smooth')

# ---- short dense hair: one solid surface in the dye, its strands in relief and in the shade of its corners
def reach(f, O, D, rmax):
    """where f's surface stands along each ray O + r D (N x 3 each)"""
    r = np.linspace(0, rmax, 100); Q = O[:, None, :]+D[:, None, :]*r[None, :, None]
    v = f([Q[..., 0], Q[..., 1], Q[..., 2]]); i = np.argmax(v > 0, 1); i[~(v > 0).any(1)] = 99; j = np.maximum(i-1, 0); k = np.arange(len(O))
    a, b = v[k, j], v[k, i]; w = np.where(b != a, np.clip(-a/np.where(b != a, b-a, 1), 0, 1), 0)
    return O+D*(r[j]+(r[i]-r[j])*w)[:, None]

def pelt(f, A, B, n, rows, off=.13, th=(-math.pi, math.pi), tint=2, shade=1., part=None, rmax=11, lift=0.):
    """the hair of a limb or a trunk, its axis A -> B (the hair falls that way): n uneven streaks round it, each a
    ridge or a furrow that drifts a little, lighter toward its tips; th: only that arc, 0 the back"""
    A, B = V3(A), V3(B); a = (B-A)/np.linalg.norm(B-A)
    e1 = V3((0, 1, 0))-a*a[1]
    if np.linalg.norm(e1) < .2: e1 = V3((0, 0, 1))-a*a[2]
    e1 /= np.linalg.norm(e1); e2 = np.cross(a, e1); closed = th[1]-th[0] > 6.2
    w = np.array([R.uniform(.55, 1.45) for _ in range(n)]); w[::2] *= .8; ang = th[0]+(th[1]-th[0])*np.concatenate(([0], np.cumsum(w)[:-1]))/w.sum()
    if not closed: ang = np.append(ang, th[1])
    m = len(ang); base = [(0., -1.15), (0., -.6)]+[(t, 0.) for t in np.linspace(0, 1, rows)]+[(1., .6), (1., 1.15)]
    O, D, S_ = [], [], []
    for j, q in enumerate(ang):
        # three draws along each streak, so a light or a ridge starts and stops at its own height
        lv = [R.uniform(.62, 1.1) for _ in range(3)]; rv = [off*R.uniform(-.8, 1.3) for _ in range(3)]
        drift = R.uniform(-.35, .35)*2*math.pi/n; ph = R.random()
        for k, (t, el) in enumerate(base):
            u = k/(len(base)-1)
            if 0 < t < 1: t += R.uniform(-.34, .34)/(rows-1)
            ridge = 0 if el else float(np.interp(u, (0, .5, 1), rv))
            el += R.uniform(-.14, .14) if el else 0
            b = q+drift*(u-.5)+.13*math.sin(2*q+5*u); d = (e1*math.cos(b)+e2*math.sin(b))*math.cos(el)+a*math.sin(el)
            O.append(A+(B-A)*t); D.append(d)
            S_.append((ridge, float(np.interp((u+ph*.3) % 1, (0, .5, 1), lv))*(.9+.18*((u*2.2+ph) % 1))*R.uniform(.92, 1.08)))
    for t, el in ((0., -1.), (1., 1.)): O.append(A+(B-A)*t); D.append(a*el); S_.append((0, .8))
    O, D, S_ = np.array(O), np.array(D), np.array(S_); P = reach(f, O, D, rmax)+D*(S_[:, 0]+lift)[:, None]
    C = np.minimum(1, S_[:, 1]*(shade(P) if callable(shade) else shade))[:, None]*np.ones((1, 3)); h = len(base); F = []
    def put(face):
        Q = P[list(face)]; nrm = np.cross(Q[2]-Q[0], Q[-1]-Q[1]) if len(face) == 4 else np.cross(Q[1]-Q[0], Q[2]-Q[0])
        F.append(face if nrm.dot(D[list(face)].sum(0)) >= 0 else face[::-1])
    for j in range(m if closed else m-1):
        x, y = j*h, ((j+1) % m)*h
        for k in range(h-1): put((x+k, x+k+1, y+k+1, y+k))
        if closed: put((x, y, m*h)); put((x+h-1, y+h-1, m*h+1))
    Lg = np.linalg.norm(B-A)
    def uvs(q):  # the weave drawn out along the hair
        cols = [min(i//h, m-1) for i in q if i < m*h]; wrap = max(cols)-min(cols) > 1
        return [((m if wrap and i//h == 0 else min(i//h, m-1))*.7*TILE, (P[i]-A).dot(a)*.2*TILE) for i in q]
    U = [x for q in F for x in uvs(q)]
    with ext(tint=tint/4 if tint else 0): add('cloth', P, F, U, C, 0, part)

def tuft(p, q, w, out, shade=1., part=None):
    """a few hairs that break the outline: a narrow blade lying close, root p, tip q, ridged toward out"""
    p, q, out = V3(p), V3(q), V3(out); side = np.cross(q-p, out); side *= w/(np.linalg.norm(side)+1e-9)
    V = np.array([p-side, p+out*w*.7, p+side, q]); F = [(0, 1, 3), (1, 2, 3), (2, 0, 3)]
    if np.cross(V[1]-V[0], V[3]-V[0]).dot(out) < 0: F = [f[::-1] for f in F]
    C = np.array([[shade*s]*3 for s in (.8, .9, .8, 1.12)])
    add('cloth', V, F, [(V[i][0]*TILE, V[i][2]*TILE) for f in F for i in f], np.minimum(C, 1), 0, part)

def tufts(f, spots, ln=1.9, w=.3, tint=2, shade=.95, part=None, rmax=11):
    """spots: (a point inside f, the way out to its surface, the way the hair falls there)"""
    O = np.array([s[0] for s in spots], float); D = np.array([s[1] for s in spots], float); D /= np.linalg.norm(D, axis=1)[:, None]
    for o, p, d, (_, _, fall) in zip(O, reach(f, O, D, rmax), D, spots):
        fall = V3(fall)/np.linalg.norm(fall); fall = fall+V3((R.uniform(-.3, .3), R.uniform(-.3, .3), R.uniform(-.2, .2))); l = ln*R.uniform(.55, 1.35)
        e = p+fall*l-o; e /= np.linalg.norm(e); tip = reach(f, o[None], e[None], rmax)[0]+e*R.uniform(.15, .4)  # it lies along the body
        with ext(tint=tint/4): tuft(p-d*.15, tip, w*R.uniform(.9, 1.5), d, shade*R.uniform(.85, 1.1), part)

def tress(p, n, ln, w, shade=1., part=(0, 0, 0, 0), tint=2, rank=3):
    """the orang-utan's long lock: from p, out along n a little, then falling straight down, waved and slender"""
    p, n = V3(p), V3((n[0], n[1], 0)); n /= np.linalg.norm(n)+1e-9; side = V3((-n[1], n[0], 0)); ph = R.uniform(0, 6.3)
    path = [p+n*o+side*.28*math.sin(ph+t*7.5)*min(1, t*3)-V3((0, 0, ln*t)) for t, o in ((0, 0), (.18, .55), (.42, .8), (.7, .85), (1, 1.0))]
    with ext(tint=tint/4, rank=rank, part=part):
        sweep('cloth', [uv(x) for x in path], [(w, 0), (0, w*.55), (-w, 0)], None, np.full(3, min(1., shade)), rad=[.75, 1, .8, .5, .06], jit=0)
