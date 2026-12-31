// Singing robot mechanism (src/stellate88/table/SingingBody.h, Singer.h, docs/SINGING-ROBOTS.md):
// whole body before the microphone within 1.5 dB in 9 bands; mouth & sound agree to 20 ms; jump vs playing through;
// blocks of 16, 128, 256; loop seam, word change, stop; chest ring, 4 damage faults, blows; no allocation; cost of 6.
//   S88_ENGINE_DIR=build/mine node --test tests/table/singer-body.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { T, M, H, E, SR, table, start, rms, db, peak, same, tosses } from './harness.mjs';
import { check } from '../../tools/table-things.mjs';
import { room as stage } from '../room/machine.mjs';
import { holds } from '../room/holds.mjs';
import { drawn, outside } from './drawn.mjs';
import { banks } from '../banks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const engineDir = resolve(process.env.S88_ENGINE_DIR || join(root, 'ui'));
const require = createRequire(import.meta.url);
const S88Engine = require(join(engineDir, 's88engine.js'));
const wasmBinary = readFileSync(join(engineDir, 's88engine.wasm'));
const cards = ['singer-soprano'].map(id => [id, readFileSync(join(root, 'ui/cards', id+'.bin'))]);
const SINGER_ENGINE = 6;
const SUNG_ENGINE = 5;

async function openEngine({ block = 128, rate = SR, loadBanks = false } = {}) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(rate, 512);
  if (loadBanks) banks(m, S88Engine);
  for (const [id, data] of cards) {
    const p = m._malloc(data.length), n = str(id);
    assert(p, 'room for singer card');
    m.HEAPU8.set(data, p);
    assert.equal(m._s88_load_card(n, 0, p, data.length), 1, 'singer card loaded');
    m._free(p); m._free(n);
  }
  const call = (cmd, ...args) => {
    const a = str(cmd), b = str(JSON.stringify(args)), r = m.UTF8ToString(m._s88_call(a, b));
    m._free(a); m._free(b);
    return JSON.parse(r);
  };
  const status = () => JSON.parse(m.UTF8ToString(m._s88_status(0)));
  const render = (secs, blocks = [block], onBlock = null) => {
    const n = Math.round(secs * rate), L = new Float32Array(n), R = new Float32Array(n);
    const cpu0 = process.cpuUsage();
    for (let at = 0, k = 0; at < n; ++k) {
      const b = Math.min(blocks[k % blocks.length], n - at);
      m._s88_process(b);
      const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
      L.set(m.HEAPF32.subarray(l, l + b), at);
      R.set(m.HEAPF32.subarray(r, r + b), at);
      if (onBlock) onBlock(at + b, status());
      at += b;
    }
    const cpu = process.cpuUsage(cpu0);
    return { L, R, cpuMs: (cpu.user + cpu.system) / 1000 };
  };
  return { m, call, status, render };
}

const voicePatch = (opMore = {}, speechMore = {}) => M.patch({
  name: 'SINGER', filter: 0, cut: 127, res: 0, level: 80,
  speech: { rate: 100, size: 100, vib: 0, glide: 0, ...speechMore },
  ops: [M.op({
    type: 'VOICE', engine: SINGER_ENGINE, voiceType: 2, choir: 1, level: 100, vel: 50,
    breath: 50, effort: 50, cons: 50, singRing: 100, phrasing: 0,
    env: { a: 1, d: 0, s: 100, r: 50 }, ...opMore,
  })],
});

const ROOM = { w: 800, d: 600, h: 300, walls: 'CURTAIN', mix: 0 };

function makeSingerSong({
  notes, bpm = 120, bars = 8, len = 64, set = {}, worn = null, mends = 0,
  room = ROOM, apart = false, patch = null, extraThings = [], mics = null,
  phraseTracks = null, kind = 'singer',
} = {}) {
  const s = M.initSong(1);
  const makeTrack = (name, nList, trMore = {}, pLen = len) => {
    const p = M.newPattern('A', pLen);
    p.notes = nList.map(([at, n, l, w, v]) => M.note({ s: Math.floor(at), o: Math.round((at % 1) * 100), n, l, v: v || 100, ...(w ? { w } : {}) }));
    const tr = M.newTrack(0, { name, mode: 1, patch: trMore.patch || patch || voicePatch(), patterns: [E.fillPattern(p)], out: 0, inserts: [] });
    return Object.assign(tr, { level: 80, pan: 0, sends: [], ...trMore });
  };

  if (phraseTracks) {
    const things = phraseTracks.map((pt, slot) => [pt.kind || 'singer', (slot - 2.5) * 70, 0, pt.set || set, 90]);
    const st = T.state({ ...table(things, [], { from: 'KEYS', chosen: -1, ...(mics ? { mics } : {}) }), room });
    const roomTr = Object.assign(M.newTrack(0, { name: 'ROOM', mode: 0, patterns: [E.fillPattern(M.newPattern('A', len))], out: 0, inserts: [] }),
      { level: 80, pan: 0, sends: [], host: { id: T.ID, v: 1, name: 'R', notes: 'KEYS', state: st } });
    const tracks = apart
      ? [Object.assign(M.newTrack(0, { name: 'PAD', mode: 0, patterns: [E.fillPattern(M.newPattern('A', len))], out: 0, inserts: [] }), { level: 0, mute: 1, sends: [] }),
         ...phraseTracks.map((pt, k) => makeTrack('S' + k, pt.notes, pt.patch ? { patch: pt.patch } : {}))]
      : [roomTr, ...phraseTracks.map((pt, k) => makeTrack('S' + k, pt.notes, { stands: k, ...(pt.patch ? { patch: pt.patch } : {}) }))];
    s.sections = [Object.assign({}, s.sections[0], { bars: Math.max(bars, 8) })];
    s.scenes = s.scenes.map(x => ({ ...x, pats: tracks.map(() => 0) }));
    return Object.assign(s, { bpm, buses: [], tracks, scale: 'CHROMATIC', mix: Object.assign(M.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, limiter: 0 }) });
  }

  const st0 = table([[kind, 0, 0, set, 90], ...extraThings], [], { from: 'KEYS', chosen: -1, ...(mics ? { mics } : {}) });
  if (worn) st0.things[0].worn = worn;
  if (mends) st0.things[0].mends = mends;
  const st = T.state({ ...st0, room });
  const roomTr = Object.assign(M.newTrack(0, { name: 'ROOM', mode: 0, patterns: [E.fillPattern(M.newPattern('A', len))], out: 0, inserts: [] }),
    { level: 80, pan: 0, sends: [], host: { id: T.ID, v: 1, name: 'R', notes: 'KEYS', state: st } });
  const vTr = makeTrack('SINGER', notes, apart ? {} : { stands: 0 });
  const padTr = Object.assign(M.newTrack(0, { name: 'PAD', mode: 0, patterns: [E.fillPattern(M.newPattern('A', len))], out: 0, inserts: [] }), { level: 0, mute: 1, sends: [] });
  const tracks = apart ? [padTr, vTr] : [roomTr, vTr];
  s.sections = [Object.assign({}, s.sections[0], { bars: Math.max(bars, 8) })];
  s.scenes = s.scenes.map(x => ({ ...x, pats: tracks.map(() => 0) }));
  return Object.assign(s, { bpm, buses: [], tracks, scale: 'CHROMATIC', mix: Object.assign(M.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, limiter: 0 }) });
}

