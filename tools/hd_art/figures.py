# The hall's people: original tech-monks. A figure stands at its origin and faces south (+v); part: what the shader moves
# (head, left arm, right arm, hem). tint: the robe, in its session's rank colour.
from kit import *
from furniture import BRASS, GOLD, IRON, STEEL, BONE, RED, BLOOD, PAPER, GREEN, INK, OAK, DARK, page, skull, seal, flame
ROBE, HEM, INNER = '#ffffff', '#c89a48', '#17100e'
def ramp(x, a, b): return np.clip((x - a) / (b - a), 0, 1)
def folds(X, a, n, z0, z1):  # deeper toward the hem
    th = np.arctan2(X[0], -X[1]); return a*np.clip(1-(X[2]-z0)/(z1-z0), 0, 1)*(np.sin(n*th+1.8*np.sin(X[2]*.2))*.65+np.sin(n*1.7*th-X[2]*.28)*.35)
def robed(tall=40, wide=1., seat=False, hood=True, mask=True, eyes=GREEN, dend=True, robe=ROBE):
    H = tall; sh = H*.74  # the shoulders' height
    def head(P): return np.stack([ramp(P[:, 2], sh+.4, sh+3.6), *[np.zeros(len(P))]*2, np.zeros(len(P))], 1)
    def hem(P): return np.stack([np.zeros(len(P))]*3+[ramp(-P[:, 2], -sh*.62, -.5)], 1)
    def shade(P, lo=1.5):
        C = np.tile(hexc(robe), (len(P), 1))*(.8+.25*np.clip(P[:, 2]/H, 0, 1))[:, None]; return C
    def body(X):
        x, y, z = X; d = ell(X, (0, .6, H*.6), (7.4*wide, 5.6*wide, H*.24)); d = smin(d, cap([np.abs(x), y, z], (2, .4, sh-.8), (6.2*wide, .4, sh-1.6), 3.1*wide), 2.4)
        rz = (7.2+3.8*np.clip(1-z/(H*.5), 0, 1)**1.4)*wide+folds(X, 1.5, 9, 0, H*.62); q = np.sqrt((x/1.05)**2+((y-.3)/.92)**2)-rz
        if seat: # the lap forward, the robe down from the knees
            q = smin(q, cap([np.abs(x), y, z], (2.6, 0, 14), (3.8, -8.5, 14.4), 3.6)+folds(X, .3, 9, 0, 40), 2); q = smin(q, cap([np.abs(x), y, z], (3.8, -8.5, 13.5), (4.2, -9.6, .6), 3.2, 3.9), 1.8)
        s = smax(q*.85, z-H*.56, 2.4); s = smax(s, -z+.3, .3); return smin(d, s, 2.4)
    lo, hi = (-14*wide, -15 if seat else -13*wide, 0), (14*wide, 13*wide, H*.9)
    with ext(tint=1): sdf('cloth', body, lo, hi, .42, colf=shade, part=hem, ratio=.6)
    # the gold hem and its cog teeth
    n = 40
    if not seat:
        for k in range(n):
            a = 2*math.pi*k/n; r = 11.1*wide+1.5*(math.sin(9*a+1.8*math.sin(.3))*.65+math.sin(15.3*a-.4)*.35)
            with at(tr(1.05*r*math.sin(a), .92*r*math.cos(a)-.3, 1.5), rot('z', a)), ext(part=(0, 0, 0, 1)): box('metal', -.95, .95, -.25, .35, -.7 if k % 2 else -.2, .8, HEM, .1)
    # the mantle, its toothed edge
    def mant(X):
        x, y, z = X; th = np.arctan2(x, -y); r = np.sqrt((x/1.12)**2+((y-.4)/.96)**2); line = 4.2+(sh+1.4-z)*.92+.35*np.sin(11*th+z*.4)
        d = np.abs(r-line*wide)-.42; return smax(smax(d*.72, z-sh-1.2, .3), sh-6.6+.9*np.sign(np.sin(18*th))-z, .2)
    def mcol(P):
        C = np.tile(hexc(robe)*.86, (len(P), 1)); return C
    with ext(tint=1): sdf('cloth', mant, (-14*wide, -13*wide, sh-9), (14*wide, 13*wide, sh+2), .36, colf=mcol, ratio=.5)
    for k in range(26): a = 2*math.pi*k/26; r = 9.7*wide; box('metal', 1.12*r*math.sin(a)-.35, 1.12*r*math.sin(a)+.35, .96*r*math.cos(a)-.75, .96*r*math.cos(a)-.05, sh-5.6, sh-4.7, HEM, .1)
    hz = sh+4.6
    if hood:
        def hd(X):
            x, y, z = X; o = ell(X, (0, .5, hz), (4.3, 4.9, 5.3)); o = smin(o, cap(X, (0, 1.5, hz+3), (0, 4.4, hz+1.8), 2.2, 1), 1.8); i = ell(X, (0, -1.6, hz-.4), (3.2, 5.4, 4.1)); o = smax(o, -i, .5); return smax(o, sh-1-z, .3)
        with ext(tint=1): sdf('cloth', hd, (-6, -6, sh-2), (6, 7, hz+7), .3, colf=lambda P: np.tile(hexc(robe), (len(P), 1)), part=head, ratio=.55)
        with ext(part=(1, 0, 0, 0)): sweep('metal', [(3.15*math.sin(a), 3.7+.5*math.cos(a), hz-.3+4.0*math.cos(a)) for a in np.linspace(-2.5, 2.5, 18)], circ(.28, 5), None, HEM)
    with ext(part=(1, 0, 0, 0)):
        sdf('smooth', lambda X: ell(X, (0, -.6, hz-.4), (2.8, 3, 3.6)), (-4, -5, hz-5), (4, 4, hz+4), .5, INNER)
        if mask:
            def mk(X): d = ell(X, (0, -2.4, hz-.2), (2.1, 1.9, 2.8)); return smax(smin(d, cap(X, (0, -3.6, hz-1.6), (0, -4.8, hz-2), .9, .75), .5), -ell([np.abs(X[0]), X[1], X[2]], (.95, -4.4, hz+.5), (.55, .8, .5)), .15)
            sdf('metal', mk, (-3, -6, hz-4), (3, 0, hz+3.4), .26, BRASS, ratio=.6)
            for s in (-1, 1): tube('leather', [(s*.7, 4.6, hz-2), (s*1.7, 5.2, hz-3.6), (s*2.7, 4, hz-4.8), (s*2.9, 1.6, hz-5)], .42, 6, INK, rib=1)
        for s in (-1, 1): cyl('metal', (s*.98, 4.05, hz+.5), .8, .5, 10, .1, GOLD, 'v')
        with ext(e=.49):
            for s in (-1, 1): cyl('smooth', (s*.98, 4.35, hz+.5), .52, .3, 9, .05, eyes, 'v')
    # belt, seals, the skull on the breast, the pack and its mechadendrites
    if not seat: skull(0, 8.4*wide, sh-9.6, .55); seal(-3.4, 8.7*wide, sh-9, 7, .8)
    with at(tr(0, -5.4*wide, sh-6)): box('metal', -3.6, 3.6, -2.6, .6, -4, 5, IRON, .7, seg=2); [cyl('metal', (s*2, -2.6, .6), 1.2, 8, 9, .4, BRASS) for s in (-1, 1)]; lathe('metal', [(.8, 0), (.8, 4), (1.2, 4.4), (1, 5)], 8, (0, -1.4, 5), IRON)
    if dend:
        for s, u, v, z, c in ((-1, 9, -3, 9, 1), (1, 9.5, -1.4, 7, 0), (1, 6.6, -5, 12.5, 1)):
            P = [(s*2, -8*wide, sh-3), (s*u*.7, -9.6*wide, sh+z*.6), (s*u, v-3, sh+z*.95), (s*(u+1), v+2.4, sh+z*.8), (s*(u+.4), v+4.4, sh+z*.35)]
            tube('metal', P, .55, 6, STEEL, 6, rib=1); e = P[-1]
            for q in P[1:4]: lathe('metal', [(.7, -.5), (1, 0), (.7, .5)], 7, q, BRASS)
            if c: [tube('metal', [e, (e[0]+.9*math.cos(a), e[1]+.9*math.sin(a), e[2]-1), (e[0]+.25*math.cos(a), e[1]+.25*math.sin(a), e[2]-2.4)], .22, 4, BRASS, 3) for a in (0, 2.1, 4.2)]
            else:
                lathe('metal', [(.6, 0), (.9, -1), (.7, -2)][::-1], 8, e, BRASS)
                with ext(e=.49): cyl('smooth', (e[0], e[1], e[2]-2.1), .6, .3, 8, 0, '#ff5a2a')
    return sh
