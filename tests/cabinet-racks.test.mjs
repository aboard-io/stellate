// THE CABINET SYSTEMS (ui/spl/libraries/modular/cabinet-systems.spl) and their racks (ui/spl/racks/cabinet-*.spl):
// each rack file run from an empty machine as it says, its design a voice that compiles and runs LIVE, its song valid,
// and heard through the browser's engine (ui/s88engine.wasm) holding a note. The three cabinets in their sizes; the
// 55's classic patches each doing what it is for: the bass's oscillators beating, the sequence's 24 stages through
// the 962, the drone's bands staying put, the burble's random cutoff, the sync lead's sweep.
//   run with node from the repository's root, this file its argument
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const H = require('./headless.js').boot();
await H.ready;
const { S88App: A, S88C: C, S88Micro: MC } = window, M = H.M;
const root = new URL('../', import.meta.url), SR = 48000;
const S88Engine = require(new URL('ui/s88engine.js', root).pathname);
const wasm = readFileSync(new URL('ui/s88engine.wasm', root));
let passed = 0;
const ok = (cond, what) => { assert(cond, what); ++passed; console.log('ok   ' + what); };

// a rack file run from an empty machine; its design, its modules and cables, its song
const rack = async file => {
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  const r = await A.splRun(readFileSync(new URL('ui/spl/racks/' + file + '.spl', root), 'utf8')); H.frames(1);
  assert(r.ok, file + ', line ' + r.line + ': ' + r.error);
  const d = M.song.micro.at(-1);
  assert(d && d.tool === 'VOICE' && !d.error && d.wave, file + ': a voice design that compiles: ' + (d && d.error));
  ok(d.wave.code.length <= MC.MAXLIVE && M.song.tracks[1].patch.ops[0].live === 1, file + ': LIVE, ' + d.wave.code.length + ' instructions, ' + d.cost + ' cycles');
  ok(window.S88Schema.validate(M.song).length === 0, file + ': the song valid');
  const R = A.rackOf(d.graph, 'VOICE');
  return { d, song: H.clone(M.song), say: A.rackSay(d.graph, 'VOICE'), mods: R.modules.filter(m => !['KEYS', 'PANEL', 'OUT'].includes(m.name)) };
};
// the engine holding NOTE on track 1 for SECS, the left channel
const hear = async (song, { note = 45, secs = 1 } = {}) => {
  const m = await S88Engine({ wasmBinary: wasm, print() {}, printErr() {} });
  m._s88_init(SR, 128);
  const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  call('setSong', JSON.stringify(song, (k, v) => (k === 'juice' ? 0 : v))); // (the modules by themselves; tests/juice.test.mjs has the rest)
  for (let b = 0; b < 8; ++b) m._s88_process(128);
  call('noteOn', 1, note, 100);
  const blocks = Math.round(secs * SR / 128), out = new Float32Array(blocks * 128);
  for (let b = 0; b < blocks; ++b) { m._s88_process(128); const p = m._s88_out_left() >> 2; out.set(m.HEAPF32.subarray(p, p + 128), b * 128); }
  assert(out.every(Number.isFinite), 'finite');
  return out;
};
const at = s => Math.round(s * SR);
const rms = (x, a, b) => { let s = 0; for (let i = at(a); i < at(b); ++i) s += x[i] * x[i]; return Math.sqrt(s / (at(b) - at(a))); };
const ups = (x, a, b) => { let n = 0; for (let i = at(a) + 1; i < at(b); ++i) if (x[i - 1] <= 0 && x[i] > 0) ++n; return n / (b - a); };
const goertzel = (x, hz, a, b) => {
  const i0 = at(a), n = at(b) - i0, w = 2 * Math.cos(2 * Math.PI * hz / SR); let s1 = 0, s2 = 0;
  for (let i = 0; i < n; ++i) { const s = x[i0 + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)) + w * s1 - s2; s2 = s1; s1 = s; }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - w * s1 * s2)) * 4 / n;
};
const level = (x, hz, a, b) => { let m = 0; for (let k = -10; k <= 10; ++k) m = Math.max(m, goertzel(x, hz * (1 + k * 0.001), a, b)); return m; };
const has = (b, cable) => b.say.includes(cable);
const heard = (x, file) => ok(rms(x, 0.1, x.length / SR) > 0.004, file + ': heard, ' + rms(x, 0.1, x.length / SR).toFixed(4));
const names = b => b.mods.map(m => m.name);
// the song with every oscillator's DRIFT at 0, compiled again as the page does: where a test reads a pitch from a bank
// at unison, whose oscillators drifting apart may cancel each other for a moment, as they do on the real thing
const still = song => { const s = H.clone(song), d = s.micro.at(-1);
  for (const n of d.graph.nodes) { if (n.type === 'NUMBER' && n.knobs && n.knobs.v === 'DRIFT') n.p.v = 0; if (n.knobs && n.knobs.amt === 'DRIFT') n.p.amt = 0; }
  const c = MC.compile(d.graph, d.name); d.wave = Object.assign({}, d.wave, { code: c.prog.code, init: c.prog.init }); return s; };

