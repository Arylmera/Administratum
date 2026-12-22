# Arcane Tower's watchman: a weathered lookout, hooded in a heavy brown cloak, a lantern staff at his +u side, an hourglass at the belt.
from kit import *
from tower_people_parts import *

CLOAK, LINE, TUNIC, HIDE, FACE, GRIZ = '#73492a', '#3d2614', '#4a4632', '#382314', '#bd8663', '#a89a88'

def hood(z):
    def f(X):
        c = (0, .55, z+4.7); q = ell(X, c, (4.15, 4.3, 4.55)); q = smin(q, cap(X, (0, 3.0, z+7.6), (0, 6.6, z+2.2), 2.1, .4), 1.4)  # its point, hanging behind
        h = X[2]-z; a = np.arctan2(X[0], X[1]-.55); q = q-.17*np.sin(7*a+h*.9)*np.exp(-((h-2.2)/2.6)**2)  # gathers at the nape
        q = smax(q, -ell(X, (0, .4, z+4.55), (3.6, 3.75, 3.95)), .15)
        q = smax(q, (-2.3-.4*np.clip(h-4.6, -1, 4)+.11*X[0]**2)-X[1], .2)  # the opening, overhanging the brow
        return smax(q, z-.3-X[2], .2)
    def col(P): return hexc(CLOAK)*(ramp(np.sqrt((P[:, 0]/3.9)**2+((P[:, 1]-.55)/4.0)**2+((P[:, 2]-z-4.6)/4.25)**2), .9, 1.0)[:, None]*.55+.45)  # its lining in shade
    sdf('cloth', f, (-4.8, -4.6, z-.6), (4.8, 7.8, z+10.4), .24, CLOAK, colf=col, ratio=.065)
    rim = [(3.55*math.sin(a), -(-2.3-.4*max(-1, min(4, 4.15*math.cos(a)))+.11*(3.55*math.sin(a))**2), z+4.65+4.15*math.cos(a)) for a in np.linspace(-2.45, 2.45, 17)]
    loop(rim, .3, '#5a3820', 'cloth', 4, 2)  # its rolled hem

def face(z):  # weather on him: the creases, and a short grizzled beard
    head(z, col=FACE, h=.21, ratio=.085)
    for s in (-1, 1):
        loop([(s*.55, 3.12, z+3.0), (s*1.15, 2.85, z+2.35), (s*1.3, 2.55, z+1.6)], .055, '#8a5a40', 'smooth', 3, 2)
        loop([(s*.3, 3.0, z+2.4), (s*.85, 2.95, z+2.2), (s*1.45, 2.4, z+1.55)], .16, GRIZ, 'cloth', 3, 2)  # moustache
        for k, (u, v, h) in enumerate(((2.55, .9, 2.5), (2.3, 1.55, 1.75), (1.85, 2.0, 1.15), (1.2, 2.5, .75), (.55, 2.75, .55), (0, 2.8, .5))):
            lock([(s*u, v-.1, z+h+.45), (s*u*1.03, v+.2, z+h-.15), (s*u*.92, v+.2, z+h-1.0-.12*k)], .56, GRIZ if k % 2 else '#8a7a68', 4, 3)
    loop([(-1.3, 2.75, z+5.75), (0, 2.98, z+5.85), (1.3, 2.75, z+5.75)], .045, '#8a5a40', 'smooth', 3, 2)

def lantern(c):
    u, v, z = c
    with ext(e=.85): lathe('smooth', [(.02, -1.2), (.75, -.5), (.55, .4), (.02, 1.5)], 7, c, '#ffc860', jit=0)
    for dz, p in ((-2.1, [(.02, 0), (1.5, .2), (1.75, .7), (1.4, .8)]), (1.7, [(1.9, 0), (1.3, .7), (.35, 1.4), (.02, 1.6)])): lathe('metal', p, 8, (u, v, z+dz), '#4a3a20')
    for i in range(4): a = i*math.pi/2+math.pi/4; tube('metal', [(u+1.4*math.cos(a), v+1.4*math.sin(a), z-1.4), (u+1.4*math.cos(a), v+1.4*math.sin(a), z+1.8)], .17, 4, GOLDEN, 1)

def hourglass():
    for dz in (-2.0, 1.6): lathe('wood', [(.02, 0), (1.35, .05), (1.35, .45), (.02, .5)], 10, (0, 0, dz), '#5a3a22')
    lathe('smooth', [(.95, -1.5), (.85, -.9), (.18, 0), (.85, .9), (.95, 1.6)], 10, (0, 0, 0), '#bcd4dc', jit=0)
    lathe('smooth', [(1.0, -1.5), (.6, -.8), (.02, -.55)], 10, (0, .06, 0), '#e0b050', jit=0)
    for a in (.5, 2.6, 4.7): tube('metal', [(1.2*math.cos(a), 1.2*math.sin(a), -1.6), (1.2*math.cos(a), 1.2*math.sin(a), 1.65)], .14, 4, GOLDEN, 1)

