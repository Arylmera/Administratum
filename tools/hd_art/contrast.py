# Ordo Hereticus's own pieces, original designs: the judgement engine, its confession-recorder, its cauldron and the
# beacon-pyres beyond its glass. Each stands in the box of the piece it takes the place of (ui/hd/look.js `models`).
from kit import *
from furniture import BRASS, GOLD, IRON, STEEL, BONE, RED, DARK, INK, GREEN, PAPER, WAX
BLACK, PITCH, ASH, CHAR, LOG = '#4a4a52', '#2e2e34', '#5a5658', '#2a1d18', '#5c3a24'
FIRE, COAL = '#ff8a2a', '#e8451a'

def flames(u, v, z, k=1, e=.55):  # a tongue of the pyre, steady: a machine's glow, not a flickering one
    with ext(e=e): lathe('smooth', [(.45*k, 0), (.9*k, 1.3*k), (.45*k, 3*k), (.05*k, 5.2*k)], 4, (u, v, z), FIRE, jit=.25)
def taper(u, v, z, h, r=.65, lit=True):  # a thin candle
    lathe('smooth', [(r, 0), (r*.85, h)], 6, (u, v, z), WAX)
    if lit:
        with ext(e=1): lathe('smooth', [(.28, 0), (.45, .7), (.04, 2.1)], 5, (u, v, z+h+.15), '#ffc06a', jit=0)
def spike(u, v, z, h, r=.9, col=BLACK):  # an iron point on its collar
    lathe('metal', [(r*1.5, 0), (r*.55, 1.6), (r, h*.55), (.08, h)], 4, (u, v, z), col)
def link(a, b, r=.32, col=STEEL): tube('metal', [a, b], r, 4, col, smooth=False)
def bars(u0, u1, z0, z1, v, n, r=.6, col=BLACK):
    for j in range(n): u = u0+(u1-u0)*(j+.5)/n; box('metal', u-r, u+r, v-r, v+r, z0, z1, col, 0)
def nail(u, z, v): lathe('metal', [(.55, 0), (.4, .4), (.05, .7)], 4, (u, v, z), GOLD, 'v')
def stud(u, v, z, r, h, col, seg=6, mat='smooth', ax='v'): lathe(mat, [(r, -h/2), (r*.72, h/2)], seg, (u, v, z), col, ax)  # a boss, a seal
def skull_(u, v, z):  # a small one for a pan: its vault, its jaw, its sockets
    lathe('smooth', [(1.3, 0), (2.5, 1.5), (2.4, 3.1), (1.4, 4.3), (.2, 4.7)], 7, (u, v, z+1.2), BONE)
    box('smooth', u-1.5, u+1.5, v-.6, v+1.9, z, z+1.6, BONE, .3)
    for d in (-1, 1): stud(u+d*.95, v+2.3, z+3, .7, .6, INK)
def writ(u, z, v, w, h, wax=True):  # a parchment nailed at its head, its lines, its seal
    quad('parch', [(u-w/2, v+.5, z-h), (u+w/2, v+.25, z-h+.5), (u+w/2, v, z), (u-w/2, v, z)], ((.05, .05), (.45, .05), (.45, .45), (.05, .45)), PAPER, True)
    nail(u, z-.9, v+.1)
    if wax:
        stud(u+w*.12, v+.75, z-h+1, 1.05, .5, RED, 5)
        for s in (-.5, .6): box('cloth', u+w*.12+s-.35, u+w*.12+s+.35, v+.55, v+.8, z-h-1.8, z-h+1, RED, 0)
def pane(u0, u1, z0, z1, v, k=0): quad('screen', [(u0, v, z0), (u1, v, z0), (u1, v, z1), (u0, v, z1)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), GREEN)
def lancet(u0, u1, z0, z1, v, k=0, t=1.8, col=BRASS):  # a pane under a pointed head, in its frame
    m, w = (u0+u1)/2, u1-u0; h = w*.42
    inner = [(u0, z0), (u0, z1), (u0+w*.18, z1+h*.55), (m, z1+h), (u1-w*.18, z1+h*.55), (u1, z1), (u1, z0), (u0, z0)]
    outer = [(u0-t, z0-t), (u0-t, z1+.4), (u0+w*.13, z1+h*.55+t), (m, z1+h+t*1.4), (u1-w*.13, z1+h*.55+t), (u1+t, z1+.4), (u1+t, z0-t), (u0-t, z0-t)]
    ring('metal', outer, inner, v-.8, v+1.2, col)
    pane(u0, u1, z0, z1, v, k)
    prism('smooth', [(u0, z1), (u1, z1), (u1-w*.18, z1+h*.55), (m, z1+h), (u0+w*.18, z1+h*.55)], v-.6, v-.1, 0, PITCH)