def arms(sh, wide, seat, quill):
    for s, part in ((-1, (0, 1, 0, 0)), (1, (0, 0, 1, 0))):
        if seat: S, E, W = (s*6.6*wide, .2, sh-2), (s*9.2*wide, -4.6, sh-8.6), (s*4.4, -13, sh-7.4)
        else: S, E, W = (s*6.6*wide, .2, sh-2), (s*9.2*wide, -1.6, sh-9.4), (s*2.4, -8.6, sh-9.4)
        def slv(X, S=S, E=E, W=W): o = smin(cap(X, S, E, 2.5, 2.4), cap(X, E, W, 2.3, 3.0), 1.4); return smax(o+.25*np.sin(X[1]*1.7+X[2]*1.1), -cap(X, tuple(np.array(W)+(np.array(W)-np.array(E))*.02), tuple(np.array(W)+(np.array(W)-np.array(E))*.3), 2.2, 2.5), .2)
        lo = [min(p[i] for p in (S, E, W))-4 for i in range(3)]; hi = [max(p[i] for p in (S, E, W))+4 for i in range(3)]
        def pt(P, s=s): w = ramp(np.linalg.norm(P-np.array(S), axis=1), 1, 4); z = np.zeros(len(P)); return np.stack([z, w if s < 0 else z, w if s > 0 else z, z], 1)
        with ext(tint=1): sdf('cloth', slv, lo, hi, .36, colf=lambda P: np.tile(hexc(ROBE)*.93, (len(P), 1)), part=pt, ratio=.5)
        with ext(part=part):
            d = np.array(W)-np.array(E); d /= np.linalg.norm(d); h = np.array(W)+d*1.2; f = lambda p: (p[0], -p[1], p[2])
            tube('metal', [f(np.array(W)-d*2), f(h)], .7, 6, STEEL, smooth=False)
            for k in range(4): a = (k-1.5)*.45; q = h+d*1.5+np.array((a*1.3, 0, .3)); tube('metal', [f(h+np.array((a*.7, 0, 0))), f(q), f(q+d*.7+np.array((0, 0, -1)))], .22, 4, BRASS, 2)
            if quill and s > 0: tube('smooth', [f(h+d*2+np.array((0, 0, -1.2))), f(h+d*.8+np.array((.6, .4, 2.6))), f(h+np.array((1.4, 1.6, 7)))], .2, 4, BONE); quad('smooth', [f(h+np.array((.4, .5, 2))), f(h+np.array((1.8, .8, 3))), f(h+np.array((2.6, 2, 7))), f(h+np.array((1, 1.7, 7.4)))], col=PAPER, two=True)
