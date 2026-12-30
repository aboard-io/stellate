// STELLATE 88 song kernel: the song's schema, one source for its types, ranges and defaults, read by the screen, the
// tests and the C++ defaults check (tests/ui/kernel.js compares it with model.js and src/stellate88/Model.cpp's
// defaults). validate(song) lists what is wrong; checkOp(doc, op) checks one op before the store applies it; migrate(song)
// brings any version up to the current one, purely (the input is never touched), and is idempotent. Defines
// window.S88Schema (and module.exports in node: build(M) from model.js).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const NM = () => root.S88Names || require('./names.js'); // (what a new scene is called: names.js)
const TYPES = root.S88SubTypes || require('./sub-types.js'); // (the types of SUB)
/** @param {S88Model} M the model (model.js): its lists and limits */
function build(M) {
  const S = /** @type {S88SchemaApi} */ ({});
  // ===================================================================== the builders
  /** @type {(min: number, max: number, def: number) => NumNode} */
  const int = (min, max, def) => ({ t: 'int', min, max, def });
  /** @type {(min: number, max: number, def: number) => NumNode} */
  const num = (min, max, def) => ({ t: 'num', min, max, def });
  /** @type {(def?: number) => NumNode} */
  const bit = (def = 0) => ({ t: 'int', min: 0, max: 1, def, bool: true });
  /** @type {(max: number, def?: string) => StrNode} */
  const str = (max, def = '') => ({ t: 'str', max, def });
  /** @type {(list: readonly unknown[], def?: unknown) => EnumNode} */
  const oneOf = (list, def) => ({ t: 'enum', list, def: def === undefined ? list[0] : def });
  /** @type {(fields: Record<string, SchemaNode>, o?: { req?: string[]; open?: boolean; each?: SchemaNode }) => ObjNode} */
  const obj = (fields, o = {}) => Object.assign({ t: /** @type {const} */ ('obj'), fields }, o);
  /** @type {(item: SchemaNode, min: number, max: number, o?: Partial<SchemaBase>) => ArrNode} */
  const arr = (item, min, max, o = {}) => Object.assign({ t: /** @type {const} */ ('arr'), item, min, max }, o);
  /** @type {(def?: unknown) => AnyNode} */
  const any = (def) => ({ t: 'any', def });
  /** @type {(...alts: SchemaNode[]) => OrNode} */
  const either = (...alts) => ({ t: 'or', alts, def: alts[0]?.def });
  /** @type {<N extends SchemaNode>(x: N) => N} */
  const nul = x => Object.assign({}, x, { nullable: true });
  const MIN_VERSION = M.SONG_MIN_VERSION, VERSION = M.SONG_VERSION;
  const WIDE = 1e7, maxB = M.MAX_BUSES || 16;
  S.T = { int, num, bit, str, oneOf, obj, arr, any, either, nul };

  // ===================================================================== the song (docs/STELLATE88.md section 1)
  // an envelope's MSEG (section 64): with points (each [ms, level 0..100, curve -100..100]) they replace A D S R; sus, ls
  // and le name points (-1 none), loop NONE, REPEAT, ALTERNATE or HOLD, inv turns it upside down; beats: the points' times are
  // thousandths of a beat, and not ms (sent to the engine as ms: S88D.envPlayed). over: laid over a sound that shapes its own notes
  // (os/core/envelope-kinds.js); ring: the sound plays on under its release, and does not end as the instrument does
  const env = obj({ a: num(0, 60000, 2), d: num(0, 60000, 400), s: num(0, 100, 80), r: num(0, 60000, 300),
    pts: arr(arr(num(-100, 60000, 0), 3, 3), 0, 16), sus: int(-1, 15, -1), ls: int(-1, 15, -1), le: int(-1, 15, -1),
    loop: oneOf(['NONE', 'REPEAT', 'ALTERNATE', 'HOLD'], 'NONE'), inv: bit(0), beats: bit(0), over: bit(0), ring: bit(0) });
  // a stage goes to a frame (to), or on a cube to a point (x, y, z 0..127, no `to`): the engine's Op::Stage
  const stage = obj({ to: int(0, 63, 2), x: num(0, 127, 0), y: num(0, 127, 0), z: num(0, 127, 0), time: num(0, 600000, 400), sync: int(0, 64, 0) });
  // morph.from: a frame, or a point on a cube ({x, y, z} 0..127)
  // mode (14.8): AUTO the path (missing: every song before), ENV an envelope (env, depth -100..100, axis) on the operator's point
  const morph = obj({ on: bit(0), from: either(int(0, 63, 0), obj({ x: num(0, 127, 0), y: num(0, 127, 0), z: num(0, 127, 0) })), stages: arr(stage, 0, 16), loop: int(0, 3, 0),
    mode: oneOf(['AUTO', 'ENV'], 'AUTO'), env: obj({ a: num(0, 10000, 0), d: num(1, 10000, 2000), s: num(0, 100, 40), r: num(1, 10000, 300) }), depth: num(-100, 100, 100), axis: oneOf(['X', 'Y', 'Z'], 'Z') });
  // a mangle (section 4): in a pattern's chain, or an operator's MANGLE chain (section 30, at most two)
  S.mangle = obj({ type: str(24, 'EUCLID'), on: bit(1), p: obj({}, { open: true }), prog: int(-1, 63, -1) }, { req: ['type'] }); // prog: a USER mangle's design (49, MANGLER DESIGN)
  S.op = obj({
    type: oneOf(M.OPTYPES, 'OFF'), wave: int(0, Math.max(M.DRUM_MODELS.length - 1, ...Object.values(M.KINDS).map(k => k.models.length - 1)), 0), pos: num(0, 127, 0), ratio: num(0, 32, 3), fine: num(-2400, 2400, 0), fixed: bit(0), hz: num(0, 30000, 440),
    level: num(0, 127, 100), fb: num(0, 127, 0), unison: int(1, 8, 1), detune: num(0, 100, 12), chorus: num(0, 8, 0), pan: num(-100, 100, 0), pw: num(0, 100, 50), bend: num(-100, 100, 0),
    sample: either(str(64, ''), int(-1, 99999, 0)), rrMode: int(0, 3, 1), slice: int(-2, 999, -1), start: num(0, 100, 0), rev: bit(0), keytrack: num(0, 100, 1), vel: num(0, 127, 50),
    cons: num(0, 127, 100), breath: num(0, 100, 0), env, table: str(32, 'SAW'), morph: nul(morph), damp: num(0, 100, 40), snap: num(0, 100, 50),
    choir: int(1, 8, 1), harmony: int(0, 4, 0), voiceType: int(0, 38, 1), posY: num(0, 127, 0), posZ: num(0, 127, 0), live: bit(0), // (live: 52, a TABLE playing its set's voice design per voice)
    // the singing voice (docs/STELLATE88.md section 21): len 0 is the voice type's length; singRing the singer's RING
    // its voice's own values (Voices you design; Model.cpp voiceFromJson's ranges): missing or null, its voiceType's
    voice: nul(obj({ name: str(24, ''), len: num(8, 30, 17.5), lo: int(0, 127, 48), hi: int(0, 127, 72), keep: bit(0), breath: num(0, 1, 0.03), jitter: num(0, 0.1, 0.008),
      shimmer: num(0, 0.5, 0.06), vibDepth: num(0, 4, 1), vibRate: num(0.2, 3, 1), wobble: num(0, 1, 0), gain: num(0.1, 2, 1), sharp: num(-100, 100, 0), nasal: num(0, 100, 0),
      round: num(0, 1, 0), bounce: num(0, 12, 0), swoop: num(0, 12, 0), apart: num(0, 100, 0), cackle: num(0, 1, 0), speed: num(0.25, 4, 1), tail: num(0, 4000, 0),
      fewest: int(1, 4, 1), buzz: bit(0), unvoiced: bit(0),
      press: num(0, 1, 0), growl: num(0, 100, 0), whistle: num(0, 100, 0), flip: num(0, 7, 0), cubeReg: num(-24, 24, 0), snap: bit(0), scat: bit(0) })),
    engine: int(0, 6, M.SING_DEFAULTS.engine ?? 6), seng: arr(int(-1, 5, -1), 0, 4),
    glottis: int(0, 1, 0), len: num(0, 19, 0), rd: num(0.3, 2.7, 0.8), effort: num(0, 100, 50), singRing: num(0, 100, 15),
    open: num(-100, 100, 0), tongue: num(-100, 100, 0), nasal: num(0, 100, 0), growl: num(0, 100, 0), fry: num(0, 100, 0), vibRate: num(3, 9, 5.5), vibDelay: num(0, 2000, 250), style: num(0, 9, 0),
    vibReg: num(0, 100, 60), scoop: num(0, 100, 15), overshoot: num(0, 100, 40), diction: num(0, 100, 50), legato: num(0, 100, 50), just: num(0, 100, 0),
    scatter: num(0, 100, 40), spread: num(0, 100, 20), blend: num(0, 100, 50), stage: num(0, 100, 40), inhale: num(0, 100, 0), whistle: num(0, 100, 0),
    wharm: num(2, 16, 8), shape: num(0, 100, 50), vsq: num(0, 100, 0), singCoarse: int(-48, 48, 0), singFine: num(-50, 50, 0),
    singer: int(0, M.SINGERS.length - 1, 0), phrasing: num(0, 100, 80), phraseAs: int(0, 3, 1), mixed: bit(0), // (THE SINGERs: how much, and as whom: SONG, FOLK, PATTER, POPULAR; a group of men and women)
    mangles: arr(S.mangle, 0, 2), // (its MANGLE chain, section 30: with one, the operator plays the chain's notes as a layer)
    sync: int(0, 4, 0), ring: int(0, 4, 0), // the chip tricks (section 24): hard sync, STELLATE 84 ring from operator 1..4 (A..D), 0 none
    // section 31: SUB (an octave under), a noise's DENSITY, PITCH MOD (how far the voice's pitch routes move it), ADDITIVE's partials
    sub: num(0, 100, 0), dens: num(0, 100, 50), pmod: num(0, 200, 100), partials: arr(num(0, 100, 0), 0, 16),
    // (docs/CUBE.md part two) a cube operator: the sound's path that drives its point (1..4, 0 none), its read rule (0 MIX,
    // 1 STEP), each axis a circle or not (wrapX/Y/Z: one turn 128), its origin (added to its point; routes move it apart)
    drive: int(0, 4, 0), rule: int(0, 1, 0), wrapX: bit(0), wrapY: bit(0), wrapZ: bit(0), originX: num(-127, 127, 0), originY: num(-127, 127, 0), originZ: num(-127, 127, 0),
    // FM6 and FM4 (section 70): the voice as its single-voice file's numbers (ui/os/core/fm.js)
    fm: arr(int(0, 127, 0), 0, 160),
    fmWave: arr(int(0, 8, 0), 6, 6), fmDb: bit(), // FM6 only, outside the SysEx voice
    // SAMPLE (section 31): COARSE semitones; ROOT the key it plays at its own pitch (-1 the sample's own); a chop it carries (frames; slice -2: BY KEY)
    coarse: int(-48, 48, 0), root: int(-1, 127, -1), slices: nul(arr(int(0, 1e8, 0), 0, 33)),
    // the vintage sample path (section 62): INTERP 0 NONE, 1 LINEAR, 2 CUBIC (missing), 3 GAUSS, 4 SINC; CODEC 0 NONE, 1 BLOCK 4,
    // 2 ADPCM 4, 3 MU-LAW 8, 4 LINEAR 8; XFADE, ms over the loop's end
    interp: int(0, 4, 2), codec: int(0, 4, 0), xfade: num(0, 1000, 0),
    // ADD RESYNTH's analysis kept (spec 57.8; Model.cpp resynthFrom): a frame every hop ms of the sample, each partial's
    // level 0..100 of g, its frequency over the sample's pitch (r), the noise left between them (n); none: analysed live
    rs: nul(obj({ hop: num(1, 10000, 32), g: num(0, 10, 1), n: num(0, 100, 0), r: arr(num(0, 32, 1), 0, 16), a: arr(arr(num(0, 100, 0), 0, 16), 0, 32) })),
    // BUILT (docs/INSTRUMENT.md 11): the user's own instrument, its description as design.instrument gave it (the engine
    // checks it, Instrument.h); none: the shipped one its wave picks
    inst: nul(obj({}, { open: true })),
    // NET (docs/MODELLER-GUIDE.md): its own patch, or cube of patches, as design.net gave it; none: the shipped one its wave picks
    net: nul(obj({}, { open: true })),
    out: int(0, maxB, 0), // the operator's own way out: 0 with its track, n bus n
  });
  // the music driver (section 24): a row lasts t ticks; c 0 a value, 1 LOOP to row v, 2 END; m, v, f, r by the table
  // (ARP: m 0 semitones, 1 a note; WAVE: v the wave or -1, f SYNC 1 RING 2 TEST 4 MUTE 8; PULSE and FILTER: m 0 SET, 1 ADD a tick; r resonance)
  const drvRow = obj({ t: int(1, 255, 1), c: int(0, 2, 0), m: int(0, 1, 0), v: int(-4095, 4095, 0), f: int(0, 15, 0), r: int(-1, 127, -1) });
  const drvTable = obj({ ops: int(0, 15, 1), rows: arr(drvRow, 0, 32) });
  S.drv = obj({ rate: int(0, 4, 0), sync: int(1, 48, 6), speed: num(10, 1000, 100), vib: obj({ depth: num(0, 1200, 0), speed: num(1, 255, 8), delay: num(0, 1000, 0) }),
    porta: num(0, 2400, 0), hr: int(0, 8, 0), chord: int(0, 16, 0), digi: bit(0), arp: drvTable, wave: drvTable, pulse: drvTable, filter: drvTable });
  // CHIP (section 63): the macros (a value a tick; loop and rel -1 none; mode: ARP 0 semitones, 1 a note, PITCH 0 cents
  // added a tick, 1 cents set), each operator's chip voice (0 none, PULSE TRI WAVE NOISE BUZZ), the period register's
  // clock, the mix (0 LINEAR, 1 CONSOLE), the buzzer (its shape, its period's ratio to the note, the gating square and
  // its pitch), wave RAM (up to 8 waves of 32 4-bit steps)
  const macro = (/** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ def) => obj({ v: arr(int(lo, hi, def), 0, 64), loop: int(-1, 63, -1), rel: int(-1, 63, -1), mode: int(0, 1, 0) });
  S.chip = obj({ rate: int(0, 4, 0), sync: int(1, 48, 6), voice: arr(int(0, 5, 0), 0, 4), clock: int(0, 4, 0), mix: int(0, 1, 0), buzz: int(0, 7, 0),
    ratio: num(0.125, 8, 1), sq: num(0, 100, 0), semi: num(-24, 24, 0), blep: int(0, 1, 0), wram: arr(arr(int(0, 15, 8), 0, 32), 0, 8),
    arp: macro(-96, 127, 0), pitch: macro(-4800, 4800, 0), vol: macro(0, 15, 15), duty: macro(0, 7, 2), noise: macro(0, 2, 0), cube: macro(0, 127, 0), cubeY: macro(0, 127, 0), cubeZ: macro(0, 127, 0), step: int(0, 1, 0) });
  // an LFO (section 31): div M.LFO_DIVS (an older song's sync is read as its division), depth LFO n AMOUNT's base, glide (GLIDE S&H,
  // DRAWN), steps DRAWN's drawn table (16 or 32, -100..100; none: the old curve)
  // table, pos, posY: a CUBE LFO's set and where it stands in it (docs/CUBE.md)
  // rate under 0: slower than 50 s a cycle; phase: where in its cycle it starts, degrees
  // pts: DRAWN's points, in place of its steps: [place in the turn 0..1000, level, bend of the line into it]. skew: where the turn's
  // middle is. wait: ms before it begins (delay: how long it then takes to come in). once: one turn a note. share: one for all the notes
  const lfo = obj({ shape: int(0, 13, 0), rate: num(-64, 127, 50), phase: num(0, 360, 0), div: int(0, 20, 0), delay: num(0, 10000, 0), retrig: bit(1), uni: bit(0),
    depth: num(0, 100, 100), glide: num(0, 100, 0), steps: arr(num(-100, 100, 0), 0, 32), table: str(32, 'LFO SHAPES'), pos: num(0, 127, 0), posY: num(0, 127, 0), posZ: num(0, 127, 0),
    pts: arr(arr(int(-100, 1000, 0), 3, 3), 0, 16), skew: num(-100, 100, 0), wait: num(0, 10000, 0), once: bit(0), share: bit(0) });
  // a route: a source (M.MOD_SRCS: 12 LFO 3, 13 LFO 4, 14 RELEASE VEL, 15 PRESSURE), a destination by name (M.DESTS; an older song's number reads as
  // the name it always was: M.destId), an amount
  const route = obj({ src: int(0, (M.MOD_SRCS || []).length - 1 || 15, 0), dst: either(Object.assign(oneOf(M.DESTS ? M.DESTS.map(x => x.id) : ['OFF'], 'OFF'), { also: (/** @type {unknown} */ v) => typeof v === 'string' && !!M.destOf?.(v) }), int(0, 24, 0)), amt: num(-100, 100, 0),
    via: int(0, (M.MOD_SRCS || []).length - 1 || 15, 0) }); // (via: a second source the amount is scaled by, section 31)
  // an insert slot (a track's, a bus's, a pad strip's). key, keyPad, keyHp (section 35): what a COMPRESSOR or NOISE
  // GATE listens to: -1 the track itself, or another track (by index; keyPad -1 the whole track, 0..15 one pad of a kit);
  // the key's high-pass, 0 off, else the LOW CUT's scale (M.eqCutHz)
  const maxT = M.MAX_TRACKS || 32;
  // free-form linear clips and timeline markers
  S.freeNote = obj({ t: num(0, 1e6, 0), dur: num(0.001, 1e6, 0.25), pitch: int(0, 127, 60), vel: int(1, 127, 100), chan: int(0, 15, 0), bend: num(-8192, 8191, 0) }, { req: ['t', 'pitch'] });
  S.freeCc = obj({ t: num(0, 1e6, 0), cc: int(0, 127, 1), val: int(0, 127, 0) }, { req: ['t', 'cc', 'val'] });
  S.freeClip = obj({ id: str(32, ''), start: num(0, 1e6, 0), dur: num(0.001, 1e6, 4), offset: num(0, 1e6, 0), rate: num(0.0625, 16, 1),
    pitchSemi: num(-48, 48, 0), gainDb: num(-60, 24, 0), fadeIn: num(0, 1e6, 0), fadeOut: num(0, 1e6, 0),
    fadeCurve: oneOf(M.FADE_CURVES || ['LINEAR', 'EQUAL', 'SCURVE', 'EXP'], 'EQUAL'), warpPts: arr(arr(num(0, 1e6, 0), 2, 2), 0, 256),
    loop: bit(0), mute: bit(0), media: int(0, 0x7FFFFFFF, 0), notes: arr(S.freeNote, 0, 8192), cc: arr(S.freeCc, 0, 8192),
    name: str(40, ''), color: str(16, '') }, { req: ['start', 'dur'] });
  S.marker = obj({ id: str(32, 'mk1'), name: str(40, 'MARKER'), timeBase: oneOf(M.FREE_TIME_BASES || ['SECONDS', 'BEATS', 'SMPTE'], 'BEATS'),
    at: num(0, 1e6, 0), color: str(16, '') }, { req: ['id', 'at'] });
  const motion = arr(num(0, 100, 0), 0, 16);
  const joins = arr(obj({
    from: int(-1, 14, 0), to: int(-1, 14, 1),
    kind: oneOf(['all','lows','highs','loud','quiet','removed','listens']),
    level: num(0, 100, 100), split: num(0, 100, 50),
    levels: motion, splits: motion, rate: num(0, 20, 1),
    levelDepth: num(-100, 100, 0), splitDepth: num(-100, 100, 0)
  }), 0, 54);
  const pluginMacroBind = obj({ paramId: int(0, 0xFFFFFFFF, 0), name: str(48, ''), lo: num(0, 1, 0), hi: num(0, 1, 1) });
  const plugin = obj({
      slot: int(0, 14, 0), pluginId: str(128, ''), name: str(64, ''), vendor: str(64, ''), bundlePath: str(256, ''),
      format: oneOf(['CLAP', 'AU', 'VST3', 'NONE'], 'CLAP'), isInstrument: bit(0), bypass: bit(0),
      latencySamples: int(0, 65535, 0), macros: arr(num(0, 1, 0.5), 0, 8), macroNames: arr(str(32, ''), 0, 8),
      macroMap: arr(nul(pluginMacroBind), 0, 8),
      stateRef: str(96, ''),
      frozenMediaId: int(0, 0x7FFFFFFF, 0), frozenName: str(64, ''), frozenHash: str(96, ''), preferFreeze: bit(0),
      state: oneOf(['Empty', 'Live', 'Frozen', 'Crashed', 'Loading', 'Missing'], 'Empty'),
    }, { open: true });
  const insert = obj({ ext:plugin, cell: int(0, 14, 0), rack: bit(0), // (rack: it came with the track's rack, and goes with it)
    send: int(0, 3, 0), threshold: num(-60, 0, -24), hears: bit(),
    pattern: int(0, 65535, 4369), length: int(1, 16, 16), sendSteps: arr(int(0,3,0),0,16),
    type: oneOf(M.INSERT_TYPES.map(t => t.name), 'OFF'), p: arr(num(0, 100, 50), 0, M.INSERT_CAPACITY), mix: num(0, 100, 100), mode: int(0, M.FILTERS.length - 2, 0), on: bit(1),
    gain: num(-40, 40, 0), sync: int(-1, 1, -1), div: int(0, 12, 0), // (gain: dB on what it adds, a preset's trim or a send's; sync, div: an echo's TIME free at 0, a chorus's RATE a division at 1; -1 as the effect has it)
    key: int(-1, maxT - 1, -1), keyPad: int(-1, 15, -1), keyHp: num(0, 127, 0),
    prog: int(-1, 63, -1), // (section 49: a USER insert's program, song.micro[prog]; -1 none)
    rows: arr(str(480, ''), 0, 8), // Beatlab lanes and slice order
    extHwSend: int(-1, 15, -1), extHwRet: int(-1, 15, -1), extHwLat: int(0, 65535, 0) }); // (EXT HW: IoMatrix send/return pair & ping latency)
  S.insert = insert;
  // Looplab.h: each deck's playback gain is a percentage of the recorded signal.
  const loopParams = arr(num(0,100,50),0,M.INSERT_CAPACITY), loopGain = num(0,150,75);
  const gains = [5,17,29,41];

  // @handbook insert-chains
  // A track, each drum pad, each bus and the master mix can own an effects grid.
  // An insert's cell is its row times five plus its column, starting at zero.
  // Strip joins name cells. Automation still addresses inserts by slot.
  // Check pads in alternate sounds too. A loop can run a separate chain on every
  // pass. Use the same paths when validating a song and when moving a sidechain
  // input after an edit.
  // @endhandbook
  S.forEachInsertChain = (song, visit) => {
    (song.tracks || []).forEach((/** @type {Track} */ track, /** @type {number} */ t) => {
      visit(['tracks', t, 'inserts'], track.inserts || []);
      [track, ...(track.sounds || [])].forEach((sound, i) => {
        const path = i ? ['tracks', t, 'sounds', i - 1] : ['tracks', t];
        sound.kit?.forEach((/** @type {{ strip?: PadStrip | null } | null | undefined} */ pad, /** @type {number} */ p) => {
          if (pad?.strip?.inserts || pad?.strip?.joins?.length) visit([...path, 'kit', p, 'strip', 'inserts'], pad.strip.inserts || []);
        });
      });
    });
    song.buses?.forEach((/** @type {Bus} */ bus, /** @type {number} */ b) => visit(['buses', b, 'inserts'], bus.inserts || []));
    if (song.mix?.inserts || song.mix?.joins?.length) visit(['mix', 'inserts'], song.mix.inserts || []);
    song.loss?.forEach((/** @type {LossRoute} */ loop, /** @type {number} */ i) => {
      if (loop?.inserts) visit(['loss', i, 'inserts'], loop.inserts);
    });
  };
  // the strip EQ (14.1): 0..127 each; gains 64 flat (0 -15 dB, 127 +15 dB); the frequencies and Q on log scales through
  // their defaults (lowF 20..500 Hz, 64 = 100 Hz; midF 200 Hz..8 kHz, 55 = 1 kHz; midQ 0.3..6, 51 = 1; highF 1.5..16 kHz,
  // 90 = 8 kHz: M.eqLowHz, M.eqMidHz, M.eqQ, M.eqHighHz). Missing: flat (bypassed). A track's, a bus's, a pad's, the master's
  const eqS = (() => { const d = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 };
    return obj({ on: bit(d.on), low: num(0, 127, d.low), lowF: num(0, 127, d.lowF), mid: num(0, 127, d.mid), midF: num(0, 127, d.midF), midQ: num(0, 127, d.midQ), high: num(0, 127, d.high), highF: num(0, 127, d.highF), cut: num(0, 127, 0), mid2: num(0, 127, 64), mid2F: num(0, 127, 93), mid2Q: num(0, 127, 51), top: num(0, 127, 0) }); })(); // (cut: LOW CUT, 0 off; M.eqCutHz)
  // ---- the MXA-88 desk (section 35): a kit pad's strip (in the kit, so a kit preset carries it; missing: as it came,
  // pass-through): level (100 unity), pan, sends to the buses (sendPre: before its fader), its inserts, the EQ
  S.padStrip = obj({ level: num(0, 127, 100), pan: num(-100, 100, 0), sends: arr(num(0, 100, 0), 0, maxB), sendPre: arr(bit(0), 0, maxB), joins, inserts: arr(insert, 0, WIDE), eq: nul(eqS), depth: nul(num(0, 100, 25)) }); // (depth: where it stands on the stage, front to back. None: it is not on it)
  // THE PATH (docs/CUBE.md part two; M.path): places (x, y, z 0..127; time ms to reach it, or sync a division of
  // SYNC_BEATS; smooth an eased leg), a loop point and a release point (place numbers, -1 none)
  const place = obj({ x: num(0, 127, 0), y: num(0, 127, 0), z: num(0, 127, 0), time: num(0, 600000, 400), sync: int(0, 12, 0), smooth: bit(0) });
  // lib: the library path it is a copy of (song.paths, by name; '' the sound's own), laid at scale (its times over the
  // library's), free (a note picks it up where the last left it)
  S.path = obj({ places: arr(place, 0, 16), loop: int(-1, 15, -1), rel: int(-1, 15, -1), lib: str(16, ''), scale: num(0.001, 1000, 1), free: bit(0) });
  // the song's PATHS library (M.libPath): named, coloured, with its own clock
  S.libPath = obj({ name: str(16, 'PATH'), col: int(0, 7, 0), places: arr(place, 1, 16), loop: int(-1, 15, 0), rel: int(-1, 15, -1), bars: num(0, 64, 0), ratio: num(0.125, 8, 1), free: bit(0) });
  const instrument = obj({
    family: oneOf(['model', 'drums']), id: oneOf(Object.keys(M.INSTRUMENTS)),
    controls: obj({}, { each: int(-100, 200, 0) })
  }, { req: ['family', 'id', 'controls'] });
  // Frame ends are inclusive, as in SFZ. The open fields are controller
  // numbers, curve points and modulation destinations.
  const region = obj({
    sample: int(-1,99999,0), right: int(0,99999,0), lokey: int(-1,127,0), hikey: int(-1,127,127),
    lovel: int(0,127,0), hivel: int(0,127,127), pitch_keycenter: int(0,127,60),
    pitch_keytrack: num(-1200,1200,100), tune: num(-12000,12000,0),
    loop_start: int(0,100000000,0), loop_end: int(0,100000000,0), loop_crossfade: num(0,60,0),
    loop_mode: oneOf(['no_loop','one_shot','loop_continuous','loop_sustain']),
    trigger: oneOf(['attack','release','release_key','legato','first']),
    offset: int(0,100000000,0), end: int(-1,100000000,0)
  }, {open:true,req:['sample']});
  S.patch = obj({
    sampler: obj({regions: arr(region,1,12338), notes: str(262144,''), control: obj({},{open:true}), curves: arr(obj({},{open:true}),0,128)}),
    instrument, tinkleBell: bit(0), modelVelocity: int(0, 100, 50), tuningCents: int(-100, 100, 0),
    name: str(24, 'INIT'), algo: int(0, 11, 11), filter: int(0, M.FILTERS.length - 1, 1), fshape: num(0, 127, 64), rack: arr(num(0, 100, 50), 0, 12), rackCube: bit(0), cut: num(0, 127, 110), res: num(0, 127, 10), drive: num(0, 127, 0), grit: num(0, 127, 0),
    filter2: int(0, M.FILTERS.length - 1, 0), cut2: num(0, 127, 127), res2: num(0, 127, 0), fenv2: num(-127, 127, 0), fshape2: num(0, 127, 64), push: num(-24, 24, 0), // (the second filter, after the drive; push: dB into the drive)
    keytrack: num(0, 100, 30), fenv: num(-127, 127, 0), menv: env, glide: num(0, 5000, 0), glideMode: int(0, 2, 0), keep: int(0, 1, 0), priority: int(0, 2, 0), again: int(0, 1, 0), voices: int(0, 32, 0), accent: num(0, 100, 50), panMode: int(0, 3, 0),
    width: num(0, 200, 30), bits: int(8, 16, 16), rate: int(0, 3, 0), law: int(0, 1, 0), crush: num(0, 100, 0), age: num(0, 127, 0), level: num(0, 127, 90), note: int(0, 127, 60), choke: int(0, 16, 0), slop: num(0, 100, 15),
    micPair: int(0, 1, 0), micLX: int(0, 100, 27), micLY: int(0, 100, 62), micRX: int(0, 100, 73), micRY: int(0, 100, 62), micHeight: int(0, 100, 32), micPattern: int(0, 2, 1),
    player: num(0, 100, 0), handling: num(0, 100, 50), board: num(0, 100, 0), sympathy: num(0, 100, 0), hammerNoise: num(0, 100, 0),
    gain: num(-24, 24, 0), // MXA-88: the preset's loudness trim in dB (the leveller's), applied per track
    speech: obj({ rate: num(10, 400, 100), size: num(10, 400, 100), vib: num(0, 100, 30), glide: num(0, 100, 35) }),
    ops: arr(S.op, 1, 4), lfo: arr(lfo, 0, 4), mod: arr(route, 0, 32),
    drv: nul(S.drv), // ---- the music driver (section 24): none, or its tables
    chip: nul(S.chip), // ---- CHIP (section 63): none, or its macros and voices
    paths: arr(S.path, 0, 4), // (docs/CUBE.md part two) its paths, sources PATH n X Y Z
    strip: nul(S.padStrip), // ---- the MXA-88 desk: a kit pad's strip (section 35)
    materialMode: int(0,5,0),
    materialOrigin: arr(num(0,100,0),0,16),
    materialMix: arr(num(0,1,0),0,16),
    materialCorners: arr(arr(num(0,100,0),19,19),0,4),
    material: arr(num(0, 100, 0), 0, 22), // NEURON instrument Wavecube and shared resonator
    n9Input: arr(arr(num(-100, 100, 0), 4, 4), 0, 4), // [source track, destination voice, mode, amount]
    n9Mat: arr(arr(num(-100, 100, 0), 4, 4), 0, 12), // NEURON 12-point inter-voice patch matrix: [src, dst, mode, amt]
  });
  // the words (spec 21.x): w the syllable a note sings ("hal-" goes on into the next, "-" carries the vowel on, "_" a breath),
  // ph its own phonemes (ARPAbet), cl how many ms before the beat its consonants start (-1: as long as they are)
  // x: the note's own expression (src/stellate88/Mpe.h): b its bend in semitones, p its pressure, y its slide (CC 74, 64 at
  // rest), each [t, v, t, v ...], t in steps from the note's start, read in straight lines, the last held
  S.noteX = obj({ b: arr(num(-96, 1023, 0), 0, 256), p: arr(num(0, 1023, 0), 0, 256), y: arr(num(0, 1023, 0), 0, 256) });
  // in a SUB (section 19.1): id names a note for lines; lines end on this note, each from a note's id; group and place
  S.SUB_WHEN = ['PLAYS', 'RESTS']; S.SUB_THEN = ['PLAY', 'STOP']; S.SUB_HOW = ['RANDOM', 'IN TURN', 'SHUFFLE'];
  S.subLine = obj({ from: int(1, 1024, 1), when: oneOf(S.SUB_WHEN, 'PLAYS'), then: oneOf(S.SUB_THEN, 'PLAY') }, { req: ['from'] });
  S.note = obj({ layer: int(0, 4095, 0), band: bit(0), id: int(0, 1024, 0), lines: arr(S.subLine, 0, 48), group: int(0, 8, 0), place: int(0, 255, 0), s: int(0, 255, 0), n: int(0, 127, 60), l: num(0.01, 256, 1), v: int(1, 127, 100), p: int(0, 100, 100), c: int(0, 5, 0), r: int(1, 8, 1), o: num(-100, 100, 0), g: bit(0), a: bit(0),
    vc: int(1, 4, 1), sp: int(-2, 2, 0), tup: arr(int(1, 16, 1), 2, 3),
    w: str(24, ""), ph: str(64, ""), cl: int(-1, 400, -1), rv: int(0, 127, 64), f: num(0, 60, 0), j: int(0, 15, 0), fi: int(0, 5, 0), ink: int(0, 1e9, 0), x: S.noteX }, { req: ["s", "n"] }); // (rv: its release velocity, spec 57.3; j: how a bow or a breath joins it, docs/SCORE-PLAYER.md; fi: the finger printed for it, 1 a thumb; ink: it came from the track's sheet, chalk.js; vc/sp/tup: staff voice, spelling alteration, tuplet ratio)
  // version 3 (section 11): a pattern carries its mangles and its lanes. A lane's dst names what it moves: a perform
  // parameter or a synth target by its name in LANE.DSTS ('CUTOFF', 'SEND A' ...), 'VELOCITY', or a mangle's parameter
  // as 'MANGLE <index in pattern.mangles> <parameter id>' ('MANGLE 0 hits').
  S.LANE_PLAY = ['LOOP', 'ONCE', 'PINGPONG'];
  // shape: how it moves between its steps (STEP a level per step; spec "Lane shapes"); intensity: how far the shape goes
  S.LANE_SHAPES = ['STEP', 'GLIDE', 'CURVE', 'RISE', 'FALL'];
  S.lane = obj({ handles: arr(int(0,255,0),0,256), steps: int(0,256,0), tail: arr(int(-1,127,-1),0,256), dst: str(64, 'CUTOFF'), vals: arr(int(-1, 127, -1), 0, 256), play: oneOf(S.LANE_PLAY, 'LOOP'), on: bit(1), shape: oneOf(S.LANE_SHAPES, 'STEP'), intensity: int(0, 100, 50) }, { req: ['dst', 'vals'] });
  // a SUB (section 19): a rectangle of the pattern (steps s..s+len-1, rows lo..hi: notes, or pads on a drum track) with
  // a chain of variants, each played rep loops in turn. The shown variant (sel) is the pattern's own notes inside the
  // rectangle (its stored notes are empty); the others keep theirs, steps from s and rows from lo
  S.subGroup = obj({ how: oneOf(S.SUB_HOW, 'RANDOM'), n: int(1, 64, 1) });
  S.subVar = obj({ rep: int(1, 16, 1), notes: arr(S.note, 0, 1024), groups: arr(S.subGroup, 0, 8) }, { req: ['rep', 'notes'] });
  const panelInt = int(Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 0);
  const panelControl = obj({ key: str(64, ''), value: either(panelInt, arr(bit(0), 1, 12), str(24, '')) });
  const subPanel = obj({ src: str(20000, ''), controls: arr(panelControl, 0, 16), input: arr(int(0, 167772159, 0), 0, 4096) }, { req: ['src', 'controls'] });
  // type: what makes its notes, and that type's own field (sub-types.js)
  S.sub = obj({ ...TYPES.fields({ obj, arr, int, num, bit, str, oneOf }), panel: subPanel, s: int(0, 255, 0), len: int(1, 256, 1), lo: int(0, 127, 0), hi: int(0, 127, 127), sel: int(0, 15, 0), vars: arr(S.subVar, 1, 16) }, { req: ['s', 'len', 'lo', 'hi', 'vars'] });
  // spans: the clips in it, where it was written for a part with clips that start or stop inside the part (ui/os/doc/cells.js).
  // Of a clip's music, that goes round for ever: loop, how long it is; at, the step of it the span starts on; src, its
  // place in srcs, where the notes of the span are not all of it; plays, how often it had played before. on: the clip goes
  // on from the part before; more: into the next. stop, nat and rest are its moved end (the Clip of cells.js)
  const far = int(-1e9, 1e9, 0);
  S.span = obj({ s: int(0, 255, 0), len: int(1, 256, 1), name: str(16, ''), on: bit(0), more: bit(0), at: far, loop: int(1, 1e6, 16), src: int(0, 255, 0), plays: int(0, 1e9, 0), stop: far, nat: far, rest: far, of: int(1, 1e9, 1), die: arr(far, 4, 4), mute: arr(far, 0, 512) }, { req: ['s', 'len'] });
  // the music of a clip whole, as a pattern has it. (Where every time round was edited by hand it is as long as all of them)
  /** @param {ObjNode} node @param {Record<string, SchemaNode>} more @returns {ObjNode} */
  const long = (node, more) => obj({ ...node.fields, ...more }, node.req ? { req: node.req } : {});
  S.source = obj({ len: int(1, 1e6, 16), notes: arr(long(S.note, { s: int(0, 1e6, 0) }), 0, 65536), mangles: arr(S.mangle, 0, 16), lanes: arr(long(S.lane, { vals: arr(int(-1, 127, -1), 0, 1e6) }), 0, 32),
    subs: arr(S.sub, 0, 8), padSteps: arr(int(0, 256, 0), 0, 16), hand: arr(obj({ at: far, notes: arr({ ...S.note, req: ['n'] }, 0, 4096), lanes: obj({}, { open: true }) }, { req: ['at'] }), 0, 65536) }, { req: ['len', 'notes'] });
  const flagBool = either(bit(0), oneOf([true, false], false));
  S.transformCell = obj({
    r: int(0, 7, 0), c: int(0, 15, 0), tile: str(32, ''), params: obj({}, { open: true }),
    down: flagBool, up: flagBool, bypass: flagBool, mute: flagBool,
  }, { req: ['r', 'c'] });
  S.transformProgram = obj({
    id: str(64, 'custom'), name: str(64, 'Transform'), about: str(240, ''),
    rows: int(1, 8, 2), cols: int(1, 16, 4), seed: int(-2147483648, 2147483647, 1),
    live: flagBool, cells: arr(S.transformCell, 0, 128),
  }, { req: ['name', 'cells'] });
  S.transformLink = obj({
    id: str(64, ''), sourceTrack: int(0, 63, 0), sourcePattern: int(0, 63, 0),
    seed: int(-2147483648, 2147483647, 1), outputs: arr(arr(S.note, 0, 4096), 1, 4),
    sourceFrom: int(0, 4096, 0), sourceTo: int(1, 4096, 32),
    origLen: int(1, 256, 16), origName: str(24, ''),
    extension: obj({ k: int(0, 511, 0), scene: str(16, ''), bars: int(1, 256, 1), to: int(1, 256, 1) }),
    placedIn: str(16, ''), addedClef: arr(obj({}, { open: true }), 0, 8),
    voicesMade: arr(obj({}, { open: true }), 0, 3),
    targetTracks: arr(int(0, 63, 0), 1, 8), program: S.transformProgram,
    live: flagBool, baseNotes: arr(S.note, 0, 4096),
  }, { req: ['id', 'sourceTrack', 'targetTracks', 'program'] });
  // made: a clip that came from another track put it here (cells.js)
  // shaped: notes under page transforms. wordsLeft: words with no note to sing them.
  S.pattern = obj({
    padSteps: arr(int(0, 256, 0), 0, 16), name: str(24, 'A'), len: int(1, 256, 16),
    notes: arr(S.note, 0, 4096), mangles: arr(S.mangle, 0, 16), lanes: arr(S.lane, 0, 32),
    subs: arr(S.sub, 0, 8), spans: arr(S.span, 0, 256), srcs: arr(S.source, 0, 256),
    drawn: nul(arr(obj({}, { open: true }), 0, 16)), made: bit(0), id: int(1, 1e9, 1),
    spare: bit(0), wordsLeft: str(2000, ''), shaped: nul(obj({}, { open: true })),
    transform: nul(obj({
      program: S.transformProgram, live: flagBool, sourceNotes: arr(S.note, 0, 4096),
      sourceFrom: int(0, 4096, 0), sourceTo: int(1, 4096, 16),
      origLen: int(1, 256, 16), fragment: bit(0),
      seed: int(-2147483648, 2147483647, 1), outputs: arr(arr(S.note, 0, 4096), 1, 1),
    }, { open: true })),
  }, { req: ['name', 'len', 'notes'] });
  S.source.fields.transform = S.pattern.fields.transform;
  {
    const f = S.pattern.fields;
    /** @type {Record<string, SchemaNode>} */
    const own = {};
    for (const k of ['notes', 'mangles', 'lanes', 'subs', 'padSteps', 'spans', 'srcs']) { const fk = f[k]; if (fk) own[k] = fk; }
    f.units = obj({}, { open: true, each: obj(own) });
  } // (the beats of the machines in the track's rack, by id: os/core/rack-tracks.js)
  // two SUBs overlap when their steps and their rows both meet
  S.subsOverlap = (/** @type {SubRect} */ a, /** @type {SubRect} */ b) => a.s < b.s + b.len && b.s < a.s + a.len && a.lo <= b.hi && b.lo <= a.hi;
  // (lyric: a chant's, a word a note across the whole form, runs to 430 characters (ORGANUM, seed 8735); at 400 the
  // kernel refused the band's build and BUILD did nothing: the flake 'built: undefined')
  // an alternate tuning (2b.4): a Scala scale laid on the keys (Model.h's tuningTable); null or missing: equal temperament
  S.tuning = obj({ name: str(24, 'EQUAL'), scale: arr(num(0, 100000, 1200), 0, 256), map: arr(int(-1, 255, -1), 0, 256), size: int(0, 256, 0), octave: int(0, 256, 0),
    first: int(0, 127, 0), last: int(0, 127, 127), root: int(0, 127, 60), keyed: bit(0), ref: int(-1, 127, -1), hz: num(0, 20000, 0) });
  // the lock (lock.js) that a pitch is drawn to, on the sheet and in the note editor; and what is drawn on the track's own sheet
  // (chalk.js). The engine is sent neither
  const beatGrid = obj({ id:str(40,''), name:str(80,''), n:int(1,64,8), turn:int(0,63,0), period:num(.01,2**27,16),
    hits:arr(num(0,2**27,0),1,65536), weights:arr(num(0,2,1),1,65536) },{ req:['id','period','hits','weights'] });
  S.lock = obj({ rhythm:nul(beatGrid), to: str(80, 'key'), pull: num(0, 100, 100), grid: num(0.25, 16, 1), time: num(0, 100, 0), name: str(60, ''), steps: arr(num(0, 12800, 0), 0, 128), period: num(1, 12800, 1200), names: arr(str(16, ''), 0, 128),
    up: arr(int(-64, 128, 1), 0, 64), down: arr(int(-64, 128, 1), 0, 64) });
  const chalkStroke = obj({ straight:bit(0), layer: int(0, 4095, 0), id: int(1, 1e9, 1), lock: nul(S.lock), k: int(0, 3, 0), fragment: bit(0), m: arr(int(0, 2 ** 32, 0), 3, 1200), q: num(0, 100, 0), sid: int(0, 1e9, 0), len: num(0, 256, 0), fine: num(-.5, .5, 0) }, { req: ['k', 'm'] });
  S.chalk = obj({ active: int(0, 4095, 0), layers: arr(obj({ hide: bit(0), mute: bit(0), mono: bit(0) }), 0, 4096), lock: nul(S.lock), how: oneOf(['slide', 'keys'], 'slide'), hide: bit(0), strokes: arr(chalkStroke, 0, 1200), put: arr(int(0, 2 ** 23, 0), 0, 512), lines: arr(obj({ id: int(1, 1e9, 1), orig: chalkStroke }, { req: ['id', 'orig'] }), 0, 256) });
  S.pattern.fields.chalk = S.chalk;
  S.track = obj({
    lock: nul(S.lock), chalk: nul(S.chalk),
    stickies: arr(obj({ id: str(48), bar: num(0, 9999, 0), beats: int(1, 128, 4), amount: num(0, 100, 50), program: nul(S.transformProgram) },
      { req: ['id', 'bar', 'beats', 'amount'] }), 0, 256),
    bounce: obj({ from:num(0,1e9,0), end:num(0,1e9,0), media:int(1,0x7FFFFFFF,1), added:bit(), moved:bit(), delay:int(0,65535,0), mute:bit(), solo:bit(), clips:arr(obj({}, {open:true}),0,256), comps:arr(obj({}, {open:true}),0,64) }, {req:['media']}),
    freeze: obj({ media: int(1, 0x7FFFFFFF, 1), stale: bit(0) }, { req: ['media'] }),
    name: str(24, 'TRACK'), color: str(12, 'RED'), mode: oneOf([0, 1, 3, 4], 0), patch: nul(S.patch), kit: nul(arr(S.patch, 1, 16)), lyric: str(2000, ''), word: int(0, 99999, 0),
    level: num(0, 100, 80), pan: num(-100, 100, 0), depth: nul(num(0, 100, 25)), width: num(0, 200, 100), sends: arr(num(0, 100, 0), 0, maxB), mute: bit(0), solo: bit(0), padMute: int(0, 0xFFFF, 0), padSolo: int(0, 0xFFFF, 0), patterns: arr(S.pattern, 1, 64), cur: int(0, 63, 0),
    div: int(0, 4, 1), groove: num(-100, 100, 0), human: num(0, 100, 0), shuffle: num(0, 100, 0), dynamics: num(0, 200, 100), clock: oneOf(['RESET', 'FREE'], 'RESET'), snap: bit(1), midiCh: int(0, 16, 1), midiPort: int(0, 4, 0), midiOutCh: int(1, 16, 1), midiLocal: bit(1), console: bit(0), follow: oneOf(['OFF', 'DEGREE', 'SEMITONE', 'CHORD TONES'], 'DEGREE'), still: bit(0), insert, joins, inserts: arr(insert, 0, WIDE), decay: num(0, 100, 50), dac: oneOf(['SONG', 'LADDER', 'CLEAN', '8-BIT'], 'SONG'), tuning: nul(S.tuning),
    // PARAPHONIC (section 65) on a POLY track; PLACE (67): where the track sits around the listener
    para: oneOf(['OFF', 'PARA', 'DIVIDE'], 'OFF'), paraTrig: oneOf(['ANY', 'FIRST'], 'ANY'),
    place: obj({ render: oneOf(['OFF', 'PHONES', 'SPEAKERS'], 'OFF'), az: num(-180, 180, 0), el: num(-90, 90, 0), dist: num(0.5, 50, 2), doppler: bit(0), air: bit(1) }),
    role: oneOf(M.ROLES || ['AUTO', 'DRUMS', 'BASS', 'LEAD', 'VOICE', 'PAD', 'KEYS', 'OTHER'], 'AUTO'), // MXA-88 (an old song's arbiter is ignored)
    // sounds (section 22): other sounds the track switches to at a section's sound change (sound 0 is its own)
    sounds: arr(obj({ name: str(24, 'SOUND'), patch: nul(S.patch), kit: nul(arr(S.patch, 1, 16)) }, { req: ['name'] }), 0, M.MAX_SOUNDS || 15),
    lang: oneOf(['EN', 'LA', 'JA', 'ES', 'KO', 'FR', 'DE', 'IT', 'PT', 'IPA'], 'EN'), vowel: oneOf(['WORDS', 'AH', 'EH', 'EE', 'OH', 'OO'], 'WORDS'), wordsFrom: int(-1, maxT - 1, -1), // the words' language; singing on one vowel while keeping the words; a track whose words it sings, by time (-1: its own)
    // more than one note at a time on a track that sings (os/app/singers.js); the track whose echo or hum this one is (-1: nobody's)
    manyVoices: nul(obj({ how: oneOf(['TOGETHER', 'DOUBLE', 'ECHO', 'THIRD', 'TOP', 'HUM'], 'TOGETHER'), beats: num(0.25, 32, 2), apart: oneOf(['SAME', 'OCTAVE'], 'SAME'), hum: oneOf(['OO', 'AH'], 'OO'), third: oneOf(['ABOVE', 'BELOW'], 'BELOW'),
      was: nul(obj({ choir: int(1, 8, 1), harmony: int(0, 4, 0), mixed: bit(0) })) }, { req: ['how'] })),
    voiceOf: int(-1, maxT - 1, -1),
    detached: bit(0), // explicitly left the Room
    stands: int(-1, 63, -1), // the body that plays this track in the Room (-1: none; docs/ROOM-SYNTHS.md)
    playsInto: int(-1, maxT - 1, -1), // the track whose instrument its notes play (-1: its own; src/stellate88/Hands.cpp)
    eq: eqS, // the strip EQ (14.1; missing: flat)
    // ---- the MXA-88 desk (section 35): where the strip goes (0 the master, n bus n), the sends taken before the fader,
    // the polarity inverted
    lossSends: arr(num(0, 100, 0), 4, 4),
    roomOut: int(0, maxB, 0), // output before seating
    auxOut: arr(int(0, maxB, 0), 4, 4), // a rack's AUX OUTs: the bus each goes to, 0 its main output (docs/RACKS.md)
    out: int(0, maxB, 0), vca: int(0, maxB, 0), sendPre: arr(bit(0), 0, maxB), phase: bit(0),
    // free-form linear track metadata & continuous clips (run alongside session/pattern tracks)
    free: bit(0), freeKind: oneOf(M.FREE_KINDS || ['MIDI', 'AUDIO'], 'MIDI'),
    timeBase: oneOf(M.FREE_TIME_BASES || ['SECONDS', 'BEATS', 'SMPTE'], 'SECONDS'),
    fps: num(23.976, 60, 30), autoMode: oneOf(M.AUTO_MODES || ['READ', 'TOUCH', 'LATCH', 'WRITE'], 'READ'),
    freeClips: arr(S.freeClip, 0, 512),
    vecOn: bit(0), vecX: num(0, 100, 50), vecY: num(0, 100, 50), vecOrbit: int(0, 3, 0),
    // a studio as this track's instrument (docs/STUDIO-INSTRUMENTS.md): which, its version, its name, what plays it, all it is
    host: nul(obj({ id: str(16, ''), v: int(1, 999, 1), name: str(24, ''), notes: oneOf(['KEYS', 'OWN'], 'KEYS') }, { open: true })),
    // the preset its instrument began from, and what its settings came to then (ui/os/core/rack-presets.js). The engine is not sent it
    preset: nul(obj({ for: str(64, ''), of: str(40, ''), id: str(80, ''), name: str(40, ''), sum: str(24, '') })),
    units: obj({}, { open: true, each: obj({}) }), // the machines in its rack that have a beat of their own (os/core/rack-tracks.js); so has each pattern
    mic: nul(obj({ name: str(40, ''), near: num(0, 30, 0) })), // the microphone chosen for it (ui/presets/mics.json): its console's when there is none
    mixWas: nul(obj({}, { open: true })), // what the song's console set here and what was there before it (ui/consoles.js). The engine is not sent it
    kindWas: nul(obj({}, { open: true })), // the sound it last had of each kind it is not on now, by kind (ui/sound-kinds.js). The engine is not sent it
    midiKnobs: obj({}, { open: true }), // the settings of it that follow a MIDI controller, by the controller's number: a place in the track (ui/os/app/midi-knobs.js)
    vid: int(0, 4, 0), // the VSE-88 channel this track's notes play (43.4; 0: none)
    // an AUDIO track's clips (section 44.1): a take (media, by id) placed at a sixteenth, trimmed, looped, faded
    clips: arr(obj({ media: int(1, 0x7FFFFFFF, 1), at: num(0, 1 << 20, 0), from: int(0, 0x7FFFFFFF, 0), len: int(0, 0x7FFFFFFF, 0), loops: int(1, 64, 1),
      fadeIn: int(0, 0x7FFFFFFF, 0), fadeOut: int(0, 0x7FFFFFFF, 0), gain: num(-60, 24, 0), lock: bit(1), bpm: num(M.BPM_MIN, M.BPM_MAX, 120),
      // (44.9: turned, transposed, warped; only what a clip has is written. comp: the comp that made it, 44.11; passes: a recording round a loop, where each later pass begins)
      mute: bit(0), rev: bit(0), pitch: num(-48, 48, 0), gainEnv:arr(arr(num(-96,1e9,0),2,2),0,4096), slices:arr(int(0,1e9,0),0,256), curveIn:num(-1,1,0), curveOut:num(-1,1,0), formantKeep: bit(), formant: num(-12, 12, 0), splitLoop: bit(), loopXfade: int(0, 48000, 0), cuts: arr(int(1, 1e9, 1), 0, 4096), curve: int(0, 2, 0), mode: oneOf(['BEATS', 'TONES', 'TEXTURE', 'FULL', 'REPITCH'], 'FULL'), grain: num(10, 500, 100), flux: num(0, 100, 25),
      marks: arr(arr(num(-1e6, 1e9, 0), 2, 2), 0, 4096), hits: arr(num(0, 1e9, 0), 0, 20000), passes: arr(num(0, 1e9, 0), 0, 256), name: str(40, ''), col: int(0, 7, 0), comp: str(16, ''),
      // the notes found in it, and what each should be instead (docs/PITCH.md; ui/os/doc/sung.js). Only what differs from as sung is written
      sung: obj({ v: int(1, 1, 1), notes: arr(obj({ a: int(0, 0x7FFFFFFF, 0), b: int(1, 0x7FFFFFFF, 1), was: num(0, 127, 60), to: num(0, 127, 60), drift: num(0, 100, 100), vib: num(0, 200, 100), bend: num(0, 100, 100),
        gain: num(-60, 24, 0), throat: num(-12, 12, 0), start: int(0, 0x7FFFFFFF, 0), end: int(1, 0x7FFFFFFF, 1) }, { req: ['a', 'b', 'was'] }), 0, 20000) }, { req: ['notes'] }) }, { req: ['media'] }), 0, 256),
    // comps (44.11): parts chosen from lanes, each lane a take from one of its frames; the clips it plays carry its id
    comps: arr(obj({ id: str(16, 'comp'), name: str(24, 'Comp'), at: num(0, 1 << 20, 0), len: num(0.02, 1 << 20, 16), fade: num(0, 500, 10), lock: bit(1), bpm: num(M.BPM_MIN, M.BPM_MAX, 120),
      lanes: arr(obj({ media: int(1, 0x7FFFFFFF, 1), from: int(0, 0x7FFFFFFF, 0), name: str(24, 'Take'), col: int(0, 7, 0) }, { req: ['media'] }), 1, 64),
      parts: arr(obj({ lane: int(0, 63, 0), q: num(0, 1 << 20, 0) }), 1, 1024) }, { req: ['id', 'lanes', 'parts'] }), 0, 64),
    // Multi-bus I/O & hosted external plugins (CLAP/AU/VST3 + Auto-Freeze stem fallback)
    arm: bit(0), monitor: oneOf(['OFF', 'AUTO', 'IN'], 'AUTO'), inputBus: int(-1, 15, 0), outputBus: int(0, 15, 0),
    cueSend: arr(num(0, 1, 0), 0, 2),
    extPlugins: arr(plugin, 0, 4),
  }, { req: ['name', 'mode', 'patterns'] });
  { const f = S.track.fields, uNode = f.units; if (uNode && uNode.t === 'obj' && uNode.each && uNode.each.t === 'obj') { const u = uNode.each.fields; for (const k of ['mode', 'patch', 'kit', 'sounds', 'shuffle', 'groove', 'human', 'dynamics', 'padMute', 'padSolo', 'div', 'lyric']) { const fk = f[k]; if (fk) u[k] = fk; } } }
  // ---- a bus (docs/machine/mixer.md): what tracks play into and send to, a strip of its own: effects, EQ, level, pan, sends, mute, solo
  S.bus = obj({ room: bit(0), name: str(24, 'Bus'), color: str(12, 'TEAL'), level: num(0, 100, 100), vca: num(0, 200, 100), pan: num(-100, 100, 0), depth: nul(num(0, 100, 25)), out: int(0, maxB, 0), fbLoop: int(0, 100, 0), sends: arr(num(0, 100, 0), 0, maxB), sendPre: arr(bit(0), 0, maxB),
    mute: bit(0), solo: bit(0), joins, inserts: arr(insert, 0, WIDE), eq: eqS }, { req: ['name'] });
  // a track's padMute, padSolo: a DRUMS track's pads muted and soloed live (bit n: pad n; a solo plays only its pads)
  // a scene: which pattern each track plays (-1: it rests), and the pads it drops on each drum track (padMute); a section: a scene placed in the song for some bars
  // chord sequences (a song has many; a scene picks one): a degree in the key or a fixed root, a quality, an inversion,
  // a bass note, a length in beats
  S.QUALS = (window.S88Chords || {}).QUALS || ['MAJ', 'MIN', '7', 'MAJ7', 'M7', 'DIM', 'M7B5', 'AUG', 'SUS2', 'SUS4', '6', 'M6', '9', 'ADD9', 'MIN9', '11', '13', '5'];
  // tr: the chord's own key change in semitones (a lifted chorus); beats may be a half (a chord on half a bar of 3/4)
  // root, bass, pedal: 'Bb', and in a tuning with more keys 'C^' and 'Ev', a key of it up or down (docs/TUNING-OCTAVES.md)
  // voicing: the composer's notes, semitones from the root at C4 (decimals: between two); addBass: the root doubled below; pedal: a held bass
  // note under this chord and span - 1 after it (theory.js, "the chord as the composer voices it")
  /** a chord's kind: a short name, or its notes over the root, "0 4 7 10 13" (ui/os/music/chord-kinds.js) */
  S.kind = { t: 'kind', list: S.QUALS, def: 'MAJ', ok: (/** @type {unknown} */ v) => typeof v === 'string' && !!M.chordTones(v) };
  S.chord = obj({ deg: str(6, 'I'), root: str(8, ''), q: S.kind, inv: int(0, 11, 0), bass: str(8, ''), beats: num(0.25, 256, 4), tr: int(-12, 12, 0),
    voicing: arr(num(-48, 48, 0), 0, 12), addBass: bit(0), pedal: nul(obj({ note: str(8, 'C'), span: int(1, 512, 1) }, { req: ['note', 'span'] })) }, { req: ['q', 'beats'] });
  // home: the chord its scenes' patterns are written against (kept when the chords are edited; none: the first chord)
  S.prog = obj({ clipAt: num(0, 65536, 0), id: str(16, 'p1'), name: str(24, 'CHORDS'), chords: arr(S.chord, 0, 512), home: nul(S.chord) }, { req: ['id', 'chords'] });
  S.scene = obj({ picture: nul(any(null)), id: str(16, 's1'), name: str(24, 'SCENE'), pats: arr(int(-1, 63, 0), 0, maxT), padMute: arr(int(0, 0xFFFF, 0), 0, maxT), color: str(12, ''), lanes: arr(S.lane, 0, 32), prog: str(16, ''),
    made: str(16, '') }, { req: ['id', 'pats'] }); // (made: a copy that a clip put in one part made, of this scene; 'rest': of a part put after the end. cells.js)
  // pc: a sound change per track at the section's start (-1 none; 0 the track's own sound; k its sound k)
  // a section's TRANSITION (the transition track): the DSP-88 TRANSITION run over its last bars into the next
  S.transition = obj({ beat:int(0,65535,0), beats:int(1,65536,4), mode: oneOf(M.REMIX_MODES.concat('SPL'), 'STUTTER'),
    title: str(15, 'SPL'), source: str(20000, ''), steps: arr(obj({ op: oneOf(M.TX_OPS, 'DRY'), parts: int(1, 16, 1) }, { req: ['op','parts'] }), 1, 16),
    length: oneOf(M.REMIX_LENGTHS || ['1 BAR'], '1 BAR'), mix: num(0, 100, 100), seed: int(0, 0xFFFFFF, 1),
    slice: oneOf(M.REMIX_SLICES || ['SHRINK'], 'SHRINK'), edit: oneOf(M.REMIX_EDITS || ['RANDOM'], 'RANDOM'), amount: num(0, 100, 50) }, { req: ['mode'] });
  // on: it was cut from the section before it, that had so many bars; grown: it was put after the end, for a clip (cells.js)
  S.section = obj({ on: int(1, 256, 1), grown: bit(0), picture: nul(any(null)), entrance: nul(any(null)), scene: str(16, 's1'), bars: int(1, 256, 4), repeat: int(1, 64, 1), pc: arr(int(-1, 15, -1), 0, maxT), vowel: arr(oneOf(['', 'WORDS', 'AH', 'EH', 'EE', 'OH', 'OO'], ''), 0, maxT), transition: nul(S.transition) }, { req: ['scene', 'bars'] });
  const table = obj({ name: str(24, 'USER 1'), frames: arr(str(400, ''), 1, 64), dims: arr(int(1, 64, 1), 3, 3),
    design: int(-1, 63, -1) }); // (section 49, VOICE DESIGN: the voice design it was printed from, song.micro's; -1 none, drawn)
  // the VSE-88's video (docs/STELLATE88.md 43.5; missing: no picture): four channels, each a voice of the video chip
  // A saved generator carries its own picture settings. The layer owns the mix and placement.
  const generatorFields = { gen: oneOf(['BARS', 'PLASMA', 'CYCLE', 'TUNNEL', 'STARS', 'NOISE', 'CUBE', 'WORDS', 'CLIP', 'GRID', 'SWOOP', 'GLOBE', 'FLARE', 'LASER', 'USER'], 'BARS'), seed: int(1, 9999, 1), speed: int(0, 255, 64),
    text: str(49, ''), font: oneOf(['SANS', 'WIDE', 'SERIF', 'PIXEL', 'NEWS', 'ROUND', 'SCRIPT', 'TECHNO', 'SLAB', 'TERMINAL', 'SPORT', 'STENCIL', 'BLOCK', 'DOTS', 'OUTLINE', 'STRIPES', 'SLANT', 'SHADOW', 'BUBBLE', 'TALL'], 'SANS'), look: oneOf(['CHROME', 'AIRBRUSH', 'NEON', 'SOLID'], 'CHROME'),
    k: arr(int(0, 255, 0), 0, 8), // (43.15) its source page's settings, 0 each the generator's own
    prog: int(-1, 63, -1) };
  S.vidChannel = obj({ ...generatorFields, fader: int(0, 255, 0),
    blend: oneOf(['ADD', 'MULTIPLY', 'SCREEN', 'DIFFERENCE', 'KEY'], 'ADD'), mute: bit(0), solo: bit(0),
    env: obj({ on: bit(0), a: int(0, 120, 2), d: int(0, 120, 6), s: int(0, 255, 200), r: int(0, 120, 12) }), x: int(-320, 320, 0), y: int(-200, 200, 0), zoom: int(32, 1024, 256),
    // (43.8) WORDS: what it says (two lines at a '/'), its font and look (43.10); CLIP: the slot, its loop, back and forth; the followers: what starts the envelope
    // (the track's notes, or also each syllable it sings), and the track's level on the opacity
    clip: int(0, 2147483647, 0), loopA: int(0, 63, 0), loopB: int(0, 64, 0), ping: bit(0), trig: oneOf(['NOTES', 'SYLLABLES'], 'NOTES'), level: bit(0),
    // (43.19) the DVE: the channel turned about X, Y and Z, in degrees (all 0: flat), seen from EYE pixels in front
    rotX: int(-360, 360, 0), rotY: int(-360, 360, 0), rotZ: int(-360, 360, 0), eye: int(64, 1024, 256),
    // (43.20) its pixel designs (song.micro's): a USER source's, the effect over it, its own wipe; -1 none
    fx: int(-1, 63, -1), wprog: int(-1, 63, -1) });
  // the master's effects (43.8, 43.15): TRAILS (SMEAR), FRAME ECHO (STUTTER: every n frames, mixed back), PULSE (a soft swell on the
  // beat: 0 off, then 1 BAR, 2 BEATS, 1 BEAT; DEPTH at most a quarter to white), SCANLINES, the SCREEN's look. STROBE: an old song's, read as PULSE
  S.vidMaster = obj({ trails: int(0, 255, 0), echo: int(0, 60, 0), echoMix: int(0, 255, 128), strobe: int(0, 4, 0), pulse: int(0, 3, 0), depth: int(0, 64, 32), scan: int(0, 255, 0),
    screen: oneOf(['SHARP', 'SOFT', 'TV'], 'SHARP'), aa: oneOf(['OFF', 'LOW', 'HIGH'], 'LOW') }); // (aa: ANTIALIAS, 43.36: the chip smooths the picture's edges)
  const clipVariation = obj({ rate:int(25,400,100), offset:int(0,255,0), repeat:int(0,256,0), reverse:bit(0),
      stride:int(-256,256,0), alternate:bit(0), flip:bit(0), hold:bit(0), mirror:bit(0), crop:int(100,400,100), cycle:int(0,64,0), bypass:bit(0) });
  // a cue (43.8, the video lane): at a bar, a channel cut or wiped in or out over beats, a wipe from the pattern generator's 372
  S.vidCue = obj({
    join: bit(0),
    generator: int(-1,2147483647,-1), mangle: clipVariation,
    slot: int(-1, 2147483647, -1), bar: int(0, 999, 0), ch: int(0, 3, 0), do: oneOf(['CUT IN', 'CUT OUT', 'WIPE IN', 'WIPE OUT', 'WORDS'], 'CUT IN'), wipe: int(-2, 371, 0), beats: int(1, 64, 4),
    // (43.10) the wipe's edge: SOFT, BORDER in one of eight colours, REVERSE
    soft: int(0, 64, 0), border: int(0, 32, 0), bcol: int(0, 7, 0), rev: bit(0),
    // (text on a cue) WORDS: from its bar the channel says text, until its next WORDS cue ('' gives it back its own)
    text: str(49, '') });
  // a clip (43.8): up to 64 frames at 320 x 200, a palette of 256 (12-bit), the frames run-length coded in base64
  S.vidClip = obj({ variation: clipVariation, name: str(24, 'CLIP'), n: int(1, 64, 1), pal: arr(int(0, 4095, 0), 256, 256), data: str(4000000, ''),
    note: str(200, ''), url: str(200, ''), info: str(200, ''), // (43.16: what the clip is, where it came from; info: the first songs' one line)
    title: str(60, ''), year: str(12, ''), cat: str(24, ''), licence: str(40, ''),
    // (43.18) PAINT's: a string a frame (each the frame's pairs, as data), in place of data; and colour cycling, ranges of
    // the palette turned round as it plays (rate: steps a second, or with beat steps a beat; rev: the other way)
    beats: int(0, 16, 0), fd: arr(str(180000, ''), 0, 64), cycle: arr(obj({ lo: int(0, 255, 1), hi: int(0, 255, 1), rate: int(0, 255, 0), beat: bit(0), rev: bit(0), on: bit(1) }), 0, 4) });
  // MOTION and SOLID (43.33, 43.34): a scene of shapes on the stage, each with keys on a timeline in sixteenths (a key
  // is a whole pose and the tween that leaves it), drawn each frame into a clip slot a channel's CLIP source plays
  const motPt = arr(int(-999, 999, 0), 2, 2);
  S.motKey = obj({ t: int(0, 256, 0), x: int(-999, 999, 160), y: int(-999, 999, 100), z: int(-999, 999, 0), s: int(1, 1600, 100), r: int(-3600, 3600, 0), rx: int(-3600, 3600, 0), ry: int(-3600, 3600, 0), p: int(0, 1000, 0), g: int(0, 1000, 1000),
    ease: oneOf(['LINEAR', 'EASE IN', 'EASE OUT', 'BOTH', 'STEP', 'GLIDE', 'CURVE', 'RISE', 'FALL'], 'LINEAR'), wait: bit(0) }, { req: ['t'] });
  S.motShape = obj({ kind: oneOf(['LINE', 'BOX', 'OVAL', 'POLY', 'TEXT', 'SPRITE', 'CUBE', 'BALL', 'TUBE', 'CONE', 'RING', 'LATHE', 'LETTER', 'TEAPOT', 'MODEL', 'CHART'], 'BOX'), col: int(0, 255, 1), fill: bit(1), w: int(1, 640, 80), h: int(1, 400, 60), n: int(3, 24, 5),
    pts: arr(motPt, 0, 64), text: str(24, ''), fit: int(0, 320, 0), clip: int(0, 7, 0), path: arr(motPt, 0, 128), follow: bit(0), vel: int(0, 100, 0), pitch: oneOf(['OFF', 'X', 'Y', 'PATH'], 'OFF'),
    shade: oneOf(['FLAT', 'SMOOTH', 'WIRE'], 'FLAT'), dither: bit(1), keys: arr(S.motKey, 1, 32),
    // a MODEL's: the LIBRARY's item by its name (FOLDER/NAME), or a model brought in (item IMPORT), its mesh packed (solid-lib.js's LIB.pack)
    item: str(64, ''), mesh: str(16384, ''),
    // a CHART's (solid-core.js): its numbers in words, drawn as a pie, bars, a line or an area, the pie's slice pulled out
    // (0: none); a key's g is how much of it is built (GROW)
    data: str(64, ''), chart: oneOf(['PIE', 'BARS', 'LINE', 'AREA'], 'PIE'), pull: int(0, 8, 1) }, { req: ['kind', 'keys'] });
  S.motScene = obj({
    variation: clipVariation,
    panel: obj({ src: str(20000, ''), controls: arr(panelControl, 0, 6) }, { req: ['src', 'controls'] }),
    // Addresses 0..7 use a Paint backing. Higher addresses identify
    // independent scenes whose palette travels with the display list.
    pal: arr(int(0,4095,0),256,256),
    name: str(16, 'SCENE'), slot: int(0, 2147483647, 7), bars: int(1, 16, 2), loop: bit(1), bg: int(0, 255, 0), track: int(-1, maxT - 1, -1), shapes: arr(S.motShape, 0, 16),
    cam: obj({ yaw: int(-360, 360, 0), pitch: int(-90, 90, 0), eye: int(64, 4000, 400) }), lights: arr(obj({ az: int(-360, 360, 0), el: int(-90, 90, 0), level: int(0, 100, 0) }), 2, 2), amb: int(0, 100, 20),
    // (43.34) the camera, the room and the lights keyed on the timeline: none, the scene's own above throughout
    camKeys: arr(obj({ t: int(0, 256, 0), ease: oneOf(['LINEAR', 'EASE IN', 'EASE OUT', 'BOTH', 'STEP', 'GLIDE', 'CURVE', 'RISE', 'FALL'], 'LINEAR'), yaw: int(-360, 360, 0), pitch: int(-90, 90, 0), eye: int(64, 4000, 400),
      amb: int(0, 100, 20), az0: int(-360, 360, -40), el0: int(-90, 90, 40), level0: int(0, 100, 80), az1: int(-360, 360, 120), el1: int(-90, 90, 10), level1: int(0, 100, 0) }, { req: ['t'] }), 0, 32) }, { req: ['shapes'] });
  // Video channel 1 is the top layer.
  S.video = obj({ v: int(2, 2, 2), fps: oneOf([30, 25], 30), wide: bit(0), channels: arr(S.vidChannel, 4, 4), generators: arr(obj({name:str(24,'SCENE'), variation:clipVariation, ...generatorFields}),0,2147483647), master: nul(S.vidMaster), cues: arr(S.vidCue, 0, 8000), clips: arr(nul(S.vidClip), 0, 2147483647), motion: arr(nul(S.motScene), 0, 2147483647),
    kara: nul(obj({ on: bit(0), t: int(-1, maxT - 1, -1), bars: bit(1) })) }); // karaoke: the lines of the track that sings, over the picture
  // meter.step: the grid's steps in one beat of a cycle, 0 when a bar is the grid's own sixteen. turned: a cycle
  // that ends on its heavy stroke, laid with that stroke on the bar's first beat (S88World.fit). theory: what the song took
  // from ui/spl/theory, by id (S88World.now says which of them it still keeps to)
  const theory = nul(obj({
    rhythm: str(80), scale: str(80), tuning: str(80), guide: str(80), example: str(80),
    own: arr(obj({ id: str(80), name: str(256) }, { req: ['id', 'name'] }), 0, 5)
  }));
  S.song = obj({
    rhythms:arr(beatGrid,0,64),
    v: int(MIN_VERSION, VERSION, VERSION), name: str(24, 'UNTITLED'), note: str(2000, ''), id: str(64, ''), bpm: num(M.BPM_MIN, M.BPM_MAX, 120), swing: num(50, 75, 50), swingDiv: oneOf([8, 16], 16), key: int(0, 11, 0),
    scale: { t: 'kind', list: M.SCALE_NAMES, def: 'MINOR', ok: (/** @type {unknown} */ v) => typeof v === 'string' && !!M.scaleSteps(v) }, meter: nul(obj({ num: int(1, 32, 4), den: oneOf([1, 2, 4, 8, 16], 4), groups: arr(int(1, 16, 1), 0, 16), unmetered: bit(0), cycleName: str(24, ''), step: int(0, 8, 0), turned: bit(0) })), theory, tuning: nul(S.tuning), ref: nul(obj({ n: int(0, 127, 69), hz: num(8, 12600, 440) })), master: num(0, 100, 85), tracks: arr(S.track, 1, maxT), tempo: arr(obj({ bar: num(0, 9999, 0), bpm: num(M.BPM_MIN, M.BPM_MAX, 120), to: oneOf(M.TEMPO_TO, 'HOLD') }), 0, 256), swell: num(-50, 50, 0),
    // the score player (docs/SCORE-PLAYER.md): how much, where the phrases begin, who has the tune from where, and a part's printed swells
    play: nul(obj({ amount: num(0, 100, 50), phrases: arr(num(0, 160000, 0), 0, 1024), tune: arr(arr(num(0, 160000, 0), 2, 2), 0, 1024), loud: arr(arr(num(0, 160000, 0), 0, 4096), 0, maxT) })),
    score: nul(obj({
      repeats: arr(obj({ fromBar: int(0, 4095, 0), toBar: int(0, 4095, 0), times: int(2, 64, 2), endings: arr(obj({ fromBar: int(0, 4095, 0), toBar: int(0, 4095, 0), passes: arr(int(1, 64, 1), 1, 16) }, { req: ['fromBar', 'toBar', 'passes'] }), 0, 16) }, { req: ['fromBar', 'toBar'] }), 0, 64),
      jumps: arr(obj({ kind: oneOf(['segno', 'coda', 'dacapo', 'dalsegno', 'tocoda', 'fine'], 'segno'), bar: int(0, 4095, 0), targetBar: int(-1, 4095, -1), afterRepeat: bit(1) }, { req: ['kind', 'bar'] }), 0, 64),
      clefs: any(null), bars: any(null), rests: any(null), marks: any(null), playMap: any(null)
    }, { open: true })),
    scenes: arr(S.scene, 1, 64), sections: arr(S.section, 0, 512), markers: arr(S.marker, 0, 512), curScene: int(0, 63, 0),
    prog: obj({ text: str(4000, ''), bars: int(1, 16, 2) }), progs: arr(S.prog, 1, 64), perform: obj({ smooth: oneOf(M.SMOOTH || ['JUMP', 'STEP', '1/4', '1 BAR', '2 BARS', '4 BARS'], 'STEP'), stutter: bit(0), stutterLen: int(0, 4, 2) }),
    seed: int(0, 1e9, 1), tables: arr(table, 0, 64), band: nul(any(null)),
    // the cubes resampled on the machine (section 46): a name the TABLE operators play, the media id of its frames
    cubes: arr(obj({ name: str(24, 'CUBE'), media: int(1, 0x7FFFFFFF, 1), dims: arr(int(1, 8, 1), 3, 3) }, { req: ['media'] }), 0, 16),
    paths: arr(S.libPath, 0, 32), // the PATHS library (docs/CUBE.md, "Paths are first-class"): laid on cubes by copy
    // the song's microcode programs (section 49): each { mc, name, about, knobs, lines, init, code } as the engine reads
    // it (src/stellate88/MicroProg.h), with DESIGN's graph it was compiled from, its cost and any error (S88Micro)
    micro: arr(obj({ name: str(24, 'USER') }, { open: true }), 0, 64),
    pron: obj({}, { open: true }), // the song's own pronunciations: a word to ARPAbet ({ read: 'R IY1 D' })
    sampleLoops: obj({}, { open: true }), importEra: int(0, 4, 0), // (62.5) library loops moved for this song (a name to [start, end]); the ERA an imported sample takes (0 none)
    // what the labs are set to, a state each (ui/os/core/lab-store.js, whose labs read their own); the engine is not sent it
    labs: obj({
      // (Stoats, docs/STOATS.md: the level open, the shuffle each was left at, and a game of the person's own)
      stoats: obj({ level: str(40, ''), shuffles: obj({}, { open: true }), own: str(20000, '') }),
      // (Third Copy and Advance Notice: what their commands take is in ui/os/app/copier.js and notice.js)
      copier: obj({ size: num(25, 400, 100), contrast: num(0, 100, 30), crooked: num(0, 12, 0.2), wear: num(0, 100, 25), dirt: num(0, 100, 0),
        line: num(400, 9000, 2349), jam: num(0, 100, 0), jamAt: num(0, 100, 50), seed: num(0, 65535, 7) }),
      notice: obj({ early: num(1 / 16, 4, 0.5), damage: num(0, 100, 55), water: num(0, 100, 35), tone: num(0, 100, 50), soft: num(0, 100, 40), level: num(0, 100, 50) }),
      mono3: any(null), drone: any(null), builder: any(null), west: any(null), visualLab: any(null), synthbook: any(null), radiophonic: any(null), chordHarp: any(null), life: any(null), yard: any(null) }),
    midiKnobs: obj({}, { open: true }), // the song's settings that are no track's and follow a MIDI controller, as a track's midiKnobs
    s85: nul(any(null)), // the STELLATE 85's piece (ui/stellate-85-voices.js checks it: D.clean)
    fold: nul(any(null)), // what the fold-down did to a song of more tracks than there are (section 22; ui/os/doc/fold.js)
    machine: obj({ gm: bit(0), archive: bit(0), dac: oneOf(['LADDER', 'CLEAN', '8-BIT'], 'CLEAN'), led: bit(0) }), //
    // what the song may use of the engine (src/stellate88/SongLimits.h), each a number or free (left out); no limits at all: a
    // song from before them, on the rules it was made under
    limits: nul(obj({ tracks: int(0, maxT, 0), voices: int(0, 1024, 0), operators: int(0, 65535, 0), slots: int(0, 4, 0), effects: int(0, 65535, 0), rate: int(0, 192000, 0), bits: int(0, 24, 0), memory: int(0, 1048576, 0), converter: oneOf(['CLEAN', 'LADDER', '8-BIT'], 'CLEAN') })),
    // the stage (src/stellate88/Stage.h, docs/BANDSTAND.md): whose sound stands on it (0 the whole song, n bus n), and its room
    stage: nul(obj({ on: bit(1), bus: int(0, maxB, 0), size: num(0, 100, 40), walls: num(0, 100, 40), ear: num(0, 100, 30), mix: num(0, 100, 100), level: num(0, 100, 50) })),
    // MXA-88 (src/stellate88/Mix.h, Master.h): the master section; every field optional (an old arbiter is ignored)
    mixWas: nul(obj({}, { open: true })), console: nul(obj({ name: str(40, ''), amount: num(0, 100, 100), era: str(40, ''), habit: nul(obj({}, { open: true })) })), // the console the song is mixed through (docs/CONSOLES.md)
    mix: obj({ joins, inserts: arr(insert, 0, WIDE), consoleDrive: num(0, 100, 0), consoleOn: bit(1), gain: num(-24, 24, 0), monoBass: bit(1), monoHz: num(40, 300, 120), width: num(0, 200, 100), comp: bit(1), bus: bit(0), busThr: num(-40, 0, -12), busRatio: num(1.5, 10, 4), busAtk: num(0.1, 30, 10), busRel: num(0, 1200, 0), busMake: num(0, 15, 0), busMix: num(0, 100, 100), busHp: num(0, 300, 60), glue: num(0, 100, 0),
      tape: num(0, 100, 0), limiter: bit(1), ceiling: num(-12, 0, -1), bits: int(4, 16, 16), dither: bit(1),
      eq: eqS }), // (section 35: the master EQ; missing: flat)
    optics: nul(obj({ sways: arr(any([]), 0, 32) }, { open: true })), // (which LFOs move the dials of what is on the Table: [slot, dial, LFO, how far], ui/os/app/optics.js)
    film: nul(any(null)), video: nul(S.video), // the VSE-88 (section 43)
    // KEY ZONES (section 59): the keys of MIDI in and the screen's keyboard sent to tracks: t the track, lo..hi the keys,
    // ch the MIDI channel (0 any), tr semitones (a DRUMS track: its LOW key is pad 1), vlo..vhi the velocities it takes,
    // pedal the sustain pedal reaches it, thru the port (1..4, 0 OFF) its keys go out on as played (section 60.5).
    // Missing or none: the input goes where it always went
    zones: arr(obj({ t: int(0, maxT - 1, 0), lo: int(0, 127, 0), hi: int(0, 127, 127), ch: int(0, 16, 0), tr: int(-48, 48, 0), vlo: int(1, 127, 1), vhi: int(1, 127, 127), pedal: bit(1), thru: int(0, 4, 0) }, { req: ['t'] }), 0, 8),
    lossDry: int(0,100,100),
    loss: arr(obj({ medium:int(0,4,0),
      slit:int(0,160,60), contrast:int(0,100,20), filmRate:int(16,30,24), weave:int(0,100,10), grain:int(0,100,10), dust:int(0,100,0),
      rpm:int(333,780,333), groove:int(0,100,20), eccentric:int(0,100,10), bleed:int(0,100,0), scratch:int(0,100,0), crackle:int(0,100,10),
      depth:int(100,3000,600), width:int(100,3000,400), height:int(100,3000,300),
      target:int(0,6,0), amount:int(0,100,40), period:int(-800,64,4), shape:int(0,3,0), offset:int(0,360,0),
      reflections:int(0,100,40), damping:int(0,100,40), axis:int(0,3,0), stock:int(0,2,0), playback:int(25,400,100), speed:int(188,3000,750), bias:int(-100,100,0),
      wear:int(0,100,15), drive:int(0,100,25), hiss:int(0,100,10), wow:int(0,100,10), flutter:int(0,100,10),
      dropout:int(0,100,0), seed:int(0,65535,88), copy:int(0,2,0), listen:int(0,4,0), hz:int(0,192000,0), bits:int(2,16,16), linear:bit(1),
      on: bit(0), monitor: bit(0), solo: bit(0), bypass: bit(0), grid: int(4, 16, 16), length: int(1, 64, 16), inputSteps: int(0, 64, 0),
      inserts: arr(insert, 0, WIDE) }), 0, 4), // (inserts: run over each copy of the loop, LossInserts.h)
    // THE LOOPER's loops saved with the song (section 61.5): loop k (0..3), its take (media), its length and where its
    // first frame falls (sixteenths), LEVEL and FADE (%), the track it plays through (-1 the master), stopped
    loops: arr(obj({ k: int(0, 3, 0), media: int(1, 0x7FFFFFFF, 1), steps: num(1, 1 << 16, 16), at: num(0, 1 << 16, 0), level: num(0, 200, 100), fade: num(0, 100, 100), track: int(-1, maxT - 1, -1), stop: bit(0),
      firstMedia:int(1,0x7FFFFFFF,1), latestMedia:int(1,0x7FFFFFFF,1), passCount:int(1,0x7FFFFFFF,1), passPhase:num(0,1,0) }, { req: ['k', 'media'] }), 0, 4),
    // THE TAPE TABLE (docs/TAPE-TABLE.md): a loop of tape, four heads on it (at: how far round), what stands on the table
    // (posts and logs by x, y in the room; their at is found from them), and the tape itself: the recording, and as worn
    // air: loudspeakers and microphones round it (ui/os/app/tape-air.js)
    tapeTable: obj({ air: obj({ amp: num(0, 100, 0), hear: num(0, 100, 0),
        speakers: arr(obj({ x: num(-40000, 40000, 0), y: num(-40000, 40000, 0), z: num(-40000, 40000, 0), turn: num(0, 360, 0), level: num(0, 100, 50) }), 0, 4),
        mics: arr(obj({ x: num(-40000, 40000, 0), y: num(-40000, 40000, 0), z: num(-40000, 40000, 0), level: num(0, 100, 50) }), 0, 2) }),
      name: str(24, ''), on: bit(1), run: bit(1), always: bit(1), hold: bit(0), back: bit(0), lock: oneOf(['BARS', 'FREE'], 'BARS'), bars: num(0.25, 8192, 4), secs: num(0.1, 3600, 16), cm: num(1, 288000, 305), speed: num(2, 80, 19.05), cut: num(0.005, 2, 0.03),
      level: num(0, 100, 85), keep: num(0, 100, 100), feed: num(0, 100, 0), hiss: num(0, 100, 20), from: int(-2, maxT - 1, -1), arm: int(-1, 9999, -1), seed: int(0, 65535, 88), sends: arr(num(0, 100, 0), 0, maxB),
      // (after, gap: kept so many sixteenths of tape after a head, h0.., or a thing, t0..: ui/os/core/tape-time.js. grid: what lengths snap to)
      grid: num(0, 64, 4), heads: arr(obj({ kind: oneOf(['OFF', 'PLAY', 'RECORD', 'ERASE', 'LOSS'], 'OFF'), at: num(0, 1, 0), after: str(3, ''), gap: num(-131072, 131072, 0), level: num(0, 100, 80), pan: num(-100, 100, 0),
        set: obj({ worn: num(0, 1, 0), dirt: num(0, 1, 0), cakes: num(0, 1, 0), tilt: num(-2, 2, 0), magnet: num(0, 1, 0), loose: num(0, 1, 0), crack: num(0, 1, 0), left: num(0, 1, 1), right: num(0, 1, 1), hum: num(0, 1, 0), mains: num(50, 60, 60), cross: num(0, 1, 0), bias: num(0, 2, 1), dc: num(0, 1, 0), unsteady: num(0, 1, 0), drive: num(0, 24, 0) }) }), 4, 4),
      things: arr(obj({ kind: oneOf(['POST', 'PINE', 'BIRCH', 'OAK', 'SANDPAPER', 'STONE', 'GLASS', 'FELT', 'IRON', 'TIN', 'ICE', 'HONEY', 'MAGNET', 'MARBLE', 'CAM', 'HAMMER', 'ARM', 'ROLLER', 'PINCH', 'HOOK', 'PULLEY', 'WEIGHT', 'MARK'], 'POST'), at: num(0, 1, 0), x: num(-40000, 40000, 0), y: num(-40000, 40000, 0), r: num(0, 13, 0), side: int(-1, 1, 1), z: num(0, 230, 0), off: bit(0), press: num(0, 100, 50), rough: num(0, 100, 50), turn: num(0, 360, 0), spin: num(-60, 60, 0),
        strength: num(0, 100, 50), dist: num(0.2, 8, 1.5), period: num(0.2, 120, 4), swing: num(0, 8, 3), every: num(0, 1024, 0), after: str(3, ''), gap: num(-131072, 131072, 0), vx: num(-160, 160, 0), vy: num(-160, 160, 0), no: int(0, 65535, 0) }), 0, 48), made: int(0, 65535, 0), took: num(0, 1e7, 0), // (took: the beat of the song at which what is on the tape began to be recorded; no: a part's own number, whatever is taken away; made: the next one)
      way: arr(int(0, 65535, 0), 0, 128), start: num(0, 288000, 0), // (how the tape is threaded: every bend in its order, ui/os/core/tape-path.js)
      tilt: num(0, 10, 0), lean: num(0, 360, 0), rock: num(0, 120, 0), rocks: num(0, 1024, 0), dish: num(0, 100, 0), light: num(0, 100, 80), flicks: arr(obj({ k: int(0, 47, 0), lap: num(0, 1e9, 0), vx: num(-160, 160, 0), vy: num(-160, 160, 0) }), 0, 64),
      tape: obj({ media: int(1, 0x7FFFFFFF, 1), worn: int(1, 0x7FFFFFFF, 1), steps: num(0, 1 << 17, 0), speed: num(1, 160, 19.05), cm: num(0, 576000, 0), phase: num(0, 1, 0), laps: num(0, 1e9, 0), at: num(0, 1, 0), spun: arr(num(-1e9, 1e9, 0), 0, 48), swung: arr(num(-1e9, 1e9, 0), 0, 48), moved: arr(num(-1e6, 1e6, 0), 0, 624), held: arr(num(-1e6, 1e6, 0), 0, 208), flicked: num(0, 1e6, 0), rocked: num(0, 1e9, 0), caked: arr(num(0, 40, 0), 0, 8), seed: int(0, 65535, 88) }, { req: ['media'] }) }),
    buses: arr(S.bus, 0, maxB), // (missing: none)
    // DSP-88 TRANSITION (src/stellate88/Remix.h; its key from when it was the REMIX): names are stored; an index (host
    // automation) loads too. quant END: the pads' (up to the scene's end)
    remix: obj({ mode: either(oneOf(M.REMIX_MODES, 'STUTTER'), int(0, M.REMIX_MODES.length - 1, 0)), length: either(oneOf(M.REMIX_LENGTHS, '1 BAR'), int(0, 5, 2)),
      quant: oneOf(M.REMIX_QUANTS, 'END'), mix: num(0, 100, 100), target: int(-1, maxT - 1, -1), seed: int(0, 1e9, 1), slice: oneOf(M.REMIX_SLICES, 'SHRINK'),
      curve: oneOf(M.REMIX_CURVES, 'EXP'), hold: bit(0), amount: num(0, 100, 50), edit: oneOf(M.REMIX_EDITS, 'RANDOM') }),
    // Arrangement-spanning automation lanes (SDK-first): breakpoint curves across song.sections targeting any ParamTarget
    automation: arr(obj({
      id: str(32, 'a1'),
      name: str(32, 'AUTOMATION'),
      target: obj({ track: int(0, maxT - 1, 0), param: str(32, 'cutoff'), label: str(24, ''), k: int(0, maxB - 1, 0), lo: num(-1000, 10000, 0), hi: num(-1000, 10000, 100), module: str(32, ''), knob: str(32, '') }, { open: true }),
      mode: oneOf(['override', 'offset'], 'override'),
      on: bit(1),
      points: arr(obj({ bar: num(0, 9999, 0), val: num(0, 1, 0.5), curve: oneOf(['linear', 'exp', 'log', 'smooth', 'step'], 'linear') }, { req: ['bar', 'val'] }), 0, 256),
    }, { req: ['id', 'target'] }), 0, 64),
    // Multi-bus physical I/O matrix, direct monitoring, cue mixes, Low Latency Mode, MIDI/MPE descriptors
    io: obj({
      deviceName: str(128, 'Default'), sampleRate: num(8000, 384000, 48000), bufferSize: int(16, 8192, 256),
      inputChannels: int(0, 32, 2), outputChannels: int(2, 32, 2),
      lowLatencyLimitMs: num(0, 500, 0), lowLatencyActive: bit(0),
      inputBuses: arr(obj({ id: str(32, ''), name: str(32, ''), firstCh: int(0, 31, 0), width: int(1, 2, 2), enabled: bit(1) }, { open: true }), 0, 16),
      outputBuses: arr(obj({ id: str(32, ''), name: str(32, ''), firstCh: int(0, 31, 0), width: int(1, 2, 2), enabled: bit(1) }, { open: true }), 0, 16),
      cues: arr(obj({ name: str(32, ''), outBus: int(-1, 15, -1), level: num(0, 2, 1), preFader: bit(1) }, { open: true }), 0, 2),
      midiPorts: arr(obj({ portId: str(64, ''), name: str(64, ''), isInput: bit(1), enabled: bit(1), clock: bit(0), sync: bit(0), mpe: bit(0), channel: int(0, 16, 0), offsetMs: int(-500, 500, 0) }, { open: true }), 0, 32),
      hwInsert: nul(obj({ sendBus: int(-1, 15, -1), returnBus: int(-1, 15, -1), latencySamples: int(0, 65535, 0), calibrated: bit(0) }, { open: true })),
    }, { open: true }),
    transforms: arr(S.transformProgram, 0, 128),
    transformLinks: arr(S.transformLink, 0, 64),
  }, { req: ['tracks'] });

  /** @param {unknown} x @returns {x is object} */
  const isObj = x => x != null && typeof x === 'object' && !Array.isArray(x);

  // ===================================================================== the schema at a path
  S.at = (path, node = S.song) => {
    /** @type {SchemaNode | null} */
    let n = node;
    for (const k of path) {
      if (!n) return null;
      if (n.t === 'or') n = n.alts.find(a => a.t === 'obj' || a.t === 'arr') || n.alts[0] || null;
      if (!n) return null;
      if (n.t === 'obj') n = n.fields[String(k)] || n.each || any(); // (a field the schema does not name: what each is, or anything)
      else if (n.t === 'arr') n = n.item;
      else if (n.t === 'any') return any();
      else return null;
    }
    return n;
  };
  // the default value a schema node describes (an object fills its fields)
  S.def = n => {
    if (!n) return undefined;
    if (n.nullable) return n.def === undefined ? undefined : JSON.parse(JSON.stringify(n.def));
    if (n.t === 'obj') {
      const o = {};
      for (const [k, f] of Object.entries(n.fields)) { const d = S.def(f); if (d !== undefined && d !== null) Reflect.set(o, k, d); }
      return o;
    }
    if (n.t === 'arr') return n.min ? Array.from({ length: n.min }, () => S.def(n.item)) : [];
    return n.def === undefined ? undefined : JSON.parse(JSON.stringify(n.def));
  };

  // ===================================================================== validation
  /** @param {SchemaNode} n @param {unknown} v @returns {boolean} */
  const typeOk = (n, v) => {
    switch (n.t) {
      case 'int': return typeof v === 'number' && Number.isInteger(v) && v >= n.min && v <= n.max;
      case 'num': return typeof v === 'number' && isFinite(v) && v >= n.min && v <= n.max;
      case 'str': return typeof v === 'string' && v.length <= n.max;
      case 'enum': return n.list.includes(v) || !!n.also?.(v); // (also: names no list has, as INSERT 12 P1)
      case 'kind': return n.ok(v);
      default: return true;
    }
  };
  /** @param {unknown} v */
  const show = v => { const s = JSON.stringify(v); return s && s.length > 40 ? s.slice(0, 40) + '…' : s; };
  S.check = (n, v, path = [], errs = []) => {
    if (errs.length > 40) return errs;
    if (v === undefined) return errs;
    if (v === null) { if (!n.nullable && n.t !== 'any') errs.push(path.join('.') + ': null'); return errs; }
    if (n.t === 'or') { if (!n.alts.some(a => !S.check(a, v, path, []).length)) errs.push(path.join('.') + ': ' + show(v) + ' is none of the kinds'); return errs; }
    if (n.t === 'any') return errs;
    if (n.t === 'obj') {
      if (typeof v !== 'object' || Array.isArray(v)) { errs.push(path.join('.') + ': not an object'); return errs; }
      if (n === insert && n.fields.type && !typeOk(n.fields.type, Reflect.get(v,'type'))) {
        errs.push(path.join('.') + ': unsupported effect ' + Reflect.get(v,'type'));
        return errs;
      }
      for (const k of n.req || []) if (Reflect.get(v, k) === undefined) errs.push(path.concat(k).join('.') + ': missing');
      for (const [k, f] of Object.entries(n.fields)) {
        const field = n === insert && k === 'p' && Reflect.get(v,'type') === 'LOOPLAB' ? loopParams : f;
        S.check(field, Reflect.get(v, k), path.concat(k), errs);
      }
      if (n.each) for (const k in v) if (!n.fields[k]) S.check(n.each, Reflect.get(v, k), path.concat(k), errs);
      return errs;
    }
    if (n.t === 'arr') {
      if (!Array.isArray(v)) { errs.push(path.join('.') + ': not a list'); return errs; }
      if (v.length < n.min || v.length > n.max) errs.push(path.join('.') + `: ${v.length} items (${n.min} to ${n.max})`);
      v.forEach((x, i) => S.check(n === loopParams && gains.includes(i) ? loopGain : n.item, x, path.concat(i), errs));
      return errs;
    }
    if (!typeOk(n, v)) errs.push(path.join('.') + ': ' + show(v) + (n.t === 'enum' ? ' is not one of ' + show(n.list) : n.t === 'kind' ? ' is no name and no notes written out, as in 0 4 7' : n.t === 'str' ? ` (text up to ${n.max})` : ` (${n.t} ${n.min} to ${n.max})`));
    return errs;
  };
  // what must hold across fields: references point at things that are there. In four parts, each with its own kind of thing
  /** @param {SongData | RawSong} s @param {string[]} errs */
  const ownTheory = (s, errs) => {
    const th = s.theory;
    if (th && isObj(th) && Reflect.get(th, 'own') !== undefined) {
      const own = Reflect.get(th, 'own');
      const W = root.S88World || require('../music/world.js');
      const seen = new Set();
      if (!Array.isArray(own) || own.length > 5) errs.push('theory.own: expected up to five records');
      else for (const x of own) {
        if (!W.valid(x) || seen.has(x.id)) { errs.push('theory.own: invalid or repeated record'); break; }
        seen.add(x.id);
        const kind = W.sort(x);
        const slots = ['rhythm', 'guide', 'scale', 'tuning', 'example'].filter(k => Reflect.get(th, k) === x.id);
        if (!slots.length || slots.some(k => (k === 'guide' ? 'rhythm' : k) !== kind)) {
          errs.push('theory.own: wrong id for ' + kind);
        }
      }
    }
  };
  /** @param {Track} t @param {number} i @param {string[]} errs */
  const trackHolds = (t, i, errs) => {
    // A scalar edit has to satisfy the selected instrument, even if a different
    // instrument uses the same name with a wider range.
    /** @param {Patch | null | undefined} p @param {string} path */
    const checkPatch = (p, path) => {
      // FORMANT shares cons and can use 127. A Singer stops at 100.
      if (Array.isArray(p?.ops)) for (const o of p.ops) {
        if (o?.type === 'VOICE' && o.engine === 6 && (o.cons ?? 0) > 100)
          errs.push(path + '.cons: expected 0 to 100');
      }
      if (!p?.instrument) return;
      const { id, family, controls } = p.instrument;
      const def = Object.hasOwn(M.INSTRUMENTS, id) ? M.INSTRUMENTS[id] : undefined;
      if (!def || family !== def.family || !controls) {
        errs.push(path + ': unknown or incomplete instrument');
        return;
      }
      if (['ops','algo','n9Mat','n9Input'].some(k => k in p)) errs.push(path + ': an instrument cannot also have an operator graph');
      for (const key of Object.keys(controls)) if (!Object.hasOwn(def.limits, key)) errs.push(path + ': unknown control ' + key);
      for (const key of Object.keys(def.limits)) {
        const bounds = def.limits[key];
        if (!bounds) continue;
        const [lo, hi] = bounds, value = controls[key];
        if (value === undefined || !Number.isInteger(value) || value < lo || value > hi) errs.push(path + '.instrument.controls.' + key + ': expected ' + lo + ' to ' + hi);
      }
    };
    /** @param {{ patch?: Patch | null; kit?: (Patch | null)[] | null } | null | undefined} s @param {string} prefix */
    const sound = (s, prefix) => {
      checkPatch(s?.patch, prefix + '.patch');
      if (Array.isArray(s?.kit)) s.kit.forEach((p, k) => checkPatch(p, prefix + '.kit.' + k));
    };
    sound(t, 'tracks.' + i);
    if (Array.isArray(t.layers)) t.layers.forEach((s,k)=>sound({patch:s.patch??null},'tracks.'+i+'.layers.'+k));
    if (Array.isArray(t.sounds)) t.sounds.forEach((s, k) => sound(s, 'tracks.' + i + '.sounds.' + k));
    if (t.cur != null && t.cur >= t.patterns.length) errs.push(`tracks.${i}.cur: ${t.cur} of ${t.patterns.length} patterns`);
    if (t.host?.id === 'tabletop') {
      const things = isObj(t.host.state) ? Reflect.get(t.host.state, 'things') : null;
      if (Array.isArray(things) && things.length > 64) errs.push(`tracks.${i}.host.state.things: ${things.length} things, and a table holds 64`);
    }
    if (t.mode === 3 && !Array.isArray(t.kit)) errs.push(`tracks.${i}.kit: a drum track without a kit`);
  };
  /** @param {readonly Pattern[]} patterns @param {number} i @param {string[]} errs */
  const patternsHold = (patterns, i, errs) => {
    patterns.forEach((p, k) => (p && p.lanes || []).forEach((l, j) => { if (l && Array.isArray(l.vals) && l.vals.length !== (l.steps||p.len)) errs.push(`tracks.${i}.patterns.${k}.lanes.${j}: ${l.vals.length} values for ${l.steps||p.len} steps`); }));
    // SUBs: inside the pattern, rows in order, the shown variant there, none over another
    patterns.forEach((p, k) => (p && Array.isArray(p.subs) ? p.subs : []).forEach((u, j) => {
      if (!u || !Array.isArray(u.vars)) return;
      const at = `tracks.${i}.patterns.${k}.subs.${j}`;
      // Shortening a pad hides its tail until it is lengthened again.
      const limit=Array.isArray(p.padSteps)?256:p.len;
      if (u.s + u.len > limit) errs.push(`${at}: steps ${u.s} to ${u.s + u.len - 1} past the pattern's ${limit}`);
      if (u.lo > u.hi) errs.push(`${at}: rows ${u.lo} to ${u.hi}`);
      if ((u.sel || 0) >= u.vars.length) errs.push(`${at}.sel: ${u.sel} of ${u.vars.length} variants`);
      (p.subs || []).forEach((o, m) => { if (m > j && o && S.subsOverlap(u, o)) errs.push(`${at}: over SUB ${m}`); });
    }));
  };
  /** @param {SongData | RawSong} s @param {string[]} errs */
  const formHolds = (s, errs) => {
    /** @type {Track[]} */
    const tracks = Array.isArray(s.tracks) ? s.tracks : [];
    /** @type {Scene[]} */
    const scenes = Array.isArray(s.scenes) ? s.scenes : [];
    /** @type {Section[]} */
    const sections = Array.isArray(s.sections) ? s.sections : [];
    /** @type {Prog[]} */
    const progs = Array.isArray(s.progs) ? s.progs : [];
    /** @type {{ id: string }[]} */
    const markers = Array.isArray(Reflect.get(s, 'markers')) ? Reflect.get(s, 'markers') : [];
    const nT = tracks.length, ids = new Set();
    scenes.forEach((sc, k) => {
      if (!sc) return;
      if (ids.has(sc.id)) errs.push(`scenes.${k}: the id ${sc.id} twice`); ids.add(sc.id);
      if ((sc.pats || []).length > nT) errs.push(`scenes.${k}: longer than the tracks`);
      (sc.pats || []).forEach((p, t) => { const tr = tracks[t]; if (p >= 0 && tr?.patterns && p >= tr.patterns.length) errs.push(`scenes.${k}.pats.${t}: pattern ${p} of ${tr.patterns.length}`); });
    });
    sections.forEach((x, k) => { if (x && !ids.has(x.scene)) errs.push(`sections.${k}: no scene ${x.scene}`); });
    sections.forEach((x, k) => (x && x.pc || []).forEach((v, t) => {
      if (t >= nT) errs.push(`sections.${k}.pc: longer than the tracks`);
      else if (v > ((tracks[t] && tracks[t].sounds) || []).length) errs.push(`sections.${k}.pc.${t}: sound ${v} of ${((tracks[t] && tracks[t].sounds) || []).length}`);
    }));
    sections.forEach((x, k) => {
      if (Array.isArray(x?.vowel) && x.vowel.length > nT) errs.push(`sections.${k}.vowel: longer than the tracks`);
    });
    if (s.curScene != null && s.curScene >= scenes.length) errs.push(`curScene: ${s.curScene} of ${scenes.length}`);
    const pids = new Set(progs.map(x => x.id));
    if (pids.size !== progs.length) errs.push('progs: an id twice');
    scenes.forEach((sc, k) => { if (sc && sc.prog && !pids.has(sc.prog)) errs.push(`scenes.${k}.prog: no sequence ${sc.prog}`); });
    const mids = new Set();
    markers.forEach((mk, k) => { if (!mk) return; if (mids.has(mk.id)) errs.push(`markers.${k}: the id ${mk.id} twice`); mids.add(mk.id); });
  };
  // Check before fold or fill can shorten an incoming list. Reject retired pre-v2 and unsupported future song formats.
  S.inputError = M.songInputError;
  /** @param {SongData | RawSong} s @param {Path} path @returns {{ inserts?: Insert[]; joins?: LabJoin[] } | undefined} */
  function insertOwner(s, path) {
    if (path[0] === 'mix') return s.mix;
    if (path[0] === 'buses' && typeof path[1] === 'number') return s.buses?.[path[1]];
    if (path[0] === 'tracks' && typeof path[1] === 'number') {
      const tr = s.tracks?.[path[1]];
      if (path[2] === 'kit' && typeof path[3] === 'number') return tr?.kit?.[path[3]]?.strip;
      if (path[2] === 'sounds' && typeof path[3] === 'number' && path[4] === 'kit' && typeof path[5] === 'number') return tr?.sounds?.[path[3]]?.kit?.[path[5]]?.strip;
      if (path.length === 2 || path[2] === 'inserts' || path[2] === 'joins') return tr;
    }
    return undefined;
  }
  S.insertOwner = insertOwner;
  /** @param {{ inserts?: Insert[]; joins?: LabJoin[] } | null | undefined} owner @param {Path} path @param {string[]} errs */
  function checkGridOwner(owner, path, errs) {
    const list = owner?.inserts || [];
    if (list.length > 15) { errs.push(path.join('.') + ' The grid holds 15 effects.'); return; }
    if (!owner?.joins) return;
    const why = M.gridError({ inserts: list, joins: owner.joins });
    if (why) errs.push(path.join('.') + ' ' + why);
  }
  function gridsHold(/** @type {SongData | RawSong} */ s, /** @type {string[]} */ errs) {
    if (errs.length) return;
    S.forEachInsertChain(s, path => {
      if (path[0] === 'loss') return;
      checkGridOwner(insertOwner(s, path), path, errs);
    });
  }
  S.invariants = (s, errs = []) => {
    if (!s || !Array.isArray(s.tracks)) return errs;
    const problem = S.inputError(s);
    if (problem) errs.push(problem);
    ownTheory(s, errs);
    gridsHold(s,errs);
    /** @type {Track[]} */
    const tracks = s.tracks;
    tracks.forEach((t, i) => {
      if (!t || !Array.isArray(t.patterns)) return;
      trackHolds(t, i, errs); patternsHold(t.patterns, i, errs);
    });
    formHolds(s, errs);
    return errs;
  };
  /** patterns, and lists of them, that were found right @type {WeakSet<object>} */ const right = new WeakSet();
  /** containers whose insert grids were found right (immutable store documents only) @type {WeakSet<object>} */ const rightGrid = new WeakSet();
  /** (inserts, joins) pairs already validated @type {WeakMap<object, WeakSet<object>>} */ const rightPair = new WeakMap();
  /** @param {{ inserts?: Insert[]; joins?: LabJoin[] } | null | undefined} owner @param {Path} path @param {string[]} errs */
  function stripGridHolds(owner, path, errs) {
    if (!owner) return;
    const list = owner.inserts;
    if (!list?.length) {
      if (owner.joins?.length) checkGridOwner(owner, path, errs);
      return;
    }
    const joins = owner.joins;
    if (joins && rightPair.get(list)?.has(joins)) return;
    const from = errs.length;
    checkGridOwner(owner, path, errs);
    if (errs.length === from && joins) {
      let seen = rightPair.get(list);
      if (!seen) rightPair.set(list, seen = new WeakSet());
      seen.add(joins);
    }
  }
  /** @param {readonly ({ strip?: { inserts?: Insert[]; joins?: LabJoin[] } | null } | null | undefined)[] | undefined} kit @param {Path} base @param {string[]} errs */
  function kitGridsHold(kit, base, errs) {
    if (!Array.isArray(kit) || rightGrid.has(kit)) return;
    const from = errs.length;
    for (let p = 0; p < kit.length; ++p) {
      const strip = kit[p]?.strip;
      if (!strip || rightGrid.has(strip)) continue;
      const before = errs.length;
      stripGridHolds(strip, [...base, 'kit', p, 'strip', 'inserts'], errs);
      if (errs.length === before) rightGrid.add(strip);
    }
    if (errs.length === from) rightGrid.add(kit);
  }
  /** @param {SongData | RawSong} s @param {string[]} errs */
  function gridsHoldCached(s, errs) {
    if (errs.length) return;
    if (Array.isArray(s.tracks) && !rightGrid.has(s.tracks)) {
      const fromTracks = errs.length;
      for (let t = 0; t < s.tracks.length; ++t) {
        const tr = s.tracks[t];
        if (!tr || rightGrid.has(tr)) continue;
        const fromTr = errs.length;
        stripGridHolds(tr, ['tracks', t, 'inserts'], errs);
        if (tr.kit) kitGridsHold(tr.kit, ['tracks', t], errs);
        if (Array.isArray(tr.sounds) && !rightGrid.has(tr.sounds)) {
          const fromSounds = errs.length;
          for (let i = 0; i < tr.sounds.length; ++i) {
            const sound = tr.sounds[i];
            if (sound?.kit) kitGridsHold(sound.kit, ['tracks', t, 'sounds', i], errs);
          }
          if (errs.length === fromSounds) rightGrid.add(tr.sounds);
        }
        if (errs.length === fromTr) rightGrid.add(tr);
      }
      if (errs.length === fromTracks) rightGrid.add(s.tracks);
    }
    if (Array.isArray(s.buses) && !rightGrid.has(s.buses)) {
      const fromBuses = errs.length;
      for (let b = 0; b < s.buses.length; ++b) {
        const bus = s.buses[b];
        if (!bus || rightGrid.has(bus)) continue;
        const before = errs.length;
        stripGridHolds(bus, ['buses', b, 'inserts'], errs);
        if (errs.length === before) rightGrid.add(bus);
      }
      if (errs.length === fromBuses) rightGrid.add(s.buses);
    }
    if (s.mix && !rightGrid.has(s.mix)) {
      const before = errs.length;
      stripGridHolds(s.mix, ['mix', 'inserts'], errs);
      if (errs.length === before) rightGrid.add(s.mix);
    }
  }
  /** what the form was found right with: its lists themselves, and how many patterns and sounds each track has @type {unknown[] | null} */
  let form = null;
  /** @param {SongData | RawSong} s @returns {unknown[]} */
  const formOf = s => {
    /** @type {unknown[]} */
    const of = [s.scenes, s.sections, s.progs, Reflect.get(s, 'markers'), s.curScene];
    /** @type {Track[]} */
    const tracks = Array.isArray(s.tracks) ? s.tracks : [];
    for (const t of tracks) of.push(t?.patterns?.length, t?.sounds?.length);
    return of;
  };
  // The same, of a song that nobody writes in (the store's). What was right and is the same object is right still, so
  // one value costs what it touched, and not the song
  S.holds = s => {
    /** @type {string[]} */
    const errs = [];
    if (!s || !Array.isArray(s.tracks)) return errs;
    const problem = S.inputError(s);
    if (problem) errs.push(problem);
    ownTheory(s, errs);
    gridsHoldCached(s, errs);
    /** @type {Track[]} */
    const tracks = s.tracks;
    tracks.forEach((t, i) => {
      if (!t || !Array.isArray(t.patterns)) return;
      trackHolds(t, i, errs);
      if (right.has(t.patterns)) return;
      const from = errs.length, fresh = t.patterns.filter(p => p && !right.has(p));
      patternsHold(fresh, i, errs);
      if (errs.length === from) { for (const p of fresh) right.add(p); right.add(t.patterns); return; }
      // (said with the numbers they have in the song)
      errs.length = from; patternsHold(t.patterns, i, errs);
    });
    const now = formOf(s);
    if (form && form.length === now.length && form.every((x, i) => x === now[i])) return errs;
    const from = errs.length;
    formHolds(s, errs);
    if (errs.length === from) form = now;
    return errs;
  };
  S.validate = song => S.invariants(song, S.check(S.song, song, []));
  // an op is checked where it lands: its value against the schema there (the whole song's invariants are checked after)
  /** @param {unknown} rootObj @param {Path} path @returns {unknown} */
  const getAt = (rootObj, path) => {
    let cur = rootObj;
    for (const k of path) {
      if (cur == null || typeof cur !== 'object') return undefined;
      cur = Reflect.get(cur, k);
    }
    return cur;
  };
  const familyError = 'Replace the sound to change instrument family.';
  const legacyError = 'Neural and four-operator FM settings are read-only.';
  // Only the retired settings are immutable. A filter, level or name is
  // still editable. Keep the fields together so two voices cannot be mixed.
  /** @typedef {Record<string,number|number[]|number[][]|undefined>} LegacySettings */
  /** @param {Patch} p */
  function legacy(p) {
    /** @type {LegacySettings} */
    const fields = {};
    for (const key of ['n9Mat','n9Input','material','materialCorners','materialMix','materialOrigin','materialMode']) {
      const v = Reflect.get(p,key);
      if (v == null || (Array.isArray(v) && !v.length) || (key === 'materialMode' && !v)) continue;
      fields[key] = v;
    }
    p.ops?.forEach((op,i) => {
      if (op.type === 'FM4') {
        fields.algo = p.algo;
        fields[i] = op.fm;
      }
    });
    return Object.keys(fields).length ? fields : null;
  }

  /** @param {SoundSlot} slot @param {SoundSlot|undefined} old
   * @param {(p:Patch|null,prior?:Patch|null)=>void} visit
   * @param {boolean} [bare] a rack's own modules play the track's sound */
  function patches(slot,old,visit,bare = false) {
    if (slot === old) return;
    const drums = slot.mode === 3 || slot.mode === undefined && slot.kit;
    if (slot.patch && slot.patch !== old?.patch) visit(slot.patch,old?.patch);
    else if (!slot.patch && !drums && !bare) visit(null,old?.patch);
    if (slot.kit !== old?.kit) slot.kit?.forEach((p,i) => {
      if (p !== old?.kit?.[i]) visit(p,old?.kit?.[i]);
    });
    if (slot.sounds !== old?.sounds) slot.sounds?.forEach((s,i) => patches(s,old?.sounds?.[i],visit));
    if (slot.layers !== old?.layers) slot.layers?.forEach((s,i) => patches(s,old?.layers?.[i],visit));
    if (slot.units !== old?.units && slot.units)
      for (const [id,u] of Object.entries(slot.units)) patches(u,old?.units?.[id],visit,id === 'rack');
  }

  // A fresh file is the source of any private legacy voices. Keep just
  // their read-only settings for undo after a removal, until the next file.
  /** @typedef {{ settings: LegacySettings, family: string }} Retired */
  /** @param {Patch} p @returns {Retired | null} */
  const retired = p => {
    const settings = legacy(p);
    // (each kind that sounds in it: no other can be put beside them)
    const kinds = new Set((p.ops || []).map(op => M.operatorFamily(op)).filter(Boolean));
    return settings && { settings, family: [...kinds].sort().join() };
  };
  /** @param {Retired[]} list @param {Retired} q */
  const among = (list,q) => list.some(x => x.family === q.family && root.S88Ops.equal(x.settings,q.settings));
  /** @type {Retired[]} */
  const originals = [];
  // KEEP: undo can bring back the song before it
  S.openSounds = (song,keep = false) => {
    if (!keep) originals.length = 0;
    const n = originals.length;
    for (const tr of song.tracks) patches(tr,undefined,p => {
      const q = p && retired(p);
      if (q && !among(originals,q)) originals.push(root.S88Ops.clone(q));
    });
    return () => { originals.length = n; };
  };
  // The factory's own, whatever a copy of one is called now
  /** @type {{ of: unknown, n: number, list: Retired[] }} */
  let factory = { of: null, n: 0, list: [] };
  function factorySounds() {
    const of = root.S88L?.presets?.patches || [];
    if (factory.of === of && factory.n === of.length) return factory.list;
    /** @type {Retired[]} */
    const list = [];
    for (const rec of of) {
      const q = rec.patch && retired(M.patch(rec.patch));
      if (q) list.push(q);
    }
    factory = { of, n: of.length, list };
    return list;
  }

  /** @param {Patch} p @param {Patch|null|undefined} old @param {boolean} load
   * @param {()=>boolean} carried */
  function patchIssue(p,old,load,carried) {
    const equal = root.S88Ops.equal;
    const mine = retired(p);
    if (mine && !(old && equal(mine,retired(old))) && !carried() &&
        !(load && (among(originals,mine) || among(factorySounds(),mine)))) return legacyError;
    // A command loads a complete instrument or four operator slots.
    // Compact file patches are expanded by migration before coming here.
    const ops = p.ops, before = old?.ops;
    if (load || !old || old.ops || old.instrument) {
      if (typeof p.name !== 'string' || (p.instrument ?
          !Object.hasOwn(M.INSTRUMENTS,p.instrument.id) || ops !== undefined :
          !Array.isArray(ops) || ops.length !== 4 || ops.some(o => typeof o?.type !== 'string')))
        return familyError;
    }
    if (!old) return '';
    if (!load && (p.instrument?.id !== old.instrument?.id || !!p.sampler !== !!old.sampler))
      return familyError;
    if (!ops || !before) return '';
    const primary = M.operatorFamily(before[0]);
    for (const [k,op] of ops.entries()) {
      const was = before[k], family = M.operatorFamily(op);
      if ((k && !family) || family === (M.operatorFamily(was) || primary)) continue;
      if (!load && before.some(o => o.type !== 'OFF')) return familyError;
      // Retagging the old operator is still a field edit, whatever else
      // changed outside it. A bank exchange can bring that exact voice back.
      // (Two voices that nobody has touched are alike but for the type.)
      if (family && was && equal(op,{...was,type:op.type}) && !carried() &&
          !(load && equal(op,M.op({type:op.type})))) return familyError;
    }
    return '';
  }

  /** @param {Track[]} next @param {Track[]} prev @param {Track[]} start
   * @param {boolean} load @returns {string} */
  function soundIssue(next,prev,start,load) {
    for (const [i,tr] of next.entries()) {
      const old = prev[i];
      if (tr === old || prev.includes(tr)) continue;
      let issue = '';
      patches(tr,old,(p,prior) => {
        if (issue) return;
        if (!p) { issue = familyError; return; }
        const carried = () => {
          let found = false;
          for (const source of load ? start : start.slice(i,i + 1))
            patches(source,undefined,q => { if (root.S88Ops.equal(q,p)) found = true; });
          return found;
        };
        issue = patchIssue(p,prior,load,carried);
      });
      if (issue) return issue;
    }
    return '';
  }
  /** @param {unknown} next @param {unknown} prev @returns {boolean} */
  function losesAudio(next,prev) {
    if (Array.isArray(prev)) return prev.some((tr,i) => losesAudio(getAt(next,[i]),tr));
    // Only the media reference is local. MIDI clips and plugin knobs can change.
    for (const [key,path] of Object.entries({freeClips:['media'],extPlugins:['frozenMediaId'],inserts:['ext','frozenMediaId']})) {
      const rows = getAt(prev,[key]);
      if (Array.isArray(rows) && rows.some((row,i) => {
        const id = getAt(row,path);
        return id && id !== getAt(next,[key,i,...path]);
      })) return true;
    }
    return ['clips','comps','takes','freeze','bounce'].some(k => {
      const value = getAt(prev,[k]);
      // Shipped recordings are available on both pages. A single local
      // take in the list still protects the entire edit.
      if (k === 'clips' && Array.isArray(value) && value.every(c => root.S88Recordings?.of(c?.media))) return false;
      return (Array.isArray(value) ? value.length : getAt(value,['media'])) &&
        !root.S88Ops.equal(value,getAt(next,[k]));
    });
  }
  S.checkRemote = (next,prev) => {
    if (!next || !Array.isArray(next.tracks)) return ['Expected a song'];
    const errs = S.validate(next);
    if (errs.length) return errs;
    const issue = soundIssue(next.tracks,prev.tracks,prev.tracks,true);
    if (issue) errs.push(issue);
    if (losesAudio(next.tracks,prev.tracks) ||
        root.S88L?.hasMappedSamples(next,prev) || root.S88L?.hasMappedSamples(prev,next) ||
        ['loops','cubes','tapeTable'].some(k=>{
          const was=getAt(prev,[k]), now=getAt(next,[k]);
          return k==='tapeTable' ? getAt(was,['tape','media']) && !root.S88Ops.equal(getAt(was,['tape']),getAt(now,['tape']))
            : Array.isArray(was) && was.length && !root.S88Ops.equal(was,now);
        })) errs.push(root.S88L10n.t('cmd-track-instrument-clips'));
    return errs;
  };
  S.checkOp = (doc, op, start = doc) => {
    /** @type {string[]} */
    const errs = [];
    if (!op || !Array.isArray(op.path)) return ['not an op'];
    if (op.path.some(k => typeof k === 'string'
        ? ['__proto__','prototype','constructor'].includes(k)
        : !Number.isSafeInteger(k) || k < 0)) return ['Invalid path'];
    if (op.op === 'set' && !op.path.length && !op.value) return ['Expected a song'];
    if (op.op === 'move' || op.op === 'splice') {
      if (!Number.isSafeInteger(op.at) || !Number.isSafeInteger(op.n) || op.n < 0 ||
          (op.op === 'move' ? !Number.isSafeInteger(op.to) : !Array.isArray(op.items)))
        return ['Invalid list edit'];
    }
    const n = S.at(op.path);
    if (!n) return [op.path.join('.') + ': no such place in a song'];
    const last = op.path[op.path.length - 1];
    // A type change or a move within p can put a deck gain on a different control.
    if (last === 'p' || last === 'type' || op.path.at(-2) === 'p') {
      const base = op.path.slice(0,op.path.at(-2) === 'p' ? -2 : -1);
      if (S.at(base) === insert && getAt(doc,[...base,'type']) === 'LOOPLAB' &&
          (op.op === 'set' || (last === 'p' && (op.op === 'splice' || op.op === 'move')))) {
        try { return S.check(insert,getAt(root.S88Ops.apply(doc,op),base),base,errs); }
        catch { return ['Invalid Looplab edit']; }
      }
    }
    const path = op.path;
    if (!path.length || path[0] === 'tracks' && (path.length <= 2 ||
        ['patch','kit','sounds','layers','units','mode'].includes(String(path[2])))) {
      try {
        const O = root.S88Ops, after = O.apply(doc,op);
        if (op.op === 'set' && path.length && path.length <= 2 &&
            losesAudio(getAt(after,path),getAt(doc,path)))
          errs.push(root.S88L10n.t('cmd-track-instrument-clips'));
        const structural = op.op !== 'set' && (path.length === 1 || last === 'sounds');
        const issue = soundIssue(after.tracks,doc.tracks,start.tracks,structural || O.isSoundLoad(op));
        if (issue) errs.push(issue);
      } catch { errs.push('Choose a sound on this track first.'); }
    }
    if (op.op === 'set') {
      if (op.value === undefined) { const parent = S.at(op.path.slice(0, -1)); if (parent && parent.t === 'obj' && parent.req && parent.req.includes(String(last))) errs.push(op.path.join('.') + ': required'); }
      else S.check(n, op.value, op.path, errs);
    } else if (op.op === 'splice') {
      if (n.t !== 'arr') return [op.path.join('.') + ': not a list'];
      (op.items || []).forEach((x, i) => S.check(n.item, x, op.path.concat(op.at + i), errs));
    } else if (op.op === 'move') { if (n.t !== 'arr') return [op.path.join('.') + ': not a list']; }
    else errs.push('unknown op ' + String(Reflect.get(op, 'op')));
    return errs;
  };

  // ===================================================================== migrations: pure, in order, idempotent
  /** @template T @param {T} x @returns {T} */
  const clone = x => JSON.parse(JSON.stringify(x));
  const OLD_LANE = ['OFF', 'CUTOFF', 'RESONANCE', 'DRIVE', 'TABLE X', 'FM AMOUNT', 'BEND', 'VOWEL', 'AGE', 'PAN', 'SEND A', 'SEND B', 'SEND C', 'TABLE Y', 'TABLE Z'];
  S.LANE = { DSTS: ['VELOCITY', 'LEVEL', 'PAN', 'CUTOFF', 'RESONANCE', 'DRIVE', 'ENV', 'DECAY', 'AGE', 'SEND A', 'SEND B', 'SEND C', 'TABLE X', 'TABLE Y', 'TABLE Z', 'FM AMOUNT', 'BEND', 'VOWEL', 'EQ LOW', 'EQ MID', 'EQ MID FREQ', 'EQ HIGH'] };
  for (const l of M.LANES || []) if (l && l.id && !S.LANE.DSTS.includes(l.id)) S.LANE.DSTS.push(l.id); // (the engine's, whatever it adds)
  for (const d of M.DESTS || []) if (d.id !== 'OFF' && !S.LANE.DSTS.includes(d.id)) S.LANE.DSTS.push(d.id); // (and everything modulatable: section 15)
  /** @param {{ scenes?: { id?: string }[] }} s @param {number} k */
  const sceneId = (s, k) => { const used = new Set((s.scenes || []).map(x => x.id)); let n = k + 1; while (used.has('s' + n)) n++; return 's' + n; };
  S.newSceneId = (/** @type {{ scenes?: { id?: string }[] }} */ s) => sceneId(s, (s.scenes || []).length);
  // The clip grid becomes sections of
  // scenes; mangles move into the patterns; the one lane becomes a list of lanes; the one-line chord track becomes
  // chord sequences. The grid is cut at every bar where a clip starts or ends; each run of bars between two cuts is a
  // section; runs that play the same patterns (and chords) share one scene. The old scenes are kept, first (a muted
  // track rests: -1). With no clips at all, the song is one section of the patterns the tracks play, as long as the old
  // loop. A track's notes were written as they sound: follow is OFF (FOLLOW on NOTES, or ADOPT, turns it on).
  /** @param {unknown} x @param {number} f */
  const jint = (x, f) => typeof x === 'number' && isFinite(x) ? (x < 0 ? -Math.round(-x) : Math.round(x)) : f; // (Json::integer)
  /** @param {unknown} x @param {string} f */
  const jstr = (x, f) => typeof x === 'string' ? x : f;
  /** @param {number} x @param {number} a @param {number} b */
  const clampI = (x, a, b) => Math.max(a, Math.min(b, x));
  // the old chord track's language (src/stellate88/Harmony.cpp parseChord): is a token a chord
  const NAME_SUFFIXES = ['m7b5', 'maj9', 'maj7', 'min7', 'dim7', 'add9', 'sus2', 'sus4', '7sus4', 'mmaj7', 'M7', 'm9', 'm7', 'm6', 'min', 'maj', 'dim', 'aug', 'sus',
    '13', '11', '9', '7', '6', '5', 'm', '-', 'o', '+', ''];
  /** @param {string | undefined} c @returns {number} */
  const LETTER = c => { if (!c) return -1; const i = 'ABCDEFG'.indexOf(c.toUpperCase()); return i >= 0 ? ([9, 11, 0, 2, 4, 5, 7][i] ?? -1) : -1; };
  /** @param {string | undefined} c */
  const isUpper = c => !!c && c >= 'A' && c <= 'Z';
  /** @param {string} tok */
  const nameChordOk = tok => {
    if (LETTER(tok[0]) < 0) return false;
    let i = 1; while (i < tok.length && (tok[i] === '#' || tok[i] === 'b')) ++i;
    let rest = tok.slice(i), bass = '';
    const sl = rest.indexOf('/'); if (sl >= 0) { bass = rest.slice(sl + 1); rest = rest.slice(0, sl); }
    if (rest === 'ø' || rest === 'ø7') rest = 'm7b5';
    if (!NAME_SUFFIXES.includes(rest)) return false;
    return !bass || LETTER(bass[0]) >= 0;
  };
  /** @param {string} s */
  const romanAt = s => { for (const r of ['VII', 'III', 'VI', 'IV', 'II', 'V', 'I']) if (s.slice(0, r.length).toUpperCase() === r) return r.length; return 0; };
  /** @param {string} suf @returns {[string, number, boolean]} */
  const figured = suf => { // [suffix without the figures, inversion, a seventh]
    /** @param {string} e */
    const ends = e => suf.length >= e.length && suf.endsWith(e);
    if (ends('64')) return [suf.slice(0, -2), 2, false];
    if (ends('65')) return [suf.slice(0, -2), 1, true];
    if (ends('43')) return [suf.slice(0, -2), 2, true];
    if (ends('42')) return [suf.slice(0, -2), 3, true];
    if (ends('6') && !ends('add6')) return [suf.slice(0, -1), 1, false];
    return [suf, 0, false];
  };
  /** @param {string} tok */
  const romanChordOk = tok => {
    let i = 0; while (i < tok.length && (tok[i] === 'b' || tok[i] === '#')) ++i;
    const body = tok.slice(i), len = romanAt(body);
    if (!len) return false;
    let [suf, , seventh] = figured(body.slice(len));
    if (suf === 'add6') suf = '6';
    if (seventh && !suf) suf = '7';
    return ['', 'o', '°', 'dim', 'o7', '°7', 'dim7', 'ø', 'ø7', 'm7b5', '+', 'aug', '7', 'maj7', 'M7', '9', 'sus4', 'sus', 'sus2', '6', '5'].includes(suf);
  };
  /** @param {string} tok */
  const chordOk = tok => {
    const c0 = tok[0];
    return !!c0 && ((LETTER(c0) >= 0 && isUpper(c0) && nameChordOk(tok)) || romanChordOk(tok) || (LETTER(c0) >= 0 && nameChordOk(c0.toUpperCase() + tok.slice(1))));
  };
  // a token as a chord of a sequence (src/stellate88/Chords.cpp chordToJson)
  /** @type {Record<string, string>} */
  const NAME_Q = { '': 'MAJ', maj: 'MAJ', m: 'MIN', min: 'MIN', '-': 'MIN', 7: '7', maj7: 'MAJ7', M7: 'MAJ7', m7: 'M7', min7: 'M7', dim: 'DIM', o: 'DIM', dim7: '0 3 6 9', m7b5: 'M7B5',
    'ø': 'M7B5', 'ø7': 'M7B5', aug: 'AUG', '+': 'AUG', sus2: 'SUS2', sus4: 'SUS4', sus: 'SUS4', '7sus4': '0 5 7 10', 6: '6', m6: 'M6', 9: '9', maj9: '0 4 7 11 14', add9: 'ADD9', m9: 'MIN9',
    mmaj7: '0 3 7 11', 11: '11', 13: '13', 5: '5' };
  /** @param {string} n */
  const notePc = n => { if (!n) return -1; let r = LETTER(n[0]); if (r < 0) return -1; for (const c of n.slice(1)) r += c === '#' ? 1 : c === 'b' ? -1 : 0; return ((r % 12) + 12) % 12; };
  /** @param {string} tok @param {number} beats @returns {Partial<Chord>} */
  const chordToJson = (tok, beats) => {
    if (!tok) return {};
    if (LETTER(tok[0]) >= 0 && isUpper(tok[0])) {
      let i = 1; while (i < tok.length && (tok[i] === '#' || tok[i] === 'b')) ++i;
      let rest = tok.slice(i), bass = '';
      const sl = rest.indexOf('/'); if (sl >= 0) { bass = rest.slice(sl + 1); rest = rest.slice(0, sl); }
      const q = Object.prototype.hasOwnProperty.call(NAME_Q, rest) ? NAME_Q[rest] : undefined;
      if (q !== undefined && (!bass || notePc(bass) >= 0)) {
        /** @type {Partial<Chord>} */
        const o = { root: tok.slice(0, i), q, inv: 0 };
        if (bass) o.bass = bass;
        o.beats = beats;
        return o;
      }
    }
    let i = 0; while (i < tok.length && (tok[i] === 'b' || tok[i] === '#')) ++i;
    const len = romanAt(tok.slice(i));
    if (!len) return {};
    const ci = tok[i] || '';
    const minor = ci >= 'a' && ci <= 'z';
    let [suf, inv, seventh] = figured(tok.slice(i + len));
    if (suf === 'add6') suf = '6';
    if (seventh && !suf) suf = '7';
    let q = minor ? 'MIN' : 'MAJ';
    if (['o', '°', 'dim'].includes(suf)) q = 'DIM';
    else if (['o7', '°7', 'dim7'].includes(suf)) q = '0 3 6 9';
    else if (['ø', 'ø7', 'm7b5'].includes(suf)) q = 'M7B5';
    else if (suf === '+' || suf === 'aug') q = 'AUG';
    else if (suf === '7') q = minor ? 'M7' : '7';
    else if (suf === 'maj7' || suf === 'M7') q = 'MAJ7';
    else if (suf === '9') q = minor ? 'MIN9' : '9';
    else if (suf === 'sus4' || suf === 'sus') q = 'SUS4';
    else if (suf === 'sus2') q = 'SUS2';
    else if (suf === '6') q = minor ? 'M6' : '6';
    else if (suf === '5') q = '5';
    else if (suf) return {};
    return { deg: tok.slice(0, i + len), q, inv, beats };
  };
  S.chordFromToken = chordToJson;
  /** @param {RawSong} s @returns {RawSong} */
  const v2to3 = s => {
    const nTracks = 16;
    if (!Array.isArray(s.tracks)) s.tracks = [];
    /** @type {Track[]} */
    const tracks = s.tracks;
    const nt = Math.min(tracks.length, nTracks);
    for (const t of tracks) if (isObj(t) && Reflect.get(t, 'perfDecay') != null) { if (t.decay == null) t.decay = Reflect.get(t, 'perfDecay'); Reflect.deleteProperty(t, 'perfDecay'); } // (the screen's old name)
    // ---- the tracks: inserts, mangles onto patterns, lanes
    for (const t of tracks) {
      if (!isObj(t)) continue;
      if (!Array.isArray(t.inserts)) {
        const one = t.insert;
        /** @type {object[]} */
        const ins = [];
        if (isObj(one)) {
          const oneType = jstr(Reflect.get(one, 'type'), 'OFF');
          if (M.INSERT_TYPES ? M.INSERT_TYPES.findIndex(x => x.name === oneType) > 0 : oneType !== 'OFF') {
            const x = clone(one);
            if (typeof Reflect.get(x, 'on') !== 'number') Reflect.set(x, 'on', 1);
            ins.push(x);
          }
        }
        t.inserts = ins;
      }
      delete t.insert;
      M.padInserts?.(t);
      if (typeof t.follow !== 'string') t.follow = 'OFF'; // written as they sound: an older song's notes do not move with the chords
      const rawMangles = Reflect.get(t, 'mangles');
      const mangles = Array.isArray(rawMangles) ? rawMangles : [];
      if (!Array.isArray(t.patterns) || !t.patterns.length) t.patterns = [{ name: 'A', len: 16, notes: [], mangles: [], lanes: [] }];
      for (const p of t.patterns) {
        if (!isObj(p)) continue;
        p.mangles = clone(mangles); // (version 2's chain is the track's: every pattern gets it)
        if (!Array.isArray(p.lanes)) {
          const l = Reflect.get(p, 'lane');
          /** @type {Lane[]} */
          const lanes = [];
          const d = isObj(l) ? jint(Reflect.get(l, 'dst'), 0) : 0;
          const oldDst = OLD_LANE[d];
          if (isObj(l) && d > 0 && d < 15 && oldDst) {
            const len = clampI(jint(p.len, 16), 1, 1024), rawVals = Reflect.get(l, 'vals'), vals = Array.isArray(rawVals) ? rawVals : [];
            lanes.push({ dst: oldDst, vals: Array.from({ length: len }, (_, i) => jint(vals[i], -1)), play: 'LOOP', on: 1 });
          }
          p.lanes = lanes;
        }
        Reflect.deleteProperty(p, 'lane');
      }
      Reflect.deleteProperty(t, 'mangles');
    }
    // ---- the chord track: prog {text, bars, lift} to progs, rotated to where each section starts
    const prog = Reflect.get(s, 'prog');
    /** @type {string[]} */
    const toks = [];
    const progBars = clampI(jint(isObj(prog) ? Reflect.get(prog, 'bars') : undefined, 2), 1, 16);
    if (isObj(prog)) for (const tok of jstr(Reflect.get(prog, 'text'), '').split(/[ \t\n,|]+/)) if (tok && chordOk(tok)) toks.push(tok);
    const rawLift = isObj(prog) ? Reflect.get(prog, 'lift') : null;
    /** @type {[number, number][]} */
    const lift = (Array.isArray(rawLift) ? rawLift : []).filter(isObj).map(l => {
      /** @type {[number, number]} */
      const pair = [Math.max(0, jint(Reflect.get(l, 'bar'), 0)), clampI(jint(Reflect.get(l, 'semis'), 0), -12, 12)];
      return pair;
    }).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const seqBars = toks.length * progBars;
    /** @type {Prog[]} */
    const progs = [];
    /** @type {Map<string, string>} */
    const progIds = new Map();
    /** @param {number} startBar @returns {string} */
    const progFor = startBar => {
      if (!toks.length) return '';
      let semis = 0; for (const l of lift) if (l[0] <= startBar) semis = l[1];
      const rot = ((startBar % seqBars) + seqBars) % seqBars, k = rot + ',' + semis;
      const hit = progIds.get(k);
      if (hit !== undefined) return hit;
      const id = 'p' + (progIds.size + 1);
      let name = 'CHORDS'; if (rot) name += ' @' + (rot + 1); if (semis) name += (semis > 0 ? ' +' : ' ') + semis;
      /** @type {Chord[]} */
      const chords = [];
      for (let b = rot, done = 0; done < seqBars;) {
        const i = Math.floor(b / progBars) % toks.length, left = progBars - b % progBars, len = Math.min(left, seqBars - done);
        const rawC = chordToJson(toks[i] || '', len * 4);
        /** @type {Chord} */
        const c = { q: rawC.q || 'MAJ', beats: rawC.beats ?? len * 4, ...rawC };
        if (semis) c.tr = semis;
        chords.push(c); done += len; b = (b + len) % seqBars;
      }
      progs.push({ id, name, chords }); progIds.set(k, id);
      return id;
    };
    // ---- scenes: the old ones kept (a track left unchanged plays its current pattern; off is silent)
    /** @type {Scene[]} */
    const scenes = [];
    /** @type {number[][]} */
    const scenePats = [];
    /** @type {string[]} */
    const sceneProg = [];
    /** @param {number} t */
    const nPats = t => tracks[t]?.patterns.length ?? 0;
    for (const sc of Array.isArray(s.scenes) ? s.scenes : []) {
      if (!isObj(sc)) continue;
      const scPats = Reflect.get(sc, 'pats'), scOn = Reflect.get(sc, 'on');
      const pats = Array.from({ length: nt }, (_, t) => {
        const pj = Array.isArray(scPats) ? scPats[t] : tracks[t]?.cur;
        const off = Array.isArray(scOn) && typeof scOn[t] === 'number' && jint(scOn[t], 1) === 0;
        const p = jint(pj, -1);
        return off ? -1 : p < 0 || p >= nPats(t) ? 0 : p;
      });
      /** @type {Scene} */
      const x = { id: 's' + (scenes.length + 1), name: jstr(Reflect.get(sc, 'name'), '').slice(0, 24), color: jstr(Reflect.get(sc, 'color'), 't' + (scenes.length % 8)), pats };
      const pid = progFor(0); if (pid) x.prog = pid;
      scenes.push(x); scenePats.push(pats); sceneProg.push(pid);
    }
    // ---- sections: the clip grid cut at every bar where a clip starts or ends; each run a section, the same runs one scene
    const rawClips = Reflect.get(s, 'clips');
    const clips = (Array.isArray(rawClips) ? rawClips : []).map(c => ({
      t: jint(isObj(c) ? Reflect.get(c, 't') : undefined, 0),
      bar: Math.max(0, jint(isObj(c) ? Reflect.get(c, 'bar') : undefined, 0)),
      p: jint(isObj(c) ? Reflect.get(c, 'p') : undefined, 0),
      len: Math.max(1, jint(isObj(c) ? Reflect.get(c, 'len') : undefined, 1)),
    })).filter(x => x.t >= 0 && x.t < nt && x.bar < 100000 && x.len < 100000);
    const cuts = [...new Set([0].concat(...clips.map(c => [c.bar, c.bar + c.len])))].sort((a, b) => a - b);
    /** @type {Section[]} */
    const sections = [];
    const nOld = scenes.length;
    // the same run is one scene: an old scene that plays exactly these patterns over the same chords, else a new one
    // (named below, for what it does in the song: docs/STELLATE88.md section 11, "Scene names")
    /** @param {number[]} pats @param {string} pid @returns {string} */
    const sceneFor = (pats, pid) => {
      for (let i = 0; i < scenePats.length; ++i) {
        const sp = scenePats[i], sc = scenes[i];
        if (sp && sc && sp.every((p, k) => p === pats[k]) && sceneProg[i] === pid) return sc.id;
      }
      const id = 's' + (scenes.length + 1);
      /** @type {Scene} */
      const x = { id, name: '', color: 't' + (scenes.length % 8), pats };
      if (pid) x.prog = pid;
      scenes.push(x); scenePats.push(pats); sceneProg.push(pid);
      return id;
    };
    if (clips.length) {
      for (let k = 0; k + 1 < cuts.length; ++k) {
        const b0 = cuts[k], b1 = cuts[k + 1];
        if (b0 === undefined || b1 === undefined) continue;
        const pats = Array.from({ length: nt }, (_, t) => { const c = clips.find(q => q.t === t && b0 >= q.bar && b0 < q.bar + q.len); return c ? Math.max(0, c.p) : -1; });
        sections.push({ scene: sceneFor(pats, progFor(b0)), bars: b1 - b0 });
      }
    } else { // no arrangement: the patterns playing, one section as long as the old loop
      const pats = Array.from({ length: nt }, (_, t) => Math.max(0, jint(tracks[t]?.cur, 0)));
      const rawLoop = Reflect.get(s, 'loop');
      const bars = Array.isArray(rawLoop) ? jint(rawLoop[1], 8) - jint(rawLoop[0], 0) : 8;
      sections.push({ scene: sceneFor(pats, progFor(0)), bars: clampI(bars, 1, 1024) });
    }
    const fresh = scenes.filter((x, i) => i >= nOld || !x.name), named = NM().sceneNames({ tracks, scenes, sections, band: s.band }, fresh.map(x => x.id));
    fresh.forEach((x, i) => { const nm = named[i]; if (nm !== undefined) x.name = nm; });
    const cs = jint(Reflect.get(s, 'curScene'), -1), firstSec = sections[0], first = firstSec ? scenes.findIndex(x => x.id === firstSec.scene) : 0;
    s.curScene = cs >= 0 && cs < nOld ? cs : Math.max(0, first);
    s.scenes = scenes; s.sections = sections; s.progs = progs;
    Reflect.deleteProperty(s, 'clips'); Reflect.deleteProperty(s, 'loop');
    return s;
  };
  // the current song's fields the screen and the engine edit, filled where missing
  /** @param {RawSong} s @returns {Song} */
  const fill = s => {
    if (!s.prog) s.prog = { text: 'i VI III VII', bars: 2 };
    if (s.prog.bars == null) s.prog.bars = 2;
    if (!s.perform) s.perform = { smooth: 'STEP' };
    if (!Array.isArray(s.tables)) s.tables = [];
    // MXA-88's master section: what is missing is the engine's default (the MIX page edits it in place)
    s.mix = Object.assign(M.MIX_DEFAULTS(), isObj(s.mix) ? s.mix : {});
    if (!s.name) s.name = 'UNTITLED';
    // (a song that does not say these plays by them in the engine: Model.cpp)
    for (const [k, v] of Object.entries({ bpm: 120, key: 0, scale: 'MAJOR', master: 85 })) if (Reflect.get(s, k) == null) Reflect.set(s, k, v);
    if (!Array.isArray(s.buses)) s.buses = [];
    /** @type {Track[]} */
    const tracks = Array.isArray(s.tracks) ? s.tracks : (s.tracks = []);
    for (const [i,t] of tracks.entries()) {
      if (t.name === undefined) t.name = 'TRACK ' + (i + 1);
      if (t.mode === undefined) t.mode = 0;
      if (Array.isArray(t.sounds)) for (const sound of t.sounds)
        if (sound && sound.name === undefined) sound.name = 'SOUND';
      if (!Array.isArray(t.sends)) t.sends = [];
      if (t.follow == null || t.mode === 3) t.follow = t.mode === 3 ? 'OFF' : 'DEGREE'; // pitched tracks follow the chords; a drum track nothing (the engine: Model.cpp)
      if (!Array.isArray(t.inserts)) t.inserts = [];
      if (t.mode === 4 && !Array.isArray(t.clips)) t.clips = []; // (an AUDIO track: section 44)
      if (t.mode === 3 && !Array.isArray(t.kit)) t.kit = Array.from({ length: 8 }, (_, k) => M.patch({ name: 'PAD ' + (k + 1), note: 36 + k }));
      if (!Array.isArray(t.patterns) || !t.patterns.length) t.patterns = [M.newPattern('A')];
      if (t.cur == null || t.cur >= t.patterns.length) t.cur = 0;
      Reflect.deleteProperty(t, 'playStep');
      /** @type {Patch[]} */
      const patches = [t.patch].concat(t.kit || []).filter(Boolean);
      for (const p of patches) {
        if (p.glideMode == null) p.glideMode = 0;
        if (p.accent == null) p.accent = 50;
        if (p.rate == null) p.rate = 0;
      }
      for (const q of t.patterns) {
        Reflect.deleteProperty(q, 'lane');
        if (!Array.isArray(q.mangles)) q.mangles = [];
        if (!Array.isArray(q.lanes)) q.lanes = [];
        for (const l of q.lanes) { if (!Array.isArray(l.vals)) l.vals = []; const len = clampI(jint(l.steps, 0), 0, 256) || q.len; if (l.vals.length !== len) l.vals = Array.from({ length: len }, (_, i) => l.vals[i] != null ? l.vals[i] : -1); if (!l.play) l.play = 'LOOP'; if (l.on == null) l.on = 1; }
      }
    }
    const nT = tracks.length;
    if (!Array.isArray(s.scenes) || !s.scenes.length) s.scenes = [{ id: 's1', name: 'LOOP', color: 't0', pats: tracks.map(t => t.cur || 0) }]; // (one scene, looped: names.js)
    /** @type {Scene[]} */
    const scenes = s.scenes;
    scenes.forEach((sc, k) => {
      if (!sc.id) sc.id = sceneId(s, k);
      if (!Array.isArray(sc.pats)) sc.pats = [];
      sc.pats = sc.pats.slice(0, nT).map((p, t) => p == null ? 0 : p >= (tracks[t]?.patterns.length ?? 0) ? 0 : p);
      Reflect.deleteProperty(sc, 'on');
    });
    const ids = new Set(scenes.map(x => x.id));
    if (!Array.isArray(s.sections)) s.sections = [];
    /** @type {Section[]} */
    const sections = s.sections;
    s.sections = sections.filter(x => x && ids.has(x.scene));
    if (s.curScene == null || s.curScene < 0 || s.curScene >= scenes.length) s.curScene = 0;
    // the chord sequences: the old one-line chord track becomes the first, used by every scene
    if (!Array.isArray(s.progs) || !s.progs.length) {
      const Ch = (typeof window !== 'undefined' && window.S88Chords) || null;
      const ks = { key: typeof s.key === 'number' ? s.key : 0, scale: typeof s.scale === 'string' ? s.scale : 'MAJOR' };
      s.progs = [{ id: 'p1', name: 'CHORDS', chords: Ch ? Ch.fromText(s.prog.text, s.prog.bars || 2, ks) : [] }];
    }
    /** @type {Prog[]} */
    const progs = s.progs;
    const pids = new Set(progs.map(x => x.id));
    scenes.forEach(sc => { if (sc.prog && !pids.has(sc.prog)) delete sc.prog; });
    for (const tr of tracks) if (tr.extPlugins?.length) {
      tr.extPlugins = tr.extPlugins.filter(p => {
        if (p.isInstrument || (tr.inserts?.length || 0) >= 15) return true;
        const { slot, bypass, ...ext } = p; void slot;
        (tr.inserts ||= []).push({ ...M.insert({ type: 'EXT HW' }), ext, on: bypass ? 0 : 1 });
        return false;
      });
    }
    S.forEachInsertChain(s, (path, list) => {
      if (path[0] === 'loss' || !list.length) return;
      const owner = insertOwner(s, path);
      if (owner) Object.assign(owner, M.gridOf(owner));
    });
    /** @type {Song} */
    const out = Object.assign(s, {
      name: typeof s.name === 'string' && s.name ? s.name : 'UNTITLED',
      bpm: typeof s.bpm === 'number' ? s.bpm : 120,
      buses: Array.isArray(s.buses) ? s.buses : [],
      mix: s.mix,
      progs,
      tracks,
      scenes,
      sections: s.sections,
    });
    return out;
  };
  /** @type {S88SendsToBusesApi | null} */
  const Sends = (typeof window !== 'undefined' && window.S88SendsToBuses) || (typeof require === 'function' ? require('./sends-to-buses.js') : null);
  S.MIGRATIONS = [
    // a song that does not say its version: taken as version 2, its missing fields filled (model.js M.migrateSong; version 1
    // is no longer read)
    { to: 2, run: (/** @type {RawSong} */ s) => M.migrateSong(s) },
    { to: 3, run: v2to3 },
    // version 3 to 4 (section 30), as the engine does it (Song3.cpp migrateV4): a MANGLE operator's chain onto the operator
    // to its left, the socket OFF (M.opChainsV4), in every patch: the track's, its other sounds', a kit's pads (drums: none moves)
    { to: 4, run: (/** @type {RawSong} */ s) => {
      for (const t of Array.isArray(s.tracks) ? s.tracks : []) {
        if (!isObj(t)) continue;
        const drums = jint(Reflect.get(t, 'mode'), 0) === 3;
        /** @param {unknown} k */
        const kit = k => { if (Array.isArray(k)) k.forEach(p => { if (isObj(p)) M.opChainsV4(p, true); }); };
        const tPatch = Reflect.get(t, 'patch');
        if (isObj(tPatch)) M.opChainsV4(tPatch, drums);
        kit(Reflect.get(t, 'kit'));
        const tSounds = Reflect.get(t, 'sounds');
        for (const g of Array.isArray(tSounds) ? tSounds : []) {
          if (!isObj(g)) continue;
          const gPatch = Reflect.get(g, 'patch');
          if (isObj(gPatch)) M.opChainsV4(gPatch, drums);
          kit(Reflect.get(g, 'kit'));
        }
      }
      return s;
    } },
    // version 4 to 5: the fixed sends and the groups are buses (./sends-to-buses.js; the engine's: src/stellate88/Song5.cpp)
    { to: 5, run: (/** @type {RawSong} */ s) => Sends ? Sends.toBuses(s) : s },
  ];
  S.MIN_VERSION = MIN_VERSION;
  S.VERSION = VERSION;
  // Convert incoming clip arrangements before filling document defaults.
  S.migrateRaw = input => {
    /** @type {unknown} */
    let parsed = input;
    if (typeof input === 'string') {
      try { parsed = JSON.parse(input); }
      catch (e) { throw new Error('Invalid song JSON: ' + (e instanceof Error ? e.message : String(e)), { cause: e }); }
    }
    if (!isObj(parsed)) throw new Error('Song must be an object');
    const problem = S.inputError(parsed);
    if (problem) throw new Error(problem);
    /** @type {RawSong} */
    let s = clone(parsed);
    for (const m of S.MIGRATIONS) if (!(typeof s.v === 'number' && s.v >= m.to)) { s = m.run(s); s.v = m.to; }
    return s;
  };
  // the words (spec 21.x): an older song's lyric (track.lyric, a word a note in the order they play) put onto its notes,
  // as the engine's flowLyric (src/stellate88/Model.cpp) does: the patterns in the order the song first plays them (the
  // sections, then the rest; with none, the current one first), each onset (a chord is one) the next word from
  // track.word. A track whose notes carry words already keeps them. A lyric with the Mass's words in it is Latin.
  const LATIN = ['kyrie', 'eleison', 'christe', 'gloria', 'agnus', 'dei', 'deo', 'sanctus', 'dominus', 'domine', 'alleluia', 'ave', 'maria', 'gratia', 'requiem', 'pater', 'noster',
    'salve', 'regina', 'benedictus', 'hosanna', 'miserere', 'nobis', 'dona', 'pacem', 'excelsis', 'laudamus', 'credo', 'spiritu'];
  S.lyricIsLatin = (/** @type {unknown} */ lyric) => String(lyric || '').split(/\s+/).some(w => LATIN.includes(w.toLowerCase().replace(/[^a-z']/g, '').replace(/^'+|'+$/g, '')));
  S.onsets = (/** @type {readonly Note[]} */ notes) => { // indexes of notes as onsets in time order, a chord's notes together, the highest first
    /** @param {number} i */
    const at = i => { const x = notes[i]; return x ? x.s + (+(x.o || 0) || 0) / 100 : 0; };
    const idx = notes.map((_, i) => i).sort((a, b) => at(a) < at(b) - 1e-6 ? -1 : at(b) < at(a) - 1e-6 ? 1 : ((notes[b]?.n ?? 0) - (notes[a]?.n ?? 0)) || (a - b));
    /** @type {number[][]} */
    const g = [];
    for (const i of idx) {
      const last = g[g.length - 1];
      if (last && last[0] !== undefined && Math.abs(at(last[0]) - at(i)) <= 1e-6) last.push(i);
      else g.push([i]);
    }
    return g;
  };
  S.flowLyrics = (/** @type {RawSong} */ s) => {
    /** @type {Track[]} */
    const tracks = Array.isArray(s.tracks) ? s.tracks : [];
    /** @type {Scene[]} */
    const scenes = Array.isArray(s.scenes) ? s.scenes : [];
    /** @type {Section[]} */
    const secs = Array.isArray(s.sections) ? s.sections : [];
    tracks.forEach((tr, t) => {
      if (!isObj(tr) || typeof tr.lyric !== 'string') return;
      const toks = tr.lyric.split(/\s+/).filter(Boolean); if (!toks.length) return;
      const pats = Array.isArray(tr.patterns) ? tr.patterns : [];
      const has = pats.some(p => (p.notes || []).some(n => n.w || n.ph) || (p.subs || []).some(u => (u.vars || []).some(v => (v.notes || []).some(n => n.w))));
      if (has) return;
      if (tr.lang == null && S.lyricIsLatin(tr.lyric)) tr.lang = 'LA';
      /** @type {number[]} */
      const order = [];
      /** @param {unknown} p */
      const add = p => { if (typeof p === 'number' && Number.isInteger(p) && p >= 0 && p < pats.length && !order.includes(p)) order.push(p); };
      for (const x of secs) {
        const sc = scenes.find(q => q.id === x.scene) || (typeof x.scene === 'number' ? scenes[x.scene] : null);
        if (sc && Array.isArray(sc.pats)) add(sc.pats[t]);
      }
      if (!secs.length) add((tr.cur ?? 0) | 0);
      pats.forEach((_, p) => add(p));
      let k = Math.max(0, (tr.word ?? 0) | 0) % toks.length;
      for (const p of order) {
        const q = pats[p];
        if (!q) continue;
        const len = q.len == null ? 16 : Math.max(1, Math.min(1024, q.len | 0)), notes = (q.notes || []).filter(n => n.s >= 0 && n.s < len);
        for (const g of S.onsets(notes)) {
          const top = g[0] !== undefined ? notes[g[0]] : undefined;
          const tok = toks[k % toks.length];
          if (top && tok !== undefined) top.w = tok.slice(0, 24);
          k++;
        } // (on the top note: its chord shares it)
      }
      tr.lyric = ''; tr.word = 0;
    });
    return s;
  };
  // more tracks than there are: folded (section 22; ui/os/doc/fold.js, as the engine's foldTracks)
  const Fold = (typeof window !== 'undefined' && window.S88Fold) || (typeof require === 'function' ? require('./fold.js') : null);
  S.fold = s => Fold ? Fold.fold(s) : s;
  // a chord whose notes all carry the same word (as an earlier screen wrote them): on its top note alone, the chord
  // sharing it (a note sings its own word, else its chord's: the same sound)
  S.chordWords = (/** @type {RawSong} */ s) => {
    /** @param {Note[] | undefined} notes */
    const fix = notes => {
      if (!Array.isArray(notes)) return;
      const ns = notes.filter(isObj);
      for (const g of S.onsets(ns)) {
        if (g.length < 2) continue;
        const first = g[0] !== undefined ? ns[g[0]] : undefined;
        const w0 = first?.w;
        if (!w0 || first?.ph) continue;
        if (g.every((/** @type {number} */ i) => ns[i]?.w === w0 && !ns[i]?.ph)) {
          g.slice(1).forEach((/** @type {number} */ i) => { const n = ns[i]; if (n) delete n.w; });
        }
      }
    };
    // Generated notes and their saved outputs form one binding. Do not
    // migrate one side of it as though it were an old handwritten chord.
    /** @type {Set<unknown>} */
    const linked = new Set();
    /** @type {Track[]} */
    const tracks = Array.isArray(s.tracks) ? s.tracks : [];
    const links = Reflect.get(s, 'transformLinks');
    for (const l of Array.isArray(links) ? links : []) {
      if (!isObj(l) || !Reflect.get(l, 'live')) continue;
      const targets = Reflect.get(l, 'targetTracks'), srcT = Reflect.get(l, 'sourceTrack'), srcP = Reflect.get(l, 'sourcePattern');
      if (Array.isArray(targets)) for (const t of targets) {
        if (typeof t === 'number') linked.add(tracks[t]?.patterns?.[t === srcT ? (typeof srcP === 'number' ? srcP : 0) : 0]);
      }
    }
    tracks.forEach(t => isObj(t) && (t.patterns || []).forEach(q => {
      if (!isObj(q)) return;
      if (!q.transform?.live && !linked.has(q)) fix(q.notes);
      (q.subs || []).forEach(u => (u.vars || []).forEach(v => fix(v.notes)));
    }));
    return s;
  };
  S.migrate = input => {
    /** @type {RawSong} */
    const s = S.chordWords(S.flowLyrics(S.fold(S.migrateRaw(input))));
    const rawTracks = Array.isArray(s.tracks) ? s.tracks : [];
    /** @type {Track[]} */
    const tracks = rawTracks.map(M.normalizeTrack);
    s.tracks = tracks;
    // Old seats hid a real patch behind a stand. Players written for
    // a Room piece have only keys and an empty patch. Keep those hosts.
    /** @type {{ things?: { slot: number; kind: string; set?: Record<string, number>; seq?: { track?: number; auto?: unknown; follow?: boolean }; transform?: unknown }[]; strings?: readonly (readonly number[])[]; cables?: readonly unknown[][] } | undefined} */
    const table = tracks.find(tr => tr.host?.id === 'tabletop')?.host?.state;
    if (table?.things) for (const tr of tracks) {
      /** @type {{ slot: number; body?: unknown; start?: unknown } | undefined} */
      const seat = tr.host?.id === 'stand' ? tr.host.state : undefined;
      if (!seat || seat.body || seat.start || !(tr.mode === 3 || tr.patch?.instrument ||
          tr.patch?.ops?.some((/** @type {Operator} */ op) => op.type && op.type !== 'OFF'))) continue;
      const thing = table.things.find(x => x.slot === seat.slot);
      if (!thing || ['robot','automaton','pane','prism','lens','mirror','glasswheel','kaleidoscope'].includes(thing.kind) ||
          table.strings?.some(cord => cord[0] === seat.slot || cord[2] === seat.slot)) continue;
      tr.stands = seat.slot;
      delete tr.host;
    }
    if (table?.things) for (const tr of tracks) {
      if (tr.stands == null || !(tr.stands >= 0)) continue;
      const thing = table.things.find(x => x.slot === tr.stands);
      if (!thing) continue;
      // A missing trim used to pick up the body's concert preset. Keep
      // explicit edits and use the same unity point as a new seat.
      const dials = window.S88Tabletop?.kind(thing.kind)?.dials || [];
      for (const { id, rest } of dials) if ((id === 'LOUD' || id === 'LEVEL') && rest !== 50 && thing.set?.[id] == null)
        thing.set = { ...thing.set, [id]:50 };
    }
    // A legacy stand.all also cabled each drum panel to its own player.
    // Keep edited clocks, destinations and machines on the cable scheduler.
    if (table?.things) for (const panel of table.things) {
      const t = panel.seq?.track;
      if (t == null || !(t >= 0) || panel.seq?.auto || panel.transform) continue;
      const wires = table.cables?.filter(c => c[0] === panel.slot || c[2] === panel.slot);
      const w0 = wires?.[0];
      if (wires?.length === 1 && w0 && w0[0] === panel.slot && w0[4] === 'note' && w0[2] === tracks[t]?.stands && panel.seq)
        panel.seq.follow = true;
    }
    let song = fill(s);
    for (const [t,tr] of tracks.entries()) {
      const inst = tr.patch?.instrument;
      if (!inst || Object.hasOwn(M.INSTRUMENTS,inst.id)) continue;
      const ops = M.hosts?.soundOps(song,t,{patch:{instrument:inst}});
      if (!ops?.length) throw Error('Cannot mount '+inst.id);
      song = root.S88Ops.applyAll(song,ops);
    }
    return song;
  };
  S.fillInPlace = s => fill(s);
  // a v3 song as the version 2 engine reads it (until the engine reads v3): the sections laid out as clips, the
  // pattern playing's mangles as the track's, its first synth lane as the lane, the scenes with mutes for rests
  S.toV2 = (/** @type {Song | RawSong} */ s3) => {
    /** @type {RawSong} */
    const s = clone(s3);
    /** @type {Track[]} */
    const tracks = Array.isArray(s.tracks) ? s.tracks : [];
    /** @type {Scene[]} */
    const scenes = Array.isArray(s.scenes) ? s.scenes : [];
    /** @type {Section[]} */
    const sections = Array.isArray(s.sections) ? s.sections : [];
    /** @type {{ t: number; bar: number; p: number; len: number }[]} */
    const clips = [];
    let bar = 0;
    for (const x of sections) {
      const sc = scenes.find(q => q.id === x.scene); const n = (x.bars || 1) * (x.repeat || 1);
      if (sc) sc.pats.forEach((p, t) => { if (p >= 0 && tracks[t]) clips.push({ t, bar, p, len: n }); });
      bar += n;
    }
    s.clips = clips; s.loop = [0, Math.max(1, bar)];
    Reflect.set(s, 'scenes', scenes.map(sc => ({ name: sc.name, color: sc.color, pats: sc.pats.map(p => Math.max(0, p)), on: sc.pats.map(p => p >= 0 ? 1 : 0) })));
    for (const t of tracks) {
      const curPat = t.patterns[t.cur ?? 0] || t.patterns[0];
      Reflect.set(t, 'mangles', clone(curPat?.mangles || []));
      for (const q of t.patterns) {
        const l = (q.lanes || []).find(x => x.on !== 0 && OLD_LANE.indexOf(x.dst) > 0);
        Reflect.set(q, 'lane', l ? { dst: OLD_LANE.indexOf(l.dst), vals: l.vals.slice() } : { dst: 0, vals: Array(q.len).fill(-1) });
        Reflect.deleteProperty(q, 'lanes'); Reflect.deleteProperty(q, 'mangles');
      }
    }
    s.v = 2;
    return s;
  };
  return S;
}
const S = root.S88 ? build(root.S88) : null;
if (S) root.S88Schema = S;
if (typeof module !== 'undefined' && module.exports) module.exports = S || { build };
})(typeof window !== 'undefined' ? window : globalThis);
