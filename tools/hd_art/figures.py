# The hall's people: original tech-monks. A figure stands at its origin and faces south (+v); part: what the shader moves
# (head, left arm, right arm, hem). tint: which of its livery's four colours the instance gives (ui/livery.js).
from kit import *
import cloth as C
from furniture import BRASS, GOLD, IRON, STEEL, BONE, RED, BLOOD, PAPER, GREEN, INK, OAK, DARK, book, skull, seal, flame
def ramp(x, a, b): return np.clip((x - a) / (b - a), 0, 1)
def folds(X, a, n, z0, z1):  # deeper toward the hem
    th = np.arctan2(X[0], -X[1]); return a*np.clip(1-(X[2]-z0)/(z1-z0), 0, 1)*(np.sin(n*th+1.8*np.sin(X[2]*.2))*.65+np.sin(n*1.7*th-X[2]*.28)*.35)
RO, MA, TR, SA = .25, .5, .75, 1  # what the instance's livery colours (ui/livery.js): the robe, the hood and mantle, the borders, the stole
def white(P): return np.ones((len(P), 3))
def strip(f, region, g=.25, t=.75):  # a band of cloth sewn on f where region < 0: solid (a thin shell would tear), g proud of it, t thick
    return lambda X: smax(smax(f(X)-g, g-t-f(X), .08), region(X), .12)
def front(f, u, z, back=False):  # where f's surface stands at (u, z), seen from the front (or the back): v, for what is pinned on it
    y = np.linspace(-22, 0, 881) if not back else np.linspace(22, 0, 881); d = f([np.full_like(y, u), y, np.full_like(y, z)]); i = np.argmax(d < 0); return -float(y[i])
def dark(f, c=.16):  # a sleeve's or a hood's inside: the livery's colour, deep in shade
    return lambda P: np.where(f([P[:, 0], P[:, 1], P[:, 2]])[:, None] < .3, c, .95)*np.ones((1, 3))
def chain(P, r=.34, col=GOLD, n=6):  # oval links along a path, each turned a quarter from the one before
    Q = [np.array(q) for q in cat(P, n)]; ds = np.concatenate([[0], np.cumsum([np.linalg.norm(b-a) for a, b in zip(Q, Q[1:])])]); at_ = lambda t: np.array([np.interp(t, ds, [q[i] for q in Q]) for i in range(3)]); step = r*2.5
    for k in range(int(ds[-1]/step)):
        a, b = at_(k*step), at_((k+1)*step); d = (b-a)/np.linalg.norm(b-a); m = (a+b)/2; e = np.cross(d, (0, 1, 0)); e /= np.linalg.norm(e); e = e if k % 2 else np.cross(d, e)
        sweep('metal', [tuple(m+d*r*1.65*math.cos(t)+e*r*math.sin(t)) for t in np.linspace(0, 2*math.pi, 9)[:-1]], circ(r*.3, 5), tuple(np.cross(d, e)), col, closed=True)
def hand_at(W, d, side):  # -> the frame of a hand from the wrist W: a along it, b toward its thumb, c up its back
    W, d, side = (np.array(x, float) for x in (W, d, side)); d = d/np.linalg.norm(d); side = side-d*side.dot(d); side /= np.linalg.norm(side); up = np.cross(side, d); up = up*np.sign(round(up[2], 4) or 1)
    return lambda a, b, c: W+d*a+side*b+up*c
def hand(W, d, side, curl=1., col='#a8957c', pen=False):  # a hand from the wrist W along d, its thumb toward side; Blender's axes. A brass ring on it
    W, d, side = (np.array(x, float) for x in (W, d, side)); d = d/np.linalg.norm(d); side = side-d*side.dot(d); side /= np.linalg.norm(side); up = np.cross(side, d); up = up*np.sign(round(up[2], 4) or 1)
    p = lambda a, b, c: W+d*a+side*b+up*c
    F = [(p(1.7, b, .1), p(2.8+l*.4, b*1.12, .15-.3*curl), p(3.1+l*.9-curl*.5, b*1.15, -.5-1.0*curl)) for b, l in ((-.95, .5), (-.33, .9), (.3, .95), (.9, .7))]; T = (p(.7, .9, -.1), p(1.7, 1.75, -.35), p(2.6, 1.7, -.9))
    if pen:  # thumb and forefinger meet on the shaft, the middle finger under it, the others folded on the page
        F = [(p(1.7, -.95, .1), p(2.6, -.9, -.2), p(2.0, -.75, -1.1)), (p(1.7, -.33, .1), p(2.8, -.2, -.05), p(2.4, -.05, -1.1)), (p(1.7, .3, .1), p(2.85, .5, .1), p(3.2, .9, -.95)), (p(1.7, .9, .1), p(2.7, 1.1, .5), p(3.35, 1.05, -.4))]; T = (p(.7, .9, -.1), p(1.9, 1.85, -.3), p(3.05, 1.62, -.55))
    def f(X):
        L = [sum((X[i]-W[i])*b[i] for i in range(3)) for b in (d, side, up)]; o = smin(ell([L[0], L[1], L[2]], (.9, 0, 0), (1.55, 1.25, .62)), cap(X, p(-2.4, 0, 0), p(.2, 0, 0), .8, .85), .5)
        for a, b, c in F: o = smin(o, smin(cap(X, a, b, .36, .33), cap(X, b, c, .32, .25), .1), .14)
        return smin(o, smin(cap(X, T[0], T[1], .42, .36), cap(X, T[1], T[2], .34, .27), .1), .2)
    P = np.array([p(-2.5, 0, 0), *[q for t in F for q in t], *T]); sdf('smooth', f, P.min(0)-1.2, P.max(0)+1.2, .15, col, ratio=.5)
GROUND = (np.array([(-60., -60, .15), (60, -60, .15), (60, 60, .15), (-60, 60, .15)]), [(0, 1, 2, 3)])
def dirs(a, b, t):  # from the unit direction a to b, t of the way
    w = math.acos(max(-1, min(1, float(np.dot(a, b))))); return (np.sin((1-t)*w)*np.array(a)+np.sin(t*w)*np.array(b))/math.sin(w)
def onto(V, p, i, j, up=.0):  # a frame lying on the fallen panel at row i, column j: what is drawn in it faces out of the cloth
    N = C.normals(p, V); n = N[i, j]; r = np.cross((0, 0, 1), n); r /= np.linalg.norm(r); m = np.eye(4); m[:3, 0] = r; m[:3, 1] = -n; m[:3, 2] = np.cross(r, -n); m[:3, 3] = V[i, j]+n*up; return m
Seen = C.Seen
def shaded(k): return lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., k)[:, None]  # sew: the cloth's inner side in shade
def sleeve(S, E, W, k, bell, over):
    """a sleeve let fall on the arm S-E-W (shoulder, elbow, wrist): k times a clerk's girth, bell: how much wider its cuff -> the panel, where it fell, the forearm's direction"""
    d = (W-E)/np.linalg.norm(W-E); path = [np.array(q) for q in cat([tuple(S), tuple(E), tuple(W), tuple(W+d*1.2*k)], 12)]; ds = np.concatenate([[0], np.cumsum([np.linalg.norm(b-a) for a, b in zip(path, path[1:])])]); at_ = lambda t: np.array([np.interp(min(max(t, 0), ds[-1]), ds, [x[i] for x in path]) for i in range(3)])
    def tube_(r, c):
        t = r*ds[-1]*.985; e = at_(t+.4)-at_(t-.4); e /= np.linalg.norm(e); h = np.cross(e, (0, 0, 1)); h = h/np.linalg.norm(h) if np.linalg.norm(h) > .2 else np.array((1., 0, 0)); v = np.cross(h, e); a = 2*math.pi*c
        rad = (2.9+.25*math.sin(9*a)*(1-r))*k+bell*max(0, r-.45)/.55; return at_(t)+rad*(math.cos(a)*v+math.sin(a)*h)-v*(rad-2.7*k)*.5
    arm = C.solid(lambda X: np.minimum(cap(X, S, E, 2.1*k, 1.75*k), cap(X, E, W+d, 1.75*k, 1.35*k)), np.minimum(np.minimum(S, E), W)-3.6*k, np.maximum(np.maximum(S, E), W)+3.6*k, .45)
    q = C.Panel(30, 44, tube_, True); return q, C.fall(q, lambda i, j: float(i == 0)+(.5 if i == 1 else 0), [arm, *over], 46, gap=.25), d
