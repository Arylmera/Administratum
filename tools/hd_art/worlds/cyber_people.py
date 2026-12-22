# Neon Grid's people: the netrunner (standing and at its desk: cyber_people_runner.py and its legs, cyber_people_legs.py);
# the adept, the watchman and the master are still CRUDE stand-ins.
from cyber_kit import *
from cyber_people_legs import scribe, scribe_sit
from cyber_people_magos import magos
from cyber_people_watch import watch

def body(h, w=7, z0=0, rank=True):
    def f():
        for s in (-1, 1):  # legs
            with ext(part=(0, 0, 0, .5)): cyl('cloth', (s*w*.4, 0, z0+h*.16), w*.28, h*.32, 10, .6, BODY)
        with ext(tint=1/4): lathe('cloth', [(w*.7, z0+h*.3), (w, z0+h*.45), (w*.95, z0+h*.66), (w*.5, z0+h*.72)], 18)
        with ext(tint=2/4, part=(1, 0, 0, 0)): lathe('cloth', [(w*.3, z0+h*.7), (w*.72, z0+h*.78), (w*.68, z0+h*.92), (w*.2, z0+h)], 18)
        with ext(part=(1, 0, 0, 0)): lit(-w*.45, w*.45, w*.55, w*.75, z0+h*.82, z0+h*.87, CYAN, .3)
        with ext(tint=3/4): box('smooth', -w*.7, w*.7, -w-.4, -w*.6, z0+h*.44, z0+h*.48, '#ffffff', .2)
        with ext(tint=4/4): box('smooth', -2, 2, -w-.8, -w*.7, z0+h*.52, z0+h*.62, '#ffffff', .2)
        for s, i in ((-1, 1), (1, 2)):
            p = [0, 0, 0, 0]; p[i] = 1
            with ext(tint=2/4, part=tuple(p)): tube('cloth', [(s*w*.85, 0, z0+h*.68), (s*w*1.2, 1, z0+h*.5), (s*w*1.1, 3, z0+h*.38)], w*.24, 8, '#ffffff')
        if rank:
            with ext(rank=2, tint=3/4): box('smooth', -w*.8, w*.8, -w*.9, -w*.5, z0+h*.66, z0+h*.69, '#ffffff', .2)
            with ext(rank=3): tube('metal', [(w*.5, -w*.7, z0+h*.7), (w*.6, -w*.8, z0+h*1.04)], .35, 5, LITE, smooth=False)
    return f

PEOPLE = {
    'scribe': (scribe, (10500, 1200)), 'scribe_sit': (scribe_sit, (10000, 1200)), 'adept': (body(28, 5), (900, 250)),
    'watch': (watch, (7500, 750)), 'MAGOS': (magos, (9400, 950)),
}
