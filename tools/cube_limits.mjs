// experiments behind docs/CUBE.md, "Where it stops working": node tools/cube_limits.mjs
let seed = 12345; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296); };
const euclid = (k, n, rot = 0) => Array.from({ length: n }, (_, i) => ((((i + rot) * k) % n) < k) ? 1 : 0);
const iois = p => { const on = p.map((v, i) => v ? i : -1).filter(i => i >= 0), n = p.length; return on.map((o, i) => ((on[(i + 1) % on.length] - o + n - 1) % n) + 1); };
const even = p => { const d = iois(p); return d.length > 0 && Math.max(...d) - Math.min(...d) <= 1; };
const str = p => p.map(v => v ? 'x' : '.').join('');
console.log('E(3,16)', str(euclid(3, 16)), ' E(4,16)', str(euclid(4, 16)), ' E(5,16)', str(euclid(5, 16)));
// 1. CHANCE at the midpoint of two Euclidean bars
for (const [a, b] of [[3, 5], [4, 8], [5, 7], [3, 8]]) {
  const A = euclid(a, 16), B = euclid(b, 16), N = 20000; let ev = 0, cnt = {}, sum = 0;
  for (let t = 0; t < N; ++t) { const p = A.map((v, i) => (rnd() < 0.5 ? v : B[i])); const k = p.reduce((x, y) => x + y, 0); cnt[k] = (cnt[k] || 0) + 1; sum += k; if (even(p)) ++ev; }
  const mid = (a + b) / 2, differ = A.filter((v, i) => v !== B[i]).length;
  console.log(`CHANCE midway E(${a},16)..E(${b},16): steps that differ ${differ}; mean hits ${(sum / N).toFixed(2)} (want ${mid}); exactly ${mid} hits ${(100 * (cnt[mid] || 0) / N).toFixed(0)}%; maximally even ${(100 * ev / N).toFixed(1)}%; bars differ from the next by ${(differ / 2).toFixed(1)} steps on average`);
}
// 2. are Euclidean bars nested as k grows (so a threshold read could sweep density)?
let nested = 0, pairs = 0;
for (let k = 1; k < 15; ++k) { ++pairs; let ok = false; for (let r = 0; r < 16 && !ok; ++r) { const A = euclid(k, 16), B = euclid(k + 1, 16, r); ok = A.every((v, i) => !v || B[i]); } if (ok) ++nested; }
console.log(`Euclid nested E(k,16) inside some rotation of E(k+1,16): ${nested} of ${pairs}`);
// 3. a rank read: each step has a rank; density d plays the d lowest ranks. Rank from the bar's metric weight (bit reversal)
const rev = i => { let r = 0; for (let b = 0; b < 4; ++b) r |= ((i >> b) & 1) << (3 - b); return r; };
const rank = Array.from({ length: 16 }, (_, i) => rev(i));
let evenRank = 0; const rows = [];
for (let d = 1; d <= 16; ++d) { const p = rank.map(r => r < d ? 1 : 0); if (even(p)) ++evenRank; if ([2, 3, 4, 5, 6, 8].includes(d)) rows.push(d + ' ' + str(p)); }
console.log('RANK read by metric weight:', rows.join(' | '), `; maximally even at ${evenRank} of 16 densities; nested always; the same every bar`);
// 4. polymetre: bars until parts of different lengths line up again
const gcd = (a, b) => b ? gcd(b, a % b) : a, lcm = (a, b) => a / gcd(a, b) * b;
for (const L of [[16, 7], [16, 12], [16, 7, 5], [16, 12, 10, 7], [16, 15]]) console.log(`lengths ${L.join(', ')} steps: together again after ${L.reduce(lcm)} steps = ${(L.reduce(lcm) / 16)} bars of 16`);
// 5. form: can a point in a cube switch 8 parts on and off as any arrangement asks? (a part is on where its level, read
// from the corners, is above half). S sections at free places; a random on/off table; solve for corner levels
const tri = (p) => { const [x, y, z] = p; return [(1 - x) * (1 - y) * (1 - z), x * (1 - y) * (1 - z), (1 - x) * y * (1 - z), x * y * (1 - z), (1 - x) * (1 - y) * z, x * (1 - y) * z, (1 - x) * y * z, x * y * z]; };
// perceptron on trilinear weights (8 unknowns) and on a plane (4 unknowns): fraction of random tables of S sections it can realise
const learn = (X, y) => { const w = X[0].map(() => 0); for (let it = 0; it < 4000; ++it) { let bad = 0; X.forEach((x, i) => { const s = x.reduce((a, v, j) => a + v * w[j], 0); if ((s > 0 ? 1 : 0) !== y[i]) { ++bad; x.forEach((v, j) => { w[j] += (y[i] ? 1 : -1) * v; }); } }); if (!bad) return true; } return false; };
for (const S of [4, 5, 6, 8, 9, 10, 12, 16]) {
  let okT = 0, okP = 0; const N = 300;
  for (let t = 0; t < N; ++t) { const pts = Array.from({ length: S }, () => [rnd(), rnd(), rnd()]), y = pts.map(() => rnd() < 0.5 ? 1 : 0);
    if (learn(pts.map(p => tri(p).map(v => v * 2 - 0)), y.map(v => v)) ) ++okT; // (weights are corner levels minus a half)
    if (learn(pts.map(p => [p[0], p[1], p[2], 1]), y)) ++okP; }
  console.log(`form: ${S} sections at random places, one part's on/off chosen at random: a cube of 8 corners can do it ${(100 * okT / N).toFixed(0)}%; a plain 3-axis threshold ${(100 * okP / N).toFixed(0)}%`);
}
// 6. RIVER's hook: is the second half the first mirrored? (D dorian degrees)
const deg = { 62: 0, 64: 1, 65: 2, 67: 3, 69: 4, 71: 5, 72: 6 }, d = n => deg[(n - 62) % 12 + 62] + 7 * Math.floor((n - 62) / 12);
const hook = [74, 72, 69, 67, 69, 74, 76, 77, 76, 74].map(d), a = hook.slice(0, 5), b = hook.slice(5);
const steps = v => v.slice(1).map((x, i) => x - v[i]);
console.log('hook degrees', a.join(' '), '|', b.join(' '), ' steps', steps(a).join(' '), '|', steps(b).join(' '), ' mirror of the first', steps(a).map(x => -x).join(' '));
// 7. the lattice of thirds is a torus: how many of the 24 triads does a 4 x 3 x 2 lattice with wrap hold, and without wrap how far does a circle of fifths get?
const pc = (i, j) => ((i * 4 + j * 3) % 12 + 12) % 12; const seen = new Set(); for (let i = 0; i < 3; ++i) for (let j = 0; j < 4; ++j) seen.add(pc(i, j));
console.log(`major thirds x minor thirds, 3 x 4 with wrap: ${seen.size} of 12 roots, each once; x 2 qualities = ${seen.size * 2} triads`);
