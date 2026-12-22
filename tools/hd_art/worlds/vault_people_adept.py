# The adept: a hovering helper of our own design: a squat riveted boiler with one wide lens and two stalked eyes,
# three jointed arms (a claw, a stylus, a lamp), a thruster under it. Rank 2: side tanks; rank 3: a crown and aerial.
from vault_kit import *

def joint(p, r=.95): sdf('metal', lambda X: ell(X, (p[0], -p[1], p[2]), (r, r, r)), (p[0]-r-.3, -p[1]-r-.3, p[2]-r-.3), (p[0]+r+.3, -p[1]+r+.3, p[2]+r+.3), .22, CHROME, ratio=.16)

def limb(a, b, c):
    for p, q in ((a, b), (b, c)):
        tube('metal', [p, q], .48, 8, DARK, smooth=False)
        m = [tuple(np.array(p)*(1-t)+np.array(q)*t) for t in (.28, .72)]
        tube('metal', m, .68, 8, STEEL, smooth=False)
    for p in (a, b, c): joint(p, .85)

def adept():
    with ext(tint=2/4):  # the upper dome and the lower bowl
        lathe('smooth', [(6.3, 21.4), (6.2, 23.4), (5.2, 25.6), (3.2, 27.1), (.2, 27.6)], 24, (0, 0, 0), '#ffffff', jit=.04)
        lathe('smooth', [(.2, 14.6), (3.0, 15.2), (5.2, 16.8), (6.3, 19.6)], 24, (0, 0, 0), '#d8d8d8', jit=.04)
    lathe('metal', [(6.2, 19.4), (6.75, 19.8), (6.75, 21.2), (6.2, 21.6)], 28, (0, 0, 0), CHROME)
    with ext(tint=3/4): lathe('smooth', [(5.55, 24.9), (5.75, 25.0), (5.15, 25.95), (4.95, 25.85)], 24, (0, 0, 0), '#ffffff')
    for k in range(14):
        a = 2*math.pi*(k+.5)/14; lathe('metal', [(.34, 0), (.26, .2), (.05, .3)], 6, (6.7*math.cos(a), 6.7*math.sin(a), 20.4), DARK)
    # the great lens, south
    cyl('metal', (0, 5.9, 22.9), 2.45, 1.7, 20, .35, DARK, 'v')
    ring('metal', circle(0, 22.9, 2.5, 18), circle(0, 22.9, 1.75, 18), 6.6, 7.25, CHROME)
    with ext(e=.55): disc(0, 6.85, 22.9, 1.7, .25, '#7ac8ff', 'smooth', 18, .05)
    disc(0, 7.05, 22.9, .7, .2, '#0c1a2a', 'smooth', 12, .03)
    for k in range(3): bx(-2.2, 2.2, 5.9, 6.6, 16.6+k*.8, 17.0+k*.8, DARK, 'metal', .1)  # its voice's louvres
    for s, z in ((-1, 32.6), (1, 31.0)):  # two stalked eyes
        tube('metal', [(s*2.4, .4, 26.6), (s*3.9, .2, 29.4), (s*3.6, 1.2, z)], .4, 7, DARK, 5, rib=0)
        joint((s*3.9, .2, 29.4), .6)
        cyl('metal', (s*3.6, 1.7, z+.2), 1.15, 1.9, 14, .3, STEEL, 'v')
        with ext(e=.55): disc(s*3.6, 2.75, z+.2, .75, .22, AMBER, 'smooth', 14, .05)
    # three arms: a claw on the left, a stylus on the right, a lamp behind
    a, b, c = (-6.3, 1, 20.4), (-10.0, 2.4, 16.6), (-9.0, 6.0, 13.6); limb(a, b, c)
    for s in (-1, 1): tube('metal', [c, (c[0]+s*1.3, c[1]+1.2, c[2]-.8), (c[0]+s*.35, c[1]+2.0, c[2]-2.3)], .3, 6, CHROME, 5)
    a, b, c = (6.3, 1, 20.4), (10.0, 2.0, 17.4), (8.4, 6.4, 16.0); limb(a, b, c)
    tube('metal', [c, (7.6, 8.4, 14.8)], .34, 6, CHROME, smooth=False); tube('metal', [(7.6, 8.4, 14.8), (7.3, 9.1, 14.3)], .14, 5, BLK, smooth=False)
    a, b, c = (0, -6.3, 20.4), (.5, -10.0, 17.0), (1.0, -9.0, 12.0); limb(a, b, c)
    lathe('metal', [(.4, 11.6), (1.5, 10.4), (1.55, 9.8)], 12, (1.0, -9.0, 0), OLIVE)
    with ext(e=.55): lathe('smooth', [(.1, 9.4), (1.1, 9.85)], 12, (1.0, -9.0, 0), '#ffe2a0')
    # the thruster and its flame
    lathe('metal', [(1.7, 11.6), (2.9, 11.9), (2.3, 13.4), (2.8, 14.2), (2.2, 15.2)], 18, (0, 0, 0), DARK)
    for k in range(4):
        x, y = math.cos(k*math.pi/2+.8), math.sin(k*math.pi/2+.8); tube('metal', [(x*4.2, y*4.2, 16), (x*4.6, y*4.6, 13.6), (x*3.0, y*3.0, 12.4)], .3, 5, CHROME, 5)
    with ext(e=.63): lathe('smooth', [(.1, 6.6), (.9, 9.0), (1.7, 11.0), (1.4, 11.8)], 14, (0, 0, 0), '#7ac8ff')
    with ext(rank=2):
        for s in (-1, 1):
            with ext(tint=3/4): cyl('smooth', (s*4.3, -5.4, 22.4), 1.35, 5.4, 14, .6, '#ffffff')
            for z in (20.9, 23.9): cyl('metal', (s*4.3, -5.4, z), 1.5, .55, 14, .1, CHROME)
    with ext(rank=3):
        with ext(tint=1/4): lathe('smooth', [(3.3, 27.0), (3.5, 27.8), (2.6, 28.5), (2.4, 27.5)], 24, (0, 0, 0), '#ffffff')
        for k in range(8):
            a = 2*math.pi*k/8; tube('metal', [(3.2*math.cos(a), 3.2*math.sin(a), 27.8), (3.6*math.cos(a), 3.6*math.sin(a), 29.3)], .26, 5, CHROME, smooth=False)
        tube('metal', [(0, -.6, 27.5), (0, -1.2, 35.4)], .26, 6, CHROME, smooth=False)
        with ext(e=.55): joint((0, -1.2, 35.6), .65)
