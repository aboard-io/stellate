"""The case of the Table's piano, cut out of a model that anybody may use, and brought to the size of a concert grand.

  Blender -b --factory-startup -noaudio -P tools/piano_case.py -- MODEL.glb ui/table/things/piano/case.bin

docs/TABLE-MODELS.md says where the model is from and what is changed. Of it are kept: the case with its arms, legs, lyre and
rods; the wood inside the rim; the soundboard; the rim of the iron plate; the lid and its front leaf; the prop; the board over
the keys; the shelf of the music desk; a pedal; the brass. Not kept, because they could not move or did not fit the strings
that are heard: keys, dampers, strings, tuning pins, bridges, bars, and the plate over the pins. ui/table/things/piano/look.js
makes those from the piano's own measures.

Centimetres: x from the keys (-137) to the tail (137), y up from the floor, z from the bass (-78) to the treble (78).
The model is a baby grand, 181 cm long. It is not stretched to its new length: behind the action the case has a new outline, a
concert grand's (OUTLINE), and what stood so far in from the old one, and so high, stands so far in from the new one (sweep). So
rim, plate, board and lid keep their own thickness and their own mouldings all the way round. The arms and the board over the
keys are only set apart (across); legs, wheels, hinges and the lyre are moved, and keep their shape (firm).

case.bin: 'S88M', the length of a JSON text, the text { name: [corners, indices, lowest place, highest place] }, and for each
part: places as three uint16 between lowest and highest, normals as three int8 and a zero, indices as uint16. Little endian.
"""
import bpy, bmesh, json, math, struct, sys
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

source, target = sys.argv[sys.argv.index('--') + 1:][:2]
MIDDLE, FRONT, STAY, TAIL = 1.1, -62.4, -10.0, 118.8   # the model's own: its middle, its front, from where it is stretched, its tail
LENGTH, WIDTH, RAISED = 274.0, 156.0, 2.0


