# Vault 111's parts, shared by its scripts: the colours, the screens, rivets, hazard stripes, cogs, numerals.
# A retro atomic age shelter, original designs. Painted faces are `smooth` with lifted albedos; `metal` for trims.
from kit import *

STEEL, PALE, DARK, BLK = '#7c8794', '#a9b2bd', '#4a525c', '#23262c'
CHROME, YELLOW, AMBER, BLUE, NAVY = '#c4cad2', '#e8b62c', '#ffc85a', '#2e62ae', '#1d3c72'
CREAM, RED, GREEN, LEATHER, BROWN = '#d6cda2', '#b8242c', '#5aff7a', '#5a3a26', '#7a5034'
PAPER, OLIVE, GLASS = '#e2dab2', '#6c7052', '#0a2a12'

def bx(u0, u1, v0, v1, z0, z1, col=STEEL, mat='smooth', b=0): box(mat, u0, u1, v0, v1, z0, z1, col, b, jit=.04)
def lit(u0, u1, v0, v1, z0, z1, col=GREEN, e=.4, b=0):
    with ext(e=e): box('smooth', u0, u1, v0, v1, z0, z1, col, b, jit=.02)
def rect(u0, u1, z0, z1): return [(u0, z0), (u1, z0), (u1, z1), (u0, z1), (u0, z0)]
def circle(u, z, r, n=16): return [(u+r*math.cos(2*math.pi*k/n), z+r*math.sin(2*math.pi*k/n)) for k in range(n+1)]
def disc(u, v, z, r, d, col=CHROME, mat='metal', n=12, b=.2): cyl(mat, (u, v, z), r, d, n, b, col, 'v')  # facing south
def rivets(pts, v, col=CHROME, r=.45):  # studs proud of a face at v
    for u, z in pts: lathe('metal', [(r, -.2), (r*.8, .25), (r*.35, .45)], 6, (u, v, z), col, 'v', jit=.05)

def screen(u0, u1, z0, z1, v, k=0, col=GREEN, rim=1.0, frame=BLK):  # a flat tube facing south in its bezel
    ring('smooth', rect(u0-rim, u1+rim, z0-rim, z1+rim), rect(u0, u1, z0, z1), v-1.1, v+.45, frame)
    bx(u0-.2, u1+.2, v-1, v-.35, z0-.2, z1+.2, GLASS)
    quad('screen', [(u0, v, z0), (u1, v, z0), (u1, v, z1), (u0, v, z1)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), col)

def clip(P, at_u, side):
    o = []
    for i, a in enumerate(P):
        b = P[(i+1) % len(P)]; da = (a[0]-at_u)*side; db = (b[0]-at_u)*side
        if da >= 0: o.append(a)
        if da*db < 0: t = da/(da-db); o.append((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t))
    return o
def stripes(u0, u1, z0, z1, v, pitch=4, col=YELLOW):  # hazard stripes on a black plate facing south
    bx(u0, u1, v-.5, v, z0, z1, BLK)
    h = z1-z0; x = u0-h
    while x < u1:
        P = clip(clip([(x, z0), (x+pitch/2, z0), (x+pitch/2+h, z1), (x+h, z1)], u0, 1), u1, -1)
        if len(P) > 2: prism('smooth', P, v-.05, v+.2, 0, col, .03)
        x += pitch

def cog(u, v, z, r, teeth=12, d=1.2, col=YELLOW, mat='metal', hole=.62, t=.18):  # a cog ring facing south, its eye open
    O = [(u+x, z+y) for x, y in gear(r, teeth, t)]; O.append(O[0]); n = len(O)-1
    I = [(u+r*hole*(x-u)/math.hypot(x-u, y-z), z+r*hole*(y-z)/math.hypot(x-u, y-z)) for x, y in O]
    ring(mat, O, I, v, v+d, col)

DIGITS = {'1': [[(-.5, .45), (0, 1), (0, -1)]], '0': [[(-.6, -1), (-.6, 1), (.6, 1), (.6, -1), (-.6, -1)]]}
def numerals(s, u, v, z, h, col=YELLOW, w=.22):  # plain stencil figures, their strokes flat bars proud of v
    r = h/2; du = h*.62
    for i, c in enumerate(s):
        x = u + (i-(len(s)-1)/2)*du
        for k, line in enumerate(DIGITS[c]):
            for j, ((a, b), (c2, d)) in enumerate(zip(line, line[1:])):
                p = (x+a*r*.6, z+b*r); q = (x+c2*r*.6, z+d*r); t = math.atan2(q[1]-p[1], q[0]-p[0]); L = math.dist(p, q); vv = v + .02*j
                with at(tr((p[0]+q[0])/2, vv, (p[1]+q[1])/2), rot('y', -t)): box('smooth', -L/2-h*w/2, L/2+h*w/2, 0, .3, -h*w/2, h*w/2, col, 0, jit=0)

def keyboard(u0, u1, v0, v1, z, nu=12, nv=4, case=CREAM, key='#3a3e44'):
    bx(u0, u1, v0, v1, z, z+1, case, b=.3)
    du = (u1-u0-1.4)/nu; dv = (v1-v0-1)/nv
    for j in range(nv):
        for i in range(nu):
            if j == nv-1 and 2 < i < nu-3: continue
            a = u0+.7+du*i; b = v0+.5+dv*j; bx(a+.12, a+du-.12, b+.12, b+dv-.12, z+1, z+1.7, RED if (i, j) == (nu-1, 0) else key)
    bx(u0+.7+du*3, u0+.7+du*(nu-3), v0+.5+dv*(nv-1)+.12, v0+.5+dv*nv-.12, z+1, z+1.6, key)
