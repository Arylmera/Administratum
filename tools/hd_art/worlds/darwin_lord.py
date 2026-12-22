# The master's place (partners' desk, buttoned armchair, the brass tree of life) and the refectory.
import numpy as np
from darwin_kit import *

LEA, LEAD, LEAL = '#5e1c14', '#3e0e0a', '#7e2c1c'

def lord_desk():  # 88 x 26 x 22, top 17.5: two pedestals, green baize; drawers to the sitter (north), panels south
    T = 17.5
    box('wood', 0, 88, .4, 25.6, T-1.8, T, WAL, .5); box('wood', 1.2, 86.8, 1.6, 24.4, T-3, T-1.8, WALD, .3)
    box('leather', 5, 83, 4, 22, T-.05, T+.2, GREEN, 0)  # the baize
    ring('metal', [(4.3, 0), (4.3, 1), (83.7, 1), (83.7, 0), (4.3, 0)], [(4.8, .4), (4.8, .6), (83.2, .6), (83.2, .4), (4.8, .4)], 3.4, 3.9) if False else None
    for v in (3.7, 22.3): box('metal', 4.6, 83.4, v-.2, v+.2, T, T+.3, BRASS, 0)
    for u in (4.8, 83.2): box('metal', u-.2, u+.2, 3.9, 22.1, T, T+.3, BRASS, 0)
    for a, b in ((2.4, 27), (61, 85.6)):
        box('wood', a-.8, b+.8, 2, 24, 0, 2.2, WALD, .5); box('wood', a, b, 2.6, 23.4, 2.2, T-3, WAL, .3)
        panel(a+1.4, b-1.4, 3.6, T-4, 23.4, WAL)
        for u in (a+.4, b-.4): turned(u, 23.6, 2.2, T-5.2, .8, WALL, 7)
        with at(tr(0, 5, 0), sc(1, -1, 1)):
            for k in range(3): drawer(a+1.6, b-1.6, 3.4+k*3.6, 6.4+k*3.6, 2.55, OAKD, 1)
    box('wood', 27, 61, 18, 19.4, 4, T-3, WAL, .25); panel(29, 43.4, 5.4, T-4.4, 19.4, WALD); panel(44.6, 59, 5.4, T-4.4, 19.4, WALD)
    disc('metal', 44, 19.9, 9.6, 2.4, .5, BRASS, 14); disc('wood', 44, 20.2, 9.6, 1.6, .5, WALD, 12)
    # the open notebook, the glass, the letters
    with at(tr(42, 10, T+.2), rot('z', .06)):
        box('leather', -9.4, 9.4, -5.6, 5.6, 0, .5, REDD, .15)
        for s in (-1, 1):
            box('parch', min(.1*s, s*8.8), max(.1*s, s*8.8), -5.2, 5.2, .5, 1.1, IVORY, .25)
            for k in range(6): box('smooth', s*1.2 if s > 0 else -7.8, s*(7.8-(k % 3)*1.3) if s > 0 else -1.2-(k % 3), -3.9+k*1.35, -3.62+k*1.35, 1.08, 1.14, '#4a3c2c', 0)
    hoop_u, hoop_v = 57, 15
    flat('metal', hoop_u, hoop_v, T+.6, 2.8, .4, BRASS, 16, 5); cyl('smooth', (hoop_u, hoop_v, T+.6), 2.6, .2, 14, 0, '#cfe0dc')
    tube('wood', [(hoop_u+2.2, hoop_v+2, T+.6), (hoop_u+6, hoop_v+5.4, T+.6)], .55, 6, '#2a1a0c', smooth=False)
    for k in range(4): sheet(29-k*.3, 14+k*.2, T+.2+k*.14, 6.4, 8.6, -.3+k*.12, k == 3)
    lathe('metal', [(2.6, 0), (2.8, .5), (1.2, 1), (2, 1.7), (1.4, 2.4), (.7, 2.7)], 10, (76, 10, T), BRASS)  # a squat oil lamp: the box is low
    with ext(e=.45): lathe('smooth', [(1, 0), (1.5, .6), (1.1, 1.3), (.7, 1.8)], 8, (76, 10, T+2.6), '#f4d8a0', jit=0)
    for k, c in enumerate((GREEN, RED, BLUE)): tome(12.6, 9.6+k*.2, T+.2+k*1.9, 10-k, 7-k*.6, 1.9, .1-k*.14, c)
    # an ammonite, a finch's skull on its stand, the inkwell
    P = [(21+(.25+a*.21)*math.cos(a), 17+(.25+a*.21)*math.sin(a), T+.9) for a in np.linspace(0, 12.6, 34)]
    tube('stone', P, 1, 6, '#b8a888', smooth=False, rib=0)
    lathe('wood', [(2, 0), (2.2, .6), (.5, .8), (.35, 1.4), (1, 1.7)], 10, (68, 17.6, T), WALD); ball('smooth', 68, 17.6, T+2.9, 1.3, BONE, 8, 6)
    prism('smooth', [(68.8, T+3.1), (71.4, T+2.5), (69, T+2.1)], 17.2, 18, .2, BONE)
    box('wood', 63, 69, 5, 8.6, T, T+1, WALD, .25)
    for u in (64.6, 67.4): lathe('smooth', [(1, 0), (1.1, .7), (.5, 1.8)], 7, (u, 6.8, T+1), BLUED); cyl('metal', (u, 6.8, T+3), .55, .35, 8, .06, BRASS)
    tube('smooth', [(67.4, 6.8, T+2.8), (69.2, 6.2, T+3.8), (71.4, 5.6, T+4.4)], .16, 4, IVORY, n=3)

