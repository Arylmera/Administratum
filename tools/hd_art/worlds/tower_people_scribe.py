# The apprentice: a young magic student under a bent wide-brimmed pointed hat, in a robe that falls in folds, a short mantle
# and a stole of the department's colour. A crystal at the hat's tip glows in the model's colour; the rank is what is sewn on.
from tower_people_parts import *
from figures import ribbon

def hat(z, own=None):  # z: the brim's middle; own: (felt, band, edge) colours, for the master who wears no livery and no rank
    paint = lambda t, i: (dict(tint=0), own[i]) if own else (dict(tint=t), '#ffffff')
    rb = 9/15
    def at_(r, c):
        a = 2*math.pi*(1-c); s, f = math.sin(a), math.cos(a)
        if r <= rb+1e-6:
            t = 1-r/rb; bend = max(0, t-.55)/.45
            q = 3.72*(1-t)**.85+.16; q *= 1-.14*math.exp(-((t-.5)/.07)**2)*(.6-.4*f); q += (.12*math.sin(3*a+9*t)+.07*math.sin(5*a-17*t))*min(1, 4*t*(1-t))
            x, y, h = 4.6*t**2.6+q*s, 3.6*t**2.4-q*f, 13.2*t-3.6*bend**2
        else:
            g = (r-rb)/(1-rb); q = 3.72+4.4*g
            x, y = q*s*1.04, -q*f; h = .15+.7*g*max(0, f)**2-1.25*g*g*(1-max(0, f))+.42*g*g*math.sin(3*a+1.1)
        return (x, y+.35, z+h-.16*y)
    p = C.Panel(16, 28, at_, True); V = p.V
    head_ = lambda P: np.stack([np.ones(len(P)), *[np.zeros(len(P))]*3], 1)
    with ext(part=(1, 0, 0, 0)):
        e, c = paint(MA, 0)
        with ext(**e): C.sew(p, V, col=c, thick=.32, part=head_, rows=(0, 14), shade=shaded(.45))
        e, c = paint(TR, 2)
        with ext(**e): C.sew(p, V, col=c, thick=.34, proud=.03, part=head_, rows=(14, 15), shade=shaded(.6))
        e_, c_ = paint(RO, 1)
        with ext(**e_): C.sew(p, V, col=c_, thick=.2, proud=.2, part=head_, rows=(7, 8), inside=False)  # the band
        with ext(**e): sweep('cloth', [(x, -y, z_) for x, y, z_ in V[-1]], circ(.24, 6), None, c, closed=True); sweep('cloth', [(x*1.05, -(y*1.05), z_+.05) for x, y, z_ in V[8]], circ(.2, 5), None, c, closed=True)
        if own:
            for i, j, r in ((5, 0, 1.3), (8, 4, .8), (8, 24, .8), (3, 2, .6), (6, 14, 1.2), (12, 9, .7), (12, 20, .7)):
                M.append(M[-1] @ onto(V, p, i, j, .16)); star(r, .25); M.pop()
        for j, back in (() if own else ((0, False), (14, True))):
            M.append(M[-1] @ onto(V, p, 5, j, .14))
            with ext(rank=2):
                star(1.75 if back else 1.35, .3, BRIGHT, 'smooth')
            with ext(rank=3):
                with at(tr(0, .22, 0)): star(2.15 if back else 1.65, .3, GOLDEN)
                if back:
                    with ext(e=STORM): ball((0, .75, 0), .7, '#ffffff', 'smooth', 8, 6)
                    sweep('metal', [(2.55*math.cos(a), .15, 2.55*math.sin(a)) for a in np.linspace(math.pi*.72, math.pi*2.28, 20)], circ(.24, 6), None, GOLDEN, rad=[.35+.9*math.sin(math.pi*i/19) for i in range(20)])
            M.pop()
        tip = V[0].mean(0); T = (tip[0], -tip[1], tip[2])  # the crystal hung at the tip: the model's colour
        loop([T, (T[0]+.25, T[1]-.5, T[2]-.7), (T[0]+.3, T[1]-.6, T[2]-1.5)], .1, GOLDEN, 'metal', 4)
        c = (T[0]+.3, T[1]-.65, T[2]-2.7)
        with ext(e=.45 if own else STORM): lathe('smooth', [(.02, -1.1), (.82, -.05), (.55, .65), (.02, 1.0)], 6, c, '#35d8c4' if own else '#ffffff', jit=0)
        lathe('metal', [(.58, .62), (.66, .82), (.3, 1.15), (.1, 1.25)], 6, c, GOLDEN)