def scribe(): arms(robed(42), 1, False, False)
def scribe_sit():
    with at(tr(0, 0, -1.5)): sh = robed(40.5, 1, True); arms(sh, 1, True, True)
    box('wood', -7, 7, -7, 4, 9, 10.4, OAK, .5); [box('wood', s*5.6-1, s*5.6+1, -6, 3, 0, 9.4, DARK, .3) for s in (-1, 1)]
def adept():  # a lesser acolyte: squat, one great eye, a stove on its back
    with at(sc(.74)):
        sh = robed(39, 1.02, False, True, False, dend=False); hz = sh+4.6; arms(sh, 1.02, False, False)
        with ext(part=(1, 0, 0, 0)): cyl('metal', (0, 3.4, hz), 2.7, 2.2, 14, .4, IRON, 'v'); cyl('metal', (0, 4.6, hz), 2.2, .9, 12, .2, BRASS, 'v')
        with ext(part=(1, 0, 0, 0), e=.49): cyl('smooth', (0, 5, hz), 1.6, .4, 12, .1, GREEN, 'v')
        for s in (-1, 1): sdf('metal', lambda X, s=s: smax(np.abs(ell(X, (s*7, .2, sh-2), (3.6, 4.2, 3.4)))-.3, sh-3.4-X[2], .2), (s*7-5, -5, sh-4), (s*7+5, 5, sh+3), .4, IRON, ratio=.5)
        lathe('metal', [(2.4, -4), (2.8, -3), (2.8, 6), (1.4, 8), (1.1, 8.4), (1.1, 13), (1.6, 13.4), (1.3, 14.4)], 12, (0, -9.4, sh-4), BRASS)
        with ext(e=.4): cyl('smooth', (0, -12.1, sh-3), 1.1, .4, 9, .05, '#ff7030', 'v')
