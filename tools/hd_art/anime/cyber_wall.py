# Neon Grid's wall, drawn: the great terminal bank, the plaque, the hanging signs, the shutter gate, the service column,
# the chip behind the chair. The helpers and the neutrals are cyber_things.py's.
import sys, os
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cyber_things import *
from cyber_kit import PINK, CYAN, VIOL, AMBER, RED, GLASS, circle, clip, glyph

def closed(P): return P + P[:1]
def frame(o, i, v0, v1, col): ring('smooth', closed(o), closed(i), v0, v1, col, jit=.02)
def sign(u, v, z, w, h, k, col, r=.55, e=.24):
    with ext(): glyph(u, v, z, w, h, k, col, r, e)
def hazard(u0, u1, z0, z1, v, pitch=8, col='#d9a441'):  # few broad slanted bars on a dark plate
    bx(u0, u1, v-.5, v, z0, z1, VOID, 0); h = z1-z0; x = u0-h
    while x < u1:
        P = clip(clip([(x, z0), (x+pitch/2, z0), (x+pitch/2+h, z1), (x+h, z1)], u0, 1), u1, -1)
        if len(P) > 2: flat(P, v-.05, v+.25, col, 0)
        x += pitch

def tower(u0, top, lamp, fanz, k):  # a cooling tower: tapered, its head cut, one great fan, a few broad louvres
    w = 30
    with wash(0, 98):
        flat(cut(u0-.6, u0+w+.6, 0, 8, tl=2, tr_=2), 0, 19, FRAME, .6)
        flat([(u0, 8), (u0+w, 8), (u0+w-2.2, top-(5 if k else 0)), (u0+w-7, top-(0 if k else 0)), (u0+2.2, top-(0 if k else 5))], 0, 14.6, CASE, .9)
        flat(cut(u0+4.4, u0+w-4.4, 12, 34, tl=4 if not k else 0, tr_=4 if k else 0), 14.6, 15.8, DEEP, .3)
    for j in range(3): flat([(u0+6.6, 15+j*6), (u0+w-6.6, 17+j*6), (u0+w-6.6, 19+j*6), (u0+6.6, 17+j*6)], 15.8, 16.8, FRAME, 0)
    cx = u0+w/2
    flat(cut(cx-11.4, cx+11.4, fanz-11.4, fanz+11.4, 6, 6, 6, 6), 14.6, 16.4, FRAME, .4)
    ring('smooth', circle(cx, fanz, 9.4, 18), circle(cx, fanz, 7.6, 18), 16.3, 17.6, SHELL, jit=.02)
    prism('smooth', circle(cx, fanz, 7.8, 18)[:-1], 16.4, 16.7, 0, VOID, jit=.02)
    for j in range(5):
        with at(tr(cx, 17, fanz), rot('y', 2*math.pi*j/5)): flat([(1.4, -1), (7, -2.6), (7.2, 1.4), (1.6, 1.4)], -.25, .25, CASE, 0)
    cyl_((cx, 17.6, fanz), 2.1, 1.2, SHELL, 10, 'v')
    glow(cx-4, cx+4, 15.8, 16.3, fanz-14, fanz-12.8, lamp, .24)

