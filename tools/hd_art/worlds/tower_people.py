# Arcane Tower's people. PLACEHOLDERS (stage HALL): a robe, a head and a pointed hat, so that the set loads.
from kit import *

def crude(h, w, sit=0):
    def f():
        with ext(tint=1/4): lathe('cloth', [(w, sit), (w*.8, sit+(h-sit)*.35), (w*.55, sit+(h-sit)*.55), (1.5, sit+(h-sit)*.6)], 20)
        with ext(part=(1, 0, 0, 0)): lathe('smooth', [(1, h*.56), (3.6, h*.63), (3.4, h*.72), (1, h*.75)], 16, col='#e8b890')
        with ext(tint=2/4, part=(1, 0, 0, 0)): lathe('cloth', [(6.4, h*.72), (6.2, h*.74), (3.4, h*.75), (2, h*.86), (.2, h)], 20)
    return f

PEOPLE = {'scribe': (crude(42, 8), (900, 200)), 'scribe_sit': (crude(39, 8, 6), (900, 200)), 'adept': (crude(28, 6), (900, 200)),
          'watch': (crude(46, 8.5), (900, 200)), 'MAGOS': (crude(56, 10.5), (900, 200))}
