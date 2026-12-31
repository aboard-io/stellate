// The modular racks, audited (docs/SIGNAL-CHAIN.md, "Modular"): how a rack mixes inside itself and how it reaches the DAW's
// mixer, through the browser's engine (ui/s88engine.wasm, so build that first). The same kind of checks as s88chain: a
// number against a limit; ERR fails the run, COLOUR is printed.
//   node tools/rack-audit.mjs [START OF A NAME]      cord, mix, alias, loop, route, factory (factory plays every rack: a minute)
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const require = createRequire(import.meta.url), H = require('../tests/headless.js').boot();
await H.ready;
const { S88App: A, S88C: C, S88Racks: R, S88Doc: Doc, S88Hosts } = window, M = H.M, SR = 48000, root = new URL('../', import.meta.url);
const Engine = require('../ui/s88engine.js'), wasm = readFileSync(new URL('ui/s88engine.wasm', root));
const only = process.argv[2] || '', wants = part => !only || part.startsWith(only) || only.startsWith(part);
let checks = 0, missed = 0, colours = 0;
const line = (kind, name, v, sign, lim, unit, what, room) => console.log(kind.padEnd(7) + name.padEnd(26) + v.toFixed(2).padStart(8) + ' ' + unit.padEnd(5) + sign + ' ' + lim.toFixed(2).padStart(8) + ('+' + room.toFixed(2)).replace('+-', '-').padStart(10) + '  ' + what);
const atMost = (name, v, lim, unit, what, colour = false) => {
  if (only && !name.startsWith(only)) return;
  ++checks; const ok = v <= lim; if (!ok) { if (colour) ++colours; else ++missed; }
  line(ok ? 'pass' : colour ? 'colour' : 'MISS', name, v, '<=', lim, unit, what, lim - v);
};
const say = (name, v, unit, what) => { if (!only || name.startsWith(only)) console.log('       ' + name.padEnd(26) + v.toFixed(2).padStart(8) + ' ' + unit.padEnd(5) + ''.padStart(21) + '  ' + what); };

// ---- the engine
const engine = async song => {
  const m = await Engine({ wasmBinary: wasm, print() {}, printErr() {} }); m._s88_init(SR, 128);
  const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  const call = (cmd, ...a) => { const p = str(cmd), q = str(JSON.stringify(a)); m._s88_call(p, q); m._free(p); m._free(q); };
  const play = secs => { const n = Math.round(secs * SR / 128), L = new Float32Array(n * 128), Rt = new Float32Array(n * 128);
    for (let b = 0; b < n; ++b) { m._s88_process(128); const p = m._s88_out_left() >> 2, q = m._s88_out_right() >> 2; L.set(m.HEAPF32.subarray(p, p + 128), b * 128); Rt.set(m.HEAPF32.subarray(q, q + 128), b * 128); }
    return { L, R: Rt }; };
  call('setSong', JSON.stringify(S88Hosts.expand(song)), 1); play(0.02);
  return { call, play };
};
const bare = song => { song.mix = { ...song.mix, consoleDrive: 0, gain: 0, comp: 0, limiter: 0, monoBass: 0, glue: 0, tape: 0, bits: 16, dither: 0 }; return song; };
const hear = async (song, { note = 57, secs = 1, skip = 0.5 } = {}) => { const e = await engine(song); e.call('noteOn', 1, note, 100); e.play(skip); const y = e.play(secs); if (!(rms(y.L) > 1e-7)) throw new Error('nothing was heard: the check would mean nothing'); return y; };

