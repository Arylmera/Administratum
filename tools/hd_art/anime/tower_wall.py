# The drawn wall of the Arcane Tower: the orrery wall, the Roll of Laurels, the hangings, the tower's banner, the gate,
# the shafts and the sky wheel behind the Archmage. Stepped silhouettes under round heads and slate cones, the crescent
# and the compass rose for emblems, matte; only the mirrors and a few crystals give light.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *
import cloth as C
from tower_things import *

STONE, STONEL, STONED = '#535878', '#6c7294', '#373b57'
SLATE, SKY = '#4b3b70', '#1f2142'

def closed(P): return P+P[:1]
def hoop(u, z, r, t, v0, v1, col, n=24, mat='metal'):  # a flat ring standing on a front
    if FARF[0]: n = 8
    ring(mat, closed(disc(u, z, r, n)), closed(disc(u, z, r-t, n)), v0, v1, col, .03)
def head(cu, r, z0, zs, n=12): return [(cu-r, z0)] + rarch(cu-r, cu+r, zs, 4 if FARF[0] else n) + [(cu+r, z0)]
def glass(cu, r, z0, zs, v, col=TEAL, e=.24, n=10):  # a mirror's lit face: the 'screen' the shader draws on
    P = head(cu, r, z0, zs, n); V = [(x, -v, z) for x, z in P]; U = [((x-cu+r)/(2*r), (z-z0)/(zs+r-z0)) for x, z in P]
    F = [tuple(range(len(P)))[::-1]]
    with ext(e=e): add('screen', V, F, U[::-1], col, 0)

# ---- the orrery wall
def mirror(cu, w, z0, zs):
    far = FARF[0]; r = w/2
    poly('smooth', head(cu, r-1.2, z0+1, zs), 8, 10.2, SKY)
    ring('metal', head(cu, r, z0, zs), head(cu, r-2.4, z0+2.4, zs), 8, 12.4, BRASS, .03)
    glass(cu, r-3.0, z0+3.0, zs, 10.9)
    if far: return
    archband(cu-r-2.6, cu+r+2.6, z0, zs, 2.4, 7.4, 9.8, OAK, n=12)
    bx('wood', cu-r-3.4, cu+r+3.4, 8, 14, z0-2.2, z0+.2, EDGE, .5)
    for s in (-1, 1): side('wood', [(8, z0-2.2), (12.4, z0-2.2), (8, z0-8)], cu+s*(r-1)-1.2, cu+s*(r-1)+1.2, OAKD)

def pier(u0):  # a slim turret at each end: two brass wheels, a slate cone and its moon
    far = FARF[0]; c = u0+11; s = 0 if u0 < 40 else 1
    bx('wood', u0, u0+22, .6, 19, 3.4, 26, NIGHT, .6)
    bx('wood', u0+1.8, u0+20.2, .6, 15, 26, 76, NIGHTD, .6)
    for z in (26, 76): bx('wood', u0-.6, u0+22.6, .4, 20, z, z+2.8, OAK, .5)
    if not far:
        for u in (u0+1, u0+19.6): bx('wood', u, u+1.4, 14.4, 16.4, 28.8, 76, OAK, .3)
        poly('wood', door(c-6, c+6, 6, 16), 19, 19.6, NIGHTL); archband(c-7.4, c+7.4, 5.6, 16, 1.4, 19, 20.3, OAK, n=10)
        crescent(c, 15, 3.4, 19.4, 20.1, BRASSD, .55 if s == 0 else 2.6)
    for k, z in enumerate((43, 62)):
        poly('smooth', disc(c, z, 7.4, 8 if far else 20), 15, 15.8, SKY)
        hoop(c, z, 8, 1.3, 15, 17.2, BRASS, 22)
        if far: continue
        hoop(c, z, 4.6, .6, 15.6, 16.6, BRASSD, 16)
        a = (.6, 2.2, 3.9, 5.2)[s*2+k]
        for q, l, col in ((a, 6.4, BRASSL), (a+2.4, 4.2, BRASSD)):
            poly('metal', [(c-.6*math.sin(q), z+.6*math.cos(q)), (c+.6*math.sin(q), z-.6*math.cos(q)), (c+l*math.cos(q), z+l*math.sin(q))], 16.4, 17.2, col)
        poly('metal', disc(c+6*math.cos(a+4), z+6*math.sin(a+4), 1.1, 6), 16, 17.4, VELLUM)
    cone(c, 9, 78.8, 10.2, 15.6 if s else 17.2, SLATE, 6 if far else 12)
    zt = 78.8+(15.6 if s else 17.2)
    if not far: crescent(c, zt+.2, 1.5, 8.6, 9.5, BRASSL, math.pi/2, n=5)

