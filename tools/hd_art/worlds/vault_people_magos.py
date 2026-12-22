# The Overseer: a heavy old man, a long coat over the suit, a tie, a clipboard on his knee, screens on jointed arms
# round him. He brings no chair (THRONE is the chair). The security guard: helmet with a lamp, padded vest, lantern.
from vault_people_dweller import *
import cloth as C

COAT, COATD, GREY, VEST, VESTD = '#6b4a30', '#4c3220', '#c9c6bd', '#3d4753', '#2a313a'

def paunch(X):
    return smin(trunk([X[0]/1.08, X[1]/1.06, X[2]]), ell(X, (0, -1.0, 23.4), (4.6, 3.6, 3.7)), 1.4)

def shell(on, grow, open_, lo, hi):  # an open garment over the body, its front edge thick
    def f(X):
        q = smax(on(X)-grow, -(on(X)-.1), .1); q = smax(q, np.maximum(lo-X[2], X[2]-hi), .25)
        return smax(q, np.where(X[1] < 0, open_(X[2]), -1)-np.abs(X[0]), .2)
    return f

def screen_arm(s, u, v, z, k):  # a post from a foot plate, two jointed limbs, a screen at the end
    lathe('metal', [(2.0, 0), (2.0, .5), (.8, 1.1), (.55, 2)], 12, (s*11.5, -7, 0), DARK)
    pts = [(s*11.5, -7, 1.5), (s*11.8, -7.4, z-9), (u+s*.5, v-2.4, z-2), (u, v-1.3, z)]
    for a, b in zip(pts, pts[1:]): tube('metal', [a, b], .55, 8, STEEL, smooth=False)
    for p in pts[1:3]: cyl('metal', p, .95, 1.5, 10, .2, CHROME, 'u')
    bx(u-3.4, u+3.4, v-1.9, v-.9, z-2.7, z+2.7, DARK, 'metal', .35)
    screen(u-2.6, u+2.6, z-1.9, z+1.9, v, k, GREEN if k % 2 == 0 else AMBER, .8, '#5a6470')

