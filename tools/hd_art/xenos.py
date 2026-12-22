# Ordo Xenos's own pieces, original designs: the containment laboratory's specimen bank, its bench scanner, its sterile
# dispenser and the archive-fortress beyond its glass. Each stands in the box of the piece it takes the place of (ui/hd/look.js `models`).
from kit import *
SILVER, PALE, PLATE, SHADE, BLACK = '#a6c4dc', '#d6ecfa', '#5a768c', '#22363f', '#0b1215'
LIQUID, TEAL, MARK, HOT, FLESH, HORN, COLD = '#1d6a58', '#4fe0bc', '#2a9a80', '#b8ffe8', '#18261f', '#31443a', '#ff8a3a'  # COLD turns to the world's blue flame

def bar(mat, a, b, r, col, seg=6): tube(mat, [a, b], r, seg, col, smooth=False)
def disc(mat, u, v, z, r, h, seg, col, ax=None):  # a plain drum, no bevel: the cheapest round
    lathe(mat, [(r, -h/2), (r, h/2)], seg, (u, v, z), col, ax)
def pill(u, v, z, r, h, col, e, seg=5):  # a lit rod
    with ext(e=e): disc('smooth', u, v, z, r, h, seg, col)
def studs(us, zs, v, r=.6):
    for u in us:
        for z in zs: lathe('metal', [(r, 0), (r*.6, r*.7)], 4, (u, v, z), PALE, 'v')
def screen(u0, u1, z0, z1, v, k=0):  # a clipped-corner silver bezel round a flat pane
    c = 2.4
    def oct_(a, b, d, e, c): return [(a+c, d), (b-c, d), (b, d+c), (b, e-c), (b-c, e), (a+c, e), (a, e-c), (a, d+c), (a+c, d)]
    ring('metal', oct_(u0-1.8, u1+1.8, z0-1.8, z1+1.8, c), oct_(u0+.2, u1-.2, z0+.2, z1-.2, .5), v-.8, v+1.6, SILVER)
    quad('screen', [(u0, v+.2, z0), (u1, v+.2, z0), (u1, v+.2, z1), (u0, v+.2, z1)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), TEAL)
def gauge(u, z, v, r, turn=.7, seg=5):
    lathe('metal', [(r, -.2), (r*.86, 1)], seg, (u, v, z), SILVER, 'v'); disc('smooth', u, v+1.5, z, r*.66, .5, seg, PALE, 'v')
    with at(tr(u, v+2.1, z), rot('y', -math.pi*turn)): box('metal', -.2, r*.62, -.15, .2, -.18, .18, BLACK, 0)
def shell(u, v, z0, z1, r, n=9, th=1):  # a tank's far side, past the half: the lit wall seen through the open front, its metal back
    W = .34; T = [math.pi-W+(math.pi+2*W)*i/n for i in range(n+1)]; H = (z0, z0+(z1-z0)*.2, z0+(z1-z0)*.6, z1); B = (1.5, .95, .55, .3)
    V = []; F = []; C = []
    for z, b in zip(H, B):
        for t in T: V.append((u+r*math.cos(t), -(v+r*math.sin(t)), z)); C.append(hexc(LIQUID)*b*(.55+.6*math.sin(t)**2))
    w = n+1
    for k in range(len(H)-1):
        for i in range(n): F.append((k*w+i, k*w+i+1, (k+1)*w+i+1, (k+1)*w+i))
    with ext(e=.19): add('smooth', V, F, [(0, 0)]*(4*len(F)), np.array(C), 0)
    R2 = r+th; V = [(u+R2*math.cos(t), -(v+R2*math.sin(t)), z) for z in (z0, z1) for t in T]
    F = [(i, w+i, w+i+1, i+1) for i in range(n)]; add('metal', V, F, [(V[k][0]*TILE, V[k][2]*TILE) for f in F for k in f], SHADE, 0)
    for t in (T[0], T[-1]):  # the cut edges
        with at(tr(u+(r+th/2)*math.cos(t), v+(r+th/2)*math.sin(t), 0)): box('metal', -.7*th, .7*th, -.7*th, .7*th, z0, z1, SILVER, 0)
def collar(u, v, z0, z1, r, seg=7):  # the heavy ring a tank's glass is set in
    h = z1-z0; lathe('metal', [(r-1, 0), (r, .9), (r, h-.9), (r-1, h)], seg, (u, v, z0), SILVER)
def clamp_(u, v, z, a):  # a bolted claw over a collar's face
    with at(tr(u, v, z), rot('z', a)): box('metal', -1.3, 1.3, -.8, 1.2, -3.2, 3.2, PLATE, 0)
def glass(u, v, z0, z1, r):  # no true glass: the bars of its frame and the glints it would catch
    for d in (38, 142):
        t = math.radians(d); bar('metal', (u+r*math.cos(t), v+r*math.sin(t), z0), (u+r*math.cos(t), v+r*math.sin(t), z1), .42, SILVER, 5)
    for d, w in ((135, .45), (45, .25)):  # collar to collar, beside the bars
        t = math.radians(d); x, y = u+r*math.cos(t), v+r*math.sin(t)
        with ext(e=.09): box('smooth', x-w/2, x+w/2, y-.1, y+.1, z0, z1, HOT, 0)
def bubbles(u, v, z0, z1, r, n=2):
    for i in range(n):
        x, y, z = u+R.uniform(-r, r), v+R.uniform(-3, 4), z0+(z1-z0)*(i+R.random())/n; s = R.uniform(.25, .5)
        with ext(e=.3): box('smooth', x-s, x+s, y-s, y+s, z-s, z+s, MARK, 0)

