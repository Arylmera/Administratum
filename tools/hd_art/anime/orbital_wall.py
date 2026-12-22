# Orbital Station's walls and the flight-control wall, in the furniture's drawing (orbital_things.py): canted corners,
# slim frames, few large masses, the mission's patch as flat paint.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from orbital_things import *

LETTERS = {'L': ('100', '100', '100', '100', '111'), 'E': ('111', '100', '110', '100', '111'), 'O': ('111', '101', '101', '101', '111'), 'S': ('111', '100', '111', '001', '111')}
def word(s, cx, z0, px, v, col=HULLL):  # stencilled capitals, facing south
    u = cx - (len(s)*4-1)*px/2
    for c in s:
        for j, row in enumerate(LETTERS[c]):
            a = 0
            while a < 3:
                if row[a] != '1': a += 1; continue
                b = a
                while b < 3 and row[b] == '1': b += 1
                B(u+a*px, u+b*px, v-.3, v+.25, z0+(4-j)*px, z0+(5-j)*px+.02*j, col, 0); a = b
        u += 4*px
def oval(cx, cz, rx, rz, n=20, a0=0.0): return [(cx+rx*math.cos(a0+2*math.pi*i/n), cz+rz*math.sin(a0+2*math.pi*i/n)) for i in range(n)]
def band(outer, inner, v0, v1, col, mat='smooth'): ring(mat, outer+[outer[0]], inner+[inner[0]], v0, v1, col, jit=.02)
def line(pts, r, col, e=.12):
    if LOW[0]: pts = pts[::2]+[pts[-1]]
    with ext(e=e): tube('smooth', pts, r, 4, col, smooth=False, jit=0)

# ---- the flight-control wall: 164 x 24 x 98
def fan(cx, cz, r, v):
    n = 10 if LOW[0] else 24
    P(oval(cx, cz, r+2, r+2, 8, math.pi/8), v-1, v+.9, HULLD, .4); P(oval(cx, cz, r, r, n), v+.5, v+1.2, DEEP, 0)
    if LOW[0]: return C(cx, v+1.4, cz, r*.28, 1, STEEL, 'v')
    for k in range(5):
        a = k*math.tau/5 + .3; Q = lambda q, b: (cx+q*math.cos(a+b), cz+q*math.sin(a+b))
        P([Q(2, -.3), Q(r*.55, -.35), Q(r*.9, .05), Q(r*.86, .55), Q(r*.45, .5)], v+1.0, v+1.7, STEEL, 0)
    C(cx, v+1.9, cz, r*.26, 1.4, HULL, 'v', seg=12); C(cx, v+2.7, cz, r*.09, .5, ORANGE, 'v', seg=8, bev=0)
