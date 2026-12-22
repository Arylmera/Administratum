# Orbital Station's crew, each in its own part: the flight controller (standing, seated), the director, the watchman, the adept.
from orbital_people_scribe import scribe, scribe_sit
from orbital_people_director import director
from orbital_people_watch import watch
from orbital_people_adept import adept

PEOPLE = {'scribe': (scribe, (9200, 1100)), 'scribe_sit': (scribe_sit, (9200, 1100)), 'adept': (adept, (5200, 700)), 'watch': (watch, (10000, 1100)), 'MAGOS': (director, (16000, 1200))}
