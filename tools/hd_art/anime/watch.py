# The night watchman of the anime cast: a tall inquisitor in a long coat, a high collar, a short cape and a wide high
# hat, the face in the hat's shade behind a scarf; a slender lantern on a staff, his other hand on his sword. Garments
# drawn as in people.py (copied and adapted), few large folds. Uses tools/hd_art's kit, unchanged.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from kit import *
import cloth as C, figures as P
from figures import ramp, STAFF
from furniture import BRASS, GOLD, IRON, DARK, flame
SH = 31.8; WAIST = 22.; K = .3  # the arms' turning height (ui/hd/figures.js); how much they swing with the walk
COAT, LINING, CAPE, TRIM = '#302d38', '#6a1814', '#77221b', '#9c7a3c'
GLOVE, LEATHER, BOOT, STEEL_, HAT = '#3a2519', '#4d301d', '#2a1d1c', '#596270', '#28242e'
def ridge(x): x = x - np.floor(x); return np.where(x < .68, x/.68, (1-x)/.32)*2-1  # a pleat: a long face and a short one
def lerp(T, z): return [np.interp(z, [t[0] for t in T], [t[i] for t in T]) for i in range(1, len(T[0]))]
def hem(): return lambda V: np.stack([np.zeros(len(V))]*3+[ramp(-V[:, 2], -WAIST*.95, -.5)], 1)
def shade(k, to=None): return lambda W: np.where(np.arange(len(W))[:, None] < len(W)//2, 1., np.ones((1, 3))*k if to is None else to)
BODY = [(3, 8.2, 6.2), (10, 6.5, 5.0), (17, 5.0, 3.9), (22, 4.1, 3.2), (26, 5.2, 3.7), (29.5, 6.5, 3.9), (31.5, 5.8, 3.4), (33.2, 3.0, 2.6)]  # height, half width, half depth
def coat_at(a, z, out=0.):  # the coat's face at the angle a (0: before)
    rx, ry = lerp(BODY, z); k = np.clip((WAIST-1-z)/18, 0, 1)**1.1; f = ridge(a*7/(2*math.pi)+.2*math.sin(a*2)+.12)*1.3*k
    return (float((rx+f+out)*math.sin(a)), float(-(ry+f*.9+out)*math.cos(a)+.6*k*max(0, -math.cos(a))), float(z))
def coat():
    top = 33.2; n = 22; m = 58
    def f(r, c):
        u = 1-c; a0 = None
        low = 3.0; a_ = 2*math.pi*u; low += -1.0*max(0, -math.cos(a_))**2+.8*max(0, math.cos(a_))  # longer behind
        z = top-r*(top-low); w = float(np.clip((WAIST-z)/17, 0, 1)); o1 = math.radians(2+27*w); o2 = math.radians(2+19*w); a = o1+(2*math.pi-o1-o2)*u
        return coat_at(a, z)
    p = C.Panel(n, m, f)
    C.sew(p, p.V, 'leather', COAT, thick=.4, rows=(0, n-2), part=hem(), shade=shade(1, (hexc(LINING)/hexc(COAT))[None]))
    C.sew(p, p.V, 'cloth', TRIM, thick=.45, proud=.14, rows=(n-2, n-1), part=hem())
    for c in ((0, 1), (m-2, m-1)): C.sew(p, p.V, 'cloth', TRIM, thick=.45, proud=.14, rows=(0, n-1), cols=c, part=hem())
def boot(s):  # a leg from the thigh, a tall boot with its turned top, a strap
    x = s*2.7; fy = -1.0 if s < 0 else .5; K_ = (s*2.4, -.1, 12.5); F = (x*1.05, fy)
    sdf('cloth', lambda X: cap(X, (s*1.9, .1, 21), K_, 2.25, 1.5), (s*2.2-3, -3, 10), (s*2.2+3, 3, 24), .35, '#2a272e', part=hem(), ratio=.35)
    def f(X): return smax(smin(cap(X, K_, (F[0], F[1], 1.7), 1.75, 1.25), smin(ell(X, (F[0], F[1]-1.3, .8), (1.25, 2.3, .95)), ell(X, (F[0], F[1], 1.2), (1.3, 1.45, 1.35)), .5), .7), -X[2]+.1, .15)
    sdf('leather', f, (F[0]-3.4, F[1]-4.5, 0), (F[0]+3.4, F[1]+3.4, 15), .38, BOOT, part=hem(), ratio=.45)
    with ext(part=(0, 0, 0, .5)): lathe('leather', [(1.75, -.9), (2.25, -.6), (2.45, 1.0), (1.95, 1.2), (1.6, .6)], 20, (K_[0], -K_[1], 11.9), LEATHER, jit=0)
def arm(s, S, E, W):  # a sleeve, a deep turned cuff, the gloved hand
    S, E, W = (np.array(q, float) for q in (S, E, W)); d = (W-E)/np.linalg.norm(W-E); path = [np.array(q) for q in cat([tuple(S), tuple(E), tuple(W)], 9)]; n = len(path)
    def part(V): w = K*ramp(np.linalg.norm(V-S, axis=1), 1, 4); z = 0*w; return np.stack([z, w if s < 0 else z, w if s > 0 else z, z], 1)
    t = np.linspace(0, 1, n); rad = np.interp(t, [0, .2, .48, .58, .8, 1], [2.0, 2.05, 1.6, 1.65, 1.35, 1.3]); flip = lambda q: (q[0], -q[1], q[2])
    def tube_(i0, i1, r, col, mat='leather'):
        b = CUR[0]; k = len(b.p); sweep(mat, [flip(q) for q in path[i0:i1]], circ(1, 12), None, col, rad=r, jit=0); b.p[k:] = [part(V) for V in b.v[k:]]
    tube_(0, n, list(rad), COAT)
    i = int(n*.7); r = list(np.linspace(1.62, 2.0, n-i)); tube_(i, n, r, '#25222c'); tube_(n-3, n, [v+.16 for v in r[-3:]], TRIM, 'cloth'); pass
    with ext(part=(0, K, 0, 0) if s < 0 else (0, 0, K, 0)): P.hand(W+d*1.3, d, (-s, 0, .25) if s < 0 else (0, 0, 1), 1.7, GLOVE)
    return d
def capelet():  # short, falling longer behind and over his left side
    n, m = 14, 64; gap = math.radians(20)
    def f(r, c):
        a = gap+(2*math.pi-2*gap)*(1-c); q = math.sin(min(1, r*1.55)*math.pi/2); drop = max(0, (r-.3)/.7); back = max(0, -math.cos(a))
        L = 3.6+6.6*back**3+1.6*abs(math.sin(a))**4+2.4*max(0, -math.sin(a))**2
        w = ridge(a*6/(2*math.pi)+.3)*.75*drop; x = (2.9+6.0*q+1.1*drop+w)*math.sin(a); y = -(2.8+2.2*q+1.2*drop+w)*math.cos(a)+.1; return (x, y, 34.3-2.0*q**2-drop*L)
    p = C.Panel(n, m, f)
    def lift(V): x = np.abs(V[:, 0]); w = K*.6*ramp(x, 4.5, 9.5); z = 0*w; return np.stack([z, np.where(V[:, 0] < 0, w, 0), np.where(V[:, 0] > 0, w, 0), z], 1)
    C.sew(p, p.V, 'cloth', CAPE, thick=.4, rows=(0, n-2), cols=(1, m-2), part=lift, shade=shade(.4))
    C.sew(p, p.V, 'cloth', TRIM, thick=.45, proud=.14, rows=(n-2, n-1), part=lift)
    for c in ((0, 1), (m-2, m-1)): C.sew(p, p.V, 'cloth', TRIM, thick=.45, proud=.14, rows=(0, n-2), cols=c, part=lift)
def collar():  # standing high behind the head, open before, its lining red
    n, m = 7, 48; gap = math.radians(42)
    def f(r, c):
        a = gap+(2*math.pi-2*gap)*(1-c); back = (1-math.cos(a))/2; t = 1-r; R_ = 3.1+1.5*t**1.5*(.5+.5*back)+.9*t*(1-back)
        return (R_*1.08*math.sin(a), -R_*math.cos(a)+.3, 32.8+t*(2.3+2.9*back))
    p = C.Panel(n, m, f)
    C.sew(p, p.V, 'leather', COAT, thick=.45, shade=shade(1, (hexc(LINING)/hexc(COAT))[None]))
    C.sew(p, p.V, 'cloth', TRIM, thick=.55, proud=.13, rows=(0, 1))
def belt():
    rx, ry = lerp(BODY, WAIST); sweep('leather', [((rx+.4)*math.sin(a), (ry+.4)*math.cos(a), WAIST+.5*math.sin(a)) for a in np.linspace(0, 2*math.pi, 33)[:-1]], [(-.35, -.95), (.35, -.95), (.35, .95), (-.35, .95)], (0, 0, 1), LEATHER, closed=True, jit=0)
    with at(tr(.2, ry+.95, WAIST)): ring('metal', [(-1.35, -1.25), (1.35, -1.25), (1.35, 1.25), (-1.35, 1.25), (-1.35, -1.25)], [(-.65, -.6), (.65, -.6), (.65, .6), (-.65, .6), (-.65, -.6)], -.2, .35, GOLD)
    with at(tr(4.1, 2.9, WAIST-2.2), rot('z', -.6)): box('leather', -1.2, 1.2, -.3, 1.1, -1.7, 1.3, '#3a2416', .5); box('leather', -1.35, 1.35, -.35, 1.35, .3, 1.5, LEATHER, .35); cyl('metal', (0, 1.4, .5), .35, .3, 10, .1, BRASS, 'v')
    for s, l in ((-.45, 4.6), (.5, 3.4)):  # one purity seal: two strips of old parchment under its wax
        with at(tr(-2.9+s, ry+.9, WAIST-1.2), rot('y', s*.3)): quad('parch', [(-.55, .25, -l), (.55, .25, -l), (.55, .15, 0), (-.55, .15, 0)], ((.52, .1), (.62, .1), (.62, .45), (.52, .45)), '#a8966e', True)
    cyl('smooth', (-2.9, ry+1.25, WAIST-1.1), .9, .5, 12, .2, '#7e1a14', 'v')
def head():
    with ext(part=(1, 0, 0, 0)):
        def skull(X):
            o = smin(ell(X, (0, -.1, 36.6), (2.35, 2.5, 2.55)), ell(X, (0, -.9, 35.1), (1.65, 1.65, 1.6)), .8); return smin(o, cap(X, (0, -2.4, 36.2), (0, -2.85, 35.6), .1, .2), .3)
        def skin(V): return hexc('#8e6256')[None]*(1-.62*ramp(V[:, 2], 36.4, 37.2))[:, None]  # the hat's shade over the brow
        sdf('smooth', skull, (-3.2, -3.6, 33.2), (3.2, 3.2, 39.6), .26, colf=skin, ratio=.35)
        for s in (-1, 1):  # two calm eyes, narrow, under a level lid
            with ext(e=0): prism('smooth', [(s*.5, 36.45), (s*.75, 36.68), (s*1.5, 36.72), (s*1.62, 36.55), (s*1.15, 36.33)][::s], 2.0, 2.66, 0, '#c9a878', jit=0)
            prism('smooth', [(s*.92, 36.34), (s*.86, 36.66), (s*1.12, 36.72), (s*1.2, 36.34)][::s], 2.1, 2.71, 0, '#3a2418', jit=0)
            prism('smooth', [(s*.42, 36.55), (s*.75, 36.82), (s*1.6, 36.88), (s*1.85, 36.68), (s*1.45, 36.66), (s*.8, 36.62)][::s], 2.05, 2.74, 0, '#1a1114', jit=0)
        def mask(X):  # the scarf drawn up over mouth and chin, wound round the neck
            a = np.arctan2(X[0], -X[1]); f = .1*np.sin(3*a+X[2]*2.2)
            face_ = smax(ell(X, (0, -.55, 34.6), (2.55, 2.85, 2.1)), X[2]-35.85+.14*np.abs(X[0])-.0, .2)
            q = np.sqrt(X[0]**2+(X[1]-.2)**2)-2.35; roll = np.sqrt(q**2+((X[2]-33.7+.45*np.cos(a))*.8)**2)-1.0
            return smin(face_, roll, .6)+f*.5
        sdf('cloth', mask, (-4.5, -5, 31), (4.5, 5, 37.5), .28, '#7d7062', ratio=.4)
        for pts, w in (  # silver locks from under the hat
                (((-2.2, 1.0, 38.8), (-2.75, 1.2, 36.6), (-2.5, 1.9, 33.8)), .95), (((2.2, .8, 38.8), (2.7, .8, 36.8), (2.75, 1.3, 35.2)), .85),
                (((-1.0, -2.2, 38.6), (-1.5, -3.0, 36.4), (-1.0, -3.2, 34.2)), 1.3), (((.8, -2.2, 38.6), (1.1, -3.0, 36.6), (1.9, -2.9, 34.8)), 1.25), (((0, -2.4, 38.6), (-.1, -3.1, 36.2), (.3, -3.3, 33.6)), 1.2)):
            Q = cat(pts, 6); n = len(Q); sweep('smooth', Q, [(.75*w, 0), (.3*w, .42*w), (-.3*w, .42*w), (-.75*w, 0), (0, -.25*w)], (0, 1, 0), '#aeb2be', rad=[max(.05, 1-(i/(n-1))**2) for i in range(n)], jit=0)
def hat():  # a wide brim, low before the eyes, one side turned up; a tall crown leaning back
    with ext(part=(1, 0, 0, 0)):
        zb = 39.1; n, m = 8, 48
        def f(r, c):
            a = 2*math.pi*(1-c); cs, sn = math.cos(a), math.sin(a); R_ = 6.6-.6*max(0, cs)+.4*max(0, -cs); rr = 3.4+r*(R_-3.4)
            z = zb+.35-r**1.5*(.7*max(0, cs)**2+1.5*max(0, -cs)**2+.35)+r**2*(1.7*max(0, sn)**2+.35*max(0, -sn)**2)
            return (rr*sn, -rr*cs+.2, z)
        p = C.Panel(n, m, f, True)
        C.sew(p, p.V, 'leather', HAT, thick=.62, shade=shade(.45))
        with at(tr(0, -.2, zb), rot('x', .09), rot('y', .05), sc(.94, .94, 1)):
            lathe('leather', [(3.75, -.4), (3.6, 1.4), (3.2, 3.4), (2.95, 5.0), (2.7, 5.5), (1.7, 5.75), (.05, 5.35)], 36, (0, 0, 0), HAT, jit=0)
            lathe('leather', [(3.82, .15), (3.98, .3), (3.8, 1.55), (3.62, 1.65)], 36, (0, 0, 0), LINING, jit=0)
            with at(tr(0, 3.9, .95)): ring('metal', [(-1, -.95), (1, -.95), (1, .95), (-1, .95), (-1, -.95)], [(-.45, -.45), (.45, -.45), (.45, .45), (-.45, .45), (-.45, -.45)], -.2, .2, GOLD)
def lantern():
    X, Y = STAFF; L = X+4.4
    with ext(part=(0, 0, K, 0)):
        tube('wood', [(X, Y, 0), (X, Y, 45.6)], .5, 10, DARK, smooth=False)
        for z, h in ((.15, 2.0), (20.5, .8), (26.4, .8), (44.2, 1.3)): lathe('metal', [(.52, 0), (.72, .15), (.72, h-.15), (.52, h)], 12, (X, Y, z), BRASS)
        lathe('metal', [(.6, 0), (.75, .35), (.2, 1.3), (.02, 2.0)], 10, (X, Y, 45.4), IRON)
        tube('metal', [(X, Y, 44.4), (X+1.2, Y, 46.3), (X+3.1, Y, 46.8), (L, Y, 45.6), (L, Y, 44.5)], .3, 8, IRON, 6)
        tube('metal', [(X, Y, 41.6), (X+1.8, Y, 43.4), (X+2.5, Y, 46.75)], .18, 6, IRON, 5)
        for i in range(4):
            a = i*math.pi/2+math.pi/4; tube('metal', [(L+1.25*math.cos(a), Y+1.25*math.sin(a), 35.7), (L+1.45*math.cos(a), Y+1.45*math.sin(a), 41.4)], .2, 6, IRON, smooth=False)
        lathe('metal', [(.1, 33.8), (.35, 34.3), (.3, 34.8), (1.5, 35.4), (1.55, 35.9), (.9, 36.1)], 16, (L, Y, 0), BRASS)
        lathe('metal', [(1.5, 41.2), (2.05, 41.35), (1.5, 42.1), (.6, 43.3), (.35, 43.6), (.45, 44.1), (.15, 44.5)], 16, (L, Y, 0), IRON)
        flame(L, Y, 36.3, 1.45)
def sword(G):  # G: where his left hand grips it (Blender's axes)
    R_ = rot('x', .55) @ rot('y', .1); piv = np.array(G)-R_[:3, :3] @ np.array((0, 0, 1.9))
    with at(tr(piv[0], -piv[1], piv[2]), R_):
        length = piv[2]/(math.cos(.55)*math.cos(.1))-1.2
        box('leather', -.75, .75, -.35, .35, -length, -1, '#241719', .25); box('smooth', -.9, .9, -.48, .48, -length-.6, -length+1.6, TRIM, .25); box('smooth', -.9, .9, -.48, .48, -3.2, -1, TRIM, .2)
        tube('metal', [(-2.8, 0, -.9), (-1.2, 0, -.4), (1.2, 0, -.4), (2.8, 0, -.9)], .42, 8, GOLD, 5)
        tube('leather', [(0, 0, -.3), (0, 0, 3.7)], .48, 10, LINING, smooth=False); lathe('metal', [(.35, 3.6), (.72, 4.0), (.68, 4.5), (.12, 5.0)], 12, (0, 0, 0), GOLD)
    with ext(part=(0, 0, 0, 0)): tube('leather', [(-3.6, 1.6, WAIST-.8), (-6.6, 3.2, 20.2), (piv[0]+.3, -piv[1]-.4, piv[2]-2.4)], .35, 6, LEATHER, 5)
def watch():
    boot(-1); boot(1); coat(); belt()
    # the right hand on the staff: the wrist placed so the grip closes round it
    X, Y = STAFF; grip = np.array((X, -Y, 23.4)); S = np.array((6.3, .2, 30.0)); E = np.array((9.8, -3.6, 24.4)); d = np.array((0, -1., 0))
    for _ in range(30): W = grip-d*3.4-np.cross(d, (0, 0, 1))*1.0; d = (W-E)/np.linalg.norm(W-E)
    arm(1, S, E, W)
    assert abs((W+d*3.4+np.cross(d, (0, 0, 1)))[0]-X) < .25, ('the staff is not in his hand', W, d)
    S, E, W = (-6.3, .2, 30.0), (-10.2, 1.4, 24.6), (-9.4, -2.6, 21.6); dl = arm(-1, S, E, W)
    sword(np.array(W)+dl*3.2+np.array((0, 0, -.5)))
    capelet(); collar()
    # the clasp at the throat and one plate on his sword-arm's shoulder
    for s in (-1, 1): cyl('metal', (s*2.55, 4.25, 31.9), .85, .6, 16, .2, GOLD, 'v')
    tube('metal', [(-2.5, 4.55, 31.8), (0, 4.75, 30.7), (2.5, 4.55, 31.8)], .24, 8, GOLD, 8)
    for i, z in enumerate((29.0, 26.4)): a = .28-.08*i; q = coat_at(a, z, .25); cyl('metal', (q[0], -q[1], z), .62, .5, 12, .15, BRASS, 'v')
    with ext(part=(0, .2*K, 0, 0)), at(tr(-7.0, .1, 31.7), rot('y', -.62), sc(.95, 1.25, .7)):  # one plate, rimmed, on his sword-arm's shoulder
        lathe('metal', [(2.6, 0), (2.75, .25), (2.55, 1.0), (1.8, 2.0), (.9, 2.5), (.05, 2.65)], 24, (0, 0, 0), STEEL_, jit=0)
        lathe('metal', [(2.72, -.1), (2.98, .1), (2.82, .5), (2.62, .55)], 24, (0, 0, 0), TRIM, jit=0); lathe('metal', [(.5, 2.45), (.4, 2.95), (.05, 3.15)], 10, (0, 0, 0), TRIM, jit=0)
    head(); hat(); lantern()
if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]
    model('watch', watch, (15000, 2400), None, figure=True)
    write(out)
