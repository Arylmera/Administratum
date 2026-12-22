# Ordo Malleus's own pieces, original designs: the vigil's warding altar-engine, its reliquary console, its samovar and
# the fortress-monastery beyond its glass. Each stands in the box of the piece it takes the place of (ui/hd/look.js `models`).
# The silver is its own, on metal; RED as its slate blue, a warm glow as its violet witch-fire.
from kit import *
from furniture import BONE, RED, INK, GREEN, PAPER
SLATE, DEEP, STONE, ASH = '#8a95b4', '#262c40', '#9298ae', '#6a7086'
SILVER = '#f6f9ff'  # polished, the world's brightest matter
WARD, FIRE = '#b49cff', '#ff8a3a'  # the ward's own light; the censers' (the world turns it violet)

def box(mat, u0, u1, v0, v1, z0, z1, col='#ffffff', bev=0):  # only a broad front is worth its bevel's triangles
    cube(mat, ((u0+u1)/2, (v0+v1)/2, (z0+z1)/2), (u1-u0, v1-v0, z1-z0), bev if (u1-u0)*(z1-z0) > 140 else 0, col)
def face(mat, u0, u1, v, z0, z1, col):  # a stroke laid on a face: its front alone
    quad(mat, [(u0, v, z0), (u1, v, z0), (u1, v, z1), (u0, v, z1)], col=col)
def circle(u, z, r, n=24): return [(u+r*math.cos(2*math.pi*j/n), z+r*math.sin(2*math.pi*j/n)) for j in range(n+1)]
def hoop(u, z, r0, r1, v0, v1, col=SILVER, n=24, mat='metal'): ring(mat, circle(u, z, r1, n), circle(u, z, r0, n), v0, v1, col)
def roll(w, d): return [(-w, -d), (w, -d), (w, d*.1), (w*.5, d), (-w*.5, d), (-w, d*.1)]  # a rounded section
def mould(pts, r, v, col=SILVER, closed=False):  # a moulding run along a (u, z) line
    sweep('metal', [(u, v, z) for u, z in pts], roll(r, r), (0, 1, 0), col, closed=closed, jit=.03)
def bar(u0, u1, v0, v1, z0, z1, b=.7, col=SILVER): cube('metal', ((u0+u1)/2, (v0+v1)/2, (z0+z1)/2), (u1-u0, v1-v0, z1-z0), b, col, .03)  # chamfered silver
def wax(u, v, z, l, k=1):  # a purity seal: its two strips, its blue wax
    for s, q in ((-.55, .95), (.55, .75)):
        with at(tr(u+s*k, v, z), rot('y', s*.22)): quad('parch', [(-.6*k, .12, -l*q), (.6*k, .12, -l*q), (.6*k, .05, 0), (-.6*k, .05, 0)], ((.52, .1), (.62, .1), (.62, .45), (.52, .45)), PAPER, True)
    prism('smooth', circle(u, z, 1.15*k, 8)[:-1], v+.1, v+.8, 0, RED)
def pane(cx, w, z0, zs, v, k, n=6):  # a pointed screen
    P = arch(w, z0, zs, n, cx)[::-1]; top = zs+w*math.sin(math.pi/3)
    add('screen', [(u, -v, z) for u, z in P], [tuple(range(len(P)))], [(k+.001+.998*(u-cx+w/2)/w, (z-z0)/(top-z0)) for u, z in P], GREEN, 0)
def lancet(cx, wo, wi, z0, zs, v0, v1, col=SILVER, n=4, sill=2.2, b=None):  # a pointed frame on its sill
    P = arch((wo+wi)/2, z0-sill/2, zs, n, cx); mould([P[0], *P[3:-3], P[-1]], (wo-wi)/4, (v0+v1)/2, col); bar(cx-wo/2-.5, cx+wo/2+.5, v0+.1, v1+.5, z0-sill-.2, z0+.1, min(.6, sill*.3) if b is None else b, col)