def pan(u, v, z, r):  # a scale's pan: a shallow dish with a lip
    lathe('metal', [(.4, -1.6), (r*.55, -1.3), (r, .5), (r*1.06, .9), (r*.9, .9), (r*.5, -.3), (.2, -.5)], 8, (u, v, z), GOLD)
def hang(u, v, zt, zp, r):  # three chains from a hook to a pan's lip
    lathe('metal', [(.3, 0), (1, .9), (.3, 1.8)], 4, (u, v, zt-1.8), GOLD)
    for a in (-math.pi/2, math.pi/6, 5*math.pi/6): link((u, v, zt-1.2), (u+r*.96*math.cos(a), v+r*.96*math.sin(a), zp+.7), .3)
def scales():  # the great balance over the screen: the guilty side sinks
    tube('metal', [(82, 13, 84), (82, 18.4, 84)], 1.6, 8, BLACK, smooth=False)
    tube('metal', [(43, 18.4, 80.6), (62, 18.4, 83.2), (82, 18.4, 84), (102, 18.4, 85.2), (121, 18.4, 87.6)], 1.15, 6, GOLD, n=3)
    lathe('metal', [(3.4, 0), (3.6, .8), (2.6, 2), (.4, 2.6)], 7, (82, 19, 84), GOLD, 'v')
    stud(82, 21.9, 84, 1.3, .7, RED)
    for u, z in ((43, 80.6), (121, 87.6)): lathe('metal', [(.3, -1.6), (1.7, 0), (.3, 1.6)], 4, (u, 18.4, z), GOLD)
    hang(43, 18.2, 79.6, 56, 5.2); hang(121, 18.2, 86.6, 69, 5.2)
    pan(43, 18.2, 56, 5.2); pan(121, 18.2, 69, 5.2)
    skull_(43, 17.6, 55.4)
    for j, (du, dv, h) in enumerate(((-1.8, -.6, 0), (1.6, .8, 0), (0, -.2, 1.7))):  # the other holds a few writs, rolled
        stud(121+du*.6, 18.2+dv, 70+h, 1.05, 6.4-j, PAPER, 4, 'parch', 'u'); stud(121+du*.6, 18.2+dv, 70+h, 1.15, .9, RED, 4, 'smooth', 'u')
# (u, head, width, drop): beside each confessional's pane, and on the blank iron between it and its pier
WRITS = [(8.9, 59, 4.4, 24), (35.6, 51, 4.8, 22), (41.2, 49, 4.8, 26)]
WRITS += [(164-u, z, w, h) for u, z, w, h in WRITS]
def crest(u, v, z):  # an open book that burns, leaned out from the gable's peak
    box('metal', u-1.8, u+1.8, v-4, v+.6, z-3.6, z-1.6, GOLD, .3)
    with at(tr(u, v, z), rot('x', .85)):
        for s in (-1, 1):
            with at(rot('y', -s*.26)):
                a, b = sorted((s*.2, s*10.4)); box('leather', a, b, -4.2, 4.2, -.6, .4, RED, 0)
                a, b = sorted((s*.5, s*9.6)); box('parch', a, b, -3.6, 3.6, .4, 1.5, PAPER, 0)
                for j in range(3):
                    a, b = sorted((s*1.8, s*(8.4-(j == 2)*3))); box('smooth', a, b, -1.8+j*1.8, -1.2+j*1.8, 1.5, 1.8, INK, 0)
    for du, k in ((0, 1.25), (-3, .85), (3.1, .95), (-6.2, .55), (6.3, .65)): flames(u+du, v-3.4, z+1.6+abs(du)*.22, k)
