"""The six classics' own parts, on the bench of parts.py (its light, camera and materials): what is pressed.

  zsh tools/blender/classics.sh OUT [part ...]      parts: pad tile button key sharp rocker wheel bar chip paddle press peg dome   (none: all of them)

Each is one picture of two rows, dyed black above and white, and of two columns (the wheel: nine), as it stands and as it is pressed, so the
page can make it any colour (ui/kit/parts.js, dye). Its shade on the panel is in it. Sizes are the panel's units.
"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(HERE, 'parts.py')).read().split('\nALL = dict(')[0], 'parts.py', 'exec'))


def states(name, w, h, build, moves, hole=None, dark=None, res=12):
    """BUILD(dye material) gives the parts that move and those that stay; MOVES are what is done to the first of them."""
    s = clear(); camera(s, w, h, res); p = plate_under(s, 400, [hole] if hole else []); m, c = tinted('dye', *(dark or (0.36, 0.12)))
    go, stay = build(s, m); shades, rows = [], []
    for i, mv in enumerate(moves): mv(go); shades.append(shade_of(s, p, go + stay, f'{name}-{i}'))
    for v in (0.006, 1.0):
        c(v); row = []
        for i, (mv, sh) in enumerate(zip(moves, shades)): mv(go); row.append(over(shoot(s, f'{name}-{v}-{i}'), sh))
        rows.append(np.concatenate(row, 1))
    write_png(OUT + f'/cl-{name}.png', np.concatenate(rows, 0))


def sink(z):
    def mv(objs):
        for o in objs: o.location.z = z
    return mv


def tip(deg, z=0.0):
    def mv(objs):
        for o in objs: o.rotation_euler = (math.radians(deg), 0, 0); o.location.z = z
    return mv


def well(s, w, h, r, deep=6):
    """The dark round a part that stands in a hole, and the hole's own bent edge."""
    dark = material('dark', (0.010, 0.010, 0.012), 0.7, spec=0.2)
    return [add(s, 'well', loft([(w + 0.02, h + 0.02, r, -0.05), (w + 0.02, h + 0.02, r, -deep)]), dark, smooth=False)]


def scooped(w, h, r, z, dish, n=28):
    """A cap W by H, hollowed from top to bottom for a finger: its middle DISH lower than its two ends."""
    low = lambda y: dish * (1 - min(1, abs(2 * y / (h - 2))) ** 2)
    bm = loft([(w, h, r, 0.0), (w, h, r, z - 1.5), (w - 0.35, h - 0.35, r - 0.1, z - 0.7), (w - 1.1, h - 1.1, r - 0.4, z - 0.15)], False)
    rings = [[bm.verts.new((x, y, z)) for x, y in outline(w - 2.0 - (w - 2.1) * i / n, h - 2.0 - (h - 2.1) * i / n, max(0.02, (r - 0.6) * (1 - i / n)))] for i in range(n + 1)]
    bm.verts.ensure_lookup_table(); last = list(bm.verts)[3 * len(rings[0]):4 * len(rings[0])]
    for a, b in zip([last] + rings, rings):
        for i in range(len(a)): bm.faces.new((a[i], a[(i + 1) % len(a)], b[(i + 1) % len(a)], b[i]))
    bm.faces.new(rings[-1])
    for v in bm.verts:
        if v.co.z > 0.5: v.co.z -= low(v.co.y) * min(1, (v.co.z - 0.5) / (z - 2.0))
    return bm


def make_pad():
    """A step's button, 21 by 32: a tall one with a shallow hollow, standing in its hole."""
    b = lambda s, m: ([add(s, 'cap', scooped(21, 32, 1.7, 6.6, 1.5), m)], well(s, 22.2, 33.2, 2.1))
    states('pad', 34, 46, b, [sink(0), sink(-3.6)], (0, 0, 22.2, 33.2, 2.1), (0.42, 0.10))


def make_tile():
    """A wide low key, 46 by 30, its top falling a little toward the hand, standing in a dark slot."""
    def b(s, m):
        bm = loft([(46, 30, 1.2, -4), (46, 30, 1.2, 3.6), (45.6, 29.6, 1.1, 4.3), (44.6, 28.6, 0.9, 4.7)])
        for v in bm.verts:
            if v.co.z > 3: v.co.z += 0.055 * v.co.y - 0.5 * (1 - (v.co.y / 15) ** 2)
        return [add(s, 'cap', bm, m)], well(s, 47.4, 31.4, 1.6)
    states('tile', 58, 42, b, [sink(0), sink(-2.6)], (0, 0, 47.4, 31.4, 1.6), (0.46, 0.06))