async function startSong(song, o = {}) {
  const e = await openEngine(o);
  e.song = song;
  assert.equal(e.call('setSong', JSON.stringify(H.expand(song, false))), true, 'engine took song');
  e.call('transport', { mode: o.mode || 'SONG' });
  if (o.from) e.call('locate', { bar: o.from });
  if (o.playing !== false) e.call('play');
  return e;
}

// Compute energy in 9 log-spaced bands covering 150 Hz to 8000 Hz via windowed DFT bins
const BANDS_9 = [
  [150, 260], [260, 420], [420, 680], [680, 1100], [1100, 1700],
  [1700, 2600], [2600, 4000], [4000, 6000], [6000, 8500],
];
function nineBandsDb(buf, fromSec, toSec, rate = SR) {
  const i0 = Math.round(fromSec * rate), i1 = Math.round(toSec * rate);
  const win = 2048, hop = 1024;
  const energy = new Float64Array(9);
  let frames = 0;
  // Precompute Hann window
  const hann = new Float64Array(win);
  for (let i = 0; i < win; ++i) hann[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / win);
  // Precompute frequency grids per band (step 25 Hz inside each band)
  const grids = BANDS_9.map(([lo, hi]) => {
    const pts = [];
    const step = Math.max(15, (hi - lo) / 10);
    for (let f = lo + step * 0.5; f < hi; f += step) pts.push(2 * Math.PI * f / rate);
    return pts;
  });
  for (let pos = i0; pos + win <= i1; pos += hop) {
    ++frames;
    for (let b = 0; b < 9; ++b) {
      let s = 0;
      for (const w of grids[b]) {
        let re = 0, im = 0;
        for (let i = 0; i < win; ++i) {
          const v = buf[pos + i] * hann[i];
          re += v * Math.cos(w * i);
          im += v * Math.sin(w * i);
        }
        s += (re * re + im * im) / (win * win);
      }
      energy[b] += s / grids[b].length;
    }
  }
  return Array.from(energy, e => 10 * Math.log10(e / Math.max(1, frames) + 1e-20));
}

const PHRASE = [
  [4, 62, 6, 'ma'], [10, 64, 6, 'la'], [16, 67, 6, 'pa'], [22, 65, 6, 'ta'],
  [32, 64, 6, 'ba'], [38, 62, 6, 'na'], [44, 60, 8, 'ah'],
];

test('singer: folder passes table-things --check', () => {
  assert.deepEqual(check('singer'), []);
});

test('whole body before the microphone is the track\'s own voice within 1.5 dB in nine bands', async () => {
  const notes = [
    [4, 62, 8, 'la'], [12, 65, 8, 'see'], [20, 69, 8, 'so'], [28, 64, 8, 'ma'],
  ];
  // 1) Near microphone (mix: 0): standing right before the close mic
  const near = (await (await startSong(makeSingerSong({ notes, room: { ...ROOM, mix: 0 } }))).render(5.0)).L;
  const dry = (await (await startSong(makeSingerSong({ notes, apart: true }))).render(5.0)).L;
  const bNear = nineBandsDb(near, 0.5, 4.5);
  const bDry = nineBandsDb(dry, 0.5, 4.5);
  const diffsNear = bNear.map((v, i) => v - bDry[i]);
  console.log('  9-band diff (near mic, dB):', diffsNear.map(d => d.toFixed(2)).join(' '));
  for (let i = 0; i < 9; ++i) {
    assert(Math.abs(diffsNear[i]) < 1.5, `near band ${i} (${BANDS_9[i].join('-')} Hz): ${diffsNear[i].toFixed(2)} dB`);
  }

  // 2) Room pair standing 30 cm directly in front of the mouth (mouth at [0, 19, 150] with turn=90 -> facing +y)
  const pairSong = makeSingerSong({
    notes,
    room: { w: 800, d: 600, h: 300, walls: 'CURTAIN', mix: 100 },
    mics: [[-2, 49, 150], [2, 49, 150]],
  });
  const pair = (await (await startSong(pairSong)).render(5.0)).L;
  const bPair = nineBandsDb(pair, 0.5, 4.5);
  const diffsPair = bPair.map((v, i) => v - bDry[i]);
  console.log('  9-band diff (30 cm pair, dB):', diffsPair.map(d => d.toFixed(2)).join(' '));
  for (let i = 0; i < 9; ++i) {
    assert(Math.abs(diffsPair[i]) < 1.5, `pair band ${i} (${BANDS_9[i].join('-')} Hz): ${diffsPair[i].toFixed(2)} dB`);
  }
});