def engine():  # 164 x 24 x 98: a high tribunal between two confessionals, the balance over it, the pyre under it
    box('stone', 0, 164, 0, 22, 0, 2.4, '#8a8480', .5); box('metal', 1, 163, 0, 21, 2.4, 4, BLACK, .4)
    for u in range(4, 164, 12): box('smooth', u-1.2, u+1.2, 20.9, 22.5, .5, 1.9, BONE, 0)
    for s in (0, 1):  # the confessionals
        u0, u1 = (3, 48) if not s else (116, 161); m = 22 if not s else 142
        box('metal', u0, u1, 0, 12, 4, 62, BLACK, .9)
        box('metal', u0-1, u1+1, 0, 13.6, 62, 64.6, PITCH, .5); box('metal', u0-.4, u1+.4, 0, 13, 64.6, 66, BRASS, 0)
        lancet(m-9, m+9, 38, 52, 12.8, 2*s, 1.6)
        ring('metal', [(m-11, 23), (m+11, 23), (m+11, 34), (m-11, 34), (m-11, 23)], [(m-9.4, 24.4), (m+9.4, 24.4), (m+9.4, 32.6), (m-9.4, 32.6), (m-9.4, 24.4)], 11.6, 13.4, BRASS)
        box('smooth', m-9.4, m+9.4, 11.6, 12.3, 24.4, 32.6, INK, 0)  # the grille one confesses through
        for j in range(-4, 5):
            for d in (-1, 1):
                if abs(j) <= 3: link((m+j*2.1-d*2.6, 12.9+.2*d, 24.6), (m+j*2.1+d*2.6, 12.9+.2*d, 32.4), .28, BRASS)
        ring('metal', [(m-9, 7), (m+9, 7), (m+9, 20), (m-9, 20), (m-9, 7)], [(m-7.4, 8.4), (m+7.4, 8.4), (m+7.4, 18.4), (m-7.4, 18.4), (m-7.4, 8.4)], 11.6, 13.6, IRON)
        with ext(e=.5): box('smooth', m-7.4, m+7.4, 11.7, 12.4, 8.4, 13, COAL, 0)
        box('smooth', m-7.4, m+7.4, 11.7, 12.2, 13, 18.4, CHAR, 0)
        for j, k in enumerate((-4.6, -.6, 3.8)): flames(m+k, 12.9, 9, .9+.25*(j == 1))
        bars(m-7.4, m+7.4, 8, 19, 14, 5, .45)
        for u, z, w, h in WRITS:
            if u0 < u < u1: writ(u, z, 12.4, w, h)
        for j, h in enumerate((6, 9, 12, 9, 6)):  # the candle-spikes of its roof
            u = m-16+j*8
            spike(u, 8, 65.8, h*.55, .8); taper(u, 8, 65.8+h*.55-.6, 3.2+j % 2)
        for u in (u0+2, u1-2): box('metal', u-1.6, u+1.6, 9, 12.8, 4, 62, PITCH, 0); spike(u, 10.8, 65.8, 11, 1.1)
    for u in (51, 113):  # the piers between
        box('metal', u-4, u+4, 0, 14, 4, 74, PITCH, .8)
        for z in (20, 36): box('metal', u-4.7, u+4.7, 0, 14.7, z, z+2, BRASS, 0)
        box('metal', u-5, u+5, 0, 15, 72, 74.6, BLACK, .5); spike(u, 7, 74.6, 14, 1.6)
        ring('metal', [(u-2.8, 41), (u+2.8, 41), (u+2.8, 66), (u, 70), (u-2.8, 66), (u-2.8, 41)], [(u-1.6, 42.2), (u+1.6, 42.2), (u+1.6, 65), (u, 67.6), (u-1.6, 65), (u-1.6, 42.2)], 13.6, 15, STEEL)
        stud(u, 14.6, 68.4, 1.9, .9, RED, 7)
        for z in (10, 28): stud(u, 14.4, z, 1.5, 1, GOLD, 5, 'metal')
    box('metal', 55, 109, 0, 11, 4, 80, BLACK, .9)  # the tribunal
    prism('metal', [(54, 80), (110, 80), (110, 82), (82, 92), (54, 82)], 0, 12.6, .5, PITCH)
    for s in (-1, 1): link((82+s*28.4, 12.2, 82.4), (82, 12.2, 92.4), .9, BRASS)
    lancet(65, 99, 40, 68, 12, 1, 2.2)
    for u in (58.4, 105.6):  # its colonnettes
        lathe('metal', [(2.2, 0), (1.2, 3), (1.2, 37), (2.4, 41)], 5, (u, 12.6, 33), BRASS)
    box('metal', 55, 109, 10, 17, 29.6, 32.4, PITCH, .5); box('metal', 55.6, 108.4, 16.6, 17.4, 30.2, 31.6, BRASS, 0)  # the judge's ledge
    with at(tr(82, 13.8, 32.8), rot('x', -.16)):
        for i in range(17):
            for j in range(2): box('smooth', -22+i*44/17+.5, -22+(i+1)*44/17-.5, -2.3+j*2.7, -.3+j*2.7, 0, .5, BONE if (i*3+j) % 7 else RED, 0)
    for u in (57.4, 106.6): taper(u, 15.4, 32.4, 4.4, .9)
    with ext(e=.3): box('smooth', 58, 106, 10.9, 11.5, 6, 20, '#8a2408', 0)  # the pyre: its furnace, its wood, its fire
    with ext(e=.55): box('smooth', 60, 104, 11.4, 12.4, 5.6, 8.2, COAL, .3)
    for u, a, z in ((66, .42, 9), (76, -.3, 8.6), (88, .26, 9), (98, -.45, 8.8), (71, -.5, 8.2), (93, .5, 8.2), (82, .08, 8)):
        with at(tr(u, 14.6, z), rot('y', a)): lathe('wood', [(1.35, -6.5), (1.35, 6.5)], 4, (0, 0, 0), LOG, 'u')
    for j, (u, k) in enumerate(((62, 1.3), (67, 1.9), (71.5, 1.4), (76, 2.4), (82, 2.9), (87.5, 2.2), (92, 1.5), (97, 2), (102, 1.3))): flames(u, 13.2+(j % 2)*.8, 9.2, k*.95)
    ring('metal', [(55, 4), (109, 4), (109, 22), (96, 27), (82, 29.4), (68, 27), (55, 22), (55, 4)], [(59, 5.4), (105, 5.4), (105, 19.6), (95, 23.6), (82, 25.6), (69, 23.6), (59, 19.6), (59, 5.4)], 11, 17.6, IRON)
    bars(59, 105, 5, 24, 17, 9, .55)
    box('metal', 59, 105, 16.2, 18, 15.4, 16.6, BLACK, 0)
    for j in (0, 1, 2, 3, 5, 6, 7, 8): spike(59+46*(j+.5)/9, 17, 22.8+3*math.sin(math.pi*(j+.5)/9), 4.6, .6, BRASS)  # none behind the seal
    with at(tr(82, 17.4, 27.6)):
        stud(0, .4, 0, 3.4, 1.4, GOLD, 8, 'metal'); stud(0, 1.3, 0, 2.4, .8, RED, 8)
    scales()
    crest(82, 16, 89)

