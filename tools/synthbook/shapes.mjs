// THE THINGS OF THE TABLE AS LINES, for the pages of the Synth Book: each thing's own meshes (ui/table/things/*/look.js), at rest, seen from
// the front and a little above. ui/synthbook/shapes/NAME.json is { w, h, parts }, as ui/kit/sketch-scene.js draws it, so that a page opens no
// 3D. node tools/synthbook.mjs shapes [name] makes them again, after a change of a look.
import { mkdirSync, writeFileSync } from 'node:fs';
import { drawn, T, Stand } from '../../tests/table/drawn.mjs';
const SIZE = 560, YAW = -0.42, PITCH = 0.34, CREASE = Math.cos(0.7), CLEAR = new Set(['glass', 'water', 'blur', 'lamp', 'celluloid', 'tissue']);
const TONE = [[/walnut|rosewood|ebony|grenadilla|black|dark|rubber|leather/, '#5d3b1c'], [/wood|beech|spruce|maple|birch|cedar|cane|cork|bone/, '#b98a4e'], [/brass|bronze|copper/, '#c0912c'], [/skin|paper|card|ivory|yarn|cord|gut|horsehair|string/, '#e9e1cc'], [/enamel|felt|nylon|polyester/i, '#b3341a'], [/./, '#7d8c98']];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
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
const area = l => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
/** a hole is joined to the outline by a cut, so that one closed line is the whole shape */
function joined(all) {
  const big = all.filter(l => area(l) > 60).map(l => [...l]), holes = all.filter(l => area(l) < -60);
  for (const h of holes) { let best = null; for (const o of big) for (let i = 0; i < o.length; i += 2) for (let j = 0; j < h.length; j += 3) { const d = (o[i][0] - h[j][0]) ** 2 + (o[i][1] - h[j][1]) ** 2; if (!best || d < best.d) best = { d, o, i, j }; }
    if (best) best.o.splice(best.i + 1, 0, ...h.slice(best.j), ...h.slice(0, best.j + 1), best.o[best.i]); }
  return big;
}
export function shape(kind) {
  const k = T.kind(kind), spin = (k.faces ?? 90) * Math.PI / 180, cy = Math.cos(YAW), sy = Math.sin(YAW), cp = Math.cos(PITCH), sp = Math.sin(PITCH);
  const eye = ([x, h, z]) => { const a = x * Math.cos(spin) - z * Math.sin(spin), b = z * Math.cos(spin) + x * Math.sin(spin), u = a * cy + b * sy, d = b * cy - a * sy; return [u, -(h * cp - d * sp), d * cp + h * sp]; };
  const parts = drawn(kind).filter(p => p.points.length).map(p => ({ ...p, points: p.points.map(eye) })), all = parts.flatMap(p => p.points);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of all) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const s = SIZE / Math.max(x1 - x0, y1 - y0), W = Math.ceil((x1 - x0) * s) + 8, H = Math.ceil((y1 - y0) * s) + 8, near = new Float32Array(W * H).fill(-Infinity), ids = new Int16Array(W * H).fill(-1);
  const see = p => [(p[0] - x0) * s + 4, (p[1] - y0) * s + 4, p[2] * s];
  parts.forEach((p, id) => { p.at = p.points.map(see); p.clear = CLEAR.has(p.material); if (p.clear) return;
    for (let f = 0; f < p.faces.length; f += 3) {
      const [a, b, c] = [p.at[p.faces[f]], p.at[p.faces[f + 1]], p.at[p.faces[f + 2]]], D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-6) continue;
      for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(H - 1, Math.max(a[1], b[1], c[1])); ++y) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(W - 1, Math.max(a[0], b[0], c[0])); ++x) {
        const u = ((x + 0.5 - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y + 0.5 - a[1])) / D, v = ((b[0] - a[0]) * (y + 0.5 - a[1]) - (x + 0.5 - a[0]) * (b[1] - a[1])) / D; if (u < 0 || v < 0 || u + v > 1) continue;
        const z = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]), i = y * W + x; if (z > near[i]) { near[i] = z; ids[i] = id; }
      }
    } });
  const out = [], R = n => Math.round(n), tone = p => (TONE.find(([w]) => w.test(p.material + (p.colour === 'walnut' ? 'walnut' : ''))) || [0, ''])[1];
  parts.forEach((p, id) => { if (!p.clear) for (const l of joined(loops(ids, W, H, id))) { const t = thin(l, 1.1); if (t.length > 2) out.push({ line: t.map(q => q.map(R)), closed: true, fill: tone(p), weight: 0 }); } });
  // the lines: where a part turns away from the eye, where it has an edge, and where it ends; as much of each as nothing hides
  const inks = [];
  for (const p of parts) {
    const name = q => q.map(v => Math.round(v * 8)).join(), known = new Map(), id = p.at.map(q => { const n = name(q); if (!known.has(n)) known.set(n, known.size); return known.get(n); }), place = []; p.at.forEach((q, i) => { place[id[i]] = q; });
    const edges = new Map();
    for (let f = 0; f < p.faces.length; f += 3) { const t = [0, 1, 2].map(i => id[p.faces[f + i]]); if (new Set(t).size < 3) continue; const n = cross(sub(place[t[1]], place[t[0]]), sub(place[t[2]], place[t[0]])), l = Math.hypot(...n); if (l < 1e-6) continue;
      for (let i = 0; i < 3; ++i) { const a = t[i], b = t[(i + 1) % 3], key = Math.min(a, b) + '/' + Math.max(a, b); (edges.get(key) || edges.set(key, []).get(key)).push(n.map(v => v / l)); } }
    const seen = q => { let ok = false; for (let dy = -1; dy <= 1; ++dy) for (let dx = -1; dx <= 1; ++dx) { const x = Math.floor(q[0]) + dx, y = Math.floor(q[1]) + dy; if (x < 0 || y < 0 || x >= W || y >= H || q[2] >= near[y * W + x] - 2.5) ok = true; } return ok; };
    const bits = [];
    for (const [key, ns] of edges) {
      if (!(ns.length === 1 || ns[0][2] * ns[1][2] <= 0 || dot(ns[0], ns[1]) < CREASE)) continue;
      const [a, b] = key.split('/').map(i => place[i]), l = Math.hypot(a[0] - b[0], a[1] - b[1]), n = Math.max(1, Math.ceil(l / 5)); if (l < 0.3) continue; let from = null;
      const at = i => a.map((v, j) => v + (b[j] - v) * i / n); for (let i = 0; i < n; ++i) { const ok = seen(at(i + 0.5)); if (ok && from == null) from = i; if (from != null && (!ok || i === n - 1)) { bits.push([at(from), at(ok ? i + 1 : i)]); from = null; } }
    }
    // (end to end: one line)
    const ends = new Map(), end = q => R(q[0]) + ',' + R(q[1]); bits.forEach((b, i) => { for (const e of [end(b[0]), end(b[1])]) (ends.get(e) || ends.set(e, new Set()).get(e)).add(i); });
    const used = new Set(), grow = (line, last) => { for (;;) { const e = end(line.at(-1)), i = [...(ends.get(e) || [])].find(j => !used.has(j)); if (i == null) return line; used.add(i); const b = bits[i]; line.push(end(b[0]) === e ? b[1] : b[0]); if (line.length > 4000 || last) return line; } };
    bits.forEach((b, i) => { if (used.has(i)) return; used.add(i); const line = grow([...grow([b[1], b[0]]).reverse()]), long = line.reduce((t, q, j) => t + (j ? Math.hypot(q[0] - line[j - 1][0], q[1] - line[j - 1][1]) : 0), 0);
      if (long > (p.clear ? 20 : 9)) inks.push({ line: thin(line.map(q => [q[0], q[1]]), 1).map(q => q.map(R)), long, weight: p.clear ? 1 : long > 90 ? 1.6 : 1.1, ...(p.clear ? { faint: true } : {}) }); });
  }
  const twice = new Set(); // (two edges that fall on each other are one line; and a drawing has no more of them than a hand would make)
  for (const { long, ...q } of inks.sort((a, b) => b.long - a.long)) { const key = [q.line[0], q.line.at(-1)].map(p => p.map(v => Math.round(v / 3)).join()).sort().join('|') + '|' + Math.round(long / 12); if (twice.has(key) || twice.size > 260) continue; twice.add(key); out.push(q); }
  return { w: W, h: H, parts: out };
}
export function shapes(word = '') {
  const to = new URL('../../ui/synthbook/shapes/', import.meta.url); mkdirSync(to, { recursive: true }); let bytes = 0, n = 0;
  for (const k of T.THINGS) if (!T.plain(k.id) && (!word || k.id === word)) { const text = JSON.stringify(shape(k.id)); bytes += text.length; ++n; writeFileSync(new URL(k.id + '.json', to), text + '\n'); }
  return `${n} things of the Table, ${Math.round(bytes / 1024)} KB`;
}