def spine_at(u, z, t):  # the S the spine hangs in, head (t 0) to tail (t 1): -> (u, z)
    return u+4.6*math.sin(2*math.pi*t*.92-.35)*(1-.25*t), z+15.5-34*t
def vert(P, Q, w, h, col, seg=6):  # one vertebra, a drum across the line of the spine
    sweep('smooth', [P, Q], circ(1, seg), None, col, rad=[w, h])
def spine(u, v, z):  # a spine hung whole: a plated head, its vertebrae apart from each other, ribs and thorns, a curled tail
    path = lambda t: (lambda q: (q[0], v+.6, q[1]))(spine_at(u, z, t))
    tube('smooth', [path(i/12) for i in range(13)], .55, 4, FLESH, 2)  # the cord through them
    for i in range(10):
        t = .08+i*.092; k = 1-.5*i/9; vert(path(t-.026), path(t+.026), 2.5*k, 2.1*k, HORN)
        a, b = np.array(path(t-.02)), np.array(path(t+.02)); d = (b-a)/np.linalg.norm(b-a); n = np.array((-d[2], 0, d[0])); n = -n if n[0] < 0 else n; c = np.array(path(t))
        if i < 6:  # the ribs: a pair curving out and down
            for side in (-1, 1):
                q = side*(1-.07*i); sweep('smooth', [tuple(c+n*side*1.6*k), tuple(c+n*q*5.4+(0, .6, .4)), tuple(c+n*q*6.6+(0, 1, -2.6+.1*i)), tuple(c+n*q*4.6+(0, 1.2, -4.6+.2*i))], circ(1, 3), None, HORN, rad=[.75, .65, .5, .12])
        else:
            for side in (-1, 1): sweep('smooth', [tuple(c+n*side*1.2*k), tuple(c+n*side*3.6*k+(0, 0, 1.2))], circ(1, 3), None, HORN, rad=[.6, .08])
    a = path(.02)  # the head: a long plated skull, its jaw, one eye still lit
    sweep('smooth', [(a[0]+1.2, a[1], a[2]+.4), (a[0]-.4, a[1], a[2]+3), (a[0]-3.6, a[1], a[2]+3.2), (a[0]-7, a[1], a[2]+.6)], circ(1, 7), None, HORN, rad=[1.6, 2.9, 2, .3])
    sweep('smooth', [(a[0]-.6, a[1], a[2]+1), (a[0]-2.8, a[1], a[2]-1.2), (a[0]-6, a[1], a[2]-1.6)], circ(1, 4), None, HORN, rad=[1, .8, .1])
    pill(a[0]-2.8, a[1]+2.6, a[2]+2.8, .55, .7, HOT, .4)
    e = path(1); tube('smooth', [e, (e[0]+2.2, e[1], e[2]-2.6), (e[0]+.6, e[1], e[2]-4.4), (e[0]-1.4, e[1], e[2]-3.2)], .42, 3, HORN, 3)
    for b in (path(.02), path(.5)): tube('leather', [b, (b[0]*.5+u*.5, v, b[2]+9), (u, v, z+23)], .22, 3, BLACK, 2)
def pod(u, v, z):  # a seed pod hung on its cords, ribbed, a light in its split, its roots trailing
    prof = [(.3, -13), (2.8, -11), (5.6, -6.5), (7, -1), (6.3, 4), (3.8, 8.6), (1.5, 11.8), (.5, 13.5)]
    lathe('smooth', prof, 9, (u, v, z), '#3a5245')
    for j in range(7):
        a = math.pi*(j/7*2+.5+1/7); tube('smooth', [(u+r*1.04*math.cos(a), v+r*1.04*math.sin(a), z+h) for r, h in prof[1:-1]], .55, 3, '#7a907e', 1)
    for k, (h, r) in enumerate(((-5.4, 6.2), (-1.4, 6.95), (2.6, 6.6))): pill(u+(.3, -.2, .1)[k], v+r, z+h, (.75, 1.15, .8)[k], 3.8, TEAL, .36)
    for s in (-1, 1):
        tube('leather', [(u+s*1.2, v, z+10.6), (u+s*5.5, v, z+14), (u+s*7, v-2, z+19)], .34, 3, BLACK, 2)
        tube('smooth', [(u+s*.6, v+1, z-11.4), (u+s*3.6, v+2, z-14), (u+s*2.4, v+1, z-17), (u+s*5, v, z-19)], .36, 3, HORN, 2)
    tube('smooth', [(u, v, z-11.8), (u-.8, v+2, z-15.5), (u+.5, v+2, z-19)], .45, 3, HORN, 2)
    bar('leather', (u, v, z+12.6), (u, v, z+21), .4, BLACK, 5)
