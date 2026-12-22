# The workstations: oak benches on turned legs, the black typewriter, the brass microscope, gas light.
from darwin_kit import *

def typewriter(c, v, z, s=1., lite=False):  # centred at u c, its front (keys) to the south; about 17 wide, 11 deep
    with at(tr(c, v, z), sc(s)):
        with at(rot('z', 0)):
            prism('smooth', [(-7.6, .4), (-7.6, 2.4), (7.6, 2.4), (7.6, .4)], -4.6, 1.6, .5, BLACK)
            for x in (-7, 7): box('smooth', x-.7, x+.7, -4.4, 5.6, 0, 1.4, BLACK, .3)  # the side cheeks and feet
            box('smooth', -6.4, 6.4, 1.4, 5.8, 0, .8, BLACK, .2); box('metal', -6.4, 6.4, 5.7, 6, .2, .7, BRASSD, 0)
            for r in range(3):  # three rows of round keys on their stems, stepped down to the front
                zz = 2.3-r*.55; vv = 2.3+r*1.25
                for k in range(9-(r == 1)):
                    x = -5.2+k*1.3+(.62 if r == 1 else 0)
                    if lite and k % 2: continue
                    lathe('smooth', [(.18, -1.), (.18, -.14), (.54, -.1), (.46, .16)], 6, (x, vv, zz), IVORY if not lite else IVORYD)
            box('smooth', -3.2, 3.2, 5.4, 6.1, .7, 1.1, BLACK, .15)  # the space bar
            lathe('smooth', [(4.4, 0), (4.6, .5), (3.6, .9)], 16, (0, -1.4, 2.3), IRON)  # the type basket
            for k in range(0, 13, 4 if lite else 1):
                a = math.radians(200+k*11.6)
                tube('metal', [(4*math.cos(a), -1.4-3*math.sin(a)*-1*.6-.2, 3.2), (.7*math.cos(a), -1.6, 3.4)], .1, 3, IRONL, smooth=False)
            for x in (-6.2, 6.2): box('smooth', x-.45, x+.45, -4.2, -2.4, 2.2, 5.4, BLACK, .25)
            cyl('smooth', (0, -3.4, 4.6), 1.25, 13.4, 12, .2, '#141214', 'u')  # the platen
            for s_ in (-1, 1): cyl('metal', (s_*7.3, -3.4, 4.6), .95, 1., 10, .15, BRASS, 'u'); cyl('metal', (s_*6.7, -3.4, 4.6), 1.45, .25, 10, .05, IRONL, 'u')
            tube('metal', [(-6.2, -3.6, 5.4), (-8, -3, 6), (-8.6, -1.6, 6.4)], .24, 5, IRONL); ball('smooth', -8.6, -1.6, 6.4, .55, IVORY, 8, 5)  # the return lever
            # the sheet: up behind the platen and curling back at its head
            path = [(-2.2, 4.4), (-3.2, 5.9), (-4.6, 5.6), (-4.9, 7.6), (-4.8, 10.4), (-5.2, 12.4), (-6, 13.2)]
            sweep('smooth', [(0, v_, z_) for v_, z_ in path], [(-.09, -4.6), (.09, -4.6), (.09, 4.6), (-.09, 4.6)], (1, 0, 0), IVORY)
            for k in range(4): box('smooth', -3.6, 3.6-Rn.random()*2.4, -4.82, -4.7, 7+k*1.05, 7.3+k*1.05, '#4a3c2c', 0)
            box('metal', -6, 6, -2.15, -1.95, 5.5, 5.75, BRASS, 0)  # the paper bail
            box('metal', -3, 3, 1.6, 1.75, .9, 1.9, BRASS, 0)  # its maker's plate, unmarked

def microscope(u, v, z):  # about 13 high
    for s in (-1, 1): tube('metal', [(u, v+1.6, z+.6), (u+s*1.8, v-.4, z+.6), (u+s*1.4, v-2, z+.6)], .6, 6, BRASSD, n=3)
    box('metal', u-.6, u+.6, v+.6, v+2, z, z+3.4, BRASS, .25)
    tube('metal', [(u, v+1.4, z+3), (u, v+2.2, z+6), (u, v+1.2, z+9)], .65, 6, BRASS, n=3)
    box('metal', u-2, u+2, v-2, v+1.4, z+3.8, z+4.5, BLACK, .2); box('smooth', u-.9, u+.9, v-1.3, v+.1, z+4.45, z+4.65, '#b8d8d0', 0)
    with at(tr(u, v-.5, z+5.6), rot('x', -.32)):
        lathe('metal', [(.35, -.3), (.6, 1), (1.05, 1.2), (1.05, 2), (.85, 2.2), (.85, 5.4), (1, 6), (.65, 6.2), (.65, 7.2), (.85, 7.4), (.85, 8), (.4, 8.2)], 8, (0, 0, 0), BRASS)
        cyl('smooth', (0, 0, 8.3), .5, .2, 10, 0, INK)
    for s in (-1, 1): cyl('metal', (u+s*1.15, v+1.9, z+6.4), .8, .7, 10, .1, BRASSD, 'u')
    with at(tr(u, v-.4, z+2), rot('x', .7)): cyl('metal', (0, 0, 0), 1.15, .35, 12, .08, BRASSD); cyl('smooth', (0, 0, .22), .9, .12, 12, 0, '#dce8ec')

