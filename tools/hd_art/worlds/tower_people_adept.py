# Arcane Tower's adept: an owl-like wisp familiar, layered feathers, eyes with a storm in them, ear tufts, an orange beak, a wisp for a tail. Its rank shows in ornament.
from kit import *
from tower_people_parts import *
from figures import RO, MA, TR, SA

TEAL, DEEP, SEA, PALE, BEAK = '#2a948a', '#1f7a76', '#38a89a', '#a8e4d4', '#f09428'
PLUME = (TEAL, '#278c83', TEAL, '#2e9d91')  # one teal, a shade apart
BODY, HEAD = ((0, .3, 13.8), (5.4, 4.6, 6.4)), ((0, .1, 21.4), (5.7, 4.8, 5.0))  # middle and radii, Blender's axes

def leaf(b, d, n, L, w, col, two=False):  # one feather with a round tip: its root at b, lying along d, its face toward n; two: seen from under too
    b, d, n = (np.array(x, float) for x in (b, d, n)); d /= np.linalg.norm(d); n = n-d*n.dot(d); n /= np.linalg.norm(n); s = np.cross(n, d); L *= R.uniform(.84, 1.18); d = d+s*R.uniform(-.15, .15); d /= np.linalg.norm(d); s = np.cross(n, d)
    q = lambda l, a, h=0.: b+d*L*l+s*w*a+n*w*h
    V = [b, q(.42, .5), q(.82, .38, .03), q(1, 0, .08), q(.82, -.38, .03), q(.42, -.5), q(.55, 0, .16)]
    F = [(0, 6, 1), (1, 6, 2), (2, 6, 3), (3, 6, 4), (4, 6, 5), (5, 6, 0)]
    if two: V += [v-n*.06 for v in V[:6]]; F += [(7, 8, 9), (7, 9, 10), (7, 10, 11), (7, 11, 12)]
    add('cloth', V, F, np.zeros((sum(map(len, F)), 2)), col, .05)

def on(E, a, e, up=0.):  # a point of the egg E at azimuth a (0: the front) and height e: where, its normal, the way down it
    c, r = (np.array(x, float) for x in E); q = np.array((math.sin(a)*math.cos(e), -math.cos(a)*math.cos(e), math.sin(e))); n = q/r; n /= np.linalg.norm(n); d = np.array((0, 0, -1.))+n*n[2]
    return c+q*r+n*up, n, d/(np.linalg.norm(d)+1e-6)

