# The drawn furniture of the Arcane Tower: slim warm timber, night-blue panels, muted brass, one motif (the round-headed
# arch and the crescent). Few large shapes, matte; only flames, mirrors and a few crystals give light.
import sys, os, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *
from furniture import flame

# ---- the world's paint, shared with tower_wall.py
TOPS = ('#83553d', '#754a36', '#7e513a')
EDGE, OAK, OAKD, SHADE, LIT = '#9a6a48', '#6a4230', '#4a2d24', '#2c1b1c', '#85593f'
NIGHT, NIGHTL, NIGHTD = '#333a60', '#474f7e', '#232745'
BRASS, BRASSL, BRASSD = '#a47c3c', '#c49d58', '#6f5428'
IRON, IRONL = '#2f3248', '#474b66'
PARCH, VELLUM, BONE, WAX, INK = '#cfbb8c', '#a8926a', '#cbbd9b', '#e2d0a4', '#1d1722'
VIOLET, VIOLETD, PLUM, TEAL, TEALD, TEALL, ROSE = '#5a4288', '#3a2a5c', '#5c2f52', '#3f9c94', '#173c3e', '#a9e4da', '#7a3038'
FARF = [False]  # the far shape: the same masses, no bevel, no small things

def bx(mat, u0, u1, v0, v1, z0, z1, col, bev=.3, jit=.05): box(mat, u0, u1, v0, v1, z0, z1, col, 0 if FARF[0] else bev, jit=jit)
def poly(mat, P, v0, v1, col, bev=0, jit=.03): prism(mat, P, v0, v1, 0 if FARF[0] else bev, col, jit)
def side(mat, P, u0, u1, col, bev=0):  # a (v, z) polygon from u0 to u1: an end
    with at(rot('z', math.pi/2)): poly(mat, [(-v, z) for v, z in P], u0, u1, col, bev)
def slab(mat, P, z0, z1, col, bev=0):  # a (u, v) polygon lying
    with at(rot('x', -math.pi/2)): poly(mat, [(u, -v) for u, v in P], z0, z1, col, bev)
@contextmanager
def painted(z0, z1):  # a painted wash up the piece: a cool, dim foot, a warm light at the top
    b = CUR[0]; n = len(b.c)
    try: yield
    finally:
        for i in range(n, len(b.c)):
            t = np.clip((b.v[i][:, 2]-z0)/(z1-z0), 0, 1)[:, None]; b.c[i] = b.c[i]*(np.array([.8, .82, 1.0])*(1-t) + np.array([1.18, 1.06, .93])*t)

def disc(u, z, r, n=10, a=0.): return [(u+r*math.cos(2*math.pi*i/n+a), z+r*math.sin(2*math.pi*i/n+a)) for i in range(n)]
def rarch(u0, u1, zs, n=8):  # a round head, from the left springing over to the right
    m, r = (u0+u1)/2, (u1-u0)/2; return [(m-r*math.cos(math.pi*i/n), zs+r*math.sin(math.pi*i/n)) for i in range(n+1)]
def door(u0, u1, z0, zs, n=8): return [(u0, z0)] + rarch(u0, u1, zs, n) + [(u1, z0)]
def archband(u0, u1, z0, zs, t, v0, v1, col, mat='wood', n=8):  # a round-headed frame, open at the foot
    if FARF[0]: n = 4
    o, i = door(u0, u1, z0, zs, n), door(u0+t, u1-t, z0, zs, n); ring(mat, o, i, v0, v1, col, .03)
def crescent(u, z, r, v0, v1, col, turn=0., mat='metal', n=7):  # a young moon, its horns to the east before it is turned
    h = r*.866; P = [(r*math.cos(a), r*math.sin(a)) for a in np.linspace(math.pi/3, math.pi*5/3, n+2)]
    P += [(r*.5-r*.92*math.sqrt(max(0, 1-(y/h)**2)), y) for y in np.linspace(-h, h, n)[1:-1]]
    c, s = math.cos(turn), math.sin(turn); poly(mat, [(u+x*c-y*s, z+x*s+y*c) for x, y in P], v0, v1, col)
def rose(u, z, r, v0, v1, col, mat='metal'):  # a carved compass rose: four long points, four short, flat
    P = []
    for i in range(16):
        q = r if i % 4 == 0 else (r*.56 if i % 2 == 0 else r*.26); a = math.pi*i/8+math.pi/2; P.append((u+q*math.cos(a), z+q*math.sin(a)))
    poly(mat, P, v0, v1, col)
def lozenge(u, z, w, h, v0, v1, col, mat='metal'): poly(mat, [(u-w, z), (u, z-h), (u+w, z), (u, z+h)], v0, v1, col)
def shard(u, v, z, h, r, col=TEAL, e=.32, lean=0., turn=0.):  # a crystal, six-sided, softly lit from within
    with at(tr(u, v, z), rot('y', lean), rot('z', turn)):
        with ext(e=0 if not e else e): lathe('smooth', [(r*.55, 0), (r, h*.24), (r*.9, h*.66), (.05, h)], 5, col=col, jit=.08)
def cone(u, v, z, r, h, col=NIGHT, seg=9): lathe('leather', [(r, 0), (r*.62, h*.3), (r*.28, h*.64), (.05, h)], seg, (u, v, z), col, jit=.05)
def candle(u, v, z, h, r=.75):
    lathe('smooth', [(r*1.1, 0), (r, .7), (r*.94, h-.3), (r*.55, h)], 5, (u, v, z), WAX, jit=.03)
    if FARF[0]: box('smooth', u-.08, u+.08, v-.08, v+.08, z+h, z+h+.6, INK, 0)
    flame(u, v, z+h+.2, 1.05)
def stick(u, v, z, h, r=.8, dish=2.3):
    lathe('metal', [(dish, 0), (.45, .9), (.4, h*.55), (.85, h*.66), (.45, h-1.1), (1.25, h-.4), (1.1, h)], 5, (u, v, z), BRASS)
def candlestick(u, v, z, top, r=.85, stem=5.0):  # its flame's foot at about `top`
    stick(u, v, z, stem, r); candle(u, v, z+stem, top-z-stem, r)
def lying(u, v, z, l, w, t, col, rz=0.):  # a great book, lying: boards, leaves, its spine south
    with at(tr(u, v, z), rot('z', rz)):
        if FARF[0]: bx('leather', -l/2, l/2, -w/2, w/2, 0, t, col); return
        bx('leather', -l/2, l/2, -w/2, w/2, 0, t*.24, col, 0); bx('leather', -l/2, l/2, -w/2, w/2, t*.76, t, col, 0)
        bx('parch', -l/2+.35, l/2-.35, -w/2+.3, w/2-.35, t*.2, t*.8, VELLUM, 0); bx('leather', -l/2, l/2, w/2-.55, w/2+.1, .02, t-.02, col, .25)
        bx('metal', -l*.3, -l*.3+.55, w/2+.02, w/2+.24, .1, t-.1, BRASSD, 0)
def bottle(u, v, z, h, r, col=TEAL, kind=0, e=0.):
    with ext(e=e): lathe('smooth', [(r*.75, 0), (r, h*.18), (r*.86, h*.42), (r*.28, h*.6), (r*.26, h*.82)] if kind == 0 else [(r*.85, 0), (r*.95, h*.55), (r*.34, h*.7), (r*.3, h*.82)], 6, (u, v, z), col, jit=.04)
    lathe('wood', [(r*.34, 0), (r*.38, h*.18)], 5, (u, v, z+h*.82), EDGE)
def roll(u, v, z, l, r, rz=0., tie=VIOLET, col=PARCH):  # a scroll lying along u, on z
    with at(tr(u, v, z+r), rot('z', rz)):
        side('parch', [(r*math.cos(2*math.pi*i/8), r*math.sin(2*math.pi*i/8)) for i in range(8)], -l/2, l/2, col)
        if not FARF[0]:
            for s in (-1, 1): side('smooth', [(r*.5*math.cos(2*math.pi*i/6), r*.5*math.sin(2*math.pi*i/6)) for i in range(6)], s*l/2-.12, s*l/2+.12, '#7a6040')
            if tie: side('cloth', [((r+.14)*math.cos(2*math.pi*i/8), (r+.14)*math.sin(2*math.pi*i/8)) for i in range(8)], -.5, .45, tie)