def throne():  # the armchair: oxblood buttoned leather, rolled arms and wings, brass nails; seat z 12; u 2..38
    c = 20
    for u in (6, 34):
        for v in (5, 20): turned(u, v, 0, 6, 1.8, WALD, 8)
    box('wood', 4, 36, 3, 22.4, 5.4, 8, WALD, .6)
    B = [(c+i*5+(2.5 if j % 2 else 0), 20+j*4.4) for j in range(4) for i in range(-2, 3) if abs(i*5+(2.5 if j % 2 else 0)) <= 9]
    def back(X):
        u, y, z = X; v = -y
        top = 36+3.4*np.cos(np.clip((u-c)/13, -1, 1)*math.pi/2)
        d = smax(smax(np.abs(u-c)-13.4, np.abs(v-4.6)-2.6, 1.6), smax(8-z, z-top, 2.4), 1.8)
        for bu, bz in B:  # deep buttoning
            d = d + 1.1*np.exp(-((u-bu)**2+(z-bz)**2)/1.6)*(v > 4.6)
        for s in (-1, 1):  # the wings and the rolls of the arms
            d = smin(d, cap(X, (c+s*13.2, -5, 22), (c+s*13.4, -9, 34), 2.6, 2), .8)
        return d
    sdf('leather', back, (4, -13, 6), (36, 0, 41), .55, LEA, ratio=.09)
    for k, (bu, bz) in enumerate(B): ball('leather', bu, 6.2, bz, .55, LEAD, 6, 4)
    def arms(X):
        u, y, z = X; Y = [np.abs(u-c), y, z]
        d = cap(Y, (13, -4, 19), (13.4, -21, 18.4), 3.2, 3.4)
        d = smin(d, smax(smax(np.abs(Y[0]-12.6)-2.2, np.abs(-y-13)-8.6, 1), np.abs(z-13)-6, 1), .7)
        return d
    sdf('leather', arms, (2, -25, 6), (38, 0, 24), .5, LEA, ratio=.09)
    def seat(X):
        u, y, z = X; v = -y
        d = smax(smax(np.abs(u-c)-10.2, np.abs(v-14.4)-8.4, 2), np.abs(z-10)-2.2, 1.8)
        return d - .5*np.cos(np.clip((u-c)/10.2, -1, 1)*math.pi/2)*np.cos(np.clip((v-14.4)/8.4, -1, 1)*math.pi/2)*(z > 10)
    sdf('leather', seat, (8, -25, 7), (32, -4, 14), .55, LEAL, ratio=.09)
    for s in (-1, 1):  # the arm's scroll faces, nailed
        u = c+s*13.4
        disc('leather', u, 22.6, 18.4, 3, 1.2, LEA, 14, .4)
        for k in range(12): ball('metal', u+2.7*math.cos(k*math.pi/6), 23.8, 18.4+2.7*math.sin(k*math.pi/6), .36, BRASS, 5, 3)
        ball('metal', u, 24, 18.4, .6, BRASSH, 8, 4)
    for k in range(17): ball('metal', 5+k*1.875, 22.5, 6.8, .4, BRASS, 5, 3)
    tube('wood', [(c+13.4*math.cos(a), 4.6, 36.2+3.4*math.sin(a)) for a in np.linspace(math.pi, 0, 9)], .7, 6, WALD, n=2) if False else None