def cogitator():
    B(3, 161, 10, 23.6, 0, 1.6, DARK, .5)
    F(26, 138, 1.6, 92, 0, 6.6, NAVY, 9, .8, c2=3)
    for s, a in ((0, 0), (1, 137)):  # the two service towers: a canted shell, one large fan, one glass
        F(a+1, a+26, 1.4, 86, 0, 10.4, HULL, 8, 1, c2=2.4)
        fan(a+13.5, 62, 9, 10.8)
        F(a+4, a+23, 12, 34, 10, 11.2, INK, 3, .2); screen(a+5.4, a+21.6, 14.6, 31.4, 11.3, CYAN, s+1, 2.2)
        for k in range(3): B(a+6, a+21, 10.2, 11, 38+k*2.8, 39.4+k*2.8, DARK, 0)
        B(a+4, a+16 if s == 0 else a+23, 10.2, 11, 6, 7.6, ORANGE, 0)
        F(a+7, a+20, 85.6, 90, 2, 8.6, HULLD, 2, .3); C(a+13.5, 5, 92, .5, 4.6, STEEL, seg=6, bev=0); lamp(a+13.5, 5.6, 94.6, ORANGE if s == 0 else GREEN, 1.1)
    # the track board: the world as a few large shapes, two orbits over it
    F(30, 134, 70.6, 95, 4.6, 8.8, HULL, 6, .7, c2=2); F(33, 131, 72.6, 93, 8.4, 9.4, DEEP, 4, .2, c2=1.4)
    for blob in (((39, 87), (47, 90.4), (55, 88), (52, 84), (48, 83.4), (46, 79), (42, 82)), ((51, 80), (57, 79), (58, 75.6), (54, 73.6)),
                 ((70, 88), (80, 90), (86, 87), (80, 83.6), (73, 84)), ((76, 82), (83, 80.6), (82, 76), (77.4, 73.6), (75, 78)),
                 ((88, 88), (102, 90.6), (118, 87), (113, 82.6), (103, 83.4), (98, 79), (93, 84)), ((113, 78), (122, 79.6), (123, 75.6), (115, 74.6))):
        P(list(blob), 9.2, 9.9, LAND, 0)
    line([(u, 10.3, 82.4+6.6*math.sin((u-34)/15.2)) for u in range(35, 131, 4)], .42, CYAN, .2)
    line([(u, 10.2, 81.6+5.2*math.sin((u-66)/15.2)) for u in range(35, 131, 5)], .28, ORANGE, .14)
    C(93, 10.6, 82.4+6.6*math.sin(59/15.2), 1.6, .8, ICE, 'v', seg=10, bev=0); lamp(61, 10.6, 85.2, ORANGE, .9)
    # three glasses: the globe, the telemetry, the attitude
    F(31, 60, 36, 66, 6, 10.2, HULL, 6, .6, c2=1.8)
    F(62, 102, 34, 68, 6, 11, HULL, 7, .6, c2=2); F(104, 133, 36, 66, 6, 10.2, HULL, 6, .6, c2=1.8)
    F(34, 57, 39, 63, 9.8, 10.8, DEEP, 4, .2, c2=1.2)
    P(oval(45.5, 51, 8.6, 8.6), 10.5, 11.2, BLUE, 0)
    for x, z, a, b in ((-3, 3, 4, 2.4), (2, -2.4, 2.4, 3.6), (4.2, 3.6, 2.2, 1.6)): P(oval(45.5+x, 51+z, a, b, 7), 10.9, 11.6, LAND, 0)
    line([(45.5+11.4*math.cos(a), 12, 51+3.2*math.sin(a)+3.6*math.cos(a)) for a in np.linspace(0, math.tau, 21)], .28, SKY, .1)
    F(65, 99, 37.4, 64.6, 10.6, 11.6, INK, 4.6, .2, c2=1.4); screen(67.2, 96.8, 40.4, 61.6, 11.75, CYAN, 0, 3.2)
    F(107, 130, 39, 63, 9.8, 10.8, DEEP, 4, .2, c2=1.2)
    P(oval(118.5, 51, 9.2, 9.2), 10.5, 11.2, BLUE, 0)
    P([(118.5+9*math.cos(a), 51+9*math.sin(a)) for a in np.linspace(math.radians(188), math.radians(368), 14)], 10.9, 11.6, '#8a5f3c', 0)
    B(114, 123, 11.4, 12, 53.6, 54.3, HULLL, 0); B(111, 116, 11.6, 12.4, 50, 51.2, ORANGE, 0); B(121, 126, 11.6, 12.4, 50, 51.2, ORANGE, 0)
    C(118.5, 12, 50.6, 1, .9, ORANGE, 'v', seg=8, bev=0)
    # a row of a few great keys under the glasses
    F(30, 134, 27.6, 33.6, 6, 8.4, DARK, 2, .3)
    for k, col in enumerate((HULL, HULL, ORANGE, HULL, SKY, HULL, HULL, GREEN, HULL)):
        u = 34+k*10.8; B(u, u+7.4, 8, 9.6, 29.2, 32, col if col != HULL else HULLD, .3)
    # the console ledge on three pedestals
    for a, b in ((31, 57), (69, 95), (107, 133)):
        F(a, b, 1.6, 19.4, 7, 17, HULL, 4.6, .8, c2=1.4); F(a+3, b-3, 5.4, 15.4, 16.8, 17.8, HULLD, 2.6, .2); B(a+7, b-9, 17.6, 18.3, 12.4, 13.4, DARK, 0)
    top([(27, 6), (137, 6), (137, 20), (131, 23.6), (33, 23.6), (27, 20)], 19, 22, HULL, .6)
    B(33, 80, 23.2, 24, 20, 21.2, ORANGE, 0); B(83, 131, 23.2, 24, 20, 21.2, BLUE, 0)
    for a in (37, 72, 108): keys(a+10, 14.6, 22, 20, 6.6)
    for a in (61, 97):
        for k, col in enumerate((DARK, ORANGE, DARK)): C(a+k*3, 17, 23.6, 1.1, 3, col, seg=8)

