# Darwin's people: apes at the typewriters (darwin_people_ape.py), the capuchin (_adept.py); the night keeper
# (_watch.py) and Charles Darwin (_magos.py), on the humans' parts (_human.py).
from darwin_people_ape import scribe, scribe_sit
from darwin_people_magos import magos
from darwin_people_watch import watch
from darwin_people_adept import adept

PEOPLE = {'scribe': (scribe, (10500, 1200)), 'scribe_sit': (scribe_sit, (10500, 1200)), 'adept': (adept, (4500, 700)),
          'watch': (watch, (7500, 800)), 'MAGOS': (magos, (9500, 1000))}
