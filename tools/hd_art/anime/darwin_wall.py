# Darwin's walls, drawn: the naturalist's great cabinet, the Fellows' board, the charts, the insect case, the panelled
# door and its fanlight, the pilaster and the brass tree of life. Same kit and motifs as darwin_things.py.
import sys, os
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from darwin_things import *

SLATE, CHALK, FIELD, PANE = '#2a4238', '#cfd4c2', '#2b4434', '#5f7f82'
COPPER, GLASS = '#a0623a', '#9ab4aa'

def ng(u, z, r, n=12, sq=1.): return [(u+r*math.cos(2*math.pi*(i+.5)/n), z+r*sq*math.sin(2*math.pi*(i+.5)/n)) for i in range(n)]
def disc(u, v, z, r, t, col, mat='wood', n=14, bev=.15, sq=1.): flat(ng(u, z, r, n, sq), v, v+t, col, bev, mat)
def hoop(u, v, z, r, t, col, n=24, mat='metal'): sweep(mat, [(u+r*math.cos(2*math.pi*i/n), v, z+r*math.sin(2*math.pi*i/n)) for i in range(n)], circ(t, 4), (0, 1, 0), col, closed=True)
def line(pts, v, r, col, mat='smooth'):  # a drawn line through (u, z) points
    for a, b in zip(pts, pts[1:]): tube(mat, [(a[0], v, a[1]), (b[0], v, b[1])], r, 3, col, smooth=False, jit=.02)
def dial(u, v, z, r, hand):
    disc(u, v-.6, z, r+1.5, 1.0, WALD, n=16); hoop(u, v+.5, z, r+.35, .55, BRASS, 18)
    disc(u, v, z, r, .7, IVORY, 'smooth', 16, .05)
    if FARF[0]: return
    for k in range(5):
        a = math.radians(-10+k*50); x, y = u+r*.72*math.cos(a), z+r*.72*math.sin(a); bx(x-.28, x+.28, v+.65, v+.85, y-.28, y+.28, INK, 0, 'smooth')
    flat([(u-.4, z), (u+r*.78*math.cos(hand), z+r*.78*math.sin(hand)), (u+.4, z+.2)], v+.85, v+1.05, OXL, 0, 'smooth')
    disc(u, v+.9, z, .6, .4, BRASSD, 'metal', 7, .05)
def sconce(u, z, v):
    disc(u, v, z-3, 1.6, .6, BRASS, 'metal', 10, .1)
    tube('metal', [(u, v+.5, z-3), (u, v+3.4, z-3.6), (u, v+4.4, z-1.4)], .34, 4, BRASS, n=3)
    with ext(e=.14): lathe('smooth', [(.8, 0), (1.8, 1.2), (1.6, 2.4), (.7, 3.2)], 8, (u, v+4.4, z-1.2), '#cbb184', jit=0)
    flame(u, v+5.6, z+1.6, .7)

