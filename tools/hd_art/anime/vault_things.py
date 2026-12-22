# Vault 111's furniture, drawn: a retro atomic age shelter. Slim enamelled steel on tapered legs, rounded atomic-age
# corners, cream sets with green tubes, mustard and brick for the accents, the cog of 111.
import sys, os
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); T_ = os.path.join(HERE, '..')
sys.path.insert(0, T_)
from kit import *

# muted enamels, one hue family a thing: the steel is a teal grey, warm in the light
STEEL, STEELL, STEELD, DEEP = '#66797c', '#8f9d9a', '#47555e', '#272a33'
ALU, CREAM, CREAMD, LINO = '#b7b5a8', '#d5c8a2', '#b3a47f', '#5f7563'
MUST, BRICK, BRICKD, NAVY, BLUE, OLIVE = '#c2933a', '#98443a', '#6e2f2c', '#2e4264', '#41658c', '#6b6e4c'
LEATH, LEATHD, WOOD, PAPER, TEAL, GREEN = '#6f4a33', '#4b3225', '#7d5a3e', '#ded3ae', '#4f7a70', '#5aff7a'
FARF = [False]

@contextmanager
def wash(z0, z1, low=(.80, .84, 1.0), high=(1.14, 1.06, .94)):  # a painted wash: a cool, dim foot, a warm light above
    b = CUR[0]; n = len(b.c)
    try: yield
    finally:
        for i in range(n, len(b.c)):
            t = np.clip((b.v[i][:, 2]-z0)/(z1-z0), 0, 1)[:, None]; b.c[i] = np.clip(b.c[i]*(np.array(low)*(1-t)+np.array(high)*t), 0, 1)

def bx(u0, u1, v0, v1, z0, z1, col, bev=.25, mat='smooth', jit=.02): box(mat, u0, u1, v0, v1, z0, z1, col, 0 if FARF[0] or min(u1-u0, v1-v0, z1-z0) < 1.3 else bev, jit=jit)
def flat(pts, v0, v1, col, bev=.2, mat='smooth'): prism(mat, pts, v0, v1, 0 if FARF[0] or v1-v0 < .9 else bev, col, jit=.02)  # a (u, z) outline, from v0 to v1
def side(pts, u0, u1, col, bev=.2, mat='smooth'):  # a (v, z) outline, from u0 to u1
    with at(rot('z', math.pi/2)): prism(mat, [(-v, z) for v, z in pts], u0, u1, 0 if FARF[0] else bev, col, jit=.02)
def plan(pts, z0, z1, col, bev=.25, mat='smooth'):  # a (u, v) outline, from z0 up to z1
    with at(rot('x', math.pi/2)): prism(mat, pts, -z1, -z0, 0 if FARF[0] else bev, col, jit=.02)
def rr(u0, u1, a0, a1, r, n=None, rb=None):  # a rounded rectangle, open; rb: its two lower corners' own radius
    n = 1 if FARF[0] else n or (1 if r <= 1.3 else 2); P = []; rb = r if rb is None else rb
    for cu, ca, q, g in ((u1-rb, a0+rb, -90, rb), (u1-r, a1-r, 0, r), (u0+r, a1-r, 90, r), (u0+rb, a0+rb, 180, rb)):
        P += [(cu+g*math.cos(math.radians(q+90*k/n)), ca+g*math.sin(math.radians(q+90*k/n))) for k in range(n+1)]
    return P
def closed(P): return list(P)+[P[0]]
def disc(u, z, r, n=12): return [(u+r*math.cos(2*math.pi*(i+.5)/n), z+r*math.sin(2*math.pi*(i+.5)/n)) for i in range(n)]
def cyl_(c, r, h, col, seg=7, ax=None, mat='smooth', bev=.15): cyl(mat, c, r, h, 5 if FARF[0] else seg, 0 if FARF[0] else bev, col, ax, jit=.02)
def turn(prof, c, col, seg=8, mat='smooth', ax=None): lathe(mat, prof, 6 if FARF[0] else seg, c, col, ax, jit=.02)
def rod(a, b, r, col=ALU, seg=4, mat='metal'): tube(mat, [a, b], r, 4 if FARF[0] else seg, col, smooth=False, jit=.02)
def cord(pts, col=DEEP, r=.3): tube('leather', pts, r, 4, col, 2 if FARF[0] else 4, jit=.02)
def glow(u0, u1, v0, v1, z0, z1, col, e=.42):
    with ext(e=e): box('smooth', u0, u1, v0, v1, z0, z1, col, 0, jit=.01)
def glass(u0, u1, z0, z1, v, k=0):
    quad('screen', [(u0, v, z0), (u1, v, z0), (u1, v, z1), (u0, v, z1)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), GREEN)
def cog(u, z, r, v0, v1, col=MUST, teeth=8, hole=.5, mat='smooth'):  # a cog ring facing south
    O = [(u+a, z+b) for a, b in gear(r, teeth, .24)]; n = len(O)
    I = [(u+r*hole*(a-u)/math.hypot(a-u, b-z), z+r*hole*(b-z)/math.hypot(a-u, b-z)) for a, b in O]
    V = [(a, -v1, b) for a, b in O]+[(a, -v1, b) for a, b in I]+[(a, -v0, b) for a, b in O]; F = []
    for i in range(n):
        j = (i+1) % n; F += [(i, j, n+j, n+i), (i, 2*n+i, 2*n+j, j)]
    add(mat, V, F, [(V[k][0]*TILE, V[k][2]*TILE) for f in F for k in f], col, .02)
def ones(u, z, h, v, col=MUST):  # "111", plain stencil strokes
    for k in (-1, 0, 1):
        x = u+k*h*.55; w = h*.2
        flat([(x-w/2, z-h/2), (x+w/2, z-h/2), (x+w/2, z+h/2), (x-w/2, z+h/2), (x-w*1.5, z+h*.25), (x-w*1.5, z+h*.08), (x-w/2, z+h*.22)], v, v+.4, col, 0)

def leg(u, v, h, du=0., dv=0., r=.95):  # a tapered atomic-age leg splayed from under a piece, a brass ferrule at its foot
    if FARF[0]: bx(u+du*.5-r*.6, u+du*.5+r*.6, v+dv*.5-r*.6, v+dv*.5+r*.6, 0, h, STEELD, 0); return
    rod((u+du, v+dv, .1), (u, v, h), r*.62, STEELD)
    rod((u+du*.45, v+dv*.45, h*.55), (u, v, h), r, STEELD)
    if not FARF[0]: rod((u+du, v+dv, 0), (u+du*.86, v+dv*.86, h*.14), r*.72, MUST)

