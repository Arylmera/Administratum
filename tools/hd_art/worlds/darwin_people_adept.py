# The assistant: a capuchin, dark cap, pale face ring and bib, a long curled tail with its ribbon; a hand lens.
from darwin_people_parts import *
HEAD = (1, 0, 0, 0)

def trunk(X): return smin(smin(ell(X, (0, -.2, 14.6), (3.6, 3.0, 4.2)), ell(X, (0, .7, 10.4), (3.2, 2.9, 3.4)), 1.6), cap(X, (0, -.4, 17), (0, -1.0, 20), 1.9), .8)
def skull(X): return ell(X, (0, -1.0, 23.4), (4.0, 3.7, 3.8))
def ring_(X):
    Y = [np.abs(X[0]), X[1], X[2]]
    q = smin(ell(Y, (1.15, -3.4, 23.8), (1.9, 1.5, 1.9)), ell(X, (0, -3.6, 21.9), (2.5, 1.7, 1.8)), .7)
    return smax(q, -ell(Y, (1.1, -4.9, 23.7), (.85, .8, .7)), .15)

def adept():
    def legw(P): o = np.zeros((len(P), 4)); o[:, 3] = .8*np.clip((9-P[:, 2])/7, 0, 1); return o
    for s in (-1, 1):
        H, K, A = V3((s*1.9, .9, 9.6)), V3((s*3.0, -2.0, 5.6)), V3((s*2.6, .8, 1.6))
        th = lambda X, H=H, K=K: cap(X, H, K, 1.8, 1.2); sh = lambda X, K=K, A=A: cap(X, K, A, 1.15, .75)
        pelt(th, H, K, 12, 3, .1, tint=1, part=legw); pelt(sh, K, A, 10, 3, .08, tint=1, shade=.72, part=legw)
        tufts(th, [(H+(K-H)*t, (s*a, b, 0), K-H+V3((0, .5, -1))) for t, a, b in ((.3, .6, 1), (.7, 1, .4))], 1.2, .2, tint=1, part=legw, rmax=7)
        with at(tr(s*2.7, -.8, 0), sc(.62)):
            with ext(part=(0, 0, 0, .8)):
                def ft(X, s=s):
                    q = cap(X, (0, .6, 1.1), (0, -2.4, .9), 1.2, 1.1)
                    for b in (-.8, 0, .8): q = smin(q, cap(X, (b, -2.2, .9), (b*1.3, -4.6, .5), .5, .38), .15)
                    return smin(q, cap(X, (-s*.6, -.6, .9), (-s*2.4, -2.2, .55), .65, .45), .25)
                S(ft, (-3.5, -6, -.1), (3.5, 2.5, 2.8), .18, 150, SKIND, mat='smooth')
    pelt(trunk, (0, -.6, 17.4), (0, .8, 9.4), 30, 5, .11, tint=1, rmax=8)
    pelt(trunk, (0, -.6, 17.4), (0, .2, 12.6), 9, 4, .12, (math.pi-.75, math.pi+.75), 2, rmax=8, lift=.22)  # the pale bib
    tufts(trunk, [((x, -.4, 13.2+abs(x)*.5), (x*.3, -1, 0), (x*.1, -.2, -1)) for x in np.linspace(-1.5, 1.5, 5)], 1.5, .24, tint=2, rmax=8)
    tufts(trunk, [((s*1.2, .2, z), (s, .4, 0), (s*.3, .3, -1)) for s in (-1, 1) for z in (17.0, 13.8, 10.8)]+[((s*2.0, -.2, 17.2), (s*.5, .1, 1), (s, .2, -.5)) for s in (-1, 1)], 1.5, .24, tint=1, rmax=8)
    with ext(part=HEAD):
        A, B = (0, -2.0, 27.6), (0, -.2, 19.4); hp = weight(0, (0, 0, -99), 0, 1)
        dark = lambda P: np.where(P[:, 2] > 25.4-.5*np.clip(P[:, 1], -3, 3), .34, .8)  # the dark cap
        pelt(skull, (0, -1.1, 24.6), (0, -.8, 22.0), 26, 4, .09, tint=1, shade=dark, part=hp, rmax=7)
        tufts(skull, [((0, -1.0, 23.4), (math.sin(a)*.6, .2, 1), (math.sin(a), .6, .2)) for a in np.linspace(-1.8, 1.8, 7)], 1.1, .2, tint=1, shade=.36, part=hp, rmax=7)
        tufts(skull, [((s*1.0, -1.8, z), (s, .05, 0), (s*.4, .2, -1)) for s in (-1, 1) for z in (22.6, 21.4)], 1.1, .2, tint=1, part=hp, rmax=7)
        with ext(tint=2/4): S(ring_, (-4, -6, 19), (4, -1, 27), .17, 420, colf=grey(1.), mat='cloth')
        S(lambda X: smin(ell(X, (0, -4.7, 22.3), (1.35, 1.05, .95)), ell(X, (0, -4.3, 23.5), (.65, .7, .9)), .4), (-2, -6.5, 21), (2, -3, 25), .13, 200, SKIN, mat='smooth')
        for s in (-1, 1):
            ball('smooth', s*1.05, 4.55, 23.7, .58, '#1a0c06', 8, 6); ball('smooth', s*.9, 5.08, 23.9, .14, '#ffffff', 5, 3)
            tube('smooth', [(s*(1.05+d), y, 24.25-.2*abs(d)) for d, y in ((-.7, 4.75), (0, 5.15), (.7, 4.65))], .2, 5, SKIN, 3, jit=0)
            ball('smooth', s*.32, 5.62, 22.5, .15, DARKS, 5, 3)
            S(lambda X, s=s: smax(ell(X, (s*4.1, -.8, 23.8), (1.0, .65, 1.4)), -ell(X, (s*4.3, -1.5, 23.8), (.55, .55, .85)), .15), (s*4.1-1.5, -2.5, 21.5), (s*4.1+1.5, .5, 26), .15, 90, SKIN, mat='smooth')
        tube('smooth', [(-1.0, 5.35, 21.75), (0, 5.6, 21.55), (1.0, 5.35, 21.75)], .11, 4, DARKS, 3, jit=0)
    for s, E, Wr, i in ((-1, (-5.4, .2, 12.6), (-5.0, -1.6, 7.6), 1), (1, (5.6, -.6, 13.2), (3.8, -4.2, 14.0), 2)):
        Sh, E, Wr = V3((s*3.0, -.3, 17.0)), V3(E), V3(Wr); pt = weight(i, Sh, .5, 4, 1 if s < 0 else .2)
        up = lambda X, Sh=Sh, E=E: cap(X, Sh, E, 1.45, 1.05); lo = lambda X, E=E, Wr=Wr: cap(X, E, Wr, 1.1, .72)
        pelt(up, Sh, E, 11, 3, .09, tint=1, part=pt); pelt(lo, E, Wr, 10, 3, .08, tint=1, shade=.85, part=pt)
        tufts(up, [(Sh+(E-Sh)*t, (s, .7, 0), E-Sh) for t in (.25, .7)]+[(E, (s*.5, 1, 0), (0, .5, -1))], 1.2, .2, tint=1, part=pt, rmax=7)
        d = (Wr-E)/np.linalg.norm(Wr-E)
        hand(Wr+d*.1, d, (-s, -.2, .5), .9 if s < 0 else 1.4, .6, weight(i, (0, 0, 999), 0, 1, 1 if s < 0 else .2))
    with ext(part=(0, 0, .2, 0)):  # the hand lens he carries
        hoop('metal', 3.3, 6.0, 17.1, 1.5, .26, BRASSH, 18, 5); disc('smooth', 3.3, 5.9, 17.1, 1.3, .2, '#a8c4c8', 16, .05)
        tube('wood', [(3.35, 5.9, 13.0), (3.3, 6.0, 15.6)], .34, 7, WALD, smooth=False)
    # the tail: out on his free side, up and curled over, so it shows from the front and the side
    T = [(0, -2.8, 8.8), (1.2, -5.4, 7.2), (3.6, -6.8, 7.4), (6.4, -6.2, 9.4), (8.2, -5.0, 13.0), (8.3, -4.2, 16.8), (6.8, -3.8, 19.0), (5.2, -3.8, 17.9), (5.4, -3.9, 15.9), (6.8, -4.0, 15.6)]
    Q = [np.array(q, float) for q in cat(T, 4)]; prof = [(r*math.cos(a), r*math.sin(a)) for k in range(10) for a, r in [(k*math.pi/5, 1.0 if k % 2 else .82)]]
    with ext(tint=1/4): sweep('cloth', Q, prof, (0, 1, 0), np.full(3, .76), rad=list(np.linspace(1.2, .6, len(Q))), jit=0)
    for k in range(2, len(Q)-3, 2):  # its hair lifting toward the tip
        d = V3(uv(Q[k+1]))-V3(uv(Q[k])); d /= np.linalg.norm(d); o = np.cross(d, (0, 1, 0)); o /= np.linalg.norm(o)
        for n in (o, -o):
            p = V3(uv(Q[k]))+n*(1.0-.5*k/len(Q))
            with ext(tint=1/4): tuft(p, p+d*1.5+n*.4, .24, n, .9)
    K = Q[17]; u, v, z = K[0]+.2, K[1]+.9, K[2]  # its ribbon, tied on the outer curl
    D = Q[18]-Q[16]; D /= np.linalg.norm(D); e1 = np.cross(D, (0, 1, 0)); e1 /= np.linalg.norm(e1); e2 = np.cross(D, e1)
    with ext(tint=3/4):
        sweep('cloth', [K+(e1*math.cos(a)+e2*math.sin(a))*.95 for a in np.linspace(0, 2*math.pi, 13)[:-1]], [(.16, -.45), (.16, .45), (-.16, .45), (-.16, -.45)], tuple(D), '#ffffff', closed=True, jit=0)
        flat('cloth', u, v+.1, z, .7, .42, '#ffffff', 12, 6)
        for s in (-1, 1):
            sweep('cloth', [(u+s*.3, v, z), (u+s*2.0, v+.4, z+.8), (u+s*1.9, v+.4, z-.8), (u+s*.3, v, z-.1)], [(.15, -.45), (.15, .45), (-.15, .45), (-.15, -.45)], (0, 1, 0), '#ffffff', jit=0)
            sweep('cloth', [(u+s*.3, v+.1, z-.2), (u+s*1.0, v+.6, z-2.2), (u+s*1.4, v+.6, z-4.0)], [(.14, -.5), (.14, .5), (-.14, .5), (-.14, -.5)], (0, 1, 0), '#ffffff', jit=0)
        with ext(rank=2): lathe('cloth', [(2.2, 0), (2.35, .45), (2.1, .9)], 18, (0, .9, 18.4), '#ffffff')
    with ext(rank=3): disc('metal', 0, 3.3, 17.8, .85, .45, BRASSH, 12, .15)
