# The app's own Magos in his own proportions (tools/hd_art/figures.py magos: same trunk, cowl, box, engine and arms,
# same places), redrawn for the anime view: drawn cloth in a few large folds, plain hoses, clean claws. Throne and desk:
# seat.py.
import sys, os, math, inspect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from seat import *
from seat import B, shade, ridge
ROBE, TRIM2 = '#7a1218', '#a47a36'
GU, GU2 = '#4f5462', '#747988'
def pw(x, e): return math.copysign(abs(x)**e, x)
def ease(t): t = max(0., min(1., t)); return t*t*(3-2*t)
def pleat(a, n, ph=0.): return float(ridge(a*n/(2*math.pi)+ph+.12*math.sin(2*a)))

def lap():  # from the waist over the knees, then to the floor in large folds
    def f(r, c):
        a = 2*math.pi*(1-c); F = max(0, math.cos(a))**.55; k = .3
        t = ease(r/k) if r < k else 1.; s = max(0, (r-k)/(1-k)); fall = r*(1-F)+s*F
        w = pleat(a, 10, .5)*1.7*fall**.9
        x = (10.6+1.0*t+3.6*fall+w)*pw(math.sin(a), .8); y = (7.6+F*8.2*t+2.2*fall+w)*pw(math.cos(a), .8)
        zf = 20.4-.9*(r/k)**2 if r < k else 19.5-18.9*s**.92; zb = 20.4-19.8*r
        return (x, -y if y > 0 else -max(y, -7.6), zf*F+zb*(1-F))
    p = C.Panel(30, 110, f, True)
    C.sew(p, p.V, col=ROBE, thick=.45, rows=(0, 27), shade=shade(.2)); C.sew(p, p.V, col=TRIM2, thick=.55, proud=.14, rows=(27, 29), shade=shade(.3)); return C.cloth_as(p, p.V)
def bell(s):  # the wide sleeve on the throne's arm
    path = [np.array(q, float) for q in cat([(s*9.6, 0, 29), (s*13.4, 3, 22.6), (s*13.0, 7.6, 20.9), (s*12.4, 12.4, 20.6)], 8)]
    ds = np.concatenate([[0], np.cumsum([np.linalg.norm(b-a) for a, b in zip(path, path[1:])])]); L = ds[-1]; at_ = lambda t: np.array([np.interp(t*L, ds, [q[i] for q in path]) for i in range(3)])
    def f(r, c):
        d = at_(min(1, r+.04))-at_(max(0, r-.04)); d /= np.linalg.norm(d); h = np.cross(d, (0, 0, 1)); h /= np.linalg.norm(h); o = np.cross(h, d)
        th = 2*math.pi*(c if s > 0 else 1-c); w = o*math.cos(th)+h*math.sin(th); hang = 5.4*float(ramp(r, .4, 1))**1.4*max(0, -w[2])**2.4
        return B(*(at_(r)+w*float(np.interp(r, [0, .4, .75, 1], [4.3, 4.1, 3.5, 4.0]))+np.array((0, 0, -hang))))
    p = C.Panel(20, 30, f, True); N = C.normals(p, p.V)
    if np.sum((p.V[10]-p.V[10].mean(0))*N[10]) < 0: p.V = p.V[:, ::-1]
    C.sew(p, p.V, col=ROBE, thick=.45, rows=(0, 18), shade=shade(.14)); C.sew(p, p.V, col=TRIM2, thick=.6, proud=.14, rows=(18, 19), shade=shade(.3)); return C.cloth_as(p, p.V)
def cape():  # the mantle, broad from drum to drum, open behind for the engine
    A = math.radians(122)
    def f(r, c):
        a = A-2*A*c; side = abs(math.sin(a)); w = pleat(a, 9, .5)*1.9*r**1.1
        X = np.interp(r, [0, .22, .5, 1], [6.6, 11.2, 15.6, 18.6]); Y = np.interp(r, [0, .22, .5, 1], [5.6, 7.6, 8.8, 10.2]); z = np.interp(r, [0, .22, .5, 1], [35.2, 34.2, 30.4, 22.6])
        return ((X+w)*math.sin(a), -(Y+w)*pw(math.cos(a), .85), z-1.6*r*side**2+(1.2*r**2*max(0, math.cos(a))**3))
    p = C.Panel(20, 90, f)
    C.sew(p, p.V, col=ROBE, thick=.5, rows=(0, 17), shade=shade(.2)); C.sew(p, p.V, col=TRIM2, thick=.6, proud=.15, rows=(17, 19), shade=shade(.3))
    for c in ((0, 2), (87, 89)): C.sew(p, p.V, col=TRIM2, thick=.6, proud=.15, rows=(0, 18), cols=c)
    return C.cloth_as(p, p.V)

