# The flight controller: a fitted flight suit, the flight vest in the rank's colour, the headset. Standing and seated.
from orbital_people_head import *

SUIT, VEST, TRIM, DEPT = 2/4, 1/4, 3/4, 4/4

def arm(side, sh, Sh, El, Wr, patch=True, seat=False):
    s = side; part = ramp_arm(s, sh)
    d1 = np.subtract(El, Sh) / np.linalg.norm(np.subtract(El, Sh)); d2 = np.subtract(Wr, El) / np.linalg.norm(np.subtract(Wr, El))
    def along(u, v, z, A, d): return (u - A[0])*d[0] + (v - A[1])*d[1] + (z - A[2])*d[2]
    def f(u, v, z):
        d = smin(C(u, v, z, Sh, El, 1.85, 1.42), C(u, v, z, El, Wr, 1.45, 1.12), .5)
        e = along(u, v, z, El, d2); d += .2*np.sin(e*4.2 + u*.6 + v) * bump(e, 1.1)        # the elbow's folds
        w = along(u, v, z, Wr, d2); d += .17*np.sin(w*4.4 + v*.8) * bump(w + 1.6, 1.0)     # over the cuff
        return smin(d, C(u, v, z, (s*3.6, 0, sh - .9), Sh, 1.55, 1.8), .8)
    P = np.array([Sh, El, Wr, (s*3.6, 0, sh - .9)]); lo, hi = P.min(0) - 2.6, P.max(0) + 2.6
    def marks(u, v, z):
        e = along(u, v, z, El, d2); return .3*np.clip(np.sin(e*4.2 + u*.6 + v), 0, 1)*bump(e, 1.2) + .3*line(v - El[1], .1)*(u*s > abs(El[0]))
    def band(a, b, A, d, g, tint, col='#ffffff', t=.6):
        with ext(tint=tint): S('cloth', strip(f, lambda u, v, z: np.maximum(a - along(u, v, z, A, d), along(u, v, z, A, d) - b), g, t), lo, hi, .2, col, ratio=.06, part=part)
    with ext(tint=SUIT): S('cloth', f, lo, hi, .26, ratio=.055, colf=shade(marks), part=part)
    n = lambda u, v, z: np.maximum(np.maximum(-along(u, v, z, Sh, d1) - 2.4, along(u, v, z, Sh, d1) - 3.1), 3.8 - s*u)
    with ext(tint=VEST): S('cloth', strip(f, n, .28, .6), lo, hi, .2, ratio=.07, part=part)   # the vest's shoulder
    band(3.1, 3.7, Sh, d1, .4, TRIM)
    band(-.85, .55, Wr, d2, .3, TRIM)
    if patch: band(4.3, 5.7, Sh, d1, .3, DEPT)
    with ext(tint=TRIM, rank=2): band(5.95, 6.5, Sh, d1, .34, TRIM, SILVER)
    Wd = d2
    part = (0, 1, 0, 0) if s < 0 else (0, 0, 1, 0)
    if seat: hand(np.add(Wr, Wd*.15), (Wd[0], Wd[1], 0), (-s, 0, 0), part=part, flat=(0, 0, 1))     # at the keys, palm down
    else: hand(np.add(Wr, Wd*.15), Wd, (-s*.3, 1, 0), part=part, flat=(s, 0, .25))

def pane(u, v, z, w, h, back=False):
    """a lit glass of the model's colour (kit.py STORM), in a dark bezel, on the surface at v"""
    s = -1 if back else 1
    box('smooth', u - w - .28, u + w + .28, min(v - s*.35, v + s*.3), max(v - s*.35, v + s*.3), z - h - .28, z + h + .28, '#1a1c22', .2)
    with ext(e=STORM): box('smooth', u - w, u + w, min(v, v + s*.55), max(v, v + s*.55), z - h, z + h, '#ffffff', .2, jit=0)

