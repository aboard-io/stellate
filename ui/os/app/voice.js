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
A.voiceOpK = (/** @type {CommandCtx} */ c) => vop(c);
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
const needsV = c => { const p = pt(c); if (!p) return null; if (hasV(c)) return A.voiceWideOp && A.voiceWideOp(p) < 0 ? ['voice.wide', { k: vop(c) }] : null; const k = p.ops.findIndex(o => (o.type || 'OFF') === 'OFF'); return ['op.kind', { k: k >= 0 ? k : 0, type: 'VOICE' }]; };
const SHOWS = ['THE VOWEL SQUARE', 'THE THROAT', 'THE CUBE'], SHOW_SHORT = ['SQUARE', 'THROAT', 'CUBE'];
const SHOW_TIPS = ['The vowel square: click or drag to the vowel to sing toward', 'The throat as it sings: the tongue, the lips, the nose', 'The sung vowel cube, and where the singer is in it now'];
const ENGINES = ['RESON', 'TUBE', 'FOF', 'CUBE', 'VOX-ML', 'SUNG'], ENG_SHORT = ['R', 'T', 'F', 'C', 'V', 'S'], GLOTTIS = ['PULSE', 'WAVE'];
// STYLE (docs/VOICE-POP.md): how the singer sings. Speech.cpp's STYLES, in its order
const STYLES = ['CLASSICAL', 'POP', 'INTIMATE', 'BELT', 'SOUL', 'ROCK', 'TUNED', 'COUNTRY', 'FLAT', 'SPOKEN'];
A.VOICE_STYLES = STYLES;
const typeLen = (/** @type {Partial<Operator> | null | undefined} */ o) => M.VOICE_LEN[o && o.voiceType != null ? o.voiceType : 1];
const cm = (/** @type {number} */ v) => (+v).toFixed(1), hz = (/** @type {number} */ v) => (+v).toFixed(1) + 'Hz', dec2 = (/** @type {number} */ v) => (+v).toFixed(2);
// the singer's and the choir's numbers: id, key, label, short, tip, fmt, step
/** @type {[string, string, string, string, string, ((v: number) => string)?, number?][]} */
const NUMS = [
  ['voice.len', 'len', 'TRACT LENGTH', 'LENGTH', 'How long the throat is, in cm. Shorter sounds higher and younger', cm, 0.1],
  ['voice.rd', 'rd', 'RD', 'RD', 'The glottis, pressed at 0.3 to breathy at 2.7', dec2, 0.05],
  ['voice.effort', 'effort', 'EFFORT', 'EFFORT', 'How hard they sing. Loud rings and soft is dark (velocity moves it)'],
  ['voice.ring', 'singRing', 'RING', 'RING', 'The bright ring of a trained voice'],
  ['voice.open', 'open', 'OPEN', 'OPEN', 'How wide the jaw opens', C.fmt.signed],
  ['voice.tongue', 'tongue', 'TONGUE', 'TONGUE', 'The tongue forward or back', C.fmt.signed],
  ['voice.nasal', 'nasal', 'NASAL', 'NASAL', 'How much of the voice goes through the nose'],
  ['voice.growl', 'growl', 'GROWL', 'GROWL', 'A rough growl an octave down'],
  ['voice.fry', 'fry', 'FRY', 'FRY', 'The slow creak of the lowest notes'],
  ['voice.coarse', 'singCoarse', 'COARSE', 'COARSE', 'Transposes the singers, in semitones', C.fmt.signed],
  ['voice.fine', 'singFine', 'FINE', 'FINE', 'Tunes the singers, in cents', C.fmt.signed],
  ['voice.vibRate', 'vibRate', 'VIB RATE', 'V RATE', 'How fast the vibrato swings', hz, 0.1],
  ['voice.vibDelay', 'vibDelay', 'VIB DELAY', 'V DELAY', 'How long a note takes to grow its full vibrato', C.fmt.ms, 10],
  ['voice.vibReg', 'vibReg', 'VIB EVEN', 'V EVEN', 'How steady the vibrato is. Lower and it wanders as a person does'],
  ['voice.scoop', 'scoop', 'SCOOP', 'SCOOP', 'Each note starts a little off the pitch and settles into it'],
  ['voice.overshoot', 'overshoot', 'OVERSHOOT', 'OVERSHOOT', 'How far the pitch passes a new note before it settles'],
  ['voice.legato', 'legato', 'LEGATO', 'LEGATO', 'How slowly the pitch moves from note to note'],
  ['voice.diction', 'diction', 'DICTION', 'DICTION', 'How crisp the consonants are'],
  ['voice.whistle', 'whistle', 'WHISTLE', 'WHISTLE', 'Overtone singing. A whistle on one harmonic over the note'],
  ['voice.wharm', 'wharm', 'HARMONIC', 'HARM', 'Which harmonic the whistle sings'],
  ['voice.shape', 'shape', 'SHAPE', 'SHAPE', 'Effort, jaw and vibrato in one gesture. Draw it as a lane'],
  ['voice.pull', 'vsq', 'PULL', 'PULL', 'How far every vowel goes to the point in the square'],
  ['voice.just', 'just', 'PURE', 'PURE', 'Tunes the chord pure against its root so it stops beating'],
  ['voice.scatter', 'scatter', 'SCATTER', 'SCATTER', 'How far apart the singers come in'],
  ['voice.spread', 'spread', 'SPREAD', 'SPREAD', 'How far off each singer starts before finding the note'],
  ['voice.blend', 'blend', 'BLEND', 'BLEND', 'How alike the singers sound. At 100 they are one voice'],
  ['voice.stage', 'stage', 'STAGE', 'STAGE', 'How wide the singers stand, left to right'],
  ['voice.inhale', 'inhale', 'BREATH SYNC', 'BREATHE', 'The singers breathe in together before each phrase'],
  ['voice.wavePos', 'posZ', 'WAVE POS', 'POS', 'Where in the wavetable the glottis reads'],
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
  ['len', 'TRACT', 'The voice\'s own throat, in cm. Shorter sounds smaller and higher', 0.1, cm],
  ['lo', 'LOWEST', 'The lowest note of the voice\'s range', 1, v => M.noteName(v | 0)],
  ['hi', 'HIGHEST', 'The highest note of the voice\'s range', 1, v => M.noteName(v | 0)],
  ['keep', 'KEEP', 'ON: a note outside the range is sung an octave or more inside it', 1, onOff],
  ['breath', 'AIR', 'How much breath the glottis lets through', 0.01, dec2],
  ['jitter', 'JITTER', 'How unsteady the pitch is, period to period', 0.001, fix(3)],
  ['shimmer', 'SHIMMER', 'How unsteady the loudness is, period to period', 0.01, dec2],
  ['vibDepth', 'VIB X', 'The vibrato\'s depth, times VIB DEPTH', 0.05, times],
  ['vibRate', 'RATE X', 'The vibrato\'s rate, times VIB RATE', 0.05, times],
  ['wobble', 'WOBBLE', 'An old voice\'s unsteadiness: the vibrato wanders, the pitch drifts', 0.05, dec2],
  ['gain', 'GAIN', 'How loud the voice is against the others', 0.05, times],
  ['sharp', 'SHARP', 'Pushed sharp (or flat), in cents', 1, C.fmt.signed],
  ['nasal', 'NOSE', 'A nose of the voice\'s own, on top of NASAL', 1, v => String(Math.round(v))],
  ['round', 'ROUND', 'Every vowel rounded toward OO', 0.05, dec2],
  ['bounce', 'BOUNCE', 'A sing-song bounce, in semitones', 0.1, fix(1)],
  ['swoop', 'SWOOP', 'A swoop up into each note, in semitones, on top of SCOOP', 0.1, fix(1)],
  ['apart', 'APART', 'The singers drifting apart, in cents a second', 1, v => String(Math.round(v))],
  ['cackle', 'CACKLE', 'A cackle in the voice', 0.05, dec2],
  ['speed', 'SPEED X', 'The words faster or slower, times SPEED', 0.05, times],
  ['tail', 'TAIL', 'The held vowel fading on after the key is let go', 10, C.fmt.ms],
  ['fewest', 'FEWEST', 'The fewest singers the voice has, whatever SINGERS says', 1, v => String(v | 0)],
  ['buzz', 'BUZZ', 'ON: a steady buzz, no vibrato and no drift (the ROBOT\'s)', 1, onOff],
  ['unvoiced', 'WHISPER', 'ON: breath without voicing (the WHISPER\'s)', 1, onOff],
  ['press', 'PRESS', 'Pushed: the glottis pressed, the effort up. A belt, a shout, a scream', 0.05, dec2],
  ['growl', 'GROWL', 'A growl of the voice\'s own, under the singer\'s GROWL', 1, v => String(Math.round(v))],
  ['whistle', 'WHISTLE', 'An overtone whistle of the voice\'s own, under the singer\'s WHISTLE', 1, v => String(Math.round(v))],
  ['flip', 'FLIP', 'Two quick turns up and back as each note starts, in semitones', 0.1, fix(1)],
  ['snap', 'SNAP', 'ON: each pitch snapped to the semitone, no vibrato, no scoop', 1, onOff],
  ['cubeReg', 'CUBE REG', 'On CUBE: the vowels of a singer this many semitones up or down', 1, C.fmt.signed],
  ['scat', 'SCAT', 'ON: a note with no word sings scat (doo, bah, bi, da, bop)', 1, onOff],
];
A.VOICE_FIELDS = VFIELDS.map(f => /** @type {string} */ (f[0]));
// the factory voices on the shelf (FILES, PRESETS, VOICES; the VOICES menu), a line about each: the engine's own values
const ABOUT = ['Low and dark, the bottom of the choir', 'The plain man\'s voice, the one the others are measured from',
  'Low woman\'s voice, warm', 'High woman\'s voice, clear', 'A steady buzz, no vibrato, no drift', 'Breath and no voice',
  'Small and high, a short throat, a little quieter', 'Shaky and breathy, the vibrato wide and wandering',
  'Shaky and breathy, higher, the vibrato wandering', 'Huge and slow, a 26 cm throat, far below the bass', 'Tiny and high, above the soprano',
  'A wide vibrato and the highest range', 'Low and still, a chant without vibrato', 'Three at least, breathy, drifting apart, the vowel held on',
  'Mostly breath, low and slow, no vibrato', 'Four at least, tiny, nasal, fast and cackling', 'Fast, 30 cents sharp, no breath',
  'A sing-song bounce and rounded vowels', 'A diva\'s vibrato and a big swoop, through a snout', 'A nasal frog tenor',
  'Pressed to the limit, rough and growling', 'Pushed and a little sharp, the words quick', 'Fast syllables, a swoop and a flick into each note',
  'Low and close, a slow vibrato, a scoop up into each note', 'Breathy and slow, a lazy scoop, the notes left hanging',
  'Two at least, airy and high, drifting, each note held on', 'A smoky alto, quick yodelled turns at each note (tahrir)',
  'Chest voice up high, pressed, a wide vibrato', 'A man\'s voice above its range, breathy and light',
  'Pushed and gritty, a swoop into each note', 'A big flip up and back at each note, the yodel\'s break',
  'A low drone, an overtone whistled over it (WHISTLE)', 'All growl, pressed and breathy, very low',
  'Nasal, pushed, a little flat', 'A fast, even vibrato, a little nasal, rounded', 'Pressed and rough, a quick turn at each note',
  'Low, a long swoop up, a growl, notes left hanging', 'Soft and slow, rounded, quiet, held on',
  'Each pitch snapped to the semitone, no vibrato, no scoop'];
