# The drawn wall of Ordo Administratum: the great engine, the plaque, the hangings, the gate, the shafts. Few large
# shapes, stepped silhouettes, a wash from warm to cool across each mass, flat emblems of our own (cog, skull, quill).
# Uses tools/hd_art's kit, unchanged.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *
import cloth as C
from furniture import BRASS, GOLD, IRON, BONE, OAK, DARK, RED, BLOOD, PAPER, STONE, GREEN, INK, candle, keys

LB, DB = '#d2a25a', '#8a622f'  # brass, lit and dark
@contextmanager
def wash(z0, z1, low=(1.14, 1.0, .86), high=(.86, .93, 1.12)):  # what is added inside goes from warm at z0 to cool at z1
    b = CUR[0]; n = len(b.c)
    try: yield
    finally:
        for i in range(n, len(b.c)):
            t = np.clip((b.v[i][:, 2]-z0)/(z1-z0), 0, 1)[:, None]; b.c[i] = np.clip(b.c[i]*(np.array(low)*(1-t)+np.array(high)*t), 0, 1)
def poly(mat, P, v0, v1, col, bev=0, jit=.03): prism(mat, P, v0, v1, bev, col, jit)
def rect(u0, u1, z0, z1): return [(u0, z0), (u1, z0), (u1, z1), (u0, z1)]
def disc(u, z, r, n=14): return [(u+r*math.cos(2*math.pi*i/n), z+r*math.sin(2*math.pi*i/n)) for i in range(n)]
def closed(P): return P+P[:1]
def cogring(u, z, r, v0, v1, col, teeth=10, inner=.66, mat='smooth'):
    G = closed([(u+a, z+b) for a, b in gear(r, teeth, .2)]); n = len(G)-1
    I = closed([(u+r*inner*math.cos(2*math.pi*i/n), z+r*inner*math.sin(2*math.pi*i/n)) for i in range(n)]); ring(mat, G, I, v0, v1, col, .03)
# the hall's emblems, flat shapes facing south, their back at v; about 2r high
def skull_flat(u, z, s, v):  # s: half its width
    P = lambda L: [(u+a*s, z+b*s) for a, b in L]
    poly('smooth', P([(-.42, -1.1), (.42, -1.1), (.5, -.62), (.86, -.42), (1, .2), (.9, .72), (.52, 1.08), (0, 1.2), (-.52, 1.08), (-.9, .72), (-1, .2), (-.86, -.42), (-.5, -.62)]), v, v+.5, '#e4d8b6')
    for k in (-1, 1): poly('smooth', disc(u+k*.45*s, z+.02*s, .31*s, 10), v+.45, v+.65, '#241a1c')
    poly('smooth', P([(-.13, -.62), (.13, -.62), (0, -.3)]), v+.45, v+.65, '#241a1c')
    for k in (-.22, .06): poly('smooth', P(rect(k, k+.15, -1.1, -.76)), v+.45, v+.65, '#5a4738')
def cogskull_flat(u, z, r, v, col=GOLD, field='#2b2430'):
    poly('smooth', disc(u, z, r*.72), v, v+.3, field); cogring(u, z, r, v+.05, v+.65, col, 10, .68)
    skull_flat(u, z-.02*r, r*.46, v+.35)
def quill_flat(u, z, r, v, col=PAPER, a=-.6):
    c, s = math.cos(a), math.sin(a); P = lambda L: [(u+(x*c-y*s)*r, z+(x*s+y*c)*r) for x, y in L]
    poly('smooth', P([(0, -.55), (.3, -.25), (.36, .25), (.26, .5), (.34, .55), (.22, .85), (0, 1.2), (-.2, .9), (-.32, .45), (-.22, .38), (-.3, .1), (-.2, -.3)]), v, v+.4, col)
    poly('smooth', P([(-.05, -1.2), (.05, -1.2), (.05, .95), (-.05, .95)]), v+.35, v+.6, '#7a5a2c')
def hourglass_flat(u, z, r, v, col=BONE):
    poly('smooth', [(u-.6*r, z+.75*r), (u+.6*r, z+.75*r), (u+.1*r, z), (u+.6*r, z-.75*r), (u-.6*r, z-.75*r), (u-.1*r, z)], v, v+.4, col)
    for q in (-1, 1): poly('smooth', rect(u-.8*r, u+.8*r, z+q*.72*r-.13*r, z+q*.72*r+.13*r), v+.2, v+.6, '#3c2618')

