# Vault 111's people: the dweller (vault_people_dweller.py and its parts), the Overseer and the security guard
# (vault_people_magos.py), the helper robot (vault_people_adept.py). Original designs.
from vault_people_magos import scribe, scribe_sit, magos, watch
from vault_people_adept import adept

PEOPLE = {'scribe': (scribe, (9500, 1000)), 'scribe_sit': (scribe_sit, (9500, 1000)), 'adept': (adept, (4500, 600)),
          'watch': (watch, (7500, 800)), 'MAGOS': (magos, (9500, 1000))}