def cogitator():  # 164 x 24 x 98
    tower(2, 92, VIOL, 58, 0); tower(132, 80, PINK, 50, 1)
    with wash(0, 88):
        flat(cut(30, 134, 0, 8, tl=2, tr_=2), 0, 17, FRAME, .6)
        flat([(32, 8), (132, 8), (132, 76), (122, 85), (50, 85), (32, 72)], 0, 10, DEEP, .8)
        flat([(48, 84), (124, 84), (122, 86.6), (50, 86.6)], 0, 13, LIP, .3)
    # the great screen, and a narrow one either side, turned in
    pane(61, 106, 37, 70, 13.8, 0, rim=1.8, case=FRAME)
    with at(tr(45.4, 14, 42), rot('z', .2)): pane(-9.4, 9.4, 0, 25, 0, 2, rim=1.4, case=FRAME)
    with at(tr(120, 14, 46), rot('z', -.2)): pane(-8.6, 8.6, 0, 18, 0, 1, rim=1.4, case=FRAME)
    for u, z in ((45, 40), (120, 44), (83, 35)): rod((u, 10, z), (u, 13, z), 1.6, CASE)
    # the sign over them: a few big strokes
    flat(cut(62, 112, 74, 83, tl=3, br=3), 10, 12.4, VOID, .3)
    for k, u in enumerate((70, 79.5, 89, 98.5)): sign(u, 13, 78.5, 5.6, 6, k*3+1, PINK, .6, .24)
    glow(103, 109, 12.4, 12.9, 76, 77.4, CYAN, .24)
    # the key deck, a sloped shelf
    with at(tr(82, 15.4, 24.4), rot('x', -.24)):
        plan([(-49, -5), (49, -5), (52, -1), (46, 7.4), (-46, 7.4), (-52, -1)], -1.8, 0, TOP, .5)
        bx(-44, 44, 7.3, 7.9, -1.5, -.3, LIP, .15)
        for j, (a, b) in enumerate(((-42, -4), (-40, 12), (-42, -10))):
            x = a
            while x < b:
                q = (7, 9, 6.4, 8)[int(x+50) % 4]; bx(x, min(x+q, b)-.6, -3.4+j*3.1, -1+j*3.1, 0, .9, CASE if j else SHELL, .3); x += q
        for k, col in enumerate((PINK, WARM, CYAN)): cyl_((20+k*7, 1.6, .8), 2.2, 1.4, col, 10)
        bx(16, 42, -4, -2, 0, .5, VOID, 0)
    with wash(0, 24):
        for u in (36, 122): flat([(u, 8), (u+7, 8), (u+5, 22.6), (u+2, 22.6)], 8, 19, CASE, .5)
        flat(cut(50, 114, 9, 19.6, tl=5, tr_=5), 10, 12, FRAME, .3)
    for j in range(3): bx(56+j*19, 71+j*19, 12, 12.6, 12, 16.4, VOID, 0); glow(58+j*19, 61+j*19, 12.6, 13, 13.6, 14.6, (CYAN, PINK, CYAN)[j], .26)
    # thick lines, slack
    cord([(24, 6, 86), (30, 8, 95), (48, 9, 93), (58, 8, 86)], PLUM, 1.3, 6)
    cord([(146, 6, 78), (138, 8, 93), (124, 9, 92), (114, 8, 85)], VOID, 1.5, 6)
    cord([(30, 14, 30), (37, 15, 20), (41, 17, 8), (52, 18, 3)], VOID, 1.1, 5)
    cord([(134, 14, 40), (130, 16, 28), (131, 18, 12), (126, 19, 4)], PLUM, .9, 5)
    cogitator_back()

def cogitator_back(far=False):  # seen where the bank's wall is cut away: broad panels, a bus, louvres, a small sign
    with wash(0, 85):
        for u0, u1, z1, col in ((36, 62, 68, CASE), (65, 100, 74, FRAME), (103, 128, 64, CASE)): flat(cut(u0, u1, 12, z1, tl=6 if u0 < 60 else 0, tr_=6 if u0 > 100 else 0), -1.2, 0, col, .4)
    bx(32, 132, -1.7, -1.2, 44, 48, TOP, 0)
    for j in range(3): bx(70, 95, -1.7, -1.2, 18+j*6, 20.4+j*6, VOID, 0); bx(8, 28, -.6, 0, 16+j*6, 18.4+j*6, VOID, 0); bx(136, 156, -.6, 0, 16+j*6, 18.4+j*6, VOID, 0)
    glow(40, 58, -1.6, -1.2, 58, 59.4, CYAN, .22); glow(108, 116, -1.6, -1.2, 54, 55.4, PINK, .24)
    if not far: cord([(44, -1, 44), (50, -1, 24), (62, -.9, 6), (72, -.8, 2)], PLUM, .9, 5)