# ---- cloth, drawn: a few large folds that deepen as they fall
def drape(u, w, top, foot, v, col, hem, deep=3.0, rows=18, cols=32, band=GOLD, folds=((-.56, .2, 1.), (.04, .2, .62), (.6, .18, .9)), edge=.085):
    """x runs -1..1 across; hem(x) -> how far above `foot` the hem is. -> the front's v at (x, z)"""
    def fold(x, r): return sum(h*np.exp(-((x-c-.08*r*(1 if c > 0 else -.4))/s)**2) for c, s, h in folds)
    def depth(x, r): return v + .55*(1-r) + deep*(min(1, r*1.25))**.8*fold(x, r)
    def at_(r, c):
        x = 1-2*c; z = top - r*(top-foot-hem(x)) - (1-r)*.9*math.sin((x+1)*math.pi)**2*.6; return (u + x*w/2*(1-.05*math.sin(math.pi*min(1, r*1.3))), -depth(x, r), z)
    p = C.Panel(rows, cols, at_); back = lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., .45)
    def shade(W):
        x = np.clip((W[:, 0]-u)/(w/2), -1, 1); d = np.clip((-W[:, 1]-v)/max(deep, .1), 0, 1); t = np.clip((W[:, 2]-foot)/(top-foot), 0, 1)
        q = np.clip((1-t)*1.5, 0, 1)**.7; slope = (fold(x+.04, 1-t)-fold(x-.04, 1-t))/.08*q  # down to the right: turned from the key light
        k = (.9 + .34*d - .5*np.clip((-slope-.8)/.9, 0, 1) + .34*np.clip((slope-1.2)/1.6, 0, 1) + .14*t)*back(W); return np.stack([k*(1+.1*t), k, k*(1.22-.3*t)], 1).clip(0, 1.6)
    C.sew(p, p.V, col=col, thick=.35, rows=(0, rows-1), inside=False, shade=shade)
    for c in (1, cols-3): C.sew(p, p.V, col=band, proud=.16, thick=.3, rows=(0, rows-1), cols=(c, c+1), inside=False, shade=shade)
    C.sew(p, p.V, col=band, proud=.2, thick=.3, rows=(rows-3, rows-2), cols=(1, cols-2), inside=False, shade=shade)
    C.sew(p, p.V, col=band, proud=.16, thick=.3, rows=(1, 2), cols=(1, cols-2), inside=False, shade=shade)
    return lambda z, q: max(depth(x, min(1, (top-z)/(top-foot))) for x in np.linspace(-q, q, 9))
def spear(u, v, z, k=1): lathe('metal', [(.4*k, 0), (.9*k, .8*k), (.45*k, 1.4*k), (1.0*k, 2.4*k), (.08, 4.6*k)], 6, (u, v, z), BRASS)
def hanging(b=False):  # 26 x 100
    cyl('metal', (13, 2, 96.6), .75, 27, 8, .2, DB, 'u')
    for u in (-.6, 26.6): lathe('metal', [(.4, 0), (1.3, 1), (1.2, 1.8), (.2, 3)], 8, (u, 2, 95.2), LB)
    for u in (3.6, 22.4): box('metal', u-.7, u+.7, 0, 2.2, 95.8, 99.6, IRON, .2)
    if not b:
        f = drape(13, 22.6, 96.4, 2, 1.0, '#7e1c15', lambda x: 1.5+8.5*abs(x)+1.2*x+2.2*math.exp(-((x-.3)/.2)**2), 3.6)
        z = 70; y = max(f(z+q, .7) for q in (-8, -4, 0, 4, 8))+.3
        poly('smooth', disc(13, z, 7.8, 24), y, y+.3, GOLD); poly('smooth', disc(13, z, 6.7, 24), y+.1, y+.5, '#2b2430'); skull_flat(13, z-.2, 4.4, y+.4)
    else:
        f = drape(13, 22.6, 96.4, 3, 1.0, '#5c1a2a', lambda x: 1+9*(1-abs(x))**1.2-.8*x, 3.2, band='#b98a3c', folds=((-.46, .21, .95), (.44, .22, 1.)))
        z = 66; y = max(f(z+q, .7) for q in (-8, -4, 0, 4, 8))+.3
        poly('smooth', disc(13, z, 7.4, 18), y, y+.3, '#2b2430'); cogring(13, z, 8.6, y+.1, y+.6, '#c99a48', 12, .8); quill_flat(13.3, z, 5.4, y+.45)
