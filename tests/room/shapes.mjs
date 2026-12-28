// HOW FAR ONE THING IS INTO ANOTHER, worked out here and not by ui/table/solid.js: the app's own rule cannot find a fault in itself.
// Every solid as a prism: its corners from above and its height. A round one has twenty corners on its rim, so it is a hair smaller than it is;
// a box tipped to neither side is left out. Two that share height are apart if a line can be drawn between them.
const round = (x, y, r) => Array.from({ length: 20 }, (_, i) => [x + r * Math.cos(i * Math.PI / 10), y + r * Math.sin(i * Math.PI / 10)]);
const turned = (x, y, deg, p) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return p.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); };
function prism([what, x, y, low, ...q]) {
  if (what === 'cylinder') return { p: round(x, y, q[0]), lo: low, hi: low + q[1] };
  if (what === 'sphere') return { p: round(x, y, q[0] * 0.7), lo: low + q[0] * 0.3, hi: low + q[0] * 1.7 }; // (what is surely in it)
  if (what === 'capsule') return { p: turned(x, y, q[2] || 0, [[-q[1] / 2, -q[0] * 0.7], [q[1] / 2, -q[0] * 0.7], [q[1] / 2, q[0] * 0.7], [-q[1] / 2, q[0] * 0.7]]), lo: low + q[0] * 0.3, hi: low + q[0] * 1.7 };
  const tip = ((q[4] || 0) % 180 + 180) % 180; if (what !== 'box' || (tip !== 0 && tip !== 90)) return null;
  const [w, h] = tip ? [q[2], q[0]] : [q[0], q[2]]; return { p: turned(x, y, q[3] || 0, [[-w / 2, -q[1] / 2], [w / 2, -q[1] / 2], [w / 2, q[1] / 2], [-w / 2, q[1] / 2]]), lo: low, hi: low + h };
}
const all = b => b.solids.map(prism).filter(Boolean).map(q => { const p = turned(b.x, b.y, b.turn, q.p); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { ...q, p, x0, x1, y0, y1 }; });
/** how far from its middle any of it can be */
const reach = b => { let far = 0; for (const q of b.solids) far = Math.max(far, Math.hypot(q[1], q[2]) + (q[0] === 'box' ? Math.hypot(q[4], q[5], q[8] % 180 ? q[6] : 0) / 2 : q[0] === 'capsule' ? q[4] + q[5] / 2 : q[4])); return far; };
/** the most that a line between them leaves free; under 0 it is how deep they are in each other */
function free(a, b) {
  let most = -Infinity; for (const [p, q] of [[a.p, b.p], [b.p, a.p]]) for (let i = 0; i < p.length; ++i) {
    const [x, y] = p[i], [u, v] = p[(i + 1) % p.length], l = Math.hypot(u - x, v - y); if (l < 1e-6) continue; const nx = (v - y) / l, ny = (x - u) / l; let near = Infinity; // (outwards, for corners that go round one way)
    for (const [s, t] of q) near = Math.min(near, (s - x) * nx + (t - y) * ny); if (near > most) most = near; if (most > 0) return most;
  } return most;
}
/** each two bodies that are more than `most` cm into each other: [[i, k, how far]] */
export function into(bodies, most = 0.15) {
  const far = bodies.map(reach), kept = [], l = i => (kept[i] ||= all(bodies[i])), out = [];
  for (let i = 0; i < bodies.length; ++i) for (let k = 0; k < i; ++k) { if (Math.hypot(bodies[i].x - bodies[k].x, bodies[i].y - bodies[k].y) > far[i] + far[k]) continue; let deep = 0; for (const a of l(i)) for (const b of l(k)) if (a.lo < b.hi - 0.15 && b.lo < a.hi - 0.15 && a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) deep = Math.max(deep, Math.min(-free(a, b), a.hi - b.lo, b.hi - a.lo)); if (deep > most) out.push([i, k, deep]); }
  return out;
}
