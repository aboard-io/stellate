// THE GUESS AT AN INSTRUMENT, learned and judged (docs/FIT.md 11): a very small network (ui/fit-guess.js) that says which of the
// modelled instruments a few recorded notes are nearest to. The recordings (tools/fit/guess_sources.mjs) are read in place and stay
// where they are: what is kept of them outside this machine's cache is the network's weights, ui/fit-guess-net.js.
//   node tools/fit/guess.mjs hear [part of parts]   measures every recording into the cache (S88_GUESS, by default build/guess)
//   node tools/fit/guess.mjs cross                  learns with each library left out in turn, and says how that one is guessed
//   node tools/fit/guess.mjs learn                  learns from all of LEARN and writes the weights
//   node tools/fit/guess.mjs extend                 extends the frozen 65x48 base in ui/fit-guess-net.js with 12 model classes
//                                                   (5 offered + 7 out-of-catalog guards) from ui/s88engine.wasm (no real recordings)
//   node tools/fit/guess.mjs judge [--table]        the weights as they are, on JUDGE, which nothing is learned from
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { FAMILIES, JUDGE, LEARN, MAC } from './guess_sources.mjs';

const require = createRequire(import.meta.url), root = new URL('../../', import.meta.url).pathname;
const N = require('../../ui/fit-notes.js'), G = require('../../ui/fit-guess.js'), SR = 48000;
const REF = process.env.STELLATE_REF || join(root, '../stellate-ref'), CACHE = process.env.S88_GUESS || join(root, 'build/guess'), NET = join(root, 'ui/fit-guess-net.js');
/** the presets that are one instrument played another way: the plain one is offered */
const SISTERS = { 'Subtone tenor sax': 'Tenor sax', 'Growl tenor sax': 'Tenor sax', 'Funk alto sax': 'Alto sax' };
const NAMES = Object.values(FAMILIES).flat(), familyOf = name => Object.keys(FAMILIES).find(f => FAMILIES[f].includes(name));
/** dice that fall the same way every time */
export const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
const spread = (l, n) => (l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.floor((i + 0.5) * l.length / n)]));

