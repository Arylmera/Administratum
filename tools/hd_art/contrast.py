# Ordo Hereticus's own pieces, original designs: the judgement engine, its confession-recorder, its cauldron and the
# beacon-pyres beyond its glass. Each stands in the box of the piece it takes the place of (ui/hd/look.js `models`).
from kit import *
from furniture import BRASS, GOLD, IRON, STEEL, BONE, RED, DARK, INK, GREEN, PAPER, WAX
BLACK, PITCH, ASH, CHAR, LOG = '#4a4a52', '#2e2e34', '#5a5658', '#2a1d18', '#5c3a24'
FIRE, COAL = '#ff8a2a', '#e8451a'

def bare(wall=True):  # drops the faces nothing can ever show: buried in another solid, flat on the floor or the wall
    b = CUR[0]; V = np.concatenate(b.v); U = np.concatenate(b.uv); ends = np.cumsum([len(v) for v in b.v]); own = [int(np.searchsorted(ends, f[0], 'right')) for f in b.f]
    faces = {}
    for f, i in zip(b.f, own): faces.setdefault(i, []).append(f)
    solid = []
    for i, F in faces.items():
        E = {}
        for f in F:
            for x, y in zip(f, f[1:]+f[:1]): k = tuple(sorted((tuple(np.round(V[x], 3)), tuple(np.round(V[y], 3))))); E[k] = E.get(k, 0)+1
        if all(n == 2 for n in E.values()):  # closed: it has an inside
            P = V[sorted({x for f in F for x in f})]; at_ = {x: j for j, x in enumerate(sorted({x for f in F for x in f}))}
            solid.append((i, P.min(0), P.max(0), BVHTree.FromPolygons([tuple(q) for q in P], [[at_[x] for x in f] for f in F])))
    ray = Vector((.5377, .6131, .5782)).normalized()
    def inside(tree, p):
        q = Vector(p); n = 0
        while True:
            hit = tree.ray_cast(q, ray)[0]
            if hit is None: return n % 2 == 1
            n += 1; q = hit+ray*1e-4
    F, M, UV, k = [], [], [], 0
    for f, m, i in zip(b.f, b.m, own):
        u = U[k:k+len(f)]; k += len(f); P = V[list(f)]; c = P.mean(0)
        N = sum(np.cross(P[j], P[(j+1) % len(P)]) for j in range(len(P))); N = N/(np.linalg.norm(N)+1e-12)
        if (N[2] < -.99 and P[:, 2].max() < .05) or (wall and N[1] > .99 and P[:, 1].min() > -.05): continue
        S = [c+(q-c)*.98+N*.03 for q in P]; S += [(S[j]+S[(j+1) % len(S)])/2 for j in range(len(S))]+[c+N*.03]
        if any(j != i and (np.min(S, 0) > lo).all() and (np.max(S, 0) < hi).all() and all(inside(t, q) for q in S) for j, lo, hi, t in solid): continue
        e = np.sort(np.ptp(b.v[i], axis=0))
        if LAYERS[m] == 'smooth' or (LAYERS[m] == 'metal' and (e[1] < 3.5 or e[2] < 8)): u = np.full_like(u, .02)  # too small for a grain: one spot of it, its corners welded
        F.append(f); M.append(m); UV.append(u)
    print('bare', len(b.f), '->', len(F), flush=True); b.f, b.m, b.uv = F, M, [np.concatenate(UV)]
def flames(u, v, z, k=1, e=.55):  # a tongue of the pyre, steady: a machine's glow, not a flickering one
    with ext(e=e): lathe('smooth', [(.45*k, 0), (.9*k, 1.3*k), (.45*k, 3*k), (.05*k, 5.2*k)], 4, (u, v, z), FIRE, jit=.25)
def taper(u, v, z, h, r=.65, lit=True):  # a thin candle
    lathe('smooth', [(r, 0), (r*.85, h)], 6, (u, v, z), WAX)
    if lit:
        with ext(e=1): lathe('smooth', [(.28, 0), (.45, .7), (.04, 2.1)], 5, (u, v, z+h+.15), '#ffc06a', jit=0)
def spike(u, v, z, h, r=.9, col=BLACK):  # an iron point on its collar
    lathe('metal', [(r*1.5, 0), (r*.55, 1.6), (r, h*.55), (.08, h)], 4, (u, v, z), col)
def link(a, b, r=.32, col=STEEL): tube('metal', [a, b], r, 4, col, smooth=False)
def bars(u0, u1, z0, z1, v, n, r=.6, col=BLACK):
    for j in range(n): u = u0+(u1-u0)*(j+.5)/n; box('metal', u-r, u+r, v-r, v+r, z0, z1, col, 0)
def nail(u, z, v): lathe('metal', [(.55, 0), (.4, .4), (.05, .7)], 4, (u, v, z), GOLD, 'v')
def stud(u, v, z, r, h, col, seg=6, mat='smooth', ax='v'): lathe(mat, [(r, -h/2), (r*.72, h/2)], seg, (u, v, z), col, ax)  # a boss, a seal
def skull_(u, v, z):  # a small one for a pan: its vault, its jaw, its sockets
    lathe('smooth', [(1.3, 0), (2.5, 1.5), (2.4, 3.1), (1.4, 4.3), (.2, 4.7)], 7, (u, v, z+1.2), BONE)
    box('smooth', u-1.5, u+1.5, v-.6, v+1.9, z, z+1.6, BONE, .3)
    for d in (-1, 1): stud(u+d*.95, v+2.3, z+3, .7, .6, INK)