// ---- a rack: from its script's lines, or straight from nodes [id, type, settings] and cables [from, out, to, in]
const scripted = async (body, use) => {
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  const r = await A.splRun(use.map(u => 'use "' + u + '"\n').join('') + 'track.select track=1\nlet r = rack("T")\n' + body + '\nplay(r, 600)\n'); H.frames(1);
  if (!r.ok) throw new Error('line ' + r.line + ': ' + r.error + '\n' + body);
  const e = M.song.micro.at(-1); if (e.error) throw new Error(e.error);
  return H.clone(M.song);
};
const EMPTY = await scripted('let m = module(r, "M")\nlet n = node(m, "n", "NOISE", {}, {}, {})\nwire(n, "out", 0)', ['racks']);
/** the design of SONG played at GAIN, its JUICE off, past the track's own filter unless FILTER */
const plain = (song, gain, filter = 0) => { const e = song.micro.at(-1); e.gain = gain; e.juice = 0; if (e.graph) e.graph.juice = 0; song.tracks[1].patch.filter = filter; song.tracks[1].sends = [0, 0, 0]; return bare(song); };
const rack = (nodes, wires, gain = 0.05, filter = 0) => {
  const g = { knobs: ['A', 'B', 'C', 'D'], defaults: [0, 50, 50, 50], wires: wires.map(([from, out, to, i]) => ({ from, out, to, in: i })),
    nodes: [['in', 'IN'], ['out', 'OUT'], ...nodes].map(([id, type, p]) => ({ id, type, x: 0, y: 0, p: p || {}, ...(type === 'IN' || type === 'OUT' ? {} : { mod: 'M' }) })) };
  const song = H.clone(EMPTY), at = song.micro.length - 1, e = R.entry(g, 'T', '', gain); if (e.error) throw new Error(e.error);
  song.micro[at] = { ...song.micro[at], ...e }; return plain(song, gain, filter);
};
const BOTH = id => [[id, 0, 'out', 'L'], [id, 0, 'out', 'R']], TONE = [['ph', 'SINE']], KEY = [['in', 'L', 'ph', 0]];

// ---- measures
const db = x => 20 * Math.log10(Math.max(x, 1e-15)), rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length), peak = x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const hz = n => 440 * 2 ** ((n - 69) / 12), size = (x, f) => { const N = x.length; let c = 0, s = 0; for (let i = 0; i < N; ++i) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N), a = 2 * Math.PI * f * i / SR; c += w * x[i] * Math.cos(a); s += w * x[i] * Math.sin(a); } return Math.hypot(c, s) * 4 / N; };
const spectrum = x => { // Blackman-Harris, 32768 points: powers
  const N = 32768, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0, j = 0; i < N; ++i) { const t = 2 * Math.PI * i / N; re[j] = x[i] * (0.35875 - 0.48829 * Math.cos(t) + 0.14128 * Math.cos(2 * t) - 0.01168 * Math.cos(3 * t)); let b = N >> 1; while (j & b) { j ^= b; b >>= 1; } j |= b; }
  for (let len = 2; len <= N; len <<= 1) { const h = len >> 1; for (let k = 0; k < h; ++k) { const a = -2 * Math.PI * k / len, c = Math.cos(a), s = Math.sin(a); for (let i = k; i < N; i += len) { const xr = re[i + h] * c - im[i + h] * s, xi = re[i + h] * s + im[i + h] * c; re[i + h] = re[i] - xr; im[i + h] = im[i] - xi; re[i] += xr; im[i] += xi; } } }
  return Float64Array.from({ length: N / 2 }, (_, i) => re[i] ** 2 + im[i] ** 2);
};
/** what under 16 kHz is on none of F's multiples, against all that is, dB */
const strange = (x, f) => { const p = spectrum(x), bin = SR / 32768; let on = 0, off = 0; for (let i = Math.ceil(20 / bin); i < 16000 / bin; ++i) { const h = i * bin / f, near = Math.abs(h - Math.round(h)) * f / bin < 7; if (near) on += p[i]; else off += p[i]; } return 10 * Math.log10(off / on); };
const biquad = (x, b, a) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return Float64Array.from(x, v => { const y = b[0] * v + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; }); };
const weigh = x => biquad(biquad(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, 0.73248077421585]), [1, -2, 1], [-1.99004745483398, 0.99007225036621]);
/** the loudest 400 ms, LUFS */
const loudest = y => { const l = weigh(y.L), r = weigh(y.R); let most = 0; for (let i = 0; i + 19200 <= l.length; i += 4800) { let s = 0; for (let k = i; k < i + 19200; ++k) s += l[k] * l[k] + r[k] * r[k]; most = Math.max(most, s / 19200); } return -0.691 + 10 * Math.log10(most + 1e-15); };
/** how late B is against A, samples */
const later = (a, b, most = 600) => { let best = 0, at = 0; for (let d = -most; d <= most; ++d) { let s = 0; for (let i = 4000; i < 24000; ++i) s += a[i] * b[i + d]; if (Math.abs(s) > Math.abs(best)) { best = s; at = d; } } return at; };

