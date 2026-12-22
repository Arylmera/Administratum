# The apes at the typewriters: bare fur the livery dyes, lab collar with its tag. High rank: an orang-utan's long locks,
# cheek flaps and a brass ring. Upper body in standing coordinates: the caller moves it.
from darwin_people_parts import *

HEAD = (1, 0, 0, 0)

def trunk(X):
    x, y, z = X; Y = [np.abs(x), y, z]
    q = smin(ell(X, (0, .1, 23.6), (6.0, 4.6, 5.8)), cap(Y, (2.0, .2, 26.2), (5.2, .4, 26.4), 2.9), 2.0)  # chest and shoulders
    q = smin(q, ell(X, (0, 1.0, 17.5), (4.7, 4.1, 5.2)), 2.2)  # belly
    q = smin(q, ell(X, (0, 1.6, 14.0), (4.3, 3.8, 3.2)), 1.4)
    return smin(q, cap(X, (0, -.4, 27), (0, -1.6, 31), 3.0), 1.0)  # the thick neck

def skull(X): return smin(ell(X, (0, -1.6, 34.2), (4.5, 4.3, 4.5)), cap(X, (0, -1.0, 29), (0, -1.8, 33), 2.6), 1.2)

def face_(X):
    Y = [np.abs(X[0]), X[1], X[2]]
    q = smin(ell(Y, (1.25, -4.6, 34.2), (1.95, 1.6, 1.7)), ell(X, (0, -5.6, 31.5), (2.75, 2.5, 2.05)), .9)  # eye patches and muzzle
    q = smin(q, ell(X, (0, -5.0, 30.2), (2.25, 2.1, 1.35)), .5)  # chin
    q = smin(q, cap(Y, (0, -6.0, 35.7), (2.7, -4.9, 35.5), .7, .5), .35)  # the brow ridge
    q = smax(q, -ell(Y, (1.35, -6.25, 34.3), (.95, .9, .68)), .2)  # sockets
    q = smin(q, cap(Y, (0, -6.0, 34.9), (0, -7.3, 32.9), .45, .7), .5)
    q = smax(q, -ell(Y, (.52, -8.05, 32.7), (.3, .5, .22)), .1)  # nostrils
    return smax(q, -cap(Y, (0, -7.95, 30.95), (2.2, -6.5, 31.3), .2), .15)  # the mouth

def face():
    def col(V):
        x, y, z = np.abs(V[:, 0]), V[:, 1], V[:, 2]; c = np.tile(hexc(SKIN), (len(V), 1))
        dark = np.maximum(np.exp(-(((z-30.95-x*.16)/.25)**2))*(y < -5), np.exp(-(((x-1.35)/1.2)**2+((z-34.3)/.95)**2))*(y < -4)*.8)
        dark = np.maximum(dark, ((z > 35.4) & (x < 2.6))*.35)[:, None]; return c*(1-dark)+hexc(SKIND)*dark
    with ext(part=HEAD):
        S(face_, (-4.2, -9, 28), (4.2, -2, 37.5), .17, 900, colf=col, mat='smooth')
        for s in (-1, 1):
            ball('smooth', s*1.32, 5.55, 34.27, .62, '#1a0c06', 8, 6)
            ball('smooth', s*1.15, 6.15, 34.45, .13, '#ffffff', 5, 3)
            for dz, t, c in ((.55, .28, SKIND), (-.55, .2, SKIN)):  # lids
                tube('smooth', [uv((s*(1.35+dx), y, 34.28+dz*(1-abs(dx)*.55))) for dx, y in ((-.82, -5.75), (0, -6.22), (.82, -5.6))], t, 5, c, 3, jit=0)
            def ear(X, s=s):
                q = ell(X, (s*4.9, -1.2, 34.0), (1.15, .72, 1.9)); q = smin(q, cap(X, (s*3.9, -1.2, 34), (s*4.6, -1.2, 34), .7), .4)
                return smax(q, -ell(X, (s*5.1, -2.0, 34.1), (.62, .6, 1.2)), .15)
            S(ear, (s*4.9-2, -3, 31.5), (s*4.9+2, .5, 36.5), .16, 130, colf=lambda V, s=s: np.where(((np.abs(V[:, 0])-5.0 < .5) & (V[:, 1] < -1.4))[:, None], hexc(SKIND), hexc(SKIN)), mat='smooth')

