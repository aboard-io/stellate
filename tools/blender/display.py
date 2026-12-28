"""What a display stands in, and what the panels round it are made of, on the bench of parts.py (its light, camera and materials).

  zsh tools/blender/display.sh OUT [part ...]      parts: tube scope window lens glass bulb edge well cap paint moulded walnut hammered flip neon nozzle rail cast press bead pane   (none: all of them)

A housing is one square picture that is cut in nine (CSS border-image): its corners stay, its sides are drawn out, so a desk and a phone
share it. Its middle is the glass, black, and what is seen in the glass near the frame is in it: what is light there is laid over the
display's own. All of it has the one light of every part, from over the left shoulder. Sizes are the panel's units.
"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(HERE, 'parts.py')).read().split('\nALL = dict(')[0], 'parts.py', 'exec'))
PX = 2.5      # pixels a unit: a phone with three a pixel shows these at arm's length


# ------------------------------------------------------------------ materials
def grown(name, w, h, layers):
    """A height map without a seam: [(waves along, waves up, share)]."""
    a = sum(k * noise(w, h, lx, ly) for lx, ly, k in layers)
    im = bpy.data.images.new(name, w, h, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    v = (a / a.std() * 0.15 + 0.5).astype(np.float32); im.pixels.foreach_set(np.stack([v, v, v, np.ones_like(v)], -1).ravel()); im.pack()
    return im


# (the relief repeats every MID units, which is how long the middle of a housing's side is: a side is laid out in whole ones, and no seam is seen)
CUT, SIDE, ROOM = 52, 200, 8      # a corner's size in a picture, a housing's outside, and the room round it for its shade
MID = SIDE + 2 * ROOM - 2 * CUT


def abs_(colour, rough=0.46, depth=0.10):
    """Plastic from a mould that was etched."""
    return material('abs', colour, rough, spec=0.5, bump=(grown('etched', 512, 512, [(110, 110, 1), (200, 200, 0.8)]), (MID, MID), depth))


def anodised(colour, rough=0.34, depth=0.028):
    return material('anodised', colour, rough, 1.0, bump=(grown('blasted', 512, 512, [(230, 230, 1)]), (MID, MID), depth))


def crisp(o, deg=24):
    """Its bends are round and its flats are flat."""
    o.data.set_sharp_from_angle(angle=math.radians(deg)); return o


def rubber():
    return material('rubber', (0.012, 0.012, 0.013), 0.62, spec=0.35)


def pane(s, w, h, r, z, bulge=0.0):
    """Black glass: only what it reflects is seen."""
    n = 40; bm = bmesh.new(); grid = [[bm.verts.new((w * (i / n - 0.5), h * (j / n - 0.5), z + bulge * (1 - (2 * i / n - 1) ** 2) * (1 - (2 * j / n - 1) ** 2))) for i in range(n + 1)] for j in range(n + 1)]
    for a, b in zip(grid, grid[1:]):
        for i in range(n): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    return add(s, 'glass', bm, material('glass', (0, 0, 0), 0.05, spec=0.5))


# ------------------------------------------------------------------ housings
def screwed(s, at, z, r=3.1, colour=None):
    """Countersunk screws with a cross, each at its own angle."""
    out = []
    for i, (x, y) in enumerate(at):
        steel = colour or material('steel', (0.62, 0.62, 0.63), 0.24, 1.0)
        out.append(add(s, 'sink', lathe(bend([(r + 0.7, z + 0.02, 0, 0), (r + 0.1, z - 0.5, 0, 0), (r + 0.1, z - 1.4, 0, 0)]), 64, lid=False), material('sink', (0.03, 0.03, 0.03), 0.5), (x, y, 0)))
        head = add(s, 'head', lathe(bend([(r, z - 1.4, 0, 0), (r, z - 0.1, 0, 0.25), (r * 0.7, z + 0.12, 0, 0.5), (0.05, z + 0.16, 0, 0)]), 64), steel, (x, y, 0)); a = math.radians([17, 63, 38, 81][i % 4])
        for k in (0, 1): c = add(s, 'cut', loft([(r * 1.25, 0.72, 0.1, z + 0.1), (r * 1.25, 0.72, 0.1, z + 0.19)]), material('groove', (0.012, 0.012, 0.012), 0.7), (x, y, 0)); c.rotation_euler[2] = a + k * math.pi / 2; out.append(c)
        out.append(head)
    return out


def housing(name, parts, hole, z, plate_hole=None):
    """PARTS(scene) gives the frame. HOLE (w, h, r): what is seen of the glass, Z its height. Written straight, with the glass as light that lies over what is under it."""
    s = clear(); t = SIDE + 2 * ROOM; camera(s, t, t, PX); p = plate_under(s, 700, [(0, 0, SIDE - 6, SIDE - 6, 6)]); objs = parts(s); shade = shade_of(s, p, objs, name)
    g = pane(s, hole[0] + 8, hole[1] + 8, hole[2], z)      # (under the frame at its rim, and nowhere outside it)
    for o in objs: o.visible_camera = True
    img = shoot(s, name)
    for o in objs: o.is_holdout = True      # (where the glass is, and how much of it)
    g.data.materials[0] = (white := bpy.data.materials.new('white')); white.use_nodes = True; nt = white.node_tree; e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(e.outputs[0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0].inputs[0])
    m = np.clip(shoot(s, name + '-mask')[..., 3:], 0, 1)
    n = img.shape[0]; mid = img[n // 2 - 20:n // 2 + 20, n // 2 - 20:n // 2 + 20, :3].mean((0, 1)); refl = tone(np.maximum(img[..., :3] - mid * m, 0)); a_r = refl.max(-1, keepdims=True)
    body = over(img, shade); lit = np.concatenate([refl / np.maximum(a_r, 1e-4), a_r], -1)
    # (the frame, and in its opening only what the glass throws back)
    ka = body[..., 3:] * (1 - m) + lit[..., 3:] * m; rgb = (body[..., :3] * body[..., 3:] * (1 - m) + lit[..., :3] * lit[..., 3:] * m) / np.maximum(ka, 1e-4)
    write_png(OUT + f'/dp-{name}.png', np.concatenate([np.clip(rgb, 0, 1), ka], -1))


def make_tube():
    """The moulded surround of a picture tube: a flat lip, and a deep slope down to the glass, its corners rounder than its outside."""
    def parts(s):
        m = abs_((0.030, 0.031, 0.033)); q = SIDE
        prof = [(q, q, 9, 0), (q, q, 9, 5.2), (q - 0.5, q - 0.5, 8.8, 6.1), (q - 1.5, q - 1.5, 8.4, 6.7), (q - 3, q - 3, 8, 6.9), (q - 9, q - 9, 9, 6.9), (q - 9.8, q - 9.8, 9.3, 6.7), (q - 10.4, q - 10.4, 9.6, 6.1), (q - 24, q - 24, 18, -7), (q - 25, q - 25, 18.6, -8), (q - 27, q - 27, 19.5, -8.6), (q - 27, q - 27, 19.5, -12)]
        return [crisp(add(s, 'surround', loft(prof, False), m))]
    housing('tube', parts, (SIDE - 27, SIDE - 27, 19), -9.5)


def make_scope():
    """A machined bezel held by four screws, a black seal between it and the tube."""
    def parts(s):
        q = SIDE; m = anodised((0.150, 0.122, 0.106), 0.28); r = rubber(); z = 5.4
        prof = [(q, q, 7, 0), (q, q, 7, z - 1.3), (q - 2.6, q - 2.6, 5.9, z), (q - 22, q - 22, 12, z), (q - 26.2, q - 26.2, 12, z - 2.4), (q - 26.4, q - 26.4, 12, -1)]
        seal = [(q - 26.2, q - 26.2, 13, -2), (q - 26.6, q - 26.6, 12.8, 1.9), (q - 28.6, q - 28.6, 12, 2.7), (q - 30.8, q - 30.8, 11, 1.4), (q - 31.4, q - 31.4, 11, -6)]
        c = q / 2 - 6.6; return [crisp(add(s, 'bezel', loft(prof, False), m)), add(s, 'seal', loft(seal, False), r)] + screwed(s, [(-c, c), (c, c), (-c, -c), (c, -c)], z)
    housing('scope', parts, (SIDE - 31, SIDE - 31, 11), -5)


def make_window():
    """A thin black frame folded from sheet, over smoked acrylic that is almost level with it."""
    def parts(s):
        q = SIDE; m = anodised((0.060, 0.060, 0.064), 0.40); z = 3.0
        prof = [(q, q, 5, 0), (q, q, 5, z - 0.9), (q - 1.8, q - 1.8, 4.4, z), (q - 16, q - 16, 4, z), (q - 18.2, q - 18.2, 3.4, z - 1.2), (q - 18.4, q - 18.4, 3.4, -3)]
        c = q / 2 - 5.2; return [crisp(add(s, 'frame', loft(prof, False), m))] + screwed(s, [(-c, c), (c, c), (-c, -c), (c, -c)], z, 2.6, material('black', (0.20, 0.20, 0.205), 0.26, 1.0))
    housing('window', parts, (SIDE - 18.4, SIDE - 18.4, 3.6), -1.2)


def make_lens():
    """The bevelled opening of a moulded case, with a clear lens set in it."""
    def parts(s):
        q = SIDE; m = abs_((0.50, 0.52, 0.47), 0.42, 0.2); r = rubber()
        prof = [(q, q, 12, 0.0), (q - 0.8, q - 0.8, 11.8, 0.9), (q - 2.4, q - 2.4, 11.4, 1.3), (q - 4.4, q - 4.4, 11, 0.9), (q - 17, q - 17, 6.5, -5.0), (q - 17.6, q - 17.6, 6.3, -9)]
        gap = [(q - 17, q - 17, 6.5, -7), (q - 20, q - 20, 5.4, -7)]
        return [crisp(add(s, 'lip', loft(prof, False), m)), add(s, 'gap', loft(gap, False), r)]
    housing('lens', parts, (SIDE - 20, SIDE - 20, 5.4), -6)


def make_glass():
    """What the room does on a curved screen: a soft window over the left shoulder, a thin edge low on the right. Smooth, so it is small, and stretched to any screen."""
    s = clear(); w, h = 480, 240; camera(s, w, h, 1.0); g = pane(s, w * 1.02, h * 1.02, 0, 0, 0)
    bm = bmesh.new(); n = 96; R = 0.0011
    grid = [[bm.verts.new((x := w * 1.02 * (i / n - 0.5), y := h * 1.02 * (j / n - 0.5), -R * x * x - 2.4 * R * y * y)) for i in range(n + 1)] for j in range(n + 1)]
    for a, b in zip(grid, grid[1:]):
        for i in range(n): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bm.to_mesh(g.data); bm.free()
    for q in g.data.polygons: q.use_smooth = True
    if not g.data.materials: g.data.materials.append(material('glass', (0, 0, 0), 0.10, spec=0.5))
    # (its own room: one tall window with a bar across it, over the left shoulder, and the pale wall low on the right)
    bpy.data.objects.remove(bpy.data.objects['sun']); W, H = 1024, 512; v = ((np.arange(H) + 0.5) / H - 0.5) * np.pi; u = -((np.arange(W) + 0.5) / W - 0.5) * 2 * np.pi; U, V = np.meshgrid(u, v); d = np.stack([np.cos(V) * np.cos(U), np.cos(V) * np.sin(U), np.sin(V)], -1)
    def box(x0, y0, wx, wy, soft):
        z = np.maximum(d[..., 2], 1e-3); a_, b_ = d[..., 0] / z, d[..., 1] / z; q = lambda t_, k: 1 / (1 + np.exp(np.clip((np.abs(t_) - k) / soft, -40, 40))); return q(a_ - x0, wx) * q(b_ - y0, wy) * (d[..., 2] > 0.05)
    lv = 1.0 * box(-0.72, 1.05, 0.50, 0.42, 0.09) + 0.18 * box(0.95, -0.7, 0.20, 0.9, 0.12) + 0.16 * np.clip(d[..., 1] + 0.2, 0, 1) * (d[..., 2] > 0)
    im = [i for i in bpy.data.images if i.name.startswith('room')][-1]; im.scale(W, H); im.pixels.foreach_set(np.concatenate([np.repeat(lv[..., None], 3, -1), np.ones((H, W, 1))], -1).astype(np.float32).ravel()); im.update()
    img = shoot(s, 'glass')[..., :3]; img = np.maximum(img - np.percentile(img, 2), 0); a = np.clip(img.max(-1) / img.max(), 0, 1) ** 0.8 * 0.17; print('glass', a.min(), a.mean(), a.max())
    write_png(OUT + '/dp-glass.png', np.concatenate([np.ones((*a.shape, 3)), a[..., None]], -1))


# ------------------------------------------------------------------ a small lamp with a thread in it
def make_bulb():
    """A clear pea lamp in a turned socket, from above: cold, at a glow, and burning. Three pictures beside each other."""
    row = []; t = 34; s = clear(); camera(s, t, t, 6); s.cycles.max_bounces = 12; p = plate_under(s, 300, [(0, 0, 17, 17, 8.49)])
    brass = material('socket', (0.62, 0.60, 0.56), 0.24, 1.0)
    ring = add(s, 'ring', lathe(bend([(11.2, 0, 0, 0), (11.2, 1.3, 0, 0.5), (10.2, 2.1, 0, 0.5), (8.9, 1.7, 0, 0.3), (8.7, -4, 0, 0)]), 160, lid=False), brass)
    pit = add(s, 'pit', lathe([(8.9, 0.5, 0), (8.9, -7, 0), (0.05, -7, 0)], 96), material('pit', (0.10, 0.095, 0.085), 0.5, 0.6))
    glass = bpy.data.materials.new('bulb'); glass.use_nodes = True; b = glass.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (1, 1, 1, 1); b.inputs['Roughness'].default_value = 0.0; b.inputs['IOR'].default_value = 1.18; b.inputs['Transmission Weight'].default_value = 1
    dome = [(7.9 * math.cos(a), 1.5 + 8.2 * math.sin(a), 0) for a in (math.radians(5 * i) for i in range(18))] + [(0.05, 9.7, 0)]; bulb = add(s, 'bulb', lathe([(7.0, -5, 0), (7.9, -1, 0)] + dome, 128), glass)
    # the thread: a coil between two posts
    hot = bpy.data.materials.new('hot'); hot.use_nodes = True; nt = hot.node_tree; e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(e.outputs[0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0].inputs[0])
    def wire(pts, r, m):
        cu = bpy.data.curves.new('wire', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
        for q, c in zip(sp.points, pts): q.co = (*c, 1)
        o = bpy.data.objects.new('wire', cu); cu.materials.append(m); s.collection.objects.link(o); return o
    arch = lambda u: (-4.3 + 8.6 * u, 1.7 * math.sin(math.pi * u) - 0.6, 2.6 + 1.6 * math.sin(math.pi * u)); coil = []
    for i in range(361): u = i / 360; x, y, z = arch(u); a = 2 * math.pi * 15 * u; coil.append((x, y + 0.42 * math.cos(a), z + 0.42 * math.sin(a)))
    thread = wire(coil, 0.13, hot); posts = [wire([(x, -0.6, -6), (x, -0.6, 2.6)], 0.24, brass) for x in (-4.3, 4.3)]
    lamp = bpy.data.lights.new('in', 'POINT'); lamp.shadow_soft_size = 0.6; lo = bpy.data.objects.new('in', lamp); lo.location = (0, 0.6, 3.6); s.collection.objects.link(lo)
    objs = [ring, pit, bulb, thread] + posts; lamp.energy = 0; e.inputs[1].default_value = 0; shade = shade_of(s, p, objs, 'bulb')
    for power, colour, light_, tint in ((0.03, (0.35, 0.33, 0.3), 0, (1, 1, 1)), (9, (1.0, 0.30, 0.05), 900, (1.0, 0.36, 0.08)), (60, (1.0, 0.62, 0.26), 9000, (1.0, 0.62, 0.28))):
        e.inputs[0].default_value = (*colour, 1); e.inputs[1].default_value = power; lamp.energy = light_; lamp.color = tint; row.append(over(shoot(s, f'bulb-{power}'), shade))
    write_png(OUT + '/dp-bulb.png', np.concatenate(row, 1))


# ------------------------------------------------------------------ a dot that is turned over, and a tube of gas
def glow(name, power=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (power, power, power, 1); nt.links.new(e.outputs[0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0].inputs[0]); return m


def make_flip():
    """One dot of a board of discs that a magnet turns over, in nine steps from its black side to its painted one. Two pictures in one: in red the light on the paint,
    which is any colour, in green all else (the board, the black side, the thin edge)."""
    U, N = 10.0, 9; row = []
    for i in range(N):
        s = clear(); camera(s, U, U, 6); board = material('board', (0.012, 0.012, 0.013), 0.55, spec=0.4); black = material('dark side', (0.020, 0.020, 0.021), 0.42, spec=0.45); paint = material('paint', (0.80, 0.80, 0.80), 0.55, spec=0.25)
        add(s, 'back', sheet(60, 60), board, (0, 0, -3.4), smooth=False); wall = [(U, U, 0.6, -3.4), (U, U, 0.6, -0.4), (U - 0.35, U - 0.35, 0.6, -0.1), (U - 0.9, U - 0.9, 4.0, -0.1), (U - 1.1, U - 1.1, 4.1, -0.5), (U - 1.1, U - 1.1, 4.1, -3.4)]; add(s, 'cell', loft(wall, False), board)
        # the disc: round, with two corners cut away where the magnet's posts stand; it turns on the other diagonal
        R, T = 4.15, 0.34; pts = [(R * math.cos(a), R * math.sin(a)) for a in (2 * math.pi * k / 72 for k in range(72)) if abs(abs(math.sin(a - math.pi / 4)) - 1) > 0.045 or True]; cut = lambda x, y: (x, y) if abs(-x + y) / math.sqrt(2) < 3.45 else tuple(c * 3.45 / (abs(-x + y) / math.sqrt(2)) for c in (x, y)); pts = [cut(*q) for q in pts]
        for z, m, name in ((T / 2, paint, 'face'), (-T / 2, black, 'side')):
            bm = bmesh.new(); vs = [bm.verts.new((x, y, z)) for x, y in pts]; bm.faces.new(vs if z > 0 else vs[::-1]); o = add(s, name, bm, m, smooth=False)
            o.rotation_mode = 'AXIS_ANGLE'; o.rotation_axis_angle = (math.pi * (1 - i / (N - 1)) + (0.10 if 0 < i < N - 1 else 0), math.sqrt(0.5), math.sqrt(0.5), 0)
        bm = bmesh.new(); ring_ = [[bm.verts.new((x, y, z)) for x, y in pts] for z in (-T / 2, T / 2)]
        for k in range(len(pts)): j = (k + 1) % len(pts); bm.faces.new((ring_[0][k], ring_[0][j], ring_[1][j], ring_[1][k]))
        o = add(s, 'rim', bm, black); o.rotation_mode = 'AXIS_ANGLE'; o.rotation_axis_angle = (math.pi * (1 - i / (N - 1)) + (0.10 if 0 < i < N - 1 else 0), math.sqrt(0.5), math.sqrt(0.5), 0)
        for k in (-1, 1): add(s, 'post', lathe(bend([(0.62, -3.4, 0, 0), (0.62, -0.2, 0, 0.2), (0.05, -0.2, 0, 0)]), 32), material('iron', (0.30, 0.29, 0.28), 0.4, 1.0), (-k * 3.9, k * 3.9, 0))
        img = shoot(s, f'flip-{i}')[..., :3].mean(-1)
        for q in s.objects:
            if q.type == 'MESH': q.data.materials[0] = glow('on') if q.name.startswith('face') else glow('off', 0.0)
        m = np.clip(shoot(s, f'flip-mask-{i}', denoise=False)[..., :3].mean(-1), 0, 1); l = tone(img); row.append(np.stack([l * m, l * (1 - m), np.zeros_like(l)], -1))
    write_png(OUT + '/dp-flip.png', np.concatenate(row, 1))


def make_neon():
    """A tube of gas that glows as far up as the current is strong: clear glass with a round end, a wire down its middle and a collar at its foot, lying in a black trough. Its middle is drawn out to any length."""
    w, h = 32, 128; s = clear(); camera(s, w, h, 4); s.cycles.max_bounces = 14; R = 8.2; y0, y1 = -h / 2 + 11, h / 2 - 9
    board = material('trough', (0.010, 0.010, 0.012), 0.5, spec=0.4); add(s, 'trough', loft([(w - 5, h - 3, 12, -9), (w - 5, h - 3, 12, -0.6), (w - 3.6, h - 1.6, 12.6, 0)], False), board); add(s, 'floor', loft([(w - 4.4, h - 2.4, 12.2, -9.4), (w - 4.4, h - 2.4, 12.2, -8.6)]), board)
    def along(o, at=(0, 0, 0)): o.rotation_euler[0] = -math.pi / 2; o.location = at; return o
    glass = bpy.data.materials.new('envelope'); glass.use_nodes = True; b = glass.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (1, 1, 1, 1); b.inputs['Roughness'].default_value = 0.0; b.inputs['IOR'].default_value = 1.16; b.inputs['Transmission Weight'].default_value = 1
    dome = [(R * math.cos(a), y1 - R + R * math.sin(a), 0) for a in (math.radians(6 * i) for i in range(15))] + [(0.05, y1, 0)]; along(add(s, 'envelope', lathe([(0.05, y0, 0), (R - 1, y0, 0), (R, y0 + 1, 0)] + dome, 96), glass), (0, 0, -0.5))
    steel = material('steel', (0.55, 0.54, 0.52), 0.28, 1.0); along(add(s, 'collar', lathe([(0.05, y0 + 2, 0), (5.6, y0 + 2, 0), (5.9, y0 + 2.6, 0), (5.9, y0 + 9, 0), (5.4, y0 + 9.6, 0), (0.6, y0 + 9.6, 0)], 72), steel), (0, 0, -0.5)); along(add(s, 'wire', lathe([(0.75, y0 + 4, 0), (0.75, y1 - 5, 0), (0.05, y1 - 4.4, 0)], 24), material('wire', (0.10, 0.095, 0.09), 0.45, 1.0)), (0, 0, -0.5))
    along(add(s, 'foot', lathe([(R + 1.6, y0 - 6, 0), (R + 1.6, y0 + 0.4, 0), (R + 1.1, y0 + 1, 0), (R - 0.4, y0 + 1, 0)], 72), material('ceramic', (0.55, 0.53, 0.50), 0.55)), (0, 0, -0.5))
    img = shoot(s, 'neon'); write_png(OUT + '/dp-neon.png', over(img, np.zeros(img.shape[:2])))


def make_nozzle():
    """What a beam comes out of: a short turned barrel that lies on the board and points to the right, ribbed so that it stays cool, with a lens in its end."""
    w, h = 26, 14; s = clear(); camera(s, w, h, 8); s.cycles.max_bounces = 10
    p = plate_under(s, 300); p.location = (0, 0, -4.6); steel = material('barrel', (0.40, 0.41, 0.42), 0.26, 1.0); black = material('hood', (0.035, 0.035, 0.037), 0.42, 0.7); ribs = [(0.05, -10.5, 0, 0), (3.4, -10.5, 0, 0.5)]
    for i in range(5): z = -9 + 2 * i; ribs += [(4.4, z, 0, 0.25), (4.4, z + 1.1, 0, 0.25), (3.5, z + 1.1, 0, 0.15), (3.5, z + 2, 0, 0.15)]
    def along(o): o.rotation_euler[1] = math.pi / 2; return o
    body = along(add(s, 'barrel', lathe(bend(ribs + [(3.9, 1, 0, 0.3), (3.9, 6.2, 0, 0.4), (0.05, 6.2, 0, 0)]), 96), steel)); hood = along(add(s, 'hood', lathe(bend([(3.0, 6, 0, 0), (3.0, 9.4, 0, 0.4), (1.9, 9.4, 0, 0.2), (1.9, 6.4, 0, 0), (0.05, 6.4, 0, 0)]), 96), black))
    shade = shade_of(s, p, [body, hood], 'nozzle'); write_png(OUT + '/dp-nozzle.png', over(shoot(s, 'nozzle'), 0.8 * shade))


def make_rail():
    """What holds a sheet by its front corner: a milled block with a slit, and the screw that shuts it."""
    w, h = 16, 18; s = clear(); camera(s, w, h, 8); p = plate_under(s, 300); alu = material('block', (0.16, 0.165, 0.17), 0.36, 1.0); steel = material('screw', (0.62, 0.62, 0.63), 0.24, 1.0); dark = material('slit', (0.01, 0.01, 0.01), 0.6)
    block = add(s, 'block', loft([(10.6, 12.6, 1.0, 0), (10.6, 12.6, 1.0, 3.4), (9.8, 11.8, 0.7, 3.9)]), alu, smooth=False); slit = add(s, 'slit', loft([(2.2, 5.0, 0.2, 3.6), (2.2, 5.0, 0.2, 3.96)]), dark, (0, 3.6, 0), smooth=False)
    screw = add(s, 'screw', lathe(bend([(2.5, 3.8, 0, 0), (2.5, 4.9, 0, 0.4), (0.05, 5.0, 0, 0)]), 64), steel, (0, -2.4, 0)); cross = [add(s, 'cross', loft([(a, b, 0.1, 4.9), (a, b, 0.1, 5.06)]), dark, (0, -2.4, 0), smooth=False) for a, b in ((2.9, 0.55), (0.55, 2.9))]
    shade = shade_of(s, p, [block, slit, screw] + cross, 'rail'); write_png(OUT + '/dp-rail.png', over(shoot(s, 'rail'), shade))


def make_cast():
    """Glass that was poured on an iron table: slow waves, and a few seeds."""
    write_tile('cast', lambda n: noise(n, n, 7, 7) + 0.42 * noise(n, n, 17, 17) - 0.7 * np.clip(noise(n, n, 34, 34) - 2.1, 0, 1), (64, 64), 4, 0.9, 0.16, 0.24)


def make_press():
    """Pressed card: fibres every way, rolled flat."""
    write_tile('press', lambda n: noise(n, n, 60, 11) + noise(n, n, 11, 60) + 0.8 * noise(n, n, 90, 90), (64, 64), 4, 0.22, 0.75, 0.16)


def make_bead():
    """A china bead that a wire goes into: glazed, with a brass screw in its middle."""
    s = clear(); camera(s, 16, 16, 12); p = plate_under(s, 300); china = material('china', (0.74, 0.71, 0.64), 0.12, spec=0.6, coat=0.4); brass = material('brass', (0.72, 0.52, 0.24), 0.26, 1.0); dark = material('slit', (0.01, 0.01, 0.01), 0.6)
    bead = add(s, 'bead', lathe(bend([(6.0, 0, 0, 0), (6.0, 1.6, 0, 1.2), (4.9, 3.6, 0, 1.0), (3.3, 3.7, 0, 0.3), (3.1, 2.4, 0, 0.2), (0.05, 2.4, 0, 0)]), 96), china); head = add(s, 'head', lathe(bend([(2.3, 2.3, 0, 0), (2.3, 3.3, 0, 0.4), (0.05, 3.5, 0, 0)]), 64), brass)
    cut = add(s, 'cut', loft([(5.0, 0.6, 0.1, 3.3), (5.0, 0.6, 0.1, 3.56)]), dark, smooth=False); cut.rotation_euler[2] = 0.6; cut.scale[0] = 0.86; shade = shade_of(s, p, [bead, head, cut], 'bead'); write_png(OUT + '/dp-bead.png', over(shoot(s, 'bead'), shade))


def make_pane():
    """A sheet of half-silvered glass from its edge, standing in a steel foot with a screw in it: its middle is drawn out to any height."""
    w, h = 24, 96; s = clear(); camera(s, w, h, 8); p = plate_under(s, 300); p.location = (0, 0, -6); steel = material('foot', (0.42, 0.43, 0.44), 0.24, 1.0); dark = material('slit', (0.01, 0.01, 0.01), 0.6); silver = material('silver', (0.82, 0.90, 0.90), 0.07, 1.0); edge = material('edge', (0.30, 0.52, 0.48), 0.10, spec=0.9, coat=0.6)
    body = add(s, 'body', loft([(2.0, h - 8, 0.3, -2), (2.0, h - 8, 0.3, 1.6), (1.3, h - 8.7, 0.2, 2.1)]), silver, (0.4, 1, 0), smooth=False); side = add(s, 'side', loft([(1.0, h - 8, 0.2, -2), (1.0, h - 8, 0.2, 1.5), (0.6, h - 8.4, 0.1, 1.8)]), edge, (-1.1, 1, 0), smooth=False)
    foot = add(s, 'foot', loft([(15, 9, 1.4, -5), (15, 9, 1.4, 3.6), (14, 8, 1.0, 4.4)]), steel, (0, -h / 2 + 8, 0), smooth=False); screws = [add(s, 'screw', lathe(bend([(1.7, 4.3, 0, 0), (1.7, 5.0, 0, 0.3), (0.05, 5.2, 0, 0)]), 48), material('head', (0.7, 0.7, 0.7), 0.2, 1.0), (x, -h / 2 + 8, 0)) for x in (-4.9, 4.9)]
    objs = [body, side, foot] + screws; shade = shade_of(s, p, objs, 'pane'); write_png(OUT + '/dp-pane.png', over(shoot(s, 'pane'), 0.7 * shade))


# ------------------------------------------------------------------ what is of any colour
def relief(name, make, size, px, foot=0, floor=None, gain=1.0):
    """A thing in one grey, as what its shape does to the light: white and black to lay over any colour (its own flat top: nothing), and its shade on what it stands on.
    MAKE(scene, material) gives its objects. FLOOR: it is a hole, and there is no shade. FOOT: a tint for its sides, so that they stay darker than the top."""
    s = clear(); camera(s, size, size, px); m = material('grey', (0.34, 0.34, 0.34), 0.40, spec=0.5); objs = make(s, m)
    shade = np.zeros((round(size * px),) * 2)
    if floor is None: p = plate_under(s, 700, [(0, 0, size - 26, size - 26, 4)]); shade = shade_of(s, p, objs, name)
    img = shoot(s, name); n = img.shape[0]; k = np.clip(img[..., 3], 0, 1); l = img[..., :3].mean(-1) / np.maximum(k, 1e-4); flat = l[n // 2 - 14:n // 2 + 14, n // 2 - 14:n // 2 + 14].mean(); a = tone(l) / tone(flat)
    dark = np.clip(1 - a, 0, 1); lite = np.clip((a - 1) * tone(flat) / (1 - tone(flat)) * 1.25, 0, 1); on = np.where(a < 1, dark, lite) * gain; on = np.where(on < 0.012, 0, on); c = (a >= 1) * 1.0
    alpha = on * k + shade * (1 - k); c = np.where(k > 0.02, c, 0); return np.concatenate([np.repeat(c[..., None], 3, -1), np.clip(alpha, 0, 1)[..., None]], -1)


def make_edge():
    """A sheet of steel with its edge folded down, standing on whatever is behind it: 24 units of corner."""
    def panel(s, m):
        q = 96; return [crisp(add(s, 'panel', loft([(q, q, 7, 0), (q, q, 7, 5.6), (q - 0.35, q - 0.35, 6.9, 6.5), (q - 1.2, q - 1.2, 6.5, 7.3), (q - 2.4, q - 2.4, 6, 7.75), (q - 4, q - 4, 5.4, 7.9)]), m), 50)]
    write_png(OUT + '/dp-edge.png', relief('edge', panel, 112, 3))


def make_well():
    """Where a sheet is let into another: the cut's own edge catches the light below and to the right, and its shade falls in from the left."""
    def cut(s, m):
        q = 96; return [add(s, 'round', loft([(q, q, 5, 0), (q - 0.7, q - 0.7, 4.8, -0.25), (q - 1.3, q - 1.3, 4.6, -1.0), (q - 1.5, q - 1.5, 4.5, -4.0)], False), m), add(s, 'floor', sheet(q, q), m, (0, 0, -4.0), smooth=False)]
    write_png(OUT + '/dp-well.png', relief('well', cut, 112, 3, floor=1))