def magos():
    dz, S_ = -10.6, 1.27
    legs([((s*2.9, .4, 15.0), (s*4.3, -8.4, 14.8), (s*4.5, -8.9, 3.6)) for s in (-1, 1)], None, '#ffffff', 2/4, (3.1, 2.3, 1.7))
    for s in (-1, 1): boot(s*4.5, -8.9, STILL, '#241812')
    with at(tr(0, 0, dz), sc(S_)):
        torso(paunch)
        band(lambda X: mx([np.abs(X[0])-(.34+.6*ramp(31-X[2], 0, 6))+0*X[2], X[1], 23.6-X[2]+np.abs(X[0])+0*X[1], X[2]-31.2]), .5, .4, (-2, -6, 23), (2, -1, 32), '#8c2426', ratio=.18, on=paunch)
        lapel = lambda z: .9+np.clip(z-23, 0, 9)*.3
        sdf('cloth', shell(paunch, .85, lapel, 19.0, 31.3), (-9, -7, 18), (9, 6, 33), .3, COAT, ratio=.08)
        for s in (-1, 1):
            tube('cloth', [(s*float(lapel(z)+.45), front(paunch, s*float(lapel(z)+.45), z)+.95, z) for z in (22.5, 25, 27.5, 29.5, 31)], .5, 6, COATD, 4)
            for z in (23.6,): disc(s*2.3, front(paunch, s*2.3, z)+1.0, z, .42, .3, '#20160e', 'leather', 8, .05)
            box('cloth', s*3.2-1.2, s*3.2+1.2, front(paunch, s*3.2, 22.2)+.55, front(paunch, s*3.2, 22.2)+1.15, 21.6, 22.3, COATD, .2)
        face(1.1, '#b4b0a6', '#d8d4ca', 'bald', GREY)
        with ext(part=HEAD):
            tube('leather', [(-1.45, 3.2, HZ-2.05), (-.5, 3.72, HZ-1.65), (0, 3.55, HZ-1.75), (.5, 3.72, HZ-1.65), (1.45, 3.2, HZ-2.05)], .3, 6, GREY, 4)
            for s in (-1, 1):
                ring('metal', circle(s*1.27, HZ+.2, .95, 12), circle(s*1.27, HZ+.2, .76, 12), 3.5, 3.75, '#c8a850')
                tube('metal', [(s*2.2, 3.6, HZ+.35), (s*3.25, 1.6, HZ+.35), (s*3.4, .1, HZ-.1)], .1, 4, '#c8a850', 3)
            tube('metal', [(-.34, 3.75, HZ+.45), (0, 3.9, HZ+.55), (.34, 3.75, HZ+.45)], .1, 4, '#c8a850', 3)
    with at(tr(0, 0, 0)):
        for s in (-1, 1):
            Sh, E, Wr = (s*6.7, .4, 26.4), (s*8.7, -1.6, 20.0), ((s*5.6, -6.6, 18.9) if s < 0 else (s*4.6, -7.4, 18.3))
            arm(Sh, E, Wr, 0., s, .7 if s < 0 else .5, (2.8, 2.15, 1.65), 0, COAT, False)
    with at(tr(-4.2, 8.0, 18.6), rot('x', .5), rot('z', -.25)):  # the clipboard
        box('leather', -3, 3, -3.6, 3.6, -.35, .25, '#8a5a2e', .2)
        box('smooth', -2.6, 2.6, -3.1, 2.7, .25, .5, PAPER, .05)
        for k in range(5): box('smooth', -2.0, 2.0-(k % 2)*1.1, -2.1+k*.9, -1.82+k*.9, .5, .6, '#4a463c', 0)
        box('metal', -1.2, 1.2, -3.7, -2.9, .45, 1.0, CHROME, .15)
    for s in (-1, 1):  # the coat's skirts, fallen off the seat to either side
        def t(r, c, s=s):
            cc = c if s > 0 else 1-c; a = s*(math.pi-.15-1.5*cc); R_ = 6.0+3.4*r+.6*r*math.sin(cc*15)
            return (R_*math.sin(a), -R_*.85*math.cos(a)+1.2*r, 17.6-r*11)
        p = C.Panel(11, 18, t)
        under = C.solid(lambda X: np.minimum(np.minimum(ell(X, (0, .4, 15.5), (6.6, 4.6, 3.8)), cap(X, (0, 1, 1), (0, 1, 11.6), 5.0)), np.minimum(cap(X, (-2.9, .4, 15), (-4.3, -8.4, 14.8), 3.2), cap(X, (2.9, .4, 15), (4.3, -8.4, 14.8), 3.2))), (-9, -12, 0), (9, 8, 21), .65)
        U = C.fall(p, lambda i, j: float(i == 0), [under], 34)
        C.sew(p, U, col=COAT, thick=.45, shade=lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., .45)[:, None])
        C.sew(p, U, col=COATD, rows=(p.n-2, p.n-1), proud=.2, thick=.3)
    screen_arm(-1, -12.2, -1.5, 34, 0); screen_arm(1, 12.2, -1.5, 30, 1); screen_arm(1, 9.4, -5.5, 45, 2)

def helmet():
    with ext(part=HEAD):
        def dome(X):
            o = ell(X, (0, .45, HZ+1.3), (3.75, 4.0, 3.7)); o = smax(o, -ell(X, (0, .4, HZ+1.0), (3.25, 3.5, 3.4)), .1)
            return smax(o, (HZ+1.55-2.6*ramp(X[1], -1.5, 1.5))-X[2], .2)
        sdf('metal', dome, (-4.6, -4.2, HZ-2), (4.6, 5, HZ+5.6), .2, '#56616e', ratio=.12)
        tube('metal', [(-3.6, .3, HZ+1.6), (-3.0, 2.9, HZ+1.85), (0, 3.85, HZ+2.0), (3.0, 2.9, HZ+1.85), (3.6, .3, HZ+1.6)], .34, 7, VESTD, 5)
        tube('metal', [(0, 3.3, HZ+3.5), (0, .6, HZ+5.1), (0, -3.0, HZ+3.8)], .38, 6, YELLOW, 6)
        cyl('metal', (0, 3.75, HZ+3.1), 1.05, 1.1, 14, .2, CHROME, 'v')
        with ext(e=.55): disc(0, 4.35, HZ+3.1, .75, .2, '#ffe2a0', 'smooth', 14, .05)
        for s in (-1, 1):
            cyl('metal', (s*3.55, .2, HZ+.2), 1.35, .9, 12, .3, VESTD, 'u')
            tube('leather', [(s*3.35, .9, HZ-.6), (s*2.4, 2.1, HZ-3.3), (s*.6, 2.9, HZ-4.35)], .2, 4, '#241a12', 4)

