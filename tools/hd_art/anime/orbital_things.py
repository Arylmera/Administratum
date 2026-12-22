# Orbital Station's furniture, drawn: a flight deck in off-white, navy and one orange line. One motif, the canted corner
# of the hull's hatches, cut on two opposite corners; slim splayed frames; few large masses.
import sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *

HULL, HULLD, HULLL, STEEL, DARK, INK = '#c2c5cc', '#939bae', '#d6d3cc', '#6f788c', '#363c4c', '#181d2a'
NAVY, DEEP, BLUE, SKY, ORANGE, ORANGED = '#2b3c60', '#141f3a', '#3f649c', '#7299c4', '#cf6c2e', '#98481f'
CYAN, ICE, GREEN, RED, CREAM, SAND, LAND = '#4fc0dc', '#cfeaf0', '#4f9470', '#c2463a', '#d8cfb8', '#b7a47e', '#4a8660'
LOW = [False]  # the far shape: the same masses, no bevel, no small things

def B(u0, u1, v0, v1, z0, z1, col=HULL, bev=.3, mat='smooth', jit=.025):
    if min(u1-u0, v1-v0, z1-z0) < .9 or LOW[0]: bev = 0
    box(mat, u0, u1, v0, v1, z0, z1, col, bev, jit=jit)
def cut(u0, u1, z0, z1, c=2.0, c2=None):  # the motif: top-left and bottom-right cut deep, the two others barely
    d = c*.28 if c2 is None else c2
    return [(u0+d, z0), (u1-c, z0), (u1, z0+c), (u1, z1-d), (u1-d, z1), (u0+c, z1), (u0, z1-c), (u0, z0+d)]
def P(pts, v0, v1, col=HULL, bev=.3, mat='smooth', jit=.025):  # a (u, z) outline from v0 to v1
    prism(mat, pts, v0, v1, 0 if LOW[0] or v1-v0 < .9 else bev, col, jit)
def F(u0, u1, z0, z1, v0, v1, col=HULL, c=2.0, bev=.3, mat='smooth', c2=None): P(cut(u0, u1, z0, z1, c, c2), v0, v1, col, bev, mat)
def top(pts, z0, z1, col=HULL, bev=.3, mat='smooth'):  # a plan outline (u, v), a flat slab
    with at(rot('x', math.pi/2)): prism(mat, pts, -z1, -z0, 0 if LOW[0] or z1-z0 < .9 else bev, col, .025)
def side(pts, u0, u1, col=HULL, bev=.25, mat='smooth'):  # a (v, z) outline from u0 to u1: an end frame
    with at(rot('z', math.pi/2)): prism(mat, [(-v, z) for v, z in pts], u0, u1, 0 if LOW[0] or u1-u0 < .9 else bev, col, .025)
def C(u, v, z, r, h, col=STEEL, ax=None, mat='smooth', seg=10, bev=.2):
    if LOW[0]:
        if r < 1.4: return
        seg, bev = 8, 0
    lathe(mat, [(r-min(bev, r*.3), -h/2), (r, -h/2+min(bev, h*.3)), (r, h/2-min(bev, h*.3)), (r-min(bev, r*.3), h/2)], seg, (u, v, z), col, ax, .02) if bev else lathe(mat, [(r, -h/2), (r, h/2)], seg, (u, v, z), col, ax, .02)
def T(pts, r, col=DARK, seg=5, mat='smooth', smooth=True):  # a cable, a strap: not drawn far
    if not LOW[0]: tube(mat, pts, r, seg, col, smooth=smooth, jit=.02)
def lamp(u, v, z, col=CYAN, r=.45, e=.18):
    if LOW[0]: return
    with ext(e=e): lathe('smooth', [(r, -.25), (r*.7, .3)], 8, (u, v, z), col, 'v', 0)
def screen(u0, u1, z0, z1, v, col=CYAN, k=0, c=0):  # live glass facing south; c: its corners cut as its bezel's are
    pts = cut(u0, u1, z0, z1, c) if c else [(u0, z0), (u1, z0), (u1, z1), (u0, z1)]
    add('screen', [(u, -v, z) for u, z in pts], [tuple(range(len(pts)))], [(k+(u-u0)/(u1-u0), (z-z0)/(z1-z0)) for u, z in pts], col, 0)
def monitor(u, v, z, w, h, k=0, col=CYAN, rz=0, arm=3.6, c=2.4):  # a thin head on a slim bent arm, its foot at (u, v, z)
    with at(tr(u, v, z), rot('z', rz)):
        C(0, -1.4, .35, 2.4, .7, DARK)
        side([(-2.6, .5), (-1.4, .5), (-2.6, arm), (-.9, arm+h*.6), (-2.0, arm+h*.6), (-3.9, arm)], -.7, .7, STEEL, .15)
        F(-w/2, w/2, arm, arm+h, -.9, .5, HULL, c)
        F(-w/2+.7, w/2-.7, arm+.7, arm+h-.7, .35, .8, INK, c*.8, .1)
        screen(-w/2+1.2, w/2-1.2, arm+1.2+c*.28, arm+h-1.2-c*.28, .95, col, k, c*.65)
        F(-w*.3, w*.3, arm+h*.22, arm+h*.8, -1.9, -.8, HULLD, 1.6)  # its back
        B(-w*.3+.6, w*.14, -2.2, -1.8, arm+h*.5, arm+h*.5+.9, ORANGE, 0)
def keys(cu, v0, z, w=14, d=6):  # the deck under the hands: a dark tray, three rows as strips, one orange
    u0, u1 = cu-w/2, cu+w/2
    top([(u0, v0), (u1, v0), (u1+.4, v0+d), (u0-.4, v0+d)], z-.05, z+.45, DARK, 0)
    if LOW[0]: return B(u0+.8, u1-.8, v0+1, v0+d-1, z+.4, z+.75, HULLD, 0)
    for k, (a, b) in enumerate(((u0+.8, u1-3.6), (u0+.8, u1-.8), (u0+1.8, u1-2.6))):
        y = v0+.7+k*(d-1.2)/3; B(a, b, y, y+(d-1.2)/3-.45, z+.4, z+.75, HULLD if k < 2 else HULL, 0)
    B(u1-3, u1-.8, v0+.7, v0+d/3-.1, z+.4, z+.8, ORANGE, 0)