def patch(f, z, back=True):  # the mission's patch: a ring, a planet, an orbit across it; no letter
    v = surf(f, 0, z, back) + (-.18 if back else .18); s = -1 if back else 1
    cyl('cloth', (0, v, z), 1.55, .3, 28, .1, '#ff7a1a' if False else '#e8ecf0', 'v')
    cyl('cloth', (0, v + s*.1, z), 1.28, .3, 28, .1, '#0c1830', 'v')
    cyl('cloth', (-.22, v + s*.2, z - .2), .62, .3, 18, .08, '#3a7ad0', 'v')
    tube('smooth', [(1.1*math.cos(a), v + s*.42, z + .5*math.sin(a) + .5*math.cos(a)) for a in np.linspace(0, 6.283, 17)], .09, 5, '#e8ecf0', 2)
    cyl('smooth', (.72, v + s*.45, z + .72), .2, .2, 8, .05, '#ff7a1a', 'v')

def suit(dz=0, legs=None, arms=None, seat=False):
    torso = torso_field(dz)
    with ext(tint=SUIT): trousers(legs, dz, seat, ratio=.05)
    lo, hi = (-7.2, -5.2, 17 + dz), (7.2, 5.2, 33 + dz)
    def marks(u, v, z):
        z = z - dz; return .6*line(u, .1)*(v > 0) + .3*np.clip(np.sin((z - 22.6)*3.5 + u*.7 + .6*v), 0, 1)*bump(z - 22.6, 1.1)
    with ext(tint=SUIT): S('cloth', torso, lo, hi, .3, ratio=.045, colf=shade(marks))
    opening = lambda u, v, z: np.where(v > 0, .55 + np.maximum(z - dz - 27.2, 0)*.62 - np.abs(u), -9.)
    vest = lambda u, v, z: np.maximum(np.maximum(22.9 + dz - z, z - 31.9 - dz), opening(u, v, z))
    g = strip(torso, vest, .34, .75)
    def vm(u, v, z):
        z = z - dz; a = np.abs(u); return .4*line(a - 3.6 + (z - 27)*.12, .1) + .32*line(z - 30.1 + .08*a*a*(v < 0), .09) + .2*np.clip(np.sin((z + a*1.3)*3.1), 0, 1)*bump(z - 25.5, 1.6)*bump(a - 3.4, 1.2)
    with ext(tint=VEST):
        S('cloth', g, lo, hi, .22, ratio=.045, colf=shade(vm))
        for s in (-1, 1): pocket(g, s, (s*2.75, surf(g, s*2.75, 24.6 + dz), 24.4 + dz), 1.15, 1.0)
    with ext(tint=TRIM):                                                             # the vest's piping: hem and fronts
        S('cloth', strip(g, lambda u, v, z: np.maximum(vest(u, v, z), np.minimum(z - 23.45 - dz, np.where(v > 0, np.abs(u) - .95 - np.maximum(z - dz - 27.2, 0)*.62, 9.))), .2, .5), lo, hi, .18, ratio=.07)
        S('cloth', lambda u, v, z: smax(np.abs(np.hypot(u, v + .15) - 1.95 - .12*(z - 32 - dz)) - .24, np.maximum(31.4 + dz - z, z - 33.15 - dz + .5*np.maximum(v, 0)*(np.abs(u) < 1)), .1), (-3, -3, 31 + dz), (3, 3, 34 + dz), .14, ratio=.11)
    with ext(tint=DEPT): S('cloth', strip(torso, lambda u, v, z: np.abs(z - dz - 21.0) - .65, .42, .7), lo, hi, .2, ratio=.08, colf=shade(lambda u, v, z: .35*line(z - dz - 21.0, .09)))
    box('metal', -1.0, 1.0, surf(torso, 0, 21 + dz) + .2, surf(torso, 0, 21 + dz) + .85, 20.25 + dz, 21.75 + dz, '#c8ccd4', .25)
    vz = surf(torso, 0, 28 + dz); tube('metal', [(0, vz + .1, 27.6 + dz), (0, vz + .35, 26.8 + dz), (0, vz + .1, 26.2 + dz)], .16, 5, '#c8ccd4', 3)
    pane(-2.6, surf(g, -2.6, 27.6 + dz) + .1, 27.6 + dz, .9, .65)                     # the chest's tag
    v = surf(g, 2.6, 28 + dz); box('cloth', 1.6, 3.8, v - .2, v + .3, 27.3 + dz, 28.3 + dz, '#e8ecf0', .12); box('cloth', 1.9, 3.5, v + .1, v + .4, 27.65 + dz, 27.95 + dz, '#1a1c22', .08)
    vl = min(surf(g, u, z + dz, True) for u in (-1.9, 0, 1.9) for z in (28.3, 30.5))  # the storm lamp high on the back: the model, read from across the hall
    pane(0, vl - .15, 29.4 + dz, 2.1, 1.25, True)
    for r in (1, 2, 3):                                                              # the rank, from behind: 1, 2, 3 reflective bars
        z = 27.2 - (r - 1)*1.15 + dz
        with ext(rank=r):
            S('smooth', strip(g, lambda u, v, zz, z=z: np.maximum(np.maximum(np.abs(zz - z) - .36, np.abs(u) - 2.5), v + .5), .32, .5), (-3.4, -6, z - 1), (3.4, -.3, z + 1), .15, SILVER, ratio=.05)
    vb = surf(torso, 0, 21.2 + dz, True)                                              # the radio on the belt, its glass
    box('leather', -2.7, 2.7, vb - 1.5, vb + .1, 19.7 + dz, 23.0 + dz, '#2a2c34', .55, seg=2)
    pane(0, vb - 1.55, 21.55 + dz, 1.7, .7, True)
    tube('metal', [(2.1, vb - .9, 22.9 + dz), (2.35, vb - .7, 25.0 + dz)], .17, 5, DARK, 2)
    for s, (Sh, El, Wr) in zip((-1, 1), arms):
        arm(s, 31 + dz, Sh, El, np.array(Wr, float), seat=seat)
        with ext(tint=TRIM, rank=3, part=(0, 0, 0, 0)):                              # the shoulder boards of the high rank
            box('metal', s*5.1 - 1.3, s*5.1 + 1.3, -1.3, 1.1, 31.55 + dz, 32.15 + dz, '#ffffff', .25)
            for k in (-.55, .15, .85): cyl('metal', (s*5.1 + k*s, -.1, 32.25 + dz), .28, .3, 8, .08, '#fff4c0')
    head(32.5 + dz)

