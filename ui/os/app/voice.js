// STELLATE 88 core: VOICE, the singing and speaking voice (docs/STELLATE88.md 21) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const clamp = Host.clamp;
const A = window.S88App;
const L = window.S88L;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const PP = (/** @type {CommandCtx} */ c) => c.drum ? ['tracks', c.t, 'kit', Math.min(U.pad, (c.tr.kit || []).length - 1)] : ['tracks', c.t, 'patch'];
const pt = (/** @type {CommandCtx} */ c) => /** @type {Patch | undefined} */ (O.get(c.s, PP(c)));
// the VOICE operator the page edits (each VOICE operator is a section of its own, spec 21): the one a command names (K),
// else the one expanded on SOUND, else the operator chosen if it is a VOICE, else the first
/** a NEURON operator whose core is the singer takes the same settings, where a command names it @param {any} o */
const sings = o => !!o && o.type === 'BUILT' && !!o.inst && (o.inst.parts || []).some((/** @type {any} */ q) => q && q.kind === 'ddsp' && (q.set || q.params || {}).coreA === 7);
const vop = (/** @type {CommandCtx} */ c, a = /** @type {CommandArgs | undefined} */ (undefined)) => { const p = pt(c); if (!p) return -1; const isV = (/** @type {any} */ k) => k != null && k >= 0 && p.ops[k | 0] && p.ops[k | 0].type === 'VOICE';
  if (a && (isV(a.k) || sings(p.ops[a.k | 0]))) return a.k | 0; if (!c.drum) { const w = A.voiceWideOp ? A.voiceWideOp(p) : -1; if (w >= 0) return w; if (isV(U.op)) return U.op | 0; } return p.ops.findIndex(o => o.type === 'VOICE'); };