def writ(u, z, v, w, h, wax=True):  # a parchment nailed at its head, its lines, its seal
    quad('parch', [(u-w/2, v+.5, z-h), (u+w/2, v+.25, z-h+.5), (u+w/2, v, z), (u-w/2, v, z)], ((.05, .05), (.45, .05), (.45, .45), (.05, .45)), PAPER, True)
    nail(u, z-.9, v+.1)
    if wax:
        stud(u+w*.12, v+.75, z-h+1, 1.05, .5, RED, 5)
        for s in (-.5, .6): box('cloth', u+w*.12+s-.35, u+w*.12+s+.35, v+.55, v+.8, z-h-1.8, z-h+1, RED, 0)
def pane(u0, u1, z0, z1, v, k=0): quad('screen', [(u0, v, z0), (u1, v, z0), (u1, v, z1), (u0, v, z1)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), GREEN)
def lancet(u0, u1, z0, z1, v, k=0, t=1.8, col=BRASS):  # a pane under a pointed head, in its frame
    m, w = (u0+u1)/2, u1-u0; h = w*.42
    inner = [(u0, z0), (u0, z1), (u0+w*.18, z1+h*.55), (m, z1+h), (u1-w*.18, z1+h*.55), (u1, z1), (u1, z0), (u0, z0)]
    outer = [(u0-t, z0-t), (u0-t, z1+.4), (u0+w*.13, z1+h*.55+t), (m, z1+h+t*1.4), (u1-w*.13, z1+h*.55+t), (u1+t, z1+.4), (u1+t, z0-t), (u0-t, z0-t)]
    ring('metal', outer, inner, v-.8, v+1.2, col)
    pane(u0, u1, z0, z1, v, k)
    prism('smooth', [(u0, z1), (u1, z1), (u1-w*.18, z1+h*.55), (m, z1+h), (u0+w*.18, z1+h*.55)], v-.6, v-.1, 0, PITCH)
def pan(u, v, z, r):  # a scale's pan: a shallow dish with a lip
    lathe('metal', [(.4, -1.6), (r*.55, -1.3), (r, .5), (r*1.06, .9), (r*.9, .9), (r*.5, -.3), (.2, -.5)], 8, (u, v, z), GOLD)
def hang(u, v, zt, zp, r):  # three chains from a hook to a pan's lip
    lathe('metal', [(.3, 0), (1, .9), (.3, 1.8)], 4, (u, v, zt-1.8), GOLD)
    for a in (-math.pi/2, math.pi/6, 5*math.pi/6): link((u, v, zt-1.2), (u+r*.96*math.cos(a), v+r*.96*math.sin(a), zp+.7), .3)
def scales():  # the great balance over the screen: the guilty side sinks
    tube('metal', [(82, 13, 84), (82, 18.4, 84)], 1.6, 8, BLACK, smooth=False)
    tube('metal', [(43, 18.4, 80.6), (62, 18.4, 83.2), (82, 18.4, 84), (102, 18.4, 85.2), (121, 18.4, 87.6)], 1.15, 6, GOLD, n=3)
    lathe('metal', [(3.4, 0), (3.6, .8), (2.6, 2), (.4, 2.6)], 7, (82, 19, 84), GOLD, 'v')
    stud(82, 21.9, 84, 1.3, .7, RED)
    for u, z in ((43, 80.6), (121, 87.6)): lathe('metal', [(.3, -1.6), (1.7, 0), (.3, 1.6)], 4, (u, 18.4, z), GOLD)
    hang(43, 18.2, 79.6, 56, 5.2); hang(121, 18.2, 86.6, 69, 5.2)
    pan(43, 18.2, 56, 5.2); pan(121, 18.2, 69, 5.2)
    skull_(43, 17.6, 55.4)
    for j, (du, dv, h) in enumerate(((-1.8, -.6, 0), (1.6, .8, 0), (0, -.2, 1.7))):  # the other holds a few writs, rolled
        stud(121+du*.6, 18.2+dv, 70+h, 1.05, 6.4-j, PAPER, 4, 'parch', 'u'); stud(121+du*.6, 18.2+dv, 70+h, 1.15, .9, RED, 4, 'smooth', 'u')
# (u, head, width, drop): beside each confessional's pane, and on the blank iron between it and its pier
WRITS = [(8.9, 59, 4.4, 24), (35.6, 51, 4.8, 22), (41.2, 49, 4.8, 26)]
WRITS += [(164-u, z, w, h) for u, z, w, h in WRITS]
def crest(u, v, z):  # an open book that burns, leaned out from the gable's peak
    box('metal', u-1.8, u+1.8, v-4, v+.6, z-3.6, z-1.6, GOLD, .3)
    with at(tr(u, v, z), rot('x', .85)):
        for s in (-1, 1):
            with at(rot('y', -s*.26)):
                a, b = sorted((s*.2, s*10.4)); box('leather', a, b, -4.2, 4.2, -.6, .4, RED, 0)
                a, b = sorted((s*.5, s*9.6)); box('parch', a, b, -3.6, 3.6, .4, 1.5, PAPER, 0)
                for j in range(3):
                    a, b = sorted((s*1.8, s*(8.4-(j == 2)*3))); box('smooth', a, b, -1.8+j*1.8, -1.2+j*1.8, 1.5, 1.8, INK, 0)
    for du, k in ((0, 1.25), (-3, .85), (3.1, .95), (-6.2, .55), (6.3, .65)): flames(u+du, v-3.4, z+1.6+abs(du)*.22, k)
