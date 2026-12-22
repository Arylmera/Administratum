# Neon Grid's own HD pieces, a netrunner's den, original designs: the workstations and the great terminal bank here,
# the walls, the clutter and the skyline in cyber_hall.py, the people in cyber_people.py.
from cyber_kit import *
from cyber_kit import paint as box
from cyber_hall import PIECES, FARS
from cyber_people import PEOPLE

def keyboard(u0, u1, v0, v1, z, nu=12, nv=4):
    bx(u0, u1, v0, v1, z, z+.8, BLK, b=.25)
    du = (u1-u0-1)/nu; dv = (v1-v0-.8)/nv
    lit(u0+.5, u1-.5, v0+.35, v1-.35, z+.8, z+.95, PINK, .22)  # the glow between the keys
    for j in range(nv):
        for i in range(nu):
            a = u0+.5+du*i; b = v0+.4+dv*j
            if j == nv-1 and 3 < i < 9: continue
            bx(a+.14, a+du-.14, b+.12, b+dv-.12, z+.8, z+1.45, CYAN if R.random() < .05 else BODY, 'smooth')
    bx(u0+.5+du*4+.14, u0+.5+du*9-.14, v0+.4+dv*(nv-1)+.12, v0+.4+dv*nv-.12, z+.8, z+1.4, MID, 'smooth')

def pedestal(a, b, T, racks):  # a desk's leg: drawers, or slots of a small server, toward the south
    bx(a, b, 3, 21.4, 1.6, T-2.4, DARK, b=.6)
    bx(a+.8, b-.8, 21.4, 21.9, 3, T-3.6, BLK)
    for k in range(3):
        z = 3.6+k*4.4
        if racks:
            bx(a+1.4, b-1.4, 21.9, 22.5, z, z+3.4, BODY, b=.2); vents(a+2.2, a+(b-a)*.6, z+.4, z+3, 22.5, 4, BLK); leds(b-6, 22.5, z+1.5, 3, 1.3)
        else:
            bx(a+1.4, b-1.4, 21.9, 22.7, z, z+3.8, BODY, b=.25); bx((a+b)/2-3, (a+b)/2+3, 22.7, 23.2, z+2.5, z+3.1, LITE)
    for u in (a+1.2, b-2.8): bx(u, u+1.6, 4, 6, 0, 1.6, MID); bx(u, u+1.6, 18.4, 20.4, 0, 1.6, MID)