test('mouth and sound agree to 20 ms, with phonetic articulation and muscle smoothing', async () => {
  // Spaced words with distinct articulators and a long rest for a breath
  const notes = [
    [4, 64, 6, 'ma'],   // 0.50 s: M (lips=1, nose=1) -> AA (jaw~0.94)
    [16, 65, 6, 'la'],  // 2.00 s: L (tongue~0.95) -> AA
    [28, 67, 6, 'pa'],  // 3.50 s: P (lips=1) -> AA
    [40, 64, 6, 'ta'],  // 5.00 s: T (tongue~0.88) -> AA
  ];
  const e = await startSong(makeSingerSong({ notes, patch: voicePatch({ phrasing: 0 }) }));
  const trace = [];
  const audio = e.render(6.2, [128], (sample, st) => {
    const t = st.tabletop.things[0];
    trace.push({ sec: sample / SR, jaw: t[3], lips: t[4], tongue: t[5], nose: t[6], breath: t[7], loud: t[8], phone: t[12] });
  });

  // Check mouth smoothness: no instantaneous step jumps > 0.25 in a single 2.67 ms block
  let maxStep = 0;
  for (let i = 1; i < trace.length; ++i) {
    for (const k of ['jaw', 'lips', 'tongue', 'nose', 'breath']) {
      assert(trace[i][k] >= 0 && trace[i][k] <= 1, `${k} out of [0,1]: ${trace[i][k]}`);
      maxStep = Math.max(maxStep, Math.abs(trace[i][k] - trace[i - 1][k]));
    }
  }
  assert(maxStep > 0.01 && maxStep < 0.28, `muscle smoothness maxStep=${maxStep.toFixed(3)}`);

  // Helper: peak value of articulator in [a, b] s
  const peakOf = (key, a, b) => Math.max(...trace.filter(q => q.sec >= a && q.sec <= b).map(q => q[key]));
  // Helper: time when audio envelope crosses 25% of peak around a word
  const audioOnset = (a, b) => {
    const win = 240; // 5 ms
    let mx = 0;
    const vals = [];
    for (let s = Math.round(a * SR); s + win < Math.round(b * SR); s += 128) {
      let e2 = 0; for (let i = 0; i < win; ++i) e2 += audio.L[s + i] ** 2;
      const r = Math.sqrt(e2 / win); mx = Math.max(mx, r); vals.push([s / SR, r]);
    }
    return vals.find(([, r]) => r > mx * 0.22)?.[0] ?? -1;
  };
  // Time when mouth activity (or jaw release for voiceless stops) crosses 0.25 around a word
  const mouthOnset = (a, b, jawOnly = false) => trace.find(q => q.sec >= a && q.sec <= b && (jawOnly ? q.jaw : Math.max(q.jaw, q.lips, q.tongue)) > 0.25)?.sec ?? -1;

  // Check phonetic accuracy on each word
  assert(peakOf('lips', 0.35, 0.58) > 0.70, `M lips: ${peakOf('lips', 0.35, 0.58)}`);
  assert(peakOf('nose', 0.35, 0.58) > 0.65, `M nose: ${peakOf('nose', 0.35, 0.58)}`);
  assert(peakOf('jaw', 0.50, 1.15) > 0.75, `AA jaw: ${peakOf('jaw', 0.50, 1.15)}`);
  assert(peakOf('tongue', 1.85, 2.15) > 0.65, `L tongue: ${peakOf('tongue', 1.85, 2.15)}`);
  assert(peakOf('lips', 3.35, 3.60) > 0.65, `P lips: ${peakOf('lips', 3.35, 3.60)}`);
  assert(peakOf('tongue', 4.85, 5.15) > 0.60, `T tongue: ${peakOf('tongue', 4.85, 5.15)}`);

  // Check mouth/sound onset agreement <= 20 ms across all four words
  // (Voiceless stops P, T close silently before the beat and burst into the vowel when the jaw opens)
  const lags = [];
  for (const [label, a, b, jawOnly] of [['ma', 0.30, 0.90, false], ['la', 1.80, 2.40, false], ['pa', 3.30, 3.90, true], ['ta', 4.80, 5.40, true]]) {
    const ta = audioOnset(a, b), tm = mouthOnset(a, b, jawOnly);
    assert(ta > 0 && tm > 0, `${label}: missing onset audio=${ta} mouth=${tm}`);
    const lagMs = (tm - ta) * 1000;
    lags.push(`${label}:${lagMs.toFixed(1)}ms`);
    assert(Math.abs(lagMs) <= 20, `${label}: mouth/sound disagree by ${lagMs.toFixed(1)} ms (mouth=${tm.toFixed(3)}, audio=${ta.toFixed(3)})`);
  }
  console.log('  mouth-sound onset lags:', lags.join(', '));

  // Check breath rises during long rest before second phrase when phrased
  const breathNotes = [[4, 62, 12, 'la'], [32, 64, 12, 'la']];
  const eb = await startSong(makeSingerSong({ notes: breathNotes, patch: voicePatch({ phrasing: 80 }) }));
  let maxBreath = 0;
  eb.render(5.0, [128], (s, st) => { if (s / SR > 2.4 && s / SR < 4.1) maxBreath = Math.max(maxBreath, st.tabletop.things[0][7]); });
  assert(maxBreath > 0.30, `breath intake before phrase: ${maxBreath.toFixed(3)}`);
});

