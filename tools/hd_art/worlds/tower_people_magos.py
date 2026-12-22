# The master: an old archmage seated, a long white beard, a midnight-blue robe sown with gold stars, a tall hat, a staff whose
# crystal holds a teal light. He wears his own colours (no livery, no rank). Seat at z 12, back at v -7.
from tower_people_parts import *
from tower_people_scribe import hat, lap, rings, far_hat, skin_of, LAP

ROBE, MANTLE, GOLD_, WHITE = '#2c4a96', '#1e3068', '#d8a83a', '#e6e4dc'

def beard(z, see):  # z: the chin. Locks from the cheeks down the breast, lying on what is worn there
    def on(u, h, off): return max(see.front(u, h), 2.6 if h > z-3 else 0)+off
    def mass(X):
        x, y, h = X[0], -X[1], X[2]-z; t = np.clip(-h/13, 0, 1); w = 3.3*(1-t**2)+.4; yc = 2.3+3.6*np.sqrt(t)
        q = (np.sqrt((x/w)**2+((y-yc)/(1.5*(1-.5*t)))**2)-1)*1.1-.16*np.sin(5.5*x+1.3*np.sin(h))*np.clip(-h, 0, 1); return smax(smax(q, h-1.6+1.5*np.exp(-(x/1.3)**2), .5), -13-h, .5)
    sdf('cloth', mass, (-4.2, -9, z-14), (4.2, 0, z+3), .27, '#d4d2ca', ratio=.1)
    for i, u in enumerate(np.linspace(-2.7, 2.7, 11)):
        k = 1-(u/3.4)**2; L = 6+9*k+1.2*math.sin(i*2.6); w = .45*math.sin(i*1.9)
        P = [(u, 2.4+.4*k, z+1.3-1.2*k)]
        for f in (.25, .55, .8, 1.0):
            h = z-L*f; x = u*(1-.55*f)+w*math.sin(f*7); P.append((x, on(x, h, .9+1.4*k*math.sin(math.pi*min(.8, f))), h))
        lock(P, .62, WHITE if i % 3 else '#cfccc2', 5, 3)
    for s in (-1, 1):  # the moustache, the brows' tufts
        lock([(s*.1, 3.55, z+2.5), (s*1.4, 3.6, z+2.0), (s*2.5, 3.5, z+.6), (s*3.3, 3.5, z-1.8), (s*3.2, 3.9, z-3.6)], .55, WHITE, 6, 3)
        lock([(s*.45, 3.1, z+5.1), (s*1.5, 3.2, z+5.45), (s*2.6, 2.3, z+4.8)], .3, WHITE, 4, 3)

def locks_behind(z):  # long white hair over the collar
    def f(X):
        x, y, h = X[0], X[1], X[2]-z; a = np.arctan2(x, -y)
        q = ell(X, (0, .9, z+3.9), (3.5, 3.3, 4.3))-.16*np.sin(13*a+h*.8)*ramp(y, -1, 1)
        q = smin(q, ell(X, (0, 2.6, z), (3.6, 1.8, 4)), 1.2); return smax(q, -ell(X, (0, -2.6, z+2.6), (3.4, 3.2, 4.2)), .35)
    sdf('cloth', f, (-5, -3.6, z-5), (5, 5.4, z+9), .3, '#d4d2ca', ratio=.07)
    for i, a in enumerate(np.linspace(1.6, 2*math.pi-1.6, 9)):
        s, c = math.sin(a), math.cos(a); w = .4*math.sin(i*1.7)
        lock([(3.1*s, 3.1*c-.8, z+4), (3.7*s+w, 3.9*c-1.0, z+1), (3.6*s-w, 4.5*c-1.0, z-2.5), (3.9*s+w, 4.7*c-1.0, z-5)], .6, WHITE)

MLAP = ((0, 18.2, 9.3, 7.6), (-1.0, 17.0, 9.6, 6.6), (-3.8, 15.8, 9.7, 3.5), (-7.0, 15.6, 9.5, 3.2), (-10.0, 15.4, 9.3, 3.2), (-12.0, 14.3, 9.2, 3.2),
        (-12.7, 12.0, 9.0, 2.9), (-12.7, 8.5, 9.2, 2.7), (-12.8, 5.6, 9.7, 3.0), (-12.9, 4.2, 10.0, 3.2), (-13.0, 3.1, 10.3, 3.4), (-13.1, 2.2, 10.6, 3.6), (-13.2, 1.3, 10.9, 3.8))