def chain(a, b, v0, v1, sag):  # links, one flat, one on edge
    P = lambda t: (a[0]+(b[0]-a[0])*t, v0+(v1-v0)*t, a[1]+(b[1]-a[1])*t-sag*4*t*(1-t)); n = max(4, int(math.dist(a, b)/2.9))
    for i in range(n):
        p, q = P(i/n), P((i+1)/n); d = math.hypot(q[0]-p[0], q[2]-p[2])
        with at(tr(*[(x+y)/2 for x, y in zip(p, q)]), rot('y', -math.atan2(q[2]-p[2], q[0]-p[0]))):
            w, h = (.3, .75) if i % 2 else (.75, .3); face('metal', -d*.72, d*.72, w, -h, h, SILVER); quad('metal', [(-d*.72, w, h), (d*.72, w, h), (d*.72, -w, h), (-d*.72, -w, h)], col=SILVER)
def pipe(u, v, z0, z1, r, seg=6):  # an organ pipe: its foot, its mouth, its lip
    m = z0+min(7, (z1-z0)*.3); lathe('metal', [(r*.35, 0), (r, m-z0), (r, z1-z0-.6), (r*1.18, z1-z0)], seg, (u, v, z0), SILVER)
    add('smooth', [(u+x*r, -(v+r*1.04), z) for x, z in ((.3, m-.4), (.3, m+.25), (0, m+.7), (-.3, m+.25), (-.3, m-.4))], [(0, 1, 2, 3, 4)], [(.1, .1)]*5, INK, 0)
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
def rays(u, z, v, r0, r1, w, e):  # seven short rays, the first upward
    for i in range(7):
        a = math.pi/2+2*math.pi*i/7; c, n = math.cos(a), math.sin(a)
        with ext(e=e): quad('smooth', [(u+c*q+n*h, v, z+n*q-c*h) for q, h in ((r0, w), (r1, w*.5), (r1, -w*.5), (r0, -w))], col=WARD)
def upright(u, z, v, r):  # the vigil's hammer, standing: its pommel, its haft, its banded head
    bar(u-r*.075, u+r*.075, v, v+1, z-r*.45, z+r*.16, r*.03)
    bar(u-r*.14, u+r*.14, v, v+1.2, z-r*.52, z-r*.41, 0)
    bar(u-r*.3, u+r*.3, v-.1, v+1.5, z+r*.13, z+r*.4, r*.07)
    for s in (-1, 1): bar(u+s*r*.19-r*.04, u+s*r*.19+r*.04, v, v+1.75, z+r*.11, z+r*.42, 0)
def ward(u, z, v, r=15):  # the vigil's ward: rings within rings, seven rays between seven runes, the hammer upright at the heart
    prism('metal', circle(u, z, r, 16)[:-1], v-5.1, v-.1, 0, DEEP)
    mould(circle(u, z, r*.95, 18)[:-1], r*.1, v+.7, closed=True); mould(circle(u, z, r*.63, 14)[:-1], r*.045, v+.6, closed=True)
    with ext(e=.13): hoop(u, z, r*.49, r*.53, v-.5, v+.5, WARD, 14, 'smooth')
    rays(u, z, v+.5, r*.67, r*.86, r*.065, .22)
    for j in range(7):
        a = math.pi/2+2*math.pi*(j+.5)/7
        with ext(e=.16), at(tr(u+r*.76*math.cos(a), v+.3, z+r*.76*math.sin(a))): rune(j)
    upright(u, z, v+.9, r)
    with ext(e=.22): lathe('smooth', [(r*.065, 0), (r*.045, .5), (.1, .8)], 6, (u, v+2.3, z+r*.265), WARD, 'v')

def censer(cx, v):  # a warded grille, its coals behind
    with ext(e=.22): add('smooth', [(u, -v, z) for u, z in arch(15, 8, 11, 4, cx)[::-1]], [tuple(range(13))], [(.1, .1)]*13, FIRE, 0)
    lancet(cx, 18.6, 14.6, 8, 11, v-.5, v+1.5, SILVER, 2, 1.8, 0)
    for x, top in ((-4.6, 19.4), (-1.55, 22.6), (1.55, 22.6), (4.6, 19.4)): face('metal', cx+x-.55, cx+x+.55, v+.9, 8, top, DEEP)
    box('metal', cx-7.4, cx+7.4, v+.4, v+1.2, 13.4, 14.6, SILVER, 0)

