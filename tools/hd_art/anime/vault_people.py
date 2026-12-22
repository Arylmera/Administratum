# The drawn cast of Vault 111: retro-futuristic post-war anime. Slender dwellers in fitted jumpsuits (few large folds,
# so the shade falls in clean shapes), 1950s swept hair, an old Overseer, a guard, the hovering helper robot. The
# designs, tints, ranks and parts are those of tools/hd_art/worlds/vault_people*.py. Uses tools/hd_art's kit, unchanged.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *
from figures import ramp

SUIT, YELLOW, BOOT, SOLE, BELT, STEEL, STEELD = '#ffffff', '#f2bc34', '#57391f', '#241a14', '#6b4527', '#aab4c0', '#77818e'
CHROME, DARK, BLK, VEST, VESTD, GREEN, AMBER, PAPER = '#c6ced6', '#39404b', '#12151a', '#46515f', '#2c333d', '#6ee89a', '#ffc04a', '#efe6c8'
SKIN, HAIR, EYE, LINE = .2, .3, .4, .5  # what the shader draws its own way (material.js vKind)
STILL = (0, 0, 0, 0); HEAD = (1, 0, 0, 0)

@contextmanager
def kind(k):
    b = CUR[0]; n = len(b.x)
    try: yield
    finally:
        for x in b.x[n:]: x[:, 2] = k
def lerp(T, z): return [float(np.interp(z, [t[0] for t in T], [t[i] for t in T])) for i in range(1, len(T[0]))]

# ---- lofts: rings of points joined into one clean skin
def loft(mat, rings, col, part=None, caps=(True, True)):
    m = len(rings[0]); V = [p for r in rings for p in r]; F = []
    for i in range(len(rings)-1):
        for j in range(m): F.append((i*m+j, i*m+(j+1) % m, (i+1)*m+(j+1) % m, (i+1)*m+j))
    for end, k in ((0, 0), (1, len(rings)-1)):
        if caps[end]:
            c = len(V); V.append(np.mean(rings[k], 0))
            for j in range(m):
                a, b = k*m+j, k*m+(j+1) % m; F.append((c, b, a) if end == 0 else (c, a, b))
    V = np.array(V, float); vol = 0
    for f in F:
        for i in range(1, len(f)-1): vol += V[f[0]].dot(np.cross(V[f[i]], V[f[i+1]]))
    if vol < 0: F = [f[::-1] for f in F]
    add(mat, V, F, [(V[k][0]*TILE+V[k][1]*TILE, V[k][2]*TILE) for f in F for k in f], col, 0, part)

def limb(mat, pts, radii, col, part=None, m=10, fold=None, n=5, caps=(True, True)):
    """a tube along pts (Blender's axes), its radius read along the way, fold(t, a) added to it"""
    P = np.array(cat([tuple(map(float, p)) for p in pts], n)); K = len(P); D = np.gradient(P, axis=0); D /= np.linalg.norm(D, axis=1)[:, None]+1e-9
    N = np.cross(D[0], (0, 1, 0) if abs(D[0][1]) < .9 else (1, 0, 0)); N /= np.linalg.norm(N); rings = []
    for i in range(K):
        N = N-D[i]*N.dot(D[i]); N /= np.linalg.norm(N); B = np.cross(D[i], N); t = i/(K-1); r = float(np.interp(t, np.linspace(0, 1, len(radii)), radii))
        rings.append([P[i]+(N*math.cos(a)+B*math.sin(a))*(r+(fold(t, a) if fold else 0)) for a in np.linspace(0, 2*math.pi, m+1)[:-1]])
    loft(mat, rings, col, part, caps)

# ---- the body: height, half width, half depth
BODY = [(17.6, 3.0, 2.2), (19.2, 4.45, 3.05), (21.0, 4.3, 2.95), (22.6, 3.8, 2.65), (25.0, 4.5, 3.1), (27.6, 5.25, 3.45), (30.0, 5.75, 3.2), (31.4, 5.3, 2.85), (32.4, 3.4, 2.35), (33.0, 1.9, 1.8)]
WAIST = 22.6
def body_at(a, z, out=0.):  # the suit's face at the angle a (0: before)
    rx, ry = lerp(BODY, z); w = .32*math.sin(a*5+1.3)*math.exp(-((z-24.0)/1.3)**2)+.22*math.sin(a*3-.6)*math.exp(-((z-20.6)/1.1)**2)  # bloused over the belt
    return np.array(((rx+w+out)*math.sin(a), -(ry+w+out)*math.cos(a), z))
def on_front(u, z, out=0., back=False):
    rx = lerp(BODY, z)[0]; a = math.asin(max(-.97, min(.97, u/(rx+out)))); return body_at(math.pi-a if back else a, z, out)

def sheet(mat, grid, col, inward=False):  # a grid of points (rows bottom to top, left to right as seen): one face outward
    n, m = len(grid), len(grid[0]); V = np.array([p for r in grid for p in r]); F = [(i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j) for i in range(n-1) for j in range(m-1)]
    out = sum(np.cross(V[f[1]]-V[f[0]], V[f[3]]-V[f[0]])[:2].dot(np.mean(V[list(f)], 0)[:2]) for f in F)  # seen from the body's axis
    if (out < 0) != inward: F = [q[::-1] for q in F]
    add(mat, V, F, [(V[k][0]*TILE, V[k][2]*TILE) for q in F for k in q], col, 0)

def wrap(a0, a1, z0, z1, out, col, mat='cloth', m=8, n=2, tilt=None):  # a band laid round the body
    sheet(mat, [[body_at(a, z+(tilt(a) if tilt else 0), out) for a in np.linspace(a0, a1, m)] for z in np.linspace(z0, z1, n)], col)

def patch(pts, out, col, mat='smooth', back=False):  # a flat shape of four corners (u, z) laid on the body: two along its foot, two along its head
    a, b, c, d = (np.array(q, float) for q in pts)
    sheet(mat, [[on_front(*(a+(b-a)*s), out, back) if t == 0 else on_front(*(d+(c-d)*s), out, back) if t == 1 else on_front(*((a+(b-a)*s)*(1-t)+(d+(c-d)*s)*t), out, back) for s in np.linspace(0, 1, 4)] for t in (0, .5, 1)], col)

def pelvis(H, K, part, wide=1.):  # the hips and the thighs' roots in one skin
    H, K = [np.array(q, float) for q in H], [np.array(q, float) for q in K]; c = (H[0]+H[1])/2
    def f(X):
        o = ell(X, c+(0, 0, .5), (4.2*wide, 2.85*wide, 2.7))
        for h, k in zip(H, K): o = smin(o, cap(X, h, h+(k-h)*.36, 2.3*wide, 2.02*wide), .9)
        return o
    P = np.array(H+[h+(k-h)*.36 for h, k in zip(H, K)])
    with ext(tint=2/4): sdf('cloth', f, P.min(0)-(3.5*wide, 4*wide, 4), P.max(0)+(3.5*wide, 4*wide, 4), .3, SUIT, part=part, ratio=.07)