// ---- the three cabinets, smallest first
{
  const b = await rack('cabinet-15');
  ok(b.d.name === 'CABINET 15' && b.mods.length === 14 && !names(b).includes('904B HIGH PASS'), 'CABINET 15: fourteen modules, no high pass: ' + names(b).join(', '));
  ok(['921B OSC 1 SAWTOOTH INTO CP3 MIXER IN 1', 'CP3 MIXER OUT INTO 904A LOW PASS IN', '904A LOW PASS OUT INTO 902 VCA IN 1'].every(c => has(b, c)), 'CABINET 15: the bank through the ladder to the amplifier');
  heard(await hear(b.song), 'cabinet-15');
}
{
  const b = await rack('cabinet-35');
  ok(b.d.name === 'CABINET 35' && b.mods.length === 26 && ['904C COUPLER', '907 FIXED FILTER', '956 RIBBON'].every(n => names(b).includes(n)) && !names(b).includes('960 SEQUENCER'), 'CABINET 35: ' + b.mods.length + ' modules, the coupler, the 907 and the ribbon, no sequencer');
  ok(['CP3 MIXER 1 OUT INTO 904C COUPLER IN', '902 VCA 1 OUT INTO 907 FIXED FILTER IN'].every(c => has(b, c)), 'CABINET 35: the coupled band, then the fixed filter');
  heard(await hear(b.song), 'cabinet-35');
}
{
  const b = await rack('cabinet-55');
  ok(b.d.name === 'CABINET 55' && b.mods.length >= 30 && ['960 SEQUENCER', '962 SWITCH', '914 FILTER BANK', '984 MATRIX'].every(n => names(b).includes(n)), 'CABINET 55: ' + b.mods.length + ' modules, the 960, 962, 914 and 984 among them');
  heard(await hear(b.song, { secs: 2 }), 'cabinet-55');
}

