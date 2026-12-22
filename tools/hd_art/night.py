# Ordo Malleus's own pieces, original designs: the vigil's warding altar-engine, its reliquary console, its samovar and
# the fortress-monastery beyond its glass. Each stands in the box of the piece it takes the place of (ui/hd/look.js `models`).
# SILVER and SILVER on metal show as the world's silver, RED as its slate blue, a warm glow as its violet witch-fire.
from kit import *
from furniture import BONE, RED, INK, GREEN, PAPER
SLATE, DEEP, STONE, ASH = '#56607a', '#262c40', '#9298ae', '#6a7086'
SILVER = '#dfe6f6'  # polished, the world's brightest matter
WARD, FIRE = '#b49cff', '#ff8a3a'  # the ward's own light; the censers' (the world turns it violet)

def box(mat, u0, u1, v0, v1, z0, z1, col='#ffffff', bev=0):  # only a broad front is worth its bevel's triangles
    cube(mat, ((u0+u1)/2, (v0+v1)/2, (z0+z1)/2), (u1-u0, v1-v0, z1-z0), bev if (u1-u0)*(z1-z0) > 140 else 0, col)
def face(mat, u0, u1, v, z0, z1, col):  # a stroke laid on a face: its front alone
    quad(mat, [(u0, v, z0), (u1, v, z0), (u1, v, z1), (u0, v, z1)], col=col)
def circle(u, z, r, n=24): return [(u+r*math.cos(2*math.pi*j/n), z+r*math.sin(2*math.pi*j/n)) for j in range(n+1)]
def hoop(u, z, r0, r1, v0, v1, col=SILVER, n=24, mat='metal'): ring(mat, circle(u, z, r1, n), circle(u, z, r0, n), v0, v1, col)
def mould(pts, r, v, col=SILVER):  # a square moulding run along a (u, z) line
    sweep('metal', [(u, v, z) for u, z in pts], [(-r, -r), (r, -r), (r, r), (-r, r)], (0, 1, 0), col)
def wax(u, v, z, l, k=1):  # a purity seal: its two strips, its blue wax
    for s, q in ((-.55, .95), (.55, .75)):
        with at(tr(u+s*k, v, z), rot('y', s*.22)): quad('parch', [(-.6*k, .12, -l*q), (.6*k, .12, -l*q), (.6*k, .05, 0), (-.6*k, .05, 0)], ((.52, .1), (.62, .1), (.62, .45), (.52, .45)), PAPER, True)
    prism('smooth', circle(u, z, 1.15*k, 8)[:-1], v+.1, v+.8, 0, RED)
def pane(cx, w, z0, zs, v, k, n=6):  # a pointed screen
    P = arch(w, z0, zs, n, cx)[::-1]; top = zs+w*math.sin(math.pi/3)
    add('screen', [(u, -v, z) for u, z in P], [tuple(range(len(P)))], [(k+.001+.998*(u-cx+w/2)/w, (z-z0)/(top-z0)) for u, z in P], GREEN, 0)
def lancet(cx, wo, wi, z0, zs, v0, v1, col=SILVER, n=4, sill=2.2):  # a pointed frame on its sill
    ring('metal', arch(wo, z0-sill, zs, n, cx), arch(wi, z0, zs, n, cx), v0, v1, col); box('metal', cx-wo/2-.5, cx+wo/2+.5, v0+.1, v1+.5, z0-sill-.2, z0+.1, col)
def chain(a, b, v0, v1, sag):  # links, one flat, one on edge
    P = lambda t: (a[0]+(b[0]-a[0])*t, v0+(v1-v0)*t, a[1]+(b[1]-a[1])*t-sag*4*t*(1-t)); n = max(4, int(math.dist(a, b)/2.9))
    for i in range(n):
        p, q = P(i/n), P((i+1)/n); d = math.hypot(q[0]-p[0], q[2]-p[2])
        with at(tr(*[(x+y)/2 for x, y in zip(p, q)]), rot('y', -math.atan2(q[2]-p[2], q[0]-p[0]))):
            w, h = (.3, .75) if i % 2 else (.75, .3); box('metal', -d*.72, d*.72, -w, w, -h, h, SILVER, 0)