L.builtin.voices = M.VOICES.map((v, i) => { const voice = /** @type {VoiceValues} */ (Object.assign({}, v)); delete voice.name; return { name: v.name || D.VOICE_TYPES[i], cat: 'FACTORY', type: i, about: ABOUT[i] || '', voice }; });
A.hasVoice = c => hasV(c);
// the VOICES menu: the factory's and yours, then SAVE (the loaded one ticked by name)
A.voiceItems = () => { const pk = A.presetPicker({ for: 'voice' }), mine = pk.items.filter(i => i.src === 'USER'), it = (/** @type {PresetItem} */ i) => /** @type {MenuItem} */ ({ cmd: 'preset.load', args: { for: 'voice', name: i.name } });
  return /** @type {MenuItem[]} */ ([]).concat(mine.length ? [{ sep: true, label: 'YOURS' }] : [], mine.map(it), [{ sep: true, label: 'THE FACTORY\'S' }], pk.items.filter(i => i.src !== 'USER').map(it), [{ sep: true }, { cmd: 'voice.keep' }]); };
const voicePath = (/** @type {CommandCtx} */ c, a = /** @type {CommandArgs | undefined} */ (undefined)) => opPath(c, a).concat('voice');
/** @param {typeof VFIELDS[number]} f @returns {CommandSpec} */
const ownDef = ([key, label, tip, step, fmt]) => ({ id: 'voice.own.' + key, args: { value: 'num' }, label, short: label, noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip,
  value: { path: c => voicePath(c).concat(key), step, fmt, def: (/** @type {CommandCtx} */ c) => voiceOf(vo(c))[key],
    // (a voice not yet its own: its type's values written in first, then this one: one undo)
    prep: c => vo(c) && voi(c).voice ? [] : [O.set(voicePath(c), factoryVoice(voi(c).voiceType))] },
  gen: c => { const n = C.range('voice.own.' + key, {}); const r0 = n.min + (n.max - n.min) * 0.5; return { value: Math.round(r0 / step) * step }; } });