test('jump against playing through matches mouth and sound', async () => {
  // 1) Phrase after a rest (> 2.2 s so SingerLine wakes cleanly at bar 2): both mouth and audio match
  const notesRest = [
    [0, 60, 6, 'ma'],
    [36, 67, 8, 'ta'], [44, 64, 8, 'pa'], [52, 62, 8, 'la'],
  ];
  const songRest = makeSingerSong({ notes: notesRest, patch: voicePatch({ phrasing: 0 }), bars: 8, len: 64 });
  const eFull = await startSong(songRest);
  eFull.render(4.0); // bar 0..2
  const fullSnap = [];
  const fullAudio = eFull.render(2.5, [128], (s, st) => {
    if (Math.abs(s / SR - 1.2) < 0.002 || Math.abs(s / SR - 2.0) < 0.002)
      fullSnap.push(st.tabletop.things[0].slice(3, 8));
  });

  const eJump = await startSong(songRest, { from: 2 });
  const jumpSnap = [];
  const jumpAudio = eJump.render(2.5, [128], (s, st) => {
    if (Math.abs(s / SR - 1.2) < 0.002 || Math.abs(s / SR - 2.0) < 0.002)
      jumpSnap.push(st.tabletop.things[0].slice(3, 8));
  });

  assert.equal(fullSnap.length, jumpSnap.length);
  assert(fullSnap.length >= 2, 'captured snapshots');
  for (let k = 0; k < fullSnap.length; ++k) {
    for (let j = 0; j < 5; ++j) {
      const diff = Math.abs(fullSnap[k][j] - jumpSnap[k][j]);
      assert(diff < 0.03, `snap ${k} mouth[${j}]: played=${fullSnap[k][j].toFixed(4)} jump=${jumpSnap[k][j].toFixed(4)}`);
    }
  }
  const dLevel = Math.abs(db(rms(fullAudio, SR * 0.5)) - db(rms(jumpAudio, SR * 0.5)));
  assert(dLevel < 0.5, `audio level after jump differs by ${dLevel.toFixed(2)} dB`);

  // 2) Continuous singing across bar 2: mouth after jump still matches played-through
  const notesCont = [
    [4, 60, 8, 'ma'], [12, 64, 8, 'la'], [20, 65, 8, 'ba'],
    [36, 67, 8, 'ta'], [44, 64, 8, 'pa'], [52, 62, 8, 'la'],
  ];
  const songCont = makeSingerSong({ notes: notesCont, patch: voicePatch({ phrasing: 0 }), bars: 8, len: 64 });
  const cFull = await startSong(songCont); cFull.render(4.0);
  let mFull = null; cFull.render(2.2, [128], (s, st) => { if (Math.abs(s / SR - 1.8) < 0.002) mFull = st.tabletop.things[0].slice(3, 8); });
  const cJump = await startSong(songCont, { from: 2 });
  let mJump = null; cJump.render(2.2, [128], (s, st) => { if (Math.abs(s / SR - 1.8) < 0.002) mJump = st.tabletop.things[0].slice(3, 8); });
  for (let j = 0; j < 5; ++j) assert(Math.abs(mFull[j] - mJump[j]) < 0.03, `continuous mouth[${j}]: ${mFull[j]} vs ${mJump[j]}`);
});

test('blocks of 16, 128, 256 produce identical sound and mouth', async () => {
  const song = makeSingerSong({ notes: PHRASE.slice(0, 4), patch: voicePatch({ phrasing: 0 }) });
  const run = async blocks => {
    const e = await startSong(song);
    const out = e.render(3.0, blocks);
    const told = e.status().tabletop.things[0].slice(3, 13);
    return { out, told };
  };
  const r128 = await run([128]);
  for (const [label, blocks] of [['16', [16]], ['256', [256]], ['mixed', [16, 128, 256]]]) {
    const r = await run(blocks);
    same(r128.out, r.out, 2e-5);
    for (let i = 0; i < 10; ++i) {
      assert(Math.abs(r128.told[i] - r.told[i]) < 1e-3, `block ${label} told[${i}]: ${r128.told[i]} vs ${r.told[i]}`);
    }
  }
});

