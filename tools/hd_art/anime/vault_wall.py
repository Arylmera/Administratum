# Vault 111's wall, drawn: the great mainframe, the honours board, the blue banners, the cog door and its frame, the
# ribbed columns, the cog of 111. Same hand as vault_things.py, whose helpers it uses.
import sys, os
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vault_things import *

def rect(u0, u1, z0, z1): return [(u0, z0), (u1, z0), (u1, z1), (u0, z1)]
def circle(u, z, r, n): return [(u+r*math.cos(2*math.pi*i/n), z+r*math.sin(2*math.pi*i/n)) for i in range(n)]
def rim(u, z, r, w, v0, v1, col, n=16, mat='metal'):
    if FARF[0]: n = max(6, n//2)
    ring(mat, closed(circle(u, z, r, n)), closed(circle(u, z, r-w, n)), v0, v1, col, .02)

# ---- the great mainframe, 164 x 24 x 98
def reel(u, z, v, r, a):  # a tape reel: a dark tape, a pale flange of three broad spokes
    flat(circle(u, z, r, 6 if FARF[0] else 18), v-.6, v+.3, DEEP, .15)
    if not FARF[0]: flat(circle(u, z, r*.78, 16), v+.2, v+.9, '#5a3726', 0, 'leather')
    rim(u, z, r, r*.16, v+.6, v+1.8, ALU, 18)
    for k in range(3):
        with at(tr(u, v+1.3, z), rot('y', a+2*math.pi*k/3)): bx(-r*.14, r*.14, -.35, .35, r*.15, r*.88, ALU, 0, 'metal')
    cyl_((u, v+1.8, z), r*.26, 1.2, CREAM, 10, 'v')
    if not FARF[0]: cyl_((u, v+2.5, z), r*.09, .8, BRICK, 7, 'v', bev=0)

def gauge(u, z, v, r, a):  # a great needle dial
    flat(circle(u, z, r*.9, 8 if FARF[0] else 14), v-.3, v+.4, CREAM, 0)
    rim(u, z, r, r*.2, v-.4, v+.9, ALU, 14)
    with at(tr(u, v+.5, z), rot('y', a)): bx(-.35, .35, 0, .3, -.6, r*.66, BRICK, 0)
    if not FARF[0]:
        flat([(u+r*.68*math.cos(t), z+r*.68*math.sin(t)) for t in (.55, .8, 1.05)]+[(u+r*.45*math.cos(t), z+r*.45*math.sin(t)) for t in (1.05, .8, .55)], v+.35, v+.5, MUST, 0)
        cyl_((u, v+.8, z), .6, .4, DEEP, 7, 'v', bev=0)

def lamp_(u, v, z, col, on=True, r=1.4):
    cyl_((u, v, z), r+.55, .9, STEELD, 9, 'v', 'metal')
    if on:
        with ext(e=.45): cyl_((u, v+.55, z), r, .7, col, 9, 'v', bev=0)
    else: cyl_((u, v+.55, z), r, .7, col, 9, 'v', bev=0)

def tapecab(u0, u1, flip):  # a tape cabinet: two reels over a row of dials, a grille below
    m = (u0+u1)/2; V = 14
    with wash(0, 90):
        bx(u0+2, u1-2, 2, V-1.5, 0, 3, DEEP, .3)
        flat(rr(u0, u1, 2.6, 85, 5, rb=1.6), 1, V, STEEL, 1.0)
        flat(rr(u0+3, u1-3, 53, 81, 3), V-.2, V+.6, STEELD, .25)
        flat(rr(u0+3, u1-3, 32, 49.5, 2.4), V-.2, V+.6, CREAM, .25)
        flat(rr(u0+3, u1-3, 7, 28, 2.4), V-.2, V+.6, STEELL, .25)
    for k, u in enumerate((u0+13.4, u1-13.4)): reel(u, 67.6, V+1, 10.2, k*.9+(.5 if flip else 0))
    tube('leather', [(u0+13.4, V+2.4, 59), (m-5, V+2.4, 55.6), (m+5, V+2.4, 55.6), (u1-13.4, V+2.4, 59)], .4, 4, '#5a3726', smooth=False)
    for u in (m-5, m+5): cyl_((u, V+1.6, 56.4), 1.6, 2, ALU, 9, 'v', 'metal')
    if flip:
        for k in range(3): gauge(u0+10.5+k*(u1-u0-21)/2, 40.8, V+1, 5.6, (-.8, .5, .1)[k])
    else:
        gauge(u0+12, 40.8, V+1, 6.6, -.5)
        for k, col in enumerate((GREEN, '#ffc060', BRICK, GREEN)): lamp_(u0+24+k*6, V+.8, 43.6, col, k != 2)
        for k in range(4): bx(u0+22.4+k*6, u0+25.6+k*6, V+.4, V+1.8, 35, 37.6, (CREAMD, CREAMD, BRICK, CREAMD)[k], .5)
    for k in range(4): bx(u0+8, m-3 if not flip else u1-8, V+.4, V+.9, 11+k*3.8, 12.6+k*3.8, DEEP, 0)
    if not flip:
        for k in range(3): cyl_((m+4+k*6.4, V+1.2, 17.5), 2.2, 1.6, (MUST, ALU, ALU)[k], 10, 'v', 'metal', .4)

def cogitator():
    tapecab(2.6, 52.4, False); tapecab(111.6, 161.4, True)
    with wash(0, 98):
        bx(56, 108, 2, 14, 0, 3, DEEP, .3)
        flat(rr(53.6, 110.4, 2.8, 90, 9, 4, rb=1.6), 1, 16.6, STEELD, 1.0)
        # the great tube's cream surround
        flat(rr(57, 107, 42.6, 85.4, 9, 4), 16.4, 18.4, CREAM, .6)
    ring('smooth', closed(rr(62, 102, 47.4, 80.6, 6, 4)), closed(rr(64, 100, 49.4, 78.6, 4.4, 4)), 18.2, 19.6, DEEP, .02)
    glass(63.6, 100.4, 49, 79, 19.0, 1)
    with wash(20, 50):
        flat(rr(58, 106, 29.6, 40.4, 2.6), 16.4, 17.6, STEELL, .3)
    for i, (u, col) in enumerate(((66, GREEN), (73, GREEN), (80, '#ffc060'), (87, BRICK), (94, GREEN))): lamp_(u, 17.8, 35, col, i != 3, 1.7)
    cog(101, 35, 3.4, 17.5, 18.4, MUST, 8)
    # the switch desk, its top sloped to the one who stands before it
    with wash(0, 30):
        flat(rr(51, 113, 2.4, 22.4, 3.4, rb=1.4), 15.6, 21.4, STEEL, .8)
        bx(55, 109, 14, 20, 0, 2.6, DEEP, .3)
    stripes_band(56, 108, 3.8, 8.6, 21.6)
    for u0, u1 in ((57, 76), (88, 107)):
        for k in range(3): bx(u0, u1, 21.2, 21.7, 11.4+k*2.6, 12.6+k*2.6, DEEP, 0)
    flat(circle(82, 14.6, 5.4, 16), 21.2, 21.9, STEELD, .2); cog(82, 14.6, 4.8, 21.7, 22.6, MUST, 10)
    with at(tr(82, 19.4, 24), rot('x', -.34)):
        bx(-31, 31, -4, 4, -1, .8, CREAMD, .6)
        for i in range(6):
            u = -26+i*5.6; rod((u, 0, .6), (u, -1.6 if i % 3 else 1.6, 4.2), .42); cyl_((u, -1.6 if i % 3 else 1.6, 4.4), .8, .9, (BRICK, CREAM, CREAM)[i % 3], 8)
        for i in range(4): bx(9+i*5, 12.6+i*5, -.6, 2.4, .7, 2, (MUST, CREAM, CREAM, BRICK)[i], .5)
    # its number over all, and the pipes that feed it
    with wash(86, 98): flat(rr(66, 98, 88.6, 97.8, 4, 3, rb=.8), 2.6, 13, NAVY, .7)
    ones(82, 93, 5.8, 13)
    for u in (69.6, 94.4): lamp_(u, 13.2, 93, '#b0102a', True, 1.2)
    for u0, u1 in ((28, 67), (136, 97)):
        tube('metal', [(u0, 7, 83), (u0, 7, 89), (u0+(u1-u0)*.14, 7, 93), (u1, 7, 93)], 1.7, 6 if FARF[0] else 9, MUST, 2 if FARF[0] else 4, jit=.02)
        if not FARF[0]: cyl_((u0, 7, 86.4), 2.5, 1.6, ALU, 12, mat='metal', bev=.3)

def stripes_band(u0, u1, z0, z1, v, pitch=7):  # one hazard band, its stripes wide
    bx(u0, u1, v-.6, v, z0, z1, DEEP, 0)
    h = z1-z0; x = u0+1
    while x+pitch/2+h < u1:
        flat([(x, z0+.3), (x+pitch/2, z0+.3), (x+pitch/2+h, z1-.3), (x+h, z1-.3)], v-.05, v+.25, MUST, 0); x += pitch

# ---- the honours board, 72 x 96: the page writes on the title plate (u 11..61, z 78..89) and the four rows (u 19..68)
def honours():
    with wash(0, 96, (.82, .86, 1.0), (1.08, 1.03, .96)):
        flat(rr(.4, 71.6, 1, 95.6, 8, 4, rb=3), .3, 2.0, ALU, .5, 'metal')
        flat(rr(2, 70, 2.6, 94, 6.8, 4, rb=2.2), 1.8, 3.0, BLUE, .4)
    flat(rr(5.6, 66.4, 77.4, 89.6, 4, 3), 2.8, 3.4, '#1b2946', .2)
    flat(rect(18, 54, 91, 92), 2.9, 3.6, MUST, 0)
    for k in range(4):
        z1 = 96-(11.5+8.5*k)*2; z0 = z1-14.6; zm = (z0+z1)/2
        flat(rr(17.4, 68, z0, z1, 2.4), 2.8, 3.35, '#22375c', .2)
        col = (MUST, '#c9cbc4', '#b3704a', STEELL)[k]
        flat(circle(10.4, zm, 6, 8 if FARF[0] else 12), 2.9, 3.8, col, .3)
        flat(circle(10.4, zm, 4.4, 8 if FARF[0] else 12), 3.7, 4.0, NAVY, 0)
        if FARF[0]: continue
        if k == 0: cog(10.4, zm, 3.6, 3.9, 4.6, col, 8, .45)
        elif k == 1:  # the longest task: an hourglass
            for s in (-1, 1): flat([(10.4-2.6, zm+s*3), (10.4+2.6, zm+s*3), (10.4, zm)][::s], 3.9, 4.5, col, 0)
        elif k == 2:  # the swiftest answer: a bolt
            flat([(11.4, zm+3.6), (8.2, zm-.4), (10.4, zm-.4), (9.4, zm-3.6), (12.8, zm+.8), (10.6, zm+.8)], 3.9, 4.5, col, 0)
        else:  # the busiest day: a sun
            flat(circle(10.4, zm, 1.9, 10), 3.9, 4.5, col, 0)
            for i in range(6):
                a = math.pi*i/3; c, s = math.cos(a), math.sin(a)
                flat([(10.4+c*r-s*t, zm+s*r+c*t) for r, t in ((2.4, -.5), (3.9, -.2), (3.9, .2), (2.4, .5))], 3.9, 4.4, col, 0)

# ---- the banners, 26 x 100
def cloth_sheet(u0, u1, z0, z1, v, col, amp, notch):  # a hung cloth: three broad folds, deeper as it falls
    nu, nz = (6, 3) if FARF[0] else (12, 6); V = []; F = []; UV = []
    for j in range(nz+1):
        t = j/nz; a = amp*min(1, t*2.2)
        for i in range(nu+1):
            s = i/nu; z = z1-(z1-z0)*t + (notch*(1-abs(2*s-1)) if j == nz else 0)
            V.append((u0+(u1-u0)*s + (s-.5)*1.2*t, -(v+a*math.cos(s*math.pi*4)*(.75+.25*math.sin(t*3+s*2))), z))
    for j in range(nz):
        for i in range(nu):
            k = j*(nu+1)+i; F.append((k, k+nu+1, k+nu+2, k+1)); UV += [(V[q][0]*TILE, V[q][2]*TILE) for q in F[-1]]
    add('cloth', V, F, UV, col, .02)

def hanging(b=False):
    rod((1, 4, 98), (25, 4, 98), .9, ALU, 8)
    for u in (1.2, 24.8): cyl_((u, 4, 98), 1.4, 1.6, MUST, 8, 'u', 'metal')
    for u in (4, 22): rod((u, .4, 98.4), (u, 4, 98.2), .55, STEELD)
    with wash(6, 98, (.66, .72, .96), (1.12, 1.05, .96)):
        cloth_sheet(3.2, 22.8, 8 if not b else 22, 97.6, 3.8, BLUE, 1.1, 7)
        for u in (5.4, 20.6): flat(rect(u-.5, u+.5, 82, 94), 4.6, 5.2, MUST, 0, 'cloth')
    zc = 68
    flat([(4.6, zc-15), (13, zc-19), (21.4, zc-15), (21.4, zc+13), (4.6, zc+13)], 4.4, 5.4, NAVY, .3, 'cloth')
    cog(13, zc, 7.8, 5.3, 6.1, MUST, 8, .7, 'cloth')
    if b:
        for i, z in enumerate((42, 36, 30)): flat(rect(8+i, 18-i, z, z+2.6), 4.8, 5.4, MUST, 0, 'cloth')
    else: ones(13, zc, 5.6, 5.3)

def banner():  # 24 x 30: a tin poster on its stand: the sun over the shelter
    for u in (5, 19): rod((u, 2.6, 8), (u-(1.8 if u < 12 else -1.8), 3.6, .2), .6, STEELD); rod((u, 1.4, 14), (u, -1.4, .2), .5, STEELD)
    with wash(6, 30):
        flat(rr(1, 23, 6.6, 29.6, 4, rb=1.6), 1, 2.6, CREAM, .4)
        flat(rr(2.6, 21.4, 8.2, 28, 2.8, rb=.8), 2.4, 2.95, NAVY, .1)
    flat([(12+math.cos(math.pi*k/8)*5.6, 9+math.sin(math.pi*k/8)*5.6) for k in range(9)], 2.8, 3.4, MUST, 0)
    for k in range(5):
        a = math.pi*(k+.5)/5; c, s = math.cos(a), math.sin(a)
        flat([(12+c*r-s*t, 9+s*r+c*t) for r, t in ((6.8, -.4), (11.4 if k == 2 else 9.6, -1.1), (11.4 if k == 2 else 9.6, 1.1), (6.8, .4))], 2.8, 3.3, CREAM, 0)
    flat(rect(2.6, 21.4, 8.2, 10.2), 2.9, 3.5, BRICK, 0)

# ---- the way out: its frame 64 x 60 (opening u 16..48 under z 47), its two half doors 16 x 47
def gate():
    for u0, u1 in ((2, 16), (48, 62)):
        with wash(0, 52):
            bx(u0-1, u1+1, .5, 14, 0, 3.4, STEELD, .8)
            flat(rr(u0, u1, 2.6, 50, 1, rb=1), .5, 11.6, STEEL, .9)
            flat(rr(u0+2.6, u1-2.6, 17, 43, 4, 3), 11.4, 12.4, STEELD, .3)
        stripes_band(u0+.6, u1-.6, 6, 11, 12.4, 4.4)
        m = (u0+u1)/2
        lamp_(m, 12.6, 38, '#b0102a', True, 2.0)
        for k in range(3): bx(m-2.6, m+2.6, 12.2, 12.9, 22+k*3.4, 23.6+k*3.4, DEEP, 0)
    with wash(44, 60):
        flat(rr(1, 63, 47.2, 55.4, 3.4, 3, rb=.4), .5, 13, STEEL, .9)
        # half a great cog crowns the lintel
        n = 5
        for k in range(n):
            a = math.pi*(k+.5)/n; c, s = math.cos(a), math.sin(a)
            flat([(32+c*r*1.75-s*t*1.3, 51.6+s*r*.98+c*t) for r, t in ((5.4, -1.9), (8.4, -1.2), (8.4, 1.2), (5.4, 1.9))], 9, 12.4, MUST, .2)
        flat([(32+math.cos(math.pi*k/10)*10, 54.6+math.sin(math.pi*k/10)*3.4) for k in range(11)], 4, 13.6, MUST, .4)
    flat(rr(22, 42, 47.8, 56.4, 3, 3, rb=1), 13.4, 14.4, NAVY, .3); ones(32, 52.2, 5.6, 14.3)
    for u in (15.2, 47.6): bx(u, u+1.2, 8, 12.4, 0, 47, ALU, .25, 'metal')
    bx(16, 48, .5, 14, 0, .6, STEELD, 0, 'metal')
    # its outer face, which the camera sees from the south once the room has turned it about
    with at(tr(32, .55, 0), rot('z', math.pi)):
        for x in () if FARF[0] else (-23, 23):
            flat(rr(x-4.6, x+4.6, 16, 43, 4, 3), 0, .9, STEELD, .3)
            stripes_band(x-6.4, x+6.4, 6, 11, .9, 4.4)
            lamp_(x, .5, 38, '#b0102a', True, 2.0)
        flat(rr(-10, 10, 47.6, 55.6, 3, 3, rb=1), 0, 1.0, NAVY, .3); ones(0, 51.7, 5.4, .9)

def leafback():  # its outer face: the same half cog on the seam
    def half(r, v0, v1, col):
        n = 5 if FARF[0] else 12
        flat([(16+math.cos(t)*r, 21+math.sin(t)*r) for t in (math.pi/2+math.pi*k/n for k in range(n+1))], v0, v1, col, .2)
    for k in () if FARF[0] else range(4):  # its teeth
        a = math.pi/2+math.pi*(k+.5)/4; c, q = math.cos(a), math.sin(a)
        flat([(16+c*r-q*t, 21+q*r+c*t) for r, t in ((10.6, -2.4), (14.2, -1.5), (14.2, 1.5), (10.6, 2.4))], -.35, .55, MUST, 0)
    half(11.4, -.5, .6, MUST); half(8.4, -.8, -.3, NAVY); half(4.4, -1.1, -.6, ALU)
    stripes_back = () if FARF[0] else (2.4, 8.4)
    for u in stripes_back: flat([(u, 2.8), (u+2.6, 2.8), (u+6, 6.4), (u+3.4, 6.4)], -.3, .5, MUST, 0)
    if not FARF[0]: flat(rr(1.6, 14.4, 33.8, 45, 3, 3), -.2, .5, STEEL, .2)

def leaf():  # 16 x 47, hinged at u 0: half a round door set in its panel
    with wash(0, 47):
        flat(rect(0, 16, .4, 46.6), .4, 2.4, STEELL, .3)
        flat(rr(1.6, 14.4, 33.8, 45, 3, 3), 2.2, 2.8, STEEL, .2)
        leafback()
    n = 6 if FARF[0] else 14
    def half(r, v0, v1, col, mat='metal'):  # a half disc on the seam
        flat([(16+math.cos(t)*r, 21+math.sin(t)*r) for t in (math.pi/2+math.pi*k/n for k in range(n+1))], v0, v1, col, .25, mat)
    m = 4
    for k in range(m):
        a = math.pi/2+math.pi*(k+.5)/m; c, q = math.cos(a), math.sin(a)
        flat([(16+c*r-q*t, 21+q*r+c*t) for r, t in ((9.8, -2.2), (12.8, -1.4), (12.8, 1.4), (9.8, 2.2))], 2.3, 3.2, MUST, .2)
    half(10.6, 2.3, 3.4, MUST); half(8, 3.2, 3.9, NAVY, 'smooth'); half(4.2, 3.8, 4.4, ALU)
    bx(12.4, 15.9, 4.2, 5, 19.4, 22.6, STEELD, .3, 'metal')
    stripes_band(1, 15, 2.6, 6.2, 2.9, 4.4)
    for z in (10, 37):
        bx(.1, 4.6, 2.2, 3.4, z-1.4, z+1.4, STEELD, .4, 'metal')

def pilaster():  # 14 x 8 x 124: a slim ribbed steel column, a caged lamp, one conduit
    with wash(0, 124, (.7, .76, .96), (1.1, 1.04, .96)):
        flat(rr(2, 12, 0, 122, 3, rb=.2), .2, 2.6, STEEL, .5)
        for u in (4.4, 9.6): flat(rr(u-1.3, u+1.3, 12, 84, 1.3), 2.4, 3.8, STEELL, .35)
        for z0, z1 in ((0, 9), (86, 90), (118, 124)): flat(rr(.8, 13.2, z0, z1, 1.6, rb=.4), .2, 4.8, STEELD, .5)
    flat(rr(3.6, 10.4, 93, 111, 3.4), 2.4, 4.2, CREAM, .3)
    with ext(e=.45): turn([(2.2, 97), (2.5, 101), (1.9, 104), (.4, 105)], (7, 5.2, 0), '#b0102a', 6)
    turn([(1.6, 95.4), (3.0, 96.2), (2.6, 97.2)], (7, 5.2, 0), STEELD, 6, 'metal')
    turn([(2.6, 105), (1.0, 106.6), (.4, 107.4)], (7, 5.2, 0), STEELD, 6, 'metal')
    for a in () if FARF[0] else (.35, 1.57, 2.8): rod((7+2.8*math.cos(a), 5.2+2.6*math.sin(a), 96.6), (7+2.2*math.cos(a), 5.2+2.1*math.sin(a), 105), .22, ALU, 4)
    if not FARF[0]: tube('metal', [(11.4, 3.6, 8), (11.4, 3.6, 62), (12.2, 3.4, 68), (12.2, 3.4, 87)], .55, 4 if FARF[0] else 6, MUST, 1 if FARF[0] else 3, jit=.02)

def cog_mech():  # 36 x 3 x 36 behind the master: the shelter's cog and number
    with wash(0, 36, (.82, .86, 1.0), (1.1, 1.04, .94)):
        cog(20, 18, 17.6, .3, 1.5, MUST, 10, .7, 'metal')
        flat(circle(20, 18, 12.8, 12 if FARF[0] else 28), .1, 1.2, NAVY, .25)
    rim(20, 18, 11.6, 1.0, 1.0, 1.8, ALU, 28)
    ones(20, 18, 9, 1.4)
    for dz in (-6.6, 6.6): flat(rect(14.6, 25.4, 17.7+dz, 18.3+dz), 1.1, 1.7, MUST, 0)

PACK = {
    'COGITATOR': (cogitator, (14000, 4600), (0, 164, 0, 24, 0, 98)), 'HONOURS': (honours, (1600, 400), (0, 72, 0, 7, 0, 96)),
    'HANGING': (hanging, (1300, 500), (0, 26, 0, 9, 1, 100)), 'HANGING_B': (lambda: hanging(True), (1300, 500), (0, 26, 0, 9, 1, 100)),
    'BANNER': (banner, (500, 250), (0, 24, -2, 5, 0, 30)), 'GATE': (gate, (3600, 900), (0, 64, 0, 20, 0, 60)),
    'LEAF': (leaf, (1400, 450), (0, 16, 0, 6, 0, 47)), 'PILASTER': (pilaster, (1100, 300), (0, 14, 0, 8, 0, 124)),
    'COG_MECH': (cog_mech, (2000, 800), (2, 38, 0, 3, 0, 36)),
}

if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]; only = [n for n in os.environ.get('ONLY', '').split(',') if n]
    for n, (f, tris, box_) in PACK.items():
        if only and n not in only: continue
        model(n, f, tris[:1], box_)
        model(n, far_of(f), tris[1:], box_); lod = OUT.pop(); OUT[-1][2].extend(lod[2])
    write(out, keep=bool(only))
