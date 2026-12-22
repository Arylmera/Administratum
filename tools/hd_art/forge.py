# Ordo Machinum's own pieces, original designs: the forge-archive's engine, its room computer, its victualler and the
# stacks beyond its glass. Each stands in the box of the piece it takes the place of (ui/hd/look.js `models`).
from kit import *
from furniture import BRASS, GOLD, IRON, STEEL, BONE, RED, DARK, INK, GREEN, PAPER, keys, skull, trim, candle
SOOT, RUST = '#2a2826', '#6e4a34'

def rivets(us, zs, v, r=.55):
    for u in us:
        for z in zs: lathe('metal', [(r, 0), (r*.7, r*.7), (.05, r)], 5, (u, v, z), STEEL, 'v')
def screen(u0, u1, z0, z1, v, k=0, rows=1):  # a riveted hood round a flat pane
    ring('metal', [(u0-2, z0-2), (u1+2, z0-2), (u1+2, z1+2), (u0-2, z1+2), (u0-2, z0-2)], [(u0, z0), (u1, z0), (u1, z1), (u0, z1), (u0, z0)], v-.6, v+1.8, BRASS)
    quad('screen', [(u0, v+.2, z0), (u1, v+.2, z0), (u1, v+.2, z1), (u0, v+.2, z1)], ((k, 0), (k+1, 0), (k+1, rows), (k, rows)), GREEN)
def dial(u, z, v, r, col=PAPER, turn=.6):
    cyl('metal', (u, v+.4, z), r, 1.2, 14, .2, GOLD, 'v'); cyl('smooth', (u, v+1, z), r*.78, .3, 12, .05, col, 'v')
    a = math.pi*turn; box('metal', u-.25, u+.25, v+1.1, v+1.4, z-.3, z+.3, INK, 0); tube('metal', [(u, v+1.4, z), (u+r*.62*math.cos(a), v+1.4, z+r*.62*math.sin(a))], .18, 4, INK, smooth=False)
def fan(u, z, v, r):  # a blower's mouth: its rim, its blades turned, its hub
    ring('metal', [(u+r*math.cos(2*math.pi*j/20), z+r*math.sin(2*math.pi*j/20)) for j in range(21)], [(u+r*.82*math.cos(2*math.pi*j/20), z+r*.82*math.sin(2*math.pi*j/20)) for j in range(21)], v-.6, v+2, BRASS)
    cyl('metal', (u, v-.3, z), r*.82, .5, 16, 0, INK, 'v')
    for j in range(7):
        with at(tr(u, v+.7, z), rot('y', 2*math.pi*j/7), rot('x', .5)): box('metal', r*.16, r*.76, -.15, .15, -r*.16, r*.16, RUST, 0)
    cyl('metal', (u, v+1, z), r*.22, 1.6, 8, .2, GOLD, 'v')