def engine():  # 164 x 24 x 98: a high tribunal between two confessionals, the balance over it, the pyre under it
    box('stone', 0, 164, 0, 22, 0, 2.4, '#8a8480', .5); box('metal', 1, 163, 0, 21, 2.4, 4, BLACK, .4)
    for u in range(4, 164, 12): box('smooth', u-1.2, u+1.2, 20.9, 22.5, .5, 1.9, BONE, 0)
    for s in (0, 1):  # the confessionals
        u0, u1 = (3, 48) if not s else (116, 161); m = 22 if not s else 142
        box('metal', u0, u1, 0, 12, 4, 62, BLACK, .9)
        box('metal', u0-1, u1+1, 0, 13.6, 62, 64.6, PITCH, .5); box('metal', u0-.4, u1+.4, 0, 13, 64.6, 66, BRASS, 0)
        lancet(m-9, m+9, 38, 52, 12.8, 2*s, 1.6)
        ring('metal', [(m-11, 23), (m+11, 23), (m+11, 34), (m-11, 34), (m-11, 23)], [(m-9.4, 24.4), (m+9.4, 24.4), (m+9.4, 32.6), (m-9.4, 32.6), (m-9.4, 24.4)], 11.6, 13.4, BRASS)
        box('smooth', m-9.4, m+9.4, 11.6, 12.3, 24.4, 32.6, INK, 0)  # the grille one confesses through
        for j in range(-4, 5):
            for d in (-1, 1):
                if abs(j) <= 3: link((m+j*2.1-d*2.6, 12.9+.2*d, 24.6), (m+j*2.1+d*2.6, 12.9+.2*d, 32.4), .28, BRASS)
        ring('metal', [(m-9, 7), (m+9, 7), (m+9, 20), (m-9, 20), (m-9, 7)], [(m-7.4, 8.4), (m+7.4, 8.4), (m+7.4, 18.4), (m-7.4, 18.4), (m-7.4, 8.4)], 11.6, 13.6, IRON)
        with ext(e=.5): box('smooth', m-7.4, m+7.4, 11.7, 12.4, 8.4, 13, COAL, 0)
        box('smooth', m-7.4, m+7.4, 11.7, 12.2, 13, 18.4, CHAR, 0)
        for j, k in enumerate((-4.6, -.6, 3.8)): flames(m+k, 12.9, 9, .9+.25*(j == 1))
        bars(m-7.4, m+7.4, 8, 19, 14, 5, .45)
        for u, z, w, h in WRITS:
            if u0 < u < u1: writ(u, z, 12.4, w, h)
        for j, h in enumerate((6, 9, 12, 9, 6)):  # the candle-spikes of its roof
            u = m-16+j*8
            spike(u, 8, 65.8, h*.55, .8); taper(u, 8, 65.8+h*.55-.6, 3.2+j % 2)
        for u in (u0+2, u1-2): box('metal', u-1.6, u+1.6, 9, 12.8, 4, 62, PITCH, 0); spike(u, 10.8, 65.8, 11, 1.1)
    for u in (51, 113):  # the piers between
        box('metal', u-4, u+4, 0, 14, 4, 74, PITCH, .8)
        for z in (20, 36): box('metal', u-4.7, u+4.7, 0, 14.7, z, z+2, BRASS, 0)
        box('metal', u-5, u+5, 0, 15, 72, 74.6, BLACK, .5); spike(u, 7, 74.6, 14, 1.6)
        ring('metal', [(u-2.8, 41), (u+2.8, 41), (u+2.8, 66), (u, 70), (u-2.8, 66), (u-2.8, 41)], [(u-1.6, 42.2), (u+1.6, 42.2), (u+1.6, 65), (u, 67.6), (u-1.6, 65), (u-1.6, 42.2)], 13.6, 15, STEEL)
        stud(u, 14.6, 68.4, 1.9, .9, RED, 7)
        for z in (10, 28): stud(u, 14.4, z, 1.5, 1, GOLD, 5, 'metal')
    box('metal', 55, 109, 0, 11, 4, 80, BLACK, .9)  # the tribunal
    prism('metal', [(54, 80), (110, 80), (110, 82), (82, 92), (54, 82)], 0, 12.6, .5, PITCH)
    for s in (-1, 1): link((82+s*28.4, 12.2, 82.4), (82, 12.2, 92.4), .9, BRASS)
    lancet(65, 99, 40, 68, 12, 1, 2.2)
    for u in (58.4, 105.6):  # its colonnettes
        lathe('metal', [(2.2, 0), (1.2, 3), (1.2, 37), (2.4, 41)], 5, (u, 12.6, 33), BRASS)
    box('metal', 55, 109, 10, 17, 29.6, 32.4, PITCH, .5); box('metal', 55.6, 108.4, 16.6, 17.4, 30.2, 31.6, BRASS, 0)  # the judge's ledge
    with at(tr(82, 13.8, 32.82), rot('x', -.16)):
        for i in range(17):  # each key its top and its front: all of it that shows
            for j in range(2):
                a, b, c, d, col = -22+i*44/17+.5, -22+(i+1)*44/17-.5, -2.3+j*2.7, -.3+j*2.7, BONE if (i*3+j) % 7 else RED
                quad('smooth', [(a, d, .5), (b, d, .5), (b, c, .5), (a, c, .5)], col=col); quad('smooth', [(a, d, 0), (b, d, 0), (b, d, .5), (a, d, .5)], col=col)
    for u in (57.4, 106.6): taper(u, 15.4, 32.4, 4.4, .9)
    with ext(e=.3): box('smooth', 58, 106, 10.9, 11.5, 6, 20, '#8a2408', 0)  # the pyre: its furnace, its wood, its fire
    with ext(e=.55): box('smooth', 60, 104, 11.4, 12.4, 5.6, 8.2, COAL, .3)
    for u, a, z in ((66, .42, 9), (76, -.3, 8.6), (88, .26, 9), (98, -.45, 8.8), (71, -.5, 8.2), (93, .5, 8.2), (82, .08, 8)):
        with at(tr(u, 14.6, z), rot('y', a)): lathe('wood', [(1.35, -6.5), (1.35, 6.5)], 4, (0, 0, 0), LOG, 'u')
    for j, (u, k) in enumerate(((62, 1.3), (67, 1.9), (71.5, 1.4), (76, 2.4), (82, 2.9), (87.5, 2.2), (92, 1.5), (97, 2), (102, 1.3))): flames(u, 13.2+(j % 2)*.8, 9.2, k*.95)
    ring('metal', [(55, 4), (109, 4), (109, 22), (96, 27), (82, 29.4), (68, 27), (55, 22), (55, 4)], [(59, 5.4), (105, 5.4), (105, 19.6), (95, 23.6), (82, 25.6), (69, 23.6), (59, 19.6), (59, 5.4)], 11, 17.6, IRON)
    bars(59, 105, 5, 24, 17, 9, .55)
    box('metal', 59, 105, 16.2, 18, 15.4, 16.6, BLACK, 0)
    for j in (0, 1, 2, 3, 5, 6, 7, 8): spike(59+46*(j+.5)/9, 17, 22.8+3*math.sin(math.pi*(j+.5)/9), 4.6, .6, BRASS)  # none behind the seal
    with at(tr(82, 17.4, 27.6)):
        stud(0, .4, 0, 3.4, 1.4, GOLD, 8, 'metal'); stud(0, 1.3, 0, 2.4, .8, RED, 8)
    scales()
    crest(82, 16, 89)
    bare()