def cogitator():
    far = FARF[0]
    with painted(0, 96):
        bx('wood', 0, 164, .2, 22, 0, 3.4, NIGHTD, .7)
        bx('wood', 24, 140, .4, 16.6, 3.4, 26, NIGHT, .5)
        bx('wood', 23, 141, .4, 21.2, 26, 29, EDGE, .7)
        for k in range(3):  # the counter's three doors, each with its moon or rose
            u = 27+k*37.4; m = u+17.5
            bx('wood', u, u+35, 16.2, 17.4, 5.4, 23.6, OAKD, .4)
            if far: continue
            bx('wood', u+2, u+33, 17.2, 17.9, 7.4, 21.6, NIGHTL, .2)
            if k == 1: rose(m, 14.5, 6.2, 17.7, 18.7, BRASS)
            else:
                crescent(m, 14.5, 5.2, 17.7, 18.6, BRASS, .55 if k == 0 else 2.6)
            for s in (-1, 1): lozenge(m+s*11.6, 14.5, 1.3, 2.3, 17.7, 18.5, BRASSD)
        # the night sky painted over the board, its constellations in brass
        bx('wood', 24, 140, .2, 7.4, 29, 76, SKY, .4)
        for u in (24, 63.2, 98.8, 138): bx('wood', u-.9 if u > 24 else u, u+.9 if u < 138 else u+2, 6.6, 9, 29, 76, OAKD, .25)
        if not far:
            pts = [(28.4, 70), (31, 60), (27.8, 50), (30.6, 36), (65.6, 72), (64.4, 40), (99.6, 74), (98.4, 44), (133.4, 72), (136, 58), (133, 46), (135.6, 35)]
            for u, z in pts: lozenge(u, z, .9, 1.2, 7.4, 7.9, BRASSL)
            for a, b in ((0, 1), (1, 2), (2, 3), (8, 9), (9, 10), (10, 11)):
                (x0, z0), (x1, z1) = pts[a], pts[b]; d = math.hypot(x1-x0, z1-z0); p, q = -(z1-z0)/d*.18, (x1-x0)/d*.18
                poly('smooth', [(x0+p, z0+q), (x0-p, z0-q), (x1-p, z1-q), (x1+p, z1+q)], 7.4, 7.7, '#8288b4')
        for cu, w, z0, zs in ((46, 27, 43, 60), (82, 32, 34, 66), (118, 27, 43, 60)): mirror(cu, w, z0, zs)
        # the cornice, stepped up to the middle
        bx('wood', 23, 141, .3, 11, 76, 78.6, OAK, .6); bx('wood', 22, 142, .3, 12.4, 78.4, 80.4, EDGE, .5)
        bx('wood', 63, 101, .3, 10, 80.2, 84.6, OAK, .5); bx('wood', 61.6, 102.4, .3, 11.4, 84.4, 86.4, EDGE, .4)
        for u0 in (1, 141): pier(u0)
        if not far:
            for cu in (46, 118):  # two slim finials on the shoulders
                lathe('metal', [(2.8, 0), (.8, 1.2), (.7, 3.4), (2.2, 4.8), (.6, 6.2), (.1, 9)], 6, (cu, 6, 80.4), BRASS)
    # the orrery on top: three brass circles about a seeing stone
    n = 8 if far else 22
    hoop(82, 91.4, 6.6, .9, 5.6, 7.2, BRASS, n)
    if far: lozenge(82, 91.4, 3, 3, 6, 7, BRASSL); return
    for ax, a, r, col in (('z', 1.15, 5.8, BRASSD), ('x', 1.2, 5.4, BRASSL)):
        with at(tr(82, 6.4, 91.4), rot(ax, a)):
            sweep('metal', [(r*math.cos(t), r*math.sin(t), 0) if ax == 'x' else (r*math.cos(t), 0, r*math.sin(t)) for t in np.linspace(0, 2*math.pi, 19)[:-1]], circ(.34, 4), None, col, closed=True)
    with ext(e=.14): lathe('smooth', [(max(.05, 2.5*math.sin(math.pi*i/6)), -2.5*math.cos(math.pi*i/6)) for i in range(7)], 9, (82, 6.4, 91.4), TEAL, jit=0)
    lathe('metal', [(2.6, 0), (.8, 1), (.7, 2.6)], 6, (82, 6.4, 86.2), BRASS)

