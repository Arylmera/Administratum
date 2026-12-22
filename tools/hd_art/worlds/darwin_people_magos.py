# The master: Charles Darwin, old, bald, a long white beard, black frock coat, seated; a glass and his notebook.
# The chair is the hall's THRONE: its seat at z 12.7.
from darwin_people_human import *
COAT, VEST, TROUS = '#38323a', '#5a4632', '#48424a'
Z = 36.6  # the chin

def trunk(X):
    x, y, z = X; A = np.abs(x)
    q = smin(ell(X, (0, .9, 28.0), (5.9, 4.1, 6.2)), cap([A, y, z], (1.6, 1.1, 32.0), (5.7, 1.1, 31.0), 2.6), 1.9)
    q = smin(q, ell(X, (0, .7, 21.5), (5.3, 3.9, 5.0)), 2); q = smin(q, ell(X, (0, .8, 16.4), (5.5, 4.1, 2.9)), 1.6)
    q = q-.26*np.sin(z*3.0+1.7*np.sin(np.arctan2(x, -y)*3))*g(z, 20.6, 1.9)
    q = q-.17*np.sin((z-A*1.2)*2.7)*g(z, 28.6, 1.6)*g(A, 4.4, 1.5)
    return smax(q, 14.6-X[2], .4)

def legs():
    def f(X):
        x, y, z = X; A = np.abs(x); Y = [A, y, z]
        q = smin(cap(Y, (2.5, .6, 15.6), (3.6, -8.8, 15.2), 2.6, 2.2), cap(Y, (3.6, -8.8, 15.0), (3.9, -9.4, 3.2), 2.05, 1.6), .5)
        q = q-.24*np.sin(y*3.0+A)*g(y, -7.4, 1.4)*g(z, 15.5, 3)-.3*np.sin(z*3.6+x)*g(z, 4.6, 1.3)
        return smin(q, ell(X, (0, .2, 15.4), (4.6, 3.4, 2.5)), .8)
    S(f, (-7, -12.5, 2), (7, 5, 19), .32, 700, TROUS)
    for s in (-1, 1): shoe(s*3.9, -9.6)
    def skirt(X):  # the coat's skirts: beside the thighs, falling over the seat's edge
        x, y, z = X; A = np.abs(x); e = 5.0+(15-z)*.12+.4*np.sin(y*1.7+z*.3)*g(z, 9, 5)
        q = np.abs(A-e)-.42
        return smax(smax(q, np.maximum(z-(17.4-.14*np.maximum(0, -y)), 7.0+.3*(y+2)**2*.2-z), .3), np.maximum(-5.5-y, y-4.6), .5)
    S(skirt, (-8, -7, 5), (8, 6, 19), .24, 420, COAT)

def body():
    lo, hi = (-10, -6, 14), (10, 8, 36)
    vee = lambda X: 1.0+np.maximum(0, X[2]-23)*.27
    coat = lambda X: smax(trunk(X), -mx(np.abs(X[0])-vee(X)+0*X[2], X[1], 0*X[0]+X[2]-60), .2)
    S(lambda X: trunk(X)+.6*np.maximum(np.clip(np.abs(X[0])-vee(X)+.5, 0, 1), np.clip(X[1]+1, 0, 1)), lo, hi, .34, 500, VEST)
    S(strip(trunk, lambda X: mn(vee(X)-np.abs(X[0]), -X[1])+0*X[2], .55, .5), lo, hi, .3, 1000, COAT)
    for s in (-1, 1):  # lapels, pocket flaps, the watch chain
        pts = [(s*(1.0+max(0, z-23)*.27+.55), front(trunk, s*(1.0+max(0, z-23)*.27+.55), z)+.75, z) for z in (23.5, 26, 29, 31.6)]
        sweep('cloth', pts, [(.12, -.35), (.3, -.9), (.5, 0), (.3, .9), (.12, .35)], (0, 1, 0), '#2a252c', rad=[.3, .9, 1.25, .8], jit=0)
        v = front(trunk, s*3.6, 19.6); box('cloth', s*3.6-1.3, s*3.6+1.3, v+.3, v+1.0, 19.2, 20.0, '#2a252c', .25)
    for z in (19.0, 21.4, 23.8): ball('metal', 0, front(trunk, 0, z)+.15, z, .36, BRASS, 7, 5)
    tube('metal', [(0, front(trunk, 0, 21.4)+.5, 21.4), (1.5, front(trunk, 1.5, 19.6)+.55, 19.6), (3.0, front(trunk, 3.0, 20.0)+.8, 20.1)], .17, 5, BRASSH, 6)
    for s in (-1, 1):  # the shirt's wings, the black cravat
        prism('smooth', [(s*.15, 34.6), (s*2.3, 34.9), (s*1.7, 32.6), (s*.3, 33.4)][::s], 1.9, 2.4, .12, WHITE)
    lathe('cloth', [(2.5, 0), (2.4, 1.6), (2.0, 2.2)], 16, (0, -.3, 33.4), '#1a161a')

