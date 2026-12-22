# Arcane Tower's people: what they share. Blender's axes in a field (x = u, y = -v: the front is -y); tubes and lathes in (u, v, z).
import numpy as np
from kit import *
import cloth as C
from figures import RO, MA, TR, SA, shaded, onto, ramp, Seen, tailor, GROUND, sleeve, dark

SKIN, HAIR, LIP, WOOD = '#d8a684', '#5c3820', '#a8655a', '#4a2f1c'
GOLDEN, SILVER, BROWN = '#d8a83a', '#c4cad8', '#3a2517'
BRIGHT = '#e4e8f2'  # a silver star that the dark does not eat

def thin(p, V, rows, cols):  # a fallen panel with fewer corners: what is drawn need not be as fine as what was simulated
    ix = np.ix_(rows, cols); q = C.Panel(2, 2, lambda r, c: (0, 0, 0), p.closed); q.n, q.m, q.V = len(rows), len(cols), p.V[ix]; return q, V[ix]
def every(n, k): return sorted({*range(0, n, k), n-1})

def loop(P, r, col, mat='cloth', seg=4, n=2): tube(mat, P, r, seg, col, n)
def ball(c, r, col, mat='smooth', seg=10, k=6): lathe(mat, [(max(.01, r*math.sin(a)), -r*math.cos(a)) for a in np.linspace(0, math.pi, k)], seg, c, col, jit=0)

def head(z, old=False, col=SKIN, h=.19, ratio=.1):  # its chin at z, 7.6 px to its crown, looking south
    def f(X):
        Y = [np.abs(X[0]), X[1], X[2]-z]; q = smin(ell(Y, (0, .35, 4.6), (2.9, 3.05, 3.1)), ell(Y, (0, -.9, 2.4), (2.05, 2.0, 2.3)), 1.1)
        q = smin(q, ell(Y, (0, -1.95, .95), (.75, .65, .6)), .7)  # the chin
        q = smin(q, ell(Y, (1.5, -1.9, 3.0), (.95, .9, .8)), .9)  # the cheeks
        q = smin(q, cap(Y, (.25, -2.6, 4.75), (1.7, -2.25, 4.7), .34, .3), .5)  # the brow
        q = smax(q, -ell(Y, (1.12, -3.15, 4.05), (.72, .72, .46)), .3)  # the sockets
        q = smin(q, cap(Y, (0, -2.8, 4.35), (0, -3.55, 3.05), .22, .36), .3); q = smin(q, ell(Y, (.34, -3.2, 2.95), (.3, .3, .25)), .2)  # the nose, its wings
        e = ell(Y, (2.88, .55, 3.7), (.34, .68, .95)); e = smax(e, -ell(Y, (3.2, .4, 3.75), (.28, .36, .56)), .1); q = smin(q, e, .2)  # the ears
        return smin(q, cap(Y, (0, .55, 2.0), (0, .75, -2.2), 1.45, 1.6), .7)  # the neck
    def skin(P):
        a, y, hh = np.abs(P[:, 0]), P[:, 1], P[:, 2]-z; c = np.tile(hexc(col), (len(P), 1)); d = lambda cx, cy, cz, r: np.exp(-(((a-cx)/r)**2+((y-cy)/r)**2+((hh-cz)/r)**2))[:, None]
        c = c*(1-d(1.7, -2.4, 2.9, .9)*np.array((.02, .2, .18)))*(1-d(0, -3.6, 3.0, .6)*np.array((.02, .14, .12)))*(1-.2*d(1.1, -2.7, 4.1, .7))
        return c
    sdf('smooth', f, (-3.7, -4.4, z-2.4), (3.7, 4.2, z+8.2), h, col, colf=skin, ratio=ratio)
    for s in (-1, 1):  # the eyes: white, iris, pupil, a glint, lids, brows
        u = s*1.12; ball((u, 2.33, z+4.05), .5, '#e6e0d4', seg=10, k=7)
        for r, col_, v in ((.25, '#4a6a78' if old else '#4c3018', 2.82), (.12, '#14100e', 2.9)): cyl('smooth', (u*.985, v, z+4.04), r, .08, 9, 0, col_, 'v', jit=0)
        ball((u*.985-.09, 2.96, z+4.14), .045, '#ffffff', seg=5, k=4)
        loop([(u-s*.6, 2.66, z+4.14), (u-s*.25, 2.93, z+4.29), (u+s*.2, 2.92, z+4.27), (u+s*.6, 2.58, z+4.14)], .11, '#b8846a', 'smooth')  # the upper lid
        loop([(u-s*.56, 2.6, z+4.3), (u-s*.22, 2.86, z+4.47), (u+s*.2, 2.85, z+4.45), (u+s*.56, 2.52, z+4.28)], .17, col, 'smooth')  # the lid's fold: no white over the lashes
        loop([(u-s*.25, 2.91, z+4.31), (u+s*.22, 2.9, z+4.29)], .055, '#3a2416', 'smooth', 4)  # lashes
        loop([(u-s*.55, 2.68, z+3.92), (u, 2.84, z+3.7), (u+s*.55, 2.6, z+3.94)], .075, '#c8957a', 'smooth', 4)
        loop([(s*.35, 3.1, z+5.14), (s*1.05, 3.17, z+5.32), (s*1.9, 2.58, z+5.02)], .09, '#e8e4dc' if old else '#6e4628', 'smooth', 5)
    if not old:  # the lips, closed: one bow above, a softer one under
        loop([(-.68, 2.74, z+2.0), (-.28, 2.99, z+2.07), (0, 3.0, z+2.02), (.28, 2.99, z+2.07), (.68, 2.74, z+2.0)], .075, '#a8665a', 'smooth', 6)
        loop([(-.55, 2.78, z+1.93), (0, 2.99, z+1.85), (.55, 2.78, z+1.93)], .1, '#c08072', 'smooth', 6)

