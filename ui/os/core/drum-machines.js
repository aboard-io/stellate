// STELLATE 88 core: THE DRUM MACHINES (docs/CLASSICS.md), with no screen in them. A machine is an ordinary kit on an ordinary
// DRUMS track, each pad one DRUM operator set to one of the machine's circuits: that is how it is known (of), so nothing is
// kept in the song but the kit. Its knobs are the pads' own numbers, by the names the machine has for them.
//   S88DrumMachines.of(track)              the machine TRACK's kit is, or null
//   .params(track), .ops(song, t, key, v)  its knobs, 'KICK.DECAY', 0 to 10 as they are printed, and what turning one does
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
const O = () => root.S88Ops, clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
// a machine's voices, in the order a band's drum part names its pads (kick, snare, clap, hat, open hat, tom, rim, bell), the
// machine's others after them: [its name, its short name, its DRUM model, its knobs besides LEVEL]
/** @typedef {[string, string, number, string]} DrumVoiceSpec
 * @typedef {{ key: string, module: string, label: string, pads: number[], path: string, from: number, to: number, def: number }} OutSpec
 * @typedef {{ name: string, voices: DrumVoiceSpec[], sampler?: boolean, outs?: OutSpec[] }} MachineSpec
 * @typedef {MachineSpec & { id: string }} MachineFound
 * @typedef {{ key: string, name: string, module: string, label: string, pad: number, dst: string, value: number, unit: string, min: number, max: number, def: number, rate: string, slot: number }} MachineParam */
