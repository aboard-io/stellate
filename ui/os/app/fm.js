// STELLATE 88 core: FM6 and FM4 (docs/STELLATE88.md 70), the voice an operator of either kind carries: its numbers edited
// one at a time (fm.value), its banks read and written (S88Fm, os/core/fm.js) through a file, a drop or MIDI; the bank
// page's bank of 32 (U.fmBank: listed, reordered, renamed, heard, sent to a track, saved). No drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const L = window.S88L;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const A = window.S88App;
const F = window.S88Fm;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const PP = (/** @type {CommandCtx} */ c) => c.drum ? ['tracks', c.t, 'kit', Math.min(U.pad, (c.tr.kit || []).length - 1)] : ['tracks', c.t, 'patch'];
const opOf = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => { const p = /** @type {Patch | undefined} */ (O.get(c.s, PP(c))); return p ? p.ops[k] : undefined; };
const isFm = (/** @type {Partial<Operator> | null | undefined} */ o) => !!o && (o.type === 'FM6' || o.type === 'FM4');
// an FM operator's voice, whole (a short one filled from INIT)
A.fmVoice = (/** @type {Operator} */ o) => F.voice(o.type, /** @type {number[] | undefined} */ (o.fm));
// the FM operator a command means: the one it names, else the one shown wide, else the one selected, else the first
const fmK = (/** @type {CommandCtx} */ c) => { const w = A.fmWideOp(); if (w >= 0) return w; if (isFm(opOf(c, U.op | 0))) return U.op | 0; for (let k = 0; k < 4; k++) if (isFm(opOf(c, k))) return k; return -1; };
A.fmK = fmK;

