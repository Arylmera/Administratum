# Neon Grid's furniture, drawn: a netrunner's den of slim angled frames, pale work surfaces, dark recesses, and one or
# two soft lights a piece. Uses tools/hd_art's kit and cyber_kit's colours, unchanged.
import sys, os
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); T_ = os.path.join(HERE, '..')
sys.path.insert(0, T_); sys.path.insert(0, os.path.join(T_, 'worlds'))
from cyber_kit import PINK, CYAN, VIOL, AMBER, RED, circle, clip
from kit import *

# the neutrals: a pale top that catches the light, a mid carcass, a dark frame, a near black recess; warm cream for objects
TOP, LIP, CASE, FRAME, DEEP, VOID = '#9f99b2', '#cdc7da', '#5c5878', '#3d3a54', '#27253a', '#151420'
CREAM, SHELL, ROSE, TEAL, PLUM, WARM = '#d8d0c8', '#a9a3b4', '#a4466e', '#2f6f7c', '#5b3a78', '#e9a95c'
FARF = [False]

@contextmanager
def wash(z0, z1, low=(.82, .82, .98), high=(1.16, 1.08, .98)):  # a painted wash: a cool, dim foot, a warm light above
    b = CUR[0]; n = len(b.c)
    try: yield
    finally:
        for i in range(n, len(b.c)):
            t = np.clip((b.v[i][:, 2]-z0)/(z1-z0), 0, 1)[:, None]; b.c[i] = np.clip(b.c[i]*(np.array(low)*(1-t)+np.array(high)*t), 0, 1)

def bx(u0, u1, v0, v1, z0, z1, col, bev=.25, mat='smooth'): box(mat, u0, u1, v0, v1, z0, z1, col, 0 if FARF[0] else bev, jit=.025)
def flat(pts, v0, v1, col, bev=.2, mat='smooth'): prism(mat, pts, v0, v1, 0 if FARF[0] else bev, col, jit=.025)  # a (u, z) outline, from v0 to v1
def side(pts, u0, u1, col, bev=.2, mat='smooth'):  # a (v, z) outline, from u0 to u1
    with at(rot('z', math.pi/2)): prism(mat, [(-v, z) for v, z in pts], u0, u1, 0 if FARF[0] else bev, col, jit=.025)
def plan(pts, z0, z1, col, bev=.25, mat='smooth'):  # a (u, v) outline, from z0 up to z1
    with at(rot('x', math.pi/2)): prism(mat, pts, -z1, -z0, 0 if FARF[0] else bev, col, jit=.025)
def cut(u0, u1, z0, z1, tl=0, tr_=0, br=0, bl=0):  # a rectangle with its corners cut: the world's one motif
    P = [(u0, z0+bl), (u0+bl, z0), (u1-br, z0), (u1, z0+br), (u1, z1-tr_), (u1-tr_, z1), (u0+tl, z1), (u0, z1-tl)]
    return [p for i, p in enumerate(P) if p != P[i-1]]
def glow(u0, u1, v0, v1, z0, z1, col, e=.22):  # a small light, a real thing: a strip, a lamp, a status bar
    with ext(e=e): box('smooth', u0, u1, v0, v1, z0, z1, col, 0, jit=.02)
def line(pts, col, r=.24, e=.2):  # a thin soft strip through (u, v, z) points
    with ext(e=e):
        for a, b in zip(pts, pts[1:]): tube('smooth', [a, b], r, 4, col, smooth=False, jit=.02)
def cord(pts, col=VOID, r=.45, n=4): tube('smooth', pts, r, 4 if FARF[0] else 5, col, 2 if FARF[0] else n, jit=.02)
def rod(a, b, r, col=FRAME, seg=6): tube('smooth', [a, b], r, seg, col, smooth=False, jit=.02)
def cyl_(c, r, h, col, seg=8, ax=None, mat='smooth', bev=.15): cyl(mat, c, r, h, min(seg, 8) if FARF[0] else seg, bev, col, ax, jit=.02)
def glass(u0, u1, z0, z1, v, k=0, col=CYAN):  # a lit page facing south
    quad('screen', [(u0, v, z0), (u1, v, z0), (u1, v, z1), (u0, v, z1)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), col)
def pane(a, b, z0, z1, v, k=0, col=CYAN, rim=.7, case=DEEP, back=CASE):
    """a slim screen: a thin frame with a heavier chin, a shell behind it"""
    ring('smooth', [(a-rim, z0-rim*1.7), (b+rim, z0-rim*1.7), (b+rim, z1+rim), (a-rim, z1+rim), (a-rim, z0-rim*1.7)],
         [(a, z0), (b, z0), (b, z1), (a, z1), (a, z0)], v-.5, v+.4, case, jit=.02)
    bx(a-rim+.2, b+rim-.2, v-1.0, v-.45, z0-rim*1.5, z1+rim-.2, case, 0)
    w = b-a; h = z1-z0
    flat(cut(a+w*.14, b-w*.14, z0+h*.12, z1-h*.18, tl=h*.3, br=h*.3), v-1.7, v-.95, back, .3)
    glass(a, b, z0, z1, v, k, col)
def note(u, v, z, w, h, col, a=0):  # a scrap stuck on a face that looks south
    with at(tr(u, v, z), rot('y', a)): bx(-w/2, w/2, 0, .22, -h/2, h/2, col, 0)

def keys_(c, w, v0, v1, z):  # a slim wedge board, its keys in a few broad blocks
    plan([(c-w/2, v0), (c+w/2, v0), (c+w/2+.5, v1), (c-w/2-.5, v1)], z, z+.55, DEEP, .2)
    for j, v in enumerate((v0+.55, v0+2.25, v0+3.95)):
        x = c-w/2+.7
        for k, q in enumerate(((2.3, 3.4, 3.4, 3.4, 3.4, 2.3), (3.1, 3.4, 3.4, 3.4, 2.6, 2.3), (2.6, 2.3, 8.4, 2.3, 2.6))[j]):
            q *= (w-1.4)/18.2
            bx(x+.14, x+q-.14, v, v+1.4, z+.5, z+1.05, PINK if (j, k) == (2, 2) else CYAN if (j, k) == (0, 0) else SHELL if j < 2 and 0 < k < 5 else CASE, 0); x += q

