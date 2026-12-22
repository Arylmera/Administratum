# Neon Grid's adept: a hologram daemon over its projector disc. A hooded figure of light, cut by scan lines, that
# breaks into blocks below the waist; a storm in its visor (the model's). Its livery: the mantle (cloth), the body
# (cowl), the edges (border), the core (department). A rank adds a ring of shards (2), a crown and wing shards (3).
from cyber_people_parts import *

HEAD = (1, 0, 0, 0)

def disc():
    lathe('metal', [(.2, 0), (7.6, 0), (7.8, .6), (7.0, 1.7), (5.4, 2.0), (5.0, 1.5), (.2, 1.5)], 36, (0, 0, 0), '#3a3c50', jit=.02)
    with ext(tint=3/4, e=.4):
        lathe('smooth', [(6.1, 1.85), (6.35, 2.15), (6.6, 1.82)], 36, (0, 0, 0), '#ffffff', jit=0)
        lathe('smooth', [(.05, 1.55), (1.6, 1.6), (1.4, 2.0), (.05, 2.1)], 20, (0, 0, 0), '#ffffff', jit=0)
    for k in range(6):
        a = math.pi*k/3+.3; u, v = 7.0*math.cos(a), 7.0*math.sin(a)
        box('metal', u-.55, u+.55, v-.55, v+.55, .8, 2.3, MID, .2)
        with ext(tint=3/4, e=.5): box('smooth', u-.25, u+.25, v-.25, v+.25, 2.3, 2.6, '#ffffff', .05)
    with ext(tint=3/4, e=.3):  # the beam's rings
        for z, r in ((4.0, 4.6), (6.0, 3.4)):
            for k in range(3):
                a0 = k*2.1+z
                tube('smooth', [(r*math.cos(a0+t), r*math.sin(a0+t), z) for t in np.linspace(0, 1.4, 7)], .14, 4, '#ffffff', 1)

def pixels():  # the body breaking up, smaller and sparser toward the disc
    R_ = np.random.RandomState(7)
    for i in range(46):
        t = i/45; z = 12.6-8.6*t**1.1; rad = 3.3*(1-t*.55); a = i*2.4; q = rad*(.35+.65*R_.rand()); s = .95*(1-t*.72)*(.7+.5*R_.rand())
        u, v = q*math.cos(a), q*math.sin(a)*.75
        with ext(tint=(2 if i % 5 else 3)/4, e=.14+.2*t): box('smooth', u-s/2, u+s/2, v-s/2, v+s/2, z-s/2, z+s/2, '#ffffff', 0)

def trunk(X):
    x, y, z = X; A = np.abs(x)
    q = smin(ell(X, (0, 0, 19.4), (3.7, 2.5, 4.0)), cap([A, y, z], (1, 0, 22), (4.0, 0, 21.4), 1.7), 1.4)
    return smin(q, ell(X, (0, 0, 15.2), (2.7, 2.0, 3.2)), 1.6)

def body():
    cut = lambda X: smax(smax(trunk(X), .19-np.abs(((X[2]-12.0) % 1.55)-.775)+0*X[0]+np.where(X[2] < 18.2, 0, -9), .12), 12.4-X[2], .2)
    with ext(tint=2/4, e=.13): sdf('smooth', cut, (-7, -4, 12), (7, 4, 25), .22, '#c8ccd8', ratio=.11)
    def mantle(X):
        x, y, z = X; A = np.abs(x)
        return mx_(z-23.6, (19.0+A*.28+np.where(y < 0, -np.minimum(A, 3)*.0, -1.6))-z, np.where(y < 0, .7+(23.2-z)*.55-A, -9))
    with ext(tint=1/4, e=.07): sdf('smooth', strip(trunk, mantle, .75, .55), (-7, -5, 15), (7, 5, 25), .2, '#ffffff', ratio=.14)
    with ext(tint=3/4, e=.34):
        sdf('smooth', strip(trunk, lambda X: np.maximum(np.abs(X[2]-(19.0+np.abs(X[0])*.28+np.where(X[1] < 0, 0, -1.6)))-.28, np.where(X[1] < 0, .7+(23.2-X[2])*.55-np.abs(X[0]), -9)), 1.0, .4), (-7, -5, 15), (7, 5, 25), .18, '#ffffff', ratio=.1)
    v = front(trunk, 0, 18.6)
    with at(tr(0, v+.5, 18.6)):
        ring('metal', hexa(0, 0, 1.55), hexa(0, 0, 1.05), -.4, .45, DARK)
        with ext(tint=4/4, e=.45): prism('smooth', hexa(0, 0, 1.0)[:-1], -.3, .65, .15, '#ffffff')

