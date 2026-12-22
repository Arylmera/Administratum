# Vault 111's clutter: holotapes, manuals, bottle crate, lantern, barrel fire, soda machine, canteen, and the rocks outside.
from vault_kit import *
from vault_desk import bottle, paper
from vault_shelves import can

def tape(u, v, z, rz, col, far=False):  # a holotape: its shell, its label, its two spools
    with at(tr(u, v, z), rot('z', rz)):
        box('smooth', -3.4, 3.4, -2.3, 2.3, 0, 1.6, col, 0 if far else .35, jit=.04)
        bx(-2.6, 2.6, -1.8, .2, 1.6, 1.8, CREAM)
        if not far:
            for s in (-1.4, 1.4): bx(s-.6, s+.6, .6, 1.8, 1.55, 1.85, CHROME)

def scroll_pile(far=False):  # 36 x 10 x 14: a heap of holotapes
    R.seed(5)
    for layer, n in enumerate((6, 4, 3, 2, 1)):
        for i in range(n):
            tape(18+(i-(n-1)/2)*5.6+R.uniform(-.8, .8), 5+R.uniform(-.8, .8), layer*1.65, R.uniform(-.35, .35), [BLK, '#39424c', OLIVE, YELLOW, NAVY][R.randrange(5)], far)

def book(u, v, z, w, d, h, col, rz=0, far=False):  # a manual: its covers, its pages, a plate on top
    with at(tr(u, v, z), rot('z', rz)):
        box('leather', -w/2, w/2, -d/2, d/2, 0, h, col, 0 if far else .3, jit=.04)
        bx(-w/2+.5, w/2-.5, d/2-.05, d/2+.25, .5, h-.5, PAPER, 'parch')
        bx(-w*.28, w*.28, -d*.18, d*.12, h, h+.15, CREAM, 'parch')

def paper_stack(far=False):  # 16 x 14 x 24: manuals and forms piled high
    R.seed(3); z = 0; k = 0
    while z < 19.5:
        h = R.uniform(2, 3.4); book(8+R.uniform(-.7, .7), 7+R.uniform(-.6, .6), z, R.uniform(11, 13), R.uniform(9, 10.6), h, [BLUE, YELLOW, OLIVE, NAVY, RED][k % 5], R.uniform(-.16, .16), far); z += h; k += 1
    paper(8, 7, 8, 10, z, .2, 0 if far else 4)

def books(far=False):  # 20 x 14 x 18
    R.seed(9); z = 0
    for k, c in enumerate((RED, BLUE, OLIVE)):
        book(9+R.uniform(-1, 1), 7, z, 14-k, 9.6-k*.4, 2.8, c, R.uniform(-.2, .2), far); z += 2.8
    tape(9, 7, z, .4, BLK, far)
    book(17.4, 7, 0, 2.6, 9, 11, NAVY, 0, far)

def loose_a(far=False):  # 10 x 20 x 1: a form and a holotape on the floor
    paper(5, 7, 7, 10, 0, .25, 0 if far else 3)
    with at(tr(5, 15.4, 0), sc(.95, .95, .5)): tape(0, 0, 0, -.5, OLIVE, True)

def loose_b(far=False):  # 8 x 25: a bottle cap and a form
    paper(4, 17, 5.6, 8.4, 0, -.2, 0 if far else 3)
    for u, v in ((3, 5), (5.4, 8.4)):
        if far: bx(u-1, u+1, v-1, v+1, .05, .75, RED, 'metal')
        else: cyl('metal', (u, v, .4), 1.1, .7, 12, 0, RED)

def crate(far=False):  # 28 x 24 x 24: a yellow bottle crate, its slats, its bottles
    R.seed(4); b = 0 if far else .5
    bx(3, 25, 3, 21, 0, 1.4, YELLOW)
    for u in (3, 23.6):
        for v in (3, 19.6): box('smooth', u, u+1.4, v, v+1.4, 0, 11.4, YELLOW, 0, jit=.03)
    for z in (3, 9):
        for v in (3, 20): box('smooth', 3, 25, v, v+1, z, z+2.4, YELLOW, b, jit=.03)
        for u in (3, 24): box('smooth', u, u+1, 4, 20, z, z+2.4, YELLOW, b, jit=.03)
    for i in range(4):
        for j in range(3):
            if (far and (j < 2 and 0 < i < 3)) or (i, j) == (2, 1): continue
            c = RED if R.random() < .8 else BLUE
            if far: lathe('smooth', [(2, 0), (2, 6), (.8, 10.4)], 5, (6.8+i*4.8, 6.6+j*5.4, 1.4), c); continue
            lathe('smooth', [(2, 0), (2, 6), (.85, 8.4), (.8, 10.4)], 5, (6.8+i*4.8, 6.6+j*5.4, 1.4), c)
            cyl('metal', (6.8+i*4.8, 6.6+j*5.4, 12.2), .9, .8, 6, 0, CHROME)