def card(u, v, z, w=5.4, l=7, rz=0, head=ORANGE):  # a checklist on its board
    with at(tr(u, v, z), rot('z', rz)):
        B(-w/2, w/2, -l/2, l/2, 0, .35, SAND, 0, 'parch'); B(-w/2+.5, w/2-.5, -l/2+.9, l/2-.4, .3, .55, CREAM, 0, 'parch')
        B(-w*.22, w*.22, -l/2-.2, -l/2+1, .3, .85, STEEL, 0)
        if LOW[0]: return
        B(-w/2+1, w/2-1, -l/2+1.7, -l/2+2.5, .5, .62, head, 0)
        for k in range(2): B(-w/2+1, w/2-1.2-k*1.2, -l/2+3.6+k*1.5, -l/2+4.1+k*1.5, .5, .62, STEEL, 0)
def mug(u, v, z, col=ORANGE):
    C(u, v, z+1.5, 1.2, 3, HULLL, seg=10); C(u, v, z+1.6, 1.27, 1.1, col, seg=10, bev=0); C(u, v, z+3.1, .85, .25, DARK, seg=8, bev=0)
    T([(u+1, v, z+2.4), (u+2.1, v, z+1.8), (u+1.1, v, z+.8)], .28, HULLL)
def emblem(cx, cz, r, v, k=1):  # the mission's patch, all flat paint: a navy disc in an orange rim, the world, a craft, its track
    def circ_(rx, rz, n, x=0, z=0): return [(cx+x+rx*math.cos(2*math.pi*i/n), cz+z+(rz)*math.sin(2*math.pi*i/n)) for i in range(n)]
    n = 10 if LOW[0] else 28
    P(circ_(r, r, n), v, v+.7*k, ORANGE, 0); P(circ_(r*.86, r*.86, n), v, v+.9*k, HULLL, 0); P(circ_(r*.8, r*.8, n), v, v+1.1*k, NAVY, 0)
    q = r*.76; arc = [(cx+q*math.cos(a), cz+q*math.sin(a)) for a in np.linspace(math.radians(212), math.radians(328), 9)]
    P(arc + [(cx+q*.5, cz-q*.28), (cx, cz-q*.2), (cx-q*.5, cz-q*.28)], v, v+1.3*k, BLUE, 0)
    if not LOW[0]: P([(cx-r*.34, cz-r*.5), (cx-r*.1, cz-r*.36), (cx+r*.04, cz-r*.52), (cx-r*.16, cz-r*.66)], v, v+1.5*k, LAND, 0)
    P([(cx-r*.12, cz-r*.12), (cx+r*.12, cz-r*.12), (cx+r*.12, cz+r*.34), (cx, cz+r*.62), (cx-r*.12, cz+r*.34)], v, v+1.8*k, HULLL, 0)
    for s in (-1, 1): P([(cx+s*r*.11, cz+r*.06), (cx+s*r*.3, cz-r*.28), (cx+s*r*.11, cz-r*.16)], v, v+1.6*k, ORANGE, 0)
    if not LOW[0]:
        pts = [(cx+r*.66*math.cos(a), v+2.0*k, cz+r*.2*math.sin(a)+r*.2*math.cos(a)) for a in np.linspace(math.radians(175), math.radians(365), 15)]
        tube('smooth', pts, r*.032, 4, SKY, smooth=False, jit=0)

# ---- the workstations (top at 21, the hands at the deck: u W/2 ± 5, v 17 .. 23)
def binders(u, v, z, cols, h=9, d=9):
    for k, col in enumerate(cols):
        t = 2.4 + (k % 2)*.5; hh = h - (k % 3)*.8
        B(u, u+t-.15, v, v+d, z, z+hh, col, .3); B(u+.5, u+t-.6, v+d-.1, v+d+.25, z+hh*.55, z+hh*.8, CREAM, 0); u += t
    return u
def bag(u0, u1, v0, v1, z0, z1, col=HULL, strap=DARK):  # a soft stowage bag, one strap, its tag
    F(u0, u1, z0, z1, v0, v1, col, min(2.4, (z1-z0)*.3), .9, 'cloth', c2=1.0)
    m = u0+(u1-u0)*.36
    B(m-.6, m+.6, v0-.2, v1+.3, z0+.3, z1+.2, strap, 0, 'cloth')
    if not LOW[0]: B(u1-3.8, u1-1.6, v1, v1+.3, z0+(z1-z0)*.42, z0+(z1-z0)*.66, ORANGE if col != ORANGE else CREAM, 0)
def trestle(u0, u1, v0=3, v1=21.5, h=19.4):  # a splayed end frame: two slim legs and a rail
    side([(v0, 0), (v0+2.2, 0), (v0+4.6, h), (v0+2.4, h)], u0, u1, HULLD)
    side([(v1-2.2, 0), (v1, 0), (v1-2.6, h), (v1-4.8, h)], u0, u1, HULLD)
    side([(v0+2.2, 13.6), (v1-2.8, 13.6), (v1-3.2, 15.4), (v0+2.6, 15.4)], u0+.2, u1-.2, STEEL, .15)
    for v in (v0+1.1, v1-1.1): B(u0-.35, u1+.35, v-1.5, v+1.5, 0, .9, DARK, .25)
