# The models of the 3D Anime view, drawn (Blender 5.2): blender -b --factory-startup --python-exit-code 1 --python tools/hd_art/anime/build.py -- <set> [names]
# <set>: shared -> ui/hd/anime/models.{bin,json}; a world -> ui/hd/worlds/<id>/hd-anime.{bin,json}. names: only these are kept
# new, the others stay as they are (a whole build is wanted at the end). They are laid over the 3D HD view's models: a piece
# not drawn here stays that one. Each script beside this one draws its pieces when it is run.
import sys, os, json, glob, hashlib, runpy
HERE = os.path.dirname(os.path.abspath(__file__)); TOP = os.path.dirname(HERE); UI = os.path.join(TOP, '..', '..', 'ui', 'hd'); sys.path[:0] = [HERE, TOP]
import kit
SHARED = ('people', 'magos', 'watch', 'desk', 'shelf', 'papers', 'wall')
# where these figures' arms turn, art px, when it is not where the 3D HD ones' do (ui/hd/figures.js SHOULDER)
SHOULDER = {'scribe_sit': 27.4, 'adept': 21.7}; OWN = {'darwin': {'scribe': 28.6, 'adept': 19}}
a = sys.argv[sys.argv.index('--')+1:]; of, names = a[0], a[1:]
parts = SHARED if of == 'shared' else [f'{of}_{p}' for p in ('people', 'things', 'wall')]
path = os.path.join(UI, 'anime', 'models') if of == 'shared' else os.path.join(UI, 'worlds', of, 'hd-anime')
used = sorted([*(os.path.join(TOP, f) for f in ('cloth.py', 'figures.py', 'furniture.py', 'kit.py')), os.path.abspath(__file__), *(os.path.join(HERE, p + '.py') for p in parts), *([os.path.join(HERE, 'seat.py')] if of == 'shared' else [])], key=os.path.basename)
def sources(): return hashlib.sha256(b''.join(open(p, 'rb').read().replace(b'\r', b'') for p in used)).hexdigest()
was = sources(); write = kit.write; kit.write = lambda *a, **k: None  # each script would write its own file: one is written here
if names: draw = kit.model; kit.model = lambda n, *a, **k: draw(n, *a, **k) if n in names else kit.OUT.append((n, None, []))
for p in parts: sys.argv = [p, '--', path]; runpy.run_path(os.path.join(HERE, p + '.py'), run_name='__main__')
kit.OUT[:] = [o for o in kit.OUT if o[1]]; made = [o[0] for o in kit.OUT]; assert len(made) == len(set(made)), 'a piece drawn twice'
os.makedirs(os.path.dirname(path), exist_ok=True); write(path, keep=bool(names))
if not names:
    assert was == sources(), 'a source changed while it was built'
    head = json.load(open(path + '.json')); head['sources'] = was
    head['shoulder'] = {**SHOULDER, **OWN.get(of, {})}
    json.dump(head, open(path + '.json', 'w'), separators=(',', ':'))
