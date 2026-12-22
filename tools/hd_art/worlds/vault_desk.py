# Vault 111's workstations and the Overseer's desk and chair: grey steel, cream terminals, green tubes.
from vault_kit import *

def terminal(u, v, w, h, z, k=0, far=False, stand=True):  # a cream set: its hooded tube, its bezel, its knobs; its front at v + 8
    if stand: bx(u-w*.3, u+w*.3, v+1.2, v+6.4, z, z+1.8, DARK, 'metal')
    z0 = z+(1.8 if stand else 0); b = 0 if far else .9
    box('smooth', u-w/2, u+w/2, v+1.6, v+7.2, z0, z0+h, CREAM, b*2, seg=2, jit=.02)
    if far: screen(u-w/2+2, u+w/2-2, z0+3.2, z0+h-2, v+8, k, rim=1.2, frame=CREAM); return
    bx(u-w*.34, u+w*.34, v, v+1.8, z0+1.6, z0+h-2.4, '#bcb48c', b=.6)  # the tube's back
    ring('smooth', rect(u-w/2+.4, u+w/2-.4, z0+.3, z0+h-.3), rect(u-w/2+1.9, u+w/2-1.9, z0+3.2, z0+h-1.8), v+6.8, v+8.3, CREAM)
    screen(u-w/2+2.3, u+w/2-2.3, z0+3.6, z0+h-2.2, v+7.8, k, rim=.55, frame='#2a2e28')
    for i in range(5): bx(u-w/2+2.4+i*1.3, u-w/2+3.1+i*1.3, v+8.2, v+8.6, z0+1.2, z0+2.6, DARK)  # the speaker's slots
    for i, c in enumerate((CHROME, CHROME)): disc(u+w/2-3.4-i*2.6, v+8.5, z0+1.8, .8, 1, c, n=8)
    lit(u+w/2-8.6, u+w/2-7.8, v+8.2, v+8.55, z0+1.5, z0+2.3, GREEN, .5)
    for i in range(4): bx(u-w*.3+i*w*.18, u-w*.3+i*w*.18+w*.09, v+2.4, v+6, z0+h-.05, z0+h+.35, DARK)  # vents on its back

def lamp(u, v, z, far=False):  # a jointed desk lamp, its shade an enamelled dome
    cyl('metal', (u, v, z+.6), 2.8, 1.2, 8 if far else 14, .4, DARK)
    tube('metal', [(u, v, z+1), (u+1.6, v-.6, z+8), (u-1.4, v+2.4, z+13.4)], .55, 5 if far else 7, CHROME, n=2 if far else 4)
    with at(tr(u-2.6, v+3.6, z+12.6), rot('x', -.45), rot('y', .3)):
        lathe('smooth', [(3.6, -1.8), (3.4, .2), (2.4, 1.8), (.7, 2.4)], 10 if far else 16, (0, 0, 0), '#3f7a5a')
        with ext(e=.6): lathe('smooth', [(.3, -2.3), (1.6, -2), (2.2, -1.4)], 8, (0, 0, 0), '#ffd890')

def bottle(u, v, z, col=RED, far=False):
    lathe('smooth', [(1.3, 0), (1.45, .4), (1.45, 4), (.6, 5.6), (.55, 7)], 8 if far else 12, (u, v, z), col)
    cyl('metal', (u, v, z+7.3), .75, .6, 8, .1, CHROME)
    if not far: lathe('smooth', [(1.52, 1.6), (1.52, 3.2)], 12, (u, v, z), CREAM)

def paper(u, v, w, d, z, rz=0, lines=3):
    with at(tr(u, v, z), rot('z', rz)):
        box('parch', -w/2, w/2, -d/2, d/2, 0, .25, PAPER, 0, jit=.04)
        for i in range(lines): box('parch', -w*.36, w*(.1+.25*R.random()), -d*.3+i*d*.22, -d*.3+i*d*.22+.35, .25, .3, '#4a4430', 0)

