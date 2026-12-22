# The HD view's models (docs/superpowers/specs/2026-12-22-hd-view-design.md): the geometry kit. Runs in Blender's Python.
# A model is authored in art px in its piece's own space: u right, v south (its front), z up; box() and friends take
# bounds in it. Inside the kit Blender's axes are x = u, y = -v, z. Colours are sRGB hex.
import bpy, bmesh, math, random, hashlib, os, struct, json, gzip
import numpy as np
from contextlib import contextmanager
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import openvdb as vdb

LAYERS = ['stone', 'wood', 'metal', 'cloth', 'leather', 'parch', 'smooth', 'screen']  # tex.py's texture layers; screen: drawn by the shader
R = random.Random(40); M = [np.eye(4)]; OUT = []
EXT = [dict(e=0, tint=0, part=(0, 0, 0, 0), rank=0)]  # e: glow 0..1 (above .5 a flame: it flickers), tint: takes the figure's colour, part: head, the arm at -u, the arm at +u, hem; on the arm at -u the last is how much a writing hand carries it, 1 its pen
STORM = .7  # the glow of the glass a figure has for a face: material.js draws a storm there (ui/livery.test.mjs keeps the two together)

def hexc(h):
    c = np.array([int(h[i:i+2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def rot(axis, a):
    c, s = math.cos(a), math.sin(a); m = np.eye(4); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]
    m[i, i] = c; m[j, j] = c; m[i, j] = -s; m[j, i] = s; return m
def tr(u, v, z): m = np.eye(4); m[:3, 3] = (u, -v, z); return m
def sc(x, y=None, z=None): m = np.eye(4); m[0, 0] = x; m[1, 1] = y or x; m[2, 2] = z or x; return m
@contextmanager
def at(*ms):
    m = M[-1]
    for k in ms: m = m @ k
    M.append(m)
    try: yield
    finally: M.pop()
@contextmanager
def ext(**k):
    EXT.append({**EXT[-1], **k})
    try: yield
    finally: EXT.pop()
class Model:
    def __init__(s): s.v = []; s.f = []; s.uv = []; s.c = []; s.x = []; s.p = []; s.m = []; s.n = 0
CUR = [None]
def add(mat, V, F, UV, col='#ffffff', jit=.12, part=None):
    b = CUR[0]; V = np.asarray(V, float); m = M[-1]; W = V @ m[:3, :3].T + m[:3, 3]
    c = np.asarray(hexc(col) if isinstance(col, str) else col, float)
    if c.ndim == 1: c = np.tile(c * (1 + R.uniform(-jit, jit)), (len(V), 1))
    if np.linalg.det(m[:3, :3]) < 0: # a mirror: the faces turned back
        o = []; k = 0; UV = list(map(tuple, np.asarray(UV).reshape(-1, 2)))
        for f in F: o += UV[k:k+len(f)][::-1]; k += len(f)
        F = [f[::-1] for f in F]; UV = o
    e = EXT[-1]; n = b.n; b.v.append(W); b.c.append(c); b.f += [tuple(i + n for i in f) for f in F]; b.uv.append(np.asarray(UV, float).reshape(-1, 2)); b.n += len(V)
    b.x.append(np.tile((e['e'], e['tint'], 0, e['rank']/3), (len(V), 1))); b.p.append(np.tile(e['part'], (len(V), 1)) if part is None else part(W)); b.m += [LAYERS.index(mat)] * len(F)
TILE = 1 / 26  # a texture's repeat: 26 px, about a metre
_c = {}
def cube(mat, c, s, bev=.35, col='#ffffff', jit=.12, rz=0, seg=1, uv=None):  # centred at (u, v, z), s its sizes
    k = (tuple(round(x, 3) for x in s), bev, seg)
    if k not in _c:
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = [v.co[i] * s[i] for i in range(3)]
        b = min(bev, min(s) * .45)
        if b > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=.5, affect='EDGES')
        bm.normal_update(); V = [tuple(v.co) for v in bm.verts]; F = [tuple(v.index for v in f.verts) for f in bm.faces]
        L = int(np.argmax(s)); U = []
        for f in bm.faces:
            a = int(np.argmax([abs(x) for x in f.normal])); o = [i for i in range(3) if i != a]
            if L in o and o[0] != L: o = o[::-1]
            U += [(v.co[o[0]] * TILE, v.co[o[1]] * TILE) for v in f.verts]
        bm.free(); _c[k] = (V, F, np.array(U))
    V, F, U = _c[k]
    with at(tr(*c), rot('z', rz)): add(mat, V, F, U + [R.random() * 3, R.random() * 3] if uv is None else uv, col, jit)
def box(mat, u0, u1, v0, v1, z0, z1, col='#ffffff', bev=.35, **k):
    cube(mat, ((u0 + u1) / 2, (v0 + v1) / 2, (z0 + z1) / 2), (u1 - u0, v1 - v0, z1 - z0), bev, col, **k)
def fix(V, F, UV):  # outward faces: the signed volume positive
    V = np.asarray(V, float); vol = 0
    for f in F:
        for i in range(1, len(f) - 1): vol += V[f[0]].dot(np.cross(V[f[i]], V[f[i + 1]]))
    if vol >= 0: return V, F, UV
    o = []; k = 0
    for f in F: o += UV[k:k+len(f)][::-1]; k += len(f)
    return V, [f[::-1] for f in F], o
def lathe(mat, prof, seg=16, c=(0, 0, 0), col='#ffffff', ax=None, jit=.1):  # prof: (radius, height) from the foot up
    if seg < 20 and max(p[0] for p in prof) > .9: seg = min(24, round(seg*1.6))  # what is large enough to show its corners is turned finer
    V = []; F = []; UV = []; n = len(prof); d = 0; D = [0]
    for i in range(1, n): d += math.dist(prof[i], prof[i-1]); D.append(d)
    rm = max(p[0] for p in prof); T = TILE
    for r, z in prof: V += [(r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg), z) for j in range(seg)]
    for i in range(n - 1):
        for j in range(seg):
            k = (j + 1) % seg; F.append((i*seg+j, i*seg+k, (i+1)*seg+k, (i+1)*seg+j)); u = 2 * math.pi * rm / seg * T
            UV += [(D[i]*T, j*u), (D[i]*T, (j+1)*u), (D[i+1]*T, (j+1)*u), (D[i+1]*T, j*u)]
    for i, rev in ((0, True), (n - 1, False)):
        if prof[i][0] > 1e-3:
            f = [i*seg+j for j in range(seg)]; f = f[::-1] if rev else f; F.append(tuple(f)); UV += [(V[k][0]*T, V[k][1]*T) for k in f]
    V, F, UV = fix(V, F, UV); ms = [tr(*c)]
    if ax == 'u': ms.append(rot('y', math.pi / 2))
    if ax == 'v': ms.append(rot('x', math.pi / 2))  # up the lathe: south
    with at(*ms): add(mat, V, F, UV, col, jit)
def cyl(mat, c, r, h, seg=14, bev=.25, col='#ffffff', ax=None, jit=.1):  # centred
    b = min(bev, r * .4, h * .4); lathe(mat, [(r - b, -h/2), (r, -h/2 + b), (r, h/2 - b), (r - b, h/2)], seg, c, col, ax, jit)
def cat(P, n=6):
    P = [np.array(p, float) for p in P]; Q = [2*P[0]-P[1]] + P + [2*P[-1]-P[-2]]; o = []
    for i in range(1, len(Q) - 2):
        for k in range(n):
            t = k / n; a, b, c, d = Q[i-1:i+3]; o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return o + [P[-1]]
def sweep(mat, path, prof, ref=None, col='#ffffff', closed=False, rad=None, caps=True, jit=.1):  # path in (u, v, z); prof a closed 2D polygon
    P = np.array(path, float) * (1, -1, 1); n = len(P); D = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0); D /= np.linalg.norm(D, axis=1)[:, None] + 1e-9
    pr = np.array(prof, float); m = len(pr); V = []; F = []; UV = []; Bv = None if ref is None else np.array(ref, float) * (1, -1, 1)
    N = np.cross([0, 0, 1], D[0]); N = np.array([1., 0, 0]) if np.linalg.norm(N) < .1 else N / np.linalg.norm(N)
    for i in range(n):
        if Bv is not None: N = np.cross(Bv, D[i]); N /= np.linalg.norm(N); b = Bv
        else: N = N - D[i] * N.dot(D[i]); N /= np.linalg.norm(N); b = np.cross(D[i], N)
        V.extend(P[i] + (1 if rad is None else rad[i]) * (pr[:, 0:1] * N + pr[:, 1:2] * b))
    T = TILE; d = [0, *np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; d.append(d[-1] + np.linalg.norm(P[0] - P[-1])); q = [0, *np.cumsum(np.linalg.norm(np.roll(pr, -1, 0) - pr, axis=1))]
    for i in range(n if closed else n - 1):
        i2 = (i + 1) % n
        for j in range(m): k = (j + 1) % m; F.append((i*m+j, i*m+k, i2*m+k, i2*m+j)); UV += [(d[i]*T, q[j]*T), (d[i]*T, q[j+1]*T), (d[i+1]*T, q[j+1]*T), (d[i+1]*T, q[j]*T)]
    if caps and not closed:
        F.append(tuple(range(m))[::-1]); UV += [tuple(p*T) for p in pr[::-1]]; F.append(tuple((n-1)*m+j for j in range(m))); UV += [tuple(p*T) for p in pr]
    V, F, UV = fix(V, F, UV); add(mat, V, F, UV, col, jit)
def circ(r, n=8): return [(r * math.cos(2*math.pi*i/n), r * math.sin(2*math.pi*i/n)) for i in range(n)]
def tube(mat, pts, r, seg=8, col='#ffffff', n=5, rib=0, smooth=True, jit=.1):
    P = cat(pts, n) if smooth else pts; sweep(mat, P, circ(r, seg), None, col, rad=[1 + (.25 if (i // 2) % 2 else 0) for i in range(len(P))] if rib else None, jit=jit)
def prism(mat, poly, v0, v1, bev=.25, col='#ffffff', jit=.1):  # a (u, z) polygon from v0 to v1
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, -v1, z)) for x, z in poly]); r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in r['geom']:
        if isinstance(v, bmesh.types.BMVert): v.co.y = -v0
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .5], offset=bev, segments=1, affect='EDGES')
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.normal_update(); bm.verts.index_update(); UV = []
    for f in bm.faces:
        a = int(np.argmax([abs(x) for x in f.normal])); o = [i for i in range(3) if i != a]; UV += [(v.co[o[0]]*TILE, v.co[o[1]]*TILE) for v in f.verts]
    V = [tuple(v.co) for v in bm.verts]; F = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); add(mat, V, F, UV, col, jit)