def desk(lectern=False):
    W = 44 if lectern else 64; T = 21; c = W/2+1.5
    m0, m1 = (11.5, 33) if lectern else (16, 47)  # the knee room
    # the top: one pale slab, its corners cut unequally, a lit lip, a dark beam set well back
    with wash(T-1.6, T+.4, (.8, .8, .95), (1.04, 1.02, 1.0)):
        plan([(0, 1), (W-5.5, 1), (W, 5), (W, 21), (W-2.5, 23.6), (5, 23.6), (0, 18.5)], T-1.3, T, TOP, .3)
    plan([(2, 2.5), (W-6, 2.5), (W-2, 6), (W-2, 19.5), (W-4, 21.4), (6, 21.4), (2, 17.5)], T-2.7, T-1.3, VOID, 0)
    bx(5.2, W-2.8, 23.45, 23.95, T-1.1, T-.15, LIP, .15)
    line([(7, 23.9, T-1.55), (W*.4, 23.9, T-1.55)], PINK, .26, .2)
    # the left end: an open blade trestle, two splayed legs and a foot
    with wash(0, T):
        u0 = 2.2
        side([(17.4, 0), (20.6, 0), (16.2, T-2.6), (12.4, T-2.6)], u0, u0+1.5, FRAME, .3)
        side([(3.2, 0), (5.6, 0), (9.6, T-2.6), (7, T-2.6)], u0+.1, u0+1.4, FRAME, .3)
        side([(4.4, 4.6), (19, 4.6), (18.4, 6.2), (5, 6.2)], u0+.25, u0+1.25, CASE, .2)
        side([(6, T-4.2), (17.6, T-4.2), (19, T-2.6), (4.6, T-2.6)], u0-.15, u0+1.65, CASE, .25)
    # the right end: a narrow cabinet on short feet, one tall door with a cut corner
    a, b = (m1, W-2.4) if lectern else (m1+1, W-3.4)
    with wash(0, T):
        flat(cut(a, b, 1.8, T-2.7, br=2.6), 3, 20.6, CASE, .35)
        bx(a+1, a+2.6, 5, 19, 0, 1.9, VOID, .3); bx(b-3.6, b-2, 5, 19, 0, 1.9, VOID, .3)
        flat(cut(a+1.1, b-1.1, 3, T-4, tl=3.6, br=2.8), 20.6, 21.3, FRAME, .2)
        flat([(a+1.1, 7.4), (a+1.1, 4.6), (b-3.9, 3), (b-2.4, 3)], 21.25, 21.65, ROSE, .05)
    bx(b-3.6, b-2.6, 21.3, 21.9, 9, 14, SHELL, .2)
    for k in range(3): bx(a+2.6, a+2.6+(b-a)*.36, 21.25, 21.6, 12+k*1.3, 12.6+k*1.3, VOID, 0)
    glow(a+2.6, a+4.2, 21.3, 21.6, 16.2, 16.9, CYAN, .3)
    # the back: a low dark panel over the knee room, cut away below
    flat([(max(3, m0-12), T-2.6), (max(3, m0-12), 13.4), (max(3, m0-12)+5, 9.6), (m1+.5, 9.6), (m1+.5, T-2.6)][::-1], 2.6, 3.5, DEEP, .2)
    # the great screen on its bent arm, and the second one turned in
    sa, sb = (13.5, 30.5) if lectern else (25, 45.5)
    mid = (sa+sb)/2
    plan([(mid-3, 3.4), (mid+3, 3.4), (mid+4.2, 8), (mid-4.2, 8)], T, T+.6, FRAME, .2)
    rod((mid+1.6, 4.4, T+.4), (mid+3.4, 3, T+5.6), .8); rod((mid+3.4, 3, T+5.6), (mid, 4.6, T+9), .75); cyl_((mid+3.4, 3, T+5.6), 1.15, 1.6, ROSE, 8, 'u')
    with at(tr(mid, 7.2, T+4), rot('z', -.05)): pane(-(sb-sa)/2, (sb-sa)/2, 0, (sb-sa)*.56, 0, 0)
    if not lectern:
        cyl_((14, 7.5, T+.35), 3.2, .7, FRAME, 10)
        rod((14, 7.5, T+.6), (13, 6.4, T+7), .65)
        with at(tr(13.2, 8.6, T+3.6), rot('z', .36), rot('y', -.035)):
            pane(-4.6, 4.6, 0, 13.4, 0, 2)
            note(3.4, .55, 12.6, 2.6, 2.4, WARM, .12)
    else:
        note(sa+1, 7.9, T+5.4, 2.6, 2.4, WARM, -.14)
    # the tower: a pale shell with a sloped head, a dark window, two lines of light, one ring of a fan
    u0, u1 = (W-9.6, W-2) if lectern else (W-12.6, W-3.4)
    with wash(T, T+16):
        flat([(u0, T+.7), (u1, T+.7), (u1, T+11.4), (u1-3, T+14.4), (u0, T+15.6)], 2.6, 10.4, SHELL, .5)
    for u in (u0+1, u1-2.2): bx(u, u+1.2, 3.4, 9.6, T, T+.8, VOID, 0)
    flat(cut(u0+1.2, u1-1.2, T+2, T+12.2, tr_=2.4), 10.4, 10.8, VOID, 0)
    cx = (u0+u1)/2; r = (u1-u0)*.26
    ring('smooth', circle(cx, T+8.4, r, 10), circle(cx, T+8.4, r*.55, 10), 10.7, 11.3, ROSE, jit=.02)
    cyl_((cx, 11.3, T+8.4), r*.24, .7, SHELL, 6, 'v')
    glow(u0+2.2, u1-2.2, 10.7, 11.1, T+3.3, T+4, CYAN, .26)
    bx(u0+1.6, u1-3.2, 3.6, 8.4, T+15.2, T+15.9, FRAME, .2)
    # what lies on it
    k0, k1 = (15.5, 34.5) if lectern else (23, 43.5)
    plan([(k0-2.6, 13.4), (k1+(5.6 if lectern else 8.6), 13.4), (k1+(6.6 if lectern else 9.6), 22.2), (k0-2.6, 22.2)], T, T+.18, DEEP, 0)
    keys_((k0+k1)/2, k1-k0, 15.2, 21, T+.2)
    with at(tr(k1+3.4, 18, T+.2), rot('z', -.25)):
        plan([(-1.3, -2), (1.3, -2), (1.7, 1), (.9, 2.3), (-.9, 2.3), (-1.7, 1)], 0, 1.2, CREAM, .5)
        glow(-.25, .25, -1.5, -.1, 1.2, 1.38, PINK, .3)
    # a cup of noodles, its sticks across
    cu, cv = (8, 15.5) if lectern else (11.5, 16.5)
    lathe('smooth', [(1.6, 0), (2.5, 4.2), (2.75, 4.4), (2.75, 4.9), (2.2, 4.7), (.2, 4.4)], 9, (cu, cv, T), CREAM, jit=.02)
    lathe('smooth', [(2.02, 1.5), (2.34, 3.1)], 9, (cu, cv, T), ROSE, jit=.02)
    for d in (0, .8): rod((cu-3.2+d, cv+1.6-d*.3, T+5.2), (cu+3.6+d, cv-2.2, T+5.9), .2, '#8a5a3c', 4)
    if not lectern:
        # a slate propped flat, a stack of cartridges, a headset
        with at(tr(18, 19.4, T), rot('z', .28)): bx(-3.4, 3.4, -2.6, 2.6, .05, .6, FRAME, .2)
        with at(tr(18, 19.4, T), rot('z', .28)): quad('screen', [(-2.8, 2.1, .66), (2.8, 2.1, .66), (2.8, -2.1, .66), (-2.8, -2.1, .66)], ((1, 0), (2, 0), (2, 1), (1, 1)), VIOL)
        for k, col in enumerate((PLUM, CREAM, TEAL)):
            with at(tr(57.4, 17.4, T+.02+k*1.1), rot('z', .12-k*.17)): bx(-3.6+k*.3, 3.6-k*.3, -2.4, 2.4, 0, 1.05, col, .25)
        tube('smooth', [(52.4, 13.4, T+1), (50.6, 11.6, T+3.6), (53.4, 11, T+5), (57, 11.8, T+3.4), (57, 14, T+1)], .5, 5, FRAME, 4, jit=.02)
        for u, v in ((52.4, 13.6), (57, 14.2)): cyl_((u, v, T+1.5), 1.55, 1.5, CASE, 8, 'u')
    cord([(mid+3, 3.4, T+4), (mid+9, 1.8, T), (mid+10, 2, 9), (a+1, 2.4, 4), (a+3, 3, 1)], VOID, .5)
    cord([(u0+1, 3, T+3), (u0-2, .8, T-2), (a+4, 1.8, 11), (a+6, 2, 2)], PLUM, .4)