def cog_mech():  # the tree of life in brass behind him, 36 x 3 x 36
    c = 20
    disc('wood', c, .1, 18, 17, 1, GREEND, 28, .3)
    hoop('metal', c, 1.4, 18, 16.9, .9, BRASS, 36, 6); hoop('metal', c, 1.4, 18, 14.6, .28, BRASSD, 32, 4)
    R = random.Random(3)
    def branch(u, z, a, l, r, depth):
        u1, z1 = u+l*math.sin(a), z+l*math.cos(a); m = (u+l*.55*math.sin(a+.18), z+l*.55*math.cos(a+.18))
        tube('metal', [(u, 1.7, z), (m[0], 1.8, m[1]), (u1, 1.7, z1)], r, 5 if r > .4 else 4, BRASS, n=2)
        if depth:
            for s in (-1, 1): branch(u1, z1, a+s*(.45+R.random()*.25)-a*.1, l*.74, r*.66, depth-1)
        else:
            disc('metal', u1, 1.8, z1, .95, .5, BRASSH if R.random() < .6 else GREEN, 8, .1)
    branch(c, 6, 0, 8.6, 1.3, 3)
    for s in (-1, 1): branch(c, 9, s*1.15, 5, .7, 1); tube('metal', [(c, 1.7, 7), (c+s*3, 1.7, 3.6), (c+s*8, 1.6, 4.4)], .5, 5, BRASSD, n=3)

def table():  # the refectory's oak table, laid for tea, 92 x 22 x 21
    T = 16
    for a in range(3): box('wood', 0, 92, .5+a*7+.04, .5+(a+1)*7-.04, T-1.6, T, (OAK, OAKL, OAK)[a], .4)
    box('wood', 3, 89, 3, 19, T-4.4, T-1.6, OAKD, .3)
    for u in (6, 46, 86):
        for v in (4.4, 17.6): turned(u, v, 0, T-2, 1.7, WAL, 7)
    box('wood', 6, 86, 10, 12, 3, 4.6, OAKD, .3)
    lathe('smooth', [(1.6, 0), (2.8, 1), (3, 2.4), (2.2, 3.8), (1, 4.4), (.6, 5.2)], 10, (20, 11, T), '#2a3e6a')
    tube('smooth', [(22.4, 11, T+1.6), (24.4, 11, T+3), (25.4, 11, T+4.4)], .55, 5, '#2a3e6a', n=3); hoop('smooth', 17, 11, T+2.4, 1.3, .35, '#2a3e6a', 10, 4)
    for u, v in ((30, 15), (38, 7), (58, 15.6), (66, 7)):
        cyl('smooth', (u, v, T+.2), 2.2, .3, 10, .08, IVORY); lathe('smooth', [(.8, 0), (1.25, 1.2), (1.4, 2)], 8, (u, v, T+.4), IVORY)
    cyl('wood', (49, 11, T+.4), 4.6, .8, 14, .2, OAKL)
    for k in range(3): ball('smooth', 47+k*2.3, 11+(k-1)*.8, T+2, 1.5, ('#b07a3a', '#c08a44', '#a86e30')[k], 8, 6)
    for k, c in enumerate((RED, GREEN)): tome(78, 11, T+k*1.8, 9-k, 6.4-k, 1.8, .2-k*.4, c)

def bench():  # 92 x 9 x 9
    box('wood', 0, 92, .4, 8.6, 6.6, 8.6, OAK, .5)
    for u in (4, 46, 88):
        for v in (2.4, 6.6): turned(u, v, 0, 6.8, 1.2, WAL, 6)
    box('wood', 4, 88, 3.8, 5.2, 2, 3.2, OAKD, .25)

MODELS = {'LORD_DESK': (lord_desk, (3000, 450)), 'THRONE': (throne, (2500, 380)), 'COG_MECH': (cog_mech, (1700, 300)), 'TABLE': (table, (1200, 240)), 'BENCH': (bench, (260, 80))}
