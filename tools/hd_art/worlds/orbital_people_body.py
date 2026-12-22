# The crew's shared body: fields are written in the piece's own axes (u right, v front, z up).
# Slots (tint k/4): 1 the flight vest (orange at high rank), 2 the suit, 3 borders, 4 the department's colour.
from kit import *

SKIN, HAIR, WHITE, DARK, SILVER = '#e0a888', '#1a1c28', '#d8dce2', '#24262e', '#eef2f8'
HEM = .8

def S(mat, f, lo, hi, h, col='#ffffff', ratio=.2, colf=None, part=None):
    if isinstance(part, tuple): part = lambda W, t=part: np.tile(t, (len(W), 1))
    sdf(mat, lambda X: f(X[0], -X[1], X[2]), (lo[0], -hi[1], lo[2]), (hi[0], -lo[1], hi[2]), h, col, colf=colf, part=part, ratio=ratio)
def uvz(f): return lambda u, v, z: f((u, -v, z))
def C(u, v, z, a, b, r0, r1=None): return cap((u, v, z), a, b, r0, r1)
def E(u, v, z, c, r): return ell((u, v, z), c, r)
def bump(t, w): return np.exp(-(t/w)**2)
def surf(f, u, z, back=False):  # the v where f's front (or back) stands at (u, z)
    v = np.linspace(-20, 20, 801) if back else np.linspace(20, -20, 801); d = f(np.full_like(v, u), v, np.full_like(v, z)); assert (d < 0).any(), ('nothing there', u, z); return float(v[np.argmax(d < 0)])
def strip(f, region, g=.22, t=.7): return lambda u, v, z: smax(smax(f(u, v, z)-g, g-t-f(u, v, z), .06), region(u, v, z), .1)
def shade(marks):  # a painted shade over white cloth: marks (u, v, z) -> how dark, 0..1
    def c(P): return np.ones((len(P), 3)) * (1 - np.clip(marks(P[:, 0], -P[:, 1], P[:, 2]), 0, .8))[:, None]
    return c
def line(t, w=.09): return (np.abs(t) < w).astype(float)

def ramp_arm(side, sh):
    def p(W):
        o = np.zeros((len(W), 4)); o[:, 1 if side < 0 else 2] = np.clip((sh - .2 - W[:, 2]) / 2.2, 0, 1); return o
    return p
def ramp_leg(W):
    o = np.zeros((len(W), 4)); o[:, 3] = HEM * np.clip((17.5 - W[:, 2]) / 13, 0, 1); return o

def creases(u, v, z, at_, gap, amp, w):  # rings of folds about the height at_
    return amp * np.sin((z - at_) * 6.283 / gap + u * .7 + .6 * v) * bump(z - at_, w)

def torso_field(dz=0):
    def f(u, v, z):
        z = z - dz; a = np.abs(u)
        d = smin(E(a, v, z, (0, .1, 27), (5.1, 3.15, 5.2)), E(a, v, z, (0, 0, 21.6), (3.9, 2.65, 4.2)), 1.6)
        d = smin(d, C(a, v, z, (0, -.15, 29.6), (4.7, -.15, 29.3), 1.95, 1.75), 1.2)
        d = smin(d, E(a, v, z, (0, -.15, 18.6), (4.45, 2.9, 3.2)), 1.2)
        d = smin(d, C(a, v, z, (0, -.2, 29), (0, -.1, 32.2), 2.1, 1.7), .9)
        d += creases(u, v, z, 22.6, 1.8, .16, 1.3) * (.4 + .6*bump(a - 3, 2))  # cloth bunched over the belt
        d += .12*np.sin((z + a*1.3)*3.1) * bump(z - 25.5, 1.6) * bump(a - 3.6, 1.3)  # drawn from the armpit
        return d
    return f