def ring(mat, outer, inner, v0, v1, col='#ffffff', jit=.1):  # a frame between two (u, z) outlines of the same count, from v0 (back) to v1
    n = len(outer); V = [(x, -v, z) for v in (v1, v0) for P in (outer, inner) for x, z in P]; F = []; T = TILE
    for i in range(n - 1): F += [(i, i+1, n+i+1, n+i), (2*n+i, 3*n+i, 3*n+i+1, 2*n+i+1), (i, 2*n+i, 2*n+i+1, i+1), (n+i, n+i+1, 3*n+i+1, 3*n+i)]
    F += [(0, n, 3*n, 2*n), (n-1, 3*n-1, 4*n-1, 2*n-1)]
    UV = [((V[k][0] + V[k][1]) * T, V[k][2] * T) for f in F for k in f]; V, F, UV = fix(V, F, UV); add(mat, V, F, UV, col, jit)
def arch(w, z0, zs, n=10, cx=0):  # an equilateral pointed arch, its feet at z0, springing at zs
    L = [(-w/2, z0)] + [(-w/2, z0 + (zs-z0)*k/3) for k in range(1, 3)] + [(w/2 + w*math.cos(a), zs + w*math.sin(a)) for a in np.linspace(math.pi, math.pi*2/3, n)]
    return [(x + cx, z) for x, z in L] + [(cx - x, z) for x, z in L[-2::-1]]