def tailor(W2=None, sh=31., wide=1., seat=False, waist=21., hem=1.2, coat=False, k=1., cape=11.6, slim=False, gap=7, over=()):
    """what a robed figure wears, let fall on its body in the order it is put on: the skirt (open before: coat), the sleeves on their arms, the cape over both. W2: the wrists. -> panels and where they fell"""
    A = lambda X: np.abs(X[0]); o = {}
    def trunk(X): return smin(ell(X, (0, .4, waist+3.4), (6.6*wide, 5.2*wide, 9.4)), cap([A(X), X[1], X[2]], (2, .4, sh-1.4), (5.7*wide, .4, sh-2.6), 2.8*wide), 2)
    def legs(X):
        if seat: return np.minimum(np.minimum(cap([A(X), X[1], X[2]], (2.8, 0, 13.6), (3.7, -8.6, 13.8), 3.2, 2.9), cap([A(X), X[1], X[2]], (3.7, -8.6, 13.4), (4, -9, 1.6), 2.8, 2)), np.maximum(np.maximum(A(X)-6.6, np.abs(X[1]-1.5)-5.4), np.abs(X[2]-5)-5.2))
        return np.minimum(cap(X, (-2.9, -.4, waist-3), (-3.3, -1.6, 1), 3, 2.1), cap(X, (2.9, .5, waist-3), (3.1, .7, 1), 3, 2.1))
    lo, hi = (-12*wide, -14, -1), (12*wide, 9, sh+3); o['trunk'] = trunk; o['body'] = body = C.solid(lambda X: np.minimum(trunk(X), legs(X)), lo, hi, .6)
    open_ = math.radians(9) if coat else 0
    def skirt(r, c):
        a = open_+(2*math.pi-2*open_)*(1-c); f = max(0, math.cos(a)); q0 = 6.6*wide+.45*math.sin(15*a)*(1-r)
        if seat: L = waist-hem+4.4*f**2; s = .52*(1-.9*f**1.3); q = q0+r*L*math.sqrt(1-s*s); return (1.05*q*math.sin(a), -.92*q*math.cos(a), waist-r*L*s+(.8*f if r > 0 else 0))
        L = waist-hem; s = .95 if slim else .9; q = q0+r*L*math.sqrt(1-s*s); return (1.05*q*math.sin(a), -.92*q*math.cos(a)+.2, waist-r*L*s)
    p = o['skirt'] = C.Panel(40, 176, skirt, not coat); o['skirtV'] = V = C.fall(p, lambda i, j: float(i == 0), [body, GROUND], 64); o['on'] = [body, C.cloth_as(p, V)]
    o['arms'] = []; caps = []
    for s in (-1, 1):
        S = np.array((s*5.9*wide, .3, sh-2.5)); W = np.array(W2[0 if s < 0 else 1], float); E = (S+W)/2+np.array((s*2.6*wide, 2.6, -3.2)); caps.append((S, E, W))
        q, U, d = sleeve(S, E, W, 1, 0 if slim else 2.2, [body, C.cloth_as(p, V, .1)]); o['arms'].append((s, q, U, S, E, W, d)); o['on'].append(C.cloth_as(q, U))
    def bust(X):
        f = trunk(X)
        for S, E, W in caps: f = smin(f, smin(cap(X, S, E, 3.3, 3.1), cap(X, E, W, 3.1, 2.9), .5), 1.2)
        return f
    under = [C.solid(bust, (-17*wide, -14, waist-8), (17*wide, 9, sh+3), .6), *over] if cape else []
    def fly(r, c):
        a = math.radians(360-gap-(360-2*gap)*c); q = 4.7*wide+r*cape; return (1.1*q*math.sin(a), -q*math.cos(a)+.4, sh+1.5+2.6*math.sin(min(1, r*3.2)*math.pi/2)-r*1.2)
    if cape: p = o['cape'] = C.Panel(32, 150, fly); o['capeV'] = V = C.fall(p, lambda i, j: float(i == 0), under, 64); o['on'].append(C.cloth_as(p, V))
    def swing(P, s=0):  # how much a corner goes with the arms: a sleeve whole past its shoulder, the cape where it lies on them
        z = np.zeros(len(P)); a = np.abs(P[:, 0]); w = k*.5*ramp(a, 4.5*wide, 10*wide); return np.stack([z, np.where(P[:, 0] < 0, w, 0), np.where(P[:, 0] > 0, w, 0), z], 1)
    o['lift'] = swing; o['sleeve'] = lambda s, S: (lambda P: (lambda w, z: np.stack([z, w if s < 0 else z, w if s > 0 else z, z], 1))(k*ramp(np.linalg.norm(P-S, axis=1), 1, 4), np.zeros(len(P))))
    o['hem'] = lambda P: np.stack([np.zeros(len(P))]*3+[ramp(-P[:, 2], -waist*.95, -.5)], 1); return o
def ribbon(o, w, z, L, back=False, n=34, m=9, flat=False):  # a strip hung at the belt, falling on the skirt. flat: thrown forward first, over a lap
    s = 1 if back else -1; y0 = -o.front(0, z) if not back else -o.back(0, z); y0 += s*.5
    return C.Panel(n, m, lambda r, c: ((c-.5)*w*s, y0+s*r*L*(.97 if flat else .5), z-r*L*(.2 if flat else .866)))
