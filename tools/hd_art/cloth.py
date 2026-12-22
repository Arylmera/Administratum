# Cloth that falls: a panel is cut flat, pinned where it is sewn, and let down by Blender's cloth solver on what it covers
# (a body, a lap, the arms, the ground), so its folds come from its weight. Runs in Blender's Python, in kit.py's axes
# (x = u, y = -v, z up; art px, one is about 4 cm).
import bpy, math
import numpy as np
import kit
from kit import add, sdf_mesh, TILE
from mathutils.bvhtree import BVHTree
from mathutils import Vector

class Panel:
    """a grid of n rows (down the cloth) by m columns (round it), at: (row 0..1, column 0..1) -> where it starts; closed: its last column is sewn to its first. Its right side is where down x along the columns points: seen from there, columns run to the left"""
    def __init__(s, n, m, at, closed=False):
        s.n, s.m, s.closed = n, m, closed; s.V = np.array([[at(i/(n-1), j/(m if closed else m-1)) for j in range(m)] for i in range(n)], float)
    def faces(s, r0=0, r1=None, c0=0, c1=None):  # the quads of rows r0..r1 and columns c0..c1
        r1 = s.n-1 if r1 is None else r1; c1 = (s.m if s.closed else s.m-1) if c1 is None else c1
        return [(i*s.m+j, i*s.m+(j+1) % s.m, (i+1)*s.m+(j+1) % s.m, (i+1)*s.m+j) for i in range(r0, r1) for j in range(c0, c1)]
    def flat(s, V):  # its pattern: how far down and round each corner lies, measured on the cloth as it was cut
        d = np.concatenate([np.zeros((1, s.m)), np.cumsum(np.linalg.norm(np.diff(V, axis=0), axis=2), 0)]); w = np.linalg.norm(np.roll(V, -1, 1)-V, axis=2).mean(0)
        u = np.concatenate([[0], np.cumsum(w)]); return d, u

def normals(s, V):
    P = V.reshape(-1, 3); N = np.zeros_like(P); F = np.array(s.faces()); n = np.cross(P[F[:, 2]]-P[F[:, 0]], P[F[:, 3]]-P[F[:, 1]])
    for k in range(4): np.add.at(N, F[:, k], n)
    return (N/(np.linalg.norm(N, axis=1)[:, None]+1e-9)).reshape(V.shape)

def _object(name, V, F):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(V, float).reshape(-1, 3).tolist(), [], F); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def fall(p, pins, over, frames=70, weight=1., stiff=1., gap=.32, own=True, drag=2.):
    """let the panel down. pins: (row, column) -> 0..1, how firmly each corner is held; over: [(V, F)] what it lies on; -> its corners"""
    sc = bpy.context.scene; sc.gravity = (0, 0, -60); sc.frame_start = 1; sc.frame_end = frames+1; made = []
    for V, F in over:
        o = _object('under', V, F); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = gap; o.collision.thickness_inner = .4; o.collision.cloth_friction = 12; made.append(o)
    o = _object('cloth', p.V, p.faces()); made.append(o); g = o.vertex_groups.new(name='pin')
    for i in range(p.n):
        for j in range(p.m):
            w = pins(i, j)
            if w > 0: g.add([i*p.m+j], w, 'REPLACE')
    c = o.modifiers.new('cloth', 'CLOTH'); k = c.settings; k.quality = 7; k.mass = .3*weight; k.air_damping = drag; k.tension_stiffness = k.compression_stiffness = 22*stiff; k.shear_stiffness = 8*stiff; k.bending_stiffness = .35*stiff; k.tension_damping = k.compression_damping = 8; k.vertex_group_mass = 'pin'; k.pin_stiffness = 1
    q = c.collision_settings; q.collision_quality = 3; q.distance_min = gap; q.use_self_collision = own; q.self_distance_min = .3; c.point_cache.frame_start = 1; c.point_cache.frame_end = frames+1
    for f in range(1, frames+2): sc.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = np.empty(len(e.vertices)*3); e.vertices.foreach_get('co', V)
    for m in made: d = m.data; bpy.data.objects.remove(m); bpy.data.meshes.remove(d)
    assert np.isfinite(V).all(), 'the cloth blew up'
    return V.reshape(p.V.shape)

def sew(p, V, mat='cloth', col='#ffffff', thick=.45, rows=(0, None), cols=(0, None), proud=0., part=None, shade=None, inside=True):
    """the fallen panel, or a band of it, as solid cloth of this thickness, its weave running with the pattern. proud: how far it stands off the panel (a border sewn on). shade: its corners, the outer side's then the inner's -> how light; inside: its inner side is drawn, True or for its last rows only"""
    N = normals(p, V); P = V.reshape(-1, 3); n = N.reshape(-1, 3); d, u = p.flat(p.V); F = p.faces(rows[0], rows[1], cols[0], cols[1]); used = sorted({i for f in F for i in f}); at = {v: i for i, v in enumerate(used)}; k = len(used)
    top = P[used]+n[used]*proud; low = P[used]+n[used]*(min(0, proud)-thick); G = []; UV = []
    uv = lambda v, j: (d[v//p.m, v % p.m]*TILE, u[j]*TILE)
    edge = {}
    for f in F:
        i, j = f[0]//p.m, f[0] % p.m; c = [uv(f[0], j), uv(f[1], j+1), uv(f[2], j+1), uv(f[3], j)]; t = [at[v] for v in f]; G.append(tuple(t)); UV += c
        if inside is True or i >= p.n-1-inside: G.append(tuple(x+k for x in t[::-1])); UV += c[::-1]
        for a in range(4): e = (t[a], t[(a+1) % 4]); edge.pop((e[1], e[0]), None) or edge.__setitem__(e, (c[a], c[(a+1) % 4]))
    for (a, b), (ca, cb) in edge.items(): G.append((b, a, a+k, b+k)); UV += [cb, ca, ca, cb]
    W = np.vstack([top, low]); C = kit.hexc(col)[None]*np.ones((len(W), 1)) if shade is None else kit.hexc(col)[None]*shade(W)
    add(mat, W, G, UV, C, 0, part)

def solid(f, lo, hi, h=.7): return sdf_mesh(f, lo, hi, h)  # a field as something cloth lies on
def cloth_as(p, V, off=.1):  # a fallen panel as something the next one lies on
    return ((V+normals(p, V)*off).reshape(-1, 3), p.faces())

class Seen:  # where a ray from the front, the back or above meets what is already dressed
    def __init__(s, *under): s.t = [BVHTree.FromPolygons([tuple(q) for q in V], [tuple(f) for f in F]) for V, F in under]
    def _hit(s, o, d): return min((h[3] for h in (t.ray_cast(Vector(o), Vector(d)) for t in s.t) if h[0] is not None), default=30.)
    def front(s, u, z): return 40-s._hit((u, -40, z), (0, 1, 0))
    def back(s, u, z): return -40+s._hit((u, 40, z), (0, -1, 0))
    def top(s, u, v): return 80-s._hit((u, -v, 80), (0, 0, -1))