def engine_far():  # the same from across the hall: its masses, panes, balance and fire
    box('stone', 0, 164, 0, 22, 0, 2.4, '#8a8480', 0); box('metal', 1, 163, 0, 21, 2.4, 4, BLACK, 0)
    for u0, u1, m, s in ((3, 48, 22, 0), (116, 161, 142, 1)):
        box('metal', u0, u1, 0, 12, 4, 62, BLACK, 0); box('metal', u0-1, u1+1, 0, 13.6, 62, 66, BRASS, 0)
        box('metal', m-11, m+11, 11, 12.6, 36, 54, BRASS, 0); pane(m-9, m+9, 38, 52, 12.8, 2*s)
        prism('metal', [(m-11, 54), (m+11, 54), (m, 63)], 11, 12.6, 0, BRASS)
        box('metal', m-10, m+10, 11, 12.6, 23, 34, BRASS, 0); box('smooth', m-9, m+9, 12, 13, 24.4, 32.6, INK, 0)
        with ext(e=.5): box('smooth', m-7.4, m+7.4, 12, 13, 8.4, 18, COAL, 0)
        for j in range(3): box('metal', m-6+j*5, m-5+j*5, 13, 13.8, 7, 19, BLACK, 0)
        for u, z, w, h in WRITS:
            if u0 < u < u1: box('parch', u-w/2, u+w/2, 12, 13, z-h, z, PAPER, 0); box('smooth', u-.7, u+1.3, 13, 13.6, z-h, z-h+2, RED, 0)
        for j, h in enumerate((6, 9, 12, 9, 6)):
            u = m-16+j*8; box('metal', u-.7, u+.7, 7.3, 8.7, 66, 66+h*.55, BLACK, 0); box('smooth', u-.6, u+.6, 7.4, 8.6, 66+h*.55, 68+h*.55, WAX, 0)
            with ext(e=1): box('smooth', u-.45, u+.45, 7.55, 8.45, 68+h*.55, 70+h*.55, '#ffc06a', 0)
    for u in (51, 113):
        box('metal', u-4, u+4, 0, 14, 4, 74, PITCH, 0); box('metal', u-2.8, u+2.8, 13.6, 14.6, 41, 68, STEEL, 0); box('smooth', u-1.6, u+1.6, 14.4, 15, 66.6, 70, RED, 0)
        lathe('metal', [(2, 0), (.1, 14)], 4, (u, 7, 74), BLACK)
    box('metal', 55, 109, 0, 11, 4, 80, BLACK, 0); prism('metal', [(54, 80), (110, 80), (110, 82), (82, 92), (54, 82)], 0, 12.6, 0, PITCH)
    ring('metal', [(62.8, 37.8), (101.2, 37.8), (101.2, 68.4), (82, 85), (62.8, 68.4), (62.8, 37.8)], [(65, 40), (99, 40), (99, 68), (82, 82.3), (65, 68), (65, 40)], 11.2, 13.2, BRASS)
    pane(65, 99, 40, 68, 12, 1); prism('smooth', [(65, 68), (99, 68), (82, 82.3)], 11.4, 11.9, 0, PITCH)
    box('metal', 55, 109, 10, 17, 29.6, 32.4, BRASS, 0); box('smooth', 60, 104, 12, 16, 32.4, 33.2, BONE, 0)
    with ext(e=.3): box('smooth', 58, 106, 11, 11.5, 6, 25, '#8a2408', 0)
    with ext(e=.55):
        for u, k in ((66, 9), (74, 13), (82, 16), (90, 12), (98, 10)): prism('smooth', [(u-4.5, 6), (u+4.5, 6), (u+1, 6+k)], 12, 13.6, 0, FIRE)
    for j in range(9): u = 59+46*(j+.5)/9; box('metal', u-.6, u+.6, 16.4, 17.6, 5, 25, BLACK, 0)
    ring('metal', [(55, 4), (109, 4), (109, 22), (82, 29.4), (55, 22), (55, 4)], [(59, 5.4), (105, 5.4), (105, 19.6), (82, 25.6), (59, 19.6), (59, 5.4)], 11, 17.6, IRON)
    for a, b in (((43, 80.6), (82, 84)), ((82, 84), (121, 87.6))): link((a[0], 18.4, a[1]), (b[0], 18.4, b[1]), 1.3, GOLD)
    box('metal', 80.4, 83.6, 11, 19.8, 82, 87, GOLD, 0)
    for u, zt, zp in ((43, 79.6, 56), (121, 86.6, 69)):
        lathe('metal', [(.3, -1.6), (5.3, .9), (.3, .5)], 8, (u, 18.2, zp), GOLD)
        for s in (-1, 1): link((u, 18.2, zt), (u+s*4.8, 18.2, zp+.7), .45)
    box('smooth', 40.6, 45.4, 16.4, 21, 56, 62, BONE, 0); box('parch', 117.5, 124.5, 16, 20.6, 69.4, 73, PAPER, 0)
    for s in (-1, 1):
        with at(tr(82, 16, 89), rot('x', .85), rot('y', -s*.26)):
            a, b = sorted((s*.2, s*10.4)); box('leather', a, b, -4.2, 4.2, -.6, .4, RED, 0)
            a, b = sorted((s*.5, s*9.6)); box('parch', a, b, -3.6, 3.6, .4, 1.5, PAPER, 0)
    with ext(e=.55):
        for du, k in ((-3, 3.4), (0, 6), (3, 3.8)): prism('smooth', [(82+du-1.6, 91.6), (82+du+1.6, 91.6), (82+du, 91.6+k)], 11, 12.4, 0, FIRE)