def gear(r, teeth=12, t=.18):
    P = []
    for i in range(teeth):
        a = 2*math.pi*i/teeth; s = 2*math.pi/teeth; P += [(r*(1-t), a), (r*(1-t), a+s*.4), (r, a+s*.5), (r, a+s*.9)]
    return [(q*math.cos(a), q*math.sin(a)) for q, a in P]
def quad(mat, P, UV=((0, 0), (1, 0), (1, 1), (0, 1)), col='#ffffff', two=False):  # four (u, v, z) corners, counter-clockwise from the front
    V = np.array(P, float) * (1, -1, 1); F = [(0, 1, 2, 3)]; U = list(UV)
    if two: F.append((3, 2, 1, 0)); U += U[::-1]
    add(mat, V, F, U, col, 0)
# ---- signed distance fields, meshed by OpenVDB; X in the model's Blender axes (x = u, y = -v, z)
def smin(a, b, k): h = np.clip(.5 + .5*(b-a)/k, 0, 1); return b + (a-b)*h - k*h*(1-h)
def smax(a, b, k): return -smin(-a, -b, k)
def ell(X, c, r):
    q = [(X[i]-c[i])/r[i] for i in range(3)]; k0 = np.sqrt(sum(t*t for t in q)); k1 = np.sqrt(sum((t/r[i])**2 for i, t in enumerate(q))) + 1e-9; return k0*(k0-1)/k1