def watch():  # the night watchman: a tall hood, a lantern, a bell
    sh = robed(43, .96, False, True, True, eyes='#ffb35a', dend=False); arms(sh, .96, False, False)
    with ext(part=(0, 0, 1, 0)):
        tube('wood', [(11, 7, 0), (11, 7, 24), (11, 7, 44)], .6, 7, DARK, smooth=False); tube('metal', [(11, 7, 43), (11, 9.6, 45), (11, 11.4, 43)], .35, 5, IRON)
        for k in range(4): a = k*math.pi/2+.78; tube('metal', [(11+1.6*math.cos(a), 11.4+1.6*math.sin(a), 36), (11+1.6*math.cos(a), 11.4+1.6*math.sin(a), 41)], .2, 4, BRASS, smooth=False)
        lathe('metal', [(2.2, 35.4), (2.2, 36)], 8, (11, 11.4, 0), BRASS); lathe('metal', [(2.4, 41), (.8, 42.6), (.2, 43.4)], 8, (11, 11.4, 0), BRASS); flame(11, 11.4, 36.6, 1.5)
    with ext(part=(0, 1, 0, 0)): lathe('metal', [(2.4, 0), (2, .8), (1.6, 3), (.8, 4), (.3, 4.6)], 12, (-3, 11, 26.5), GOLD)