def robed(tall=42, wide=1., seat=False, crest=True, W2=None, k=1., pen=False):
    """a hooded clerk: for a face a globe of black glass, a storm in it (kit.py STORM: material.js), a cowl round it, cloth fallen on its body (cloth.py), a stole in its department's colour; crest: what a rank adds (kit.py ext rank)"""
    sh = tall*.74; hz = sh+5.2; bz = tall*.5  # the shoulders', the face's and the belt's height
    W2 = W2 or (((-4.4, -12.4, sh-5.6), (4.4, -12.4, sh-5.6)) if seat else ((-2.7, -9.8, sh-9.8), (2.7, -9.8, sh-9.8)))
    o = tailor(W2, sh, wide, seat, bz, 1., k=k); o['pen'] = pen
    if pen:  # its right hand writes: that sleeve goes with it (kit.py ext part, material.js pose)
        plain = o['sleeve']; o['sleeve'] = lambda s, S: plain(s, S) if s > 0 else lambda P: np.concatenate([plain(s, S)(P)[:, :3], .9*ramp(np.linalg.norm(P-S, axis=1), 4, 12.5)[:, None]], 1)
    see = Seen(*o['on']); p, V = o['skirt'], o['skirtV']; hem = o['hem']; n = p.n-1
    with ext(tint=RO):
        C.sew(p, V, part=hem, shade=shaded(.3), rows=(0, n-3), inside=12); sdf('cloth', o['trunk'], (-11*wide, -8*wide, bz-1), (11*wide, 8*wide, sh+3), .5, colf=white, ratio=.3)
        for s, q, U, S, E, W, d in o['arms']: C.sew(q, U, part=o['sleeve'](s, S), shade=shaded(.18), thick=.35, rows=(0, q.n-4), inside=18)
    with ext(tint=TR):
        C.sew(p, V, rows=(n-3, n), proud=.16, thick=.3, part=hem)
        for s, q, U, S, E, W, d in o['arms']: C.sew(q, U, rows=(q.n-4, q.n-1), proud=.18, thick=.3, part=o['sleeve'](s, S))
    with ext(tint=TR, rank=2): C.sew(p, V, rows=(n-6, n-5), proud=.14, thick=.25, part=hem)
    # the stole: a strip before, one behind, their edges, a device and a fringe
    for back in (False, True):
        if seat and back: continue
        w = 3.4 if back else 4.6; L = (bz-3.4)*(1.24 if seat else 1); q = ribbon(see, w, bz+.2, L, back, flat=seat); U = C.fall(q, lambda i, j: float(i == 0), [C.cloth_as(p, V, .2), GROUND], 44, stiff=1.4, own=False, gap=.22)
        with ext(tint=SA): C.sew(q, U, thick=.3, part=hem, rows=(0, q.n-3), cols=(1, q.m-2))
        with ext(tint=TR):
            for c in ((0, 1), (q.m-2, q.m-1)): C.sew(q, U, rows=(0, q.n-3), cols=c, proud=.12, thick=.25, part=hem)
            C.sew(q, U, rows=(q.n-3, q.n-1), proud=.13, thick=.25, part=hem)
            i, j = (q.n-9, q.m//2)
            if not back:
                M.append(onto(U, q, i, j, .3)); ring('cloth', gear(1.5, 9, .22), [(a*.62, b*.62) for a, b in gear(1.5, 9, 0)], -.1, .3, '#ffffff'); M.pop()
                for c in range(q.m): a = U[-1, c]; tube('cloth', [(a[0], -a[1], a[2]+.2), (a[0]*1.01, -a[1]+.12, a[2]-.8), (a[0]*1.02, -a[1]+.1, max(.4, a[2]-1.7))], .2, 5, '#ffffff', 2)
    # the belt, its buckle, a pouch
    th = np.linspace(0, 2*math.pi, 49)[:-1]; belt = [(1.05*(7.15*wide)*math.sin(a), .92*(7.15*wide)*math.cos(a)-.1, bz-.3) for a in th]; sweep('leather', belt, [(-.35, -1), (.35, -1), (.45, -.8), (.45, .8), (.35, 1), (-.35, 1)], (0, 0, 1), '#3d2718', closed=True)
    v = .92*7.15*wide+.3
    with at(tr(0, v, bz-.3)): prism('metal', gear(1.8, 10, .2), 0, .55, .1, BRASS); cyl('metal', (0, .7, 0), .85, .5, 16, .15, IRON, 'v')
    if not seat:
        with at(tr(-5.4*wide, -5.1*wide, bz-.2), rot('z', -2.35)): box('leather', -1.5, 1.5, -.2, 1.7, -4, -.7, '#4a3020', .45, seg=2); box('leather', -1.62, 1.62, .1, 1.95, -2.2, -.5, '#5a3b26', .4, seg=2); cyl('metal', (0, 2, -1.9), .34, .4, 10, .1, BRASS, 'v')
    # the cape: its border, the cog on its back, its clasp
    p, V = o['cape'], o['capeV']; lift = o['lift']; n, m = p.n-1, p.m-1
    with ext(tint=MA): C.sew(p, V, part=lift, shade=shaded(.35), rows=(0, n-3), cols=(3, m-3), inside=16)
    with ext(tint=TR):
        C.sew(p, V, rows=(n-3, n), proud=.17, thick=.35, part=lift)
        for c in ((0, 3), (m-3, m)): C.sew(p, V, rows=(0, n-3), cols=c, proud=.16, thick=.35, part=lift)
    see = Seen(*o['on']); zc = sh-6.4; y = min(see.back(u, zc+q) for u in np.linspace(-2.6, 2.6, 9) for q in (-2.4, -1.2, 0, 1.2, 2.4))-.35  # a cog of brass hung on the folds of its back
    with at(tr(0, y, zc)):
        G = gear(2.8, 12, .2); ring('metal', G, [(a*.68, b*.68) for a, b in gear(2.8, 12, 0)], -.3, .3, BRASS); cyl('metal', (0, -.05, 0), .95, .75, 18, .15, BRASS, 'v')
        for a in (0, math.pi/2, math.pi, 1.5*math.pi):
            with at(rot('y', a)): box('metal', -.2, .2, -.22, .22, .7, 2.05, BRASS, .08)
    for s in (-1, 1): chain([(s*1.7, y, zc+2.2), (s*2.6, min(y, see.back(s*2.6, sh-2))-.3, sh-2)], .26, BRASS, 5)
    see = Seen(*o['on']); v = see.front(0, sh-1)
    v = max(v, see.front(1.2, sh-1)); 
    with at(tr(0, v+.2, sh-1)): cyl('metal', (0, .2, 0), 1.35, .8, 20, .25, IRON, 'v'); cyl('metal', (0, .7, 0), .85, .5, 16, .2, BRASS, 'v')
    # the cowl: cloth hung from the rim of its opening over the head, a roll of it on the shoulders
    Q = np.array((0, .9, hz+.1)); B = np.array((0, .9, -.44)); B = B/np.linalg.norm(B)
    def rim(a): return np.array((5.0*math.sin(a), -3.1-1.5*max(0, math.cos(a))**2, 5.35*math.cos(a)-.1))
    def hang(r, c):
        a = 2*math.pi*c; u0 = rim(a); l = np.linalg.norm(u0); u = dirs(u0/l, B, r*.955); R_ = np.array((6.1, 6.5, 6.5)); s = min(1, r*5); return Q+u*(l*(1-s)+R_*s)*(1+.13*math.sin(math.pi*r)*(1+.25*math.sin(7*a)))
    def head(P): return np.stack([ramp(P[:, 2], sh+.4, sh+3.6), *[np.zeros(len(P))]*3], 1)
    q = C.Panel(30, 96, hang, True); U = C.fall(q, lambda i, j: 1. if i == 0 else .7 if i == 1 else 0, [C.solid(lambda X: ell(X, (0, 1.1, hz), (5.15, 5.15, 5.5)), (-6.5, -5, hz-7), (6.5, 7.5, hz+7), .5)], 40, gap=.3)
    with ext(tint=MA):
        C.sew(q, U, part=head, shade=shaded(.12), thick=.5, rows=(3, None)); a = U[-1].mean(0); lathe('cloth', [(.05, -.9), (.8, -.6), (1, 0), (.7, .6), (.05, .8)], 12, (a[0], -a[1], a[2]), '#ffffff', 'v')
        def roll(X): x, y, z = X; a = np.arctan2(x, -y); r = np.sqrt((x/1.08)**2+((y-.7)/1.02)**2)-5.5; return np.sqrt(r**2+((z-sh-.7+.5*np.cos(a))*1.15)**2)-1.3-.17*np.sin(8*a+2*r)-.1*np.sin(19*a)
        sdf('cloth', roll, (-9, -8, sh-3), (9, 9, sh+3.4), .3, colf=lambda P: white(P)*.92, ratio=.4)
    with ext(tint=TR, part=(1, 0, 0, 0)): C.sew(q, U, rows=(0, 3), proud=.15, thick=.3, part=head); sweep('cloth', [(x, -y, z) for x, y, z in U[0]], circ(.42, 8), None, '#ffffff', closed=True)
    with ext(part=(1, 0, 0, 0)):
        with ext(e=STORM): lathe('smooth', [(max(.02, 4.75*math.sin(a)), 4.75-4.75*math.cos(a)) for a in np.linspace(0, math.pi, 25)], 40, (0, .7, hz-4.95), '#ffffff', jit=0)
        lathe('metal', [(4.2, 0), (4.75, .4), (4.8, 1.1), (4.5, 1.6), (4.1, 1.8)], 36, (0, .5, sh-1), IRON); [cyl('metal', (4.75*math.sin(a), .5+4.75*math.cos(a), sh-.2), .42, .6, 10, .12, BRASS, 'v') for a in np.linspace(-1.2, 1.2, 7)]
    if crest:
        with ext(rank=2): # the second rank: a skull on the clasp, a seal, a chained book
            skull(0, v+1.1, sh-2.1, .46)
            if not seat:
                w = see.front(-3.7, bz-3); seal(-3.7, w+.5, bz-3, 7, .85)
                with at(tr(5.3*wide, -5.2*wide, bz-.2), rot('z', 2.35)): book(0, 1.3, -6.6, 3.4, 1.7, 4.2, 0, '#5a120d'); [box('metal', s*1.45-.35, s*1.45+.35, 2, 2.3, z, z+.7, BRASS, .08) for s in (-1, 1) for z in (-6.4, -3.3)]; chain([(-1, .4, -.4), (-.6, 1.4, -1.6), (0, 1.3, -2.4)], .28, BRASS); chain([(1, .4, -.4), (.6, 1.4, -1.6), (0, 1.3, -2.4)], .28, BRASS)
        with ext(rank=3): # the highest: a gilded halo of cog and rays, pauldrons, chains
            with at(tr(0, -8.1, hz+1.6)), ext(part=(1, 0, 0, 0)):
                ring('metal', gear(8.4, 16, .13), [(a*.8, b*.8) for a, b in gear(8.4, 16, 0)], -.45, .45, GOLD); sweep('metal', [(6.3*math.cos(a), 0, 6.3*math.sin(a)) for a in np.linspace(0, 2*math.pi, 49)[:-1]], circ(.45, 8), None, GOLD, closed=True)
                for i in range(16):
                    a = math.pi*2*(i+.5)/16; l = 4.6 if i % 2 else 2.7
                    with at(rot('y', -a+math.pi/2)): lathe('metal', [(.05, 0), (.62, 0), (.5, l*.3), (.04, l)], 8, (0, 0, 7.9), GOLD)
                    if i % 2: cyl('metal', (6.9*math.cos(a), .6, 6.9*math.sin(a)), .42, .5, 10, .12, '#8e1d14', 'v')
            for s, i in ((-1, 1), (1, 2)): # a pauldron: two plates and a rolled rim, riveted
                z = see.top(s*7*wide, 0); part = [0, 0, 0, 0]; part[i] = .3*k
                with at(tr(s*7.9*wide, -.1, z-3.4), rot('y', s*.6), sc(1, 1.12, 1)), ext(part=tuple(part)):
                    lathe('metal', [(3.9, .1), (4.45, 0), (4.6, .45), (4.3, .85), (4.05, .9), (3.85, 1.7), (3.3, 2.7), (3.05, 2.75), (2.9, 3.1), (1.9, 3.9), (.8, 4.25), (.55, 4.9), (.05, 5.3)], 32, (0, 0, 0), GOLD)
                    for c in range(12): a = c*math.pi/6; cyl('metal', (4.12*math.cos(a), 4.12*math.sin(a), 1.25), .28, .5, 8, .1, BRASS)
            for g in (0, 1.6): chain([(x, see.front(x, sh-z-g*(1-abs(x)/5))+.5, sh-z-g*(1-abs(x)/5)) for x, z in ((-5, 2.6), (-3, 3.8), (-1.2, 4.6), (1.2, 4.6), (3, 3.8), (5, 2.6))], .42, GOLD, 9)
    o.update(see=see, sh=sh, hz=hz, bz=bz, k=k); return o
def hands(o, curl=.9):
    for s, q, U, S, E, W, d in o['arms']:
        pen = o.get('pen') and s < 0
        with ext(part=(0, o['k'], 0, .9 if pen else 0) if s < 0 else (0, 0, o['k'], 0)): hand(W+d*1.5, d, (-s, 0, .25), curl, pen=pen)
        if pen:
            with ext(part=(0, o['k'], 0, 1)): feather(hand_at(W+d*1.5, d, (-s, 0, .25)))
def feather(p):  # a quill in the pinch of a writing hand (hand_at): its nib on the page, its shaft leaning back over the thumb's root, a vane either side
    f = lambda q: (q[0], -q[1], q[2]); Q = [np.array(q) for q in cat([tuple(p(*q)) for q in ((3.95, 1.3, -2.0), (3.15, 1.25, -.5), (1.9, 1.35, 1.9), (.4, 1.75, 5.0), (-1.7, 2.6, 8.8))], 6)]; n = len(Q)
    tube('smooth', [f(q) for q in Q], .13, 6, BONE, 4); tube('smooth', [f(q) for q in Q[:3]], .15, 6, '#2a2018', 4)
    side = p(0, 1, 0)-p(0, 0, 0); back = p(-1, 0, .5)-p(0, 0, 0); k0 = int(n*.42); wide = lambda t, w: w*min(1, t/.16)**.7*(1-max(0, (t-.55)/.45)**2.2)
    for sd, w in ((-1, 1.35), (1, .85)):
        for k in range(k0, n-1):
            t0, t1 = (k-k0)/(n-1-k0), (k+1-k0)/(n-1-k0); a, b = wide(t0, w), wide(t1, w)*(.8 if k % 5 == 3 else 1); ax = Q[k+1]-Q[k]; ax = ax/np.linalg.norm(ax)
            edge = lambda q, r: q+side*sd*r+ax*r*.75+back*r*.22
            quad('smooth', [f(Q[k]), f(edge(Q[k], a)), f(edge(Q[k+1], b)), f(Q[k+1])], col='#efe6cf' if k % 2 else '#e4d9bd', two=True)
def scribe(): hands(robed(42))
def scribe_sit():
    with at(tr(0, 0, -1.5)): hands(robed(40.5, 1, True, pen=True))
    box('wood', -6, 6, -6.4, 3.6, 7.4, 8.7, OAK, .4); [box('wood', s*5-.9, s*5+.9, -5.6, 3, 0, 7.6, DARK, .3) for s in (-1, 1)]
def adept():  # a lesser acolyte: small under the same cowl, scroll cases strapped on its back
    with at(sc(.74)):
        o = robed(39, 1.02); hands(o); sh = o['sh']; v = o['see'].back(0, sh-7)-1.7
        for u, z, a in ((-3, -12.4, -.13), (0, -11.4, .03), (3, -12.8, .15)):
            with at(tr(u, v, sh+z), rot('y', a)):
                lathe('leather', [(.4, 0), (1.3, .15), (1.4, .4), (1.4, 11), (1.3, 11.3), (.4, 11.5)], 18, (0, 0, 0), '#5a3b26'); [lathe('metal', [(1.38, z), (1.56, z+.1), (1.56, z+.8), (1.38, z+.9)], 18, (0, 0, 0), BRASS) for z in (.5, 5.2, 9.9)]; lathe('metal', [(1.2, 11.3), (.9, 12), (.35, 12.3), (.3, 12.9), (.05, 13.1)], 14, (0, 0, 0), BRASS)
        for z in (-8.6, -4): sweep('leather', [(-5.4, v+2.2, sh+z), (-3, v-1.3, sh+z), (0, v-1.65, sh+z), (3, v-1.3, sh+z), (5.4, v+2.2, sh+z)], [(-.2, -.6), (.2, -.6), (.2, .6), (-.2, .6)], (0, 0, 1), '#2f1e13')
def face(z, lens=True):  # an old hard man's face, looking south: its chin at z, 8 px to its crown
    SK = '#b08a6c'
    def f(X):
        Y = [np.abs(X[0]), X[1], X[2]-z]; q = smin(ell(Y, (0, .5, 5.2), (2.75, 3.3, 3.4)), ell(Y, (0, -1, 2.3), (1.9, 1.9, 2.5)), 1)
        q = smin(q, cap(Y, (.35, -2.75, 5.0), (1.75, -2.2, 4.95), .42, .4), .4)  # the brow
        q = smin(q, cap(Y, (0, -2.75, 4.7), (0, -3.75, 3.35), .3, .5), .3); q = smin(q, cap(Y, (.42, -3.0, 3.2), (.5, -2.8, 3.25), .3), .2)  # the nose
        q = smin(q, cap(Y, (1.35, -2.0, 3.7), (2.15, -.9, 4.0), .5, .45), .5)  # the cheekbones
        q = smax(q, -ell(Y, (1.0, -3.1, 4.3), (.66, .75, .5)), .25); q = smin(q, ell(Y, (1.0, -2.28, 4.28), (.5, .45, .42)), .05)  # the sockets, the eyes
        q = smax(q, -ell(Y, (1.75, -1.9, 2.5), (.55, .8, 1)), .4)  # hollow cheeks
        q = smin(q, cap(Y, (0, -2.75, 2.35), (.65, -2.5, 2.28), .3, .2), .15); q = smin(q, cap(Y, (0, -2.72, 1.85), (.55, -2.5, 1.88), .32, .2), .15); q = smax(q, -cap(Y, (0, -3.05, 2.1), (.8, -2.7, 2.06), .11), .06)  # the mouth
        q = smin(q, ell(Y, (0, -2.1, .75), (.95, .85, .8)), .4); q = smin(q, ell(Y, (2.8, .5, 4), (.35, .75, 1.05)), .15); return smin(q, cap(Y, (0, .8, 2), (0, 1, -2.4), 2), .6)
    def skin(P):
        a, y, h = np.abs(P[:, 0]), P[:, 1], P[:, 2]-z; c = np.tile(hexc(SK), (len(P), 1)); d = lambda cx, cy, cz, r: np.exp(-(((a-cx)/r)**2+((y-cy)/r)**2+((h-cz)/r)**2))
        c = c*(1-.62*d(1, -2.8, 4.35, .75))[:, None]*(1-.3*d(1.8, -1.9, 2.5, 1))[:, None]; c = c*(1-np.array((.05, .3, .3))*d(0, -3.7, 3.3, .8)[:, None]); c = np.where(((h < 2.0) & (y < .2) | (h < 2.75) & (h > 2.35) & (a < 1.3) & (y < -2))[:, None], c*.62+hexc('#6e665c')*.22, c)  # a grey stubble, a moustache
        return np.where((d(1, -2.75, 4.28, .42) > .5)[:, None], hexc('#d8d2c4')*(1-.9*(((P[:, 0:1]*np.sign(P[:, 0:1])-1)**2+(P[:, 2:]-z-4.28)**2) < .03)), c)
    sdf('smooth', f, (-3.6, -4.8, z-2.4), (3.6, 4.4, z+9), .15, SK, colf=skin, ratio=.55)
    tube('smooth', [(-2.4, 1.7, z+5.1), (-1.75, 2.5, z+3.9), (-1.5, 2.45, z+2.7)], .09, 5, '#7c4a3c', 4)  # an old scar
    if lens: # an eye of glass and brass
        lathe('metal', [(.62, -.6), (.95, -.4), (1.0, .35), (.78, .6), (.62, .45)], 22, (1.02, 2.75, z+4.32), BRASS, 'v'); hose([(1.9, 2.2, z+4.5), (2.9, .8, z+5), (2.9, -1.2, z+3.4), (2.2, -2, z+.6)], .24, IRON, 8, 'metal')
        with ext(e=.45): lathe('smooth', [(.66, 0), (.5, .25), (.05, .36)], 20, (1.02, 2.9, z+4.32), '#ff3a22', 'v')
STAFF = (9.1, 10.6)  # where the inquisitor holds his staff (u, v)
def watch():  # the night watchman: an inquisitor, in a long coat and a high hat, a lantern on a staff in one hand, the other on his sword
    sh = 31.5; bz = 21.; COAT, LINE, CAPE = '#231d20', '#5e1410', '#6e1712'; k = .3; W2 = ((-9.6, -5.4, bz-.6), (10.2, -7.2, sh-9.6))
    def plate(X):
        x, y, z = X; a = np.abs(x); chest = ell(X, (0, .3, 27.8), (7.1, 5.9, 5.6))-.45*np.exp(-(a/.8)**2)*np.clip((31-z)/3, 0, 1); w = np.clip(z-20.6, 0, 9); waist = (np.sqrt((x/1.2)**2+((y-.2)/.98)**2)-5.2-.05*w-.3*(1-(w/1.45) % 1))*.85
        f = smin(chest, smax(waist, np.abs(z-22.8)-2.4, .2), .35); rim = np.abs(np.sqrt(x**2+(z-32.6)**2)-3.9); return smax(f-.3*np.exp(-(rim/.4)**2), np.maximum(np.maximum(y-1.5, 20.5-z), np.maximum(z-31.8, 3.6-np.sqrt(x**2+(z-32.6)**2))), .2)
    o = tailor(W2, sh, .96, False, bz, 2.6, True, k, 9.6, True, 34, (C.solid(plate, (-9, -8.5, 20), (9, 3, 33), .4),)); p, V = o['skirt'], o['skirtV']; hem = o['hem']; n, m = p.n-1, p.m-1
    # boots, breeches, the coat over them, its lining turned at the edges
    for s, y in ((-1, .9), (1, -.4)):
        x = s*3.1; sdf('cloth', lambda X: cap(X, (x, -y*.4, bz-2), (x, -y, 8), 2.6, 1.9), (x-3.4, -5, 7), (x+3.4, 5, bz+1), .4, '#2b2622', ratio=.35)
        sdf('leather', lambda X: smax(smin(cap(X, (x, -y, 11), (x, -y, 2.2), 2.25, 1.75), smin(cap(X, (x, -y-.2, 1.5), (x, -y-3.9, 1.1), 1.7, 1.3), ell(X, (x, -y+.6, 1), (1.6, 1.6, 1.4)), .6), 1)+.1*np.sin(X[2]*2.6)*np.exp(-((X[2]-4.6)/1.8)**2), -X[2]+.1, .15), (x-3.4, -8, 0), (x+3.4, 6, 14), .28, '#1a1412', ratio=.4)
        lathe('leather', [(2.1, 9.6), (2.55, 9.8), (2.7, 11.8), (2.45, 12), (2.2, 11.6)], 20, (x, y, 0), '#241a16'); [box('metal', x-.6, x+.6, y+1.9, y+2.3, z, z+.8, BRASS, .1) for z in (3.4, 6.6)]
    C.sew(p, V, 'leather', COAT, part=hem, rows=(0, n-2), cols=(2, m-2), shade=lambda W: np.where(np.arange(len(W))[:, None] < len(W)//2, 1., np.array(hexc(LINE)/hexc(COAT)*.8)[None]))
    C.sew(p, V, 'cloth', '#a77b34', rows=(n-2, n), proud=.13, thick=.25, part=hem); [C.sew(p, V, 'cloth', '#a77b34', rows=(0, n-2), cols=c, proud=.13, thick=.25, part=hem) for c in ((0, 2), (m-2, m))]
    for s, q, U, S, E, W, d in o['arms']: C.sew(q, U, 'leather', COAT, part=o['sleeve'](s, S), thick=.35, shade=shaded(.4), rows=(0, q.n-6)); C.sew(q, U, 'cloth', '#a77b34', rows=(q.n-6, q.n-1), proud=.2, thick=.3, part=o['sleeve'](s, S))
    # the breastplate: a keel, a rolled neck, an engraved sun with an eye, riveted straps
    sdf('smooth', plate, (-9, -8.5, 20), (9, 3, 33), .2, '#6a7078', ratio=.4); see = Seen(C.solid(plate, (-9, -8.5, 20), (9, 3, 33), .4)); v = see.front(0, 27)
    with at(tr(0, v-.25, 27)):
        for i in range(12): a = i*math.pi/6; l = 2.5 if i % 2 else 1.9; prism('metal', [(.9*math.cos(a-.2), .9*math.sin(a-.2)), (l*math.cos(a), l*math.sin(a)), (.9*math.cos(a+.2), .9*math.sin(a+.2))], 0, .5, .05, GOLD)
        cyl('metal', (0, .4, 0), 1.15, .7, 20, .2, GOLD, 'v'); cyl('smooth', (0, .8, 0), .6, .4, 16, .15, '#8e1d14', 'v')
    th = np.linspace(0, 2*math.pi, 49)[:-1]; sweep('leather', [(1.05*7*math.sin(a), .95*7*math.cos(a)-.1, bz-.2) for a in th], [(-.35, -1), (.35, -1), (.45, -.8), (.45, .8), (.35, 1), (-.35, 1)], (0, 0, 1), '#3d2718', closed=True); box('metal', -1.5, 1.5, 6.6, 7.4, bz-1.4, bz+1, BRASS, .2, seg=2); box('leather', -.9, .9, 7, 7.55, bz-.8, bz+.4, '#2a1a10', .1)
    # a baldric, a pistol in it; seals on the coat; a sword at his side, his left hand on its hilt
    sweep('leather', [(-5.6, see.front(-5.4, 30)+.3, 30), (-3, see.front(-3, 27.8)+.35, 27.8), (0, v+.2, 24.8), (3, see.front(3, 22.8)+.35, 22.8), (5.4, 4.6, 21.4)], [(-.22, -.8), (.22, -.8), (.22, .8), (-.22, .8)], (.5, .2, .8), '#3d2718')
    with at(tr(3.6, 7.2, 20.6), rot('y', -.5)): tube('metal', [(0, 0, -5.4), (0, 0, 0)], .55, 12, '#4a4e55', smooth=False); box('wood', -.6, .6, -.7, .7, -3.6, .6, OAK, .3); tube('wood', [(0, 0, .2), (.5, 0, 1.6), (1.6, 0, 2.6)], .62, 9, OAK, 4); lathe('metal', [(.3, 0), (.8, .3), (.8, .8), (.3, 1.1)], 12, (1.7, 0, 2.5), BRASS); cyl('metal', (0, .7, .3), .55, .5, 12, .1, BRASS, 'v')
    seal(-3.6, see.front(-3.6, 23.6)+.4, 23.2, 6.4, .8)
    with at(tr(-9.7, 3.4, bz-1), rot('x', .62), rot('y', .1)):
        box('leather', -.9, .9, -.35, .35, -21, -1, '#2a1a16', .25); [box('metal', -1.05, 1.05, -.5, .5, z, z+1.6, GOLD, .2) for z in (-21.6, -11, -2.6)]; box('metal', -3, 3, -.5, .5, -.9, 0, GOLD, .3); [lathe('metal', [(.05, -.6), (.6, -.3), (.6, .3), (.05, .6)], 10, (x, 0, -.45), GOLD) for x in (-3, 3)]; tube('leather', [(0, 0, 0), (0, 0, 3.6)], .5, 10, '#4c0f0b', smooth=False); lathe('metal', [(.3, 3.5), (.95, 4), (1, 4.6), (.4, 5.2)], 14, (0, 0, 0), GOLD)
    # the short cape, its collar standing round the neck
    p, V = o['cape'], o['capeV']; n, m = p.n-1, p.m-1; lift = o['lift']; C.sew(p, V, 'cloth', CAPE, part=lift, shade=shaded(.4), rows=(0, n-2), cols=(2, m-2)); C.sew(p, V, 'cloth', '#a77b34', rows=(n-2, n), proud=.15, thick=.3, part=lift); [C.sew(p, V, 'cloth', '#a77b34', rows=(0, n-2), cols=c, proud=.15, thick=.3, part=lift) for c in ((0, 2), (m-2, m))]
    see = Seen(*o['on']); [(cyl('metal', (s*4.4, see.front(s*4.4, sh-1)+.2, sh-1), 1, .8, 16, .25, GOLD, 'v')) for s in (-1, 1)]; chain([(s*4.2, w, sh-1.4) if abs(s) == 1 else (0, w, sh-3) for s, w in ((-1, see.front(-4.2, sh-1.4)+.6), (0, max(v, see.front(0, sh-3))+.5), (1, see.front(4.2, sh-1.4)+.6))], .3, GOLD, 12)
    with ext(part=(1, 0, 0, 0)):
        def collar(X): a = np.arctan2(X[0], -X[1]); r = np.sqrt(X[0]**2+(X[1]-.4)**2); h = X[2]-sh; return smax(smax(np.abs(r-3.9-.18*np.maximum(h, 0))-.3, h-3.7-.9*np.cos(a+math.pi), .15), .45-np.abs(a), .2)
        sdf('leather', collar, (-6, -6, sh-1), (6, 6.5, sh+6), .24, COAT, ratio=.4); face(sh+1)
        def scarf(X): a = np.arctan2(X[0], -X[1]); q = np.sqrt(X[0]**2+(X[1]-.2)**2)-2.7; h = X[2]-sh-.5+.45*np.cos(a); return smin(np.sqrt(q**2+(h/1.25)**2)-.95-.13*np.sin(7*a+h*2.4)-.08*np.sin(4.5*h+3*a), smax(ell(X, (0, -3.7, sh-1.6), (1.5, .75, 2.4))+.13*np.sin(X[0]*5+X[2]*.5), X[2]-sh-.8, .2), .3)
        sdf('cloth', scarf, (-5, -6, sh-5), (5, 5, sh+3), .22, '#b9ad94', ratio=.45)
        # the hat: a wide brim that sags, a tall crown, a band and its buckle
        z = sh+7; brim = lambda X: smax(np.abs(X[2]-z+.055*(np.abs(X[0])**1.5)*.35-.012*X[1]**2+.05*np.minimum(X[1]+3, 0)**2*.25)-.32, np.sqrt((X[0]/1.02)**2+X[1]**2)-8.2, .25)
        sdf('leather', brim, (-9.5, -9.5, z-4), (9.5, 9.5, z+3), .3, '#1c1718', ratio=.35)
        def crown(X): q = np.clip((X[2]-z)/5.6, 0, 1); r = np.sqrt((X[0]/.97)**2+(X[1]-.3-q*.5)**2); return smax(smax(r-3.95+.75*q+.12*np.sin(2*np.arctan2(X[0], X[1]))*q, X[2]-z-5.6+.5*np.exp(-(X[0]/1.5)**2), .5), z-.4-X[2], .1)
        sdf('leather', crown, (-5, -5, z-1), (5, 5.5, z+8), .3, '#1f191a', ratio=.35)
        lathe('leather', [(3.9, 0), (4.1, .1), (3.98, 1.5), (3.8, 1.6)], 32, (0, -.4, z+.3), '#5e1410'); box('metal', -1.1, 1.1, 3.4, 4.1, z+.2, z+2.1, GOLD, .15); box('leather', -.6, .6, 3.8, 4.2, z+.65, z+1.65, '#3a0d0a', .05)
    for s, q, U, S, E, W, d in o['arms']:
        with ext(part=(0, k, 0, 0) if s < 0 else (0, 0, k, 0)): hand(W+d*1.3, d, (-s, 0, .25) if s < 0 else (0, 0, 1), 1.7, '#2a1c15')
    X, Y = STAFF; w = W+d*3.4+np.cross(d, (0, 0, 1))*1.0; assert abs(w[0]-X) < .25 and abs(-w[1]-Y) < .25, ('the staff is not in his hand', w)
    with ext(part=(0, 0, k, 0)):
        tube('wood', [(X, Y, 0), (X, Y, 24), (X, Y, 45)], .6, 12, DARK, smooth=False); [lathe('metal', [(.62, z), (.85, z+.15), (.85, z+.9), (.62, z+1.05)], 14, (X, Y, 0), BRASS) for z in (.2, 17, 43.6)]
        tube('metal', [(X, Y, 44.6), (X+.8, Y, 47), (X+3, Y, 47.6), (X+4.4, Y, 45.8), (X+4.4, Y, 44.4)], .38, 10, IRON, 6); L = X+4.4
        for i in range(6): a = i*math.pi/3+.3; tube('metal', [(L+1.75*math.cos(a), Y+1.75*math.sin(a), 35.8), (L+1.75*math.cos(a), Y+1.75*math.sin(a), 41.4)], .17, 6, BRASS, smooth=False)
        lathe('metal', [(.3, 34.4), (1.2, 34.7), (2.2, 35.2), (2.2, 35.9), (1.6, 36)], 20, (L, Y, 0), BRASS); lathe('metal', [(2.1, 41.2), (2.5, 41.4), (2.3, 41.9), (1.1, 43), (.6, 43.3), (.5, 44), (.2, 44.4)], 20, (L, Y, 0), BRASS); flame(L, Y, 36.4, 1.4)
# ---- the master's machines
GUN = '#646a72'  # gunmetal, bright enough to stand out against the hall behind
def beam(a, b, w=1.3, t=.9, col=GUN):  # an arm's girder: two plates, a rod between them, its rivets
    a, b = np.array(a, float), np.array(b, float); d = b-a; d /= np.linalg.norm(d); side = np.cross(d, (0, 1, 0)); side = side/np.linalg.norm(side) if np.linalg.norm(side) > .2 else np.array((1., 0, 0)); o = np.cross(d, side)
    for k in (-1, 1): q = o*k*t; sweep('smooth', [tuple(a+q), tuple((a+b)/2+q), tuple(b+q)], [(-w, -.28), (w, -.28), (w, .28), (-w, .28)], tuple(o), col, rad=[1.15, .8, 1])
    tube('metal', [tuple(a+side*.2), tuple(a+(b-a)*.55)], .75, 7, STEEL, smooth=False); tube('metal', [tuple(a+(b-a)*.5), tuple(b)], .42, 6, BRASS, smooth=False)
def knuckle(c, r, w=3.4, ax='v'):  # a joint: a drum, its bolted face
    cyl('smooth', c, r, w, 28, .4, GUN, ax); n = {'u': (1, 0), 'v': (0, 1)}[ax]
    for k in (-1, 1): q = (c[0]+n[0]*k*w/2, c[1]+n[1]*k*w/2, c[2]); cyl('metal', q, r*.62, .7, 20, .2, BRASS, ax); [cyl('metal', tuple(np.array(q)+(np.array((0, math.cos(a), math.sin(a))) if ax == 'u' else np.array((math.cos(a), 0, math.sin(a))))*r*.8), .3, w*0+1, 6, .1, STEEL, ax) for a in np.linspace(0, 5.24, 6)]; cyl('metal', (q[0]+n[0]*k*.3, q[1]+n[1]*k*.3, q[2]), r*.26, .7, 8, .1, STEEL, ax)
def jaw(c, d, side, L, k):  # one jaw of a pincer from c along d, bowed out to side, toothed inside
    c, d, side = (np.array(x, float) for x in (c, d, side)); P = [c+side*.5, c+d*L*.3+side*L*.42, c+d*L*.7+side*L*.4, c+d*L+side*L*.06]
    Q = cat([tuple(p) for p in P], 7); sweep('smooth', [tuple(q) for q in Q], [(-.75, -.6), (-.45, -.95), (.45, -.95), (.75, -.6), (.75, .6), (.45, .95), (-.45, .95), (-.75, .6)], None, k, rad=[1.3-.85*(i/(len(Q)-1))**1.5 for i in range(len(Q))])
    sweep('metal', [tuple(q+side*.55) for q in Q[1:-3]], [(-.3, -.3), (.3, -.3), (.3, .3), (-.3, .3)], None, BRASS); a, b = c-d*1.2+side*2.2, c+d*L*.38+side*L*.5; tube('metal', [tuple(a), tuple(a+(b-a)*.55)], .5, 8, STEEL, smooth=False); tube('metal', [tuple(a+(b-a)*.5), tuple(b)], .28, 7, '#c9ccd0', smooth=False)  # a rib, a ram that shuts it
    for t in (.42, .52, .62, .72, .82): p = c+d*L*t+side*L*(.36 if t < .7 else .28); tube('metal', [tuple(p), tuple(p-side*1.1)], .4, 6, '#8d9197', smooth=False)
def pincer(c, d, side, L=8, col=GUN):
    jaw(c, d, side, L, col); jaw(c, d, -np.array(side, float), L, col)
def hose(P, r=.6, col=INK, n=12, mat='leather'):  # a ribbed hose, a brass collar at each end
    n = max(4, int(sum(math.dist(a, b) for a, b in zip(P, P[1:]))/(len(P)-1)/(r*.55))); tube(mat, P, r, 9, col, n, rib=1); [lathe('metal', [(r*1.1, -.5), (r*1.6, -.3), (r*1.6, .3), (r*1.1, .5)], 12, q, BRASS) for q in (P[0], P[-1])]
def magos():  # the hall's master, seated: a machine under a red robe. Its seat at z 12, its back at v -7
    with at(tr(0, 1, 0)):
        def trunk(X): Y = [np.abs(X[0]), X[1], X[2]]; return smin(ell(X, (0, 0, 25), (10, 7, 11)), cap(Y, (3, 0, 31), (9.6, 0, 29.4), 4), 3)
        def legs(X): Y = [np.abs(X[0]), X[1], X[2]]; return np.minimum(np.minimum(cap(Y, (4, 0, 14.6), (6, -11, 14.8), 4.6, 4), cap(Y, (6, -11, 14.4), (6.4, -12, 2), 3.8, 3)), np.maximum(np.abs(X[0])-10, np.maximum(np.abs(X[1]-1.2)-5.8, X[2]-15)))
        BORDER = '#8f6a30'; body = C.solid(lambda X: np.minimum(trunk(X), legs(X)), (-15, -17, -1), (15, 9, 37), .7)
        def skirt(r, c): a = 2*math.pi*(1-c); f = max(0, math.cos(a)); L = 18.8+8*f**2; s = .6*(1-.92*f**1.2); q = 1+.05*math.sin(17*a)*(1-r); h = r*L*math.sqrt(1-s*s); return ((10.9*q+h*.8)*math.sin(a), -(7.9*q+h*(1 if f > 0 else .15))*math.cos(a), 20-r*L*s+(1.4*f if r > 0 else 0))
        p = C.Panel(44, 210, skirt, True); V = C.fall(p, lambda i, j: float(i == 0), [body, GROUND], 70); on = [body, C.cloth_as(p, V)]; C.sew(p, V, col=RED, shade=shaded(.3), rows=(0, 39), inside=14); C.sew(p, V, col=BORDER, rows=(39, 43), proud=.18, thick=.35); C.sew(p, V, col=BORDER, rows=(36, 37), proud=.16, thick=.3)
        sdf('cloth', trunk, (-15, -9, 18), (15, 9, 37), .5, RED, ratio=.3)
        for s in (-1, 1): # the arms of flesh are gone: sleeves, steel wrists, long brass fingers on the throne's arms
            S, E, W = np.array((s*9.8, 0, 28.6)), np.array((s*13.4, -3, 21.6)), np.array((s*12.4, -12, 20.6)); q, U, d = sleeve(S, E, W, 1.3, 2.2, [body, C.cloth_as(p, V, .1)]); on.append(C.cloth_as(q, U))
            C.sew(q, U, col=RED, shade=shaded(.2), rows=(0, 25), inside=18); C.sew(q, U, col=BORDER, rows=(25, 29), proud=.18, thick=.35)
        # the mantle: from drum to drum over the breast, its ends free before the engine
        def bust(X): Y = [np.abs(X[0]), X[1], X[2]]; return smin(trunk(X), smin(cap(Y, (9.8, 0, 28.6), (13.4, -3, 21.6), 4.2, 3.9), cap(Y, (13.4, -3, 21.6), (12.4, -12, 20.6), 3.9, 3.7), .6), 1.4)
        def fly(r, c): a = math.radians(104-208*c); q = 5.6+r*13; return (1.35*q*math.sin(a), -q*math.cos(a), 34.4+2*math.sin(min(1, r*3)*math.pi/2)-r*1.2)
        p = C.Panel(34, 130, fly); V = C.fall(p, lambda i, j: float(i == 0), [C.solid(bust, (-20, -18, 14), (20, 9, 37), .7)], 64); C.sew(p, V, col=RED, shade=shaded(.35), rows=(0, 29), cols=(3, 126), inside=14); C.sew(p, V, col=BORDER, rows=(29, 33), proud=.18, thick=.4); [C.sew(p, V, col=BORDER, rows=(0, 29), cols=c, proud=.17, thick=.4) for c in ((0, 3), (126, 129))]; on.append(C.cloth_as(p, V)); see = Seen(*on)
        lathe('leather', [(5.6, -1.2), (7, -.9), (7.4, 0), (7, .9), (5.4, 1.1)], 40, (0, 0, 34.6), '#4a0f0c')
        # the head: a heavy cowl, a dark hollow, one great lens and two small, hoses for a beard
        hz = 38.5
        def out(X): return smin(ell(X, (0, .8, hz), (5.4, 5.8, 6.4)), cap(X, (0, -3, hz+4.4), (0, 3, hz+4.6), 1.5, 2), 1.8)
        def hole(X): return ell(X, (0, -4.6, hz-1), (3.7, 7, 4.7))
        with ext(part=(1, 0, 0, 0)):
            hl, hh = (-8, -8, 32), (8, 9, 47)
            sdf('cloth', lambda X: smax(smax(out(X), -hole(X), .5), 32.6-X[2], .3), hl, hh, .26, colf=lambda P: np.where(hole([P[:, 0], P[:, 1], P[:, 2]])[:, None] < .3, .12, 1)*hexc(RED)[None], ratio=.42)
            sdf('cloth', lambda X: smax(smax(out(X)-.3, -(hole(X)+.1), .12), np.maximum(np.maximum(hole(X)-1.2, X[1]-.5), 33-X[2]), .12), hl, hh, .22, BORDER, ratio=.42)
            sdf('smooth', lambda X: ell(X, (0, -.4, hz-.6), (3.8, 3.6, 4.6)), (-5, -5, hz-6), (5, 5, hz+5), .6, '#070606', ratio=.4)
            for u, z, r, q in ((1.35, .9, 1.15, 5.2), (-1.3, 1.3, .7, 4.4), (-1.5, -.5, .5, 4.2)):
                cyl('metal', (u, q-.6, hz+z), r*1.35, 2, 24, .2, IRON, 'v'); lathe('metal', [(r*.86, 0), (r*1.3, 0), (r*1.36, .3), (r*1.2, .75), (r*.95, .8), (r*.86, .5)], 24, (u, q+.3, hz+z), BRASS, 'v')
                with ext(e=.49): cyl('smooth', (u, q+.65, hz+z), r*.9, .4, 24, .16, GREEN, 'v')
            box('metal', -1.9, 1.9, 2.4, 5, hz-4.6, hz-1.6, IRON, .5); [cyl('metal', (k*.95, 5.1, hz-3), .55, .7, 8, .1, BRASS, 'v') for k in (-1, 0, 1)]
        for k in range(6): u = (k-2.5)*.75; hose([(u, 5.2, hz-4.2), (u*1.8, max(8.2, see.front(u*1.8, hz-8)+.6)+(k % 2)*.6, hz-8), (u*2.6, max(9.4, see.front(u*2.6, hz-12.5)+.6)+(k % 2)*.6, hz-12.5), (u*1.7, 9.6, hz-15)], .5, INK if k % 2 else STEEL, 9, 'leather' if k % 2 else 'metal')
        # the breast: a control box, its screen and dials, chains and a caged lamp
        box('metal', -4.6, 4.6, 7.6, 11.6, 19.5, 26, IRON, .5, seg=2); box('metal', -4.1, .7, 11.4, 12, 21, 25.4, BRASS, .15); [cyl('metal', (2.7, 11.8, z), 1.05, .8, 10, .15, BRASS, 'v') for z in (24.2, 21.4)]
        with ext(e=.49): quad('smooth', [(-3.6, 12.08, 21.5), (.2, 12.08, 21.5), (.2, 12.08, 24.9), (-3.6, 12.08, 24.9)], col=GREEN); cyl('smooth', (2.7, 12.2, 24.2), .5, .3, 8, .05, '#ff5a2a', 'v')
        for s in (-1, 1): hose([(s*4.4, 9.6, 21), (s*8, 12.6, 17.6), (s*11.4, 9, 20), (s*12.4, 2, 26)], .85, STEEL, 12, 'metal'); hose([(s*4.4, 9.6, 24.6), (s*9.6, 11.6, 24.4), (s*12, 4, 29.4), (s*8, -5, 31)], .7, INK)
        y = see.front(6.2, 9.5)+1.9; q = see.front(6.2, 16)+.5; chain([(5.4, q-3, see.top(5.4, q-3)+.4), (6, q, 16.4), (6.2, y, 13.4)], .36, BRASS, 8)
        lathe('metal', [(.4, 0), (1.5, .5), (1.5, 1), (1.5, 1.2)], 8, (6.2, y, 7.4), BRASS); lathe('metal', [(1.6, 0), (1.2, 1), (.4, 1.7)], 8, (6.2, y, 11.2), BRASS); [tube('metal', [(6.2+1.3*math.cos(a), y+1.3*math.sin(a), 8.4), (6.2+1.3*math.cos(a), y+1.3*math.sin(a), 11.3)], .18, 4, BRASS, smooth=False) for a in (.4, 2, 3.5, 5.1)]; flame(6.2, y, 8.7, .75)
        y = see.front(-6, 13.5)+1.5; skull(-6, y, 13.2, .85, .3); hose([(-5, 11.4, 20.2), (-6.4, y-.8, 19.2), (-6, y-.2, 17)], .35, INK)
        for s in (-1, 1):
            cyl('metal', (s*12.4, 15.4, 20.4), 1.7, 3, 10, .3, IRON, 'v')
            for k in range(4): u = s*12.4+(k-1.5)*1.05; tube('metal', [(u, 16.4, 20.6), (u+(k-1.5)*.35, 18.6, 21), (u+(k-1.5)*.45, 20.2, 19.8), (u+(k-1.5)*.45, 20.6, 17.6)], .4, 5, BRASS, 3); lathe('metal', [(.6, -.3), (.6, .3)], 6, (u+(k-1.5)*.35, 18.6, 21), STEEL)
        # the engine on its back: a boiler, two stacks
        box('metal', -8, 8, -7.6, -3.6, 25, 37, IRON, .8, seg=2)
        for s in (-1, 1): lathe('metal', [(1.7, 34), (1.7, 42), (2.3, 42.5), (2.3, 43.6), (1.7, 44), (1.4, 47), (2, 47.6), (1.5, 48.6)], 12, (s*6, -6.4, 0), BRASS)
        # the great arm (its left, the east): shoulder drum, two girders, a drill beside heavy pincers
        A, B, Z, D = (13.5, -4.4, 35), (21, -3, 47), (22.6, 6.4, 53.6), (21.6, 14.6, 45)
        knuckle(A, 3.9, 4.4); beam(A, B, 1.9, 1.3); knuckle(B, 3.1, 4.2); beam(B, Z, 1.6, 1.1); knuckle(Z, 2.7, 4, 'u'); beam(Z, D, 1.4, 1); knuckle(D, 2.1, 3.4, 'u')
        pincer((21.6, 15.2, 43.6), (0, .25, -.97), (1, 0, 0), 9.4); lathe('metal', [(.05, -8), (.5, -6.6), (.45, -5.6), (.85, -5), (.7, -4), (1.15, -3.2), (1, -2.4), (1.5, -1.6), (1.6, 1.6), (.8, 2.2)], 9, (21.6, 9.6, 42.6), BRASS); tube('metal', [(21.6, 12.6, 46), (21.6, 9.6, 44)], .7, 6, IRON, smooth=False)
        hose([(12, -7, 33), (19.4, -7.4, 38), (24.6, -5.6, 47), (24.4, 2, 54), (23.8, 9, 52)], .6, INK); hose([(11, -7, 37), (15, -7.8, 45), (19.6, -5, 52), (21, 3, 57)], .5, STEEL, 12, 'metal')
        # the lesser arm (the west): lower, folded, a three-fingered grapple over the desk
        A, B, Z = (-13.5, -4.4, 34), (-21.6, -2.4, 42.6), (-20.6, 9.6, 41)
        knuckle(A, 3.3, 4); beam(A, B, 1.6, 1.1); knuckle(B, 2.7, 3.8, 'u'); beam(B, Z, 1.3, .9); knuckle(Z, 1.9, 3.2, 'u')
        for a in (.5, 2.6, 4.7): n = np.array((math.cos(a), math.sin(a)*.8, 0)); jaw((-20.6, 10.6, 39.6), (0, .15, -.98), n, 7, GUN)
        hose([(-12, -7, 32), (-19, -7, 35), (-24.4, -4.4, 42), (-23.6, 4.6, 44.4), (-21.8, 10, 42.6)], .55, INK)
        # two tendrils: an eye that looks about, a bundle of probes
        P = [(-5, -7, 36), (-10, -8, 45), (-12.6, -4, 52), (-10.4, 3, 54.4)]; tube('metal', P, .85, 11, STEEL, 24, rib=1); cyl('metal', (-10.2, 4.4, 54.2), 2.1, 3.4, 14, .5, IRON, 'v'); cyl('metal', (-10.2, 6.4, 54.2), 1.7, .8, 12, .2, BRASS, 'v')
        with ext(e=.49): cyl('smooth', (-10.2, 6.9, 54.2), 1.15, .4, 12, .1, GREEN, 'v')
        P = [(6, -7, 34), (9.6, -8, 42), (12.4, -3, 45.6), (13, 5, 42), (13.4, 8, 36.6)]; tube('metal', P, .95, 11, STEEL, 20, rib=1); lathe('metal', [(1, 0), (1.7, -.6), (1.6, -1.8), (1, -2.2)][::-1], 9, (13.4, 8, 36.8), BRASS)
        for k in range(8): a = k*.785+.2; r = 1.5+.7*(k % 3); e = (13.4+r*math.cos(a), 8.4+r*math.sin(a), 29.6-1.3*(k % 3)); tube('leather', [(13.4+.7*math.cos(a), 8+.7*math.sin(a), 34.8), (13.4+r*.8*math.cos(a), 8.2+r*.8*math.sin(a), 32.4), e], .24, 4, '#7a4a2c', 3); lathe('metal', [(.45, 0), (.3, -1.3)][::-1], 5, e, BRASS)