def desk(lectern=False):
    W = 44 if lectern else 64; T = 21
    box('metal', 0, W, 1, 23, T-1.6, T, DARK, .6)
    bx(1.4, W-1.4, 2.2, 21.8, T-2.5, T-1.6, BLK)
    bx(.8, W-.8, 22.6, 23.8, T-1.35, T-.35, BLK); neon([(1.4, 23.85, T-.85), (W-1.4, 23.85, T-.85)], PINK, .32, .3)
    bx(2.5, W-2.5, 14.5, 22.2, T, T+.25, BLK)  # the mat
    sides = [(1.6, 11), (W-11, W-1.6)] if lectern else [(1.6, 16), (W-17, W-1.6)]
    pedestal(*sides[0], T, False); pedestal(*sides[1], T, True)
    m0, m1 = sides[0][1], sides[1][0]
    bx(m0, m1, 2.6, 3.8, 6, T-2.5, DARK, b=.2); neon([(m0+1, 4.1, 8), (m1-1, 4.1, 8)], CYAN, .25, .28)
    for u in (m0+3, m1-3): bx(u-.8, u+.8, 3.8, 4.4, 6, T-2.5, MID)
    # the screens at the back, on their arms
    a, b = (8, 28) if lectern else (19, 41)
    for u in ((a+b)/2,): bx(u-1.1, u+1.1, 3.4, 5, T, T+8, MID, b=.25); box('metal', u-4.5, u+4.5, 3, 9, T, T+.7, BODY, .3)
    screen(a, b, T+5, T+17, 6.2, 0)
    neon([(a+1, 5.4, T+3.4), (b-1, 5.4, T+3.4)], CYAN, .25, .25)
    if not lectern:
        bx(9.2, 10.8, 5, 6.4, T, T+5, MID); box('metal', 6, 14, 4, 10, T, T+.6, BODY, .25)
        with at(tr(10, 8, T+10.5), rot('z', .3)): screen(-6.2, 6.2, -4.8, 4.8, 0, 2, CYAN, .8)
    # the tower: its glass side south, three fans in it
    u0, u1 = (W-12.5, W-1.5) if lectern else (W-15, W-3)
    h = T+17
    box('metal', u0, u1, 2, 11, T+.6, h, DARK, .7)
    for u in (u0+1, u1-2.6): bx(u, u+1.6, 3, 10, T, T+.6, MID)
    bx(u0+1, u1-1, 11, 11.3, T+2, h-1.5, BLK)
    n = 2 if lectern else 3; step = (h-T-4)/n
    for k in range(n): fan((u0+u1)/2, T+2.6+step*(k+.5), 11.6, min(step, u1-u0-2.4)*.46, (PINK, VIOL, CYAN)[k], 10, 5)
    neon([(u0+.6, 11.5, T+2), (u0+.6, 11.5, h-1.5)], CYAN, .25, .3)
    for k in range(4): bx(u0+2+k*2, u0+3+k*2, 3.5, 9, h, h+.35, BLK)
    # what lies on it
    k0, k1 = (10, 30) if lectern else (20, 41)
    keyboard(k0, k1, 14.8, 21, T+.25, 10 if lectern else 12)
    box('smooth', k1+2.2, k1+5, 16.4, 20.2, T+.25, T+1.7, BODY, 1); lit(k1+3.3, k1+3.9, 17, 18.6, T+1.7, T+1.9, CYAN, .4)
    x = 5 if lectern else 14.5
    cyl('metal', (x, 17.5, T+2.5), 1.5, 4.5, 12, .35, PINK); cyl('metal', (x, 17.5, T+4.95), 1.05, .4, 12, .1, LITE); lit(x-1.52, x+1.52, 17.3, 17.7, T+2.6, T+3.1, WHITE, .12)
    if not lectern:
        box('metal', 4, 11.6, 13.4, 21, T+.25, T+1, BLK, .3); quad('screen', [(4.6, 20.4, T+1.05), (11, 20.4, T+1.05), (11, 14, T+1.05), (4.6, 14, T+1.05)], ((1, 0), (2, 0), (2, 1), (1, 1)), VIOL)
        for k in range(3): bx(52+k*1.1, 57+k*1.1, 14+k*.6, 17.5+k*.6, T+.25+k*.8, T+.95+k*.8, (BODY, MID, DARK)[k], 'smooth', .2)
        lit(53.6, 55.4, 15.6, 17.4, T+2.65, T+2.85, AMBER, .3)
    cable([((a+b)/2, 4, T+4), ((a+b)/2+4, 1.6, T-1), ((a+b)/2+8, 1.8, 7), (u0, 2, 3), (u0+3, 3, 1)], BLK, .55)
    cable([(u0+3, 2.2, T+3), (u0, 1.4, T-3), (m1-3, 1.8, 9), (m1-4, 2, 1)], VIOL, .4)
    cable([(k0, 14.8, T+.6), (k0-4, 9, T+.6), ((a+b)/2-6, 2, T+.5), ((a+b)/2-8, 1.4, 12)], BLK, .3, 4)

