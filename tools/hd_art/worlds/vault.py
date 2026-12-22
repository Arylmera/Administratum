# Vault 111's own HD pieces, an underground shelter of a retro atomic age, original designs: the parts are
# vault_desk.py, vault_big.py, vault_walls.py, vault_shelves.py, vault_clutter.py, the people vault_people.py.
from vault_kit import *
from vault_people import PEOPLE
from build import MODELS as SHARED

def crude(name):
    u0, u1, v0, v1, z0, z1 = SHARED[name][2] or ((0, 36, 0, 3, 0, 100) if name == 'WINDOW' else (0, 16, 0, 3, 0, 47) if name == 'LEAF' else (-40, 40, -40, -37, 0, 275))
    return lambda: box('smooth', u0+.5, u1-.5, max(v0, 0)+.2, min(v1, max(v0, 0)+3) if not name.startswith("TOWER") else v1, z0+1 if z0 else 0, z1*.8, STEEL, 1)

MODELS = {n: (crude(n), (60, 30)) for n in SHARED if ' ' not in n and n not in PEOPLE}
FAR = {}
import importlib
for m in ('vault_desk', 'vault_big', 'vault_walls', 'vault_shelves', 'vault_clutter'):
    try: m = importlib.import_module(m)
    except ModuleNotFoundError: continue
    MODELS.update({n: (f, (near, far)) for n, (f, near, far) in m.PIECES.items()}); FAR.update(m.FARS)
MODELS.update(PEOPLE)
