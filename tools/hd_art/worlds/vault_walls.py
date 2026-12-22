# Vault 111's walls: the riveted viewport, the cog door and its hazard frame, the ribbed columns, the lamps.
from vault_kit import *

def rrect(u0, u1, z0, z1, r, n=5):  # a rounded rectangle, closed
    P = []
    for cu, cz, a in ((u1-r, z0+r, -90), (u1-r, z1-r, 0), (u0+r, z1-r, 90), (u0+r, z0+r, 180)):
        P += [(cu+r*math.cos(math.radians(a+90*k/n)), cz+r*math.sin(math.radians(a+90*k/n))) for k in range(n+1)]
    return P + [P[0]]

def window(far=False):  # 36 wide: the viewport's thick frame; the pane is the app's, u 6..30, z 20..84
    n = 2 if far else 6
    ring('smooth', rrect(1, 35, 13, 92, 10, n), rrect(5, 31, 18.6, 86, 8, n), .5, 2.6, DARK)
    ring('metal', rrect(3.4, 32.6, 16.4, 88.2, 9, n), rrect(7.2, 28.8, 21.4, 82.6, 7.4, n), 1, 4, PALE)
    for z in (52,):  # the crossbar
        box('metal', 6.6, 29.4, 1, 3.4, z-1.2, z+1.2, PALE, 0 if far else .5)
    if far: return
    ring('smooth', rrect(7.2, 28.8, 21.4, 82.6, 7.4, n), rrect(7.9, 28.1, 22.1, 81.9, 7, n), .95, 2.4, BLK)
    rivets([(u, z) for u in (5.3, 30.7) for z in range(27, 80, 8)] + [(u, z) for u in (13, 18, 23) for z in (18.8, 85.6)], 3.4, CHROME, .65)
    rivets([(u, z) for u in (2.4, 33.6) for z in range(26, 84, 14)], 2.6, CHROME, .8)
    box('smooth', 4, 32, .5, 5.4, 9.6, 13.4, STEEL, .7); stripes(6, 30, 10.2, 12.8, 5.6, 3.4)
    for u in (7, 29): box('metal', u-1.2, u+1.2, .5, 4, 6, 10, DARK, .4)
    lit(16.6, 19.4, 2.4, 3.4, 93, 95, AMBER, .5, .8); box('metal', 15.6, 20.4, .5, 3, 91.6, 93.2, DARK, .4)

def gate(far=False):  # 64 x 60: a heavy frame round the way out, cog teeth over it, its opening u 16..48 under z 47
    for u0, u1 in ((2, 16), (48, 62)):
        box('smooth', u0, u1, .5, 12, 0, 50, STEEL, 0 if far else 1.2, jit=.02)
        stripes(u0+3, u1-3, 3, 40, 12.6, 6) if not far else bx(u0+3, u1-3, 12, 12.6, 3, 40, YELLOW)
        box('smooth', u0-1, u1+1, .5, 13.6, 0, 3, DARK, 0 if far else .6)
        if not far: rivets([(u, z) for u in (u0+1.6, u1-1.6) for z in range(6, 48, 7)], 12, CHROME, .7)
        lit((u0+u1)/2-1.6, (u0+u1)/2+1.6, 12, 13.4, 43, 46.4, RED, .5, .8)
    box('smooth', 2, 62, .5, 12.6, 47, 55, DARK, 0 if far else 1.2)
    for k in range(9):  # the teeth along the lintel's brow
        u = 7.6+k*6.1; prism('metal', [(u-2.2, 55), (u+2.2, 55), (u+1.3, 58.4), (u-1.3, 58.4)], 3, 11, 0 if far else .3, YELLOW)
    bx(22, 42, 12.6, 13.4, 47.8, 54.4, BLUE); numerals('111', 32, 13.4, 51.1, 4.8)
    for u in (15.2, 47.6): bx(u, u+1.2, 8, 12.8, 0, 47, CHROME, 'metal')
    bx(16, 48, .5, 14, 0, .6, DARK, 'metal')

def leaf(far=False):  # 16 x 47, hinged at u 0: half a cog door
    box('smooth', 0, 16, .4, 2.4, .4, 46.6, PALE, 0 if far else .5, jit=.02)
    n = 5 if far else 12
    for r0, r1, col, v in ((11, 13.4, YELLOW, 3.3), (5.4, 7, DARK, 3.7)):  # half rings about the seam
        for k in range(n):
            a = math.pi/2+math.pi*k/n; b = a+math.pi/n
            prism('metal', [(16+math.cos(t)*r, 25+math.sin(t)*r) for r, t in ((r0, a), (r1, a), (r1, b), (r0, b))], 2.4, v, 0, col)
    m = 3 if far else 6
    for k in range(m):  # its teeth, grown from the ring
        a = math.pi/2+math.pi*(k+.5)/m; c, q = math.cos(a), math.sin(a)
        prism('metal', [(16+c*r-q*t, 25+q*r+c*t) for r, t in ((13, -1.9), (15.7, -1.1), (15.7, 1.1), (13, 1.9))], 2.3, 3.25, 0, YELLOW)
    bx(12.6, 16, 2.4, 3.6, 22, 28, DARK, 'metal')
    stripes(1, 15, 2, 6.4, 3, 3.6) if not far else bx(1, 15, 2.4, 3, 2, 6.4, YELLOW)
    if not far:
        rivets([(u, z) for u in (1.6, 14.4) for z in (9, 14, 38, 43.5)] + [(5, 44), (9, 44)], 2.4, CHROME, .6)
        for z in (11, 39): box('metal', .2, 6, 2.4, 3.2, z-1.2, z+1.2, DARK, .3)

