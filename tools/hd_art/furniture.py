# The hall's furniture and dressing, original designs, each inside the box of the voxel piece it stands for.
import numpy as np
from kit import *
import cloth as C
OAK, DARK, BRASS, GOLD, IRON, STEEL, BONE, RED, BLOOD, WAX, PAPER, STONE, GREEN, INK = '#6b452c', '#3c2618', '#c08a3e', '#d9a84e', '#3b3e44', '#6c7178', '#cdbf9c', '#7a1a12', '#4c0f0b', '#e6d3a8', '#e2d2aa', '#8b867c', '#45f083', '#17130f'
BOOKC = ['#6a1b15', '#2f4a33', '#2b3f5e', '#5a3a20', '#3a2a22', '#7a5a2c', '#472036']

def flame(u, v, z, k=1):
    with ext(e=1): lathe('smooth', [(.05*k, 0), (.42*k, .5*k), (.5*k, 1.0*k), (.3*k, 1.9*k), (.03*k, 3.0*k)], 7, (u, v, z), '#ffc06a', jit=0)
def candle(u, v, z, h, r=.75, lit=True):
    lathe('smooth', [(r*1.35, 0), (r*1.1, .3), (r, .8), (r*.96, h-.4), (r*.8, h), (r*.3, h-.12)], 9, (u, v, z), WAX)
    if lit: cyl('smooth', (u, v, z+h+.2), .09, .6, 5, 0, INK); flame(u, v, z+h+.25, .9)
def skull(u, v, z, s=1, rz=0):  # s: about its height / 5 px; faces south
    with at(tr(u, v, z), rot('z', rz), sc(s)):
        def f(X):
            Y = [np.abs(X[0]), X[1], X[2]]
            d = smin(ell(X, (0, .55, 3.35), (1.72, 2.1, 1.72)), ell(X, (0, -.7, 3.2), (1.42, 1.15, 1.35)), .5)  # the vault, the forehead
            d = smin(d, cap(Y, (.25, -1.72, 2.98), (1.2, -1.35, 3.0), .27, .24), .28)  # the brow
            d = smin(d, cap(Y, (.75, -1.5, 1.85), (1.5, -.35, 2.05), .33, .2), .25)  # the cheekbones
            d = smin(d, ell(X, (0, -1.05, 1.55), (.82, .85, .85)), .35)  # the upper jaw
            d = smax(d, -ell(Y, (.68, -1.95, 2.42), (.47, .95, .44)), .1); d = smax(d, -ell(Y, (.13, -2.05, 1.86), (.15, .6, .3)), .06)  # the sockets, the nose
            d = smax(d, -ell(Y, (1.75, -.7, 1.35), (.65, 1.1, .75)), .2)  # hollow under the cheek
            jaw = smin(cap(Y, (0, -1.5, .42), (.85, -.85, .5), .36, .32), cap(Y, (.85, -.85, .5), (1.18, .15, 1.5), .3, .22), .2); return smin(d, jaw, .08)
        def bone(P): deep = np.clip(np.minimum(ell([np.abs(P[:, 0]), -P[:, 1]*-1, P[:, 2]], (.68, -1.8, 2.42), (.52, .8, .5)), ell([np.abs(P[:, 0]), P[:, 1], P[:, 2]], (.13, -1.9, 1.86), (.2, .5, .34)))*3+.75, .1, 1); return np.tile(hexc(BONE), (len(P), 1))*(deep*(.8+.2*np.clip(P[:, 2]/3, 0, 1)))[:, None]
        sdf('smooth', f, (-2.1, -2.3, 0), (2.1, 2.8, 5.3), .17, BONE, colf=bone, ratio=.42)
        for k in range(-3, 4):
            y = 1.86-.045*k*k; box('smooth', k*.21-.085, k*.21+.085, y-.22, y+.06, .93, 1.32, '#e0d5b4', 0); box('smooth', k*.2-.08, k*.2+.08, y-.26, y+.02, .6, .88, '#d2c6a4', 0)
def cogskull(u, v, z, r, rz=0):  # the hall's device, an original one: a brass cog round a skull, facing south
    with at(tr(u, v, z), rot('z', rz)):
        prism('metal', gear(r, 14), 0, r*.22, .12, BRASS); prism('metal', [(q*.66, w*.66) for q, w in gear(r, 28, .02)], r*.22, r*.3, .05, IRON)
        with at(tr(0, r*.55, -r*.55)): skull(0, 0, 0, r*.22)
def book(u, v, z, l, w, t, rz=0, col=None):  # lying
    col = col or R.choice(BOOKC)
    with at(tr(u, v, z), rot('z', rz)):
        box('leather', -l/2, l/2, -w/2, w/2, 0, t*.14, col, .06); box('leather', -l/2, l/2, -w/2, w/2, t*.86, t, col, .06); box('leather', -l/2, -l/2+.35, -w/2, w/2, 0, t, col, .12)
        box('parch', -l/2+.3, l/2-.25, -w/2+.25, w/2-.25, t*.13, t*.87, PAPER, 0, uv=[(.02, .02)]*24)
        for k in (-.3, .3): box('metal', -l/2-.08, -l/2+.5, k*w-.18, k*w+.18, -.02, t+.03, GOLD, .03)
def standing(u, v, z, t, w, h, col=None, lean=0):  # a book on a shelf, its spine south
    col = col or R.choice(BOOKC)
    with at(tr(u, v, z), rot('y', lean)):
        box('leather', 0, t, 0, w, 0, h, col, .16)
        for q in (.2, .72): box('metal', -.03, t+.03, w-.3, w+.05, h*q, h*q+.28, GOLD, 0)
