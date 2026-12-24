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
A.popToggle = (/** @type {string} */ id) => { U.pop = U.pop === id ? null : id; };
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
A.soundOp = opOf;
// (57.9) a modelled kind's shape: the operator sound an operator was last loaded from (OPERATOR SOUNDS, or KEEP), by
// the sound it is in and the operator (U.opFrom). Its radar's dotted outline is that sound's shape; none, or one of
// another kind, and it is the kind's own defaults, where a new operator of the kind starts
const opFromKey = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => PP(c).join('.') + '.' + k;
A.opFromSet = (/** @type {number} */ k, /** @type {string} */ name) => { const key = opFromKey(C.ctx(), k); if (name) U.opFrom[key] = name; else delete U.opFrom[key]; };
/** @type {(k: number) => { name: string, op: Partial<Operator> }} */
A.opRef = k => {
  const c = C.ctx(), o = opOf(c, k), ty = (o && o.type) || 'OFF', name = U.opFrom[opFromKey(c, k)] || '';
  const it = name && A.presetPicker ? A.presetPicker({ for: 'op', op: k }).items.find((/** @type {PresetItem} */ q) => q.name === name && q.rec && q.rec.op && q.rec.op.type === ty) : null;
  if (it) return { name, op: /** @type {Partial<Operator>} */ (it.rec.op) };
  /** @type {Record<string, unknown>} */ const def = {}; for (const key of Object.keys(OPF)) def[key] = f(OPF, key)[3];
  return { name: '', op: /** @type {Partial<Operator>} */ (Object.assign(def, D.opDefaults, M.opTypeDefaults ? M.opTypeDefaults(ty) : {})) };
};
// (an operator's MANGLE chain: the mangle commands, notes.js)
// an operator's MANGLE tab (docs/STELLATE88.md 30): any operator that sounds, on a pitched track (a pad is one note already)
const chainOk = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => !c.drum && !!opOf(c, k) && (opOf(c, k).type || 'OFF') !== 'OFF';
A.opChainOk = chainOk;
// the tab an operator's card shows: its SOUND, or its MANGLE chain
/** @type {(c: CommandCtx, k: number) => 'MANGLE' | 'SOUND'} */
const tabOf = (c, k) => chainOk(c, k) && (U.opTab || {})[k] === 'MANGLE' ? 'MANGLE' : 'SOUND';
A.opTabOf = tabOf;
// an operator's fields and the voice's: label, range, default, format, what it does
/** @type {Record<string, SoundField>} */
const OPF = {
  wave: ['WAVE', 0, 38, 0, null, 'Waveform'], ratio: ['RATIO', 0, D.RATIOS.length - 1, 3, null, 'Pitch as a ratio to the note. x 2 is an octave up'],
  fine: ['FINE', -50, 50, 0, C.fmt.signed, 'Fine tune, cents'], hz: ['HZ', 10, 8000, 440, null, 'A fixed pitch, in hertz'], level: ['LEVEL', 0, 100, 100, null, 'Level, or modulation amount'],
  fb: ['FB', 0, 100, 0, null, 'Feedback, from sine towards saw and noise'], pos: ['POS', 0, 127, 0, null, 'Position in the wavetable, or brightness'],
  posY: ['Y', 0, 127, 0, null, 'Position along Y'], posZ: ['Z', 0, 127, 0, null, 'Position along Z'], unison: ['UNI', 1, 8, 1, null, 'Unison voices'],
  detune: ['SPRD', 0, 100, 12, null, 'Unison detune'], pan: ['PAN', -100, 100, 0, C.fmt.pan, 'Pan'], vel: ['VEL', 0, 100, 50, null, 'Velocity sensitivity'],
  pw: ['PW', 5, 95, 50, C.fmt.pct, 'Pulse width'], bend: ['BEND', -100, 100, 0, null, 'Pitch bend from the mod envelope'], damp: ['DAMP', 0, 100, 50, null, 'How quickly the string dies away'],
  rrMode: ['PLAY', 0, 3, 1, null, 'Which take each hit plays'], start: ['START', 0, 100, 0, C.fmt.pct, 'Start point'], rev: ['REVERSE', 0, 1, 0, null, 'Play backwards'],
  keytrack: ['KEYS', 0, 1, 1, null, 'Pitch follows the keys'], fixed: ['FIXED', 0, 1, 0, null, 'A fixed pitch instead of a ratio'],
  voiceType: ['SINGER', 0, 12, 1, null, 'Singer: BASS to SOPRANO, ROBOT, WHISPER, or a character (CHILD, OLD MAN, OLD WOMAN, GIANT, CHIPMUNK, DIVA, MONK)'], choir: ['CHOIR', 1, 4, 1, null, 'Number of singers, 1 to 4'],
  harmony: ['SING', 0, 4, 0, null, 'What the choir sings: unison, octaves, fifths, a triad or spread'], vowel: ['VOWEL', -100, 100, 0, C.fmt.signed, 'Shift the vowels'],
  cons: ['CONS', 0, 100, 100, null, 'Consonant strength'], breath: ['BREATH', 0, 100, 10, null, 'Breath noise'], snap: ['SNAP', 0, 100, 50, null, 'Attack and noise'],
  // section 31
  sub: ['SUB', 0, 100, 0, null, 'A square an octave under the wave'], dens: ['DENSITY', 0, 100, 50, null, 'How many clicks a second'],
  pmod: ['PITCH MOD', 0, 200, 100, C.fmt.pct, 'How far the pitch routes move this operator. 100% is all of it'],
  // SAMPLE (section 31): a transpose in semitones; the key it plays at its own pitch; which slice of a chop it plays
  coarse: ['COARSE', -48, 48, 0, C.fmt.signed, 'Transpose, in semitones'], singCoarse: ['COARSE', -48, 48, 0, C.fmt.signed, 'Transposes the singers, in semitones'],
  singFine: ['FINE', -50, 50, 0, C.fmt.signed, 'Tunes the singers, in cents'], root: ['ROOT', -1, 127, -1, M.noteName, 'The key that plays the sample at its own pitch. Double-click: the sample\'s own'],
  // section 62: a crossfade over the loop's end
  xfade: ['XFADE', 0, 1000, 0, C.fmt.ms, 'A crossfade over the loop\'s end, in ms'],
  // (docs/CUBE.md part two) a cube operator: the path that moves its point, its read rule, its circles, its origin
  drive: ['PATH', 0, 4, 0, null, 'Which of the sound\'s paths moves this cube\'s point, X, Y and Z at once. 0: none'],
  rule: ['READ', 0, 1, 0, null, 'MIX blends the frames around the point. STEP plays the nearest frame alone'],
  wrapX: ['WRAP X', 0, 1, 0, null, 'X as a circle: past the last frame it comes round to the first'],
  wrapY: ['WRAP Y', 0, 1, 0, null, 'Y as a circle: past the last frame it comes round to the first'],
  wrapZ: ['WRAP Z', 0, 1, 0, null, 'Z as a circle: past the last frame it comes round to the first'],
  originX: ['ORIGIN X', -127, 127, 0, C.fmt.signed, 'Moves the whole cube\'s reading place along X, under the point'],
  originY: ['ORIGIN Y', -127, 127, 0, C.fmt.signed, 'Moves the whole cube\'s reading place along Y, under the point'],
  originZ: ['ORIGIN Z', -127, 127, 0, C.fmt.signed, 'Moves the whole cube\'s reading place along Z, under the point'],
};
// a SAMPLE operator's ROOT as it plays (its own, or the sample's), and its slice choice as a list: WHOLE, BY KEY, 1, 2 ...
A.sampleRoot = (/** @type {Operator | null | undefined} */ op) => op && op.root >= 0 ? op.root : ((M.samples || [])[M.sampleOf ? M.sampleOf(op || {}) : 0] || /** @type {Partial<Sample>} */ ({})).root || 60;
A.sliceOpts = (/** @type {Operator | null | undefined} */ op) => ['WHOLE', 'BY KEY'].concat(Array.from({ length: ((op && op.slices) || []).length }, (_, i) => 'SLICE ' + (i + 1)));
const sliceIndex = (/** @type {Operator} */ op) => op.slice === -2 ? 1 : op.slice >= 0 ? op.slice + 2 : 0;
A.sliceIndex = sliceIndex;
/** @type {Record<string, SoundField>} */
const ENVF = { a: ['A', 0, 10000, 2, C.fmt.ms, 'Attack time'], d: ['D', 1, 10000, 400, C.fmt.ms, 'Decay time'], s: ['S', 0, 100, 80, C.fmt.pct, 'Sustain level'], r: ['R', 1, 10000, 300, C.fmt.ms, 'Release time'] };
// The voice controls, automation curves and host must agree on the range.
/** @param {string} id @param {string} label @param {string} tip @returns {SoundField} */
function trackField(id,label,tip) {
  const param=M.TRACK_PARAMS.find(p=>p.id===id);
  if (!param) throw Error('Missing track parameter '+id);
  const {min,max,def}=param;
  return [label,min,max,def,min<0?C.fmt.signed:null,tip];
}
/** @type {Record<string, SoundField>} */
const PF = {
  glide: ['GLIDE', 0, 1000, 0, C.fmt.ms, 'Glide time'], glideMode: ['WHEN', 0, 2, 0, null, 'Glide always, on overlapping notes, or on notes marked slide'],
  gain: ['TRIM', -24, 24, 0, null, 'Decibels that bring this sound level with the others'],
  keep: ['KEEP', 0, 1, 0, null, 'A new note plays the voice as it stands, with what is still charged in it, and not a fresh one'],
  priority: ['PRIORITY', 0, 2, 0, null, 'Which held key a MONO track plays'], again: ['AGAIN', 0, 1, 0, null, 'A key played under a held one starts the envelopes again'],
  voices: ['VOICES', 0, 32, 0, null, 'How many notes a POLY track plays at once, its voices taken in turn. 0 is all of them'],
  accent: ['ACCENT', 0, 100, 50, C.fmt.pct, 'Accent amount: louder, with a sharper filter envelope'], filter: ['FILTER', 0, (M.FILTERS || []).length - 1 || 6, 1, null, 'Filter type'], fshape: ['SHAPE', 0, 127, 64, null, 'What it does is the filter type\'s'],
  filter2: ['FILTER 2', 0, (M.FILTERS || []).length - 1 || 6, 0, null, 'A second filter, after the drive. The first then comes before it'], cut2: ['CUT 2', 0, 127, 127, null, 'The second filter\'s cutoff'],
  res2: ['RES 2', 0, 127, 0, null, 'The second filter\'s resonance'], fenv2: ['ENV 2', -127, 127, 0, C.fmt.signed, 'How far the filter envelope moves the second filter'],
  fshape2: ['SHAPE 2', 0, 127, 64, null, 'What it does is the second filter type\'s'], push: ['PUSH', -24, 24, 0, C.fmt.signed, 'Decibels from the first filter into the drive. At DRIVE 0 it does nothing'],
  cut: trackField('cutoff','CUT','Cutoff'),
  res: trackField('res','RES','Resonance'), fenv: trackField('env','ENV','Filter envelope amount'), drive: trackField('drive','DRIVE','Drive into the filter'),
  keytrack: ['KEY', 0, 100, 30, C.fmt.pct, 'Filter key tracking'], level: ['LEVEL', 0, 100, 90, null, 'Voice level'], width: ['WIDE', 0, 100, 30, C.fmt.pct, 'Stereo width'],
  panMode: ['PAN', 0, 3, 0, null, 'How voices spread across the stereo field'], bits: ['BITS', 8, 16, 16, null, 'The voice\'s word, 8 to 16 bits. Fewer bits, more grit'], rate: ['RATE', 0, 3, 0, null, 'The voice\'s own clock. Lower rates sound like a sample pitched down'],
  law: ['LAW', 0, 1, 0, null, 'COMPAND keeps quiet tails clean at low BITS, as old samplers did'],
  choke: ['CHOKE', 0, 4, 0, null, 'Pads in the same choke group cut each other off'], age: trackField('age','AGE','Drift, wobble and noise'),
  board: ['BOARD', 0, 100, 0, C.fmt.pct, 'The short resonance of the instrument body, before room reverb'],
  hammerNoise: ['HAMMER', 0, 100, 0, C.fmt.pct, 'Short wash after a piano strike. Raise Board and Strings to hear it'],
  sympathy: ['STRINGS', 0, 100, 0, C.fmt.pct, 'Open strings ring together when a key or the sustain pedal lifts the dampers'],
  handling: ['CONTACT NOISE', 0, 100, 50, C.fmt.pct, 'Player texture from fretted string movement, bow friction and reed key changes'],
  player: ['PLAYER', 0, 100, 0, C.fmt.pct, 'How the preceding gesture changes touch, bow direction and breath. Zero follows the written controls alone.'],
  slop: ['CARDS', 0, 100, 15, null, 'How much each voice differs from the others. 0 is exact'],
};
/** the voice settings that are one of a few: their choices @type {Record<string, () => any[]>} */
const PF_CHOICES = { filter: () => D.filterOpts(), filter2: () => D.filterOpts(), glideMode: () => D.GLIDE_MODES, priority: () => ['LAST KEY', 'LOWEST KEY', 'HIGHEST KEY'], panMode: () => M.PANMODES || ['CENTRE'], rate: () => D.DAC_RATES, law: () => D.DAC_LAWS };
/** @type {(T: Record<string, SoundField>, key: string) => SoundField} */
const f = (T, key) => T[key] || [key.toUpperCase(), 0, 100, 0, null, key];
// a field's widget options, its value from the song
/** @template {object} [X={}] @param {number} k @param {string} key @param {X} [extra] @returns {SoundBind & X} */
const opBind = (k, key, extra = /** @type {X} */ ({})) => { const [label, min, max, def, fmt] = f(OPF, key); return /** @type {SoundBind & X} */ (Object.assign(C.bind('op.value', { k, key }), { label, min, max, def, fmt }, extra)); };
/** @template {object} [X={}] @param {string} where @param {number} k @param {string} key @param {X} [extra] @returns {SoundBind & { lw: number } & X} */
const envBind = (where, k, key, extra = /** @type {X} */ ({})) => { const [label, min, max, def, fmt] = f(ENVF, key); return /** @type {SoundBind & { lw: number } & X} */ (Object.assign(C.bind('env.value', { where, k, key }), { label, min, max, def, fmt, lw: 14 }, extra)); };
/** @template {object} [X={}] @param {string} key @param {X} [extra] @returns {SoundBind & X} */
const pBind = (key, extra = /** @type {X} */ ({})) => { const [label, min, max, def, fmt] = f(PF, key); return /** @type {SoundBind & X} */ (Object.assign(C.bind('patch.value', { key }), { label, min, max, def, fmt }, extra)); };
// an operator of a kind: the defaults the kind wants, as the whole operator
const withKind = (/** @type {Operator} */ op, /** @type {string} */ ty) => {
  const o = O.clone(op); o.type = ty;
  for (const [k, v] of Object.entries(D.opDefaults)) if (o[k] === undefined) o[k] = O.clone(v);
  if (ty === 'TABLE' && !o.morph) o.morph = D.newMorph();
  if (ty === 'DRUM' && o.env) { o.env.a = 0; o.env.s = 0; }
  if (ty === 'PLUCK' || ty === 'DRUM') o.wave = Math.min(o.wave || 0, ty === 'PLUCK' ? 3 : 11);
  if (M.KINDS[ty]) { if (op.type !== ty) Object.assign(o, M.opTypeDefaults(ty)); o.wave = Math.min(o.wave || 0, M.KINDS[ty].models.length - 1); o.unison = 1; delete o.chorus; } // (spec 57: a kind starts at its own knobs; its wave is its model; one voice)
  if (ty === 'VOICE' && op.type !== 'VOICE' && M.SING_DEFAULTS) { o.engine = M.SING_DEFAULTS.engine; o.breath = M.SING_BREATH; delete o.seng; } // (a new singer sings the default, SUNG, at BREATH's middle: docs/VOICE.md 6.1)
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
A.opUnison = unisonOk;
// ---- MORPH (roadmap 14.8): OFF, ENV (an envelope on one axis of a TABLE operator's point: op.morph.env, depth, axis) or
// AUTO (the AUTOMORPH path, set on TABLE). op.morph.mode missing is AUTO (every song before 14.8)
const MORPH_MODES = ['OFF', 'ENV', 'AUTO'], AXES = ['X', 'Y', 'Z'];
const morphMode = (/** @type {Partial<Operator> | null | undefined} */ op) => !op || !op.morph || !op.morph.on ? 0 : op.morph.mode === 'ENV' ? 1 : 2;
const tableSetOf = (/** @type {Partial<Operator>} */ op) => D.tableSets(M.song).find(s => s.name === (op.table || 'SAW')) || null;
const morphEnvOf = (/** @type {Partial<Operator>} */ op) => { const m = op.morph || /** @type {Partial<Morph>} */ ({}); return { env: Object.assign({ a: 0, d: 2000, s: 40, r: 300 }, m.env || {}), depth: m.depth != null ? m.depth : 100, axis: Math.max(0, AXES.indexOf(m.axis || 'Z')) }; };
// what moves each axis of operator k (written beside it): the routes to TABLE X, Y and Z by their sources, MORPH's envelope, the automorph
/** @type {Record<string, string>} */
const SRC_SHORT = { 'MOD ENV': 'ENV', 'LFO 1': 'LFO1', 'LFO 2': 'LFO2', 'LFO 3': 'LFO3', 'LFO 4': 'LFO4', 'GLOBAL LFO': 'GLFO', VELOCITY: 'VEL', KEY: 'KEY', 'MOD WHEEL': 'WHEEL', RANDOM: 'RND', 'AMP ENV': 'AMP', LANE: 'LANE', SINGER: 'SING', 'RELEASE VEL': 'RVEL', PRESSURE: 'PRES', SLIDE: 'SLIDE' };
const axisDrivers = (/** @type {Patch} */ pt, /** @type {number} */ k) => {
  const op = (pt.ops || [])[k] || /** @type {Partial<Operator>} */ ({}), out = /** @type {string[][]} */ ([[], [], []]);
  for (const m of pt.mod || []) {
    const a = ['TABLE X', 'TABLE Y', 'TABLE Z'].indexOf(M.destId(m.dst)); if (a < 0 || !m.amt) continue;
    const s = typeof m.src === 'number' ? M.MOD_SRCS[m.src] : m.src; if (s && s !== 'OFF' && !out[a].includes(SRC_SHORT[s] || s)) out[a].push(SRC_SHORT[s] || s);
  }
  const mm = morphMode(op);
  if (mm === 1 && morphEnvOf(op).depth) out[morphEnvOf(op).axis].unshift('MORPH');
  if (mm === 2) for (let a = 0; a < 3; ++a) out[a].unshift('AUTO');
  return out.map(l => l.join('+'));
};
// needs (the walk's way in): an operator whose MORPH is ENV, else a TABLE operator's MORPH set to ENV, else a TABLE operator
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} */
const morphEnvNeeds = c => { const ops = /** @type {Operator[]} */ ((c.tr && c.tr.patch && c.tr.patch.ops) || []);
  if (ops.some(o => morphMode(o) === 1)) return null; const k = ops.findIndex(o => o && o.type === 'TABLE');
  return k >= 0 ? ['op.morphMode', { k, value: 1 }] : ['op.kind', { k: 0, type: 'TABLE' }]; };