def claw(u, v, z):  # a limb of many joints, ending in three hooked talons
    J = [(u+5.6, v-1, z+20), (u-3.6, v, z+12), (u+5, v+1, z+3), (u-3.8, v+1.5, z-4), (u+1.6, v+2, z-10)]
    for i, (a, b) in enumerate(zip(J, J[1:])):
        a, b = np.array(a), np.array(b); w = 2-.24*i
        sweep('smooth', [tuple(a+(b-a)*t) for t in (0, .14, .45, .9, 1)], circ(1, 6), None, HORN, rad=[w*.6, w, w*1.15, w*.6, w*.55])
        m = a+(b-a)*.45; d = np.array((np.sign(m[0]-u) or 1, 0, .25)); sweep('smooth', [tuple(m), tuple(m+d*2.6), tuple(m+d*3.6+(0, 0, -1.4))], circ(1, 4), None, FLESH, rad=[.7, .35, .04])
    for p in J[1:]: lathe('smooth', [(.4, -1.7), (1.7, 0), (.4, 1.7)], 5, p, FLESH)
    p = J[-1]
    for dx, dy, L in ((-4.6, 1, 9), (.6, 3.4, 10), (5, .5, 8)):
        sweep('smooth', [p, (p[0]+dx, p[1]+dy*.7, p[2]-L*.25), (p[0]+dx*1.1, p[1]+dy, p[2]-L*.65), (p[0]+dx*.45, p[1]+dy*.6, p[2]-L)], circ(1, 5), None, FLESH, rad=[1.1, .9, .6, .05])
    pill(J[2][0], J[2][1]+1.55, J[2][2], .42, .5, HOT, .4)

def tank(u, v, z0, z1, r, inside):
    shell(u, v, z0, z1, r); collar(u, v, z0-5, z0+.6, r+1.3); collar(u, v, z1-.6, z1+5, r+1.3); inside(u, v+1, (z0+z1)/2); glass(u, v, z0, z1, r); bubbles(u, v, z0+3, z1-4, r*.7)
    pill(u, v, z0+1, r*.66, .6, TEAL, .19, 7)  # the lamp under its foot
    for d in (58, 122):
        t = math.radians(d); x, y = u+(r+1.2)*math.cos(t), v+(r+1.2)*math.sin(t); clamp_(x, y-.3, z0-2.2, math.pi/2-t); clamp_(x, y-.3, z1+2.2, math.pi/2-t)

def bay(u0, u1, k):  # between two tanks: a screen, its gauges, its desk, its sample drawers, its coolant window
    m = (u0+u1)/2
    box('metal', u0, u1, 0, 11, 4, 74, PLATE, .7); box('metal', u0-.5, u1+.5, 0, 12, 74, 77, SILVER, 0); box('metal', u0+2, u1-2, .4, 9, 77, 80, SHADE, 0)
    screen(m-11.5, m+11.5, 45, 66, 11.6, k)
    for i, c in enumerate((-8, 8)): gauge(m+c, 71, 10.6, 2.6, (.75, .4, .6)[(i+k) % 3])
    for i in range(5): box('smooth', m-3.4+i*1.5, m-2.4+i*1.5, 11, 11.5, 69.4, 70.4+(i*2+k) % 4, TEAL if i % 2 else PALE, 0)
    with at(tr(m, 13.6, 38), rot('x', -.32)):  # the desk and its keys
        box('metal', -14.5, 14.5, -4, 4.6, -1.4, .2, SILVER, .4)
        for i in range(6):
            for j in range(2): box('smooth', -12.4+i*4.2, -9.2+i*4.2, -2.3+j*3, -.2+j*3, .2, .75, PALE if (i*3+j+k) % 7 else MARK, 0)
    box('metal', u0+1.5, u1-1.5, 10.8, 13, 41, 42.4, SHADE, .2)
    for i in range(3):  # sample drawers, a tag and a pull to each
        for j in range(2):
            a = u0+2.2+i*(u1-u0-4.4)/3; b = a+(u1-u0-4.4)/3-.9; z = 20+j*7.4
            box('metal', a, b, 10.6, 12.6, z, z+6.4, SILVER, 0); quad('smooth', [((a+b)/2-1.6, 12.75, z+3.4), ((a+b)/2+1.6, 12.75, z+3.4), ((a+b)/2+1.6, 12.75, z+5.2), ((a+b)/2-1.6, 12.75, z+5.2)], col=PALE); box('metal', (a+b)/2-2, (a+b)/2+2, 12.4, 13.5, z+1.3, z+2.1, BLACK, 0)
            if (i+j*2+k) % 3 == 0: pill(b-1.2, 12.8, z+4.3, .5, .6, TEAL, .45)
    ring('metal', [(u0+2, 6), (u1-2, 6), (u1-2, 17.6), (u0+2, 17.6), (u0+2, 6)], [(u0+4, 8), (u1-4, 8), (u1-4, 15.6), (u0+4, 15.6), (u0+4, 8)], 10.6, 13.4, SILVER)
    with ext(e=.17): box('smooth', u0+3.6, u1-3.6, 10.8, 11.5, 7.6, 16, LIQUID, 0)
    tube('metal', [(u0+4.4, 12.3, 10), (m-6, 12.3, 13.6), (m, 12.3, 10), (m+6, 12.3, 13.6), (u1-4.4, 12.3, 10)], .85, 5, BLACK, smooth=False)
    for i in range(1, 3): box('metal', u0+2+i*(u1-u0-4)/3-.4, u0+2+i*(u1-u0-4)/3+.4, 11.4, 13.2, 7.6, 16, SILVER, 0)

def iris(u, v, z, r, seg=18):  # the scanner: a ring round leaves of an aperture, a lens at their heart
    P = [(u+r*math.cos(2*math.pi*i/seg), v, z+r*math.sin(2*math.pi*i/seg)) for i in range(seg)]
    sweep('metal', P, circ(1.7, 5), (0, 1, 0), SILVER, closed=True)
    disc('metal', u, v-1.6, z, r, 1.6, 9, BLACK, 'v')
    for j in range(8):
        a = 2*math.pi*j/8; Q = [(r*.96, a-.1), (r*.96, a+.72), (r*.34, a+1.25), (r*.4, a+.55)]
        prism('metal', [(u+q*math.cos(b), z+q*math.sin(b)) for q, b in Q], v-.9+j*.09, v-.3+j*.09, 0, PALE if j % 2 else SILVER)
    disc('metal', u, v, z, r*.34, 1.6, 8, SILVER, 'v')
    with ext(e=.34): lathe('smooth', [(r*.27, 0), (r*.2, .9), (r*.04, 1.3)], 7, (u, v+.7, z), MARK, 'v')
    pill(u-.8, v+2.1, z+.8, .35, .5, HOT, .4)
    for j in range(4):
        a = math.pi/4+math.pi/2*j; lathe('metal', [(1, 0), (.6, .9)], 4, (u+r*math.cos(a), v+1.4, z+r*math.sin(a)), PALE, 'v')