def pilaster(far=False):  # 14 x 8 x 124: a ribbed steel column, a red caged lamp on it
    box('smooth', 1, 13, .2, 2.6, 0, 122, STEEL, 0 if far else .6, jit=.02)
    for u in (2.6, 7, 11.4):
        if far and u == 7: continue
        box('smooth', u-1.2, u+1.2, 2.4, 4, 8, 84, PALE, 0 if far else .6, jit=.02)
    for z0, z1 in ((0, 8), (84, 89), (119, 124)): box('smooth', .4, 13.6, .2, 4.8, z0, z1, DARK, 0 if far else .7)
    box('metal', 3.4, 10.6, 2.4, 4.6, 93, 108, DARK, 0 if far else .6)
    with ext(e=.55): lathe('smooth', [(2.4, 0), (2.6, 4), (2, 6), (.3, 6.8)], 8 if far else 12, (7, 5.2, 97), '#ff4a3a')
    cyl('metal', (7, 5.2, 96.4), 3, 1.2, 8 if far else 14, .3, DARK)
    if not far:
        for a in (0, 1.05, 2.1, 3.14): tube('metal', [(7+2.9*math.cos(a), 5.2+2.6*math.sin(a), 96.6), (7+2.9*math.cos(a), 5.2+2.6*math.sin(a), 102), (7, 5.2, 105)], .22, 4, CHROME, n=3)
        rivets([(u, z) for u in (2, 12) for z in (4, 86.5)], 4.8, CHROME, .6)

def censer(far=False):  # 10 x 10 x 20 on the wall: a caged lamp at the end of its arm
    box('metal', 2.4, 7.6, .2, 1.4, 12, 19, DARK, 0 if far else .4)
    tube('metal', [(5, 1, 16), (5, 4, 18.6), (5, 6, 15)], .6, 5 if far else 7, CHROME, n=2 if far else 4)
    lathe('smooth', [(3.3, 12.4), (2.6, 14), (1, 15.2)], 8 if far else 14, (5, 6, 0), YELLOW)
    with ext(e=.6): lathe('smooth', [(.3, 5), (1.9, 6), (2.3, 8.6), (2.1, 12.4)], 8 if far else 12, (5, 6, 0), '#ffd890')
    for k in range(3 if far else 6):
        a = 2*math.pi*k/(3 if far else 6); x, y = 5+2.8*math.cos(a), 6+2.8*math.sin(a)
        tube('metal', [(x, y, 12.6), (x, y, 6.4), (5, 6, 3.4)], .22, 4, DARK, smooth=False)
    if not far: ring_h = [(5+2.9*math.cos(2*math.pi*k/14), 6+2.9*math.sin(2*math.pi*k/14), 8) for k in range(15)]; tube('metal', ring_h, .22, 4, DARK, smooth=False)

def cog_mech(far=False):  # 36 x 3 x 36 behind the master: the shelter's cog and number
    cog(20, .3, 18, 17.6, 12 if far else 14, 1.4, YELLOW, 'metal', .72, .14)
    prism('smooth', circle(20, 18, 13, 16 if far else 32)[:-1], .1, 1, 0, BLUE, .02)
    ring('metal', circle(20, 18, 11, 16 if far else 32), circle(20, 18, 9.8, 16 if far else 32), .9, 2, CHROME)
    numerals('111', 20, 1.1, 18, 9.6)
    if not far:
        rivets([(20+14.4*math.cos(2*math.pi*k/14+.22), 18+14.4*math.sin(2*math.pi*k/14+.22)) for k in range(14)], 1.6, CHROME, .7)
        for z in (9.4, 26.2): bx(14, 26, 1, 1.6, z, z+.8, YELLOW)

PIECES = {'WINDOW': (window, 2600, 700), 'GATE': (gate, 3600, 900), 'LEAF': (leaf, 1400, 450), 'PILASTER': (pilaster, 1100, 300),
          'CENSER': (censer, 800, 350), 'COG_MECH': (cog_mech, 2000, 800)}
FARS = {'WINDOW': lambda: window(True), 'GATE': lambda: gate(True), 'LEAF': lambda: leaf(True), 'PILASTER': lambda: pilaster(True),
        'CENSER': lambda: censer(True), 'COG_MECH': lambda: cog_mech(True)}
