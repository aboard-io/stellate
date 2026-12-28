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
// 8. the implementation (os/music/rhythm.js, os/music/theory.js; asserted in tests/cube-music.test.mjs): the rank read
// nested and the same bar to bar; the harmony lattice's 24 triads once each; RIVER's progression to a path and back
{
  const { readFileSync } = await import('node:fs'), vm = await import('node:vm');
  const { default:S88L10n } = await import('../ui/lib/l10n/index.js');
  const ctx = vm.createContext({ S88L10n, window: {}, console, atob, btoa }); ctx.window.window = ctx.window;
  for (const f of ['../ui/model.js', '../ui/os/music/theory.js', '../ui/os/music/rhythm.js']) vm.runInContext(readFileSync(new URL(f, import.meta.url), 'utf8'), ctx);
  const H = ctx.window.S88Chords, R = ctx.window.S88Rhythm, cube = { n: 16, a: 'METRIC', b: 'SYNC' };
  let nest = 0, same = 0, all = 0;
  for (let y = 0; y <= 127; y += 8) for (let z = 0; z < 128; z += 8) { let prev = []; for (let d = 0; d <= 16; ++d) { const at = [d * 127 / 16, y, z], h = R.read(cube, at); ++all; if (h.length === d && prev.every(s => h.includes(s))) ++nest; if (R.read(cube, at).join() === h.join()) ++same; prev = h; } }
  const ev = Array.from({ length: 16 }, (_, d) => even(Array.from({ length: 16 }, (_, i) => R.read(cube, [(d + 1) * 127 / 16, 0, 0]).includes(i) ? 1 : 0))).filter(Boolean).length;
  console.log(`RANK, as built: nested at ${nest} of ${all} places and densities; the same bar again at ${same} of ${all}; metric maximally even at ${ev} of 16; SYNC at 3 hits ${str(Array.from({ length: 16 }, (_, i) => R.read(cube, [3 * 127 / 16, 127, 0]).includes(i) ? 1 : 0))}`);
  const C = { key: 0, scale: 'MAJOR' }, tri = new Set(); for (let x = 0; x < 3; ++x) for (let y = 0; y < 4; ++y) for (let z = 0; z < 2; ++z) { const ch = H.chordAt({ at: [x, y, z], beats: 4 }, C); tri.add(H.rootPc(ch, C) + ch.q); }
  const D = { key: 2, scale: 'DORIAN' }, river = H.fromText('Dm7 Bbmaj7 Cmaj7 Am7 A7', 1, D), path = H.pathOf(river, D), back = H.chordsOf(path, D);
  console.log(`HARMONY, as built: the lattice [3, 4, 2] holds ${tri.size} triads, each once; RIVER ${river.map(c => H.name(c, D)).join(' ')} -> ${path.map(e => e.at.join('') + (e.add ? '+' + e.add : '')).join(' ')} -> ${back.map(c => H.name(c, D)).join(' ')} (${JSON.stringify(back) === JSON.stringify(river) ? 'unchanged' : 'CHANGED'})`);
}
