# The anime cast of Ordo Administratum: tall slim clerks, drawn garments (no simulated cloth: few large folds, so their
# shade falls in clean shapes), a hood kept up, a globe of light for a face. Uses tools/hd_art's kit, unchanged.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *
import kit, cloth as C, figures as P
from figures import RO, MA, TR, SA, ramp, front
from furniture import BRASS, GOLD, IRON, BONE, OAK, DARK
import inspect
BACK = [(0, 0, 1)]  # which way the back of a hand looks: figures.hand takes it for up, wrong for an arm that hangs
_src = inspect.getsource(P.hand); _sign = 'np.sign(round(up[2], 4) or 1)'; assert _sign in _src
exec(_src.replace('def hand(', 'def my_hand(').replace(_sign, 'np.sign(up.dot(np.array(BACK[0], float)))'))
SKIN, HAIR, EYE, LINE = .2, .3, .4, .5  # what the shader draws its own way (material.js vKind)
@contextmanager
def kind(k):
    b = CUR[0]; n = len(b.x)
    try: yield
    finally:
        for x in b.x[n:]: x[:, 2] = k
def lerp(T, z): return [np.interp(z, [t[0] for t in T], [t[i] for t in T]) for i in range(1, len(T[0]))]
def ridge(x): x = x - np.floor(x); return np.where(x < .68, x/.68, (1-x)/.32)*2-1  # a pleat: a long face and a short one
BODY = [(1.5, 7.7, 6.9), (10, 6.0, 5.3), (19, 4.6, 3.9), (22.6, 3.95, 3.15), (27, 5.15, 3.6), (30.6, 5.8, 3.6), (32.2, 4.7, 3.1), (33.6, 2.4, 2.2)]  # the coat: height, half width, half depth
WAIST = 22.6
KX, KY, KH = 1.22, 1.18, 1.12  # the build: how much broader, deeper, and how much larger the head
def broad(): return at(sc(KX, KY, 1))
def larger(dz=0): return at(tr(0, 0, 33.4+dz), sc(KH), tr(0, 0, -33.4-dz))
def coat_at(a, z, dz=0, out=0.):  # the coat's face at the angle a (0: before), z on a standing body
    rx, ry = lerp(BODY, z); k = np.clip((WAIST-2-z)/19, 0, 1)**1.15; f = ridge(a*9/(2*math.pi)+.22*math.sin(a*2)+.1)*1.05*k
    return (float((rx+f+out)*math.sin(a)), float(-(ry+f*.9+out)*math.cos(a)), float(z+dz))
def hem(W=WAIST): return lambda V: np.stack([np.zeros(len(V))]*3+[ramp(-V[:, 2], -W*.95, -.5)], 1)
def shade(k): return lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., k)[:, None]
def coat(z0=2.4, dz=0, sit=False):
    top = 33.4; lo = 19.5 if sit else z0; n = 26; m = 72
    def f(r, c):
        z = top-r*(top-lo); o = math.radians(2+15*float(np.clip((WAIST-z)/20, 0, 1))); a = o+(2*math.pi-2*o)*(1-c); return coat_at(a, z, dz)
    p = C.Panel(n, m, f)
    with ext(tint=RO): C.sew(p, p.V, thick=.35, rows=(0, n-2), part=None if sit else hem(), shade=shade(.3))
    with ext(tint=TR):
        if not sit: C.sew(p, p.V, thick=.4, proud=.14, rows=(n-2, n-1), part=hem())
        for c in ((0, 1), (m-2, m-1)): C.sew(p, p.V, thick=.4, proud=.14, rows=(0, n-1), cols=c, part=None if sit else hem())
def stole(z0, dz=0, sit=False):  # two bands from the neck, one each side of the coat's opening
    for s in (-1, 1):
        n = 16
        def f(r, c, s=s):
            z = 33.2-r*(33.2-z0); rx = lerp(BODY, z)[0]; a = s*(.42+.16*math.sin(min(1, r*2)*math.pi/2)*(4/rx))-(c-.5)*2.0/rx; x, y, h = coat_at(a, z, dz, .42); return (x, y, h)
        p = C.Panel(n, 4, f)
        with ext(tint=SA): C.sew(p, p.V, thick=.25, rows=(0, n-3), part=None if sit else hem())
        with ext(tint=TR): C.sew(p, p.V, thick=.3, proud=.1, rows=(n-3, n-1), part=None if sit else hem())