def paper(u, v, w, d, z, rz=0, lines=3):
    lines = min(lines, 3)
    with at(tr(u, v, z), rot('z', rz)):
        box('parch', -w/2, w/2, -d/2, d/2, 0, .22, PAPER, 0, jit=.03)
        if not FARF[0]:
            for i in range(lines): box('smooth', -w*.34, w*(.02+.3*R.random()), -d*.28+i*d*.2, -d*.28+i*d*.2+.45, .22, .28, '#7b7257', 0, jit=0)

def tape(u, v, z, rz, col):  # a holotape: a shell, a label, two hubs
    with at(tr(u, v, z), rot('z', rz)):
        bx(-3.2, 3.2, -2.1, 2.1, 0, 1.5, col, .4)
        bx(-2.3, 2.3, -1.5, .3, 1.45, 1.65, CREAM, 0)
        if not FARF[0]:
            for s in (-1.3, 1.3): cyl_((s, 1.1, 1.55), .55, .3, ALU, 7, mat='metal', bev=0)

def mug(u, v, z, col=BLUE):
    turn([(1.3, 0), (1.6, .3), (1.65, 3.3)], (u, v, z), col, 9)
    if FARF[0]: return
    cyl_((u, v, z+3.32), 1.35, .12, '#3a251a', 9, bev=0)
    cord([(u+1.5, v, z+2.7), (u+2.7, v, z+2.3), (u+2.6, v, z+1.1), (u+1.5, v, z+.8)], col, .32)

def terminal(u, v, z, w, rz, k=0):  # a cream set on a waisted foot, its rounded face, the tube tapering behind; front at +v
    h = w*.66; z0 = 2.4; z1 = z0+h
    with at(tr(u, v, z), rot('z', rz)):
        if not FARF[0]: plan(rr(-w*.3, w*.3, -2.2, 2.6, 1.4), 0, .8, STEELD, .3)
        side([(-1.1, .7), (1.4, .7), (.5, z0+.2), (-.9, z0+.2)], -1.3, 1.3, ALU, .2, 'metal')
        flat(rr(-w/2, w/2, z0, z1, 2.4, rb=1.2), .2, 2.6, CREAM, .5)
        if not FARF[0]: flat(rr(-w*.37, w*.37, z0+.9, z1-1.1, 2.0), -2.2, .4, CREAMD, .5)
        if not FARF[0]: flat(rr(-w*.24, w*.24, z0+1.9, z1-2.2, 1.2), -3.9, -2.1, STEEL, .5)
        a, b, c, d = -w/2+1.25, w/2-1.25, z0+2.5, z1-1.15
        ring('smooth', closed(rr(a-.55, b+.55, c-.5, d+.5, 1.3, 1)), closed(rr(a, b, c, d, .8, 1)), 2.4, 3.15, DEEP, .02)
        glass(a-.15, b+.15, c-.15, d+.15, 2.85, k)
        if FARF[0]: return
        for i in range(3): bx(a+i*1.15, a+.6+i*1.15, 2.5, 2.78, z0+.5, z0+1.7, STEELD, 0)
        for i in range(2): cyl_((b-.6-i*2.1, 3.0, z0+1.15), .72, .8, MUST if not i else ALU, 8, 'v', 'metal')
        glow(b-4.9, b-4.2, 2.5, 2.85, z0+.8, z0+1.5, GREEN)
        rod((-w*.16, -.4, z1-.1), (w*.16, -.4, z1+.05), .28, STEELD)

def keys_(c, w, v0, v1, z):  # a low wedge board under the writer's hands: a few broad keys
    plan([(c-w/2, v0), (c+w/2, v0), (c+w/2+.5, v1), (c-w/2-.5, v1)], z-.05, z+.45, CREAMD, .2)
    if FARF[0]: bx(c-w/2+.8, c+w/2-.8, v0+.7, v1-.7, z+.4, z+.8, STEELD); return
    for j in range(3):
        v = v0+.55+j*(v1-v0-1.0)/3; x = c-w/2+.7
        for i, q in enumerate(((2, 3, 3, 3, 3, 2), (3, 3, 3, 3, 2, 2), (2.6, 2.2, 6.6, 2.2, 2.4))[j]):
            q *= (w-1.4)/16
            bx(x+.15, x+q-.15, v, v+(v1-v0-1.0)/3-.35, z+.42, z+.85, BRICK if (j, i) == (0, 5) else CREAM if j == 2 and i == 2 else STEELD, 0); x += q

def lamp(u, v, z, hu, hv):  # a slim jointed lamp: its foot at (u, v), its head at (hu, hv), a mustard cone
    turn([(2.3, 0), (2.5, .35), (1.1, 1.0), (.45, 1.5)], (u, v, z), STEELD, 8, 'metal')
    mu, mv, mz = u+1.8, v-1.2, z+8.2
    rod((u, v, z+1), (mu, mv, mz), .32); rod((mu, mv, mz), (hu, hv, z+12.4), .32)
    if not FARF[0]: cyl_((mu, mv, mz), .7, 1.0, MUST, 6, 'u', 'metal')
    with at(tr(hu, hv, z+11.2), rot('x', -.35), rot('y', .28)):
        turn([(3.4, -2.0), (3.1, -.6), (1.7, 1.1), (.8, 1.5), (.7, 2.4)], (0, 0, 0), MUST, 8)
        with ext(e=.45): turn([(.3, -2.25), (2.2, -2.1), (2.7, -1.85)], (0, 0, 0), '#ffe2a0', 10)

def pedestal(a, b, z0, z1, v0, v1, drawers):  # a steel drawer unit, its front's corners rounded; drawers: heights from the top
    with wash(z0-3, z1):
        plan([(a, v0), (b, v0), (b, v1-1.6), (b-.5, v1-.5), (b-1.6, v1), (a+1.6, v1), (a+.5, v1-.5), (a, v1-1.6)], z0, z1, STEEL, .3)
        z = z1-.8
        for h in drawers:
            flat(rr(a+1.5, b-1.5, z-h+.55, z, .8), v1-.3, v1+.45, STEELL, .25)
            if not FARF[0]:
                m = (a+b)/2; zz = z-1.5
                for s in (-1, 1): rod((m+s*2.2, v1+.3, zz), (m+s*2.2, v1+1.3, zz), .28)
                rod((m-2.8, v1+1.3, zz), (m+2.8, v1+1.3, zz), .34)
            z -= h