console.log('       ' + 'check'.padEnd(26) + 'measured'.padStart(8) + '      ' + 'limit'.padStart(11) + 'room'.padStart(10));

// ================================================================ 1. what a cord carries: the same size from every family?
if (wants('cord')) {
  const cases = [['921', 'cabinet', 'let v = vco921(r, "V", 1)', 'v'], ['921b', 'cabinet', 'let v = osc921b(r, "V", 1)', 'v'], ['1004', 'matrix-sound', 'let v = osc1004(r, "V", 1)', 'v'], ['west 258', 'west200', 'let v = osc258(r, "V")', 'v'], ['euro', 'euro-sources', 'let v = oscillator(r, "V", 1)', 'v'], ['east', 'east', 'let v = oscillator(r, "V", 1)', 'v']];
  const all = [];
  for (const [name, use, make] of cases) {
    const song = await scripted(make + '\nlet m = module(r, "M")\nlet n = node(m, "n", "NOISE", {}, {}, {})\nwire(n, "out", 0)', [use]), g = song.micro.at(-1).graph;
    for (const mod of R.rackOf(g).modules) for (const o of mod.jacks.filter(j => j.dir === 'out')) {
      if (!/^(SAW|SQUARE|SQ|PULSE|TRI|TRIANGLE|SINE|SIN|RAMP|OUT)\b/i.test(o.name)) continue;
      const h = JSON.parse(JSON.stringify(g)); h.wires = h.wires.filter(w => w.to !== 'out').concat([{ from: o.node, out: o.port, to: 'out', in: 'L' }, { from: o.node, out: o.port, to: 'out', in: 'R' }]);
      const s2 = H.clone(song), e = R.entry(h, 'T', '', 0.05); if (e.error) continue;
      s2.micro[s2.micro.length - 1] = { ...s2.micro.at(-1), ...e }; const y = (await hear(plain(s2, 0.05), { note: 45 })).L; if (peak(y) < 1e-5) continue;
      all.push([name + ' ' + o.name, peak(y), rms(y)]);
    }
  }
  const ref = peak((await hear(rack(TONE, [...KEY, ...BOTH('ph')]), { note: 45 })).L);
  for (const [n, p] of all) say('cord.' + n.replace(/ /g, '.').toLowerCase(), db(p / ref), 'dB', 'its peak against a sine of 1');
  if (all.length) atMost('cord.spread', db(Math.max(...all.map(a => a[1])) / Math.min(...all.map(a => a[1]))), 6, 'dB', 'the loudest oscillator jack against the quietest, all the families');
}

