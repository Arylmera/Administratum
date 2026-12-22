# Darwin's laboratory: the palette and the small shapes its pieces share. Walnut, oak, brass, glass, ivory paper.
import math, random
import numpy as np
from kit import *

WAL, WALD, WALL = '#54341e', '#321e10', '#7a5030'
OAK, OAKD, OAKL = '#8a5e34', '#5e3c20', '#a87a48'
BRASS, BRASSH, BRASSD = '#c8963a', '#f0c870', '#7a5418'
IVORY, IVORYD, BONE, INK = '#e8dcc0', '#b8a888', '#ddd0b0', '#1e1a16'
IRON, IRONL, BLACK = '#3c3a3a', '#66646a', '#242226'
GREEN, GREEND, CHALKG = '#2e4a2e', '#1a2e1c', '#28463a'
RED, REDD, BLUE, BLUED = '#8a2a1e', '#5a1008', '#2a3e6a', '#1a2440'
HIDES = [RED, '#2e4a2e', '#2a3e6a', '#6a4428', '#6a2430', '#8a6a3a', '#3a3a3c']
Rn = random.Random(1859)

def ball(mat, u, v, z, r, col, seg=12, n=8):
    lathe(mat, [(max(.04, r*math.sin(math.pi*i/n)), -r*math.cos(math.pi*i/n)) for i in range(n+1)], seg, (u, v, z), col, jit=0)
def hoop(mat, u, v, z, r, t, col, n=24, seg=6):  # a ring standing on a front
    sweep(mat, [(u+r*math.cos(2*math.pi*i/n), v, z+r*math.sin(2*math.pi*i/n)) for i in range(n)], circ(t, seg), (0, 1, 0), col, closed=True)
def flat(mat, u, v, z, r, t, col, n=20, seg=5):  # a ring lying
    sweep(mat, [(u+r*math.cos(2*math.pi*i/n), v+r*math.sin(2*math.pi*i/n), z) for i in range(n)], circ(t, seg), (0, 0, 1), col, closed=True)
def disc(mat, u, v, z, r, t, col, seg=18, bev=.15):  # on a front, its back at v
    cyl(mat, (u, v+t/2, z), r, t, seg, bev, col, 'v')
def turned(u, v, z, h, r, col=WAL, seg=10):  # a turned leg: a square block, a vase, rings, a toe
    lathe('wood', [(r*.45, 0), (r*.75, h*.04), (r*.5, h*.09), (r*.62, h*.16), (r*.9, h*.42), (r, h*.56), (r*.55, h*.7), (r*.85, h*.74), (r*.6, h*.78)], seg, (u, v, z), col)
    box('wood', u-r, u+r, v-r, v+r, z+h*.78, z+h, col, .3)
def panel(u0, u1, z0, z1, v, col=WAL, rim=WALL, t=.9, w=1.1):  # a raised field in a moulded frame, on a front at v
    O = [(u0, z0), (u0, z1), (u1, z1), (u1, z0), (u0, z0)]; I = [(u0+w, z0+w), (u0+w, z1-w), (u1-w, z1-w), (u1-w, z0+w), (u0+w, z0+w)]
    ring('wood', O, I, v-.1, v+t, rim)
    if u1-u0 > 3*w and z1-z0 > 3*w: box('wood', u0+w*1.7, u1-w*1.7, v-.1, v+t*.75, z0+w*1.7, z1-w*1.7, col, min(.5, t*.6))
def knob(u, v, z, r=.7, col=BRASS):  # a brass drawer knob on a front
    lathe('metal', [(r*.9, 0), (r*.9, .25), (r*.3, .35), (r*.7, .9), (r*.4, 1.3)], 7, (u, v, z), col, ax='v')
def plate(u, v, z, w, h, col=BRASS):  # a brass label holder
    box('metal', u-w/2, u+w/2, v, v+.3, z-h/2, z+h/2, col, .1); box('parch', u-w/2+.4, u+w/2-.4, v+.15, v+.4, z-h/2+.3, z+h/2-.3, IVORY, 0)
def drawer(u0, u1, z0, z1, v, col=OAK, knobs=1):
    panel(u0, u1, z0, z1, v, col, WALL, .8, .7)
    for k in range(knobs): knob(u0+(u1-u0)*(k+1)/(knobs+1), v+.7, (z0+z1)/2, min(.7, (z1-z0)*.2))