test('loop seam, change of words, and stop', async () => {
  // 1) Loop seam (2-bar pattern looped over 6 seconds = 1.5 loops)
  const loopSong = makeSingerSong({ notes: [[4, 62, 8, 'la'], [20, 65, 10, 'ma']], len: 32, bars: 2 });
  const el = await startSong(loopSong, { mode: 'PATTERN' });
  const b1 = el.render(4.0);
  const b2 = el.render(4.0);
  assert(rms(b1, SR * 0.5) > 0.01 && rms(b2, SR * 0.5) > 0.01, 'sings across loop seam');
  assert(peak(b2) < 3.9);

  // 2) Change of words while singing: ma (lips high) -> la (tongue high)
  const wordSong = w => makeSingerSong({ notes: Array.from({ length: 8 }, (_, i) => [i * 8, 64, 6, w]), len: 64, bars: 8 });
  const ew = await startSong(wordSong('ma'));
  let lipsBefore = 0, tongueAfter = 0;
  ew.render(2.0, [128], (_, st) => { lipsBefore = Math.max(lipsBefore, st.tabletop.things[0][4]); });
  assert.equal(ew.call('setSong', JSON.stringify(H.expand(wordSong('la'), false))), true);
  ew.render(2.5, [128], (s, st) => { if (s / SR > 0.5) tongueAfter = Math.max(tongueAfter, st.tabletop.things[0][5]); });
  assert(lipsBefore > 0.65 && tongueAfter > 0.60, `word change: lipsBefore=${lipsBefore.toFixed(2)} tongueAfter=${tongueAfter.toFixed(2)}`);

  // 3) Stop: fades to silence and mouth closes to 0
  ew.call('stop');
  ew.render(0.4);
  const quiet = ew.render(0.4);
  assert(db(rms(quiet)) < -60, `after stop: ${db(rms(quiet)).toFixed(1)} dB`);
  const mouthAfter = ew.status().tabletop.things[0].slice(3, 8);
  assert(mouthAfter.every(v => v < 0.02), `mouth closed after stop: ${mouthAfter}`);
});

test('chest ring, all four damage faults, mending, and blows (chest impact, return on time)', async () => {
  const notes = [[0, 62, 14, 'la'], [16, 65, 14, 'la'], [32, 67, 14, 'la'], [48, 64, 14, 'la']];
  const renderFault = async (worn = null, set = {}) => {
    const e = await startSong(makeSingerSong({ notes, worn, set, room: { ...ROOM, mix: 0 } }));
    const out = e.render(3.0);
    return { out, told: e.status().tabletop.things[0].slice(3, 13) };
  };
  const whole = await renderFault();
  const leak = await renderFault([['leak', 0, 1]]);
  const split = await renderFault([['split', 0, 1]]);
  const hang = await renderFault([['hang', 0, 1]]);
  const turned = await renderFault([['turned', 0, 1]]);

  // Leak: quieter overall, adds hiss
  assert(db(rms(leak.out, SR * 0.5)) < db(rms(whole.out, SR * 0.5)) - 1.2, 'leak drops level');
  // Split (crack): distinct waveform/spectrum
  let maxSplitDiff = 0;
  for (let i = SR; i < whole.out.L.length; ++i) maxSplitDiff = Math.max(maxSplitDiff, Math.abs(split.out.L[i] - whole.out.L[i]));
  assert(maxSplitDiff > 0.015, `crack alters voice: diff=${maxSplitDiff.toFixed(4)}`);
  // Hanging jaw: jaw forced open >= 0.85, spectral shift
  assert(hang.told[0] >= 0.85, `hanging jaw stays open: ${hang.told[0]}`);
  // Head turned away: yaw ~1.35 rad and highs (> 2.5 kHz) attenuated by > 3 dB
  assert(Math.abs(turned.told[7]) > 1.0, `head turned yaw=${turned.told[7]}`);
  const bw = nineBandsDb(whole.out.L, 0.5, 2.5), bt = nineBandsDb(turned.out.L, 0.5, 2.5);
  assert(bt[6] < bw[6] - 3.0 && bt[7] < bw[7] - 3.0, `turned head dims highs: ${(bt[6] - bw[6]).toFixed(1)}, ${(bt[7] - bw[7]).toFixed(1)} dB`);

  const eRef = await startSong(makeSingerSong({ notes }));
  const refA = eRef.render(7.5);
  const eHit = await startSong(makeSingerSong({ notes, set: { WEAR: 0 } })); // WEAR=0 so blow tests transient response cleanly without permanent fault changing recovery
  eHit.render(2.0);
  // A mallet is thrown at the chest right as the second syllable starts
  assert(tosses(eHit, 'mallet', [0, 52, 117], [0, -230, 65]));
  const post = eHit.render(5.5);
  const level = (take, t) => db(rms(take, Math.round(t * SR), Math.round((t + .15) * SR)));
  assert(Math.abs(level(post, .16) - level(refA, 2.16)) < 3, 'the syllable stays audible');
  const recDb = db(rms(post, Math.round(2.2 * SR), Math.round(4.5 * SR)));
  const refRecDb = db(rms(refA, Math.round(4.2 * SR), Math.round(6.5 * SR)));
  assert(Math.abs(recDb - refRecDb) < 0.5, `returns in right place: hit=${recDb.toFixed(1)} dB vs ref=${refRecDb.toFixed(1)} dB`);
  // Direct correlation check after recovery
  let dot = 0, p1 = 0, p2 = 0;
  for (let i = Math.round(2.3 * SR); i < Math.round(4.5 * SR); ++i) {
    const a = post.L[i], b = refA.L[Math.round(2.0 * SR) + i];
    dot += a * b; p1 += a * a; p2 += b * b;
  }
  const corr = dot / Math.sqrt(p1 * p2 + 1e-20);
  assert(corr > 0.99, `recovery stays phase-aligned with track: corr=${corr.toFixed(4)}`);

  // Hard blow with WEAR=100 breaks a fault and tabletopWorn reports it; mending restores it
  const eBreak = await startSong(makeSingerSong({ notes, set: { WEAR: 100 } }));
  eBreak.render(0.2);
  assert(tosses(eBreak, 'brick', [0, 32, 48], [0, -520, 20]));
  eBreak.render(0.4);
  const wList = eBreak.call('tabletopWorn', 0, 0, 0);
  assert(wList.length >= 3 && wList[0] >= 18 && wList[0] <= 21, `hard blow records wear: ${JSON.stringify(wList)}`);
  const brokenMask = eBreak.status().tabletop.things[0][9];
  assert(brokenMask > 0, `broken mask set: ${brokenMask}`);
  // Mend restores brokenMask to 0
  const mendedSong = makeSingerSong({ notes, set: { WEAR: 100 }, mends: 1 });
  assert.equal(eBreak.call('setValues', [[['tracks', 0, 'inserts', 0, 'tabletop'], T.spec(mendedSong.tracks[0].host.state, mendedSong)]]), true);
  eBreak.render(0.05);
  assert.equal(eBreak.status().tabletop.things[0][9], 0, 'mended restores whole body');
});