def desktop(u0, u1, v0, v1, T):  # a thin top, rounded before, a green linoleum let into its bright rim
    with wash(T-30, T+2, (.8, .84, 1.0), (1.08, 1.03, .96)):
        plan(rr(u0, u1, v0, v1, .8, rb=3.4), T-1.25, T-.08, ALU, .35, 'metal')
        plan(rr(u0+.8, u1-.8, v0+.8, v1-.8, .5, rb=2.8), T-.5, T+.02, LINO, 0)
        bx(u0+2.6, u1-2.6, v0+1.8, v1-2.6, T-2.3, T-1.2, STEELD, .2)

def desk(lectern=False):
    W = 44 if lectern else 64; T = 21; c = W/2+1.5
    pa, pb = (32.6, 42.4) if lectern else (47, 61.8)
    desktop(.5, W-.5, 1.2, 23.4, T)
    pedestal(pa, pb, 3.2, T-2.0, 3, 20.8, (4.4, 10.4))
    for u, du in ((pa+1.4, -.9), (pb-1.4, .9)):
        leg(u, 18.8, 3.4, du, 1.0); leg(u, 4.8, 3.4, du, -.8)
    # the open end: two splayed legs, a stretcher, a tin locker shoved under
    for v, dv in ((19.4, 1.8), (4.2, -1.4)): leg(4.4, v, T-2.0, -1.6, dv, 1.15)
    rod((3.5, 5, 8), (3.5, 18.6, 8), .42, STEELD)
    with wash(0, 10):
        bx(5.2, 11.6 if lectern else 13.4, 5, 15.6, 0, 6.4, OLIVE, .9)
        bx(5.0, 11.8 if lectern else 13.6, 4.8, 15.8, 6.2, 7.7, '#57593f', .5)
        if not FARF[0]:
            bx(7.4, 9.6 if lectern else 11.4, 15.6, 16.1, 3.4, 5.6, ALU, .2, 'metal'); cord([(6.8, 10, 7.7), (7.4, 10, 9.2), (9.4, 10, 9.2), (10, 10, 7.7)], DEEP, .35)
    # the back board behind the knees, a little off the floor, the cog on its outer face
    g0, g1 = (8, 32.8) if lectern else (10, 47.2)
    with wash(4, T):
        flat(rr(g0, g1, 9.4, T-1.9, .5, rb=3), 3.0, 3.9, STEELD, .2)
        cog((g0+g1)/2, 14.2, 3.4, 2.5, 3.1, MUST, 8)
    keys_(W/2, 13.6 if lectern else 14.6, 16.4, 22.8, T)  # where the seated figure's hands lie
    tu = 9.6 if lectern else 16.5
    terminal(tu, 8.0, T, 12.6 if lectern else 14.6, .26)
    lamp(*((37.6, 7.4, T, 31.4, 10.4) if lectern else (57.6, 7.4, T, 51.6, 10.6)))
    if lectern:
        paper(36, 17, 7.6, 9.6, T, .14, 4); mug(39.4, 11.4, T)
    else:
        paper(47.6, 15.4, 8.4, 10.8, T, .12, 4); paper(48.6, 16.2, 8, 10.4, T+.24, -.14, 3)
        if not FARF[0]:  # a clip holds them
            with at(tr(49.6, 11.6, T+.5), rot('z', -.14)): bx(-2, 2, -.6, .6, 0, .8, MUST, .2, 'metal')
        mug(58, 16.6, T)
        # a rack of holotapes, one left out
        bx(30.4, 39.6, 2.6, 6.8, T, T+1.4, STEELD, .3)
        for i, (col, hh) in enumerate(((NAVY, 5.8), (CREAMD, 5.4), (OLIVE, 6.2), (BRICK, 5.0))):
            with at(tr(31.4+i*2.1+(.9 if i == 3 else 0), 4.7, T+1.1), rot('y', .24 if i == 3 else 0)): bx(-.85, .85, -1.7, 1.7, 0, hh, col, .3)
        tape(10.4, 19.4, T, -.3, OLIVE)
    if not FARF[0]: cord([(tu-1, 5, T+2.4), (tu-3, 1.8, T+1), (tu-3.4, .9, T-4), (tu-2, 1.4, 8), (tu+3, 2.2, .5)])

def console():  # 28 x 14 x 20: an adept's low station: a slim body on legs, a sloped deck, a small cream set, a whip aerial
    for u, du in ((4.6, -1.4), (23.4, 1.4)):
        leg(u, 10, 5, du, 1.4, .9); leg(u, 3.6, 5, du, -1.0, .9)
    with wash(0, 20):
        plan(rr(2.6, 25.4, 2, 11.6, 1, rb=3), 4.4, 8, STEEL, .5)
        flat(rr(6.6, 21.4, 5.1, 7.2, 1), 11.4, 11.9, DEEP, .1)
    for i, col in () if FARF[0] else enumerate((BRICK, CREAM, MUST)): cyl_((9.2+i*2.3, 12.0, 6.15), .6, .6, col, 8, 'v')
    glow(18.6, 19.8, 11.6, 12.0, 5.6, 6.7, GREEN)
    with at(tr(14, 9.4, 8.6), rot('x', -.22)):
        plan(rr(-9, 9, -2.2, 2.4, .5, rb=1.4), -.7, .35, CREAMD, .25)
        if FARF[0]: bx(-7.6, 7.6, -1.4, 1.6, .3, .7, STEELD)
        else:
            for i in range(6):
                for j in range(2): bx(-7.8+i*2.4+j*.3, -6.1+i*2.4+j*.3, -1.4+j*1.6, -.2+j*1.6, .3, .75, BRICK if (i, j) == (5, 1) else STEELD, 0)
    terminal(13.4, 4.8, 8, 13.2, .06)
    rod((23.6, 4, 8), (24.6, 4.4, 16.4), .26)
    glow(23.9, 25.3, 3.7, 5.1, 16.3, 17.7, '#ffc060')
    if not FARF[0]: cord([(5, 3, 7), (2.4, 2.4, 3.4), (4, 1.4, .4), (8, 1, .4)])