# ---- the Roll of Laurels: its four fields and their places are the page's (ui/overlay.js writes over them)
def honours():
    far = FARF[0]
    top = [(0, 0)] + [(36-36*math.cos(math.pi*i/20), 89.5+6.4*math.sin(math.pi*i/20)) for i in range(0, 21, 5 if far else 2)] + [(72, 0)]
    with painted(0, 96):
        poly('wood', top, 0, 2.4, OAK, .4)
        if not far:
            for u in (.2, 69.2): bx('wood', u, u+2.6, 2.2, 4, .2, 88, EDGE, .5)
            tube('wood', [(x, 3.2, z-1.0) for x, z in top[1:-1]], 1.3, 6, EDGE, smooth=False)
            bx('wood', .2, 71.8, 2.2, 5.2, 0, 3.4, EDGE, .5)
        bx('smooth', 11, 61, 2.3, 3, 78, 89.4, VIOLETD, 0)
        if not far:
            ring('metal', [(10, 77), (10, 90.4), (62, 90.4), (62, 77), (10, 77)], [(11.2, 78.2), (11.2, 89.2), (60.8, 89.2), (60.8, 78.2), (11.2, 78.2)], 2.4, 3.6, BRASS)
            for u, t in ((5.6, .55), (66.4, 2.6)): crescent(u, 83.6, 3.2, 2.4, 3.2, BRASSL, t)
    for k in range(4):
        z = 96-(11.5+8.5*k)*2; bx('wood', 19, 68, 2.3, 2.9, z-14.6, z+.6, SHADE, 0)
        if not far: ring('wood', [(18.2, z-15.4), (18.2, z+1.4), (68.8, z+1.4), (68.8, z-15.4), (18.2, z-15.4)], [(19, z-14.6), (19, z+.6), (68, z+.6), (68, z-14.6), (19, z-14.6)], 2.4, 3.3, LIT)
    zz = [96-(11.5+8.5*k)*2-7 for k in range(4)]
    if not far:
        for z in zz: poly('smooth', disc(12, z, 6.2, 10), 2.3, 2.8, NIGHTD); hoop(12, z, 6.8, .8, 2.4, 3.4, BRASSD, 10)
    # a crystal, an hourglass, a quill, a laurelled star
    shard(12, 4.0, zz[0]-4.6, 9.4, 2.4, VIOLET, .2)
    for s in (-1, 1):
        bx('metal', 8.6, 15.4, 2.8, 4.6, zz[1]+s*4.6-.55, zz[1]+s*4.6+.55, BRASS, .25)
        poly('smooth', [(12, zz[1]), (9.2, zz[1]+s*4.2), (14.8, zz[1]+s*4.2)], 2.8, 3.8, TEALL if s > 0 else TEAL)
    z = zz[2]
    poly('smooth', [(9.2, z-4.6), (9.6, z-4.9), (12, z-1.6), (15.4, z+1), (16.2, z+5), (13, z+3.8), (10.8, z+.8)], 2.8, 3.5, BONE)
    z = zz[3]
    poly('metal', [(12+(4.6 if i % 2 == 0 else 2.0)*math.sin(math.pi*i/5), z+(4.6 if i % 2 == 0 else 2.0)*math.cos(math.pi*i/5)) for i in range(10)], 2.8, 3.9, BRASSL)

