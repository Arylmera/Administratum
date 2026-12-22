# The great machine (a naturalist's wall cabinet: dials, a green chalk board, a still, an orrery) and the shelves.
import numpy as np
from darwin_kit import *

CHALK, COPPER, GLASS = '#dce4d4', '#b0683a', '#a8c4b8'

def chalk(P, w=.45, v=8.05, col=CHALK):  # a chalk line on the board
    for (u0, z0), (u1, z1) in zip(P, P[1:]):
        du, dz = u1-u0, z1-z0; d = math.hypot(du, dz) or 1; a, b = -dz/d*w/2, du/d*w/2
        prism('smooth', [(u0+a, z0+b), (u0-a, z0-b), (u1-a, z1-b), (u1+a, z1+b)], v-.1, v+.15, 0, col, 0)

def dial(u, v, z, r, hand, col=IVORY):
    disc('wood', u, v-.2, z, r+1.6, .9, WALD, 14, .3); hoop('metal', u, v+.9, z, r+.35, .65, BRASS, 16, 5)
    disc('smooth', u, v+.3, z, r, .5, col, 14, .05)
    for k in range(9):
        a = math.radians(-30+k*30); x, y = u+r*.76*math.cos(a), z+r*.76*math.sin(a); box('smooth', x-.22, x+.22, v+.75, v+.92, y-.22, y+.22, INK, 0)
    prism('smooth', [(u-.35, z), (u+r*.8*math.cos(hand), z+r*.8*math.sin(hand)), (u+.35, z+.2)], v+.95, v+1.15, 0, RED)
    ball('metal', u, v+1, z, .6, BRASSD, 7, 4)

def sconce(u, z, v):
    disc('metal', u, v, z-3, 1.8, .6, BRASS, 10, .1)
    tube('metal', [(u, v+.5, z-3), (u, v+3.6, z-3.6), (u, v+4.6, z-1.4)], .45, 5, BRASS, n=3)
    lathe('metal', [(.4, 0), (1.5, .9), (1.1, 1.3)], 8, (u, v+4.6, z-1.6), BRASSD)
    with ext(e=.55): lathe('smooth', [(.9, 0), (2, 1.3), (1.9, 2.6), (.8, 3.6)], 8, (u, v+4.6, z-.3), '#f8d8a0', jit=0)

def base():
    box('wood', 0, 164, 0, 21.4, 0, 3.4, WALD, .6); box('wood', 2, 162, 0, 19.6, 3.4, 26.6, WAL, .4)
    box('wood', 0, 164, 0, 23.4, 26.6, 29, WALL, .6); box('metal', .4, 163.6, 23.2, 23.7, 27.2, 28.1, BRASS, 0)
    for k in range(5):
        a = 3+k*31.6; b = a+31
        box('wood', a-1.2, a, 19.4, 21, 3.4, 26.6, WALL, .4)
        if k in (1, 3):  # drawers
            for r in range(3): drawer(a+1.2, b-1.2, 4.6+r*7.3, 11+r*7.3, 19.6, OAKD, 2)
        else:  # two panelled doors
            for s in (0, 1):
                x0 = a+1+s*14.6; panel(x0, x0+14.3, 4.6, 25.4, 19.6, WAL, WALL, .9, 1.6)
                knob(x0+(12.4 if s == 0 else 1.9), 20.5, 15, .9)
    box('wood', 161, 162.6, 19.4, 21, 3.4, 26.6, WALL, .4)

