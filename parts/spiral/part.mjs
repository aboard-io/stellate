// One closed surface, sampled in axial slices. The last turn folds back
// inside itself along the aperture. All finishes share the rim normals.
// Also used verbatim by the generated look. Dimensions here are meters.
/**
 * @param {TableLookSpiralSpec} p
 * @param {boolean} fine
 * @returns {{ v: number[]; groups: [number[], number[], number[]]; area: number }}
 */
export function spiralMesh(p, fine) {
  const { radius, apex, turns, growth, spire, pitch, canal, knobs, relief, flare, slit } = p;
  const length = spire + pitch + canal, tau = Math.PI * 2;
  const around = fine ? 40 : 20, n = fine ? 54 : 27;
  /** @param {number} x */
  const ease = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x));
  /** @param {number} x */
  const bump = x => Math.exp(-x * x);
  /** @type {number[]} */
  const v = [];
  /** @type {[number[], number[], number[]]} */
  const groups = [[], [], []];
  /** @param {number} x @param {number} y @param {number} z */
  function vertex(x, y, z) {
    const c = Math.cos(p.angle), s = Math.sin(p.angle);
    v.push(100 * x, 100 * (y * c - z * s), 100 * (y * s + z * c), 0, 0, 0, 100 * x, 100 * y);
    return v.length / 8 - 1;
  }
  const start = vertex(-length / 2, 0, 0);
  /** @type {number[] | undefined} */
  let previous;
  // More stations at the spire, where the turns get close together.
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1), d = length * t * (.54 + .46 * t), x = d - length / 2;
    const u = (d - spire) / pitch, a = Math.min(1, d / spire);
    const coil = turns * Math.log1p(Math.expm1(growth * tau) * a) / (growth * tau);
    const body = ease((u + .16) / .22);
    const r = (apex + (radius - apex) * a) * (1 - .82 * ease((u - .08) / .99));
    const offset = -.23 * radius * ease((u - .84) / .36);
    const open = ease((u + .09) / .24) * ease((length - d) / canal);
    const wing = flare * Math.sqrt(Math.max(0, 1 - ((u - .39) / .56) ** 2)) *
      (1 - .17 * bump((u - .81) / .06) + .022 * Math.sin(28 * u));
    /** @type {number[]} */
    const row = [];
    /** @param {number} y @param {number} z */
    function put(y, z) { row.push(vertex(x, y, z + offset)); }
    const top = 1.1, end = tau - .12;
    for (let j = 0; j <= around; j++) {
      const angle = top + (end - top) * j / around, f = angle / tau;
      const phase = tau * (coil - f), edge = Math.sin(Math.PI * j / around);
      const boss = bump((u - .015 - .115 * f) / .066) * (.5 + .5 * Math.cos(knobs * angle)) ** 3;
      const seam = (1 - body) * (.12 * Math.sin(phase) + .045 * Math.sin(2 * phase - .7));
      const lines = .011 * Math.cos(86 * u - angle) + .008 * Math.sin(16 * angle + 7 * u);
      const h = r * (1 + edge * (seam + lines)) + relief * boss * edge;
      put(h * Math.sin(angle), h * Math.cos(angle));
    }
    // From the columella, into the throat, out along the polished
    // face, around the rolled edge and down the back of the wing.
    const gap = Math.min(.46 * r, slit), w = wing * open;
    /** @type {Array<[number, number]>} */
    const lip = [
      [-.04 * r, .96 * r], [.02 * r, .83 * r], [.04 * r, .43 * r], [.13 * r, .24 * r],
      [gap, .28 * r], [gap + .09 * r, .58 * r], [gap + .19 * r, .82 * r],
      [.83 * r + .23 * w, .98 * r], [.89 * r + .62 * w, 1.08 * r + .12 * w],
      [.91 * r + .97 * w, 1.12 * r + .32 * w], [.94 * r + w, 1.08 * r + .32 * w],
      [.96 * r + .97 * w, 1.02 * r + .32 * w], [.98 * r + .62 * w, .92 * r + .12 * w],
      [.97 * r + .23 * w, .75 * r]
    ];
    for (let j = 0; j < lip.length; j++) {
      const pair = lip[j] ?? [0, 0];
      const angle = end + (tau + top - end) * (j + 1) / (lip.length + 1);
      put((1 - open) * r * Math.sin(angle) + open * pair[0],
          (1 - open) * r * Math.cos(angle) + open * pair[1]);
    }
    for (let j = 0; j < row.length; j++) {
      const k = (j + 1) % row.length;
      const finish = open > .35 && j >= around && j < around + 11 ?
        (j >= around + 2 && j < around + 6 ? 2 : 1) : 0;
      const rj = row[j] ?? 0, rk = row[k] ?? 0;
      if (!previous) groups[0].push(start, rj, rk);
      else {
        const pj = previous[j] ?? 0, pk = previous[k] ?? 0;
        const grp = groups[finish] ?? groups[0];
        grp.push(pj, rj, rk, pj, rk, pk);
      }
    }
    previous = row;
  }
  const tip = vertex(length / 2, 0, -.23 * radius);
  if (previous) {
    const prev = previous;
    prev.forEach((a, j) => groups[0].push(a, tip, prev[(j + 1) % prev.length] ?? 0));
  }
  let area = 0;
  for (const indices of groups) for (let j = 0; j < indices.length; j += 3) {
    const a = 8 * (indices[j] ?? 0), b = 8 * (indices[j + 1] ?? 0), c = 8 * (indices[j + 2] ?? 0);
    const ux = (v[b] ?? 0) - (v[a] ?? 0), uy = (v[b + 1] ?? 0) - (v[a + 1] ?? 0), uz = (v[b + 2] ?? 0) - (v[a + 2] ?? 0);
    const vx = (v[c] ?? 0) - (v[a] ?? 0), vy = (v[c + 1] ?? 0) - (v[a + 1] ?? 0), vz = (v[c + 2] ?? 0) - (v[a + 2] ?? 0);
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const norm = Math.hypot(nx, ny, nz);
    if (indices === groups[0]) area += norm / 20000;
    for (const k of [a, b, c]) {
      v[k + 3] = (v[k + 3] ?? 0) + nx / norm;
      v[k + 4] = (v[k + 4] ?? 0) + ny / norm;
      v[k + 5] = (v[k + 5] ?? 0) + nz / norm;
    }
  }
  for (let i = 3; i < v.length; i += 8) {
    const norm = Math.hypot(v[i] ?? 0, v[i + 1] ?? 0, v[i + 2] ?? 0);
    for (let j = i; j < i + 3; j++) v[j] = (v[j] ?? 0) / norm;
  }
  return { v, groups, area };
}