def magos():  # the hall's master, seated: its seat at z 12, its back at v -7
    with at(tr(0, 1, 0)):
        def body(X):
            x, y, z = X; Y = [np.abs(x), y, z]; d = ell(X, (0, 0, 24), (10.5, 7.6, 13)); d = smin(d, cap(Y, (3, 0, 31), (10, 0, 29.4), 4.2), 3); q = cap(Y, (4, 0, 15), (6, -11, 15), 5)+folds(X, .5, 9, 0, 40); q = smin(q, cap(Y, (6, -11, 14), (6.6, -13, .8), 4.6, 6), 2.4); return smin(d, smax(q, -z+.3, .3), 3)
        with ext(tint=0): sdf('cloth', body, (-19, -21, 0), (19, 7.5, 38), .5, colf=lambda P: np.tile(hexc(RED), (len(P), 1))*(.75+.3*np.clip(P[:, 2]/40, 0, 1))[:, None], ratio=.6)
        def mant(X):
            x, y, z = X; th = np.arctan2(x, -y); r = np.sqrt((x/1.3)**2+(y/.95)**2); return smax(smax((np.abs(r-(5+(34-z)*.95+.4*np.sin(12*th)))-.5)*.72, z-34, .3), 25.6+1.2*np.sign(np.sin(16*th))-z, .2)
        sdf('cloth', mant, (-19, -15, 23), (19, 15, 35), .42, BLOOD, ratio=.5)
        for k in range(30): a = 2*math.pi*k/30; box('metal', 16.4*math.sin(a)-.45, 16.4*math.sin(a)+.45, 12*math.cos(a)-.45, 12*math.cos(a)+.45, 26.6, 27.8, GOLD, .1)
        hz = 38.5
        def hd(X): o = ell(X, (0, .6, hz), (5, 5.6, 6.2)); return smax(smax(o, -ell(X, (0, -2, hz-.5), (3.8, 6.2, 4.8)), .5), 32.6-X[2], .3)
        with ext(part=(1, 0, 0, 0)):
            sdf('cloth', hd, (-7, -7, 32), (7, 8, 46), .34, RED, ratio=.55); sdf('smooth', lambda X: ell(X, (0, -.6, hz-.5), (3.3, 3.4, 4.2)), (-4, -5, hz-5), (4, 4, hz+4), .6, INNER)
            sdf('metal', lambda X: smax(ell(X, (0, -3, hz-.4), (2.6, 2.2, 3.5)), -ell([np.abs(X[0]), X[1], X[2]], (1.15, -5.2, hz+.6), (.7, .9, .6)), .15), (-4, -7, hz-5), (4, 0, hz+4), .3, GOLD, ratio=.6)
            for k in range(5): tube('leather', [((k-2)*.8, 5, hz-2.4), ((k-2)*1.2, 6, hz-6), ((k-2)*1.7, 6.6+(k % 2), hz-11)], .45, 6, INK, rib=1)
            with ext(e=.49): [cyl('smooth', (s*1.15, 5, hz+.6), .62, .3, 10, .05, GREEN, 'v') for s in (-1, 1)]
        for s in (-1, 1): # the hands on the throne's arms, the great mechadendrites
            sdf('cloth', lambda X, s=s: smin(cap(X, (s*10, 0, 29), (s*13.4, -3, 21), 3.4), cap(X, (s*13.4, -3, 21), (s*12.4, -12, 20.4), 3, 3.7), 2), (s*13-9, -18, 15), (s*13+9, 6, 34), .45, RED, ratio=.5)
            for k in range(4): tube('metal', [(s*12.4+(k-1.5)*.9, 14, 20), (s*12.4+(k-1.5)*1.2, 17, 19.6), (s*12.4+(k-1.5)*1.2, 18, 17.8)], .35, 5, BRASS, 2)
            for u, v, z in ((13, 2, 38), (17, 6, 31)):
                P = [(s*4, -6, 28), (s*u*.8, -7, 34), (s*(u+2), v-6, z+3.4), (s*(u+3.4), v+2, z+2), (s*(u+2.6), v+5, z-3)]; tube('metal', P, .85, 7, STEEL, 7, rib=1)
                for q in P[1:4]: lathe('metal', [(1, -.7), (1.5, 0), (1, .7)], 8, q, GOLD)
                e = P[-1]; [tube('metal', [e, (e[0]+1.3*math.cos(a), e[1]+1.3*math.sin(a), e[2]-1.6), (e[0]+.4*math.cos(a), e[1]+.4*math.sin(a), e[2]-3.6)], .32, 4, GOLD, 3) for a in (0, 2.1, 4.2)]
        skull(0, 9.4, 23, .9); seal(-5, 9.4, 22, 9, 1.2); seal(5, 9.4, 21, 8, 1.1)