def pedestal(a, b, T, v1=20.6, far=False, drawers=3):  # a desk's steel leg of drawers, their fronts south
    box('smooth', a, b, 3, v1, 1.4, T-1.4, STEEL, 0 if far else .6, jit=.02)
    bx(a+.8, b-.8, 4, v1-.8, 0, 1.4, BLK)
    h = (T-1.4-2.6)/drawers
    for k in range(drawers):
        z = 2.4+k*h
        box('smooth', a+1, b-1, v1-.2, v1+.8, z, z+h-.8, PALE, 0 if far else .3, jit=.02)
        if not far:
            m = (a+b)/2
            tube('metal', [(m-2.6, v1+.8, z+h-2.2), (m-2.2, v1+1.9, z+h-2.2), (m+2.2, v1+1.9, z+h-2.2), (m+2.6, v1+.8, z+h-2.2)], .35, 5, CHROME, smooth=False)
            bx(m-1.6, m+1.6, v1+.8, v1+1, z+1, z+2.4, CREAM)  # the card in its holder

def top(u0, u1, v0, v1, T, far=False):
    box('smooth', u0, u1, v0, v1, T-1.5, T, PALE, 0 if far else .55, jit=.01)
    bx(u0+.3, u1-.3, v1-.1, v1+.35, T-1.15, T-.45, CHROME, 'metal')

def desk(lectern=False, far=False):
    W = 44 if lectern else 64; T = 21
    top(.6, W-.6, 1.2, 22.8, T, far)
    pw = 11 if lectern else 15
    pedestal(2, 2+pw-(1 if lectern else 0), T, far=far); pedestal(W-pw-1, W-2, T, far=far, drawers=2)
    bx(2+pw-1, W-pw-1, 3.4, 4.4, 7, T-1.5, DARK)  # the modesty panel
    if not far:
        for i in range(5): bx(2+pw, W-pw-2, 4.4, 4.7, 8.6+i*2, 9.4+i*2, STEEL)
    tu = 14 if lectern else 22
    terminal(tu, 1.6, 19 if lectern else 21, 14.5, T, 0, far)
    keyboard(tu-7.5, tu+7.5, 13, 19.4, T, 6 if far else 11, 2 if far else 4)
    lamp(37 if lectern else 56, 9.5, T, far)
    if not lectern:
        bottle(41, 7, T, RED, far)
        box('smooth', 34.5, 40, 2.6, 6, T, T+6, '#6c7052', 0 if far else .5, jit=.02)  # a tray of holotapes
        for i in range(3): bx(35.2+i*1.6, 36.4+i*1.6, 3.2, 5.4, T+6, T+7.6, [BLK, YELLOW, BLK][i])
    paper(36 if lectern else 46, 17, 8, 10, T, .18, 0 if far else 4)
    if not far:
        paper(36.5 if lectern else 47, 16.4, 7.6, 9.6, T+.3, -.08)
        cyl('smooth', (7 if lectern else 8, 16, T+2), 1.9, 4, 12, .4, BLUE)
        ring('smooth', circle(5.2 if lectern else 6.2, T+2, 1.5, 8), circle(5.2 if lectern else 6.2, T+2, .8, 8), 15.6, 16.4, BLUE)
        cyl('smooth', (7 if lectern else 8, 16, T+3.95), 1.5, .2, 12, 0, '#2a1a10')
        tube('leather', [(tu+6, 3, 24), (tu+12, 2.2, 21.5), (tu+14, 1.4, 15), (tu+13, 3, 1)], .45, 5, BLK)

