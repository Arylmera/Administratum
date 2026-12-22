# The dweller: a fitted jumpsuit (the cowl's slot: blue at every rank), yellow collar and front seam, belt, "111" on the
# back, boots, the wrist computer. Rank 2: a satchel on its strap. Rank 3: steel shoulders, chest, back and insignia.
from vault_people_head import *

def trunk(X):
    x, y, z = X; A = np.abs(x)
    q = smin(ell(X, (0, .25, 27.6), (4.9, 3.15, 4.6)), cap([A, y, z], (1.2, .35, 30.0), (4.5, .35, 29.3), 2.0), 1.6)  # chest, shoulders
    q = smin(q, ell(X, (0, .2, 23.0), (3.8, 2.75, 3.6)), 1.8)  # the waist
    q = smin(q, ell(X, (0, .25, 20.2), (4.45, 3.15, 3.0)), 1.4)  # the hips
    th = np.arctan2(x, -y)
    q = q - .2*np.sin(z*4.1+1.5*np.sin(th*3))*g(z, 22.9, 1.2)  # bunched over the belt
    q = q - .14*np.sin((z-A*1.2)*3.0)*g(z, 27.4, 1.3)*g(A, 3.6, 1.3)  # drawn from the armpits
    return smax(q, 18.6-z, .4)

def band(region, grow, t, lo, hi, col='#ffffff', mat='cloth', h=.22, ratio=.065, part=None, on=trunk):
    sdf(mat, strip(on, region, grow, t), lo, hi, h, col, part=part, ratio=ratio)

def torso(on=trunk):
    with ext(tint=2/4): sdf('cloth', on, (-8, -5, 18), (8, 5, 33), .3, SUIT, ratio=.055)
    # the front seam, the collar (both yellow at every rank), the pockets' flaps
    band(lambda X: mx([np.abs(X[0])-.36+0*X[2], X[1], 22.2-X[2]+0*X[0], X[2]-31.0]), .22, .3, (-1, -5, 21.5), (1, -1, 32), YELLOW, 'smooth', .16, on=on)
    for s in (-1, 1):
        band(lambda X: mx([np.abs(X[0]-s*2.45)-1.25+0*X[2], X[1], np.abs(X[2]-27.6+.0*X[0])-.34]), .34, .42, (s*2.45-2, -5, 26), (s*2.45+2, -1, 29), SUITD, ratio=.14, on=on) if False else None
        with ext(tint=2/4):
            band(lambda X, s=s: mx([np.abs(X[0]-s*2.4)-1.2+0*X[2], X[1], np.abs(X[2]-27.7)-.32]), .36, .45, (s*2.4-2, -5, 26.5), (s*2.4+2, -1, 29), SUITD, ratio=.14, on=on)
            band(lambda X, s=s: mx([np.abs(np.maximum(np.abs(X[0]-s*2.4)-1.1, np.abs(X[2]-26.3)-1.2))-.1, X[1]+0*X[2]+0*X[0]]), .24, .3, (s*2.4-2, -5, 24), (s*2.4+2, -1, 28), SUITD, ratio=.14, on=on)
        disc(s*2.4, front(on, s*2.4, 27.6)+.62, 27.6, .2, .16, CHROME, 'metal', 8, 0)
    with ext(part=HEAD):
        lathe('cloth', [(2.2, 0), (2.25, 1.0), (2.05, 1.5), (1.78, 1.2)], 22, (0, -.55, 30.9), YELLOW)  # the standing collar, closed at the nape
    for s in (-1, 1):  # its points, turned down on the chest
        tube('cloth', [(s*.45, front(on, s*.45, 31.6)+.35, 31.9), (s*1.5, front(on, s*1.5, 31.1)+.45, 31.0), (s*2.4, front(on, s*2.4, 31.0)+.25, 31.4)], .34, 6, YELLOW, 4)
    band(lambda X: np.abs(X[2]-21.75)-.72+0*X[0], .3, .45, (-7, -5, 20), (7, 5, 24), '#5a3e26', 'leather', on=on)  # the belt
    yf = front(on, 0, 21.75)
    box('metal', -1.1, 1.1, yf+.1, yf+.95, 20.85, 22.65, YELLOW, .3); box('metal', -.55, .55, yf+.9, yf+1.1, 21.3, 22.2, DARK, .08)
    for u in (-3.4, 3.4):  # belt pouches
        y = front(on, u, 21.4); box('leather', u-.85, u+.85, y+.1, y+1.25, 20.1, 22.3, '#6a4a2e', .35); box('leather', u-.9, u+.9, y+.2, y+1.4, 21.5, 22.5, '#4a3220', .2)
    with ext(tint=3/4):  # the yoke's piping, front and back
        band(lambda X: mx([np.abs(X[2]-29.8+np.abs(X[0])*.06)-.2+0*X[0], X[1]+0*X[2]]), .2, .28, (-8, -5, 28), (8, 5, 31), on=on)

