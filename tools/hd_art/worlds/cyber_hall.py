# Neon Grid's walls, its standing things, its clutter and the megablocks beyond the glass.
from cyber_kit import *
from cyber_kit import paint as box

def shelf(b=False):  # 64 x 10 x 42: a rack of data rods, or of server blades
    for u in (0, 61.6): box('metal', u, u+2.4, 0, 9, 0, 41, BODY, .4)
    bx(1.6, 62.4, 0, 1.4, 1, 40, BLK)
    for z in (1, 13.6, 26.4, 39.4): box('metal', 2, 62, .8, 9.4, z, z+1.6, MID, .3)
    neon([(3.4, 9.5, 40.2), (60.6, 9.5, 40.2)], PINK if b else CYAN, .3, .3)
    for u in (1.2, 62.8): neon([(u, 9.2, 4), (u, 9.2, 37)], CYAN if b else PINK, .3, .28)
    for row, z in enumerate((2.6, 15.2, 28)):
        x = 4
        while x < 58:
            kind = (R.randrange(3) if not b else (0, 1, 1)[R.randrange(3)])
            if kind == 0:  # rods in their cradle
                n = min(R.randint(4, 6), int((61-x)//2)); bx(x, x+n*2, 2, 8.6, z, z+1.4, BLK)
                for k in range(n):
                    h = R.uniform(5.6, 9); col = (CYAN, VIOL, PINK)[(row+k) % 3] if R.random() < .5 else LITE
                    cyl('metal', (x+1+k*2, 6, z+1.4+h/2), .7, h, 6, .15, DARK)
                    lit(x+.55+k*2, x+1.45+k*2, 6.55, 6.9, z+2.4, z+1.4+h-.8, col, .22 if col != LITE else 0)
                x += n*2+1.6
            elif kind == 1:  # a blade server
                w = R.uniform(12, 16); w = min(w, 60-x)
                if w < 6: break
                h = R.uniform(6.4, 9.6); box('metal', x, x+w, 1.6, 8.6, z, z+h, DARK, .4)
                vents(x+1, x+w*.55, z+1, z+h-1, 8.6, 4); leds(x+w*.62, 8.6, z+h-2.4, max(2, int(w*.3/1.3)), 1.3); leds(x+w*.62, 8.6, z+1.6, 2, 1.3)
                x += w+1.4
            else:  # a small screen on a box of drives
                if x > 48: break
                box('metal', x, x+10, 2, 8, z, z+3, BODY, .35); leds(x+1.4, 8, z+1.2, 3, 2)
                screen(x+1.6, x+8.4, z+4, z+9, 7, row, CYAN, .7)
                x += 11.6
    cable([(10, 8.6, 27), (12, 10, 20), (18, 9.4, 14.6)], PINK if b else VIOL, .35, 4)

def shelf_far(b=False):
    for u in (0, 61.6): bx(u, u+2.4, 0, 9, 0, 41, BODY)
    bx(1.6, 62.4, 0, 1.4, 1, 40, BLK)
    for z in (1, 13.6, 26.4, 39.4): bx(2, 62, .8, 9.4, z, z+1.6, MID)
    for row, z in enumerate((2.6, 15.2, 28)):
        for k in range(4):
            x = 4+k*14.6; bx(x, x+12, 2, 8, z, z+8, DARK); lit(x+1.4, x+10.6, 8, 8.4, z+2+2*((row+k) % 2), z+3+2*((row+k) % 2), (CYAN, PINK, VIOL)[(row+k) % 3], .25)

def archive():  # 32 x 6 x 40: the drop box's rack of data cartridges
    bx(0, 32, 0, .8, 0, 38, BLK)
    for u in (0, 15.3, 30.6): box('metal', u, u+1.4, .2, 6, 0, 38, BODY, .25)
    for z in (0, 9.4, 18.8, 28.2, 37.4): box('metal', .2, 31.8, .4, 5.8, z, z+1.1, MID, .2)
    for i in range(2):
        for z in (1.1, 10.5, 19.9, 29.3):
            for k in range(4):
                x = 2.2+i*15.3+k*3.2; h = R.uniform(5, 7.4)
                bx(x, x+2.4, 1, 4.8, z, z+h, DARK if k % 2 else BODY)
                lit(x+.7, x+1.7, 4.8, 5.05, z+h-2, z+h-1, (CYAN, PINK, CYAN, VIOL)[R.randrange(4)], .4)
    neon([(1, 6.1, 38.6), (31, 6.1, 38.6)], CYAN, .25, .25)

def seal():  # a commit's trophy: a data tag on its cord, lit
    tube('leather', [(6, .6, 14), (6, 1.2, 16.4), (6, .4, 18)], .3, 5, BLK)
    cyl('metal', (6, .8, 18), 1.2, .8, 10, .2, LITE, 'v')
    box('metal', 2.6, 9.4, .2, 2, 3, 14, DARK, .7)
    neonloop(rrect(3.3, 8.7, 3.8, 13.2, .8, 2), 2.15, PINK, .25, .34)
    lit(4.4, 7.6, 2, 2.3, 9.2, 11.6, CYAN, .4)
    for k in range(3): lit(4.4+k*1.2, 5.2+k*1.2, 2, 2.3, 5.6, 6.6, WHITE, .2)

def hanging(b=False):  # 26 x 100 on a wall: a tall neon sign, its foot at z 1
    frame, ink = (PINK, CYAN) if b else (CYAN, PINK)
    for z in (20, 84): bx(5, 21, 0, 2.4, z, z+3, MID, b=.3)
    box('metal', 3, 23, 2.2, 5.4, 6, 96, DARK, .9)
    bx(5, 21, 5.4, 5.8, 8.4, 93.6, BLK)
    neonloop(rrect(4, 22, 7.2, 94.8, 2), 6.1, frame, .5, .32)
    for k in range(6):
        z = 85-k*14.2
        glyph(13, 6.6, z, 10, 9.6, k*3+1 if not b else k*5+4, ink, .8, .32)
        if k < 5: bx(8, 18, 5.8, 6.2, z-7.3, z-6.9, MID)
    for u in (5.4, 20.6):
        for z in (11, 91): cyl('metal', (u, 5.9, z), .7, .6, 6, .1, LITE, 'v')
    box('metal', 1, 25, 0, 6.6, 96, 98.6, BODY, .5)
    for u in (6, 20): tube('metal', [(u, .4, 100), (u, 3, 99.6), (u, 3.4, 98)], .5, 5, MID)
    cable([(20, 2, 8), (24, 3, 3), (22, 1, 1.4)], BLK, .55); cable([(7, 2, 7), (4, 2.6, 2), (2, .8, 4)], VIOL, .4)

def banner():  # a short lit poster on its stand: 24 x 30
    for u in (2.4, 21.6):
        lathe('metal', [(1.8, 0), (1.8, .6), (.6, 1.4), (.6, 27), (.9, 27.6)], 8, (u, 0, 0), MID); lit(u-.6, u+.6, -.6, .6, 28, 29.4, CYAN, .4)
    box('metal', 3, 21, -.6, 1.2, 8, 27.4, DARK, .6)
    bx(4, 20, 1.2, 1.5, 9, 26.4, BLK)
    neonloop(rrect(4.4, 19.6, 9.4, 26, 1, 2), 1.8, PINK, .35, .3)
    eye = [(12+6*math.cos(a), 19.4+3.6*math.sin(a)) for a in np.linspace(0, 2*math.pi, 17)]
    neonloop(eye, 1.9, CYAN, .35, .3); neonloop(circle(12, 19.4, 2.2, 10), 2, CYAN, .3, .3); lit(11.2, 12.8, 1.5, 2.1, 18.6, 20.2, WHITE, .25)
    for k, w in enumerate((12, 9)): lit(12-w/2, 12+w/2, 1.5, 1.8, 13.6-k*2, 14.6-k*2, PINK, .25)

def honours():  # the leaderboard, 72 x 96: its title bar and four fields left plain for the app to write on
    box('metal', 1, 71, 0, 2, 1, 95, DARK, 1.2)
    ring('metal', rrect(0, 72, 0, 96, 9), rrect(3.6, 68.4, 3.6, 92.4, 6), 1.6, 3.2, BODY)
    neonloop(rrect(1.8, 70.2, 1.8, 94.2, 7.6), 3.5, CYAN, .7, .34)
    bx(4, 68, 2, 2.4, 4, 92, BLK)
    bx(11, 61, 2.4, 2.8, 77.6, 89.6, '#6a1440')  # the title's bar
    neonloop(rect(11, 61, 77.6, 89.6), 2.95, PINK, .3, .3)
    for k in range(18): lit(8+k*3.3, 9.2+k*3.3, 2.4, 2.8, 74.6, 75.8, CYAN, .3)
    for k in range(4):
        z1 = 73.4-k*17; z0 = z1-14.4
        bx(20, 67, 2.4, 2.8, z0, z1, '#101018')
        neonloop(rect(20, 67, z0, z1), 2.9, MID, .22, 0)
        bx(4.6, 18, 2.4, 2.9, z0, z1, GLASS); neonloop(rect(4.6, 18, z0, z1), 3.1, CYAN, .25, .2)
        lit(18.6, 19.4, 2.4, 3, z0+1, z1-1, PINK, .3)
        m = (z0+z1)/2
        if k == 0:  # a branch
            neon([(8.6, 3.3, m-5), (8.6, 3.3, m+5)], CYAN, .5); neon([(8.6, 3.35, m-1), (13.8, 3.35, m+3), (13.8, 3.35, m+4.6)], CYAN, .45)
            for u, h in ((8.6, -5), (8.6, 5), (13.8, 5)): lit(u-1.1, u+1.1, 3, 3.6, m+h-1.1, m+h+1.1, WHITE, .2)
        elif k == 1:  # a bolt
            with ext(e=.34): prism('smooth', [(12.6, m+5.6), (8, m-.6), (11, m-.6), (9.6, m-5.6), (14.8, m+1.2), (11.6, m+1.2)], 3, 3.6, 0, CYAN)
        elif k == 2:  # a clock
            neonloop(circle(11.3, m, 4.8, 14), 3.3, PINK, .5); neon([(11.3, 3.35, m+3), (11.3, 3.35, m), (13.6, 3.35, m-1.4)], PINK, .42)
        else:  # a flame
            with ext(e=.34): prism('smooth', [(11.3, m+6), (13.4, m+2.4), (15, m+3), (15.6, m-1.6), (13.6, m-4.8), (9.4, m-5), (7.2, m-2), (7.8, m+1.6), (9.4, m), (9.8, m+3)], 3, 3.5, 0, PINK)
            with ext(e=.4): prism('smooth', [(11.4, m+1), (13, m-2), (12, m-3.8), (10.2, m-3.8), (9.6, m-1.8)], 3.5, 3.8, 0, WHITE)
    for u in (16, 56): tube('metal', [(u, 1, 94.6), (u, 1, 96)], .6, 6, LITE, smooth=False)
    leds(56, 3.2, 1.2, 3, 2.4, (PINK,), 1, .4)

def censer():  # 10 x 10 x 20, hung from the wall: a light capsule on its arm
    box('metal', 3.4, 6.6, 0, 1.2, 16.4, 20, BODY, .35)
    tube('metal', [(5, .8, 18.4), (5, 4, 19.6), (5, 5.4, 18)], .45, 6, MID)
    tube('leather', [(5, 5.4, 18), (5, 5.3, 14.4)], .22, 4, BLK, smooth=False)
    lathe('metal', [(.5, 12), (2.2, 12.8), (2.8, 13.6), (2.8, 14.4), (1, 14.8)], 14, (5, 5.3, 0), DARK)
    with ext(e=.2): cyl('smooth', (5, 5.3, 8.2), 1.9, 7.4, 14, .3, CYAN)
    for k in range(4): a = math.pi/4+k*math.pi/2; tube('metal', [(5+2.4*math.cos(a), 5.3+2.4*math.sin(a), 4.2), (5+2.4*math.cos(a), 5.3+2.4*math.sin(a), 12.6)], .22, 4, MID, smooth=False)
    lathe('metal', [(.3, 2), (1.6, 2.8), (2.8, 3.8), (2.8, 4.6), (1.6, 5)], 14, (5, 5.3, 0), DARK)
    lathe('metal', [(2.9, 14), (3, 14.3)], 14, (5, 5.3, 0), LITE)

def window():  # 36 wide, its foot at z 0; the pane is the app's, u 5..31, z 8..88 at v .9
    ring('metal', rect(1, 35, 4, 92), rect(5.4, 30.6, 8.4, 87.6), 0, 3.4, DARK)
    ring('metal', rect(4.2, 31.8, 7.2, 88.8), rect(5.8, 30.2, 8.8, 87.2), 3.2, 4.2, MID)
    box('metal', -1.4, 37.4, 0, 5.6, 0, 4, BODY, .6); neon([(1, 5.7, 2), (35, 5.7, 2)], PINK, .35, .3)
    box('metal', 0, 36, 0, 4.6, -3, 0, BLK, .4)
    box('metal', -.6, 36.6, 0, 4.6, 92, 96.6, BODY, .6); vents(4, 32, 92.8, 95.8, 4.6, 3, DARK)
    bx(17.5, 18.5, .9, 2.4, 8.4, 87.6, MID)
    for z in (34, 61): bx(5.4, 30.6, 1, 2.2, z, z+.9, MID)
    for u in (2.9, 33.1): neon([(u, 3.6, 10), (u, 3.6, 86)], CYAN, .35, .24)
    for u in (2.9, 33.1):
        for z in (6, 90): cyl('metal', (u, 3.6, z), .9, .8, 8, .2, LITE, 'v')

def pilaster():  # 14 x 8 x 124: a service column of conduits, its light strip
    box('metal', 0, 14, 0, 7.6, 0, 7, BODY, .8); box('metal', 1, 13, 0, 6.6, 7, 10, MID, .4)
    box('metal', 2.6, 11.4, 0, 3.4, 10, 114, DARK, .5)
    bx(5.6, 8.4, 3.4, 4.2, 14, 108, BLK); neon([(7, 4.5, 16), (7, 4.5, 106)], VIOL, .55, .32)
    for u, c in ((3.6, MID), (10.4, BODY)): tube('metal', [(u, 4.8, 10), (u, 4.8, 113)], 1.15, 8, c, smooth=False)
    for z in (26, 56, 90):
        box('metal', 1.6, 5.8, 3, 6.4, z, z+2.6, LITE, .4); box('metal', 8.2, 12.4, 3, 6.4, z, z+2.6, LITE, .4)
    box('metal', 2, 12, 3, 7.4, 38, 50, BODY, .7); leds(3.6, 7.4, 46, 5, 1.5); vents(3.4, 10.6, 39.4, 44.6, 7.4, 4, BLK)
    box('metal', .6, 13.4, 0, 7, 112, 116.4, BODY, .6); box('metal', 1.6, 12.4, 0, 6, 116.4, 124, DARK, .6); lit(4, 10, 6, 6.3, 119, 120.6, CYAN, .35)
    cable([(3, 3, 112), (1, 6, 88), (2.4, 5, 70), (.8, 3, 40), (2, 4, 8)], BLK, .5)

def gate():  # 64 x 60 x 20: the shutter gate, its opening u 16..48 under z 47
    for s in (0, 1):
        a = 0 if not s else 48.4
        box('metal', a, a+15.6, 1, 11, 0, 50, DARK, 1)
        box('metal', a+1, a+14.6, 0, 14, 0, 3, MID, .6)
        stripes(a+2, a+13.6, 4, 13, 11.5)
        x = 47.6+.6 if s else 15.4
        neon([(x if not s else 48.8, 11.6, 3.4), (x if not s else 48.8, 11.6, 47)], CYAN, .6, .34)
    box('metal', 3, 12.4, 11, 12.4, 16, 45, BLK, .4); neonloop(rect(3.6, 11.8, 16.6, 44.4), 12.7, PINK, .3, .3)
    for k in range(4): glyph(7.7, 13, 40-k*6.6, 4.6, 5, k*4+2, PINK if k % 2 == 0 else WHITE, .45)
    box('metal', 53, 60, 11, 13, 18, 30, BODY, .5); screen(54, 59, 25, 28.6, 13.4, 1, CYAN, .5)
    for i in range(3):
        for j in range(3): bx(54+i*1.8, 55.2+i*1.8, 13, 13.6, 19+j*1.7, 20.2+j*1.7, LITE, 'smooth')
    box('metal', 54.4, 58.6, 11, 14, 38, 41, MID, .5); cyl('metal', (56.5, 14.6, 39.5), 1.1, 1.6, 10, .2, BLK, 'v'); lit(56, 57, 15.3, 15.6, 39, 40, RED, .5)
    box('metal', 0, 64, .8, 13, 48, 58, BODY, .9)
    stripes(2, 62, 50.6, 55.6, 13.4, 4)
    box('metal', -.0, 64, 0, 14.4, 57, 60, DARK, .5)
    for u in (3, 61): box('metal', u-2, u+2, 13, 15, 56.4, 59.6, BLK, .4); lit(u-1, u+1, 15, 15.6, 57.2, 58.8, RED, .5)
    neon([(17, 13.3, 49), (47, 13.3, 49)], PINK, .45, .32)
    box('metal', 15.6, 48.4, 2, 13, 0, 1.2, MID, .3)
    for k in range(10): bx(17+k*3.1, 18.4+k*3.1, 6, 9, 1.2, 1.5, BLK)
    neon([(19, 13.3, .7), (45, 13.3, .7)], CYAN, .35, .3)

    gate_back()

def gate_back():  # what is seen from the street side: panels, conduits, two light bars
    for a in (2, 50.4):
        box('metal', a, a+11.6, .3, 1.3, 6, 44, BODY, .35)
        for k in range(7): bx(a+1.4, a+10.2, 0, .4, 9+k*2.4, 10.2+k*2.4, BLK)
        neon([(a+1.6, .15, 30), (a+10, .15, 30)], PINK, .15, .3); box('metal', a+2, a+9.6, .05, .4, 33, 42, DARK, .1)
        leds(a+3.4, 0, 39, 4, 1.4)
        for u in (a+3, a+8.6): tube('metal', [(u, .8, 44), (u, .8, 48.6)], .7, 6, MID, smooth=False)
    for k in range(9): box('metal', 2.6+k*6.6, 8.4+k*6.6, .25, 1, 49.4, 56.6, DARK if k % 2 else MID, .3)
    neon([(3, .15, 48.6), (61, .15, 48.6)], CYAN, .15, .3); neon([(3, .15, 57.2), (61, .15, 57.2)], PINK, .15, .3)

def leaf():  # one leaf of the shutter, 16 x 47, hinged at u 0
    bx(0, 15.8, -.25, .4, 1.4, 46, BLK)
    for k in range(11): bx(.6, 15.2, -.6, -.2, 2.6+k*4, 5+k*4, BODY if k % 2 else MID)
    for k in range(9): box('metal', .2, 15.6, .2, 1.3, 9.4+k*4.1, 13+k*4.1, BODY if k % 2 else MID, .3)
    stripes(.6, 15.2, 2, 8.4, 1.5)
    neonloop(rect(4, 12, 30, 34), 1.7, CYAN, .25, .3)
    box('metal', 12.4, 14.6, 1.3, 1.9, 21, 26, DARK, .25)

def mailbox():  # 20 x 19 x 32: a drop box, its anchor the middle of its foot
    lathe('metal', [(9.4, 0), (9.4, 1.8), (8, 2.6), (7.8, 4)], 20, (10, 9.5, 0), MID)
    lathe('metal', [(7.6, 4), (7.6, 23), (8.6, 23.6), (8.6, 24.8)], 20, (10, 9.5, 0), BODY)
    with ext(e=.14): lathe('smooth', [(8.4, 24.8), (8.2, 27), (6, 29.4), (2.4, 30.6)], 20, (10, 9.5, 0), CYAN)
    lathe('metal', [(2.6, 30.4), (2, 31), (.2, 32)], 12, (10, 9.5, 0), LITE)
    for z in (6, 21): ring_ = [(10+7.75*math.cos(a), 9.5+7.75*math.sin(a), z) for a in np.linspace(0, 2*math.pi, 21)]; neon(ring_, PINK, .3, .3)
    box('metal', 4.6, 15.4, 15.4, 18, 16.6, 20.4, DARK, .5); bx(5.8, 14.2, 18, 18.3, 18, 19, BLK); lit(6.4, 13.6, 18, 18.4, 17.1, 17.5, AMBER, .4)
    box('metal', 6, 14, 15.6, 17.8, 7.4, 14.6, DARK, .5)
    neonloop(hexa(10, 11, 2.8), 18.1, CYAN, .35, .34); lit(9.2, 10.8, 17.8, 18.2, 10.2, 11.8, WHITE, .25)

def candles():  # 24 x 24 x 18: three light tubes on their base
    box('metal', 2, 22, 7, 17, 0, 2.4, DARK, .7); neon([(3.4, 17.1, 1.2), (20.6, 17.1, 1.2)], PINK, .25, .3)
    for u, h, c in ((6, 16.4, CYAN), (12, 14.6, PINK), (18, 15.4, CYAN)):
        cyl('metal', (u, 12, 3.4), 2.3, 2.2, 12, .4, MID)
        with ext(e=.2): cyl('smooth', (u, 12, (4.4+h-1.6)/2), 1.25, h-6, 10, .3, c)
        cyl('metal', (u, 12, h-1.1), 1.7, 1.4, 12, .35, BODY); cyl('metal', (u, 12, h), .7, 1, 8, .2, LITE)
        for k in range(3): a = math.pi/2+k*2.094; tube('metal', [(u+1.9*math.cos(a), 12+1.9*math.sin(a), 4.2), (u+1.9*math.cos(a), 12+1.9*math.sin(a), h-1.6)], .2, 4, MID, smooth=False)
    cable([(8, 12, 2.4), (10, 18, 1), (16, 20, .5), (22, 19, .4)], BLK, .4, 4)

def brazier():  # u 2..16, 14 x 26: a fire in an oil drum
    lathe('metal', [(5.4, 0), (6, .4), (6, 1.4), (5.6, 1.8), (5.6, 6.6), (6.1, 7), (5.6, 7.4), (5.6, 12.4), (6.1, 12.8), (5.6, 13.2), (5.6, 17), (6.1, 17.6), (5.7, 18.2), (5, 18), (5, 15)], 20, (9, 7, 0), BODY)
    with ext(e=.3): lathe('smooth', [(5.05, 15), (.2, 16.4)], 20, (9, 7, 0), '#ff7a20')
    for k in range(9):
        a = .2+k*.7; h = R.uniform(4, 8); r = R.uniform(0, 3.2)
        with ext(e=.97): lathe('smooth', [(1.2, 0), (1.5, h*.3), (.8, h*.65), (.05, h)], 7, (9+r*math.cos(a), 7+r*math.sin(a), 15.6), '#ff8a1c' if k % 3 else '#ffd23a', jit=.03)
    for k in range(5):
        a = math.pi*(.18+k*.16)
        with at(tr(9+5.55*math.cos(a), 7+5.55*math.sin(a), 4), rot('z', math.pi/2-a)): lit(-.6, .6, -.15, .25, 0, 1.8, '#ff6a1a', .45)
    neonloop(hexa(9, 9.8, 2.2), 12.8, PINK, .25, .22)
    for k in range(3): tube('metal', [(4+k*3.4, 13, 0), (6+k*2.4, 13.4, 1.2)], .5, 5, MID, smooth=False)

def recaff():  # 32 x 16 x 36: the vending machine
    box('metal', 1, 31, 1, 13, 2, 34, DARK, 1.2)
    for u in (2.4, 26.6): bx(u, u+3, 3, 11, 0, 2, BLK)
    box('metal', 3, 29, 2, 12, 34, 36, BODY, .6)
    bx(3.4, 20.6, 13, 13.3, 11, 30, '#10232c')
    ring('metal', rect(2.6, 21.4, 10.2, 30.8), rect(3.6, 20.4, 11.2, 29.8), 13, 15, MID)
    for row in range(4):
        z = 11.6+row*4.6
        bx(3.6, 20.4, 13.3, 14.6, z, z+.5, LITE)
        for k in range(5):
            x = 5.4+k*3.3; c = (PINK, CYAN, AMBER, VIOL, WHITE)[(row*2+k) % 5]
            cyl('metal', (x, 14, z+2.1), .9, 3.3, 6, 0, c)
    lit(3.8, 20.2, 14.6, 14.9, 29.2, 29.7, WHITE, .3)
    box('metal', 22.4, 29.4, 13, 14, 12, 30, BODY, .4)
    screen(23.6, 28.2, 23, 28, 14.5, 2, CYAN, .5)
    for i in range(3):
        for j in range(3): bx(23.6+i*1.7, 24.8+i*1.7, 14, 14.7, 17+j*1.7, 18.2+j*1.7, LITE, 'smooth')
    bx(24, 27.8, 14, 14.5, 14, 15, BLK); lit(24.6, 27.2, 14.5, 14.7, 14.3, 14.7, AMBER, .4)
    box('metal', 5, 19, 13, 14.6, 4, 9, BLK, .4); bx(5.8, 18.2, 14.6, 15, 7.2, 8.6, MID)
    neon([(4, 13.4, 3), (28, 13.4, 3)], PINK, .4, .3)
    for u in (1.4, 30.6): neon([(u, 13, 4), (u, 13, 32)], CYAN, .4, .3)
    for k in range(6): glyph(5.6+k*4.2, 13.4, 32.4, 2.4, 2.6, k+1, PINK, .3)

def recaff_far():
    bx(1, 31, 1, 13, 0, 34, DARK); bx(3, 29, 2, 12, 34, 36, BODY); bx(3.4, 20.6, 13, 13.4, 11, 30, GLASS)
    for row in range(4):
        for k in range(5): bx(4.4+k*3.3, 6.4+k*3.3, 13.4, 14, 12+row*4.6, 15+row*4.6, (PINK, CYAN, AMBER, VIOL, WHITE)[(row*2+k) % 5], 'smooth')
    bx(22.4, 29.4, 13, 14, 12, 30, BODY); lit(23.6, 28.2, 14, 14.4, 23, 28, CYAN, .25)
    for u in (1.4, 30.6): lit(u-.4, u+.4, 13, 13.6, 4, 32, CYAN, .3)
    lit(4, 28, 13, 13.6, 31.4, 33.4, PINK, .25)

def bench():  # 92 x 9 x 9
    box('metal', 0, 92, .4, 8.6, 6.6, 7.8, BODY, .4)
    for k in range(5): box('leather', 1+k*18.1, 18+k*18.1, 1, 8, 7.8, 8.9, BLK, .4)
    for u in (4, 44, 84): box('metal', u, u+4, 1.4, 7.6, 0, 6.6, DARK, .5)
    neon([(8.4, 8.2, 6), (43.6, 8.2, 6)], CYAN, .25, .28); neon([(48.4, 8.2, 6), (83.6, 8.2, 6)], CYAN, .25, .28)

def table():  # 92 x 22 x 21: the canteen's, its bowls and cans
    box('metal', 0, 92, 0, 22, 14.6, 16.4, BODY, .5); bx(2, 90, 2, 20, 13.2, 14.6, DARK)
    neon([(2, 22.1, 15.5), (90, 22.1, 15.5)], CYAN, .3, .28)
    for u in (6, 82): box('metal', u, u+4, 4, 18, 0, 1.6, DARK, .4); box('metal', u+.8, u+3.2, 8, 14, 1.4, 13.4, MID, .4)
    bx(10, 82, 10.4, 11.6, 5, 7, DARK)
    for k in range(4):
        u = 12+k*21.5; v = 7 if k % 2 else 15
        lathe('smooth', [(1.4, 0), (1.7, .4), (3, 2.6), (3.1, 3), (2.7, 2.9), (1.8, 1.4)], 9, (u, v, 16.4), WHITE if k % 2 else PINK)
        cyl('smooth', (u, v, 18.2), 2.2, .5, 12, .05, '#d89a40')
        for d in (0, .9): tube('smooth', [(u-2.4+d, v-2.6, 19.5), (u+3.4+d, v+1.8, 19.8)], .2, 4, DARK, smooth=False)
        cyl('metal', (u+6, v+2 if v < 11 else v-2, 18.2), .9, 3.6, 6, 0, (CYAN, PINK, VIOL)[k % 3]); cyl('metal', (u+6, v+2 if v < 11 else v-2, 20.1), .75, .3, 6, 0, LITE)
    box('metal', 43, 49, 2, 7, 16.4, 17.6, BLK, .35); lit(44.4, 47.6, 3, 6, 17.6, 17.8, VIOL, .4)

def crate():  # 28 x 24 x 24: a hard case, gear on it
    box('metal', 1, 27, 2, 22, 0, 15, BODY, 1.2)
    for u in (1, 23.4):
        for v in (2, 18.4): box('metal', u-.4, u+4, v-.4, v+4, -0., 15.4, DARK, .5)
    stripes(5.6, 22.4, 10, 13, 22.4, 2.6)
    box('metal', 7, 21, 21.6, 22.8, 2.6, 8.2, BLK, .3); lit(8.4, 16, 22.8, 23.1, 5.4, 6.6, CYAN, .35); lit(8.4, 13, 22.8, 23.1, 3.8, 4.6, CYAN, .25); lit(18, 19.6, 22.8, 23.1, 4.4, 6, PINK, .4)
    for u in (8, 18): box('metal', u, u+2, 22, 23.4, 13.4, 15.6, LITE, .3)
    box('metal', 2, 26, 3, 21, 15, 17, MID, .8)
    for k, c in enumerate((CYAN, PINK, CYAN)): box('metal', 4+k*7.4, 9.4+k*7.4, 8, 16, 17, 20+k % 2, DARK, .6); lit(5+k*7.4, 8.4+k*7.4, 16, 16.3, 18, 19.2, c, .35)
    tube('metal', [(9, 12, 16.8), (10, 12, 23), (18, 12, 23), (19, 12, 16.8)], .6, 6, BLK)

def terminal(u, v, z, w, h, d, k, rz=0):  # an old set: its case, its glass, its knobs
    with at(tr(u, v, z), rot('z', rz)):
        box('metal', -w/2, w/2, -d/2, d/2-1, 0, h, BODY, .6)
        screen(-w/2+1.3, w/2-3, 1.3, h-1.3, d/2-.4, k, CYAN, .7, DARK)
        for j in range(2): cyl('smooth', (w/2-1.3, d/2-.8, h-2-j*2.2), .7, .8, 8, .15, PINK if j else LITE, 'v')

def paper_stack():  # 16 x 14 x 24: old sets and drives piled up
    box('metal', 1, 15, 1, 12.6, 0, 4.4, DARK, .5); leds(3, 12.6, 1.8, 6, 1.8); vents(9, 14, .8, 3.6, 12.6, 3)
    box('metal', 2, 14.4, 1.6, 12, 4.4, 8, MID, .5); bx(3.4, 9, 12, 12.4, 5.4, 7, BLK); leds(11, 12, 6, 2, 1.4)
    terminal(8, 6.8, 8, 12, 9, 10, 0, .06); terminal(7.6, 6.4, 17, 9, 6.4, 8, 1, -.2)
    cable([(13, 6, 16), (15.4, 9, 10), (14.6, 12.8, 2)], PINK, .35, 4)

def scroll_pile():  # 36 x 10 x 14: data bricks
    for u, z, w in ((1, 0, 11), (12.6, 0, 11), (24.2, 0, 10.6), (5, 4.2, 11), (18, 4.2, 12), (11, 8.4, 10)):
        v = R.uniform(.4, 1.6)
        box('metal', u, u+w, v, v+7.4, z, z+4, (BODY, DARK, MID)[R.randrange(3)], .7)
        lit(u+1.2, u+w*.45, v+7.4, v+7.7, z+1.6, z+2.6, (CYAN, PINK, VIOL)[R.randrange(3)], .35)
        for k in range(3): bx(u+w-4+k*1.1, u+w-3.4+k*1.1, v+7.4, v+7.8, z+1, z+3, BLK)

def books():  # 20 x 14 x 18: decks and pads stacked
    z = 0
    for k, (w, d, h, c) in enumerate(((17, 12, 3.4, DARK), (15, 11, 2.6, BODY), (16, 10.4, 3, MID), (13, 9, 2.2, DARK), (11, 8.6, 3.2, BODY))):
        with at(tr(10, 7, z), rot('z', R.uniform(-.2, .2))):
            box('metal', -w/2, w/2, -d/2, d/2, 0, h-.15, c, .45)
            lit(-w/2+1.4, -w/2+1.4+w*(.3+.1*(k % 3)), d/2, d/2+.25, h*.35, h*.65, (CYAN, PINK, VIOL, CYAN, AMBER)[k], .34)
        z += h
    with at(tr(10, 7, z), rot('z', .15)): box('metal', -5, 5, -3.4, 3.4, 0, .5, BLK, .15); quad('screen', [(-4.4, 2.8, .55), (4.4, 2.8, .55), (4.4, -2.8, .55), (-4.4, -2.8, .55)], ((0, 0), (1, 0), (1, 1), (0, 1)), CYAN)

def loose_a():  # 10 x 20 x 1: a datapad and a chip on the floor
    box('metal', 1, 9, 1, 12, 0, .7, BLK, .25); quad('screen', [(1.6, 11, .75), (8.4, 11, .75), (8.4, 2, .75), (1.6, 2, .75)], ((0, 0), (1, 0), (1, 1), (0, 1)), CYAN)
    with at(tr(5, 16, 0), rot('z', .5)): box('smooth', -2.4, 2.4, -1.6, 1.6, 0, .5, BODY, .15); lit(-1.4, 1.4, -.5, .5, .5, .65, AMBER, .3)

def loose_b():  # 8 x 25: a sticker pad and a cable end
    with at(tr(4, 6, 0), rot('z', -.2)): box('metal', -2.8, 2.8, -3.8, 3.8, 0, .6, DARK, .2); lit(-1.8, 1.8, -2.6, 2.6, .6, .75, PINK, .22)
    cable([(4, 11, .4), (6.4, 15, .4), (2, 19, .4), (4, 22, .4)], VIOL, .4, 4); box('metal', 3, 5, 22, 24, 0, .9, LITE, .25)

def tower(k):  # a megablock beyond the glass, at a fifth of its size; seen from above, in the haze
    with at(np.diag([.2, .2, .2, 1.])): tower_(k)
def tower_(k):
    w = 50; z = 0; q = random.Random(70+k)
    tiers = (((430, 1), (260, .82), (200, .62), (110, .4)), ((600, .9), (240, .66), (200, .42)), ((320, 1), (420, .74), (240, .5)))[k]
    for i, (hh, ww) in enumerate(tiers):
        a = w*ww; box('metal', -a, a, -a, a, z, z+hh, '#3a3a4a', 0)
        box('metal', -a-4, a+4, -a-4, a+4, z+hh-7, z+hh, '#56586a', 0)
        for side in range(4):
            with at(tr(0, 0, z), rot('z', side*math.pi/2)):
                for u in (-a+3, a-3): bx(u-2.5, u+2.5, a, a+3, 0, hh-7, '#4a4a5c')
                y = 14
                while y < hh-22:
                    if q.random() < .4:
                        x = -a+10
                        while x < a-12:
                            l = q.uniform(5, 14)
                            if q.random() < .55: lit(x, min(x+l, a-10), a, a+.6, y, y+5, '#2fe0ff' if q.random() < .6 else '#ff6ab0' if q.random() < .6 else '#ffd8a0', .2)
                            x += l+q.uniform(4, 10)
                    y += 27
                if i < 2 and side == (k+i) % 4:  # a sign down the face
                    c = PINK if (k+i) % 2 else CYAN; bx(a*.3, a*.3+20, a, a+3, hh*.3, hh*.3+110, BLK)
                    for j in range(4): glyph(a*.3+10, a+4.4, hh*.3+96-j*27, 13, 18, k*5+i+j, c, 1.6, .34)
        lit(-a-4.4, a+4.4, -a-4.4, a+4.4, z+hh-4, z+hh-2, (CYAN, PINK, VIOL)[(i+k) % 3], .25)
        z += hh
    r = w*tiers[-1][1]
    for u, v, h in ((-r*.5, -r*.4, 190), (r*.4, r*.3, 120), (r*.1, -r*.1, 70)):
        lathe('metal', [(3, 0), (2, h*.6), (.8, h)], 6, (u, v, z), '#56586a')
        with ext(e=.45): lathe('smooth', [(.2, 0), (2.6, 3), (.2, 6)], 6, (u, v, z+h-2), RED)
    for u, v in ((-r*.55, r*.4), (r*.5, -r*.5)): box('metal', u-9, u+9, v-9, v+9, z, z+22, '#4a4a5c', 0)

PIECES = {  # piece: (function, triangles near, far)
    'SHELF': (shelf, (2300, 450)), 'SHELF_B': (lambda: shelf(True), (2000, 450)), 'SHELF_ARCHIVE': (archive, (1300, 250)), 'SEAL': (seal, (500, 120)),
    'HANGING': (hanging, (2200, 350)), 'HANGING_B': (lambda: hanging(True), (2200, 350)), 'BANNER': (banner, (1400, 250)), 'HONOURS': (honours, (3200, 500)),
    'CENSER': (censer, (700, 150)), 'WINDOW': (window, (900, 300)), 'PILASTER': (pilaster, (900, 200)), 'GATE': (gate, (2200, 600)), 'LEAF': (leaf, (700, 150)),
    'MAILBOX': (mailbox, (1700, 300)), 'CANDLES': (candles, (1100, 220)), 'BRAZIER': (brazier, (1400, 320)), 'RECAFF': (recaff, (3000, 450)),
    'BENCH': (bench, (500, 100)), 'TABLE': (table, (1700, 350)), 'CRATE': (crate, (1500, 280)), 'PAPER_STACK': (paper_stack, (900, 200)),
    'SCROLL_PILE': (scroll_pile, (1100, 200)), 'BOOKS': (books, (900, 180)), 'LOOSE_A': (loose_a, (160, 48)), 'LOOSE_B': (loose_b, (200, 48)),
    'TOWER_0': (lambda: tower(0), (1800, 500)), 'TOWER_1': (lambda: tower(1), (1800, 500)), 'TOWER_2': (lambda: tower(2), (1800, 500)),
}
FARS = {'SHELF': shelf_far, 'SHELF_B': lambda: shelf_far(True), 'RECAFF': recaff_far}