def flat(u0, u1, z0, z1, v, mat, col): quad(mat, [(u0, v, z0), (u1, v, z0), (u1, v, z1), (u0, v, z1)], col=col)  # far off, a front is all
def engine_far():  # the same from across the hall: its masses, panes, balance and fire
    box('stone', 0, 164, 0, 22, 0, 2.4, '#8a8480', 0); box('metal', 1, 163, 0, 21, 2.4, 4, BLACK, 0)
    for u0, u1, m, s in ((3, 48, 22, 0), (116, 161, 142, 1)):
        box('metal', u0, u1, 0, 12, 4, 62, BLACK, 0); box('metal', u0-1, u1+1, 0, 13.6, 62, 66, BRASS, 0)
        box('metal', m-11, m+11, 11, 12.6, 36, 54, BRASS, 0); pane(m-9, m+9, 38, 52, 12.8, 2*s)
        prism('metal', [(m-11, 54), (m+11, 54), (m, 63)], 11, 12.6, 0, BRASS)
        box('metal', m-10, m+10, 11, 12.6, 23, 34, BRASS, 0); box('smooth', m-9, m+9, 12, 13, 24.4, 32.6, INK, 0)
        with ext(e=.5): box('smooth', m-7.4, m+7.4, 12, 13, 8.4, 18, COAL, 0)
        for j in range(3): box('metal', m-6+j*5, m-5+j*5, 13, 13.8, 7, 19, BLACK, 0)
        for u, z, w, h in WRITS:
            if u0 < u < u1: box('parch', u-w/2, u+w/2, 12, 13, z-h, z, PAPER, 0); box('smooth', u-.7, u+1.3, 13, 13.6, z-h, z-h+2, RED, 0)
        for j, h in enumerate((6, 9, 12, 9, 6)):
            u = m-16+j*8; flat(u-.7, u+.7, 66, 66+h*.55, 8.7, 'metal', BLACK); flat(u-.6, u+.6, 66+h*.55, 68+h*.55, 8.7, 'smooth', WAX)
            with ext(e=1): flat(u-.45, u+.45, 68+h*.55, 70+h*.55, 8.7, 'smooth', '#ffc06a')
    for u in (51, 113):
        box('metal', u-4, u+4, 0, 14, 4, 74, PITCH, 0); box('metal', u-2.8, u+2.8, 13.6, 14.6, 41, 68, STEEL, 0); box('smooth', u-1.6, u+1.6, 14.4, 15, 66.6, 70, RED, 0)
        lathe('metal', [(2, 0), (.1, 14)], 4, (u, 7, 74), BLACK)
    box('metal', 55, 109, 0, 11, 4, 80, BLACK, 0); prism('metal', [(54, 80), (110, 80), (110, 82), (82, 92), (54, 82)], 0, 12.6, 0, PITCH)
    ring('metal', [(62.8, 37.8), (101.2, 37.8), (101.2, 68.4), (82, 85), (62.8, 68.4), (62.8, 37.8)], [(65, 40), (99, 40), (99, 68), (82, 82.3), (65, 68), (65, 40)], 11.2, 13.2, BRASS)
    pane(65, 99, 40, 68, 12, 1); prism('smooth', [(65, 68), (99, 68), (82, 82.3)], 11.4, 11.9, 0, PITCH)
    box('metal', 55, 109, 10, 17, 29.6, 32.4, BRASS, 0); box('smooth', 60, 104, 12, 16, 32.4, 33.2, BONE, 0)
    with ext(e=.3): box('smooth', 58, 106, 11, 11.5, 6, 25, '#8a2408', 0)
    with ext(e=.55):
        for u, k in ((66, 9), (74, 13), (82, 16), (90, 12), (98, 10)): prism('smooth', [(u-4.5, 6), (u+4.5, 6), (u+1, 6+k)], 12, 13.6, 0, FIRE)
    for j in range(9): u = 59+46*(j+.5)/9; box('metal', u-.6, u+.6, 16.4, 17.6, 5, 25, BLACK, 0)
    ring('metal', [(55, 4), (109, 4), (109, 22), (82, 29.4), (55, 22), (55, 4)], [(59, 5.4), (105, 5.4), (105, 19.6), (82, 25.6), (59, 19.6), (59, 5.4)], 11, 17.6, IRON)
    for a, b in (((43, 80.6), (82, 84)), ((82, 84), (121, 87.6))): link((a[0], 18.4, a[1]), (b[0], 18.4, b[1]), 1.3, GOLD)
    box('metal', 80.4, 83.6, 11, 19.8, 82, 87, GOLD, 0)
    for u, zt, zp in ((43, 79.6, 56), (121, 86.6, 69)):
        lathe('metal', [(.3, -1.6), (5.3, .9), (.3, .5)], 8, (u, 18.2, zp), GOLD)
        for s in (-1, 1): link((u, 18.2, zt), (u+s*4.8, 18.2, zp+.7), .45)
    box('smooth', 40.6, 45.4, 16.4, 21, 56, 62, BONE, 0); box('parch', 117.5, 124.5, 16, 20.6, 69.4, 73, PAPER, 0)
    for s in (-1, 1):
        with at(tr(82, 16, 89), rot('x', .85), rot('y', -s*.26)):
            a, b = sorted((s*.2, s*10.4)); box('leather', a, b, -4.2, 4.2, -.6, .4, RED, 0)
            a, b = sorted((s*.5, s*9.6)); box('parch', a, b, -3.6, 3.6, .4, 1.5, PAPER, 0)
    with ext(e=.55):
        for du, k in ((-3, 3.4), (0, 6), (3, 3.8)): prism('smooth', [(82+du-1.6, 91.6), (82+du+1.6, 91.6), (82+du, 91.6+k)], 11, 12.4, 0, FIRE)
    bare()