def desk_far(lectern=False):
    FARF[0] = True
    W = 44 if lectern else 64; T = 21; c = W/2+1.5; m1 = 33 if lectern else 47
    plan([(0, 1), (W-5.5, 1), (W, 5), (W, 21), (W-2.5, 23.6), (5, 23.6), (0, 18.5)], T-1.3, T, TOP)
    bx(3, W-3, 3, 21, T-2.7, T-1.3, VOID); glow(7, W*.4, 23.4, 24, T-1.9, T-1.2, PINK, .2)
    side([(17.4, 0), (20.6, 0), (16.2, T-2.6), (12.4, T-2.6)], 2.2, 3.7, FRAME); side([(3.2, 0), (5.6, 0), (9.6, T-2.6), (7, T-2.6)], 2.3, 3.6, FRAME)
    a, b = (m1, W-2.4) if lectern else (m1+1, W-3.4)
    flat(cut(a, b, 0, T-2.7, br=2.6), 3, 20.8, CASE); flat(cut(a+1.1, b-1.1, 3, T-4, tl=3.6, br=2.8), 20.8, 21.4, FRAME)
    bx(3.5, m1, 2.6, 3.5, 10, T-2.6, DEEP)
    sa, sb = (13.5, 30.5) if lectern else (25, 45.5); z0 = T+4; h = (sb-sa)*.56
    bx((sa+sb)/2-1, (sa+sb)/2+1, 4, 6, T, z0, FRAME); bx(sa-.7, sb+.7, 6, 6.9, z0-1.2, z0+h+.7, DEEP); glass(sa, sb, z0, z0+h, 7.2)
    if not lectern:
        with at(tr(13.2, 8.6, T+3.6), rot('z', .36)): bx(-5.3, 5.3, -.9, -.2, -1.2, 14.1, DEEP); glass(-4.6, 4.6, 0, 13.4, 0, 2)
    u0, u1 = (W-9.6, W-2) if lectern else (W-12.6, W-3.4)
    flat([(u0, T), (u1, T), (u1, T+11.4), (u1-3, T+14.4), (u0, T+15.6)], 2.6, 10.4, SHELL); bx(u0+1.2, u1-1.2, 10.4, 10.9, T+2, T+12, VOID)
    glow((u0+u1)/2-2, (u0+u1)/2+2, 10.9, 11.2, T+6.4, T+10.4, VIOL, .2)
    k0, k1 = (15.5, 34.5) if lectern else (23, 43.5)
    bx(k0, k1, 15, 21, T, T+.9, SHELL)
    FARF[0] = False

def console():  # an adept's stand: a cyberdeck on one leaning pylon
    with wash(0, 13):
        plan([(4, 1), (22, 1), (25, 6), (21, 13), (7, 13), (3, 7)], 0, 1.1, FRAME, .4)
        flat([(10.4, 1), (17.6, 1), (16.4, 9.4), (11.6, 9.4)], 3, 7.6, CASE, .45)
        flat([(12, 2.4), (13.2, 2.4), (13.6, 8), (12.8, 8)], 7.6, 8, ROSE, .05)
    with at(tr(14, 8.4, 10.4), rot('x', -.24)):
        plan([(-12, -4), (12, -4), (13.6, -1), (11.4, 4.4), (-11.4, 4.4), (-13.6, -1)], -.7, .5, TOP, .3)
        bx(-10.6, 10.6, 4.3, 4.8, -.55, .25, LIP, .1)
        keys_(-1.8, 15, -2.6, 3.4, .35)
        for k, col in enumerate((PINK, WARM)): cyl_((8.8, -.6+k*2.6, .8), 1.05, .8, col, 8)
    glow(8, 16, 12.55, 12.8, 8.2, 8.7, CYAN, .2)
    rod((14, 3, 8), (14, 2.6, 13), .7)
    with at(tr(14, 3.6, 13.2), rot('z', .05), rot('x', .1)): pane(-7.6, 7.6, 0, 6, 0, 1)
    rod((4.4, 3.4, 8.6), (2.8, 2.8, 19.4), .26, SHELL, 5); glow(2.4, 3.2, 2.4, 3.2, 18.8, 19.8, PINK, .35)
    cord([(6, 4, 9), (2.4, 3.6, 5), (2.8, 3, .5), (7, 2, .4)], VOID, .45)
    cord([(21, 4, 9.4), (25.6, 3, 6), (24, 2.4, .6)], PLUM, .4)

def roomcog():  # a room's computer: a slim cabinet with cut shoulders, one wide glass, a column of gear
    with wash(0, 23):
        flat(cut(.4, 31.6, 0, 2.2, tl=1, tr_=1), .4, 9.6, VOID, .3)
        flat(cut(2, 22.6, 2.2, 20.4, tl=4.4), 1, 7, CASE, .5)
        flat(cut(23.2, 30, 2.2, 23.4, tr_=3.6), .8, 8, FRAME, .5)
        flat(cut(1, 23, 8, 9, bl=1), 6.6, 9.4, LIP, .2)
    flat(cut(3.2, 21.6, 9.6, 19.2, tl=3.2), 7, 7.7, DEEP, .2)
    glass(4.4, 20.4, 10.6, 18.2, 7.95, 0)
    for u in (4.4, 13): flat(cut(u, u+7.4, 3.2, 6.8, br=1.6), 7, 7.6, FRAME, .2); bx(u+1.4, u+4, 7.6, 8, 5.4, 5.9, SHELL, 0)
    cyl_((26.6, 8.3, 17.6), 2.7, .8, SHELL, 12, 'v'); cyl_((26.6, 8.8, 17.6), 1.7, .5, VOID, 10, 'v')
    ring('smooth', circle(26.6, 17.6, 2.3, 12), circle(26.6, 17.6, 1.9, 12), 8.9, 9.3, ROSE, jit=.02)
    for k in range(3): bx(24.6, 28.6, 8, 8.5, 9+k*1.7, 9.9+k*1.7, VOID, 0)
    glow(24.8, 26.2, 8, 8.4, 5.6, 6.3, CYAN, .3); bx(27.2, 28.6, 8, 8.4, 5.6, 6.3, WARM, 0)
    note(5.6, 7.9, 19, 3, 2.2, ROSE, .1)
    rod((28, 3, 23), (28.6, 3, 24), .3, SHELL, 5)
    cord([(3, 2, 17), (.8, 2.4, 10), (1.6, 3, 2.4)], PLUM, .45)
    flat(cut(5, 20, 5, 17, tl=3), .4, 1.1, FRAME, .2)
    for k in range(3): bx(8, 17, 0, .5, 8+k*2.6, 9.2+k*2.6, VOID, 0)

# ---------------------------------------------------------------- shelving: flat tops (paper stacks stand on them), open and calm
def rack(b=False):  # the carcass: two slim cheeks, pale boards, a dark back
    with wash(0, 41):
        for u, s in ((0, 1), (61.8, -1)):
            flat(cut(u, u+2.2, 2.4, 39.6, tl=.9 if s > 0 else 0, tr_=0 if s > 0 else .9), .4, 8.6, CASE, .35)
            bx(u+.2, u+2, 1, 9.2, 0, 2.6, VOID, .3)
        bx(2, 62, 0, 1.2, 1.4, 39.6, DEEP, 0)
        for z in (1.6, 14.4, 27.2): bx(1.8, 62.2, .9, 8.8, z, z+1.2, TOP, .2)
        plan([(0, 0), (64, 0), (64, 8), (62, 10), (2, 10), (0, 8)], 39.4, 41, LIP if not b else TOP, .3)
    if not FARF[0]:
        for u0, u1 in ((4, 30), (33, 60)): flat(cut(u0, u1, 5, 36, tl=4 if u0 < 30 else 0, tr_=0 if u0 < 30 else 4), -.5, .1, CASE if (u0 < 30) != b else FRAME, .2)
        bx(1.8, 62.2, -.6, -.1, 20, 22, TOP, 0); bx(36, 54, -.9, -.4, 26, 31, VOID, 0)
    u = 22 if not b else 40
    if not FARF[0]: bx(u, u+1.4, 1, 8.4, 2.8, 39.4, FRAME, .2)