test('no heap allocation on the sounding thread', async () => {
  const song = makeSingerSong({ notes: PHRASE });
  Object.assign(song.tracks[0].host.state, { flings: [[8, 1, 0, 0, 149, 0, 0, -240]] });
  const e = await startSong(song);
  // Warm up (initial buffers & singer net state already allocated off-thread in setSong/provision)
  e.render(0.25, [128]);
  const sbrk0 = e.m._s88_heap(0), used0 = e.m._s88_heap(1);
  // Process 2 seconds across mixed block sizes (16, 128, 256) with singing + blow!
  const blocks = [16, 128, 256, 16, 128];
  for (let at = 0, k = 0; at < SR * 2; ++k) {
    const b = blocks[k % blocks.length];
    e.m._s88_process(b);
    at += b;
  }
  const sbrk1 = e.m._s88_heap(0), used1 = e.m._s88_heap(1);
  console.log(`  heap during audio: sbrk delta=${sbrk1 - sbrk0}, uordblks delta=${used1 - used0}`);
  assert.equal(sbrk1, sbrk0, `sbrk grew by ${sbrk1 - sbrk0} bytes during _s88_process`);
  assert.equal(used1, used0, `malloc uordblks changed by ${used1 - used0} bytes during _s88_process`);
});

test('works with M.VOICES / SE_SUNG characters too', async () => {
  const monkPatch = voicePatch({ engine: SUNG_ENGINE, voiceType: 12 }); // MONK
  const notes = [[4, 48, 8, 'ma'], [16, 50, 8, 'la']];
  const e = await startSong(makeSingerSong({ notes, patch: monkPatch }), { loadBanks: true });
  let maxJaw = 0, maxLips = 0;
  const out = e.render(3.2, [128], (_, st) => {
    maxJaw = Math.max(maxJaw, st.tabletop.things[0][3]);
    maxLips = Math.max(maxLips, st.tabletop.things[0][4]);
  });
  assert(rms(out, SR * 0.5) > 0.005, `monk sounds through robot: ${db(rms(out, SR * 0.5)).toFixed(1)} dB`);
  assert(maxJaw > 0.5 && maxLips > 0.5, `monk moves mouth: jaw=${maxJaw.toFixed(2)} lips=${maxLips.toFixed(2)}`);
});

test('cost of six singing robots at once', async () => {
  const sixTracks = Array.from({ length: 6 }, (_, i) => ({
    notes: [
      [4, 60 + i, 10, 'la'], [16, 62 + i, 10, 'ma'], [28, 64 + i, 10, 'pa'], [40, 60 + i, 10, 'ta'],
    ],
  }));
  const measure = async apart => {
    let best = Infinity;
    for (let r = 0; r < 2; ++r) {
      const e = await startSong(makeSingerSong({ phraseTracks: sixTracks, apart, room: { ...ROOM, mix: 50 } }));
      e.render(0.5); // settle
      const res = e.render(4.0, [128]);
      assert(rms(res) > 0.01, 'six are singing');
      best = Math.min(best, res.cpuMs / 40); // % of one core (cpuMs / 4000ms * 100)
    }
    return best;
  };
  const sixInRoom = await measure(false);
  const sixPlain = await measure(true);
  const bodyOverhead = sixInRoom - sixPlain;
  console.log(`  six singing robots in room: ${sixInRoom.toFixed(2)}% of a core (six plain singers: ${sixPlain.toFixed(2)}%, room+bodies overhead: ${bodyOverhead.toFixed(2)}%)`);
  assert(sixInRoom < 60, `six singing robots too slow: ${sixInRoom.toFixed(2)}%`);
  assert(bodyOverhead < 12, `six robot bodies + room overhead too high: ${bodyOverhead.toFixed(2)}%`);
});

const cast = ['singer', 'baritone', 'choristers', 'giant', 'kettle'];