def sheet(u, v, z, w, l, rz=0., lines=3, mark=VIOLET):  # a written leaf, lying
    with at(tr(u, v, z), rot('z', rz)):
        bx('parch', -w/2, w/2, -l/2, l/2, 0, .14, PARCH, 0)
        if not FARF[0]:
            for k in range(lines): y = -l/2+l*(k+1)/(lines+1.4); bx('smooth', -w/2+.7, w/2-.8-(k % 3)*.7, y, y+.32, .1, .19, mark if k == 0 else '#76634a', 0)

# ---- the workstations
def grimoire(c, T):  # the open book under the seated apprentice's hands: the place and height the hall's desks keep
    for s in (-1, 1):
        P = [(s*.05, .85), (s*1.2, 1.45), (s*2.9, 1.2), (s*4.8, .75)]
        with at(tr(c, 0, T)):
            for (a, za), (b, zb) in zip(P, P[1:]):
                p, q = ((a, za), (b, zb)) if s > 0 else ((b, zb), (a, za))
                side_ = [(p[0], p[1]-.55), (q[0], q[1]-.55), (q[0], q[1]), (p[0], p[1])]
                poly('parch', side_, 14.8, 21.5, PARCH)
                if not FARF[0]:
                    for k in range(3): quad('smooth', [(p[0]*.9+q[0]*.1, 20.2-k*1.8, p[1]*.9+q[1]*.1+.06), (p[0]*.1+q[0]*.9, 20.2-k*1.8, p[1]*.1+q[1]*.9+.06), (p[0]*.1+q[0]*.9, 19.7-k*1.8, p[1]*.1+q[1]*.9+.06), (p[0]*.9+q[0]*.1, 19.7-k*1.8, p[1]*.9+q[1]*.1+.06)], col='#7a6450' if k or s < 0 else VIOLET)
    bx('leather', c-5.3, c+5.3, 14.3, 22, T, T+.45, PLUM, 0)
    bx('cloth', c-.35, c+.35, 21.6, 23.6, T+.12, T+.55, TEAL, 0)

def cradle(u, v, z, w, rz):  # a tome stood open on a slim brass stand
    with at(tr(u, v, z), rot('z', rz)):
        bx('metal', -1.6, 1.6, -.9, 1.3, 0, .6, BRASSD, 0); bx('metal', -.3, .3, -.3, .3, .4, 3, BRASS, 0)
        with at(tr(0, .5, 2.4), rot('x', .26)):
            bx('metal', -w/2-.3, w/2+.3, -.3, .9, -.2, .35, BRASS, 0)
            for s in (-1, 1):
                with at(rot('z', s*.13)):
                    a, b = sorted((s*.08, s*(w/2+.35))); bx('leather', a, b, -.85, -.25, .3, 9.2, PLUM, .2)
                    a, b = sorted((s*.12, s*w/2)); bx('parch', a, b, -.3, .15, .7, 8.7, PARCH, 0)
                    if not FARF[0]:
                        if s < 0:
                            for k in range(5): bx('smooth', -w/2+.7, -.9-(k % 2)*.9, .1, .22, 6.9-k*1.25, 7.3-k*1.25, VIOLET if k == 0 else '#6e5a48', 0)
                        else: crescent(w*.26, 4.8, 2.1, .1, .28, VIOLET, .5, 'smooth'); lozenge(w*.3, 5.0, .45, .75, .12, .34, BRASSD)

def leg(u, v, T):  # a slim turned leg, its waist and its foot
    lathe('wood', [(.85, 0), (.55, 1.7), (.62, 6.5), (.88, 10.6), (.5, 11.8), (.9, T-3.6)], 6, (u, v, 0), OAK, jit=.04)
    bx('wood', u-1.05, u+1.05, v-1.05, v+1.05, T-3.8, T-1.6, OAK, 0)

def desk(lectern=False):
    W = 44 if lectern else 64; T = 21
    m1 = W-(13.5 if lectern else 18.5)  # the cupboard begins
    c = W/2+1.5; far = FARF[0]
    with painted(0, T):
        for (a, b), col in zip(((0, 8.3), (8.3, 16.1), (16.1, 23.3)), TOPS): bx('wood', 0, W, a, b-(0 if far else .06), T-1.5, T, col, .35)
        bx('wood', -.15, W+.15, 23.25, 24.1, T-1.55, T-.05, EDGE, .3)
        bx('metal', 2, W-2, 24.05, 24.25, T-.95, T-.65, BRASSD, 0)
        bx('wood', 1.4, W-1.4, 1.4, 22.6, T-2.3, T-1.45, SHADE, 0)
        # the open end: two turned legs a side, a low rail and two great books on it
        for v in (3.4, 20.6):
            if far: bx('wood', 2.4, 4.0, v-.8, v+.8, 0, T-2, OAK); bx('wood', 11.2, 12.8, v-.8, v+.8, 0, T-2, OAK)
            else: leg(3.2, v, T); leg(12, v, T)
        for u in (3.2, 12): bx('wood', u-.45, u+.45, 3.4, 20.6, 3.4, 4.5, OAKD, 0)
        bx('wood', 3.2, 12, 6, 7.2, 3.6, 4.4, OAKD, 0); bx('wood', 3.2, 12, 16.4, 17.6, 3.6, 4.4, OAKD, 0)
        lying(7.6, 11.8, 4.5, 8.4, 9.4, 2.4, VIOLETD, .09); lying(7.9, 11.4, 6.9, 7.2, 8.2, 1.9, '#2f5a58', -.13)
        # the knee room: one shallow round arch under the top
        R_ = [(12.9, T-2.3)] + [(12.9+(m1-12.9)*t, 15.2+2.9*math.sin(math.pi*t)**.55) for t in np.linspace(0, 1, 5 if far else 11)] + [(m1, T-2.3)]
        poly('wood', R_[::-1], 21.0, 21.9, LIT)
        # the closed end: a round-headed night-blue door in warm timber, on two feet
        a, b = m1, W-2; mid = (a+b)/2; dw = min(b-a-3.6, 10)
        bx('wood', a, b, 2.4, 21.6, 1.8, T-2.3, OAK, .3)
        bx('wood', a-.45, b+.45, 2.0, 22.4, 1.4, 2.9, EDGE, .3)
        for u in (a-.2, b-1.6):
            for v in (2.4, 19.8): bx('wood', u, u+1.8, v, v+2.2, 0, 1.5, SHADE, 0)
        poly('wood', door(mid-dw/2, mid+dw/2, 4.2, 16.6-dw/2, 4 if far else 9), 21.5, 21.95, NIGHT)
        archband(mid-dw/2-1, mid+dw/2+1, 3.9, 16.6-dw/2, 1.05, 21.6, 22.6, LIT, n=9)
        if not far:
            crescent(mid-.2, 11.4, 2.5, 21.9, 22.35, BRASS, .55)
            for z in (6.4, 14.2): bx('metal', mid-dw/2+.1, mid-dw/2+3.4, 21.9, 22.3, z, z+.55, BRASSD, 0)
            prism('metal', disc(mid+dw*.3, 8.2, .6, 6), 21.9, 22.7, 0, BRASSL)
        # behind: a panelled board with the moon and two lozenges
        bx('wood', 12, m1+.4, 2.2, 3.0, 7.4, T-2.3, NIGHTD, 0); bx('wood', 11.6, m1+.6, 1.8, 3.3, 6.6, 8.0, OAK, .2)
        if not far:
            g = (12+m1)/2
            with at(tr(g, 2.2, 0), rot('z', math.pi)):
                crescent(0, 13.6, 3.0, .05, .5, BRASSD, .55)
                for s in (-1, 1): lozenge(s*(m1-12)*.32, 13.6, .9, 1.6, .05, .4, BRASSD)
    with painted(T-2, T+14):
        grimoire(c, T)
        cradle(11 if lectern else 17.5, 6.6, T, 10 if lectern else 12.6, .2)
        lx, lv = (31, 12) if lectern else (52, 12)
        candlestick(lx, lv, T, T+11.2, .85)
        # ink and quill to the writer's side
        ix, iv = (36.4, 16.4) if lectern else (c+7.4, 15)
        lathe('smooth', [(1.15, 0), (1.4, .5), (1.2, 1.4), (.5, 1.9), (.65, 2.4)], 6, (ix, iv, T), INK)
        if not far:
            with at(tr(ix, iv, T+2.1)):
                tube('smooth', [(0, 0, 0), (1.1, -.5, 2.6), (2.4, -1.1, 5.2)], .14, 4, BONE, n=2)
                for s in (-1, 1): quad('smooth', [(.6, -.3, 1.6), (1.35+s*.95, -.65-s*.3, 3.4), (2.1+s*.85, -1.0-s*.3, 5.4), (2.8, -1.3, 6.3)], col='#e6dfcc', two=True)
        if lectern:
            sheet(8.4, 18.6, T+.02, 7.4, 6.4, .22)
        else:
            lying(41, 6.6, T, 8.4, 6.4, 1.8, '#2f5a58', .16); lying(41.3, 6.4, T+1.8, 7, 5.4, 1.4, ROSE, -.14)
            sheet(12.6, 18.4, T+.02, 8.8, 7, .2); sheet(20.2, 19.4, T+.2, 7, 5.8, -.17, 2)
            sheet(47.4, 18.8, T+.02, 6.6, 8, .28)
            roll(57, 18.6, T, 8.4, 1.05, -.3); roll(58, 6.4, T, 7.6, .95, 1.25, TEAL)
            bottle(58.6, 13.4, T, 5.6, 1.5, VIOLET, 0, .1); bottle(47, 5.6, T, 4.4, 1.0, TEAL, 1, .1)
            # the seeing-stone: a slim shard in a brass claw
            lathe('metal', [(2.0, 0), (1.8, .5), (.55, 1.1), (.5, 2.2), (1.3, 3.0)], 6, (7, 12, T), BRASS)
            shard(7, 12, T+2.6, 6.0, 1.2, TEAL, .11, .1, .3)

