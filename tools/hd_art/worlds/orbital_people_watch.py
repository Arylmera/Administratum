# The night watchman: a suit walker's white helmet with its lamp, a face in it, the backpack, the chest control box, a hand lamp.
from orbital_people_scribe import *

W_, ORANGE, BLUE, NAVY, GREY, STEEL = '#d8dce2', '#ff7a1a', '#2a4a8a', '#16284e', '#5a5e68', '#a8aeb8'

def sleeve_(s, Sh, El, Wr):
    part = ramp_arm(s, 31.8); d2 = np.subtract(Wr, El) / np.linalg.norm(np.subtract(Wr, El)); d1 = np.subtract(El, Sh) / np.linalg.norm(np.subtract(El, Sh))
    al = lambda u, v, z, A, d: (u - A[0])*d[0] + (v - A[1])*d[1] + (z - A[2])*d[2]
    def f(u, v, z):
        d = smin(C(u, v, z, Sh, El, 2.15, 1.7), C(u, v, z, El, Wr, 1.75, 1.45), .5)
        e = al(u, v, z, El, d2); d += .25*np.sin(e*3.8 + u*.6 + v) * bump(e, 1.3)
        return smin(d, C(u, v, z, (s*3.8, 0, 30.2), Sh, 1.9, 2.1), .8)
    P = np.array([Sh, El, Wr, (s*3.8, 0, 30.2)]); lo, hi = P.min(0) - 3, P.max(0) + 3
    S('cloth', f, lo, hi, .26, BLUE, ratio=.055, part=part)
    for A, d, a, b, col, g in ((Sh, d1, 1.6, 2.8, ORANGE, .3), (Wr, d2, -2.6, -1.8, '#5ad8ff', .25), (Wr, d2, -1.0, .5, W_, .5)):
        S('cloth', strip(f, lambda u, v, z, A=A, d=d, a=a, b=b: np.maximum(a - al(u, v, z, A, d), al(u, v, z, A, d) - b), g, .6), lo, hi, .2, col, ratio=.05, part=part)
    hand(np.add(Wr, d2*.3), d2, (-s*.3, 1, 0), col=W_, part=(0, 1, 0, 0) if s < 0 else (0, 0, 1, 0), flat=(s, 0, .25), k=1.18, curl=.9 if s > 0 else .45)

def helmet():
    Z = 37.4
    def f(u, v, z):
        d = E(u, v, z, (0, -.2, Z), (4.9, 4.9, 4.8))
        d = smax(d, -E(u, v, z, (0, .3, Z - .4), (4.15, 4.2, 4.1)), .1)                  # hollow
        d = smax(d, -E(u, v, z, (0, 4.6, Z - 1.3), (3.5, 3.2, 3.25)), .15)               # the face's opening
        return smax(d, 33.4 - z, .1)
    with ext(part=(1, 0, 0, 0)):
        S('smooth', f, (-5.5, -5.6, 32.8), (5.5, 5.2, 43), .18, W_, ratio=.1)
        S('smooth', strip(f, lambda u, v, z: np.abs(z - 39.9) - .45, .2, .4), (-5.6, -5.7, 38), (5.6, 5.4, 42), .16, ORANGE, ratio=.06)
        sweep('metal', [(3.55*math.cos(a), -.2 + 4.85*math.sqrt(max(.05, 1 - (3.55*math.cos(a)/4.9)**2 - ((-1.3 + 3.3*math.sin(a))/4.8)**2)), Z - 1.3 + 3.3*math.sin(a)) for a in np.linspace(0, 6.283, 33)[:-1]], circ(.34, 8), (0, 1, 0), STEEL, closed=True)
        for s in (-1, 1):
            cyl('metal', (s*4.75, -.6, 36.2), 1.5, .8, 18, .3, STEEL, 'u'); cyl('smooth', (s*5.2, -.6, 36.2), .8, .5, 14, .15, DARK, 'u')
        box('smooth', -1.6, 1.6, 1.4, 3.6, 41.5, 43, GREY, .5, seg=2)                    # the headlamp
        cyl('metal', (0, 3.7, 42.3), 1.0, .5, 18, .12, STEEL, 'v')
        with ext(e=.6): cyl('smooth', (0, 4.05, 42.3), .72, .3, 16, .08, '#fff4d0', 'v')
    lathe('metal', [(2.4, 0), (3.6, .1), (3.75, .8), (3.0, 1.2), (2.4, 1.1)], 32, (0, -.15, 32.5), STEEL)
    lathe('smooth', [(3.02, 0), (3.3, .2), (3.02, .42)], 32, (0, -.15, 33.6), ORANGE)

