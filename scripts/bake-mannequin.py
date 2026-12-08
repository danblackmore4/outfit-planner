"""Clean the uploaded mannequin and bake it for the app.

Removes the base plate and support rod, scales it so the soles sit at y=0 and the
top of the head at 1.68 m, marks arm vertices, and writes:
  - a geometry-only GLB with POSITION, NORMAL, indices and _ARMWEIGHT
  - a TypeScript file with the body's measured outline and arm line
"""
import json, struct, sys
import numpy as np

src, out_glb, out_ts = sys.argv[1:4]
b = open(src, 'rb').read()
clen = struct.unpack('<I', b[12:16])[0]
j = json.loads(b[20:20 + clen])
off = 20 + clen
blen = struct.unpack('<I', b[off:off + 4])[0]
bin_ = b[off + 8:off + 8 + blen]

def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
    comp = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    arr = np.frombuffer(bin_, dtype=comp, count=a['count'] * n, offset=start)
    return arr.reshape(-1, n) if n > 1 else arr

prim = j['meshes'][0]['primitives'][0]
pos = acc(prim['attributes']['POSITION']).astype(np.float64)
nrm = acc(prim['attributes']['NORMAL']).astype(np.float64)
uv = acc(prim['attributes']['TEXCOORD_0']).astype(np.float32)
tri = acc(prim['indices']).astype(np.int64).reshape(-1, 3)

PLATE_TOP = -0.937
HEAD_TOP = pos[:, 1].max()
plate = pos[:, 1] < PLATE_TOP
rod = (np.abs(pos[:, 0]) < 0.008) & (np.abs(pos[:, 2]) < 0.007) & (pos[:, 1] < -0.13)
drop = plate | rod
keep_tri = ~drop[tri].any(axis=1)
tri = tri[keep_tri]
used = np.unique(tri)
remap = -np.ones(len(pos), dtype=np.int64); remap[used] = np.arange(len(used))
pos = pos[used]; nrm = nrm[used]; uv = uv[used]; tri = remap[tri]

H = 1.68
s = H / (HEAD_TOP - PLATE_TOP)
pos[:, 1] = (pos[:, 1] - PLATE_TOP) * s
pos[:, 0] *= s; pos[:, 2] *= s
pos[:, 0] -= 0.0  # already centred

# --- Find the arms ---------------------------------------------------------------
# The arms hang at the sides. Per 1 cm row, the outer edge of the arm is the
# widest point; the arm is about 2 radii wide, with the radius growing from the
# wrist to the elbow and upper arm. Anything further out than that is arm.
def smoothstep(a, b2, x):
    t = np.clip((x - a) / (b2 - a), 0, 1); return t * t * (3 - 2 * t)