def mx_(*a):
    q = a[0]
    for b in a[1:]: q = np.maximum(q, b)
    return q

def head():
    hz = 26.4
    with ext(part=HEAD):
        def out(X): return smin(ell(X, (0, .25, hz), (3.0, 2.9, 3.1)), cap(X, (0, .6, hz+2.0), (0, 2.6, hz+3.0), 1.2, .25), 1)
        def hole(X): return ell(X, (0, -2.7, hz-.25), (2.3, 2.3, 2.15))
        with ext(tint=1/4, e=.07): sdf('smooth', lambda X: smax(smax(out(X), -hole(X), .25), hz-2.6-X[2], .2), (-4, -4, hz-3), (4, 4, hz+4.5), .2, '#ffffff', ratio=.13)
        with ext(e=STORM): sdf('smooth', lambda X: ell(X, (0, -.55, hz-.3), (2.1, 1.9, 2.0)), (-3, -3, hz-3), (3, 2, hz+2), .22, '#ffffff', ratio=.12)
        with ext(tint=3/4, e=.34):
            tube('smooth', [(2.32*math.cos(a), 2.55+.25*math.sin(a), hz-.25+2.15*math.sin(a)) for a in np.linspace(0, 2*math.pi, 25)], .2, 5, '#ffffff', 1)
        for s in (-1, 1):
            cyl('metal', (s*3.0, 0, hz), .85, .7, 10, .15, MID, 'u')
            tube('metal', [(s*3.1, 0, hz+.3), (s*4.1, -.6, hz+3.4)], .18, 4, LITE, smooth=False)
            with ext(tint=3/4, e=.5): box('smooth', s*4.1-.3, s*4.1+.3, -.9, -.3, hz+3.3, hz+4.0, '#ffffff', .05)

def arms():
    for s, i in ((-1, 1), (1, 2)):
        S = np.array((s*4.7, 0, 21.4)); E = np.array((s*6.8, -.4, 17.8)); W = np.array((s*6.6, -2.8, 15.4))
        def part(P, i=i, S=S):
            o = np.zeros((len(P), 4)); o[:, i] = .8*ramp(np.linalg.norm(P-S, axis=1), .5, 4); return o
        f = lambda X: smin(cap(X, S, E, 1.25, .8), cap(X, E, W, .85, 1.35), .4)
        with ext(tint=2/4, e=.13): sdf('smooth', f, np.minimum(W, S)-2.5, np.maximum(E, S)+2.5, .22, '#c8ccd8', part=part, ratio=.11)
        q = [0, 0, 0, 0]; q[i] = .8; d = (W-E)/np.linalg.norm(W-E); uv = lambda x: (x[0], -x[1], x[2])
        with ext(part=tuple(q)):
            with ext(tint=3/4, e=.4): tube('smooth', [uv(W-d*.5), uv(W+d*.05)], 1.55, 12, '#ffffff', 1, smooth=False)
            with ext(tint=2/4, e=.2): hand(W+d*.5, d, (-s, 0, .2), .5, '#c8ccd8', '#e8ecf4')

def shard(u, v, z, h, w, yaw=0.):
    with at(tr(u, v, z), rot('z', yaw)):
        prism('smooth', [(0, -h), (w, 0), (0, h), (-w, 0)], -.14, .14, .05, '#ffffff')

def ranks():
    with ext(rank=2, tint=1/4, e=.3):
        for k in range(10):
            a = 2*math.pi*k/10+.2
            shard(6.8*math.cos(a), 5.0*math.sin(a), 12.4+.5*math.sin(a*2), .95, .5, -a)
    with ext(rank=3, tint=3/4, e=.36):
        for k in range(5):
            a = math.radians(-60+30*k)
            with ext(part=HEAD): shard(4.6*math.sin(a), -1.2, 28.2+3.6*math.cos(a), 1.2 if k % 2 == 0 else .8, .42)
    with ext(rank=3, tint=1/4, e=.26):
        for s in (-1, 1):
            for k, (u, z, h) in enumerate(((6.4, 24.8, 3.0), (8.4, 22.6, 2.4), (9.6, 19.8, 1.8))):
                with at(tr(s*u, -2.6-k*.2, z), rot('y', s*(.55+.25*k))): shard(0, 0, 0, h, .7)

def adept():
    disc(); pixels(); body(); arms(); head(); ranks()