def cap(X, a, b, r0, r1=None):
    r1 = r0 if r1 is None else r1; a = np.array(a, float); b = np.array(b, float); d = b - a
    t = np.clip(sum((X[i]-a[i])*d[i] for i in range(3)) / d.dot(d), 0, 1); return np.sqrt(sum((X[i]-a[i]-d[i]*t)**2 for i in range(3))) - (r0 + (r1-r0)*t)
def sdf_mesh(f, lo, hi, h):
    ax = [np.arange(lo[i], hi[i] + h, h, dtype=np.float32) for i in range(3)]; X = np.meshgrid(*ax, indexing='ij', sparse=True)
    a = np.broadcast_to(f(X), [len(k) for k in ax]).astype(np.float32).copy(); g = vdb.FloatGrid(); g.copyFromArray(a)
    P, T, Q = g.convertToPolygons(0., 0.); P = np.asarray(P, float) * h + np.array(lo); q = np.asarray(Q); F = [tuple(int(i) for i in t) for t in T] + [tuple(int(i) for i in t) for t in Q]
    if np.einsum('ij,ij->', P[q[:, 0]], np.cross(P[q[:, 1]], P[q[:, 2]])) + np.einsum('ij,ij->', P[q[:, 0]], np.cross(P[q[:, 2]], P[q[:, 3]])) < 0: F = [t[::-1] for t in F]
    return P, F
def sdf(mat, f, lo, hi, h, col='#ffffff', colf=None, part=None, ratio=1):
    P, F = sdf_mesh(f, lo, hi, h)
    if ratio < 1:
        me = bpy.data.meshes.new('t'); me.from_pydata(P.tolist(), [], F); o = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(o)
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        P = np.array([v.co[:] for v in e.vertices]); F = [tuple(p.vertices) for p in e.polygons]; bpy.data.objects.remove(o)
    J = np.array([t[:3] for t in F]); n = np.cross(P[J[:, 1]] - P[J[:, 0]], P[J[:, 2]] - P[J[:, 0]]); A = np.argmax(np.abs(n), 1); UV = []
    for t, k in zip(F, A): o = ((1, 2), (0, 2), (0, 1))[k]; UV += [(P[i][o[0]]*TILE, P[i][o[1]]*TILE) for i in t]
    add(mat, P, F, UV, colf(P) if colf else col, .0, part)
# ---- a model: authored by fn, one mesh a level of detail, written in one binary (ui/hd/models.js reads it)
AO_DIRS = [Vector(d) for d in (lambda n: [(math.sqrt(1-z*z)*math.cos(i*2.39996), math.sqrt(1-z*z)*math.sin(i*2.39996), z) for i in range(n) for z in [1 - 2*(i+.5)/n]])(72)]
def apart(b, move=True):
    """two pieces' faces in one plane, one over the other, would flicker: the later one set a hair proud. -> how many"""
    piece = [i for i, v in enumerate(b.v) for _ in range(len(v))]; V = np.concatenate(b.v); L = {}; hits = 0
    for f, m in zip(b.f, b.m):
        P = V[list(f)]; ax = next((a for a in range(3) if np.ptp(P[:, a]) < .004), None)
        if ax is None: continue
        q = np.delete(P, ax, 1); lo, hi = q.min(0), q.max(0)
        if (hi-lo).min() < .8 or np.prod(hi-lo) < 2.5: continue
        up = np.cross(P[1]-P[0], P[2]-P[0])[ax] > 0
        if ax == 2 and not up: continue  # an underside: nobody sees it
        L.setdefault((ax, up), []).append([float(P[0, ax]), lo, hi, piece[f[0]], list(f)])
    for (ax, up), G in L.items():
        G.sort(key=lambda g: g[3])
        for i, g in enumerate(G):
            for h in G[:i]:
                if h[3] == g[3] or abs(h[0]-g[0]) >= .1 or (np.minimum(g[2], h[2])-np.maximum(g[1], h[1])).min() <= .5: continue
                hits += 1
                if move: g[0] = h[0]+(.14 if up else -.14); V[g[4], ax] = g[0]
    if move: k = 0; b.v = [V[(k := k+len(v))-len(v):k] for v in b.v]
    return hits