def cogitator():  # the great cabinet, 164 x 24 x 98: a long chest, the chalk board between two working bays
    with painted(0, 90):
        bx(1, 163, 0, 20, 0, 2.8, VOID, .5); bx(2, 162, 0, 19.4, 2.8, 26.6, WAL, .4)
        bx(0, 164, 0, 23.4, 26.6, 28.8, TOPC, .6); bx(0, 164, 23.1, 23.7, 26.6, 27.8, LIT, 0)
        # the chest: two pairs of arched doors, a run of long drawers between
        for a in (4, 126):
            for s in (0, 1):
                x0 = a+s*17.2; field(x0, x0+16.8, 4.4, 25, 19.5, WAL, TOPC, .7, 1.4, rise=3)
                cyl('metal', (x0+(13.8 if s == 0 else 3), 20.4, 15), .75, 1.0, 8, .15, BRASS, 'v')
        for r in range(3):
            for a, b in ((41, 81.4), (82.6, 123)): drawer(a, b, 4.4+r*7.2, 10.8+r*7.2, 19.6, OAK, False); card((a+b)/2+9, 20.1, 7.6+r*7.2, 5, 2)
        # the upper part: a back of green plaster, four slim posts, a head on two arches
        bx(2, 162, 0, 3, 28.8, 78, '#33493a', .2, 'smooth')
        for u in (4.6, 43, 121, 159.4):
            bx(u-2.2, u+2.2, 2.6, 10, 28.8, 32, WALD, .5); bx(u-1.4, u+1.4, 2.6, 9, 32, 77, WAL, .4); bx(u-2.3, u+2.3, 2.6, 10, 75, 78, TOPC, .4)
        for a, b in ((6, 41.6), (122.4, 158)): flat([(a, 78)] + seg_arc(a, b, 72.8, 3.6, 12) + [(b, 78)], 8, 9.2, WAL, .2)
        bx(1, 163, 0, 11.6, 77.8, 81, WAL, .5); bx(0, 164, 0, 13.6, 81, 84, TOPC, .8); bx(0, 164, 13.3, 13.9, 81, 82.4, LIT, 0)
        # the board: one great branching tree, a finch, a few lines of notes
        field(46, 118, 32, 76, 6.8, WALD, TOPC, 1.0, 2.6, rise=4)
        flat([(48.8, 34.8), (115.2, 34.8)] + seg_arc(48.8, 115.2, 69.6, 3.8, 12)[::-1], 6.9, 7.3, SLATE, 0, 'smooth')
        bx(50, 114, 6, 10.4, 33, 34.8, OAK, .3)
    for u, c in ((58, CHALK), (63, '#d8bc78')): cyl('smooth', (u, 9.2, 35.4), .55, 3.4, 5, .05, c, 'u')
    bx(100, 109, 7.6, 10.2, 34.8, 37.6, '#7c786c', .5, 'cloth')
    def tree(u, z, a, l, w, d):
        u1, z1 = u+l*math.sin(a), z+l*math.cos(a); line([(u, z), (u1, z1)], 7.55, w, CHALK)
        if d:
            for s, k in ((-1, .8), (1, .7)): tree(u1, z1, a*.6+s*.6, l*k, w*.74, d-1)
    tree(68, 38, 0, 13, .55, 3)
    line([(52, 66), (56, 69.4), (60, 66), (64, 69.4)], 7.55, .42, CHALK)
    for k, l in enumerate((19, 13, 17, 9)): line([(89, 68-k*4), (89+l, 68-k*4)], 7.55, .34, CHALK)
    line([(91, 45), (96, 49.6), (103, 50), (106, 47.6), (111, 46.4), (106.4, 45.6), (103, 42), (96, 41.4), (88, 39), (91, 45)], 7.55, .42, CHALK)
    line([(99, 42), (98.4, 38.4)], 7.55, .34, CHALK); line([(102.4, 42.2), (103, 38.4)], 7.55, .34, CHALK)
    line(ng(101.4, 47.2, .6, 6), 7.55, .34, CHALK)
    # left bay: one great dial and a small one, a shelf of great jars, four specimen drawers
    with painted(28, 90):
        bx(7, 41, 3, 11.4, 46.4, 48, OAK, .3)
        for k in range(2):
            a = 7.4+k*17;
            for r in range(2): drawer(a, a+16, 30+r*7.6, 36.8+r*7.6, 9, TOPC, True)
    dial(18, 5, 63.4, 7.6, 2.2); dial(34, 5, 66.4, 3.8, .5)
    jar(31.6, 7.4, 48, 10.4, 3.2, MOSSF); jar(38, 7.8, 48, 7.2, 2.4, AMBERF, True); skull(10.6, 7.6, 48, 1.5, .25)
    # right bay: a shelf of volumes, the still on its burner in front
    with painted(28, 90):
        bx(123, 157, 3, 11.4, 52, 53.6, OAK, .3)
        u = 125
        for t, h, c in ((3.2, 12, BOX_[0]), (2.8, 10.6, BOX_[1]), (3.4, 13, BOG[0]), (3, 11, BOG[1]), (3.2, 12.4, BSL[0])):
            bx(u, u+t-.1, 3, 9, 53.6, 53.6+h, c, .35, 'leather')
            bx(u+.6, u+t-.7, 8.9, 9.15, 53.6+h*.6, 53.6+h*.6+2, IVORYD, 0, 'smooth'); u += t
        leaner(u+4, 53.6, 2.8, 10, BTAN[0], -.34, 8.6)
    jar(152, 7.6, 53.6, 9, 2.8, TEAL)
    lathe('metal', [(3.4, 0), (3.6, .8), (1.2, 1.6), (1, 5), (1.8, 5.6)], 10, (133, 15, 28.8), BRASS)
    flame(133, 15, 34.6, 1.3)
    hoop_ = [(133+3.6*math.cos(a), 15+3.6*math.sin(a), 39) for a in np.linspace(0, 2*math.pi, 13)]
    tube('metal', hoop_, .35, 4, BRASSD, smooth=False)
    for k in range(3):
        a = math.radians(90+k*120); tube('metal', [(133+3.6*math.cos(a), 15+3.6*math.sin(a), 39), (133+5*math.cos(a), 15+5*math.sin(a), 28.8)], .35, 4, BRASSD, smooth=False)
    lathe('smooth', [(2.2, 0), (4.8, 1.8), (5.2, 3.8), (4.3, 6), (1.8, 7.8), (1.2, 10.4)], 10, (133, 15, 38.4), GLASS, jit=.02)
    bx(130.2, 131.2, 19.2, 19.6, 41, 44.6, '#dfe8dc', 0, 'smooth')
    tube('smooth', [(133, 15, 48.4), (136, 15, 51.6), (141, 15, 50), (145, 15, 46.6)], .7, 5, GLASS, n=3)
    P = [(148.6+3.8*math.cos(a), 15+2.6*math.sin(a), 46.4-(a-math.pi)*.55) for a in np.linspace(math.pi, math.pi*5, 33)]
    tube('metal', P+[(152.6, 15, 38), (153.6, 15, 36)], .6, 4, COPPER, smooth=False)
    jar(153.6, 15, 28.8, 8.4, 2.9, AMBERF)
    # the top: an orrery, a balance, two great jars, a pile of volumes
    c, v = 82, 8
    lathe('wood', [(5.6, 0), (6, .8), (3.6, 1.6), (3, 2.6)], 12, (c, v, 84), WALD); cyl('metal', (c, v, 90), .5, 7, 6, .1, BRASSD)
    with ext(e=.25): lathe('smooth', [(.3, -2.5), (2.0, -1.6), (2.6, 0), (2.0, 1.6), (.3, 2.5)], 8, (c, v, 93.8), '#e0a848', jit=0)
    for k, (r, r2, col, a) in enumerate(((8, 1.2, COPPER, 2.6), (13, 1.7, '#566c88', .4), (18, 2.1, '#a08c66', 3.5))):
        z = 92-k*2.2; x, y = c+r*math.cos(a), v+min(4.4, r*.45)*math.sin(a)
        tube('metal', [(c, v, z), (x, y, z)], .28, 4, BRASS, smooth=False)
        lathe('smooth', [(r2*.15, -r2), (r2*.8, -r2*.6), (r2, 0), (r2*.8, r2*.6), (r2*.15, r2)], 7, (x, y, z+r2), col, jit=.02)
    lathe('metal', [(3.6, 0), (3.8, .7), (.9, 1.4), (.5, 9.6), (1.0, 10.2), (.2, 11.8)], 8, (28, 8, 84), BRASS)
    tube('metal', [(17, 8, 93.6), (28, 8, 94.6), (39, 8, 92.6)], .34, 4, BRASS, n=4)
    for x, z in ((17, 93.6), (39, 92.6)):
        for dx in (-3, 3): tube('metal', [(x, 8, z), (x+dx, 8, z-5.6)], .2, 3, BRASSL, smooth=False)
        lathe('metal', [(.4, 0), (3.5, .8), (3.7, 1.2)], 10, (x, 8, z-6.8), BRASS)
    jar(128, 8, 84, 12.4, 3.6, MOSSF); jar(138, 8.6, 84, 8, 2.8, AMBERF, True)
    z = 84
    for k, col in enumerate((BSL[0], BOX_[0], BOG[0])): tome(152, 7.6, z, 14-k*1.8, 8.4-k*.7, 2.6, .1-k*.13, col); z += 2.65
    sconce(43, 66, 10); sconce(121, 66, 10)

