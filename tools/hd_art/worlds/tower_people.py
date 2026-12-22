# Arcane Tower's people (original designs). The apprentices are in tower_people_scribe.py; adept, watch and MAGOS are still stand-ins.
from kit import *
from tower_people_scribe import scribe, scribe_sit

def crude(h, w, sit=0):
    def f():
        with ext(tint=1/4): lathe('cloth', [(w, sit), (w*.8, sit+(h-sit)*.35), (w*.55, sit+(h-sit)*.55), (1.5, sit+(h-sit)*.6)], 20)
        with ext(part=(1, 0, 0, 0)): lathe('smooth', [(1, h*.56), (3.6, h*.63), (3.4, h*.72), (1, h*.75)], 16, col='#e8b890')
        with ext(tint=2/4, part=(1, 0, 0, 0)): lathe('cloth', [(6.4, h*.72), (6.2, h*.74), (3.4, h*.75), (2, h*.86), (.2, h)], 20)
    return f

PEOPLE = {'scribe': (scribe, (13000, 900)), 'scribe_sit': (scribe_sit, (13000, 900)), 'adept': (crude(28, 6), (900, 200)),
          'watch': (crude(46, 8.5), (900, 200)), 'MAGOS': (crude(56, 10.5), (900, 200))}