def confessor():  # a room's confession-recorder, 32 x 10 x 24: its grille, its pane, its horn, the wax drum on top
    box('metal', 0, 32, 0, 9.4, 0, 1.6, PITCH, 0)
    box('metal', .8, 31.2, .4, 7.4, 1.6, 19.6, BLACK, .6); box('metal', .4, 31.6, .2, 8, 19.2, 20.6, BRASS, 0)
    ring('metal', [(4, 9.2), (22, 9.2), (22, 18.8), (4, 18.8), (4, 9.2)], [(5.4, 10.4), (20.6, 10.4), (20.6, 17.6), (5.4, 17.6), (5.4, 10.4)], 7, 8.8, BRASS)
    pane(5.4, 20.6, 10.4, 17.6, 7.8, 3)
    box('smooth', 4.6, 21.4, 7, 7.7, 2.8, 8, INK, 0)
    ring('metal', [(3.6, 2.2), (22.4, 2.2), (22.4, 8.9), (3.6, 8.9), (3.6, 2.2)], [(4.8, 3.2), (21.2, 3.2), (21.2, 7.8), (4.8, 7.8), (4.8, 3.2)], 7.2, 8.2, BRASS)
    for j in range(6): box('metal', 5.6+j*2.8, 6.5+j*2.8, 7.6, 9, 2.9, 8.1, BRASS, 0)
    box('metal', 4.2, 21.8, 7.4, 8.6, 5.1, 5.9, BRASS, 0)
    lathe('metal', [(.9, 0), (1, 1), (1.8, 2.4), (3.9, 3.6), (4.2, 3.9), (3.5, 3.9), (.3, 1.8)], 7, (26.6, 6.6, 13.8), GOLD, 'v')  # the horn
    tube('leather', [(26.6, 7.6, 13.8), (26.6, 8.6, 8), (23.4, 8.4, 4)], .55, 4, DARK, n=2)
    for u, c in ((24.6, RED), (28.4, GOLD)): stud(u, 7.8, 4.4, .9, 1, c)
    cyl('smooth', (10, 4, 21.8), 1.7, 9, 8, 0, '#8a6a40', 'u')  # the wax drum, its cheeks, its crank
    for u in (5, 15): box('metal', u-.6, u+.6, 2.8, 5.2, 20.4, 23.2, BRASS, 0)
    link((15.4, 4, 21.8), (17.6, 4, 21.8), .35); link((17.6, 4, 21.8), (17.6, 6, 23), .35)
    for u, h in ((22.6, 2.2), (29, 2.8)): taper(u, 3, 20.4, h-1.6, .7)
    cyl('smooth', (2.4, 8, 14), .9, .6, 6, 0, RED, 'v')
    for s in (-.45, .45): box('parch', 2.4+s-.4, 2.4+s+.4, 7.5, 7.8, 8.6, 14, PAPER, 0)

