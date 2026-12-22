# Neon Grid's night watchman: a tired human guard. Cap, grey moustache, a jacket with its armour vest and its
# reflective band, a duty belt, a radio, a baton, and a torch in his east hand. Colours are baked, not the livery's.
from cyber_people_parts import *
import functools
def mx(a): return functools.reduce(np.maximum, a)

HEAD = (1, 0, 0, 0)
JACKET, TROUSER, VEST, TAN, HAIR = '#38476e', '#4a4f66', '#23252f', '#b58670', '#8d8a88'
HZ = 39.4  # the head's middle; the chin at HZ-4.3

def face():
    z = HZ-4.5
    def f(X):
        Y = [np.abs(X[0]), X[1], X[2]-z]
        q = smin(ell(Y, (0, .4, 5.2), (2.75, 3.15, 3.4)), ell(Y, (0, -1, 2.3), (2.1, 2.0, 2.4)), 1)
        q = smin(q, cap(Y, (.3, -2.7, 5.3), (1.85, -2.2, 5.1), .4, .34), .4)  # a heavy brow
        q = smin(q, cap(Y, (0, -2.8, 4.7), (0, -3.75, 3.35), .3, .52), .3)
        q = smin(q, cap(Y, (1.35, -1.9, 3.6), (2.15, -.8, 4.0), .45, .4), .5)
        q = smax(q, -ell(Y, (1.05, -3.05, 4.35), (.68, .75, .48)), .25); q = smin(q, ell(Y, (1.05, -2.28, 4.33), (.52, .46, .4)), .05)
        q = smin(q, cap(Y, (.5, -2.7, 4.56), (1.55, -2.4, 4.5), .2, .2), .12)  # lids half down
        q = smax(q, -ell(Y, (1.8, -2.0, 2.4), (.5, .7, .9)), .4)
        q = smin(q, cap(Y, (0, -2.7, 1.5), (.6, -2.45, 1.55), .3, .2), .15)
        q = smin(q, ell(Y, (2.8, .5, 4), (.4, .75, 1.05)), .15)
        return smin(q, cap(Y, (0, .7, 2), (0, .9, -2.6), 1.9), .6)
    def skin(P):
        a, y, h = np.abs(P[:, 0]), P[:, 1], P[:, 2]-z; c = np.tile(hexc(TAN), (len(P), 1))
        d = lambda cx, cy, cz, r: np.exp(-(((a-cx)/r)**2+((y-cy)/r)**2+((h-cz)/r)**2))
        c = c*(1-.4*d(1.1, -2.8, 3.8, .6))[:, None]  # bags under the eyes
        c = np.where(((h < 1.9) & (y < .2))[:, None], c*.7+hexc(HAIR)*.14, c)  # stubble
        eye = d(1.05, -2.72, 4.3, .34) > .45
        return np.where(eye[:, None], np.where((((a-1.02)**2+(h-4.3)**2) < .05)[:, None], hexc('#151018'), hexc('#c8c0b8')), c)
    with ext(part=HEAD):
        sdf('smooth', f, (-3.6, -4.8, z-2.8), (3.6, 4.4, z+9), .18, TAN, colf=skin, ratio=.15)
        for s in (-1, 1):
            tube('leather', [(s*.08, 3.55, z+2.5), (s*.95, 3.4, z+2.3), (s*1.75, 2.75, z+1.55)], .42, 6, HAIR, 3)  # the moustache
            tube('leather', [(s*.45, 3.05, z+5.35), (s*1.95, 2.45, z+5.15)], .2, 5, '#5c5654', smooth=False)
        # hair round the back and the sides, under the cap
        sdf('leather', lambda X: smax(smax(ell(X, (0, .55, HZ+.6), (3.05, 3.2, 3.0)), .3-X[1], .5), HZ-1.9-X[2], .4), (-4, -1, HZ-3), (4, 5, HZ+4.5), .25, '#6a6462', ratio=.1)
        for s in (-1, 1): box('leather', s*2.82-.18, s*2.82+.18, -.2, .9, HZ-1.6, HZ+1.4, '#6a6462', .15)