def engine():  # the forge's logic engine, 164 x 24 x 98: two blower towers, three great panes, one long bank of keys
    box('metal', 0, 164, 0, 21, 0, 3.4, SOOT, .5)
    for s in (0, 1):  # the towers
        u0 = 2 if not s else 134; m = u0+14
        box('metal', u0, u0+28, 0, 14, 3.4, 78, IRON, 1); trim(u0, u0+28, 0, 14, 76.5, 3, .8, 'metal', RUST); trim(u0, u0+28, 0, 14, 25, 2, .6, 'metal', RUST)
        fan(m, 63, 14.4, 9.5); fan(m, 40, 14.4, 9.5)
        for j in range(5):
            with at(tr(m, 14.3, 7.2+j*3.4), rot('x', -.6)): box('metal', -10, 10, -.2, 2.2, -.3, .3, SOOT, 0)
        rivets((u0+2, u0+26), (30, 51.5, 73), 14)
        for j, h in enumerate((92, 96, 89)):  # the stacks it breathes by
            x = u0+6+j*8; cyl('metal', (x, 6, (79+h)/2), 2.6, h-79, 9, .2, SOOT); lathe('metal', [(3.4, 0), (3.6, 1), (2.6, 1.6)], 9, (x, 6, h-1.6), BRASS)
            with ext(e=.35): cyl('smooth', (x, 6, h-1.1), 2, .3, 8, 0, '#ff7a30')
        for j in range(3):  # pipes down the flank
            x = (.9+j*.9) if not s else (163.1-j*.9); tube('metal', [(x, 15.5+j*1.6, 4), (x, 15.5+j*1.6, 30), (x, 15.5+j*1.6, 70)], .9, 6, (BRASS, RUST, SOOT)[j], smooth=False)
            for z in (18, 46, 66): cyl('metal', (x, 15.5+j*1.6, z), 1.25 if 1.25 <= x <= 162.75 else .88, 1.6, 7, .1, STEEL)
    box('metal', 30, 134, 0, 12, 3.4, 82, IRON, .8); trim(30, 134, 0, 12, 82, 2.4, .5, 'metal', RUST); box('metal', 58.4, 60.6, 11, 14, 27, 82, SOOT, .3); box('metal', 103.4, 105.6, 11, 14, 27, 82, SOOT, .3)
    screen(35, 54, 54, 76, 12.6, 0); screen(110, 129, 54, 76, 12.6, 2); screen(65, 99, 42, 77, 12.6, 1, 1)
    for u, c, t in ((39.6, PAPER, .7), (49.6, PAPER, .35), (114.6, RED, .55), (124.6, RED, .8)): dial(u, 43.5, 12, 4.4, c, t)
    for a in (34, 109):  # levers under the dials
        box('metal', a, a+21, 12, 13.4, 30, 36, SOOT, .2)
        for j in range(5): tube('metal', [(a+3+j*3.8, 13, 31.6), (a+3+j*3.8, 16.4, 34 if j % 2 else 30.6)], .35, 5, STEEL, smooth=False); cyl('smooth', (a+3+j*3.8, 16.6, 34 if j % 2 else 30.6), .8, .9, 6, .2, RED if j == 2 else BONE)
    for j in range(9): cyl('metal', (68+j*3.5, 13, 35), 1.1, 1.4, 8, .15, (GOLD, RED, STEEL)[j % 3], 'v')
    rivets((32.4, 57, 62.5, 101.5, 107.4, 131.6), (30, 39, 51, 79.5), 12)
    with at(tr(82, 15, 23.4), rot('x', -.3)):  # the keys, one bank from tower to tower
        box('metal', -52, 52, -4, 8, -1.6, 0, RUST, .4); keys(-50, 50, -2.4, 6.8, 0, 38, 4, '#8f8a80')
    with ext(e=.42): box('smooth', 40, 124, 11.7, 12.4, 6, 17, '#ff6a26', 0)  # the furnace behind its bars
    for j in range(22): box('metal', 39.4+j*4, 40.8+j*4, 12, 13.8, 5, 18.4, SOOT, .15)
    box('metal', 37, 127, 11.8, 14.6, 17.6, 19.4, BRASS, .3)
    with at(tr(82, 11, 89)):  # the crown: a cog, a skull with a lens for one eye
        prism('metal', gear(8.6, 12, .2), -3, 0, .3, BRASS); prism('metal', [(x*.7, z*.7) for x, z in gear(8.6, 24, .02)], 0, .8, .1, SOOT)
        with at(tr(0, 2.6, -4.6)): skull(0, 0, 0, 1.75)
        cyl('metal', (1.4, 4.9, -.1), 1.1, 1.8, 9, .2, STEEL, 'v')
        with ext(e=.45): cyl('smooth', (1.4, 5.9, -.1), .7, .2, 8, 0, '#ff5a2a', 'v')
    for a, b in ((44, 70), (120, 94)): tube('metal', [(a, 6, 84), (a, 6, 90), ((a+b)/2, 6, 94), (b, 6, 90), (b, 6, 84)], 1.5, 7, RUST, rib=1)

