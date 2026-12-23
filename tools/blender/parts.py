"""The racks' parts, modelled and rendered by script: knobs, a slider's cap, a matrix switch's cap, switches, slots, jacks and
plugs, lamps, a screw, and what panels and cases are made of. Nothing is downloaded: every shape and texture is made here.

  /Applications/Blender.app/Contents/MacOS/Blender --background --python tools/blender/parts.py -- OUT [part ...]
  parts: knob slider switch slots screw plate field (the Matrix Cabinet's), tall selector dial ring knurl ribs lobes (the
  other racks' knobs), jacks plugs bat lamp tiles rail    (none: all of them)

One unit is one CSS pixel of the rack at 100%. The camera is straight above, orthographic; +y is up the screen. All the
light is far away and the same for every part (an environment made below, and a sun), so a part looks the same wherever it
stands and one picture serves every module. Each picture is lossless PNG in OUT; tools/blender/pack.mjs makes the WebP.
"""
import bpy, bmesh, sys, os, math, time, json, zlib, struct
import numpy as np

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(args[0] if args else 'build/blender')
WANT = args[1:]
os.makedirs(OUT, exist_ok=True)
TMP = os.path.join(OUT, 'tmp'); os.makedirs(TMP, exist_ok=True)
TIMES = {}
SUN = (-0.45, 0.56, 0.74)      # where the light comes from: over the left shoulder
SPP = int(os.environ.get('SPP', '256'))
KNOB = dict(tile=48, body=22, top=12, flutes=20, phases=8)      # units a picture
FINE = 18      # the knob's own pictures have more: a module's main knob is two and a half times this one's size
rng = np.random.default_rng(88)


# ------------------------------------------------------------------ pictures
def write_png(path, a):
    """A (h, w, 1|3|4) array of 0..1, top row first, as an 8-bit PNG."""
    a = np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    h, w, c = a.shape
    raw = np.concatenate([np.zeros((h, 1), np.uint8), a.reshape(h, w * c)], 1).tobytes()
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, {1: 0, 3: 2, 4: 6}[c], 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))
    print('wrote', path, w, h)


def srgb(x):
    x = np.maximum(x, 0)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def tone(x):
    """Straight up to 0.7, so that a tint multiplied in the browser is right, then a soft shoulder to 1."""
    k = 0.7
    return srgb(np.where(x < k, x, k + (1 - k) * (1 - np.exp(-(x - k) / (1 - k)))))


# ------------------------------------------------------------------ the scene
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = d.type == 'METAL'
    s.cycles.device = 'GPU'
    s.cycles.samples = SPP
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.008
    s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 6; s.cycles.seed = 1
    s.cycles.filter_width = 1.2
    s.cycles.sample_clamp_indirect = 4
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Raw'
    s.render.image_settings.file_format = 'OPEN_EXR'
    s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '32'
    light(s)
    return s


def light(s):
    """The room: a wide soft box overhead, a window over the left shoulder, a thin strip low on the right, dark below."""
    h, w = 512, 1024
    v = ((np.arange(h) + 0.5) / h - 0.5) * np.pi
    u = -((np.arange(w) + 0.5) / w - 0.5) * 2 * np.pi
    U, V = np.meshgrid(u, v)
    d = np.stack([np.cos(V) * np.cos(U), np.cos(V) * np.sin(U), np.sin(V)], -1)

    def box(at, up, half, soft):
        n = np.array(at, float); n /= np.linalg.norm(n)
        r = np.cross(up, n); r /= np.linalg.norm(r); t = np.cross(n, r)
        z = d @ n; z = np.where(z > 1e-3, z, 1e-3)
        x, y = np.degrees(np.arctan(d @ r / z)), np.degrees(np.arctan(d @ t / z))
        q = lambda a, b: 1 / (1 + np.exp(np.clip((np.abs(a) - b) / soft, -40, 40)))
        return q(x, half[0]) * q(y, half[1]) * (d @ n > 1e-3)
    sky = np.clip(d[..., 2] * 0.5 + 0.5, 0, 1)
    img = np.zeros((h, w, 3), np.float32)
    add = lambda m, lv, c: img.__iadd__(m[..., None] * lv * np.array(c))
    add(sky ** 1.5, 0.20, (0.96, 0.98, 1.04))
    add(box((0.06, 0.10, 1), (0, 1, 0), (20, 26), 7), 0.80, (1.0, 1.0, 1.0))
    add(box(SUN, (0, 0, 1), (17, 13), 1.6), 6.5, (1.03, 1.0, 0.95))
    add(box((0.85, -0.25, 0.42), (0, 0, 1), (30, 5), 1.5), 2.2, (0.93, 0.98, 1.06))
    im = bpy.data.images.new('room', w, h, float_buffer=True, alpha=True)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.concatenate([img, np.ones((h, w, 1), np.float32)], -1).astype(np.float32).ravel())
    im.pack()
    wo = bpy.data.worlds.new('room'); s.world = wo; wo.use_nodes = True
    nt = wo.node_tree; nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = im
    b = nt.nodes.new('ShaderNodeBackground'); o = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(e.outputs[0], b.inputs[0]); nt.links.new(b.outputs[0], o.inputs[0])
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = 1.9; l.angle = math.radians(13); l.color = (1.0, 0.97, 0.92)
    ob = bpy.data.objects.new('sun', l); s.collection.objects.link(ob)
    from mathutils import Vector
    ob.rotation_euler = Vector(SUN).to_track_quat('Z', 'Y').to_euler()


def camera(s, w, h, px, x=0, y=0):
    c = bpy.data.cameras.new('cam'); c.type = 'ORTHO'; c.ortho_scale = max(w, h); c.clip_end = 1000
    o = bpy.data.objects.new('cam', c); o.location = (x, y, 300); s.collection.objects.link(o); s.camera = o
    s.render.resolution_x = round(w * px); s.render.resolution_y = round(h * px); s.render.resolution_percentage = 100


def shoot(s, name, denoise=True, spp=None):
    """The render as (h, w, 4), top row first, linear, premultiplied."""
    t = time.time()
    s.cycles.use_denoising = denoise; s.cycles.samples = spp or SPP
    p = os.path.join(TMP, name + '.exr'); s.render.filepath = p
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(p); im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); os.remove(p)
    TIMES[name] = round(time.time() - t, 2)
    return a.reshape(h, w, 4)[::-1]