def banner():  # 24 x 30
    for u in (2, 22):
        lathe('metal', [(2, 0), (1.8, .7), (.6, 1.2), (.55, 25.6), (.9, 26)], 8, (u, 0, 0), DB); spear(u, 0, 25.6, .95)
    cyl('metal', (12, .2, 26.6), .5, 21, 7, .1, LB, 'u')
    f = drape(12, 17.4, 26.8, 2.2, .7, '#7e1c15', lambda x: 5.2*(1-abs(x))-.7*x, 1.7, 12, 22, folds=((-.55, .26, 1.), (.55, .24, .8)))
    y = max(f(16.6+q, .65) for q in (-5, 0, 5))+.25
    poly('smooth', disc(12, 16.6, 3.9, 20), y, y+.3, '#2b2430'); cogring(12, 16.6, 5.8, y+.05, y+.65, GOLD, 10, .66); poly('smooth', disc(12, 16.6, 1.5, 12), y+.2, y+.7, GOLD)

def honours():  # 72 x 96; the four row plates and the title plate where the page writes
    O = [(0, 0), (72, 0), (72, 89), (62, 91.6), (44, 92.4), (36, 96), (28, 92.4), (10, 91.6), (0, 89)]
    with wash(0, 96, (1.1, 1, .9), (.9, .95, 1.1)): poly('smooth', O, 0, 2.2, '#4a4248', .5)
    I = [(2.6, 2.6), (69.4, 2.6), (69.4, 87), (61, 89.6), (43, 90.3), (36, 93.2), (29, 90.3), (11, 89.6), (2.6, 87)]
    with wash(0, 96, (.85, .8, .75), (1.15, 1.1, 1)): ring('metal', closed(O), closed(I), 2.0, 3.8, DB)
    for u in (0, 68.4): box('metal', u, u+3.6, 2.2, 4.4, 0, 7, LB, .5); box('metal', u, u+3.6, 2.2, 4.4, 82, 89, LB, .5)
    box('wood', 6, 66, 2.2, 3.6, 0, 4.2, OAK, .5)
    poly('smooth', [(8.6, 83.7), (11, 78), (61, 78), (63.4, 83.7), (61, 89.4), (11, 89.4)], 2.1, 2.7, LB)
    with wash(78, 89.4, (.8, .75, .7), (1.15, 1.1, 1)): box('wood', 11, 61, 2.3, 3.0, 78, 89.4, '#5c3d1c', .12)
    for k in range(4):
        z = 96-(11.5+8.5*k)*2; box('smooth', 18.2, 68.8, 2.0, 2.6, z-15.4, z+1.4, DB, .2)
        with wash(z-14.6, z+.6, (1.2, 1.05, .95), (.85, .85, .9)): box('wood', 19, 68, 2.3, 2.9, z-14.6, z+.6, '#40261a', .2)
        y = z-7; poly('metal', disc(11.6, y, 5, 16), 2.0, 3.0, LB, .3); poly('smooth', disc(11.6, y, 3.7, 16), 2.9, 3.25, '#38202a')
        if k == 0: cogring(11.6, y, 3.1, 3.2, 3.7, GOLD, 9, .55)
        elif k == 1: hourglass_flat(11.6, y, 3, 3.2)
        elif k == 2: quill_flat(11.6, y, 2.8, 3.2)
        else: skull_flat(11.6, y, 2.2, 3.15)

