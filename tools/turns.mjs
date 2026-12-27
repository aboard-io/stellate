// What a hand does to a setting while a sound is held, and how much of what is heard is neither the sound nor the setting's own
// movement: the clicks and the buzz of a value that arrives in steps.
//   S88_ENGINE_DIR=build/all node tools/turns.mjs [part of a name] [--rate 20,60] [--part 0/3] [--wav DIR] [--json FILE] [--top 40]
// Each setting goes slowly from end to end and back, then is flicked, in the steps the page sends (60 a second; 20 is what the page
// sends at most: ui/bridge.js, M.commit). The same movement put in every 16 samples is what it is measured against.
// The held sound's partials are all multiples of 220 Hz, so what lies between them (60 Hz and more from each) is the step's own.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url), offline = require('./spl-engine.js');
export const RATE = 48000, BLOCK = 128, LEAD = 0.35;

/** 0 to 1 as a hand moves it: up and down slowly, then flicked up and back, twice */
const TURN = [[0, 0], [0.45, 1], [0.9, 0], [0.96, 0], [1.03, 1], [1.12, 1], [1.19, 0], [1.26, 0], [1.31, 0.7], [1.36, 0.2]];
export const SECS = 1.45;
const at = t => { for (let i = 1; i < TURN.length; ++i) if (t < TURN[i][0]) { const [a, x] = TURN[i - 1], [b, y] = TURN[i]; return x + (y - x) * (t - a) / (b - a); } return TURN.at(-1)[1]; };

const env = { a: 5, d: 10, s: 100, r: 50 }, osc = o => ({ type: 'OSC', wave: 2, ratio: 3, fixed: 1, hz: 440, level: 60, unison: 1, detune: 0, vel: 0, env, ...o });
/** two saws, a fifth apart and a little to each side; or two sines */
export const held = (kind = 'chord', more = {}) => ({ name: 'HELD', algo: 11, filter: 0, cut: 90, res: 40, fshape: 64, keytrack: 0, fenv: 0, drive: 0, slop: 0, width: 0, level: 80, accent: 0,
  ops: [osc({ hz: 440, pan: -45, wave: kind === 'tone' ? 0 : 2 }), osc({ hz: 660, pan: 45, wave: kind === 'tone' ? 0 : 2 }), { type: 'OFF' }, { type: 'OFF' }], ...more });
export const song = (track = {}, more = {}) => ({ v: 4, name: 'HELD', bpm: 120, seed: 7, key: 9, scale: 'MINOR', master: 70, mix: { limiter: 0, comp: 0, monoBass: 0, dither: 0, glue: 0, tape: 0, consoleOn: 0 },
  tracks: [{ name: 'HELD', mode: 0, level: 80, pan: 0, sends: [0, 0, 0], inserts: [], patch: held(), patterns: [{ name: 'A', len: 128, notes: [{ s: 0, n: 57, l: 128, v: 100 }] }], ...track }],
  scenes: [{ id: 's', name: 'S', pats: [0] }], sections: [{ scene: 's', bars: 8 }], ...more });