def lock(P, r, col, seg=4, n=2):  # a lock of hair: full at its root, to a point
    Q = cat([tuple(p) for p in P], n); sweep('cloth', Q, circ(r, seg), None, col, rad=[max(.12, 1-(i/(len(Q)-1))**2.2) for i in range(len(Q))], jit=.22)

def star(r, v=.3, col=GOLDEN, mat='metal', points=4, inner=.3):  # in the frame's (u, z), facing +v: built of triangles
    for i in range(points):
        a = math.pi/2+2*math.pi*i/points; b = math.pi/points; l = r if i != 2 or points != 4 else r*1.25
        prism(mat, [(l*math.cos(a), l*math.sin(a)), (r*inner*1.4*math.cos(a+b), r*inner*1.4*math.sin(a+b)), (0, 0), (r*inner*1.4*math.cos(a-b), r*inner*1.4*math.sin(a-b))], 0, v, 0, col)
    lathe(mat, [(r*.28, 0), (r*.2, v*.7), (.02, v*1.1)], 8, (0, v*.6, 0), col, 'v')

def hand(W, d, side, curl=1., col=SKIN):  # a hand from the wrist W along d, its thumb toward side (Blender's axes), about 400 triangles
    W, d, side = (np.array(x, float) for x in (W, d, side)); d = d/np.linalg.norm(d); side = side-d*side.dot(d); side /= np.linalg.norm(side); up = np.cross(side, d); up = up*np.sign(round(up[2], 4) or 1)
    p = lambda a, b, c: W+d*a+side*b+up*c; uvz = lambda q: (q[0], -q[1], q[2])
    def f(X):
        L = [sum((X[i]-W[i])*b[i] for i in range(3)) for b in (d, side, up)]; return smin(ell(L, (.95, 0, 0), (1.35, 1.12, .55)), cap(X, p(-1.8, 0, 0), p(.4, 0, 0), .7, .75), .6)
    P = np.array([p(-2.6, 0, 0), p(2.8, 0, 0), p(.9, 1.6, 0), p(.9, -1.6, 0)]); sdf('smooth', f, P.min(0)-.9, P.max(0)+.9, .22, col, ratio=.11)
    for b, l in ((-.8, .55), (-.27, .9), (.27, 1.0), (.8, .75)):
        Q = [p(1.6, b, .06), p(2.55+l*.35, b*1.1, .1-.28*curl), p(2.85+l*.75-curl*.45, b*1.13, -.45-.9*curl)]
        lock_(Q, .31, col, uvz); ball(uvz(Q[-1]), .2, col, seg=6, k=4)
    T = [p(.5, .75, -.1), p(1.45, 1.55, -.3), p(2.3, 1.55, -.75)]; lock_(T, .38, col, uvz); ball(uvz(T[-1]), .23, col, seg=6, k=4)
def lock_(Q, r, col, uvz):  # a finger: a tapered tube
    P = cat([uvz(q) for q in Q], 2); sweep('smooth', P, circ(r, 5), None, col, rad=[1.08-.42*i/(len(P)-1) for i in range(len(P))])
