# The crate of specimens, the gas cluster, the stove, the samovar, the pillar box, the wax seal; old oaks and rock outside.
import numpy as np
from darwin_kit import *

def crate():  # an expedition crate, 28 x 24 x 24: boards, iron corners, straw, a fossil on the lid
    box('wood', 1.4, 26.6, 2.4, 21.6, 1, 16.6, OAKD, .3)
    for k in range(3):
        z = 1+k*5.2; box('wood', 1, 27, 2, 22, z, z+4.9, OAK if k % 2 == 0 else OAKL, .35)
    for u in (1, 25):
        for v in (1.6, 20.4): box('wood', u, u+2, v, v+2, 0, 18, WALL, .35)
    box('wood', .4, 27.6, 1.4, 22.6, 17, 19, OAKL, .5)
    box('parch', 9, 19, 22, 22.4, 7.4, 12.6, IVORY, 0); box('smooth', 10.4, 17.6, 22.3, 22.5, 10.6, 11.2, INK, 0); box('smooth', 10.4, 15.6, 22.3, 22.5, 9, 9.5, INK, 0)
    box('stone', 6, 18, 6, 16, 19, 20.6, '#8a7a62', .8)
    P = [(12+(.3+a*.3)*math.cos(a), 11+(.3+a*.3)*math.sin(a), 21) for a in np.linspace(0, 12.6, 30)]
    tube('stone', P, .7, 5, '#c8b488', smooth=False)
    jar(22.6, 16, 19, 4.8, 2, '#8aa070', 0, 7)

def candles():  # a cluster of gas lamps on one standard, 24 x 24 x 18
    lathe('metal', [(7.4, 0), (7.8, .7), (5, 1.6), (2, 2.4), (1.2, 3.4)], 16, (12, 12, 0), BRASSD)
    lathe('metal', [(1.2, 3), (.7, 5), (1.4, 6), (.7, 7), (.7, 9), (1.4, 9.8), (.4, 10.6)], 10, (12, 12, 0), BRASS)
    gaslamp(12, 12, 10, 1.8, .85)
    for a in (.5, 2.6, 4.7):
        x, y = 12+8*math.cos(a), 12+8*math.sin(a)
        tube('metal', [(12, 12, 6), (12+(x-12)*.45, 12+(y-12)*.45, 3.6), (12+(x-12)*.9, 12+(y-12)*.9, 4.4), (x, y, 6.4)], .5, 5, BRASS, n=3)
        gaslamp(x, y, 6, 1.8, .68)

def brazier():  # a cast-iron laboratory stove, u 2..16, 14 x 14 x 26
    for u in (4.4, 13.6):
        for v in (3.4, 10.6): tube('metal', [(u+(u-9)*.25, v+(v-7)*.2, .3), (u, v, 2.4), (u, v, 4)], .7, 5, IRON, n=3)
    lathe('metal', [(4.6, 0), (5.6, .8), (5, 2), (5.6, 4), (6, 8), (5.4, 11), (5.8, 12), (5.8, 13), (2, 13.6)], 16, (9, 7, 3.4), IRON)
    for z in (6, 13.4): flat('metal', 9, 7, z, 5.9, .35, IRONL, 20, 4)
    box('metal', 6.2, 11.8, 12, 13.2, 6.4, 11.4, IRONL, .3)
    with ext(e=.5): box('smooth', 7, 11, 13, 13.45, 7.4, 10, '#ff7a20', 0)
    for u in (8.2, 9.8): box('metal', u-.25, u+.25, 13.2, 13.8, 7.2, 10.2, IRON, 0)
    cyl('metal', (9, 7, 21.4), 1.6, 9, 10, .2, IRON); flat('metal', 9, 7, 21, 1.7, .3, IRONL, 12, 4); cyl('metal', (9, 7, 25.6), 2, .8, 10, .2, IRONL)
    lathe('metal', [(1.6, 0), (2.4, .8), (2.4, 2.4), (1.2, 3.2), (.3, 3.8)], 9, (11.4, 8, 17), BRASS)  # a small kettle
    tube('metal', [(13.4, 8, 18), (14.8, 8, 18.8), (15.4, 8, 20)], .35, 4, BRASS, n=3)