def candles(far=False):  # 24 x 24 x 18: a work lantern and two road flares on the floor
    b = 0 if far else .6
    box('smooth', 7, 17, 9, 19, 0, 3.4, RED, b)
    with ext(e=.6): cyl('smooth', (12, 14, 8), 3, 9, 8 if far else 14, .8, '#ffd890')
    for u, v in ((8.4, 10.4), (15.6, 10.4), (8.4, 17.6), (15.6, 17.6)): bx(u-.35, u+.35, v-.35, v+.35, 3.4, 13, DARK, 'metal')
    lathe('smooth', [(5, 12.6), (4.2, 14), (1.6, 15.2)], 8 if far else 14, (12, 14, 0), RED)
    tube('metal', [(9, 14, 14), (9.6, 14, 17.4), (12, 14, 17.8), (14.4, 14, 17.4), (15, 14, 14)], .35, 4 if far else 6, CHROME, n=2 if far else 4)
    for u, v, a in ((5, 5, .5), (19.6, 18, -1)):
        with at(tr(u, v, 1), rot('z', a)):
            cyl('smooth', (0, 0, 0), .9, 7, 6 if far else 8, 0, RED, 'u')
            with ext(e=.95): lathe('smooth', [(.55, 0), (.8, .8), (.1, 2.4)], 6, (3.6, 0, 0), '#ff8a3a', 'u')

def brazier(far=False):  # u 2..16, 14 x 26: a fire in a ribbed drum
    n = 9 if far else 15
    lathe('smooth', [(5.6, 0), (6, .6), (6, 15), (5.3, 15.2), (5.2, 13)], n, (9, 7, 0), '#a86a42')
    for z in () if far else (.9, 7.6, 14.6): lathe('metal', [(6.05, -.5), (6.45, 0), (6.05, .5)], n, (9, 7, z), '#c89a6a')
    lathe('smooth', [(5.2, 12.8), (.2, 13.6)], n, (9, 7, 0), '#3a1c10')
    R.seed(8)
    for k in range(4 if far else 7):
        a = k*2.4; r = 3.4*math.sqrt((k+.5)/8); h = 5+R.random()*5-r
        with ext(e=1): lathe('smooth', [(1.5, 0), (1.9, h*.3), (.9, h*.65), (.08, h)], 5 if far else 6, (9+r*math.cos(a), 7+r*math.sin(a), 13.2), '#e8501a' if k % 3 else '#ff9a20')
    if not far:
        for k in range(4):
            with at(tr(9, 7, 14+k*.15), rot('z', k*.8)): box('wood', -5, 5, -.6, .6, 0, 1.1, BROWN, 0)

def recaff(far=False):  # 32 x 16 x 36: a red soda machine, rounded at the crown
    b = 0 if far else 2
    box('smooth', 3, 29, 1, 13, 1.6, 35.6, RED, b, seg=1 if far else 2, jit=.01)
    bx(4.4, 27.6, 3, 12, 0, 1.6, BLK)
    bx(5, 20, 13, 13.5, 10, 28, '#f4ecc8' if far else BLK)
    if not far:
        ring('metal', rect(4.4, 20.6, 9.4, 28.6), rect(5.6, 19.4, 10.6, 27.4), 12.8, 14.4, CHROME)
        with ext(e=.35): bx(5.6, 19.4, 13.5, 13.7, 10.6, 27.4, '#ffe8b0')
        for z in (11, 16.6, 22.2):
            bx(5.6, 19.4, 13.7, 14.2, z-.5, z, CHROME, 'metal')
            for i in range(4): can(7.4+i*3.4, 14, z, .9, 3.8, [RED, BLUE, RED, OLIVE][i], True)
    box('smooth', 5, 27, 12.6, 14.2, 29.6, 34, CREAM, 0 if far else .6)
    if not far:
        for i in range(3): disc(10+i*6, 14.3, 31.8, 1.4, .5, [RED, BLUE, RED][i], 'smooth', 10, 0)
    bx(21.4, 27.6, 13, 13.8, 12, 27, CHROME, 'metal'); bx(23, 26, 13.8, 14.2, 23, 25, BLK)
    for k in range(3): disc(24.5, 14, 14.8+k*2.6, .9, .9, CREAM, 'smooth', 8, 0)
    bx(7, 18, 13, 14.2, 4, 8, CHROME, 'metal'); bx(8, 17, 14.2, 14.4, 4.8, 7.2, BLK)

def legs(us, vs, h, far=False):
    for u in us:
        for v in vs: tube('metal', [(u, v, 0), (u, v, h)], .8, 4 if far else 8, CHROME, smooth=False)

def bench(far=False):  # 92 x 9 x 9: blue vinyl on steel
    legs((5, 46, 87), (2.4, 6.6), 6, far)
    bx(2, 90, 1.6, 7.4, 5, 6, DARK, 'metal')
    box('leather', 1, 91, .8, 8.2, 6, 8.8, BLUE, 0 if far else 1, seg=1, jit=.02)

