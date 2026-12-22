# The walls: sash windows with white glazing bars, walnut pilasters, the panelled double door and its fanlight.
import numpy as np
from darwin_kit import *
from darwin_hung import HUNG, HUNG_FAR

WHITE, WHITED = '#d8d2c0', '#aaa490'

def sash():  # the pane is the app's: u 4..32, z 14..84 at v .9
    for u in (13.33, 22.67): box('wood', u-.45, u+.45, 1, 1.9, 14, 84, WHITE, .2)
    for z in (31.5, 66.5): box('wood', 4.6, 31.4, 1, 1.8, z-.45, z+.45, WHITE, .2)
    for u0, u1 in ((3.4, 5.6), (30.4, 32.6)): box('wood', u0, u1, .9, 2.4, 13.6, 84.4, WHITE, .35)
    box('wood', 5.4, 30.6, .9, 2.4, 13.4, 16.6, WHITE, .35); box('wood', 5.4, 30.6, .9, 2.4, 81.8, 84.6, WHITE, .35)
    box('wood', 5, 31, 1, 2.9, 47.6, 50.6, WHITE, .4)  # the meeting rails
    for u in (14, 22): lathe('metal', [(.9, 0), (1, .3), (.35, .5), (.6, 1.1)], 7, (u, 2.8, 49.1), BRASS, ax='v')

def garden(far=False):  # what the sash looks out on, laid on the pane: a lawn, a hedge, the old oak
    def blob(u, z, rx, rz, v, col, n=9):
        prism('cloth', [(u+rx*math.cos(2*math.pi*i/n)*(1+.18*(i % 2)), z+rz*math.sin(2*math.pi*i/n)*(1+.18*(i % 2))) for i in range(n)], v, v+.04, 0, col, .05)
    prism('cloth', [(4.4, 14), (31.6, 14), (31.6, 30), (24, 33), (13, 29), (4.4, 32)], .91, .93, 0, '#5a7a3a')
    for u, z, rx in ((7.4, 33, 4), (27.6, 34, 4.4), (22.6, 32, 3.4)): blob(u, z, rx-1, 3.4, .94 if far else .94+rx*.002, '#3e5a2e', 7)
    prism('wood', [(10, 27), (15.6, 27), (14, 31), (14.4, 44), (19, 54), (17.4, 55), (13.4, 48), (11.6, 57), (10.2, 56), (11.6, 44), (11.4, 31)], .95, .975, 0, '#4a3420')
    for k, (u, z, rx, rz) in enumerate(((10, 60, 5.4, 6.4), (18.6, 58, 6.6, 6), (14, 69, 8, 7), (22.6, 66, 6, 6.4), (26, 57, 4.6, 4.4))):
        blob(u, z, rx, rz, .98+k*.006, ('#3a5428', '#4e6a34', '#456030')[k % 3])

def window():
    sash(); garden()
    for a, b in ((0, 3.6), (32.4, 36)):
        box('wood', a, b, 0, 3, 11, 86, WAL, .5); box('wood', a+1, b-1, 2.8, 3.5, 16, 80, WALL, .3)
        box('wood', a, b, 0, 3.8, 11, 16, WALD, .4); box('wood', a, b, 0, 3.8, 81, 86.4, WALD, .4)
    box('wood', 0, 36, 0, 3.2, 84.4, 89, WAL, .5); box('wood', 0, 36, 0, 5, 89, 92, WALL, .8)
    box('wood', 0, 36, 0, 6.4, 10.6, 13.8, WALL, .9); box('wood', 3, 33, 0, 3, 4, 10.6, WAL, .4); panel(5, 31, 4.8, 9.8, 3, WALD)
    # the sill's fern and a tall flask
    lathe('stone', [(1.6, 0), (2.3, 2.8), (2.5, 3.4), (2, 3.4)], 9, (9, 4, 13.8), '#a0583a')
    for k in range(9):
        a = k*.7+.3; l = 4.6+(k % 3)
        dx, dv = math.cos(a)*l, abs(math.sin(a))*1.6
        tube('cloth', [(9, 4, 17), (9+dx*.5, 4+dv*.5, 20+(k % 4)), (9+dx, 4+dv, 18.6-(k % 2)*2)], .34, 3, '#4a6a36', n=3)
    jar(28, 4, 13.8, 7.4, 1.8, '#9a9a60', 1)

def window_far():
    garden(True)
    for u in (13.33, 22.67): box('wood', u-.5, u+.5, 1, 1.9, 14, 84, WHITE, 0)
    for z in (31.5, 49, 66.5): box('wood', 4, 32, 1, 1.8, z-.6, z+.6, WHITE, 0)
    for u0, u1 in ((0, 5.4), (30.6, 36)): box('wood', u0, u1, 0, 3, 11, 86, WAL, 0)
    box('wood', 0, 36, 0, 4, 84, 92, WALL, 0); box('wood', 0, 36, 0, 6.4, 10.6, 14.4, WALL, 0); box('wood', 3, 33, 0, 3, 4, 10.6, WAL, 0)