def torso(seg=28):
    zs = [21.3, 22.6, 23.6, 24.4, 25.8, 27.6, 29.2, 30.4, 31.4, 32.4, 33.0]
    with ext(tint=2/4): loft('cloth', [[body_at(a, z) for a in np.linspace(0, 2*math.pi, seg+1)[:-1]] for z in zs], SUIT)

def trim():
    with ext(tint=3/4):
        wrap(-.085, .085, 23.0, 31.6, .2, '#ffffff', 'smooth', 3, 9)  # the front seam
        for s in (-1, 1): wrap(s*.5 if s < 0 else .5, s*1.25 if s < 0 else 1.25, 29.5, 29.95, .2, '#ffffff', 'smooth', 6, 2, lambda a: -(abs(a)-.5)*.6)  # the yoke, before
        wrap(math.pi-1.25, math.pi+1.25, 29.4, 29.9, .2, '#ffffff', 'smooth', 10, 2, lambda a: -math.cos(a-math.pi)*.5+.4)
    for s in (-1, 1):  # the collar's two wide points, turned down on the chest
        patch([(.3, 31.6), (2.15, 30.6), (2.45, 32.0), (.6, 32.9)] if s > 0 else [(-2.15, 30.6), (-.3, 31.6), (-.6, 32.9), (-2.45, 32.0)], .42, YELLOW)
    with ext(part=HEAD): loft('cloth', [[(r*math.sin(a), -r*.95*math.cos(a)+.05, z) for a in np.linspace(.45, 2*math.pi-.45, 16)] for r, z in ((2.05, 31.9), (2.1, 33.3), (1.95, 33.9))], YELLOW, caps=(False, False))
    # a breast pocket's flap, one side only
    with ext(tint=2/4): patch([(1.3, 26.9), (3.7, 27.0), (3.75, 28.1), (1.25, 28.0)], .34, '#b9b9c4', 'cloth')
    disc(2.5, -on_front(2.5, 27.4, .34)[1]+.12, 27.4, .28, .2, CHROME, 'metal', 8, 0)

def disc(u, v, z, r, t, col, mat='metal', n=10, b=.1): cyl(mat, (u, v, z), r, t, n, b, col, 'v', jit=0)

def belt():
    wrap(0, 2*math.pi, 21.7, 23.1, .42, BELT, 'leather', 25, 2)
    yf = -body_at(0, 22.4, .42)[1]
    box('metal', -1.05, 1.05, yf-.1, yf+.55, 21.5, 23.3, YELLOW, .25, jit=0); box('metal', -.55, .55, yf+.5, yf+.72, 21.95, 22.85, BELT, .08, jit=0)
    for u, z in ((-3.2, 21.9), (3.0, 22.0)):
        p = on_front(u, z, .6); box('leather', u-.85, u+.85, -p[1]-.5, -p[1]+.7, z-2.0, z+.4, '#7a5330', .35, jit=0); box('leather', u-.92, u+.92, -p[1]-.45, -p[1]+.82, z-.35, z+.55, '#54381f', .2, jit=0)

def mark(out=.74, z0=24.3, h=3.5):  # "111" sewn on the back
    for u in (-1.75, 0, 1.75):
        patch([(u-.28, z0), (u+.28, z0), (u+.28, z0+h), (u-.28, z0+h)], out, YELLOW, back=True)
        patch([(u+.2, z0+h-.95), (u+.82, z0+h-.95), (u+.3, z0+h), (u, z0+h-.2)], out+.04, YELLOW, back=True)
        patch([(u-.65, z0), (u+.65, z0), (u+.65, z0+.5), (u-.65, z0+.5)], out+.06, YELLOW, back=True)

def ranks():
    with ext(tint=4/4): wrap(math.pi-.95, math.pi+.95, 28.35, 29.1, .26, '#ffffff', 'smooth', 9, 2)  # the department's stripe over the shoulder blades
    with ext(rank=2):  # its satchel and the strap across him
        with ext(tint=4/4):
            for a0, a1, f in ((-1.3, 1.25, lambda a: 25.0+a*4.6), (math.pi-1.25, math.pi+1.3, lambda a: 25.0+(a-math.pi)*4.6)):
                sheet('leather', [[body_at(a, min(31.6, max(19.2, f(a)+d)), .62) for a in np.linspace(a0, a1, 11)] for d in (-.6, .6)], '#ffffff')
            box('leather', -7.0, -4.4, -2.0, 2.0, 16.4, 20.6, '#d0d0d0', .7, jit=0)
            box('leather', -7.15, -4.25, -2.2, 2.2, 19.0, 20.9, '#ffffff', .45, jit=0)
        box('metal', -7.45, -7.0, -.45, .45, 19.0, 20.0, CHROME, .1, jit=0)
    with ext(rank=3):
        for s, i in ((-1, 1), (1, 2)):  # layered steel shoulders, each with a yellow edge
            part = [0, 0, 0, 0]; part[i] = .3
            with ext(part=tuple(part)), at(tr(s*5.75, 0, 29.6), rot('y', s*.7), sc(.8, .95, .82)):
                lathe('metal', [(2.75, 0), (2.85, .35), (2.45, 1.3), (1.5, 2.05), (.05, 2.35)], 16, (0, 0, .3), STEEL, jit=0)
                lathe('metal', [(3.0, -.95), (3.1, -.55), (2.6, .45)], 16, (0, 0, .0), STEELD, jit=0)
                lathe('metal', [(3.12, -1.25), (3.2, -.95), (3.02, -.85)], 16, (0, 0, 0), YELLOW, jit=0)
        patch([(-4.1, 27.7), (-.5, 27.2), (-.45, 30.2), (-4.6, 30.4)], .52, STEEL, 'metal'); patch([(.5, 27.2), (4.1, 27.7), (4.6, 30.4), (.45, 30.2)], .52, STEEL, 'metal')
        patch([(-3.9, 26.9), (-.5, 26.4), (-.5, 27.2), (-4.1, 27.7)], .62, STEELD, 'metal'); patch([(.5, 26.4), (3.9, 26.9), (4.1, 27.7), (.5, 27.2)], .62, STEELD, 'metal')
        cog(2.5, -on_front(2.5, 28.9, .55)[1]+.25, 28.9, 1.0, 8, .4, YELLOW)
        with ext(tint=3/4):
            for k in range(3): patch([(-3.6, 28.0+k*.7), (-1.6, 27.85+k*.7), (-1.6, 28.25+k*.7), (-3.6, 28.4+k*.7)], .66, '#ffffff')

