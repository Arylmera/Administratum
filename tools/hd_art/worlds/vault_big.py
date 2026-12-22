# Vault 111's great machine: a mainframe wall with tape reels, gauges, a great green tube, its switch desk.
from vault_kit import *

def reel(u, z, v, r, a, far=False):  # a tape reel facing south: its flanges cut in three, the tape wound on it
    n = 9 if far else 16
    disc(u, v, z, r, .6, DARK, 'smooth', n, .1)
    disc(u, v+.7, z, r*.78, .8, '#4a2e1c', 'leather', n, .1)  # the tape
    ring('metal', circle(u, z, r, n), circle(u, z, r*.84, n), v+.6, v+2, CHROME)
    for k in range(3):
        with at(tr(u, v+1.55, z), rot('y', a+2*math.pi*k/3)): box('metal', r*.18, r*.88, -.35, .35, -r*.17, r*.17, CHROME, 0)
    disc(u, v+1.8, z, r*.26, 1.2, CHROME, n=6 if far else 8, b=0 if far else .2)
    if not far: disc(u, v+2.6, z, r*.1, .8, RED, 'smooth', 8, 0)

def gauge(u, z, v, r, a, far=False):  # a needle dial
    if far: prism('smooth', circle(u, z, r, 6)[:-1], v-.4, v+.3, 0, CREAM, .02); return
    n = 11
    ring('metal', circle(u, z, r, n), circle(u, z, r*.76, n), v-.4, v+1, CHROME)
    prism('smooth', circle(u, z, r*.8, n)[:-1], v-.4, v+.25, 0, '#f4eed0', .02)
    with at(tr(u, v+.3, z), rot('y', a)): box('smooth', -.22, .22, 0, .25, -.3, r*.7, RED, 0, jit=0)
    if not far:
        for k in range(5):
            t = math.radians(30+30*k); bx(u+math.cos(t)*r*.58-.16, u+math.cos(t)*r*.58+.16, v+.1, v+.28, z+math.sin(t)*r*.58-.16, z+math.sin(t)*r*.58+.16, BLK)

def cabinet(u0, u1, z1, v1, far=False, col=STEEL):
    bx(u0+1, u1-1, 2, v1-.8, 0, 2, BLK)
    box('smooth', u0, u1, 1, v1, 2, z1, col, 0 if far else 1, jit=.015)
    box('smooth', u0-.6, u1+.6, 1, v1+.8, z1, z1+2.6, PALE, 0 if far else .7)

def lamps(u, v, z, n, rows, far=False, du=2.6, dz=2.6):
    for j in range(rows):
        for i in range(n):
            if far and (i+j) % 2: continue
            c = [GREEN, AMBER, RED, CREAM][R.randrange(4)]; on = R.random() < .6
            lit(u+i*du-.55, u+i*du+.55, v-.2, v+.5, z+j*dz-.55, z+j*dz+.55, c, .55 if on else .08)

def vents(u0, u1, z0, z1, v, n):
    h = (z1-z0)/n
    for k in range(n): bx(u0, u1, v-.2, v+.5, z0+k*h+h*.3, z0+k*h+h*.7, BLK)

def panel(u0, u1, z0, z1, v, col=DARK, far=False):
    box('smooth', u0, u1, v-.6, v+.5, z0, z1, col, 0 if far else .4, jit=.01)
    if not far: rivets([(u0+1.2, z1-1.2), (u1-1.2, z1-1.2)], v+.5)

