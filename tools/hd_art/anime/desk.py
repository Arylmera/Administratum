# The drawn desks of Ordo Administratum: a scribe's gothic writing desk (desk, lectern), the adept's stand (console) and
# the department's computer (roomcog). Few large shapes, slim timber, one pointed arch motif.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *
from furniture import OAK, DARK, BRASS, GOLD, IRON, BONE, RED, PAPER, GREEN, INK, candle, flame, skull, cogskull, book, page

BRASS, GOLD = '#ad7d3c', '#cc9c48'
TOPS = ('#8a5a38', '#7c4e31', '#855736')  # three boards, warmer where the light lies
EDGE, LEG, SHADE, FIELD, LIT = '#a3744a', '#66402a', '#3a2318', '#4a2c1d', '#7d5135'
def side(mat, pts, u0, u1, col, bev=.25):  # a (v, z) polygon from u0 to u1: an end frame
    with at(rot('z', math.pi/2)): prism(mat, [(-v, z) for v, z in pts], u0, u1, bev, col, jit=.03)
def flat(mat, pts, v0, v1, col, bev=.2): prism(mat, pts, v0, v1, bev, col, jit=.03)
def bx(mat, u0, u1, v0, v1, z0, z1, col, bev=.3): box(mat, u0, u1, v0, v1, z0, z1, col, bev, jit=.035)
def pointed(cx, w, z0, zs, n=7): return arch(w, z0, zs, n, cx)
def frame(cx, w, z0, zs, v0, v1, t, col, mat='wood'):  # a pointed-arch moulding, t wide
    o = pointed(cx, w, z0, zs); zm = max(z for x, z in o); k = (w-2*t)/w
    i = [(cx+(x-cx)*k, z0+t+(z-z0)*(zm-z0-2.1*t)/(zm-z0)) for x, z in o]; ring(mat, o+[o[0]], i+[i[0]], v0, v1, col, jit=.03)

def ledger(c, T):  # where the seated scribe's hands lie: kept as it has always been
    for s in (-1, 1):
        n = 6; P = [(s*.05, .9)] + [(s*(.2+4.6*k/n), .55+.75*math.sin(math.pi*(k/n)**.7)) for k in range(n+1)]
        for k in range(len(P)-1): (a, za), (b, zb) = P[k], P[k+1]; u0, u1 = (k/len(P)*.5, (k+1)/len(P)*.5) if s > 0 else (.5-k/len(P)*.5, .5-(k+1)/len(P)*.5); q = [(c+a, 21.6, T+za), (c+b, 21.6, T+zb), (c+b, 14.6, T+zb), (c+a, 14.6, T+za)]; quad('parch', q if s > 0 else [q[1], q[0], q[3], q[2]], ((u0, 0), (u1, 0), (u1, .5), (u0, .5)) if s > 0 else ((u1, 0), (u0, 0), (u0, .5), (u1, .5)), PAPER)
    bx('leather', c-5.2, c+5.2, 14.2, 22, T, T+.5, RED, .15)
    bx('cloth', c-.4, c+.4, 21.8, 23.4, T+.1, T+.45, '#8e1d14', .1)

