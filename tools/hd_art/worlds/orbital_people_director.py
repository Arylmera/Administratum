# The flight director, the hall's master: the white suit with its stripes and chest console, and the white robotic arm at his side.
import orbital_people_body as B
from orbital_people_scribe import *

W_, ORANGE, BLUE, BLUE2, GREY, STEEL, GOLD_ = '#d8dce2', '#ff7a1a', '#2a5ab8', '#6a9ae0', '#5a5e68', '#a8aeb8', '#ffc83a'
K = 1.16

def sleeve_(s, Sh, El, Wr):
    part = lambda W: np.pad(np.clip((33 - .2 - W[:, 2]) / 2.4, 0, 1)[:, None], ((0, 0), (1 if s < 0 else 2, 2 if s < 0 else 1)))
    d1 = np.subtract(El, Sh) / np.linalg.norm(np.subtract(El, Sh)); d2 = np.subtract(Wr, El) / np.linalg.norm(np.subtract(Wr, El))
    al = lambda u, v, z, A, d: (u - A[0])*d[0] + (v - A[1])*d[1] + (z - A[2])*d[2]
    def f(u, v, z):
        d = smin(C(u, v, z, Sh, El, 2.05, 1.6), C(u, v, z, El, Wr, 1.65, 1.3), .5)
        e = al(u, v, z, El, d2); d += .22*np.sin(e*4.0 + u*.6 + v) * bump(e, 1.2)
        return smin(d, C(u, v, z, (s*3.6, 0, 26.6), Sh, 1.7, 2.0), .8)
    P = np.array([Sh, El, Wr, (s*3.6, 0, 26.6)]); lo, hi = P.min(0) - 2.9, P.max(0) + 2.9
    S('cloth', f, lo, hi, .26, W_, ratio=.06, part=part, colf=lambda P, : hexc(W_)*(1 - .25*np.clip(np.sin(al(P[:, 0], -P[:, 1], P[:, 2], El, d2)*4.0), 0, 1)*bump(al(P[:, 0], -P[:, 1], P[:, 2], El, d2), 1.3))[:, None])
    for A, d, a, b, col, g in ((Sh, d1, 2.0, 2.9, BLUE, .34), (Sh, d1, 3.2, 4.1, ORANGE, .34), (Wr, d2, -1.9, -1.35, GOLD_, .3), (Wr, d2, -1.0, -.45, GOLD_, .3), (Wr, d2, -.1, .6, GREY, .45)):
        S('cloth', strip(f, lambda u, v, z, A=A, d=d, a=a, b=b: np.maximum(a - al(u, v, z, A, d), al(u, v, z, A, d) - b), g, .6), lo, hi, .2, col, ratio=.05, part=part)
    hand(np.add(Wr, d2*.3), d2, (-s*.3, 1, 0), part=(0, 1, 0, 0) if s < 0 else (0, 0, 1, 0), flat=(s, 0, .25), k=1.02)

def seat():
    lathe('metal', [(.4, 0), (6.6, .2), (6.8, 1.0), (5.6, 1.8), (2.4, 2.4), (.4, 2.5)], 24, (0, -1, 0), DARK)
    cyl('metal', (0, -1, 7), 1.9, 10, 16, .4, STEEL); cyl('metal', (0, -1, 5.4), 2.3, 1.2, 16, .3, ORANGE)
    box('leather', -6.6, 6.6, -6.4, 3.2, 11.8, 14.4, DARK, 1.0, seg=2)
    box('smooth', -5.6, 5.6, -9.8, -8.2, 13, 27, W_, .8, seg=2); box('leather', -4.4, 4.4, -8.3, -7.6, 15, 26, DARK, .3)
    box('smooth', -1.2, 1.2, -10.3, -9.6, 14.5, 26, ORANGE, .2)
    for s in (-1, 1):
        box('smooth', s*7.9 - 1.2, s*7.9 + 1.2, -6, 2.6, 19.4, 21, W_, .6, seg=2); box('metal', s*7.9 - .55, s*7.9 + .55, -5, -3.8, 13, 19.6, STEEL, .2)
        box('metal', s*7.2 - 1, s*7.2 + 1, -5.2, -3.6, 12.6, 14, STEEL, .2)
        with ext(e=.45): box('smooth', s*7.9 - .5, s*7.9 + .5, 2.5, 2.95, 19.8, 20.6, '#5ad8ff', .12)