def head():
    with ext(tint=2/4, part=HEAD): S(skull, (-6, -7, 27), (6, 4, 40), .3, 300, colf=grey(.9))
    A, B = (0, -3.6, 39.6), (0, -.6, 28.5); hp = weight(0, (0, 0, -99), 0, 1)
    fur(skull, A, B, (.06, .2), 12, 2.6, .35, part=hp)
    for t in (.34, .5, .66):  # open before the face
        fur(skull, A, B, (t,), 12, 3.0, .5, (-2.15, 2.15), part=hp)
    face()
    with ext(rank=3, part=HEAD):  # the orang-utan's cheek flaps
        for s in (-1, 1):
            def flap(X, s=s):
                q = ell(X, (s*3.95, -3.7, 32.7), (2.25, .8, 3.9)); return smax(q, -ell(X, (s*3.9, -5.0, 33), (1.3, .6, 2.0)), .3)
            S(flap, (s*4.1-3, -6, 28), (s*4.1+3, -2, 37), .2, 200, '#6e4236', mat='smooth')

def collar():
    def band(X): return smax(np.abs(ell(X, (0, -.9, 28.6), (4.75, 4.6, 6)))-.42, np.abs(X[2]-28.7+(X[1]+1)*.16)-.95, .15)
    with ext(tint=4/4): S(band, (-6.5, -7, 26), (6.5, 5, 32), .22, 340, colf=grey(1.), mat='leather')
    with ext(rank=2, tint=4/4): tube('leather', [(0, -3.6, 28.2), (0, -5.2, 26.6), (0, -5.5, 24.6)], .42, 5, '#ffffff', 3)
    for y, out, r in ((5.65, 1, 1), (-5.75, -1, 2)):  # the enamel tag, behind and before
        v = -y; z = 24.6 if out > 0 else 26.4
        with ext(rank=2):
            cyl('metal', (0, v-out*.15, z), 1.55, .45, 12, .12, BRASS, 'v')
            with ext(tint=3/4): cyl('smooth', (0, v-out*.45, z), 1.1, .3, 12, .08, '#ffffff', 'v')
            for x in (-.3, .35): box('smooth', x-.14, x+.14, v-out*.66-.08, v-out*.66+.08, z-.5, z+.5, '#1e1a16', 0)
    with ext(rank=3):
        sweep('metal', [uv((4.9*math.sin(a), -.9-4.75*math.cos(a), 29.9+.75*math.cos(a)*1.0)) for a in np.linspace(0, 2*math.pi, 29)[:-1]], circ(.38, 6), (0, 0, 1), BRASSH, closed=True, jit=0)

def upper():
    with ext(tint=2/4): S(trunk, (-9, -6, 10), (9, 7, 34), .34, 320, colf=grey(.85))
    A, B = (0, -1.2, 30), (0, 2.2, 11.5)
    for t, n in ((.04, 15), (.22, 18), (.4, 17), (.56, 17), (.72, 16), (.86, 14)): fur(trunk, A, B, (t,), n, 3.9, .5, shade=1.-t*.12, rmax=11)
    head(); collar()
    for k in range(34):  # the orang-utan's mantle, down the back
        t = .05+.55*((k*7) % 34)/34; a = -1.5+3.0*((k*13) % 34)/33
        p, d = around(trunk, A, B, t, a, 11); q = p+d*.6+V3((0, .2, -R.uniform(3.5, 6.0)))
        if t < .3 and abs(a) < .45: continue
        lock(p+d*.15, q, R.uniform(.85, 1.15), R.uniform(.85, 1.15), rank=3)
    for s in (-1, 1):
        for k in range(5):  # a tuft on each shoulder
            p = V3((s*(5.6+.35*k), -1.4+k*.8, 28.3-.25*k)); lock(p, p+V3((s*2.0, .5, -1.6-.3*(k % 2))), .65, 1.15, rank=2)