def bank():  # the specimen analysis bank, 164 x 24 x 98: three stasis tanks, two analysis bays between them
    box('metal', 0, 164, 0, 21, 0, 2.6, BLACK, .5); box('metal', .6, 163.4, 0, 19.4, 2.6, 4.6, SILVER, .5)
    for u0, k in ((36, 0), (95, 1)): bay(u0, u0+33, k)
    for u, inside in ((22, spine), (142, claw)):
        box('metal', u-13, u+13, 0, 12, 4.6, 19, PLATE, .7); collar(u, 12, 4.6, 14, 11.8); tank(u, 12, 23.6, 70, 10.4, inside)
        for j in range(5): box('metal', u-6+j*3, u-4.6+j*3, 22.6, 23.7, 6.5, 12, BLACK, 0)
        with ext(e=.3): box('smooth', u-6.5, u+7.5, 22.3, 23, 8, 10.6, TEAL, 0)
        lathe('metal', [(11.3, 0), (10.6, 3), (7.6, 6), (3.4, 7.6), (3.4, 9.4), (2, 10.2)], 7, (u, 12, 74.8), PLATE)
        disc('metal', u, 12, 82.8, 3.9, 1.2, 6, SILVER)
        for s in (-1, 1): tube('leather', [(u+s*2.6, 10, 83), (u+s*7, 6, 89), (u+s*13, 5, 85), (u+s*15.4, 5, 79)], 1.15, 4, BLACK, 2)
        with ext(e=.4): disc('smooth', u, 12, 84.6, 1.3, 2, 5, TEAL)
    # the centre: the scanned specimen, the aperture over it
    box('metal', 70, 94, 0, 2.4, 4.6, 80, SHADE, .6); box('metal', 71, 93, 0, 10, 4.6, 18, PLATE, .6); box('metal', 71, 93, 0, 12, 71, 80, PLATE, .6); collar(82, 13, 4.6, 16.4, 10.6); tank(82, 13, 21.8, 66, 9, pod)
    for j in range(3): gauge(77+j*5, 10.4, 21.6, 1.9, .3+j*.22, 5)
    box('metal', 76, 88, 9, 17, 71, 76.5, PLATE, .6); box('metal', 79, 85, 2, 12, 74, 86, PLATE, .5)
    iris(82, 13, 85, 10.4)
    for s in (-1, 1):
        x = 82+s*11.6
        for j, col in enumerate((SILVER, SHADE)):  # coolant mains up the joints
            a = x+s*j*1.9; bar('metal', (a, 12.6-j, 4.6), (a, 12.6-j, 77), .9, col, 6)
        for z in (19, 33, 58, 73): box('metal', min(x-s*1.2, x+s*3.2), max(x-s*1.2, x+s*3.2), 10.4, 14.2, z, z+1.8, PALE, 0)
        tube('metal', [(82+s*9.6, 11, 87), (82+s*15, 8, 89), (82+s*19, 5, 85), (82+s*21, 4, 79)], 1.2, 5, SILVER, 2)
    for u in (4.6, 159.4):  # coolant bottles at the ends
        lathe('metal', [(4, 0), (4, 41), (1.4, 44), (1.4, 47), (2.2, 47.6), (2.2, 49)], 7, (u, 9, 4.6), SILVER)
        for z in (12, 34): disc('metal', u, 9, z, 4.35, 2, 7, SHADE)
        pill(u, 12.9, 24, .7, 14, MARK, .3)
        tube('metal', [(u, 9, 53), (u, 8, 62), (u+(3 if u < 82 else -3), 6, 68), (u+(9 if u < 82 else -9), 6, 74)], .75, 4, BLACK, 2)
    studs((37.6, 67.4, 96.6, 126.4), (33, 68), 11)

