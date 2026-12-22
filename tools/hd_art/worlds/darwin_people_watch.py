# The museum's night keeper: a peaked cap, a walrus moustache, a long buttoned coat, his oil lantern, a ring of keys,
# and a finch on his west shoulder.
from darwin_people_human import *
COAT, TROUS, HAIR = '#2a3450', '#3a3630', '#6a4830'
Z = 36.0

def trunk(X):
    x, y, z = X; A = np.abs(x)
    q = smin(ell(X, (0, .2, 28.4), (5.9, 4.2, 6.0)), cap([A, y, z], (1.6, .4, 31.6), (5.7, .4, 30.5), 2.6), 1.8)
    q = smin(q, ell(X, (0, 0, 22.8), (5.3, 4.1, 4.4)), 1.6)
    q = q-.26*np.sin(z*3.1+1.6*np.sin(np.arctan2(x, -y)*3))*g(z, 24.2, 1.7)-.17*np.sin((z-A*1.2)*2.7)*g(z, 29, 1.5)*g(A, 4.4, 1.5)
    return smax(q, 20.4-z, .3)

def skirt(X):  # the coat below the belt: flared, open before, in deep folds
    x, y, z = X; th = np.arctan2(x, -y); e = np.sqrt(x**2+(y*1.3)**2)
    r = 5.1+(22-z)*.17+(22-z)*.045*np.sin(th*9+np.sin(z*.35))
    q = np.abs(e-r)-.4
    q = smax(q, np.maximum(z-22, 8.2-z), .2)
    return smax(q, -mx(np.abs(x)-.5-(22-z)*.09+0*y, y, 0*z), .2)

