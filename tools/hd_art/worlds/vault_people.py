# Vault 111's people: CRUDE stand-ins, so that the set loads. The PEOPLE stage replaces this file.
from vault_kit import *
from vault_people_dweller import scribe, scribe_sit

SKIN, HAIR = '#c89070', '#5a3a22'
def cloth_(slot, f):
    with ext(tint=slot/4): f('#ffffff')

def dweller(sit=False, coat=False, helmet=False):
    zs = 12 if sit else 0; hip = zs + (2 if sit else 16); sh = hip + 14
    head = lambda W: np.tile((1, 0, 0, 0), (len(W), 1))
    for s in (-1, 1):
        u = s*2.8
        if sit: tube('cloth', [(u, 0, hip), (u, 8, hip+.5), (u, 9, 2)], 2.2, 8, BLUE)
        else: tube('cloth', [(u, 0, hip+1), (u, .2, 8), (u, 0, 2)], 2.2, 8, NAVY if coat else BLUE, smooth=False)
        box('leather', u-2.2, u+2.2, (7 if sit else -2), (12 if sit else 4), 0, 2.6, '#2a2018', .8)
        tube('cloth', [(s*5.4, 0, sh-1), (s*7.4, 1 if not sit else 3, sh-7), (s*(6.4 if not sit else 4), 2 if not sit else 9, sh-13 if not sit else 22)], 1.7, 8, BLUE)
        cyl('smooth', (s*(6.4 if not sit else 4), 2.4 if not sit else 10, sh-14 if not sit else 22), 1.4, 2.4, 8, .6, SKIN)
    cloth_(1, lambda c: box('cloth', -5.6, 5.6, -3.2, 3.2, hip, sh+1, c, 2.2, seg=2))
    box('smooth', -5.8, 5.8, -3.4, 3.4, hip+1, hip+3, '#3a2a18', .6)
    cloth_(4, lambda c: box('cloth', -2.6, -.8, -3.7, -3.2, hip+3, sh, c, .2))
    numerals('111', 0, -3.75, hip+7, 3.6)  # on the back
    with ext(part=(1, 0, 0, 0)):
        with ext(tint=.75): cyl('cloth', (0, 0, sh+1.6), 3, 1.4, 12, .4, '#ffffff')
        cyl('smooth', (0, 0, sh+5.6), 3.9, 7, 16, 2.4, SKIN)
        cyl('smooth', (0, -.7, sh+8), 4.2, 4, 16, 1.6, '#3a4658' if helmet else HAIR)
        for s in (-1, 1): box('smooth', s*1.4-.4, s*1.4+.4, 3.6, 4, sh+5.4, sh+6.4, BLK, 0)
    if coat: box('cloth', -6.4, 6.4, -4, 3.6, hip-6, sh, '#4a3e30', 2)
    with ext(rank=3):
        for s in (-1, 1): box('metal', s*5.6-2, s*5.6+2, -3, 3, sh-.4, sh+1.4, CHROME, .8)

def adept():
    with ext(tint=.25): lathe('smooth', [(.5, 14), (5, 15.5), (6.6, 20), (5, 24.5), (.5, 26)], 20, (0, 0, 0), '#ffffff')
    cyl('metal', (0, 0, 20), 6.8, 1.6, 24, .4, CHROME)
    for k in range(3):
        a = 2*math.pi*k/3 + .5; x, y = math.cos(a), math.sin(a)
        tube('metal', [(x*4, y*4, 16), (x*8, y*8, 14), (x*7, y*7, 8)], .8, 6, DARK)
        tube('metal', [(x*3, y*3, 25), (x*5, y*5, 29)], .5, 6, DARK); lit(x*5-1, x*5+1, y*5-1, y*5+1, 28.5, 30, AMBER, .5, .7)
    cyl('metal', (0, 0, 12), 2.4, 4, 10, .6, DARK); lit(-1.4, 1.4, -1.4, 1.4, 8.8, 10, '#7ac8ff', .6, .6)

def watch():
    dweller(helmet=True)
    box('leather', -6, 6, -3.8, 3.8, 20, 30, '#39424c', 1.4)
    cyl('metal', (6.6, 3, 10), 2, 4, 10, .5, DARK); lit(5.4, 7.8, 1.8, 4.2, 9, 11, AMBER, .6, .8)

def magos():
    dweller(sit=True, coat=True)
    box('leather', -12, 12, -9, -5, 8, 46, LEATHER, 2)
    box('leather', -11, 11, -7, 8, 8, 12, LEATHER, 1.6)
    cyl('metal', (0, 0, 4), 2.4, 8, 10, .4, CHROME); box('metal', -10, 10, -2, 2, 0, 2, DARK, .6)

PEOPLE = {'scribe': (scribe, (9500, 1000)), 'scribe_sit': (scribe_sit, (9500, 1000)), 'adept': (adept, (6000, 1200)),
          'watch': (watch, (9000, 1800)), 'MAGOS': (magos, (12000, 2400))}