def candle_(u, v, z, h):  # a slim witch-candle, its flame
    lathe('smooth', [(.85, 0), (.62, .5), (.6, h), (.2, h-.2)], 6, (u, v, z), BONE)
    flame_(u, v, z+h, 5)

def mallet_far(u, z, v, r):
    box('metal', u-r*.08, u+r*.08, v-.6, v, z-r*.48, z+r*.2, SILVER); box('metal', u-r*.3, u+r*.3, v-.8, v+.2, z+r*.13, z+r*.4, SILVER)
def flame_(u, v, z, seg):
    with ext(e=1): lathe('smooth', [(.15, 0), (.6, .9), (.34, 2.2), (.03, 3.6)], seg, (u, v, z), '#ffc06a', jit=0)

def engine():  # 164 x 24 x 98: the altar, four pointed glasses, the ward and the hammers over them, the pipes at the flanks
    box('stone', 0, 164, 0, 22, 0, 2.8, ASH, .6); box('stone', 1.6, 162.4, 0, 19.6, 2.8, 5.2, STONE, .5)
    box('stone', 8, 156, 0, 14.6, 5.2, 27, ASH, .7)
    for u in (22, 62, 102, 142): censer(u, 14.9)
    for u in (42, 82, 122):  # piers between the censers, each with its sunk plate
        box('stone', u-4.4, u+4.4, 12, 17, 5.2, 26.6, STONE, .6); box('metal', u-2.6, u+2.6, 16.8, 17.5, 9, 22.6, DEEP, 0)
        with at(tr(u, 17.5, 15.8), rot('y', math.pi/4)): box('metal', -1.7, 1.7, -.2, .8, -1.7, 1.7, SILVER, .35)
    box('stone', 6, 158, 0, 18.6, 27, 29.6, STONE, .7); bar(6, 158, 18.2, 19.4, 27.5, 28.9, .5)  # the altar slab
    # the reliquary: a gabled front
    gab = [(45, 29.4), (119, 29.4), (119, 64), (82, 94), (45, 64)]
    prism('stone', gab, 1, 10.6, .5, SLATE); mould([(45.4, 29.6), (45.4, 64), (82, 93.6), (118.6, 64), (118.6, 29.6)], 1.3, 11.2)
    for i in (1, 2, 3):  # crockets up each rake
        for s in (-1, 1): u = 82+s*37*(1-i/4); z = 64+29.6*i/4; lathe('metal', [(.9, 0), (1.5, 1.2), (.15, 3.4)], 4, (u+s*.7, 11.2, z+.6), SILVER)
    for s in (-1, 1):  # the outer bays, a cornice over each and the pipes on it
        c = 82+s*60
        box('stone', c-16, c+16, 1, 10.6, 29.4, 72, SLATE, .6); bar(c-16.8, c+16.8, 1, 13.4, 72, 74.6, .9)
        for j, h in enumerate((81, 85, 90, 94, 88, 83)): pipe(c+s*(j-2.5)*4.9, 7.6, 74.4, h, 2.05)
        box('metal', c-15, c+15, 8.6, 10.4, 76.2, 77.8, DEEP, 0)  # the rail that holds them
        for j, (du, h) in enumerate(((17.6, 72), (19.9, 62))): pipe(c+s*du, 10.4-j*.4+j*3, 5, h, 1.6 if j else 1.9)
        for z in (31, 54): box('metal', c+s*16-.2 if s > 0 else c-21.4, c+21.4 if s > 0 else c+s*16+.2, 3.6, 7.4, z, z+1.6, DEEP, 0)
    for i, u in enumerate((22, 62, 102, 142)):  # the glasses
        v = 11.4; pane(u, 20, 35, 47, v, i); lancet(u, 26.4, 20, 35, 47, v-1.2, v+1.6, b=0)
        lathe('metal', [(.9, 0), (1.5, 1.2), (.1, 3.6)], 4, (u, 12, 66.4 if i in (1, 2) else 67), SILVER)
    for s in (-1, 1):  # the buttresses between, chained to the ward
        u = 82+s*40
        box('stone', u-2.9, u+2.9, 1, 16.4, 29.4, 48, STONE, .5); box('stone', u-2.3, u+2.3, 1, 14.6, 48, 66, STONE, .5); bar(u-3.3, u+3.3, 1, 16.9, 47.4, 49, .5); bar(u-2.9, u+2.9, 1, 15.4, 65.6, 67.6, .6)
        lathe('metal', [(3, 0), (1.6, 3), (.3, 12)], 4, (u, 12.6, 67.4), SLATE); lathe('metal', [(.5, 0), (1.2, 1), (.1, 2.6)], 4, (u, 12.6, 78.8), SILVER)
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
                for j in range(2): u, v = -15.6+i*2.65, -2.2+j*2.6; quad('smooth', [(u, v+1.9, 1.5), (u+1.7, v+1.9, 1.5), (u+1.7, v, 1.5), (u, v, 1.5)], col=BONE if (i*5+j) % 7 else '#7c74b0')
    box('cloth', 74, 90, 19.4, 19.9, 19.5, 28.6, RED, .15); box('cloth', 74, 90, 18.6, 19.9, 29.4, 29.9, RED, .1); box('metal', 73.8, 90.2, 19.5, 20.2, 19, 20.2, SILVER, .15)  # the altar cloth
    upright(82, 23.8, 20.4, 6.6)
    for u, h in ((38, 7.5), (48.5, 5), (115.5, 5), (126, 7.5)):  # the witch-candles
        lathe('metal', [(1.7, 0), (.5, .9), (1.6, 2.2)], 3, (u, 16.8, 29.5), SILVER); candle_(u, 16.8, 31.4, h)