/** the VOICE operator the pages show (the shown track's sound): its index, -1 none */
A.voiceK = () => vop(C.ctx());
const vo = (/** @type {CommandCtx} */ c, a = /** @type {CommandArgs | undefined} */ (undefined)) => { const p = pt(c), k = vop(c, a); return p && k >= 0 ? p.ops[k] : null; };
// the VOICE operator, where the command's when says there is one
const voi = (/** @type {CommandCtx} */ c) => /** @type {Operator} */ (vo(c));
const opPath = (/** @type {CommandCtx} */ c, a = /** @type {CommandArgs | undefined} */ (undefined)) => PP(c).concat('ops', Math.max(0, vop(c, a)));
/** @param {string} key @param {Partial<NonNullable<CommandSpec['value']>>} [extra] */
const opV = (key, extra) => Object.assign({ path: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => opPath(c, a).concat(key) }, extra);
/** @param {string} key @param {Partial<NonNullable<CommandSpec['value']>>} [extra] */
const sp = (key, extra) => Object.assign({ path: (/** @type {CommandCtx} */ c) => PP(c).concat('speech', key) }, extra);
const hasV = (/** @type {CommandCtx} */ c, a = /** @type {CommandArgs | undefined} */ (undefined)) => vop(c, a) >= 0;
/** an AUDIO track with no clips plays its voice again: singers want notes @param {CommandCtx} c @returns {Op[]} */
const awake = c => c.tr && c.tr.mode === 4 && !(c.tr.clips || []).length ? [O.set(['tracks', c.t, 'mode'], 0)] : [];
// a command that needs a singer: an operator made a VOICE first (the first empty one), as SOUND does it
// (then, on the big screen, its card expanded: the controls are there)
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} */
const needsV = c => { const p = pt(c); if (!p) return null; if (hasV(c)) return null; const k = p.ops.findIndex(o => (o.type || 'OFF') === 'OFF'); return ['op.kind', { k: k >= 0 ? k : 0, type: 'VOICE' }]; };
const SHOWS = ['THE VOWEL SQUARE', 'THE THROAT', 'THE CUBE'], SHOW_SHORT = ['SQUARE', 'THROAT', 'CUBE'];
const ENGINES = ['RESON', 'TUBE', 'FOF', 'CUBE', 'VOX-ML', 'SUNG', 'SINGER'], CHOIR_ENGINES = ENGINES.slice(0, 6), GLOTTIS = ['PULSE', 'WAVE'];
// STYLE (docs/VOICE-POP.md): how the singer sings. Speech.cpp's STYLES, in its order
const STYLES = ['CLASSICAL', 'POP', 'INTIMATE', 'BELT', 'SOUL', 'ROCK', 'TUNED', 'COUNTRY', 'FLAT', 'SPOKEN'];
// as whom she phrases: the way of the genre the song was written in, or as folk singers do
const herStyle = (/** @type {CommandCtx} */ c) => { const B = /** @type {any} */ (M.band), cast = /** @type {any} */ ((c.s && c.s.band) || {}).cast; return B && B.phrasingOf ? B.phrasingOf(cast && cast.voice) : 1; };
// SINGER is one woman or one man, as VOICE says: chosen, they start as they were recorded, whatever the singer before was set to
/** @param {CommandCtx} c @param {CommandArgs} a @returns {Op[]} */
const asSinger = (c, a) => [O.set(opPath(c, a).concat('phraseAs'), herStyle(c))].concat(Object.entries(M.singerRest(M.singsLow(vo(c, a) || {}))).filter(([k]) => k !== 'engine' && k !== 'voiceType').map(([k, x]) => O.set(opPath(c, a).concat(k), x)), [O.set(PP(c).concat('speech', 'vib'), 0)]);
const typeLen = (/** @type {Partial<Operator> | null | undefined} */ o) => M.VOICE_LEN[o && o.voiceType != null ? o.voiceType : 1];
const cm = (/** @type {number} */ v) => (+v).toFixed(1), hz = (/** @type {number} */ v) => (+v).toFixed(1) + 'Hz', dec2 = (/** @type {number} */ v) => (+v).toFixed(2);
// the singer's and the choir's numbers: id, key, label, short, tip, fmt, step
/** @type {[string, string, string, string, string, ((v: number) => string)?, number?][]} */
const NUMS = [
  ['voice.len', 'len', S88L10n.t('ui-voice-tract-length-label'), S88L10n.t('ui-voice-length-short'), S88L10n.t('ui-voice-how-long-the-throat-is-in-tip'), cm, 0.1],
  ['voice.rd', 'rd', S88L10n.t('ui-voice-rd-label'), S88L10n.t('ui-voice-rd-short'), S88L10n.t('ui-voice-the-glottis-pressed-at-0-3-tip'), dec2, 0.05],
  ['voice.effort', 'effort', S88L10n.t('ui-voice-effort-label'), S88L10n.t('ui-voice-effort-short'), S88L10n.t('ui-voice-how-hard-they-sing-loud-rings-tip')],
  ['voice.ring', 'singRing', S88L10n.t('ui-voice-ring-label'), S88L10n.t('ui-voice-ring-short'), S88L10n.t('ui-voice-the-bright-ring-of-a-trained-tip')],
  ['voice.open', 'open', S88L10n.t('ui-voice-open-label'), S88L10n.t('ui-voice-open-short'), S88L10n.t('ui-voice-how-wide-the-jaw-opens-tip'), C.fmt.signed],
  ['voice.tongue', 'tongue', S88L10n.t('ui-voice-tongue-label'), S88L10n.t('ui-voice-tongue-short'), S88L10n.t('ui-voice-the-tongue-forward-or-back-tip'), C.fmt.signed],
  ['voice.nasal', 'nasal', S88L10n.t('ui-voice-nasal-label'), S88L10n.t('ui-voice-nasal-short'), S88L10n.t('ui-voice-how-much-of-the-voice-goes-tip')],
  ['voice.growl', 'growl', S88L10n.t('ui-voice-growl-label'), S88L10n.t('ui-voice-growl-short'), S88L10n.t('ui-voice-a-rough-growl-an-octave-down-tip')],
  ['voice.fry', 'fry', S88L10n.t('ui-voice-fry-label'), S88L10n.t('ui-voice-fry-short'), S88L10n.t('ui-voice-the-slow-creak-of-the-lowest-tip')],
  ['voice.coarse', 'singCoarse', S88L10n.t('ui-voice-coarse-label'), S88L10n.t('ui-voice-coarse-short'), S88L10n.t('ui-voice-transposes-the-singers-in-semitones-tip'), C.fmt.signed],
  ['voice.fine', 'singFine', S88L10n.t('ui-voice-fine-label'), S88L10n.t('ui-voice-fine-short'), S88L10n.t('ui-voice-tunes-the-singers-in-cents-tip'), C.fmt.signed],
  ['voice.vibRate', 'vibRate', S88L10n.t('ui-voice-vib-rate-label'), S88L10n.t('ui-voice-v-rate-short'), S88L10n.t('ui-voice-how-fast-the-vibrato-swings-tip'), hz, 0.1],
  ['voice.vibDelay', 'vibDelay', S88L10n.t('ui-voice-vib-delay-label'), S88L10n.t('ui-voice-v-delay-short'), S88L10n.t('ui-voice-how-long-a-note-takes-to-tip'), C.fmt.ms, 10],
  ['voice.vibReg', 'vibReg', S88L10n.t('ui-voice-vib-even-label'), S88L10n.t('ui-voice-v-even-short'), S88L10n.t('ui-voice-how-steady-the-vibrato-is-lower-tip')],
  ['voice.scoop', 'scoop', S88L10n.t('ui-voice-scoop-label'), S88L10n.t('ui-voice-scoop-short'), S88L10n.t('ui-voice-each-note-starts-a-little-off-tip')],
  ['voice.overshoot', 'overshoot', S88L10n.t('ui-voice-overshoot-label'), S88L10n.t('ui-voice-overshoot-short'), S88L10n.t('ui-voice-how-far-the-pitch-passes-a-tip')],
  ['voice.legato', 'legato', S88L10n.t('ui-voice-legato-label'), S88L10n.t('ui-voice-legato-short'), S88L10n.t('ui-voice-how-slowly-the-pitch-moves-from-tip')],
  ['voice.diction', 'diction', S88L10n.t('ui-voice-diction-label'), S88L10n.t('ui-voice-diction-short'), S88L10n.t('ui-voice-how-crisp-the-consonants-are-tip')],
  ['voice.whistle', 'whistle', S88L10n.t('ui-voice-whistle-label'), S88L10n.t('ui-voice-whistle-short'), S88L10n.t('ui-voice-overtone-singing-a-whistle-on-one-tip')],
  ['voice.wharm', 'wharm', S88L10n.t('ui-voice-harmonic-label'), S88L10n.t('ui-voice-harm-short'), S88L10n.t('ui-voice-which-harmonic-the-whistle-sings-tip')],
  ['voice.shape', 'shape', S88L10n.t('ui-voice-shape-label'), S88L10n.t('ui-voice-shape-short'), S88L10n.t('ui-voice-effort-jaw-and-vibrato-in-one-tip')],
  ['voice.pull', 'vsq', S88L10n.t('ui-voice-pull-label'), S88L10n.t('ui-voice-pull-short'), S88L10n.t('ui-voice-how-far-every-vowel-goes-to-tip')],
  ['voice.just', 'just', S88L10n.t('ui-voice-pure-label'), S88L10n.t('ui-voice-pure-short'), S88L10n.t('ui-voice-tunes-the-chord-pure-against-its-tip')],
  ['voice.scatter', 'scatter', S88L10n.t('ui-voice-scatter-label'), S88L10n.t('ui-voice-scatter-short'), S88L10n.t('ui-voice-how-far-apart-the-singers-come-tip')],
  ['voice.spread', 'spread', S88L10n.t('ui-voice-spread-label'), S88L10n.t('ui-voice-spread-short'), S88L10n.t('ui-voice-how-far-off-each-singer-starts-tip')],
  ['voice.blend', 'blend', S88L10n.t('ui-voice-blend-label'), S88L10n.t('ui-voice-blend-short'), S88L10n.t('ui-voice-how-alike-the-singers-sound-at-tip')],
  ['voice.stage', 'stage', S88L10n.t('ui-voice-stage-label'), S88L10n.t('ui-voice-stage-short'), S88L10n.t('ui-voice-how-wide-the-singers-stand-left-tip')],
  ['voice.phrasing', 'phrasing', S88L10n.t('ui-voice-phrasing-label'), S88L10n.t('ui-voice-phrasing-short'), S88L10n.t('ui-voice-how-much-singer-phrases-as-a-tip')],
  ['voice.inhale', 'inhale', S88L10n.t('ui-voice-breath-sync-label'), S88L10n.t('ui-voice-breathe-short'), S88L10n.t('ui-voice-the-singers-breathe-in-together-before-tip')],
  ['voice.wavePos', 'posZ', S88L10n.t('ui-voice-wave-pos-label'), S88L10n.t('ui-voice-pos-short'), S88L10n.t('ui-voice-where-in-the-wavetable-the-glottis-tip')],
];
const numDef = (/** @type {typeof NUMS[number]} */ [id, key, label, short, tip, fmt, step]) => ({ id, args: { value: 'num' }, label, short, noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip,
  value: opV(key, Object.assign({ fmt: fmt || ((/** @type {number} */ v) => String(Math.round(v))), step: step || 1 }, key === 'len' ? { show: (/** @type {number} */ v) => v || typeLen(A.patch().ops[A.voiceK()]), map: (/** @type {number | string} */ v) => clamp(+v, 13, 19) } : key === 'singCoarse' ? { min: -48, max: 48, map: (/** @type {number | string} */ v) => clamp(Math.round(+v), -48, 48) } : key === 'singFine' ? { min: -50, max: 50, map: (/** @type {number | string} */ v) => clamp(+v, -50, 50) } : {})),
  gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const n = O.get(c.s, ['tracks', c.t]) && C.range(id, {}), st = step || 1; return { value: n ? +(Math.round((n.min + rnd(r, 1000) / 1000 * (n.max - n.min)) / st) * st).toFixed(2) : 0 }; } });
