# What hangs or stands against the walls: the anatomy chart, the chart of beaks, the insect case, the hanging gas lamp
# and the Fellows' board.
import numpy as np
from darwin_kit import *
FIELD = '#22402a'

def chart(col, trim):  # 26 x 100: a linen chart between two turned rollers, hung from a brass nail
    box('cloth', 1.4, 24.6, .5, 1.5, 6, 94, col, .15)
    for z in (6, 94):
        cyl('wood', (13, 1.5, z), 1.4, 24.4, 10, .3, WALL, 'u')
        for u in (.9, 25.1): ball('wood', u, 1.5, z, 1.3, WALD, 8, 5)
    ring('cloth', [(2, 8), (2, 92), (24, 92), (24, 8), (2, 8)], [(3, 9), (3, 91), (23, 91), (23, 9), (3, 9)], 1.4, 1.7, trim)
    for s in (-1, 1): tube('cloth', [(13+s*9, 1.6, 95), (13, 1.6, 99)], .24, 4, IVORYD, smooth=False)
    ball('metal', 13, 1.6, 99, .8, BRASS, 8, 5)

def skeleton():
    chart('#37507e', '#d8ccaa'); B = '#e8e0c8'; v = 2.3
    with at(tr(13, 3.5, 81), sc(1, .7, 1)): ball('smooth', 0, 0, 0, 4.2, B, 12, 9)  # flattened, clear of the wall
    box('smooth', 11, 15, 1.7, 4, 74.4, 78.4, B, 1)
    for s in (-1, 1): disc('smooth', 13+s*1.7, 5.6, 80.6, 1.15, .9, INK, 8, .1)
    prism('smooth', [(12.4, 77.8), (13.6, 77.8), (13, 79.2)], 5.6, 6.4, 0, INK)
    for k in range(8): box('smooth', 11.2+k*.48, 11.5+k*.48, 3.9, 4.3, 75.6, 77.2, INK, 0)
    for k in range(14): box('smooth', 12, 14, 1.5, 3, 72.6-k*2.05, 74.2-k*2.05, B, .35)
    for s in (-1, 1):
        for k in range(6):
            z = 70-k*3; w = (6, 7, 7.4, 7.2, 6.4, 5)[k]
            tube('smooth', [(13, v, z), (13+s*w*.7, v+.4, z+.5), (13+s*w, v+.2, z-1.8), (13+s*w*.55, v+.2, z-3.8)], .42, 4, B, n=3)
        tube('smooth', [(13, v, 72.6), (13+s*7.6, v+.3, 72)], .55, 5, B, smooth=False)
        P = [(13+s*8.4, 70), (13+s*9.6, 57), (13+s*9.2, 44.6)]
        for (a, b), (c, d) in zip(P, P[1:]):
            tube('smooth', [(a, v, b), (c, v, d)], .6, 5, B, smooth=False); ball('smooth', a, v, b, 1, B, 7, 5)
        ball('smooth', P[-1][0], v, P[-1][1], .85, B, 7, 5)
        for k in range(4): tube('smooth', [(13+s*9.2, v, 44.4), (13+s*(8+k*.8), v, 39.6-(k in (1, 2)))], .24, 3, B, smooth=False)
        prism('smooth', [(13+s*.4, 44), (13+s*5.6, 47.4), (13+s*5, 41.6), (13+s*1.6, 38.6)][::s], 1.5, 3, .4, B)
        tube('smooth', [(13+s*3.6, v, 41), (13+s*4, v, 26)], .75, 6, B, smooth=False); ball('smooth', 13+s*4, v, 25.6, 1.15, B, 8, 5)
        tube('smooth', [(13+s*4, v, 25), (13+s*4.2, v, 12.6)], .55, 5, B, smooth=False)
        prism('smooth', [(13+s*3.6, 12.8), (13+s*4.8, 12.8), (13+s*6.8, 10), (13+s*3.4, 10.4)][::s], 1.5, 3, .3, B)

