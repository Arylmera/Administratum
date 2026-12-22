# Darwin in the HD view: a Victorian laboratory. Walnut, brass, glass and green plaster; original designs.
# Its pieces are in darwin_<part>.py, its people in darwin_people.py.
import importlib, os, glob
from build import MODELS as SHARED
from darwin_kit import *
from darwin_people import PEOPLE

def crude(name):
    u0, u1, v0, v1, z0, z1 = SHARED[name][2] or {'WINDOW': (0, 36, 0, 3, 0, 90), 'LEAF': (0, 16, -1, 1, 0, 46)}.get(name, (-200, 200, -200, 200, 0, 1100))
    def f():
        if name.startswith('TOWER'):
            with at(sc(.2)): lathe('stone', [(160, 0), (110, 600), (30, 1100)], 9, col='#4a463a')
        else: box('wood', u0+.5, u1-.5, v0+.5, min(v1-.5, v0+6), z0, z0+(z1-z0)*.7, WAL, .5)
    return f

MODELS = {n: (crude(n), (120, 60)) for n in SHARED if ' ' not in n and n not in PEOPLE}
FAR = {}
for part in ('desk', 'lord', 'cog', 'walls', 'things', 'yard'):
    if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'darwin_{part}.py')):
        M = importlib.import_module(f'darwin_{part}'); MODELS.update(M.MODELS); FAR.update(getattr(M, 'FAR', {}))
MODELS.update(PEOPLE)