def console(far=False):  # 28 x 14 x 20: a robot's low station
    box('smooth', 1.5, 26.5, 2, 12, 1.2, 7.2, STEEL, 0 if far else .8, jit=.02)
    bx(3, 25, 3, 11, 0, 1.2, BLK); stripes(4, 24, 2, 4.4, 12.5) if not far else bx(4, 24, 12, 12.5, 2, 4.4, YELLOW)
    box('smooth', 6, 22, 3, 9.4, 7.2, 19, CREAM, 0 if far else 1, jit=.02)
    screen(8, 20, 9.6, 17.4, 10, 0, rim=.9, frame=DARK)
    for i in range(4):
        disc(4.2+(i % 2)*19.6, 11, 8.2+(i//2)*.1, .8, 1.4, [RED, YELLOW, GREEN, CHROME][i], 'smooth', 8) if i < 2 else None
    if not far:
        for i in range(6): bx(7+i*2.4, 8.6+i*2.4, 12, 12.6, 5.2, 6.4, [CHROME, CHROME, RED][i % 3])
        tube('metal', [(23, 4, 7), (25, 4, 13), (24.4, 6, 18)], .4, 5, CHROME); lit(23.6, 25.2, 5.4, 7, 17.8, 19.4, AMBER, .5, .6)

def roomcog(far=False):  # 32 x 10 x 24: a department's wall computer, a cog over its face
    box('smooth', 2, 30, 1, 8, 1.4, 21, STEEL, 0 if far else .8, jit=.02); bx(3.5, 28.5, 2, 7, 0, 1.4, BLK)
    box('smooth', 1.4, 30.6, 1, 8.6, 21, 22.4, PALE, 0 if far else .5)
    screen(5, 19, 8, 17.5, 8.8, 0, rim=1.1, frame=DARK)
    cog(25, 8, 15.6, 4.2, 8 if far else 10, 1.2)
    disc(25, 8.8, 15.6, 1.4, 1, DARK, n=8)
    stripes(3, 29, 2.2, 4.6, 8.6) if not far else bx(3, 29, 8, 8.6, 2.2, 4.6, YELLOW)
    for i in range(8 if far else 12):
        u = 4.6+(i % 4 if far else i % 6)*2.4; z = 5.4 if i < (4 if far else 6) else 6.8
        bx(u, u+1.4, 8, 8.7, z, z+.8, [CREAM, CREAM, RED, AMBER][i % 4])
    for i in range(3): disc(22.4+i*2.6, 8.5, 6.8, 1, 1, CHROME, n=8)

def lord_desk(far=False):  # 88 x 26 x 22, top 17.5: the Overseer's, a curved steel front with his number
    T = 17.5
    top(1, 87, 1, 25, T, far)
    for a, b in ((3, 24), (64, 85)): pedestal(a, b, T, 22.6, far)
    box('smooth', 24, 64, 20.4, 22.4, 1.4, T-1.5, BLUE, 0 if far else .6, jit=.02); bx(26, 62, 20.8, 21.8, 0, 1.4, BLK)
    bx(24, 64, 22.3, 22.8, 12.6, 13.6, YELLOW); bx(24, 64, 22.3, 22.8, 3.2, 4.2, YELLOW)
    cog(44, 22.5, 8.4, 5.6, 8 if far else 12, 1.2)
    numerals('111', 44, 22.7, 8.4, 3.2)
    if not far:
        rivets([(u, z) for u in (28, 34, 54, 60) for z in (6, 10.8)], 22.5)
        for a, b in ((3, 24), (64, 85)): bx(a, b, 22.4, 22.7, 1.4, 2.2, CHROME, 'metal')
    # a low console let into the top: its green tube tilted to the chair, its keys
    bx(63, 83, 3, 12, T, T+1.2, CREAM, 'smooth', .4)
    with at(tr(73, 10.4, T+1.5), rot('x', -.95)):
        screen(-8.4, 3.6, .3, 4.6, 0, 0, rim=.8, frame=DARK)
        for i in range(3): disc(6.4, .2, .8+i*1.5, .62, .8, CHROME, n=8, b=.1)
    keyboard(65, 81, 14.6, 20.6, T, 6 if far else 10, 2 if far else 4)
    # a low banker's lamp
    bx(9, 17, 8, 11, T, T+.8, DARK, 'metal'); cyl('metal', (13, 9.5, T+2), .5, 3, 6, .1, CHROME)
    lathe('smooth', [(1.7, -4.6), (1.9, -4), (1.9, 4), (1.7, 4.6)], 8 if far else 14, (13, 10, T+2.6), '#3f7a5a', 'u')
    with ext(e=.6): bx(9.6, 16.4, 11.4, 12.2, T+1, T+1.8, '#ffd890')
    # a blotter, the forms, the stamp, the microphone
    bx(32, 56, 8, 21, T, T+.3, '#2c4a36', 'leather'); paper(39, 15, 9, 11, T+.3, .06, 0 if far else 5); paper(50, 14, 9, 11, T+.3, -.12, 0 if far else 4)
    if far: return
    cyl('metal', (27, 17, T+.5), 2.4, 1, 10, .3, DARK); tube('metal', [(27, 17, T+1), (27, 16, T+2.6)], .45, 6, CHROME, smooth=False)
    cyl('metal', (27, 16, T+3.1), 1.3, 2.4, 8 if far else 12, .5, CHROME, 'v')
    cyl('wood', (59, 19, T+2.6), 1, 2.2, 8, .4, BROWN); cyl('metal', (59, 19, T+.9), 1.9, 1.8, 10, .3, DARK)
    cyl('smooth', (22, 7, T+1.6), 1.9, 3.2, 12, .4, BLUE); cyl('smooth', (22, 7, T+3.25), 1.5, .2, 12, 0, '#2a1a10')

def throne(far=False):  # 36 x 24 x 40 in u 2..38, seat z 12: a tufted office chair, high in the back
    b = 0 if far else 1.4
    for k in range(5):
        a = math.pi/2 + 2*math.pi*k/5; x, y = 20+11*math.cos(a), 12+9*math.sin(a)
        tube('metal', [(20, 12, 4), (x, y, 2.2)], 1.1, 5 if far else 7, CHROME, smooth=False)
        cyl('smooth', (x, y, 1.3), 1.3, 1.8, 6 if far else 10, .4, BLK, 'u')
    cyl('metal', (20, 12, 6), 2.2, 5, 8 if far else 12, .5, DARK)
    box('leather', 9, 31, 4.6, 21, 8, 12, LEATHER, b, seg=1 if far else 3, jit=.02)
    box('leather', 8, 32, 1.6, 6.6, 11, 39, LEATHER, b, seg=1 if far else 3, jit=.02)
    for s in (-1, 1):
        u = 20+s*13.4
        box('leather', u-2, u+2, 4, 18, 17.4, 20.4, LEATHER, 0 if far else 1.2, seg=2)
        tube('metal', [(20+s*10, 8, 10), (u, 15, 11), (u, 16, 17.6)], 1, 5 if far else 8, CHROME, n=2 if far else 4)
    for u in (10.5, 29.5): tube('leather', [(u, 7, 13), (u, 7, 36.5)], .5, 5, '#3a2416', smooth=False)
    if not far:
        for z in (19, 26, 33):
            for u in (17.5, 22.5) if z == 26 else (15, 20, 25): lathe('metal', [(.75, -.1), (.55, .35), (.2, .5)], 7, (u, 6.6, z), AMBER, 'v')
    cog(20, .6, 31, 4.6, 8 if far else 10, 1, YELLOW)

PIECES = {'desk': (desk, 3600, 1100), 'lectern': (lambda: desk(True), 3300, 900), 'console': (console, 1500, 350), 'roomcog': (roomcog, 1900, 900),
          'LORD_DESK': (lord_desk, 5200, 2000), 'THRONE': (throne, 3200, 1100)}
FARS = {'desk': lambda: desk(far=True), 'lectern': lambda: desk(True, True), 'console': lambda: console(True), 'roomcog': lambda: roomcog(True),
        'LORD_DESK': lambda: lord_desk(True), 'THRONE': lambda: throne(True)}