def beaks():
    chart('#d8ccaa', REDD)
    box('smooth', 6, 20, 1.4, 1.75, 85.6, 87.6, INK, 0)
    specs = [(7.4, 3.4, '#6a4a30'), (5.4, 5.6, '#3a3430'), (9.6, 2.2, '#7a6248'), (6.4, 4.4, '#4a3a2c')]
    for k, (l, h, col) in enumerate(specs):  # four finches' heads, their beaks each made for its food
        z = 74-k*18
        with at(tr(9.4, 0, z)):
            disc('cloth', 0, 1.5, 0, 4.4, .9, col, 14, .3)
            disc('cloth', -.6, 2.2, -.6, 3, .5, '#a8987a', 10, .15)
            prism('leather', [(3, h/2), (3+l*.55, h*.3), (3+l, -.1*h), (3, -.1*h)], 1.6, 2.9, .25, '#c08a3a')
            prism('leather', [(3, -.18*h), (3+l*.9, -.2*h), (3+l*.45, -h*.42), (3, -h*.42)], 1.6, 2.6, .25, '#8a5e28')
            disc('smooth', 1.4, 2.3, 1.2, .95, .4, IVORY, 10, .08); disc('smooth', 1.55, 2.7, 1.2, .55, .35, INK, 8, .05)
        for j in range(2): box('smooth', 5, 16+((k+j) % 3)*2, 1.4, 1.72, z-7.4-j*1.7, z-6.8-j*1.7, '#4a3c2c', 0)

def banner():  # 24 x 30: a case of pinned moths and beetles on its brass-footed stand
    for u in (4, 20):
        tube('metal', [(u, -1.4, .5), (u, 0, 3), (u, 0, 9)], .55, 6, BRASS, n=3); tube('metal', [(u, 4.4, .5), (u, 0, 3)], .55, 6, BRASS, n=3)
    box('wood', 1, 23, -1, 2, 8.6, 29.4, WAL, .5)
    ring('wood', [(1.4, 9), (1.4, 29), (22.6, 29), (22.6, 9), (1.4, 9)], [(3, 10.6), (3, 27.4), (21, 27.4), (21, 10.6), (3, 10.6)], 1.8, 3.2, WALL)
    box('parch', 2.6, 21.4, 1.8, 2.3, 10.2, 27.8, IVORY, 0)
    for u, z, s, c in ((8, 23, 1.2, '#c86a2a'), (16, 23, 1.2, '#3a7a8a'), (12, 17.4, 1.45, '#d8a83a')):
        for m in (-1, 1):
            prism('cloth', [(u+m*.3, z+.6), (u+m*3.4*s, z+2.6*s), (u+m*3*s, z-.2), (u+m*.3, z-.3)][::m], 2.3, 2.6, 0, c)
            prism('cloth', [(u+m*.3, z-.5), (u+m*2.4*s, z-.6), (u+m*1.6*s, z-2.4*s), (u+m*.3, z-1.6)][::m], 2.3, 2.55, 0, '#7a4a2a')
        box('leather', u-.35, u+.35, 2.4, 2.95, z-2, z+1.4, INK, .25); ball('metal', u, 3, z+.2, .28, BRASSH, 6, 4)
    for u, c in ((7, '#2a5a3a'), (17, '#4a2a5a')):
        ball('smooth', u, 2.3, 13.4, 1.25, c, 8, 6); ball('smooth', u, 2.4, 14.9, .65, INK, 6, 4)
    box('metal', 9, 15, 3, 3.4, 9.1, 10.5, BRASS, .1)

def censer():  # 10 x 10 x 20, from z 2: a gas pendant, its opal bowl under a brass crown
    with ext(e=.55): lathe('smooth', [(.4, 0), (2.4, .8), (3.6, 2.4), (3.9, 4)], 12, (5, 5, 4.4), '#f8dca8', jit=0)
    lathe('metal', [(4, 0), (4.4, .5), (3.6, 1.2), (1.6, 2.4), (.9, 3.6), (1.3, 4.2), (.3, 5)], 12, (5, 5, 8.4), BRASS)
    lathe('metal', [(.1, 0), (.7, .5), (.5, 1.2), (1.1, 2), (.6, 2.6)], 8, (5, 5, 2), BRASSH)
    tube('metal', [(5, 5, 13), (5, 5, 20)], .4, 6, BRASSD, smooth=False)
    for s in (-1, 1):
        tube('metal', [(5+s*3.8, 5, 8.8), (5+s*4.4, 5, 12.4), (5+s*1.2, 5, 14.4), (5+s*.3, 5, 16.6)], .28, 4, BRASS, n=4)