def disc(u, v, z, r, d, col, seg=20, mat='smooth', ax='v'):  # a round, its edge eased
    lathe(mat, [(r*.86, -d/2), (r, 0), (r*.86, d/2)], seg, (u, v, z), col, ax, jit=0)
def candle_(u, v, z, h, r=.8):  # a real one on its bracket: its dish, its runs of wax, its wick and flame
    lathe('metal', [(.4, -1.3), (r*1.7, -.35), (r*1.8, .15), (r*1.2, .1)], 6, (u, v, z), GOLD)
    link((u, 7.2, z-1.1), (u, v, z-1.1), .35, BLACK)
    lathe('smooth', [(r*1.2, .1), (r, .6), (r*.94, h*.6), (r*1.02, h-.25), (r*.6, h), (r*.25, h-.3)], 9, (u, v, z), WAX, jit=0)
    for a, q in ((1.3, .55),) if r > .8 else (): lathe('smooth', [(.14, 0), (.3, .3), (.2, h*q)], 5, (u+r*.95*math.cos(a), v+r*.95*math.sin(a), z+h*(1-q)-.3), WAX, jit=0)
    link((u, v, z+h-.35), (u, v, z+h+.35), .12, INK)
    with ext(e=1): lathe('smooth', [(.2, 0), (.55, .6), (.38, 1.3), (.04, 2.5)], 6, (u, v, z+h+.2), '#ffc06a', jit=0)
def confessor():  # a room's confession-recorder, 32 x 10 x 24: its pane, its grille, its horn, the wax drum on top
    box('metal', 0, 32, 0, 9.4, 0, 1.6, PITCH, .3)
    box('metal', .8, 31.2, .4, 7.4, 1.6, 19.6, BLACK, .6)
    box('metal', .4, 31.6, .2, 8.2, 19.2, 20.1, BLACK, .2); box('metal', .7, 31.3, .5, 7.9, 20.1, 20.8, BRASS, .3)
    ring('metal', [(3.4, 8.9), (22.6, 8.9), (22.6, 19.1), (3.4, 19.1), (3.4, 8.9)], [(4.5, 9.6), (21.5, 9.6), (21.5, 18.4), (4.5, 18.4), (4.5, 9.6)], 7, 9, BLACK)  # the pane's frame: iron,
    ring('metal', [(4.5, 9.6), (21.5, 9.6), (21.5, 18.4), (4.5, 18.4), (4.5, 9.6)], [(5.4, 10.4), (20.6, 10.4), (20.6, 17.6), (5.4, 17.6), (5.4, 10.4)], 7.2, 8.4, BRASS)  # a brass bead sunk in it
    pane(5.4, 20.6, 10.4, 17.6, 7.8, 3)
    for u in (3.9, 22.1):
        for z in (9.3, 18.7): lathe('metal', [(.42, 0), (.25, .35)], 5, (u, 9, z), GOLD, 'v')
    box('smooth', 4.6, 21.4, 7, 7.55, 2.6, 8.2, INK, 0)
    ring('metal', [(3.6, 2), (22.4, 2), (22.4, 8.6), (3.6, 8.6), (3.6, 2)], [(4.9, 3), (21.1, 3), (21.1, 7.6), (4.9, 7.6), (4.9, 3)], 7.2, 9, BLACK)
    for j in range(8): tube('metal', [(5.9+j*2.02, 8.7, 2.8), (5.9+j*2.02, 8.7, 7.8)], .42, 5, BRASS, smooth=False)
    for z in (4.5, 6.2): tube('metal', [(4.7, 8.2, z), (21.3, 8.2, z)], .34, 6, BRASS, smooth=False)
    lathe('metal', [(.9, 0), (1.6, 2.2), (2.7, 3.3), (4.1, 3.85), (4.45, 4.2), (4.15, 4.4), (3.4, 4.05), (1.6, 2.4), (.5, 1.2)], 17, (26.8, 6, 13.8), GOLD, 'v', jit=0)  # the horn: a flared lip, a hollow throat
    disc(26.8, 7.45, 13.8, 1.05, .5, INK, 8); disc(26.8, 7, 13.8, 1.7, 1.2, BRASS, 10, 'metal')
    tube('leather', [(26.8, 7.3, 13), (27, 8.4, 9), (24.6, 8.2, 4.4), (23, 7.2, 3.8)], .5, 5, DARK, n=2)
    disc(2.3, 8, 14.4, 1.35, .9, RED, 20); stud(2.3, 8.55, 14.4, .7, .4, '#5a140e', 8)  # the seal, stamped
    for s in (-.45, .45): box('parch', 2.3+s-.4, 2.3+s+.4, 7.5, 7.8, 9.2, 13.6, PAPER, 0)
    lathe('smooth', [(1.3, 0), (1.75, .35), (1.75, 4.2), (1.5, 4.5), (1.75, 4.8), (1.75, 8.65), (1.3, 9)], 10, (5.5, 4, 22.2), '#8a6a40', 'u', jit=0)  # the wax drum
    for u in (5, 15):
        disc(u, 4, 22.2, 1.8, .9, BRASS, 8, 'metal', 'u'); box('metal', u-.5, u+.5, 3, 5, 20.7, 22, BLACK, 0)
    stud(15.7, 4, 22.2, .5, .7, GOLD, 5, 'metal', 'u')
    tube('metal', [(15.9, 4, 22.2), (17.4, 4, 22.2), (17.4, 5.8, 23)], .28, 6, STEEL, smooth=False); stud(17.4, 6.2, 23.1, .5, 1, DARK, 5)
    for u in (23.6, 28.6):  # finials on the cornice
        lathe('metal', [(.8, 0), (.45, .5), (.85, 1.3), (.08, 3)], 6, (u, 4, 20.8), GOLD)
    for u in (2.2, 29.6): candle_(u, 8.6, 3.2, 3.6, .75)
    bare()