def roomcog():  # 32 x 10 x 24: a department's wall computer: a cream face in a steel case, a tube, a great cog dial
    with wash(0, 24):
        bx(3, 29, 1, 7.2, 0, 1.6, DEEP, .3)
        flat(rr(1, 31, 1.4, 22.6, 3.6, rb=1.6), .6, 7.6, STEEL, .5)
        flat(rr(2.8, 29.2, 8, 20.8, 2.4, rb=.8), 7.4, 8.2, CREAM, .25)
    ring('smooth', closed(rr(4.3, 18.9, 9.2, 19.6, 1.6, 2)), closed(rr(5, 18.2, 9.9, 18.9, 1.1, 2)), 8.0, 8.85, DEEP, .02)
    glass(4.8, 18.4, 9.7, 19.1, 8.55, 0)
    flat(disc(24.2, 15.6, 4.6, 12), 7.9, 8.5, STEELD, .15)
    cog(24.2, 15.6, 4.1, 8.3, 9.1, MUST, 8, .46)
    cyl_((24.2, 9.0, 15.6), 1.3, .9, ALU, 9, 'v', 'metal')
    glow(21.2, 22.2, 8, 8.55, 9.2, 10.2, GREEN); glow(26.2, 27.2, 8, 8.55, 9.2, 10.2, '#ffc060', .3)
    flat(rr(3, 29, 2.8, 6.6, 1.2), 7.4, 8, STEELD, .15)
    for i, col in enumerate((BRICK, CREAM, CREAM, MUST)):
        bx(5+i*3.4, 7.4+i*3.4, 7.8, 8.6, 3.8, 5.4, col, .3)
    if FARF[0]: return
    for i in range(4): bx(20.4+i*1.9, 21.3+i*1.9, 7.8, 8.3, 3.6, 5.8, DEEP, 0)
    paper_strip = [(8.6, 8.9, 3.0), (8.6, 9.5, 1.6), (9.4, 9.6, .5)]
    for a, b in zip(paper_strip, paper_strip[1:]):
        quad('parch', [(a[0]-1.3, a[1], a[2]), (a[0]+1.3, a[1], a[2]), (b[0]+1.3, b[1], b[2]), (b[0]-1.3, b[1], b[2])], col=PAPER, two=True)

def lord_desk():  # 88 x 26 x 22, top 17.5: the Overseer's: a bowed navy front with the cog of 111 between two drawer units
    T = 17.5
    desktop(1, 87, 1, 24.6, T)
    for a, b in ((3.6, 22.4), (65.6, 84.4)):
        pedestal(a, b, 2.6, T-2.0, 4, 21.6, (3.8, 8.6))
        for u, du in ((a+1.6, -.8), (b-1.6, .8)): leg(u, 19.4, 2.8, du, 1.2); leg(u, 6, 2.8, du, -1.0)
    n = 4 if FARF[0] else 8
    bow = [(22.4+43.2*i/n, 21.2+3.4*math.sin(math.pi*i/n)) for i in range(n+1)]
    with wash(0, T):
        plan([(22.4, 19)]+bow+[(65.6, 19)], 2.4, T-2.0, NAVY, .25)
        plan([(22.4, 19.4)]+[(u, v+.45) for u, v in bow]+[(65.6, 19.4)], 2.0, 3.6, ALU, .2, 'metal')
        plan([(22.4, 19.4)]+[(u, v+.35) for u, v in bow]+[(65.6, 19.4)], 12.6, 13.5, MUST, .15)
        bx(26, 62, 19.6, 21, 0, 2.2, DEEP, 0)
    flat(disc(44, 8.1, 5.4, 16), 24.1, 25.0, STEELD, .2)
    cog(44, 8.1, 4.8, 24.7, 25.5, MUST, 10, .66); ones(44, 8.1, 3.6, 25.0)
    # the set let into the top, tilted to the chair
    plan(rr(66.5, 83.5, 4, 13, 2), T-.1, T+1.1, CREAMD, .4)
    with at(tr(75, 9.4, T+1.2), rot('x', -.72)):
        flat(rr(-7.4, 7.4, 0, 6.2, 1.6), -.8, .8, CREAM, .4)
        glass(-5.8, 3.4, 1.0, 5.2, .95)
        for i in range(2): cyl_((5.4, 1.2, 1.9+i*2.4), .9, .7, ALU, 8, 'v', 'metal')
    keys_(73, 14, 14.6, 20.8, T)
    # a banker's lamp, the blotter, the forms, the microphone, the stamp, a mug
    turn([(2.4, 0), (2.6, .4), (.7, 1.2)], (62.4, 9, T), MUST, 8, 'metal')
    rod((62.4, 9, T+1), (62.4, 9.6, T+4.2), .4, MUST)
    side(disc(10.6, T+4.4, 1.8, 8), 58.6, 66.2, TEAL, .4)
    glow(59.2, 65.6, 10.8, 11.6, T+2.7, T+3.4, '#ffe2a0')
    bx(31, 53, 9, 21, T-.05, T+.28, LEATHD, .15, 'leather')
    paper(37.6, 15, 9, 11, T+.3, .06, 4); paper(47.6, 14.4, 9, 11, T+.3, -.1, 4)
    mug(20, 8, T, BRICK)
    turn([(2.4, 0), (2.4, .5), (.8, 1.3)], (26.4, 16, T), STEELD, 10, 'metal'); rod((26.4, 16, T+1), (26.4, 15.4, T+3.4), .4)
    cyl_((26.4, 15.6, T+4), 1.2, 2.6, ALU, 9, 'v', 'metal', .5)
    turn([(1.7, 0), (1.7, 1.2), (.6, 1.6), (.55, 2.8), (1.0, 3.3), (.6, 3.9)], (56.4, 18.4, T), BRICKD, 8, 'wood')
    for k in range(3): bx(6.4+k*.4, 16.4-k*.3, 12+k*.3, 20-k*.2, T+k*1.05, T+k*1.05+1.0, (OLIVE, CREAMD, BLUE)[k], .2)