def cog_far():
    with painted(0, 90):
        bx(2, 162, 0, 19.4, 0, 26.6, WAL, 0); bx(0, 164, 0, 23.4, 26.6, 28.8, TOPC, 0)
        for a in (4, 22, 126, 144): bx(a, a+16, 19.4, 19.8, 5, 24, WALD, 0)
        bx(2, 162, 0, 3, 28.8, 78, '#33493a', 0, 'smooth'); bx(1, 163, 0, 13, 77.8, 84, TOPC, 0)
        for u in (4.6, 43, 121, 159.4): bx(u-1.8, u+1.8, 3, 9.6, 28.8, 78, WAL, 0)
        flat([(46, 32), (118, 32), (118, 72), (82, 76), (46, 72)], 3, 7, TOPC, 0); bx(49, 115, 7, 7.4, 35, 71, SLATE, 0, 'smooth')
        for u in (125, 130, 135): bx(u, u+4.6, 3, 9, 53.6, 65, BOX_[0] if u < 130 else BOG[0], 0, 'leather')
        bx(7.4, 40, 3, 9, 30, 45, TOPC, 0)
    for u, z, r in ((18, 63.4, 7.6), (34, 66.4, 3.8)): disc(u, 5, z, r, .8, IVORY, 'smooth', 8, 0)
    for u, z, h, c in ((31.6, 48, 9, MOSSF), (38, 48, 6, AMBERF), (152, 53.6, 8, TEAL), (128, 84, 11, MOSSF), (133, 38.6, 10, GLASS), (153.6, 28.8, 8, AMBERF), (10.6, 48, 4, BONE)):
        bx(u-3, u+3, 5 if u != 133 else 12, 11 if u != 133 else 18, z, z+h, c, 0, 'smooth')
    bx(68, 98, 7, 9, 90, 91.4, BRASS, 0, 'metal'); bx(80, 84, 6, 10, 84, 96, BRASS, 0, 'metal'); bx(17, 39, 7.6, 8.4, 92.6, 94, BRASS, 0, 'metal'); bx(27, 29, 7, 9, 84, 93, BRASS, 0, 'metal')
    bx(146, 158, 4, 11, 84, 92, BOX_[0], 0, 'leather')
    for u in (43, 121):
        with ext(e=.3): bx(u-1.8, u+1.8, 13, 16, 65, 69, '#cbb184', 0, 'smooth')