// ================================================================ 2. the mixers: sums, and what they add
if (wants('mix')) {
  const src = 'let mm = module(r, "SRC")\nlet s = node(mm, "s", "SINE", {}, {}, {})\ndesign.wire from="in" out=0 to=s in=0\n', out = j => `design.wire from=${j}.id out=${j}.port to="out" in=0\ndesign.wire from=${j}.id out=${j}.port to="out" in=1`, put = j => `design.wire from=s out=0 to=${j}.id in=${j}.port\n`;
  const ref = (await hear(rack(TONE, [...KEY, ...BOTH('ph')]))).L, f = hz(57);
  const all = [['cp3', 'cabinet-control', 'let x = mixercp3(r, "X")', 'x.in1', 'x.out', 0.5], ['984', 'cabinet-control', 'let x = matrix984(r, "X")', 'x.ina', 'x.out1', 1], ['995', 'cabinet-control', 'let x = attenuators995(r, "X")', 'x.in1', 'x.out1', 0.5],
    ['east', 'east', 'let x = mixer4(r, "X")', 'x.in1', 'x.out', 0], ['euro', 'euro-shapers', 'let x = mixer4(r, "X")', 'x.in1', 'x.out', 0], ['euro.stereo', 'euro-shapers', 'let x = stereomixer(r, "X")', 'x.in1', 'x.left', 0], ['227', 'west200-generators', 'let x = interface227(r, "X")', 'x.in1', 'x.out', 0.7]];
  for (const [name, use, make, i, o, want] of all) {
    const song = await scripted(make + '\n' + src + put(i) + out(o), use === 'racks' ? [use] : ['racks', use]), y = (await hear(plain(song, 0.05))).L, a = size(y, f), b = size(ref, f);
    const h = k => size(y, f * k) / a - size(ref, f * k) / b; const more = db(Math.max(...[2, 3, 4, 5].map(k => Math.abs(h(k)))));
    atMost('mix.' + name + '.adds', more, -80, 'dB', 'harmonics it adds to a sine of 1 at its first setting (as it comes: ' + db(a / b).toFixed(2) + ' dB' + (want ? ', its knob says ' + db(want).toFixed(2) : '') + ')');
    if (want) atMost('mix.' + name + '.gain', Math.abs(db(a / b / want)), 0.05, 'dB', 'its level against what its knob says');
  }
  // four sines of 1 at once, at LEVEL 1: a real console mixer rounds; does this one keep them apart?
  const four = [1, 1.25, 1.5, 1.75].map((r, k) => ['s' + k, 'LFO', { hz: 300 * r, depth: 1 }]), hzs = four.map((_, k) => ['h' + k, 'HERTZ', { hz: 300 * [1, 1.25, 1.5, 1.75][k] }]);
  const y = (await hear(rack([...four, ...hzs, ['a', 'ADD'], ['b', 'ADD'], ['c', 'ADD']], [...four.map((q, k) => ['h' + k, 0, 's' + k, 0]), ['s0', 0, 'a', 0], ['s1', 0, 'a', 1], ['s2', 0, 'b', 0], ['s3', 0, 'b', 1], ['a', 0, 'c', 0], ['b', 0, 'c', 1], ...BOTH('c')], 0.02), { secs: 1.5 })).L;
  atMost('mix.four.sines', strange(y, 75), -80, 'dB', 'four sines summed: what else is there');
  // the way out: the OUTPUT module's soft ceiling, and the track's own filter behind every rack
  const thd = async (song) => { const z = (await hear(song)).L; return db(Math.hypot(...[2, 3, 4, 5, 6, 7].map(k => size(z, f * k))) / size(z, f)); };
  const sat = async lv => thd(rack([...TONE, ['g', 'GAIN', { amt: lv }], ['o', 'SATURATE']], [...KEY, ['ph', 0, 'g', 0], ['g', 0, 'o', 0], ...BOTH('o')]));
  atMost('mix.output.6', await sat(0.5), -30, 'dB', "OUTPUT's ceiling, a sine at half: harmonics", true); atMost('mix.output.0', await sat(1), -20, 'dB', '... and at 1', true);
  for (const [n, on] of [['past', 0], ['through', 1]]) atMost('mix.voice.' + n, await thd(rack(TONE, [...KEY, ...BOTH('ph')], 1, on)), -50, 'dB', 'a sine as loud as a rack is printed, ' + n + " the track's own filter: harmonics", !!on);
  const first = firstFilter(); atMost('mix.voice.asked', first, 0, '', "is a rack put on a track with that filter on, unasked? (1: yes)", true);
}
function firstFilter() { // what a rack put on a track by the Studio's own command starts with
  const e = EMPTY.micro.at(-1), x = { t: 1, entry: { ...e }, graph: e.graph, op: { live: 1, a: 1, d: 1, s: 100, r: 1 }, patch: {}, inserts: [], notes: [], len: 16 };
  const op = R.mountOps(EMPTY, 1, x).find(o => JSON.stringify(o.path) === '["tracks",1,"patch"]'); if (!op) throw new Error('no patch in mountOps'); return op.value.filter ? 1 : 0;
}

