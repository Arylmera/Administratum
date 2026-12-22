# Neon Grid's master, what is not flesh or cloth: the old screen he has for a head, the rig on his back, its cables,
# small monitors and jointed arms. Seated frame: front +v. Colours are baked: the hall gives him no livery.
from cyber_people_parts import *

HEAD = (1, 0, 0, 0)

def crt(w, h, d, shell='#b9b4a4', face=True):
    """an old monitor about the origin, its glass facing +v: a case with a tube's hump behind, bezel, glass"""
    box('smooth', -w, w, 0, d*.55, -h, h, shell, min(1.1, w*.16), seg=2)
    box('smooth', -w*.72, w*.72, -d*.45, .15, -h*.7, h*.72, '#8d897d', min(1.4, w*.2), seg=2)
    v = d*.55
    ring('smooth', rrect(-w*.9, w*.9, -h*.7, h*.86, w*.14), rrect(-w*.76, w*.76, -h*.56, h*.72, w*.1), v-.3, v+.6, shell)
    ring('metal', rrect(-w*.76, w*.76, -h*.56, h*.72, w*.1), rrect(-w*.72, w*.72, -h*.52, h*.68, w*.09), v-.2, v+.3, BLK)
    box('smooth', -w*.74, w*.74, v-.1, v+.12, -h*.54, h*.7, GLASS, .05)
    if face:
        for k in range(3): box('smooth', -w*.8+k*.9, -w*.8+k*.9+.5, v-.1, v+.25, -h*.9, -h*.78, DARK, .1)
        lit(w*.55, w*.7, v-.1, v+.3, -h*.88, -h*.78, PINK, .4)

def screen_head():
    """the master's head: its chin at z 35, its crown at z 48"""
    with ext(part=HEAD):
        with at(tr(0, 1.6, 41.8)):
            crt(7.6, 6.2, 9.4)
            v = 9.4*.55+.3
            for s in (-1, 1):  # eyes half lidded, their brows
                neon([(s*3.9, v, 1.9), (s*3.1, v, 2.35), (s*1.5, v, 1.75)], CYAN, .34, .5, 5)
                neon([(s*3.6, v, .75), (s*2.9, v, .2), (s*2.0, v, .2), (s*1.4, v, .75), (s*3.6, v, .75)], CYAN, .3, .55, 5)
            neon([(-2.8, v, -1.5), (-1.6, v, -2.15), (.6, v, -2.2), (1.9, v, -1.75), (2.8, v, -.9)], CYAN, .34, .5, 5)
            for k in range(6): lit(-4.6, -4.6+1.2+(k*37 % 5)*.4, v-.3, v-.18, 3.6-k*.32, 3.72-k*.32, CYAN, .2)
            for s in (-1, 1):  # knobs and louvres on the sides
                for z in (1.8, -1.4): cyl('metal', (s*7.9, 2.4, z), .9, .9, 10, .2, MID, 'u')
                for k in range(4): box('metal', s*7.55-.18, s*7.55+.18, .4, .8+.02*k, -3.6+k*1.3, -3.0+k*1.3, BLK, .05)
            for s, tip in ((-1, (-9.6, -2, 16.4)), (1, (7.4, -2.4, 15.2))):  # two aerials
                cyl('metal', (s*3.4, 1.4, 6.5), 1.0, .9, 10, .25, DARK)
                tube('metal', [(s*3.4, 1.4, 6.7), tip], .24, 5, LITE, smooth=False)
                lit(tip[0]-.45, tip[0]+.45, tip[1]-.45, tip[1]+.45, tip[2]-.2, tip[2]+.7, PINK, .5)
        lathe('leather', [(3.1, 0), (2.7, .8), (3.0, 1.4), (2.6, 2.1), (2.9, 2.8), (2.3, 3.8)], 18, (0, .6, 32.4), '#2a2a36')

def joint(p, r=1.5, col=PINK):
    cyl('metal', p, r, r*1.5, 12, .35, MID, 'v')
    with ext(e=.4): cyl('smooth', (p[0], p[1]+r*.82, p[2]), r*.4, .25, 10, .05, col, 'v')