def desk_far(lectern=False):
    W = 44 if lectern else 64; T = 21
    bx(0, W, 1, 23, T-1.6, T, DARK); lit(1.4, W-1.4, 23, 23.9, T-1.2, T-.5, PINK, .3)
    for a, b in ([(1.6, 11), (W-11, W-1.6)] if lectern else [(1.6, 16), (W-17, W-1.6)]): bx(a, b, 3, 22, 0, T-1.6, DARK)
    a, b = (8, 28) if lectern else (19, 41)
    bx((a+b)/2-1, (a+b)/2+1, 4, 5, T, T+6, MID); bx(a-1, b+1, 5, 6, T+4, T+18, BLK)
    quad('screen', [(a, 6.2, T+5), (b, 6.2, T+5), (b, 6.2, T+17), (a, 6.2, T+17)], ((0, 0), (1, 0), (1, 1), (0, 1)), CYAN)
    if not lectern: bx(3.5, 16.5, 7, 8, T+5, T+16, BLK); quad('screen', [(4.3, 8.2, T+6), (15.7, 8.2, T+6), (15.7, 8.2, T+15), (4.3, 8.2, T+15)], ((2, 0), (3, 0), (3, 1), (2, 1)), CYAN)
    u0, u1 = (W-12.5, W-1.5) if lectern else (W-15, W-3); h = T+17
    bx(u0, u1, 2, 11, T, h, DARK)
    for k in range(2 if lectern else 3): lit((u0+u1)/2-3, (u0+u1)/2+3, 11, 11.4, T+3+k*5, T+6.6+k*5, (PINK, VIOL, CYAN)[k], .2)
    bx(*((10, 30) if lectern else (20, 41)), 14.8, 21, T, T+1.4, BLK)

def console():  # an adept's: 28 x 14 x 20, a cyberdeck on its stand
    box('metal', 3, 25, 1.5, 12.5, 0, 1.2, DARK, .5)
    for u in (5, 21): bx(u, u+2, 3, 8, 1.2, 9, MID, b=.3); bx(u+.4, u+1.6, 8, 8.3, 2, 8, BLK)
    box('metal', 2, 26, 1, 10, 9, 10.6, BODY, .5); neon([(3, 10.2, 9.8), (25, 10.2, 9.8)], PINK, .25, .3)
    with at(tr(14, 10, 11.6), rot('x', -.28)): keyboard(-11.5, 11.5, -5, 3.2, -.6, 11, 4)
    screen(7, 21, 12.6, 18.6, 3.4, 1, CYAN, .9)
    bx(13, 15, 1.6, 2.6, 10.6, 13, MID)
    for u, z in ((3.4, 19), (5.4, 17)): tube('metal', [(u, 2.4, 10.6), (u, 2.4, z)], .28, 5, LITE, smooth=False); lit(u-.45, u+.45, 1.95, 2.85, z, z+.8, PINK, .45)
    box('metal', 23, 26.4, 2, 5, 10.6, 14, DARK, .35); leds(23.4, 5, 12.4, 3, 1)
    cable([(5, 2, 9), (2, 1, 5), (3, 1.4, 1)], BLK, .45); cable([(23, 2, 9), (26, 1, 4), (23, 1, 1)], VIOL, .35)

def roomcog():  # a room's computer: 32 x 10 x 24
    box('metal', 0, 32, .4, 9.4, 0, 2.2, MID, .4); neon([(1.5, 9.5, 1.1), (30.5, 9.5, 1.1)], PINK, .3, .3)
    box('metal', 1, 31, .6, 7.6, 2.2, 19, DARK, .7)
    screen(10.5, 21.5, 9.4, 17, 8.4, 0, CYAN, .8)
    for a in (2.6, 23.6):
        bx(a, a+5.8, 7.6, 8, 4, 17.6, BLK); vents(a+.5, a+5.3, 9, 17, 8, 8)
        leds(a+.7, 8, 5, 4, 1.25)
    with at(tr(16, 8.2, 6.4), rot('x', -.45)): keyboard(-9, 9, -1.6, 1.8, -.4, 12, 3)
    box('metal', 6, 26, 1, 6.4, 19, 23.6, BLK, .5)
    for k in range(3): glyph(11+k*5, 6.7, 21.3, 3, 3, k+3, PINK, .35)
    for u in (2.6, 29.4): tube('metal', [(u, 3, 19), (u, 3, 23)], .35, 5, LITE, smooth=False); lit(u-.6, u+.6, 2.4, 3.6, 23, 24, CYAN, .45)
    cable([(2, 1.4, 16), (.8, 2, 9), (1.4, 3, 2)], VIOL, .45); cable([(30, 1.4, 16), (31.2, 2, 9), (30.6, 3, 2)], BLK, .45)