def confessor_far():
    box('metal', 0, 32, 0, 9.4, 0, 1.6, PITCH, 0); box('metal', .8, 31.2, .4, 7.4, 1.6, 19.6, BLACK, 0); box('metal', .4, 31.6, .2, 8.2, 19.2, 20.8, BRASS, 0)
    ring('metal', [(3.4, 8.9), (22.6, 8.9), (22.6, 19.1), (3.4, 19.1), (3.4, 8.9)], [(5.4, 10.4), (20.6, 10.4), (20.6, 17.6), (5.4, 17.6), (5.4, 10.4)], 7, 9, BRASS)
    pane(5.4, 20.6, 10.4, 17.6, 7.8, 3)
    box('smooth', 4.6, 21.4, 7, 7.9, 2.6, 8.2, INK, 0)
    for j in range(5): box('metal', 5.6+j*3.4, 6.6+j*3.4, 7.6, 8.6, 2.8, 8, BRASS, 0)
    lathe('metal', [(1, 0), (4.4, 4.2), (2.2, 3), (.4, 1.6)], 6, (26.8, 6, 13.8), GOLD, 'v', jit=0)
    lathe('smooth', [(1.75, 0), (1.75, 10)], 6, (5, 4, 22.2), '#8a6a40', 'u', jit=0)
    disc(2.3, 8, 14.4, 1.35, .9, RED, 6)
    for u in (2.2, 29.6):
        box('smooth', u-.6, u+.6, 8, 9.2, 3.2, 6.8, WAX, 0)
        with ext(e=1): lathe('smooth', [(.5, 0), (.05, 2.4)], 4, (u, 8.6, 7), '#ffc06a', jit=0)
    bare()
