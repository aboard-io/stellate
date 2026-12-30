// THE ARCHIVE CARD (docs/STELLATE88.md 72): the pack in ui/cards is what tools/make_archive_card.py makes of its
// archive.org sources (its hashes, recorded here; with ARCHIVE_SRC=dir, the sources as the tool keeps them, it is built
// again and compared byte for byte); every sample names its source and every source its licence; and the WebAssembly
// engine takes it: in, a spoken word on a SAMPLE operator, a break, a hit on a drum pad, a break chopped; out, silent.
//   node tests/archive_card.test.mjs            ARCHIVE_SRC=.../sources node tests/archive_card.test.mjs
import { runInNewContext } from 'node:vm';
import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
/** @param {string} f */
const ui = f => join(root, 'ui', f);
const require = createRequire(import.meta.url);
let failures = 0;
/** @param {unknown} ok @param {string} what */
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const sha = b => createHash('sha256').update(b).digest('hex');

// the pack as tools/make_archive_card.py builds it (built again when the tool or its cuts change: record both)
const BIN_SHA = 'a69ad31a3b8e6773841103977e81d2208f564de8b9e555250203fb72a19d068a';
const JSON_SHA = '82565f993c8990b6a085e86c57468825fdfd9ec218807386f85b549d5c614ffe';

const bin = readFileSync(ui('cards/archive.bin')), jsonText = readFileSync(ui('cards/archive.json')), ar = JSON.parse(jsonText.toString('utf8'));
check(sha(bin) === BIN_SHA && sha(jsonText) === JSON_SHA, 'the pack is the one recorded: archive.bin ' + bin.length + ' bytes, archive.json ' + jsonText.length);
check(ar.card === 'ARCHIVE' && ar.data.sha256 === BIN_SHA && ar.data.bytes === bin.length && ar.data.format === 'MULAW', 'archive.json names its data: mu-law, its size and hash');
check(bin.length < 8e6, 'a card of a few MB (' + (bin.length / 1e6).toFixed(1) + ' MB)');
const S = ar.samples;
check(S.length >= 40 && S.length <= 128, S.length + ' samples');
check(S.every(s => s.offset >= 0 && s.len > 0 && s.offset + s.len <= bin.length && s.card === 'ARCHIVE' && s.lo === 0 && s.hi === 127), 'every sample is inside the data, on every key');
check(S.every(s => (s.cat === 'SPOKEN' && s.rate === 22050) || (s.cat === 'DANCE' && s.rate === 32000)), 'two categories of its own: SPOKEN at 22.05 kHz, DANCE at 32 kHz');
check(S.every(s => s.len / s.rate >= 0.08 && s.len / s.rate <= 5), 'one-shots of 0.08 to 5 s');
const groups = new Set(S.map(s => s.group));
const lib = new Set(JSON.parse(readFileSync(ui('samples.json'), 'utf8')).map(s => s.group)), gm = new Set(JSON.parse(readFileSync(ui('cards/gm.json'), 'utf8')).samples.map(s => s.group));
check(groups.size === S.length && S.every(s => s.name === s.group && !lib.has(s.group) && !gm.has(s.group)), 'each its own instrument, named as no ROM or GM sample is');
const subs = new Set(S.map(s => s.sub));
check(['COUNTS', 'ANNOUNCER', 'PHRASES', 'BREAKS', 'HITS', 'SHOUTS', 'FX'].every(x => subs.has(x)), 'counts, the announcer, phrases; breaks, hits, shouts and effects');
check(S.filter(s => s.sub === 'BREAKS').every(s => s.bpm > 0 && s.loop && s.loop[0] === 0 && s.loop[1] === s.len && Math.abs(s.len / s.rate - 240 / s.bpm * Math.round(s.len / s.rate / (240 / s.bpm))) < 0.01),
  'the breaks are whole bars at their tempo, looped end to end');
const src = new Map(ar.sources.map(x => [x.id, x]));
check(S.every(s => src.has(s.src) && s.file && s.at >= 0 && s.what), 'every sample names its source, its file, where in it, and what it is');
check(ar.sources.every(x => x.url === 'https://archive.org/details/' + x.id && x.title && x.date && x.marked && /^(Public domain|Public Domain Mark|CC0)/.test(x.basis)),
  'every source: its archive.org page, title, date, how it is marked and the basis it is free on (' + ar.sources.length + ')');
