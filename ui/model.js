// STELLATE 88 model: the tables, patch and song constructors (song version 5), the mangle, insert and parameter
// tables, sample metadata, speech rules and other pure helpers, with no audio. Loaded first; ui/bridge.js adds the
// engine on top (the plugin's, or in a browser the same engine as WebAssembly through ui/web-backend.js).
// Defines window.S88.
(function () {
'use strict';
if (typeof window === 'undefined') /** @type {any} */ (globalThis).window = globalThis; // (in node)
/** @type {S88Model} */
const M = window.S88 = window.S88 || /** @type {S88Model} */ ({});
/** @type {(v: number, a: number, b: number) => number} */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
M.clamp = clamp;
window.S88Faults?.use?.(M);
// the tempo of a song, a clip, a host, in beats a minute: as slow and as fast as it goes (the engine's: src/stellate88/Tempo.h)
M.BPM_MIN = 1; M.BPM_MAX = 1000;
M.bpmIn = b => clamp(+b || 120, M.BPM_MIN, M.BPM_MAX);
M.INSERT_CAPACITY = 229;

// A request owns its place from the permission prompt until Off. The
// requesting view alone can give it up, even if another view has opened.
/** @type {{owner:object, stream?:MediaStream} | null} */
let input = null;
/** The bridge adds monitoring and recording after the model loads.
 * @type {{ mic: Pick<S88Model['mic'], 'busy' | 'inputBusy' | 'acquire' | 'release'> }} */
const audio = M;
audio.mic = {
  busy: () => !!input,
  async acquire(owner, media, speech = false) {
    if (input || this.inputBusy?.()) throw new DOMException('Microphone in use', 'NotReadableError');
    const request = input = { owner };
    try {
      const stream = await media.getUserMedia({ audio: { echoCancellation: speech, noiseSuppression: speech, autoGainControl: speech } });
      if (input !== request) { stream.getTracks().forEach(t => t.stop()); return null; }
      input.stream = stream;
      return stream;
    } catch (error) {
      if (input === request) input = null;
      throw error;
    }
  },
  release(owner) {
    if (input?.owner !== owner) return;
    const stream = input.stream;
    input = null;
    stream?.getTracks().forEach(t => { t.onended = null; t.stop(); });
  },
};

// ======================================================================= the start-up log
// Whatever loads or checks something while the machine starts writes a line here, when it happens, with what it found
// (bytes, counts, a rate) and how long it took: the engine's backend, the bridge, the library, DMAOS. The start-up
// screen shows these lines in this order and nothing else, so what it says is what happened. Times are real ms (the
// native machine's steady clock when there is one: DMAOS's own clock is machine time there).
//   B.begin(id, label, o)   a part starts loading (o: {icon, group}); the line shows as busy
//   B.done(id, detail, o)   it is in: detail is what it found ('1.4 MB', '310 SAMPLES')
//   B.fail(id, why, fix)    it failed: why, in plain words, and fix, what to do about it
//   B.note(id, label, detail, o)   a check that takes no time worth counting: begun and done at once
//   B.set(id, o)            more about a line (o merged in)
/** @type {BootLog} */
const BOOT = window.S88Boot = window.S88Boot || /** @type {BootLog} */ ({});
BOOT.clock = BOOT.clock || (() => (typeof __s88 !== 'undefined' && __s88.clock ? __s88.clock() : typeof performance !== 'undefined' ? performance.now() : Date.now()));
if (!BOOT.lines) {
  BOOT.t0 = BOOT.clock(); BOOT.lines = []; BOOT.version = 0; // version: a change the screen can watch for
  const line = (/** @type {string} */ id) => BOOT.lines.find(l => l.id === id);
  BOOT.line = line;
  // (two loaders of one part, the engine's copy and the screen's: begun twice, it is done when both are)
  BOOT.begin = (id, label, o = {}) => { let l = line(id); if (l && l.state === 'busy') { l.need++; return l; } if (!l) { l = { id, t: BOOT.clock(), need: 0 }; BOOT.lines.push(l); } Object.assign(l, { label, state: 'busy', ms: null, need: 1 }, o); BOOT.version++; return l; };
  BOOT.done = (id, detail, o = {}) => { const l = line(id) || BOOT.begin(id, id.toUpperCase()); if (l.state === 'fail') return l; Object.assign(l, o); if (detail != null) l.detail = detail; if (--l.need > 0) return l; Object.assign(l, { state: 'ok', ms: BOOT.clock() - l.t }); BOOT.version++; return l; };
  BOOT.fail = (id, why, fix, o = {}) => { const l = line(id) || BOOT.begin(id, id.toUpperCase()); Object.assign(l, { state: 'fail', why: String(why || 'it did not load'), fix: fix || '', ms: BOOT.clock() - l.t }, o); BOOT.version++; return l; };
  BOOT.note = (id, label, detail, o = {}) => { BOOT.begin(id, label, o); return BOOT.done(id, detail); };
  BOOT.set = (id, o) => { const l = line(id); if (l) { Object.assign(l, o); BOOT.version++; } return l; };
  BOOT.failed = () => BOOT.lines.filter(l => l.state === 'fail');
}
// bytes as the screen says them
M.bytesText = n => n >= 1 << 20 ? (n / (1 << 20)).toFixed(n >= 10 << 20 ? 0 : 1) + ' MB' : n >= 1024 ? Math.round(n / 1024) + ' KB' : (n | 0) + ' BYTES';
// The memory map (spec 13.2, stage 3's 24-bit bus): what the start-up screen's memory test counts. One place for the
// sizes; the sample ROM and RAM are the budget's (section 22, M.BUDGET below; song.limits.memory where the song has it).
// Without a budget, the sample ROM is the library's size as loaded.
M.MEMORY = {
  rom: { at: 0x000000, size: 1 << 20 },      // DMAOS ROM, 1 MB
  ram: { at: 0x100000, size: 8 << 20 },      // RAM, 8 MB, eight banks of 1 MB
  vram: { at: 0xA00000, size: 640 << 10 },   // the VDP-88's framebuffer: 1024 x 640, a byte a pixel
  vse: { at: 0xC00000, size: 512 << 10 },    // the VSE-88's video RAM (spec 43.1; src/vse88 VRAM_BYTES)
  get sampleRom() { return (M.BUDGET && M.BUDGET.rom) || 0; }, // 0: the size of the sample library as loaded (samples.wav)
  get sampleRam() { const B = M.BUDGET, l = M.song && M.song.limits; return !B ? 0 : l && l.memory ? l.memory * 1024 : B.ram; },
};

// ======================================================================= tables
// the ISD-88's operator types (spec section 1); `wave` means something per type (M.WAVE_NAMES)
M.OPTYPES = ['OFF', 'OSC', 'FM', 'TABLE', 'PD', 'PLUCK', 'SAMPLE', 'VOICE', 'DRUM', 'PHYS', 'ADD', 'SPECTRA', 'VECTOR', 'SPLICE', 'SHAPER', 'FORMANT', 'CHAOS', 'FM6', 'FM4', 'PIANO', 'WIND', 'BRASS', 'BUILT', 'GUITAR', 'STRUCK', 'NET', 'WILD', 'HAND']; // (the last eighteen: M.KINDS)
// OSC by number (8..10 not used; 11, 12 the STELLATE 84's other AND-ed waves; 13..28 the library, 29..38 the noises:
// section 31, src/stellate88/Model.h's Wave)
M.WAVES = ['SINE', 'TRIANGLE', 'SAW', 'PULSE', 'TRI&SAW', 'PULSE&SAW', 'WHITE NOISE', 'METAL', '', '', '', 'PULSE&TRI', 'PULSE&TRI&SAW',
  'HALF SINE', 'ABS SINE', 'TRI TO SAW', 'PARABOLIC', 'EXPO', 'LOG', 'STEPS 4', 'STEPS 8', 'STEPS 16', 'ORGAN', 'FORMANT', 'BITWISE', 'ALU', 'FOLDED SINE',
  'SUPERSAW', 'ADDITIVE', 'PINK NOISE', 'BROWN NOISE', 'BLUE NOISE', 'VIOLET NOISE', 'GREY NOISE', 'VELVET NOISE', 'CRACKLE', 'DIGITAL NOISE', 'LOOP NOISE', 'S&H NOISE'];
// the OSC waves by family, in the order a picker shows them
M.WAVE_FAMILIES = [
  { name: 'CLASSIC', waves: [0, 1, 2, 3, 27] },
  { name: 'SHAPES', waves: [13, 14, 15, 16, 17, 18, 26] },
  { name: 'ORGAN AND VOICE', waves: [22, 23, 28] },
  { name: 'CHIP', waves: [4, 5, 11, 12, 19, 20, 21, 24, 25] },
  { name: 'NOISE', waves: [6, 29, 30, 31, 32, 33, 34, 35, 36, 7, 37, 38] },
];
M.OSC_WAVES = M.WAVE_FAMILIES.reduce((a, f) => a.concat(f.waves), /** @type {number[]} */ ([]));
M.W = { NOISE: 6, METAL: 7, LIB0: 13, LIB1: 26, ORGAN: 22, SUPERSAW: 27, ADDITIVE: 28, NOISE0: 29, NOISE1: 38, VELVET: 34, CRACKLE: 35, DIGITAL: 36, LOOP: 37, SH: 38 };
M.isNoiseWave = w => w === 6 || w === 7 || (w >= 29 && w <= 38);
// how many frames a wave's SHAPE moves across (OscLib.cpp; SUPERSAW's: its spread), none: SHAPE does nothing
M.WAVE_SHAPES = { 15: 5, 17: 4, 18: 4, 22: 5, 23: 5, 24: 6, 25: 6, 26: 6, 27: 2 };
M.PD_SHAPES = ['SAW', 'SQUARE', 'PULSE', 'DOUBLE SINE', 'SAW-PULSE', 'RESO 1', 'RESO 2', 'RESO 3'];
M.PLUCK_EXCITE = ['NOISE', 'SOFT', 'PICK', 'BOWED'];
M.DRUM_MODELS = ['BOOM KICK', 'CLUB KICK', 'BOOM SNARE', 'CLUB SNARE', 'TOM', 'CONGA', 'RIM', 'CLAP', 'CLOSED HAT', 'OPEN HAT', 'CYMBAL', 'COWBELL', 'CLAVES', 'MARACAS', 'CLUB TOM', 'CLUB RIM', 'CLUB CLAP', 'CLUB CLOSED', 'CLUB OPEN', 'CRASH', 'RIDE',
  'MAYFLY KICK', 'MAYFLY SNARE', 'MAYFLY TOM', 'MAYFLY CLOSED', 'MAYFLY OPEN', 'MAYFLY CYMBAL', 'SIDEBOARD KICK', 'SIDEBOARD SNARE', 'SIDEBOARD RIM', 'SIDEBOARD HAT', 'SIDEBOARD CYMBAL', 'SIDEBOARD MARACAS', 'SIDEBOARD CLAVES', 'SIDEBOARD COWBELL', 'SIDEBOARD BONGO', 'SIDEBOARD TAMBOURINE', 'SIDEBOARD GUIRO', 'SIDEBOARD METAL', 'JACQUARD KICK', 'JACQUARD SNARE', 'JACQUARD TOM', 'JACQUARD WOOD', 'JACQUARD SHAKER', 'JACQUARD CYMBAL', 'JACQUARD BELL', 'GLASS KICK', 'GLASS SNARE', 'GLASS CLAP', 'GLASS CLOSED', 'GLASS OPEN', 'GLASS TOM', 'GLASS STICK', 'GLASS COWBELL', 'GLASS CONGA', 'GLASS CABASA', 'GLASS TAMBOURINE', 'GLASS CRASH', 'GLASS RIDE', 'CASCADE KICK', 'CASCADE SNARE', 'CASCADE TOM', 'CASCADE CLOSED', 'CASCADE OPEN', 'CASCADE CYMBAL'];
M.WAVE_NAMES = { OSC: M.WAVES, PD: M.PD_SHAPES, PLUCK: M.PLUCK_EXCITE, DRUM: M.DRUM_MODELS };
M.HARMONY = ['UNISON', 'OCTAVES', 'FIFTHS', 'TRIAD', 'SPREAD'];
M.VOICE_TYPES = ['BASS', 'TENOR', 'ALTO', 'SOPRANO', 'ROBOT', 'WHISPER', 'CHILD', 'OLD MAN', 'OLD WOMAN', 'GIANT', 'CHIPMUNK', 'DIVA', 'MONK', 'GHOST CHOIR', 'BREATHER', 'GOBLINS', 'COCAINE', 'LUTEFISK', 'PRIMA SOW', 'POND TENOR',
  'SCREAMER', 'YELLER', 'SCATTER', 'CROONER', 'HOT LADY', 'ENCHANTRESS', 'PERSIAN CAT', 'BELTER', 'FALSETTO', 'SOUL SHOUTER', 'YODELER',
  'THROAT SINGER', 'DEATH GROWL', 'PUNK SNEER', 'CHANTEUSE', 'FLAMENCO', 'BLUES MOAN', 'LULLABY', 'SNAP']; // (the characters after WHISPER: roadmap 14.3)
// each factory voice's values, as src/stellate88/Model.cpp has them (the engine's "voices"; written by
// tests/s88voicedesign.cpp with S88_UPDATE_GOLDEN=1, and held to it): choosing a voice writes them into the operator's
// own "voice", where THE VOICE edits them
M.VOICES = [{"name":"BASS","len":19,"breath":0.03,"jitter":0.006,"shimmer":0.022,"vibDepth":1.5,"vibRate":0.84,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":40,"hi":64,"keep":0,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"TENOR","len":17.5,"breath":0.035,"jitter":0.0085,"shimmer":0.03,"vibDepth":1.62,"vibRate":0.885,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":48,"hi":72,"keep":0,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"ALTO","len":15.6,"breath":0.025,"jitter":0.0018,"shimmer":0.012,"vibDepth":1.82,"vibRate":0.865,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":53,"hi":77,"keep":0,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"SOPRANO","len":14.6,"breath":0.022,"jitter":0.0016,"shimmer":0.012,"vibDepth":2.3,"vibRate":0.895,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":60,"hi":84,"keep":0,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"ROBOT","len":17.5,"breath":0,"jitter":0,"shimmer":0,"vibDepth":1,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":36,"hi":84,"keep":0,"buzz":1,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"WHISPER","len":17.5,"breath":0,"jitter":0,"shimmer":0,"vibDepth":1,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":36,"hi":84,"keep":0,"buzz":0,"unvoiced":1,"snap":0,"scat":0,"fewest":1},{"name":"CHILD","len":12,"breath":0.07,"jitter":0.01,"shimmer":0.06,"vibDepth":0.5,"vibRate":1.1,"wobble":0.2,"gain":0.75,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":60,"hi":84,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"OLD MAN","len":18,"breath":0.1,"jitter":0.025,"shimmer":0.14,"vibDepth":1.7,"vibRate":0.8,"wobble":1,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":43,"hi":64,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"OLD WOMAN","len":15.2,"breath":0.09,"jitter":0.022,"shimmer":0.12,"vibDepth":1.9,"vibRate":0.85,"wobble":0.9,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":55,"hi":77,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"GIANT","len":26,"breath":0.02,"jitter":0.004,"shimmer":0.03,"vibDepth":0.4,"vibRate":0.6,"wobble":0.15,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":26,"hi":48,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"CHIPMUNK","len":10.5,"breath":0.03,"jitter":0.005,"shimmer":0.04,"vibDepth":0.6,"vibRate":1.5,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":72,"hi":91,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"DIVA","len":14.2,"breath":0.04,"jitter":0.005,"shimmer":0.04,"vibDepth":2.2,"vibRate":1.05,"wobble":0.1,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":62,"hi":93,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"MONK","len":18.5,"breath":0.03,"jitter":0.005,"shimmer":0.04,"vibDepth":0,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":38,"hi":57,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"GHOST CHOIR","len":15,"breath":0.14,"jitter":0.006,"shimmer":0.05,"vibDepth":0.8,"vibRate":0.7,"wobble":0.3,"gain":1,"sharp":0,"nasal":0,"round":0.25,"bounce":0,"swoop":0,"apart":22,"cackle":0,"speed":0.85,"tail":900,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":52,"hi":79,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":3},{"name":"BREATHER","len":21,"breath":0.4,"jitter":0.012,"shimmer":0.08,"vibDepth":0,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":10,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":0.8,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":33,"hi":53,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"GOBLINS","len":10,"breath":0.05,"jitter":0.02,"shimmer":0.1,"vibDepth":0.6,"vibRate":1.8,"wobble":0.3,"gain":1,"sharp":0,"nasal":30,"round":0,"bounce":0,"swoop":1.5,"apart":8,"cackle":0.7,"speed":1.6,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":67,"hi":88,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":4},{"name":"COCAINE","len":16.5,"breath":0,"jitter":0.004,"shimmer":0.03,"vibDepth":0.5,"vibRate":1.6,"wobble":0,"gain":1,"sharp":30,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1.5,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":55,"hi":79,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"LUTEFISK","len":17,"breath":0.04,"jitter":0.01,"shimmer":0.06,"vibDepth":1.2,"vibRate":1,"wobble":0.2,"gain":1,"sharp":0,"nasal":0,"round":0.5,"bounce":2,"swoop":0,"apart":0,"cackle":0,"speed":1.1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":50,"hi":74,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"PRIMA SOW","len":13.8,"breath":0.05,"jitter":0.008,"shimmer":0.05,"vibDepth":2.4,"vibRate":1,"wobble":0.2,"gain":1,"sharp":0,"nasal":60,"round":0,"bounce":0,"swoop":4,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":60,"hi":91,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"POND TENOR","len":16,"breath":0.03,"jitter":0.01,"shimmer":0.06,"vibDepth":0.8,"vibRate":1.2,"wobble":0.1,"gain":1,"sharp":0,"nasal":70,"round":0,"bounce":0,"swoop":1,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":50,"hi":74,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"SCREAMER","len":16.5,"breath":0.08,"jitter":0.03,"shimmer":0.15,"vibDepth":0.3,"vibRate":1,"wobble":0,"gain":0.9,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":1,"growl":40,"whistle":0,"flip":0,"cubeReg":0,"lo":52,"hi":79,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"YELLER","len":17,"breath":0.05,"jitter":0.015,"shimmer":0.08,"vibDepth":0.4,"vibRate":1,"wobble":0,"gain":1,"sharp":10,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1.1,"tail":0,"press":0.8,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":50,"hi":74,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"SCATTER","len":16.5,"breath":0.04,"jitter":0.008,"shimmer":0.06,"vibDepth":0.6,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":2,"apart":0,"cackle":0,"speed":1.8,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0.8,"cubeReg":0,"lo":50,"hi":77,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":1,"fewest":1},{"name":"CROONER","len":18.2,"breath":0.08,"jitter":0.008,"shimmer":0.06,"vibDepth":0.8,"vibRate":0.75,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0.15,"bounce":0,"swoop":1.5,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":43,"hi":67,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"HOT LADY","len":15.4,"breath":0.15,"jitter":0.007,"shimmer":0.05,"vibDepth":1.1,"vibRate":0.9,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0.1,"bounce":0,"swoop":1,"apart":0,"cackle":0,"speed":0.9,"tail":300,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":52,"hi":76,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"ENCHANTRESS","len":14.8,"breath":0.1,"jitter":0.006,"shimmer":0.05,"vibDepth":1.3,"vibRate":0.8,"wobble":0.15,"gain":1,"sharp":0,"nasal":0,"round":0.2,"bounce":0,"swoop":0.5,"apart":6,"cackle":0,"speed":1,"tail":1200,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":57,"hi":81,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":2},{"name":"PERSIAN CAT","len":15.8,"breath":0.12,"jitter":0.01,"shimmer":0.05,"vibDepth":0.9,"vibRate":1.1,"wobble":0,"gain":1,"sharp":0,"nasal":15,"round":0,"bounce":0,"swoop":0.8,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":2.5,"cubeReg":0,"lo":50,"hi":76,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"BELTER","len":15.4,"breath":0.02,"jitter":0.007,"shimmer":0.05,"vibDepth":1.4,"vibRate":1.05,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0.7,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":55,"hi":79,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"FALSETTO","len":17.5,"breath":0.18,"jitter":0.008,"shimmer":0.06,"vibDepth":1,"vibRate":1.1,"wobble":0,"gain":0.9,"sharp":0,"nasal":0,"round":0.1,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":64,"hi":86,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"SOUL SHOUTER","len":17.8,"breath":0.03,"jitter":0.012,"shimmer":0.06,"vibDepth":1.3,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":2,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0.6,"growl":25,"whistle":0,"flip":0,"cubeReg":0,"lo":48,"hi":72,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"YODELER","len":17,"breath":0.03,"jitter":0.008,"shimmer":0.06,"vibDepth":0.6,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1.1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":5,"cubeReg":0,"lo":50,"hi":79,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"THROAT SINGER","len":19,"breath":0.02,"jitter":0.008,"shimmer":0.06,"vibDepth":0,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0.4,"growl":0,"whistle":70,"flip":0,"cubeReg":0,"lo":36,"hi":55,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"DEATH GROWL","len":20,"breath":0.3,"jitter":0.04,"shimmer":0.25,"vibDepth":0,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":1,"growl":100,"whistle":0,"flip":0,"cubeReg":0,"lo":33,"hi":57,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"PUNK SNEER","len":16.5,"breath":0.03,"jitter":0.008,"shimmer":0.06,"vibDepth":0.2,"vibRate":1,"wobble":0,"gain":1,"sharp":-15,"nasal":55,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1.2,"tail":0,"press":0.6,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":50,"hi":74,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"CHANTEUSE","len":15.2,"breath":0.07,"jitter":0.007,"shimmer":0.05,"vibDepth":1.6,"vibRate":1.15,"wobble":0,"gain":1,"sharp":0,"nasal":20,"round":0.2,"bounce":0,"swoop":0.6,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":52,"hi":76,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"FLAMENCO","len":16.8,"breath":0.06,"jitter":0.014,"shimmer":0.06,"vibDepth":0.8,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0.5,"growl":10,"whistle":0,"flip":1.5,"cubeReg":0,"lo":50,"hi":76,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"BLUES MOAN","len":18,"breath":0.1,"jitter":0.008,"shimmer":0.06,"vibDepth":1.2,"vibRate":0.8,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":3,"apart":0,"cackle":0,"speed":0.8,"tail":500,"press":0,"growl":15,"whistle":0,"flip":0,"cubeReg":0,"lo":43,"hi":67,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"LULLABY","len":15.2,"breath":0.12,"jitter":0.007,"shimmer":0.05,"vibDepth":0.5,"vibRate":0.8,"wobble":0,"gain":0.85,"sharp":0,"nasal":0,"round":0.3,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":0.75,"tail":600,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":55,"hi":76,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"SNAP","len":17,"breath":0.03,"jitter":0,"shimmer":0.02,"vibDepth":0,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":36,"hi":84,"keep":0,"buzz":0,"unvoiced":0,"snap":1,"scat":0,"fewest":1}];
// each one's tract (cm) (TRACT LENGTH 0 shows it)
M.VOICE_LEN = M.VOICES.map(v => v.len);
M.GLIDE_MODES = ['ALWAYS', 'LEGATO', 'SLIDE'];
M.DAC_RATES = ['FULL', '32K', '22K', '11K'];
M.DAC_LAWS = ['LINEAR', 'COMPAND']; // a voice's word: linear, or mu-law (patch.law)
M.DAC_MODES = ['LADDER', 'CLEAN', '8-BIT'];   // the converter (song.machine.dac): CLEAN, none, or a model of one, 16 bits at 39 kHz or 8 at 32; a track may choose its own (track.dac, SONG for the song's)
M.MORPH_LOOPS = ['ONCE', 'LOOP', 'BACK AND FORTH']; // (an older song's 3, HOLD LAST, loads as LOOP)
// a TABLE operator's position: pos (X), posY, posZ, 0..127 each
M.MAX_TABLE_FRAMES = 64;       // a set: up to 64 frames, as a lattice dims [nx, ny, nz] (a 4x4x4 cube)
M.MAX_CARD_FRAMES = 512;       // a ROM card's cube (section 41): up to 8 x 8 x 8
const W_NOISE = 6, W_METAL = 7, W_TABLE = 8;
M.RATIOS = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16];
M.ALGOS = [ // mods[i]: operators modulating operator i; out: the ones you hear; ring: these multiply their modulators instead
  { name: 'STACK', mods: [[], [0], [1], [2]], out: [3] },
  { name: 'TWO INTO TWO', mods: [[], [], [0, 1], [2]], out: [3] },
  { name: 'TWO PAIRS', mods: [[], [0], [], [2]], out: [1, 3] },
  { name: 'THREE AND ONE', mods: [[], [0], [1], []], out: [2, 3] },
  { name: 'ONE TO THREE', mods: [[], [0], [0], [0]], out: [1, 2, 3] },
  { name: 'PAIR AND TWO', mods: [[], [0], [], []], out: [1, 2, 3] },
  { name: 'Y', mods: [[], [0], [], [1, 2]], out: [3] },
  { name: 'RING', mods: [[], [0], [], [2]], out: [1, 3], ring: [1, 3] },
  { name: 'FEEDBACK LOOP', mods: [[3], [0], [1], [2]], out: [3] }, // A reads D's last sample
  { name: 'THREE TO ONE', mods: [[], [], [], [0, 1, 2]], out: [3] },
  { name: 'CHAIN AND CARRIER', mods: [[], [0], [1], []], out: [2, 3] },
  { name: 'LAYER', mods: [[], [], [], []], out: [0, 1, 2, 3] },
];
M.ALGO_LAYER = 11;
M.LFO_SHAPES = ['SINE', 'TRIANGLE', 'SAW UP', 'SAW DOWN', 'SQUARE', 'PULSE', 'SAMPLE & HOLD', 'SMOOTH RANDOM', 'STEPS', 'BOUNCE', 'EXPO RISE', 'DRAWN', 'GLIDE S&H', 'CUBE'];
// what each shape does, in plain words (the shape picker's tips)
M.LFO_SHAPE_TIPS = ['A smooth swing up and down', 'Straight up, straight down', 'Rises, then drops back', 'Drops, then jumps back up', 'Up half the cycle, down half',
  'A short blip up each cycle', 'A new random level each cycle, held', 'Random levels, glided smoothly from one to the next', 'A fixed pattern of eight levels',
  'Bounces like a ball', 'Slow, then fast, then drops back', 'The steps you draw', 'Random steps that glide for GLIDE of each step, then hold', 'A wave cube\'s frames as the shape. SHAPE moves between them'];
// (docs/CUBE.md, the LFO cube) every LFO is a point in a cube: the closed-form shapes are the places of LFO SHAPES, in
// its frames' order (Model.h lfoPlace); the rest (S&H, SMOOTH RANDOM, DRAWN, GLIDE S&H) are generators, no place.
// M.lfoPlace(shape): its place 0..8, else -1; M.lfoPlacePos(i): that place's X, 0..127; M.LFO_PLACE_SHAPES[i]: its shape
M.LFO_PLACE_SHAPES = [0, 1, 2, 3, 4, 5, 8, 9, 10];
M.lfoPlace = shape => M.LFO_PLACE_SHAPES.indexOf(shape | 0);
M.lfoPlacePos = i => i * 127 / 8;
M.SYNCS = ['FREE', '4 BARS', '2 BARS', '1 BAR', '1/2', '1/4', '1/8', '1/16', '1/32', '1/4 T', '1/8 T', '1/16 T', '1/8 DOT']; // (a morph stage's sync)
const SYNC_BEATS = [0, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125, 2 / 3, 1 / 3, 1 / 6, 0.75];
// an LFO's divisions (section 31; patch.lfo[].div): short to long, then whole bars. An older song's lfo.sync (M.SYNCS) is
// read as the same division (M.lfoDivOfSync)
M.LFO_DIVS = ['FREE', '1/32', '1/16 T', '1/16', '1/16 DOT', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2 T', '1/2', '1/2 DOT',
  '1 BAR', '2 BARS', '3 BARS', '4 BARS', '8 BARS', '16 BARS', '32 BARS'];
const LFO_DIV_BEATS = [0, 0.125, 1 / 6, 0.25, 0.375, 1 / 3, 0.5, 0.75, 2 / 3, 1, 1.5, 4 / 3, 2, 3, 4, 8, 12, 16, 32, 64, 128];
M.LFO_POINTS_MAX = 16;
M.LFO_RATE_LOW = -64; // (a free LFO's lowest rate, as Model.h's: 0 is 50 s a cycle, this 55 minutes)
M.lfoDivOfSync = sync => [0, 17, 15, 14, 12, 9, 6, 3, 1, 8, 5, 2, 7][Math.max(0, Math.min(12, sync | 0))];
// the ISD-88's filters (sections 12 and 50; src/stellate88/FilterLib.h's FILTER_INFO, in its order, the numbering a
// patch's `filter` stores): [name, group (the picker's heading), slots, what SHAPE does ('' nothing), tip]
/** @type {[string, string, number, string, string][]} */
M.FILTER_LIB = [
  ['OFF', '', 0, '', 'No filter'],
  ['LOW 12', 'CLASSIC', 1, '', 'A gentle low-pass, 12 dB'],
  ['LOW 24', 'CLASSIC', 1, '', 'A steep low-pass, 24 dB'],
  ['BAND', 'CLASSIC', 1, '', 'Band-pass'],
  ['HIGH', 'CLASSIC', 1, '', 'High-pass'],
  ['NOTCH', 'CLASSIC', 1, '', 'Notch'],
  ['ACID 24', 'LADDERS', 6, '', 'A 24 dB ladder low-pass, acid style'],
  ['LOW 6', 'CLASSIC', 1, '', 'One pole, 6 dB, a soft tone control'],
  ['HIGH 24', 'CLASSIC', 3, '', 'A steep high-pass, 24 dB'],
  ['BAND 24', 'CLASSIC', 3, '', 'A narrow band-pass, 24 dB'],
  ['PEAK', 'CLASSIC', 1, 'GAIN', 'A bell at the cutoff. SHAPE boosts or cuts it'],
  ['TILT', 'CLASSIC', 1, 'TILT', 'Tilts the sound about the cutoff. SHAPE sets which way'],
  ['LADDER 24', 'LADDERS', 4, 'POLES', 'Transistor ladder, every stage saturating. SHAPE taps 24 to 6 dB'],
  ['DIODE 24', 'LADDERS', 3, 'THIN', 'Diode ladder, coupled stages that squelch. SHAPE thins the bass'],
  ['OTA 24', 'LADDERS', 3, 'BASS', 'Four OTA stages. SHAPE gives back the bass resonance takes'],
  ['POLE MIX', 'LADDERS', 3, 'MODE', 'Four poles mixed. SHAPE goes low 24, band, notch, high 24'],
  ['SVF MORPH', 'STATE VAR', 2, 'MORPH', 'State variable, 12 dB. SHAPE sweeps low, notch, high'],
  ['SVF 24', 'STATE VAR', 3, 'MORPH', 'Two state-variable stages, 24 dB. SHAPE sweeps low, band, high'],
  ['MULTI 12', 'STATE VAR', 1, 'MORPH', 'Two poles, diodes clipping hard. SHAPE sweeps low, band, high'],
  ['CLIP 12', 'STATE VAR', 2, 'CLIP', 'Two poles, the resonance clipped by diodes. SHAPE drives the clip'],
  ['DUAL 12', 'STATE VAR', 3, 'HIGH', 'A high-pass into a clipped low-pass. SHAPE sets the high-pass'],
  ['LPG', 'CHARACTER', 2, 'VCA', 'Low-pass gate: a vactrol that opens fast and closes slowly'],
  ['PHASER', 'CHARACTER', 3, 'STAGES', 'Allpass stages with feedback. SHAPE sets 2 to 12 stages'],
  ['SLOPE', 'CHARACTER', 3, 'SLOPE', 'A low-pass of any steepness. SHAPE sets 0 to 24 dB an octave'],
  ['VOWEL', 'VOCAL', 2, 'VOWEL', 'Three formants. SHAPE sings A E I O U, CUTOFF moves them'],
  ['THROAT', 'VOCAL', 3, 'VOWEL', 'Four formant peaks in a row. SHAPE sings U O I E A'],
  ['COMB +', 'COMB/RESON', 1, 'DAMP', 'A comb tuned to the cutoff. RESONANCE rings, SHAPE darkens'],
  ['COMB -', 'COMB/RESON', 1, 'DAMP', 'A negative comb, odd harmonics, tuned to the cutoff'],
  ['FLANGE', 'COMB/RESON', 1, 'MIX', 'A short delay mixed in. SHAPE sets how much, either way'],
  ['RESONATOR', 'COMB/RESON', 2, 'RATIOS', 'Four tuned resonators. SHAPE goes harmonic, odd, bar, bell, drum'],
  ['FOLD 24', 'EXPERIMENTAL', 6, 'FOLD', 'A ladder with a wavefolder in its feedback. SHAPE folds harder'],
  ['RING 24', 'EXPERIMENTAL', 3, 'RATIO', 'A ladder whose feedback is ring-modulated. SHAPE sets the ratio'],
  ['CHAOS', 'EXPERIMENTAL', 3, 'RATIO', 'Two filters moving each other. RESONANCE brings chaos'],
  ['FM CUT', 'EXPERIMENTAL', 1, 'DEPTH', 'The input moves the cutoff at audio rate. SHAPE sets how far'],
  ['CRUSH 24', 'EXPERIMENTAL', 3, 'CRUSH', 'A ladder with its states bit-crushed. SHAPE takes bits away'],
  // the chips' own (section 68, appended)
  ['CHIP 12', 'CHIPS', 2, 'MODE', 'An 8-bit chip\'s filter: stepped cutoff, odd resonance, grit. SHAPE is the mode'],
  ['LED 12', 'CHIPS', 1, 'LED', 'A 16-bit computer\'s fixed output filter. SHAPE turns its LED stage on'],
  // the library's (section 71, appended)
  ['BUTTER', 'STEEP', 4, 'POLES', 'A clean, flat low-pass. SHAPE sets 2 to 8 poles'],
  ['RIPPLE', 'STEEP', 3, 'RIPPLE', 'Six poles, steeper, trading a ripple in the pass band. SHAPE sets how much'],
  ['ELLIPTIC', 'STEEP', 4, 'STOP', 'Six poles and three notches: the steepest edge. SHAPE sets how deep the stop'],
  ['SCREAM 12', 'CHARACTER', 2, 'SCREAM', 'Two poles, diodes in the feedback that scream. SHAPE drives them']];
M.FILTERS = M.FILTER_LIB.map(f => f[0]);
M.TMODES = ['POLY', 'MONO', '', 'DRUMS', 'AUDIO']; // by track.mode (2 is not used; 4: clips, section 44)
M.LEGACY_TRACKS = 16;
M.MAX_TRACKS = 32; // a song has 1..32 tracks (lifted ceiling; existing 16-track songs remain 100% compatible)

M.MAX_BUSES = 16; // (src/stellate88/Model.h numBuses; docs/machine/mixer.md)
M.FREE_KINDS = ['MIDI', 'AUDIO'];
M.FREE_TIME_BASES = ['SECONDS', 'BEATS', 'SMPTE'];
M.AUTO_MODES = ['READ', 'TOUCH', 'LATCH', 'WRITE'];
M.FADE_CURVES = ['LINEAR', 'EQUAL', 'SCURVE', 'EXP'];
M.SMPTE_RATES = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60];
// the budget (section 22; src/stellate88/Model.h): slots a sounding operator takes from the ISD-88's shared pool, by kind
// (per unison voice, per singer), the pool, and the sample memory.
M.OP_COST = { OFF: 0, OSC: 1, FM: 1, TABLE: 3, PD: 1, PLUCK: 2, SAMPLE: 2, VOICE: 6, DRUM: 6, MANGLE: 0, PHYS: 4, ADD: 6, SPECTRA: 12, VECTOR: 4, SPLICE: 3, SHAPER: 2, FORMANT: 6, CHAOS: 2, FM6: 4, FM4: 3, PIANO: 6, WIND: 3, BRASS: 3, BUILT: 8, GUITAR: 4, STRUCK: 4, NET: 8, WILD: 6, HAND: 6 }; // (MANGLE: version 3's, as the engine keeps it; no kind now)
// the synthesis kinds past DRUM (roadmap 1c, spec 57): the engine's table (src/stellate88/Kinds.cpp), held equal to it line
// for line by tests/s88kinds.cpp (build/s88kinds --js prints these lines). A kind's `wave` is its model; a field is
// [the operator's key, its label, its tip, the models that have it (bit m: model m; 0: all)]; uni: the models that take
// unison (bit m; spec 57.2). The screens build a kind's editor from this table (M.kindFields: the fields of the model the
// operator is on)
M.KINDS = {
  PHYS: { get tip() { return window.S88L10n?.t('model-kind-phys-tip') ?? ''; }, cost: 4, models: ['REED', 'JET', 'BOWED', 'BELL', 'BAR', 'MALLET', 'DISC', 'TUBE', 'SCANNED', 'VIOLIN', 'VIOLA', 'CELLO', 'ARCO BASS', 'ACCORDION', 'HARMONICA', 'REED ORGAN', 'CONGA', 'BONGO', 'DAYAN', 'BAYAN', 'DJEMBE', 'FRAME DRUM', 'SHAKER', 'TAMBOURINE', 'MATERIAL', 'TIMPANI', 'DARBUKA', 'CAJON', 'CLAVES', 'WOODBLOCK', 'COWBELL', 'TRIANGLE', 'MELODICA', 'TONEWHEEL', 'PIPE ORGAN', 'VIOLINS', 'VIOLAS', 'CELLOS', 'BASSES', 'PIZZ VIOLINS', 'PIZZ VIOLAS', 'PIZZ CELLOS', 'PIZZ BASSES', 'AGOGO', 'TAIKO', 'TOM', 'VIOL', 'SARANGI', 'JINGHU', 'ERHU', 'SHO', 'KHAEN'], uni: 0, fields: [['pos', 'DRAWBARS', 'The drawbars: ballad, jazz, shout, gospel, all out', 8589934592], ['posY', 'PERC', 'Percussion as a note is struck', 8589934592], ['posZ', 'ROTARY', 'The speaker: braked, slow, fast', 8589934592], ['damp', 'CLICK', 'The contacts of the keys, clean to dirty', 8589934592], ['snap', 'DRIVE', 'How hard the valves are pushed', 8589934592], ['cons', 'HARMONIC', 'Percussion: the third short, long, the second long, short', 8589934592], ['breath', 'SCANNER', 'Vibrato, then chorus', 8589934592], ['pos', 'STOPS', 'From one soft flute through the principals to the full organ', 17179869184], ['posY', 'WIND', 'The pressure in the chest', 17179869184], ['posZ', 'SHAKE', 'The tremulant: the wind shaken', 17179869184], ['damp', 'VOICING', 'The mouths cut low and dull to high and bright', 17179869184], ['cons', 'CHIP', 'The air at the mouth as a pipe speaks', 17179869184], ['breath', 'AIR', 'The wind heard in the tone', 17179869184], ['snap', 'TEMPER', 'Each pipe a hair out of tune', 17179869184], ['pos', 'PRESSURE', 'Air pressure on the tongues', 3377704015552512], ['posY', 'GAP', 'Tongue clearance and bend', 3377704015552512], ['posZ', 'BANK', 'Air direction between the two banks', 4295024640], ['posZ', 'PIPE', 'How near the bamboo is tuned to its reed: thin at 0, round and loud in full', 3377699720527872], ['pos', 'STRIKE', 'Contact hardness and force', 61576929280000], ['posY', 'PLACE', 'From the rim to the center', 17593465241600], ['posZ', 'PRESS', 'Hand tension on the skin', 61576916697088], ['snap', 'ROLL', 'Repeated strokes on a held note', 61576916697088], ['snap', 'SHAKE', 'Keep collisions going on a held note', 12582912], ['posZ', 'SPEED', 'Bow direction and speed, still in the middle', 1055531162672640], ['dens', 'BODY', 'The wood: none, the instrument itself in the middle, then more than it has', 1064292895956480], ['breath', 'OPEN', 'The open strings ringing with what is played', 1064292895956480], ['posZ', 'PLAYERS', 'How many play the note: one to eight. PIZZ: to four', 8761733283840], ['detune', 'APART', 'How far the players are from one another in time and tuning', 8761733283840], ['cons', 'SCORE', 'Over 50: every key. Under 50: only the keys this section takes when the four share the keyboard', 8761733283840], ['pos', 'BOW', 'How hard the bows press', 515396075520], ['posY', 'PLACE', 'Where the bows sit, from the bridge up the string', 515396075520], ['damp', 'VIBRATO', 'How far the fingers rock', 515396075520], ['snap', 'TREMOLO', 'Up to 50: one long bow. Over 50: the bows turn, slow to fast', 515396075520], ['pos', 'FINGER', 'The flesh of the finger to its tip', 8246337208320], ['posY', 'PLACE', 'Where the string is plucked, the end to the middle', 8246337208320], ['damp', 'DAMP', 'How quickly the strings die away', 8246337208320], ['pos', 'BREATH', 'How hard it is blown', 3], ['pos', 'BOW', 'How hard the bow presses', 1055531162672644], ['pos', 'HARD', 'The mallet, soft felt to hard wood', 504], ['posY', 'REED', 'The reed, soft to stiff. JET: the lip, far to near', 3], ['posY', 'PLACE', 'Where the bow sits, from the bridge up the string', 1055531162672644], ['posY', 'PLACE', 'Where it is struck, the edge to the middle', 504], ['posZ', 'SPEED', 'How fast the string moves under the scan', 256], ['damp', 'DAMP', 'How quickly it dies away', 61572701487103], ['snap', 'NOISE', 'Breath in the tone', 3]] },
  ADD: { get tip() { return window.S88L10n?.t('model-kind-add-tip') ?? ''; }, cost: 6, models: ['DRAWN', 'RESYNTH'], uni: 0, fields: [['partials', 'PARTIALS', 'The sixteen partials, drawn', 0], ['pos', 'TILT', 'Partial envelopes: left the highs swell late, right they die first', 0], ['posY', 'STRETCH', 'The partials pulled apart, as a stiff string or a bell has them', 0], ['posZ', 'MORPH', 'From the drawn partials to the ones found in the sample', 2], ['sample', 'SAMPLE', 'The sample analysed into partials', 2], ['dens', 'SPEED', 'How fast it moves through the sample. 0 holds one moment', 2]] },
  SPECTRA: { get tip() { return window.S88L10n?.t('model-kind-spectra-tip') ?? ''; }, cost: 12, models: ['STRETCH', 'FREEZE', 'SMEAR', 'GRAINS', 'HOLD', 'CROSS', 'PARTICLES', 'WAVE PARTICLES'], uni: 0, fields: [['sample', 'SAMPLE', 'The sample the vocoder reads', 127], ['table', 'SET', 'The waves the grains are cut from, or the tone CROSS shapes', 160], ['pos', 'PLACE', 'Where in the sample. Move it to scrub', 111], ['pos', 'HOLD AT', 'How far into the sample it plays before it is held', 16], ['pos', 'SHAPE', 'Which wave of the set the grains are cut from', 128], ['posY', 'SPEED', 'Time through the sample, pitch apart: 0 still, the middle as recorded', 37], ['posY', 'DRIFT', 'How far the held moment wanders through the sample', 16], ['posZ', 'BLUR', 'Each band slow to change: the sound smeared in time', 55], ['posY', 'SIZE', 'How long each grain is, 5 ms to 400 ms', 8], ['dens', 'DENSITY', 'Grains begun a second, 2 to 200', 8], ['posZ', 'SPRAY', 'The place and start of each grain, thrown by chance', 8], ['detune', 'SPRD', 'The pitch of each grain, thrown up to this many cents', 8], ['posY', 'SIZE', 'How long each grain is, 1 ms to 400 ms', 192], ['dens', 'RATE', 'How often grains come: one a second, up to the pitch of the key', 192], ['posZ', 'SCATTER', 'When they come: 0 evenly, 100 by chance', 192], ['detune', 'SPRD', 'The pitch of each grain, thrown: up to an octave', 192], ['pw', 'WINDOW', 'The shape of each grain: square, smooth, or struck', 200], ['snap', 'WIDTH', 'Each grain its own place, left to right', 192], ['breath', 'VARY', 'Each grain its own place in the source, length, window and loudness', 192], ['pw', 'WAVE', 'Which wave of the set is the tone', 32], ['dens', 'DETAIL', 'How finely the shape of the sample is followed', 32], ['cons', 'AMOUNT', 'From the tone as it is to the shape of the sample on it', 32]] },
  VECTOR: { get tip() { return window.S88L10n?.t('model-kind-vector-tip') ?? ''; }, cost: 4, models: ['JOYSTICK', 'SEQUENCE', 'SHUFFLE'], uni: 6, fields: [['table', 'SET', 'The wave cube: its frames are the sources', 0], ['pos', 'X', 'The joystick, left to right', 1], ['posY', 'Y', 'The joystick, down to up', 1], ['detune', 'SPRD', 'The four sources tuned apart', 1], ['dens', 'STEP', 'How long each wave lasts, by the tempo: short to long', 6], ['damp', 'BLEND', 'Steps cut hard, or each wave blending into the next', 6]] },
  SPLICE: { get tip() { return window.S88L10n?.t('model-kind-splice-tip') ?? ''; }, cost: 3, models: ['SAW', 'SQUARE', 'PULSE', 'TRIANGLE', 'SINE'], uni: 31, fields: [['sample', 'ATTACK', 'The sampled attack', 0], ['pos', 'JOIN', 'How long the attack plays before the sustain takes over', 0], ['posY', 'TONE', 'How bright the sustain is', 0], ['snap', 'MIX', 'How loud the attack is against the sustain', 0], ['pw', 'PW', 'Pulse width', 4], ['start', 'START', 'Where in the sample the attack starts', 0]] },
  SHAPER: { get tip() { return window.S88L10n?.t('model-kind-shaper-tip') ?? ''; }, cost: 2, models: ['HARMONIC', 'CURVE', 'COMPLEX'], uni: 7, fields: [['partials', 'CURVE', 'HARMONIC: a bar a harmonic. CURVE: the transfer curve, drawn', 3], ['pos', 'DRIVE', 'How far the sine is pushed into the curve', 3], ['pos', 'FOLD', 'How far the wave is folded back on itself', 4], ['posY', 'ENV', 'The envelope pushes it further: brighter when louder', 0], ['posZ', 'BIAS', 'Pushed off centre: the even harmonics', 3], ['posZ', 'SYMMETRY', 'The folds pushed off centre: the even harmonics', 4], ['dens', 'FM', 'How hard the modulation oscillator bends the wave', 4], ['damp', 'RATIO', 'The modulation oscillator against the note, a quarter to eight times', 4], ['pw', 'TIMBRE', 'The wave before the folder: sine, then triangle, then square', 4]] },
  FORMANT: { get tip() { return window.S88L10n?.t('model-kind-formant-tip') ?? ''; }, cost: 6, models: ['FOF', 'VOSIM', 'LPC', 'LPC SAMPLE', 'CHOIR'], uni: 3, fields: [['pos', 'VOWEL', 'The vowel, A E I O U', 21], ['pos', 'FORMANT', 'The formant, low to high', 2], ['pos', 'PLACE', 'Where in the sample. Move it to scrub', 8], ['posY', 'SIZE', 'The throat, big to small', 21], ['posY', 'PULSES', 'Pulses a period, 1 to 8', 2], ['posY', 'SPEED', 'How fast it moves through the sample. 0 holds one moment', 8], ['posZ', 'EDGE', 'Soft to buzzy', 3], ['posZ', 'BREATH', 'From a buzz to a whisper', 12], ['posZ', 'SPREAD', 'How far apart the singers are, in pitch and in time', 16], ['cons', 'SINGERS', 'How many sing, one to eight', 16], ['snap', 'VIBRATO', 'How deep the vibrato of each singer is', 16], ['damp', 'SOFT', 'From a bright voice to a gentle one', 16], ['breath', 'BREATH', 'Air in the voices', 16], ['sample', 'SAMPLE', 'The speech the predictor follows', 8]] },
  CHAOS: { get tip() { return window.S88L10n?.t('model-kind-chaos-tip') ?? ''; }, cost: 2, models: ['BUTTERFLY', 'SPIRAL', 'LOGISTIC', 'BOOMERANG'], uni: 0, fields: [['pos', 'CHAOS', 'From a steady orbit to chaos', 0], ['posY', 'SMOOTH', 'The steps of the map glided', 12]] },
  FM6: { get tip() { return window.S88L10n?.t('model-kind-fm6-tip') ?? ''; }, cost: 4, models: ['CLEAN', 'VINTAGE'], uni: 0, fields: [['fm', 'VOICE', 'The six operators: algorithm, envelopes, ratios, levels', 0], ['pos', 'BRIGHT', 'The modulators louder or softer: brighter or darker', 0], ['posY', 'TIME', 'Every envelope slower or faster', 0]] },
  FM4: { get tip() { return window.S88L10n?.t('model-kind-fm4-tip') ?? ''; }, cost: 3, models: ['CLEAN', 'VINTAGE'], uni: 0, fields: [['fm', 'VOICE', 'The four operators: waves, envelopes, ratios, levels', 0], ['pos', 'BRIGHT', 'The modulators louder or softer: brighter or darker', 0], ['posY', 'TIME', 'Every envelope slower or faster', 0]] },
  PIANO: { get tip() { return window.S88L10n?.t('model-kind-piano-tip') ?? ''; }, cost: 6, models: ['GRAND 3'], uni: 0, fields: [['pos', 'HAMMER', 'The felt, soft to hard. Harder is brighter', 0], ['posY', 'STRIKE', 'Where the hammer meets the string, near the end or further in', 0], ['posZ', 'STIFF', 'How stiff the strings are: their partials pulled sharp', 0], ['detune', 'DETUNE', 'The strings of a key tuned apart. 12 is as the grand was tuned', 0], ['damp', 'DECAY', 'How long the strings ring', 0], ['snap', 'BODY', 'The ring of the soundboard and the knock of the case', 0], ['sub', 'LID', 'The lid, open at 0, shut at 100', 0]] },
  WIND: { get tip() { return window.S88L10n?.t('model-kind-wind-tip') ?? ''; }, cost: 3, models: ['SOPRANO', 'ALTO', 'TENOR', 'BARITONE', 'OBOE', 'ENGLISH HORN', 'BASSOON', 'CONTRABASSOON', 'CLARINET', 'BASS CLARINET', 'FLUTE', 'PICCOLO', 'RECORDER', 'PAN PIPES', 'SHAKUHACHI', 'OCARINA', 'BAGPIPE', 'SHEHNAI', 'DRONES', 'BOTTLE', 'WHISTLE', 'NEY', 'KAVAL', 'QUENA', 'TIN WHISTLE', 'UILLEANN'], uni: 0, fields: [['pos', 'BREATH', 'How hard it is blown. Too little and only air comes', 0], ['posY', 'LIP', 'The embouchure: loose and dark to tight and thin, then bitten shut', 33752063], ['posY', 'LIP', 'Where the jet aims: on the edge, hollow, to off it, full', 33094656], ['damp', 'REED', 'The reed, soft to hard', 34014207], ['damp', 'JET', 'How far the air travels to the edge: near and bright to far and dark', 33094656], ['cons', 'TONGUE', 'How each note starts, breath alone to a hard tongue', 66846719], ['breath', 'NOISE', 'Air in the tone', 0], ['snap', 'GROWL', 'The player hums into the horn', 33752063], ['snap', 'FLUTTER', 'The tongue rolls', 33094656], ['posZ', 'THROAT', 'The vocal tract: open, or tuned to the note for altissimo', 33752063], ['posZ', 'PULSE', 'Vibrato of the breath', 33094656]] },
  BRASS: { get tip() { return window.S88L10n?.t('model-kind-brass-tip') ?? ''; }, cost: 3, models: ['TRUMPET', 'FLUGEL', 'TROMBONE', 'HORN', 'TUBA', 'CORNETT'], uni: 0, fields: [['pos', 'BREATH', 'How hard it is blown. Too little and the lips only buzz', 0], ['posY', 'LIP', 'Lip tension: on the note at the middle, a slot down or up at the ends', 0], ['posZ', 'VALVE', 'Valves part way down: a choked, nasal tone', 59], ['posZ', 'SLIDE', 'How the slide moves between notes: quick, or a smear', 4], ['damp', 'BRASS', 'How readily it blares when loud: none at 0, as built at the middle', 0], ['snap', 'MUTE', 'Open, then straight, cup and harmon mutes, then a plunger that opens with each note', 23], ['snap', 'HAND', 'The hand in the bell: out, in, then stopped', 8], ['cons', 'TONGUE', 'How each note starts, breath alone to a hard tongue', 0], ['breath', 'FLUTTER', 'The tongue rolls: a flutter in the tone', 0], ['sub', 'PLAYERS', 'One player, then two, three and four on the same line', 0]] },
  BUILT: { get tip() { return window.S88L10n?.t('model-kind-built-tip') ?? ''; }, cost: 8, models: ['STRUCK', 'PLUCKED', 'CLAVI', 'BOWED BAR', 'REED PIPE', 'FLUTEPIANO', 'HAMMER VOX', 'TROMBORGAN', 'SAXOFLUTE', 'KETTLE', 'PICKUP', 'SLAP TUBE', 'BOWED PLATE', 'WIND HARP', 'PREPARED'], uni: 0, fields: [['pos', 'HAMMER', 'The felt, soft to hard. Harder is brighter', 1], ['pos', 'QUILL', 'The plectrum, soft leather to hard quill', 2], ['pos', 'TANGENT', 'How hard the tangent is, soft leather to brass', 4], ['pos', 'BOW', 'How hard the bow presses', 4104], ['pos', 'BITE', 'The lip on the reed: open and loud to pinched and thin', 16], ['pos', 'AIR', 'How far the jet travels before it meets the edge', 32], ['pos', 'VOWEL', 'The vowel the string sings through: A, I, U, E, then O', 64], ['pos', 'LIP', 'Lip tension: loose and dark to tight and bright', 128], ['pos', 'REED', 'The reed, soft to stiff', 256], ['pos', 'MALLET', 'The mallet, soft felt to hard wood', 512], ['pos', 'HAMMER', 'The hammer, soft to hard', 1024], ['pos', 'SLAP', 'How fast the paddle comes down', 2048], ['pos', 'WIND', 'How strong the wind is', 8192], ['pos', 'HAMMER', 'How fast the hammer flies', 16384], ['posY', 'STRIKE', 'Where the hammer meets the strings, near the end or further in', 1], ['posY', 'PLACE', 'Where it is plucked, near the bridge or toward the middle', 2], ['posY', 'PRESS', 'How far the key presses the tangent into the string', 4], ['posY', 'SPEED', 'How fast the bow moves', 4104], ['posY', 'REED', 'The reed, soft to stiff', 16], ['posY', 'RING', 'How long the strings ring on after the breath', 32], ['posY', 'HAMMER', 'The hammer, soft to hard', 64], ['posY', 'BUZZ', 'How hard the lips close: smooth to brassy', 128], ['posY', 'JET', 'How hard the jet drives the bore beside the reed', 256], ['posY', 'STRIKE', 'Where the mallet meets the head, the middle or near the rim', 512], ['posY', 'PLACE', 'Where it is struck, near the bridge or toward the middle', 1024], ['posY', 'FOAM', 'The paddle, soft foam to hard: how long it stays on the pipe', 2048], ['posY', 'SPREAD', 'How many partials of the string the wind stirs', 8192], ['posY', 'SCREW', 'How heavy the screw is: further from a piano, nearer a bell', 16384], ['posZ', 'DETUNE', 'The three strings of a key tuned apart', 1], ['posZ', 'DECAY', 'How long the string rings', 66], ['posZ', 'DAMP', 'The yarn on the strings: how quickly a note dies', 4], ['posZ', 'PLACE', 'Where the bow meets the bar, the end or further in', 8], ['posZ', 'MOUTH', 'The mouth of the player, small to large', 16], ['posZ', 'EDGE', 'Where the jet meets the edge: breathy to hollow', 32], ['posZ', 'BITE', 'The lip on the reed: open and loud to pinched and thin', 256], ['posZ', 'KETTLE', 'The air in the kettle, a little to a lot', 512], ['posZ', 'STIFF', 'How stiff the string is: its partials pulled sharp', 1024], ['posZ', 'WIDTH', 'How wide the pipe is. A wide one is mellower', 2048], ['posZ', 'GRAIN', 'How rough the hair is', 4096], ['posZ', 'GUST', 'How far the wind rises and falls', 8192], ['posZ', 'NUT', 'How loose the nut is, tight to barely touching', 16384], ['damp', 'DECAY', 'How long the strings ring', 16385], ['damp', 'BRIGHT', 'How much of the top the bridge lets through', 6], ['damp', 'RING', 'How long the bar rings after the bow lifts', 8], ['damp', 'BORE', 'The bore, narrow and reedy to wide and dark', 16], ['damp', 'GLIDE', 'How fast the tract moves between vowels', 64], ['damp', 'EDGE', 'How far the jet travels before it meets the edge', 256], ['damp', 'DECAY', 'How long the head rings', 512], ['damp', 'DECAY', 'How long the string rings', 1024], ['damp', 'WALLS', 'What the pipe is made of, cardboard to glass', 2048], ['damp', 'RING', 'How long the plate rings after the bow lifts', 4096], ['damp', 'HISS', 'The breath of the wind itself through the string', 8192], ['snap', 'BRIDGE', 'How much the bridge gives: the strings pass their ring between them', 1], ['snap', 'ROOM', 'How much of the room is heard', 30720]] },
  GUITAR: { get tip() { return window.S88L10n?.t('model-kind-guitar-tip') ?? ''; }, cost: 4, models: ['NYLON', 'STEEL', 'ELECTRIC', 'BASS', 'PICKED BASS', 'UPRIGHT', 'HARP', 'UKULELE', 'BANJO', 'SITAR', 'MANDOLIN', 'OUD', 'KOTO', 'DULCIMER', 'MUTED', 'HARMONICS', 'FRETLESS', 'SLAP', 'POP', 'SHAMISEN', 'PIPA', 'BIWA', 'GUQIN', 'GUZHENG', 'QANUN', 'BOUZOUKI', 'TRES', 'CAVAQUINHO', 'CHARANGO', 'SAZ', 'THEORBO', 'CELLO', 'RESONATOR', 'PEDAL STEEL', 'TUMBI'], uni: 0, fields: [['pos', 'PICK', 'What plucks: flesh, a nail, then a hard pick', 0], ['posY', 'PLUCK', 'Where it is plucked: near the bridge, or over the neck', 0], ['posZ', 'NECK', 'Where the hand plays: first position, or up the neck', 16080949183], ['damp', 'DECAY', 'How long the strings ring. Low is muted', 0], ['snap', 'BODY', 'How much the body rings, knocks and takes from the strings', 25769328611], ['snap', 'PICKUP', 'Where the pickup sits: by the bridge, thin, to the neck, full', 8590409756], ['cons', 'SYMPATHY', 'The other open strings ringing along', 0]] },
  STRUCK: { get tip() { return window.S88L10n?.t('model-kind-struck-tip') ?? ''; }, cost: 4, models: ['TINE', 'REED', 'PLUCKED REED', 'CLAV', 'HARPSICHORD', 'STAGE GRAND', 'MARIMBA', 'VIBES', 'XYLOPHONE', 'GLOCK', 'CELESTA', 'CROTALES', 'CHIMES', 'MUSIC BOX', 'KALIMBA', 'STEEL PAN', 'UPRIGHT', 'GRAND'], uni: 0, fields: [['pos', 'HAMMER', 'What strikes: soft to hard. The middle is as it was measured', 196655], ['pos', 'PLECTRUM', 'The quill, soft to hard', 16], ['pos', 'MALLET', 'What strikes: soft yarn to hard plastic', 65472], ['posY', 'PLACE', 'Where it is struck or plucked', 0], ['posZ', 'PICKUP', 'The pickup: level with the tine or reed, mellow; to one side, barking', 7], ['posZ', 'STIFF', 'How stiff the strings are: their partials pulled sharp', 196664], ['posZ', 'TUBE', 'The resonators under the bars, shut to open', 1472], ['damp', 'DECAY', 'How long it rings. 50 as measured', 0], ['snap', 'NOISE', 'The knock of the blow and the thump of the frame', 262137], ['cons', 'MOTOR', 'The fans in the resonators: still at 0, then slow to fast', 128], ['cons', 'TREMOLO', 'The tremolo built into the piano, off at 0, then deeper', 3], ['cons', '4 FOOT', 'A second choir of strings an octave up', 16], ['cons', 'OUT OF TUNE', 'How far the strings of a key have slipped apart. Low: a tuned piano', 196608], ['cons', 'PICKUPS', 'Under the strings at 0, over them from 25, both from 50, one against the other from 75', 8], ['sub', 'ROCKERS', 'The four tone switches. All down at 0, then fewer, warm ones first, and none at 100: silence', 8], ['breath', 'MUTE', 'The slider at the end: free at 0, then shorter, then a dry knock', 8], ['dens', 'TIP', 'The rubber under the key. Low: new and hard. 50 as measured. High: soft, and it sticks', 8]] },
  NET: { get tip() { return window.S88L10n?.t('model-kind-net-tip') ?? ''; }, cost: 8, models: ['BOWED STRING', 'REED CELLO', 'CROWD PIANO', 'GROWING DRUM', 'DOUBLE VOICE', 'GONG LION', 'EIGHT CORNERS', 'PLAIN', 'CELLO IN WOOD'], uni: 0, fields: [['pos', 'X', 'The first knob, wherever the cables of the patch take it', 0], ['posY', 'Y', 'The second knob', 0], ['posZ', 'Z', 'The third knob', 383]] },
  WILD: { get tip() { return window.S88L10n?.t('model-kind-wild-tip') ?? ''; }, cost: 6, models: ['SHOUT', 'CROWD', 'ANSWER', 'SYRINX', 'GEARS', 'PRESS', 'STEAM', 'BRAKE', 'SWARM', 'SCRAPE', 'ICE', 'WHISTLER', 'BODY', 'SEA', 'HELICOPTER', 'SHOT', 'CLAPS', 'TELEPHONE', 'FRET', 'BREATH', 'SWELL', 'TUTTI'], uni: 0, fields: [['pos', 'EFFORT', 'From a murmur to a yell: brighter, tighter, the jaw wider', 7], ['posY', 'SIZE', 'The throat: a giant, a man, a woman, a child', 7], ['posZ', 'ROUGH', 'The folds overblown: cycles in pairs, then fours, then none alike', 7], ['cons', 'WORD', 'AH YEAH HEY GO HO WOO OI YO HUH NO WHOA UP', 5], ['cons', 'WORD', 'Anything at 0, then AH YEAH HEY GO HO WOO OI YO HUH NO WHOA UP', 2], ['dens', 'PEOPLE', 'One person, up to twelve', 1], ['dens', 'PEOPLE', 'Three people, ten, then thousands behind them', 2], ['dens', 'EARS', 'How little of their own note they need to hear', 4], ['detune', 'APART', 'How far from each other in pitch and time', 5], ['snap', 'TOGETHER', 'Each when they like, or all on the beat', 2], ['damp', 'FAR', 'How far away they are', 3], ['damp', 'HOLD', 'How long they shout after the note has gone', 4], ['breath', 'AGE', 'Young and clear to old and shaking', 7], ['sub', 'TAPE', 'The throat and the word sped up with the key, as a sampler did', 1], ['pos', 'PRESSURE', 'The breath: short syllables, longer, then no gap between them', 8], ['posY', 'SHAPE', 'Each syllable: dips, rises, arches, falls, dips', 8], ['posZ', 'SWEEP', 'How far each syllable moves in pitch', 8], ['dens', 'SPEED', 'Syllables a second, 1.5 to 45', 8], ['cons', 'PHRASE', 'HOLD, TRILL, SPEEDING UP, TWO NOTES, WARBLE, BUZZ, FLOURISH, THREES', 8], ['sub', 'SECOND', 'The other half of the throat sings too: close, to a twelfth above', 8], ['snap', 'TONE', 'A pure whistle to a harsh string of pulses', 8], ['damp', 'SIZE', 'The windpipe: a wren to a crane', 8], ['breath', 'BREATH', 'Air in the tone', 8], ['pos', 'LOAD', 'How hard it works', 112], ['posY', 'SIZE', 'The casing or the chimney, small to large', 80], ['posY', 'METAL', 'What it strikes: a tuned rail, a bar, a plate', 32], ['posZ', 'WEAR', 'Good as new to nearly broken', 48], ['posZ', 'WHISTLE', 'The whistle, on the key', 64], ['dens', 'SPEED', 'Turns or strokes a beat: 1/4 1/2 1 1.5 2 3 4 6 8 12 16 24 32', 240], ['snap', 'BEARING', 'A flaw in the bearing, tapped as each ball passes', 16], ['cons', 'BELT', 'The belt: its hum, and the slap of its join', 16], ['cons', 'CHORD', 'The other two bells of the whistle', 64], ['damp', 'RING', 'How long the metal rings', 48], ['sub', 'SPIN UP', 'How long it takes to get to speed, and to stop', 16], ['breath', 'AIR', 'Valves and leaks', 96], ['pos', 'PRESS', 'How hard the shoe is pressed', 128], ['posY', 'MODE', 'Which note of the disc sings', 128], ['posZ', 'WARP', 'The disc out of true: in and out once a turn', 128], ['snap', 'GRIT', 'The rub under the squeal', 128], ['cons', 'GROAN', 'The shoe sticks and lets go', 128], ['sub', 'STOP', 'How soon the brake wins. The squeal grows as it slows', 128], ['pos', 'STIR', 'How restless they are', 256], ['posY', 'WIDE', 'How large the swarm is, and how near you stand', 256], ['posZ', 'WING', 'A soft hum to a hard buzz', 256], ['dens', 'COUNT', 'One to sixteen', 256], ['detune', 'APART', 'How unlike their notes are', 256], ['snap', 'TOGETHER', 'They listen, and fall into step', 256], ['cons', 'CHIRP', 'Flying at 0, then chirping, faster', 256], ['pos', 'PRESS', 'How hard the point is pressed', 512], ['posY', 'STUFF', 'Wood to steel', 512], ['posZ', 'ROUGH', 'Even ridges, on the key, to broken stone', 512], ['dens', 'SPEED', 'The hand. At the middle the ridges pass at the key', 512], ['snap', 'ROLL', 'A point that slides, or a ball that rolls', 512], ['damp', 'RING', 'How long it rings', 512], ['pos', 'BLOW', 'How hard the crack', 3072], ['posY', 'FAR', 'How far it has come: a click, a chirp, a long fall', 3072], ['posZ', 'HOPS', 'How many times it comes back', 3072], ['damp', 'RING', 'How long the ice holds its note', 1024], ['damp', 'LAST', 'How well each hop survives', 2048], ['breath', 'AIR', 'The hiss with it', 3072], ['pos', 'STRIKE', 'What strikes, soft to hard; or how much of what feeds it gets in', 4096], ['posY', 'SHAPE', 'A string, a bar, a drumhead, a plate, a bell', 4096], ['posZ', 'SIZE', 'Small to large. The middle is the key', 4096], ['cons', 'STUFF', 'Rubber, wood, metal, glass', 4096], ['damp', 'RING', 'How long it rings', 4096], ['snap', 'MELT', 'The shape goes on to a bell while it rings, sooner', 4096], ['pos', 'SWELL', 'From ripples to breakers', 8192], ['posY', 'SHORE', 'Flat sand to steep stones that knock', 8192], ['dens', 'OFTEN', 'A wave every eleven seconds, to one every two or three', 8192], ['damp', 'DRAG', 'The water running back, and the stones with it', 8192], ['breath', 'WIND', 'The wind over it', 8192], ['sub', 'GULLS', 'A gull, now and then', 8192], ['pos', 'SLAP', 'How hard each blade cuts the air the last one stirred', 16384], ['posZ', 'FLY', 'Hovering at 0, then round you, wider', 16384], ['dens', 'ENGINE', 'Pistons to a turbine that whines', 16384], ['snap', 'BLADES', 'Two, three, four, five', 16384], ['cons', 'TAIL', 'The small rotor at the back, on the key', 16384], ['breath', 'WASH', 'The air it throws down', 16384], ['sub', 'SPIN UP', 'How long it takes to get to speed, and to stop', 16384], ['pos', 'POWER', 'How large the charge', 32768], ['posY', 'PLACE', 'An open range, a room, a street, a valley', 32768], ['dens', 'AGAIN', 'One shot at 0, then so many a beat while the key is held', 32768], ['snap', 'CRACK', 'The bullet breaks the sound barrier, and is heard first', 32768], ['cons', 'GLANCE', 'How often the bullet strikes a stone and goes off whining', 32768], ['damp', 'ECHO', 'How much the place answers', 32768], ['sub', 'CASE', 'The empty case lands', 32768], ['posY', 'FAR', 'How far away it is', 16384], ['posZ', 'FAR', 'How far away it is', 40960], ['pos', 'KEEN', 'Polite to delighted: how fast, and how soon they all join in', 65536], ['posY', 'SOFT', 'Bare hands to gloves', 65536], ['dens', 'PEOPLE', 'One person to twelve hundred. Lower keys have more', 65536], ['snap', 'TOGETHER', 'Each at their own pace, or all on the beat', 65536], ['damp', 'HALL', 'The room they are in', 65536], ['sub', 'WHISTLES', 'Someone whistles through their fingers', 65536], ['cons', 'WHOOPS', 'Someone calls out, now and then', 65536], ['pos', 'HARD', 'How hard the clapper is thrown', 131072], ['posY', 'APART', 'The second bell over the first: nearly the same, to an octave', 131072], ['posZ', 'LOOSE', 'The receiver rattles on its hook', 131072], ['dens', 'SPEED', 'The current that drives it, 14 to 32 a second', 131072], ['cons', 'PATTERN', 'Without a stop, American, British, French, Japanese, each half beat, each beat', 131072], ['damp', 'RING', 'How long the bells ring', 131072], ['snap', 'BOX', 'The wood or the plastic round it', 131072], ['pos', 'SPEED', 'A slow hand to a quick one', 262144], ['posY', 'REACH', 'How far along the neck it goes', 262144], ['posZ', 'WOUND', 'New strings, bright, to old ones, dull. Right is new', 262144], ['dens', 'AGAIN', 'Once at 0, then on and on while the key is held', 262144], ['snap', 'LAND', 'The finger coming down', 262144], ['cons', 'STRING', 'The note it lands on', 262144], ['damp', 'RING', 'How long that note rings', 262144], ['breath', 'SKIN', 'Dry fingers: more rub, less squeak', 262144], ['pos', 'EFFORT', 'From asleep to out of breath', 524288], ['posY', 'MOUTH', 'The shape of the mouth, A E I O U', 524288], ['posZ', 'KEY', 'Lips drawn round until the air sings the key', 524288], ['dens', 'AGAIN', 'In as the key goes down and out as it comes up at 0, then breathing on the beat', 524288], ['cons', 'SHIVER', 'The cold, or fear', 524288], ['damp', 'LUNGS', 'How long a breath is', 524288], ['snap', 'LIPS', 'The small sound of lips parting', 524288], ['sub', 'OUT', 'How much is let go when the key comes up', 524288], ['pos', 'STEEP', 'Even all the way, or late and all at once', 1048576], ['posY', 'BRIGHT', 'Dark bronze to bright', 1048576], ['dens', 'LANDS', 'Beats until it arrives: 0 1/2 1 1.5 2 3 4 6 8', 1048576], ['damp', 'AFTER', 'It stops dead at 0, then rings on as a struck one', 1048576], ['breath', 'WASH', 'The hiss of the bronze against its notes', 1048576], ['pos', 'FORCE', 'Together, or thrown: the brass and drums come forward and it opens', 2097152], ['posY', 'SEATS', 'Strings and winds alone, everybody, brass alone', 2097152], ['posZ', 'GRIT', 'The converter: coarser steps, and slower', 2097152], ['cons', 'CHORD', 'Octaves, a fifth, major, minor, a fourth, diminished, two fourths, and the great minor stroke', 2097152], ['dens', 'WEIGHT', 'Basses, tuba, kettledrums and the big drum under it', 2097152], ['damp', 'LENGTH', 'A stab to the whole hall. Low keys are longer', 2097152], ['breath', 'AIR', 'The cymbal over it', 2097152], ['snap', 'AGE', 'A clean hall, to an old record in an old sampler: one ear, flat and loud', 2097152]] },
  HAND: { get tip() { return window.S88L10n?.t('model-kind-hand-tip') ?? ''; }, cost: 6, models: ['CLAPS', 'SNAPS', 'TAP SHOES', 'GUIRO', 'WASHBOARD', 'SLEIGH BELLS', 'SURDO', 'TIMBALES', 'DHOL', 'TABLA', 'PAKHAWAJ', 'MRIDANGAM', 'KENDANG', 'SARON', 'KENONG', 'GONG', 'CUICA', 'JAW HARP', 'JANGGU'], uni: 0, fields: [['pos', 'STRIKE', 'What lands: soft and round to hard and bright', 327679], ['pos', 'RUB', 'How hard the wet cloth holds the stick', 65536], ['pos', 'PLUCK', 'How hard the finger leaves the tongue: the clang as it goes', 131072], ['cons', 'STROKE', 'At 0 the twelve keys of an octave are the strokes. From 1, one stroke, and the key tunes it', 270335], ['cons', 'TONGUE', 'At 0 the tongue stands on the key of the song and a key is an overtone of it. Over 50 each key is a harp of its own', 131072], ['dens', 'PEOPLE', 'One pair of hands, up to six', 3], ['posZ', 'APART', 'How far apart they land', 3], ['posY', 'ROOM', 'The room they stand in: none, a small one, a large live one', 7], ['posY', 'SPEED', 'How fast the stick or the arm goes', 56], ['posY', 'PLACE', 'Each stroke as it is played in the middle, nearer the rim below, nearer the centre above', 270272], ['posY', 'PLACE', 'On the boss in the middle, off it to either side', 32768], ['posY', 'WET', 'A damp cloth, held and squealing, to a wet one that slides', 65536], ['posY', 'MOUTH', 'How far forward the tongue of the player is: the overtone that is heard', 131072], ['posZ', 'PRESS', 'A hand leaning on the skin: higher and shorter', 270272], ['posZ', 'BREATH', 'Breath drawn through the harp: louder, longer, with air in it', 131072], ['damp', 'DAMP', 'How soon it dies. 50 as it is', 458751], ['snap', 'ROLL', 'Blow after blow while the key is held', 327616], ['snap', 'TO AND FRO', 'One rub at 0, then back and forth, faster', 65536], ['sub', 'SONG KEY', 'Over 50 the drum is tuned to the key of the song, as its player would', 3584]] },
};
// BUILT's fields are its instrument's controls, the n-th on the n-th of these keys (BuiltKind.cpp KEYS): a shipped one's
// from the table above, the user's own from its description
M.BUILT_KEYS = ['pos', 'posY', 'posZ', 'damp', 'snap', 'cons', 'breath'];
M.kindFields = op => { if (op?.type === 'BUILT' && op.inst && Array.isArray(op.inst.controls)) return op.inst.controls.slice(0, 7).map((/** @type {{ name?: string, tip?: string }} */ c, /** @type {number} */ i) => [M.BUILT_KEYS[i], String(c.name || '').slice(0, 8), String(c.tip || ''), 0]);
  const kd = M.KINDS[op?.type || ''], net = op?.type === 'NET' && op.net ? String(op.net) : ''; // (a patch of one's own: the knobs its cables use)
  if (kd && net) return kd.fields.filter(f => net.includes('knob.' + f[1].toLowerCase()));
  return kd ? kd.fields.filter(f => !f[3] || (Math.floor(f[3] / 2 ** Math.min((op?.wave || 0) | 0, kd.models.length - 1)) % 2)) : []; };
for (const k of Object.keys(M.KINDS)) M.WAVE_NAMES[k] = M.KINDS[k].models;
// the model an operator of a kind is on takes unison (spec 57.2)
M.kindUnison = op => { const kd = M.KINDS[op?.type || '']; return !!kd && !!((kd.uni >> Math.min((op?.wave || 0) | 0, kd.models.length - 1)) & 1); };
// the voices an operator sounds (Model.cpp unisonOf): its unison, doubled by CHORUS (spec 57.1); 1 for those that have none
M.unisonOf = o => {
  if (!o || o.type === 'VOICE' || o.type === 'PLUCK' || o.type === 'DRUM' || (o.type === 'OSC' && o.wave != null && o.wave >= M.W.NOISE0 && o.wave <= M.W.NOISE1)) return 1;
  if (o.type && M.KINDS[o.type] && !M.kindUnison(o)) return 1;
  const n = Math.min(8, Math.max(1, o.unison || 1));
  return (o.chorus || 0) > 0 && n < 2 ? 2 : n;
};
M.MAX_OP_MANGLES = 2; // an operator's MANGLE chain (Model.h maxOpMangles)
// the layers of a patch (Model.cpp readLayers; docs/STELLATE88.md 30): an operator that sounds and has a MANGLE chain of
// its own (its MANGLE tab) plays the chain's notes as a layer, lifted out of the algorithm; never on a drum track.
// [{ op: the lifted operator }]
M.opLayers = (p, mode) => {
  const ops = M.layers(p), out = /** @type {{ op: number }[]} */ ([]);
  if (mode === 3) return out;
  for (let k = 0; k < ops.length && k < 4; ++k) { const o = ops[k]; if (o && o.type && o.type !== 'OFF' && o.type !== 'MANGLE' && Array.isArray(o.mangles) && o.mangles.length) out.push({ op: k }); }
  return out;
};
/** what is free, in numbers (SongLimits.h operatorsFree, effectsFree, memoryFree) */
M.BUDGET = { pool: 65535, effects: 65535, rom: 16 << 20, ram: 512 << 20 };
M.MAX_SOUNDS = 15; // a track's other sounds (sound 0 is its own)
// the slots one note of a patch takes
// one operator's slots a unison voice: its kind's, an OSC's SUPERSAW 3 and ADDITIVE 2 (section 31; Model.cpp's opCost)
M.opCost = o => !o || !M.OP_COST[o.type] ? 0 : o.type === 'BUILT' ? M.builtSlots(o) : o.type === 'OSC' ? (o.wave === M.W.SUPERSAW ? 3 : o.wave === M.W.ADDITIVE ? 2 : 1) : o.type === 'TABLE' && o.table && M.GEN && M.GEN[o.table] ? ((o.morph && o.morph.on) || (o.drive || 0) > 0 ? 2 : 1) : M.OP_COST[o.type]; // (a generated set: worked out, one slot; moving (a morph, a path), two shapes at once)
// BUILT (docs/INSTRUMENT.md 11): an instrument's slots a voice, the engine's estimate (Built.h): the shipped ones by
// model (BuiltLib.h, held equal by tests/s88kinds.cpp), the user's own as design.instrument was told; 8 at least
M.BUILT_SLOTS = [20, 10, 32, 11, 26, 20, 22, 14, 28, 15, 13, 10, 23, 17, 35];
M.builtSlots = o => Math.max(M.OP_COST.BUILT, o && o.inst ? (o.inst.slots | 0) : M.BUILT_SLOTS[Math.min(((o && o.wave) || 0) | 0, M.BUILT_SLOTS.length - 1)] | 0);
/** the instruments of the kit from their rows: [the controls: name, what it sets, its least and most (0 to 127 where nothing is
 *  said); who has them: id, defaults, family, kind, wave, a second kind or -, its slots] @param {string[][]} rows */
const instruments = rows => {
  /** @type {S88Model['INSTRUMENTS']} */
  const all = {};
  for (const [controls, who] of rows) {
    if (!controls || !who) continue;
    for (const w of who.split(', ')) {
      const [id, values, family, type, wave, second, slots] = w.split(' ');
      if (!id || !values || !family || !type || !wave) continue;
      // Enumerating the schema needs only the ids, never a fitted model.
      Object.defineProperty(all,id,{enumerable:true,configurable:true,get() {
        /** @type {S88Model['INSTRUMENTS'][string]} */
        const def={defaults:values.split(':').map(Number),family,type,wave:+wave,limits:{},bindings:{}};
        if (second && second!=='-') def.second=second;
        if (slots) def.slots=+slots;
        for (const c of controls.split(', ')) {
          const [key,field,least=0,most=127]=c.split(' ');
          if (!key || !field) continue;
          def.limits[key]=[+least,+most];
          def.bindings[key]=field;
        }
        Object.defineProperty(all,id,{value:def,enumerable:true});
        return def;
      }});
    }
  }
  return all;
};
// BEGIN INSTRUMENTS
// Generated by tools/instrument-lab.mjs.
const admissionRows = [
  ["hardness pos, strike posY, stiffness posZ, spread detune 0 100, decay damp 0 100, body snap 0 100, lid sub 0 100, stretch dens 0 100","concert-grand 64:64:64:12:50:50:0:50 model PIANO 0"],
  ["pick pos, pluck posY, position posZ, decay damp 0 100, body snap 0 100, sympathy cons 0 100, expression patch.player 0 100, handling patch.handling 0 100","steel-guitar 64:64:0:50:50:50:50:20 model GUITAR 1, nylon-guitar 64:64:0:50:50:50:50:20 model GUITAR 0"],
  ["pressure pos, speed posZ, place posY, damping damp 0 100, body dens 0 100, open breath 0 100, expression patch.player 0 100, handling patch.handling 0 100","violin 40:94:66:18:62:40:100:70 model PHYS 9, cello 114:88:18:18:50:40:58:50 model PHYS 11, haegeum 40:94:66:18:62:40:100:70 model PHYS 49, viola 98:105:54:18:50:40:100:29 model PHYS 10, double-bass 48:118:72:18:50:40:58:50 model PHYS 12, string-quartet 48:88:54:18:50:40:58:50 model PHYS 9 PHYS+PHYS+PHYS, string-ensemble 64:110:50:50:50:0:100:50 model PHYS 35 PHYS+PHYS+PHYS, slow-strings 44:120:66:60:50:0:100:50 model PHYS 35 PHYS+PHYS+PHYS, tremolo-strings 60:110:50:30:50:0:100:50 model PHYS 35 PHYS+PHYS+PHYS, pizzicato-strings 64:110:60:50:50:0:100:50 model PHYS 39 PHYS+PHYS+PHYS, violin-section 64:127:50:50:50:0:100:50 model PHYS 35, viola-section 64:127:50:50:50:0:100:50 model PHYS 36, cello-section 64:127:50:50:50:0:100:50 model PHYS 37, bass-section 64:127:50:50:50:0:100:50 model PHYS 38, fiddle 64:104:40:4:56:50:100:50 model PHYS 9, bass-viol 60:84:54:10:56:45:60:25 model PHYS 46, sarangi 66:88:54:10:60:80:90:60 model PHYS 47, jinghu 72:96:50:10:56:30:100:60 model PHYS 48, erhu 64:90:54:10:56:35:100:75 model PHYS 49"],
  ["breath pos, lip posY, tongue cons 0 100, flutter breath 0 100, valve posZ, hand snap 0 100, brass damp 0 100, players sub 0 100","french-horn 86:64:55:0:0:30:47:0 model BRASS 3"],
  ["breath pos, lip posY, tongue cons 0 100, flutter breath 0 100, valve posZ, mute snap 0 100, brass damp 0 100, players sub 0 100","trumpet 90:64:70:0:0:0:50:0 model BRASS 0, cornett 90:64:45:0:0:0:44:0 model BRASS 5, flugelhorn 82:64:50:0:0:0:39:0 model BRASS 1, tuba 90:64:65:0:0:0:50:0 model BRASS 4, plunger-trumpet 106:64:60:0:0:100:44:0 model BRASS 0"],
  ["breath pos, lip posY, tongue cons 0 100, flutter breath 0 100, slide posZ, mute snap 0 100, brass damp 0 100, players sub 0 100","trombone 76:64:60:0:20:0:50:0 model BRASS 2, plunger-trombone 104:64:60:0:0:100:44:0 model BRASS 2"],
  ["breath pos, lip posY, jet damp 0 100, tongue cons 0 100, pulse posZ, flutter snap 0 100, noise breath 0 100, expression patch.player 0 100","flute 102:64:50:50:28:0:30:58 model WIND 10, ney 100:64:50:15:35:0:42:70 model WIND 21, kaval 102:64:50:30:25:0:34:58 model WIND 22, quena 102:64:50:45:45:0:30:58 model WIND 23, tin-whistle 96:64:50:45:8:0:30:58 model WIND 24, uilleann-pipes 102:50:46:20:0:0:4:58 model WIND 25 WIND"],
  ["breath pos, lip posY, reed damp 0 100, tongue cons 0 100, throat posZ, growl snap 0 100, noise breath 0 100, expression patch.player 0 100","oboe 105:43:50:55:36:0:6:58 model WIND 4, bassoon 105:43:75:55:70:0:6:58 model WIND 6, clarinet 104:50:50:55:36:0:8:58 model WIND 8, alto-sax 102:40:50:60:40:0:8:50 model WIND 1, bass-clarinet 104:50:50:55:36:0:8:58 model WIND 9, contrabassoon 115:43:75:55:36:0:6:58 model WIND 7, funk-alto-sax 92:68:72:95:40:0:12:50 model WIND 1"],
  ["mallet pos, strike posY, tube posZ, decay damp 0 100, noise snap 0 100, level patch.level, expression patch.player 0 100, tuning fine -50 50","celesta 64:64:64:50:50:90:50:0 model STRUCK 10, marimba 64:64:64:50:50:90:50:0 model STRUCK 6, gyil 45:64:64:50:50:90:50:0 model STRUCK 6, bell-plate 90:30:0:20:0:90:0:0 model PHYS 3, steel-disc 100:20:0:15:0:90:0:0 model PHYS 6 PHYS"],
  ["mallet pos, strike posY, tube posZ, decay damp 0 100, noise snap 0 100, expression patch.player 0 100, tuning fine -50 50, motor cons 0 100","vibraphone 64:64:64:50:50:50:0:0 model STRUCK 7"],
  ["strike pos, pressure posZ, roll snap 0 100, velocity vel 0 100, expression patch.player 0 100, tuning fine -50 50, level patch.level, pan pan -64 64","melodic-tom 72:0:0:0:50:0:90:0 drums PHYS 45"],
  ["hammer pos, strike posY, stiffness posZ, ring damp 5 95, spread cons 0 75, knock snap 0 68, touch patch.player 0 100, tune fine -50 50","upright-piano 64:64:64:50:0:50:50:0 model STRUCK 16, honky-tonk-piano 82:60:64:50:42:62:50:0 model STRUCK 16"],
  ["hammer pos, strike posY, stiffness posZ, ring damp 5 95, knock snap 0 68, touch patch.player 0 100, level patch.level 45 110, tune fine -50 50","electric-grand 64:64:64:50:50:50:90:0 model STRUCK 5"],
  ["hammer pos, strike posY, pickup posZ, ring damp 5 95, tremolo cons 0 100, touch patch.player 0 100, level patch.level 45 110, tune fine -50 50","tine-piano 64:64:64:50:0:50:90:0 model STRUCK 0, reed-piano 64:64:64:50:0:50:90:0 model STRUCK 1, pluck-reed-piano 64:64:64:50:0:50:90:0 model STRUCK 2"],
  ["quill pos, pluck posY, stiffness posZ, ring damp 5 95, octave cons 0 100, knock snap 0 68, touch patch.player 0 100, tune fine -50 50","harpsichord 64:64:64:50:0:50:50:0 model STRUCK 4"],
  ["hammer pos, tip dens 0 100, stiffness posZ, ring damp 5 95, coils cons 0 99, mute breath 0 100, touch patch.player 0 100, tune fine -50 50","clav-keys 64:50:64:50:0:0:50:0 model STRUCK 3"],
  ["bars pos, perc posY, click damp 0 100, drive snap 0 100, rotor posZ, scanner breath 0 100, level patch.level 45 110, tune fine -50 50","drawbar-organ 58:0:45:20:40:30:90:0 model PHYS 33, percussion-organ 32:124:62:22:40:100:90:0 model PHYS 33, tonewheel-organ 32:90:50:25:44:100:90:0 model PHYS 33"],
  ["bars rack.0 0 100, perc rack.1 0 100, click rack.2 0 100, drive rack.3 0 100, rotor rack.4 0 100, scanner rack.5 0 100, level patch.level 45 110, tune fine -50 50","rock-organ 72:0:60:10:0:100:90:0 model NET 0"],
  ["stops pos, wind posY 30 120, mouth damp 0 100, chiff cons 0 85, shake posZ 0 112, temper snap 0 100, level patch.level 45 110, tune fine -50 50","pipe-organ 72:64:50:50:0:50:90:0 model PHYS 34"],
  ["pressure pos 60 124, gap posY 18 108, bank posZ, damping damp 0 100, pan pan -55 55, level patch.level 45 110, touch patch.player 0 100, tune fine -50 50","harmonium 110:64:100:0:0:90:50:0 model PHYS 15, accordion 110:64:64:0:0:90:50:0 model PHYS 13, harmonica 110:64:124:0:0:90:58:0 model PHYS 14, melodica 110:64:127:0:0:90:58:0 model PHYS 32, sho 100:64:90:0:0:90:40:0 model PHYS 50, khaen 108:64:70:0:0:90:58:0 model PHYS 51"],
  ["pressure pos 60 124, gap posY 18 108, bank posZ, damping damp 0 100, second second.level 10 100, level patch.level 45 110, touch patch.player 0 100, tune fine -50 50","bandoneon 110:58:127:0:62:90:50:0 model PHYS 13 PHYS"],
  ["mallet pos, strike posY, ring damp 5 95, knock snap 0 68, touch patch.player 0 100, pan pan -55 55, level patch.level 45 110, tune fine -50 50","glockenspiel 64:64:50:50:50:0:90:0 model STRUCK 9, tubular-bells 64:64:50:50:50:0:90:0 model STRUCK 12, crotales 64:64:50:50:50:0:90:0 model STRUCK 11, steel-pan 64:64:50:50:50:0:90:0 model STRUCK 15"],
  ["tongue pos, lift posY, ring damp 5 95, knock snap 0 68, touch patch.player 0 100, pan pan -55 55, level patch.level 45 110, tune fine -50 50","music-box 64:64:50:50:50:0:90:0 model STRUCK 13, kalimba 64:64:50:50:50:0:90:0 model STRUCK 14"],
  ["mallet pos, strike posY, tubes posZ, ring damp 5 95, knock snap 0 68, touch patch.player 0 100, level patch.level 45 110, tune fine -50 50","xylophone 64:64:64:50:50:50:90:0 model STRUCK 8"],
  ["mallet pos, strike posY, ring damp 5 95, touch patch.player 0 100, body snap 0 90, strings cons 0 90, level patch.level 45 110, tune fine -50 50","dulcimer 64:64:50:50:50:60:90:0 model GUITAR 13, santur 64:64:50:50:50:60:90:0 model GUITAR 13"],
  ["mallet pos, rim posY 10 122, kettle posZ, ring damp 5 95, raise level 30 110, pan pan -55 55, level patch.level 45 110, tune fine -50 50","kettle-drum 64:64:64:50:100:0:90:0 drums BUILT 9"],
  ["stick pos 10 120, grip posZ 0 84, roll snap 0 85, raise level 30 110, touch patch.player 0 100, pan pan -55 55, level patch.level 45 110, tune fine -50 50","agogo 66:0:0:100:50:0:90:0 model PHYS 43, woodblock 66:0:0:100:50:0:90:-29 model PHYS 29"],
  ["pick pos, pluck posY, ring damp 5 95, strings cons 0 90, coil snap 0 100, touch patch.player 0 100, level patch.level 45 110, tune fine -50 50","electric-guitar 64:64:50:50:50:50:90:0 model GUITAR 2, guitar-harmonics 64:64:50:40:50:50:90:0 model GUITAR 15, finger-bass 64:64:50:30:50:50:90:0 model GUITAR 3, picked-bass 64:64:50:30:50:50:90:0 model GUITAR 4, fretless-bass 64:64:50:30:50:50:90:0 model GUITAR 16, slap-bass 64:64:50:30:50:50:90:0 model GUITAR 17, popped-bass 64:64:50:30:50:50:90:0 model GUITAR 18"],
  ["pick pos, pluck posY, ring damp 5 95, neck posZ, coil snap 0 100, touch patch.player 0 100, level patch.level 45 110, tune fine -50 50","muted-guitar 64:64:50:0:50:50:90:0 model GUITAR 14"],
  ["pick rack.0 0 100, coil rack.1 0 100, reach rack.2 0 100, palm rack.3 0 100, fret rack.4 0 100, boost rack.5 0 100, level patch.level 45 110, tune fine -50 50","overdriven-guitar 30:77:0:0:0:0:90:0 model NET 0, distortion-guitar 60:79:0:0:0:0:90:0 model NET 0"],
  ["pick pos, pluck posY, ring damp 5 95, strings cons 0 90, body snap 0 90, touch patch.player 0 100, level patch.level 45 110, tune fine -50 50","upright-bass 64:64:50:40:50:50:90:0 model GUITAR 5, sitar 64:64:50:60:50:50:90:0 model GUITAR 9, banjo 64:64:50:40:50:50:90:0 model GUITAR 8, shamisen 64:64:50:60:50:50:90:0 model GUITAR 19, koto 64:64:50:40:50:50:90:0 model GUITAR 12, gayageum 64:64:50:40:50:50:90:0 model GUITAR 12, twelve-string 70:58:52:60:50:50:90:0 model GUITAR 1 GUITAR, ukulele 64:64:50:40:50:50:90:0 model GUITAR 7, mandolin 64:64:50:40:50:50:90:0 model GUITAR 10, oud 64:64:50:50:50:50:90:0 model GUITAR 11, pipa 64:64:50:40:50:50:90:0 model GUITAR 20, biwa 64:64:50:40:50:50:90:0 model GUITAR 21, bouzouki 64:64:50:40:50:50:90:0 model GUITAR 25, tres 64:64:50:50:50:50:90:0 model GUITAR 26, cavaquinho 64:64:50:30:50:50:90:0 model GUITAR 27, charango 64:64:50:40:50:50:90:0 model GUITAR 28, saz 64:64:50:60:50:50:90:0 model GUITAR 29, theorbo 64:64:50:50:50:50:90:0 model GUITAR 30, tumbi 64:64:50:0:50:50:90:0 model GUITAR 34, resonator-guitar 64:64:50:60:50:50:90:0 model GUITAR 32, pedal-steel 64:64:50:50:50:50:90:0 model GUITAR 33, harp 64:64:50:50:50:50:90:0 model GUITAR 6, guqin 64:64:50:30:50:0:90:0 model GUITAR 22, guzheng 64:64:50:60:50:50:90:0 model GUITAR 23, qanun 64:64:50:50:50:50:90:0 model GUITAR 24, plucked-cello 64:64:50:40:50:50:90:0 model GUITAR 31"],
  ["air pos 65 120, tension posY 42 86, valve posZ 0 65, attack cons 0 90, brass damp 10 90, bell snap 0 100, level patch.level 45 110, tune fine -50 50","muted-trumpet 106:64:0:55:44:85:90:0 model BRASS 0"],
  ["air pos 65 120, tension posY 42 86, brass damp 10 90, attack cons 0 90, trumpets level 15 100, bone second.level 15 100, level patch.level 45 110, tune fine -50 50","brass-section 102:64:50:72:64:88:90:0 model BRASS 0 BRASS"],
  ["air pos 65 120, lip posY 22 86, reed damp 20 80, attack cons 0 90, throat posZ 0 95, growl snap 0 55, level patch.level 45 110, tune fine -50 50","soprano-sax 100:40:45:55:45:0:90:0 model WIND 0, tenor-sax 104:40:50:60:40:0:90:0 model WIND 2, baritone-sax 106:38:55:65:40:0:90:0 model WIND 3, english-horn 105:43:50:55:36:0:90:0 model WIND 5, shehnai 104:52:50:40:0:0:90:0 model WIND 17"],
  ["air pos 65 120, lip posY 22 86, reed damp 20 80, attack cons 0 90, chanter level 10 100, drone second.level 10 92, level patch.level 45 110, tune fine -50 50","bagpipe 104:52:50:0:74:60:90:0 model WIND 16 WIND"],
  ["air pos 65 120, aim posY 8 118, jet damp 15 85, attack cons 0 90, pulse posZ 0 92, flutter snap 0 50, level patch.level 45 110, tune fine -50 50","piccolo 102:64:50:50:20:0:90:0 model WIND 11, recorder 82:64:50:50:0:0:90:0 model WIND 12, pan-pipes 102:64:50:50:0:0:90:0 model WIND 13, blown-bottle 102:64:50:40:0:0:90:0 model WIND 19, shakuhachi 102:64:50:50:30:0:90:0 model WIND 14, whistle 102:64:50:30:18:0:90:0 model WIND 20, ocarina 102:64:50:50:10:0:90:0 model WIND 15"],
  ["stick pos 10 120, strike posY, press posZ, roll snap 0 85, touch patch.player 0 100, pan pan -55 55, level patch.level 45 110, tune fine -50 50","taiko 80:127:0:0:50:0:90:0 drums PHYS 44"],
  ["skinslevel rack.0 15 75, skinspitch rack.1 18 82, metallevel rack.2 15 75, metalpitch rack.3 18 82, handslevel rack.4 15 75, handspitch rack.5 18 82, smalllevel rack.6 15 75, smallpitch rack.7 18 82","gm-kit 50:50:50:50:50:50:50:50 drums BUILT 0 - 8"],
  ["air pos 64 120, lip posY 22 86, reed damp 20 80, attack cons 0 90, throat posZ 0 95, growl snap 0 55, level patch.level 45 110, tune fine -50 50","subtone-tenor-sax 64:30:35:10:35:0:90:0 model WIND 2"],
  ["air pos 65 120, lip posY 22 86, reed damp 20 80, attack cons 0 90, throat posZ 0 95, growl snap 0 70, level patch.level 45 110, tune fine -50 50","growl-tenor-sax 100:60:65:80:40:70:90:0 model WIND 2"],
  ["stick pos 0 120, strike posY, press posZ, roll damp 0 85, touch patch.player 0 100, pan pan -55 55, level patch.level 45 110, tune fine -50 50","choir-aahs 0:64:64:64:0:0:90:0 model FORMANT 4"],
  ["stick pos 10 127, strike posY, press posZ, roll damp 0 85, touch patch.player 0 100, pan pan -55 55, level patch.level 45 110, tune fine -50 50","choir-oohs 127:64:52:70:0:0:90:0 model FORMANT 4, orchestra-hit 127:64:26:66:0:0:90:0 model WILD 21"],
  ["stick pos 10 127, strike posY, press posZ, roll damp 0 100, touch patch.player 0 100, pan pan -55 55, level patch.level 45 110, tune fine -50 50","hall-stab 127:64:0:100:0:0:90:0 model WILD 21"],
  ["stick pos 10 120, strike posY, press posZ, roll damp 0 85, touch patch.player 0 100, pan pan -55 55, level patch.level 45 110, tune fine -50 50","handclaps 64:64:34:50:0:0:90:0 model HAND 0, finger-snaps 64:64:26:50:0:0:90:0 model HAND 1, tap-shoes 64:64:0:50:0:0:90:0 model HAND 2, guiro 64:64:0:50:0:0:90:0 model HAND 3, washboard 64:64:0:50:0:0:90:0 model HAND 4, sleigh-bells 64:64:0:50:0:0:90:0 model HAND 5, surdo 64:64:0:50:50:0:90:0 model HAND 6, timbales 64:64:0:50:50:0:90:0 model HAND 7, dhol 64:64:0:50:50:0:90:0 model HAND 8, tabla 64:64:0:50:0:0:90:0 model HAND 9, pakhawaj 64:64:0:50:50:0:90:0 model HAND 10, mridangam 64:64:0:50:50:0:90:0 model HAND 11, kendang 64:64:0:50:50:0:90:0 model HAND 12, cuica 72:50:0:50:0:0:90:0 model HAND 16, saron 64:64:0:50:50:0:90:0 model HAND 13, kenong 64:64:0:50:50:0:90:0 model HAND 14, gong-ageng 64:64:0:50:0:0:90:0 model HAND 15, jaw-harp 64:64:40:50:0:0:90:0 model HAND 17, helicopter 84:34:60:10:0:0:100:0 model WILD 14, gunshot 108:84:6:50:0:0:100:0 model WILD 15, valley-shot 112:124:58:84:0:0:100:0 model WILD 15, applause 88:10:16:45:0:0:100:0 model WILD 16, slow-handclap 70:15:16:35:0:0:100:0 model WILD 16, telephone 90:60:20:56:0:0:100:0 model WILD 17, fret-noise 80:76:60:38:0:0:100:0 model WILD 18, breath-noise 84:50:26:42:0:0:100:0 model WILD 19, reverse-cymbal 74:68:16:0:0:0:100:0 model WILD 20, bird-tweet 58:64:62:16:0:0:90:0 model WILD 3, janggu 64:64:0:50:50:0:90:0 model HAND 18"],
];
const starterRows = [
  ["cutoff - 0 100, resonance - 0 100, shape - 0 100, drive - 0 100, envelope - 0 100, decay - 0 100, level - 0 100, tune - -50 50","rack 0 rack starter 0"],
  ["cutoff - 0 127, resonance - 0 127, sub - 0 100, detune - 0 100, attack - 0 100, decay - 0 100, level - 0 100, tune - -50 50","analog 0 analog starter 0"],
  ["cutoff - 0 127, resonance - 0 127, x - 0 127, y - 0 127, attack - 0 100, decay - 0 100, level - 0 100, tune - -50 50","cubic 0 cubic starter 0"],
  ["bright - 0 127, feedback - 0 100, metal - 0 99, motion - 0 99, attack - 0 99, time - 0 127, level - 0 100, tune - -50 50","fm 0 fm starter 0"],
  ["cutoff - 0 127, resonance - 0 127, start - 0 100, age - 0 127, attack - 0 100, release - 0 100, level - 0 100, tune - -50 50","sampler 0 sampler starter 0"],
  ["tone - 0 127, cutoff - 0 127, drive - 0 127, age - 0 127, snap - 0 100, decay - 0 100, level - 0 100, tune - -50 50","drums 0 drums starter 0"],
  ["cutoff - 0 127, resonance - 0 127, drive - 0 127, age - 0 127, attack - 0 100, decay - 0 100, level - 0 100, tune - -50 50","voice 0 voice starter 0"],
];
M.operatorFamily = op => {
  switch (op?.type) {
    case 'OSC': case 'PD': return 'analog';
    case 'TABLE': return op.live ? 'rack' :
      ['BASICS','COMBINED','PD'].includes(op.table || '') ? 'analog' : 'cubic';
    case 'FM': case 'FM6': return 'fm';
    case 'GUITAR': case 'PHYS': case 'HAND': case 'WIND': case 'BRASS': case 'PLUCK':
    case 'STRUCK': case 'BUILT': case 'WILD': case 'NET': case 'ADD': case 'CHAOS':
    case 'SHAPER': return 'analog';
    case 'SPLICE': return 'sampler';
    case 'VECTOR': return 'cubic';
    case 'FORMANT': return 'voice';
    case 'FM4': return 'fm4';
    case 'SAMPLE': case 'SPECTRA': return 'sampler';
    case 'VOICE': return 'voice';
    case 'DRUM': return 'drums';
    default: return op?.type && op.type!=='OFF' ? op.type : null;
  }
};
// END INSTRUMENTS
/** @type {S88Model['INSTRUMENTS'] | undefined} */
let starters;
// Check incoming settings before defaults and clamping can hide bad values.
// The declarations, display text and SPL reader can wait for the editor.
/** @param {unknown} value @returns {value is { v?: unknown; bpm?: unknown; swing?: unknown; master?: unknown; pan?: unknown; level?: unknown; width?: unknown; tracks?: unknown; labs?: unknown; patterns?: unknown; notes?: unknown; subs?: unknown; vars?: unknown; mode?: unknown; host?: unknown; id?: unknown; state?: unknown; things?: unknown; patch?: unknown; ops?: unknown; type?: unknown; wave?: unknown; fmWave?: unknown; fmDb?: unknown; units?: unknown; inserts?: unknown; p?: unknown; mix?: unknown; buses?: unknown; loss?: unknown; sample?: unknown }} */
const isObj = value => !!value && typeof value === 'object' && !Array.isArray(value);
M.pluginAddress = (t,p) => 't'+t+(p.isInstrument?'.inst':'.p'+p.slot);
// A fader move shares the same frozen knobs with the previous song.
// Recheck a new array, a different Lab, or any mutable input.
/** @type {WeakMap<number[], string>} */
const checkedKnobs = new WeakMap();
// Price the final settings, including depth routing, just as Studio does.
/** @param {unknown} strip */
function labIssue(strip) {
  if (!isObj(strip) || !Array.isArray(strip.inserts)) return '';
  for (const slot of strip.inserts) {
    if (!isObj(slot) || typeof slot.type !== 'string' || !Object.hasOwn(M.LABS,slot.type)) continue;
    const p = slot.p;
    if (Array.isArray(p) && checkedKnobs.get(p) === slot.type) continue;
    if (p !== undefined && (!Array.isArray(p) || p.some(v => !Number.isFinite(v) || v < 0 || v > 100)))
      return 'Expected Lab settings from 0 to 100';
    if (M.labCost(slot.type,p) > 1536) return 'Lab routing cycle or cost above 1536';
    if (p && Object.isFrozen(p)) checkedKnobs.set(p, slot.type);
  }
  return '';
}
M.soundIssue = (track, supplied) => {
  /** @param {unknown} patch @param {boolean} top */
  function check(patch,top) {
    if (!isObj(patch)) return '';
    if (Array.isArray(patch.ops)) for (const op of patch.ops) if (isObj(op)) {
      if (op.type==='OSC' && M.retiredWave(op.wave)) return 'OSC wave '+op.wave+' is no longer supported';
      if (typeof op.sample==='number' && op.sample!==-1 && !M.samples[op.sample] && !supplied?.has(op.sample))
        return 'Missing sample '+op.sample;
      const w=op.fmWave;
      if ('fmWave' in op && (!Array.isArray(w) || w.length!==6 || !Array.from(w).every(n=>Number.isInteger(n)&&n>=0&&n<=8)))
        return 'Expected six FM waves from 0 to 8';
      if ('fmDb' in op && op.fmDb!==0 && op.fmDb!==1) return 'Expected fmDb 0 or 1';
    }
    if (!('instrument' in patch)) return '';
    const s=patch.instrument;
    if (!s || typeof s!=='object' || !('id' in s) || typeof s.id!=='string' || !('family' in s))
      return 'Choose an instrument and its family.';
    const list=Object.hasOwn(M.INSTRUMENTS,s.id) ? M.INSTRUMENTS : top ? (starters??=instruments(starterRows)) : null;
    const def=list && Object.hasOwn(list,s.id) && list[s.id];
    if (!def || def.family!==s.family || ['ops','algo','n9Mat','n9Input'].some(k=>k in patch))
      return 'Unknown or mixed instrument: '+s.id;
    if (Object.keys(s).some(k=>!['family','id','controls'].includes(k)) || !('controls' in s) ||
        !s.controls || typeof s.controls!=='object' || Array.isArray(s.controls)) return 'Check the controls for '+s.id+'.';
    for (const key of Object.keys(s.controls)) if (!Object.hasOwn(def.limits,key)) return 'Unknown control '+key+'.';
    for (const [key,[lo,hi]] of Object.entries(def.limits)) {
      const v=Reflect.get(s.controls,key);
      if (!Number.isInteger(v) || v<lo || v>hi) return 'Set '+key+' to a whole number between '+lo+' and '+hi+'.';
    }
    return '';
  }
  /** @param {unknown} sound @param {boolean} top @returns {string} */
  function inspect(sound,top) {
    if (!isObj(sound)) return '';
    if (top && sound.mode === 2) return 'Track mode 2 (legacy LEGATO from format version 1) is no longer supported';
    if (top && sound.mode !== undefined && (typeof sound.mode !== 'number' || ![0,1,3,4].includes(sound.mode))) return 'Unknown track mode';
    const issue=check(sound.patch,top) || labIssue(sound);
    if (issue) return issue;
    if (isObj(sound.units)) for (const unit of Object.values(sound.units)) {
      const why=inspect(unit,true);
      if (why) return why;
    }
    for (const key of ['kit','sounds','layers']) {
      const list=Reflect.get(sound,key);
      if (Array.isArray(list)) for (const item of list) {
        const why=key==='kit'?check(item,false) || labIssue(item?.strip):inspect(item,false);
        if (why) return why;
      }
    }
    return '';
  }
  return inspect(track,true);
};
/** @type {S88Model['INSTRUMENTS'] | undefined} */
let approvedModels;
Object.defineProperty(M,'INSTRUMENTS',{get:()=> approvedModels ??= instruments(admissionRows)});
/** what a patch plays, to be read and not written: its layers, or for an instrument that keeps its controls alone
 *  the one model behind it @param {any} patch @returns {any[]} */
M.layers = patch => {
  const its = patch?.instrument && M.INSTRUMENTS[patch.instrument.id];
  if (its) return [{ level: 100, type: its.type, wave: its.wave | 0, instrument: patch.instrument.id }];
  return Array.isArray(patch?.ops) ? patch.ops : [];
};
M.instrumentCost = def => {
  if (!def) return 0;
  const first = M.opCost(def.slots ? { ...def, inst: def } : def);
  return first + (def.second ? def.second.split('+').reduce((sum, kind) => sum + M.OP_COST[kind], 0) : 0);
};
M.patchCost = p => p?.instrument ? M.instrumentCost(M.INSTRUMENTS[p.instrument.id]) : (p && Array.isArray(p.ops) ? p.ops : []).reduce((a, o) => {
  if (!o || !M.OP_COST[o.type]) return a;
  const n = o.type === 'VOICE' ? Math.min(4, Math.max(1, o.choir || 1)) : M.unisonOf(o);
  return a + M.opCost(o) * n + (o.sync || o.ring ? 1 : 0); // (section 24: sync and ring read another operator, off the SIMD lanes)
}, 0) + (p && p.drv ? 1 : 0) + (p && p.chip ? 1 : 0); // (section 24: a driven voice ticks a voice at a time; section 63: a chip's too)
// ---- CHIP (section 63): the engine's chip arithmetic (src/stellate88/Chip.cpp), for the screen's pictures and readouts.
// tests/chip.test.mjs checks these against tests/chip_cases.json, as the ctest s88chip checks the engine's: the two agree
M.chip = (() => {
  const VOL = [0, 0.00794, 0.01122, 0.01585, 0.02239, 0.03162, 0.04467, 0.06310, 0.08913, 0.12589, 0.17783, 0.25119, 0.35481, 0.50119, 0.70795, 1];
  const DUTY = [0.125, 0.25, 0.5, 0.75];
  const MASTER = [0, 1789773, 2000000, 4194304, 3579545];
  /** one tick of a macro: its value at pos, and pos moved on @param {{ v: number[], loop?: number, rel?: number }} m @param {{ pos: number }} s @param {boolean} held */
  const step = (m, s, held) => {
    const n = Math.min(64, m.v.length); if (!n) return 0;
    s.pos = clamp(s.pos | 0, 0, n - 1);
    const v = m.v[s.pos] | 0, rel = m.rel != null && m.rel >= 0 && m.rel < n ? m.rel : -1, loop = m.loop != null && m.loop >= 0 && m.loop < n ? m.loop : -1;
    if (held && rel >= 0 && s.pos === rel) { if (loop >= 0 && loop <= rel) s.pos = loop; }
    else if (s.pos + 1 < n) ++s.pos;
    else if (loop >= 0 && (rel < 0 || loop > rel)) s.pos = loop;
    return v;
  };
  /** @param {{ v: number[], rel?: number }} m @param {{ pos: number }} s */
  const release = (m, s) => { const n = Math.min(64, m.v.length); if (m.rel != null && m.rel >= 0 && m.rel < n && s.pos <= m.rel) s.pos = Math.min(m.rel + 1, n - 1); };
  /** the values a macro plays over n ticks, let go at tick rel (-1 never) @param {{ v: number[], loop?: number, rel?: number }} m @param {number} n @param {number} relAt */
  const run = (m, n, relAt) => { const s = { pos: 0 }, out = []; let held = true; for (let t = 0; t < n; ++t) { if (t === relAt) { held = false; release(m, s); } out.push(step(m, s, held)); } return out; };
  /** @param {number} hz @param {number} clock @param {number} voice @param {boolean} [env] */
  const quantHz = (hz, clock, voice, env) => {
    if (!(clock > 0) || clock > 4 || !(hz > 0)) return hz;
    let base = 0, off = 0, lo = 1, hi = 2047;
    if (env) { base = MASTER[clock] / 256; hi = 65535; }
    else if (clock === 1) { base = MASTER[1] / (voice === 2 ? 32 : 16); off = 1; lo = 0; }
    else if (clock === 2) { base = MASTER[2] / 16; hi = 4095; }
    else if (clock === 3) { base = voice === 3 ? 65536 : 131072; hi = 2048; }
    else { base = MASTER[4] / 32; hi = 1023; }
    return base / (clamp(Math.round(base / hz - off), lo, hi) + off);
  };
  /** @param {number} lin */
  const levelIndex = lin => lin > 0 ? clamp(Math.round(15 + 20 * Math.log10(lin) / 3), 0, 15) : 0;
  /** @param {number} shape @param {number} e */
  const buzzStep = (shape, e) => {
    e = Math.max(0, e); const s = Math.floor(e * 16) & 15, cyc = Math.floor(e);
    return [15 - s, s, cyc & 1 ? s : 15 - s, cyc & 1 ? 15 - s : s, e < 1 ? 15 - s : 0, e < 1 ? s : 0, e < 1 ? 15 - s : 15, e < 1 ? s : 15][clamp(shape | 0, 0, 7)];
  };
  /** @param {number} pulse @param {number} tri @param {number} noise */
  const consoleMix = (pulse, tri, noise) => { const tn = tri / 8227 + noise / 12241; return (pulse > 0 ? 95.88 / (8128 / pulse + 100) : 0) + (tn > 0 ? 159.79 / (1 / tn + 100) : 0); };
  // (63.2) the noise's shift rate on its chip's period table: the nearest in pitch (FREE: as it is)
  const NOISE = [[], [4, 8, 16, 32, 64, 96, 128, 160, 202, 254, 380, 508, 762, 1016, 2034, 4068].map(p => MASTER[1] / p),
    Array.from({ length: 31 }, (_, i) => MASTER[2] / 16 / (i + 1)),
    Array.from({ length: 14 }, (_, s) => [0.5, 1, 2, 3, 4, 5, 6, 7].map(r => 524288 / r / Math.pow(2, s + 1))).flat(),
    [16, 32, 64].map(p => MASTER[4] / 32 / p)];
  /** @param {number} hz @param {number} clock */
  const noiseHz = (hz, clock) => {
    if (!(clock > 0) || clock > 4 || !(hz > 0)) return hz;
    let best = NOISE[clock][0], bd = Infinity; for (const r of NOISE[clock]) { const d = Math.abs(Math.log(r / hz)); if (d < bd) { bd = d; best = r; } }
    return best;
  };
  return { VOL, DUTY, step, release, run, quantHz, noiseHz, levelIndex, buzzStep, consoleMix };
})();
// the voice's own parts (section 22.10, as Model.cpp's voiceCost): the filter (its type's slots, M.FILTER_LIB), drive, and
// each of the DAC's grit; a patch without these fields (an operator priced alone) has none
M.voiceCost = p => { if (!p) return 0; const f = p.filter || 0, f2 = p.filter2 || 0; return ((M.FILTER_LIB[f] || M.FILTER_LIB[0])[2]) + ((M.FILTER_LIB[f2] || M.FILTER_LIB[0])[2]) + ((p.drive || 0) > 0 ? 1 : 0) + (p.bits != null && p.bits < 16 ? 1 : 0) + ((p.rate || 0) > 0 ? 1 : 0) + ((p.crush || 0) > 0 ? 1 : 0) + ((p.age || 0) > 0 ? 1 : 0); };
{ const opsOnly = M.patchCost; M.patchCost = /** @param {Partial<Patch> | null | undefined} p */ p => { const c = opsOnly(p); return c > 0 ? c + M.voiceCost(p) : 0; }; }
M.PANMODES = ['CENTRE', 'ALTERNATE', 'RANDOM', 'BY KEY'];
M.RRMODES = ['ONE SAMPLE', 'ROUND ROBIN', 'RANDOM', 'VARY'];
M.DIVS = ['1/8', '1/16', '1/32', '1/8 T', '1/16 T'];
const DIV_STEPS = [2, 1, 0.5, 4 / 3, 2 / 3]; // in sixteenths
M.CONDS = ['ALWAYS', '1 IN 2', '1 IN 3', '1 IN 4', 'FILL', 'NOT FILL'];
M.MOD_SRCS = ['OFF', 'MOD ENV', 'LFO 1', 'LFO 2', 'GLOBAL LFO', 'VELOCITY', 'KEY', 'MOD WHEEL', 'RANDOM', 'AMP ENV', 'LANE', 'SINGER', 'LFO 3', 'LFO 4', 'RELEASE VEL', 'PRESSURE'] // (RELEASE VEL, PRESSURE: spec 57.3)
  .concat([1, 2, 3, 4].flatMap(n => ['X', 'Y', 'Z'].map(a => 'PATH ' + n + ' ' + a)))
  .concat(['SLIDE', 'BEND', 'ROD']); // (the paths: where the sound's path n is, 0..1 an axis, docs/CUBE.md part two; then a note's own CC 74, -1..1 about its rest, and its bend in octaves: Mpe.h; ROD: the Fourth Hand's, -1..1, for every track)
M.NUM_PATHS = 4; M.PATH_MAX = 16; // (a sound's paths, each of up to sixteen places: Model.h numPaths, pathMax)
M.PATH_SRC = (/** @type {number} */ n, /** @type {number} */ a) => 16 + 3 * n + a; // path n (0..3), axis a (0 X): its source
M.MOD_DSTS = ['OFF', 'PITCH', 'CUTOFF', 'RESONANCE', 'DRIVE', 'TABLE X', 'FM AMOUNT', 'OP A LEVEL', 'OP B LEVEL', 'OP C LEVEL', 'OP D LEVEL',
  'PAN', 'VOLUME', 'BEND', 'DETUNE', 'SAMPLE START', 'LFO 1 RATE', 'LFO 2 RATE', 'PULSE WIDTH', 'VOWEL', 'AGE', 'TABLE Y', 'TABLE Z', 'LFO 3 RATE', 'LFO 4 RATE', 'LFO 1 SHAPE', 'LFO 2 SHAPE', 'LFO 3 SHAPE', 'LFO 4 SHAPE'];
M.NUM_LFOS = 4; M.MAX_ROUTES = 32; // (a patch with two LFOs loads with LFO 3 and 4 at their defaults, unrouted; six routes padded, up to thirty-two)
// Everything modulatable (docs/STELLATE88.md 15): one namespace of destinations for routes and lanes, made as the engine
// makes its table (src/stellate88/Dests.cpp; tests/wasm.test.mjs checks they are the same). {id, group, scope ('voice'
// per voice, 'track' once a block for the track), min, max, curve ('lin' | 'log'), code (the voice's own code for it, also its number in
// a song from before names; 0 a general one), int, need (what has to be there to hear it: an operator type, 'CUBE', 'LFO1', 'INSERT' ...)}. A route's dst is
// an id; an older song's number is M.MOD_DSTS[n]'s entry (M.DEST_OF_NUMBER).
// the singing voice's destinations (section 21), in the engine's order (src/stellate88/Dests.cpp): id, group, min, max, int, need
M.SING_DESTS = [['TRACT LENGTH', 'SINGER', 13, 19, 0, 'SING'], ['RD', 'SINGER', 0.3, 2.7, 0, 'SING'], ['EFFORT', 'SINGER', 0, 100, 0, 'SING'],
  ['RING', 'SINGER', 0, 100, 0, 'SING'], ['OPEN', 'SINGER', -100, 100, 0, 'SING'], ['TONGUE', 'SINGER', -100, 100, 0, 'SING'], ['NASAL', 'SINGER', 0, 100, 0, 'SING'],
  ['GROWL', 'SINGER', 0, 100, 0, 'SING'], ['FRY', 'SINGER', 0, 100, 0, 'SING'], ['VIB RATE', 'SINGER', 3, 9, 0, 'SING'], ['VIB ONSET', 'SINGER', 0, 2000, 0, 'SING'],
  ['VIB REGULARITY', 'SINGER', 0, 100, 0, 'SING'], ['SCOOP', 'SINGER', 0, 100, 0, 'SING'], ['OVERSHOOT', 'SINGER', 0, 100, 0, 'SING'], ['DICTION', 'SINGER', 0, 100, 0, 'SING'],
  ['LEGATO', 'SINGER', 0, 100, 0, 'SING'], ['SHAPE', 'SINGER', 0, 100, 0, 'SING'], ['ENGINE', 'SINGER', 0, 2, 1, 'SING'], ['VOWEL PULL', 'SINGER', 0, 100, 0, 'SING'],
  ['BREATH SYNC', 'SINGER', 0, 100, 0, 'SING'], ['WHISTLE', 'SINGER', 0, 100, 0, 'SING'], ['WHISTLE N', 'SINGER', 2, 16, 0, 'WHISTLE'],
  ['PURE', 'CHOIR', 0, 100, 0, 'CHOIR'], ['SCATTER', 'CHOIR', 0, 100, 0, 'CHOIR'], ['SPREAD', 'CHOIR', 0, 100, 0, 'CHOIR'], ['BLEND', 'CHOIR', 0, 100, 0, 'CHOIR'],
  ['STAGE', 'CHOIR', 0, 100, 0, 'CHOIR']];
M.DESTS = (() => {
  const d = /** @type {Dest[]} */ ([{ id: 'OFF', group: '', scope: 'voice', min: 0, max: 127, curve: 'lin', code: 0, int: 0, need: '' }]);
  /** @type {(id: string, group: string, scope: Dest['scope'], curve: Dest['curve'], min: number, max: number, code: number, int: number, need: string) => number} */
  const row = (id, group, scope, curve, min, max, code, int, need) => d.push({ id, group, scope, min, max, curve, code, int: int ? 1 : 0, need });
  /** @type {[string, Dest['curve'], number, number, number, number, string][]} */
  const OP = [['PITCH', 'lin', -24, 24, 0, 0, ''], ['FINE', 'lin', -100, 100, 0, 0, ''], ['RATIO', 'lin', 0, 9, 0, 1, ''], ['HZ', 'log', 1, 20000, 0, 0, 'FIXED'],
    ['LEVEL', 'lin', 0, 127, 7, 0, ''], ['FB', 'lin', 0, 127, 0, 0, 'FM'], ['DETUNE', 'lin', 0, 100, 0, 0, 'UNISON'], ['PAN', 'lin', -100, 100, 0, 0, 'UNISON'],
    ['PW', 'lin', 0, 100, 0, 0, 'PULSE'], ['BEND', 'lin', 0, 127, 0, 0, ''], ['TABLE X', 'lin', 0, 127, 0, 0, 'TABLE'], ['TABLE Y', 'lin', 0, 127, 0, 0, 'CUBE'],
    ['TABLE Z', 'lin', 0, 127, 0, 0, 'CUBE'], ['SAMPLE START', 'lin', 0, 100, 0, 0, 'SAMPLE'], ['VELOCITY', 'lin', 0, 100, 0, 0, ''], ['VOWEL', 'lin', -100, 100, 0, 0, 'VOICE'],
    ['CONSONANTS', 'lin', 0, 100, 0, 0, 'VOICE'], ['BREATH', 'lin', 0, 100, 0, 0, 'VOICE'], ['DAMP', 'lin', 0, 100, 0, 0, 'PLUCK'], ['SNAP', 'lin', 0, 100, 0, 0, 'DRUM'],
    ['ENV A', 'log', 0, 60000, 0, 0, ''], ['ENV D', 'log', 0, 60000, 0, 0, ''], ['ENV S', 'lin', 0, 100, 0, 0, ''], ['ENV R', 'log', 0, 60000, 0, 0, '']];
  for (let k = 0; k < 4; ++k) { const g = 'OP ' + 'ABCD'[k]; for (const [id, curve, min, max, code, int, need] of OP) row(g + ' ' + id, g, 'voice', curve, min, max, code ? code + k : 0, int, need); }
  /** @type {(id: string, group: string, curve: Dest['curve'], min: number, max: number, code: number, int: number, need: string) => number} */
  const V = (id, group, curve, min, max, code, int, need) => row(id, group, 'voice', curve, min, max, code, int, need);
  V('PITCH', 'VOICE', 'lin', -24, 24, 1, 0, ''); V('BEND', 'VOICE', 'lin', 0, 127, 13, 0, ''); V('DETUNE', 'VOICE', 'lin', 0, 50, 14, 0, 'UNISON');
  V('FM AMOUNT', 'VOICE', 'lin', 0, 2, 6, 0, 'FM'); V('TABLE X', 'VOICE', 'lin', 0, 127, 5, 0, 'TABLE'); V('TABLE Y', 'VOICE', 'lin', 0, 127, 21, 0, 'CUBE');
  V('TABLE Z', 'VOICE', 'lin', 0, 127, 22, 0, 'CUBE'); V('PULSE WIDTH', 'VOICE', 'lin', -50, 50, 18, 0, 'PULSE'); V('SAMPLE START', 'VOICE', 'lin', 0, 1, 15, 0, 'SAMPLE');
  V('VOWEL', 'VOICE', 'lin', -1, 1, 19, 0, 'VOICE'); V('VOICE PAN', 'VOICE', 'lin', -1, 1, 11, 0, ''); V('VOICE VOLUME', 'VOICE', 'lin', 0, 2, 12, 0, '');
  V('VEC X', 'VOICE', 'lin', -100, 100, 29, 0, ''); V('VEC Y', 'VOICE', 'lin', -100, 100, 30, 0, '');
  V('GLIDE', 'VOICE', 'log', 0, 5000, 0, 0, 'GLIDE'); V('WIDTH', 'VOICE', 'lin', 0, 100, 0, 0, 'UNISON'); V('ACCENT', 'VOICE', 'lin', 0, 100, 0, 0, 'ACCENT'); V('SLOP', 'VOICE', 'lin', 0, 100, 0, 0, '');
  V('CUTOFF', 'FILTER', 'lin', 0, 127, 2, 0, ''); V('RESONANCE', 'FILTER', 'lin', 0, 127, 3, 0, ''); V('DRIVE', 'FILTER', 'lin', 0, 127, 4, 0, '');
  V('ENV', 'FILTER', 'lin', -127, 127, 0, 0, ''); V('KEYTRACK', 'FILTER', 'lin', 0, 100, 0, 0, ''); V('GRIT', 'FILTER', 'lin', 0, 127, 0, 1, '');
  V('PATCH LEVEL', 'AMP', 'lin', 0, 127, 0, 0, '');
  for (const x of 'ADSR') V('AMP ENV ' + x, 'ENVELOPES', x === 'S' ? 'lin' : 'log', 0, x === 'S' ? 100 : 60000, 0, 0, '');
  for (const x of 'ADSR') V('MOD ENV ' + x, 'ENVELOPES', x === 'S' ? 'lin' : 'log', 0, x === 'S' ? 100 : 60000, 0, 0, 'MENV');
  [16, 17, 23, 24].forEach((l, k) => V('LFO ' + (k + 1) + ' RATE', 'LFOS', 'lin', -64, 64, l, 0, 'LFO' + (k + 1)));
  for (let k = 1; k <= 4; ++k) V('LFO ' + k + ' SHAPE', 'LFOS', 'lin', -127, 127, 24 + k, 0, 'LFO' + k); // (docs/CUBE.md: where a CUBE LFO stands in its set)
  for (let k = 1; k <= 4; ++k) V('LFO ' + k + ' AMOUNT', 'LFOS', 'lin', 0, 100, 0, 0, 'LFO' + k);
  for (let k = 1; k <= 4; ++k) V('LFO ' + k + ' DELAY', 'LFOS', 'lin', 0, 5000, 0, 0, 'LFO' + k);
  V('AGE', 'DAC', 'lin', 0, 127, 20, 0, ''); V('BITS', 'DAC', 'lin', 8, 16, 0, 1, ''); V('RATE', 'DAC', 'lin', 0, 3, 0, 1, ''); V('CRUSH', 'DAC', 'lin', 0, 100, 0, 0, '');
  V('SPEECH RATE', 'SPEECH', 'lin', 10, 400, 0, 0, 'SING'); V('SPEECH SIZE', 'SPEECH', 'lin', 10, 400, 0, 0, 'SING');
  V('SPEECH VIB', 'SPEECH', 'lin', 0, 100, 0, 0, 'SING'); V('SPEECH GLIDE', 'SPEECH', 'lin', 0, 100, 0, 0, 'SING');
  // the singing voice (section 21): its first VOICE operator's
  M.SING_DESTS.forEach(([id, group, min, max, int, need]) => V(id, group, 'lin', min, max, 0, int, need));
  /** @type {(id: string, min: number, max: number) => number} */
  const T = (id, min, max) => row(id, 'TRACK/MIX', 'track', 'lin', min, max, 0, 0, '');
  T('LEVEL', 0, 100); T('PAN', -100, 100); T('SEND A', 0, 100); T('SEND B', 0, 100); T('SEND C', 0, 100);
  T('EQ LOW', 0, 127); T('EQ MID', 0, 127); T('EQ MID FREQ', 0, 127); T('EQ HIGH', 0, 127);
  for (let i = 1; i <= 3; ++i) { for (let q = 1; q <= 4; ++q) row('INSERT ' + i + ' P' + q, 'INSERTS', 'track', 'lin', 0, 100, 0, 0, 'INSERT'); row('INSERT ' + i + ' MIX', 'INSERTS', 'track', 'lin', 0, 100, 0, 0, 'INSERT'); }
  // a DRUMS track's pads: a lane's 64 and up mutes the pad from its step (the sequencer's; no route moves them)
  for (let k = 1; k <= 8; ++k) row('PAD ' + k + ' MUTE', 'PADS', 'track', 'lin', 0, 1, 0, 1, 'DRUMS');
  // the music driver (section 24), after the inserts
  V('DRIVER SPEED', 'DRIVER', 'log', 10, 1000, 0, 0, 'DRIVER'); V('VIB DEPTH', 'DRIVER', 'lin', 0, 1200, 0, 0, 'DRIVER'); V('VIB SPEED', 'DRIVER', 'lin', 1, 64, 0, 0, 'DRIVER');
  V('VIB DELAY', 'DRIVER', 'lin', 0, 255, 0, 0, 'DRIVER'); V('PORTAMENTO', 'DRIVER', 'lin', 0, 400, 0, 0, 'DRIVER');
  // section 31, after the driver's: an operator's SUB, DENSITY and PITCH MOD, an LFO's GLIDE
  for (let k = 0; k < 4; ++k) { const g = 'OP ' + 'ABCD'[k]; row(g + ' SUB', g, 'voice', 'lin', 0, 100, 0, 0, 'OSC'); row(g + ' DENSITY', g, 'voice', 'lin', 0, 100, 0, 0, 'NOISE'); row(g + ' PITCH MOD', g, 'voice', 'lin', 0, 200, 0, 0, 'PMOD'); }
  for (let k = 1; k <= 4; ++k) V('LFO ' + k + ' GLIDE', 'LFOS', 'lin', 0, 100, 0, 0, 'LFO' + k + 'G');
  // (s88-voicebatch-sample) a SAMPLE operator's COARSE transpose, semitones (appended: the indexes before hold)
  for (let k = 0; k < 4; ++k) row('OP ' + 'ABCD'[k] + ' COARSE', 'OP ' + 'ABCD'[k], 'voice', 'lin', -48, 48, 0, 1, 'SAMPLE');
  // the strip's width (appended, as the engine's: the indexes above hold)
  T('TRACK WIDTH', 0, 200);
  // the first four settings of a bus's first effect (section 37), song-wide (appended, as the engine's)
  for (const k of 'ABC') for (let q = 1; q <= 4; ++q) row('FX ' + k + ' P' + q, 'EFFECTS', 'track', 'lin', 0, 100, 0, 0, '');
  // the MXA-88 desk (section 35; appended): each insert's key high-pass; a DRUMS track's pad strips
  for (let i = 1; i <= 3; ++i) row('INSERT ' + i + ' KEY HP', 'INSERTS', 'track', 'lin', 0, 127, 0, 0, 'KEY');
  for (let k = 1; k <= 8; ++k) { row('PAD ' + k + ' LEVEL', 'PADS', 'track', 'lin', 0, 127, 0, 0, 'DRUMS'); row('PAD ' + k + ' PAN', 'PADS', 'track', 'lin', -100, 100, 0, 0, 'DRUMS');
    for (const s of 'ABC') row('PAD ' + k + ' SEND ' + s, 'PADS', 'track', 'lin', 0, 100, 0, 0, 'DRUMS'); }
  V('FILTER SHAPE', 'FILTER', 'lin', 0, 127, 0, 0, 'SHAPE'); // (section 50; appended, as the engine's)
  T('TRACK AZIMUTH', -180, 180); T('TRACK ELEVATION', -90, 90); T('TRACK DISTANCE', 0.5, 50); // (PLACE, section 67; appended, as the engine's)
  for (let i = 1; i <= 3; ++i) for (let q = 5; q <= 16; ++q) row('INSERT ' + i + ' P' + q, 'INSERTS', 'track', 'lin', 0, 100, 0, 0, 'USER'); // (spec 73: a USER insert's P5..P16; appended, as the engine's)
  // VIDEO (appended, as the engine's): the VSE-88's channels moved by the routes and lanes, an offset from each one's own value
  for (let ch = 1; ch <= 4; ++ch) for (const [p, r] of /** @type {[string, number][]} */ ([['FADER', 255], ['ZOOM', 512], ['X', 320], ['Y', 200], ['ROT X', 360], ['ROT Y', 360], ['ROT Z', 360], ['SPEED', 128]])) row('VID ' + ch + ' ' + p, 'VIDEO', 'track', 'lin', -r, r, 0, 0, '');
  // (docs/CUBE.md part two; appended, as the engine's) a cube operator's ORIGIN, moved apart from its point
  for (let k = 0; k < 4; ++k) for (const a of 'XYZ') row('OP ' + 'ABCD'[k] + ' ORIGIN ' + a, 'OP ' + 'ABCD'[k], 'voice', 'lin', -127, 127, 0, 0, a === 'X' ? 'TABLE' : 'CUBE'); // (Y and Z heard on a cube, as TABLE Y and Z)
  // NEURON's patch matrix (appended, as the engine's): how much of one operator reaches another, on a connection the patch has
  for (let k = 0; k < 4; ++k) for (let q = 0; q < 4; ++q) if (q !== k) row('OP ' + 'ABCD'[k] + ' FROM ' + 'ABCD'[q], 'OP ' + 'ABCD'[k], 'voice', 'lin', -100, 100, 0, 0, 'MATRIX');
  for (let k = 1; k <= 12; ++k) V('RACK ' + k, 'RACK', 'lin', 0, 100, 0, 0, 'RACK'); // (docs/STUDIO-INSTRUMENTS.md: a rack's parameters; appended, as the engine's)
  // a kit of 9 to 16 pads (appended, as the engine's): those pads' mutes and strips, as pads 1 to 8 have above. Then every
  // pad's DRUM operators, moved from their own values: TUNE in semitones, TONE on operator 1's own scale, SNAP, and DECAY
  // (100: eight times as long; -100: an eighth)
  const P = (/** @type {number} */ k, /** @type {string} */ what, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {boolean} */ int = false) => row('PAD ' + k + ' ' + what, 'PADS', 'track', 'lin', lo, hi, 0, int ? 1 : 0, 'DRUMS');
  for (let k = 9; k <= 16; ++k) P(k, 'MUTE', 0, 1, true);
  for (let k = 9; k <= 16; ++k) { P(k, 'LEVEL', 0, 127); P(k, 'PAN', -100, 100); for (const s of 'ABC') P(k, 'SEND ' + s, 0, 100); }
  for (let k = 1; k <= 16; ++k) { P(k, 'TUNE', -24, 24); P(k, 'TONE', -127, 127); P(k, 'SNAP', -100, 100); P(k, 'DECAY', -100, 100); }
  // the second filter (appended, as the engine's)
  V('FILTER 2 CUTOFF', 'FILTER', 'lin', 0, 127, 0, 0, 'FILTER2'); V('FILTER 2 RESONANCE', 'FILTER', 'lin', 0, 127, 0, 0, 'FILTER2'); V('FILTER 2 ENV', 'FILTER', 'lin', -127, 127, 0, 0, 'FILTER2');
  V('FILTER 2 SHAPE', 'FILTER', 'lin', 0, 127, 0, 0, 'FILTER2'); V('FILTER 2 PUSH', 'FILTER', 'lin', -24, 24, 0, 0, 'FILTER2');
  for (let i = 1; i <= 3; ++i) for (let q = 17; q <= 100; ++q)
    row('INSERT ' + i + ' P' + q, 'INSERTS', 'track', 'lin', 0, 100, 0, 0, 'INSERT');
  // an LFO's place in its cube, Y and Z (its X is LFO n SHAPE), and the middle and the start of its turn (appended, as the engine's)
  for (let k = 1; k <= 4; ++k) for (const [what, lo, hi] of /** @type {[string, number, number][]} */ ([['Y', 0, 127], ['Z', 0, 127], ['SKEW', -100, 100], ['PHASE', -360, 360]])) row('LFO ' + k + ' ' + what, 'LFOS', 'voice', 'lin', lo, hi, 0, 0, 'LFO' + k);
  // the buses past the third (appended, as the engine's)
  for (const k of 'DEFGHIJKLMNOP') T('SEND ' + k, 0, 100);
  for (const k of 'DEFGHIJKLMNOP') for (let q = 1; q <= 4; ++q) row('FX ' + k + ' P' + q, 'EFFECTS', 'track', 'lin', 0, 100, 0, 0, '');
  // an insert's settings past the hundredth (appended, as the engine's)
  for (let i = 1; i <= 3; ++i) for (let q = 101; q <= M.INSERT_CAPACITY; ++q) row('INSERT ' + i + ' P' + q, 'INSERTS', 'track', 'lin', 0, 100, 0, 0, 'INSERT');
  // the stage (appended, as the engine's): how far back a track stands, its room, and where the buses and the drums stand
  const G = (/** @type {string} */ id, /** @type {string} */ group, /** @type {number} */ lo) => row(id, group, 'track', 'lin', lo, 100, 0, 0, 'STAGE');
  G('DEPTH', 'TRACK/MIX', 0); for (const k of ['SIZE', 'WALLS', 'LISTENER', 'MIX']) G('STAGE ' + k, 'EFFECTS', 0);
  for (const k of 'ABCDEFGHIJKLMNOP') { G('BUS ' + k + ' PAN', 'EFFECTS', -100); G('BUS ' + k + ' DEPTH', 'EFFECTS', 0); }
  for (let k = 1; k <= 16; ++k) P(k, 'DEPTH', 0, 100);
  G('STAGE LEVEL', 'EFFECTS', 0);
  return d;
})();
M.DEST_OF_NUMBER = (() => { const m = /** @type {string[]} */ ([]); M.DESTS.forEach((x, i) => { if (x.code) m[x.code] = x.id; }); return m; })();
// an insert past the third is in no table, and moves as the first does: its number is where the engine finds it (Dests.cpp)
/** @type {Map<string, any>} */
const further = new Map();
M.destOf = id => {
  const m = /^INSERT ([1-9]\d*) (P\d+|MIX|KEY HP)$/.exec(id || '');
  if (!m || +m[1] <= 3) return M.DESTS.find(x => x.id === id) || null;
  if (!further.has(id)) { const like = M.DESTS.find(x => x.id === 'INSERT 1 ' + m[2]); further.set(id, like ? { ...like, id } : null); }
  return further.get(id);
};
// a route's dst as an id ('CUTOFF'), whatever it was (an older song's number: what it always moved)
M.destId = dst => typeof dst === 'number' ? (M.DEST_OF_NUMBER[dst] || 'OFF') : dst && M.destOf(dst) ? dst : 'OFF';
// the MOD page's clusters and the pickers' first level, in order; each destination's group
M.DEST_GROUPS = ['OP A', 'OP B', 'OP C', 'OP D', 'VOICE', 'FILTER', 'AMP', 'ENVELOPES', 'LFOS', 'DAC', 'SPEECH', 'SINGER', 'CHOIR', 'DRIVER', 'RACK', 'TRACK/MIX', 'INSERTS', 'PADS', 'EFFECTS', 'VIDEO'];
M.LANE_ONLY = ['PADS']; // groups a lane moves and a route does not (a drum pad's mute: on or off at a step)
M.DEST_GROUP_NAMES = { VOICE: 'VOICE (EVERY OPERATOR)', 'TRACK/MIX': 'TRACK / MIX', VIDEO: 'VIDEO (THE PICTURE)' };
/** the destinations of a track's inserts past the third, which the table has not got @param {any} tr @returns {string[]} */
M.furtherDests = tr => (tr?.inserts || []).slice(3).flatMap((/** @type {any} */ x, /** @type {number} */ i) => {
  const at = 'INSERT ' + (i + 4) + ' ', type = M.INSERT_TYPES.find(q => q.name === x?.type);
  if (!type || type.name === 'OFF') return [];
  const n = type.name === 'USER' ? (x.p || []).length : type.params.length;
  return [...Array.from({ length: n }, (_, k) => at + 'P' + (k + 1)).filter((_, k) => !M.LABS[type.name]?.fields[k]?.[3]), at + 'MIX', ...(/** @type {any} */ (type).keyed ? [at + 'KEY HP'] : [])];
});
M.destsIn = group => M.DESTS.filter(x => x.group === group);
M.MOD_GROUPS = M.DEST_GROUPS.filter(g => !M.LANE_ONLY.includes(g)).map(g => ({ id: g, name: M.DEST_GROUP_NAMES[g] || g, dsts: M.destsIn(g).map(x => x.id) }));
M.modGroupOf = dst => { const id = M.destId(dst); return M.MOD_GROUPS.findIndex(x => x.dsts.includes(id)); }; // -1: OFF
// a destination's label in its group ('OP A FINE' in OP A: 'FINE')
M.destShort = id => { const d = M.destOf(id); return d && d.group && id.startsWith(d.group + ' ') ? id.slice(d.group.length + 1) : id; };
// Song version 3: a pattern's lanes [{dst, vals (0..127 a step, -1 holds), play, on}]. dst: one of M.LANES' ids (as the screen's
// schema names them, S.LANE.DSTS), or a mangle's parameter: 'MANGLE <index> <param id>' ('MANGLE 0 hits'). A perform parameter's lane writes the value (0..127 over
// its range; a perform move shifts it from there); TABLE X/Y/Z, FM, BEND and VOWEL move the voice about its own; VELOCITY
// sets the velocity of the notes on its steps (before the mangles); a mangle's parameter takes the value where the bar starts.
M.ARTICULATIONS = [
  ['HAMMER STRIKE','Hammer','strings'], ['STRING PLUCK','Pluck','strings'],
  ['CONTACT HARDNESS','Hardness','strings'], ['PICKUP POSITION','Pickup position','pickup'],
  ['BOW PRESSURE','Bow pressure','arco','pos'], ['BOW SPEED','Bow speed','arco','posZ'],
  ['CONTACT POINT','Contact point','contact','posY'], ['CONTACT DAMPING','Damping','damped','damp'],
  ['REED BANK','Air direction','free','posZ'], ['REED GAP','Reed gap','free','posY'],
  ['HAND STRIKE','Strike','hand','pos'], ['HEAD PRESSURE','Head pressure','skin','posZ'],
  ['HAND ROLL','Roll','skin','snap'], ['SHAKE ENERGY','Shake','loose','snap'],
  ['WIND BREATH','Breath','both','pos'], ['EMBOUCHURE','Embouchure','both','posY'],
  ['WIND TONGUE','Tongue','both','cons'], ['VIBRATO','Vibrato','both'],
  ['WIND GROWL','Growl','WIND','snap'], ['SLIDE','Slide','trombone'],
  ['FLUTTER','Flutter','BRASS','breath'], ['BRASS MUTE','Mute','BRASS','snap'],
  ['SUSTAIN PEDAL','Sustain','PIANO'], ['SOSTENUTO','Sostenuto','PIANO'], ['SOFT PEDAL','Soft pedal','PIANO']
].map(([id,label,family,field])=>({id,label,family,field}));
M.LANES = [
  { id: 'VELOCITY' }, { id: 'LEVEL', perform: 'LEVEL' }, { id: 'PAN', perform: 'PAN' }, { id: 'CUTOFF', perform: 'CUTOFF' },
  { id: 'RESONANCE', perform: 'RES' }, { id: 'DRIVE', perform: 'DRIVE' }, { id: 'ENV', perform: 'ENV' }, { id: 'DECAY', perform: 'DECAY' },
  { id: 'AGE', perform: 'AGE' }, { id: 'SEND A', perform: 'SENDA' }, { id: 'SEND B', perform: 'SENDB' }, { id: 'SEND C', perform: 'SENDC' },
  { id: 'TABLE X' }, { id: 'TABLE Y' }, { id: 'TABLE Z' }, { id: 'FM AMOUNT' }, { id: 'BEND' }, { id: 'VOWEL' },
  { id: 'EQ LOW', perform: 'EQLO' }, { id: 'EQ MID', perform: 'EQMID' }, { id: 'EQ MID FREQ', perform: 'EQMIDF' }, { id: 'EQ HIGH', perform: 'EQHI' },
  ...M.ARTICULATIONS,
];
M.LANE_PLAY = ['LOOP', 'ONCE', 'PINGPONG']; // every pass; the first pass after launch, then its last value; forward, then back
// a lane's value at a step in a pass (-1 none), as the engine plays it
M.laneIndex = (lane, local, pass, len) => {
  const n=lane.vals?.length, tick=pass*len+local;
  if (!n || local<0 || len<=0) return -1;
  const cycle=Math.floor(tick/n);
  if (lane.play==='ONCE' && cycle>0) {
    for (let i=n-1;i>=0;i--) if (lane.vals[i]>=0) return i;
    return -1;
  }
  return lane.play==='PINGPONG' && cycle%2 ? n-1-tick%n : tick%n;
};
M.laneValue = (lane,local,pass,len) => lane.vals?.[M.laneIndex(lane,local,pass,len)]??-1;
M.FX_TYPES = ['OFF', 'VERBLAB', 'DELAYLAB', 'MODLAB', 'FUZZLAB', 'LIMITLAB',
  'FILTERLAB', 'FREQLAB', 'PITCHLAB', 'BEATLAB'];
M.FX_PARAMS = { OFF: ['', '', '', ''] };
/** @type {(id: string, label: string, def: number, o?: { list?: string[], outside?: boolean }) => ParamDef} */
const q_ = (id, label, def, o) => Object.assign({ id, label, min: 0, max: o && o.list ? o.list.length - 1 : 100, def }, o || {});
M.FX_PARAM_DEFS = {};
M.REVERB_FX = ['VERBLAB'];
M.isReverbFx = type => M.REVERB_FX.includes(/** @type {string} */ (type));
// What an effect costs (22.8): cycles a sample, as the engine prices them (Model.cpp FX_COST, INS_COST)
M.FX_COST = { OFF: 0 };
M.INS_COST = {
  "OFF": 0,
  "LAUGH TRACK": 160,
  "USER": 0,
  "EXT HW": 0,
  "WEATHER": 224,
  "ADVANCE NOTICE": 300,
};
/** the effects' load in words: of the song's limit, or in cycles where there is none @param {{ load: number, cap: number }} d */
M.dspText = d => d.cap >= M.BUDGET.effects ? d.load + ' CYC' : Math.round(d.load / d.cap * 100) + '%';
// Match lab::cost. Modulation cannot change the choice of parts.
M.pitchDelay = p => {
  for(let k=9;k<81;k+=9) {
    const id=Math.round(Math.fround(p?.[k]??(k===9?11:0))*.09);
    if(id===4 || (id>=1 && id<=3 && Math.fround(p?.[k+4]??0)<(id===2?37.5:12.5))) return 55;
  }
  return 0;
};
M.labCost = (type, p) => {
  if(type==='LOOPLAB') return M.INS_COST.LOOPLAB;
  const { matrix, sources, fields } = M.LABS[type], filter = M.LABS[type].kind === 'filter', dynamics = M.LABS[type].kind === 'dynamics';
  const at = (/** @type {number} */ k) => Math.fround(p?.[k] ?? fields[k][2]);
  const eq=type==='FREQLAB', delay=type==='DELAYLAB';
  if(p && p.some((/** @type {number} */ v)=>!Number.isFinite(v))) return Infinity;
  // A depth may feed another depth. Walk each chain before admitting a wire.
  for (let row=0;row<32;row++) {
    let seen=0;
    for(let i=row;i>=0 && i<32;) {
      const k=matrix+3*i, code=Math.trunc(Math.fround(at(k)+.5));
      if(!(code%8) || code>=64) break;
      if(seen & (1<<i)) return Infinity;
      seen|=1<<i;
      i=Number.isInteger(at(k+1))?at(k+1)-64:-1;
    }
  }
  const space=type==='VERBLAB';
  const motion=type==='MODLAB';
  const pitch=type==='PITCHLAB';
  const beat=type==='BEATLAB';
  if(eq || delay || space || motion || pitch || beat) {
    let total=eq?80:156, slots=0, predict=0, smooth=0;
    if(space) {
      total=M.LABS.VERBLAB.geometry.prices[Math.round(at(4)*11/100)];
      let used=0;
      for(let i=9;i<49;i+=5) {
        const id=Math.round(at(i)*9/100);
        if(!id) continue;
        if(used & (1<<id)) return Infinity;
        used|=1<<id;
        total+=M.LABS.VERBLAB.geometry.parts[id];
      }
    }
    if(beat) {
      total=90;
      let seen=0;
      for(let i=9;i<sources;i+=7) {
        const id=Math.round(at(i)*.12);
        if((id===5 || id>=11) && (seen & (1<<id))) return Infinity;
        seen|=1<<id;
        total+=M.LABS.BEATLAB.geometry.parts[id];
      }
    }
    if(pitch) {
      total=M.pitchDelay(p)?420:24;
      for(let i=9;i<sources;i+=9) {
        const id=Math.round(at(i)*.09);
        total+=M.LABS.PITCHLAB.geometry.parts[id];
        if(id===3 && Math.round(at(i+4)*.04)===3) total+=240;
      }
    }
    if(motion) {
      total=64;
      for(let i=9;i<sources;i+=10) {
        const id=Math.round(at(i)*12/100);
        if(id) total+=M.LABS.MODLAB.geometry.parts[id]+(at(i+1)>=25?96:0);
      }
    }
    if(eq && at(4)>=50) { slots=3; total+=205; }
    if(!space && !motion && !pitch && !beat) for(let i=9;i<sources;i+=eq?10:5) {
      const id=Math.round(at(i)*(eq?13:3)/100);
      if(!id) continue;
      ++slots;
      if(delay) {
        total+=id===1?84:36;
        if(Math.round(at(matrix+101+(i-9)/5)*.06)) total+=36;
      }
      else if(id===12) {total+=154; ++predict;}
      else if(id===13) {total+=108; ++smooth;}
      else total+=id===6 || id===9?200:120;
    }
    if(eq && (slots>8 || predict>1 || smooth>1)) return Infinity;
    if(delay) for(let j=5;j<9;j++) if(Math.round(at(j)*.06)) total+=36;
    let ear=false;
    for(let r=matrix;r<matrix+96;r+=3) if(at(r)>=.5) {
      const code=Math.round(at(r));
      if(code<64 && code%8 && (code%8>=5 || code>=40)) ear=true;
      total+=4;
    }
    return total+(ear?91:0);
  }
  let total = (dynamics ? 130 + (at(matrix+97)>=50?300:0) : filter ? 124 : 204) + 64 * Math.max(0, Math.round(at(4) * (dynamics ? 2 : filter ? 2 : 4) / 100) - 1);
  if(dynamics && at(4)>=75) total+=64;
  for (let k = 9; k < sources; k += 7) {
    const kind = Math.round(at(k) * (dynamics ? 7 : filter ? 57 : 28) / 100);
    if (kind) total += dynamics ? 160 : filter ? (kind <= 4 ? 106 : 340) : (kind === 12 || kind === 13 || kind === 16 || kind === 17) ? 460 : 280;
  }
  let ear=!dynamics && at(3)!==50;
  for (let k=matrix;k<matrix+96;k+=3) if(at(k)>=.5) {
    total+=4;
    const code=Math.round(at(k));
    if(code<64 && code%8 && (code%8>=5 || code>=40 || (!dynamics && Math.round(at(k+1))===3))) ear=true;
  }
  if(ear) total+=91;
  return total;
};
M.insertCost = (song, x) => { if (x?.type && M.LABS[x.type]) return M.labCost(x.type, x.p); if (!x || x.type !== 'USER') return M.INS_COST[/** @type {string} */ ((x || {}).type)] || 0; const m = ((song && song.micro) || [])[x.prog == null ? -1 : x.prog]; return m && !m.error && (m.cost || 0) > 0 ? m.cost || 0 : 0; };
// {load, bypassed, fits: [track][slot]}: the buses' first, then each insert in track order while it fits (the engine's dspLoad)
M.dspLoad = song => {
  let load = 0, bypassed = 0;
  const buses = (song.buses || []).slice(0, M.MAX_BUSES), lim = /** @type {any} */ (song).limits, cap = (lim && lim.effects) || M.BUDGET.effects;
  [...buses, song.mix || {}].forEach(g => (g.inserts || []).forEach((/** @type {any} */ x) => { if (x && x.on !== 0 && x.type && x.type !== 'OFF') load += M.insertCost(song, x); }));
  const fits = (song.tracks || []).slice(0, M.MAX_TRACKS || 8).map(t => (t.inserts || []).map(x => {
    const on = x && x.on !== 0 && x.type && x.type !== 'OFF', c = on ? M.insertCost(song, x) : 0, ok = load + c <= cap;
    if (on && !ok) ++bypassed; if (ok) load += c; return ok; }));
  return { load, cap, bypassed, fits };
};
// What sync means for a slot: 'ECHO' (div indexes ECHO_SYNC; synced by default), 'RATE' (div indexes RATE_SYNC), or none
M.ECHO_SYNC = ['1/16', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2', '1 BAR']; // echo times when synced
const ECHO_BEATS = [0.25, 1 / 3, 0.5, 0.75, 2 / 3, 1, 1.5, 2, 4];
// The longest time each effect's store holds, in seconds at 48 kHz. One in time with the song that is longer halves until
// it fits, and stays in step (src/stellate88/Tempo.h, beatFits)
const HOLDS = { BEATLAB:5.4 };
/** what a length of the song comes out as in an effect at a tempo: its own name, or a half, a quarter... of it
 * @param {string} type @param {string} name of the length: '1/4 DOT' @param {number} bpm @param {number[]} [p] the effect's settings */
M.heldTime = (type, name, bpm, p) => {
  const [, over, under, bar, more] = /^(\d+)(?:\/(\d+))?( BARS?)?(.*)$/.exec(name) || [], long = Number(over) / Number(under || 1); // (of a bar of four)
  const most = HOLDS[/** @type {keyof typeof HOLDS} */ (type)]; if (!most || !long || !under && !bar) return name;
  const secs = long * (more === ' T' ? 2 / 3 : more === ' DOT' ? 1.5 : 1) * 240 / M.bpmIn(bpm);
  let n = 1; while (secs / n > most * (1 + 1e-9)) n *= 2;
  const now = long / n; return n === 1 ? name : now >= 1 ? now + (now > 1 ? ' BARS' : ' BAR') : '1/' + 1 / now + more;
};
M.RATE_SYNC = ['4 BARS', '2 BARS', '1 BAR', '1/2', '1/4', '1/8', '1/16', '1/32']; // synced modulation, inserts
// DSP-88 inserts: as many as a track is given (track.inserts), in series before its level and sends. p: 4 numbers; a
// param with a list stores the index; on: 0 bypasses one.
const RATES = M.RATE_SYNC;
// KIND: the shelf it stands on, in the rack's drawer of modules as in the presets (os/core/rack-fx.js)
M.INSERT_TYPES = [
  { name: 'OFF', params: [] },
];
// LAUGH TRACK synthesizes an audience on downbeats or drops (section 37.1, Doomed.cpp).
{
  M.DOOMED = {
    'LAUGH TRACK': { kind: 'rhythm', help: 'A STUDIO AUDIENCE: ON THE DOWNBEATS, OR ON THE DROPS', params: [
      q_('on', 'ON', 1, { list: ['EVERY BAR', '4 BARS', 'DROPS'] }), q_('crowd', 'CROWD', 50), q_('chance', 'CHANCE', 60), q_('level', 'LEVEL', 50)] },
  };
  for (const [name, d] of Object.entries(M.DOOMED)) M.INSERT_TYPES.push(Object.assign({ name }, d));
}
// USER (section 49): a program in the DSP-88's microcode, the song's own (song.micro[prog]: DESIGN makes them); its four
// knobs are the program's (its knobs' names), its price the program's
// (49.4) its KEY the program's second input (BSIDE), picked as a VOCODER's: a track, or NONE
M.INSERT_TYPES.push({ name: 'USER', key: true, help: 'YOUR OWN EFFECT: A PROGRAM IN THE DSP-88\'S MICROCODE, MADE ON DESIGN', params: ['P1', 'P2', 'P3', 'P4'].map(n => ({ id: n.toLowerCase(), label: n, min: 0, max: 100, def: 50 })) });
/** a filter's settings that do something: SHAPE only where the type has one, RESONANCE not on a slope or a tilt */
M.filterUses = (/** @type {number} */ type, /** @type {string} */ id) => id === 'shape' ? !!(M.FILTER_LIB[type] || [])[3] : id === 'res' ? !['LOW 6', 'TILT', 'SLOPE', 'LED 12'].includes(M.FILTERS[type]) : id !== 'cutoff' || M.FILTERS[type] !== 'LED 12';
/** where SHAPE starts in a mode whose middle does nothing, so that choosing it is heard: a lift, a brighter tilt, a flange; null elsewhere */
M.shapeStart = (/** @type {number} */ mode) => (/** @type {Record<string, number>} */ ({ PEAK: 75, TILT: 70, FLANGE: 80 }))[M.FILTERS[mode + 1]] ?? null;
/** whether an insert's setting does something in the mode it is in */
M.insertUses = () => true;
// the library inserts (section 71, src/stellate88/FxLib.cpp): rebuilt from published methods
{
  const DIVS = ['1/16', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2', '1 BAR'];
  M.LIB_INSERTS = {
    'EXT HW': { idle: true, help: 'AN EFFECT OUTSIDE THE COMPUTER. NOTHING IS SENT OUT YET: THE SOUND PASSES AS IT IS', params: [
      q_('send', 'SEND', 50), q_('return', 'RETURN', 50), q_('phase', 'PHASE', 0, { list: ['NORM', 'INV'] }), q_('trim', 'TRIM', 50)] },
  };
  for (const [name, d] of Object.entries(M.LIB_INSERTS)) M.INSERT_TYPES.push(Object.assign({ name }, d));
}
{
  const words = /** @type {any} */ (window).S88L10n;
  // Each word by its whole id, so that a tool that reads this file finds it (docs/LANGUAGES.md).
  const ids = [
    ['wind', 'weather-wind'], ['rain', 'weather-rain'], ['fog', 'weather-fog'], ['thunder', 'weather-thunder'],
    ['distance', 'weather-distance'], ['step', 'weather-step'],
  ];
  M.INSERT_TYPES.push({
    name: 'WEATHER', mix: 65, help: words?.t('weather-about') || 'WEATHER',
    params: ids.map(([id, said], k) => ({
      id, label: words?.t(said) || id,
      min: 0, max: k === 4 ? 1 : k === 5 ? 2 : 100, def: [26, 60, 42, 48, 1, 1][k],
      ...(k === 4 ? { list: ['1 s', '2 s'] } : k === 5 ? { list: ['1/4', '1/8', '1/16'] } : {}),
    })),
  });
  // (EARLY in sixteenths of a beat, src/stellate88/AdvanceNotice.h)
  M.INSERT_TYPES.push({
    name: 'ADVANCE NOTICE', kind: 'time', mix: 100,
    get help() { return /** @type {any} */ (window).S88L10n?.t('notice-about') || 'Advance Notice'; },
    params: [['early', 'notice-early'], ['damage', 'notice-damage'], ['water', 'notice-water'], ['tone', 'notice-tone'], ['soft', 'notice-soft'], ['level', 'notice-level']].map(([id, key], i) => ({
      id, min: i ? 0 : 1, max: i ? 100 : 64, def: [8, 55, 35, 50, 40, 50][i],
      get label() { return /** @type {any} */ (window).S88L10n?.t(key) || id; },
    })),
  });
}
// SPL LABS BEGIN (generated by tools/spl_labs.mjs)
M.LABS = {"FUZZLAB":{"stride":7,"count":4,"kind":"drive","key":"fuzzlab-about","mix":65,"cost":575,"orders":23,"sources":37,"matrix":60,"presets":[{"name":"Warm the take","folder":"basics","about":"Hear the Tape stage on its own."},{"name":"Mix polish","folder":"basics","about":"Follow the signal from Tape → Air."},{"name":"Keep the bottom","folder":"basics","about":"Tube on middle frequencies · Low on middle frequencies."},{"name":"Kit together","folder":"basics","about":"Follow the signal from Tube → Punch → Glue."},{"name":"Broken speaker","folder":"basics","about":"Follow the signal from High → Starve → Speaker → Soft."},{"name":"Answer the pluck","folder":"basics","about":"Hear the Soft stage on its own."},{"name":"Snare wire","folder":"basics","about":"Diode on middle frequencies."},{"name":"Room microphones","folder":"basics","about":"Balance Tape → Punch against Hard."},{"name":"Three guitars","folder":"basics","about":"Follow the signal from Twin → Speaker."},{"name":"Open combo","folder":"basics","about":"Follow the signal from Amp → Speaker → Soft."},{"name":"Keys on old tape","folder":"basics","about":"Follow the signal from Oxide → Wear."},{"name":"Glass bell","folder":"basics","about":"Air on middle frequencies."},{"name":"Soft edge","folder":"basics","about":"Soft on middle frequencies · Low on middle frequencies."},{"name":"Pinched gate","folder":"basics","about":"Hear the Starve stage on its own."},{"name":"Coupled pair","folder":"basics","about":"Hear the Twin stage on its own."},{"name":"Reactive pair","folder":"basics","about":"Hear the Circuit stage on its own."},{"name":"Bright air","folder":"basics","about":"Hear the Air stage on its own."},{"name":"Bass growl","folder":"basics","about":"Hear the Growl stage on its own."},{"name":"Fold back","folder":"basics","about":"Follow the signal from Fold → Low."},{"name":"One side","folder":"basics","about":"Follow the signal from Half → Low."},{"name":"Old converter","folder":"basics","about":"Follow the signal from Crusher → Low."},{"name":"Small radio","folder":"basics","about":"Follow the signal from High → Hard → Low."},{"name":"Worn groove","folder":"basics","about":"Follow the signal from Wear → Oxide."},{"name":"Side warmth","folder":"basics","about":"Hear the Tape stage on its own."},{"name":"Small tube desk","folder":"layers","about":"A soft knee feeds a tube and tape in series. The input follower lets hard hits reach the tape."},{"name":"Two guitar cabinets","folder":"layers","about":"One branch runs through an amp and speaker. The other rounds off a hard clip before the branches meet."},{"name":"Four band console","folder":"layers","about":"Tape warms the low band. Diodes and a tube color the middle while air rides the top."},{"name":"Turn the fold","folder":"motion","about":"A triangle changes the symmetry of a fold. A low-pass stage and glue tame its sharpest turns."},{"name":"Staircase keys","folder":"motion","about":"A square wave switches step depth. Filter out the lowest edge before the worn tape stage."},{"name":"Half and whole","folder":"motion","about":"A saw crossfades two rectifiers. An independent wave changes the weight of the low octave."},{"name":"Transient glass","folder":"touch","about":"A fast envelope catches the bright edge. A slower one shifts weight toward the oxide after the punch."},{"name":"Starved pickup","folder":"touch","about":"Hard plucks starve the first stage. A twin circuit and speaker round off the brittle tail."},{"name":"Bass under pressure","folder":"touch","about":"Leave the lowest band clean. A follower pushes the upper growl and relaxes the last compressor."},{"name":"Dust on the reel","folder":"interplay","about":"A slow wave moves the noise behind tape. Loud input fades the noise back while increasing the wear."},{"name":"Circuit in the loop","folder":"interplay","about":"A gate opens the polynomial stage. The polynomial stage bends the circuit output before the speaker."},{"name":"Broken harmonics","folder":"interplay","about":"The upper band passes through a fractal bend and crusher. Loud notes deepen the trim sweep above the clean lows."}],"mixes":[65,25,75,65,12,42,20,65,10,20,65,41,24,32,29,41,47,56,15,32,36,13,41,65,31,33,34,16,22,33,33,19,33,35,20,19],"fields":[["DRIVE","Drive",37.5,0],["TONE","Tone",50,0],["BITE","Bite",54,0],["TOUCH","Touch",56,0],["JOIN","Routing",0,1],["CUT","Split",39,0],["BALANCE","Balance",50,0],["MID","Middle",50,0],["TOP","Top",60,0],["KIND1","Part 1",7,1],["BAND1","Band",0,1],["AMOUNT1","Amount",0,0],["LEAN1","Lean",50,0],["WEIGHT1","Drive weight",100,0],["BLEND1","Blend",100,0],["LEVEL1","Level",50,0],["KIND2","Part 2",0,1],["BAND2","Band",0,1],["AMOUNT2","Amount",0,0],["LEAN2","Lean",50,0],["WEIGHT2","Drive weight",0,0],["BLEND2","Blend",100,0],["LEVEL2","Level",50,0],["KIND3","Part 3",0,1],["BAND3","Band",0,1],["AMOUNT3","Amount",0,0],["LEAN3","Lean",50,0],["WEIGHT3","Drive weight",0,0],["BLEND3","Blend",100,0],["LEVEL3","Level",50,0],["KIND4","Part 4",0,1],["BAND4","Band",0,1],["AMOUNT4","Amount",0,0],["LEAN4","Lean",50,0],["WEIGHT4","Drive weight",0,0],["BLEND4","Blend",100,0],["LEVEL4","Level",50,0],["RATE1","Rate 1",46,0],["WAVE1","Wave 1",0,1],["PHASE1","Phase 1",0,0],["RATE2","Rate 2",46,0],["WAVE2","Wave 2",0,1],["PHASE2","Phase 2",0,0],["RATE3","Rate 3",46,0],["WAVE3","Wave 3",0,1],["PHASE3","Phase 3",0,0],["RATE4","Rate 4",46,0],["WAVE4","Wave 4",0,1],["PHASE4","Phase 4",0,0],["RISE1","Rise 1",24,0],["FALL1","Fall 1",58,0],["RISE2","Rise 2",24,0],["FALL2","Fall 2",58,0],["ATTACK","Rise",30,0],["RELEASE","Fall",46,0],["INPUT","Input",50,0],["OUTPUT","Output",50,0],["SAFE","Safe clip",100,1],["EVEN","Even",100,1],["ORDER","Order",0,1],["SRC1","Source 1",0,1],["DST1","Target 1",0,1],["DEPTH1","Depth 1",50,0],["SRC2","Source 2",0,1],["DST2","Target 2",0,1],["DEPTH2","Depth 2",50,0],["SRC3","Source 3",0,1],["DST3","Target 3",0,1],["DEPTH3","Depth 3",50,0],["SRC4","Source 4",0,1],["DST4","Target 4",0,1],["DEPTH4","Depth 4",50,0],["SRC5","Source 5",0,1],["DST5","Target 5",0,1],["DEPTH5","Depth 5",50,0],["SRC6","Source 6",0,1],["DST6","Target 6",0,1],["DEPTH6","Depth 6",50,0],["SRC7","Source 7",0,1],["DST7","Target 7",0,1],["DEPTH7","Depth 7",50,0],["SRC8","Source 8",0,1],["DST8","Target 8",0,1],["DEPTH8","Depth 8",50,0],["SRC9","Source 9",0,1],["DST9","Target 9",0,1],["DEPTH9","Depth 9",50,0],["SRC10","Source 10",0,1],["DST10","Target 10",0,1],["DEPTH10","Depth 10",50,0],["SRC11","Source 11",0,1],["DST11","Target 11",0,1],["DEPTH11","Depth 11",50,0],["SRC12","Source 12",0,1],["DST12","Target 12",0,1],["DEPTH12","Depth 12",50,0],["SRC13","Source 13",0,1],["DST13","Target 13",0,1],["DEPTH13","Depth 13",50,0],["SRC14","Source 14",0,1],["DST14","Target 14",0,1],["DEPTH14","Depth 14",50,0],["SRC15","Source 15",0,1],["DST15","Target 15",0,1],["DEPTH15","Depth 15",50,0],["SRC16","Source 16",0,1],["DST16","Target 16",0,1],["DEPTH16","Depth 16",50,0],["SRC17","Source 17",0,1],["DST17","Target 17",0,1],["DEPTH17","Depth 17",50,0],["SRC18","Source 18",0,1],["DST18","Target 18",0,1],["DEPTH18","Depth 18",50,0],["SRC19","Source 19",0,1],["DST19","Target 19",0,1],["DEPTH19","Depth 19",50,0],["SRC20","Source 20",0,1],["DST20","Target 20",0,1],["DEPTH20","Depth 20",50,0],["SRC21","Source 21",0,1],["DST21","Target 21",0,1],["DEPTH21","Depth 21",50,0],["SRC22","Source 22",0,1],["DST22","Target 22",0,1],["DEPTH22","Depth 22",50,0],["SRC23","Source 23",0,1],["DST23","Target 23",0,1],["DEPTH23","Depth 23",50,0],["SRC24","Source 24",0,1],["DST24","Target 24",0,1],["DEPTH24","Depth 24",50,0],["SRC25","Source 25",0,1],["DST25","Target 25",0,1],["DEPTH25","Depth 25",50,0],["SRC26","Source 26",0,1],["DST26","Target 26",0,1],["DEPTH26","Depth 26",50,0],["SRC27","Source 27",0,1],["DST27","Target 27",0,1],["DEPTH27","Depth 27",50,0],["SRC28","Source 28",0,1],["DST28","Target 28",0,1],["DEPTH28","Depth 28",50,0],["SRC29","Source 29",0,1],["DST29","Target 29",0,1],["DEPTH29","Depth 29",50,0],["SRC30","Source 30",0,1],["DST30","Target 30",0,1],["DEPTH30","Depth 30",50,0],["SRC31","Source 31",0,1],["DST31","Target 31",0,1],["DEPTH31","Depth 31",50,0],["SRC32","Source 32",0,1],["DST32","Target 32",0,1],["DEPTH32","Depth 32",50,0],["CHANNEL","Channel",0,1],["RETURN","Return",0,0],["TUNE","Tune",78,0],["POLARITY","Polarity",0,1]]},"FILTERLAB":{"stride":7,"count":2,"kind":"filter","key":"filterlab-about","mix":100,"cost":336,"orders":1,"sources":23,"matrix":46,"presets":[{"name":"Open sweep","folder":"basics","about":"Follow the signal from Low → High."},{"name":"Soft hands","folder":"basics","about":"Hear the Single stage on its own."},{"name":"Talking bass","folder":"basics","about":"Follow the signal from Vowel → Acid."},{"name":"Two hands","folder":"basics","about":"Balance Low against High."},{"name":"Pedal down","folder":"basics","about":"Hear the Band stage on its own."},{"name":"Plucked keys","folder":"basics","about":"Hear the Pluck stage on its own."},{"name":"Low growl","folder":"basics","about":"Follow the signal from Diode → High."},{"name":"Sweep the hats","folder":"basics","about":"Morph on high frequencies."},{"name":"Thin radio","folder":"basics","about":"Follow the signal from Band → Low 24."},{"name":"Nasal lead","folder":"basics","about":"Hear the Throat stage on its own."},{"name":"Hollow keys","folder":"basics","about":"Hear the Comb + stage on its own."},{"name":"Slow rise","folder":"basics","about":"Hear the Ladder stage on its own."},{"name":"Single filter","folder":"basics","about":"Hear the Low stage on its own."},{"name":"Sweep in time","folder":"basics","about":"Hear the Low stage on its own."},{"name":"Vowel center","folder":"basics","about":"Hear the Vowel stage on its own."},{"name":"Four poles","folder":"basics","about":"Hear the Ladder stage on its own."},{"name":"Ducking chords","folder":"basics","about":"Hear the OTA stage on its own."},{"name":"Ringing teeth","folder":"basics","about":"Hear the Comb − stage on its own."},{"name":"Steep window","folder":"basics","about":"Follow the signal from Steep → High 24."},{"name":"Flat","folder":"basics","about":"Both filters are off. Turn either one on to compare it with the dry signal."},{"name":"Cut through the slope","folder":"layers","about":"A moving notch clears space inside the sloping response. The second wave slowly tilts the slope."},{"name":"Poles in parallel","folder":"layers","about":"Two parallel slopes share a cutoff. A quiet sweep moves the double filter against the pole bank."},{"name":"Clipped brass","folder":"layers","about":"A small amount of scream feeds a gentler clip. The follower pulls down the second stage on accents."},{"name":"Console and fold","folder":"layers","about":"Keep the chip tone below the split. The fold works on the upper band with its own slow sweep."},{"name":"Narrow window","folder":"layers","about":"A steep band-pass picks out a line. The twin filter widens it on the other parallel branch."},{"name":"Light through glass","folder":"motion","about":"A triangle changes the first filter shape. The light second stage sweeps in the opposite direction."},{"name":"Rings in orbit","folder":"motion","about":"One wave moves the ringing branch while an independent rate changes the blend of the coupled filter."},{"name":"Stepped spectrum","folder":"motion","about":"A square wave switches the crushed cutoff. A slower saw changes the FM shape behind it."},{"name":"Bell and balance","folder":"motion","about":"Tilt the spectrum around a slowly wandering bell. The two rates keep the emphasis from repeating too soon."},{"name":"Crossing phase","folder":"motion","about":"The phaser and flanger sweep past each other on separate branches. The balance swings as they meet."},{"name":"Ripple at the rim","folder":"touch","about":"The first envelope opens the resonant filter. Hold the note to introduce more ripple from the upper branch."},{"name":"Tight then clean","folder":"touch","about":"The elliptic branch sharpens the onset. The slower envelope shifts the balance toward the clean response."},{"name":"Round the pick","folder":"touch","about":"Level opens the rounded first stage. A second filter takes a little edge off the loudest picks."},{"name":"Two floors","folder":"touch","about":"The lower filter follows the key. The upper tandem responds to playing level above a fixed crossover."},{"name":"Field on attack","folder":"touch","about":"The field shape responds to input level. The slower gate envelope opens the second filter behind it."},{"name":"Round bass focus","folder":"interplay","about":"An envelope deepens the sweep of the paired low filter while the state filter tracks loud accents."},{"name":"Bright logic","folder":"interplay","about":"A slow wave lifts the high pair on strong notes. The logic branch moves against it on held notes."},{"name":"Silver lining","folder":"interplay","about":"A clean low split anchors the wild upper filter. A second wave opens and narrows the high sweep."},{"name":"Inside out","folder":"interplay","about":"A pair of opposing sweeps moves the inverter and ladder branches. The follower favors the ladder on accents."},{"name":"Blooming bank","folder":"interplay","about":"The lead filter opens quickly. Hold the key to let the last bank move more widely behind it."}],"mixes":[72,100,59,100,59,78,75,58,76,68,65,67,38,44,55,71,70,68,68,100,69,73,55,45,56,57,43,42,72,56,49,66,62,58,52,66,44,51,55,62],"fields":[["CUTOFF","Cutoff",65.1414,0],["RESONANCE","Resonance",35,0],["DRIVE","Drive",0,0],["FOLLOW","Follow",50,0],["JOIN","Routing",0,1],["CUT","Split",39,0],["BALANCE","Balance",50,0],["MID","Middle",50,0],["TOP","Top",60,0],["KIND1","Filter 1",2,1],["BAND1","Band",0,1],["OFFSET1","Offset",50,0],["EDGE1","Res offset",50,0],["SHAPE1","Shape",50,0],["BLEND1","Blend",100,0],["LEVEL1","Level",50,0],["KIND2","Filter 2",4,1],["BAND2","Band",100,1],["OFFSET2","Offset",18.06843,0],["EDGE2","Res offset",37.5,0],["SHAPE2","Shape",50,0],["BLEND2","Blend",100,0],["LEVEL2","Level",50,0],["RATE1","Rate 1",46,0],["WAVE1","Wave 1",0,1],["PHASE1","Phase 1",0,0],["RATE2","Rate 2",46,0],["WAVE2","Wave 2",0,1],["PHASE2","Phase 2",0,0],["RATE3","Rate 3",46,0],["WAVE3","Wave 3",0,1],["PHASE3","Phase 3",0,0],["RATE4","Rate 4",46,0],["WAVE4","Wave 4",0,1],["PHASE4","Phase 4",0,0],["RISE1","Rise 1",24,0],["FALL1","Fall 1",58,0],["RISE2","Rise 2",24,0],["FALL2","Fall 2",58,0],["ATTACK","Rise",30,0],["RELEASE","Fall",46,0],["INPUT","Input",50,0],["OUTPUT","Output",50,0],["SAFE","Safe clip",100,1],["EVEN","Even",0,1],["ORDER","Order",0,1],["SRC1","Source 1",0,1],["DST1","Target 1",0,1],["DEPTH1","Depth 1",50,0],["SRC2","Source 2",0,1],["DST2","Target 2",0,1],["DEPTH2","Depth 2",50,0],["SRC3","Source 3",0,1],["DST3","Target 3",0,1],["DEPTH3","Depth 3",50,0],["SRC4","Source 4",0,1],["DST4","Target 4",0,1],["DEPTH4","Depth 4",50,0],["SRC5","Source 5",0,1],["DST5","Target 5",0,1],["DEPTH5","Depth 5",50,0],["SRC6","Source 6",0,1],["DST6","Target 6",0,1],["DEPTH6","Depth 6",50,0],["SRC7","Source 7",0,1],["DST7","Target 7",0,1],["DEPTH7","Depth 7",50,0],["SRC8","Source 8",0,1],["DST8","Target 8",0,1],["DEPTH8","Depth 8",50,0],["SRC9","Source 9",0,1],["DST9","Target 9",0,1],["DEPTH9","Depth 9",50,0],["SRC10","Source 10",0,1],["DST10","Target 10",0,1],["DEPTH10","Depth 10",50,0],["SRC11","Source 11",0,1],["DST11","Target 11",0,1],["DEPTH11","Depth 11",50,0],["SRC12","Source 12",0,1],["DST12","Target 12",0,1],["DEPTH12","Depth 12",50,0],["SRC13","Source 13",0,1],["DST13","Target 13",0,1],["DEPTH13","Depth 13",50,0],["SRC14","Source 14",0,1],["DST14","Target 14",0,1],["DEPTH14","Depth 14",50,0],["SRC15","Source 15",0,1],["DST15","Target 15",0,1],["DEPTH15","Depth 15",50,0],["SRC16","Source 16",0,1],["DST16","Target 16",0,1],["DEPTH16","Depth 16",50,0],["SRC17","Source 17",0,1],["DST17","Target 17",0,1],["DEPTH17","Depth 17",50,0],["SRC18","Source 18",0,1],["DST18","Target 18",0,1],["DEPTH18","Depth 18",50,0],["SRC19","Source 19",0,1],["DST19","Target 19",0,1],["DEPTH19","Depth 19",50,0],["SRC20","Source 20",0,1],["DST20","Target 20",0,1],["DEPTH20","Depth 20",50,0],["SRC21","Source 21",0,1],["DST21","Target 21",0,1],["DEPTH21","Depth 21",50,0],["SRC22","Source 22",0,1],["DST22","Target 22",0,1],["DEPTH22","Depth 22",50,0],["SRC23","Source 23",0,1],["DST23","Target 23",0,1],["DEPTH23","Depth 23",50,0],["SRC24","Source 24",0,1],["DST24","Target 24",0,1],["DEPTH24","Depth 24",50,0],["SRC25","Source 25",0,1],["DST25","Target 25",0,1],["DEPTH25","Depth 25",50,0],["SRC26","Source 26",0,1],["DST26","Target 26",0,1],["DEPTH26","Depth 26",50,0],["SRC27","Source 27",0,1],["DST27","Target 27",0,1],["DEPTH27","Depth 27",50,0],["SRC28","Source 28",0,1],["DST28","Target 28",0,1],["DEPTH28","Depth 28",50,0],["SRC29","Source 29",0,1],["DST29","Target 29",0,1],["DEPTH29","Depth 29",50,0],["SRC30","Source 30",0,1],["DST30","Target 30",0,1],["DEPTH30","Depth 30",50,0],["SRC31","Source 31",0,1],["DST31","Target 31",0,1],["DEPTH31","Depth 31",50,0],["SRC32","Source 32",0,1],["DST32","Target 32",0,1],["DEPTH32","Depth 32",50,0],["CHANNEL","Channel",0,1]]},"LIMITLAB":{"stride":7,"count":3,"kind":"dynamics","key":"limitlab-about","mix":75,"cost":290,"orders":5,"sources":30,"matrix":53,"presets":[{"name":"Level a line","folder":"basics","about":"Hear the Compress stage on its own."},{"name":"Duck the bass","folder":"basics","about":"Hear the Duck stage on its own."},{"name":"Sibilance","folder":"basics","about":"Hear the De-ess stage on its own."},{"name":"Catch peaks","folder":"basics","about":"Only the wet ceiling catches peaks."},{"name":"Three jobs","folder":"layers","about":"Compress the low band, sharpen the middle and de-ess the top. A slow wave moves the upper threshold."},{"name":"Parallel drum room","folder":"layers","about":"The dry attack passes through a gate and punch stage. Mix in the more heavily squeezed branch."},{"name":"Tail catcher","folder":"layers","about":"A swell feeds the compressor. The last stage pulls back sibilance while the wet ceiling holds peaks."},{"name":"Breathing bass","folder":"motion","about":"A rising saw moves the pump threshold. The compressor catches the rebound ahead of a light punch."},{"name":"Two room sizes","folder":"motion","about":"A square wave switches the release between two lengths. A slower triangle blends gate and swell."},{"name":"Kick and shimmer","folder":"motion","about":"Independent waves move the bass and treble compression around a steady middle band."},{"name":"Fingerstyle","folder":"touch","about":"A quick envelope lifts the initial pick. A slower one reduces the sustain into a gentle compressor."},{"name":"Vocal guard","folder":"touch","about":"Strong syllables engage more de-essing before the compressor. Keep the final gate shallow."},{"name":"Keyed bass duck","folder":"touch","about":"Feed a kick to Hears. Duck the lows first and leave the upper attack audible through the parallel path."},{"name":"Push the backbeat","folder":"interplay","about":"A wave leans on the pump. Strong hits deepen it while a slower envelope eases the gate."},{"name":"Room between notes","folder":"interplay","about":"The second envelope fades a triangle into the swell stage. The gate trims the room behind the compressor."},{"name":"Low end stays put","folder":"interplay","about":"A steady bass compressor anchors two moving upper bands. Loud notes widen the middle threshold sweep."}],"mixes":[68,65,81,100,79,64,72,67,55,75,68,82,76,75,61,79],"fields":[["THRESHOLD","Threshold",70,0],["RATIO","Ratio",25,0],["ATTIME","Attack",18,0],["RELTIME","Release",14,0],["JOIN","Routing",0,1],["CUT","Split",39,0],["BALANCE","Balance",50,0],["MID","Middle",50,0],["TOP","Top",60,0],["KIND1","Part",29,1],["BAND1","Band",0,1],["OFFSET1","Threshold offset",50,0],["EDGE1","Ratio factor",50,0],["SHAPE1","Time factor",50,0],["BLEND1","Blend",100,0],["LEVEL1","Level",50,0],["KIND2","Part",0,1],["BAND2","Band",0,1],["OFFSET2","Threshold offset",50,0],["EDGE2","Ratio factor",50,0],["SHAPE2","Time factor",50,0],["BLEND2","Blend",100,0],["LEVEL2","Level",50,0],["KIND3","Part",0,1],["BAND3","Band",0,1],["OFFSET3","Threshold offset",50,0],["EDGE3","Ratio factor",50,0],["SHAPE3","Time factor",50,0],["BLEND3","Blend",100,0],["LEVEL3","Level",50,0],["RATE1","Rate 1",46,0],["WAVE1","Wave 1",0,1],["PHASE1","Phase 1",0,0],["RATE2","Rate 2",46,0],["WAVE2","Wave 2",0,1],["PHASE2","Phase 2",0,0],["RATE3","Rate 3",46,0],["WAVE3","Wave 3",0,1],["PHASE3","Phase 3",0,0],["RATE4","Rate 4",46,0],["WAVE4","Wave 4",0,1],["PHASE4","Phase 4",0,0],["RISE1","Rise 1",24,0],["FALL1","Fall 1",58,0],["RISE2","Rise 2",24,0],["FALL2","Fall 2",58,0],["ATTACK","Rise",30,0],["RELEASE","Fall",46,0],["INPUT","Input",50,0],["OUTPUT","Output",50,0],["SAFE","Safe clip",0,1],["EVEN","Even",0,1],["ORDER","Order",0,1],["SRC1","Source 1",0,1],["DST1","Target 1",0,1],["DEPTH1","Depth 1",50,0],["SRC2","Source 2",0,1],["DST2","Target 2",0,1],["DEPTH2","Depth 2",50,0],["SRC3","Source 3",0,1],["DST3","Target 3",0,1],["DEPTH3","Depth 3",50,0],["SRC4","Source 4",0,1],["DST4","Target 4",0,1],["DEPTH4","Depth 4",50,0],["SRC5","Source 5",0,1],["DST5","Target 5",0,1],["DEPTH5","Depth 5",50,0],["SRC6","Source 6",0,1],["DST6","Target 6",0,1],["DEPTH6","Depth 6",50,0],["SRC7","Source 7",0,1],["DST7","Target 7",0,1],["DEPTH7","Depth 7",50,0],["SRC8","Source 8",0,1],["DST8","Target 8",0,1],["DEPTH8","Depth 8",50,0],["SRC9","Source 9",0,1],["DST9","Target 9",0,1],["DEPTH9","Depth 9",50,0],["SRC10","Source 10",0,1],["DST10","Target 10",0,1],["DEPTH10","Depth 10",50,0],["SRC11","Source 11",0,1],["DST11","Target 11",0,1],["DEPTH11","Depth 11",50,0],["SRC12","Source 12",0,1],["DST12","Target 12",0,1],["DEPTH12","Depth 12",50,0],["SRC13","Source 13",0,1],["DST13","Target 13",0,1],["DEPTH13","Depth 13",50,0],["SRC14","Source 14",0,1],["DST14","Target 14",0,1],["DEPTH14","Depth 14",50,0],["SRC15","Source 15",0,1],["DST15","Target 15",0,1],["DEPTH15","Depth 15",50,0],["SRC16","Source 16",0,1],["DST16","Target 16",0,1],["DEPTH16","Depth 16",50,0],["SRC17","Source 17",0,1],["DST17","Target 17",0,1],["DEPTH17","Depth 17",50,0],["SRC18","Source 18",0,1],["DST18","Target 18",0,1],["DEPTH18","Depth 18",50,0],["SRC19","Source 19",0,1],["DST19","Target 19",0,1],["DEPTH19","Depth 19",50,0],["SRC20","Source 20",0,1],["DST20","Target 20",0,1],["DEPTH20","Depth 20",50,0],["SRC21","Source 21",0,1],["DST21","Target 21",0,1],["DEPTH21","Depth 21",50,0],["SRC22","Source 22",0,1],["DST22","Target 22",0,1],["DEPTH22","Depth 22",50,0],["SRC23","Source 23",0,1],["DST23","Target 23",0,1],["DEPTH23","Depth 23",50,0],["SRC24","Source 24",0,1],["DST24","Target 24",0,1],["DEPTH24","Depth 24",50,0],["SRC25","Source 25",0,1],["DST25","Target 25",0,1],["DEPTH25","Depth 25",50,0],["SRC26","Source 26",0,1],["DST26","Target 26",0,1],["DEPTH26","Depth 26",50,0],["SRC27","Source 27",0,1],["DST27","Target 27",0,1],["DEPTH27","Depth 27",50,0],["SRC28","Source 28",0,1],["DST28","Target 28",0,1],["DEPTH28","Depth 28",50,0],["SRC29","Source 29",0,1],["DST29","Target 29",0,1],["DEPTH29","Depth 29",50,0],["SRC30","Source 30",0,1],["DST30","Target 30",0,1],["DEPTH30","Depth 30",50,0],["SRC31","Source 31",0,1],["DST31","Target 31",0,1],["DEPTH31","Depth 31",50,0],["SRC32","Source 32",0,1],["DST32","Target 32",0,1],["DEPTH32","Depth 32",50,0],["CHANNEL","Channel",0,1],["CEILING","Wet ceiling",0,1],["TOPDB","Ceiling",90,0]]},"FREQLAB":{"stride":10,"count":8,"kind":"eq","key":"freqlab-about","mix":100,"cost":200,"orders":40319,"sources":89,"matrix":112,"presets":[{"name":"Clear mud","folder":"basics","about":"Bell at 280 Hz."},{"name":"Soft air","folder":"basics","about":"Hi shelf at 2680 Hz."},{"name":"Clear side bass","folder":"basics","about":"Lo 24 at 325 Hz → Lo shelf at 144 Hz → Hi shelf at 1782 Hz."},{"name":"Room for the kick","folder":"basics","about":"Bell at 96 Hz."},{"name":"Pull a ring","folder":"basics","about":"Notch at 1453 Hz."},{"name":"Three handles","folder":"basics","about":"Adjust the bass, middle and treble separately with the three-band isolator."},{"name":"Warm the bow","folder":"basics","about":"Tilt at 843 Hz."},{"name":"Bring out the pick","folder":"basics","about":"Bell at 1907 Hz → Bell at 348 Hz."},{"name":"Light left hand","folder":"basics","about":"Lo shelf at 248 Hz."},{"name":"Find the note","folder":"basics","about":"Predict at 280 Hz → Bell at 902 Hz."},{"name":"Round the bells","folder":"basics","about":"Hi shelf at 1665 Hz → Bell at 687 Hz."},{"name":"Thin window","folder":"basics","about":"Lo 48 at 216 Hz → Hi 24 at 4030 Hz."},{"name":"Calm bright hits","folder":"basics","about":"Hi shelf at 2339 Hz."},{"name":"Low drum weight","folder":"basics","about":"Bell at 78 Hz → Bell at 232 Hz."},{"name":"Moving hollow","folder":"basics","about":"Notch at 966 Hz."},{"name":"Quiet center","folder":"basics","about":"Bell at 642 Hz → Hi shelf at 2868 Hz."},{"name":"Desk for a quartet","folder":"layers","about":"Cut low rumble, soften the boxy middle, lift presence and let the high shelf move gently."},{"name":"Side cleanup","folder":"layers","about":"High-pass the sides and keep low warmth in the center. A narrow notch follows the moving side bell."},{"name":"Three near fields","folder":"layers","about":"The isolator splits the input three ways. Two shelves and a bell rebalance it as the middle band breathes."},{"name":"Crossing bells","folder":"motion","about":"Two moving peaks pass in opposite directions between steep low and high cuts."},{"name":"Walking notch","folder":"motion","about":"A saw scans the notch up the spectrum. A second wave tilts the tone around a fixed low shelf."},{"name":"Two radios","folder":"motion","about":"A square wave alternates between two bandwidths. A bell moves slowly inside the passband."},{"name":"Syllable space","folder":"touch","about":"Feed the vocal to Hears. Its consonants dip the presence bell while a shelf adds air above it."},{"name":"Pick then wood","folder":"touch","about":"A quick envelope raises the pick band. A second, slower rise restores low mids behind it."},{"name":"Tame the edge","folder":"touch","about":"Predict and Smooth work between the low cut and the air shelf. Input level pulls the shelf down."},{"name":"Left meets right","folder":"interplay","about":"Opposed left and right bells drift toward one another. The gate sets how far they travel."},{"name":"Soft landing","folder":"interplay","about":"The louder the note, the deeper the sweeping cut. A high shelf fades in with the second envelope."},{"name":"Eight windows","folder":"interplay","about":"Four pairs of alternating boosts and cuts outline the spectrum. The input controls the motion of the top pair."}],"mixes":[100,100,100,100,100,100,100,100,100,58,100,65,100,100,78,100,89,79,83,69,76,46,81,77,74,84,70,65],"fields":[["SHIFT","Shift",50,0],["AMOUNT","Amount",50,0],["WIDTH","Width",42.857143,0],["RANGE","Range",50,0],["ISOLATE","Isolator",0,1],["LOWGAIN","Low",50,0],["MIDGAIN","Middle",50,0],["HIGHGAIN","High",50,0],["SPLIT","Split",33,0],["KIND1","Section",8,1],["SIDE1","Channel",0,1],["FREQ1","Frequency",38.795,0],["GAIN1","Gain",40.28,0],["Q1","Width",21.934,0],["THRESH1","Threshold",48,0],["SWING1","Dynamic range",50,0],["OPEN1","Attack",45,0],["CLOSE1","Release",54,0],["TRIGGER1","Detector",0,1],["KIND2","Section",0,1],["SIDE2","Channel",0,1],["FREQ2","Frequency",30,0],["GAIN2","Gain",50,0],["Q2","Width",21.934,0],["THRESH2","Threshold",48,0],["SWING2","Dynamic range",50,0],["OPEN2","Attack",45,0],["CLOSE2","Release",54,0],["TRIGGER2","Detector",0,1],["KIND3","Section",0,1],["SIDE3","Channel",0,1],["FREQ3","Frequency",40,0],["GAIN3","Gain",50,0],["Q3","Width",21.934,0],["THRESH3","Threshold",48,0],["SWING3","Dynamic range",50,0],["OPEN3","Attack",45,0],["CLOSE3","Release",54,0],["TRIGGER3","Detector",0,1],["KIND4","Section",0,1],["SIDE4","Channel",0,1],["FREQ4","Frequency",50,0],["GAIN4","Gain",50,0],["Q4","Width",21.934,0],["THRESH4","Threshold",48,0],["SWING4","Dynamic range",50,0],["OPEN4","Attack",45,0],["CLOSE4","Release",54,0],["TRIGGER4","Detector",0,1],["KIND5","Section",0,1],["SIDE5","Channel",0,1],["FREQ5","Frequency",60,0],["GAIN5","Gain",50,0],["Q5","Width",21.934,0],["THRESH5","Threshold",48,0],["SWING5","Dynamic range",50,0],["OPEN5","Attack",45,0],["CLOSE5","Release",54,0],["TRIGGER5","Detector",0,1],["KIND6","Section",0,1],["SIDE6","Channel",0,1],["FREQ6","Frequency",70,0],["GAIN6","Gain",50,0],["Q6","Width",21.934,0],["THRESH6","Threshold",48,0],["SWING6","Dynamic range",50,0],["OPEN6","Attack",45,0],["CLOSE6","Release",54,0],["TRIGGER6","Detector",0,1],["KIND7","Section",0,1],["SIDE7","Channel",0,1],["FREQ7","Frequency",80,0],["GAIN7","Gain",50,0],["Q7","Width",21.934,0],["THRESH7","Threshold",48,0],["SWING7","Dynamic range",50,0],["OPEN7","Attack",45,0],["CLOSE7","Release",54,0],["TRIGGER7","Detector",0,1],["KIND8","Section",0,1],["SIDE8","Channel",0,1],["FREQ8","Frequency",90,0],["GAIN8","Gain",50,0],["Q8","Width",21.934,0],["THRESH8","Threshold",48,0],["SWING8","Dynamic range",50,0],["OPEN8","Attack",45,0],["CLOSE8","Release",54,0],["TRIGGER8","Detector",0,1],["RATE1","Rate 1",46,0],["WAVE1","Wave 1",0,1],["PHASE1","Phase 1",0,0],["RATE2","Rate 2",46,0],["WAVE2","Wave 2",0,1],["PHASE2","Phase 2",0,0],["RATE3","Rate 3",46,0],["WAVE3","Wave 3",0,1],["PHASE3","Phase 3",0,0],["RATE4","Rate 4",46,0],["WAVE4","Wave 4",0,1],["PHASE4","Phase 4",0,0],["RISE1","Rise 1",24,0],["FALL1","Fall 1",58,0],["RISE2","Rise 2",24,0],["FALL2","Fall 2",58,0],["ATTACK","Rise",30,0],["RELEASE","Fall",46,0],["INPUT","Input",50,0],["OUTPUT","Output",50,0],["SAFE","Safe clip",0,1],["EVEN","Even",0,1],["ORDER","Order",0,1],["SRC1","Source 1",0,1],["DST1","Target 1",0,1],["DEPTH1","Depth 1",50,0],["SRC2","Source 2",0,1],["DST2","Target 2",0,1],["DEPTH2","Depth 2",50,0],["SRC3","Source 3",0,1],["DST3","Target 3",0,1],["DEPTH3","Depth 3",50,0],["SRC4","Source 4",0,1],["DST4","Target 4",0,1],["DEPTH4","Depth 4",50,0],["SRC5","Source 5",0,1],["DST5","Target 5",0,1],["DEPTH5","Depth 5",50,0],["SRC6","Source 6",0,1],["DST6","Target 6",0,1],["DEPTH6","Depth 6",50,0],["SRC7","Source 7",0,1],["DST7","Target 7",0,1],["DEPTH7","Depth 7",50,0],["SRC8","Source 8",0,1],["DST8","Target 8",0,1],["DEPTH8","Depth 8",50,0],["SRC9","Source 9",0,1],["DST9","Target 9",0,1],["DEPTH9","Depth 9",50,0],["SRC10","Source 10",0,1],["DST10","Target 10",0,1],["DEPTH10","Depth 10",50,0],["SRC11","Source 11",0,1],["DST11","Target 11",0,1],["DEPTH11","Depth 11",50,0],["SRC12","Source 12",0,1],["DST12","Target 12",0,1],["DEPTH12","Depth 12",50,0],["SRC13","Source 13",0,1],["DST13","Target 13",0,1],["DEPTH13","Depth 13",50,0],["SRC14","Source 14",0,1],["DST14","Target 14",0,1],["DEPTH14","Depth 14",50,0],["SRC15","Source 15",0,1],["DST15","Target 15",0,1],["DEPTH15","Depth 15",50,0],["SRC16","Source 16",0,1],["DST16","Target 16",0,1],["DEPTH16","Depth 16",50,0],["SRC17","Source 17",0,1],["DST17","Target 17",0,1],["DEPTH17","Depth 17",50,0],["SRC18","Source 18",0,1],["DST18","Target 18",0,1],["DEPTH18","Depth 18",50,0],["SRC19","Source 19",0,1],["DST19","Target 19",0,1],["DEPTH19","Depth 19",50,0],["SRC20","Source 20",0,1],["DST20","Target 20",0,1],["DEPTH20","Depth 20",50,0],["SRC21","Source 21",0,1],["DST21","Target 21",0,1],["DEPTH21","Depth 21",50,0],["SRC22","Source 22",0,1],["DST22","Target 22",0,1],["DEPTH22","Depth 22",50,0],["SRC23","Source 23",0,1],["DST23","Target 23",0,1],["DEPTH23","Depth 23",50,0],["SRC24","Source 24",0,1],["DST24","Target 24",0,1],["DEPTH24","Depth 24",50,0],["SRC25","Source 25",0,1],["DST25","Target 25",0,1],["DEPTH25","Depth 25",50,0],["SRC26","Source 26",0,1],["DST26","Target 26",0,1],["DEPTH26","Depth 26",50,0],["SRC27","Source 27",0,1],["DST27","Target 27",0,1],["DEPTH27","Depth 27",50,0],["SRC28","Source 28",0,1],["DST28","Target 28",0,1],["DEPTH28","Depth 28",50,0],["SRC29","Source 29",0,1],["DST29","Target 29",0,1],["DEPTH29","Depth 29",50,0],["SRC30","Source 30",0,1],["DST30","Target 30",0,1],["DEPTH30","Depth 30",50,0],["SRC31","Source 31",0,1],["DST31","Target 31",0,1],["DEPTH31","Depth 31",50,0],["SRC32","Source 32",0,1],["DST32","Target 32",0,1],["DEPTH32","Depth 32",50,0],["CHANNEL","Channel",0,1]]},"DELAYLAB":{"stride":5,"count":16,"kind":"delay","key":"delaylab-about","mix":14,"cost":192,"orders":23,"sources":89,"matrix":112,"presets":[{"name":"One answer","folder":"basics","about":"One tap at 0.75 beats."},{"name":"Shared quarter","folder":"basics","about":"One tap at 1 beat."},{"name":"Slap echo","folder":"basics","about":"One tap at 0.163 beats. The feedback passes through Tape."},{"name":"Dark repeats","folder":"basics","about":"One tap at 0.5 beats. The feedback passes through Tape → Filter."},{"name":"Across the room","folder":"basics","about":"2 taps at 0.75, 1.25 beats. The feedback passes through Bounce."},{"name":"Falling taps","folder":"basics","about":"2 taps at 0.5, 1 beats."},{"name":"Tape sway","folder":"basics","about":"One tap at 0.5 beats. The feedback passes through Tape."},{"name":"Answer above","folder":"basics","about":"One tap at 1 beat."},{"name":"Low reply","folder":"basics","about":"One tap at 0.5 beats."},{"name":"Behind the line","folder":"basics","about":"One tap at 1.5 beats. The feedback passes through Diffuser."},{"name":"Shuffle left","folder":"basics","about":"One tap at 0.667 beats. The feedback passes through Shuffle → Filter."},{"name":"Twin strokes","folder":"basics","about":"2 taps at 0.125, 0.25 beats."},{"name":"Open fifth","folder":"basics","about":"2 taps at 1.333, 2 beats."},{"name":"Distant roll","folder":"basics","about":"One tap at 0.304 beats. The feedback passes through Diffuser → Tape."},{"name":"Bar end","folder":"basics","about":"One tap at 3 beats."},{"name":"Three corners","folder":"basics","about":"3 taps at 0.25, 0.75, 1.25 beats."},{"name":"Wide triplet","folder":"layers","about":"Three taps cross the stereo field. The middle tap feeds the next pass while the outer taps trade level."},{"name":"Reverse staircase","folder":"layers","about":"Two backwards taps rise between clean echoes. A slow wave swaps their balance."},{"name":"Glass and dust","folder":"layers","about":"The clean tap marks the pulse. Grains change size and fan out to either side before the low reversed answer."},{"name":"Rolling heads","folder":"motion","about":"Tape glide turns the slow time sweep into a pitch bend. The second wave leans the taps left and right."},{"name":"Gears in the echo","folder":"motion","about":"A square wave trades a clean repeat for a grain tap. A rising saw opens the feedback tone."},{"name":"Shuffled octave","folder":"motion","about":"The shuffle colors every return. Two waves move the octave taps independently around a steady center."},{"name":"Echo under the vocal","folder":"touch","about":"The input follower lowers the first two taps during loud words. A dark, diffuse reply trails behind."},{"name":"Held chord halo","folder":"touch","about":"A quick gate envelope brings in the clean tap. A slower one raises two granular fifths."},{"name":"Pick and rebound","folder":"touch","about":"Bucket color darkens three answers. Loud plucks raise feedback while the gate envelope shortens the wet trail."},{"name":"Cloud in the loop","folder":"interplay","about":"Only the grain tap feeds back. A second wave changes the width of its pan sweep as the note opens."},{"name":"Six little answers","folder":"interplay","about":"Alternate clean and reverse taps, then let the louder notes spread the final two answers apart."},{"name":"Twelve points","folder":"interplay","about":"A dozen quiet taps divide the beat. Slow waves move the last pair while the input controls their reach."}],"mixes":[14,18,16,19,15,11,16,9,13,23,18,17,13,18,17,14,23,18,24,21,22,20,27,25,35,21,23,25],"fields":[["TIME","Time",59.749375,0],["FEEDBACK","Feedback",25.263158,0],["DAMP","Tone",69.897,0],["DUCK","Duck",20,0],["GLIDE","Time change",0,1],["COLOUR1","Color",0,1],["COLOUR2","Color",0,1],["COLOUR3","Color",0,1],["COLOUR4","Color",0,1],["KIND1","Tap",100,1],["PAN1","Pan",50,0],["POS1","Position",18.75,0],["VOL1","Level",100,0],["PITCH1","Pitch",50,0],["KIND2","Tap",0,1],["PAN2","Pan",50,0],["POS2","Position",12.5,0],["VOL2","Level",100,0],["PITCH2","Pitch",50,0],["KIND3","Tap",0,1],["PAN3","Pan",50,0],["POS3","Position",18.75,0],["VOL3","Level",100,0],["PITCH3","Pitch",50,0],["KIND4","Tap",0,1],["PAN4","Pan",50,0],["POS4","Position",25,0],["VOL4","Level",100,0],["PITCH4","Pitch",50,0],["KIND5","Tap",0,1],["PAN5","Pan",50,0],["POS5","Position",31.25,0],["VOL5","Level",100,0],["PITCH5","Pitch",50,0],["KIND6","Tap",0,1],["PAN6","Pan",50,0],["POS6","Position",37.5,0],["VOL6","Level",100,0],["PITCH6","Pitch",50,0],["KIND7","Tap",0,1],["PAN7","Pan",50,0],["POS7","Position",43.75,0],["VOL7","Level",100,0],["PITCH7","Pitch",50,0],["KIND8","Tap",0,1],["PAN8","Pan",50,0],["POS8","Position",50,0],["VOL8","Level",100,0],["PITCH8","Pitch",50,0],["KIND9","Tap",0,1],["PAN9","Pan",50,0],["POS9","Position",56.25,0],["VOL9","Level",100,0],["PITCH9","Pitch",50,0],["KIND10","Tap",0,1],["PAN10","Pan",50,0],["POS10","Position",62.5,0],["VOL10","Level",100,0],["PITCH10","Pitch",50,0],["KIND11","Tap",0,1],["PAN11","Pan",50,0],["POS11","Position",68.75,0],["VOL11","Level",100,0],["PITCH11","Pitch",50,0],["KIND12","Tap",0,1],["PAN12","Pan",50,0],["POS12","Position",75,0],["VOL12","Level",100,0],["PITCH12","Pitch",50,0],["KIND13","Tap",0,1],["PAN13","Pan",50,0],["POS13","Position",81.25,0],["VOL13","Level",100,0],["PITCH13","Pitch",50,0],["KIND14","Tap",0,1],["PAN14","Pan",50,0],["POS14","Position",87.5,0],["VOL14","Level",100,0],["PITCH14","Pitch",50,0],["KIND15","Tap",0,1],["PAN15","Pan",50,0],["POS15","Position",93.75,0],["VOL15","Level",100,0],["PITCH15","Pitch",50,0],["KIND16","Tap",0,1],["PAN16","Pan",50,0],["POS16","Position",100,0],["VOL16","Level",100,0],["PITCH16","Pitch",50,0],["RATE1","Rate 1",46,0],["WAVE1","Wave 1",0,1],["PHASE1","Phase 1",0,0],["RATE2","Rate 2",46,0],["WAVE2","Wave 2",0,1],["PHASE2","Phase 2",0,0],["RATE3","Rate 3",46,0],["WAVE3","Wave 3",0,1],["PHASE3","Phase 3",0,0],["RATE4","Rate 4",46,0],["WAVE4","Wave 4",0,1],["PHASE4","Phase 4",0,0],["RISE1","Rise 1",24,0],["FALL1","Fall 1",58,0],["RISE2","Rise 2",24,0],["FALL2","Fall 2",58,0],["ATTACK","Rise",30,0],["RELEASE","Fall",46,0],["INPUT","Input",50,0],["OUTPUT","Output",50,0],["SAFE","Safe clip",0,1],["EVEN","Even",0,1],["ORDER","Order",0,1],["SRC1","Source 1",0,1],["DST1","Target 1",0,1],["DEPTH1","Depth 1",50,0],["SRC2","Source 2",0,1],["DST2","Target 2",0,1],["DEPTH2","Depth 2",50,0],["SRC3","Source 3",0,1],["DST3","Target 3",0,1],["DEPTH3","Depth 3",50,0],["SRC4","Source 4",0,1],["DST4","Target 4",0,1],["DEPTH4","Depth 4",50,0],["SRC5","Source 5",0,1],["DST5","Target 5",0,1],["DEPTH5","Depth 5",50,0],["SRC6","Source 6",0,1],["DST6","Target 6",0,1],["DEPTH6","Depth 6",50,0],["SRC7","Source 7",0,1],["DST7","Target 7",0,1],["DEPTH7","Depth 7",50,0],["SRC8","Source 8",0,1],["DST8","Target 8",0,1],["DEPTH8","Depth 8",50,0],["SRC9","Source 9",0,1],["DST9","Target 9",0,1],["DEPTH9","Depth 9",50,0],["SRC10","Source 10",0,1],["DST10","Target 10",0,1],["DEPTH10","Depth 10",50,0],["SRC11","Source 11",0,1],["DST11","Target 11",0,1],["DEPTH11","Depth 11",50,0],["SRC12","Source 12",0,1],["DST12","Target 12",0,1],["DEPTH12","Depth 12",50,0],["SRC13","Source 13",0,1],["DST13","Target 13",0,1],["DEPTH13","Depth 13",50,0],["SRC14","Source 14",0,1],["DST14","Target 14",0,1],["DEPTH14","Depth 14",50,0],["SRC15","Source 15",0,1],["DST15","Target 15",0,1],["DEPTH15","Depth 15",50,0],["SRC16","Source 16",0,1],["DST16","Target 16",0,1],["DEPTH16","Depth 16",50,0],["SRC17","Source 17",0,1],["DST17","Target 17",0,1],["DEPTH17","Depth 17",50,0],["SRC18","Source 18",0,1],["DST18","Target 18",0,1],["DEPTH18","Depth 18",50,0],["SRC19","Source 19",0,1],["DST19","Target 19",0,1],["DEPTH19","Depth 19",50,0],["SRC20","Source 20",0,1],["DST20","Target 20",0,1],["DEPTH20","Depth 20",50,0],["SRC21","Source 21",0,1],["DST21","Target 21",0,1],["DEPTH21","Depth 21",50,0],["SRC22","Source 22",0,1],["DST22","Target 22",0,1],["DEPTH22","Depth 22",50,0],["SRC23","Source 23",0,1],["DST23","Target 23",0,1],["DEPTH23","Depth 23",50,0],["SRC24","Source 24",0,1],["DST24","Target 24",0,1],["DEPTH24","Depth 24",50,0],["SRC25","Source 25",0,1],["DST25","Target 25",0,1],["DEPTH25","Depth 25",50,0],["SRC26","Source 26",0,1],["DST26","Target 26",0,1],["DEPTH26","Depth 26",50,0],["SRC27","Source 27",0,1],["DST27","Target 27",0,1],["DEPTH27","Depth 27",50,0],["SRC28","Source 28",0,1],["DST28","Target 28",0,1],["DEPTH28","Depth 28",50,0],["SRC29","Source 29",0,1],["DST29","Target 29",0,1],["DEPTH29","Depth 29",50,0],["SRC30","Source 30",0,1],["DST30","Target 30",0,1],["DEPTH30","Depth 30",50,0],["SRC31","Source 31",0,1],["DST31","Target 31",0,1],["DEPTH31","Depth 31",50,0],["SRC32","Source 32",0,1],["DST32","Target 32",0,1],["DEPTH32","Depth 32",50,0],["CHANNEL","Channel",0,1],["REPEAT","Feedback tap",0,1],["GRAINSIZE","Grain size",50,0],["DENSITY","Density",50,0],["SCATTER","Scatter",30,0],["TAPCOLOUR1","Tap color",0,1],["TAPCOLOUR2","Tap color",0,1],["TAPCOLOUR3","Tap color",0,1],["TAPCOLOUR4","Tap color",0,1],["TAPCOLOUR5","Tap color",0,1],["TAPCOLOUR6","Tap color",0,1],["TAPCOLOUR7","Tap color",0,1],["TAPCOLOUR8","Tap color",0,1],["TAPCOLOUR9","Tap color",0,1],["TAPCOLOUR10","Tap color",0,1],["TAPCOLOUR11","Tap color",0,1],["TAPCOLOUR12","Tap color",0,1],["TAPCOLOUR13","Tap color",0,1],["TAPCOLOUR14","Tap color",0,1],["TAPCOLOUR15","Tap color",0,1],["TAPCOLOUR16","Tap color",0,1]]},"VERBLAB":{"stride":5,"count":8,"kind":"space","key":"verblab-about","mix":12,"cost":392,"orders":40319,"sources":54,"matrix":77,"geometry":{"walls":[0.003,0.00525,0.008600000000000002,0.01305,0.018600000000000002,0.02525,0.033,0.04185],"beats":[0,0.0625,0.125,0.16666666666666666,0.25,0.5,1],"scatter":[0.00317,0.00543,0.00971],"four":[0.0446,0.0557,0.0617,0.0656],"prices":[296,244,244,256,540,400,464,328,412,228,1080,228],"parts":[0,48,48,48,88,48,88,48,88,88]},"presets":[{"name":"Small room","folder":"basics","about":"Early → Diffuser → Room. Adjust Decay to change the length of the tail."},{"name":"Shared plate","folder":"basics","about":"Diffuser → Plate. Adjust Decay to change the length of the tail."},{"name":"Ducked hall","folder":"basics","about":"Early → Diffuser → Hall → Duck. Adjust Decay to change the length of the tail."},{"name":"Snare gate","folder":"basics","about":"Early → Diffuser → Plate → Gate. Adjust Decay to change the length of the tail."},{"name":"Dub spring","folder":"basics","about":"Diffuser → Spring. Adjust Decay to change the length of the tail."},{"name":"Held air","folder":"basics","about":"Early → Diffuser → Hall → Freeze → Blur. Adjust Decay to change the length of the tail."},{"name":"First walls","folder":"basics","about":"Hear only the early reflections. Raise Tail to bring the room back in."},{"name":"Long wood","folder":"basics","about":"Early → Diffuser → Hall 16. Adjust Decay to change the length of the tail."},{"name":"Soft sheet","folder":"basics","about":"Early → Diffuser → Tank. Adjust Decay to change the length of the tail."},{"name":"After the stroke","folder":"basics","about":"Diffuser → Reverse → Duck. Adjust Decay to change the length of the tail."},{"name":"High shadow","folder":"basics","about":"Early → Diffuser → Plate → Pitch. Adjust Decay to change the length of the tail."},{"name":"Leave the bass","folder":"basics","about":"Early → Diffuser → Hall → Filter → Compress. Adjust Decay to change the length of the tail."},{"name":"Close booth","folder":"basics","about":"Early → Diffuser → Room. Adjust Decay to change the length of the tail."},{"name":"Stone chamber","folder":"basics","about":"Diffuser → Impulse. Adjust Decay to change the length of the tail."},{"name":"Slow bloom","folder":"basics","about":"Diffuser → Shoebox → Blur. Adjust Decay to change the length of the tail."},{"name":"Breathing plate","folder":"basics","about":"Early → Diffuser → Plate. Adjust Decay to change the length of the tail."},{"name":"Chapel with a low roof","folder":"layers","about":"Early reflections meet a broad hall. A filter clears the low tail before compression."},{"name":"Plate under glass","folder":"layers","about":"Diffuse the attack into a plate. Pitch only a little of the tail, then blur the raised reflection."},{"name":"Spring and screen","folder":"layers","about":"Send a short reflection into the spring. A gate trims the filtered splash before the room can build."},{"name":"Shimmer tide","folder":"motion","about":"The shimmer tank feeds a soft blur and a ducking stage. A triangle changes the amount of tail."},{"name":"Breathing walls","folder":"motion","about":"A saw moves the tone of a shoebox room. Early reflections and the tail trade focus."},{"name":"Reverse shutters","folder":"motion","about":"The reversed return runs into a gate. A square wave alternates short and long gaps after the diffuse attack."},{"name":"Room after the line","folder":"touch","about":"Loud input closes the hall return. Let the sound fade and the wide, filtered tail comes forward."},{"name":"Freeze then release","folder":"touch","about":"Hold a note to freeze the tank. As the key lifts the blurred tail falls back into the room."},{"name":"Snare into concrete","folder":"touch","about":"A short gate envelope brightens the impulse response. Compression tames the initial reflection."},{"name":"Stone cathedral","folder":"layers","about":"Long stone nave impulse response with gentle diffusion and a soft low cut to keep bass clear."},{"name":"Parking garage","folder":"layers","about":"Concrete pillar slapback with a compressed mid-forward tail for drums and guitars."},{"name":"Oil cistern","folder":"motion","about":"Massive subterranean steel tank with drifting tone and slow low-end bloom."},{"name":"Canyon echo","folder":"motion","about":"Wide stereo boulder reflections fading into mountain air with a subtle moving filter."},{"name":"Piano harp","folder":"touch","about":"Open grand piano strings ring sympathetically behind the input with warm wooden body."},{"name":"Metallic bell","folder":"touch","about":"Tuned bronze gong partials shimmer around transients while ducking preserves the dry attack."},{"name":"Reverse bloom","folder":"interplay","about":"Time-reversed cathedral swell blooms upward into a stereo crest with a crisp release gate."},{"name":"Broken radio","folder":"layers","about":"Vintage AM transistor speaker box convolution with focused plastic mids and rolled extremes."},{"name":"Wide on release","folder":"interplay","about":"The gate envelope narrows the first reflections. A slow wave widens the four-line tail as its level falls."},{"name":"Gated bloom","folder":"interplay","about":"A slow wave opens and closes the low filter on the gated tail. Loud notes deepen that sweep."},{"name":"A second ceiling","folder":"interplay","about":"A quiet pitched reflection drifts behind the room. Hold a note to deepen the blur before the tail ducks."}],"mixes":[12,19,24,26,22,22,24,19,21,15,17,22,22,22,13,20,24,19,39,18,25,28,27,21,24,28,26,32,28,24,22,34,40,24,29,24],"fields":[["DECAY","Decay",32.175,0],["SIZE","Size",35,0],["PRE","Pre-delay",6,0],["TONE","Tone",77.203,0],["SPACE","Space",0,1],["BASS","Low decay",50,0],["TREBLE","High decay",35,0],["WAIT","Wait",0,1],["TAIL","Tail",96,0],["KIND1","Part",11,1],["DOSE1","Amount",64,0],["CORNER1","Corner",42,0],["SPAN1","Time",47,0],["WET1","Blend",100,0],["KIND2","Part",22,1],["DOSE2","Amount",42,0],["CORNER2","Corner",42,0],["SPAN2","Time",47,0],["WET2","Blend",100,0],["KIND3","Part",0,1],["DOSE3","Amount",42,0],["CORNER3","Corner",42,0],["SPAN3","Time",47,0],["WET3","Blend",100,0],["KIND4","Part",0,1],["DOSE4","Amount",42,0],["CORNER4","Corner",42,0],["SPAN4","Time",47,0],["WET4","Blend",100,0],["KIND5","Part",0,1],["DOSE5","Amount",42,0],["CORNER5","Corner",42,0],["SPAN5","Time",47,0],["WET5","Blend",100,0],["KIND6","Part",0,1],["DOSE6","Amount",42,0],["CORNER6","Corner",42,0],["SPAN6","Time",47,0],["WET6","Blend",100,0],["KIND7","Part",0,1],["DOSE7","Amount",42,0],["CORNER7","Corner",42,0],["SPAN7","Time",47,0],["WET7","Blend",100,0],["KIND8","Part",0,1],["DOSE8","Amount",42,0],["CORNER8","Corner",42,0],["SPAN8","Time",47,0],["WET8","Blend",100,0],["DIFFUSION","Diffusion",65,0],["DRIFT","Drift",8,0],["WIDTH","Width",90,0],["LOWCUT","Low cut",39,0],["IR","Impulse",0,1],["RATE1","Rate 1",46,0],["WAVE1","Wave 1",0,1],["PHASE1","Phase 1",0,0],["RATE2","Rate 2",46,0],["WAVE2","Wave 2",0,1],["PHASE2","Phase 2",0,0],["RATE3","Rate 3",46,0],["WAVE3","Wave 3",0,1],["PHASE3","Phase 3",0,0],["RATE4","Rate 4",46,0],["WAVE4","Wave 4",0,1],["PHASE4","Phase 4",0,0],["RISE1","Rise 1",24,0],["FALL1","Fall 1",58,0],["RISE2","Rise 2",24,0],["FALL2","Fall 2",58,0],["ATTACK","Rise",30,0],["RELEASE","Fall",46,0],["INPUT","Input",50,0],["OUTPUT","Output",50,0],["SAFE","Safe clip",0,1],["EVEN","Even",0,1],["ORDER","Order",0,1],["SRC1","Source 1",0,1],["DST1","Target 1",0,1],["DEPTH1","Depth 1",50,0],["SRC2","Source 2",0,1],["DST2","Target 2",0,1],["DEPTH2","Depth 2",50,0],["SRC3","Source 3",0,1],["DST3","Target 3",0,1],["DEPTH3","Depth 3",50,0],["SRC4","Source 4",0,1],["DST4","Target 4",0,1],["DEPTH4","Depth 4",50,0],["SRC5","Source 5",0,1],["DST5","Target 5",0,1],["DEPTH5","Depth 5",50,0],["SRC6","Source 6",0,1],["DST6","Target 6",0,1],["DEPTH6","Depth 6",50,0],["SRC7","Source 7",0,1],["DST7","Target 7",0,1],["DEPTH7","Depth 7",50,0],["SRC8","Source 8",0,1],["DST8","Target 8",0,1],["DEPTH8","Depth 8",50,0],["SRC9","Source 9",0,1],["DST9","Target 9",0,1],["DEPTH9","Depth 9",50,0],["SRC10","Source 10",0,1],["DST10","Target 10",0,1],["DEPTH10","Depth 10",50,0],["SRC11","Source 11",0,1],["DST11","Target 11",0,1],["DEPTH11","Depth 11",50,0],["SRC12","Source 12",0,1],["DST12","Target 12",0,1],["DEPTH12","Depth 12",50,0],["SRC13","Source 13",0,1],["DST13","Target 13",0,1],["DEPTH13","Depth 13",50,0],["SRC14","Source 14",0,1],["DST14","Target 14",0,1],["DEPTH14","Depth 14",50,0],["SRC15","Source 15",0,1],["DST15","Target 15",0,1],["DEPTH15","Depth 15",50,0],["SRC16","Source 16",0,1],["DST16","Target 16",0,1],["DEPTH16","Depth 16",50,0],["SRC17","Source 17",0,1],["DST17","Target 17",0,1],["DEPTH17","Depth 17",50,0],["SRC18","Source 18",0,1],["DST18","Target 18",0,1],["DEPTH18","Depth 18",50,0],["SRC19","Source 19",0,1],["DST19","Target 19",0,1],["DEPTH19","Depth 19",50,0],["SRC20","Source 20",0,1],["DST20","Target 20",0,1],["DEPTH20","Depth 20",50,0],["SRC21","Source 21",0,1],["DST21","Target 21",0,1],["DEPTH21","Depth 21",50,0],["SRC22","Source 22",0,1],["DST22","Target 22",0,1],["DEPTH22","Depth 22",50,0],["SRC23","Source 23",0,1],["DST23","Target 23",0,1],["DEPTH23","Depth 23",50,0],["SRC24","Source 24",0,1],["DST24","Target 24",0,1],["DEPTH24","Depth 24",50,0],["SRC25","Source 25",0,1],["DST25","Target 25",0,1],["DEPTH25","Depth 25",50,0],["SRC26","Source 26",0,1],["DST26","Target 26",0,1],["DEPTH26","Depth 26",50,0],["SRC27","Source 27",0,1],["DST27","Target 27",0,1],["DEPTH27","Depth 27",50,0],["SRC28","Source 28",0,1],["DST28","Target 28",0,1],["DEPTH28","Depth 28",50,0],["SRC29","Source 29",0,1],["DST29","Target 29",0,1],["DEPTH29","Depth 29",50,0],["SRC30","Source 30",0,1],["DST30","Target 30",0,1],["DEPTH30","Depth 30",50,0],["SRC31","Source 31",0,1],["DST31","Target 31",0,1],["DEPTH31","Depth 31",50,0],["SRC32","Source 32",0,1],["DST32","Target 32",0,1],["DEPTH32","Depth 32",50,0],["CHANNEL","Channel",0,1]]},"MODLAB":{"stride":10,"count":8,"kind":"modulation","key":"modlab-about","mix":25,"cost":260,"orders":40319,"sources":89,"matrix":112,"geometry":{"poles":[3.267009285643565,10.420937787518051,19.552223046773566,32.39351241570005,51.381421361170744,80.118879116588,124.05878499466976,191.53870989064887,295.36301916869235,455.2327802640272,701.4851039648531,1080.8535667244803,1665.3504743060525,2565.984637202201,3954.0210591953264,6094.1955599795565,9397.578176378218,14509.250595008954,22466.614858411365,35032.11768602944,55566.68189916952,92061.14290400497,172729.17627010512,550962.6213521532],"parts":[0,196,114,136,232,46,56,288,84,310,36,86,62]},"presets":[{"name":"Side chorus","folder":"basics","about":"Chorus. Rate and depth affect the whole chain."},{"name":"High sides","folder":"basics","about":"Chorus → Width. Rate and depth affect the whole chain."},{"name":"Slow rotor","folder":"basics","about":"Rotor. Rate and depth affect the whole chain."},{"name":"Double track","folder":"basics","about":"Double. Rate and depth affect the whole chain."},{"name":"Opposite pulses","folder":"basics","about":"Tremolo. Rate and depth affect the whole chain."},{"name":"Rising notches","folder":"basics","about":"Phase. Rate and depth affect the whole chain."},{"name":"Through zero","folder":"basics","about":"Flange. Rate and depth affect the whole chain."},{"name":"Dark copies","folder":"basics","about":"Chorus → Filter. Rate and depth affect the whole chain."},{"name":"Walking bells","folder":"basics","about":"Ring → Pan. Rate and depth affect the whole chain."},{"name":"Falling glass","folder":"basics","about":"Shift. Rate and depth affect the whole chain."},{"name":"Turning light","folder":"basics","about":"Rotor → Tremolo. Rate and depth affect the whole chain."},{"name":"Wide arc","folder":"basics","about":"Orbit. Rate and depth affect the whole chain."},{"name":"Slow crossing","folder":"basics","about":"Pan. Rate and depth affect the whole chain."},{"name":"Bright fringe","folder":"basics","about":"Flange. Rate and depth affect the whole chain."},{"name":"Shifting highs","folder":"basics","about":"Shift → Chorus. Rate and depth affect the whole chain."},{"name":"Breathing chord","folder":"basics","about":"Filter → Chorus. Rate and depth affect the whole chain."},{"name":"Strings in orbit","folder":"layers","about":"Double the attack, soften the copy with chorus, then move the pair together around the listener."},{"name":"Rotating upper deck","folder":"layers","about":"Keep bass centered while a rotor, phaser and width stage treat the upper band."},{"name":"Flange into the bend","folder":"layers","about":"A short flange feeds a quiet frequency shifter. The final filter rounds off the metallic edge."},{"name":"Staggered pulse","folder":"motion","about":"The tremolo and pan share a pulse. A slow triangle changes the depth before the doubler."},{"name":"Two tape paths","folder":"motion","about":"Bucket chorus feeds a clean flange. The delay of one falls while the travel of the other rises."},{"name":"Ring in steps","folder":"motion","about":"A square wave brings the ring tone in and out. A saw sweeps the phaser behind it."},{"name":"Spin up","folder":"touch","about":"A held key gradually brings the rotor up to speed. The doubled side signal opens sooner."},{"name":"Center stays clear","folder":"touch","about":"A loud attack pulls chorus off the center while the side signal keeps moving."},{"name":"Open on the pick","folder":"touch","about":"A fast envelope sweeps the filter. A slower one introduces tremolo and pulls back the phaser."},{"name":"Floating center","folder":"interplay","about":"Level controls the span of the pan sweep. An independent wave changes the blend of the outer chorus."},{"name":"High wire","folder":"interplay","about":"A narrow ring tone shadows a rising pitch shift. Hold a note to widen the slow sweep."},{"name":"Moving ensemble","folder":"interplay","about":"Eight small changes add up. A slow envelope brings out the late orbit and the filter follows loud notes."}],"mixes":[25,48,80,42,86,63,100,49,36,32,57,78,100,73,63,71,31,41,22,51,35,27,49,36,55,68,41,52],"fields":[["SPEED","Rate",41.4346016,0],["REACH","Depth",30,0],["SPREAD","Width",65,0],["OFFSET","Phase",50,0],["HIGHCUT","High cut",100,0],["LOWCUT","Low cut",0,0],["LEFT","Left",50,0],["RIGHT","Right",50,0],["STEREO","Stereo",50,0],["KIND1","Part",8,1],["BAND1","Band",0,1],["WAITMS1","Delay",20,0],["TRAVEL1","Travel",50,0],["RETURNPC1","Feedback",50,0],["COPIES1","Voices",33,1],["EDGEHZ1","Corner",45,0],["PLANE1","Channel",100,1],["STYLE1","Line",0,1],["BLENDPC1","Blend",100,0],["KIND2","Part",0,1],["BAND2","Band",0,1],["WAITMS2","Delay",20,0],["TRAVEL2","Travel",50,0],["RETURNPC2","Feedback",50,0],["COPIES2","Voices",33,1],["EDGEHZ2","Corner",45,0],["PLANE2","Channel",0,1],["STYLE2","Line",0,1],["BLENDPC2","Blend",100,0],["KIND3","Part",0,1],["BAND3","Band",0,1],["WAITMS3","Delay",20,0],["TRAVEL3","Travel",50,0],["RETURNPC3","Feedback",50,0],["COPIES3","Voices",33,1],["EDGEHZ3","Corner",45,0],["PLANE3","Channel",0,1],["STYLE3","Line",0,1],["BLENDPC3","Blend",100,0],["KIND4","Part",0,1],["BAND4","Band",0,1],["WAITMS4","Delay",20,0],["TRAVEL4","Travel",50,0],["RETURNPC4","Feedback",50,0],["COPIES4","Voices",33,1],["EDGEHZ4","Corner",45,0],["PLANE4","Channel",0,1],["STYLE4","Line",0,1],["BLENDPC4","Blend",100,0],["KIND5","Part",0,1],["BAND5","Band",0,1],["WAITMS5","Delay",20,0],["TRAVEL5","Travel",50,0],["RETURNPC5","Feedback",50,0],["COPIES5","Voices",33,1],["EDGEHZ5","Corner",45,0],["PLANE5","Channel",0,1],["STYLE5","Line",0,1],["BLENDPC5","Blend",100,0],["KIND6","Part",0,1],["BAND6","Band",0,1],["WAITMS6","Delay",20,0],["TRAVEL6","Travel",50,0],["RETURNPC6","Feedback",50,0],["COPIES6","Voices",33,1],["EDGEHZ6","Corner",45,0],["PLANE6","Channel",0,1],["STYLE6","Line",0,1],["BLENDPC6","Blend",100,0],["KIND7","Part",0,1],["BAND7","Band",0,1],["WAITMS7","Delay",20,0],["TRAVEL7","Travel",50,0],["RETURNPC7","Feedback",50,0],["COPIES7","Voices",33,1],["EDGEHZ7","Corner",45,0],["PLANE7","Channel",0,1],["STYLE7","Line",0,1],["BLENDPC7","Blend",100,0],["KIND8","Part",0,1],["BAND8","Band",0,1],["WAITMS8","Delay",20,0],["TRAVEL8","Travel",50,0],["RETURNPC8","Feedback",50,0],["COPIES8","Voices",33,1],["EDGEHZ8","Corner",45,0],["PLANE8","Channel",0,1],["STYLE8","Line",0,1],["BLENDPC8","Blend",100,0],["RATE1","Rate 1",46,0],["WAVE1","Wave 1",0,1],["PHASE1","Phase 1",0,0],["RATE2","Rate 2",46,0],["WAVE2","Wave 2",0,1],["PHASE2","Phase 2",0,0],["RATE3","Rate 3",46,0],["WAVE3","Wave 3",0,1],["PHASE3","Phase 3",0,0],["RATE4","Rate 4",46,0],["WAVE4","Wave 4",0,1],["PHASE4","Phase 4",0,0],["RISE1","Rise 1",24,0],["FALL1","Fall 1",58,0],["RISE2","Rise 2",24,0],["FALL2","Fall 2",58,0],["ATTACK","Rise",30,0],["RELEASE","Fall",46,0],["INPUT","Input",50,0],["OUTPUT","Output",50,0],["SAFE","Safe clip",0,1],["EVEN","Even",0,1],["ORDER","Order",0,1],["SRC1","Source 1",0,1],["DST1","Target 1",0,1],["DEPTH1","Depth 1",50,0],["SRC2","Source 2",0,1],["DST2","Target 2",0,1],["DEPTH2","Depth 2",50,0],["SRC3","Source 3",0,1],["DST3","Target 3",0,1],["DEPTH3","Depth 3",50,0],["SRC4","Source 4",0,1],["DST4","Target 4",0,1],["DEPTH4","Depth 4",50,0],["SRC5","Source 5",0,1],["DST5","Target 5",0,1],["DEPTH5","Depth 5",50,0],["SRC6","Source 6",0,1],["DST6","Target 6",0,1],["DEPTH6","Depth 6",50,0],["SRC7","Source 7",0,1],["DST7","Target 7",0,1],["DEPTH7","Depth 7",50,0],["SRC8","Source 8",0,1],["DST8","Target 8",0,1],["DEPTH8","Depth 8",50,0],["SRC9","Source 9",0,1],["DST9","Target 9",0,1],["DEPTH9","Depth 9",50,0],["SRC10","Source 10",0,1],["DST10","Target 10",0,1],["DEPTH10","Depth 10",50,0],["SRC11","Source 11",0,1],["DST11","Target 11",0,1],["DEPTH11","Depth 11",50,0],["SRC12","Source 12",0,1],["DST12","Target 12",0,1],["DEPTH12","Depth 12",50,0],["SRC13","Source 13",0,1],["DST13","Target 13",0,1],["DEPTH13","Depth 13",50,0],["SRC14","Source 14",0,1],["DST14","Target 14",0,1],["DEPTH14","Depth 14",50,0],["SRC15","Source 15",0,1],["DST15","Target 15",0,1],["DEPTH15","Depth 15",50,0],["SRC16","Source 16",0,1],["DST16","Target 16",0,1],["DEPTH16","Depth 16",50,0],["SRC17","Source 17",0,1],["DST17","Target 17",0,1],["DEPTH17","Depth 17",50,0],["SRC18","Source 18",0,1],["DST18","Target 18",0,1],["DEPTH18","Depth 18",50,0],["SRC19","Source 19",0,1],["DST19","Target 19",0,1],["DEPTH19","Depth 19",50,0],["SRC20","Source 20",0,1],["DST20","Target 20",0,1],["DEPTH20","Depth 20",50,0],["SRC21","Source 21",0,1],["DST21","Target 21",0,1],["DEPTH21","Depth 21",50,0],["SRC22","Source 22",0,1],["DST22","Target 22",0,1],["DEPTH22","Depth 22",50,0],["SRC23","Source 23",0,1],["DST23","Target 23",0,1],["DEPTH23","Depth 23",50,0],["SRC24","Source 24",0,1],["DST24","Target 24",0,1],["DEPTH24","Depth 24",50,0],["SRC25","Source 25",0,1],["DST25","Target 25",0,1],["DEPTH25","Depth 25",50,0],["SRC26","Source 26",0,1],["DST26","Target 26",0,1],["DEPTH26","Depth 26",50,0],["SRC27","Source 27",0,1],["DST27","Target 27",0,1],["DEPTH27","Depth 27",50,0],["SRC28","Source 28",0,1],["DST28","Target 28",0,1],["DEPTH28","Depth 28",50,0],["SRC29","Source 29",0,1],["DST29","Target 29",0,1],["DEPTH29","Depth 29",50,0],["SRC30","Source 30",0,1],["DST30","Target 30",0,1],["DEPTH30","Depth 30",50,0],["SRC31","Source 31",0,1],["DST31","Target 31",0,1],["DEPTH31","Depth 31",50,0],["SRC32","Source 32",0,1],["DST32","Target 32",0,1],["DEPTH32","Depth 32",50,0],["CHANNEL","Channel",0,1],["LOCKSTEP","Sync",0,1]]},"PITCHLAB":{"stride":9,"count":8,"kind":"pitch","key":"pitchlab-about","mix":100,"cost":480,"orders":40319,"sources":81,"matrix":104,"geometry":{"parts":[0,60,125,110,90,135,480,480,480,480]},"presets":[{"name":"Gentle tune","folder":"basics","about":"Tune. The pitch guide is set to Song."},{"name":"Double return","folder":"basics","about":"Shift. The pitch guide is set to Song."},{"name":"Third above","folder":"basics","about":"Tune → Harmony. The pitch guide is set to Song."},{"name":"Speak a chord","folder":"basics","about":"Vocoder. The pitch guide is set to Song."},{"name":"Ringing strings","folder":"basics","about":"String. The pitch guide is set to Song."},{"name":"Stepped melody","folder":"basics","about":"Tune. The pitch guide is set to Chord."},{"name":"Giant","folder":"basics","about":"Shift. The pitch guide is set to Song."},{"name":"Breathing choir","folder":"basics","about":"Shift. The pitch guide is set to Song."},{"name":"Three close voices","folder":"layers","about":"The tuned lead stays centered. Two detuned doubles drift apart on either side."},{"name":"Strings below","folder":"layers","about":"A low shifted voice excites the strings. A small formant lift keeps consonants clear."},{"name":"Choir from the keys","folder":"layers","about":"Play keys into the vocoder. A tuned lead and a quiet upper harmony sit above the carrier."},{"name":"Wide vowel","folder":"motion","about":"A triangle changes the throat of the lead while the lower shift leans the other way."},{"name":"Two alternating answers","folder":"motion","about":"A square wave trades the high harmony for a low one. Both follow the selected song notes."},{"name":"Shuffled syllables","folder":"motion","about":"A saw shifts the balance of the shuffled bands. A soft pitch double and a string tail follow."},{"name":"Hold the third","folder":"touch","about":"A fast gate envelope brings the lead into tune. Sustain the note and the harmony rises over ringing strings."},{"name":"Whisper after speech","folder":"touch","about":"The input follower pulls the whisper back on loud syllables. The fading voice leaves a light string resonance."},{"name":"Slow change of face","folder":"touch","about":"A held note raises the morph blend. A fast envelope brightens the following formant before the fifth enters."},{"name":"Choir at the edges","folder":"interplay","about":"A slow wave pans the choir. The volume of the singer controls how far it travels around the tuned lead."},{"name":"Five note ladder","folder":"interplay","about":"Choose five allowed notes. The upper voice follows the lead while a held gate opens a low string resonance."},{"name":"Two voices in a room","folder":"interplay","about":"Feed a second voice to the paired vocoder. A level-sensitive return floats below the chord-tracking lead."}],"mixes":[100,48,100,66,48,100,92,83,72,45,49,61,57,41,64,39,50,54,62,55],"fields":[["PITCH","Pitch",50,0],["STRENGTH","Strength",55,0],["SPEED","Speed",65.412,0],["FORMANT","Formant",50,0],["NOTES","Notes",0,1],["EASE","Keep slides",80,0],["LOOSE","Timing",36,0],["SPREAD","Spread",55,0],["BREATH","Breath",100,0],["KIND1","Part",11,1],["INTERVAL1","Interval",50,0],["VOICE1","Throat",50,0],["FINE1","Fine",50,0],["STYLE1","Source",0,1],["RINGTIME1","Release",35,0],["AIR1","Air",60,0],["POSITION1","Pan",50,0],["BLENDPC1","Blend",100,0],["KIND2","Part",0,1],["INTERVAL2","Interval",50,0],["VOICE2","Throat",50,0],["FINE2","Fine",50,0],["STYLE2","Source",0,1],["RINGTIME2","Release",35,0],["AIR2","Air",60,0],["POSITION2","Pan",50,0],["BLENDPC2","Blend",100,0],["KIND3","Part",0,1],["INTERVAL3","Interval",50,0],["VOICE3","Throat",50,0],["FINE3","Fine",50,0],["STYLE3","Source",0,1],["RINGTIME3","Release",35,0],["AIR3","Air",60,0],["POSITION3","Pan",50,0],["BLENDPC3","Blend",100,0],["KIND4","Part",0,1],["INTERVAL4","Interval",50,0],["VOICE4","Throat",50,0],["FINE4","Fine",50,0],["STYLE4","Source",0,1],["RINGTIME4","Release",35,0],["AIR4","Air",60,0],["POSITION4","Pan",50,0],["BLENDPC4","Blend",100,0],["KIND5","Part",0,1],["INTERVAL5","Interval",50,0],["VOICE5","Throat",50,0],["FINE5","Fine",50,0],["STYLE5","Source",0,1],["RINGTIME5","Release",35,0],["AIR5","Air",60,0],["POSITION5","Pan",50,0],["BLENDPC5","Blend",100,0],["KIND6","Part",0,1],["INTERVAL6","Interval",50,0],["VOICE6","Throat",50,0],["FINE6","Fine",50,0],["STYLE6","Source",0,1],["RINGTIME6","Release",35,0],["AIR6","Air",60,0],["POSITION6","Pan",50,0],["BLENDPC6","Blend",100,0],["KIND7","Part",0,1],["INTERVAL7","Interval",50,0],["VOICE7","Throat",50,0],["FINE7","Fine",50,0],["STYLE7","Source",0,1],["RINGTIME7","Release",35,0],["AIR7","Air",60,0],["POSITION7","Pan",50,0],["BLENDPC7","Blend",100,0],["KIND8","Part",0,1],["INTERVAL8","Interval",50,0],["VOICE8","Throat",50,0],["FINE8","Fine",50,0],["STYLE8","Source",0,1],["RINGTIME8","Release",35,0],["AIR8","Air",60,0],["POSITION8","Pan",50,0],["BLENDPC8","Blend",100,0],["RATE1","Rate 1",46,0],["WAVE1","Wave 1",0,1],["PHASE1","Phase 1",0,0],["RATE2","Rate 2",46,0],["WAVE2","Wave 2",0,1],["PHASE2","Phase 2",0,0],["RATE3","Rate 3",46,0],["WAVE3","Wave 3",0,1],["PHASE3","Phase 3",0,0],["RATE4","Rate 4",46,0],["WAVE4","Wave 4",0,1],["PHASE4","Phase 4",0,0],["RISE1","Rise 1",24,0],["FALL1","Fall 1",58,0],["RISE2","Rise 2",24,0],["FALL2","Fall 2",58,0],["ATTACK","Rise",30,0],["RELEASE","Fall",46,0],["INPUT","Input",50,0],["OUTPUT","Output",50,0],["SAFE","Safe clip",0,1],["EVEN","Even",0,1],["ORDER","Order",0,1],["SRC1","Source 1",0,1],["DST1","Target 1",0,1],["DEPTH1","Depth 1",50,0],["SRC2","Source 2",0,1],["DST2","Target 2",0,1],["DEPTH2","Depth 2",50,0],["SRC3","Source 3",0,1],["DST3","Target 3",0,1],["DEPTH3","Depth 3",50,0],["SRC4","Source 4",0,1],["DST4","Target 4",0,1],["DEPTH4","Depth 4",50,0],["SRC5","Source 5",0,1],["DST5","Target 5",0,1],["DEPTH5","Depth 5",50,0],["SRC6","Source 6",0,1],["DST6","Target 6",0,1],["DEPTH6","Depth 6",50,0],["SRC7","Source 7",0,1],["DST7","Target 7",0,1],["DEPTH7","Depth 7",50,0],["SRC8","Source 8",0,1],["DST8","Target 8",0,1],["DEPTH8","Depth 8",50,0],["SRC9","Source 9",0,1],["DST9","Target 9",0,1],["DEPTH9","Depth 9",50,0],["SRC10","Source 10",0,1],["DST10","Target 10",0,1],["DEPTH10","Depth 10",50,0],["SRC11","Source 11",0,1],["DST11","Target 11",0,1],["DEPTH11","Depth 11",50,0],["SRC12","Source 12",0,1],["DST12","Target 12",0,1],["DEPTH12","Depth 12",50,0],["SRC13","Source 13",0,1],["DST13","Target 13",0,1],["DEPTH13","Depth 13",50,0],["SRC14","Source 14",0,1],["DST14","Target 14",0,1],["DEPTH14","Depth 14",50,0],["SRC15","Source 15",0,1],["DST15","Target 15",0,1],["DEPTH15","Depth 15",50,0],["SRC16","Source 16",0,1],["DST16","Target 16",0,1],["DEPTH16","Depth 16",50,0],["SRC17","Source 17",0,1],["DST17","Target 17",0,1],["DEPTH17","Depth 17",50,0],["SRC18","Source 18",0,1],["DST18","Target 18",0,1],["DEPTH18","Depth 18",50,0],["SRC19","Source 19",0,1],["DST19","Target 19",0,1],["DEPTH19","Depth 19",50,0],["SRC20","Source 20",0,1],["DST20","Target 20",0,1],["DEPTH20","Depth 20",50,0],["SRC21","Source 21",0,1],["DST21","Target 21",0,1],["DEPTH21","Depth 21",50,0],["SRC22","Source 22",0,1],["DST22","Target 22",0,1],["DEPTH22","Depth 22",50,0],["SRC23","Source 23",0,1],["DST23","Target 23",0,1],["DEPTH23","Depth 23",50,0],["SRC24","Source 24",0,1],["DST24","Target 24",0,1],["DEPTH24","Depth 24",50,0],["SRC25","Source 25",0,1],["DST25","Target 25",0,1],["DEPTH25","Depth 25",50,0],["SRC26","Source 26",0,1],["DST26","Target 26",0,1],["DEPTH26","Depth 26",50,0],["SRC27","Source 27",0,1],["DST27","Target 27",0,1],["DEPTH27","Depth 27",50,0],["SRC28","Source 28",0,1],["DST28","Target 28",0,1],["DEPTH28","Depth 28",50,0],["SRC29","Source 29",0,1],["DST29","Target 29",0,1],["DEPTH29","Depth 29",50,0],["SRC30","Source 30",0,1],["DST30","Target 30",0,1],["DEPTH30","Depth 30",50,0],["SRC31","Source 31",0,1],["DST31","Target 31",0,1],["DEPTH31","Depth 31",50,0],["SRC32","Source 32",0,1],["DST32","Target 32",0,1],["DEPTH32","Depth 32",50,0],["CHANNEL","Channel",0,1],["ALLOW1","Note",100,1],["ALLOW2","Note",100,1],["ALLOW3","Note",100,1],["ALLOW4","Note",100,1],["ALLOW5","Note",100,1],["ALLOW6","Note",100,1],["ALLOW7","Note",100,1],["ALLOW8","Note",100,1],["ALLOW9","Note",100,1],["ALLOW10","Note",100,1],["ALLOW11","Note",100,1],["ALLOW12","Note",100,1],["SELECTED","Selected note",50,0],["EXCEPTION","Tune this note",0,1],["CENTS","Correction",50,0],["AMOUNT","Strength",55,0]]},"BEATLAB":{"stride":7,"count":8,"kind":"beat","key":"beatlab-about","mix":60,"cost":180,"orders":40319,"sources":65,"matrix":88,"geometry":{"parts":[0,90,90,35,90,280,100,32,36,20,18,70,135]},"presets":[{"name":"Last sixteenth","folder":"basics","about":"Repeat. Trigger mode is Two bars."},{"name":"Break a bus","folder":"basics","about":"Repeat → Crush → Echo throw. Trigger mode is Each step."},{"name":"Backwards snare","folder":"basics","about":"Reverse → Pan. Trigger mode is Last beat."},{"name":"Scattered hats","folder":"basics","about":"Repeat → Pitch → Room throw. Trigger mode is Each step."},{"name":"Half time","folder":"basics","about":"Pitch. Trigger mode is Each step."},{"name":"Gate and throw","folder":"basics","about":"Echo throw → Gate. Trigger mode is Each step."},{"name":"Falling steps","folder":"basics","about":"Repeat → Pitch → Echo throw. Trigger mode is Last beat."},{"name":"Soft pulse","folder":"basics","about":"Gate. Trigger mode is Each step."},{"name":"Frayed edges","folder":"basics","about":"Crush → Filter. Trigger mode is Each step."},{"name":"Air in pieces","folder":"basics","about":"Grain. Trigger mode is Each step."},{"name":"Tape before the cut","folder":"layers","about":"A low-pass filter feeds the slice buffer. Pan the readout, then send it to the echo."},{"name":"Room on the offbeat","folder":"layers","about":"A short gate cuts holes in the repeats. The room fills the gaps without repeating the dry attack."},{"name":"Grain trails","folder":"layers","about":"Scatter the reversed slice into grains, then roll off their highs before the room send."},{"name":"Two speeds","folder":"motion","about":"A triangle pans the loop while a faster square wave changes the gate length."},{"name":"Circuit breaker","folder":"motion","about":"The crusher steps up in a sawtooth. Its brightest moments meet a closing filter."},{"name":"Cloud carousel","folder":"motion","about":"A wide grain cloud moves across the stereo field. A slower wave drags its read position back."},{"name":"After the hit","folder":"touch","about":"A key opens the gate quickly. Hold it down and the room send rises behind the filtered attack."},{"name":"Snare to static","folder":"touch","about":"Loud hits push the crusher harder and tuck the echo behind the original snare."},{"name":"Low pickup","folder":"touch","about":"A slow envelope pulls the replay down an octave. The fast envelope opens the following filter."},{"name":"Shifting seams","folder":"interplay","about":"A gate follows the selected slice. Input level widens its pulse while a second wave bends the pan depth."},{"name":"Dust in the gaps","folder":"interplay","about":"A slow envelope lets the grains spread. Loud attacks pull the wet signal back, leaving the dry hit clear."},{"name":"Last beat rewind","folder":"interplay","about":"Reverse and pitch share one read head. The second envelope deepens the pitch sweep before the echo."}],"mixes":[60,68,70,45,75,80,72,85,55,30,62,70,39,59,48,44,68,45,55,61,51,66],"fields":[["GRID","Grid",50,0],["LENGTH","Length",33.333333,0],["CHANCE","Chance",100,0],["FADE","Fade",10,0],["WHEN","Play",0,1],["SLICES","Slices",48.387097,0],["NOW","Repeat now",0,1],["SEED","Seed",7,0],["FREEZE","Freeze",0,1],["KIND1","Part",17,1],["AMOUNT1","Amount",100,0],["SIZE1","Size",50,0],["SHAPE1","Shape",50,0],["OFFSET1","Offset",50,0],["SPREAD1","Spread",0,0],["RETURN1","Return",0,0],["KIND2","Part",0,1],["AMOUNT2","Amount",100,0],["SIZE2","Size",50,0],["SHAPE2","Shape",50,0],["OFFSET2","Offset",50,0],["SPREAD2","Spread",0,0],["RETURN2","Return",0,0],["KIND3","Part",0,1],["AMOUNT3","Amount",100,0],["SIZE3","Size",50,0],["SHAPE3","Shape",50,0],["OFFSET3","Offset",50,0],["SPREAD3","Spread",0,0],["RETURN3","Return",0,0],["KIND4","Part",0,1],["AMOUNT4","Amount",100,0],["SIZE4","Size",50,0],["SHAPE4","Shape",50,0],["OFFSET4","Offset",50,0],["SPREAD4","Spread",0,0],["RETURN4","Return",0,0],["KIND5","Part",0,1],["AMOUNT5","Amount",100,0],["SIZE5","Size",50,0],["SHAPE5","Shape",50,0],["OFFSET5","Offset",50,0],["SPREAD5","Spread",0,0],["RETURN5","Return",0,0],["KIND6","Part",0,1],["AMOUNT6","Amount",100,0],["SIZE6","Size",50,0],["SHAPE6","Shape",50,0],["OFFSET6","Offset",50,0],["SPREAD6","Spread",0,0],["RETURN6","Return",0,0],["KIND7","Part",0,1],["AMOUNT7","Amount",100,0],["SIZE7","Size",50,0],["SHAPE7","Shape",50,0],["OFFSET7","Offset",50,0],["SPREAD7","Spread",0,0],["RETURN7","Return",0,0],["KIND8","Part",0,1],["AMOUNT8","Amount",100,0],["SIZE8","Size",50,0],["SHAPE8","Shape",50,0],["OFFSET8","Offset",50,0],["SPREAD8","Spread",0,0],["RETURN8","Return",0,0],["RATE1","Rate 1",46,0],["WAVE1","Wave 1",0,1],["PHASE1","Phase 1",0,0],["RATE2","Rate 2",46,0],["WAVE2","Wave 2",0,1],["PHASE2","Phase 2",0,0],["RATE3","Rate 3",46,0],["WAVE3","Wave 3",0,1],["PHASE3","Phase 3",0,0],["RATE4","Rate 4",46,0],["WAVE4","Wave 4",0,1],["PHASE4","Phase 4",0,0],["RISE1","Rise 1",24,0],["FALL1","Fall 1",58,0],["RISE2","Rise 2",24,0],["FALL2","Fall 2",58,0],["ATTACK","Rise",30,0],["RELEASE","Fall",46,0],["INPUT","Input",50,0],["OUTPUT","Output",50,0],["SAFE","Safe clip",0,1],["EVEN","Even",0,1],["ORDER","Order",0,1],["SRC1","Source 1",0,1],["DST1","Target 1",0,1],["DEPTH1","Depth 1",50,0],["SRC2","Source 2",0,1],["DST2","Target 2",0,1],["DEPTH2","Depth 2",50,0],["SRC3","Source 3",0,1],["DST3","Target 3",0,1],["DEPTH3","Depth 3",50,0],["SRC4","Source 4",0,1],["DST4","Target 4",0,1],["DEPTH4","Depth 4",50,0],["SRC5","Source 5",0,1],["DST5","Target 5",0,1],["DEPTH5","Depth 5",50,0],["SRC6","Source 6",0,1],["DST6","Target 6",0,1],["DEPTH6","Depth 6",50,0],["SRC7","Source 7",0,1],["DST7","Target 7",0,1],["DEPTH7","Depth 7",50,0],["SRC8","Source 8",0,1],["DST8","Target 8",0,1],["DEPTH8","Depth 8",50,0],["SRC9","Source 9",0,1],["DST9","Target 9",0,1],["DEPTH9","Depth 9",50,0],["SRC10","Source 10",0,1],["DST10","Target 10",0,1],["DEPTH10","Depth 10",50,0],["SRC11","Source 11",0,1],["DST11","Target 11",0,1],["DEPTH11","Depth 11",50,0],["SRC12","Source 12",0,1],["DST12","Target 12",0,1],["DEPTH12","Depth 12",50,0],["SRC13","Source 13",0,1],["DST13","Target 13",0,1],["DEPTH13","Depth 13",50,0],["SRC14","Source 14",0,1],["DST14","Target 14",0,1],["DEPTH14","Depth 14",50,0],["SRC15","Source 15",0,1],["DST15","Target 15",0,1],["DEPTH15","Depth 15",50,0],["SRC16","Source 16",0,1],["DST16","Target 16",0,1],["DEPTH16","Depth 16",50,0],["SRC17","Source 17",0,1],["DST17","Target 17",0,1],["DEPTH17","Depth 17",50,0],["SRC18","Source 18",0,1],["DST18","Target 18",0,1],["DEPTH18","Depth 18",50,0],["SRC19","Source 19",0,1],["DST19","Target 19",0,1],["DEPTH19","Depth 19",50,0],["SRC20","Source 20",0,1],["DST20","Target 20",0,1],["DEPTH20","Depth 20",50,0],["SRC21","Source 21",0,1],["DST21","Target 21",0,1],["DEPTH21","Depth 21",50,0],["SRC22","Source 22",0,1],["DST22","Target 22",0,1],["DEPTH22","Depth 22",50,0],["SRC23","Source 23",0,1],["DST23","Target 23",0,1],["DEPTH23","Depth 23",50,0],["SRC24","Source 24",0,1],["DST24","Target 24",0,1],["DEPTH24","Depth 24",50,0],["SRC25","Source 25",0,1],["DST25","Target 25",0,1],["DEPTH25","Depth 25",50,0],["SRC26","Source 26",0,1],["DST26","Target 26",0,1],["DEPTH26","Depth 26",50,0],["SRC27","Source 27",0,1],["DST27","Target 27",0,1],["DEPTH27","Depth 27",50,0],["SRC28","Source 28",0,1],["DST28","Target 28",0,1],["DEPTH28","Depth 28",50,0],["SRC29","Source 29",0,1],["DST29","Target 29",0,1],["DEPTH29","Depth 29",50,0],["SRC30","Source 30",0,1],["DST30","Target 30",0,1],["DEPTH30","Depth 30",50,0],["SRC31","Source 31",0,1],["DST31","Target 31",0,1],["DEPTH31","Depth 31",50,0],["SRC32","Source 32",0,1],["DST32","Target 32",0,1],["DEPTH32","Depth 32",50,0],["CHANNEL","Channel",0,1],["SEAM1","Seam",50,0],["SEAM2","Seam",50,0],["SEAM3","Seam",50,0],["SEAM4","Seam",50,0],["SEAM5","Seam",50,0],["SEAM6","Seam",50,0],["SEAM7","Seam",50,0],["SEAM8","Seam",50,0],["SEAM9","Seam",50,0],["SEAM10","Seam",50,0],["SEAM11","Seam",50,0],["SEAM12","Seam",50,0],["SEAM13","Seam",50,0],["SEAM14","Seam",50,0],["SEAM15","Seam",50,0],["SEAM16","Seam",50,0],["SEAM17","Seam",50,0],["SEAM18","Seam",50,0],["SEAM19","Seam",50,0],["SEAM20","Seam",50,0],["SEAM21","Seam",50,0],["SEAM22","Seam",50,0],["SEAM23","Seam",50,0],["SEAM24","Seam",50,0],["SEAM25","Seam",50,0],["SEAM26","Seam",50,0],["SEAM27","Seam",50,0],["SEAM28","Seam",50,0],["SEAM29","Seam",50,0],["SEAM30","Seam",50,0],["SEAM31","Seam",50,0],["SEAM32","Seam",50,0],["STEPS1","Steps",100,0],["STEPS2","Steps",100,0],["STEPS3","Steps",100,0],["STEPS4","Steps",100,0],["STEPS5","Steps",100,0],["STEPS6","Steps",100,0],["STEPS7","Steps",100,0]]}};
// SPL LABS END
// Keys describe stable controls, independent of the language of the SPL source.
M.labMessage = (kind,id) => {
  const base=id.toLowerCase().replace(/\d+$/,'');
  if((kind==='pitch'||kind==='beat') && !/^(rate|wave|phase|rise|fall|attack|release|input|output|safe|even|order|src|dst|depth|channel)$/.test(base))
    return 'labs-'+kind+'-'+base;
  if(kind==='modulation' && !/^(rate|wave|phase|rise|fall|attack|release|input|output|safe|even|order|src|dst|depth|channel)$/.test(base))
    return 'labs-modulation-'+base;
  return 'labs-' + (kind==='space' && ['width','tone','trim','size','pre','decay','tail','wait','bass','treble','drift','lowcut','ir','original','space','diffusion','dose','corner','span','wet'].includes(base)? 'space-' : '') + ((['kind','band','join'].includes(base) || kind==='dynamics' && ['offset','edge','shape'].includes(base)) ? kind+'-' : '') + base;
};
for (const [name, lab] of Object.entries(M.LABS)) {
  M.INS_COST[name] = lab.cost;
  M.INSERT_TYPES.push({ name, keyed:true, kind: lab.kind==='beat'?'rhythm':lab.kind==='eq'?'filter':lab.kind==='delay'?'echo':lab.kind, mix: lab.mix,
    get help() { return /** @type {any} */ (window).S88L10n?.fromKey(lab.key); },
    params: lab.fields.map(([id,label,def]) => ({
      id: id.toLowerCase(), def, min: 0, max: 100,
      get label() {
        const n=Number(id.match(/\d+$/)?.[0] || 0);
        return /** @type {any} */ (window).S88L10n?.fromKey(M.labMessage(lab.kind,id)+'-label',{n}) || label;
      }
    })) });
}
M.INS_COST.LOOPLAB = 1200;
M.INSERT_TYPES.push({ name:'LOOPLAB', kind:'echo', mix:50,
  get help() { return /** @type {any} */ (window).S88L10n?.t('looplab-intro'); },
  params: [...[1,2,3,4].flatMap(n => [
    ['mode',0,0,4], ['steps',16,1,64], ['medium',0,0,5], ['wear',40,0,100],
    ['feedback',100,0,100], ['level',75,0,150], ['reverse',0,0,1], ['freeze',0,0,1],
    ['restore',0,0,1], ['dip',0,0,100], ['period',16,1,64], ['undo',0,0,1]
  ].map(([id,def,min,max]) => ({ id:String(id)+n, label:n+' '+id, def:+def, min:+min, max:+max,
    list: id === 'mode' ? ['Clear','Record','Play','Overdub','Stop'] :
      id === 'medium' ? ['Clean','Digital','Tape','Room','Film','Disc'] : max === 1 ? ['Off','On'] : undefined }))),
    ...[1,2,3,4].map(n=>({id:'pan'+n,label:n+' pan',def:0,min:-100,max:100}))] });
M.rowsOf = x => Array.from({ length: 8 }, (_, l) => (Array.isArray(x?.rows) ? String(x.rows[l] ?? '') : ''));
/** a lane's 16 steps (BeatRows.h) */
M.readRow = (text, lane) => {
  const most = lane === 3 ? 24 : 100, least = lane === 3 ? -24 : lane === 4 ? -100 : 0, words = String(text || '').split(' ').filter(Boolean);
  return Array.from({ length: 16 }, (_, i) => {
    const [, n, rest] = /^(\.|-?\d+(?:\.\d+)?)?(.*)$/.exec(words[i] || '.') || [], chance = /\?(\d+)/.exec(rest);
    return { much: n && n !== '.' ? Math.min(most, Math.max(least, Number(n))) || 0 : 0, likely: chance ? Math.min(100, Number(chance[1])) : 100, tied: rest.includes('_'), glides: rest.includes('/') };
  });
};
/** and its text again, without the rests at its end */
M.writeRow = steps => steps.map(s => (s.much ? String(+s.much.toFixed(2)) : '.') + (s.likely < 100 ? '?' + Math.round(s.likely) : '') + (s.tied ? '_' : '') + (s.glides ? '/' : '')).join(' ').replace(/( \.)+$/, '').replace(/^\.$/, '');
// Each effect's SETTING cube (docs/CUBE.md, "Kernel cubes"): its three most musical settings, X, Y and Z, each
// 'id rule' and, where the engine reads its 0..100 as a quantity, 'scale low high unit' as an SPL control says it
// (the @insert SPL files and src/stellate88: Insert.cpp, Reverb.cpp, FxPack.cpp, FirEcho.cpp). The rule is the space the
// axis is even in: step (a list, a division: never between), oct (a cutoff, a rate: octaves), db (a drive, a level, a
// threshold: decibels), time (log time), decay (feedback as the repeats it takes to die away, log), slope (a ratio as
// 1 - 1/ratio), lin. No quantity: the setting's own 0..100, in %. An SPL effect says its own (`cube` in its program).
M.FX_CUBE = {
  'ADVANCE NOTICE': ['early lin', 'damage lin', 'water lin'],
  WEATHER: ['wind lin', 'rain lin', 'fog lin'],
  'LAUGH TRACK': ['crowd lin', 'chance lin', 'level lin'],
  AMP: ['gain lin', 'middle lin', 'treble lin'],
};
// Each built-in insert's PICTURE (docs/PICTURES.md), where it can be measured: its kind, then each handle a setting's id and
// its role. The probe runs the insert's own port to the DSP-88's microcode (S88Micro.PORTED, written from its SPL twin,
// held to the C++ by tests/s88micro.cpp), so the picture is what the insert does; the handles are its twin's (the
// `handle` lines of ui/spl/effects; a|b, b's handle once b is set, as TREMOLO's SYNC takes over from its RATE). An
// insert not here keeps its SETTING cube as its face (docs/PICTURES.md).
M.FX_PICTURE = {
};
M.FX_PICTURE_BY = {};
// ---- the MXA-88 desk (section 35): a kit pad's strip (inserts, EQ, level, pan, sends)
M.PAD_STRIP_DEFAULTS = () => ({ level: 100, pan: 0, sends: [], sendPre: [], inserts: [], eq: null });
// a pad's strip as it came (none, or every value at its default): the pad plays into its track as it always did
M.padStripPass = s => !s || ((s.level == null || s.level === 100) && !s.pan && s.depth == null && !(s.sends || []).some(x => x) && !(s.inserts || []).some(x => x && x.type !== 'OFF') && M.eqFlat(s.eq));
M.eqFlat = e => !e || e.on === 0 || ((e.low == null || e.low === 64) && (e.mid == null || e.mid === 64) && (e.high == null || e.high === 64) && !(/** @type {number} */ (e.cut) > 0));
/** a new bus: what goes in comes out, until it is given an effect @param {number} k @param {any} [o] */
M.newBus = (k, o) => Object.assign({ name: 'Bus ' + (k + 1), color: M.COLORS[(k + 4) % 8], level: 100, pan: 0, out: 0, sends: [], sendPre: [], mute: 0, solo: 0, inserts: [] }, o);
// Looplab records a track. Other chains cannot host its recorder.
M.offeredInserts = (track = true) => M.INSERT_TYPES.filter(t => (track || t.name !== 'LOOPLAB') && !t.idle && !['OFF', 'USER'].includes(t.name));
M.insert = o => { const t = M.INSERT_TYPES.find(x => x.name === ((o && o.type) || 'OFF')) || M.INSERT_TYPES[0];
  // Earlier DelayLab presets end after Scatter. Preserve all routing indices.
  if (o && t.name === 'DELAYLAB' && o.p?.length === t.params.length - M.LABS.DELAYLAB.count)
    o = { ...o, p: [...o.p, ...Array(M.LABS.DELAYLAB.count).fill(0)] };
  return Object.assign({ type: t.name, p: t.params.length ? t.params.map(q => q.def) : [50, 50, 50, 50], mix: t.mix != null ? t.mix : 100, mode: 0, on: 1 }, o); };
// A cell is row * 5 + column. Wrap a long chain back along the next row
// so even the turn between rows is a seam. Slot indices still name lanes.
M.gridOf = (strip, list = strip?.inserts || []) => {
  const used = new Set(), fresh = new Set(), rawJoins = Array.isArray(strip?.joins) ? strip.joins : null, serial = !rawJoins;
  // Reserve valid existing cells first so prepending a new effect keeps existing tiles and their joins intact.
  const taken = new Set(), seen = new Set();
  for (const x of list) {
    if (!x || x.type === 'OFF') continue;
    if (Number.isInteger(x.cell) && x.cell >= 0 && x.cell < 15 && !taken.has(x.cell)) taken.add(x.cell);
  }
  const inserts = list.map(x => {
    if (!x || x.type === 'OFF') return x;
    let cell = x.cell;
    if (!Number.isInteger(cell) || cell < 0 || cell >= 15 || seen.has(cell)) {
      for (let i = 0; ; i++) {
        cell = i % 10 < 5 ? i : i + 4 - 2 * (i % 5);
        if (!taken.has(cell)) break;
      }
      fresh.add(cell);
      taken.add(cell);
    } else seen.add(cell);
    used.add(cell);
    return { ...x, cell };
  });
  const joins = rawJoins ? rawJoins.filter((/** @type {LabJoin} */ j) =>
    (j.from===-1 || used.has(j.from)) && (j.to===-1 ? used.size>0 : used.has(j.to)) && !fresh.has(j.from) && !fresh.has(j.to)) : [];
  let last = -1;
  for (const x of inserts) if (x && x.type !== 'OFF') {
    const to = x.cell;
    // Appending through insert.add follows the same turns as a saved row.
    const next = last === 4 || last === 5 ? last + 5 :
      last >= 6 && last <= 9 ? last - 1 : last + 1;
    const follows = last >= 0 && next === to;
    const from = serial || follows ? last : to - 1;
    if (from >= 0 && (serial || (fresh.has(to) && (follows || to % 5 && used.has(from)))))
      joins.push({ from, to, kind: 'all', level: 100, split: 50 });
    last = to;
  }
  return { inserts, joins };
};
M.gridOrder = grid => {
  const cells=new Set(grid.inserts.filter(x=>x && x.type!=='OFF').map(x=>x.cell));
  const order=[];
  while (cells.size) {
    const root=[...cells].find(b=>!grid.joins.some(j=>j.to===b && cells.has(j.from)));
    if (root==null) break;
    cells.delete(root);
    order.push(root);
  }
  return order;
};
M.gridError = grid => {
  if (!Array.isArray(grid?.inserts) || !Array.isArray(grid.joins)) return 'Choose a saved grid.';
  if (grid.inserts.length>15 || grid.joins.length>54) return 'The grid holds 15 effects.';
  const cells = new Set(), pairs = new Set();
  for (const x of grid.inserts) {
    if (!x || !M.INSERT_TYPES.some(q => q.name === x.type)) return 'Choose an effect.';
    if (x.type === 'OFF') continue;
    if (!Number.isInteger(x.cell) || x.cell < 0 || x.cell >= 15 || cells.has(x.cell))
      return 'Choose an empty place in the grid.';
    cells.add(x.cell);
  }
  for (const j of grid.joins) {
    const a = j?.from, b = j?.to, pair = Math.min(a,b)*16 + Math.max(a,b);
    if (a===-1) {
      if (pairs.has(pair) || (b===-1 ? !cells.size || j.kind!=='all' :
          !cells.has(b) || !['all','lows','highs','loud','quiet'].includes(j.kind)))
        return 'Choose an input and a level.';
    } else if (!cells.has(a) || !cells.has(b) || a === b || pairs.has(pair) ||
        Math.abs(a%5-b%5)>1 || Math.abs(Math.floor(a/5)-Math.floor(b/5))>1)
      return 'Choose two effects that touch.';
    pairs.add(pair);
    if (!['all','lows','highs','loud','quiet','removed','listens'].includes(j.kind))
      return 'Choose a routing.';
    if (![j.level,j.split].every(v => Number.isFinite(v) && v >= 0 && v <= 100))
      return 'Level and split run from 0 to 100.';
  }
  if (M.gridOrder(grid).length!==cells.size)
    return 'That would send sound back into itself. Break a join first.';
  return '';
};
// Mangles (MIDI generators and rewriters per track, in list order; docs/STELLATE88.md section 4). The engine's own
// table (src/stellate88/Mangles.cpp); tests/wasm.test.mjs checks they agree. kind 'gen' | 'rew'; modes: the track
// modes it works on; text: the mangle has a text field p.text (def, drums: its default on a drum track); params:
// p[id], min..max, def, list (the value is an index into it).
M.MANGLES = [
  {"name": "EUCLID", "kind": "gen", "modes": [0, 1, 3], "text": null, "params": [{"id": "steps", "label": "STEPS", "min": 1, "max": 32, "def": 16, "help": "THE CYCLE, IN STEPS (IT CAN RUN AGAINST THE BAR)"}, {"id": "hits", "label": "HITS", "min": 0, "max": 32, "def": 5, "help": "HOW MANY HITS, SPREAD AS EVENLY AS THEY GO"}, {"id": "rot", "label": "ROTATE", "min": 0, "max": 31, "def": 0, "help": "TURN THE PATTERN"}, {"id": "note", "label": "NOTE", "min": 0, "max": 127, "def": 36, "help": "THE NOTE (ON DRUMS: 36 = PAD 1, 37 = PAD 2 AND ON, OR THE PAD FROM 0)"}, {"id": "vel", "label": "VELOCITY", "min": 1, "max": 127, "def": 100, "help": "HOW HARD"}, {"id": "accent", "label": "ACCENT", "min": 0, "max": 16, "def": 0, "help": "ACCENT EVERY NTH HIT (0: NONE)"}, {"id": "len", "label": "LENGTH", "min": 1, "max": 16, "def": 1, "help": "NOTE LENGTH IN STEPS"}], "help": "HITS SPREAD EVENLY OVER A CYCLE OF STEPS"},
  {"name": "GROOVE", "kind": "gen", "modes": [3], "text": {"def": "HOUSE", "drums": "HOUSE", "help": "A GENRE'S DRUMS (ITS LANES ARE KEPT IN lanes)"}, "params": [{"id": "K", "label": "KICK", "min": 0, "max": 15, "def": 0, "help": "THE PAD THE KICK LANE PLAYS"}, {"id": "S", "label": "SNARE", "min": 0, "max": 15, "def": 1, "help": "THE PAD THE SNARE LANE PLAYS"}, {"id": "C", "label": "CLAP", "min": 0, "max": 15, "def": 4, "help": "THE PAD THE CLAP LANE PLAYS"}, {"id": "H", "label": "HAT", "min": 0, "max": 15, "def": 2, "help": "THE PAD THE CLOSED HAT LANE PLAYS"}, {"id": "O", "label": "OPEN HAT", "min": 0, "max": 15, "def": 3, "help": "THE PAD THE OPEN HAT LANE PLAYS"}, {"id": "T", "label": "TOM", "min": 0, "max": 15, "def": 5, "help": "THE PAD THE TOM LANE PLAYS"}, {"id": "R", "label": "RIDE", "min": 0, "max": 15, "def": 6, "help": "THE PAD THE RIDE LANE PLAYS"}, {"id": "B", "label": "BELL", "min": 0, "max": 15, "def": 7, "help": "THE PAD THE BELL LANE PLAYS"}], "help": "A GENRE'S DRUM LANES (Kx...x... PER LANE), MAPPED TO THE KIT"},
  {"name": "ARP", "kind": "gen", "modes": [0, 1], "text": null, "params": [{"id": "mode", "label": "MODE", "min": 0, "max": 5, "def": 0, "list": ["UP", "DOWN", "UP-DOWN", "RANDOM", "ORDER", "CHORD"], "help": "THE ORDER IT PLAYS THE HELD NOTES IN"}, {"id": "rate", "label": "RATE", "min": 0, "max": 4, "def": 1, "list": ["1/8", "1/16", "1/32", "1/8 T", "1/16 T"], "help": "HOW FAST"}, {"id": "oct", "label": "OCTAVES", "min": 1, "max": 4, "def": 1, "help": "OVER HOW MANY OCTAVES"}, {"id": "gate", "label": "GATE", "min": 5, "max": 100, "def": 60, "help": "NOTE LENGTH, % OF A STEP"}, {"id": "latch", "label": "LATCH", "min": 0, "max": 1, "def": 0, "list": ["OFF", "ON"], "help": "KEEP PLAYING AFTER THE KEYS ARE LET GO"}], "help": "PLAYS THE NOTES HELD (IN THE PATTERN OR FROM MIDI) ONE AT A TIME"},
  {"name": "PROGRESSION", "kind": "gen", "modes": [0, 1], "text": {"def": "SONG", "drums": "SONG", "help": "'SONG' FOLLOWS THE CHORD TRACK; OR ROMAN NUMERALS (i VI III VII) OR CHORDS (Dm7 Bb C/E)"}, "params": [{"id": "bars", "label": "BARS", "min": 1, "max": 8, "def": 2, "help": "BARS PER CHORD (YOUR OWN TEXT)"}, {"id": "style", "label": "STYLE", "min": 0, "max": 5, "def": 0, "list": ["BLOCK", "STAB", "OFFBEAT", "STRUM", "PAD", "ARP"], "help": "HOW THE CHORDS ARE PLAYED"}, {"id": "low", "label": "LOW NOTE", "min": 24, "max": 84, "def": 48, "help": "THE LOWEST NOTE OF THE VOICING"}, {"id": "spread", "label": "SPREAD", "min": 0, "max": 2, "def": 0, "help": "OPEN THE VOICING BY OCTAVES"}, {"id": "vel", "label": "VELOCITY", "min": 1, "max": 127, "def": 90, "help": "HOW HARD"}], "help": "WRITES THE CHORDS OF A PROGRESSION (A MONO TRACK PLAYS THE ROOTS)"},
  {"name": "ACID", "kind": "gen", "modes": [1], "text": null, "params": [{"id": "seed", "label": "SEED", "min": 1, "max": 999, "def": 1, "help": "A NEW NUMBER, A NEW LINE"}, {"id": "steps", "label": "STEPS", "min": 1, "max": 32, "def": 16, "help": "THE LINE'S LENGTH"}, {"id": "density", "label": "DENSITY", "min": 0, "max": 100, "def": 65, "help": "% OF STEPS THAT PLAY"}, {"id": "slide", "label": "SLIDE", "min": 0, "max": 100, "def": 25, "help": "% OF NOTES THAT SLIDE IN"}, {"id": "accent", "label": "ACCENT", "min": 0, "max": 100, "def": 25, "help": "% OF NOTES ACCENTED"}, {"id": "range", "label": "RANGE", "min": 1, "max": 3, "def": 1, "help": "OCTAVES"}, {"id": "lock", "label": "LOCK", "min": 0, "max": 1, "def": 1, "list": ["OFF", "ON"], "help": "ON: THE SAME LINE EVERY BAR UNTIL THE SEED CHANGES"}, {"id": "note", "label": "ROOT", "min": 24, "max": 72, "def": 36, "help": "THE LINE'S LOWEST ROOT"}], "help": "AN ACID LINE IN THE SONG'S SCALE: SLIDES AND ACCENTS"},
  {"name": "THEME", "kind": "gen", "modes": [0, 1, 3], "text": {"def": "1-..5-..3-.21-..", "drums": "Kx...x...x...x...Hx.x.x.x.x.x.x.x.", "help": "A STELLATE THEME: . REST, - HOLD, 1..9 DEGREES, a..i DEGREES BELOW; DRUMS: Kx..X. PER LANE"}, "params": [{"id": "note", "label": "OCTAVE NOTE", "min": 24, "max": 96, "def": 60, "help": "WHERE DEGREE 1 SITS"}, {"id": "follow", "label": "FOLLOW", "min": 0, "max": 2, "def": 0, "list": ["DEGREE", "SEMITONE", "NONE"], "help": "HOW IT FOLLOWS THE CHORD TRACK"}, {"id": "vel", "label": "VELOCITY", "min": 1, "max": 127, "def": 100, "help": "HOW HARD"}, {"id": "len", "label": "GATE", "min": 10, "max": 100, "def": 90, "help": "NOTE LENGTH, % OF ITS STEPS"}], "help": "PLAYS A THEME IN THE STELLATE LANGUAGE OVER THE CHORD TRACK"},
  {"name": "FOLLOW", "kind": "rew", "modes": [0, 1], "text": null, "params": [{"id": "how", "label": "HOW", "min": 0, "max": 1, "def": 0, "list": ["DEGREE", "SEMITONE"], "help": "DEGREE: MOVE IN THE SCALE; SEMITONE: MOVE THE SHAPE"}], "help": "TRANSPOSES NOTES WRITTEN ON THE KEY'S CHORD TO THE CHORD TRACK"},
  {"name": "SCALE", "kind": "rew", "modes": [0, 1], "text": null, "params": [{"id": "how", "label": "HOW", "min": 0, "max": 1, "def": 0, "list": ["SNAP", "DROP"], "help": "NOTES OUT OF THE SCALE: MOVED TO THE NEAREST, OR DROPPED"}], "help": "KEEPS NOTES IN THE SONG'S SCALE"},
  {"name": "CHORD", "kind": "rew", "modes": [0], "text": null, "params": [{"id": "kind", "label": "KIND", "min": 0, "max": 7, "def": 0, "list": ["TRIAD", "SEVENTH", "SUS", "OPEN", "OCTAVE", "POWER", "SIXTH", "NINTH"], "help": "THE CHORD BUILT ON EACH NOTE, IN THE SCALE"}, {"id": "inversion", "label": "INVERSION", "min": 0, "max": 3, "def": 0, "help": "THE LOWEST TONES MOVED UP AN OCTAVE"}, {"id": "spread", "label": "SPREAD", "min": 0, "max": 2, "def": 0, "help": "OPEN THE CHORD BY OCTAVES"}], "help": "MAKES EVERY NOTE A CHORD"},
  {"name": "HARMONY", "kind": "rew", "modes": [0], "text": null, "params": [{"id": "interval", "label": "INTERVAL", "min": 0, "max": 9, "def": 5, "list": ["-OCT", "-6TH", "-5TH", "-4TH", "-3RD", "+3RD", "+4TH", "+5TH", "+6TH", "+OCT"], "help": "A SECOND VOICE, IN SCALE DEGREES"}, {"id": "chance", "label": "CHANCE", "min": 0, "max": 100, "def": 100, "help": "% OF NOTES HARMONISED"}], "help": "ADDS A HARMONY IN THE SCALE"},
  {"name": "STRUM", "kind": "rew", "modes": [0], "text": null, "params": [{"id": "time", "label": "TIME MS", "min": 0, "max": 120, "def": 25, "help": "BETWEEN STRINGS"}, {"id": "dir", "label": "DIRECTION", "min": 0, "max": 2, "def": 0, "list": ["DOWN", "UP", "ALTERNATE"], "help": "LOW TO HIGH, HIGH TO LOW, OR BOTH IN TURN"}], "help": "SPREADS A CHORD'S NOTES LIKE A STRUM"},
  {"name": "OCTAVE", "kind": "rew", "modes": [0, 1], "text": null, "params": [{"id": "chance", "label": "CHANCE", "min": 0, "max": 100, "def": 50, "help": "% OF NOTES MOVED"}, {"id": "range", "label": "RANGE", "min": -2, "max": 2, "def": 1, "help": "BY HOW MANY OCTAVES (0: UP OR DOWN ONE)"}], "help": "MOVES NOTES BY OCTAVES AT RANDOM"},
  {"name": "SLIDE", "kind": "rew", "modes": [1], "text": null, "params": [{"id": "slide", "label": "SLIDE", "min": 0, "max": 100, "def": 30, "help": "% OF NOTES THAT SLIDE IN"}, {"id": "accent", "label": "ACCENT", "min": 0, "max": 100, "def": 25, "help": "% OF NOTES ACCENTED"}], "help": "ADDS ACID SLIDES AND ACCENTS"},
  {"name": "VELOCITY", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "curve", "label": "CURVE", "min": -100, "max": 100, "def": 0, "help": "SOFTER (-) OR HARDER (+)"}, {"id": "every", "label": "ACCENT EVERY", "min": 0, "max": 16, "def": 4, "help": "ACCENT THE NOTES ON EVERY NTH STEP (0: NONE)"}, {"id": "amount", "label": "ACCENT", "min": 0, "max": 60, "def": 20, "help": "HOW MUCH LOUDER AN ACCENT IS"}, {"id": "random", "label": "RANDOM", "min": 0, "max": 100, "def": 0, "help": "% OF RANDOM VARIATION"}], "help": "SHAPES HOW HARD NOTES PLAY"},
  {"name": "HUMANIZE", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "time", "label": "TIME MS", "min": 0, "max": 40, "def": 8, "help": "EARLY OR LATE, AT MOST"}, {"id": "vel", "label": "VELOCITY %", "min": 0, "max": 50, "def": 10, "help": "SOFTER OR HARDER, AT MOST"}], "help": "PLAYS A LITTLE LIKE A PERSON"},
  {"name": "THIN", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "chance", "label": "CHANCE", "min": 0, "max": 100, "def": 30, "help": "% OF NOTES DROPPED"}, {"id": "keep", "label": "KEEP BEATS", "min": 0, "max": 1, "def": 1, "list": ["OFF", "ON"], "help": "NEVER DROP A NOTE ON THE BEAT"}], "help": "DROPS NOTES AT RANDOM"},
  {"name": "ROLL", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "chance", "label": "CHANCE", "min": 0, "max": 100, "def": 25, "help": "% OF NOTES ROLLED"}, {"id": "count", "label": "COUNT", "min": 2, "max": 8, "def": 3, "help": "HITS IN A STEP"}, {"id": "decay", "label": "DECAY", "min": 0, "max": 100, "def": 30, "help": "EACH HIT SOFTER BY"}], "help": "TURNS NOTES INTO ROLLS"},
  {"name": "ECHO", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "time", "label": "TIME", "min": 0, "max": 8, "def": 3, "list": ["1/16", "1/8 T", "1/8", "1/8 DOT", "1/4 T", "1/4", "1/4 DOT", "1/2", "1 BAR"], "help": "BETWEEN REPEATS"}, {"id": "repeats", "label": "REPEATS", "min": 1, "max": 8, "def": 2, "help": "HOW MANY"}, {"id": "decay", "label": "DECAY", "min": 0, "max": 100, "def": 40, "help": "EACH REPEAT SOFTER BY"}, {"id": "pitch", "label": "PITCH", "min": -12, "max": 12, "def": 0, "help": "SEMITONES PER REPEAT"}], "help": "REPEATS NOTES, AS MIDI"},
  {"name": "DEVELOP", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "word", "label": "WORD", "min": 0, "max": 31, "def": 0, "list": ["AGAIN", "UP", "SLOW", "HEAD", "FLIPPED", "BACKWARDS", "OCTAVES", "BUSIER", "SPARSER", "HALF", "PEDAL", "WALKS", "EIGHTHS", "GROWS", "LANDS", "CARRIES", "ANSWER", "SHORTER", "LATER", "LONGER", "DOUBLED", "PICKUP", "NO PICK", "PADS", "RINGS", "CHUGS", "PICKS", "HATS", "RIDE", "FILL", "STOPS", "OUT"], "help": "WHAT HAPPENS TO THE BAR (THE STELLATE BAND'S WORDS)"}, {"id": "every", "label": "EVERY", "min": 1, "max": 16, "def": 4, "help": "A CYCLE OF THIS MANY BARS"}, {"id": "on", "label": "ON BAR", "min": 1, "max": 16, "def": 4, "help": "THE BAR OF THE CYCLE IT HAPPENS ON"}], "help": "DEVELOPS THE BAR THE WAY THE STELLATE BAND DOES"},
  {"name": "JOIN", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "gap", "label": "GAP", "min": 0, "max": 8, "def": 1, "help": "JOIN NOTES AT MOST THIS MANY STEPS APART (0: TOUCHING)"}, {"id": "pitch", "label": "PITCH", "min": 0, "max": 2, "def": 0, "list": ["SAME", "NEAR", "ANY"], "help": "WHICH NOTES JOIN: THE SAME PITCH, WITHIN A TONE, OR ANY"}, {"id": "vel", "label": "VELOCITY", "min": 0, "max": 1, "def": 0, "list": ["FIRST", "LOUDEST"], "help": "THE JOINED NOTE'S VELOCITY"}], "help": "TIES REPEATED OR NEIGHBOURING NOTES INTO LONGER ONES"},
  {"name": "SPLIT", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "how", "label": "HOW", "min": 0, "max": 1, "def": 0, "list": ["COUNT", "GRID"], "help": "INTO A COUNT OF PIECES, OR AT EVERY STEP"}, {"id": "count", "label": "COUNT", "min": 2, "max": 8, "def": 2, "help": "PIECES PER NOTE"}, {"id": "shape", "label": "VELOCITY", "min": 0, "max": 3, "def": 0, "list": ["FLAT", "FALLING", "RISING", "ACCENT FIRST"], "help": "THE PIECES' VELOCITIES"}, {"id": "gate", "label": "GATE", "min": 10, "max": 100, "def": 80, "help": "EACH PIECE'S LENGTH, %"}], "help": "DIVIDES EACH NOTE INTO REPEATS"},
  {"name": "USER", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "k1", "label": "K1", "min": 0, "max": 127, "def": 64, "help": "THE DESIGN'S FIRST SETTING"}, {"id": "k2", "label": "K2", "min": 0, "max": 127, "def": 64, "help": "THE DESIGN'S SECOND SETTING"}, {"id": "k3", "label": "K3", "min": 0, "max": 127, "def": 64, "help": "THE DESIGN'S THIRD SETTING"}, {"id": "k4", "label": "K4", "min": 0, "max": 127, "def": 64, "help": "THE DESIGN'S FOURTH SETTING"}], "help": "A MANGLE OF YOUR OWN, MADE ON DESIGN"}
];
// Engine labels are part of the wire format. Resolve captions only in the UI.
/** @type {Readonly<Record<string, string>>} */
const mangleLabels = {
  'ACCENT': 'tree-accent',
  'ACCENT EVERY': 'mangle-label-accent-every',
  'BARS': 'tx-param-bars',
  'BELL': 'compose-drum-bell',
  'CHANCE': 'tree-chance',
  'CLAP': 'compose-drum-clap',
  'COUNT': 'tree-count',
  'CURVE': 'tree-curve',
  'DECAY': 'tree-decay',
  'DENSITY': 'tx-param-density',
  'DIRECTION': 'tree-direction',
  'EVERY': 'tree-every',
  'FOLLOW': 'tree-follow',
  'GAP': 'tx-param-gap',
  'GATE': 'tx-param-gate',
  'HAT': 'compose-drum-hat',
  'HITS': 'tx-param-hits',
  'HOW': 'tree-how',
  'INTERVAL': 'tx-param-interval',
  'INVERSION': 'mangle-label-inversion',
  'KEEP BEATS': 'mangle-label-keep-beats',
  'KICK': 'compose-drum-kick',
  'KIND': 'tx-param-kind',
  'LATCH': 'tree-latch',
  'LENGTH': 'tree-length',
  'LOCK': 'tree-lock',
  'LOW NOTE': 'mangle-label-low-note',
  'MODE': 'tx-param-mode',
  'NOTE': 'tx-param-note',
  'OCTAVE NOTE': 'mangle-label-octave-note',
  'OCTAVES': 'tree-octaves',
  'ON BAR': 'mangle-label-on-bar',
  'OPEN HAT': 'compose-drum-open-hat',
  'PITCH': 'tree-pitch',
  'RANDOM': 'tree-random',
  'RANGE': 'tx-param-range',
  'RATE': 'tx-param-rate',
  'REPEATS': 'mangle-label-repeats',
  'RIDE': 'mangle-label-ride',
  'ROOT': 'tree-root',
  'ROTATE': 'tx-param-rotate',
  'SEED': 'tree-seed',
  'SLIDE': 'tree-slide',
  'SNARE': 'compose-drum-snare',
  'SPREAD': 'tree-spread',
  'STEPS': 'tx-param-steps',
  'STYLE': 'tx-param-style',
  'TIME': 'tree-time',
  'TIME MS': 'mangle-label-time-ms',
  'TOM': 'compose-drum-tom',
  'VELOCITY': 'tx-param-velocity',
  'VELOCITY %': 'mangle-label-velocity-percent',
  'WORD': 'tree-word',
};
M.mangleLabel = label => {
  const key = mangleLabels[label];
  return key && window.S88L10n ? window.S88L10n.t(key) : label;
};
M.DEVELOP_WORDS = /** @type {string[]} */ (/** @type {MangleDef} */ (M.MANGLES.find(m => m.name === 'DEVELOP')).params[0].list);
M.mangle = (type, o, drums) => { const t = M.MANGLES.find(m => m.name === type); if (!t) return null; const p = /** @type {Record<string, any>} */ ({});
  t.params.forEach(q => { p[q.id] = q.def; }); if (t.text) p.text = drums ? t.text.drums : t.text.def;
  return { type, on: 1, p: Object.assign(p, o && o.p) }; };
// Perform: smoothing for ramps, and the stutter's lengths
M.SMOOTH = ['JUMP', 'STEP', '1/4', '1 BAR', '2 BARS', '4 BARS', '1/2', '8 BARS']; // (the engine's order; 1/2 and 8 BARS last)
M.STUTTER_LENS = ['1/4', '1/8', '1/16', '1/32', 'SHRINK'];
// DSP-88 TRANSITION (src/stellate88/Remix.h; REMIX in the code, the song's key song.remix): the old STUTTER grown up. A
// pad pressed arms it for the end of the scene playing: it runs its length up to there (quant END), then the next scene
// plays clean. song.remix is what it (and the STUTTER parameter, held, at once) does; the bridge's remix(mode, opts) can
// override any of it. The JSON stores names (an index loads too).
// Generated from ui/transitions by tools/spl_transitions.mjs
M.TX_OPS = ["STUTTER","SLOWDOWN","SPEEDUP","HALF","DOUBLE","REVERSE","SHUFFLE","SCRATCH","GATE","BUILD","ECHOOUT","FILTERDROP","PICKUP","AUTO","CHOPPER","SPLICER","DRY","REST"];
M.TRANSITIONS = [
  {"name":"STUTTER","icon":"rx:STUTTER","pad":"rx:STUTTER","colour":"t0","op":"STUTTER", get tip() { return window.S88L10n?.t('model-transition-stutter') ?? ''; } },
  {"name":"SLOWDOWN","icon":"rx:SLOWDOWN","pad":"rx:SLOWDOWN","colour":"t4","op":"SLOWDOWN", get tip() { return window.S88L10n?.t('model-transition-slowdown') ?? ''; } },
  {"name":"SPEED UP","icon":"rx:SPEED UP","pad":"rx:SPEED UP","colour":"t1","op":"SPEEDUP", get tip() { return window.S88L10n?.t('model-transition-speed-up') ?? ''; } },
  {"name":"HALF TIME","icon":"rx:HALF TIME","pad":"rx:HALF TIME","colour":"t5","op":"HALF", get tip() { return window.S88L10n?.t('model-transition-half-time') ?? ''; } },
  {"name":"DOUBLE TIME","icon":"rx:DOUBLE TIME","pad":"rx:DOUBLE TIME","colour":"t2","op":"DOUBLE", get tip() { return window.S88L10n?.t('model-transition-double-time') ?? ''; } },
  {"name":"REVERSE","icon":"rx:REVERSE","pad":"rx:REVERSE","colour":"t6","op":"REVERSE", get tip() { return window.S88L10n?.t('model-transition-reverse') ?? ''; } },
  {"name":"SHUFFLE","icon":"rx:SHUFFLE","pad":"rx:SHUFFLE","colour":"t3","op":"SHUFFLE", get tip() { return window.S88L10n?.t('model-transition-shuffle') ?? ''; } },
  {"name":"SCRATCH","icon":"rx:SCRATCH","pad":"rx:SCRATCH","colour":"t7","op":"SCRATCH", get tip() { return window.S88L10n?.t('model-transition-scratch') ?? ''; } },
  {"name":"GATE","icon":"rx:GATE","pad":"rx:GATE","colour":"t3","op":"GATE", get tip() { return window.S88L10n?.t('model-transition-gate') ?? ''; } },
  {"name":"BUILD","icon":"rx:BUILD","pad":"rx:BUILD","colour":"t1","op":"BUILD", get tip() { return window.S88L10n?.t('model-transition-build') ?? ''; } },
  {"name":"ECHO OUT","icon":"rx:ECHO OUT","pad":"rx:ECHO OUT","colour":"t4","op":"ECHOOUT", get tip() { return window.S88L10n?.t('model-transition-echo-out') ?? ''; } },
  {"name":"FILTER DROP","icon":"rx:FILTER DROP","pad":"rx:FILTER DROP","colour":"t5","op":"FILTERDROP", get tip() { return window.S88L10n?.t('model-transition-filter-drop') ?? ''; } },
  {"name":"PICKUP","icon":"rx:PICKUP","pad":"rx:PICKUP","colour":"t6","op":"PICKUP", get tip() { return window.S88L10n?.t('model-transition-pickup') ?? ''; } },
  {"name":"AUTO","icon":"rx:AUTO REMIX","pad":"rx:AUTO REMIX","colour":"plus","op":"AUTO", get tip() { return window.S88L10n?.t('model-transition-auto') ?? ''; } },
  {"name":"CHOPPER","icon":"rx:CHOPPER","pad":"rx:CHOPPER","colour":"t0","op":"CHOPPER", get tip() { return window.S88L10n?.t('model-transition-chopper') ?? ''; } },
  {"name":"SPLICER","icon":"rx:SPLICER","pad":"rx:SPLICER","colour":"t2","op":"SPLICER", get tip() { return window.S88L10n?.t('model-transition-splicer') ?? ''; } },
  {"name":"BRAKE","icon":"rx:BRAKE","pad":"rx:BRAKE","colour":"t4", get tip() { return window.S88L10n?.t('model-transition-brake') ?? ''; } },
  {"name":"BOUNCE","icon":"rx:BOUNCE","pad":"rx:BOUNCE","colour":"t2", get tip() { return window.S88L10n?.t('model-transition-bounce') ?? ''; } },
  {"name":"BACKSPIN","icon":"rx:BACKSPIN","pad":"rx:BACKSPIN","colour":"t6", get tip() { return window.S88L10n?.t('model-transition-backspin') ?? ''; } },
  {"name":"VAPOUR","icon":"rx:VAPOUR","pad":"rx:VAPOUR","colour":"t5", get tip() { return window.S88L10n?.t('model-transition-vapour') ?? ''; } },
  {"name":"TRIPWIRE","icon":"rx:TRIPWIRE","pad":"rx:TRIPWIRE","colour":"t0", get tip() { return window.S88L10n?.t('model-transition-tripwire') ?? ''; } },
  {"name":"RATCHET","icon":"rx:RATCHET","pad":"rx:RATCHET","colour":"t1", get tip() { return window.S88L10n?.t('model-transition-ratchet') ?? ''; } },
  {"name":"TAKEOFF","icon":"rx:TAKEOFF","pad":"rx:TAKEOFF","colour":"t3", get tip() { return window.S88L10n?.t('model-transition-takeoff') ?? ''; } },
  {"name":"BREATH","icon":"rx:BREATH","pad":"rx:BREATH","colour":"t7", get tip() { return window.S88L10n?.t('model-transition-breath') ?? ''; } },
  {"name":"DROPIFY","icon":"rx:BUILD","pad":"rx:BUILD","colour":"t1", get tip() { return window.S88L10n?.t('model-transition-dropify') ?? ''; } },
];
M.REMIX_MODES = M.TRANSITIONS.map(t => t.name);
M.REMIX_LENGTHS = ['1/4 BAR', '1/2 BAR', '1 BAR', '2 BARS', '4 BARS', '8 BARS'];
M.REMIX_BARS = [0.25, 0.5, 1, 2, 4, 8];
M.REMIX_QUANTS = ['NOW', '1/16', 'BEAT', 'BAR', 'END'];   // when it starts (and, held, when it ends); END: up to the scene's end
M.REMIX_SLICES = ['SHRINK', '1/4', '1/8', '1/16', '1/32']; // STUTTER's slice (SHRINK: 1/4 -> 1/32 over the length); SHUFFLE: 1/8 or 1/16
M.REMIX_CURVES = ['LIN', 'EXP'];                           // SLOWDOWN and SPEED UP
M.REMIX_EDITS = ['RANDOM', 'SWAP 2+4', 'KICK PUSH', 'LAST BEAT', 'HALF REVERSE', 'ONE TWICE']; // SPLICER's (RANDOM: by seed, each bar)
// CHOPPER's slice is its piece (SHRINK: 1/16) and song.remix.amount (0..100) how chopped; SPLICER cuts in eighths (1/8) or sixteenths
M.REMIX_DEFAULTS = () => ({ mode: 'STUTTER', length: '1 BAR', quant: 'END', mix: 100, target: -1, seed: 1, slice: 'SHRINK', curve: 'EXP' });
// MXA-88, the track trim and the master section (src/stellate88/Mix.h, Master.h): song.mix, all on at gentle settings
M.ROLES = ['AUTO', 'DRUMS', 'BASS', 'LEAD', 'VOICE', 'PAD', 'KEYS', 'OTHER']; // track.role (AUTO: from the mode, name and notes)
/** the bus compressor, off, as it starts (src/stellate88/Model.h BusSettings): dB, :1, ms, ms (0 AUTO), dB, %, Hz */
M.BUS_DEFAULTS = () => ({ bus: 0, busThr: -12, busRatio: 4, busAtk: 10, busRel: 0, busMake: 0, busMix: 100, busHp: 60 });
M.MIX_DEFAULTS = () => ({ consoleDrive: 0, consoleOn: 1, gain: 0, monoBass: 1, monoHz: 120, width: 100, comp: 1, glue: 0, tape: 0, limiter: 1, ceiling: -1, bits: 16, dither: 1 });
// Host parameters (what the host automates), by index: a block for each track, all alike (its strip and
// sound, then its EQ), then the song's; after them the perform-only targets (each slot's MUTE). key: where it lives in the song (track / patch / sends / song / perform).
M.TRACK_PARAMS = [
  { id: 'level', name: 'LEVEL', min: 0, max: 100, def: 80, at: ['level'] }, { id: 'pan', name: 'PAN', min: -100, max: 100, def: 0, at: ['pan'] },
  { id: 'cutoff', name: 'CUTOFF', min: 0, max: 127, def: 110, at: ['patch', 'cut'] }, { id: 'res', name: 'RESONANCE', min: 0, max: 127, def: 10, at: ['patch', 'res'] },
  { id: 'drive', name: 'DRIVE', min: 0, max: 127, def: 0, at: ['patch', 'drive'] }, { id: 'env', name: 'ENV', min: -127, max: 127, def: 0, at: ['patch', 'fenv'] },
  { id: 'decay', name: 'DECAY', min: 0, max: 100, def: 50, at: ['decay'] }, { id: 'age', name: 'AGE', min: 0, max: 127, def: 0, at: ['patch', 'age'] },
  { id: 'sendA', name: 'SEND A', min: 0, max: 100, def: 0, at: ['sends', 0] }, { id: 'sendB', name: 'SEND B', min: 0, max: 100, def: 0, at: ['sends', 1] },
  { id: 'sendC', name: 'SEND C', min: 0, max: 100, def: 0, at: ['sends', 2] }];
M.PARAMS = [];
const stripParams = (/** @type {number} */ t) => M.TRACK_PARAMS.forEach(q => M.PARAMS.push({ id: 't' + (t + 1) + '_' + q.id, name: 'T' + (t + 1) + ' ' + q.name, min: q.min, max: q.max, def: q.def, track: t, at: q.at }));
// each track's strip EQ (docs/STELLATE88.md 14.1), 0..127: EQ LOW, EQ MID, EQ MID FREQ, EQ HIGH (64 is 0 dB / 1 kHz)
/** what an EQ has besides, at rest: LOW CUT, a second bell (3 kHz, Q 1), HIGH CUT */
M.EQ_MORE = () => ({ cut: 0, mid2: 64, mid2F: 93, mid2Q: 51, top: 0 });
M.EQ_DEFAULTS = () => ({ on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 }); // 100 Hz, 1 kHz, Q 1, 8 kHz exactly
M.EQ_PARAMS = [{ id: 'eqLow', name: 'EQ LOW', key: 'low', def: 64 }, { id: 'eqMid', name: 'EQ MID', key: 'mid', def: 64 },
  { id: 'eqMidF', name: 'EQ MID FREQ', key: 'midF', def: 55 }, { id: 'eqHigh', name: 'EQ HIGH', key: 'high', def: 64 }];
const eqParams = (/** @type {number} */ t) => M.EQ_PARAMS.forEach(q => M.PARAMS.push({ id: 't' + (t + 1) + '_' + q.id, name: 'T' + (t + 1) + ' ' + q.name, min: 0, max: 127, def: q.def, track: t, at: ['eq', q.key] }));
for (let t = 0; t < M.LEGACY_TRACKS; ++t) { stripParams(t); eqParams(t); }
M.PARAMS.push({ id: 'master', name: 'MASTER', min: 0, max: 100, def: 85, at: ['master'] });

M.PARAMS.push({ id: 'stutter', name: 'STUTTER', min: 0, max: 1, def: 0, at: ['perform', 'stutter'] }, { id: 'stutterLen', name: 'STUTTER LEN', min: 0, max: 4, def: 2, at: ['perform', 'stutterLen'] });
// the TRANSITION's mode and length (indexes into the lists; song.remix keeps the names), its mix
M.PARAMS.push({ id: 'remixMode', name: 'TRANSITION MODE', min: 0, max: M.REMIX_MODES.length - 1, def: 0, at: ['remix', 'mode'], list: M.REMIX_MODES },
  { id: 'remixLen', name: 'TRANSITION LEN', min: 0, max: 5, def: 2, at: ['remix', 'length'], list: M.REMIX_LENGTHS },
  { id: 'remixMix', name: 'TRANSITION MIX', min: 0, max: 100, def: 100, at: ['remix', 'mix'] });
// the values as heard: gain in dB, frequencies in Hz, the bell's Q (src/stellate88/Eq.h)
M.eqDb = v => v >= 64 ? (v - 64) / 63 * 15 : (v - 64) / 64 * 15;
// a log scale lo (0) .. hi (127) through mid at the default d (two log segments): the defaults land exactly (src/stellate88/Eq.h)
/** @type {(v: number, lo: number, mid: number, hi: number, d: number) => number} */
const eqLog = (v, lo, mid, hi, d) => v <= d ? lo * Math.pow(mid / lo, v / d) : mid * Math.pow(hi / mid, (v - d) / (127 - d));
M.eqCutHz = v => v > 0 ? eqLog(v, 20, 100, 500, 64) : 0; // LOW CUT: 0 off, else the LOW shelf's scale (src/stellate88/Eq.h)
M.eqLowHz = v => eqLog(v, 20, 100, 500, 64); M.eqMidHz = v => eqLog(v, 200, 1000, 8000, 55); M.eqQ = v => eqLog(v, 0.3, 1, 6, 51); M.eqHighHz = v => eqLog(v, 1500, 8000, 16000, 90);
M.eqTopHz = (/** @type {number} */ v) => v > 0 ? 20000 * 0.1 ** (v / 127) : 0; // HIGH CUT: 0 off
// the strip EQ's bands as the engine designs them (src/stellate88/Eq.cpp, line for line: change one and change the other;
// tests/eq-curve.test.mjs holds this to what the engine does): g and k, and the mix m0 (input), m1 (band), m2 (low)
/** @typedef {{ g: number, k: number, m0: number, m1: number, m2: number }} EqBand */
/** @type {(b0: number, b1: number, b2: number, a1: number, a2: number) => EqBand} */
const eqFromZ = (b0, b1, b2, a1, a2) => {
  const dc = 1 + a1 + a2, ny = 1 - a1 + a2, gg = dc / ny, gk = 2 * (1 - a2) / ny, g = Math.sqrt(gg), k = gk / g, m0 = (b0 - b1 + b2) / ny;
  return { g, k, m0, m1: (b0 - b2) * (1 + gk + gg) / (2 * g) - m0 * k, m2: (b0 + b1 + b2) / dc - m0 };
};
/** @type {(hz: number, q: number, db: number, sr: number) => EqBand} */
const eqBell = (hz, q, db, sr) => { // matched to the analogue bell; a cut is its boost upside down
  const fc = Math.min(hz, sr * 0.45), G = Math.pow(10, Math.abs(db) / 20), w0 = 2 * Math.PI * fc / sr, z = 1 / (2 * Math.sqrt(G) * q);
  const e = Math.exp(-z * w0), r = Math.sqrt(Math.abs(z * z - 1)) * w0, a1 = -2 * e * (z <= 1 ? Math.cos(r) : Math.cosh(r)), a2 = e * e;
  const p1 = Math.sin(w0 / 2) ** 2, p0 = 1 - p1, p2 = 4 * p0 * p1, x = sr / 2 / fc, u = (1 - x * x) ** 2, top = (u + x * x * G / (q * q)) / (u + x * x / (G * q * q));
  const A0 = (1 + a1 + a2) ** 2, A1 = (1 - a1 + a2) ** 2, B1 = A1 * top, B2 = ((A0 * p0 + A1 * p1 - 4 * a2 * p2) * G * G - A0 * p0 - B1 * p1) / p2;
  const W = 0.5 * (Math.sqrt(A0) + Math.sqrt(B1)), b0 = 0.5 * (W + Math.sqrt(Math.max(0, W * W + B2))), b1 = 0.5 * (Math.sqrt(A0) - Math.sqrt(B1)), b2 = -B2 / (4 * b0);
  return db < 0 ? eqFromZ(1 / b0, a1 / b0, a2 / b0, b1 / b0, b2 / b0) : eqFromZ(b0, b1, b2, a1, a2);
};
/** @type {(hz: number, db: number, sr: number) => EqBand} */
const eqHighShelf = (hz, db, sr) => { // matched to the analogue shelf
  const fc = Math.min(hz, sr * 0.45) / (sr / 2), g = Math.pow(10, db / 20), f4 = fc ** 4, h = (/** @type {number} */ x) => (f4 + x ** 4 * g) / (f4 + x ** 4 / g);
  const ny = h(1), f1 = fc / Math.sqrt(0.160 + 1.543 * fc * fc), f2 = fc / Math.sqrt(0.947 + 3.806 * fc * fc), p1 = Math.sin(Math.PI / 2 * f1) ** 2, p2 = Math.sin(Math.PI / 2 * f2) ** 2;
  const h1 = h(f1), h2 = h(f2), d1 = (h1 - 1) * (1 - p1), c11 = -p1 * d1, c12 = p1 * p1 * (ny - h1), d2 = (h2 - 1) * (1 - p2), c21 = -p2 * d2, c22 = p2 * p2 * (ny - h2);
  const al = (c22 * d1 - c12 * d2) / (c11 * c22 - c12 * c21), A1 = (d1 - c11 * al) / c12, B1 = ny * A1, A2 = 0.25 * (al - A1), B2 = 0.25 * (al - B1);
  const v = 0.5 * (1 + Math.sqrt(A1)), w = 0.5 * (1 + Math.sqrt(B1)), a0 = 0.5 * (v + Math.sqrt(v * v + A2)), b0 = 0.5 * (w + Math.sqrt(w * w + B2));
  return eqFromZ(b0 / a0, (1 - w) / a0, -0.25 * B2 / (b0 * a0), (1 - v) / a0, -0.25 * A2 / (a0 * a0));
};
// What an EQ does to the sound at a rate: a function from Hz to dB, the engine's own response. Every drawing of an EQ (a
// track's, a pad's, a group's, the master's) is this one. Off or flat: 0 dB, as the engine passes it
M.eqCurve = (eq, sr = 48000) => {
  /** @type {Record<string, any>} */ const e = eq || {};
  const v = (/** @type {string} */ k, /** @type {number} */ d) => { const n = e[k] == null ? d : +e[k]; return n === n ? clamp(n, 0, 127) : d; };
  const R2 = Math.SQRT2, low = M.eqDb(v('low', 64)), mid = M.eqDb(v('mid', 64)), high = M.eqDb(v('high', 64)), cut = M.eqCutHz(v('cut', 0)), mid2 = M.eqDb(v('mid2', 64)), hiCut = M.eqTopHz(v('top', 0));
  /** @type {EqBand[]} */ const bands = [];
  if (e.on == null || +e.on) { // in the engine's order: LOW CUT, LOW, MID, MID 2, HIGH, HIGH CUT (a band this near 0 dB does nothing to draw)
    const tan = (/** @type {number} */ hz) => Math.tan(Math.PI * Math.min(hz, sr * 0.49) / sr);
    if (cut > 0) bands.push({ g: tan(cut), k: R2, m0: 1, m1: -R2, m2: -1 });
    if (low) { const A = Math.pow(10, low / 40); bands.push({ g: tan(M.eqLowHz(v('lowF', 64))) / Math.sqrt(A), k: R2, m0: 1, m1: R2 * (A - 1), m2: A * A - 1 }); }
    if (Math.abs(mid) > 0.01) bands.push(eqBell(M.eqMidHz(v('midF', 55)), M.eqQ(v('midQ', 51)), mid, sr));
    if (Math.abs(mid2) > 0.01) bands.push(eqBell(M.eqMidHz(v('mid2F', 93)), M.eqQ(v('mid2Q', 51)), mid2, sr));
    if (Math.abs(high) > 0.01) bands.push(eqHighShelf(M.eqHighHz(v('highF', 90)), high, sr));
    if (hiCut > 0) bands.push({ g: tan(hiCut), k: R2, m0: 0, m1: 0, m2: 1 });
  }
  return hz => {
    const t = Math.tan(Math.PI * Math.min(Math.max(hz, 0.01), sr * 0.4999) / sr); let p = 1;
    for (const b of bands) { const s = t / b.g, dr = 1 - s * s, di = b.k * s, nr = b.m0 * dr + b.m2, ni = b.m0 * di + b.m1 * s; p *= (nr * nr + ni * ni) / (dr * dr + di * di); }
    return 10 * Math.log10(Math.max(p, 1e-30));
  };
};
// the same as points to join with lines, [x, dB], x 0..1 being 20 Hz to 20 kHz: the bell's own centre is one, and where the
// curve bends there are more, so that a narrow bell is drawn to its full height
M.eqPoints = (eq, sr = 48000) => {
  const f = M.eqCurve(eq, sr), at = (/** @type {number} */ x) => [x, f(20 * Math.pow(1000, x))], c = [eq && eq.midF != null ? eq.midF : 55, eq && eq.mid2F != null ? eq.mid2F : 93].map(m => Math.log10(M.eqMidHz(m) / 20) / 3);
  const xs = Array.from({ length: 49 }, (_, i) => i / 48).concat(c).sort((a, b) => a - b), out = [at(0)];
  /** @type {(b: number[], deep: number) => void} */ // (tried at two places: at one alone, a line through an S of a curve can seem right)
  const to = (b, deep) => {
    const a = out[out.length - 1], m = deep && [0.36, 0.7].map(t => at(a[0] + (b[0] - a[0]) * t)).find((p, i) => Math.abs(p[1] - a[1] - (b[1] - a[1]) * (i ? 0.7 : 0.36)) > 0.03);
    if (m) { to(m, deep - 1); to(b, deep - 1); } else out.push(b);
  };
  for (const x of xs) if (x > out[out.length - 1][0]) to(at(x), 6);
  return out;
};
// each bus's LEVEL, PAN and VCA, then the master EQ's LOW, MID, MID FREQ, HIGH
M.BUS_PARAMS = [{ id: 'level', name: 'LEVEL', min: 0, max: 100, def: 100, at: ['level'] }, { id: 'pan', name: 'PAN', min: -100, max: 100, def: 0, at: ['pan'] }, { id: 'vca', name: 'VCA', min: 0, max: 200, def: 100, at: ['vca'] }];
for (let b = 0; b < M.MAX_BUSES; ++b) M.BUS_PARAMS.forEach(q => M.PARAMS.push({ id: 'b' + (b + 1) + '_' + q.id, name: 'BUS ' + (b + 1) + ' ' + q.name, min: q.min, max: q.max, def: q.def, bus: b, at: ['buses', b].concat(q.at) }));
M.EQ_PARAMS.forEach(q => M.PARAMS.push({ id: 'masterEq' + q.id.slice(2), name: 'MASTER ' + q.name, min: 0, max: 127, def: q.def, at: ['mix', 'eq', q.key] }));
// (tracks 17 to 32 after them)
for (let t = M.LEGACY_TRACKS; t < M.MAX_TRACKS; ++t) { stripParams(t); eqParams(t); }
M.NUM_PARAMS = M.PARAMS.length;
for (let t = 0; t < M.MAX_TRACKS; ++t) M.PARAMS.push({ id: 't' + (t + 1) + '_mute', name: 'T' + (t + 1) + ' MUTE', min: 0, max: 1, def: 0, track: t, at: ['mute'], perform: true });
// by id ('t3_cutoff', 'master'), or by track and key as the engine names them (t -1: the master's)
/** @type {Record<string, string>} */
const PERFORM_KEYS = { LEVEL: 'level', PAN: 'pan', CUTOFF: 'cutoff', RES: 'res', DRIVE: 'drive', ENV: 'env', DECAY: 'decay', AGE: 'age', SENDA: 'sendA', SENDB: 'sendB', SENDC: 'sendC', MUTE: 'mute',
  MASTER: 'master', STUTTER: 'stutter', STUTTERLEN: 'stutterLen',
  REMIXMODE: 'remixMode', REMIXLEN: 'remixLen', REMIXMIX: 'remixMix', EQLO: 'eqLow', EQMID: 'eqMid', EQMIDF: 'eqMidF', EQHI: 'eqHigh' };
M.paramIndex = (a, key) => {
  if (typeof a === 'string') return M.PARAMS.findIndex(q => q.id === a);
  const k = PERFORM_KEYS[String(key).toUpperCase().replace(/[^A-Z]/g, '')] || key;
  const bus = /^BUS(\d+)(LEVEL|PAN|VCA)$/.exec(String(key).toUpperCase().replace(/[^A-Z0-9]/g, '')); // (BUS 2 LEVEL)
  if (bus) return M.PARAMS.findIndex(q => q.id === 'b' + bus[1] + '_' + bus[2].toLowerCase());
  return M.PARAMS.findIndex(q => q.id === (a == null || a < 0 ? k : 't' + (a + 1) + '_' + k));
};
// a parameter's value in a song, and setting it (in place)
M.paramGet = (song, i) => { const q = M.PARAMS[i]; let o = q.track != null ? song.tracks[q.track] : song; if (!o) return q.def;
  for (const k of q.at) { if (o == null) return q.def; o = o[k]; }
  if (q.list && typeof o === 'string') { const i = q.list.indexOf(o); return i < 0 ? q.def : i; }
  return o == null ? q.def : o; };
M.paramSet = (song, i, v) => { const q = M.PARAMS[i]; let o = q.track != null ? song.tracks[q.track] : song; if (!o) return;
  for (let k = 0; k < q.at.length - 1; ++k) { if (o[q.at[k]] == null) o[q.at[k]] = typeof q.at[k + 1] === 'number' ? [] : {}; o = o[q.at[k]]; }
  o[q.at[q.at.length - 1]] = q.list ? q.list[Math.max(0, Math.min(q.list.length - 1, Math.round(v)))] : v; };
M.SCALES = {
  MAJOR: [0, 2, 4, 5, 7, 9, 11], MINOR: [0, 2, 3, 5, 7, 8, 10], DORIAN: [0, 2, 3, 5, 7, 9, 10], PHRYGIAN: [0, 1, 3, 5, 7, 8, 10],
  LYDIAN: [0, 2, 4, 6, 7, 9, 11], MIXOLYDIAN: [0, 2, 4, 5, 7, 9, 10], 'HARMONIC MIN': [0, 2, 3, 5, 7, 8, 11], 'PENTA MAJOR': [0, 2, 4, 7, 9],
  'PENTA MINOR': [0, 3, 5, 7, 10], BLUES: [0, 3, 5, 6, 7, 10], HIJAZ: [0, 1, 4, 5, 7, 8, 10], SHUR: [0, 1, 3, 5, 7, 8, 10], HOMAYUN: [0, 1, 4, 5, 7, 8, 10], CHAHARGAH: [0, 1, 4, 5, 7, 8, 11], PELOG: [0, 1, 3, 7, 8], CHROMATIC: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};
M.SCALE_NAMES = Object.keys(M.SCALES);
M.scaleChoices = scale => scale && !M.SCALE_NAMES.includes(scale) ? [...M.SCALE_NAMES, scale] : M.SCALE_NAMES;
/** @type {Map<string, number[] | null>} */
const written = new Map();
/** a scale's keys over the key: one of the names, or any scale written out, "0 1 4 5 7 8 11" (ui/os/music/scales.js). null: neither
 * @param {any} name @returns {number[] | null} */
M.scaleSteps = name => {
  const t = String(name ?? '');
  if (Object.hasOwn(M.SCALES, t)) return M.SCALES[t];
  if (written.has(t)) return written.get(t) ?? null;
  const l = /^0( \d+(\.\d+)?)+$/.test(t) ? t.split(' ').map(Number) : null, ok = l && l.every((v, i) => v < 12 && (!i || v > l[i - 1])) ? [...new Set(l.map(v => Math.floor(v + 0.5)))].filter(v => v < 12) : null; // (between two keys: the nearest)
  if (written.size > 500) written.clear();
  written.set(t, ok);
  return ok;
};
M.NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** where the tuning's octave is not twelve keys, how it lies on them (ui/os/music/octave.js); null: it is twelve. s: the song, none for the one that is open @type {S88Model['octave']} */
M.octave = (s, tr) => {
  s ||= M.song;
  const o = s && (s.tuning || tr && tr.tuning) && M.octaveOf ? M.octaveOf(s, tr) : null;
  return o?.per === 12 ? null : o; // a twelve-key destination is needed only when bringing chords across
};
/** keys to the octave of a song, or of a track of it: twelve, mostly @type {S88Model['perOctave']} */
M.perOctave = (s, tr) => M.octave(s, tr)?.per || 12;
M.noteName = (n, tr) => { const o = M.octave(M.song, tr); return o ? o.name(n) : M.NOTE_NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1); };
M.inScale = (note, st, tr) => { const o = st.tuning || tr ? M.octave(st, tr) : null; return o ? o.in(note) : (M.scaleSteps(st.scale) || M.SCALES.MAJOR).includes(((note - st.key) % 12 + 12) % 12); };
M.snapToScale = (note, st, tr) => { const o = M.octave(st, tr); for (let d = 0; d < (o ? o.per : 12); ++d) { if (M.inScale(note - d, st, tr)) return note - d; if (M.inScale(note + d, st, tr)) return note + d; } return note; };
M.CHORDS = ['NOTE', 'TRIAD', 'SEVENTH', 'SUS', 'OPEN', 'OCTAVE', 'POWER'];
M.chordOf = (root, st, kind, tr) => { // stacked within the scale
  const o = st.tuning || tr ? M.octave(st, tr) : null; if (o) { const l = o.stamp(root, kind); return l.length ? l : [root]; }
  if (kind === 'NOTE') return [root];
  if (kind === 'OCTAVE') return [root, root + 12];
  if (kind === 'POWER') return [root, root + 7];
  const sc = M.scaleSteps(st.scale) || M.SCALES.MAJOR; if (sc.length !== 7) return [root, root + 7];
  const deg = sc.indexOf(((root - st.key) % 12 + 12) % 12); if (deg < 0) return [root];
  const pick = (/** @type {number} */ n) => { const d = deg + n, up = Math.floor(d / 7); return root + (sc[d % 7] + up * 12 - sc[deg]); };
  return /** @type {Record<string, number[]>} */ ({ TRIAD: [0, 2, 4], SEVENTH: [0, 2, 4, 6], SUS: [0, 3, 4], OPEN: [0, 4, 9] })[kind].map(pick);
};

// ======================================================================= patches
/** @type {(a: number, d: number, s: number, r: number) => Env} */
const env = (a, d, s, r) => ({ a, d, s, r }); // ms, ms, percent, ms
M.env = env;
// morph: from a frame (or a point {x, y, z}), through stages, restarted per note. A stage goes to a frame (`to`: its
// lattice point) or, on a cube, to a point (x, y, z 0..127, as pos/posY/posZ; no `to`), in time ms or with sync in
// SYNCS beats; loop M.MORPH_LOOPS: 0 ONCE, 1 LOOP, 2 BACK AND FORTH
M.morph = o => { const m = Object.assign({ on: 0, from: 0, stages: [{ to: 2, time: 400, sync: 0 }, { to: 7, time: 2000, sync: 0 }], loop: 0 }, o);
  if (m.loop === 3) m.loop = 1; return m; };
// THE PATH (docs/CUBE.md part two; Model.h Path, Path.h): a point moving through a cube. Places {x, y, z (0..127), time
// (ms to reach it from the one before), sync (SYNC_BEATS, 0: the ms), smooth (0 a straight leg, 1 eased)}; loop and rel
// place numbers (-1 none). A sound has up to M.NUM_PATHS (patch.paths); each is a source of three, PATH n X Y Z
M.place = o => Object.assign({ x: 0, y: 0, z: 0, time: 400, sync: 0, smooth: 0 }, o);
M.path = o => { const p = Object.assign({ places: [{ x: 0, y: 0, z: 0 }, { x: 127, y: 127, z: 127, time: 1000 }], loop: -1, rel: -1 }, o);
  p.places = (p.places || []).slice(0, M.PATH_MAX).map(M.place); return p; };
// THE PATHS LIBRARY (docs/CUBE.md, "Paths are first-class"; song.paths): the song's own paths, each named, coloured (0..7,
// M.PATH_COLS) and with its own clock: bars (0: its times as drawn; else one round in that many bars), ratio (its speed:
// 2 twice as fast) and free (0 RESET: each note from the first place; 1 FREE: a note picks the path up where the track's
// last note had it). LAY copies one into a sound (patch.paths) marked lib: its name; an edit to either is written to
// both and to every other copy (os/app/path.js)
M.LIB_PATHS = 32;
M.PATH_COLS = ['t4l', 't2l', 't0l', 't6l', 't1l', 't3l', 't5l', 't7l'];
M.libPath = o => { const p = Object.assign({ name: 'PATH', col: 0, places: /** @type {PathPlace[]} */ ([{ x: 0, y: 0, z: 0, time: 0 }]), loop: 0, rel: -1, bars: 0, ratio: 1, free: 0 }, o);
  p.places = (p.places || []).slice(0, M.PATH_MAX).map(M.place); return p; };
// the walk, as Path.h's: pathStart(path) a walker at its first place; pathStep(r, path, released, ms, bpm) moves it on.
// r: {seg (the place headed for), from (the place left), t (ms into the leg), f (0..1 along it), a (where the leg began),
// at (where it is: [x, y, z]), rel, hold}
M.pathStart = path => { const pl = (path && path.places) || [], n = pl.length, p0 = n ? [pl[0].x, pl[0].y, pl[0].z] : [0, 0, 0];
  return { seg: n > 1 ? 1 : 0, from: 0, t: 0, f: 0, a: p0.slice(), at: p0.slice(), rel: false, hold: n <= 1 || !path || path.rel === 0 }; };
M.pathStep = (r, path, released, ms, bpm = 120) => {
  const pl = (path && path.places) || [], n = pl.length; if (!n || !path) return r;
  const relAt = path.rel == null ? -1 : path.rel, loopAt = path.loop == null ? -1 : path.loop, hasRel = relAt >= 0 && relAt < n;
  const legMs = (/** @type {number} */ i) => { const q = pl[Math.max(0, Math.min(n - 1, i))]; const sy = q.sync || 0; return Math.max(0, sy > 0 ? SYNC_BEATS[Math.min(12, sy)] * 60000 / Math.max(1, bpm) : +(q.time == null ? 400 : q.time)); };
  if (released && !r.rel) { r.rel = true; if (hasRel) { r.a = r.at.slice(); r.seg = Math.min(relAt + 1, n - 1); r.t = 0; r.f = 0; r.hold = false; } }
  let left = ms;
  for (let guard = 0; guard < 64 && !r.hold; ++guard) {
    const i = Math.max(0, Math.min(n - 1, r.seg)), q = pl[i], to = [q.x, q.y, q.z], T = legMs(i);
    if (r.t + left < T) { r.t += left; r.f = r.t / T; const e = q.smooth ? r.f * r.f * (3 - 2 * r.f) : r.f; r.at = r.a.map((/** @type {number} */ v, /** @type {number} */ k) => v + (to[k] - v) * e); return r; }
    left -= Math.max(0, T - r.t); r.a = to.slice(); r.at = to.slice(); r.from = i; r.t = 0; r.f = 0;
    const turn = hasRel && !r.rel ? relAt : n - 1;
    if (i === turn || i === n - 1) { if (loopAt >= 0 && loopAt < turn && !(r.rel && hasRel)) r.seg = loopAt; else { r.seg = i; r.hold = true; } }
    else r.seg = i + 1;
    if (left <= 0) break;
  }
  return r;
};
// what a new operator of a type starts with, over the defaults (the screen applies them when the type changes)
M.OP_TYPE_DEFAULTS = { PD: { pos: 64 }, PLUCK: { pos: 90 }, DRUM: { pos: 64 },
  PHYS: { pos: 64, posY: 40 }, ADD: { pos: 64 }, SPECTRA: { posY: 64 }, VECTOR: { pos: 64, posY: 64 }, SPLICE: { pos: 40, posY: 90 }, SHAPER: { pos: 100 }, FORMANT: { posY: 64, posZ: 64 }, CHAOS: { pos: 30 },
  PIANO: { pos: 58, posY: 66, posZ: 60, damp: 54, snap: 54 },
  WIND: { wave: 2, pos: 80, posY: 50, posZ: 40, damp: 50, breath: 20, snap: 0, cons: 60 },
  BRASS: { pos: 90, posY: 64, posZ: 0, damp: 50, breath: 0, snap: 0, cons: 70 },
  BUILT: { pos: 64, posY: 64, posZ: 64, damp: 50, snap: 50, cons: 50, breath: 50 },
  GUITAR: { pos: 64, posY: 64, posZ: 0, damp: 50, snap: 50, cons: 50 },
  STRUCK: { pos: 64, posY: 64, posZ: 64, damp: 50, snap: 50, cons: 0, sub: 0, breath: 0, dens: 50 }, NET: { pos: 0, posY: 0, posZ: 0 },
  WILD: { pos: 90, posY: 54, posZ: 16, dens: 0, detune: 40, damp: 10, cons: 9, breath: 10, snap: 0, sub: 0 },
  HAND: { pos: 64, posY: 64, posZ: 0, damp: 50, cons: 0, dens: 0, snap: 0, sub: 0 } }; // (spec 54: Model.cpp applyTypeDefaults has the same; WIND a tenor, BRASS a trumpet)
// FM6 and FM4's INIT voice (spec 70; src/stellate88/FmVoice.cpp's INIT6 and INIT4, ui/os/core/fm.js's INIT): one sine
{ const name = [73, 78, 73, 84, 32, 86, 79, 73, 67, 69], op6 = (/** @type {number} */ ol) => [99, 99, 99, 99, 99, 99, 99, 0, 39, 0, 0, 0, 0, 0, 0, 0, ol, 0, 1, 0, 7];
  const op4 = (/** @type {number} */ out) => [31, 31, 0, 15, 15, 0, 0, 0, 0, 0, out, 4, 3];
  M.OP_TYPE_DEFAULTS.FM6 = { pos: 64, posY: 64, fm: /** @type {number[]} */ ([]).concat(op6(0), op6(0), op6(0), op6(0), op6(0), op6(99), [99, 99, 99, 99, 50, 50, 50, 50, 0, 0, 1, 35, 0, 0, 0, 1, 0, 3, 24], name) };
  M.OP_TYPE_DEFAULTS.FM4 = { pos: 64, posY: 64, fm: /** @type {number[]} */ ([]).concat(op4(0), op4(0), op4(0), op4(90), [0, 0, 35, 0, 0, 0, 1, 2, 0, 0, 24, 0, 2, 0, 0, 40, 0, 0, 0, 50, 0, 0, 0, 50, 0], name,
    [99, 99, 99, 50, 50, 50], Array(23).fill(0)) }; }
M.opTypeDefaults = type => JSON.parse(JSON.stringify(M.OP_TYPE_DEFAULTS[type] || {}));
// the singing voice's (section 21), as src/stellate88/Model.h has them (an older song's singer reads these). ENGINE: a new
// singer is THE SINGER (2026-12-26). A song's or a preset's singer without one was saved when CUBE was the default, and
// sings CUBE: the song's load (schema.js S.readSong) and the engine's (Model.cpp opFrom) say so before these fill in
// a new singer's BREATH (docs/VOICE.md 6.1): SUNG's middle, breathy (a song without it sings it at 0, as it did)
M.SING_BREATH = 50;
M.SING_DEFAULTS = { engine: 6, glottis: 0, len: 0, rd: 0.8, effort: 50, singRing: 15, open: 0, tongue: 0, nasal: 0, growl: 0, fry: 0, vibRate: 5.5, vibDelay: 250,
  vibReg: 60, style: 0, scoop: 15, overshoot: 40, diction: 50, legato: 50, just: 0, scatter: 40, spread: 20, blend: 50, stage: 40, inhale: 0, whistle: 0, wharm: 8, shape: 50, vsq: 0 };
// THE SINGER's (engine 6, docs/SINGER.md "In the engine") as she was recorded: what moves her is set from here. CONS is how
// far her consonants lead the beat, RING the air over 7.5 kHz: 100 is as much as there is in her voice under it, and without it she is not breathy. PHRASING is how
// much of a singer's own time, slides, vibrato and level she brings to the notes; whose (phraseAs) goes with the genre
M.SINGER_DEFAULTS = { engine: 6, singer: 0, voiceType: 3, choir: 1, harmony: 0, breath: 50, effort: 50, singRing: 100, cons: 50, vel: 50, vibRate: 5.5, vibDelay: 500, phrasing: 80 };
// Stable song numbers, ranges and mixed-choir partners match SingerList.h.
M.SINGERS = [
  { name: 'Soprano', low: 55, high: 76, partner: 4, voiceType: 3, breath: 50, singRing: 100 },
  { name: 'Mezzo-soprano', low: 53, high: 74, partner: 3, voiceType: 2, breath: 46, singRing: 85 },
  { name: 'Contralto', low: 50, high: 71, partner: 5, voiceType: 2, breath: 44, singRing: 72 },
  { name: 'Tenor', low: 48, high: 69, partner: 1, voiceType: 1, breath: 44, singRing: 70 },
  { name: 'Baritone', low: 43, high: 64, partner: 0, voiceType: 1, breath: 42, singRing: 58 },
  { name: 'Bass', low: 38, high: 60, partner: 2, voiceType: 0, breath: 41, singRing: 52 },
];
M.singerCards = {};
M.singerFile = id => 'cards/singer-' + M.SINGERS[id].name.toLowerCase() + '.bin';
// docs/SINGER.md, Choosing a voice. Resolve the saved identity before M.op fills defaults.
const oldSolo = new Map([['Alto, sung', 2], ['Man, sung', 4]]);
/** @param {{ singer?: number, voiceType?: number }} o @param {string} [name] */
const singerId = (o, name = '') => o.singer != null && M.SINGERS[o.singer] ? o.singer : oldSolo.get(name) ?? (M.singsLow(o) ? 4 : 0);
M.singsLow = o => (M.VOICE_LEN[o.voiceType ?? 1] || 17.5) >= 16;
M.singerRest = (singer = 0) => {
  const { voiceType, breath, singRing } = M.SINGERS[singer];
  return { ...M.SINGER_DEFAULTS, singer, voiceType, breath, singRing };
};
/** the operator THE SINGERs sing, of a patch's (Model.h, singerOf): one of them, or a group @returns {any} */
M.singerOf = patch => M.layers(patch).find((/** @type {Operator} */ o) => o?.type === 'VOICE' && (o.engine ?? M.SUNG) === M.SINGER_DEFAULTS.engine && !((o.seng?.[0] ?? -1) >= 0));
M.trackSingers = tr => {
  if (tr?.mode === 3 || tr?.mode === 4) return [];
  const ids = new Set();
  for (const s of [tr, ...(tr?.sounds || [])]) {
    const o = M.singerOf(s?.patch);
    if (!o) continue;
    const id = singerId(o, s?.patch?.name);
    ids.add(id);
    const card = M.SINGERS[id];
    if (card && o.mixed && o.choir > 1) ids.add(card.partner);
  }
  return [...ids].sort((a,b) => a-b);
};
// Model.h trackSinger/upperSinger: the first singing sound owns the line.
M.singerOn = tr => {
  if (!tr || tr.mode === 3 || tr.mode === 4) return '';
  for (const { patch } of [tr, ...(tr.sounds || [])]) {
    const o = M.singerOf(patch);
    if (!o) continue;
    const id = singerId(o, patch?.name);
    const card = M.SINGERS[id];
    if (!card) continue;
    return o.mixed && o.choir > 1 && card.partner < id ? M.SINGERS[card.partner]?.name || card.name : card.name;
  }
  return '';
};
/** is a part his, by its voice type and its notes? A tenor's or a bass's is, unless most of it lies outside D2 to E4, where
 * his tunes lie: then it is hers @param {number | undefined} voiceType @param {number[]} notes */
M.isHis = (voiceType, notes) => M.singsLow({ voiceType }) && notes.filter(n => n >= 38 && n <= 64).length * 2 >= notes.length;
// The legacy synthesis switch is independent of which card is selected.
M.SUNG = 6;
M.sungIsNew = () => M.SUNG === M.SINGER_DEFAULTS.engine;
M.castSinger = (patch, as, singer) => {
  for (const o of patch.ops || []) if (o && o.type === 'VOICE') {
    Object.assign(o, M.singerRest(singer), { phraseAs: as }); delete o.style; delete o.seng;
  }
  patch.speech = Object.assign({}, patch.speech, { vib: 0, glide: 0 });
  patch.filter = 0;
  return patch;
};
// (the singers' COARSE and FINE, singCoarse and singFine, are not among them: missing is 0, and no song is written with them
// until they move)
M.op = o => {
  // Sing belongs to tracks and sections. Operator fields also come
  // from raw patch data, including the bundled song files.
  if (o && 'vowel' in o) { o = { ...o }; delete o.vowel; }
  return Object.assign({ type: 'OFF', wave: 0, pos: 0, ratio: 3, fine: 0, fixed: 0, hz: 440, level: 100, fb: 0, unison: 1, detune: 12, pan: 0, pw: 50,
  bend: 0, sample: '', rrMode: 1, slice: -1, start: 0, rev: 0, keytrack: 1, vel: 50, cons: 100, breath: 0, env: env(2, 400, 80, 300),
  table: 'SAW', posY: 0, posZ: 0, morph: M.morph(), damp: 40, snap: 50, choir: 1, harmony: 0, voiceType: 1, ...M.SING_DEFAULTS,
  sub: 0, dens: 50, pmod: 100, partials: [100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, o && o.type ? M.opTypeDefaults(o.type) : {},
  o?.type === 'VOICE' && (o.engine ?? 6) === 6 ? M.singerRest(o.singer) : {}, o,
  o && o.morph ? { morph: M.morph(o.morph) } : {});
};
// (docs/CUBE.md) the one oscillator. An OSC on SINE, TRIANGLE, SAW, PULSE or a combined wave, and a PD operator, become a
// TABLE on the generated set that holds that shape: X on the shape, Y the width or the DCW. Left as they are: an operator
// the chip plays as a voice or the driver's WAVE or PULSE table drives (they name waves by number), and one in a sound
// whose routes move TABLE X (they would start turning one shape into the next)
M.cubeOps = p => {
  if (!p) return p;
  const chipV = (p.chip && p.chip.voice) || [], d = /** @type {Record<string, any>} */ (p.drv || {});
  const mask = ['wave', 'pulse'].reduce((m, t) => { const T = d[t]; return T && Array.isArray(T.rows) && T.rows.length ? m | (T.ops == null ? 1 : T.ops) : m; }, 0);
  const movesX = (p.mod || []).some((/** @type {any} */ r) => r && r.amt && r.src && (r.dst === 'TABLE X' || r.dst === 5));
  (p.ops || []).forEach((/** @type {any} */ o, /** @type {number} */ k) => {
    if (!o || chipV[k] || ((mask >> k) & 1) || movesX) return;
    const w = o.wave | 0, b = [0, 1, 2, 3].indexOf(w), c = [4, 5, 11, 12].indexOf(w);
    if (o.type === 'OSC' && (b >= 0 || c >= 0)) { o.table = b >= 0 ? 'BASICS' : 'COMBINED'; o.pos = M.genPos(o.table, b >= 0 ? b : c); o.posY = Math.max(0, Math.min(127, Math.round(64 + ((o.pw == null ? 50 : o.pw) - 50) / 0.75))); }
    else if (o.type === 'PD') { const dcw = o.pos || 0; o.table = 'PD'; o.pos = M.genPos('PD', Math.max(0, Math.min(7, w))); o.posY = dcw; }
    else return;
    o.type = 'TABLE'; o.posZ = 0; o.wave = 0; o.live = 0; o.morph = M.morph(Object.assign({}, o.morph, { on: 0, axis: 'X' })); // (its envelope, when asked for, moves the shape)
  });
  return p;
};
M.patch = o => {
  /** @type {Patch} */ const p = /** @type {any} */ (Object.assign({ name: 'INIT', algo: 11, filter: 1, cut: 110, res: 10, drive: 0, grit: 0, keytrack: 30, fenv: 0,
    filter2: 0, cut2: 127, res2: 0, fenv2: 0, fshape2: 64, push: 0, // (the second filter, after the drive: docs/SIGNAL-CHAIN.md)
    menv: env(5, 300, 0, 300), glide: 0, glideMode: 0, keep: 0, priority: 0, again: 0, voices: 0, accent: 50, panMode: 0, width: 30, bits: 16, rate: 0, law: 0, crush: 0, age: 0, level: 90, gain: 0, note: 60, choke: 0, slop: 15, player: 0, handling: 50, micPair: 0, micLX: 27, micLY: 62, micRX: 73, micRY: 62, micHeight: 32, micPattern: 1, fshape: 64, board: 0, sympathy: 0, hammerNoise: 0,
    speech: { rate: 100, size: 100, vib: 30, glide: 35 } }, o));
  if (p.instrument) {
    const { id, controls } = p.instrument, def = M.INSTRUMENTS[id];
    const keys = Object.keys(def?.limits || {});
    p.instrument = { ...p.instrument, controls: !keys.length ? { ...controls } :
      Object.fromEntries(keys.map((k, i) => {
        const [lo, hi] = def.limits[k], v = controls?.[k];
        return [k, Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : def.defaults[i]];
      })) };
    if (o?.algo == null) Reflect.deleteProperty(p, 'algo');
  } else {
    const name = p.name;
    p.ops = (o?.ops || []).map((/** @type {Operator} */ op) => {
      if (op?.type !== 'VOICE' || (op.engine ?? M.SUNG) !== M.SINGER_DEFAULTS.engine || op.singer != null) return M.op(op);
      const singer = singerId(op, name);
      const card = M.SINGERS[singer];
      if (card && oldSolo.has(name)) p.name = card.name + ', sung';
      return M.op({ ...op, singer });
    });
    while (p.ops.length < 4) p.ops.push(M.op({}));
    M.cubeOps(p); // (docs/CUBE.md: an OSC's plain and combined waves, and a PD operator, are shapes of the one oscillator)
  }
  p.lfo = (o && o.lfo || []).slice(0, M.NUM_LFOS).map(lfo); while (p.lfo.length < M.NUM_LFOS) p.lfo.push(lfo(p.lfo.length === 1 ? { shape: 7, rate: 30 } : {}));
  p.mod = (o && o.mod || []).slice(0, M.MAX_ROUTES).map(route); while (p.mod.length < 6) p.mod.push(route());
  return p;
};
// an LFO: div (section 31; an older song's `sync` read as its division and dropped), depth (LFO n AMOUNT's base), glide (of a
// shape without steps, how rounded it is), steps (DRAWN's drawn table, 16 or 32 steps -100..100; none: the old drawn curve), phase
// (degrees; absent, 0). Kept only where they say something: pts (DRAWN's points, [[place in the turn 0..1000, level, bend of the line
// into it], ...], in place of its steps), skew (-100..100: where the middle of the turn is), wait (ms before it begins; delay is how
// long it then takes to come in), once (one turn a note), share (free, and one for all the notes)
/** @param {Init} [o] @returns {Lfo} */
function lfo(o) {
  const l = /** @type {Lfo} */ (Object.assign({ shape: 0, rate: 50, div: 0, delay: 0, retrig: 1, uni: 0, depth: 100, glide: 0, steps: [], table: 'LFO SHAPES', pos: 0, posY: 0, posZ: 0 }, o)); // (table, pos, posY: a CUBE LFO's set and where it stands, docs/CUBE.md)
  if (o && o.div == null && o.sync != null) l.div = M.lfoDivOfSync(o.sync);
  delete l.sync;
  l.steps = Array.isArray(l.steps) ? l.steps.slice(0, 32) : [];
  if (Array.isArray(l.pts) && l.pts.length) l.pts = l.pts.slice(0, M.LFO_POINTS_MAX).map(q => q.slice(0, 3)); else delete l.pts;
  for (const k of ['skew', 'wait', 'once', 'share']) if (!l[k]) delete l[k];
  const pl = M.lfoPlace(l.shape); if (pl >= 0) Object.assign(l, { table: 'LFO SHAPES', pos: M.lfoPlacePos(pl), posY: 0, posZ: 0 }); // (a closed form stands at its place in LFO SHAPES)
  return l;
}
/** @param {Init} [o] @returns {Route} */
function route(o) { const r = /** @type {Route} */ (Object.assign({ src: 0, dst: 'OFF', amt: 0, via: 0 }, o)); r.dst = M.destId(r.dst); return r; } // (an old number: its name)
// a route's amount as a person reads it (section 31): a pitch route in cents, a cutoff in semitones, an operator's level and
// the voice's volume in dB at the top of its source, the rest in % of the destination's range. {unit, show(amt), unshow(v),
// min, max, step, fmt}; the song keeps the amount as it was (an older song plays and reads the same)
M.routeUnit = dst => {
  const id = M.destId(dst), pct = /** @type {RouteUnit} */ ({ unit: '%', show: a => a, unshow: v => v, min: -100, max: 100, step: 1, fmt: v => (v > 0 ? '+' : '') + Math.round(v) + '%' });
  /** @type {(k: number, unit: string, lim: number) => RouteUnit} */
  const lin = (k, unit, lim) => ({ unit, show: a => a * k, unshow: v => v / k, min: -lim, max: lim, step: 1, fmt: v => (v > 0 ? '+' : '') + Math.round(v) + unit });
  if (id === 'PITCH' || /^OP [A-D] PITCH$/.test(id)) return lin(24, 'ct', 1200); // (24 semitones at 100)
  if (/^OP [A-D] FINE$/.test(id)) return lin(1, 'ct', 100);
  if (id === 'CUTOFF') return lin(9.8 * 12 / 100, 'st', 117); // (the cutoff's 127 is 9.8 octaves)
  const lev = /^OP [A-D] LEVEL$/.test(id) ? 2 : id === 'VOICE VOLUME' ? 1 : 0; // (gain 1 + lev x at the source's top)
  if (lev) return { unit: 'dB', show: a => { const g = 1 + lev * a / 100; return g <= 0.01 ? -40 : Math.max(-40, 20 * Math.log10(g)); },
    unshow: v => v <= -40 ? -100 / lev : (10 ** (v / 20) - 1) * 100 / lev, min: -40, max: Math.floor(20 * Math.log10(1 + lev) * 2) / 2, step: 0.5,
    fmt: v => v <= -40 ? '-INF' : (v > 0 ? '+' : '') + (+v).toFixed(1) + 'dB' };
  return pct;
};
M.lfo = lfo; M.route = route;
M.DEFAULTS = { patch: M.patch({}), op: M.op({}), lfo: lfo(), track: { level: 80, pan: 0, sends: [0, 0, 0], groove: 0, human: 0, shuffle: 0, div: 1 } };

// ======================================================================= samples
M.samples = []; // { name, group, vel, rr, cat, len, data: Float32Array or null (M.recording), rate, root, loop, slices, user, card; cardIn: the card put in that it came from (THE GM CARD) }
/** @type {Record<string, { json: string, blob: Blob, samples: { offset: number, len: number }[] }>} */
M.cardBytes = M.cardBytes || {}; // a card's data as the browser fetched it (ui/web-backend.js: THE GM CARD, section 58)
// The deployed web build cuts each bank's file in parts, and writes here how (tools/targets/banks.mjs): { stamp, part: bytes in
// a part, samples: { size, at, bytes }, tables: { size, at, bytes }, pictures: bytes }
const PARTS = /** @type {BankParts | null} */ (null); /* @ROM */
/** what a build packed: each 16-bit word is the third difference of the file's @param {ArrayBuffer} b */
function undone(b) {
  const x = new Uint16Array(b);
  for (let i = 0, p = 0, q = 0, r = 0; i < x.length; ++i) { p = (p + x[i]) & 65535; q = (q + p) & 65535; r = (r + q) & 65535; x[i] = r; }
  return b;
}
/** a packed file of the build's @param {string} file @param {number} size what it holds */
async function unpacked(file, size) {
  const r = await fetch('banks/' + file + '.bin?rom=' + PARTS?.stamp, { cache: 'force-cache', ...(file === 'pictures' ? { priority: 'low' } : {}) }); // (after what the page starts with)
  if (!r.ok || !r.body) throw Error('banks/' + file + ': ' + r.status);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if (b.byteLength !== size) throw Error('banks/' + file + ' is not whole');
  return undone(b);
}
const packed = () => !!PARTS && typeof DecompressionStream === 'function';
// The worklet, waveform display and offline renderer use the same indexes.
const indexes=/** @type {Map<string, Promise<string>>} */ (new Map());
M.bankIndex=(file,base='')=>{
  const read=()=>fetch(base+file).then(r=>{if (!r.ok) throw Error(file+': '+r.status); return r.text();});
  if (base || !M.sampleHost || M.sampleHost.native) return read();
  const cached=indexes.get(file);
  if (cached) return cached;
  const pending=read().catch(e=>{indexes.delete(file);throw e;});
  indexes.set(file,pending);
  return pending;
};
// THE BANKS' FILES, samples.wav and tables.wav, 39 MB. A song uses a megabyte or two of them, so nobody reads one whole: an
// engine is sent what its song uses (ui/web-backend.js), and a recording's floats are made here when something draws or plays it.
//   { json: its list, bytes: how much data it has, read(at, n): some of that, whole(): the file, for an export's own worker }
// A read is made of the build's parts, or it asks the server for that much of the file; a server that sends all of it instead
// is asked once, and the file is kept as a Blob.
const HELD = 8; // (the parts read last, which the next sound may be in as well)
const banks = /** @type {Map<string, Promise<BankFile>>} */ (new Map());
/** @param {'samples' | 'tables'} name @param {string} json @returns {BankFile} */
function partedBank(name, json) {
  const { part, [name]: { size, at: data, bytes } } = /** @type {BankParts} */ (PARTS), held = /** @type {Map<number, Promise<ArrayBuffer>>} */ (new Map());
  const one = (/** @type {number} */ k) => {
    const p = held.get(k) || unpacked(name + '-' + k, Math.min(part, size - k * part));
    held.delete(k); held.set(k, p); // (the newest at the end)
    p.catch(() => { if (held.get(k) === p) held.delete(k); });
    for (const old of held.keys()) { if (held.size <= HELD) break; held.delete(old); }
    return p;
  };
  const read = async (/** @type {number} */ at, /** @type {number} */ n) => {
    const from = data + at, to = Math.min(from + n, data + bytes), out = new Uint8Array(Math.max(0, to - from));
    await Promise.all(Array.from({ length: Math.max(0, Math.ceil(to / part) - Math.floor(from / part)) }, async (_, i) => {
      const k = Math.floor(from / part) + i, b = await one(k), a = Math.max(from, k * part);
      out.set(new Uint8Array(b, a - k * part, Math.min(to, (k + 1) * part) - a), a - from);
    }));
    return out.buffer;
  };
  const whole = async () => {
    const all = []; // (one after another: this is all of it)
    for (let k = 0; k * part < size; ++k) all.push(new Blob([await unpacked(name + '-' + k, Math.min(part, size - k * part))]));
    return { json, blob: new Blob(all), at: data, bytes };
  };
  return { json, bytes, read, whole };
}
/** where the data of a WAV is, from its first bytes @param {ArrayBuffer} head @param {number} size */
function dataOf(head, size) {
  const v = new DataView(head);
  for (let o = 12; o + 8 <= v.byteLength;) {
    const n = v.getUint32(o + 4, true);
    if (v.getUint32(o) === 0x64617461) return { at: o + 8, bytes: Math.min(n, size - o - 8) };
    o += 8 + n + (n & 1);
  }
  throw new Error('a bank has no data');
}
/** @param {string} url @param {string} json @returns {Promise<BankFile>} */
async function filedBank(url, json) {
  let kept = /** @type {Promise<Blob> | null} */ (null);
  const all = () => fetch(url).then(r => { if (!r.ok) throw Error(url + ': ' + r.status); return r.blob(); });
  /** @returns {Promise<{ b: ArrayBuffer, size: number }>} */
  const some = async (/** @type {number} */ at, /** @type {number} */ n) => {
    if (!kept) {
      const r = await fetch(url, { headers: { Range: `bytes=${at}-${at + n - 1}` } }), size = +(/\/(\d+)$/.exec(r.headers.get('Content-Range') || '')?.[1] || 0);
      if (!r.ok) throw Error(url + ': ' + r.status);
      if (r.status === 206 && size) return { b: await r.arrayBuffer(), size };
      kept = r.blob(); kept.catch(() => { kept = null; });
    }
    const blob = await kept;
    return { b: await blob.slice(at, at + n).arrayBuffer(), size: blob.size };
  };
  const { b: head, size } = await some(0, 4096), { at: data, bytes } = dataOf(head, size);
  return { json, bytes, read: async (at, n) => (n > 0 ? (await some(data + at, Math.min(n, bytes - at))).b : new ArrayBuffer(0)), whole: async () => ({ json, blob: await (kept || all()), at: data, bytes }) };
}
M.bank = (name, base = '') => {
  const read = async () => {
    const json = await M.bankIndex(/** @type {'samples.json'} */ (name + '.json'), base);
    if (base || !packed()) return filedBank(base + name + '.wav', json);
    return partedBank(name, json);
  };
  if (base || !M.sampleHost || M.sampleHost.native) return read();
  if (!banks.has(name)) banks.set(name, read().catch(e => { banks.delete(name); throw e; }));
  return /** @type {Promise<BankFile>} */ (banks.get(name));
};
/** 16-bit PCM as floats @param {ArrayBuffer} b */
const floats16 = b => { const x = new Int16Array(b), out = new Float32Array(x.length); for (let i = 0; i < x.length; ++i) out[i] = x[i] / 32768; return out; };
// A RECORDING of M.samples whose frames are in a file: s.data is its floats if they have been read, or null, and then they are
// read (M.sampleData(s) waits for them). The last eight asked for are kept
const READ = Symbol('read'), shown = /** @type {Map<any, Promise<Float32Array> | Float32Array>} */ (new Map());
class Recording {
  /** @param {any} meta @param {() => Promise<Float32Array>} read */
  constructor(meta, read) { Object.assign(this, meta); Object.defineProperty(this, READ, { value: read }); }
  get data() { const d = shown.get(this); if (!d) M.sampleData(/** @type {any} */ (this)).catch(() => {}); return d instanceof Float32Array ? d : null; }
}
M.recording = (meta, read) => /** @type {any} */ (new Recording(meta, read));
M.sampleData = async s => {
  const read = s && /** @type {any} */ (s)[READ]; if (!read) return (s && s.data) || null;
  const d = shown.get(s) || read(); shown.delete(s); shown.set(s, d); // (the newest at the end)
  for (const k of shown.keys()) { if (shown.size <= 8) break; shown.delete(k); }
  try { const x = await d; if (shown.has(s)) shown.set(s, x); return x; } catch (e) { shown.delete(s); throw e; }
};
// the library: samples.json (offset and len count samples; lo/hi and zone for multi-zone instruments) + samples.wav (16-bit)
M.loadLibrary = async (base = '') => { await M.loadSamples(base); await M.loadTables(base); M.libraryLoaded = true; };
M.loadSamples = async (base = '') => {
  // (on the native machine the sound chips load their own, a line of the machine's: this is the screen's copy)
  const native = !!(M.sampleHost?.native);
  BOOT.begin('samples', native ? 'SAMPLES, CPU A' : 'SAMPLE ROM');
  let lib = /** @type {BankFile | null} */ (null);
  try {
    const meta = /** @type {SampleMeta[]} */ (JSON.parse(await M.bankIndex('samples.json',base)));
    const bank = lib = await M.bank('samples', base), { bytes } = bank;
    BOOT.set('samples', { bytes });
    M.samples = meta.filter(m => (m.offset + m.len) * 2 <= bytes).map(m => M.recording({ ...m, slices: null }, async () => floats16(await bank.read(m.offset * 2, m.len * 2))));
  } catch (e) { M.samples = []; BOOT.fail('samples', 'The sample library (samples.wav) could not be read: ' + (e && /** @type {any} */ (e).message || e), 'Sounds made from samples will be silent. Reinstall, or reload to try again.'); }
  if (!M.samples.length) M.samples.push(synthSample('BLIP', 60, 0.3));
  else { const { bytes } = /** @type {BankFile} */ (lib); BOOT.done('samples', M.bytesText(bytes) + ', ' + M.samples.length + ' SAMPLES', { bytes, count: M.samples.length }); }
};
/** @param {string} name @param {number} root @param {number} secs @returns {Sample} */
function synthSample(name, root, secs) {
  const r = 32000, d = new Float32Array(Math.floor(r * secs));
  for (let i = 0; i < d.length; ++i) d[i] = Math.sin(2 * Math.PI * 261.6 * i / r) * Math.exp(-i / r * 8);
  return { name, group: name, vel: 1, rr: 1, cat: 'USER', data: d, rate: r, root, loop: null, slices: null, user: true };
}
M.sampleIndex = name => Math.max(0, M.samples.findIndex(s => s.name === name));
// an operator's sample: a library group by name (a string), or an index (the engine's tests)
M.sampleOf = op => typeof op.sample === 'string' ? Math.max(0, M.samples.findIndex(s => s.group === op.sample || s.name === op.sample)) : (op.sample || 0);
// slices (section 31; the engine's Bank::chop, the same steps): at the transients ('TRANSIENTS' or 'AUTO'), into `how`
// equal parts, or 'GRID': a slice every n sixteenths at bpm
M.chop = (si, how, bpm, n) => {
  const s = M.samples[si]; if (!s || !s.data) return [];
  const d = s.data, out = [0], rate = s.rate || 32000, MAX = 32;
  if (how === 'GRID') { const g = Math.max(0.25, n || 1) * 15 / M.bpmIn(bpm) * rate; for (let p = g; p < d.length - g * 0.25 && out.length < MAX; p += g) out.push(Math.round(p)); }
  else if (how === 'AUTO' || how === 'TRANSIENTS') {
    const win = Math.max(1, Math.floor(rate * 0.005)), nw = Math.floor(d.length / win), e = new Float64Array(nw); let peak = 0;
    for (let w = 0; w < nw; ++w) { let a = 0; for (let j = 0; j < win; ++j) a += d[w * win + j] * d[w * win + j]; e[w] = Math.sqrt(a / win); peak = Math.max(peak, e[w]); }
    const floor = peak * 0.0158, gap = Math.floor(0.06 * rate / win) + 1, lead = Math.floor(0.02 * rate / win) + 1; let last = 0;
    for (let w = 1; w < nw && out.length < MAX; ++w) {
      let lo = e[w - 1]; for (let b = 2; b <= 6 && b <= w; ++b) lo = Math.min(lo, e[w - b]);
      const apart = out.length === 1 ? w >= lead : w - last >= gap;
      if (apart && e[w] > floor && e[w] > Math.max(lo, peak * 1e-3) * 2) { out.push((w - 1) * win); last = w; }
    }
  } else { const k = Math.max(2, Math.min(MAX, +how || 8)); for (let q = 1; q < k; ++q) out.push(Math.floor(d.length * q / k)); }
  s.slices = out;
  return out;
};

// ======================================================================= wave cubes
M.tables = [];
(function () {
  for (let t = 0; t < 16; ++t) { // ROM: 8 saws then 8 squares, 2^k harmonics each
    const k = t & 7, odd = t >= 8, n = 1 << k, out = new Float32Array(256);
    let peak = 0;
    for (let i = 0; i < 256; ++i) { let s = 0; for (let h = 1, c = 0; c < n && h < 128; h += odd ? 2 : 1, ++c) s += Math.sin(2 * Math.PI * h * i / 256) / h; out[i] = s; peak = Math.max(peak, Math.abs(s)); }
    M.tables.push(out.map(v => v / peak));
  }
  for (let t = 0; t < 8; ++t) { // RAM: drawn tables, a morphing set to start
    const out = new Float32Array(256);
    for (let i = 0; i < 256; ++i) { const w = 2 * Math.PI * i / 256; out[i] = Math.sin(w + Math.sin(w * (1 + t * 0.5)) * t * 0.35) * (1 - t * 0.04) + (t > 4 ? 0.2 * Math.sign(Math.sin(w * t)) : 0); }
    let pk = 0; out.forEach(v => pk = Math.max(pk, Math.abs(v))); M.tables.push(out.map(v => v / pk));
  }
})();
// wave cubes: { name, cat, frames: [Float32Array(256)] }. The ROM from tables.json + tables.wav, or the
// built-in SAW, SQUARE and DRAWN sets; a song's own (song.tables, base64 int8 frames) are found by name first.
M.TABLE_ROM = ['SAW', 'SQUARE', 'DRAWN'].map((name, k) => ({ name, cat: 'BASIC', dims: [8, 1, 1], frames: M.tables.slice(k * 8, k * 8 + 8) }));
// (docs/CUBE.md) the generated sets: frames the oscillator works out (exact at any pitch). X is the shape, Y a setting of
// it (a pulse's width, a PD wave's DCW). Their frames here are pictures (each shape at Y's two ends: dims [shapes, 2, 1]);
// and LFO SHAPES, the row a CUBE LFO starts from. Tables.cpp's builtinTableRom makes the same
// NOISE is a meta cube: a generator (noise) at one end, a wave at the other, and both between
M.GEN = { BASICS: ['SINE', 'TRIANGLE', 'SAW', 'PULSE'], COMBINED: ['TRI&SAW', 'PULSE&SAW', 'PULSE&TRI', 'PULSE&TRI&SAW'], PD: M.PD_SHAPES, NOISE: ['NOISE', 'WAVE'] };
// whether a sound plays from the sample or wave cube ROMs (38 MB): the generated sets (GEN: BASICS, which the old
// oscillators became, and the rest) are the engine's own, so a phone studio using only those opens without a download
M.needsBanks = (/** @type {{ops?: {type: string, table?: string}[]} | null | undefined} */ p) => !!(p && M.layers(/** @type {Patch} */ (p)).some(o => ['SAMPLE', 'GRAIN', 'VECTOR'].includes(o.type) || (o.type === 'TABLE' && !(String(o.table) in M.GEN))));
M.GEN_Y = { BASICS: 'WIDTH', COMBINED: 'WIDTH', PD: 'DCW', NOISE: 'COLOUR' };
M.GEN_Z = { NOISE: 'WAVE' }; // (a meta cube's third axis: which wave is at its far end)
M.NOISE_COLOURS = ['BROWN', 'PINK', 'WHITE', 'VIOLET'];
M.genPos = (name, i) => Math.round(i * 127 / (M.GEN[name].length - 1));                 // a shape's X, 0..127
M.genFrame = (name, pos) => Math.round((pos || 0) / 127 * (M.GEN[name].length - 1));    // the shape X stands nearest
M.genWidth = y => Math.max(2, Math.min(98, 50 + ((y == null ? 64 : y) - 64) * 0.75)) / 100; // Y as a pulse's width: 64 is the square
M.genWave = (name, x, y, p, z = 0) => { // one shape of a generated set at phase p (0..1), Y 0..127: its picture
  const wd = M.genWidth(y), tri = p < 0.5 ? 4 * p - 1 : 3 - 4 * p, saw = 2 * p - 1, pul = p < wd ? 1 : -1;
  if (name === 'NOISE') { if (x) { const fz = Math.max(0, Math.min(3, z / 127 * 3)), z0 = Math.min(2, Math.floor(fz)), a = fz - z0; return M.genWave('BASICS', z0, 64, p) * (1 - a) + M.genWave('BASICS', z0 + 1, 64, p) * a; }
    const n = Math.sin((Math.floor(p * (8 + (y == null ? 85 : y) / 127 * 56)) + 1) * 12.9898) * 43758.5453; return ((n - Math.floor(n)) * 2 - 1) * 0.9; } // (coarser as TONE falls)
  if (name === 'BASICS') return x === 0 ? Math.sin(2 * Math.PI * p) : x === 1 ? tri : x === 2 ? saw : pul;
  if (name === 'COMBINED') return x === 0 ? Math.min(tri, saw) : x === 1 ? Math.min(pul, saw) : x === 2 ? Math.min(pul, tri) : Math.min(pul, tri, saw);
  const a = Math.max(0, Math.min(1, (y || 0) / 127)), k = 1 + a * (2 + (x % 4)), b = 0.5 / k; // (PD: the phase bent more as the DCW rises)
  return Math.sin(2 * Math.PI * (p < b ? p * k : 0.5 + (p - b) / (1 - b) * 0.5)) * (x >= 5 ? 1 - p * 0.5 : 1);
};
{ const frame = (/** @type {(p: number) => number} */ fn) => Float32Array.from({ length: 256 }, (_, i) => fn((i + 0.5) / 256));
  M.GEN_SETS = Object.keys(M.GEN).map(name => { const n = M.GEN[name].length;
    if (name === 'NOISE') return { name, cat: 'OSC', gen: name, dims: [2, 4, 4], axes: ['SHAPE', 'COLOUR', 'WAVE'], frames: [0, 1, 2, 3].flatMap(z => [0, 1, 2, 3].flatMap(y => [0, 1].map(x => frame(p => M.genWave(name, x, y * 127 / 3, p, z * 127 / 3))))) };
    return { name, cat: 'OSC', gen: name, dims: [n, 2, 1], axes: ['SHAPE', M.GEN_Y[name], ''], frames: [0, 1].flatMap(y => M.GEN[name].map((_, x) => frame(p => M.genWave(name, x, y ? 127 : 0, p)))) }; });
  const st = [-1, 0.33, -0.33, 1, 0, -0.66, 0.66, -0.2];
  M.GEN_SETS.push({ name: 'LFO SHAPES', cat: 'LFO', gen: '', dims: [9, 1, 1], axes: ['SHAPE', '', ''], frames: (/** @type {((p: number) => number)[]} */ ([
    p => Math.sin(2 * Math.PI * p), p => p < 0.5 ? 4 * p - 1 : 3 - 4 * p, p => 2 * p - 1, p => 1 - 2 * p, p => p < 0.5 ? 1 : -1, p => p < 51 / 256 ? 1 : -1,
    p => st[Math.min(7, Math.floor(p * 8))], p => Math.abs(Math.sin(Math.PI * p)) * 2 - 1, p => (Math.exp(p * 4) - 1) / (Math.exp(4) - 1) * 2 - 1])).map(fn => Float32Array.from({ length: 256 }, (_, i) => fn(i / 256))) });
  M.GEN_SETS.forEach(g => M.TABLE_ROM.push(g)); }
// THE LFO'S CUBES (docs/CUBE.md): shapes to go slowly through, three a way, worked out when they are first drawn. The engine makes the
// same (Tables.cpp slowSet). A set: its way across, back and up, and make(x, y, z, p), each way at 0, a half or 1
/** @type {Record<string, [string[], (x: number, y: number, z: number, p: number) => number]>} */
M.SLOW = (() => {
  const { sin, cos, exp, floor, abs, max, PI } = Math, fract = (/** @type {number} */ v) => v - floor(v);
  const hump = (/** @type {number} */ t, /** @type {number} */ z) => z < 0.25 ? 0.5 - 0.5 * cos(PI * t) : z < 0.75 ? t : t * t;
  const count = (/** @type {number} */ y, /** @type {number} */ first) => first * (y < 0.25 ? 1 : y < 0.75 ? 2 : 4);
  const LEAP = [0, 10, 4, 14, 2, 8, 12, 6, 15, 5, 11, 1, 13, 7, 3, 9], HITS = [0x55, 0x49, 0x6d];
  const stair = (/** @type {number} */ x, /** @type {number} */ i, /** @type {number} */ n) => { i = (i % n + n) % n; return x < 0.25 ? 2 * i / (n - 1) - 1 : x < 0.75 ? 1 - 2 * abs(2 * i / n - 1) : LEAP[i * (16 / n)] / 7.5 - 1; };
  const walk = (/** @type {number} */ w, /** @type {number} */ n) => {
    const at = [0]; for (let k = 0; k < n; ++k) at.push(at[k] + 2 * fract(sin((w + 1) * 127.1 + (k + 1) * 311.7 + n) * 4375.85) - 1);
    const end = at[n], l = at.map((v, k) => v - end * k / n), most = max(...l.map(abs)); return most > 0 ? l.map(v => v / most) : l;
  };
  const walked = /** @type {Record<string, number[]>} */ ({});
  return {
    'LFO SWELLS': [['PEAK', 'COUNT', 'EDGE'], (x, y, z, p) => { const q = fract(p * count(y, 1)), c = 0.25 + 0.5 * x; return 2 * hump(q < c ? q / c : (1 - q) / (1 - c), z) - 1; }],
    'LFO RAMPS': [['COUNT', 'CURVE', 'BUILD'], (x, y, z, p) => { const n = count(x, 1), q = fract(p * n), k = (y - 0.5) * 8, v = k === 0 ? q : (1 - exp(k * q)) / (1 - exp(k)); return 2 * v * (1 - z * (1 - (floor(p * n) + 1) / n)) - 1; }],
    'LFO STEPS': [['ORDER', 'COUNT', 'GLIDE'], (x, y, z, p) => { const n = count(y, 4), i = floor(p * n), f = p * n - i, a = stair(x, i - 1, n), b = stair(x, i, n); return z > 0 && f < z ? a + (b - a) * (f / z) : b; }],
    'LFO GATES': [['RHYTHM', 'LENGTH', 'FALL'], (x, y, z, p) => {
      const m = HITS[x < 0.25 ? 0 : x < 0.75 ? 1 : 2], e = floor(p * 8); let back = 0, on = 1;
      while (!(m >> ((e - back) & 7) & 1)) ++back;
      while (!(m >> ((e + on) & 7) & 1)) ++on;
      const q = (p * 8 - e + back) / (back + on) / (0.25 + 0.65 * y);
      return q >= 1 ? -1 : z < 0.25 ? 1 : z < 0.75 ? 1 - 2 * q : 2 * q - 1; }],
    'LFO WALKS': [['WALK', 'PACES', 'STEPS'], (x, y, z, p) => { const n = count(y, 4), w = x < 0.25 ? 0 : x < 0.75 ? 1 : 2, l = walked[w + '.' + n] ||= walk(w, n), i = floor(p * n), f = p * n - i, a = l[i], b = l[i + 1]; return z < 0.25 ? a + (b - a) * hump(f, 0) : z < 0.75 ? a + (b - a) * f : a; }],
  };
})();
for (const name in M.SLOW) {
  const [axes, make] = M.SLOW[name]; let made = /** @type {Float32Array[] | null} */ (null);
  const set = { name, cat: 'LFO', gen: '', dims: [3, 3, 3], axes, get frames() { return made ||= Array.from({ length: 27 }, (_, f) => Float32Array.from({ length: 256 }, (_, i) => make(f % 3 / 2, Math.floor(f / 3) % 3 / 2, Math.floor(f / 9) / 2, i / 256))); } };
  M.GEN_SETS.push(set); M.TABLE_ROM.push(set);
}
// a set by name (the ROM's; a song's own are found by the caller first) read as stored at a point: X, Y and Z 0..127, phase 0..1
M.cubeAt = (name, pos, posY, p = 0, posZ = 0) => { // (NAME, or a set itself: { frames, dims })
  const set = typeof name === 'object' ? name : M.TABLE_ROM.find(t => t.name === name) || M.TABLE_ROM[0]; if (!set || !set.frames.length) return 0;
  const d = set.dims || [set.frames.length, 1, 1], fx = Math.max(0, Math.min(1, pos / 127)) * (d[0] - 1), fy = Math.max(0, Math.min(1, posY / 127)) * (d[1] - 1);
  const x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0, q = (p % 1 + 1) % 1 * 256, i = Math.floor(q) & 255, f = q - Math.floor(q);
  const fz = Math.max(0, Math.min(1, posZ / 127)) * (d[2] - 1), z0 = Math.floor(fz), az = fz - z0;
  const rd = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => { const fr = set.frames[Math.min(d[0] - 1, x) + d[0] * (Math.min(d[1] - 1, y) + d[1] * z)]; if (!fr) return 0; const dv = fr[(i + 1) & 255] - fr[i]; return Math.abs(dv) > 0.25 ? fr[i] : fr[i] + dv * f; }; // (a jump is held, not ramped: as the engine, Synth.cpp lfoValue)
  const plane = (/** @type {number} */ z) => (rd(x0, y0, z) * (1 - ax) + rd(x0 + 1, y0, z) * ax) * (1 - ay) + (rd(x0, y0 + 1, z) * (1 - ax) + rd(x0 + 1, y0 + 1, z) * ax) * ay;
  return az ? plane(z0) * (1 - az) + plane(z0 + 1) * az : plane(z0);
};
// (a wave cube off a card is up to 512 frames: its picture is kept at 16 bits, and the floats of the last eight that were drawn)
const drawn = /** @type {Map<any, Float32Array[]>} */ (new Map());
/** @param {any} set @param {Int16Array} pic 256 points a frame */
const pictured = (set, pic) => Object.defineProperty(set, 'frames', { enumerable: true, get() {
  const had = drawn.get(set); if (had) return had;
  const l = Array.from({ length: pic.length / 256 }, (_, f) => Float32Array.from(pic.subarray(f * 256, f * 256 + 256), x => x / 32768));
  drawn.set(set, l); if (drawn.size > 8) drawn.delete(drawn.keys().next().value);
  return l;
} });
/** a set of N frames of P points as its picture has it, 256 points a frame. The build makes them with this too */
M.tablePicture = (pcm, n, P) => {
  const r = P / 256; if (r === 1) return pcm;
  const pic = new Int16Array(n * 256);
  for (let i = 0; i < pic.length; ++i) { let s = 0; for (let k = 0; k < r; ++k) s += pcm[i * r + k]; pic[i] = Math.round(s / r); }
  return pic;
};
// (the page has them when it is at rest, and whoever draws one sooner asks for them: they are read once)
let tables = /** @type {Promise<void> | null} */ (null);
M.loadTables = async (base = '') => { await (base ? readTables(base) : tables ||= readTables('').then(ok => { if (!ok) tables = null; })); };
const readTables = async (/** @type {string} */ base) => {
  BOOT.begin('tables', M.sampleHost?.native ? 'TABLES, CPU A' : 'Wave cube bank');
  try {
    const meta = /** @type {TableMeta[]} */ (JSON.parse(await M.bankIndex('tables.json',base)));
    const bank = await M.bank('tables', base), { bytes } = bank;
    // a card's set (section 41): up to 512 frames of 1024 or 2048 points, shown as 256 (each point the mean of its run)
    const ptsOf = (/** @type {TableMeta} */ m) => m.card && (m.pts === 1024 || m.pts === 2048) ? m.pts : 256;
    const sets = meta.filter(m => (m.offset * 256 + m.frames * ptsOf(m)) * 2 <= bytes).map(m => ({ m, n: Math.min(m.card ? M.MAX_CARD_FRAMES : M.MAX_TABLE_FRAMES, m.frames), P: ptsOf(m) }));
    // (the build has the pictures by themselves, one after another; otherwise each is made of its set, and only that is read)
    const all = !base && packed() ? new Int16Array(await unpacked('pictures', /** @type {BankParts} */ (PARTS).pictures)) : null;
    let from = 0; const rom = /** @type {TableSet[]} */ ([]);
    for (const { m, n, P } of sets) {
      const pic = all ? all.subarray(from, from += n * 256) : M.tablePicture(new Int16Array(await bank.read(m.offset * 512, n * P * 2)), n, P);
      const set = /** @type {any} */ ({ name: m.name, cat: m.cat || 'ROM', card: m.card || null, dims: M.tableDims(m.dims, n), axes: Array.isArray(m.axes) ? m.axes.slice(0, 3).map(String) : null }); // (axes: what grows along X, Y and Z, by hand)
      rom.push(pictured(set, pic));
    }
    if (rom.length) { M.TABLE_ROM.forEach(b => { if (!rom.some(r => r.name === b.name)) rom.push(b); }); M.TABLE_ROM = rom; } // (the built-in sets and the generated ones after the ROM's own, as the engine has them)
    BOOT.done('tables', M.bytesText(bytes) + ', ' + M.TABLE_ROM.length + ' SETS', { bytes, count: M.TABLE_ROM.length });
    return true;
  } catch (e) { BOOT.done('tables', 'NOT FOUND, ' + M.TABLE_ROM.length + ' BUILT-IN SETS', { count: M.TABLE_ROM.length, warn: true }); return false; } // (no ROM file: the built-in sets)
};
M.decodeFrame = b => { const s = atob(b), out = new Float32Array(256); for (let i = 0; i < 256 && i < s.length; ++i) { const c = s.charCodeAt(i); out[i] = (c > 127 ? c - 256 : c) / 127; } return out; };
// a set's lattice: dims [nx, ny, nz] when they multiply to its frames, else a row [frames, 1, 1] (as the engine reads it)
M.tableDims = (dims, frames) => Array.isArray(dims) && dims.length === 3 && dims.every(d => Number.isInteger(d) && d >= 1) &&
  dims[0] * dims[1] * dims[2] === frames ? dims.slice() : [Math.max(1, frames), 1, 1];
// frame index <-> lattice point (frame (x, y, z) is frames[x + nx * (y + ny * z)])
M.tableFrameAt = (set, x, y, z) => x + set.dims[0] * (y + set.dims[1] * z);

// ======================================================================= chord sequences (song version 3)
// song.progs = [{ id, name, chords: [{ deg: 'ii' | root: 'D', q, inv, bass?, beats, tr? }] }]; scene.prog = id. The engine's
// twin is src/stellate88/Chords.cpp (chordFromJson, spellChord); tests/wasm.test.mjs checks they agree.
M.CHORD_QUALITIES = ['MAJ', 'MIN', '7', 'MAJ7', 'M7', 'DIM', 'M7B5', 'AUG', 'SUS2', 'SUS4', '6', 'M6', '9', 'ADD9', 'MIN9', '11', '13', '5'];
M.CHORD_TONES = { MAJ: [0, 4, 7], MIN: [0, 3, 7], 7: [0, 4, 7, 10], MAJ7: [0, 4, 7, 11], M7: [0, 3, 7, 10], DIM: [0, 3, 6], M7B5: [0, 3, 6, 10],
  AUG: [0, 4, 8], SUS2: [0, 2, 7], SUS4: [0, 5, 7], 6: [0, 4, 7, 9], M6: [0, 3, 7, 9], 9: [0, 4, 7, 10, 14], ADD9: [0, 4, 7, 14], MIN9: [0, 3, 7, 10, 14],
  11: [0, 4, 7, 10, 14, 17], 13: [0, 4, 7, 10, 14, 21], 5: [0, 7] };
/** @type {Map<string, number[] | null>} */ const KINDS_READ = new Map();
/** The notes of a chord's kind over its root: of a short name, or of notes written out, "0 4 7 10 13" (ui/os/music/chord-kinds.js).
 * Decimals lie between two keys. null: it is neither @param {any} q @returns {number[] | null} */
M.chordTones = q => {
  const k = String(q); if (Object.hasOwn(M.CHORD_TONES, k)) return M.CHORD_TONES[k];
  if (KINDS_READ.has(k)) return /** @type {any} */ (KINDS_READ.get(k));
  const l = /^0( \d+(\.\d+)?){1,11}$/.test(k) ? k.split(' ').map(Number) : null, t = l && l.every((v, i) => !i || v > l[i - 1] && v <= 48) ? l : null;
  if (KINDS_READ.size > 2000) KINDS_READ.clear(); KINDS_READ.set(k, t); return t;
};
M.CHORD_QUALITY_NAMES = { MAJ: '', MIN: 'm', 7: '7', MAJ7: 'maj7', M7: 'm7', DIM: 'dim', M7B5: 'm7b5', AUG: 'aug', SUS2: 'sus2', SUS4: 'sus4', 6: '6', M6: 'm6',
  9: '9', ADD9: 'add9', MIN9: 'm9', 11: '11', 13: '13', 5: '5' };
/** @type {Record<string, number>} */
const NOTE_PCS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
M.NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const notePc = (/** @type {string | undefined} */ n) => { if (!n) return -1; let r = NOTE_PCS[n[0].toUpperCase()]; if (r == null) return -1; for (const c of n.slice(1)) r += c === '#' ? 1 : c === 'b' ? -1 : 0; return ((r % 12) + 12) % 12; }; // (C^, Cv: a key of the tuning up or down, octave.js)
/** @type {[string, number][]} */
const ROMANS = [['VII', 7], ['III', 3], ['VI', 6], ['IV', 4], ['II', 2], ['V', 5], ['I', 1]];
// a degree ('bVII', 'ii') in a key and scale: { root, minor } or null
M.degreeRoot = (d, key, scale) => {
  let i = 0, acc = 0;
  while (i < d.length && (d[i] === 'b' || d[i] === '#')) { acc += d[i] === '#' ? 1 : -1; ++i; }
  const body = d.slice(i), hit = ROMANS.find(([r]) => body.toUpperCase().startsWith(r));
  if (!hit) return null;
  const own = M.scaleSteps(scale), sc = own && own.length === 7 ? own : M.SCALES.MAJOR;
  return { root: (((key + sc[hit[1] - 1] + acc) % 12) + 12) % 12, minor: body[0] === body[0].toLowerCase(), used: i + hit[0].length };
};
const keyOf = (/** @type {number} */ v) => Math.floor(v + 0.5); // (between two keys: the nearest, the upper of two; the engine's Chords.cpp has the same)
// a chord as pitch classes: { root, bass, tones (semitones above the root), lift }, or null
M.chordPcs = (c, key = (M.song && M.song.key) || 0, scale = (M.song && M.song.scale) || 'MAJOR') => {
  if (!c) return null;
  let root, minor = false;
  if (c.deg) { const d = M.degreeRoot(c.deg, key, scale); if (!d) return null; root = d.root; minor = d.minor; }
  else { root = notePc(c.root); if (root < 0) return null; }
  const q = c.q && M.chordTones(c.q) ? c.q : minor ? 'MIN' : 'MAJ', tones = [...new Set(/** @type {number[]} */ (M.chordTones(q)).map(keyOf))]; // (two notes on one key are one, as in the engine)
  const inv = clamp((c.inv || 0) | 0, 0, tones.length - 1);
  let bass = inv > 0 ? (root + tones[inv]) % 12 : root;
  if (c.bass && notePc(c.bass) >= 0) bass = notePc(c.bass);
  const tr = clamp((c.tr || 0) | 0, -12, 12);
  return { root: (((root + tr) % 12) + 12) % 12, bass: (((bass + tr) % 12) + 12) % 12, tones: tones.slice(), lift: tr, q };
};
/** the same as keys: its classes modulo the octave's keys, its tones counted in keys. (Half steps and keys are one thing in twelve) @type {S88Model['chordKeyed']} */
M.chordKeyed = (c, key, scale, song) => { const p = M.chordPcs(c, key, scale), o = p && song ? M.octave(song) : null; return o && p ? o.put(c, p) : p; };
// Keep the letter of each chord member (C minor has Eb, F# major has A#).
// Inversions affect voicing, not the names on a one-octave keyboard.
M.chordKeys = (ch,s) => {
  const pcs=M.chordPcs(ch,s.key,s.scale);
  if (!pcs) return [];
  const between=/[\^v]/.test(ch.root || '') ? M.octave(/** @type {any} */ (s)) : null, on=between?.put(ch,pcs);
  if (on) return pcs.tones.map((interval,i)=>({pc:(pcs.root+interval)%12,name:/** @type {S88OctaveOf} */ (between).name(on.root+on.tones[i],false),interval}));
  const root=ch.root && !pcs.lift?ch.root:M.NOTE_NAMES[pcs.root];
  const letters='CDEFGAB', start=letters.indexOf(root[0].toUpperCase());
  return pcs.tones.map(interval=>{
    const pc=(pcs.root+interval)%12;
    const degree=[0,1,1,2,2,3,4,4,4,5,6,6][interval%12];
    const letter=letters[(start+degree)%7];
    const delta=(pc-NOTE_PCS[letter]+18)%12-6;
    const name=letter+(delta<0?'b':'#').repeat(Math.abs(delta));
    return {pc,name,interval};
  });
};
// the notes of a chord: the bass at or above `low`, then the other tones above it, each nearest the previous chord's upper
// notes (smooth voice leading), or with none in close position from the tone after the bass. [bass, ...upper]
M.spellChord = (c, prev = [], low = 48, key, scale, song) => { // song: whose tuning, where its octave is not twelve keys
  if (prev && !Array.isArray(prev) && typeof prev === 'object') { // (chord, song, near): the screen's way, voiced around `near`
    const s = prev, near = typeof low === 'number' ? low : 60;
    const o = M.octave(s);
    return M.spellChord(c, [near], Math.max(24, Math.round(near) + (o ? o.over(Math.round(near), -19) : -19)), s.key || 0, s.scale || 'MAJOR', s);
  }
  const w = /** @type {any} */ (c), p = w && w.tones && w.root != null && !w.deg && !w.q ? /** @type {ChordPcs} */ (w) : M.chordKeyed(w, key, scale, song);
  if (!p) return [];
  const per = song && M.octave(song)?.per || 12;
  low = clamp(low | 0, 0, 115);
  let bassNote = low + (((p.bass - low) % per) + per) % per;
  if (bassNote > 127) bassNote -= per;
  if (bassNote < 0) return [];
  const pcs = /** @type {number[]} */ ([]);
  for (const t of p.tones) { const pc = (((p.root + t) % per) + per) % per; if (!pcs.includes(pc)) pcs.push(pc); }
  const out = [];
  if (prev && prev.length) {
    const centre = prev.reduce((a, b) => a + b, 0) / prev.length;
    for (const pc of pcs) { let best = -1; for (let n = pc; n < 128; n += per) { if (n <= bassNote) continue; if (best < 0 || Math.abs(n - centre) < Math.abs(best - centre)) best = n; } if (best >= 0) out.push(best); }
  } else {
    let start = 0; pcs.forEach((pc, q) => { if (pc === p.bass) start = (q + 1) % pcs.length; });
    let last = bassNote;
    for (let q = 0; q < pcs.length; ++q) { const pc = pcs[(start + q) % pcs.length], n = last + 1 + ((((pc - (last + 1)) % per) + per) % per); if (n > 127) break; out.push(n); last = n; }
  }
  return [bassNote, ...out.sort((a, b) => a - b)];
};
// named sequences: the common ones, then the Stellate cycles (M.loadCycles adds those from ui/genres.json)
/** @type {(name: string, degs: string, beats?: number) => ProgEntry} */
const seq = (name, degs, beats = 4) => ({ name, chords: degs.split(' ').map(t => { const [d, q] = t.split(':'); return Object.assign({ deg: d, beats }, q ? { q } : {}); }) });
M.PROG_LIBRARY = [
  seq('I V vi IV', 'I V vi IV'), seq('I vi IV V', 'I vi IV V'), seq('ii V I', 'ii:M7 V:7 I:MAJ7 I:MAJ7'), seq('vi IV I V', 'vi IV I V'),
  seq('12-BAR BLUES', 'I:7 I:7 I:7 I:7 IV:7 IV:7 I:7 I:7 V:7 IV:7 I:7 V:7'), seq('ANDALUSIAN', 'i VII VI V'), seq('i VII VI V', 'i VII VI V:7'),
  seq('PACHELBEL', 'I V vi iii IV I IV V', 2), seq('i iv v i', 'i iv v i'), seq('I IV', 'I IV'), seq('i VI III VII', 'i VI III VII'),
  seq('I bVII IV I', 'I bVII IV I'), seq('ii V I vi', 'ii:M7 V:7 I:MAJ7 vi:M7'), seq('i bVI bVII i', 'i bVI bVII i'), seq('I iii IV iv', 'I iii IV iv'),
];
// the library as the screen's chord editor reads it ({name, text, bars} and the chords themselves)
/** @type {(q: ProgEntry) => ProgEntry & { bars: number; text: string }} */
const libraryEntry = q => { const beats = (q.chords[0] && q.chords[0].beats) || 4; return Object.assign({}, q, { bars: beats / 4,
  text: q.chords.map(c => (['MIN', 'M7', 'M6', 'MIN9', 'DIM', 'M7B5'].includes(/** @type {string} */ (c.q)) ? c.deg.toLowerCase() : c.deg) + (/** @type {Record<string, string>} */ ({ 7: '7', MAJ7: 'maj7', M7: '7', 9: '9', MIN9: '9', DIM: 'o', M7B5: 'o7' })[/** @type {string} */ (c.q)] || '')).join(' ') }); };
Object.defineProperty(M, 'CHORD_LIBRARY', { get: () => M.PROG_LIBRARY.map(libraryEntry), enumerable: true });
// the Stellate genres' chord cycles (roots, degrees of the mode from 0, a bar each) as sequences, and how often each move happens
M.CYCLE_MOVES = {};
M.loadCycles = genres => {
  const list = (genres && genres.genres) || genres || [], seen = new Set();
  for (const g of list) (g.cycles || []).forEach((/** @type {number[]} */ cy, /** @type {number} */ k) => {
    if (!cy || cy.length < 2) return;
    for (let i = 0; i < cy.length; ++i) { const a = cy[i], b = cy[(i + 1) % cy.length], key = a + '>' + b; M.CYCLE_MOVES[key] = (M.CYCLE_MOVES[key] || 0) + 1; }
    const name = ((g.cycleNames && g.cycleNames[k]) || g.name) + '';
    const id = cy.join(',');
    if (seen.has(id)) return; seen.add(id);
    M.PROG_LIBRARY.push({ name: 'STELLATE ' + name, stellate: true, chords: cy.map((d) => ({ deg: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][((d % 7) + 7) % 7], beats: 4 })) });
  });
};
// what usually comes next: functional harmony (tonic, subdominant, dominant moves) weighted by how often the Stellate
// cycles make each move. prev: the chords so far (the last counts); mode: the scale name. Returns up to 6 chords, best first.
M.suggest = (prev, key = 0, mode = 'MAJOR') => {
  const minor = (M.scaleSteps(mode) || M.SCALES.MAJOR)[2] === 3;
  const degs = minor ? ['i', 'ii:DIM', 'III', 'iv', 'v', 'VI', 'VII'] : ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii:DIM'];
  const last = prev && prev.length ? prev[prev.length - 1] : null;
  const deg = last && last.deg;
  const d0 = deg ? (ROMANS.find(([r]) => /** @type {string} */ (deg).replace(/^[b#]+/, '').toUpperCase().startsWith(r)) || [0, 1])[1] - 1 : 0;
  // functional pulls from each degree (0-based): where a progression likes to go next
  const PULL = [[4, 3, 5, 1, 2], [4, 6, 3, 0], [5, 3, 0], [4, 0, 1, 6], [0, 5, 3], [3, 1, 4, 2], [0, 2, 5]];
  const score = new Array(7).fill(0);
  PULL[d0].forEach((d, i) => { score[d] += 6 - i; });
  for (let d = 0; d < 7; ++d) score[d] += 0.02 * (M.CYCLE_MOVES[d0 + '>' + d] || 0);
  score[d0] = -1e9; // (not the same chord again)
  if (minor) score[4] += 0.5; // (the minor dominant: also offered as V7 below)
  const out = [0, 1, 2, 3, 4, 5, 6].sort((a, b) => score[b] - score[a]).slice(0, 5).map(d => { const [deg, q] = degs[d].split(':'); return { deg, q: q || (deg === deg.toLowerCase() ? 'MIN' : 'MAJ'), inv: 0, beats: (last && last.beats) || 4 }; });
  if (minor && d0 !== 4) out.push({ deg: 'V', q: '7', inv: 0, beats: (last && last.beats) || 4 });
  return out.slice(0, 6);
};
// the screen's name for it: (the chord, the song, the genre)
M.suggestChords = (ch, s, genre) => M.suggest(ch ? [ch] : [], (s && s.key) || 0, (s && s.scale) || 'MAJOR');

// ======================================================================= speech
/** @type {Record<string, Phoneme>} */
const PH = {};
/** @type {(k: string, f1: number | null, f2: number | null, f3: number | null, av: number, an: number, fn: number, dur: number, kind: string) => Phoneme} */
const ph = (k, f1, f2, f3, av, an, fn, dur, kind) => PH[k] = { k, f1, f2, f3, av, an, fn, dur, kind };
ph('IY', 270, 2290, 3010, 1, 0, 0, 150, 'V'); ph('IH', 390, 1990, 2550, 1, 0, 0, 110, 'V'); ph('EH', 530, 1840, 2480, 1, 0, 0, 120, 'V');
ph('AE', 660, 1720, 2410, 1, 0, 0, 150, 'V'); ph('AA', 730, 1090, 2440, 1, 0, 0, 150, 'V'); ph('AO', 570, 840, 2410, 1, 0, 0, 150, 'V');
ph('UH', 440, 1020, 2240, 1, 0, 0, 110, 'V'); ph('UW', 300, 870, 2240, 1, 0, 0, 150, 'V'); ph('AH', 640, 1190, 2390, 1, 0, 0, 110, 'V');
ph('ER', 490, 1350, 1690, 1, 0, 0, 150, 'V'); ph('AX', 500, 1500, 2500, 1, 0, 0, 70, 'V'); ph('OW', 500, 900, 2300, 1, 0, 0, 130, 'V');
ph('W', 300, 610, 2200, 0.7, 0, 0, 70, 'S'); ph('Y', 280, 2250, 3000, 0.7, 0, 0, 70, 'S'); ph('R', 310, 1060, 1380, 0.7, 0, 0, 70, 'S'); ph('L', 360, 1050, 2800, 0.7, 0, 0, 70, 'S');
ph('M', 480, 1270, 2130, 0.45, 0, 0, 80, 'N'); ph('N', 480, 1340, 2470, 0.45, 0, 0, 80, 'N'); ph('NG', 480, 2000, 2900, 0.45, 0, 0, 80, 'N');
ph('F', null, null, null, 0, 0.25, 7000, 100, 'F'); ph('TH', null, null, null, 0, 0.2, 6000, 100, 'F'); ph('S', null, null, null, 0, 0.6, 6000, 110, 'F');
ph('SH', null, null, null, 0, 0.6, 2800, 110, 'F'); ph('H', null, null, null, 0, 0.35, -1, 70, 'F');
ph('V', null, null, null, 0.4, 0.2, 7000, 80, 'F'); ph('DH', null, null, null, 0.4, 0.15, 6000, 60, 'F'); ph('Z', null, null, null, 0.4, 0.45, 6000, 90, 'F'); ph('ZH', null, null, null, 0.4, 0.45, 2800, 90, 'F');
ph('_', null, null, null, 0, 0, 0, 90, 'P');
M.PH = PH;
const VOWEL_ARC = ['IY', 'EH', 'AA', 'AO', 'UW'];
// (a word's sounds come from the engine: the CMU dictionary, the rules, Latin and kana; the screen asks it: V.words)
M.lyricWords = s => (s || '').trim().split(/\s+/).filter(Boolean);

// ======================================================================= song
/** @type {(row: number[]) => Note} */
const note = ([s, n, l, v, p, c, r, o, g, a]) => ({ s, n, l: l || 1, v: v || 100, p: p == null ? 100 : p, c: c || 0, r: r || 1, o: o || 0, g: g || 0, a: a || 0 });
M.note = o => Object.assign({ s: 0, n: 60, l: 1, v: 100, p: 100, c: 0, r: 1, o: 0, g: 0, a: 0 }, o);
M.pattern = (name, len, notes, lanes) => ({ name, len, notes: notes.map(note), mangles: [], lanes: lanes || [] });
M.newPattern = (name, len = 16) => M.pattern(name, len, []);
M.COLORS = ['RED', 'ORANGE', 'YELLOW', 'GREEN', 'TEAL', 'SKY', 'PURPLE', 'PINK'];
// (a pitched track follows the chords, a drum track nothing: FOLLOW is OFF on it, as the engine plays it, Model.cpp)
// ---- a kit's pads (as the engine's: Model.h, Track::pads, padOf and padOfKey)
// A DRUMS track's kit holds 8 to 16 pads; its longest kit counts (its own, and those of its sounds).
// ONE RULE says which pad a note plays: in a pattern a note IS the pad's number from 0, and wraps at the kit's length (note
// mod pads); a key (the screen's, MIDI's) counts from C1: key 36 is pad 1 of any kit, 37 pad 2, and wraps the same way. So
// in a kit of 16, 44 is pad 9 and 51 pad 16; in a kit of 8, 44 is pad 1 again.
M.MIN_PADS = 8; M.MAX_PADS = 16;
M.padsOf = tr => Math.max(M.MIN_PADS, Math.min(M.MAX_PADS, Math.max(0, ...[tr, ...((tr && tr.sounds) || [])].map(x => (x && Array.isArray(x.kit) ? x.kit.length : 0)))));
M.padOf = (tr, note) => { const n = M.padsOf(tr); return ((Math.round(note) % n) + n) % n; };
M.padOfKey = (tr, key, first = 36) => M.padOf(tr, key - first);
M.newTrack = (i, o) => Object.assign({ name: 'TRACK ' + (i + 1), color: M.COLORS[i % 8], mode: 0, patch: M.patch({}), kit: null, lyric: '', word: 0, level: 80, pan: 0,
  sends: [0, 0, 0], mute: 0, solo: 0, patterns: [M.newPattern('A')], cur: 0, div: 1, groove: 0, human: 0, shuffle: 0, snap: 1, midiCh: Math.min(16, i + 1),
  inserts: [], follow: o && o.mode === 3 ? 'OFF' : 'DEGREE', decay: 50, role: 'AUTO' }, o);

// Sing a vowel over existing words: pre-engine note rewriting (no C++ change).
M.VOWELS = ['WORDS', 'AH', 'EH', 'EE', 'OH', 'OO'];
M.VOWEL_NAMES = ['WORDS', 'AH', 'EH', 'EE', 'OH', 'OO'];
M.VOWEL_PH = { AH: 'AA1', EH: 'EH1', EE: 'IY1', OH: 'O1', OO: 'UW1' };
M.VOWEL_TEXT = { AH: 'Ah', EH: 'Eh', EE: 'Ee', OH: 'Oh', OO: 'Oo' };
M.vowelNorm = v => {
  if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < M.VOWELS.length) return M.VOWELS[v] ?? null;
  if (typeof v !== 'string') return null;
  const u = v.trim().toUpperCase();
  return M.VOWELS.includes(u) ? u : null;
};
M.vowelAt = (song, t, k) => {
  const sv = k != null && k >= 0 ? song?.sections?.[k]?.vowel?.[t] : '';
  if (sv && M.VOWELS.includes(sv)) return sv;
  const tv = song?.tracks?.[t]?.vowel;
  return tv && M.VOWELS.includes(tv) ? tv : 'WORDS';
};
/** Rewrite notes of a pattern to sing one pure vowel without mutating the song. */
M.vowelNotes = (notes, vowel) => {
  const ph = M.VOWEL_PH[vowel];
  if (!ph || !Array.isArray(notes) || !notes.length) return notes;
  const order = notes.map((_, i) => i).sort((a, b) => ((notes[a]?.s ?? 0) - (notes[b]?.s ?? 0)) || ((notes[b]?.n ?? 0) - (notes[a]?.n ?? 0)));
  /** @type {number[][]} */ const groups = [];
  for (const i of order) {
    const g = groups[groups.length - 1];
    const g0 = g?.[0];
    if (g && g0 != null && Math.abs((notes[i]?.s ?? 0) - (notes[g0]?.s ?? 0)) < 0.001) g.push(i);
    else groups.push([i]);
  }
  const hasWords = notes.some(n => (n.w && n.w !== '-' && n.w !== '_') || n.ph);
  const out = notes.map(n => ({ ...n }));
  let started = false, afterBreath = false;
  for (const g of groups) {
    const g0 = g[0];
    const top = g0 != null ? out[g0] : undefined;
    if (!top) continue;
    const shared = g.map(i => notes[i]?.ph ? '/' + notes[i]?.ph + '/' : (notes[i]?.w || '')).find(Boolean) || '';
    for (const i of g) { const item = out[i]; if (item) { delete item.w; delete item.ph; delete item.cl; } }
    if (shared === '_') {
      top.w = '_';
      afterBreath = true;
      continue;
    }
    const slurred = started && !afterBreath && (shared === '-' || (hasWords && !shared) || !!top.g || ((top.j || 0) & 3) === 1);
    if (slurred) top.w = '-';
    else { top.ph = ph; started = true; afterBreath = false; }
  }
  return out;
};
/** Playback-only rewrite of a song for tracks/sections singing on a vowel. Returns `song` untouched when none do. */
M.vowelPlayed = (song, checkOnly = false) => {
  if (!song || !Array.isArray(song.tracks)) return song;
  const s = song;
  const active = s.tracks.some((/** @type {Track} */ tr) => tr && tr.vowel && tr.vowel !== 'WORDS')
    || (s.sections || []).some((/** @type {Section} */ sec) => Array.isArray(sec?.vowel) && sec.vowel.some((/** @type {string} */ v) => v && v !== 'WORDS'));
  if (!active) return song;
  /** @type {Section[]} */ const sections = s.sections || [];
  /** @type {Track[] | null} */ let tracks = null;
  /** @type {Scene[] | null} */ let scenes = null;
  /** @type {Section[] | null} */ let outSections = null;
  const needTracks = () => (tracks ||= s.tracks.slice());
  const needScenes = () => (scenes ||= (s.scenes || []).map((/** @type {Scene} */ sc) => ({ ...sc, pats: (sc.pats || []).slice() })));
  const needSections = () => (outSections ||= sections.map((/** @type {Section} */ sec) => ({ ...sec })));
  const sceneById = (/** @type {string} */ id) => (scenes || s.scenes || []).findIndex((/** @type {Scene} */ sc) => sc && sc.id === id);
  const rewritePat = (/** @type {Pattern} */ p, /** @type {string} */ v) => {
    if (checkOnly) return p;
    const next = { ...p, notes: M.vowelNotes(p.notes || [], v) };
    delete next.wordsLeft;
    if (Array.isArray(p.subs) && p.subs.length) {
      next.subs = p.subs.map((/** @type {Sub} */ u) => ({ ...u, vars: (u.vars || []).map(vr => ({ ...vr, notes: M.vowelNotes(vr.notes || [], v) })) }));
    }
    return next;
  };
  const effectiveFor = (/** @type {number} */ t, /** @type {number} */ k) => {
    const tr = s.tracks[t];
    if (!tr || tr.mode === 3 || tr.mode === 4) return 'WORDS';
    const own = M.vowelAt(s, t, k);
    if (own !== 'WORDS') return own;
    const lead = tr.voiceOf;
    if (lead != null && lead >= 0 && s.tracks[lead]?.manyVoices?.how !== 'HUM') return M.vowelAt(s, lead, k);
    return 'WORDS';
  };
  s.tracks.forEach((/** @type {Track} */ tr, /** @type {number} */ t) => {
    if (!tr || tr.mode === 3 || tr.mode === 4) return;
    const lead = tr.voiceOf;
    const leadTr = lead != null && lead >= 0 ? s.tracks[lead] : undefined;
    const trackDef = tr.vowel && tr.vowel !== 'WORDS' ? tr.vowel
      : (leadTr && leadTr.manyVoices?.how !== 'HUM' ? (leadTr.vowel || 'WORDS') : 'WORDS');
    const secVowels = sections.map((/** @type {Section} */ _, /** @type {number} */ k) => effectiveFor(t, k));
    const hasAny = trackDef !== 'WORDS' || secVowels.some((/** @type {string} */ v) => v !== 'WORDS');
    if (!hasAny) return;
    const nextTr = { ...tr, patterns: (tr.patterns || []).slice() };
    delete nextTr.vowel;
    if (trackDef !== 'WORDS') {
      nextTr.lyric = '/' + M.VOWEL_PH[trackDef] + '/';
      nextTr.word = 0;
    }
    if (tr.wordsFrom != null && tr.wordsFrom >= 0 && (tr.vowel && tr.vowel !== 'WORDS' || sections.some((/** @type {Section} */ x) => x?.vowel?.[t] && x.vowel[t] !== 'WORDS'))) {
      nextTr.wordsFrom = -1;
    }
    // Map each pattern index to the distinct vowel modes used by sections playing it.
    /** @type {Map<number, Set<string>>} */ const uses = new Map();
    (outSections || sections).forEach((/** @type {Section} */ sec, /** @type {number} */ k) => {
      const sc = (scenes || s.scenes || [])[sceneById(sec.scene)];
      const p = sc?.pats?.[t] ?? -1;
      if (p < 0 || !nextTr.patterns[p]) return;
      let set = uses.get(p);
      if (!set) { set = new Set(); uses.set(p, set); }
      const sv = secVowels[k];
      if (sv) set.add(sv);
    });
    /** @type {Map<string, number>} */ const clonedPat = new Map();
    nextTr.patterns.forEach((/** @type {Pattern} */ p, /** @type {number} */ pi) => {
      const set = uses.get(pi);
      if (!set) {
        if (trackDef !== 'WORDS') nextTr.patterns[pi] = rewritePat(p, trackDef);
        return;
      }
      if (set.size === 1) {
        const only = [...set][0];
        if (only && only !== 'WORDS') nextTr.patterns[pi] = rewritePat(p, only);
        return;
      }
      // Shared pattern with mixed vowel modes across sections: keep original for WORDS (or trackDef), clone for others.
      const keep = set.has('WORDS') ? 'WORDS' : set.has(trackDef) ? trackDef : [...set][0];
      if (keep && keep !== 'WORDS') nextTr.patterns[pi] = rewritePat(p, keep);
      for (const v of set) {
        if (v === keep) continue;
        if (nextTr.patterns.length >= 64) throw new Error('Sing needs another pattern on this track. It already has 64.');
        const ni = nextTr.patterns.length;
        nextTr.patterns.push(v === 'WORDS' ? p : rewritePat(p, v));
        clonedPat.set(pi + ':' + v, ni);
      }
    });
    if (clonedPat.size) {
      const scList = needScenes(), secList = needSections();
      // Track which sections need a scene clone when a scene is shared by sections with different vowels.
      /** @type {Map<string, string>} */ const sceneFor = new Map();
      secList.forEach((/** @type {Section} */ sec, /** @type {number} */ k) => {
        const v = secVowels[k], si = scList.findIndex((/** @type {Scene} */ x) => x && x.id === sec.scene);
        const scAt = si >= 0 ? scList[si] : undefined;
        if (!scAt) return;
        const pi = scAt.pats?.[t] ?? -1;
        const target = clonedPat.get(pi + ':' + v);
        if (target == null) return;
        const sharedScene = secList.some((/** @type {Section} */ other, /** @type {number} */ ok) => ok !== k && other.scene === sec.scene && secVowels[ok] !== v);
        if (!sharedScene) { scAt.pats[t] = target; return; }
        const key = sec.scene + ':' + t + ':' + v;
        let id = sceneFor.get(key);
        if (!id) {
          if (scList.length >= 64) throw new Error('Sing needs another scene. The song already has 64.');
          let serial = scList.length;
          do { id = 'sing' + serial++; } while (sceneById(id) >= 0);
          const copy = { ...scAt, id, pats: scAt.pats.slice() };
          copy.pats[t] = target;
          scList.push(copy);
          sceneFor.set(key, id);
        }
        if (id) sec.scene = id;
      });
    }
    needTracks()[t] = nextTr;
  });
  if (!tracks) return song;
  const cleanSections = (outSections || sections).map((/** @type {Section} */ sec) => {
    if (!sec?.vowel) return sec;
    const { vowel, ...rest } = sec; void vowel;
    return rest;
  });
  return { ...song, tracks, ...(scenes ? { scenes } : {}), sections: cleanSections };
};
M.newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
// Song defaults (sections 1 and 11 of docs/STELLATE88.md); the screen's NEW SONG starts from M.initSong(): version 5, a scene
// of every track's first pattern placed once for four bars, a chord sequence of the key's tonic under it
M.SONG_DEFAULTS = () => ({ v: 5, progs: [], sections: [], perform: { smooth: 'STEP', stutter: 0, stutterLen: 2 }, tables: [], seed: 1,
  mix: M.MIX_DEFAULTS(), remix: M.REMIX_DEFAULTS() });
M.initSong = (n = 8) => Object.assign(M.SONG_DEFAULTS(), { buses: [], name: 'NEW SONG', id: M.newId(), bpm: 120, swing: 50, swingDiv: 16, key: 0, scale: 'MINOR', master: 85,
  tracks: Array.from({ length: n }, (_, i) => M.newTrack(i)),
  scenes: [{ id: 's1', name: 'A', color: 'GREEN', pats: Array(n).fill(0), prog: 'p1' }], sections: [{ scene: 's1', bars: 4 }],
  progs: [{ id: 'p1', name: 'CHORDS', chords: [{ deg: 'i', q: 'MIN', beats: 16 }], home: { deg: 'i', q: 'MIN', beats: 16 } }],
  limits: {} }); // (limits: none, everything free: os/app/limits.js)
M.retiredWave = wave => typeof wave === 'number' && wave >= 8 && wave <= 10;
M.SONG_MIN_VERSION = 5;
M.SONG_VERSION = 5;
M.earlySong = 'This song was made by an early version of Stellate 88.';
M.songVersionError = v => {
  if (v === undefined) return M.earlySong;
  if (typeof v !== 'number' || !Number.isInteger(v)) return 'Song version must be an integer.';
  if (v < M.SONG_VERSION) return M.earlySong;
  if (v > M.SONG_VERSION) return 'Song format version ' + v + ' is newer than supported version ' + M.SONG_VERSION;
  return '';
};
M.songInputError = (s, supplied) => {
  const maxT = M.MAX_TRACKS;
  /** @param {unknown} value @returns {unknown[]} */
  const list = value => Array.isArray(value) ? value : [];
  /** @param {unknown} item */
  const badNotes = item => isObj(item) && 'notes' in item && !Array.isArray(item.notes);
  if (!isObj(s)) return 'Song must be an object';
  const version = M.songVersionError(s.v);
  if (version) return version;
  if (typeof s.bpm === 'number' && !(s.bpm >= M.BPM_MIN && s.bpm <= M.BPM_MAX))
    return 'bpm: expected ' + M.BPM_MIN + ' to ' + M.BPM_MAX;
  if (s.swing !== undefined && (typeof s.swing !== 'number' || !(s.swing >= 50 && s.swing <= 75)))
    return 'swing: expected 50 to 75';
  if (s.master != null && (typeof s.master !== 'number' || !(s.master >= 0 && s.master <= 100)))
    return 'master: expected 0 to 100';
  const tracks = s.tracks;
  if (!Array.isArray(tracks)) return 'Song must have a tracks list';
  if (!tracks.length) return 'Song must have at least one track';
  if (tracks.length > maxT) return 'The song holds ' + maxT + ' tracks at most';
  const labs = s.labs;
  if (isObj(labs) && 'fourth' in labs) return 'Unknown instrument host fourth';
  const master = labIssue(s.mix);
  if (master) return master;
  for (const strip of [...list(s.buses), ...list(s.loss)]) {
    const issue = M.soundIssue(strip, supplied);
    if (issue) return issue;
  }
  let room = false;
  for (const tr of tracks) {
    if (!isObj(tr)) return 'Each track must be an object';
    if (tr.pan !== undefined && (typeof tr.pan !== 'number' || !(tr.pan >= -100 && tr.pan <= 100))) return 'pan: expected -100 to 100';
    if (tr.level !== undefined && (typeof tr.level !== 'number' || !(tr.level >= 0 && tr.level <= 100))) return 'level: expected 0 to 100';
    if (tr.width !== undefined && (typeof tr.width !== 'number' || !(tr.width >= 0 && tr.width <= 200))) return 'width: expected 0 to 200';
    const issue = M.soundIssue(tr, supplied);
    if (issue) return issue;
    for (const p of list(tr.patterns)) if (isObj(p)) {
      if (badNotes(p)) return 'Pattern notes must be a list';
      if ('subs' in p && !Array.isArray(p.subs)) return 'Pattern subs must be a list';
      for (const sub of list(p.subs)) if (isObj(sub) && list(sub.vars).some(badNotes)) return 'SUB notes must be a list';
    }
    const host = tr.host;
    if (!isObj(host)) continue;
    const hostId = host.id;
    // Before the host registry loads, use the same built-ins as Studio.
    if (typeof hostId !== 'string' || !(M.hosts?.known(hostId) ??
        'rack drums drone builder s85 acid pulse drum-and-bass dub-cartridge perform-desk synth-drop-lab tonnetz-lattice harmony-lab chords melody tabletop stand'.split(' ').includes(hostId))) return 'Unknown instrument host ' + String(hostId);
    if (hostId !== 'tabletop') continue;
    if (room) return 'A song has only one Room';
    const st = host.state, things = isObj(st) ? st.things : null;
    if (Array.isArray(things) && things.length > 64) return 'The Room holds 64 things at most';
    room = true;
  }
  return '';
};
// Place inserts and connect adjacent cells where the file omits a grid.
M.fillInsertGrids = song => {
  const problem = M.songInputError(song);
  if (problem) throw new Error(problem);
  const place = (/** @type {{ inserts?: Insert[]; joins?: LabJoin[] } | null | undefined} */ strip) => {
    if (strip?.inserts?.length) Object.assign(strip,M.gridOf(strip));
  };
  for (const track of song.tracks || []) {
    track.inserts ??= [];
    place(track);
    for (const sound of [track,...(track.sounds||[])])
      for (const pad of sound.kit||[]) place(pad?.strip);
  }
  for (const bus of song.buses||[]) place(bus);
  place(song.mix);
  return song;
};

/** Construct the starter song with the same scene, bus and pattern schema as the library.
 * @returns {any} */
function demo() {
  /** @type {(name: string, o?: Init) => Operator} */
  const smp = (name, o) => M.op(Object.assign({ type: 'SAMPLE', sample: name, keytrack: 0, rrMode: 1, env: env(0, 3000, 100, 150) }, o));
  /** @type {(o?: Init) => Operator} */
  const osc = (o) => M.op(Object.assign({ type: 'OSC' }, o));
  const drumKit = [
    M.patch({ name: 'KICK', note: 36, ops: [smp('KICK'), osc({ wave: 0, fixed: 1, hz: 48, keytrack: 0, level: 75, env: env(0, 220, 0, 90) })], mod: [route({ src: 1, dst: 1, amt: 35 })], menv: env(0, 50, 0, 50), filter: 0 }),
    M.patch({ name: 'SNARE', note: 38, ops: [smp('SNARE'), osc({ wave: 6, fixed: 1, hz: 3000, keytrack: 0, level: 30, env: env(0, 160, 0, 120) })], filter: 0 }),
    M.patch({ name: 'HAT', note: 42, choke: 1, ops: [smp('HAT CLOSED', { level: 85 })], filter: 0 }),
    M.patch({ name: 'OPEN HAT', note: 46, choke: 1, ops: [smp('HAT OPEN', { level: 75 })], filter: 0 }),
    M.patch({ name: 'CLAP', note: 39, ops: [smp('CLAP', { rrMode: 3 })], filter: 0 }),
    M.patch({ name: 'FRAME', note: 41, ops: [smp('FRAME DRUM')], filter: 0 }),
    M.patch({ name: 'METAL', algo: 2, note: 60, ops: [osc({ wave: 3, fixed: 1, hz: 540, keytrack: 0, level: 80, env: env(0, 300, 0, 200) }), osc({ wave: 3, fixed: 1, hz: 800, keytrack: 0, level: 60, env: env(0, 260, 0, 200) })], filter: 3, cut: 92, res: 40 }),
    M.patch({ name: 'GONG', note: 43, ops: [smp('GONG', { level: 70, rrMode: 3 })], filter: 1, cut: 90, res: 20 }),
  ];
  const percKit = ['CONGA', 'BONGO', 'SHAKER', 'AGOGO', 'LOG DRUM', 'CLAVES', 'TAMBOURINE', 'GUIRO'].map((n, i) =>
    M.patch({ name: n, note: 60, ops: [smp(n, { rrMode: n === 'CONGA' ? 1 : 3, pan: [-40, 30, 50, -20, 10, -55, 45, -30][i] })], filter: 0, level: 85 }));
  const T = [
    M.newTrack(0, { name: 'DRUMS', mode: 3, kit: drumKit, level: 100, sends: [12, 0, 0], groove: 0 }),
    M.newTrack(1, { name: 'BASS', mode: 1, patch: M.patch({ name: 'FM BASS', algo: 2, glide: 40, glideMode: 1, ops: [
      osc({ wave: 0, ratio: 3, level: 62, env: env(0, 260, 20, 120) }), osc({ wave: 0, ratio: 3, level: 95, env: env(1, 600, 70, 90) }),
      osc({ wave: 2, ratio: 1, level: 40, unison: 2, detune: 10, env: env(1, 500, 60, 90) })],
      filter: 2, cut: 64, res: 30, drive: 40, fenv: 30, menv: env(0, 220, 0, 150) }), level: 92 }),
    M.newTrack(2, { name: 'KEYS', mode: 0, patch: M.patch({ name: 'EP 86', algo: 2, ops: [
      osc({ wave: 0, ratio: 13, level: 30, env: env(0, 500, 0, 300), vel: 90 }), osc({ wave: 0, ratio: 3, level: 90, pan: -25, env: env(1, 1800, 30, 500) }),
      osc({ wave: 0, ratio: 3, level: 45, env: env(0, 900, 0, 400), vel: 80 }), osc({ wave: 0, ratio: 3, fine: 6, level: 85, pan: 25, env: env(1, 1800, 30, 500) })],
      filter: 1, cut: 105, res: 8, lfo: [lfo({ shape: 0, rate: 55 }), lfo({ shape: 7, rate: 20 })], mod: [route({ src: 2, dst: 11, amt: 25 })], width: 50 }), level: 78, pan: -10, sends: [35, 0, 20] }),
    M.newTrack(3, { name: 'PAD', mode: 0, patch: M.patch({ name: 'GLASS PAD', algo: 7, ops: [
      M.op({ type: 'TABLE', table: 'SAW', pos: 30, unison: 4, detune: 18, level: 70, env: env(900, 2000, 85, 1800) }),
      smp('WINE GLASS', { keytrack: 1, rrMode: 0, level: 45, env: env(1200, 2000, 90, 2000) }),
      osc({ wave: 2, ratio: 1, unison: 3, detune: 25, level: 35, env: env(1500, 2000, 80, 2000) })],
      filter: 1, cut: 80, res: 20, lfo: [lfo({ shape: 1, rate: 22 }), lfo({ shape: 7, rate: 15 })], mod: [route({ src: 1, dst: 5, amt: 45 }), route({ src: 2, dst: 5, amt: 30 }), route({ src: 3, dst: 2, amt: 15 })],
      menv: env(1500, 4000, 30, 2000), width: 90 }), level: 70, sends: [55, 0, 30] }),
    M.newTrack(4, { name: 'PERC', mode: 3, kit: percKit, level: 80, sends: [25, 15, 0], human: 25, groove: -10 }),
    M.newTrack(5, { name: 'LEAD', mode: 1, patch: M.patch({ name: 'BEND LEAD', algo: 5, glide: 60, ops: [
      osc({ wave: 0, ratio: 9, level: 45, env: env(0, 700, 30, 300) }), osc({ wave: 2, ratio: 3, level: 63, unison: 2, detune: 8, bend: 30, env: env(5, 900, 75, 300) }),
      osc({ wave: 3, ratio: 5, pw: 30, level: 40, env: env(5, 900, 70, 300) })],
      filter: 2, cut: 88, res: 35, drive: 30, lfo: [lfo({ shape: 0, rate: 62, delay: 400 }), lfo()], mod: [route({ src: 2, dst: 1, amt: 8 }), route({ src: 1, dst: 2, amt: 30 })], menv: env(0, 500, 20, 300) }), level: 70, pan: 15, sends: [20, 35, 0] }),
    M.newTrack(6, { name: 'SINGER', mode: 0, patch: M.patch({ name: 'Contralto, sung', ops: [M.op({ type: 'VOICE', ...M.singerRest(2), phraseAs: 3, env: env(1, 0, 100, 50) })], filter: 0, width: 70, speech: { rate: 100, size: 100, vib: 0, glide: 0 } }),
      lyric: 'listen to the rhythm of the river in the night', level: 82, sends: [45, 0, 25] }),
    M.newTrack(7, { name: 'TEXTURE', mode: 0, patch: M.patch({ name: 'KALIMBA ECHO', ops: [smp('KALIMBA', { keytrack: 1, rrMode: 0, env: env(0, 3000, 100, 600) }), M.op({ type: 'TABLE', table: 'SAW', pos: 10, level: 30, env: env(0, 800, 0, 400) })], filter: 0, panMode: 1, width: 60 }),
      level: 70, sends: [20, 50, 0] }),
  ];
  const D = 50; // D3, in D dorian
  const P = M.pattern;
  T[0].patterns = [P('BEAT', 16, [[0, 0], [6, 0, 1, 80, 70], [8, 0], [4, 1], [12, 1], [12, 4, 1, 70], ...[0, 2, 4, 6, 8, 10, 12].map(s => [s, 2, 1, s % 4 ? 70 : 100]), [14, 3, 2, 85], [15, 2, 1, 60, 100, 0, 2], [11, 5, 1, 70, 50], [7, 6, 1, 80, 100, 2]]),
    P('FILL', 16, [[0, 0], [4, 1], [8, 0], [10, 5], [11, 5, 1, 80], [12, 1, 1, 90, 100, 0, 3], [13, 1, 1, 70], [14, 1, 1, 85, 100, 0, 2], [15, 1], [0, 7, 4, 90]]),
    P('SPARSE', 16, [[0, 0], [10, 0, 1, 80], [8, 1, 1, 70], [0, 7, 16, 70], ...[2, 6, 10, 14].map(s => [s, 2, 1, 60])])];
  T[4].patterns = [P('GROOVE', 32, [[0, 0], [3, 0, 1, 70], [6, 1], [10, 0], [12, 1, 1, 80], [16, 0], [19, 1], [22, 0, 1, 70], [26, 1], [28, 0], [30, 1, 1, 60],
    ...Array.from({ length: 16 }, (_, k) => [k * 2, 2, 1, k % 2 ? 55 : 85, 90]), [4, 3], [14, 3, 1, 70], [20, 3], [8, 4], [24, 4, 1, 80], [12, 5, 1, 90, 70], [28, 7, 2, 70, 50]]),
    P('SEVEN', 7, [[0, 0], [2, 1, 1, 80], [3, 0, 1, 60], [5, 1], [6, 5, 1, 70]])];
  T[1].patterns = [P('RIFF', 32, [[0, D - 12, 3], [3, D - 12, 1, 80], [4, D, 2], [7, D - 2, 1], [8, D - 12, 4], [12, D - 5, 2], [14, D - 2, 2], [16, D - 12, 3], [19, D - 12, 1, 70], [20, D + 3, 2], [22, D, 2], [24, D - 7, 4], [28, D - 9, 2], [30, D - 7, 2]],
    [{ dst: 'CUTOFF', play: 'LOOP', on: 1, vals: Array.from({ length: 32 }, (_, k) => 40 + Math.round(40 * Math.sin(k / 32 * Math.PI))) }])];
  /** @type {(s: number, notes: number[], l: number, v?: number) => number[][]} */
  const ch = (s, notes, l, v) => notes.map(n => [s, n, l, v || 85]);
  T[2].patterns = [P('CHORDS', 64, [...ch(0, [62, 65, 69, 72], 14), ...ch(16, [58, 62, 65, 69], 14), ...ch(32, [60, 64, 67, 71], 14), ...ch(48, [57, 60, 64, 67], 12), ...ch(60, [57, 61, 64, 67], 4, 70)])];
  T[3].patterns = [P('SWELL', 64, [[0, 50, 32, 80], [0, 57, 32, 70], [0, 62, 32, 70], [32, 48, 32, 80], [32, 55, 32, 70], [32, 64, 32, 70]])];
  T[5].patterns = [P('HOOK', 32, [[0, 74, 3], [3, 72, 1], [4, 69, 4], [10, 67, 2], [12, 69, 4], [16, 74, 2], [18, 76, 2], [20, 77, 6], [28, 76, 2], [30, 74, 2]])];
  T[6].patterns = [P('SING', 64, [[0, 62, 3], [4, 62, 2], [6, 65, 2], [8, 69, 6], [16, 67, 3], [20, 65, 3], [24, 64, 6], [32, 62, 3], [36, 60, 2], [38, 62, 6], [48, 57, 3], [52, 60, 8]])];
  T[7].patterns = [P('DRIP', 32, [[0, 74, 2, 80], [3, 81, 2, 60, 70], [6, 77, 2, 70], [11, 72, 2, 60, 60], [16, 69, 2, 80], [21, 76, 2, 60], [26, 74, 4, 70, 80]])];
  const scenes = [
    { name: 'INTRO', pats: [2, -1, -1, 0, 0, -1, -1, 0] },
    { name: 'GROOVE', pats: [0, 0, -1, 0, 0, -1, -1, 0] },
    { name: 'SONG', pats: [0, 0, 0, 0, 0, -1, 0, -1] },
    { name: 'PEAK', pats: [0, 0, 0, 0, 1, 0, 0, 0] },
    { name: 'INTRO 2', pats: [-1, -1, -1, -1, 0, -1, -1, 0] },
    { name: 'FILL', pats: [0, -1, -1, -1, 0, -1, -1, 0] },
    { name: 'FILL 2', pats: [0, -1, -1, -1, 0, -1, -1, 0] },
    { name: 'FILL 3', pats: [0, 0, -1, 0, 0, -1, -1, -1] },
    { name: 'FILL 4', pats: [0, 0, -1, 0, 0, -1, -1, -1] },
    { name: 'FILL 5', pats: [0, 0, -1, 0, 0, -1, -1, -1] },
    { name: 'FILL 6', pats: [0, 0, -1, 0, 0, -1, -1, -1] },
    { name: 'FILL 7', pats: [0, 0, 0, 0, 0, -1, 0, -1] },
    { name: 'FILL 8', pats: [0, 0, 0, 0, 0, -1, 0, -1] },
    { name: 'FILL 9', pats: [0, 0, 0, 0, 0, -1, 0, -1] },
    { name: 'FILL 10', pats: [0, 0, 0, 0, 0, -1, 0, -1] },
    { name: 'FILL 11', pats: [0, 0, 0, 0, 0, 0, 0, -1] },
    { name: 'FILL 12', pats: [0, 0, 0, 0, 0, 0, 0, -1] },
    { name: 'FILL 13', pats: [0, 0, 0, 0, 0, 0, 0, -1] },
    { name: 'OUTRO', pats: [1, 0, 0, 0, 0, 0, 0, -1] }
  ].map((scene, i) => ({
    ...scene, id: 's' + (i + 1), color: 't' + (i % 8), prog: 'p' + Math.max(1, i - 3),
  }));
  // The first four scenes are for live play. The arrangement starts with a
  // two-bar introduction and changes scene every bar from there.
  const sections = scenes.slice(4).map((scene, i) => ({ scene: scene.id, bars: i ? 1 : 2 }));
  const progression = ['i', 'VII', 'VI', 'v'].map(deg => ({
    deg, q: deg === deg.toLowerCase() ? 'MIN' : 'MAJ', inv: 0, beats: 16,
  }));
  // Entering any scene must pick up the chord at that bar of the cycle.
  const progs = sections.map((_, i) => {
    const bar = i ? i + 1 : 0, index = Math.floor(bar / 4), offset = (bar % 4) * 4;
    const chords = [...progression.slice(index), ...progression.slice(0, index)].map(c => ({ ...c }));
    if (offset) {
      chords.push({ ...chords[0], beats: offset });
      chords[0].beats -= offset;
    }
    return { id: 'p' + (i + 1), name: i ? 'CHORDS @' + (bar + 1) : 'CHORDS', chords };
  });
  const buses = [
    { name: 'Delaylab', color: 'TEAL', level: 70 },
    { name: 'Modlab', color: 'SKY', level: 60 },
    { name: 'Verblab', color: 'PURPLE', level: 80 },
  ].map(bus => ({ ...bus, inserts: [M.insert({ type: bus.name.toUpperCase(), mix: 100 })] }));
  T.forEach(t => { if (t.sends) t.sends = [t.sends[1], t.sends[2], t.sends[0]]; });
  return {
    ...M.SONG_DEFAULTS(), id: M.newId(), name: 'RIVER', bpm: 104, swing: 56, swingDiv: 16, key: 2, scale: 'DORIAN',
    tracks: T, scenes, sections, curScene: 4, progs, buses, master: 85, prog: { text: 'i VII VI v', bars: 4 },
  };
}
M.newSong = () => { M.song = demo(); M.fillInsertGrids(M.song); return M.song; };
M.songJSON = () => M.refusedSong ?? JSON.stringify(M.song);
M.refuseSong = original => {
  M.refusedSong = typeof original === 'string' ? original : JSON.stringify(original);
  let song = original;
  if (typeof song === 'string') {
    try { song = JSON.parse(song); } catch { /* keep the unreadable original */ }
  }
  const early = isObj(song) && Array.isArray(song.tracks) && M.songVersionError(song.v) === M.earlySong;
  window.S88Host?.say(early ? M.earlySong : window.S88L10n.t('files-open-refused'));
};
M.acceptSong = () => {
  if (M.refusedSong === undefined) return;
  delete M.refusedSong;
  M.commit?.();
};
// a song in (JSON text or an object): M.fillInsertGrids, then filled with defaults
// Apply file defaults at every sound boundary, including saved rack units.
M.normalizeTrack = tr => {
  /** @template {SoundSlot} T @param {T} q @returns {T} */
  function sound(q) {
    const out = { ...q };
    if (q.patch) out.patch = M.patch(q.patch);
    if (Array.isArray(q.kit)) out.kit = q.kit.map(M.patch);
    if (Array.isArray(q.sounds)) out.sounds = q.sounds.map(sound);
    if (Array.isArray(q.layers)) out.layers = q.layers.map(sound);
    if (q.units && isObj(q.units))
      out.units = Object.fromEntries(Object.entries(q.units).map(([id,u]) => [id,sound(u)]));
    return out;
  }
  return sound(tr);
};
M.loadSong = json => {
  let next;
  if (M.readSong) {
    try { next = M.readSong(json); }
    catch (e) { window.S88Host?.say(e instanceof Error ? e.message : String(e)); return false; }
  } else {
    // During early host startup the document scripts are still loading.
    // ready.js reads this provisional song through the schema before use.
    try { next = typeof json === 'string' ? JSON.parse(json) : structuredClone(json); }
    catch { window.S88Host?.say(window.S88L10n.t('files-read-failed')); return false; }
    const problem = M.songInputError(next);
    if (problem) { window.S88Host?.say(problem); return false; }
    M.fillInsertGrids(next);
    next.tracks = next.tracks.map(M.normalizeTrack);
    if (!next.tables) next.tables = [];
  }
  M.song = next;
  return true;
};

// ======================================================================= LFO shapes (pure; the engine uses them too)
/** the middle of a turn moved early or late: P as the shape is asked for it, 0..1 (Synth.cpp lfoValue) @param {number} p @param {number} skew */
const skewed = (p, skew) => { const c = 0.5 + skew / 200 * 0.98; return p < c ? p / c * 0.5 : 0.5 + (p - c) / (1 - c) * 0.5; };
/** how far a line that bends has gone at X, as an MSEG's leg (Mseg.h) @param {number} x @param {number} bend */
const bent = (x, bend) => { const k = bend / 100 * 6; return Math.abs(bend) < 0.1 ? x : (1 - Math.exp(-k * x)) / (1 - Math.exp(-k)); };
// DRAWN's points at P, 0..1 of the turn, -1..1: the line into the first comes round from the last
M.lfoPoints = (pts, p) => {
  const x = p * 1000, n = pts.length;
  let i = 0;
  while (i < n && pts[i][0] <= x) ++i;
  const a = pts[i > 0 ? i - 1 : n - 1], b = pts[i < n ? i : 0], x0 = a[0] - (i > 0 ? 0 : 1000), x1 = b[0] + (i < n ? 0 : 1000);
  return (a[1] + (b[1] - a[1]) * (x1 > x0 ? bent((x - x0) / (x1 - x0), b[2] || 0) : 1)) / 100;
};
/** whether GLIDE rounds the shape as a whole (else it is how far each step glides) @param {Partial<Lfo>} L */
const rounded = L => (L.glide || 0) > 0 && L.shape !== 12 && !(L.shape === 11 && !L.pts?.length);
/** @param {LfoShape} L @param {number} rateAdd @param {LfoState} v @param {number} k @param {number} dt @param {number} bpm @returns {number} */
function lfoValue(L, rateAdd, v, k, dt, bpm) {
  const div = L.div != null ? L.div : M.lfoDivOfSync(/** @type {number} */ (L.sync)), hz = div ? bpm / 60 / LFO_DIV_BEATS[div] : 0.02 * 2 ** (clamp(L.rate + rateAdd, L.rate < 0 ? M.LFO_RATE_LOW : 0, 127) / 127 * 12), off = (L.phase || 0) / 360;
  const prev = (v.lfoPh[k] + off) % 1; v.lfoPh[k] = (v.lfoPh[k] + hz * dt) % 1; let p = (v.lfoPh[k] + off) % 1;
  if (p < prev) { v.lfoHold[k + 2] = v.lfoHold[k]; v.lfoHold[k] = Math.random() * 2 - 1; }
  if (L.skew) p = skewed(p, L.skew);
  let y;
  switch (L.shape) {
    case 0: y = Math.sin(2 * Math.PI * p); break;
    case 1: y = p < 0.5 ? 4 * p - 1 : 3 - 4 * p; break;
    case 2: y = 2 * p - 1; break;
    case 3: y = 1 - 2 * p; break;
    case 4: y = p < 0.5 ? 1 : -1; break;
    case 5: y = p < 51 / 256 ? 1 : -1; break; // (51 of 256: the edge on a frame's sample, as Synth.cpp)
    case 6: y = v.lfoHold[k]; break;
    case 7: { const a = v.lfoHold[k + 2], b = v.lfoHold[k], s = p * p * (3 - 2 * p); y = a + (b - a) * s; break; }
    case 8: y = [-1, 0.33, -0.33, 1, 0, -0.66, 0.66, -0.2][Math.floor(p * 8)]; break;
    case 9: y = Math.abs(Math.sin(Math.PI * p)) * 2 - 1; break;
    case 10: y = (Math.exp(p * 4) - 1) / (Math.exp(4) - 1) * 2 - 1; break;
    case 11: { const st = L.steps || [], n = st.length;
      if (L.pts?.length) { y = M.lfoPoints(L.pts, p); break; }
      if (!n) { y = M.tables[16][Math.floor(p * 256)]; break; }
      const x = p * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, g = (L.glide || 0) / 100, cur = st[i] / 100, prev = st[(i + n - 1) % n] / 100;
      y = g > 0 && f < g ? prev + (cur - prev) * (f / g) : cur; break; }
    case 12: { const g = (L.glide || 0) / 100, a = v.lfoHold[k + 2], b = v.lfoHold[k]; y = g > 0 && p < g ? a + (b - a) * (p / g) : b; break; }
    case 13: y = M.cubeAt(L.table || 'LFO SHAPES', L.pos || 0, L.posY || 0, p, L.posZ || 0); break; // CUBE: its set's frames, where it stands
  }
  // (a shape past 12 leaves y undefined, and the value NaN, as it always has)
  if (L.uni) y = (/** @type {number} */ (y) + 1) / 2;
  return /** @type {number} */ (y) * (L.delay ? clamp((v.lfoT * 1000 - (L.wait || 0)) / L.delay, 0, 1) : 1);
}
M.lfoShapeAt = (shape, p, L) => { const v = { lfoPh: [0], lfoHold: [0.6, 0, -0.4, 0], lfoT: 1 }; v.lfoPh[0] = p - 1e-9; return lfoValue(Object.assign({ rate: 0 }, L || {}, { shape, div: 0, delay: 0, uni: 0, wait: 0 }), 0, v, 0, 1e-9, 120); };
// an LFO's picture over `cycles` cycles, pts + 1 points: its shape, and for the random ones a stepped random line from a fixed
// seed (the same picture every time: what the shape does, not the dice a voice throws)
M.lfoPicture = (L, cycles, pts) => {
  const out = [], shape = L.shape | 0, rand = shape === 6 || shape === 7 || shape === 12, n = Math.ceil(cycles);
  let seed = 0x2545F491;
  const nx = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
  const lv = Array.from({ length: n + 2 }, nx);
  // Resolve a song cube once per picture, before sampling its shape.
  if (shape === 13 && L.table && M.song) {
    const set = M.songCube?.(L.table);
    if (set) L = { ...L, table: /** @type {any} */ (set) };
  }
  for (let i = 0; i <= pts; ++i) {
    const t = i / pts * cycles, c = Math.min(Math.floor(t), n - 1), p = t - c;
    if (!rand) { out.push(M.lfoShapeAt(shape, p % 1 || 0.0001, L)); continue; }
    const a = lv[c], b = lv[c + 1], g = (L.glide || 0) / 100;
    if (L.phase) { const at = (p + L.phase / 360) % 1, over = p + L.phase / 360 >= 1 ? 1 : 0, from = lv[c + over], to = lv[(c + over + 1) % lv.length], s = L.skew ? skewed(at, L.skew) : at;
      out.push(shape === 6 ? to : shape === 7 ? from + (to - from) * s * s * (3 - 2 * s) : g > 0 && s < g ? from + (to - from) * s / g : to); continue; }
    out.push(shape === 6 ? b : shape === 7 ? a + (b - a) * p * p * (3 - 2 * p) : g > 0 && p < g ? a + (b - a) * p / g : b);
  }
  if (!rounded(L)) return out;
  // (rounded: the lag as the engine's, gone round once already, so what is seen is how it goes on)
  const tau = 0.35 * (/** @type {number} */ (L.glide) / 100) ** 2, a = 1 - Math.exp(-cycles / pts / tau), turn = Math.max(1, Math.round(pts / cycles));
  let y = out[0];
  if (!rand && !L.once) for (let r = 0; r < 4; ++r) for (let i = 0; i < turn; ++i) y += (out[Math.min(i, out.length - 1)] - y) * a;
  return out.map(v => y += (v - y) * a);
};
/** @type {(x: number) => number[]} */
const vowelArc = x => { // -1 (IY) .. +1 (UW) along the vowel arc
  const p = (clamp(x, -1, 1) + 1) / 2 * (VOWEL_ARC.length - 1), i = Math.floor(p), f = p - i, a = /** @type {{ f1: number, f2: number, f3: number }} */ (PH[VOWEL_ARC[i]]), b = /** @type {{ f1: number, f2: number, f3: number }} */ (PH[VOWEL_ARC[Math.min(i + 1, VOWEL_ARC.length - 1)]]);
  return [a.f1 + (b.f1 - a.f1) * f, a.f2 + (b.f2 - a.f2) * f, a.f3 + (b.f3 - a.f3) * f];
};
// a song's tempo curve as the engine has it (src/stellate88/Tempo.cpp; docs/STELLATE88.md, "The tempo curve"): null where
// the tempo is one and nobody breathes, else at(step) seconds from the song's start, step(seconds) back, bpm(step), and secs, the whole song
M.TEMPO_TO = ['HOLD', 'LINE', 'LATE', 'EARLY'];
// the breaths a score's players take together at its phrases' ends (ScorePlay::breaths and TempoMap::breathe): [[step, how
// many sixteenths late all are there]], in order. Closer than half a bar they are smaller, so time never turns back
M.breathsOf = (song, cells) => {
  const play = song.play, amount = play ? clamp(+(play.amount ?? 50), 0, 100) / 50 : 0, starts = /** @type {number[]} */ ([]);
  if (!play || !amount) return [];
  // (in the engine's single precision: two starts a hair apart are one there or two, and here the same)
  const f = Math.fround;
  (play.phrases || []).filter((_, i) => i % 2 === 0).map(x => f(+x || 0)).sort((a, b) => a - b).forEach(at => { if (!starts.length || at - starts[starts.length - 1] >= f(0.02)) starts.push(at); });
  const all = starts.map((at, i) => [at, f(f(amount) * f(i + 1 === starts.length ? 1.5 : i % 4 === 0 ? 0.55 : 0.34))]).slice(1).filter(b => b[0] > 0 && b[0] <= cells);
  return all.map(([at, late], i) => [at, late * Math.min(8, i ? at - all[i - 1][0] : 8, i + 1 < all.length ? all[i + 1][0] - at : 8) / 8]); // (Tempo.h, APART)
};
/** @param {Parameters<typeof M.tempoAt>[0]} song */
const tempoPoints = song => (song.tempo || []).map(p => ({ at: Math.round(clamp(+(p.bar || 0), 0, 9999) * 16), bpm: M.bpmIn(p.bpm), to: M.TEMPO_TO.indexOf(p.to || 'HOLD') })).sort((a, b) => a.at - b.at);
/** @param {Parameters<typeof M.tempoAt>[0]} song */
const tempoCells = song => (song.sections || []).reduce((a, x) => a + (x.bars || 4) * (x.repeat || 1), 0) * 16;
/** the tempo that is written at a cell (a sixteenth): the song's own, or its tempo line's there. A swell in each bar and the breaths of a
 *  player move about it, and are left out */
M.tempoAt = (song, cell = 0) => {
  // A pattern plays at the song's own tempo, off the line.
  if (cell == null || !song.tempo?.length) return M.bpmIn(song.bpm);
  const pts = tempoPoints(song), cells = tempoCells(song);
  if (cells) cell -= Math.floor(cell / cells) * cells;
  let k = -1; while (k + 1 < pts.length && pts[k + 1].at <= cell) ++k;
  const a = pts[k], b = pts[k + 1];
  if (!a) return M.bpmIn(song.bpm);
  if (!b || a.to < 1 || b.at <= a.at) return a.bpm;
  const x = (cell - a.at) / (b.at - a.at);
  return a.bpm + (b.bpm - a.bpm) * (a.to === 2 ? x * x : a.to === 3 ? 1 - (1 - x) * (1 - x) : x);
};
M.tempoMap = song => {
  const pts = tempoPoints(song);
  const swell = clamp(+(song.swell || 0), -50, 50) / 100, cells = tempoCells(song);
  const breaths = M.breathsOf(song, cells);
  if ((!pts.length && !swell && !breaths.length) || !cells) return null;
  if (!pts.length || pts[0].at > 0) pts.unshift({ at: 0, bpm: M.bpmIn(song.bpm), to: 0 });
  /** @type {(cell: number) => number} */
  const seg = cell => { let k = 0; while (k + 1 < pts.length && pts[k + 1].at <= cell) ++k; return k; };
  /** @type {(k: number, p: number) => number} */
  const line = (k, p) => { const a = pts[k], b = pts[k + 1]; if (!b || a.to < 1) return a.bpm; const x = (p - a.at) / (b.at - a.at); return a.bpm + (b.bpm - a.bpm) * (a.to === 2 ? x * x : a.to === 3 ? x * (2 - x) : x); };
  /** @type {(k: number, p: number) => number} */
  const len = (k, p) => 15 / line(k, p) * (1 - swell * Math.sin(2 * Math.PI * (p % 16) / 16));
  const GX = [0.046910077030668, 0.23076534494715845, 0.5, 0.7692346550528415, 0.953089922969332], GW = [0.11846344252809454, 0.23931433524968324, 0.28444444444444444, 0.23931433524968324, 0.11846344252809454];
  /** @type {(c: number, f: number) => number} */
  const within = (c, f) => { const k = seg(c); let t = 0; for (let i = 0; i < 5; ++i) t += GW[i] * len(k, c + GX[i] * f); return t * f; };
  const cum = [0]; for (let c = 0; c < cells; ++c) cum.push(cum[c] + within(c, 1));
  // the time and the place as they are without the breaths, past the end as well
  const ends = len(seg(cells - 1), cells - 1e-9);
  /** @type {(p: number) => number} */
  const plain = p => { const c = clamp(Math.floor(p), 0, cells - 1), f = p - c; return cum[c] + (f > 1 ? within(c, 1) + (f - 1) * ends : within(c, f)); };
  /** @type {(t: number) => number} */
  const unplain = t => {
    if (t > cum[cells]) return cells + (t - cum[cells]) / ends;
    let lo = 0, hi = cells; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= t) lo = m; else hi = m; }
    let f = (t - cum[lo]) / (cum[lo + 1] - cum[lo]); for (let i = 0; i < 4; ++i) f = clamp(f - (within(lo, f) - (t - cum[lo])) / len(seg(lo), lo + f), 0, 1);
    return lo + f;
  };
  /** how late a place is, and how fast that grows @type {(p: number) => number[]} */
  const late = p => {
    let out = 0, slope = 0, lo = 0, hi = breaths.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (breaths[m][0] <= p - 10) lo = m + 1; else hi = m; }
    for (; lo < breaths.length && breaths[lo][0] < p + 6; ++lo) { const [b, much] = breaths[lo], d = p - b, over = d <= 0 ? 6 : 10, u = 1 - Math.abs(d) / over; out += much * u * u; slope += much * 2 * u / (d <= 0 ? over : -over); }
    return [out, slope];
  };
  const first = late(0)[0], secs = plain(cells + late(cells)[0] - first);
  /** @type {(p: number) => number} */
  const at = p => { const n = Math.floor(p / cells), q = p - n * cells; return n * secs + plain(q + late(q)[0] - first); };
  return { secs, at,
    bpm: p => { const q = p - Math.floor(p / cells) * cells, [l, slope] = late(q), x = q + l - first; return 15 / (len(seg(Math.floor(x)), x) * (1 + slope)); },
    step: t => {
      const n = Math.floor(t / secs), want = unplain(clamp(t - n * secs, 0, secs));
      let lo = 0, hi = cells, q = Math.min(want, cells);
      for (let i = 0; i < 60 && breaths.length; ++i) {
        const [l, slope] = late(q), off = q + l - first - want;
        if (off > 0) hi = q; else lo = q;
        if (Math.abs(off) < 1e-11) break;
        q -= off / (1 + slope); if (q < lo || q > hi) q = (lo + hi) / 2;
      }
      return n * cells + q;
    } };
};
if (window.S88L10n) window.S88L10n.octave = M.octave;
// internals the sound engine shares
M._internal = { W_NOISE, W_METAL, W_TABLE, SYNC_BEATS, LFO_DIV_BEATS, DIV_STEPS, ECHO_BEATS, PH, synthSample, lfoValue, vowelArc, lfo, route };
if (typeof module === 'object' && module.exports) module.exports = M;
})();