def hair(z):  # brown locks under the brim: a mass behind, strands to the nape, two before the ears, a fringe
    def f(X):
        x, y, h = X[0], X[1], X[2]-z; a = np.arctan2(x, -y)
        q = ell(X, (0, .75, z+4.7), (3.35, 3.4, 3.35))-.14*np.sin(11*a+h*.9)*ramp(y, -1, 1)-.1*np.sin(23*a-h)
        q = smax(q, -ell(X, (0, -2.6, z+2.9), (3.3, 3.2, 3.9)), .35); return smax(q, z+1.9+1.2*np.exp(-((y-.5)/1.5)**2)*ramp(np.abs(x), 1.5, 3)-X[2], .25)
    sdf('cloth', f, (-4, -3.6, z), (4, 4.6, z+8.6), .26, HAIR, ratio=.07)
    for i, a in enumerate(np.linspace(1.75, 2*math.pi-1.75, 15)):
        s, c = math.sin(a), math.cos(a); k = 1+.09*math.sin(i*2.3); w = .35*math.sin(i*1.7)
        lock([(3.0*s, 3.1*c-.7, z+4.6), (3.45*s+w*.3, 3.55*c-.75, z+2.6), (3.2*s+w, 3.3*c-.9, z+1.1*k), (3.55*s+w*.6, 3.7*c-1.0, z+.2*k)], .55, HAIR if i % 3 else '#6e462a')
    for s in (-1, 1):
        lock([(s*2.4, 2.0, z+6.2), (s*2.95, 1.6, z+4.6), (s*2.75, 1.75, z+3.0), (s*3.0, 1.45, z+1.7)], .42, HAIR)
        for i, (u, dz) in enumerate(((.35, 0), (1.2, -.15), (2.0, -.4))): lock([(s*u*.35, 2.0, z+7.3), (s*u, 3.15-i*.2, z+6.35), (s*(u+.55), 3.05-i*.3, z+5.6+dz), (s*(u+.85), 2.75-i*.3, z+5.4+dz)], .42, HAIR if (i+s) % 2 else '#6e462a')

# A seated robe is drawn, not let fall: down from the waist, level along the thighs, over the knees, down to the feet. From
# the side an L, the stool seen under it. Each row: (y, z) of its middle and its half width and depth; y is to the back.
LAP = ((0, 18.2, 6.5, 5.6), (-.8, 16.8, 7.0, 5.2), (-3.0, 14.7, 7.3, 3.3), (-6.0, 14.4, 7.3, 3.1), (-9.2, 14.2, 7.3, 3.2), (-11.2, 13.2, 7.3, 3.2),
       (-11.9, 11.2, 7.2, 2.9), (-11.9, 8.4, 7.4, 2.7), (-12.0, 6.0, 7.8, 2.9), (-12.2, 4.8, 8.1, 3.1), (-12.3, 4.0, 8.35, 3.25), (-12.4, 3.3, 8.6, 3.4), (-12.5, 2.6, 8.9, 3.6))