def make_button():
    """A small round one, 13 across, in a metal ring."""
    def b(s, m):
        ring_ = add(s, 'ring', lathe(bend([(8.0, 0, 0, 0), (8.0, 1.0, 0, 0.4), (7.3, 1.6, 0, 0.3), (6.9, 1.2, 0, 0), (6.9, -3, 0, 0)]), 160, lid=False), nickel(0.28))
        cap = add(s, 'cap', lathe(bend([(6.5, -2, 0, 0), (6.5, 4.0, 0, 0.9), (5.2, 4.9, 0, 0.8), (2.5, 4.6, 0, 1.5), (0.05, 4.5, 0, 0)]), 160), m)
        return [cap], [ring_] + well(s, 13.8, 13.8, 6.89)
    states('button', 24, 24, b, [sink(0), sink(-2.6)], (0, 0, 13.8, 13.8, 6.89), (0.38, 0.12))


def make_key():
    """A white key, 22 by 118, its front edge rounded over. Pressed it dips at the front."""
    def b(s, m):
        k = add(s, 'key', loft([(21.2, 117, 1.1, -7), (21.2, 117, 1.1, 1.2), (20.8, 116.6, 1.0, 1.8), (20.0, 115.8, 0.9, 2.0)]), m)
        return [k], well(s, 22, 118, 0.3, 9)
    states('key', 22, 118, b, [tip(0), tip(2.2, -1.4)], (0, 0, 22, 118, 0.2), (0.22, 0.45), 8)


def make_sharp():
    """A black key, 13 by 74, sloped at its front."""
    def b(s, m):
        bm = loft([(12.6, 73, 1.0, -2), (12.2, 72.6, 0.9, 2), (9.6, 68.0, 1.2, 9.2), (8.8, 67.2, 1.0, 9.8)]); return [add(s, 'key', bm, m)], []
    states('sharp', 25, 88, b, [tip(0), tip(2.6, -3.6)], None, (0.30, 0.30), 8)


def make_rocker():
    """A rocker, 13 by 24, thrown down and up in a black frame."""
    def b(s, m):
        bm = bmesh.new(); n = 24; pts = [(-11.2 + 22.4 * i / n) for i in range(n + 1)]; prof = [(y, 2.6 + 2.2 * (abs(y) / 11.2) ** 1.6) for y in pts]
        L = [bm.verts.new((-6, y, z)) for y, z in prof]; R = [bm.verts.new((6, y, z)) for y, z in prof]; l = [bm.verts.new((-6, y, -4)) for y, _ in prof]; r = [bm.verts.new((6, y, -4)) for y, _ in prof]
        for i in range(n): bm.faces.new((L[i], R[i], R[i + 1], L[i + 1])); bm.faces.new((l[i], L[i], L[i + 1], l[i + 1])); bm.faces.new((R[i], r[i], r[i + 1], R[i + 1]))
        bm.faces.new((l[0], r[0], R[0], L[0])); bm.faces.new((L[n], R[n], r[n], l[n])); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > 0.8], offset=0.45, segments=3, affect='EDGES')
        black = material('frame', (0.014, 0.014, 0.016), 0.36, coat=0.15)
        f = add(s, 'frame', sheet(16, 27.4, [(0, 0, 12.8, 23.6, 0.5)]), black, (0, 0, 1.5), smooth=False); e = add(s, 'rim', loft([(16.4, 27.8, 1.1, 0), (16.4, 27.8, 1.1, 1.2), (16, 27.4, 0.9, 1.5)], False), black)
        return [add(s, 'rocker', bm, m, smooth=False)], [f, e] + well(s, 12.8, 23.6, 0.5)
    states('rocker', 26, 38, b, [tip(11), tip(-11)], (0, 0, 12.8, 23.6, 0.5), (0.34, 0.15))


