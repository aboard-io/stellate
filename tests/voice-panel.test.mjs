// ENGINE=build/voice node tests/voice-panel.test.mjs --report
// Each take has a fresh engine. Reusing a stopped one can compare two different tails or random seeds.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { start, patchOf } from '../tools/sing/engine/hear.mjs';
const require = createRequire(import.meta.url);
const H = require('./headless.js').boot();
await H.ready;
const M = H.M, C = window.S88C, Doc = window.S88Doc;
window.S88Daw = { plug() {} };
window.S88Plain = {};
require('../ui/music-labels.js');
require('../ui/audition.js');
require('../ui/daw-lyrics.js');
require('../ui/daw-voice.js');
require('../ui/daw-singer.js');
const { settings, argsFor } = window.S88DawSinger;
const presets = JSON.parse(readFileSync(new URL('../ui/presets/patches.json', import.meta.url)));
const preset = name => structuredClone(presets.find(p => p.name === name).patch);
const notes = [{ s: 1, n: 64, l: 6, v: 87, w: 'shine' }, { s: 7, n: 69, l: 3, v: 104, w: '-' }, { s: 10, n: 67, l: 4, v: 96, w: 'blue' }];
const song = patch => ({ v: 4, name: 'VOICE', bpm: 120, mix: { gain: 1, glue: 0, tape: 0 },
  tracks: [{ name: 'LEAD', mode: 1, level: 80, sends: [0, 0, 0], patch, patterns: [{ name: 'A', len: 32, notes }] }] });
const rate = 48000;
async function render(s, cards) {
  const e = await start({ cards });
  assert.equal(e.call('setSong', JSON.stringify(s)), true);
  e.process(4800);
  e.call('play');
  return e.process(2 * rate);
}
const ref = await render(song(preset('Soprano, sung')));
assert.equal(createHash('sha256').update(ref[0]).update(ref[1]).digest('hex'),
  '10713ffe4315101b1a11698f8a1717940546c47b8fd0b7c06ed37ee4c49fb27d', 'factory soprano with filter off');

// Three bands from cascaded two-pole low and high passes. The energy centroid includes the release.
const db = p => 10 * Math.log10(p + 1e-16);
function band(x, hz, high) {
  const k = Math.tan(Math.PI * hz / rate), norm = 1 / (1 + Math.SQRT2 * k + k * k);
  const a = (high ? 1 : k * k) * norm, b = (high ? -2 : 2) * a;
  const c = 2 * (k * k - 1) * norm, d = (1 - Math.SQRT2 * k + k * k) * norm;
  const y = new Float32Array(x.length);
  for (let i = 2; i < x.length; i++) y[i] = a * (x[i] + x[i - 2]) + b * x[i - 1] - c * y[i - 1] - d * y[i - 2];
  return y;
}
function pitch(x) {
  const corr = [];
  for (let lag = 1; lag <= 740; lag++) {
    let xy = 0, xx = 0, yy = 0;
    for (let i = 22000; i < 24400; i += 3) {
      xy += x[i] * x[i + lag]; xx += x[i] ** 2; yy += x[i + lag] ** 2;
    }
    corr[lag] = xy / Math.sqrt(xx * yy + 1e-24);
  }
  const peak = Math.max(...corr.slice(40));
  const at = corr.findIndex((v, i) => i >= 40 && v > .45 && v >= peak * .96 && v >= corr[i - 1] && v > corr[i + 1]);
  return at < 0 ? 0 : rate / at;
}
function measure(audio) {
  const power = x => x.reduce((s, v) => s + v * v, 0);
  const [l, r] = audio, left = power(l), right = power(r), total = left + right;
  const level = f => db((power(f(l)) + power(f(r))) / (2 * l.length));
  assert(Number.isFinite(total));
  const time = audio.reduce((s, x) => x.reduce((a, v, i) => a + v * v * i, s), 0) / (total || 1) / 48;
  const values = [level(x => band(x, 600, false)), level(x => band(band(x, 600, true), 3000, false)), level(x => band(x, 3000, true)), pitch(left > right ? l : r), time, db(left) - db(right)];
  return { audio, total, values, text: values.map(v => v.toFixed(1)).join(' / ') };
}
function difference(a, b) {
  let sum = 0;
  for (const ch of [0, 1]) for (let i = 0; i < a.audio[ch].length; i++) sum += (a.audio[ch][i] - b.audio[ch][i]) ** 2;
  return db(sum / Math.max(a.total, b.total, 1e-16));
}
const lines = ['# Voice controls', '', '48 kHz stereo, two seconds per take. “Shine – blue” on E4, A4, G4 at 120 BPM. The middle note carries the first vowel. Add tune starts from an empty pattern and creates its own melody.',
  'Cells show low / mid / high dBFS (600 Hz and 3 kHz crossovers), first sustained pitch estimate in Hz (0 if unclear), energy center in ms and left minus right dB. Pitch can lock onto a harmonic or another singer.',
  'Δ is the largest pairwise stereo null relative to the louder signal in dB. Nothing below −90, barely below −30. Direction checks cover cutoff, envelope amount, attack, sustain, key follow, effort, level, fine tuning and pan. Isolated cutoff removes all modulation routes and must attenuate the high band by at least 40 dB. Group controls use three singers, vibrato timing uses depth 65, filter uses Low 12 at 66, envelope stages use +55 sweep and 55% sustain. Other settings stay fixed within each row.',
  'Commands run on the headless document before the built engine plays its saved patch. Two-way switches repeat their first position. Chord and hum examples add a simultaneous C4. Navigation and editing actions have no numeric range. Hidden and retired rows are omitted from this panel. The legacy drive setting on Singer changes output trim only. Peak gain uses the Peak filter. Volume stages use a 15 ms attack, 280 ms decay, 55% sustain and 160 ms release as their starting point.', ''];