def engine_far():  # the same, seen from across the hall: its masses, its panes, its fire, nothing the eye loses there
    box('metal', 0, 164, 0, 20, 0, 3.4, SOOT, 0); box('metal', 30, 134, 0, 12, 3.4, 84, IRON, 0); box('metal', 30, 134, 11, 23, 21, 25, RUST, 0); box('metal', 37, 127, 11.8, 14.6, 17.6, 19.4, BRASS, 0)
    for u0 in (2, 134):
        box('metal', u0, u0+28, 0, 14, 3.4, 79, IRON, 0); box('metal', u0-.6, u0+28.6, 0, 14.6, 76, 79, RUST, 0); box('metal', u0-.6, u0+28.6, 0, 14.6, 25, 27, RUST, 0)
        for z in (63, 40): cyl('metal', (u0+14, 15, z), 9.5, 2, 12, 0, BRASS, 'v'); cyl('metal', (u0+14, 15.4, z), 7.8, 1.8, 10, 0, INK, 'v'); cyl('metal', (u0+14, 16, z), 2, 1.6, 6, 0, GOLD, 'v')
        for j, h in enumerate((92, 96, 89)): cyl('metal', (u0+6+j*8, 6, (79+h)/2), 2.8, h-79, 6, 0, SOOT)
    for u0, u1, z0, z1, k in ((35, 54, 54, 76, 0), (110, 129, 54, 76, 2), (65, 99, 42, 77, 1)):
        box('metal', u0-2, u1+2, 11, 13.6, z0-2, z1+2, BRASS, 0); quad('screen', [(u0, 13.8, z0), (u1, 13.8, z0), (u1, 13.8, z1), (u0, 13.8, z1)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), GREEN)
    for u, c in ((39.6, PAPER), (49.6, PAPER), (114.6, RED), (124.6, RED)): cyl('smooth', (u, 12.6, 43.5), 4, 1.4, 8, 0, c, 'v')
    with ext(e=.42): box('smooth', 40, 124, 11.7, 12.6, 6, 17, '#ff6a26', 0)
    for j in range(8): box('metal', 45+j*10, 48+j*10, 12, 13.8, 5, 18, SOOT, 0)
    prism('metal', [(82+x, 89+z) for x, z in gear(8.6, 8, .2)], 9, 12, 0, BRASS); box('smooth', 79.4, 84.6, 11, 14.6, 85, 93, BONE, 0)

def reels():  # a room's computer: 32 x 10 x 24, two reels of punched tape over a pane
    box('metal', 0, 32, 0, 9.6, 0, 1.8, SOOT, .3); box('metal', .8, 31.2, .4, 8, 1.8, 22.6, IRON, .7); trim(.8, 31.2, .4, 8, 22.4, 1.2, .4, 'metal', RUST)
    for u in (7, 18):
        cyl('metal', (u, 8.3, 16.6), 4.6, .7, 16, .1, STEEL, 'v'); cyl('parch', (u, 8.7, 16.6), 3.4, .5, 14, 0, PAPER, 'v'); cyl('metal', (u, 9.1, 16.6), 1.1, .6, 8, .1, GOLD, 'v')
    tube('parch', [(7, 8.9, 12.2), (12.5, 9.1, 11), (18, 8.9, 12.2)], .35, 4, PAPER)
    screen(3.2, 21.8, 4, 9.4, 8, 1); dial(27, 18.4, 7.8, 2.3); dial(27, 12.6, 7.8, 2.3, RED, .3)
    for k in range(4): box('metal', 24.4, 29.6, 7.9, 8.6, 3.4+k*1.7, 4.4+k*1.7, SOOT, 0)
def victualler():  # the refectory's dispenser, 32 x 16 x 36: a hatch, a glowing hob, a hopper, a tray of tins
    box('metal', 0, 32, 0, 15, 0, 2, SOOT, .3); box('metal', 1, 31, 0, 13, 2, 32, IRON, 1); trim(1, 31, 0, 13, 31.4, 1.6, .6, 'metal', RUST); rivets((3, 29), (4.5, 29.4), 13)
    screen(5.4, 26.6, 24.4, 28, 13, 1)
    ring('metal', [(4, 11), (28, 11), (28, 21.6), (4, 21.6), (4, 11)], [(6, 12.6), (26, 12.6), (26, 20), (6, 20), (6, 12.6)], 12.4, 14.4, BRASS)
    with ext(e=.4): box('smooth', 6, 26, 12.7, 13.2, 12.6, 20, '#ff7a30', 0)
    box('metal', 4.6, 27.4, 12.8, 15.8, 10.4, 11.4, STEEL, .2)
    for k in range(3): lathe('metal', [(1.5, 0), (1.5, 2.6), (1.2, 2.6), (1.1, .4)], 9, (10+k*6, 14.3, 11.4), (STEEL, RUST, STEEL)[k])
    for k in range(5): box('metal', 6+k*4.4, 8.4+k*4.4, 12.8, 13.6, 4.4, 8.4, SOOT, .1)
    lathe('metal', [(2.6, 0), (2.6, 1), (5.4, 2.8), (5.6, 2.8), (4.8, 1.6)], 12, (10, 6.4, 33), BRASS); tube('metal', [(24, 6, 32), (24, 6, 34.6), (28, 4, 34.6), (29.6, 2, 33)], 1, 6, RUST, n=3)