// the vowel square's path: the operator's morph, as the cube's automorph keeps it (points 0..127 a side)
const morphPath = (/** @type {CommandCtx} */ c) => opPath(c).concat('morph');
// (a path is points: an operator's old morph of frames, from when it was a TABLE, is not one)
/** @param {{ stages?: { x?: number, y?: number }[] } | null | undefined} m @returns {m is VoicePath} */
const isPath = m => !!(m && m.stages && m.stages.every(st => st.x != null || st.y != null));
// the path, where the command's when says there is one
const pathOf = (/** @type {CommandCtx} */ c) => /** @type {VoicePath} */ (morphOf(c));
const morphOf = (/** @type {CommandCtx} */ c) => { const o = vo(c); return o && isPath(o.morph) && o.morph.stages.length ? o.morph : null; };
const SQ = { aim: false };
// a path's commands need a path: a point of it first (a voice first)
const needsPath = (/** @type {CommandCtx} */ c) => needsV(c) || (hasV(c) && !morphOf(c) ? ['voice.aimPoint', { x: 30, y: 100 }] : null);
const legArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const m = morphOf(c); return m && m.stages.length ? { k: rnd(r, m.stages.length) } : null; };
// ======================================================================= THE VOICE: a voice is its values (Voices you design)
// the factory voice a type number names, as the operator's own (a copy: its name, every value)
const factoryVoice = (/** @type {number} */ vt) => /** @type {VoiceValues} */ (Object.assign({}, M.VOICES[clamp(vt | 0, 0, M.VOICES.length - 1)]));
// the voice an operator sings with: its own, or its type's
const voiceOf = (/** @type {Partial<Operator> | null | undefined} */ o) => /** @type {VoiceValues} */ ((o && o.voice) || factoryVoice(o && o.voiceType != null ? o.voiceType : 1));
A.voiceOf = voiceOf;
const onOff = (/** @type {number} */ v) => v ? 'ON' : 'OFF', fix = (/** @type {number} */ d) => (/** @type {number} */ v) => (+v).toFixed(d), times = (/** @type {number} */ v) => 'x' + (+v).toFixed(2);
// key, label, tip, step, fmt
/** @type {[keyof VoiceValues, string, string, number, (v: number) => string][]} */
const VFIELDS = [
  ['len', S88L10n.t('ui-voice-tract-label'), S88L10n.t('ui-voice-the-voice-s-own-throat-in-tip'), 0.1, cm],
  ['lo', S88L10n.t('ui-voice-lowest-label'), S88L10n.t('ui-voice-the-lowest-note-of-the-voice-tip'), 1, v => M.noteName(v | 0)],
  ['hi', S88L10n.t('ui-voice-highest-label'), S88L10n.t('ui-voice-the-highest-note-of-the-voice-tip'), 1, v => M.noteName(v | 0)],
  ['keep', S88L10n.t('ui-voice-keep-label'), S88L10n.t('ui-voice-on-a-note-outside-the-range-tip'), 1, onOff],
  ['breath', S88L10n.t('ui-voice-air-label'), S88L10n.t('ui-voice-how-much-breath-the-glottis-lets-tip'), 0.01, dec2],
  ['jitter', S88L10n.t('ui-voice-jitter-label'), S88L10n.t('ui-voice-how-unsteady-the-pitch-is-period-tip'), 0.001, fix(3)],
  ['shimmer', S88L10n.t('ui-voice-shimmer-label'), S88L10n.t('ui-voice-how-unsteady-the-loudness-is-period-tip'), 0.01, dec2],
  ['vibDepth', S88L10n.t('ui-voice-vib-x-label'), S88L10n.t('ui-voice-the-vibrato-s-depth-times-vib-tip'), 0.05, times],
  ['vibRate', S88L10n.t('ui-voice-rate-x-label'), S88L10n.t('ui-voice-the-vibrato-s-rate-times-vib-tip'), 0.05, times],
  ['wobble', S88L10n.t('ui-voice-wobble-label'), S88L10n.t('ui-voice-an-old-voice-s-unsteadiness-the-tip'), 0.05, dec2],
  ['gain', S88L10n.t('ui-voice-gain-label'), S88L10n.t('ui-voice-how-loud-the-voice-is-against-tip'), 0.05, times],
  ['sharp', S88L10n.t('ui-voice-sharp-label'), S88L10n.t('ui-voice-pushed-sharp-or-flat-in-cents-tip'), 1, C.fmt.signed],
  ['nasal', S88L10n.t('ui-voice-nose-label'), S88L10n.t('ui-voice-a-nose-of-the-voice-s-tip'), 1, v => String(Math.round(v))],
  ['round', S88L10n.t('ui-voice-round-label'), S88L10n.t('ui-voice-every-vowel-rounded-toward-oo-tip'), 0.05, dec2],
  ['bounce', S88L10n.t('ui-voice-bounce-label'), S88L10n.t('ui-voice-a-sing-song-bounce-in-semitones-tip'), 0.1, fix(1)],
  ['swoop', S88L10n.t('ui-voice-swoop-label'), S88L10n.t('ui-voice-a-swoop-up-into-each-note-tip'), 0.1, fix(1)],
  ['apart', S88L10n.t('ui-voice-apart-label'), S88L10n.t('ui-voice-the-singers-drifting-apart-in-cents-tip'), 1, v => String(Math.round(v))],
  ['cackle', S88L10n.t('ui-voice-cackle-label'), S88L10n.t('ui-voice-a-cackle-in-the-voice-tip'), 0.05, dec2],
  ['speed', S88L10n.t('ui-voice-speed-x-label'), S88L10n.t('ui-voice-the-words-faster-or-slower-times-tip'), 0.05, times],
  ['tail', S88L10n.t('ui-voice-tail-label'), S88L10n.t('ui-voice-the-held-vowel-fading-on-after-tip'), 10, C.fmt.ms],
  ['fewest', S88L10n.t('ui-voice-fewest-label'), S88L10n.t('ui-voice-the-fewest-singers-the-voice-has-tip'), 1, v => String(v | 0)],
  ['buzz', S88L10n.t('ui-voice-buzz-label'), S88L10n.t('ui-voice-on-a-steady-buzz-no-vibrato-tip'), 1, onOff],
  ['unvoiced', S88L10n.t('ui-voice-whisper-label'), S88L10n.t('ui-voice-on-breath-without-voicing-the-whisper-tip'), 1, onOff],
  ['press', S88L10n.t('ui-voice-press-label'), S88L10n.t('ui-voice-pushed-the-glottis-pressed-the-effort-tip'), 0.05, dec2],
  ['growl', S88L10n.t('ui-voice-growl-label'), S88L10n.t('ui-voice-a-growl-of-the-voice-s-tip'), 1, v => String(Math.round(v))],
  ['whistle', S88L10n.t('ui-voice-whistle-label'), S88L10n.t('ui-voice-an-overtone-whistle-of-the-voice-tip'), 1, v => String(Math.round(v))],
  ['flip', S88L10n.t('ui-voice-flip-label'), S88L10n.t('ui-voice-two-quick-turns-up-and-back-tip'), 0.1, fix(1)],
  ['snap', S88L10n.t('ui-voice-snap-label'), S88L10n.t('ui-voice-on-each-pitch-snapped-to-the-tip'), 1, onOff],
  ['cubeReg', S88L10n.t('ui-voice-cube-reg-label'), S88L10n.t('ui-voice-on-cube-the-vowels-of-a-tip'), 1, C.fmt.signed],
  ['scat', S88L10n.t('ui-voice-scat-label'), S88L10n.t('ui-voice-on-a-note-with-no-word-tip'), 1, onOff],
];
// the factory voices on the shelf (FILES, PRESETS, VOICES; the VOICES menu), a line about each: the engine's own values
const ABOUT = [S88L10n.t('ui-voice-low-and-dark-the-bottom-of-tip'), S88L10n.t('ui-voice-the-plain-man-s-voice-the-tip'),
  S88L10n.t('ui-voice-low-woman-s-voice-warm-tip'), S88L10n.t('ui-voice-high-woman-s-voice-clear-tip'), S88L10n.t('ui-voice-a-steady-buzz-no-vibrato-no-tip'), S88L10n.t('ui-voice-breath-and-no-voice-tip'),
  S88L10n.t('ui-voice-small-and-high-a-short-throat-tip'), S88L10n.t('ui-voice-shaky-and-breathy-the-vibrato-wide-tip'),
  S88L10n.t('ui-voice-shaky-and-breathy-higher-the-vibrato-tip'), S88L10n.t('ui-voice-huge-and-slow-a-26-cm-tip'), S88L10n.t('ui-voice-tiny-and-high-above-the-soprano-tip'),
  S88L10n.t('ui-voice-a-wide-vibrato-and-the-highest-tip'), S88L10n.t('ui-voice-low-and-still-a-chant-without-tip'), S88L10n.t('ui-voice-three-at-least-breathy-drifting-apart-tip'),
  S88L10n.t('ui-voice-mostly-breath-low-and-slow-no-tip'), S88L10n.t('ui-voice-four-at-least-tiny-nasal-fast-tip'), S88L10n.t('ui-voice-fast-30-cents-sharp-no-breath-tip'),
  S88L10n.t('ui-voice-a-sing-song-bounce-and-rounded-tip'), S88L10n.t('ui-voice-a-diva-s-vibrato-and-a-tip'), S88L10n.t('ui-voice-a-nasal-frog-tenor-tip'),
  S88L10n.t('ui-voice-pressed-to-the-limit-rough-and-tip'), S88L10n.t('ui-voice-pushed-and-a-little-sharp-the-tip'), S88L10n.t('ui-voice-fast-syllables-a-swoop-and-a-tip'),
  S88L10n.t('ui-voice-low-and-close-a-slow-vibrato-tip'), S88L10n.t('ui-voice-breathy-and-slow-a-lazy-scoop-tip'),
  S88L10n.t('ui-voice-two-at-least-airy-and-high-tip'), S88L10n.t('ui-voice-a-smoky-alto-quick-yodelled-turns-tip'),
  S88L10n.t('ui-voice-chest-voice-up-high-pressed-a-tip'), S88L10n.t('ui-voice-a-man-s-voice-above-its-tip'),
  S88L10n.t('ui-voice-pushed-and-gritty-a-swoop-into-tip'), S88L10n.t('ui-voice-a-big-flip-up-and-back-tip'),
  S88L10n.t('ui-voice-a-low-drone-an-overtone-whistled-tip'), S88L10n.t('ui-voice-all-growl-pressed-and-breathy-very-tip'),
  S88L10n.t('ui-voice-nasal-pushed-a-little-flat-tip'), S88L10n.t('ui-voice-a-fast-even-vibrato-a-little-tip'), S88L10n.t('ui-voice-pressed-and-rough-a-quick-turn-tip'),
  S88L10n.t('ui-voice-low-a-long-swoop-up-a-tip'), S88L10n.t('ui-voice-soft-and-slow-rounded-quiet-held-tip'),
  S88L10n.t('ui-voice-each-pitch-snapped-to-the-semitone-tip')];
