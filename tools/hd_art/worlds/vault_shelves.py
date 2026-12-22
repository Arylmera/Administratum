# Vault 111's stores and what hangs on its walls: shelves of rations and kits, the blue banners, the honours board.
from vault_kit import *

def can(u, v, z, r, h, col, far=False):
    if far: bx(u-r, u+r, v-r, v+r, z, z+h, col); return
    lathe('smooth', [(r, 0), (r, h)], 6, (u, v, z), col)
    lathe('smooth', [(r+.08, h*.3), (r+.08, h*.68)], 6, (u, v, z), CREAM)

def kit_box(u, v, z, w, h, col, far=False):  # a first aid or tool case, its handle and its mark
    box('smooth', u-w/2, u+w/2, v-3, v+2.6, z, z+h, col, 0, jit=.04)
    if far: return
    bx(u-w*.2, u+w*.2, v+2.6, v+2.9, z+h*.3, z+h*.7, CREAM)
    bx(u-w*.5-.1, u+w*.5+.1, v-3.1, v+2.7, z+h*.72, z+h*.8, DARK)

def rack(W, D, H, rows, far=False):  # an open steel rack: posts, shelves with a lip
    for u in (.4, W/2-.8, W-2) if W > 40 else (.4, W-2):
        bx(u, u+1.6, .4, 2, 0, H, DARK, 'metal'); bx(u, u+1.6, D-2, D-.4, 0, H, DARK, 'metal')
    bx(1, W-1, .3, .8, 3, H-1, '#66717e')
    for z in rows + [H-1]:
        box('smooth', 0, W, .2, D, z, z+1.1, STEEL, 0 if far else .3, jit=.02)
        if not far: bx(.2, W-.2, D, D+.3, z-.2, z+.6, YELLOW)

def shelf(b=False, far=False):
    R.seed(111+b); rows = [2, 15, 28]; rack(64, 9.4, 42, rows, far)
    for j, z in enumerate(rows):
        u = 3.6; z += 1.1
        while u < 55:
            k = R.randrange(3) if not b else (R.randrange(3)+j) % 3
            if k == 0:
                for i in range(R.randrange(2, 4)):
                    c = [RED, BLUE, OLIVE, BROWN, YELLOW][R.randrange(5)]
                    can(u+1.8, 6.2, z, 1.7, 4.4+1.6*(j % 2), c, far)
                    if R.random() < .4 and not far: can(u+1.8, 6.2, z+4.4+1.6*(j % 2), 1.6, 3, c)
                    u += 3.8
                    if u > 54: break
                u += 1
            else:
                w = R.uniform(8, 12) if k == 1 else R.uniform(6, 9); w = min(w, 58-u)
                if w < 4: break
                kit_box(u+w/2, 5.4, z, w, R.uniform(5, 9), [RED, OLIVE, CREAM, NAVY, BROWN][R.randrange(5)], far); u += w+1.2

def archive(far=False):  # 32 x 6 x 40: holotapes in their rows
    R.seed(7); rows = [2, 14.5, 27]; rack(32, 5.6, 40, rows, far)
    for z in rows:
        u = 3
        while u < 28:
            w = 2.2 if not far else 7; h = 8.4+R.random()*1.6; c = [BLK, '#39424c', OLIVE, BLK, YELLOW][R.randrange(5)]
            bx(u, u+w-.3, 1, 4.6, z+1.1, z+1.1+h, c)
            if not far: bx(u+.3, u+w-.6, 4.6, 4.85, z+3, z+7, CREAM)
            u += w+(R.random() < .12)*1.5

def cloth_sheet(u0, u1, z0, z1, v, col, nu, nz, amp=1.3, still=1.0, notch=0):  # a hung cloth, folds deeper as it falls
    V = []; F = []; UV = []
    for j in range(nz+1):
        t = j/nz; a = amp*min(1, t*2.4)*still
        for i in range(nu+1):
            s = i/nu; z = z1-(z1-z0)*t + (notch*(1-abs(2*s-1)) if j == nz else 0)
            V.append((u0+(u1-u0)*s, -(v+a*math.sin(s*math.pi*5+.6)*(.7+.3*math.sin(t*3))), z))
    for j in range(nz):
        for i in range(nu):
            k = j*(nu+1)+i; F.append((k, k+nu+1, k+nu+2, k+1)); UV += [(V[q][0]*TILE, V[q][2]*TILE) for q in F[-1]]
    add('cloth', V, F, UV, col, .02)

def hanging(b=False, far=False):  # 26 x 100: a blue banner on its rod, the yellow cog
    nu, nz = (10, 4) if far else (20, 9)
    tube('metal', [(1, 4, 98), (25, 4, 98)], .9, 5 if far else 8, CHROME, smooth=False)
    for u in (2.6, 23.4): box('metal', u-.8, u+.8, .2, 4.4, 96.6, 99.4, DARK, 0)
    low = 8 if not b else 22
    cloth_sheet(3, 23, low, 98, 4, BLUE, nu, nz, notch=7)
    # a flat stiffened panel carries the emblem, proud of the folds
    zc = 70
    box('cloth', 4, 22, 3.6, 5.8, zc-13, zc+13, NAVY, 0 if far else .5, jit=0)
    cog(13, 5.8, zc, 8.2, 8 if far else 12, .9, YELLOW, 'cloth', .6, .2)
    if b:
        for z in (48, 40, 32): bx(7, 19, 5.2, 5.8, z, z+3, YELLOW, 'cloth')
    else: numerals('111', 13, 5.9, zc, 5.4)
    for z in (zc-13, zc+12): bx(3.6, 22.4, 5.8, 6.3, z, z+1, YELLOW, 'cloth')