def engine_far():  # the same from across the hall: its masses, its glasses, its ward, its fires
    box('stone', 0, 164, 0, 22, 0, 5, ASH, 0); box('stone', 8, 156, 0, 15, 5, 27, ASH, 0); box('stone', 6, 158, 0, 18.6, 27, 29.6, STONE, 0)
    for u in (22, 62, 102, 142):
        with ext(e=.13): prism('smooth', arch(15, 8, 11, 2, u), 15, 15.4, 0, FIRE)
        for x in (-3.2, 3.2): face('metal', u+x-.9, u+x+.9, 15.8, 7.6, 21.5, DEEP)
        box('metal', u-8.4, u+8.4, 14.8, 16.2, 5.2, 7.6, SILVER)
    for u in (42, 82, 122): box('stone', u-4.4, u+4.4, 12, 17, 5, 27, STONE, 0)
    gab = [(45, 29.4), (119, 29.4), (119, 64), (82, 94), (45, 64)]
    prism('stone', gab, 1, 10.6, 0, SLATE); box('metal', 77.6, 86.4, 10, 11.6, 31, 55, DEEP); mould([(45.4, 29.6), (45.4, 64), (82, 93.6), (118.6, 64), (118.6, 29.6)], 1.4, 11.2)
    for s in (-1, 1):
        c = 82+s*60
        box('stone', c-16, c+16, 1, 10.6, 29.4, 72, SLATE, 0); box('metal', c-16.8, c+16.8, 1, 13.4, 72, 74.6, SILVER, 0)
        for j, h in enumerate((81, 85, 90, 94, 88, 83)): box('metal', c+s*(j-2.5)*4.9-1.8, c+s*(j-2.5)*4.9+1.8, 6, 9.4, 74.4, h, SILVER)
        for du, v, h in ((17.6, 10.4, 72), (19.7, 5, 88), (19.9, 13, 62)): box('metal', c+s*du-1.4, c+s*du+1.4, v-1.4, v+1.4, 5, h, SILVER)
        u = 82+s*40; box('stone', u-2.9, u+2.9, 1, 16, 29.4, 66, STONE, 0); lathe('metal', [(3, 0), (.3, 13)], 4, (u, 12.6, 66), SILVER)
    for i, u in enumerate((22, 62, 102, 142)): pane(u, 20, 35, 47, 11.4, i, 2); ring('metal', arch(27, 33, 47, 2, u), arch(20, 35, 47, 2, u), 10.2, 13, SILVER); box('metal', u-13.5, u+13.5, 10.3, 13.4, 32.6, 35.1, SILVER, 0)
    cyl('metal', (82, 11.6, 71), 15, 5, 16, 0, DEEP, 'v'); hoop(82, 71, 12.7, 15.7, 13.6, 16.2, SILVER, 14); hoop(82, 71, 8.8, 10.2, 13.8, 15.4, SILVER, 12)
    rays(82, 71, 14.4, 10.6, 12.8, 1, .2); mallet_far(82, 71, 14.8, 15)
    for a in (.92, -.92):
        with at(tr(82, 14.6+a*.6, 91), rot('y', a)): box('metal', -.8, .8, -.8, .8, -7.6, 3, SILVER); box('metal', -3.4, 3.4, -1.4, 1.4, 2.8, 6.8, SILVER, 0)
    box('cloth', 74, 90, 19.4, 19.9, 19.5, 28.6, RED, 0)
    for u, h in ((38, 7.5), (48.5, 5), (115.5, 5), (126, 7.5)):
        box('smooth', u-.7, u+.7, 16.1, 17.5, 29.4, 31+h, BONE)
        flame_(u, 16.8, 31+h, 4)