def pilaster():  # 14 x 8 x 124: fluted walnut, a brass collar under the pipe
    box('wood', 0, 14, 0, 7.6, 0, 6, WALD, .7); box('wood', .8, 13.2, 0, 6.8, 6, 34, WAL, .5); panel(2.2, 11.8, 9, 31, 6.8, WAL)
    box('wood', 0, 14, 0, 8, 34, 37.4, WALL, .8)
    box('wood', 1.8, 12.2, 0, 5, 37.4, 108, WAL, .5)
    for u in (4, 7, 10): tube('wood', [(u, 5, 42), (u, 5, 103)], .75, 5, WALL, smooth=False)
    box('wood', 1, 13, 0, 6.4, 106, 110, WALL, .7); box('wood', 2, 12, 0, 5.6, 110, 117, WAL, .5)
    disc('metal', 7, 5.5, 113.4, 2.6, .9, BRASS, 12); disc('metal', 7, 6.4, 113.4, 1, .6, BRASSH, 8, .1)
    box('wood', .4, 13.6, 0, 7.4, 117, 120.4, WALL, .8); box('wood', 0, 14, 0, 8, 120.4, 124, WALD, .6)

def arc(c, z0, rx, rz, n=18): return [(c-rx*math.cos(math.pi*i/n), z0+rz*math.sin(math.pi*i/n)) for i in range(n+1)]
def gate():  # 64 x 20 x 60: a walnut doorcase; its opening 32 wide (u 16..48), the fanlight over it
    c = 32
    for s in (-1, 1):
        x = c+s*21
        box('wood', x-5.6, x+5.6, 0, 9, 0, 5, WALD, .7); box('wood', x-5.05, x+5.05, 0, 7, 5, 43, WAL, .15)
        panel(x-3.4, x+3.4, 8, 24, 7, WAL); panel(x-3.4, x+3.4, 26, 41, 7, WAL)
        box('wood', x-5.6, x+5.6, 0, 9, 43, 47, WALL, .7)
        # a gas bracket on each jamb
        disc('metal', x, 7.4, 33.6, 1.7, .6, BRASS, 8, .1); tube('metal', [(x, 8, 33.6), (x, 11.4, 33.4), (x, 11.8, 35.4)], .4, 5, BRASS, n=3)
        with ext(e=.55): lathe('smooth', [(.8, 0), (1.7, 1.2), (1.5, 2.4), (.5, 3.2)], 8, (x, 11.8, 35.8), '#f8d8a0', jit=0)
    box('wood', 14.4, 49.6, 0, 6.6, 46.3, 48.6, WALL, .15)  # the transom
    # the fanlight: its glass, the white spokes, the arched head
    prism('smooth', arc(c, 47.6, 14.4, 8.4), 1, 2.4, 0, '#5a7a82')
    for k in range(1, 6):
        a = math.pi*k/6; tube('wood', [(c, 2.8, 48), (c-13.8*math.cos(a), 2.8, 47.8+8*math.sin(a))], .32, 4, WHITE, smooth=False)
    tube('wood', [(x, 2.8, z) for x, z in arc(c, 47.8, 6.4, 3.8, 10)], .34, 4, WHITE, smooth=False)
    O = arc(c, 47.4, 19, 11.6); I = arc(c, 47.6, 14.2, 8.2)
    ring('wood', O, I, 0, 6.4, WAL)
    tube('wood', [(x, 6.4, z) for x, z in arc(c, 47.5, 16.6, 9.9)], .8, 6, WALL, smooth=False)
    prism('wood', [(29.4, 54.6), (34.6, 54.6), (35.8, 60), (28.2, 60)], 0, 8, .5, WALL)
    for s in (-1, 1): box('wood', c+s*19-7.6, c+s*19+7.6, 0, 5, 47, 56, WALD, .5); disc('wood', c+s*21, 4.6, 51.6, 2.8, 1, WALL, 12, .3)
    box('wood', 10, 54, 0, 19.4, 0, 1, '#3a3430', .3)  # the step's stone
    box('cloth', 19, 45, 10, 18.6, .9, 1.6, REDD, .3)  # the mat

def leaf():  # 16 x 47, hinged at u 0: six raised fields on both faces, a brass knob by the meeting stile
    box('wood', 0, 15.96, -.6, .6, 0, 46.4, WAL, .25)
    for flip in (1, -1):
        with at(sc(1, flip, 1)):
            for z0, z1 in ((3, 14), (17, 33), (36, 43.4)):
                for u0, u1 in ((1.6, 7.4), (8.6, 14.4)): panel(u0, u1, z0, z1, .6, OAKD, WALL, .7, .8)
            lathe('metal', [(.95, 0), (1, .3), (.35, .5), (.85, 1.1), (.4, 1.5)], 8, (14.1, .6, 24), BRASS, ax='v')
            box('metal', .4, 15.5, .55, .85, .4, 2.4, BRASSD, .1)
    for z in (6, 23, 40): cyl('metal', (.35, .7, z), .35, 3.4, 8, .1, BRASS)

MODELS = {'WINDOW': (window, (2300, 440)), 'PILASTER': (pilaster, (700, 160)), 'GATE': (gate, (2600, 420)), 'LEAF': (leaf, (650, 120)), **HUNG}
FAR = {'WINDOW': window_far, **HUNG_FAR}