def cog(u, v, z, r, teeth, t, col):
    G = gear(r, teeth, .24); ring('metal', [(u+a, z+b) for a, b in G]+[(u+G[0][0], z+G[0][1])], [(u+a*.42, z+b*.42) for a, b in G]+[(u+G[0][0]*.42, z+G[0][1]*.42)], v-t/2, v+t/2, col)

# ---- hands, sleeves, the wrist computer
def hand(W, d, side, back, curl=.8, col='#f2c4a0', size=1.):
    """a slim hand from the wrist W along d, its thumb toward side, its back toward back (Blender's axes)"""
    W, d, side = (np.array(x, float) for x in (W, d, side)); d = d/np.linalg.norm(d); side = side-d*side.dot(d); side /= np.linalg.norm(side)
    up = np.cross(side, d); up *= 1 if up.dot(back) >= 0 else -1; p = lambda a, b, c: W+(d*a+side*b+up*c)*size
    F = [(p(1.6, b, .08), p(2.7+l*.4, b*1.2, .1-.3*curl), p(3.0+l*.9-curl*.5, b*1.3, -.45-curl)) for b, l in ((-.82, .5), (-.28, .9), (.28, .95), (.82, .7))]
    T = (p(.6, .75, -.1), p(1.6, 1.6, -.35), p(2.45, 1.6, -.85))
    def f(X):
        L = [sum((X[i]-W[i])*b[i] for i in range(3))/size for b in (d, side, up)]
        o = smin(ell(L, (.85, 0, 0), (1.45, 1.1, .6))*size, cap(X, p(-1.4, 0, 0), p(.2, 0, 0), .7*size, .8*size), .4)
        for a, b, c in F: o = smin(o, smin(cap(X, a, b, .36*size, .32*size), cap(X, b, c, .31*size, .25*size), .1), .06)
        return smin(o, smin(cap(X, T[0], T[1], .42*size, .36*size), cap(X, T[1], T[2], .34*size, .26*size), .1), .18)
    P = np.array([p(-1.7, 0, 0), *[q for t in F for q in t], *T]); sdf('smooth', f, P.min(0)-1.1, P.max(0)+1.1, .23, col, ratio=.2)

def arm(s, S, E, W, weight, back=None, curl=.8, rad=(1.55, 2.05, 1.65, 1.5, 1.6, 1.12, 1.2), band=True, col=SUIT, tint=2/4, m=10, size=.9):
    """a full sleeve from the shoulder, its turned cuff, its hand; the department's armband"""
    S, E, W = (np.array(q, float) for q in (S, E, W)); i = 1 if s < 0 else 2; d = (W-E)/np.linalg.norm(W-E); u = (E-S)/np.linalg.norm(E-S)
    def part(P):
        o = np.zeros((len(P), 4)); o[:, i] = weight*ramp(np.linalg.norm(P-S, axis=1), 1, 4); return o
    fold = lambda t, a: .2*math.sin(t*34+a*2)*math.exp(-((t-.53)/.13)**2)
    top = S+(S-E)*.04+np.array((-s*.9, 0, .45))
    with ext(tint=tint): limb('cloth', [top, S+(E-S)*.22+np.array((s*.15, 0, 0)), E, W-d*.45], rad, col, part, m, fold, 6)
    q = [0, 0, 0, 0]; q[i] = weight; r = rad[-1]
    with ext(part=tuple(q)):
        with ext(tint=3/4): limb('cloth', [W-d*1.3, W-d*.15], [r+.28, r+.36], '#ffffff', None, m, n=2)
        hand(W-d*.15, d, (-s, 0, .25), back if back is not None else (s, 0, 0), curl, size=size)
        if band:
            with ext(tint=4/4):
                a, b = S+u*2.6, S+u*4.3; rr = float(np.interp(.3, np.linspace(0, 1, len(rad)), rad))
                limb('cloth', [a, b], [rr+.16, rr+.06], '#ffffff', None, m, n=2)

def computer(E, W, s, weight):  # the wrist computer: a case on the forearm, its green screen, two dials
    E, W = np.array(E, float), np.array(W, float); d = (W-E)/np.linalg.norm(W-E); out = np.array((s*.85, -.5, .1)); out = out-d*out.dot(d); out /= np.linalg.norm(out); e = np.cross(d, out); C = W-d*2.7
    m = np.eye(4); m[:3, 0] = d; m[:3, 1] = out; m[:3, 2] = e
    if np.linalg.det(m[:3, :3]) < 0: m[:3, 2] = -e
    m[:3, 3] = C; q = [0, 0, 0, 0]; q[1 if s < 0 else 2] = weight
    with ext(part=tuple(q)), at(m):
        cube('metal', (0, 0, 0), (3.6, 3.2, 3.2), .9, '#9a977a', 0)
        cube('smooth', (-.25, -1.75, 0), (2.7, .5, 2.2), .18, BLK, 0)
        with ext(e=.45): cube('smooth', (-.25, -2.02, 0), (2.1, .2, 1.6), 0, GREEN, 0)
        for k in (-1, 1): cyl('metal', (1.45, -(-1.7), 0+k*.7), .34, .8, 8, .08, CHROME, 'v', jit=0)

# ---- legs and boots
def leg(s, H, K, A, part, col=SUIT, tint=2/4, rad=(2.15, 1.95, 1.55, 1.75, 1.35), m=12, boots=True, bcol=BOOT, up=8.6, turn=True):
    H, K, A = (np.array(q, float) for q in (H, K, A)); top = A+(K-A)*((up-A[2])/(K[2]-A[2]))  # the boot's mouth on the shin
    fold = lambda t, a: .22*math.sin(t*30+a*2+s)*math.exp(-((t-.55)/.09)**2)+.2*math.sin(t*44-a*3)*math.exp(-((t-.82)/.07)**2)
    with ext(tint=tint): limb('cloth', [H, (H+K)/2, K, top+(K-top)*.45, top-(K-top)*.08], rad, col, part, m, fold)
    if not boots: return
    foot = np.array((A[0], A[1], 1.5))
    limb('leather', [foot+(0, .25, .4), top*.5+foot*.5+(0, .05, 0), top+(0, 0, .15)], [1.3, 1.4, 1.68], bcol, part, m, n=3)
    limb('leather', [foot+(0, 1.0, .05), foot+(0, -.9, .05), foot+(0, -2.3, -.25), foot+(0, -2.9, -.35)], [1.35, 1.45, 1.2, .55], bcol, part, m, n=2)
    with ext(part=(0, 0, 0, .8) if callable(part) else STILL):
        box('leather', A[0]-1.5, A[0]+1.5, -A[1]-1.4, -A[1]+3.2, 0, .75, SOLE, .5, jit=0)
    if turn: limb('leather', [top+(0, 0, -.9), top+(0, 0, .35)], [1.82, 2.0], '#76522f', part, m, n=2)