def banner(far=False):  # 24 x 30: a painted tin poster on its stand: a sun rising over the shelter's door
    for u in (4, 18.6): bx(u, u+1.4, 1, 2.4, 0, 8, DARK, 'metal'); bx(u-1, u+2.4, -1.4, 4.4, 0, .9, DARK, 'metal')
    box('smooth', 1, 23, .4, 2.6, 7, 29.4, YELLOW, 0 if far else .5, jit=.01)
    bx(2.2, 21.8, 2.6, 2.9, 8.2, 28.2, BLUE)
    prism('smooth', [(12+math.cos(math.pi*k/10)*5.6, 8.2+math.sin(math.pi*k/10)*5.6) for k in range(11)], 2.8, 3.3, 0, AMBER, .02)
    for k in range(5):
        a = math.pi*(k+.5)/5; c, s = math.cos(a), math.sin(a)
        prism('smooth', [(12+c*r-s*t, 8.2+s*r+c*t) for r, t in ((6.6, -.35), (10, -1), (10, 1), (6.6, .35))], 2.8, 3.2, 0, CREAM, .02)

def honours(far=False):  # 72 x 96: the board; its title bar and four fields left plain, the app writes on them
    box('smooth', 1, 71, .3, 3, 3, 93, BLUE, 0 if far else 1.2, jit=0)
    ring('metal', rect(1.6, 70.4, 3.6, 92.4), rect(4, 68, 6, 90), 2.6, 4.4, YELLOW)
    bx(6, 68, 3, 3.5, 77.6, 89, '#10203c')
    for k in range(4):
        z1 = 96-(11.5+8.5*k)*2; z0 = z1-14.6
        bx(18.4, 68, 3, 3.4, z0, z1, '#16305a')
        prism('metal', circle(11, (z0+z1)/2, 5, 8 if far else 12)[:-1], 2.8, 4, 0, [YELLOW, CHROME, '#c87a3a', CHROME][k])
        if not far:
            cog(11, 4, (z0+z1)/2, 3.4, 6, .7, DARK, 'metal', .5)
            bx(18.4, 68, 3.4, 3.8, z0-1.1, z0-.5, YELLOW, 'metal')
    if not far: rivets([(u, z) for u in (2.8, 69.2) for z in range(8, 92, 24)], 4.4, CHROME, .8)

def mailbox(far=False):  # 20 x 19 x 32: the forms' cabinet, its trays stepped, sheets in them
    box('smooth', 2, 18, 2, 14, 0, 15, STEEL, 0 if far else .8, jit=.02)
    bx(3.4, 16.6, 14, 14.5, 2, 12.6, PALE); bx(7, 13, 14.5, 15.3, 9.4, 10.6, CHROME, 'metal'); bx(7.4, 12.6, 14.5, 14.8, 5, 7.6, CREAM)
    for u in (2.6, 16.2): bx(u, u+1.2, 3, 4.4, 15, 31, DARK, 'metal')
    for k in range(3):
        z = 16.6+k*5.2
        bx(2.4, 17.6, 3, 15.6, z, z+.8, DARK, 'metal'); bx(2.4, 17.6, 15.6, 16.4, z, z+2, YELLOW)
        for u in (2.4, 16.8): bx(u, u+.8, 3, 15.6, z+.8, z+2, DARK, 'metal')
        for i in range(1 if far else 3):
            with at(tr(10+R.uniform(-.8, .8), 10+R.uniform(-.6, .6), z+.85+i*.32), rot('z', R.uniform(-.1, .1))): box('parch', -5.6, 5.6, -5, 5, 0, .28, PAPER, 0, jit=.06)

PIECES = {'SHELF': (shelf, 2100, 600), 'SHELF_B': (lambda: shelf(True), 2100, 600), 'SHELF_ARCHIVE': (archive, 1200, 300),
          'HANGING': (hanging, 1300, 500), 'HANGING_B': (lambda: hanging(True), 1300, 500), 'BANNER': (banner, 500, 250),
          'HONOURS': (honours, 1600, 400), 'MAILBOX': (mailbox, 700, 300)}
FARS = {'SHELF': lambda: shelf(far=True), 'SHELF_B': lambda: shelf(True, True), 'SHELF_ARCHIVE': lambda: archive(True),
        'HANGING': lambda: hanging(far=True), 'HANGING_B': lambda: hanging(True, True), 'BANNER': lambda: banner(True),
        'HONOURS': lambda: honours(True), 'MAILBOX': lambda: mailbox(True)}
