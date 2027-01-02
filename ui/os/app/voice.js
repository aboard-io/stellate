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
const vop = (/** @type {CommandCtx} */ c, a = /** @type {CommandArgs | undefined} */ (undefined)) => { const p = pt(c); if (!p?.ops) return -1; const isV = (/** @type {any} */ k) => k != null && k >= 0 && p.ops[k | 0] && p.ops[k | 0].type === 'VOICE';
  if (a && isV(a.k)) return a.k | 0; if (!c.drum) { const w = A.voiceWideOp ? A.voiceWideOp(p) : -1; if (w >= 0) return w; if (isV(U.op)) return U.op | 0; } return p.ops.findIndex(o => o.type === 'VOICE'); };
/** the VOICE operator the pages show (the shown track's sound): its index, -1 none */
A.voiceK = () => vop(C.ctx());
const vo = (/** @type {CommandCtx} */ c, a = /** @type {CommandArgs | undefined} */ (undefined)) => { const p = pt(c), k = vop(c, a); return p?.ops && k >= 0 ? p.ops[k] : null; };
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
const needsV = c => { const p = pt(c); if (!p?.ops) return null; if (hasV(c)) return null; const k = p.ops.findIndex(o => (o.type || 'OFF') === 'OFF'); return A.ofKind(c, k >= 0 ? k : 0, 'VOICE'); };
const SHOWS = ['THE VOWEL SQUARE', 'THE THROAT', 'THE CUBE'], SHOW_SHORT = ['SQUARE', 'THROAT', 'CUBE'];
const ENGINES = ['RESON', 'TUBE', 'FOF', 'CUBE', 'VOX-ML', 'SUNG', 'SINGER'], CHOIR_ENGINES = ENGINES.slice(0, 6), GLOTTIS = ['PULSE', 'WAVE'];
// STYLE (docs/VOICE-POP.md): how the singer sings. Speech.cpp's STYLES, in its order
const STYLES = ['CLASSICAL', 'POP', 'INTIMATE', 'BELT', 'SOUL', 'ROCK', 'TUNED', 'COUNTRY', 'FLAT', 'SPOKEN'];
// as whom she phrases: the way of the genre the song was written in, or as folk singers do
const herStyle = (/** @type {CommandCtx} */ c) => { const B = /** @type {any} */ (M.band), cast = /** @type {any} */ ((c.s && c.s.band) || {}).cast; return B && B.phrasingOf ? B.phrasingOf(cast && cast.voice) : 1; };
A.singerOps = (path,v) => {
  const {voiceType,breath,singRing} = M.singerRest(v);
  return Object.entries({engine:6,seng:[],voiceType,breath,singRing})
    .map(([key,x]) => O.set(path.concat(key),x));
};
// Start at the selected singer’s resting settings.
/** @param {CommandCtx} c @param {CommandArgs} a @returns {Op[]} */
const asSinger = (c,a) => {
  const path = opPath(c,a);
  const {engine,...rest} = M.singerRest(vo(c,a)?.singer);
  return [O.set(path.concat('phraseAs'),herStyle(c)),
    ...Object.entries(rest).map(([k,x]) => O.set(path.concat(k),x)),
    O.set(PP(c).concat('speech','vib'),0)];
};
const typeLen = (/** @type {Partial<Operator> | null | undefined} */ o) => M.VOICE_LEN[o && o.voiceType != null ? o.voiceType : 1];
const cm = (/** @type {number} */ v) => (+v).toFixed(1), hz = (/** @type {number} */ v) => (+v).toFixed(1) + 'Hz', dec2 = (/** @type {number} */ v) => (+v).toFixed(2);
// the singer's and the choir's numbers: id, key, label, short, tip, fmt, step
/** @type {[string, string, string, string, string, ((v: number) => string)?, number?][]} */
const NUMS = [
  ['voice.length', 'len', 'TRACT LENGTH', 'LENGTH', 'How long the throat is, in cm. Shorter sounds higher and younger', cm, 0.1],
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
  ['voice.phrasing', 'phrasing', 'PHRASING', 'PHRASING', 'How much SINGER phrases as a person does: early and late, sliding, swelling, breathing. The genre says in which way'],
  ['voice.inhale', 'inhale', 'BREATH SYNC', 'BREATHE', 'The singers breathe in together before each phrase'],
  ['voice.wavePos', 'posZ', 'WAVE POS', 'POS', 'Where in the wave cube the glottis reads'],
];
const numDef = (/** @type {typeof NUMS[number]} */ [id, key, label, short, tip, fmt, step]) => ({ id, args: { k: 'int?', value: 'num' }, label, short, noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip,
  value: opV(key, Object.assign({ fmt: fmt || ((/** @type {number} */ v) => String(Math.round(v))), step: step || 1 }, key === 'len' ? { show: (/** @type {number} */ v) => v || typeLen((A.patch().ops || [])[A.voiceK()]), map: (/** @type {number | string} */ v) => clamp(+v, 13, 19) } : key === 'singCoarse' ? { min: -48, max: 48, map: (/** @type {number | string} */ v) => clamp(Math.round(+v), -48, 48) } : key === 'singFine' ? { min: -50, max: 50, map: (/** @type {number | string} */ v) => clamp(+v, -50, 50) } : {})),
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
C.engine.hold('voice aim', { get: () => (SQ.aim), put: (/** @type {any} */ v) => { SQ.aim = v; }, passing: true });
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
const voicePath = (/** @type {CommandCtx} */ c, a = /** @type {CommandArgs | undefined} */ (undefined)) => opPath(c, a).concat('voice');
const ownId = (/** @type {string} */ key) => 'voice.own.' + (key === 'len' ? 'length' : key);
/** @param {typeof VFIELDS[number]} f @returns {CommandSpec} */
const ownDef = ([key, label, tip, step, fmt]) => ({ id: ownId(key), args: { value: 'num' }, label, short: label, noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip,
  value: { path: c => voicePath(c).concat(key), step, fmt, def: (/** @type {CommandCtx} */ c) => voiceOf(vo(c))[key],
    // (a voice not yet its own: its type's values written in first, then this one: one undo)
    prep: c => vo(c) && voi(c).voice ? [] : [O.set(voicePath(c), factoryVoice(voi(c).voiceType))] },
  gen: c => { const n = C.range(ownId(key), {}); const r0 = Number(n.min) + (Number(n.max) - Number(n.min)) * 0.5; return { value: Math.round(r0 / step) * step }; } });
C.need('voice.op', hasV, 'a VOICE operator in the sound');
// ---- a choir, member by member (M.choirOf). Its first is the sound's own singer
const most = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (vo(c, a)?.engine ?? 6) === 6 ? 8 : 4;
const sung = (/** @type {CommandArgs} */ a) => (a.sings == null || M.CHOIR_PARTS.includes(a.sings) || Math.abs(a.sings) > 8 && Math.abs(a.sings) <= 15) && (a.voice == null || !!M.SINGERS[a.voice]);
/** @param {CommandCtx} c @param {CommandArgs} a @param {ChoirMember[]} all @returns {Op[]} */
const seated = (c, a, all) => {
  const path = opPath(c, a), o = vo(c, a), one = all.length < 2, lead = all[0]?.voice ?? 0;
  if (!o) return [];
  return [...awake(c), O.set(path.concat('members'), one ? undefined : all), O.set(path.concat('choir'), all.length),
    ...(one && (o.engine ?? 6) === 6 && lead !== (o.singer ?? 0) ? [O.set(path.concat('singer'), lead), ...A.singerOps(path, lead)] : []),
    ...((o.choir > 1) !== !one ? [O.set(PP(c).concat('width'), one ? 40 : 70)] : [])];
};
/** who comes next: a part that nobody has, over the tune in the leader's own voice, under it in a lower one @param {Operator} o @param {ChoirMember[]} all @param {number} [sings] */
const beside = (o, all, sings) => {
  const has = new Set(all.map(m => m.sings)), part = sings ?? [3, 5, -8, -4, 8, -6].find(p => !has.has(p)) ?? 1, lead = o.singer ?? 0;
  return { sings: part, voice: part < 0 && (o.engine ?? 6) === 6 ? Math.min(M.SINGERS.length - 1, lead + (part === -8 ? 3 : 1)) : lead };
};
const voiceNo = 'This sound has no VOICE operator';
/** @param {CommandCtx} c */
const squareNo = c => hasV(c) ? 'The vowel square is 0 to 127 each way' : voiceNo;
// ---- the singer alone (voice.hear)
const singer = (/** @type {number} */ t) => { const tr = M.song.tracks[t]; return !!tr && tr.mode < 3 && !!A.W?.sings(tr); };
/** what is heard of it: two bars of what it sings in section K, or a short example @param {number} t @param {number} k */
A.singerPhrase = (t, k) => {
  const s = M.song, tr = (M.txPlayed?.(s) || s).tracks[t], sample = A.audition.sung(), solo = sample.tracks[0];
  const p = window.S88Edits.sceneOf(s, k)?.pats[t] ?? -1, selected = tr.patterns[p], pattern = selected?.notes.length ? selected : tr.patterns.find((/** @type {Pattern} */ q) => q.notes.length);
  Object.assign(solo, { patch: tr.patch, lang: tr.lang, vowel: M.vowelAt(s, t, k), mode: tr.mode });
  sample.pron = s.pron;
  sample.tuning = s.tuning;
  if (pattern) {
    sample.bpm = s.bpm;
    sample.key = s.key;
    sample.scale = s.scale;
    const first = Math.min(...pattern.notes.map((/** @type {Note} */ n) => n.s)), step = M._internal.DIV_STEPS[tr.div ?? 1] || 1;
    solo.div = tr.div;
    solo.patterns[0].len = Math.ceil(32 / step);
    solo.patterns[0].notes = pattern.notes.filter((/** @type {Note} */ n) => n.s < pattern.len && n.s >= first && (n.s - first) * step < 32)
      .map((/** @type {Note} */ n) => ({ ...n, s: n.s - first }));
  } else {
    // the example lies in this singer's own range
    const who = M.SINGERS[M.singerOf(tr.patch)?.singer ?? -1];
    if (who) for (const n of solo.patterns[0].notes) n.n += who.low - M.SINGERS[0].low;
  }
  return sample;
};
let singing = 0;
/** @param {number} t @param {number} k */
const hearSinger = async (t, k) => {
  const id = 'voice:' + ++singing, s = A.singerPhrase(t, k);
  if (window.S88Web) return C.exec('song.hear', { song: s, id, ms: Math.round(32 * 15000 / s.bpm + 300) });
  // A plug-in has one engine, and its preview keys sing the current pattern. Lend it the
  // same phrase, without touching the document.
  if (A.playing()) { Host.say('Stop the song first'); return false; }
  const tr = M.song.tracks[t], p = tr.cur || 0, sung = M.vowelPlayed(s).tracks[0];
  A.beside.lend(id, () => A.audition.hold(id));
  A.audition.hold(id, { t, p, pat: tr.patterns[p], play(/** @type {Song} */ song) {
    const tracks = song.tracks.slice(), patterns = tr.patterns.slice();
    if (sung?.patterns[0]) patterns[p] = sung.patterns[0];
    tracks[t] = { ...tr, patterns, vowel: 'WORDS', wordsFrom: -1, lyric: '', word: 0 };
    const sections = song.sections.map(sec => {
      if (!sec.vowel?.[t]) return sec;
      const vowel = sec.vowel.slice();
      vowel[t] = 'WORDS';
      return { ...sec, vowel };
    });
    return { ...song, tracks, sections };
  } });
  if (!A.audition.holds(id)) { C.exec('library.hush', {}); return false; }
  M.flush?.();
  const solo = s.tracks[0], step = 15000 / s.bpm * (M._internal.DIV_STEPS[solo.div ?? 1] || 1);
  for (const n of solo.patterns[0].notes) setTimeout(() => {
    if (A.audition.holds(id) && !A.playing()) C.exec('keys.hear', { t, notes: [n.n], vel: Math.round(n.v), ms: Math.round(Math.min(n.l * step, 4000)) });
  }, n.s * step);
  const end = Math.max(0, ...solo.patterns[0].notes.map((/** @type {Note} */ n) => (n.s + (n.l ?? 1)) * step));
  setTimeout(() => { if (A.beside.on === id) C.exec('library.hush', {}); }, end + 300);
  return true;
};
C.defs('sound', [
  { id: 'voice.singers', args: { k: 'int?' }, label: 'SINGERS', short: 'SINGERS', noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip: 'One singer, or a group: up to eight of SINGER, up to four of the others', value: opV('choir', { min: 1, max: 8, also: (c, a, v) => awake(c).concat([O.set(PP(c).concat('width'), v > 1 ? 70 : 40)]) }), /* (a choir stands wide) */ gen: (c, r) => ({ value: 1 + rnd(r, 8) }) },
  { id: 'voice.member', args: { i: 'int', sings: 'int?', voice: 'int?', k: 'int?' }, writes: ['tracks.*.patch'], label: 'ONE OF THE CHOIR', short: 'MEMBER', noIcon: 'a choice', requires: ['voice.op'], tip: 'What one of the choir sings, and with whose voice: the tune, a third over it, an octave under it',
    when: (c, a) => sung(a) && Number(a.i) >= 0 && Number(a.i) < (vo(c, a)?.choir ?? 1) && (vo(c, a)?.choir ?? 1) > 1, whyNot: () => 'Choose someone in the choir',
    gen: (c, r) => (vo(c)?.choir ?? 1) > 1 ? { i: rnd(r, vo(c)?.choir ?? 1), sings: M.CHOIR_PARTS[rnd(r, M.CHOIR_PARTS.length)] } : null,
    run: (c, a) => { const all = M.choirOf(vo(c, a)); return seated(c, a, all.map((m, i) => i === a.i ? { sings: a.sings ?? m.sings, voice: a.voice ?? m.voice } : m)); } },
  { id: 'voice.member.add', args: { sings: 'int?', voice: 'int?', k: 'int?' }, writes: ['tracks.*.patch'], label: 'ADD ONE TO THE CHOIR', short: 'ADD MEMBER', icon: 'plus', requires: ['voice.op'], tip: 'One more sings, with a part of their own',
    when: (c, a) => sung(a) && (vo(c, a)?.choir ?? 1) < most(c, a), whyNot: (c, a) => 'This choir can have ' + most(c, a) + ' singers', gen: () => ({}),
    run: (c, a) => { const o = vo(c, a); if (!o) return []; const all = M.choirOf(o), next = beside(o, all, a.sings); return seated(c, a, [...all, { ...next, ...(a.voice != null ? { voice: a.voice } : {}) }]); } },
  { id: 'voice.member.remove', args: { i: 'int', k: 'int?' }, writes: ['tracks.*.patch'], label: 'TAKE ONE OUT OF THE CHOIR', short: 'REMOVE MEMBER', icon: 'close', requires: ['voice.op'], tip: 'The others keep their parts',
    when: (c, a) => (vo(c, a)?.choir ?? 1) > 1 && Number(a.i) >= 0 && Number(a.i) < (vo(c, a)?.choir ?? 1), whyNot: () => 'Choose someone in the choir',
    gen: (c, r) => (vo(c)?.choir ?? 1) > 1 ? { i: rnd(r, vo(c)?.choir ?? 1) } : null,
    run: (c, a) => seated(c, a, M.choirOf(vo(c, a)).filter((_, i) => i !== a.i)) },
  { id: 'voice.type', args: { k: 'int?' }, label: 'VOICE', short: 'VOICE', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, tip: 'Who sings: bass to soprano, robot, whisper, or a character with its own range', value: opV('voiceType', { choices: () => D.VOICE_TYPES, also: (c, a, v) => {
      const o = vo(c,a), path = opPath(c,a);
      const ops = [O.set(voicePath(c,a),factoryVoice(v))];
      if (o?.len) ops.push(O.set(path.concat('len'),0));
      if (o?.engine === 6 && v < 4 && M.SINGERS[o.singer ?? 0]?.voiceType !== v) {
        const singer = [5,3,2,0][v], {breath,singRing} = M.singerRest(singer);
        for (const [key,x] of Object.entries({singer,breath,singRing}))
          ops.push(O.set(path.concat(key),x));
      }
      return ops;
    } }), /* (its values written in: THE VOICE edits them) */ gen: (c, r) => ({ value: rnd(r, D.VOICE_TYPES.length) }) },
  { id: 'voice.engine', args: { k: 'int?' }, label: 'ENGINE', short: 'ENGINE', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, tip: 'Choose how to make the voice, from a wave cube to a trained singer', value: opV('engine', { choices: () => ENGINES, also: (c, a, v) => (((vo(c, a) || /** @type {Partial<Operator>} */ ({})).seng || []).some((/** @type {number} */ x) => x >= 0) ? [O.set(opPath(c, a).concat('seng'), [])] : []).concat(v === 6 ? asSinger(c, a) : []) }), gen: (c, r) => ({ value: rnd(r, ENGINES.length) }) },
  { id: 'voice.singer', args: { k: 'int?' }, label: 'SINGER', short: 'SINGER', noIcon: 'a choice', requires: ['voice.op'], needs: needsV,
    tip: 'Choose the singing voice and its natural range', value: opV('singer', { choices: () => M.SINGERS.map(s => s.name),
      also: (c, a, v) => {
        // (whoever of a choir had the voice that is changed changes with it)
        const o = vo(c, a), all = o?.members?.length ? M.choirOf({ ...o, choir: o.members.length }).map(m => m.voice === (o.singer ?? 0) ? { ...m, voice: v } : m) : null;
        return A.singerOps(opPath(c,a),v)
          .concat([O.set(PP(c).concat('speech', 'vib'), 0)], all ? [O.set(opPath(c, a).concat('members'), all)] : []);
      } }), gen: (c, r) => ({ value: rnd(r, M.SINGERS.length) }) },
  { id: 'voice.sung', whyNot: (c, a) => c.s.tracks[a.t] ? 'Choose a track with a singer' : 'The song has tracks 1 to ' + c.s.tracks.length, args: { t: 'int', as: 'str?', most: 'int?' }, writes: ['tracks.*.patch', 'tracks.*.patterns'], label: 'SUNG', noIcon: 'for scripts', when: (c, a) => !!c.s.tracks[a.t]?.patch?.ops?.some((/** @type {any} */ o) => o && o.type === 'VOICE'), tip: 'Sing this track in the chosen style. Notes over MOST are an octave lower',
    gen: (/** @type {any} */ c) => { const t = c.s.tracks.findIndex((/** @type {any} */ x) => x.patch?.ops?.some((/** @type {any} */ o) => o && o.type === 'VOICE')); return t < 0 ? null : { t }; },
    run: (c, a) => {
      const track = c.s.tracks[a.t], as = /** @type {any} */ (M.band).PHRASINGS.indexOf(String(a.as || '').toUpperCase()), most = /** @type {number} */ (a.most);
      const pats = O.clone(track.patterns), patch = O.clone(track.patch), type = patch.ops.find((/** @type {any} */ o) => o && o.type === 'VOICE').voiceType;
      if (most > 0) for (const p of pats) for (const n of p.notes) if (n.n > most) n.n -= 12;
      const his = M.isHis(type, pats.flatMap((/** @type {any} */ p) => p.notes.map((/** @type {any} */ n) => n.n)));
      if (!M.sungIsNew()) return [];
      return [O.set(['tracks', a.t, 'patch'], M.patch(M.castSinger(patch, as < 0 ? 1 : as, patch.name === 'Lead singer, sung' ? (his ? 4 : 0) : M.singerOf(patch)?.singer ?? (his ? 4 : 0)))), ...(most > 0 ? [O.set(['tracks', a.t, 'patterns'], pats)] : [])];
    } },
  { id: 'voice.singerEngine', whyNot: c => hasV(c) ? 'The singers are 0 to 3' : voiceNo, args: { s: 'int', value: 'int' }, label: (c, a) => 'SINGER ' + ((a.s | 0) + 1) + ' ENGINE', noIcon: 'a choice', when: (c, a) => hasV(c) && (a.s | 0) >= 0 && (a.s | 0) < 4, needs: needsV, tip: (c, a) => 'How singer ' + ((a.s | 0) + 1) + ' is made, apart from the rest',
    gen: (c, r) => ({ s: rnd(r, 4), value: rnd(r, CHOIR_ENGINES.length) }), get: (c, a) => { const o = vo(c) || /** @type {Partial<Operator>} */ ({}); const e = (o.seng || [])[a.s | 0]; return e != null && e >= 0 ? e : (o.engine | 0); },
    run: (c, a) => { const o = voi(c); const s = [-1, -1, -1, -1].map((x, i) => (o.seng || [])[i] != null ? o.seng[i] : -1); const v = clamp(a.value | 0, 0, CHOIR_ENGINES.length - 1); s[a.s | 0] = v === (o.engine | 0) ? -1 : v; return O.equal(s, o.seng || [-1, -1, -1, -1]) ? [] : [O.set(opPath(c).concat('seng'), s)]; } },
  { id: 'voice.style', args: { k: 'int?' }, label: 'STYLE', short: 'STYLE', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, tip: 'How they sing, or FLAT and SPOKEN to speak the words', value: opV('style', { choices: () => STYLES, also: c => awake(c) }), gen: (c, r) => ({ value: rnd(r, 8) }) },
  { id: 'voice.glottis', args: {}, label: 'GLOTTIS', short: 'GLOTTIS', noIcon: 'a choice', requires: ['voice.op'], needs: needsV, tip: 'The voice itself. PULSE a real glottis, WAVE a wave cube', value: opV('glottis', { choices: () => GLOTTIS }), gen: (c, r) => ({ value: rnd(r, 2) }) },
  { id: 'voice.wave', args: { value: 'int' }, label: 'Glottis wave cube', short: 'Wave cube', whyNot: 'Choose Wave for the glottis first', noIcon: 'a choice', when: c => hasV(c) && (voi(c).glottis | 0) === 1, needs: c => needsV(c) || (hasV(c) && (voi(c).glottis | 0) !== 1 ? ['voice.glottis', { value: 1 }] : null), tip: 'The wave cube the glottis plays',
    gen: (c, r) => ({ value: rnd(r, D.tableSets(M.song).length) }), get: c => Math.max(0, D.tableSets(M.song).findIndex(s => s.name === (vo(c) || /** @type {Partial<Operator>} */ ({})).table)),
    run: (c, a) => { const s = D.tableSets(M.song)[a.value | 0]; return s && voi(c).table !== s.name ? [O.set(opPath(c).concat('table'), s.name)] : []; } },
  { id: 'voice.cons', args: { k: 'int?' }, label: 'CONSONANTS', short: 'CONSON', noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip: 'How strong the consonants are. For SINGER, how long they last', value: opV('cons',{ min: 0, max: 100 }), gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'voice.breath', args: { k: 'int?' }, label: 'BREATH', short: 'BREATH', noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip: 'How much breath is in the voice', value: opV('breath', { def: 10 }), gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'voice.rate', args: {}, label: 'SPEED', short: 'SPEED', noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip: 'How fast the words go by', value: sp('rate', { min: 25, max: 300, fmt: C.fmt.pct }), gen: (c, r) => ({ value: 25 + rnd(r, 276) }) },
  { id: 'voice.vib', args: { k: 'int?' }, label: 'VIB DEPTH', short: 'V DEPTH', noIcon: 'a number', requires: ['voice.op'], needs: needsV, tip: 'How wide the vibrato swings', value: sp('vib'), gen: (c, r) => ({ value: rnd(r, 101) }) },
  ...NUMS.map(numDef).map(d => d.id === 'voice.wavePos' ? Object.assign(d, { when: (/** @type {CommandCtx} */ c) => hasV(c) && (voi(c).glottis | 0) === 1, needs: (/** @type {CommandCtx} */ c) => needsV(c) || (hasV(c) && (voi(c).glottis | 0) !== 1 ? ['voice.glottis', { value: 1 }] : null) }) : d),
  { id: 'voice.square', whyNot: squareNo, args: { x: 'int', y: 'int' }, label: 'THE VOWEL SQUARE', noIcon: 'a drag', when: (c, a) => hasV(c) && a.x >= 0 && a.x <= 127 && a.y >= 0 && a.y <= 127, needs: needsV, tip: 'Click or drag to the vowel to sing toward',
    gen: (c, r) => ({ x: rnd(r, 128), y: rnd(r, 128) }),
    run: (c, a) => { const o = voi(c), P = opPath(c), x = Math.round(a.x), y = Math.round(a.y); const ops = []; if (o.pos !== x) ops.push(O.set(P.concat('pos'), x)); if ((o.posY || 0) !== y) ops.push(O.set(P.concat('posY'), y)); if (!o.vsq) ops.push(O.set(P.concat('vsq'), 100)); return ops; } },
  ...VFIELDS.map(ownDef),
  { id: 'voice.keep', outside: 'it keeps something on this computer', args: {}, label: 'SAVE THIS VOICE…', short: 'SAVE', icon: 'save', requires: ['voice.op'], needs: needsV, tip: 'Keep this voice\'s values as a voice preset of your own',
    prompt: { title: 'SAVE A VOICE', text: 'A name for this voice:', value: c => (D.VOICE_TYPES[voi(c).voiceType | 0] || 'VOICE') + ' ' + 'MINE', max: 14 }, gen: (c, r) => ({ value: 'MINE ' + rnd(r, 99) }),
    run: (c, a) => { const o = voi(c), from = D.VOICE_TYPES[o.voiceType != null ? o.voiceType : 1] || 'TENOR';
      return L.saveUser('voices', a.value, { name: a.value, cat: 'USER', type: o.voiceType != null ? o.voiceType : 1, about: 'Your voice, made from ' + from, voice: A.clone(voiceOf(o)) }).then(() => { Host.say('Saved the voice ' + a.value); return null; }); } },
  { id: 'voice.hear', outside: 'it is heard, on an engine of its own', args: { t: 'int?', k: 'int?' }, label: 'HEAR THE SINGER', icon: 'speaker', goes: true, writes: [], words: ['sing', 'audition', 'listen'], next: () => [{ command: 'library.hush', args: {}, why: 'Stop hearing it' }],
    tip: 'Hear the singer of a track alone: two bars of what it sings in a section, or a short example where nothing is written yet', when: (c, a) => singer(a.t ?? c.t), whyNot: 'Choose a track that sings', gen: c => ({ t: c.t }),
    run: (c, a) => hearSinger(a.t ?? c.t, a.k ?? U.arrange.at) },
  // (the third panel's three tabs; U.voiceThroat holds which: 0 the vowel square, 1 the throat, 2 the cube)
  { id: 'voice.aim', args: {}, label: 'AIM', icon: 'bullseye', on: () => SQ.aim, requires: ['voice.op'], needs: needsV, tip: () => SQ.aim ? 'Click in the square to add points, here again when done' : 'Aim a path. Each click in the square adds a point to sing through', gen: () => ({}),
    run: () => { SQ.aim = !SQ.aim; if (!SQ.aim) Host.say('The path: done aiming'); } },
  { id: 'voice.aimPoint', whyNot: squareNo, args: { x: 'int', y: 'int' }, label: 'A POINT OF THE PATH', icon: 'bullseye', when: (c, a) => hasV(c) && a.x >= 0 && a.x <= 127 && a.y >= 0 && a.y <= 127, needs: needsV, tip: 'Add a point to the path the vowel moves along', gen: (c, r) => ({ x: rnd(r, 128), y: rnd(r, 128) }),
    run: (c, a) => { const o = voi(c), m = /** @type {VoicePath} */ (isPath(o.morph) ? O.clone(o.morph) : { on: 1, from: { x: o.pos || 0, y: o.posY || 0, z: 0 }, stages: [], loop: 0 });
      if (!m.stages.length) m.from = { x: o.pos || 0, y: o.posY || 0, z: 0 }; if (m.stages.length >= 8) return [];
      m.stages.push({ x: Math.round(a.x), y: Math.round(a.y), z: 0, time: 400, sync: 0 }); m.on = 1;
      const ops = [O.set(morphPath(c), m)]; if (!o.vsq) ops.push(O.set(opPath(c).concat('vsq'), 100)); return ops; } },
  { id: 'voice.pathOn', whyNot: c => hasV(c) ? 'Draw a path first' : voiceNo, args: {}, label: 'PATH ON', icon: 'power', when: c => !!morphOf(c), needs: needsPath, on: c => !!(morphOf(c) || {}).on, tip: 'The path on or off. It starts again at each note', gen: () => ({}), run: c => [O.set(morphPath(c).concat('on'), pathOf(c).on ? 0 : 1)] },
  { id: 'voice.pathLoop', whyNot: c => hasV(c) ? 'Draw a path first' : voiceNo, args: { value: 'int' }, label: 'AT THE END', noIcon: 'a choice', when: c => !!morphOf(c), needs: needsPath, tip: 'At the end of the path stop, start again, or go back and forth', gen: (c, r) => ({ value: rnd(r, 3) }), get: c => { const m = morphOf(c); return m ? m.loop | 0 : 0; }, run: (c, a) => [O.set(morphPath(c).concat('loop'), clamp(a.value | 0, 0, 2))] },
  { id: 'voice.leg', whyNot: c => morphOf(c) ? 'The path has no such leg' : 'Draw a path first', args: { k: 'int', steps: 'int' }, label: 'DRAG A LEG', noIcon: 'a drag', when: (c, a) => !!morphOf(c) && !!pathOf(c).stages[a.k], needs: needsPath, tip: 'Drag across to make this leg of the path longer or shorter', gen: (c, r) => { const x = legArgs(c, r); return x ? Object.assign(x, { steps: rnd(r, 7) - 3 }) : null; },
    run: (c, a) => { const st = pathOf(c).stages[a.k]; return [O.set(morphPath(c).concat('stages', a.k, 'time'), clamp(Math.round(((st.time || 400) * Math.pow(1.06, a.steps)) / 10) * 10, 10, 20000))]; } },
  { id: 'voice.pathClear', whyNot: c => hasV(c) ? 'The path has no points' : voiceNo, args: {}, label: 'CLEAR THE PATH', icon: 'init', when: c => !!morphOf(c) && pathOf(c).stages.length > 0, tip: 'Remove every point of the path', gen: () => ({}), run: c => { SQ.aim = false; return [O.set(morphPath(c).concat('stages'), []), O.set(morphPath(c).concat('on'), 0)]; } },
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
A.voiceWideOp = (/** @type {Patch} */ pt) => { const k = U.voiceWide; return k != null && k >= 0 && U.voiceWideT === U.track && pt === A.patch() && pt.ops?.[k] && pt.ops[k].type === 'VOICE' ? k : -1; };
})();