def inkstand(u, v, z):
    box('wood', u-2.6, u+2.6, v-1.6, v+1.6, z, z+.8, WALD, .2)
    for x in (-1.3, 1.3): lathe('smooth', [(.9, 0), (1.05, .5), (.9, 1.5), (.45, 1.8)], 6, (u+x, v, z+.8), '#8ab0b0'); cyl('metal', (u+x, v, z+2.7), .5, .3, 8, .06, BRASS)
    tube('smooth', [(u+1.3, v, z+2.6), (u+2.6, v-.4, z+6), (u+4.4, v-.8, z+9)], .14, 4, IVORY, n=3)
    prism('cloth', [(u+2, z+4.6), (u+3, z+8.6), (u+4.4, z+9), (u+4.6, z+7.6), (u+3, z+5.2)], v-.7, v-.55, 0, '#d8d4c8')

def legs(W, T, v0=3, v1=20.4, r=2.):
    for u in (3, W-3):
        for v in (v0, v1):
            turned(u, v, 0, T-2, r, WAL)

def desk(lectern=False):
    W = 44 if lectern else 64; T = 21
    for a in range(3): box('wood', 0, W, .2+a*7.9+.03, .2+(a+1)*7.9-.03, T-1.5, T, (OAK, OAKL, OAK)[a], .4)
    box('wood', .9, W-.9, 1, 23, T-2.1, T-1.5, OAKD, .2)  # the moulding under the top
    box('wood', 1.6, W-1.6, 2, 22, T-6.4, T-2.1, OAK, .25)  # the frieze
    legs(W, T-4)
    for u in (3, W-3):
        for v in (3, 20.4): box('wood', u-1.9, u+1.9, v-1.9, v+1.9, T-6.8, T-2.2, OAK, .35)
        box('wood', u-.7, u+.7, 3, 20, 3.2, 5, OAKD, .25)
    box('wood', 3, W-3, 4, 7, 3.4, 4.8, OAK, .25)  # the back stretcher and shelf
    spans = [(5.2, 17.6), (W-17.6, W-5.2)] if not lectern else [(5.2, 14.6), (W-14.6, W-5.2)]
    for a, b in spans: drawer(a, b, T-5.9, T-2.6, 22, OAK)  # drawers to the sitter
    drawer(spans[0][1]+1.2, spans[1][0]-1.2, T-5.6, T-2.9, 22, OAKL, 2)
    for k in range(3):  # raised panels on the far face
        a = 5.4+k*(W-10.8)/3; b = 5.4+(k+1)*(W-10.8)/3-.8
        with at(tr(0, 4, 0), sc(1, -1, 1)): panel(a, b, T-6, T-2.6, 2.05, OAKL, WAL, .6, .7)
    # the books on the low shelf
    for k, (u, c) in enumerate(((9, RED), (10, BLUE), (W-12, GREEN))): tome(u, 5.6, 4.8+(1.6 if k == 1 else 0), 7.6-k*.8, 3.8, 1.6, .12-k*.14, c)
    c = 18 if lectern else 30
    box('leather', c-10, c+10, 6.6, 21.4, T, T+.25, GREEND, 0)  # the blotter it stands on
    typewriter(c, 12.4, T+.25, 1. if not lectern else .94)
    for k in range(3): sheet(c+13.2-k*.2, 17.4-k*.1, T+k*.14, 6, 8, -.18+k*.09, k == 2)
    gx = 35 if lectern else 52
    gaslamp(gx, 9, T, 8.6, .95)
    if lectern:
        jar(40.6, 17, T, 9, 2.3, '#9a8a50'); inkstand(5.6, 6, T)
    else:
        microscope(8, 9.6, T); jar(59, 13, T, 11, 2.7, '#7a9a60'); jar(55.6, 18.6, T, 7, 1.9, '#b08a5a', 1)
        tome(8.6, 19, T, 9, 6, 1.6, .14, BLUE); tome(8.8, 19.1, T+1.6, 7.6, 5.2, 1.3, -.12, REDD)
        inkstand(19, 4.4, T); roll(48, 19.6, T, 9, .9, .7); roll(58, 4.6, T, 8, .75, -.2, GREEN)
        flat('metal', 43, 19, T+.35, 1.6, .28, BRASS, 14, 5); tube('wood', [(44.2, 19.8, T+.4), (47, 22, T+.4)], .42, 5, WALD)  # a lens

