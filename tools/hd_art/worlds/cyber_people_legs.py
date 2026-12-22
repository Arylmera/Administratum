# Neon Grid's netrunner, from the hips down (cargo trousers bunched on heavy sneakers, lit soles), its arms, and the
# two figures: standing, and seated on a stool at the desk, its hands on the keys.
from cyber_people_runner import *

TROUSER, SHOE = '#5a5c70', '#c6c8d8'

def legs(P, dz_z, part):
    """P: per side (hip, knee, ankle) in Blender's axes, left then right"""
    hips = P[0][0][2]
    def f(X):
        q = ell(X, (0, P[0][0][1], hips), (4.9, 3.4, 2.7))
        for H, K, A in P:
            H, K, A = map(np.array, (H, K, A))
            o = smin(cap(X, H, K, 2.55, 2.1), cap(X, K, A, 2.1, 1.8), .5)
            ax = (A-H)/np.linalg.norm(A-H); a = sum((X[i]-K[i])*ax[i] for i in range(3)); o = o - .28*np.sin(a*3.1+X[0]*1.3)*g(a, 0, 1.8)  # the knee
            u = (A-K)/np.linalg.norm(A-K); b = sum((X[i]-A[i])*u[i] for i in range(3)); o = o - .42*np.sin(b*3.6+X[1])*g(b, -1.3, 1.5)  # heaped on the shoe
            th = sum((X[i]-H[i])*ax[i] for i in range(3)); o = o - .2*np.sin((th-X[0]*np.sign(H[0]))*2.6)*g(th, 2.6, 1.6)  # drawn from the crotch
            q = smin(q, o, .8)
        return q
    pts = np.array([p for leg in P for p in leg])
    sdf('cloth', f, pts.min(0)-4, pts.max(0)+4, .38, TROUSER, part=part, ratio=.1)

def pocket(s, c, tilt, part):  # a cargo pocket on the thigh's outer side, its flap
    with at(tr(s*c[0], c[1], c[2]), rot('x', tilt)), ext(part=part):
        box('cloth', -.3, .3, -1.9, 1.9, -2.2, 1.4, '#5a5c70', .25)
        box('cloth', -.45, .45, -2.0, 2.0, .6, 1.6, '#474859', .2)

def shoe(x, y, part):  # y: the ankle's, in Blender's axes; toes forward (-y)
    with ext(part=part):
        def up(X): return smax(smin(cap(X, (x, y+.3, 2.3), (x, y-2.5, 1.55), 1.85, 1.5), cap(X, (x, y+.2, 2.3), (x, y+.3, 3.7), 1.7, 1.65), .6), .9-X[2], .2)
        sdf('leather', up, (x-3, y-5, .5), (x+3, y+3, 6), .24, '#2a2a36', ratio=.14)
        def sole(X): return smax(cap([X[0], X[1], 0*X[2]+.6], (x, y+.6, .6), (x, y-2.6, .6), 2.1, 1.9), np.abs(X[2]-.68)-.62, .25)
        sdf('smooth', sole, (x-3, y-5.5, -.2), (x+3, y+3.5, 1.8), .24, SHOE, ratio=.12)
        with ext(tint=3/4, e=.22):
            sdf('smooth', lambda X: smax(cap([X[0], X[1], 0*X[2]+.6], (x, y+.6, .6), (x, y-2.6, .6), 2.32, 2.12), np.abs(X[2]-.62)-.24, .08), (x-3, y-5.5, .1), (x+3, y+3.5, 1.2), .2, '#ffffff', ratio=.1)
        for k in range(3): tube('smooth', [(x-.9, -(y-1.0-k*.62), 3.35-k*.34), (x+.9, -(y-1.0-k*.62), 3.35-k*.34)], .17, 4, LITE, smooth=False)
        with ext(tint=3/4, e=.34): box('smooth', x-.7, x+.7, -(y+2.15), -(y+1.75), 1.9, 3.5, '#ffffff', .1)

def scribe():
    def part(P): o = np.zeros((len(P), 4)); o[:, 3] = .8*ramp(-P[:, 2], -18, -4); return o
    legs([((s*2.4, .1, 19.6), (s*2.9, -.3, 11.2), (s*3.15, .3, 3.3)) for s in (-1, 1)], 0, part)
    for s in (-1, 1):
        pocket(s, (4.6, .2, 14.2), 0, (0, 0, 0, .33))
        shoe(s*3.2, .2, (0, 0, 0, .8))
    upper(); ranks()
    for s in (-1, 1): arm((s*5.7, .4, 29.0), (s*8.3, 1.5, 23.4), (s*7.9, -.9, 17.6), 1., s)

def scribe_sit():
    dz = -2.5; still = (0, 0, 0, 0)
    P = [((s*2.6, .2, 15.4), (s*3.7, -8.4, 15.0), (s*3.8, -8.9, 3.3)) for s in (-1, 1)]
    legs(P, 0, None)
    for s in (-1, 1):
        box('cloth', s*5.45-.28, s*5.45+.28, 2.6, 6.2, 13.7, 16.0, '#5a5c70', .22); box('cloth', s*5.55-.3, s*5.55+.3, 2.5, 6.3, 15.4, 16.3, '#474859', .18)  # its cargo pockets, along the thighs
        shoe(s*3.8, -8.9, still)
    with at(tr(0, 0, dz)):
        upper(dz); ranks(False)
    # the coat's skirts laid either side of the stool
    for s in (-1, 1):
        def t(r, c, s=s):
            a = s*(math.pi-.3-1.25*c); R_ = 5.4+2.6*r
            return (R_*math.sin(a), -R_*.85*math.cos(a)+1.4*r, 19.6-r*11)
        p = C.Panel(18, 18, t)
        under = C.solid(lambda X: np.minimum(ell(X, (0, .4, 16), (5.2, 4, 3.4)), cap(X, (0, .8, 1), (0, .8, 12.4), 4.6)), (-7, -6, 0), (7, 7, 21), .6)
        U = C.fall(p, lambda i, j: float(i == 0), [under], 36)
        with ext(rank=3, tint=1/4): C.sew(p, U, thick=.4, shade=lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., .4)[:, None])
        with ext(rank=3, tint=3/4, e=.3): C.sew(p, U, rows=(p.n-3, p.n-1), proud=.2, thick=.3, mat='smooth')
    for s in (-1, 1):
        S = (s*5.7, .4, 29.0+dz)
        arm(S, (s*7.6, -2.6, 21.4), (s*3.7, -11.6, 21.0), 0., s, 0, .55)
    lathe('metal', [(3.6, 0), (3.9, .5), (1.2, 1.1), (.9, 9.8), (1.6, 10.8), (.9, 11.4)], 18, (0, -.6, 0), MID)
    lathe('leather', [(.6, 11.2), (4.7, 11.4), (5.1, 12.2), (4.8, 13.1), (.1, 13.3)], 20, (0, -.6, 0), '#24242e')
    with ext(e=.3): lathe('smooth', [(2.0, 0), (2.25, .18), (2.0, .36)], 18, (0, -.6, 5), PINK)