def blade(u, z, w, h, col, lamp, k=0):  # a server lying: one slot, one light
    flat(cut(u, u+w, z, z+h, tr_=1.2 if k % 2 == 0 else 0, br=0 if k % 2 == 0 else 1.2), 1.6, 8, col, .3)
    if FARF[0]: glow(u+1.4, u+w*.4, 8, 8.4, z+h*.38, z+h*.62, lamp, .2); return
    bx(u+w*.5, u+w-1.6, 8, 8.3, z+h*.32, z+h*.68, VOID, 0); glow(u+1.4, u+1.4+w*.2, 8, 8.35, z+h*.4, z+h*.6, lamp, .26)
def tank(u, z, r, h, col, band):  # a data tank standing: a cream jar with its band
    seg = 5
    lathe('smooth', [(r, 0), (r, h-1.2), (r*.62, h-.3), (r*.62, h)], seg, (u, 5, z), col, jit=.02)
    lathe('smooth', [(r+.12, h*.3), (r+.12, h*.52)], seg, (u, 5, z), band, jit=.02)
def decks(u, z, w, n, cols):  # thin cases stacked, none square to the next
    for k in range(n):
        with at(tr(u+w/2+(.5, -.4, .2, -.1)[k % 4], 5, z+k*1.7), rot('z', (.08, -.1, .04, -.03)[k % 4])): bx(-w/2+k*.35, w/2-k*.35, -3, 3, 0, 1.6, cols[k % len(cols)], .2)
def files(u, z, n, hs, cols, leanlast=True):  # tall cartridges side by side, the last one leaning
    for i in range(n):
        h = hs[i % len(hs)]
        if leanlast and i == n-1:
            with at(tr(u+i*2.5+3.6, 5, z), rot('y', -.3)): bx(-2.2, 0, -2.8, 2.8, 0, h, cols[i % len(cols)], .25)
        else:
            bx(u+i*2.5, u+i*2.5+2.2, 2, 7.6, z, z+h, cols[i % len(cols)], 0)
            if not FARF[0]: bx(u+i*2.5+.5, u+i*2.5+1.7, 7.6, 7.85, z+h*.62, z+h*.8, CREAM, 0)
def crt(u, z, w, h, k):
    flat(cut(u, u+w, z, z+h, tl=1.6, tr_=1.6), 1.8, 7.4, SHELL, .4)
    flat(cut(u+1, u+w-1, z+1.2, z+h-1.2, tl=.8), 7.4, 7.8, VOID, 0)
    glass(u+1.6, u+w-1.6, z+1.8, z+h-1.8, 8, k)
def plant(u, z):
    lathe('smooth', [(1.9, 0), (2.5, 3.4), (2.2, 3.6), (.2, 3.4)], 8, (u, 5, z), ROSE, jit=.02)
    for a, l, t in ((-.9, 6.4, '#3f7a66'), (-.3, 8.2, '#55957a'), (.35, 7, '#3f7a66'), (.95, 5.4, '#55957a')):
        with at(tr(u, 5+a*.4, z+3), rot('y', a)): flat([(0, 0), (1.1, l*.45), (0, l), (-1.1, l*.45)], -.3+a*.2, .25+a*.2, t, 0)

def shelf(b=False):
    rack(b)
    z0, z1, z2 = 2.8, 15.6, 28.4
    if not b:
        blade(4, z0, 16, 5.4, CASE, CYAN, 0); blade(4.6, z0+5.5, 14.6, 4.4, FRAME, PINK, 1)
        files(25, z0, 6, (9.6, 8.4, 10.2, 8.8), (PLUM, CASE, TEAL, CASE, ROSE, CASE))
        tank(47, z0, 3.1, 9.6, CREAM, TEAL); tank(55, z0, 2.7, 7.6, SHELL, ROSE)
        crt(4.6, z1, 13, 10, 0)
        decks(25, z1, 13, 4, (CASE, CREAM, FRAME, PLUM))
        blade(42, z1, 17, 6.6, FRAME, VIOL, 0); tank(50, z1+6.7, 2.2, 3.6, CREAM, ROSE)
        tank(8, z2, 2.8, 9, SHELL, PLUM); plant(16.4, z2)
        blade(25, z2, 18, 5, CASE, PINK, 1)
        files(46, z2, 5, (9.4, 8.2, 9), (CREAM, CASE, TEAL, CASE, PLUM))
    else:
        files(4, z0, 7, (9.8, 9, 8.2), (CASE, CASE, ROSE, CASE, CREAM))
        blade(24, z0, 14, 7.4, FRAME, CYAN, 0)
        decks(44, z0, 15, 5, (PLUM, CASE, CREAM, FRAME, TEAL))
        tank(9, z1, 3.4, 10, CREAM, ROSE); tank(16.6, z1, 2.4, 6.4, SHELL, TEAL)
        blade(22, z1, 15, 4.6, CASE, PINK, 1); blade(22.6, z1+4.7, 13.6, 4.6, FRAME, CYAN, 0)
        crt(45, z1, 12.6, 10.4, 2)
        plant(9, z2)
        decks(16, z2, 12, 3, (CREAM, FRAME, CASE))
        files(44, z2, 6, (9.4, 10, 8.6), (TEAL, CASE, CASE, PLUM, CASE, CREAM))
    if not FARF[0]: cord([(10 if b else 30, 8.6, 27.4), (13 if b else 33, 9.4, 21), (20 if b else 41, 9, 15.6)], PLUM if b else VOID, .4, 2 if b else 4)
def shelf_far(b=False):  # by hand: the carcass and the masses on its boards
    FARF[0] = True
    for u in (0, 61.8): bx(u, u+2.2, .4, 9, 0, 39.6, CASE)
    bx(2, 62, 0, 1.2, 1.4, 39.6, DEEP)
    for z in (1.6, 14.4, 27.2): bx(1.8, 62.2, .9, 8.8, z, z+1.2, TOP)
    bx(0, 64, 0, 10, 39.4, 41, TOP)
    masses = (((4, 20, 10, CASE), (25, 40, 9, PLUM), (44, 58, 9, CREAM)), ((5, 18, 10, SHELL), (25, 38, 7, CREAM), (42, 59, 7, FRAME)), ((6, 20, 9, SHELL), (25, 43, 5, CASE), (46, 59, 9, TEAL))) if not b else \
             (((4, 21, 10, ROSE), (24, 38, 7, FRAME), (44, 59, 8, PLUM)), ((6, 19, 9, CREAM), (22, 37, 9, CASE), (45, 58, 10, SHELL)), ((6, 12, 8, ROSE), (16, 28, 5, CREAM), (44, 59, 10, TEAL)))
    for row, z in zip(masses, (2.8, 15.6, 28.4)):
        for u, v, h, col in row: bx(u, v, 2, 7.8, z, z+h, col)
    bx(4, 30, -.5, .1, 5, 36, CASE); bx(33, 60, -.5, .1, 5, 36, FRAME); bx(1.8, 62.2, -.6, -.1, 20, 22, TOP)
    FARF[0] = False