// ================================================================ 3. false tones, played high (E6 and B7)
if (wants('alias')) {
  const V = (o, more = [], w = []) => [[['v', 'VCO', { hz: 1 }], ...more], [...w, ...BOTH(o)]];
  const cases = [
    ['saw', V('v'), -45], ['ladder', [[['v', 'VCO', { hz: 1 }], ['l', 'LADDER', { hz: 12, res: 0.6, drive: 4 }]], [['v', 0, 'l', 0], ...BOTH('l')]], -45],
    ['ladder.sine', [[...TONE, ['l', 'LADDER', { hz: 12000, res: 0.6, drive: 4 }]], [...KEY, ['ph', 0, 'l', 0], ...BOTH('l')]], -45],
    ['drive', [[...TONE, ['d', 'DRIVE', { drive: 6 }]], [...KEY, ['ph', 0, 'd', 0], ...BOTH('d')]], -45], ['output', [[...TONE, ['d', 'SATURATE']], [...KEY, ['ph', 0, 'd', 0], ...BOTH('d')]], -45],
    ['clip', [[...TONE, ['g', 'GAIN', { amt: 4 }], ['d', 'CLIP', { level: 1 }]], [...KEY, ['ph', 0, 'g', 0], ['g', 0, 'd', 0], ...BOTH('d')]], -45], ['fold', [[...TONE, ['d', 'FOLD', { fold: 4 }]], [...KEY, ['ph', 0, 'd', 0], ...BOTH('d')]], -45],
    ['pulse', [[['v', 'VCO', { hz: 1 }]], [['v', 'pulse', 'out', 'L'], ['v', 'pulse', 'out', 'R']]], -45], ['tri', [[['v', 'VCO', { hz: 1 }]], [['v', 'tri', 'out', 'L'], ['v', 'tri', 'out', 'R']]], -45],
    ['sync', [[['v', 'VCO', { hz: 1 }], ['w', 'VCO', { hz: 1.6 }]], [['v', 0, 'w', 'sync'], ...BOTH('w')]], -45], ['sync.pulse', [[['v', 'VCO', { hz: 1 }], ['w', 'VCO', { hz: 1.6 }]], [['v', 0, 'w', 'sync'], ['w', 'pulse', 'out', 'L'], ['w', 'pulse', 'out', 'R']]], -45], ['fm', [[...TONE, ['w', 'VCO', { hz: 1, depth: 2 }]], [...KEY, ['ph', 0, 'w', 'fm'], ...BOTH('w')]], -45],
  ];
  for (const [name, [n, w], lim] of cases) for (const note of [88, 107]) { const y = (await hear(rack(n, w), { note })).L; atMost('alias.rack.' + name + '.' + note, strange(y, hz(note)), lim, 'dB', { saw: 'a saw', pulse: 'a square', tri: 'a triangle', 'sync.pulse': 'a square at 1.6 synced to a saw', ladder: 'a saw through a ladder driven 4x', 'ladder.sine': 'a sine through a ladder driven 4x', drive: 'a sine into DRIVE at 6', output: "a sine of 1 into the OUTPUT's ceiling", clip: 'a sine clipped hard, 4 times over', fold: 'a sine folded 4 times', sync: 'a saw at 1.6 synced to another', fm: 'a saw, its pitch moved by a sine as fast' }[name] + ' at ' + hz(note).toFixed(0) + ' Hz: what is on none of its harmonics', true); }
}

// ================================================================ 4. a cable that makes a loop
if (wants('loop')) {
  const mixed = g => [[...TONE, ['a', 'ADD'], ['g', 'GAIN', { amt: g }]], [...KEY, ['ph', 0, 'a', 0], ['a', 0, 'g', 0], ['g', 0, 'a', 1], ...BOTH('a')]];
  let made = null; try { made = rack(...mixed(0.5)); } catch (e) { /* refused */ }
  atMost('loop.refused', made ? 0 : 1, 0, '', 'a mixer fed back into itself: is it refused? (1: yes)');
  if (made) {
    let worst = 0;
    for (const note of [45, 93, 117]) { const w = 2 * Math.PI * hz(note) / SR, r0 = rms((await hear(rack(TONE, [...KEY, ...BOTH('ph')]), { note })).L); for (const g of [0.5, -0.5, -0.9]) worst = Math.max(worst, Math.abs(db(rms((await hear(rack(...mixed(g)), { note })).L) / r0) + db(Math.hypot(1 - g * Math.cos(w), g * Math.sin(w))))); }
    atMost('loop.mixer', worst, 0.05, 'dB', 'a mixer fed back by 0.5, -0.5 and -0.9 at 110 Hz to 7 kHz, against a loop exactly a sample long');
    const wild = (await hear(rack(...mixed(3)), { secs: 2 })).L; atMost('loop.wild', wild.every(Number.isFinite) ? db(peak(wild) / 0.05) : 300, 24, 'dB', 'the same fed back three times over: finite, and no louder than');
    // four one-poles and a gain of -4.4, which sing at the poles' own frequency when nothing is late
    for (const f of [110, 440, 1760]) { const P = [1, 2, 3, 4].map(k => ['p' + k, 'SVF', { res: 0, mode: 0 }]); const n = [['no', 'NOISE'], ['q', 'GAIN', { amt: 0.001 }], ['a', 'ADD'], ...[0, 1].map(k => ['p' + k, 'SVF', { hz: f, res: 0 }]), ['hh', 'HERTZ', { hz: f }], ['t', 'DRIVE', { drive: 1 }], ['g', 'GAIN', { amt: -4.6 }]]; void P;
      const y = (await hear(rack(n, [['no', 0, 'q', 0], ['q', 0, 'a', 0], ['a', 0, 'p0', 0], ['p0', 0, 'p1', 0], ['hh', 0, 'p0', 1], ['hh', 0, 'p1', 1], ['p1', 0, 't', 0], ['t', 0, 'g', 0], ['g', 0, 'a', 1], ...BOTH('p1')]), { secs: 1.5, skip: 1 })).L;
      const p = spectrum(y); let at = 1; for (let i = 2; i < p.length; ++i) if (p[i] > p[at]) at = i; const [a, b, c] = [-1, 0, 1].map(k => Math.log(p[at + k])), pitch = (at + (a - c) / (2 * (a - 2 * b + c))) * SR / 32768; say('loop.sings.' + f, 1200 * Math.log2(pitch / f), 'cents', 'a loop round two filters at ' + f + ' Hz, singing: how far from where one with no delay would'); }
  }
}

