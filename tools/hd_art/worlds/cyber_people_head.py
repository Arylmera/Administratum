# Neon Grid's netrunner, the head: a young face, a visor of black glass with a storm in it (the model's colour), a
# respirator over mouth and chin, locks of hair, and the hood: cloth let fall over it onto the back (cloth.py).
from cyber_people_parts import *
import cloth as C
from figures import dirs

HZ = 36.4  # the head's middle, standing; its chin at HZ-4.3
HEAD = (1, 0, 0, 0)

def face():
    z = HZ-4.5
    def f(X):
        Y = [np.abs(X[0]), X[1], X[2]-z]
        q = smin(ell(Y, (0, .4, 5.2), (2.75, 3.15, 3.4)), ell(Y, (0, -1, 2.3), (1.85, 1.9, 2.4)), 1)
        q = smin(q, cap(Y, (.3, -2.55, 5.55), (1.7, -2.1, 5.45), .36, .3), .4)
        q = smin(q, cap(Y, (0, -2.6, 4.6), (0, -2.95, 3.5), .26, .38), .3)
        q = smin(q, cap(Y, (1.3, -1.9, 3.7), (2.1, -.8, 4.0), .45, .4), .5)
        return smin(q, cap(Y, (0, .7, 2), (0, .9, -2.4), 1.7), .6)
    with ext(part=HEAD): sdf('smooth', f, (-3.4, -4.4, z-1.6), (3.4, 4.2, z+9), .2, SKIN, ratio=.13)
    with ext(part=HEAD):
        def arc(v, zz, w, n=9, sag=0.): return [(w*math.sin(a), v*math.cos(a)**.6 if abs(a) < 1.5 else .2, zz-sag*math.cos(a)) for a in np.linspace(-1.45, 1.45, n)]
        # the visor: a band of glass round the eyes, its frame above and below
        with ext(e=STORM): sweep('smooth', arc(3.45, HZ-.15, 3.0, 15), [(-.2, -.78), (.14, -.7), (.24, 0), (.14, .7), (-.2, .78)], (0, 0, 1), '#ffffff', jit=0)
        for dz in (-.95, .95): tube('metal', arc(3.6, HZ-.15+dz, 3.08, 11), .2, 6, LITE, 2)
        for s in (-1, 1): box('metal', s*2.9-.45, s*2.9+.45, .1, 1.5, HZ-1.1, HZ+.8, DARK, .3)
        # the respirator: a shell over nose's tip, mouth and chin, two filters, a row of lights
        def m(X):
            Y = [np.abs(X[0]), X[1], X[2]]
            o = smin(ell(Y, (0, -2.15, HZ-2.7), (1.95, 1.75, 1.55)), cap(Y, (1.1, -2.6, HZ-2.6), (2.55, -.9, HZ-2.1), .75, .5), .6)
            return smax(o, X[2]-(HZ-1.5-.25*np.abs(X[0])), .2)
        sdf('smooth', m, (-3.4, -4.6, HZ-4.8), (3.4, .2, HZ-.8), .2, '#2a2a36', ratio=.14)
        for s in (-1, 1):
            with at(tr(s*1.55, 3.45, HZ-2.95), rot('z', -s*.45)):
                cyl('metal', (0, 0, 0), .72, .7, 10, .15, MID, 'v'); cyl('metal', (0, .42, 0), .4, .16, 8, 0, BLK, 'v')
        with ext(tint=3/4, e=.4):
            for k in range(-2, 3): box('smooth', k*.42-.13, k*.42+.13, 3.75, 4.05, HZ-2.3, HZ-2.02, '#ffffff', 0)
        # hair: locks falling from under the hood across the brow
        for k, (u, l, sw) in enumerate(((-2.1, 2.2, -.5), (-1.25, 1.5, -.2), (-.4, 1.9, .35), (.5, 1.3, .5), (1.3, 1.8, .4), (2.15, 2.6, .6))):
            tube('leather', [(u*.55, 1.6, HZ+4.0), (u*.95, 3.25, HZ+3.0), (u+sw*.5, 3.5-abs(u)*.3, HZ+2.9-l*.6), (u+sw, 3.4-abs(u)*.4, HZ+2.9-l)], .34, 5, '#2a1c2e' if k % 2 else '#3a2740', 3)

def hood(trunk):
    Q = np.array((0, .5, HZ+.2)); B = np.array((0, .9, -.5)); B = B/np.linalg.norm(B)
    def rim(a): return np.array((4.3*math.sin(a), -2.9-1.3*max(0, math.cos(a))**2, 4.75*math.cos(a)-.3))
    def hang(r, c):
        a = 2*math.pi*c; u0 = rim(a); l = np.linalg.norm(u0); u = dirs(u0/l, B, r*.95); R_ = np.array((5.0, 5.6, 5.4)); s = min(1, r*4)
        return Q+u*(l*(1-s)+R_*s)*(1+.12*math.sin(math.pi*r)*(1+.2*math.sin(5*a)))
    def part(P): o = np.zeros((len(P), 4)); o[:, 0] = ramp(P[:, 2], HZ-4.6, HZ-1.5); return o
    q = C.Panel(16, 44, hang, True)
    head = C.solid(lambda X: np.minimum(ell(X, (0, .7, HZ), (3.9, 4.2, 4.6)), trunk(X)), (-8, -6, 26), (8, 8, HZ+6), .5)
    U = C.fall(q, lambda i, j: 1. if i == 0 else .75 if i == 1 else 0, [head], 36, stiff=1.6, gap=.3)
    with ext(tint=2/4): C.sew(q, U, part=part, shade=lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., .16)[:, None], thick=.45, rows=(2, None))
    with ext(tint=2/4):  # the nape closed: a fan over the last row's opening
        E_ = U[-1]; n = len(E_); F = [(k, (k+1) % n, n) for k in range(n)]; F += [t[::-1] for t in F]
        add('cloth', np.vstack([E_, E_.mean(0)]), F, [(0, 0)]*(3*len(F)), '#ffffff', 0, part)
    with ext(tint=2/4, part=HEAD): C.sew(q, U, rows=(0, 2), proud=.18, thick=.5, part=part)
    with ext(tint=3/4, e=.2, part=HEAD):  # a light down each side of the hood
        for side in (-1, 1):
            P = [(x*1.05, -y+.15, z) for x, y, z in U[0] if x*side > 2.6 and HZ-2.6 < z < HZ+3.2]
            if len(P) > 1: tube('smooth', sorted(P, key=lambda p: p[2]), .26, 5, '#ffffff', 1)
    return U