/** every setting of a mix and a sound that goes from one end to the other without a step: { name, song, path, lo, hi } */
export function settings(M) {
  const out = [], add = (name, s, path, lo, hi, o = {}) => out.push({ name, song: s, path, lo, hi, ...o });
  const smooth = q => !q.list;
  for (const T of M.INSERT_TYPES) {
    if (T.idle || ['OFF', 'USER', 'SURGICAL EQ', 'FURNACE', 'PITCH FIX'].includes(T.name)) continue;
    const x = () => ({ type: T.name, p: T.params.map(q => q.def), mix: T.mix ?? 100, mode: 0, on: 1, ...(T.name === 'VOCODER' ? { key: 1 } : {}) });
    const s = p => { const S = song({ inserts: [{ ...x(), p }] }); if (T.name === 'VOCODER') S.tracks.push({ ...structuredClone(S.tracks[0]), inserts: [], level: 0 }); if (S.tracks[1]) S.scenes[0].pats = [0, 0]; return S; };
    const def = T.params.map(q => q.def);
    if (T.name === 'MULTIMODE') {
      T.modes.forEach((m, k) => { for (const q of [0, 1, 2]) { const S = s([55, 45, 50, 0]); S.tracks[0].inserts[0].mode = k; if (!M.insertUses || M.insertUses(S.tracks[0].inserts[0], T.params[q].id)) add(`MULTIMODE ${m} ${T.params[q].label}`, S, ['tracks', 0, 'inserts', 0, 'p', q], 5, 95); } });
      add('MULTIMODE DRIVE', s([55, 45, 50, 0]), ['tracks', 0, 'inserts', 0, 'p', 3], 0, 100);
      continue;
    }
    T.params.forEach((q, i) => { if (smooth(q)) add(`${T.name} ${q.label}`, s(def), ['tracks', 0, 'inserts', 0, 'p', i], q.min ?? 0, q.max ?? 100); });
    add(`${T.name} MIX`, s(def), ['tracks', 0, 'inserts', 0, 'mix'], 0, 100);
  }
  { // SURGICAL EQ: its first band (on, a bell), and its trim
    const S = () => { const p = Array(100).fill(undefined).map((_, q) => q % 10 ? [0, 50, 30, 0, 0, 60, 50, 50, 50, 100][q % 10] : 0); p[0] = 1; p[1] = 50; p[2] = 75; return song({ inserts: [{ type: 'SURGICAL EQ', p, mix: 100, on: 1 }] }); };
    const T = M.INSERT_TYPES.find(t => t.name === 'SURGICAL EQ');
    T.params.slice(0, 10).forEach((q, i) => { if (!q.list && i) add('SURGICAL EQ ' + (q.label || i), S(), ['tracks', 0, 'inserts', 0, 'p', i], q.min ?? 0, q.max ?? 100); });
  }
  // (each effect written in SPL, as the machine that runs them plays it: the built-in ones' twins, and those that are only SPL)
  for (const [name, prog] of Object.entries({ ...globalThis.window.S88Micro.PORTED, ...globalThis.window.S88Micro.OWN })) prog.knobs.forEach((k, i) => {
    if (!new RegExp(`^\\s*control ${k} "[^"]*" (linear|exp|powers)`, 'm').test(prog.spl)) return;
    add(`SPL ${name} ${k}`, song({ inserts: [{ type: 'USER', prog: 0, p: Array.from({ length: 16 }, (_, q) => prog.defaults[q] ?? 50), mix: 100, on: 1 }] }, { micro: [prog] }), ['tracks', 0, 'inserts', 0, 'p', i], 0, 100);
  });
  for (const [type, names] of Object.entries(M.FX_PARAMS)) {
    if (type === 'OFF' || !names) continue;
    const S = () => song({ sends: [100, 0, 0], level: 40 }, { fx: [{ type, p: [50, 50, 50, 50], ret: 90, sync: 0 }, { type: 'OFF', p: [50, 50, 50, 50], ret: 0 }, { type: 'OFF', p: [50, 50, 50, 50], ret: 0 }] });
    const listed = (M.PACK[type] || M.LIB_INSERTS?.[type])?.params || [];
    names.forEach((n, i) => { if (n && !listed[i]?.list) add(`send ${type} ${n}`, S(), ['fx', 0, 'p', i], 0, 100); });
    if (type === 'HALL') { add('send RETURN', S(), ['fx', 0, 'ret'], 0, 100); add('track SEND', S(), ['tracks', 0, 'sends', 0], 0, 100); }
  }
  const EQ = { low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0, mid2: 64, mid2F: 70, mid2Q: 51, top: 0 }, moved = { low: 100, mid: 105, high: 20, mid2: 25, cut: 40, top: 60, on: 1 };
  for (const k of Object.keys(EQ)) {
    const up = k.startsWith('mid2') ? 'mid2' : k.startsWith('low') ? 'low' : k.startsWith('high') ? 'high' : k.startsWith('mid') ? 'mid' : k, e = { ...EQ, on: 1, [up]: moved[up] };
    add('track EQ ' + k, song({ eq: { ...e } }), ['tracks', 0, 'eq', k], 0, 127); add('master EQ ' + k, song({}, { mix: { ...song().mix, eq: { ...e } } }), ['mix', 'eq', k], 0, 127);
  }
  add('group EQ mid', song({ out: 1 }, { groups: [{ ...M.GROUP_DEFAULTS(0), eq: { ...EQ, on: 1, mid: 105 } }] }), ['groups', 0, 'eq', 'mid'], 0, 127);
  for (const [k, lo, hi] of [['level', 0, 127], ['pan', -100, 100], ['width', 0, 200], ['vecX', 0, 100], ['vecY', 0, 100]]) add('track ' + k.toUpperCase(), song(k.startsWith('vec') ? { vecOn: 1, vecX: 50, vecY: 50 } : {}), ['tracks', 0, k], lo, hi);
  for (const [k, lo, hi] of [['level', 0, 127], ['pan', -100, 100], ['vca', 0, 100]]) add('group ' + k.toUpperCase(), song({ out: 1, vca: k === 'vca' ? 1 : 0 }, { groups: [{ ...M.GROUP_DEFAULTS(0) }] }), ['groups', 0, k], lo, hi);
  add('group WIDER WIDTH', song({ out: 1 }, { groups: [{ ...M.GROUP_DEFAULTS(0), inserts: [{ type: 'WIDER', p: [70, 40, 0, 30], mix: 100, on: 1 }] }] }), ['groups', 0, 'inserts', 0, 'p', 0], 0, 100);
  add('master WIDER WIDTH', song({}, { mix: { ...song().mix, inserts: [{ type: 'WIDER', p: [70, 40, 0, 30], mix: 100, on: 1 }] } }), ['mix', 'inserts', 0, 'p', 0], 0, 100);
  for (const [k, lo, hi, o] of [['gain', -24, 12], ['width', 0, 200], ['monoHz', 40, 300, { monoBass: 1 }], ['glue', 0, 100], ['tape', 0, 100], ['ceiling', -12, 0, { limiter: 1 }], ['consoleDrive', 0, 100, { consoleOn: 1 }],
    ['busThr', -40, 0, { bus: 1 }], ['busRatio', 1.5, 10, { bus: 1, busThr: -30 }], ['busMake', 0, 12, { bus: 1 }], ['busMix', 0, 100, { bus: 1, busThr: -30 }], ['busHp', 20, 300, { bus: 1, busThr: -30 }]])
    add('mix ' + k, song({}, { mix: { ...song().mix, ...M.BUS_DEFAULTS?.(), gain: 0, width: 100, ...o } }), ['mix', k], lo, hi);
  add('MASTER', song(), ['master'], 0, 127);
  const patch = p => song({ patch: held('chord', p) });
  M.FILTERS.forEach((name, k) => {
    if (!k) return;
    for (const [id, key, lo, hi] of [['cutoff', 'cut', 10, 120], ['res', 'res', 0, 120], ['shape', 'fshape', 0, 127]]) if (M.filterUses(k, id)) add(`filter ${name} ${id}`, patch({ filter: k, cut: 80, res: 60 }), ['tracks', 0, 'patch', key], lo, hi);
  });
  for (const [k, lo, hi, p] of [['drive', 0, 127, { filter: 1 }], ['push', -24, 24, { filter: 1, filter2: 4, cut2: 40 }], ['cut2', 10, 120, { filter: 1, filter2: 2, cut2: 70, res2: 60, cut: 127 }], ['level', 0, 127, {}], ['gain', -24, 12, {}], ['width', 0, 100, {}], ['crush', 0, 127, {}], ['age', 0, 127, {}]])
    add('sound ' + k, patch(p), ['tracks', 0, 'patch', k], lo, hi);
  for (const [k, lo, hi, o] of [['level', 0, 127, {}], ['pan', -100, 100, {}], ['pw', 5, 95, { wave: 3 }], ['detune', 0, 50, { unison: 3 }], ['fine', -40, 40, {}], ['sub', 0, 100, {}], ['pos', 0, 127, { type: 'TABLE', table: 'BASICS' }], ['posY', 0, 127, { type: 'TABLE', table: 'BASICS' }]])
    { const P = held(); P.ops[0] = { ...P.ops[0], ...o }; add('operator ' + k, song({ patch: P }), ['tracks', 0, 'patch', 'ops', 0, k], lo, hi); }
  { const P = held('tone', { algo: 0 }); P.ops[0] = osc({ wave: 0, hz: 220, level: 60 }); P.ops[1] = osc({ wave: 0, hz: 220, level: 40 }); add('operator FM level', song({ patch: P }), ['tracks', 0, 'patch', 'ops', 1, 'level'], 0, 100); }
  return out;
}