def lap(o, rows=LAP, rear=((5.6, 14.0), (3.4, 10.6)), m=36):  # rear: where the seat's back comes down, rows 1 and 2  # the seated skirt in place of the fallen one, for what is laid on it after too
    def at_(r, c):
        i = int(round(r*(len(rows)-1))); y, z, rx, ry = rows[i]; t = np.subtract(rows[min(i+1, len(rows)-1)][:2], rows[max(i-1, 0)][:2]); t = t/np.linalg.norm(t)
        a = 2*math.pi*(1-c); s, f = math.sin(a), math.cos(a); x = math.copysign(abs(s)**.7, s)*rx; d = math.copysign(abs(f)**.7, f)*ry
        k = 1+.07*math.sin(11*a)*min(1, i/5); d -= .7*math.exp(-(x/1.7)**2)*max(0, f)*(2 <= i <= 5)  # the folds; the dip between the knees
        if f < 0 and i in (1, 2): g = abs(f)**.7; return (x*k, y+(rear[i-1][0]-y)*g, z+(rear[i-1][1]-z)*g)
        return (x*k, y+t[1]*d*k, z-t[0]*d*k)  # the front of a row turns up along the lap
    p = C.Panel(len(rows), m, at_, True); V = p.V
    V[:, :, 1:] = np.minimum.accumulate(V[:, :, 1:], 0)  # no fold back on itself in the angle of the lap
    o['skirt'], o['skirtV'] = p, V; o['on'][1] = C.cloth_as(p, V)
    o['hem'] = lambda P: np.stack([np.zeros(len(P))]*3+[ramp(-P[:, 2], -10, -.5)], 1)