def pipe(u, v, z0, z1, r, seg=5):  # an organ pipe: its foot, its mouth, its lip
    m = z0+min(7, (z1-z0)*.3); lathe('metal', [(r*.35, 0), (r, m-z0), (r, z1-z0-.6), (r*1.18, z1-z0)], seg, (u, v, z0), SILVER)
    face('metal', u-r*.55, u+r*.55, v+r*1.04, m-.5, m+.6, INK)
def hammer(u, v, z, a, s=1):  # the vigil's device: a war hammer, leant by a
    with at(tr(u, v, z), rot('y', a), sc(s)):
        box('metal', -.75, .75, -.7, .7, -7.6, 5, SILVER); box('metal', -1.1, 1.1, -1.1, 1.1, -8.8, -7.2, SILVER, .4)
        box('metal', -3.6, 3.6, -1.5, 1.5, 3, 7.2, SILVER, .55)
        for x in (-2.5, 2.5): box('metal', x-.45, x+.45, -1.75, 1.75, 2.75, 7.45, SILVER, 0)
        lathe('metal', [(1.1, 0), (.1, 2.4)], 4, (0, 0, 7.1), SILVER)
def crest(u, v, z, s=1):
    hammer(u, v, z, .92, s); hammer(u, v+.6*s, z, -.92, s)
    cyl('metal', (u, v+1.8*s, z), 2.2*s, 1.4*s, 8, .3, SILVER, 'v')
    with ext(e=.2): lathe('smooth', [(.9*s, 0), (.6*s, .5*s), (.1, .8*s)], 6, (u, v+2.4*s, z), WARD, 'v')
def rune(k):  # strokes of no tongue
    S = ((-.9, -.5, -1.1, 1.1), (-.5, .9, .65, 1.1), (-.5, .7, -.2, .2), (-.5, .9, -1.1, -.65), (.5, .9, -1.1, .1), (.5, .9, -.1, 1.1))  # a stem and two of these
    for i in (0, 1+(k*3+2) % 5):
        x0, x1, z0, z1 = S[i]; face('smooth', x0, x1, .35, z0, z1, WARD)
def ward(u, z, v, r=15):  # the hexagrammic ward: two hoops, twelve spokes and their runes, two triangles crossed
    cyl('metal', (u, v-2.6, z), r, 5, 20, .4, DEEP, 'v')
    hoop(u, z, r*.85, r*1.05, v-.6, v+2, n=20); hoop(u, z, r*.6, r*.67, v-.5, v+1.4, SILVER, 16)
    for j in range(12):
        a = math.pi*(j+.5)/6
        with at(tr(u, v+.2, z), rot('y', -a)): face('metal', r*.65, r*.87, 1.1, -.4, .4, SILVER)
        with ext(e=.16), at(tr(u+r*.76*math.cos(a-math.pi/12), v+.3, z+r*.76*math.sin(a-math.pi/12))): rune(j)
    for j, s in enumerate((0, math.pi)):  # two triangles crossed, their points east and west
        T = lambda q: [(u+q*math.cos(s+i*2*math.pi/3), z+q*math.sin(s+i*2*math.pi/3)) for i in range(4)]
        with ext(e=.11): ring('smooth', T(r*.62), T(r*.5), v-.4, v+1+j*.3, WARD)
    for j in range(6):
        a = math.pi*j/3
        with ext(e=.2), at(tr(u+r*.57*math.cos(a), v+1.7, z+r*.57*math.sin(a)), rot('y', math.pi/4)): face('smooth', -.8, .8, 0, -.8, .8, WARD)
    with ext(e=.13): quad('smooth', [(u, v+1.8, z-r*.58), (u+.8, v+1.8, z), (u, v+1.8, z+r*.58), (u-.8, v+1.8, z)], col=WARD)  # the blade through it
    lathe('metal', [(r*.2, 0), (r*.2, 1), (r*.14, 1.8)], 7, (u, v+.4, z), SILVER, 'v')
    with ext(e=.22): lathe('smooth', [(r*.12, 0), (r*.09, .9), (.1, 1.4)], 6, (u, v+2.1, z), WARD, 'v')
    for j in range(6):
        a = math.pi*j/3+math.pi/2
        with at(tr(u+r*.95*math.cos(a), v+2.3, z+r*.95*math.sin(a)), rot('y', math.pi/4)): face('metal', -.7, .7, 0, -.7, .7, SILVER)

