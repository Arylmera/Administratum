# The throne and the desk of the hall's master, drawn for the 3D Anime view, and what magos.py shares with them.
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *
import cloth as C, figures as P
from figures import ramp
from furniture import candle, cogskull, seal

ROBE, DEEP, UNDER, TRIM, BRASS, GUN, GUN2, BLACK = '#701218', '#470b13', '#221720', '#a47a36', '#976c32', '#4a4e5c', '#70737f', '#0b0809'
OAK, DARKOAK, BLACKOAK, VELVET, STONE, VELLUM = '#5c3824', '#3b2418', '#261813', '#3a1016', '#726b66', '#e3d3ac'

def B(u, v, z): return (float(u), float(-v), float(z))  # a point in (u, v, z) for a panel or an sdf (Blender's axes)
def shade(k): return lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., k)[:, None]
def ridge(x): x = x - np.floor(x); return np.where(x < .68, x/.68, (1-x)/.32)*2-1  # a pleat: a long face and a short one

def seg(a, b, r0, r1, col=GUN):  # a long tapered girder, six-sided, a brass line along it
    a, b = np.array(a, float), np.array(b, float); d = b-a
    pts = [tuple(a+d*t) for t in (0, .14, .22, .9, 1)]
    hexa = [(1, 0), (.55, .8), (-.55, .8), (-1, 0), (-.55, -.8), (.55, -.8)]
    sweep('smooth', pts, hexa, (0, 1, 0) if abs(d[1]) < abs(d[0])+abs(d[2]) else (0, 0, 1), col, rad=[r0*.72, r0*1.12, r0, r1, r1*.7], jit=0)
    side = np.cross(d/np.linalg.norm(d), (0, 1, 0)); side /= np.linalg.norm(side)
    sweep('metal', [tuple(a+d*t+np.array((0, 1, 0))*((r0+(r1-r0)*t)*.95)) for t in (.24, .86)], [(-.22, -.22), (.22, -.22), (.22, .22), (-.22, .22)], (0, 1, 0), BRASS, jit=0)


# ---------------------------------------------------------------- the throne: tall, gothic, slender, dark
def throne():
    c = 20
    box('stone', 2.5, 37.5, .6, 23.4, 0, 1.6, STONE, .45); box('stone', 4.5, 35.5, 1.8, 22, 1.6, 3.1, '#837b74', .45)
    box('wood', 8, 32, 3.6, 18.6, 3, 10.6, DARKOAK, .5); box('wood', 7.4, 32.6, 3.2, 19.4, 10.2, 11.4, OAK, .35)
    box('cloth', 9, 31, 4.6, 18.4, 11.2, 12.4, VELVET, .6, seg=2)
    # the back: one narrow pointed arch, dark, a thin brass line round it
    o = arch(25, 3.2, 19.7, 10, c); assert max(z for x, z in o) < 41.6
    prism('wood', o, 1.2, 3.0, .35, BLACKOAK)
    i = [(c+(x-c)*.84, 3.2+(z-3.2)*.95) for x, z in o]
    ring('metal', [(c+(x-c)*.9, 3.2+(z-3.2)*.975) for x, z in o], i, 2.9, 3.45, BRASS)
    prism('cloth', i, 2.8, 3.25, 0, VELVET)
    # its back, seen from the hall's east: a raised frame, a mullion, a cog
    ring('wood', o, [(c+(x-c)*.8, 3.2+(z-3.2)*.93) for x, z in o], .55, 1.3, OAK)
    box('wood', c-.9, c+.9, .7, 1.35, 3.4, 27.5, OAK, .25)
    with at(tr(c, .75, 29.5)):
        G = gear(4.2, 10, .2); ring('metal', G, [(a*.66, b*.66) for a, b in gear(4.2, 10, 0)], -.35, .45, BRASS); prism('wood', [(0, -1.7), (1.4, 0), (0, 1.7), (-1.4, 0)], -.2, .5, .2, OAK)
    for s in (-1, 1):  # two slender shafts with their spires, a flying rib to each
        u = c + s*16.3
        box('wood', u-1.55, u+1.55, 1.3, 4.3, 3, 30.5, DARKOAK, .35); box('wood', u-.8, u+.8, 3.9, 4.6, 6, 28, OAK, .2)
        for z in (3, 17.4, 30): box('metal', u-1.85, u+1.85, 1.0, 4.9, z, z+1.0, BRASS, .25)
        lathe('wood', [(1.75, 31), (1.5, 32), (.16, 40.6)], 6, (u, 2.8, 0), BLACKOAK, jit=0); lathe('metal', [(.1, 40.2), (.55, 40.8), (.06, 41.9)], 8, (u, 2.8, 0), BRASS, jit=0)
        sweep('wood', [(c+s*9.4, 2.1, 29.5), (c+s*12.6, 2.1, 27.0), (u-s*.9, 2.1, 22.4)], [(-.45, -.8), (.45, -.8), (.45, .8), (-.45, .8)], (0, 1, 0), DARKOAK, jit=0)
        # an arm: a thin rail on two posts, a brass knob
        a = c + s*12.6
        for v in (5.4, 18.6): box('wood', a-.85, a+.85, v-.85, v+.85, 3, 17.6, DARKOAK, .35)
        box('wood', a-1.35, a+1.35, 3.6, 20, 17.4, 19, OAK, .45)
        lathe('metal', [(.3, 0), (1.1, .4), (1.25, 1.1), (.8, 1.9), (.06, 2.2)], 14, (a, 19.6, 17.4), BRASS, jit=0)