def body(sh=31., seat=False):  # the robe, the mantle, the stole, the belt, the shoes. Arms turn at sh
    bz = 18. if seat else 21.; W2 = ((-4.4, -12.4, sh-7.6), (4.4, -12.4, sh-7.6)) if seat else ((-6.6, -3.2, sh-12), (6.6, -3.2, sh-12))
    o = tailor(W2, sh, .9, seat, bz, 1.2, k=1, cape=6.2, gap=16)
    if seat: lap(o)
    p, V = o['skirt'], o['skirtV']; hem = o['hem']; trunk = o['trunk']
    sk, U = (p, V) if seat else thin(p, V, [0, 3, 7, 11, 15, 20, 25, 30, 31, 33, 34, 37, 39], list(range(0, p.m, 3)))
    n = sk.n-1
    with ext(tint=MA):
        C.sew(sk, U, part=hem, shade=shaded(.35), rows=(0, n-1), inside=2 if seat else 4, thick=.35)
        def chest(X):  # the trunk, its creases at the waist and from the shoulders
            a = np.arctan2(X[0], -X[1]); h = X[2]-bz
            return smax(trunk(X)-.16*np.sin(7*a+h*1.7)*np.exp(-((h-1.8)/1.7)**2)-.12*np.sin(13*a)*np.exp(-((h-.6)/1.1)**2), np.maximum(bz-1-X[2], X[2]-sh-1.6), .25)
        sdf('cloth', chest, (-10, -7, bz-1.2), (10, 7, sh+2.2), .42, colf=lambda P: np.ones((len(P), 3)), ratio=.07)
        for s, q, W_, S, E, Wr, d in o['arms']:
            a, A = thin(q, W_, [0, 2, 5, 9, 12, 14, 16, 18, 21, 24, 26, 27, 29], list(range(0, q.m, 2))); C.sew(a, A, part=o['sleeve'](s, S), shade=shaded(.22), thick=.3, rows=(0, 11), inside=2)
            with ext(tint=TR): C.sew(a, A, part=o['sleeve'](s, S), shade=shaded(.4), thick=.34, proud=.1, rows=(11, 12))
    with ext(tint=TR): C.sew(sk, U, part=hem, rows=(n-1, n), proud=.1, thick=.34)
    with ext(tint=RO, rank=2): C.sew(sk, U, part=hem, rows=(n-3, n-2), proud=.22, thick=.2, inside=False)
    with ext(tint=TR, rank=3): C.sew(sk, U, part=hem, rows=(n-5, n-4), proud=.2, thick=.2, inside=False)
    # the mantle, in the second colour, short over the shoulders
    cp, CV = thin(o['cape'], o['capeV'], [0, 3, 7, 11, 16, 21, 26, 29, 31], every(o['cape'].m, 4)); n, m = cp.n-1, cp.m-1; lift = o['lift']
    with ext(tint=RO): C.sew(cp, CV, part=lift, shade=shaded(.45), rows=(0, n-1), thick=.36, proud=.06, inside=3)
    with ext(tint=TR):
        C.sew(cp, CV, part=lift, rows=(n-1, n), proud=.2, thick=.36)
        for c in ((0, 1), (m-1, m)): C.sew(cp, CV, part=lift, rows=(0, n-1), cols=c, proud=.18, thick=.34)
    see = Seen(*o['on'], C.solid(trunk, (-10, -8, bz-1), (10, 8, sh+3), .5))
    # the collar: standing, open in a V before
    def collar(X):
        a = np.arctan2(X[0], -X[1]); r = np.sqrt(X[0]**2+(X[1]-.45)**2); h = X[2]-sh-1.3
        return smax(smax(np.abs(r-2.45-.45*np.maximum(h, 0))-.2, np.maximum(-h-1, h-1-.9*np.clip(-np.cos(a)+.2, 0, 1)), .15), .5-np.abs(a)*(1+.3*h), .15)
    with ext(tint=RO): sdf('cloth', collar, (-4.6, -4.2, sh), (4.6, 5, sh+4), .22, ratio=.1)
    with ext(e=STORM): ball((0, see.front(0, sh-1.6)+.5, sh-1.6), .72, '#ffffff', 'smooth', 10, 7)
    for s in (-1, 1): loop([(s*1.5, see.front(s*1.5, sh+1.4)+.25, sh+1.4), (s*.8, see.front(s*.8, sh-.1)+.3, sh-.1), (0, see.front(0, sh-1.5)+.3, sh-1.5)], .17, GOLDEN, 'metal')
    # the stole: a strip each side from the neck down the breast, two short tails behind
    def strip(u0, u1, z0, z1, back, rows=16, flare=.5):
        def at_(r, c):
            z = z0+(z1-z0)*r; u = u0+(u1-u0)*r+(.5-c)*(1.9+flare*r); u = -u if back else u
            v = see.back(u, z)-.45 if back else see.front(u, z)+.45; return (u, -v, z)
        q = C.Panel(rows, 4, at_)
        for _ in range(2): y = q.V[:, :, 1]; y[1:-1] = (np.minimum if not back else np.maximum)(y[1:-1], (y[:-2]+y[2:])/2)  # taut over the hollows
        return q
    for s in (-1, 1):
        a = strip(s*1.9, s*2.7, sh+.6, bz+.4, False, 12, .3); q = [a]
        if not seat: q.append(strip(s*2.75, s*3.3, bz-.3, 7.2, False, 10, .5))
        else:  # over the lap, let fall
            r = ribbon(see, 1.9, bz-.2, 11, flat=True, n=20, m=4); r.V[:, :, 0] += s*2.9
            g = C.Panel(20, 4, lambda *_: (0, 0, 0)); g.V = C.fall(r, lambda i, j: float(i == 0), [C.cloth_as(p, V, .25), GROUND], 44, stiff=1.4, own=False, gap=.22); q.append(g)
        q.append(strip(-s*1.2, -s*1.9, sh-.4, bz+2, True, 10, .4))
        for i, g in enumerate(q):
            with ext(tint=SA): C.sew(g, g.V, part=hem if i == 1 else None, thick=.28, inside=False)
            with ext(tint=TR):
                for c in (0, 2): sweep('cloth', [(x, -y+(.04 if i < 2 else -.04), z) for x, y, z in g.V[:, c*1+(1 if c else 0)]], circ(.13, 4), None, '#ffffff')
        for g in q[1:]:  # a tassel at each tail
            e = g.V[-1]
            for c in range(4): x, y, z = e[c]; loop([(x, -y, z+.1), (x*1.01, -y+.06, z-.8), (x*1.02, -y, z-1.7)], .2, GOLDEN, 'cloth', 4, 2)
    # the belt, its buckle, a pouch
    th = np.linspace(0, 2*math.pi, 33)[:-1]; sweep('leather', [(1.05*6.35*math.sin(a), .93*6.35*math.cos(a)-.1, bz-.1) for a in th], [(-.3, -.9), (.3, -.9), (.45, 0), (.3, .9), (-.3, .9)], (0, 0, 1), BROWN, closed=True)
    v = .93*6.35+.3
    with at(tr(0, v, bz-.1)): ring('metal', [(-1.25, -1.1), (1.25, -1.1), (1.25, 1.1), (-1.25, 1.1)], [(-.7, -.6), (.7, -.6), (.7, .6), (-.7, .6)], 0, .55, GOLDEN); box('metal', -.15, .15, .3, .7, -.7, .7, GOLDEN, .1)
    if not seat:
        with at(tr(-5.6, -3.4, bz-.3), rot('z', -2.1)):
            box('leather', -1.4, 1.4, 0, 1.7, -3.8, -.6, '#5a3820', .6, seg=2); box('leather', -1.55, 1.55, -.05, 1.95, -1.9, -.4, '#6e4628', .5, seg=2); ball((0, 2, -1.7), .3, GOLDEN, 'metal', 8, 5)
        with ext(rank=2), at(tr(6.1, -2.9, bz-.2), rot('z', 2.0)):  # a spell book chained at the belt
            box('leather', -1.7, 1.7, .25, 1.8, -6.4, -1.8, '#5c2a5c', .2); box('cloth', -1.5, 1.82, .45, 1.6, -6.2, -2.0, '#e8dcb8', .1)
            for z in (-6.1, -2.6): box('metal', -1.8, -.9, 1.8, 2.0, z, z+.5, GOLDEN, .06)
            with at(tr(.1, 1.85, -4.1)): star(.95, .25, SILVER)
            loop([(0, .6, -.1), (.2, 1.3, -1), (0, 1.1, -1.9)], .2, GOLDEN, 'metal')
        with ext(rank=2), at(tr(3.3, see.front(3.3, bz-3)+.5, bz)):  # a crystal pendant on a cord
            loop([(0, .3, -.3), (.2, .6, -2), (0, .6, -3.4)], .11, SILVER, 'metal', 4)
            with ext(e=STORM): lathe('smooth', [(.02, -1.1), (.5, -.2), (.35, .5), (.02, .75)], 6, (0, .6, -4.3), '#ffffff', jit=0)
    # behind, on the mantle: the rank, seen from the back
    z = sh-3.6; y = min(see.back(u, z+q) for u in (-1.8, 0, 1.8) for q in (-1.6, 0, 1.6))-.3
    with at(tr(0, y, z), rot('z', math.pi)):
        with ext(rank=2): star(1.9, .35, BRIGHT, 'smooth')
        with ext(rank=3):
            with at(tr(0, .3, 0)): star(2.4, .35, GOLDEN)
            with ext(e=STORM): ball((0, 1.15, 0), 1.15, '#ffffff', 'smooth', 12, 8)
            sweep('metal', [(1.3*math.cos(a), 1.0, 1.3*math.sin(a)) for a in np.linspace(0, 2*math.pi, 17)[:-1]], circ(.2, 5), None, GOLDEN, closed=True)
            sweep('metal', [(3.1*math.cos(a), .2, 3.1*math.sin(a)) for a in np.linspace(math.pi*.68, math.pi*2.32, 24)], circ(.28, 6), None, GOLDEN, rad=[.3+math.sin(math.pi*i/23) for i in range(24)])
            for u, w in ((-3.9, -1.9), (3.9, -1.9), (0, -4.2)):
                with at(tr(u, .1, w)): star(.75, .3, GOLDEN)
    with at(tr(0, 7.6 if seat else 0, 1.5 if seat else 0)):  # seated: forward, under the hem
        for s in (-1, 1):  # shoes: brown leather, the toes turned up a little
            x = s*2.7
            def shoe(X):
                q = smin(cap(X, (x, -.2, 1.2), (x+s*.5, -5.0, 1.0), 1.55, 1.15), cap(X, (x+s*.5, -5.0, 1.0), (x+s*.75, -6.9, 1.75), 1.0, .35), .5); return smax(smin(q, cap(X, (x, .2, 1), (x, .2, 4.5), 1.3, 1.4), .7), .05-X[2], .15)
            sdf('leather', shoe, (x-2.6, -8, -.1), (x+2.8, 2.6, 6), .3, '#4a2e1a', ratio=.1)
    return o

