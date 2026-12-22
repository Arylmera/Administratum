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