def recaff():  # the samovar and a kettle on a cupboard, 32 x 16 x 36
    box('wood', 0, 32, .4, 15.6, 0, 1.6, WALD, .4); box('wood', 1, 31, .8, 14.4, 1.6, 12.4, WAL, .4); box('wood', 0, 32, .2, 15.8, 12.4, 14, WALL, .5)
    for a in (2.4, 16.6): panel(a, a+13, 2.8, 11.2, 14.4, WAL); knob(a+(11 if a < 9 else 2), 15.2, 7)
    lathe('metal', [(3.6, 0), (3.8, .8), (2, 1.6), (2.2, 3), (5, 4.6), (5.6, 7), (5.6, 11), (4.4, 13.4), (4.8, 14), (2.4, 15.6), (1, 16.4), (1.2, 17.4), (.3, 18)], 16, (11, 8, 14), BRASS)
    for s in (-1, 1): tube('metal', [(11+s*5.2, 8, 25), (11+s*8, 8, 24), (11+s*7.6, 8, 21), (11+s*5.4, 8, 20.4)], .45, 5, '#2a1c10', n=3)
    tube('metal', [(11, 13.4, 21), (11, 15, 20.6), (11, 15.2, 19)], .45, 5, BRASSH, n=3); disc('metal', 11, 14, 22.2, 1, .5, BRASSD, 8, .1)
    lathe('smooth', [(1.4, 0), (2.4, 1), (2.6, 3), (1.6, 3.8), (.5, 4.6)], 10, (11, 8, 31.4), '#2a3e6a')
    lathe('metal', [(3.4, 0), (4, 1), (3.8, 3.6), (2.2, 5), (.5, 5.8)], 12, (24, 8, 14), '#b0683a')
    tube('metal', [(27.4, 8, 16), (29.6, 8, 17.4), (30.8, 8, 19.6)], .6, 5, '#b0683a', n=3)
    tube('wood', [(20.8, 8, 18), (22, 8, 22), (24, 8, 22.8), (26, 8, 22), (27.2, 8, 18)], .5, 5, WALD, n=3)
    for u in (20, 28.4): lathe('smooth', [(.8, 0), (1.3, 1.6), (1.4, 2.2)], 7, (u, 13, 14), IVORY)

def mailbox():  # a red pillar box, no cipher, 20 x 19 x 32
    c, v = 10, 9.5
    lathe('metal', [(8.2, 0), (8.4, 2), (7.2, 2.8), (7, 23), (7.6, 23.6), (7.6, 25), (8.6, 25.6), (8.4, 27), (6, 29), (3, 30.4), (1.2, 30.8), (1.4, 31.4), (.3, 32)], 20, (c, v, 0), '#a82a1e')
    lathe('metal', [(8.5, 0), (8.6, 1.6), (7.3, 2.4)], 20, (c, v, 0), BLACK)
    box('metal', c-4.6, c+4.6, v+5.6, v+7.6, 19.6, 22.2, '#8a2018', .5); box('smooth', c-3.4, c+3.4, v+7.5, v+7.75, 20.5, 21.3, INK, 0)
    box('metal', c-4, c+4, v+5.8, v+7.3, 5.4, 17.4, '#b83224', .4)
    box('metal', c-2.4, c+2.4, v+7.2, v+7.6, 11.4, 15.4, BRASS, .15); box('parch', c-1.9, c+1.9, v+7.45, v+7.75, 11.9, 14.9, IVORY, 0)
    disc('metal', c+2.6, v+7.2, 8.6, .7, .5, BRASS, 8, .1)

def seal():  # a commit's trophy: a fossil in its brass claw, a wax seal and ribbons, 1..11 x 3 x 20
    for s in (-1, 1): prism('cloth', [(6+s*.4, 9), (6+s*3, 8), (6+s*3.6, .4), (6+s*2.4, 1.4), (6+s*1.4, 0)][::s], .5, 1.1, .1, RED if s < 0 else GREEN)
    disc('smooth', 6, .9, 10.4, 4.4, 1.1, '#a8281e', 16, .5); hoop('smooth', 6, 2, 10.4, 3.1, .35, '#7a1a12', 16, 4)
    P = [(6+(.2+a*.19)*math.cos(a), 2.3, 10.4+(.2+a*.19)*math.sin(a)) for a in np.linspace(0, 11, 24)]
    tube('smooth', P, .4, 4, '#e8c070', smooth=False)
    tube('metal', [(6, 1.4, 14.6), (6, 1.4, 17)], .35, 5, BRASSD, smooth=False); hoop('metal', 6, 1.4, 17.9, 1.2, .35, BRASS, 12, 4)