def scribe():
    legs = [(s, (s*2.15, -.1, 18), (s*2.55, .15, 10.4), (s*2.8, -.1, 3.6)) for s in (-1, 1)]
    suit(0, legs, [((s*5.5, -.1, 29.9), (s*7.2, -.35, 24.1), (s*8.0, 1.0, 18.6)) for s in (-1, 1)])
    for s in (-1, 1):
        boot(s, s*2.85, -.1)
        f = leg_field(s, (s*2.15, -.1, 18), (s*2.55, .15, 10.4), (s*2.8, -.1, 3.6))
        with ext(tint=SUIT):
            pocket(f, s, (s*2.5, surf(f, s*2.5, 13.6), 13.3), 1.25, 1.25, ramp_leg)
        with ext(tint=TRIM): S('cloth', strip(f, lambda u, v, z: np.abs(z - 7.6) - .34, .26, .5), (s*2.8 - 2.4, -2.6, 6.6), (s*2.8 + 2.4, 2.6, 8.6), .18, ratio=.1, part=ramp_leg)

def scribe_sit():
    dz = -2.5
    cyl('metal', (0, -.9, 6.0), 1.3, 9.6, 14, .3, '#a8aeb8'); lathe('metal', [(.4, 0), (4.6, .2), (4.8, .9), (4.2, 1.4), (1.6, 1.8), (.4, 1.9)], 22, (0, -.9, 0), DARK)
    box('leather', -5, 5, -5.2, 3.4, 10.7, 12.6, DARK, .8, seg=2); box('metal', -3.4, 3.4, -3.8, 2, 9.9, 10.9, '#a8aeb8', .3)
    legs = [(s, (s*2.2, -.3, 15), (s*2.8, 7.4, 14.6), (s*2.9, 7.9, 4.0)) for s in (-1, 1)]
    suit(dz, legs, [((s*5.5, -.1, 27.4), (s*6.9, 2.4, 22.6), (s*4.9, 7.2, 22.0)) for s in (-1, 1)], True)
    for s in (-1, 1): boot(s, s*2.9, 7.9, .4, (0, 0, 0, 0))