def make_wheel():
    """A ribbed wheel on its side, 16 across, showing through a slot 19 by 88; a deep notch says where it is. Nine places."""
    def b(s, m):
        R, n = 50.0, 360; bm = bmesh.new(); rings = []
        for x, d in ((-8, -1.4), (-7.2, -0.2), (-6.4, 0), (6.4, 0), (7.2, -0.2), (8, -1.4)):
            row = []
            for i in range(n):
                a = 360.0 * i / n; rib = -0.75 * (0.5 - 0.5 * math.cos(math.radians(a * 45))) if abs(x) < 7 else 0; cut = -2.6 * max(0, 1 - (min(a, 360 - a) / 2.6) ** 4)
                q = R + d + (cut if cut < 0 else rib); row.append(bm.verts.new((x, q * math.sin(math.radians(a)), q * math.cos(math.radians(a)))))
            rings.append(row)
        for a, c in zip(rings, rings[1:]):
            for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], c[(i + 1) % n], c[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); w = add(s, 'wheel', bm, m, (0, 0, -40)); black = material('frame', (0.014, 0.014, 0.016), 0.4)
        f = add(s, 'frame', loft([(23.4, 92.4, 2.2, 0), (23.4, 92.4, 2.2, 0.8), (22.8, 91.8, 2.0, 1.2)], False), black)
        g = add(s, 'lip', sheet(22.8, 91.8, [(0, 0, 19, 88, 1.0)]), black, (0, 0, 1.2), smooth=False); return [w], [f, g] + well(s, 19, 88, 1.0, 30)
    def turn(deg):
        def mv(objs):
            for o in objs: o.rotation_euler = (math.radians(-deg), 0, 0)
        return mv
    states('wheel', 32, 102, b, [turn(-44 + 11 * i) for i in range(9)], (0, 0, 19, 88, 1.0), (0.45, 0.10), 8)


def make_bar():
    """The foot of a long wooden bar, 20 by 84: square shouldered, dished for a finger, its front edge rounded. Pressed it dips."""
    def b(s, m):
        k = add(s, 'foot', loft([(19, 83, 2.4, -6), (19, 83, 2.4, 4.0), (18.4, 82.4, 2.3, 5.4), (17, 81, 2.0, 6.0), (13, 74, 3.2, 5.2), (8, 62, 3.0, 4.4), (3, 40, 1.4, 4.1)]), m); return [k], []
    states('bar', 20, 84, b, [tip(0), tip(3.4, -3)], None, (0.34, 0.3), 8)


def make_chip():
    """A chip of sixteen legs, 50 by 20, in its socket."""
    def b(s, m):
        bm = loft([(50, 19, 0.5, 2.4), (50.6, 20, 0.6, 4.2), (50, 19, 0.6, 6.6)]); o = [add(s, 'body', bm, m)]
        dent = add(s, 'dent', lathe(bend([(2.6, 6.3, 0, 0), (2.6, 6.7, 0, 0.1), (2.0, 6.72, 0, 0), (0.05, 6.62, 0, 0)]), 48), material('dent', (0.02, 0.02, 0.02), 0.6), (-22.5, 0, 0)); o.append(dent)
        for i in range(8):
            for side in (-1, 1): o.append(add(s, 'leg', loft([(2.0, 1.2, 0.2, -5), (2.0, 1.2, 0.2, 2.6), (3.0, 2.6, 0.3, 3.4), (3.0, 2.6, 0.3, 4.3)]), nickel(0.22), (-21 + 6 * i, side * 11.2, 0)))
        base = [add(s, 'socket', loft([(56, 28, 1.6, 0), (56, 28, 1.6, 1.9), (55.2, 27.2, 1.4, 2.4)]), material('socket', (0.028, 0.03, 0.034), 0.5))]
        for i in range(8):
            for side in (-1, 1): base.append(add(s, 'hole', loft([(2.8, 2.2, 0.5, 2.36), (2.8, 2.2, 0.5, 2.46)]), material('brass', (0.55, 0.40, 0.16), 0.35, 1.0), (-21 + 6 * i, side * 11.2, 0)))
        return o, base
    states('chip', 76, 50, b, [lambda objs: None], None, (0.42, 0.12))