C.need('voice.op', hasV, 'a VOICE operator in the sound');
C.defs('sound', [
  { id: 'voice.wide', args: { k: 'int' }, label: (c, a) => U.voiceWide === (a.k | 0) && U.voiceWideT === U.track ? 'NARROW' : 'EXPAND', icon: 'oVOICE', when: (c, a) => { const p = pt(c); return !!p && !!p.ops[a.k | 0] && p.ops[a.k | 0].type === 'VOICE'; }, on: (c, a) => U.voiceWide === (a.k | 0) && U.voiceWideT === U.track,
    tip: (c, a) => U.voiceWide === (a.k | 0) && U.voiceWideT === U.track ? 'Back to four operators side by side' : 'The choir across the whole width: singers, throats and vowels', gen: (c, r) => ({ k: rnd(r, 4) }),
    run: (c, a) => { SQ.aim = false; U.voiceWide = U.voiceWide === (a.k | 0) && U.voiceWideT === U.track ? -1 : a.k | 0; U.voiceWideT = U.track; U.op = a.k | 0; if (U.page !== 'sound') Host.go('sound'); } },
  { id: 'voice.singers', args: { k: 'int?' }, label: 'SINGERS', short: 'SINGERS', noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip: 'One to four singers in each voice', value: opV('choir', { min: 1, max: 4, also: (c, a, v) => awake(c).concat([O.set(PP(c).concat('width'), v > 1 ? 70 : 40)]) }), /* (a choir stands wide) */ gen: (c, r) => ({ value: 1 + rnd(r, 4) }) },
  { id: 'voice.harmony', args: {}, label: 'SING', short: 'SING', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, tip: 'What the choir sings: unison, octaves, fifths, a triad or spread', value: opV('harmony', { choices: () => D.HARMONY }), gen: (c, r) => ({ value: rnd(r, 5) }) },
  { id: 'voice.type', args: { k: 'int?' }, label: 'VOICE', short: 'VOICE', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, tip: 'Who sings: bass to soprano, robot, whisper, or a character with its own range', value: opV('voiceType', { choices: () => D.VOICE_TYPES, also: (c, a, v) => ((vo(c, a) || /** @type {Partial<Operator>} */ ({})).len ? [O.set(opPath(c, a).concat('len'), 0)] : []).concat([O.set(voicePath(c, a), factoryVoice(v))]) }), /* (its values written in: THE VOICE edits them) */ gen: (c, r) => ({ value: rnd(r, D.VOICE_TYPES.length) }) },
  { id: 'voice.engine', args: { k: 'int?' }, label: 'ENGINE', short: 'ENGINE', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, tip: 'How singers are made: chip, throat, glass, cube, neural, or SUNG (the default)', value: opV('engine', { choices: () => ENGINES, also: (c, a) => ((vo(c, a) || /** @type {Partial<Operator>} */ ({})).seng || []).some((/** @type {number} */ x) => x >= 0) ? [O.set(opPath(c, a).concat('seng'), [])] : [] }), gen: (c, r) => ({ value: rnd(r, ENGINES.length) }) },
  { id: 'voice.singerEngine', args: { s: 'int', value: 'int' }, label: (c, a) => 'SINGER ' + ((a.s | 0) + 1) + ' ENGINE', noIcon: 'a choice', when: (c, a) => hasV(c) && (a.s | 0) >= 0 && (a.s | 0) < 4, needs: needsV, tip: (c, a) => 'How singer ' + ((a.s | 0) + 1) + ' is made, apart from the rest',
    gen: (c, r) => ({ s: rnd(r, 4), value: rnd(r, ENGINES.length) }), get: (c, a) => { const o = vo(c) || /** @type {Partial<Operator>} */ ({}); const e = (o.seng || [])[a.s | 0]; return e != null && e >= 0 ? e : (o.engine | 0); },
    run: (c, a) => { const o = voi(c); const s = [-1, -1, -1, -1].map((x, i) => (o.seng || [])[i] != null ? o.seng[i] : -1); const v = clamp(a.value | 0, 0, ENGINES.length - 1); s[a.s | 0] = v === (o.engine | 0) ? -1 : v; return O.equal(s, o.seng || [-1, -1, -1, -1]) ? [] : [O.set(opPath(c).concat('seng'), s)]; } },
  { id: 'voice.style', args: { k: 'int?' }, label: 'STYLE', short: 'STYLE', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, tip: 'How they sing, or FLAT and SPOKEN to speak the words', value: opV('style', { choices: () => STYLES, also: c => awake(c) }), gen: (c, r) => ({ value: rnd(r, 8) }) },
  { id: 'voice.glottis', args: {}, label: 'GLOTTIS', short: 'GLOTTIS', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, tip: 'The voice itself. PULSE a real glottis, WAVE a wavetable from the ROM', value: opV('glottis', { choices: () => GLOTTIS }), gen: (c, r) => ({ value: rnd(r, 2) }) },
  { id: 'voice.wave', args: { value: 'int' }, label: 'GLOTTIS WAVE', short: 'WAVE', noIcon: 'a choice', when: c => hasV(c) && (voi(c).glottis | 0) === 1, needs: c => needsV(c) || (hasV(c) && (voi(c).glottis | 0) !== 1 ? ['voice.glottis', { value: 1 }] : null), tip: 'The wavetable the glottis plays',
    gen: (c, r) => ({ value: rnd(r, D.tableSets(M.song).length) }), get: c => Math.max(0, D.tableSets(M.song).findIndex(s => s.name === (vo(c) || /** @type {Partial<Operator>} */ ({})).table)),
    run: (c, a) => { const s = D.tableSets(M.song)[a.value | 0]; return s && voi(c).table !== s.name ? [O.set(opPath(c).concat('table'), s.name)] : []; } },
  { id: 'voice.vowel', args: {}, label: 'VOWEL', short: 'VOWEL', noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip: 'Moves every vowel along the line from EE to OO', value: opV('vowel', { fmt: C.fmt.signed }), gen: (c, r) => ({ value: rnd(r, 201) - 100 }) },
  { id: 'voice.cons', args: {}, label: 'CONSONANTS', short: 'CONSON', noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip: 'How loud the consonants are', value: opV('cons'), gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'voice.breath', args: {}, label: 'BREATH', short: 'BREATH', noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip: 'How much breath is in the voice', value: opV('breath', { def: 10 }), gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'voice.rate', args: {}, label: 'SPEED', short: 'SPEED', noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip: 'How fast the words go by', value: sp('rate', { min: 25, max: 300, fmt: C.fmt.pct }), gen: (c, r) => ({ value: 25 + rnd(r, 276) }) },
  { id: 'voice.vib', args: {}, label: 'VIB DEPTH', short: 'V DEPTH', noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip: 'How wide the vibrato swings', value: sp('vib'), gen: (c, r) => ({ value: rnd(r, 101) }) },
  ...NUMS.map(numDef).map(d => d.id === 'voice.wavePos' ? Object.assign(d, { when: (/** @type {CommandCtx} */ c) => hasV(c) && (voi(c).glottis | 0) === 1, needs: (/** @type {CommandCtx} */ c) => needsV(c) || (hasV(c) && (voi(c).glottis | 0) !== 1 ? ['voice.glottis', { value: 1 }] : null) }) : d),
  { id: 'voice.square', args: { x: 'int', y: 'int' }, label: 'THE VOWEL SQUARE', noIcon: 'a drag', when: (c, a) => hasV(c) && a.x >= 0 && a.x <= 127 && a.y >= 0 && a.y <= 127, needs: needsV, tip: 'Click or drag to the vowel to sing toward',
    gen: (c, r) => ({ x: rnd(r, 128), y: rnd(r, 128) }),
    run: (c, a) => { const o = voi(c), P = opPath(c), x = Math.round(a.x), y = Math.round(a.y); const ops = []; if (o.pos !== x) ops.push(O.set(P.concat('pos'), x)); if ((o.posY || 0) !== y) ops.push(O.set(P.concat('posY'), y)); if (!o.vsq) ops.push(O.set(P.concat('vsq'), 100)); return ops; } },
  ...VFIELDS.map(ownDef),
  { id: 'menu.voicePreset', screen: 'It opens a list on the page', args: { open: 'fn?' }, label: 'VOICES', short: 'VOICES', icon: 'star', requires: ['voice.op'], needs: needsV, tip: 'Load a voice: the factory\'s or one you saved', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'voice.keep', args: {}, label: 'SAVE THIS VOICE…', short: 'SAVE', icon: 'save', requires: ['voice.op'], needs: needsV, tip: 'Keep this voice\'s values as a voice preset of your own',
    prompt: { title: 'SAVE A VOICE', text: 'A name for this voice:', value: c => (D.VOICE_TYPES[voi(c).voiceType | 0] || 'VOICE') + ' ' + 'MINE', max: 14 }, gen: (c, r) => ({ value: 'MINE ' + rnd(r, 99) }),
    run: (c, a) => { const o = voi(c), from = D.VOICE_TYPES[o.voiceType != null ? o.voiceType : 1] || 'TENOR';
      return L.saveUser('voices', a.value, { name: a.value, cat: 'USER', type: o.voiceType != null ? o.voiceType : 1, about: 'Your voice, made from ' + from, voice: A.clone(voiceOf(o)) }).then(() => { Host.say('Saved the voice ' + a.value); return null; }); } },
  { id: 'voice.values', args: {}, label: 'THE VOICE', noIcon: 'its name', on: () => !!U.voiceValues, requires: ['voice.op'], needs: needsV, tip: 'The voice\'s own values, or THE SINGER', gen: () => ({}),
    run: () => { U.voiceValues = U.voiceValues ? 0 : 1; } },
  // (the third panel's three tabs; U.voiceThroat holds which: 0 the vowel square, 1 the throat, 2 the cube)
  { id: 'voice.show', args: { v: 'int' }, label: (c, a) => SHOWS[a.v | 0] || SHOWS[0], short: (c, a) => SHOW_SHORT[a.v | 0] || SHOW_SHORT[0], noIcon: 'its name', on: (c, a) => (U.voiceThroat | 0) === (a.v | 0),
    when: (c, a) => hasV(c) && (a.v | 0) >= 0 && (a.v | 0) < 3, needs: needsV, tip: (c, a) => SHOW_TIPS[a.v | 0] || SHOW_TIPS[0], gen: (c, r) => ({ v: rnd(r, 3) }),
    run: (c, a) => { U.voiceThroat = clamp(a.v | 0, 0, 2); if (U.voiceThroat) SQ.aim = false; } },
  { id: 'voice.aim', args: {}, label: 'AIM', icon: 'bullseye', on: () => SQ.aim, requires: ['voice.op'], needs: needsV, tip: () => SQ.aim ? 'Click in the square to add points, here again when done' : 'Aim a path. Each click in the square adds a point to sing through', gen: () => ({}),
    run: () => { SQ.aim = !SQ.aim; if (!SQ.aim) Host.say('The path: done aiming'); } },
  { id: 'voice.aimPoint', args: { x: 'int', y: 'int' }, label: 'A POINT OF THE PATH', icon: 'bullseye', when: (c, a) => hasV(c) && a.x >= 0 && a.x <= 127 && a.y >= 0 && a.y <= 127, needs: needsV, tip: 'Add a point to the path the vowel moves along', gen: (c, r) => ({ x: rnd(r, 128), y: rnd(r, 128) }),
    run: (c, a) => { const o = voi(c), m = /** @type {VoicePath} */ (isPath(o.morph) ? O.clone(o.morph) : { on: 1, from: { x: o.pos || 0, y: o.posY || 0, z: 0 }, stages: [], loop: 0 });
      if (!m.stages.length) m.from = { x: o.pos || 0, y: o.posY || 0, z: 0 }; if (m.stages.length >= 8) return [];
      m.stages.push({ x: Math.round(a.x), y: Math.round(a.y), z: 0, time: 400, sync: 0 }); m.on = 1;
      const ops = [O.set(morphPath(c), m)]; if (!o.vsq) ops.push(O.set(opPath(c).concat('vsq'), 100)); return ops; } },
  { id: 'voice.pathOn', args: {}, label: 'PATH ON', icon: 'power', when: c => !!morphOf(c), needs: needsPath, on: c => !!(morphOf(c) || {}).on, tip: 'The path on or off. It starts again at each note', gen: () => ({}), run: c => [O.set(morphPath(c).concat('on'), pathOf(c).on ? 0 : 1)] },
  { id: 'voice.pathLoop', args: { value: 'int' }, label: 'AT THE END', noIcon: 'a choice', when: c => !!morphOf(c), needs: needsPath, tip: 'At the end of the path stop, start again, or go back and forth', gen: (c, r) => ({ value: rnd(r, 3) }), get: c => { const m = morphOf(c); return m ? m.loop | 0 : 0; }, run: (c, a) => [O.set(morphPath(c).concat('loop'), clamp(a.value | 0, 0, 2))] },
  { id: 'voice.leg', args: { k: 'int', steps: 'int' }, label: 'DRAG A LEG', noIcon: 'a drag', when: (c, a) => !!morphOf(c) && !!pathOf(c).stages[a.k], needs: needsPath, tip: 'Drag across to make this leg of the path longer or shorter', gen: (c, r) => { const x = legArgs(c, r); return x ? Object.assign(x, { steps: rnd(r, 7) - 3 }) : null; },
    run: (c, a) => { const st = pathOf(c).stages[a.k]; return [O.set(morphPath(c).concat('stages', a.k, 'time'), clamp(Math.round(((st.time || 400) * Math.pow(1.06, a.steps)) / 10) * 10, 10, 20000))]; } },
  { id: 'voice.pathClear', args: {}, label: 'CLEAR THE PATH', icon: 'init', when: c => !!morphOf(c) && pathOf(c).stages.length > 0, tip: 'Remove every point of the path', gen: () => ({}), run: c => { SQ.aim = false; return [O.set(morphPath(c).concat('stages'), []), O.set(morphPath(c).concat('on'), 0)]; } },
]);
// ======================================================================= THE THROAT (14.4): the tract as it sings
// In the spirit of Pink Trombone: the singer's tract drawn from the side, the glottis at the bottom, the throat going up
// and turning forward through the mouth to the lips; the roof and the back of the throat fixed, the tongue and the floor
// moving with the area the engine sings now (the status's speechNow.area, 44 points glottis to lips, in cm2; Speech.cpp
// areaOf), the nose open as far as the velum lets it, the glottis lit while it voices. At rest (nothing sung yet): the
// neutral tube, Story's OMEGA (src/stellate88/TractData.h).
const OMEGA = [0.79788, 0.82823, 0.85751, 0.93034, 1.05119, 1.15867, 1.29304, 1.41672, 1.525, 1.6063, 1.66138, 1.70022, 1.71218, 1.72279, 1.72763, 1.73566,
  1.73952, 1.75973, 1.78335, 1.79231, 1.79154, 1.7865, 1.77938, 1.76717, 1.75078, 1.73043, 1.71478, 1.71479, 1.7101, 1.72227, 1.73385, 1.72571,
  1.72694, 1.72306, 1.71315, 1.72378, 1.74626, 1.76185, 1.7421, 1.72065, 1.69964, 1.67293, 1.63256, 1.57894];