def archive():  # 32 x 6 x 40: the drop box's rack of data cartridges: wide drawers, a pale tab each, one drawn out
    with wash(0, 38):
        flat(cut(0, 32, 0, 38.4, tl=2.6, tr_=2.6), 0, 2.6, FRAME, .3)
        for i in range(2):
            for j in range(4):
                u = 1.6+i*14.8; z = 2.6+j*8.6; out = (i, j) == (1, 2)
                col = (CASE, CASE, TEAL, CASE, PLUM, CASE, CASE, ROSE)[i*4+j]
                flat(cut(u, u+14, z, z+7.4, tr_=2 if j % 2 else 0, br=0 if j % 2 else 2), 2.6, 5.9 if out else 4.6, col, .3)
                v = 5.9 if out else 4.6
                bx(u+2, u+7.4, v, v+.25, z+4.4, z+5.9, CREAM, 0); bx(u+4.6, u+9.4, v, v+.4, z+1.6, z+2.6, VOID, 0)
    glow(12.6, 14.4, 4.6, 4.9, 3.8, 4.6, CYAN, .3); glow(27.6, 29.4, 5.9, 6.2, 21, 21.8, PINK, .3)

# ---------------------------------------------------------------- the hall's furniture
def lord_desk():  # the master's: 88 x 26 x 22, black lacquer and pale stone, its front two planes meeting in a prow
    T = 17.5
    with wash(T-1.6, T+.4, (.8, .8, .95), (1.04, 1.02, 1.0)):
        plan([(0, 4), (6, 0), (82, 0), (88, 4), (88, 24.6), (58, 26), (30, 26), (0, 24.6)], T-1.4, T, TOP, .35)
    plan([(2, 5), (7, 2), (81, 2), (86, 5), (86, 23), (57, 24), (31, 24), (2, 23)], T-2.6, T-1.4, VOID, 0)
    with wash(0, T):
        for s, P in ((0, [(2, 0), (25, 0), (30, T-2.6), (2, T-2.6)]), (1, [(63, 0), (86, 0), (86, T-2.6), (58, T-2.6)])):
            flat(P, 4, 23.6, FRAME, .5)
        flat([(31, 2), (57, 2), (59, T-2.6), (29, T-2.6)], 12, 24.4, CASE, .4)
    flat([(5, 2.6), (17, 2.6), (22, T-5), (5, T-5)], 23.6, 24.2, DEEP, .2)
    flat([(71, 2.6), (83, 2.6), (83, T-5), (66, T-5)], 23.6, 24.2, DEEP, .2)
    line([(23.6, 24, 3), (28, 24, T-4.4)], PINK, .3, .24); line([(64.4, 24, 3), (60, 24, T-4.4)], PINK, .3, .24)
    flat(hexa(44, 8.8, 5.2)[:-1], 24.4, 25.2, VOID, .2)
    ring('smooth', hexa(44, 8.8, 4.2), hexa(44, 8.8, 3), 25.1, 25.6, SHELL, jit=.02)
    with ext(e=.26): flat(hexa(44, 8.8, 1.9)[:-1], 25.1, 25.8, CYAN, .1)
    # what lies on it: a glass slate, a bonsai, a row of cells, a lamp
    plan([(8, 8), (23, 7), (23.6, 16), (8.6, 17)], T, T+.7, FRAME, .2)
    quad('screen', [(9.4, 15.8, T+.75), (22.6, 15, T+.75), (22, 8.4, T+.75), (9.2, 9.2, T+.75)], ((0, 0), (1, 0), (1, 1), (0, 1)), CYAN)
    lathe('smooth', [(2.6, 0), (3.6, 2), (3.2, 2.2), (.2, 2)], 7, (32, 13, T), CREAM, jit=.02)
    cord([(32, 13, T+2), (31, 13, T+3.6), (33.4, 13, T+4.4)], '#6a4636', .5)
    for u, v, z, r in ((30.4, 13, T+4.3, 1.9), (34.2, 12.4, T+5, 1.6), (32.8, 14, T+3.6, 1.4)): lathe('smooth', [(.2, -r*.6), (r, -.2), (r*.7, r*.5), (.1, r*.7)], 5, (u, v, z), '#55957a', jit=.06)
    for k, (h, col) in enumerate(((3.4, PINK), (2.4, VIOL), (4, CYAN))):
        u = 58+k*3; cyl_((u, 12, T+.5), 1.1, 1, FRAME, 8)
        with ext(e=.2): cyl('smooth', (u, 12, T+1+h/2), .8, h, 8, .2, col, jit=.02)
        cyl_((u, 12, T+1.3+h), 1, .6, SHELL, 8)
    rod((73, 8, T), (75, 7, T+3.6), .45, SHELL); rod((75, 7, T+3.6), (71, 10, T+4.2), .45, SHELL)
    flat([(68.4, T+3.4), (73, T+3.4), (72, T+4.4), (69.4, T+4.4)], 9, 12, ROSE, .2); glow(69, 72.4, 9.4, 11.6, T+3.1, T+3.45, WARM, .4)
    decks(76, T, 9, 2, (CREAM, PLUM))
    with at(tr(48, 18, T), rot('z', -.14)): bx(-5, 5, -3.6, 3.6, 0, .6, FRAME, .2); glow(-3.4, 1.4, -1.6, -1, .6, .72, VIOL, .3)
    cord([(68, 6, T+.4), (58, 1.4, T), (56, 1.6, 9), (56, 3, 1)], VOID, .5)
def lord_far():
    FARF[0] = True; T = 17.5
    plan([(0, 4), (6, 0), (82, 0), (88, 4), (88, 24.6), (58, 26), (30, 26), (0, 24.6)], T-1.4, T, TOP)
    flat([(2, 0), (25, 0), (30, T-1.4), (2, T-1.4)], 4, 23.6, FRAME); flat([(63, 0), (86, 0), (86, T-1.4), (58, T-1.4)], 4, 23.6, FRAME)
    flat([(31, 2), (57, 2), (59, T-1.4), (29, T-1.4)], 12, 24.4, CASE)
    with ext(e=.26): flat(hexa(44, 8.8, 3)[:-1], 24.4, 25.6, CYAN)
    bx(9, 23, 8, 16, T, T+.8, TEAL); bx(58, 66, 11, 13, T, T+4.6, PINK)
    FARF[0] = False

def hexa(u, z, r, a0=0): return [(u+r*math.cos(a0+math.pi*k/3), z+r*math.sin(a0+math.pi*k/3)) for k in range(7)]