def throne():  # u 2..38, seat z 12: the Overseer's high swivel chair: leather in a cream steel shell
    for k in range(5):
        a = math.pi/2+2*math.pi*k/5; x, y = 20+11.4*math.cos(a), 12+9.4*math.sin(a)
        rod((20, 12, 4.4), (x, y, 2.0), .85, STEELD)
        cyl_((x, y, 1.2), 1.2, 1.4, DEEP, 9, 'u')
    turn([(2.4, 3.6), (1.6, 5.4), (1.3, 8), (3.4, 9)], (20, 12, 0), ALU, 10, 'metal')
    with wash(0, 40):
        plan(rr(9.4, 30.6, 5, 20.6, 2, rb=5), 8.8, 10.4, CREAMD, .4)
        plan(rr(10, 30, 5.6, 21.2, 2.4, rb=5), 10.2, 12.2, LEATH, .9, 'leather')
        # the back: a waisted shell, taller than the chair is wide
        shell = [(12, 10.8), (28, 10.8), (29.4, 18), (28.6, 23), (31, 31), (30.4, 36.4), (26.6, 39.2), (20, 40), (13.4, 39.2), (9.6, 36.4), (9, 31), (11.4, 23), (10.6, 18)]
        flat(shell, 2.2, 4.4, CREAM, .6)
        pad = [(13.6, 12.6), (26.4, 12.6), (27.4, 18), (26.6, 23), (28.8, 30.6), (28.4, 35), (25.4, 37.4), (20, 38), (14.6, 37.4), (11.6, 35), (11.2, 30.6), (13.4, 23), (12.6, 18)]
        flat(pad, 4.2, 5.8, LEATH, .7, 'leather')
        flat(rr(13.6, 26.4, 30, 36, 2.6), 5.6, 7, LEATHD, .7, 'leather')
        for u in (17.6, 22.4): flat([(u-.3, 14), (u+.3, 14), (u+.5, 28.4), (u-.5, 28.4)], 5.7, 6.0, LEATHD, 0, 'leather')
        for s in (-1, 1):
            u = 20+s*13.2
            side([(5, 18.6), (17, 18.6), (18.4, 19.6), (17, 20.6), (5.6, 20.4)], u-1.7, u+1.7, LEATHD, .7, 'leather')
            tube('metal', [(20+s*9, 9, 10), (u, 12, 10.6), (u, 15.4, 13), (u, 14.6, 18.8)], .7, 4 if FARF[0] else 6, ALU, n=1 if FARF[0] else 4)
            rod((u, 6, 18.8), (20+s*8.6, 4, 20), .6)
    with at(tr(20, 2.3, 0), rot('z', math.pi)): cog(0, 29, 5, -.1, .55, MUST, 8)
    cog(20, 39.0-3.0, 1.9, 6.8, 7.4, MUST, 8)

# ---- shelves
def rack(W, D, top, shelves):  # round-headed steel ends, plain boards with a bright lip, a dim ribbed back
    with wash(0, top, (.7, .74, .96), (1.1, 1.04, .95)):
        bx(1.2, W-1.2, .5, 1.1, 1.6, top-1.4, STEELD, 0)
        for u in (0, W-1.8):
            if FARF[0]: bx(u, u+1.8, .6, D, 0, top-.2, STEEL); continue
            side([(.6, 0), (2.4, 0), (2.8, 3), (D-2.2, 3), (D-1.8, 0), (D, 0), (D, top-3), (D-1, top-.9), (D-2.6, top-.2), (.6, top-.2)], u, u+1.8, STEEL, .35)
        for z in shelves: bx(1.4, W-1.4, .8, D-.4, z, z+1.0, STEELL, .2)
        bx(.4, W-.4, .2, D, top-1.4, top, STEEL, .3)
        for z in () if FARF[0] else shelves: bx(1.6, W-1.6, D-.5, D-.05, z-.35, z+.65, ALU, .1, 'metal')
        if not FARF[0]:
            for z in (6, top*.5, top-6): bx(2, W-2, -.1, .6, z, z+1.4, STEEL, 0)

def locker(u, z, w, h, col, D=8.6, label=True):  # a footlocker: a body, a lid, a card
    if FARF[0]: bx(u, u+w, 2, D-.6, z, z+h, col); return
    bx(u, u+w, 2, D-.6, z, z+h*.72, col, 0)
    bx(u-.2, u+w+.2, 1.8, D-.3, z+h*.7, z+h, col, .5)
    if label:
        bx(u+w*.32, u+w*.68, D-.8, D-.3, z+h*.2, z+h*.52, CREAM, 0)
        if not FARF[0]:
            for s in (.14, .84): bx(u+w*s-.45, u+w*s+.45, D-.45, D, z+h*.56, z+h*.84, ALU, 0, 'metal')
def tins(u, z, n, col, h=6.4, r=2.0, v=5.6, band=CREAM):  # a few great ration tins, close
    if FARF[0]:
        bx(u, u+n*(2*r+.35), v-r, v+r*.7, z, z+h, col); bx(u, u+n*(2*r+.35), v+r*.6, v+r+.2, z+h*.3, z+h*.65, band); return
    for i in range(n):
        x = u+r+i*(2*r+.35)
        turn([(r, 0), (r, h)], (x, v-.5*(i % 2), z), col, 5)
        turn([(r+.12, h*.28), (r+.12, h*.66)], (x, v-.5*(i % 2), z), band, 5)
def jug(u, z, col=TEAL, v=5):  # a water can: a shouldered slab with a cap and a grip
    if FARF[0]: bx(u, u+7, v-2, v+2.4, z, z+9, col); return
    flat([(u, z), (u+7, z), (u+7, z+7), (u+5.4, z+9), (u+.9, z+9), (u, z+8)], v-2, v+2.4, col, .7)
    cyl_((u+1.8, v+.2, z+9.6), .9, 1.2, ALU, 7, mat='metal')
    if not FARF[0]: cord([(u+3, v+.2, z+9), (u+3.4, v+.2, z+10.2), (u+5.2, v+.2, z+10), (u+5.4, v+.2, z+9)], DEEP, .4)
def roll(u, z, r, w, col, v=5.4):  # a bedroll or a bolt, lying along the shelf, two straps
    if FARF[0]: bx(u, u+w, v-r*.85, v+r*.85, z, z+r*1.85, col); return
    cyl_((u+w/2, v, z+r), r, w, col, 7, 'u', 'cloth', .5)
    for s in (.22, .78): cyl_((u+w*s, v, z+r), r+.15, .9, LEATHD, 7, 'u', 'leather', 0)

def shelf(b=False):
    R.seed(111+b); rack(64, 9.6, 42, (2.2, 15.2, 28.4))
    lo, mid, hi = 3.2, 16.2, 29.4
    if not b:
        locker(4.4, lo, 17, 9.6, OLIVE); locker(22.6, lo, 13, 8, CREAMD); tins(42, lo, 4, BRICK)
        tins(5, mid, 3, MUST, 7.4); jug(20, mid); jug(28, mid, TEAL, 4.4); locker(44, mid, 14.6, 8.4, BLUE); locker(45.5, mid+8.4, 11, 3, CREAMD, 8, False)
        roll(5, hi, 3.6, 17, OLIVE); locker(33, hi, 12, 8, BRICK); tins(47, hi, 3, CREAMD, 5.2, 1.9, band=BLUE)
    else:
        jug(5, lo); roll(15, lo, 3.9, 16, NAVY); locker(40, lo, 19, 9.8, BRICK)
        locker(4.6, mid, 13, 8.8, BLUE); tins(20, mid, 3, CREAMD, 5.6, 2.1, band=BRICK); locker(43, mid, 15, 7.4, OLIVE); tins(45, mid+7.4, 2, MUST, 3.6, 1.8)
        tins(5, hi, 4, TEAL, 6.6, 1.9); locker(27, hi, 16, 8.6, CREAMD); roll(46, hi, 3.2, 13, BRICKD)