def confessor_far():
    box('metal', 0, 32, 0, 9.4, 0, 1.6, PITCH, 0); box('metal', .8, 31.2, .4, 7.4, 1.6, 19.6, BLACK, 0); box('metal', .4, 31.6, .2, 8, 19.2, 20.6, BRASS, 0)
    box('metal', 4, 22, 7, 8.4, 9.2, 18.8, BRASS, 0); pane(5.4, 20.6, 10.4, 17.6, 8.8, 3)
    box('smooth', 4.6, 21.4, 7, 7.9, 2.8, 8, INK, 0)
    for j in range(3): box('metal', 7+j*5, 8.4+j*5, 7.6, 8.6, 2.8, 8, BRASS, 0)
    lathe('metal', [(1, 0), (4.2, 3.9), (.3, 2)], 4, (26.6, 6.6, 13.8), GOLD, 'v')
    box('smooth', 5.5, 14.5, 2.4, 5.6, 20.6, 23.4, '#8a6a40', 0)
def cauldron():  # the refectory's dispenser, 32 x 16 x 36: an iron cauldron hung over coals, a shelf of tin cups
    box('stone', 0, 32, 0, 15.4, 0, 1.4, ASH, 0)
    lathe('metal', [(7.2, 0), (8, 2.8), (7.2, 2.8), (6.4, 1)], 5, (11.5, 8, 1.4), PITCH)  # the fire-basin
    with ext(e=.22): lathe('smooth', [(6.6, 0), (5, .7)], 7, (11.5, 8, 2.6), COAL)
    for j in range(7):
        a, q = j*2.4, 5.2*math.sqrt((j+.5)/7)
        with ext(e=.34 if j % 3 == 1 else 0), at(tr(11.5+q*math.cos(a), 8+q*math.sin(a), 3.3+.15*(j % 3)), rot('x', .3*math.sin(a*1.7)), rot('z', a)):
            lathe('smooth', [(.7, 0), (.89, .8+.1*(j % 2)), (.45, 1.5+.2*(j % 3))], 4, (0, 0, 0), '#ff6a20' if j % 3 == 1 else CHAR)
    for u, v, k in ((7, 12.4, .6),): flames(u, v, 3.4, k)
    lathe('metal', [(2, 0), (5.6, 1.4), (7.4, 5), (7.2, 8.6), (5.6, 12), (6.6, 14.2), (5.6, 14.2), (4.8, 11.6)], 8, (11.5, 8, 7.4), BLACK)
    lathe('metal', [(7.55, 0), (7.6, 1)], 8, (11.5, 8, 13.6), BRASS)
    lathe('smooth', [(5, 0), (4.6, .3)], 8, (11.5, 8, 19.8), '#6a3a1c')  # the brew
    for u in (1.6, 21.6):
        box('metal', u-.9, u+.9, 7.1, 8.9, 1.4, 33, PITCH, 0); spike(u, 8, 33, 3, .55)
        for v in (3, 13): link((u, v, 1.4), (u, 8, 9), .55, BLACK)
    box('metal', 1.6, 21.6, 7.2, 8.8, 31, 32.6, BLACK, 0)
    tube('metal', [(5, 8, 21), (6, 8, 25.6), (11.5, 8, 27.6), (17, 8, 25.6), (18, 8, 21)], .55, 4, STEEL, n=2)  # the bail
    lathe('metal', [(.4, 0), (.9, .9), (.4, 1.8)], 6, (11.5, 8, 27), GOLD)
    link((11.5, 8, 28.4), (11.5, 8, 31.2), .45)
    tube('metal', [(11.5, 14.6, 12.4), (11.5, 15.6, 12.2), (11.5, 15.7, 10.6)], .7, 5, BRASS, smooth=False)  # the tap
    box('smooth', 10.9, 12.1, 14.8, 16, 13, 14.4, RED, 0)
    box('wood', 22.8, 31.6, 1, 12, 12, 13.2, DARK, 0); box('wood', 22.8, 31.6, 1, 12, 22, 23.2, DARK, 0)
    for u in (23.6, 30.8): box('metal', u-.6, u+.6, 1, 2.6, 1.4, 27, BLACK, 0)
    for u, v, z in ((25.4, 8, 13.2), (29, 7, 13.2), (26.4, 7, 23.2)):
        lathe('metal', [(.9, 0), (1.6, 3.2), (1.3, 3.2), (.9, .6)], 4, (u, v, z), STEEL)
    lathe('smooth', [(1.8, 0), (2.2, 2), (.8, 3.6), (.8, 4.6)], 6, (29.4, 6, 23.2), '#7a4a30')
    box('wood', 23.4, 31, 4, 13.6, 1.4, 6.4, LOG, 0)
    for u in (25, 29.2): stud(u, 13.8, 4, .9, .7, BRASS, 6, 'metal')