def upper():
    box('wood', 2, 162, 0, 3.4, 29, 79, WALD, .3)
    for u in (4.4, 41, 123, 159.6):
        box('wood', u-2.4, u+2.4, 3, 10.6, 29, 32.4, WALL, .5); box('wood', u-1.8, u+1.8, 3, 9.6, 32.4, 76, WAL, .5)
        box('wood', u-.6, u+.6, 9.4, 10.1, 36, 72, WALL, .2); box('wood', u-2.6, u+2.6, 3, 11, 76, 79, WALL, .5)
    box('wood', 1, 163, 0, 12.4, 79, 81.4, WAL, .5); box('wood', 0, 164, 0, 14.6, 81.4, 84, WALL, .9)
    for k in range(20): box('wood', 4+k*8, 7+k*8, 10.6, 12.8, 77.6, 79.2, WALL, .2)  # dentils
    # the chalk board
    box('wood', 45, 119, 3, 7.4, 33, 76, WALL, .6); box('smooth', 48, 116, 6.6, 8, 36, 73, CHALKG, .1)
    box('wood', 46, 118, 6, 11, 33, 34.6, OAK, .3)
    for u, c in ((56, CHALK), (60.6, '#e8c870'), (65, CHALK)): cyl('smooth', (u, 9.4, 35.2), .55, 3.4, 6, .08, c, 'u')
    box('wood', 101, 110, 8, 10.6, 34.6, 36.6, WAL, .3); box('cloth', 101, 110, 8, 10.6, 36.6, 37.4, '#8a8a82', .2)
    tree = lambda u, z, a, l, d: (chalk([(u, z), (u+l*math.sin(a), z+l*math.cos(a))], .5), d and [tree(u+l*math.sin(a), z+l*math.cos(a), a+s*.55, l*.75, d-1) for s in (-1, 1)])
    tree(66, 40, 0, 9.6, 3)
    chalk([(52, 68), (55, 70.4), (57, 68), (59.4, 70.4)], .55)  # the thought above it
    for k in range(7): chalk([(94, 69-k*3.1), (99+(k*7) % 11+3, 69-k*3.1)], .5)
    chalk([(83+(.4+a*.42)*math.cos(a), 49+(.4+a*.42)*math.sin(a)) for a in np.linspace(0, 11, 26)], .45)
    # a finch in chalk
    chalk([(98, 42), (102, 45.6), (107, 46), (109.4, 44), (113, 43), (109.6, 42.4), (107, 40), (102, 39.4), (96, 37.8), (98, 42)], .45); chalk([(104, 40), (103.4, 37)], .4); chalk([(106.4, 40.2), (106.8, 37)], .4)

def left_bay():
    dial(16, 5, 66, 6.4, 2.2); dial(31.6, 5, 69, 3.4, .5); dial(31.6, 5, 58.6, 3.4, 3.9)
    box('wood', 7, 38, 3, 11.4, 46.4, 48, OAK, .3)
    for u, h, r, c in ((11, 8.6, 2.5, '#8aa070'), (17.4, 6.4, 2.2, '#b08a5a'), (24, 9.4, 2.8, '#9a9a60'), (33, 5.6, 2.6, '#7a9a90')): jar(u, 7.4, 48, h, r, c, int(u) % 2)
    for k in range(4):  # little specimen drawers with their labels
        for r in range(2):
            a = 7.4+k*7.5
            box('wood', a, a+7, 3, 9, 31+r*7, 37.6+r*7, OAKD, .3); box('wood', a+.7, a+6.3, 8.8, 9.6, 31.7+r*7, 36.9+r*7, OAK, .35)
            box('parch', a+1.8, a+5.2, 9.5, 9.75, 34.6+r*7, 36+r*7, IVORY, 0); box('metal', a+2.8, a+4.2, 9.5, 10.3, 32.6+r*7, 33.4+r*7, BRASS, .15)

def right_bay():
    box('wood', 126, 158, 3, 11.4, 46.4, 48, OAK, .3); box('wood', 126, 158, 3, 4, 29, 46.4, WALD, 0)
    # the still, out in front of the shelf: a burner, the flask on its brass tripod, the copper coil, the receiver
    lathe('metal', [(3.4, 0), (3.6, .8), (1.2, 1.6), (1, 5), (1.8, 5.6)], 10, (133, 15, 29), BRASS)
    with ext(e=1): lathe('smooth', [(.3, 0), (1.1, 1.2), (.7, 2.6), (.08, 4)], 7, (133, 15, 34.7), '#78b0ff', jit=0)
    flat('metal', 133, 15, 39.2, 3.5, .35, BRASS, 16, 4)
    for k in range(3):
        a = math.radians(90+k*120)
        tube('metal', [(133+3.5*math.cos(a), 15+3.5*math.sin(a), 39.2), (133+5*math.cos(a), 15+5*math.sin(a), 29)], .4, 5, BRASS, smooth=False)
    lathe('smooth', [(2.2, 0), (4.6, 1.8), (5, 3.8), (4.2, 6), (1.8, 7.6), (1.2, 10)], 12, (133, 15, 38.6), GLASS)
    tube('smooth', [(133, 15, 48), (136, 15, 52), (141, 15, 50.5), (145, 15, 47.4)], .8, 6, GLASS, n=3)
    P = [(149+4*math.cos(a), 15+3.2*math.sin(a), 47.4-(a-math.pi)*.5) for a in np.linspace(math.pi, math.pi*6, 44)]
    tube('metal', P+[(154.6, 15, 37.4), (155, 15, 34.6)], .7, 5, COPPER, smooth=False)
    jar(155, 15, 29, 8.4, 2.8, '#c8a050', 1); jar(128, 7, 48, 9.4, 2.6, '#9a6a8a'); jar(136, 7, 48, 6.6, 2.4, '#7a9a60', 1)
    for k, c in enumerate((RED, GREEN, BLUE, OAKD, REDD)): upright(142+k*2.9, 7.6, 48, 2.5, 6, 9+(k*5) % 4, c, .16 if k == 4 else 0)
    dial(150, 5, 69, 5, 1.1)

