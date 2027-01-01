"""距離場雕形 → 減面網格 → 自訂二進位。座標與遊戲相同：Y 朝上、+Z 朝前、+X 左手邊，單位公尺"""
import bpy, numpy as np, openvdb, json, math, os, sys, gzip
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'web/assets')
A = lambda *a: np.array(a, np.float32)
ln = lambda v: np.sqrt(np.einsum('ij,ij->i', v, v))
def smin(a, b, k): h = np.clip(.5+.5*(b-a)/k, 0, 1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a, b, k): return -smin(-a, -b, k)
def ss(a, b, v): t = np.clip((v-a)/(b-a), 0, 1); return t*t*(3-2*t)
def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz); return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])@np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])@np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])).astype(np.float32)
def ell(P, c, r, R=None): q = P-A(*c); q = q if R is None else q@R; r = A(*r); k0 = ln(q/r); k1 = ln(q/(r*r))+1e-9; return np.where(k0 < 1e-3, -r.min(), k0*(k0-1)/k1)
def cap(P, a, b, ra, rb=None): a, b = A(*a), A(*b); rb = ra if rb is None else rb; ba = b-a; t = np.clip(((P-a)@ba)/max(float(ba@ba), 1e-9), 0, 1); return ln(P-a-t[:, None]*ba)-(ra+(rb-ra)*t)
def chain(P, pts, r, k=.02):
    d = cap(P, pts[0], pts[1], r[0], r[1])
    for i in range(1, len(pts)-1): d = smin(d, cap(P, pts[i], pts[i+1], r[i], r[i+1]), k)
    return d
def box(P, c, h, r=0, R=None): q = P-A(*c); q = np.abs(q if R is None else q@R)-A(*h)+r; return ln(np.maximum(q, 0))+np.minimum(q.max(1), 0)-r
def torus(P, c, R, r, sy=1): q = P-A(*c); return np.hypot(np.hypot(q[:, 0], q[:, 2])-R, q[:, 1]*sy)-r
_g = np.random.default_rng(5).random((32, 32, 32)).astype(np.float32)
def noise(P, f, o=0):
    q = P*f+o; i = np.floor(q).astype(np.int64); t = q-i; t = t*t*(3-2*t); i &= 31; j = (i+1) & 31; x, y, z = t[:, 0], t[:, 1], t[:, 2]; g = lambda a, b, c: _g[a[:, 0], b[:, 1], c[:, 2]]
    return ((g(i, i, i)*(1-x)+g(j, i, i)*x)*(1-y)+(g(i, j, i)*(1-x)+g(j, j, i)*x)*y)*(1-z)+((g(i, i, j)*(1-x)+g(j, i, j)*x)*(1-y)+(g(i, j, j)*(1-x)+g(j, j, j)*x)*y)*z
def chunks(f, P, n=60000): return np.concatenate([f(P[i:i+n]) for i in range(0, len(P), n)])
def split(V, T, L):
    """長邊對切（同一條邊兩側一起切，不會裂開），讓大平面也有足夠的遮蔽取樣點"""
    for _ in range(7):
        E = np.sort(np.stack([T, np.roll(T, -1, 1)], 2).reshape(-1, 2), 1); U, I = np.unique(E, axis=0, return_inverse=True); I = I.reshape(-1, 3); ll = ln(V[U[:, 0]]-V[U[:, 1]]); big = ll > L
        if not big.any(): break
        k = ll[I].argmax(1); top = I[np.arange(len(T)), k]; n = np.zeros(len(U), int)-1; go_ = big.copy(); ok = np.zeros(len(U), int); np.add.at(ok, top, 1); cnt = np.bincount(I.ravel(), minlength=len(U)); go_ &= ok == cnt
        if not go_.any(): go_ = big & (ll == ll.max())
        n[go_] = len(V)+np.arange(go_.sum()); V = np.concatenate([V, (V[U[go_, 0]]+V[U[go_, 1]])/2]); out = [T[(n[I] < 0).all(1)]]
        for t, e in zip(T[(n[I] >= 0).any(1)], n[I][(n[I] >= 0).any(1)]):
            P = []
            for j in range(3):
                P.append(t[j])
                if e[j] >= 0: P.append(e[j])
            s = next(j for j in range(len(P)) if P[j] >= len(V)-go_.sum()); P = P[s:]+P[:s]; out.append(np.array([[P[0], P[j], P[j+1]] for j in range(1, len(P)-1)]))
        T = np.concatenate(out).astype(np.int32)
    return V.astype(np.float32), T
