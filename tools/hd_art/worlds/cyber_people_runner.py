# Neon Grid's netrunner, the body: a hoodie (the cowl's colour), a quilted vest (the cloth's), piping and lights (the
# borders'), a strap and a square round the storm cell on its back (the department's). A rank adds: a headset and a deck
# on its back (2), long split coat tails, a tall collar, a spine of cables and an aerial (3). Standing coordinates.
import functools
from cyber_people_head import *

def mx(a): return functools.reduce(np.maximum, a)  # sparse axes: each broadcast to the others

def trunk(X):
    x, y, z = X; A = np.abs(x)
    q = smin(ell(X, (0, .3, 26.6), (5.7, 3.9, 6.0)), cap([A, y, z], (1.4, .4, 29.6), (5.4, .4, 28.6), 2.5), 1.8)
    q = smin(q, ell(X, (0, .2, 22.2), (5.2, 3.7, 4.2)), 1.6)
    th = np.arctan2(x, -y)
    q = q - .32*np.sin(z*3.3+1.7*np.sin(th*3))*g(z, 21.8, 2.0)  # the cloth bunched over its band
    q = q - .2*np.sin((z-A*1.1)*2.6)*g(z, 27.4, 1.6)*g(A, 4.2, 1.6)  # drawn from the armpits
    return smax(q, 19.7-z, .3)

def band(region, grow, t, lo, hi, col='#ffffff', mat='cloth', h=.22, ratio=.08, part=None):
    sdf(mat, strip(trunk, region, grow, t), lo, hi, h, col, part=part, ratio=ratio)

def quilt(X):  # the vest: puffed between its stitched channels, open before
    x, y, z = X; A = np.abs(x)
    puff = 1.15-.55*np.exp(-(np.abs(((z-23.2) % 2.5)-1.25)-1.25)**2/.09)
    out = trunk(X)-puff
    q = smax(out, -(trunk(X)-.05), .1)
    q = smax(q, np.maximum(23.0-z, z-30.6), .35)
    open_ = np.where(y < 0, 1.25+np.maximum(0, z-27)*.55, -1)
    return smax(q, open_-A, .3)

def upper(dz=0.):
    """hoodie, vest, marks, head and hood, at standing height: the caller moves them"""
    with ext(tint=2/4): sdf('cloth', trunk, (-9, -6, 19), (9, 6, 33), .36, colf=white, ratio=.065)
    with ext(tint=2/4):  # the waist band, the pouch before
        band(lambda X: np.abs(X[2]-20.45)-.7, .38, .5, (-7, -6, 19), (7, 6, 22), '#9a9aa6')
        band(lambda X: smax(np.maximum(np.abs(X[0])-(3.9-(X[2]-20.8)*.4), np.abs(X[2]-22.6)-1.7), X[1], .2), .5, .6, (-5, -6, 20), (5, -1, 25), '#d6d6de')
    with ext(tint=1/4): sdf('cloth', quilt, (-9, -7, 22), (9, 7, 32), .28, colf=white, ratio=.075)
    with ext(tint=3/4, e=.19):
        band(lambda X: mx([np.abs(X[0])-.3+0*X[2], X[1], np.abs(X[2]-26.2)-3.0]), .55, .45, (-1, -6, 19), (1, -1, 30), mat='smooth', h=.2)  # the zip
        band(lambda X: mx([np.abs(X[0])-4.6+0*X[2], -X[1], np.abs(X[2]-28.9)-.42]), 1.38, .5, (-6, 1, 27), (6, 7, 31), mat='smooth', h=.2)  # the yoke's line
        band(lambda X: np.abs(X[2]-22.9)-.34, 1.2, .5, (-8, -7, 22), (8, 7, 24), mat='smooth', h=.2, ratio=.14)  # the vest's foot
    with ext(tint=4/4):
        band(lambda X: np.maximum(np.abs((X[2]-25.7)-X[0]*.78)*.79-.55, np.abs(X[0])-5.6), 1.5, .5, (-7, -7, 20), (7, 7, 32), mat='leather', ratio=.14)  # the strap
        def sq(X): m = np.maximum(np.abs(X[0]), np.abs(X[2]-25.85)); return mx([m-2.6, 2.0-m, -X[1]])
        band(sq, 1.85, .7, (-3.4, 1, 22), (3.4, 8, 30), mat='smooth', h=.18, ratio=.25)
    y = front(trunk, 0, 25.85, True)  # the storm cell in the square
    with at(tr(0, y-1.55, 25.85)):
        with ext(e=STORM): sdf('smooth', lambda X: smax(smax(ell(X, (0, 0, 0), (2.9, .75, 2.9)), np.maximum(np.abs(X[0]), np.abs(X[2]))-2.15, .35), -.35-X[1], .15), (-2.7, -.8, -2.7), (2.7, 1.4, 2.7), .18, '#ffffff', ratio=.16)
    with ext(tint=2/4, part=HEAD):  # the neck of the hoodie, two cords
        lathe('cloth', [(2.9, 0), (2.75, 1.0), (2.45, 1.9), (2.1, 1.7)], 20, (0, .1, 30.4), '#c8c8d0')
    with ext(tint=3/4, e=.3):
        for s in (-1, 1):
            tube('leather', [(s*.85, 3.0, 30.9), (s*.95, front(trunk, s*.95, 29.2)+.45, 29.2), (s*.85, front(trunk, s*.85, 27.4)+.4, 27.4)], .2, 5, '#ffffff', 3)
    face(); return hood(trunk)  # the hood as it fell: what the headset's band lies on