def key_top(w, r, h, sink=0.55):
    """A moulded cap: straight sides, a round shoulder, and a top that is hollow as a dish."""
    prof = [(w, w, r, 0), (w - 0.5, w - 0.5, r - 0.1, h - 2.3), (w - 0.9, w - 0.9, r - 0.2, h - 1.3), (w - 1.9, w - 1.9, r - 0.5, h - 0.45), (w - 3.4, w - 3.4, r - 0.9, h - 0.05), (w - 4.8, w - 4.8, r - 1.2, h)]
    return prof + [(w - 4.8 - d, w - 4.8 - d, max(1.2, r - 1.2 - d * 0.35), h - sink * (1 - (1 - min(1, d / 14)) ** 2)) for d in (2, 5, 9, 14)]


def make_cap():
    """A key of any size and colour, up, and pressed in: two pictures, one over the other. Its corner is 16 units."""
    rows = []
    for h in (6.2, 2.3):
        def key(s, m, h=h):
            q = 56; return [add(s, 'key', loft(key_top(q, 5.4, h)), m)]
        rows.append(relief('cap', key, 72, 4))
    write_png(OUT + '/dp-cap.png', rows[0]); write_png(OUT + '/dp-capin.png', rows[1])


def make_paint():
    """Sprayed enamel on steel: the skin of an orange, very shallow, and still a little gloss."""
    write_tile('paint', lambda n: noise(n, n, 26, 26) + 0.3 * noise(n, n, 70, 70), (64, 64), 4, 0.10, 0.30, 0.0085)