def sigil(u, z, v, r, n=16):  # the ward, small
    prism('metal', circle(u, z, r, n)[:-1], v-1, v, 0, DEEP); mould(circle(u, z, r*.96, n)[:-1], r*.12, v+.2, closed=True)
    rays(u, z, v+.35, r*.52, r*.8, r*.09, .2); mallet_far(u, z, v+.75, r*1.05)

def console():  # a room's computer: 32 x 10 x 24, a reliquary glass, a warded turret with its pipes beside it
    box('stone', 0, 32, 0, 9.4, 0, 1.8, ASH, .5)
    gab = [(3.6, 1.8), (22.4, 1.8), (22.4, 13), (13, 23.2), (3.6, 13)]
    prism('stone', gab, .4, 6.6, .3, SLATE); mould([(3.8, 2), (3.8, 13), (13, 23), (22.2, 13), (22.2, 2)], .55, 6.8)
    pane(13, 13, 7, 10, 7.3, 0, 8); lancet(13, 16.2, 13, 7, 10, 6.4, 8.2, SILVER, 6, 1.6)
    lathe('metal', [(.5, 0), (.85, .4), (.75, .9), (.08, 1.5)], 12, (13, 7.2, 22.9), SILVER)
    bar(3.4, 22.6, 6.4, 9.6, 3.4, 4.4, .35)  # the ledge of keys
    for i in range(9):
        for j in range(2): quad('smooth', [(4.6+i*1.9, 8.2-j*1.4+.9, 4.5), (6+i*1.9, 8.2-j*1.4+.9, 4.5), (6+i*1.9, 8.2-j*1.4, 4.5), (4.6+i*1.9, 8.2-j*1.4, 4.5)], col=BONE if (i*3+j) % 5 else '#7c74b0')
    box('stone', 23.4, 31.4, .4, 7.4, 1.8, 17, SLATE, .5); bar(22.9, 31.9, .3, 8.2, 16.6, 17.8, .45)
    sigil(27.4, 12.4, 7.9, 3.4, 20)
    for x, h in ((25, 21.4), (27.4, 23.8), (29.8, 20.2)): pipe(x, 4.4, 17.8, h, 1.05, 9)
    wax(27.4, 7.5, 7.8, 3.6, .7)
    pipe(1.8, 3, 1.8, 17, 1.1, 9)
    candle_(1.9, 7.2, 1.8, 6)