check(ar.sources.filter(x => /1401/.test(x.basis)).every(x => +String(x.date).slice(0, 4) <= 1925), 'the old records the law frees are from 1925 or before');
const credits = readFileSync(ui('CREDITS.txt'), 'utf8');
check(ar.sources.every(x => credits.includes(x.id)), 'ui/CREDITS.txt names every source');

if (process.env.ARCHIVE_SRC) { // built again from the sources: the same bytes
  const out = mkdtempSync(join(tmpdir(), 's88archive-'));
  try {
    execFileSync('python3', ['-I', join(root, 'tools', 'make_archive_card.py'), process.env.ARCHIVE_SRC, out], { stdio: 'pipe' });
    check(sha(readFileSync(join(out, 'archive.bin'))) === BIN_SHA && sha(readFileSync(join(out, 'archive.json'))) === JSON_SHA, 'built again from the sources: the same pack, byte for byte');
  } finally { rmSync(out, { recursive: true, force: true }); }
} else console.log('     (ARCHIVE_SRC not set: the pack is not built again)');

// ---------------------------------------------------------------- the WebAssembly engine takes it
const engine = process.env.S88_ENGINE_DIR || ui('');
const S88Engine = require(resolve(engine, 's88engine.js'));
const m = await S88Engine({ wasmBinary: readFileSync(resolve(engine, 's88engine.wasm')), print() {}, printErr() {} });
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
const SR = 48000, BLOCK = 128;
m._s88_init(SR, BLOCK);
{ const lb = readFileSync(ui('samples.wav')), pj = str(readFileSync(ui('samples.json'), 'utf8')), pb = m._malloc(lb.length); m.HEAPU8.set(lb, pb); m._s88_load_library(pj, pb, lb.length); m._free(pj); m._free(pb); }
const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
const card = on => { const n = str('ARCHIVE'), j = str(on ? jsonText.toString('utf8') : ''), p = on ? m._malloc(bin.length) : 0; if (on) m.HEAPU8.set(bin, p);
  const r = m._s88_load_card(n, j, p, on ? bin.length : 0); m._free(n); m._free(j); if (p) m._free(p); return r; };
const rms = secs => { let s = 0, n = 0; for (let k = 0; k < secs * SR / BLOCK; ++k) { m._s88_process(BLOCK); const L = m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + BLOCK); for (const x of L) { s += x * x; ++n; } } return 20 * Math.log10(Math.sqrt(s / n) + 1e-12); };
const note = (ch, n, secs) => { m._s88_midi(0, 0x90 | ch, n, 110); const a = rms(secs); m._s88_midi(0, 0x80 | ch, n, 0); rms(0.3); return a; };
const songOf = () => JSON.parse(call('getSong'));
// a track's operator A made a SAMPLE of `group`, the rest off, played at its own pitch on C4
const useOn = (t, group) => { const s = songOf(), pa = s.tracks[t].patch;
  pa.ops[0] = Object.assign(pa.ops[0], { type: 'SAMPLE', sample: group, slice: -1, start: 0, rev: 0, keytrack: 1, level: 100, env: { a: 0, d: 8000, s: 100, r: 60 } });
  for (let k = 1; k < 4; ++k) pa.ops[k] = Object.assign(pa.ops[k], { type: 'OFF' });
  pa.filter = 0; call('setSong', JSON.stringify(s)); m._s88_status(0); };

