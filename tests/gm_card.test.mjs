// THE GM CARD (docs/STELLATE88.md 58): the pack in ui/cards is what tools/make_gm_card.py makes of FluidR3_GM.sf2
// (its hashes, recorded here; with GM_SF2=path/to/FluidR3_GM.sf2 it is built again and compared byte for byte), its
// list fits its data, and the WebAssembly engine takes it: in, a program on a track and from a MIDI program change, out.
//   node tests/gm_card.test.mjs            GM_SF2=.../FluidR3_GM.sf2 node tests/gm_card.test.mjs
import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { banks } from './banks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = f => join(root, 'ui', f);
const require = createRequire(import.meta.url);
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const sha = b => createHash('sha256').update(b).digest('hex');

// the pack as built from the SoundFont below (tools/make_gm_card.py; built again when the builder changes: record both)
const SF2_SHA = '74594e8f4250680adf590507a306655a299935343583256f3b722c48a1bc1cb0'; // FluidR3_GM.sf2, 148,398,306 bytes
const BIN_SHA = '2e2d66475144045328abfd479282a4a901204d45f2179f82802b5f605bd03576';
const JSON_SHA = '0ba83a61fe7aeca50eea984523f00915fa62c5eca459491b2619ea343a0ad8f8';

const bin = readFileSync(ui('cards/gm.bin')), jsonText = readFileSync(ui('cards/gm.json')), gm = JSON.parse(jsonText.toString('utf8'));
check(sha(bin) === BIN_SHA && sha(jsonText) === JSON_SHA, 'the pack is the one recorded: gm.bin ' + bin.length + ' bytes, gm.json ' + jsonText.length);
check(gm.data.sha256 === BIN_SHA && gm.data.bytes === bin.length && gm.data.format === 'MULAW', 'gm.json names its data: mu-law, its size and hash');
check(gm.source.sha256 === SF2_SHA && gm.source.licence === 'MIT', 'from FluidR3_GM.sf2 (MIT)');
check(bin.length < 12e6, 'a card of a few MB (' + (bin.length / 1e6).toFixed(1) + ' MB), not the SoundFont\'s 148');
check(gm.programs.length === 128 && gm.programs.every((p, i) => p.p === i && p.group === 'GM ' + String(i + 1).padStart(3, '0') + ' ' + p.name), '128 programs, each its group');
const groups = new Set(gm.samples.map(s => s.group));
check(gm.programs.every(p => groups.has(p.group)) && groups.has('GM DRUMS'), 'every program has samples, and the kit');
check(gm.samples.every(s => s.offset >= 0 && s.len > 0 && s.offset + s.len <= bin.length && s.lo <= s.hi && s.card === 'GM'), 'every zone is inside the data');
const kit = gm.samples.filter(s => s.group === 'GM DRUMS');
check(kit.length === 61 && kit.every(s => s.lo === s.root && s.hi === s.root) && [35, 36, 38, 42, 46, 49, 51].every(n => kit.some(s => s.root === n)), 'the kit: a zone a GM note, 27 to 87');

if (process.env.GM_SF2) { // built again from the SoundFont: the same bytes
  const out = mkdtempSync(join(tmpdir(), 's88gm-'));
  try {
    check(sha(readFileSync(process.env.GM_SF2)) === SF2_SHA, 'GM_SF2 is FluidR3_GM.sf2');
    execFileSync('python3', ['-I', join(root, 'tools', 'make_gm_card.py'), process.env.GM_SF2, out], { stdio: 'pipe' });
    check(sha(readFileSync(join(out, 'gm.bin'))) === BIN_SHA && sha(readFileSync(join(out, 'gm.json'))) === JSON_SHA, 'built again from the SoundFont: the same pack, byte for byte');
  } finally { rmSync(out, { recursive: true, force: true }); }
} else console.log('     (GM_SF2 not set: the pack is not built again)');

// ---------------------------------------------------------------- the WebAssembly engine takes it
const S88Engine = require(ui('s88engine.js'));
const m = await S88Engine({ wasmBinary: readFileSync(ui('s88engine.wasm')), print() {}, printErr() {} });
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
const SR = 48000, BLOCK = 128;
m._s88_init(SR, BLOCK);
const P = banks(m, S88Engine, ['samples', 'gm']), gmList = jsonText.toString('utf8');
const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
const card = on => { if (on) return P.list('card', gmList, bin.length, 'GM') ? gm.samples.length : 0;
  const n = str('GM'), j = str(''), r = m._s88_load_card(n, j, 0, 0); m._free(n); m._free(j); return r; };
const rms = secs => { let s = 0, n = 0; for (let k = 0; k < secs * SR / BLOCK; ++k) { m._s88_process(BLOCK); const L = m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + BLOCK); for (const x of L) { s += x * x; ++n; } } return 20 * Math.log10(Math.sqrt(s / n) + 1e-12); };
const song = () => JSON.parse(call('getSong'));
const sampleOf = t => song().tracks[t].patch.ops[0].sample;
const note = (ch, n, secs) => { m._s88_midi(0, 0x90 | ch, n, 100); const a = rms(secs); m._s88_midi(0, 0x80 | ch, n, 0); rms(0.4); return a; };

call('setSong', readFileSync(ui('songs/init.json'), 'utf8'));
m._s88_status(0);
card(false);
const before = call('getSamples').length;
check(card(true) === gm.samples.length, 'in: ' + gm.samples.length + ' zones added');
const cs = call('cards');
check(cs.GM && cs.GM.in && cs.GM.programs.length === 128 && call('getSamples').length === before + gm.samples.length, 'cards(): THE GM CARD is in, its 128 programs');
const keys = 2, ch = song().tracks[keys].midiCh - 1; // (KEYS: a POLY track)
check(call('gmProgram', keys, 0) === true && sampleOf(keys) === 'GM 001 ACOUSTIC GRAND PIANO', 'gmProgram: the grand piano on KEYS');
const piano = note(ch, 60, 0.5);
check(piano > -40, 'it sounds: ' + piano.toFixed(1) + ' dB');
m._s88_midi(0, 0xC0 | ch, 73, 0); rms(0.05); m._s88_status(0);
check(sampleOf(keys) === 'GM 074 FLUTE', 'a MIDI program change (74) on its channel: the flute');
const flute = note(ch, 72, 0.5);
check(flute > -40, 'the flute sounds: ' + flute.toFixed(1) + ' dB');
check(card(false) === 0 && !call('cards').GM?.in && call('getSamples').length === before, 'out: the zones gone');
m._s88_status(0);
const gone = note(ch, 72, 0.5);
check(gone < -60 && sampleOf(keys) === 'GM 074 FLUTE', 'out, the sound is silent (' + gone.toFixed(1) + ' dB) and the song keeps its name');
check(call('gmProgram', keys, 0) === false, 'out, gmProgram does nothing');
card(true); m._s88_status(0);
const back = note(ch, 72, 0.5);
check(back > -40, 'in again, it plays again: ' + back.toFixed(1) + ' dB');

if (failures) { console.log(failures + ' FAILED'); process.exit(1); }
console.log('GM CARD TEST PASSED');