def honours():  # 72 x 7 x 96: the Fellows' board, a pediment over walnut, dark green fields for the app's names
    box('wood', 1, 71, 0, 2.2, 3, 90, WAL, .3)
    for a, b in ((0, 4), (68, 72)): box('wood', a, b, 0, 3.6, 3, 90, WALD, .6); box('wood', a+1, b-1, 3.3, 4.1, 8, 84, WALL, .3)
    box('wood', 0, 72, 0, 4.6, 0, 3.4, WALL, .8); box('wood', 0, 72, 0, 4.8, 89.6, 92, WALL, .7)
    prism('wood', [(3, 92), (69, 92), (48, 95.6), (36, 96), (24, 95.6)], 0, 3, .4, WAL); disc('metal', 36, 3, 93.8, 1.7, .7, BRASS, 12)
    ring('wood', [(10, 77), (10, 89.6), (62, 89.6), (62, 77), (10, 77)], [(11.2, 78.2), (11.2, 88.4), (60.8, 88.4), (60.8, 78.2), (11.2, 78.2)], 2, 3.5, BRASS)
    box('smooth', 11, 61, 2, 2.6, 78, 88.8, FIELD, 0)
    for k in range(4):
        z = 96-(11.5+8.5*k)*2
        box('smooth', 19, 68, 2, 2.6, z-14.6, z+.6, FIELD, 0)
        ring('wood', [(18, z-15.6), (18, z+1.2), (69, z+1.2), (69, z-15.6), (18, z-15.6)], [(19, z-14.6), (19, z+.2), (68, z+.2), (68, z-14.6), (19, z-14.6)], 2, 3.4, OAKL)
        m = z-7
        disc('wood', 11, 2.1, m, 5.6, 1, WALD, 14, .3); hoop('metal', 11, 3.3, m, 4.8, .45, BRASS, 16, 5)
        if k == 0:  # papers
            for j in range(3): box('parch', 8.4+j*.5, 13+j*.5, 3+j*.4, 3.4+j*.4, m-3+j*.4, m+2.6+j*.4, IVORY, .1)
        elif k == 1:  # an hourglass
            for s in (-1, 1): box('metal', 8.4, 13.6, 3, 4.6, m+s*3.2-.4, m+s*3.2+.4, BRASS, .2)
            lathe('smooth', [(1.9, 0), (1.7, 1.2), (.35, 2.9), (1.7, 4.6), (1.9, 5.8)], 9, (11, 3.8, m-2.9), '#c8d8c8')
        elif k == 2:  # a quill
            tube('smooth', [(8.4, 3.6, m-3.4), (11, 3.8, m), (13.8, 4, m+3.4)], .25, 5, IVORY)
            prism('cloth', [(9.8, m-1.4), (11.6, m+3), (14.4, m+4), (13.4, m+1), (11.4, m-1)], 3.2, 3.6, 0, IVORY)
        else:  # an ammonite
            P = [(11+(.3+a*.24)*math.cos(a), 3.6, m+(.3+a*.24)*math.sin(a)) for a in np.linspace(0, 12.6, 30)]
            tube('stone', P, .65, 5, '#c8b488', smooth=False)

def honours_far():
    box('wood', 0, 72, 0, 3, 0, 92, WAL, 0); prism('wood', [(3, 92), (69, 92), (36, 96)], 0, 3, 0, WAL)
    box('smooth', 11, 61, 2.9, 3.3, 78, 88.8, FIELD, 0)
    for k in range(4):
        z = 96-(11.5+8.5*k)*2; box('smooth', 19, 68, 2.9, 3.3, z-14.6, z+.6, FIELD, 0); box('metal', 7, 15, 3, 3.6, z-11, z-3, BRASS, 0)

HUNG = {'HANGING': (skeleton, (1500, 260)), 'HANGING_B': (beaks, (900, 240)), 'BANNER': (banner, (800, 200)), 'CENSER': (censer, (650, 130)), 'HONOURS': (honours, (1500, 200))}
HUNG_FAR = {'HONOURS': honours_far}