def cogitator():  # the great terminal bank, 164 x 24 x 98: two cooling towers, three screens, the data lines, the key deck
    box('metal', 0, 164, 0, 22, 0, 6, MID, .8); leds(6, 22, 2.6, 16, 10, (CYAN,), 1.4, .45)
    bx(2, 162, 0, 21.4, 6, 8, BLK)
    for s in (0, 1):  # the towers
        u0 = 2 if not s else 132
        box('metal', u0, u0+30, 0, 16, 8, 84, DARK, 1.4)
        box('metal', u0-.8, u0+30.8, 0, 17.4, 82, 85, BODY, .6); box('metal', u0-.8, u0+30.8, 0, 17.4, 8, 10.6, BODY, .5)
        for z in (66, 40):
            box('metal', u0+4, u0+26, 16, 17.2, z-11.5, z+11.5, BLK, .5); fan(u0+15, z, 17.9, 9.6, PINK, 14, 7)
            for a in (u0+5.6, u0+24.4):
                for b in (z-9.9, z+9.9): cyl('metal', (a, 17.4, b), .8, .7, 6, .15, LITE, 'v')
        vents(u0+3, u0+27, 11.5, 28, 16, 7, MID)
        for k in range(10):  # the slots down the outer side
            x = u0+.3 if not s else u0+27.7
            bx(x, x+2, 16, 17, 30+k*5, 33.4+k*5, BODY); lit(x+.5, x+1.5, 17, 17.25, 31.2+k*5, 32.2+k*5, CYAN if k % 3 else PINK, .45)
        for j, x in enumerate((u0+6, u0+22)):  # the stacks over them
            box('metal', x, x+8, 2, 12, 85, 96, BODY, .8); bx(x+1, x+7, 12, 12.4, 86.6, 94.6, BLK)
            for k in range(3): lit(x+1.6, x+6.4, 12.4, 12.7, 87.6+k*2.3, 88.6+k*2.3, PINK, .3)
            bx(x+.8, x+7.2, 2.8, 11.2, 96, 97.2, BLK)
        neon([(u0+1.4 if not s else u0+28.6, 16.8, 11), (u0+1.4 if not s else u0+28.6, 16.8, 80)], CYAN, .45, .3)
    box('metal', 32, 132, 0, 12, 8, 82, DARK, 1)
    box('metal', 32, 132, 0, 14.4, 80, 83, BODY, .6)
    # the sign: a lit board of strokes no tongue knows
    box('metal', 34, 130, 12, 14, 68, 79, BLK, .5)
    for k in range(12): glyph(40+k*7.6, 14.5, 73.5, 4.4, 6.6, k*3, PINK if k % 5 != 2 else WHITE, .55, .3)
    neonloop(rrect(34.8, 129.2, 68.6, 78.4, 1.5), 14.4, CYAN, .35, .26)
    for a, b, z0, z1, k in ((36, 57, 46, 64, 1), (64, 100, 36, 64, 0), (107, 128, 46, 64, 2)):
        box('metal', a-2.4, b+2.4, 11.6, 13.2, z0-2.4, z1+2.4, BODY, .5); screen(a, b, z0, z1, 14.4, k, CYAN, 1.4)
        for x in (a-1.6, b+1.6):
            for z in (z0-1.6, z1+1.6): cyl('metal', (x, 13.3, z), .6, .6, 6, .1, LITE, 'v')
    for a in (36, 107):  # the patch bays and their hanging lines
        bx(a, a+21, 12, 14.4, 39, 43.4, MID, b=.3)
        for j in range(7):
            x = a+2+j*2.85; bx(x-.6, x+.6, 14.4, 15.2, 40, 41.6, BLK)
            if j % 2 == 0 or j == 3:
                low = 27+R.random()*7; col = (PINK, CYAN, VIOL)[j % 3]
                with ext(e=.24): tube('smooth', [(x, 15, 40.4), (x+.3, 17.4, 36), (x+R.uniform(-1.6, 1.6), 16, low), (x, 12.6, low-4)], .5, 5, col, 4)
    bx(62, 102, 12, 14, 29, 33.4, BLK, b=.2)
    for j in range(9): cyl('smooth', (66+j*4, 14.3, 31.2), .9, 1, 6, 0, MID, 'v'); lit(65.4+j*4, 66.6+j*4, 14.8, 15, 30.6, 31.8, (CYAN, PINK, CYAN, AMBER, CYAN, PINK, RED)[j % 7], .45)
    # the key deck, sloped toward the hall
    with at(tr(82, 16.6, 23.6), rot('x', -.22)):
        box('metal', -50, 50, -5.6, 6.2, -2.2, -.2, BODY, .6); neon([(-49, 6.4, -1.2), (49, 6.4, -1.2)], PINK, .4, .3)
        bx(-48, 48, -4.4, 5, -.2, .1, BLK)
        for j in range(3):
            for i in range(28): x = -47+i*3.37; bx(x, x+2.6, -3.8+j*2.9, -1.5+j*2.9, .1, .95, PINK if R.random() < .04 else LITE if R.random() < .2 else MID, 'smooth')
    for u in (34, 126): box('metal', u, u+4, 10, 20, 8, 22, BODY, .6)
    bx(40, 124, 11.8, 13, 9.4, 19, BLK)
    for k in range(4): bx(40, 124, 13, 14.2, 10.6+k*2.1, 11.7+k*2.1, BODY, b=.2)
    for a, b, c in ((14, 46, VIOL), (150, 118, BLK)):
        cable([(a, 5, 85), (a, 4, 91), ((a+b)/2, 3, 93), (b, 4, 87), (b, 5, 82)], c, 1.2, 7)

