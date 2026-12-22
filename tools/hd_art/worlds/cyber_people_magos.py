# Neon Grid's master: a suited fixer seated on the throne, a magenta tie, a long overcoat that hangs in folds over
# the chair's arms. Its seat at z 12, its back at v -7, as the shared master's. Fields in Blender's axes, front -y.
from cyber_people_magos_rig import *
import functools
def mx(a): return functools.reduce(np.maximum, a)
from figures import GROUND
import cloth as C

SUIT, COAT, EDGE, SHIRT, GLOVE = '#3c3e52', '#5e6078', '#8d91aa', '#dfe2ee', '#23232d'

def trunk(X):
    x, y, z = X; A = np.abs(x)
    q = smin(ell(X, (0, -.2, 26.4), (7.4, 4.8, 7.2)), cap([A, y, z], (2, .2, 30.6), (8.2, .2, 29.2), 2.9), 2)
    q = smin(q, ell(X, (0, 0, 18.6), (6.4, 4.6, 5.6)), 2)
    q = q - .28*np.sin(z*2.7+1.6*np.sin(x*.7))*g(z, 19.6, 2.4)  # creased at the sitting waist
    return smax(q, 14-z, .5)

def legs():
    def f(X):
        x, y, z = X; A = np.abs(x); Y = [A, y, z]
        q = smin(cap(Y, (3.4, -.4, 15), (5.4, -10.6, 15), 3.5, 2.8), cap(Y, (5.4, -10.8, 14.6), (5.8, -11.4, 3), 2.7, 2.0), .6)
        q = smin(q, ell(Y, (0, 0, 15), (6.2, 4.4, 3)), 1.5)
        q = q - .26*np.sin((y+z*1.2)*2.2)*g(y, -9.6, 2.2)*g(z, 13.4, 3)  # the knees
        q = q - .3*np.sin(z*3+A)*g(z, 4.6, 1.8)  # heaped on the shoes
        return q - .22*np.sin((y-A*1.4)*2.4)*g(y, -2.4, 2)
    sdf('cloth', f, (-10, -15, 1.5), (10, 6, 20), .4, SUIT, ratio=.09)
    for s in (-1, 1):
        x = s*5.9
        up = lambda X: smax(cap(X, (x, -11.2, 2.2), (x, -14.6, 1.6), 2.2, 1.6), .8-X[2], .2)
        sdf('leather', up, (x-3.2, -17, .3), (x+3.2, -8, 5), .26, '#1c1c26', ratio=.12)
        box('smooth', x-2.1, x+2.1, 9.2, 16.2, 0, .9, BLK, .4)

def suit():
    def shade(P):  # the shirt in the jacket's opening
        v = (np.abs(P[:, 0]) < (P[:, 2]-22.4)*.34) & (P[:, 1] < -1)
        return np.where(v[:, None], hexc(SHIRT), hexc(SUIT))
    sdf('cloth', trunk, (-12, -7, 13), (12, 7, 35), .34, colf=shade, ratio=.1)
    edge = lambda X: (X[2]-22.4)*.34
    def lapel(X):
        x, y, z = X; A = np.abs(x); wide = 1.7+.9*g(z, 29.6, 2.2)-1.1*g(z, 30.6, .45)  # its notch
        return mx([edge(X)-A, A-edge(X)-wide, 21.6-z, z-32.6, y+.5])
    sdf('cloth', strip(trunk, lapel, .75, .7), (-8, -7, 21), (8, 0, 34), .22, '#1d1e29', ratio=.2)
    zs = (31.2, 29.8, 28.0, 26.0, 24.0, 22.6); ws = (.75, .6, .95, 1.3, 1.45, .2)
    vs = [front(trunk, 0, z)+.45 for z in zs]
    V = [(s*w, v+d, z) for z, w, v in zip(zs, ws, vs) for s, d in ((-1, 0), (0, .25), (1, 0))]
    for i in range(len(zs)-1):
        for j in range(2):
            a = i*3+j; quad('smooth', [V[a+3], V[a+4], V[a+1], V[a]], col=PINK, two=True)
    with at(tr(0, vs[0]+.2, 31.3)): box('smooth', -.95, .95, -.5, .5, -.7, .7, '#e0247a', .35)
    box('metal', -1.1, 1.1, vs[3], vs[3]+.6, 25.6, 25.95, '#c8ccdc', .1)
    for s in (-1, 1):  # the shirt's collar
        v = front(trunk, s*1.4, 31.6)
        tube('cloth', [(s*.5, vs[0]+.1, 31.6), (s*2.3, v+.2, 30.9), (s*2.6, v-.8, 32.6)], .42, 6, SHIRT, 3)
    v = front(trunk, 4.6, 27.4)
    box('smooth', 3.6, 5.7, v+.5, v+1.0, 27.0, 28.0, CYAN, .15); lit(3.9, 4.6, v+1.0, v+1.15, 27.2, 27.8, WHITE, .4)

