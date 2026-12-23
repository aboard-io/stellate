"""The series 100's own parts (ui/kit/hundred-panel.js), on the bench of parts.py: its light, its camera, its materials.

  zsh tools/blender/hundred.sh OUT [part ...]      parts: dome bell stage touch hex   (none: all of them)

Drawn from the look of the photographs of one, not copied from any: a domed black knob fluted up its side over a thin skirt, in two
makes; a red plunger over each stage, up, down and lit; a touch plate, copper fingers on an enamelled board, with a strip of glass
across its head that lights; and a small jack in a six-sided nut. What takes a colour is rendered in black over white, so the page
can dye it (ui/kit/parts.js). Sizes are the panel's units.
"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(HERE, 'parts.py')).read().split('\nALL = dict(')[0], 'parts.py', 'exec'))
MODELS.update(dome=(2, 15), bell=(1, 7.5))


def round_top(r, z, h, n=9):
    """The profile of a shallow dome of radius R whose shoulder is at Z, H high."""
    return [(r * math.cos(a), z + h * math.sin(a), 0) for a in (math.radians(90 * i / n) for i in range(1, n))] + [(0.05, z + h, 0)]


def dome(s, dye):
    """The everyday one: twenty-four flutes, a thin skirt, a polished dome."""
    pts = bend([(10, 0.5, 0, 0), (10, 1.3, 0, 0.35), (9.5, 1.75, 0, 0.3), (8.3, 2.0, 0.1, 0.4), (7.75, 2.9, 1, 0.5), (7.35, 9.6, 1, 0), (7.2, 10.6, 0.9, 0.5), (6.7, 11.2, 0.15, 0.4), (6.1, 11.4, 0, 0.2)]) + round_top(6.0, 11.4, 1.9)
    return [add(s, 'body', lathe(pts, 432, flutes(24, 0.62, 1.25)), dye)]


def bell(s, dye):
    """The large one, for a frequency: a broad smooth skirt that sweeps up into a fine-toothed grip."""
    pts = bend([(10, 0.5, 0, 0), (10, 1.2, 0, 0.3), (9.6, 1.6, 0, 0.3), (8.3, 2.1, 0, 1.0), (7.15, 3.2, 0, 0.8), (6.85, 4.2, 0.4, 0.3), (6.7, 4.9, 1, 0.3), (6.45, 8.7, 1, 0), (6.3, 9.4, 0.9, 0.4), (5.95, 9.8, 0.1, 0.3), (5.6, 9.95, 0, 0.2)]) + round_top(5.5, 9.95, 1.7)
    return [add(s, 'body', lathe(pts, 768, flutes(48, 0.36, 1.0)), dye)]


def lit_dye(name, rough, coat):
    """A dyed plastic that can also glow in its own colour: set(value, glow)."""
    m = material(name, (1, 1, 1), rough, coat=coat); b = m.node_tree.nodes['Principled BSDF'].inputs
    def put(v, glow=0.0): b['Base Color'].default_value = (v, v, v, 1); b['Emission Color'].default_value = (v, v, v, 1); b['Emission Strength'].default_value = glow
    return m, put


def make_stage():
    """A stage's plunger, 10 across and 8 high, through a nut: up, pushed in, and up with the lamp in it lit."""
    s = clear(); camera(s, 30, 30, 12); p = plate_under(s, 400, [(0, 0, 11, 11, 5.49)]); m, put = lit_dye('cap', 0.26, 0.4)
    cap = add(s, 'cap', lathe(bend([(4.9, -8, 0, 0), (4.9, 6.6, 0, 0), (4.6, 7.9, 0, 0.8), (3.4, 8.4, 0, 0.8), (1.4, 8.15, 0, 0.6), (0.05, 8.1, 0, 0)]), 160), m)
    rest = [add(s, 'washer', lathe(bend([(8.6, 0, 0, 0), (8.6, 0.5, 0, 0.2), (8.0, 0.65, 0, 0.1), (5, 0.65, 0, 0)]), 160, lid=False), nickel(0.3)), add(s, 'nut', hexagon(8.0, 0.6, 2.3, 5.35), nickel(0.24), smooth=False),
            add(s, 'hole', lathe([(5.4, 2.0, 0), (5.4, -8, 0)], 96), material('dark', (0.012, 0.012, 0.014), 0.7, spec=0.2))]
    states = [(0.0, 0.0), (-4.6, 0.0), (0.0, 1.0)]; shades, rows = [], []
    for i, (z, _) in enumerate(states): cap.location.z = z; shades.append(shade_of(s, p, [cap] + rest, f'stage-{i}'))
    for v in (0.006, 1.0):
        row = []
        for i, (z, glow) in enumerate(states): cap.location.z = z; put(v, glow); row.append(over(shoot(s, f'stage-{v}-{i}'), shades[i]))
        rows.append(np.concatenate(row, 1))
    write_png(OUT + '/hundred-stage.png', np.concatenate(rows, 0))