def chart(col, trim):  # 26 x 100: a linen chart between two turned rollers, hung from a brass nail
    bx(1.6, 24.4, .5, 1.5, 6, 94, col, .15, 'cloth')
    for z in (6, 94):
        cyl('wood', (13, 1.6, z), 1.25, 24, 8, .25, TOPC, 'u')
        for u in (1.0, 25): cyl('metal', (u, 1.6, z), 1.0, 1.0, 8, .2, BRASSD, 'u')
    ring('cloth', [(2.6, 9), (2.6, 91), (23.4, 91), (23.4, 9), (2.6, 9)], [(3.3, 9.7), (3.3, 90.3), (22.7, 90.3), (22.7, 9.7), (3.3, 9.7)], 1.3, 1.65, trim)
    for s in (-1, 1): tube('cloth', [(13+s*9, 1.6, 95), (13, 1.6, 99)], .22, 3, IVORYD, smooth=False)
    disc(13, 1.4, 99, .9, .8, BRASS, 'metal', 8, .1)

def proud(fn, dv):
    def f():
        with at(tr(0, dv, 0)): fn()
    return f

def skeleton():  # the anatomy chart: a great ape, few broad bones
    chart('#3b443d', '#9a8a68'); B = '#c4b693'; v = 2.3
    with at(tr(13, 2.6, 80), sc(1, .5, 1)):
        lathe('smooth', [(.3, -4.8), (3.4, -3.4), (4.6, -.4), (4.0, 2.8), (2.0, 4.6), (.3, 5)], 10, (0, 0, 0), B, jit=.02)
    bx(10.6, 15.4, 2, 3.8, 72.6, 77, B, 1.0, 'smooth')
    for s in (-1, 1): disc(13+s*1.75, 4.7, 80.2, 1.25, .5, '#2f2a24', 'smooth', 8, .1)
    bx(10.4, 15.6, 4.5, 4.9, 82.4, 83.4, '#a89a7c', .15, 'smooth')
    flat([(12.3, 77.2), (13.7, 77.2), (13, 79)], 4.6, 5.0, '#2f2a24', 0, 'smooth'); bx(11.2, 14.8, 3.7, 3.95, 74.6, 75.2, '#4a3c2c', 0, 'smooth')
    bx(12.3, 13.7, 1.5, 2.9, 45, 72.6, B, .4, 'smooth')  # the spine
    for k, (w, z) in enumerate(((6.2, 68), (6.8, 63.6), (6.6, 59.2), (5.4, 54.8))):
        for s in (-1, 1): tube('smooth', [(13+s*.6, v, z), (13+s*w*.82, v+.3, z+.3), (13+s*w, v+.2, z-1.9), (13+s*w*.66, v+.2, z-3.4)], .6, 4, B, n=2)
    for s in (-1, 1):
        tube('smooth', [(13, v, 71.2), (13+s*7.4, v+.3, 71.8)], .7, 4, B, smooth=False)
        P = [(13+s*8, 70.4), (13+s*9.6, 53), (13+s*9.2, 33)]  # an ape's long arm
        for a, b in zip(P, P[1:]): tube('smooth', [(a[0], v, a[1]), (b[0], v, b[1])], .72, 4, B, smooth=False)
        for p in P: disc(p[0], v-.6, p[1], 1.15, 1.4, B, 'smooth', 7, .3)
        for k in (-1, 0, 1): tube('smooth', [(13+s*9.2, v, 32.8), (13+s*9.2+k*1.2, v, 27+abs(k)*1.2)], .34, 3, B, smooth=False)
        flat([(13+s*.4, 46), (13+s*5.8, 49), (13+s*5.2, 43), (13+s*1.8, 40.6)][::s], 1.5, 3, B, .4, 'smooth')  # the hip
        for a, b in (((13+s*3.6, 43), (13+s*5, 29)), ((13+s*5, 29), (13+s*3.8, 16))):
            tube('smooth', [(a[0], v, a[1]), (b[0], v, b[1])], .85, 4, B, smooth=False); disc(b[0], v-.6, b[1], 1.2, 1.4, B, 'smooth', 7, .3)
        flat([(13+s*3.2, 16), (13+s*4.6, 16), (13+s*8, 12.4), (13+s*2.8, 13)][::s], 1.5, 3, B, .3, 'smooth')

