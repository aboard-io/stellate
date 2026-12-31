// SUNG, the measured singer (src/stellate88/Sung.h, docs/VOICE.md section 2), played through the wasm engine: every
// sample finite and no DC, in tune across each voice type's range, silent after the release, no click at a note-off or
// at a legato join, louder and brighter sung harder, the vowels apart, a choir of 4 and of 16 summed clean (no clip,
// a sane crest factor), and the cost per singer.
//   node tests/voice-sung.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { track } from '../tools/voice_measure.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const S88Engine = require(join(root, 'ui/s88engine.js'));
const wasmBinary = readFileSync(join(root, 'ui/s88engine.wasm'));
const sr = 48000, block = 128;
const SUNG = 5;

const op = (o = {}) => ({ type: 'VOICE', level: 100, choir: 1, voiceType: 1, engine: SUNG, vel: 40, cons: 80, breath: 0, env: { a: 20, d: 600, s: 100, r: 250 }, ...o });
const patch = (ops, vib = 0) => ({ name: 'S', algo: 11, filter: 0, level: 90, glide: 0, speech: { rate: 100, size: 100, vib, glide: 35 }, ops: [ops, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }] });

/** Plays `tracks` ([{ patch, lyric, mono, notes: [{t, key, vel, off}] }]) for `secs`; returns the left channel and the
 * time the processing took (s). */