def watch():
    def legw(P): o = np.zeros((len(P), 4)); o[:, 3] = .8*np.clip((19-P[:, 2])/14, 0, 1); return o
    def low(X):
        x, y, z = X; A = np.abs(x); Y = [A, y, z]
        q = smin(cap(Y, (2.5, .2, 20), (2.9, -.2, 11.4), 2.3, 1.9), cap(Y, (2.9, -.2, 11.4), (3.1, .3, 3.4), 1.85, 1.55), .5)
        return q-.25*np.sin(z*3.1+A)*g(z, 11.2, 1.6)-.33*np.sin(z*3.6+y)*g(z, 4.8, 1.3)
    S(low, (-6, -4, 2), (6, 4, 22), .32, 480, TROUS, part=legw)
    with ext(part=(0, 0, 0, .8)):
        for s in (-1, 1): shoe(s*3.1, .1)
    S(skirt, (-10, -9, 7.5), (10, 9, 23), .26, 1100, COAT, part=lambda P: legw(P)*.5)
    S(trunk, (-10, -7, 19), (10, 7, 35), .32, 800, COAT)
    S(strip(trunk, lambda X: np.abs(X[2]-22.2)-.8+0*X[0], .35, .5), (-7, -6, 20), (7, 6, 25), .26, 320, '#1a1410', mat='leather')
    v = front(trunk, 0, 22.2); box('metal', -1.1, 1.1, v+.3, v+.85, 21.4, 23.0, BRASS, .2)
    for s in (-1, 1):
        for z in (24.6, 27.2, 29.8): ball('metal', s*1.7, front(trunk, s*1.7, z)+.15, z, .45, BRASS, 7, 5)
        tube('cloth', [(s*.4, 3.0, 33.6), (s*2.4, 2.9, 33.1), (s*3.2, .4, 34.1), (s*1.8, -2.0, 34.8), (0, -2.4, 34.9)], .65, 7, '#1c2438', 4)
    # the ring of keys on his east hip
    v = front(trunk, 3.6, 21.4)+1.2
    hoop('metal', 3.9, v, 19.8, 1.3, .2, BRASSH, 16, 5)
    for k, a in enumerate((-.5, 0, .5)):
        with at(tr(3.9+a*1.5, v+k*.18, 18.7), rot('y', a*.5)):
            box('metal', -.17, .17, -.12, .12, -2.8, 0, BRASSD if k == 1 else IRONL, .05); box('metal', .1, .75, -.11, .11, -2.8, -2.1, IRONL, .05)
    face(Z, brow=HAIR, k=.9)
    with ext(part=(1, 0, 0, 0)):
        for s in (-1, 1):
            tube('cloth', [(s*.08, 3.5, Z+2.5), (s*1.1, 3.35, Z+2.3), (s*2.0, 2.7, Z+1.2)], .46, 7, HAIR, 4)
        S(lambda X: smax(smax(ell(X, (0, .55, Z+5.0), (3.05, 3.25, 2.9)), .4-X[1], .5), Z+6.4-X[2], .4) if False else smax(smax(ell(X, (0, .55, Z+5.0), (3.05, 3.25, 2.9)), .4-X[1], .5), Z+2.4-X[2], .4), (-4, -1, Z+1), (4, 5, Z+9), .25, 260, HAIR)
        lathe('cloth', [(3.1, 0), (3.3, .2), (3.3, 1.5), (4.1, 2.8), (3.9, 3.4), (2.4, 3.8), (.05, 3.95)], 24, (0, .1, Z+6.2), COAT)
        lathe('leather', [(3.38, .2), (3.4, 1.3)], 24, (0, .1, Z+6.2), '#14100c')
        S(lambda X: mx(ell(X, (0, -2.4, Z+6.4+.14*(X[1]+3)), (3.1, 3.2, .34)), X[1]+2.3+0*X[0]), (-4, -7, Z+4), (4, -1, Z+8), .2, 180, '#14100c', mat='leather')
        disc('metal', 0, 3.2, Z+7.7, .7, .5, BRASSH, 10, .15)
    sleeve((-6.2, .3, 31.2), (-8.6, 1.0, 24.6), (-8.5, -1.0, 18.4), 1, 1., COAT, BRASSD, .9)
    sleeve((6.2, .3, 31.2), (8.8, .2, 25.0), (8.9, -4.6, 23.4), 2, .3, COAT, BRASSD, 1.3, side=(-1, 0, .6))
    with ext(part=(0, 0, .3, 0)):  # the lantern hanging from his fist
        u, v = 8.9, 6.6
        hoop('metal', u, v, 21.4, 1.3, .2, IRONL, 14, 5)
        lathe('metal', [(.3, 0), (.9, .2), (2.0, 1.0), (2.1, 1.3), (1.5, 1.5)], 14, (u, v, 18.6), IRON)
        with ext(e=.7): lathe('smooth', [(1.3, 0), (1.55, 1.4), (1.3, 2.9)], 14, (u, v, 15.7), '#ffc868', jit=0)
        with ext(e=.95): ball('smooth', u, v, 17.0, .55, '#fff0b0', 8, 6)
        lathe('metal', [(.1, 0), (1.9, .1), (2.0, .6), (1.4, 1.0)], 14, (u, v, 14.8), IRON)
        for a in range(4):
            x, y = math.cos(a*math.pi/2+.78)*1.6, math.sin(a*math.pi/2+.78)*1.6; tube('metal', [(u+x, v+y, 15.6), (u+x, v+y, 18.8)], .17, 4, BRASSD, smooth=False)
    finch(-5.9, -.2, 33.2)

def finch(u, v, z):
    def f(X): Y = [X[0]-u, X[1]+v, X[2]-z]; return smin(smin(ell(Y, (0, 0, 1.2), (1.05, 1.5, 1.05)), ell(Y, (0, -1.0, 2.3), (.8, .85, .8)), .4), cap(Y, (0, 1.0, 1.0), (0, 2.8, .7), .4, .2), .3)
    S(f, (u-2, -v-3, z), (u+2, -v+4, z+4), .15, 260, colf=lambda P: np.where((P[:, 2] < z+1.0)[:, None], hexc('#b8a078'), np.where((P[:, 2] > z+2.5)[:, None], hexc('#3a2a1c'), hexc('#6a4a2c'))), mat='smooth')
    lathe('wood', [(.34, 0), (.24, .45), (.03, 1.0)], 7, (u, v+1.6, z+2.2), '#c8904a', ax='v')
    for s in (-1, 1):
        ball('smooth', u+s*.66, v+1.35, z+2.5, .19, '#0c0806', 6, 4)
        lock((u+s*.85, -v-.5, z+1.7), (u+s*.7, -v+2.0, z+.9), .5, .08, 0, mat='leather')
        tube('wood', [(u+s*.4, v+.2, z+.5), (u+s*.45, v+.4, z-.35)], .13, 4, '#8a5a3a', smooth=False)