def arm(s, S, E, W, dz=0, pen=False):
    S, E, W = (np.array(q, float) for q in (S, E, W)); BACK[0] = (0, 0, 1) if W[2] > 21.5 else (s, 0, 0); d = (W-E)/np.linalg.norm(W-E); path = [np.array(q) for q in cat([tuple(S), tuple(E), tuple(W)], 7)]; n = len(path)
    w = lambda V: ramp(np.linalg.norm(V-S, axis=1), .6, 3.2)
    part = (lambda V: np.stack([0*w(V), w(V), 0*w(V), .9*ramp(np.linalg.norm(V-S, axis=1), 4, 12)*pen], 1)) if s < 0 else (lambda V: np.stack([0*w(V), 0*w(V), w(V), 0*w(V)], 1))
    t = np.linspace(0, 1, n); rad = np.interp(t, [0, .2, .48, .56, .8, 1], [1.95, 2.3, 1.75, 1.95, 1.85, 2.5]); flip = lambda q: (q[0], -q[1], q[2])
    def tube_(i0, i1, g, tint):
        with ext(tint=tint):
            b = CUR[0]; k = len(b.p); sweep('cloth', [flip(q) for q in path[i0:i1]], circ(1, 14), None, '#ffffff', rad=[r+g for r in rad[i0:i1]], jit=0); b.p[k:] = [part(V) for V in b.v[k:]]
    tube_(0, n-1, 0, RO); tube_(n-3, n, .16, TR)
    with ext(part=(0, 1, 0, .9*pen) if s < 0 else (0, 0, 1, 0)), kind(SKIN): my_hand(W+d*1.4, d, (-s, 0, .25) if abs(d[2]) < .7 else (0, -1, 0), .9, '#e8c3a4', pen=pen)
    if pen:
        with ext(part=(0, 1, 0, 1)): P.feather(P.hand_at(W+d*1.4, d, (-s, 0, .25)))
def capelet(dz=0, sit=False):  # short, cut to a point behind and over each arm
    n, m = 14, 72; gap = math.radians(13)
    def f(r, c):
        a = gap+(2*math.pi-2*gap)*(1-c); q = math.sin(min(1, r*1.75)*math.pi/2); drop = max(0, (r-.3)/.7); L = 6.2+1.9*max(0, -math.cos(a))**3+.9*abs(math.sin(a))**4
        fr = max(0, math.cos(a))**.5*sit; L -= 3.0*fr  # seated, the arms reach forward: the front is cut higher and lies on them
        w = ridge(a*7/(2*math.pi)+.3)*.5*drop; over = abs(math.sin(a))**1.6; x = (2.6+4.85*q+1.05*drop+w+(1.15*q**3+(.75+.8*sit)*drop)*over)*math.sin(a); y = -(2.45+2.35*q+1.05*drop+w+(.35*q**3+1.0*drop+(.7*q**3+1.9*drop)*fr)*abs(math.sin(2*a)))*math.cos(a)+.1  # it clears the sleeves under it
        return (x, y, 34.0-1.9*q**2-drop*L+dz)
    p = C.Panel(n, m, f)
    def lift(V): x = np.abs(V[:, 0]); w = .72*ramp(x, 5.0, 9.6); z = 0*w; return np.stack([z, np.where(V[:, 0] < 0, w, 0), np.where(V[:, 0] > 0, w, 0), z], 1)
    with ext(tint=MA): C.sew(p, p.V, thick=.35, rows=(0, n-2), cols=(1, m-2), part=lift, shade=shade(.3))
    with ext(tint=TR):
        C.sew(p, p.V, thick=.4, proud=.13, rows=(n-2, n-1), part=lift)
        for c in ((0, 1), (m-2, m-1)): C.sew(p, p.V, thick=.4, proud=.13, rows=(0, n-2), cols=c, part=lift)
    # the cog on its back, one flat clean shape
    with at(tr(0, -6.4, 28.6+dz), rot('x', .2)): G = gear(1.75, 10, .22); ring('metal', G, [(a*.6, b*.6) for a, b in gear(1.75, 10, 0)], -.2, .25, GOLD)
    with at(tr(0, 4.0, 32.3+dz)): prism('metal', [(0, -1.05), (.85, 0), (0, 1.05), (-.85, 0)], -.3, .35, .12, GOLD)