call('setSong', readFileSync(ui('songs/init.json'), 'utf8'));
m._s88_status(0);
const before = call('getSamples').length;
check(card(true) === S.length, 'in: ' + S.length + ' samples added');
const cs = call('cards'), list = call('getSamples');
check(cs.ARCHIVE && cs.ARCHIVE.in && cs.ARCHIVE.name === 'THE ARCHIVE CARD' && list.length === before + S.length, 'cards(): THE ARCHIVE CARD is in');
check(list.filter(x => x.card === 'ARCHIVE').every((x, i) => x.group === S[i].group && x.cat === S[i].cat), 'its samples in the engine\'s list as instruments, in their categories');
const keys = 2, ch = songOf().tracks[keys].midiCh - 1; // (KEYS: a POLY track)
useOn(keys, 'ANN LADIES AND GENTLEMEN');
const spoken = note(ch, 60, 1.0);
check(spoken > -40, 'a spoken phrase on a SAMPLE operator sounds: ' + spoken.toFixed(1) + ' dB');
useOn(keys, 'COUNT 10');
const count = note(ch, 60, 0.4);
check(count > -40, 'a count sounds: ' + count.toFixed(1) + ' dB');
useOn(keys, 'BREAK ORGAN BOX 120');
const brk = note(ch, 60, 2.5);
check(brk > -40, 'a break sounds, held past its bar (it loops): ' + brk.toFixed(1) + ' dB');
// a hit on a drum pad: DRUMS's first pad (its note 36) a SAMPLE of the kick
{ const s = songOf(), d = s.tracks.findIndex(x => x.mode === 3), pad = s.tracks[d].kit[0];
  pad.ops[0] = Object.assign(pad.ops[0], { type: 'SAMPLE', sample: 'HIT KICK', slice: -1, start: 0, keytrack: 0, level: 100 });
  call('setSong', JSON.stringify(s)); m._s88_status(0);
  const kick = note(s.tracks[d].midiCh - 1, pad.note, 0.5);
  check(kick > -40, 'a hit on a drum pad sounds: ' + kick.toFixed(1) + ' dB'); }
// chopped as SAMPLE's CHOP does: by its transients
const bi = list.findIndex(x => x.group === 'BREAK 90 A'), sl = call('chop', bi, 'TRANSIENTS');
check(Array.isArray(sl) && sl.length > 2, 'a break chops by its transients: ' + (sl && sl.length) + ' slices');
// out: silent, the song keeps the name; in again, it plays again
useOn(keys, 'ANN LADIES AND GENTLEMEN');
check(card(false) === 0 && !call('cards').ARCHIVE?.in && call('getSamples').length === before, 'out: the samples gone');
m._s88_status(0);
const gone = note(ch, 60, 0.6);
check(gone < -60 && songOf().tracks[keys].patch.ops[0].sample === 'ANN LADIES AND GENTLEMEN', 'out, the sound is silent (' + gone.toFixed(1) + ' dB) and the song keeps its name');
const initial = m._s88_heap(3);
check(card(true) === S.length, 'all samples reloaded');
check(initial === 64 * 1024 ** 2 && m._s88_heap(3) === initial,
  'reload reuses the retired card within 64 MiB, got ' + (m._s88_heap(3) >> 20));
m._s88_status(0);
const back = note(ch, 60, 1.0);
check(back > -40, 'in again, it plays again: ' + back.toFixed(1) + ' dB');

// Drive the page's card message against a real, nearly full engine.
const tight = await S88Engine({ wasmBinary: readFileSync(resolve(engine, 's88engine.wasm')) });
tight._s88_init(SR, BLOCK);
const held = [];
while (true) {
  const p = tight._malloc(1024 ** 2);
  if (!p) break;
  held.push(p);
}
check(tight._s88_heap(3) === initial && !tight._malloc(bin.length), 'staging needs more room');
let loaded = false;
const scope = {
  AudioWorkletProcessor: class {},
  /** @param {string} name @param {{prototype: object}} Processor */
  registerProcessor(name, Processor) {
    check(name === 's88', 'registered the page processor');
    const worker = Object.create(Processor.prototype);
    worker.m = tight;
    worker.port = { postMessage(/** @type {{type:string, json:string}} */ msg) {
      if (msg.type === 'result') loaded = JSON.parse(msg.json).in === true;
    } };
    worker.handle({ type: 'card', name: 'ARCHIVE', json: jsonText.toString(),
      bytes: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length) });
  }
};
runInNewContext(readFileSync(ui('worklet.js'), 'utf8'), scope);
check(loaded, 'the worklet loaded ARCHIVE');
for (const p of held) tight._free(p);

if (failures) { console.log(failures + ' FAILED'); process.exit(1); }
console.log('ARCHIVE CARD TEST PASSED');