# the refectory's cauldron
POT, IRONWARE = '#34343c', '#26262c'  # off the metal layer: the hall's mirrors hold a green pane, and a polished pot showed it
def cauldron():  # the refectory's dispenser, 32 x 16 x 36: an iron cauldron hung over coals, a shelf of tin cups
    box('stone', 0, 32, 0, 15.4, 0, 1.4, ASH, 0)
    lathe('smooth', [(6.6, 0), (8.1, 2.6), (7.5, 3), (6.6, 1.3)], 11, (11.5, 8, 1.4), IRONWARE, jit=0)  # the coal bowl
    with ext(e=.22): lathe('smooth', [(6.8, 0), (3, .65)], 11, (11.5, 8, 2.7), COAL, jit=0)
    for j in range(7):
        a, q = j*2.4, 5.2*math.sqrt((j+.5)/7)
        with ext(e=.34 if j % 3 == 1 else 0), at(tr(11.5+q*math.cos(a), 8+q*math.sin(a), 3.2+.12*(j % 3)), rot('x', .3*math.sin(a*1.7)), rot('z', a)):
            lathe('smooth', [(.6, 0), (.89, .7+.1*(j % 2)), (.35, 1.4+.2*(j % 3))], 5, (0, 0, 0), '#ff6a20' if j % 3 == 1 else CHAR)
    for u, v, k in ((6.4, 11.4, .55), (10.4, 13.8, .7), (15.6, 12.4, .5), (15.4, 5, .5)): flames(u, v, 3.6, k)
    lathe('smooth', [(2, 0), (4.8, .9), (6.6, 2.8), (7.55, 6), (7, 9.2), (5.9, 11.2), (5.5, 12.2), (6.6, 13.3), (6.95, 14), (6.5, 14.5), (5.6, 14.3), (5, 12.4)], 11, (11.5, 8, 7.4), POT, jit=0)  # the pot and its rolled rim
    lathe('metal', [(7.3, 0), (7.95, .65), (7.3, 1.3)], 11, (11.5, 8, 13.2), BRASS, jit=0)
    lathe('smooth', [(5.1, 0), (3, .25)], 11, (11.5, 8, 19.6), '#6a3a1c', jit=0)  # the brew
    for u in (5.3, 17.7): disc(u, 8, 20.6, .9, 1.2, IRONWARE, 7, 'smooth', 'u')  # the bail's ears
    for u in (1.6, 21.6):
        box('metal', u-.9, u+.9, 7.1, 8.9, 1.4, 33, PITCH, 0); spike(u, 8, 33, 3, .55)
        for v in (3, 13): link((u, v, 1.4), (u, 8, 9), .5, BLACK)
    box('metal', 1.6, 21.6, 7.2, 8.8, 31, 32.6, BLACK, 0)
    tube('smooth', [(5.3, 8, 20.6), (5.8, 8, 24.6), (8.4, 8, 26.9), (11.5, 8, 27.6), (14.6, 8, 26.9), (17.2, 8, 24.6), (17.7, 8, 20.6)], .5, 7, IRONWARE, n=2)  # the bail
    lathe('metal', [(.4, 0), (1, .9), (.4, 1.8)], 8, (11.5, 8, 26.9), GOLD)
    tube('smooth', [(11.5, 8, 28.7), (11.5, 8, 31.2)], .4, 8, IRONWARE, smooth=False)
    tube('metal', [(11.5, 14.6, 12.4), (11.5, 15.3, 12.3), (11.5, 15.6, 11.8), (11.5, 15.65, 10.6)], .6, 6, BRASS, n=2)  # the tap
    tube('smooth', [(11.5, 15.3, 12.8), (11.5, 15.3, 14)], .25, 6, IRONWARE, smooth=False); disc(11.5, 15.3, 14.2, .7, .5, RED, 8, 'smooth', 'u')
    for z in (12, 22):
        box('wood', 22.8, 31.6, 1, 12, z, z+1.2, DARK, 0)
    for u in (23.6, 30.8): box('metal', u-.6, u+.6, 1, 2.6, 1.4, 27, BLACK, 0)
    for u, v, z in ((25.2, 8, 13.2), (29, 7, 13.2), (26, 7, 23.2)):  # round tin cups, open, each with its handle
        lathe('smooth', [(1.1, 0), (1.62, 3.2), (1.4, 3.3), (1.15, .7), (.5, .5)], 9, (u, v, z), '#7a7c84', jit=.06)
        tube('smooth', [(u+1.3, v+.3, z+2.7), (u+2.3, v+.5, z+2), (u+1.25, v+.3, z+.9)], .2, 4, '#7a7c84', n=2)
    lathe('smooth', [(1.5, 0), (2.25, 1.6), (1.6, 3), (.7, 3.8), (1, 4.7), (.6, 4.7)], 10, (29.2, 6, 23.2), '#7a4a30')
    box('wood', 23.4, 31, 4, 13.6, 1.4, 6.4, LOG, 0)
    for u in (25, 29.2): lathe('metal', [(.9, 0), (.6, .6)], 6, (u, 13.6, 4), BRASS, 'v')
    bare()
def cauldron_far():
    box('stone', 0, 32, 0, 15.4, 0, 1.4, ASH, 0)
    lathe('smooth', [(6.6, 0), (8.1, 2.8), (6.6, 1.6)], 7, (11.5, 8, 1.4), IRONWARE, jit=0)
    with ext(e=.3): lathe('smooth', [(6.8, 0), (3, .8)], 6, (11.5, 8, 2.8), COAL, jit=0)
    lathe('smooth', [(2, 0), (6.4, 2.6), (7.55, 6.5), (5.5, 12), (6.95, 14), (5.7, 14.4), (5, 12.4)], 7, (11.5, 8, 7.4), POT, jit=0)
    lathe('smooth', [(5.2, 0), (2, .2)], 6, (11.5, 8, 19.9), '#6a3a1c', jit=0)
    tube('smooth', [(5.3, 8, 20.6), (6.8, 8, 26), (11.5, 8, 27.6), (16.2, 8, 26), (17.7, 8, 20.6)], .5, 4, IRONWARE, smooth=False)
    for u in (1.6, 21.6): box('metal', u-.9, u+.9, 7.1, 8.9, 1.4, 36, PITCH, 0)
    box('metal', 1.6, 21.6, 7.2, 8.8, 31, 32.6, BLACK, 0); box('metal', 11, 12, 7.5, 8.5, 27, 31, STEEL, 0)
    for z in (12, 22): box('wood', 22.8, 31.6, 1, 12, z, z+1.2, DARK, 0)
    for u, v, z in ((25.2, 8, 13.2), (29, 7, 13.2), (26, 7, 23.2)): lathe('smooth', [(1.1, 0), (1.65, 3.3), (.6, 1)], 3, (u, v, z), '#7a7c84', jit=0)
    box('wood', 23.4, 31, 4, 13.6, 1.4, 6.4, LOG, 0)
    bare()
def beacon(k):  # the witch-hunt's skyline, at a fifth of its size as the hive's towers (furniture.py tower); seen from above
    with at(np.diag([.2, .2, .2, 1.])): beacon_(k)
def pyre(z, r, h, seg=3):  # a bright fire on a crown
    for dx, dy, q, c in ((0, 0, 1, FIRE), (.5, .2, .68, COAL), (-.45, -.3, .66, '#ffb040')):
        with ext(e=.48): lathe('smooth', [(r*.45*q, 0), (r*.62*q, h*.2*q), (r*.3*q, h*.55*q), (.6, h*q)], seg, (dx*r, dy*r, z), c)
def light(x, d, z, w, h, col='#ff9a3e', e=.3):  # a pointed window on the face at +d
    with ext(e=e): prism('smooth', [(x-w, z), (x+w, z), (x+w, z+h), (x, z+h+w*1.6), (x-w, z+h)], d, d+1.5, 0, col)