def make_paddle():
    """A big lever, 18 wide and 30 long, thrown down and up out of a nickel plate. It leans over its own shadow."""
    def b(s, m):
        lever = add(s, 'lever', loft([(8, 6.6, 2.2, 0), (9, 6.8, 2.4, 6), (14, 7.6, 2.8, 13), (18, 8.6, 3.2, 21), (18.6, 9, 3.4, 27), (17.6, 8.2, 3.2, 29.6), (15, 6, 2.6, 30.6)]), m, (0, 0, 1.5))
        plate_ = add(s, 'base', loft([(23, 40, 0.7, 0), (23, 40, 0.7, 1.3), (22.2, 39.2, 0.3, 1.9)], False), nickel(0.34)); top = add(s, 'face', sheet(22.2, 39.2, [(0, 0, 11.5, 22, 3.5)]), nickel(0.34), (0, 0, 1.9), smooth=False)
        screws = [add(s, 'head', lathe(bend([(2.1, 1.9, 0, 0), (2.1, 2.5, 0, 0.3), (0.05, 2.7, 0, 0)]), 64), nickel(0.2), (0, y, 0)) for y in (-15.4, 15.4)]
        return [lever], [plate_, top] + screws + well(s, 11.5, 22, 3.5, 8)
    def lean(deg):
        def mv(objs):
            for o in objs: o.rotation_euler = (math.radians(deg), 0, 0)
        return mv
    states('paddle', 40, 66, b, [lean(40), lean(-40)], (0, 0, 11.5, 22, 3.5), (0.34, 0.25))


def make_press():
    """A deep square button, 26 across, that stays where it is pushed: standing 9 high, or almost level with its collar."""
    def b(s, m):
        bm = loft([(26, 26, 4.6, -12), (26, 26, 4.6, 0), (25.6, 25.6, 4.5, 7.6), (24.6, 24.6, 4.2, 8.8), (22.8, 22.8, 3.8, 9.2), (17, 17, 4.2, 8.7), (10, 10, 4, 8.3), (3, 3, 1.4, 8.1)])
        rim = add(s, 'rim', loft([(33, 33, 7.2, 0), (33, 33, 7.2, 1.6), (32, 32, 6.9, 2.2), (27.6, 27.6, 5.2, 2.0), (27.2, 27.2, 5.1, -4)], False), nickel(0.3)); return [add(s, 'cap', bm, m)], [rim] + well(s, 27.2, 27.2, 5.1, 12)
    states('press', 44, 44, b, [sink(0), sink(-6.6)], (0, 0, 27.2, 27.2, 5.1), (0.36, 0.2))


def make_peg():
    """A peg in its hole, 10 across: low, and a tall one."""
    def one(h): return lathe(bend([(4.0, -3, 0, 0), (4.0, 0.4, 0, 0), (5.0, 1.0, 0, 0.5), (5.0, h - 1.4, 0, 1.6), (2.6, h, 0, 1.6), (0.05, h, 0, 0)]), 128)
    def b(s, m): return [add(s, 'low', one(5.5), m), add(s, 'tall', one(13), m)], []
    def show(i):
        def mv(objs):
            for k, o in enumerate(objs): o.location.z = 0 if k == i else -60; o.hide_render = k != i
        return mv
    states('peg', 28, 28, b, [show(0), show(1)], None, (0.20, 0.5))


def make_dome():
    """A body: a polished half ball, 17 across, on a turned foot. Pressed it sinks to its waist."""
    def b(s, m):
        ball = add(s, 'ball', lathe([(8.4, -9, 0), (8.4, 0, 0)] + [(8.4 * math.cos(a), 8.2 * math.sin(a), 0) for a in (math.radians(6 * i) for i in range(1, 15))] + [(0.04, 8.2, 0)], 160), m)
        foot = add(s, 'foot', lathe(bend([(12, 0, 0, 0), (12, 1.0, 0, 0.5), (10.4, 1.9, 0, 0.8), (9.0, 1.4, 0, 0.3), (8.8, -3, 0, 0)]), 160, lid=False), material('foot', (0.72, 0.50, 0.22), 0.26, 1.0)); return [ball], [foot] + well(s, 17.6, 17.6, 8.79)
    states('dome', 32, 32, b, [sink(0), sink(-4.6)], (0, 0, 17.6, 17.6, 8.79), (0.12, 0.6))


CL = dict(pad=make_pad, tile=make_tile, button=make_button, key=make_key, sharp=make_sharp, rocker=make_rocker, wheel=make_wheel, bar=make_bar, chip=make_chip, paddle=make_paddle, press=make_press, peg=make_peg, dome=make_dome)
for k in WANT or CL: CL[k]()