def coat():
    def body(X):
        x, y, z = X; A = np.abs(x)
        open_ = 3.6+(z-22)*.38
        return mx([np.where(y < .5, open_-A, -1.), 16.5-z, z-33.2])
    sdf('cloth', strip(trunk, body, 1.25, .8), (-13, -8, 16), (13, 8, 36), .34, COAT, ratio=.1)
    for s in (-1, 1):  # the coat's turned front, its edge and two buttons
        P = [(s*(3.6+(z-22)*.38), front(trunk, s*(3.6+(z-22)*.38), z)+1.25, z) for z in (17.4, 20, 23, 26, 29, 31.6)]
        tube('cloth', P, .55, 8, EDGE, 4)
        for z in (19.6, 22.4):
            x = s*(3.6+(z-22)*.38+1.3); cyl('metal', (x, front(trunk, x, z)+1.5, z), .55, .5, 10, .12, BLK, 'v')
        S, E, W = np.array((s*9.0, .2, 29.4)), np.array((s*13.4, 2.4, 21.8)), np.array((s*12.7, -9.6, 20.9))
        f, lo, hi = sleeve(S, E, W, (3.4, 2.7, 2.1)); sdf('cloth', f, lo-1, hi+1, .36, COAT, ratio=.09)
        d = (W-E)/np.linalg.norm(W-E); uv = lambda p: (p[0], -p[1], p[2])
        tube('cloth', [uv(W-d*1.7), uv(W-d*.1)], 2.35, 14, EDGE, 1, smooth=False)
        tube('cloth', [uv(W-d*.6), uv(W+d*.6)], 1.45, 12, SHIRT, 1, smooth=False)
        hand(W+d*.5, d+np.array((0, 0, -.12)), (-s, 0, .15), .75, GLOVE, GLOVE)
    def collar(X):
        x, y, z = X; r = np.sqrt((x/1.35)**2+(y-.4)**2); top = 33.6+1.7*ramp(y, -1.5, 3.5)
        return mx([np.abs(r-3.9-(z-32)*.4)-.34, 31-z, z-top, -(y+1.8)])
    sdf('cloth', collar, (-9, -3, 30), (9, 8, 37), .26, EDGE, ratio=.14)

def skirts():
    chair = [C.solid(lambda X: mx([np.abs(np.abs(X[0])-13.6)-2.3, np.abs(X[1]-1.6)-7, np.abs(X[2]-14)-4]), (-18, -8, 8), (18, 11, 20), .7),
             C.solid(lambda X: mx([np.abs(X[0])-12, np.abs(X[1])-8, np.abs(X[2]-6)-6.4]), (-14, -10, -1), (14, 10, 14), .8),
             C.solid(lambda X: np.minimum(trunk(X)-1.2, cap([np.abs(X[0]), X[1], X[2]], (3.4, -.4, 15), (5.4, -10.6, 15), 3.6, 2.9)), (-12, -15, 8), (12, 8, 34), .6), GROUND]
    for s in (-1, 1):
        def t(r, c, s=s):  # from beside the belly round to the middle of the back
            a = s*(.62+(math.pi-.64)*c); q = 1+.06*math.sin(c*19)*r
            return ((7.7+15*r)*math.sin(a)*q, (-5.6-13*r)*math.cos(a)*q if math.cos(a) > 0 else -(5.6+1.6*r)*math.cos(a), 18.2+2.4*r)
        p = C.Panel(28, 30, t)
        U = C.fall(p, lambda i, j: float(i == 0), chair, 80, gap=.35, stiff=1.6)
        sew_ = dict(thick=.55, shade=lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., .5)[:, None])
        C.sew(p, U, col=COAT, inside=6, **sew_)
        C.sew(p, U, col=EDGE, rows=(p.n-3, p.n-1), proud=.2, thick=.35)
        C.sew(p, U, col=EDGE, cols=(0, 1), proud=.2, thick=.35)

def magos():
    with at(tr(0, 1, 0)):
        legs(); suit(); coat(); skirts()
        screen_head()
    rig()