// ======================================================================= the numbers, as they read
const NOTE = (/** @type {number} */ v) => M.noteName(v + 21);
const SIGNED = (/** @type {number} */ z) => (/** @type {number} */ v) => (v - z > 0 ? '+' : '') + (v - z);
const CURVES = ['-LIN', '-EXP', '+EXP', '+LIN'];
const LFO6 = ['TRIANGLE', 'SAW DOWN', 'SAW UP', 'SQUARE', 'SINE', 'S&H'], LFO4 = ['SAW UP', 'SQUARE', 'TRIANGLE', 'S&H'];
const SHIFT = ['OFF', '48 DB', '24 DB', '12 DB'];
/** a number's [label, tip, opts or fmt] (an operator's tip says which) @typedef {[string, string, (string[] | ((v: number) => string))?]} FmParam */
/** @type {FmParam[]} */
const OP6 = [
  [S88L10n.t('ui-fm-r1-label'), S88L10n.t('ui-fm-envelope-rate-1-how-fast-it-tip')], [S88L10n.t('ui-fm-r2-label'), S88L10n.t('ui-fm-envelope-rate-2-how-fast-it-tip')],
  [S88L10n.t('ui-fm-r3-label'), S88L10n.t('ui-fm-envelope-rate-3-how-fast-it-tip')], [S88L10n.t('ui-fm-r4-label'), S88L10n.t('ui-fm-envelope-rate-4-how-fast-it-tip')],
  [S88L10n.t('ui-fm-l1-label'), S88L10n.t('ui-fm-envelope-level-1-the-attack-s-tip')], [S88L10n.t('ui-fm-l2-label'), S88L10n.t('ui-fm-envelope-level-2-tip')], [S88L10n.t('ui-fm-l3-label'), S88L10n.t('ui-fm-envelope-level-3-held-while-the-tip')], [S88L10n.t('ui-fm-l4-label'), S88L10n.t('ui-fm-envelope-level-4-where-it-starts-tip')],
  [S88L10n.t('ui-fm-break-label'), S88L10n.t('ui-fm-level-scaling-s-break-point-the-tip'), NOTE], [S88L10n.t('ui-fm-l-depth-label'), S88L10n.t('ui-fm-level-scaling-below-the-break-point-tip')],
  [S88L10n.t('ui-fm-r-depth-label'), S88L10n.t('ui-fm-level-scaling-above-the-break-point-tip')], [S88L10n.t('ui-fm-l-curve-label'), S88L10n.t('ui-fm-level-scaling-below-the-break-point-tip-2'), CURVES],
  [S88L10n.t('ui-fm-r-curve-label'), S88L10n.t('ui-fm-level-scaling-above-the-break-point-tip-2'), CURVES], [S88L10n.t('ui-fm-rate-key-label'), S88L10n.t('ui-fm-higher-keys-run-its-envelope-faster-tip')],
  [S88L10n.t('ui-fm-amp-mod-label'), S88L10n.t('ui-fm-how-much-the-lfo-moves-its-tip')], [S88L10n.t('ui-fm-vel-label'), S88L10n.t('ui-fm-how-much-velocity-moves-its-level-tip')], [S88L10n.t('ui-fm-level-label'), S88L10n.t('ui-fm-its-output-level-loudness-or-as-tip')],
  [S88L10n.t('ui-fm-mode-label'), S88L10n.t('ui-fm-a-ratio-of-the-key-or-tip'), [S88L10n.t('ui-fm-ratio-label'), S88L10n.t('ui-fm-fixed-tip')]], [S88L10n.t('ui-fm-coarse-label'), S88L10n.t('ui-fm-the-ratio-0-is-a-half-tip')],
  [S88L10n.t('ui-fm-fine-label'), S88L10n.t('ui-fm-the-ratio-raised-by-a-percent-tip')], [S88L10n.t('ui-fm-detune-label'), S88L10n.t('ui-fm-a-few-cents-either-way-tip'), SIGNED(7)],
];
/** @type {FmParam[]} */
const G6 = [
  [S88L10n.t('ui-fm-p-rate-1-label'), S88L10n.t('ui-fm-pitch-envelope-rate-1-tip')], [S88L10n.t('ui-fm-p-rate-2-label'), S88L10n.t('ui-fm-pitch-envelope-rate-2-tip')], [S88L10n.t('ui-fm-p-rate-3-label'), S88L10n.t('ui-fm-pitch-envelope-rate-3-tip')], [S88L10n.t('ui-fm-p-rate-4-label'), S88L10n.t('ui-fm-pitch-envelope-rate-4-at-the-tip')],
  [S88L10n.t('ui-fm-p-level-1-label'), S88L10n.t('ui-fm-pitch-envelope-level-1-50-is-tip'), SIGNED(50)], [S88L10n.t('ui-fm-p-level-2-label'), S88L10n.t('ui-fm-pitch-envelope-level-2-50-is-tip'), SIGNED(50)],
  [S88L10n.t('ui-fm-p-level-3-label'), S88L10n.t('ui-fm-pitch-envelope-level-3-held-50-tip'), SIGNED(50)], [S88L10n.t('ui-fm-p-level-4-label'), S88L10n.t('ui-fm-pitch-envelope-level-4-start-and-tip'), SIGNED(50)],
  [S88L10n.t('ui-fm-algorithm-label'), S88L10n.t('ui-fm-which-operators-modulate-which-and-which-tip'), (v) => String(v + 1)], [S88L10n.t('ui-fm-feedback-label'), S88L10n.t('ui-fm-the-feedback-loop-from-a-sine-tip')],
  [S88L10n.t('ui-fm-key-sync-label'), S88L10n.t('ui-fm-each-note-starts-the-oscillators-at-tip'), [S88L10n.t('ui-fm-off-label'), S88L10n.t('ui-fm-on-tip')]], [S88L10n.t('ui-fm-lfo-speed-label'), S88L10n.t('ui-fm-the-lfo-s-speed-tip')], [S88L10n.t('ui-fm-lfo-delay-label'), S88L10n.t('ui-fm-how-long-the-lfo-waits-after-tip')],
  [S88L10n.t('ui-fm-pitch-mod-label'), S88L10n.t('ui-fm-the-lfo-s-vibrato-tip')], [S88L10n.t('ui-fm-amp-mod-label'), S88L10n.t('ui-fm-the-lfo-s-tremolo-on-the-tip')], [S88L10n.t('ui-fm-lfo-sync-label'), S88L10n.t('ui-fm-each-note-restarts-the-lfo-tip'), [S88L10n.t('ui-fm-off-label'), S88L10n.t('ui-fm-on-tip')]],
  [S88L10n.t('ui-fm-lfo-wave-label'), S88L10n.t('ui-fm-the-lfo-s-wave-tip'), LFO6], [S88L10n.t('ui-fm-pitch-sens-label'), S88L10n.t('ui-fm-how-much-the-vibrato-moves-the-tip')], [S88L10n.t('ui-fm-transpose-label'), S88L10n.t('ui-fm-the-voice-moved-by-semitones-tip'), SIGNED(24)],
];
/** @type {FmParam[]} */
const OP4 = [
  [S88L10n.t('ui-fm-attack-label'), S88L10n.t('ui-fm-how-fast-it-rises-31-at-tip')], [S88L10n.t('ui-fm-decay-1-label'), S88L10n.t('ui-fm-how-fast-it-falls-to-d1-tip')], [S88L10n.t('ui-fm-decay-2-label'), S88L10n.t('ui-fm-how-fast-it-falls-on-from-tip')],
  [S88L10n.t('ui-fm-release-label'), S88L10n.t('ui-fm-how-fast-it-falls-at-the-tip')], [S88L10n.t('ui-fm-d1-level-label'), S88L10n.t('ui-fm-where-the-first-decay-stops-15-tip')], [S88L10n.t('ui-fm-level-key-label'), S88L10n.t('ui-fm-higher-keys-softer-tip')],
  [S88L10n.t('ui-fm-rate-key-label'), S88L10n.t('ui-fm-higher-keys-run-its-envelope-faster-tip')], [S88L10n.t('ui-fm-eg-bias-label'), S88L10n.t('ui-fm-the-mod-wheel-s-pull-on-tip')], [S88L10n.t('ui-fm-amp-mod-label'), S88L10n.t('ui-fm-the-lfo-moves-its-level-tip'), [S88L10n.t('ui-fm-off-label'), S88L10n.t('ui-fm-on-tip')]],
  [S88L10n.t('ui-fm-vel-label'), S88L10n.t('ui-fm-how-much-velocity-moves-its-level-tip')], [S88L10n.t('ui-fm-level-label'), S88L10n.t('ui-fm-its-output-level-loudness-or-as-tip')], [S88L10n.t('ui-fm-coarse-label'), S88L10n.t('ui-fm-its-ratio-from-the-table-0-tip')],
  [S88L10n.t('ui-fm-detune-label'), S88L10n.t('ui-fm-a-few-cents-either-way-tip'), SIGNED(3)],
];
/** @type {FmParam[]} */
const G4 = [
  [S88L10n.t('ui-fm-algorithm-label'), S88L10n.t('ui-fm-which-operators-modulate-which-and-which-tip'), (v) => String(v + 1)], [S88L10n.t('ui-fm-feedback-label'), S88L10n.t('ui-fm-operator-4-into-itself-from-a-tip')],
  [S88L10n.t('ui-fm-lfo-speed-label'), S88L10n.t('ui-fm-the-lfo-s-speed-tip')], [S88L10n.t('ui-fm-lfo-delay-label'), S88L10n.t('ui-fm-how-long-the-lfo-waits-after-tip')], [S88L10n.t('ui-fm-pitch-mod-label'), S88L10n.t('ui-fm-the-lfo-s-vibrato-tip')], [S88L10n.t('ui-fm-amp-mod-label'), S88L10n.t('ui-fm-the-lfo-s-tremolo-tip')],
  [S88L10n.t('ui-fm-lfo-sync-label'), S88L10n.t('ui-fm-each-note-restarts-the-lfo-tip'), [S88L10n.t('ui-fm-off-label'), S88L10n.t('ui-fm-on-tip')]], [S88L10n.t('ui-fm-lfo-wave-label'), S88L10n.t('ui-fm-the-lfo-s-wave-tip'), LFO4], [S88L10n.t('ui-fm-pitch-sens-label'), S88L10n.t('ui-fm-how-much-the-vibrato-moves-the-tip')],
  [S88L10n.t('ui-fm-amp-sens-label'), S88L10n.t('ui-fm-how-much-the-tremolo-moves-the-tip')], [S88L10n.t('ui-fm-transpose-label'), S88L10n.t('ui-fm-the-voice-moved-by-semitones-tip'), SIGNED(24)], [S88L10n.t('ui-fm-mono-label'), S88L10n.t('ui-fm-kept-in-the-file-the-track-tip'), [S88L10n.t('ui-fm-poly-label'), S88L10n.t('ui-fm-mono-tip')]],
  [S88L10n.t('ui-fm-bend-label'), S88L10n.t('ui-fm-kept-in-the-file-the-track-tip-2')], [S88L10n.t('ui-fm-glide-mode-label'), S88L10n.t('ui-fm-kept-in-the-file-tip'), [S88L10n.t('ui-fm-full-label'), S88L10n.t('ui-fm-fingered-tip')]], [S88L10n.t('ui-fm-glide-label'), S88L10n.t('ui-fm-kept-in-the-file-the-sound-tip')],
  [S88L10n.t('ui-fm-foot-vol-label'), S88L10n.t('ui-fm-kept-in-the-file-tip')], [S88L10n.t('ui-fm-sustain-label'), S88L10n.t('ui-fm-kept-in-the-file-tip'), [S88L10n.t('ui-fm-off-label'), S88L10n.t('ui-fm-on-tip')]], [S88L10n.t('ui-fm-porta-label'), S88L10n.t('ui-fm-kept-in-the-file-tip'), [S88L10n.t('ui-fm-off-label'), S88L10n.t('ui-fm-on-tip')]], [S88L10n.t('ui-fm-chorus-label'), S88L10n.t('ui-fm-kept-in-the-file-tip'), [S88L10n.t('ui-fm-off-label'), S88L10n.t('ui-fm-on-tip')]],
  [S88L10n.t('ui-fm-wheel-p-label'), S88L10n.t('ui-fm-kept-in-the-file-routes-set-tip')], [S88L10n.t('ui-fm-wheel-a-label'), S88L10n.t('ui-fm-kept-in-the-file-routes-set-tip')], [S88L10n.t('ui-fm-breath-p-label'), S88L10n.t('ui-fm-kept-in-the-file-tip')], [S88L10n.t('ui-fm-breath-a-label'), S88L10n.t('ui-fm-kept-in-the-file-tip')],
  [S88L10n.t('ui-fm-breath-b-label'), S88L10n.t('ui-fm-kept-in-the-file-tip')], [S88L10n.t('ui-fm-breath-e-label'), S88L10n.t('ui-fm-kept-in-the-file-tip')],
];
/** @type {FmParam[]} */
const X4 = [[S88L10n.t('ui-fm-mode-short'), S88L10n.t('ui-fm-a-ratio-of-the-key-or-tip'), ['RATIO', 'FIXED']], [S88L10n.t('ui-fm-range-short'), S88L10n.t('ui-fm-fixed-its-octave-8-hertz-to-tip')],
  [S88L10n.t('ui-fm-fine-short'), S88L10n.t('ui-fm-the-ratio-raised-in-sixteenths-or-tip')], [S88L10n.t('ui-fm-wave-short'), S88L10n.t('ui-fm-its-wave-1-a-sine-the-tip'), ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8']],
  [S88L10n.t('ui-fm-eg-shift-short'), S88L10n.t('ui-fm-its-envelope-squeezed-to-the-top-tip'), SHIFT]];
// number i of a kind: its param, and the operator it belongs to (0: the voice's)
/** @param {string} kind @param {number} i @returns {{ p: FmParam, op: number }} */
function param(kind, i) {
  if (kind === 'FM6') { if (i < 126) return { p: OP6[i % 21], op: 6 - Math.floor(i / 21) }; if (i < 145) return { p: G6[i - 126], op: 0 }; return { p: [S88L10n.t('ui-fm-name-short'), S88L10n.t('ui-fm-a-character-of-its-name-tip')], op: 0 }; }
  if (i < 52) return { p: OP4[i % 13], op: F.ORDER4[Math.floor(i / 13)] };
  if (i < 77) return { p: G4[i - 52], op: 0 };
  if (i < 87) return { p: [S88L10n.t('ui-fm-name-short'), S88L10n.t('ui-fm-a-character-of-its-name-tip')], op: 0 };
  if (i < 93) return { p: [S88L10n.t('ui-fm-p-env-short'), S88L10n.t('ui-fm-kept-in-the-file-its-pitch-tip')], op: 0 };
  if (i < 113) return { p: X4[(i - 93) % 5], op: F.ORDER4[Math.floor((i - 93) / 5)] };
  return { p: /** @type {FmParam[]} */ ([['REVERB', S88L10n.t('ui-fm-the-release-slowed-past-its-last-tip')], ['FOOT P', S88L10n.t('ui-fm-kept-in-the-file-tip')], ['FOOT A', S88L10n.t('ui-fm-kept-in-the-file-tip')]])[i - 113], op: 0 };
}
A.fmLabel = (/** @type {string} */ kind, /** @type {number} */ i) => param(kind, i).p[0];

// ======================================================================= the wide editor and the operator shown
A.fmWideOp = () => { const k = U.fmWide, pt = A.patch(); return k != null && k >= 0 && U.fmWideT === U.track && pt && pt.ops[k] && isFm(pt.ops[k]) ? k : -1; };

// ======================================================================= a voice as a sound, and in
/** a sound of one FM operator, A, heard alone, the filter open @param {string} kind @param {number[]} fm @param {string} name */
A.fmPatch = (kind, fm, name) => {
  const p = D.initPatch(); p.name = name; p.algo = M.ALGO_LAYER != null ? M.ALGO_LAYER : 11; p.filter = 0;
  const o = Object.assign(D.initOp(), M.opTypeDefaults(kind), { type: kind, wave: 0, unison: 1, fm: fm.slice(0, F.LEN[kind]) });
  p.ops = /** @type {Operator[]} */ ([o]).concat([1, 2, 3].map(() => D.initOp()));
  return p;
};
const BANK_MAX = 14;
// the voices a file holds, saved as user presets in a category of the file's name; one voice also put on the sound in
// front (in place of its first FM operator of that kind, else in A); then FILES shows them. What it says, and how many
/** @param {string} file @param {ArrayLike<number>} bytes @returns {Promise<{ ok: boolean, n: number, text: string }>} */
A.fmImport = async (file, bytes) => {
  const r = F.parse(bytes);
  if (!r.voices.length && r.perfs.length) { // (performances alone: the bank page shows them with its bank)
    const b = A.fmBankOf(U.fmBank ? U.fmBank.kind : 'FM4'); b.perfs = b.perfs.concat(r.perfs); b.kept = b.kept.concat(r.kept);
    const t = S88L10n.t('ui-fm-length-value-yes-performance-no-performances-notice', { length: String(r.perfs.length), value: (r.perfs.length === 1) ? 'yes' : 'no' }); Host.say(t); return { ok: true, n: 0, text: t };
  }
  if (!r.voices.length) { const t = r.errors.length ? S88L10n.t('ui-fm-no-voices-read-from-file-value-notice', { file: String(file), value: String(r.errors[0]) }) : S88L10n.t('ui-fm-file-holds-no-fm-voices-notice', { file: String(file) }); Host.say(t); return { ok: false, n: 0, text: t }; }
  const cat = (String(file || 'BANK').replace(/\.[a-z0-9]+$/i, '').toUpperCase().replace(/[^A-Z0-9 .\-]/g, ' ').replace(/\s+/g, ' ').trim() || 'BANK').slice(0, BANK_MAX);
  const taken = new Set((L.user.patches || []).map(u => u.name));
  for (const v of r.voices) {
    const base = (v.name || 'VOICE').toUpperCase().slice(0, BANK_MAX); let name = base;
    for (let n = 2; taken.has(name); n++) name = base.slice(0, BANK_MAX - String(n).length - 1) + ' ' + n;
    taken.add(name);
    await L.api('savePreset', 'patches', name, JSON.stringify({ name, cat, patch: A.fmPatch(v.kind, v.fm, name) }));
  }
  await L.refreshUser('patches');
  if (r.voices.length === 1) {
    const v = r.voices[0], c = C.ctx(), pt = A.patch();
    if (pt && c.tr && !c.drum) {
      let k = pt.ops.findIndex(o => o.type === v.kind); if (k < 0) k = 0;
      const o = Object.assign(O.clone(pt.ops[k]), k >= 0 && pt.ops[k].type === v.kind ? {} : Object.assign(M.opTypeDefaults(v.kind), { type: v.kind, wave: 0, unison: 1 }), { fm: v.fm.slice() });
      window.S88Doc.dispatch([O.set(PP(c).concat('ops', k), o)], { label: S88L10n.t('ui-fm-fm-voice-in-label') });
    }
  } else { Object.assign(U.files, { tab: 2, kind: 'patches', cat, q: '', feel: 'ALL', sel: -1 }); Host.go('files'); }
  if (r.voices.length > 1 || r.perfs.length || r.kept.length) { // (the bank page takes the file: its first kind's voices, what came with them)
    const kind = r.voices.length ? r.voices[0].kind : 'FM4', mine = r.voices.filter(v => v.kind === kind).slice(0, 32);
    U.fmBank = { kind, name: cat, voices: Array.from({ length: 32 }, (_, i) => mine[i] ? mine[i].fm.slice() : F.INIT[kind].slice()), perfs: r.perfs, kept: r.kept };
  }
  const t = S88L10n.t('ui-fm-import-notice', {
    voices:r.voices.length, name:r.voices[0].name, bank:cat, performances:r.perfs.length,
    errors:r.errors.length, first:String(r.errors[0] || '')
  });
  Host.say(t); return { ok: true, n: r.voices.length, text: t };
};
// the voices of a kind among the user presets: those in the category of the one named as the sound in front, else all
/** @param {string} kind @param {string} name @returns {{ cat: string, list: number[][] }} */
const userBank = (kind, name) => {
  const all = (L.user.patches || []).map(u => { try { return /** @type {{ name: string, cat?: string, patch?: Patch }} */ (typeof u.json === 'string' ? JSON.parse(u.json) : u.json); } catch (e) { return null; } })
    .filter(p => !!p && !!p.patch && (p.patch.ops || []).some(o => o && o.type === kind));
  const me = all.find(p => p && p.name === name), cat = me && me.cat ? me.cat : '';
  const list = all.filter(p => !cat || (p && p.cat === cat)).slice(0, 32).map(p => { const o = /** @type {Operator} */ ((/** @type {Patch} */ (/** @type {any} */ (p).patch)).ops.find(q => q && q.type === kind)); return A.fmVoice(o); });
  return { cat: cat || 'USER', list };
};
const safe = (/** @type {string} */ s) => String(s || 'VOICE').trim().replace(/[^A-Za-z0-9 _\-]/g, '').replace(/\s+/g, '_') || 'VOICE';
// ======================================================================= the bank page's bank
// the one loaded (LOAD BANK), else one made from the user presets of the kind (as SAVE BANK gathers them), INIT past them
/** @param {string} kind @returns {FmBank} */
A.fmBankOf = kind => {
  if (U.fmBank && U.fmBank.kind === kind) return U.fmBank;
  const pt = A.patch(), b = userBank(kind, pt ? pt.name : '');
  U.fmBank = { kind, name: b.cat, voices: Array.from({ length: 32 }, (_, i) => b.list[i] ? b.list[i].slice() : F.INIT[kind].slice()), perfs: [], kept: [] };
  return U.fmBank;
};
// the kind the page shows: the FM operator's in front, else the bank's, else FM6
const bankKind = (/** @type {CommandCtx} */ c) => { const k = fmK(c), o = k >= 0 ? opOf(c, k) : null; return o ? o.type : U.fmBank ? U.fmBank.kind : 'FM6'; };
A.fmBankNow = (/** @type {CommandCtx} */ c) => A.fmBankOf(bankKind(c));
const slotOk = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (a.i | 0) >= 0 && (a.i | 0) < 32 && a.i === (a.i | 0);
const genSlot = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => ({ i: rnd(r, 32) });
// a voice onto a track's sound: in place of its first FM operator of the kind, else in A (made that kind)
/** @param {number} t @param {string} kind @param {number[]} fm @param {{ label: string, merge?: string }} o */
const toTrack = (t, kind, fm, o) => {
  const tr = M.song.tracks[t]; if (!tr || tr.mode === 3 || !tr.patch) return false;
  const ops = tr.patch.ops; let k = ops.findIndex((/** @type {Operator} */ q) => q && q.type === kind); const same = k >= 0; if (k < 0) k = 0;
  const op = Object.assign(O.clone(ops[k]), same ? {} : Object.assign(M.opTypeDefaults(kind), { type: kind, wave: 0, unison: 1 }), { fm: fm.slice() });
  window.S88Doc.dispatch([O.set(['tracks', t, 'patch', 'ops', k], op)], o); return true;
};
/** @type {ReturnType<typeof setTimeout> | null} */
let hearOff = null;

// MIDI in: a voice or a bank, read while LISTEN is on
M.onMidiSysex = b => { if (!U.fmListen || !F.looks(b)) return; A.fmImport('MIDI IN', b).then(r => { if (r.ok) U.fmListen = false; }); };

// ======================================================================= commands
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} */
const needFm = c => fmK(c) >= 0 ? null : ['op.kind', { k: U.op | 0, type: 'FM6' }];
const kOk = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => isFm(opOf(c, a.k | 0));
const genK = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const k = fmK(c); return { k: k >= 0 ? k : rnd(r, 4) }; };
C.defs('fm', [
  { id: 'fm.value', args: { k: 'int', i: 'int' }, label: (c, a) => { const o = opOf(c, a.k | 0); return o && isFm(o) ? A.fmLabel(o.type, a.i | 0) : S88L10n.t('command-fm-value-label'); }, noIcon: 'a field',
    when: (c, a) => { const o = opOf(c, a.k | 0); return !!o && isFm(o) && a.i >= 0 && a.i < F.LEN[o.type]; }, needs: needFm,
    tip: (c, a) => { const o = opOf(c, a.k | 0); if (!o || !isFm(o)) return S88L10n.t('command-fm-value-tip'); const q = param(o.type, a.i | 0); return (q.op ? 'Operator ' + q.op + ': ' : '') + q.p[1]; },
    value: { path: (c, a) => PP(c).concat('ops', a.k, 'fm', a.i), min: () => 0, max: (c, a) => { const o = opOf(c, a.k | 0); return o && isFm(o) ? F.MAX[o.type][a.i | 0] : 127; },
      def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const o = opOf(c, a.k | 0); return o && isFm(o) ? F.INIT[o.type][a.i | 0] : 0; } },
    gen: (c, r) => { const k = fmK(c); if (k < 0) return null; const o = /** @type {Operator} */ (opOf(c, k)); // (any but the name's, and FM4's kept pitch envelope)
      let i = rnd(r, o.type === 'FM6' ? 145 : 100); if (o.type === 'FM4' && i >= 77) i += 16; return { k, i, value: rnd(r, F.MAX[o.type][i] + 1) }; } },
  { id: 'fm.name', args: { k: 'int' }, copyKeys: 'lt', noIcon: 'text', when: kOk, needs: needFm,
    prompt: { title: S88L10n.t('ui-fm-the-voice-s-name-title'), text: S88L10n.t('ui-fm-ten-characters-text'), value: c => { const k = fmK(c), o = k >= 0 ? opOf(c, k) : null; return o ? F.name(o.type, A.fmVoice(o)) : ''; }, max: 10, upper: true },
    gen: (c, r) => { const k = fmK(c); return k < 0 ? null : { k, value: 'VOICE ' + rnd(r, 99) }; },
    run: (c, a) => { const o = /** @type {Operator} */ (opOf(c, a.k | 0)), fm = F.setName(o.type, A.fmVoice(o), String(a.value || '')); return [O.set(PP(c).concat('ops', a.k, 'fm'), fm)]; } },
  { id: 'fm.export', screen: S88L10n.t('command-fm-export-screen'), args: { k: 'int' }, copyKeys: 'lst', icon: 'save', when: kOk, needs: needFm, gen: genK,
    run: (c, a) => { const o = /** @type {Operator} */ (opOf(c, a.k | 0)), fm = A.fmVoice(o), name = F.name(o.type, fm);
      if (!Host.download(safe(name) + '.syx', F.single(o.type, fm), 'application/octet-stream')) Host.say(S88L10n.t('ui-fm-the-file-could-not-be-saved-notice')); else Host.say(S88L10n.t('ui-fm-saved-name-notice', { name: String(name) })); } },
  { id: 'fm.exportBank', screen: S88L10n.t('command-fm-export-bank-screen'), args: { k: 'int' }, copyKeys: 'lst', icon: 'save', when: kOk, needs: needFm,
    gen: genK,
    run: (c, a) => { const o = /** @type {Operator} */ (opOf(c, a.k | 0)), pt = /** @type {Patch} */ (A.patch()), b = userBank(o.type, pt.name);
      const list = b.list.length ? b.list : [A.fmVoice(o)];
      if (!Host.download(safe(b.cat) + '.syx', F.bank(o.type, list), 'application/octet-stream')) Host.say(S88L10n.t('ui-fm-the-file-could-not-be-saved-notice')); else Host.say(S88L10n.t('ui-fm-saved-a-bank-of-length-value-notice', { length: String(list.length), value: (list.length < 32) ? 'yes' : 'no' })); } },
  { id: 'fm.import', screen: S88L10n.t('command-fm-import-screen'), args: {}, copyKeys: 'lst', icon: 'folder', gen: () => ({}),
    run: () => Host.pickFile(['syx']).then(f => { if (f) return A.fmImport(f.name, f.bytes).then(() => null); return null; }) },
  { id: 'fm.send', args: { k: 'int' }, copyKeys: 'lst', icon: 'play', when: kOk, needs: needFm, gen: genK,
    run: (c, a) => { const o = /** @type {Operator} */ (opOf(c, a.k | 0)), b = F.single(o.type, A.fmVoice(o));
      return M.enableMidi().then(() => { const n = M.midiSysex(b, 0); Host.say(n ? S88L10n.t('ui-fm-sent-to-n-value-yes-output-notice', { n: String(n), value: (n === 1) ? 'yes' : 'no' }) : S88L10n.t('ui-fm-no-midi-output-to-send-to-notice')); return null; }); } },
  // ---- the bank page: 32 slots; a slot heard, sent, moved, named, stored; the bank saved
  { id: 'fm.slotHear', args: { i: 'int' }, copyKeys: 'lwt', icon: 'speaker', when: (c, a) => slotOk(c, a) && !c.drum,
    gen: genSlot,
    run: (c, a) => { const b = A.fmBankNow(c), n = Math.max(24, Math.min(96, 60 + (U.oct | 0) * 12));
      if (!toTrack(c.t, b.kind, b.voices[a.i | 0], { label: S88L10n.t('ui-fm-fm-hear-label'), merge: 'fm.hear' })) return;
      if (M.start) M.start(); if (hearOff) { clearTimeout(hearOff); if (M.noteOff) M.noteOff(c.t, n); }
      if (M.noteOn) M.noteOn(c.t, n, 100); hearOff = setTimeout(() => { hearOff = null; if (M.noteOff) M.noteOff(c.t, n); }, 700); } },
  { id: 'fm.slotSend', args: { i: 'int', t: 'int?' }, copyKeys: 'lw', icon: 'right', when: (c, a) => { const tr = c.s.tracks[a.t != null ? a.t : c.t]; return slotOk(c, a) && !!tr && tr.mode !== 3; },
    tip: (c, a) => S88L10n.t('command-fm-slot-send-tip', { value: String(((c.s.tracks[a.t != null ? a.t : c.t] || { name: 'the track' }).name || S88L10n.t('ui-fm-the-track-tip'))) }),
    gen: (c, r) => ({ i: rnd(r, 32), t: rnd(r, c.s.tracks.length) }),
    run: (c, a) => { const b = A.fmBankNow(c), t = a.t != null ? a.t : c.t, v = b.voices[a.i | 0]; if (toTrack(t, b.kind, v, { label: S88L10n.t('ui-fm-fm-send-label') })) Host.say(S88L10n.t('ui-fm-value-to-value2-notice', { value: String(F.name(b.kind, v)), value2: String((c.s.tracks[t].name || S88L10n.t('ui-fm-the-track-notice'))) })); } },
  { id: 'fm.slotMove', args: { i: 'int', d: 'int' }, label: (c, a) => a.d < 0 ? S88L10n.t('command-fm-slot-move-label') : S88L10n.t('command-fm-slot-move-label-2'), icon: (c, a) => a.d < 0 ? 'up' : 'down', when: (c, a) => slotOk(c, a) && (a.d === -1 || a.d === 1) && (a.i | 0) + a.d >= 0 && (a.i | 0) + a.d < 32,
    copyKeys: 'w', tip: (c, a) => a.d < 0 ? S88L10n.t('command-fm-slot-move-tip') : S88L10n.t('command-fm-slot-move-tip-2'), gen: (c, r) => ({ i: 1 + rnd(r, 30), d: r() < 0.5 ? -1 : 1 }),
    run: (c, a) => { const b = A.fmBankNow(c), i = a.i | 0, j = i + a.d, v = b.voices; [v[i], v[j]] = [v[j], v[i]]; } },
  { id: 'fm.slotName', args: { i: 'int' }, copyKeys: 'lt', icon: 'rename', when: slotOk,
    prompt: { title: S88L10n.t('ui-fm-the-voice-s-name-title'), text: S88L10n.t('ui-fm-ten-characters-text'), value: (c, a) => { const b = A.fmBankNow(c); return F.name(b.kind, b.voices[a.i | 0] || []); }, max: 10, upper: true },
    gen: (c, r) => ({ i: rnd(r, 32), value: 'SLOT ' + rnd(r, 99) }), run: (c, a) => { const b = A.fmBankNow(c); F.setName(b.kind, b.voices[a.i | 0], String(a.value || '')); } },
  { id: 'fm.slotStore', args: { i: 'int' }, copyKeys: 'lwt', icon: 'save', when: (c, a) => { const k = fmK(c), o = k >= 0 ? opOf(c, k) : null; return slotOk(c, a) && !!o && o.type === A.fmBankNow(c).kind; },
    needs: needFm, gen: genSlot,
    run: (c, a) => { const b = A.fmBankNow(c), v = A.fmVoice(/** @type {Operator} */ (opOf(c, fmK(c)))); b.voices[a.i | 0] = v.slice(); Host.say(S88L10n.t('ui-fm-value-in-slot-value2-notice', { value: String(F.name(b.kind, v)), value2: String(((a.i | 0) + 1)) })); } },
  { id: 'fm.bankSave', screen: S88L10n.t('command-fm-bank-save-screen'), args: {}, copyKeys: 'lst', icon: 'save', gen: () => ({}),
    run: c => { const b = A.fmBankNow(c);
      if (!Host.download(safe(b.name) + '.syx', F.bankFile(b.kind, b.voices, b), 'application/octet-stream')) Host.say(S88L10n.t('ui-fm-the-file-could-not-be-saved-notice')); else Host.say(S88L10n.t('ui-fm-saved-name-notice', { name: String(b.name) })); } },
  { id: 'fm.listen', args: {}, copyKeys: 'l', icon: 'rec', on: () => !!U.fmListen, tip: () => U.fmListen ? S88L10n.t('command-fm-listen-tip') : S88L10n.t('command-fm-listen-tip-2'), gen: () => ({}),
    run: () => { U.fmListen = !U.fmListen; if (U.fmListen) { M.enableMidi(); Host.say(S88L10n.t('ui-fm-waiting-for-a-voice-over-midi-notice')); } } },
]);
})();