def cogitator_far():
    bx(0, 164, 0, 22, 0, 8, MID)
    for s in (0, 1):
        u0 = 2 if not s else 132; bx(u0, u0+30, 0, 16, 8, 85, DARK)
        for z in (66, 40):
            cyl('metal', (u0+15, 16.4, z), 9.8, 1.2, 12, 0, BLK, 'v')
            neonloop(circle(u0+15, z, 8.6, 10), 17.4, PINK, .8, .3)
        for x in (u0+6, u0+22): bx(x, x+8, 2, 12, 85, 97, BODY)
        neon([(u0+1.4 if not s else u0+28.6, 16.4, 11), (u0+1.4 if not s else u0+28.6, 16.4, 80)], CYAN, .7, .3)
    bx(32, 132, 0, 12, 8, 83, DARK); bx(34, 130, 12, 14, 68, 79, BLK)
    for k in range(12): lit(38+k*7.6, 42+k*7.6, 14, 14.5, 70.4, 76.6, PINK, .2)
    for a, b, z0, z1, k in ((36, 57, 46, 64, 1), (64, 100, 36, 64, 0), (107, 128, 46, 64, 2)):
        bx(a-2.4, b+2.4, 11.6, 14, z0-2.4, z1+2.4, BLK)
        quad('screen', [(a, 14.4, z0), (b, 14.4, z0), (b, 14.4, z1), (a, 14.4, z1)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), CYAN)
    for a in (38, 46, 54, 109, 117, 125): lit(a, a+1, 14, 15, 28, 40, (PINK, CYAN, VIOL)[a % 3], .25)
    with at(tr(82, 16.6, 23.6), rot('x', -.22)): bx(-50, 50, -5.6, 6.2, -2.2, .2, BODY); lit(-49, 49, 6.2, 6.8, -1.6, -.8, PINK, .3)
    bx(40, 124, 11.8, 14, 9.4, 19, BODY)