def samovar():  # the vigil's urn, 32 x 16 x 36: a silver samovar over its coals, warding bands, its chalices
    box('stone', 0, 32, 0, 15, 0, 1.8, ASH, .5)
    c = (10, 8)
    lathe('metal', [(6.6, 0), (5.9, 1.2), (5.9, 7), (6.5, 8.2), (3.6, 9.4)], 20, (*c, 1.8), SLATE)  # the firebox
    with ext(e=.3): add('smooth', [(u, -14.5, z) for u, z in arch(5.6, 3.2, 5.4, 6, 10)[::-1]], [tuple(range(17))], [(.1, .1)]*17, FIRE, 0)
    lancet(10, 7.8, 5.6, 3.2, 5.4, 13.8, 15, SILVER, 4, .9)
    for x in (-1.2, 1.2): face('metal', 10+x-.25, 10+x+.25, 14.9, 3.2, 9, DEEP)
    lathe('metal', [(3.4, 0), (3, .9), (5.6, 3), (6.6, 6.8), (6.3, 10.6), (4.9, 14.4), (2.6, 17.4), (1, 19)], 20, (*c, 11), SILVER)
    lathe('metal', [(.9, 0), (.8, .45), (1.5, .95), (1.95, 1.9), (1.85, 2.85), (1.25, 3.75), (.15, 4.4)], 9, (*c, 30), SILVER)  # its round finial
    lathe('metal', [(6.35, 0), (6.8, .45), (6.35, .9)], 20, (*c, 15.2), '#c2cbe4')
    with ext(e=.18): lathe('smooth', [(6.55, 0), (6.8, .35), (6.55, .7)], 20, (*c, 18.6), WARD)
    tube('metal', [(10, 13.4, 15), (10, 15, 14.8), (10, 15.4, 13.6), (10, 15.4, 12.4)], .5, 6, SILVER, n=2)  # the tap, its key
    bar(9.3, 10.7, 14.5, 15.3, 15.2, 16, 0)
    for s in (-1, 1): tube('metal', [(10+s*5.6, 8, 23), (10+s*7.9, 8, 22.7), (10+s*8.9, 8, 20.2), (10+s*8.1, 8, 17.7), (10+s*6.2, 8, 17)], .5, 5, SILVER, n=3)
    back = [(18.6, 1.8), (31.4, 1.8), (31.4, 24), (25, 33), (18.6, 24)]
    prism('stone', back, 0, 2, .3, SLATE); mould([(18.8, 2), (18.8, 24), (25, 32.8), (31.2, 24), (31.2, 2)], .55, 2.2)
    lathe('metal', [(.5, 0), (.9, .7), (.1, 1.9)], 5, (25, 1.6, 33), SILVER)
    sigil(25, 23, 2.7, 3.6); wax(25, 2.4, 19, 6, .9)
    bar(19, 31.6, 2, 12.6, 9, 10, .4)  # the shelf of chalices
    for x in (20.2, 30.4): box('metal', x-.6, x+.6, 2, 9, 1.8, 9, DEEP)
    for x, v in ((22.2, 9.4), (27.8, 7.4)):
        lathe('metal', [(1.5, 0), (.4, .6), (.4, 2.3), (1.8, 4.6)], 6, (x, v, 10), SILVER)
    lathe('smooth', [(1.8, 0), (2.8, 1.6), (2.7, 2.8), (.9, 4.6), (.8, 5.8), (1.2, 6.4)], 6, (25, 9, 1.8), '#4c5678')  # the oil's flask

PALE, SHADE, WARP, EDGE = '#a6acca', '#6a6f90', '#b4a0ff', '#8c96c4'
def keep(k):  # the fortress-monastery beyond the glass, at a fifth of its size (furniture.py tower); seen from above
    with at(np.diag([.2, .2, .2, 1.])): keep_(k)
def lit(x, z, w, h, d):  # a pointed window, pale violet
    P = [(x-w, z), (x+w, z), (x+w, z+h), (x, z+h+w*1.5), (x-w, z+h)]
    with ext(e=.24): add('smooth', [(u, -d, y) for u, y in P], [tuple(range(5))], [(.1, .1)]*5, WARP, 0)
def edges(a, z0, z1, w=5):  # the shaft's corners catch the warp's light
    for side in range(4):
        with at(rot('z', side*math.pi/2)):
            with ext(e=.09): face('smooth', -a, -a+w, a+.8, z0, z1, EDGE); face('smooth', a-w, a, a+.8, z0, z1, EDGE)
def band(a, z, h=12):  # a course of it
    for side in range(4):
        with at(rot('z', side*math.pi/2)):
            with ext(e=.09): face('smooth', -a, a, a+1.2, z, z+h, EDGE)
