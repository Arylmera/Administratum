# Darwin's furniture, drawn: a naturalist's laboratory in walnut, ivory and muted brass. Slim tapered legs on brass
# ferrules, long flat collection drawers, one shallow (segmental) arch and one ammonite as the motifs; books, jars and
# charts in a few large masses. Uses tools/hd_art's kit, unchanged.
import sys, os
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *

# walnut in five values (lit edge -> void), oak for the worked faces; ivory, brass gone brown, the laboratory's greens
LIT, TOPC, WAL, WALD, VOID = '#9c6b43', '#7c4c2e', '#5e3823', '#3c2318', '#1e130f'
TOPS = ('#80502f', '#744528', '#7a4b2c')
OAK, OAKL = '#96693f', '#ad8052'
BRASS, BRASSL, BRASSD = '#a57f40', '#c6a262', '#6e5128'
IVORY, IVORYD, BONE, INK = '#e2d6b8', '#bda982', '#bcae8c', '#2a211a'
IRON, IRONL, BLACK = '#38363a', '#5a575e', '#232026'
GREEN, GREEND, SAGE = '#3e5240', '#24352a', '#8a9a78'
OXBLOOD, OXD, OXL = '#6e2a22', '#451611', '#8c3a2a'
TEAL, AMBERF, MOSSF, PLUMF = '#7f9c94', '#b4894e', '#8b9660', '#8a6a70'
# one muted hue family a mass of books
BOX_ = ['#73362a', '#80402e', '#652c24']
BOG = ['#4a5a44', '#566649', '#404f3d']
BSL = ['#465063', '#525c6c', '#3c4556']
BTAN = ['#a4804e', '#b39262', '#8f6c42']
FARF = [False]
RN = random.Random(1859)

def bx(u0, u1, v0, v1, z0, z1, col, bev=.3, mat='wood', jit=.03):  # a bevel costs 44 triangles for 12: only where it shows
    box(mat, u0, u1, v0, v1, z0, z1, col, 0 if FARF[0] or min(u1-u0, v1-v0, z1-z0) < 1.35 else bev, jit=jit)
def flat(pts, v0, v1, col, bev=.2, mat='wood'):  # a (u, z) outline, from v0 to v1; a small one unbevelled
    small = min(max(q)-min(q) for q in zip(*pts)) < 3.2
    prism(mat, pts, v0, v1, 0 if FARF[0] or small else bev, col, jit=.025)
def side(pts, u0, u1, col, bev=.2, mat='wood'):  # a (v, z) outline, from u0 to u1
    with at(rot('z', math.pi/2)): prism(mat, [(-v, z) for v, z in pts], u0, u1, 0 if FARF[0] else bev, col, jit=.025)

@contextmanager
def painted(z0, z1, low=(.78, .8, .96), high=(1.18, 1.09, .95)):  # a painted wash: a cool, dim foot, a warm light above
    b = CUR[0]; n = len(b.c)
    try: yield
    finally:
        for i in range(n, len(b.c)):
            t = np.clip((b.v[i][:, 2]-z0)/(z1-z0), 0, 1)[:, None]; b.c[i] = np.clip(b.c[i]*(np.array(low)*(1-t)+np.array(high)*t), 0, 1)

def seg_arc(u0, u1, z, rise, n=8):  # the motif: a shallow arch from (u0, z) over to (u1, z)
    return [(u0+(u1-u0)*i/n, z+rise*math.sin(math.pi*i/n)**.8) for i in range(n+1)]
def arched(u0, u1, z0, zs, rise, v0, v1, col, bev=.15, mat='wood', n=8):
    flat([(u0, z0), (u1, z0)] + seg_arc(u0, u1, zs, rise, n)[::-1], v0, v1, col, bev, mat)
def field(u0, u1, z0, z1, v, col=WAL, rim=LIT, t=.5, w=.65, rise=0):  # a sunk field in a slim moulding on a south face at v
    if rise:
        O = [(u0, z0), (u1, z0)] + seg_arc(u0, u1, z1-rise, rise)[::-1]
        I = [(u0+w, z0+w), (u1-w, z0+w)] + seg_arc(u0+w, u1-w, z1-rise-w, rise)[::-1]
    else:
        O = [(u0, z0), (u1, z0), (u1, z1), (u0, z1)]; I = [(u0+w, z0+w), (u1-w, z0+w), (u1-w, z1-w), (u0+w, z1-w)]
    flat(I, v-.1, v+.12, col, 0)
    ring('wood', O+[O[0]], I+[I[0]], v-.1, v+t, rim, jit=.025)
def cup(u, v, z, w=2.2):  # a brass cup handle on a south face
    flat([(u-w/2, z-.3), (u+w/2, z-.3), (u+w*.32, z+.55), (u-w*.32, z+.55)], v, v+.55, BRASS, .15, 'metal')
def card(u, v, z, w=3.2, h=1.5):  # a specimen label in its brass frame
    bx(u-w/2, u+w/2, v, v+.3, z-h/2, z+h/2, BRASS, .1, 'metal'); bx(u-w/2+.35, u+w/2-.35, v+.2, v+.45, z-h/2+.3, z+h/2-.3, IVORY, 0, 'parch')
def drawer(u0, u1, z0, z1, v, col=OAK, label=True):  # a long flat collection drawer: a lit lip, a label, a cup
    bx(u0, u1, v-.4, v+.35, z0, z1, col, .25); bx(u0+.1, u1-.1, v+.3, v+.55, z1-.5, z1-.08, OAKL, 0)
    m = (u0+u1)/2
    if label and z1-z0 > 3.3 and u1-u0 > 6: card(m, v+.3, z0+(z1-z0)*.66, min(3.6, (u1-u0)*.4)); cup(m, v+.3, z0+(z1-z0)*.3, min(2.4, (u1-u0)*.3))
    else: cup(m, v+.3, (z0+z1)/2-.1, min(2.2, (u1-u0)*.34))
def leg(u, v, z0, z1, r=1.25, col=WAL):  # slim, tapering to a brass ferrule; a square head
    if FARF[0]: bx(u-r*.7, u+r*.7, v-r*.7, v+r*.7, z0, z1, col, 0); return
    h = z1-z0
    lathe('metal', [(.45, 0), (.72, 1.9)], 5, (u, v, z0), BRASS)
    lathe('wood', [(.56, 1.9), (r*.86, h-3.4), (r*1.1, h-2.4)], 6, (u, v, z0), col, jit=.025)
    bx(u-r*.95, u+r*.95, v-r*.95, v+r*.95, z1-2.6, z1, col, .3)

def spiral(u, v, z, r, t, col=BONE, mat='stone', turns=2.1, up=False, n=22):  # an ammonite: on a south face, or lying (up)
    if FARF[0]: return
    A = turns*2*math.pi; P = []; rad = []
    for i in range(n+1):
        a = A*i/n; q = r*(.12+.88*(a/A)**1.25)
        P.append((u+q*math.cos(a), v+q*math.sin(a), z) if up else (u+q*math.cos(a), v, z+q*math.sin(a))); rad.append(.35+.65*i/n)
    sweep(mat, P, circ(t, 4), None, col, rad=rad)