def pilaster():  # 14 x 8 x 124
    with wash(0, 124):
        box('stone', 1.4, 12.6, 0, 7.6, 0, 6, '#76716a', .7); box('stone', 2.8, 11.2, 0, 6.6, 6, 11.5, '#8b857a', 1.1)
        box('stone', 3.6, 10.4, 0, 2.6, 11.5, 108, '#77726a', .5)
        lathe('stone', [(3.0, 0), (2.5, 3), (2.25, 48), (2.15, 95)], 8, (7, 3.2, 11.3), '#a09889')
        lathe('metal', [(2.55, 0), (3.1, .8), (2.55, 1.8)], 8, (7, 3.2, 38), BRASS)
        poly('stone', [(4.4, 106), (9.6, 106), (12.8, 115.6), (1.2, 115.6)], 0, 6.6, '#98917f', .4)
        box('stone', .6, 13.4, 0, 7.8, 115.6, 119, '#8b857a', .6); box('stone', 2.6, 11.4, 0, 5.4, 119, 124, '#6e6963', .5)
        poly('stone', [(7, 107.6), (9.2, 111), (7, 114.4), (4.8, 111)], 6.4, 7.3, '#5f5a58')

def leaf():  # 16 x 47, hinged at u 0: the half of the pointed door
    top = lambda u: 20+math.sqrt(1024-(32-u)**2)+.5
    O = [(0, 1.6), (15.8, 1.6)]+[(u, top(u)) for u in (15.8, 13, 10, 7, 4, 2, .8, 0)]
    with wash(1.6, 48, (1.25, 1.05, .85), (.8, .85, 1.0)): poly('wood', O, -.9, .9, '#4e2f1d', .25, .02)
    for k, v in ((1, .9), (-1, -1.25)):
        for u in (5.2, 10.5): poly('smooth', rect(u-.18, u+.18, 2.6, top(u)-1.8), v-.02*k, v+.2+.03*k, '#1f130d')
        for z, l in ((8, 13.4), (27, 11)): poly('metal', [(0, z-1.5), (l-2.4, z-.8), (l-1.2, z-1.6), (l+.4, z), (l-1.2, z+1.6), (l-2.4, z+.8), (0, z+1.5)], v, v+.55, '#35353c')
        cogring(12.6, 20.5, 2.1, v+.1, v+.75, LB, 8, .6, 'metal')

def gate():  # 64 x 60, its front at +v (the hall turns it north; its back is what the default camera sees)
    c = 32
    with wash(0, 60):
        box('stone', 3, 61, 0, 19, 0, 1.6, '#6f6a64', .5)
        for s in (-1, 1):
            x = c+s*22.4
            box('stone', x-6.6, x+6.6, .2, 15.6, 1.4, 6.4, '#736e66', .9)
            box('stone', x-4.8, x+4.8, 1.4, 12.6, 6.4, 37, '#8d867a', .5)
            box('stone', x-1.7, x+1.7, 12.4, 14.6, 6.4, 33, '#a39a89', .7); box('stone', x-1.7, x+1.7, -.6+1, 1.6, 6.4, 33, '#a39a89', .7)
            box('stone', x-6.2, x+6.2, .2, 14.8, 37, 40.6, '#a19889', 1.1)
            poly('stone', [(x-4.4, 40.6), (x+4.4, 40.6), (x+2.9, 46), (x-2.9, 46)], 2.6, 11.6, '#7d776d', .4)
            lathe('stone', [(3.6, 0), (3.2, 1.4), (.4, 11.2)], 8, (x, 7.1, 45.8), '#5d5a5c'); spear(x, 7.1, 55.4, .7)
        o = arch(44, 0, 20, 6, c); i = arch(32, 0, 20, 6, c)
        for k in range(len(o)-1):
            q = [o[k], o[k+1], i[k+1], i[k]]; m = np.mean(q, 0); P = [tuple(np.array(a)+(m-np.array(a))*.02) for a in q]
            poly('stone', P, 1+.2*(k % 2), 12+.4*(k % 2), '#aba291' if k % 2 else '#8d867a', .35)
        poly('stone', [(21, 50), (32, 59.4), (43, 50), (37, 47), (32, 55), (27, 47)], 1.6, 11.4, '#77716a', .3)
    ring('metal', arch(34.6, 0, 20, 8, c), arch(32, 0, 20, 8, c), 11.4, 13.2, BRASS)
    cogskull_flat(c, 53, 6.2, 12.6)
    with at(tr(c, .9, 0), rot('z', math.pi)): cogskull_flat(0, 53, 6.2, .1)
    x = c-22.4; poly('smooth', disc(x, 29, 2.2, 10), 14.5, 15.1, RED); poly('parch', [(x-1.6, 17), (x-.2, 18.4), (x+.1, 28.4), (x-1.4, 28.4)], 14.7, 14.95, PAPER); poly('parch', [(x+.4, 21), (x+1.8, 20), (x+1.5, 28.4), (x+.1, 28.4)], 14.75, 15.0, '#c9b588')
    candle(c+22.4, 17.6, 1.6, 6.5, .85); candle(c+25.2, 17.2, 1.6, 4, .7)