def beaks():  # the chart of beaks: three great finches' heads, each beak made for its food
    chart('#cbbb94', '#7a3a2a'); bx(7, 19, 1.4, 1.75, 85, 86.8, '#4a3c2c', 0, 'smooth')
    for k, (l, h, col) in enumerate(((8.4, 6.4, '#5e4636'), (10.4, 2.8, '#3c3630'), (7, 4.4, '#7a5c40'))):
        z = 71-k*23; u = 8.6
        flat([(u-5, z-1), (u-4, z+4), (u-.4, z+5.6), (u+3.6, z+3.6), (u+4, z-2.6), (u+2, z-6.4), (u-4, z-7)], 1.5, 2.4, col, .35, 'cloth')
        flat([(u-3.4, z-1.4), (u+.4, z-.8), (u+3.6, z-3), (u+1.8, z-6), (u-3.4, z-6.4)], 2.3, 2.75, '#a8987a', .15, 'cloth')
        flat([(u+3.2, z+h/2), (u+3.2+l*.55, z+h*.3), (u+3.2+l, z-.12*h), (u+3.2, z-.1*h)], 1.6, 2.9, '#b8863c', .25, 'leather')
        flat([(u+3.2, z-.2*h), (u+3.2+l*.9, z-.22*h), (u+3.2+l*.45, z-h*.42), (u+3.2, z-h*.42)], 1.6, 2.6, '#80582a', .25, 'leather')
        disc(u+1.4, 2.4, z+1.6, 1.15, .4, IVORY, 'smooth', 10, .08); disc(u+1.6, 2.7, z+1.6, .7, .35, '#221a14', 'smooth', 8, .05)
        for j, l_ in enumerate((14, 9)): bx(6, 6+l_-k, 1.4, 1.72, z-10-j*2, z-9.3-j*2, '#6a5640', 0, 'smooth')

def banner():  # 24 x 30: a case with one great moth and two beetles, on slim brass feet
    for u in (4, 20):
        tube('metal', [(u, -1.4, .4), (u, 0, 2.8), (u, 0, 9)], .42, 4, BRASS, n=3); tube('metal', [(u, 4.4, .4), (u, 0, 2.8)], .42, 4, BRASS, n=3)
    with painted(8, 30):
        bx(1, 23, -1, 1.8, 8.6, 29.4, WAL, .4)
        ring('wood', [(1.3, 8.9), (1.3, 29.1), (22.7, 29.1), (22.7, 8.9), (1.3, 8.9)], [(2.9, 10.5), (2.9, 27.5), (21.1, 27.5), (21.1, 10.5), (2.9, 10.5)], 1.7, 3.0, TOPC)
    bx(2.6, 21.4, 1.7, 2.2, 10.2, 27.8, '#cbbb94', 0, 'parch')
    for m in (-1, 1):
        flat([(12+m*.4, 21.6), (12+m*5, 26), (12+m*8.2, 25.4), (12+m*6.6, 21.6), (12+m*2.4, 20)][::m], 2.2, 2.55, '#a4682e', 0, 'cloth')
        flat([(12+m*.4, 20.6), (12+m*5.4, 20), (12+m*5, 16.4), (12+m*1.8, 17)][::m], 2.2, 2.5, '#7a4a2a', 0, 'cloth')
        disc(12+m*5.6, 2.5, 23.8, .8, .25, '#c8a878', 'cloth', 8, 0)
        tube('leather', [(12, 2.7, 23.4), (12+m*1.2, 2.7, 25.2), (12+m*2.6, 2.7, 25.8)], .14, 3, INK, n=2)
        u = 12+m*6.6; disc(u, 2.2, 13.2, 1.5, .8, '#2f5a48' if m < 0 else '#4a3a5a', 'leather', 9, .3, 1.25); disc(u, 2.2, 15.5, .8, .7, INK, 'leather', 7, .2)
    flat([(12, 16.6), (12.7, 19), (12.5, 22.6), (12.9, 23.6), (12, 24.2), (11.1, 23.6), (11.5, 22.6), (11.3, 19)], 2.4, 3.2, '#3a2a1c', .2, 'leather')
    bx(9, 15, 2.9, 3.35, 9.1, 10.4, BRASS, .1, 'metal')