# ---- the head
HZ = 38.0  # the head's middle, standing: the shader's iris gradient wants the eyes about 6.4 over the shoulders
def front(f, u, z):
    y = np.linspace(-5, 1, 601); d = f([np.full_like(y, u), y, np.full_like(y, z)]); i = np.argmax(d < 0) if (d < 0).any() else np.argmin(d); return -float(y[i])
def skull_at(X):
    x, y, z = X; o = smin(ell(X, (0, .35, HZ+.35), (2.65, 2.95, 2.95)), ell(X, (0, -.75, HZ-1.55), (1.85, 1.75, 1.75)), .9); o = smin(o, ell(X, (0, -1.75, HZ-2.75), (.62, .6, .55)), .85)
    return smin(o, cap(X, (0, -2.55, HZ-.75), (0, -2.98, HZ-1.12), .08, .16), .3)
def decal(pts, col, up, k):  # a flat convex shape laid on the face: pts (u, z) round it
    at_ = lambda u, z: (u, front(skull_at, u, z)+up, z); c = np.mean(pts, 0); V = [at_(*c)]+[at_(*q) for q in pts]; n = len(pts); V = np.array(V)*(1, -1, 1); F = [(0, 1+i, 1+(i+1) % n) for i in range(n)]
    if np.cross(V[2]-V[1], V[0]-V[1])[1] > 0: F = [f[::-1] for f in F]
    with kind(k): add('smooth', V, F, np.zeros((3*n, 2)), col, 0)
def stroke(top, low, col, up, k=LINE):
    for a, b, c, d in zip(top, top[1:], low[1:], low): decal([a, b, c, d], col, up, k)

def face(old=False, flat=False):
    sk, skc = (LINE, '#d69c78') if old else (LINE, '#d9a685') if flat else (SKIN, '#f6cfae')  # an old bald head must not take the hood's shade
    with ext(part=HEAD):
        with kind(sk): sdf('smooth', skull_at, (-3.4, -3.8, HZ-4), (3.4, 4, HZ+3.8), .24, skc, ratio=.3)
        for s in (-1, 1):
            c = (s*1.17, HZ-.62); tall = .62 if old else 1.; o = lambda pts, s=s: [(c[0]+s*a, c[1]+b*tall) for a, b in pts]
            decal(o([(-.62, -.05), (-.5, .36), (-.1, .56), (.35, .54), (.68, .3), (.66, -.1), (.45, -.45), (.05, -.56), (-.38, -.46)]), '#fbf6ef', .03, LINE)
            decal(o([(.05+.44*math.cos(t), .56*math.sin(t)) for t in np.linspace(0, 2*math.pi, 13)[:-1]]), '#5a7486' if old else '#3f8a6a' if flat else '#ffffff', .06, LINE if old or flat else EYE)
            decal(o([(.05+.43*math.cos(t), .06+.5*math.sin(t)) for t in np.linspace(0, math.pi, 7)]), '#22262e', .085, LINE)
            decal(o([(.05+.17*math.cos(t), -.05+.24*math.sin(t)) for t in np.linspace(0, 2*math.pi, 8)[:-1]]), '#14161c', .1, LINE)
            decal(o([(-.12+.13*math.cos(t), .25+.15*math.sin(t)) for t in np.linspace(0, 2*math.pi, 7)[:-1]]), '#ffffff', .125, LINE)
            T = [(-.72, .02), (-.55, .42), (-.12, .66), (.36, .66), (.76, .4), (1.0, .2)]; L = [(-.66, .0), (-.46, .3), (-.1, .46), (.34, .44), (.66, .2), (.78, .02)]; stroke(o(T), o(L), '#1c1518', .11)
            stroke(o([(-.1, -.56), (.3, -.52), (.6, -.3)]), o([(-.1, -.63), (.32, -.6), (.66, -.34)]), '#5a3a34', .09)
            if old:
                stroke([(c[0]+s*a, HZ+b) for a, b in ((-.75, .12), (0, .58), (1.0, .72))], [(c[0]+s*a, HZ+b) for a, b in ((-.7, -.28), (0, .12), (.95, .42))], '#cfccc4', .16)
                stroke([(s*2.0, HZ-1.2), (s*1.55, HZ-1.7)], [(s*1.92, HZ-1.3), (s*1.48, HZ-1.78)], '#b0765c', .08)  # the line of age
            else:
                stroke([(c[0]+s*a, c[1]+b) for a, b in ((-.7, .98), (-.1, 1.2), (.8, 1.08))], [(c[0]+s*a, c[1]+b) for a, b in ((-.66, .80), (-.1, 1.0), (.8, 1.02))], '#3a2a26', .09)
        m = HZ-2.12; stroke([(-.42, m+.02), (0, m-.03), (.42, m+.03)], [(-.4, m-.05), (0, m-.13), (.4, m-.04)], '#8a4a40', .06)
        stroke([(-.05, HZ-1.2), (.16, HZ-1.24)], [(-.02, HZ-1.28), (.12, HZ-1.3)], '#b57a62', .1)
        with kind(sk):
            lathe('smooth', [(1.2, 0), (1.1, 2.6)], 12, (0, -.2, 32.6), '#e2a887', jit=0)
            for s in (-1, 1): sdf('smooth', lambda X, s=s: ell(X, (s*2.62, .25, HZ-.75), (.34, .6, .82)), (s*2.62-.6, -.6, HZ-1.8), (s*2.62+.6, 1.1, HZ+.3), .24, skc, ratio=.3)

def lock(pts, w, off=(0, 1, .25)):  # a flat tapered lock of hair through pts (u, v, z)
    Q = cat(pts, 4); n = len(Q)
    sweep('smooth', Q, [(.7*w, 0), (.3*w, .38), (-.3*w, .38), (-.7*w, 0), (0, -.2)], off, '#ffffff', rad=[max(.05, 1-(i/(n-1))**2.4) for i in range(n)], jit=0)