def soften(me):  # cloth has no hard edge but its hem: a fold's crest stays round
    c = LAYERS.index('cloth'); w = LAYERS.index('leather'); E = {}
    for p in me.polygons:
        if p.material_index in (c, w):
            for e in p.edge_keys: E.setdefault(e, []).append(p.normal)
    sharp = me.attributes.get('sharp_edge')
    for i, e in enumerate(me.edges):
        n = E.get(e.key)
        if sharp and n and len(n) == 2 and n[0].dot(n[1]) > -.1: sharp.data[i].value = False
def model(name, fn, tris=(6000, 800), box=None, ao=9, figure=False, ground=True, whole=False):
    """tris: the most triangles near and far; box: [u0, u1, v0, v1, z0, z1] what it must stay in; ao: how far a crevice looks (px); whole: drawn by hand to its size, never thinned (a box thinned loses half its faces)"""
    R.seed(hashlib.md5(name.encode()).hexdigest()); CUR[0] = b = Model(); M[:] = [np.eye(4)]; fn()
    for _ in range(6):
        if not apart(b): break
    assert not apart(b, False), (name, 'pieces in one plane')
    V = np.concatenate(b.v); me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], b.f)
    assert len(me.loops) == sum(len(u) for u in b.uv), name
    me.uv_layers.new(name='UV').data.foreach_set('uv', np.concatenate(b.uv).ravel().astype(np.float32))
    for n, a in (('col', np.hstack([np.concatenate(b.c), np.ones((len(V), 1))])), ('ext', np.concatenate(b.x)), ('part', np.concatenate(b.p))):
        me.color_attributes.new(n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', a.ravel().astype(np.float32))
    for l in LAYERS: me.materials.append(bpy.data.materials.get(l) or bpy.data.materials.new(l))
    me.polygons.foreach_set('material_index', b.m); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(42))
    if figure: soften(me)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); full = sum(len(f) - 2 for f in b.f); lods = []; tree = None; assert not whole or full <= tris[0], (name, 'drawn with too many triangles', full, tris)
    bb = [float(x) for x in (V[:, 0].min(), V[:, 0].max(), -V[:, 1].max(), -V[:, 1].min(), V[:, 2].min(), V[:, 2].max())]
    if box:
        over = [bb[i] - box[i] if i % 2 else box[i] - bb[i] for i in range(6)]; assert max(over) <= 2, (name, 'out of its box', [round(x, 1) for x in bb], box)
    for want in tris:
        o.modifiers.clear(); t = o.modifiers.new('t', 'TRIANGULATE')
        if full > want: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = want / full
        w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 60
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); L = len(e.loops); nv = len(e.vertices)
        co = np.empty(nv*3, np.float32); e.vertices.foreach_get('co', co); co = co.reshape(-1, 3); vi = np.empty(L, np.int32); e.loops.foreach_get('vertex_index', vi)
        no = np.array([c.vector[:] for c in e.corner_normals]); no[np.linalg.norm(no, axis=1) < .5] = (0, 0, 1); assert np.abs(co).max() < 255, (name, 'too large for its 16 bits a coordinate'); uv = np.empty(L*2, np.float32); e.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        A = {}
        for n in ('col', 'ext', 'part'): a = np.empty(nv*4, np.float32); e.color_attributes[n].data.foreach_get('color', a); A[n] = a.reshape(-1, 4)
        mi = np.empty(len(e.polygons), np.int32); e.polygons.foreach_get('material_index', mi); lay = np.empty(L, np.int32)
        for p in e.polygons: lay[p.loop_start:p.loop_start+p.loop_total] = mi[p.index]
        tri = np.array([t.loops[:] for t in e.loop_triangles]).reshape(-1, 3)
        if tree is None:
            P = [tuple(x) for x in co]; F = [tuple(t.vertices) for t in e.loop_triangles]
            if ground: k = len(P); P += [(-999, -999, -.05), (999, -999, -.05), (999, 999, -.05), (-999, 999, -.05)]; F += [(k, k+1, k+2), (k, k+2, k+3)]
            tree = BVHTree.FromPolygons(P, F)
        # what the open sky sees of each corner: rays over its hemisphere, the near hits counting most
        key = np.round(np.hstack([co[vi], no]), 2); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); ao_ = np.empty(len(first))
        for i, j in enumerate(first):
            N = Vector(no[j]); p = Vector(co[vi[j]]) + N * .12; s = t_ = 0
            for d in AO_DIRS:
                k = N.dot(d)
                if k <= .05: continue
                t_ += k; h = tree.ray_cast(p, d, ao)[3]; s += k * (1 if h is None else min(1, h / ao) ** .7)
            ao_[i] = s / max(t_, 1e-6)
        aoc = ao_[inv.ravel()]
        pos = np.stack([co[vi, 0], co[vi, 2], -co[vi, 1]], 1); nn = np.stack([no[:, 0], no[:, 2], -no[:, 1]], 1)  # to GL: x = u, y = up, z = v
        rec = np.zeros(L, np.dtype([('p', '<i2', 3), ('l', '<i2'), ('n', 'i1', 4), ('uv', '<i2', 2), ('c', 'u1', 4), ('x', 'u1', 4), ('q', 'u1', 4)]))
        rec['p'] = np.round(pos * 128).clip(-32767, 32767); rec['l'] = lay; rec['n'][:, :3] = np.round(nn * 127).clip(-127, 127); uv = uv*np.where((lay == 3) | (lay == 4), 1.8, 1)[:, None] if figure else uv; pane = lay == LAYERS.index('screen'); uv = np.where(pane[:, None], uv, uv - np.floor(uv.min(0))); rec['uv'] = np.round(uv * 1024).clip(-32767, 32767)
        rec['c'][:, :3] = np.round(np.sqrt(A['col'][vi, :3].clip(0, 1)) * 255); rec['c'][:, 3] = np.round(aoc.clip(0, 1) * 255)  # colours stored as their square roots
        rec['x'] = np.round(A['ext'][vi].clip(0, 1) * 255); rec['q'] = np.round(A['part'][vi].clip(0, 1) * 255)
        u, idx = np.unique(rec, return_inverse=True); ix = idx.ravel()[tri]
        order = np.argsort(ix.min(1), kind='stable'); lods.append((u.tobytes(), ix[order].astype(np.uint32 if len(u) > 65535 else np.uint16)))
    bpy.data.objects.remove(o); OUT.append((name, bb, lods)); print(name, full, [len(l[1]) for l in lods], [round(x, 1) for x in bb], flush=True)