def stack(k):  # the forge-world's skyline, at a fifth of its size as the hive's towers (furniture.py tower); seen from above
    with at(np.diag([.2, .2, .2, 1.])): stack_(k)
def chimney(u, v, z0, z1, r, seg=10):
    lathe('metal', [(r*1.25, 0), (r*.74, z1-z0-34), (r*.98, z1-z0-26), (r*.98, z1-z0), (r*.7, z1-z0), (r*.66, z1-z0-22)], seg, (u, v, z0), SOOT)
    for f in (.3, .62): lathe('metal', [(r*(1.25-.5*f), 0), (r*(1.25-.5*f), 12)], seg, (u, v, z0+(z1-z0)*f), RUST)
    with ext(e=.4): cyl('smooth', (u, v, z1-14), r*.68, 4, seg, 0, '#ff6a26')
def works(a, b, z):  # a block of the works, its lit louvres
    box('stone', -a, a, -b, b, 0, z, '#57504a', 0); box('stone', -a-4, a+4, -b-4, b+4, z-14, z, '#3e3934', 0)
    for side in range(4):
        w, d = (a, b) if side % 2 == 0 else (b, a)
        with at(rot('z', side*math.pi/2)):
            for x in (-w*.5, w*.5): box('stone', x-3, x+3, d, d+5, z*.5, z, '#3e3934', 0)
            for h in range(9):
                if R.random() < .6:
                    x = R.choice((-.75, -.25, 0, .25, .75))*w
                    with ext(e=.24): quad('smooth', [(x-w*.16, d+1, z-40-h*38), (x+w*.16, d+1, z-40-h*38), (x+w*.16, d+1, z-28-h*38), (x-w*.16, d+1, z-28-h*38)], col='#ff9a4e')
def stack_(k):
    if k == 0:  # one great chimney on its works
        works(50, 50, 620); chimney(0, 0, 620, 1190, 34, 14)
        for s in (-1, 1): tube('metal', [(s*44, 30, 600), (s*44, 30, 700), (s*26, 16, 760)], 7, 6, RUST, n=3)
    elif k == 1:  # three flues of a row, a gantry between them
        works(50, 30, 540)
        for u, h in ((-32, 1190), (0, 1010), (32, 1110)): chimney(u, 0, 540, h, 15, 9)
        box('metal', -44, 44, -5, 5, 860, 872, RUST, 0)
    else:  # a cooling tower and the flare that burns beside it
        lathe('stone', [(50, 0), (48, 400), (36, 760), (33, 860), (38, 960), (34, 960), (30, 870)], 16, (0, 0, 0), '#57504a')
        with ext(e=.3): cyl('smooth', (0, 0, 850), 30, 4, 14, 0, '#c8501e')
        box('metal', 40, 50, -5, 5, 0, 1120, SOOT, 0); lathe('metal', [(5, 0), (9, 20), (7, 20)], 8, (45, 0, 1118), RUST)
        with ext(e=.6): lathe('smooth', [(3, 0), (9, 18), (6, 38), (.4, 72)], 8, (45, 0, 1134), '#ff8a3a')
MODELS = {  # build.py's
    'COGITATOR forge': (engine, (5800, 2700), (0, 164, 0, 24, 0, 98)), 'roomcog forge': (reels, (1000, 250), (0, 32, 0, 10, 0, 24)), 'RECAFF forge': (victualler, (1000, 250), (0, 32, 0, 16, 0, 36)),
    'TOWER_0 forge': (lambda: stack(0), (900,), None), 'TOWER_1 forge': (lambda: stack(1), (900,), None), 'TOWER_2 forge': (lambda: stack(2), (500,), None),
}
FAR = {'COGITATOR forge': engine_far}