def hair():
    """1950s: a full swept mass with a side parting, a high rolled front, short over the ears and nape"""
    def f(X):
        o = ell(X, (0, .55, HZ+.75), (3.05, 3.4, 3.05))
        o = smin(o, ell(X, (.45, -1.35, HZ+2.75), (2.35, 2.0, 1.45)), 1.0)  # the roll
        o = smin(o, ell(X, (0, 1.1, HZ-.4), (2.85, 2.7, 2.4)), 1.0)
        line = HZ+1.75-.28*np.maximum(np.abs(X[0])-1.0, 0)**2+.22*X[0]
        o = smax(o, -np.maximum(np.maximum(X[1]+.7, X[2]-line), np.abs(X[0])-2.55), .2)  # the face
        low = HZ+.45-2.5*ramp(X[1], -.2, 2.0)
        o = smax(o, low-X[2], .25)
        part = np.abs(X[0]+1.55-.12*X[1])-.1
        return smax(o, -np.maximum(part, HZ+2.6-X[2]), .2)
    with ext(part=HEAD), kind(HAIR):
        sdf('smooth', f, (-3.8, -4.4, HZ-2.6), (3.8, 4.6, HZ+4.8), .24, '#ffffff', ratio=.17)
        lock([(-1.4, 1.9, HZ+3.6), (.5, 3.25, HZ+3.45), (2.0, 3.1, HZ+2.4), (2.55, 2.5, HZ+.9)], 1.25)
        lock([(-1.3, 2.7, HZ+2.9), (0, 3.3, HZ+2.4), (.9, 3.2, HZ+1.5), (1.0, 3.05, HZ+.65)], .8)
        lock([(-1.7, 2.3, HZ+3.0), (-2.45, 2.35, HZ+2.0), (-2.7, 1.9, HZ+.7)], .8)
        for x, v in ((-.5, -.4), (.8, -.9), (1.9, -.3)):  # swept back over the crown
            lock([(x-.5, .9, HZ+4.0 if x < 1.5 else HZ+3.4), (x, -1.4, HZ+3.75 if x < 1.5 else HZ+3.1), (x*1.15+.3, -3.0, HZ+1.6+v*.3)], .75, (0, -1, .6))
        for k, x in enumerate((-2.0, -.7, .7, 2.0)):  # the nape's points
            lock([(x*.9, -2.9, HZ+.9), (x, -2.85+.18*abs(x), HZ-.6), (x*.88, -2.25+.15*abs(x), HZ-2.0-(k % 2)*.35)], .8, (0, -1, 0))
        for s in (-1, 1): lock([(s*2.6, 1.5, HZ+1.4), (s*2.82, 1.0, HZ+.2), (s*2.68, 1.2, HZ-1.5)], .5, (s, 0, 0))

def head(): face(); hair()

def upper(): torso(); trim(); belt(); mark(); ranks()

# ---- the figures
def scribe():
    def part(P): o = np.zeros((len(P), 4)); o[:, 3] = .8*ramp(-P[:, 2], -18, -4); return o
    for s in (-1, 1): leg(s, (s*2.1, .15, 19.8), (s*2.45, -.15, 11.4), (s*2.7, .25, 2.2), part)
    pelvis([(-2.1, .15, 19.8), (2.1, .15, 19.8)], [(-2.45, -.15, 11.4), (2.45, -.15, 11.4)], part)
    upper(); head()
    for s in (-1, 1):
        E, W = (s*7.0, .9, 24.6), (s*7.05, -.6, 18.6)
        arm(s, (s*5.15, .25, 30.4), E, W, 1.)
        if s < 0: computer(E, W, s, 1.)

def stool():
    lathe('metal', [(3.6, 0), (3.8, .5), (1.1, 1.3), (.8, 9.8), (1.5, 10.8), (.8, 11.4)], 16, (0, -.6, 0), STEELD, jit=0)
    lathe('leather', [(.6, 11.2), (4.6, 11.4), (5.0, 12.3), (4.6, 13.1), (.1, 13.3)], 18, (0, -.6, 0), '#2f5474', jit=0)
    lathe('metal', [(2.0, 0), (2.3, .2), (2.0, .4)], 14, (0, -.6, 4.6), YELLOW, jit=0)

def scribe_sit():
    dz = -3.6
    for s in (-1, 1): leg(s, (s*2.2, .3, 15.6), (s*3.0, -8.2, 15.1), (s*3.2, -8.7, 2.2), None)
    pelvis([(-2.2, .3, 15.6), (2.2, .3, 15.6)], [(-3.0, -8.2, 15.1), (3.0, -8.2, 15.1)], None)
    with at(tr(0, 0, dz)): upper(); head()
    for s in (-1, 1):
        S = (s*5.15, .25, 30.4+dz); E, W = (s*6.7, -2.6, 21.0), (s*3.5, -8.6, 21.2)
        arm(s, S, E, W, 0., (0, 0, 1), .55)
        if s < 0: computer(E, W, s, 0.)
    stool()

def helmet():
    with ext(part=HEAD):
        def dome(X):
            o = ell(X, (0, .4, HZ+1.0), (3.6, 3.9, 3.55)); o = smax(o, -ell(X, (0, .35, HZ+.7), (3.1, 3.4, 3.2)), .1)
            return smax(o, (HZ+1.4-2.5*ramp(X[1], -1.5, 1.5))-X[2], .15)
        sdf('metal', dome, (-4.4, -4.2, HZ-2), (4.4, 4.8, HZ+5.2), .28, '#62718a', ratio=.09)
        rim = [(3.55, .3, HZ+1.4), (2.95, 2.75, HZ+1.6), (0, 3.95, HZ+1.8), (-2.95, 2.75, HZ+1.6), (-3.55, .3, HZ+1.4)]
        tube('metal', rim, .36, 7, VESTD, 4, jit=0)
        tube('metal', [(0, 3.2, HZ+3.3), (0, .5, HZ+4.65), (0, -3.0, HZ+3.3)], .34, 6, YELLOW, 5, jit=0)
        cyl('metal', (0, 3.55, HZ+3.0), 1.0, 1.1, 12, .2, CHROME, 'v', jit=0)
        with ext(e=.55): disc(0, 4.15, HZ+3.0, .72, .2, '#ffe2a0', 'smooth', 12, .05)
        for s in (-1, 1):
            cyl('metal', (s*3.35, .2, HZ-.1), 1.2, .9, 12, .3, VESTD, 'u', jit=0)
            tube('leather', [(s*3.15, .8, HZ-.9), (s*2.0, 1.9, HZ-3.0), (s*.5, 2.45, HZ-3.6)], .2, 4, '#241a12', 3, jit=0)