def censer(cx, v):  # a warded grille, its coals behind
    with ext(e=.22): add('smooth', [(u, -v, z) for u, z in arch(15, 8, 11, 4, cx)[::-1]], [tuple(range(13))], [(.1, .1)]*13, FIRE, 0)
    lancet(cx, 18.6, 14.6, 8, 11, v-.5, v+1.5, SILVER, 3, 1.8)
    for x, top in ((-4.6, 19.4), (-1.55, 22.6), (1.55, 22.6), (4.6, 19.4)): face('metal', cx+x-.55, cx+x+.55, v+.9, 8, top, DEEP)
    box('metal', cx-7.4, cx+7.4, v+.4, v+1.2, 13.4, 14.6, SILVER, 0)

def candle_(u, v, z, h):  # a slim witch-candle, its flame
    lathe('smooth', [(.85, 0), (.62, .5), (.6, h), (.2, h-.2)], 6, (u, v, z), BONE)
    with ext(e=1): lathe('smooth', [(.15, 0), (.6, .9), (.34, 2.2), (.03, 3.6)], 5, (u, v, z+h), '#ffc06a', jit=0)

def engine():  # 164 x 24 x 98: the altar, four pointed glasses, the ward and the hammers over them, the pipes at the flanks
    box('stone', 0, 164, 0, 22, 0, 2.8, ASH, .6); box('stone', 1.6, 162.4, 0, 19.6, 2.8, 5.2, STONE, .5)
    box('stone', 8, 156, 0, 14.6, 5.2, 27, ASH, .7)
    for u in (22, 62, 102, 142): censer(u, 14.9)
    for u in (42, 82, 122):  # piers between the censers, each with its sunk plate
        box('stone', u-4.4, u+4.4, 12, 17, 5.2, 26.6, STONE, .6); box('metal', u-2.6, u+2.6, 16.8, 17.5, 9, 22.6, DEEP, 0)
        with at(tr(u, 17.5, 15.8), rot('y', math.pi/4)): box('metal', -1.7, 1.7, -.2, .8, -1.7, 1.7, SILVER, .35)
    box('stone', 6, 158, 0, 18.6, 27, 29.6, STONE, .7); box('metal', 6, 158, 18.2, 19.4, 27.5, 28.9, SILVER, 0)  # the altar slab
    # the reliquary: a gabled front
    gab = [(45, 29.4), (119, 29.4), (119, 64), (82, 94), (45, 64)]
    prism('metal', gab, 1, 10.6, .5, SLATE); mould([(45.4, 29.6), (45.4, 64), (82, 93.6), (118.6, 64), (118.6, 29.6)], 1.3, 11.2)
    for i in (1, 2, 3):  # crockets up each rake
        for s in (-1, 1): u = 82+s*37*(1-i/4); z = 64+29.6*i/4; lathe('metal', [(.9, 0), (1.5, 1.2), (.15, 3.4)], 5, (u+s*.7, 11.2, z+.6), SILVER)
    for s in (-1, 1):  # the outer bays, a cornice over each and the pipes on it
        c = 82+s*60
        box('metal', c-16, c+16, 1, 10.6, 29.4, 72, SLATE, .6); box('metal', c-16.8, c+16.8, 1, 13.4, 72, 74.6, SILVER, .5)
        for j, h in enumerate((81, 85, 90, 94, 88, 83)): pipe(c+s*(j-2.5)*4.9, 7.6, 74.4, h, 2.05)
        box('metal', c-15, c+15, 8.6, 10.4, 76.2, 77.8, DEEP, 0)  # the rail that holds them
        for j, (du, h) in enumerate(((17.6, 72), (19.9, 62))): pipe(c+s*du, 10.4-j*.4+j*3, 5, h, 1.6 if j else 1.9)
        pipe(c+s*19.7, 5, 5, 88, 1.9)
        for z in (31, 54): box('metal', c+s*16-.2 if s > 0 else c-21.4, c+21.4 if s > 0 else c+s*16+.2, 3.6, 7.4, z, z+1.6, DEEP, .2)
    for i, u in enumerate((22, 62, 102, 142)):  # the glasses
        v = 11.4; pane(u, 20, 35, 47, v, i); lancet(u, 26.4, 20, 35, 47, v-1.2, v+1.6)
        lathe('metal', [(.9, 0), (1.5, 1.2), (.1, 3.6)], 4, (u, 12, 66.4 if i in (1, 2) else 67), SILVER)
    for s in (-1, 1):  # the buttresses between, chained to the ward
        u = 82+s*40
        box('stone', u-2.9, u+2.9, 1, 16.4, 29.4, 48, STONE, .5); box('stone', u-2.3, u+2.3, 1, 14.6, 48, 66, STONE, .5); box('metal', u-3.3, u+3.3, 1, 16.9, 47.4, 49, SILVER, 0); box('metal', u-2.9, u+2.9, 1, 15.4, 65.6, 67.6, SILVER, 0)
        lathe('metal', [(3, 0), (1.6, 3), (.3, 12)], 4, (u, 12.6, 67.4), SLATE); lathe('metal', [(.5, 0), (1.2, 1), (.1, 2.6)], 6, (u, 12.6, 78.8), SILVER)
        chain((u-s*1.6, 67), (82+s*15, 72), 15.8, 14.6, 5.5)
        wax(u, 16.6, 45.6, 9, 1.25); wax(82+s*56, 13.7, 72.6, 7, 1.1)
    ward(82, 71, 14.2)
    box('metal', 77.6, 86.4, 10, 11.6, 31, 55, DEEP, .3)  # the litany plate between the glasses
    for k, z in enumerate((50, 44.5, 39)):
        with ext(e=.12), at(tr(82, 11.9, z), sc(1.5)): rune(k*2+1)
    wax(82, 12.6, 55.4, 6, 1.1)
    crest(82, 14.4, 91, 1)
    with at(tr(82, 15.2, 29.6)):  # the rune keys, raked
        with at(rot('x', -.22)):
            box('metal', -17, 17, -3, 3.4, 0, 1.3, DEEP, .3)
            for i in range(12):
                for j in range(2): box('smooth', -15.6+i*2.65, -13.9+i*2.65, -2.2+j*2.6, -.3+j*2.6, 1.2, 1.9, BONE if (i*5+j) % 7 else '#7c74b0', 0)
    box('cloth', 74, 90, 19.4, 19.9, 19.5, 28.6, RED, .15); box('cloth', 74, 90, 18.6, 19.9, 29.4, 29.9, RED, .1); box('metal', 73.8, 90.2, 19.5, 20.2, 19, 20.2, SILVER, .15)  # the altar cloth
    hammer(82, 20.6, 24.2, .8, .42); hammer(82, 20.9, 24.2, -.8, .42)
    for u, h in ((38, 7.5), (48.5, 5), (115.5, 5), (126, 7.5)):  # the witch-candles
        lathe('metal', [(1.7, 0), (.5, .9), (1.6, 2.2)], 5, (u, 16.8, 29.5), SILVER); candle_(u, 16.8, 31.4, h)