# ---- the honours board: the plates the page writes on stay where they were (title u 12..60 z 78..89; rows u 21..66)
def honours():
    F(0, 72, 0, 96, 0, 2.4, HULL, 9, .7, c2=3)
    F(2.6, 69.4, 2.6, 93.4, 2.2, 2.9, HULLD, 7.6, .2, c2=2.4)
    F(9, 63, 76.4, 90.4, 2.7, 3.7, NAVY, 4.6, .4, c2=1.2)
    for k in range(4):
        z = 96-(11.5+8.5*k)*2; c = z-7
        F(19, 68.4, z-14.6, z+.6, 2.7, 3.7, DEEP, 3.4, .3, c2=1)
        F(5, 17.8, z-13.6, z-.4, 2.7, 3.6, HULLL, 3, .3, c2=1)
        if LOW[0]: B(8, 15, 3.4, 4.1, c-3, c+3, NAVY); continue
        if k == 0:  # a launch
            P([(10.2, c-2.6), (12.6, c-2.6), (12.6, c+2), (11.4, c+4.6), (10.2, c+2)], 3.4, 4.3, NAVY, .15)
            for s in (-1, 1): P([(11.4+s*1.1, c-.2), (11.4+s*3.2, c-3.6), (11.4+s*1.1, c-2.6)], 3.4, 4.1, BLUE, 0)
            P([(10.4, c-3), (11.4, c-5.6), (12.4, c-3)], 3.4, 4.1, ORANGE, 0)
        elif k == 1:  # a mission clock
            band(oval(11.4, c, 4.6, 4.6), oval(11.4, c, 3.6, 3.6), 3.4, 4.2, NAVY)
            B(11, 11.8, 3.4, 4.1, c-.3, c+2.8, NAVY, 0); B(11.6, 13.6, 3.4, 4.3, c-.4, c+.4, ORANGE, 0)
        elif k == 2:  # a dish
            P([(7.2, c+1.2), (8.4, c-1.8), (11.4, c-3), (14.4, c-2.2)], 3.4, 4.3, NAVY, .2); P([(10.2, c-2.8), (12, c-2.8), (12.6, c-5.6), (9.6, c-5.6)], 3.4, 4.1, STEEL, 0)
            line([(10.8, 4, c-1), (13.6, 4.2, c+2.8)], .4, STEEL, 0); C(13.8, 4.4, c+3, .9, .8, ORANGE, 'v', seg=8, bev=0)
        else:  # the commendation: a chevron over a bar, flat paint
            P([(6.8, c-1), (11.4, c+4.4), (16, c-1), (14, c-2.4), (11.4, c+.8), (8.8, c-2.4)], 3.4, 4.3, ORANGE, .15)
            B(8.6, 14.2, 3.4, 4.1, c-4.8, c-3.2, NAVY, 0)
    B(8, 34, 2.7, 3.5, 3.4, 4.8, ORANGE, 0); B(36, 40, 2.7, 3.5, 3.4, 4.8, BLUE, 0)

# ---- what hangs and stands
def sheet(u0, u1, z0, z1, v, col, fold=.6, n=8, foot=0):  # a hung cloth: soft folds, deeper toward its foot; foot: its swallowtail
    nz = 2 if LOW[0] else 5; n = 4 if LOW[0] else n; V = []; Fc = []; UV = []
    def y(s, z): return v + fold*math.sin(s*math.tau*1.6+.7)*min(1, (z1-z)/(z1-z0)*1.8)
    for j in range(nz+1):
        for i in range(n+1):
            s = i/n; u = u0+(u1-u0)*s; lo = z0 + foot*max(0, 1-abs(s-.5)*2); z = lo+(z1-lo)*j/nz; V.append((u, -y(s, z), z))
    for j in range(nz):
        for i in range(n):
            a = j*(n+1)+i; f = (a, a+1, a+n+2, a+n+1)
            for g in (f, f[::-1]): Fc.append(g); UV += [(V[k][0]*TILE, V[k][2]*TILE) for k in g]
    add('cloth', V, Fc, UV, col, .0)