// ---- the recordings
const walk = d => readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })).flatMap(e => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const isSound = f => /\.(wav|aiff?|flac|caf)$/i.test(f) || !/\.[a-z]{2,5}$/i.test(f);
export const files = ([, , folder, which], judged) => { const d = join(judged ? MAC : REF, folder); return existsSync(d) ? walk(d).filter(f => isSound(f) && (!which || which.test(f))) : []; };
/** a sound as the page would have it: one channel at 48 kHz. Of a very long one, some from three places */
export function sound(file) {
  const get = (...at) => { const b = execFileSync('ffmpeg', ['-v', 'error', ...at, '-i', file, '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 2 ** 30, stdio: ['ignore', 'pipe', 'ignore'] }); const two = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~7))); return Float32Array.from({ length: two.length / 2 }, (_, i) => (two[2 * i] + two[2 * i + 1]) / 2); };
  if (statSync(file).size < 6e7) return [get('-t', '120')];
  return ['60', '400', '900'].map(s => { try { return get('-ss', s, '-t', '50'); } catch { return new Float32Array(0); } }).filter(x => x.length);
}

// ---- the same note in another room, by another microphone
function elsewhere(x, roll) {
  const n = x.length, y = Float32Array.from(x), loud = Math.sqrt(x.reduce((s, v) => s + v * v, 0) / n) + 1e-9;
  if (roll() < 0.6) { // (a room: noise that dies away, darker as it goes, under the sound itself)
    const long = Math.round(SR * (0.08 + 0.5 * roll() ** 2)), P = 2 ** Math.ceil(Math.log2(n + long)), a = new Float64Array(P), b = new Float64Array(P), c = new Float64Array(P), d = new Float64Array(P);
    let low = 0;
    for (let i = 0; i < long; ++i) { low += (0.9 - 0.6 * i / long) * (roll() * 2 - 1 - low); c[i] = low * Math.exp(-6.9 * i / long); }
    a.set(x); N.fft(a, b); N.fft(c, d);
    for (let i = 0; i < P; ++i) { const r = a[i] * c[i] - b[i] * d[i], q = a[i] * d[i] + b[i] * c[i]; a[i] = r; b[i] = -q; }
    N.fft(a, b);
    let e = 0;
    for (let i = 0; i < n; ++i) e += (a[i] / P) ** 2;
    const wet = loud / Math.sqrt(e / n + 1e-20) * 10 ** (-(6 + 16 * roll()) / 20);
    for (let i = 0; i < n; ++i) y[i] += wet * a[i] / P;
  }
  for (let k = 0; k < 3; ++k) { // (a microphone and where it stood: three broad rises or dips, the last a tilt)
    const f = k === 2 ? 900 : 80 * 2 ** (7 * roll()), g = (roll() * 2 - 1) * (k === 2 ? 7 : 8), A = 10 ** (g / 40), w = 2 * Math.PI * f / SR, s = Math.sin(w), c = Math.cos(w), al = s / (k === 2 ? 0.8 : 1.6);
    let q;
    if (k < 2) q = [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A];
    else { const r = 2 * Math.sqrt(A) * al; q = [A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r), A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r]; }
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < n; ++i) { const v = y[i], o = (q[0] * v + q[1] * x1 + q[2] * x2 - q[4] * y1 - q[5] * y2) / q[3]; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; }
  }
  const hiss = loud * 10 ** (-(30 + 35 * roll()) / 20);
  let low = 0;
  for (let i = 0; i < n; ++i) { low += 0.3 * (roll() * 2 - 1 - low); y[i] += hiss * low; }
  return y;
}
/** one note cut out with some quiet before it, `times` more as heard elsewhere: rows of numbers */
function rows(x, note, roll, times) {
  const from = Math.max(0, Math.round((note.start - 0.1) * SR)), y = x.slice(from, Math.min(x.length, from + Math.round(2.2 * SR))), at = { ...note, start: note.start - from / SR, end: Math.min(note.end - from / SR, 2.2) };
  const out = [G.hear(y, SR, at)];
  if (out[0]) for (let i = 0; i < times; ++i) {
    // (what is blown or bowed is sometimes cut close, its beginning gone, or played short)
    const there = elsewhere(y, roll), cut = note.sustained && roll() < 0.3 ? 0.03 + 0.12 * roll() : 0, stop = note.sustained && roll() < 0.3 ? at.start + 0.35 + 0.6 * roll() : at.end;
    for (let k = 0, e = Math.round((at.start + cut) * SR); cut && k < e; ++k) there[k] *= Math.max(0, 1 - (e - k) / 240);
    if (stop < at.end) for (let k = Math.round(stop * SR); k < there.length; ++k) there[k] *= Math.exp(-(k - stop * SR) / (0.03 * SR));
    out.push(G.hear(there, SR, { ...at, start: at.start + cut, end: Math.min(at.end, stop + 0.1) }));
  }
  return out.filter(Boolean).map(v => Array.from(v, q => +q.toFixed(3)));
}
function listen(source, judged) {
  const [name, library] = source, all = files(source, judged), notes = [], roll = dice(all.length + name.length * 77);
  const each = judged ? 24 : Math.max(3, Math.ceil(120 / all.length));
  for (const file of spread(all, judged ? 48 : 72)) {
    let parts = [];
    try { parts = sound(file); } catch { continue; }
    for (const [part, x] of parts.entries()) for (const n of spread(N.find(x, SR).filter(q => !q.why && (parts.length === 1 || q.end - q.start > 0.9)), each)) { const v = rows(x, n, roll, judged ? 0 : 4); if (v.length) notes.push({ file, part, start: n.start, end: n.end, key: n.key, v }); }
  }
  return { name, library, notes };
}
/** the models themselves, their settings moved about: all there is for what nobody recorded, and a little of the rest */
async function played() {
  const { catalog, port } = await import('../../tests/model-recording.mjs'), J = require('../../ui/fit-job.js');
  globalThis.window = globalThis;
  require('../../ui/kit/keybed.js'); require('../../ui/kit/model-shapes.js');
  const p = port(), out = [], roll = dice(5);
  for (const model of catalog) {
    const [lo, hi] = globalThis.S88ModelShapes.of(model.op)?.k || [40, 84], notes = [];
    for (let i = 0; i < 30; ++i) {
      const key = Math.round(lo + (hi - lo) * roll()), note = { key, level: -20, sustained: false, start: 0, end: 1.9 }, job = J.job(model, [note], []), far = i % 3 ? 0.3 : 0;
      await p.ask('open', { job, recordings: [new Float32Array(SR)] });
      const x = (await p.ask('hear', { values: Float64Array.from(job.dims, d => Math.min(d.hi, Math.max(d.lo, d.x0 + (d.hi - d.lo) * far * (roll() * 2 - 1)))), note: 0 })).audio, y = new Float32Array(x.length + 9600);
      y.set(x, 9600);
      const n = N.find(y, SR).find(q => !q.why);
      const v = n ? rows(y, n, roll, 2) : [];
      if (v.length) notes.push({ file: model.name, part: 0, start: 0, end: 0, key, v });
    }
    out.push({ name: SISTERS[model.name] || model.name, library: 'models', notes });
  }
  return out;
}
const slot = (kind, i) => join(CACHE, `${kind}-${i}.json`);
async function hear(part = 0, parts = 1) {
  mkdirSync(CACHE, { recursive: true });
  const jobs = [...LEARN.map((s, i) => ['learn', i, s]), ...JUDGE.map((s, i) => ['judge', i, s]), ['models', 0, null]].filter((_, i) => i % parts === part);
  for (const [kind, i, source] of jobs) {
    if (existsSync(slot(kind, i))) continue;
    const got = source ? listen(source, kind === 'judge') : await played();
    writeFileSync(slot(kind, i), JSON.stringify(got));
    console.log(kind, source ? `${source[0]}, ${source[1]}: ${got.notes.length} notes` : 'the models');
  }
}
const kept = kind => readdirSync(CACHE).filter(f => f.startsWith(kind + '-')).flatMap(f => JSON.parse(readFileSync(join(CACHE, f), 'utf8')));

// ---- learning
const HIDDEN = 48, ROUNDS = 16, DECAY = 6e-4, REAL = 0.55, TRUST = 1, KIN = 0.15, RARE = 1.2; // (chosen by `cross`, never by `judge`)
/** a network from [{ name, library, notes }] */
export function learn(sources, { seed = 1, hidden = HIDDEN, rounds = ROUNDS } = {}) {
  const roll = dice(seed), F = sources.find(s => s.notes.length).notes[0].v[0].length, C = NAMES.length, sets = [];
  for (const s of sources) { const l = s.notes.flatMap(n => n.v); if (l.length) sets.push({ c: NAMES.indexOf(s.name), l, real: s.library !== 'models' }); }
  // Every name is met as often, and every library of it; the models themselves less where there are recordings.
  const by = NAMES.map((_, c) => sets.filter(s => s.c === c)), pick = c => { const l = by[c], real = l.filter(s => s.real), from = real.length && roll() < REAL ? real : l.filter(s => !s.real).length ? l.filter(s => !s.real) : l; return from[Math.floor(roll() * from.length)]; };
  const every = sets.flatMap(s => spread(s.l, 60)), mean = Array.from({ length: F }, (_, i) => every.reduce((a, v) => a + v[i], 0) / every.length), sd = mean.map((m, i) => Math.sqrt(every.reduce((a, v) => a + (v[i] - m) ** 2, 0) / every.length) + 0.02);
  const some = (n, k) => Float64Array.from({ length: n }, () => (roll() + roll() + roll() - 1.5) * k), P = [some(hidden * F, 1.6 / Math.sqrt(F)), some(hidden, 0.01), some(C * hidden, 1 / Math.sqrt(hidden)), some(C, 0.01)];
  const m = P.map(p => new Float64Array(p.length)), v = P.map(p => new Float64Array(p.length)), g = P.map(p => new Float64Array(p.length)), known = NAMES.map((_, c) => c).filter(c => by[c].length);
  // (a sister is nearer to right than a stranger: some of what is wanted goes to the instrument's family)
  const want = NAMES.map((n, c) => NAMES.map((q, k) => (k === c ? 1 - KIN - 0.04 : 0) + 0.04 / C + (familyOf(q) === familyOf(n) ? KIN / FAMILIES[familyOf(n)].length : 0)));
  const size = 64, steps = rounds * 300;
  for (let t = 1; t <= steps; ++t) {
    g.forEach(a => a.fill(0));
    for (let b = 0; b < size; ++b) {
      const c = known[Math.floor(roll() * known.length)], l = pick(c).l, x = l[Math.floor(roll() * l.length)], z = new Float64Array(F), h = new Float64Array(hidden), o = new Float64Array(C), e = new Float64Array(hidden);
      for (let i = 0; i < F; ++i) z[i] = roll() < 0.08 ? 0 : Math.max(-4, Math.min(4, (x[i] - mean[i]) / sd[i])) + 0.25 * (roll() + roll() - 1);
      for (let j = 0; j < hidden; ++j) { let s = P[1][j]; for (let i = 0; i < F; ++i) s += P[0][j * F + i] * z[i]; h[j] = s > 0 && roll() > 0.15 ? s / 0.85 : 0; }
      for (let k = 0; k < C; ++k) { let s = P[3][k]; for (let j = 0; j < hidden; ++j) s += P[2][k * hidden + j] * h[j]; o[k] = s; }
      const p = G.softmax(o);
      for (let k = 0; k < C; ++k) { const d = p[k] - want[c][k]; g[3][k] += d; for (let j = 0; j < hidden; ++j) { g[2][k * hidden + j] += d * h[j]; e[j] += d * P[2][k * hidden + j]; } }
      for (let j = 0; j < hidden; ++j) if (h[j]) { g[1][j] += e[j]; for (let i = 0; i < F; ++i) g[0][j * F + i] += e[j] * z[i]; }
    }
    const rate = 0.004 * (1 - 0.95 * t / steps);
    P.forEach((p, k) => { for (let i = 0; i < p.length; ++i) { const d = g[k][i] / size; m[k][i] = 0.9 * m[k][i] + 0.1 * d; v[k][i] = 0.999 * v[k][i] + 0.001 * d * d; p[i] -= rate * (m[k][i] / (1 - 0.9 ** t) / (Math.sqrt(v[k][i] / (1 - 0.999 ** t)) + 1e-8) + (k % 2 ? 0 : DECAY * 10 * p[i])); } });
  }
  // (an instrument that only the models have told of is one that few people record, too)
  by.forEach((l, c) => { if (!l.some(s => s.real)) P[3][c] -= RARE; });
  const round = l => Array.from(l, q => +q.toFixed(3)), bytes = (w, b) => { const scale = Math.max(...Array.from(w, Math.abs)) / 127; return { scale: +scale.toPrecision(5), w: Buffer.from(Int8Array.from(w, q => Math.round(q / scale)).buffer).toString('base64'), b: round(b) }; };
  return { names: NAMES, hidden, trust: TRUST, mean: round(mean), sd: round(sd), one: bytes(P[0], P[1]), two: bytes(P[2], P[3]) };
}

// ---- judging
/** what a person might give: four notes of one instrument in one place, a few steps from each other */
export function trials(sources, each = 12) {
  const roll = dice(9), out = [];
  for (const s of sources) if (s.notes.length >= 3) for (let i = 0; i < each; ++i) {
    const l = s.notes, step = 1 + Math.floor(roll() * 4), at = Math.floor(roll() * l.length), notes = [...new Set([0, 1, 2, 3].map(k => l[(at + k * step) % l.length]))];
    out.push({ name: s.name, library: s.library, notes });
  }
  return out;
}
export function tally(list, order) {
  const names = [...new Set(list.map(t => t.name))], by = new Map(names.map(n => [n, { n: 0, one: 0, four: 0, family: 0, said: {} }]));
  for (const t of list) { const l = order(t), r = by.get(t.name); ++r.n; r.one += l[0] === t.name; r.four += l.slice(0, 4).includes(t.name); r.family += familyOf(l[0]) === familyOf(t.name); r.said[l[0]] = (r.said[l[0]] || 0) + 1; }
  const all = [...by.values()], mean = k => (100 * all.reduce((s, r) => s + r[k] / r.n, 0) / all.length).toFixed(0);
  return { by, says: `${list.length} trials of ${names.length} instruments: first ${mean('one')} %, among four ${mean('four')} %, right family ${mean('family')} %` };
}
export const table = by => [...by].map(([n, r]) => `${n.padEnd(17)} first ${String(Math.round(100 * r.one / r.n)).padStart(3)}  four ${String(Math.round(100 * r.four / r.n)).padStart(3)}  ${Object.entries(r.said).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, c]) => `${k} ${c}`).join(', ')}`).join('\n');
/** how sure it says it is, against how often it is right; and the trust that would make the two agree best */
function sureness(list, net) {
  const says = (t, trust) => G.guess(t.notes.map(n => n.v[0]), null, { ...net(t), trust }), cost = trust => -list.reduce((s, t) => s + Math.log((says(t, trust).find(q => q.name === t.name)?.p || 0) + 1e-3), 0) / list.length;
  const trust = [0.4, 0.6, 0.8, 1, 1.25, 1.5, 2].map(t => [cost(t), t]).sort((a, b) => a[0] - b[0])[0][1], bins = [0, 0.3, 0.5, 0.7, 0.9, 1.01];
  const l = list.map(t => { const g = says(t, TRUST)[0]; return [g.p, g.name === t.name]; });
  return `best trust ${trust}. With ${TRUST}: ` + bins.slice(1).map((hi, i) => { const q = l.filter(([p]) => p >= bins[i] && p < hi); return q.length ? `said ${bins[i]} to ${Math.min(1, hi)}: right ${Math.round(100 * q.filter(r => r[1]).length / q.length)} % of ${q.length}` : ''; }).filter(Boolean).join('; ');
}
const order = net => t => G.guess(t.notes.map(n => n.v[0]), null, net).map(q => q.name);

// ---- repeatable extension from the frozen 65x48 base using only ui/s88engine.wasm (no real recordings)
const BASE_CLASSES = 65, BASE_HIDDEN = 48, EXT_HIDDEN = 24;
const EXT_NAMES = [
  'Cornett', 'Melodic tom', 'Taiko', 'Muted guitar', 'Guitar harmonics', 'Shamisen',
  'Fretless bass', 'Slap bass', 'Popped bass', 'Blown bottle', 'Whistle', 'Shehnai'
];
// Anchor base classes rendered through ui/s88engine.wasm so new rows never steal first place from existing models.
const ANCHORS = [
  'Trumpet', 'Flugelhorn', 'Muted trumpet', 'Trombone', 'French horn', 'Tuba',
  'Oboe', 'English horn', 'Bassoon', 'Clarinet', 'Bass clarinet', 'Alto sax', 'Soprano sax', 'Tenor sax', 'Baritone sax',
  'Flute', 'Piccolo', 'Recorder', 'Pan pipes', 'Shakuhachi', 'Ocarina',
  'Finger bass', 'Picked bass', 'Upright bass', 'Nylon guitar', 'Steel guitar', 'Electric guitar',
  'Banjo', 'Sitar', 'Koto', 'Harp', 'Dulcimer', 'Ukulele',
  'Marimba', 'Vibraphone', 'Xylophone', 'Grand piano', 'Tine piano', 'Cello', 'Violin', 'Pipe organ', 'Accordion'
];
const EXT_RANGES = {
  'Cornett': [57, 86], 'Melodic tom': [42, 62], 'Taiko': [38, 56], 'Muted guitar': [46, 70],
  'Guitar harmonics': [46, 72], 'Shamisen': [50, 74], 'Fretless bass': [33, 52], 'Slap bass': [33, 52],
  'Popped bass': [33, 52], 'Blown bottle': [38, 76], 'Whistle': [67, 105], 'Shehnai': [57, 86],
  'Trumpet': [55, 79], 'Finger bass': [33, 52], 'Picked bass': [33, 52], 'Upright bass': [33, 52]
};

async function extend() {
  const J = require('../../ui/fit-job.js');
  const S88Engine = require('../../ui/s88engine.js');
  const engineWasm = readFileSync(join(root, 'ui/s88engine.wasm'));
  globalThis.window = globalThis;
  require('../../ui/model.js'); require('../../ui/kit/keybed.js'); require('../../ui/kit/model-shapes.js');
  const patches = JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'), 'utf8'));
  const patchOf = name => {
    const p = patches.find(q => q.name === name + ', model');
    if (!p?.patch) return null;
    const out = p.patch.instrument ? J.resonator(p.patch) : structuredClone(p.patch);
    out.player = 0;
    return out;
  };
  // Extract the exact frozen 65x48 base from ui/fit-guess-net.js (idempotent across repeated runs).
  const cur = require(NET);
  const b64 = s => Int8Array.from(Buffer.from(s, 'base64'));
  const oldW1 = b64(cur.one.w), oldW2 = b64(cur.two.w);
  const F = cur.mean.length, H0 = BASE_HIDDEN, H1 = EXT_HIDDEN, H = H0 + H1, C0 = BASE_CLASSES, C1 = EXT_NAMES.length, C = C0 + C1;
  const s1 = cur.one.scale, s2 = cur.two.scale;
  const baseNames = cur.names.slice(0, C0);
  const baseW1 = Float64Array.from(oldW1.subarray(0, H0 * F), v => v * s1);
  const baseB1 = Float64Array.from(cur.one.b.slice(0, H0));
  const baseW2 = new Float64Array(C0 * H0);
  for (let c = 0; c < C0; ++c) for (let j = 0; j < H0; ++j) baseW2[c * H0 + j] = oldW2[c * cur.hidden + j] * s2;
  const baseB2 = Float64Array.from(cur.two.b.slice(0, C0));
  const allNames = [...baseNames, ...EXT_NAMES];

  // One reusable shipped engine instance for clean, fast note rendering.
  const eng = await S88Engine({ wasmBinary: engineWasm, print() {}, printErr() {} });
  const block = 128;
  const str = s => { const n = eng.lengthBytesUTF8(s) + 1, p = eng._malloc(n); eng.stringToUTF8(s, p, n); return p; };
  eng._s88_init(SR, block);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = eng.UTF8ToString(eng._s88_call(a, b)); eng._free(a); eng._free(b); return r; };

  const renderNote = (patch, key, vel = 96, dur = 1.1) => {
    call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
    for (let n = 0; n < Math.ceil(0.15 * SR / block) * block; n += block) eng._s88_process(block);
    const pad = Math.round(0.2 * SR), total = Math.ceil((dur + 0.35) * SR / block) * block;
    const out = new Float32Array(pad + total);
    for (let n = 0; n < total; n += block) {
      if (n === 0) eng._s88_midi(0, 0x90, key, vel);
      if (n <= dur * SR && n + block > dur * SR) eng._s88_midi(0, 0x80, key, 0);
      eng._s88_process(block);
      const ptr = eng._s88_out_left() >> 2;
      out.set(eng.HEAPF32.subarray(ptr, ptr + block), pad + n);
    }
    return out;
  };

  const roll = dice(2026);
  const data = []; // [{ c, v }]
  const targets = [...EXT_NAMES.map(n => [n, true]), ...ANCHORS.map(n => [n, false])];
  console.log(`Rendering ${targets.length} instruments through shipped ui/s88engine.wasm...`);
  for (const [name, isExt] of targets) {
    const base = patchOf(name);
    if (!base) continue;
    const c = allNames.indexOf(name);
    if (c < 0) continue;
    const op = base.ops[0];
    const [lo, hi] = EXT_RANGES[name] || globalThis.S88ModelShapes.of(op)?.k || [44, 76];
    const nNotes = isExt ? 24 : (name === 'Trumpet' || name === 'Finger bass' ? 18 : 10);
    const augs = isExt ? 2 : 1;
    let added = 0;
    for (let i = 0; i < nNotes; ++i) {
      const p = structuredClone(base);
      const key = Math.round(lo + (hi - lo) * ((i + 0.5) / nNotes));
      const vel = [76, 96, 114][i % 3];
      // Stock on every fourth note, broader parameter variations on the others so veiled/varied settings stay recognizable.
      if (i % 4 !== 0) {
        const o = p.ops[0];
        if (name === 'Cornett') {
          o.pos = Math.round(54 + roll() * 64);
          o.posZ = Math.round(roll() * 80);
          o.damp = Math.round(12 + roll() * 68);
          o.posY = Math.round(54 + roll() * 18);
        } else if (name === 'Melodic tom') {
          o.pos = Math.round(32 + roll() * 86);
          o.posZ = Math.round(roll() * 60);
          o.fine = Math.round(-o.posZ * 1.5 + (roll() * 2 - 1) * 25);
        } else {
          if (Number.isFinite(o.pos)) o.pos = Math.round(Math.max(20, Math.min(122, o.pos + (roll() * 2 - 1) * 26)));
          if (Number.isFinite(o.damp)) o.damp = Math.round(Math.max(10, Math.min(88, o.damp + (roll() * 2 - 1) * 24)));
          if (Number.isFinite(o.posZ)) o.posZ = Math.round(Math.max(0, Math.min(80, o.posZ + (roll() * 2 - 1) * 35)));
          if (Number.isFinite(o.breath) && (name === 'Blown bottle' || name === 'Whistle' || name === 'Shehnai')) o.breath = Math.round(5 + roll() * 65);
        }
      }
      const y = renderNote(p, key, vel, name === 'Melodic tom' || name === 'Taiko' ? 1.2 : 1.0);
      const found = N.find(y, SR).find(q => !q.why) || { start: 0.2, end: 1.2, key, cents: 0, sustained: name !== 'Melodic tom' && name !== 'Taiko' };
      // Keep the true pitch when hearing drum/bass models whose modes can confuse raw YIN.
      const note = { ...found, key: found.key ?? key };
      for (const v of rows(y, note, roll, augs)) { data.push({ c, v }); ++added; }
    }
    if (isExt || name === 'Trumpet' || name === 'Finger bass') console.log(`  ${name.padEnd(18)} ${added} frames`);
  }

  const byClass = Array.from({ length: C }, () => []);
  for (const d of data) byClass[d.c].push(d.v);
  const extIdx = EXT_NAMES.map(n => allNames.indexOf(n)).filter(c => byClass[c].length);
  const ancIdx = ANCHORS.map(n => allNames.indexOf(n)).filter(c => c >= 0 && byClass[c].length);
  // Precompute frozen base features (h0 and o0) for every sample once.
  const zOf = v => Float64Array.from(v, (q, i) => Math.max(-4, Math.min(4, (q - cur.mean[i]) / cur.sd[i])));
  const pre = byClass.map(list => list.map(v => {
    const z = zOf(v), h0 = new Float64Array(H0), o0 = new Float64Array(C0);
    for (let j = 0; j < H0; ++j) { let s = baseB1[j]; for (let i = 0; i < F; ++i) s += baseW1[j * F + i] * z[i]; h0[j] = s > 0 ? s : 0; }
    for (let c = 0; c < C0; ++c) { let s = baseB2[c]; for (let j = 0; j < H0; ++j) s += baseW2[c * H0 + j] * h0[j]; o0[c] = s; }
    return { z, h0, o0 };
  }));

  // Trainable parameters: new hidden layer (H1 x F, H1) and new output rows (C1 x H, C1).
  const some = (n, k) => Float64Array.from({ length: n }, () => (roll() + roll() + roll() - 1.5) * k);
  const P = [some(H1 * F, 0.8 / Math.sqrt(F)), new Float64Array(H1), some(C1 * H, 0.4 / Math.sqrt(H)), new Float64Array(C1)];
  const m = P.map(a => new Float64Array(a.length)), v = P.map(a => new Float64Array(a.length)), g = P.map(a => new Float64Array(a.length));
  const steps = 4500, batch = 64, decay = 8e-4;
  for (let t = 1; t <= steps; ++t) {
    g.forEach(a => a.fill(0));
    for (let b = 0; b < batch; ++b) {
      // Half extended classes, half anchor negatives (with extra draws on Trumpet and Finger bass).
      let c;
      if (b % 2 === 0) c = extIdx[Math.floor(roll() * extIdx.length)];
      else if (roll() < 0.14) c = allNames.indexOf(roll() < 0.5 ? 'Trumpet' : 'Finger bass');
      else c = ancIdx[Math.floor(roll() * ancIdx.length)];
      const list = pre[c], item = list[Math.floor(roll() * list.length)];
      const z = new Float64Array(F), h = new Float64Array(H), o = new Float64Array(C), e1 = new Float64Array(H1);
      for (let i = 0; i < F; ++i) z[i] = Math.max(-4, Math.min(4, item.z[i] + 0.15 * (roll() + roll() - 1)));
      h.set(item.h0, 0);
      for (let j = 0; j < H1; ++j) { let s = P[1][j]; for (let i = 0; i < F; ++i) s += P[0][j * F + i] * z[i]; h[H0 + j] = s > 0 && roll() > 0.1 ? s / 0.9 : 0; }
      o.set(item.o0, 0);
      for (let k = 0; k < C1; ++k) { let s = P[3][k]; for (let j = 0; j < H; ++j) s += P[2][k * H + j] * h[j]; o[C0 + k] = s; }
      const prob = G.softmax(o);
      for (let k = 0; k < C1; ++k) {
        const target = (C0 + k === c) ? 0.98 : 0.0;
        const d = prob[C0 + k] - target;
        g[3][k] += d;
        for (let j = 0; j < H; ++j) {
          g[2][k * H + j] += d * h[j];
          if (j >= H0) e1[j - H0] += d * P[2][k * H + j];
        }
      }
      for (let j = 0; j < H1; ++j) if (h[H0 + j] > 0) {
        g[1][j] += e1[j];
        for (let i = 0; i < F; ++i) g[0][j * F + i] += e1[j] * z[i];
      }
    }
    const rate = 0.005 * (1 - 0.92 * t / steps);
    P.forEach((p, k) => {
      const cap = k === 0 ? 127 * s1 : k === 2 ? 127 * s2 : 1e9;
      for (let i = 0; i < p.length; ++i) {
        const d = g[k][i] / batch;
        m[k][i] = 0.9 * m[k][i] + 0.1 * d;
        v[k][i] = 0.999 * v[k][i] + 0.001 * d * d;
        p[i] -= rate * (m[k][i] / (1 - 0.9 ** t) / (Math.sqrt(v[k][i] / (1 - 0.999 ** t)) + 1e-8) + (k % 2 ? 0 : decay * 10 * p[i]));
        if (p[i] > cap) p[i] = cap; else if (p[i] < -cap) p[i] = -cap;
      }
    });
  }

  // Reassemble bit-exact base int8 weights + newly trained rows under the exact base scales.
  const q = (val, sc) => Math.max(-127, Math.min(127, Math.round(val / sc)));
  const w1 = new Int8Array(H * F);
  w1.set(oldW1.subarray(0, H0 * F), 0);
  for (let i = 0; i < H1 * F; ++i) w1[H0 * F + i] = q(P[0][i], s1);
  const w2 = new Int8Array(C * H);
  for (let c = 0; c < C0; ++c) for (let j = 0; j < H0; ++j) w2[c * H + j] = oldW2[c * cur.hidden + j];
  for (let k = 0; k < C1; ++k) for (let j = 0; j < H; ++j) w2[(C0 + k) * H + j] = q(P[2][k * H + j], s2);
  const round = l => Array.from(l, x => +x.toFixed(3));
  const net = {
    names: allNames,
    hidden: H,
    trust: cur.trust,
    mean: cur.mean,
    sd: cur.sd,
    one: { scale: s1, w: Buffer.from(w1.buffer).toString('base64'), b: [...cur.one.b.slice(0, H0), ...round(P[1])] },
    two: { scale: s2, w: Buffer.from(w2.buffer).toString('base64'), b: [...cur.two.b.slice(0, C0), ...round(P[3])] }
  };
  writeFileSync(NET, `// Written by tools/fit/guess.mjs (base from LEARN, extended by \`node tools/fit/guess.mjs extend\`): the weights of ui/fit-guess.js.\n(function (root) { root.S88FitGuessNet = ${JSON.stringify(net)};\nif (typeof module !== 'undefined') module.exports = root.S88FitGuessNet; })(typeof window !== 'undefined' ? window : globalThis);\n`);
  console.log(`Extended ${C0} -> ${C} classes (${H0} -> ${H} hidden): ${statSync(NET).size} bytes`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, a, b] = process.argv.slice(2), show = process.argv.includes('--table');
  if (what === 'hear') await hear(+(a || 0), +(b || 1));
  else if (what === 'learn') {
    const net = learn([...kept('learn'), ...kept('models')]);
    writeFileSync(NET, `// Written by tools/fit/guess.mjs, from recordings that are not here: the weights of ui/fit-guess.js.\n(function (root) { root.S88FitGuessNet = ${JSON.stringify(net)};\nif (typeof module !== 'undefined') module.exports = root.S88FitGuessNet; })(typeof window !== 'undefined' ? window : globalThis);\n`);
    console.log(`${statSync(NET).size} bytes`);
  } else if (what === 'extend') await extend();
  else if (what === 'judge') { const t = tally(trials(kept('judge')), order(G.unpack(require(NET)))); console.log(t.says); if (show) { console.log(table(t.by)); console.log(sureness(trials(kept('judge')), () => G.unpack(require(NET)))); } }
  else if (what === 'cross') {
    // (an instrument with one library only is judged when that one is left out: only the models have told of it)
    const all = kept('learn'), models = kept('models'), folds = 5, list = [], nets = new Map();
    for (let f = 0; f < folds; ++f) {
      const out = s => { const l = [...new Set(all.filter(q => q.name === s.name).map(q => q.library))]; return l.length > 1 && l.indexOf(s.library) % folds === f; }, net = G.unpack(learn([...all.filter(s => !out(s)), ...models]));
      for (const t of trials(all.filter(out))) { nets.set(t, net); list.push(t); }
    }
    const t = tally(list, q => order(nets.get(q))(q)); console.log(t.says); console.log(sureness(list, q => nets.get(q))); if (show) console.log(table(t.by));
  } else console.log('hear | cross | learn | extend | judge');
}
