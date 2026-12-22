# Neon Grid's people: the netrunner (standing and at its desk: cyber_people_runner.py and its legs, cyber_people_legs.py);
# the master, the watchman and the adept in cyber_people_magos.py, _watch.py and _adept.py.
from cyber_people_legs import scribe, scribe_sit
from cyber_people_magos import magos
from cyber_people_watch import watch
from cyber_people_adept import adept

PEOPLE = {
    'scribe': (scribe, (10500, 1700)), 'scribe_sit': (scribe_sit, (10000, 1200)), 'adept': (adept, (4500, 600)),
    'watch': (watch, (7500, 750)), 'MAGOS': (magos, (9400, 950)),
}