def cabinet(a, b, open_=True):  # the drawer cabinet: a canted shell, two drawers, on two short feet
    for u in (a+1, b-3): B(u, u+2, 4.5, 19, 0, 2.6, DARK, .4)
    F(a, b, 2.2, 19.2, 3, 20.4, HULL, 3.4, .5)
    F(a+1.3, b-1.3, 11.6, 17.4, 20.2, 21.0, HULLD, 1.6, .2)
    d = 1.8 if open_ else 0
    F(a+1.3, b-1.3, 4.4, 10.4, 20.2, 21.0+d, NAVY, 1.6, .2)
    for z, dv in ((15.4, 0), (8.6, d)): B(a+3.4, b-4.4, 20.9+dv, 21.7+dv, z, z+.9, ORANGE if z < 10 else DARK, .2)
    if open_ and not LOW[0]:
        for k, col in enumerate((CREAM, SKY, CREAM)): B(a+2.4+k*2.6, a+4.4+k*2.6, 20.6+.3*k, 21.2+.3*k, 10, 11.3+(k % 2)*.5, col, 0, 'parch')
def desktop(W):
    top([(0, 1), (W, 1), (W, 20.6), (W-3.4, 24), (3.4, 24), (0, 20.6)], 19.7, 21, HULL, .4)
    top([(1.6, 2.4), (W-1.6, 2.4), (W-1.6, 20), (W-4, 22.4), (4, 22.4), (1.6, 20)], 18.8, 19.75, NAVY, 0)
    B(3.4, W*.36, 23.6, 24.25, 19.9, 20.6, ORANGE, 0)
def headset(u, v, z):  # hung on the cabinet's flank
    B(u-.9, u+.3, v-.5, v+.5, z+1.6, z+2.6, DARK, 0)
    T([(u, v-2.6, z-2), (u+.5, v-2.2, z+1.2), (u+.6, v, z+2.6), (u+.5, v+2.2, z+1.2), (u, v+2.6, z-2)], .45, DARK)
    for s in (-1, 1): C(u+.3, v+s*2.7, z-3, 1.5, 1.3, ORANGE, 'u', seg=10, bev=.3)
def desk(lectern=False):
    W = 44 if lectern else 64; cu = W/2
    m0, a = (9.5, W-11.5) if lectern else (17, 47)
    desktop(W)
    trestle(2, 3.6); trestle(m0-1.6, m0)
    B(3.4, m0-1.4, 5, 18.5, 4.6, 5.7, STEEL, .2)
    if lectern: bag(3.9, m0-1.8, 7, 17, 5.7, 11.8, ORANGE, HULLL)
    else:
        binders(4.6, 8, 5.7, (NAVY, HULLL, BLUE), 8.6)
        bag(12.2, 15.4, 9, 18, 5.7, 11, ORANGE, HULLL) if not LOW[0] else B(12.2, 15.4, 9, 18, 5.7, 11, ORANGE, 0)
    cabinet(a, W-1.5, not lectern)
    # behind the knees: one navy screen panel, hung under the top, its cut corner and a small patch
    F(m0-.4, a+.4, 8.6, 18.9, 2.6, 3.8, NAVY, 4.2, .25)
    B(m0+2, m0+(a-m0)*.45, 3.75, 4.1, 10.6, 11.5, ORANGE, 0)
    if not LOW[0]:
        if not lectern: emblem(a-7, 14, 3.2, 3.8, .35)
        T([(m0+4, 4, 19), (m0+4.4, 5, 8), (m0+2, 6, 1.2), (m0-4, 4, .5)], .42, INK)
    keys(cu, 16.8, 21, 13 if lectern else 15)
    if lectern:
        monitor(10, 7, 21, 15.5, 11.5, 1, CYAN, .22, 4.6, 2.6)
        card(36.5, 16, 21.05, 5.4, 7.4, -.28, BLUE); mug(35.5, 6.5, 21)
        C(29, 5, 21.6, 1.7, 1.2, DARK); T([(29, 5, 22), (29.4, 5, 29), (31, 6.4, 33)], .32, STEEL); C(31.3, 6.7, 33.4, 1.0, 2, ORANGE, 'v', seg=8)
        return
    monitor(15.5, 7.5, 21, 20, 13.5, 0, CYAN, .2, 4.4, 3.0)
    # the instrument wedge, low and slanted, to the other side of the sitter
    with at(tr(48.5, 7, 21), rot('z', -.2)):
        side([(-3.6, 0), (4.4, 0), (4.4, 2.2), (-1.4, 7.4), (-3.6, 7.4)], -7, 7, HULL, .4)
        with at(tr(0, 1.5, 4.8), rot('x', -.84)):  # its slanted face: local v out of it, z up it
            B(-6.1, 1.6, -.1, .5, -2.9, 2.9, INK, 0); screen(-5.6, 1.1, -2.4, 2.4, .56, GREEN, 2)
            for k, col in enumerate((ORANGE, HULLD)): C(4.2, .7, 1.4-k*3, 1.25, 1, col, 'v', seg=10)
        B(-7.1, -6.2, -3.7, 3.2, 1.2, 2.2, ORANGE, 0)
        F(-5.6, 5.6, 1.4, 6, -4.1, -3.5, NAVY, 2, .15); B(-4, 0, -4.4, -4, 2.6, 3.4, ORANGE, 0)
        T([(5.6, -2.8, 7), (5.7, -2.9, 14.5)], .28, STEEL, smooth=False); lamp(5.7, -2.6, 14.9, ORANGE, .7)
    card(20.5, 18.5, 21.05, 5.6, 7.6, .24)
    mug(56.5, 17.5, 21)
    with at(tr(48, 18.6, 21.05), rot('z', -.3)):
        F_ = B(-3.6, 3.6, -2.4, 2.4, 0, .7, NAVY, 0); quad('screen', [(-3, 1.8, .76), (3, 1.8, .76), (3, -1.8, .76), (-3, -1.8, .76)], ((1, 0), (2, 0), (2, 1), (1, 1)), CYAN)
    headset(63.2, 12, 14)