def hanging(b=False):  # the mission's pennant: 26 x 100
    C(13, 3, 97.2, .8, 23, STEEL, 'u', seg=8)
    for u in (() if LOW[0] else (1.6, 24.4)): F(u-1.2, u+1.2, 95.2, 99.2, 1.6, 4.4, ORANGE, .9, .3)
    sheet(3, 23, 7, 96.6, 3, NAVY, .55, 8, 7)
    for z0, z1, c in ((89.6, 92.6, ORANGE), (41.6, 43, HULLL), (37.6, 39.8, ORANGE)): sheet(3, 23, z0, z1, 3.4, c, .55 if z0 < 80 else .25, 8)
    emblem(13, 71, 8.8, 3.9, .7)
    if LOW[0]: B(6, 20, 3.6, 4.2, 50, 55.5, HULLL)
    else: word('SOL' if b else 'LEO', 13, 49, 1.5, 4.3)
    u0 = 8.4 if b else 13.4
    P([(u0, 16), (u0+4.2, 19), (u0+4.2, 36), (u0, 36)], 3.7, 4.2, BLUE if b else SKY, 0)
def banner():  # the station's poster on a slim frame: 24 x 30
    for u in (2, 20.4): side([(-1.8, 0), (4.6, 0), (4.6, .9), (.6, 3.6), (.6, 29), (-.8, 29)], u, u+1.6, STEEL, .2)
    F(.6, 23.4, 4, 30, .4, 1.6, HULL, 4, .35); F(2.4, 21.6, 9.4, 28, 1.4, 2.2, NAVY, 2.8, .15)
    P([(2.6, 9.6), (21.4, 9.6), (21.4, 13), (15, 15.4), (8, 15), (2.6, 12.6)], 2.0, 2.7, BLUE, 0)
    P([(5, 11), (9, 13.6), (13, 12.2), (10, 10.4)], 2.5, 3.1, LAND, 0)
    P([(10.4, 17), (13.8, 17), (13.8, 23), (12.1, 25.6), (10.4, 23)], 2.0, 3.0, HULLL, .2)
    for s in (-1, 1): P([(12.1+s*1.6, 19.6), (12.1+s*4.2, 16), (12.1+s*1.6, 17.4)], 2.0, 2.8, ORANGE, 0)
    P([(11, 16.8), (13.2, 16.8), (12.1, 14.6)], 2.0, 2.8, '#f0b060', 0)
    B(3, 14, 1.4, 2.2, 6.6, 8, ORANGE, 0); B(3, 18, 1.4, 2.1, 5, 5.8, DARK, 0)
def cog_mech():  # the mission's patch behind the director: 36 x 3 x 36
    emblem(20, 18, 17.8, .1, 1.3)

# ---- the airlock: 64 x 20 x 60, its opening 32 wide
def gate():
    c = 32
    B(4, 60, 0, 17, 0, 1.2, DARK, .4)
    for u in (() if LOW[0] else (20, 30, 40)): B(u, u+4, 1, 16, 1.1, 1.6, STEEL, 0)
    o = [(c-27, 1), (c-27, 43), (c-17, 56), (c+17, 56), (c+27, 43), (c+27, 1)]; i = [(c-16, 1), (c-16, 39), (c-10, 48), (c+10, 48), (c+16, 39), (c+16, 1)]
    for k in range(5): P([o[k], o[k+1], i[k+1], i[k]], 1, 10.4, HULL if k != 2 else HULLD, .9)
    for s in (-1, 1):
        x = c+s*16
        B(x-.2 if s > 0 else x-1.6, x+1.6 if s > 0 else x+.2, 2, 11, 1.2, 38.6, DARK, 0)
        for z in (5, 14, 23):  # three broad stripes on each jamb
            P([(x, z), (x+s*3.4, z+3), (x+s*3.4, z+7.4), (x, z+4.4)][::s], 10.4, 11.4, ORANGE, 0)
        x = c+s*22.4
        F(x-4.4, x+4.4, 0, 9, 3, 14, HULLD, 2.6, .8)
        F(x-3, x+3, 24, 35, 10, 11.4, INK, 1.6, .25); screen(x-2.2, x+2.2, 25.6, 33.4, 11.5, CYAN, 1, 1.0)
        for j, col in enumerate((GREEN, ORANGE)): lamp(x-1.1+j*2.2, 10.7, 21, col, .6)
        T([(c+s*26.6, 6, 8), (c+s*29.4, 6, 14), (c+s*29.4, 6, 37), (c+s*27, 6, 43)], 1.0, STEEL, 8, smooth=False)
    F(c-10, c+10, 49.6, 55.6, 10, 11.6, NAVY, 2.4, .35); (B(c-6, c+6, 11.3, 11.9, 51, 54, HULLL) if LOW[0] else word('LEO', c, 50.7, .76, 11.9))
    for s in (-1, 1): lamp(c+s*13, 10.8, 52.6, ORANGE, 1.1)
