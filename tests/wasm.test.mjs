// The STELLATE 88 engine compiled to WebAssembly (wasm/build.sh), run in node the way ui/worklet.js runs it:
// load, the library, the demo song, render, non-silent, deterministic, its CPU; the tables model.js mirrors; and
// that the web backend covers every command the plugin answers.
//   node tests/wasm.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { banks } from './banks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = f => join(root, 'ui', f);
const require = createRequire(import.meta.url);
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

/** @param {string} f */
const engineFile = f => process.env.ENGINE ? join(process.env.ENGINE, f) : ui(f);
const S88Engine = require(engineFile('s88engine.js'));
const wasmBinary = readFileSync(engineFile('s88engine.wasm'));
const libJson = readFileSync(ui('samples.json'), 'utf8');
let libBytes;
libBytes = readFileSync(ui('samples.wav'));
const demo = readFileSync(ui('songs/river.json'), 'utf8');

async function engine(sr = 48000, block = 128) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  banks(m, S88Engine);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
  const render = (frames, out) => {
    for (let done = 0; done < frames; done += block) {
      m._s88_process(block);
      const L = m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + block), R = m.HEAPF32.subarray(m._s88_out_right() >> 2, (m._s88_out_right() >> 2) + block);
      if (out) { out.L.push(Float32Array.from(L)); out.R.push(Float32Array.from(R)); }
    }
  };
  const status = () => JSON.parse(m.UTF8ToString(m._s88_status(0)));
  return { m, call, render, status };
}

// ---------------------------------------------------------------- load, play, sound, CPU, determinism
const secs = 8, sr = 48000;
const runs = [];
for (let k = 0; k < 2; ++k) {
  const e = await engine(sr);
  check(e.call('setSong', demo) === true, 'setSong takes the demo song');
  e.call('transport', { mode: 'PATTERN' });
  e.call('play');
  const out = { L: [], R: [] };
  const t0 = process.hrtime.bigint();
  e.render(secs * sr, out);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  let peak = 0, sum = 0, bad = 0, h = 0;
  for (const b of out.L.concat(out.R)) for (const x of b) { if (!Number.isFinite(x)) bad++; peak = Math.max(peak, Math.abs(x)); sum += x * x; h = (h * 31 + Math.round(x * 1e6)) | 0; }
  const st = e.status();
  runs.push({ ms, peak, rms: Math.sqrt(sum / (secs * sr * 2)), bad, h, st });
}
const r0 = runs[0];
console.log(`     ${secs} s of the demo song in ${r0.ms.toFixed(0)} ms: ${(r0.ms / (secs * 1000) * 100).toFixed(1)}% of realtime (one core, node); second run ${(runs[1].ms / (secs * 1000) * 100).toFixed(1)}%; peak ${r0.peak.toFixed(3)}, rms ${r0.rms.toFixed(4)}`);
check(r0.bad === 0 && r0.peak > 0.05 && r0.rms > 0.005, 'the WebAssembly engine plays the demo song: non-silent, finite');
check(r0.st.transport.playing && r0.st.transport.posSteps > 50, 'its status: playing, the transport moved');
check(runs[0].h === runs[1].h, 'deterministic: two engines render the same samples');
check(r0.ms < secs * 1000 * 0.5, 'fast enough: under half of realtime on one core');