# ---- cloth: a few large folds that deepen as they fall (the drawn hall's drape, in the tower's colours)
def drape(u, w, top, foot, v, col, hem, deep=2.6, rows=12, cols=18, folds=((-.55, .22, 1.), (.08, .22, .6), (.62, .2, .85)), lined=False):
    far = FARF[0]
    if far: rows, cols = 6, 8
    def fold(x, r): return sum(h*np.exp(-((x-c-.08*r*(1 if c > 0 else -.4))/s)**2) for c, s, h in folds)
    def depth(x, r): return v + .55*(1-r) + deep*(min(1, r*1.25))**.8*fold(x, r)
    def at_(r, c):
        x = 1-2*c; z = top - r*(top-foot-hem(x)); return (u + x*w/2*(1-.05*math.sin(math.pi*min(1, r*1.3))), -depth(x, r), z)
    p = C.Panel(rows, cols, at_); back = lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., .45)
    def shade(W):
        x = np.clip((W[:, 0]-u)/(w/2), -1, 1); d = np.clip((-W[:, 1]-v)/max(deep, .1), 0, 1); t = np.clip((W[:, 2]-foot)/(top-foot), 0, 1)
        q = np.clip((1-t)*1.5, 0, 1)**.7; slope = (fold(x+.04, 1-t)-fold(x-.04, 1-t))/.08*q
        k = (.92 + .3*d - .42*np.clip((-slope-.8)/.9, 0, 1) + .28*np.clip((slope-1.2)/1.6, 0, 1) + .14*t)*back(W); return np.stack([k*(1+.08*t), k, k*(1.18-.24*t)], 1).clip(0, 1.6)
    C.sew(p, p.V, col=col, thick=.35, rows=(0, rows-1), inside=lined, shade=shade)
    if not far:
        for c in (1, cols-3): C.sew(p, p.V, col=BRASS, proud=.16, thick=.3, rows=(0, rows-1), cols=(c, c+1), inside=False, shade=shade)
        C.sew(p, p.V, col=BRASS, proud=.2, thick=.3, rows=(rows-3, rows-2), cols=(1, cols-2), inside=False, shade=shade)
    return lambda z, q: max(depth(x, min(1, (top-z)/(top-foot))) for x in np.linspace(-q, q, 7))