def honours():  # 72 x 7 x 96: the Fellows' board. The fields are where the app writes: title u 11..61 z 78..88.8, rows u 19..68
    with painted(0, 96):
        bx(1.6, 70.4, 0, 2.2, 3, 90, WAL, .3)
        for a in (.4, 68.6):
            bx(a, a+3, 0, 3.6, 3, 90, WALD, 0)
        bx(0, 72, 0, 4.6, 0, 3, TOPC, .7); bx(0, 72, 0, 4.8, 89.6, 91.6, TOPC, .6)
        flat([(3, 91.6), (69, 91.6)] + seg_arc(3, 69, 91.8, 4.0, 14)[::-1], 0, 3, WAL, .3)
        sweep('wood', [(u, 3, z) for u, z in seg_arc(3, 69, 91.8, 4.0, 10)], circ(.45, 4), (0, 1, 0), LIT)
        ring('wood', [(10, 77), (10, 89.4), (62, 89.4), (62, 77), (10, 77)], [(11.1, 78.1), (11.1, 88.5), (60.9, 88.5), (60.9, 78.1), (11.1, 78.1)], 2, 3.2, BRASSD)
        bx(11, 61, 2, 2.6, 78, 88.8, FIELD, 0, 'smooth')
        for k in range(4):
            z = 96-(11.5+8.5*k)*2
            bx(19, 68, 2, 2.6, z-14.6, z+.6, FIELD, 0, 'smooth')
            ring('wood', [(18.1, z-15.5), (18.1, z+1.2), (68.5, z+1.2), (68.5, z-15.5), (18.1, z-15.5)], [(19, z-14.6), (19, z+.3), (67.8, z+.3), (67.8, z-14.6), (19, z-14.6)], 2, 3.2, TOPC)
    spiral(36, 3.6, 93.4, 2.0, .6, BRASSL, 'metal')
    for k in range(4):  # a medallion a row, one great sign in each
        z = 96-(11.5+8.5*k)*2; m = z-7
        disc(11, 2.1, m, 5.6, 1, WALD, n=12, bev=0); hoop(11, 3.3, m, 4.9, .36, BRASS, 12)
        if k == 0:
            for j in range(2): bx(8.4+j*.9, 12.8+j*.9, 3+j*.4, 3.4+j*.4, m-3+j*.6, m+2.4+j*.6, IVORY if j else IVORYD, .1, 'parch')
        elif k == 1:
            for s in (-1, 1): bx(8.4, 13.6, 3, 4.4, m+s*3.1-.45, m+s*3.1+.45, BRASS, .2, 'metal')
            flat([(8.9, m+2.7), (13.1, m+2.7), (11.4, m), (13.1, m-2.7), (8.9, m-2.7), (10.6, m)], 3.2, 4.0, '#b8c4b0', .15, 'smooth')
        elif k == 2:
            flat([(8.6, m-3.6), (10, m-.2), (12.6, m+3), (14.6, m+3.8), (13.8, m+1), (11.6, m-1.6), (9.2, m-2.8)], 3.2, 3.7, IVORY, .15, 'smooth')
            tube('smooth', [(8, 3.9, m-4.2), (13, 3.9, m+2.4)], .2, 3, BRASSD, smooth=False)
        else: spiral(11, 3.6, m, 3.3, .95)