// ---------------------------------------------------------------- commands through the C API
{
  const e = await engine(sr);
  e.call('setSong', demo);
  const s = JSON.parse(e.call('getSong'));
  check(s.v === 5 && s.tracks.length === 9 && s.name === 'RIVER', 'getSong: RIVER, 9 tracks, version 5');
  const b = e.call('bake', 0, 0);
  check(Array.isArray(b) && b.length > 0, 'bake returns the notes');
  check(e.call('launchScene', 0) === true && JSON.parse(e.call('getSong')).curScene === 0, 'launchScene');
  check(e.call('ramp', 't1_level', 10, 'JUMP') === true, 'ramp by id');
  e.render(256);
  e.m._s88_status(0);
  check(Math.abs(JSON.parse(e.call('getSong')).tracks[0].level - 10) < 0.01, 'a JUMP ramp lands in the song');
  check(e.call('stutter', 1, 2, 100) === true, 'stutter');
  const samples = e.call('getSamples');
  check(Array.isArray(samples) && samples.length > 0, `getSamples: ${samples.length}`);
  check(e.call('noSuchCommand') === null, 'an unknown command answers null');
  // live MIDI into the engine
  e.call('setSong', demo);
  e.m._s88_midi(0, 0x92, 60, 100);
  e.render(4096);
  check(e.status().pool[2] > 0, 's88_midi: a note on channel 3 plays track 3');
  const lit = () => e.status().heldNotes[2].includes(60);
  check(lit(), 'keyboard lights the MIDI pitch on its routed track');
  e.m._s88_midi(0, 0xb2, 64, 127);
  e.m._s88_midi(0, 0x82, 60, 0);
  e.render(4096);
  check(lit(), 'pedal holds the light after key up');
  e.m._s88_midi(0, 0xb2, 64, 0);
  e.render(4096);
  check(!lit(), 'pedal release clears the light before the tail ends');
}

// ---------------------------------------------------------------- model.js mirrors the engine's tables
{
  const window = {};
  vm.runInNewContext(readFileSync(ui('model.js'), 'utf8'), { window, fetch: () => Promise.reject(new Error('no fetch')), Math, Date, JSON, Array, Object, Float32Array, Int8Array, Int16Array, Uint8Array, DataView, String, Number, Promise, console });
  const M = window.S88;
  const e = await engine(sr);
  const mangles = e.call('mangles'), params = e.call('params');
  check(JSON.stringify(mangles) === JSON.stringify(M.MANGLES), `model.js M.MANGLES is the engine's table (${mangles.length} mangles)`);
  const same = params.length === M.PARAMS.length && params.every((p, i) => p.id === M.PARAMS[i].id && p.name === M.PARAMS[i].name && p.min === M.PARAMS[i].min && p.max === M.PARAMS[i].max && p.def === M.PARAMS[i].def && p.host === !M.PARAMS[i].perform);
  const engDests = e.call('dests');
  const dSame = engDests.length === M.DESTS.length && engDests.every((d, i) => JSON.stringify(d) === JSON.stringify(M.DESTS[i]));
  if (!dSame) engDests.forEach((d, i) => { if (JSON.stringify(d) !== JSON.stringify(M.DESTS[i])) console.log('     dest ' + i + ': engine ' + JSON.stringify(d) + ', model.js ' + JSON.stringify(M.DESTS[i])); });
  check(dSame, `model.js M.DESTS is the engine's destination table (${engDests.length}: everything modulatable)`);
  check(same && M.NUM_PARAMS === 538, `model.js M.PARAMS is the engine's (${M.NUM_PARAMS} host parameters + ${M.PARAMS.length - M.NUM_PARAMS} perform targets)`);
  // M.paramGet reads what the engine reads
  e.call('setSong', demo);
  const st = JSON.parse(e.m.UTF8ToString(e.m._s88_status(0)));
  const song = M.fillInsertGrids(JSON.parse(demo));
  M.song = song;
  check(st.params.length === M.NUM_PARAMS && st.params.every((v, i) => Math.abs(v - M.paramGet(song, i)) < 0.01), 'status params agree with M.paramGet');
  // song version 5: the engine says so; render gives the notes; a chord spelled the same in the engine and in model.js
  check(e.call('settings').songVersion === 5, 'settings: the engine reads song version 5');
  const r = e.call('render', 0, 0, 2);
  check(Array.isArray(r), `render(t, p): the notes (${Array.isArray(r) ? r.length : r})`);
  e.call('setSong', JSON.stringify({ v: 5, name: 'C', key: 9, scale: 'MINOR', tracks: [{ name: 'A', patterns: [{ name: 'A', len: 16, notes: [] }] }], scenes: [{ id: 's1', pats: [0] }], sections: [{ scene: 's1', bars: 1 }] }));
  const chords = [{ root: 'Bb', q: '0 4 7 10 13' }, { deg: 'V', q: '0 5 7 10 14 21', inv: 1 }, { root: 'E', q: '0 3.5 7', bass: 'B' }, { deg: 'bII', q: '0 2 4 6 8 10 12 14 16 18 20 22' }, { deg: 'i' }, { deg: 'VI', q: 'MAJ7' }, { deg: 'III', inv: 1 }, { deg: 'VII', q: '7', bass: 'D' }, { root: 'F#', q: 'M7B5' }, { deg: 'iv', q: 'MIN9', inv: 2 }, { deg: 'V', q: '13', tr: 2 }, { root: 'Bb', q: 'SUS4' }];
  let agree = 0, prev = [];
  for (const c of chords) for (const low of [36, 48, 55]) {
    const a = e.call('spell', c, prev, low), b = M.spellChord(c, prev, low, 9, 'MINOR');
    if (JSON.stringify(a) === JSON.stringify(b)) ++agree; else console.log('     spell', JSON.stringify(c), low, JSON.stringify(a), JSON.stringify(b));
    prev = b.slice(1);
  }
  check(agree === chords.length * 3, `spellChord: the engine's and model.js's agree (${agree} of ${chords.length * 3}, voice-led one after another)`);
}