def cauldron_far():
    box('stone', 0, 32, 0, 15.4, 0, 1.4, ASH, 0)
    lathe('metal', [(7, 0), (8, 2.8), (6.6, 2)], 4, (11.5, 8, 1.4), PITCH)
    with ext(e=.3): lathe('smooth', [(6.8, 0), (4, 1)], 4, (11.5, 8, 2.8), COAL)
    lathe('metal', [(2, 0), (7.4, 5), (5.6, 12), (6.6, 14.2), (5, 13)], 4, (11.5, 8, 7.4), BLACK)
    box('smooth', 7.5, 15.5, 4, 12, 20, 20.6, '#6a3a1c', 0)
    for u in (1.6, 21.6): box('metal', u-.9, u+.9, 7.1, 8.9, 1.4, 36, PITCH, 0)
    box('metal', 1.6, 21.6, 7.2, 8.8, 31, 32.6, BLACK, 0); box('metal', 11, 12, 7.5, 8.5, 21.6, 31, STEEL, 0)
    for z in (12, 22): box('wood', 22.8, 31.6, 1, 12, z, z+1.2, DARK, 0)
    for u, z in ((27, 13.2), (27, 23.2)): box('metal', u-1.4, u+1.4, 6, 9, z, z+3.2, STEEL, 0)
    box('wood', 23.4, 31, 4, 13.6, 1.4, 6.4, LOG, 0)
def beacon(k):  # the witch-hunt's skyline, at a fifth of its size as the hive's towers (furniture.py tower); seen from above
    with at(np.diag([.2, .2, .2, 1.])): beacon_(k)
def pyre(z, r, h, seg=3):  # a bright fire on a crown
    for dx, dy, q, c in ((0, 0, 1, FIRE), (.5, .2, .68, COAL), (-.45, -.3, .66, '#ffb040')):
        with ext(e=.48): lathe('smooth', [(r*.45*q, 0), (r*.62*q, h*.2*q), (r*.3*q, h*.55*q), (.6, h*q)], seg, (dx*r, dy*r, z), c)
def light(x, d, z, w, h, col='#ff9a3e', e=.3):  # a pointed window on the face at +d
    with ext(e=e): prism('smooth', [(x-w, z), (x+w, z), (x+w, z+h), (x, z+h+w*1.6), (x-w, z+h)], d, d+1.5, 0, col)
def body(a, z0, z1, col, sides=4, win=0, rows=0):  # a square shaft, its corner buttresses, its windows
    box('stone', -a, a, -a, a, z0, z1, col, 0)
    for s in (-1, 1):
        for q in (-1, 1): box('stone', s*a-5, s*a+5, q*a-5, q*a+5, z0, z1, '#2e2a2c', 0)
    for side in range(4):
        with at(rot('z', side*math.pi/2)):
            for h in range(rows):
                if R.random() < win: light(R.choice((-.4, 0, .4))*a, a, z0+40+h*(z1-z0-70)/max(rows, 1), 4.5, 22, R.choice(('#ff9a3e', '#ffb860', '#e8451a')))