L.builtin.voices = M.VOICES.map((v, i) => { const voice = /** @type {VoiceValues} */ (Object.assign({}, v)); delete voice.name; return { name: v.name || D.VOICE_TYPES[i], cat: 'FACTORY', type: i, about: ABOUT[i] || '', voice }; });
A.hasVoice = c => hasV(c);
const voicePath = (/** @type {CommandCtx} */ c, a = /** @type {CommandArgs | undefined} */ (undefined)) => opPath(c, a).concat('voice');
/** @param {typeof VFIELDS[number]} f @returns {CommandSpec} */
const ownDef = ([key, label, tip, step, fmt]) => ({ id: 'voice.own.' + key, args: { value: 'num' }, label, short: label, noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip,
  value: { path: c => voicePath(c).concat(key), step, fmt, def: (/** @type {CommandCtx} */ c) => voiceOf(vo(c))[key],
    // (a voice not yet its own: its type's values written in first, then this one: one undo)
    prep: c => vo(c) && voi(c).voice ? [] : [O.set(voicePath(c), factoryVoice(voi(c).voiceType))] },
  gen: c => { const n = C.range('voice.own.' + key, {}); const r0 = n.min + (n.max - n.min) * 0.5; return { value: Math.round(r0 / step) * step }; } });
C.need('voice.op', hasV, S88L10n.t('ui-voice-a-voice-operator-in-the-sound-reason'));
C.defs('sound', [
  { id: 'voice.singers', args: { k: 'int?' }, copyKeys: 'lLt', noIcon: 'a number', requires: ['voice.op'], needs: needsV, value: opV('choir', { min: 1, max: 8, also: (c, a, v) => awake(c).concat([O.set(PP(c).concat('width'), v > 1 ? 70 : 40)]) }), /* (a choir stands wide) */ gen: (c, r) => ({ value: 1 + rnd(r, 8) }) },
  { id: 'voice.mixed', args: {}, copyKeys: 'lst', noIcon: 'on or off', requires: ['voice.op'], needs: needsV, value: opV('mixed', { min: 0, max: 1, fmt: onOff }), gen: (c, r) => ({ value: rnd(r, 2) }) },
  { id: 'voice.harmony', args: {}, copyKeys: 'lLt', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, value: opV('harmony', { choices: () => D.HARMONY }), gen: (c, r) => ({ value: rnd(r, 5) }) },
  { id: 'voice.type', args: { k: 'int?' }, copyKeys: 'lLt', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, value: opV('voiceType', { choices: () => D.VOICE_TYPES, also: (c, a, v) => ((vo(c, a) || /** @type {Partial<Operator>} */ ({})).len ? [O.set(opPath(c, a).concat('len'), 0)] : []).concat([O.set(voicePath(c, a), factoryVoice(v))]) }), /* (its values written in: THE VOICE edits them) */ gen: (c, r) => ({ value: rnd(r, D.VOICE_TYPES.length) }) },
  { id: 'voice.engine', args: { k: 'int?' }, copyKeys: 'lLt', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, value: opV('engine', { choices: () => ENGINES, also: (c, a, v) => (((vo(c, a) || /** @type {Partial<Operator>} */ ({})).seng || []).some((/** @type {number} */ x) => x >= 0) ? [O.set(opPath(c, a).concat('seng'), [])] : []).concat(v === 6 ? asSinger(c, a) : []) }), gen: (c, r) => ({ value: rnd(r, ENGINES.length) }) },
  { id: 'voice.sung', args: { t: 'int', as: 'str?', most: 'int?' }, writes: ['tracks.*.patch', 'tracks.*.patterns'], copyKeys: 'lt', noIcon: 'for scripts', when: (c, a) => !!c.s.tracks[a.t]?.patch?.ops?.some((/** @type {any} */ o) => o && o.type === 'VOICE'),
    gen: (/** @type {any} */ c) => { const t = c.s.tracks.findIndex((/** @type {any} */ x) => x.patch?.ops?.some((/** @type {any} */ o) => o && o.type === 'VOICE')); return t < 0 ? null : { t }; },
    run: (c, a) => {
      const track = c.s.tracks[a.t], as = /** @type {any} */ (M.band).PHRASINGS.indexOf(String(a.as || '').toUpperCase()), most = /** @type {number} */ (a.most);
      const pats = O.clone(track.patterns), patch = O.clone(track.patch), type = patch.ops.find((/** @type {any} */ o) => o && o.type === 'VOICE').voiceType;
      if (most > 0) for (const p of pats) for (const n of p.notes) if (n.n > most) n.n -= 12;
      const his = M.isHis(type, pats.flatMap((/** @type {any} */ p) => p.notes.map((/** @type {any} */ n) => n.n)));
      if (!M.sungIsNew(his)) return [];
      return [O.set(['tracks', a.t, 'patch'], M.patch(M.giveHer(patch, as < 0 ? 1 : as, his))), ...(most > 0 ? [O.set(['tracks', a.t, 'patterns'], pats)] : [])];
    } },
  { id: 'voice.singerEngine', args: { s: 'int', value: 'int' }, label: (c, a) => S88L10n.t('command-voice-singer-engine-label', { value: String(((a.s | 0) + 1)) }), noIcon: 'a choice', when: (c, a) => hasV(c) && (a.s | 0) >= 0 && (a.s | 0) < 4, needs: needsV, tip: (c, a) => S88L10n.t('command-voice-singer-engine-tip', { value: String(((a.s | 0) + 1)) }),
    gen: (c, r) => ({ s: rnd(r, 4), value: rnd(r, CHOIR_ENGINES.length) }), get: (c, a) => { const o = vo(c) || /** @type {Partial<Operator>} */ ({}); const e = (o.seng || [])[a.s | 0]; return e != null && e >= 0 ? e : (o.engine | 0); },
    run: (c, a) => { const o = voi(c); const s = [-1, -1, -1, -1].map((x, i) => (o.seng || [])[i] != null ? o.seng[i] : -1); const v = clamp(a.value | 0, 0, CHOIR_ENGINES.length - 1); s[a.s | 0] = v === (o.engine | 0) ? -1 : v; return O.equal(s, o.seng || [-1, -1, -1, -1]) ? [] : [O.set(opPath(c).concat('seng'), s)]; } },
  { id: 'voice.style', args: { k: 'int?' }, copyKeys: 'lLt', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, value: opV('style', { choices: () => STYLES, also: c => awake(c) }), gen: (c, r) => ({ value: rnd(r, 8) }) },
  { id: 'voice.glottis', args: {}, copyKeys: 'lLt', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, value: opV('glottis', { choices: () => GLOTTIS }), gen: (c, r) => ({ value: rnd(r, 2) }) },
  { id: 'voice.wave', args: { value: 'int' }, copyKeys: 'lst', noIcon: 'a choice', when: c => hasV(c) && (voi(c).glottis | 0) === 1, needs: c => needsV(c) || (hasV(c) && (voi(c).glottis | 0) !== 1 ? ['voice.glottis', { value: 1 }] : null),
    gen: (c, r) => ({ value: rnd(r, D.tableSets(M.song).length) }), get: c => Math.max(0, D.tableSets(M.song).findIndex(s => s.name === (vo(c) || /** @type {Partial<Operator>} */ ({})).table)),
    run: (c, a) => { const s = D.tableSets(M.song)[a.value | 0]; return s && voi(c).table !== s.name ? [O.set(opPath(c).concat('table'), s.name)] : []; } },
  { id: 'voice.vowel', args: {}, copyKeys: 'lLt', noIcon: 'a number', requires: ['voice.op'], needs: needsV, value: opV('vowel', { fmt: C.fmt.signed }), gen: (c, r) => ({ value: rnd(r, 201) - 100 }) },
  { id: 'voice.cons', args: {}, copyKeys: 'lst', noIcon: 'a number', requires: ['voice.op'], needs: needsV, value: opV('cons'), gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'voice.breath', args: {}, copyKeys: 'lLt', noIcon: 'a number', requires: ['voice.op'], needs: needsV, value: opV('breath', { def: 10 }), gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'voice.rate', args: {}, copyKeys: 'lLt', noIcon: 'a number', requires: ['voice.op'], needs: needsV, value: sp('rate', { min: 25, max: 300, fmt: C.fmt.pct }), gen: (c, r) => ({ value: 25 + rnd(r, 276) }) },
  { id: 'voice.vib', args: {}, copyKeys: 'lst', noIcon: 'a number', requires: ['voice.op'], needs: needsV, value: sp('vib'), gen: (c, r) => ({ value: rnd(r, 101) }) },
  ...NUMS.map(numDef).map(d => d.id === 'voice.wavePos' ? Object.assign(d, { when: (/** @type {CommandCtx} */ c) => hasV(c) && (voi(c).glottis | 0) === 1, needs: (/** @type {CommandCtx} */ c) => needsV(c) || (hasV(c) && (voi(c).glottis | 0) !== 1 ? ['voice.glottis', { value: 1 }] : null) }) : d),
  { id: 'voice.square', args: { x: 'int', y: 'int' }, copyKeys: 'lt', noIcon: 'a drag', when: (c, a) => hasV(c) && a.x >= 0 && a.x <= 127 && a.y >= 0 && a.y <= 127, needs: needsV,
    gen: (c, r) => ({ x: rnd(r, 128), y: rnd(r, 128) }),
    run: (c, a) => { const o = voi(c), P = opPath(c), x = Math.round(a.x), y = Math.round(a.y); const ops = []; if (o.pos !== x) ops.push(O.set(P.concat('pos'), x)); if ((o.posY || 0) !== y) ops.push(O.set(P.concat('posY'), y)); if (!o.vsq) ops.push(O.set(P.concat('vsq'), 100)); return ops; } },
  ...VFIELDS.map(ownDef),
  { id: 'voice.keep', args: {}, copyKeys: 'lst', icon: 'save', requires: ['voice.op'], needs: needsV,
    prompt: { title: S88L10n.t('ui-voice-save-a-voice-title'), text: S88L10n.t('ui-voice-a-name-for-this-voice-text'), value: c => (D.VOICE_TYPES[voi(c).voiceType | 0] || 'VOICE') + ' ' + 'MINE', max: 14 }, gen: (c, r) => ({ value: 'MINE ' + rnd(r, 99) }),
    run: (c, a) => { const o = voi(c), from = D.VOICE_TYPES[o.voiceType != null ? o.voiceType : 1] || 'TENOR';
      return L.saveUser('voices', a.value, { name: a.value, cat: 'USER', type: o.voiceType != null ? o.voiceType : 1, about: S88L10n.t('ui-voice-your-voice-made-from-from-about', { from: String(from) }), voice: A.clone(voiceOf(o)) }).then(() => { Host.say(S88L10n.t('ui-voice-saved-the-voice-value-notice', { value: String(a.value) })); return null; }); } },
  // (the third panel's three tabs; U.voiceThroat holds which: 0 the vowel square, 1 the throat, 2 the cube)
  { id: 'voice.aim', args: {}, copyKeys: 'l', icon: 'bullseye', on: () => SQ.aim, requires: ['voice.op'], needs: needsV, tip: () => SQ.aim ? S88L10n.t('command-voice-aim-tip') : S88L10n.t('command-voice-aim-tip-2'), gen: () => ({}),
    run: () => { SQ.aim = !SQ.aim; if (!SQ.aim) Host.say(S88L10n.t('ui-voice-the-path-done-aiming-notice')); } },
  { id: 'voice.aimPoint', args: { x: 'int', y: 'int' }, copyKeys: 'lt', icon: 'bullseye', when: (c, a) => hasV(c) && a.x >= 0 && a.x <= 127 && a.y >= 0 && a.y <= 127, needs: needsV, gen: (c, r) => ({ x: rnd(r, 128), y: rnd(r, 128) }),
    run: (c, a) => { const o = voi(c), m = /** @type {VoicePath} */ (isPath(o.morph) ? O.clone(o.morph) : { on: 1, from: { x: o.pos || 0, y: o.posY || 0, z: 0 }, stages: [], loop: 0 });
      if (!m.stages.length) m.from = { x: o.pos || 0, y: o.posY || 0, z: 0 }; if (m.stages.length >= 8) return [];
      m.stages.push({ x: Math.round(a.x), y: Math.round(a.y), z: 0, time: 400, sync: 0 }); m.on = 1;
      const ops = [O.set(morphPath(c), m)]; if (!o.vsq) ops.push(O.set(opPath(c).concat('vsq'), 100)); return ops; } },
  { id: 'voice.pathOn', args: {}, copyKeys: 'lt', icon: 'power', when: c => !!morphOf(c), needs: needsPath, on: c => !!(morphOf(c) || {}).on, gen: () => ({}), run: c => [O.set(morphPath(c).concat('on'), pathOf(c).on ? 0 : 1)] },
  { id: 'voice.pathLoop', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: c => !!morphOf(c), needs: needsPath, gen: (c, r) => ({ value: rnd(r, 3) }), get: c => { const m = morphOf(c); return m ? m.loop | 0 : 0; }, run: (c, a) => [O.set(morphPath(c).concat('loop'), clamp(a.value | 0, 0, 2))] },
  { id: 'voice.leg', args: { k: 'int', steps: 'int' }, copyKeys: 'lt', noIcon: 'a drag', when: (c, a) => !!morphOf(c) && !!pathOf(c).stages[a.k], needs: needsPath, gen: (c, r) => { const x = legArgs(c, r); return x ? Object.assign(x, { steps: rnd(r, 7) - 3 }) : null; },
    run: (c, a) => { const st = pathOf(c).stages[a.k]; return [O.set(morphPath(c).concat('stages', a.k, 'time'), clamp(Math.round(((st.time || 400) * Math.pow(1.06, a.steps)) / 10) * 10, 10, 20000))]; } },
  { id: 'voice.pathClear', args: {}, copyKeys: 'lt', icon: 'init', when: c => !!morphOf(c) && pathOf(c).stages.length > 0, gen: () => ({}), run: c => { SQ.aim = false; return [O.set(morphPath(c).concat('stages'), []), O.set(morphPath(c).concat('on'), 0)]; } },
]);
// ======================================================================= THE THROAT (14.4): the tract as it sings
// ======================================================================= the vowel square (Story's (q1, q2) plane)
// the plane's corners and the vowels' places in it, from src/stellate88/TractData.h (tools/tract_fit.cpp)
const QL = [-6.5051, 7.1733], QY = [-5.9836, 6.7324];
// ======================================================================= THE CUBE (47.3): where the singer is in it
// the word sung now, in the line of the track's words: where it starts, or -1. A word said twice is found in turn (the
// next one after the last found, then round again)
const WORD_AT = { key: '', word: '', at: -1 };
/** @param {string} line @param {number} t */
A.wordAt = (line, t) => {
  const sn = M.speechNow || {}, word = A.playing() && sn.t === t && sn.word ? String(sn.word).toLowerCase() : '', key = t + ':' + line;
  if (!word) { WORD_AT.word = ''; return -1; }
  if (WORD_AT.key === key && WORD_AT.word === word) return WORD_AT.at;
  const low = line.toLowerCase(), isL = (/** @type {string} */ ch) => /[a-z0-9']/.test(ch || '');
  const find = (/** @type {number} */ from) => { for (let i = low.indexOf(word, from); i >= 0; i = low.indexOf(word, i + 1)) if (!isL(low[i - 1]) && !isL(low[i + word.length])) return i; return -1; };
  let at = WORD_AT.key === key && WORD_AT.at >= 0 ? find(WORD_AT.at + 1) : -1; if (at < 0) at = find(0);
  WORD_AT.key = key; WORD_AT.word = word; WORD_AT.at = at;
  return at;
};
// ======================================================================= the VOICE operator, expanded in SOUND
// (SOUND draws a VOICE operator's card the width of all four while it is expanded; the card's head is
// SOUND's, its body this: the words it sings, the choir, the singer, the vowel square)
A.voiceWideOp = (/** @type {Patch} */ pt) => { const k = U.voiceWide; return k != null && k >= 0 && U.voiceWideT === U.track && pt === A.patch() && pt.ops[k] && pt.ops[k].type === 'VOICE' ? k : -1; };
})();