def jar(u, v, z, h, r, fill='#8aa070', kind=0, seg=8):  # a specimen jar: its liquid, a glass shoulder, a lid or a stopper
    lathe('smooth', [(r*.85, 0), (r, .4), (r, h*.62), (r*.94, h*.68)], seg, (u, v, z), fill, jit=.04)
    lathe('smooth', [(r*.94, h*.68), (r*.6, h*.8), (r*.55, h*.86)], seg, (u, v, z), '#c8d4c0', jit=.03)
    lathe('metal' if kind == 0 else 'wood', [(r*.66, 0), (r*.7, h*.08), (r*.3, h*.12), (r*.3, h*.16), (.05, h*.18)], 7, (u, v, z+h*.84), BRASSD if kind == 0 else '#8a6a3a')
    box('parch', u-r*.55, u+r*.55, v+r*.9, v+r*1.06, z+h*.2, z+h*.44, IVORY, 0)
def tome(u, v, z, l, w, t, rz=0, col=None):  # lying: boards, leaves, a spine to the south with gilt bands
    col = col or Rn.choice(HIDES)
    with at(tr(u, v, z), rot('z', rz)):
        box('leather', -l/2, l/2, -w/2, w/2, 0, t*.2, col, 0); box('leather', -l/2, l/2, -w/2, w/2, t*.8, t, col, 0)
        box('parch', -l/2+.3, l/2-.3, -w/2+.35, w/2-.4, t*.2, t*.8, IVORY, 0); box('leather', -l/2, l/2, w/2-.4, w/2+.15, 0, t, col, 0)
        for x in (-l*.28, l*.28): box('metal', x-.18, x+.18, w/2+.1, w/2+.28, 0, t, BRASS, 0)
def upright(u, v, z, t, d, h, col=None, lean=0):  # a book on a shelf, its spine south
    col = col or Rn.choice(HIDES)
    with at(tr(u, v, z), rot('y', lean)):
        box('leather', -t/2, t/2, -d/2, d/2, 0, h, col, .2)
        for z_ in (h*.18, h*.78): box('metal', -t/2+.05, t/2-.05, d/2-.1, d/2+.12, z_, z_+.35, BRASS, 0)
def sheet(u, v, z, w, l, rz=0, lines=True, col=IVORY):  # a written page, lying flat
    with at(tr(u, v, z), rot('z', rz)):
        box('parch', -w/2, w/2, -l/2, l/2, 0, .12, col, 0)
        if lines:
            for k in range(int(l//1.3)-1): box('smooth', -w/2+.7, w/2-.7-Rn.random()*w*.3, -l/2+1+k*1.3, -l/2+1.3+k*1.3, .1, .16, '#4a3c2c', 0)
def roll(u, v, z, l, r, rz=0, tie=RED, col=IVORY):  # a rolled chart, lying along u, its axis at z + r
    with at(tr(u, v, z+r), rot('z', rz)):
        cyl('parch', (0, 0, 0), r, l, 10, .1, col, 'u')
        for s in (-1, 1): cyl('parch', (s*l/2, 0, 0), r*.55, .25, 8, .03, '#8a7a5a', 'u')
        if tie: cyl('cloth', (l*.12, 0, 0), r*1.05, .9, 10, .1, tie, 'u')
def gaslamp(u, v, z, h, k=1.):  # a brass table gas lamp: foot, stem, burner, opal globe, glass chimney, the flame
    lathe('metal', [(2.1*k, 0), (2.2*k, .5*k), (1.5*k, 1*k), (.6*k, 1.5*k), (.4*k, h*.5), (.8*k, h*.56), (.35*k, h*.66), (1.1*k, h-1.2*k), (1.3*k, h-.6*k), (.9*k, h)], 7, (u, v, z), BRASS)
    disc('metal', u+1.2*k, v-.1, z+h-1.4*k, .5*k, .3, BRASSH, 8, .03)
    with ext(e=1): lathe('smooth', [(.3*k, 0), (.8*k, .9*k), (.65*k, 1.8*k), (.15*k, 3*k)], 6, (u, v, z+h+.2), '#ffd080', jit=0)
    with ext(e=.45): lathe('smooth', [(1.1*k, 0), (1.9*k, 1*k), (2*k, 1.9*k), (1.7*k, 2.5*k)], 8, (u, v, z+h-.2), '#f4d8a0', jit=0)
    lathe('smooth', [(1.1*k, 0), (.85*k, 1.2*k), (1*k, 3*k)], 7, (u, v, z+h+2.3*k), '#c8d4c8', jit=0)