// ================================================================ 5. the way to the DAW
if (wants('route')) {
  // a rack hung on a track as an effect, its TRACK IN straight to its OUTPUT: how late, how loud, how clean?
  const song = await scripted('let x = trackin(r, "X")\nlet m = module(r, "M")\nlet g = node(m, "g", "GAIN", {}, {}, {})\nlet k = keys(x)\nfor q in k\n  if q == "sound" or q == "out"\n    design.wire from=x[q].id out=x[q].port to=g in=0\n  end\nend\ndesign.wire from=g out=0 to="out" in=0\ndesign.wire from=g out=0 to="out" in=1', ['racks', 'euro-cube']).catch(e => { console.log('       route: ' + e.message.split('\n')[0]); return null; });
  if (song) {
    plain(song, 1); const at = song.micro.length - 1, dry = H.clone(song), noise = window.S88.patch({}); noise.ops[0] = window.S88.op({ type: 'OSC', wave: 2, level: 60 }); noise.filter = 0; dry.tracks[1].patch = noise; dry.tracks[1].inserts = [];
    const wet = H.clone(dry); wet.tracks[1].inserts = [S88Hosts.effectOf(song, at)]; const a = (await hear(dry, { note: 33 })).L, b = (await hear(wet, { note: 33 })).L, d = later(a, b, 400); if (!(rms(a) > 1e-4 && rms(b) > 1e-4)) throw new Error('route: silent, ' + rms(a) + ' ' + rms(b));
    atMost('route.effect.late', Math.abs(d), 0, 'smp', 'a rack as a track\'s effect, TRACK IN straight out: how late (its level ' + db(rms(b) / rms(a)).toFixed(2) + ' dB)');
    // ... and a rack that listens to another track, muted: how late against that track
    const far = H.clone(song), solo = H.clone(dry), src = H.clone(dry.tracks[1]); solo.tracks[2] = { ...solo.tracks[2], ...src, name: 'B', mode: 0, mute: 0, solo: 0 }; far.tracks[2] = { ...far.tracks[2], ...src, name: 'B', mode: 0, mute: 1, solo: 0 };
    far.tracks[1].patch.n9Input = [[2, 0, 0, 0]]; far.tracks[1].inserts = [];
    const both = async (q, held) => { const e = await engine(q); if (held) e.call('noteOn', 1, 57, 100); e.play(0.1); e.call('noteOn', 2, 33, 100); e.play(0.5); return e.play(1).L; };
    const c = await both(solo, false), f = await both(far, true); if (!(rms(c) > 1e-4 && rms(f) > 1e-4)) throw new Error('route: silent, ' + rms(c) + ' ' + rms(f));
    atMost('route.track.late', Math.abs(later(c, f, 400)), 128, 'smp', "TRACK IN from another track: how late (its level " + db(rms(f) / rms(c)).toFixed(2) + ' dB)');
  }
}