# ---- what lies and stands about
def sheet(u, v, z, w, l, rz=0, draw=0, col=IVORY):  # a page lying flat: a few broad strokes, or a naturalist's sketch
    with at(tr(u, v, z), rot('z', rz)):
        box('parch', -w/2, w/2, -l/2, l/2, 0, .14, col, 0)
        if FARF[0] or draw < 0: return
        ink = '#5a4632'
        def stroke(a, b, c, d, t=.3):
            du, dv = c-a, d-b; q = math.hypot(du, dv) or 1; nu, nv = -dv/q*t/2, du/q*t/2
            P = [(a+nu, b+nv, .19), (a-nu, b-nv, .19), (c-nu, d-nv, .19), (c+nu, d+nv, .19)]; quad('smooth', P, col=ink, two=True)
        if draw == 1:  # a branching tree
            stroke(0, l*.3, 0, -l*.05)
            for s in (-1, 1): stroke(0, -l*.05, s*w*.24, -l*.26); stroke(s*w*.24, -l*.26, s*w*.34, -l*.38); stroke(s*w*.24, -l*.26, s*w*.1, -l*.38)
        else:
            for k in range(max(2, int(l//2))): stroke(-w/2+.8, -l/2+1.2+k*1.7, w/2-.8-RN.random()*w*.35, -l/2+1.2+k*1.7, .34)
def roll(u, v, z, l, r, rz=0, tie=OXL, col=IVORY):  # a rolled chart along u, resting on z: a ten-sided bar
    with at(tr(u, v, z+r), rot('z', rz)):
        n = 6 if FARF[0] else 10
        ng = lambda q, m: [(q*math.cos(2*math.pi*(i+.5)/m), q*math.sin(2*math.pi*(i+.5)/m)) for i in range(m)]
        side(ng(r, n), -l/2, l/2, col, 0, 'parch')
        if FARF[0]: return
        for k in (-1, 1): side(ng(r*.55, 6), k*l/2-.12, k*l/2+.12, '#8a7350', 0, 'smooth')
        if tie: side(ng(r*1.08, n), l*.1-.45, l*.1+.45, tie, 0, 'cloth')
def jar(u, v, z, h, r, fill=MOSSF, cork=False, seg=6):  # a specimen jar: liquid, a pale shoulder, a lid; one painted gleam
    if FARF[0]: bx(u-r*.85, u+r*.85, v-r*.85, v+r*.85, z, z+h*.9, fill, 0, 'smooth'); return
    lathe('smooth', [(r*.86, 0), (r, .5), (r, h*.64), (r*.92, h*.7)], seg, (u, v, z), fill, jit=.02)
    lathe('smooth', [(r*.92, h*.7), (r*.55, h*.81), (r*.55, h*.86)], seg, (u, v, z), '#c3cdbd', jit=.02)
    lathe('wood' if cork else 'metal', [(r*.66, 0), (r*.66, h*.09), (r*.2, h*.13)], 5, (u, v, z+h*.86), '#9a7648' if cork else BRASSD)
    box('smooth', u-r*.5, u-r*.34, v+r*.84, v+r*.93, z+h*.14, z+h*.56, '#c9d2bc', 0, jit=.02)  # the gleam
    if r > 1.7: box('parch', u-r*.2, u+r*.55, v+r*.9, v+r*1.06, z+h*.2, z+h*.42, IVORY, 0)
def tome(u, v, z, l, w, t, rz=0, col=OXBLOOD):  # lying: boards, leaves, a spine to the south
    with at(tr(u, v, z), rot('z', rz)):
        if FARF[0]: box('leather', -l/2, l/2, -w/2, w/2, 0, t, col, 0); return
        box('leather', -l/2, l/2, -w/2, w/2, 0, t*.22, col, 0); box('leather', -l/2, l/2, -w/2, w/2, t*.78, t, col, 0)
        box('parch', -l/2+.3, l/2-.35, -w/2+.35, w/2-.4, t*.2, t*.8, IVORYD, 0); box('leather', -l/2, l/2, w/2-.45, w/2+.15, 0, t, col, .2)
        box('metal', l*.2, l*.2+.7, w/2+.05, w/2+.22, t*.08, t*.92, BRASSD, 0)
def skull(u, v, z, s=1., rz=0):  # an ape's small skull: a round brain case, a muzzle, two dark eyes
    if FARF[0]: bx(u-1.5*s, u+1.5*s, v-1.5*s, v+1.5*s, z, z+3*s, BONE, 0, 'smooth'); return
    with at(tr(u, v, z), rot('z', rz), sc(s)):
        def f(X):
            Y = [np.abs(X[0]), X[1], X[2]]; d = smin(ell(X, (0, .5, 2.5), (1.75, 1.9, 1.6)), ell(X, (0, -1.2, 1.2), (1.0, 1.25, .95)), .5)
            d = smin(d, cap(Y, (0, -1.1, 2.8), (1.1, -.9, 2.75), .45), .3)
            return smax(d, -ell(Y, (.7, -1.55, 2.2), (.52, .9, .46)), .1)
        sdf('smooth', f, (-2.2, -2.8, 0), (2.2, 2.7, 4.4), .32, BONE, ratio=.17)
        for k in (-1, 1): box('smooth', k*.7-.34, k*.7+.34, .8, 1.05, 1.9, 2.45, '#2a1c12', 0)
def gaslamp(u, v, z, h, k=1., lite=False):  # a slim brass lamp: foot, stem, an opal shade, a chimney and its small flame
    if FARF[0]:
        bx(u-.5*k, u+.5*k, v-.5*k, v+.5*k, z, z+h, BRASS, 0, 'metal')
        with ext(e=.4): bx(u-1.5*k, u+1.5*k, v-1.5*k, v+1.5*k, z+h, z+h+2.6*k, '#ecd29a', 0, 'smooth')
        flame(u, v, z+h+4*k, k); return
    if lite: lathe('metal', [(1.7*k, 0), (.4*k, 1.0*k), (.36*k, h-.6*k), (.85*k, h)], 5, (u, v, z), BRASS)
    else: lathe('metal', [(1.9*k, 0), (2*k, .35*k), (1.3*k, .7*k), (.45*k, 1.3*k), (.3*k, h*.55), (.6*k, h*.62), (.3*k, h*.7), (.9*k, h-.5*k), (.6*k, h)], 7, (u, v, z), BRASS)
    with ext(e=.14): lathe('smooth', [(1.0*k, 0), (1.75*k, .8*k), (1.85*k, 1.7*k), (1.35*k, 2.5*k)], 6 if lite else 8, (u, v, z+h-.2), '#cbb184', jit=0)
    lathe('smooth', [(.85*k, 0), (.65*k, 1.3*k), (.75*k, 2.4*k)], 5 if lite else 7, (u, v, z+h+2.2*k), '#b9c4b8', jit=0)
    flame(u, v+.75*k, z+h+3.4*k, k*.8)
def flame(u, v, z, s=1.):
    with ext(e=1): lathe('smooth', [(.12*s, 0), (.55*s, .6*s), (.4*s, 1.4*s), (.06*s, 2.6*s)], 6, (u, v, z), '#ffc868', jit=0)

# ---- the desks
def typewriter(c, v, z, s=1., lite=False):  # its keys to the south; 15 wide, 11 deep: where the seated hands lie
    with at(tr(c, v, z), sc(s)):
        side([(-4.6, .3), (1.8, .3), (6.0, .3), (6.0, 1.0), (1.6, 3.0), (-4.6, 3.0)], -6.6, 6.6, BLACK, .4, 'smooth')
        for x in (-6.8, 6.0): side([(-4.8, 0), (6.2, 0), (6.2, 1.1), (1.4, 2.6), (-4.8, 2.8)], x, x+.8, '#1a181c', .25, 'smooth')
        for r, (vv, zz) in enumerate(((2.5, 2.75), (3.85, 2.2), (5.2, 1.65))):  # three rows of seven broad keys
            for k in range(7):
                x = -4.8+k*1.6+(r-1)*.35
                if lite: box('smooth', x-.55, x+.55, vv-.55, vv+.5, zz-.5, zz+.15, IVORYD, 0)
                else: lathe('smooth', [(.45, -.7), (.66, -.1), (.55, .16)], 6, (x, vv, zz), OXL if (r, k) == (1, 6) else IVORY, jit=.02)
        box('smooth', -3.4, 3.4, 6.0, 6.7, .7, 1.1, '#141216', .15)
        cyl('smooth', (0, -.8, 3.1), 3.6, .5, 12, .15, '#100e12')
        if not lite:
            for k in range(5): a = math.radians(-44+k*22); tube('metal', [(3.1*math.sin(a), -.8+1.9*math.cos(a), 3.5), (.5*math.sin(a), -2.3, 3.7)], .13, 3, '#76727a', smooth=False)
        for x in (-6.0, 6.0): box('smooth', x-.45, x+.45, -4.4, -2.6, 2.9, 5.6, BLACK, .25)
        cyl('smooth', (0, -3.5, 4.8), 1.15, 13, 10, .15, '#151316', 'u')
        for q in (-1, 1): cyl('metal', (q*7.1, -3.5, 4.8), .95, 1.0, 8, .15, BRASS, 'u')
        tube('metal', [(-6.2, -3.6, 5.4), (-8.2, -2.8, 6.2), (-8.6, -1.4, 6.6)], .22, 4, IRONL, n=3)
        path = [(-2.4, 4.4), (-3.4, 6.1), (-4.5, 6.0), (-4.8, 8.4), (-4.7, 11.2), (-5.3, 12.9)]
        sweep('parch', [(0, a, b) for a, b in path], [(-.08, -4.4), (.08, -4.4), (.08, 4.4), (-.08, 4.4)], (1, 0, 0), IVORY)
        for k in range(3): box('smooth', -3.3, 3.2-(k*1.7) % 2.9, -4.66, -4.55, 7.4+k*1.4, 7.66+k*1.4, '#7a644a', 0)
        box('metal', -5.6, 5.6, -2.35, -2.15, 5.5, 5.8, BRASS, 0)
        box('metal', -1.8, 1.8, 1.45, 1.75, 1.6, 2.5, BRASS, 0)

def microscope(u, v, z):  # about 13 high, one clean silhouette: a horseshoe foot, a curved limb, a slanted tube
    for s in (-1, 1): tube('metal', [(u, v+1.6, z+.55), (u+s*1.9, v-.6, z+.55), (u+s*1.5, v-2.2, z+.55)], .55, 5, IRON, n=3)
    bx(u-.6, u+.6, v+.6, v+2, z, z+3.6, BRASSD, .2, 'metal')
    tube('metal', [(u, v+1.4, z+3), (u, v+2.5, z+6.4), (u, v+1.1, z+9.4)], .6, 6, BRASS, n=4)
    bx(u-2, u+2, v-2, v+1.4, z+3.8, z+4.5, BLACK, .2, 'smooth'); bx(u-.9, u+.9, v-1.3, v+.1, z+4.45, z+4.65, '#a8c4bc', 0, 'smooth')
    with at(tr(u, v-.5, z+5.6), rot('x', -.34)):
        lathe('metal', [(.35, -.3), (.95, 1), (.95, 1.8), (.72, 2), (.72, 6), (.95, 6.2), (.95, 6.8), (.5, 7), (.5, 8.2), (.72, 8.4), (.35, 8.9)], 8, (0, 0, 0), BRASSL)
    for s in (-1, 1): cyl('metal', (u+s*1.2, v+1.9, z+6.6), .85, .7, 8, .1, IRON, 'u')

def inkstand(u, v, z):
    bx(u-2, u+2, v-1.3, v+1.3, z, z+.6, WALD, .2)
    lathe('smooth', [(1.0, 0), (1.15, .6), (.9, 1.6), (.45, 2.0), (.55, 2.4)], 8, (u-.6, v, z+.6), '#2c3a4a')
    tube('smooth', [(u-.6, v, z+2.6), (u+.6, v-.3, z+5.6), (u+2.6, v-.8, z+8.4)], .13, 4, IVORY, n=3)
    for s in (-1, 1): quad('smooth', [(u+.1, v-.17, z+4.4), (u+1.1+s*1.0, v-.4, z+6.2-s*.2), (u+2.2+s*.8, v-.7, z+8.2-s*.3), (u+2.9, v-.85, z+9.4)], col=IVORYD if s < 0 else IVORY, two=True)

def cabinet_end(u0, u1, T):  # the desk's left end: a shallow stack of collection drawers on two short tapered feet
    for u in (u0+1.1, u1-1.1):
        for v in (3.4, 20.6): leg(u, v, 0, 6.2, 1.0, WALD)
    bx(u0, u1, 2.4, 21.6, 5.4, T-2.4, WAL, .35)
    bx(u0-.3, u1+.3, 2.1, 22.0, 5.0, 6.0, LIT, .25)
    for z in (6.6, 10.7, 14.8): drawer(u0+.9, u1-.9, z, z+3.6, 21.8, OAK, z > 8)
    with at(tr(u0+u1, 24, 0), rot('z', math.pi)): field(u0+1.4, u1-1.4, 7.4, T-3.4, 21.55, WALD, TOPC, rise=1.6)

def desk(lectern=False):
    W = 44 if lectern else 64; T = 21
    c = 18 if lectern else 30; e = 11.5 if lectern else 15  # e: the drawer end's width
    with painted(0, T):
        for (a, b), col in zip(((0, 8.2), (8.2, 16.1), (16.1, 23.3)), TOPS): bx(0, W, a, b, T-1.5, T, col, .4)
        bx(-.2, W+.2, 23.2, 24.1, T-1.65, T-.04, LIT, .4)
        bx(1.2, W-1.2, 1.3, 22.7, T-2.5, T-1.4, VOID, .25)
        cabinet_end(1.6, 1.6+e, T)
        for v in (3.4, 20.8): leg(W-3, v, 0, T-2.3, 1.45)
        # the frieze on the sitter's side: a shallow arch over the knees, a drawer at the right
        a, b = 1.6+e, W-3; kb = W-(10 if lectern else 16)
        flat([(a, T-2.3), (kb, T-2.3)] + seg_arc(a, kb, T-5.4, 2.4)[::-1], 20.6, 21.6, WAL, .2)
        sweep('wood', [(u, 21.6, z-.1) for u, z in seg_arc(a, kb, T-5.4, 2.4)], circ(.38, 4), (0, 1, 0), LIT)
        bx(kb, b, 4, 21.4, T-6.6, T-2.3, WAL, .3); drawer(kb+.7, b-.9, T-6.0, T-2.9, 21.6, OAK, False)
        # the far side: one long rail, its lower edge the same arch
        flat([(a, T-2.3), (b, T-2.3)] + seg_arc(a, b, T-6.2, 2.6)[::-1], 2.6, 3.6, WAL, .2)
    # ---- what lies on it
    bx(c-10, c+10, 6.6, 21.4, T, T+.25, GREEND, 0, 'leather')
    typewriter(c, 12.4, T+.25, 1. if not lectern else .94)
    for k in range(3): sheet(c+13.0-k*.2, 17.2-k*.1, T+k*.16, 6.4, 8.4, -.2+k*.1, 2 if k == 2 else -1)
    if lectern:
        gaslamp(35, 9, T, 9.4, .9)
        jar(40.6, 17, T, 9.6, 2.4, AMBERF, True); inkstand(5.2, 6.4, T)
        tome(5.8, 17.4, T, 8, 6, 1.7, .18, BSL[0])
    else:
        gaslamp(52, 9, T, 9.4, 1.0)
        microscope(8, 9.6, T)
        jar(59, 12.4, T, 9.6, 2.6, MOSSF); jar(55.4, 18.4, T, 6.6, 1.9, AMBERF, True)
        tome(8.4, 18.6, T, 10, 7, 2.0, .12, BSL[0]); tome(8.8, 18.8, T+2.0, 8.4, 6, 1.5, -.1, OXBLOOD)
        inkstand(18.6, 5, T); skull(14.6, 14.8, T, .9, -.35)
        sheet(46, 18.6, T+.02, 7.6, 9, .2, 1)
        roll(56, 4.4, T, 10, .95, -.14, GREEN); roll(46.4, 6.2, T, 8, .8, .7)
        bx(42.4, 49, 11, 14.6, T, T+.9, '#8a7b64', .4, 'stone'); spiral(45.6, 12.8, T+1.2, 1.9, .62, BONE, up=True)
    # one chart hangs over the edge
    su = 8 if lectern else 56
    bx(su-2.3, su+2.3, 24.2, 24.5, T-6.4, T+.02, IVORY, .08, 'parch'); bx(su-2.3, su+2.3, 20.4, 24.45, T+.04, T+.26, IVORY, .08, 'parch')
    for k in range(3): bx(su-1.6, su+1.4-k*.7, 24.45, 24.62, T-1.8-k*1.4, T-1.55-k*1.4, '#7a644a', 0, 'smooth')

def desk_far(lectern=False):
    W = 44 if lectern else 64; T = 21; c = 18 if lectern else 30; e = 11.5 if lectern else 15
    with painted(0, T):
        bx(0, W, .2, 24, T-1.6, T, TOPC, 0); bx(1.2, W-1.2, 1.3, 22.7, T-2.5, T-1.6, VOID, 0)
        bx(1.6, 1.6+e, 2.4, 21.8, 5.4, T-2.4, WAL, 0)
        for u in (2.7, .5+e, W-3):
            for v in (3.4, 20.8): bx(u-.8, u+.8, v-.8, v+.8, 0, T-2.3 if u > e+3 else 5.4, WAL, 0)
        bx(W-(10 if lectern else 16), W-3, 4, 21.6, T-6.6, T-2.3, WAL, 0)
        for z in (6.6, 10.7, 14.8): bx(2.5, .7+e, 21.8, 22.2, z, z+3.4, OAK, 0)
    bx(c-10, c+10, 6.6, 21.4, T, T+.25, GREEND, 0, 'leather')
    bx(c-6.8, c+6.8, 9, 18.6, T+.25, T+3.2, BLACK, 0, 'smooth'); bx(c-7, c+7, 8, 10, T+3.2, T+5.8, BLACK, 0, 'smooth')
    bx(c-4.4, c+4.4, 7.4, 7.8, T+5.6, T+13.2, IVORY, 0, 'parch')
    gaslamp(35 if lectern else 52, 9, T, 9.4, 1)
    if not lectern:
        bx(6.8, 9.2, 8.4, 10.8, T, T+13, BRASS, 0, 'metal'); jar(59, 12.4, T, 9.6, 2.6, MOSSF); bx(4, 13, 15.6, 22, T, T+3.5, BSL[0], 0, 'leather')

def console():  # a capuchin's small bench, 28 x 14 x 20: two tapered legs a side, one long drawer, a little machine
    T = 10.4
    with painted(0, T):
        bx(0, 28, .4, 13.4, T-1.1, T, TOPC, .35); bx(-.1, 28.1, 13.2, 14, T-1.2, T-.04, LIT, .35)
        for u in (2, 26):
            for v in (2.4, 11.8): leg(u, v, 0, T-1.1, .95)
        bx(3, 25, 2.6, 11.8, 5.6, T-1.1, WAL, .25); drawer(4, 16.6, 6, 8.9, 11.8, OAK, False); drawer(17.4, 24, 6, 8.9, 11.8, OAK, False)
        bx(2.4, 25.6, 6, 7.4, 2.6, 3.6, WALD, .2)
    typewriter(9.6, 7.4, T, .56, True)
    gaslamp(20, 8.6, T, 4.6, .66, True)
    jar(24.8, 4.6, T, 7, 1.9, TEAL); tome(17.6, 4.4, T, 5.8, 4, 1.3, .2, OXBLOOD); roll(16.4, 11.4, T, 6.4, .75, .1)

def console_far():
    T = 10.4
    bx(0, 28, .4, 13.6, T-1.1, T, TOPC, 0); bx(3, 25, 2.6, 11.8, 5.6, T-1.1, WAL, 0)
    for u in (2, 26):
        for v in (2.4, 11.8): bx(u-.6, u+.6, v-.6, v+.6, 0, T-1.1, WAL, 0)
    bx(5.4, 13.8, 5, 10.4, T, T+1.8, BLACK, 0, 'smooth'); bx(7, 12.2, 5, 5.4, T+1.8, T+7.4, IVORY, 0, 'parch')
    gaslamp(20, 8.6, T, 4.6, .66); bx(23.2, 26.4, 3.2, 6, T, T+6.4, TEAL, 0, 'smooth')

def roomcog():  # a department's: a collection cabinet of long drawers, a brass dial, a chalk slate on it, 32 x 10 x 24
    with painted(0, 16):
        bx(.3, 31.7, .2, 9.6, 1.6, 2.8, WALD, .4)
        for u in (1.6, 30.4):
            for v in (1.6, 8.4): lathe('wood', [(.45, 0), (.9, 4.4)], 5, (u, v, 0), WALD)
        bx(.8, 31.2, .4, 8.6, 2.6, 14.2, WAL, .3); bx(0, 32, .2, 9.8, 14.0, 15.4, LIT, .45)
        for r, z in enumerate((3.4, 6.9, 10.4)):
            drawer(1.8, 10.2, z, z+3.1, 8.9, OAK, False); drawer(10.8, 19.2, z, z+3.1, 8.9, OAK, False)
        arched(20.4, 30.4, 3.4, 11.7, 1.8, 8.5, 9.0, WALD, 0, n=6)
    bx(3, 29, .1, .5, 4.4, 12.4, WALD, 0)
    cyl('metal', (25.4, 9.1, 8.2), 3.5, .6, 16, .2, BRASS, 'v'); cyl('smooth', (25.4, 9.5, 8.2), 2.75, .35, 16, .05, IVORY, 'v')
    for k in range(7):
        a = math.radians(0+k*30); bx(25.4+2.1*math.cos(a)-.18, 25.4+2.1*math.cos(a)+.18, 9.62, 9.82, 8.2+2.1*math.sin(a)-.18, 8.2+2.1*math.sin(a)+.18, INK, 0, 'smooth')
    tube('smooth', [(25.4, 9.95, 8.2), (26.6, 9.95, 9.9)], .22, 4, OXL, smooth=False)
    # the slate: an arched head, one chalk tree
    arched(8, 23.4, 15.4, 22.6, 1.4, 1.8, 3.0, LIT, .25); arched(9, 22.4, 16.2, 22.0, 1.1, 2.9, 3.25, '#2a4438', 0, 'smooth')
    def ch(a, b): tube('smooth', [(a[0], 3.35, a[1]), (b[0], 3.35, b[1])], .2, 3, '#d5d8c6', smooth=False)
    ch((13, 16.8), (13, 19)); ch((13, 19), (11.2, 20.8)); ch((13, 19), (14.8, 21)); ch((11.2, 20.8), (10.2, 22)); ch((11.2, 20.8), (12.2, 22.2)); ch((14.8, 21), (16, 22.4))
    for k, l in enumerate((3.8, 2.8, 3.4)): ch((17, 21-k*1.5), (17+l, 21-k*1.5))
    jar(4.4, 4.6, 15.4, 8, 2.4, AMBERF, True); jar(28, 4.6, 15.4, 6.2, 2.1, MOSSF)

# ---- the master's place and the refectory
def lord_desk():  # 88 x 26 x 22, top 17.5: two pedestals on short feet; drawers to the sitter (north), arched fields south
    T = 17.5
    with painted(0, T):
        bx(0, 88, .3, 25.7, T-1.7, T, TOPC, .45); bx(-.1, 88.1, 25.4, 26.1, T-1.8, T-.04, LIT, .35); bx(1.4, 86.6, 1.6, 24.4, T-3, T-1.7, VOID, .2)
        for a, b in ((2.4, 27), (61, 85.6)):
            bx(a, b, 2.6, 23.4, 3.6, T-3, WAL, .35); bx(a-.4, b+.4, 2.2, 23.8, 3.0, 4.2, LIT, .25)
            for u in (a+1.2, b-1.2):
                for v in (3.8, 22.2): leg(u, v, 0, 4.6, 1.15, WALD)
            field(a+2, b-2, 5.4, T-3.8, 23.5, WALD, TOPC, .6, .8, rise=2.2)
            with at(tr(a+b, 26, 0), rot('z', math.pi)):
                for k in range(3): drawer(a+1.2, b-1.2, 4.6+k*3.3, 7.6+k*3.3, 23.6, OAK, False)
        flat([(27, T-3), (61, T-3)] + seg_arc(27, 61, 7.4, 3.4, 12)[::-1], 18.6, 19.6, WAL, .25)
        sweep('wood', [(u, 19.6, z-.1) for u, z in seg_arc(27, 61, 7.4, 3.4, 12)], circ(.45, 4), (0, 1, 0), LIT)
    cyl('metal', (44, 19.8, 12.6), 2.3, .5, 14, .15, BRASSD, 'v'); spiral(44, 20.3, 12.6, 1.9, .55, BRASSL, 'metal')
    bx(6, 82, 4, 22, T-.05, T+.2, GREEN, 0, 'leather')
    # the open notebook, the lamp, the letters, the lens
    with at(tr(42, 10, T+.2), rot('z', .06)):
        box('leather', -9.6, 9.6, -5.8, 5.8, 0, .5, OXD, .15)
        for s in (-1, 1):
            box('parch', min(.12*s, s*9), max(.12*s, s*9), -5.4, 5.4, .5, 1.1, IVORY, .25)
    sheet(37.6, 10, T+1.32, 7.6, 8.6, .06, 2); sheet(46.6, 10.4, T+1.32, 7.4, 8.4, .06, 1)
    for k in range(3): sheet(29-k*.3, 17+k*.2, T+.2+k*.16, 7, 9, -.3+k*.14, 2 if k == 2 else -1)
    lathe('metal', [(2.6, 0), (2.8, .4), (1.0, .9), (1.9, 1.6), (1.3, 2.3), (.55, 2.6)], 10, (68, 14, T), BRASS)
    with ext(e=.3): lathe('smooth', [(1.0, 0), (1.55, .5), (1.2, 1.1), (.8, 1.5)], 8, (68, 14, T+2.5), '#e9cf98', jit=0)
    flame(68, 14, T+4.0, .6)
    for k, (c, du) in enumerate(((BOG[0], 0), (BOX_[0], .4), (BTAN[0], -.2))): tome(12.6+du, 10+k*.2, T+.2+k*1.3, 10-k, 7-k*.6, 1.3, .1-k*.14, c)
    skull(75, 9, T+.2, 1.0, -.4)
    tube('metal', [(56+2.6*math.cos(a), 15+2.6*math.sin(a), T+.65) for a in np.linspace(0, 2*math.pi, 17)], .38, 5, BRASS, smooth=False)
    cyl('smooth', (56, 15, T+.5), 2.4, .2, 14, 0, '#bfd2cc'); tube('wood', [(57.8, 16.8, T+.65), (61.4, 20, T+.65)], .55, 6, WALD, smooth=False)
    roll(80, 19, T+.2, 9, .85, .5, OXL); 
    bx(58.6, 64, 5.4, 8.6, T+.2, T+1.1, WALD, .25)
    for u in (60, 62.6): lathe('smooth', [(.9, 0), (1.05, .7), (.45, 1.6)], 7, (u, 7, T+1.1), '#2c3a4a'); cyl('metal', (u, 7, T+2.8), .5, .3, 6, .05, BRASS)

def lord_desk_far():
    T = 17.5
    bx(0, 88, .3, 26, T-1.7, T, TOPC, 0); bx(6, 82, 4, 22, T-.05, T+.2, GREEN, 0, 'leather')
    for a, b in ((2.4, 27), (61, 85.6)):
        bx(a, b, 2.6, 23.4, 3.6, T-1.7, WAL, 0); bx(a+2, b-2, 23.4, 23.8, 5.4, T-3.8, WALD, 0)
        for u in (a+1.2, b-1.2):
            for v in (3.8, 22.2): bx(u-.8, u+.8, v-.8, v+.8, 0, 3.6, WALD, 0)
    bx(27, 61, 18.6, 19.6, 9, T-1.7, WAL, 0)
    bx(32.4, 51.6, 4.4, 15.6, T+.2, T+1.3, IVORY, 0, 'parch'); bx(7.6, 17.6, 7, 13, T+.2, T+4, BOG[0], 0, 'leather')
    bx(67, 69, 13, 15, T, T+2.6, BRASS, 0, 'metal'); flame(68, 14, T+3, 1)

def throne():  # the wing chair: a tall narrow oxblood back, slim rolled arms, a loose cushion, tapered legs; seat z 12; u 2..38
    c = 20
    with painted(0, 40):
        for u in (6.6, 33.4):
            leg(u, 20.2, 0, 7.6, 1.35, WALD); leg(u, 4.4, 0, 7.6, 1.2, WALD)
        bx(5, 35, 3, 22, 6.2, 8.8, WALD, .6)
        def back(X):
            u, y, z = X; v = -y; x = np.abs(u-c)
            top = 34.6+4.4*np.exp(-((u-c)/7.5)**2)
            half = 10.2+1.0*np.clip((z-20)/14, 0, 1)
            d = smax(smax(x-half, np.abs(v-4.4-.0*z)-1.9, 1.3), smax(8-z, z-top, 1.6), 1.2)
            for bu, bz in ((c-4.6, 27), (c+4.6, 27), (c, 22.4), (c, 31.6)):
                d = d+.75*np.exp(-((u-bu)**2+(z-bz)**2)/1.5)*(v > 4.4)
            Y = [x, y, z]
            d = smin(d, cap(Y, (10, -4.6, 19), (11.8, -7.6, 31.5), 2.2, 1.9), 1.6)  # the wings
            d = smin(d, cap(Y, (11.8, -7.6, 31.5), (10, -4.4, 34.4), 1.9, 1.7), 1.4)
            return d
        sdf('leather', back, (6, -11, 7), (34, -1, 41), .55, OXBLOOD, ratio=.085)
        for bu, bz in ((c-4.6, 27), (c+4.6, 27), (c, 22.4), (c, 31.6)): cyl('leather', (bu, 5.75, bz), .55, .5, 7, .15, OXD, 'v')
        def arms(X):
            u, y, z = X; Y = [np.abs(u-c), y, z]
            d = cap(Y, (12.4, -5, 18.4), (13, -20.6, 17.4), 2.3, 2.6)
            d = smin(d, smax(smax(np.abs(Y[0]-12)-1.6, np.abs(-y-12.6)-8.6, .9), np.abs(z-12.6)-4.6, .8), .6)
            return d
        sdf('leather', arms, (3, -24, 7), (37, -2, 22), .5, OXBLOOD, ratio=.085)
        def seat(X):
            u, y, z = X; v = -y
            d = smax(smax(np.abs(u-c)-10, np.abs(v-14.6)-8.2, 1.6), np.abs(z-10.3)-1.7, 1.4)
            return d
        sdf('leather', seat, (9, -24, 8), (31, -5, 13), .55, OXL, ratio=.09)
    for s in (-1, 1):  # the arms' scroll faces
        u = c+s*13
        cyl('leather', (u, 22.7, 17.4), 2.25, 1.0, 14, .35, OXL, 'v'); cyl('metal', (u, 23.3, 17.4), .75, .4, 8, .15, BRASS, 'v')
        for k in range(5): cyl('metal', (u+s*.2, 22.9, 15-k*1.7), .34, .35, 6, .08, BRASSD, 'v')
    sweep('cloth', [(u, 22.1, z) for u, z in seg_arc(9, 31, 6.9, .9)], circ(.3, 4), (0, 1, 0), BRASSD)

def throne_far():
    c = 20
    for u in (6.6, 33.4):
        for v in (4.4, 20.2): bx(u-1, u+1, v-1, v+1, 0, 6.4, WALD, 0)
    bx(5, 35, 3, 22, 6.2, 8.8, WALD, 0)
    flat([(c-10, 8), (c+10, 8), (c+11.4, 34), (c, 39), (c-11.4, 34)], 2.6, 6.2, OXBLOOD, 0, 'leather')
    bx(10, 30, 6.2, 22.6, 8.8, 12, OXL, 0, 'leather')
    for s in (-1, 1): bx(c+s*13-2.2, c+s*13+2.2, 4, 23, 8.8, 19.4, OXBLOOD, 0, 'leather')

def table():  # the refectory's long table, laid for tea, 92 x 22 x 21
    T = 16
    with painted(0, T):
        for (a, b), col in zip(((.6, 7.6), (7.6, 14.6), (14.6, 21.2)), TOPS): bx(0, 92, a, b, T-1.4, T, col, 0)
        bx(-.1, 92.1, 21.1, 21.9, T-1.5, T-.04, LIT, .3)
        bx(4, 88, 3.4, 18.6, T-3.6, T-1.4, WALD, .25)
        for u in (5.4, 46, 86.6):
            for v in (4.4, 17.6): lathe('wood', [(.55, 0), (.9, T-1.4)], 6, (u, v, 0), WAL, jit=.025)
        bx(5.4, 86.6, 10.4, 11.6, 3.4, 4.6, WALD, .25)
    lathe('smooth', [(1.6, 0), (2.9, 1.6), (2.2, 3.8), (.6, 5)], 5, (20, 11, T), '#40566a')
    tube('smooth', [(22.2, 11, T+1.4), (24.4, 11, T+2.8), (25.4, 11, T+4.6)], .5, 4, '#40566a', smooth=False)
    tube('smooth', [(17.8, 11, T+3.8), (15.6, 11, T+2.8), (17.6, 11, T+1.2)], .34, 3, '#40566a', smooth=False)
    for u, v in ((30, 15.4), (38, 7), (59, 15.6), (67, 7.4)):
        bx(u-1.8, u+1.8, v-1.8, v+1.8, T, T+.3, IVORY, 0, 'smooth'); lathe('smooth', [(.6, 0), (.9, 1.9)], 6, (u, v, T+.3), IVORY)
    gaslamp(46, 11, T, 2.0, .8, True)
    cyl('wood', (74, 11, T+.35), 4.4, .7, 7, 0, OAKL)
    lathe('smooth', [(2.4, 0), (3.3, .8), (1.9, 2.4), (.2, 2.7)], 6, (73.4, 11, T+.7), '#b98a4a')  # the loaf
    bx(78.8, 87.2, 6.4, 12.4, T, T+1.6, BOG[0], .2, 'leather'); bx(79.1, 86.9, 12.3, 12.6, T+.35, T+1.25, IVORYD, 0, 'parch'); sheet(12, 9, T+.02, 6, 8, .3, -1)

def bench():  # 92 x 9 x 9
    with painted(0, 9):
        bx(0, 92, .4, 8.6, 7.0, 8.6, TOPC, .5); bx(1, 91, 8.3, 8.9, 7.1, 8.4, LIT, .2)
        for u in (4, 46, 88):
            for v in (2.4, 6.6): bx(u-.8, u+.8, v-.7, v+.7, 0, 7.1, WAL, .2)
        bx(4, 88, 3.9, 5.1, 2.0, 3.1, WALD, .2)

# ---- the shelves and the clutter
def case(w, d, h, rows, mid=None):  # an open walnut case on a plinth; a green-painted back; flat top over the whole width
    for a in (0, w-1.6): bx(a, a+1.6, 0, d-.7, 0, h-2, WAL, .3)
    bx(1.6, w-1.6, 0, .7, 1, h-2, WAL, 0)
    bx(1.6, w-1.6, .7, 1.0, 1, h-2, '#25382c', 0, 'smooth')
    bx(0, w, 0, d-.2, 0, 2.2, WALD, .35)
    for z in rows[1:]: bx(1.6, w-1.6, .9, d-.8, z-1.0, z, TOPC, .2); bx(1.6, w-1.6, d-.85, d-.6, z-1.0, z-.15, LIT, 0)
    if mid: bx(mid-.7, mid+.7, .9, d-.9, 2.2, h-2.6, WAL, .25)
    bx(.8, w-.8, 0, d-.6, h-3.0, h-1.3, WALD, .25); bx(0, w, 0, d, h-1.3, h, TOPC, .35); bx(0, w, d-.25, d+.05, h-1.3, h-.75, LIT, 0)
    # the head of each bay: the shallow arch
    for a, b in ([(1.6, mid-.7), (mid+.7, w-1.6)] if mid else [(1.6, w-1.6)]):
        if FARF[0]: continue
        flat([(a, h-3.0)] + seg_arc(a, b, h-4.6, 1.4, 10) + [(b, h-3.0)], d-1.5, d-.8, TOPC, .12)
    if not FARF[0]:  # some stand free: a panelled back
        with at(tr(w, 0, 0), rot('z', math.pi)):
            n = 3 if w > 40 else 2
            for k in range(n):
                a = 3+k*(w-6)/n; field(a+.6, a+(w-6)/n-.6, 4, h-6, -.1, WAL, TOPC, .45, .9, rise=2)

def books_row(u, z, fam, sizes, d=6.4):  # books side by side, -> where the mass ends
    for i, (t, h) in enumerate(sizes):
        f = d+(0, -.5, .2, -.25)[i % 4]
        bx(u+.05, u+t-.1, 1.0, f, z, z+h, fam[i % len(fam)], .34 if i % 3 == 0 else 0, 'leather', .03)
        if not FARF[0] and i % 3 == 1: box('smooth', u+.3, u+t-.35, f-.05, f+.14, z+h*.62, z+h*.62+1.6, IVORYD, 0, jit=.02)
        u += t
    return u
def leaner(u, z, t, h, col, a, d=6.0):
    with at(tr(u, 0, z), rot('y', a)): bx(-t if a > 0 else 0, 0 if a > 0 else t, 1.2, d, 0, h, col, .34, 'leather')
def bell(u, v, z, r, h):  # a naturalist's dome over a mounted thing: a walnut base, pale glass drawn as its outline
    cyl('wood', (u, v, z+.5), r*1.12, 1.0, 12, .2, WALD)
    lathe('smooth', [(.3, 0), (.3, h*.28)], 5, (u, v, z+1), WALD)
    for s in (-1, 1):
        flat([(u, z+h*.34), (u+s*r*.82, z+h*.62), (u+s*r*.6, z+h*.3)][::s], v+.1, v+.45, '#c2803e', 0, 'cloth')
        flat([(u, z+h*.34), (u+s*r*.55, z+h*.18), (u+s*r*.2, z+h*.12)][::s], v+.1, v+.4, '#8a5a30', 0, 'cloth')
    bx(u-.25, u+.25, v+.2, v+.6, z+h*.14, z+h*.46, INK, 0, 'leather')
    if not FARF[0]:
        tube('smooth', [(u+r*math.cos(a), v+.3, z+1+(h-1-r)+r*math.sin(a)) for a in np.linspace(0, math.pi, 11)], .17, 4, '#cfd8cc', smooth=False)
        for s in (-1, 1): tube('smooth', [(u+s*r, v+.3, z+1), (u+s*r, v+.3, z+h-r)], .17, 4, '#cfd8cc', smooth=False)
        cyl('metal', (u, v+.3, z+h+.35), .45, .7, 7, .1, BRASS)
def boxes(u, z, w, hs, cols, d=7.0):  # stacked specimen boxes, a card each
    zz = z
    for k, (h, col) in enumerate(zip(hs, cols)):
        a = u+k*.6; b = u+w-k*.9
        bx(a, b, 1.2, d-k*.3, zz, zz+h, col, .3); zz += h+.04
        if not FARF[0]: card((a+b)/2, d-k*.3-.1, zz-h/2, 3.4, min(1.8, h*.6))
def rolls(u, z, n, r=1.35, d=7.6):  # charts, their ends out, piled
    k = 0
    for row, m in enumerate((n, n-1, n-2)):
        for i in range(max(m, 0)):
            x = u+r+i*2*r+row*r; zz = z+r+row*r*1.72
            prism('parch', [(x+r*.96*math.cos(2*math.pi*(j+.5)/8), zz+r*.96*math.sin(2*math.pi*(j+.5)/8)) for j in range(8)], 1.2, d-(k % 3)*.45, 0, IVORY if k % 3 else IVORYD, .03)
            if not FARF[0]:
                prism('smooth', [(x+r*.48*math.cos(2*math.pi*j/6), zz+r*.48*math.sin(2*math.pi*j/6)) for j in range(6)], d-(k % 3)*.45-.1, d-(k % 3)*.45+.15, 0, '#7a6040', 0)
                if k % 4 == 1: prism('cloth', [(x+r*1.03*math.cos(2*math.pi*(j+.5)/8), zz+r*1.03*math.sin(2*math.pi*(j+.5)/8)) for j in range(8)], d-2, d-1.1, 0, OXL, 0)
            k += 1

def shelf(b=False):  # 64 x 10 x 42, two unequal bays
    mid = 25 if b else 39
    with painted(0, 42):
        case(64, 10, 42, (2.2, 15.2, 28.2), mid)
        z0, z1, z2 = 2.2, 15.2, 28.2
        if not b:
            # top: a mass of green, a dome, a leaner; the small bay a few great jars
            u = books_row(3, z2, BOG, [(2.6, 8.6), (2.2, 8.2), (2.8, 9.2), (2.2, 7.4)]); leaner(u+3.4, z2, 2.2, 8, BTAN[0], -.3)
            bell(23, 5.4, z2, 3.6, 10); books_row(30, z2, BTAN, [(2.4, 7.2), (2.6, 8)])
            jar(45.4, 5.4, z2, 9.4, 3.0, MOSSF); jar(53.4, 5.8, z2, 7.2, 2.6, AMBERF, True); jar(59.2, 5.0, z2, 8.6, 2.2, TEAL)
            # middle
            jar(6.4, 5.6, z1, 8.4, 2.8, AMBERF, True); skull(14.4, 5, z1, 1.45, .25)
            books_row(20, z1, BOX_, [(2.4, 9.8), (2.8, 10.6), (2.2, 10), (2.6, 8.8), (2.2, 9.6), (2.4, 10.4)])
            u = books_row(41.4, z1, BSL, [(2.6, 10), (2.4, 9.4), (2.8, 10.8)]); leaner(u+3.6, z1, 2.4, 9, BOX_[1], -.32)
            tome(56.6, 4.4, z1, 8, 6, 1.7, 0, BTAN[2])
            # low
            boxes(3, z0, 13, (4.4, 3.8), (OAK, TOPC)); rolls(19, z0, 4); u = books_row(31, z0, BTAN, [(2.6, 9), (2.4, 10)])
            boxes(42, z0, 17, (5.2, 4.4), (TOPC, OAKL))
        else:
            jar(6.4, 5.4, z2, 9.6, 3.0, TEAL); jar(13.6, 5.8, z2, 7, 2.4, PLUMF, True)
            u = books_row(18, z2, BOX_, [(2.4, 8.4), (2.4, 9)])
            u = books_row(27.4, z2, BTAN, [(2.6, 8.8), (2.2, 8), (2.8, 9.4), (2.4, 8.6)]); leaner(u+3.2, z2, 2.2, 8, BSL[0], -.3)
            rolls(46, z2, 4, 1.3)
            books_row(3, z1, BSL, [(2.8, 10.4), (2.4, 9.6), (2.6, 11), (2.2, 9), (2.6, 10.2)]); boxes(17, z1, 7.4, (3.6,), (TOPC,))
            bell(34, 5.4, z1, 4.0, 11); jar(43, 5, z1, 7.6, 2.4, AMBERF, True); u = books_row(48, z1, BOG, [(2.4, 9), (2.6, 10.2), (2.2, 8.6), (2.6, 9.6)])
            boxes(3.4, z0, 18, (5, 4.6), (OAKL, TOPC))
            bx(29, 36, 1.4, 7.4, z0, z0+1.4, '#77685a', .4, 'stone'); spiral(32.6, 6.4, z0+6, 4.4, 1.5)
            books_row(40, z0, BOG, [(3, 10), (2.8, 9.2), (3, 10.6)]); tome(56, 4.6, z0, 10, 6.4, 2.2, 0, BOX_[2]); tome(56.4, 4.6, z0+2.2, 8.4, 5.6, 1.8, .06, BTAN[1])

def shelf_far(b=False):
    mid = 25 if b else 39
    with painted(0, 42):
        case(64, 10, 42, (2.2, 15.2, 28.2), mid)
        L = (((3, 12.8, 28.2, 9, BOG[0]), (19.4, 26.6, 28.2, 8, TEAL), (30, 35, 28.2, 8, BTAN[0]), (43, 60.6, 28.2, 8, MOSSF),
              (4, 10, 15.2, 7, AMBERF), (20, 34.6, 15.2, 10, BOX_[0]), (41.4, 49.6, 15.2, 10, BSL[0]),
              (3, 16, 2.2, 8, OAK), (19, 30, 2.2, 7, IVORYD), (42, 59, 2.2, 9, TOPC)) if not b else
             ((4, 16, 28.2, 8, TEAL), (27.4, 37.4, 28.2, 9, BTAN[0]), (46, 56, 28.2, 6, IVORYD), (3, 15.6, 15.2, 10, BSL[0]),
              (30, 38, 15.2, 10, TEAL), (48, 57.8, 15.2, 10, BOG[0]), (3.4, 21, 2.2, 9, OAKL), (40, 49, 2.2, 10, BOG[0]), (51, 61, 2.2, 4, BOX_[0])))
        for u0, u1, z, h, col in L: bx(u0, u1, 1, 6.6, z, z+h, col, 0, 'leather')

def archive():  # the petitions' shelf: great rolls in pigeonholes, 32 x 6 x 40
    with painted(0, 40):
        case(32, 6, 40, (2.2, 11.6, 21, 30.4), 16)
        R = random.Random(5)
        for j, z in enumerate((2.2, 11.6, 21, 30.4)):
            for i, a in enumerate((2.2, 17.2)):
                pat = (((2.5, 2.5), (8, 2.5), (5.2, 6.4)), ((3.4, 2.5), (9, 2.5)), ((3, 2.5), (8.4, 2.5), (11, 6)), ((6.4, 2.5),))[(i*3+j*5) % 4 if j < 3 else (i*2) % 3]
                for k, (x, dz) in enumerate(pat):
                    r = 2.3+R.random()*.35 if dz < 4 else 1.9; u = a+min(x, 12.4-r)+.4; h = z+min(dz, 7.6-r)-2.5+r if dz < 4 else z+dz
                    v1 = 5.2+R.random()*.5; ng = lambda q, n=8: [(u+q*math.cos(2*math.pi*(t+.5)/n), h+q*math.sin(2*math.pi*(t+.5)/n)) for t in range(n)]
                    prism('parch', ng(r*.95), 1.2, v1, 0, IVORY if (i+j+k) % 3 else IVORYD, .03)
                    prism('smooth', ng(r*.45, 6), v1-.1, v1+.16, 0, '#7a6040', 0)
                    if (i+j*2+k) % 3 == 0: prism('cloth', ng(r*1.02), v1-1.6, v1-.8, 0, OXL if (j+k) % 2 else GREEN, 0)

def archive_far():
    with painted(0, 40):
        case(32, 6, 40, (2.2, 11.6, 21, 30.4), 16)
        for z in (2.2, 11.6, 21, 30.4):
            for a in (3, 18.4): bx(a, a+10, 1, 5, z, z+4.8, IVORYD, 0, 'parch')

def bundle(u, v, z, w, l, h, rz=0, tie=OXL, col=IVORY):  # a manuscript: leaves between boards, tied with tape
    with at(tr(u, v, z), rot('z', rz)):
        box('parch', -w/2, w/2, -l/2, l/2, .5, h, col, .2 if not FARF[0] else 0, jit=.03)
        box('leather', -w/2-.25, w/2+.25, -l/2-.25, l/2+.25, 0, .6, BTAN[2], 0)
        if tie:
            box('cloth', -w*.18-.5, -w*.18+.5, -l/2-.34, l/2+.34, -.0+.02, h+.15, tie, 0, jit=.02)
        if not FARF[0]:
            for k in range(1, 3): box('smooth', -w/2+.3, w/2-.3, l/2-.02, l/2+.08, .5+k*(h-.5)/3, .72+k*(h-.5)/3, IVORYD, 0)

def paper_stack():  # tied manuscripts, 16 x 14 x 24: four great ones, a jar on top
    with painted(0, 24):
        z = 0
        for k, (w, l, h, du, rz, tie) in enumerate(((12.6, 10.6, 5.4, 0, .04, OXL), (11.4, 9.8, 4.4, .5, -.12, GREEN), (12, 10, 4.8, -.6, .1, OXL), (10, 8.6, 3.4, .4, -.18, None))):
            bundle(8+du, 7, z, w, l, h, rz, tie); z += h+.08
        jar(7.6, 6.6, z, 6, 2.0, MOSSF, True)

def scroll_pile():  # great rolled charts in a long tray, 36 x 10 x 14
    with painted(0, 14):
        bx(.2, 35.8, .4, 9.6, 0, 1.2, WALD, .3)
        for v in (.4, 8.6): bx(.2, 35.8, v, v+1, 1.2, 3.4, TOPC, .35)
        for u in (.2, 34.8): side([(.4, 0), (9.6, 0), (9.6, 4), (5, 6.4), (.4, 4)], u, u+1, WAL, .3)
        roll(14.6, 3.6, 1.2, 25, 2.1, .02, OXL); roll(24, 6.8, 1.2, 20, 1.9, -.04, GREEN, IVORYD)
        roll(19.4, 4.8, 4.6, 22, 2.1, -.05, GREEN); roll(14, 5.4, 8.2, 16, 1.7, .08, OXL, IVORYD)

def scroll_far():
    bx(.2, 35.8, .4, 9.6, 0, 3.4, TOPC, 0); roll(14.6, 3.6, 1.2, 25, 2.1, .02, None); roll(24, 6.8, 1.2, 20, 1.9, -.04, None, IVORYD)
    roll(19.4, 4.8, 4.6, 22, 2.1, -.05, None); roll(14, 5.4, 8.2, 16, 1.7, .08, None, IVORYD)

def books():  # 20 x 14 x 18: great volumes and a skull
    with painted(0, 18):
        z = 0
        for k, (l, w, t, du, rz, col) in enumerate(((15.6, 11, 3.4, 0, .05, BOX_[0]), (13, 9.6, 2.8, .8, -.13, BOG[0]), (14, 10.2, 3.2, -.7, .09, BSL[0]), (10.6, 8.4, 2.4, .5, -.2, BTAN[0]))):
            tome(10+du, 7, z, l, w, t, rz, col); z += t+.04
        skull(10, 7.4, z, 1.35, -.3)

def candles():  # a gas cluster on one slim standard, 24 x 24 x 18
    lathe('metal', [(6.6, 0), (5.6, .7), (1.5, 2.2), (.8, 3.6)], 8, (12, 12, 0), BRASSD)
    lathe('metal', [(.85, 3), (1.2, 6.2), (.5, 10)], 5, (12, 12, 0), BRASS)
    gaslamp(12, 12, 9.4, 2.4, .9, True)
    for a, h in ((.5, 8.6), (2.5, 6.4), (4.6, 7.4)):
        x, y = 12+8*math.cos(a), 12+8*math.sin(a)
        tube('metal', [(12, 12, 6.2), (12+(x-12)*.45, 12+(y-12)*.45, 3.8), (12+(x-12)*.9, 12+(y-12)*.9, 4.6), (x, y, h-.6)], .4, 4, BRASS, n=2)
        gaslamp(x, y, h-.8, 1.8, .7, True)

def brazier():  # a cast-iron laboratory stove, u 2..16, 14 x 14 x 26: slim, on curved legs
    with painted(0, 26, (.85, .86, 1.0), (1.2, 1.12, 1.05)):
        for u in (5, 13):
            for v in (3.8, 10.2): tube('metal', [(u+(u-9)*.45, v+(v-7)*.35, .35), (u+(u-9)*.05, v+(v-7)*.05, 2.0), (u, v, 4.4)], .5, 4, IRON, n=3)
        lathe('metal', [(3.8, 0), (4.8, .7), (4.4, 1.6), (4.6, 4), (5.2, 9.4), (4.6, 11.4), (5.4, 12.2), (5.2, 13), (1.8, 13.8)], 12, (9, 7, 3.6), IRON)
        cyl('metal', (9, 7, 21.6), 1.25, 8.6, 8, .15, IRON); cyl('metal', (9, 7, 25.4), 1.75, .8, 8, .2, IRONL)
        flat([(6.6, 7), (11.4, 7)] + seg_arc(6.6, 11.4, 11.4, 1.6)[::-1], 11.4, 12.5, IRONL, .2, 'metal')
    for u in (7.7, 9, 10.3):
        with ext(e=.55): bx(u-.4, u+.4, 12.4, 12.75, 7.9, 10.8, '#e8782c', 0, 'smooth')
    cyl('metal', (9, 12.6, 6.0), .45, .5, 6, .1, BRASS, 'v')
    lathe('metal', [(1.4, 0), (2.2, .7), (2.1, 2.2), (1.1, 3.0), (.2, 3.5)], 9, (11.6, 8.4, 17.0), '#9a6238')
    tube('metal', [(13.4, 8.4, 18), (14.8, 8.4, 18.8), (15.4, 8.4, 20.4)], .3, 4, '#9a6238', n=3)

def recaff():  # a copper samovar and a kettle on a slim cupboard stand, 32 x 16 x 36
    with painted(0, 15):
        for u in (2.4, 29.6):
            for v in (2.4, 13.4): lathe('wood', [(.55, 0), (.9, 3.6), (1.2, 4.8)], 5, (u, v, 0), WALD)
        bx(1, 31, .8, 14.4, 4.8, 12.6, WAL, .4); bx(0, 32, .2, 15.8, 12.4, 14, LIT, .5)
        for a in (2.4, 16.6): arched(a, a+13, 5.8, 10.4, 1.4, 14.3, 14.75, WALD, 0, n=6)
        for u in (14, 18): bx(u-.4, u+.4, 14.6, 15.3, 8, 8.8, BRASS, 0, 'metal')
    for a in range(3):
        a = math.radians(30+a*120); tube('metal', [(10+4*math.cos(a), 7+4*math.sin(a), 14), (10+2.4*math.cos(a), 7+2.4*math.sin(a), 17.6)], .4, 3, BRASSD, smooth=False)
    with ext(e=.5): lathe('smooth', [(1.2, 0), (1.6, .8), (.8, 1.8)], 5, (10, 7, 14.4), '#e8802c', jit=0)
    lathe('metal', [(2.4, 0), (4.4, 2), (4.8, 6), (3.4, 11), (4.0, 12), (1.6, 14), (1.0, 15.2)], 8, (10, 7, 16.6), BRASS)
    for s in (-1, 1): tube('metal', [(10+s*4.4, 7, 26), (10+s*6.8, 7, 24.4), (10+s*4.6, 7, 21.6)], .36, 3, WALD, smooth=False)
    tube('metal', [(10, 11.4, 21.4), (10, 13.2, 21), (10, 13.4, 19.4)], .4, 4, BRASSL, smooth=False)
    lathe('metal', [(.9, 0), (1.3, .8), (.3, 2.6)], 6, (10, 7, 31.6), BRASSD)
    lathe('metal', [(2.8, 0), (3.8, 1.2), (2.6, 4.4), (.4, 5.7)], 7, (23.4, 7.4, 14), '#9a6238')
    tube('metal', [(26.6, 7.4, 16), (29, 7.4, 17.6), (30.4, 7.4, 20)], .5, 4, '#9a6238', smooth=False)
    tube('wood', [(20.6, 7.4, 18), (21.6, 7.4, 22.6), (25.2, 7.4, 22.6), (26.2, 7.4, 18)], .42, 3, WALD, smooth=False)
    for u, v in ((19, 12.4), (27, 12)):
        lathe('smooth', [(1.4, 0), (1.8, .35)], 6, (u, v, 14), IVORY); lathe('smooth', [(.7, 0), (.9, .9), (1.2, 1.8)], 6, (u, v, 14.3), IVORY)

def mailbox():  # a pillar box in old oxblood red, slim: a fluted foot, a shallow cap, one brass plate; 20 x 19 x 32
    c, v = 10, 9.5; red = '#8e3226'
    with painted(0, 32, (.75, .75, .9), (1.18, 1.1, 1.0)):
        lathe('metal', [(7.6, 0), (7.8, 1.4), (6.9, 2.2), (6.9, 3.6), (6.3, 4.4)], 14, (c, v, 0), '#2e2428')
        lathe('metal', [(6.3, 4.2), (6.6, 22), (7.4, 23), (7.4, 24.4)], 14, (c, v, 0), red, jit=.02)
        lathe('metal', [(8.2, 24.2), (8.2, 25.2), (6.8, 27.4), (3.6, 29.4), (1.2, 30.2)], 14, (c, v, 0), '#762619', jit=.02)
        lathe('metal', [(.7, 30.0), (1.3, 30.8), (.7, 31.4), (.2, 32)], 8, (c, v, 0), BRASS)
        arched(c-4.4, c+4.4, 5.6, 18, 1.8, v+5.4, v+7.0, '#9a3a2c', .35, 'metal')
        arched(c-4.6, c+4.6, 19.4, 21.8, 1.0, v+5.6, v+7.5, '#762619', .3, 'metal')
    bx(c-3.2, c+3.2, v+7.45, v+7.7, 20.2, 21.0, '#181014', 0, 'smooth')
    bx(c-2.4, c+2.4, v+6.9, v+7.4, 11.4, 16, BRASS, .15, 'metal'); bx(c-1.8, c+1.8, v+7.3, v+7.6, 12, 15.4, IVORY, 0, 'parch')
    spiral(c, v+7.5, 8.8, 1.4, .42, BRASSL, 'metal')

def crate():  # an expedition crate, 28 x 24 x 24: broad boards, iron straps, a rope, a fossil slab on the lid
    with painted(0, 22):
        bx(1.6, 26.4, 2.6, 21.4, .8, 16.6, WALD, .3)
        for k, col in enumerate((OAK, OAKL, OAK)): bx(1, 27, 2, 22, .8+k*5.35, .8+k*5.35+5.1, col, 0)
        for u in (3.6, 22.4):
            bx(u, u+1.6, 1.7, 22.3, .4, 17, IRON, 0, 'metal')
            bx(u, u+1.6, 1.4, 22.6, 17, 19.3, IRON, 0, 'metal')
        bx(.5, 27.5, 1.6, 22.4, 17, 19, OAKL, .5)
    bx(8.6, 19, 22.2, 22.6, 6, 13.4, IVORY, 0, 'parch')
    for k, w in enumerate((7.4, 5.4, 6.4)): bx(10, 10+w, 22.55, 22.75, 11.2-k*1.8, 11.9-k*1.8, INK, 0, 'smooth')
    bx(5.4, 18.6, 5.6, 17, 19, 20.4, '#7b6a58', .8, 'stone'); spiral(12, 11.4, 20.9, 4.6, 1.3, BONE, up=True, n=16)
    jar(22.6, 15.4, 19, 4.8, 2.1, TEAL, True)
    tube('cloth', [(22.6+3.6*math.cos(a), 6.4+2.8*math.sin(a), 19.4) for a in np.linspace(0, 2*math.pi, 9)], .6, 3, '#a58a5e', smooth=False)

# name: (fn, (near, far), box, far shape)
THINGS = {
    'desk': (desk, (6300, 400), (0, 64, 0, 24, 0, 42), desk_far), 'lectern': (lambda: desk(True), (4200, 360), (0, 44, 0, 24, 0, 42), lambda: desk_far(True)),
    'console': (console, (2200, 240), (0, 28, 0, 14, 0, 20), console_far), 'roomcog': (roomcog, (1500, 240), (0, 32, 0, 10, 0, 24), None),
    'LORD_DESK': (lord_desk, (2600, 450), (0, 88, 0, 26, 0, 22), lord_desk_far), 'THRONE': (throne, (2500, 380), (2, 38, 0, 24, 0, 40), throne_far),
    'SHELF': (shelf, (2500, 560), (0, 64, 0, 10, 0, 42), shelf_far), 'SHELF_B': (lambda: shelf(True), (2500, 560), (0, 64, 0, 10, 0, 42), lambda: shelf_far(True)),
    'SHELF_ARCHIVE': (archive, (2000, 540), (0, 32, 0, 6, 0, 40), archive_far),
    'BENCH': (bench, (240, 80), (0, 92, 0, 9, 0, 9), None), 'TABLE': (table, (900, 240), (0, 92, 0, 22, 0, 21), None),
    'RECAFF': (recaff, (1000, 260), (0, 32, 0, 16, 0, 36), None), 'MAILBOX': (mailbox, (700, 170), (0, 20, 0, 19, 0, 32), None),
    'CRATE': (crate, (600, 160), (0, 28, 0, 24, 0, 24), None), 'PAPER_STACK': (paper_stack, (500, 110), (0, 16, 0, 14, 0, 24), None),
    'SCROLL_PILE': (scroll_pile, (1100, 180), (0, 36, 0, 10, 0, 14), scroll_far), 'BOOKS': (books, (600, 110), (0, 20, 0, 14, 0, 18), None),
    'CANDLES': (candles, (1100, 240), (0, 24, 0, 24, 0, 18), None), 'BRAZIER': (brazier, (800, 220), (2, 16, 0, 14, 0, 26), None),
}

def build(pieces):
    out = sys.argv[sys.argv.index('--')+1]
    only = [n for n in os.environ.get('ONLY', '').split(',') if n]
    for n, (f, tris, box_, far) in pieces.items():
        if only and n not in only: continue
        FARF[0] = False
        model(n, f, tris[:1] if far else tris, box_)
        if far:
            FARF[0] = True; model(n, far, tris[1:], box_, whole=True); lod = OUT.pop(); OUT[-1][2].extend(lod[2]); FARF[0] = False
    write(out, keep=bool(only))

if __name__ == '__main__': build(THINGS)