def terminal(u, v, z, w, rz):  # slim: a brass gabled frame round the glass, a shallow iron back, one stem
    with at(tr(u, v, z), rot('z', rz)):
        h = w/2
        lathe('metal', [(3.4, 0), (3.5, .35), (2.6, .7), (.9, 1.0), (.7, 2.2)], 14, (0, 1.6, 0), BRASS)
        flat('metal', [(-h+.5, 1.9), (h-.5, 1.9), (h-.5, 10.6), (-h+.5, 10.6)], 0, 3.2, IRON, .5)
        flat('metal', [(-h*.62, 2.8), (h*.62, 2.8), (h*.5, 9.4), (-h*.5, 9.4)], -2.4, .2, '#2f3238', .5)
        ring('metal', [(-h, 1.4), (h, 1.4), (h, 10.8), (0, 13.2), (-h, 10.8), (-h, 1.4)], [(-h+1, 2.4), (h-1, 2.4), (h-1, 10), (0, 10), (-h+1, 10), (-h+1, 2.4)], 3, 4.1, BRASS)
        quad('screen', [(-h+.9, 3.5, 2.3), (h-.9, 3.5, 2.3), (h-.9, 3.5, 10.1), (-h+.9, 3.5, 10.1)], ((0, 0), (1, 0), (1, 1), (0, 1)), GREEN)
        cyl('metal', (0, 4.15, 11.3), .75, .4, 12, .1, IRON, 'v')
        cyl('metal', (0, -2.6, 7), 1.5, .5, 14, .15, BRASS, 'v')
        for z in (3.6, 4.6): bx('metal', -h*.3, h*.3, -2.7, -2.3, z, z+.4, INK, 0)
        lathe('metal', [(.45, 0), (.6, .6), (.3, 1.1), (.4, 1.6), (.05, 2.8)], 10, (0, 3.5, 12.9), GOLD)
        tube('leather', [(-h*.35, -1.6, 4), (-h*.7, -3.4, 1.2), (-h*1.02, -2, .35), (-h*1.12, 1, .35)], .24, 6, INK)

def lights(u, v, z, T):  # three candles, none like the others, on a small brass dish and a stick
    lathe('metal', [(3.5, 0), (3.9, .35), (3.6, .6), (3.0, .4), (.3, .45)], 14, (u, v+.4, z), BRASS)
    lathe('metal', [(1.7, 0), (1.5, .4), (.45, 1.0), (.4, 4.2), (.75, 4.7), (.4, 5.2), (1.25, 5.9), (1.3, 6.2)], 14, (u-.5, v-.6, z+.4), BRASS)
    candle(u-.5, v-.6, z+6.6, 5.4, .66)
    candle(u+1.9, v+1.0, z+.5, 6.0, .85); candle(u-1.5, v+2.2, z+.5, 2.6, 1.0)
    bx('smooth', u+2.45, u+2.85, v+1.2, v+1.7, z+3.6, z+6.2, '#efdcb2', .18)

def pigeonholes(u0, u1, T):  # the raised back: slim uprights, two shelves of rolls, a pointed crest, lower on one side
    w = u1-u0; m = u0+w*.58
    bx('wood', u0, m+.9, .2, .8, T, T+7.8, FIELD, .15); bx('wood', m+.9, u1, .2, .8, T, T+5.2, FIELD, .15)
    bx('wood', u0, u1, -.35, .4, T, T+1.2, EDGE, .2); bx('wood', u0, m+.9, -.35, .4, T+6.6, T+7.7, OAK, .2)
    with at(tr(u0+w*.5, .1, 0), rot('z', math.pi)):
        for du, aw, top in ((-w*.33, w*.19, 4.9), (w*.14, min(5, w*.3), 6.4)): frame(du, aw, T+1.4, max(T+2, T+top-.866*aw), 0, .4, .5, LIT)
    for u, h in ((u0, 8.4), (u0+w*.3, 8), (m, 8), (u1-.9, 5.4)): bx('wood', u, u+.9, .4, 4.4, T, T+h, LEG, .22)
    bx('wood', u0+.4, u1-.4, .6, 4.2, T+3.5, T+4.1, OAK, .15)
    bx('wood', u0-.4, m+1.2, .2, 4.9, T+8, T+8.9, EDGE, .3); bx('wood', m+.9, u1+.3, .3, 4.7, T+4.9, T+5.6, EDGE, .25)
    cx = (u0+m+.9)/2
    flat('wood', [(u0+.6, T+8.8), (m, T+8.8), (cx+1.6, T+10.6), (cx, T+13), (cx-1.6, T+10.6)], 1, 2.1, LEG)
    cyl('metal', (cx, 2.2, T+10.2), .85, .4, 8, .12, GOLD, 'v')
    for u in (u0+.7, m+.45): lathe('metal', [(.35, 0), (.65, .5), (.35, 1), (.45, 1.4), (.05, 2.5)], 10, (u, 2.4, T+8.8), GOLD)
    cells = [(u0+.9, u0+w*.3), (u0+w*.3+.9, m), (m+.9, u1-.9)]
    for k, (a, b) in enumerate(cells):
        for z, n in ((T+.1, (2, 3, 2)[k]), (T+4.1, (2, 1, 0)[k])):
            r = min(1.25, (b-a)/max(n, 1)/2-.1)
            for i in range(n):
                q = a+(b-a)*(i+.5)/n; rr = r*R.uniform(.82, 1); l = R.uniform(3.6, 4.4)
                cyl('parch', (q, .6+l/2, z+rr), rr, l, 8, .12, PAPER if i % 2 == 0 else '#c9b083', 'v'); cyl('smooth', (q, .65+l, z+rr), rr*.35, .2, 6, 0, '#8a6a45', 'v')
                if (i+k) % 3 == 0: cyl('cloth', (q, l-.3, z+rr), rr+.08, .7, 8, 0, RED, 'v')