def bank_far():  # the same from across the hall: three lit tanks with their shapes, two screens, the ring
    box('metal', 0, 164, 0, 20, 0, 4.6, BLACK, 0)
    for u0, k in ((36, 0), (95, 1)):
        box('metal', u0, u0+33, 0, 11, 4.6, 77, PLATE, 0); box('metal', u0, u0+33, 0, 12, 74, 77, SILVER, 0)
        m = u0+16.5; box('metal', m-13.3, m+13.3, 10, 11.8, 43.2, 67.8, SILVER, 0); quad('screen', [(m-11.5, 12, 45), (m+11.5, 12, 45), (m+11.5, 12, 66), (m-11.5, 12, 66)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), TEAL)
        box('metal', m-14.5, m+14.5, 10, 17, 36.6, 39, SILVER, 0); box('metal', u0+2, u0+31, 10, 12.6, 20, 33.6, SILVER, 0)
        with ext(e=.17): box('smooth', u0+3.6, u0+29.4, 10.8, 12.4, 7.6, 16, LIQUID, 0)
    box('metal', 70, 94, 0, 2.4, 4.6, 80, SHADE, 0); box('metal', 71, 93, 0, 12, 71, 80, PLATE, 0)
    for u, v, z0, z1, r in ((22, 12, 23.6, 70, 10.4), (142, 12, 23.6, 70, 10.4), (82, 13, 21.8, 66, 9)):
        shell(u, v, z0, z1, r, 5); pill(u, v, z0+1, r*.66, .6, TEAL, .3); disc('metal', u, v, z0-2.2, r+1.3, 5.6, 6, SILVER); disc('metal', u, v, z1+2.2, r+1.3, 5.6, 6, SILVER); box('metal', u-r-1.5, u+r+1.5, 0, v, 4.6, z0-5, PLATE, 0)
        for s in (-1, 1): box('metal', u+s*r*.8-.5, u+s*r*.8+.5, v+r*.6-.5, v+r*.6+.5, z0, z1, SILVER, 0)
    for u in (22, 142):
        lathe('metal', [(11.3, 0), (8, 5.6), (2.6, 9)], 6, (u, 12, 74.8), PLATE); box('smooth', u-6.5, u+7.5, 22, 23.4, 8, 10.6, TEAL, 0)
    P = [(q[0], 13.6, q[1]) for q in (spine_at(22, 47.6, i/8) for i in range(9))]
    sweep('smooth', P, circ(1, 4), None, HORN, rad=[.8]*9)
    for i in range(8):  # its vertebrae and ribs
        a, b = np.array(P[i]), np.array(P[i+1]); vert(tuple(a+(b-a)*.2), tuple(a+(b-a)*.72), 2.4-.14*i, 2-.12*i, HORN, 4)
        if i < 4:
            for side in (-1, 1): sweep('smooth', [tuple(a), tuple(a+(side*5.6, .6, .2)), tuple(a+(side*5.2, 1, -3.4))], circ(1, 3), None, HORN, rad=[.8, .65, .2], caps=False)
    sweep('smooth', [(P[0][0]+1, 13.6, P[0][2]), (P[0][0]-2.4, 13.6, P[0][2]+3.2), (P[0][0]-7, 13.6, P[0][2]+.4)], circ(1, 6), None, HORN, rad=[1.6, 2.8, .4])
    lathe('smooth', [(.5, -12), (5, -6), (6.2, -1), (5, 5), (1, 11)], 5, (82, 14, 44), FLESH); box('leather', 81.6, 82.4, 13.6, 14.4, 54, 66, BLACK, 0)
    J = [(147.6, 12, 67), (138.4, 13, 59), (147, 14, 50), (138.2, 14.5, 43), (143.6, 15, 37)]
    for i, (a, b) in enumerate(zip(J, J[1:])): sweep('smooth', [a, tuple((np.array(a)+b)/2), b], circ(1, 4), None, HORN, rad=[1, 2-.22*i, .9], caps=False)
    for p in J[1:4]: lathe('smooth', [(.4, -1.8), (1.8, 0), (.4, 1.8)], 4, p, FLESH)
    for dx in (-4.4, .4, 4.6): sweep('smooth', [(143, 13, 37), (143+dx, 14, 33), (143+dx*.5, 14, 28)], circ(1, 4), None, FLESH, rad=[1, .7, .1])
    disc('metal', 82, 12, 85, 11.6, 3, 10, SILVER, 'v'); disc('metal', 82, 13.6, 85, 9, 1.6, 8, SHADE, 'v')
    with ext(e=.34): disc('smooth', 82, 14.6, 85, 3, 1, 5, MARK, 'v')
    for u in (4.6, 159.4): disc('metal', u, 9, 28, 4, 47, 5, SILVER)