def head():
    z = Z; face(z)
    with ext(part=(1, 0, 0, 0)):
        def beard(X): return smin(smin(ell(X, (0, -1.5, z+.6), (2.9, 2.1, 2.4)), cap(X, (0, -2.6, z+.2), (0, -3.9, z-6.6), 2.6, .9), 1.2), cap(X, (-2.5, -.6, z+2.6), (2.5, -.6, z+2.6), .65), .7)
        def bd(X): return smax(beard(X), -ell(X, (0, -3.5, z+2.5), (1.5, 1.7, .75)), .3)
        S(bd, (-4.5, -6, z-8), (4.5, 2, z+5), .22, 500, '#cfc8bc')
        for t, n in ((.02, 14), (.2, 13), (.38, 11), (.55, 9), (.72, 7)):
            fur(beard, (0, -1.6, z+1.6), (0, -4.1, z-7.6), (t,), n, 3.2, .4, (.85, 5.43), 0, .86, col=WHITE, rmax=6, part=weight(0, (0, 0, -99), 0, 1))
        for s in (-1, 1):  # the moustache
            for d in (0, .5): lock((s*.15, -3.75, z+2.85-d*.3), (s*(2.6-d), -2.6-d, z+.6-d*1.6), .55, .84-d*.1, 0)
        def hair(X): return smax(ell(X, (0, .5, z+5.0), (3.15, 3.4, 2.8)), mx(1.0-X[1]-np.abs(X[0])*.55, 0*X[0]+X[2]-(z+6.4)), .4)
        S(lambda X: hair(X)+.25, (-4, -3, z+1), (4, 5, z+8), .24, 260, '#c4beb4')
        for t in (.02, .3, .55):
            fur(hair, (0, .5, z+6.6), (0, .7, z+1.4), (t,), 14, 2.0, .3, (-2.0, 2.0), 0, .9, col=WHITE, rmax=6, part=weight(0, (0, 0, -99), 0, 1))

def magos():
    legs(); body(); head()
    sleeve((-6.2, 1.0, 31.2), (-8.6, .2, 23.6), (-5.0, -6.0, 23.2), 1, 0, COAT, WHITE, 1.0, side=(1, 0, .3))
    sleeve((6.2, 1.0, 31.2), (8.6, -.4, 23.4), (4.2, -6.4, 19.0), 2, 0, COAT, WHITE, .45, side=(-1, 0, .05))
    with at(tr(-3.9, 7.9, 24.6)):  # the glass in his right hand
        hoop('metal', 0, 0, 2.6, 2.0, .34, BRASSH, 22, 6); disc('smooth', 0, -.1, 2.6, 1.75, .2, '#a8c4c8', 20, .06)
        tube('wood', [(0, 0, -1.6), (0, 0, .7)], .42, 8, WALD, smooth=False)
    with at(tr(2.6, 8.6, 18.6), rot('z', .25), rot('x', -.12)):  # the notebook, open on his knees
        for s in (-1, 1):
            with at(rot('y', -s*.16)):
                box('leather', min(0, s*3.4), max(0, s*3.4), -2.4, 2.4, 0, .35, '#4a2418', .1); box('parch', min(s*.1, s*3.15), max(s*.1, s*3.15), -2.2, 2.2, .3, .75, IVORY, .12)
                for r in range(4): box('smooth', min(s*.5, s*2.7), max(s*.5, s*2.7), -1.6+r*.9, -1.42+r*.9, .72, .8, '#4a3c2c', 0)