Q4 = [((0, 0), (.5, 0), (.5, .5), (0, .5)), ((.5, 0), (1, 0), (1, .5), (.5, .5)), ((0, .5), (.5, .5), (.5, 1), (0, 1)), ((.5, .5), (1, .5), (1, 1), (.5, 1))]
def page(u, v, z, w=5.2, l=7.2, rz=0, curl=.5, q=None):  # a written sheet, lying, its corners lifted
    n = 4; q = R.randrange(4) if q is None else q; (a, b), _, (c, d), _ = Q4[q]; V = []; F = []; U = []; s = R.uniform(-1, 1)
    for i in range(n+1):
        for j in range(n+1): x, y = i/n, j/n; V.append(((x-.5)*w, (y-.5)*l, .06 + curl*((2*x-1)**2*(2*y-1)**2 + .35*max(0, (2*x-1)*s))))
    for i in range(n):
        for j in range(n):
            f = (i*(n+1)+j, (i+1)*(n+1)+j, (i+1)*(n+1)+j+1, i*(n+1)+j+1); F += [f]; U += [(a+(c-a)*(k//(n+1))/n, b+(d-b)*(k % (n+1))/n) for k in f]
    with at(tr(u, v, z), rot('z', rz)): add('parch', V, F, U, PAPER, .08)
def pile(u, v, z, h, w=9, l=11, rz=0, ribbon=True):  # a stack of leaves, askew, bound with a red ribbon
    k = 0
    while k < h - .3:
        t = min(R.uniform(.7, 1.5), h - k); cube('parch', (u+R.uniform(-.4, .4), v+R.uniform(-.4, .4), z+k+t/2), (w*R.uniform(.9, 1), l*R.uniform(.9, 1), t*.94), .08, '#d6ccb0' if R.random() < .5 else '#bfb291', rz=rz+R.uniform(-.09, .09)); k += t
    with at(tr(u, v, z), rot('z', rz)):
        page(0, 0, h, w*.82, l*.86, 0, .4)
        if ribbon: box('cloth', -.55, .55, -l/2-.25, l/2+.25, -.02, h+.12, RED, .05)
def seal(u, v, z, l=5, k=1):  # wax, its strips down a front
    for s, q in ((-.55, .9), (.5, .75)):
        with at(tr(u+s*k, v, z), rot('y', s*.25)): quad('parch', [(-.6*k, .12, -l*q), (.6*k, .12, -l*q), (.6*k, .05, 0), (-.6*k, .05, 0)], ((.52, .1), (.62, .1), (.62, .45), (.52, .45)), PAPER, True)
    cyl('smooth', (u, v+.2, z), 1.0*k, .5, 10, .2, RED, 'v')
def panel(u0, u1, z0, z1, v, col=OAK):  # a pointed blind arch in a frame, on a front at v
    w = u1-u0; o = arch(w*.74, z0+.8, z1-w*.74-.2 if z1-z0 > w*1.1 else z0+(z1-z0)*.45, 6, (u0+u1)/2)
    box('wood', u0, u1, v-.35, v+.02, z0, z1, DARK, .1); i = [((x-(u0+u1)/2)*.76+(u0+u1)/2, z0+.8+(z-z0-.8)*.88) for x, z in o]; ring('wood', o, i, v, v+.45, col)
def trim(u0, u1, v0, v1, z, h=.8, out=.5, mat='wood', col=OAK): box(mat, u0-out, u1+out, v0-out*.2, v1+out, z, z+h, col, .25)
def crt(u, v, z, w=13, h=11, d=9, rz=0):  # a terminal, its screen south
    with at(tr(u, v, z), rot('z', rz)):
        box('metal', -w/2, w/2, -d/2, d/2-1.2, 1.2, h, IRON, .7, seg=2); box('metal', -w/2-.3, w/2+.3, d/2-1.8, d/2-.7, .9, h+.4, BRASS, .4); box('metal', -w*.32, w*.32, -d*.4, d*.35, 0, 1.3, DARK, .3)
        quad('screen', [(-w*.39, d/2-.62, 2.2), (w*.39, d/2-.62, 2.2), (w*.39, d/2-.62, h-1.1), (-w*.39, d/2-.62, h-1.1)], ((0, 0), (1, 0), (1, 1), (0, 1)), GREEN)
        for k in range(5): box('metal', -w*.3, w*.3, -d/2-.12, -d/2+.1, 2.6+k*1.35, 3.1+k*1.35, INK, 0)
        for k in range(3): cyl('metal', (w*.1+k*1.4, d/2-.5, 1.55), .35, .4, 6, .05, GOLD, 'v')
        tube('leather', [(-w*.3, -d/2, 2), (-w*.42, -d/2-1.2, .8), (-w*.62, -d/2-.6, .3), (-w*.8, 0, .3)], .28, 5, INK)
def keys(u0, u1, v0, v1, z, nu, nv, col='#a89a78'):
    for i in range(nu):
        for j in range(nv): u = u0+(u1-u0)*(i+.5)/nu; v = v0+(v1-v0)*(j+.5)/nv; box('smooth', u-(u1-u0)/nu*.36, u+(u1-u0)/nu*.36, v-(v1-v0)/nv*.34, v+(v1-v0)/nv*.34, z, z+.45, col if R.random() < .85 else RED, .08)

def desk(lectern=False):
    W = 44 if lectern else 64; T = 21
    box('wood', 0, W, 0, 24, T-1.4, T, OAK, .5); box('wood', .8, W-.8, .8, 23.2, T-2.5, T-1.4, DARK, .4); trim(1.4, W-1.4, 1.4, 22.4, 0, 1.6, .7)
    side = [(2, 13), (W-13, W-2)] if lectern else [(2, 20), (W-20, W-2)]
    for a, b in side:
        box('wood', a, b, 2, 22, 1.4, T-2.4, OAK, .3)
        for k in range(3): z0 = 2.6+k*5.3; box('wood', a+1.2, b-1.2, 21.8, 22.5, z0, z0+4.6, DARK, .2); lathe('metal', [(.35, 0), (.35, .5), (.8, .8), (.75, 1.3), (.2, 1.6)], 7, ((a+b)/2, 22.4, z0+2.3), BRASS, 'v')
        n = 2 if b-a > 14 else 1
        with at(tr((a+b)/2, 2, 0), rot('z', math.pi)):
            for k in range(n): panel(-(b-a)/2+1+k*(b-a-2)/n, -(b-a)/2+.7+(k+1)*(b-a-2)/n, 2.6, T-3.4, 0)
    m0, m1 = side[0][1], side[1][0]; box('wood', m0, m1, 2.2, 3.4, 4, T-2.4, DARK, .2)
    with at(tr((m0+m1)/2, 2.2, 12), rot('z', math.pi)): cogskull(0, 0, 0, 4.2 if not lectern else 3.4)
    # its top: the ledger before the scribe (its right page under the hand that writes, figures.py), the lamp corner, the terminal
    c = W/2+1.5
    for s in (-1, 1):
        n = 6; P = [(s*.05, .9)] + [(s*(.2+4.6*k/n), .55+.75*math.sin(math.pi*(k/n)**.7)) for k in range(n+1)]
        for k in range(len(P)-1): (a, za), (b, zb) = P[k], P[k+1]; u0, u1 = (k/len(P)*.5, (k+1)/len(P)*.5) if s > 0 else (.5-k/len(P)*.5, .5-(k+1)/len(P)*.5); q = [(c+a, 21.6, T+za), (c+b, 21.6, T+zb), (c+b, 14.6, T+zb), (c+a, 14.6, T+za)]; quad('parch', q if s > 0 else [q[1], q[0], q[3], q[2]], ((u0, 0), (u1, 0), (u1, .5), (u0, .5)) if s > 0 else ((u1, 0), (u0, 0), (u0, .5), (u1, .5)), PAPER)
    box('leather', c-5.2, c+5.2, 14.2, 22, T, T+.5, RED, .15)
    crt(W*.24 if not lectern else 9.5, 9, T, 14 if not lectern else 12, 13, 10, .18)
    if not lectern: page(10, 19, T, rz=.3); page(24, 6, T, rz=-.4); pile(38, 6.4, T, 4.5, 7, 8.5, .2); book(43, 14.6, T, 7, 5, 1.7, -.3); book(43.1, 14.4, T+1.7, 6, 4.4, 1.3, .15)
    x = W-(9.5 if lectern else 11); lathe('metal', [(4.4, 0), (4.6, .3), (4, .6), (.5, .7)], 14, (x, 12, T), BRASS)
    for du, dv, h in ((0, .4, 11), (-2.3, 1.6, 7), (2.3, 1.4, 8.2), (1.2, -2.2, 5.4), (-1.6, -1.9, 9)): candle(x+du, 12+dv, T+.5, h, .8)
    skull(W-5, 17.5, T, .95, -.5); lathe('smooth', [(1.1, 0), (1.3, .5), (1.1, 1.3), (.5, 1.6), (.6, 2)], 9, (c-2, 11.4, T), INK); tube('smooth', [(c-2, 11.4, T+1.6), (c-1.4, 11, T+4), (c, 10.6, T+6.4)], .16, 4, BONE)
    seal(m0+3, 23.95, T-.4, 7); seal(W-7, 23.95, T-.4, 6, .9)
def console():  # an adept's: 28 x 14 x 20
    box('metal', 1, 27, 1, 12, 0, 1.4, IRON, .4); box('metal', 2.5, 25.5, 2, 10, 1.4, 11, IRON, .5); pass
    with at(tr(14, 10, 11), rot('x', -.32)): box('metal', -13, 13, -8, 3.4, -.8, .5, BRASS, .4); keys(-10.5, 4, -3.6, 2.4, .5, 9, 4); [cyl('metal', (7.5+k*2, -.6, .8), .6, .8, 8, .1, RED if k == 1 else GOLD) for k in range(3)]
    crt(14, 4.6, 11.6, 17, 8.2, 6)
    for a in (3.5, 14, 24.5): box('metal', a-.7, a+.7, 9.9, 10.7, 1.4, 11, BRASS, .2)
    tube('leather', [(4, 1.5, 8), (1.4, 1, 5), (2, .8, .8)], .5, 6, INK); tube('metal', [(24, 1.5, 9), (26.6, .9, 5), (26, 1, .8)], .4, 6, BRASS, rib=1)
def roomcog():  # a room's computer: 32 x 10 x 24
    box('metal', 0, 32, 0, 9.6, 0, 2, IRON, .4); box('metal', 1, 31, .6, 8, 2, 20, IRON, .5); trim(1, 31, .6, 8, 19.4, 1.3, .5, 'metal', BRASS)
    for a, b, k in ((2.5, 13, 0), (14, 24, 1)): box('metal', a-.6, b+.6, 7.6, 8.7, 8.4, 18.4, BRASS, .3); quad('screen', [(a, 8.75, 9), (b, 8.75, 9), (b, 8.75, 17.8), (a, 8.75, 17.8)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), GREEN)
    for k in range(3): cyl('metal', (27.6, 8.3, 9.6+k*3.8), 1.5, .8, 12, .15, GOLD, 'v'); cyl('smooth', (27.6, 8.7, 9.6+k*3.8), 1.1, .3, 10, .05, PAPER, 'v')
    with at(tr(16, 8, 5.6), rot('x', -.5)): box('metal', -14, 14, -1, 2.4, -.5, .4, IRON, .2); keys(-13, 10, -.8, 2, .4, 15, 2)
    for u in (4, 28): lathe('metal', [(1.2, 0), (1.2, 1.4), (.6, 1.8), (.9, 2.2), (.1, 4)], 8, (u, 4, 20.4), BRASS)
def shelf(b=False):  # 64 x 10 x 42
    box('wood', 0, 64, 0, .8, 0, 40, DARK, .2); trim(.7, 63.3, .5, 9, 0, 2.6, .6); trim(.7, 63.3, .5, 9, 38.4, 1.4, .8); box('wood', .5, 63.5, .5, 9, 39.6, 41, OAK, .4)
    for u in (0, 21, 42, 62.4): box('wood', u, u+1.6, .5, 9.3, 2, 39, OAK, .3); lathe('wood', [(.6, 0), (.9, 6), (.55, 18), (.9, 30), (.7, 35)], 8, (u+.8, 9.2, 2.6), OAK)
    levels = [2.6, 11.8, 21, 30]
    for z in levels[1:]: box('wood', 1, 63, .6, 8.8, z-.9, z, OAK, .2)
    for c in range(3):
        u0, u1 = 1.8+c*21, 20.8+c*21
        for k, z in enumerate(levels):
            u = u0+.3
            if b and (k+c) % 2: # scrolls, skulls, jars
                for i in range(7): cyl('parch', (u+1.4+i*2.4, 4.4, z+1.2), 1.1, 7.2, 8, .1, PAPER, 'v')
                for i in range(6): cyl('parch', (u+2.6+i*2.4, 4.4, z+3.2), 1.1, 7.2, 8, .1, '#c9b588', 'v')
                skull(u1-3, 5.5, z, .95, R.uniform(-.4, .4)); continue
            while u < u1-2.2:
                if R.random() < .07: skull(u+2.2, 5.4, z, .9, R.uniform(-.4, .4)); u += 4.6; continue
                t = R.uniform(1.1, 2.1); standing(u, .9, z, t, R.uniform(5.6, 6.9), R.uniform(5.6, 7.7), lean=.09 if R.random() < .06 else 0); u += t+.07
def paper_stack(): pile(8, 7, 0, 13, 12, 12, .1); pile(8.4, 6.8, 13, 9.4, 10.5, 11, -.35)
def scroll_pile():
    for z, n, o in ((1.7, 9, 0), (4.7, 8, 1.8), (7.7, 6, 5), (10.6, 3, 10)):
        for i in range(n):
            u = 3+o+i*3.6; l = R.uniform(7.8, 9.2); cyl('parch', (u, 5, z), 1.62, l, 10, .15, PAPER if R.random() < .6 else '#c4ad7c', 'v'); cyl('cloth', (u, 5, z), 1.7, .9, 10, .05, RED, 'v') if R.random() < .6 else None; cyl('wood', (u, 5, z), .45, l+.8, 6, .1, DARK, 'v')
def books():
    z = 0
    for k in range(6): t = R.uniform(2.2, 3.2); book(10+R.uniform(-.6, .6), 7+R.uniform(-.4, .4), z, R.uniform(15, 18), R.uniform(10, 12.4), t, R.uniform(-.12, .12)); z += t
def loose_a(): page(5, 6, 0, rz=.2); page(5, 14, 0.05, rz=-.35)
def loose_b(): page(4, 6, 0, rz=-.25); page(4.2, 18, 0.05, rz=.3)
def crate():  # 28 x 24 x 24
    box('wood', 1, 27, 1, 23, 1, 20, OAK, .3)
    for z in (1, 10, 18): box('wood', .2, 27.8, .2, 23.8, z, z+2.4, DARK, .3)
    for u in (1.4, 24.2):
        for v in (.1, 23.3): box('metal', u, u+2.4, v, v+.6, .4, 20.6, IRON, .15)
    box('parch', 2, 26, 2, 22, 20, 20.8, PAPER, 0)
    for k in range(4): cyl('parch', (6+k*5, 9+R.uniform(-2, 2), 22.1), 1.4, 13, 9, .15, PAPER, 'v')
    book(14, 17, 20.8, 9, 6.5, 2.2, .3); seal(14, 23.9, 14, 6, 1.2)
def candles():  # a low iron ring of them, 24 x 24 x 18
    lathe('metal', [(10, 0), (11, .6), (11, 1.4), (9.6, 1.8), (2, 1.6)], 20, (12, 12, 0), IRON); lathe('smooth', [(9, 0), (8.6, .5), (3, .8)], 14, (12, 12, 1.6), WAX)
    for k in range(9): a = k*2.4; r = 2.2+k*.72; candle(12+r*math.cos(a), 12+r*math.sin(a), 1.9, R.uniform(4, 12.5)-k*.35, R.uniform(.9, 1.35))
def brazier():  # 14 x 14 x 26, from u 2
    c = (9, 7)
    for k in range(3): a = k*2.094+.5; tube('metal', [(c[0]+5.4*math.cos(a), c[1]+5.4*math.sin(a), 0), (c[0]+2.6*math.cos(a), c[1]+2.6*math.sin(a), 6), (c[0]+2*math.cos(a), c[1]+2*math.sin(a), 10), (c[0]+5*math.cos(a), c[1]+5*math.sin(a), 15)], .6, 6, BRASS)
    lathe('metal', [(1.6, 9), (3.4, 10.5), (5.8, 13), (6.4, 16), (6.8, 16.4), (6.4, 16.9), (5.6, 16.4), (1, 15)], 16, (*c, 0), IRON); lathe('metal', [(6.6, 14.6), (7, 14.9), (6.8, 15.4)], 16, (*c, 0), BRASS)
    with ext(e=.4): [cube('smooth', (c[0]+R.uniform(-3.6, 3.6), c[1]+R.uniform(-3.6, 3.6), 16.4), (2, 1.8, 1.4), .3, '#ff6a20', rz=R.random()*3) for _ in range(12)]
    for du, dv, k in ((0, 0, 2.9), (2.4, 1, 2), (-2.2, 1.4, 2.1), (.6, -2.4, 1.9), (-1.6, -1.6, 1.6)): flame(c[0]+du, c[1]+dv, 16.6, k)
def recaff():  # the hall's urn: 32 x 16 x 36
    box('metal', 0, 32, 1, 15, 0, 14, IRON, .5); trim(.5, 31.5, 1, 14.6, 13.4, 1.2, .4, 'metal', BRASS)
    lathe('metal', [(5.4, 0), (6, 1), (5.7, 2), (5.7, 12), (6.1, 12.6), (5.2, 14.4), (2, 16.6), (1, 17.4), (1.2, 18.4), (.2, 19.6)], 18, (10, 8, 14.6), BRASS)
    for z in (17, 24): lathe('metal', [(5.8, 0), (6.2, .4), (5.8, .8)], 18, (10, 8, z), GOLD)
    tube('metal', [(10, 13.4, 18), (10, 15.2, 18), (10, 15.4, 16.6)], .5, 6, GOLD); tube('metal', [(15, 8, 27), (20, 8, 31), (25, 6, 28), (25, 5, 14.6)], .8, 7, BRASS, rib=1)
    cyl('metal', (24.5, 14.9, 8), 2.8, .8, 14, .15, GOLD, 'v'); cyl('smooth', (24.5, 15.2, 8), 2.2, .4, 12, .05, PAPER, 'v')
    for u, v in ((19, 11.5), (22.4, 12.2), (20.4, 8)): lathe('metal', [(1, 0), (1.3, 1.9), (1.1, 1.9), (.9, .3)], 10, (u, v, 14.6), STEEL)
    with ext(e=.45): box('smooth', 4, 16, 14.7, 15.1, 3, 6, '#ff7a30', .1)
    for k in range(5): box('metal', 4+k*2.7, 4.7+k*2.7, 14.9, 15.5, 2.6, 6.4, IRON, 0)
def bench():  # 92 x 9 x 9
    box('wood', 0, 92, 0, 9, 7, 8.7, OAK, .4)
    for u in (4, 45, 85): box('wood', u, u+3.4, 1, 8, 0, 7.1, DARK, .4)
    box('wood', 5, 87, 4, 5, 2.4, 3.8, DARK, .2)
def table():  # 92 x 22 x 21
    box('wood', 0, 92, 0, 22, 14.6, 16.4, OAK, .5); box('wood', 2, 90, 2, 20, 13.2, 14.6, DARK, .3)
    for u in (6, 82): box('wood', u, u+4, 4, 18, 0, 1.6, DARK, .3); box('wood', u+.6, u+3.4, 8, 14, 1.4, 13.4, OAK, .4)
    box('wood', 8, 84, 10.4, 11.6, 5, 7, DARK, .2)
    for k in range(6): u = 9+k*14.6; v = 6 if k % 2 else 16; lathe('metal', [(2.6, 0), (3, .4), (2.4, .3)], 14, (u, v, 16.4), STEEL); lathe('metal', [(.9, 0), (1.2, 2), (1, 2), (.8, .3)], 9, (u+4.4, v, 16.4), BRASS)
    lathe('metal', [(3, 0), (3.2, .3), (.6, .6)], 12, (46, 11, 16.4), BRASS); [candle(46+d, 11+e, 16.8, h, .55) for d, e, h in ((0, 0, 1.4), (-1.6, .6, .9), (1.6, .5, 1.1))]
    box('smooth', 20, 25, 9, 12, 16.4, 18.4, '#a8743c', .9, seg=2)
def lord_desk():  # the Magos's: 88 x 26 x 22 and what rests on it
    T = 17.5; box('wood', 0, 88, 0, 26, T-1.6, T, OAK, .6); box('metal', -.2, 88.2, 25.4, 26.3, T-1.3, T-.3, BRASS, .2); trim(2, 86, 2, 23.6, 0, 2, .8)
    for a, b in ((3, 30), (58, 85)): box('wood', a, b, 2, 24, 1.8, T-1.4, DARK, .4); [panel(a+1+k*8.6, a+9+k*8.6, 3, T-2.4, 24) for k in range(3)]
    box('wood', 30, 58, 21.6, 22.8, 2, T-1.4, OAK, .2); cogskull(44, 22.4, 9, 4.6)
    for u in (3, 30, 58, 85): lathe('metal', [(1.4, 0), (.8, 1), (.9, 6), (1.3, 7), (.8, 8), (.8, T-4), (1.5, T-2)], 9, (u, 24.4, 1), BRASS)
    pile(12, 11, T, 4, 10, 13, .1); book(28, 12, T, 10, 7, 2, .3); page(44, 15, T, 8, 9, .05); page(54, 13, T, rz=-.3)
    skull(80, 14, T, .9, -.4); lathe('metal', [(2.4, 0), (2.6, .3), (.6, .5), (.5, 2)], 10, (64, 9, T), BRASS); candle(64, 9, T+1, 2.2, .7)
    seal(20, 25.6, T-.6, 9, 1.2); seal(68, 25.6, T-.6, 8, 1.1)
def sealprop(): seal(6, .6, 14, 11, 1.9)
def throne():  # 36 x 24 x 40, from u 2
    c = 20; box('stone', 3, 37, 1, 23, 0, 3, STONE, .5); box('metal', 6, 34, 3, 19, 3, 11, IRON, .5); box('cloth', 8, 32, 5, 19.4, 11, 12.6, RED, .7, seg=2)
    o = arch(29, 3, 24, 8, c); prism('metal', [(x, min(z, 39)) for x, z in o], 1, 3.6, .3, IRON); i = [(x, min(z, 38)) for x, z in arch(23, 12, 23, 8, c)]; ring('metal', [(x, min(z, 39.4)) for x, z in arch(29, 11, 24, 8, c)], i, 3.4, 5, BRASS); prism('cloth', [(x, min(z, 38.4)) for x, z in arch(22, 12, 23, 8, c)], 3.4, 4, 0, RED)
    for s in (7.4, 32.6): box('metal', s-1.8, s+1.8, 4, 20, 11, 18, IRON, .5); box('metal', s-2.1, s+2.1, 3.6, 20.6, 17.6, 19, BRASS, .4); lathe('metal', [(1.5, 0), (1.7, 2), (.8, 3), (1.1, 4), (.1, 8)], 8, (s, 2.6, 30), BRASS); skull(s, 19, 18.8, .7)
    for k in range(5): a = math.pi*(k+.5)/5; tube('metal', [(c+8*math.cos(a), 2, 30+4*math.sin(a)), (c+12*math.cos(a), .9, 32+4*math.sin(a))], .5, 5, BRASS, smooth=False)
def cog_mech():  # the great cog behind the throne: 36 x 3 x 36
    c = 20; ring('metal', [(c+x, 18+z) for x, z in gear(17.6, 16, .14)] + [(c+gear(17.6, 16, .14)[0][0], 18+gear(17.6, 16, .14)[0][1])], [(c+12.4*math.cos(2*math.pi*k/64), 18+12.4*math.sin(2*math.pi*k/64)) for k in range(65)], .3, 2.6, BRASS)
    for k in range(6): a = k*math.pi/3; tube('metal', [(c+4*math.cos(a), 1.4, 18+4*math.sin(a)), (c+13*math.cos(a), 1.4, 18+13*math.sin(a))], .9, 6, IRON, smooth=False)
    cyl('metal', (c, 1.5, 18), 5.4, 2.4, 20, .4, IRON, 'v'); skull(c, 1.6, 15.2, 1.15)
def cloth(w, h, top, u, v, col=RED, tails=2, wall=True, full=1.16):  # a hung cloth, swallow-tailed, gold hemmed, let fall from its rod (cloth.py). full: how much wider than its rod it was cut -> where its front is
    n, m = int(h/1.5)+4, 45; k = 5; A = .5*math.sqrt(full*full-1)*w/(k*2*math.pi)*2
    def at_(r, c): x = 2*c-1; cut = (abs(x) if tails == 2 else 1-abs(x))*w*.28; return (u+(.5-c)*w, -(v+.9+A*(.5+.5*math.sin(c*k*2*math.pi+.6*math.sin(5*c)))*(1-.35*r)), top-r*(h-w*.28+cut))
    p = C.Panel(n, m, at_); q = -(v+.12); over = [(np.array([(u-w, q, top+9), (u+w, q, top+9), (u+w, q, top-h-9), (u-w, q, top-h-9)]), [(3, 2, 1, 0)])] if wall else []
    V = C.fall(p, lambda i, j: float(i == 0), over, 44, stiff=1.6, gap=.2, own=False); C.sew(p, V, col=col, thick=.35, rows=(0, n-4), cols=(3, m-4), inside=not wall, shade=lambda W: np.where(np.arange(len(W)) < len(W)//2, 1., .5)[:, None])
    for a, b in (((0, n-4), (0, 3)), ((0, n-4), (m-4, m-1)), ((n-4, n-1), (0, m-1))): C.sew(p, V, col=GOLD, proud=.14, thick=.45, rows=a, cols=b)
    return C.Seen(C.cloth_as(p, V))
def hanging(b=False):  # 26 x 100, on a wall (v 0), z from its foot
    w = 26; cyl('metal', (w/2, 2, 97.5), .7, w+1, 8, .2, BRASS, 'u'); [lathe('metal', [(.3, 0), (1.1, .8), (.2, 2.4)], 8, (w/2+s*(w/2+.4), 2, 97.5), BRASS) for s in (-1, 1)]
    s_ = cloth(w-3, 92, 97, w/2, .2, RED if not b else BLOOD, 2 if not b else 1); f = lambda z, q=6: max(s_.front(w/2+x, z+y) for x in np.linspace(-q, q, 7) for y in (-5, 0, 5)); cogskull(w/2, f(74)+.1, 74, 8)
    if b:
        for k in range(3): seal(w/2+(k-1)*6, f(48)+.2, 52-(k % 2)*4, 14, 1.5)
    else: y = f(40); quad('parch', [(w/2-6, y+.3, 26), (w/2+6, y+.3, 26), (w/2+6, y+.1, 56), (w/2-6, y+.1, 56)], Q4[1], PAPER); cyl('smooth', (w/2, y+.5, 25), 2, .7, 12, .2, RED, 'v')
    for x in (4, w-4): tube('metal', [(x, .2, 99), (x, 1.8, 99.4), (x, 2, 97.8)], .3, 5, IRON)
def banner():  # a short one on its stand: 24 x 30
    for u in (2, 22): lathe('metal', [(1.8, 0), (1.8, .5), (.5, 1), (.5, 28), (.9, 28.4), (.1, 30)], 8, (u, 0, 0), BRASS)
    cyl('metal', (12, 0, 27.6), .45, 20, 7, .1, BRASS, 'u'); s_ = cloth(18, 25, 27.4, 12, -1.2, RED, 2, False); cogskull(12, max(s_.front(12+x, 17+y) for x in (-4, -2, 0, 2, 4) for y in (-3, 0, 3))+.1, 17, 5)
def censer():  # 10 x 10 x 20, on its chains from the wall
    tube('metal', [(5, .2, 19.4), (5, 5, 19.8), (5, 5.4, 18.6)], .4, 5, IRON)
    for k in range(3): a = k*2.094; tube('metal', [(5, 5.2, 18.8), (5+2.6*math.cos(a), 5.2+2.6*math.sin(a), 9)], .14, 4, GOLD, smooth=False)
    lathe('metal', [(.4, 2), (1.6, 3), (3.2, 5), (3.6, 7), (3.4, 9), (2.6, 10.6), (1.2, 12), (.3, 13.4)], 14, (5, 5.2, 0), BRASS)
    with ext(e=.4): cyl('smooth', (5, 5.2, 7.6), 3.68, .7, 12, .05, '#ff8a3a')
def honours():  # the week's plaque, 72 x 96, its four fields left bare for the marks
    box('stone', 0, 72, 0, 2.4, 0, 96, '#6d6a63', .6); ring('metal', [(x+36, z) for x, z in ((-36, 0), (-36, 96), (36, 96), (36, 0))], [(x+36, z) for x, z in ((-33, 3), (-33, 93), (33, 93), (33, 3))], 2, 3.4, BRASS)
    box('metal', 3, 69, 2.2, 3.2, 0, 3, BRASS, .3); box('metal', 11, 61, 2.3, 3, 78, 89.4, BRASS, .3)
    for k in range(4): z = 96-(11.5+8.5*k)*2; box('wood', 19, 68, 2.3, 2.9, z-14.6, z+.6, DARK, .3); cyl('metal', (12, 2.6, z-7), 4.4, 1, 16, .2, GOLD, 'v'); skull(12, 3, z-9.2, .8)
def window():  # the frame of a stained glass, 36 wide: its foot at z 0, its pane (room.js) at v .6; its height is stretched to the wall's own
    H = 100; o = arch(36, 4, 66, 12, 18); i = arch(28, 8, 66, 12, 18); m = arch(31.5, 6, 66, 12, 18)
    ring('stone', o, m, 0, 4.2, STONE); ring('stone', m, i, 0, 2.6, '#77736a'); box('stone', -2, 38, 0, 6, 0, 4.4, STONE, .6); box('stone', 0, 36, 0, 4.6, -3, 0, '#77736a', .5)
    for z in (24, 44, 64): box('metal', 4, 32, .7, 1.2, z, z+.5, INK, 0)
    for u in (11.4, 24): box('metal', u, u+.6, .7, 1.2, 8, 74, INK, 0)
    for u in (4, 31): candle(u, 4, 4.4, R.uniform(3, 6), .8)
def pilaster():  # a clustered shaft against a wall, 14 x 8 x 124
    box('stone', 0, 14, 0, 8, 0, 7, STONE, .6); box('stone', 1, 13, 0, 7, 7, 10, '#9a958a', .5); box('stone', 2.4, 11.6, 0, 4.6, 10, 112, STONE, .4)
    for u, v in ((3.4, 4.4), (7, 5.4), (10.6, 4.4)): lathe('stone', [(1.9, 0), (1.5, 1.4), (1.5, 98), (2.1, 100)], 8, (u, v, 10), '#9a958a')
    box('stone', 1.4, 12.6, 0, 7.2, 109, 112, '#9a958a', .5); box('stone', .4, 13.6, 0, 7.8, 112, 116, STONE, .6); box('stone', 1, 13, 0, 7, 116, 124, STONE, .4); skull(7, 5.6, 101.5, 1.1)
def gate():  # the grand gate against the south wall: 64 x 60, its front turned into the hall (north) by room.js
    c = 32
    for s in (-1, 1):
        x = c+s*23.6; box('stone', x-7, x+7, 0, 15, 0, 5, STONE, .7); [box('stone', x-5.4-.12*(k % 2), x+5.4+.12*(k % 2), 1, 13-.0+.12*(k % 2), 5.05+k*6.15, 5+(k+1)*6.15-.18, STONE, .5) for k in range(6)]; box('stone', x-5, x+5, 1.4, 12.6, 5, 42, '#4b4943', .2); box('stone', x-6.6, x+6.6, .4, 14, 41, 45, STONE, .6)
        for q in (-1, 1): lathe('stone', [(1.6, 0), (1.3, 1), (1.3, 33), (1.8, 35)], 10, (x+q*4.6, 13, 5.6), '#9a958a')
        lathe('metal', [(4.4, 0), (4.6, 1), (2.6, 3), (3, 4), (1.4, 8), (.2, 14)], 8, (x, 7, 45), BRASS); skull(x, 13, 22, 1.5)
    o = arch(44, 0, 20, 12, c); i = arch(32, 0, 20, 12, c); [prism('stone', [tuple(np.array(a)+(np.array(m_)-np.array(a))*.035) for m_ in [np.mean([o[k], o[k+1], i[k+1], i[k]], 0)] for a in (o[k], o[k+1], i[k+1], i[k])], 1, 12+.2*(k % 2), .3, '#9a958a') for k in range(len(o)-1)]; ring('metal', [(x, z+.2) for x, z in arch(35, 0, 20, 12, c)], i, 11.6, 13, BRASS); cogskull(c, 12, 53, 6.4)
    box('stone', 10, 54, 0, 19, 0, 1.6, STONE, .5)
def leaf():  # one leaf of the gate, 16 x 47, hinged at u 0
    box('wood', 0, 15.8, -1, 1, 1.6, 46, DARK, .3)
    for z in (6, 20, 34): box('metal', 0, 15, .9, 1.6, z, z+2, IRON, .3); [cyl('metal', (2+k*3, 1.6, z+1), .5, .5, 6, .1, BRASS, 'v') for k in range(5)]
    cyl('metal', (13, 1.8, 24), 1.2, .8, 10, .2, BRASS, 'v')
def cogitator():  # the great engine, 164 x 24 x 98
    box('metal', 0, 164, 0, 20, 0, 3, IRON, .5); box('metal', 3, 161, 0, 13, 3, 78, IRON, .6)
    for u in (2, 42, 82, 122, 162):
        x = min(max(u, 3.5), 160.5); box('metal', x-3, x+3, 2, 17, 0, 82, IRON, .6); box('metal', x-3.6, x+3.6, 1.6, 17.8, 26, 28.4, BRASS, .4); box('metal', x-3.6, x+3.6, 1.6, 17.8, 74, 77, BRASS, .4)
        lathe('metal', [(3, 0), (3.4, 1.4), (2, 3), (2.4, 5), (1, 9), (.1, 15)], 10, (x, 9, 82), BRASS)
        for z in (36, 52, 66): lathe('metal', [(1.2, 0), (1.5, .5), (1.2, 1)], 8, (x, 17, z), GOLD, 'v')
    # the bays: screens, dials, the reactor
    for k, u in enumerate((22, 62, 102, 142)):
        o = [(x, z) for x, z in arch(33, 30, 56, 9, u)]; ring('metal', [(x, min(z, 80)) for x, z in o], [(u+(x-u)*.86, 32+(min(z, 80)-30)*.9) for x, z in o], 12.6, 15.4, BRASS)
        if k in (0, 2):
            box('metal', u-12, u+12, 12.6, 14.8, 40, 60, BRASS, .5); quad('screen', [(u-10.6, 14.9, 41.4), (u+10.6, 14.9, 41.4), (u+10.6, 14.9, 58.6), (u-10.6, 14.9, 58.6)], ((k, 0), (k+1, 0), (k+1, 1), (k, 1)), GREEN)
            for j in range(4): cyl('metal', (u-8+j*5.3, 13.4, 35), 2, 1.2, 12, .2, GOLD, 'v'); cyl('smooth', (u-8+j*5.3, 14.1, 35), 1.5, .3, 10, .05, PAPER, 'v')
            cogskull(u, 13, 68, 5.4)
        elif k == 1:
            box('metal', u-13, u+13, 12.6, 15, 33, 66, BRASS, .5); quad('screen', [(u-11.6, 15.1, 34.4), (u+11.6, 15.1, 34.4), (u+11.6, 15.1, 64.6), (u-11.6, 15.1, 64.6)], ((0, 0), (1, 0), (1, 1.6), (0, 1.6)), GREEN)
        else:
            cyl('metal', (u, 13.6, 49), 12.6, 2.4, 24, .5, IRON, 'v'); ring('metal', [(u+x, 49+z) for x, z in gear(13.4, 18, .1)] + [(u+gear(13.4, 18, .1)[0][0], 49+gear(13.4, 18, .1)[0][1])], [(u+9.4*math.cos(2*math.pi*j/72), 49+9.4*math.sin(2*math.pi*j/72)) for j in range(73)], 14, 16, BRASS)
            with ext(e=.45): cyl('smooth', (u, 14.9, 49), 9, .6, 20, .1, '#48e08a', 'v')
            for j in range(8): a = j*math.pi/4; tube('metal', [(u+3*math.cos(a), 15.6, 49+3*math.sin(a)), (u+9.8*math.cos(a), 15.6, 49+9.8*math.sin(a))], .5, 5, IRON, smooth=False)
            cyl('metal', (u, 16, 49), 3.2, 1.6, 14, .3, BRASS, 'v')
    # the desk of keys, the vents and candles under it
    with at(tr(82, 15, 24), rot('x', -.26)):
        box('metal', -80, 80, -4, 8.4, -1.4, 0, BRASS, .4)
        for k in range(4): keys(-76+k*40, -50+k*40, -1.6, 6.6, 0, 13, 4); [cyl('metal', (-46+k*40+j*2.6, 1+(j % 2)*3, .8), .6, 1.6, 7, .15, RED if j % 3 == 0 else GOLD) for j in range(4)]
    for u in (22, 62, 102, 142):
        for j in range(6): box('metal', u-13, u+13, 13, 14, 5+j*2.6, 6.4+j*2.6, INK if j % 2 else IRON, .15)
    with ext(e=.4): [box('smooth', u-11, u+11, 12.6, 13.2, 6, 19, '#ff7030', 0) for u in (62, 142)]
    for u in (20, 58, 100, 146): candle(u, 20.6, 3, R.uniform(3, 7), .9)
    for j in range(7): u = 10+j*20; tube('leather', [(u, 14, 6), (u+4, 20, 1.6), (u+13, 21.5+(j % 2), 1), (u+22, 18, 1.2), (u+25, 14, 5)], .7, 6, INK if j % 2 else BLOOD)
    for u in (24, 74, 124): tube('metal', [(u, 6, 78), (u, 6, 90), (u+4, 4, 95), (u+10, 2, 96)], 1.4, 8, BRASS, rib=1)
    for u in (42, 122): seal(u, 18, 72, 26, 1.8)
    box('metal', 0, 164, 0, 14, 78, 82, IRON, .5)
def mailbox():  # a pillar box: 20 x 19 x 32, its anchor the middle of its foot
    lathe('metal', [(9.6, 0), (9.6, 2), (8.4, 2.6), (8.2, 4), (8.2, 23), (9.2, 24), (9.2, 25), (7, 28), (2, 30), (1, 31), (.2, 32)], 20, (10, 9.5, 0), RED); lathe('metal', [(8.6, 21.4), (8.8, 22), (8.6, 22.6)], 20, (10, 9.5, 0), GOLD)
    box('metal', 4.6, 15.4, 16.6, 18.4, 17.6, 20, GOLD, .3); box('metal', 5.6, 14.4, 17.9, 18.5, 18.4, 19.2, INK, 0); cogskull(10, 17.2, 11, 3.6)
def archive():  # the mailbox's shelf: 32 x 6 x 40
    box('wood', 0, 32, 0, .6, 0, 38, DARK, .15); [box('wood', u, u+1.4, 0, 6, 0, 38, OAK, .25) for u in (0, 15.3, 30.6)]; [box('wood', 0, 32, 0, 6, z, z+1.1, OAK, .2) for z in (0, 9.4, 18.8, 28.2, 37.4)]
    for i in range(2):
        for z in (1.1, 10.5, 19.9, 29.3):
            for k in range(4): cyl('parch', (3.3+i*15.3+k*3.1, 3.2, z+1.5), 1.35, 5, 8, .15, PAPER, 'v')
            for k in range(3): cyl('parch', (4.8+i*15.3+k*3.1, 3.2, z+4), 1.35, 5, 8, .15, '#c4ad7c', 'v')
def stool():
    box('wood', -7, 7, -6, 6, 12.4, 14, OAK, .5)
    for s in (-1, 1): box('wood', s*5-1, s*5+1, -5, 5, 0, 12.6, DARK, .3)
def tower(k):  # at a fifth of its size: a coordinate holds 255 at most (hall.js draws it five times larger)
    with at(np.diag([.2, .2, .2, 1.])): tower_(k)
def tower_(k):  # the hive's spires beyond the glass: 100 wide, 1000 to 1300 high; seen from above, in mist, by their crowns
    pale, dark = '#6b6660', '#4d4a46'; w = 50; z = 0
    tiers = (((420, 1), (240, .8), (170, .6), (90, .42)), ((560, 1), (260, .7), (110, .46)), ((300, 1), (430, .72), (190, .48)))[k]
    for hh, ww in tiers:
        a = w*ww; box('stone', -a, a, -a, a, z, z+hh, pale, 0)
        for side in range(4):
            with at(tr(0, 0, z), rot('z', side*math.pi/2)):
                for u in range(-2, 3): # ribs from foot to crown, pointed windows between them, each ending in a pinnacle
                    x = u*a*.5; box('stone', x-2.2, x+2.2, a, a+4.5, 0, hh+5, dark, 0); lathe('stone', [(3.4, 0), (2, 10), (.2, 30)], 4, (x, a+2, hh+5), dark)
                for u in range(4):
                    x = (u-1.5)*a*.5
                    for h in range(int(hh//30)):
                        if R.random() < .5:
                            q = a*.09; y = 8+h*30
                            with ext(e=.22): prism('smooth', [(x-q, y), (x+q, y), (x+q, y+11), (x, y+16), (x-q, y+11)], a, a+.6, 0, '#ffa64e' if R.random() < .88 else '#7cff9e')
                for f in (.5, 1): box('stone', -a-3, a+3, a-1, a+6, hh*f-5, hh*f, dark, 0)
        for s in (-1, 1):
            for q in (-1, 1): box('stone', s*a-5, s*a+5, q*a-5, q*a+5, z, z+hh+12, dark, 0); lathe('stone', [(7, 0), (4, 16), (.3, 62)], 6, (s*a, q*a, z+hh+12), dark)
        z += hh
    r = w*tiers[-1][1]; lathe('stone', [(r*.95, z), (r*.6, z+50), (r*.3, z+130), (.6, z+270)], 8, (0, 0, 0), dark)
    with ext(e=.4): lathe('smooth', [(.2, 0), (2.4, 3), (.2, 6)], 6, (0, 0, z+268), '#ff4a2a')
