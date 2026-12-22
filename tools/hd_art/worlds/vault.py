# Vault 111's own HD pieces, an underground shelter of a retro atomic age, original designs: the parts are
# vault_desk.py, vault_big.py, vault_walls.py, vault_shelves.py, vault_clutter.py, the people vault_people.py.
from vault_kit import *
from vault_people import PEOPLE
import vault_desk, vault_big, vault_walls, vault_shelves, vault_clutter

MODELS = {}
FAR = {}
for m in (vault_desk, vault_big, vault_walls, vault_shelves, vault_clutter):
    MODELS.update({n: (f, (near, far)) for n, (f, near, far) in m.PIECES.items()}); FAR.update(m.FARS)
MODELS.update(PEOPLE)