def body():
    dz = -2.5; torso = torso_field(dz); legs = [(s, (s*2.3, -.3, 15), (s*3.0, 7.0, 14.8), (s*3.1, 7.7, 4.0)) for s in (-1, 1)]
    f = trousers(legs, dz, True, ratio=.05)   # white, by the field's own paint
    for s, hip, knee, ankle in legs:
        lg = leg_field(s, hip, knee, ankle, True)
        for z, col in ((8.6, ORANGE), (7.3, BLUE)):
            S('cloth', strip(lg, lambda u, v, zz, z=z: np.abs(zz - z) - .45, .3, .55), (s*3.1 - 2.6, 4, z - 1), (s*3.1 + 2.6, 11, z + 1), .2, col, ratio=.06)
        pocket(lg, s, (s*2.9, surf(lg, s*2.9, 10.8), 10.9), 1.1, 1.0)
        boot(s, s*3.1, 7.7, .4, (0, 0, 0, 0))
    lo, hi = (-7.5, -5.6, 14.5), (7.5, 5.6, 31)
    S('cloth', torso, lo, hi, .3, W_, ratio=.06)
    jacket = lambda u, v, z: np.maximum(19.2 - z, z - 29.4)
    g = strip(torso, jacket, .36, .8)
    S('cloth', g, lo, hi, .22, W_, ratio=.055, colf=lambda P: hexc(W_)*(1 - .5*line(P[:, 0], .1)*(P[:, 1] < 0) - .3*line(np.abs(P[:, 0]) - 3.7, .1))[:, None])
    for z, col, h in ((27.2, BLUE2, .42), (26.3, BLUE, .42), (25.2, ORANGE, .55), (19.6, GOLD_, .4)):
        S('cloth', strip(g, lambda u, v, zz, z=z, h=h: np.abs(zz - z) - h, .24, .5), lo, hi, .18, col, ratio=.045)
    S('leather', strip(torso, lambda u, v, z: np.abs(z - 18.4) - .75, .5, .8), lo, hi, .22, DARK, ratio=.05)
    box('metal', -1.3, 1.3, surf(torso, 0, 18.4) + .1, surf(torso, 0, 18.4) + 1.2, 17.6, 19.3, GOLD_, .3)
    v = surf(g, 0, 22.5)                                                             # the chest console
    box('smooth', -2.9, 2.9, v - .5, v + 1.1, 20.4, 24.4, STEEL, .5, seg=2); box('screen' if False else 'smooth', -1.9, 1.9, v + .7, v + 1.25, 21.6, 23.8, '#08202c', .15)
    with ext(e=.45):
        for i, (a, b) in enumerate(((-1.6, .6), (-1.6, 1.4), (-1.6, -.2))): box('smooth', a, b, v + 1.1, v + 1.35, 23.2 - i*.55, 23.45 - i*.55, '#5ad8ff', .05)
    for u, col in ((-2.1, '#ff3a20'), (-1.1, '#ffc83a'), (1.1, '#5ad8ff'), (2.1, '#3a8a4a')): cyl('smooth', (u, v + 1.15, 21.0), .36, .5, 10, .1, col, 'v')
    for s in (-1, 1):
        tube('smooth', [(s*2.8, v + .2, 21), (s*4.4, v - .5, 19.9), (s*4.9, -.2, 20.4), (s*3.4, -3.4, 21.6)], .42, 8, GREY, 5, 1)
        box('smooth', s*5.2 - 1.7, s*5.2 + 1.7, -1.9, 1.7, 29.2, 30.4, STEEL, .5, seg=2); box('metal', s*5.4 - 1.3, s*5.4 + 1.3, -1.4, 1.2, 30.3, 30.9, GOLD_, .25)
    lathe('metal', [(2.0, 0), (3.2, .1), (3.35, .7), (2.7, 1.15), (2.0, 1.0)], 30, (0, -.1, 28.9), STEEL)  # the neck ring
    lathe('smooth', [(2.62, 0), (2.9, .2), (2.62, .42)], 30, (0, -.1, 30.0), ORANGE)
    patch(g, 27.0); vb = surf(g, 0, 23, True)                                        # the pack on his back
    box('smooth', -4.2, 4.2, vb - 1.6, vb + .2, 19.6, 25.4, W_, .8, seg=2); box('smooth', -3, 3, vb - 1.9, vb - 1.4, 20.6, 24.4, STEEL, .3)
    with ext(e=.45): box('smooth', -2.2, 2.2, vb - 2.15, vb - 1.8, 23.3, 23.8, '#5ad8ff', .08)
    for s in (-1, 1): sleeve_(s, (s*5.8, -.1, 27.5), (s*7.4, 1.2, 21.8), np.array((s*6.2, 6.4, 19.4)))
    head(30.0, part=(1, 0, 0, 0))
    with ext(part=(1, 0, 0, 0)):                                                     # grey at the temples
        for s in (-1, 1):
            for i in range(3): tube('smooth', [(s*3.2, 1.2 - i*.5, 35.8 + i*.35), (s*3.55, -.6 - i*.4, 35.9 + i*.3), (s*3.1, -2.4 - i*.2, 35.3 + i*.3)], .16, 5, '#a8aeb8', 4)

