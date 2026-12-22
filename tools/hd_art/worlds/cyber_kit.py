# Neon Grid's parts, shared by its scripts: the colours, the neon, the screens, the fans, the signs of no tongue.
# Neon stays saturated magenta, cyan and violet, the rest near neutral: the four styles move these hues.
from kit import *

BLK, DARK, BODY, MID, LITE = '#17171f', '#343441', '#4a4b5d', '#65687e', '#9498ae'
PINK, CYAN, VIOL, AMBER, RED = '#ff2e88', '#2fe0ff', '#a646ff', '#ffb52a', '#ff2040'
GLASS, WHITE = '#0b1c24', '#d8dcec'

def bx(u0, u1, v0, v1, z0, z1, col=BODY, mat='metal', b=0): paint(mat, u0, u1, v0, v1, z0, z1, col, b, jit=.04)
def lit(u0, u1, v0, v1, z0, z1, col=CYAN, e=.3, b=0):
    with ext(e=e): box('smooth', u0, u1, v0, v1, z0, z1, col, b, jit=.02)
def rect(u0, u1, z0, z1): return [(u0, z0), (u1, z0), (u1, z1), (u0, z1), (u0, z0)]
def rrect(u0, u1, z0, z1, r, n=3):  # a rounded rectangle's outline, closed
    P = []
    for cu, cz, a in ((u1-r, z0+r, -90), (u1-r, z1-r, 0), (u0+r, z1-r, 90), (u0+r, z0+r, 180)):
        P += [(cu+r*math.cos(math.radians(a+90*k/n)), cz+r*math.sin(math.radians(a+90*k/n))) for k in range(n+1)]
    return P + [P[0]]
def hexa(u, z, r, a0=0): return [(u+r*math.cos(a0+math.pi*k/3), z+r*math.sin(a0+math.pi*k/3)) for k in range(7)]
def circle(u, z, r, n=16): return [(u+r*math.cos(2*math.pi*k/n), z+r*math.sin(2*math.pi*k/n)) for k in range(n+1)]

def neon(pts, col=PINK, r=.4, e=.34, seg=5):  # a bent tube through (u, v, z) points, straight between them
    with ext(e=e):
        for a, b in zip(pts, pts[1:]): tube('smooth', [a, b], r, seg, col, smooth=False, jit=.02)
def neonloop(o, v, col=CYAN, r=.45, e=.34):  # a closed (u, z) outline as one tube, its corners mitred
    P = []
    for p in o:
        if not P or math.dist(p, P[-1]) > .05: P.append(p)
    if math.dist(P[0], P[-1]) <= .05: P.pop()
    k = []
    for i, p in enumerate(P):
        a = np.subtract(p, P[i-1]); b = np.subtract(P[(i+1) % len(P)], p)
        k.append(min(1.6, 1/math.cos(math.acos(max(-1, min(1, a.dot(b)/np.linalg.norm(a)/np.linalg.norm(b))))/2)))
    m = sum(k)/len(k)  # outlines here are regular: one widening in plane, the depth kept
    with ext(e=e): sweep('smooth', [(u, v, z) for u, z in P], [(x*m, y) for x, y in circ(r, 5)], (0, 1, 0), col, closed=True, jit=.02)
def paint(mat, u0, u1, v0, v1, z0, z1, col='#ffffff', bev=.35, **k):  # the dark cases are painted, not metal: metal is near black by day
    box('smooth' if mat == 'metal' and col in (DARK, BODY) else mat, u0, u1, v0, v1, z0, z1, col, bev, **k)
def cable(pts, col=BLK, r=.45, seg=5, n=4): tube('leather', pts, r, seg, col, n)

def screen(u0, u1, z0, z1, v, k=0, col=CYAN, rim=1.0, frame=BLK):  # a flat pane facing south in its bezel
    ring('metal', rect(u0-rim, u1+rim, z0-rim, z1+rim), rect(u0, u1, z0, z1), v-1.1, v+.45, frame)
    bx(u0-.2, u1+.2, v-1, v-.35, z0-.2, z1+.2, BLK)
    quad('screen', [(u0, v, z0), (u1, v, z0), (u1, v, z1), (u0, v, z1)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), col)

