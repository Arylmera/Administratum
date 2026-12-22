# A young face without a helmet, hair in locks, a headset with its boom; and hands with fingers.
from orbital_people_body import *

LIP, EYE, IRIS = '#b0665a', '#e8e6e2', '#2a1a12'

def head(z0, skin=SKIN, hair=HAIR, n=1.0, part=(1, 0, 0, 0), style=0, headset=True):
    """z0: the chin's height; the face looks south"""
    Z = lambda z: z0 + z
    def f(u, v, z):
        a = np.abs(u); h = z - z0
        d = smin(E(a, v, h, (0, -.15, 4.75), (3.0, 3.15, 3.35)), E(a, v, h, (0, .75, 2.35), (2.3, 2.3, 2.25)), 1.1)
        d = smin(d, E(a, v, h, (0, 2.35, .75), (.95, .75, .72)), .7)                       # the chin
        d = smin(d, C(a, v, h, (.45, 2.78, 5.2), (1.8, 2.36, 5.22), .34, .28), .5)          # the brow
        d = smax(d, -E(a, v, h, (1.1, 3.25, 4.3), (.78, .7, .52)), .35)                    # the sockets
        d = smin(d, E(a, v, h, (1.08, 2.42, 4.28), (.52, .46, .36)), .04)                  # the eyes
        d = smin(d, C(a, v, h, (1.55, 2.8, 4.66), (.62, 2.92, 4.7), .1, .1), .08)      # the upper lids
        d = smin(d, C(a, v, h, (1.45, 2.74, 4.02), (.7, 2.86, 4.0), .1, .1), .1)
        d = smin(d, C(a, v, h, (0, 2.85, 4.5), (0, 3.55, 3.15), .22, .36), .3)             # the nose
        d = smin(d, E(a, v, h, (.42, 3.02, 3.08), (.32, .3, .26)), .16)
        d = smax(d, -E(a, v, h, (.24, 3.34, 2.86), (.15, .18, .1)), .05)
        d = smin(d, C(a, v, h, (0, 3.06, 2.15), (.78, 2.72, 2.2), .2, .1), .1)             # the lips
        d = smin(d, C(a, v, h, (0, 2.95, 1.72), (.6, 2.7, 1.85), .24, .1), .1)
        d = smax(d, -C(a, v, h, (0, 3.35, 1.96), (.95, 2.82, 2.04), .09), .05)
        d = smin(d, E(a, v, h, (2.98, -.1, 3.85), (.32, .62, .95)), .15)                   # the ears
        d = smax(d, -E(a, v, h, (3.3, .05, 3.95), (.2, .3, .5)), .1)
        return smin(d, C(u, v, h, (0, -.2, 2.2), (0, -.3, -1.6), 1.5, 1.6), .7)            # the neck
    def colf(P):
        a, v, h = np.abs(P[:, 0]), -P[:, 1], P[:, 2] - z0; c = np.tile(hexc(skin), (len(P), 1))
        d = lambda x, y, z, r: np.exp(-(((a - x)/r)**2 + ((v - y)/r)**2 + ((h - z)/r)**2))
        c *= 1 - np.array((.02, .2, .2))*d(1.9, 2.2, 3.1, .8)[:, None]                     # the cheeks' blood
        c *= (1 - .3*d(1.1, 2.7, 4.6, .55) - .25*d(.2, 3.3, 2.85, .2))[:, None]
        eye = (((a - 1.08)/.55)**2 + ((h - 4.28)/.3)**2 < 1) & (v > 2.5)
        r = np.hypot(a - 1.03, h - 4.27); c = np.where(eye[:, None], hexc(EYE), c)
        c = np.where((eye & (r < .27))[:, None], hexc(IRIS), c)
        c = np.where((((a - 1.1)/.62)**2 + ((h - 4.62)/.14)**2 < 1)[:, None] & (v > 2.4)[:, None], hexc('#2a1c18'), c)   # lashes
        c = np.where((np.abs(h - 5.42 + .1*(a - 1.2)**2) < .2)[:, None] & ((a > .4) & (a < 2.0) & (v > 2))[:, None], hexc(hair), c)
        lip = (((a)/.82)**2 + ((h - 1.98)/.36)**2 < 1) & (v > 2.4); return np.where(lip[:, None], hexc(LIP), c)
    with ext(part=part):
        S('smooth', f, (-3.8, -3.9, z0 - 2), (3.8, 4.4, z0 + 8.6), .13, colf=colf, ratio=.12*n)
        locks(z0, hair, n, style)
        if headset: headphones(z0)