def coat(E, rows, L, w, cols, skip=lambda a, e: False, lift=.12):  # rows from the top, each tip lying over the roots of the row below
    for i, (e, k) in enumerate(rows):
        for j in range(k):
            a = -math.pi+2*math.pi*(j+.5*(i % 2))/k+R.uniform(-.25, .25)/k
            if skip(a, e): continue
            p, n, d = on(E, a, e+R.uniform(-.035, .035), lift); leaf(p, d+n*.17, n, L, w, cols[(i+j//3) % len(cols)])

def egg(E, ratio, h=.36):
    c, r = E; sdf('cloth', lambda X: ell(X, c, r), tuple(np.subtract(c, r)-.8), tuple(np.add(c, r)+.8), h, TEAL, ratio=ratio)

def ramp(x, a, b): return np.clip((x-a)/(b-a), 0, 1)

def front_v(E, u, z):  # where the egg's front stands, in v
    (cu, cy, cz), (a, b, c) = E; return -(cy-b*math.sqrt(max(0, 1-((u-cu)/a)**2-((z-cz)/c)**2)))

def face():
    egg(HEAD, .07)
    coat(HEAD, [(1.34, 6), (1.04, 12), (.72, 17), (.4, 20), (.08, 20), (-.24, 20), (-.54, 17)], 2.2, 2.0, PLUME, lambda a, e: abs(a) < 1.2 and e < .7)
    for s in (-1, 1):
        u, z = s*2.35, 21.5; v = front_v(HEAD, u, z)-.55
        for k in range(17):  # the pale disc: feathers standing out round the eye
            a = 2*math.pi*k/17; d = (math.cos(a), 0, math.sin(a))
            if s*d[0] < -.75: continue
            leaf((u+1.45*d[0], -(v+.35), z+1.45*d[2]), (d[0], .25, d[2]), (0, -1, 0), 1.8 if d[2] < .3 else 2.1, 1.0, PALE if k % 2 else '#d4f4e8')
        with ext(e=STORM): ball((u, v, z), 1.72, '#ffffff', 'smooth', 14, 9)
        loop([(u+1.8*math.cos(a), v+.75, z+1.8*math.sin(a)) for a in np.linspace(0, 2*math.pi, 15)], .27, '#123c40', 'smooth', 5, 1)
        ball((u*.93, v+1.65, z-.1), .58, '#0c1a20', seg=9, k=6); ball((u*.93-.3, v+2.15, z+.25), .17, '#ffffff', seg=6, k=4)
        loop([(u-s*1.7, v+.9, z+1.0), (u-s*.3, v+1.45, z+1.85), (u+s*1.5, v+1.0, z+1.5)], .3, DEEP, 'cloth', 5, 4)  # the lid
        for k, (du, L, col) in enumerate(((0, 4.6, TEAL), (.8, 3.8, DEEP), (-.8, 3.4, SEA))):  # ear tufts
            b = (s*(3.3+du), -.5+.3*k, 25.0-abs(du)*.4); d = (s*(.55+du*.25), .05, 1); leaf(b, d, (0, -1, 0), L, 1.5, col, True)
            if not k:
                with ext(tint=TR): leaf(np.add(b, np.multiply(d, 2.6)), d, (0, -1, 0), 2.7, .85, '#ffffff', True)
    v = front_v(HEAD, 0, 20.2)
    P = [(0, v-.3, 20.9), (0, v+.75, 20.5), (0, v+1.15, 19.7), (0, v+.9, 18.95)]; sweep('smooth', cat(P, 3), circ(.85, 7), None, BEAK, rad=[1-.93*(i/9)**1.5 for i in range(len(cat(P, 3)))])
    with ext(rank=2):  # on its brow: a silver star
        with at(tr(0, front_v(HEAD, 0, 24.4)+.5, 24.4)): star(1.05, .3, BRIGHT, 'smooth')
    with ext(rank=3):  # and a circlet with a stone
        sweep('metal', [(5.3*math.sin(a), 4.5*math.cos(a)-.1, 23.9+.45*max(0, math.cos(a))) for a in np.linspace(0, 2*math.pi, 29)[:-1]], circ(.3, 4), None, GOLDEN, closed=True)
        with ext(e=.45): lathe('smooth', [(.02, -.9), (.6, 0), (.02, 1.2)], 6, (0, front_v(HEAD, 0, 25.6)+.45, 25.9), '#ffd870', jit=0)

def wing(s):
    for row, (n, L, w, out, z0, col) in enumerate(((7, 7.2, 1.7, 0, 16.0, DEEP), (6, 4.8, 1.8, .4, 16.6, TEAL), (5, 3.0, 1.8, .75, 17.3, SEA))):
        for k in range(n):
            t = k/(n-1); b = (s*(4.7+out+.5*math.sin(t*math.pi)), -1.6+3.6*t, z0+.5-1.3*t); d = (s*(.34-.1*row), .1+.4*t, -1)
            leaf(b, d, (s, -.15, .25), L*(.8+.3*t), w*1.2, col, True)
    with ext(tint=RO):
        for k in range(5): t = k/4; leaf((s*(4.6+.9), -1.5+3.2*t, 18.0-.4*t), (s*.55, .12, -1), (s, 0, .45), 2.6, 1.9, '#ffffff', True)

def adept():
    egg(BODY, .065)
    coat(BODY, [(.62, 15), (.36, 18), (.1, 19), (-.16, 19), (-.42, 18), (-.68, 16), (-.94, 12), (-1.2, 8)], 2.7, 2.3, PLUME, lambda a, e: abs(a) < .7)
    for i, (e, k) in enumerate(((.28, 7), (.09, 8), (-.1, 7), (-.29, 8), (-.48, 7), (-.67, 6), (-.86, 5), (-1.05, 4))):  # the pale breast, small and close
        for j in range(k):
            p, n, d = on(BODY, (j-(k-1)/2)*.23*(1+.25*(i > 5)), e, .2); leaf(p, d+n*.14, n, 1.75, 1.65, PALE if (i+j//2) % 2 else '#c4eee0')
    for tint, e, k, L in ((RO, .72, 17, 3.2), (MA, .5, 19, 2.5)):  # the capelet, in the livery
        with ext(tint=tint): coat(BODY, [(e, k)], L, 1.75, ('#ffffff',), lift=.55 if tint == RO else .35)
    with ext(tint=SA):  # a ribbon under the chin, its two ends
        loop([(4.45*math.sin(a), 3.9*math.cos(a)-.3, 17.3-.7*max(0, math.cos(a))) for a in np.linspace(0, 2*math.pi, 21)], .36, '#ffffff', 'cloth', 4, 1)
        v = front_v(BODY, 0, 16.4)+1.2
        for s in (-1, 1):
            loop([(0, v, 16.5), (s*1.1, v+.3, 15.0), (s*1.5, v+.1, 12.8)], .34, '#ffffff', 'cloth', 4, 3)
            leaf((0, -v-.1, 16.5), (s, 0, .35), (0, -1, 0), 1.9, 1.2, '#ffffff')
    with ext(tint=TR): ball((0, front_v(BODY, 0, 16.4)+1.55, 16.5), .65, '#ffffff', 'metal', 8, 6)
    with ext(part=(1, 0, 0, 0)): face()
    for s in (-1, 1):
        with ext(part=(0, .5, 0, 0) if s < 0 else (0, 0, .5, 0)): wing(s)
    for k in range(7):  # the tail's own feathers
        t = (k-3)/3; leaf((t*2.4, 3.2, 10.6), (t*.5, .75, -1), (0, 1, .5), 5.6-1.6*abs(t), 2.0, DEEP if k % 2 else TEAL, True)
    for ph, r0, col, e in ((0, 2.5, TEAL, .2), (2.1, 1.3, SEA, .35), (4.2, .9, PALE, .5)):  # the wisp it rides on: three strands winding to the floor
        P = [(1.9*math.sin(ph+t*5.2)*math.sin(t*math.pi*.9), .2+1.6*math.cos(ph+t*5.2)*math.sin(t*math.pi*.9), 9.4-9.25*t) for t in np.linspace(0, 1, 9)]
        with ext(e=e): Q = cat(P, 2); sweep('smooth', Q, circ(r0, 6), None, col, rad=[max(.06, (1-i/(len(Q)-1))**1.3) for i in range(len(Q))])
    with ext(rank=2), at(tr(0, -(BODY[0][1]+BODY[1][1])-.95, 15.2), rot('z', math.pi)): star(1.5, .35, BRIGHT, 'smooth')
    with ext(rank=3), at(tr(0, -(BODY[0][1]+BODY[1][1])-.75, 15.2), rot('z', math.pi)):
        sweep('metal', [(2.2*math.cos(a), .1, 2.2*math.sin(a)) for a in np.linspace(math.pi*.7, math.pi*2.3, 20)], circ(.27, 5), None, GOLDEN, rad=[.3+math.sin(math.pi*i/19) for i in range(20)])
        with ext(e=.45):
            for u, z in ((-3.2, 3.4), (3.0, 2.2), (.4, -4.2)):
                with at(tr(u, .1-.09*u*u, z)): star(.6, .25, '#ffd870', 'smooth')