def make_moulded():
    write_tile('moulded', lambda n: noise(n, n, 60, 60) + 0.8 * noise(n, n, 110, 110), (64, 64), 4, 0.20, 0.46, 0.024)


def make_hammered():
    """Hammer finish: an enamel that drew itself into small shallow pools as it dried, each with a bright rim."""
    def pools(n):
        k = 15; rng = np.random.default_rng(7); at = (np.stack(np.meshgrid(np.arange(k), np.arange(k)), -1).reshape(-1, 2) + 0.5 + rng.uniform(-0.42, 0.42, (k * k, 2))) * n / k
        y, x = np.mgrid[0:n, 0:n]; one = np.full((n, n), 1e9); two = one.copy()
        for px, py in at:
            dx = np.abs(x - px); dy = np.abs(y - py); d = np.hypot(np.minimum(dx, n - dx), np.minimum(dy, n - dy)); two = np.minimum(two, np.maximum(one, d)); one = np.minimum(one, d)
        rim = np.clip((two - one) / (n / k * 0.55), 0, 1); return -(rim * rim * (3 - 2 * rim)) + 0.05 * noise(n, n, 30, 30)
    write_tile('hammered', pools, (64, 64), 4, 0.42, 0.30, 0.030)


def write_tile(name, height, size, px, depth, rough, contrast):
    n = 512; a = height(n); a = a / a.std() * 0.15 + 0.5; tile('dp-' + name, a, size, px, depth, rough, contrast)