def leg(u, v, T):  # a slim carved leg: a foot, a swelling waist, a collar under the top
    bx('wood', u-1.15, u+1.15, v-1.6, v+1.6, 0, 1.1, SHADE, .4)
    lathe('wood', [(1.15, 1.1), (.72, 2.4), (.68, 4.3), (1.05, 5), (.62, 5.8), (.95, 10.5), (.68, 13.6), (1.15, 14.3), (.8, 14.8)], 7, (u, v, 0), LEG, jit=.03)
    bx('wood', u-1.05, u+1.05, v-1.05, v+1.05, 14.6, T-2.2, LEG, .25)

def desk(lectern=False):
    W = 44 if lectern else 64; T = 21
    m0, m1 = (13, 31) if lectern else (18, 46)  # the knee room between
    c = W/2+1.5; cx = (m0+m1)/2
    # the top: three worn boards, a lit nosing before, a slim moulding under
    for (a, b), col in zip(((0, 8.4), (8.4, 16.2), (16.2, 23.4)), TOPS): bx('wood', 0, W, a, b, T-1.5, T, col, .45)
    bx('wood', -.15, W+.15, 23.3, 24.2, T-1.7, T-.04, EDGE, .4)
    bx('wood', 1.3, W-1.3, 1.3, 22.7, T-2.4, T-1.4, SHADE, .3)
    # the left end: an open trestle, a shelf of great books low in it
    lu = 3.4
    for v in (3.6, 20.8): leg(lu, v, T); leg(m0-1.4, v, T)
    for u in (lu, m0-1.4):
        side('wood', [(3.6, T-2.3), (3.6, 14.6), (6.5, 17), (9.4, 18.1), (12.2, 18.5), (15, 18.1), (17.9, 17), (20.8, 14.6), (20.8, T-2.3)], u-.45, u+.45, OAK)
        side('wood', [(3.6, 4.2), (20.8, 4.2), (20.8, 5.6), (3.6, 5.6)], u-.5, u+.5, OAK)
    bx('wood', lu, m0-1.4, 5, 19.6, 4.4, 5.3, FIELD, .25)
    bx('wood', lu+.6, m0-2, 20.4, 21.7, 15.3, T-2.3, OAK, .25); lathe('metal', [(.7, 0), (.45, .4), (.55, .9), (.05, 1.3)], 12, ((lu+m0-1.4)/2, 21.7, 17), GOLD, 'v')
    n = m0-1.4-lu; mu = lu+n*.45
    book(mu, 13, 5.3, min(9, n*.72), 9, 2.2, .08, '#5a2a1c'); book(mu+.4, 12.6, 7.5, min(8, n*.64), 8, 1.8, -.14, '#2f4a33')
    for v, z in ((10, 6.5), (13, 6.4), (11.6, 8.5)):
        cyl('parch', (m0-3.8, v, z), 1.15, 9, 9, .15, PAPER, 'v'); cyl('cloth', (m0-3.8, v+1, z), 1.22, .7, 9, 0, RED, 'v')
    # the right end: a narrow cupboard, one tall pointed door, on two bracket feet
    a, b = m1, W-2; mid = (a+b)/2
    bx('wood', a+.3, b-.3, 2.4, 21.4, 2.2, T-2.3, LEG, .35)
    bx('wood', a-.3, b+.3, 1.9, 22.3, 2.0, 3.3, OAK, .35)
    for u in (a-.1, b-1.9): bx('wood', u, u+2, 19.4, 22.1, 0, 2.2, SHADE, .5); bx('wood', u, u+2, 2.2, 4.8, 0, 2.2, SHADE, .5)
    dw = min(11.5, b-a-3)
    flat('wood', pointed(mid, dw, 4.2, 8.4), 21.35, 21.7, FIELD, .08)
    frame(mid, dw+.6, 3.9, 8.1, 21.5, 22.5, 1.25, LIT)
    bx('wood', mid-.3, mid+.3, 21.6, 22.0, 5, 16.5, LEG, .15)
    for z in (6.4, 11.4): flat('metal', [(mid-dw/2+.9, z-.45), (mid-2.6, z-.2), (mid-1.9, z+.05), (mid-2.6, z+.3), (mid-dw/2+.9, z+.55)], 22.4, 22.75, '#6e5026', .08)
    ring('metal', *[[(mid+dw*.22+r*math.cos(q), 9.4+r*math.sin(q)) for q in np.linspace(0, 2*math.pi, 13)] for r in (1.05, .65)], 22.1, 22.6, GOLD)
    with at(tr(W-1.9, 12, 0)):  # its flank: one long arch
        with at(rot('z', math.pi/2)): frame(0, 12.4, 4, 7.6, -.4, .35, 1.2, LIT)
    # over the knee room: a low pointed apron; behind, a board with the hall's device
    half = (m1-m0)/2; xs = np.linspace(-1, 1, 25)
    low = [(cx+t*half, 18.7-6.2*abs(t)**3.2-.7*min(1, abs(t)*7)) for t in xs]
    flat('wood', [(m0, T-2.1), *low, (m1, T-2.1)][::-1], 20.6, 21.6, OAK, .2)
    bx('wood', m0-1, m1+1, 2.2, 3.2, 8.5, T-2.3, FIELD, .2); bx('wood', m0-1, m1+1, 1.8, 3.5, 8, 9.2, OAK, .25)
    with at(tr(cx, 2.2, 13.6), rot('z', math.pi)): cogskull(0, 0, 0, 3.4)
    # what lies on it
    ledger(c, T)
    terminal(9.5 if lectern else W*.24, 9, T, 11 if lectern else 12.4, .18)
    pigeonholes(*((17.5, 30) if lectern else (26, 47)), T)
    lights(W-(9.5 if lectern else 11), 12, T, T)
    lathe('smooth', [(1.2, 0), (1.45, .4), (1.3, 1.3), (.55, 1.8), (.7, 2.3), (.45, 2.35)], 16, (c+7.4, 14 if lectern else 13, T), INK)
    with at(tr(c+7.4, 14 if lectern else 13, T+1.9)):
        tube('smooth', [(0, 0, 0), (1.2, -.6, 3), (2.6, -1.2, 5.6)], .14, 5, BONE)
        for s in (-1, 1): quad('smooth', [(.7, -.35, 1.8), (1.5+s*1.1, -.7-s*.3, 3.8), (2.3+s*1.0, -1.1-s*.3, 6), (3, -1.4, 6.8)], col='#efe6cf', two=True)
    if lectern:
        page(8, 19.6, T+.02, 8, 6, .22, .35, 0)
    else:
        page(21.5, 9.5, T+.02, 6.6, 8.6, -.22, .3, 1); page(10.6, 19, T+.02, 9.5, 7, .2, .35, 0); page(14, 19.6, T+.55, 8, 6, -.16, .45, 2)
        page(45, 19, T+.02, 6.8, 8.4, .3, .4, 3)
        book(56.8, 19, T, 8.4, 6.2, 2, -.24, '#4b1c16'); book(56.4, 19.2, T+2, 6.6, 5, 1.4, .14, '#2b3f5e')
        skull(59.4, 9.4, T, 1.12, .3)
        for k, (dx, dv) in enumerate(((0, 0), (.3, -.2))): bx('parch', 39.5+dx, 46+dx, 6.6+dv, 12.6+dv, T+k*.75, T+k*.75+.65, '#d8c9a2' if k else '#c3ae80', .2)
        page(42.9, 9.4, T+1.5, 6.2, 5.6, .06, .2, 1)
    # one decree under its seal, over the edge
    su = 7 if lectern else 9
    bx('parch', su-1.5, su+1.5, 24.25, 24.55, T-7.2, T+.02, PAPER, .08); bx('parch', su-1.5, su+1.5, 22, 24.5, T+.04, T+.3, PAPER, .08)
    cyl('smooth', (su, 24.8, T-1.9), 1.35, .55, 12, .2, '#8e1d14', 'v'); cyl('smooth', (su, 25.1, T-1.9), .7, .35, 8, 0, '#a52a1c', 'v')