def cogitator_far():
    FARF[0] = True
    for u0, top, lamp, fanz in ((2, 92, VIOL, 58), (132, 80, PINK, 50)):
        flat([(u0, 0), (u0+30, 0), (u0+28, top-3), (u0+2, top)], 0, 14.6, CASE)
        flat(cut(u0+3.6, u0+26.4, fanz-11.4, fanz+11.4, 6, 6, 6, 6), 14.6, 16.4, FRAME)
        prism('smooth', circle(u0+15, fanz, 7.8, 10)[:-1], 16.4, 17, 0, VOID)
        ring('smooth', circle(u0+15, fanz, 8.8, 10), circle(u0+15, fanz, 7.6, 10), 17, 17.8, SHELL, jit=.02); glow(u0+11, u0+19, 16.4, 17, fanz-14, fanz-12.6, lamp, .2)
    flat([(32, 0), (132, 0), (132, 76), (122, 85), (50, 85), (32, 72)], 0, 10, DEEP)
    bx(59, 108, 12, 13.2, 34, 72, FRAME); glass(61, 106, 37, 70, 14.2, 0)
    bx(36, 55, 12, 13.2, 40, 69, FRAME); glass(37, 54, 42, 67, 14.2, 2); bx(111, 129, 12, 13.2, 44, 66, FRAME); glass(112, 128, 46, 64, 14.2, 1)
    bx(62, 112, 10, 12.4, 74, 83, VOID)
    for u in (70, 79.5, 89, 98.5): glow(u-2.4, u+2.4, 12.4, 13, 77, 80, PINK, .2)
    with at(tr(82, 15.4, 24.4), rot('x', -.24)): plan([(-49, -5), (49, -5), (52, -1), (46, 7.4), (-46, 7.4), (-52, -1)], -1.8, 0, TOP)
    bx(36, 128, 8, 14, 8, 21, FRAME)
    cogitator_back(True)
    FARF[0] = False

# ---------------------------------------------------------------- the plaque: its title bar and four fields left plain for the app
def honours():  # 72 x 96
    with wash(0, 96):
        flat(cut(0, 72, 0, 96, 8, 3, 8, 3), 0, 1.8, FRAME, .5)
        frame(cut(1.2, 70.8, 1.2, 94.8, 7.4, 2.6, 7.4, 2.6), cut(3.4, 68.6, 3.4, 92.6, 6, 2, 6, 2), 1.7, 3, SHELL)
    flat(cut(3.2, 68.8, 3.2, 92.8, 6, 2, 6, 2), 1.7, 2.1, DEEP, 0)
    flat(cut(11, 61, 77.6, 89.6, tl=3, br=3), 2, 2.9, '#4a1c4c', .2)
    line([(14, 3.2, 76.2), (44, 3.2, 76.2)], PINK, .34, .22); line([(47, 3.2, 76.2), (52, 3.2, 76.2)], CYAN, .34, .22)
    for k in range(4):
        z1 = 73.4-k*17; z0 = z1-14.4; m = (z0+z1)/2
        flat(cut(20, 67, z0, z1, br=2.6), 2, 2.8, '#14131f', .1)
        flat(cut(4.8, 17.6, z0+.8, z1-.8, tl=3, br=3), 2, 2.9, FRAME, .2)
        with ext(e=.22):
            if k == 0:  # a branch
                flat([(8.2, m-5), (9.8, m-5), (9.8, m+5), (8.2, m+5)], 2.9, 3.4, CYAN, 0)
                flat([(9.8, m-2), (14.4, m+2.4), (14.4, m+5), (12.8, m+5), (12.8, m+3), (9.8, m+.2)], 2.9, 3.35, CYAN, 0)
            elif k == 1:  # a bolt
                flat([(12.6, m+5.6), (8, m-.6), (11, m-.6), (9.6, m-5.6), (14.8, m+1.2), (11.6, m+1.2)], 2.9, 3.5, WARM, 0)
            elif k == 2:  # a clock
                frame(circle(11.2, m, 5, 12)[:-1], circle(11.2, m, 3.7, 12)[:-1], 2.9, 3.4, PINK)
                flat([(10.6, m-.6), (14, m-1.6), (14, m-.4), (11.8, m+.4), (11.8, m+3.2), (10.6, m+3.2)], 2.9, 3.35, PINK, 0)
            else:  # a flame
                flat([(11.3, m+6), (13.4, m+2.4), (15, m+3), (15.6, m-1.6), (13.6, m-4.8), (9.4, m-5), (7.2, m-2), (7.8, m+1.6), (9.4, m), (9.8, m+3)], 2.9, 3.4, VIOL, 0)
    for u in (14, 56): bx(u, u+2.4, 0, 1.6, 95, 96, VOID, 0)
    glow(60, 64, 3, 3.3, 1.6, 2.6, CYAN, .3)