def throne():  # 36 x 24 x 40, from u 2: the master's chair, seat top at z 12.6: a tall split back, thin arms, one column
    c = 20
    with wash(0, 40):
        plan([(12, 4), (28, 4), (33, 14), (26, 23), (14, 23), (7, 14)], 0, 1.3, FRAME, .5)
        lathe('smooth', [(4.6, 1.3), (2.6, 3), (2.4, 7.4), (3.4, 8.8)], 8, (c, 11, 0), CASE, jit=.02)
        plan([(10, 4.4), (30, 4.4), (31.6, 18), (28, 21), (12, 21), (8.4, 18)], 8.8, 10.6, FRAME, .5)
    plan([(11, 6), (29, 6), (30, 18), (27, 20.4), (13, 20.4), (10, 18)], 10.6, 12.6, DEEP, .7, 'leather')
    # the back: a dark shell and two long blades of upholstery, the gap between them lit
    with wash(10, 40):
        flat([(12, 11), (28, 11), (32.6, 31), (29.4, 36), (21.6, 33), (18.4, 33), (13.4, 40), (8, 34)], 1.4, 3.6, FRAME, .6)
        flat([(13.2, 13.4), (19, 13.4), (18.6, 31.4), (14, 37), (10, 33.2)], 3.6, 5.6, ROSE, 1.0, 'leather')
        flat([(21, 13.4), (26.8, 13.4), (30.4, 30.4), (28, 33.8), (21.4, 31)], 3.6, 5.6, ROSE, 1.0, 'leather')
    line([(20, 4, 14), (20, 4, 30.6)], CYAN, .36, .26)
    flat([(16, 15), (24, 15), (26, 29), (20, 32), (14, 29)], .8, 1.5, CASE, .2); line([(20, .7, 17), (20, .7, 29)], CYAN, .24, .2)
    flat([(14.6, 26), (25.4, 26), (26, 29.6), (14, 29.6)], 5.4, 6.4, DEEP, .3, 'leather')
    for s in (-1, 1):
        x = c+s*13.4
        side([(4, 10), (8, 10), (15, 16.4), (11, 16.4)], x-.8, x+.8, CASE, .3)
        side([(7, 16.4), (18, 16.4), (19, 17.2), (18, 18), (7, 18)], x-1.7, x+1.7, LIP if s < 0 else SHELL, .3)
        rod((x, 6, 10.2), (c+s*9, 9, 9.8), .9, FRAME)
    glow(31.9, 34.9, 17.2, 19.1, 17.2, 17.5, PINK, .3)
    cord([(c-8, 2, 16), (c-15, 1, 22), (c-13, 1.4, 31), (c-9, 2, 34)], PLUM, .7)
    cord([(c+7, 2, 13), (c+14, 1.2, 8), (c+12, 2, 1)], VOID, .7)
def throne_far():
    FARF[0] = True; c = 20
    plan([(12, 4), (28, 4), (33, 14), (26, 23), (14, 23), (7, 14)], 0, 1.3, FRAME); bx(17.4, 22.6, 8.6, 13.4, 1.3, 8.8, CASE)
    plan([(10, 4.4), (30, 4.4), (31, 18), (28, 21), (12, 21), (9, 18)], 8.8, 12.6, DEEP)
    flat([(12, 11), (28, 11), (32.6, 31), (29.4, 36), (21.6, 33), (18.4, 33), (13.4, 40), (8, 34)], 1.4, 3.6, FRAME)
    flat([(13.2, 13.4), (19, 13.4), (18.6, 31.4), (14, 37), (10, 33.2)], 3.6, 5.6, ROSE); flat([(21, 13.4), (26.8, 13.4), (30.4, 30.4), (28, 33.8), (21.4, 31)], 3.6, 5.6, ROSE)
    for s in (-1, 1): x = c+s*13.4; bx(x-1.7, x+1.7, 7, 19, 16.4, 18, SHELL); bx(x-.8, x+.8, 8, 12, 10, 16.4, CASE)
    glow(19.6, 20.4, 3.6, 4.4, 14, 30, CYAN, .24)
    FARF[0] = False

def bench():  # 92 x 9 x 9: a long seat on two slanted blades
    with wash(0, 9):
        for u in (8, 76): side([(1.6, 0), (7.4, 0), (6, 6.6), (3, 6.6)], u, u+3, FRAME, .3); plan([(u-1, 1), (u+4, 1), (u+4, 8), (u-1, 8)], 0, .8, VOID, 0)
        plan([(0, 2), (2, .4), (90, .4), (92, 2), (92, 7), (90, 8.8), (2, 8.8), (0, 7)], 6.4, 7.6, LIP, .25)
    for a, b, col in ((2, 30, PLUM), (31, 61, CASE), (62, 90, PLUM)): bx(a, b, 1.2, 8, 7.6, 9, col, .55, 'leather')

def table():  # 92 x 22 x 21: the canteen's, a pale slab on two pylons, bowls and cans
    with wash(0, 16.4):
        plan([(0, 3), (4, 0), (88, 0), (92, 3), (92, 19), (88, 22), (4, 22), (0, 19)], 15, 16.4, TOP, .35)
        for u in (10, 76):
            flat([(u, 0), (u+7, 0), (u+5, 13.4), (u+2, 13.4)], 6, 16, FRAME, .4); bx(u-1.4, u+8.4, 4.4, 17.6, 0, 1, VOID, .3)
            bx(u+.6, u+6.4, 3, 19, 13.4, 15, CASE, .3)
        bx(15, 79, 10, 12, 5.4, 6.8, CASE, .2)
    line([(20, 22.1, 15.7), (48, 22.1, 15.7)], CYAN, .24, .2)
    for k, (u, v) in enumerate(((13, 14.5), (34, 7.5), (56, 14.5), (78, 8))):
        lathe('smooth', [(1.3, 0), (3, 2.4), (2.7, 2.7), (2, 1.6), (.2, 1.5)], 5, (u, v, 16.4), (CREAM, ROSE, CREAM, TEAL)[k], jit=.02)
        cyl_((u, v, 18.2), 2.1, .5, WARM, 6, bev=0)
        for d in (0, .9): rod((u-2.4+d, v-2.6, 19.5), (u+3.6+d, v+1.8, 19.8), .2, '#8a5a3c', 4)
        cv = v+1.6 if v < 11 else v-1.6
        cyl_((u+6, cv, 18.2), 1, 3.6, (PINK, CYAN, VIOL, PINK)[k], 5, bev=0); cyl_((u+6, cv, 20.1), .8, .3, SHELL, 5, bev=0)
    bx(43, 49, 2, 7, 16.4, 18.6, CREAM, .5); rod((46, 4.5, 18.6), (46.6, 4.2, 20.6), .3, VOID, 5)

def table_far():
    FARF[0] = True
    plan([(0, 3), (4, 0), (88, 0), (92, 3), (92, 19), (88, 22), (4, 22), (0, 19)], 15, 16.4, TOP)
    for u in (10, 76): flat([(u, 0), (u+7, 0), (u+5, 15), (u+2, 15)], 6, 16, FRAME)
    bx(15, 79, 10, 12, 5.4, 6.8, CASE); glow(20, 48, 21.6, 22.3, 15.3, 16.1, CYAN, .18)
    for k, (u, v) in enumerate(((13, 14.5), (34, 7.5), (56, 14.5), (78, 8))): bx(u-2.6, u+2.6, v-2.6, v+2.6, 16.4, 18.6, (CREAM, ROSE, CREAM, TEAL)[k])
    FARF[0] = False

def recaff():  # 32 x 16 x 36: the vending machine: a cream body, a sloped head, a lit window of cans
    with wash(0, 36):
        for u in (2.4, 26.4): bx(u, u+3.2, 3, 11, 0, 2, VOID, .4)
        side([(1, 2), (13.6, 2), (13.6, 30), (11, 35.8), (1, 35.8)], 1.2, 30.8, SHELL, .8)
        flat(cut(1.2, 30.8, 2, 10, br=3), 13.5, 14, CASE, .1)
    flat(cut(3, 21.4, 11.4, 30, tl=3), 13.5, 14.1, VOID, .2)
    for row in range(3):
        z = 12.6+row*5.8
        bx(4, 20.6, 14, 14.9, z, z+.6, SHELL, 0)
        for k in range(4):
            x = 6+k*4.1-(.0 if row < 2 else -.0); col = (PINK, CYAN, VIOL, CREAM, WARM)[(row*2+k) % 5]
            if row == 2 and k == 0: continue
            cyl_((x, 14.6, z+2.5), 1.25, 3.8, col, 7, bev=.3)
    glow(4, 20.6, 14.1, 14.5, 29, 29.6, CYAN, .24)
    flat(cut(23, 29, 12, 29.6, tr_=2.4), 13.5, 14.2, CASE, .2)
    glass(24.2, 27.8, 22.6, 27.2, 14.5, 2)
    for i in range(2):
        for j in range(3): bx(24.2+i*2, 25.8+i*2, 14.2, 14.8, 15+j*2.1, 16.4+j*2.1, CREAM, 0)
    flat(cut(5, 19, 3.6, 8.8, tl=1.6, tr_=1.6), 14, 14.5, VOID, .1); bx(5.8, 18.2, 14.4, 15.2, 6.8, 8, CASE, .2)
    flat([(2.6, 31.6), (29.4, 31.6), (28.4, 34.4), (3.6, 34.4)], 12.4, 13, PLUM, .2)
    with ext(e=.24):
        for u, w in ((7, 4.4), (12.4, 2), (15.4, 6), (22.4, 2.4)): flat([(u, 32.4), (u+w, 32.4), (u+w+.6, 33.6), (u+.6, 33.6)], 12.9, 13.4, PINK, 0)
    note(26, 14.4, 8, 3.6, 3, WARM, .14)
