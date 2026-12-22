# One world's own HD set, built from its script (docs/hd-worlds.md): run in Blender 5.2 or later
#   blender -b --factory-startup --python tools/hd_art/worlds/build.py -- <id | path of a world's .py> [out folder] [names...]
# <id>: tools/hd_art/worlds/<id>.py into ui/hd/worlds/<id>/; a path: into the folder given (a pack's theme). names: only these are built,
# the others kept as they are (a whole build is wanted at the end). Writes hd-models.json and hd-models.bin.
# The script holds MODELS = { piece: (function, (triangles near, far)) } and may hold FAR = { piece: function }, a far shape
# drawn by hand; the pieces' names and the room each has are the shared ones' (tools/hd_art/build.py).
import sys, os, glob, hashlib, json, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__)); TOP = os.path.dirname(HERE); sys.path.insert(0, TOP)
import kit
from kit import model, OUT, write
from build import MODELS as SHARED
PEOPLE = ('scribe', 'scribe_sit', 'adept', 'watch', 'MAGOS'); PACKED, TRIS = 2 * 1024 * 1024, 260000  # ui/hd/worlds.js, src-tauri/src/packs.rs
a = sys.argv[sys.argv.index('--')+1:]; own = a[0].endswith('.py'); src = os.path.abspath(a[0]) if own else os.path.join(HERE, a[0] + '.py')
out = a[1] if own else os.path.join(TOP, '..', '..', 'ui', 'hd', 'worlds', a[0]); names = a[2 if own else 1:]
parts = sorted(glob.glob(src[:-3] + '_*.py')); sys.path.insert(0, os.path.dirname(src))  # a long script may be cut in parts beside it: <id>_people.py, imported by it
def sources(): return hashlib.sha256(b''.join(open(p, 'rb').read().replace(b'\r', b'') for p in [*(os.path.join(TOP, f) for f in ('cloth.py', 'figures.py', 'furniture.py', 'kit.py')), os.path.abspath(__file__), src, *parts])).hexdigest()
was = sources(); spec = importlib.util.spec_from_file_location('world', src); W = importlib.util.module_from_spec(spec); spec.loader.exec_module(W)
FAR = getattr(W, 'FAR', {}); bad = [f'{n}: not a piece of the hall' for n in W.MODELS if n not in SHARED]
for n, (fn, tris) in W.MODELS.items():
    if names and n not in names or n not in SHARED: continue
    box = SHARED[n][2]
    try:
        model(n, fn, tris[:1] if n in FAR else tris, box, ao=60 if n.startswith('TOWER') else 9, figure=n in PEOPLE)
        if n in FAR: model(n, FAR[n], tris[1:], box, whole=True); far = OUT.pop(); OUT[-1][2].extend(far[2])
    except Exception as e: bad.append(f'{n}: {type(e).__name__} {e}')
if bad: print('\n'.join('Error: ' + b for b in bad), 'nothing written', sep='\n', flush=True); os._exit(1)
os.makedirs(out, exist_ok=True); path = os.path.join(out, 'hd-models'); write(path, keep=bool(names))
if not names:
    head = json.load(open(path + '.json')); assert was == sources(), 'a source changed while it was built'
    head['models'] = {n: head['models'][n] for n in W.MODELS}; head['sources'] = was; json.dump(head, open(path + '.json', 'w'), separators=(',', ':'))
    size = os.path.getsize(path + '.bin'); tris = sum(l['ni'] // 3 for m in head['models'].values() for l in m['lods'])
    if size > PACKED or tris > TRIS: print(f'Error: {size} bytes, {tris} triangles: {PACKED} and {TRIS} at most', flush=True); os._exit(1)