# ---- the machine's parts, same measures, fewer and larger shapes
def hose2(P_, r=.6, col=GU, n=12, mat='leather'):
    Q = cat(P_, 9); sweep('smooth', [tuple(q) for q in Q], circ(r*1.12, 10), None, col, jit=0)
    for q in (P_[0], P_[-1]): lathe('metal', [(r*1.2, -.5), (r*1.7, -.3), (r*1.7, .3), (r*1.2, .5)], 14, tuple(q), BRASS, jit=0)
def beam2(a, b, w=1.3, t=.9, col=GU): seg(a, b, w*1.15, w*.95, GU)
def knuckle2(c, r, w=3.4, ax='v'):
    n = (0, 1, 0) if ax == 'v' else (1, 0, 0); cyl('smooth', c, r, w, 30, .5, GU2, ax)
    for k in (-1, 1): q = tuple(np.array(c)+np.array(n)*k*w/2); cyl('metal', q, r*.62, .7, 24, .2, BRASS, ax); cyl('smooth', tuple(np.array(q)+np.array(n)*k*.3), r*.26, .6, 12, .1, BLACK, ax)
def jaw2(c, d, side, L, k):
    c, d, side = (np.array(x, float) for x in (c, d, side)); Q = cat([tuple(p) for p in (c+side*.4, c+d*L*.3+side*L*.44, c+d*L*.72+side*L*.42, c+d*L*1.08+side*L*.03)], 9); n = len(Q)
    sweep('smooth', [tuple(q) for q in Q], [(-.8, -.7), (.8, -.7), (.95, .5), (0, 1.0), (-.95, .5)], None, GU2, rad=[1.45-1.15*(i/(n-1))**1.7 for i in range(n)], jit=0)
    sweep('metal', [tuple(q+side*.75) for q in Q[3:-9]], circ(.32, 6), None, BRASS, jit=0)
def pincer2(c, d, side, L=8, col=GU): jaw2(c, d, side, L, col); jaw2(c, d, -np.array(side, float), L, col)

def bone(a, b, w, col, taper=.8):  # one phalanx: a chamfered steel bar, wider than deep
    a, b = np.array(a, float), np.array(b, float); pts = [tuple(a+(b-a)*t) for t in (.1, .2, .85, .95)]
    sweep('smooth', pts, [(.62, 1), (1, .55), (1, -.55), (.62, -1), (-.62, -1), (-1, -.55), (-1, .55), (-.62, 1)], (1, 0, 0), col, rad=[w*.8, w, w*taper, w*taper*.8], jit=0)
def pin(c, r, w):  # a finger's joint: a dark drum across it, a brass cap at each end
    cyl('smooth', tuple(c), r, w, 18, .12, DARKST, 'u'); [cyl('metal', (c[0]+k*w/2, c[1], c[2]), r*.62, .22, 14, .06, BRASS, 'u') for k in (-1, 1)]
DARKST, PALE = '#2b2e39', '#8d929f'
def robot(s):  # a machine's hand, palm down on the arm: rods out of the sleeve, a wrist drum, a plated palm, four fingers of three bars, a thumb
    X = s*12.4; V0, Z = 14.6, 20.7
    cyl('smooth', (X, V0-2.6, Z), 1.25, 5.4, 18, .2, DARKST, 'v')
    for k in (-1, 1): cyl('smooth', (X+k*1.35, V0-1.6, Z+.55), .36, 5.6, 10, .08, PALE, 'v'); cyl('metal', (X+k*1.35, V0-2.4, Z+.55), .58, 2.6, 12, .12, BRASS, 'v')
    lathe('metal', [(1.5, -.45), (2.05, -.3), (2.05, .3), (1.5, .45)], 22, (X, V0-.6, Z), BRASS, 'v', jit=0)
    pin((X, V0+.9, Z), 1.3, 3.0)
    with at(tr(X, V0+3.4, Z)):  # the palm: a dark block under a steel plate, a cog let into it
        prism('smooth', [(-2.1, -.75), (2.1, -.75), (2.45, .1), (1.9, .75), (-1.9, .75), (-2.45, .1)], -1.75, 1.75, .2, DARKST, jit=0)
        prism('smooth', [(-1.75, .6), (1.75, .6), (1.4, 1.15), (-1.4, 1.15)], -1.45, 1.35, .16, PALE, jit=0)
        with at(tr(0, 0, 1.2), rot('x', math.pi/2)): ring('metal', gear(1.05, 8, .16), [(a*.45, b*.45) for a, b in gear(1.05, 8, 0)], -.22, .22, BRASS)
    for i, k in enumerate((-1.95, -.65, .65, 1.95)):
        u = X+k; l = (1.0, 1.12, 1.08, .9)[i if s > 0 else 3-i]; up = (0, .25, .1, .55)[i if s < 0 else 3-i]
        A = np.array((u, V0+5.3, Z+.25)); K = np.array((u+k*.14, V0+5.3+2.7*l, Z+1.35+up)); J = np.array((u+k*.2, V0+5.3+4.7*l, Z+.1+up*1.4)); T = np.array((u+k*.18, V0+5.3+5.3*l, Z-2.3+up*1.8))
        pin(A, .66, 1.05); bone(A, K, .56, PALE); pin(K, .58, .98); bone(K, J, .5, PALE); pin(J, .48, .86)
        sweep('smooth', [tuple(J+(T-J)*t) for t in (.12, .3, .7, 1.05)], [(1, 0), (.5, .8), (-.5, .8), (-1, 0), (-.5, -.8), (.5, -.8)], (1, 0, 0), DARKST, rad=[.4, .48, .34, .05], jit=0)
        tube('metal', [tuple(A+(0, .2, .75)), tuple((A+K)/2+(0, -.1, .72)), tuple(K+(0, -.5, .5))], .15, 6, BRASS, 4)  # the rod that pulls it
    A, K, T = (np.array(q, float) for q in ((X-s*2.3, V0+2.6, Z-.1), (X-s*4.0, V0+4.4, Z+.35), (X-s*4.1, V0+6.7, Z-1.4)))
    cyl('smooth', tuple(A), .72, 1.2, 16, .12, DARKST, 'v'); bone(A, K, .54, PALE); cyl('smooth', tuple(K), .6, 1.0, 16, .1, DARKST); cyl('metal', tuple(K+(0, 0, .55)), .36, .2, 12, .05, BRASS)
    sweep('smooth', [tuple(K+(T-K)*t) for t in (.1, .35, .7, 1.05)], [(1, 0), (.5, .8), (-.5, .8), (-1, 0), (-.5, -.8), (.5, -.8)], (0, 0, 1), DARKST, rad=[.42, .52, .36, .05], jit=0)
    for k in (-1, 1): tube('smooth', [(X+k*.7, V0-4, Z+1.5), (X+k*1.5, V0-1.2, Z+2.2), (X+k*1.7, V0+1, Z+1.9), (X+k*1.2, V0+2.6, Z+1.1)], .27, 8, BLACK, 6, jit=0)  # two cables over the wrist