def console():  # an adept's stand: two slim arched ends, a sloped board of keys, a gabled glass
    for u in (1.6, 25.2):
        side('wood', [(1, 0), (3.6, 0), (4.6, 2.6), (6.5, 4), (8.4, 2.6), (9.4, 0), (12, 0), (11, 1.4), (10.4, 9.2), (11.6, 10.4), (1.4, 12), (2.6, 10), (2.2, 1.4)], u, u+1.2, LEG)
        side('wood', [(1.3, 11.8), (11.8, 10.2), (12, 11), (1.4, 12.8)], u-.1, u+1.3, EDGE, .25); bx('metal', u-.3, u+1.5, 11.2, 12.4, 9.8, 11.4, BRASS, .35)
    bx('wood', 2.4, 25.6, 3, 4, 3, 10.6, FIELD, .25); bx('wood', 2.4, 25.6, 5.6, 7.4, 4.6, 6, OAK, .3)
    with at(tr(14, 9.2, 11), rot('x', -.2)):
        bx('wood', -11.6, 11.6, -3.6, 4, -.7, .25, OAK, .3); bx('wood', -11.8, 11.8, 3.6, 4.4, -.8, .75, EDGE, .3)
        bx('metal', -10.2, 4.8, -2.2, 2.6, .2, .55, IRON, .15)
        for i in range(7):
            for j in range(3): u = -9.6+i*2.05+j*.3; v = -1.8+j*1.45; bx('smooth', u, u+1.5, v, v+1.05, .5, 1.0, '#8e1d14' if (i, j) == (6, 0) else '#c9b98f', .22)
        for k in range(2): cyl('metal', (6.6+k*2.6, .4, .55), .85, .7, 14, .15, GOLD if k else '#8e1d14')
    with at(tr(12.4, 4, 8.7), sc(.72)): terminal(0, 0, 0, 14.6, .07)
    bx('wood', 2.6, 25.4, .8, 5.6, 7.6, 8.7, OAK, .3)
    candle(22.4, 3.4, 8.7, 5.2, .75)
    cyl('parch', (20.6, 3.2, 9.6), .9, 4.4, 12, .15, PAPER, 'v')
    tube('leather', [(5, 1.6, 9), (2.6, 2.6, 4), (3.6, 1.6, .5), (7, 1, .4)], .36, 6, INK)