def top():
    # the orrery
    c, v = 82, 8
    lathe('wood', [(6, 0), (6.4, .8), (4, 1.6), (3.6, 2.6)], 14, (c, v, 84), WALD); cyl('metal', (c, v, 90), .6, 7, 8, .1, BRASSD)
    with ext(e=.4): ball('metal', c, v, 93.6, 2.6, '#f0b840', 10, 7)
    for k, (r, r2, col, a) in enumerate(((7, 1, COPPER, 2.6), (11.4, 1.35, '#4a6a9a', .5), (16.6, 1.8, '#a89470', 3.6))):
        z = 92.6-k*2.3; hoop_ = flat('metal', c, v, z, r, .22, BRASS, 24, 4) if r <= 7 else None
        x, y = c+r*math.cos(a), v+min(4.6, r*.45)*math.sin(a)
        tube('metal', [(c, v, z), (x, y, z)], .3, 4, BRASS, smooth=False); ball('smooth', x, y, z+r2*.9, r2, col, 8, 6)
    # the balance
    lathe('metal', [(3.6, 0), (3.8, .7), (1, 1.4), (.6, 9.6), (1.1, 10.2), (.2, 12)], 9, (30, 8, 84), BRASS)
    tube('metal', [(19, 8, 93), (30, 8, 94.6), (41, 8, 93)], .4, 5, BRASS, n=4)
    for x in (19, 41):
        for dx in (-3, 3): tube('metal', [(x, 8, 93), (x+dx, 8, 87.4)], .26, 4, BRASSH, smooth=False)
        lathe('metal', [(.4, 0), (3.6, .9), (3.8, 1.4), (3.3, 1.1)], 10, (x, 8, 86.2), BRASS)
    jar(131, 8, 84, 12, 3.4, '#8aa070'); jar(141, 8.6, 84, 8, 2.6, '#b08a5a', 1)
    for k, col in enumerate((BLUE, RED, GREEN)): tome(153, 7.6, 84+k*2.4, 13-k*1.6, 8-k*.7, 2.4, .1-k*.13, col)

def cogitator():
    base(); upper(); left_bay(); right_bay(); top()
    sconce(41, 66, 10); sconce(123, 66, 10)

def cog_far():
    box('wood', 0, 164, 0, 21.4, 0, 26.6, WAL, 0); box('wood', 0, 164, 0, 23.4, 26.6, 29, WALL, 0)
    box('wood', 2, 162, 0, 3.4, 29, 79, WALD, 0); box('wood', 0, 164, 0, 14, 79, 84, WALL, 0)
    for u in (4.4, 41, 123, 159.6): box('wood', u-2, u+2, 3, 10, 29, 79, WAL, 0)
    box('wood', 45, 119, 3, 7.4, 33, 76, WALL, 0); box('smooth', 48, 116, 7, 8, 36, 73, CHALKG, 0)
    for u, z in ((66, 52), (83, 49), (103, 55)): box('smooth', u-6, u+6, 8, 8.3, z-5, z+5, '#6a8a74', 0)
    for u, z, r in ((16, 66, 6), (31.6, 69, 3.4), (31.6, 58.6, 3.4), (150, 69, 5)): prism('smooth', [(u+r*math.cos(k*math.pi/4), z+r*math.sin(k*math.pi/4)) for k in range(8)], 3.4, 6, 0, IVORY)
    for u, z, c in ((11, 48, '#8aa070'), (24, 48, '#9a9a60'), (33, 48, '#7a9a90'), (128, 48, '#9a6a8a'), (131, 84, '#8aa070'), (153, 84, RED)):
        box('smooth', u-3, u+3, 5, 11, z, z+9, c, 0)
    for u in (7.4, 14.9, 22.4, 29.9): box('wood', u, u+7, 3, 9.6, 31, 45, OAK, 0)
    for u, z, c in ((133, 34, GLASS), (133, 40, GLASS), (149, 37, COPPER), (155, 29, '#c8a050')): box('smooth', u-3, u+3, 12, 18, z, z+8, c, 0)
    box('metal', 66, 98, 7, 9, 90.6, 92, BRASS, 0); box('metal', 80, 84, 6, 10, 84, 96, BRASS, 0); box('metal', 19, 41, 7.6, 8.4, 92.6, 94, BRASS, 0); box('metal', 29, 31, 7, 9, 84, 93, BRASS, 0)
    for u in (41, 123):
        with ext(e=.55): box('smooth', u-1.8, u+1.8, 13, 16, 65, 69, '#f8d8a0', 0)

MODELS = {'COGITATOR': (cogitator, (8500, 800))}
FAR = {'COGITATOR': cog_far}