def lord_desk():  # the master's: 88 x 26 x 22, black and low, so that he is seen over it
    T = 17.5
    box('metal', 0, 88, 0, 26, T-1.8, T, DARK, .8); bx(2, 86, 1, 24.6, T-2.8, T-1.8, BLK)
    neon([(1.5, 26, T-.9), (86.5, 26, T-.9)], PINK, .35, .3)
    for a, b in ((2, 30), (58, 86)):
        box('metal', a, b, 2, 23.4, 1.6, T-2.8, DARK, .9)
        bx(a+2, b-2, 23.4, 24, 3.4, T-4.6, BLK)
        for k in range(6): bx(a+3.4+k*3.7, a+5.4+k*3.7, 24, 24.8, 4.4, T-5.6, BODY, b=.3)
        for x in (a+.9, b-.9): neon([(x, 23.8, 3), (x, 23.8, T-4)], CYAN, .35, .32)
        box('metal', a-.6, b+.6, 3, 24.6, 0, 1.6, MID, .4)
    bx(30, 58, 20.4, 22, 2, T-2.8, BODY, b=.3)
    for r, c in ((6, CYAN), (4.2, PINK)): neonloop(hexa(44, 8.4, r), 22.5+(c == PINK)*.1, c, .42, .3)
    prism('smooth', hexa(44, 8.4, 2)[:-1], 22, 22.9, .2, PINK)
    for s in (-1, 1):
        for z, d in ((11, 3), (8.4, 0), (5.8, 3)): neon([(44+s*6.4, 22.3, z), (44+s*9, 22.3, z), (44+s*(10.6+d*.4), 22.3, z+(z-8.4)*.5)], CYAN, .22, .24)
    box('metal', 8, 22, 7, 17, T, T+1.2, BLK, .4); quad('screen', [(9, 16, T+1.25), (21, 16, T+1.25), (21, 8, T+1.25), (9, 8, T+1.25)], ((0, 0), (1, 0), (1, 1), (0, 1)), CYAN)
    lathe('metal', [(3.6, 0), (3.8, .5), (2.4, 1.2), (2.2, 1.6)], 16, (33, 14, T), MID)
    for k, (du, h) in enumerate(((0, 3.2), (-1.3, 2), (1.2, 2.4))):
        with ext(e=.4): lathe('smooth', [(.1, 0), (.9, h*.35), (.55, h*.8), (.05, h)], 6, (33+du, 14+k*.4, T+1.6), CYAN)
    for k, h in enumerate((2.6, 3.6, 2.2, 3)): cyl('metal', (58+k*2.6, 12, T+h/2), .8, h, 8, .2, LITE); lit(57.5+k*2.6, 58.5+k*2.6, 11.5, 12.5, T+h, T+h+.5, AMBER, .4)
    box('metal', 68, 73, 12, 17, T, T+4, MID, .6); lit(69, 72, 17, 17.25, T+1, T+3, PINK, .3)
    box('smooth', 76, 83, 13, 18, T, T+1.8, BLK, .8); leds(77.4, 18, T+.7, 4, 1.2)
    with at(tr(48, 18, T), rot('z', -.14)): box('metal', -5, 5, -3.6, 3.6, 0, .7, BODY, .25); lit(-4, 4, -2.8, 2.8, .7, .85, VIOL, .18)
    cable([(68, 12, T+1), (60, 4, T+.4), (56, 1.4, 12), (56, 2, 1)], BLK, .5)