def honours_far():
    bx(0, 72, 0, 3, 0, 91.6, WAL, 0); flat([(3, 91.6), (69, 91.6), (54, 94.8), (36, 95.8), (18, 94.8)], 0, 3, WAL, 0)
    bx(11, 61, 2.9, 3.3, 78, 88.8, FIELD, 0, 'smooth')
    for k in range(4):
        z = 96-(11.5+8.5*k)*2; bx(19, 68, 2.9, 3.3, z-14.6, z+.6, FIELD, 0, 'smooth'); bx(7, 15, 2.9, 3.6, z-11, z-3, BRASSD, 0, 'metal')

# ---- the walls
def pilaster():  # 14 x 8 x 124: a slim walnut shaft, one long sunk field, a brass collar at the pipe
    with painted(0, 124):
        bx(.4, 13.6, 0, 7.6, 0, 5, WALD, .7); bx(1.2, 12.8, 0, 6.6, 5, 33, WAL, .4); field(2.6, 11.4, 9, 29.5, 6.6, WAL, TOPC, .6, .8, rise=2)
        bx(.2, 13.8, 0, 7.8, 33, 36, TOPC, .8)
        side([(0, 36), (5.6, 36), (4.6, 108), (0, 108)], 2.6, 11.4, WAL, .5)
        flat([(5.4, 42), (8.6, 42), (8.4, 100), (7, 102), (5.6, 100)], 4.9, 5.4, WALD, 0)
        bx(2, 12, 0, 5.8, 108, 110, TOPC, .5); bx(2.4, 11.6, 0, 5.2, 110, 118, WAL, .4)
        bx(1, 13, 0, 7, 118, 120.6, TOPC, .7); bx(.2, 13.8, 0, 7.9, 120.6, 124, WALD, .6)
    disc(7, 5.1, 114, 2.6, .7, BRASS, 'metal', 14, .2); spiral(7, 6.2, 114, 2.0, .55, BRASSL, 'metal')

def arc(c, z0, rx, rz, n=18): return [(c-rx*math.cos(math.pi*i/n), z0+rz*math.sin(math.pi*i/n)) for i in range(n+1)]
def gate():  # 64 x 20 x 60: a walnut doorcase, its opening u 16..48, a shallow fanlight over it
    c = 32
    with painted(0, 62):
        for s in (-1, 1):
            x = c+s*20.5
            bx(x-5.2, x+5.2, 0, 9, 0, 4.4, WALD, .7); bx(x-4.5, x+4.5, 0, 6.6, 4.4, 43.6, WAL, .25)
            field(x-2.9, x+2.9, 7, 40.6, 6.6, WAL, TOPC, .6, .8, rise=2.4)
            bx(x-5.2, x+5.2, 0, 8.6, 43.4, 46.4, TOPC, .7)
        bx(14.6, 49.4, 0, 6.6, 46.3, 48.6, TOPC, .3)
        O = arc(c, 48.4, 18.6, 10.6); I = arc(c, 48.4, 14.2, 7.6)
        ring('wood', O, I, 0, 6.4, WAL, jit=.025)
        sweep('wood', [(x, 6.6, z) for x, z in arc(c, 48.4, 18.4, 10.5)], circ(.7, 4), (0, 1, 0), LIT)
        flat([(29.8, 54.4), (34.2, 54.4), (35.2, 60.2), (28.8, 60.2)], 0, 7.6, TOPC, .5)
        bx(10, 54, 0, 19.4, 0, 1, '#453c36', .3, 'stone')
        for s in (-1, 1): flat([(c+s*25.4, 46.4), (c+s*25.4, 50.4), (c+s*21, 51.6), (c+s*16.6, 55.8), (c+s*13, 55.8), (c+s*13, 46.4)][::s], 0, 5, WAL, .4)  # the shoulders, behind the arch
    flat(arc(c, 48.4, 14.4, 7.8), 1, 2.4, PANE, 0, 'smooth')
    for k in (1, 2, 3, 4):
        a = math.pi*k/5; tube('wood', [(c, 2.8, 48.6), (c-14*math.cos(a), 2.8, 48.4+7.6*math.sin(a))], .26, 3, IVORYD, smooth=False)
    tube('wood', [(x, 2.8, z) for x, z in arc(c, 48.6, 6, 3.4, 8)], .3, 3, IVORYD, smooth=False)
    spiral(32, 8.0, 57.2, 2.0, .6, BRASSL, 'metal')
    for s in (-1, 1):  # a gas bracket on each jamb
        x = c+s*20.5
        disc(x, 7.2, 30.6, 1.5, .6, BRASS, 'metal', 10, .1); tube('metal', [(x, 7.8, 30.6), (x, 11, 30.4), (x, 11.6, 32.6)], .32, 4, BRASS, n=3)
        with ext(e=.14): lathe('smooth', [(.8, 0), (1.6, 1.1), (1.4, 2.3), (.55, 3.1)], 8, (x, 11.6, 32.8), '#cbb184', jit=0)
        flame(x, 12.8, 35.4, .65)
    bx(19, 45, 10, 18.6, .9, 1.5, OXD, .3, 'cloth'); bx(21, 43, 11.4, 17.2, 1.4, 1.7, OXBLOOD, 0, 'cloth')

