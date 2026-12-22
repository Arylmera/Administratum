# Neon Grid's people: what the figures share. Fields (sdf) are in Blender's axes, the front is -y; box, tube and lathe in (u, v, z).
from cyber_kit import *
from figures import strip, front, white, ramp

SKIN = '#b88c70'
def g(x, c, w): return np.exp(-((x-c)/w)**2)  # a soft window: where a crease lies

def hand(Wr, d, side, curl=.9, glove='#22222c', tip=SKIN):
    """a hand in a fingerless glove from the wrist Wr along d, its thumb toward side"""
    Wr, d, side = (np.array(x, float) for x in (Wr, d, side)); d = d/np.linalg.norm(d); side = side-d*side.dot(d); side /= np.linalg.norm(side)
    up = np.cross(side, d); up = up*np.sign(round(up[2], 4) or 1); p = lambda a, b, c: Wr+d*a+side*b+up*c
    F = [(p(1.7, b, .1), p(2.8+l*.4, b*1.14, .15-.3*curl), p(3.1+l*.9-curl*.5, b*1.18, -.5-curl)) for b, l in ((-.95, .5), (-.33, .9), (.3, .95), (.92, .7))]
    T = (p(.7, .9, -.1), p(1.7, 1.8, -.35), p(2.6, 1.75, -.9))
    def f(X):
        L = [sum((X[i]-Wr[i])*b[i] for i in range(3)) for b in (d, side, up)]
        o = smin(ell(L, (.9, 0, 0), (1.6, 1.3, .66)), cap(X, p(-1.6, 0, 0), p(.2, 0, 0), .9, .95), .5)
        for a, b, c in F: o = smin(o, smin(cap(X, a, b, .38, .35), cap(X, b, c, .34, .28), .1), .12)
        return smin(o, smin(cap(X, T[0], T[1], .44, .38), cap(X, T[1], T[2], .36, .29), .1), .2)
    P = np.array([p(-1.8, 0, 0), *[q for t in F for q in t], *T])
    def col(V): a = (V-Wr) @ d; return np.where((a > 2.55)[:, None], hexc(tip), hexc(glove))
    sdf('smooth', f, P.min(0)-1.2, P.max(0)+1.2, .2, colf=col, ratio=.45)

def sleeve(S, E, Wr, r=(2.45, 1.95, 1.5)):
    """a hoodie's sleeve: full at the elbow, gathered into its cuff, creased where the arm bends -> its field"""
    S, E, Wr = (np.array(x, float) for x in (S, E, Wr)); u = E-S; w = Wr-E; lu, lw = np.linalg.norm(u), np.linalg.norm(w); u /= lu; w /= lw
    ax = u+w; ax /= np.linalg.norm(ax)
    def f(X):
        q = smin(cap(X, S, E, r[0], r[1]+.15), cap(X, E, Wr-w*.7, r[1]+.2, r[2]+.15), .7)
        a = sum((X[i]-E[i])*ax[i] for i in range(3)); c = sum((X[i]-E[i])*(u[i]-w[i]) for i in range(3))
        q = q - .3*np.sin(a*3.4+c*1.1)*g(a, 0, 1.9)  # the elbow's folds
        b = sum((X[i]-Wr[i])*w[i] for i in range(3))
        return smax(q - .22*np.sin(b*4.2+c)*g(b, -2.3, 1.1), b+.9, .2)  # gathered above the cuff, and ended under its ring
    lo = np.minimum(np.minimum(S, E), Wr)-3.4; hi = np.maximum(np.maximum(S, E), Wr)+3.4
    return f, lo, hi

def arm(S, E, Wr, weight, side, dz=0., curl=.9, cuff=3/4):
    """a sleeve, its cuff and its hand; weight: how far it goes with the walk's arm (part), dz: how far the whole upper body was moved"""
    S, E, Wr = (np.array(x, float) for x in (S, E, Wr)); i = 1 if side < 0 else 2
    def part(P):
        o = np.zeros((len(P), 4)); o[:, i] = weight*ramp(np.linalg.norm(P-S-(0, 0, dz), axis=1), 1, 5); return o
    f, lo, hi = sleeve(S, E, Wr); d = (Wr-E)/np.linalg.norm(Wr-E)
    with ext(tint=2/4): sdf('cloth', f, lo, hi, .34, colf=white, part=part, ratio=.09)
    q = [0, 0, 0, 0]; q[i] = weight
    with ext(part=tuple(q)):
        a, b = Wr-d*1.0, Wr+d*.1; uv = lambda x: (x[0], -x[1], x[2])
        with ext(tint=2/4): tube('cloth', [uv(a), uv(b)], 1.55, 12, '#b8b8c0', 1, smooth=False)
        with ext(tint=cuff, e=.2): tube('smooth', [uv(Wr-d*.62), uv(Wr-d*.3)], 1.88, 12, '#ffffff', 1, smooth=False)
        hand(Wr-d*.1, d, (-side, 0, .25), curl)
    return d
