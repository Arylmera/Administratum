# The head: a real face (sockets, eyes under lids, brows, nose, lips, ears) and combed hair in locks.
from vault_people_parts import *
from figures import dirs

HZ = 36.4  # the head's middle, standing; its chin at HZ-4.3
HEAD = (1, 0, 0, 0)

def skin_field(wide=1.):
    def f(X):
        A = np.abs(X[0])/wide; Y = [A, X[1], X[2]-HZ]
        q = smin(ell(Y, (0, .3, .7), (2.95, 3.2, 3.45)), ell(Y, (0, -.9, -2.0), (2.1, 2.1, 2.35)), 1.1)
        q = smin(q, ell(Y, (0, -2.35, -3.55), (.95, .75, .72)), .6)  # the chin
        q = smin(q, cap(Y, (.35, -2.75, .9), (1.9, -2.2, .85), .42, .34), .5)  # the brow
        q = smax(q, -ell(Y, (1.15, -3.15, .2), (.85, .7, .52)), .35)  # the sockets
        q = smin(q, cap(Y, (0, -2.8, .35), (0, -3.5, -1.05), .24, .42), .3)  # the nose, its wings
        q = smin(q, ell(Y, (.4, -3.05, -1.15), (.36, .42, .3)), .2)
        q = smin(q, cap(Y, (1.2, -2.3, -.85), (2.3, -1.2, -.4), .55, .45), .7)  # the cheek
        q = smin(q, cap(Y, (0, -2.95, -2.12), (.95, -2.55, -2.14), .28, .14), .16)  # the lips and the line between them
        q = smin(q, cap(Y, (0, -2.82, -2.6), (.75, -2.5, -2.45), .32, .15), .16)
        q = smax(q, -cap(Y, (0, -3.2, -2.36), (1.05, -2.6, -2.3), .11, .08), .08)
        ear = smax(ell(Y, (2.92, .5, -.2), (.42, .72, 1.05)), -ell(Y, (3.3, .3, -.15), (.3, .38, .6)), .15)
        q = smin(q, ear, .25)
        return smin(q, cap(Y, (0, .6, -2), (0, .8, -6.2), 1.55, 1.7), .7)  # the neck
    return f

def face(wide=1., hair=HAIR, hair2=HAIR2, style='combed', brow=None):
    f = skin_field(wide)
    def col(V):
        A = np.abs(V[:, 0])/wide; y = V[:, 1]; z = V[:, 2]-HZ
        c = np.tile(hexc(SKIN), (len(V), 1))
        lip = (y < -2.3) & (((A/1.1)**2+((z+2.33)/.46)**2) < 1); c[lip] = hexc(LIP)
        c *= 1+(.09*g(A, 1.8, .7)*g(z, -.9, .6)*(y < -1.5))[:, None]*np.array((1, -.3, -.3))  # a little blood in the cheek
        return c
    with ext(part=HEAD): sdf('smooth', f, (-4.2, -4.8, HZ-6.6), (4.2, 4.2, HZ+4.8), .17, colf=col, ratio=.1)
    with ext(part=HEAD):
        for s in (-1, 1):
            x = s*1.15*wide
            lathe('smooth', [(.05, -.34), (.56, -.2), (.6, .1), (.4, .32), (.05, .38)], 10, (x, 2.55, .2+HZ), '#e8e2d8', 'v', jit=0)  # the eye
            disc(x, 2.96, HZ+.17, .29, .16, '#3a4a5a', 'smooth', 10, .03); disc(x, 3.07, HZ+.17, .13, .1, '#0c0c10', 'smooth', 8, 0)
            tube('smooth', [(x-.68, 2.75, HZ+.3), (x-.3, 3.08, HZ+.52), (x+.3, 3.08, HZ+.52), (x+.68, 2.75, HZ+.3)], .15, 6, '#a87860', 4)  # the lids
            tube('smooth', [(x-.6, 2.76, HZ+.05), (x, 3.03, HZ-.17), (x+.6, 2.76, HZ+.05)], .1, 5, '#b08064', 4)
            tube('leather', [(s*.45*wide, 3.28, HZ+1.0), (s*1.25*wide, 3.28, HZ+1.24), (s*2.05*wide, 2.6, HZ+1.0)], .17, 5, brow or hair, 4)
    hairdo(wide, hair, hair2, style)

def hairdo(wide, hair, hair2, style):
    """a cap of hair with its hairline, then combed locks lying over it"""
    R_ = np.array((3.22*wide, 3.5, 3.7)); Q = np.array((0, .45, HZ+.8))
    def cap_(X):
        o = ell(X, Q, R_)
        line = HZ+2.55-4.6*ramp(X[1], -2.2, 1.6)-1.3*ramp(X[1], 1.6, 3.4)  # high on the brow, down to the nape
        if style == 'bald': line = line*0+HZ+1.4-3.4*ramp(X[1], -.8, 2); o = smax(o, X[2]-(HZ+2.1), .5)
        o = o - .09*np.sin(X[0]*7+X[2]*2)
        o = smax(o, line-X[2], .25)
        return smax(o, -ell(X, (0, .3, HZ+.4), (2.85*wide, 3.1, 3.3)), .1)
    with ext(part=HEAD): sdf('leather', cap_, (-4.4, -3.6, HZ-4), (4.4, 4.6, HZ+5.2), .2, hair, ratio=.08)
    if style == 'bald': return
    def on(a, el, lift=.12):  # a point over the hair: a round from the front (0) to the back, el up from the middle
        return (Q[0]+(R_[0]+lift)*math.cos(el)*math.sin(a), -(Q[1]-(R_[1]+lift)*math.cos(el)*math.cos(a)), Q[2]+(R_[2]+lift)*math.sin(el))
    with ext(part=HEAD):
        for k in range(11):  # from the parting, swept across the crown and down the far side
            t = k/10; el0 = 1.15-.1*abs(t-.5); a0 = -.9+t*.2
            P = [on(-.75+.1*k*.3, .62+t*.9 if t < .5 else 1.52, .0) if False else None]
            u = -2.3+t*0
            path = [on(-.62-t*2.3, .72+.5*math.sin(t*3), .05), on(.1-t*1.2+(t*t)*3.2, 1.12, .35-.2*t), on(.85+t*1.9, .68-.25*t, .12)]
            tube('leather', path, .36, 4, hair2 if k % 3 == 1 else hair, 4)
        tube('leather', [on(-.7, .75, .1), (0, 3.55, HZ+3.75), (1.5*wide, 3.45, HZ+3.35), on(.95, .42, .1)], .6, 6, hair2, 5)  # the front wave
        for k in range(7):  # down the back of the head
            a = math.pi-.95+k*.32
            tube('leather', [on(a-.1, 1.2, -.15), on(a, .45, 0), on(a+.06, -.35, -.12)], .34, 4, hair2 if k % 3 == 0 else hair, 3)
        for s in (-1, 1): tube('leather', [on(s*1.15, .35, 0), on(s*1.25, -.05, .05), (s*3.0*wide, .9, HZ-1.3)], .3, 5, hair, 3)  # the sideburns