def one(x0, z0, h):  # a '1' as a flat region on the back (x, z)
    def seg(X, a, b):
        ax, az = X[0]-a[0], X[2]-a[1]; bx_, bz = b[0]-a[0], b[1]-a[1]; t = np.clip((ax*bx_+az*bz)/(bx_*bx_+bz*bz), 0, 1)
        return np.sqrt((ax-bx_*t)**2+(az-bz*t)**2)
    return lambda X: np.minimum(np.minimum(seg(X, (x0, z0), (x0, z0+h)), seg(X, (x0, z0+h), (x0+.6, z0+h-.75))), seg(X, (x0-.45, z0), (x0+.45, z0)))-.27

def mark(on=trunk, z=23.9, h=3.7, grow=.22):  # "111" sewn on the back
    R_ = [one(x, z, h) for x in (-2.0, 0, 2.0)]
    band(lambda X: np.maximum(np.minimum(np.minimum(R_[0](X), R_[1](X)), R_[2](X)), -X[1]+0*X[2]+0*X[0]), grow, .34, (-4, 1, z-.6), (4, 5, z+h+.6), YELLOW, 'smooth', .15, .14, on=on)

def ranks(on=trunk):
    with ext(tint=4/4):  # the department's stripe over the shoulder blades
        band(lambda X: mx([np.abs(X[2]-28.75)-.55+0*X[0], -X[1]+.8, np.abs(X[0])-4.3]), .3, .4, (-6, 0, 27), (6, 5, 31), mat='smooth', ratio=.1, on=on)
    with ext(rank=2):  # the department's satchel, its strap across the back
        with ext(tint=4/4):
            band(lambda X: np.maximum(np.abs((X[2]-25.4)-X[0]*1.15)*.66-.55, mx([np.abs(X[0])-4.6+0*X[2], X[1]-.6])), .55, .4, (-7, -5, 19), (7, 5, 32), mat='leather', ratio=.12, on=on)
            box('leather', -7.1, -4.3, -2.4, 1.9, 16.6, 20.6, '#d8d8d8', .7, seg=2)
            box('leather', -7.3, -4.1, -2.6, 2.1, 19.3, 21.0, '#ffffff', .45)
        box('metal', -5.9, -5.3, 2.0, 2.35, 19.1, 19.9, CHROME, .1)
    with ext(rank=3):
        for s in (-1, 1):  # layered steel shoulders, each with a yellow bar
            def pa(X, s=s, k=0):
                o = ell(X, (s*5.45, .35, 29.4-k*1.25), (2.75-k*.1, 3.0-k*.15, 2.35))
                return smax(smax(o, -ell(X, (s*5.3, .35, 29.0-k*1.25), (2.4, 2.65, 2.05)), .1), (29.7-k*1.45)-X[2], .15)
            for k in (0, 1): sdf('metal', lambda X, s=s, k=k: pa(X, s, k), (s*5.45-3.2, -3.4, 26), (s*5.45+3.2, 4, 32.5), .22, '#a9b2bd' if k == 0 else '#8a949e', ratio=.14)
            tube('smooth', [(s*5.6, 2.2, 31.05), (s*5.75, -.35, 31.8), (s*5.6, -2.9, 31.05)], .3, 6, YELLOW, 5)
        def plate(X, back):
            x, y, z = X; o = strip(trunk, lambda X: np.maximum(np.maximum(np.abs(X[0])-(3.4-ramp(28-X[2], 0, 3)*.9), np.abs(X[2]-28.3)-1.8), (-X[1] if back else X[1])+0*X[0]+0*X[2]), .42, .5)(X); return o
        sdf('metal', lambda X: plate(X, False) if False else strip(on, lambda X: mx([np.abs(np.abs(X[0])-2.75)-1.5+0*X[2], X[1], np.abs(X[2]-29.0)-1.2+np.abs(X[0])*.05]), .55, .55)(X), (-6, -5, 26), (6, -1, 32), .2, '#a9b2bd', ratio=.12)
        sdf('metal', strip(on, lambda X: mx([np.abs(X[0])-3.6+0*X[2], -X[1], np.abs(X[2]-29.3)-1.45]), .55, .55), (-6, 1, 27), (6, 5, 32), .2, '#8a949e', ratio=.12)
        y = front(on, 0, 29.4, True); cog(0, y-1.35, 29.4, 1.15, 9, .4, YELLOW)
        yf = front(on, 2.7, 29.2); cog(2.7, yf+1.05, 29.1, .85, 8, .35, YELLOW)
        with ext(tint=3/4):
            for k in range(3): box('smooth', -3.7, -1.8, front(on, -2.75, 29.2)+1.0, front(on, -2.75, 29.2)+1.3, 28.4+k*.6, 28.75+k*.6, '#ffffff', .08)