/** the setting turned: what is heard, from the hand's first touch. every: samples between two of its steps */
export function turn(e, set, every, n = BLOCK) {
  const S = structuredClone(set.song), put = (o, path, v) => { let j = o; for (const k of path.slice(0, -1)) j = j[k] ??= {}; j[path.at(-1)] = v; };
  put(S, set.path, set.lo);
  e.call('stop'); e.call('setSong', JSON.stringify(S)); e.call('transport', { mode: 'SONG' }); e.call('locate', 0); e.call('play');
  const put1 = v => e.call('setValues', [[set.path, v]]) !== false || e.call('editSong', [[set.path, v]]) !== false; // (the road the page takes: ui/bridge.js, isMixPath)
  const total = Math.round((LEAD + SECS) * RATE / BLOCK) * BLOCK, L = new Float32Array(total), R = new Float32Array(total), from = LEAD * RATE;
  let next = from, was = set.lo;
  for (let i = 0; i < total; i += n) {
    if (i >= next) {
      const v = set.lo + (set.hi - set.lo) * at((i - from) / RATE);
      if (v !== was) { if (!put1(v)) throw new Error('refused: ' + set.name); was = v; }
      while (next <= i) next += every;
    }
    const [l, r] = e.process(n); L.set(l.subarray(0, n), i); R.set(r.subarray(0, n), i);
  }
  return { L, R };
}