def hanging(b=False):  # a long tapestry, 26 x 100: the seeing eye, or the moon
    far = FARF[0]; w = 26; c = 13
    bx('wood', 1.4, w-1.4, 1.2, 3, 96.6, 98.4, OAK, .4)
    if not far:
        for u in (1.3, w-1.3): lathe('metal', [(.4, -1.6), (1.2, -.6), (.9, .6), (.1, 2.3)], 6, (u, 2.1, 97.5), BRASS)
    front = drape(c, w-4, 96.6, 5, .8, '#46327c' if not b else '#27486e', lambda x: 7*abs(x)**1.1)
    f = front(62, .55)+.3
    poly('smooth', disc(c, 62, 7.2, 8 if far else 18), f, f+.5, NIGHTD)
    if not far: hoop(c, 62, 8, 1.0, f, f+1.1, BRASS, 20)
    if not b:  # an almond eye under three short lashes
        poly('smooth', [(c-5.6, 62), (c-3, 64.6), (c, 65.4), (c+3, 64.6), (c+5.6, 62), (c+3, 59.4), (c, 58.6), (c-3, 59.4)], f+.4, f+1.0, BONE)
        poly('smooth', disc(c, 62, 2.5, 6 if far else 12), f+.9, f+1.35, TEAL); poly('smooth', disc(c, 62, 1.05, 6), f+1.25, f+1.65, INK)
        if not far:
            for a in (-.55, 0, .55): lozenge(c+10.4*math.sin(a), 62+10.4*math.cos(a), .7, 1.6, front(72.4, .5)+.3, front(72.4, .5)+.8, BRASSD)
    else:
        crescent(c+.4, 62, 5.4, f+.4, f+1.1, BONE, .5, 'smooth')
    if far: return
    for z, s in ((42, 1.0), (33, .72), (25.6, .5)):
        g = front(z, .25)+.3; lozenge(c, z, 1.9*s, 3.2*s, g, g+.5, BRASS if not b else VELLUM)

def banner():  # the tower's own, on its stand, 24 x 30
    far = FARF[0]
    for u in (2.4, 21.6):
        lathe('metal', [(2.0, 0), (.6, 1), (.5, 27.4), (1.1, 28), (.1, 29.8)], 5, (u, 0, 0), BRASS)
    bx('wood', 2, 22, -.6, .6, 26.8, 28, OAK, .25)
    front = drape(12, 16, 27.2, 4.6, -.6, '#46327c', lambda x: 4.4*(1-abs(x)), deep=1.5, rows=9, cols=14, folds=((-.6, .24, 1.), (.55, .24, .8)), lined=True)
    v = max(front(z, .4) for z in (12, 16, 20, 24))+.3
    poly('smooth', [(9.6, 10.6), (14.4, 10.6), (13.9, 17.4), (10.1, 17.4)], v, v+.6, BONE)
    poly('smooth', [(8.8, 17.2), (15.2, 17.2), (12, 22.8)], v+.1, v+.8, VELLUM if far else BRASSL)
    if not far:
        poly('smooth', door(11.3, 12.7, 10.6, 13, 4), v+.5, v+.85, INK)
        crescent(16, 23.4, 1.7, v, v+.55, BONE, .6, 'smooth', n=5)

# ---- the shafts
def pilaster():  # a slim stone shaft under the beam, a small lamp crystal in a brass cradle. 14 x 8 x 124
    far = FARF[0]
    with painted(0, 124):
        bx('stone', .6, 13.4, 0, 7.6, 0, 5.4, STONED, .7)
        bx('stone', 1.8, 12.2, 0, 6.4, 5.2, 9.4, STONE, .7)
        n = 4 if far else 8
        with at(tr(7, 2.8, 0), sc(1, .62, 1)):
            lathe('stone', [(4.2, 9), (3.3, 12.6), (3.05, 104), (4.0, 108), (5.4, 111)], n, (0, 0, 0), STONE)
            if not far:
                for z in (36, 74): lathe('stone', [(3.2, 0), (3.9, 1.0), (3.2, 2.2)], 8, (0, 0, z), STONEL)
        bx('stone', .8, 13.2, 0, 7.4, 110.6, 114.4, STONEL, .8)
        side('wood', [(0, 114.4), (6.8, 118.4), (7, 124), (0, 124)], 3.6, 10.4, OAK, .4)
        bx('wood', 1.4, 12.6, 0, 5.4, 119.6, 124, OAKD, .3)
    if far: shard(7, 6, 44, 7, 1.3, VIOLET, .14); return
    lathe('metal', [(.3, -1.4), (1.9, 1.6), (2.1, 2.6)], 6, (7, 5.6, 43), BRASSD)
    shard(7, 5.6, 45.4, 6.2, 1.2, VIOLET, .11)