// ---------------------------------------------------------------- every pad of every factory kit sounds
{
  const kits = JSON.parse(readFileSync(ui('presets/kits.json'), 'utf8')).filter(k => Array.isArray(k.kit));
  const e = await engine(sr), silent = [];
  for (const k of kits) {
    const song = JSON.parse(demo); song.tracks[0].mode = 3; song.tracks[0].kit = k.kit.slice(0, 8); song.tracks[0].mute = 0; song.tracks[0].level = 100;
    if (e.call('setSong', JSON.stringify(song)) !== true) { silent.push(k.name + ': setSong'); continue; }
    for (let pad = 0; pad < Math.min(8, k.kit.length); ++pad) {
      e.call('allOff'); const quiet = { L: [], R: [] }; e.render(sr * 0.05, null);
      e.call('noteOn', 0, pad, 110); const out = { L: [], R: [] }; e.render(Math.round(sr * 0.25), out); e.call('noteOff', 0, pad); e.render(Math.round(sr * 0.1), null);
      let peak = 0; for (const b of out.L.concat(out.R)) for (const v of b) peak = Math.max(peak, Math.abs(v));
      if (!(peak > 1e-3) || !isFinite(peak)) silent.push(k.name + ' pad ' + (pad + 1) + ' (' + (k.kit[pad].name || '?') + ')');
      void quiet;
    }
  }
  check(silent.length === 0, `every pad of the ${kits.length} factory kits sounds${silent.length ? ': silent ' + silent.slice(0, 8).join(', ') : ''}`);
}