// ---- the 55's classic patches
{ // the bass: three oscillators near the key beat against each other, the octave down under them
  const b = await rack('cabinet-55-bass');
  ok(['921B OSC 2 SAWTOOTH INTO CP3 MIXER IN 2', '921B OSC 3 PULSE INTO CP3 MIXER IN 3', 'CP3 MIXER OUT INTO 904A LOW PASS IN'].every(c => has(b, c)) && !has(b, '904C COUPLER UPPER INTO 904A LOW PASS CV 3'), 'BASS: three oscillators into the ladder alone');
  const x = await hear(b.song, { note: 33, secs: 2 });
  heard(x, 'cabinet-55-bass');
  const win = [0, 1, 2, 3, 4, 5, 6, 7].map(k => level(x, 55, 0.4 + k * 0.2, 0.6 + k * 0.2)), lo = Math.min(...win), hi = Math.max(...win);
  ok(hi > 1.3 * lo, 'BASS: the fundamental swells and falls as the oscillators drift in and out of phase (' + lo.toFixed(4) + ' to ' + hi.toFixed(4) + ')');
  ok(level(x, 27.5, 0.4, 2) > 0.002, 'BASS: the octave down heard: ' + level(x, 27.5, 0.4, 2).toFixed(4));
}
{ // the sequence: the 962 chains the three rows, so the line goes on past 8 stages and changes row each time round
  const b = await rack('cabinet-55-sequence');
  ok(['960 SEQUENCER ROW A INTO 962 SWITCH IN 1', '960 SEQUENCER ROW B INTO 962 SWITCH IN 2', '960 SEQUENCER ROW C INTO 962 SWITCH IN 3', '962 SWITCH OUT INTO 995 ATTENUATORS IN 1', '995 ATTENUATORS OUT 1 INTO 921A DRIVER FREQ 1'].every(c => has(b, c)), 'SEQUENCE: the rows into the 962, the 962 into the driver');
  // a stage: the pitch where it sits, 7 stages a second; stage 1 of row A is the key, stage 1 of row B a fourth up
  const x = await hear(still(b.song), { secs: 4 }), st = 1 / 7;
  heard(x, 'cabinet-55-sequence');
  const f0 = 110, pitchOf = k => { let best = 0, at0 = 0; for (const r of [0, 0.167, 0.25, 0.417, 0.583, 0.833, 1]) { const v = level(x, f0 * 2 ** r, k * st + 0.03, (k + 1) * st - 0.01); if (v > best) { best = v; at0 = r; } } return at0; };
  // (an octave reads as the key here: the bank's third oscillator sits an octave down. Stages of other intervals tell)
  const got = [0, 4, 8, 12, 20].map(pitchOf);
  ok(got.join() === [0, 0.25, 0.417, 0.583, 0.833].join(), 'SEQUENCE: stage 1 the key and stage 5 a minor third (row A), stage 9 a fourth and 13 a fifth (row B), stage 21 a major sixth (row C\'s fifth, where row A\'s was a third): ' + got.join(', '));
}
{ // the drone: the 914's bands stay put; at D2 the harmonic in the 700 Hz band outsings the one in the 500 Hz band
  const b = await rack('cabinet-55-drone');
  ok(['CP3 MIXER OUT INTO 914 FILTER BANK IN', '903A NOISE PINK INTO CP3 MIXER IN 4', '901 LFO SINE INTO 995 ATTENUATORS IN 1'].every(c => has(b, c)), 'DRONE: the bank and the noise through the 914, the LFO swelling it');
  const x = await hear(b.song, { note: 38, secs: 3 });
  heard(x, 'cabinet-55-drone');
  // the same rack with the 914 taken out of the path, to see what the bank does: at D2 the 9th harmonic (661 Hz, near
  // the 700 band, up) and the 7th (514 Hz, in the 500 band, down); at A2 the 6th (660 Hz) and the 4th (440 Hz)
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  const src = readFileSync(new URL('ui/spl/racks/cabinet-55-drone.spl', root), 'utf8').replace('patch(c.mix.out, c.bank.input)\npatch(c.bank.out, c.vca1.in1)', 'patch(c.mix.out, c.vca1.in1)');
  assert((await A.splRun(src)).ok); H.frames(1);
  const raw = H.clone(M.song), gain = (y, z, hz) => level(y, hz, 1, 3) / level(z, hz, 1, 3);
  const xr = await hear(raw, { note: 38, secs: 3 }), d = gain(x, xr, 73.42 * 9) / gain(x, xr, 73.42 * 7);
  ok(d > 1.4, 'DRONE at D2: the 914 lifts 661 Hz ' + d.toFixed(1) + ' times as much as 514 Hz');
  const y = await hear(b.song, { note: 45, secs: 3 }), yr = await hear(raw, { note: 45, secs: 3 }), a = gain(y, yr, 660) / gain(y, yr, 440);
  ok(a > 2, 'DRONE at A2: the same bands, so 660 Hz (now the 6th) lifted ' + a.toFixed(1) + ' times as much as 440 Hz (the 4th, between the 350 and 500 bands, both down)');
}
{ // the burble: the brightness jumps from step to step
  const b = await rack('cabinet-55-burble');
  ok(names(b).includes('SAMPLE HOLD') && has(b, 'SAMPLE HOLD OUT INTO 904A LOW PASS CV 2') && has(b, '960 SEQUENCER CLOCK INTO 911 ENVELOPE 1 TRIGGER'), 'BURBLE: the sample and hold into the ladder\'s CV 2, the clock firing the envelope');
  const x = await hear(b.song, { note: 40, secs: 3 });
  heard(x, 'cabinet-55-burble');
  const z = []; for (let k = 0; k < 20; ++k) z.push(ups(x, 0.5 + k * 0.125, 0.5 + (k + 1) * 0.125));
  const spread = Math.max(...z) / Math.max(1, Math.min(...z));
  ok(spread > 1.5, 'BURBLE: the zero crossings an eighth of a second at a time range ' + Math.min(...z).toFixed(0) + ' to ' + Math.max(...z).toFixed(0) + ' a second');
}
{ // the sync lead: at the key's pitch, bright at the start of the note, duller as envelope 3 falls
  const b = await rack('cabinet-55-sync');
  ok(['921B OSC 1 SAWTOOTH INTO 921 VCO SYNC', '995 ATTENUATORS OUT 2 INTO 921 VCO FREQ 1', '921 VCO SAWTOOTH INTO CP3 MIXER IN 1'].every(c => has(b, c)), 'SYNC: the 921 synced to OSC 1, its pitch swept by envelope 3');
  const x = await hear(b.song, { note: 57, secs: 1.5 });
  heard(x, 'cabinet-55-sync');
  // synced, the wave repeats at the key's period whatever the 921's own pitch: alike one period (1/220 s) apart
  const corr = (a, b, lag) => { let xy = 0, xx = 0, yy = 0; for (let i = at(a); i < at(b); ++i) { xy += x[i] * x[i + lag]; xx += x[i] * x[i]; yy += x[i + lag] * x[i + lag]; } return xy / Math.sqrt(xx * yy); };
  const c1 = corr(0.6, 1.4, Math.round(SR / 220)), ch = corr(0.6, 1.4, Math.round(SR / 440));
  ok(c1 > 0.8 && c1 > ch + 0.2, 'SYNC: the wave repeats at the key\'s period (A3), whatever the 921 is tuned to: alike ' + c1.toFixed(2) + ' a period apart, ' + ch.toFixed(2) + ' half a period');
  const early = ups(x, 0.01, 0.08), late = ups(x, 0.9, 1.4);
  ok(early > 1.3 * late, 'SYNC: more crossings a second as the note starts (' + early.toFixed(0) + ') than once envelope 3 has fallen (' + late.toFixed(0) + ')');
}
{ // the bell: the 1630 moves both oscillators' partials up 37 Hz, so they are no longer harmonics: struck, then ringing
  const b = await rack('cabinet-55-bell');
  ok(['CP3 MIXER OUT INTO 1630 SHIFTER IN', '1630 SHIFTER A UP INTO 902 VCA 1 IN 1'].every(c => has(b, c)), 'BELL: the mixer through the 1630 to the amplifier');
  const x = await hear(still(b.song), { secs: 2.5 });
  heard(x, 'cabinet-55-bell');
  const p147 = level(x, 147, 0.1, 0.9), p110 = level(x, 110, 0.1, 0.9), p202 = level(x, 202, 0.1, 0.9), p165 = level(x, 165, 0.1, 0.9);
  ok(p147 > 10 * p110 && p202 > 5 * p165, 'BELL: the key (110 Hz) heard at 147 and its fifth (165) at 202, 37 Hz up, not where they were: ' + (20 * Math.log10(p147 / p110)).toFixed(1) + ' and ' + (20 * Math.log10(p202 / p165)).toFixed(1) + ' dB over');
  ok(rms(x, 0.05, 0.3) > 2 * rms(x, 1.8, 2.3), 'BELL: struck, then dying away: ' + rms(x, 0.05, 0.3).toFixed(3) + ' to ' + rms(x, 1.8, 2.3).toFixed(3));
}

