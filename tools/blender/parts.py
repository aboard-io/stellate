"""The Matrix Cabinet's parts, modelled and rendered by script: a knob, a slider's cap, a matrix switch's cap, a slide
switch, slots, a screw and the brushed plate. Nothing is downloaded: every shape and texture is made here.

  /Applications/Blender.app/Contents/MacOS/Blender --background --python tools/blender/parts.py -- OUT [part ...]
  parts: knob strip shader slider switch slots screw plate module matcap    (none: all of them)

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
KNOB = dict(px=12, tile=48, flutes=20, phases=8)      # pixels a unit, units a picture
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


def lathe(profile, seg=96, wave=None):
    """PROFILE [(r, z, wave share)] turned about z. WAVE(angle) is taken from the radius, by the point's share."""
    bm = bmesh.new(); rings = []
    for r, z, k in profile:
        rings.append([bm.verts.new((((q := r - (k * wave(a) if wave else 0)) * math.cos(a)), q * math.sin(a), z)) for a in (2 * math.pi * i / seg for i in range(seg))])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.faces.new(rings[-1])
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
    """Black phenolic. PAINT: 'none', 'line' (the pointer's white line in it) or 'all' (as if all of it were that paint)."""
    m = material('body-' + paint, (0.012, 0.012, 0.014), 0.30, coat=0.25)
    if paint == 'none': return m
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['A'].default_value = (0.012, 0.012, 0.014, 1); mx.inputs['B'].default_value = (0.86, 0.86, 0.84, 1)
    if paint == 'all': mx.inputs['Factor'].default_value = 1
    else:
        tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sp.inputs[0])
        def math_(op, a, c):
            n = nt.nodes.new('ShaderNodeMath'); n.operation = op
            nt.links.new(a, n.inputs[0]); n.inputs[1].default_value = c if isinstance(c, float) else 0
            if not isinstance(c, float): nt.links.new(c, n.inputs[1])
            return n.outputs[0]
        ab = nt.nodes.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; nt.links.new(sp.outputs[0], ab.inputs[0])
        f = math_('MULTIPLY', math_('LESS_THAN', ab.outputs[0], POINTER[0] / 2), math_('MULTIPLY', math_('GREATER_THAN', sp.outputs[1], POINTER[1]), math_('LESS_THAN', sp.outputs[1], POINTER[2])))
        nt.links.new(f, mx.inputs['Factor'])
    nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    return m


POINTER = (1.9, 5.1, 9.7)     # the white line: its width, and from where to where up the radius


def knob(s, mat, insert=None, at=(0, 0, 0), turn=0.0, flutes=True):
    n = KNOB['flutes']
    wave = (lambda a: 0.75 * (0.5 - 0.5 * math.cos(n * (a - math.pi / 2))) ** 1.3) if flutes else None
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
    s = clear(); t = KNOB['tile']; camera(s, t, t, FINE)
    plate = plate_under(s, 400); body, top = knob(s, body_material('none'), spun())
    shade = shade_of(s, plate, [body, top], 'knob')
    see([top], False); step = 360 / KNOB['flutes'] / KNOB['phases']; strip = []
    top.hide_render = False
    for i in range(KNOB['phases']):
        body.rotation_euler[2] = -math.radians(i * step); strip.append(over(shoot(s, f'knob-body-{i}'), shade))
    write_png(OUT + '/knob-body.png', np.concatenate(strip, 1))
    see([body], False); see([top], True); write_png(OUT + '/knob-top.png', plain(shoot(s, 'knob-top')))
    # the pointer's paint, lit where the pointer can be: the same body with no flutes, painted all over
    bpy.data.objects.remove(body); body, _ = knob(s, body_material('all'), None, flutes=False); see([top], False)
    write_png(OUT + '/knob-paint.png', plain(shoot(s, 'knob-paint')))


def make_strip():
    """Every angle rendered whole: what the other ways are measured against."""
    n = int(os.environ.get('FRAMES', '128')); s = clear(); t, px = KNOB['tile'], KNOB['px']; camera(s, t, t, px)
    plate = plate_under(s, 400); body, top = knob(s, body_material('line'), spun()); shade = shade_of(s, plate, [body, top], 'strip')
    os.makedirs(OUT + '/strip', exist_ok=True)
    for i in range(n):
        body.rotation_euler[2] = -math.radians(-135 + 270 * i / (n - 1))
        write_png(OUT + f'/strip/{i:03d}.png', over(shoot(s, f'strip-{i}'), shade))