def archive():  # 32 x 6 x 40: the holotape library: tall spines in a few runs, one leaning
    rack(32, 5.6, 40, (2.2, 14.6, 27))
    runs = (((3, (NAVY, NAVY, NAVY, NAVY), 9.6), (15.4, (CREAMD, CREAMD, CREAMD), 8.6), (25, None, 0)),
            ((3, (OLIVE, OLIVE, OLIVE), 9.0), (13, (BRICK, BRICK), 9.8), (21, (STEELD, STEELD, STEELD), 8.4)),
            ((3, (MUST, MUST), 8.6), (10.6, None, 0), (17, (NAVY, NAVY, NAVY, NAVY), 9.4)))
    for z, row in zip((3.2, 15.6, 28), runs):
        for u, cols, h in row:
            if cols is None:
                with at(tr(u+3.6, 0, z), rot('y', -.4)): bx(-2.4, 0, 1.2, 4.4, 0, 8.8, BRICKD, 0)
                continue
            if FARF[0]: bx(u, u+2.5*len(cols), 1.2, 4.8, z, z+h, cols[0]); continue
            for i, col in enumerate(cols):
                hh = h-(.5 if i % 3 == 1 else 0)
                bx(u+i*2.5, u+i*2.5+2.3, 1.2, 4.8-.2*(i % 2), z, z+hh, col, 0)
                bx(u+i*2.5+.4, u+i*2.5+1.9, 4.4, 4.95, z+hh*.55, z+hh*.8, CREAM, 0)

# ---- clutter and the canteen
def scroll_pile():  # 36 x 10 x 14: holotapes heaped, two rolled plans across them
    R.seed(5)
    for layer, us in enumerate(((5, 11.6, 18.4, 25, 31), (8.6, 16, 23), (13, 20))):
        for i, u in enumerate(us):
            tape(u+R.uniform(-.6, .6), 5+R.uniform(-.8, .8), layer*1.6, R.uniform(-.45, .45), (NAVY, CREAMD, OLIVE, STEELD, BRICK)[(i+2*layer) % 5])
    for a, b, r in (((3, 6.6, 3), (26, 3.4, 7.2), 1.5), ((14, 8, 2.4), (34, 4.6, 4.2), 1.25)):
        tube('parch', [a, b], r, 5 if FARF[0] else 9, '#a9bccb', smooth=False, jit=.02)
        a, b = np.array(a, float), np.array(b, float)
        tube('cloth', [tuple(a+(b-a)*.42), tuple(a+(b-a)*.52)], r+.15, 5 if FARF[0] else 9, BRICK, smooth=False, jit=.02)

def binder(u, v, z, w, d, h, col, rz=0):  # a manual lying flat: covers, the pages' edge, a label on its spine
    with at(tr(u, v, z), rot('z', rz)):
        bx(-w/2, w/2, -d/2, d/2, 0, h*.22, col, .2, 'leather'); bx(-w/2, w/2, -d/2, d/2, h*.8, h, col, .2, 'leather')
        bx(-w/2, -w/2+1.2, -d/2, d/2, h*.15, h*.85, col, .3, 'leather')
        bx(-w/2+1, w/2-.5, -d/2+.4, d/2-.45, h*.18, h*.82, PAPER, 0, 'parch')
        bx(-w/2-.12, -w/2+.3, -d*.2, d*.2, h*.3, h*.7, CREAM, 0)

def paper_stack():  # 16 x 14 x 24
    z = 0
    for k, (w, d, h, col, rz, du) in enumerate(((13, 11, 4.6, NAVY, .05, 0), (12, 10, 3.4, OLIVE, -.14, .5), (12.6, 10.4, 4.2, CREAMD, .1, -.4), (11, 9.4, 3, BRICK, -.06, .6), (10.6, 9, 2.6, STEEL, .2, -.2))):
        binder(8+du, 7, z, w, d, h, col, rz); z += h
    paper(8.6, 7.2, 8, 9.6, z, -.3, 4); paper(7.6, 6.8, 7.6, 9.4, z+.24, .1, 3)

def books():  # 20 x 14 x 18
    binder(8.4, 7, 0, 13.4, 10, 3.6, BRICK, .08); binder(9, 7, 3.6, 12, 9, 3, BLUE, -.16); binder(8.6, 7, 6.6, 11, 8.6, 2.6, OLIVE, .1)
    tape(8.6, 7, 9.2, .5, STEELD)
    with at(tr(17, 7, 0), rot('y', -.12)):
        bx(-1.4, 1.4, -4.4, 4.4, 0, 11.4, NAVY, .35, 'leather'); bx(-1.5, 1.5, -2.4, 2.4, 6.4, 8.6, CREAM, 0); bx(-1.0, 1.0, -4.0, 4.55, .5, 10.8, PAPER, 0, 'parch')

def crate():  # 28 x 24 x 24: a slatted bottle crate in faded mustard, six bottles, a gap, one of them blue
    with wash(0, 20):
        bx(3.4, 24.6, 3.4, 20.6, 0, 1.3, WOOD, 0, 'wood')
        for u in (2.6, 23.6):
            for v in (2.6, 19.6): bx(u, u+1.8, v, v+1.8, 0, 12.4, MUST, .4)
        for z in (2.2, 8.4):
            for v in (2.8, 20.2): bx(3.6, 24.4, v, v+1, z, z+3.2, MUST, .25)
            for u in (2.8, 24.2): bx(u, u+1, 4, 20, z, z+3.2, MUST, .25)
    cog(14, 10, 1.4, 21.1, 21.5, DEEP, 8)
    for i, j, col in ((0, 0, BRICK), (2, 0, BRICK), (1, 0, TEAL), (0, 1, BRICK), (1, 1, BRICK), (2, 1, BRICKD)):
        if FARF[0]:
            x = 7.4+i*6.6; bx(x-2.6, x+2.6, 5.4+j*8, 10.6+j*8, 1.3, 13, col); bx(x-1, x+1, 7+j*8, 9+j*8, 13, 19, col); continue
        turn([(2.7, 0), (2.9, .5), (2.9, 9.4), (2.1, 11.6), (1.0, 13.4), (.95, 17)], (7.4+i*6.6+(.5 if j else 0), 8+j*8, 1.3), col, 6)
        turn([(3.0, 3.6), (3.0, 7.4)], (7.4+i*6.6+(.5 if j else 0), 8+j*8, 1.3), CREAM, 6)
        cyl_((7.4+i*6.6+(.5 if j else 0), 8+j*8, 18.8), 1.2, 1.0, ALU, 5, mat='metal')