def magos():
    sh, bz = 33., 18.
    with at(tr(0, -.5, 0)):
        o = tailor(((-10.6, -10.6, 21.4), (13.2, -7.4, 27)), sh, 1.3, True, bz, 1.2, cape=10, gap=26); lap(o, MLAP, ((7.2, 15.0), (4.4, 12.4))); p, V = o['skirt'], o['skirtV']; hem = o['hem']; trunk = o['trunk']
        sk, U = p, V; n = sk.n-1
        C.sew(sk, U, col=ROBE, part=hem, shade=shaded(.35), inside=2, thick=.4)
        C.sew(sk, U, col=GOLD_, part=hem, rows=(n-2, n), proud=.14, thick=.4, inside=False); C.sew(sk, U, col=GOLD_, part=hem, rows=(n-4, n-3), proud=.16, thick=.25, inside=False)
        for i, c, r in ((3, 2, .9), (3, -2, .8), (6, 6, 1.0), (6, -6, 1.1), (7, 0, .7), (3, 8, .8), (3, -9, .9), (8, 4, 1.0), (8, -5, .9)):
            M.append(M[-1] @ onto(U, sk, i, c % sk.m, .2)); star(r, .3); M.pop()
        sdf('cloth', lambda X: smax(trunk(X)-.14*np.sin(9*np.arctan2(X[0], -X[1]))*np.exp(-((X[2]-bz-2)/2)**2), np.maximum(bz-1-X[2], X[2]-sh-1.6), .3), (-13, -9, bz-1.2), (13, 9, sh+2.2), .45, ROBE, ratio=.07)
        for s, q, W_, S, E, Wr, d in o['arms']:
            a, A = thin(q, W_, [0, 2, 5, 9, 13, 16, 19, 22, 25, 27, 29], list(range(0, q.m, 2)))
            C.sew(a, A, col=ROBE, part=o['sleeve'](s, S), shade=shaded(.2), thick=.35, rows=(0, a.n-2), inside=2); C.sew(a, A, col=GOLD_, part=o['sleeve'](s, S), shade=shaded(.4), thick=.4, proud=.14, rows=(a.n-2, a.n-1))
        cp, CV = thin(o['cape'], o['capeV'], [0, 3, 7, 11, 16, 21, 26, 29, 31], every(o['cape'].m, 4)); n, m = cp.n-1, cp.m-1; lift = o['lift']
        C.sew(cp, CV, col=MANTLE, part=lift, shade=shaded(.45), thick=.4, inside=3); C.sew(cp, CV, col=GOLD_, part=lift, rows=(n-1, n), proud=.2, thick=.4, inside=False)
        for c in ((0, 1), (m-1, m)): C.sew(cp, CV, col=GOLD_, part=lift, cols=c, proud=.18, thick=.4, inside=False)
        for i, c in ((5, 5), (5, m-5), (6, 11), (6, m-11), (4, m//2), (6, m//2-5), (6, m//2+5)):
            M.append(M[-1] @ onto(CV, cp, i, c, .25)); star(1.0, .3); M.pop()
        see = Seen(*o['on'], C.solid(trunk, (-13, -9, bz-1), (13, 9, sh+3), .5))
        th = np.linspace(0, 2*math.pi, 33)[:-1]; sweep('leather', [(1.02*9.1*math.sin(a), .87*9.1*math.cos(a)-.1, bz-.1) for a in th], [(-.3, -1.1), (.3, -1.1), (.5, 0), (.3, 1.1), (-.3, 1.1)], (0, 0, 1), '#8a6418', closed=True)
        with ext(e=.45), at(tr(0, .87*9.1+.8, bz)): lathe('smooth', [(.02, -1.2), (1.1, 0), (.02, 1.2)], 8, (0, 0, 0), '#35d8c4', jit=0)
        with ext(part=(1, 0, 0, 0)), at(tr(0, .2, 0)):
            with at(tr(0, 0, sh+1.6), sc(1.12), tr(0, 0, -sh-1.6)): head(sh+1.6, old=True, col='#d09c7c', ratio=.13)
        with ext(part=(1, 0, 0, 0)):
            with at(tr(0, .2, 0)): locks_behind(sh+2); beard(sh+1.8, see)
            with at(tr(0, .2, sh+8.8), sc(1.16), tr(0, 0, -sh-8.8)): hat(sh+7.8, ('#2c4a96', '#8a6418', GOLD_))
        for s, q, U_, S, E, W, d in o['arms']:
            with ext(part=(0, .4, 0, 0) if s < 0 else (0, 0, .4, 0)):
                with at(tr(*(np.array((W[0], -W[1], W[2]))*(-.25))), sc(1.25)):
                    hand(W+d*1.0, d, (-s, 0, .25) if s < 0 else (0, 0, 1), 1.7 if s > 0 else .7, '#d09c7c')
                if s > 0: g = W+d*3.2  # the staff goes through this fist
        X, Y = g[0], -g[1]-.2
        with ext(part=(0, 0, .4, 0)):
            tube('wood', [(X+.3, Y, .2), (X-.1, Y, 12), (X+.15, Y, 27), (X-.2, Y, 40), (X, Y, 49)], .75, 8, '#5a3a22', 4)
            for z in (1, 22, 47.6): lathe('metal', [(.8, 0), (1.15, .3), (1.15, 1.1), (.8, 1.4)], 12, (X, Y, z), GOLD_)
            for i in range(4):
                a = i*math.pi/2+.5; c, s = math.cos(a), math.sin(a); tube('metal', [(X+.6*c, Y+.6*s, 48.6), (X+2.4*c, Y+2.4*s, 51), (X+2.2*c, Y+2.2*s, 54), (X+.9*c, Y+.9*s, 55.6)], .3, 5, GOLD_, 3)
            with ext(e=.45): lathe('smooth', [(.02, -3.2), (1.75, -.6), (1.45, 1.6), (.02, 4.2)], 6, (X, Y, 53.2), '#35d8c4', jit=0)
    for s in (-1, 1):  # slippers, their points curled
        x = s*4.0; a = (x, -12.6, 1.5); b = (x+s*.6, -17.4, 1.4); e = (x+s*.9, -18.6, 3.0)
        sdf('leather', lambda X: smax(smin(cap(X, a, b, 1.9, 1.3), cap(X, b, e, 1.1, .25), .5), .05-X[2], .15), (x-3, -20, -.1), (x+3.5, -10, 5), .35, '#8a6418', ratio=.1)

def magos_far():
    sh, bz = 33., 18.; G_ = ({}, GOLD_)
    with at(tr(0, -.5, 0)):
        o = {'on': [None, None]}; lap(o, tuple(MLAP[i] for i in (0, 2, 4, 7, 11, 12)), ((7.2, 15.0), (4.4, 12.4)), m=10); p = o['skirt']; n = p.n-1
        skin_of(p, ROBE, (0, n-1), o['hem']); skin_of(p, GOLD_, (n-1, n), o['hem'], .12)
        rings(((sh+2, 3, 2.8, 0), (sh-2, 9, 6, -.3), (bz, 9.3, 7.6, 0)), ROBE, 8)
        rings(((sh+2.4, 3.3, 3.2, -.3), (sh, 11.4, 7.4, -.4), (sh-5.6, 13.2, 8.6, -.4)), MANTLE); rings(((sh-5.6, 13.25, 8.65, -.4), (sh-6.8, 13.6, 8.9, -.4)), GOLD_, proud=.12)
        lathe('leather', [(8.8, -.9), (9.1, 0), (8.8, .9)], 7, (0, -.4, bz), '#8a6418', jit=0)
        with ext(e=.45): ball((0, 9.6, bz), 1.3, '#35d8c4', 'smooth', 4, 4)
        for s in (-1, 1):
            W = (-10.6, 10.6, 21.4) if s < 0 else (13.2, 7.4, 27)
            with ext(part=(0, .4, 0, 0) if s < 0 else (0, 0, .4, 0)):
                sweep('cloth', [(s*8, 0, sh-2), (s*11.5, 1, sh-8), (W[0]*.95, W[1]-2, W[2])], circ(1, 5), None, ROBE, rad=[2.8, 2.9, 3.5])
                sweep('cloth', [(W[0]*.95, W[1]-2.5, W[2]), (W[0]*.96, W[1]-1.2, W[2])], circ(1, 5), None, GOLD_, rad=[3.7, 3.7])
                ball((W[0], W[1], W[2]), 1.6, '#d09c7c', 'smooth', 4, 4)
        with ext(part=(1, 0, 0, 0)):
            ball((0, .4, sh+5.8), 3.6, '#d09c7c', 'smooth', 6, 5); ball((0, -1, sh+5), 4, '#d4d2ca', 'cloth', 5, 5)
            for s in (-1, 1): box('smooth', s*1.3-.4, s*1.3+.4, 3.7, 4.2, sh+5.6, sh+6.3, '#201410', 0)
            sweep('cloth', [(0, 3.4, sh+4.6), (0, 6, sh+1), (0, 8, sh-4), (0, 9, sh-11)], circ(1, 6), None, WHITE, rad=[2.6, 3.0, 2.2, .3])
        far_hat(sh+8.8, ({}, '#2c4a96'), ({}, '#8a6418'), G_)
        X, Y = 14.3, 9.6
        with ext(part=(0, 0, .4, 0)):
            tube('wood', [(X, Y, .2), (X, Y, 49)], 1.1, 5, '#5a3a22', 1)
            lathe('metal', [(1.2, 0), (1.9, .8), (1.2, 1.6)], 5, (X, Y, 47), GOLD_, jit=0)
            with ext(e=.45): lathe('smooth', [(.02, -3.6), (2.5, -.4), (2.0, 2), (.02, 4.6)], 4, (X, Y, 52.4), '#35d8c4', jit=0)
    for s in (-1, 1): box('leather', s*4.2-1.6, s*4.2+1.6, 10, 18, 0, 2.6, '#8a6418', 0)
