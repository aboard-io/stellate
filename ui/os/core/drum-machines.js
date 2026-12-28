// STELLATE 88 core: THE DRUM MACHINES (docs/CLASSICS.md), with no screen in them. A machine is an ordinary kit on an ordinary
// DRUMS track, each pad one DRUM operator set to one of the machine's circuits: that is how it is known (of), so nothing is
// kept in the song but the kit. Its knobs are the pads' own numbers, by the names the machine has for them.
//   S88DrumMachines.of(track)              the machine TRACK's kit is, or null
//   .params(track), .ops(song, t, key, v)  its knobs, 'KICK.DECAY', 0 to 10 as they are printed, and what turning one does
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const O = () => root.S88Ops, clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
// a machine's voices, in the order a band's drum part names its pads (kick, snare, clap, hat, open hat, tom, rim, bell), the
// machine's others after them: [its name, its short name, its DRUM model, its knobs besides LEVEL]
const defs = {
  boom: { name: 'BOOM MACHINE', voices: [
    ['KICK', 'BD', 0, 'TONE DECAY TUNE SNAP'], ['SNARE', 'SD', 2, 'TONE SNAP DECAY TUNE'], ['CLAP', 'CP', 7, 'DECAY TONE'], ['CLOSED HAT', 'CH', 8, 'DECAY TONE'], ['OPEN HAT', 'OH', 9, 'DECAY TONE'],
    ['LOW TOM', 'LT', 4, 'TUNE DECAY'], ['RIM', 'RS', 6, 'TUNE DECAY'], ['COWBELL', 'CB', 11, 'TUNE DECAY'], ['MID TOM', 'MT', 4, 'TUNE DECAY'], ['HIGH TOM', 'HT', 4, 'TUNE DECAY'],
    ['LOW CONGA', 'LC', 5, 'TUNE DECAY'], ['MID CONGA', 'MC', 5, 'TUNE DECAY'], ['HIGH CONGA', 'HC', 5, 'TUNE DECAY'], ['CLAVES', 'CL', 12, 'TUNE DECAY'], ['MARACAS', 'MA', 13, 'DECAY TONE'], ['CYMBAL', 'CY', 10, 'TONE DECAY']] },
  club: { name: 'CLUB MACHINE', voices: [
    ['KICK', 'BD', 1, 'TUNE SNAP DECAY TONE'], ['SNARE', 'SD', 3, 'TUNE TONE SNAP DECAY'], ['CLAP', 'CP', 16, 'DECAY TONE'], ['CLOSED HAT', 'CH', 17, 'DECAY TUNE'], ['OPEN HAT', 'OH', 18, 'DECAY TUNE'],
    ['LOW TOM', 'LT', 14, 'TUNE DECAY'], ['RIM', 'RS', 15, 'TUNE DECAY'], ['CRASH', 'CC', 19, 'TUNE DECAY'], ['MID TOM', 'MT', 14, 'TUNE DECAY'], ['HIGH TOM', 'HT', 14, 'TUNE DECAY'], ['RIDE', 'RC', 20, 'TUNE DECAY']] },
};
// how far each knob goes: a pad's number at 0, at 5 and at 10. TUNE is an octave either way; DECAY from a sixth of the
// circuit's to two and two thirds of it
const KNOBS = /** @type {Record<string, any>} */ ({
  LEVEL: { get: (/** @type {any} */ p) => (p.strip ? p.strip.level : 100) / 12.7, path: () => ['strip'], put: (/** @type {any} */ p, /** @type {number} */ v) => ({ pan: 0, sends: [0, 0, 0], sendPre: [0, 0, 0], inserts: [], eq: null, ...p.strip, level: Math.round(v * 127) / 10 }), dst: 'LEVEL' },
  TUNE: { get: (/** @type {any} */ p) => p.ops[0].fine / 240 + 5, path: () => ['ops', 0, 'fine'], put: (/** @type {any} */ _, /** @type {number} */ v) => Math.round((v - 5) * 240), dst: 'TUNE' },
  TONE: { get: (/** @type {any} */ p) => p.ops[0].pos / 12.7, path: () => ['ops', 0, 'pos'], put: (/** @type {any} */ _, /** @type {number} */ v) => Math.round(v * 127) / 10, dst: 'TONE' },
  SNAP: { get: (/** @type {any} */ p) => p.ops[0].snap / 10, path: () => ['ops', 0, 'snap'], put: (/** @type {any} */ _, /** @type {number} */ v) => Math.round(v * 100) / 10, dst: 'SNAP' },
  DECAY: { get: (/** @type {any} */ p) => 5 + 5 * Math.log(Math.max(1, p.ops[0].env.d) / 400) / Math.log(p.ops[0].env.d < 400 ? 6 : 8 / 3), path: () => ['ops', 0, 'env', 'd'], put: (/** @type {any} */ _, /** @type {number} */ v) => Math.round(400 * Math.pow(v < 5 ? 6 : 8 / 3, (v - 5) / 5)), dst: 'DECAY' },
});
const of = (/** @type {any} */ tr) => {
  if (!tr || tr.mode !== 3 || !Array.isArray(tr.kit)) return null;
  for (const [id, d] of Object.entries(defs)) if (tr.kit.length >= d.voices.length && d.voices.every(([, , model], k) => { const o = tr.kit[k] && tr.kit[k].ops && tr.kit[k].ops[0]; return o && o.type === 'DRUM' && o.wave === model; })) return { id, ...d };
  return null;
};
// (how wide the next flam will be, where a machine has none yet: each machine's own, one in a rack by its id there)
const UNIT = Symbol.for('s88.unit'), flams = new Map(), whose = (/** @type {any} */ tr) => tr[UNIT] || String(root.S88 && root.S88.song ? root.S88.song.tracks.indexOf(tr) : ''), patternOf = (/** @type {any} */ tr) => tr.patterns[tr.cur || 0] || tr.patterns[0], flamOf = (/** @type {any} */ tr) => { const q = patternOf(tr).notes.find((/** @type {any} */ x) => x.f); return clamp(q ? q.f : flams.get(whose(tr)) || 18, 10, 38); };
const params = (/** @type {any} */ tr) => {
  const m = of(tr); if (!m) return []; const out = /** @type {any[]} */ (m.voices.flatMap(([name, , , list], k) => ['LEVEL', ...String(list).split(' ')].map(q => ({ key: name + '.' + q, name: name + ' ' + q, module: name, label: q, pad: k, dst: `PAD ${k + 1} ${KNOBS[q].dst}`, value: clamp(Math.round(KNOBS[q].get(tr.kit[k]) * 100) / 100, 0, 10) }))));
  // when it plays: the track's own shuffle, the flams' width in this pattern (10 to 38 ms, or what the next one will have), the song's tempo
  if (Array.isArray(tr.patterns)) { out.push({ key: 'TIME.SHUFFLE', name: 'SHUFFLE', module: 'TIME', label: S88L10n.t('ui-drum-machines-shuffle-label'), pad: -1, dst: '', def: 0, value: (tr.shuffle || 0) / 10 });
    out.push({ key: 'TIME.FLAM', name: 'FLAM', module: 'TIME', label: S88L10n.t('ui-drum-machines-flam-label'), pad: -1, dst: '', value: (flamOf(tr) - 10) / 2.8 }); if (root.S88 && root.S88.song) out.push({ key: 'TIME.TEMPO', name: 'TEMPO', module: 'TIME', label: S88L10n.t('ui-drum-machines-tempo-label'), pad: -1, dst: '', min: 1, max: 1000, def: 120, value: root.S88.song.bpm }); }
  out.push({ key: 'ACCENT.LEVEL', name: 'ACCENT LEVEL', module: 'ACCENT', label: S88L10n.t('ui-drum-machines-level-label'), pad: -1, dst: '', value: tr.kit[0].accent / 10 });
  return out.map(p => ({ unit: '', min: 0, max: 10, def: p.key.endsWith('.LEVEL') ? 7.87 : 5, rate: 'control', slot: -1, ...p }));
};
const ops = (/** @type {any} */ song, /** @type {number} */ t, /** @type {string} */ key, /** @type {number} */ value) => {
  const tr = song.tracks[t], p = params(tr).find(x => x.key === key); if (!p) return { ops: [], error: S88L10n.t('ui-drum-machines-no-knob-key-error', { key: String(key) }) }; const v = clamp(value, p.min, p.max);
  if (key === 'TIME.SHUFFLE') return { ops: [O().set(['tracks', t, 'shuffle'], Math.round(v * 100) / 10)], error: '' };
  if (key === 'TIME.TEMPO') return { ops: [O().set(['bpm'], Math.round(v * 10) / 10)], error: '' };
  if (key === 'TIME.FLAM') { const ms = Math.round((10 + v * 2.8) * 10) / 10; flams.set(whose(tr), ms); const i = tr.patterns.indexOf(patternOf(tr)), notes = tr.patterns[i].notes; return { ops: notes.some((/** @type {any} */ q) => q.f) ? [O().set(['tracks', t, 'patterns', i, 'notes'], notes.map((/** @type {any} */ q) => (q.f ? { ...q, f: ms } : q)))] : [], error: '' }; }
  if (p.pad < 0) return { ops: tr.kit.map((/** @type {any} */ _, /** @type {number} */ k) => O().set(['tracks', t, 'kit', k, 'accent'], Math.round(v * 100) / 10)), error: '' };
  const q = KNOBS[p.label]; return { ops: [O().set(['tracks', t, 'kit', p.pad, ...q.path()], q.put(tr.kit[p.pad], v))], error: '' };
};
root.S88DrumMachines = { defs, of, params, ops, flamOf };
})();
