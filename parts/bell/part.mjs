// A monotone Hermite curve in metres. The return skin follows the normal.
export function bell(p, tube, length) {
  const x = [0, ...[p.distance].flat().map(f => length * f), length];
  const throat = tube.bore / 2, edge = p.rim - p.bead;
  const radii = [p.radius].flat();
  // When a stock curve is put on a wider bore, rescale the rise.
  const scale = radii[0] <= throat || radii.at(-1) >= edge;
  const r = [throat, ...radii.map(v => scale ?
    throat + (edge - throat) * v / (radii.at(-1) * 1.1) : v), edge];
  const slopes = x.slice(1).map((v, i) => (r[i + 1] - r[i]) / (v - x[i]));
  if (x.length !== r.length || slopes.some(v => !(v > 0 && isFinite(v))))
    throw Error('The bell must open towards the rim');
  const m = slopes.map((v, i) => i ? 2 / (1 / slopes[i - 1] + 1 / v) : v);
  m.push(slopes.at(-1));
  const inside = [[r[0], 0]];
  let area = 0;
  for (const [i, slope] of slopes.entries()) {
    const dx = x[i + 1] - x[i];
    for (let j = 1; j <= 3; j++) {
      const t = j / 3, u = 1 - t;
      const radius = r[i] + dx * t *
        (slope * t * (1 + 2 * u) + u * (m[i] * u - m[i + 1] * t));
      const [last] = inside.at(-1);
      area += Math.PI * (radius + last) * Math.hypot(radius - last, dx / 3);
      inside.push([radius, x[i] + dx * t]);
    }
  }
  const outer = inside.map(([radius, at], i) => {
    const [a, b] = inside[Math.max(0, i - 1)];
    const [c, d] = inside[Math.min(i + 1, inside.length - 1)];
    const n = tube.wall / Math.hypot(c - a, d - b);
    return [radius + (d - b) * n, at - (c - a) * n];
  });
  const lip = p.bead / 2;
  const roll = [[p.rim - lip, length - lip], [p.rim, length],
    [p.rim - lip, length + lip]];
  return { rings: [...outer, ...roll, ...inside.reverse()],
    volume: area * tube.wall + 2 * Math.PI ** 2 * (p.rim - lip) * lip ** 2 };
}