def console():  # an adept's stand: 28 x 14 x 20, one bent blade leg, a thin slanted deck, a slim glass
    B(5, 23, 2, 12.6, 0, 1, DARK, .3)
    side([(3, .8), (7.6, .8), (6.2, 5), (9.4, 9), (5.8, 9), (2.8, 5)], 11.4, 16.6, HULLD, .3)
    with at(tr(14, 8.6, 10), rot('x', .12)):
        top([(-11.6, -3.6), (11.6, -3.6), (11.6, 2.4), (9, 4.6), (-9, 4.6), (-11.6, 2.4)], -.8, .5, HULL, .35)
        keys(-1.6, -1.6, .5, 13, 5)
        B(7, 9.6, -.8, 1.8, .45, 1.1, DARK, 0); C(8.3, .6, 1.5, .8, 1, ORANGE, seg=8)
        B(-9, -1, 4.3, 4.8, -.4, .2, ORANGE, 0)
    F(3.2, 23.6, 9.8, 19.8, 2.4, 3.8, HULL, 2.8, .35); F(4, 22.8, 10.6, 19, 3.6, 4.1, INK, 2.2, .1)
    screen(4.8, 22, 11.4, 18.2, 4.2, CYAN, 1, 1.8)
    B(9, 19, 1.8, 2.5, 13, 16.4, HULLD, .2)
    lamp(21.6, 4.4, 10.3, GREEN, .35)
    T([(17, 2.6, 11), (20, 3, 5), (19, 4, .9)], .34, INK)

def roomcog():  # a department's computer: 32 x 10 x 24, a canted cabinet on two feet, one wide glass, three dials
    for u in (3, 26): B(u, u+3, .8, 9.4, 0, 2.6, DARK, .45)
    F(.6, 31.4, 2.2, 22.4, .6, 7.6, HULL, 5, .5, c2=1.2)
    F(2.6, 21.4, 7.6, 19.6, 7.2, 8.2, INK, 2.6, .15); screen(3.6, 20.4, 8.8, 18.4, 8.3, CYAN, 0, 2.0)
    F(23, 29.6, 6.4, 19.6, 7.2, 8.1, NAVY, 2.2, .15)
    for z, r, col in ((16.8, 1.5, HULLL), (13, 1.5, HULLL), (9.2, 1.2, ORANGE)): C(26.3, 8.5, z, r, .9, col, 'v', seg=12)
    for k in range(3): B(4+k*5.4, 8.2+k*5.4, 7.3, 8.0, 3.8, 5.2, DARK, 0)
    B(1.6, 15, 7.4, 8.1, 20.3, 21.1, ORANGE, 0)
    F(7, 21, 22.2, 23.8, 1.6, 6, HULLD, 1.2, .25); lamp(19, 6.2, 23, ORANGE, .45)
    T([(30.6, 4, 16), (31.6, 5.4, 9), (30.4, 8, 1)], .4, INK)

# ---- storage and clutter
def tank(u, v, z, r, h, col=HULL, band=ORANGE):
    if LOW[0]: B(u-r*.9, u+r*.9, v-r*.9, v+r*.9, z, z+h, col); return B(u-r, u+r, v-r, v+r, z+h*.55, z+h*.69, band)
    C(u, v, z+h/2, r, h, col, seg=12, bev=r*.4); C(u, v, z+h*.62, r+.14, h*.14, band, seg=12, bev=0); C(u, v, z+h+.5, r*.4, 1, DARK, seg=8)
def case(u0, u1, v0, v1, z0, z1, col=HULL, stripe=ORANGE):  # a hard case, its lid's seam, a latch
    F(u0, u1, z0, z1, v0, v1, col, 1.8, .45, c2=.6)
    B(u0-.15, u1+.15, v0-.1, v1+.15, z1-(z1-z0)*.3, z1-(z1-z0)*.3+.6, DARK, 0)
    if LOW[0]: return
    m = (u0+u1)/2; B(m-1.2, m+1.2, v1, v1+.6, z1-(z1-z0)*.45, z1-(z1-z0)*.16, STEEL, 0); B(u0+1.2, u0+1.2+min(3.4, (u1-u0)*.4), v1-.1, v1+.3, z0+1.2, z0+2.6, stripe, 0)
def shelf(b=False):  # an open rack: canted end plates, three decks, a few large loads: 64 x 10 x 42
    end = [(0, 0), (9.6, 0), (9.6, 36), (6.4, 41.4), (0, 41.4)]
    for u in (0, 31.1, 61.8): side(end, u, u+2.2, HULL if u != 31.1 else HULLD, .35)
    B(1.4, 62.6, 0, .9, 1, 40.6, NAVY, 0)
    for z, v1 in ((1.2, 9), (20.2, 9), (39.8, 6.2)): B(1.2, 62.8, 0, v1, z, z+1.6, HULLD, .25)
    B(2.2, 31.1, 8.6, 9.5, 1.5, 2.5, ORANGE, 0); B(33.3, 61.8, 8.6, 9.5, 20.5, 21.5, BLUE, 0)
    y0, y1 = 2.8, 21.8
    if not b:
        bag(3, 17.4, 1.2, 8.2, y0, 17, HULL); case(18.2, 30.4, 1.2, 8, y0, 11.4, NAVY); case(19.4, 29.4, 1.2, 7.4, 11.5, 17.6, HULLL, BLUE)
        for u in (37, 44.4): tank(u, 4.8, y0, 3.3, 12.6 if u < 40 else 11)
        bag(49.4, 60.6, 1.2, 8, y0, 13, ORANGE, HULLL)
        case(3.4, 15, 1.2, 8, y1, 31, HULLL); bag(16.4, 29.8, 1.2, 8.4, y1, 37, BLUE, HULLL)
        bag(34.6, 47, 1.2, 7.8, y1, 33.6, HULL); case(48.4, 60.8, 1.2, 8.2, y1, 29.4, HULLD); tank(54, 4.6, 29.5, 2.4, 7.6, HULL, GREEN)
    else:
        case(3, 16, 1.2, 8.4, y0, 10.8, HULL); case(3.6, 15.4, 1.2, 8, 10.9, 17.4, HULLD, BLUE); bag(17.2, 30.4, 1.2, 8, y0, 15.4, BLUE, HULLL)
        bag(34.4, 50, 1.2, 8.6, y0, 17.6, HULL); tank(56, 4.8, y0, 3.6, 12, ORANGE, HULLL)
        for k, u in enumerate((5.4, 12.2, 19)): tank(u, 4.6, y1, 2.9, (13, 14.4, 10.6)[k], HULL, (GREEN, BLUE, ORANGE)[k])
        bag(23.4, 30.6, 1.2, 7.6, y1, 30.4, ORANGE, HULLL); case(34.6, 47.6, 1.2, 8.2, y1, 32.6, NAVY); case(36, 46, 1.2, 7.6, 32.7, 38, HULLL); bag(49, 60.6, 1.2, 8.2, y1, 35, HULLD)