def leaf():  # 16 x 47, hinged at u 0: two tall fields, the upper one arched, on both faces
    with painted(0, 47):
        bx(0, 15.96, -.6, .6, 0, 46.4, WAL, .25)
        for flip in (1, -1):
            with at(sc(1, flip, 1)):
                field(2, 13.9, 3.6, 19.6, .65, WAL, TOPC, .55, 1.0)
                field(2, 13.9, 27.4, 43.4, .65, WAL, TOPC, .55, 1.0, rise=2.6)
    for flip in (1, -1):
        with at(sc(1, flip, 1)):
            disc(13.6, .55, 23.4, 1.3, .35, BRASSD, 'metal', 10, .1); cyl('metal', (13.6, 1.4, 23.4), .75, 1.1, 8, .2, BRASSL, 'v')
            bx(.6, 15.4, .55, .85, .5, 2.6, BRASSD, .1, 'metal')
    for z in (6, 23, 40): cyl('metal', (.35, .7, z), .32, 3.4, 6, .1, BRASS)

def cog_mech():  # the tree of life in brass behind the chair, 36 x 3 x 36, centred
    c = 20
    disc(c, .1, 18, 17, .9, '#22332a', n=28, bev=.25)
    hoop(c, 1.4, 18, 16.9, .8, BRASS, 32); hoop(c, 1.4, 18, 14.9, .24, BRASSD, 28)
    R = random.Random(3)
    def limb(P, w): flat(P, 1.2, 2.0, BRASS, 0, 'metal')
    def branch(u, z, a, l, w, depth):
        u1, z1 = u+l*math.sin(a), z+l*math.cos(a); nu, nz = math.cos(a)*w, -math.sin(a)*w
        v = 1.9-depth*.16
        flat([(u-nu, z-nz), (u+nu, z+nz), (u1+nu*.62, z1+nz*.62), (u1-nu*.62, z1-nz*.62)], 1.0, v, BRASS if depth > 1 else BRASSL, 0, 'metal')
        if depth:
            for s in (-1, 1): branch(u1, z1, a+s*(.5+R.random()*.2)-a*.15, l*.76, w*.66, depth-1)
        else:
            flat([(u1+1.2*math.sin(a+q)*(1.6 if q == 0 else .8), z1+1.2*math.cos(a+q)*(1.6 if q == 0 else .8)) for q in (0, -1.6, 3.14, 1.6)], 1.3, 2.3, SAGE if R.random() < .45 else BRASSL, 0, 'metal')
    branch(c, 5, 0, 9, 1.2, 3)
    for s in (-1, 1): flat([(c+s*.6, 5.6), (c+s*4, 3.6), (c+s*9, 4.6), (c+s*4, 4.8), (c+s*.8, 7)][::s], 1.0, 1.8, BRASSD, 0, 'metal')

WALL = {
    'COGITATOR': (cogitator, (8500, 800), (0, 164, 0, 24, 0, 98), cog_far), 'HONOURS': (proud(honours, 1.2), (1500, 200), (0, 72, 0, 7, 0, 96), proud(honours_far, 1.2)),
    'HANGING': (proud(skeleton, 2.9), (1500, 260), (0, 26, 0, 9, 1, 100), None), 'HANGING_B': (proud(beaks, 2.9), (900, 240), (0, 26, 0, 9, 1, 100), None),
    'BANNER': (banner, (800, 200), (0, 24, -2, 5, 0, 30), None),
    'GATE': (gate, (2264, 420), (0, 64, 0, 20, 0, 60), None), 'LEAF': (leaf, (650, 120), None, None),
    'PILASTER': (pilaster, (700, 160), (0, 14, 0, 8, 0, 124), None), 'COG_MECH': (cog_mech, (1500, 300), (2, 38, 0, 3, 0, 36), None),
}
if __name__ == '__main__': build(WALL)