def cog_mech():  # 36 x 3 x 36
    c, z = 20, 18
    with wash(0, 36, (1.05, .85, .7), (1.05, 1.08, 1.05)):
        cogring(c, z, 17.8, .3, 2.0, '#a5793a', 14, .74, 'metal')
        ring('metal', closed(disc(c, z, 14.4, 40)), closed(disc(c, z, 12.4, 40)), .8, 2.7, '#c7974e')
        for k in range(5):
            a = math.pi/2+k*2*math.pi/5; d = np.array((math.cos(a), math.sin(a))); n = np.array((-d[1], d[0])); o = np.array((c, z))
            poly('metal', [tuple(o+d*4+n*2.1), tuple(o+d*4-n*2.1), tuple(o+d*12.8-n*1.05), tuple(o+d*12.8+n*1.05)], .6+.02*k, 1.9+.02*k, '#6a4c2a', .25)
    poly('metal', disc(c, z, 6.6, 24), .2, 2.3, '#4a3a2c', .5)
    ring('metal', closed(disc(c, z, 6.9, 24)), closed(disc(c, z, 5.4, 24)), 1.8, 2.8, '#c7974e')
    skull_flat(c, z, 3.6, 2.35)

# ---- the great engine, 164 x 24 x 98
def pipe(u, v, z0, z1, r):  # an organ pipe: a foot, its mouth, a plain tall body, a flared lip
    h = z1-z0
    with wash(z0, z1, (.72, .6, .5), (1.12, 1.1, 1.0)): lathe('metal', [(r*.45, 0), (r, 4.5), (r*1.16, 5), (r*1.16, 6), (r, 6.4), (r, h-2.4), (r*1.18, h-1.8), (r*1.18, h), (r*.6, h-.2)], 9, (u, v, z0), '#b98d4c', jit=.04)
    poly('smooth', [(u-r*.62, z0+7), (u+r*.62, z0+7), (u, z0+10.4)], v+r-.5, v+r+.2, INK)
def pier(u, top, w=6.4):  # a buttress between two bays, stepping back as it rises
    u0, u1 = max(u-w/2, -.4), min(u+w/2, 164.4)
    box('smooth', u0-.6, u1+.6, 0, 19, 3, 24, '#4c3f3c', .8); box('smooth', u0, u1, 0, 17, 24, top-13, '#594c4c', .6)
    box('smooth', u0+.8, u1-.8, 0, 14.6, top-13, top, '#665a58', .6)
    for z, d in ((24, 19.4), (top-13, 17.6), (top, 15.4)): box('metal', u0-.5, u1+.5, 1, d, z-1.1, z+1.1, BRASS, .4)
    m = (u0+u1)/2; poly('smooth', [(u0+.6, top+1), (u1-.6, top+1), (m, top+8.5)], 4, 13, '#4c4040', .3)
def bay(u, half, head, peak, col='#47393a'):  # the wall of a bay, a gable over it
    O = [(u-half, 24), (u+half, 24), (u+half, head), (u, peak), (u-half, head)]
    poly('smooth', O, 0, 12, col, .4)
    ring('metal', [(u-half+1, head-1.6), (u, peak-1.6), (u+half-1, head-1.6)], [(u-half+1, head-4), (u, peak-4.6), (u+half-1, head-4)], 11.6, 13.4, BRASS)