A.TRACT_REST = OMEGA.map(o => Math.PI / 4 * o * o);
A.tractNow = () => { const a = (M.speechNow || {}).area; return Array.isArray(a) && a.length === 44 && a.some(v => v > 0) ? a : A.TRACT_REST; };
// the centre line: up the throat (the first 16 points), round the bend (to 26), forward through the mouth to the lips;
// x, y in units of the drawing's scale, and the normal pointing to the roof / the back wall. (Drawn shorter and wider
// than a throat is, as Pink Trombone draws it: a 17.5 cm tube 2 cm across would be a line)
A.tractLine = () => {
  const out = [], RB = 3;
  for (let j = 0; j < 44; ++j) {
    let x, y, nx, ny;
    if (j <= 16) { x = 0; y = (16 - j) * 10 / 16; nx = -1; ny = 0; }
    else if (j <= 26) { const th = (j - 16) / 10 * Math.PI / 2; x = RB - RB * Math.cos(th); y = -RB * Math.sin(th); nx = -Math.cos(th); ny = -Math.sin(th); }
    else { x = RB + (j - 26) * 8 / 17; y = -RB; nx = 0; ny = -1; }
    out.push({ x, y, nx, ny });
  }
  return out;
};
const VELUM_AT = 24;
// ======================================================================= the vowel square (Story's (q1, q2) plane)
// the plane's corners and the vowels' places in it, from src/stellate88/TractData.h (tools/tract_fit.cpp)
const QL = [-6.5051, 7.1733], QY = [-5.9836, 6.7324];
/** @type {[string, number, number][]} */
const VOWELS = [['IY', -4.2253, -0.0362], ['IH', -2.2934, -0.4244], ['E', -1.8459, -0.4017], ['EH', -0.2698, -0.5433], ['AE', 1.631, -0.3602], ['AA', 4.8936, -0.47],
  ['AO', 3.2914, -3.8643], ['OW', 2.217, 3.6628], ['UH', 0.3503, 3.5584], ['UW', -1.1378, 4.613], ['AH', 2.512, 1.4058], ['ER', 0.1465, -2.9216], ['AX', 0.1047, 1.6667]];