const failures = [];
const engines = ['Chip', 'Tube', 'Grains', 'Cube', 'Neural', 'Sung', 'Singer', 'Robot, spoken', 'Vocoder voice', 'Speech synth, spoken'];
const filterRows = ['Filter', 'Filter envelope', 'Cutoff modulation'];
const report = process.argv.includes('--report');
for (const [num, name] of engines.entries()) {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(String(num))) continue;
  const patch = preset(num < 7 ? 'Soprano, sung' : name), op = patch.ops[0];
  if (num < 7) op.engine = num;
  const engine = op.engine;
  const base = M.initSong(1);
  base.tracks[0] = M.newTrack(0, { name: 'LEAD', mode: 1, patch: M.patch(patch) });
  base.tracks[0].patterns[0].notes = notes.map(n => M.note(n));
  const track = () => M.song.tracks[0];
  const load = () => C.exec('song.load', { song: base, fresh: true });
  Object.assign(base.tracks[0].patch, { filter: 1, cut: 66, res: 24, fenv: 55 });
  base.tracks[0].patch.ops[0].choir = 3;
  base.tracks[0].patch.speech.vib = 65;
  load();
  const rows = settings(track(), 0);
  const current = () => settings(track(), 0);
  C.exec('filter.type', { which: 1, value: 0 });
  assert(!current().some(q => filterRows.includes(q.section) && q.id !== 'filter.type'), 'bypassed filter has no knobs');
  C.exec('voice.singers', { k: 0, value: 1 });
  C.exec('voice.vib', { k: 0, value: 0 });
  assert(!current().some(q => q.section === 'Group' || ['Rate', 'Delay'].includes(q.label)), 'inactive controls');
  C.exec('filter.type', { which: 1, value: 10 });
  assert(current().some(q => q.args.key === 'fshape'), 'Peak has gain');
  load();
  for (const q of rows) {
    assert(q.help && Number.isFinite(q.value), name + ' missing value or help for ' + q.label);
    if (q.format) assert(q.format(q.value), name + ' cannot display ' + q.label);
  }
  for (const label of ['Type', 'Cutoff', 'Resonance', 'Key follow', 'Envelope', 'Attack', 'Decay', 'Sustain', 'Release', 'LFO 1', 'LFO 2', 'LFO 3', 'LFO 4']) {
    assert(rows.some(q => q.label === label && filterRows.includes(q.section)), name + ' missing ' + label);
  }
  rows.push({ ...rows.find(q => q.label === 'Cutoff'), label: 'Isolated cutoff', isolated: true });
  const routes = base.tracks[0].patch.mod;
  // Keep evidence for rejected controls too.
  for (const key of ['cons', 'vowel', 'breath', 'ring', 'style', 'vib']) {
    const id = 'voice.' + key, args = { k: 0 };
    if (!rows.some(q => q.id === id)) rows.push({ label: key + ' (hidden)', id, args, hidden: true, ...C.range(id, args) });
  }
  const shape = { key: 'fshape' };
  rows.push({ label: 'Peak gain', section: 'Filter', id: 'patch.value', args: shape, ...C.range('patch.value', shape) });
  if (report) {
    rows.push({ ...rows.find(q => q.label === 'Transpose'), label: 'Full transpose (command)', hidden: true, min: -48, max: 48 });
    // Former generic instrument knobs, including the two that wrote the model directly.
    for (const key of ['fine', 'chorus', 'age', 'drive', 'grit', 'width', 'glide']) {
      if (rows.some(q => q.args.key === key)) continue;
      const operator = key === 'fine' || key === 'chorus', args = operator ? { k: 0, key } : { key };
      const id = operator ? 'op.value' : 'patch.value', direct = key === 'chorus' || key === 'grit';
      rows.push({ label: key + ' (retired)', id: direct ? 'model' : id, args, hidden: true, direct,
        ...C.range(id, args), ...(direct && key === 'grit' ? { max: 127 } : {}) });
    }
  }
  const words = (label, id, field, positions, args = {}, chord = false) =>
    rows.push({ label, id, field, positions, args, chord, lyric: true });
  words('Words', 'words.section', 'text', ['lee - lee', 'shine - blue', 'loo - loo'], { k: 0 });
  words('Whole lyric', 'words.flow', 'text', ['lee - lee', 'shine - blue', 'loo - loo']);
  words('Add tune', 'words.tune', 'text', ['lee - lee', 'shine - blue', 'loo - loo'], { k: 0 });
  words('Language', 'track.lang', 'value', ['EN', 'FR', 'IPA']);
  words('Hold / silent', 'words.section', 'silent', [false, false, true], { k: 0, text: 'shine' });
  words('Chord', 'words.voices', 'how', ['TOGETHER', 'DOUBLE', 'TOP'], {}, true);
  words('Second part', 'words.voices', 'how', ['ECHO', 'THIRD', 'HUM'], {}, true);
  words('Echo beats', 'words.voices', 'beats', [.5, 2, 8], { how: 'ECHO' });
  words('Double', 'words.voices', 'apart', ['SAME', 'SAME', 'OCTAVE'], { how: 'DOUBLE' });
  words('Harmony side', 'words.voices', 'third', ['BELOW', 'BELOW', 'ABOVE'], { how: 'THIRD' });
  words('Hum vowel', 'words.voices', 'hum', ['OO', 'OO', 'AH'], { how: 'HUM' }, true);
  lines.push('## ' + name + ' (' + engine + ')', '', '| Control | Command | Positions | Low | Middle | High | Δ | Result |', '|---|---|---|---|---|---|---:|---|');
  for (const q of rows) {
    if (process.env.ROWS && !new RegExp(process.env.ROWS).test(q.label)) continue;
    if (!report && (q.hidden || q.lyric)) continue;
    const p = base.tracks[0].patch;
    p.mod = q.isolated ? [] : routes;
    p.ops[0].env = q.section === 'Volume envelope' ? { a: 15, d: 280, s: 55, r: 160 } : op.env;
    p.ops[0].choir = q.section === 'Group' ? 3 : 1;
    p.speech.vib = q.section === 'Vibrato' ? 65 : 0;
    p.filter = q.label === 'Peak gain' ? 10 : filterRows.includes(q.section) ? 1 : 0;
    p.fenv = q.section === 'Filter envelope' ? 55 : 0;
    p.menv = { a: 15, d: 280, s: 55, r: 160 };
    const values = q.positions || (q.choices ? [q.choices[0][0], q.choices[Math.floor((q.choices.length - 1) / 2)][0], q.choices.at(-1)[0]]
      : [q.min, Math.round((q.min + q.max) / 2), q.max]);
    const pat = base.tracks[0].patterns[0];
    pat.notes = q.id === 'words.tune' ? [] : notes.map(n => M.note(n));
    if (q.chord) pat.notes.push(M.note({ ...notes[0], n: 60 }));
    const takes = [];
    for (const v of report ? values : [values[0], values[2]]) {
      load();
      const a = argsFor(q, v);
      if (!q.direct) {
        assert(C.can(q.id, a), q.id + JSON.stringify(a));
        C.exec(q.id, a);
      }
      const sent = JSON.parse(JSON.stringify(track().patch));
      if (q.direct) (a.k === 0 ? sent.ops[0] : sent)[a.key] = v;
      const cards = sent.ops[0].engine === 6 ? M.trackSingers({ patch: sent }).map(id => M.singerFile(id).slice(6, -4)) : sent.ops[0].engine === 4 ? ['vox-ml'] : [];
      const test = song(sent);
      if (q.lyric) test.tracks = M.song.tracks.map(tr => ({ ...test.tracks[0], lang: tr.lang, patterns: tr.patterns, patch: tr.patch, level: tr.level }));
      takes.push(measure(await render(test, cards)));
    }
    const lo = takes[0], hi = takes.at(-1);
    const diff = report ? Math.max(difference(lo, hi), difference(lo, takes[1]), difference(takes[1], hi)) : difference(lo, hi);
    const wrong = (q.label === 'Cutoff' || q.isolated) && hi.values[2] <= lo.values[2]
      || ['Key follow', 'Envelope', 'Sustain'].includes(q.label) && hi.values[2] <= lo.values[2]
      || q.label === 'Attack' && hi.values[2] >= lo.values[2]
      || ['Level', 'Effort'].includes(q.label) && lo.total >= hi.total
      || q.label === 'Pan' && lo.values[5] <= hi.values[5]
      || q.label === 'Fine tune' && lo.values[3] >= hi.values[3];
    if (q.isolated && hi.values[2] - lo.values[2] < 40) failures.push(name + ' weak filter');
    const verdict = diff < -90 ? 'nothing' : wrong ? 'wrong way' : diff < -30 ? 'barely' : 'works';
    const label = name + ' ' + q.label;
    if (!q.hidden && (wrong || diff < -90)) failures.push(label);
    if (verdict !== 'works' || q.label === 'Cutoff') console.log(label, verdict, diff.toFixed(1), lo.text, hi.text);
    if (report) lines.push('| ' + [q.label, q.id + (q.args.where ? ' ' + q.args.where : '') + (q.args.key ? ' ' + q.args.key : ''), values.join(' / '), ...takes.map(x => x.text), diff.toFixed(1), verdict].join(' | ') + ' |');
  }
  lines.push('');
  console.log(name, 'done');
  if (report) { mkdirSync('build', { recursive: true }); writeFileSync(process.env.OUT || 'build/WIRED.md', lines.join('\n')); }
}
// Exercise the saved document, the command undo stack and the same two-bar
// excerpt the Hear button builds. Check the samples as well as the fields.
async function edits() {
  const s = M.initSong(1);
  s.tracks[0].patch = M.patch(preset('Soprano, sung'));
  s.tracks[0].patterns[0].notes = notes.map(n => M.note(n));
  const open = song => C.exec('song.load', { song, fresh: true });
  open(s);
  assert(window.S88DawVoice.singing(0));
  const layered = structuredClone(s);
  const ops = layered.tracks[0].patch.ops;
  [ops[0], ops[2]] = [ops[2], ops[0]];
  open(layered);
  C.exec('voice.effort', { k: 2, value: 83 });
  assert.equal(M.song.tracks[0].patch.ops[2].effort, 83);
  open(s);
  const words = () => M.song.tracks[0].patterns[0].notes.map(n => n.w);
  const play = () => window.S88DawSinger.phrase({ patAt: () => 0, U: { k: 0 } }, 0);
  C.exec('words.section', { k: 0, text: 'lee - loo', syl: ['lee', '-', 'loo'].map(w => ({ w })) });
  assert.deepEqual(words(), ['lee', '-', 'loo']);
  Doc.undo();
  assert.deepEqual(words(), ['shine', '-', 'blue']);
  Doc.redo();
  assert.deepEqual(play().tracks[0].patterns[0].notes.map(n => n.w), ['lee', '-', 'loo']);
  C.exec('voice.vowel', { k: 0, value: 100 });
  C.exec('filter.type', { value: 1, which: 1 });
  const patch = () => M.song.tracks[0].patch, before = patch().cut;
  for (const value of [24, 55, 47]) C.exec('patch.value', { key: 'cut', value }, { merge: 'cut-drag' });
  Doc.undo();
  assert.equal(patch().cut, before);
  Doc.redo();
  const src = M.MOD_SRCS.indexOf('LFO 3');
  C.exec('mod.wire', { src, dst: 'CUTOFF', amt: -65, lfo: {} });
  const take = await render(play()), saved = JSON.parse(JSON.stringify(M.song));
  open(s);
  open(saved);
  assert.deepEqual(words(), ['lee', '-', 'loo']);
  assert.equal(patch().ops[0].vowel, 100);
  assert.equal(patch().cut, 47);
  assert.equal(patch().mod.find(r => r.src === src && r.dst === 'CUTOFF').amt, -65);
  assert.deepEqual(await render(play()), take);
  C.exec('words.voices', { how: 'THIRD' });
  assert.equal(play().tracks.length, 2);
  open(M.initSong(1));
  assert(play().tracks[0].patterns[0].notes.some(n => n.w), 'empty section gets a phrase');
}