def read(path):  # a file's models, as model() leaves them in OUT
    raw = gzip.decompress(open(path + '.bin', 'rb').read())
    return [(n, m['box'], [(raw[l['v']:l['v']+l['nv']*28], np.frombuffer(raw, np.uint32 if l['w'] == 4 else np.uint16, l['ni'], l['i'])) for l in m['lods']]) for n, m in json.load(open(path + '.json'))['models'].items()]
def write(path, keep=False):  # keep: the models already there that were not built again stay; the file is then never fresh
    if keep and os.path.exists(path + '.json'):
        new = {o[0] for o in OUT}; OUT.extend(o for o in read(path) if o[0] not in new)
    # the sources this was built from (ui/hdview.test.mjs compares: CI has no Blender)
    here = os.path.dirname(os.path.abspath(__file__)); src = hashlib.sha256(b''.join(open(os.path.join(here, f), 'rb').read().replace(b'\r', b'') for f in sorted(os.listdir(here)) if f.endswith('.py') and f != 'tex.py')).hexdigest()
    head = {'sources': 'a part only' if keep else src, 'stride': 28, 'layers': LAYERS, 'models': {}}; blob = b''
    for name, bb, lods in OUT:
        ls = []
        for v, ix in lods:
            blob += b'\0' * (-len(blob) % 4); a = len(blob); blob += v; blob += b'\0' * (-len(blob) % 4); c = len(blob); blob += ix.tobytes()
            ls.append({'v': a, 'nv': len(v) // 28, 'i': c, 'ni': int(ix.size), 'w': ix.dtype.itemsize})
        head['models'][name] = {'box': [round(x, 2) for x in bb], 'lods': ls}
    pack = gzip.compress(blob, 9, mtime=0); open(path + '.bin', 'wb').write(pack); json.dump(head, open(path + '.json', 'w'), separators=(',', ':'))
    print(path, len(OUT), 'models', len(pack), 'bytes packed,', len(blob), 'read,', sum(l['ni'] // 3 for m in head['models'].values() for l in m['lods']), 'tris')