def console():  # a familiar's: the seeing orb on a three-legged carved stand, a stool with its book. 28 x 14 x 20
    far = FARF[0]
    with painted(0, 18):
        for k in range(3):
            a = k*2.094+1.57; ca, sa = math.cos(a), math.sin(a)
            tube('wood', [(10+5.6*ca, 7+5.6*sa, .3), (10+2.9*ca, 7+2.9*sa, 2.6), (10+2.4*ca, 7+2.4*sa, 5.6), (10+3.8*ca, 7+3.8*sa, 8.4)], .62, 4, OAK, n=2)
        lathe('wood', [(1.5, 2.2), (1.9, 4), (1.2, 6.4), (3.4, 7.8), (4.6, 8.6), (4.2, 9.2)], 9, (10, 7, 0), EDGE)
        bx('wood', 17.4, 26.6, 3.6, 11.4, 4.2, 5.4, OAK, .35)
        for u in (18.6, 25.4):
            for v in (4.8, 10.2): lathe('wood', [(.7, 0), (.45, 1), (.65, 4.3)], 5, (u, v, 0), OAKD)
        lying(22.2, 7.6, 5.4, 7.4, 5.4, 1.7, PLUM, .12)
        for k in range(4):
            a = k*1.571+.79; ca, sa = math.cos(a), math.sin(a)
            tube('metal', [(10+3.9*ca, 7+3.9*sa, 9), (10+5.3*ca, 7+5.3*sa, 11.4), (10+4.9*ca, 7+4.9*sa, 13.6)], .34, 3, BRASS, n=2)
        shard(24.6, 5.6, 7.1, 4.2, .85, VIOLET, .12, .18)
        sheet(21, 9.6, 7.12, 3.2, 3.6, -.3, 2)
    n = 6 if far else 12; r = 5.0; cz = 14.3
    lathe('smooth', [(max(.05, r*math.sin(math.pi*i/(n//2+2))), -r*math.cos(math.pi*i/(n//2+2))) for i in range(n//2+3)], 6 if far else 12, (10, 7, cz), TEALD, jit=0)
    face = disc(10, cz, r*.74, n)  # the sight in it: a lens standing proud of the ball, facing south
    V = [(x, -(7+r*.98), z) for x, z in face]; U = [((x-10)/(r*1.48)+.5, (z-cz)/(r*1.48)+.5) for x, z in face]
    with ext(e=.22): add('screen', V, [tuple(range(n))], U, TEAL, 0)
    if not far:
        ring('metal', *[[(10+q*math.cos(t), cz+q*math.sin(t)) for t in np.linspace(0, 2*math.pi, 15)] for q in (r*.86, r*.74)], 7+r*.6, 7+r*1.0, BRASSD)
        with at(tr(10, 7, cz+r)): lathe('metal', [(1.1, -.3), (.5, .2), (.3, .8)], 6, col=BRASS)

def roomcog():  # a department's: a night-blue cabinet and the tall speaking mirror between two crystals. 32 x 10 x 24
    far = FARF[0]
    with painted(0, 22):
        for u in (1.2, 28.6): bx('wood', u, u+2.2, 1, 9, 0, 1.6, SHADE, .35)
        bx('wood', 1.4, 30.6, .6, 8.2, 1.4, 11.6, OAK, .3)
        bx('wood', .2, 31.8, .2, 9.4, 11.5, 13.0, EDGE, .35)
        for a in (3.2, 20.4):
            poly('wood', door(a, a+8.4, 2.6, 6, 4 if far else 8), 8.2, 8.55, NIGHT)
            if not far: archband(a-.8, a+9.2, 2.4, 6, .9, 8.3, 9.0, LIT); crescent(a+4.2, 6.4, 1.8, 8.55, 8.95, BRASS, .55 if a < 10 else 2.6)
        if not far:
            for k, col in enumerate((TEAL, VIOLET, TEAL)): prism('smooth', disc(16, 3.8+k*2.7, .72, 6), 8.2, 8.75, 0, col)
        # the mirror: round-headed, a brass frame, the moon over it
        poly('wood', door(9.6, 22.4, 13, 16.4, 4 if far else 10), 4.4, 6.6, NIGHTD)
        archband(9.2, 22.8, 13, 16.4, 1.2, 5.6, 7.6, BRASS, 'metal', 10)
        if not far:
            crescent(16, 23.5, 1.5, 6.2, 7.0, BRASSL, math.pi/2)
            bx('metal', 8.6, 23.4, 5.2, 8.0, 12.9, 13.7, BRASSD, .2)
            roll(4.6, 4.8, 13, 6, .95, .3); lying(27.4, 4.6, 13, 6.4, 5, 1.6, '#2f5a58', -.14)
        for u, h in ((3.6, 8.4), (28.6, 5.6)):
            if u < 10:
                lathe('metal', [(1.5, 0), (.55, .8), (1.15, 1.7)], 6, (u, 6, 13), BRASS); shard(u, 6, 14.4, h, .95, TEAL, .12)
            else: shard(u, 4.6, 14.4, h-1, .85, VIOLET, .12)
    P = door(10.6, 21.4, 14.1, 16.4, 4 if far else 9)
    V = [(x, -7.0, z) for x, z in P]; U = [((x-10.6)/10.8, (z-14.1)/7.7) for x, z in P]
    with ext(e=.3): add('screen', V, [tuple(range(len(P)))[::-1]], [U[i] for i in range(len(P))][::-1], TEAL, 0)

# ---- storage
OX, SEA, DUSK, OCHRE, UMBER = ['#6b3038', '#7a3a3c', '#5a2834'], ['#2f5a58', '#3a6a62', '#284a50'], ['#463670', '#54427c', '#372c5e'], ['#9a7a4a', '#ab8c58', '#846840'], ['#5c3c2c', '#6d4834', '#4c3026']
def spine(u0, u1, z0, z1, front, col):  # a book's mass, its spine's two edges softened: 20 triangles
    slab('leather', [(u0, 1.0), (u1, 1.0), (u1, front-.45), (u1-.4, front), (u0+.4, front), (u0, front-.45)], z0, z1, col)
def row(u, z, fam, sizes, front=7.2, band=()):  # a mass of books: (thickness, height) each -> where it ends
    for i, (t, h) in enumerate(sizes):
        d = (0, -.5, .2, -.25, .1)[i % 5]
        spine(u, u+t-.14, z, z+h, front+d, fam[i % len(fam)])
        if i in band and not FARF[0]: box('metal', u+.4, u+t-.54, front+d-.1, front+d+.16, z+h*.72, z+h*.72+.7, BRASSD, 0)
        u += t
    return u
def lean(u, z, t, h, col, a):  # leaning on its neighbour, a > 0 its top to the east
    with at(tr(u, 0, z), rot('y', a)): bx('leather', -t if a > 0 else 0, 0 if a > 0 else t, 1.0, 6.6, 0, h, col, .32, .05)

def carcass(W, d, H, posts, shelves):  # a case: back, slim round posts, shelves, a moulded head
    far = FARF[0]
    bx('wood', .6, W-.6, .1, .9, 2, H-3, NIGHTD, 0)
    bx('wood', .2, W-.2, .2, d+.1, .0, 2.4, OAKD, .35)
    for u in posts:
        if far: bx('wood', u-.8, u+.8, .4, d-.4, 2.3, H-2.4, OAK)
        else:
            bx('wood', u-.55, u+.55, .4, d-1.6, 2.3, H-2.4, OAKD, 0)
            lathe('wood', [(.9, 0), (.62, 1.2), (.7, (H-4.7)*.5), (.9, H-4.7)], 6, (u, d-1.1, 2.3), LIT, jit=.04)
    for z in shelves: bx('wood', .9, W-.9, .5, d-.9, z-1.0, z, OAK, .2)
    bx('wood', .2, W-.2, .2, d, H-2.6, H-1.3, OAK, .25)
    bx('wood', 0, W, .2, d+.45, H-1.4, H, EDGE, .35)

def heads(W, posts, z, top, v, r=3.0):  # in each bay the head is a flat round arch
    for a, b in zip(posts, posts[1:]):
        m = (a+b)/2; n = 4 if FARF[0] else 10
        C_ = [(a+(b-a)*t, z+r*math.sin(math.pi*t)**.5) for t in np.linspace(0, 1, n+1)]
        poly('wood', [(a, top)] + C_ + [(b, top)], v-.9, v, OAK)
        if not FARF[0]: crescent(m, top-1.7, 1.15, v-.05, v+.35, BRASS, math.pi/2, n=5)

def shelf(b=False):  # 64 x 10 x 42
    posts = [1.3, 22.4, 42.6, 62.7] if not b else [1.3, 18, 45, 62.7]
    rows = [2.4, 14.8, 27.2]
    with painted(0, 42):
        carcass(64, 9.2, 41.6, posts, rows[1:])
        heads(64, posts, 35.4 if not b else 35.2, 39.2, 8.6)
        z0, z1, z2 = rows
        if not b:
            u = row(2.6, z0, UMBER, [(2.6, 9.4), (2.2, 9.8), (2.8, 9.0)], band=(0, 2)); lean(u+4.4, z0, 2.0, 9.4, OCHRE[0], -.42)
            lying(19.3, 4.6, z0, 4.8, 6.4, 2.2, DUSK[0], 0); lying(19.4, 4.6, z0+2.2, 4.2, 5.8, 1.7, SEA[0], .1)
            row(23.6, z0, DUSK, [(2.0, 10), (2.4, 9.2), (2.0, 10.4), (2.8, 8.4), (2.2, 9.6)], band=(1, 3))
            bottle(38.6, 5.2, z0, 7.6, 2.0, TEAL, 0, .08)
            u = row(44, z0, OX, [(3.0, 9.0), (2.4, 9.6)], band=(0,)); row(u+2.6, z0, OCHRE, [(2.2, 8), (2.6, 8.6), (2.0, 7.6), (2.4, 8.2)])
            u = row(2.6, z1, SEA, [(2.2, 10.2), (2.6, 9.6), (2.0, 10.6), (2.4, 9.0)], band=(0, 2)); bottle(u+3.2, 5.0, z1, 5.6, 1.5, VIOLET, 1, .08)
            roll(17.4, 3.4, z1, 6.6, 1.3, 1.45); roll(19.8, 4.2, z1, 6, 1.2, 1.62, TEAL)
            u = row(23.6, z1, OCHRE, [(2.4, 8.8), (2.0, 9.4)], band=(1,)); lean(u+4.2, z1, 2.1, 9.6, OX[1], -.4)
            lathe('metal', [(2.0, 0), (1.6, .5), (.45, 1.0), (.5, 2.4)], 6, (37.4, 5, z1), BRASSD); lathe('smooth', [(max(.05, 2.5*math.sin(math.pi*i/6)), -2.5*math.cos(math.pi*i/6)) for i in range(7)], 9, (37.4, 5, z1+4.7), TEAL, jit=0)
            row(44.2, z1, UMBER, [(2.2, 9.6), (2.8, 10.4), (2.2, 9.2), (2.4, 10), (2.0, 8.8), (2.6, 9.6)], band=(1, 4))
            row(3.0, z2, OX, [(2.4, 7.6), (2.0, 8.2), (2.2, 7.0)], band=(1,)); shard(16.4, 4.8, z2, 6.4, 1.5, VIOLET, .1, -.12)
            row(24.2, z2, DUSK, [(2.8, 7.4), (2.4, 8.0), (2.0, 7.0), (2.6, 7.8)]); lying(37.6, 4.6, z2, 6, 6.2, 1.9, UMBER[1], -.1)
            u = row(45, z2, SEA, [(2.2, 7.8), (2.4, 7.2)], band=(0,)); bottle(u+4.2, 5.0, z2, 6.4, 1.9, ROSE, 0); row(58, z2, OCHRE, [(2.0, 7.2), (2.2, 6.6)])
        else:
            row(2.8, z0, DUSK, [(2.6, 9.8), (2.2, 9.0), (3.0, 10.2), (2.4, 8.6)], band=(2,))
            roll(25, 4.4, z0, 9.4, 1.5, .1); roll(26, 6.2, z0, 9, 1.4, -.14, TEAL); roll(25.6, 5.2, z0+2.6, 8.6, 1.4, .02, None)
            row(33.2, z0, SEA, [(2.4, 9.4), (2.0, 10.0), (2.6, 8.8), (2.2, 9.2)], band=(1,))
            u = row(46.4, z0, OCHRE, [(2.4, 8.4), (2.2, 9.0)]); lean(u+4.0, z0, 2.0, 8.8, UMBER[0], -.4); bottle(59, 5.0, z0, 6.6, 1.8, VIOLET, 0, .08)
            u = row(2.8, z1, OCHRE, [(2.2, 9.0), (2.6, 9.6)], band=(1,)); shard(u+3.6, 4.8, z1, 7.6, 1.6, TEAL, .1, .1)
            u = row(19.4, z1, OX, [(2.4, 10), (2.2, 9.4), (2.8, 10.6), (2.0, 9.0), (2.4, 9.8), (2.2, 8.6)], band=(0, 3)); lean(u+4.4, z1, 2.2, 9.2, DUSK[1], -.45)
            lying(42.4, 4.6, z1, 4.0, 6.2, 2.0, SEA[1], .06); bottle(42.4, 4.6, z1+2.0, 5.0, 1.4, TEAL, 1, .08)
            row(46.6, z1, UMBER, [(2.6, 9.0), (2.2, 9.6), (2.4, 8.4), (2.8, 9.2), (2.0, 8.8)], band=(0,))
            u = row(3.0, z2, SEA, [(2.0, 7.6), (2.4, 7.0)]); lathe('metal', [(1.6, 0), (.45, .8), (.5, 1.6)], 6, (13.6, 5, z2), BRASSD); lathe('smooth', [(max(.05, 2.2*math.sin(math.pi*i/6)), -2.2*math.cos(math.pi*i/6)) for i in range(7)], 9, (13.6, 5, z2+3.6), VIOLET, jit=0)
            row(20, z2, UMBER, [(2.4, 7.0), (2.0, 7.8), (2.6, 7.2), (2.2, 8.0)], band=(1,)); roll(36, 5, z2, 8.6, 1.4, -.08); roll(36.4, 5, z2+2.6, 7.4, 1.2, .1, TEAL)
            row(47, z2, DUSK, [(2.8, 8.0), (2.2, 7.4), (2.4, 7.8)], band=(2,)); bottle(59, 5, z2, 6.2, 1.6, TEAL, 1, .08)

def shelfb(): shelf(True)

def scrollend(u, z, r, col=PARCH, tie=None):  # a scroll in its pigeonhole, seen by its end
    if FARF[0]: poly('parch', disc(u, z, r, 6), 1, 5.0, col); return
    poly('parch', disc(u, z, r, 8, .39), 1, 5.0, col)
    poly('smooth', disc(u, z, r*.56, 6), 4.9, 5.14, '#7c6242')
    if tie: poly('cloth', disc(u, z, r+.14, 8, .39), 3.9, 4.6, tie)

def archive():  # the petitions' shelf: scrolls in their pigeonholes under a round head. 32 x 6 x 40
    with painted(0, 40):
        carcass(32, 5.6, 40, [1.2, 11, 21, 30.8], [11.2, 20.0, 28.8])
        heads(32, [1.2, 11, 21, 30.8], 34.0, 37.6, 5.4, 1.9)
        R_ = random.Random(5)
        for j, z in enumerate((2.4, 11.2, 20.0, 28.8)):
            for i, a in enumerate((1.9, 11.7, 21.7)):
                n = R_.choice((5, 4, 3, 5, 2)) if j < 3 else R_.choice((2, 3))
                for k, (x, h) in enumerate(((1.8, 0), (4.3, 0), (6.8, 0), (3.0, 2.15), (5.5, 2.15))[:n]):
                    scrollend(a+x, z+1.25+h, 1.22, R_.choice((PARCH, '#bfa97c', '#c6b488')), R_.choice((None, None, None, VIOLET, TEAL)))

# ---- the small things
def paper_stack():  # grimoires and a rune page, a crystal to weigh it down. 16 x 14 x 24
    with painted(0, 18):
        z = 0
        for l, w, t, col, rz, du in ((12.6, 10.4, 3.4, DUSK[0], .08, 0), (11.4, 9.4, 3.0, SEA[0], -.17, .5), (10.6, 9.0, 2.6, OX[0], .12, -.4), (8.6, 7.4, 2.2, UMBER[1], -.08, .3)):
            lying(8+du, 7, z, l, w, t, col, rz); z += t
        sheet(8, 7.2, z, 6.6, 7.4, .34)

def scroll_pile():  # a basket of scrolls and some rolled loose. 36 x 10 x 14
    with painted(0, 13):
        lathe('wood', [(3.6, 0), (4.6, 1.4), (4.9, 5.6), (4.5, 6.4), (4.1, 5.8), (3.6, 1.6)], 8, (7, 5, 0), OAK)
        lathe('metal', [(4.95, 0), (5.15, .5), (4.85, 1.0)], 8, (7, 5, 4.6), BRASSD)
        for k, (du, dv, h, tie) in enumerate(((0, 0, 11.6, VIOLET), (-1.9, .9, 9.8, None), (1.8, -.6, 10.4, TEAL), (.4, 1.9, 9.0, None), (-.6, -1.8, 9.6, VIOLET))):
            with at(tr(7+du, 5+dv, 1.8), rot('y', du*.09), rot('x', dv*.09)):
                lathe('parch', [(.95, 0), (.95, h-2)], 6, col=PARCH); lathe('smooth', [(.45, 0), (.1, .3)], 5, (0, 0, h-2), '#7c6242')
                if tie: lathe('cloth', [(1.08, 0), (1.08, .9)], 6, (0, 0, h*.5), tie)
        for u, v, z, rz, tie in ((18.4, 3.2, 0, .18, VIOLET), (19.2, 6.6, 0, -.13, TEAL), (18.8, 4.8, 2.1, .05, None), (28.6, 4, 0, .62, VIOLET), (29.4, 7, 0, -.34, None)): roll(u, v, z, 8.6, 1.15, rz, tie)

def books():
    with painted(0, 16):
        z = 0
        for l, w, t, col, rz, du in ((14, 10, 3.4, OX[0], .09, 0), (12.8, 9.2, 3.0, DUSK[0], -.16, .5), (11.4, 8.4, 2.7, SEA[0], .05, -.4), (9.8, 7.4, 2.4, PLUM, -.22, .3)):
            lying(9+du, 7, z, l, w, t, col, rz); z += t
        roll(9.6, 7, z, 7.2, .95, .55)
        with at(tr(17.6, 7, 0), rot('y', -.24)): bx('leather', -1.1, 1.1, -3.6, 3.6, 0, 12, DUSK[1], .35); bx('metal', -1.18, 1.18, 3.4, 3.8, 8.6, 9.4, BRASSD, 0)

def crate():  # an iron-bound chest under a low round lid. 28 x 24 x 24
    with painted(0, 22):
        for u in (1.4, 24.4):
            for v in (3.2, 18.6): bx('wood', u, u+2.2, v, v+2.2, 0, 2, SHADE, .35)
        bx('wood', 1.6, 26.4, 3.4, 20.6, 1.8, 13.4, OAK, .35)
        lid = [(3.2, 13.6)] + [(12+8.8*math.cos(a), 14.6+4.8*math.sin(a)) for a in np.linspace(math.pi, 0, 9)] + [(20.8, 13.6)]
        side('wood', lid, 1.4, 26.6, LIT, .2)
        bx('wood', 1.3, 26.7, 3.1, 20.9, 12.6, 13.8, EDGE, .25)
        for u in (4.4, 21.4):
            bx('metal', u, u+2.2, 3.0, 21.2, 1.6, 12.5, IRON, .2)
            side('metal', [(v, z+.45) for v, z in lid[1:-1]] + [(v, z-.2) for v, z in lid[-2:0:-1]], u, u+2.2, IRON)
            for z in (4, 10.4): prism('metal', disc(u+1.1, z, .55, 6), 21.0, 21.55, 0, BRASSD)
        bx('metal', 11.6, 16.4, 20.6, 21.6, 8.4, 13.4, BRASS, .35); crescent(14, 11, 1.6, 21.6, 21.95, BRASSD, -math.pi/2, n=5); box('smooth', 13.7, 14.3, 21.6, 21.9, 9.0, 9.8, INK, 0)

def candles():  # a cluster in a brass dish. 24 x 24 x 18
    with painted(0, 14):
        lathe('metal', [(8.6, 0), (9.4, .5), (10.8, 1.4), (10.4, 1.9), (9.2, 1.3), (.5, 1.1)], 11, (12, 12, 0), BRASS)
        lathe('smooth', [(6.8, 0), (5.6, .45), (2, .8), (.2, .9)], 9, (12, 12, 1.1), '#cdbd98')
    for u, v, h, r in ((12, 12, 11.4, 1.35), (8.6, 13.6, 7.6, 1.15), (15.4, 10.4, 8.8, 1.1), (14.8, 15.2, 5.0, 1.3), (9.6, 8.6, 4.2, 1.0)):
        candle(u, v, 1.5, h, r)
        if not FARF[0]: tube('smooth', [(u+r*.95, v+.3, 1.5+h-.4), (u+r*1.08, v+.4, 1.5+h*.62), (u+r*1.02, v+.35, 1.5+h*.45)], .24, 3, WAX, n=1)

def brazier():  # a cauldron on its tripod over the embers. 14 x 14 x 26, from u 2
    with painted(0, 22):
        for a in (.4, 2.5):
            d, e = 5.4*math.cos(a), 5.4*math.sin(a); tube('wood', [(9-d, 7-e, 1.2), (9+d, 7+e, 1.4)], 1.05, 6, OAKD, smooth=False)
        for k in range(3):
            a = k*2.094+1.6; ca, sa = math.cos(a), math.sin(a); tube('metal', [(9+6.4*ca, 7+6.4*sa, .2), (9+5.2*ca, 7+5.2*sa, 5), (9+5.6*ca, 7+5.6*sa, 11), (9+5.2*ca, 7+5.2*sa, 14)], .48, 4, IRON, n=2)
        lathe('metal', [(1, 7.8), (4.2, 8.8), (6.1, 12), (6.2, 14.6), (5.0, 17.8), (5.2, 19), (6.2, 19.8), (5.6, 20.3), (4.9, 19.4), (.3, 19)], 12, (9, 7, 0), '#363b5a')
        lathe('metal', [(6.15, 0), (6.45, .5), (6.15, 1)], 12, (9, 7, 13.6), BRASSD)
        with at(tr(9, 0, 0)): crescent(0, 13.2, 1.7, 13.1, 13.6, BRASS, math.pi/2, n=5)
    for du, dv, k in ((-1.6, 2.6, 1.8), (1.8, 2.8, 1.5), (.2, 1.0, 1.75)): flame(9+du, 7+dv, 2.2, k)
    with ext(e=.12): lathe('smooth', [(5.0, 0), (3.2, .45), (.2, .65)], 12, (9, 7, 19.2), TEAL, jit=.02)
    for u, v, z, r in ((7.4, 6.6, 20.2, 1.0), (10.6, 8, 20.0, .75)):
        with ext(e=.14): lathe('smooth', [(max(.05, r*math.sin(math.pi*i/4)), -r*math.cos(math.pi*i/4)) for i in range(5)], 8, (u, v, z), TEAL, jit=0)
    tube('wood', [(10.5, 7, 19.5), (12.6, 7.6, 22.4), (14.2, 8, 25.4)], .42, 5, EDGE, n=2)

def recaff():  # the stove, its copper kettle and a crooked flue. 32 x 16 x 36
    with painted(0, 30):
        for u in (2, 27.6):
            for v in (2.4, 11.6): lathe('metal', [(1.1, 0), (.6, .8), (.9, 3)], 6, (u+1.2, v+1.2, 0), IRON)
        bx('metal', 1.4, 30.6, 2.2, 13.8, 2.8, 14.6, IRON, .5)
        bx('stone', 0, 32, 1.2, 15.2, 14.5, 16.6, '#5d5f7a', .4); bx('metal', .8, 31.2, 1.8, 14.6, 2.4, 3.8, IRONL, .2)
        poly('metal', door(4.4, 15.8, 4.2, 7.4, 8), 13.7, 14.3, INK)
        archband(3.4, 16.8, 3.9, 7.4, 1.2, 13.8, 14.9, BRASSD, 'metal')
        for u in (18.4, 24.8):
            bx('wood', u, u+5.4, 13.5, 14.2, 5, 12.6, NIGHT, .2); prism('metal', disc(u+2.7, 9, .7, 6), 14.1, 14.8, 0, BRASS)
    for x, k in ((7.6, 1.6), (10.1, 1.75), (12.6, 1.4)): flame(x, 14.6, 4.4, k)
    for u in (8.2, 11.9): bx('metal', u-.22, u+.22, 14.5, 14.95, 4.2, 12.6, IRON, 0)
    with painted(12, 36):
        C_ = '#9a5e3c'
        lathe('metal', [(3.8, 0), (5.6, 1.2), (5.9, 3.2), (4.8, 6), (2.8, 7.4), (2.3, 7.7), (2.6, 8.3), (.3, 9)], 10, (11, 8, 16.6), C_, jit=.03)
        lathe('wood', [(.4, 0), (.9, .7), (.15, 1.6)], 6, (11, 8, 25.5), OAKD)
        tube('metal', [(6.2, 8, 19.4), (3.8, 8, 20.6), (2.8, 8, 23.2), (1.6, 8, 24.4)], .75, 5, C_, n=2)
        tube('wood', [(7.4, 8, 23.6), (7.8, 8, 27.6), (11, 8, 29.4), (14.2, 8, 27.6), (14.6, 8, 23.6)], .48, 4, OAKD, n=2)
        tube('metal', [(26, 5, 16.4), (26, 5, 23), (27, 5, 26), (26.4, 5, 31.6)], 1.7, 6, IRONL, n=2)
        lathe('metal', [(2.05, 0), (2.05, .9)], 8, (26.2, 5, 20), BRASSD)
        cone(26.4, 5, 31.4, 2.7, 4.4, NIGHT, 8)
        for u, col, h in ((19.4, PARCH, 2.6), (22.4, '#2f5a58', 2.2)): lathe('smooth', [(.85, 0), (1.15, .4), (1.15, h), (.9, h), (.85, .8)], 4, (u, 11.6, 16.6), col)

def mailbox():  # the petitions' box: a little tower of its own, night-blue under a slate cone. 20 x 19 x 32
    with painted(0, 32):
        bx('stone', 2.4, 17.6, 2.6, 16.4, 0, 2.2, '#585b76', .5)
        lathe('wood', [(6.9, 0), (6.2, 1.2), (5.7, 19.6), (6.5, 20.8)], 8, (10, 9.5, 2.2), NIGHT)
        for z, r in ((3.6, 6.55), (21.0, 6.3)): lathe('metal', [(r, 0), (r+.45, .55), (r, 1.1)], 8, (10, 9.5, z), BRASSD)
        cone(10, 9.5, 23, 8.4, 8.6, '#4a3a6e', 10)
        crescent(10, 32.4, 1.3, 9.2, 9.9, BRASSL, math.pi/2, n=5)
        front = 9.5+5.75
        poly('wood', door(6.8, 13.2, 5.4, 10.8, 6), front-.6, front+.35, LIT)
        bx('metal', 6.2, 13.8, front-.6, front+.9, 17.0, 19.0, BRASS, .3); box('smooth', 7.1, 12.9, front+.8, front+1.02, 17.7, 18.3, INK, 0)
        bx('parch', 8.2, 11.8, front+.6, front+1.3, 15.6, 17.4, PARCH, 0); prism('smooth', disc(10, 16.1, .7, 6), front+1.2, front+1.6, 0, ROSE)
        rose(10, 10.2, 2.3, front+.3, front+.75, BRASS)

# ---- the kitchen's board
def table():  # the refectory's trestle. 92 x 22 x 21, its top at 16.6
    with painted(0, 18):
        for (v0, v1), col, du in zip(((0, 7.2), (7.4, 14.6), (14.8, 22)), TOPS, (0, .35, -.25)): bx('wood', 1.6+du, 90.4+du, v0, v1, 14.6, 16.6, col, .4)
        for u in (0, 90.2): bx('wood', u, u+1.8, .2, 21.8, 14.4, 16.7, OAKD, .35)
        for u in (10, 79):
            bx('wood', u-1, u+4, 3, 19, 0, 1.8, OAKD, .35); bx('wood', u-.6, u+3.6, 4.4, 17.6, 13, 14.6, OAKD, .25)
            side('wood', [(7, 1.7), (15, 1.7), (13.2, 4), (12.4, 7.4), (13.8, 10.8), (16, 13.1), (6, 13.1), (8.2, 10.8), (9.6, 7.4), (8.8, 4)], u, u+3, OAK, .2)
        bx('wood', 7, 85, 10, 12, 5.6, 7.6, OAK, .25)
        for u in (7.6, 83.4): bx('wood', u, u+1, 9.4, 12.6, 4.8, 8.4, EDGE, .2)
        lathe('metal', [(2.4, 0), (.6, .6), (.55, 2), (1.3, 2.4)], 7, (46, 11, 16.6), BRASS)
        for u, v in ((17, 7), (33, 15), (68, 14)):
            lathe('smooth', [(1.8, 0), (3.2, .55), (2.8, .8), (.3, .6)], 6, (u, v, 16.6), '#a8987a')
            lathe('wood', [(1.0, 0), (1.3, 1.5), (1.05, 3), (.9, 2.6)], 5, (u+5.2, v-.8, 16.6), OAKD)
        lying(70, 8, 16.6, 6.4, 5, 1.6, DUSK[0], .3)
    candle(46, 11, 17.6, 1.4, .85)

def bench():  # 92 x 9 x 9
    with painted(0, 9):
        bx('wood', .2, 91.8, .8, 8.2, 6.9, 8.9, LIT, .4)
        for u in (7, 44, 82):
            side('wood', [(1.6, 0), (3.6, 0), (4.5, 1.8), (5.4, 0), (7.4, 0), (6.6, 7), (2.4, 7)], u, u+2.2, OAKD)
        bx('wood', 8, 84, 3.9, 5.1, 3.0, 4.4, OAK, 0)

# ---- the master's
def lord_desk():  # 88 x 26 x 22, its top at 17.2
    T = 17.2; far = FARF[0]
    with painted(0, 18):
        bx('wood', 0, 88, 0, 26, T-1.8, T, TOPS[0], .5); bx('wood', .6, 87.4, 25.4, 26.3, T-1.55, T-.35, EDGE, .25)
        bx('wood', 2, 86, 1.6, 24, T-2.9, T-1.7, SHADE, 0)
        for a, b in ((3, 29), (59, 85)):
            bx('wood', a, b, 2.4, 23, 1.6, T-2.8, OAK, .4)
            bx('wood', a-.8, b+.8, 1.8, 24, 1.0, 2.8, EDGE, .3)
            for u in (a-.5, b-2): bx('wood', u, u+2.5, 2.2, 23.8, 0, 1.1, SHADE, .3)
            m = (a+b)/2
            for u0 in (a+2.4, m+1.2):
                poly('wood', door(u0, u0+9.6, 4.4, 7.6, 4 if far else 8), 22.9, 23.4, NIGHT)
                if not far: archband(u0-.9, u0+10.5, 4.1, 7.6, 1.0, 23.1, 24.0, LIT)
            if not far:
                crescent(a+7.2, 8.6, 2.4, 23.4, 23.85, BRASS, .55); crescent(b-7.2, 8.6, 2.4, 23.4, 23.85, BRASS, 2.6)
        bx('wood', 29, 59, 20.6, 21.8, 5.6, T-2.8, NIGHTD, 0); bx('wood', 28.8, 59.2, 20.2, 22.4, 4.4, 6.0, OAK, .25)
        if not far:
            rose(44, 10, 4.6, 21.7, 22.4, BRASS)
            for s in (-1, 1): lozenge(44+s*9.4, 10, 1.2, 2.1, 21.7, 22.2, BRASSD)
        for u in (30.4, 57.6):
            if far: bx('wood', u-1, u+1, 22.4, 24.4, 0, T-2.8, LIT)
            else: lathe('wood', [(1.1, 0), (.65, 1.6), (.72, 7), (1.0, 8.4), (.6, 9.6), (1.1, T-2.8)], 6, (u, 23.4, 0), LIT)
    with painted(T-1, T+10):
        lathe('metal', [(3.2, 0), (3.0, .5), (1.0, 1.1), (1.9, 2.2)], 8, (8, 14, T), BRASS)
        lathe('smooth', [(max(.05, 2.5*math.sin(math.pi*i/6)), -2.5*math.cos(math.pi*i/6)) for i in range(7)], 11, (8, 14, T+3.7), TEALD, jit=0)
        face = disc(8, T+3.7, 1.9, 6 if far else 10)
        with ext(e=.3): add('screen', [(x, -(14+2.46), z) for x, z in face], [tuple(range(len(face)))], [((x-8)/3.8+.5, (z-T-3.7)/3.8+.5) for x, z in face], TEAL, 0)
        lying(20, 9, T, 10.4, 8, 1.9, DUSK[0], .08); lying(20.4, 9, T+1.9, 8.8, 7, 1.6, OX[0], -.15)
        # the great tome, open before him
        bx('leather', 31.4, 56.6, 8.4, 20.6, T, T+.6, PLUM, .2)
        for s in (-1, 1):
            a, b = sorted((44+s*.25, 44+s*11.7))
            side_ = [(a, T+.5), (b, T+.5), (b, T+(1.2 if s > 0 else 2.0)), (a, T+(2.0 if s > 0 else 1.2))]
            poly('parch', side_, 9.2, 19.8, PARCH)
            if not far:
                for k in range(4):
                    y = 11.2+k*2.2; za = T+(2.06 if s > 0 else 1.26); zb = T+(1.26 if s > 0 else 2.06)
                    x0, x1 = a+1.4, b-1.6-(k % 3); z0 = za+(zb-za)*(x0-a)/(b-a); z1 = za+(zb-za)*(x1-a)/(b-a)
                    quad('smooth', [(x0, y+.55, z0), (x1, y+.55, z1), (x1, y, z1), (x0, y, z0)], col=VIOLET if k == 0 and s < 0 else '#76634a')
        bx('cloth', 43.6, 44.4, 9, 24.4, T+.7, T+1.45, ROSE, 0)
        lathe('smooth', [(1.2, 0), (1.45, .5), (1.15, 1.5), (.55, 2)], 7, (77.4, 13, T), INK)
        if not far:
            tube('smooth', [(77.4, 13, T+1.7), (79, 12, T+3.6), (81.8, 10.6, T+5.6)], .16, 4, BONE, n=2)
            for s in (-1, 1): quad('smooth', [(78.4, 12.4, T+2.8), (79.6+s*.8, 11.8+s*.5, T+3.8), (80.6+s*.7, 11.3+s*.4, T+5.0), (82.4, 10.4, T+6)], col='#e6dfcc', two=True)
            roll(79, 21, T, 9, 1.05, -.14); sheet(61, 8, T+.02, 6.4, 8, .2); sheet(73, 19.4, T+.02, 7, 6.4, -.25)
        bottle(70, 9, T, 5.8, 1.9, VIOLET, 0, .1); bottle(74.6, 13.4, T, 4.4, 1.15, TEAL, 1, .1)
    with painted(T-1, T+6):
        lathe('metal', [(2.3, 0), (.5, .7), (1.1, 1.4)], 5, (64, 16, T), BRASS); candle(64, 16, T+1.1, 1.4, .85)

def throne():  # the Archmage's high seat: a round-headed back between two turrets. 36 x 24 x 40, from u 2
    c = 20; far = FARF[0]
    with painted(0, 38):
        bx('wood', 3.4, 36.6, 1, 23.4, 0, 2.2, OAKD, .4)
        for u in (7, 33):
            for v in (5, 19.6):
                if far: bx('wood', u-1.3, u+1.3, v-1.3, v+1.3, 2.2, 9, OAK)
                else: lathe('wood', [(1.5, 0), (.85, 1.4), (1.5, 4), (.85, 5.6), (1.5, 6.8)], 6, (u, v, 2.2), OAK)
        bx('wood', 5, 35, 3, 21.6, 8.8, 11.2, OAK, .4); bx('wood', 4.8, 35.2, 21.2, 22.1, 9.4, 10.7, EDGE, .2)
        bx('cloth', 8, 32, 5.4, 21.4, 11.1, 13, VIOLET, .8)
        poly('cloth', [(14, 11.4), (26, 11.4), (20, 6.2)], 22.05, 22.5, VIOLETD)
        if not far: crescent(20, 9.6, 1.5, 22.5, 22.85, BRASS, -math.pi/2, n=5)
        # the back
        poly('wood', door(8, 32, 9, 24, 5 if far else 14), 2.2, 4.6, OAK)
        poly('leather', door(11, 29, 13, 24, 4 if far else 12), 4.4, 5.4, VIOLETD)
        archband(9.2, 30.8, 12, 24, 1.7, 4.5, 5.9, BRASSD if far else LIT, n=14)
        if not far:
            crescent(19.6, 27.2, 4.0, 5.4, 6.1, BRASSL, .5)
            rose(23.4, 28.6, 1.5, 5.4, 5.9, BRASS)
            for u, z in ((15, 19), (25, 19), (20, 16)): lozenge(u, z, .9, 1.5, 5.35, 5.75, BRASSD)
        if not far:  # its back: a night-blue panel under the arch, the moon
            poly('wood', door(12, 28, 13, 24, 8), 1.7, 2.25, NIGHTD)
            with at(tr(20, 1.7, 0), rot('z', math.pi)): crescent(0, 25, 3.4, 0, .4, BRASSD, .55)
        for u in (6, 34):
            bx('wood', u-1.3, u+1.3, 2, 4.8, 8.8, 31, OAKD, .35)
            bx('wood', u-1.7, u+1.7, 1.6, 5.2, 30.8, 32.2, EDGE, .25)
            cone(u, 3.4, 32.1, 2.2, 7.4, '#4a3a6e', 7)
            # the arms: a slim rail on a turned post
            bx('wood', u-1.4, u+1.4, 4, 21.4, 17.4, 19, LIT, .45)
            if far: bx('wood', u-.9, u+.9, 18, 19.8, 11, 17.6, OAK)
            else:
                lathe('wood', [(1.0, 0), (.6, 1.4), (1.05, 3.6), (.6, 5.2), (1.0, 6.6)], 6, (u, 19, 11), OAK)
                lathe('metal', [(.3, -1.1), (1.15, -.5), (1.2, .4), (.2, 1.2)], 7, (u, 21.6, 18.2), BRASS)

PIECES = {  # name: function, triangles near and far (as the world's present ones), box (tools/hd_art/build.py)
    'desk': (desk, (3000, 480), (0, 64, 0, 24, 0, 42)), 'lectern': (lambda: desk(True), (2100, 380), (0, 44, 0, 24, 0, 42)),
    'console': (console, (1300, 220), (0, 28, 0, 14, 0, 20)), 'roomcog': (roomcog, (1700, 260), (0, 32, 0, 10, 0, 24)),
    'SHELF': (shelf, (2900, 500), (0, 64, 0, 10, 0, 42)), 'SHELF_B': (shelfb, (2900, 500), (0, 64, 0, 10, 0, 42)), 'SHELF_ARCHIVE': (archive, (3400, 560), (0, 32, 0, 6, 0, 40)),
    'PAPER_STACK': (paper_stack, (600, 120), (0, 16, 0, 14, 0, 24)), 'SCROLL_PILE': (scroll_pile, (1200, 220), (0, 36, 0, 10, 0, 14)), 'BOOKS': (books, (600, 120), (0, 20, 0, 14, 0, 18)),
    'CRATE': (crate, (900, 180), (0, 28, 0, 24, 0, 24)), 'CANDLES': (candles, (1050, 280), (0, 24, 0, 24, 0, 18)), 'BRAZIER': (brazier, (1300, 240), (2, 16, 0, 14, 0, 26)),
    'RECAFF': (recaff, (1600, 280), (0, 32, 0, 16, 0, 36)), 'MAILBOX': (mailbox, (1200, 200), (0, 20, 0, 19, 0, 32)),
    'BENCH': (bench, (300, 80), (0, 92, 0, 9, 0, 9)), 'TABLE': (table, (1400, 240), (0, 92, 0, 22, 0, 21)),
    'LORD_DESK': (lord_desk, (3600, 560), (0, 88, 0, 26, 0, 22)), 'THRONE': (throne, (2700, 400), (2, 38, 0, 24, 0, 40)),
}
# ---- far shapes, drawn by hand: the same masses, a box each
def fb(mat, u0, u1, v0, v1, z0, z1, col): box(mat, u0, u1, v0, v1, z0, z1, col, 0, jit=.04)
def desk_far(lectern=False):
    W = 44 if lectern else 64; T = 21; m1 = W-(13.5 if lectern else 18.5); c = W/2+1.5; mid = (m1+W-2)/2
    with painted(0, T):
        fb('wood', 0, W, 0, 24, T-1.6, T, TOPS[0])
        for u in (3.2, 12): fb('wood', u-.8, u+.8, 3, 21, 0, T-1.6, OAK)
        fb('wood', 3.2, 12, 6, 17.6, 3.4, 8.4, VIOLETD); fb('wood', m1, W-2, 2.4, 21.6, 0, T-1.6, OAK)
        poly('wood', door(mid-4.6, mid+4.6, 4.2, 12, 4), 21.5, 22.4, NIGHT); fb('wood', 12, m1, 2.2, 3.0, 7.4, T-1.6, NIGHTD)
    fb('leather', c-5.2, c+5.2, 14.3, 22, T, T+.45, PLUM); fb('parch', c-4.8, c+4.8, 14.8, 21.5, T+.4, T+1.3, PARCH)
    with at(tr(11 if lectern else 17.5, 6.6, T+2), rot('z', .2), rot('x', .26)):
        w = (10 if lectern else 12.6)/2; fb('leather', -w-.3, w+.3, -.85, -.25, .2, 9.4, PLUM); fb('parch', -w, w, -.3, .15, .7, 8.7, PARCH)
    k = 31 if lectern else 52
    fb('metal', k-1.6, k+1.6, 10.4, 13.6, T, T+1, BRASS); fb('smooth', k-.8, k+.8, 11.2, 12.8, T+1, T+11.2, WAX)
    with ext(e=1): fb('smooth', k-.35, k+.35, 11.6, 12.4, T+11.4, T+13.4, '#ffc06a')
    if not lectern: fb('leather', 37, 45.2, 3.4, 9.8, T, T+3, '#2f5a58'); shard(7, 12, T, 8.4, 1.2, TEAL, .11)

def shelf_far(b=False):
    posts = [1.3, 22.4, 42.6, 62.7] if not b else [1.3, 18, 45, 62.7]; rows = [2.4, 14.8, 27.2]
    with painted(0, 42):
        fb('wood', .6, 63.4, .1, .9, 2, 38.6, NIGHTD); fb('wood', 0, 64, .2, 9.4, 0, 2.4, OAKD); fb('wood', 0, 64, .2, 9.6, 39, 41.6, EDGE)
        for u in posts: fb('wood', u-.8, u+.8, .4, 8.8, 2.4, 39, OAK)
        for z in rows[1:]: fb('wood', 1, 63, .5, 8.3, z-1, z, OAK)
        cols = (UMBER[0], DUSK[0], OX[0], SEA[0], OCHRE[0])
        for i, z in enumerate(rows):
            for j, (p, q) in enumerate(zip(posts, posts[1:])):
                w = q-p-2
                for k, (x0, x1, h) in enumerate(((0, .5, 9.6), (.54, .86, 8.0))): fb('leather', p+1+w*x0, p+1+w*x1, 1, 7, z, z+h-(i == 2)*1.6, cols[(i*2+j+k*3+b) % 5])

def archive_far():
    with painted(0, 40):
        fb('wood', .6, 31.4, .1, .9, 2, 37, NIGHTD); fb('wood', 0, 32, .2, 5.6, 0, 2.4, OAKD); fb('wood', 0, 32, .2, 6, 37.4, 40, EDGE)
        for u in (1.2, 11, 21, 30.8): fb('wood', u-.7, u+.7, .4, 5.4, 2.4, 37.4, OAK)
        for j, z in enumerate((2.4, 11.2, 20.0, 28.8)):
            for i, a in enumerate((2.2, 12.0, 22.0)): fb('parch', a, a+(7.6 if (i+j) % 3 else 5.2), 1, 5.0, z, z+(4.4 if j < 3 else 2.4), PARCH if (i+j) % 2 else '#bfa97c')

def throne_far():
    with painted(0, 38):
        fb('wood', 3.4, 36.6, 1, 23.4, 0, 2.2, OAKD)
        for u in (7, 33): fb('wood', u-1.2, u+1.2, 4, 20.6, 2.2, 9, OAK)
        fb('wood', 5, 35, 3, 21.8, 8.8, 11.2, OAK); fb('cloth', 8, 32, 5.4, 21.4, 11.1, 13, VIOLET)
        poly('wood', door(8, 32, 9, 24, 5), 2.2, 4.6, OAK); poly('leather', door(11, 29, 13, 24, 4), 4.4, 5.4, VIOLETD)
        crescent(19.6, 27.2, 4.0, 5.4, 6.1, BRASSL, .5, n=4)
        for u in (6, 34):
            fb('wood', u-1.4, u+1.4, 2, 5, 8.8, 32, OAKD); cone(u, 3.4, 32, 2.2, 7.4, '#4a3a6e', 4)
            fb('wood', u-1.4, u+1.4, 4, 21.4, 17.4, 19, LIT); fb('wood', u-.8, u+.8, 18, 19.8, 11, 17.6, OAK)

def lord_far():
    T = 17.2
    with painted(0, 18):
        fb('wood', 0, 88, 0, 26, T-1.8, T, TOPS[0])
        for a, b in ((3, 29), (59, 85)):
            fb('wood', a, b, 2.4, 23, 0, T-1.8, OAK)
            for u0 in (a+2.4, (a+b)/2+1.2): poly('wood', door(u0, u0+9.6, 4.4, 7.6, 4), 22.9, 23.5, NIGHT)
        fb('wood', 29, 59, 20.6, 21.8, 5.6, T-1.8, NIGHTD)
        for u in (30.4, 57.6): fb('wood', u-1, u+1, 22.4, 24.4, 0, T-1.8, LIT)
    fb('leather', 15, 25.4, 5, 13, T, T+3.5, DUSK[0]); fb('parch', 32.4, 55.6, 9.2, 19.8, T, T+1.8, PARCH)
    with ext(e=.26): fb('smooth', 6, 10, 12, 16, T+1.6, T+6, TEAL)
    fb('metal', 63.2, 64.8, 15.2, 16.8, T, T+2.6, WAX)
    with ext(e=1): fb('smooth', 63.7, 64.3, 15.7, 16.3, T+2.8, T+5.2, '#ffc06a')

FARS = {'desk': desk_far, 'lectern': lambda: desk_far(True), 'SHELF': shelf_far, 'SHELF_B': lambda: shelf_far(True), 'SHELF_ARCHIVE': archive_far, 'THRONE': throne_far, 'LORD_DESK': lord_far}
if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]; only = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
    for n, (f, tris, bb) in PIECES.items():
        if only and n not in only: continue
        model(n, f, tris[:1] if n in FARS else tris, bb)
        if n in FARS: model(n, FARS[n], tris[1:], bb, whole=True); far = OUT.pop(); OUT[-1][2].extend(far[2])
    write(out, keep=bool(only))
