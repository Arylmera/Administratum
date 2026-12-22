# Vault 111's people: what they share. Fields (sdf) are in Blender's axes, the front is -y; box, tube and lathe in (u, v, z).
import functools
from vault_kit import *
from figures import strip, front, white, ramp

SKIN, LIP, HAIR, HAIR2 = '#c49070', '#a4625a', '#4a2e1c', '#63422a'
SUIT, SUITD, BOOT = '#ffffff', '#c4c4cc', '#3a2c22'
STILL = (0, 0, 0, 0)
def g(x, c, w): return np.exp(-((x-c)/w)**2)  # a soft window: where a crease lies
def mx(a): return functools.reduce(np.maximum, a)
def uv(x): return (x[0], -x[1], x[2])

def rbox(C, A, B, half, r=.25):
    """a rounded box's field at C, its axes A (long), B (thin, outward) and their cross; -> (field, lo, hi)"""
    C, A, B = (np.array(x, float) for x in (C, A, B)); A /= np.linalg.norm(A); B = B-A*B.dot(A); B /= np.linalg.norm(B); E = np.cross(A, B)
    def f(X):
        q = [np.abs(sum((X[i]-C[i])*a[i] for i in range(3)))-h+r for a, h in zip((A, B, E), half)]
        return np.sqrt(sum(np.maximum(v, 0)**2 for v in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
    R_ = np.linalg.norm(half)+.4; return f, C-R_, C+R_

def hand(Wr, d, side, curl=.9, skin=SKIN):
    """a hand from the wrist Wr along d, its thumb toward side: four fingers of two bones and a thumb"""
    Wr, d, side = (np.array(x, float) for x in (Wr, d, side)); d = d/np.linalg.norm(d); side = side-d*side.dot(d); side /= np.linalg.norm(side)
    up = np.cross(side, d); up = up*np.sign(round(up[2], 4) or 1); p = lambda a, b, c: Wr+d*a+side*b+up*c
    F = [(p(1.7, b, .1), p(2.8+l*.4, b*1.25, .15-.3*curl), p(3.1+l*.9-curl*.5, b*1.4, -.5-curl)) for b, l in ((-.95, .5), (-.33, .9), (.3, .95), (.92, .7))]
    T = (p(.7, .9, -.1), p(1.7, 1.8, -.35), p(2.6, 1.75, -.9))
    def f(X):
        L = [sum((X[i]-Wr[i])*b[i] for i in range(3)) for b in (d, side, up)]
        o = smin(ell(L, (.9, 0, 0), (1.6, 1.3, .68)), cap(X, p(-1.6, 0, 0), p(.2, 0, 0), .9, .95), .5)
        for a, b, c in F: o = smin(o, smin(cap(X, a, b, .32, .29), cap(X, b, c, .28, .23), .1), .05)
        return smin(o, smin(cap(X, T[0], T[1], .46, .4), cap(X, T[1], T[2], .38, .3), .1), .2)
    P = np.array([p(-1.8, 0, 0), *[q for t in F for q in t], *T])
    sdf('smooth', f, P.min(0)-1.2, P.max(0)+1.2, .15, skin, ratio=.26)

def sleeve(S, E, Wr, r=(2.2, 1.7, 1.35)):
    """a fitted sleeve: the deltoid under it, folds in the elbow's crook, gathered at the cuff"""
    S, E, Wr = (np.array(x, float) for x in (S, E, Wr)); u = E-S; w = Wr-E; u /= np.linalg.norm(u); w /= np.linalg.norm(w)
    ax = u+w; ax /= np.linalg.norm(ax)
    def f(X):
        q = smin(cap(X, S, E, r[0], r[1]), cap(X, E, Wr-w*.5, r[1]+.08, r[2]), .6)
        a = sum((X[i]-E[i])*ax[i] for i in range(3)); c = sum((X[i]-E[i])*(u[i]-w[i]) for i in range(3))
        q = q - .24*np.sin(a*4+c*1.2)*g(a, 0, 1.6)
        t = sum((X[i]-S[i])*u[i] for i in range(3)); q = q - .12*np.sin(t*3+X[1]*1.5)*g(t, 2.4, 1.3)
        b = sum((X[i]-Wr[i])*w[i] for i in range(3))
        return smax(q - .14*np.sin(b*4.4+c)*g(b, -2.1, 1.0), b+.7, .2)
    lo = np.minimum(np.minimum(S, E), Wr)-3.4; hi = np.maximum(np.maximum(S, E), Wr)+3.4
    return f, lo, hi

def arm(S, E, Wr, weight, side, curl=.9, r=(2.2, 1.7, 1.35), suit=2/4, col=SUIT, band=True, dz=0.):
    """a sleeve, its turned cuff, its hand; the department's armband. weight: how far it goes with the walk's arm"""
    S, E, Wr = (np.array(x, float) for x in (S, E, Wr)); i = 1 if side < 0 else 2
    def part(P):
        o = np.zeros((len(P), 4)); o[:, i] = weight*ramp(np.linalg.norm(P-S-(0, 0, dz), axis=1), 1, 5); return o
    f, lo, hi = sleeve(S, E, Wr, r); d = (Wr-E)/np.linalg.norm(Wr-E); u = (E-S)/np.linalg.norm(E-S)
    with ext(tint=suit): sdf('cloth', f, lo, hi, .32, col, part=part, ratio=.06)
    q = [0, 0, 0, 0]; q[i] = weight
    with ext(part=tuple(q)):
        with ext(tint=3/4): tube('cloth', [uv(Wr-d*1.15), uv(Wr-d*.35)], r[2]+.2, 14, '#ffffff', 1, smooth=False)
        hand(Wr-d*.1, d, (-side, 0, .25), curl)
        if band:  # a wide armband on the upper arm, two raised edges
            with ext(tint=4/4):
                tube('cloth', [uv(S+u*2.1), uv(S+u*4.0)], r[0]+.05, 14, '#ffffff', 1, smooth=False)
                for t in (2.2, 3.9): tube('cloth', [uv(S+u*(t-.18)), uv(S+u*(t+.18))], r[0]+.2, 14, '#c8c8c8', 1, smooth=False)
    return d

def computer(E, Wr, side, weight):  # the wrist computer: a chunky case, its green screen, two dials and a key row
    E, Wr = np.array(E, float), np.array(Wr, float); d = (Wr-E)/np.linalg.norm(Wr-E)
    out = np.array((side*.85, -.5, .1)); out = out-d*out.dot(d); out /= np.linalg.norm(out); e = np.cross(d, out); C = Wr-d*2.8
    q = [0, 0, 0, 0]; q[1 if side < 0 else 2] = weight
    with ext(part=tuple(q)):
        f, lo, hi = rbox(C, d, out, (2.0, 1.8, 1.8), .7); sdf('metal', f, lo, hi, .2, '#8c8a70', ratio=.14)
        f, lo, hi = rbox(C+out*1.75-e*.3, d, out, (1.45, .32, 1.15), .2); sdf('smooth', f, lo, hi, .14, BLK, ratio=.12)
        with ext(e=.45):
            f, lo, hi = rbox(C+out*2.05-e*.3, d, out, (1.15, .12, .9), .06); sdf('smooth', f, lo, hi, .12, GREEN, ratio=.12)
        for k in (-1, 1): tube('metal', [uv(C+out*1.6+e*1.2+d*k*.8), uv(C+out*2.35+e*1.2+d*k*.8)], .34, 8, CHROME, 1, smooth=False)
        for s in (-1.55, 1.55): tube('metal', [uv(C+d*s+out*1.55-e*1.4), uv(C+d*s+out*1.55+e*1.4)], .2, 6, YELLOW, 1, smooth=False)