def desk_far(lectern=False):
    W = 44 if lectern else 64; T = 21; c = 18 if lectern else 30
    box('wood', 0, W, .2, 23.8, T-1.6, T, OAK, .4); box('wood', 1.6, W-1.6, 2, 22, T-6.4, T-1.6, OAK, 0)
    for u in (3, W-3):
        for v in (3, 20.4): box('wood', u-1.4, u+1.4, v-1.4, v+1.4, 0, T-6.4, WAL, 0)
    box('smooth', c-8, c+8, 8, 18, T, T+2.8, BLACK, 0); box('smooth', c-7, c+7, 8, 10.4, T+2.8, T+5.6, BLACK, 0)
    box('smooth', c-4.6, c+4.6, 7.2, 7.6, T+5, T+13, IVORY, 0)
    gx = 35 if lectern else 52; box('metal', gx-.7, gx+.7, 8.3, 9.7, T, T+9, BRASS, 0)
    with ext(e=.5): box('smooth', gx-1.8, gx+1.8, 7.4, 10.6, T+9, T+11.6, '#f4d8a0', 0)
    if not lectern:
        box('metal', 6.6, 9.4, 8, 11, T, T+13, BRASS, 0); box('smooth', 56.6, 61.4, 11, 15, T, T+10, '#7a9a60', 0)

def console():  # a capuchin's small bench: a field press of drawers with a little machine, 28 x 14 x 20
    T = 10.4
    box('wood', 0, 28, .2, 13.8, T-1.2, T, OAK, .35)
    for u in (2, 26):
        for v in (2.2, 11.8): turned(u, v, 0, T-1.2, 1.3, WAL, 8)
    box('wood', 2.6, 25.4, 2.4, 11.4, 4.6, T-1.2, OAKD, .25)
    for a, b in ((3, 10.4), (11, 17), (17.6, 25)): drawer(a, b, 5.2, 8.6, 11.4)
    typewriter(9.6, 7.4, T, .56, True)
    gaslamp(20, 9, T, 4.6, .62)
    jar(24.8, 5, T, 6.4, 1.8, '#8aa070'); tome(17.4, 4.4, T, 5.6, 4, 1.2, .2, RED); roll(16, 11.6, T, 6, .7, .1)

def roomcog():  # a department's: a specimen cabinet with a brass dial and a chalk slate, 32 x 10 x 24
    box('wood', 0, 32, .2, 9.6, 0, 1.6, WALD, .4); box('wood', .8, 31.2, .4, 8.6, 1.6, 14, WAL, .3)
    box('wood', 0, 32, .2, 9.8, 14, 15.4, WALL, .45)
    for k in range(2):
        for r in range(3):
            a = 1.8+k*7.4; drawer(a, a+6.8, 2.4+r*3.8, 5.6+r*3.8, 8.6, WAL, 1)
    panel(17, 30.2, 2.4, 13, 8.6, WALD)
    disc('metal', 23.6, 9, 7.8, 3.6, .6, BRASS, 20); disc('smooth', 23.6, 9.5, 7.8, 3, .3, IVORY, 20)
    for k in range(10):
        a = math.radians(30+k*26.7); box('smooth', 23.6+2.4*math.cos(a)-.14, 23.6+2.4*math.cos(a)+.14, 9.8, 9.95, 7.8+2.4*math.sin(a)-.14, 7.8+2.4*math.sin(a)+.14, INK, 0)
    tube('metal', [(23.6, 10, 7.8), (25.2, 10, 9.6)], .18, 4, RED, smooth=False); ball('metal', 23.6, 10, 7.8, .45, BRASSD, 8, 4)
    box('wood', 9, 23, 2, 3.2, 15.4, 24, WALL, .3); box('smooth', 10, 22, 3.15, 3.35, 16.4, 23, CHALKG, 0)
    for k in range(4): box('smooth', 11, 17+Rn.random()*4, 3.3, 3.45, 21.6-k*1.4, 21.9-k*1.4, '#d8d8c8', 0)
    jar(4.4, 4.6, 15.4, 7.6, 2.2, '#b08a5a'); gaslamp(16, 7, 15.4, 2.6, .55); jar(28, 4.6, 15.4, 6, 2, '#8aa070', 1)

MODELS = {'desk': (desk, (6300, 400)), 'lectern': (lambda: desk(True), (4200, 360)), 'console': (console, (2200, 240)), 'roomcog': (roomcog, (1500, 240))}
FAR = {'desk': desk_far, 'lectern': lambda: desk_far(True)}