def candles():  # 24 x 24 x 18: a work lantern and two road flares on the floor
    turn([(5.6, 0), (6, .6), (5.4, 2.6), (4.2, 3.6)], (12, 14, 0), BRICK, 8)
    with ext(e=.48): turn([(2.6, 3.4), (3.2, 7), (2.6, 11.6)], (12, 14, 0), '#ffdc94', 10)
    for k in range(3):
        a = k*2*math.pi/3+.6; rod((12+3.9*math.cos(a), 14+3.9*math.sin(a), 3), (12+3.9*math.cos(a), 14+3.9*math.sin(a), 12.4), .34, STEELD)
    turn([(4.6, 11.4), (4.4, 12.6), (2, 14.4), (1.2, 14.6)], (12, 14, 0), BRICK, 8)
    tube('metal', [(9.4, 14, 13.4), (9.8, 14, 16.8), (12, 14, 17.6), (14.2, 14, 16.8), (14.6, 14, 13.4)], .3, 4 if FARF[0] else 5, ALU, n=1 if FARF[0] else 3)
    for u, v, a in ((5, 5.4, .5), (19.4, 19, -.9)):
        with at(tr(u, v, .9), rot('z', a)):
            cyl_((0, 0, 0), .8, 6.6, BRICKD, 8, 'u'); cyl_((-1.6, 0, 0), .9, 1.4, CREAM, 8, 'u', bev=0)
            with ext(e=.95): turn([(.6, 0), (.85, .9), (.1, 2.6)], (3.3, 0, 0), '#ff8a3a', 6, ax='u')

def brazier():  # u 2..16, 14 x 26: a fire in an oil drum, its hoops, rust showing low
    with wash(0, 16, (.62, .62, .8), (1.15, 1.03, .9)):
        turn([(5.4, 0), (5.7, .6), (5.5, 7), (5.8, 14.6), (6.2, 15.4), (5.2, 15.5), (5.0, 13.4)], (9, 7, 0), '#8d5b42', 14, 'metal')
        for z in (4.6, 10.4): turn([(5.65, z), (6.15, z+.5), (5.65, z+1)], (9, 7, 0), '#6c4536', 14, 'metal')
    for a in (.5, 1.57, 2.6): box('smooth', 9+5.5*math.cos(a)-.6, 9+5.5*math.cos(a)+.6, 7+5.5*math.sin(a)-.5, 7+5.5*math.sin(a)+.3, 1.6, 3.6, '#ff9a3a', 0)
    turn([(5.1, 13.2), (.3, 14)], (9, 7, 0), '#43211a', 12)
    for du, dv, h, r, col in ((-1.6, .4, 9.4, 2.4, '#e8561c'), (1.8, -.6, 7.2, 2.1, '#f0701e'), (.2, 1.4, 5.6, 1.9, '#ff9a26'), (-.2, -.4, 6.2, 1.4, '#ffc446')):
        with ext(e=1): sweep('smooth', [(9+du, 7+dv, 13.4), (9+du*1.4, 7+dv, 13.4+h*.3), (9+du*.6, 7+dv, 13.4+h*.66), (9+du*1.2, 7+dv, 13.4+h)], circ(r, 4 if FARF[0] else 6), None, col, rad=[.8, 1.0, .55, .05], jit=.02)
    for a, t in ((.3, -.18), (-.8, .22)):
        with at(tr(9, 7, 14.6+a*.3), rot('z', a), rot('y', t)): bx(-5.6, 5.6, -.7, .7, 0, 1.2, '#4a2f20', .2, 'wood')

def recaff():  # 32 x 16 x 36: the soda machine: a brick-red shell round at the crown, a lit window of great bottles
    with wash(0, 36):
        bx(5, 27, 3, 12, 0, 1.8, DEEP, .3)
        flat(rr(3, 29, 1.6, 35.6, 8, 4, rb=2), 1.4, 12.6, BRICK, 1.0)
        flat(rr(5, 27, 29, 33.6, 2.2), 12.4, 13.4, CREAM, .3)
    if not FARF[0]: cog(16, 31.3, 1.9, 13.2, 13.9, BRICK, 8)
    for u in (8.6, 23.4): flat([(u-2, 31), (u+2, 31), (u+2, 31.6), (u-2, 31.6)], 13.2, 13.7, MUST, 0)
    ring('metal', closed(rr(5, 20.8, 9, 27.2, 2, 2)), closed(rr(6.2, 19.6, 10.2, 26, 1.2, 2)), 12.4, 13.9, ALU, .02)
    with ext(e=.3): bx(6, 19.8, 12.5, 12.95, 10, 26.2, '#e9d9a6', 0)
    for z in (10.6, 18.6):
        bx(6.2, 19.6, 12.9, 13.5, z-.5, z+.1, STEELD, 0)
        for i, col in enumerate((BRICKD, TEAL, NAVY)):
            if FARF[0]: bx(7+i*4.4, 9.8+i*4.4, 13, 13.6, z, z+6, col); continue
            turn([(1.4, 0), (1.55, .4), (1.55, 3.8), (.6, 5.4), (.55, 6.6)], (8.4+i*4.4, 13.3, z), col, 5)
    bx(22.2, 27.2, 12.4, 13.5, 11, 27, STEELL, .4)
    bx(23.2, 26.2, 13.4, 13.8, 22.6, 25, DEEP, 0); glow(23.6, 25.8, 13.7, 14, 23.4, 24.2, GREEN)
    for k in () if FARF[0] else range(3): cyl_((24.7, 13.8, 13.6+k*2.7), .9, .8, (CREAM, CREAM, MUST)[k], 8, 'v')
    bx(7.4, 18.6, 12.4, 13.8, 3.6, 7.4, ALU, .4, 'metal'); bx(8.6, 17.4, 13.6, 14.1, 4.4, 6.4, DEEP, 0)
    for s in () if FARF[0] else (-1, 1): rod((16+s*9, 12.9, 3), (16+s*9, 12.9, 8), .4)