def throne():  # 36 x 24 x 40, from u 2: the master's chair, its seat at z 12
    c = 20
    box('metal', 6, 34, 2, 22, 0, 2.2, DARK, .8)
    neon([(7, 22.1, 1.1), (33, 22.1, 1.1)], CYAN, .3, .3)
    cyl('metal', (c, 11, 5), 4.6, 6, 16, .6, MID); cyl('metal', (c, 11, 8), 3.2, 3, 16, .4, LITE)
    box('metal', 8, 32, 4, 20, 8.6, 10.4, BODY, .7)
    for k in range(3): box('leather', 9.4+k*7.1, 16.2+k*7.1, 5.6, 20.4, 10.4, 12.6, BLK, .9, seg=2)
    neon([(9, 20.6, 9.5), (31, 20.6, 9.5)], PINK, .32, .3)
    for s in (-1, 1):
        x = c+s*13.6
        box('metal', x-2, x+2, 4, 17, 10, 16.4, DARK, .8); box('leather', x-2.3, x+2.3, 4.4, 18.4, 16.4, 18, BLK, .7, seg=2)
        neon([(x, 17.2, 11.4), (x, 17.2, 15.4)], CYAN, .35, .32); leds(x-1.3, 18.4, 16.9, 3, 1)
    prism('metal', [(9, 11), (31, 11), (32, 30), (27.6, 37), (12.4, 37), (8, 30)], 1.6, 4.4, .6, DARK)
    for i in range(5):  # quilted ribs, a yoke across them
        u = 11.3+i*3.55; h = 33.4 if i in (0, 4) else 35.4
        box('leather', u, u+3.3, 4.4, 6.2 if i == 2 else 5.8, 13.4, h, PINK, 1.3, seg=2, jit=.03)
    box('leather', 10.6, 29.4, 5.4, 6.8, 27.6, 30.2, BLK, .6, seg=2); lit(18, 22, 6.8, 7.05, 28.4, 29.4, CYAN, .34)
    neon([(u, 4.8, z) for u, z in ((9.6, 12), (8.8, 30), (12.8, 36.4), (27.2, 36.4), (31.2, 30), (30.4, 12))], CYAN, .5, .32)
    box('metal', 14, 26, 1.2, 5, 36.6, 40, BODY, .9); lit(17, 23, 5, 5.25, 37.8, 38.8, PINK, .3)
    for s in (-1, 1): cable([(c+s*7, 2, 14), (c+s*13, 1, 22), (c+s*11.4, 1.6, 31), (c+s*7, 2.4, 34)], VIOL if s < 0 else BLK, .7, 6)

def cog_mech():  # the hex chip behind the chair: 36 x 3 x 36
    c = 20; z = 18
    ring('metal', hexa(c, z, 17.6), hexa(c, z, 13.4), .2, 2, DARK)
    neonloop(hexa(c, z, 16.6), 2.3, CYAN, .5, .32); neonloop(hexa(c, z, 14.2), 2.35, CYAN, .3, .24)
    prism('metal', hexa(c, z, 13.6)[:-1], .1, 1, .2, BLK)
    ring('metal', circle(c, z, 10.4, 24), circle(c, z, 8.6, 24), 1, 1.8, BODY)
    neonloop(circle(c, z, 9.5, 24), 2.1, WHITE, .35, .2)
    prism('metal', [(c-5.4, z-5.4), (c+5.4, z-5.4), (c+5.4, z+5.4), (c-5.4, z+5.4)], 1, 1.9, .3, MID)
    for k in range(4):
        with at(tr(c, 0, z), rot('y', k*math.pi/2)):
            for d in (-3, 0, 3): bx(5.4, 8, 1.1, 1.6, d-.45, d+.45, LITE)
    prism('smooth', [(c, z-3.4), (c+3.4, z), (c, z+3.4), (c-3.4, z)], 1.9, 2.5, .3, DARK)
    with ext(e=.4): prism('smooth', [(c, z-2), (c+2, z), (c, z+2), (c-2, z)], 2.5, 2.9, .1, PINK)
    for k in range(6):
        a = math.pi*k/3
        cyl('metal', (c+15.5*math.cos(a), 2.2, z+15.5*math.sin(a)), 1, .9, 6, .2, LITE, 'v')

MODELS = {  # piece: (function, triangles near, far)
    'desk': (desk, (4000, 500)), 'lectern': (lambda: desk(True), (2700, 450)), 'console': (console, (1900, 300)), 'roomcog': (roomcog, (2300, 350)),
    'COGITATOR': (cogitator, (8200, 1900)), 'LORD_DESK': (lord_desk, (2100, 500)), 'THRONE': (throne, (2100, 400)), 'COG_MECH': (cog_mech, (1500, 250)),
    **PIECES, **PEOPLE,
}
FAR = {'desk': desk_far, 'lectern': lambda: desk_far(True), 'COGITATOR': cogitator_far, **FARS}