src = inspect.getsource(P.magos); a, b = src.index("        BORDER = '#8f6a30'"), src.index("        lathe('leather', [(5.6, -1.2)")
src = src[:a] + "        on = [lap()]\n        sdf('cloth', trunk, (-15, -9, 18), (15, 9, 37), .5, RED, ratio=.3)\n        on += [bell(-1), bell(1), cape()]; see = Seen(*on); BORDER = TRIM2\n" + src[b:]
def cut(s, was, now): assert s.count(was) == 1, (s.count(was), was); return s.replace(was, now)
i = src.index("        for k in range(6): u = (k-2.5)*.75; hose("); j = src.index("        # the breast:")  # a beard of four large hoses for six thin ones
src = src[:i] + "        for k in range(4): u = (k-1.5)*1.15; hose([(u, 5.0, hz-3.6), (u*1.3, 9.2, hz-5.0), (u*1.6, max(10.4, see.front(u*1.6, hz-8)+1.3), hz-8), (u*2.2, max(11, see.front(u*2.2, hz-12)+1), hz-12.2), (u*1.5, 10.6, hz-14.6)], .72, GU if k % 2 else BLACK)\n" + src[j:]
_i = src.index("            cyl('metal', (s*12.4, 15.4, 20.4)"); _j = src.index('        # the engine on its back'); src = src[:_i]+'            robot(s)\n'+src[_j:]
ns = {**vars(P), **globals(), 'RED': ROBE, 'STEEL': GU2, 'IRON': '#2f323d', 'INK': '#1b1a22', 'GUN': GU, 'Seen': C.Seen, 'hose': hose2, 'beam': beam2, 'knuckle': knuckle2, 'jaw': jaw2, 'pincer': pincer2}
for k in ('GREEN', 'flame', 'skull'):
    if k not in ns: ns[k] = getattr(P, k)
_h = "hose([(s*4.4, 9.6, 21), (s*8, 12.6, 17.6), (s*11.4, 9, 20), (s*12.4, 2, 26)], .85, STEEL, 12, 'metal'); "
src = cut(src, _h, '')  # it would run across the open sleeves
ns['chain'] = P.chain
_e = "        box('metal', -8, 8, -7.6, -3.6, 25, 37, IRON, .8, seg=2)\n"
src = cut(src, _e, _e+"        [box('metal', s*6-.7, s*6+.7, -8.1, -7.2, 26, 36, BRASS, .2) for s in (-1, 1)]\n        with at(tr(0, -7.7, 31)): ring('metal', gear(3.9, 10, .2), [(a*.6, b*.6) for a, b in gear(3.9, 10, 0)], -.5, .4, BRASS)\n")
exec(src, ns); magos_old = ns['magos']

if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--')+1]
    model('MAGOS', magos_old, (36000, 3500), None, figure=True)
    model('THRONE', throne, (6750, 900), (2, 38, 0, 24, 0, 40))
    model('LORD_DESK', lord_desk, (9300, 1200), (0, 88, 0, 26, 0, 22))
    write(out)
