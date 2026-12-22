# The adept: a small white robot that hovers, a glass with one eye, two grippers, a thruster under it.
# Slots: 2 its white shell (grey for a novice), 1 the side and back plates (gold at high rank), 3 borders, 4 the department's colour.
from orbital_people_head import *

W_, ORANGE, GREY, STEEL, CYAN = '#d8dce2', '#ff7a1a', '#5a5e68', '#a8aeb8', '#5ad8ff'
CZ = 20.0

def adept():
    ball = lambda u, v, z: E(u, v, z, (0, 0, CZ), (6.6, 6.2, 6.6))
    def shell(u, v, z):
        d = smax(ball(u, v, z), -E(u, v, z, (0, 6.6, CZ + 1.3), (4.9, 2.6, 3.5)), .35)   # the visor's recess
        d = smax(d, -(np.abs(z - CZ + 2.6) - .14 + 6 * np.maximum(0, -ball(u, v, z) - .45)), .06)   # a seam below
        return smax(d, -(np.abs(u) - .12 + 6*np.maximum(0, -ball(u, v, z) - .35) + 9*(v > -1)), .05)
    with ext(tint=2/4): S('smooth', shell, (-7.2, -6.8, 13), (7.2, 6.8, 27.2), .22, ratio=.075)
    f = lambda u, v, z: E(u, v, z, (0, 3.4, CZ + 1.3), (4.5, 2.3, 3.1))                  # the glass: the model's storm in it
    with ext(e=STORM): S('smooth', f, (-5, 1, CZ - 2.2), (5, 6.2, CZ + 4.8), .2, ratio=.08)
    sweep('metal', [(4.75*math.cos(a), surf(ball, 4.75*math.cos(a), CZ + 1.3 + 3.35*math.sin(a)) + .05, CZ + 1.3 + 3.35*math.sin(a)) for a in np.linspace(0, 6.283, 41)[:-1]], circ(.36, 8), (0, 1, 0), DARK, closed=True)
    v = surf(f, 0, CZ + 1.4)
    with ext(e=.55):
        sweep('smooth', [(1.3*math.cos(a), v + .12, CZ + 1.4 + 1.3*math.sin(a)) for a in np.linspace(0, 6.283, 25)[:-1]], circ(.24, 6), (0, 1, 0), '#eaffff', closed=True)
        cyl('smooth', (0, v + .1, CZ + 1.4), .55, .4, 16, .12, '#eaffff', 'v')
    for tint, col, z0, h, g, rank in ((3/4, '#ffffff', CZ - 3.6, .5, .28, 0), (4/4, '#ffffff', CZ - 4.75, .32, .25, 0), (3/4, '#ffffff', CZ + 5.0, .28, .24, 2)):
        with ext(tint=tint, rank=rank): S('smooth', strip(ball, lambda u, v, z, z0=z0, h=h: np.abs(z - z0) - h, g, .5), (-7.2, -6.8, z0 - 1), (7.2, 6.8, z0 + 1), .18, col, ratio=.06)
    for s, p in ((-1, (0, 1, 0, 0)), (1, (0, 0, 1, 0))):
        with ext(tint=1/4):                                                          # the side plate, its own shell
            S('smooth', strip(ball, lambda u, v, z, s=s: E(u*s, v, z, (6.4, -.4, CZ + .8), (2.6, 3.2, 3.2)), .6, .8), (s*4.6 - 2.6, -4.6, CZ - 3), (s*4.6 + 2.6, 4, CZ + 5), .18, ratio=.08)
        cyl('metal', (s*7.3, -.4, CZ + .8), 1.35, .9, 18, .3, DARK, 'u'); cyl('smooth', (s*7.8, -.4, CZ + .8), .6, .4, 12, .12, ORANGE, 'u')
        with ext(part=p):
            E_, H_ = (s*9.0, .8, CZ - 2.3), (s*8.3, 3.8, CZ - 4.6)
            tube('metal', [(s*7.2, -.2, CZ + .2), (s*8.6, -.1, CZ - .4), E_], .55, 8, STEEL, 3); cyl('smooth', E_, 1.0, 1.5, 16, .35, W_, 'u')
            tube('metal', [E_, (s*9.0, 2.3, CZ - 3.8), H_], .48, 8, STEEL, 3); cyl('metal', H_, .95, 1.1, 16, .25, DARK, 'v')
            for t in (-1, 1): sweep('metal', cat([(H_[0] + t*.5, H_[1] + .3, H_[2]), (H_[0] + t*1.25, H_[1] + 1.5, H_[2] - .2), (H_[0] + t*.35, H_[1] + 2.6, H_[2] - .4)], 5), circ(.34, 6), None, GREY, rad=[1 - .045*i for i in range(11)])
    vb = surf(ball, 0, CZ + .6, True)                                                 # the back: a hatch in the plates' colour, vents, the model's lamp
    with ext(tint=1/4): S('smooth', strip(ball, lambda u, v, z: np.maximum(E(u, v, z, (0, -6, CZ + .8), (3.3, 3, 3.6)), v + 2), .45, .7), (-4, -7.4, CZ - 3.4), (4, -2, CZ + 5), .18, ratio=.08)
    for i in range(3): box('metal', -1.8, 1.8, vb - .95, vb - .35, CZ - 1.4 + i*.75, CZ - 1.0 + i*.75, DARK, .12)
    with ext(e=STORM): box('smooth', -1.5, 1.5, vb - 1.0, vb - .35, CZ + 1.7, CZ + 3.1, '#ffffff', .4, jit=0)
    for r in (1, 2, 3):
        with ext(rank=r): cyl('smooth', ((r - 2)*1.25, surf(ball, (r - 2)*1.25, CZ - 2.0, True) - .35, CZ - 2.0), .42, .4, 12, .1, '#eef2f8', 'v')
    lathe('metal', [(1.9, 0), (1.6, .5), (.8, .8), (.35, .9)], 22, (0, -.4, CZ + 6.35), STEEL)
    tube('metal', [(1.6, -1.2, CZ + 6.2), (2.2, -1.5, CZ + 8), (2.4, -1.6, CZ + 9.4)], .2, 6, GREY, 3)
    with ext(e=.45): lathe('smooth', [(.1, -.6), (.5, -.4), (.66, 0), (.5, .4), (.1, .6)], 14, (2.4, -1.6, CZ + 9.8), '#ff4a2a')
    with ext(tint=3/4, rank=3):                                                      # the high rank's crest: a fin and a ring over it
        prism_ = [(-3.2, -.2), (-2.2, 2.3), (1.4, 2.9), (2.2, -.1)]
        sweep('metal', [(0, a, CZ + 6.3 + b) for a, b in prism_], [(-.28, -.28), (.28, -.28), (.28, .28), (-.28, .28)], (1, 0, 0), '#ffffff')
        sweep('metal', [(4.6*math.cos(a), -.4 + 4.6*math.sin(a), CZ + 7.4) for a in np.linspace(0, 6.283, 41)[:-1]], circ(.3, 8), (0, 0, 1), '#ffffff', closed=True)
    lathe('metal', [(.4, 11.6), (2.3, 11.8), (3.0, 12.6), (3.4, 13.8), (2.6, 14.1)], 26, (0, 0, 0), DARK)
    lathe('smooth', [(2.95, 12.55), (3.3, 12.85), (3.2, 13.2)], 26, (0, 0, 0), ORANGE)
    with ext(e=.55): lathe('smooth', [(.15, 8.6), (.9, 9.6), (1.7, 10.9), (1.9, 11.65), (.3, 11.9)], 22, (0, 0, 0), CYAN)