A.VOWEL_SQUARE = VOWELS.map(([k, a, b]) => ({ k, x: (a - QL[0]) / (QL[1] - QL[0]) * 127, y: (b - QY[0]) / (QY[1] - QY[0]) * 127 }));
// ======================================================================= THE CUBE (47.3): where the singer is in it
// The SUNG VOWEL CUBE's three axes (spec 47.1): X the register (eight sung notes, E2 to C6), Y the vowel along the
// singer's arc (IY EH AA AO UW), Z the effort (BREATHY to BELT). Where the singer is now, as the engine places it
// (Speech.cpp cubeAim), from what the screen is told: the vowel from the tract the status carries (its (q1, q2) in
// Story's plane, fitted to the areas of the pharynx and the mouth, then the nearest point of the arc, as arcOf has it),
// the register from the note under the play head and the singers' COARSE, the effort from EFFORT, the note's velocity
// and SHAPE.
// Story's two shapes (src/stellate88/TractData.h PHI1, PHI2), points 12 to 39: above RING's epilarynx, behind the lips
const PHI1 = [-0.18573, -0.19651, -0.20085, -0.20231, -0.19856, -0.19062, -0.18164, -0.16424, -0.14234, -0.11701, -0.0861, -0.04838, -0.00852, 0.03269,
  0.07515, 0.1107, 0.14365, 0.16622, 0.18915, 0.21098, 0.21787, 0.21941, 0.22232, 0.22416, 0.21286, 0.19656, 0.18186, 0.16661];