def shelf_archive():  # the cartridge rack: 32 x 6 x 40
    B(0, 32, 0, 1, 0, 37, DEEP, 0)
    for u in (0, 30): side([(0, 0), (6, 0), (6, 34), (3.6, 39.6), (0, 39.6)], u, u+2, HULL)
    for z in (1, 10.4, 19.8, 29.2): B(1.6, 30.4, 0, 5.8, z, z+1.2, HULLD, .2)
    if not LOW[0]: B(1.6, 30.4, 0, 4.2, 37.6, 39.4, HULLD, .2)
    for z, row in ((2.2, ((2.6, 4, HULLL, ORANGE), (6.8, 4, HULL, ORANGE), (11, 4, HULLD, BLUE), (20, 9, NAVY, SKY))),
                   (11.6, ((2.6, 8.6, BLUE, CREAM), (15, 3.6, HULL, GREEN), (19, 3.6, HULL, GREEN), (23, 3.6, HULLL, ORANGE))),
                   (21, ((3.4, 3.6, HULL, BLUE), (7.4, 3.6, HULLL, ORANGE), (17.6, 11.6, HULLD, ORANGE))),
                   (30.4, ((2.8, 10, HULL, GREEN), (20, 4, ORANGE, CREAM), (24.6, 4, HULLL, BLUE)))):
        for u, w, col, tab in row:
            if LOW[0]: B(u, u+w-.3, .9, 4.8, z, z+6.6, col); continue
            F(u, u+w-.3, z, z+6.6, .9, 4.8, col, 1.4, 0); B(u+.8, u+w-1.4, 4.7, 5.15, z+1.6, z+3, tab, 0)
    if not LOW[0]: B(3, 14, 5.6, 6, 38, 38.9, ORANGE, 0)
    lamp(27, 4.6, 38.5, CYAN, .5)
def binder(u, v, z, l, w, h, col, rz=0):  # lying: its covers, the page edges, a label on the spine
    with at(tr(u, v, z), rot('z', rz)):
        if LOW[0]: return B(-l/2, l/2, -w/2, w/2, 0, h, col, 0)
        for a, b in ((0, h*.24), (h*.76, h)): B(-l/2, l/2, -w/2, w/2, a, b, col, 0)
        B(-l/2, -l/2+1.1, -w/2, w/2+.1, 0, h+.02, col, .3); B(-l/2+1, l/2-.5, -w/2+.4, w/2-.5, h*.22, h*.78, CREAM, 0, 'parch')
        B(-l*.24, l*.24, w/2+.02, w/2+.35, h*.02, h*.26, HULLL, 0)
def paper_stack():  # 16 x 14 x 24: flight binders, a checklist on top
    z = 0
    for k, (col, h, du, rz) in enumerate(((NAVY, 3.5, 0, .05), (HULLD, 3, .5, -.12), (BLUE, 3.8, -.4, .08), (ORANGE, 2.7, .6, .2), (HULL, 3.6, -.2, -.05))):
        binder(8+du, 7, z, 11.6, 9, h, col, rz); z += h+.06
    card(8.3, 7, z, 7, 9, .34, BLUE)
def scroll_pile():  # sample canisters in a low cradle: 36 x 10 x 14
    def can(u, z, col, l=15, r=3.6):
        if LOW[0]: B(u-l/2, u+l/2, 5-r, 5+r, z-r, z+r, HULL); return B(u-l*.28, u-l*.08, 5-r-.15, 5+r+.15, z-r-.15, z+r+.15, col)
        C(u, 5, z, r, l, HULL, 'u', seg=10, bev=.7)
        C(u-l*.18, 5, z, r+.12, l*.2, col, 'u', seg=10, bev=0)
        for x in (u-l/2+1, u+l/2-1): C(x, 5, z, r+.2, 1.3, STEEL, 'u', seg=10, bev=0)
        C(u+l/2+.5, 5, z, r*.4, 1, DARK, 'u', seg=8)
    can(8.6, 3.9, ORANGE); can(26, 3.9, BLUE, 16); can(16.4, 9.9, GREEN, 13, 3.3)
    for u in (3.4, 30.6): side([(1, 0), (9, 0), (8, 2), (2, 2)], u, u+1.4, DARK, .2)
def books():  # manuals: 20 x 14 x 18, standing, one leaning, one lying
    u = 1
    for col, w, h in ((NAVY, 3.8, 15.4), (HULL, 4.6, 17), (ORANGE, 3.4, 13.4)):
        F(u, u+w-.2, 0, h, 2.6, 11.6, col, 1.3, .3); B(u+.6, u+w-.8, 11.5, 12.0, h-5, h-3.4, CREAM if col != HULL else NAVY, 0); u += w
    with at(tr(u+2.6, 0, 0), rot('y', -.2)): F(0, 3.6, 0, 13.6, 3, 11, BLUE, 1.2, .3); B(.6, 2.8, 10.9, 11.4, 8.4, 10, CREAM, 0)
    B(u+1, u+6.6, 4, 12, 0, .8, DARK, 0)
