// STELLATE 88 core: SOUND, the sound in front (docs/STELLATE88.md 2 and 14) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const L = window.S88L;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const E = window.S88Edits;
const A = window.S88App;
const OPN = ['A', 'B', 'C', 'D'];
const clamp = Host.clamp, rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// ======================================================================= where the sound is, and its fields
// the selected sound's path: the track's patch, or on a drum track the selected pad's
const PP = (/** @type {CommandCtx} */ c) => c.drum ? ['tracks', c.t, 'kit', Math.min(U.pad, (c.tr.kit || []).length - 1)] : ['tracks', c.t, 'patch'];
const patchOf = (/** @type {CommandCtx} */ c) => /** @type {Patch | undefined} */ (O.get(c.s, PP(c)));
// the sound, where the command's when says there is one
const patchIn = (/** @type {CommandCtx} */ c) => /** @type {Patch} */ (patchOf(c));
const opOf = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => (patchOf(c) || { ops: /** @type {Operator[]} */ ([]) }).ops[k];
// (52, LIVE) the voice design a TABLE operator's set was printed from, when it may run LIVE (no DELAY: a voice's machine
// has no lines), or null
const liveDesign = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => { const o = opOf(c, k); if (!o || o.type !== 'TABLE') return null;
  const t = (c.s.tables || []).find(x => x && x.name === o.table), d = t && t.design != null && t.design >= 0 ? (c.s.micro || [])[t.design] : null;
  return d && d.tool === 'VOICE' && !d.error && d.wave && !(d.wave.lines || []).length && (d.wave.code || []).length <= window.S88Micro.MAXLIVE ? d : null; }; // (longer: the engine plays its print)