def fan(u, z, v, r, col=PINK, n=16, blades=5):  # a blower facing south: its shroud, its neon ring, its blades, its hub
    ring('metal', circle(u, z, r, n), circle(u, z, r*.8, n), v-.8, v+1.2, DARK)
    prism('metal', circle(u, z, r*.82, n)[:-1], v-.75, v-.35, 0, BLK)
    neonloop(circle(u, z, r*.86, n), v+1.25, col, max(.22, r*.055), .3)
    for j in range(blades):
        with at(tr(u, v+.15, z), rot('y', 2*math.pi*j/blades), rot('x', .55)): box('metal', r*.18, r*.76, -.14, .14, -r*.2, r*.2, LITE, 0)
    cyl('metal', (u, v+.6, z), r*.22, 1.2, 6, .2, LITE, 'v')

def vents(u0, u1, z0, z1, v, n, col=MID):  # louvres proud of a face at v
    h = (z1-z0)/n
    for k in range(n): bx(u0, u1, v, v+.6, z0+k*h+h*.28, z0+k*h+h*.72, col)

def leds(u, v, z, n, du=1.1, cols=(CYAN, CYAN, PINK, AMBER), s=.55, e=.45):
    for k in range(n): lit(u+k*du, u+k*du+s, v, v+.25, z, z+s, cols[R.randrange(len(cols))], e)

SIGNS = [  # fixed invented signs on a 2 x 2 field: each stroke (u0, z0, u1, z1)
    [(.3, 2, 1.5, 2), (0, 1.6, 0, .8), (1.7, 0, .5, 0), (2, .4, 2, 1.2), (.7, .7, 1.3, 1.3)],
    [(0, 0, .7, 2), (.8, 0, 1.5, 2), (1.6, 0, 2, 1.1), (1.8, 1.7, 2, 2)],
    [(0, 2, 2, 1.4), (0, 1.1, 2, .5), (0, 1.1, 0, 0), (2, 2, 2, 1.4), (.9, 0, 1.6, 0)],
    [(0, 0, .8, .6), (.8, .6, 0, 2), (1.4, 2, 1.4, .9), (2, 1.2, 2, 0)],
    [(0, 1, 0, 1.9), (.2, .5, 1.3, 0), (.7, 2, 1.8, 1.5), (2, 1.1, 2, .1), (.6, 1.2, 1.4, .8)],
    [(0, .8, 1, 2), (1, 0, 2, 1.2), (0, 0, 0, .3), (2, 2, 2, 1.7), (.8, 1.1, 1.2, .9)],
    [(0, 2, .7, 1.7), (1.3, 2, 2, 1.7), (0, 1.2, 2, .7), (.3, 0, .3, .6), (1.7, 0, 1.1, .2)],
    [(0, 1.2, .8, 2), (1.3, 2, 2, 1.5), (0, 0, 0, .5), (.6, .2, 1.6, 1.1), (1.5, 0, 2, 0)],
]
def glyph(u, v, z, w, h, k, col=PINK, r=.45, e=.34):  # a sign of no tongue, chosen by k
    for i, (a, b, c, d) in enumerate(SIGNS[k % len(SIGNS)]):
        dv = i*.04  # no two strokes in one plane
        neon([(u-w/2+a*w/2, v+dv, z-h/2+b*h/2), (u-w/2+c*w/2, v+dv, z-h/2+d*h/2)], col, r, e, 4)

def stripes(u0, u1, z0, z1, v, pitch=3.2, col=AMBER):  # hazard stripes, slanted, on a black plate
    bx(u0, u1, v-.5, v, z0, z1, BLK)
    h = z1-z0; x = u0-h
    while x < u1:
        poly = [(x, z0), (x+pitch/2, z0), (x+pitch/2+h, z1), (x+h, z1)]
        P = clip(clip(poly, u0, 1), u1, -1)
        if len(P) > 2: prism('smooth', P, v-.05, v+.2, 0, col, .03)
        x += pitch
def clip(P, at_u, side):  # the part of a (u, z) polygon on one side of u = at_u
    o = []
    for i, a in enumerate(P):
        b = P[(i+1) % len(P)]; da = (a[0]-at_u)*side; db = (b[0]-at_u)*side
        if da >= 0: o.append(a)
        if da*db < 0: t = da/(da-db); o.append((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t))
    return o