def crate():  # a hard cargo case: 28 x 24 x 24
    for u in (1, 23):
        for v in (2.4, 17.6): B(u, u+4, v, v+4, 0, 2.4, DARK, .5)
    F(1.4, 26.6, 1.4, 13.4, 2.6, 21.4, HULLD, 3.6, .7, c2=1.2)
    F(1, 27, 14, 22, 2.2, 21.8, HULL, 3.6, .7, c2=1.2)
    B(1.8, 26.2, 3, 21, 13.2, 14.2, DARK, 0)
    for u in (5, 20.6): B(u, u+2.4, 21.2, 22.8, 11.4, 16.6, STEEL, .3)
    for k in range(3): P([(10+k*3.4, 4), (11.8+k*3.4, 4), (14.2+k*3.4, 9), (12.4+k*3.4, 9)], 21.2, 21.75, ORANGE, 0)
    B(10, 18, 21.6, 22.2, 17.4, 19.6, CREAM, 0); B(11, 15, 22.1, 22.4, 18.1, 18.9, NAVY, 0)
    T([(9, 12, 21.6), (10.4, 12, 23.4), (17.6, 12, 23.4), (19, 12, 21.6)], .6, DARK, 6, smooth=False)
def candles():  # a floor light bar on a slim post: 24 x 24 x 18, lit at z 14.4
    for a in (0, 2.1, 4.2):
        with at(tr(12, 12, 0), rot('z', a+.5)): side([(.6, .0), (6.4, 0), (6.4, .8), (.6, 2.6)], -.6, .6, DARK, .15)
    C(12, 12, 6.8, .7, 11.6, STEEL, seg=8); C(12, 12, 9, 1.2, 1.4, ORANGE, seg=8)
    F(3, 21, 12.2, 17, 10, 12.2, HULLD, 2.0, .35)
    with ext(e=.06): F(3.8, 20.2, 13, 16.2, 12.1, 13.2, '#a9cfe6', 1.4, .2)
    with ext(e=.06): F(3.8, 20.2, 13, 16.2, 9.3, 10.1, '#a9cfe6', 1.4, 0)
    for u in (1.8, 20.6): B(u, u+1.6, 9.6, 13.6, 12.6, 16.6, DARK, .4)
def brazier():  # the air heater: 2 .. 16 x 0 .. 14 x 0 .. 26
    for u in (3.4, 12.4): B(u, u+2.2, 3, 11, 0, 1.8, DARK, .4)
    F(2.8, 15.2, 1.6, 20, 2.4, 11, HULL, 3.4, .6, c2=1)
    F(4.2, 13.8, 4, 11.6, 10.8, 11.6, DARK, 2, .1)
    for k in range(3):
        with ext(e=.09 - k*.01): B(5.2, 12.8, 11.4, 12, 5+k*2.2, 6.2+k*2.2, '#e8702c', 0)
    B(4.4, 11, 10.8, 11.7, 14, 15, NAVY, 0); C(6, 11.4, 17.2, 1.2, .9, HULLL, 'v'); lamp(12.6, 11.3, 17.2, GREEN, .55)
    B(2.7, 15.3, 2.3, 11.1, 12.4, 13.2, ORANGE, 0)
    F(4.4, 13.6, 20, 21.8, 3.6, 9.6, HULLD, 1.2, .25); T([(12, 6, 21.6), (12, 6, 25)], .3, STEEL, smooth=False); lamp(12, 6.3, 25.2, ORANGE, .6)

# ---- the galley
def recaff():  # the dispenser: 32 x 16 x 36, a tall canted body, its niche, two tanks on one side
    B(1.6, 30.4, 1.6, 13.4, 0, 2.2, NAVY, .4)
    F(3, 22.6, 2, 34, 1.6, 9.4, HULL, 5, .6, c2=1.2)
    F(5.4, 19, 5, 18.6, 9.2, 10.2, INK, 3, .15)
    B(6, 18.4, 9.6, 13.6, 4.6, 5.8, STEEL, .2)
    C(12.2, 11.4, 16.4, 1.5, 2.4, STEEL, seg=10); C(12.2, 11.6, 8.2, 1.9, 4.6, HULLL, seg=10, bev=.5); C(12.2, 11.6, 8.6, 2.02, 1.5, BLUE, seg=10, bev=0)
    F(5.4, 19.4, 22, 29.6, 9.2, 10, DARK, 2, .15); screen(6.6, 18.2, 23.2, 28.4, 10.1, CYAN, 0, 1.5)
    B(5.4, 13, 9.3, 10, 31, 32, ORANGE, 0); lamp(19, 9.7, 31.4, GREEN, .5)
    for z, col in ((2.2, ORANGE), (16.4, BLUE)): tank(26.8, 6.4, z, 3.8, 12, HULLL, col)
    B(22.4, 24, 3, 8, 6, 26, HULLD, .25)
    T([(26.8, 6.4, 29.6), (25, 7, 33.4), (21, 7, 33.6)], .5, STEEL)
    F(6, 18, 33.8, 35.6, 2.6, 7.4, HULLD, 1.2, .25)
def bench():  # 92 x 9 x 9
    for u in (10, 46, 82):
        side([(1.4, 0), (3.2, 0), (4, 5.8), (5, 5.8), (5.8, 0), (7.6, 0), (6.6, 6.4), (2.4, 6.4)], u-1, u+1, HULLD, 0) if not LOW[0] else B(u-1, u+1, 2.4, 6.6, 0, 6, HULLD)
    B(0, 92, 1.4, 7.6, 5.6, 6.8, HULL, .3)
    for u0, u1 in ((2, 29), (30.4, 59), (60.4, 90)): F(u0, u1, 6.6, 8.9, .9, 8.1, NAVY, 1.4, .3, 'cloth') if not LOW[0] else B(u0, u1, .9, 8.1, 6.6, 8.9, NAVY)
    if not LOW[0]: B(68, 72.6, .7, 8.4, 8.7, 9.15, ORANGE, 0, 'cloth')