def stone(a, b, z0, z1, col=PALE, u=0, v=0): box('stone', u-a, u+a, v-b, v+b, z0, z1, col)
def spike(u, v, z, r, h, col=SHADE, seg=3): lathe('stone', [(r, 0), (r*.55, h*.3), (.6, h)], seg, (u, v, z), col)
def keep_(k):
    if k == 0:  # the hammer-headed keep
        stone(60, 60, 0, 150, SHADE); stone(44, 44, 150, 720); stone(52, 52, 720, 760, SHADE); stone(32, 32, 760, 900)
        for q in (-1, 1):
            for s in (-1, 1): stone(9, 9, 150, 600, SHADE, s*46, q*46); spike(s*46, q*46, 600, 12, 90)
        for side in range(4):
            with at(rot('z', side*math.pi/2)):
                for x in (-22, 0, 22):
                    for h in (220, 340, 460, 580, 660):
                        if R.random() < .62: lit(x, h+R.randrange(3)*14, 5, 28, 45)
        edges(44, 150, 720); band(52, 748); edges(32, 760, 900, 4)
        stone(92, 34, 900, 1040)  # the hammer's head
        for side in (0, 1):
            with at(rot('z', side*math.pi)):
                with ext(e=.09): face('smooth', -92, 92, 35, 1028, 1040, EDGE); face('smooth', -92, 92, 35, 900, 910, EDGE)
        for s in (-1, 1):
            stone(9, 41, 890, 1050, SHADE, s*98); stone(7, 37, 896, 1044, SHADE, s*52)
            stone(16, 26, 870, 900, SHADE, s*46)
        for side in (0, 1):
            with at(rot('z', side*math.pi)):
                hoop(0, 970, 30, 40, 33, 39, PALE, 12, 'stone')
                with ext(e=.18): hoop(0, 970, 12, 18, 33.5, 37, WARP, 8, 'smooth')
                for x in (-76, -68, 68, 76): lit(x, 945, 2.6, 34, 34.8)
        for x in (-78, -52, 52, 78): stone(8, 34, 1040, 1058, SHADE, x)
        stone(20, 20, 1040, 1076, SHADE); spike(0, 0, 1076, 20, 114, PALE)
    elif k == 1:  # the bell tower and its buttresses
        stone(52, 52, 0, 110, SHADE); stone(34, 34, 110, 730)
        for q in (-1, 1):
            for s in (-1, 1):
                for a, z0, z1 in ((13, 110, 400), (8, 400, 690)): stone(a, a, z0, z1, SHADE, s*(30+a*1.1), q*(30+a*1.1))
                spike(s*37.7, q*37.7, 690, 9, 90); stone(9, 9, 750, 910, PALE, s*31, q*31); spike(s*31, q*31, 930, 10, 100)
        stone(44, 44, 730, 750, SHADE); stone(44, 44, 910, 930, SHADE)
        edges(34, 110, 730); band(44, 734); band(44, 914)
        for side in range(4):
            with at(rot('z', side*math.pi/2)):
                ring('stone', arch(50, 750, 836, 2), arch(34, 750, 836, 2), 28, 36, SHADE)
                for h in (180, 280, 380, 480, 580, 650):
                    if R.random() < .72: lit(R.choice((-12, 0, 12)), h, 5, 30, 35)
        lathe('stone', [(20, 0), (14, 34), (5, 76)], 4, (0, 0, 790), '#c2c8dc'); stone(34, 4, 866, 878, SHADE)
        with at(rot('z', math.pi/4)): spike(0, 0, 930, 46, 230, PALE)
        spike(0, 0, 1140, 4, 50, SHADE)
    else:  # the needle and its ward rings
        lathe('stone', [(50, 0), (34, 130), (26, 150), (17, 690), (24, 716), (12, 740), (4, 1080), (.8, 1190)], 5, (0, 0, 0), PALE)
        for z, r, e in ((560, 52, 0), (850, 42, 0), (1000, 28, .12)):
            with ext(e=e): sweep('stone' if not e else 'smooth', [(r*math.cos(2*math.pi*i/10), r*math.sin(2*math.pi*i/10), z) for i in range(10)], [(-4, -5), (5, 0), (-4, 5)], (0, 0, 1), WARP if e else SHADE, closed=True)
            stone(r-2, 2.5, z-3, z+2, SHADE); stone(2.5, r-2, z-4, z+1, SHADE)
        for side in range(4):
            with at(rot('z', side*math.pi/2)):
                for i, h in enumerate((220, 340, 470)): lit(0, h+side*28, 4, 34, 27-i*3)
                with ext(e=.09): quad('smooth', [(-3, 28, 160), (3, 28, 160), (2, 20, 680), (-2, 20, 680)], col=EDGE)