/**
 * @param {{ draw: unknown[]; add(of: string, origin: readonly [number, number, number], spec: { spiral: number | TableLookSpiralSpec; group: number }, motion: unknown, color: readonly [number, number, number]): void; weigh(of: string, mass: number): void }} shop
 * @param {TableLookSpiralSpec & { of: string; lip: string; wall: number }} p
 * @param {readonly [number, number, number]} origin
 * @param {unknown} motion
 */
export function spiral(shop, p, origin, motion) {
  const mesh = spiralMesh(p, true);
  /** @type {Array<[number, number, number]>} */
  const points = [];
  for (let i = 0; i < mesh.v.length; i += 8) {
    points.push([
      origin[0] + (mesh.v[i] ?? 0) / 100,
      origin[1] + (mesh.v[i + 1] ?? 0) / 100,
      origin[2] + (mesh.v[i + 2] ?? 0) / 100,
    ]);
  }
  // One material per Room draw call. Split only the index buffer.
  const first = shop.draw.length;
  /** @type {readonly (readonly [number, number, number])[]} */
  const colors = [[.69, .49, .3], [.92, .32, .34], [.42, .082, .09]];
  colors.forEach((color, group) =>
    shop.add(group ? p.lip : p.of, origin, { spiral: group ? first : p, group }, motion, color));
  // External wall plus the internal partitions between successive turns.
  shop.weigh(p.of, (mesh.area + Math.PI * p.radius * p.pitch) * p.wall);
  // Lowest point over a transverse bearing strip. Include the points
  // where each triangle edge meets either side of the strip.
  /** @param {number} x @param {number} half */
  function seat(x, half) {
    let h = Infinity;
    for (const group of mesh.groups) for (let i = 0; i < group.length; i++) {
      const p0 = points[group[i] ?? 0], p1 = points[group[i % 3 === 2 ? i - 2 : i + 1] ?? 0];
      if (!p0 || !p1) continue;
      const [a, y] = p0, [b, v] = p1;
      if (Math.abs(a - x) <= half) h = Math.min(h, y);
      for (const cut of [x - half, x + half])
        if ((a - cut) * (b - cut) < 0) h = Math.min(h, y + (v - y) * (cut - a) / (b - a));
    }
    return h;
  }
  return { points, seat, mouth: [origin[0], origin[1] + p.slit / 2 - p.radius * Math.sin(p.angle), origin[2] + p.radius] };
}