def recaff_far():
    FARF[0] = True
    side([(1, 0), (13.6, 0), (13.6, 30), (11, 35.8), (1, 35.8)], 1.2, 30.8, SHELL); bx(3, 21.4, 13.6, 14.1, 11.4, 30, VOID)
    for row in range(3):
        for k in range(4): bx(4.8+k*4.1, 7.2+k*4.1, 14.1, 14.7, 13.2+row*5.8, 17+row*5.8, (PINK, CYAN, VIOL, CREAM, WARM)[(row*2+k) % 5])
    bx(23, 29, 13.6, 14.2, 12, 29.6, CASE); glow(24.2, 27.8, 14.2, 14.6, 22.6, 27.2, CYAN, .24); glow(5, 27, 12.6, 13.6, 32.2, 33.8, PINK, .22)
    FARF[0] = False

def mailbox():  # 20 x 19 x 32: a drop box: a slim eight-sided post, a sloped hood, a lit slot
    with wash(0, 32):
        plan([(3, 4), (17, 4), (19, 7), (19, 14), (16, 17), (4, 17), (1, 14), (1, 7)], 0, 1.6, FRAME, .4)
        flat([(5, 1.6), (15, 1.6), (13.6, 14), (6.4, 14)], 6, 13, CASE, .5)
        side([(3.6, 14), (15.6, 14), (17.4, 21), (14, 30), (4, 32), (2.6, 27)], 2.6, 17.4, SHELL, .7)
    flat(cut(4.4, 15.6, 16.6, 20.6, bl=1.2, br=1.2), 16, 17.4, FRAME, .3)
    glow(6, 14, 17.3, 17.7, 18.2, 19, WARM, .42)
    with at(tr(10, 16.3, 25), rot('x', .36)):
        flat(hexa(0, 0, 3.2)[:-1], -.2, .5, VOID, .15)
        with ext(e=.26): flat(hexa(0, 0, 1.5)[:-1], .4, .8, CYAN, .1)
    bx(7, 13, 13, 13.6, 4.4, 11, FRAME, .3); glow(9.3, 10.7, 13.6, 13.9, 6, 9.6, PINK, .26)
    note(5.4, 16.6, 15.4, 3, 2.2, ROSE, -.2)

def candles():  # 24 x 24 x 18: three slim light tubes on a slate
    with wash(0, 18):
        plan([(3, 8), (19, 6), (22, 12), (18, 18), (5, 17), (2, 12)], 0, 1.6, FRAME, .4)
    for u, v, h, col in ((7, 12, 16.6, CYAN), (13, 10.4, 11.4, PINK), (16.8, 14, 14, VIOL)):
        cyl_((u, v, 2.6), 2.1, 2, CASE, 8)
        with ext(e=.2): cyl('smooth', (u, v, (3.6+h)/2), 1.0, h-3.6, 8, .3, col, jit=.02)
        cyl_((u, v, h+.5), 1.5, 1.2, SHELL, 8, bev=.4)
    cord([(8, 13, 1.6), (10, 18, .6), (17, 20, .5), (22, 19, .4)], VOID, .4)

def brazier():  # u 2..16, 14 x 26: a fire in an old drum: a slim dented shell, soft flames
    with wash(0, 18):
        lathe('smooth', [(4.8, 0), (5.3, 1), (5.9, 9), (5.4, 17.4), (5.9, 18.2), (5.1, 18.2), (4.8, 15.2)], 12, (9, 7, 0), CASE, jit=.02)
        lathe('smooth', [(6, 5.6), (6.2, 7.4)], 12, (9, 7, 0), FRAME, jit=.02)
        lathe('smooth', [(5.85, 12.2), (5.75, 13.6)], 12, (9, 7, 0), FRAME, jit=.02)
    flat(cut(6.4, 11.4, 8, 11.6, tr_=1.6), 12.6, 13.1, ROSE, .1)
    with ext(e=.26): lathe('smooth', [(4.95, 15.3), (.2, 16.4)], 12, (9, 7, 0), '#ff7a20', jit=.02)
    # tongues that bend and overlap, not spikes: the world dyes the fire its own colour
    for du, dv, h, r, sway, col in ((-1.6, .2, 4.8, 1.9, -1.3, '#8a1c08'), (1.7, -.4, 6.4, 1.8, 1.2, '#a82a08'), (0, -1, 8, 2.1, -.9, '#8a1c08'), (.4, 1.6, 3.8, 1.8, .9, '#d2500c')):
        P = cat([(9+du*.7, 7+dv, 15.2), (9+du+sway*.5, 7+dv, 15.2+h*.34), (9+du-sway*.25, 7+dv, 15.2+h*.68), (9+du+sway*.55, 7+dv, 15.2+h)], 3)
        with ext(e=.56): sweep('smooth', P, circ(1, 6), None, col, rad=[float(np.interp(i/(len(P)-1), (0, .25, .65, 1), (r*.7, r, r*.5, .06))) for i in range(len(P))], jit=.02)
    for k in range(3):
        a = math.pi*(.3+k*.2)
        with at(tr(9+5.45*math.cos(a), 7+5.45*math.sin(a), 2.6), rot('z', math.pi/2-a)): glow(-.45, .45, -.15, .35, 0, 1.6, '#ff6a1a', .4)

# ---------------------------------------------------------------- the clutter
def crate():  # 28 x 24 x 24: two hard cases, the top one askew
    with wash(0, 22):
        flat(cut(1, 27, 0, 13, tl=2.4, tr_=2.4, bl=1, br=1), 2.4, 21.6, CASE, .8)
        for u in (5, 20.6): bx(u, u+2.4, 2, 22.1, -0., 13.3, FRAME, .3)
        with at(tr(13, 11.6, 13.2), rot('z', .14)):
            flat(cut(-9, 9, 0, 8, tl=2, br=2), -6.6, 6.6, SHELL, .7)
            bx(-6.4, -4.4, -6.9, 7, -0., 8.2, ROSE, .25)
            flat(cut(-1.4, 5.6, 2.2, 5.6, tr_=1.4), 6.5, 6.9, VOID, .1); glow(-.4, 2.6, 6.9, 7.15, 3.4, 4.2, CYAN, .3)
            tube('smooth', [(-2, 0, 7.8), (-1, 0, 10.4), (5, 0, 10.4), (6, 0, 7.8)], .55, 5, FRAME, 3, jit=.02)
    flat([(8.6, 4), (18.4, 4), (19.6, 9), (9.8, 9)], 21.5, 22.2, DEEP, .15); glow(11, 14.6, 22.1, 22.5, 6, 6.9, PINK, .3)
    note(23, 22.3, 7, 2.8, 3.4, WARM, -.1)