def side(u0, u1, far=False, mirror=False):  # a tape cabinet
    m = (u0+u1)/2; V = 15
    cabinet(u0, u1, 82, V, far)
    panel(u0+2, u1-2, 52, 79, V, DARK, far)
    for k, u in enumerate((u0+13.6, u1-13.6)): reel(u, 66.5, V+1, 10.4, k*.9+mirror, far)
    if not far:
        tube('leather', [(u0+13.6, V+2.2, 58.6), (m-4, V+2.2, 54.2), (m+4, V+2.2, 54.2), (u1-13.6, V+2.2, 58.6)], .35, 4, '#4a2e1c', smooth=False)
        for u in (m-4, m+4): disc(u, V+1.4, 55, 1.5, 2, CHROME, n=10)
    panel(u0+2, u1-2, 30, 50, V, PALE, far)
    for k in range(4): gauge(u0+8+k*(u1-u0-16)/3, 43, V+.9, 4.2, (-.9, .3, .8, -.2)[k], far)
    lamps(u0+8, V+.8, 33, int((u1-u0-14)/3.4)+1, 2, far, 3.4, 3)
    panel(u0+2, u1-2, 4.6, 27, V, DARK, far)
    if far:
        for k in range(3): bx(u0+5, u1-5, V+.4, V+1, 8+k*6, 11+k*6, BLK)
    else:
        vents(u0+5, m-2, 8, 24, V+.6, 7)
        for i in range(3):
            for j in range(2):
                u = m+3+i*6.6; z = 9+j*8
                disc(u, V+1, z+2, 2, 1.4, CHROME, n=5, b=0); bx(u-.25, u+.25, V+1.7, V+2.1, z+2, z+3.8, BLK)

def cogitator(far=False):  # 164 x 24 x 98
    side(3, 52, far); side(112, 161, far, True)
    cabinet(54, 110, 88, 17, far, DARK)
    # the great tube in a deep cream surround
    ring('smooth', rect(58, 106, 44, 84), rect(63, 101, 49, 79), 16.6, 19.4, CREAM)
    screen(63.8, 100.2, 49.8, 78.2, 18.6, 1, rim=1, frame='#2a2e28')
    if not far: rivets([(u, z) for u in (60.4, 82, 103.6) for z in (46.4, 81.6)], 19.4, CHROME, .7)
    panel(58, 106, 31, 41.6, 17.4, PALE, far)
    for k, u in enumerate((65, 73.5)): gauge(u, 36.3, 18.2, 3.8, .5-k, far)
    lamps(80, 18, 34.4, 9, 2, far, 2.9, 3.4)
    # the switch desk, its top sloped to the one who stands before it
    box('smooth', 52, 112, 16, 21.6, 2, 22, STEEL, 0 if far else .8, jit=.015); bx(54, 110, 16, 20.4, 0, 2, BLK)
    with at(tr(82, 20, 23.6), rot('x', -.3)):
        box('smooth', -31, 31, -3.8, 3.8, -1, 1, PALE, 0 if far else .6, jit=.01)
        for i in range(8 if far else 22):
            u = -28+i*(56/(7 if far else 21)); c = [CREAM, CREAM, RED, AMBER, GREEN][i % 5]
            bx(u-.8, u+.8, .8, 2.8, 1, 2, c)
            if not far and i % 2: cyl('metal', (u, -1.6, 2), .45, 2.4, 6, 0, CHROME)
    stripes(53, 111, 3, 8.6, 22.2, 5) if not far else bx(53, 111, 21.6, 22.2, 3, 8.6, YELLOW)
    if not far:
        vents(58, 76, 11, 19, 21.6, 4); vents(88, 106, 11, 19, 21.6, 4)
        cog(82, 21.5, 15, 5.4, 12, 1.2); disc(82, 21.9, 15, 2, 1, DARK, 'smooth')
    # its number over all, and the pipes that feed it
    box('smooth', 68, 96, 3, 13, 90.6, 97.6, BLUE, 0 if far else .8)
    bx(68.6, 95.4, 13, 13.4, 91.2, 91.8, YELLOW); bx(68.6, 95.4, 13, 13.4, 96.4, 97, YELLOW)
    numerals('111', 82, 13.4, 94.1, 4)
    lit(70.5, 73, 13, 13.6, 92.8, 95.4, RED, .55, .6); lit(91, 93.5, 13, 13.6, 92.8, 95.4, RED, .55, .6)
    for u0, u1 in ((28, 68), (96, 136)):
        a, b = (u0, u1) if u0 < 80 else (u1, u0)
        tube('metal', [(a, 7, 82), (a, 7, 92), (b, 7, 93.5)], 1.8, 6 if far else 10, YELLOW, n=2 if far else 5)
        if not far: cyl('metal', (a, 7, 86), 2.5, 1.6, 12, .3, CHROME)
    for u in (52.9, 111.1): tube('metal', [(u, 14, 2), (u, 14, 86)], 1.1, 5 if far else 8, CHROME, smooth=False)

PIECES = {'COGITATOR': (cogitator, 14000, 4600)}
FARS = {'COGITATOR': lambda: cogitator(True)}