// ---------------------------------------------------------------- the web backend answers every command the plugin does
{
  const src = f => readFileSync(join(root, f), 'utf8');
  const cmds = (text, re) => new Set([...text.matchAll(re)].map(m => m[1]));
  const engineCmds = cmds(src('src/stellate88/Commands.cpp'), /cmd == "(\w+)"/g);
  const pluginCmds = cmds(src('src/stellate88/Plugin.cpp'), /cmd == "(\w+)"/g);
  const wb = src('ui/web-backend.js');
  const platform = new Set([...wb.slice(wb.indexOf('// <platform>'), wb.indexOf('// </platform>')).matchAll(/^ {4}(?:async )?(\w+)(?:: | ?\()/gm)].map(m => m[1]));
  const missing = [...pluginCmds].filter(c => !engineCmds.has(c) && !platform.has(c));
  check(missing.length === 0, `web-backend.js covers the plugin's own commands (${[...pluginCmds].filter(c => !engineCmds.has(c)).join(' ')})${missing.length ? ': missing ' + missing.join(' ') : ''}`);
  const bridge = src('ui/bridge.js');
  const documented = cmds(bridge.slice(bridge.indexOf('// The song and the transport'), bridge.indexOf('// ====END')), /\b(\w+)\(/g);
  const undocumented = [...engineCmds, ...pluginCmds].filter(c => !documented.has(c));
  const unknown = [...documented].filter(c => !engineCmds.has(c) && !pluginCmds.has(c) && !platform.has(c));
  check(undocumented.length === 0 && unknown.length === 0, `bridge.js documents every command (${documented.size})${undocumented.length ? ': undocumented ' + undocumented.join(' ') : ''}${unknown.length ? '; unknown ' + unknown.join(' ') : ''}`);
}

// ---------------------------------------------------------------- SMOOTH: a ramp takes its length in musical time
{
  const song = JSON.parse(demo), bpm = song.bpm || 120, bar = Math.round(4 * 60 / bpm * sr), param = 1 * 15 + 2; // (track 2's CUTOFF)
  const at = (smooth, bars) => {
    const e2 = engine(sr);
    return e2.then(e => { e.call('setSong', demo); e.call('transport', { mode: 'SONG' }); e.call('play'); e.render(bar / 4);
      const from = e.status().params[param]; e.call('ramp', param, 127, smooth); const vals = bars.map(b => { e.render(Math.round(b * bar) - (bars.indexOf(b) ? Math.round(bars[bars.indexOf(b) - 1] * bar) : 0)); return e.status().params[param]; }); return { from, vals }; });
  };
  const four = await at('4 BARS', [0.5, 2, 3.75, 4.3]), jump = await at('JUMP', [0.05]), one = await at('1 BAR', [0.5, 1.3]);
  console.log(`     CUTOFF to 127 from ${four.from}: 4 BARS gives ${four.vals.map(v => v.toFixed(1)).join(', ')} at 1/2, 2, 3 3/4, 4.3 bars; JUMP ${jump.vals[0]}; 1 BAR ${one.vals.map(v => v.toFixed(1)).join(', ')}`);
  check(four.vals[0] < 127 && four.vals[1] < 127 && four.vals[2] < 127 && four.vals[0] < four.vals[1] && four.vals[1] < four.vals[2], 'a 4 BARS ramp is still on its way after 2 and 3 3/4 bars (rising)');
  check(Math.abs(four.vals[3] - 127) < 0.01, 'and there after 4 bars');
  check(Math.abs(jump.vals[0] - 127) < 0.01, 'JUMP: there at once');
  check(one.vals[0] < 127 && Math.abs(one.vals[1] - 127) < 0.01, '1 BAR: on its way at half a bar, there after one');
  const eight = await at('8 BARS', [4, 7.75, 8.3]), half = await at('1/2', [0.25, 0.6]);
  console.log(`     8 BARS: ${eight.vals.map(v => v.toFixed(1)).join(', ')} at 4, 7 3/4, 8.3 bars; 1/2: ${half.vals.map(v => v.toFixed(1)).join(', ')} at 1/4, 0.6 bars`);
  check(eight.vals[0] < 127 && eight.vals[1] < 127 && Math.abs(eight.vals[2] - 127) < 0.01, 'an 8 BARS move is on its way after 4 and 7 3/4 bars, there after 8 (REMIX\'s lengths for a fader)');
  check(half.vals[0] < 127 && Math.abs(half.vals[1] - 127) < 0.01, '1/2: there after half a bar');
}

// ---------------------------------------------------------------- ui/worklet.js itself, in an AudioWorklet's scope
// (the file the browser runs: its messages, its blocks, its own timing for MEMORY's CPU; with the page's clock and
// without one, as Safari's worklet has none)
for (const clock of [true, false]) {
  const sent = [];
  let Proc = null;
  class AudioWorkletProcessor { constructor() { this.port = { onmessage: null, postMessage: m => sent.push(m) }; } }
  const scope = { AudioWorkletProcessor, registerProcessor: (name, cls) => { if (name === 's88') Proc = cls; }, sampleRate: sr, currentTime: 0, S88Engine };
  if (clock) scope.performance = { now: () => performance.now() };
  vm.createContext(scope);
  vm.runInContext(readFileSync(ui('worklet.js'), 'utf8'), scope, { filename: 'worklet.js' });
  check(!!Proc, `worklet.js registers its processor (${clock ? 'with' : 'without'} a clock)`);
  if (!Proc) continue;
  const p = new Proc({ processorOptions: { program: wasmBinary } });
  const answer = async id => { for (let i = 0; i < 200; ++i) { const r = sent.find(m => m.type === 'result' && m.id === id); if (r) return JSON.parse(r.json); await new Promise(res => setTimeout(res, 5)); } return undefined; };
  // a message before the engine is there waits for it (as the page sends the library at once)
  const lib = S88Engine.wavData(libBytes); // (its list, and then what the song reads of it: as a page does)
  const bring = () => { for (const m of sent.filter(m => m.type === 'need')) { sent.splice(sent.indexOf(m), 1); p.port.onmessage({ data: { type: 'pieces', list: m.list.map(([id, file, at, n]) => [id, file === 'samples' ? Uint8Array.from(libBytes.subarray(lib.at + at, lib.at + at + n)).buffer : null]) } }); } };
  p.port.onmessage({ data: { type: 'library', id: 1, json: libJson, bytes: lib.bytes } });
  for (let i = 0; i < 400 && !sent.some(m => m.type === 'ready'); ++i) await new Promise(res => setTimeout(res, 5));
  check(sent.some(m => m.type === 'ready' && m.sampleRate === sr), 'it says ready at the rate');
  check((await answer(1)) === true, 'the library loads through it');
  p.port.onmessage({ data: { type: 'call', id: 2, cmd: 'setSong', args: [demo] } });
  bring();
  p.port.onmessage({ data: { type: 'call', id: 3, cmd: 'play', args: [] } });
  bring();
  const out = [[new Float32Array(128), new Float32Array(128)]];
  let peak = 0;
  for (let b = 0; b < Math.ceil(sr / 128); ++b) {
    const first = sent.length;
    p.process([[]], out);
    for (let i = first; i < sent.length; ++i)
      if (sent[i].type === 'turn') p.port.onmessage({ data: sent[i] });
    for (const v of out[0][0]) peak = Math.max(peak, Math.abs(v));
  }
  const statuses = sent.filter(m => m.type === 'status');
  check(peak > 0.01 && statuses.length >= 25, `a second of the demo through it: peak ${peak.toFixed(3)}, ${statuses.length} statuses`);
  p.port.onmessage({ data: { type: 'call', id: 4, cmd: 'cpu', args: [] } });
  const cpu = await answer(4);
  check(cpu && cpu.worklet && cpu.worklet.blocks === Math.ceil(sr / 128) && cpu.block === 128 && cpu.heap > 0 && cpu.clock === (clock ? 'performance.now' : 'Date.now (1 ms)'),
    `the cpu call carries the worklet's own timing (${cpu && cpu.worklet ? cpu.worklet.blocks + ' blocks, ' + cpu.worklet.ms.toFixed(1) + ' ms, ' + cpu.clock : 'none'})`);
  p.port.onmessage({ data: { type: 'call', id: 5, cmd: 'noSuchCommand', args: [] } });
  check((await answer(5)) !== undefined, 'a call it cannot answer still answers');
}

// ---------------------------------------------------------------- all 6 voice/choir/speech engines sound (non-silent, finite)
{
  const e = await engine(sr);
  const voxPath = join(root, 'ui', 'cards', 'vox-ml.bin');
  const voxBytes = readFileSync(voxPath);
  const nm = (() => { const n = e.m.lengthBytesUTF8('vox-ml') + 1, p = e.m._malloc(n); e.m.stringToUTF8('vox-ml', p, n); return p; })();
  const ej = (() => { const n = e.m.lengthBytesUTF8('{}') + 1, p = e.m._malloc(n); e.m.stringToUTF8('{}', p, n); return p; })();
  const pv = e.m._malloc(voxBytes.length);
  e.m.HEAPU8.set(voxBytes, pv);
  check(e.m._s88_load_card(nm, ej, pv, voxBytes.length) === 1, 'vox-ml neural card loads in WASM');
  e.m._free(nm); e.m._free(ej); e.m._free(pv);

  const base = JSON.parse(demo);
  const cases = [
    ['KLATT (0)', 0, 1, 0, 1],
    ['TUBE (1)', 1, 1, 0, 1],
    ['FOF (2)', 2, 2, 0, 2],
    ['CUBE (3)', 3, 2, 0, 2],
    ['VOX-ML SING (4)', 4, 1, 1, 1],
    ['VOX-ML SPEECH (4)', 4, 1, 9, 1],
    ['VOX-ML CHOIR (4, 4V)', 4, 2, 1, 4],
    ['SUNG (5)', 5, 1, 1, 1],
  ];
  let allOk = true;
  const summary = [];
  for (const [label, eng, vt, style, choir] of cases) {
    const s = structuredClone(base);
    const p = structuredClone(base.tracks[7].patch);
    p.filter = 0; p.cut = 127; p.algo = 11;
    p.ops[0].engine = eng; p.ops[0].voiceType = vt; p.ops[0].style = style; p.ops[0].choir = choir;
    p.ops[1].type = 'OFF';
    s.tracks = [Object.assign({}, base.tracks[7], {
      name: label, mode: 0, level: 90, mute: false, solo: false, lyric: 'hello world listen to the river',
      patch: p,
      patterns: [{ name: 'P1', len: 16, notes: [{ s: 0, n: 60, v: 110, d: 8, w: 'hel-' }, { s: 8, n: 64, v: 110, d: 8, w: 'lo' }] }]
    })];
    s.scenes = [{ name: 'S1', pats: [0] }];
    s.sections = [{ scene: 0, bars: 2, repeat: 1 }];
    e.call('setSong', JSON.stringify(s));
    e.call('stop'); e.call('play');
    const out = { L: [], R: [] };
    e.render(sr, out);
    e.call('stop');
    let peak = 0, bad = 0;
    for (const b of out.L.concat(out.R)) for (const x of b) { if (!Number.isFinite(x)) bad++; peak = Math.max(peak, Math.abs(x)); }
    summary.push(`${label}:${peak.toFixed(2)}`);
    if (bad > 0 || peak <= 0.1) allOk = false;
  }
  console.log('     voice engines peaks: ' + summary.join(' '));
  check(allOk, 'all 6 voice/choir/speech engines (KLATT, TUBE, FOF, CUBE, VOX-ML, SUNG) render non-silent finite audio');
}

// ---------------------------------------------------------------- per-pad drum strip EQ & insert DSP effect
{
  const e = await engine(sr);
  const base = JSON.parse(demo);
  const drumIdx = base.tracks.findIndex(t => t.mode === 3);
  const renderDrum = (modFn) => {
    const s = structuredClone(base);
    s.tracks.forEach((t, i) => { t.mute = (i !== drumIdx); t.solo = (i === drumIdx); });
    if (modFn) modFn(s.tracks[drumIdx]);
    e.call('setSong', JSON.stringify(s));
    e.call('stop'); e.call('play');
    const out = { L: [], R: [] };
    e.render(sr, out);
    e.call('stop');
    let sum = 0, bad = 0;
    const flat = [];
    for (const b of out.L) for (const x of b) { if (!Number.isFinite(x)) bad++; sum += x * x; flat.push(x); }
    return { rms: Math.sqrt(sum / flat.length), bad, flat };
  };
  const rDry = renderDrum(null);
  const rEq = renderDrum(tr => {
    tr.kit[0].strip = { level: 100, pan: 0, sends: [0, 0, 0], sendPre: [0, 0, 0], inserts: [], eq: { on: 1, cut: 0, low: 127, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 } };
  });
  const rIns = renderDrum(tr => {
    tr.kit[0].strip = { level: 100, pan: 0, sends: [0, 0, 0], sendPre: [0, 0, 0], inserts: [{ type: 'FUZZLAB', on: 1, mix: 100, mode: 0, p: [80, 60, 50, 50], steps: 0xFFFF }], eq: null };
  });
  let eqDiff = 0, insDiff = 0;
  for (let i = 0; i < rDry.flat.length; i++) {
    eqDiff = Math.max(eqDiff, Math.abs(rEq.flat[i] - rDry.flat[i]));
    insDiff = Math.max(insDiff, Math.abs(rIns.flat[i] - rDry.flat[i]));
  }
  console.log(`     pad 0 strip DSP: dry rms=${rDry.rms.toFixed(4)} eqDiff=${eqDiff.toFixed(4)} insDiff=${insDiff.toFixed(4)}`);
  check(rDry.bad === 0 && rEq.bad === 0 && rIns.bad === 0 && rDry.rms > 0.01 && eqDiff > 0.02 && insDiff > 0.02,
    'drum pad strip EQ and insert FX audibly process audio in WASM');
}

console.log(failures ? 'WASM TEST FAILED' : 'WASM TEST PASSED');
process.exit(failures ? 1 : 0);