def honours_far():
    FARF[0] = True
    flat(cut(0, 72, 0, 96, 8, 3, 8, 3), 0, 1.8, SHELL); flat(cut(3.4, 68.6, 3.4, 92.6, 6, 2, 6, 2), 1.7, 2.1, DEEP)
    bx(11, 61, 2.1, 2.9, 77.6, 89.6, '#4a1c4c'); glow(14, 44, 2.9, 3.3, 75.8, 76.6, PINK, .2)
    for k, col in enumerate((CYAN, WARM, PINK, VIOL)):
        z1 = 73.4-k*17; bx(20, 67, 2.1, 2.8, z1-14.4, z1, '#14131f'); glow(8.4, 14.2, 2.1, 3.2, z1-10, z1-4.4, col, .2)
    FARF[0] = False

def hanging(b=False):  # 26 x 100 on a wall: a tall blade sign, four big signs down it
    ink = CYAN if b else PINK; trim = PINK if b else CYAN
    for z in (18, 86): bx(9, 17, 0, 2.6, z, z+3.4, FRAME, .4)
    with wash(1, 100):
        flat(cut(3, 23, 5, 96, tl=7 if not b else 0, tr_=0 if not b else 7, br=5 if not b else 0, bl=0 if not b else 5), 2.4, 4.8, SHELL if b else CASE, .5)
        flat(cut(5.4, 20.6, 12, 89, tl=5 if not b else 0, tr_=0 if not b else 5), 4.8, 5.4, VOID, .1)
    for k, z in enumerate((77, 59, 41, 23)): sign(13, 6.1, z, 9.6, 11.4, (k*3+1 if not b else k*5+4), ink, .85, .22)
    u = 21.8 if not b else 4.2
    line([(u, 5.3, 16), (u, 5.3, 62)], trim, .34, .2)
    flat(cut(5, 21, 92, 98.6, tl=2, tr_=2), 0, 6.4, FRAME, .4); glow(6.6, 9.4, 6.4, 6.7, 94.2, 95.6, WARM, .3)
    cord([(19, 2, 8), (23.6, 3, 4), (21, 1.4, 1.4)], VOID, .6); cord([(7, 2, 7), (4, 2.6, 2.4), (2, .8, 4)], PLUM, .45)

def banner():  # a lit poster on its stand: 24 x 30
    with wash(0, 29):
        for u in (3.2, 20.8): rod((u, .2, 0), (u, .2, 27), .55, SHELL); plan([(u-1.4, -1.6), (u+1.4, -1.6), (u+1.4, 3), (u-1.4, 3)], 0, .7, FRAME, .2)
        flat(cut(2.2, 21.8, 7.4, 28, tl=3.4, br=3.4), .2, 1.4, CASE, .3)
    flat(cut(3.6, 20.4, 8.8, 26.6, tl=2.6, br=2.6), 1.4, 1.8, '#3a1d52', 0)
    with ext(e=.2):
        flat([(5, 18.6), (12, 23.6), (19, 18.6), (12, 14.4)], 1.8, 2.2, CYAN, 0)
        flat(circle(12, 18.8, 2.5, 10)[:-1], 2.2, 2.6, PINK, 0)
    flat(circle(12, 18.8, 1, 8)[:-1], 2.6, 2.9, VOID, 0)
    for k, w in enumerate((12.6, 8)): bx(5.6, 5.6+w, 1.8, 2.1, 12.2-k*2, 13.4-k*2, CREAM, 0)

def pilaster():  # 14 x 8 x 124: a service column: a stepped foot, a slim shaft, one conduit, one line of light
    with wash(0, 124):
        flat(cut(.2, 13.8, 0, 9, tl=2, tr_=2), 0, 7.6, CASE, .6)
        flat([(1.8, 9), (12.2, 9), (10.8, 16), (3.2, 16)], 0, 6, FRAME, .4)
        flat([(3.2, 16), (10.8, 16), (10.8, 108), (3.2, 108)], 0, 3.6, CASE, .5)
        flat([(3.2, 108), (10.8, 108), (13.4, 116), (.6, 116)], 0, 6.6, FRAME, .5)
        flat(cut(1.6, 12.4, 116, 124, tl=3, tr_=3), 0, 5.4, CASE, .5)
    bx(5, 7.4, 3.6, 4.4, 22, 102, VOID, 0); line([(6.2, 4.8, 44), (6.2, 4.8, 100)], VIOL, .4, .2)
    tube('smooth', [(9.4, 4.8, 16), (9.4, 4.8, 108)], 1.1, 6, SHELL, smooth=False, jit=.02)
    flat(cut(2.6, 11.4, 24, 40, tr_=2.6), 3.4, 6.8, FRAME, .5); glow(4.4, 6, 6.8, 7.1, 34, 35.6, CYAN, .3)
    for z in (62, 88): bx(7.8, 11, 3.6, 6.4, z, z+2.4, VOID, .3)
    cord([(3.6, 3, 106), (1.2, 5, 82), (2.6, 5, 64), (1, 4, 48), (3.4, 6, 40)], VOID, .55)