def make_walnut():
    """Oiled walnut: long figure that wanders, a darker heart, and open pores that lie along it."""
    w, h = 1024, 512; y = np.arange(h)[:, None] / h; q = 2 * np.pi * (y + 0.022 * noise(w, h, 1.3, 2.2) + 0.0035 * noise(w, h, 3, 9))
    saw = lambda k, p, s: ((k * q / (2 * np.pi) + p * np.sin(q) + 0.13 * np.sin(3 * q + 1)) % 1) ** s      # (a year's ring: pale at first, dark at its end, and then the next)
    fine = noise(w, h, 2.2, 120); pores = np.clip(noise(w, h, 22, 230) - 1.5, 0, 1.2) / 1.2; broad = noise(w, h, 1.2, 3)
    colour = 0.44 - 0.13 * saw(7, 1.1, 2.4) - 0.045 * saw(23, 0.7, 1.6) + 0.018 * fine + 0.034 * broad - 0.17 * pores * (0.4 + 0.6 * saw(7, 1.1, 1)); height = 0.5 + 0.02 * fine - 0.4 * pores
    tile('dp-walnut', height, (384, 192), 1024 / 384, 0.30, 0.36, 0.085, np.clip(colour, 0.05, 1), coat=0.25)


DP = dict(tube=make_tube, scope=make_scope, window=make_window, lens=make_lens, glass=make_glass, bulb=make_bulb, edge=make_edge, well=make_well, cap=make_cap, paint=make_paint, moulded=make_moulded, walnut=make_walnut, hammered=make_hammered, flip=make_flip, nozzle=make_nozzle, rail=make_rail, cast=make_cast, press=make_press, bead=make_bead, pane=make_pane, neon=make_neon)
for k in WANT or DP: DP[k]()