def watch():
    with at(sc(1.1)):
        def part(P): o = np.zeros((len(P), 4)); o[:, 3] = .8*ramp(-P[:, 2], -20, -4); return o
        for s in (-1, 1):
            leg(s, (s*2.25, .15, 19.8), (s*2.85, -.15, 11.4), (s*3.2, .25, 2.2), part, bcol='#2b2226', turn=False, up=8.0)
            with ext(part=(0, 0, 0, .5)): sdf('leather', lambda X, s=s: ell(X, (s*2.85, -1.55, 11.3), (1.55, .8, 2.0)), (s*2.85-2, -2.8, 9), (s*2.85+2, 0, 14), .25, VEST, ratio=.2)
        pelvis([(-2.25, .15, 19.8), (2.25, .15, 19.8)], [(-2.85, -.15, 11.4), (2.85, -.15, 11.4)], part)
        torso(18); trim(); belt()
        with ext(part=HEAD), kind(HAIR):
            for s in (-1, 1): lock([(s*2.5, 1.6, HZ+1.9), (s*2.8, 1.1, HZ+.2), (s*2.55, 1.4, HZ-1.4)], .7, (s, 0, 0))
            lock([(-1.6, 2.5, HZ+2.1), (0, 3.15, HZ+1.6), (.7, 3.15, HZ+.8)], .8)
            sdf('smooth', lambda X: smax(ell(X, (0, .8, HZ), (2.95, 3.0, 2.8)), -X[1]+0*X[2], .3), (-3.6, 0, HZ-3), (3.6, 4.4, HZ+3.4), .4, '#ffffff', ratio=.1)
        face(flat=True); helmet()
        ang = np.linspace(0, 2*math.pi, 19)[:-1]
        for z0, z1, o in ((22.9, 25.3, .85), (25.5, 30.2, 1.0)):  # the padded vest, in two large pads
            zs = [z0, z0+.35, (z0+z1)/2, z1-.35, z1]; loft('cloth', [[body_at(a, z, o-(.35 if z in (z0, z1) else 0)) for a in ang] for z in zs], VEST)
        for s in (-1, 1):
            limb('leather', [on_front(s*2.9, 29.6, .9), (s*3.2, -.2, 32.3), on_front(s*2.9, 29.6, .9, True)], [.72, .72, .72], VESTD, None, 6, n=5)
            p = on_front(s*2.1, 24.4, 1.0); box('leather', s*2.1-1.1, s*2.1+1.1, -p[1]-.3, -p[1]+.8, 23.3, 25.4, VESTD, .35, jit=0)
        p = on_front(2.2, 28.0, 1.1); box('metal', 1.2, 3.3, -p[1]-.2, -p[1]+.4, 27.3, 28.9, YELLOW, .3, jit=0)
        mark(1.14, 25.9, 3.0)
        for s in (-1, 1):
            E, W = (s*7.3, .9, 24.6), (s*7.55, -.9, 18.8)
            arm(s, (s*5.35, .25, 30.3), E, W, .8, curl=1.4, rad=(1.65, 2.2, 1.8, 1.65, 1.7, 1.2, 1.28), band=False, m=8)
        with ext(part=(0, 0, .8, 0)):  # the baton
            tube('leather', [(7.65, 0, 19.4), (7.75, .6, 16.2)], .48, 8, '#241a12', smooth=False, jit=0)
            tube('metal', [(7.75, .6, 16.2), (8.15, 2.5, 7.6)], .56, 8, DARK, smooth=False, jit=0)
        u, v = -7.85, 1.6
        with ext(part=(0, .8, 0, 0)):  # the work lantern
            tube('metal', [(u-1.25, v, 13.6), (u-.95, v, 15.7), (u, v, 16.8), (u+.95, v, 15.7), (u+1.25, v, 13.6)], .2, 5, CHROME, 3, jit=0)
            lathe('metal', [(.4, 14.4), (1.0, 14.0), (1.85, 13.1), (1.7, 12.7)], 12, (u, v, 0), DARK, jit=0)
            with ext(e=.6): lathe('smooth', [(1.2, 9.2), (1.38, 10.9), (1.2, 12.7)], 12, (u, v, 0), AMBER, jit=0)
            for k in range(3):
                a = k*2*math.pi/3+.5; tube('metal', [(u+1.5*math.cos(a), v+1.5*math.sin(a), 8.8), (u+1.5*math.cos(a), v+1.5*math.sin(a), 13)], .18, 4, CHROME, smooth=False, jit=0)
            lathe('metal', [(.1, 7.4), (1.85, 7.6), (1.95, 8.8), (1.25, 9.3)], 12, (u, v, 0), '#c4323a', jit=0)

# ---- the Overseer
COAT, COATD, GREY, GREYD = '#7a5234', '#54361f', '#bdbab3', '#a9a69e'

def screen_arm(s, u, v, z, k):
    lathe('metal', [(2.0, 0), (2.0, .45), (.6, 1.4)], 10, (s*11.5, -7, 0), DARK, jit=0)
    pts = [(s*11.5, -7, 1.0), (s*11.8, -7.4, z-9), (u+s*.5, v-2.4, z-2), (u, v-1.3, z)]
    for a, b in zip(pts, pts[1:]): tube('metal', [a, b], .42, 6, STEELD, smooth=False, jit=0)
    for p in pts[1:3]: cyl('metal', p, .8, 1.3, 8, .2, CHROME, 'u', jit=0)
    box('metal', u-3.4, u+3.4, v-1.9, v-.7, z-2.6, z+2.6, '#596273', .7, jit=0)
    box('smooth', u-2.75, u+2.75, v-.75, v-.55, z-1.95, z+1.95, BLK, 0, jit=0)
    col = GREEN if k % 2 == 0 else AMBER
    with ext(e=.45):
        P = [(-2.3, -.4), (-1.3, -.2), (-.7, 1.1), (0, -1.0), (.6, .5), (1.3, .1), (2.3, .7)]
        if k < 2:
            for (a, b), (c, d) in zip(P, P[1:]): quad('smooth', [(u+a, v-.42, z+b-.2), (u+c, v-.42, z+d-.2), (u+c, v-.42, z+d+.2), (u+a, v-.42, z+b+.2)], col=col)
        else:
            for j, w in enumerate((3.6, 2.4, 4.2, 1.8)): quad('smooth', [(u-2.2, v-.42, z+.9-j*.75), (u-2.2+w, v-.42, z+.9-j*.75), (u-2.2+w, v-.42, z+1.25-j*.75), (u-2.2, v-.42, z+1.25-j*.75)], col=col)

def old_head():
    face(old=True)
    with ext(part=HEAD), kind(LINE):
        def f(X):  # white hair round the sides and the back, swept
            o = ell(X, (0, .6, HZ+.15), (3.1, 3.3, 2.7)); o = smax(o, X[2]-(HZ+1.55-.45*ramp(X[1], 0, 3)), .3)
            o = smax(o, -(X[1]+.55-.2*(X[2]-HZ))+0*X[0], .3)
            return smax(o, (HZ-.2-1.9*ramp(X[1], 0, 2.2))-X[2], .25)
        sdf('smooth', f, (-3.8, -1.6, HZ-3), (3.8, 4.6, HZ+2.4), .24, GREY, ratio=.2)
        for s in (-1, 1):
            lock([(s*2.55, .9, HZ+1.5), (s*3.15, -.5, HZ+1.5), (s*2.9, -2.6, HZ+1.0)], .8, (s, 0, 0))
            lock([(s*2.65, .8, HZ+.3), (s*2.75, .9, HZ-1.0), (s*2.35, 1.5, HZ-2.0)], .55, (s, 0, 0))
            lock([(s*.05, 3.15, HZ-1.55), (s*.85, 3.15, HZ-1.65), (s*1.65, 2.6, HZ-2.35)], .65)  # the moustache
            with at(tr(s*1.17, front(skull_at, s*1.17, HZ-.6)+.32, HZ-.6), rot('z', s*.36)): ring('metal', [(.98*math.cos(t), .86*math.sin(t)) for t in np.linspace(0, 2*math.pi, 13)], [(.84*math.cos(t), .72*math.sin(t)) for t in np.linspace(0, 2*math.pi, 13)], -.11, .11, '#d8b256')
            tube('metal', [(s*2.05, 2.75, HZ-.45), (s*2.8, 1.8, HZ-.25), (s*2.9, .5, HZ-.6)], .1, 4, '#d8b256', 3, jit=0)
        tube('metal', [(-.27, 3.2, HZ-.35), (0, 3.4, HZ-.2), (.27, 3.2, HZ-.35)], .1, 4, '#d8b256', 3, jit=0)