def leaf():  # one leaf of the lock, 16 x 47, hinged at u 0; the two make the port
    B(0, 15.8, -.8, .8, 1.4, 46.6, HULLD, .3)
    if LOW[0]:
        for f in (1, -1):
            a, b = sorted((f*.6, f*1.25)); P([(1.2, 11), (12, 11), (14.6, 14), (14.6, 44.6), (3.6, 44.6), (1.2, 41.6)], a, b, HULL)
            c, d = sorted((f*.7, f*1.5)); P([(15.8, 19), (10.6, 22), (9, 26), (10.6, 30), (15.8, 33)], c, d, DEEP)
        return
    for f in (1, -1):
        a, b = sorted((f*.6, f*1.25))
        P([(1.2, 33), (13, 33), (14.6, 35), (14.6, 44.6), (3.6, 44.6), (1.2, 41.6)], a, b, HULL, .2)
        P([(1.2, 11), (12, 11), (14.6, 14), (14.6, 19), (1.2, 19)], a, b, HULL, .2)
        arc = lambda r: [(min(16+r*math.cos(t), 15.8), 26+r*math.sin(t)) for t in (math.pi/2 + math.pi*k/8 for k in range(9))]
        c, d = sorted((f*.7, f*1.75)); ring('smooth', arc(7.2), arc(5.0), c, d, STEEL, jit=.02)
        c, d = sorted((f*.6, f*1.4)); P(arc(5.1), c, d, DEEP, 0)
        c, d = sorted((f*.7, f*1.5))
        for k in range(2): P([(2+k*5.4, 3), (4.8+k*5.4, 3), (7.6+k*5.4, 8.4), (4.8+k*5.4, 8.4)], c, d, ORANGE, 0)
        B(3.4, 4.6, c, d, 22, 30, DARK, 0)
    B(0, 15.8, -1.3, 1.3, 1.4, 2.6, STEEL, 0)

def pilaster():  # a rib of the hull: 14 x 8 x 124, a slim spine between two canted feet
    side([(0, 0), (7.8, 0), (7.8, 6), (5.4, 13), (0, 13)], 1, 13, HULLD, .5)
    for u in (2, 9.4): B(u, u+2.6, 0, 4.6, 12, 114, HULL, .6)
    B(4.4, 9.6, 0, 2.4, 12, 114, DARK, 0)
    T([(8.4, 3.4, 10), (8.4, 3.4, 116)], .8, STEEL, 6, smooth=False)
    for z in (42, 80): F(1, 13, z, z+4.4, 0, 6, HULL, 1.8, .4)
    B(1.6, 12.4, 5.8, 6.5, 80.8, 82, ORANGE, 0)
    F(5, 9, 92, 104, 2.2, 4, INK, 1.2, .2)
    with ext(e=.14): B(6.2, 7.8, 3.8, 4.6, 94, 102, CYAN, 0)
    side([(0, 110), (4.6, 110), (7.8, 117), (7.8, 124), (0, 124)], .6, 13.4, HULL, .5)
    B(2, 12, 7.3, 8, 119, 120.6, BLUE, 0)

WALL = {
    'COGITATOR': (cogitator, (7200, 2900), (0, 164, 0, 24, 0, 98)), 'HONOURS': (honours, (2200, 450), (0, 72, 0, 7, 0, 96)),
    'HANGING': (hanging, (1800, 350), (0, 26, 0, 9, 1, 100)), 'HANGING_B': (lambda: hanging(True), (1800, 350), (0, 26, 0, 9, 1, 100)),
    'BANNER': (banner, (1000, 220), (0, 24, -2, 5, 0, 30)), 'GATE': (gate, (2800, 500), (0, 64, 0, 20, 0, 60)), 'LEAF': (leaf, (700, 160), None),
    'PILASTER': (pilaster, (900, 220), (0, 14, 0, 8, 0, 124)), 'COG_MECH': (cog_mech, (1500, 350), (2, 38, 0, 3, 0, 36)),
}
if __name__ == '__main__': build(WALL)