def arms(o, curl=1.1):
    for s, q, U, S, E, W, d in o['arms']:
        with ext(part=(0, 1, 0, 0) if s < 0 else (0, 0, 1, 0)):
            hand(W+d*1.0, d, (-s, 0, .25), curl)
            a = W-d*1.6; b = W+d*.9; sdf('cloth', lambda X: cap(X, a, b, 1.15, .9), np.minimum(a, b)-1.8, np.maximum(a, b)+1.8, .3, '#e8dcc0', ratio=.08)  # the shirt's cuff

def person(sh=31., seat=False):
    o = body(sh, seat); arms(o, .7 if seat else 1.1)
    with ext(part=(1, 0, 0, 0)): head(sh+1.5); hair(sh+1.5)
    hat(sh+8.1)

def scribe(): person(31.)
def scribe_sit():
    with at(tr(0, 0, -1.5)): person(30., True)
    box('wood', -6, 6, -6.4, 3.6, 7.4, 8.7, WOOD, .4); [box('wood', s*5-.9, s*5+.9, -5.6, 3, 0, 7.6, '#33200f', .3) for s in (-1, 1)]

# The far shapes, drawn by hand (tower.py FAR), 1 200 triangles at most: the same outline, livery and moving parts, the
# whole brim; the master's staff is made thick enough to show.
def skin_of(p, col, rows=(0, None), part=None, proud=0.):  # a panel's outer face alone: no lining, no edge
    V = p.V[rows[0]:None if rows[1] is None else rows[1]+1]; n, m = V.shape[:2]; P = V.reshape(-1, 3).copy(); mid = V.mean(1, keepdims=True)
    out = (V-mid).reshape(-1, 3); P += proud*out/(np.linalg.norm(out, axis=1)[:, None]+1e-9)
    F = [(i*m+j, i*m+(j+1) % m, (i+1)*m+(j+1) % m, (i+1)*m+j) for i in range(n-1) for j in range(m)]
    add('cloth', P, F, [(P[v][0]*C.TILE, P[v][2]*C.TILE) for f in F for v in f], col, 0, part)