def oval(a, ru, rz, u=16, z=12.4): return (u+ru*math.cos(a), z+rz*math.sin(a))
def scanner():  # a room's specimen scanner, 32 x 10 x 24: a round lens, a specimen in a glass tube each side, fine keys, an antenna fork
    box('metal', 0, 32, 0, 9.6, 0, 1.6, BLACK, .3); box('metal', .8, 31.2, .4, 3.2, 1.6, 18, PLATE, .8); box('metal', 8, 24, 3.2, 5.2, 1.6, 18, PLATE, 0); box('metal', .5, 31.5, .2, 6, 18, 19.4, SILVER, .4)
    N = 20; A = [2*math.pi*i/N for i in range(N+1)]
    quad('screen', [(9.4, 5.5, 7.8), (22.6, 5.5, 7.8), (22.6, 5.5, 17), (9.4, 5.5, 17)], ((1, 0), (2, 0), (2, 1), (1, 1)), TEAL)
    def sq(a): c, s = math.cos(a), math.sin(a); k = max(abs(c), abs(s)); return (16+7.8*c/k, 12.4+5.4*s/k)
    ring('metal', [sq(a) for a in A], [oval(a, 6, 4.3) for a in A], 5, 6.2, SHADE)
    sweep('metal', [(oval(a, 6.3, 4.6)[0], 6.6, oval(a, 6.3, 4.6)[1]) for a in A[:-1]], circ(.85, 6), (0, 1, 0), SILVER, closed=True)
    for a in (.62, 2.52, 3.76, 5.66): x, z = oval(a, 7.1, 5.3); lathe('metal', [(.55, 0), (.3, .5)], 6, (x, 6.2, z), PALE, 'v')
    with at(tr(16, 8, 3.5), rot('x', -.55)):  # the keys, two fine rows
        box('metal', -7.4, 7.4, -1.6, 1.8, -.8, .2, SILVER, .2)
        for i in range(8):
            for j in range(2): box('smooth', -6.9+i*1.76, -5.6+i*1.76, -1.15+j*1.45, -.1+j*1.45, .2, .6, TEAL if (i+j*4) % 7 == 3 else PALE, 0)
    for u, k in ((4.6, 0), (27.4, 1)):
        for z0, p in ((1.6, [(3, 0), (3, 1.4), (2.6, 2.2)]), (15.4, [(2.6, 0), (3, .8), (3, 2), (1.6, 2.8)])): lathe('metal', p, 7, (u, 6.6, z0), SILVER)
        shell(u, 6.6, 3.8, 15.4, 2.3, 6, .35)
        if k:  # a curled grub in one, a budding stalk in the other
            P = [(u+1.1*math.sin(i*.62), 7.4, 12.8-i*.86) for i in range(9)]
            sweep('smooth', P, circ(1, 6), None, '#6f8a6a', rad=[.5, 1, .75, 1.1, .8, 1, .65, .6, .2])
        else:
            tube('smooth', [(u-.3, 7.4, 4), (u+.6, 7.4, 6.4), (u-.5, 7.4, 8.8), (u+.1, 7.4, 10.4)], .36, 4, '#6f8a6a', 3)
            lathe('smooth', [(.25, 0), (1.15, 1), (1.05, 2), (.15, 3.3)], 8, (u+.1, 7.4, 10), '#6f8a6a')
            for d, h in ((-1.2, 6.2), (1.2, 8.2)): lathe('smooth', [(.15, 0), (.6, .6), (.1, 1.3)], 6, (u+d, 7.4, h), '#6f8a6a')
            pill(u+.1, 8.5, 11.6, .3, .9, HOT, .35)
        for d in (40, 140):
            t = math.radians(d); bar('metal', (u+2.5*math.cos(t), 6.6+2.5*math.sin(t), 3.6), (u+2.5*math.cos(t), 6.6+2.5*math.sin(t), 15.6), .22, PALE, 5)
    bar('metal', (16, 3.5, 19), (16, 3.5, 21), .7, SILVER, 6); box('metal', 12.6, 19.4, 3, 4, 20.6, 21.4, SILVER, .2)
    for u, h in ((12.9, 23.2), (16, 22.2), (19.1, 23.2)): bar('metal', (u, 3.5, 21.2), (u, 3.5, h), .3, PALE, 5); pill(u, 3.5, h, .45, .6, HOT, .35)

def scanner_far():
    box('metal', 0, 32, 0, 9.6, 0, 1.6, BLACK, 0); box('metal', .8, 31.2, .4, 5.2, 1.6, 18, PLATE, 0); box('metal', .5, 31.5, .2, 6, 18, 19.4, SILVER, 0)
    quad('screen', [(11, 5.6, 8.8), (21, 5.6, 8.8), (21, 5.6, 16), (11, 5.6, 16)], ((1, 0), (2, 0), (2, 1), (1, 1)), TEAL)
    A = [2*math.pi*i/10 for i in range(11)]
    sweep('metal', [(oval(a, 6.6, 4.8)[0], 6.2, oval(a, 6.6, 4.8)[1]) for a in A[:-1]], circ(1, 4), (0, 1, 0), SILVER, closed=True)
    for u in (4.6, 27.4):
        for z in (2.7, 16.6): box('metal', u-2.8, u+2.8, 5, 9.4, z-1.1, z+1.1, SILVER, 0)
        with ext(e=.2): box('smooth', u-2, u+2, 5.2, 7, 3.8, 15.5, LIQUID, 0)
        box('smooth', u-.8, u+.8, 7, 8.2, 5, 12.8, '#6f8a6a', 0)
    box('metal', 8.6, 23.4, 6, 9, 2.4, 3.8, SILVER, 0)
    for u, h in ((12.9, 23.4), (19.1, 23.4)): box('metal', u-.4, u+.4, 3, 4, 19.4, h, PALE, 0)