/** @type {Record<string, MachineSpec>} */
const defs = {
  boom: { name: 'BOOM MACHINE', voices: [
    ['KICK', 'BD', 0, 'TONE DECAY TUNE SNAP'], ['SNARE', 'SD', 2, 'TONE SNAP DECAY TUNE'], ['CLAP', 'CP', 7, 'DECAY TONE'], ['CLOSED HAT', 'CH', 8, 'DECAY TONE'], ['OPEN HAT', 'OH', 9, 'DECAY TONE'],
    ['LOW TOM', 'LT', 4, 'TUNE DECAY'], ['RIM', 'RS', 6, 'TUNE DECAY'], ['COWBELL', 'CB', 11, 'TUNE DECAY'], ['MID TOM', 'MT', 4, 'TUNE DECAY'], ['HIGH TOM', 'HT', 4, 'TUNE DECAY'],
    ['LOW CONGA', 'LC', 5, 'TUNE DECAY'], ['MID CONGA', 'MC', 5, 'TUNE DECAY'], ['HIGH CONGA', 'HC', 5, 'TUNE DECAY'], ['CLAVES', 'CL', 12, 'TUNE DECAY'], ['MARACAS', 'MA', 13, 'DECAY TONE'], ['CYMBAL', 'CY', 10, 'TONE DECAY']] },
  club: { name: 'CLUB MACHINE', voices: [
    ['KICK', 'BD', 1, 'TUNE SNAP DECAY TONE'], ['SNARE', 'SD', 3, 'TUNE TONE SNAP DECAY'], ['CLAP', 'CP', 16, 'DECAY TONE'], ['CLOSED HAT', 'CH', 17, 'DECAY TUNE'], ['OPEN HAT', 'OH', 18, 'DECAY TUNE'],
    ['LOW TOM', 'LT', 14, 'TUNE DECAY'], ['RIM', 'RS', 15, 'TUNE DECAY'], ['CRASH', 'CC', 19, 'TUNE DECAY'], ['MID TOM', 'MT', 14, 'TUNE DECAY'], ['HIGH TOM', 'HT', 14, 'TUNE DECAY'], ['RIDE', 'RC', 20, 'TUNE DECAY']] },
  // (docs/CLONES.md: the models of src/stellate88/DrumsMore.cpp)
  mayfly: { name: 'MAYFLY', voices: [
    ['KICK', 'BD', 21, 'TUNE DECAY TONE SNAP'], ['SNARE', 'SD', 22, 'TUNE DECAY TONE SNAP'], ['CLAP', 'CP', 7, 'DECAY TONE'], ['CLOSED HAT', 'CH', 24, 'TUNE DECAY TONE APART'], ['OPEN HAT', 'OH', 25, 'TUNE DECAY TONE APART'],
    ['LOW TOM', 'LT', 23, 'TUNE DECAY TONE SNAP'], ['HIGH TOM', 'HT', 23, 'TUNE DECAY TONE SNAP'], ['CYMBAL', 'CY', 26, 'TUNE DECAY TONE APART']] },
  sideboard: { name: 'SIDEBOARD', voices: [
    ['KICK', 'BD', 27, 'TUNE DECAY TONE'], ['SNARE', 'SD', 28, 'TUNE DECAY TONE SNAP'], ['TAMBOURINE', 'TB', 36, 'TUNE DECAY TONE'], ['HAT', 'HH', 30, 'TUNE DECAY TONE'], ['METAL BEAT', 'MB', 38, 'TUNE DECAY TONE'],
    ['LOW CONGA', 'LC', 35, 'TUNE DECAY SNAP'], ['RIM', 'RS', 29, 'TUNE DECAY TONE'], ['COWBELL', 'CB', 34, 'TUNE DECAY TONE'], ['CYMBAL', 'CY', 31, 'TUNE DECAY TONE'], ['LOW BONGO', 'LB', 35, 'TUNE DECAY SNAP'],
    ['HIGH BONGO', 'HB', 35, 'TUNE DECAY SNAP'], ['CLAVES', 'CL', 33, 'TUNE DECAY'], ['MARACAS', 'MA', 32, 'TUNE DECAY TONE SNAP'], ['GUIRO', 'GU', 37, 'TUNE DECAY TONE']] },
  jacquard: { name: 'JACQUARD', voices: [
    ['KICK', 'KD', 39, 'TUNE DECAY TONE COIL'], ['SNARE', 'SN', 40, 'TUNE DECAY SNAP COIL'], ['BLOCK', 'BK', 42, 'TUNE DECAY COIL'], ['HAT', 'HH', 43, 'TUNE DECAY TONE'], ['CYMBAL', 'CY', 44, 'TUNE DECAY TONE'],
    ['LOW TOM', 'LT', 41, 'TUNE DECAY SNAP COIL'], ['CLAVES', 'CL', 42, 'TUNE DECAY COIL'], ['BELL', 'BL', 45, 'TUNE DECAY TONE'], ['HIGH TOM', 'HT', 41, 'TUNE DECAY SNAP COIL'], ['LOW BONGO', 'LB', 41, 'TUNE DECAY SNAP COIL'],
    ['HIGH BONGO', 'HB', 41, 'TUNE DECAY SNAP COIL'], ['MARACAS', 'MA', 43, 'TUNE DECAY TONE SNAP']] },
  glass: { name: 'LOOKING GLASS', voices: [
    ['KICK', 'BD', 46, 'TUNE DECAY TONE BITS'], ['SNARE', 'SD', 47, 'TUNE DECAY BITS'], ['CLAP', 'CP', 48, 'TUNE DECAY BITS'], ['CLOSED HAT', 'CH', 49, 'TUNE DECAY BITS'], ['OPEN HAT', 'OH', 50, 'TUNE DECAY BITS'],
    ['LOW TOM', 'LT', 51, 'TUNE DECAY TONE BITS'], ['SIDESTICK', 'SS', 52, 'TUNE DECAY BITS'], ['COWBELL', 'CB', 53, 'TUNE DECAY BITS'], ['MID TOM', 'MT', 51, 'TUNE DECAY TONE BITS'], ['HIGH TOM', 'HT', 51, 'TUNE DECAY TONE BITS'],
    ['LOW CONGA', 'LC', 54, 'TUNE DECAY TONE BITS'], ['HIGH CONGA', 'HC', 54, 'TUNE DECAY TONE BITS'], ['CABASA', 'CA', 55, 'TUNE DECAY BITS'], ['TAMBOURINE', 'TB', 56, 'TUNE DECAY BITS'], ['CRASH', 'CR', 57, 'TUNE DECAY BITS'], ['RIDE', 'RC', 58, 'TUNE DECAY BITS']] },
  cascade: { name: 'CASCADE', voices: [
    ['KICK', 'BD', 59, 'TUNE BEND DECAY SNAP TONE CLICK'], ['SNARE', 'SD', 60, 'TUNE BEND DECAY SNAP TONE CLICK'], ['HIGH TOM', 'HT', 61, 'TUNE BEND DECAY SNAP TONE CLICK'], ['CLOSED HAT', 'CH', 62, 'TUNE BEND DECAY SNAP TONE'], ['OPEN HAT', 'OH', 63, 'TUNE BEND DECAY SNAP TONE'],
    ['LOW TOM', 'LT', 61, 'TUNE BEND DECAY SNAP TONE CLICK'], ['MID TOM', 'MT', 61, 'TUNE BEND DECAY SNAP TONE CLICK'], ['CYMBAL', 'CY', 64, 'TUNE BEND DECAY SNAP TONE']] },
};
// MILK CRATE plays recordings (os/core/crate.js): two banks of eight pads, and what a knob does is what it does to a recording. Its
// pads leave by four pairs of outputs, and a filter belongs to an output and not to a pad: the first follows the hit, the last has none
/** @param {string} module @param {string} label @param {number} p @param {string} path @param {number} from @param {number} to @param {number} def @returns {OutSpec} */
const out = (module, label, p, path, from, to, def) => ({ key: module + '.' + label, module, label, pads: [p, p + 1, p + 8, p + 9], path, from, to, def });
defs.crate = { name: 'MILK CRATE', sampler: true, voices: ['A', 'B'].flatMap(b => Array.from({ length: 8 }, (_, i) => /** @type {DrumVoiceSpec} */ ([b + (i + 1), b + (i + 1), -1, 'TUNE DECAY START']))),
  outs: [out('OUT 1 2', 'CUT', 0, 'cut', 40, 127, 7), out('OUT 1 2', 'FOLLOW', 0, 'fenv', 0, 100, 3), out('OUT 3 4', 'CUT', 2, 'cut', 40, 127, 8), out('OUT 5 6', 'CUT', 4, 'cut', 40, 127, 8)] };