test('GM 47 stands at a pedal timpani and Chipmunk keeps its kettle', async () => {
  const m = await stage();
  const patches = JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'), 'utf8'));
  const song = JSON.parse(m.blank);
  const { patch } = patches.find(p => p.patch?.instrument?.id === 'kettle-drum');
  Object.assign(song.tracks[0], { patch, mode: 1 });
  m.load(JSON.stringify(song));
  assert((await m.did('stand.all')).ok);
  const slot = m.M.song.tracks[0].stands;
  assert.equal(m.T.at(m.table(), slot).kind, 'kettle');
  // The headless command runner has the song but no display. Load the
  // look against that same window and collect the parts it requests.
  let draw;
  runInNewContext(readFileSync(join(root, 'ui/table/things/kettle/look.js'), 'utf8'), {
    window: m.w, S88TableStand: { singing: (_, shapes, paint) => paint },
    S88TableLook: (_, paint) => { draw = paint; },
  });
  const parts = slot => {
    const names = [];
    draw({ in: (_, fn) => fn(), part: name => names.push(name) }, {}, { slot });
    return names;
  };
  const drum = parts(slot);
  for (const name of ['bowl', 'hide', 'hoop', 'pedal']) assert(drum.includes(name));
  assert.equal(drum.filter(n => n === 'lug').length, 8);
  assert.equal(drum.filter(n => n === 'felt').length, 2);
  assert(!drum.includes('wheels'));
  m.fresh();
  assert((await m.did('room.add', { kind: 'kettle' })).ok);
  const singer = parts(m.table().things.find(t => t.kind === 'kettle').slot);
  assert(singer.includes('wheels') && singer.includes('lid') && !singer.includes('bowl'));
});

test('cast: each singer brings a singing track, with its own presets and mouth', async () => {
  const m = await stage();
  for (const kind of cast) {
    m.fresh();
    assert.deepEqual(check(kind), []);
    const step = await m.did('room.add', { kind });
    assert(step.ok);
    assert.deepEqual(holds(m, step), []);
    const t = m.table().things.find(x => x.kind === kind);
    const track = () => m.M.song.tracks.find(x => x.stands === t.slot);
    assert(track().patterns[0].notes.every(n => n.w));
    assert(!m.table().strings.some(x => x[0] === t.slot));
    assert((await m.did('room.wear', {slot:t.slot, what:'hang', how:1})).ok);
    assert.equal(m.T.asWorn(m.T.at(m.table(),t.slot)).told[6],4);
    assert((await m.did('room.mend', {slot:t.slot})).ok);
    const patch = JSON.stringify(track().patch);
    const name = m.T.kind(kind).presets.at(-1)[0];
    assert((await m.did('room.preset', { slot: t.slot, name })).ok);
    assert.notEqual(JSON.stringify(track().patch), patch);
    const wrong = kind === 'giant' ? 'Twins' : 'Deeper';
    assert(!(await m.did('room.preset', { slot: t.slot, name: wrong })).ok);
    const solids = T.solidsOf({kind, set:{}});
    for (const p of drawn(kind)) for (const a of p.points)
      assert(Math.min(...solids.map(q=>outside(q,a)))<.7, kind+' '+p.name);
    const parts = drawn(kind, { told: [.74, 0, .88, 0, .35, .5, 0, .12, 0, 1, .8, .5] });
    if (kind === 'giant' || kind === 'kettle') assert(new Set(parts.map(p => p.name)).size <= 10);
    else assert(parts.length <= (kind === 'choristers' ? 96 : 32));
    assert(parts.every(p => p.points.every(a => a.every(Number.isFinite))));
  }
});

test('cast: M, B and P shut every mouth, OW purses and AA opens it', () => {
  for (const [kind,name,count] of [
    ['singer','mouth',1], ['baritone','mouth',1], ['choristers','mouth',3],
    ['giant','rim',1], ['kettle','lid',1], ['kettle','whistle',1],
  ]) {
    const pose = (jaw,lips,phone) => drawn(kind, { told: [jaw,lips,0,0,0,0,0,0,0,phone] })
      .filter(p => p.name.endsWith(name)).map(p => p.points);
    const shut = pose(.04,1,33);
    assert.equal(shut.length,count);
    for (const ph of [16,19]) assert.deepEqual(pose(.04,1,ph),shut);
    const travel = (points,i) => Math.max(...points.map(([x,y,z],j) => {
      const [a,b,c] = shut[i][j];
      return Math.hypot(x-a,y-b,z-c);
    }));
    const round = pose(.56,.52,12).map(travel);
    pose(.94,0,1).map(travel).forEach((wide,i) => {
      assert(round[i]>.25 && wide>round[i]+.5, kind+' '+name);
    });
  }
  const steam = drawn('giant', {told:[.12,.1,.74,0,.52,0,0,0,0,26]});
  assert(steam.some(p => p.name==='bubble'));
});

test('cast: nine bands at the mouth of each body, against the same track apart', async () => {
  const m = await stage();
  for (const kind of cast) {
    m.fresh();
    assert((await m.did('room.add', { kind })).ok);
    const track = m.M.song.tracks.at(-1), patch = structuredClone(track.patch);
    const root = track.patterns[0].notes[0].n;
    const notes = [[4,root,6,'la'],[10,root+4,6,'ma'],[16,root+7,6,'so']];
    const take = async apart => {
      const e = await startSong(makeSingerSong({ kind, notes, patch, apart }));
      const a = e.render(2.9);
      return nineBandsDb(a.L.map((x,i) => .5*(x+a.R[i])), .5, 2.75);
    };
    const dry = await take(true), wet = await take(false);
    const diff = Math.max(...dry.map((x,i) => Math.abs(x-wet[i])));
    console.log(' ',kind,'largest difference',diff.toFixed(2),'dB');
    assert(diff < 1.5);
  }
});