HZ = 38.0  # the head's middle
def globe(dz=0):  # black glass for a face, the storm of its model behind it (kit.STORM)
    with ext(part=(1, 0, 0, 0)):
        with ext(e=STORM): lathe('smooth', [(max(.02, 2.75*math.sin(a)), 3.2-3.2*math.cos(a)) for a in np.linspace(0, math.pi, 25)], 36, (0, -.3, HZ-3.3+dz), '#ffffff', jit=0)
def hood(dz=0):
    Q = np.array((0, .4, HZ+.1+dz)); B = np.array((0, .93, -.36)); B /= np.linalg.norm(B); Rr = np.array((3.45, 4.0, 3.95))
    def rim(a): c = math.cos(a); return np.array(((2.95*math.sin(a)*(1+.12*max(0, -c))), -2.75-.75*max(0, c)**2+.5*max(0, -c), 3.2*c if c > 0 else 4.4*c))
    def hang(r, c):
        a = 2*math.pi*c; u0 = rim(a); l = np.linalg.norm(u0); u = P.dirs(u0/l, B, r*.995); s = min(1, r*4); peak = max(0, u.dot((0, .86, .5)))**5
        return Q+u*(l*(1-s)+Rr*s)+np.array((0, 1.5, -.3))*peak+u*.22*math.sin(5*a)*math.sin(math.pi*r)**2
    q = C.Panel(18, 48, hang, True); part = lambda V: np.stack([ramp(V[:, 2], 33.6+dz, 36+dz), *[np.zeros(len(V))]*3], 1)
    with ext(tint=MA): C.sew(q, q.V, thick=.4, rows=(2, None), part=part, shade=shade(.2))
    with ext(tint=TR): C.sew(q, q.V, thick=.5, proud=.14, rows=(0, 2), part=part, shade=shade(.35))
    with ext(tint=MA): sweep('cloth', [(3.35*math.sin(a), 2.9*math.cos(a)-.2, 33.9+.55*-math.cos(a)+dz) for a in np.linspace(0, 2*math.pi, 29)[:-1]], [(.75*math.cos(t), 1.0*math.sin(t)) for t in np.linspace(0, 2*math.pi, 9)[:-1]], None, '#ffffff', closed=True, jit=0)
def belt(dz=0):
    rx, ry = lerp(BODY, WAIST); sweep('leather', [((rx+.35)*math.sin(a), (ry+.35)*math.cos(a), WAIST+dz) for a in np.linspace(0, 2*math.pi, 33)[:-1]], [(-.3, -.75), (.3, -.75), (.3, .75), (-.3, .75)], (0, 0, 1), '#4a2f1e', closed=True, jit=0)
    with at(tr(0, ry+.75, WAIST+dz)): ring('metal', [(-1, -.95), (1, -.95), (1, .95), (-1, .95), (-1, -.95)], [(-.55, -.5), (.55, -.5), (.55, .5), (-.55, .5), (-.55, -.5)], -.2, .25, GOLD)
def boot(K, F, part, col='#2b2024'):  # a leg from the knee to the ground
    def f(X): return smin(cap(X, K, (F[0], F[1], 1.6), 1.55, 1.2), smin(ell(X, (F[0], F[1]-1.0, .8), (1.25, 2.3, .9)), ell(X, (F[0], F[1], 1.0), (1.2, 1.25, 1.2)), .4), .5)
    lo = np.minimum(K, (F[0], F[1], 0))-2.6; hi = np.maximum(K, (F[0], F[1], 0))+2.6; sdf('smooth', f, lo, hi, .4, col, part=part, ratio=.45)
def ranks(dz=0):
    with ext(rank=2):  # a plate on each shoulder, a chain across the chest
        for s, i in ((-1, 1), (1, 2)):
            part = [0, 0, 0, 0]; part[i] = .5
            with at(tr(s*7.35, 0, 31.0+dz), rot('y', s*.8), sc(1.12, 1.3, 1.08)), ext(part=tuple(part)): lathe('metal', [(2.55, 0), (2.7, .3), (2.3, 1.1), (1.4, 1.85), (.05, 2.15)], 20, (0, 0, 0), GOLD, jit=0)
        P.chain([(-3.8, 4.8, 31+dz), (0, 5.7, 28.8+dz), (3.8, 4.8, 31+dz)], .3, GOLD, 8)