# ---------------------------------------------------------------- the desk: long, severe, few large things on it
def lord_desk():
    T = 17.5
    box('wood', 0, 88, 0, 26, T-1.5, T, OAK, .45); box('wood', 1.2, 86.8, 1, 25, T-2.6, T-1.4, BLACKOAK, .3)
    box('metal', 3, 85, 25.7, 26.3, T-1.05, T-.45, BRASS, .12)
    for a, b in ((2.5, 16), (72, 85.5)):  # two heavy ends
        box('wood', a, b, 2, 24.6, 2, T-2.4, DARKOAK, .6); box('wood', a-.7, b+.7, 1.4, 25.4, 0, 2.1, BLACKOAK, .5)
        o = arch((b-a)*.56, 4, 9.2, 8, (a+b)/2); prism('wood', o, 24.4, 24.95, 0, BLACKOAK); ring('wood', [((a+b)/2+(x-(a+b)/2)*1.18, 3.4+(z-4)*1.08) for x, z in o], o, 24.4, 25.3, OAK)
    box('wood', 15.5, 72.5, 19.6, 21, 3.4, T-2.4, DARKOAK, .2)  # the long front between them, set back
    for u in np.linspace(24, 64, 5): box('wood', u-.7, u+.7, 20.8, 21.7, 3.4, T-2.4, BLACKOAK, .25)
    box('wood', 15.5, 72.5, 19.9, 22, 2.4, 4.2, OAK, .35)
    cogskull(44, 22.0, 9.4, 4.6)
    # one great ledger, open, its two leaves arched; a ribbon
    with at(tr(34, 13, T), rot('z', .06)):
        box('leather', -11.5, 11.5, -8, 8, 0, .9, '#4a1014', .3)
        for s in (-1, 1):
            W = [(0, 1.0), (1.2, 2.5), (4, 2.6), (10.8, 1.5)]
            poly = [(s*x, z) for x, z in W] + [(s*10.8, .8), (s*.05, .8)]
            prism('parch', poly if s < 0 else poly[::-1], -7.2, 7.2, .12, VELLUM, jit=0)
        box('cloth', -.45, .45, -7.4, 8.6, 2.0, 2.45, '#8f1a14', .1)
    # a block of three great tomes
    for i, (col, l, w, rz) in enumerate((('#3c4a34', 13, 11, .1), ('#5a1418', 12, 10, -.14), ('#2c2c48', 10.5, 9, .22))):
        with at(tr(11, 11.5, T+i*1.45), rot('z', rz)):
            box('leather', -l/2, l/2, -w/2, w/2, 0, 1.4, col, .3); box('parch', -l/2+.5, l/2+.12, -w/2+.3, w/2-.3, .3, 1.1, VELLUM, .05)
            box('metal', -l/2-.12, -l/2+.8, -w/2-.1, w/2+.1, -.02, 1.45, BRASS, .15)
    # an inkwell and its long quill
    with at(tr(52, 9, T)):
        lathe('metal', [(2.0, 0), (2.3, .4), (2.0, 1.8), (1.1, 2.3), (1.2, 2.8), (.6, 2.9)], 18, (0, 0, 0), BRASS)
        sweep('smooth', [(0, 0, 2.2), (1.8, -.6, 3.8), (4.6, -1.4, 4.9), (8.4, -2.2, 5.0)], [(1, 0), (0, .18), (-1, 0), (0, -.18)], (0, 0, 1), '#e8dfc8', rad=[.15, .7, 1.25, .05], jit=0)
    # one candle group by the light that the hall lays there, on a broad dish
    lathe('metal', [(4.2, 0), (4.5, .5), (3.4, .7), (.4, .75)], 24, (64, 15, T), BRASS)
    candle(63.4, 15.4, T+.7, 2.5, 1.35); candle(66.2, 14, T+.7, 1.7, .95); candle(64.6, 17.6, T+.7, 1.1, .85)
    # a long scroll let down over the front, its seal
    box('parch', 71.0-6, 71.0+1, 4, 22, T, T+.35, VELLUM, .08)
    with at(tr(78, 13, T), rot('z', -.12)):
        cyl('parch', (0, 0, 1.5), 1.5, 12, 18, .25, VELLUM, 'v'); [cyl('metal', (0, k*6.3, 1.5), 1.0, .9, 14, .2, BRASS, 'v') for k in (-1, 1)]
        cyl('cloth', (0, 0, 1.5), 1.62, 1.3, 18, .2, '#8f1a14', 'v')