ROCK, ROCKD, BARK, LEAFD, LEAFL = '#5a5648', '#3e3c32', '#3a2a1a', '#2a3a20', '#3e5228'
def crown(c, r, col, seed):  # a mass of leaves: a lumpy ball
    R = random.Random(seed)
    lumps = [(c, r*.82)]+[((c[0]+R.uniform(-.7, .7)*r, c[1]+R.uniform(-.5, .5)*r, c[2]+R.uniform(-.35, .55)*r), r*R.uniform(.4, .6)) for _ in range(6)]
    for k, (p, q) in enumerate(lumps):
        lathe('cloth', [(q*.05, -q*.8), (q*.8, -q*.5), (q, 0), (q*.75, q*.55), (q*.05, q*.85)], 5, p, col if k % 2 else LEAFD, jit=.2)

def tower_(k):  # a rock pillar with an old oak on it: 100 wide, about 1190 high
    R = random.Random(30+k)
    z, r = 0, 88
    for i in range(6):
        h = 100+R.uniform(-20, 30); r2 = r*R.uniform(.82, .95)
        lathe('stone', [(r*.96, 0), (r*1.04, h*.2), (r2*.96, h*.9), (r2*.8, h)], 8, (R.uniform(-5, 5), R.uniform(-5, 5), z), ROCK if (i+k) % 2 else ROCKD, jit=.18); z += h; r = r2
    lathe('cloth', [(r*1.12, -8), (r*1.05, 8), (r*.5, 16)], 9, (0, 0, z), LEAFD)
    top = z+220+k*60
    tube('wood', [(0, 0, z), (6-k*5, 0, z+90), (-4, 2, z+170), (2, 0, top)], 20, 7, BARK, n=3)
    for j, (dx, dz) in enumerate(((-32, -90), (30, -50), (-22, -20), (18, 20))):
        tube('wood', [(0, 0, top-170+j*30), (dx*.7, 0, top+dz-20), (dx*1.3, 0, top+dz+10)], 9, 5, BARK, n=2)
        crown((dx*1.4, 0, top+dz+14), 38+(j+k) % 3*6, LEAFL if j % 2 else '#32461f', 7*k+j)
    crown((0, 0, top+62), 56, LEAFL, 90+k)

def tower(k):
    with at(np.diag([.2, .2, .2, 1.])): tower_(k)

def tower_far(k):  # drawn by hand: thinned, a pillar lost its trunk and its oak floated
    with at(np.diag([.2, .2, .2, 1.])):
        lathe('stone', [(90, 0), (68, 350), (44, 640)], 6, col=ROCK if k % 2 else ROCKD)
        lathe('wood', [(22, 620), (16, 900+k*60)], 4, col=BARK)
        for x, z, r, c in ((0, 960, 72, LEAFL), (-52, 870, 48, '#32461f'), (50, 900, 52, LEAFD)):
            lathe('cloth', [(r*.1, -r*.8), (r, 0), (r*.1, r*.85)], 6, (x, 0, z+k*60), c)

MODELS = {'CRATE': (crate, (600, 160)), 'CANDLES': (candles, (1100, 240)), 'BRAZIER': (brazier, (800, 220)), 'RECAFF': (recaff, (1000, 260)), 'MAILBOX': (mailbox, (700, 170)), 'SEAL': (seal, (240, 60)),
    'TOWER_0': (lambda: tower(0), (750, 260)), 'TOWER_1': (lambda: tower(1), (750, 260)), 'TOWER_2': (lambda: tower(2), (750, 260))}
FAR = {f'TOWER_{k}': (lambda k=k: tower_far(k)) for k in range(3)}