def screen(u, hw, z0, z1, v, k, vmax, frame, round_=False):
    quad('screen', [(u-hw, v, z0), (u+hw, v, z0), (u+hw, v, z1), (u-hw, v, z1)], ((k, 0), (k+1, 0), (k+1, vmax), (k, vmax)), GREEN)
    a, b = 1.1, 3.6
    I = [(u-hw+.1, z0+.1), (u+hw-.1, z0+.1), (u+hw-.1, z1-.1), (u+.1, z1-.1), (u-hw+.1, z1-.1)]
    O = [(u-hw-b, z0-b), (u+hw+b, z0-b), (u+hw+b, z1+a), (u, z1+frame), (u-hw-b, z1+a)]
    ring('metal', closed(O), closed(I), 12, v+1.3, DB)
    O2 = [(u-hw-1.2, z0-1.2), (u+hw+1.2, z0-1.2), (u+hw+1.2, z1+.9), (u, z1+1.6), (u-hw-1.2, z1+.9)]
    ring('metal', closed(O2), closed(I), v+.6, v+1.9, LB)
def cogitator():
    with wash(0, 98, (1.18, 1.0, .84), (.94, .96, 1.04)):
        box('smooth', 0, 164, 0, 21.5, 0, 3.4, '#3d3638', .8)
        box('smooth', 2, 162, 0, 13.6, 3.4, 24, '#463b3a', .5)
        bay(22, 19, 58, 68); bay(62, 19.5, 73, 85, '#4f3f40'); bay(102, 19.5, 66, 77); bay(142, 19, 62, 71, '#433b40')
        box('smooth', 44, 80, 0, 9, 72, 78, '#4f3f40', .5)
        for u, top in ((3.2, 54), (42, 76), (82, 80), (122, 68), (160.8, 58)): pier(u, top)
    # the organ: three ranks stepping, none the mirror of another
    for u, z1, r in ((10, 76, 2.2), (15.6, 82, 2.5), (21.8, 89, 2.9), (28.4, 85, 2.6), (34.2, 78, 2.3)): pipe(u, 5.5, 55, z1, r)
    for u, z1, r in ((89, 98, 3.0), (96, 93, 2.9), (102.8, 87, 2.7), (109.2, 82, 2.5), (115.2, 77, 2.3)): pipe(u, 5.5, 62, z1, r)
    for u, z1, r in ((132, 76, 2.4), (138.4, 83, 2.8), (145.6, 79, 2.6), (151.8, 73, 2.2)): pipe(u, 4.5, 60, z1, r)
    for a, b, z, v in ((7.6, 36.4, 71.5, 8), (86, 117.6, 72, 8), (129.8, 154, 70.5, 7)): box('metal', a, b, v-.6, v+1.4, z, z+2.2, '#6e4c22', .4)
    pipe(46.6, 5.5, 70, 91, 2.5); pipe(77.4, 5.5, 70, 95, 2.7)
    cogskull_flat(62, 76.2, 7.4, 13.4, LB)
    # its screens, each where the page draws it
    screen(22, 10.6, 41.4, 58.6, 14.9, 0, 1, 6.4); screen(62, 11.6, 34.4, 64.6, 15.1, 0, 1.6, 4.6); screen(102, 10.6, 41.4, 58.6, 14.9, 2, 1, 8)
    for u in (22, 102): box('wood', u-14.6, u+14.6, 11.8, 15.4, 33.4, 37.6, OAK, .7)
    poly('parch', [(17.4, 26.5), (22.2, 26), (22.6, 37), (18, 37)], 15.6, 15.9, PAPER); poly('smooth', disc(20.2, 37, 1.8, 10), 15.7, 16.5, RED)
    # the reactor: a great wheel round a green eye
    u, z = 142, 49
    poly('smooth', disc(u, z, 16, 32), 11.6, 13.4, '#2c262c', .4)
    cogring(u, z, 14.6, 13, 15.8, DB, 14, .7, 'metal')
    ring('metal', closed(disc(u, z, 11, 32)), closed(disc(u, z, 8.6, 32)), 14, 17, LB)
    with ext(e=.45): cyl('smooth', (u, 14.6, z), 9, .8, 28, .2, '#48e08a', 'v')
    for k in range(5):
        a = math.pi/2+k*2*math.pi/5; tube('metal', [(u+2.5*math.cos(a), 15.6, z+2.5*math.sin(a)), (u+9.4*math.cos(a), 15.6, z+9.4*math.sin(a))], .75, 6, '#3a343a', smooth=False)
    cyl('metal', (u, 16, z), 3.2, 2, 16, .5, LB, 'v')
    # the desk of keys: a slab, four pale banks
    with at(tr(82, 15.6, 26.2), rot('x', .45)):
        with wash(20, 30, (.85, .8, .75), (1.2, 1.15, 1.05)): box('wood', -79, 79, -4.4, 6.4, -2, 0, '#7a4f30', .6)
        box('metal', -79.4, 79.4, 5.8, 7.2, -2.4, -.4, BRASS, .4)
        for k, (a, b) in enumerate(((-72, -48), (-33, -9), (8, 31), (48, 70))):
            box('smooth', a-1, b+1, -3.2, 5, -.1, .45, '#2c2226', .15)
            n = 6 if k % 2 else 7
            for i in range(n): x = a+(b-a)*i/n; box('smooth', x+.3, x+(b-a)/n-.3, -2.4, 4.3, .4, 1.3, '#d8c59a' if (i+k*3) % 8 else '#a2341f', .3)
    # under it: two furnace mouths where the light is, two shuttered bays
    for u in (62, 142):
        with ext(e=0): poly('smooth', [(u-10, 5.5), (u+10, 5.5), (u+10, 15), (u+5, 18.6), (u-5, 18.6), (u-10, 15)], 13.5, 13.9, '#3c100a')
        with ext(e=.032): poly('smooth', [(u-8, 5.5), (u-5, 11), (u-2.5, 8.4), (u+.5, 13.5), (u+3.5, 8.8), (u+5.5, 11.6), (u+8, 5.5)], 13.95, 14.1, '#e0560c')
        ring('metal', closed([(u-12.4, 3.4), (u+12.4, 3.4), (u+12.4, 16.2), (u+5.8, 21), (u-5.8, 21), (u-12.4, 16.2)]), closed([(u-10, 5.5), (u+10, 5.5), (u+10, 15), (u+5, 18.6), (u-5, 18.6), (u-10, 15)]), 13.4, 15.4, DB)
        for x in (-5, 0, 5): box('metal', u+x-.8, u+x+.8, 13.9, 14.7, 5, 18.8, '#2a2226', .25)
    for u in (22, 102): box('wood', u-13.6, u+13.6, 13.2, 14.6, 5, 20, '#4a2c1c', .6); box('metal', u-13.9, u+13.9, 14.3, 15.2, 11.6, 13.6, IRON, .3); cogring(u, 12.6, 3.6, 15, 15.8, BRASS, 9, .5, 'metal')
    candle(40.5, 21, 3, 7.5, 1.0); candle(44.4, 20.4, 3, 4.5, .85); candle(125, 21, 3, 5.5, .9)
    # one heavy hose from the reactor to the floor, and two seals on their strips
    tube('leather', [(156.4, 12, 40), (158.6, 18, 30), (157.4, 21, 14), (152, 22, 4), (141, 22.2, 2.2), (130, 19, 2.4)], 1.5, 7, '#5a241c')
    for u, l, v in ((42, 22, 20.2), (122, 15, 20.2)):
        poly('parch', [(u-2.2, 46-l), (u-.3, 47.6-l), (u, 46), (u-2, 46)], v-.6, v-.3, PAPER); poly('parch', [(u+.4, 49-l), (u+2.2, 48-l), (u+2, 46), (u+.1, 46)], v-.55, v-.25, '#c9b588'); poly('smooth', disc(u, 46.4, 2.5, 12), v-.4, v+.5, RED, .3)

PACK = (('COGITATOR', cogitator, (21900, 2600), (0, 164, 0, 24, 0, 98)), ('HONOURS', honours, (2550, 500), (0, 72, 0, 7, 0, 96)),
    ('HANGING', hanging, (4500, 500), (0, 26, 0, 9, 1, 100)), ('HANGING_B', lambda: hanging(True), (4500, 500), (0, 26, 0, 9, 1, 100)), ('BANNER', banner, (3300, 400), (0, 24, -2, 5, 0, 30)),
    ('GATE', gate, (7500, 1200), (0, 64, 0, 20, 0, 60)), ('LEAF', leaf, (900, 150), None), ('PILASTER', pilaster, (900, 200), (0, 14, 0, 8, 0, 124)), ('COG_MECH', cog_mech, (3750, 500), (2, 38, 0, 3, 0, 36)))
if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]
    for n, f, tris, bx in PACK: model(n, f, tris, bx)
    write(out)