def smooth(a, b, v):
    t = min(1.0, max(0.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def reach(y):
    start = y - FRONT - LENGTH / 2
    if y <= STAY:
        return start
    here = STAY - FRONT - LENGTH / 2
    return here + (y - STAY) * (LENGTH / 2 - here) / (TAIL - STAY)


def across(x):
    x -= MIDDLE
    return x * (1 + (WIDTH / 149.0 - 1) * smooth(45, 74.5, abs(x)))


def high(z):
    return z + RAISED * smooth(14, 55, z)


def lowered(p, whole):
    """the model's front is as high as its sides; a grand's is lower, so that whoever plays sees the strings"""
    if whole:
        return Vector((p.x, p.y, p.z - 8.4))
    return Vector((p.x, p.y, min(p.z, 89.0))) if p.y < -33 and abs(p.x - MIDDLE) < 64 else p


# the new outline from above, x and z, from the bass side by the action round the tail to the treble side: a straight spine, a
# tail that is roundest on the bass side, and the bent side, which draws in 46 cm between 60 and 130 cm from the keys
START = -85.0
OUTLINE = [(START, -78), (-40, -78), (10, -78), (60, -78), (84, -77.8), (99, -75.6), (112, -70.6), (123, -62.6), (131, -52), (135.8, -39.5), (136.6, -27), (133.4, -15),
           (126.4, -5), (116, 2), (103, 6.6), (86, 10.8), (64, 15.4), (40, 20), (18, 25.2), (0, 31), (-14, 38), (-26, 46.4), (-37, 55.4), (-48, 64), (-59, 71.4), (-70, 76.2), (-80, 77.9), (START, 78)]


def drawn(points, step=0.5):
    """a smooth line through points, as [(place, way it runs)] every step"""
    P = [Vector(q) for q in points]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    fine = []
    for a, b, c, d in zip(P, P[1:], P[2:], P[3:]):
        ts = [0.0]
        for u, v in ((a, b), (b, c), (c, d)):
            ts.append(ts[-1] + max(1e-6, (v - u).length) ** 0.5)
        for k in range(40):
            t = ts[1] + (ts[2] - ts[1]) * k / 40
            mix = lambda u, v, i, j: u * ((ts[j] - t) / (ts[j] - ts[i])) + v * ((t - ts[i]) / (ts[j] - ts[i]))
            A, B, C = mix(a, b, 0, 1), mix(b, c, 1, 2), mix(c, d, 2, 3)
            fine.append(mix(mix(A, B, 0, 2), mix(B, C, 1, 3), 1, 2))
    fine.append(P[-2])
    return evenly(fine, step)


def evenly(line, step=0.5):
    far = [0.0]
    for a, b in zip(line, line[1:]):
        far.append(far[-1] + (b - a).length)
    n, out, k = max(2, round(far[-1] / step)), [], 0
    for i in range(n + 1):
        want = far[-1] * i / n
        while k + 2 < len(line) and far[k + 1] < want:
            k += 1
        t = (want - far[k]) / max(1e-9, far[k + 1] - far[k])
        out.append(line[k].lerp(line[k + 1], min(1.0, max(0.0, t))))
    ways = [(out[min(n, i + 3)] - out[max(0, i - 3)]).normalized() for i in range(n + 1)]
    return list(zip(out, ways))


def marks(line):
    """where each part of an outline begins: the end of the spine, the tail's end, the middle of the bend, the straight side"""
    zs, xs, last = [q[0].y for q in line], [q[0].x for q in line], len(line) - 1
    tail = max(range(last + 1), key=lambda i: xs[i])
    spine = next(i for i in range(last + 1) if zs[i] > zs[0] + 2.5)
    side = next(i for i in range(last, 0, -1) if zs[i] < zs[-1] - 2.5)
    steep = max(range(tail + (side - tail) // 3, side), key=lambda i: abs(line[i][1].y))
    return [0, spine, tail, steep, side, last]


OLD = NEW = None


def outlines(rim):
    """the model's own outline, from the outermost places of its rim's top, in centimetres that are not stretched"""
    global OLD, NEW
    top, about, best = max(p.z for c, _ in rim for p, _ in c), Vector((-30.0, -18.0)), {}
    for c, _ in rim:
        for p, _ in c:
            if p.z > top - 30:
                q = Vector((p.y - FRONT - LENGTH / 2, across(p.x)))
                a = round(math.degrees(math.atan2(q.y - about.y, q.x - about.x)) / 2)
                if q.x > START - 6 and (a not in best or (q - about).length > (best[a] - about).length):
                    best[a] = q
    line = [best[a] for a in sorted(best) if best[a].x > START]
    while True:   # (where only a place on the rim's inner side was found, it is left out)
        dent = [0.0]
        for a, q, b in zip(line, line[1:], line[2:]):
            way = (b - a).normalized()
            dent.append((q - a).dot(Vector((-way.y, way.x))))
        worst = max(range(len(dent)), key=lambda i: dent[i])
        if dent[worst] < 0.45:
            break
        line.pop(worst)
    OLD = evenly([Vector((START, line[0].y))] + line + [Vector((START, line[-1].y))])
    NEW = drawn(OUTLINE)


def sweep(q):
    """a place on the model's plan: where it is on the new one, and how far it is turned"""
    if q.x <= START:
        return q, 0.0
    i = min(range(len(OLD)), key=lambda k: (OLD[k][0] - q).length_squared)
    at, way = OLD[i]
    off, along = (q - at).dot(Vector((-way.y, way.x))), (q - at).dot(way)
    a, b = marks_old, marks_new
    k = next(k for k in range(len(a) - 1) if i <= a[k + 1])
    f = b[k] + (i - a[k]) / max(1, a[k + 1] - a[k]) * (b[k + 1] - b[k])
    j = min(len(NEW) - 2, int(f))
    to, way2 = NEW[j][0].lerp(NEW[j + 1][0], f - j), NEW[j][1].lerp(NEW[j + 1][1], f - j).normalized()
    return to + Vector((-way2.y, way2.x)) * off + way2 * along, math.atan2(way2.y, way2.x) - math.atan2(way.y, way.x)


def warp(p):
    q, _ = sweep(Vector((p.y - FRONT - LENGTH / 2, across(p.x))))
    return Vector((q.x, high(p.z), q.y))


def warped(p, n):
    """a normal on the new shape"""
    if p.y - FRONT - LENGTH / 2 > START:
        a = sweep(Vector((p.y - FRONT - LENGTH / 2, across(p.x))))[1]
        return Vector((n.y * math.cos(a) - n.x * math.sin(a), n.z, n.y * math.sin(a) + n.x * math.cos(a))).normalized()
    e = 0.05
    dx = (across(p.x + e) - across(p.x - e)) / (2 * e)
    dy = (reach(p.y + e) - reach(p.y - e)) / (2 * e)
    dz = (high(p.z + e) - high(p.z - e)) / (2 * e)
    return Vector((n.y / dy, n.z / dz, n.x / dx)).normalized()


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
parts = {}


def firm(q):
    """what is small, a leg or a wheel or a hinge, goes where it belongs and keeps its shape; the rods of the lyre from their feet"""
    lo, hi, size = q['lo'], q['hi'], q['size']
    rod = size[0] < 5 and size[1] > 40
    if not rod and (size[0] > 16 or size[1] > 16):
        return None
    x, y = (lo[0] + hi[0]) / 2, lo[1] if rod else (lo[1] + hi[1]) / 2
    return lambda p, n: (Vector((reach(y) + p.y - y, high(p.z), across(x) + p.x - x)), Vector((n.y, n.z, n.x)))


def put(name, corners, moved=None, bend=True, rigid=None):
    """triangles, each three (place, normal) in the model's own centimetres; moved: a place and a normal, before the warp"""
    v, i, seen = parts.setdefault(name, ([], [], {}))
    for p, n in corners:
        if moved:
            p, n = moved(p, n)
        q, m = rigid(p, n) if rigid else (warp(p), warped(p, n)) if bend else (Vector((p.y, p.z, p.x)), Vector((n.y, n.z, n.x)))
        key = tuple(round(e, 3) for e in q) + tuple(round(e, 2) for e in m)
        if key not in seen:
            seen[key] = len(v)
            v.append((q, m))
        i.append(seen[key])


def pieces(o):
    """what of a mesh hangs together: [{ tris, lo, hi, colour }]"""
    me = o.data
    me.calc_loop_triangles()
    M, N = o.matrix_world, o.matrix_world.to_3x3().inverted().transposed()
    image = next((n.image for m in me.materials for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and any(l.to_socket.name == 'Base Color' for l in n.outputs[0].links)), None)
    px, (w, h) = (image.pixels[:], image.size) if image else (None, (0, 0))
    uv = me.uv_layers.active.data if me.uv_layers.active else None
    root = {}

    def find(a):
        while root.setdefault(a, a) != a:
            root[a] = root[root[a]]
            a = root[a]
        return a

    at = [M @ v.co * 100 for v in me.vertices]
    key = [tuple(round(e, 3) for e in p) for p in at]
    for t in me.loop_triangles:
        a, b, c = (find(key[k]) for k in t.vertices)
        root[b] = a
        root[find(c)] = find(a)
    out = {}
    for t in me.loop_triangles:
        colour = (0, 0, 0)
        if px:
            u = sum(uv[l].uv.x for l in t.loops) / 3
            v = sum(uv[l].uv.y for l in t.loops) / 3
            k = 4 * (min(h - 1, max(0, int(v * h))) * w + min(w - 1, max(0, int(u * w))))
            colour = tuple(px[k:k + 3])
        corners = [(at[v].copy(), (N @ Vector(n)).normalized()) for v, n in zip(t.vertices, t.split_normals)]
        out.setdefault(find(key[t.vertices[0]]), []).append((corners, colour))
    for tris in out.values():
        ps = [p for c, _ in tris for p, _ in c]
        lo, hi = ([f(p[k] for p in ps) for k in range(3)] for f in (min, max))
        yield {'tris': tris, 'lo': lo, 'hi': hi, 'size': [b - a for a, b in zip(lo, hi)], 'colour': [sum(c[k] for _, c in tris) / len(tris) for k in range(3)]}


def turned(angle, axis, about):
    m = Matrix.Rotation(angle, 3, axis)
    about = Vector(about)
    return lambda p, n: (m @ (p - about) + about, m @ n)


def body(q):
    lo, hi, size, many = q['lo'], q['hi'], q['size'], len(q['tris'])
    brass = q['colour'][0] > 0.6 and q['colour'][2] < 0.5
    if many == 3360:   # the rim: black outside, wood inside
        return lambda c: 'inside' if c[0] > 0.36 and c[0] > c[2] * 1.4 else 'case'
    if many == 1116:
        return 'board' if lo[2] > 70 else 'case'
    if many == 1320:
        return 'plate'
    if brass and size[0] < 3 and 12 < size[1] < 14:    # a pedal, by itself: the middle one stands for all three
        return 'pedal' if abs((lo[0] + hi[0]) / 2 - MIDDLE) < 1 else None
    if lo[2] > 97 and size[0] > 80 and size[0] < 90 and size[2] < 4:
        return 'shelf'
    if lo[2] > 97 and (size[2] > 10):
        return None    # the music desk itself and its feet: it is taken off, or it would stand before the strings
    if brass and hi[2] < 12:
        return 'brass'
    if lo[2] > 78 or (69 < lo[2] and hi[2] < 74.5) or q['colour'][0] > 0.5:
        return None    # pins, bars, bridges, dampers, the plate over the pins; keys and their felt
    return 'case'


outlines(next(q['tris'] for o in bpy.context.scene.objects if o.type == 'MESH' and 'body' in o.name for q in pieces(o) if len(q['tris']) == 3360))
marks_old, marks_new = marks(OLD), marks(NEW)
round_ = [q for q, _ in NEW[marks_new[2]:]] + [Vector((-137, 78))]
print('BEND', [next(round(a.y + (b.y - a.y) * (a.x - x) / max(1e-9, a.x - b.x), 1) for a, b in zip(round_, round_[1:]) if a.x >= x >= b.x) for x in range(-115, 137, 9)])   # (look.js has these)
print('SPINE', [next((x, round(a.y, 1)) for (a, _), (b, _) in zip(NEW, NEW[1:]) if a.x <= x <= b.x) for x in (74, 84, 92, 100, 107, 114, 121, 127, 132, 136)])   # (and thing.spl's solids these)

for o in bpy.context.scene.objects:
    if o.type != 'MESH' or 'bench' in o.name or 'strings' in o.name:
        continue
    for q in pieces(o):
        if 'body' in o.name:
            name, still = body(q), firm(q)
            bar = q['lo'][2] > 96 and q['size'][0] > 140
            for corners, colour in q['tris']:
                corners = [(lowered(p, bar), n) for p, n in corners] if name != 'shelf' else corners
                one = name(colour) if callable(name) else name
                if one:
                    put(one, corners, rigid=still)
        elif 'fallboard' in o.name:
            for corners, _ in q['tris']:
                put('fall', corners)
        elif 'lid' in o.name:
            hinge = o.matrix_world.translation * 100
            shut = turned(math.radians(32), 'Y', hinge)
            lo = [min(shut(p, n)[0][k] for c, _ in q['tris'] for p, n in c) for k in range(3)]
            hi = [max(shut(p, n)[0][k] for c, _ in q['tris'] for p, n in c) for k in range(3)]
            brass = q['colour'][0] > 0.6
            leaf = not brass and hi[1] < 40
            if brass and lo[1] < -5:
                continue   # the hinges between the leaves: drawn where the leaves meet
            q = {'tris': q['tris'], 'lo': lo, 'hi': hi, 'size': [b - a for a, b in zip(lo, hi)]}
            still = firm(q) if brass else None
            for corners, _ in q['tris']:
                def flat(p, n):
                    p, n = shut(p, n)
                    if leaf:   # laid forward again, over the keys: half a turn about the line where the leaves meet
                        p, n = Vector((p.x, 2 * -11.3 - p.y, 2 * 100.25 - p.z)), Vector((n.x, -n.y, -n.z))
                    return p, n
                put('hinge' if brass else 'leaf' if leaf else 'lid', corners, flat, rigid=still)
        elif 'stick' in o.name:
            foot = o.matrix_world.translation * 100
            tip = max((p for c, _ in q['tris'] for p, _ in c), key=lambda p: p.z)
            parts.setdefault('_stick', []).append((q, foot))

# the prop: upright and one centimetre long for each it has (look.js makes it as long as it must be)
tris = [t for q, _ in parts.get('_stick', []) for t in q['tris'] if q['size'][2] > 10]
foot = parts.pop('_stick')[0][1]
ps = [p for c, _ in tris for p, _ in c]
top = max(ps, key=lambda p: p.z)
low = min(ps, key=lambda p: p.z)
way = (Vector((top.x, 0, top.z)) - Vector((low.x, 0, low.z)))
lean = math.atan2(way.x, way.z)
for corners, _ in tris:
    m = Matrix.Rotation(-lean, 3, 'Y')
    c = [(m @ (p - Vector((low.x, (top.y + low.y) / 2, low.z))), m @ n) for p, n in corners]
    put('prop', c, bend=False)

def faces(v, i):
    """the flat faces that lie level, divided anew: the old way of dividing them goes across the bend, now that it is deeper"""
    level, rest = {}, []
    for t in (i[k:k + 3] for k in range(0, len(i), 3)):
        n, y = v[t[0]][1].y, v[t[0]][0].y
        if all(abs(v[k][1].y) > 0.985 and abs(v[k][0].y - y) < 0.02 and v[k][1].y * n > 0 for k in t):
            level.setdefault((round(y, 1), n > 0), []).append(t)
        else:
            rest += t
    for (y, upward), ts in level.items():
        name = {k: tuple(round(e, 2) for e in v[k][0]) for t in ts for k in t}
        first = {}
        for k, p in name.items():
            first.setdefault(p, k)
        edges = set()
        for t in ts:
            q = [first[name[k]] for k in t]
            for e in zip(q, q[1:] + q[:1]):
                if (e[1], e[0]) in edges:
                    edges.discard((e[1], e[0]))
                elif e[0] != e[1]:
                    edges.add(e)
        after, loops = dict(edges), []
        if len(after) != len(edges) or set(after) != set(after.values()):   # (two outlines touch: it is left as it was)
            rest += [k for t in ts for k in t]
            continue
        while after:
            k = next(iter(after))
            loop = []
            while k in after:
                loop.append(k)
                k = after.pop(k)
            loops.append(loop)
        flat = [k for loop in loops for k in loop]
        for t in tessellate_polygon([[Vector((v[k][0].x, v[k][0].z, 0)) for k in loop] for loop in loops]):
            a, b, c = (flat[k] for k in t)
            up = (v[b][0] - v[a][0]).cross(v[c][0] - v[a][0]).y > 0
            rest += [a, b, c] if up == upward else [a, c, b]
    return rest


total, head, blobs = 0, {}, []
for name, (v, i, _) in sorted(parts.items()):
    i = faces(v, i) if name in ('board', 'lid', 'case', 'inside') else i
    lo = [min(p[k] for p, _ in v) for k in range(3)]
    hi = [max(p[k] for p, _ in v) for k in range(3)]
    head[name] = [len(v), len(i), [round(e, 4) for e in lo], [round(e, 4) for e in hi]]
    span = [max(1e-6, b - a) for a, b in zip(lo, hi)]
    blob = b''.join(struct.pack('<3H', *(min(65535, max(0, round((p[k] - lo[k]) / span[k] * 65535))) for k in range(3))) for p, _ in v)
    blob += b''.join(struct.pack('<4b', *(max(-127, min(127, round(n[k] * 127))) for k in range(3)), 0) for _, n in v)
    blob += struct.pack('<%dH' % len(i), *i)
    blob += b'\0' * (-len(blob) % 4)
    blobs.append(blob)
    print('PART', name, len(v), 'corners', len(i) // 3, 'triangles', [round(e, 1) for e in lo], [round(e, 1) for e in hi])
text = json.dumps(head, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
with open(target, 'wb') as f:
    f.write(b'S88M' + struct.pack('<I', len(text)) + text + b''.join(blobs))
print('WROTE', target, 8 + len(text) + sum(map(len, blobs)))