def roomcog():  # a department's computer: a gothic cabinet, two arched glasses, a column of dials under a taller gable
    bx('wood', .2, 31.8, .2, 9.6, 0, 1.6, SHADE, .45)
    bx('wood', 1.2, 30.8, .8, 7.6, 1.6, 7.4, LEG, .3)
    bx('wood', .6, 31.4, .5, 9.4, 7.2, 8.4, EDGE, .35)
    for u, w in ((3.9, 4.2), (8.7, 4.2), (13.7, 4.2), (18.5, 4.2), (22.4, 2.8)): flat('wood', pointed(u, w-.4, 2.2, 3), 7.55, 7.85, FIELD, .06); frame(u, w, 2, 7-.866*w, 7.7, 8.4, .65, LIT)
    bx('metal', 1.4, 23.8, .8, 7.6, 8.4, 19.4, IRON, .4)
    for a, b, k in ((2.4, 12, 0), (13.2, 22.8, 1)):
        quad('screen', [(a, 7.9, 9.4), (b, 7.9, 9.4), (b, 7.9, 18.4), (a, 7.9, 18.4)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), GREEN)
        m = (a+b)/2; w = b-a
        for s in (-1, 1):  # the arch's two spandrels over the glass's corners
            flat('metal', [(m+s*(w/2+.2), 14.6), (m+s*(w/2+.2), 19.2), (m, 19.2), (m, 18.45), (m+s*w*.22, 17.7), (m+s*w*.38, 16.4)][::s], 7.7, 8.7, BRASS, .1)
            bx('metal', m+s*w/2-.45, m+s*w/2+.45, 7.6, 8.75, 8.8, 15, BRASS, .2)
        bx('metal', a-.4, b+.4, 7.6, 9, 8.5, 9.5, BRASS, .2)
        flat('wood', [(a, 19.6), (b, 19.6), (m, 23.4)], 4.4, 5.6, LEG, .2); cyl('metal', (m, 5.7, 20.9), .9, .5, 14, .12, GOLD, 'v')
    bx('wood', .8, 24.4, .6, 8.8, 19, 20, OAK, .3)
    bx('wood', 24.2, 30.8, .8, 8.2, 8.4, 20.6, LEG, .35)
    bx('wood', 2, 23, .3, 1, 9.2, 18.6, OAK, .25)  # the back: a framed board, two blind arches
    with at(tr(12.5, .35, 0), rot('z', math.pi)):
        for u in (-5.2, 5.2): frame(u, 7.6, 10, 11.8, 0, .4, .8, LIT)
    flat('wood', pointed(27.5, 5.6, 9.2, 15.4), 8.15, 8.4, SHADE, .06)
    for z, r in ((11.4, 1.7), (15.4, 1.45), (18.6, .9)):
        cyl('metal', (27.5, 8.7, z), r, .7, 18, .15, GOLD, 'v'); cyl('smooth', (27.5, 9.05, z), r*.72, .3, 16, .05, PAPER, 'v'); bx('metal', 27.35, 27.65, 9.15, 9.35, z, z+r*.6, INK, .05)
    flat('wood', [(23.8, 20.5), (31.2, 20.5), (28.6, 22), (27.5, 24.6), (26.4, 22)], 3.6, 5.4, OAK, .25)
    for u, z, v in ((27.5, 24.2, 4.5), (1.8, 19.9, 4.8)): lathe('metal', [(.4, 0), (.75, .5), (.35, 1.1), (.05, 2.4 if u < 5 else 1.7)], 10, (u, v, z), GOLD)
    with at(tr(12.8, 8.6, 6.9), rot('x', -.3)):
        bx('wood', -9, 9, -.6, 2, -.5, .25, OAK, .2)
        for i in range(10): bx('smooth', -8.4+i*1.7, -7.1+i*1.7, .1, 1.4, .2, .65, '#8e1d14' if i == 9 else '#c9b98f', .2)