async function held(singer, key, r) {
  const e = await start({ cards: [M.singerFile(singer).slice(6, -4)] });
  const patch = { ...patchOf({ ...M.singerRest(singer), phrasing: 0 }), filter: 1, cut: 25, fenv: 90, menv: { a: 1, d: 10, s: 100, r } };
  const s = song(patch);
  s.tracks[0].patterns[0].notes = [];
  s.tracks[0].midiCh = 1;
  assert(e.call('setSong', JSON.stringify(s)));
  e.process(4800);
  e.midi(0x90, key, 95);
  const x = e.process(rate * 2)[0];
  const level = x => db(x.reduce((s, a) => s + a * a, 0) / x.length);
  assert(level(x.subarray(72000)) > -40, 'held ' + key);
  const hz = pitch(x.subarray(48000));
  assert(Math.abs(69 + 12 * Math.log2(hz / 440) - key) < .8, key + ' played at ' + hz);
  e.midi(0x80, key, 0);
  const tail = e.process(rate)[0];
  assert(level(tail.subarray(24000)) < -75, 'stuck ' + key);
  return level(tail.subarray(0, 4800));
}
if (!process.env.ONLY || process.env.ONLY.split(',').includes('6')) {
  await edits();
  for (const key of [38, 56, 55, 76]) {
    const singer = key === 38 || key === 56 ? 5 : 0;
    const change = await held(singer, key, 1000) - await held(singer, key, 1);
    assert(change > 8, key + ' filter release changed the first 100 ms by only ' + change + ' dB');
    console.log('Held key', key, 'release difference', change.toFixed(1), 'dB');
  }
}
assert.deepEqual(H.errors, []);
assert.deepEqual(failures, []);