# ------------------------------------------------------------------ materials
def material(name, colour=(0.5, 0.5, 0.5), rough=0.4, metal=0.0, aniso=0.0, tangent=None, coat=0.0, spec=0.5, bump=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Anisotropic'].default_value = aniso; b.inputs['Specular IOR Level'].default_value = spec
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.12
    if tangent == 'spun':
        t = nt.nodes.new('ShaderNodeTangent'); t.direction_type = 'RADIAL'; t.axis = 'Z'
        nt.links.new(t.outputs[0], b.inputs['Tangent'])
    elif tangent == 'x':
        t = nt.nodes.new('ShaderNodeCombineXYZ'); t.inputs[0].default_value = 1
        nt.links.new(t.outputs[0], b.inputs['Tangent'])
    if bump:
        im, size, depth = bump
        g = nt.nodes.new('ShaderNodeNewGeometry'); mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (1 / size[0], 1 / size[1], 1)
        tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = im; tx.extension = 'REPEAT'; tx.interpolation = 'Cubic'
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = depth; bp.inputs['Strength'].default_value = 1
        nt.links.new(g.outputs['Position'], mp.inputs[0]); nt.links.new(mp.outputs[0], tx.inputs[0])
        nt.links.new(tx.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    return m


def grain(w=1024, h=512):
    """Brushing: noise drawn out along x, a tile without a seam."""
    f = np.fft.fft2(rng.normal(size=(h, w)))
    fx, fy = np.abs(np.fft.fftfreq(w)) * w, np.abs(np.fft.fftfreq(h)) * h
    a = np.zeros((h, w))
    for lx, ly, k in [(3, 150, 1.0), (9, 190, 0.7), (30, 220, 0.35)]:
        g = np.fft.ifft2(f * np.exp(-(fx / lx) ** 2)[None, :] * np.exp(-(fy / ly) ** 2)[:, None]).real
        a += k * g / g.std()
    a = a / a.std()
    im = bpy.data.images.new('grain', w, h, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    v = (a * 0.15 + 0.5).astype(np.float32)
    im.pixels.foreach_set(np.stack([v, v, v, np.ones_like(v)], -1).ravel()); im.pack()
    return im


GRAIN = (256, 128)      # units one tile of the brushing covers


def metal(brushed=True, depth=0.065, colour=(1, 1, 1)):
    return material('plate', tuple(0.80 * c for c in colour), 0.36, 0.72, 0.75, 'x', bump=(grain(), GRAIN, depth) if brushed else None)


# ------------------------------------------------------------------ shapes
def add(s, name, bm, mat, at=(0, 0, 0), smooth=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    if mat: me.materials.append(mat)
    o = bpy.data.objects.new(name, me); o.location = at; s.collection.objects.link(o)
    return o


def lathe(profile, seg=96, wave=None, lid=True):
    """PROFILE [(r, z, wave share)] turned about z. WAVE(angle) is taken from the radius, by the point's share."""
    bm = bmesh.new(); rings = []
    for r, z, k in profile:
        rings.append([bm.verts.new((((q := r - (k * wave(a) if wave else 0)) * math.cos(a)), q * math.sin(a), z)) for a in (2 * math.pi * i / seg for i in range(seg))])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    if lid: bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bend(points, n=5):
    """[(r, z, share, radius)] with every corner that has a radius rounded by N points."""
    out = []
    for i, (r, z, k, c) in enumerate(points):
        if not c or i in (0, len(points) - 1): out.append((r, z, k)); continue
        p, a, b = np.array([r, z]), np.array(points[i - 1][:2]), np.array(points[i + 1][:2])
        ua, ub = (a - p) / np.linalg.norm(a - p), (b - p) / np.linalg.norm(b - p)
        s, e = p + ua * min(c, np.linalg.norm(a - p) * 0.49), p + ub * min(c, np.linalg.norm(b - p) * 0.49)
        for j in range(n + 1):
            t = j / n; q = (1 - t) ** 2 * s + 2 * t * (1 - t) * p + t * t * e; out.append((q[0], q[1], k))
    return out


def outline(w, h, r, n=8):
    pts = []
    for cx, cy, a0 in [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)]:
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def loft(levels, cap_top=True, dish=None):
    """Rounded rectangles [(w, h, r, z)] joined from the bottom up."""
    bm = bmesh.new(); rings = [[bm.verts.new((x, y, z)) for x, y in outline(w, h, r)] for w, h, r, z in levels]
    for a, b in zip(rings, rings[1:]):
        n = len(a)
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if cap_top: bm.faces.new(rings[-1])
    return bm


def sheet(w, h, holes=()):
    """The plate: a rectangle about 0, with holes [(x, y, w, h, r)]."""
    cu = bpy.data.curves.new('sheet', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    for pts in [[(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]] + [[(x + a, y + b) for a, b in outline(ww, hh, r)] for x, y, ww, hh, r in holes]:
        sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
        for p, (x, y) in zip(sp.points, pts): p.co = (x, y, 0, 1)
    o = bpy.data.objects.new('sheet', cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    bm = bmesh.new(); bm.from_mesh(me); bm.normal_update()
    for f in bm.faces:
        if f.normal.z < 0: f.normal_flip()
        f.material_index = 0
    return bm


# ------------------------------------------------------------------ the knob
def body_material(paint):
    """Black phenolic, or with PAINT 'all' as if all of it were the pointer's white."""
    return material('body-' + paint, (0.70, 0.70, 0.685) if paint == 'all' else (0.012, 0.012, 0.014), 0.30, coat=0.25)


def knob(s, mat, insert=None, at=(0, 0, 0), turn=0.0):
    n = KNOB['flutes']
    wave = (lambda a: 0.75 * (0.5 - 0.5 * math.cos(n * (a - math.pi / 2))) ** 1.3)
    pts = bend([(10, 0.5, 0, 0), (10, 1.7, 0, 0.5), (9.3, 2.5, 0, 0.6), (7.45, 3.1, 0, 0.5), (6.95, 3.6, 0.6, 0.4), (6.5, 9.6, 1, 0), (6.4, 10.5, 1, 0.5), (5.8, 10.9, 0.4, 0.35), (5.05, 10.9, 0, 0.12), (4.92, 10.3, 0, 0)])
    body = add(s, 'body', lathe(pts, n * 24, wave), mat, at)
    top = None
    if insert:
        top = add(s, 'insert', lathe(bend([(4.9, 10.2, 0, 0), (4.9, 10.75, 0, 0.1), (4.5, 11.1, 0, 0.25), (0.9, 11.0, 0, 0), (0.05, 10.99, 0, 0)]), 192), insert, at)
    for o in (body, top):
        if o: o.rotation_euler = (0, 0, -math.radians(turn))
    return body, top


def see(objs, on):
    for o in objs:
        if o: o.visible_camera = on


def shade_of(s, plate, objs, name):
    """What OBJS do to the light on the plate, as the opacity of black laid over it."""
    see(objs, False); see([plate], True)
    with_ = shoot(s, name + '-shade')
    for o in objs:
        if o: o.hide_render = True
    bare = shoot(s, name + '-bare')
    for o in objs:
        if o: o.hide_render = False
    b = tone(bare[..., :3].mean(-1)); a = np.where(bare[..., 3] > 0.99, 1 - tone(with_[..., :3].mean(-1)) / np.maximum(b, 1e-3), 0)
    see([plate], False); see(objs, True)
    h, w = a.shape; y, x = np.mgrid[0:h, 0:w]; edge = np.minimum(np.minimum(x, w - 1 - x) / w, np.minimum(y, h - 1 - y) / h) / 0.09
    e = np.clip(edge, 0, 1); a = np.clip(a - 0.008, 0, 1) * (e * e * (3 - 2 * e))      # (nothing left at the picture's edge)
    return a


def over(img, shade):
    """A part's own picture (linear, premultiplied) over its shade, straight alpha, in screen colours."""
    k = np.clip(img[..., 3:], 0, 1); rgb = tone(img[..., :3] / np.maximum(k, 1e-4)); s = shade[..., None] * (1 - k); a = k + s
    return np.concatenate([np.where(a > 1e-4, rgb * k / np.maximum(a, 1e-4), 0), a], -1)


def plain(img):
    k = np.clip(img[..., 3:], 0, 1)
    return np.concatenate([tone(img[..., :3] / np.maximum(k, 1e-4)), k], -1)


def plate_under(s, size, holes=()):
    return add(s, 'plate', sheet(size, size, holes), material('plate-plain', (0.80, 0.80, 0.80), 0.36, 0.72, 0.75, 'x'), smooth=False)


def spun():
    return material('spun', (0.90, 0.90, 0.90), 0.42, 1.0, 0.96, 'spun')


def make_knob():
    """The body and its shade, the body all in the pointer's paint, and the spun top. The flutes repeat every 18 degrees, so
    the body and the paint are one strip of 8 steps across one flute; the light never moves."""
    s = clear(); t = KNOB['tile']; camera(s, t, t, FINE)
    plate = plate_under(s, 400); body, top = knob(s, body_material('none'), spun())
    shade = shade_of(s, plate, [body, top], 'knob')
    write_png(OUT + '/knob-shade.png', np.concatenate([np.zeros((*shade.shape, 3)), shade[..., None]], -1))
    s.camera.data.ortho_scale = KNOB['body']; s.render.resolution_x = s.render.resolution_y = KNOB['body'] * FINE
    see([top], False); step = 360 / KNOB['flutes'] / KNOB['phases']; strip = []
    for i in range(KNOB['phases']):
        body.rotation_euler[2] = -math.radians(i * step); strip.append(plain(shoot(s, f'knob-body-{i}')))
    write_png(OUT + '/knob-body.png', np.concatenate(strip, 1))
    see([body], False); see([top], True); s.camera.data.ortho_scale = KNOB['top']; s.render.resolution_x = s.render.resolution_y = KNOB['top'] * FINE
    write_png(OUT + '/knob-top.png', plain(shoot(s, 'knob-top')))
    # the pointer is this seen through a narrow window that turns: the ridges and their shade are in it
    body.data.materials[0] = body_material('all'); see([body], True); see([top], False); strip = []
    s.camera.data.ortho_scale = KNOB['body']; s.render.resolution_x = s.render.resolution_y = KNOB['body'] * FINE
    for i in range(KNOB['phases']):
        body.rotation_euler[2] = -math.radians(i * step); strip.append(plain(shoot(s, f'knob-paint-{i}')))
    write_png(OUT + '/knob-paint.png', np.concatenate(strip, 1))


# ------------------------------------------------------------------ what slides
def two(s, objs, plate, name, set_colour, shaded=True):
    """A coloured plastic part as two pictures side by side, itself in black and in white: any colour c is then
    black + c x (white - black), exactly. The first carries its shade."""
    shade = shade_of(s, plate, objs, name); out = []
    if not shaded: shade = shade * 0      # (it stands in a hole: its shade falls in the dark)
    for v in (0.0, 1.0):
        set_colour(v); out.append(shoot(s, f'{name}-{int(v)}'))
    write_png(OUT + f'/{name}.png', np.concatenate([over(out[0], shade), over(out[1], shade)], 1))


def tinted(name, rough=0.34, coat=0.15):
    m = material(name, (1, 1, 1), rough, coat=coat)
    return m, lambda v: m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value.__setitem__(slice(0, 4), (v, v, v, 1))


def slider_cap(s, mat, at=(0, 0, 0)):
    """18 x 8, hollowed across for a finger end."""
    bm = bmesh.new(); prof = []
    for i in range(25):
        y = -3.3 + 6.6 * i / 24; prof.append((y, 7.2 - 1.5 * math.cos(y / 3.3 * math.pi / 2) ** 0.9))
    prof = [(-4, 1), (-4, 5.8), (-3.88, 6.5), (-3.65, 7.0)] + prof + [(3.65, 7.0), (3.88, 6.5), (4, 5.8), (4, 1)]
    xs = [(-9, 0.55), (-8.86, 0.2), (-8.55, 0), (8.55, 0), (8.86, 0.2), (9, 0.55)]
    rows = [[bm.verts.new((x, y * (1 - d * 0.03), z - (d if z > 2 else 0))) for y, z in prof] for x, d in xs]
    for a, b in zip(rows, rows[1:]):
        for i in range(len(prof) - 1): bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    bm.faces.new(rows[0]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(s, 'cap', bm, mat, at)


def matrix_cap(s, mat, at=(0, 0, 0)):
    """11.6 x 9.2, a flat top the line's number is printed on, with a raised lip above and below."""
    return add(s, 'mcap', loft([(11.6, 9.2, 1.1, 0.8), (11.6, 9.2, 1.1, 3.2), (11.35, 8.95, 1.0, 3.8), (10.9, 8.5, 0.9, 4.15), (10.3, 7.9, 0.75, 4.25), (9.9, 7.5, 0.65, 4.05), (9.5, 7.1, 0.6, 3.92)]), mat, at)


def make_slider():
    s = clear(); camera(s, 36, 28, 12); plate = plate_under(s, 300); m, c = tinted('cap'); o = slider_cap(s, m); two(s, [o], plate, 'slider-cap', c)
    s = clear(); camera(s, 24, 22, 12); plate = plate_under(s, 300); m, c = tinted('mcap', 0.4); o = matrix_cap(s, m); two(s, [o], plate, 'matrix-cap', c)


def thumb(s, mat, at=(0, 0, 0)):
    """the slide switch's thumb: 11 x 10, three ridges across."""
    o = [add(s, 'thumb', loft([(11, 10, 0.8, -1), (11, 10, 0.8, 2.6), (10.5, 9.5, 0.7, 3.2), (10.2, 9.2, 0.6, 3.3)]), mat, at)]
    for y in (-2.7, 0, 2.7):
        o.append(add(s, 'ridge', loft([(9, 1.5, 0.3, 3.1), (9, 1.4, 0.3, 4.2), (8.6, 0.9, 0.25, 4.6)]), mat, (at[0], at[1] + y, at[2])))
    return o


def make_switch():
    s = clear(); camera(s, 24, 24, 12); plate = plate_under(s, 300, [(0, 0, 14, 24, 1.5)]); m, c = tinted('thumb'); o = thumb(s, m); two(s, o, plate, 'thumb', c, False)


def slot(s, w, h, r, at=(0, 0, 0), deep=9):
    """A slot in the plate: a small bevel, straight walls, dark at the bottom."""
    b = 0.8
    edge = add(s, 'bevel', loft([(w, h, r, 0), (w - b, h - b, max(0.1, r - b / 2), -0.42), (w - b, h - b, max(0.1, r - b / 2), -1.4)], False), material('cut', (0.80, 0.80, 0.80), 0.42, 0.6), at)
    well = add(s, 'well', loft([(w - b, h - b, max(0.1, r - b / 2), -1.4), (w - b, h - b, max(0.1, r - b / 2), -deep)]), material('well', (0.02, 0.02, 0.022), 0.8, spec=0.2), at)
    for o in (edge, well): o.data.flip_normals()
    return [edge, well]


SLOTS = {'slot-slider': (4.6, 40, 2.3, 12), 'slot-matrix': (3.8, 40, 1.9, 12), 'slot-switch': (14, 24, 1.5, 22)}


def make_slots():
    for name, (w, h, r, tile) in SLOTS.items():
        s = clear(); camera(s, tile, h + 8, 12); plate = plate_under(s, 300, [(0, 0, w, h, r)]); slot(s, w, h, r); see([plate], False)
        write_png(OUT + f'/{name}.png', plain(shoot(s, name)))


def screw(s, at=(0, 0, 0), turn=0):
    m = material('steel', (0.70, 0.70, 0.71), 0.27, 1.0)
    head = lathe(bend([(4.4, 0, 0, 0), (4.4, 1.2, 0, 0.3), (3.9, 1.9, 0, 0.35), (3.0, 2.12, 0, 0.8), (1.0, 2.2, 0, 0)]), 128)
    o = add(s, 'screw', head, m, at); cut = add(s, 'cut', loft([(9.6, 1.1, 0.05, 0.5), (9.6, 1.1, 0.05, 4)]), material('groove', (0.05, 0.05, 0.055), 0.6), at)
    bm = bmesh.new(); bm.from_mesh(cut.data); bm.faces.new([v for v in bm.verts if v.co.z < 2][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(cut.data); bm.free()
    md = o.modifiers.new('slot', 'BOOLEAN'); md.object = cut; md.operation = 'DIFFERENCE'; md.solver = 'EXACT'; md.material_mode = 'TRANSFER'; cut.hide_render = True
    o.rotation_euler[2] = cut.rotation_euler[2] = math.radians(turn)
    return o


def make_screw():
    out = []
    for i, a in enumerate((12, 57, 98, 151)):
        s = clear(); camera(s, 18, 18, 12); plate = plate_under(s, 300); o = screw(s, turn=a); out.append(over(shoot_after(s, plate, o, i), SH[0]))
    write_png(OUT + '/screw.png', np.concatenate(out, 1))


SH = [None]


def shoot_after(s, plate, o, i):
    SH[0] = shade_of(s, plate, [o], f'screw-{i}')
    return shoot(s, f'screw-body-{i}')


# ------------------------------------------------------------------ the plate
def make_plate():
    """The brushing alone, one tile without a seam, about middle grey; and the light that falls over a cabinet's height."""
    s = clear(); camera(s, *GRAIN, 4); add(s, 'plate', sheet(3000, 3000), metal(), smooth=False)
    a = shoot(s, 'grain', False, 512)[..., :3].mean(-1); a = tone(a)
    # (what differs from place to place is the brushing alone: a ratio to its mean)
    write_png(OUT + '/grain.png', np.clip(a / a.mean() * 0.97, 0, 1)[..., None]); TIMES['plate-level'] = float(a.mean())
    print('plate level', a.mean(), a.std())


def field(s, plate, w, h):
    """A lamp near enough for its light to fall off over the plate: the one light that is not far away."""
    for x, y, z, e, size in ((-w * 0.32, h * 0.30, 260, 2.4e5, 240), (w * 0.62, -h * 0.30, 330, 1.3e5, 200)):
        l = bpy.data.lights.new('near', 'AREA'); l.energy = e; l.size = size; o = bpy.data.objects.new('near', l); o.location = (x, y, z); s.collection.objects.link(o)
        c = bpy.data.collections.new('lit'); c.objects.link(plate); o.light_linking.receiver_collection = c


def make_field():
    """How that light lies over a cabinet's height, without the brushing: small, for it is smooth."""
    s = clear(); w, h = 154, 663; camera(s, w, h, 0.5); p = add(s, 'plate', sheet(w, h), metal(False), smooth=False); field(s, p, w, h)
    a = tone(shoot(s, 'field')[..., :3].mean(-1)); TIMES['field-level'] = float(a.mean()); print('field', a.min(), a.mean(), a.max())
    write_png(OUT + '/field.png', np.clip(a / a.max(), 0, 1)[..., None] ** 0.4)      # (gentler than the lamps: the letters lie on it)


# ------------------------------------------------------------------ the other racks' knobs
# Each is a circle of 10 units, as the first is, so one shade does for all. What can be dyed is rendered in black and in white
# (two rows); the metal in it is the same in both. A knob whose ribs repeat every PERIOD degrees has FRAMES pictures across one
# period and is turned by the rest in the browser, never more than a few degrees: the light does not seem to move.
# ui/kit/parts.js has the same table (MODELS).
MODELS = dict(tall=(3, 30), selector=(27, 270), dial=(1, 0), ring=(1, 0), knurl=(1, 9), ribs=(2, 20), lobes=(4, 45))


def flutes(n, depth, power=1.3):
    return lambda a: depth * (0.5 - 0.5 * math.cos(n * (a - math.pi / 2))) ** power


def tall(s, dye):
    """A black skirt dished up into a tall fluted grip, a wide spun inlay: the cabinets' knob."""
    pts = bend([(10, 0.5, 0, 0), (10, 1.5, 0, 0.4), (9.4, 2.1, 0, 0.5), (7.9, 2.9, 0, 1.0), (7.35, 4.4, 0.7, 0.8), (6.95, 11.2, 1, 0), (6.8, 12.2, 1, 0.6), (6.3, 12.6, 0.2, 0.3), (5.75, 12.6, 0, 0.12), (5.65, 12.0, 0, 0)])
    return [add(s, 'body', lathe(pts, 288, flutes(12, 0.85, 1.0)), dye),
            add(s, 'inlay', lathe(bend([(5.62, 11.9, 0, 0), (5.62, 12.45, 0, 0.1), (5.2, 12.8, 0, 0.3), (3.5, 12.74, 0, 0), (3.4, 12.62, 0, 0), (3.2, 12.62, 0, 0), (3.1, 12.74, 0, 0), (2.9, 12.74, 0, 0), (0.4, 12.72, 0, 0), (0.05, 12.72, 0, 0)]), 192), spun())]


def selector(s, dye):
    """A pointer on a round foot, for a control with a few places."""
    ink = material('ink', (0.82, 0.82, 0.80), 0.5)
    foot = add(s, 'foot', lathe(bend([(8.7, 0.4, 0, 0), (8.7, 1.5, 0, 0.4), (7.9, 2.3, 0, 0.5), (0.05, 2.5, 0, 0)]), 192), dye)

    def at(k, z):      # the outline of the pointer, K smaller, at height Z
        half = [(0.95, 10.4), (1.5, 9.6), (2.9, 3.5), (3.75, -1.0), (3.9, -4.2), (3.1, -6.6), (1.5, -7.7)]
        return [(x - k * 0.9 * (1 if x > 0.9 else 0.6), y - k * (1 if y > 0 else -1), z) for x, y in half]
    bm = bmesh.new(); rings = []
    for k, z in [(0, 1.5), (0, 8.6), (0.12, 9.2), (0.45, 9.7), (0.9, 9.9)]:
        r = at(k, z); rings.append([bm.verts.new(p) for p in r + [(-x, y, z) for x, y, z in reversed(r)]])
    for a, b in zip(rings, rings[1:]):
        for i in range(len(a)): bm.faces.new((a[i], a[(i + 1) % len(a)], b[(i + 1) % len(a)], b[i]))
    bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    body = add(s, 'pointer', bm, dye); md = body.modifiers.new('round', 'BEVEL'); md.width = 0.35; md.segments = 3; md.limit_method = 'ANGLE'
    line = add(s, 'line', loft([(0.95, 9.4, 0.3, 9.8), (0.95, 9.4, 0.3, 9.96)]), ink, (0, 4.5, 0))
    return [foot, body, line]


def dial(s, dye):
    """A smooth, glossy skirt and grip with a spun inlay: nothing on it shows that it turns but its line."""
    pts = bend([(10, 0.5, 0, 0), (10, 1.6, 0, 0.4), (9.2, 2.3, 0, 0.7), (7.3, 3.6, 0, 1.6), (6.6, 6.0, 0, 1.2), (6.35, 10.4, 0, 0), (6.2, 11.2, 0, 0.5), (5.6, 11.5, 0, 0.3), (5.1, 11.5, 0, 0.12), (5.0, 10.9, 0, 0)])
    return [add(s, 'body', lathe(pts, 192), dye), add(s, 'inlay', lathe(bend([(4.98, 10.8, 0, 0), (4.98, 11.35, 0, 0.1), (4.5, 11.75, 0, 0.35), (0.05, 11.6, 0, 0)]), 192), spun())]


def ring(s, dye):
    """A plain turned metal knob in a coloured collar."""
    m = material('turned', (0.88, 0.89, 0.90), 0.34, 1.0, 0.8, 'spun')
    return [add(s, 'collar', lathe(bend([(10, 0.4, 0, 0), (10, 2.4, 0, 0.6), (9.2, 3.1, 0, 0.5), (7.6, 3.1, 0, 0)]), 192), dye),
            add(s, 'body', lathe(bend([(7.9, 1.0, 0, 0), (7.9, 9.6, 0, 0), (7.75, 10.6, 0, 0.5), (7.0, 11.1, 0, 0.5), (6.2, 11.0, 0, 0.4), (0.05, 10.8, 0, 0)]), 192), m)]


def knurl(s, dye):
    """A fine-toothed black body with a coloured cap: soft plastic."""
    black = material('soft', (0.018, 0.018, 0.02), 0.5)
    return [add(s, 'body', lathe(bend([(10, 0.5, 0, 0), (10, 1.4, 0.1, 0.3), (9.7, 2.0, 1, 0.3), (9.25, 9.4, 1, 0), (9.0, 10.5, 1, 0.7), (8.1, 11.0, 0, 0.4), (7.2, 11.0, 0, 0)]), 720, flutes(40, 0.42, 1.0)), black),
            add(s, 'cap', lathe(bend([(7.55, 10.6, 0, 0), (7.55, 11.3, 0, 0.25), (6.8, 11.75, 0, 0.5), (3, 11.95, 0, 0), (0.05, 12.0, 0, 0)]), 192), dye)]


def ribs(s, dye):
    """A small one, all of one colour, ribbed up its side."""
    return [add(s, 'body', lathe(bend([(9.6, 0.5, 0, 0), (9.6, 1.6, 0, 0.4), (9.2, 2.2, 1, 0.3), (8.3, 11.6, 1, 0), (8.0, 12.8, 0.8, 0.7), (7.1, 13.3, 0, 0.5), (5.9, 13.2, 0, 0.5), (5.0, 12.8, 0, 0.6), (0.05, 12.7, 0, 0)]), 360, flutes(18, 0.62, 1.6)), dye)]


def lobes(s, dye):
    """Eight deep scallops over a thin skirt."""
    return [add(s, 'body', lathe(bend([(10, 0.5, 0, 0), (10, 1.5, 0, 0.4), (9.5, 2.0, 0, 0.4), (8.5, 2.5, 0.2, 0.5), (8.1, 3.4, 1, 0.5), (7.65, 10.2, 1, 0), (7.35, 11.4, 1, 0.8), (6.4, 11.9, 0.5, 0.6), (4.6, 11.8, 0, 0.6), (3.9, 11.55, 0, 0.4), (0.05, 11.5, 0, 0)]), 384, flutes(8, 1.35, 2.4)), dye)]


def make_model(name):
    n, period = MODELS[name]; s = clear(); t = KNOB['body']; camera(s, t, t, FINE); m, colour = tinted('dye', 0.32, 0.2)
    objs = globals()[name](s, m); rows = []
    for v in (0.012, 1.0):
        colour(v); row = []
        for i in range(n):
            turn = (-135 + (i + 0.5) * period / n) if period == 270 else i * period / n
            for o in objs: o.rotation_euler[2] = -math.radians(turn)
            if name == 'selector': objs[2].location = (4.5 * math.sin(math.radians(turn)), 4.5 * math.cos(math.radians(turn)), 0)
            row.append(plain(shoot(s, f'{name}-{i}')))
        rows.append(np.concatenate(row, 1))
    if name == 'selector': rows = rows[:1]      # (always black)
    write_png(OUT + f'/knob-{name}.png', np.concatenate(rows, 0))


# ------------------------------------------------------------------ jacks, and what is plugged into them
def hexagon(r, z0, z1, hole):
    """A nut: six sides, and a round hole for its bushing."""
    n = 96
    def ring_(q, z):
        out = []
        for i in range(n):
            a = 2 * math.pi * i / n; k = q * math.cos(math.pi / 6) / math.cos((a + 0.14) % (math.pi / 3) - math.pi / 6); out.append((k * math.cos(a), k * math.sin(a), z))
        return out
    bm = bmesh.new(); rows = [[bm.verts.new(p) for p in c] for c in (ring_(r, z0), ring_(r, z1 - 0.35), ring_(r - 0.4, z1), [(hole * math.cos(2 * math.pi * i / n), hole * math.sin(2 * math.pi * i / n), z1) for i in range(n)])]
    for a, b in zip(rows, rows[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    return bm


def nickel(rough=0.24):
    return material('nickel', (0.74, 0.74, 0.735), rough, 1.0)


def tube(s, r, hole, top, mat, thread=False, deep=5):
    """A bushing with its hole, dark inside."""
    side = [(r, 0.4, 0, 0)] + ([(r - (0.22 if i % 2 else 0), 0.9 + 0.32 * i, 0, 0) for i in range(int((top - 1.2) / 0.32))] if thread else []) + [(r, top - 0.45, 0, 0.1), (r - 0.4, top, 0, 0.15), (hole + 0.45, top, 0, 0.15), (hole, top - 0.5, 0, 0.1), (hole, top - 2.2, 0, 0)]
    a = add(s, 'tube', lathe(bend(side), 160, lid=False), mat)
    return [a, add(s, 'hole', lathe([(hole + 0.05, top - 1.2, 0), (hole + 0.05, -deep, 0)], 96), material('dark', (0.012, 0.012, 0.014), 0.7, spec=0.25))]


def solid(s, name, objs, plate, tile, dye=None):
    """One part with its shade: as it is, or in black and in white beside each other."""
    shade = shade_of(s, plate, objs, name)
    out = []
    for v in ((0.0, 1.0) if dye else (0,)):
        if dye: dye(v)
        out.append(over(shoot(s, f'{name}-{v}'), shade))
    write_png(OUT + f'/{name}.png', np.concatenate(out, 1))


def make_jacks():
    # a quarter inch: a washer, a hexagonal nut, a threaded bushing and the glint of its spring
    s = clear(); camera(s, 32, 32, 12); p = plate_under(s, 300, [(0, 0, 9, 9, 4.49)]); n = nickel()
    o = [add(s, 'washer', lathe(bend([(9.2, 0, 0, 0), (9.2, 0.5, 0, 0.2), (8.6, 0.6, 0, 0.1), (5, 0.6, 0, 0)]), 160, lid=False), n), add(s, 'nut', hexagon(8.4, 0.6, 2.4, 5.2), n, smooth=False)] + tube(s, 5.5, 3.5, 3.9, nickel(0.2), True)
    o.append(add(s, 'spring', loft([(1.5, 2.6, 0.5, -3.2), (1.3, 2.4, 0.4, -2.9)]), material('brass', (0.85, 0.62, 0.28), 0.3, 1.0), (1.9, 0.9, 0)))
    solid(s, 'jack-quarter', o, p, 32)
    # a small one: a round nut, toothed
    s = clear(); camera(s, 24, 24, 12); p = plate_under(s, 300, [(0, 0, 6, 6, 2.99)])
    o = [add(s, 'nut', lathe(bend([(6.9, 0, 0, 0), (6.9, 0.5, 1, 0.1), (6.9, 1.7, 1, 0), (6.5, 2.2, 0.6, 0.3), (4, 2.2, 0, 0)]), 432, flutes(36, 0.4, 1.0), lid=False), nickel(0.26))] + tube(s, 4.2, 2.55, 2.9, nickel(0.2), False)
    solid(s, 'jack-small', o, p, 24)
    # a banana's: a coloured collar round a plain metal sleeve
    s = clear(); camera(s, 28, 28, 12); p = plate_under(s, 300, [(0, 0, 6, 6, 2.99)]); m, c = tinted('collar', 0.3, 0.3)
    o = [add(s, 'collar', lathe(bend([(8.4, 0, 0, 0), (8.4, 1.9, 0, 0.7), (7.4, 3.3, 0, 0.9), (4.6, 3.5, 0, 0.4), (4.2, 3.0, 0, 0)]), 192, lid=False), m)] + tube(s, 4.3, 2.35, 3.5, nickel(0.2))
    solid(s, 'jack-banana', o, p, 28, c)
    # a joint's: a square brass block
    s = clear(); camera(s, 28, 28, 12); p = plate_under(s, 300, [(0, 0, 6, 6, 2.99)]); b = material('bronze', (0.72, 0.43, 0.20), 0.32, 1.0)
    o = [add(s, 'block', loft([(15.5, 15.5, 2.0, 0), (15.5, 15.5, 2.0, 2.2), (14.7, 14.7, 1.7, 2.9), (13.6, 13.6, 1.4, 3.0)], False), b), add(s, 'top', sheet(13.7, 13.7, [(0, 0, 8.4, 8.4, 4.19)]), b, (0, 0, 3.0), smooth=False)] + tube(s, 4.4, 2.6, 4.0, nickel(0.2))
    solid(s, 'jack-joint', o, p, 28)


def make_plugs():
    """Plugs seen from above, their cords coming out of the middle: dyed the cord's colour."""
    s = clear(); camera(s, 32, 32, 12); p = plate_under(s, 300); m, c = tinted('barrel', 0.42, 0.1)
    o = [add(s, 'barrel', lathe(bend([(6.8, 1.5, 0, 0), (6.8, 7.0, 0.6, 0.5), (6.2, 8.0, 0.4, 0.6), (4.7, 8.5, 0, 0.6), (3.7, 9.7, 0, 0.6), (3.0, 10.4, 0, 0.4), (0.05, 10.4, 0, 0)]), 288, flutes(24, 0.5, 1.0)), m)]
    solid(s, 'plug-round', o, p, 32, c)
    s = clear(); camera(s, 32, 32, 12); p = plate_under(s, 300); m, c = tinted('barrel', 0.36, 0.2)
    o = [add(s, 'barrel', lathe(bend([(6.9, 1.8, 0, 0), (6.9, 6.8, 0, 0.8), (6.0, 8.2, 0, 0.8), (3.1, 8.5, 0, 0.3), (2.9, 7.5, 0, 0)]), 192, lid=False), m)] + tube(s, 3.0, 2.1, 8.4, nickel(0.2), deep=-2)
    solid(s, 'plug-stack', o, p, 32, c)


# ------------------------------------------------------------------ bat switches and lamps
def make_bat():
    """A lever thrown down, half way and up, its sleeve dyed: three pictures, in black and in white under each other."""
    rows = []; s = clear(); camera(s, 20, 34, 12); p = plate_under(s, 300, [(0, 0, 6, 6, 2.99)]); m, c = tinted('sleeve', 0.3, 0.25)
    base = [add(s, 'nut', hexagon(6.6, 0, 1.7, 4.2), nickel(), smooth=False)] + tube(s, 4.5, 3.0, 3.2, nickel(0.2), True)
    lever = lathe(bend([(1.35, 0, 0, 0), (1.35, 6, 0, 0), (2.15, 8, 0, 1.0), (2.6, 17, 0, 1.4), (1.4, 18.6, 0, 0.8), (0.05, 18.9, 0, 0)]), 96)
    o = add(s, 'lever', lever, m, (0, 0, 0.5)); every = base + [o]; shades = []
    for t in (31, 0, -31):
        o.rotation_euler = (math.radians(t), 0, 0); shades.append(shade_of(s, p, every, f'bat{t}'))
    for v in (0.012, 1.0):
        c(v); row = []
        for t, sh in zip((31, 0, -31), shades): o.rotation_euler = (math.radians(t), 0, 0); row.append(over(shoot(s, f'bat-{v}-{t}'), sh))
        rows.append(np.concatenate(row, 1))
    write_png(OUT + '/bat.png', np.concatenate(rows, 0))


def make_lamp():
    s = clear(); camera(s, 18, 18, 12); p = plate_under(s, 300); m, c = tinted('glass', 0.08, 0.6)
    o = [add(s, 'bezel', lathe(bend([(5.6, 0, 0, 0), (5.6, 0.9, 0, 0.4), (4.9, 1.4, 0, 0.3), (4.2, 1.2, 0, 0)]), 160), nickel(0.2)),
         add(s, 'dome', lathe([(4.3 * math.cos(a), 1.0 + 3.0 * math.sin(a), 0) for a in (math.radians(9 * i) for i in range(10))] + [(0.04, 4.0, 0)], 128), m)]
    solid(s, 'lamp', o, p, 18, c)


# ------------------------------------------------------------------ what a panel and a case are made of
# Tiles about middle grey: laid over any colour with hard-light they give it their relief and leave its hue alone.
def noise(w, h, lx, ly, power=2.0):
    fx, fy = np.fft.fftfreq(w) * w, np.fft.fftfreq(h) * h
    g = np.fft.ifft2(np.fft.fft2(rng.normal(size=(h, w))) * np.exp(-(np.abs(fx) / lx) ** power)[None, :] * np.exp(-(np.abs(fy) / ly) ** power)[:, None]).real
    return g / g.std()


def tile(name, height, size, px, depth, rough, contrast, colour=None, coat=0.0):
    """A height map HEIGHT over SIZE units, lit; COLOUR a map of its own lightness (wood)."""
    s = clear(); camera(s, *size, px); h, w = height.shape
    im = bpy.data.images.new(name, w, h, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    v = height.astype(np.float32); im.pixels.foreach_set(np.stack([v, v, v, np.ones_like(v)], -1).ravel()); im.pack()
    m = material(name, (0.4, 0.4, 0.4), rough, coat=coat, bump=(im, size, depth))
    if colour is not None:
        nt = m.node_tree; ci = bpy.data.images.new(name + 'c', w, h, float_buffer=True); ci.colorspace_settings.name = 'Non-Color'; v = colour.astype(np.float32)
        ci.pixels.foreach_set(np.stack([v, v, v, np.ones_like(v)], -1).ravel()); ci.pack()
        tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = ci; tx.extension = 'REPEAT'; tx.interpolation = 'Cubic'
        nt.links.new([n for n in nt.nodes if n.type == 'MAPPING'][0].outputs[0], tx.inputs[0]); nt.links.new(tx.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    add(s, 'sheet', sheet(3000, 3000), m, smooth=False); a = tone(shoot(s, name, False, 384)[..., :3].mean(-1)); print(name, a.mean(), a.std())
    write_png(OUT + f'/{name}.png', np.clip(0.5 + (a - a.mean()) / a.std() * contrast, 0, 1)[..., None])


def make_tiles():
    global rng; rng = np.random.default_rng(88)
    # fine blasted and anodised metal; paint that wrinkled as it dried; grained cloth; wood along x
    tile('satin', noise(512, 512, 210, 210) * 0.2 + 0.5, (128, 128), 4, 0.07, 0.42, 0.015)
    n = noise(512, 512, 17, 17); m = noise(512, 512, 11, 11); tile('wrinkle', np.exp(-(n / 0.42) ** 2) + 0.6 * np.exp(-(m / 0.35) ** 2), (128, 128), 4, 0.6, 0.34, 0.036)
    y, x = np.mgrid[0:512, 0:512] / 512; pts = rng.random((950, 2)); best = np.full((512, 512), 9.0); second = best.copy()
    for a, b in pts:
        d = np.hypot(np.minimum(np.abs(x - a), 1 - np.abs(x - a)), np.minimum(np.abs(y - b), 1 - np.abs(y - b)) * 1.35)
        second = np.where(d < best, best, np.minimum(second, d)); best = np.minimum(best, d)
    tile('cloth', np.clip((second - best) * 45, 0, 1) ** 0.5, (128, 128), 4, 0.9, 0.42, 0.10)
    w, h = 1024, 256; wave = noise(w, h, 1.6, 5) * 0.03 + noise(w, h, 4, 12) * 0.004; yy = np.mgrid[0:h, 0:w][0] / h
    rings_ = np.sin(2 * np.pi * (yy * 13 + wave * 14 + 0.7 * np.sin(2 * np.pi * yy))); streak = noise(w, h, 5, 120); pore = np.clip(noise(w, h, 14, 128) - 1.7, 0, 1)
    tile('wood', 0.5 - pore * 0.5 + rings_ * 0.03, (512, 128), 2.5, 0.35, 0.36, 0.04, np.clip(0.30 + 0.022 * rings_ + 0.016 * streak - 0.12 * pore + 0.02 * noise(w, h, 2, 3), 0.04, 0.9), 0.25)


def make_rail():
    """The rail a small module is screwed to, five of its pitches (14.55 units) long and 31 high: an extrusion with a lip along
    each edge and a groove down its middle, in the groove a strip with a thread at every pitch. A panel's screws go in there."""
    s = clear(); u = 14.55; w = u * 9; camera(s, u * 5, 31, 12); m = material('rail', (0.60, 0.61, 0.62), 0.36, 0.9, 0.5, 'x'); steel = material('steel', (0.30, 0.31, 0.32), 0.42, 0.9, 0.5, 'x'); dark = material('dark', (0.012, 0.012, 0.014), 0.7)
    for y in (-9.9, 9.9): add(s, 'bar', loft([(w, 11.2, 0.1, -4), (w, 11.2, 0.1, 0), (w - 0.3, 10.8, 0.1, 0.2)]), m, (0, y, 0), smooth=False)
    for y in (-14.4, 14.4): add(s, 'lip', loft([(w, 2.2, 0.1, 0), (w, 2.2, 0.1, 2.2), (w - 0.4, 1.7, 0.1, 2.6)]), m, (0, y, 0), smooth=False)
    add(s, 'strip', sheet(w, 9, [(u * (i - 4), 0, 5.2, 5.2, 2.59) for i in range(9)]), steel, (0, 0, -1.6), smooth=False); add(s, 'under', sheet(w, 9), dark, (0, 0, -7), smooth=False)
    for i in range(9):
        for o in tube(s, 2.6, 2.1, 4.0, steel): o.location = (u * (i - 4), 0, -5.4)
    a = shoot(s, 'rail'); write_png(OUT + '/rail.png', plain(a)[..., :3])


ALL = dict(knob=make_knob, slider=make_slider, switch=make_switch, slots=make_slots, screw=make_screw, plate=make_plate, field=make_field,
           jacks=make_jacks, plugs=make_plugs, bat=make_bat, lamp=make_lamp, tiles=make_tiles, rail=make_rail)
for k in MODELS: ALL[k] = lambda k=k: make_model(k)
for k in WANT or ALL:
    t = time.time(); ALL[k](); TIMES['= ' + k] = round(time.time() - t, 2)
    old = {}
    if os.path.exists(OUT + '/times.json'): old = json.load(open(OUT + '/times.json'))
    old.update({a: b for a, b in TIMES.items() if a.startswith('=') or a in ('plate-level', 'field-level', 'knob-body-0')}); json.dump(old, open(OUT + '/times.json', 'w'), indent=1)
print('TIMES', json.dumps({a: b for a, b in TIMES.items() if a.startswith('=')}))