def magos():
    S_, dz = 1.27, -11.6
    for s in (-1, 1): leg(s, (s*2.9, .4, 15.0), (s*4.2, -8.4, 14.8), (s*4.5, -8.9, 2.2), None, SUIT, 2/4, (2.7, 2.35, 1.95, 1.8, 1.65), boots=False, up=2.4)
    pelvis([(-2.9, .4, 15.0), (2.9, .4, 15.0)], [(-4.2, -8.4, 14.8), (4.2, -8.4, 14.8)], None, 1.2)
    for s in (-1, 1):  # his shoes, under the trousers' hems
        x = s*4.5; limb('leather', [(x, -8.3, 1.6), (x, -9.8, 1.5), (x, -11.6, 1.2), (x, -12.2, 1.1)], [1.45, 1.55, 1.3, .6], '#2e1e16', None, 10, n=2)
        box('leather', x-1.55, x+1.55, 7.2, 12.2, 0, .7, SOLE, .5, jit=0)
    with at(tr(0, 0, dz), sc(S_, S_, S_)):
        with ext(tint=2/4): loft('cloth', [[body_at(a, z, .15) for a in np.linspace(0, 2*math.pi, 25)[:-1]] for z in (17.6, 19.2, 21.0, 22.6, 24.4, 27.6, 30.0, 31.4, 32.4, 33.0)], SUIT)  # his waistcoat
        V = lambda z: .14+.055*max(0, z-23)  # the coat's opening
        wrap(-.3, .3, 24.0, 32.2, .24, '#f0ead8', 'smooth', 5, 6)  # the shirt
        sheet('smooth', [[on_front(u*w, z, .36) for u in (-1, 0, 1)] for z, w in ((24.2, .15), (25.6, .75), (29, .5), (30.8, .3), (31.6, .65))], '#b02e30')  # the red tie
        ang = lambda z, k: V(z)+(2*math.pi-2*V(z))*k
        sheet('cloth', [[body_at(ang(z, k), z, .72 if z < 32 else .4) for k in np.linspace(0, 1, 27)] for z in (19.2, 21.0, 22.6, 24.4, 26.2, 28.0, 30.0, 31.4, 32.5)], COAT)
        for s in (-1, 1):  # the broad lapels
            sheet('cloth', [[body_at(s*(V(z)+e*w), z, .98) for e in ((0, .5, 1) if s > 0 else (1, .5, 0))] for z, w in ((24.0, .03), (26.4, .2), (28.6, .34), (29.6, .42), (30.4, .24), (31.6, .4), (32.6, .25))], COATD)
            p = on_front(s*3.0, 22.0, .75); box('cloth', s*3.0-1.2, s*3.0+1.2, -p[1]-.4, -p[1]+.35, 21.4, 22.2, COATD, .2, jit=0)
        disc(2.0, -on_front(2.0, 23.4, .8)[1]+.15, 23.4, .45, .3, '#241810', 'leather', 8, .05)
        with ext(part=HEAD): loft('cloth', [[(r*math.sin(a), -r*.95*math.cos(a)+.05, z) for a in np.linspace(.4, 2*math.pi-.4, 14)] for r, z in ((2.0, 31.9), (1.75, 33.4))], '#f0ead8', caps=(False, False))
    with at(tr(0, 0, -7.6), sc(1.15, 1.15, 1.15)): old_head()
    for s in (-1, 1):
        Sh, E, W = (s*6.3, .4, 27.6), (s*8.2, -1.4, 20.6), ((s*5.6, -6.6, 18.9) if s < 0 else (s*4.6, -7.4, 18.3))
        arm(s, Sh, E, W, 0., (0, 0, 1), .7 if s < 0 else .5, (1.75, 2.3, 2.05, 1.9, 1.95, 1.55, 1.6), False, COAT, 0, size=1.05)
        with ext(tint=0):
            W_, E_ = np.array(W, float), np.array(E, float); d = (W_-E_)/np.linalg.norm(W_-E_)
            limb('cloth', [W_-d*1.7, W_-d*.5], [2.0, 2.05], COATD, None, 10, n=2)
    with at(tr(-4.2, 8.0, 18.6), rot('x', .5), rot('z', -.25)):  # the clipboard
        box('leather', -3, 3, -3.6, 3.6, -.35, .25, '#8a5a2e', .2, jit=0)
        box('smooth', -2.6, 2.6, -3.1, 2.7, .25, .5, PAPER, .05, jit=0)
        for k in range(5): box('smooth', -2.0, 2.0-(k % 2)*1.1, -2.1+k*.9, -1.82+k*.9, .5, .6, '#4a463c', 0, jit=0)
        box('metal', -1.2, 1.2, -3.7, -2.9, .45, 1.0, CHROME, .15, jit=0)
    for s in (-1, 1):  # the coat's skirts, fallen off the seat to either side
        rows = []
        for r in np.linspace(0, 1, 7):
            z = 16.6-r*11.4; R_ = 5.2+2.6*r**.7
            rows.append([np.array(((R_+.7*r*math.sin(c*11))*s*math.sin(a), -(R_+.7*r*math.sin(c*11))*.85*math.cos(a)+1.4*r, z)) for c in np.linspace(0, 1, 13) for a in (math.radians(62+108*c),)])
        sheet('cloth', rows, COAT)
        sheet('cloth', [[p*(.95, .95, 1) for p in row] for row in rows], COATD, True)
        sheet('cloth', [[p*(1.02, 1.02, 1)+(0, 0, h) for p in rows[-1]] for h in (-.15, .75)], COATD)
    screen_arm(-1, -12.2, -1.5, 34, 0); screen_arm(1, 12.2, -1.5, 30, 1); screen_arm(1, 9.4, -5.5, 45, 2)

# ---- the helper: a hovering robot, a slim teardrop boiler with one lidded lens, two stalked eyes, three arms, a thruster
def joint(p, r=.7): lathe('metal', [(.05, -r), (r*.85, -r*.55), (r, 0), (r*.85, r*.55), (.05, r)], 8, p, CHROME, jit=0)
def reach(a, b, c):
    for p, q in ((a, b), (b, c)):
        tube('metal', [p, q], .36, 6, DARK, smooth=False, jit=0)
        m = [tuple(np.array(p)*(1-t)+np.array(q)*t) for t in (.3, .72)]; tube('metal', m, .58, 8, STEEL, smooth=False, jit=0)
    for p in (b, c): joint(p, .66)