const N = 4096, win = Float64Array.from({ length: N }, (_, i) => { const x = 2 * Math.PI * i / N; return 0.35875 - 0.48829 * Math.cos(x) + 0.14128 * Math.cos(2 * x) - 0.01168 * Math.cos(3 * x); });
const cs = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), sn = Float64Array.from({ length: N / 2 }, (_, i) => Math.sin(2 * Math.PI * i / N));
function fft(a, b) {
  for (let i = 1, j = 0; i < N; ++i) { let k = N >> 1; for (; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) { let t = a[i]; a[i] = a[j]; a[j] = t; t = b[i]; b[i] = b[j]; b[j] = t; } }
  for (let s = 2; s <= N; s <<= 1) for (let h = s >> 1, q = N / s, i = 0; i < N; i += s) for (let k = 0; k < h; ++k) {
    const c = cs[k * q], d = -sn[k * q], p = i + k, r = p + h, x = a[r] * c - b[r] * d, y = a[r] * d + b[r] * c; a[r] = a[p] - x; b[r] = b[p] - y; a[p] += x; b[p] += y; }
}
const BETWEEN = Array.from({ length: N / 2 }, (_, k) => k).filter(k => { const hz = k * RATE / N, off = Math.abs(hz - 220 * Math.round(hz / 220)); return hz > 30 && off >= 60; });
/** the energy between the partials, a frame each 21 ms, and of all: the two sides together */
export function between({ L, R }) {
  const out = [], all = [], from = Math.round((LEAD - 0.02) * RATE);
  for (let i = from; i + N <= L.length; i += N / 4) {
    const a = new Float64Array(N), b = new Float64Array(N); let e = 0, z = 0;
    for (let j = 0; j < N; ++j) { a[j] = L[i + j] * win[j]; b[j] = R[i + j] * win[j]; }
    fft(a, b); // (left as the real part, right as the imaginary: their powers add in a bin and its mirror)
    for (let k = 1; k < N / 2; ++k) z += a[k] ** 2 + b[k] ** 2 + a[N - k] ** 2 + b[N - k] ** 2;
    for (const k of BETWEEN) e += a[k] ** 2 + b[k] ** 2 + a[N - k] ** 2 + b[N - k] ** 2;
    out.push(e); all.push(z);
  }
  return { out, all };
}
const db = x => 10 * Math.log10(Math.max(1e-12, x)), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
/** the steps' own, in dB under the held sound: what is between the partials beyond what the smooth movement has there */
export function score(hand, smooth) {
  const a = between(hand), b = between(smooth), loud = Math.max(1e-9, mean(b.all));
  // (the hand's last step is only known when the next one comes, so its movement is up to a step behind the smooth one's: each moment is
  // held against the loudest of the smooth movement's from 85 ms before it to 21 after)
  const over = a.out.map((e, i) => Math.max(0, e - 1.5 * Math.max(...b.out.slice(Math.max(0, i - 4), i + 2))));
  return { steps: db(mean(over) / loud), worst: db(Math.max(...over) / loud), hand: db(mean(a.out) / loud), smooth: db(mean(b.out) / loud) };
}

