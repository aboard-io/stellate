/** fewer points on a line, none further off than FAR */
export function thin(line, far) {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line.at(-1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let most = 0, at = 0;
  for (let i = 1; i < line.length - 1; ++i) { const p = line[i], d = l < 1e-6 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l; if (d > most) { most = d; at = i; } }
  return most <= far ? [a, b] : [...thin(line.slice(0, at + 1), far).slice(0, -1), ...thin(line.slice(at), far)];
}
/** the outlines of the pixels that are ID: closed loops, the outer ones one way round and the holes the other */
export function loops(ids, W, H, id) {
  const next = new Map(), is = (x, y) => x >= 0 && y >= 0 && x < W && y < H && ids[y * W + x] === id, put = (x, y, u, v) => { const k = y * (W + 1) + x; (next.get(k) || next.set(k, []).get(k)).push(v * (W + 1) + u); };
  for (let y = 0; y < H; ++y) for (let x = 0; x < W; ++x) if (is(x, y)) { if (!is(x, y - 1)) put(x, y, x + 1, y); if (!is(x + 1, y)) put(x + 1, y, x + 1, y + 1); if (!is(x, y + 1)) put(x + 1, y + 1, x, y + 1); if (!is(x - 1, y)) put(x, y + 1, x, y); }
  const out = [];
  for (const [from] of next) while (next.get(from)?.length) { const line = []; let k = from; do { line.push([k % (W + 1), Math.floor(k / (W + 1))]); k = next.get(k).pop(); } while (k !== from && next.get(k)?.length); out.push(line); }
  return out;
}