def adept():
    with ext(tint=2/4):  # the dome, high and smooth, and the keel under it
        lathe('smooth', [(5.75, 21.6), (5.55, 23.8), (4.7, 25.8), (3.0, 27.4), (.15, 28.1)], 24, (0, 0, 0), '#ffffff', jit=0)
        lathe('smooth', [(.15, 13.4), (1.9, 14.2), (3.9, 16.0), (5.45, 18.4), (5.85, 20.0)], 24, (0, 0, 0), '#cfcfd6', jit=0)
    lathe('metal', [(5.8, 19.8), (6.45, 20.2), (6.45, 21.3), (5.7, 21.8)], 24, (0, 0, 0), CHROME, jit=0)
    with ext(tint=3/4): lathe('smooth', [(5.05, 25.2), (5.22, 25.35), (4.62, 26.25), (4.45, 26.1)], 24, (0, 0, 0), '#ffffff', jit=0)
    # the great lens, south, under a heavy lid
    cyl('metal', (0, 5.4, 23.2), 2.55, 1.7, 18, .4, DARK, 'v', jit=0)
    ring('metal', circle(0, 23.2, 2.6, 18), circle(0, 23.2, 1.85, 18), 6.1, 6.8, CHROME)
    with ext(e=.55): disc(0, 6.3, 23.2, 1.85, .25, '#5cb8ee', 'smooth', 18, .05)
    disc(0, 6.55, 23.1, .92, .2, '#0c1a2a', 'smooth', 12, .03)
    disc(-.62, 6.75, 23.8, .42, .14, '#f4fbff', 'smooth', 8, 0)
    tube('smooth', [(-2.75, 6.5, 23.6), (-1.8, 7.0, 25.2), (0, 7.2, 25.6), (1.8, 7.0, 25.55), (2.8, 6.4, 24.6)], .55, 7, '#8a96a8', 4, jit=0)  # the lid, a little cocked
    for k in range(3): box('metal', -1.9+k*.3, 1.9-k*.3, 4.6-k*.55, 6.0-k*.55, 18.0-k*.85, 18.42-k*.85, DARK, .1, jit=0)  # its voice's louvres
    box('metal', 3.1, 4.9, 3.4, 4.6, 17.9, 19.3, '#8c8a70', .3, jit=0)  # a patch plate, riveted
    for s, z, x in ((-1, 33.0, 3.4), (1, 30.8, 3.8)):
        tube('metal', [(s*2.2, .4, 26.8), (s*3.9, .2, 29.2), (s*x, 1.2, z)], .3, 6, DARK, 4, jit=0)
        joint((s*3.9, .2, 29.2), .5)
        cyl('metal', (s*x, 1.7, z+.2), 1.15, 1.9, 12, .4, STEEL, 'v', jit=0)
        with ext(e=.55): disc(s*x, 2.75, z+.2, .76, .22, AMBER, 'smooth', 12, .05)
    a, b, c = (-5.9, 1, 20.6), (-9.9, 2.2, 17.2), (-8.9, 6.0, 14.0); reach(a, b, c)
    for s in (-1, 1): tube('metal', [c, (c[0]+s*1.25, c[1]+1.2, c[2]-.8), (c[0]+s*.3, c[1]+2.0, c[2]-2.3)], .25, 5, CHROME, 3, jit=0)
    a, b, c = (5.9, 1, 20.6), (9.9, 1.8, 18.0), (8.4, 6.4, 16.4); reach(a, b, c)
    tube('metal', [c, (7.6, 8.4, 15.0)], .28, 5, CHROME, smooth=False, jit=0); tube('metal', [(7.6, 8.4, 15.0), (7.3, 9.1, 14.4)], .14, 4, BLK, smooth=False, jit=0)
    a, b, c = (0, -5.9, 20.6), (.5, -9.8, 17.4), (1.0, -9.0, 12.4); reach(a, b, c)
    lathe('metal', [(.4, 12.0), (1.5, 10.6), (1.55, 10.0)], 10, (1.0, -9.0, 0), '#6d7358', jit=0)
    with ext(e=.55): lathe('smooth', [(.1, 9.6), (1.1, 10.05)], 10, (1.0, -9.0, 0), '#ffe2a0', jit=0)
    lathe('metal', [(1.4, 11.0), (2.4, 11.3), (1.75, 12.8), (2.1, 13.6), (1.6, 14.4)], 16, (0, 0, 0), DARK, jit=0)
    for k in range(3):
        x, y = math.cos(k*2*math.pi/3+.6), math.sin(k*2*math.pi/3+.6); tube('metal', [(x*4.0, y*4.0, 16.2), (x*4.4, y*4.4, 13.4), (x*2.6, y*2.6, 11.8)], .24, 5, CHROME, 4, jit=0)
    with ext(e=.63): lathe('smooth', [(.08, 5.4), (.75, 8.4), (1.45, 10.4), (1.2, 11.2)], 12, (0, 0, 0), '#7ac8ff', jit=0)
    with ext(rank=2):
        for s in (-1, 1):
            with ext(tint=3/4): cyl('smooth', (s*3.9, -5.2, 22.8), 1.25, 5.4, 12, .6, '#ffffff', jit=0)
            for z in (21.4, 24.2): cyl('metal', (s*3.9, -5.2, z), 1.4, .5, 12, .1, CHROME, jit=0)
    with ext(rank=3):
        with ext(tint=1/4): lathe('smooth', [(3.0, 27.5), (3.3, 28.3), (2.5, 29.0), (2.25, 28.0)], 20, (0, 0, 0), '#ffffff', jit=0)
        for k in range(6):
            a = 2*math.pi*k/6+.5; tube('metal', [(3.0*math.cos(a), 3.0*math.sin(a), 28.3), (3.5*math.cos(a), 3.5*math.sin(a), 29.9)], .22, 4, CHROME, smooth=False, jit=0)
        tube('metal', [(0, -.6, 28.0), (0, -1.2, 35.6)], .2, 5, CHROME, smooth=False, jit=0)
        with ext(e=.55): joint((0, -1.2, 35.8), .6)

def circle(u, z, r, n=16): return [(u+r*math.cos(2*math.pi*i/n), z+r*math.sin(2*math.pi*i/n)) for i in range(n+1)]

if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]
    for n, f, t in (('scribe', scribe, (9500, 1000)), ('scribe_sit', scribe_sit, (9500, 1000)), ('adept', adept, (4500, 600)), ('watch', watch, (7500, 800)), ('MAGOS', magos, (9500, 1000))):
        model(n, f, t, None, figure=True)
    write(out)