def rings(rows, col, m=10, part=None, proud=0.):  # rows: (z, half width, half depth, v of the middle), downward
    def at_(r, c):
        z, rx, ry, v = rows[int(round(r*(len(rows)-1)))]; a = 2*math.pi*(1-c); return (rx*math.sin(a), -v-ry*math.cos(a), z)
    skin_of(C.Panel(len(rows), m, at_, True), col, part=part, proud=proud)

def gem(c, r, col, mat='metal'): lathe(mat, [(.02, -r), (r*.8, 0), (.02, r)], 4, c, col, jit=0)

def far_hat(z, felt, band, edge):
    mine = dict(part=(1, 0, 0, 0))
    with ext(**mine):
        with ext(**felt[0]):
            lathe('cloth', [(3.3, -.2), (8.1, -.55), (8.2, -.1), (3.5, .7)], 7, (0, -.35, z), felt[1], jit=0)
            t = np.linspace(0, 1, 6); P = [(4.6*u**2.6, -.35-3.6*u**2.4, z+13.2*u-3.6*(max(0, u-.55)/.45)**2) for u in t]
            sweep('cloth', P, circ(1, 6), None, felt[1], rad=[3.72*(1-u)**.85+.18 for u in t])
        with ext(**band[0]): lathe('cloth', [(3.75, 0), (3.5, 1.3)], 6, (0, -.35, z+.7), band[1], jit=0)
        with ext(**edge[0]): sweep('cloth', [(8.2*math.sin(a), -.35+8.2*math.cos(a), z-.33) for a in np.linspace(0, 2*math.pi, 13)[:-1]], circ(.34, 3), None, edge[1], closed=True)
        x, v, h = P[-1]
        with ext(e=.45): lathe('smooth', [(.02, -1.2), (.95, 0), (.02, 1.1)], 5, (x+.3, v-.6, h-2.4), '#35d8c4', jit=0)