const PHI2 = [0.14109, 0.14199, 0.14661, 0.15154, 0.16116, 0.15602, 0.13992, 0.08442, 0.02777, -0.03025, -0.08055, -0.12069, -0.16326, -0.20746,
  -0.23816, -0.20349, -0.14929, -0.06318, 0.03568, 0.12432, 0.19683, 0.25473, 0.29455, 0.30088, 0.27467, 0.23267, 0.16748, 0.09777];
/** the (q1, q2) a tract's areas were made from: least squares on its diameters less the neutral tube's, the points a
 * consonant has closed (or the tube's floor holds) left out @param {number[]} area @returns {[number, number]} */
A.tractQ = area => {
  let a11 = 0, a12 = 0, a22 = 0, b1 = 0, b2 = 0;
  for (let j = 12; j < 40; ++j) { const a = +area[j]; if (!(a > 0.25)) continue; const d = Math.sqrt(a * 4 / Math.PI) - OMEGA[j], p1 = PHI1[j - 12], p2 = PHI2[j - 12];
    a11 += p1 * p1; a12 += p1 * p2; a22 += p2 * p2; b1 += p1 * d; b2 += p2 * d; }
  const det = a11 * a22 - a12 * a12; if (!(det > 1e-6)) return [0, 0];
  return [(b1 * a22 - b2 * a12) / det, (b2 * a11 - b1 * a12) / det];
};
// where the singer is in the vowel square now (0..127 each way, as the square's point), or null while it does not voice
A.squareNow = () => { const sn = M.speechNow || {}; if (!((+sn.voice || 0) > 0.05) || !A.playing() || A.tractNow() === A.TRACT_REST) return null; const q = A.tractQ(A.tractNow());
  return { x: clamp((q[0] - QL[0]) / (QL[1] - QL[0]) * 127, 0, 127), y: clamp((q[1] - QY[0]) / (QY[1] - QY[0]) * 127, 0, 127) }; };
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
const ARC = ['IY', 'EH', 'AA', 'AO', 'UW'].map(k => /** @type {[string, number, number]} */ (VOWELS.find(v => v[0] === k)));
A.SUNG_CUBE = { axes: ['REGISTER', 'VOWEL', 'EFFORT'], notes: [40, 46, 53, 59, 65, 71, 78, 84], vowels: ARC.map(v => v[0]), efforts: ['BREATHY', 'SOFT', 'STRAIGHT', 'FORTE', 'BELT'] };
/** where (q1, q2) lies along the arc, 0..4: the nearest point on its four legs @param {number} q1 @param {number} q2 */
A.cubeVowel = (q1, q2) => {
  let best = Infinity, at = 2;
  for (let i = 0; i < 4; ++i) {
    const ax = ARC[i][1], ay = ARC[i][2], dx = ARC[i + 1][1] - ax, dy = ARC[i + 1][2] - ay;
    const u = clamp(((q1 - ax) * dx + (q2 - ay) * dy) / (dx * dx + dy * dy), 0, 1), ex = ax + u * dx - q1, ey = ay + u * dy - q2, d = ex * ex + ey * ey;
    if (d < best) { best = d; at = i + u; }
  }
  return at;
};
/** a note's place among the eight registers, 0..7 @param {number} m */
A.cubeRegister = m => { const N = A.SUNG_CUBE.notes; if (m <= N[0]) return 0; for (let i = 0; i < 7; ++i) if (m < N[i + 1]) return i + (m - N[i]) / (N[i + 1] - N[i]); return 7; };
// the singer now: { x 0..7, y 0..4, z 0..4, note (MIDI, or null: nothing under the play head), live (it voices) }
const CUBE_AT = { x: 3.5, z: 2 }; // (the register and the effort hold between notes, as the singer's do)
A.cubeNow = () => {
  const sn = M.speechNow || {}, t = sn.t != null && sn.t >= 0 && M.song.tracks[sn.t] ? sn.t : U.track, tr = M.song.tracks[t];
  const op = /** @type {Partial<Operator>} */ ((tr && tr.patch && (tr.patch.ops || []).find((/** @type {Operator} */ o) => o && o.type === 'VOICE')) || {});
  const ps = A.playStep(t), pat = tr && tr.patterns ? tr.patterns[tr.cur || 0] : null;
  /** @type {Note | null} */
  let n = null;
  if (ps != null && pat && pat.len > 0) { const at = ps % pat.len; for (const q of pat.notes || []) if (q.s <= at && at < q.s + (q.l || 1) && (!n || q.s >= n.s)) n = q; }
  if (n) { CUBE_AT.x = A.cubeRegister(n.n + (op.singCoarse || 0));
    CUBE_AT.z = clamp((op.effort != null ? op.effort : 50) + ((n.v != null ? n.v : 100) - 100) * 0.5 + ((op.shape != null ? op.shape : 50) - 50) * 0.8, 0, 100) / 25; }
  return { x: CUBE_AT.x, y: A.cubeVowel(...A.tractQ(A.tractNow())), z: CUBE_AT.z, note: n ? n.n + (op.singCoarse || 0) : null, live: (+sn.voice || 0) > 0.05 && A.playing() };
};
// ======================================================================= the VOICE operator, expanded in SOUND
// (SOUND draws a VOICE operator's card the width of all four while it is expanded; the card's head is
// SOUND's, its body this: the words it sings, the choir, the singer, the vowel square)
A.voiceWideOp = (/** @type {Patch} */ pt) => { const k = U.voiceWide; return k != null && k >= 0 && U.voiceWideT === U.track && pt === A.patch() && pt.ops[k] && pt.ops[k].type === 'VOICE' ? k : -1; };
// what the page's drawing reads
A.voiceParts = { sp, ENG_SHORT, GLOTTIS, isPath, SQ, VELUM_AT };
})();