# ---------------------------------------------------------------- the shutter gate: its opening u 16..48 under z 47
def gate():  # 64 x 60 x 20
    with wash(0, 60):
        for s in (0, 1):
            def m(P): return P if not s else [(64-u, z) for u, z in P][::-1]
            flat(m([(0, 0), (16, 0), (16, 50), (4, 50), (0, 44)]), 1, 11, CASE, .7)
            flat(m([(0, 0), (16.2, 0), (16.2, 4), (2, 4)]), .6, 13.4, FRAME, .4)
        flat([(0, 47), (64, 47), (64, 55), (60, 59.6), (4, 59.6), (0, 55)], .8, 13, CASE, .8)
        flat([(3, 56.6), (61, 56.6), (59, 60), (5, 60)], .6, 14.6, LIP, .3)
    hazard(3, 13, 6, 12, 11.5, 6)
    for x in (14.6, 49.4): line([(x, 11.4, 14), (x, 11.4, 44)], CYAN, .38, .22)
    flat(cut(2.6, 11.4, 18, 44, tl=3, br=3), 11, 12.2, VOID, .2)
    for k, z in enumerate((38, 31, 24)): sign(7, 12.9, z, 4.6, 5.2, k*3+2, PINK if k != 1 else CYAN, .55, .22)
    flat(cut(53, 61, 17, 30, tr_=2.4), 11, 12.6, FRAME, .2); glass(54.4, 59.6, 23, 27.6, 12.9, 1)
    for k in range(3): bx(54.4+k*2, 55.8+k*2, 12.6, 13.2, 19.2, 20.8, CREAM, 0)
    cyl_((56.5, 11.6, 38), 1.8, 1.4, SHELL, 10, 'v'); glow(55.8, 57.2, 12.3, 12.7, 37.3, 38.7, RED, .45)
    flat(cut(20, 44, 49.4, 55.4, tl=2.4, br=2.4), 13, 13.6, VOID, .1)
    for k, u in enumerate((25.5, 32, 38.5)): sign(u, 14.3, 52.4, 4, 4.4, k*3+1, PINK, .5, .24)
    hazard(5, 17, 50.4, 54.6, 13.5, 6); hazard(47, 59, 50.4, 54.6, 13.5, 6)
    bx(16, 48, 2, 13, 0, 1.1, FRAME, .3)
    cord([(3, 12, 47), (1.4, 13.6, 36), (2.4, 12, 20), (1.6, 12, 6)], PLUM, .7)
    gate_back()

def gate_back():  # the street side, the one the hall's first view sees: a sloped canopy, ribbed cheeks, a sign, two lamps
    with wash(0, 60):
        for s in (0, 1):
            def m(P): return P if not s else [(64-u, z) for u, z in P][::-1]
            flat(m([(2.4, 5), (13.6, 5), (13.6, 43), (6, 43), (2.4, 38)]), .2, 1.1, FRAME, .2)
            flat(m([(5, 10), (11, 10), (11, 36), (7.4, 36), (5, 32)]), 0, .3, DEEP, 0)
        flat(cut(8, 56, 48, 57, tl=4, tr_=4), .1, 1, VOID, .2)
    for k, u in enumerate((22, 32, 42)):
        with at(tr(u, -.1, 52.5), rot('z', math.pi)): sign(0, 0, 0, 5, 5.6, k*3+1, PINK, .55, .24)
    for u in (13.9, 50.1): line([(u, .2, 10), (u, .2, 42)], CYAN, .2, .22)
    glow(5, 9, 0, .4, 39.2, 40.6, WARM, .3); glow(55, 59, 0, .4, 39.2, 40.6, WARM, .3)