# ---- the gate
def gate():  # a round stone arch between two little turrets, 64 x 20 x 60; its opening 32 wide, round from z 30
    far = FARF[0]; c = 32
    with painted(0, 60):
        for s in (-1, 1):
            x = c+s*22.6
            bx('stone', x-7.4, x+7.4, 0, 16.4, 0, 4.6, STONED, .9)
            if far: bx('stone', x-6.2, x+6.2, 1, 13.4, 4.6, 31, STONE)
            else:
                for k, (z0, z1, dv) in enumerate(((4.6, 13, 0), (13.2, 20.4, -.5), (20.6, 30.2, .2))):
                    bx('stone', x-6.2+(k % 2)*.4, x+6.2, 1, 13.2+dv, z0, z1, (STONE, STONED, STONE)[k], .9)
                lathe('stone', [(2.3, 0), (1.5, 1.8), (1.35, 22.6), (2.2, 25.4)], 8, (c+s*17.6, 14.4, 4.6), STONEL)
                crescent(x, 19, 3.2, 12.4, 13.5, BRASSD, .55 if s < 0 else 2.6, 'stone')
            bx('stone', x-7.2, x+7.2, .4, 15.4, 30, 33.2, STONEL, .8)
            cone(x+s*1.4, 7.6, 33.2, 5.6, 14.6 if s < 0 else 12.6, SLATE, 6 if far else 10)
            if not far: crescent(x+s*1.4, 33.2+(14.6 if s < 0 else 12.6)+.6, 1.4, 7.2, 8.1, BRASSL, math.pi/2, n=5)
        n = 7
        for k in range(n):
            a0 = math.pi*k/n+.006; a1 = math.pi*(k+1)/n-.006; o = 24.6+(1.4 if k == n//2 else (.5 if k % 2 else 0)); am = (a0+a1)/2
            P = [(c-r*math.cos(a), 30+r*math.sin(a)) for r, a in ((16, a0), (o, a0), (o, am), (o, a1), (16, a1), (16, am))]
            poly('stone', P, 1, 13.4+.5*(k % 2), (STONE, STONEL, STONED, STONE, STONEL, STONED, STONE)[k], .7)
            if not far and k != n//2: lozenge(c-20.4*math.cos(am), 30+20.4*math.sin(am), 1.1, 1.9, 13.2, 14.3, TEALD, 'smooth')
        if not far:
            tube('metal', [(c-16.5*math.cos(math.pi*i/16), 14.2, 30+16.5*math.sin(math.pi*i/16)) for i in range(17)], .55, 5, BRASS, smooth=False)
        poly('stone', [(c-3.4, 45), (c+3.4, 45), (c+4.6, 58), (c-4.6, 58)], 1, 15.4, STONEL, .8)
        if not far:
            poly('smooth', disc(c, 51.6, 3.3, 12), 15.4, 15.9, SKY); hoop(c, 51.6, 4.0, .9, 15.4, 16.4, BRASS, 14)
        bx('stone', 9, 55, 0, 19.4, 0, 1.6, STONED, .5)
    shard(c, 16.6, 48.6, 6.4, 1.5, VIOLET, .12)

def gate_leaf():  # one oak leaf, 16 x 47, hinged at u 0, its head the arch's
    far = FARF[0]
    def top(u): return 30+math.sqrt(max(0, 256-(16-u)**2))
    with painted(0, 47):
        if far:
            poly('wood', [(0, 1.6), (15.9, 1.6), (15.9, top(15.9)), (8, top(8)), (2, top(2)), (0, top(0))], -.8, .8, OAK)
        else:
            for k, col in enumerate((TOPS[1], OAKD, TOPS[2])):
                a, b = k*5.3+.03, (k+1)*5.3-.05; m = (a+b)/2
                poly('wood', [(a, 1.6), (b, 1.6), (b, top(b)-.15), (m, top(m)-.15), (a, top(a)-.15)], -.8, .8+.1*(k % 2), col, .16)
    for z, l in ((7, 12.6), (27, 10.6)):  # two long straps curling at their ends
        poly('metal', [(0, z), (l, z+.6), (l+1.4, z+2.4), (l+.2, z+3.0), (l-.4, z+1.9), (0, z+2.4)], .7, 1.5, IRON)
        if not far:
            for u in (2.2, l-3): poly('metal', disc(u, z+1.3, .45, 6), 1.3, 1.85, BRASSD)
    if far: return
    hoop(12.4, 21.6, 2.0, .6, .8, 1.9, BRASS, 12); poly('metal', disc(12.4, 23.8, .9, 6), .8, 2.1, BRASSD)
    crescent(9.6, 37.4, 2.5, .7, 1.4, BRASS, .55, n=5)

# ---- the sky wheel behind the Archmage
def cog_mech():  # 36 x 3 x 36, from u 2
    far = FARF[0]; c, z = 20, 18; n = 14 if far else 36
    poly('wood', disc(c, z, 16.2, n), .1, 1.2, SKY)
    hoop(c, z, 17.4, 2.0, .2, 2.0, EDGE, n, 'wood')
    hoop(c, z, 15.4, .6, 1.0, 1.8, BRASS, n)
    if not far:
        hoop(c, z, 10.4, .5, 1.0, 1.7, BRASSD, 28)
        for k in range(8):  # the moon's eight ages
            a = k*math.pi/4; u, w = c+12.9*math.sin(a), z+12.9*math.cos(a)
            if k == 0: poly('metal', disc(u, w, 1.5, 10), 1.1, 1.8, VELLUM)
            elif k == 4: hoop(u, w, 1.5, .45, 1.1, 1.8, VELLUM, 10)
            else: crescent(u, w, 1.7, 1.1, 1.8, VELLUM, 0 if k < 4 else math.pi, n=5)
    rose(c, z, 9.2, 1.1, 1.9, BRASSD)
    crescent(c+.3, z, 5.2, 1.7, 2.5, BRASSL, .5)
    if not far:
        for k in range(4): a = k*math.pi/2+math.pi/4; lozenge(c+7.8*math.sin(a), z+7.8*math.cos(a), .7, .7, 1.1, 1.7, BRASSL)
    shard(c+1.4, 2.0, z-1.8, 3.8, .85, TEAL, .12)

def far_of(f):  # the same masses, no bevel, no small things
    def g():
        FARF[0] = True
        try: f()
        finally: FARF[0] = False
    return g
PACK = {  # name: function, far shape, triangles near and far, box (tools/hd_art/build.py)
    'COGITATOR': (cogitator, far_of(cogitator), (6600, 1100), (0, 164, 0, 24, 0, 98)),
    'HONOURS': (honours, far_of(honours), (1600, 280), (0, 72, 0, 7, 0, 96)),
    'HANGING': (hanging, far_of(hanging), (1500, 250), (0, 26, 0, 9, 1, 100)), 'HANGING_B': (lambda: hanging(True), far_of(lambda: hanging(True)), (1500, 250), (0, 26, 0, 9, 1, 100)),
    'BANNER': (banner, far_of(banner), (1400, 200), (0, 24, -2, 5, 0, 30)),
    'GATE': (gate, far_of(gate), (3000, 450), (0, 64, 0, 20, 0, 60)), 'LEAF': (gate_leaf, far_of(gate_leaf), (600, 110), None),
    'PILASTER': (pilaster, far_of(pilaster), (900, 160), (0, 14, 0, 8, 0, 124)), 'COG_MECH': (cog_mech, far_of(cog_mech), (2000, 300), (2, 38, 0, 3, 0, 36)),
}
if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]; only = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
    for n, (f, g, tris, bb) in PACK.items():
        if only and n not in only: continue
        model(n, f, tris[:1], bb)
        model(n, g, tris[1:], bb); far = OUT.pop(); OUT[-1][2].extend(far[2])
    write(out, keep=bool(only))