def arm(s, E, Wr, i, k=1., curl=.9, side=None):
    """a long arm, its fur falling from shoulder to wrist, the bare hand"""
    Sh, E, Wr = V3((s*5.4, .2, 26.6)), V3(E), V3(Wr); pt = weight(i, Sh, 1, 6, k); ptw = weight(i, (0, 0, 999), 0, 1, k)
    def up(X): return cap(X, Sh, E, 2.55, 1.85)
    def lo_(X): return cap(X, E, Wr, 2.0, 1.25)
    f = lambda X: smin(up(X), lo_(X), .6); P = np.array([Sh, E, Wr])
    with ext(tint=2/4): S(f, P.min(0)-3.5, P.max(0)+3.5, .3, 220, colf=grey(.82), part=pt)
    for t in (.02, .3, .58, .83): fur(up, Sh, E, (t,), 8, 3.3, .42, part=pt)
    for t in (.04, .3, .56): fur(lo_, E, Wr, (t,), 7, 3.0 if t < .5 else 2.7, .45, part=pt)
    d = (Wr-E)/np.linalg.norm(Wr-E)
    fur(lo_, E, Wr, (.8,), 7, 1.9, .5, part=pt, shade=.85)
    hand(Wr+d*.3, d, (-s, -.3, .2) if side is None else side, curl, 1.08, ptw)
    for j in range(20):  # long hanging locks, high rank
        t = (j % 10)/10; A_, B_ = (Sh, E) if j < 10 else (E, Wr-d*2)
        p = A_+(B_-A_)*t+V3((s*1.3, R.uniform(-.8, 1.2), 0))
        lock(p, p+V3((s*R.uniform(.5, 1.4), R.uniform(.2, 1.4), -R.uniform(3.0, 5.5))), R.uniform(.7, .95), R.uniform(.9, 1.15), part=(0, k*.8, 0, 0) if i == 1 else (0, 0, k*.8, 0), rank=3)

def leg(s, H, K, A, toe, part):
    H, K, A = V3(H), V3(K), V3(A)
    def th(X): return cap(X, H, K, 2.75, 1.9)
    def sh(X): return cap(X, K, A, 1.85, 1.15)
    f = lambda X: smin(th(X), sh(X), .5); P = np.array([H, K, A])
    with ext(tint=2/4): S(f, P.min(0)-3.5, P.max(0)+3.5, .3, 160, colf=grey(.8), part=part)
    for t in (.12, .45, .72): fur(th, H, K, (t,), 8, 2.9, .4, part=part)
    for t in (.05, .38, .66): fur(sh, K, A, (t,), 6, 2.4, .38, part=part, shade=.92)
    foot(s, A, toe, part)

def foot(s, A, toe, part):
    """a gripping foot: heel, four toes forward, the great toe apart"""
    x, y, z = A; T = V3(toe)
    T_ = [(V3((x+b*s, y-3.0, .9)), V3((x+b*s*1.2, y-4.6-l*.5, .42))) for b, l in ((-.55, .8), (.25, 1.0), (1.0, .7), (1.65, .2))]
    big = (V3((x-s*.9, y-.8, .9)), V3((x-s*2.5, y-2.6, .5)))
    def f(X):
        q = smin(cap(X, (x, y+.6, 1.0), (x+s*.4, y-2.7, .9), 1.25, 1.2), cap(X, (x, y+.2, 1.2), A, 1.05), .6)
        for a, b in T_: q = smin(q, cap(X, a, b, .48, .38), .15)
        q = smin(q, cap(X, (x, y-.2, 1.0), big[0], .8), .3); return smin(q, cap(X, big[0], big[1], .68, .45), .2)
    S(f, (x-4, y-7, -.1), (x+4, y+3, z+1.5), .18, 240, SKIN, part=part, mat='smooth')

def scribe():
    def part(P): o = np.zeros((len(P), 4)); o[:, 3] = .8*np.clip((13-P[:, 2])/10, 0, 1); return o
    for s in (-1, 1): leg(s, (s*2.5, 1.6, 14), (s*4.1, -2.0, 8.4), (s*3.7, 1.0, 2.3), (0, 0, 0), part)
    upper()
    for s in (-1, 1): arm(s, (s*8.9, .8, 18.8), (s*8.5, -1.8, 10.6), 1 if s < 0 else 2)

def scribe_sit():
    for s in (-1, 1): leg(s, (s*2.5, 1.2, 14.0), (s*4.5, -6.8, 13.7), (s*4.2, -7.8, 2.3), (0, 0, 0), None)
    upper()
    for s in (-1, 1): arm(s, (s*7.6, -2.8, 19.6), (s*3.7, -10.4, 23.6), 1 if s < 0 else 2, 0., .75, (-s, 0, .15))
    lathe('wood', [(.1, 9.4), (4.6, 9.5), (5.0, 10.3), (4.7, 11.2), (.1, 11.4)], 20, (0, -1.6, 0), WAL)
    for a in range(4):
        x, y = math.cos(a*math.pi/2+.78), math.sin(a*math.pi/2+.78)
        tube('wood', [(x*4.6, -1.6+y*4.6, .1), (x*3.0, -1.6+y*3.0, 9.6)], .62, 7, WALD, smooth=False)
    flat('wood', 0, -1.6, 4.0, 3.7, .34, WALD, 16)
