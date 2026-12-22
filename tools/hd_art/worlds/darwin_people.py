# Darwin's people: the apes (darwin_people_ape.py); the master, the watchman and the adept still crude, until theirs.
from kit import *
from darwin_people_ape import scribe, scribe_sit

def crude(h, w, sit=0):
    def f():
        with ext(tint=1/4): lathe('cloth', [(w*.6, sit), (w, sit+(h-sit)*.3), (w*.8, sit+(h-sit)*.55), (1.5, sit+(h-sit)*.68)], 20)
        with ext(part=(1, 0, 0, 0)): lathe('smooth', [(1, h*.62), (w*.55, h*.72), (w*.55, h*.86), (1, h*.96)], 16, col='#d8a888')
        with ext(tint=4/4): lathe('cloth', [(w*.45, h*.62), (w*.5, h*.65)], 16)
        for s, p in ((-1, (0, 1, 0, 0)), (1, (0, 0, 1, 0))):
            with ext(tint=2/4, part=p): tube('cloth', [(s*w*.7, 0, h*.6), (s*w*1.05, 1, h*.35), (s*w*.9, 3, h*.14)], 1.8, 8)
    return f

PEOPLE = {'scribe': (scribe, (10500, 1200)), 'scribe_sit': (scribe_sit, (10500, 1200)), 'adept': (crude(28, 5.5), (900, 200)),
          'watch': (crude(46, 7), (900, 200)), 'MAGOS': (crude(52, 9, 10), (900, 200))}