// (the walk's step toward a TABLE operator's commands: the operator shown made a TABLE)
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} */
const needTable = c => { const k = U.op | 0; return opOf(c, k) && opOf(c, k).type !== 'TABLE' && opOf(c, k).type !== 'VECTOR' ? ['op.kind', { k, type: 'TABLE' }] : null; };
A.soundPath = PP;
/** the type of a sound's filter, or of its second, as its number in the library @param {CommandCtx} c @param {number} [which] */
const typeNow = (c, which) => { const v = /** @type {any} */ (patchOf(c) || {})[which === 2 ? 'filter2' : 'filter'], n = M.FILTERS.indexOf(v); return n >= 0 ? n : (v ?? (which === 2 ? 0 : 1)) | 0; };
A.soundOp = opOf;
// (57.9) a modelled kind's shape: the operator sound an operator was last loaded from (OPERATOR SOUNDS, or KEEP), by
// the sound it is in and the operator (U.opFrom). Its radar's dotted outline is that sound's shape; none, or one of
// another kind, and it is the kind's own defaults, where a new operator of the kind starts
const opFromKey = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => PP(c).join('.') + '.' + k;
A.opFromSet = (/** @type {number} */ k, /** @type {string} */ name) => { const key = opFromKey(C.ctx(), k); if (name) U.opFrom[key] = name; else delete U.opFrom[key]; };
// (an operator's MANGLE chain: the mangle commands, notes.js)
// an operator's MANGLE tab (docs/STELLATE88.md 30): any operator that sounds, on a pitched track (a pad is one note already)
const chainOk = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => !c.drum && !!opOf(c, k) && (opOf(c, k).type || 'OFF') !== 'OFF';
A.opChainOk = chainOk;
// an operator's fields and the voice's: label, range, default, format, what it does
/** @type {Record<string, SoundField>} */
const OPF = {
  wave: [S88L10n.t('ui-sound-wave-label'), 0, 38, 0, null, S88L10n.t('ui-sound-waveform-tip')], ratio: [S88L10n.t('ui-sound-ratio-label'), 0, D.RATIOS.length - 1, 3, null, S88L10n.t('ui-sound-pitch-as-a-ratio-to-the-tip')],
  fine: [S88L10n.t('ui-sound-fine-label'), -50, 50, 0, C.fmt.signed, S88L10n.t('ui-sound-fine-tune-cents-tip')], hz: [S88L10n.t('ui-sound-hz-label'), 10, 8000, 440, null, S88L10n.t('ui-sound-a-fixed-pitch-in-hertz-tip')], level: [S88L10n.t('ui-sound-level-label'), 0, 100, 100, null, S88L10n.t('ui-sound-level-or-modulation-amount-tip')],
  fb: [S88L10n.t('ui-sound-fb-label'), 0, 100, 0, null, S88L10n.t('ui-sound-feedback-from-sine-towards-saw-and-tip')], pos: [S88L10n.t('ui-sound-pos-label'), 0, 127, 0, null, S88L10n.t('ui-sound-position-in-the-wavetable-or-brightness-tip')],
  posY: [S88L10n.t('ui-sound-y-label'), 0, 127, 0, null, S88L10n.t('ui-sound-position-along-y-tip')], posZ: [S88L10n.t('ui-sound-z-label'), 0, 127, 0, null, S88L10n.t('ui-sound-position-along-z-tip')], unison: [S88L10n.t('ui-sound-uni-label'), 1, 8, 1, null, S88L10n.t('ui-sound-unison-voices-tip')],
  detune: [S88L10n.t('ui-sound-sprd-label'), 0, 100, 12, null, S88L10n.t('ui-sound-unison-detune-tip')], pan: [S88L10n.t('ui-sound-pan-label'), -100, 100, 0, C.fmt.pan, S88L10n.t('ui-sound-pan-tip')], vel: [S88L10n.t('ui-sound-vel-label'), 0, 100, 50, null, S88L10n.t('ui-sound-velocity-sensitivity-tip')],
  pw: [S88L10n.t('ui-sound-pw-label'), 5, 95, 50, C.fmt.pct, S88L10n.t('ui-sound-pulse-width-tip')], bend: [S88L10n.t('ui-sound-bend-label'), -100, 100, 0, null, S88L10n.t('ui-sound-pitch-bend-from-the-mod-envelope-tip')], damp: [S88L10n.t('ui-sound-damp-label'), 0, 100, 50, null, S88L10n.t('ui-sound-how-quickly-the-string-dies-away-tip')],
  rrMode: [S88L10n.t('ui-sound-play-label'), 0, 3, 1, null, S88L10n.t('ui-sound-which-take-each-hit-plays-tip')], start: [S88L10n.t('ui-sound-start-label'), 0, 100, 0, C.fmt.pct, S88L10n.t('ui-sound-start-point-tip')], rev: [S88L10n.t('ui-sound-reverse-label'), 0, 1, 0, null, S88L10n.t('ui-sound-play-backwards-tip')],
  keytrack: [S88L10n.t('ui-sound-keys-label'), 0, 1, 1, null, S88L10n.t('ui-sound-pitch-follows-the-keys-tip')], fixed: [S88L10n.t('ui-sound-fixed-label'), 0, 1, 0, null, S88L10n.t('ui-sound-a-fixed-pitch-instead-of-a-tip')],
  voiceType: [S88L10n.t('ui-sound-singer-label'), 0, 12, 1, null, S88L10n.t('ui-sound-singer-bass-to-soprano-robot-whisper-tip')], choir: [S88L10n.t('ui-sound-choir-label'), 1, 4, 1, null, S88L10n.t('ui-sound-number-of-singers-1-to-4-tip')],
  harmony: [S88L10n.t('ui-sound-sing-label'), 0, 4, 0, null, S88L10n.t('ui-sound-what-the-choir-sings-unison-octaves-tip')], vowel: [S88L10n.t('ui-sound-vowel-label'), -100, 100, 0, C.fmt.signed, S88L10n.t('ui-sound-shift-the-vowels-tip')],
  cons: [S88L10n.t('ui-sound-cons-label'), 0, 100, 100, null, S88L10n.t('ui-sound-consonant-strength-tip')], breath: [S88L10n.t('ui-sound-breath-label'), 0, 100, 10, null, S88L10n.t('ui-sound-breath-noise-tip')], snap: [S88L10n.t('ui-sound-snap-label'), 0, 100, 50, null, S88L10n.t('ui-sound-attack-and-noise-tip')],
  // section 31
  sub: [S88L10n.t('ui-sound-sub-label'), 0, 100, 0, null, S88L10n.t('ui-sound-a-square-an-octave-under-the-tip')], dens: [S88L10n.t('ui-sound-density-label'), 0, 100, 50, null, S88L10n.t('ui-sound-how-many-clicks-a-second-tip')],
  pmod: [S88L10n.t('ui-sound-pitch-mod-label'), 0, 200, 100, C.fmt.pct, S88L10n.t('ui-sound-how-far-the-pitch-routes-move-tip')],
  // SAMPLE (section 31): a transpose in semitones; the key it plays at its own pitch; which slice of a chop it plays
  coarse: [S88L10n.t('ui-sound-coarse-label'), -48, 48, 0, C.fmt.signed, S88L10n.t('ui-sound-transpose-in-semitones-tip')], singCoarse: [S88L10n.t('ui-sound-coarse-label'), -48, 48, 0, C.fmt.signed, S88L10n.t('ui-sound-transposes-the-singers-in-semitones-tip')],
  singFine: [S88L10n.t('ui-sound-fine-label'), -50, 50, 0, C.fmt.signed, S88L10n.t('ui-sound-tunes-the-singers-in-cents-tip')], root: [S88L10n.t('ui-sound-root-label'), -1, 127, -1, M.noteName, S88L10n.t('ui-sound-the-key-that-plays-the-sample-tip')],
  // section 62: a crossfade over the loop's end
  xfade: [S88L10n.t('ui-sound-xfade-label'), 0, 1000, 0, C.fmt.ms, S88L10n.t('ui-sound-a-crossfade-over-the-loop-s-tip')],
  // (docs/CUBE.md part two) a cube operator: the path that moves its point, its read rule, its circles, its origin
  drive: [S88L10n.t('ui-sound-path-label'), 0, 4, 0, null, S88L10n.t('ui-sound-which-of-the-sound-s-paths-tip')],
  rule: [S88L10n.t('ui-sound-read-label'), 0, 1, 0, null, S88L10n.t('ui-sound-mix-blends-the-frames-around-the-tip')],
  wrapX: [S88L10n.t('ui-sound-wrap-x-label'), 0, 1, 0, null, S88L10n.t('ui-sound-x-as-a-circle-past-the-tip')],
  wrapY: [S88L10n.t('ui-sound-wrap-y-label'), 0, 1, 0, null, S88L10n.t('ui-sound-y-as-a-circle-past-the-tip')],
  wrapZ: [S88L10n.t('ui-sound-wrap-z-label'), 0, 1, 0, null, S88L10n.t('ui-sound-z-as-a-circle-past-the-tip')],
  originX: [S88L10n.t('ui-sound-origin-x-label'), -127, 127, 0, C.fmt.signed, S88L10n.t('ui-sound-moves-the-whole-cube-s-reading-tip')],
  originY: [S88L10n.t('ui-sound-origin-y-label'), -127, 127, 0, C.fmt.signed, S88L10n.t('ui-sound-moves-the-whole-cube-s-reading-tip-2')],
  originZ: [S88L10n.t('ui-sound-origin-z-label'), -127, 127, 0, C.fmt.signed, S88L10n.t('ui-sound-moves-the-whole-cube-s-reading-tip-3')],
};
A.sliceOpts = (/** @type {Operator | null | undefined} */ op) => ['WHOLE', 'BY KEY'].concat(Array.from({ length: ((op && op.slices) || []).length }, (_, i) => 'SLICE ' + (i + 1)));
const sliceIndex = (/** @type {Operator} */ op) => op.slice === -2 ? 1 : op.slice >= 0 ? op.slice + 2 : 0;
A.sliceIndex = sliceIndex;
/** @type {Record<string, SoundField>} */
const ENVF = { a: ['A', 0, 10000, 2, C.fmt.ms, S88L10n.t('ui-sound-attack-time-tip')], d: ['D', 1, 10000, 400, C.fmt.ms, S88L10n.t('ui-sound-decay-time-tip')], s: ['S', 0, 100, 80, C.fmt.pct, S88L10n.t('ui-sound-sustain-level-tip')], r: ['R', 1, 10000, 300, C.fmt.ms, S88L10n.t('ui-sound-release-time-tip')] };
// The voice controls, automation curves and host must agree on the range.
/** @param {string} id @param {string} label @param {string} tip @returns {SoundField} */
function trackField(id,label,tip) {
  const param=M.TRACK_PARAMS.find(p=>p.id===id);
  if (!param) throw Error(S88L10n.t('ui-sound-missing-track-parameter-id-error', { id: String(id) }));
  const {min,max,def}=param;
  return [label,min,max,def,min<0?C.fmt.signed:null,tip];
}
/** @type {Record<string, SoundField>} */
const PF = {
  glide: [S88L10n.t('ui-sound-glide-label'), 0, 1000, 0, C.fmt.ms, S88L10n.t('ui-sound-glide-time-tip')], glideMode: [S88L10n.t('ui-sound-when-label'), 0, 2, 0, null, S88L10n.t('ui-sound-glide-always-on-overlapping-notes-or-tip')],
  gain: [S88L10n.t('ui-sound-trim-label'), -24, 24, 0, null, S88L10n.t('ui-sound-decibels-that-bring-this-sound-level-tip')],
  keep: [S88L10n.t('ui-sound-keep-label'), 0, 1, 0, null, S88L10n.t('ui-sound-a-new-note-plays-the-voice-tip')],
  priority: [S88L10n.t('ui-sound-priority-label'), 0, 2, 0, null, S88L10n.t('ui-sound-which-held-key-a-mono-track-tip')], again: [S88L10n.t('ui-sound-again-label'), 0, 1, 0, null, S88L10n.t('ui-sound-a-key-played-under-a-held-tip')],
  voices: [S88L10n.t('ui-sound-voices-label'), 0, 32, 0, null, S88L10n.t('ui-sound-how-many-notes-a-poly-track-tip')],
  accent: [S88L10n.t('ui-sound-accent-label'), 0, 100, 50, C.fmt.pct, S88L10n.t('ui-sound-accent-amount-louder-with-a-sharper-tip')], filter: [S88L10n.t('ui-sound-filter-label'), 0, (M.FILTERS || []).length - 1 || 6, 1, null, S88L10n.t('ui-sound-filter-type-tip')], fshape: [S88L10n.t('ui-sound-shape-label'), 0, 127, 64, null, S88L10n.t('ui-sound-what-it-does-is-the-filter-tip')],
  filter2: [S88L10n.t('ui-sound-filter-2-label'), 0, (M.FILTERS || []).length - 1 || 6, 0, null, S88L10n.t('ui-sound-a-second-filter-after-the-drive-tip')], cut2: [S88L10n.t('ui-sound-cut-2-label'), 0, 127, 127, null, S88L10n.t('ui-sound-the-second-filter-s-cutoff-tip')],
  res2: [S88L10n.t('ui-sound-res-2-label'), 0, 127, 0, null, S88L10n.t('ui-sound-the-second-filter-s-resonance-tip')], fenv2: [S88L10n.t('ui-sound-env-2-label'), -127, 127, 0, C.fmt.signed, S88L10n.t('ui-sound-how-far-the-filter-envelope-moves-tip')],
  fshape2: [S88L10n.t('ui-sound-shape-2-label'), 0, 127, 64, null, S88L10n.t('ui-sound-what-it-does-is-the-second-tip')], push: [S88L10n.t('ui-sound-push-label'), -24, 24, 0, C.fmt.signed, S88L10n.t('ui-sound-decibels-from-the-first-filter-into-tip')],
  cut: trackField('cutoff',S88L10n.t('ui-sound-cut-label'),S88L10n.t('ui-sound-cutoff-tip')),
  res: trackField('res',S88L10n.t('ui-sound-res-label'),S88L10n.t('ui-sound-resonance-tip')), fenv: trackField('env',S88L10n.t('ui-sound-env-label'),S88L10n.t('ui-sound-filter-envelope-amount-tip')), drive: trackField('drive',S88L10n.t('ui-sound-drive-label'),S88L10n.t('ui-sound-drive-into-the-filter-tip')),
  keytrack: [S88L10n.t('ui-sound-key-label'), 0, 100, 30, C.fmt.pct, S88L10n.t('ui-sound-filter-key-tracking-tip')], level: [S88L10n.t('ui-sound-level-label'), 0, 100, 90, null, S88L10n.t('ui-sound-voice-level-tip')], width: [S88L10n.t('ui-sound-wide-label'), 0, 100, 30, C.fmt.pct, S88L10n.t('ui-sound-stereo-width-tip')],
  panMode: [S88L10n.t('ui-sound-pan-label'), 0, 3, 0, null, S88L10n.t('ui-sound-how-voices-spread-across-the-stereo-tip')], bits: [S88L10n.t('ui-sound-bits-label'), 8, 16, 16, null, S88L10n.t('ui-sound-the-voice-s-word-8-to-tip')], rate: [S88L10n.t('ui-sound-rate-label'), 0, 3, 0, null, S88L10n.t('ui-sound-the-voice-s-own-clock-lower-tip')],
  law: [S88L10n.t('ui-sound-law-label'), 0, 1, 0, null, S88L10n.t('ui-sound-compand-keeps-quiet-tails-clean-at-tip')],
  choke: [S88L10n.t('ui-sound-choke-label'), 0, 4, 0, null, S88L10n.t('ui-sound-pads-in-the-same-choke-group-tip')], age: trackField('age',S88L10n.t('ui-sound-age-label'),S88L10n.t('ui-sound-drift-wobble-and-noise-tip')),
  board: [S88L10n.t('ui-sound-board-label'), 0, 100, 0, C.fmt.pct, S88L10n.t('ui-sound-the-short-resonance-of-the-instrument-tip')],
  hammerNoise: [S88L10n.t('ui-sound-hammer-label'), 0, 100, 0, C.fmt.pct, S88L10n.t('ui-sound-short-wash-after-a-piano-strike-tip')],
  sympathy: [S88L10n.t('ui-sound-strings-label'), 0, 100, 0, C.fmt.pct, S88L10n.t('ui-sound-open-strings-ring-together-when-a-tip')],
  handling: [S88L10n.t('ui-sound-contact-noise-label'), 0, 100, 50, C.fmt.pct, S88L10n.t('ui-sound-player-texture-from-fretted-string-movement-tip')],
  player: [S88L10n.t('ui-sound-player-label'), 0, 100, 0, C.fmt.pct, S88L10n.t('ui-sound-how-much-of-a-player-there-tip')],
  slop: [S88L10n.t('ui-sound-cards-label'), 0, 100, 15, null, S88L10n.t('ui-sound-how-much-each-voice-differs-from-tip')],
};
/** the voice settings that are one of a few: their choices @type {Record<string, () => any[]>} */
const PF_CHOICES = { filter: () => D.filterOpts(), filter2: () => D.filterOpts(), glideMode: () => D.GLIDE_MODES, priority: () => ['LAST KEY', 'LOWEST KEY', 'HIGHEST KEY'], panMode: () => M.PANMODES || ['CENTRE'], rate: () => D.DAC_RATES, law: () => D.DAC_LAWS };
/** @type {(T: Record<string, SoundField>, key: string) => SoundField} */
const f = (T, key) => T[key] || [key.toUpperCase(), 0, 100, 0, null, key];
// an operator of a kind: the defaults the kind wants, as the whole operator
const withKind = (/** @type {Operator} */ op, /** @type {string} */ ty) => {
  const o = O.clone(op); o.type = ty;
  for (const [k, v] of Object.entries(D.opDefaults)) if (o[k] === undefined) o[k] = O.clone(v);
  if (ty === 'TABLE' && !o.morph) o.morph = D.newMorph();
  if (ty === 'DRUM' && o.env) { o.env.a = 0; o.env.s = 0; }
  if (ty === 'PLUCK' || ty === 'DRUM') o.wave = Math.min(o.wave || 0, ty === 'PLUCK' ? 3 : 11);
  if (M.KINDS[ty]) { if (op.type !== ty) Object.assign(o, M.opTypeDefaults(ty)); o.wave = Math.min(o.wave || 0, M.KINDS[ty].models.length - 1); o.unison = 1; delete o.chorus; } // (spec 57: a kind starts at its own knobs; its wave is its model; one voice)
  if (ty === 'VOICE' && op.type !== 'VOICE' && M.SING_DEFAULTS) { o.engine = M.SING_DEFAULTS.engine; o.breath = M.SING_BREATH; delete o.seng; if (M.sungIsNew()) Object.assign(o, M.SINGER_DEFAULTS); } // (a new singer sings the default, SUNG, at BREATH's middle: docs/VOICE.md 6.1)
  if (ty === 'OFF') delete o.mangles; // (a chain on a silent operator plays nothing: it goes with the sound)
  return o;
};
/** the model in a NEURON operator, or undefined @param {CommandCtx} c @param {number} k */
const modelPart = (c, k) => { const o = /** @type {any} */ (opOf(c, k)); return o && o.type === 'BUILT' && o.inst && Array.isArray(o.inst.parts) ? o.inst.parts.find((/** @type {any} */ q) => q && q.kind === 'ddsp') : undefined; };
/** the NEURON matrix's routes @param {CommandCtx} c @returns {any[]} */
const matOf = c => { const p = /** @type {any} */ (patchOf(c)); return p && Array.isArray(p.n9Mat) ? p.n9Mat : []; };
const kArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => ({ k: rnd(r, 4) });
// an operator with a unison (UNISON, SPRD and CHORUS): FM, TABLE, PD, an OSC's pitched waves, a kind's model that takes it (spec 57.2)
const unisonOk = (/** @type {Partial<Operator> | null | undefined} */ op) => !!op && (['FM', 'TABLE', 'PD'].includes(op.type || '') || (op.type === 'OSC' && !M.isNoiseWave((op.wave || 0) | 0)) || M.kindUnison(op));
// ---- MORPH (roadmap 14.8): OFF, ENV (an envelope on one axis of a TABLE operator's point: op.morph.env, depth, axis) or
// AUTO (the AUTOMORPH path, set on TABLE). op.morph.mode missing is AUTO (every song before 14.8)
const AXES = ['X', 'Y', 'Z'];
const morphMode = (/** @type {Partial<Operator> | null | undefined} */ op) => !op || !op.morph || !op.morph.on ? 0 : op.morph.mode === 'ENV' ? 1 : 2;
const morphEnvOf = (/** @type {Partial<Operator>} */ op) => { const m = op.morph || /** @type {Partial<Morph>} */ ({}); return { env: Object.assign({ a: 0, d: 2000, s: 40, r: 300 }, m.env || {}), depth: m.depth != null ? m.depth : 100, axis: Math.max(0, AXES.indexOf(m.axis || 'Z')) }; };
// needs (the walk's way in): an operator whose MORPH is ENV, else a TABLE operator's MORPH set to ENV, else a TABLE operator
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} */
const morphEnvNeeds = c => { const ops = /** @type {Operator[]} */ ((c.tr && c.tr.patch && c.tr.patch.ops) || []);
  if (ops.some(o => morphMode(o) === 1)) return null; const k = ops.findIndex(o => o && o.type === 'TABLE');
  return k >= 0 ? ['op.morphMode', { k, value: 1 }] : ['op.kind', { k: 0, type: 'TABLE' }]; };