def table():  # 92 x 22 x 21
    for u in (14, 78):
        side([(5, 0), (17, 0), (13.6, 2.2), (13, 16), (16, 18), (6, 18), (9, 16), (8.4, 2.2)], u-1.8, u+1.8, HULLD, .35)
    B(14, 78, 9.6, 12.4, 6, 8, STEEL, .3)
    top([(0, 4), (3, 1), (89, 1), (92, 4), (92, 18), (89, 21), (3, 21), (0, 18)], 17.9, 20, HULL, .4)
    B(5, 87, 20.8, 21.5, 18.4, 19.4, BLUE, 0); B(3, 18, .5, 1.2, 18.4, 19.4, ORANGE, 0)
    for u, col, w, rz in ((17, GREEN, 9, .03), (47, ORANGE, 10, -.1), (73, BLUE, 8.4, .06)):
        if LOW[0]: B(u-w, u+w, 6.4, 16.4, 20, 20.6, NAVY); B(u-w+2, u-1, 8, 14, 20.5, 21.2, col); continue
        with at(tr(u, 11.4, 20), rot('z', rz)):
            top([(-w, -5), (w-1.6, -5), (w, -3.4), (w, 5), (-w+1.6, 5), (-w, 3.4)], -.05, .65, NAVY, 0)
            B(-w+1.2, -1, -3.4, 2.6, .5, 1.1, HULLL, 0); B(-w+2.4, -2.4, -2.2, 1.2, 1.0, 1.35, col, 0)
            C(w-3.4, -1.6, 1.5, 1.6, 1.8, HULLL, seg=10); C(w-3.4, -1.6, 2.45, 1.15, .2, DARK, seg=8, bev=0)
    if not LOW[0]: C(62, 9, 21, 1.6, 2, BLUE, seg=10); card(32, 9, 20.05, 5, 7, .4)

# ---- the director's post
def lord_desk():  # 88 x 26 x 22, its top at 17.5: a faceted command desk, three reclined screens, keys at the middle
    top([(0, 6), (6, 3), (82, 3), (88, 6), (88, 21), (80, 25.4), (8, 25.4), (0, 21)], 15.2, 17.5, HULL, .5)
    top([(2, 6.6), (6.6, 4.4), (81.4, 4.4), (86, 6.6), (86, 20), (79, 23.6), (9, 23.6), (2, 20)], 13.8, 15.25, NAVY, 0)
    for u0, u1, c in ((3, 25, 4.5), (63, 85, 4.5)):
        F(u0, u1, 1.2, 14, 6, 21.6, HULL, c, .7, c2=1.4)
        B(u0+2, u1-2, 7, 20, 0, 1.4, DARK, .4)
        F(u0+2.4, u1-2.4, 3.6, 11.6, 21.4, 22.2, HULLD, 2.6, .2); B(u0+6, u1-9, 22.1, 22.7, 8.8, 9.8, DARK, 0)
    F(28, 60, 3.6, 14, 18.6, 20.4, NAVY, 5.5, .35)
    if not LOW[0]: emblem(44, 9, 4.4, 20.3, .5)
    for u in (30, 56): B(u, u+2, 8, 18, 0, 14, HULLD, .3)
    B(8, 34, 25.0, 25.9, 15.7, 16.7, ORANGE, 0)
    for k, (u, w, h, rz, col) in enumerate(((17, 18, 5.6, .2, CYAN), (44, 22, 6.0, 0, GREEN), (71, 18, 5.6, -.2, CYAN))):
        with at(tr(u, 7.4, 17.5), rot('z', rz)):
            B(-3, 3, -2.6, 2, 0, 1, DARK, .2)
            with at(tr(0, 0, .8), rot('x', -.56)):  # reclined, so the hall reads it
                F(-w/2, w/2, 0, h, -.9, .5, HULL, 2.2, .3); F(-w/2+.8, w/2-.8, .7, h-.7, .35, .8, INK, 1.6, .1)
                screen(-w/2+1.4, w/2-1.4, 1.4, h-1.4, .92, col, k, 1.1)
                B(-w*.22, w*.22, -1.3, -.85, h*.42, h*.6, ORANGE, 0)
    keys(44, 16, 17.5, 18, 6.4)
    if not LOW[0]:
        card(26, 18, 17.55, 6, 8, .22); card(62, 18.6, 17.55, 6, 8, -.3, BLUE); mug(80, 17, 17.5)
        for k, col in enumerate((ORANGE, HULLD, RED)): C(10+k*3.4, 17.4, 18.2, 1.2, 1.5, col, seg=10)
    B(7.6, 19, 14.8, 20, 17.4, 17.9, DARK, 0)
def throne():  # the command chair: 2 .. 38 x 0 .. 24 x 0 .. 40, its seat at 12.4
    top([(12, 7), (16, 4), (24, 4), (28, 7), (28, 19), (24, 22), (16, 22), (12, 19)], 0, 1.4, DARK, .4)
    lathe('smooth', [(4.6, 1.2), (2.4, 3.4), (2.0, 7), (3.4, 8.8)], 10, (20, 13, 0), STEEL, jit=.02)
    top([(9, 6), (31, 6), (31, 19), (28, 23), (12, 23), (9, 19)], 8.4, 10.6, HULL, .5)
    top([(11, 7), (29, 7), (29, 19.4), (27, 22), (13, 22), (11, 19.4)], 10.5, 12.4, NAVY, .6, 'leather')
    B(12, 20, 22.7, 23.4, 9, 10, ORANGE, 0)
    side([(5.4, 9), (8.4, 9), (6, 24), (3.8, 39), (2, 39), (2.6, 22)], 15, 25, HULLD, .35)  # the spine
    F(11, 29, 13.4, 33, 4.4, 6.8, HULL, 5, .6, c2=1.4)
    F(13.2, 26.8, 15.2, 31, 6.6, 8, NAVY, 3.6, .5, 'leather')
    if not LOW[0]: B(19.6, 20.4, 7.9, 8.3, 16, 30, DEEP, 0)
    F(13, 27, 34, 40, 2.4, 5.6, HULL, 2.8, .45); F(14.6, 25.4, 34.8, 38.4, 5.4, 6.4, NAVY, 1.6, .35, 'leather')
    if not LOW[0]: B(15, 21, 6.2, 6.6, 38.6, 39.4, ORANGE, 0)
    for u, s in ((5.4, -1), (34.6, 1)):
        side([(7, 17.4), (22, 17.4), (23.4, 19.4), (8.6, 19.4)], u-2.4, u+2.4, HULL, .4)
        B(u-1.9, u+1.9, 9, 17.6, 19.3, 20.4, NAVY, .4, 'leather')
        side([(9, 9.4), (12, 9.4), (16.4, 17.6), (13.4, 17.6)], u-.8 - s*2, u+.8 - s*2, STEEL, .2)
        B(u - s*2 - 3*(s < 0), u - s*2 + 3*(s > 0), 8, 14, 8.6, 9.8, STEEL, .2)
        C(u - .5, 20.6, 20.6, .8, 2.4, ORANGE if s > 0 else HULLD, seg=8)
        if s < 0: B(u-1.6, u+1.2, 18.6, 21.6, 19.3, 20, DARK, 0); lamp(u-.4, 21.8, 19.9, CYAN, .4)