def smooth(a, k=5):
    pad = np.pad(a, k // 2, mode='edge'); return np.convolve(pad, np.ones(k) / k, mode='valid')

rows = np.arange(0, int(round(H * 100)) + 1)
row_max = np.zeros(len(rows))
for r in rows:
    m = np.abs(pos[:, 1] - r / 100) < 0.008
    row_max[r] = np.abs(pos[m, 0]).max() if m.any() else (row_max[r - 1] if r else 0.0)
edge = smooth(row_max, 7)

HAND_BOTTOM, ARMPIT, SHOULDER_TOP = 0.71, 1.33, 1.43
def radius(yy):
    return np.interp(yy, [0.71, 0.95, 1.05, 1.33], [0.024, 0.026, 0.04, 0.037])

y = pos[:, 1]; ax = np.abs(pos[:, 0])
ri = np.clip(np.round(y * 100).astype(int), 0, len(rows) - 1)
threshold = edge[ri] - 2 * radius(y) - 0.004
# Lower down (hands and forearms) there is a clear gap between arm and thigh or
# waist: use it directly, as it is more reliable than the radius estimate there.
GAP_TOP = 0.94
for r in range(int(HAND_BOTTOM * 100) - 1, int(GAP_TOP * 100) + 1):
    m = np.abs(pos[:, 1] - r / 100) < 0.006
    xs = np.sort(np.abs(pos[m, 0]))
    gaps = np.where((np.diff(xs) > 0.011) & (xs[:-1] > 0.1))[0]
    if len(gaps):
        threshold[ri == r] = (xs[gaps[-1]] + xs[gaps[-1] + 1]) / 2

# The arm's depth: the mean z of the outermost points in each row. Points far in
# front of or behind it (the side of the chest) are not arm.
arm_z = np.zeros(len(rows))
for r in rows:
    m = (np.abs(pos[:, 1] - r / 100) < 0.008) & (np.abs(pos[:, 0]) > edge[r] - radius(r / 100))
    arm_z[r] = pos[m, 2].mean() if m.any() else 0.0
arm_z = smooth(arm_z, 9)
near_arm = 1 - smoothstep(1.5, 2.0, np.abs(pos[:, 2] - arm_z[ri]) / radius(y))

w = np.zeros(len(pos))
in_arm = (y >= HAND_BOTTOM - 0.01) & (y <= ARMPIT)
w[in_arm] = (smoothstep(threshold - 0.004, threshold + 0.004, ax) * near_arm)[in_arm]
cap = (y > ARMPIT) & (y < SHOULDER_TOP)
w[cap] = (smoothstep(threshold - 0.03, threshold + 0.01, ax) * near_arm * (1 - smoothstep(ARMPIT, SHOULDER_TOP, y)))[cap]
# A few thigh points beside the fingertips can slip through; the hands are all further out.
w[(y < HAND_BOTTOM + 0.08) & (ax < 0.172)] = 0
# Below the armpit the arm's surface only joins the body near the top, so below
# SEPARATE_TOP every point connected to a hand (through triangle edges) is arm and
# nothing else is. This is exact, unlike the distance guesses above, which miss the
# inner forearm where it nearly touches the waist and hips.
SEPARATE_TOP = 1.19
_, weld = np.unique(np.round(pos / 1e-5).astype(np.int64), axis=0, return_inverse=True)
weld = weld.ravel()
nw = int(weld.max()) + 1
wy = np.zeros(nw); wy[weld] = pos[:, 1]
wx = np.zeros(nw); wx[weld] = pos[:, 0]
neighbours = [[] for _ in range(nw)]
for a, b2, c in weld[tri].reshape(-1, 3):
    neighbours[a] += (b2, c); neighbours[b2] += (a, c); neighbours[c] += (a, b2)
connected = np.zeros(nw, bool)
for side in (1, -1):
    hand = np.where((wy < 0.78) & (wx * side > 0.19))[0]
    seed = int(hand[np.argmin(wy[hand])])
    stack = [seed]; connected[seed] = True
    while stack:
        v = stack.pop()
        for u in neighbours[v]:
            if not connected[u] and wy[u] < SEPARATE_TOP:
                connected[u] = True; stack.append(u)
assert connected.sum() < 2500, 'the arms joined the body: lower SEPARATE_TOP'
low = y < SEPARATE_TOP - 0.02
w[low] = connected[weld][low].astype(float)
# Blend into the distance guess over the last 2 cm, so the weights stay smooth.
band = (y >= SEPARATE_TOP - 0.02) & (y < SEPARATE_TOP)
w[band] = np.maximum(w[band], connected[weld][band])
print('arm vertices', int((w > 0.5).sum()), 'of', len(w))

# Body outline without the arms, smoothed.
body_half = np.zeros(len(rows))
for r in rows:
    m = (np.abs(pos[:, 1] - r / 100) < 0.008) & (w < 0.5)
    body_half[r] = np.abs(pos[m, 0]).max() if m.any() else (body_half[r - 1] if r else 0.0)
body_half = np.maximum(smooth(body_half, 5), 0.001)

def arm_center(yy):
    return float(edge[int(round(yy * 100))] - radius(yy))
SHOULDER_Y, WRIST_Y = ARMPIT, HAND_BOTTOM + 0.17
def arm_at(yy):
    return arm_center(yy)

# --- Write GLB -----------------------------------------------------------------
# Geometry, the arm weights, and the model's own chrome material and textures.
P = pos.astype(np.float32); N = nrm.astype(np.float32); W = w.astype(np.float32); UV = uv.astype(np.float32)
I = tri.astype(np.uint16 if len(P) < 65535 else np.uint32).ravel()
def view_bytes(i):
    bv = j['bufferViews'][i]
    return bin_[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
images = [view_bytes(img['bufferView']) for img in j['images']]
chunks = [P.tobytes(), N.tobytes(), UV.tobytes(), W.tobytes(), I.tobytes()] + images
views, offset, blob = [], 0, b''
for c in chunks:
    pad = (-len(c)) % 4
    views.append({'buffer': 0, 'byteOffset': offset, 'byteLength': len(c)})
    blob += c + b'\0' * pad; offset += len(c) + pad
gl = {
    'asset': {'version': '2.0', 'generator': 'outfit-planner bake-mannequin.py'},
    'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'Mannequin'}],
    'meshes': [{'name': 'Mannequin', 'primitives': [{
        'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2, '_ARMWEIGHT': 3}, 'indices': 4, 'material': 0}]}],
    'materials': j['materials'],
    'textures': j['textures'],
    'images': [{'mimeType': img['mimeType'], 'name': img.get('name', ''), 'bufferView': 5 + k} for k, img in enumerate(j['images'])],
    'buffers': [{'byteLength': len(blob)}], 'bufferViews': views,
    'accessors': [
        {'bufferView': 0, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()},
        {'bufferView': 1, 'componentType': 5126, 'count': len(N), 'type': 'VEC3'},
        {'bufferView': 2, 'componentType': 5126, 'count': len(UV), 'type': 'VEC2'},
        {'bufferView': 3, 'componentType': 5126, 'count': len(W), 'type': 'SCALAR'},
        {'bufferView': 4, 'componentType': 5123 if I.dtype == np.uint16 else 5125, 'count': len(I), 'type': 'SCALAR'},
    ],
}
js = json.dumps(gl, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
total = 12 + 8 + len(js) + 8 + len(blob)
with open(out_glb, 'wb') as fh:
    fh.write(struct.pack('<4sII', b'glTF', 2, total))
    fh.write(struct.pack('<I4s', len(js), b'JSON')); fh.write(js)
    fh.write(struct.pack('<I4s', len(blob), b'BIN\0')); fh.write(blob)

# --- Write TS profile ------------------------------------------------------------
def fmt(a): return ', '.join(f'{v:.4f}' for v in a)
ts = f'''// Generated by scripts/bake-mannequin.py from the mannequin model. Do not edit by hand.
// Measurements of the default mannequin (1.68 m tall), in metres.

/** Half-width of the body's front outline (arms excluded), one value per centimetre of height from the floor. */
export const BODY_HALF_WIDTH: readonly number[] = [{fmt(body_half)}];

/** Height of the armpit and of the bottom of the hands. */
export const ARMPIT_Y = {ARMPIT:.3f};
export const HAND_BOTTOM_Y = {HAND_BOTTOM:.3f};

/** The arm's centre line on the default mannequin (right arm; mirror x for the left). */
export const ARM_LINE = {{
  shoulder: [{arm_at(SHOULDER_Y):.4f}, {SHOULDER_Y:.3f}],
  wrist: [{arm_at(WRIST_Y):.4f}, {WRIST_Y:.3f}],
}} as const;
'''
open(out_ts, 'w').write(ts)
print('verts', len(P), 'tris', len(I) // 3, 'glb bytes', total)
print('widths: ankle', body_half[8], 'knee', body_half[47], 'crotch', body_half[78], 'hip', body_half[84], 'waist', body_half[int(0.643*168)], 'bust', body_half[int(0.735*168)], 'shoulder', body_half[int(0.80*168)])