def scribe_far(seat=False):
    sh, bz = (30., 18.) if seat else (31., 21.); W = '#ffffff'; MT, TT, RT, ST = (dict(tint=MA), W), (dict(tint=TR), W), (dict(tint=RO), W), (dict(tint=SA), W)
    if seat:
        o = {'on': [None, None]}; lap(o, tuple(LAP[i] for i in (0, 2, 4, 5, 7, 11, 12)), m=10); p = o['skirt']; n = p.n-1
        with ext(tint=MA): skin_of(p, W, (0, n-1), o['hem'])
        with ext(tint=TR): skin_of(p, W, (n-1, n), o['hem'], .1)
    else:
        rows = ((bz+.3, 6.6, 5.8, 0), (12, 7.9, 6.9, 0), (3.6, 9.2, 7.8, 0))
        with ext(tint=MA): rings(rows, W)
        with ext(tint=TR): rings(((3.6, 9.25, 7.85, 0), (1.2, 9.6, 8.1, 0)), W, proud=.1)
        for s in (-1, 1): box('leather', s*2.8-1.3, s*2.8+1.3, 1, 7.2, 0, 2.2, '#4a2e1a', 0)
    with ext(tint=MA): rings(((sh+2, 2.6, 2.4, 0), (sh-2, 6.6, 4.4, -.3), (bz, 6.5, 5.6, 0)), W, 8)
    with ext(tint=RO): rings(((sh+2.4, 2.9, 2.8, -.3), (sh+.4, 8.4, 5.6, -.4), (sh-3.4, 10, 6.6, -.4)), W)
    with ext(tint=TR): rings(((sh-3.4, 10.05, 6.65, -.4), (sh-4.3, 10.35, 6.85, -.4)), W, proud=.1)
    with ext(tint=SA):
        for s in (-1, 1):
            P = [(s*1.9, 3.4, sh+1.4), (s*2.1, 6.5, sh-3), (s*2.4, 6.2, bz+.5)] + ([(s*2.8, 11, 17.6), (s*3, 13.2, 15)] if seat else [(s*2.9, 7.6, 13), (s*3.2, 8.4, 7)])
            sweep('cloth', P, [(-1, -.2), (1, -.2), (1, .2), (-1, .2)], (0, 1, 0), W)
    lathe('leather', [(6.5, -.8), (6.75, 0), (6.5, .8)], 7, (0, 0, bz), BROWN, jit=0)
    y = -12.4 if seat else -3.2; wz = sh-7.6 if seat else sh-12
    for s in (-1, 1):
        x = s*(4.4 if seat else 6.6)
        with ext(part=(0, .5, 0, 0) if s < 0 else (0, 0, .5, 0)):
            with ext(tint=MA): sweep('cloth', [(s*6.2, 0, sh-2), (s*8.4, -1.6, sh-7), (x, -y-1, wz)], circ(1, 5), None, W, rad=[2.2, 2.4, 3.0])
            with ext(tint=TR): sweep('cloth', [(x, -y-1.4, wz), (x, -y-.3, wz)], circ(1, 5), None, W, rad=[3.15, 3.15])
            ball((x, -y+1, wz), 1.2, SKIN, 'smooth', 4, 4)
    with ext(part=(1, 0, 0, 0)):
        ball((0, .2, sh+5.6), 3.3, SKIN, 'smooth', 6, 5); ball((0, -.9, sh+5.4), 3.5, HAIR, 'cloth', 5, 5)
        for s in (-1, 1): box('smooth', s*1.15-.35, s*1.15+.35, 3.2, 3.65, sh+5.2, sh+5.9, '#201410', 0)
    far_hat(sh+8.1, MT, RT, TT)
    with at(tr(0, -7.2, sh-2), rot('z', math.pi)):
        with ext(rank=2): gem((0, .4, 0), 1.8, BRIGHT, 'smooth')
    with ext(part=(1, 0, 0, 0), rank=3), at(tr(0, 3.6, sh+12)): gem((0, 0, 0), 1.5, GOLDEN)

def scribe_sit_far():
    with at(tr(0, 0, -1.5)): scribe_far(True)
    box('wood', -6, 6, -6.4, 3.6, 7.4, 8.7, WOOD, 0); [box('wood', s*5-.9, s*5+.9, -5.6, 3, 0, 7.6, '#33200f', 0) for s in (-1, 1)]