def engine_far():  # the same from across the hall: its masses, its glasses, its ward, its fires
    box('stone', 0, 164, 0, 22, 0, 5, ASH, 0); box('stone', 8, 156, 0, 15, 5, 27, ASH, 0); box('stone', 6, 158, 0, 18.6, 27, 29.6, STONE, 0)
    for u in (22, 62, 102, 142):
        with ext(e=.13): prism('smooth', arch(15, 8, 11, 2, u), 15, 15.4, 0, FIRE)
        for x in (-3.2, 3.2): face('metal', u+x-.9, u+x+.9, 15.8, 7.6, 21.5, DEEP)
        box('metal', u-8.4, u+8.4, 14.8, 16.2, 5.2, 7.6, SILVER)
    for u in (42, 82, 122): box('stone', u-4.4, u+4.4, 12, 17, 5, 27, STONE, 0)
    gab = [(45, 29.4), (119, 29.4), (119, 64), (82, 94), (45, 64)]
    prism('metal', gab, 1, 10.6, 0, SLATE); box('metal', 77.6, 86.4, 10, 11.6, 31, 55, DEEP); mould([(45.4, 29.6), (45.4, 64), (82, 93.6), (118.6, 64), (118.6, 29.6)], 1.4, 11.2)
    for s in (-1, 1):
        c = 82+s*60
        box('metal', c-16, c+16, 1, 10.6, 29.4, 72, SLATE, 0); box('metal', c-16.8, c+16.8, 1, 13.4, 72, 74.6, SILVER, 0)
        for j, h in enumerate((81, 85, 90, 94, 88, 83)): box('metal', c+s*(j-2.5)*4.9-1.8, c+s*(j-2.5)*4.9+1.8, 6, 9.4, 74.4, h, SILVER)
        for du, v, h in ((17.6, 10.4, 72), (19.7, 5, 88), (19.9, 13, 62)): box('metal', c+s*du-1.4, c+s*du+1.4, v-1.4, v+1.4, 5, h, SILVER)
        u = 82+s*40; box('stone', u-2.9, u+2.9, 1, 16, 29.4, 66, STONE, 0); lathe('metal', [(3, 0), (.3, 13)], 4, (u, 12.6, 66), SILVER)
    for i, u in enumerate((22, 62, 102, 142)): pane(u, 20, 35, 47, 11.4, i, 2); ring('metal', arch(27, 33, 47, 2, u), arch(20, 35, 47, 2, u), 10.2, 13, SILVER); box('metal', u-13.5, u+13.5, 10.3, 13.4, 32.6, 35.1, SILVER, 0)
    cyl('metal', (82, 11.6, 71), 15, 5, 16, 0, DEEP, 'v'); hoop(82, 71, 12.7, 15.7, 13.6, 16.2, SILVER, 16); hoop(82, 71, 9, 10.2, 13.8, 15.4, SILVER, 12)
    for j, s in enumerate((0, math.pi)):
        T = lambda q: [(82+q*math.cos(s+i*2*math.pi/3), 71+q*math.sin(s+i*2*math.pi/3)) for i in range(4)]
        with ext(e=.14): ring('smooth', T(9.6), T(6.4), 13.8, 15+j*.3, WARD)
    with ext(e=.2): cyl('smooth', (82, 15.4, 71), 2.6, 2, 8, 0, WARD, 'v')
    for a in (.92, -.92):
        with at(tr(82, 14.6+a*.6, 91), rot('y', a)): box('metal', -.8, .8, -.8, .8, -7.6, 3, SILVER); box('metal', -3.4, 3.4, -1.4, 1.4, 2.8, 6.8, SILVER, 0)
    box('cloth', 74, 90, 19.4, 19.9, 19.5, 28.6, RED, 0)
    for u, h in ((38, 7.5), (48.5, 5), (115.5, 5), (126, 7.5)):
        box('smooth', u-.7, u+.7, 16.1, 17.5, 29.4, 31+h, BONE)
        with ext(e=1): box('smooth', u-.6, u+.6, 16.2, 17.4, 31+h, 34+h, '#ffc06a')

MODELS = {'COGITATOR night': (engine, (5800, 1800), (0, 164, 0, 24, 0, 98))}  # build.py's
FAR = {'COGITATOR night': engine_far}