PIECES = {
    'desk': (desk, (4200, 1300), (0, 64, 0, 24, 0, 42)), 'lectern': (lambda: desk(True), (3200, 1000), (0, 44, 0, 24, 0, 42)),
    'console': (console, (1700, 350), (0, 28, 0, 14, 0, 20)), 'roomcog': (roomcog, (1600, 350), (0, 32, 0, 10, 0, 24)),
    'SHELF': (shelf, (3200, 550), (0, 64, 0, 10, 0, 42)), 'SHELF_B': (lambda: shelf(True), (3200, 550), (0, 64, 0, 10, 0, 42)),
    'SHELF_ARCHIVE': (shelf_archive, (1300, 260), (0, 32, 0, 6, 0, 40)),
    'PAPER_STACK': (paper_stack, (900, 200), (0, 16, 0, 14, 0, 24)), 'SCROLL_PILE': (scroll_pile, (1400, 280), (0, 36, 0, 10, 0, 14)),
    'BOOKS': (books, (800, 180), (0, 20, 0, 14, 0, 18)), 'CRATE': (crate, (1600, 300), (0, 28, 0, 24, 0, 24)),
    'CANDLES': (candles, (1100, 250), (0, 24, 0, 24, 0, 18)), 'BRAZIER': (brazier, (1300, 280), (2, 16, 0, 14, 0, 26)),
    'RECAFF': (recaff, (2000, 400), (0, 32, 0, 16, 0, 36)), 'BENCH': (bench, (500, 140), (0, 92, 0, 9, 0, 9)), 'TABLE': (table, (1600, 320), (0, 92, 0, 22, 0, 21)),
    'LORD_DESK': (lord_desk, (3600, 650), (0, 88, 0, 26, 0, 22)), 'THRONE': (throne, (2600, 450), (2, 38, 0, 24, 0, 40)),
    'MAILBOX': (None, (1100, 250), (0, 20, 0, 19, 0, 32)),
}
def mailbox():  # the petitions' pillar: 20 x 19 x 32, an eight-sided post under a canted cap
    def oct_(r, v=9.5): return [(10+r*math.cos(math.pi*(k+.5)/4), v+r*math.sin(math.pi*(k+.5)/4)) for k in range(8)]
    top(oct_(9.2), 0, 1.6, DARK, .4); top(oct_(7.6), 1.5, 3.4, NAVY, .3)
    top(oct_(6.4), 3.2, 22.6, HULL, .5)
    if not LOW[0]: top(oct_(6.8), 8, 9.4, ORANGE, 0)
    top(oct_(8.2), 22.4, 24.6, NAVY, .4)
    lathe('smooth', [(7.6, 24.4), (6.6, 27.6), (3.4, 30), (.6, 30.6)], 8, (10, 9.5, 0), HULLD, jit=.02)
    F(5.2, 14.8, 14.6, 20.4, 14.6, 16.6, DARK, 2, .25); B(6.6, 13.4, 16.4, 16.9, 17.2, 18.2, INK, 0) if not LOW[0] else None
    if not LOW[0]: F(7, 13, 10.6, 13.6, 15, 16, CREAM, 1.2, .1); lamp(10, 16.4, 21.4, CYAN, .6); lamp(10, 9.5, 31, CYAN, .7)
PIECES['MAILBOX'] = (mailbox, PIECES['MAILBOX'][1], PIECES['MAILBOX'][2])

# ---- built: a painted wash over each piece, a far shape of the same masses
def washed(fn, low=False):  # a cool, dim foot, a warm light at the top, and a slow drift of hue across: painted, not moulded
    def go():
        LOW[0] = low
        try: fn()
        finally: LOW[0] = False
        b = CUR[0]; V = np.concatenate(b.v); z0, z1 = V[:, 2].min(), V[:, 2].max()
        for i in range(len(b.c)):
            p = b.v[i]; t = np.clip((p[:, 2]-z0)/max(z1-z0, 1), 0, 1)[:, None]; w = (.035*np.sin(p[:, 0]*.11 - p[:, 1]*.17 + p[:, 2]*.09))[:, None]
            b.c[i] = b.c[i]*(np.array([.76, .76, .88])*(1-t) + np.array([1.16, 1.07, .93])*t)*(1 + w*np.array([1, .2, -1]))
    return go
def build(pieces):
    out = sys.argv[sys.argv.index('--')+1]; only = [n for n in os.environ.get('ONLY', '').split(',') if n]
    bad = []
    for n, (fn, tris, box_) in pieces.items():
        if only and n not in only: continue
        model(n, washed(fn), tris[:1], box_)
        try: model(n, washed(fn, True), tris[1:], box_, whole=True); far = OUT.pop(); OUT[-1][2].extend(far[2])
        except AssertionError as e: bad.append(e)
    assert not bad, bad
    write(out, keep=bool(only))
if __name__ == '__main__': build(PIECES)