async function play(tracks, secs) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  call('setSong', JSON.stringify({ v: 5, tracks: tracks.map((t, i) => ({ patch: t.patch, lyric: t.lyric ?? 'ah', midiCh: i + 1, sends: [0, 0, 0], mode: t.mono ? 1 : 0 })) }));
  const total = Math.ceil(secs * sr / block) * block, out = new Float32Array(total);
  const ev = [];
  tracks.forEach((t, ch) => { for (const n of t.notes) { ev.push([n.t, 0x90 | ch, n.key, n.vel ?? 100]); ev.push([n.off, 0x80 | ch, n.key, 0]); } });
  ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const t0 = process.hrtime.bigint();
  for (let i = 0, e = 0; i < total; i += block) {
    while (e < ev.length && ev[e][0] * sr < i + block) { m._s88_midi(0, ev[e][1], ev[e][2], ev[e][3]); ++e; }
    m._s88_process(block);
    const p = m._s88_out_left() >> 2;
    out.set(m.HEAPF32.subarray(p, p + block), i);
  }
  return { x: out, secs: Number(process.hrtime.bigint() - t0) / 1e9 };
}
const one = (o, notes, secs, { vib = 0, mono = false, lyric = 'ah' } = {}) => play([{ patch: patch(op(o), vib), notes, mono, lyric }], secs);
const hz = key => 440 * 2 ** ((key - 69) / 12);
const rmsDb = (x, a, b) => { let s = 0; const i0 = Math.round(a * sr), i1 = Math.round(b * sr); for (let i = i0; i < i1; ++i) s += x[i] * x[i]; return 10 * Math.log10(s / Math.max(1, i1 - i0) + 1e-30); };
const median = v => { const s = v.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
// the step from one sample to the next, as a share of the signal's own RMS around it: a click is a jump far over it
const jump = (x, a, b) => {
  const i0 = Math.round(a * sr), i1 = Math.round(b * sr);
  let mx = 0, s = 0, n = 0;
  for (let i = i0 + 1; i < i1; ++i) { const d = x[i] - x[i - 1]; mx = Math.max(mx, Math.abs(d)); s += d * d; ++n; }
  return mx / Math.sqrt(s / Math.max(1, n) + 1e-30);
};
const bandDb = (x, a, lo, hi) => { // a band's level by a DFT on 8192 points (Hann)
  const N = 8192, i0 = Math.round(a * sr), re = new Float64Array(N);
  let e = 0;
  for (let i = 0; i < N; ++i) re[i] = (x[i0 + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / N));
  for (let k = Math.round(lo * N / sr); k <= Math.round(hi * N / sr); ++k) { let c = 0, s = 0; for (let i = 0; i < N; i += 1) { const w = 2 * Math.PI * k * i / N; c += re[i] * Math.cos(w); s -= re[i] * Math.sin(w); } e += c * c + s * s; }
  return 10 * Math.log10(e + 1e-30);
};
const results = [];
const check = (what, ok, detail) => { results.push([(ok ? 'ok   ' : 'FAIL ') + what, detail]); console.log((ok ? 'ok   ' : 'FAIL ') + what + ': ' + detail); if (!process.env.SOFT) assert(ok, `${what}: ${detail}`); };

// 1. finite, no DC, under full scale, silent after the release, the same twice
{
  const { x: a } = await one({}, [{ t: 0.05, key: 57, off: 1.6 }], 3);
  const { x: b } = await one({}, [{ t: 0.05, key: 57, off: 1.6 }], 3);
  check('finite', a.every(Number.isFinite), 'every sample a number');
  let pk = 0, dc = 0, n = 0, ss = 0;
  for (let i = Math.round(0.4 * sr); i < Math.round(1.5 * sr); ++i) { dc += a[i]; ss += a[i] * a[i]; ++n; }
  for (const v of a) pk = Math.max(pk, Math.abs(v));
  check('no DC', Math.abs(dc / n) < 0.01 * Math.sqrt(ss / n), `mean ${(dc / n).toExponential(2)} against RMS ${Math.sqrt(ss / n).toFixed(4)}`);
  check('peak under full scale, and sounding', pk < 1 && pk > 0.02, 'peak ' + pk.toFixed(3));
  check('silent after the release', rmsDb(a, 2.5, 3) < -80, rmsDb(a, 2.5, 3).toFixed(1) + ' dB from 0.9 s after the key up');
  check('deterministic', a.every((v, i) => v === b[i]), 'two renders the same to the sample');
}

// 2. in tune across each type's range (no vibrato): SUNG's pitch within 5 cents of KLATT's on the same note, and within
// 25 cents of the key. The pitch is the choir's, with its own drift and overshoot: SUNG must sing it. Its wobble's rate
// is as uneven as the singers' (docs/VOICE.md 4.3), so each engine's pitch is the mean over whole cycles of its own
// wobble (from its first upward crossing of the mean to its last): a part cycle's half would read as mistuning. (Not 3:
// over whole cycles the worst are 4.8, 1.9, 3.1, 4.8 cents by type, and over 2.75 s rather than 0.75 3.4, 4.2, 5.9, 3.0,
// the worst at the top notes: more than the wobble's unevenness, docs/VOICE.md 5.7)
{
  const RANGES = [['BASS', 0, 40, 64], ['TENOR', 1, 48, 72], ['ALTO', 2, 53, 77], ['SOPRANO', 3, 60, 84]];
  const pitch = async (engine, vt, key) => {
    const { x } = await one({ voiceType: vt, engine }, [{ t: 0.05, key, off: 1.3 }], 1.4);
    const fr = track(x.subarray(Math.round(0.5 * sr), Math.round(1.25 * sr)), sr, { fmin: 60, fmax: 1400 }).filter(f => f.voiced);
    const c = fr.map(f => 1200 * Math.log2(f.f0 / hz(key))).filter(Number.isFinite);
    const m = c.reduce((a, b) => a + b, 0) / Math.max(1, c.length), up = [];
    for (let i = 1; i < c.length; ++i) if (c[i - 1] < m && c[i] >= m) up.push(i);
    if (up.length < 2) return median(c);
    const w = c.slice(up[0], up[up.length - 1]);
    return w.reduce((a, b) => a + b, 0) / w.length;
  };
  for (const [name, vt, lo, hi] of RANGES) {
    let worst = 0, at = 0, worstAbs = 0;
    for (let key = lo; key <= hi; key += 4) {
      const c = await pitch(SUNG, vt, key), k = await pitch(0, vt, key);
      if (!(Math.abs(c - k) <= worst)) { worst = Math.abs(c - k); at = key; }
      if (!(Math.abs(c) <= worstAbs)) worstAbs = Math.abs(c);
    }
    check(`${name} in tune over ${lo}..${hi}`, worst < 5 && worstAbs < 25, `worst ${worst.toFixed(1)} cents from KLATT's pitch (at ${at}), ${worstAbs.toFixed(1)} from the key`);
  }
}

// 3. no click: at the key up (the release's first 60 ms against the held note's own steps), at a legato join on a
// MONO track (overlapping notes), and at a re-articulated note
{
  const { x } = await one({}, [{ t: 0.05, key: 57, off: 1.2 }], 1.6);
  const j = jump(x, 1.2, 1.3), ref = jump(x, 0.8, 1.1);
  check('no click at the note-off', j < ref * 1.5 + 1, `largest step ${j.toFixed(2)} x RMS step, held note ${ref.toFixed(2)}`);
  const { x: l } = await one({}, [{ t: 0.05, key: 57, off: 0.65 }, { t: 0.6, key: 60, off: 1.2 }, { t: 1.15, key: 64, off: 1.8 }], 2.2, { mono: true, lyric: 'ah ah ah' });
  const jl = Math.max(jump(l, 0.58, 0.7), jump(l, 1.13, 1.25)), rl = jump(l, 0.3, 0.55);
  check('no click at a legato join', jl < rl * 1.5 + 1, `largest step ${jl.toFixed(2)} x RMS step at the joins, held ${rl.toFixed(2)}`);
  const fr = track(l.subarray(Math.round(0.85 * sr), Math.round(1.1 * sr)), sr, { fmin: 80, fmax: 800 }).filter(f => f.voiced);
  // (the choir's legato overshoots and settles: within 45 cents over its last quarter second)
  check('legato: the second note reached', Math.abs(1200 * Math.log2(median(fr.map(f => f.f0)) / hz(60))) < 45, 'median ' + median(fr.map(f => f.f0)).toFixed(1) + ' Hz for ' + hz(60).toFixed(1));
  check('legato: no gap at the join', rmsDb(l, 0.58, 0.68) > rmsDb(l, 0.3, 0.55) - 6, `join ${rmsDb(l, 0.58, 0.68).toFixed(1)} dB, held ${rmsDb(l, 0.3, 0.55).toFixed(1)} dB`);
}

// 4. sung harder, louder and brighter (velocity 40 against 127: the measured pp .. ff); the vowels apart (EE's
// second formant high, OO's low)
{
  const { x: soft } = await one({}, [{ t: 0.05, key: 57, vel: 40, off: 1.3 }], 1.4);
  const { x: loud } = await one({}, [{ t: 0.05, key: 57, vel: 127, off: 1.3 }], 1.4);
  const dl = rmsDb(loud, 0.5, 1.2) - rmsDb(soft, 0.5, 1.2);
  const tilt = x => bandDb(x, 0.5, 2000, 5000) - bandDb(x, 0.5, 100, 1000);
  const db = tilt(loud) - tilt(soft);
  check('louder sung harder', dl > 4 && dl < 18, `velocity 127 against 40: ${dl.toFixed(1)} dB`);
  check('brighter sung harder', db > 2, `2-5 kHz over 0.1-1 kHz: ${db.toFixed(1)} dB more`);
  const { x: ee } = await one({}, [{ t: 0.05, key: 52, off: 1.3 }], 1.4, { lyric: 'ee' });
  const { x: oo } = await one({}, [{ t: 0.05, key: 52, off: 1.3 }], 1.4, { lyric: 'oo' });
  const d = (bandDb(ee, 0.5, 1800, 3200) - bandDb(ee, 0.5, 100, 1000)) - (bandDb(oo, 0.5, 1800, 3200) - bandDb(oo, 0.5, 100, 1000));
  check('the vowels apart', d > 10, `EE against OO, 1.8-3.2 kHz over 0.1-1 kHz: ${d.toFixed(1)} dB`);
}

// 5. a choir: BASS TENOR ALTO SOPRANO on four tracks, one singer each (4) and four each (16), a chord: no clip, a crest
// factor a voice has, and 16 not more than 9 dB over 4 (independent singers add in power)
{
  const chord = [36, 48, 55, 64];
  const choir = n => play(chord.map((key, t) => ({ patch: patch(op({ voiceType: t, choir: n }), 40), notes: [{ t: 0.05, key, vel: 100, off: 2.5 }] })), 2.8);
  const { x: four } = await choir(1), { x: sixteen } = await choir(4);
  for (const [name, x] of [['4', four], ['16', sixteen]]) {
    let pk = 0, ss = 0, n = 0;
    for (let i = Math.round(0.4 * sr); i < Math.round(2.4 * sr); ++i) { pk = Math.max(pk, Math.abs(x[i])); ss += x[i] * x[i]; ++n; }
    const crest = 20 * Math.log10(pk / Math.sqrt(ss / n));
    check(`a choir of ${name} singers: clean`, pk < 0.99 && crest < 18 && x.every(Number.isFinite), `peak ${pk.toFixed(3)}, crest factor ${crest.toFixed(1)} dB`);
  }
  const d = rmsDb(sixteen, 0.4, 2.4) - rmsDb(four, 0.4, 2.4);
  check('16 against 4 singers: summed in power, with headroom', d < 9, `${d.toFixed(1)} dB louder`);
}

// 6. the cost: an 8-note chord held 3 s, one singer a note, against the same on CUBE (the wasm engine, this machine)
{
  const notes = [48, 52, 55, 59, 62, 65, 69, 72].map(key => ({ t: 0.01, key, vel: 100, off: 3 }));
  const run = async engine => { let best = 1e9; for (let r = 0; r < 2; ++r) best = Math.min(best, (await play([{ patch: patch(op({ engine }), 40), notes }], 3)).secs); return best; };
  const sung = await run(SUNG), cube = await run(3), klatt = await run(0);
  const ns = s => s / (3 * sr * 8) * 1e9;
  check('cost', ns(sung) < 2000, `SUNG ${ns(sung).toFixed(0)} ns a sample a singer (whole engine), CUBE ${ns(cube).toFixed(0)}, KLATT ${ns(klatt).toFixed(0)}; 8 singers ${(sung / 3 * 100).toFixed(1)} % of a core`);
}
console.log(`\n${results.filter(r => r[0].startsWith('ok')).length}/${results.length} passed`);