def leg_field(side, hip, knee, ankle, seat=False):
    def f(u, v, z):
        d = smin(C(u, v, z, hip, knee, 2.45, 1.95), C(u, v, z, knee, ankle, 1.9, 1.55), .7)
        if not seat:
            back = .45 + .55*(v < knee[1])
            d += creases(u, v, z, knee[2], 1.7, .24, 1.4) * back
            d += creases(u, v, z, ankle[2] + 2, 1.6, .27, 1.3)  # stacked on the boot
            d += .2*np.sin((z + np.abs(u)*1.4)*3.0) * bump(z - 16.2, 1.5) * (v > 0)  # the crotch's folds
        else:
            d += .2*np.sin((v + np.abs(u))*3.2) * bump(v - hip[1] - 1.5, 1.5) * (z > hip[2])
            d += .2*np.sin((v - z)*3.4) * bump(v - knee[1], 1.6) + creases(u, v, z, ankle[2] + 2, 1.6, .22, 1.2)
        return d
    return f

def trousers(legs, dz=0, seat=False, ratio=.2):
    """legs: [(side, hip, knee, ankle)]; one cloth with the seat of the pants, pockets and seams"""
    fs = [leg_field(*l, seat=seat) for l in legs]
    pelvis = lambda u, v, z: smin(E(u, v, z, (0, -.15, 18.4 + dz), (4.35, 2.85, 3.0)), E(u, v, z, (0, -.1, 20.2 + dz), (3.85, 2.55, 1.8)), .8)
    def f(u, v, z): return smin(smin(fs[0](u, v, z), fs[1](u, v, z), .25), pelvis(u, v, z), .9)
    ys = [p[1] for l in legs for p in l[1:]]; zs = [p[2] for l in legs for p in l[1:]]
    lo = (-6.6, min(ys) - 3, min(zs) - 1.5); hi = (6.6, max(ys) + 3, 22 + dz)
    def marks(u, v, z):
        m = .45*line(u, .12)*(z > 16.5 + dz) + .35*(line(z - 19.6 - dz, .5))
        for s, hip, knee, ankle in legs: m += .3*line(u - s*(abs(hip[0]) + 1.55), .11)*(z < 17 + dz)
        if not seat: m += .28*np.clip(np.sin((z - 10)*6.283/1.7 + u*.7 + .6*v), 0, 1)*bump(z - 10, 1.4)
        return m
    S('cloth', f, lo, hi, .3, ratio=ratio, colf=shade(marks), part=None if seat else ramp_leg)
    return f

def pocket(f, s, c, w, h, part=None):  # a cargo pocket on the field f, its flap above; c: its middle (u, v, z)
    u0, v0, z0 = c
    for dz, hh, g, k in ((0, h, .34, .86), (h*.78, h*.3, .52, 1.0)):
        reg = lambda u, v, z, dz=dz, hh=hh: np.maximum(np.maximum(np.abs(u - u0) - w, np.abs(z - z0 - dz) - hh), v0 - v - 1.2)
        S('cloth', strip(f, reg, g, .6), (u0 - w - .6, v0 - 2.5, z0 + dz - hh - .6), (u0 + w + .6, v0 + 3, z0 + dz + hh + .6), .2, ratio=.09,
          colf=shade(lambda u, v, z, k=k: np.full_like(u, 1 - k)), part=part)

def boot(s, u, v, z=0, part=(0, 0, 0, HEM)):
    f = lambda a, b, c: smax(smin(C(a, b, c, (u, v - .15, z + 4.7), (u, v - .1, z + 1.9), 2.05, 1.95), E(a, b, c, (u, v + 1.0, z + 1.35), (1.75, 2.7, 1.45)), .8), z + .45 - c, .1)
    S('smooth', f, (u - 2.6, v - 2.8, z), (u + 2.6, v + 4.2, z + 6.4), .24, WHITE, ratio=.09, part=part,
      colf=lambda P: hexc(WHITE)[None] * np.ones((len(P), 1)) * np.where((np.abs(P[:, 2] - z - 2.55) < .2) | (np.abs(P[:, 2] - z - 5.7) < .3), .25, 1)[:, None])
    S('leather', lambda a, b, c: smax(E(a, b, c, (u, v + .85, z + .7), (1.95, 2.95, 1.3)), np.maximum(c - z - .95, z + .02 - c), .1), (u - 2.6, v - 2.6, z - .2), (u + 2.6, v + 4.4, z + 1.4), .24, DARK, ratio=.09, part=part)