def gate_far():
    FARF[0] = True
    for s in (0, 1): flat([(0, 0), (16, 0), (16, 50), (4, 50), (0, 44)] if not s else [(48, 0), (64, 0), (64, 44), (60, 50), (48, 50)], 1, 11, CASE)
    flat([(0, 47), (64, 47), (64, 55), (60, 60), (4, 60), (0, 55)], .8, 13, CASE)
    bx(8, 56, .1, 1, 48, 57, VOID); bx(2.4, 13.6, .2, 1.1, 5, 43, FRAME); bx(50.4, 61.6, .2, 1.1, 5, 43, FRAME)
    for u in (22, 32, 42): glow(u-2.5, u+2.5, 0, .3, 50, 55, PINK, .22); glow(u-2, u+2, 13, 13.4, 50.4, 54.4, PINK, .22)
    for x in (14.6, 49.4): glow(x-.4, x+.4, 11, 11.4, 14, 44, CYAN, .22)
    FARF[0] = False

def leaf():  # one leaf of the shutter, 16 x 47, hinged at u 0: mirrored for the other
    with wash(0, 47, (.85, .85, .98), (1.1, 1.06, .98)):
        bx(0, 15.8, -.2, .4, 1.4, 46, DEEP, 0)
        for k in range(6):
            z = 2+k*7.3
            flat([(.4, z), (15.4, z), (15.4, z+6.6), (.4, z+6.6)], .3, 1.3, CASE if k % 2 else SHELL, .35)
            flat([(.6, z+.3), (15.2, z+.3), (15.2, z+6.3), (.6, z+6.3)], -.6, -.3, CASE if k % 2 else SHELL, 0)
    for v0 in (1.4, -.8):  # both faces: a broad slanted band, a slot of light
        flat([(.6, 16), (15.2, 24), (15.2, 29), (.6, 21)], v0-.05, v0+.25, ROSE, 0)
        glow(3, 11, v0, v0+.25, 34, 35.2, CYAN, .24)
    bx(12.4, 14.4, 1.3, 2.1, 20, 26, VOID, .2)

def cog_mech():  # the chip behind the chair: 36 x 3 x 36: a thin six-sided plate, its core, a few pins
    c = 20; z = 18
    with wash(0, 36):
        frame(hexa(c, z, 17.4)[:-1], hexa(c, z, 15.4)[:-1], .2, 1.6, SHELL)
    flat(hexa(c, z, 15.5)[:-1], .1, .8, DEEP, .2)
    flat(cut(c-8, c+8, z-8, z+8, 3, 3, 3, 3), .7, 1.7, CASE, .3)
    for k in range(4):
        with at(tr(c, 0, z), rot('y', k*math.pi/2)):
            for d in (-4, 0, 4): bx(8, 11.6, .8, 1.3, d-.6, d+.6, SHELL, 0)
    flat([(c, z-5), (c+5, z), (c, z+5), (c-5, z)], 1.6, 2.2, VOID, .2)
    with ext(e=.26): flat([(c, z-2.6), (c+2.6, z), (c, z+2.6), (c-2.6, z)], 2.1, 2.6, PINK, .1)
    glow(c-3, c+3, 1.6, 2, z+9.6, z+10.8, CYAN, .24)

WALL = {
    'COGITATOR': (cogitator, (8200, 1900), (0, 164, 0, 24, 0, 98), cogitator_far), 'HONOURS': (honours, (3200, 500), (0, 72, 0, 7, 0, 96), honours_far),
    'HANGING': (hanging, (2200, 350), (0, 26, 0, 9, 1, 100), None), 'HANGING_B': (lambda: hanging(True), (2200, 350), (0, 26, 0, 9, 1, 100), None),
    'BANNER': (banner, (1400, 250), (0, 24, -2, 5, 0, 30), None), 'GATE': (gate, (2300, 600), (0, 64, 0, 20, 0, 60), gate_far),
    'LEAF': (leaf, (700, 150), None, None), 'PILASTER': (pilaster, (900, 200), (0, 14, 0, 8, 0, 124), None), 'COG_MECH': (cog_mech, (1500, 250), (2, 38, 0, 3, 0, 36), None),
}
if __name__ == '__main__': build(WALL)