def make_touch():
    """A plate to be touched, 42 by 290: a board under enamel (dyed), two combs of copper whose fingers lie between each other's, and
    over them a strip of ribbed glass. At rest, and with the glass lit: its light falls on the copper, as it would."""
    W, H = 42, 290; s = clear(); camera(s, W, H, 5)
    m, c = tinted('enamel', 0.24, 0.5); black = material('frame', (0.016, 0.016, 0.018), 0.4, coat=0.2)
    copper = material('copper', (0.90, 0.47, 0.27), 0.27, 1.0, 0.55, 'x')
    glass = material('glass', (0.32, 0.12, 0.02), 0.18, coat=0.6); g = glass.node_tree.nodes['Principled BSDF'].inputs
    add(s, 'frame', sheet(W, H), black, (0, 0, 0), smooth=False)
    add(s, 'board', loft([(W - 1.6, H - 1.6, 1.4, 0), (W - 1.6, H - 1.6, 1.4, 1.5), (W - 2.2, H - 2.2, 1.2, 1.9)]), m, smooth=False)
    def trace(x, y, w, h, r=0.45): add(s, 'trace', loft([(w, h, min(r, w / 2 - 0.01, h / 2 - 0.01), 1.88), (w, h, min(r, w / 2 - 0.01, h / 2 - 0.01), 2.16), (w - 0.3, h - 0.3, min(r, w / 2 - 0.16, h / 2 - 0.16), 2.28)]), copper, (x, y, 0), smooth=False)
    low, high, pitch = -H / 2 + 8, H / 2 - 21, 3.5; n = int((high - low) / pitch)
    for side in (-1, 1): trace(side * 16.2, (low + high) / 2, 2.2, high - low + 2.4, 0.9)
    for i in range(n): trace(-1.0 if i % 2 == 0 else 1.0, low + pitch * (i + 0.5), 30.6, 1.75)
    add(s, 'slot', loft([(35.4, 9.0, 1.8, 1.85), (35.4, 9.0, 1.8, 2.5), (34.6, 8.2, 1.5, 2.8)]), black, (0, H / 2 - 10.5, 0), smooth=False)
    bm = bmesh.new(); xs, ys = 180, 14; rows_ = []
    for j in range(ys + 1):
        y = -3.2 + 6.4 * j / ys; rows_.append([bm.verts.new((-16.2 + 32.4 * i / xs, y, 2.7 + 1.5 * math.sqrt(max(0, 1 - (y / 3.25) ** 2)) + 0.16 * math.cos(2 * math.pi * i / 6))) for i in range(xs + 1)])
    for a, b in zip(rows_, rows_[1:]):
        for i in range(xs): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    add(s, 'bar', bm, glass, (0, H / 2 - 10.5, 0))
    l = bpy.data.lights.new('spill', 'AREA'); l.shape = 'RECTANGLE'; l.size = 34; l.size_y = 4; l.color = (1.0, 0.52, 0.16); o = bpy.data.objects.new('spill', l); o.location = (0, H / 2 - 14, 9); o.rotation_euler = (math.radians(-62), 0, 0); s.collection.objects.link(o)
    rows = []
    for v in (0.0, 1.0):
        c(v); row = []
        for lit in (0, 1):
            g['Emission Color'].default_value = (1.0, 0.44, 0.09, 1); g['Emission Strength'].default_value = 2.6 * lit; l.energy = 9000 * lit; o.hide_render = not lit
            row.append(plain(shoot(s, f'touch-{v}-{lit}'))[..., :3])
        rows.append(np.concatenate(row, 1))
    write_png(OUT + '/hundred-touch.png', np.concatenate(rows, 0))


def make_hex():
    """The small jack: a six-sided nut, a bushing turned smooth, a black hole."""
    s = clear(); camera(s, 24, 24, 12); p = plate_under(s, 300, [(0, 0, 6, 6, 2.99)])
    o = [add(s, 'washer', lathe(bend([(7.3, 0, 0, 0), (7.3, 0.35, 0, 0.12), (6.8, 0.45, 0, 0.1), (4, 0.45, 0, 0)]), 160, lid=False), nickel(0.34)), add(s, 'nut', hexagon(6.9, 0.4, 2.2, 3.9), nickel(0.22), smooth=False)] + tube(s, 4.1, 2.45, 3.3, nickel(0.18), True)
    solid(s, 'jack-hex', o, p, 24)


PARTS = dict(dome=lambda: make_model('dome'), bell=lambda: make_model('bell'), stage=make_stage, touch=make_touch, hex=make_hex)
for k in WANT or PARTS: PARTS[k]()