def body(a, z0, z1, col, sides=4, win=0, rows=0):  # a square shaft, its corner buttresses, its windows
    box('stone', -a, a, -a, a, z0, z1, col, 0)
    for s in (-1, 1):
        for q in (-1, 1): box('stone', s*a-5, s*a+5, q*a-5, q*a+5, z0, z1, '#2e2a2c', 0)
    for side in range(4):
        with at(rot('z', side*math.pi/2)):
            for h in range(rows):
                if R.random() < win: light(R.choice((-.4, 0, .4))*a, a, z0+40+h*(z1-z0-70)/max(rows, 1), 4.5, 22, R.choice(('#ff9a3e', '#ffb860', '#e8451a')))
def beacon_(k):
    stone, dk = '#7c7274', '#484244'
    if k == 0:  # the cathedral of judgement: a buttressed nave, its rose of fire, a lantern, four spires round a beacon
        body(40, 0, 470, stone, win=.4, rows=4)
        for side in range(4):
            with at(rot('z', side*math.pi/2)):
                prism('stone', [(-40, 470), (40, 470), (0, 556)], 33, 43, 0, dk)
                with ext(e=.34): prism('smooth', [(15*math.cos(i*math.pi/4), 500+15*math.sin(i*math.pi/4)) for i in range(8)], 43, 45, 0, '#e8451a')
                if side % 2:  # the transepts: low wings under their own roofs
                    box('stone', -32, 32, 40, 56, 0, 280, stone, 0); prism('stone', [(-32, 280), (32, 280), (0, 372)], 40, 56, 0, dk)
                else:  # a buttress, its flyer
                    box('stone', -5, 5, 46, 56, 0, 330, dk, 0); sweep('stone', [(0, 52, 316), (0, 39, 420)], [(-4, -5), (4, -5), (4, 5), (-4, 5)], (1, 0, 0), dk)
        body(34, 470, 790, stone, win=.6, rows=2)
        box('stone', -48, 48, -48, 48, 790, 814, stone, 0)
        for s in (-1, 1):
            for q in (-1, 1): lathe('stone', [(11, 0), (.4, 150)], 4, (s*40, q*40, 470), dk); lathe('stone', [(13, 0), (10, 90), (.4, 250)], 4, (s*40, q*40, 812), stone)
        lathe('metal', [(20, 0), (24, 30), (54, 84), (56, 98), (47, 98), (32, 70)], 6, (0, 0, 812), BLACK)
        pyre(882, 50, 300)
        bare(False)
    elif k == 1:  # the gibbet-crane: a braced shaft, its long jib, a cage on a chain, a watch-fire
        body(26, 0, 600, stone, win=.4, rows=4)
        box('stone', -34, 34, -34, 34, 600, 624, dk, 0)
        for s in (-1, 1):
            for q in (-1, 1): box('metal', s*22-3, s*22+3, q*22-3, q*22+3, 624, 940, PITCH, 0)
        for z in (624, 730, 836):
            for side in range(4):
                with at(rot('z', side*math.pi/2)): link((-22, 22, z), (22, 22, z+106), 2.4, PITCH)
        box('stone', -30, 30, -30, 30, 940, 958, dk, 0)
        box('metal', -46, 54, -5, 5, 1056, 1070, BLACK, 0); box('metal', -5, 5, -5, 5, 958, 1180, PITCH, 0); box('metal', -52, -32, -12, 12, 1028, 1056, BLACK, 0)
        for a, b in ((50, 0), (-44, 0)): link((a, 0, 1070), (b, 0, 1180), 1.8, STEEL)
        link((48, 0, 1056), (48, 0, 940), 2, STEEL)
        lathe('metal', [(3, 0), (17, 12), (17, 14)], 5, (48, 0, 926), BLACK)
        for i in range(6): a = i*math.pi/3; box('metal', 48+15*math.cos(a)-1.6, 48+15*math.cos(a)+1.6, 15*math.sin(a)-1.6, 15*math.sin(a)+1.6, 868, 938, BLACK, 0)
        cyl('metal', (48, 0, 866), 17, 6, 6, 0, BLACK)
        lathe('metal', [(12, 0), (24, 26), (20, 26)], 5, (0, 24, 952), BLACK)
        with at(tr(0, 24, 0)): pyre(974, 20, 74, 5)
    else:  # the brazier column: a ringed shaft, a basket of iron, a great fire
        lathe('stone', [(46, 0), (42, 60), (22, 760), (44, 850), (44, 868)], 6, (0, 0, 0), stone)
        for z in (300, 640): lathe('metal', [(31, 0), (31, 18)], 5, (0, 0, z), PITCH)
        for side in (0, 2):
            with at(rot('z', side*math.pi/2+math.pi/8)): light(0, 23, 560, 5, 26)
        lathe('metal', [(18, 0), (52, 62), (54, 74), (46, 74), (30, 40)], 6, (0, 0, 868), BLACK)
        for i in range(6):
            a = i*math.pi/3; lathe('metal', [(4, 0), (.4, 60)], 3, (50*math.cos(a), 50*math.sin(a), 936), PITCH)
        pyre(936, 44, 230)

MODELS = {  # build.py's
    'COGITATOR contrast': (engine, (5800, 1800), (0, 164, 0, 24, 0, 98)), 'roomcog contrast': (confessor, (1900, 320), (0, 32, 0, 10, 0, 24)), 'RECAFF contrast': (cauldron, (2300, 450), (0, 32, 0, 16, 0, 36)),
    'TOWER_0 contrast': (lambda: beacon(0), (900,), None), 'TOWER_1 contrast': (lambda: beacon(1), (900,), None), 'TOWER_2 contrast': (lambda: beacon(2), (500,), None),
}
FAR = {'COGITATOR contrast': engine_far, 'RECAFF contrast': cauldron_far, 'roomcog contrast': confessor_far}