def old_set(u, v, z, w, h, d, k, rz):
    with at(tr(u, v, z), rot('z', rz)):
        flat(cut(-w/2, w/2, 0, h, tl=1.8, tr_=1.8), -d/2, d/2-1, SHELL if k == 0 else CASE, .5)
        flat(cut(-w/2+.8, w/2-2.6, 1, h-1, tl=1), d/2-1, d/2-.5, VOID, 0)
        glass(-w/2+1.4, w/2-3.2, 1.6, h-1.6, d/2-.3, k)
        cyl_((w/2-1.3, d/2-.8, h-2.6), .7, .8, ROSE, 7, 'v')
        for j in range(3): bx(-w*.26, w*.22, -d/2-.35, -d/2, h*.42+j*1.2, h*.42+j*1.2+.55, VOID, 0)
        bx(w*.18, w*.34, -d/2-.4, -d/2, 1.2, 2.4, CYAN if k else ROSE, 0)

def paper_stack():  # 16 x 14 x 18: old sets and drives piled up, low enough to stand under a desk
    with wash(0, 18):
        flat(cut(1, 15, 0, 3, br=1.4), 1.4, 12.6, FRAME, .5); bx(3, 8, 12.6, 12.9, 1, 2, VOID, 0); glow(11, 12.6, 12.6, 12.9, 1.1, 1.9, CYAN, .3)
        with at(tr(8, 7, 3.05), rot('z', -.09)): flat(cut(-6.6, 6.2, 0, 2.2, tl=.8), -5.4, 5.2, PLUM, .3); bx(-4.6, 0, 5.2, 5.5, .6, 1.5, CREAM, 0)
        old_set(8, 6.8, 5.3, 12, 7.4, 9, 0, .1)
        old_set(7.4, 6.4, 12.75, 9, 5.4, 7.4, 1, -.22)
    cord([(13, 6, 10), (15.6, 9, 6), (14.6, 12.8, 1)], ROSE, .4)

def scroll_pile():  # 36 x 10 x 14: tape canisters racked as they fell, on their sides, their round ends to the hall
    def can(u, z, r, col, lamp, out=0):
        cyl_((u, 4.6+out, z+r), r, 7.6, col, 6, 'v', bev=.5)
        cyl_((u, 8.6+out, z+r), r*.62, .5, VOID if lamp is None else FRAME, 5, 'v', bev=0)
        bx(u-r*.2, u+r*.2, 8.7+out, 9.15+out, z+r*.8, z+r*1.2, SHELL, 0)
    for u, r, col, out in ((4.6, 3.4, CASE, 0), (11.8, 3.6, SHELL, .5), (19.4, 3.4, PLUM, -.3), (26.6, 3.5, CASE, .2)): can(u, 0, r, col, None, out)
    for u, r, col, out in ((8.2, 3.2, TEAL, .2), (15.8, 3.3, CASE, -.4), (23, 3.2, CREAM, .4)): can(u, 5.9, r, col, 1, out)
    with at(tr(31.6, 5, 0), rot('y', -.5)): bx(-1.6, 1.4, -3, 3, 0, 8.4, ROSE, .5)
    glow(10.6, 13, 9.4, 9.7, 3.3, 3.9, CYAN, .3)

def scroll_far():
    FARF[0] = True
    for u, z, col in ((4.6, 0, CASE), (11.8, 0, SHELL), (19.4, 0, PLUM), (26.6, 0, CASE), (8.2, 5.9, TEAL), (15.8, 5.9, CASE), (23, 5.9, CREAM)):
        bx(u-3.1, u+3.1, 1, 8.6, z+.2, z+6, col); bx(u-1.6, u+1.6, 8.6, 9, z+1.6, z+4.6, VOID)
    FARF[0] = False

def books():  # 20 x 14 x 18: decks and pads stacked
    z = 0
    for k, (w, d, h, col) in enumerate(((17, 12, 3.4, CASE), (14.6, 10.6, 2.8, CREAM), (16, 10.4, 3, PLUM), (12.4, 9, 2.2, FRAME), (11, 8.6, 3, TEAL))):
        with at(tr(10+(.0, .7, -.6, .4, -.3)[k], 7, z), rot('z', (.06, -.17, .1, -.05, .21)[k])):
            flat(cut(-w/2, w/2, 0, h-.15, tr_=1.1 if k % 2 == 0 else 0, tl=1.1 if k % 2 else 0), -d/2, d/2, col, .4)
            bx(-w/2+1.4, -w/2+1.4+w*.3, d/2, d/2+.25, h*.3, h*.62, VOID if k != 1 else ROSE, 0)
        z += h
    with at(tr(10, 7, z), rot('z', .3)):
        bx(-5, 5, -3.4, 3.4, 0, .5, VOID, .15); quad('screen', [(-4.4, 2.8, .55), (4.4, 2.8, .55), (4.4, -2.8, .55), (-4.4, -2.8, .55)], ((0, 0), (1, 0), (1, 1), (0, 1)), CYAN)

T3 = (0, 64, 0, 24, 0, 42)
PIECES = {  # name: (near, triangles near and far, box, far drawn by hand)
    'desk': (desk, (3200, 500), T3, desk_far), 'lectern': (lambda: desk(True), (2700, 450), (0, 44, 0, 24, 0, 42), lambda: desk_far(True)),
    'console': (console, (1900, 300), (0, 28, 0, 14, 0, 20), None), 'roomcog': (roomcog, (2300, 350), (0, 32, 0, 10, 0, 24), None),
    'LORD_DESK': (lord_desk, (2100, 500), (0, 88, 0, 26, 0, 22), lord_far), 'THRONE': (throne, (2100, 400), (2, 38, 0, 24, 0, 40), throne_far),
    'SHELF': (shelf, (2300, 450), (0, 64, 0, 10, 0, 42), shelf_far), 'SHELF_B': (lambda: shelf(True), (2000, 450), (0, 64, 0, 10, 0, 42), lambda: shelf_far(True)),
    'SHELF_ARCHIVE': (archive, (1300, 250), (0, 32, 0, 6, 0, 40), None), 'BENCH': (bench, (500, 100), (0, 92, 0, 9, 0, 9), None),
    'TABLE': (table, (1700, 350), (0, 92, 0, 22, 0, 21), table_far), 'RECAFF': (recaff, (3000, 450), (0, 32, 0, 16, 0, 36), recaff_far),
    'MAILBOX': (mailbox, (1700, 300), (0, 20, 0, 19, 0, 32), None), 'CRATE': (crate, (1500, 280), (0, 28, 0, 24, 0, 24), None),
    'PAPER_STACK': (paper_stack, (900, 200), (0, 16, 0, 14, 0, 24), None), 'SCROLL_PILE': (scroll_pile, (1100, 200), (0, 36, 0, 10, 0, 14), scroll_far),
    'BOOKS': (books, (900, 180), (0, 20, 0, 14, 0, 18), None), 'CANDLES': (candles, (1100, 220), (0, 24, 0, 24, 0, 18), None),
    'BRAZIER': (brazier, (1400, 320), (2, 16, 0, 14, 0, 26), None),
}

def build(pieces):
    out = sys.argv[sys.argv.index('--')+1]; only = [n for n in os.environ.get('ONLY', '').split(',') if n]
    for n, (f, t, box_, far) in pieces.items():
        if only and n not in only: continue
        model(n, f, t[:1] if far else t, box_)
        if far: model(n, far, t[1:], box_, whole=True); lod = OUT.pop(); OUT[-1][2].extend(lod[2])
    write(out, keep=bool(only))

if __name__ == '__main__': build(PIECES)