def watch():
    legs = [(s, (s*2.4, -.1, 18), (s*2.9, .15, 10.4), (s*3.2, -.1, 3.6)) for s in (-1, 1)]
    torso = torso_field(.6); lo, hi = (-7.6, -5.6, 17), (7.6, 5.6, 34.5)
    with ext(tint=0):
        trousers_(legs)
        S('cloth', torso, lo, hi, .3, BLUE, ratio=.05)
        g = strip(torso, lambda u, v, z: np.maximum(21.6 - z, z - 32), .34, .75)
        S('cloth', g, lo, hi, .22, BLUE, ratio=.045, colf=lambda P: hexc(BLUE)*(1 - .5*line(P[:, 0], .1)*(P[:, 1] < 0))[:, None])
        S('leather', strip(torso, lambda u, v, z: np.abs(z - 21.2) - .8, .55, .85), lo, hi, .22, DARK, ratio=.05)
    box('metal', -1.2, 1.2, surf(torso, 0, 21.2) + .2, surf(torso, 0, 21.2) + 1.3, 20.2, 22.2, STEEL, .3)
    v = surf(g, 0, 26.6)                                                             # the chest control box
    box('smooth', -2.8, 2.8, v - .5, v + 1.4, 24.6, 28.8, W_, .6, seg=2); box('smooth', -1.9, .5, v + 1.0, v + 1.6, 26.6, 28.1, '#08202c', .15)
    with ext(e=.45): box('smooth', -1.6, .1, v + 1.45, v + 1.72, 27.1, 27.6, '#5ad8ff', .05)
    cyl('smooth', (1.6, v + 1.5, 27.4), .5, .6, 14, .12, '#ff3a20', 'v'); [cyl('metal', (u, v + 1.5, 25.6), .55, .6, 14, .12, STEEL, 'v') for u in (-1.5, 0, 1.5)]
    for s in (-1, 1):
        sweep('leather', [(s*3.1, surf(torso, s*3.1, z) + .5, z) for z in (23, 25, 27, 29, 31)] + [(s*3.2, -.3, 32.3), (s*3.1, -3.4, 30.6)], [(-.6, -.2), (.6, -.2), (.6, .2), (-.6, .2)], (1, 0, 0), GREY)
        tube('smooth', [(s*2.6, v + .3, 25.4), (s*4.8, v - 1.2, 24.6), (s*5.0, -2.4, 26), (s*3.6, -4.6, 26.4)], .45, 8, STEEL, 5, 1)
    vb = surf(torso, 0, 27, True)                                                    # the life-support pack
    box('smooth', -4.8, 4.8, vb - 4.0, vb + .3, 21.4, 33, W_, 1.2, seg=3); box('smooth', -3.3, 3.3, vb - 4.4, vb - 3.8, 25.2, 31, STEEL, .5, seg=2); box('smooth', -2.4, 2.4, vb - 4.65, vb - 4.2, 26.6, 29.6, '#0a0c12', .3)
    pane(0, vb - 4.7, 28.1, 1.5, .8, True)                                           # the watch's own amber
    box('smooth', -4.9, 4.9, vb - 4.05, vb - 1.0, 22.6, 23.6, ORANGE, .3)
    for s in (-1, 1): cyl('metal', (s*2.6, vb - 4.2, 23.2 + 1.0), .7, 1.4, 16, .25, GREY)
    tube('metal', [(3.6, vb - 2.6, 32.8), (3.9, vb - 2.9, 37.5)], .22, 6, DARK, 2); cyl('smooth', (3.9, vb - 2.9, 37.9), .45, .8, 10, .2, ORANGE)
    sleeve_(-1, (-6.1, -.1, 30.8), (-8.0, -.3, 24.8), np.array((-8.8, 1.0, 19.2)))
    sleeve_(1, (6.1, -.1, 30.8), (8.3, .2, 24.8), np.array((8.9, 2.6, 20.4)))
    with ext(part=(0, 0, 1, 0)):                                                     # the hand lamp
        cyl('metal', (9.4, 4.2, 18.6), 1.15, 3.6, 18, .35, GREY, 'v'); cyl('metal', (9.4, 6.4, 18.6), 1.75, 1.1, 22, .3, STEEL, 'v'); cyl('smooth', (9.4, 3.4, 18.6), 1.3, .9, 18, .2, ORANGE, 'v')
        with ext(e=.62): cyl('smooth', (9.4, 7.0, 18.6), 1.35, .35, 22, .1, '#fff4d0', 'v')
    head(33.0, headset=False)
    helmet()
    for s in (-1, 1):
        boot(s, s*3.25, -.1)
        lg = leg_field(s, *legs[(s + 1)//2][1:])
        S('cloth', strip(lg, lambda u, v, z: np.abs(z - 7.6) - .6, .3, .55), (s*3.2 - 2.6, -2.8, 6), (s*3.2 + 2.6, 2.8, 9), .2, ORANGE, ratio=.06, part=ramp_leg)
        S('cloth', strip(lg, lambda u, v, z: np.maximum(np.abs(z - 11) - 1.4, .8 - v), .5, .8), (s*3 - 2.6, -1, 9), (s*3 + 2.6, 3.4, 13), .2, W_, ratio=.07, part=ramp_leg)

def trousers_(legs):
    fs = [leg_field(*l) for l in legs]
    f = lambda u, v, z: smin(smin(fs[0](u, v, z), fs[1](u, v, z), .25), smin(E(u, v, z, (0, -.15, 18.6), (4.6, 3.05, 3.1)), E(u, v, z, (0, -.1, 20.6), (4.1, 2.75, 1.9)), .8), .9)
    S('cloth', f, (-6.8, -3.6, 2), (6.8, 3.8, 22.5), .3, BLUE, ratio=.05, part=ramp_leg, colf=lambda P: hexc(BLUE)*(1 - .4*line(P[:, 0], .12)*(P[:, 2] > 16))[:, None])