def limb(a, b, r):
    tube('metal', [a, b], r, 8, LITE, smooth=False)
    a, b = np.array(a, float), np.array(b, float); m = (a+b)/2; d = (b-a)*.22
    tube('metal', [tuple(m-d), tuple(m+d)], r*1.7, 8, DARK, smooth=False)
    cable([tuple(a+(0, .9, -.9)), tuple(m+(0, 1.4, -2.2)), tuple(b+(0, .9, -.9))], VIOL, .3, 5, 4)

def rig():
    box('metal', -7, 7, -7.6, -4.4, 21, 36, DARK, .9, seg=2)
    for k in range(5): box('metal', -4.6, 4.6, -8.1, -7.5, 23+k*1.5, 23.7+k*1.5, MID, .1)
    lit(-4, 4, -8, -7.5, 32.6, 33.3, CYAN, .4)
    for s in (-1, 1):
        lathe('metal', [(1.5, 30), (1.5, 39), (2.0, 39.4), (2.0, 40.4), (1.2, 41)], 12, (s*8.4, -6.8, 0), MID)
        for z in (32.6, 36.2):
            with ext(e=.34): lathe('smooth', [(1.68, z), (1.68, z+.5)], 12, (s*8.4, -6.8, 0), PINK)
    # the upper arms: over the chair's back, each with a monitor
    for s, E, T, w, h, col in ((-1, (-17.6, -8, 43), (-19.4, -3, 52.4), 4.6, 3.6, CYAN), (1, (18.4, -8, 46), (20, -3.6, 50.6), 3.9, 3.1, PINK)):
        A = (s*7.6, -6.4, 34.6); joint(A, 2.0); limb(A, E, .75); joint(E, 1.6); limb(E, T, .65); joint(T, 1.2)
        with at(tr(T[0], T[1]+1, T[2]), rot('z', s*.3)):
            crt(w, h, 4.4, '#55566c', False); v = 4.4*.55+.3
            if s < 0:
                for k in range(5): lit(-w*.6, -w*.6+1.4+(k*53 % 7)*.6, v, v+.15, h*.4-k*.95, h*.4-k*.95+.34, col, .45)
            else:
                neon([(-w*.6, v, -.4), (-w*.3, v, -.4), (-w*.15, v, 1.3), (w*.05, v, -1.3), (w*.2, v, .5), (w*.6, v, .5)], col, .22, .45, 4)
    # the lower arms: out past the armrests, a gripper and a probe
    for s in (-1, 1):
        A, E, T = (s*7.4, -6.4, 24), (s*19.6, -6, 27.4), (s*23, 4, 33.4)
        joint(A, 1.6); limb(A, E, .65); joint(E, 1.4, CYAN); limb(E, T, .55); joint(T, 1.0, CYAN)
        if s < 0:
            for a in (-1, 0, 1): tube('metal', [T, (T[0]+a*1.5, T[1]+2.0, T[2]+abs(a)*.2), (T[0]+a*.6, T[1]+4.0, T[2]-.6)], .34, 5, MID, 3)
        else:
            tube('metal', [T, (T[0], T[1]+3.2, T[2]-.8)], .55, 8, MID, smooth=False)
            lit(T[0]-.3, T[0]+.3, T[1]+3.0, T[1]+4.4, T[2]-1.15, T[2]-.55, CYAN, .55)
    # cables from the rig into the back of the head, going with it at their top
    def part(P): o = np.zeros((len(P), 4)); o[:, 0] = ramp(P[:, 2], 35, 42); return o
    with ext():
        for s, c, k in ((-1, BLK, 0), (1, VIOL, 0), (-1, PINK, 1), (1, BLK, 1)):
            P = [(s*(5.2-k*2), -6.4, 35.4), (s*(7.6-k*4), -9, 40+k*2), (s*(4.6-k*2.6), -7, 44.6+k), (s*(3.4-k*2), -2.6, 43.6+k*1.4)]
            tube('leather', P, .5, 6, c, 5)