// ================================================================ 6. the racks as they ship
if (wants('factory')) {
  const lib = name => { for (const d of ['modular/', '']) { const p = new URL('ui/spl/libraries/' + d + name + '.spl', root); if (existsSync(p)) return readFileSync(p, 'utf8'); } return null; };
  const ref = -20; // (LUFS: what tools/level_presets.cpp brings every preset to)
  const got = [];
  for (const id of readdirSync(new URL('ui/spl/racks/', root)).filter(f => f.endsWith('.spl')).map(f => f.slice(0, -4))) {
    await C.exec('song.init', {}, { confirmed: true }); H.frames(1); const b = await R.run(readFileSync(new URL('ui/spl/racks/' + id + '.spl', root), 'utf8'), { lib }); if (!b.ok || !b.built[0]) continue;
    const x = b.built[0]; window.S88RackCase.fix(x.graph); Doc.dispatch(R.mountOps(M.song, x.t, x, { notes: true }), { label: 'RACK' });
    const s = bare(H.clone(M.song)); s.tracks[1] = { ...s.tracks[x.t], level: 100, sends: [0, 0, 0] };
    if (!x.notes.length) continue; // (an effect: silent by itself)
    const e = await engine(s); e.call('noteOn', 1, x.notes[0] ? x.notes[0].n : 45, 100); const y = e.play(8), side = y.L.map((v, i) => v - y.R[i]), low = z => { let p = z; for (let k = 0; k < 2; ++k) p = biquad(p, [6.1e-5, 1.22e-4, 6.1e-5], [-1.97778, 0.97803]); return rms(p); }; // (under 120 Hz)
    const d = s.micro.at(-1); let clip = 0; // (a rack is held within +-4 on its way out: the same rack played 30 dB down says whether it was)
    if (S88Hosts.expand(s).tracks[1].patch.ops[0].type !== 'NET') { const top = async g => { const q = H.clone(s); Object.assign(q.micro.at(-1), { gain: g, juice: 0 }); const w = await engine(q); w.call('noteOn', 1, x.notes[0].n, 100); return peak(w.play(3).L); }; clip = db(await top(d.gain / 32) * 32 / await top(d.gain)); }
    const lu = loudest(y), dc = Math.abs(y.L.reduce((q, v) => q + v, 0) / y.L.length), wide = rms(side) < 1e-6 ? -99 : db(low(side) / Math.max(low(y.L.map((v, i) => v + y.R[i])), 1e-9));
    got.push({ id, lu: lu - ref, dc: db(dc), wide, peak: peak(y.L), clip }); if (process.env.SAY) console.log('       ' + id.padEnd(26), (lu - ref).toFixed(1).padStart(6), 'LU', db(peak(y.L)).toFixed(1).padStart(6), 'dB peak', db(dc).toFixed(0).padStart(5), 'dB DC', wide.toFixed(0).padStart(5), 'dB low side');
  }
  const by = got.slice().sort((a, b) => a.lu - b.lu), mid = by[by.length >> 1].lu, inside = by.filter(g => Math.abs(g.lu) <= 1.5).length;
  say('factory.middle', mid, 'LU', 'the middle one of ' + by.length + ' racks against -20 LUFS, where every preset is');
  atMost('factory.loud', by.at(-1).lu, 6, 'LU', 'the loudest (' + by.at(-1).id + ') over it, 8 s held (the leveller holds 2: one that swells on is louder)'); atMost('factory.quiet', -by[0].lu, 6, 'LU', 'the quietest (' + by[0].id + ') under it; ' + inside + ' of ' + by.length + ' are within 1.5');
  const cl = got.reduce((a, b) => (a.clip > b.clip ? a : b)); atMost('factory.clamp', cl.clip, 0.5, 'dB', 'the most a rack is clipped on its way out of its voice (' + cl.id + ')');
  const dc = got.reduce((a, b) => (a.dc > b.dc ? a : b)), wd = got.reduce((a, b) => (a.wide > b.wide ? a : b)); atMost('factory.dc', dc.dc, -60, 'dBFS', 'the most steady offset left (' + dc.id + ')'); atMost('factory.wide.bass', wd.wide, -6, 'dB', 'under 120 Hz, the sides against the middle, before the master makes the bass mono (' + wd.id + ')', true);
}
console.log(`${checks} checks, ${missed} missed, ${colours} colours past their limit`);
H.done?.(); process.exit(missed ? 1 : 0);