def candle_far(u, v, z, h):
    face('smooth', u-.6, u+.6, v+.6, z, z+h, BONE)
    flame_(u, v, z+h, 5)

def emblem_far(u, z, v, r, n=8):  # the ward from across a room: its ring, its seven rays, its hammer
    prism('metal', circle(u, z, r, n)[:-1], v-.8, v, 0, DEEP); hoop(u, z, r*.82, r*1.08, v-.2, v+.6, n=n)
    rays(u, z, v+.2, r*.52, r*.8, r*.09, .2); mallet_far(u, z, v+1, r*1.05)

def console_far():
    box('stone', 0, 32, 0, 9.4, 0, 1.8, ASH)
    prism('stone', [(3.6, 1.8), (22.4, 1.8), (22.4, 13), (13, 23.2), (3.6, 13)], .4, 6.6, 0, SLATE)
    pane(13, 13, 7, 10, 7.3, 0, 2); ring('metal', arch(16.2, 5.6, 10, 2, 13), arch(13, 7, 10, 2, 13), 6.4, 8.2, SILVER)
    face('metal', 3.4, 22.6, 9.6, 3.4, 4.4, SILVER); quad('metal', [(3.4, 9.6, 4.4), (22.6, 9.6, 4.4), (22.6, 6.4, 4.4), (3.4, 6.4, 4.4)], col=SILVER)
    box('stone', 23.4, 31.4, .4, 7.4, 1.8, 17, SLATE); box('metal', 22.9, 31.9, .3, 8.2, 16.6, 17.8, SILVER)
    emblem_far(27.4, 12.4, 8, 3.4)
    for x, h in ((25, 21.4), (27.4, 23.8), (29.8, 20.2)): face('metal', x-1, x+1, 5.4, 17.8, h, SILVER); quad('metal', [(x-1, 5.4, h), (x+1, 5.4, h), (x+1, 3.4, h), (x-1, 3.4, h)], col=SILVER)
    candle_far(1.9, 7.2, 1.8, 6)

def samovar_far():
    box('stone', 0, 32, 0, 15, 0, 1.8, ASH)
    lathe('metal', [(6.6, 0), (6.2, 9.4)], 7, (10, 8, 1.8), SLATE)
    with ext(e=.2): add('smooth', [(u, -14.6, z) for u, z in ((12.6, 3.2), (12.6, 6.2), (10, 8.8), (7.4, 6.2), (7.4, 3.2))], [(0, 1, 2, 3, 4)], [(.1, .1)]*5, FIRE, 0)
    lathe('metal', [(3.4, 0), (6.7, 6.8), (4.6, 14), (1, 19), (1.9, 21.3), (.15, 23.4)], 7, (10, 8, 11), SILVER)
    with ext(e=.18): lathe('smooth', [(6.75, 0), (6.75, .8)], 7, (10, 8, 18.6), WARD)
    prism('stone', [(18.6, 1.8), (31.4, 1.8), (31.4, 24), (25, 33), (18.6, 24)], 0, 2, 0, SLATE)
    box('metal', 19, 31.6, 2, 12.6, 9, 10, SILVER)
    for x, v in ((22.2, 9.4), (27.8, 7.4)): lathe('metal', [(.4, 0), (.4, 1.6), (1.7, 4.6)], 4, (x, v, 10), SILVER)
    emblem_far(25, 23, 2.9, 3.6)

MODELS = {  # build.py's
    'COGITATOR night': (engine, (5800, 1800), (0, 164, 0, 24, 0, 98)), 'roomcog night': (console, (1900, 320), (0, 32, 0, 10, 0, 24)), 'RECAFF night': (samovar, (2300, 450), (0, 32, 0, 16, 0, 36)),
    'TOWER_0 night': (lambda: keep(0), (900,), None), 'TOWER_1 night': (lambda: keep(1), (900,), None), 'TOWER_2 night': (lambda: keep(2), (500,), None),
}
FAR = {'COGITATOR night': engine_far, 'roomcog night': console_far, 'RECAFF night': samovar_far}