def table(far=False):  # 92 x 22 x 21: the canteen's steel table, its trays
    box('smooth', 1, 91, 1, 21, 14.6, 16.2, PALE, 0 if far else .6, jit=.01)
    bx(1.6, 90.4, 1.6, 20.4, 13.6, 14.6, DARK, 'metal'); legs((6, 86), (4, 18), 14, True)
    R.seed(12)
    for k, u in enumerate((14, 38, 62, 80)):
        v = 8 if k % 2 else 13
        box('metal', u-7, u+7, v-5, v+5, 16.2, 16.9, CHROME, 0 if far else .3)
        if far: continue
        lathe('smooth', [(2, 0), (3.1, 1.8), (1.8, .8)], 7, (u-3, v, 16.9), CREAM)
        if not far:
            cyl('smooth', (u-3, v, 18), 2, .5, 6, 0, [OLIVE, BROWN, '#a86a2a'][k % 3]); bx(u+1, u+5, v-2.6, v+2.6, 16.9, 17.9, ['#a86a2a', OLIVE][k % 2], 'cloth', .4)
        lathe('smooth', [(.9, 0), (.9, 2.6), (.35, 3.6), (.35, 4.3)], 5, (u+9 if k < 3 else u+8.4, v-3, 16.2), RED)

def seal(far=False):  # 1..11 x 3 x 20: a commit's trophy: a blue enamel rosette, its cog, on a little stand
    bx(2, 10, .2, 2.8, 0, 1.6, BROWN, 'wood'); bx(5.4, 6.6, .8, 2, 1.6, 9, CHROME, 'metal')
    for u, a in ((3.6, -1), (8.4, 1)): prism('cloth', [(u-1.1, 5), (u+1.1, 5), (u+1.1-a*.8, 12), (u-1.1-a*.8, 12)], .9, 1.5, 0, RED)
    disc(6, 1.8, 14.4, 4.6, 1, BLUE, 'smooth', 6 if far else 10, 0)
    if not far: cog(6, 2.3, 14.4, 3.6, 6, .7, YELLOW)

def tower(k, far=False):  # rock pillars of the cavern round the shelter, at a fifth of their size
    with at(sc(.2)):
        R.seed(40+k)
        def rock(cu, cv, r, h, n):
            rings = []; V = []; F = []; UV = []; m = 5 if far else 8
            for j in range(m):
                t = j/(m-1); q = r*(1.25-.55*t)*(1+R.uniform(-.14, .14)) if j < m-1 else r*.35
                z = h*t + (R.uniform(-.025, .025)*h if 0 < j < m-1 else 0)
                V += [(cu+q*(1+R.uniform(-.2, .2))*math.cos(2*math.pi*i/n), cv+q*(1+R.uniform(-.2, .2))*math.sin(2*math.pi*i/n), z) for i in range(n)]
            for j in range(m-1):
                for i in range(n): F.append((j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i))
            F.append(tuple((m-1)*n+i for i in range(n)))
            for f in F: UV += [((V[i][0]+V[i][1])*.004, V[i][2]*.004) for i in f]
            V, F, UV = fix(V, F, UV); add('stone', V, F, UV, ['#5e4f39', '#4a3e2f', '#6e5b40'][k], .06)
        n = 7 if far else 11
        h = (1100, 860, 960)[k]
        rock(0, 0, 130, h, n)
        rock(120*(1 if k % 2 else -1), 40, 80, h*.62, n-2)
        rock(-60*(1 if k % 2 else -1), 90, 60, h*.36, n-2)

PIECES = {'SCROLL_PILE': (scroll_pile, 1700, 420), 'PAPER_STACK': (paper_stack, 800, 340), 'BOOKS': (books, 600, 200), 'LOOSE_A': (loose_a, 120, 60),
          'LOOSE_B': (loose_b, 300, 250), 'CRATE': (crate, 2000, 700), 'CANDLES': (candles, 1100, 500), 'BRAZIER': (brazier, 1400, 800), 'RECAFF': (recaff, 1600, 500),
          'BENCH': (bench, 300, 150), 'TABLE': (table, 1600, 500), 'SEAL': (seal, 380, 340), 'TOWER_0': (lambda: tower(0), 700, 300), 'TOWER_1': (lambda: tower(1), 700, 300), 'TOWER_2': (lambda: tower(2), 700, 300)}
FARS = {n: (lambda f: lambda: f(True))(PIECES[n][0]) for n in ('SCROLL_PILE', 'PAPER_STACK', 'BOOKS', 'LOOSE_A', 'LOOSE_B', 'CRATE', 'CANDLES', 'BRAZIER', 'RECAFF', 'BENCH', 'TABLE', 'SEAL')}
FARS.update({f'TOWER_{k}': (lambda k: lambda: tower(k, True))(k) for k in range(3)})
