# The humans: an old face with real eyes and lids, a sleeve with its cuff and hand, a shoe.
from darwin_people_parts import *
TAN, WHITE = '#c09078', '#e4ded2'

def face(z, skin=TAN, brow=WHITE, k=1.):
    """an old man's face looking south, its chin at z; brows heavy, nose big"""
    def f(X):
        Y = [np.abs(X[0]), X[1], X[2]-z]
        q = smin(ell(Y, (0, .2, 5.6), (2.85, 3.2, 3.6)), ell(Y, (0, -1, 2.5), (2.15, 2.0, 2.5)), 1)
        q = smin(q, cap(Y, (.35, -2.75, 5.35), (2.0, -2.15, 5.1), .5*k, .38*k), .35)
        q = smin(q, cap(Y, (0, -2.8, 4.8), (0, -3.75, 3.35), .32, .6), .3)
        q = smin(q, ell(Y, (.5, -3.4, 3.2), (.45, .42, .35)), .12)
        q = smin(q, cap(Y, (1.3, -2.0, 3.55), (2.2, -.8, 3.95), .42, .4), .45)
        q = smax(q, -ell(Y, (1.08, -3.05, 4.4), (.7, .75, .5)), .2)
        q = smax(q, -ell(Y, (1.85, -2.0, 2.5), (.5, .7, .9)), .4)
        for h in (6.6, 7.3): q = q+.07*g(X[2]-z, h, .14)*g(X[0], 0, 1.8)*(X[1] < -1.5)
        return smin(q, ell(Y, (2.85, .5, 4.0), (.45, .8, 1.15)), .15)
    def col(P):
        a, y, h = np.abs(P[:, 0]), P[:, 1], P[:, 2]-z; c = np.tile(hexc(skin), (len(P), 1))
        c *= (1-.35*np.exp(-(((a-1.1)/.6)**2+((h-4.0)/.3)**2+((y+2.8)/.8)**2)))[:, None]
        red = np.exp(-((a/.6)**2+((h-3.3)/.6)**2+((y+3.6)/.6)**2))[:, None]; return c*(1-red*.4)+hexc('#a85848')*red*.4
    with ext(part=(1, 0, 0, 0)):
        S(f, (-3.7, -4.8, z-.6), (3.7, 4, z+9.8), .17, 1300, colf=col, mat='smooth')
        S(lambda X: cap(X, (0, .5, z-2.8), (0, .2, z+2.2), 1.75, 1.9), (-2.6, -2.2, z-5), (2.6, 3, z+4.6), .25, 90, skin, mat='smooth')
        for s in (-1, 1):
            ball('smooth', s*1.08, 2.45, z+4.38, .52, '#d8d0c4', 8, 6); ball('smooth', s*1.04, 2.9, z+4.36, .25, '#283848', 6, 4)
            for dz, t in ((.36, .2), (-.42, .15)):
                tube('smooth', [(s*(1.08+dx), y, z+4.38+dz*(1-abs(dx))) for dx, y in ((-.62, 2.65), (0, 3.06), (.66, 2.6))], t, 5, skin, 3, jit=0)
            lock((s*.3, -3.25, z+5.3), (s*2.45, -2.4, z+4.75), .34, hexc(brow)[0], 0, mat='cloth')

def sleeve(Sh, E, Wr, i, k, col, cuff=None, curl=.9, r=(2.35, 1.85, 1.4), side=None, hk=.95):
    Sh, E, Wr = V3(Sh), V3(E), V3(Wr); u = (E-Sh)/np.linalg.norm(E-Sh); w = (Wr-E)/np.linalg.norm(Wr-E); ax = (u+w)/np.linalg.norm(u+w)
    def f(X):
        q = smin(cap(X, Sh, E, r[0], r[1]+.15), cap(X, E, Wr-w*.5, r[1]+.15, r[2]+.2), .7)
        a = sum((X[j]-E[j])*ax[j] for j in range(3)); c = sum((X[j]-E[j])*(u[j]-w[j]) for j in range(3))
        q = q-.24*np.sin(a*3.4+c*1.1)*g(a, 0, 1.9)
        b = sum((X[j]-Wr[j])*w[j] for j in range(3)); return smax(q-.12*np.sin(b*4.2+c)*g(b, -2.2, 1.0), b+.5, .15)
    P = np.array([Sh, E, Wr]); pt = weight(i, Sh, 1, 5, k); q = [0, 0, 0, 0]; q[i] = k
    S(f, P.min(0)-3.2, P.max(0)+3.2, .3, 420, col, part=pt)
    with ext(part=tuple(q)):
        tube('cloth', [uv(Wr-w*.75), uv(Wr+w*.05)], r[2]+.02, 10, cuff or col, 1, smooth=False)
        for j in range(2): ball('metal', *uv(E+(Wr-E)*(.72+j*.1)+V3((np.sign(Sh[0])*(r[2]+.25), 0, 0))), .26, BRASSD, 6, 4)
    hand(Wr-w*.1, w, (-np.sign(Sh[0]), 0, .25) if side is None else side, curl, hk, weight(i, (0, 0, 999), 0, 1, k))

def shoe(x, y, col='#1c1612', part=None):
    def up(X): return smax(smin(cap(X, (x, y+.3, 2.2), (x, y-2.6, 1.4), 1.7, 1.35), cap(X, (x, y+.2, 2.2), (x, y+.3, 3.8), 1.6, 1.55), .6), .75-X[2], .2)
    S(up, (x-3, y-5, .4), (x+3, y+3, 6), .24, 220, col, part=part, mat='leather')
    def sole(X): return smax(cap([X[0], X[1], 0*X[2]+.5], (x, y+.7, .5), (x, y-2.7, .5), 1.9, 1.6), np.abs(X[2]-.45)-.42, .2)
    S(sole, (x-3, y-5.5, -.2), (x+3, y+3.5, 1.4), .24, 90, '#0c0a08', part=part, mat='leather')