def watch():
    with at(sc(1.1)):
        def part(P): o = np.zeros((len(P), 4)); o[:, 3] = .8*ramp(-P[:, 2], -20, -4); return o
        legs([((s*2.3, .15, 19.8), (s*2.9, -.15, 11.4), (s*3.3, .3, 3.6)) for s in (-1, 1)], part)
        for s in (-1, 1):
            boot(s*3.35, .2, (0, 0, 0, .8), '#20181a')
            with ext(part=(0, 0, 0, .5)):  # knee pads
                sdf('leather', lambda X, s=s: ell(X, (s*2.95, -1.55, 11.3), (1.6, .75, 2.0)), (s*2.95-2, -3, 9), (s*2.95+2, 0, 14), .2, VEST, ratio=.15)
        torso(); face(1.06, '#2a1c14', '#3a281c', 'bald'); helmet()
        def vest(X):
            puff = .95-.4*np.exp(-(np.abs(((X[2]-23) % 2.2)-1.1)-1.1)**2/.07)
            return shell(trunk, puff, lambda z: z*0-1, 22.6, 30.4)(X)
        sdf('cloth', vest, (-8, -6, 21), (8, 6, 32), .25, VEST, ratio=.09)
        for s in (-1, 1):
            tube('leather', [(s*2.9, front(trunk, s*2.9, 29.6)+.9, 29.6), (s*3.2, .2, 32.2), (s*2.9, front(trunk, s*2.9, 29.6, True)-.9, 29.6)], .75, 6, VESTD, 5)
            y = front(trunk, s*2.0, 24.4); box('leather', s*2.0-1.15, s*2.0+1.15, y+.7, y+1.9, 23.2, 25.5, VESTD, .35); box('leather', s*2.0-1.2, s*2.0+1.2, y+.8, y+2.05, 24.8, 25.8, '#20262e', .2)
        box('metal', 1.0, 3.2, front(trunk, 2, 28)+.7, front(trunk, 2, 28)+1.35, 27.4, 28.9, YELLOW, .25)
        mark(z=24.6, h=3.3, grow=1.0)
        for s in (-1, 1):
            E, Wr = (s*7.1, 1.0, 24.0), (s*7.4, -.9, 18.4)
            arm((s*5.2, .35, 29.3), E, Wr, .8, s, 1.5, (2.3, 1.8, 1.4))
        # the baton in his right hand, the work lantern hung from his left
        with ext(part=(0, 0, .8, 0)):
            tube('leather', [(7.5, -.1, 19.2), (7.6, .5, 16.0)], .5, 8, '#241a12', smooth=False)
            tube('metal', [(7.6, .5, 16.0), (8.0, 2.4, 7.4)], .62, 8, DARK, smooth=False)
        u, v = -7.7, 1.6
        with ext(part=(0, .8, 0, 0)):
            tube('metal', [(u-1.3, v, 13.6), (u-1.0, v, 15.6), (u, v, 16.6), (u+1.0, v, 15.6), (u+1.3, v, 13.6)], .22, 6, CHROME, 5)
            lathe('metal', [(.4, 14.3), (1.0, 13.9), (1.9, 13.2), (1.8, 12.7)], 14, (u, v, 0), DARK)
            with ext(e=.6): lathe('smooth', [(1.25, 9.2), (1.4, 10.9), (1.25, 12.7)], 14, (u, v, 0), AMBER)
            for k in range(4):
                a = k*math.pi/2+.4; tube('metal', [(u+1.55*math.cos(a), v+1.55*math.sin(a), 8.8), (u+1.55*math.cos(a), v+1.55*math.sin(a), 13)], .2, 5, CHROME, smooth=False)
            lathe('metal', [(.1, 7.4), (1.9, 7.6), (2.0, 8.8), (1.3, 9.3)], 14, (u, v, 0), '#b8242c')