/** @typedef {OperatorPatch & { strip?: PadStrip }} DrumPad */
/** @typedef {{ get: (p: DrumPad) => number, path: () => (string | number)[], put: (p: DrumPad, v: number) => unknown, dst: string }} DrumKnob */
// how far each knob goes: a pad's number at 0, at 5 and at 10. TUNE is an octave either way; DECAY from a sixth of the
// circuit's to two and two thirds of it
/** @type {Record<string, DrumKnob>} */
const KNOBS = {
  LEVEL: { get: p => (p.strip?.level ?? 100) / 12.7, path: () => ['strip'], put: (p, v) => ({ pan: 0, sends: [0, 0, 0], sendPre: [0, 0, 0], inserts: [], eq: null, ...p.strip, level: Math.round(v * 127) / 10 }), dst: 'LEVEL' },
  TUNE: { get: p => (p.ops[0]?.fine ?? 0) / 240 + 5, path: () => ['ops', 0, 'fine'], put: (_, v) => Math.round((v - 5) * 240), dst: 'TUNE' },
  TONE: { get: p => (p.ops[0]?.pos ?? 0) / 12.7, path: () => ['ops', 0, 'pos'], put: (_, v) => Math.round(v * 127) / 10, dst: 'TONE' },
  SNAP: { get: p => (p.ops[0]?.snap ?? 0) / 10, path: () => ['ops', 0, 'snap'], put: (_, v) => Math.round(v * 100) / 10, dst: 'SNAP' },
  DECAY: { get: p => { const d = p.ops[0]?.env.d ?? 400; return 5 + 5 * Math.log(Math.max(1, d) / 400) / Math.log(d < 400 ? 6 : 8 / 3); }, path: () => ['ops', 0, 'env', 'd'], put: (_, v) => Math.round(400 * Math.pow(v < 5 ? 6 : 8 / 3, (v - 5) / 5)), dst: 'DECAY' },
};
// (a pad's two other numbers, by the names the machines have for them; no lane moves them)
/** @param {'posY' | 'posZ'} k @returns {DrumKnob} */
const other = k => ({ get: p => (p.ops[0]?.[k] || 0) / 12.7, path: () => ['ops', 0, k], put: (_, v) => Math.round(v * 127) / 10, dst: '' });
Object.assign(KNOBS, { BEND: other('posY'), APART: other('posY'), COIL: other('posY'), CLICK: other('posZ'), BITS: other('posZ') });
// (of a recording: TUNE goes by half tones, twelve either way, so that what is played on pads is in tune; DECAY is a slope to nothing
// of 30 ms to eight seconds, and all the way up there is none; START is how far into it the pad begins)
/** @type {Record<string, DrumKnob>} */
const TAPED = {
  TUNE: { get: p => (p.ops[0]?.fine ?? 0) / 240 + 5, path: () => ['ops', 0, 'fine'], put: (_, v) => Math.round((v - 5) * 2.4) * 100, dst: 'TUNE' },
  DECAY: { get: p => { const e = p.ops[0]?.env; return !e || e.s > 0 ? 10 : Math.min(9.8, Math.log2(Math.max(30, e.d) / 30) * 1.25); }, path: () => ['ops', 0, 'env'], put: (_, v) => ({ a: 0, d: v >= 9.9 ? 2000 : Math.round(30 * 2 ** (v * .8)), s: v >= 9.9 ? 100 : 0, r: 60 }), dst: 'DECAY' },
  START: { get: p => (p.ops[0]?.start || 0) / 10, path: () => ['ops', 0, 'start'], put: (_, v) => Math.round(v * 100) / 10, dst: '' },
};
/** @param {MachineSpec | null} m @param {string} label */
const knob = (m, label) => (m?.sampler && TAPED[label]) || KNOBS[label];
/** @param {any} p a pad of the crate: its clock, its word, and a recording or nothing at all */
const taped = p => !!p && p.rate === 4 && p.bits === 12 && ['SAMPLE', 'OFF'].includes(p.ops?.[0]?.type);
/** @param {Partial<Track> | null | undefined} tr @returns {MachineFound | null} */
const of = tr => {
  if (!tr || tr.mode !== 3 || !Array.isArray(tr.kit)) return null;
  const kit = tr.kit;
  for (const [id, d] of Object.entries(defs)) {
    if (!d) continue;
    if (d.sampler) { if (kit.length === d.voices.length && kit.every(taped)) return { id, ...d }; continue; }
    if (kit.length >= d.voices.length && d.voices.every(([, , model], k) => { const p = kit[k], o = p && p.ops && p.ops[0]; return !!o && o.type === 'DRUM' && o.wave === model; })) return { id, ...d };
  }
  return null;
};
// (how wide the next flam will be, where a machine has none yet: each machine's own, one in a rack by its id there)
const UNIT = Symbol.for('s88.unit');
/** @type {Map<string, number>} */
const flams = new Map();
/** @param {Partial<Track>} tr */
const whose = tr => { const u = Reflect.get(tr, UNIT); return typeof u === 'string' && u ? u : String(root.S88 && root.S88.song ? root.S88.song.tracks.findIndex(x => x === tr) : ''); };
/** @param {Partial<Track>} tr @returns {Pattern | undefined} */
const patternOf = tr => tr.patterns ? tr.patterns[tr.cur || 0] || tr.patterns[0] : undefined;
/** @param {Partial<Track>} tr */
const flamOf = tr => { const pat = patternOf(tr); if (!pat) throw new TypeError('Missing pattern'); const q = pat.notes.find(x => x.f); return clamp(q ? Number(q.f) : flams.get(whose(tr)) || 18, 10, 38); };
/** @param {Partial<Track> | null | undefined} tr @returns {MachineParam[]} */
const params = tr => {
  const m = of(tr); if (!m || !tr || !Array.isArray(tr.kit)) return [];
  const kit = tr.kit;
  /** @type {Array<{ key: string, name: string, module: string, label: string, pad: number, dst: string, value: number, min?: number, max?: number, def?: number }>} */
  const out = m.voices.flatMap(([name, , , list], k) => ['LEVEL', ...String(list).split(' ')].flatMap(q => {
    const kn = knob(m, q), pad = kit[k];
    return kn && pad ? [{ key: name + '.' + q, name: name + ' ' + q, module: name, label: q, pad: k, dst: kn.dst && `PAD ${k + 1} ${kn.dst}`, value: clamp(Math.round(kn.get(pad) * 100) / 100, 0, 10) }] : [];
  }));
  for (const o of m.outs || []) out.push({ key: o.key, name: o.module + ' ' + o.label, module: o.module, label: o.label, pad: -1, dst: '', def: o.def, value: clamp(Math.round((Number(Reflect.get(kit[o.pads[0] ?? 0] || {}, o.path) || 0) - o.from) / (o.to - o.from) * 1000) / 100, 0, 10) });
  // when it plays: the track's own shuffle, the flams' width in this pattern (10 to 38 ms, or what the next one will have), the song's tempo
  if (Array.isArray(tr.patterns)) {
    out.push({ key: 'TIME.SHUFFLE', name: 'SHUFFLE', module: 'TIME', label: 'SHUFFLE', pad: -1, dst: '', def: 0, value: (tr.shuffle || 0) / 10 });
    out.push({ key: 'TIME.FLAM', name: 'FLAM', module: 'TIME', label: 'FLAM', pad: -1, dst: '', value: (flamOf(tr) - 10) / 2.8 });
    if (root.S88 && root.S88.song) out.push({ key: 'TIME.TEMPO', name: 'TEMPO', module: 'TIME', label: 'TEMPO', pad: -1, dst: '', min: 1, max: 1000, def: 120, value: root.S88.song.bpm });
  }
  out.push({ key: 'ACCENT.LEVEL', name: 'ACCENT LEVEL', module: 'ACCENT', label: 'LEVEL', pad: -1, dst: '', value: (kit[0]?.accent ?? 0) / 10 });
  return out.map(p => ({ unit: '', min: 0, max: 10, def: p.label === 'LEVEL' ? 7.87 : /^(BEND|APART|COIL|CLICK|BITS|START)$/.test(p.label) ? 0 : m.sampler && p.label === 'DECAY' ? 10 : 5, rate: 'control', slot: -1, ...p }));
};
/** @param {Song} song @param {number} t @param {string} key @param {number} value @returns {{ ops: Op[], error: string }} */
const ops = (song, t, key, value) => {
  const tr = song.tracks[t], p = params(tr).find(x => x.key === key); if (!tr || !p) return { ops: [], error: 'No knob ' + key }; const v = clamp(value, p.min, p.max);
  if (key === 'TIME.SHUFFLE') return { ops: [O().set(['tracks', t, 'shuffle'], Math.round(v * 100) / 10)], error: '' };
  if (key === 'TIME.TEMPO') return { ops: [O().set(['bpm'], Math.round(v * 10) / 10)], error: '' };
  if (key === 'TIME.FLAM') {
    const ms = Math.round((10 + v * 2.8) * 10) / 10; flams.set(whose(tr), ms);
    const pat = patternOf(tr), i = pat ? tr.patterns.indexOf(pat) : -1, notes = pat?.notes;
    return { ops: i >= 0 && notes && notes.some(q => q.f) ? [O().set(['tracks', t, 'patterns', i, 'notes'], notes.map(q => (q.f ? { ...q, f: ms } : q)))] : [], error: '' };
  }
  if (!Array.isArray(tr.kit)) return { ops: [], error: 'No knob ' + key };
  const m = of(tr), o = m?.outs?.find(x => x.key === key); if (o) return { ops: o.pads.map(k => O().set(['tracks', t, 'kit', k, o.path], Math.round((o.from + v * (o.to - o.from) / 10) * 10) / 10)), error: '' };
  if (p.pad < 0) return { ops: tr.kit.map((_, k) => O().set(['tracks', t, 'kit', k, 'accent'], Math.round(v * 100) / 10)), error: '' };
  const q = knob(m, p.label), pad = tr.kit[p.pad]; if (!q || !pad) return { ops: [], error: 'No knob ' + key };
  return { ops: [O().set(['tracks', t, 'kit', p.pad, ...q.path()], q.put(pad, v))], error: '' };
};
/** what a pad is called on the machine: the recording on it, or its circuit @param {MachineSpec} m @param {any} tr @param {number} k */
const called = (m, tr, k) => (m.sampler && tr?.kit?.[k]?.name) || m.voices[k]?.[0] || '';
/** what a recording's knob says: half tones, seconds or all of it, and how much of it is left out at the front. Null for another's @param {string} label @param {number} v */
const said = (label, v) => { const n = Math.round((v - 5) * 2.4), ms = 30 * 2 ** (v * .8); return label === 'TUNE' ? (n > 0 ? '+' : '') + n : label === 'DECAY' ? (v >= 9.9 ? '∞' : ms < 1000 ? Math.round(ms) + ' ms' : (ms / 1000).toFixed(1) + ' s') : label === 'START' ? Math.round(v * 10) + '%' : null; };
root.S88DrumMachines = { called, said, defs, of, params, ops, flamOf };
})();