def mailbox():  # 20 x 19 x 32: the forms' cabinet: a drawer below, three stepped trays on a slim frame, mustard lipped
    with wash(0, 32):
        for u, du in ((4, -.8), (16, .8)): leg(u, 12, 3.2, du, 1.4, .9); leg(u, 4, 3.2, du, -1.0, .9)
        flat(rr(2, 18, 3, 15, .8, rb=2), 2.4, 14, STEEL, .5)
        flat(rr(3.4, 16.6, 4.4, 13.4, .8), 13.8, 14.5, STEELL, .25)
        for u in (2.4, 16.4): bx(u, u+1.2, 2.6, 4.6, 14, 30.6, STEELD)
        if not FARF[0]: cog(10, 23, 2.6, 2.6, 3.3, MUST, 8)
    bx(7.2, 12.8, 14.4, 15.4, 10.2, 11.2, ALU, .2, 'metal'); bx(7.8, 12.2, 14.4, 14.7, 6, 8.6, CREAM, 0)
    R.seed(20)
    for k in range(3):
        z = 16.4+k*5.3; d = 16.4-k*.8
        bx(2.6, 17.4, 3, d, z, z+.7, STEELD, .15)
        bx(2.6, 17.4, d-.2, d+.6, z, z+2.3, MUST, 0)
        for u in () if FARF[0] else (2.6, 16.6): side([(3, z+.5), (d, z+.5), (d, z+2), (3, z+3)], u, u+.8, STEELD, 0)
        for i in range(1 if FARF[0] or k == 2 else 2):
            paper(10+R.uniform(-.7, .7), 9.6+R.uniform(-.6, .4), 11, 10, z+.75+i*.5, R.uniform(-.14, .14), 2)

def bench():  # 92 x 9 x 9: a slim vinyl bench on three pairs of splayed legs, top z 8.8
    for u, du in ((6, -1.6), (46, 0), (86, 1.6)): leg(u, 6.8, 6, du, 1.2, .8); leg(u, 2.2, 6, du, -1.0, .8)
    bx(3, 89, 2, 7, 5.4, 6.6, STEELD, .2)
    plan(rr(1, 91, .8, 8.2, 1.6, rb=3), 6.4, 8.8, BLUE, .8, 'leather')

def table():  # 92 x 22 x 21: the canteen's table, top z 16.2, its trays, a jug and a little lamp
    for u, du in ((8, -2), (84, 2)): leg(u, 17.4, 14.4, du, 2.4, 1.3); leg(u, 4.6, 14.4, du, -2.4, 1.3)
    if not FARF[0]: rod((8, 11, 8), (84, 11, 8), .55, STEELD)
    with wash(0, 18):
        plan(rr(.8, 91.2, .8, 21.2, 2, rb=4), 14.7, 16.2, ALU, .4, 'metal')
        bx(4, 88, 3, 19, 13.4, 15, STEELD, .2)
    for k, (u, v, a) in enumerate(((16, 14, .08), (33, 7.6, -.12), (64, 14, -.06), (78, 8, .2))):
        with at(tr(u, v, 16.2), rot('z', a)):
            plan(rr(-6.6, 6.6, -4.6, 4.6, 1.4), -.05, .6, (OLIVE, STEEL, BRICK, OLIVE)[k], .2)
            if not FARF[0]: turn([(1.6, 0), (2.7, 1.5), (2.3, 1.55), (1.4, .5)], (-2.8, 0, .6), CREAM, 5)
            if not FARF[0]:
                cyl_((-2.8, 0, 1.6), 1.9, .4, ('#8a5a2a', OLIVE, '#a86a3a', '#8a5a2a')[k], 6, bev=0)
                bx(1, 4.8, -2.2, 1.8, .55, 1.6, ('#b98a4a', '#6f7a46')[k % 2], .5)
    turn([(1.9, 0), (2.3, .5), (2.2, 4.4), (1.3, 5.8), (1.4, 6.6)], (52, 9, 16.2), TEAL, 10)
    turn([(2.2, 0), (2.4, .4), (.8, 1.2)], (46, 11, 16.2), STEELD, 10, 'metal')
    with ext(e=.45): turn([(1.1, 1.0), (1.4, 2.6), (1.0, 4.2)], (46, 11, 16.2), '#ffd890', 8)
    turn([(2.1, 4.0), (1.2, 5.0), (.3, 5.3)], (46, 11, 16.2), BRICK, 10)

PIECES = {  # name: (function, triangles near and far as tools/hd_art/worlds/vault*.py, box as tools/hd_art/build.py)
    'desk': (desk, (3600, 1100), (0, 64, 0, 24, 0, 42)), 'lectern': (lambda: desk(True), (3300, 900), (0, 44, 0, 24, 0, 42)),
    'console': (console, (1500, 350), (0, 28, 0, 14, 0, 20)), 'roomcog': (roomcog, (1900, 900), (0, 32, 0, 10, 0, 24)),
    'LORD_DESK': (lord_desk, (5200, 2000), (0, 88, 0, 26, 0, 22)), 'THRONE': (throne, (3200, 1100), (2, 38, 0, 24, 0, 40)),
    'SHELF': (shelf, (2100, 600), (0, 64, 0, 10, 0, 42)), 'SHELF_B': (lambda: shelf(True), (2100, 600), (0, 64, 0, 10, 0, 42)),
    'SHELF_ARCHIVE': (archive, (1200, 300), (0, 32, 0, 6, 0, 40)), 'BENCH': (bench, (300, 150), (0, 92, 0, 9, 0, 9)),
    'TABLE': (table, (1600, 500), (0, 92, 0, 22, 0, 21)), 'RECAFF': (recaff, (1600, 500), (0, 32, 0, 16, 0, 36)),
    'MAILBOX': (mailbox, (700, 300), (0, 20, 0, 19, 0, 32)), 'CRATE': (crate, (2000, 700), (0, 28, 0, 24, 0, 24)),
    'PAPER_STACK': (paper_stack, (800, 340), (0, 16, 0, 14, 0, 24)), 'SCROLL_PILE': (scroll_pile, (1700, 420), (0, 36, 0, 10, 0, 14)),
    'BOOKS': (books, (600, 200), (0, 20, 0, 14, 0, 18)), 'CANDLES': (candles, (1100, 500), (0, 24, 0, 24, 0, 18)),
    'BRAZIER': (brazier, (1400, 800), (2, 16, 0, 14, 0, 26)),
}

def far_of(f):
    def g():
        FARF[0] = True
        try: f()
        finally: FARF[0] = False
    return g

if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]; only = [n for n in os.environ.get('ONLY', '').split(',') if n]
    for n, (f, tris, box_) in PIECES.items():
        if only and n not in only: continue
        model(n, f, tris[:1], box_)
        model(n, far_of(f), tris[1:], box_); lod = OUT.pop(); OUT[-1][2].extend(lod[2])
    write(out, keep=bool(only))
