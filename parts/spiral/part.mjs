// Real 3D logarithmic helicospiral shell (Raup's coiled shell equations).
// Reusable by any spiral shell, coiled horn, or nautilus resonator.
export function spiral(shop, p, origin, motion, opts = {}) {
  const { turns, growth, radius: aMax, apex: aMin, pitch, wall, of, lip } = p;
  const [ox, oy, oz] = origin;
  const steps = opts.steps ?? 52;
  const thetaMax = 2 * Math.PI * turns;
  const rMax = opts.coilRadius ?? aMax * 0.92;
  const shellCol = opts.shellColour ?? [0.76, 0.69, 0.56];
  const lipCol = opts.lipColour ?? [0.88, 0.48, 0.52];

  const pts = [], radii = [];
  let length = 0, area = 0;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const th = u * thetaMax;
    const s = Math.exp(growth * (th - thetaMax));
    // Spire tapers along -x; final whorl opens forward toward +z at th = thetaMax.
    const a = aMin + (aMax - aMin) * s;
    const R = rMax * s;
    // Rotate phase so the final tangent points toward +z (the microphone).
    const phi = th - thetaMax;
    const x = ox - pitch * (1 - s) + pitch * .38;
    const y = oy + R * Math.cos(phi);
    const z = oz + R * Math.sin(phi);
    pts.push([x, y, z]);
    radii.push(a);
    if (i) {
      const prev = pts[i - 1];
      const ds = Math.hypot(x - prev[0], y - prev[1], z - prev[2]);
      length += ds;
      area += Math.PI * (radii[i - 1] + a) * ds;
    }
  }

  // Main logarithmic coiled body using variable-radius swept tube.
  shop.add(of, [0, 0, 0], {
    line: pts.map(shop.point),
    radius: shop.cm(aMax),
    radii: radii.map(shop.cm)
  }, motion, shellCol);
  shop.weigh(of, area * wall);

  // Subtle spiral shoulder ridges/nodules along the outer body whorl.
  const ridges = opts.ridges ?? 7, ridgePts = [];
  for (let k = 0; k < ridges; k++) {
    const idx = Math.floor(steps * (0.58 + 0.34 * k / Math.max(1, ridges - 1)));
    const [px, py, pz] = pts[idx], ra = radii[idx];
    const th = (idx / steps) * thetaMax - thetaMax;
    const nx = -0.15, ny = Math.cos(th), nz = Math.sin(th);
    const nl = Math.hypot(nx, ny, nz) || 1;
    const nr = ra * 0.24;
    const rx = px + (nx / nl) * ra * .85, ry = py + (ny / nl) * ra * .85, rz = pz + (nz / nl) * ra * .85;
    shop.rod(of, [rx, ry, rz], nr, nr * 1.4, 'y', motion, shellCol);
    ridgePts.push([rx - nr, ry, rz - nr], [rx + nr, ry + nr * 1.4, rz + nr]);
  }

  // Smooth flared pink conch aperture lip at the mouth (facing +z).
  const mouth = pts[pts.length - 1];
  const lipR = aMax * 1.38;
  const lipD = aMax * .78;
  shop.lathe(lip, [mouth[0] + .006, mouth[1], mouth[2] - .004], [
    [aMax * .72, 0],
    [aMax * 1.02, lipD * .24],
    [lipR * .96, lipD * .58],
    [lipR, lipD * .86],
    [lipR * .90, lipD],
    [aMax * .82, lipD * .84],
    [aMax * .56, lipD * .38],
    [.004, .003]
  ], motion, lipCol, 'z');
  shop.weigh(lip, Math.PI * (lipR * lipR - aMax * aMax * .35) * wall * 1.6);

  // Outer creamy back of the flared wing lip so the exterior reads warm ivory/bone and the interior pink.
  shop.lathe(of, [mouth[0] + .006, mouth[1], mouth[2] - .008], [
    [aMax * .78, 0],
    [aMax * 1.06, lipD * .28],
    [lipR * 1.02, lipD * .64],
    [lipR * .98, lipD * .82],
    [lipR * .92, lipD * .80],
    [aMax * .96, lipD * .26],
    [aMax * .76, 0]
  ], motion, shellCol, 'z');

  const allPts = [
    ...pts.flatMap((q, i) => {
      const r = radii[i] * 1.08;
      return [[q[0] - r, q[1] - r, q[2] - r], [q[0] + r, q[1] + r, q[2] + r]];
    }),
    ...ridgePts,
    [mouth[0] + .006 - lipR, mouth[1] - lipR, mouth[2] - .008],
    [mouth[0] + .006 + lipR, mouth[1] + lipR, mouth[2] + lipD]
  ];
  return { mouth: [mouth[0] + .006, mouth[1], mouth[2] + lipD * .7], length, points: allPts };
}