def desk_far(lectern=False):
    W = 44 if lectern else 64; T = 21; m0, m1 = (13, 31) if lectern else (18, 46); c = W/2+1.5; tu = 9.5 if lectern else W*.24; lu = W-(9.5 if lectern else 11); g0, g1 = (17.5, 30) if lectern else (26, 47)
    bx('wood', 0, W, 0, 24, T-1.6, T, TOPS[0], 0); bx('wood', 1.3, W-1.3, 1.3, 22.7, T-2.4, T-1.6, SHADE, 0)
    for u in (3.4, m0-1.4):
        for v in (3.6, 20.8): bx('wood', u-.8, u+.8, v-.8, v+.8, 0, T-2.2, LEG, 0)
    bx('wood', 3.4, m0-1.4, 5, 19.6, 4.4, 5.4, FIELD, 0); bx('wood', 5.5, m0-4, 9, 17, 5.4, 9, '#2f4a33', 0)
    bx('wood', m1, W-2, 2.4, 21.4, 2.2, T-2.3, LEG, 0); flat('wood', pointed((m1+W-2)/2, min(11.5, W-m1-5), 4.2, 8.4, 4), 21.4, 22.2, FIELD, 0)
    for u in (m1, W-4): bx('wood', u, u+2, 3, 21, 0, 2.2, SHADE, 0)
    bx('wood', m0, m1, 2.2, 3.2, 8.5, T-2.3, FIELD, 0)
    bx('parch', c-4.8, c+4.8, 14.6, 21.6, T, T+1.2, PAPER, 0); bx('leather', c-5.2, c+5.2, 14.2, 22, T-.05, T+.4, RED, 0)
    with at(tr(tu, 9, T), rot('z', .18)):
        w = (11 if lectern else 12.4)/2; bx('metal', -.9, .9, .6, 2.6, 0, 2, BRASS, 0); bx('metal', -w, w, 0, 4, 1.6, 10.8, BRASS, 0)
        quad('screen', [(-w+.9, 4.1, 2.3), (w-.9, 4.1, 2.3), (w-.9, 4.1, 10.1), (-w+.9, 4.1, 10.1)], ((0, 0), (1, 0), (1, 1), (0, 1)), GREEN)
    bx('wood', g0, g1, .2, 4.4, T, T+8, LEG, 0); flat('wood', [(g0+1, T+8), (g0+(g1-g0)*.55, T+8), (g0+(g1-g0)*.3, T+13)], 1, 2.1, LEG, 0)
    for du, dv, h in ((-.5, -.6, 12), (1.9, 1, 6.5), (-1.5, 2.2, 3.1)): bx('smooth', lu+du-.6, lu+du+.6, 12+dv-.6, 12+dv+.6, T, T+h, '#e6d3a8', 0); flame(lu+du, 12+dv, T+h+.2, 1)
    su = 7 if lectern else 9; bx('parch', su-1.5, su+1.5, 24.2, 24.6, T-7, T, PAPER, 0)

if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]
    for n, f, t, box_ in (('desk', desk, (9000, 1500), (0, 64, 0, 24, 0, 42)), ('lectern', lambda: desk(True), (8000, 1300), (0, 44, 0, 24, 0, 42)), ('console', console, (4500, 500), (0, 28, 0, 14, 0, 20)), ('roomcog', roomcog, (5250, 600), (0, 32, 0, 10, 0, 24))):
        far = {'desk': desk_far, 'lectern': lambda: desk_far(True)}.get(n)
        model(n, f, t[:1] if far else t, box_)
        if far: model(n, far, t[1:], box_, whole=True); lod = OUT.pop(); OUT[-1][2].extend(lod[2])
    write(out)