test('cast: the three rooms open in succession, and the boot interrupts a bell', async () => {
  const m = await stage();
  m.fresh();
  for (const preset of ['little-lamb','night-watch','last-bell']) {
    const step = await m.did('room.use', { preset });
    assert(step.ok);
    assert.deepEqual(holds(m, step), []);
    const score = m.T.START.find(x => x.id === preset);
    assert.equal(m.M.song.tracks.length, JSON.parse(m.blank).tracks.length + score.players.length);
    const e = await startSong(structuredClone(m.M.song));
    const a = e.render(2);
    assert(rms(a) > .001);
    if (preset !== 'last-bell') continue;
    e.render(15.6);
    const kettle = e.status().tabletop.things[4];
    assert(kettle[9] > 0);
    const lid = () => T.more(e.status().tabletop,4);
    const up = lid();
    const knock = e.render(.39);
    const rolling = lid();
    assert(up[1]>150 && rolling[0]>up[0] && rolling[2]>220);
    const roll = e.render(.81);
    const flat = lid();
    assert(flat[0]>rolling[0] && flat[1]===0 && flat[2]===0);
    assert(rms(knock)>.004 && rms(roll)>.001);
    const [part] = drawn('kettle',{told:kettle.slice(3),more:flat}).filter(p=>p.name==='lid');
    assert(Math.abs(Math.min(...part.points.map(a=>a[1])))<.01);
    assert(part.points.every(a=>a[2]<-40));
    e.render(.09);
    assert.deepEqual(lid(),flat);
  }
});

test('cast: bare vowels start with the voice, even after a breath', async () => {
  const m = await stage();
  for (const kind of cast) {
    m.fresh();
    assert((await m.did('room.add', { kind })).ok);
    const t = m.M.song.tracks.at(-1), pitch = t.patterns[0].notes[0].n;
    const notes = [[4,pitch,8,'ah'],[16,pitch,6,'ah']];
    const e = await startSong(makeSingerSong({kind, notes, patch: structuredClone(t.patch)}));
    const trace = [];
    const a = e.render(2.7, [128], (s,st) => trace.push({s, jaw:st.tabletop.things[0][3]}));
    for (const start of [.3,1.8]) {
      const window = trace.filter(q => q.s>=start*SR && q.s<(start+.65)*SR);
      for (const q of window) {
        let power = 0;
        for (let i=q.s-128; i<q.s; ++i) power += a.L[i]**2;
        q.amp = Math.sqrt(power/128);
      }
      const edge = .2*Math.max(...window.map(q=>q.amp));
      assert(edge>.001);
      const jaw = window.find(q=>q.jaw>.25), voice = window.find(q=>q.amp>edge);
      const lag = (jaw.s-voice.s)*1000/SR;
      console.log(' ',kind,start,lag.toFixed(1),'ms');
      assert(Math.abs(lag)<=20, kind+' jaw '+lag+' ms');
    }
  }
});

test('cast: six voices singing with the grand, including the air and the strings', async () => {
  const m = await stage();
  for (const two of [false,true]) {
    m.fresh();
    const kinds = ['giant',two?'baritone':'kettle','giant','kettle',two?'singer':'giant','kettle'];
    for (const [i,kind] of kinds.entries())
      assert((await m.did('room.add',{kind,x:(i-2.5)*65,y:70})).ok);
    assert((await m.did('stand.add',{kind:'piano',x:0,y:-95,turn:270})).ok);
    const s = structuredClone(m.M.song);
    s.bpm = 120;
    s.sections[0].bars = 8;
    s.buses = [];
    for (const t of s.tracks) {
      t.sends = []; t.inserts = [];
      if (t.stands==null && t.host?.id!=='stand') continue;
      const n = t.stands==null ? 60 : t.patterns[0].notes[0].n;
      t.patterns[0].len = 128;
      t.patterns[0].notes = Array.from({length:8},(_,i)=>
        M.note({s:i*16,n:n+[0,2,4,0][i%4],l:13,v:85,w:'la'}));
    }
    const e = await startSong(s);
    e.render(.75);
    assert.equal(e.status().tabletop.things.filter(t=>t[0]>.001).length,7);
    const passes = Array.from({length:3},()=>e.render(4,[128]).cpuMs/40);
    console.log(' ',two?'two leads':'light cast',passes.map(x=>x.toFixed(2)).join(' '),'%');
    if (Math.min(...passes)>=20) console.warn('  over budget: six voices and grand');
  }
});

test('cast: a twisted neck turns the treble towards the left microphone', async () => {
  const listen = async worn => {
    const e = await startSong(makeSingerSong({
      notes:[[2,64,12,'see']], worn, mics:[[-40,24,150],[40,24,150]],
      room:{...ROOM, mix:100},
    }));
    const a = e.render(1.6);
    const treble = v => v.reduce((sum,x,i) =>
      i<6000 ? sum : sum+(x-2*v[i-1]+v[i-2])**2, 0);
    return 10*Math.log10(treble(a.L)/treble(a.R));
  };
  assert(Math.abs(await listen(null)) < .1);
  assert(await listen([['turned',0,1]]) > 6);
});

test('a falling bellows breaks into separate parts and records wear',async()=>{
  for (const kind of ['singer','baritone','choristers']) {
    const e = await start(table([[kind,0,0,{WEAR:100}]],[],{flings:[[1,100,0,0,280,170,45,-190]]}));
    e.render(.25);
    const flight = e.status().tabletop.bodies;
    assert.equal(flight.length,1,kind);
    assert(flight[0][5]>200);
    const impact = peak(e.render(.98));
    assert(impact>.01 && impact<4,kind);
    assert(e.status().tabletop.bodies.length>1,kind);
    assert(e.call('tabletopWorn',0,0,0).length>=3,kind);
  }
});
