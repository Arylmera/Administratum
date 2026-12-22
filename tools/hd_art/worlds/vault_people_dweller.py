# The dweller's legs and boots, and the two figures: standing, and seated at the desk, its hands on the keys.
from vault_people_body import *

def legs(P, part, col=SUIT, suit=2/4, r=(2.4, 1.75, 1.35)):
    """P: per side (hip, knee, ankle) in Blender's axes"""
    hz = P[0][0][2]
    def f(X):
        q = ell(X, (0, P[0][0][1]+.1, hz-.1), (4.1, 2.9, 2.3))
        for H, K, A in P:
            H, K, A = map(np.array, (H, K, A)); ax = (A-H)/np.linalg.norm(A-H); u = (A-K)/np.linalg.norm(A-K)
            o = smin(cap(X, H, K, r[0], r[1]), cap(X, K, A, r[1]+.08, r[2]), .5)
            a = sum((X[i]-K[i])*ax[i] for i in range(3)); o = o - .2*np.sin(a*4+X[0]*1.3)*g(a, 0, 1.5)  # the knee
            b = sum((X[i]-A[i])*u[i] for i in range(3)); o = o - .28*np.sin(b*4.2+X[1]*1.2)*g(b, -2.0, 1.2)  # heaped over the boot
            th = sum((X[i]-H[i])*(K[i]-H[i]) for i in range(3))/np.linalg.norm(K-H); o = o - .15*np.sin((th-X[0]*np.sign(H[0]))*3)*g(th, 2.0, 1.4)  # the crotch's folds
            seam = sum((X[i]-H[i])*ax[i] for i in range(3))
            o = o - .1*g(X[0]-(H[0]+(A[0]-H[0])*np.clip(seam/np.linalg.norm(A-H), 0, 1))-np.sign(H[0])*1.9, 0, .22)  # the side seam
            q = smin(q, o, .6)
        return q
    pts = np.array([p for leg in P for p in leg])
    with ext(tint=suit): sdf('cloth', f, pts.min(0)-4, pts.max(0)+4, .34, col, part=part, ratio=.05)

def boot(x, y, part, col=BOOT):
    with ext(part=part):
        def up(X):
            o = smin(cap(X, (x, y+.3, 2.0), (x, y-2.1, 1.5), 1.55, 1.35), cap(X, (x, y+.3, 2.0), (x, y+.3, 5.4), 1.6, 1.62), .7)
            o = o - .12*np.sin(X[2]*5+X[1])*g(X[2], 3.0, .7)
            return smax(smax(o, .8-X[2], .2), X[2]-5.6, .2)
        sdf('leather', up, (x-2.6, y-4.4, .4), (x+2.6, y+2.8, 6.2), .22, col, ratio=.09)
        def sole(X): return smax(cap([X[0], X[1], 0*X[2]+.55], (x, y+.5, .55), (x, y-2.2, .55), 1.8, 1.65), np.abs(X[2]-.55)-.55, .2)
        sdf('leather', sole, (x-2.6, y-5, -.2), (x+2.6, y+3, 1.5), .22, '#18140f', ratio=.07)
        tube('leather', [uv((x-1.7, y+.3, 4.9)), uv((x, y-1.45, 4.9)), uv((x+1.7, y+.3, 4.9))], .26, 5, '#241a12', 4)
        for k in range(3): tube('metal', [(x-.7, -(y-1.25+k*.05), 3.1+k*.6), (x+.7, -(y-1.25+k*.05), 3.1+k*.6)], .14, 4, CHROME, smooth=False)

def upper():
    torso(); mark(); ranks(); face()

def scribe():
    def part(P): o = np.zeros((len(P), 4)); o[:, 3] = .8*ramp(-P[:, 2], -18, -4); return o
    legs([((s*2.15, .15, 19.8), (s*2.5, -.15, 11.4), (s*2.75, .3, 3.6)) for s in (-1, 1)], part)
    for s in (-1, 1): boot(s*2.8, .2, (0, 0, 0, .8))
    upper()
    for s in (-1, 1):
        E, Wr = (s*7.0, 1.1, 24.0), (s*6.9, -.5, 18.2)
        arm((s*5.0, .35, 29.3), E, Wr, 1., s)
        if s < 0: computer(E, Wr, s, 1.)

def stool():
    lathe('metal', [(3.6, 0), (3.9, .5), (1.2, 1.1), (.9, 9.8), (1.6, 10.8), (.9, 11.4)], 18, (0, -.6, 0), STEEL)
    lathe('leather', [(.6, 11.2), (4.7, 11.4), (5.1, 12.2), (4.8, 13.1), (.1, 13.3)], 20, (0, -.6, 0), '#2e4a7a')
    with ext(e=0): lathe('metal', [(2.1, 0), (2.35, .2), (2.1, .4)], 18, (0, -.6, 4.6), YELLOW)

def scribe_sit():
    dz = -4.2
    legs([((s*2.25, .3, 15.4), (s*3.0, -8.2, 15.2), (s*3.2, -8.7, 3.6)) for s in (-1, 1)], None)
    for s in (-1, 1): boot(s*3.2, -8.7, STILL)
    with at(tr(0, 0, dz)): upper()
    for s in (-1, 1):
        S = (s*5.0, .35, 29.3+dz); E, Wr = (s*6.6, -2.8, 20.8), (s*3.5, -8.6, 21.2)
        arm(S, E, Wr, 0., s, .55, dz=0.)
        if s < 0: computer(E, Wr, s, 0.)
    stool()