def ranks(U, tails=True):
    # rank 2: a headset over the hood, the deck low on the back
    with ext(rank=2, part=HEAD):
        for s in (-1, 1):
            with at(tr(s*5.35, -.1, HZ-.2)):
                cyl('metal', (0, 0, 0), 1.65, 1.2, 14, .35, DARK, 'u')
                with ext(tint=3/4, e=.4): cyl('smooth', (s*.65, 0, 0), .95, .25, 14, .05, '#ffffff', 'u')
                cyl('metal', (s*.8, 0, 0), .5, .25, 10, .05, BLK, 'u')
        W = U.reshape(-1, 3)
        def top(u): return float(W[(np.abs(W[:, 0]-u) < .9) & (np.abs(W[:, 1]-.4) < 1.3), 2].max())+.4
        tube('metal', [(-5.3, -.1, HZ+.9), *[(u, -.4, top(u)) for u in (-3.9, -2.2, 0, 2.2, 3.9)], (5.3, -.1, HZ+.9)], .45, 6, MID, 4)
    y = front(trunk, 0, 21.4, True)
    with ext(rank=2):
        box('metal', -3.4, 3.4, y-2.4, y+.2, 19.2, 22.6, DARK, .55, seg=2)
        box('metal', -2.6, 2.6, y-2.8, y-2.3, 19.7, 22.1, BLK, .15)
        with ext(tint=3/4, e=.42):
            for k in range(3): box('smooth', -2.1, 2.1-k*.9, y-3.0, y-2.75, 20.0+k*.72, 20.38+k*.72, '#ffffff', 0)
        for s in (-1, 1): cyl('metal', (s*3.6, y-1.1, 20.9), .7, 2.8, 8, .2, MID)
    # rank 3: a tall collar, a spine of cables, an aerial, the coat's tails
    with ext(rank=3):
        def col_(X):
            x, y_, z = X; r = np.sqrt((x/1.15)**2+(y_-.7)**2); top = 31.6+1.5*ramp(y_, -1, 4)
            return mx([np.abs(r-3.9-(z-31)*.25)-.3, 29.6-z, z-top, -(y_+1.2)])
        with ext(tint=1/4): sdf('cloth', col_, (-8, -2, 29), (8, 8, 36), .26, colf=white, ratio=.14)
        with ext(tint=3/4, e=.2): sweep('smooth', [(r*1.15*math.sin(a), -(.7+r*math.cos(a)), 31.6+1.5*float(ramp(.7+r*math.cos(a), -1, 4))) for r in (4.1,) for a in np.linspace(-1.9, 1.9, 21)], circ(.24, 5), None, '#ffffff')
        for s in (-1, 1): cable([(s*3.0, y-1.4, 22.4), (s*4.3, -6.2, 26), (s*3.4, -5.8, 29.4), (s*1.8, -4.6, 31.5)], BLK, .5, 6, 5)
        tube('metal', [(3.0, y-1.6, 22), (5.9, -6.6, 29), (6.6, -7.0, 39)], .42, 6, LITE, 4)
        with ext(e=STORM): lathe('smooth', [(.05, 0), (.85, .3), (1.15, 1.15), (.85, 2.0), (.05, 2.3)], 10, (6.6, -7.0, 38.6), '#ffffff', jit=0)  # the model's storm at its tip
    if tails:
        for s in (-1, 1):
            def t(r, c, s=s):
                cc = c if s > 0 else 1-c; a = s*(math.pi-1.45*cc-.12); R_ = 5.6+3.0*r+.55*r*math.sin(cc*15)
                return (R_*1.05*math.sin(a), -R_*.82*math.cos(a)+.6+1.2*r, 22.6-r*15.6+(1.4*r*cc*cc))
            p = C.Panel(13, 24, t)
            hips = C.solid(lambda X: np.minimum(trunk(X), np.minimum(cap(X, (-2.6, 0, 20), (-3, 0, 6), 2.7, 2.0), cap(X, (2.6, 0, 20), (3, 0, 6), 2.7, 2.0))), (-8, -6, 3), (8, 6, 25), .6)
            U = C.fall(p, lambda i, j: float(i == 0), [hips], 36, gap=.3)
            def hem(P): o = np.zeros((len(P), 4)); o[:, 3] = .55*ramp(-P[:, 2], -20, -7); return o
            with ext(rank=3, tint=1/4): C.sew(p, U, part=hem, thick=.4, shade=lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., .4)[:, None])
            with ext(rank=3, tint=3/4, e=.18):
                C.sew(p, U, part=hem, rows=(p.n-2, p.n-1), proud=.2, thick=.3, mat='smooth')