def watch():
    sh, bz = 32., 20.
    o = tailor(((-4.6, -7.4, sh-11), (9.6, -5.6, sh-6)), sh, 1.05, False, bz, 6.5, cape=23.5, gap=44); p, V = o['skirt'], o['skirtV']; hem = o['hem']; trunk = o['trunk']
    cols = [j for j in (*range(p.m*18//25, p.m, 4), *range(0, p.m*7//25+1, 4))]  # the tunic's front only: its back is never seen, and would push through the cloak
    sk, U = thin(p, V, [0, 6, 12, 18, 24, 30, 36, 39], cols); sk.closed = False; n = sk.n-1
    C.sew(sk, U, col=TUNIC, part=hem, shade=shaded(.4), inside=2, thick=.35)
    C.sew(sk, U, col=HIDE, part=hem, rows=(n-1, n), proud=.14, thick=.35, inside=False)
    sdf('cloth', lambda X: smax(trunk(X)-.15*np.sin(9*np.arctan2(X[0], -X[1]))*np.exp(-((X[2]-bz-1.6)/1.6)**2), np.maximum(np.maximum(bz-1-X[2], X[2]-sh-1.4), X[1]-1.5), .3), (-10, -7, bz-1.2), (10, 7, sh+2), .6, TUNIC, ratio=.06)
    for s, q, W_, S, E, Wr, d in o['arms']:
        a, A = thin(q, W_, [0, 4, 9, 14, 18, 22, 25, 27, 29], list(range(0, q.m, 4)))
        C.sew(a, A, col=TUNIC, part=o['sleeve'](s, S), shade=shaded(.25), thick=.32, rows=(0, a.n-2), inside=1); C.sew(a, A, col=HIDE, part=o['sleeve'](s, S), thick=.4, proud=.14, rows=(a.n-2, a.n-1), inside=False)
    cp, CV = thin(o['cape'], o['capeV'], [0, 2, 5, 9, 13, 18, 23, 28, 29, 31], every(o['cape'].m, 3)); n, m = cp.n-1, cp.m-1; lift = o['lift']
    CV = CV.copy()
    for _ in range(4): CV[4:, 1:-1] = (CV[4:, :-2]+2*CV[4:, 1:-1]+CV[4:, 2:])/4  # its folds eased to what the drawn panel can hold
    drop = ramp(sh-3-CV[:, :, 2], 0, 6); z0 = sh-3  # down to the calves, its hem level all round
    k = np.clip((z0-8.5)/np.maximum(z0-CV[-1:, :, 2], 1), .9, 1.7); CV[:, :, 2] = np.where(CV[:, :, 2] < z0, z0-(z0-CV[:, :, 2])*k, CV[:, :, 2])
    x, y, z = CV[:, :, 0], CV[:, :, 1], CV[:, :, 2]; b = np.arctan2(x, y); r = np.hypot(x, y)  # b: 0 at the back
    Z = [8.5, 14, 20, 26, 30, 34]; rx = np.interp(z, Z, [11.6, 11, 10.2, 9.2, 8, 4]); ry = np.interp(z, Z, [9.6, 9, 8.2, 7.2, 6, 3])
    r = np.maximum(r, 1/np.sqrt((np.sin(b)/rx)**2+(np.cos(b)/ry)**2))*(1+drop*.11*(1+np.cos(11*b)))  # outside the body everywhere, in deep folds that only stand out
    CV[:, :, 0], CV[:, :, 1] = r*np.sin(b), r*np.cos(b)
    up = np.stack([0*b[0], 0*b[0], sh+1.6+3*np.clip(np.cos(b[0]), 0, 1)], 1)[None]  # its neck drawn up inside the hood, low at the throat
    top = lambda A: np.concatenate([A[:1]*(.62, .62, 0)+up, A])
    CV = top(CV); cp.V = top(cp.V); cp.n += 1; n = cp.n-1
    C.sew(cp, CV, col=CLOAK, part=lift, shade=shaded(.4), thick=.5, inside=5)
    C.sew(cp, CV, col=LINE, part=lift, rows=(n-1, n), proud=.14, thick=.5, inside=False)
    for c in ((0, 1), (m-1, m)): C.sew(cp, CV, col=LINE, part=lift, rows=(0, n-1), cols=c, proud=.14, thick=.5, inside=False)
    with ext(tint=TR, rank=2): C.sew(cp, CV, part=lift, rows=(n-2, n-1), proud=.2, thick=.3, inside=False)
    C.sew(cp, CV, col='#7c5030', part=lift, shade=shaded(.4), rows=(0, 3), proud=.65, thick=.4, inside=False)  # the hood's cloth, fallen on his shoulders
    loop([(q[0]*1.04, -q[1]*1.04, q[2]+.25) for q in CV[3]], .3, '#5a3820', 'cloth', 4, 1)
    see = Seen(*o['on'][:-1], C.cloth_as(cp, CV, .15), C.solid(trunk, (-10, -8, bz-1), (10, 8, sh+3), .5))
    # the belt, its buckle, the hourglass hung from it, a pouch
    th = np.linspace(-1.9, 1.9, 17); sweep('leather', [(1.06*6.7*math.sin(a), .93*6.7*math.cos(a)-.1, bz-.1) for a in th], [(-.3, -.9), (.45, 0), (-.3, .9)], (0, 0, 1), HIDE)
    v = .93*6.7+.4
    with at(tr(0, v, bz-.1)): ring('metal', [(-1.2, -1.1), (1.2, -1.1), (1.2, 1.1), (-1.2, 1.1)], [(-.65, -.55), (.65, -.55), (.65, .55), (-.65, .55)], 0, .55, GOLDEN)
    with at(tr(-3.5, v+.9, bz-4)): hourglass()
    loop([(-3.5, v-.1, bz), (-3.5, v+.7, bz-2.0)], .22, HIDE, 'leather', 4, 2)
    with at(tr(5.0, 4.6, bz-2.4), rot('z', .8)): box('leather', -1.3, 1.3, 0, 1.6, -1.8, 1.4, '#5a3820', .6)
    # the clasp at the throat, and his rank on the cloak's back
    for s in (-1, 1): ball((s*1.9, see.front(s*1.9, sh+.4)+.3, sh+.4), .7, GOLDEN, 'metal', 8, 5)
    loop([(-1.9, see.front(-1.9, sh+.4)+.4, sh+.4), (0, see.front(0, sh-.6)+.5, sh-.6), (1.9, see.front(1.9, sh+.4)+.4, sh+.4)], .18, GOLDEN, 'metal', 4, 3)
    z = sh-5; y = min(see.back(u, z+w) for u in (-1.5, 0, 1.5) for w in (-1.4, 0, 1.4))-.3
    with at(tr(0, y, z), rot('z', math.pi)):
        with ext(rank=2): star(1.8, .35, BRIGHT, 'smooth')
        with ext(rank=3): sweep('metal', [(2.6*math.cos(a), .1, 2.6*math.sin(a)) for a in np.linspace(0, 2*math.pi, 17)[:-1]], circ(.25, 4), None, GOLDEN, closed=True)
    # the hood's fall on the shoulders
    with ext(part=(1, 0, 0, 0)):
        face(sh+1.7); hood(sh+1.7)
    # hands, and the staff through the +u fist
    for s, q, U_, S, E, W, d in o['arms']:
        with ext(part=(0, .5, 0, 0) if s < 0 else (0, 0, .5, 0)):
            hand(W+d*1.0, d, (-s, 0, .25) if s < 0 else (0, 0, 1), .8 if s < 0 else 1.7, FACE)
            if s > 0: g = W+d*3.0
    X, Y = g[0], -g[1]-.2
    with ext(part=(0, 0, .5, 0)):
        tube('wood', [(X+.2, Y, .2), (X-.1, Y, 13), (X+.15, Y, 29), (X, Y, 43), (X+1, Y, 46.4), (X+2.9, Y, 47), (X+4, Y, 45.4)], .68, 7, '#54361e', 2)
        for z in (1, 40): lathe('metal', [(.75, 0), (1.05, .25), (1.05, 1.0), (.75, 1.25)], 9, (X, Y, z), '#4a3a20')
        loop([(X+4, Y, 45.4), (X+4, Y, 43.7)], .15, GOLDEN, 'metal', 4, 2); lantern((X+4, Y, 40.6))
    for s in (-1, 1):  # boots, their tops turned down
        x = s*3.0
        def boot(Q):
            q = smin(cap(Q, (x, 0, 1.3), (x+s*.4, -3.8, 1.2), 1.7, 1.35), cap(Q, (x, .2, 1.3), (x, 0, 9), 1.65, 2.0), .8); return smax(q, .05-Q[2], .15)
        sdf('leather', boot, (x-2.6, -5.8, -.1), (x+2.6, 2.6, 11.5), .34, HIDE, ratio=.055)
        lathe('leather', [(2.0, 0), (2.4, .25), (2.35, 1.4), (1.9, 1.6)], 10, (x, -.05, 7.8), '#5a3820')