/** a sound that goes on the pad in front, not on the track @param {CommandCtx} c @param {any} w */
const onPad = (c, w) => c.drum && !!w.patch && !w.host && !w.rack;
/** why a sound cannot be put on the track, or '' @param {CommandCtx} c @param {CommandArgs} a */
const putIssue = (c, a) => { const w = a.sound; if (!w || !(w.patch || w.kit || w.clips || w.host || w.built)) return S88L10n.t('ui-sound-there-is-no-sound-to-put-reason');
  return w.patch && !Array.isArray(w.patch.ops) || w.kit && !Array.isArray(w.kit) || w.clips && !Array.isArray(w.clips) ? S88L10n.t('ui-sound-that-is-not-a-sound-reason') : w.built && !window.S88Hosts.soundOps(c.s, c.t, w).length ? S88L10n.t('ui-sound-the-song-holds-64-designs-and-reason') : ''; };
/** four operators, whatever a sound was written with @param {any} p @returns {any} */
const four = p => { const q = p ? O.clone(p) : D.initPatch(); q.ops = Array.isArray(q.ops) ? q.ops : []; while (q.ops.length < 4) q.ops.push({ type: 'OFF', level: 0 }); return q; };
C.defs('sound', [
  { id: 'sound.name', args: {}, copyKeys: 'lt', noIcon: 'text', value: { path: c => PP(c).concat('name') }, gen: (c, r) => ({ value: 'SOUND ' + rnd(r, 99) }) },
  { id: 'sound.init', args: {}, copyKeys: 'lL', icon: 'init', tip: c => c.drum ? S88L10n.t('command-sound-init-tip') : S88L10n.t('command-sound-init-tip-2'), gen: () => ({}),
    run: c => { const p = A.INIT.patch(); if (c.drum) p.note = (patchOf(c) || /** @type {Partial<Patch>} */ ({})).note || 36 + U.pad; Host.say(S88L10n.t('ui-sound-init-value-notice', { value: String(c.drum ? 'pad ' + (U.pad + 1) : c.tr.name) })); return [O.set(PP(c), p)]; } },
  // a whole sound, whatever it is: a patch, a kit, clips, a studio, a rack built from its script. What the track had of the others goes,
  // and it is made the kind of track the sound wants. A patch on a DRUMS track goes on the pad in front, which keeps its note
  { id: 'sound.put', args: { sound: 'obj', name: 'str?', lyric: 'str?', kept: 'obj?', card: 'bool?' }, writes: ['tracks', 'micro', 'tables', 'machine'], label: (c, a) => a.name ? S88L10n.t('command-sound-put-label', { value: String(String(a.name).toUpperCase()) }) : S88L10n.t('command-sound-put-label-2'), noIcon: 'a script',
    when: (c, a) => !!c.tr && !putIssue(c, a), whyNot: (c, a) => c.tr ? putIssue(c, a) : S88L10n.t('command-sound-put-why-1'), copyKeys: 't',
    gen: (c, r) => ({ sound: { patch: Object.assign(D.initPatch(), { cut: rnd(r, 128) }) }, name: 'SOUND ' + rnd(r, 99) }),
    run: (c, a) => {
      const w = a.sound, T = ['tracks', c.t], set = (/** @type {string} */ k, /** @type {any} */ v) => O.equal(/** @type {any} */ (c.tr)[k], v) ? [] : [O.set(T.concat(k), v)];
      if (onPad(c, w)) { const was = patchIn(c); return [O.set(PP(c), Object.assign(M.patch(O.clone(w.patch)), { note: was.note, choke: was.choke, strip: was.strip }, a.name ? { name: String(a.name).slice(0, 24) } : {}))].map(o => { for (const k of ['note', 'choke', 'strip']) if (/** @type {any} */ (o).value[k] === undefined) delete /** @type {any} */ (o).value[k]; return o; }); }
      return window.S88Hosts.soundOps(c.s, c.t, w).concat(a.name ? set('name', String(a.name).slice(0, 24)) : [], a.kept ? set('kindWas', a.kept) : [],
        a.lyric && !String(c.tr.lyric || '').trim() ? set('lyric', String(a.lyric)) : [], a.card && !(c.s.machine && c.s.machine.gm) ? [O.set(['machine'], { ...(c.s.machine || {}), gm: 1 })] : []); } },
  { id: 'sound.add', args: {}, copyKeys: 'lt', icon: 'plus', when: c => !!c.tr && ((c.tr.sounds || []).length < (M.MAX_SOUNDS || 15)),
    gen: () => ({}), run: c => E.addSound(c.s, c.t) },
  { id: 'sound.edit', args: { p: 'int' }, label: (c, a) => { const pr = (c.tr.sounds || [])[a.p - 1]; return pr ? S88L10n.t('command-sound-edit-label', { value: String((a.p + 1)), name: String(pr.name) }) : S88L10n.t('command-sound-edit-label-2'); }, icon: 'pSound', when: (c, a) => !!(c.tr.sounds || [])[a.p - 1],
    copyKeys: 't',
    gen: (c, r) => { const n = (c.tr.sounds || []).length; return n ? { p: 1 + rnd(r, n) } : null; }, run: (c, a) => E.editSound(c.s, c.t, a.p) },
  { id: 'sound.remove', args: { p: 'int' }, label: (c, a) => { const pr = (c.tr.sounds || [])[a.p - 1]; return pr ? S88L10n.t('command-sound-remove-label', { value: String((a.p + 1)), name: String(pr.name) }) : S88L10n.t('command-sound-remove-label-2'); }, icon: 'trash', when: (c, a) => !!(c.tr.sounds || [])[a.p - 1],
    copyKeys: 't',
    gen: (c, r) => { const n = (c.tr.sounds || []).length; return n ? { p: 1 + rnd(r, n) } : null; }, run: (c, a) => E.removeSound(c.s, c.t, a.p) },
  { id: 'sound.keep', args: {}, copyKeys: 'lLt', icon: 'save', prompt: { title: S88L10n.t('ui-sound-save-as-a-user-preset-title'), text: S88L10n.t('ui-sound-a-name-for-the-user-preset-text'), value: c => patchIn(c).name, max: 14 }, gen: (c, r) => ({ value: 'MINE ' + rnd(r, 99) }),
    run: (c, a) => L.saveUser('patches', a.value, { name: a.value, cat: c.drum ? 'DRUM' : 'USER', patch: A.clone(Object.assign({}, patchOf(c), { name: a.value })) }).then(() => { Host.say(S88L10n.t('ui-sound-saved-value-as-a-user-preset-notice', { value: String(a.value) })); return null; }) },
  { id: 'track.mode', args: { v: 'int' }, copyKeys: 'l', noIcon: 'its label', short: (c, a) => [S88L10n.t('command-track-mode-short'), S88L10n.t('command-track-mode-short-2'), S88L10n.t('command-track-mode-short-3'), S88L10n.t('command-track-mode-short-4')][a.v], icon: (c, a) => ['mPOLY', 'mMONO', 'mDRUMS', 'mAUDIO'][a.v], on: (c, a) => c.tr.mode === [0, 1, 3, 4][a.v] || (a.v === 1 && c.tr.mode === 2),
    tip: (c, a) => [S88L10n.t('command-track-mode-tip'), S88L10n.t('command-track-mode-tip-2'), S88L10n.t('command-track-mode-tip-3'), S88L10n.t('command-track-mode-tip-4')][a.v], gen: (c, r) => ({ v: rnd(r, 4) }),
    run: (c, a) => { const m = [0, 1, 3, 4][a.v], T = ['tracks', c.t], ops = /** @type {Op[]} */ ([]); if (c.tr.mode === m) return []; if (m === 4 && !Array.isArray(c.tr.clips)) ops.push(O.set(T.concat('clips'), [])); if (m === 3 && !c.tr.kit) ops.push(O.set(T.concat('kit'), A.INIT.kit())); if (m !== 3 && !c.tr.patch) ops.push(O.set(T.concat('patch'), A.INIT.patch())); /* (a drum track has no patch of its own) */ ops.push(O.set(T.concat('mode'), m)); if (m === 3) ops.push(O.set(T.concat('follow'), 'OFF')); else if ((c.tr.follow || 'OFF') === 'OFF' && c.tr.mode === 3) ops.push(O.set(T.concat('follow'), 'DEGREE')); A.selectPad(0); Host.say(S88L10n.t('ui-sound-name-is-now-value-notice', { name: String(c.tr.name), value: String(D.MODE_NAME(m)) })); return ops; } },
  { id: 'sound.pad', args: { pad: 'int' }, copyKeys: 'l', icon: 'mDRUMS', when: (c, a) => c.drum && a.pad >= 0 && a.pad < M.padsOf(c.tr), tip: (c, a) => S88L10n.t('command-sound-pad-tip', { value: String((a.pad + 1)), name: String((((c.tr.kit || [])[a.pad]) || {}).name), value2: String((36 + a.pad)) }), gen: (c, r) => ({ pad: rnd(r, M.padsOf(c.tr)) }),
    run: (c, a) => { A.selectPad(a.pad); M.liveNoteOn(c.t, 36 + a.pad, 110); setTimeout(() => M.liveNoteOff(c.t, 36 + a.pad), 150); } },
  // the voices of one sound together: where they are blended, what one does to another, and another track heard by one
  { id: 'sound.blend', args: { x: 'num', y: 'num' }, copyKeys: 'lst', noIcon: 'a pad', requires: ['track', '!drum'],
    gen: (c, r) => ({ x: rnd(r, 101), y: rnd(r, 101) }), run: (c, a) => { const T = ['tracks', c.t], v = (/** @type {number} */ n) => clamp(Math.round(+n || 0), 0, 100); return [...(c.tr.vecOn ? [] : [O.set(T.concat('vecOn'), 1)]), O.set(T.concat('vecX'), v(a.x)), O.set(T.concat('vecY'), v(a.y))]; } },
  { id: 'sound.blended', args: {}, copyKeys: 'lt', noIcon: 'its label', requires: ['track', '!drum'], on: c => !!c.tr.vecOn, gen: () => ({}), run: c => [O.set(['tracks', c.t, 'vecOn'], c.tr.vecOn ? 0 : 1)] },
  { id: 'sound.join', args: { from: 'int', to: 'int', mode: 'int', amt: 'num' }, copyKeys: 'lswt', noIcon: 'a script', when: (c, a) => !!opOf(c, a.from) && !!opOf(c, a.to) && a.from !== a.to && a.mode >= 0 && a.mode <= 6,
    gen: (c, r) => { const from = rnd(r, 4); return { from, to: (from + 1) % 4, mode: rnd(r, 7), amt: rnd(r, 201) - 100 }; },
    run: (c, a) => { const l = (patchIn(c).n9Mat || []).filter((/** @type {number[]} */ q) => q[0] !== a.from || q[1] !== a.to); return [O.set(PP(c).concat('n9Mat'), a.mode ? l.concat([[a.from, a.to, a.mode, clamp(+a.amt || 0, -100, 100)]]) : l)]; } },
  { id: 'sound.feed', args: { from: 'int', to: 'int', mode: 'int', amt: 'num' }, copyKeys: 'lswt', noIcon: 'a script', when: (c, a) => !!c.s.tracks[a.from] && a.from !== c.t && !!opOf(c, a.to) && a.mode >= 0 && a.mode <= 6,
    gen: (c, r) => ({ from: (c.t + 1) % c.s.tracks.length, to: rnd(r, 4), mode: rnd(r, 7), amt: rnd(r, 201) - 100 }),
    run: (c, a) => { const l = (patchIn(c).n9Input || []).filter((/** @type {number[]} */ q) => q[1] !== a.to); return [O.set(PP(c).concat('n9Input'), a.mode ? l.concat([[a.from, a.to, a.mode, clamp(+a.amt || 0, -100, 100)]]) : l)]; } },
  { id: 'sound.voice', args: { k: 'int', op: 'obj?' }, label: (c, a) => S88L10n.t('command-sound-voice-label', { value: (a.op) ? 'yes' : 'no', value2: String(((a.k | 0) + 1)) }), copyKeys: 'swt', noIcon: 'a script', when: (c, a) => a.k >= 0 && a.k < 4 && !!patchOf(c),
    gen: (c, r) => ({ k: rnd(r, 4), op: D.initOp() }),
    run: (c, a) => { const p = patchIn(c), was = p.ops || [], l = [0, 1, 2, 3].map(i => was[i] || M.op({ type: 'OFF', level: 0 })), first = l.every((o, i) => i === a.k || (o.type || 'OFF') === 'OFF'), out = [];
      l[a.k] = M.op(a.op ? O.clone(a.op) : { type: 'OFF', level: 0 }); out.push(was.length === 4 ? O.set(PP(c).concat('ops', a.k), l[a.k]) : O.set(PP(c).concat('ops'), l));
      if (a.op && !first && was.filter(o => (o.type || 'OFF') !== 'OFF').length === 1 && p.algo !== 11) out.push(O.set(PP(c).concat('algo'), 11)); // (one voice was as good in any algorithm: two are to be heard side by side)
      if (!a.op) { if ((p.n9Mat || []).some((/** @type {number[]} */ q) => q[0] === a.k || q[1] === a.k)) out.push(O.set(PP(c).concat('n9Mat'), (p.n9Mat || []).filter((/** @type {number[]} */ q) => q[0] !== a.k && q[1] !== a.k))); if ((p.n9Input || []).some((/** @type {number[]} */ q) => q[1] === a.k)) out.push(O.set(PP(c).concat('n9Input'), (p.n9Input || []).filter((/** @type {number[]} */ q) => q[1] !== a.k))); }
      return out; } },
  { id: 'sound.round', args: {}, copyKeys: 'lst', noIcon: 'its label', requires: ['track', '!drum'], on: c => (patchIn(c).mod || []).some(r => r && r.src && r.amt && /^VEC [XY]$/.test(M.destId(r.dst))), gen: () => ({}),
    run: c => { const p = patchIn(c), T = ['tracks', c.t], mod = (p.mod || []).map(r => Object.assign({}, r)), vec = (/** @type {any} */ r) => r && r.src && /^VEC [XY]$/.test(M.destId(r.dst)); if (mod.some(vec)) return [O.set(PP(c).concat('mod'), mod.map(r => vec(r) ? { src: 0, dst: 'OFF', amt: 0 } : r))];
      const SRC = [2, 3, 12, 13], free = [0, 1, 2, 3].filter(i => !mod.some(r => r.src === SRC[i])), lfo = (p.lfo || []).map(l => Object.assign({}, l)), room = 12 - mod.filter(r => r.src).length; if (free.length < 2 || room < 2) { Host.say(S88L10n.t('ui-sound-it-needs-two-waves-that-move-notice')); return []; } while (lfo.length < 4) lfo.push(M._internal.lfo());
      [0, 1].forEach(n => { const i = free[n], at = mod.findIndex(r => !r.src), r = { src: SRC[i], dst: n ? 'VEC Y' : 'VEC X', amt: 40, via: 0 }; lfo[i] = Object.assign({}, lfo[i], { shape: 0, rate: 38, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100, phase: n * 90 }); if (at < 0) mod.push(r); else mod[at] = r; });
      return [...(c.tr.vecOn ? [] : [O.set(T.concat('vecOn'), 1), O.set(T.concat('vecX'), 50), O.set(T.concat('vecY'), 50)]), O.set(PP(c).concat('lfo'), lfo), O.set(PP(c).concat('mod'), mod)]; } },
  { id: 'sound.algo', args: { value: 'int' }, copyKeys: 'l', icon: 'pSound', when: (c, a) => a.value >= 0 && a.value < 12, tip: (c, a) => (a.value + 1) + ' ' + (D.ALGOS[a.value] || {}).name + ': ' + (D.ALGO_TIP[a.value] || ''), gen: (c, r) => ({ value: rnd(r, 12) }),
    run: (c, a) => { return patchIn(c).algo === a.value ? [] : [O.set(PP(c).concat('algo'), a.value)]; } },
  { id: 'op.kind', args: { k: 'int', type: 'str' }, copyKeys: 'l', icon: (c, a) => 'T_' + (a.type === 'NOISE' ? 'OSC' : a.type || 'OFF'), when: (c, a) => (D.OPTYPES.includes(a.type) || a.type === 'NOISE') && !!opOf(c, a.k), tip: (c, a) => S88L10n.t('command-op-kind-tip', { name: a.type === 'NOISE' ? S88L10n.t('ui-sound-noise-tip') : D.OPTYPE_TIP[a.type] || String(a.type), slots: String(M.OP_COST?.[a.type] || 0), unit: !M.OP_COST?.[a.type] ? 'none' : a.type === 'VOICE' ? 'singer' : M.OP_COST[a.type] === 1 ? 'one-note' : 'notes' }), gen: (c, r) => ({ k: rnd(r, 4), type: D.OPTYPES[rnd(r, D.OPTYPES.length)] }),
    // (docs/CUBE.md) OSC is the one oscillator: a TABLE on BASICS, standing on SAW. PD is a shape of it too. NOISE is the
    // OSC that plays a noise. So the three name what a person asks for, not a type of the engine's
    run: (c, a) => { U.op = a.k; const op = opOf(c, a.k), cube = op.type === 'TABLE', noise = op.type === 'OSC' && M.isNoiseWave(op.wave | 0);
      if (a.type === 'NOISE') { if (noise || (cube && op.table === 'NOISE')) return []; const o = withKind(op, 'TABLE'); o.table = 'NOISE'; o.pos = 0; o.posY = 85; o.posZ = 0; o.morph = Object.assign(D.newMorph(), { axis: 'X' }); return [O.set(PP(c).concat('ops', a.k), o)]; } // (the meta cube: noise, with a sine to turn toward)
      if (a.type === 'OSC' || a.type === 'PD') { if (cube && (a.type === 'OSC' || op.table === 'PD')) return [];
        const o = withKind(op, a.type); if (a.type === 'OSC' && ![0, 1, 2, 3, 4, 5, 11, 12].includes(o.wave | 0)) { o.wave = 2; } if (a.type === 'OSC' && op.type !== 'OSC') o.wave = 2;
        M.cubeOps({ ops: [o] }); return [O.set(PP(c).concat('ops', a.k), o)]; }
      return op.type === a.type ? [] : [O.set(PP(c).concat('ops', a.k), withKind(op, a.type))]; } },
  // the oscillator's shape: a set, and (x: a frame of it) where on its X. From any kind: the operator becomes the oscillator
  { id: 'op.shape', args: { k: 'int', table: 'str', x: 'int?' }, copyKeys: 'ls', icon: 'T_OSC', when: (c, a) => !!opOf(c, a.k) && (a.table === 'CHIP RAM' || D.tableSets(M.song).some(t => t.name === a.table)),
    tip: (c, a) => M.GEN[a.table] && a.x != null ? S88L10n.t('command-op-shape-tip', { value: String((M.GEN[a.table][a.x] || a.table)) }) : S88L10n.t('command-op-shape-tip-2', { table: String(a.table) }),
    gen: (c, r) => { const g = Object.keys(M.GEN), t = g[rnd(r, g.length)]; return { k: rnd(r, 4), table: t, x: rnd(r, M.GEN[t].length) }; },
    run: (c, a) => { U.op = a.k; const op = opOf(c, a.k), o = op.type === 'TABLE' ? O.clone(op) : withKind(op, 'TABLE'), set = D.tableSets(M.song).find(t => t.name === a.table), n = M.GEN[a.table] ? M.GEN[a.table].length : set ? set.frames.length : 1;
      o.table = a.table; if (a.x != null) o.pos = n > 1 ? Math.round(Math.max(0, Math.min(n - 1, a.x)) * 127 / (n - 1)) : 0;
      if (op.type !== 'TABLE' || (a.table === 'NOISE') !== (op.table === 'NOISE')) { o.posY = a.table === 'NOISE' ? 85 : M.GEN[a.table] ? 64 : 0; o.posZ = 0; o.posZ = 0; o.morph = D.newMorph(); }
      if (M.GEN[a.table] && (!o.morph || !o.morph.on)) o.morph = Object.assign({}, o.morph || D.newMorph(), { axis: 'X' }); // (a generated set has no Z: its envelope moves the shape)
      return JSON.stringify(o) === JSON.stringify(op) ? [] : [O.set(PP(c).concat('ops', a.k), o)]; } },
  // several settings of the sound in one step, or a whole list of it (its routes, its paths): FIELDS is [path in the sound, value] each
  { id: 'patch.set', args: { fields: 'list' }, writes: ['tracks'], copyKeys: 'lt', noIcon: 'a script', when: (c, a) => !!patchOf(c) && Array.isArray(a.fields) && a.fields.every(f => Array.isArray(f) && f.length === 2), whyNot: c => patchOf(c) ? S88L10n.t('command-patch-set-why-1') : S88L10n.t('command-patch-set-why-2'), gen: (c, r) => ({ fields: [['cut', rnd(r, 128)], ['res', rnd(r, 100)]] }),
    run: (c, a) => /** @type {[string | Path, any][]} */ (a.fields).map(([k, v]) => /** @type {[Path, any]} */ ([PP(c).concat(k), v])).filter(([path, v]) => !O.equal(O.get(c.s, path), v)).map(([path, v]) => O.set(path, v)) },
  // one operator's sound, whole: a model, a cube, a recording. FRESH leaves nothing of the one before; without it, what the new one does not
  // say stays. OFF: the operators it silences. SET: settings of the voice around it that it wants (its name, ALGORITHM, FILTER)
  { id: 'op.put', args: { k: 'int', op: 'obj', fresh: 'bool?', off: 'list?', set: 'obj?' }, writes: ['tracks'], label: (c, a) => S88L10n.t('command-op-put-label', { value: String((OPN[a.k] || 'A')) }), noIcon: 'a script', when: (c, a) => !!c.tr && c.tr.mode !== 4 && a.k >= 0 && a.k < 4 && !!a.op,
    whyNot: (c, a) => !c.tr ? S88L10n.t('command-op-put-why-1') : c.tr.mode === 4 ? S88L10n.t('command-op-put-why-2') : S88L10n.t('command-op-put-why-3'), copyKeys: 't', gen: (c, r) => ({ k: rnd(r, 4), op: { type: ['TABLE', 'FM', 'PLUCK'][rnd(r, 3)], level: 60 + rnd(r, 41) } }),
    run: (c, a) => { const p = four(patchOf(c)), ops = /** @type {Op[]} */ ([]); p.ops[a.k] = a.fresh ? O.clone(a.op) : Object.assign({}, p.ops[a.k], O.clone(a.op));
      for (const k of a.off || []) if (k !== a.k && p.ops[k]) p.ops[k] = Object.assign({}, p.ops[k], { type: 'OFF' });
      Object.assign(p, O.clone(a.set || {})); if (!patchOf(c) || patchIn(c).ops.length < 4) ops.push(O.set(PP(c), p)); else for (const key of Object.keys(p)) if (key === 'ops') p.ops.forEach((/** @type {any} */ o, /** @type {number} */ k) => { if (!O.equal(o, patchIn(c).ops[k])) ops.push(O.set(PP(c).concat('ops', k), o)); }); else if (!O.equal(p[key], patchIn(c)[key])) ops.push(O.set(PP(c).concat(key), p[key]));
      return ops.concat(!c.drum && c.tr.host ? [O.set(['tracks', c.t, 'host'], null)] : []); } },
  // the point of an operator in its cube, 0 to 1 along each side (FREE: off its path, and as fine as a hand is). A NEURON's three are its MATTER, its DRIVE and its DAMP
  { id: 'op.point', args: { k: 'int', x: 'num?', y: 'num?', z: 'num?', free: 'bool?' }, writes: ['tracks'], copyKeys: 'lwt', noIcon: 'drawn', when: (c, a) => !!opOf(c, a.k), gen: (c, r) => ({ k: rnd(r, 4), x: r(), y: r(), z: r() }),
    run: (c, a) => { const cube = opOf(c, a.k).type === 'TABLE', out = /** @type {Op[]} */ ([]), at = PP(c).concat('ops', a.k), set = (/** @type {number | undefined} */ v, /** @type {number} */ top, /** @type {string[]} */ ...keys) => { if (v != null) for (const key of keys) { const n = a.free ? Math.round(clamp(v, 0, 1) * top * 10) / 10 : Math.round(clamp(v, 0, 1) * top); if (/** @type {any} */ (opOf(c, a.k))[key] !== n) out.push(O.set(at.concat(key), n)); } };
      if (cube) { set(a.x, 127, 'pos'); set(a.y, 127, 'posY'); set(a.z, 127, 'posZ'); } else { set(a.x, 127, 'posY', 'pos'); set(a.y, 127, 'posZ'); set(a.z, 100, 'damp'); } if (a.free && /** @type {any} */ (opOf(c, a.k)).drive) out.push(O.set(at.concat('drive'), 0)); return out; } },
  // a modelled operator's own machine: which models are in it, its program, its recording (SET: what changes)
  { id: 'op.model', place: ['tracks.@track.patch.ops.$k.inst', 'tracks.@track.kit.@pad.ops.$k.inst'], placeArg: 'inst', args: { k: 'int', set: 'obj?', inst: 'obj?' }, writes: ['tracks'], copyKeys: 'lwt', noIcon: 'a script', when: (c, a) => !!modelPart(c, a.k) || !!opOf(c, a.k) && !!a.inst, needs: () => null,
    gen: (c, r) => { const k = (patchOf(c) || { ops: [] }).ops.findIndex((_, i) => !!modelPart(c, i)); return k >= 0 ? { k, set: { program: rnd(r, 128) } } : null; },
    run: (c, a) => { const inst = O.clone(a.inst || opOf(c, a.k).inst), q = (inst.parts || []).find((/** @type {any} */ x) => x && x.kind === 'ddsp'); if (a.set && q) q.set = Object.assign({}, q.set || q.params || {}, a.set); return O.equal(inst, opOf(c, a.k).inst) ? [] : [O.set(PP(c).concat('ops', a.k, 'inst'), inst)]; } },
  // a pad's tuning and decay are each operator's own: moved together, as far apart as they were
  { id: 'pad.whole', args: { what: 'str', value: 'num' }, writes: ['tracks'], label: (c, a) => S88L10n.t('command-pad-whole-label', { value: String(String(a.what || 'TUNE').toUpperCase()) }), noIcon: 'a field', when: (c, a) => c.drum && !!opOf(c, 0) && (a.what === 'tune' || a.what === 'decay'), whyNot: (c, a) => c.drum ? S88L10n.t('command-pad-whole-why-1') : S88L10n.t('command-pad-whole-why-2'),
    needs: c => c.drum ? null : ['track.mode', { v: 2 }], copyKeys: 't', gen: (c, r) => r() < 0.5 ? { what: 'tune', value: rnd(r, 25) - 12 } : { what: 'decay', value: 20 + rnd(r, 800) },
    run: (c, a) => { const ops = patchIn(c).ops, first = /** @type {any} */ (ops[0]), out = /** @type {Op[]} */ ([]), by = a.what === 'tune' ? a.value - (first.coarse || 0) : a.value / Math.max(1, (first.env && first.env.d) || 400);
      ops.forEach((/** @type {any} */ o, k) => { if (!o || !o.type || o.type === 'OFF') return; const at = PP(c).concat('ops', k);
        if (a.what === 'decay') { if (o.env) out.push(O.set(at.concat('env', 'd'), k ? clamp(Math.round(o.env.d * by * 10) / 10, 1, 60000) : a.value)); return; }
        out.push(O.set(at.concat('coarse'), clamp((o.coarse || 0) + by, -48, 48))); if (o.fixed) out.push(O.set(at.concat('hz'), clamp((o.hz || 440) * Math.pow(2, by / 12), 1, 20000))); }); return out; } },
  // the VECTOR: four operators mixed by a point between them, moved by hand or round an orbit
  { id: 'vector.on', place: 'tracks.@track.vecOn', toggles: true, args: {}, copyKeys: 'lt', noIcon: 'its label', requires: ['!drum'], on: c => !!c.tr.vecOn, gen: () => ({}), run: c => [O.set(['tracks', c.t, 'vecOn'], c.tr.vecOn ? 0 : 1)] },
  { id: 'vector.at', args: { x: 'num', y: 'num' }, writes: ['tracks'], copyKeys: 'lt', noIcon: 'drawn', requires: ['!drum'], gen: (c, r) => ({ x: rnd(r, 101), y: rnd(r, 101) }),
    run: (c, a) => /** @type {[string, number][]} */ ([['vecX', clamp(a.x, 0, 100)], ['vecY', clamp(a.y, 0, 100)]]).filter(([k, v]) => /** @type {any} */ (c.tr)[k] !== v).map(([k, v]) => O.set(['tracks', c.t, k], v)) },
  { id: 'vector.orbit', args: {}, copyKeys: 'lt', noIcon: 'a choice', requires: ['!drum'], value: { path: c => ['tracks', c.t, 'vecOrbit'], min: 0, max: 3, def: 0 }, gen: (c, r) => ({ value: rnd(r, 4) }) },
  // the NEURON matrix: one voice of the four sent into another. MODE 0 or an amount of 0 takes the route out
  { id: 'neuron.route', args: { src: 'int', dst: 'int', mode: 'int', amt: 'num' }, writes: ['tracks'], label: (c, a) => S88L10n.t('command-neuron-route-label', { value: String(((a.src | 0) + 1)), value2: String(((a.dst | 0) + 1)) }), noIcon: 'a grid', when: (c, a) => !c.drum && !!patchOf(c) && a.src !== a.dst && a.src >= 0 && a.src < 4 && a.dst >= 0 && a.dst < 4,
    whyNot: (c, a) => c.drum || !patchOf(c) ? S88L10n.t('command-neuron-route-why-1') : S88L10n.t('command-neuron-route-why-2'), copyKeys: 't', gen: (c, r) => { const src = rnd(r, 4); return { src, dst: (src + 1 + rnd(r, 3)) % 4, mode: rnd(r, 7), amt: rnd(r, 201) - 100 }; },
    run: (c, a) => { const was = matOf(c), mode = clamp(Math.round(a.mode), 0, 6), amt = clamp(a.amt, -100, 100), next = was.filter(e => Array.isArray(e) && e.length >= 4 && !(e[0] === a.src && e[1] === a.dst) && e[0] !== e[1]).concat(mode && amt ? [[a.src, a.dst, mode, amt]] : []).slice(0, 12); return O.equal(was, next) ? [] : [O.set(PP(c).concat('n9Mat'), next)]; } },
  { id: 'neuron.clear', args: {}, writes: ['tracks'], copyKeys: 'lwt', noIcon: 'its label', when: c => !c.drum && matOf(c).length > 0, needs: c => c.drum ? null : ['neuron.route', { src: 0, dst: 1, mode: 1, amt: 50 }], gen: () => ({}), run: c => [O.set(PP(c).concat('n9Mat'), [])] },
  { id: 'op.select', args: { k: 'int' }, copyKeys: 'l', icon: 'pSound', tip: (c, a) => S88L10n.t('command-op-select-tip', { value: String(OPN[a.k]) }), gen: kArgs, run: (c, a) => { U.op = a.k; } },
  { id: 'op.init', args: { k: 'int' }, copyKeys: 'lt', icon: 'init', when: (c, a) => !!opOf(c, a.k), gen: kArgs, run: (c, a) => { A.opFromSet(a.k, ''); const o = withKind(D.initOp(), opOf(c, a.k).type || 'OFF'), mg = opOf(c, a.k).mangles; if (Array.isArray(mg) && o.type !== 'OFF') o.mangles = O.clone(mg); /* (its MANGLE tab is not its sound) */ return [O.set(PP(c).concat('ops', a.k), o)]; } },
  // (57.9) a modelled kind's shape kept: the whole operator, as an operator sound of your own (OPERATOR SOUNDS lists it,
  // under USER, for operators of its kind); its radar's dotted outline is it from now
  { id: 'op.keep', args: { k: 'int' }, copyKeys: 'lswt', icon: 'save', when: (c, a) => { const o = opOf(c, a.k); return !!o && !!M.KINDS[o.type || '']; },
    needs: c => { const k = U.op | 0, o = opOf(c, k); return o && M.KINDS[o.type || ''] ? null : ['op.kind', { k, type: 'PIANO' }]; },

    prompt: { title: S88L10n.t('ui-sound-keep-this-shape-title'), text: S88L10n.t('ui-sound-a-name-for-this-operator-sound-text'), value: (c, a) => ((opOf(c, a.k) || {}).type || 'SHAPE') + ' MINE', max: 14 }, gen: (c, r) => ({ k: rnd(r, 4), value: 'MINE ' + rnd(r, 99) }),
    run: (c, a) => { const o = O.clone(opOf(c, a.k)), name = String(a.value || '').toUpperCase().slice(0, 14); delete o.mangles; if (!name) return [];
      return L.saveUser('ops', name, { name, cat: 'USER', op: o }).then(() => { A.opFromSet(a.k, name); Host.say(S88L10n.t('ui-sound-kept-name-as-an-operator-sound-notice', { name: String(name) })); return null; }); } },
  { id: 'op.copy', args: { k: 'int' }, copyKeys: 'lt', icon: 'dup', when: (c, a) => !!opOf(c, a.k), gen: kArgs, run: (c, a) => { Host.say(S88L10n.t('ui-sound-copied-value-to-value2-notice', { value: String(OPN[a.k]), value2: String(OPN[(a.k + 1) % 4]) })); return [O.set(PP(c).concat('ops', (a.k + 1) % 4), O.clone(opOf(c, a.k)))]; } },
  // CHORUS (spec 57.1): the unison tuned by a frequency ratio, not DETUNE's cents; on, it doubles a single voice
  { id: 'op.chorus', args: { k: 'int' }, copyKeys: 'lLwt', noIcon: 'a field', when: (c, a) => unisonOk(opOf(c, a.k)),

    // (Paul, 2026-12-12: "starts at 0; should start at 1". OFF is stored 0 and shown at x1.000, so the first step up is
    // x1.001, a ratio that thickens; anything at x1.000 or below is OFF)
    value: { path: (c, a) => PP(c).concat('ops', a.k, 'chorus'), min: () => 0, max: () => 8, def: () => 0, step: 0.001,
      show: (/** @type {number} */ v) => v > 1 ? v : 1, unshow: (/** @type {number} */ v) => v > 1.0005 ? Math.round(v * 1000) / 1000 : 0,
      fmt: (/** @type {number} */ v) => v > 1 ? 'x' + (+v).toFixed(3) : 'OFF' },
    gen: (c, r) => ({ k: rnd(r, 4), value: [0, 1.005, 2.01, 3.17][rnd(r, 4)] }) },
  { id: 'op.value', args: { k: 'int', key: 'str' }, copyKeys: 'l', noIcon: 'a field', when: (c, a) => !!opOf(c, a.k) && !!OPF[a.key], tip: (c, a) => f(OPF, a.key)[5],
    value: { path: (c, a) => PP(c).concat('ops', a.k, a.key), min: (c, a) => f(OPF, a.key)[1], max: (c, a) => f(OPF, a.key)[2], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => f(OPF, a.key)[3],
      // ADD on RESYNTH (Paul, 2026-12-12: "doesn't sound different than the normal additive"): RESYNTH plays the drawn
      // partials until MORPH moves it to the found ones, and finds nothing without a sample. Chosen, it starts at the
      // found partials of a sample with plenty in it, so it sounds as what it is at once
      also: (c, a, v) => { const o = opOf(c, a.k);
        // (docs/CUBE.md) on the one oscillator a script's `wave` and `pw` are where it stands: the shape on X, the width on Y
        if (o && o.type === 'TABLE' && M.GEN[o.table] && a.key === 'wave') { const at = PP(c).concat('ops', a.k), b = [0, 1, 2, 3].indexOf(v), cb = [4, 5, 11, 12].indexOf(v), pd = o.table === 'PD';
          return pd ? [O.set(at.concat('pos'), M.genPos('PD', Math.max(0, Math.min(7, v))))] : b >= 0 ? [O.set(at.concat('table'), 'BASICS'), O.set(at.concat('pos'), M.genPos('BASICS', b))] : cb >= 0 ? [O.set(at.concat('table'), 'COMBINED'), O.set(at.concat('pos'), M.genPos('COMBINED', cb))] : []; }
        if (o && o.type === 'TABLE' && M.GEN[o.table] && a.key === 'pw') return [O.set(PP(c).concat('ops', a.k, 'posY'), Math.max(0, Math.min(127, Math.round(64 + (v - 50) / 0.75))))];
        if (o && o.type === 'NET' && a.key === 'wave' && o.net) return [O.set(PP(c).concat('ops', a.k, 'net'), undefined)]; // (NET: the same)
        if (o && o.type === 'BUILT' && a.key === 'wave' && o.inst) return [O.set(PP(c).concat('ops', a.k, 'inst'), undefined)]; // (BUILT: a shipped instrument picked, the user's own let go)
        if (a.key !== 'wave' || !o || o.type !== 'ADD' || v !== 1) return [];
        const at = PP(c).concat('ops', a.k), more = []; if ((o.posZ || 0) < 50) more.push(O.set(at.concat('posZ'), 100));
        if (!hasSample(o)) { const g = D.sampleGroups().find(x => x.group === 'CHOIR AAH') || D.sampleGroups().find(x => !x.user && x.cat !== 'DRUM'); if (g) more.push(O.set(at.concat('sample'), D.sampleValue(g))); }
        return more; } },
    gen: (c, r) => { const keys = Object.keys(OPF), key = keys[rnd(r, keys.length)], [, lo, hi] = OPF[key]; return { k: rnd(r, 4), key, value: lo + rnd(r, hi - lo + 1) }; } },
  { id: 'env.value', args: { k: 'int', key: 'str', where: 'str' }, copyKeys: 'l', noIcon: 'a field', when: (c, a) => !!ENVF[a.key] && (a.where === 'menv' || (a.where === 'morph' ? morphMode(opOf(c, a.k)) === 1 && !!opOf(c, a.k).morph.env : !!opOf(c, a.k))),
    tip: (c, a) => S88L10n.t('command-env-value-tip', { value: (a.where === 'morph') ? 'yes' : 'no', value2: String(f(ENVF, a.key)[5]) }),
    value: { path: (c, a) => a.where === 'menv' ? PP(c).concat('menv', a.key) : a.where === 'morph' ? PP(c).concat('ops', a.k, 'morph', 'env', a.key) : PP(c).concat('ops', a.k, 'env', a.key), min: (c, a) => f(ENVF, a.key)[1], max: (c, a) => f(ENVF, a.key)[2], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => f(ENVF, a.key)[3] },
    gen: (c, r) => { const key = 'adsr'[rnd(r, 4)], [, lo, hi] = ENVF[key], w = r(); return { where: w < 0.3 ? 'menv' : w < 0.45 ? 'morph' : 'op', k: rnd(r, 4), key, value: lo + rnd(r, Math.min(3000, hi - lo + 1)) }; } },
  { id: 'op.morphDepth', needs: morphEnvNeeds, args: { k: 'int', value: 'int' }, copyKeys: 'lst', noIcon: 'a field', when: (c, a) => morphMode(opOf(c, a.k)) === 1,
    value: { path: (c, a) => PP(c).concat('ops', a.k, 'morph', 'depth'), min: () => -100, max: () => 100, def: () => 100 },
    gen: (c, r) => ({ k: rnd(r, 4), value: rnd(r, 201) - 100 }) },
  { id: 'op.morphAxis', needs: morphEnvNeeds, args: { k: 'int', value: 'int' }, copyKeys: 'lst', noIcon: 'a choice', when: (c, a) => morphMode(opOf(c, a.k)) === 1 && a.value >= 0 && a.value < 3,
    get: (c, a) => morphEnvOf(opOf(c, a.k)).axis, gen: (c, r) => ({ k: rnd(r, 4), value: rnd(r, 3) }),
    run: (c, a) => morphEnvOf(opOf(c, a.k)).axis === a.value ? [] : [O.set(PP(c).concat('ops', a.k, 'morph', 'axis'), AXES[a.value])] },
  { id: 'machine.dac', args: {}, copyKeys: 'lLt', noIcon: 'a choice', when: c => !!c.s, needs: () => ['go.sound', {}],

    value: { path: c => c.s.machine ? ['machine', 'dac'] : ['machine'], map: (v, c) => c.s.machine ? v : { dac: v }, show: v => Math.max(0, D.DAC_MODES.indexOf(v || 'CLEAN')), unshow: i => D.DAC_MODES[i] || 'CLEAN', choices: () => D.DAC_MODES },
    gen: (c, r) => ({ value: D.DAC_MODES[rnd(r, 3)] }) },
  { id: 'track.dac', args: {}, copyKeys: 'ls', noIcon: 'a choice', requires: ['track'], needs: () => ['go.sound', {}],
    tip: c => S88L10n.t('command-track-dac-tip', { value: String((((c.s || {}).machine || {}).dac || 'CLEAN')) }),
    value: { path: c => ['tracks', c.t, 'dac'], show: v => Math.max(0, ['SONG'].concat(D.DAC_MODES).indexOf(v || 'SONG')), unshow: i => ['SONG'].concat(D.DAC_MODES)[i] || 'SONG', choices: () => ['SONG'].concat(D.DAC_MODES) },
    gen: (c, r) => ({ value: ['SONG'].concat(D.DAC_MODES)[rnd(r, 4)] }) },
  { id: 'track.tuning', args: { value: 'int' }, copyKeys: 'ls', noIcon: 'a choice', requires: ['track', '!drum'], whyNot: c => c.drum ? S88L10n.t('command-track-tuning-why-1') : S88L10n.t('command-track-tuning-why-2'), tip: c => S88L10n.t('command-track-tuning-tip', { value: String(((c.s.tuning || {}).name || 'EQUAL')) }),
    opts: c => A.tuningOpts(c.tr.tuning, { label: S88L10n.t('ui-sound-song-value-label', { value: String(((c.s.tuning || {}).name || (M.mts ? 'MTS-ESP' : 'EQUAL'))) }), tip: S88L10n.t('ui-sound-the-song-s-tuning-on-chords-tip') }), // (it knows its choices: any surface lists them)
    get: c => c.tr.tuning ? A.tuningAt(c.tr.tuning) : 0, gen: (c, r) => ({ value: rnd(r, D.TUNINGS.length) }), // (0 SONG, then the built-ins after EQUAL, then an imported one)
    run: (c, a) => { if (a.value >= D.TUNINGS.length) return []; const t = a.value === 0 ? null : JSON.parse(JSON.stringify(D.TUNINGS[a.value].t));
      Host.say(c.tr.name + (t ? ' is in ' + t.name : ' follows the song\'s tuning')); return [O.set(['tracks', c.t, 'tuning'], t)]; } },
  { id: 'patch.value', args: { key: 'str' }, copyKeys: 'l', art: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => D.settingArt(a.key, +((patchOf(c) || /** @type {any} */ ({}))[a.key] ?? (PF[a.key] || [])[3] ?? 0)), short: (c, a) => !PF[a.key] ? S88L10n.t('command-patch-value-short') : a.key === 'fshape' ? (D.filterShape((patchOf(c) || {}).filter || 0) || S88L10n.t('command-patch-value-short-2')) : a.key === 'fshape2' ? (D.filterShape((patchOf(c) || {}).filter2 || 0) || S88L10n.t('command-patch-value-short-3')) : PF[a.key][0], noIcon: 'a field', when: (c, a) => !!PF[a.key], tip: (c, a) => f(PF, a.key)[5],
    // (a setting that is one of a few knows its choices, and each how it reads: any surface can draw it, docs/HIG.md 1)
    value: { choices: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => PF_CHOICES[a.key] ? PF_CHOICES[a.key]() : undefined, fmtOf: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => f(PF, a.key)[4] || undefined,
      path: (c, a) => PP(c).concat(a.key), min: (c, a) => f(PF, a.key)[1], max: (c, a) => f(PF, a.key)[2], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => f(PF, a.key)[3] },
    gen: (c, r) => { const keys = Object.keys(PF), key = keys[rnd(r, keys.length)], [, lo, hi] = PF[key]; return { key, value: lo + rnd(r, Math.min(1000, hi - lo + 1)) }; } },
  // the type of a sound's filter, or of its second (which: 2). A type starts where it is heard: SHAPE is another thing in each, so it
  // goes where the type wants it. A filter that was off, or a cutoff so high that only a low-pass passes anything, gets a cutoff, and a
  // comb or a flange, which is little without RESONANCE, gets some
  { id: 'filter.type', args: { value: 'int', which: 'int?', cut: 'num?', res: 'num?', shape: 'num?' }, copyKeys: 'lsw', noIcon: 'a choice', writes: ['tracks'],
    when: (c, a) => !!patchOf(c) && c.tr.mode !== 4 && (a.value == null || (a.value >= 0 && a.value < D.FILTERS.length)) && (a.which == null || a.which === 1 || a.which === 2),

    tip: (c, a) => a.value > 0 ? D.FILTER_LIB[a.value][4] : a.which === 2 ? S88L10n.t('command-filter-type-tip') : S88L10n.t('command-filter-type-tip-2'),
    opts: () => D.filterOpts(), get: (c, a) => typeNow(c, a.which), gen: (c, r) => ({ value: rnd(r, D.FILTERS.length), which: 1 + rnd(r, 2) }),
    run: (c, a) => { const two = a.which === 2 ? '2' : '', P = PP(c), was = typeNow(c, a.which), start = D.filterStart(a.value), now = /** @type {any} */ (patchOf(c));
      if (was === a.value) return [];
      const cut = now['cut' + two] ?? (two ? 127 : 110), lost = !was || (cut > 100 && D.filterFamily(a.value) !== 'low'), ops = [O.set(P.concat('filter' + two), a.value)];
      if (!a.value) return ops;
      ops.push(O.set(P.concat('fshape' + two), clamp(a.shape ?? start.shape, 0, 127)));
      if (a.cut != null || lost) ops.push(O.set(P.concat('cut' + two), clamp(a.cut ?? start.cut, 0, 127)));
      if (a.res != null || (now['res' + two] ?? 0) < start.res / 3) ops.push(O.set(P.concat('res' + two), clamp(a.res ?? start.res, 0, 127)));
      return ops; } },
  { id: 'op.morph', args: { k: 'int' }, copyKeys: 'lt', icon: 'bullseye', when: (c, a) => !!opOf(c, a.k) && opOf(c, a.k).type === 'TABLE', on: (c, a) => morphMode(opOf(c, a.k)) === 2, gen: kArgs,
    run: (c, a) => { const op = opOf(c, a.k), m = Object.assign(D.newMorph(), op.morph || {}), was = morphMode(op) === 2; m.on = was ? 0 : 1; if (!was) m.mode = 'AUTO'; return [O.set(PP(c).concat('ops', a.k, 'morph'), m)]; } },
  { id: 'op.table', args: { k: 'int', value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: (c, a) => !!opOf(c, a.k) && (opOf(c, a.k).type === 'TABLE' || opOf(c, a.k).type === 'VECTOR'), needs: needTable, gen: (c, r) => { const s = D.tableSets(M.song); return { k: rnd(r, 4), value: rnd(r, s.length) }; },
    run: (c, a) => { const s = D.tableSets(M.song)[a.value]; return s && opOf(c, a.k).table !== s.name ? [O.set(PP(c).concat('ops', a.k, 'table'), s.name)] : []; } },
  // a rack (or any voice design) played LIVE is an instrument like any other (Paul, 2026-12-12: "The rack synths should
  // be instruments like any?"): its knobs on the operator's card, and the rack itself a click away
  { id: 'op.rack', args: { k: 'int' }, copyKeys: 'lw', icon: 'T_BUILT', when: (c, a) => !!liveDesign(c, a.k),
    tip: (c, a) => { const d = liveDesign(c, a.k); return S88L10n.t('command-op-rack-tip', { value: String(d ? d.name : S88L10n.t('ui-sound-its-design-tip')) }); },
    gen: (c, r) => { const k = [0, 1, 2, 3].find(q => !!liveDesign(c, q)); return k != null ? { k } : null; },
    run: (c, a) => { const o = opOf(c, a.k), t = (c.s.tables || []).find(x => x && x.name === o.table); if (!t) return;
      U.design.tool = 5; U.design.prog = Number(t.design) | 0; U.design.sel = ''; U.design.view = 1; Host.go('design'); } },
  { id: 'op.rackKnob', args: { k: 'int', n: 'int', value: 'int' }, label: (c, a) => { const d = liveDesign(c, a.k); return ((d && d.knobs) || [])[clamp(a.n | 0, 1, 3)] || S88L10n.t('command-op-rack-knob-label'); }, noIcon: 'a number',
    when: (c, a) => !!liveDesign(c, a.k) && a.n >= 1 && a.n <= 3, copyKeys: 'w',
    tip: (c, a) => { const d = liveDesign(c, a.k); return S88L10n.t('command-op-rack-knob-tip', { value: String(((a.n | 0) + 1)), value2: String(d ? d.name : S88L10n.t('ui-sound-its-design-tip')) }); }, range: { min: 0, max: 100 },
    get: (c, a) => ((liveDesign(c, a.k) || {}).defaults || [0, 50, 50, 50])[clamp(a.n | 0, 1, 3)] | 0,
    gen: (c, r) => { const k = [0, 1, 2, 3].find(q => !!liveDesign(c, q)); return k != null ? { k, n: 1 + rnd(r, 3), value: rnd(r, 101) } : null; },
    run: (c, a) => { const o = opOf(c, a.k), t = (c.s.tables || []).find(x => x && x.name === o.table), d = liveDesign(c, a.k); if (!t || !d) return [];
      const v = (d.defaults || [0, 50, 50, 50]).slice(0, 4); while (v.length < 4) v.push(50); v[clamp(a.n | 0, 1, 3)] = clamp(Math.round(+a.value || 0), 0, 100);
      const i = Number(t.design) | 0;
      const ops = [O.set(['micro', i, 'defaults'], v)];
      if (d.graph) ops.push(O.set(['micro', i, 'graph', 'defaults'], v.slice()));
      return ops; } },
  { id: 'op.live', args: { k: 'int' }, copyKeys: 'l', icon: 'play', when: (c, a) => !!liveDesign(c, a.k), on: (c, a) => !!(opOf(c, a.k) || {}).live,
    whyNot: (c, a) => { const o = opOf(c, a.k); return !o || o.type !== 'TABLE' ? S88L10n.t('command-op-live-why-1') : S88L10n.t('command-op-live-why-2', { MAXLIVE: String(window.S88Micro.MAXLIVE) }); },
    tip: (c, a) => { const d = liveDesign(c, a.k); return (opOf(c, a.k) || {}).live ? S88L10n.t('command-op-live-tip') : S88L10n.t('command-op-live-tip-2', { value: String(d ? ': ' + (d.cost || 0) + ' cycles a sample, a voice' : '') }); },
    gen: (c, r) => { const k = [0, 1, 2, 3].find(q => !!liveDesign(c, q)); return { k: k != null ? k : rnd(r, 4) }; },
    // (the walk's way in: VOICE DESIGN, a new voice, USE: printed onto the operator shown)
    needs: c => { if ([0, 1, 2, 3].some(q => !!liveDesign(c, q))) return null; const p = A.designProg(c.s);
      return A.designTool() !== 'VOICE' ? ['design.tool', { value: 5 }] : p && !p.error ? ['design.use', {}] : ['design.new', {}]; },
    run: (c, a) => [O.set(PP(c).concat('ops', a.k, 'live'), (opOf(c, a.k) || {}).live ? 0 : 1)] },
  { id: 'op.partial', args: { h: 'int', k: 'int', value: 'int' }, copyKeys: 'lt', noIcon: 'drawn', when: (c, a) => { const o = opOf(c, a.k); return !!o && ((o.type === 'OSC' && o.wave === M.W.ADDITIVE) || M.kindFields(o).some(q => q[0] === 'partials')) && a.h >= 0 && a.h < 16; },

    gen: (c, r) => ({ k: U.op, h: rnd(r, 16), value: rnd(r, 101) }), needs: c => { const k = U.op | 0, o = opOf(c, k); return o && o.type !== 'OSC' ? ['op.kind', { k, type: 'OSC' }] : ['op.value', { k, key: 'wave', value: M.W.ADDITIVE }]; },
    run: (c, a) => { const o = opOf(c, a.k), ps = (Array.isArray(o.partials) ? o.partials.slice(0, 16) : [100]); while (ps.length < 16) ps.push(0);
      const v = clamp(Math.round(a.value), 0, 100); if (ps[a.h] === v) return []; ps[a.h] = v; return [O.set(PP(c).concat('ops', a.k, 'partials'), ps)]; } },
  { id: 'op.slice', args: { k: 'int', value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: (c, a) => { const op = opOf(c, a.k); return !!op && op.type === 'SAMPLE' && (op.slices || []).length > 0 && (a.value == null || (a.value >= 0 && a.value < A.sliceOpts(op).length)); },
    // (once the track's sound has a chopped SAMPLE, what it needs is SOUND itself: TO KEYS again would go round for ever)
    needs: c => ((patchOf(c) || {}).ops || []).some(o => o && o.type === 'SAMPLE' && (o.slices || []).length) ? ['go.sound', {}] : C.when('sample.toKeys', {}) ? ['sample.toKeys', {}] : ['sample.chop', { how: '8 PARTS' }], get: (c, a) => opOf(c, a.k) ? sliceIndex(opOf(c, a.k)) : 0,
    gen: (c, r) => { const k = ((patchOf(c) || { ops: [] }).ops || []).findIndex(o => o && (o.slices || []).length); return { k: k >= 0 ? k : rnd(r, 4), value: rnd(r, 3) }; }, run: (c, a) => { const v = a.value === 0 ? -1 : a.value === 1 ? -2 : a.value - 2; return opOf(c, a.k).slice === v ? [] : [O.set(PP(c).concat('ops', a.k, 'slice'), v)]; } },
  { id: 'op.sample', args: { group: 'str', k: 'int' }, label: (c, a) => a.group || S88L10n.t('command-op-sample-label'), icon: 'oSAMPLE', when: (c, a) => !!opOf(c, a.k) && !!D.sampleGroups().find(g => g.group === a.group), tip: (c, a) => { const g = D.sampleGroups().find(x => x.group === a.group); return g ? S88L10n.t('command-op-sample-tip', { group: String(g.group), value: String(D.keyRange(g).toLowerCase()) }) : ''; },
    gen: (c, r) => { const gs = D.sampleGroups(); return gs.length ? { k: rnd(r, 4), group: gs[rnd(r, gs.length)].group } : null; },
    run: (c, a) => { const g = /** @type {SampleGroup} */ (D.sampleGroups().find(x => x.group === a.group)), v = D.sampleValue(g), o = opOf(c, a.k); if (o.sample === v && !(A.isResynth(o) && !o.rs)) return []; // (the same again on a RESYNTH with nothing kept: analysed)
      const ops = o.sample === v ? [] : [O.set(PP(c).concat('ops', a.k, 'sample'), v)];
      return A.isResynth(opOf(c, a.k)) ? rsOps(c, a.k, a.group).then(more => ops.concat(more)) : ops; } }, // (57.8: ADD on RESYNTH analyses the sample it is given, and keeps it)
  // ADD RESYNTH kept (spec 57.8): the sample analysed once by the engine and kept in the operator (`rs`), played from there
  { id: 'op.resynth', args: { k: 'int' }, copyKeys: 'l', icon: 'T_ADD', when: (c, a) => A.isResynth(opOf(c, a.k)) && hasSample(opOf(c, a.k)),
    whyNot: (c, a) => A.isResynth(opOf(c, a.k)) ? S88L10n.t('command-op-resynth-why-1') : S88L10n.t('command-op-resynth-why-2'),
    tip: (c, a) => ((opOf(c, a.k) || {}).rs ? S88L10n.t('command-op-resynth-tip') : S88L10n.t('command-op-resynth-tip-2')),
    gen: (c, r) => ({ k: rnd(r, 4) }), needs: c => { const k = U.op | 0, o = opOf(c, k), gs = D.sampleGroups();
      return !o || o.type !== 'ADD' ? ['op.kind', { k, type: 'ADD' }] : (o.wave | 0) !== 1 ? ['op.value', { k, key: 'wave', value: 1 }] : !hasSample(o) && gs.length ? ['op.sample', { k, group: gs[0].group }] : null; },
    run: (c, a) => rsOps(c, a.k, D.sampleLabel(opOf(c, a.k))) },
  { id: 'op.rsPartial', args: { h: 'int', k: 'int', value: 'int' }, copyKeys: 'lw', noIcon: 'drawn', when: (c, a) => A.isResynth(opOf(c, a.k)) && !!opOf(c, a.k).rs && a.h >= 0 && a.h <= 16,

    tip: (c, a) => a.h === 16 ? S88L10n.t('command-op-rs-partial-tip') : S88L10n.t('command-op-rs-partial-tip-2'),
    gen: (c, r) => ({ k: U.op, h: rnd(r, 17), value: rnd(r, 101) }), needs: c => { const r = C.get('op.resynth'); return C.when('op.resynth', { k: U.op | 0 }) ? ['op.resynth', { k: U.op | 0 }] : r && r.needs ? r.needs(c) : null; }, // (ANALYSE, or what ANALYSE wants first)
    run: (c, a) => { const rs = /** @type {Resynth} */ (opOf(c, a.k).rs), v = clamp(Math.round(a.value), 0, 100), at = PP(c).concat('ops', a.k, 'rs');
      if (a.h === 16) return rs.n === v ? [] : [O.set(at.concat('n'), v)];
      const was = A.rsPeak(rs, a.h); if (Math.abs(was - v) < 0.05) return [];
      const fr = rs.a.map(f => { const x = f.slice(); while (x.length < 16) x.push(0); x[a.h] = was > 0 ? Math.min(100, Math.round(x[a.h] * v / was * 10) / 10) : v; return x; });
      return [O.set(at.concat('a'), fr)]; } },
]);
// (57.8) an ADD operator on RESYNTH; a kept partial's level at its loudest
A.isResynth = (/** @type {Operator | null | undefined} */ o) => !!o && o.type === 'ADD' && (o.wave | 0) === 1;
A.rsPeak = (/** @type {Resynth} */ rs, /** @type {number} */ h) => rs.a.reduce((m, f) => Math.max(m, f[h] || 0), 0);
// the sample analysed by the engine (M.resynthOf), set into the operator; nothing when the engine has no such sample
// (an operator with a sample to analyse: one named, not NONE nor the empty name a new ADD operator has)
const hasSample = (/** @type {Partial<Operator> | null | undefined} */ o) => { const l = D.sampleLabel(o); return !!l && l !== 'NONE'; };
const rsOps = async (/** @type {CommandCtx} */ c, /** @type {number} */ k, /** @type {string} */ group) => {
  const rs = M.resynthOf ? await M.resynthOf(group) : null;
  if (!rs || !Array.isArray(rs.a) || !rs.a.length) { Host.say(S88L10n.t('ui-sound-no-partials-found-in-group-notice', { group: String(group) })); return []; }
  Host.say(S88L10n.t('ui-sound-group-length-moments-of-sixteen-partials-notice', { group: String(group), length: String(rs.a.length) }));
  return [O.set(PP(c).concat('ops', k, 'rs'), rs)];
};
A.soundLo = { OPF, ENVF, PF, OPN };
})();