def cap_():
    with ext(part=HEAD):
        lathe('cloth', [(3.0, 0), (3.2, .2), (3.2, 1.5), (4.1, 3.0), (3.9, 3.6), (2.4, 4.0), (.05, 4.15)], 26, (0, .1, HZ+1.7), JACKET)
        lathe('leather', [(3.28, .15), (3.3, 1.2)], 26, (0, .1, HZ+1.7), BLK)
        def peak(X): return mx([ell(X, (0, -2.3, HZ+1.95+.14*(X[1]+3)), (3.1, 3.2, .34)), X[1]+2.3])
        sdf('leather', peak, (-4, -7, HZ), (4, -1, HZ+4), .2, '#14141c', ratio=.18)
        with ext(e=.3): prism('smooth', [(0, HZ+3.1), (.75, HZ+3.9), (.55, HZ+4.8), (-.55, HZ+4.8), (-.75, HZ+3.9)], 3.55, 3.95, .1, CYAN)

def trunk(X):
    x, y, z = X; A = np.abs(x)
    q = smin(ell(X, (0, .2, 28.8), (6.0, 4.0, 6.0)), cap([A, y, z], (1.6, .4, 32.0), (5.8, .4, 30.8), 2.6), 1.8)
    q = smin(q, ell(X, (0, -.1, 23.6), (5.2, 4.0, 4.4)), 1.6)  # a paunch
    q = q - .28*np.sin(z*3.2+1.6*np.sin(np.arctan2(x, -y)*3))*g(z, 23.6, 1.7)
    return smax(q, 20.4-z, .3)

def body():
    lo, hi = (-10, -7, 19), (10, 7, 35)
    sdf('cloth', trunk, lo, hi, .34, JACKET, ratio=.09)
    def vest(X): return mx([np.abs(X[0])-(4.7-np.maximum(0, X[2]-29)*.45), 23.6-X[2], X[2]-32.2])
    sdf('cloth', strip(trunk, vest, .85, .7), lo, hi, .28, VEST, ratio=.13)
    for s in (-1, 1):  # vest's straps and pouches
        tube('leather', [(s*3.1, front(trunk, s*3.1, 31.6)+.8, 31.6), (s*3.6, .8, 34.3), (s*3.2, -front(trunk, s*3.2, 31.6, True)-.6, 31.4)], .75, 6, VEST, 5)
        v = front(trunk, s*2.3, 25.4)
        box('leather', s*2.3-1.35, s*2.3+1.35, v+.4, v+1.8, 24.1, 26.7, VEST, .35); box('leather', s*2.3-1.45, s*2.3+1.45, v+.5, v+1.95, 26.0, 26.9, '#32343f', .2)
    with ext(e=.17):  # the reflective band, all round
        sdf('smooth', strip(trunk, lambda X: np.abs(X[2]-28.4)-.55+0*X[0], 1.2, .5), lo, hi, .26, CYAN, ratio=.07)
    v = front(trunk, 0, 30.6)
    tube('metal', [(0, v+.95, 24), (0, front(trunk, 0, 27)+1.0, 27), (0, v+.95, 32.4)], .14, 4, LITE, 3)
    box('smooth', 1.6, 3.4, v+.9, v+1.25, 29.7, 30.7, '#d8dcec', .1)  # his name
    sdf('cloth', strip(trunk, lambda X: np.abs(X[2]-21.6)-.75+0*X[0], .5, .55), lo, hi, .28, BLK, ratio=.1)  # the belt
    v = front(trunk, 0, 21.6); box('metal', -1.0, 1.0, v+.4, v+.85, 20.9, 22.3, LITE, .2)
    for u, w, h in ((-4.0, 1.5, 2.4), (3.6, 1.8, 2.2)): box('leather', u-w/2, u+w/2, front(trunk, u, 21.6)-.1, front(trunk, u, 21.6)+1.3, 20.4-h+1.4, 22.2, '#1b1b23', .3)
    # the radio on his shoulder, its cord; the baton at his west hip
    v = front(trunk, -3.6, 31.2)
    box('metal', -4.6, -2.8, v+.6, v+1.9, 29.6, 32.6, '#1a1b24', .3); tube('metal', [(-4.3, v+1.2, 32.5), (-4.3, v+1.2, 35.2)], .24, 5, BLK, smooth=False); lit(-3.6, -3.1, v+1.9, v+2.05, 31.6, 32.1, PINK, .5)
    cable([(-3.2, v+1.4, 29.8), (-1.6, v+1.6, 27.4), (-4.8, 2.6, 23), (-5.4, 0, 21.8)], BLK, .2, 4, 5)
    tube('leather', [(-6.1, -.4, 21.6), (-7.2, -1.8, 12.6)], .55, 7, '#16161e', smooth=False); tube('metal', [(-6.0, -.3, 22.6), (-6.2, -.5, 20.8)], .72, 7, MID, smooth=False)
    for s in (-1, 1):  # the collar, turned down
        tube('cloth', [(s*.5, 2.7, 33.3), (s*2.6, 2.6, 33.0), (s*3.3, .2, 34.0), (s*1.8, -2.2, 34.6), (0, -2.6, 34.7)], .7, 7, '#2c385a', 4)