export function wav(file, { L, R }) {
  let top = 0; for (const x of [L, R]) for (const v of x) top = Math.max(top, Math.abs(v)); const g = 0.7 / (top || 1);
  const n = L.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; ++i) { b.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4); b.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4); }
  writeFileSync(file, b);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
  const rates = opt('--rate', '20,60').split(',').map(Number), dir = opt('--wav'), json = opt('--json'), top = +opt('--top', 400), [part, parts] = opt('--part', '0/1').split('/').map(Number);
  const H = require('../tests/headless.js').boot(); await H.ready;
  const all = settings(H.M || globalThis.window.S88).filter(s => !args.length || args.some(a => s.name.toLowerCase().includes(a.toLowerCase()))).filter((_, i) => i % parts === part), e = await offline(RATE), rows = [];
  for (const s of all) {
    const row = { name: s.name };
    try {
      const smooth = turn(e, s, 16, 16);
      for (const rate of rates) {
        const hand = turn(e, s, RATE / rate); row[rate] = score(hand, smooth);
        if (dir) wav(`${dir}/${s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${rate}.wav`, hand);
      }
    } catch (err) { row.err = String(err.message || err); }
    rows.push(row);
    if (json) writeFileSync(json, JSON.stringify(rows));
  }
  table(rows, rates).slice(0, top + 1).forEach(l => console.log(l));
  process.exit(0);
}
/** the rows as lines, the worst first */
export function table(rows, rates) {
  const f = v => v.toFixed(0).padStart(5), worst = r => r.err ? 0 : Math.max(...rates.map(q => r[q].worst));
  return [`${rows.length} settings. dB under the held sound, for ${rates.join(' and ')} steps a second: the worst 85 ms, the whole movement, and all there is between the partials; then the same of a smooth movement`,
    ...rows.sort((a, b) => worst(b) - worst(a)).map(r => r.name.padEnd(34) + (r.err || rates.map(q => `${f(r[q].worst)} ${f(r[q].steps)} ${f(r[q].hand)}`).join('   ') + '   ' + f(r[rates[0]].smooth)))];
}