/** a sound that goes on the pad in front, not on the track @param {CommandCtx} c @param {any} w */
const onPad = (c, w) => c.drum && !!w.patch && !w.host && !w.rack;
/** why a sound cannot be put on the track, or '' @param {CommandCtx} c @param {CommandArgs} a */
const putIssue = (c, a) => { const w = a.sound; if (!w || !(w.patch || w.kit || w.clips || w.host || w.built)) return 'There is no sound to put there';
  return w.patch && !Array.isArray(w.patch.ops) || w.kit && !Array.isArray(w.kit) || w.clips && !Array.isArray(w.clips) ? 'That is not a sound' : w.built && !window.S88Hosts.soundOps(c.s, c.t, w).length ? 'The song holds 64 designs, and has them all' : ''; };
/** four operators, whatever a sound was written with @param {any} p @returns {any} */
const four = p => { const q = p ? O.clone(p) : D.initPatch(); q.ops = Array.isArray(q.ops) ? q.ops : []; while (q.ops.length < 4) q.ops.push({ type: 'OFF', level: 0 }); return q; };
C.defs('sound', [
  { id: 'sound.name', args: {}, label: 'SOUND NAME', noIcon: 'text', tip: 'Sound name', value: { path: c => PP(c).concat('name') }, gen: (c, r) => ({ value: 'SOUND ' + rnd(r, 99) }) },
  { id: 'menu.soundPreset', screen: 'It opens a list on the page', args: { open: 'fn?' }, label: 'PRESETS', short: 'PRESET', icon: 'star', tip: c => c.drum ? 'Load a drum kit' : 'Load a preset sound', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'menu.opPreset', screen: 'It opens a list on the page', args: { k: 'int', open: 'fn?' }, label: 'OPERATOR SOUNDS', icon: 'star', when: (c, a) => { const o = opOf(c, a.k); return !!o && o.type !== 'OFF'; }, whyNot: 'Choose a kind first', tip: (c, a) => { const o = opOf(c, a.k); return 'Sounds for ' + (o ? o.type : 'this kind') + ', loaded into operator ' + OPN[a.k] + ' alone'; }, gen: (c, r) => ({ k: rnd(r, 4) }), run: (c, a) => { U.op = a.k; if (a.open) a.open(); } },
  { id: 'menu.padSound', screen: 'It opens a list on the page', args: { open: 'fn?' }, label: 'PAD SOUND', short: 'PAD SOUND', icon: 'oDRUM', requires: ['drum'], tip: () => 'Load a drum sound into pad ' + (U.pad + 1), gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'sound.init', args: {}, label: 'INIT', short: 'INIT', icon: 'init', tip: c => c.drum ? 'Reset this pad to a plain saw' : 'Reset to a plain saw', gen: () => ({}),
    run: c => { const p = D.initPatch(); if (c.drum) p.note = (patchOf(c) || /** @type {Partial<Patch>} */ ({})).note || 36 + U.pad; Host.say('Init ' + (c.drum ? 'pad ' + (U.pad + 1) : c.tr.name)); return [O.set(PP(c), p)]; } },
  // a whole sound, whatever it is: a patch, a kit, clips, a studio, a rack built from its script. What the track had of the others goes,
  // and it is made the kind of track the sound wants. A patch on a DRUMS track goes on the pad in front, which keeps its note
  { id: 'sound.put', args: { sound: 'obj', name: 'str?', lyric: 'str?', kept: 'obj?', card: 'bool?' }, writes: ['tracks', 'micro', 'tables', 'machine'], label: (c, a) => a.name ? 'LOAD ' + String(a.name).toUpperCase() : 'PUT A SOUND ON THE TRACK', noIcon: 'a script',
    when: (c, a) => !!c.tr && !putIssue(c, a), whyNot: (c, a) => c.tr ? putIssue(c, a) : 'No track', tip: 'Put a whole sound on the track: a patch, a drum kit, clips, a studio or a rack',
    gen: (c, r) => ({ sound: { patch: Object.assign(D.initPatch(), { cut: rnd(r, 128) }) }, name: 'SOUND ' + rnd(r, 99) }),
    run: (c, a) => {
      const w = a.sound, T = ['tracks', c.t], set = (/** @type {string} */ k, /** @type {any} */ v) => O.equal(/** @type {any} */ (c.tr)[k], v) ? [] : [O.set(T.concat(k), v)];
      if (onPad(c, w)) { const was = patchIn(c); return [O.set(PP(c), Object.assign(O.clone(w.patch), { note: was.note, choke: was.choke, strip: was.strip }, a.name ? { name: String(a.name).slice(0, 24) } : {}))].map(o => { for (const k of ['note', 'choke', 'strip']) if (/** @type {any} */ (o).value[k] === undefined) delete /** @type {any} */ (o).value[k]; return o; }); }
      return window.S88Hosts.soundOps(c.s, c.t, w).concat(a.name ? set('name', String(a.name).slice(0, 24)) : [], a.kept ? set('kindWas', a.kept) : [],
        a.lyric && !String(c.tr.lyric || '').trim() ? set('lyric', String(a.lyric)) : [], a.card && !(c.s.machine && c.s.machine.gm) ? [O.set(['machine'], { ...(c.s.machine || {}), gm: 1 })] : []); } },
  { id: 'menu.sounds', screen: 'It opens a list on the page', args: { open: 'fn?' }, label: 'TRACK SOUNDS', icon: 'pSound', tip: 'Other sounds this track can switch to where a section starts', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'sound.add', args: {}, label: 'ADD A TRACK SOUND', icon: 'plus', when: c => !!c.tr && ((c.tr.sounds || []).length < (M.MAX_SOUNDS || 15)), tip: 'Add a copy of this sound to the track, then change it: a section can switch back',
    gen: () => ({}), run: c => E.addSound(c.s, c.t) },
  { id: 'sound.edit', args: { p: 'int' }, label: (c, a) => { const pr = (c.tr.sounds || [])[a.p - 1]; return pr ? 'EDIT SOUND ' + (a.p + 1) + ' · ' + pr.name : 'EDIT A TRACK SOUND'; }, icon: 'pSound', when: (c, a) => !!(c.tr.sounds || [])[a.p - 1],
    tip: 'Bring this sound to the front to edit it. The song still plays the same',
    gen: (c, r) => { const n = (c.tr.sounds || []).length; return n ? { p: 1 + rnd(r, n) } : null; }, run: (c, a) => E.editSound(c.s, c.t, a.p) },
  { id: 'sound.remove', args: { p: 'int' }, label: (c, a) => { const pr = (c.tr.sounds || [])[a.p - 1]; return pr ? 'REMOVE SOUND ' + (a.p + 1) + ' · ' + pr.name : 'REMOVE A TRACK SOUND'; }, icon: 'trash', when: (c, a) => !!(c.tr.sounds || [])[a.p - 1],
    tip: 'Remove this track sound. The sections that chose it keep the sound before',
    gen: (c, r) => { const n = (c.tr.sounds || []).length; return n ? { p: 1 + rnd(r, n) } : null; }, run: (c, a) => E.removeSound(c.s, c.t, a.p) },
  { id: 'sound.keep', args: {}, label: 'SAVE', short: 'SAVE', icon: 'save', tip: 'Save this sound to the library as a user preset', prompt: { title: 'SAVE AS A USER PRESET', text: 'A name for the user preset:', value: c => patchIn(c).name, max: 14 }, gen: (c, r) => ({ value: 'MINE ' + rnd(r, 99) }),
    run: (c, a) => L.saveUser('patches', a.value, { name: a.value, cat: c.drum ? 'DRUM' : 'USER', patch: A.clone(Object.assign({}, patchOf(c), { name: a.value })) }).then(() => { Host.say('Saved ' + a.value + ' as a user preset'); return null; }) },
  { id: 'menu.trackKind', screen: 'It opens a list on the page', args: { open: 'fn?' }, label: 'KIND', noIcon: 'a word', tip: 'What kind of track this is: POLY, MONO, DRUMS or AUDIO', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'track.mode', args: { v: 'int' }, label: 'TRACK KIND', noIcon: 'its label', short: (c, a) => ['POLY', 'MONO', 'DRUMS', 'AUDIO'][a.v], icon: (c, a) => ['mPOLY', 'mMONO', 'mDRUMS', 'mAUDIO'][a.v], on: (c, a) => c.tr.mode === [0, 1, 3, 4][a.v] || (a.v === 1 && c.tr.mode === 2),
    tip: (c, a) => ['Poly: up to eight voices', 'Mono: one note at a time, with glide', 'Drums: eight pads or more, each with its own sound', 'Audio: clips of recorded audio on the bars'][a.v], gen: (c, r) => ({ v: rnd(r, 4) }),
    run: (c, a) => { const m = [0, 1, 3, 4][a.v], T = ['tracks', c.t], ops = /** @type {Op[]} */ ([]); if (c.tr.mode === m) return []; if (m === 4 && !Array.isArray(c.tr.clips)) ops.push(O.set(T.concat('clips'), [])); if (m === 3 && !c.tr.kit) ops.push(O.set(T.concat('kit'), A.INIT.kit())); if (m !== 3 && !c.tr.patch) ops.push(O.set(T.concat('patch'), D.initPatch())); /* (a drum track has no patch of its own) */ ops.push(O.set(T.concat('mode'), m)); if (m === 3) ops.push(O.set(T.concat('follow'), 'OFF')); else if ((c.tr.follow || 'OFF') === 'OFF' && c.tr.mode === 3) ops.push(O.set(T.concat('follow'), 'DEGREE')); A.selectPad(0); Host.say(c.tr.name + ' is now ' + D.MODE_NAME(m)); return ops; } },
  { id: 'sound.pad', args: { pad: 'int' }, label: 'A PAD', icon: 'mDRUMS', when: (c, a) => c.drum && a.pad >= 0 && a.pad < M.padsOf(c.tr), tip: (c, a) => 'Edit pad ' + (a.pad + 1) + ', ' + (((c.tr.kit || [])[a.pad]) || {}).name + ', MIDI note ' + (36 + a.pad), gen: (c, r) => ({ pad: rnd(r, M.padsOf(c.tr)) }),
    run: (c, a) => { A.selectPad(a.pad); M.liveNoteOn(c.t, 36 + a.pad, 110); setTimeout(() => M.liveNoteOff(c.t, 36 + a.pad), 150); } },
  { id: 'pop.open', args: { id: 'str' }, label: 'OPEN', icon: 'more16', tip: 'Open', gen: (c, r) => ({ id: ['kind0', 'kind1', 'kind2', 'kind3'][rnd(r, 4)] }), run: (c, a) => { A.popToggle(a.id); } },
  { id: 'pop.close', args: {}, label: 'CLOSE', icon: 'windowClose', when: () => !!U.pop, needs: () => ['pop.open', { id: 'kind' + (U.op | 0) }], tip: 'Close', gen: () => ({}), run: () => { U.pop = null; } },
  // the voices of one sound together: where they are blended, what one does to another, and another track heard by one
  { id: 'sound.blend', args: { x: 'num', y: 'num' }, label: 'BLEND THE VOICES', short: 'BLEND', noIcon: 'a pad', requires: ['track', '!drum'], tip: 'Where between its four voices the sound is: 0, 0 is voice 1; 100, 0 voice 2; 0, 100 voice 3; 100, 100 voice 4',
    gen: (c, r) => ({ x: rnd(r, 101), y: rnd(r, 101) }), run: (c, a) => { const T = ['tracks', c.t], v = (/** @type {number} */ n) => clamp(Math.round(+n || 0), 0, 100); return [...(c.tr.vecOn ? [] : [O.set(T.concat('vecOn'), 1)]), O.set(T.concat('vecX'), v(a.x)), O.set(T.concat('vecY'), v(a.y))]; } },
  { id: 'sound.blended', args: {}, label: 'BLENDED', noIcon: 'its label', requires: ['track', '!drum'], on: c => !!c.tr.vecOn, tip: 'Blend the voices by one point, or leave each at its own level', gen: () => ({}), run: c => [O.set(['tracks', c.t, 'vecOn'], c.tr.vecOn ? 0 : 1)] },
  { id: 'sound.join', args: { from: 'int', to: 'int', mode: 'int', amt: 'num' }, label: 'JOIN TWO VOICES', short: 'JOIN', noIcon: 'a script', when: (c, a) => !!opOf(c, a.from) && !!opOf(c, a.to) && a.from !== a.to && a.mode >= 0 && a.mode <= 6, whyNot: 'Two different voices of the sound, and a way from 0 to 6',
    tip: 'One voice works on another: 0 not at all, 1 bends its phase, 2 ring, 3 takes away, 4 sets it going, 5 folds, 6 its loudness follows', gen: (c, r) => { const from = rnd(r, 4); return { from, to: (from + 1) % 4, mode: rnd(r, 7), amt: rnd(r, 201) - 100 }; },
    run: (c, a) => { const l = (patchIn(c).n9Mat || []).filter((/** @type {number[]} */ q) => q[0] !== a.from || q[1] !== a.to); return [O.set(PP(c).concat('n9Mat'), a.mode ? l.concat([[a.from, a.to, a.mode, clamp(+a.amt || 0, -100, 100)]]) : l)]; } },
  { id: 'sound.feed', args: { from: 'int', to: 'int', mode: 'int', amt: 'num' }, label: 'FEED A TRACK TO A VOICE', short: 'FEED', noIcon: 'a script', when: (c, a) => !!c.s.tracks[a.from] && a.from !== c.t && !!opOf(c, a.to) && a.mode >= 0 && a.mode <= 6, whyNot: 'Another track, a voice of the sound, and a way from 0 to 6',
    tip: 'Another track works on a voice, in the ways one voice works on another. A voice hears one track', gen: (c, r) => ({ from: (c.t + 1) % c.s.tracks.length, to: rnd(r, 4), mode: rnd(r, 7), amt: rnd(r, 201) - 100 }),
    run: (c, a) => { const l = (patchIn(c).n9Input || []).filter((/** @type {number[]} */ q) => q[1] !== a.to); return [O.set(PP(c).concat('n9Input'), a.mode ? l.concat([[a.from, a.to, a.mode, clamp(+a.amt || 0, -100, 100)]]) : l)]; } },
  { id: 'sound.voice', args: { k: 'int', op: 'obj?' }, label: (c, a) => (a.op ? 'PUT VOICE ' : 'TAKE OUT VOICE ') + ((a.k | 0) + 1), short: 'VOICE', noIcon: 'a script', when: (c, a) => a.k >= 0 && a.k < 4 && !!patchOf(c), whyNot: 'A sound has four voices, 0 to 3',
    tip: 'One whole voice of the sound put in place, as an operator. With none given it is taken out, with what it did to the others', gen: (c, r) => ({ k: rnd(r, 4), op: D.initOp() }),
    run: (c, a) => { const p = patchIn(c), was = p.ops || [], l = [0, 1, 2, 3].map(i => was[i] || M.op({ type: 'OFF', level: 0 })), first = l.every((o, i) => i === a.k || (o.type || 'OFF') === 'OFF'), out = [];
      l[a.k] = M.op(a.op ? O.clone(a.op) : { type: 'OFF', level: 0 }); out.push(was.length === 4 ? O.set(PP(c).concat('ops', a.k), l[a.k]) : O.set(PP(c).concat('ops'), l));
      if (a.op && !first && was.filter(o => (o.type || 'OFF') !== 'OFF').length === 1 && p.algo !== 11) out.push(O.set(PP(c).concat('algo'), 11)); // (one voice was as good in any algorithm: two are to be heard side by side)
      if (!a.op) { if ((p.n9Mat || []).some((/** @type {number[]} */ q) => q[0] === a.k || q[1] === a.k)) out.push(O.set(PP(c).concat('n9Mat'), (p.n9Mat || []).filter((/** @type {number[]} */ q) => q[0] !== a.k && q[1] !== a.k))); if ((p.n9Input || []).some((/** @type {number[]} */ q) => q[1] === a.k)) out.push(O.set(PP(c).concat('n9Input'), (p.n9Input || []).filter((/** @type {number[]} */ q) => q[1] !== a.k))); }
      return out; } },
  { id: 'sound.round', args: {}, label: 'THE BLEND GOES ROUND', short: 'ROUND', noIcon: 'its label', requires: ['track', '!drum'], on: c => (patchIn(c).mod || []).some(r => r && r.src && r.amt && /^VEC [XY]$/.test(M.destId(r.dst))), tip: 'Two waves carry the blend of the voices round and round, or let it stand again', gen: () => ({}),
    run: c => { const p = patchIn(c), T = ['tracks', c.t], mod = (p.mod || []).map(r => Object.assign({}, r)), vec = (/** @type {any} */ r) => r && r.src && /^VEC [XY]$/.test(M.destId(r.dst)); if (mod.some(vec)) return [O.set(PP(c).concat('mod'), mod.map(r => vec(r) ? { src: 0, dst: 'OFF', amt: 0 } : r))];
      const SRC = [2, 3, 12, 13], free = [0, 1, 2, 3].filter(i => !mod.some(r => r.src === SRC[i])), lfo = (p.lfo || []).map(l => Object.assign({}, l)), room = 12 - mod.filter(r => r.src).length; if (free.length < 2 || room < 2) { Host.say('It needs two waves that move nothing yet'); return []; } while (lfo.length < 4) lfo.push(M._internal.lfo());
      [0, 1].forEach(n => { const i = free[n], at = mod.findIndex(r => !r.src), r = { src: SRC[i], dst: n ? 'VEC Y' : 'VEC X', amt: 40, via: 0 }; lfo[i] = Object.assign({}, lfo[i], { shape: 0, rate: 38, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100, phase: n * 90 }); if (at < 0) mod.push(r); else mod[at] = r; });
      return [...(c.tr.vecOn ? [] : [O.set(T.concat('vecOn'), 1), O.set(T.concat('vecX'), 50), O.set(T.concat('vecY'), 50)]), O.set(PP(c).concat('lfo'), lfo), O.set(PP(c).concat('mod'), mod)]; } },
  { id: 'sound.algo', args: { value: 'int' }, label: 'ALGORITHM', icon: 'pSound', when: (c, a) => a.value >= 0 && a.value < 12, tip: (c, a) => (a.value + 1) + ' ' + (D.ALGOS[a.value] || {}).name + ': ' + (D.ALGO_TIP[a.value] || ''), gen: (c, r) => ({ value: rnd(r, 12) }),
    run: (c, a) => { U.pop = null; return patchIn(c).algo === a.value ? [] : [O.set(PP(c).concat('algo'), a.value)]; } },
  { id: 'op.kind', args: { k: 'int', type: 'str' }, label: 'OPERATOR KIND', icon: (c, a) => 'T_' + (a.type === 'NOISE' ? 'OSC' : a.type || 'OFF'), when: (c, a) => (D.OPTYPES.includes(a.type) || a.type === 'NOISE') && !!opOf(c, a.k), tip: (c, a) => (a.type === 'NOISE' ? 'Noise: white, pink, and ten more' : D.OPTYPE_TIP[a.type] || a.type) + ((M.OP_COST || {})[a.type] ? ' (' + M.OP_COST[a.type] + (a.type === 'VOICE' ? ' slots a singer)' : M.OP_COST[a.type] === 1 ? ' slot a note)' : ' slots a note)') : ''), gen: (c, r) => ({ k: rnd(r, 4), type: D.OPTYPES[rnd(r, D.OPTYPES.length)] }),
    // (docs/CUBE.md) OSC is the one oscillator: a TABLE on BASICS, standing on SAW. PD is a shape of it too. NOISE is the
    // OSC that plays a noise. So the three name what a person asks for, not a type of the engine's
    run: (c, a) => { U.op = a.k; U.pop = null; const op = opOf(c, a.k), cube = op.type === 'TABLE', noise = op.type === 'OSC' && M.isNoiseWave(op.wave | 0);
      if (a.type === 'NOISE') { if (noise || (cube && op.table === 'NOISE')) return []; const o = withKind(op, 'TABLE'); o.table = 'NOISE'; o.pos = 0; o.posY = 85; o.posZ = 0; o.morph = Object.assign(D.newMorph(), { axis: 'X' }); return [O.set(PP(c).concat('ops', a.k), o)]; } // (the meta cube: noise, with a sine to turn toward)
      if (a.type === 'OSC' || a.type === 'PD') { if (cube && (a.type === 'OSC' || op.table === 'PD')) return [];
        const o = withKind(op, a.type); if (a.type === 'OSC' && ![0, 1, 2, 3, 4, 5, 11, 12].includes(o.wave | 0)) { o.wave = 2; } if (a.type === 'OSC' && op.type !== 'OSC') o.wave = 2;
        M.cubeOps({ ops: [o] }); return [O.set(PP(c).concat('ops', a.k), o)]; }
      return op.type === a.type ? [] : [O.set(PP(c).concat('ops', a.k), withKind(op, a.type))]; } },
  // the oscillator's shape: a set, and (x: a frame of it) where on its X. From any kind: the operator becomes the oscillator
  { id: 'op.shape', args: { k: 'int', table: 'str', x: 'int?' }, label: 'THE SHAPE', short: 'SHAPE', icon: 'T_OSC', when: (c, a) => !!opOf(c, a.k) && (a.table === 'CHIP RAM' || D.tableSets(M.song).some(t => t.name === a.table)),
    tip: (c, a) => M.GEN[a.table] && a.x != null ? 'An exact ' + (M.GEN[a.table][a.x] || a.table) + ' at any pitch, SHAPE turns it into the next' : 'The wave set ' + a.table + ': SHAPE moves through its frames',
    gen: (c, r) => { const g = Object.keys(M.GEN), t = g[rnd(r, g.length)]; return { k: rnd(r, 4), table: t, x: rnd(r, M.GEN[t].length) }; },
    run: (c, a) => { U.op = a.k; const op = opOf(c, a.k), o = op.type === 'TABLE' ? O.clone(op) : withKind(op, 'TABLE'), set = D.tableSets(M.song).find(t => t.name === a.table), n = M.GEN[a.table] ? M.GEN[a.table].length : set ? set.frames.length : 1;
      o.table = a.table; if (a.x != null) o.pos = n > 1 ? Math.round(Math.max(0, Math.min(n - 1, a.x)) * 127 / (n - 1)) : 0;
      if (op.type !== 'TABLE' || (a.table === 'NOISE') !== (op.table === 'NOISE')) { o.posY = a.table === 'NOISE' ? 85 : M.GEN[a.table] ? 64 : 0; o.posZ = 0; o.posZ = 0; o.morph = D.newMorph(); }
      if (M.GEN[a.table] && (!o.morph || !o.morph.on)) o.morph = Object.assign({}, o.morph || D.newMorph(), { axis: 'X' }); // (a generated set has no Z: its envelope moves the shape)
      return JSON.stringify(o) === JSON.stringify(op) ? [] : [O.set(PP(c).concat('ops', a.k), o)]; } },
  { id: 'op.tab', args: { k: 'int', tab: 'str' }, label: 'OPERATOR TAB', noIcon: 'its label', short: (c, a) => a.tab === 'MANGLE' ? 'MANGLE' : 'SOUND', on: (c, a) => tabOf(c, a.k) === a.tab,
    when: (c, a) => (a.tab === 'SOUND' || a.tab === 'MANGLE') && !!opOf(c, a.k) && (a.tab === 'SOUND' || chainOk(c, a.k)),
    whyNot: (c, a) => c.drum ? 'A pad plays one note already: its mangles are the pattern\'s' : 'Choose a kind first: a silent operator has no notes to mangle',
    tip: (c, a) => a.tab === 'MANGLE' ? 'Operator ' + OPN[a.k] + '\'s own mangles: with any, it plays them as a layer of its own' : 'Operator ' + OPN[a.k] + '\'s sound',
    gen: (c, r) => ({ k: rnd(r, 4), tab: r() < 0.5 ? 'SOUND' : 'MANGLE' }), run: (c, a) => { U.op = a.k; U.opTab = Object.assign({}, U.opTab, { [a.k]: a.tab }); } },
  // several settings of the sound in one step, or a whole list of it (its routes, its paths): FIELDS is [path in the sound, value] each
  { id: 'patch.set', args: { fields: 'list' }, writes: ['tracks'], label: 'THE SOUND', noIcon: 'a script', when: (c, a) => !!patchOf(c) && Array.isArray(a.fields) && a.fields.every(f => Array.isArray(f) && f.length === 2), whyNot: c => patchOf(c) ? 'Each field is a place in the sound and its value' : 'The track has no sound of its own', tip: 'Set several places of the sound at once', gen: (c, r) => ({ fields: [['cut', rnd(r, 128)], ['res', rnd(r, 100)]] }),
    run: (c, a) => /** @type {[string | Path, any][]} */ (a.fields).map(([k, v]) => /** @type {[Path, any]} */ ([PP(c).concat(k), v])).filter(([path, v]) => !O.equal(O.get(c.s, path), v)).map(([path, v]) => O.set(path, v)) },
  // one operator's sound, whole: a model, a cube, a recording. FRESH leaves nothing of the one before; without it, what the new one does not
  // say stays. OFF: the operators it silences. SET: settings of the voice around it that it wants (its name, ALGORITHM, FILTER)
  { id: 'op.put', args: { k: 'int', op: 'obj', fresh: 'bool?', off: 'list?', set: 'obj?' }, writes: ['tracks'], label: (c, a) => 'OPERATOR ' + (OPN[a.k] || 'A'), noIcon: 'a script', when: (c, a) => !!c.tr && c.tr.mode !== 4 && a.k >= 0 && a.k < 4 && !!a.op,
    whyNot: (c, a) => !c.tr ? 'No track' : c.tr.mode === 4 ? 'An AUDIO track has no operators' : 'An operator, 0 to 3, and its sound', tip: 'Put a whole sound on one operator', gen: (c, r) => ({ k: rnd(r, 4), op: { type: ['TABLE', 'FM', 'PLUCK'][rnd(r, 3)], level: 60 + rnd(r, 41) } }),
    run: (c, a) => { const p = four(patchOf(c)), ops = /** @type {Op[]} */ ([]); p.ops[a.k] = a.fresh ? O.clone(a.op) : Object.assign({}, p.ops[a.k], O.clone(a.op));
      for (const k of a.off || []) if (k !== a.k && p.ops[k]) p.ops[k] = Object.assign({}, p.ops[k], { type: 'OFF' });
      Object.assign(p, O.clone(a.set || {})); if (!patchOf(c) || patchIn(c).ops.length < 4) ops.push(O.set(PP(c), p)); else for (const key of Object.keys(p)) if (key === 'ops') p.ops.forEach((/** @type {any} */ o, /** @type {number} */ k) => { if (!O.equal(o, patchIn(c).ops[k])) ops.push(O.set(PP(c).concat('ops', k), o)); }); else if (!O.equal(p[key], patchIn(c)[key])) ops.push(O.set(PP(c).concat(key), p[key]));
      return ops.concat(!c.drum && c.tr.host ? [O.set(['tracks', c.t, 'host'], null)] : []); } },
  // the point of an operator in its cube, 0 to 1 along each side (FREE: off its path, and as fine as a hand is). A NEURON's three are its MATTER, its DRIVE and its DAMP
  { id: 'op.point', args: { k: 'int', x: 'num?', y: 'num?', z: 'num?', free: 'bool?' }, writes: ['tracks'], label: 'THE POINT IN THE CUBE', noIcon: 'drawn', when: (c, a) => !!opOf(c, a.k), whyNot: 'No operator there', tip: 'Where this operator stands in its cube', gen: (c, r) => ({ k: rnd(r, 4), x: r(), y: r(), z: r() }),
    run: (c, a) => { const cube = opOf(c, a.k).type === 'TABLE', out = /** @type {Op[]} */ ([]), at = PP(c).concat('ops', a.k), set = (/** @type {number | undefined} */ v, /** @type {number} */ top, /** @type {string[]} */ ...keys) => { if (v != null) for (const key of keys) { const n = a.free ? Math.round(clamp(v, 0, 1) * top * 10) / 10 : Math.round(clamp(v, 0, 1) * top); if (/** @type {any} */ (opOf(c, a.k))[key] !== n) out.push(O.set(at.concat(key), n)); } };
      if (cube) { set(a.x, 127, 'pos'); set(a.y, 127, 'posY'); set(a.z, 127, 'posZ'); } else { set(a.x, 127, 'posY', 'pos'); set(a.y, 127, 'posZ'); set(a.z, 100, 'damp'); } if (a.free && /** @type {any} */ (opOf(c, a.k)).drive) out.push(O.set(at.concat('drive'), 0)); return out; } },
  // a modelled operator's own machine: which models are in it, its program, its recording (SET: what changes)
  { id: 'op.model', place: ['tracks.@track.patch.ops.$k.inst', 'tracks.@track.kit.@pad.ops.$k.inst'], placeArg: 'inst', args: { k: 'int', set: 'obj?', inst: 'obj?' }, writes: ['tracks'], label: 'THE MODEL', noIcon: 'a script', when: (c, a) => !!modelPart(c, a.k) || !!opOf(c, a.k) && !!a.inst, needs: () => null, whyNot: 'Choose a NEURON voice first', tip: 'What a NEURON voice plays: its cores, its program and its recording',
    gen: (c, r) => { const k = (patchOf(c) || { ops: [] }).ops.findIndex((_, i) => !!modelPart(c, i)); return k >= 0 ? { k, set: { program: rnd(r, 128) } } : null; },
    run: (c, a) => { const inst = O.clone(a.inst || opOf(c, a.k).inst), q = (inst.parts || []).find((/** @type {any} */ x) => x && x.kind === 'ddsp'); if (a.set && q) q.set = Object.assign({}, q.set || q.params || {}, a.set); return O.equal(inst, opOf(c, a.k).inst) ? [] : [O.set(PP(c).concat('ops', a.k, 'inst'), inst)]; } },
  // a pad's tuning and decay are each operator's own: moved together, as far apart as they were
  { id: 'pad.whole', args: { what: 'str', value: 'num' }, writes: ['tracks'], label: (c, a) => 'PAD ' + String(a.what || 'TUNE').toUpperCase(), noIcon: 'a field', when: (c, a) => c.drum && !!opOf(c, 0) && (a.what === 'tune' || a.what === 'decay'), whyNot: (c, a) => c.drum ? 'A pad has a tune and a decay' : 'Only a drum pad',
    needs: c => c.drum ? null : ['track.mode', { v: 2 }], tip: 'Tune or shorten every operator of the pad at once', gen: (c, r) => r() < 0.5 ? { what: 'tune', value: rnd(r, 25) - 12 } : { what: 'decay', value: 20 + rnd(r, 800) },
    run: (c, a) => { const ops = patchIn(c).ops, first = /** @type {any} */ (ops[0]), out = /** @type {Op[]} */ ([]), by = a.what === 'tune' ? a.value - (first.coarse || 0) : a.value / Math.max(1, (first.env && first.env.d) || 400);
      ops.forEach((/** @type {any} */ o, k) => { if (!o || !o.type || o.type === 'OFF') return; const at = PP(c).concat('ops', k);
        if (a.what === 'decay') { if (o.env) out.push(O.set(at.concat('env', 'd'), k ? clamp(Math.round(o.env.d * by * 10) / 10, 1, 60000) : a.value)); return; }
        out.push(O.set(at.concat('coarse'), clamp((o.coarse || 0) + by, -48, 48))); if (o.fixed) out.push(O.set(at.concat('hz'), clamp((o.hz || 440) * Math.pow(2, by / 12), 1, 20000))); }); return out; } },
  // the VECTOR: four operators mixed by a point between them, moved by hand or round an orbit
  { id: 'vector.on', place: 'tracks.@track.vecOn', toggles: true, args: {}, label: 'VECTOR XY', noIcon: 'its label', requires: ['!drum'], on: c => !!c.tr.vecOn, tip: 'Mix the four operators by a point between them', gen: () => ({}), run: c => [O.set(['tracks', c.t, 'vecOn'], c.tr.vecOn ? 0 : 1)] },
  { id: 'vector.at', args: { x: 'num', y: 'num' }, writes: ['tracks'], label: 'VECTOR XY', noIcon: 'drawn', requires: ['!drum'], tip: 'Where the point is between the four operators', gen: (c, r) => ({ x: rnd(r, 101), y: rnd(r, 101) }),
    run: (c, a) => /** @type {[string, number][]} */ ([['vecX', clamp(a.x, 0, 100)], ['vecY', clamp(a.y, 0, 100)]]).filter(([k, v]) => /** @type {any} */ (c.tr)[k] !== v).map(([k, v]) => O.set(['tracks', c.t, k], v)) },
  { id: 'vector.orbit', args: {}, label: 'VECTOR ORBIT', noIcon: 'a choice', requires: ['!drum'], tip: 'The path the point goes round by itself. 0 is none', value: { path: c => ['tracks', c.t, 'vecOrbit'], min: 0, max: 3, def: 0 }, gen: (c, r) => ({ value: rnd(r, 4) }) },
  // the NEURON matrix: one voice of the four sent into another. MODE 0 or an amount of 0 takes the route out
  { id: 'neuron.route', args: { src: 'int', dst: 'int', mode: 'int', amt: 'num' }, writes: ['tracks'], label: (c, a) => 'NEURON MATRIX V' + ((a.src | 0) + 1) + '→V' + ((a.dst | 0) + 1), noIcon: 'a grid', when: (c, a) => !c.drum && !!patchOf(c) && a.src !== a.dst && a.src >= 0 && a.src < 4 && a.dst >= 0 && a.dst < 4,
    whyNot: (c, a) => c.drum || !patchOf(c) ? 'Only a track with a sound of its own' : 'One voice into another: 0 to 3', tip: 'Send one voice of a NEURON sound into another', gen: (c, r) => { const src = rnd(r, 4); return { src, dst: (src + 1 + rnd(r, 3)) % 4, mode: rnd(r, 7), amt: rnd(r, 201) - 100 }; },
    run: (c, a) => { const was = matOf(c), mode = clamp(Math.round(a.mode), 0, 6), amt = clamp(a.amt, -100, 100), next = was.filter(e => Array.isArray(e) && e.length >= 4 && !(e[0] === a.src && e[1] === a.dst) && e[0] !== e[1]).concat(mode && amt ? [[a.src, a.dst, mode, amt]] : []).slice(0, 12); return O.equal(was, next) ? [] : [O.set(PP(c).concat('n9Mat'), next)]; } },
  { id: 'neuron.clear', args: {}, writes: ['tracks'], label: 'CLEAR NEURON MATRIX', noIcon: 'its label', when: c => !c.drum && matOf(c).length > 0, whyNot: 'Nothing is patched in the matrix', needs: c => c.drum ? null : ['neuron.route', { src: 0, dst: 1, mode: 1, amt: 50 }], tip: 'Take every route out of the matrix', gen: () => ({}), run: c => [O.set(PP(c).concat('n9Mat'), [])] },
  { id: 'op.select', args: { k: 'int' }, label: 'AN OPERATOR', icon: 'pSound', tip: (c, a) => 'Select operator ' + OPN[a.k], gen: kArgs, run: (c, a) => { U.op = a.k; } },
  { id: 'op.init', args: { k: 'int' }, label: 'INIT THE OPERATOR', icon: 'init', when: (c, a) => !!opOf(c, a.k), tip: 'Reset this operator, keeping its kind', gen: kArgs, run: (c, a) => { A.opFromSet(a.k, ''); const o = withKind(D.initOp(), opOf(c, a.k).type || 'OFF'), mg = opOf(c, a.k).mangles; if (Array.isArray(mg) && o.type !== 'OFF') o.mangles = O.clone(mg); /* (its MANGLE tab is not its sound) */ return [O.set(PP(c).concat('ops', a.k), o)]; } },
  // (57.9) a modelled kind's shape kept: the whole operator, as an operator sound of your own (OPERATOR SOUNDS lists it,
  // under USER, for operators of its kind); its radar's dotted outline is it from now
  { id: 'op.keep', args: { k: 'int' }, label: 'KEEP THIS SHAPE…', short: 'KEEP', icon: 'save', when: (c, a) => { const o = opOf(c, a.k); return !!o && !!M.KINDS[o.type || '']; }, whyNot: 'Choose a modelled kind first',
    needs: c => { const k = U.op | 0, o = opOf(c, k); return o && M.KINDS[o.type || ''] ? null : ['op.kind', { k, type: 'PIANO' }]; },
    tip: 'Keep this operator as a sound of your own, its shape the outline after',
    prompt: { title: 'KEEP THIS SHAPE', text: 'A name for this operator sound:', value: (c, a) => ((opOf(c, a.k) || {}).type || 'SHAPE') + ' MINE', max: 14 }, gen: (c, r) => ({ k: rnd(r, 4), value: 'MINE ' + rnd(r, 99) }),
    run: (c, a) => { const o = O.clone(opOf(c, a.k)), name = String(a.value || '').toUpperCase().slice(0, 14); delete o.mangles; if (!name) return [];
      return L.saveUser('ops', name, { name, cat: 'USER', op: o }).then(() => { A.opFromSet(a.k, name); Host.say('Kept ' + name + ' as an operator sound'); return null; }); } },
  { id: 'op.copy', args: { k: 'int' }, label: 'COPY TO THE NEXT', icon: 'dup', when: (c, a) => !!opOf(c, a.k), tip: 'Copy this operator to the next one', gen: kArgs, run: (c, a) => { Host.say('Copied ' + OPN[a.k] + ' to ' + OPN[(a.k + 1) % 4]); return [O.set(PP(c).concat('ops', (a.k + 1) % 4), O.clone(opOf(c, a.k)))]; } },
  // CHORUS (spec 57.1): the unison tuned by a frequency ratio, not DETUNE's cents; on, it doubles a single voice
  { id: 'op.chorus', args: { k: 'int' }, label: 'CHORUS', short: 'CHORUS', noIcon: 'a field', when: (c, a) => unisonOk(opOf(c, a.k)), whyNot: 'Only an operator with a unison has a chorus',
    tip: 'Unison by a ratio: 1.005 thickens, 2.010 rings like a bell. OFF, SPRD tunes it',
    // (Paul, 2026-12-12: "starts at 0; should start at 1". OFF is stored 0 and shown at x1.000, so the first step up is
    // x1.001, a ratio that thickens; anything at x1.000 or below is OFF)
    value: { path: (c, a) => PP(c).concat('ops', a.k, 'chorus'), min: () => 0, max: () => 8, def: () => 0, step: 0.001,
      show: (/** @type {number} */ v) => v > 1 ? v : 1, unshow: (/** @type {number} */ v) => v > 1.0005 ? Math.round(v * 1000) / 1000 : 0,
      fmt: (/** @type {number} */ v) => v > 1 ? 'x' + (+v).toFixed(3) : 'OFF' },
    gen: (c, r) => ({ k: rnd(r, 4), value: [0, 1.005, 2.01, 3.17][rnd(r, 4)] }) },
  { id: 'op.value', args: { k: 'int', key: 'str' }, label: 'AN OPERATOR SETTING', noIcon: 'a field', when: (c, a) => !!opOf(c, a.k) && !!OPF[a.key], tip: (c, a) => f(OPF, a.key)[5],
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
  { id: 'env.value', args: { k: 'int', key: 'str', where: 'str' }, label: 'AN ENVELOPE TIME', noIcon: 'a field', when: (c, a) => !!ENVF[a.key] && (a.where === 'menv' || (a.where === 'morph' ? morphMode(opOf(c, a.k)) === 1 && !!opOf(c, a.k).morph.env : !!opOf(c, a.k))),
    tip: (c, a) => (a.where === 'morph' ? 'MORPH ' : '') + f(ENVF, a.key)[5],
    value: { path: (c, a) => a.where === 'menv' ? PP(c).concat('menv', a.key) : a.where === 'morph' ? PP(c).concat('ops', a.k, 'morph', 'env', a.key) : PP(c).concat('ops', a.k, 'env', a.key), min: (c, a) => f(ENVF, a.key)[1], max: (c, a) => f(ENVF, a.key)[2], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => f(ENVF, a.key)[3] },
    gen: (c, r) => { const key = 'adsr'[rnd(r, 4)], [, lo, hi] = ENVF[key], w = r(); return { where: w < 0.3 ? 'menv' : w < 0.45 ? 'morph' : 'op', k: rnd(r, 4), key, value: lo + rnd(r, Math.min(3000, hi - lo + 1)) }; } },
  { id: 'op.morphDepth', needs: morphEnvNeeds, args: { k: 'int', value: 'int' }, label: 'MORPH DEPTH', short: 'DEPTH', noIcon: 'a field', when: (c, a) => morphMode(opOf(c, a.k)) === 1,
    tip: 'How far the envelope moves the table at its peak. Below 0 it moves back', value: { path: (c, a) => PP(c).concat('ops', a.k, 'morph', 'depth'), min: () => -100, max: () => 100, def: () => 100 },
    gen: (c, r) => ({ k: rnd(r, 4), value: rnd(r, 201) - 100 }) },
  { id: 'op.morphAxis', needs: morphEnvNeeds, args: { k: 'int', value: 'int' }, label: 'MORPH AXIS', short: 'AXIS', noIcon: 'a choice', when: (c, a) => morphMode(opOf(c, a.k)) === 1 && a.value >= 0 && a.value < 3,
    tip: 'Which way through the table the envelope moves', get: (c, a) => morphEnvOf(opOf(c, a.k)).axis, gen: (c, r) => ({ k: rnd(r, 4), value: rnd(r, 3) }),
    run: (c, a) => morphEnvOf(opOf(c, a.k)).axis === a.value ? [] : [O.set(PP(c).concat('ops', a.k, 'morph', 'axis'), AXES[a.value])] },
  { id: 'op.face', args: { k: 'int', v: 'int' }, label: 'THE CARD\'S FACE', noIcon: 'its label', short: (c, a) => a.v ? 'POSITION' : 'AMP', when: (c, a) => !!opOf(c, a.k) && opOf(c, a.k).type === 'TABLE', on: (c, a) => (U.tableFace[a.k] | 0) === (a.v ? 1 : 0),
    tip: (c, a) => a.v ? 'Where it reads in the table (X, Y, Z), and what moves it there' : 'Pitch, unison, pan and the volume envelope', gen: (c, r) => ({ k: rnd(r, 4), v: rnd(r, 2) }), run: (c, a) => { U.tableFace[a.k] = a.v ? 1 : 0; } },
  { id: 'machine.dac', args: {}, label: 'DAC', short: 'DAC', noIcon: 'a choice', when: c => !!c.s, needs: () => ['go.sound', {}],
    tip: 'The song\'s converter, for every track whose own is SONG',
    value: { path: c => c.s.machine ? ['machine', 'dac'] : ['machine'], map: (v, c) => c.s.machine ? v : { dac: v }, show: v => Math.max(0, D.DAC_MODES.indexOf(v || 'CLEAN')), unshow: i => D.DAC_MODES[i] || 'CLEAN', choices: () => D.DAC_MODES },
    gen: (c, r) => ({ value: D.DAC_MODES[rnd(r, 3)] }) },
  { id: 'track.dac', args: {}, label: 'THE TRACK\'S DAC', short: 'DAC', noIcon: 'a choice', requires: ['track'], needs: () => ['go.sound', {}],
    tip: c => 'This track\'s converter. SONG is the song\'s, now ' + (((c.s || {}).machine || {}).dac || 'CLEAN'),
    value: { path: c => ['tracks', c.t, 'dac'], show: v => Math.max(0, ['SONG'].concat(D.DAC_MODES).indexOf(v || 'SONG')), unshow: i => ['SONG'].concat(D.DAC_MODES)[i] || 'SONG', choices: () => ['SONG'].concat(D.DAC_MODES) },
    gen: (c, r) => ({ value: ['SONG'].concat(D.DAC_MODES)[rnd(r, 4)] }) },
  { id: 'track.tuning', args: { value: 'int' }, label: 'THE TRACK\'S TUNING', short: 'TUNING', noIcon: 'a choice', requires: ['track', '!drum'], tip: c => 'This track\'s tuning. SONG is the song\'s, now ' + ((c.s.tuning || {}).name || 'EQUAL'),
    opts: c => A.tuningOpts(c.tr.tuning, { label: 'SONG: ' + ((c.s.tuning || {}).name || (M.mts ? 'MTS-ESP' : 'EQUAL')), tip: 'The song\'s tuning (on CHORDS)' }), // (it knows its choices: any surface lists them)
    get: c => c.tr.tuning ? A.tuningAt(c.tr.tuning) : 0, gen: (c, r) => ({ value: rnd(r, D.TUNINGS.length) }), // (0 SONG, then the built-ins after EQUAL, then an imported one)
    run: (c, a) => { if (a.value >= D.TUNINGS.length) return []; const t = a.value === 0 ? null : JSON.parse(JSON.stringify(D.TUNINGS[a.value].t));
      Host.say(c.tr.name + (t ? ' is in ' + t.name : ' follows the song\'s tuning')); return [O.set(['tracks', c.t, 'tuning'], t)]; } },
  { id: 'patch.value', args: { key: 'str' }, label: 'A VOICE SETTING', art: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => D.settingArt(a.key, +((patchOf(c) || /** @type {any} */ ({}))[a.key] ?? (PF[a.key] || [])[3] ?? 0)), short: (c, a) => !PF[a.key] ? 'VOICE' : a.key === 'fshape' ? (D.filterShape((patchOf(c) || {}).filter || 0) || 'SHAPE') : a.key === 'fshape2' ? (D.filterShape((patchOf(c) || {}).filter2 || 0) || 'SHAPE 2') : PF[a.key][0], noIcon: 'a field', when: (c, a) => !!PF[a.key], tip: (c, a) => f(PF, a.key)[5],
    // (a setting that is one of a few knows its choices, and each how it reads: any surface can draw it, docs/HIG.md 1)
    value: { choices: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => PF_CHOICES[a.key] ? PF_CHOICES[a.key]() : undefined, fmtOf: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => f(PF, a.key)[4] || undefined,
      path: (c, a) => PP(c).concat(a.key), min: (c, a) => f(PF, a.key)[1], max: (c, a) => f(PF, a.key)[2], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => f(PF, a.key)[3] },
    gen: (c, r) => { const keys = Object.keys(PF), key = keys[rnd(r, keys.length)], [, lo, hi] = PF[key]; return { key, value: lo + rnd(r, Math.min(1000, hi - lo + 1)) }; } },
  { id: 'op.morph', args: { k: 'int' }, label: 'AUTOMORPH ON', icon: 'bullseye', when: (c, a) => !!opOf(c, a.k) && opOf(c, a.k).type === 'TABLE', on: (c, a) => morphMode(opOf(c, a.k)) === 2, tip: 'Move through the frames automatically. Set the path on the TABLE page', gen: kArgs,
    run: (c, a) => { const op = opOf(c, a.k), m = Object.assign(D.newMorph(), op.morph || {}), was = morphMode(op) === 2; m.on = was ? 0 : 1; if (!was) m.mode = 'AUTO'; return [O.set(PP(c).concat('ops', a.k, 'morph'), m)]; } },
  { id: 'op.toTable', args: { k: 'int' }, label: 'OPEN TABLE', icon: 'opentable', when: (c, a) => !!opOf(c, a.k) && opOf(c, a.k).type === 'TABLE', needs: needTable, tip: 'Open the wavetable on the TABLE page', gen: kArgs,
    run: (c, a) => { U.op = a.k; const sets = D.tableSets(M.song); U.table.set = Math.max(0, sets.findIndex(s => s.name === opOf(c, a.k).table)); Host.go('table'); } },
  { id: 'op.table', args: { k: 'int', value: 'int' }, label: 'THE WAVETABLE SET', noIcon: 'a choice', when: (c, a) => !!opOf(c, a.k) && (opOf(c, a.k).type === 'TABLE' || opOf(c, a.k).type === 'VECTOR'), needs: needTable, tip: 'Wavetable set', gen: (c, r) => { const s = D.tableSets(M.song); return { k: rnd(r, 4), value: rnd(r, s.length) }; },
    run: (c, a) => { const s = D.tableSets(M.song)[a.value]; return s && opOf(c, a.k).table !== s.name ? [O.set(PP(c).concat('ops', a.k, 'table'), s.name)] : []; } },
  // a rack (or any voice design) played LIVE is an instrument like any other (Paul, 2026-12-12: "The rack synths should
  // be instruments like any?"): its knobs on the operator's card, and the rack itself a click away
  { id: 'op.rack', args: { k: 'int' }, label: 'OPEN THE RACK', icon: 'T_BUILT', when: (c, a) => !!liveDesign(c, a.k), whyNot: 'A TABLE operator playing a voice design LIVE',
    tip: (c, a) => { const d = liveDesign(c, a.k); return 'Open ' + (d ? d.name : 'its design') + ' on DESIGN: its modules, knobs and cables'; },
    gen: (c, r) => { const k = [0, 1, 2, 3].find(q => !!liveDesign(c, q)); return k != null ? { k } : null; },
    run: (c, a) => { const o = opOf(c, a.k), t = (c.s.tables || []).find(x => x && x.name === o.table); if (!t) return;
      U.design.tool = 5; U.design.prog = Number(t.design) | 0; U.design.sel = ''; U.design.view = 1; Host.go('design'); } },
  { id: 'op.rackKnob', args: { k: 'int', n: 'int', value: 'int' }, label: (c, a) => { const d = liveDesign(c, a.k); return ((d && d.knobs) || [])[clamp(a.n | 0, 1, 3)] || 'A KNOB'; }, noIcon: 'a number',
    when: (c, a) => !!liveDesign(c, a.k) && a.n >= 1 && a.n <= 3, whyNot: 'A TABLE operator playing a voice design LIVE: its knobs 2 to 4',
    tip: (c, a) => { const d = liveDesign(c, a.k); return 'Knob ' + ((a.n | 0) + 1) + ' of ' + (d ? d.name : 'its design'); }, range: { min: 0, max: 100 },
    get: (c, a) => ((liveDesign(c, a.k) || {}).defaults || [0, 50, 50, 50])[clamp(a.n | 0, 1, 3)] | 0,
    gen: (c, r) => { const k = [0, 1, 2, 3].find(q => !!liveDesign(c, q)); return k != null ? { k, n: 1 + rnd(r, 3), value: rnd(r, 101) } : null; },
    run: (c, a) => { const o = opOf(c, a.k), t = (c.s.tables || []).find(x => x && x.name === o.table), d = liveDesign(c, a.k); if (!t || !d) return [];
      const v = (d.defaults || [0, 50, 50, 50]).slice(0, 4); while (v.length < 4) v.push(50); v[clamp(a.n | 0, 1, 3)] = clamp(Math.round(+a.value || 0), 0, 100);
      const i = Number(t.design) | 0;
      const ops = [O.set(['micro', i, 'defaults'], v)];
      if (d.graph) ops.push(O.set(['micro', i, 'graph', 'defaults'], v.slice()));
      return ops; } },
  { id: 'op.live', args: { k: 'int' }, label: 'LIVE', icon: 'play', when: (c, a) => !!liveDesign(c, a.k), on: (c, a) => !!(opOf(c, a.k) || {}).live,
    whyNot: (c, a) => { const o = opOf(c, a.k); return !o || o.type !== 'TABLE' ? 'A TABLE operator' : 'A set printed from a voice design with no DELAY, ' + window.S88Micro.MAXLIVE + ' instructions at most'; },
    tip: (c, a) => { const d = liveDesign(c, a.k); return (opOf(c, a.k) || {}).live ? 'Play the print again: the set, as drawn' : 'Play its voice design itself as the note sounds' + (d ? ': ' + (d.cost || 0) + ' cycles a sample, a voice' : ''); },
    gen: (c, r) => { const k = [0, 1, 2, 3].find(q => !!liveDesign(c, q)); return { k: k != null ? k : rnd(r, 4) }; },
    // (the walk's way in: VOICE DESIGN, a new voice, USE: printed onto the operator shown)
    needs: c => { if ([0, 1, 2, 3].some(q => !!liveDesign(c, q))) return null; const p = A.designProg(c.s);
      return A.designTool() !== 'VOICE' ? ['design.tool', { value: 5 }] : p && !p.error ? ['design.use', {}] : ['design.new', {}]; },
    run: (c, a) => [O.set(PP(c).concat('ops', a.k, 'live'), (opOf(c, a.k) || {}).live ? 0 : 1)] },
  { id: 'menu.opWave', screen: 'It opens a list on the page', args: { open: 'fn?' }, label: 'THE WAVE', icon: 'T_OSC', tip: 'Choose the wave, by family', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'op.partial', args: { h: 'int', k: 'int', value: 'int' }, label: 'A PARTIAL', noIcon: 'drawn', when: (c, a) => { const o = opOf(c, a.k); return !!o && ((o.type === 'OSC' && o.wave === M.W.ADDITIVE) || M.kindFields(o).some(q => q[0] === 'partials')) && a.h >= 0 && a.h < 16; },
    tip: 'Draw the partials: the first is the note, the next an octave up, and so on',
    gen: (c, r) => ({ k: U.op, h: rnd(r, 16), value: rnd(r, 101) }), needs: c => { const k = U.op | 0, o = opOf(c, k); return o && o.type !== 'OSC' ? ['op.kind', { k, type: 'OSC' }] : ['op.value', { k, key: 'wave', value: M.W.ADDITIVE }]; },
    run: (c, a) => { const o = opOf(c, a.k), ps = (Array.isArray(o.partials) ? o.partials.slice(0, 16) : [100]); while (ps.length < 16) ps.push(0);
      const v = clamp(Math.round(a.value), 0, 100); if (ps[a.h] === v) return []; ps[a.h] = v; return [O.set(PP(c).concat('ops', a.k, 'partials'), ps)]; } },
  { id: 'op.slice', args: { k: 'int', value: 'int' }, label: 'SLICE', noIcon: 'a choice', when: (c, a) => { const op = opOf(c, a.k); return !!op && op.type === 'SAMPLE' && (op.slices || []).length > 0 && (a.value == null || (a.value >= 0 && a.value < A.sliceOpts(op).length)); },
    // (once the track's sound has a chopped SAMPLE, what it needs is SOUND itself: TO KEYS again would go round for ever)
    needs: c => ((patchOf(c) || {}).ops || []).some(o => o && o.type === 'SAMPLE' && (o.slices || []).length) ? ['go.sound', {}] : C.when('sample.toKeys', {}) ? ['sample.toKeys', {}] : ['sample.chop', { how: '8 PARTS' }], tip: 'All of the sample, the slice under each key, or one slice', get: (c, a) => opOf(c, a.k) ? sliceIndex(opOf(c, a.k)) : 0,
    gen: (c, r) => { const k = ((patchOf(c) || { ops: [] }).ops || []).findIndex(o => o && (o.slices || []).length); return { k: k >= 0 ? k : rnd(r, 4), value: rnd(r, 3) }; }, run: (c, a) => { const v = a.value === 0 ? -1 : a.value === 1 ? -2 : a.value - 2; return opOf(c, a.k).slice === v ? [] : [O.set(PP(c).concat('ops', a.k, 'slice'), v)]; } },
  { id: 'menu.opSample', screen: 'It opens a list on the page', args: { open: 'fn?' }, label: 'THE SAMPLE', icon: 'oSAMPLE', tip: 'Choose a sample', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'op.sample', args: { group: 'str', k: 'int' }, label: (c, a) => a.group || 'A SAMPLE', icon: 'oSAMPLE', when: (c, a) => !!opOf(c, a.k) && !!D.sampleGroups().find(g => g.group === a.group), tip: (c, a) => { const g = D.sampleGroups().find(x => x.group === a.group); return g ? 'Use ' + g.group + ', ' + D.keyRange(g).toLowerCase() : ''; },
    gen: (c, r) => { const gs = D.sampleGroups(); return gs.length ? { k: rnd(r, 4), group: gs[rnd(r, gs.length)].group } : null; },
    run: (c, a) => { const g = /** @type {SampleGroup} */ (D.sampleGroups().find(x => x.group === a.group)), v = D.sampleValue(g), o = opOf(c, a.k); if (o.sample === v && !(A.isResynth(o) && !o.rs)) return []; // (the same again on a RESYNTH with nothing kept: analysed)
      const ops = o.sample === v ? [] : [O.set(PP(c).concat('ops', a.k, 'sample'), v)];
      return A.isResynth(opOf(c, a.k)) ? rsOps(c, a.k, a.group).then(more => ops.concat(more)) : ops; } }, // (57.8: ADD on RESYNTH analyses the sample it is given, and keeps it)
  // ADD RESYNTH kept (spec 57.8): the sample analysed once by the engine and kept in the operator (`rs`), played from there
  { id: 'op.resynth', args: { k: 'int' }, label: 'ANALYSE', icon: 'T_ADD', when: (c, a) => A.isResynth(opOf(c, a.k)) && hasSample(opOf(c, a.k)),
    whyNot: (c, a) => A.isResynth(opOf(c, a.k)) ? 'Choose its sample first' : 'An ADD operator on RESYNTH',
    tip: (c, a) => ((opOf(c, a.k) || {}).rs ? 'Analyse the sample again: the partials as it has them, edits gone' : 'Keep the sample\'s partials with the song, to edit. Until then, found as it plays'),
    gen: (c, r) => ({ k: rnd(r, 4) }), needs: c => { const k = U.op | 0, o = opOf(c, k), gs = D.sampleGroups();
      return !o || o.type !== 'ADD' ? ['op.kind', { k, type: 'ADD' }] : (o.wave | 0) !== 1 ? ['op.value', { k, key: 'wave', value: 1 }] : !hasSample(o) && gs.length ? ['op.sample', { k, group: gs[0].group }] : null; },
    run: (c, a) => rsOps(c, a.k, D.sampleLabel(opOf(c, a.k))) },
  { id: 'op.rsPartial', args: { h: 'int', k: 'int', value: 'int' }, label: 'A PARTIAL FOUND', noIcon: 'drawn', when: (c, a) => A.isResynth(opOf(c, a.k)) && !!opOf(c, a.k).rs && a.h >= 0 && a.h <= 16,
    whyNot: 'ANALYSE its sample first',
    tip: (c, a) => a.h === 16 ? 'The noise found between the partials, how loud' : 'A partial found in the sample: how loud at its loudest, its own envelope kept',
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
  if (!rs || !Array.isArray(rs.a) || !rs.a.length) { Host.say('No partials found in ' + group); return []; }
  Host.say(group + ': ' + rs.a.length + ' moments of sixteen partials, kept');
  return [O.set(PP(c).concat('ops', k, 'rs'), rs)];
};
// an OSC's waves for a menu, by family (section 31): each the song's number, its tip
A.waveItems = (/** @type {number} */ k, /** @type {Operator} */ op) => (M.WAVE_FAMILIES || []).reduce((a, f) => a.concat([{ sep: true, label: f.name }], f.waves.map(w => ({ cmd: 'op.value', args: { k, key: 'wave', value: w },
  label: M.WAVES[w], tip: D.WAVE_TIP[w] || M.WAVES[w], icon: null, art: D.waveFn(w, 0.5, op.partials) || undefined, on: (op.wave | 0) === w }))), /** @type {MenuItem[]} */ ([])); // (art: each wave's picture beside its name)
// the oscillator's shapes as a menu: each generated set's shapes with their pictures, then the wave sets by kind
A.shapeItems = (/** @type {number} */ k, /** @type {Operator} */ op) => {
  const items = /** @type {MenuItem[]} */ ([]), cur = op.type === 'TABLE' ? op.table : '', at = cur && M.GEN[cur] ? M.genFrame(cur, op.pos) : -1;
  Object.keys(M.GEN).forEach(name => { items.push({ sep: true, label: name === 'PD' ? 'PHASE DISTORTION' : name === 'NOISE' ? 'NOISE AND A WAVE' : name });
    M.GEN[name].forEach((/** @type {string} */ w, /** @type {number} */ x) => items.push({ cmd: 'op.shape', args: { k, table: name, x }, label: w, icon: null, on: cur === name && at === x, art: (/** @type {number} */ q) => M.genWave(name, x, name === 'PD' ? 90 : name === 'NOISE' ? 85 : 64, q, op.table === 'NOISE' ? op.posZ || 0 : 0) })); });
  const sets = D.romTables().filter((/** @type {any} */ t) => !M.GEN[t.name] && t.cat !== 'LFO').map((/** @type {any} */ t) => ({ name: t.name, cat: t.cat || 'ROM', frames: t.frames })).concat((M.song.tables || []).map((/** @type {any} */ t) => ({ name: t.name, cat: 'YOURS', frames: (t.frames || []).map(D.b64ToFrame) })));
  { const ch = /** @type {any} */ (A.patch()).chip; // (docs/CUBE.md) a sound with a chip: its wave RAM, a frame a wave
    if (ch && ch.on) { const w0 = (ch.wram || [])[0] || []; items.push({ sep: true, label: 'CHIP' }, { cmd: 'op.shape', args: { k, table: 'CHIP RAM' }, label: 'CHIP RAM', icon: null, on: cur === 'CHIP RAM', tip: 'The chip\'s own drawn waves as frames: SHAPE moves through them', art: (/** @type {number} */ q) => ((w0[Math.min(31, Math.floor(q * 32))] == null ? 8 : w0[Math.min(31, Math.floor(q * 32))]) - 7.5) / 7.5 }); } }
  let cat = '';
  sets.forEach((/** @type {any} */ t) => { if (t.cat !== cat) { cat = t.cat; items.push({ sep: true, label: cat }); }
    const fr = t.frames[0]; items.push({ cmd: 'op.shape', args: { k, table: t.name }, label: t.name, icon: null, on: cur === t.name, art: fr ? (/** @type {number} */ q) => fr[Math.min(255, Math.floor(q * 256))] : undefined }); });
  return items;
};
// an envelope: its shape in pixels, and its four times (where: 'op' an operator's, k which; 'menv' the mod envelope).
// Its corners are handles: drag the peak for the attack, the decay's corner for the decay (across) and the sustain (up and
// down), the sustain's end for the sustain, the last point for the release. A drag moves by whole logical pixels against
// the scale it began on (so the handle stays under the pointer), through the A/D/S/R fields' own command (env.value),
// and is one undo step.
const ENV_HANDLES = [['a'], ['d', 's'], ['s'], ['r']];
A.soundLo = { OPF, ENVF, PF, OPN };
// what the page's drawing reads
// the voice design a TABLE operator of the track shown plays LIVE, or null (its knobs' names, on SOUND's card)
A.liveDesignOf = (/** @type {number} */ k) => liveDesign(C.ctx(), k);
A.soundParts = { OPN, clamp, rnd, PP, opOf, chainOk, tabOf, OPF, ENVF, f, opBind, envBind, pBind, MORPH_MODES, AXES, morphMode, tableSetOf, morphEnvOf, axisDrivers, ENV_HANDLES };
})();
