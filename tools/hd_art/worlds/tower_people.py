# Arcane Tower's people (original designs). The apprentices are in tower_people_scribe.py; MAGOS in tower_people_magos.py; watch and adept in theirs.
from kit import *
from tower_people_scribe import scribe, scribe_sit
from tower_people_magos import magos
from tower_people_watch import watch
from tower_people_adept import adept

PEOPLE = {'scribe': (scribe, (11000, 1200)), 'scribe_sit': (scribe_sit, (11000, 1200)), 'adept': (adept, (4500, 600)),
          'watch': (watch, (8000, 800)), 'MAGOS': (magos, (11000, 1200))}