def legs():
    def part(P): o = np.zeros((len(P), 4)); o[:, 3] = .8*ramp(-P[:, 2], -19, -4); return o
    def f(X):
        x, y, z = X; A = np.abs(x); Y = [A, y, z]
        q = smin(cap(Y, (2.6, .1, 20), (3.1, -.3, 11.4), 2.55, 2.1), cap(Y, (3.1, -.3, 11.4), (3.35, .3, 3.6), 2.1, 1.75), .5)
        q = smin(q, ell(X, (0, .1, 20.4), (4.9, 3.5, 2.6)), .9)
        q = q - .26*np.sin(z*3.1+A*1.3)*g(z, 11.2, 1.8) - .36*np.sin(z*3.6+y)*g(z, 5.0, 1.4)
        return q - .18*np.sin((z-A*1.2)*2.6)*g(z, 17.4, 1.5)
    sdf('cloth', f, (-7, -5, 2), (7, 5, 23), .34, TROUSER, part=part, ratio=.08)
    for s in (-1, 1):
        x = s*3.4
        with ext(part=(0, 0, 0, .8)):
            up = lambda X, x=x: smax(smin(cap(X, (x, .4, 2.4), (x, -2.4, 1.5), 1.95, 1.55), cap(X, (x, .3, 2.4), (x, .4, 5.2), 1.95, 1.9), .6), .8-X[2], .2)
            sdf('leather', up, (x-3, -5, .3), (x+3, 3.5, 7), .26, '#17171f', ratio=.13)
            box('leather', x-2.0, x+2.0, -2.0, 4.2, 0, .95, '#0e0e14', .45)
            for k in range(3): tube('smooth', [(x-.9, 1.9, 3.0+k*.85), (x+.9, 1.9, 3.0+k*.85)], .15, 4, LITE, smooth=False)

def guard_arm(S, E, Wr, weight, i, side):
    def part(P):
        o = np.zeros((len(P), 4)); o[:, i] = weight*ramp(np.linalg.norm(P-np.array(S), axis=1), 1, 5); return o
    S, E, Wr = (np.array(x, float) for x in (S, E, Wr)); f, lo, hi = sleeve(S, E, Wr, (2.4, 1.9, 1.45)); d = (Wr-E)/np.linalg.norm(Wr-E)
    sdf('cloth', f, lo, hi, .34, JACKET, part=part, ratio=.09)
    q = [0, 0, 0, 0]; q[i] = weight; uv = lambda x: (x[0], -x[1], x[2])
    with ext(part=tuple(q)):
        tube('cloth', [uv(Wr-d*1.0), uv(Wr+d*.1)], 1.55, 12, '#2c385a', 1, smooth=False)
        with ext(e=.28): tube('smooth', [uv(Wr-d*2.3), uv(Wr-d*1.8)], 1.72, 12, CYAN, 1, smooth=False)
        hand(Wr-d*.1, d, side, 1.0 if i == 2 else .6, TAN, TAN)
    return d

def watch():
    legs(); body(); face(); cap_()
    guard_arm((-6.3, .3, 31.6), (-8.7, 1.4, 25.0), (-8.3, -.8, 18.8), 1., 1, (.6, -1, 0))
    d = guard_arm((6.3, .3, 31.6), (8.8, .8, 24.8), (9.3, -4.2, 21.4), .3, 2, (-.3, 0, 1))
    with ext(part=(0, 0, .3, 0)):  # the torch, through his fist
        a = (9.0, 3.6, 20.4); b = (9.6, 8.6, 20.6)
        tube('metal', [a, b], .72, 10, '#2a2c38', smooth=False); tube('metal', [b, (9.75, 10.0, 20.66)], 1.2, 12, MID, smooth=False)
        with ext(e=.6): tube('smooth', [(9.74, 9.9, 20.66), (9.79, 10.35, 20.68)], .95, 12, '#eef6ff', smooth=False)