def beacon_(k):
    stone, dk = '#564e50', '#2e2a2c'
    if k == 0:  # the cathedral of judgement: a nave, its rose of fire, a tall spire between two lesser
        body(44, 0, 470, stone, win=.4, rows=4)
        for side in range(4):
            with at(rot('z', side*math.pi/2)):
                prism('stone', [(-44, 470), (44, 470), (0, 560)], 36, 46, 0, dk)
                with ext(e=.34): cyl('smooth', (0, 47, 500), 15, 2, 8, 0, '#e8451a', 'v')
        body(27, 470, 760, stone, win=.6, rows=2)
        lathe('stone', [(38, 0), (30, 20), (4, 300), (.6, 320)], 5, (0, 0, 760), dk)
        for s in (-1, 1):
            for q in (-1, 1): lathe('stone', [(11, 0), (.4, 140)], 4, (s*40, q*40, 470), dk)
        box('metal', -1.6, 1.6, -1.6, 1.6, 1070, 1180, PITCH, 0); box('metal', -20, 20, -2, 2, 1140, 1148, GOLD, 0)
        for s in (-1, 1): box('metal', s*19-1, s*19+1, -1, 1, 1108, 1140, PITCH, 0); box('metal', s*19-8, s*19+8, -8, 8, 1102, 1110, GOLD, 0)
    elif k == 1:  # the gibbet-crane: a braced shaft, its long jib, a cage on a chain, a watch-fire
        body(26, 0, 600, stone, win=.4, rows=4)
        box('stone', -34, 34, -34, 34, 600, 624, dk, 0)
        for s in (-1, 1):
            for q in (-1, 1): box('metal', s*22-3, s*22+3, q*22-3, q*22+3, 624, 940, PITCH, 0)
        for z in (624, 730, 836):
            for side in range(4):
                with at(rot('z', side*math.pi/2)): link((-22, 22, z), (22, 22, z+106), 2.4, PITCH)
        box('stone', -30, 30, -30, 30, 940, 958, dk, 0)
        box('metal', -46, 54, -5, 5, 1056, 1070, BLACK, 0); box('metal', -5, 5, -5, 5, 958, 1180, PITCH, 0); box('metal', -52, -32, -12, 12, 1028, 1056, BLACK, 0)
        for a, b in ((50, 0), (-44, 0)): link((a, 0, 1070), (b, 0, 1180), 1.8, STEEL)
        link((48, 0, 1056), (48, 0, 940), 2, STEEL)
        lathe('metal', [(3, 0), (17, 12), (17, 14)], 5, (48, 0, 926), BLACK)
        for i in range(6): a = i*math.pi/3; box('metal', 48+15*math.cos(a)-1.6, 48+15*math.cos(a)+1.6, 15*math.sin(a)-1.6, 15*math.sin(a)+1.6, 868, 938, BLACK, 0)
        cyl('metal', (48, 0, 866), 17, 6, 6, 0, BLACK)
        lathe('metal', [(12, 0), (24, 26), (20, 26)], 5, (0, 24, 952), BLACK)
        with at(tr(0, 24, 0)): pyre(974, 20, 74, 5)
    else:  # the brazier column: a ringed shaft, a basket of iron, a great fire
        lathe('stone', [(46, 0), (42, 60), (22, 760), (44, 850), (44, 868)], 6, (0, 0, 0), stone)
        for z in (300, 640): lathe('metal', [(31, 0), (31, 18)], 5, (0, 0, z), PITCH)
        for side in (0, 2):
            with at(rot('z', side*math.pi/2+math.pi/8)): light(0, 23, 560, 5, 26)
        lathe('metal', [(18, 0), (52, 62), (54, 74), (46, 74), (30, 40)], 6, (0, 0, 868), BLACK)
        for i in range(6):
            a = i*math.pi/3; lathe('metal', [(4, 0), (.4, 60)], 3, (50*math.cos(a), 50*math.sin(a), 936), PITCH)
        pyre(936, 44, 230)

MODELS = {  # build.py's
    'COGITATOR contrast': (engine, (5800, 1800), (0, 164, 0, 24, 0, 98)), 'roomcog contrast': (confessor, (1000, 250), (0, 32, 0, 10, 0, 24)), 'RECAFF contrast': (cauldron, (1000, 250), (0, 32, 0, 16, 0, 36)),
    'TOWER_0 contrast': (lambda: beacon(0), (900,), None), 'TOWER_1 contrast': (lambda: beacon(1), (900,), None), 'TOWER_2 contrast': (lambda: beacon(2), (500,), None),
}
FAR = {'COGITATOR contrast': engine_far, 'RECAFF contrast': cauldron_far, 'roomcog contrast': confessor_far}