// ---- the CABINET studio (ui/spl/studios/cabinet.spl): the 55 half patched, silent until the amplifier has its
// envelope (step 4), heard from then on, and heard at the end with every step's cables in
{
  await C.exec('room.open', { name: 'cabinet' }); H.frames(1);
  const U = window.S88State.U, spec = A.room(), R = () => A.rackOf(A.roomRack(), 'VOICE');
  const jack = (name, dir) => { for (const m of R().modules) if (name.startsWith(m.name + ' ')) { const j = m.jacks.find(x => x.dir === dir && x.name === name.slice(m.name.length + 1)); if (j) return j; } throw Error('no jack ' + name); };
  const doStep = k => { for (const x of spec.lesson[k].show) {
    if (x.do === 'patch') { const a = jack(x.from, 'out'), b = jack(x.to, 'in'); C.exec('design.wire', { from: a.node, out: a.port, to: b.node, in: b.port }); }
    if (x.do === 'knob') { const q = A.roomKnob(x.module, x.knob); C.exec('design.param', { id: q.node, name: q.param, value: x.value }); } } A.roomTick(); };
  const now = () => { H.frames(1); const s = H.clone(M.song); return s; };
  const x0 = await hear(now(), { secs: 1.5 });
  ok(rms(x0, 0.1, 1.5) < 0.001, 'CABINET studio: silent as it opens (' + rms(x0, 0.1, 1.5).toFixed(5) + ')');
  for (let k = 0; k < 3; ++k) doStep(k);
  ok(rms(await hear(now(), { secs: 1.5 }), 0.1, 1.5) < 0.001, 'CABINET studio: still silent with the path to the amplifier made, its CV empty');
  doStep(3);
  const x4 = await hear(now(), { secs: 1.5 });
  ok(U.room.step === 4 && rms(x4, 0.1, 1.5) > 0.01, 'CABINET studio: heard once envelope 1 opens the amplifier (step 4): ' + rms(x4, 0.1, 1.5).toFixed(4));
  for (let k = 4; k < spec.lesson.length - 1; ++k) doStep(k);
  const d = M.song.micro[U.room.prog], xe = await hear(now(), { secs: 3 });
  ok(U.room.step === spec.lesson.length - 1 && !d.error && d.wave.code.length <= MC.MAXLIVE, 'CABINET studio: every step done, the patch LIVE in ' + d.wave.code.length + ' instructions');
  ok(rms(xe, 0.1, 3) > 0.01, 'CABINET studio: heard with every cable in: ' + rms(xe, 0.1, 3).toFixed(4));
  const z = []; for (let k = 0; k < 12; ++k) z.push(ups(xe, 0.2 + k * 0.2, 0.4 + k * 0.2));
  ok(Math.max(...z) > 1.3 * Math.min(...z), 'CABINET studio: the sequencer walks the pitch (crossings a second, a fifth of a second at a time: ' + Math.min(...z).toFixed(0) + ' to ' + Math.max(...z).toFixed(0) + ')');
  C.exec('room.leave'); A.roomDropTakes('cabinet');
}

console.log('cabinet racks: ' + passed + ' checks passed');
process.exit(0);