def dispenser():  # the sterile dispenser, 32 x 16 x 36: a lit niche and its cup, a rack of vials, a condenser coil
    box('metal', 0, 32, 0, 15, 0, 2, BLACK, .3); box('metal', 1, 19.4, 0, 12, 2, 32, PALE, 1.2); box('metal', 19.4, 31, 0, 5, 2, 30, PLATE, .6); box('metal', .6, 19.8, 0, 12.8, 32, 33.6, SILVER, .5)
    box('metal', 3, 17, 11.6, 12.4, 9.4, 24, SHADE, 0)  # the niche
    ring('metal', [(2.2, 8.4), (17.8, 8.4), (17.8, 25), (2.2, 25), (2.2, 8.4)], [(4, 10.4), (16, 10.4), (16, 23), (4, 23), (4, 10.4)], 11.8, 15, SILVER)
    with ext(e=.3): box('smooth', 4.4, 15.6, 12.4, 14, 21.8, 22.8, COLD, 0)
    with ext(e=.12): box('smooth', 4.2, 15.8, 12.4, 12.5, 10.8, 20.4, LIQUID, 0)
    lathe('metal', [(1.6, 0), (1.6, 1.4), (.8, 2.4), (.6, 3.6)], 6, (10, 14.2, 18.2), SILVER)
    # the cup: a wall with its thickness, a lip, the draught in it
    lathe('smooth', [(1, 0), (1.2, .25), (1.65, 4.4), (1.57, 4.7), (1.35, 4.7), (1, 1), (.12, .9)], 8, (10, 14.2, 10.9), PALE)
    with ext(e=.45): disc('smooth', 10, 14.2, 14.3, 1.34, .4, 8, HOT)
    box('metal', 4, 16, 12, 15.8, 9.6, 10.9, SILVER, .3)
    for j in range(4): box('metal', 5.2+j*2.6, 6.4+j*2.6, 12.2, 15.4, 10.8, 11.05, BLACK, 0)
    screen(4.6, 15.4, 26.8, 30.2, 12.4, 1)
    for j in range(3):  # round knobs, a mark on each
        u = 4.6+j*3.6; lathe('metal', [(1.25, 0), (1.25, .5), (.95, .6), (.95, 1.4), (.6, 1.75)], 6, (u, 11.8, 5.4), (SILVER, PALE, SILVER)[j], 'v')
        box('smooth', u-.16, u+.16, 13.3, 13.75, 5.6, 6.5, BLACK, 0)
    pill(15.4, 12.4, 5.4, .7, .9, TEAL, .4, 6)
    for z in (6, 26.4): box('metal', 19.8, 30.8, 5, 12.6, z, z+1.3, SILVER, .3)  # the coil's shelves
    disc('metal', 25.3, 8.8, 16.9, 1.2, 19.4, 5, SILVER)
    for z in (7.6, 25.4): disc('metal', 25.3, 8.8, z, 2, .9, 5, SHADE)
    N = 45  # the condenser: one round tube wound four turns and a half
    tube('metal', [(25.3+3.5*math.cos(i*math.pi/5), 8.8+3*math.sin(i*math.pi/5), 8.3+i*16.4/N) for i in range(N+1)], .72, 6, PALE, smooth=False)
    for u in (20.6, 30): bar('metal', (u, 11.6, 7), (u, 11.6, 27), .35, SILVER, 5)
    for j in range(4):  # the vials above: round glass, round caps
        u = 21.2+j*2.75; h = 2.8+(j % 2)*.6; lathe('metal', [(1.05, 0), (1.05, .7)], 5, (u, 9.4, 27.7), SILVER)
        with ext(e=(.3, .4, .15, .4)[j]): lathe('smooth', [(.55, 0), (.9, .4), (.9, h)], 5, (u, 9.4, 28.3), (TEAL, LIQUID, HOT, MARK)[j])
        lathe('metal', [(1.05, 0), (1.05, .7), (.3, 1.3)], 5, (u, 9.4, 28.3+h), SHADE)
    tube('leather', [(18, 4, 33), (21.5, 4, 35.2), (25.3, 6, 34.4), (25.3, 8.8, 27.4)], .65, 5, BLACK, 2)

def dispenser_far():
    box('metal', 0, 32, 0, 15, 0, 2, BLACK, 0); box('metal', 1, 19.4, 0, 12, 2, 32, PALE, 2.4); box('metal', 19.4, 31, 0, 6, 2, 30, PLATE, 0); box('metal', .6, 19.8, 0, 12.8, 32, 33.6, SILVER, 0)
    box('metal', 2.2, 17.8, 12, 13, 8.4, 25, SILVER, 0); box('metal', 4, 16, 13, 13.5, 10.4, 23, SHADE, 0)
    with ext(e=.3): box('smooth', 4.4, 15.6, 13.5, 14.2, 21.6, 22.8, COLD, 0)
    with ext(e=.12): box('smooth', 4.4, 15.6, 13.5, 13.9, 11, 20.4, LIQUID, 0)
    box('smooth', 8.4, 11.6, 13.9, 15, 10.8, 14.6, PALE, 0); quad('screen', [(4.6, 13, 26.8), (15.4, 13, 26.8), (15.4, 13, 30.2), (4.6, 13, 30.2)], ((1, 0), (2, 0), (2, 1), (1, 1)), TEAL)
    for z in (6, 27): box('metal', 20, 30.4, 6, 11.6, z, z+1.2, SILVER, 0)
    box('metal', 24.2, 26.4, 7.8, 9.8, 7.2, 27, SHADE, 0)  # the coil, coarser
    tube('metal', [(25.3+3.5*math.cos(i*math.pi/3), 8.8+2.6*math.sin(i*math.pi/3), 8.3+i*16.4/18) for i in range(19)], .9, 3, PALE, smooth=False)
    for j in range(4):
        with ext(e=.3): box('smooth', 20.4+j*2.8, 21.8+j*2.8, 8.7, 10.1, 28.2, 32+(j % 2), (TEAL, LIQUID, TEAL, MARK)[j], 0)

WALL, DEEP, CAP = '#5c6c70', '#38474b', '#8a9a9c'
def keep(k):  # the archive-fortress's skyline, at a fifth of its size as the hive's towers (furniture.py tower); seen from above
    with at(np.diag([.2, .2, .2, 1.])): keep_(k)
def band(r, z, h=12, col=CAP, seg=7, c=(0, 0)): lathe('stone', [(r*.94, 0), (r, h*.3), (r, h*.7), (r*.94, h)], seg, (*c, z), col)
def lamps(r, z, n=8, h=16, c=(0, 0), a0=0):  # slit windows round a drum
    for j in range(n):
        if R.random() < .7:
            a = a0+2*math.pi*j/n
            with at(tr(c[0], c[1], z), rot('z', a)), ext(e=.26): quad('smooth', [(-5, r, 0), (5, r, 0), (5, r, h), (-5, r, h)], col=TEAL)