def make_atlas():
    """The strip's frames in one picture: at 2 pixels a unit for the page, and whole for the reckoning."""
    d = OUT + '/strip/'; fr = []
    for f in sorted(os.listdir(d)):
        im = bpy.data.images.load(d + f); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'; w, h = im.size
        a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); fr.append(a.reshape(h, w, 4)[::-1])
    grid = lambda fs, n: np.concatenate([np.concatenate(fs[i:i + n], 1) for i in range(0, len(fs), n)], 0)
    def small(a, k):
        h, w, _ = a.shape; p = a.copy(); p[..., :3] *= p[..., 3:]; p = p.reshape(h // k, k, w // k, k, 4).mean((1, 3)); p[..., :3] /= np.maximum(p[..., 3:], 1e-4); return p
    write_png(OUT + '/knob-strip.png', grid([small(a, KNOB['px'] // 2) for a in fr], 16)); write_png(TMP + '/strip-whole.png', grid(fr, 16))


def make_shader():
    """For the shader: which way the knob's surface faces, and how much of the room each point sees."""
    s = clear(); t, px = KNOB['tile'], KNOB['px']; camera(s, t, t, px)
    def flat(kind):
        m = bpy.data.materials.new(kind); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
        e = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], o.inputs[0])
        if kind == 'normal':
            g = nt.nodes.new('ShaderNodeNewGeometry'); v = nt.nodes.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'
            v.inputs[1].default_value = (0.5,) * 3; v.inputs[2].default_value = (0.5,) * 3
            nt.links.new(g.outputs['Normal'], v.inputs[0]); nt.links.new(v.outputs[0], e.inputs[0])
        else:
            a = nt.nodes.new('ShaderNodeAmbientOcclusion'); a.inputs['Distance'].default_value = 12; a.samples = 16; nt.links.new(a.outputs['AO'], e.inputs[0])
        return m
    body, top = knob(s, flat('normal'), None); n = shoot(s, 'shader-normal', False, 128); k = np.clip(n[..., 3:], 0, 1)
    body.data.materials[0] = flat('ao'); ao = shoot(s, 'shader-ao', True, 128)
    write_png(OUT + '/knob-normal.png', np.concatenate([np.where(k > 0.01, n[..., :3] / np.maximum(k, 1e-3), 0.5), k], -1))
    write_png(OUT + '/knob-ao.png', np.clip(ao[..., :1] / np.maximum(ao[..., 3:], 1e-3), 0, 1))


def make_matcap():
    """A ball of the knob's black and one of its paint in the same light: the look of every direction a surface can face."""
    s = clear(); camera(s, 2, 2, 128)
    pair = []
    for paint in ('none', 'all'):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=1); o = bpy.context.object; bpy.ops.object.shade_smooth()
        o.data.materials.append(body_material(paint)); a = shoot(s, 'matcap-' + paint); bpy.data.objects.remove(o)
        pair.append(tone(a[..., :3] / np.maximum(a[..., 3:], 1e-3)) * (a[..., 3:] > 0.02))
    write_png(OUT + '/matcap.png', np.concatenate(pair, 1))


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


# ------------------------------------------------------------------ the plate, and a whole module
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


def make_module():
    """The oscillator whole, its parts where the page has them: the picture the assembled one is held against."""
    lay = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'module-1004.json')))
    W, H = lay['size']; X, Y = lambda x: x - W / 2, lambda y: H / 2 - y; linear = lambda h: tuple(((int(h[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (1, 3, 5))
    s = clear(); camera(s, W, H, float(os.environ.get('MODULE_PX', '2')))
    holes = [(X(o['x']), Y(o['y']), o['w'], o['h'], o['r']) for o in lay['slots']]
    p = add(s, 'plate', sheet(W, H, holes), metal(colour=linear(lay.get('plate', '#dfe3e6'))), smooth=False); field(s, p, W, H)
    for o in lay['slots']: slot(s, o['w'], o['h'], o['r'], (X(o['x']), Y(o['y']), 0))
    for k in lay['knobs']:
        ins = spun(); ins.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*linear(k.get('colour', lay['colour'])), 1)
        
        for o in knob(s, body_material('line'), ins, (X(k['x']), Y(k['y']), 0), k['turn']): o.scale = (k.get('k', 1),) * 3
    col = lambda c: material('c', linear(c), 0.34, coat=0.15)
    for o in lay['caps']: (slider_cap if o['kind'] == 'slider' else matrix_cap if o['kind'] == 'matrix' else thumb)(s, col(o['colour']), (X(o['x']), Y(o['y']), 0))
    for i, o in enumerate(lay['screws']): screw(s, (X(o['x']), Y(o['y']), 0), (12, 57, 98, 151)[i % 4])
    write_png(OUT + '/module.png', plain(shoot(s, 'module'))[..., :3])


ALL = dict(knob=make_knob, strip=make_strip, atlas=make_atlas, shader=make_shader, matcap=make_matcap, slider=make_slider, switch=make_switch, slots=make_slots, screw=make_screw, plate=make_plate, field=make_field, module=make_module)
for k in WANT or ALL:
    t = time.time(); ALL[k](); TIMES['= ' + k] = round(time.time() - t, 2)
    old = {}
    if os.path.exists(OUT + '/times.json'): old = json.load(open(OUT + '/times.json'))
    old.update({a: b for a, b in TIMES.items() if a.startswith('=') or a in ('plate-level', 'field-level', 'module', 'knob-body-0', 'strip-0')}); json.dump(old, open(OUT + '/times.json', 'w'), indent=1)
print('TIMES', json.dumps({a: b for a, b in TIMES.items() if a.startswith('=')}))