def locks(z0, col, n, style):
    def f(u, v, z):
        h = z - z0; a = np.abs(u)
        d = E(u, v, h, (0, -.3, 5.15), (3.4, 3.6, 3.5))
        th = np.arctan2(u, v + .3); up = np.arctan2(h - 5.2, np.hypot(u, v + .3))
        d += .2*np.abs(np.sin(th*13 + up*5 + 2.2*np.sin(up*3 + th*2))) - .1 + .06*np.sin(th*31 - up*9)
        line_ = np.where(v > 1.2, 6.35 + .35*np.sin(u*1.7 + 1) - .5*bump(a - 2.6, .5), np.where(v > -.6, 5.3 - (1.2 - v)*.3, 2.6 + .25*np.sin(th*9)))
        line_ = np.where((a > 2.4) & (v > -.9) & (v <= 1.2), 5.15, line_)
        return smax(d, line_ - h, .3)
    S('smooth', f, (-4.2, -4.5, z0 + 1.6), (4.2, 4.2, z0 + 9.6), .15, col, ratio=.09*n)
    f_ = lambda p: (p[0], p[1], z0 + p[2])
    for i, (p, q, r) in enumerate((((-1.8, 1.4, 8.2), (-.2, 3.3, 7.3), (1.7, 3.1, 6.6)), ((-.6, 1.0, 8.55), (1.2, 2.9, 7.95), (2.7, 2.2, 6.5)), ((-2.0, 1.2, 8.0), (-2.6, 2.5, 7.0), (-2.95, 1.9, 5.8)), ((-.9, -.4, 8.75), (.8, .7, 8.8), (2.5, .4, 7.8)))):
        P = cat([f_(p), f_(q), f_(r)], 6); sweep('smooth', P, circ(.55, 5), None, col, rad=[1 - .8*k/(len(P) - 1) for k in range(len(P))])

def headphones(z0, led='#5ad8ff', col=DARK):
    f = lambda p: (p[0], p[1], z0 + p[2])
    tube('smooth', [f(p) for p in ((-3.45, -.1, 5.2), (-3.2, -.3, 7.7), (-1.6, -.4, 9.15), (0, -.4, 9.45), (1.6, -.4, 9.15), (3.2, -.3, 7.7), (3.45, -.1, 5.2))], .36, 8, col, 4)
    for s in (-1, 1):
        cyl('leather', (s*3.3, -.1, z0 + 4.0), 1.45, .6, 18, .28, '#3a3e48', 'u')
        cyl('metal', (s*3.75, -.1, z0 + 4.0), 1.15, .6, 18, .28, '#c8ccd4', 'u')
        with ext(e=.45): cyl('smooth', (s*4.1, -.1, z0 + 4.0), .42, .22, 12, .08, led, 'u')
    tube('metal', [f(p) for p in ((-3.7, .2, 3.6), (-3.55, 2.2, 2.3), (-2.5, 3.6, 1.7), (-1.25, 4.0, 1.75))], .17, 6, '#a8aeb8', 4)
    cyl('leather', (-1.05, 4.0, z0 + 1.78), .36, .8, 10, .2, DARK, 'u')

def hand(W, d, side, col=SKIN, curl=.45, part=(0, 0, 0, 0), flat=None, k=1.0, mat='smooth'):
    """from the wrist W along d, the thumb toward side; flat: the back of the hand's direction"""
    W, d, side = (np.array(x, float) for x in (W, d, side)); d /= np.linalg.norm(d); side -= d*side.dot(d); side /= np.linalg.norm(side)
    nb = np.cross(side, d); nb *= np.sign(nb.dot(flat) if flat is not None else (nb[0]*W[0] or 1))  # the back of the hand
    p = lambda a, b, c: W + (d*a + side*b + nb*c)*k
    F = [(p(1.75, b, .05), p(2.75 + l*.35, b*1.1, .05 - .5*curl), p(3.15 + l*.85 - curl*.8, b*1.14, -.15 - 1.5*curl)) for b, l in ((-.82, .35), (-.29, .85), (.25, .95), (.8, .65))]
    T = (p(.6, .7, -.15), p(1.55, 1.45, -.35 - .3*curl), p(2.45, 1.5, -.7 - .5*curl))
    def f(u, v, z):
        X = (u, v, z); L = [sum((X[i] - W[i])*b[i] for i in range(3)) for b in (d, side, nb)]
        o = smin(ell(L, (1.05*k, 0, 0), (1.35*k, 1.15*k, .55*k)), cap(X, p(-1.2, 0, 0), p(.5, 0, 0), .72*k, .8*k), .45)
        for a, b, c in F: o = smin(o, smin(cap(X, a, b, .31*k, .28*k), cap(X, b, c, .28*k, .23*k), .08), .1)
        return smin(o, smin(cap(X, T[0], T[1], .42*k, .33*k), cap(X, T[1], T[2], .32*k, .25*k), .08), .18)
    P = np.array([p(-1.5, 0, 0), *[q for t in F for q in t], *T])
    S(mat, f, P.min(0) - .9, P.max(0) + .9, .14, col, ratio=.09, part=part)