def joint(c, r, w):
    cyl('smooth', c, r, w, 22, .5, W_, 'v')
    for s in (-1, 1):
        cyl('metal', (c[0], c[1] + s*w/2, c[2]), r*.68, .5, 20, .14, DARK, 'v'); cyl('metal', (c[0], c[1] + s*(w/2 + .2), c[2]), r*.28, .4, 12, .1, ORANGE, 'v')
        for i in range(6): a = i*math.pi/3; cyl('metal', (c[0] + r*.48*math.cos(a), c[1] + s*(w/2 + .22), c[2] + r*.48*math.sin(a)), .2, .3, 8, .06, STEEL, 'v')

def beam(a, b, r0, r1):
    a, b = np.array(a, float), np.array(b, float); P = [a + (b - a)*t for t in (0, .08, .16, .5, .84, .92, 1)]
    sweep('smooth', P, circ(1, 16), None, W_, rad=[r0*.8, r0*.82, r0, (r0 + r1)/2, r1, r1*.82, r1*.8])
    for t, col in ((.3, ORANGE), (.72, GREY)):
        sweep('smooth', [a + (b - a)*(t - .035), a + (b - a)*(t + .035)], circ(1, 16), None, col, rad=[(r0 + (r1 - r0)*t)*1.1]*2)

def robot():
    base, mid, top, wr = (-19.5, 2, 6.4), (-20.5, 1.5, 29), (-15.5, 1, 49), (-10.6, 5.6, 45.5)
    lathe('metal', [(.4, 0), (5.4, .2), (5.5, 1.6), (4.6, 2.2), (4.4, 3.4), (3.0, 4.0), (.4, 4.1)], 30, (-19.5, 2, 0), DARK)
    lathe('smooth', [(4.62, 2.35), (4.75, 2.8), (4.62, 3.25)], 30, (-19.5, 2, 0), ORANGE); cyl('smooth', (-19.5, 2, 5), 2.9, 2.4, 22, .5, W_)
    for i in range(8): a = i*math.pi/4; cyl('metal', (-19.5 + 4.95*math.cos(a), 2 + 4.95*math.sin(a), 1.95), .3, .5, 8, .08, STEEL)
    beam(base, mid, 2.3, 1.9); beam(mid, top, 1.9, 1.55); beam(top, wr, 1.4, 1.1)
    for c, r, w in ((base, 2.7, 5.2), (mid, 2.6, 4.8), (top, 2.2, 4.2), (wr, 1.5, 3.0)): joint(c, r, w)
    tube('leather', [(-21.5, -1.2, 5), (-23.6, -.8, 17), (-23.2, -.6, 30), (-20, -1.6, 43), (-15.5, -1.8, 51), (-11, 1, 48.6), (-9, 2.6, 46)], .42, 8, DARK, 6, 1)
    d = np.array((.42, .62, -.66)); d /= np.linalg.norm(d); h = np.array(wr) + d*3.2
    sweep('metal', [np.array(wr) + d*1, h], circ(1.05, 14), None, STEEL)
    for s in (-1, 1):
        side = np.array((.83, -.55, 0))*s; P = [h - d*.2 + side*.6, h + d*1.1 + side*1.7, h + d*2.8 + side*1.4, h + d*3.9 + side*.45]
        sweep('metal', cat(P, 5), circ(.45, 8), None, DARK, rad=[1 - .5*i/15 for i in range(16)])
    cyl('smooth', tuple(h + np.array((0, 0, 1.0))), .95, 1.5, 16, .25, DARK, 'v')
    with ext(e=.45): cyl('smooth', tuple(h + np.array((0, .8, 1.0))), .55, .3, 14, .08, '#5ad8ff', 'v')

def director():
    seat(); robot()
    with at(sc(K)): body()