def mesh(f, lo, hi, h, tris, cutl=0):
    """f(P)->距離。回傳頂點、三角形、法線、遮蔽、凸度"""
    lo, hi = A(*lo), A(*hi); n = np.ceil((hi-lo)/h).astype(int)+1; D = np.empty(n, np.float32); Y, Z = [lo[i]+np.arange(n[i], dtype=np.float32)*h for i in (1, 2)]; YZ = np.stack(np.meshgrid(Y, Z, indexing='ij'), -1).reshape(-1, 2)
    for i in range(n[0]): P = np.empty((len(YZ), 3), np.float32); P[:, 0] = lo[0]+i*h; P[:, 1:] = YZ; D[i] = f(P).reshape(n[1], n[2])
    g = openvdb.FloatGrid(h*3); g.copyFromArray(np.clip(D, -h*3, h*3)); v, t, q = g.convertToPolygons(0, 0); v = v*h+lo; F = [tuple(x) for x in q[:, ::-1]]+[tuple(x) for x in t[:, ::-1]]
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(x) for x in v], [], F); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True); m = o.modifiers.new('t', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris/len(o.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
    me = o.data; V = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); T = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', T); T = T.reshape(-1, 3); bpy.data.objects.remove(o); V, T = split(V, T, cutl) if cutl else (V, T); e = max(h*.45, .0012); G = lambda P, e: sum(np.array(s, np.float32)*chunks(f, P+A(*s)*e)[:, None] for s in ((1, -1, -1), (-1, -1, 1), (-1, 1, -1), (1, 1, 1))); N = G(V, e); N /= ln(N)[:, None]+1e-9
    c = np.cross(V[T[:, 1]]-V[T[:, 0]], V[T[:, 2]]-V[T[:, 0]]); 
    if np.mean(np.einsum('ij,ij->i', c, N[T[:, 0]])) < 0: T = T[:, ::-1]
    ao = sum((1/2**i)*np.clip(s-chunks(f, V+N*s), 0, s)/s for i, s in enumerate((.012, .03, .07, .14))); ao = np.clip(1-ao*.62, 0, 1); d0 = chunks(f, V); ce = .0024 if cutl else .006; cv = sum(chunks(f, V+A(*s)*ce) for s in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)))-6*d0; return V, T, N, ao, np.clip(.5+cv/ce*.5, 0, 1)
def write(name, parts, extra=None):
    """parts: {名: dict(v,t,n,a(n×4 uint8), j, w)}"""
    head, blob, at = {'parts': {}, **(extra or {})}, [], 0
    def put(a): 
        nonlocal at; b = a.tobytes(); b += b'\0'*(-len(b) % 4); r = [at, int(a.size)]; blob.append(b); at += len(b); return r
    for k, p in parts.items():
        lo, sc = p['v'].min(0), float(max(np.ptp(p['v'], 0).max(), 1e-6))/65535; d = np.diff(p['t'].ravel().astype(np.int64), prepend=0); e = {'v': put(np.round((p['v']-lo)/sc).clip(0, 65535).astype(np.uint16)), 'o': [*map(float, lo), sc], 'n': put(np.concatenate([np.round(p['n']*127), np.zeros((len(p['n']), 1))], 1).astype(np.int8)), 'a': put(p['a'].astype(np.uint8)), 't': put(d.astype(np.int32))}
        if 'j' in p: e['j'] = put(p['j'].astype(np.uint8)); e['w'] = put(p['w'].astype(np.uint8))
        head['parts'][k] = e; print('EXPORT-', name, k, '頂點', len(p['v']), '面', len(p['t']))
    j = json.dumps(head).encode(); j += b' '*(-len(j) % 4); open(os.path.join(OUT, name+'.bin'), 'wb').write(gzip.compress(np.uint32(len(j)).tobytes()+j+b''.join(blob), 9, mtime=0))