def halo(r, z, col=TEAL, seg=12):  # a containment field's ring, on its struts
    with ext(e=.22): sweep('smooth', [(r*math.cos(2*math.pi*i/seg), r*math.sin(2*math.pi*i/seg), z) for i in range(seg)], circ(5, 4), (0, 0, 1), col, closed=True)
    for j in range(3):
        a = 2*math.pi*j/3+.4
        sweep('stone', [(0, 0, z-34), (r*math.cos(a), r*math.sin(a), z)], circ(5, 4), None, CAP)
def silo(u, v, r, h, z0=0, seg=9):
    lathe('stone', [(r*1.12, 0), (r, 40), (r, h-30), (r*1.08, h-22), (r*1.08, h-8), (r*.66, h+22), (r*.2, h+34)], seg, (u, v, z0), WALL)
    band(r*1.1, z0+h*.45, 16, DEEP, seg, (u, v))
    for f in (.2, .34, .6, .76): lamps(r+1.5, z0+h*f, 6, 18, (u, v), R.random())
def keep_(k):
    if k == 0:  # containment silos: a great one, two lesser at its flanks
        box('stone', -54, 54, -46, 46, 0, 240, DEEP, 0); box('stone', -55, 55, -48, 48, 226, 244, CAP, 0)
        for x in (-30, 0, 30):
            with ext(e=.24): quad('smooth', [(x-7, 47, 80), (x+7, 47, 80), (x+7, 47, 190), (x-7, 47, 190)], col=TEAL)
        silo(0, -4, 44, 860, 240, 7); silo(-34, 24, 19, 540, 240, 4); silo(34, 24, 19, 420, 240, 4)
        with at(tr(0, -4, 0)): halo(70, 930)
        box('stone', -5, 5, -9, 1, 1120, 1188, CAP, 0)
        with ext(e=.34): box('smooth', -6, 6, -10, 2, 1184, 1196, HOT, 0)
    elif k == 1:  # a ribbed spire tapering on a curve, field rings held about it
        lathe('stone', [(52, 0), (47, 160), (41, 400), (35, 620), (27, 820), (17, 980), (8, 1100), (.8, 1190)], 6, (0, 0, 0), WALL)
        for j in range(5):
            a = 2*math.pi*j/5
            sweep('stone', [(q*math.cos(a), q*math.sin(a), z) for q, z in ((52, 0), (48, 200), (42, 440), (35, 660), (21, 920))], [(-5, -5), (5, -5), (5, 5), (-5, 5)], None, DEEP, rad=[1.1, 1, .95, .85, .5])
        for z, r in ((300, 50), (560, 43), (800, 34)): band(r, z, 22, CAP, 6)
        halo(74, 700); halo(56, 900)
        for z, r in ((90, 50), (240, 45), (420, 41), (640, 35)): lamps(r, z, 7, 26, a0=R.random())
        with ext(e=.36): lathe('smooth', [(1, 0), (11, 18), (1, 36)], 6, (0, 0, 1170), HOT)
    else:  # the listening array: a mast, two great dishes, forks at its head
        box('stone', -40, 40, -34, 34, 0, 340, DEEP, 0); box('stone', -44, 44, -38, 38, 322, 344, CAP, 0)
        lathe('stone', [(22, 0), (13, 640)], 5, (0, 0, 340), WALL)
        for z, a, r in ((600, .55, 76), (840, -.6, 58)):
            with at(tr(0, 0, z), rot('z', a)):
                box('stone', -7, 7, 0, 34, -7, 7, DEEP, 0)
                with at(tr(0, 34, 0), rot('x', 1.15)):
                    lathe('stone', [(r*.16, -6), (r, 20), (r*.93, 21), (r*.55, 7), (r*.1, 2)], 5, (0, 0, 0), '#6f8688')
                    sweep('stone', [(r*.965*math.cos(math.pi*i/4), r*.965*math.sin(math.pi*i/4), 22) for i in range(8)], circ(4.5, 3), (0, 0, 1), '#e2eef0', closed=True)
                    for j in range(3):
                        b = 2*math.pi*j/3+math.pi/2; sweep('stone', [(r*.93*math.cos(b), r*.93*math.sin(b), 22), (0, 0, r*.72)], circ(2.6, 3), None, DEEP, caps=False)
                    lathe('metal', [(3, 0), (9, 12)], 4, (0, 0, r*.72-4), SILVER)
                    with ext(e=.3): box('smooth', -4, 4, -4, 4, r*.72+8, r*.72+15, TEAL, 0)
        box('metal', -36, 36, -5, 5, 966, 984, SILVER, 0)
        for u, h in ((-30, 1130), (0, 1188), (30, 1090)):
            box('metal', u-4, u+4, -4, 4, 978, h, SILVER, 0)
            with ext(e=.3): box('smooth', u-6, u+6, -6, 6, h-2, h+9, TEAL, 0)
        for z in (190,):
            for x in (-18, 18):
                with ext(e=.24): quad('smooth', [(x-8, 35, z), (x+8, 35, z), (x+8, 35, z+46), (x-8, 35, z+46)], col=TEAL)

MODELS = {  # build.py's
    'COGITATOR xenos': (bank, (5250, 1800), (0, 164, 0, 24, 0, 98)), 'roomcog xenos': (scanner, (1900, 320), (0, 32, 0, 10, 0, 24)), 'RECAFF xenos': (dispenser, (2300, 450), (0, 32, 0, 16, 0, 36)),
    'TOWER_0 xenos': (lambda: keep(0), (900,), None), 'TOWER_1 xenos': (lambda: keep(1), (900,), None), 'TOWER_2 xenos': (lambda: keep(2), (500,), None),
}
FAR = {'COGITATOR xenos': bank_far, 'roomcog xenos': scanner_far, 'RECAFF xenos': dispenser_far}