def halo(dz=0):
    with ext(rank=3), at(tr(0, -4.6, HZ+1.2+dz)), ext(part=(1, 0, 0, 0)):  # a thin halo and its rays
        sweep('metal', [(6.1*math.cos(a), 0, 6.1*math.sin(a)) for a in np.linspace(0, 2*math.pi, 41)[:-1]], circ(.3, 6), None, GOLD, closed=True, jit=0)
        for i in range(12):
            l = 2.6 if i % 2 else 1.3
            with at(rot('y', -math.pi*2*i/12)): lathe('metal', [(.38, 0), (.02, l)], 6, (0, 0, 6.2), GOLD, jit=0)
def scribe():
    with broad():
        for s in (-1, 1): boot((s*2.0, .2, 14), (s*2.25, .2-.5*s, 0), hem())
        ranks()
    scribe_body()
    with larger(): halo()
def scribe_body():
    with broad():
        coat(); belt(); stole(9.5); capelet()
        for s in (-1, 1): arm(s, (s*5.4, .2, 30.9), (s*7.4, .9, 25.2), (s*6.7, -2.6, 20.3))
    with larger(): globe(); hood()
def adept():  # the helper: the same coat at its size, plain, a scroll case across its back
    with at(sc(.7)):
        for s in (-1, 1): boot((s*2.0, .2, 14), (s*2.25, .2-.5*s, 0), None)
        scribe_body()
        with at(tr(0, -7.0, 28), rot('y', .9)): cyl('leather', (0, 0, 0), 1.25, 11, 14, .3, '#6b4128', jit=0); [cyl('metal', (0, 0, z), 1.45, .9, 14, .15, GOLD, jit=0) for z in (-5.2, 0, 5.2)]
def scribe_sit():
    dz = -3.6
    with broad():
        for s in (-1, 1): boot((s*2.3, -7.6, 13.2), (s*2.5, -7.9, 0), None)
        def lap(X): A = [np.abs(X[0]), X[1], X[2]]; return smin(smin(cap(A, (2.1, .6, 14.6), (2.7, -8.2, 14), 2.8, 2.3), ell(X, (0, .3, 16), (4.7, 3.9, 3.4)), 1.2), cap(A, (2.4, -8.3, 13.6), (2.6, -8.8, 8.6), 1.9, 1.75), .8)
        with ext(tint=RO): sdf('cloth', lap, (-6, -12, 6), (6, 5, 20), .45, colf=P.white, ratio=.4)
        n = 14; m = 40  # the coat's tails, over the stool and down behind it
        def tail(r, c):
            a = math.radians(78+204*(1-c)); z = 17.5-r*15.6; k = r**.8; w = ridge(a*9/(2*math.pi)+.3)*.8*k; return ((4.8+3.4*k+w)*math.sin(a), -(4.0+3.0*k+w)*math.cos(a), z)
        p = C.Panel(n, m, tail)
        with ext(tint=RO): C.sew(p, p.V, thick=.35, rows=(0, n-2), shade=shade(.3))
        with ext(tint=TR): C.sew(p, p.V, thick=.4, proud=.14, rows=(n-2, n-1))
        coat(dz=dz, sit=True); belt(dz); stole(20.5, dz, True); capelet(dz, True); ranks(dz)
        for s in (-1, 1): arm(s, (s*5.4, .2, 30.9+dz), (s*7.3, -3.2, 22.7), (s*3.3, -9.6, 22.3), pen=s < 0)
    with larger(dz): globe(dz); hood(dz); halo(dz)
    box('wood', -3.6, 3.6, -3.4, 3.4, 10.8, 12, OAK, .4); [box('wood', s*2.6-.6, s*2.6+.6, t*2.4-.6, t*2.4+.6, 0, 11, DARK, .2) for s in (-1, 1) for t in (-1, 1)]
if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]
    for n, f, tris in (('scribe', scribe, (14000, 2200)), ('scribe_sit', scribe_sit, (15000, 2200)), ('adept', adept, (9000, 1400))): model(n, f, tris, None, figure=True)
    write(out)
