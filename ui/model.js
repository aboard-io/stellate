// STELLATE 88 model: the tables, patch and song constructors (song version 2), the mangle, insert and parameter
// tables, sample metadata, speech rules and other pure helpers, with no audio. Loaded first; ui/bridge.js adds the
// engine on top (the plugin's, or in a browser the same engine as WebAssembly through ui/web-backend.js).
// Defines window.S88.
(function () {
'use strict';
if (typeof module !== 'undefined' && module.exports) { const words = './lib/l10n/index.js'; require(words); }
if (typeof window === 'undefined') /** @type {any} */ (globalThis).window = globalThis; // (in node)
/** @type {S88Model} */
const M = window.S88 = window.S88 || /** @type {S88Model} */ ({});
/** @type {(v: number, a: number, b: number) => number} */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
M.clamp = clamp;
// the tempo of a song, a clip, a host, in beats a minute: as slow and as fast as it goes (the engine's: src/stellate88/Tempo.h)
M.BPM_MIN = 1; M.BPM_MAX = 1000;
M.bpmIn = b => clamp(+b || 120, M.BPM_MIN, M.BPM_MAX);
M.INSERT_CAPACITY = 100;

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
  BOOT.fail = (id, why, fix, o = {}) => { const l = line(id) || BOOT.begin(id, id.toUpperCase()); Object.assign(l, { state: 'fail', why: String(why || S88L10n.t('ui-model-it-did-not-load-why')), fix: fix || '', ms: BOOT.clock() - l.t }, o); BOOT.version++; return l; };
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
// (a version 3 song's MANGLE operator is no kind now: its chain is on the operator it acted on, M.opChainsV4)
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
M.DRUM_MODELS = ['BOOM KICK', 'CLUB KICK', 'BOOM SNARE', 'CLUB SNARE', 'TOM', 'CONGA', 'RIM', 'CLAP', 'CLOSED HAT', 'OPEN HAT', 'CYMBAL', 'COWBELL', 'CLAVES', 'MARACAS', 'CLUB TOM', 'CLUB RIM', 'CLUB CLAP', 'CLUB CLOSED', 'CLUB OPEN', 'CRASH', 'RIDE'];
M.WAVE_NAMES = { OSC: M.WAVES, PD: M.PD_SHAPES, PLUCK: M.PLUCK_EXCITE, DRUM: M.DRUM_MODELS };
M.HARMONY = ['UNISON', 'OCTAVES', 'FIFTHS', 'TRIAD', 'SPREAD'];
M.VOICE_TYPES = ['BASS', 'TENOR', 'ALTO', 'SOPRANO', 'ROBOT', 'WHISPER', 'CHILD', 'OLD MAN', 'OLD WOMAN', 'GIANT', 'CHIPMUNK', 'DIVA', 'MONK', 'GHOST CHOIR', 'BREATHER', 'GOBLINS', 'COCAINE', 'LUTEFISK', 'PRIMA SOW', 'POND TENOR',
  'SCREAMER', 'YELLER', 'SCATTER', 'CROONER', 'HOT LADY', 'ENCHANTRESS', 'PERSIAN CAT', 'BELTER', 'FALSETTO', 'SOUL SHOUTER', 'YODELER',
  'THROAT SINGER', 'DEATH GROWL', 'PUNK SNEER', 'CHANTEUSE', 'FLAMENCO', 'BLUES MOAN', 'LULLABY', 'AUTOTUNE']; // (the characters after WHISPER: roadmap 14.3)
// each factory voice's values, as src/stellate88/Model.cpp has them (the engine's "voices"; written by
// tests/s88voicedesign.cpp with S88_UPDATE_GOLDEN=1, and held to it): choosing a voice writes them into the operator's
// own "voice", where THE VOICE edits them
M.VOICES = [{"name":"BASS","len":19,"breath":0.03,"jitter":0.006,"shimmer":0.022,"vibDepth":1.5,"vibRate":0.84,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":40,"hi":64,"keep":0,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"TENOR","len":17.5,"breath":0.035,"jitter":0.0085,"shimmer":0.03,"vibDepth":1.62,"vibRate":0.885,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":48,"hi":72,"keep":0,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"ALTO","len":15.6,"breath":0.025,"jitter":0.0018,"shimmer":0.012,"vibDepth":1.82,"vibRate":0.865,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":53,"hi":77,"keep":0,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"SOPRANO","len":14.6,"breath":0.022,"jitter":0.0016,"shimmer":0.012,"vibDepth":2.3,"vibRate":0.895,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":60,"hi":84,"keep":0,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"ROBOT","len":17.5,"breath":0,"jitter":0,"shimmer":0,"vibDepth":1,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":36,"hi":84,"keep":0,"buzz":1,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"WHISPER","len":17.5,"breath":0,"jitter":0,"shimmer":0,"vibDepth":1,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":36,"hi":84,"keep":0,"buzz":0,"unvoiced":1,"snap":0,"scat":0,"fewest":1},{"name":"CHILD","len":12,"breath":0.07,"jitter":0.01,"shimmer":0.06,"vibDepth":0.5,"vibRate":1.1,"wobble":0.2,"gain":0.75,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":60,"hi":84,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"OLD MAN","len":18,"breath":0.1,"jitter":0.025,"shimmer":0.14,"vibDepth":1.7,"vibRate":0.8,"wobble":1,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":43,"hi":64,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"OLD WOMAN","len":15.2,"breath":0.09,"jitter":0.022,"shimmer":0.12,"vibDepth":1.9,"vibRate":0.85,"wobble":0.9,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":55,"hi":77,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"GIANT","len":26,"breath":0.02,"jitter":0.004,"shimmer":0.03,"vibDepth":0.4,"vibRate":0.6,"wobble":0.15,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":26,"hi":48,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"CHIPMUNK","len":10.5,"breath":0.03,"jitter":0.005,"shimmer":0.04,"vibDepth":0.6,"vibRate":1.5,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":72,"hi":91,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"DIVA","len":14.2,"breath":0.04,"jitter":0.005,"shimmer":0.04,"vibDepth":2.2,"vibRate":1.05,"wobble":0.1,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":62,"hi":93,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"MONK","len":18.5,"breath":0.03,"jitter":0.005,"shimmer":0.04,"vibDepth":0,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":38,"hi":57,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"GHOST CHOIR","len":15,"breath":0.14,"jitter":0.006,"shimmer":0.05,"vibDepth":0.8,"vibRate":0.7,"wobble":0.3,"gain":1,"sharp":0,"nasal":0,"round":0.25,"bounce":0,"swoop":0,"apart":22,"cackle":0,"speed":0.85,"tail":900,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":52,"hi":79,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":3},{"name":"BREATHER","len":21,"breath":0.4,"jitter":0.012,"shimmer":0.08,"vibDepth":0,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":10,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":0.8,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":33,"hi":53,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"GOBLINS","len":10,"breath":0.05,"jitter":0.02,"shimmer":0.1,"vibDepth":0.6,"vibRate":1.8,"wobble":0.3,"gain":1,"sharp":0,"nasal":30,"round":0,"bounce":0,"swoop":1.5,"apart":8,"cackle":0.7,"speed":1.6,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":67,"hi":88,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":4},{"name":"COCAINE","len":16.5,"breath":0,"jitter":0.004,"shimmer":0.03,"vibDepth":0.5,"vibRate":1.6,"wobble":0,"gain":1,"sharp":30,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1.5,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":55,"hi":79,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"LUTEFISK","len":17,"breath":0.04,"jitter":0.01,"shimmer":0.06,"vibDepth":1.2,"vibRate":1,"wobble":0.2,"gain":1,"sharp":0,"nasal":0,"round":0.5,"bounce":2,"swoop":0,"apart":0,"cackle":0,"speed":1.1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":50,"hi":74,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"PRIMA SOW","len":13.8,"breath":0.05,"jitter":0.008,"shimmer":0.05,"vibDepth":2.4,"vibRate":1,"wobble":0.2,"gain":1,"sharp":0,"nasal":60,"round":0,"bounce":0,"swoop":4,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":60,"hi":91,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"POND TENOR","len":16,"breath":0.03,"jitter":0.01,"shimmer":0.06,"vibDepth":0.8,"vibRate":1.2,"wobble":0.1,"gain":1,"sharp":0,"nasal":70,"round":0,"bounce":0,"swoop":1,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":50,"hi":74,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"SCREAMER","len":16.5,"breath":0.08,"jitter":0.03,"shimmer":0.15,"vibDepth":0.3,"vibRate":1,"wobble":0,"gain":0.9,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":1,"growl":40,"whistle":0,"flip":0,"cubeReg":0,"lo":52,"hi":79,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"YELLER","len":17,"breath":0.05,"jitter":0.015,"shimmer":0.08,"vibDepth":0.4,"vibRate":1,"wobble":0,"gain":1,"sharp":10,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1.1,"tail":0,"press":0.8,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":50,"hi":74,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"SCATTER","len":16.5,"breath":0.04,"jitter":0.008,"shimmer":0.06,"vibDepth":0.6,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":2,"apart":0,"cackle":0,"speed":1.8,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0.8,"cubeReg":0,"lo":50,"hi":77,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":1,"fewest":1},{"name":"CROONER","len":18.2,"breath":0.08,"jitter":0.008,"shimmer":0.06,"vibDepth":0.8,"vibRate":0.75,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0.15,"bounce":0,"swoop":1.5,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":43,"hi":67,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"HOT LADY","len":15.4,"breath":0.15,"jitter":0.007,"shimmer":0.05,"vibDepth":1.1,"vibRate":0.9,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0.1,"bounce":0,"swoop":1,"apart":0,"cackle":0,"speed":0.9,"tail":300,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":52,"hi":76,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"ENCHANTRESS","len":14.8,"breath":0.1,"jitter":0.006,"shimmer":0.05,"vibDepth":1.3,"vibRate":0.8,"wobble":0.15,"gain":1,"sharp":0,"nasal":0,"round":0.2,"bounce":0,"swoop":0.5,"apart":6,"cackle":0,"speed":1,"tail":1200,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":57,"hi":81,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":2},{"name":"PERSIAN CAT","len":15.8,"breath":0.12,"jitter":0.01,"shimmer":0.05,"vibDepth":0.9,"vibRate":1.1,"wobble":0,"gain":1,"sharp":0,"nasal":15,"round":0,"bounce":0,"swoop":0.8,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":2.5,"cubeReg":0,"lo":50,"hi":76,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"BELTER","len":15.4,"breath":0.02,"jitter":0.007,"shimmer":0.05,"vibDepth":1.4,"vibRate":1.05,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0.7,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":55,"hi":79,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"FALSETTO","len":17.5,"breath":0.18,"jitter":0.008,"shimmer":0.06,"vibDepth":1,"vibRate":1.1,"wobble":0,"gain":0.9,"sharp":0,"nasal":0,"round":0.1,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":64,"hi":86,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"SOUL SHOUTER","len":17.8,"breath":0.03,"jitter":0.012,"shimmer":0.06,"vibDepth":1.3,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":2,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0.6,"growl":25,"whistle":0,"flip":0,"cubeReg":0,"lo":48,"hi":72,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"YODELER","len":17,"breath":0.03,"jitter":0.008,"shimmer":0.06,"vibDepth":0.6,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1.1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":5,"cubeReg":0,"lo":50,"hi":79,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"THROAT SINGER","len":19,"breath":0.02,"jitter":0.008,"shimmer":0.06,"vibDepth":0,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0.4,"growl":0,"whistle":70,"flip":0,"cubeReg":0,"lo":36,"hi":55,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"DEATH GROWL","len":20,"breath":0.3,"jitter":0.04,"shimmer":0.25,"vibDepth":0,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":1,"growl":100,"whistle":0,"flip":0,"cubeReg":0,"lo":33,"hi":57,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"PUNK SNEER","len":16.5,"breath":0.03,"jitter":0.008,"shimmer":0.06,"vibDepth":0.2,"vibRate":1,"wobble":0,"gain":1,"sharp":-15,"nasal":55,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1.2,"tail":0,"press":0.6,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":50,"hi":74,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"CHANTEUSE","len":15.2,"breath":0.07,"jitter":0.007,"shimmer":0.05,"vibDepth":1.6,"vibRate":1.15,"wobble":0,"gain":1,"sharp":0,"nasal":20,"round":0.2,"bounce":0,"swoop":0.6,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":52,"hi":76,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"FLAMENCO","len":16.8,"breath":0.06,"jitter":0.014,"shimmer":0.06,"vibDepth":0.8,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0.5,"growl":10,"whistle":0,"flip":1.5,"cubeReg":0,"lo":50,"hi":76,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"BLUES MOAN","len":18,"breath":0.1,"jitter":0.008,"shimmer":0.06,"vibDepth":1.2,"vibRate":0.8,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":3,"apart":0,"cackle":0,"speed":0.8,"tail":500,"press":0,"growl":15,"whistle":0,"flip":0,"cubeReg":0,"lo":43,"hi":67,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"LULLABY","len":15.2,"breath":0.12,"jitter":0.007,"shimmer":0.05,"vibDepth":0.5,"vibRate":0.8,"wobble":0,"gain":0.85,"sharp":0,"nasal":0,"round":0.3,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":0.75,"tail":600,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":55,"hi":76,"keep":1,"buzz":0,"unvoiced":0,"snap":0,"scat":0,"fewest":1},{"name":"AUTOTUNE","len":17,"breath":0.03,"jitter":0,"shimmer":0.02,"vibDepth":0,"vibRate":1,"wobble":0,"gain":1,"sharp":0,"nasal":0,"round":0,"bounce":0,"swoop":0,"apart":0,"cackle":0,"speed":1,"tail":0,"press":0,"growl":0,"whistle":0,"flip":0,"cubeReg":0,"lo":36,"hi":84,"keep":0,"buzz":0,"unvoiced":0,"snap":1,"scat":0,"fewest":1}];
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
M.LFO_SHAPE_TIPS = [S88L10n.t('ui-model-a-smooth-swing-up-and-down-tip'), S88L10n.t('ui-model-straight-up-straight-down-tip'), S88L10n.t('ui-model-rises-then-drops-back-tip'), S88L10n.t('ui-model-drops-then-jumps-back-up-tip'), S88L10n.t('ui-model-up-half-the-cycle-down-half-tip'),
  S88L10n.t('ui-model-a-short-blip-up-each-cycle-tip'), S88L10n.t('ui-model-a-new-random-level-each-cycle-tip'), S88L10n.t('ui-model-random-levels-glided-smoothly-from-one-tip'), S88L10n.t('ui-model-a-fixed-pattern-of-eight-levels-tip'),
  S88L10n.t('ui-model-bounces-like-a-ball-tip'), S88L10n.t('ui-model-slow-then-fast-then-drops-back-tip'), S88L10n.t('ui-model-the-steps-you-draw-tip'), S88L10n.t('ui-model-random-steps-that-glide-for-glide-tip'), S88L10n.t('ui-model-a-wave-set-s-frames-as-tip')];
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
M.LFO_RATE_LOW = -64; // (a free LFO's lowest rate, as Model.h's: 0 is 50 s a cycle, this 55 minutes)
M.lfoDivOfSync = sync => [0, 17, 15, 14, 12, 9, 6, 3, 1, 8, 5, 2, 7][Math.max(0, Math.min(12, sync | 0))];
// the ISD-88's filters (sections 12 and 50; src/stellate88/FilterLib.h's FILTER_INFO, in its order, the numbering a
// patch's `filter` stores): [name, group (the picker's heading), slots, what SHAPE does ('' nothing), tip]
/** @type {[string, string, number, string, string][]} */
M.FILTER_LIB = [
  ['OFF', '', 0, '', S88L10n.t('ui-model-no-filter-tip')],
  ['LOW 12', 'CLASSIC', 1, '', S88L10n.t('ui-model-a-gentle-low-pass-12-d-tip')],
  ['LOW 24', 'CLASSIC', 1, '', S88L10n.t('ui-model-a-steep-low-pass-24-d-tip')],
  ['BAND', 'CLASSIC', 1, '', S88L10n.t('ui-model-band-pass-tip')],
  ['HIGH', 'CLASSIC', 1, '', S88L10n.t('ui-model-high-pass-tip')],
  ['NOTCH', 'CLASSIC', 1, '', S88L10n.t('ui-model-notch-tip')],
  ['ACID 24', 'LADDERS', 6, '', S88L10n.t('ui-model-a-24-d-b-ladder-low-tip')],
  ['LOW 6', 'CLASSIC', 1, '', S88L10n.t('ui-model-one-pole-6-d-b-a-tip')],
  ['HIGH 24', 'CLASSIC', 3, '', S88L10n.t('ui-model-a-steep-high-pass-24-d-tip')],
  ['BAND 24', 'CLASSIC', 3, '', S88L10n.t('ui-model-a-narrow-band-pass-24-d-tip')],
  ['PEAK', 'CLASSIC', 1, S88L10n.t('ui-model-gain-tip'), S88L10n.t('ui-model-a-bell-at-the-cutoff-shape-tip')],
  ['TILT', 'CLASSIC', 1, S88L10n.t('ui-model-tilt-tip'), S88L10n.t('ui-model-tilts-the-sound-about-the-cutoff-tip')],
  ['LADDER 24', 'LADDERS', 4, S88L10n.t('ui-model-poles-tip'), S88L10n.t('ui-model-transistor-ladder-every-stage-saturating-shape-tip')],
  ['DIODE 24', 'LADDERS', 3, S88L10n.t('ui-model-thin-tip'), S88L10n.t('ui-model-diode-ladder-coupled-stages-that-squelch-tip')],
  ['OTA 24', 'LADDERS', 3, S88L10n.t('ui-model-bass-tip'), S88L10n.t('ui-model-four-ota-stages-shape-gives-back-tip')],
  ['POLE MIX', 'LADDERS', 3, S88L10n.t('ui-model-mode-tip'), S88L10n.t('ui-model-four-poles-mixed-shape-goes-low-tip')],
  ['SVF MORPH', 'STATE VAR', 2, S88L10n.t('ui-model-morph-tip'), S88L10n.t('ui-model-state-variable-12-d-b-shape-tip')],
  ['SVF 24', 'STATE VAR', 3, S88L10n.t('ui-model-morph-tip'), S88L10n.t('ui-model-two-state-variable-stages-24-d-tip')],
  ['MULTI 12', 'STATE VAR', 1, S88L10n.t('ui-model-morph-tip'), S88L10n.t('ui-model-two-poles-diodes-clipping-hard-shape-tip')],
  ['CLIP 12', 'STATE VAR', 2, S88L10n.t('ui-model-clip-tip'), S88L10n.t('ui-model-two-poles-the-resonance-clipped-by-tip')],
  ['DUAL 12', 'STATE VAR', 3, S88L10n.t('ui-model-high-tip'), S88L10n.t('ui-model-a-high-pass-into-a-clipped-tip')],
  ['LPG', 'CHARACTER', 2, S88L10n.t('ui-model-vca-tip'), S88L10n.t('ui-model-low-pass-gate-a-vactrol-that-tip')],
  ['PHASER', 'CHARACTER', 3, S88L10n.t('ui-model-stages-tip'), S88L10n.t('ui-model-allpass-stages-with-feedback-shape-sets-tip')],
  ['SLOPE', 'CHARACTER', 3, S88L10n.t('ui-model-slope-tip'), S88L10n.t('ui-model-a-low-pass-of-any-steepness-tip')],
  ['VOWEL', 'VOCAL', 2, S88L10n.t('ui-model-vowel-tip'), S88L10n.t('ui-model-three-formants-shape-sings-a-e-tip')],
  ['THROAT', 'VOCAL', 3, S88L10n.t('ui-model-vowel-tip'), S88L10n.t('ui-model-four-formant-peaks-in-a-row-tip')],
  ['COMB +', 'COMB/RESON', 1, S88L10n.t('ui-model-damp-tip'), S88L10n.t('ui-model-a-comb-tuned-to-the-cutoff-tip')],
  ['COMB -', 'COMB/RESON', 1, S88L10n.t('ui-model-damp-tip'), S88L10n.t('ui-model-a-negative-comb-odd-harmonics-tuned-tip')],
  ['FLANGE', 'COMB/RESON', 1, S88L10n.t('ui-model-mix-tip'), S88L10n.t('ui-model-a-short-delay-mixed-in-shape-tip')],
  ['RESONATOR', 'COMB/RESON', 2, S88L10n.t('ui-model-ratios-tip'), S88L10n.t('ui-model-four-tuned-resonators-shape-goes-harmonic-tip')],
  ['FOLD 24', 'EXPERIMENTAL', 6, S88L10n.t('ui-model-fold-tip'), S88L10n.t('ui-model-a-ladder-with-a-wavefolder-in-tip')],
  ['RING 24', 'EXPERIMENTAL', 3, S88L10n.t('ui-model-ratio-tip'), S88L10n.t('ui-model-a-ladder-whose-feedback-is-ring-tip')],
  ['CHAOS', 'EXPERIMENTAL', 3, S88L10n.t('ui-model-ratio-tip'), S88L10n.t('ui-model-two-filters-moving-each-other-resonance-tip')],
  ['FM CUT', 'EXPERIMENTAL', 1, S88L10n.t('ui-model-depth-tip'), S88L10n.t('ui-model-the-input-moves-the-cutoff-at-tip')],
  ['CRUSH 24', 'EXPERIMENTAL', 3, S88L10n.t('ui-model-crush-tip'), S88L10n.t('ui-model-a-ladder-with-its-states-bit-tip')],
  // the chips' own (section 68, appended)
  ['CHIP 12', 'CHIPS', 2, S88L10n.t('ui-model-mode-tip'), S88L10n.t('ui-model-an-8-bit-chip-s-filter-tip')],
  ['LED 12', 'CHIPS', 1, S88L10n.t('ui-model-led-tip'), S88L10n.t('ui-model-a-16-bit-computer-s-fixed-tip')],
  // the library's (section 71, appended)
  ['BUTTER', 'STEEP', 4, S88L10n.t('ui-model-poles-tip'), S88L10n.t('ui-model-a-clean-flat-low-pass-shape-tip')],
  ['RIPPLE', 'STEEP', 3, S88L10n.t('ui-model-ripple-tip'), S88L10n.t('ui-model-six-poles-steeper-trading-a-ripple-tip')],
  ['ELLIPTIC', 'STEEP', 4, S88L10n.t('ui-model-stop-tip'), S88L10n.t('ui-model-six-poles-and-three-notches-the-tip')],
  ['SCREAM 12', 'CHARACTER', 2, S88L10n.t('ui-model-scream-tip'), S88L10n.t('ui-model-two-poles-diodes-in-the-feedback-tip')]];
M.FILTERS = M.FILTER_LIB.map(f => f[0]);
M.TMODES = ['POLY', 'MONO', '', 'DRUMS', 'AUDIO']; // by track.mode (2 is not used; 4: clips, section 44)
M.LEGACY_TRACKS = 16;
M.MAX_TRACKS = 32; // a song has 1..32 tracks (lifted ceiling; existing 16-track songs remain 100% compatible)
M.LEGACY_FX = 3;
M.MAX_FX = 8; // up to 8 shared send buses (A..H; existing 3-bus songs remain 100% compatible)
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
  PHYS: { tip: S88L10n.t('ui-model-blown-bowed-and-struck-physical-models-tip'), cost: 4, models: ['REED', 'JET', 'BOWED', 'BELL', 'BAR', 'MALLET', 'DISC', 'TUBE', 'SCANNED', 'VIOLIN', 'VIOLA', 'CELLO', 'ARCO BASS', 'ACCORDION', 'HARMONICA', 'REED ORGAN', 'CONGA', 'BONGO', 'DAYAN', 'BAYAN', 'DJEMBE', 'FRAME DRUM', 'SHAKER', 'TAMBOURINE', 'MATERIAL', 'TIMPANI', 'DARBUKA', 'CAJON', 'CLAVES', 'WOODBLOCK', 'COWBELL', 'TRIANGLE', 'MELODICA', 'TONEWHEEL', 'PIPE ORGAN', 'VIOLINS', 'VIOLAS', 'CELLOS', 'BASSES', 'PIZZ VIOLINS', 'PIZZ VIOLAS', 'PIZZ CELLOS', 'PIZZ BASSES', 'AGOGO', 'TAIKO', 'TOM', 'VIOL', 'SARANGI', 'JINGHU', 'ERHU', 'SHO', 'KHAEN'], uni: 0, fields: [['pos', S88L10n.t('ui-model-drawbars-label'), S88L10n.t('ui-model-the-drawbars-ballad-jazz-shout-gospel-tip'), 8589934592], ['posY', S88L10n.t('ui-model-perc-label'), S88L10n.t('ui-model-percussion-as-a-note-is-struck-tip'), 8589934592], ['posZ', S88L10n.t('ui-model-rotary-label'), S88L10n.t('ui-model-the-speaker-braked-slow-fast-tip'), 8589934592], ['damp', S88L10n.t('ui-model-click-label'), S88L10n.t('ui-model-the-contacts-of-the-keys-clean-tip'), 8589934592], ['snap', S88L10n.t('ui-model-drive-label'), S88L10n.t('ui-model-how-hard-the-valves-are-pushed-tip'), 8589934592], ['cons', S88L10n.t('ui-model-harmonic-label'), S88L10n.t('ui-model-percussion-the-third-short-long-the-tip'), 8589934592], ['breath', S88L10n.t('ui-model-scanner-label'), S88L10n.t('ui-model-vibrato-then-chorus-tip'), 8589934592], ['pos', S88L10n.t('ui-model-stops-label'), S88L10n.t('ui-model-from-one-soft-flute-through-the-tip'), 17179869184], ['posY', S88L10n.t('ui-model-wind-label'), S88L10n.t('ui-model-the-pressure-in-the-chest-tip'), 17179869184], ['posZ', S88L10n.t('ui-model-shake-label'), S88L10n.t('ui-model-the-tremulant-the-wind-shaken-tip'), 17179869184], ['damp', S88L10n.t('ui-model-voicing-label'), S88L10n.t('ui-model-the-mouths-cut-low-and-dull-tip'), 17179869184], ['cons', S88L10n.t('ui-model-chip-label'), S88L10n.t('ui-model-the-air-at-the-mouth-as-tip'), 17179869184], ['breath', S88L10n.t('ui-model-air-label'), S88L10n.t('ui-model-the-wind-heard-in-the-tone-tip'), 17179869184], ['snap', S88L10n.t('ui-model-temper-label'), S88L10n.t('ui-model-each-pipe-a-hair-out-of-tip'), 17179869184], ['pos', S88L10n.t('ui-model-pressure-label'), S88L10n.t('ui-model-air-pressure-on-the-tongues-tip'), 3377704015552512], ['posY', S88L10n.t('ui-model-gap-label'), S88L10n.t('ui-model-tongue-clearance-and-bend-tip'), 3377704015552512], ['posZ', S88L10n.t('ui-model-bank-label'), S88L10n.t('ui-model-air-direction-between-the-two-banks-tip'), 4295024640], ['posZ', S88L10n.t('ui-model-pipe-label'), S88L10n.t('ui-model-how-near-the-bamboo-is-tuned-tip'), 3377699720527872], ['pos', S88L10n.t('ui-model-strike-label'), S88L10n.t('ui-model-contact-hardness-and-force-tip'), 61576929280000], ['posY', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-from-the-rim-to-the-center-tip'), 17593465241600], ['posZ', S88L10n.t('ui-model-press-label'), S88L10n.t('ui-model-hand-tension-on-the-skin-tip'), 61576916697088], ['snap', S88L10n.t('ui-model-roll-label'), S88L10n.t('ui-model-repeated-strokes-on-a-held-note-tip'), 61576916697088], ['snap', S88L10n.t('ui-model-shake-label'), S88L10n.t('ui-model-keep-collisions-going-on-a-held-tip'), 12582912], ['posZ', S88L10n.t('ui-model-speed-label'), S88L10n.t('ui-model-bow-direction-and-speed-still-in-tip'), 1055531162672640], ['dens', S88L10n.t('ui-model-body-label'), S88L10n.t('ui-model-the-wood-none-the-instrument-itself-tip'), 1064292895956480], ['breath', S88L10n.t('ui-model-open-label'), S88L10n.t('ui-model-the-open-strings-ringing-with-what-tip'), 1064292895956480], ['posZ', S88L10n.t('ui-model-players-label'), S88L10n.t('ui-model-how-many-play-the-note-one-tip'), 8761733283840], ['detune', S88L10n.t('ui-model-apart-label'), S88L10n.t('ui-model-how-far-the-players-are-from-tip'), 8761733283840], ['cons', S88L10n.t('ui-model-score-label'), S88L10n.t('ui-model-over-50-every-key-under-50-tip'), 8761733283840], ['pos', S88L10n.t('ui-model-bow-label'), S88L10n.t('ui-model-how-hard-the-bows-press-tip'), 515396075520], ['posY', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-where-the-bows-sit-from-the-tip'), 515396075520], ['damp', S88L10n.t('ui-model-vibrato-label'), S88L10n.t('ui-model-how-far-the-fingers-rock-tip'), 515396075520], ['snap', S88L10n.t('ui-model-tremolo-label'), S88L10n.t('ui-model-up-to-50-one-long-bow-tip'), 515396075520], ['pos', S88L10n.t('ui-model-finger-label'), S88L10n.t('ui-model-the-flesh-of-the-finger-to-tip'), 8246337208320], ['posY', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-where-the-string-is-plucked-the-tip'), 8246337208320], ['damp', S88L10n.t('ui-model-damp-label'), S88L10n.t('ui-model-how-quickly-the-strings-die-away-tip'), 8246337208320], ['pos', S88L10n.t('ui-model-breath-label'), S88L10n.t('ui-model-how-hard-it-is-blown-tip'), 3], ['pos', S88L10n.t('ui-model-bow-label'), S88L10n.t('ui-model-how-hard-the-bow-presses-tip'), 1055531162672644], ['pos', S88L10n.t('ui-model-hard-label'), S88L10n.t('ui-model-the-mallet-soft-felt-to-hard-tip'), 504], ['posY', S88L10n.t('ui-model-reed-label'), S88L10n.t('ui-model-the-reed-soft-to-stiff-jet-tip'), 3], ['posY', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-where-the-bow-sits-from-the-tip'), 1055531162672644], ['posY', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-where-it-is-struck-the-edge-tip'), 504], ['posZ', S88L10n.t('ui-model-speed-label'), S88L10n.t('ui-model-how-fast-the-string-moves-under-tip'), 256], ['damp', S88L10n.t('ui-model-damp-label'), S88L10n.t('ui-model-how-quickly-it-dies-away-tip'), 61572701487103], ['snap', S88L10n.t('ui-model-noise-label'), S88L10n.t('ui-model-breath-in-the-tone-tip'), 3]] },
  ADD: { tip: S88L10n.t('ui-model-additive-partials-with-their-own-envelopes-tip'), cost: 6, models: ['DRAWN', 'RESYNTH'], uni: 0, fields: [['partials', S88L10n.t('ui-model-partials-label'), S88L10n.t('ui-model-the-sixteen-partials-drawn-tip'), 0], ['pos', S88L10n.t('ui-model-tilt-label'), S88L10n.t('ui-model-partial-envelopes-left-the-highs-swell-tip'), 0], ['posY', S88L10n.t('ui-model-stretch-label'), S88L10n.t('ui-model-the-partials-pulled-apart-as-a-tip'), 0], ['posZ', S88L10n.t('ui-model-morph-label'), S88L10n.t('ui-model-from-the-drawn-partials-to-the-tip'), 2], ['sample', S88L10n.t('ui-model-sample-label'), S88L10n.t('ui-model-the-sample-analysed-into-partials-tip'), 2], ['dens', S88L10n.t('ui-model-speed-label'), S88L10n.t('ui-model-how-fast-it-moves-through-the-tip'), 2]] },
  SPECTRA: { tip: S88L10n.t('ui-model-phase-vocoder-and-grains-stretch-hold-tip'), cost: 12, models: ['STRETCH', 'FREEZE', 'SMEAR', 'GRAINS', 'HOLD', 'CROSS', 'PARTICLES', 'WAVE PARTICLES'], uni: 0, fields: [['sample', S88L10n.t('ui-model-sample-label'), S88L10n.t('ui-model-the-sample-the-vocoder-reads-tip'), 127], ['table', S88L10n.t('ui-model-set-label'), S88L10n.t('ui-model-the-waves-the-grains-are-cut-tip'), 160], ['pos', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-where-in-the-sample-move-it-tip'), 111], ['pos', S88L10n.t('ui-model-hold-at-label'), S88L10n.t('ui-model-how-far-into-the-sample-it-tip'), 16], ['pos', S88L10n.t('ui-model-shape-label'), S88L10n.t('ui-model-which-wave-of-the-set-the-tip'), 128], ['posY', S88L10n.t('ui-model-speed-label'), S88L10n.t('ui-model-time-through-the-sample-pitch-apart-tip'), 37], ['posY', S88L10n.t('ui-model-drift-label'), S88L10n.t('ui-model-how-far-the-held-moment-wanders-tip'), 16], ['posZ', S88L10n.t('ui-model-blur-label'), S88L10n.t('ui-model-each-band-slow-to-change-the-tip'), 55], ['posY', S88L10n.t('ui-model-size-label'), S88L10n.t('ui-model-how-long-each-grain-is-5-tip'), 8], ['dens', S88L10n.t('ui-model-density-label'), S88L10n.t('ui-model-grains-begun-a-second-2-to-tip'), 8], ['posZ', S88L10n.t('ui-model-spray-label'), S88L10n.t('ui-model-the-place-and-start-of-each-tip'), 8], ['detune', S88L10n.t('ui-model-sprd-label'), S88L10n.t('ui-model-the-pitch-of-each-grain-thrown-tip'), 8], ['posY', S88L10n.t('ui-model-size-label'), S88L10n.t('ui-model-how-long-each-grain-is-1-tip'), 192], ['dens', S88L10n.t('ui-model-rate-label'), S88L10n.t('ui-model-how-often-grains-come-one-a-tip'), 192], ['posZ', S88L10n.t('ui-model-scatter-label'), S88L10n.t('ui-model-when-they-come-0-evenly-100-tip'), 192], ['detune', S88L10n.t('ui-model-sprd-label'), S88L10n.t('ui-model-the-pitch-of-each-grain-thrown-tip-2'), 192], ['pw', S88L10n.t('ui-model-window-label'), S88L10n.t('ui-model-the-shape-of-each-grain-square-tip'), 200], ['snap', S88L10n.t('ui-model-width-label'), S88L10n.t('ui-model-each-grain-its-own-place-left-tip'), 192], ['breath', S88L10n.t('ui-model-vary-label'), S88L10n.t('ui-model-each-grain-its-own-place-in-tip'), 192], ['pw', S88L10n.t('ui-model-wave-label'), S88L10n.t('ui-model-which-wave-of-the-set-is-tip'), 32], ['dens', S88L10n.t('ui-model-detail-label'), S88L10n.t('ui-model-how-finely-the-shape-of-the-tip'), 32], ['cons', S88L10n.t('ui-model-amount-label'), S88L10n.t('ui-model-from-the-tone-as-it-is-tip'), 32]] },
  VECTOR: { tip: S88L10n.t('ui-model-four-waves-by-joystick-or-in-tip'), cost: 4, models: ['JOYSTICK', 'SEQUENCE', 'SHUFFLE'], uni: 6, fields: [['table', S88L10n.t('ui-model-set-label'), S88L10n.t('ui-model-the-wavetable-set-its-frames-are-tip'), 0], ['pos', S88L10n.t('ui-model-x-label'), S88L10n.t('ui-model-the-joystick-left-to-right-tip'), 1], ['posY', S88L10n.t('ui-model-y-label'), S88L10n.t('ui-model-the-joystick-down-to-up-tip'), 1], ['detune', S88L10n.t('ui-model-sprd-label'), S88L10n.t('ui-model-the-four-sources-tuned-apart-tip'), 1], ['dens', S88L10n.t('ui-model-step-label'), S88L10n.t('ui-model-how-long-each-wave-lasts-by-tip'), 6], ['damp', S88L10n.t('ui-model-blend-label'), S88L10n.t('ui-model-steps-cut-hard-or-each-wave-tip'), 6]] },
  SPLICE: { tip: S88L10n.t('ui-model-a-sampled-attack-a-synthesised-sustain-tip'), cost: 3, models: ['SAW', 'SQUARE', 'PULSE', 'TRIANGLE', 'SINE'], uni: 31, fields: [['sample', S88L10n.t('ui-model-attack-label'), S88L10n.t('ui-model-the-sampled-attack-tip'), 0], ['pos', S88L10n.t('ui-model-join-label'), S88L10n.t('ui-model-how-long-the-attack-plays-before-tip'), 0], ['posY', S88L10n.t('ui-model-tone-label'), S88L10n.t('ui-model-how-bright-the-sustain-is-tip'), 0], ['snap', S88L10n.t('ui-model-mix-label'), S88L10n.t('ui-model-how-loud-the-attack-is-against-tip'), 0], ['pw', S88L10n.t('ui-model-pw-label'), S88L10n.t('ui-model-pulse-width-tip'), 4], ['start', S88L10n.t('ui-model-start-label'), S88L10n.t('ui-model-where-in-the-sample-the-attack-tip'), 0]] },
  SHAPER: { tip: S88L10n.t('ui-model-waveshaping-and-a-complex-oscillator-that-tip'), cost: 2, models: ['HARMONIC', 'CURVE', 'COMPLEX'], uni: 7, fields: [['partials', S88L10n.t('ui-model-curve-label'), S88L10n.t('ui-model-harmonic-a-bar-a-harmonic-curve-tip'), 3], ['pos', S88L10n.t('ui-model-drive-label'), S88L10n.t('ui-model-how-far-the-sine-is-pushed-tip'), 3], ['pos', S88L10n.t('ui-model-fold-label'), S88L10n.t('ui-model-how-far-the-wave-is-folded-tip'), 4], ['posY', S88L10n.t('ui-model-env-label'), S88L10n.t('ui-model-the-envelope-pushes-it-further-brighter-tip'), 0], ['posZ', S88L10n.t('ui-model-bias-label'), S88L10n.t('ui-model-pushed-off-centre-the-even-harmonics-tip'), 3], ['posZ', S88L10n.t('ui-model-symmetry-label'), S88L10n.t('ui-model-the-folds-pushed-off-centre-the-tip'), 4], ['dens', S88L10n.t('ui-model-fm-label'), S88L10n.t('ui-model-how-hard-the-modulation-oscillator-bends-tip'), 4], ['damp', S88L10n.t('ui-model-ratio-label'), S88L10n.t('ui-model-the-modulation-oscillator-against-the-note-tip'), 4], ['pw', S88L10n.t('ui-model-timbre-label'), S88L10n.t('ui-model-the-wave-before-the-folder-sine-tip'), 4]] },
  FORMANT: { tip: S88L10n.t('ui-model-formant-waves-fof-vosim-lpc-tip'), cost: 6, models: ['FOF', 'VOSIM', 'LPC', 'LPC SAMPLE', 'CHOIR'], uni: 3, fields: [['pos', S88L10n.t('ui-model-vowel-label'), S88L10n.t('ui-model-the-vowel-a-e-i-o-tip'), 21], ['pos', S88L10n.t('ui-model-formant-label'), S88L10n.t('ui-model-the-formant-low-to-high-tip'), 2], ['pos', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-where-in-the-sample-move-it-tip'), 8], ['posY', S88L10n.t('ui-model-size-label'), S88L10n.t('ui-model-the-throat-big-to-small-tip'), 21], ['posY', S88L10n.t('ui-model-pulses-label'), S88L10n.t('ui-model-pulses-a-period-1-to-8-tip'), 2], ['posY', S88L10n.t('ui-model-speed-label'), S88L10n.t('ui-model-how-fast-it-moves-through-the-tip'), 8], ['posZ', S88L10n.t('ui-model-edge-label'), S88L10n.t('ui-model-soft-to-buzzy-tip'), 3], ['posZ', S88L10n.t('ui-model-breath-label'), S88L10n.t('ui-model-from-a-buzz-to-a-whisper-tip'), 12], ['posZ', S88L10n.t('ui-model-spread-label'), S88L10n.t('ui-model-how-far-apart-the-singers-are-tip'), 16], ['cons', S88L10n.t('ui-model-singers-label'), S88L10n.t('ui-model-how-many-sing-one-to-eight-tip'), 16], ['snap', S88L10n.t('ui-model-vibrato-label'), S88L10n.t('ui-model-how-deep-the-vibrato-of-each-tip'), 16], ['damp', S88L10n.t('ui-model-soft-label'), S88L10n.t('ui-model-from-a-bright-voice-to-a-tip'), 16], ['breath', S88L10n.t('ui-model-breath-label'), S88L10n.t('ui-model-air-in-the-voices-tip'), 16], ['sample', S88L10n.t('ui-model-sample-label'), S88L10n.t('ui-model-the-speech-the-predictor-follows-tip'), 8]] },
  CHAOS: { tip: S88L10n.t('ui-model-chaotic-oscillators-and-maps-tip'), cost: 2, models: ['BUTTERFLY', 'SPIRAL', 'LOGISTIC', 'BOOMERANG'], uni: 0, fields: [['pos', S88L10n.t('ui-model-chaos-label'), S88L10n.t('ui-model-from-a-steady-orbit-to-chaos-tip'), 0], ['posY', S88L10n.t('ui-model-smooth-label'), S88L10n.t('ui-model-the-steps-of-the-map-glided-tip'), 12]] },
  FM6: { tip: S88L10n.t('ui-model-six-operator-fm-32-algorithms-its-tip'), cost: 4, models: ['CLEAN', 'VINTAGE'], uni: 0, fields: [['fm', S88L10n.t('ui-model-voice-label'), S88L10n.t('ui-model-the-six-operators-algorithm-envelopes-ratios-tip'), 0], ['pos', S88L10n.t('ui-model-bright-label'), S88L10n.t('ui-model-the-modulators-louder-or-softer-brighter-tip'), 0], ['posY', S88L10n.t('ui-model-time-label'), S88L10n.t('ui-model-every-envelope-slower-or-faster-tip'), 0]] },
  FM4: { tip: S88L10n.t('ui-model-four-operator-fm-eight-waves-its-tip'), cost: 3, models: ['CLEAN', 'VINTAGE'], uni: 0, fields: [['fm', S88L10n.t('ui-model-voice-label'), S88L10n.t('ui-model-the-four-operators-waves-envelopes-ratios-tip'), 0], ['pos', S88L10n.t('ui-model-bright-label'), S88L10n.t('ui-model-the-modulators-louder-or-softer-brighter-tip'), 0], ['posY', S88L10n.t('ui-model-time-label'), S88L10n.t('ui-model-every-envelope-slower-or-faster-tip'), 0]] },
  PIANO: { tip: S88L10n.t('ui-model-a-grand-piano-modelled-hammer-strings-tip'), cost: 6, models: ['GRAND 3'], uni: 0, fields: [['pos', S88L10n.t('ui-model-hammer-label'), S88L10n.t('ui-model-the-felt-soft-to-hard-harder-tip'), 0], ['posY', S88L10n.t('ui-model-strike-label'), S88L10n.t('ui-model-where-the-hammer-meets-the-string-tip'), 0], ['posZ', S88L10n.t('ui-model-stiff-label'), S88L10n.t('ui-model-how-stiff-the-strings-are-their-tip'), 0], ['detune', S88L10n.t('ui-model-detune-label'), S88L10n.t('ui-model-the-strings-of-a-key-tuned-tip'), 0], ['damp', S88L10n.t('ui-model-decay-label'), S88L10n.t('ui-model-how-long-the-strings-ring-tip'), 0], ['snap', S88L10n.t('ui-model-body-label'), S88L10n.t('ui-model-the-ring-of-the-soundboard-and-tip'), 0], ['sub', S88L10n.t('ui-model-lid-label'), S88L10n.t('ui-model-the-lid-open-at-0-shut-tip'), 0]] },
  WIND: { tip: S88L10n.t('ui-model-wind-simulated-a-reed-a-cone-tip'), cost: 3, models: ['SOPRANO', 'ALTO', 'TENOR', 'BARITONE', 'OBOE', 'ENGLISH HORN', 'BASSOON', 'CONTRABASSOON', 'CLARINET', 'BASS CLARINET', 'FLUTE', 'PICCOLO', 'RECORDER', 'PAN PIPES', 'SHAKUHACHI', 'OCARINA', 'BAGPIPE', 'SHEHNAI', 'DRONES', 'BOTTLE', 'WHISTLE', 'NEY', 'KAVAL', 'QUENA', 'TIN WHISTLE', 'UILLEANN'], uni: 0, fields: [['pos', S88L10n.t('ui-model-breath-label'), S88L10n.t('ui-model-how-hard-it-is-blown-too-tip'), 0], ['posY', S88L10n.t('ui-model-lip-label'), S88L10n.t('ui-model-the-embouchure-loose-and-dark-to-tip'), 33752063], ['posY', S88L10n.t('ui-model-lip-label'), S88L10n.t('ui-model-where-the-jet-aims-on-the-tip'), 33094656], ['damp', S88L10n.t('ui-model-reed-label'), S88L10n.t('ui-model-the-reed-soft-to-hard-tip'), 34014207], ['damp', S88L10n.t('ui-model-jet-label'), S88L10n.t('ui-model-how-far-the-air-travels-to-tip'), 33094656], ['cons', S88L10n.t('ui-model-tongue-label'), S88L10n.t('ui-model-how-each-note-starts-breath-alone-tip'), 66846719], ['breath', S88L10n.t('ui-model-noise-label'), S88L10n.t('ui-model-air-in-the-tone-tip'), 0], ['snap', S88L10n.t('ui-model-growl-label'), S88L10n.t('ui-model-the-player-hums-into-the-horn-tip'), 33752063], ['snap', S88L10n.t('ui-model-flutter-label'), S88L10n.t('ui-model-the-tongue-rolls-tip'), 33094656], ['posZ', S88L10n.t('ui-model-throat-label'), S88L10n.t('ui-model-the-vocal-tract-open-or-tuned-tip'), 33752063], ['posZ', S88L10n.t('ui-model-pulse-label'), S88L10n.t('ui-model-vibrato-of-the-breath-tip'), 33094656]] },
  BRASS: { tip: S88L10n.t('ui-model-brass-simulated-lips-a-mouthpiece-a-tip'), cost: 3, models: ['TRUMPET', 'FLUGEL', 'TROMBONE', 'HORN', 'TUBA', 'CORNETT'], uni: 0, fields: [['pos', S88L10n.t('ui-model-breath-label'), S88L10n.t('ui-model-how-hard-it-is-blown-too-tip-2'), 0], ['posY', S88L10n.t('ui-model-lip-label'), S88L10n.t('ui-model-lip-tension-on-the-note-at-tip'), 0], ['posZ', S88L10n.t('ui-model-valve-label'), S88L10n.t('ui-model-valves-part-way-down-a-choked-tip'), 59], ['posZ', S88L10n.t('ui-model-slide-label'), S88L10n.t('ui-model-how-the-slide-moves-between-notes-tip'), 4], ['damp', S88L10n.t('ui-model-brass-label'), S88L10n.t('ui-model-how-readily-it-blares-when-loud-tip'), 0], ['snap', S88L10n.t('ui-model-mute-label'), S88L10n.t('ui-model-open-then-straight-cup-and-harmon-tip'), 23], ['snap', S88L10n.t('ui-model-hand-label'), S88L10n.t('ui-model-the-hand-in-the-bell-out-tip'), 8], ['cons', S88L10n.t('ui-model-tongue-label'), S88L10n.t('ui-model-how-each-note-starts-breath-alone-tip'), 0], ['breath', S88L10n.t('ui-model-flutter-label'), S88L10n.t('ui-model-the-tongue-rolls-a-flutter-in-tip'), 0], ['sub', S88L10n.t('ui-model-players-label'), S88L10n.t('ui-model-one-player-then-two-three-and-tip'), 0]] },
  BUILT: { tip: S88L10n.t('ui-model-instruments-built-of-parts-a-struck-tip'), cost: 8, models: ['STRUCK', 'PLUCKED', 'CLAVI', 'BOWED BAR', 'REED PIPE', 'FLUTEPIANO', 'HAMMER VOX', 'TROMBORGAN', 'SAXOFLUTE', 'KETTLE', 'PICKUP', 'SLAP TUBE', 'BOWED PLATE', 'WIND HARP', 'PREPARED'], uni: 0, fields: [['pos', S88L10n.t('ui-model-hammer-label'), S88L10n.t('ui-model-the-felt-soft-to-hard-harder-tip'), 1], ['pos', S88L10n.t('ui-model-quill-label'), S88L10n.t('ui-model-the-plectrum-soft-leather-to-hard-tip'), 2], ['pos', S88L10n.t('ui-model-tangent-label'), S88L10n.t('ui-model-how-hard-the-tangent-is-soft-tip'), 4], ['pos', S88L10n.t('ui-model-bow-label'), S88L10n.t('ui-model-how-hard-the-bow-presses-tip'), 4104], ['pos', S88L10n.t('ui-model-bite-label'), S88L10n.t('ui-model-the-lip-on-the-reed-open-tip'), 16], ['pos', S88L10n.t('ui-model-air-label'), S88L10n.t('ui-model-how-far-the-jet-travels-before-tip'), 32], ['pos', S88L10n.t('ui-model-vowel-label'), S88L10n.t('ui-model-the-vowel-the-string-sings-through-tip'), 64], ['pos', S88L10n.t('ui-model-lip-label'), S88L10n.t('ui-model-lip-tension-loose-and-dark-to-tip'), 128], ['pos', S88L10n.t('ui-model-reed-label'), S88L10n.t('ui-model-the-reed-soft-to-stiff-tip'), 256], ['pos', S88L10n.t('ui-model-mallet-label'), S88L10n.t('ui-model-the-mallet-soft-felt-to-hard-tip'), 512], ['pos', S88L10n.t('ui-model-hammer-label'), S88L10n.t('ui-model-the-hammer-soft-to-hard-tip'), 1024], ['pos', S88L10n.t('ui-model-slap-label'), S88L10n.t('ui-model-how-fast-the-paddle-comes-down-tip'), 2048], ['pos', S88L10n.t('ui-model-wind-label'), S88L10n.t('ui-model-how-strong-the-wind-is-tip'), 8192], ['pos', S88L10n.t('ui-model-hammer-label'), S88L10n.t('ui-model-how-fast-the-hammer-flies-tip'), 16384], ['posY', S88L10n.t('ui-model-strike-label'), S88L10n.t('ui-model-where-the-hammer-meets-the-strings-tip'), 1], ['posY', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-where-it-is-plucked-near-the-tip'), 2], ['posY', S88L10n.t('ui-model-press-label'), S88L10n.t('ui-model-how-far-the-key-presses-the-tip'), 4], ['posY', S88L10n.t('ui-model-speed-label'), S88L10n.t('ui-model-how-fast-the-bow-moves-tip'), 4104], ['posY', S88L10n.t('ui-model-reed-label'), S88L10n.t('ui-model-the-reed-soft-to-stiff-tip'), 16], ['posY', S88L10n.t('ui-model-ring-label'), S88L10n.t('ui-model-how-long-the-strings-ring-on-tip'), 32], ['posY', S88L10n.t('ui-model-hammer-label'), S88L10n.t('ui-model-the-hammer-soft-to-hard-tip'), 64], ['posY', S88L10n.t('ui-model-buzz-label'), S88L10n.t('ui-model-how-hard-the-lips-close-smooth-tip'), 128], ['posY', S88L10n.t('ui-model-jet-label'), S88L10n.t('ui-model-how-hard-the-jet-drives-the-tip'), 256], ['posY', S88L10n.t('ui-model-strike-label'), S88L10n.t('ui-model-where-the-mallet-meets-the-head-tip'), 512], ['posY', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-where-it-is-struck-near-the-tip'), 1024], ['posY', S88L10n.t('ui-model-foam-label'), S88L10n.t('ui-model-the-paddle-soft-foam-to-hard-tip'), 2048], ['posY', S88L10n.t('ui-model-spread-label'), S88L10n.t('ui-model-how-many-partials-of-the-string-tip'), 8192], ['posY', S88L10n.t('ui-model-screw-label'), S88L10n.t('ui-model-how-heavy-the-screw-is-further-tip'), 16384], ['posZ', S88L10n.t('ui-model-detune-label'), S88L10n.t('ui-model-the-three-strings-of-a-key-tip'), 1], ['posZ', S88L10n.t('ui-model-decay-label'), S88L10n.t('ui-model-how-long-the-string-rings-tip'), 66], ['posZ', S88L10n.t('ui-model-damp-label'), S88L10n.t('ui-model-the-yarn-on-the-strings-how-tip'), 4], ['posZ', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-where-the-bow-meets-the-bar-tip'), 8], ['posZ', S88L10n.t('ui-model-mouth-label'), S88L10n.t('ui-model-the-mouth-of-the-player-small-tip'), 16], ['posZ', S88L10n.t('ui-model-edge-label'), S88L10n.t('ui-model-where-the-jet-meets-the-edge-tip'), 32], ['posZ', S88L10n.t('ui-model-bite-label'), S88L10n.t('ui-model-the-lip-on-the-reed-open-tip'), 256], ['posZ', S88L10n.t('ui-model-kettle-label'), S88L10n.t('ui-model-the-air-in-the-kettle-a-tip'), 512], ['posZ', S88L10n.t('ui-model-stiff-label'), S88L10n.t('ui-model-how-stiff-the-string-is-its-tip'), 1024], ['posZ', S88L10n.t('ui-model-width-label'), S88L10n.t('ui-model-how-wide-the-pipe-is-a-tip'), 2048], ['posZ', S88L10n.t('ui-model-grain-label'), S88L10n.t('ui-model-how-rough-the-hair-is-tip'), 4096], ['posZ', S88L10n.t('ui-model-gust-label'), S88L10n.t('ui-model-how-far-the-wind-rises-and-tip'), 8192], ['posZ', S88L10n.t('ui-model-nut-label'), S88L10n.t('ui-model-how-loose-the-nut-is-tight-tip'), 16384], ['damp', S88L10n.t('ui-model-decay-label'), S88L10n.t('ui-model-how-long-the-strings-ring-tip'), 16385], ['damp', S88L10n.t('ui-model-bright-label'), S88L10n.t('ui-model-how-much-of-the-top-the-tip'), 6], ['damp', S88L10n.t('ui-model-ring-label'), S88L10n.t('ui-model-how-long-the-bar-rings-after-tip'), 8], ['damp', S88L10n.t('ui-model-bore-label'), S88L10n.t('ui-model-the-bore-narrow-and-reedy-to-tip'), 16], ['damp', S88L10n.t('ui-model-glide-label'), S88L10n.t('ui-model-how-fast-the-tract-moves-between-tip'), 64], ['damp', S88L10n.t('ui-model-edge-label'), S88L10n.t('ui-model-how-far-the-jet-travels-before-tip'), 256], ['damp', S88L10n.t('ui-model-decay-label'), S88L10n.t('ui-model-how-long-the-head-rings-tip'), 512], ['damp', S88L10n.t('ui-model-decay-label'), S88L10n.t('ui-model-how-long-the-string-rings-tip'), 1024], ['damp', S88L10n.t('ui-model-walls-label'), S88L10n.t('ui-model-what-the-pipe-is-made-of-tip'), 2048], ['damp', S88L10n.t('ui-model-ring-label'), S88L10n.t('ui-model-how-long-the-plate-rings-after-tip'), 4096], ['damp', S88L10n.t('ui-model-hiss-label'), S88L10n.t('ui-model-the-breath-of-the-wind-itself-tip'), 8192], ['snap', S88L10n.t('ui-model-bridge-label'), S88L10n.t('ui-model-how-much-the-bridge-gives-the-tip'), 1], ['snap', S88L10n.t('ui-model-room-label'), S88L10n.t('ui-model-how-much-of-the-room-is-tip'), 30720]] },
  GUITAR: { tip: S88L10n.t('ui-model-guitars-modelled-strings-a-pluck-a-tip'), cost: 4, models: ['NYLON', 'STEEL', 'ELECTRIC', 'BASS', 'PICKED BASS', 'UPRIGHT', 'HARP', 'UKULELE', 'BANJO', 'SITAR', 'MANDOLIN', 'OUD', 'KOTO', 'DULCIMER', 'MUTED', 'HARMONICS', 'FRETLESS', 'SLAP', 'POP', 'SHAMISEN', 'PIPA', 'BIWA', 'GUQIN', 'GUZHENG', 'QANUN', 'BOUZOUKI', 'TRES', 'CAVAQUINHO', 'CHARANGO', 'SAZ', 'THEORBO', 'CELLO', 'DOBRO', 'PEDAL STEEL', 'TUMBI'], uni: 0, fields: [['pos', S88L10n.t('ui-model-pick-label'), S88L10n.t('ui-model-what-plucks-flesh-a-nail-then-tip'), 0], ['posY', S88L10n.t('ui-model-pluck-label'), S88L10n.t('ui-model-where-it-is-plucked-near-the-tip-2'), 0], ['posZ', S88L10n.t('ui-model-neck-label'), S88L10n.t('ui-model-where-the-hand-plays-first-position-tip'), 16080949183], ['damp', S88L10n.t('ui-model-decay-label'), S88L10n.t('ui-model-how-long-the-strings-ring-low-tip'), 0], ['snap', S88L10n.t('ui-model-body-label'), S88L10n.t('ui-model-how-much-the-body-rings-knocks-tip'), 25769328611], ['snap', S88L10n.t('ui-model-pickup-label'), S88L10n.t('ui-model-where-the-pickup-sits-by-the-tip'), 8590409756], ['cons', S88L10n.t('ui-model-sympathy-label'), S88L10n.t('ui-model-the-other-open-strings-ringing-along-tip'), 0]] },
  STRUCK: { tip: S88L10n.t('ui-model-electric-pianos-harpsichord-mallets-and-bells-tip'), cost: 4, models: ['TINE', 'REED', 'PIANET', 'CLAVINET', 'HARPSICHORD', 'STAGE GRAND', 'MARIMBA', 'VIBES', 'XYLOPHONE', 'GLOCK', 'CELESTA', 'CROTALES', 'CHIMES', 'MUSIC BOX', 'KALIMBA', 'STEEL PAN', 'UPRIGHT', 'GRAND'], uni: 0, fields: [['pos', S88L10n.t('ui-model-hammer-label'), S88L10n.t('ui-model-what-strikes-soft-to-hard-the-tip'), 196655], ['pos', S88L10n.t('ui-model-plectrum-label'), S88L10n.t('ui-model-the-quill-soft-to-hard-tip'), 16], ['pos', S88L10n.t('ui-model-mallet-label'), S88L10n.t('ui-model-what-strikes-soft-yarn-to-hard-tip'), 65472], ['posY', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-where-it-is-struck-or-plucked-tip'), 0], ['posZ', S88L10n.t('ui-model-pickup-label'), S88L10n.t('ui-model-the-pickup-level-with-the-tine-tip'), 7], ['posZ', S88L10n.t('ui-model-stiff-label'), S88L10n.t('ui-model-how-stiff-the-strings-are-their-tip'), 196664], ['posZ', S88L10n.t('ui-model-tube-label'), S88L10n.t('ui-model-the-resonators-under-the-bars-shut-tip'), 1472], ['damp', S88L10n.t('ui-model-decay-label'), S88L10n.t('ui-model-how-long-it-rings-50-as-tip'), 0], ['snap', S88L10n.t('ui-model-noise-label'), S88L10n.t('ui-model-the-knock-of-the-blow-and-tip'), 262137], ['cons', S88L10n.t('ui-model-motor-label'), S88L10n.t('ui-model-the-fans-in-the-resonators-still-tip'), 128], ['cons', S88L10n.t('ui-model-tremolo-label'), S88L10n.t('ui-model-the-tremolo-built-into-the-piano-tip'), 3], ['cons', S88L10n.t('ui-model-4-foot-label'), S88L10n.t('ui-model-a-second-choir-of-strings-an-tip'), 16], ['cons', S88L10n.t('ui-model-out-of-tune-label'), S88L10n.t('ui-model-how-far-the-strings-of-a-tip'), 196608]] },
  NET: { tip: S88L10n.t('ui-model-units-joined-two-way-anything-playing-tip'), cost: 8, models: ['BOWED STRING', 'REED CELLO', 'CROWD PIANO', 'GROWING DRUM', 'DOUBLE VOICE', 'GONG LION', 'EIGHT CORNERS', 'PLAIN', 'CELLO IN WOOD'], uni: 0, fields: [['pos', S88L10n.t('ui-model-x-label'), S88L10n.t('ui-model-the-first-knob-wherever-the-cables-tip'), 0], ['posY', S88L10n.t('ui-model-y-label'), S88L10n.t('ui-model-the-second-knob-tip'), 0], ['posZ', S88L10n.t('ui-model-z-label'), S88L10n.t('ui-model-the-third-knob-tip'), 383]] },
  WILD: { tip: S88L10n.t('ui-model-shouts-birds-machines-and-strange-bodies-tip'), cost: 6, models: ['SHOUT', 'CROWD', 'ANSWER', 'SYRINX', 'GEARS', 'PRESS', 'STEAM', 'BRAKE', 'SWARM', 'SCRAPE', 'ICE', 'WHISTLER', 'BODY', 'SEA', 'HELICOPTER', 'SHOT', 'CLAPS', 'TELEPHONE', 'FRET', 'BREATH', 'SWELL', 'TUTTI'], uni: 0, fields: [['pos', S88L10n.t('ui-model-effort-label'), S88L10n.t('ui-model-from-a-murmur-to-a-yell-tip'), 7], ['posY', S88L10n.t('ui-model-size-label'), S88L10n.t('ui-model-the-throat-a-giant-a-man-tip'), 7], ['posZ', S88L10n.t('ui-model-rough-label'), S88L10n.t('ui-model-the-folds-overblown-cycles-in-pairs-tip'), 7], ['cons', S88L10n.t('ui-model-word-label'), S88L10n.t('ui-model-ah-yeah-hey-go-ho-woo-tip'), 5], ['cons', S88L10n.t('ui-model-word-label'), S88L10n.t('ui-model-anything-at-0-then-ah-yeah-tip'), 2], ['dens', S88L10n.t('ui-model-people-label'), S88L10n.t('ui-model-one-person-up-to-twelve-tip'), 1], ['dens', S88L10n.t('ui-model-people-label'), S88L10n.t('ui-model-three-people-ten-then-thousands-behind-tip'), 2], ['dens', S88L10n.t('ui-model-ears-label'), S88L10n.t('ui-model-how-little-of-their-own-note-tip'), 4], ['detune', S88L10n.t('ui-model-apart-label'), S88L10n.t('ui-model-how-far-from-each-other-in-tip'), 5], ['snap', S88L10n.t('ui-model-together-label'), S88L10n.t('ui-model-each-when-they-like-or-all-tip'), 2], ['damp', S88L10n.t('ui-model-far-label'), S88L10n.t('ui-model-how-far-away-they-are-tip'), 3], ['damp', S88L10n.t('ui-model-hold-label'), S88L10n.t('ui-model-how-long-they-shout-after-the-tip'), 4], ['breath', S88L10n.t('ui-model-age-label'), S88L10n.t('ui-model-young-and-clear-to-old-and-tip'), 7], ['sub', S88L10n.t('ui-model-tape-label'), S88L10n.t('ui-model-the-throat-and-the-word-sped-tip'), 1], ['pos', S88L10n.t('ui-model-pressure-label'), S88L10n.t('ui-model-the-breath-short-syllables-longer-then-tip'), 8], ['posY', S88L10n.t('ui-model-shape-label'), S88L10n.t('ui-model-each-syllable-dips-rises-arches-falls-tip'), 8], ['posZ', S88L10n.t('ui-model-sweep-label'), S88L10n.t('ui-model-how-far-each-syllable-moves-in-tip'), 8], ['dens', S88L10n.t('ui-model-speed-label'), S88L10n.t('ui-model-syllables-a-second-1-5-to-tip'), 8], ['cons', S88L10n.t('ui-model-phrase-label'), S88L10n.t('ui-model-hold-trill-speeding-up-two-notes-tip'), 8], ['sub', S88L10n.t('ui-model-second-label'), S88L10n.t('ui-model-the-other-half-of-the-throat-tip'), 8], ['snap', S88L10n.t('ui-model-tone-label'), S88L10n.t('ui-model-a-pure-whistle-to-a-harsh-tip'), 8], ['damp', S88L10n.t('ui-model-size-label'), S88L10n.t('ui-model-the-windpipe-a-wren-to-a-tip'), 8], ['breath', S88L10n.t('ui-model-breath-label'), S88L10n.t('ui-model-air-in-the-tone-tip'), 8], ['pos', S88L10n.t('ui-model-load-label'), S88L10n.t('ui-model-how-hard-it-works-tip'), 112], ['posY', S88L10n.t('ui-model-size-label'), S88L10n.t('ui-model-the-casing-or-the-chimney-small-tip'), 80], ['posY', S88L10n.t('ui-model-metal-label'), S88L10n.t('ui-model-what-it-strikes-a-tuned-rail-tip'), 32], ['posZ', S88L10n.t('ui-model-wear-label'), S88L10n.t('ui-model-good-as-new-to-nearly-broken-tip'), 48], ['posZ', S88L10n.t('ui-model-whistle-label'), S88L10n.t('ui-model-the-whistle-on-the-key-tip'), 64], ['dens', S88L10n.t('ui-model-speed-label'), S88L10n.t('ui-model-turns-or-strokes-a-beat-1-tip'), 240], ['snap', S88L10n.t('ui-model-bearing-label'), S88L10n.t('ui-model-a-flaw-in-the-bearing-tapped-tip'), 16], ['cons', S88L10n.t('ui-model-belt-label'), S88L10n.t('ui-model-the-belt-its-hum-and-the-tip'), 16], ['cons', S88L10n.t('ui-model-chord-label'), S88L10n.t('ui-model-the-other-two-bells-of-the-tip'), 64], ['damp', S88L10n.t('ui-model-ring-label'), S88L10n.t('ui-model-how-long-the-metal-rings-tip'), 48], ['sub', S88L10n.t('ui-model-spin-up-label'), S88L10n.t('ui-model-how-long-it-takes-to-get-tip'), 16], ['breath', S88L10n.t('ui-model-air-label'), S88L10n.t('ui-model-valves-and-leaks-tip'), 96], ['pos', S88L10n.t('ui-model-press-label'), S88L10n.t('ui-model-how-hard-the-shoe-is-pressed-tip'), 128], ['posY', S88L10n.t('ui-model-mode-label'), S88L10n.t('ui-model-which-note-of-the-disc-sings-tip'), 128], ['posZ', S88L10n.t('ui-model-warp-label'), S88L10n.t('ui-model-the-disc-out-of-true-in-tip'), 128], ['snap', S88L10n.t('ui-model-grit-label'), S88L10n.t('ui-model-the-rub-under-the-squeal-tip'), 128], ['cons', S88L10n.t('ui-model-groan-label'), S88L10n.t('ui-model-the-shoe-sticks-and-lets-go-tip'), 128], ['sub', S88L10n.t('ui-model-stop-label'), S88L10n.t('ui-model-how-soon-the-brake-wins-the-tip'), 128], ['pos', S88L10n.t('ui-model-stir-label'), S88L10n.t('ui-model-how-restless-they-are-tip'), 256], ['posY', S88L10n.t('ui-model-wide-label'), S88L10n.t('ui-model-how-large-the-swarm-is-and-tip'), 256], ['posZ', S88L10n.t('ui-model-wing-label'), S88L10n.t('ui-model-a-soft-hum-to-a-hard-tip'), 256], ['dens', S88L10n.t('ui-model-count-label'), S88L10n.t('ui-model-one-to-sixteen-tip'), 256], ['detune', S88L10n.t('ui-model-apart-label'), S88L10n.t('ui-model-how-unlike-their-notes-are-tip'), 256], ['snap', S88L10n.t('ui-model-together-label'), S88L10n.t('ui-model-they-listen-and-fall-into-step-tip'), 256], ['cons', S88L10n.t('ui-model-chirp-label'), S88L10n.t('ui-model-flying-at-0-then-chirping-faster-tip'), 256], ['pos', S88L10n.t('ui-model-press-label'), S88L10n.t('ui-model-how-hard-the-point-is-pressed-tip'), 512], ['posY', S88L10n.t('ui-model-stuff-label'), S88L10n.t('ui-model-wood-to-steel-tip'), 512], ['posZ', S88L10n.t('ui-model-rough-label'), S88L10n.t('ui-model-even-ridges-on-the-key-to-tip'), 512], ['dens', S88L10n.t('ui-model-speed-label'), S88L10n.t('ui-model-the-hand-at-the-middle-the-tip'), 512], ['snap', S88L10n.t('ui-model-roll-label'), S88L10n.t('ui-model-a-point-that-slides-or-a-tip'), 512], ['damp', S88L10n.t('ui-model-ring-label'), S88L10n.t('ui-model-how-long-it-rings-tip'), 512], ['pos', S88L10n.t('ui-model-blow-label'), S88L10n.t('ui-model-how-hard-the-crack-tip'), 3072], ['posY', S88L10n.t('ui-model-far-label'), S88L10n.t('ui-model-how-far-it-has-come-a-tip'), 3072], ['posZ', S88L10n.t('ui-model-hops-label'), S88L10n.t('ui-model-how-many-times-it-comes-back-tip'), 3072], ['damp', S88L10n.t('ui-model-ring-label'), S88L10n.t('ui-model-how-long-the-ice-holds-its-tip'), 1024], ['damp', S88L10n.t('ui-model-last-label'), S88L10n.t('ui-model-how-well-each-hop-survives-tip'), 2048], ['breath', S88L10n.t('ui-model-air-label'), S88L10n.t('ui-model-the-hiss-with-it-tip'), 3072], ['pos', S88L10n.t('ui-model-strike-label'), S88L10n.t('ui-model-what-strikes-soft-to-hard-or-tip'), 4096], ['posY', S88L10n.t('ui-model-shape-label'), S88L10n.t('ui-model-a-string-a-bar-a-drumhead-tip'), 4096], ['posZ', S88L10n.t('ui-model-size-label'), S88L10n.t('ui-model-small-to-large-the-middle-is-tip'), 4096], ['cons', S88L10n.t('ui-model-stuff-label'), S88L10n.t('ui-model-rubber-wood-metal-glass-tip'), 4096], ['damp', S88L10n.t('ui-model-ring-label'), S88L10n.t('ui-model-how-long-it-rings-tip'), 4096], ['snap', S88L10n.t('ui-model-melt-label'), S88L10n.t('ui-model-the-shape-goes-on-to-a-tip'), 4096], ['pos', S88L10n.t('ui-model-swell-label'), S88L10n.t('ui-model-from-ripples-to-breakers-tip'), 8192], ['posY', S88L10n.t('ui-model-shore-label'), S88L10n.t('ui-model-flat-sand-to-steep-stones-that-tip'), 8192], ['dens', S88L10n.t('ui-model-often-label'), S88L10n.t('ui-model-a-wave-every-eleven-seconds-to-tip'), 8192], ['damp', S88L10n.t('ui-model-drag-label'), S88L10n.t('ui-model-the-water-running-back-and-the-tip'), 8192], ['breath', S88L10n.t('ui-model-wind-label'), S88L10n.t('ui-model-the-wind-over-it-tip'), 8192], ['sub', S88L10n.t('ui-model-gulls-label'), S88L10n.t('ui-model-a-gull-now-and-then-tip'), 8192], ['pos', S88L10n.t('ui-model-slap-label'), S88L10n.t('ui-model-how-hard-each-blade-cuts-the-tip'), 16384], ['posZ', S88L10n.t('ui-model-fly-label'), S88L10n.t('ui-model-hovering-at-0-then-round-you-tip'), 16384], ['dens', S88L10n.t('ui-model-engine-label'), S88L10n.t('ui-model-pistons-to-a-turbine-that-whines-tip'), 16384], ['snap', S88L10n.t('ui-model-blades-label'), S88L10n.t('ui-model-two-three-four-five-tip'), 16384], ['cons', S88L10n.t('ui-model-tail-label'), S88L10n.t('ui-model-the-small-rotor-at-the-back-tip'), 16384], ['breath', S88L10n.t('ui-model-wash-label'), S88L10n.t('ui-model-the-air-it-throws-down-tip'), 16384], ['sub', S88L10n.t('ui-model-spin-up-label'), S88L10n.t('ui-model-how-long-it-takes-to-get-tip'), 16384], ['pos', S88L10n.t('ui-model-power-label'), S88L10n.t('ui-model-how-large-the-charge-tip'), 32768], ['posY', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-an-open-range-a-room-a-tip'), 32768], ['dens', S88L10n.t('ui-model-again-label'), S88L10n.t('ui-model-one-shot-at-0-then-so-tip'), 32768], ['snap', S88L10n.t('ui-model-crack-label'), S88L10n.t('ui-model-the-bullet-breaks-the-sound-barrier-tip'), 32768], ['cons', S88L10n.t('ui-model-glance-label'), S88L10n.t('ui-model-how-often-the-bullet-strikes-a-tip'), 32768], ['damp', S88L10n.t('ui-model-echo-label'), S88L10n.t('ui-model-how-much-the-place-answers-tip'), 32768], ['sub', S88L10n.t('ui-model-case-label'), S88L10n.t('ui-model-the-empty-case-lands-tip'), 32768], ['posY', S88L10n.t('ui-model-far-label'), S88L10n.t('ui-model-how-far-away-it-is-tip'), 16384], ['posZ', S88L10n.t('ui-model-far-label'), S88L10n.t('ui-model-how-far-away-it-is-tip'), 40960], ['pos', S88L10n.t('ui-model-keen-label'), S88L10n.t('ui-model-polite-to-delighted-how-fast-and-tip'), 65536], ['posY', S88L10n.t('ui-model-soft-label'), S88L10n.t('ui-model-bare-hands-to-gloves-tip'), 65536], ['dens', S88L10n.t('ui-model-people-label'), S88L10n.t('ui-model-one-person-to-twelve-hundred-lower-tip'), 65536], ['snap', S88L10n.t('ui-model-together-label'), S88L10n.t('ui-model-each-at-their-own-pace-or-tip'), 65536], ['damp', S88L10n.t('ui-model-hall-label'), S88L10n.t('ui-model-the-room-they-are-in-tip'), 65536], ['sub', S88L10n.t('ui-model-whistles-label'), S88L10n.t('ui-model-someone-whistles-through-their-fingers-tip'), 65536], ['cons', S88L10n.t('ui-model-whoops-label'), S88L10n.t('ui-model-someone-calls-out-now-and-then-tip'), 65536], ['pos', S88L10n.t('ui-model-hard-label'), S88L10n.t('ui-model-how-hard-the-clapper-is-thrown-tip'), 131072], ['posY', S88L10n.t('ui-model-apart-label'), S88L10n.t('ui-model-the-second-bell-over-the-first-tip'), 131072], ['posZ', S88L10n.t('ui-model-loose-label'), S88L10n.t('ui-model-the-receiver-rattles-on-its-hook-tip'), 131072], ['dens', S88L10n.t('ui-model-speed-label'), S88L10n.t('ui-model-the-current-that-drives-it-14-tip'), 131072], ['cons', S88L10n.t('ui-model-pattern-label'), S88L10n.t('ui-model-without-a-stop-american-british-french-tip'), 131072], ['damp', S88L10n.t('ui-model-ring-label'), S88L10n.t('ui-model-how-long-the-bells-ring-tip'), 131072], ['snap', S88L10n.t('ui-model-box-label'), S88L10n.t('ui-model-the-wood-or-the-plastic-round-tip'), 131072], ['pos', S88L10n.t('ui-model-speed-label'), S88L10n.t('ui-model-a-slow-hand-to-a-quick-tip'), 262144], ['posY', S88L10n.t('ui-model-reach-label'), S88L10n.t('ui-model-how-far-along-the-neck-it-tip'), 262144], ['posZ', S88L10n.t('ui-model-wound-label'), S88L10n.t('ui-model-new-strings-bright-to-old-ones-tip'), 262144], ['dens', S88L10n.t('ui-model-again-label'), S88L10n.t('ui-model-once-at-0-then-on-and-tip'), 262144], ['snap', S88L10n.t('ui-model-land-label'), S88L10n.t('ui-model-the-finger-coming-down-tip'), 262144], ['cons', S88L10n.t('ui-model-string-label'), S88L10n.t('ui-model-the-note-it-lands-on-tip'), 262144], ['damp', S88L10n.t('ui-model-ring-label'), S88L10n.t('ui-model-how-long-that-note-rings-tip'), 262144], ['breath', S88L10n.t('ui-model-skin-label'), S88L10n.t('ui-model-dry-fingers-more-rub-less-squeak-tip'), 262144], ['pos', S88L10n.t('ui-model-effort-label'), S88L10n.t('ui-model-from-asleep-to-out-of-breath-tip'), 524288], ['posY', S88L10n.t('ui-model-mouth-label'), S88L10n.t('ui-model-the-shape-of-the-mouth-a-tip'), 524288], ['posZ', S88L10n.t('ui-model-key-label'), S88L10n.t('ui-model-lips-drawn-round-until-the-air-tip'), 524288], ['dens', S88L10n.t('ui-model-again-label'), S88L10n.t('ui-model-in-as-the-key-goes-down-tip'), 524288], ['cons', S88L10n.t('ui-model-shiver-label'), S88L10n.t('ui-model-the-cold-or-fear-tip'), 524288], ['damp', S88L10n.t('ui-model-lungs-label'), S88L10n.t('ui-model-how-long-a-breath-is-tip'), 524288], ['snap', S88L10n.t('ui-model-lips-label'), S88L10n.t('ui-model-the-small-sound-of-lips-parting-tip'), 524288], ['sub', S88L10n.t('ui-model-out-label'), S88L10n.t('ui-model-how-much-is-let-go-when-tip'), 524288], ['pos', S88L10n.t('ui-model-steep-label'), S88L10n.t('ui-model-even-all-the-way-or-late-tip'), 1048576], ['posY', S88L10n.t('ui-model-bright-label'), S88L10n.t('ui-model-dark-bronze-to-bright-tip'), 1048576], ['dens', S88L10n.t('ui-model-lands-label'), S88L10n.t('ui-model-beats-until-it-arrives-0-1-tip'), 1048576], ['damp', S88L10n.t('ui-model-after-label'), S88L10n.t('ui-model-it-stops-dead-at-0-then-tip'), 1048576], ['breath', S88L10n.t('ui-model-wash-label'), S88L10n.t('ui-model-the-hiss-of-the-bronze-against-tip'), 1048576], ['pos', S88L10n.t('ui-model-force-label'), S88L10n.t('ui-model-together-or-thrown-the-brass-and-tip'), 2097152], ['posY', S88L10n.t('ui-model-seats-label'), S88L10n.t('ui-model-strings-and-winds-alone-everybody-brass-tip'), 2097152], ['posZ', S88L10n.t('ui-model-grit-label'), S88L10n.t('ui-model-the-converter-coarser-steps-and-slower-tip'), 2097152], ['cons', S88L10n.t('ui-model-chord-label'), S88L10n.t('ui-model-octaves-a-fifth-major-minor-a-tip'), 2097152], ['dens', S88L10n.t('ui-model-weight-label'), S88L10n.t('ui-model-basses-tuba-kettledrums-and-the-big-tip'), 2097152], ['damp', S88L10n.t('ui-model-length-label'), S88L10n.t('ui-model-a-stab-to-the-whole-hall-tip'), 2097152], ['breath', S88L10n.t('ui-model-air-label'), S88L10n.t('ui-model-the-cymbal-over-it-tip'), 2097152], ['snap', S88L10n.t('ui-model-age-label'), S88L10n.t('ui-model-a-clean-hall-to-an-old-tip'), 2097152]] },
  HAND: { tip: S88L10n.t('ui-model-drums-claps-gongs-scraped-and-shaken-tip'), cost: 6, models: ['CLAPS', 'SNAPS', 'TAP SHOES', 'GUIRO', 'WASHBOARD', 'SLEIGH BELLS', 'SURDO', 'TIMBALES', 'DHOL', 'TABLA', 'PAKHAWAJ', 'MRIDANGAM', 'KENDANG', 'SARON', 'KENONG', 'GONG', 'CUICA', 'JAW HARP'], uni: 0, fields: [['pos', S88L10n.t('ui-model-strike-label'), S88L10n.t('ui-model-what-lands-soft-and-round-to-tip'), 65535], ['pos', S88L10n.t('ui-model-rub-label'), S88L10n.t('ui-model-how-hard-the-wet-cloth-holds-tip'), 65536], ['pos', S88L10n.t('ui-model-pluck-label'), S88L10n.t('ui-model-how-hard-the-finger-leaves-the-tip'), 131072], ['cons', S88L10n.t('ui-model-stroke-label'), S88L10n.t('ui-model-at-0-the-twelve-keys-of-tip'), 8191], ['cons', S88L10n.t('ui-model-tongue-label'), S88L10n.t('ui-model-at-0-the-tongue-stands-on-tip'), 131072], ['dens', S88L10n.t('ui-model-people-label'), S88L10n.t('ui-model-one-pair-of-hands-up-to-tip'), 3], ['posZ', S88L10n.t('ui-model-apart-label'), S88L10n.t('ui-model-how-far-apart-they-land-tip'), 3], ['posY', S88L10n.t('ui-model-room-label'), S88L10n.t('ui-model-the-room-they-stand-in-none-tip'), 7], ['posY', S88L10n.t('ui-model-speed-label'), S88L10n.t('ui-model-how-fast-the-stick-or-the-tip'), 56], ['posY', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-each-stroke-as-it-is-played-tip'), 8128], ['posY', S88L10n.t('ui-model-place-label'), S88L10n.t('ui-model-on-the-boss-in-the-middle-tip'), 32768], ['posY', S88L10n.t('ui-model-wet-label'), S88L10n.t('ui-model-a-damp-cloth-held-and-squealing-tip'), 65536], ['posY', S88L10n.t('ui-model-mouth-label'), S88L10n.t('ui-model-how-far-forward-the-tongue-of-tip'), 131072], ['posZ', S88L10n.t('ui-model-press-label'), S88L10n.t('ui-model-a-hand-leaning-on-the-skin-tip'), 8128], ['posZ', S88L10n.t('ui-model-breath-label'), S88L10n.t('ui-model-breath-drawn-through-the-harp-louder-tip'), 131072], ['damp', S88L10n.t('ui-model-damp-label'), S88L10n.t('ui-model-how-soon-it-dies-50-as-tip'), 196607], ['snap', S88L10n.t('ui-model-roll-label'), S88L10n.t('ui-model-blow-after-blow-while-the-key-tip'), 65472], ['snap', S88L10n.t('ui-model-to-and-fro-label'), S88L10n.t('ui-model-one-rub-at-0-then-back-tip'), 65536], ['sub', S88L10n.t('ui-model-song-key-label'), S88L10n.t('ui-model-over-50-the-drum-is-tuned-tip'), 3584]] },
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
  const ops = p && Array.isArray(p.ops) ? p.ops : [], out = /** @type {{ op: number }[]} */ ([]);
  if (mode === 3) return out;
  for (let k = 0; k < ops.length && k < 4; ++k) { const o = ops[k]; if (o && o.type && o.type !== 'OFF' && o.type !== 'MANGLE' && Array.isArray(o.mangles) && o.mangles.length) out.push({ op: k }); }
  return out;
};
// version 3 to 4 on one patch (Song3.cpp opChainsV4, the same): a MANGLE operator's chain onto the operator to its left,
// which it acted on, and its socket OFF. One that did nothing (in A, beside OFF or a MANGLE, on drums) leaves no chain.
// (another operator's chain is left as it is: version 3 wrote none, and a version 4 sound in an older song keeps its own)
M.opChainsV4 = (p, drums) => {
  const ops = p && Array.isArray(p.ops) ? p.ops : null;
  if (!ops || !ops.some(o => o && o.type === 'MANGLE')) return p;
  const was = ops.map(o => (o && o.type) || 'OFF');
  ops.forEach((o, k) => {
    if (was[k] !== 'MANGLE' || !o || typeof o !== 'object') return;
    const left = ops[k - 1], chain = o.mangles;
    if (!drums && k > 0 && was[k - 1] !== 'OFF' && was[k - 1] !== 'MANGLE' && left && typeof left === 'object' && Array.isArray(chain) && chain.length) left.mangles = chain;
    delete o.mangles; o.type = 'OFF';
  });
  return p;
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
M.patchCost = p => (p && Array.isArray(p.ops) ? p.ops : []).reduce((a, o) => {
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
  .concat(['SLIDE', 'BEND']); // (the paths: where the sound's path n is, 0..1 an axis, docs/CUBE.md part two; then a note's own CC 74, -1..1 about its rest, and its bend in octaves: Mpe.h)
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
  // the DSP-88 chain's feeds (section 3.1) and the strip's width (appended, as the engine's: the indexes above hold)
  for (const k of 'ABC') T('FEED ' + k, 0, 100);
  T('TRACK WIDTH', 0, 200);
  // the send slots' four parameters (section 37), song-wide as the feeds (appended, as the engine's)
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
  for (let i = 1; i <= 3; ++i) for (let q = 17; q <= M.INSERT_CAPACITY; ++q)
    row('INSERT ' + i + ' P' + q, 'INSERTS', 'track', 'lin', 0, 100, 0, 0, 'INSERT');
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
  return [...Array.from({ length: n }, (_, k) => at + 'P' + (k + 1)), at + 'MIX', ...(/** @type {any} */ (type).keyed ? [at + 'KEY HP'] : [])];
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
  ['HAMMER STRIKE',S88L10n.t('ui-model-hammer-label-2'),'strings'], ['STRING PLUCK',S88L10n.t('ui-model-pluck-label-2'),'strings'],
  ['CONTACT HARDNESS',S88L10n.t('ui-model-hardness-label'),'strings'], ['PICKUP POSITION',S88L10n.t('ui-model-pickup-position-label'),'pickup'],
  ['BOW PRESSURE',S88L10n.t('ui-model-bow-pressure-label'),'arco','pos'], ['BOW SPEED',S88L10n.t('ui-model-bow-speed-label'),'arco','posZ'],
  ['CONTACT POINT',S88L10n.t('ui-model-contact-point-label'),'contact','posY'], ['CONTACT DAMPING',S88L10n.t('ui-model-damping-label-2'),'damped','damp'],
  ['REED BANK',S88L10n.t('ui-model-air-direction-label'),'free','posZ'], ['REED GAP',S88L10n.t('ui-model-reed-gap-label'),'free','posY'],
  ['HAND STRIKE',S88L10n.t('ui-model-strike-label-2'),'hand','pos'], ['HEAD PRESSURE',S88L10n.t('ui-model-head-pressure-label'),'skin','posZ'],
  ['HAND ROLL',S88L10n.t('ui-model-roll-label-2'),'skin','snap'], ['SHAKE ENERGY',S88L10n.t('ui-model-shake-label-2'),'loose','snap'],
  ['WIND BREATH',S88L10n.t('ui-model-breath-label-2'),'both','pos'], ['EMBOUCHURE',S88L10n.t('ui-model-embouchure-label'),'both','posY'],
  ['WIND TONGUE',S88L10n.t('ui-model-tongue-label-2'),'both','cons'], ['VIBRATO',S88L10n.t('ui-model-vibrato-label-2'),'both'],
  ['WIND GROWL',S88L10n.t('ui-model-growl-label-2'),'WIND','snap'], ['SLIDE',S88L10n.t('ui-model-slide-label-2'),'trombone'],
  ['FLUTTER',S88L10n.t('ui-model-flutter-label-2'),'BRASS','breath'], ['BRASS MUTE',S88L10n.t('ui-model-mute-label-2'),'BRASS','snap'],
  ['SUSTAIN PEDAL',S88L10n.t('ui-model-sustain-label-2'),'PIANO'], ['SOSTENUTO',S88L10n.t('ui-model-sostenuto-label'),'PIANO'], ['SOFT PEDAL',S88L10n.t('ui-model-soft-pedal-label'),'PIANO']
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
// v2's single lane as v3's lanes (the engine's migration, src/stellate88/Song3.cpp, and the screen's schema)
M.LANE_FROM_V2 = [null, 'CUTOFF', 'RESONANCE', 'DRIVE', 'TABLE X', 'FM AMOUNT', 'BEND', 'VOWEL', 'AGE', 'PAN', 'SEND A', 'SEND B', 'SEND C', 'TABLE Y', 'TABLE Z'];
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
M.FX_TYPES = ['OFF', 'HALL', 'PLATE', 'ROOM', 'GATED', 'ECHO', 'PING-PONG', 'ENSEMBLE', 'FLANGER', 'PHASER', 'CRUSHER', 'DRIVE', 'TAPE ECHO', 'SHIMMER', 'REVERSE',
  'SPRING', 'HARMONIZER', 'ROTARY', 'SPACE', 'RESONATOR']; // (the effects pack's, section 37: appended)
M.FX_PARAMS = {
  OFF: ['', '', '', ''], HALL: [S88L10n.t('ui-model-size-label'), S88L10n.t('ui-model-pre-delay-label'), S88L10n.t('ui-model-damping-label'), S88L10n.t('ui-model-width-label')], PLATE: [S88L10n.t('ui-model-decay-label'), S88L10n.t('ui-model-damping-label'), S88L10n.t('ui-model-pre-delay-label'), S88L10n.t('ui-model-width-label')], ROOM: [S88L10n.t('ui-model-size-label'), S88L10n.t('ui-model-damping-label'), S88L10n.t('ui-model-early-label'), S88L10n.t('ui-model-width-label')],
  GATED: [S88L10n.t('ui-model-gate-time-label'), S88L10n.t('ui-model-density-label'), S88L10n.t('ui-model-damping-label'), S88L10n.t('ui-model-width-label')], ECHO: [S88L10n.t('ui-model-time-label'), S88L10n.t('ui-model-feedback-label'), S88L10n.t('ui-model-tone-label'), S88L10n.t('ui-model-wow-label')], 'PING-PONG': [S88L10n.t('ui-model-time-label'), S88L10n.t('ui-model-feedback-label'), S88L10n.t('ui-model-tone-label'), S88L10n.t('ui-model-spread-label')],
  ENSEMBLE: [S88L10n.t('ui-model-rate-label'), S88L10n.t('ui-model-depth-label'), S88L10n.t('ui-model-width-label'), S88L10n.t('ui-model-tone-label')], FLANGER: [S88L10n.t('ui-model-rate-label'), S88L10n.t('ui-model-depth-label'), S88L10n.t('ui-model-feedback-label'), S88L10n.t('ui-model-manual-label')], PHASER: [S88L10n.t('ui-model-rate-label'), S88L10n.t('ui-model-depth-label'), S88L10n.t('ui-model-feedback-label'), S88L10n.t('ui-model-stages-label')],
  CRUSHER: [S88L10n.t('ui-model-bits-label'), S88L10n.t('ui-model-rate-label'), S88L10n.t('ui-model-drive-label'), S88L10n.t('ui-model-tone-label')], DRIVE: [S88L10n.t('ui-model-gain-label'), S88L10n.t('ui-model-tone-label'), S88L10n.t('ui-model-bite-label'), S88L10n.t('ui-model-level-label')],
  'TAPE ECHO': [S88L10n.t('ui-model-time-label'), S88L10n.t('ui-model-feedback-label'), S88L10n.t('ui-model-tone-label'), S88L10n.t('ui-model-wow-label')], SHIMMER: [S88L10n.t('ui-model-size-label'), S88L10n.t('ui-model-shimmer-label'), S88L10n.t('ui-model-damping-label'), S88L10n.t('ui-model-width-label')], REVERSE: [S88L10n.t('ui-model-time-label'), S88L10n.t('ui-model-density-label'), S88L10n.t('ui-model-damping-label'), S88L10n.t('ui-model-width-label')],
};
// ---- the effects pack (docs/STELLATE88.md 37: src/stellate88/FxPack.h). One program each, an insert's or a send's alike;
// a parameter with a list stores its index (an insert's and a send slot's), the rest 0..100. The sends' programs (HALL ..
// PHASER) are inserts too, with their sends' parameters and a MIX; an echo's TIME as an insert is its synced division.
const INTERVALS = ['-12 OCTAVE', '-11', '-10', '-9 6TH', '-8', '-7 5TH', '-6', '-5 4TH', '-4 3RD', '-3 MINOR 3RD', '-2', '-1', 'UNISON',
  '+1', '+2', '+3 MINOR 3RD', '+4 3RD', '+5 4TH', '+6', '+7 5TH', '+8', '+9 6TH', '+10', '+11', '+12 OCTAVE'];
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** @type {(id: string, label: string, def: number, o?: { list?: string[], outside?: boolean }) => ParamDef} */
const q_ = (id, label, def, o) => Object.assign({ id, label, min: 0, max: o && o.list ? o.list.length - 1 : 100, def }, o || {});
M.PACK = {
  HARMONIZER: { kind: 'pitch', help: S88L10n.t('ui-model-a-pitch-shifter-an-interval-a-tip'), params: [q_('interval', S88L10n.t('ui-model-interval-label'), 19, { list: INTERVALS }),
    q_('mode', S88L10n.t('ui-model-mode-label'), 0, { list: ['SHIFT', 'HARMONY', 'DETUNE'] }), q_('detune', S88L10n.t('ui-model-detune-label'), 0), q_('spread', S88L10n.t('ui-model-spread-label'), 30)] },
  VOCODER: { kind: 'pitch', key: true, help: S88L10n.t('ui-model-sixteen-bands-the-track-speaks-with-tip'), params: [q_('release', S88L10n.t('ui-model-release-label'), 30), q_('sibilance', S88L10n.t('ui-model-sibilance-label'), 40),
    q_('unvoiced', S88L10n.t('ui-model-unvoiced-label'), 40), q_('formant', S88L10n.t('ui-model-formant-label'), 50)] },
  SPRING: { kind: 'space', mix: 35, help: S88L10n.t('ui-model-a-spring-tank-the-drip-and-tip'), params: [q_('tanks', S88L10n.t('ui-model-tanks-label'), 1, { list: ['1', '2', '3'] }), q_('length', S88L10n.t('ui-model-length-label'), 50),
    q_('drip', S88L10n.t('ui-model-drip-label'), 60), q_('boing', S88L10n.t('ui-model-boing-label'), 30)] },
  ROTARY: { kind: 'modulation', help: S88L10n.t('ui-model-a-rotary-speaker-horn-and-drum-tip'), params: [q_('speed', S88L10n.t('ui-model-speed-label'), 1, { list: ['BRAKE', 'SLOW', 'FAST'] }), q_('drive', S88L10n.t('ui-model-drive-label'), 20),
    q_('spread', S88L10n.t('ui-model-spread-label'), 60), q_('balance', S88L10n.t('ui-model-balance-label'), 50)] },
  WAH: { kind: 'filter', help: S88L10n.t('ui-model-a-wah-pedal-or-an-envelope-tip'), params: [q_('mode', S88L10n.t('ui-model-mode-label'), 1, { list: ['PEDAL', 'ENV UP', 'ENV DOWN'] }), q_('position', S88L10n.t('ui-model-position-label'), 20),
    q_('range', S88L10n.t('ui-model-range-label'), 70), q_('q', S88L10n.t('ui-model-q-label'), 50)] },
  TREMOLO: { kind: 'modulation', help: S88L10n.t('ui-model-tremolo-harmonic-tremolo-or-vibrato-free-tip'), params: [q_('mode', S88L10n.t('ui-model-mode-label'), 0, { list: ['TREMOLO', 'HARMONIC', 'VIBRATO'] }), q_('rate', S88L10n.t('ui-model-rate-label'), 45),
    q_('depth', S88L10n.t('ui-model-depth-label'), 50), q_('sync', S88L10n.t('ui-model-sync-label'), 0, { list: ['FREE', '4 BARS', '2 BARS', '1 BAR', '1/2', '1/4', '1/8', '1/16', '1/32'] })] },
  EXCITER: { kind: 'filter', help: S88L10n.t('ui-model-harmonics-made-from-the-highs-and-tip'), params: [q_('freq', S88L10n.t('ui-model-freq-label'), 40), q_('drive', S88L10n.t('ui-model-drive-label'), 40), q_('amount', S88L10n.t('ui-model-amount-label'), 40), q_('colour', S88L10n.t('ui-model-colour-label'), 30)] },
  FORMANT: { kind: 'filter', help: S88L10n.t('ui-model-a-vowel-filter-the-singing-voice-tip'), params: [q_('vowel', S88L10n.t('ui-model-vowel-label'), 50), q_('res', S88L10n.t('ui-model-resonance-label'), 50), q_('size', S88L10n.t('ui-model-size-label'), 50), q_('move', S88L10n.t('ui-model-move-label'), 0)] },
  'DE-ESSER': { kind: 'dynamics', help: S88L10n.t('ui-model-turns-the-esses-down-and-leaves-tip'), params: [q_('freq', S88L10n.t('ui-model-freq-label'), 40), q_('threshold', S88L10n.t('ui-model-threshold-label'), 45), q_('range', S88L10n.t('ui-model-range-label'), 50),
    q_('listen', S88L10n.t('ui-model-listen-label'), 0, { list: ['OFF', 'ON'] })] },
  'RING MOD': { kind: 'pitch', help: S88L10n.t('ui-model-the-track-times-a-tone-fixed-tip'), params: [q_('mode', S88L10n.t('ui-model-mode-label'), 0, { list: ['FIXED', 'NOTE', 'KEY'] }), q_('freq', S88L10n.t('ui-model-freq-label'), 40),
    q_('drift', S88L10n.t('ui-model-drift-label'), 0), q_('shape', S88L10n.t('ui-model-shape-label'), 0)] },
  SPACE: { kind: 'modulation', help: S88L10n.t('ui-model-a-chorus-that-widens-and-stays-tip'), params: [q_('mode', S88L10n.t('ui-model-mode-label'), 1, { list: ['1', '2', '3', '4'] }), q_('width', S88L10n.t('ui-model-width-label'), 100), q_('tone', S88L10n.t('ui-model-tone-label'), 60)] },
  TAPE: { kind: 'wear', help: S88L10n.t('ui-model-a-tape-machine-saturation-wow-hiss-tip'), params: [q_('drive', S88L10n.t('ui-model-drive-label'), 40), q_('wow', S88L10n.t('ui-model-wow-label'), 20), q_('hiss', S88L10n.t('ui-model-hiss-label'), 0),
    q_('stop', S88L10n.t('ui-model-stop-label'), 0, { list: ['PLAY', 'STOP'] })] },
  RESONATOR: { kind: 'filter', mix: 40, help: S88L10n.t('ui-model-tuned-combs-the-song-s-key-tip'), params: [q_('mode', S88L10n.t('ui-model-mode-label'), 0, { list: ['KEY', 'NOTE', 'CHORD'] }),
    q_('note', S88L10n.t('ui-model-note-label'), 0, { list: NOTE_NAMES }), q_('feedback', S88L10n.t('ui-model-feedback-label'), 70), q_('damping', S88L10n.t('ui-model-damping-label'), 40)] },
  'LO-FI': { kind: 'wear', help: S88L10n.t('ui-model-a-telephone-a-radio-or-a-tip'), params: [q_('mode', S88L10n.t('ui-model-mode-label'), 0, { list: ['PHONE', 'RADIO', 'MEGAPHONE'] }), q_('drive', S88L10n.t('ui-model-drive-label'), 30),
    q_('noise', S88L10n.t('ui-model-noise-label'), 10), q_('tone', S88L10n.t('ui-model-tone-label'), 50)] },
  VINYL: { kind: 'wear', help: S88L10n.t('ui-model-a-record-on-a-turntable-crackle-tip'), params: [q_('speed', S88L10n.t('ui-model-speed-label'), 0, { list: ['33', '45', '78'] }), q_('wear', S88L10n.t('ui-model-wear-label'), 30),
    q_('warp', S88L10n.t('ui-model-warp-label'), 20), q_('stop', S88L10n.t('ui-model-stop-label'), 0, { list: ['PLAY', 'STOP'] })] },
};
// the pack's send sounds: their parameters as the inserts' (a send slot's sliders, a list's pick)
M.PACK_FX = ['SPRING', 'HARMONIZER', 'ROTARY', 'SPACE', 'RESONATOR'];
for (const t of M.PACK_FX) M.FX_PARAMS[t] = M.PACK[t].params.map(q => q.label);
M.FX_PARAM_DEFS = {}; for (const t of M.PACK_FX) M.FX_PARAM_DEFS[t] = M.PACK[t].params;
// The DSP-88's chain (docs/STELLATE88.md 3.1): song.fxOrder, the three slots in order (a permutation of 0, 1, 2; missing:
// A B C), each slot's output into the next slot that is on by its `feed` (0..100; missing: 0, as an older song sounds).
// A new song has its reverb in C, so the chain runs A, B, C and the reverb is last; nothing re-orders it but a hand
// (a slot moved, or REVERB LAST: song.fxPin marks it). A track's send still enters at its own slot.
M.REVERB_FX = ['HALL', 'PLATE', 'ROOM', 'GATED', 'SHIMMER', 'REVERSE', 'SPRING'];
M.isReverbFx = type => M.REVERB_FX.includes(/** @type {string} */ (type));
M.fxOrderOf = song => { const o = song && song.fxOrder; const n = Math.max(3, Math.min(M.MAX_FX, ((song && song.fx) || []).length)), all = Array.from({ length: n }, (_, k) => k); // (as the engine reads it: those it does not name come after, in turn)
  return Array.isArray(o) && o.length >= 3 && o.length <= n && all.slice(0, o.length).every(k => o.includes(k)) ? o.concat(all.slice(o.length)) : all; };
// Move reverbs as a group without disturbing the order of either group.
M.fxReverbLast = (fx, order = [0, 1, 2]) => order.filter(k => !M.isReverbFx(fx[k]?.type)).concat(order.filter(k => M.isReverbFx(fx[k]?.type)));
// the slot a slot feeds (the next on in the chain), or -1
M.fxNext = (song, k) => { const o = M.fxOrderOf(song), i = o.indexOf(k); for (let j = i + 1; j < o.length; ++j) { const f = (song.fx || [])[o[j]]; if (f && f.type && f.type !== 'OFF') return o[j]; } return -1; };
// What an effect costs (22.8): cycles a sample, as the engine prices them (Model.cpp FX_COST, INS_COST)
M.FX_COST = { OFF: 0, HALL: 196, PLATE: 196, ROOM: 248, GATED: 208, ECHO: 92, 'PING-PONG': 120, ENSEMBLE: 192, FLANGER: 76, PHASER: 164, CRUSHER: 88, DRIVE: 208, 'TAPE ECHO': 128, SHIMMER: 348, REVERSE: 312,
  SPRING: 416, HARMONIZER: 100, ROTARY: 236, SPACE: 56, RESONATOR: 100 };
M.INS_COST = { OFF: 0, 'TRANCE GATE': 20, CHOPPER: 56, FILTER: 24, DRIVE: 244, CRUSHER: 84, AUTOPAN: 72, COMPRESSOR: 68, TRANSIENT: 104, FUZZ: 368, DOUBLER: 100, 'NOISE GATE': 44,
  HARMONIZER: 100, VOCODER: 300, SPRING: 416, ROTARY: 236, WAH: 64, TREMOLO: 184, EXCITER: 252, FORMANT: 60, 'DE-ESSER': 52, 'RING MOD': 96, SPACE: 56, TAPE: 156, RESONATOR: 100, 'LO-FI': 60, VINYL: 188 };
// (a send's program as an insert costs what the send does)
M.SEND_INSERTS = ['HALL', 'PLATE', 'ROOM', 'GATED', 'SHIMMER', 'REVERSE', 'ECHO', 'PING-PONG', 'TAPE ECHO', 'ENSEMBLE', 'FLANGER', 'PHASER'];
for (const t of M.SEND_INSERTS) M.INS_COST[t] = M.FX_COST[t];
Object.assign(M.INS_COST, { 'PING-PONG II': 120, 'MAIL ECHO': 136, WIDER: 32, 'SPONSOR DUCK': 32, 'LAUGH TRACK': 160, VHS: 132, 'AUTO-TALENT': 100, SHOEBOX: 280 });
Object.assign(M.INS_COST, { // (section 71)
  'HALL 16': 364, TANK: 180, CLOUD: 184, MULTIBAND: 192, LIMITER: 236,
  'FREQ SHIFT': 188, 'DIODE CLIP': 748, GRANULAR: 280, AMP: 568,
  'POST OFFICE': 160, 'EXT HW': 0, WEATHER: 224, AQUARIUM: 336, MOTH: 336, 'PITCH FIX': 420, 'ADVANCE NOTICE': 300, 'SURGICAL EQ': 960,
});
M.INS_COST.USER = 0; // (its program's: M.insertCost)
M.INS_COST.MULTIMODE = 24; // (24 a slot of its filter type's: M.insertCost)
M.INS_COST.CONVOLVER = 172; // (49.6: an impulse of 21 ms or less; longer, more: M.convolverCost)
// (49.6) CONVOLVER's impulses: the factory's five (its modes 0..4, made by technique), or a sample by name (mode 5, x.ir)
M.CONV_IMPULSES = ['HOLLOW ROOM', 'SHEET', 'COIL', 'BOX 1X12', 'BOX 4X12'];
M.CONV_SECS = [0.9, 2.4, 2.0, 0.02, 0.03];
M.CONV_SAMPLE = 5;
/** CONVOLVER's price for an impulse of secs (Model.cpp convolverCost) @param {number} secs */
M.convolverCost = secs => secs > 1024 / 48000 ? Math.round((430 + 75 * secs) / 4) * 4 : 172;
/** the effects' load in words: of the song's limit, or in cycles where there is none @param {{ load: number, cap: number }} d */
M.dspText = d => d.cap >= M.BUDGET.effects ? d.load + ' CYC' : Math.round(d.load / d.cap * 100) + '%';
/** a CONVOLVER's impulse length, seconds (a sample's: its length, 8 s at most; one not found: none) @param {any} x */
M.convolverSecs = x => { const m = (x && x.mode) | 0; if (m < M.CONV_SAMPLE) return M.CONV_SECS[m] || 0;
  const S = (M.samples || []).find((/** @type {any} */ q) => q && (q.user ? q.name : (q.group || q.name)) === x.ir); return S && S.rate ? Math.min(8, (S.len != null ? S.len : (S.data || []).length) / S.rate) : 0; };
// an insert's price: INS_COST, or a USER insert's program's (0 for none, or one the engine would refuse: Model.cpp insertCost)
M.insertCost = (song, x) => { if (x && x.type === 'CONVOLVER') return M.convolverCost(M.convolverSecs(x)); if (x && x.type === 'MULTIMODE') return M.INS_COST.MULTIMODE * Math.max(1, (M.FILTER_LIB[(x.mode || 0) + 1] || M.FILTER_LIB[1])[2]) + ((/** @type {any} */ (x).p || [])[3] > 0 ? 272 : 0); if (!x || x.type !== 'USER') return M.INS_COST[/** @type {string} */ ((x || {}).type)] || 0; const m = ((song && song.micro) || [])[x.prog == null ? -1 : x.prog]; return m && !m.error && (m.cost || 0) > 0 ? m.cost || 0 : 0; };
// {load, bypassed, fits: [track][slot]}: the sends first, then each insert in track order while it fits (the engine's dspLoad)
M.dspLoad = song => {
  let load = 0, bypassed = 0;
  const groups = (song.groups || []).slice(0, M.MAX_GROUPS), lim = /** @type {any} */ (song).limits, cap = (lim && lim.effects) || M.BUDGET.effects;
  groups.forEach(g => (g.inserts || []).forEach((/** @type {any} */ x) => { if (x && x.on !== 0 && x.type && x.type !== 'OFF') load += M.insertCost(song, x); }));
  (song.fx || []).slice(0, 3).forEach(f => { load += M.FX_COST[/** @type {string} */ ((f || {}).type)] || 0; });
  const fits = (song.tracks || []).slice(0, M.MAX_TRACKS || 8).map(t => (t.inserts || []).map(x => {
    const on = x && x.on !== 0 && x.type && x.type !== 'OFF', c = on ? M.insertCost(song, x) : 0, ok = load + c <= cap;
    if (on && !ok) ++bypassed; if (ok) load += c; return ok; }));
  return { load, cap, bypassed, fits };
};
// What sync means for a slot: 'ECHO' (div indexes ECHO_SYNC; synced by default), 'RATE' (div indexes RATE_SYNC), or none
M.FX_SYNC = { ECHO: 'ECHO', 'PING-PONG': 'ECHO', 'TAPE ECHO': 'ECHO', ENSEMBLE: 'RATE', FLANGER: 'RATE', PHASER: 'RATE' };
M.ECHO_SYNC = ['1/16', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2', '1 BAR']; // echo times when synced
const ECHO_BEATS = [0.25, 1 / 3, 0.5, 0.75, 2 / 3, 1, 1.5, 2, 4];
// The longest time each effect's store holds, in seconds at 48 kHz. One in time with the song that is longer halves until
// it fits, and stays in step (src/stellate88/Tempo.h, beatFits)
const HOLDS = { 'POST OFFICE': 24, ECHO: 3.1 - 0.02 - 8 / 48000, 'PING-PONG': 3.1 - 0.02 - 8 / 48000, 'TAPE ECHO': 3.1 - 0.02 - 8 / 48000, CLOUD: 2, CHOPPER: 1.5, 'MAIL ECHO': (3 - 8 / 48000) / 6, 'PING-PONG II': 3 - 8 / 48000 };
/** what a length of the song comes out as in an effect at a tempo: its own name, or a half, a quarter... of it
 * @param {string} type @param {string} name of the length: '1/4 DOT' @param {number} bpm @param {number[]} [p] the effect's settings */
M.heldTime = (type, name, bpm, p) => {
  const [, over, under, bar, more] = /^(\d+)(?:\/(\d+))?( BARS?)?(.*)$/.exec(name) || [], long = Number(over) / Number(under || 1); // (of a bar of four)
  let most = HOLDS[/** @type {keyof typeof HOLDS} */ (type)]; if (!most || !long || !under && !bar) return name;
  if (type === 'PING-PONG II' && !Math.round(p?.[0] || 0)) most /= (1 - 0.8 ** 16) / 0.2; // (a bounce: sixteen, each 0.8 of the one before)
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
  { name: 'TRANCE GATE', kind: 'rhythm', steps: true, help: S88L10n.t('ui-model-a-16-step-gate-synced-tip'), params: [
    { id: 'rate', label: S88L10n.t('ui-model-rate-label'), min: 0, max: 2, def: 0, list: ['1/16', '1/8', '1/32'] }, { id: 'depth', label: S88L10n.t('ui-model-depth-label'), min: 0, max: 100, def: 100 },
    { id: 'smooth', label: S88L10n.t('ui-model-smooth-label'), min: 0, max: 100, def: 20 }, { id: 'swing', label: S88L10n.t('ui-model-swing-label'), min: 0, max: 100, def: 0 }] },
  { name: 'CHOPPER', kind: 'rhythm', help: S88L10n.t('ui-model-repeats-reverses-and-drops-synced-slices-tip'), params: [
    { id: 'slice', label: S88L10n.t('ui-model-slice-label'), min: 0, max: 3, def: 1, list: ['1/32', '1/16', '1/8', '1/4'] }, { id: 'chance', label: S88L10n.t('ui-model-chance-label'), min: 0, max: 100, def: 40 },
    { id: 'reverse', label: S88L10n.t('ui-model-reverse-label'), min: 0, max: 100, def: 25 }, { id: 'down', label: S88L10n.t('ui-model-pitch-down-label'), min: 0, max: 100, def: 15 }] },
  { name: 'FILTER', kind: 'filter', modes: ['LOW', 'BAND', 'HIGH'], help: S88L10n.t('ui-model-a-resonant-filter-swept-by-a-tip'), params: [
    { id: 'cutoff', label: S88L10n.t('ui-model-cutoff-label'), min: 0, max: 100, def: 55 }, { id: 'res', label: S88L10n.t('ui-model-resonance-label'), min: 0, max: 100, def: 50 },
    { id: 'depth', label: S88L10n.t('ui-model-sweep-label'), min: 0, max: 100, def: 40 }, { id: 'rate', label: S88L10n.t('ui-model-rate-label'), min: 0, max: 7, def: 2, list: RATES }] },
  { name: 'DRIVE', kind: 'drive', help: S88L10n.t('ui-model-rounds-the-tops-of-the-wave-tip'), params: [{ id: 'drive', label: S88L10n.t('ui-model-drive-label'), min: 0, max: 100, def: 40 }, { id: 'tone', label: S88L10n.t('ui-model-tone-label'), min: 0, max: 100, def: 60 },
    { id: 'bite', label: S88L10n.t('ui-model-bite-label'), min: 0, max: 100, def: 20 }, { id: 'level', label: S88L10n.t('ui-model-level-label'), min: 0, max: 100, def: 60 }] },
  { name: 'CRUSHER', kind: 'wear', help: S88L10n.t('ui-model-fewer-bits-and-a-slower-sample-tip'), params: [{ id: 'bits', label: S88L10n.t('ui-model-bits-label'), min: 0, max: 100, def: 50 }, { id: 'rate', label: S88L10n.t('ui-model-rate-label'), min: 0, max: 100, def: 30 },
    { id: 'drive', label: S88L10n.t('ui-model-drive-label'), min: 0, max: 100, def: 20 }, { id: 'tone', label: S88L10n.t('ui-model-tone-label'), min: 0, max: 100, def: 70 }] },
  { name: 'AUTOPAN', kind: 'modulation', help: S88L10n.t('ui-model-moves-the-sound-from-side-to-tip'), params: [{ id: 'rate', label: S88L10n.t('ui-model-rate-label'), min: 0, max: 7, def: 4, list: RATES }, { id: 'depth', label: S88L10n.t('ui-model-depth-label'), min: 0, max: 100, def: 70 },
    { id: 'shape', label: S88L10n.t('ui-model-shape-label'), min: 0, max: 100, def: 0 }, { id: 'phase', label: S88L10n.t('ui-model-phase-label'), min: 0, max: 100, def: 0 }] },
  // (src/stellate88/Insert.h dyn::: THRESHOLD -60..0 dB, RATIO 1:1..20:1, ATTACK 0.1..100 ms, RELEASE 10..1000 ms; MIX is parallel)
  { name: 'COMPRESSOR', kind: 'dynamics', help: S88L10n.t('ui-model-squeezes-the-loud-parts-threshold-ratio-tip'), params: [
    { id: 'threshold', label: S88L10n.t('ui-model-threshold-label'), min: 0, max: 100, def: 60 }, { id: 'ratio', label: S88L10n.t('ui-model-ratio-label'), min: 0, max: 100, def: 20 },
    { id: 'attack', label: S88L10n.t('ui-model-attack-label'), min: 0, max: 100, def: 50 }, { id: 'release', label: S88L10n.t('ui-model-release-label'), min: 0, max: 100, def: 50 }] },
  // (ATTACK and SUSTAIN: 50 none, 0 softer, 100 harder; SPEED x0.5..2; OUTPUT -12..+12 dB)
  { name: 'TRANSIENT', kind: 'dynamics', help: S88L10n.t('ui-model-shapes-the-hits-more-or-less-tip'), params: [
    { id: 'attack', label: S88L10n.t('ui-model-attack-label'), min: 0, max: 100, def: 70 }, { id: 'sustain', label: S88L10n.t('ui-model-sustain-label'), min: 0, max: 100, def: 50 },
    { id: 'speed', label: S88L10n.t('ui-model-speed-label'), min: 0, max: 100, def: 50 }, { id: 'output', label: S88L10n.t('ui-model-output-label'), min: 0, max: 100, def: 50 }] },
  // (src/stellate88/Insert.cpp: a two-stage fuzz pedal's clipping stages and its tone stack; SUSTAIN each stage x2..60, TONE from
  // its low path to its high, the scoop between, MIDS fills the scoop)
  { name: 'FUZZ', kind: 'drive', help: S88L10n.t('ui-model-a-wall-of-fuzz-two-clipping-tip'), params: [
    { id: 'sustain', label: S88L10n.t('ui-model-sustain-label'), min: 0, max: 100, def: 70 }, { id: 'tone', label: S88L10n.t('ui-model-tone-label'), min: 0, max: 100, def: 50 },
    { id: 'mids', label: S88L10n.t('ui-model-mids-label'), min: 0, max: 100, def: 30 }, { id: 'level', label: S88L10n.t('ui-model-level-label'), min: 0, max: 100, def: 60 }] },
  // (TIME 10..45 ms; DEPTH the second take's wander, up to about 15 cents; SPREAD the original one way, the double the other)
  { name: 'DOUBLER', kind: 'modulation', help: S88L10n.t('ui-model-double-tracks-the-part-a-second-tip'), params: [
    { id: 'time', label: S88L10n.t('ui-model-time-label'), min: 0, max: 100, def: 40 }, { id: 'depth', label: S88L10n.t('ui-model-depth-label'), min: 0, max: 100, def: 50 },
    { id: 'spread', label: S88L10n.t('ui-model-spread-label'), min: 0, max: 100, def: 80 }, { id: 'tone', label: S88L10n.t('ui-model-tone-label'), min: 0, max: 100, def: 60 }] },
  // (section 35; src/stellate88/Insert.h dyn::gate*: THRESHOLD -80..0 dB, RANGE 0..80 dB (all the way: a gate; a little:
  // an expander), ATTACK 0.05..50 ms, RELEASE 5..2000 ms). Keyable, as the COMPRESSOR: the gated snare, the kick's gate
  { name: 'NOISE GATE', kind: 'dynamics', keyed: true, help: S88L10n.t('ui-model-closes-below-the-threshold-as-far-tip'), params: [
    { id: 'threshold', label: S88L10n.t('ui-model-threshold-label'), min: 0, max: 100, def: 68 }, { id: 'range', label: S88L10n.t('ui-model-range-label'), min: 0, max: 100, def: 100 },
    { id: 'attack', label: S88L10n.t('ui-model-attack-label'), min: 0, max: 100, def: 30 }, { id: 'release', label: S88L10n.t('ui-model-release-label'), min: 0, max: 100, def: 45 }] },
];
// the effects pack (section 37), then the sends' programs as inserts (their own parameters, a MIX; an echo's TIME synced)
for (const [name, d] of Object.entries(M.PACK)) M.INSERT_TYPES.push(Object.assign({ name }, d));
{
  /** @type {Record<string, number[]>} */
  const SEND_DEF = { HALL: [60, 20, 50, 80], PLATE: [50, 40, 20, 80], ROOM: [40, 50, 40, 70], GATED: [40, 60, 40, 80], SHIMMER: [70, 50, 40, 90], REVERSE: [40, 60, 40, 80],
    ECHO: [5, 35, 60, 10], 'PING-PONG': [5, 35, 60, 80], 'TAPE ECHO': [5, 40, 40, 40], ENSEMBLE: [30, 50, 80, 60], FLANGER: [30, 50, 40, 50], PHASER: [30, 50, 40, 50] };
  /** @type {Record<string, string>} */
  const SEND_HELP = { HALL: 'A LARGE HALL: LONG AND SMOOTH', PLATE: 'A STEEL PLATE: DENSE AND BRIGHT FROM THE START',
    ROOM: 'A ROOM: SHORT, WITH WALLS NEAR ENOUGH TO HEAR', GATED: 'A BIG ROOM CUT OFF SHORT, AS ON A LOUD SNARE',
    SHIMMER: 'A REVERB WHOSE TAIL CLIMBS BY OCTAVES', REVERSE: 'A REVERB THAT SWELLS UP INSTEAD OF DYING AWAY',
    ECHO: 'AN ECHO IN TIME WITH THE SONG', 'PING-PONG': 'AN ECHO IN TIME THAT GOES FROM SIDE TO SIDE',
    'TAPE ECHO': 'AN ECHO IN TIME, DULLER EACH TIME ROUND', ENSEMBLE: 'DETUNED COPIES: ONE LINE BECOMES A SECTION',
    FLANGER: 'A COPY SLID AGAINST THE SOUND: A SWEEPING COMB', PHASER: 'NOTCHES THAT MOVE UP AND DOWN THROUGH THE SOUND' };
  const ECHOES = ['ECHO', 'PING-PONG', 'TAPE ECHO'], REVERBS = ['HALL', 'PLATE', 'ROOM', 'GATED', 'SHIMMER', 'REVERSE'];
  for (const name of M.SEND_INSERTS) M.INSERT_TYPES.push({ name, kind: REVERBS.includes(name) ? 'space' : ECHOES.includes(name) ? 'echo' : 'modulation', send: true, mix: REVERBS.includes(name) || ECHOES.includes(name) ? 30 : 50, help: SEND_HELP[name],
    params: M.FX_PARAMS[name].map((label, k) => k === 0 && ECHOES.includes(name) ? q_('time', S88L10n.t('ui-model-time-label'), SEND_DEF[name][0], { list: ['1/16', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2', '1 BAR'] })
      : q_(label.toLowerCase().replace(/[^a-z]/g, ''), label, SEND_DEF[name][k])) });
}
// the effects that were obviously bad in retrospect (spec 37.1, src/stellate88/Doomed.h): shipped on the VSE-88's disk
{
  const DIVS = ['1/16', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2', '1 BAR'];
  M.DOOMED = {
    'PING-PONG II': { kind: 'echo', mix: 50, help: S88L10n.t('ui-model-the-ping-pong-improved-the-ball-tip'), params: [
      q_('ball', S88L10n.t('ui-model-ball-label'), 0, { list: ['BOUNCE', 'CLICK', 'TABLE TENNIS'] }), q_('time', S88L10n.t('ui-model-time-label'), 3, { list: DIVS }), q_('decay', S88L10n.t('ui-model-decay-label'), 60), q_('spread', S88L10n.t('ui-model-spread-label'), 80)] },
    'MAIL ECHO': { kind: 'echo', mix: 50, help: S88L10n.t('ui-model-an-echo-lost-in-the-mail-tip'), params: [
      q_('time', S88L10n.t('ui-model-time-label'), 2, { list: DIVS }), q_('feedback', S88L10n.t('ui-model-feedback-label'), 60), q_('lost', S88L10n.t('ui-model-lost-label'), 80), q_('tone', S88L10n.t('ui-model-tone-label'), 60)] },
    WIDER: { kind: 'modulation', help: S88L10n.t('ui-model-wider-than-the-room-on-a-tip'), params: [
      q_('width', S88L10n.t('ui-model-width-label'), 70), q_('time', S88L10n.t('ui-model-time-label'), 40), q_('mono', S88L10n.t('ui-model-mono-label'), 0, { list: ['OFF', 'ON'] }), q_('tone', S88L10n.t('ui-model-tone-label'), 30)] },
    'SPONSOR DUCK': { kind: 'dynamics', help: S88L10n.t('ui-model-the-music-ducks-every-few-bars-tip'), params: [
      q_('every', S88L10n.t('ui-model-every-label'), 2, { list: ['1 BAR', '2 BARS', '4 BARS', '8 BARS'] }), q_('depth', S88L10n.t('ui-model-depth-label'), 60), q_('length', S88L10n.t('ui-model-length-label'), 1, { list: ['1/4', '1/2', '1 BAR'] }), q_('fade', S88L10n.t('ui-model-fade-label'), 30)] },
    'LAUGH TRACK': { kind: 'rhythm', help: S88L10n.t('ui-model-a-studio-audience-on-the-downbeats-tip'), params: [
      q_('on', S88L10n.t('ui-model-on-label'), 1, { list: ['EVERY BAR', '4 BARS', 'DROPS'] }), q_('crowd', S88L10n.t('ui-model-crowd-label'), 50), q_('chance', S88L10n.t('ui-model-chance-label'), 60), q_('level', S88L10n.t('ui-model-level-label'), 50)] },
    VHS: { kind: 'wear', help: S88L10n.t('ui-model-a-video-cassette-s-sound-tracking-tip'), params: [
      q_('tracking', S88L10n.t('ui-model-tracking-label'), 40), q_('ticks', S88L10n.t('ui-model-ticks-label'), 30), q_('dropouts', S88L10n.t('ui-model-dropouts-label'), 20), q_('tone', S88L10n.t('ui-model-tone-label'), 40)] },
    'AUTO-TALENT': { kind: 'pitch', help: S88L10n.t('ui-model-pitch-correction-to-the-station-s-tip'), params: [
      q_('key', S88L10n.t('ui-model-key-label'), 0, { list: NOTE_NAMES }), q_('scale', S88L10n.t('ui-model-scale-label'), 0, { list: ['MAJOR', 'MINOR', 'PENTATONIC'] }), q_('retune', S88L10n.t('ui-model-retune-label'), 5), q_('amount', S88L10n.t('ui-model-amount-label'), 100)] },
    SHOEBOX: { kind: 'space', mix: 60, help: S88L10n.t('ui-model-a-cathedral-in-a-shoebox-a-tip'), params: [
      q_('size', S88L10n.t('ui-model-size-label'), 60), q_('swell', S88L10n.t('ui-model-swell-label'), 30), q_('rise', S88L10n.t('ui-model-rise-label'), 60), q_('damping', S88L10n.t('ui-model-damping-label'), 40)] },
  };
  for (const [name, d] of Object.entries(M.DOOMED)) M.INSERT_TYPES.push(Object.assign({ name }, d));
}
// USER (section 49): a program in the DSP-88's microcode, the song's own (song.micro[prog]: DESIGN makes them); its four
// knobs are the program's (its knobs' names), its price the program's
// (49.4) its KEY the program's second input (BSIDE), picked as a VOCODER's: a track, or NONE
M.INSERT_TYPES.push({ name: 'USER', key: true, help: S88L10n.t('ui-model-your-own-effect-a-program-in-tip'), params: ['P1', 'P2', 'P3', 'P4'].map(n => ({ id: n.toLowerCase(), label: n, min: 0, max: 100, def: 50 })) });
/** a filter's settings that do something: SHAPE only where the type has one, RESONANCE not on a slope or a tilt */
M.filterUses = (/** @type {number} */ type, /** @type {string} */ id) => id === 'shape' ? !!(M.FILTER_LIB[type] || [])[3] : id === 'res' ? !['LOW 6', 'TILT', 'SLOPE', 'LED 12'].includes(M.FILTERS[type]) : id !== 'cutoff' || M.FILTERS[type] !== 'LED 12';
/** where SHAPE starts in a mode whose middle does nothing, so that choosing it is heard: a lift, a brighter tilt, a flange; null elsewhere */
M.shapeStart = (/** @type {number} */ mode) => (/** @type {Record<string, number>} */ ({ PEAK: 75, TILT: 70, FLANGE: 80 }))[M.FILTERS[mode + 1]] ?? null;
/** whether an insert's setting does something in the mode it is in */
M.insertUses = (/** @type {any} */ x, /** @type {string} */ id) => x.type !== 'MULTIMODE' || M.filterUses((x.mode || 0) + 1, id);
// MULTIMODE (section 50): any type of the filter library on a track; its mode the type (LOW 12 first), its price the type's
M.INSERT_TYPES.push({ name: 'MULTIMODE', kind: 'filter', modes: M.FILTERS.slice(1), help: S88L10n.t('ui-model-any-filter-of-the-library-on-tip'), params: [
  { id: 'cutoff', label: S88L10n.t('ui-model-cutoff-label'), min: 0, max: 100, def: 60 }, { id: 'res', label: S88L10n.t('ui-model-resonance-label'), min: 0, max: 100, def: 30 },
  { id: 'shape', label: S88L10n.t('ui-model-shape-label'), min: 0, max: 100, def: 50 }, { id: 'drive', label: S88L10n.t('ui-model-drive-label'), min: 0, max: 100, def: 0 }] });
// CONVOLVER (49.6): the track through an impulse (MODE: the factory's, or a sample's: x.ir), none of it late
M.INSERT_TYPES.push({ name: 'CONVOLVER', kind: 'space', modes: M.CONV_IMPULSES.slice(), mix: 30, help: S88L10n.t('ui-model-the-track-through-an-impulse-a-tip'), params: [
  { id: 'pre', label: S88L10n.t('ui-model-pre-delay-label'), min: 0, max: 100, def: 0 }, { id: 'decay', label: S88L10n.t('ui-model-decay-label'), min: 0, max: 100, def: 100 },
  { id: 'low', label: S88L10n.t('ui-model-low-cut-label'), min: 0, max: 100, def: 0 }, { id: 'high', label: S88L10n.t('ui-model-high-cut-label'), min: 0, max: 100, def: 100 }] });
// FIR ECHO (section 62, src/stellate88/FirEcho.h): the early-90s console chip's echo, an 8-tap FIR in its feedback. DELAY
// in 16 ms steps (16..240 ms: the list's index), FEEDBACK, LEVEL, INVERT (the right side's echo turned over). Its mode a
// preset of taps or OWN, the slot's own `fir` (eight, -128..127 over 128)
M.FIR_PRESETS = [[127, 0, 0, 0, 0, 0, 0, 0], [12, 33, 43, 43, 19, -2, -13, -7], [64, 32, 16, 8, 4, 2, 1, 1], [88, -65, -37, -16, -2, 7, 12, 12], [52, 51, 0, -39, -27, 1, -4, -21]];
M.FIR_MODES = ['CLEAR', 'DARK', 'WARM', 'THIN', 'HOLLOW', 'OWN'];
M.firTaps = x => { const m = Math.max(0, Math.min(5, ((x && x.mode) || 0) | 0)); return m < 5 ? M.FIR_PRESETS[m].slice() : Array.from({ length: 8 }, (_, k) => { const f = (x && x.fir) || []; return f[k] != null ? f[k] : k ? 0 : 127; }); };
M.INSERT_TYPES.push({ name: 'FIR ECHO', kind: 'echo', modes: M.FIR_MODES, mix: 100, help: S88L10n.t('ui-model-a-console-chip-s-echo-eight-tip'), params: [
  q_('delay', S88L10n.t('ui-model-delay-label'), 5, { list: Array.from({ length: 15 }, (_, k) => (k + 1) * 16 + ' MS') }), q_('feedback', S88L10n.t('ui-model-feedback-label'), 50), q_('level', S88L10n.t('ui-model-level-label'), 60), q_('invert', S88L10n.t('ui-model-invert-label'), 0, { list: ['OFF', 'RIGHT'] })] });
M.INS_COST['FIR ECHO'] = 76;
// BBD (section 66): a bucket-brigade line: its stages and clock set the delay and the band, its compander breathes
M.INSERT_TYPES.push({ name: 'BBD', kind: 'echo', modes: ['CHORUS I', 'CHORUS II', 'I+II', 'ECHO', 'FLANGE'], mix: 50, help: S88L10n.t('ui-model-a-bucket-brigade-chip-dark-noisy-tip'), params: [
  { id: 'time', label: S88L10n.t('ui-model-time-label'), min: 0, max: 100, def: 50 }, { id: 'depth', label: S88L10n.t('ui-model-depth-label'), min: 0, max: 100, def: 50 },
  { id: 'rate', label: S88L10n.t('ui-model-rate-label'), min: 0, max: 100, def: 50 }, { id: 'regen', label: S88L10n.t('ui-model-regen-label'), min: 0, max: 100, def: 30 }] });
M.INS_COST.BBD = 88;
// the library inserts (section 71, src/stellate88/FxLib.cpp): rebuilt from published methods
{
  const DIVS = ['1/16', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2', '1 BAR'];
  M.LIB_INSERTS = {
    'HALL 16': { kind: 'space', mix: 30, help: S88L10n.t('ui-model-a-big-smooth-hall-sixteen-lines-tip'), params: [
      q_('size', S88L10n.t('ui-model-size-label'), 70), q_('time', S88L10n.t('ui-model-time-label'), 50), q_('low', S88L10n.t('ui-model-low-label'), 45), q_('high', S88L10n.t('ui-model-high-label'), 55)] },
    TANK: { kind: 'space', mix: 30, help: S88L10n.t('ui-model-a-plate-two-halves-of-a-tip'), params: [
      q_('decay', S88L10n.t('ui-model-decay-label'), 55), q_('damping', S88L10n.t('ui-model-damping-label'), 40), q_('size', S88L10n.t('ui-model-size-label'), 50), q_('pre', S88L10n.t('ui-model-pre-delay-label'), 10)] },
    CLOUD: { kind: 'space', mix: 35, help: S88L10n.t('ui-model-an-echo-in-time-that-blurs-tip'), params: [
      q_('time', S88L10n.t('ui-model-time-label'), 5, { list: DIVS }), q_('feedback', S88L10n.t('ui-model-feedback-label'), 50), q_('diffuse', S88L10n.t('ui-model-diffuse-label'), 60), q_('mod', S88L10n.t('ui-model-mod-label'), 30)] },
    MULTIBAND: { kind: 'dynamics', help: S88L10n.t('ui-model-three-compressors-one-a-band-lows-tip'), params: [
      q_('threshold', S88L10n.t('ui-model-threshold-label'), 60), q_('ratio', S88L10n.t('ui-model-ratio-label'), 40), q_('speed', S88L10n.t('ui-model-speed-label'), 50), q_('split', S88L10n.t('ui-model-split-label'), 50)] },
    LIMITER: { kind: 'dynamics', help: S88L10n.t('ui-model-a-brick-wall-looks-ahead-and-tip'), params: [
      q_('input', S88L10n.t('ui-model-input-label'), 25), q_('ceiling', S88L10n.t('ui-model-ceiling-label'), 96), q_('release', S88L10n.t('ui-model-release-label'), 40), q_('look', S88L10n.t('ui-model-look-label'), 50)] },
    'FREQ SHIFT': { kind: 'pitch', help: S88L10n.t('ui-model-shifts-every-partial-by-the-same-tip'), params: [
      q_('shift', S88L10n.t('ui-model-shift-label'), 60), q_('feedback', S88L10n.t('ui-model-feedback-label'), 0), q_('spread', S88L10n.t('ui-model-spread-label'), 0), q_('carrier', S88L10n.t('ui-model-carrier-label'), 0, { list: ['HZ', 'NOTE'] })] },
    'DIODE CLIP': { kind: 'drive', help: S88L10n.t('ui-model-a-pair-of-diodes-solved-as-tip'), params: [
      q_('drive', S88L10n.t('ui-model-drive-label'), 50), q_('tone', S88L10n.t('ui-model-tone-label'), 60), q_('asym', S88L10n.t('ui-model-asym-label'), 0), q_('level', S88L10n.t('ui-model-level-label'), 67)] },
    GRANULAR: { kind: 'rhythm', mix: 50, help: S88L10n.t('ui-model-the-last-seconds-of-the-track-tip'), params: [ // (71.1: seven settings)
      q_('position', S88L10n.t('ui-model-position-label'), 30), q_('size', S88L10n.t('ui-model-size-label'), 55), q_('density', S88L10n.t('ui-model-density-label'), 65), q_('pitch', S88L10n.t('ui-model-pitch-label'), 50), q_('spread', S88L10n.t('ui-model-spread-label'), 30), q_('feedback', S88L10n.t('ui-model-feedback-label'), 0), q_('freeze', S88L10n.t('ui-model-freeze-label'), 0, { list: ['OFF', 'ON'] })] },
    AMP: { kind: 'drive', help: S88L10n.t('ui-model-a-guitar-amplifier-and-its-speaker-tip'), params: [ // (71.2: six settings)
      q_('gain', S88L10n.t('ui-model-gain-label'), 40), q_('bass', S88L10n.t('ui-model-bass-label'), 50), q_('middle', S88L10n.t('ui-model-middle-label'), 50), q_('treble', S88L10n.t('ui-model-treble-label'), 50), q_('master', S88L10n.t('ui-model-master-label'), 50), q_('cabinet', S88L10n.t('ui-model-cabinet-label'), 1, { list: ['OFF', '1X12', '4X12', '1X15'] })] },
    'POST OFFICE': { mix: 50, help: S88L10n.t('ui-model-every-note-is-posted-and-delivered-tip'), params: [ // (docs/POST-OFFICE.md)
      q_('round', S88L10n.t('ui-model-round-label'), 1, { list: ['1/2 BAR', '1 BAR', '2 BARS', '4 BARS'] }), q_('sorting', S88L10n.t('ui-model-sorting-label'), 70), q_('again', S88L10n.t('ui-model-again-label'), 50),
      q_('stamp', S88L10n.t('ui-model-stamp-label'), 40), q_('wear', S88L10n.t('ui-model-wear-label'), 40), q_('mistakes', S88L10n.t('ui-model-mistakes-label'), 50),
      q_('nextdoor', S88L10n.t('ui-model-next-door-label'), 0, { list: ['OFF'].concat(Array.from({ length: M.MAX_TRACKS }, (_, t) => 'TRACK ' + (t + 1))), outside: true }), // (outside: it reaches another track, which a rack's module cannot)
      ...[['saw', 'SAW'], ['return', 'RETURN'], ['neighbour', 'NEIGHBOUR'], ['snail', 'SNAIL'], ['last', 'LAST ROUND'], ['lost', 'LOST']].map(([id, name]) => q_(id, name, 1, { list: ['OFF', 'ON'], ...(id === 'neighbour' ? { outside: true } : {}) }))] }, // (each mistake, may it happen)
    'EXT HW': { idle: true, help: S88L10n.t('ui-model-an-effect-outside-the-computer-nothing-tip'), params: [
      q_('send', S88L10n.t('ui-model-send-label'), 50), q_('return', S88L10n.t('ui-model-return-label'), 50), q_('phase', S88L10n.t('ui-model-phase-label'), 0, { list: ['NORM', 'INV'] }), q_('trim', S88L10n.t('ui-model-trim-label'), 50)] },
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
    name: 'WEATHER', mix: 65, help: words?.t('weather-about') || S88L10n.t('ui-model-weather-tip'),
    params: ids.map(([id, said], k) => ({
      id, label: words?.t(said) || id,
      min: 0, max: k === 4 ? 1 : k === 5 ? 2 : 100, def: [26, 60, 42, 48, 1, 1][k],
      ...(k === 4 ? { list: ['1 s', '2 s'] } : k === 5 ? { list: ['1/4', '1/8', '1/16'] } : {}),
    })),
  });
  M.INSERT_TYPES.push({
    name: 'AQUARIUM', mix: 42, help: words?.t('aquarium-about') || S88L10n.t('ui-model-aquarium-tip'),
    params: [
      ['sink', 'aquarium-sink'], ['bubbles', 'aquarium-bubbles'], ['hunger', 'aquarium-hunger'], ['water', 'aquarium-water'],
    ].map(([id, said], i) => ({
      id, label: words?.t(said) || id,
      min: 0, max: 100, def: [28, 24, 18, 54][i],
    })),
  });
  M.INSERT_TYPES.push({
    name: 'MOTH', kind: 'filter', mix: 64,
    get help() { return /** @type {any} */ (window).S88L10n?.t('moth-about') || S88L10n.t('ui-model-the-moth-tip'); },
    params: [
      ['flutter', 'moth-flutter'], ['appetite', 'moth-appetite'], ['fray', 'moth-fray'], ['mending', 'moth-mending'],
    ].map(([id, said], i) => ({
      id,
      get label() { return /** @type {any} */ (window).S88L10n?.t(said) || id; },
      min: 0, max: 100, def: [46, 62, 38, 44][i],
    })),
  });
  const lists = [
    ['SONG', 'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
    ['SONG', 'ALL', 'MAJOR', 'MINOR', 'MAJOR PENTATONIC', 'MINOR PENTATONIC'],
    ['OFF', ...Array.from({ length: M.MAX_TRACKS }, (_, i) => 'TRACK ' + (i + 1))],
    ,,,,
    ['OFF', 'HIGH VOICE', 'MIDDLE VOICE', 'LOW VOICE'],
  ];
  M.INSERT_TYPES.push({
    name: 'PITCH FIX', kind: 'pitch', mix: 100,
    get help() { return /** @type {any} */ (window).S88L10n?.t('pitchfix-about') || S88L10n.t('ui-model-tune-one-voice-tip'); },
    params: [
      ['root', 'pitchfix-root'], ['scale', 'pitchfix-scale'], ['follow', 'pitchfix-follow'], ['speed', 'pitchfix-speed'],
      ['amount', 'pitchfix-amount'], ['ease', 'pitchfix-ease'], ['formant', 'pitchfix-formant'], ['singing', 'pitchfix-singing'],
    ].map(([id, said], i) => ({
      id, min: 0, max: lists[i] ? lists[i].length - 1 : 100, def: [0, 0, 0, 20, 85, 30, 50, 0][i],
      get label() { return /** @type {any} */ (window).S88L10n?.t(said) || (i ? id.toUpperCase() : S88L10n.t('ui-model-key-label')); },
      ...(lists[i] ? { list: lists[i] } : {}), ...(i === 2 || i === 7 ? { outside: true } : {}),
    })),
  });
  // (EARLY in sixteenths of a beat, src/stellate88/AdvanceNotice.h)
  M.INSERT_TYPES.push({
    name: 'ADVANCE NOTICE', kind: 'time', mix: 100,
    get help() { return /** @type {any} */ (window).S88L10n?.t('notice-about') || S88L10n.t('ui-model-advance-notice-tip'); },
    params: ['early', 'damage', 'water', 'tone', 'soft', 'level'].map((id, i) => ({
      id, min: i ? 0 : 1, max: i ? 100 : 64, def: [8, 55, 35, 50, 40, 50][i],
      get label() { return /** @type {any} */ (window).S88L10n?.t('notice-' + id) || id; },
    })),
  });
}
// Stable addresses for the song loader, which runs before the SPL reader.
{
  const names = ['Frequency', 'Gain', 'Width', 'Shape', 'Channel',
    'Threshold', 'Range', 'Attack', 'Release', 'Trigger'];
  const defaults = [0, 50, 30, 0, 0, 60, 50, 50, 50, 100];
  M.INSERT_TYPES.push({
    name: 'SURGICAL EQ', kind: 'filter', mix: 100, keyed: true,
    get help() { return /** @type {any} */ (window).S88L10n?.t('surgical-about') || S88L10n.t('ui-model-shape-eight-bands-independently-tip'); },
    params: Array.from({ length: M.INSERT_CAPACITY }, (_, k) => {
      if (k >= 92) return { id: 'slope' + (k - 91), label: S88L10n.t('ui-model-slope-value-label', { value: String((k - 91)) }),
        min: 0, max: 100, def: 0 };
      if (k === 91) return { id: 'zoom', label: S88L10n.t('ui-model-gain-scale-label'), min: 0, max: 100, def: 67 };
      if (k === 89 || k === 90) return { id: k === 89 ? 'freeze' : 'hold',
        label: k === 89 ? S88L10n.t('ui-model-freeze-label') : S88L10n.t('ui-model-peak-hold-label'), min: 0, max: 100, def: 0 };
      if (k === 88) return { id: 'trim', label: S88L10n.t('ui-model-output-trim-label'), min: 0, max: 100, def: 50 };
      if (k >= 80) return { id: 'bypass' + (k - 79), label: S88L10n.t('ui-model-bypass-value-label', { value: String((k - 79)) }),
        min: 0, max: 100, def: 0 };
      const b = Math.floor(k / 10), j = k % 10;
      return { id: names[j].toLowerCase() + (b + 1), label: names[j].toUpperCase() + ' ' + (b + 1),
        min: 0, max: 100, def: j ? defaults[j] : 6 + b * 12 };
    })
  });
}
// Each effect's SETTING cube (docs/CUBE.md, "Kernel cubes"): its three most musical settings, X, Y and Z, each
// 'id rule' and, where the engine reads its 0..100 as a quantity, 'scale low high unit' as an SPL control says it
// (the @insert SPL files and src/stellate88: Insert.cpp, Reverb.cpp, FxPack.cpp, FirEcho.cpp). The rule is the space the
// axis is even in: step (a list, a division: never between), oct (a cutoff, a rate: octaves), db (a drive, a level, a
// threshold: decibels), time (log time), decay (feedback as the repeats it takes to die away, log), slope (a ratio as
// 1 - 1/ratio), lin. No quantity: the setting's own 0..100, in %. An SPL effect says its own (`cube` in its program).
M.FX_CUBE = {
  'SURGICAL EQ': ['frequency1 oct exp 20 18000 Hz', 'gain1 db linear -18 18 dB', 'width1 oct exp 0.35 20 Q'],
  AQUARIUM: ['sink lin', 'bubbles lin', 'hunger lin'],
  'PITCH FIX': ['speed lin linear 0 400 ms', 'amount lin', 'formant lin linear -12 12 st'],
  MOTH: ['flutter lin', 'appetite lin', 'fray lin'],
  'ADVANCE NOTICE': ['early lin', 'damage lin', 'water lin'],
  WEATHER: ['wind lin', 'rain lin', 'fog lin'],
  'TRANCE GATE': ['rate step', 'depth lin', 'smooth lin'], CHOPPER: ['slice step', 'chance lin', 'reverse lin'],
  FILTER: ['cutoff oct exp 40 15521 Hz', 'res lin', 'depth lin linear 0 4 oct'],
  DRIVE: ['drive db linear 1 25 x', 'tone oct linear 800 16800 Hz', 'level db linear 0 1.6 x'],
  CRUSHER: ['bits lin', 'rate lin', 'tone oct linear 1000 18000 Hz'], AUTOPAN: ['rate step', 'depth lin', 'shape lin'],
  COMPRESSOR: ['threshold db linear -60 0 dB', 'ratio slope exp 1 20 :1', 'attack time exp 0.1 100 ms'],
  TRANSIENT: ['attack lin linear -100 100 %', 'sustain lin linear -100 100 %', 'speed time exp 0.5 2 x'],
  FUZZ: ['sustain lin', 'tone lin', 'mids lin'], DOUBLER: ['time time linear 10 45 ms', 'depth lin', 'spread lin'],
  'NOISE GATE': ['threshold db linear -80 0 dB', 'range db linear 0 80 dB', 'release time exp 5 2000 ms'],
  HARMONIZER: ['interval step', 'detune lin', 'spread lin'], VOCODER: ['formant lin', 'release lin', 'sibilance lin'],
  SPRING: ['length lin', 'drip lin', 'boing lin'], ROTARY: ['speed step', 'drive lin', 'spread lin'],
  WAH: ['position oct exp 250 3000 Hz', 'range lin', 'q lin linear 1.5 10.5 Q'],
  TREMOLO: ['rate oct exp 0.5 12 Hz', 'depth lin', 'mode step'],
  EXCITER: ['freq oct exp 1000 10000 Hz', 'drive db linear 3 30 x', 'amount lin linear 0 30 %'],
  FORMANT: ['vowel lin', 'size lin linear -6 6 st', 'res lin'],
  'DE-ESSER': ['freq oct exp 4000 10000 Hz', 'threshold db linear -50 0 dB', 'range db linear 0 24 dB'],
  'RING MOD': ['freq oct exp 30 3000 Hz', 'drift lin linear 0 100 cent', 'shape lin'], SPACE: ['mode step', 'width lin', 'tone lin'],
  TAPE: ['drive lin', 'wow lin', 'hiss lin'], RESONATOR: ['note step', 'feedback decay linear 50 99 %', 'damping lin'],
  'LO-FI': ['mode step', 'drive lin', 'tone lin linear -0.5 0.5 oct'], VINYL: ['wear lin', 'warp lin', 'speed step'],
  HALL: ['size lin', 'predelay lin', 'damping lin'], PLATE: ['decay lin', 'damping lin', 'predelay lin'], ROOM: ['size lin', 'damping lin', 'early lin'],
  GATED: ['gatetime lin', 'density lin', 'damping lin'], SHIMMER: ['size lin', 'shimmer lin', 'damping lin'], REVERSE: ['time lin', 'density lin', 'damping lin'],
  ECHO: ['time step', 'feedback decay linear 0 85 %', 'tone oct linear 1500 15500 Hz'],
  'PING-PONG': ['time step', 'feedback decay linear 0 85 %', 'spread lin'],
  'TAPE ECHO': ['time step', 'feedback decay linear 0 95 %', 'tone oct linear 1200 8200 Hz'],
  ENSEMBLE: ['rate lin', 'depth lin', 'width lin'], FLANGER: ['rate oct linear 0.05 3.05 Hz', 'depth lin linear 0.5 3.5 ms', 'feedback lin linear 0 90 %'],
  PHASER: ['rate lin', 'depth lin', 'feedback lin'], 'PING-PONG II': ['time step', 'decay lin', 'ball step'],
  'MAIL ECHO': ['time step', 'feedback lin', 'lost lin'], WIDER: ['width lin', 'time time linear 1 30 ms', 'tone oct linear 40 400 Hz'],
  'SPONSOR DUCK': ['depth db linear 0 30 dB', 'every step', 'fade time linear 5 200 ms'], 'LAUGH TRACK': ['crowd lin', 'chance lin', 'on step'],
  VHS: ['tracking lin', 'dropouts lin', 'tone oct linear 5000 14000 Hz'], 'AUTO-TALENT': ['retune lin', 'amount lin', 'key step'],
  SHOEBOX: ['size lin', 'swell lin', 'rise lin'], MULTIMODE: ['cutoff oct exp 20 20000 Hz', 'res lin', 'shape lin'],
  CONVOLVER: ['decay lin', 'pre lin', 'high lin'], 'FIR ECHO': ['delay step', 'feedback decay linear 0 99 %', 'level lin'],
  BBD: ['time lin', 'regen lin', 'depth lin'], 'HALL 16': ['size lin', 'time lin', 'high lin'], TANK: ['decay lin', 'damping lin', 'size lin'],
  CLOUD: ['time step', 'feedback lin', 'diffuse lin'], MULTIBAND: ['threshold lin', 'ratio lin', 'split lin'],
  LIMITER: ['input lin', 'ceiling lin', 'release lin'], 'FREQ SHIFT': ['shift lin', 'feedback lin', 'spread lin'],
  'DIODE CLIP': ['drive lin', 'tone lin', 'asym lin'], GRANULAR: ['position lin', 'size time exp 10 600 ms', 'density oct exp 1 200 Hz'], AMP: ['gain lin', 'middle lin', 'treble lin'],
  'POST OFFICE': ['round step', 'again lin', 'mistakes lin'],
};
// Each built-in insert's PICTURE (docs/PICTURES.md), where it can be measured: its kind, then each handle a setting's id and
// its role. The probe runs the insert's own port to the DSP-88's microcode (S88Micro.PORTED, written from its SPL twin,
// held to the C++ by tests/s88micro.cpp), so the picture is what the insert does; the handles are its twin's (the
// `handle` lines of ui/spl/effects; a|b, b's handle once b is set, as TREMOLO's SYNC takes over from its RATE). An
// insert not here keeps its SETTING cube as its face (docs/PICTURES.md).
M.FX_PICTURE = {
  ECHO: 'taps time across feedback up', 'PING-PONG': 'taps time across feedback up',
  FILTER: 'response cutoff across res up', WAH: 'response position across q up', EXCITER: 'response freq across amount up',
  FORMANT: 'response size across res up', 'LO-FI': 'response tone across',
  DRIVE: 'transfer drive across bite up', CRUSHER: 'transfer drive across bits up', COMPRESSOR: 'transfer threshold across ratio up', TAPE: 'transfer drive across',
  TREMOLO: 'cycle depth up rate|sync width', AUTOPAN: 'cycle depth up rate width',
  'TRANCE GATE': 'cycle rate width depth up',
  ENSEMBLE: 'cycle depth up rate width', FLANGER: 'cycle depth up rate width',
  DOUBLER: 'field spread width', WIDER: 'field width up',
};
// An insert the engine plays otherwise than its port, measured by the port that plays as it does. The ECHO insert is the
// machine echo synced (src/stellate88/Insert.cpp: its TIME a division, 1/16 to 1 BAR, at the song's tempo), which the
// machine echo's port, its TIME in ms, cannot be; PING-PONG's port is that echo synced, its repeats passed side to side.
M.FX_PICTURE_BY = { ECHO: 'PING-PONG' };
/** @type {InsertType} */ (M.INSERT_TYPES.find(x => x.name === 'COMPRESSOR')).keyed = true; // (section 35: a KEY: another track, a pad, a high-pass)
// ---- the MXA-88 desk (section 35): two GROUP buses; a kit pad's strip (inserts, EQ, level, pan, sends)
M.MAX_GROUPS = 4;
M.PAD_STRIP_DEFAULTS = () => ({ level: 100, pan: 0, sends: [0, 0, 0], sendPre: [0, 0, 0], inserts: [], eq: null });
// a pad's strip as it came (none, or every value at its default): the pad plays into its track as it always did
M.padStripPass = s => !s || ((s.level == null || s.level === 100) && !s.pan && !(s.sends || []).some(x => x) && !(s.inserts || []).some(x => x && x.type !== 'OFF') && M.eqFlat(s.eq));
M.eqFlat = e => !e || e.on === 0 || ((e.low == null || e.low === 64) && (e.mid == null || e.mid === 64) && (e.high == null || e.high === 64) && !(/** @type {number} */ (e.cut) > 0));
M.GROUP_DEFAULTS = k => ({ name: 'SUB ' + (k + 1), level: 80, pan: 0, vca: 100, out: 0, fbLoop: 0, sends: [0, 0, 0], sendPre: [0, 0, 0], mute: 0, solo: 0, inserts: [] });
/** the inserts a menu offers: not the empty one, not those that need more than a name, not one the engine only passes sound through (Insert.cpp) */
M.offeredInserts = () => M.INSERT_TYPES.filter(t => !t.idle && !['OFF', 'USER', 'CONVOLVER', 'VOCODER'].includes(t.name));
M.insert = o => { const t = M.INSERT_TYPES.find(x => x.name === ((o && o.type) || 'OFF')) || M.INSERT_TYPES[0];
  return Object.assign({ type: t.name, p: t.params.length ? t.params.map(q => q.def) : [50, 50, 50, 50], steps: 0xFFFF, mix: t.mix != null ? t.mix : 100, mode: 0, on: 1 }, o); };
// a track's single `insert` (songs before inserts were a list) as `inserts`: [it], or [] when it is OFF; in place
M.migrateInserts = t => {
  if (!t) return t;
  if (!Array.isArray(t.inserts)) t.inserts = t.insert && t.insert.type && t.insert.type !== 'OFF' ? [M.insert(t.insert)] : [];
  delete t.insert;
  return M.padInserts(t);
};
// a pad's single insert as a list too; in place
M.padInserts = t => {
  for (const kit of [t.kit, ...(t.sounds || []).map((/** @type {any} */ x) => x && x.kit)]) for (const p of kit || []) { // (and a pad's one)
    const st = p && p.strip;
    if (st && 'insert' in st) { if (!st.inserts) st.inserts = st.insert && st.insert.type !== 'OFF' ? [M.insert(st.insert)] : []; delete st.insert; }
  }
  return t;
};
// Mangles (MIDI generators and rewriters per track, in list order; docs/STELLATE88.md section 4). The engine's own
// table (src/stellate88/Mangles.cpp); tests/wasm.test.mjs checks they agree. kind 'gen' | 'rew'; modes: the track
// modes it works on; text: the mangle has a text field p.text (def, drums: its default on a drum track); params:
// p[id], min..max, def, list (the value is an index into it).
M.MANGLES = [
  {"name": "EUCLID", "kind": "gen", "modes": [0, 1, 3], "text": null, "params": [{"id": "steps", "label": S88L10n.t('ui-model-steps-label'), "min": 1, "max": 32, "def": 16, "help": S88L10n.t('ui-model-the-cycle-in-steps-it-can-tip')}, {"id": "hits", "label": S88L10n.t('ui-model-hits-label'), "min": 0, "max": 32, "def": 5, "help": S88L10n.t('ui-model-how-many-hits-spread-as-evenly-tip')}, {"id": "rot", "label": S88L10n.t('ui-model-rotate-label'), "min": 0, "max": 31, "def": 0, "help": S88L10n.t('ui-model-turn-the-pattern-tip')}, {"id": "note", "label": S88L10n.t('ui-model-note-label'), "min": 0, "max": 127, "def": 36, "help": S88L10n.t('ui-model-the-note-on-drums-36-pad-tip')}, {"id": "vel", "label": S88L10n.t('ui-model-velocity-label'), "min": 1, "max": 127, "def": 100, "help": S88L10n.t('ui-model-how-hard-tip')}, {"id": "accent", "label": S88L10n.t('ui-model-accent-label'), "min": 0, "max": 16, "def": 0, "help": S88L10n.t('ui-model-accent-every-nth-hit-0-none-tip')}, {"id": "len", "label": S88L10n.t('ui-model-length-label'), "min": 1, "max": 16, "def": 1, "help": S88L10n.t('ui-model-note-length-in-steps-tip')}], "help": S88L10n.t('ui-model-hits-spread-evenly-over-a-cycle-tip')},
  {"name": "GROOVE", "kind": "gen", "modes": [3], "text": {"def": "HOUSE", "drums": "HOUSE", "help": S88L10n.t('ui-model-a-genre-s-drums-its-lanes-tip')}, "params": [{"id": "K", "label": S88L10n.t('ui-model-kick-label'), "min": 0, "max": 15, "def": 0, "help": S88L10n.t('ui-model-the-pad-the-kick-lane-plays-tip')}, {"id": "S", "label": S88L10n.t('ui-model-snare-label'), "min": 0, "max": 15, "def": 1, "help": S88L10n.t('ui-model-the-pad-the-snare-lane-plays-tip')}, {"id": "C", "label": S88L10n.t('ui-model-clap-label'), "min": 0, "max": 15, "def": 4, "help": S88L10n.t('ui-model-the-pad-the-clap-lane-plays-tip')}, {"id": "H", "label": S88L10n.t('ui-model-hat-label'), "min": 0, "max": 15, "def": 2, "help": S88L10n.t('ui-model-the-pad-the-closed-hat-lane-tip')}, {"id": "O", "label": S88L10n.t('ui-model-open-hat-label'), "min": 0, "max": 15, "def": 3, "help": S88L10n.t('ui-model-the-pad-the-open-hat-lane-tip')}, {"id": "T", "label": S88L10n.t('ui-model-tom-label'), "min": 0, "max": 15, "def": 5, "help": S88L10n.t('ui-model-the-pad-the-tom-lane-plays-tip')}, {"id": "R", "label": S88L10n.t('ui-model-ride-label'), "min": 0, "max": 15, "def": 6, "help": S88L10n.t('ui-model-the-pad-the-ride-lane-plays-tip')}, {"id": "B", "label": S88L10n.t('ui-model-bell-label'), "min": 0, "max": 15, "def": 7, "help": S88L10n.t('ui-model-the-pad-the-bell-lane-plays-tip')}], "help": S88L10n.t('ui-model-a-genre-s-drum-lanes-kx-tip')},
  {"name": "ARP", "kind": "gen", "modes": [0, 1], "text": null, "params": [{"id": "mode", "label": S88L10n.t('ui-model-mode-label'), "min": 0, "max": 5, "def": 0, "list": ["UP", "DOWN", "UP-DOWN", "RANDOM", "ORDER", "CHORD"], "help": S88L10n.t('ui-model-the-order-it-plays-the-held-tip')}, {"id": "rate", "label": S88L10n.t('ui-model-rate-label'), "min": 0, "max": 4, "def": 1, "list": ["1/8", "1/16", "1/32", "1/8 T", "1/16 T"], "help": S88L10n.t('ui-model-how-fast-tip')}, {"id": "oct", "label": S88L10n.t('ui-model-octaves-label'), "min": 1, "max": 4, "def": 1, "help": S88L10n.t('ui-model-over-how-many-octaves-tip')}, {"id": "gate", "label": S88L10n.t('ui-model-gate-label'), "min": 5, "max": 100, "def": 60, "help": S88L10n.t('ui-model-note-length-of-a-step-tip')}, {"id": "latch", "label": S88L10n.t('ui-model-latch-label'), "min": 0, "max": 1, "def": 0, "list": ["OFF", "ON"], "help": S88L10n.t('ui-model-keep-playing-after-the-keys-are-tip')}], "help": S88L10n.t('ui-model-plays-the-notes-held-in-the-tip')},
  {"name": "PROGRESSION", "kind": "gen", "modes": [0, 1], "text": {"def": "SONG", "drums": "SONG", "help": S88L10n.t('ui-model-song-follows-the-chord-track-or-tip')}, "params": [{"id": "bars", "label": S88L10n.t('ui-model-bars-label'), "min": 1, "max": 8, "def": 2, "help": S88L10n.t('ui-model-bars-per-chord-your-own-text-tip')}, {"id": "style", "label": S88L10n.t('ui-model-style-label'), "min": 0, "max": 5, "def": 0, "list": ["BLOCK", "STAB", "OFFBEAT", "STRUM", "PAD", "ARP"], "help": S88L10n.t('ui-model-how-the-chords-are-played-tip')}, {"id": "low", "label": S88L10n.t('ui-model-low-note-label'), "min": 24, "max": 84, "def": 48, "help": S88L10n.t('ui-model-the-lowest-note-of-the-voicing-tip')}, {"id": "spread", "label": S88L10n.t('ui-model-spread-label'), "min": 0, "max": 2, "def": 0, "help": S88L10n.t('ui-model-open-the-voicing-by-octaves-tip')}, {"id": "vel", "label": S88L10n.t('ui-model-velocity-label'), "min": 1, "max": 127, "def": 90, "help": S88L10n.t('ui-model-how-hard-tip')}], "help": S88L10n.t('ui-model-writes-the-chords-of-a-progression-tip')},
  {"name": "ACID", "kind": "gen", "modes": [1], "text": null, "params": [{"id": "seed", "label": S88L10n.t('ui-model-seed-label'), "min": 1, "max": 999, "def": 1, "help": S88L10n.t('ui-model-a-new-number-a-new-line-tip')}, {"id": "steps", "label": S88L10n.t('ui-model-steps-label'), "min": 1, "max": 32, "def": 16, "help": S88L10n.t('ui-model-the-line-s-length-tip')}, {"id": "density", "label": S88L10n.t('ui-model-density-label'), "min": 0, "max": 100, "def": 65, "help": S88L10n.t('ui-model-of-steps-that-play-tip')}, {"id": "slide", "label": S88L10n.t('ui-model-slide-label'), "min": 0, "max": 100, "def": 25, "help": S88L10n.t('ui-model-of-notes-that-slide-in-tip')}, {"id": "accent", "label": S88L10n.t('ui-model-accent-label'), "min": 0, "max": 100, "def": 25, "help": S88L10n.t('ui-model-of-notes-accented-tip')}, {"id": "range", "label": S88L10n.t('ui-model-range-label'), "min": 1, "max": 3, "def": 1, "help": S88L10n.t('ui-model-octaves-tip')}, {"id": "lock", "label": S88L10n.t('ui-model-lock-label'), "min": 0, "max": 1, "def": 1, "list": ["OFF", "ON"], "help": S88L10n.t('ui-model-on-the-same-line-every-bar-tip')}, {"id": "note", "label": S88L10n.t('ui-model-root-label'), "min": 24, "max": 72, "def": 36, "help": S88L10n.t('ui-model-the-line-s-lowest-root-tip')}], "help": S88L10n.t('ui-model-an-acid-line-in-the-song-tip')},
  {"name": "THEME", "kind": "gen", "modes": [0, 1, 3], "text": {"def": "1-..5-..3-.21-..", "drums": "Kx...x...x...x...Hx.x.x.x.x.x.x.x.", "help": S88L10n.t('ui-model-a-stellate-theme-rest-hold-1-tip')}, "params": [{"id": "note", "label": S88L10n.t('ui-model-octave-note-label'), "min": 24, "max": 96, "def": 60, "help": S88L10n.t('ui-model-where-degree-1-sits-tip')}, {"id": "follow", "label": S88L10n.t('ui-model-follow-label'), "min": 0, "max": 2, "def": 0, "list": ["DEGREE", "SEMITONE", "NONE"], "help": S88L10n.t('ui-model-how-it-follows-the-chord-track-tip')}, {"id": "vel", "label": S88L10n.t('ui-model-velocity-label'), "min": 1, "max": 127, "def": 100, "help": S88L10n.t('ui-model-how-hard-tip')}, {"id": "len", "label": S88L10n.t('ui-model-gate-label'), "min": 10, "max": 100, "def": 90, "help": S88L10n.t('ui-model-note-length-of-its-steps-tip')}], "help": S88L10n.t('ui-model-plays-a-theme-in-the-stellate-tip')},
  {"name": "FOLLOW", "kind": "rew", "modes": [0, 1], "text": null, "params": [{"id": "how", "label": S88L10n.t('ui-model-how-label'), "min": 0, "max": 1, "def": 0, "list": ["DEGREE", "SEMITONE"], "help": S88L10n.t('ui-model-degree-move-in-the-scale-semitone-tip')}], "help": S88L10n.t('ui-model-transposes-notes-written-on-the-key-tip')},
  {"name": "SCALE", "kind": "rew", "modes": [0, 1], "text": null, "params": [{"id": "how", "label": S88L10n.t('ui-model-how-label'), "min": 0, "max": 1, "def": 0, "list": ["SNAP", "DROP"], "help": S88L10n.t('ui-model-notes-out-of-the-scale-moved-tip')}], "help": S88L10n.t('ui-model-keeps-notes-in-the-song-s-tip')},
  {"name": "CHORD", "kind": "rew", "modes": [0], "text": null, "params": [{"id": "kind", "label": S88L10n.t('ui-model-kind-label'), "min": 0, "max": 7, "def": 0, "list": ["TRIAD", "SEVENTH", "SUS", "OPEN", "OCTAVE", "POWER", "SIXTH", "NINTH"], "help": S88L10n.t('ui-model-the-chord-built-on-each-note-tip')}, {"id": "inversion", "label": S88L10n.t('ui-model-inversion-label'), "min": 0, "max": 3, "def": 0, "help": S88L10n.t('ui-model-the-lowest-tones-moved-up-an-tip')}, {"id": "spread", "label": S88L10n.t('ui-model-spread-label'), "min": 0, "max": 2, "def": 0, "help": S88L10n.t('ui-model-open-the-chord-by-octaves-tip')}], "help": S88L10n.t('ui-model-makes-every-note-a-chord-tip')},
  {"name": "HARMONY", "kind": "rew", "modes": [0], "text": null, "params": [{"id": "interval", "label": S88L10n.t('ui-model-interval-label'), "min": 0, "max": 9, "def": 5, "list": ["-OCT", "-6TH", "-5TH", "-4TH", "-3RD", "+3RD", "+4TH", "+5TH", "+6TH", "+OCT"], "help": S88L10n.t('ui-model-a-second-voice-in-scale-degrees-tip')}, {"id": "chance", "label": S88L10n.t('ui-model-chance-label'), "min": 0, "max": 100, "def": 100, "help": S88L10n.t('ui-model-of-notes-harmonised-tip')}], "help": S88L10n.t('ui-model-adds-a-harmony-in-the-scale-tip')},
  {"name": "STRUM", "kind": "rew", "modes": [0], "text": null, "params": [{"id": "time", "label": S88L10n.t('ui-model-time-ms-label'), "min": 0, "max": 120, "def": 25, "help": S88L10n.t('ui-model-between-strings-tip')}, {"id": "dir", "label": S88L10n.t('ui-model-direction-label'), "min": 0, "max": 2, "def": 0, "list": ["DOWN", "UP", "ALTERNATE"], "help": S88L10n.t('ui-model-low-to-high-high-to-low-tip')}], "help": S88L10n.t('ui-model-spreads-a-chord-s-notes-like-tip')},
  {"name": "OCTAVE", "kind": "rew", "modes": [0, 1], "text": null, "params": [{"id": "chance", "label": S88L10n.t('ui-model-chance-label'), "min": 0, "max": 100, "def": 50, "help": S88L10n.t('ui-model-of-notes-moved-tip')}, {"id": "range", "label": S88L10n.t('ui-model-range-label'), "min": -2, "max": 2, "def": 1, "help": S88L10n.t('ui-model-by-how-many-octaves-0-up-tip')}], "help": S88L10n.t('ui-model-moves-notes-by-octaves-at-random-tip')},
  {"name": "SLIDE", "kind": "rew", "modes": [1], "text": null, "params": [{"id": "slide", "label": S88L10n.t('ui-model-slide-label'), "min": 0, "max": 100, "def": 30, "help": S88L10n.t('ui-model-of-notes-that-slide-in-tip')}, {"id": "accent", "label": S88L10n.t('ui-model-accent-label'), "min": 0, "max": 100, "def": 25, "help": S88L10n.t('ui-model-of-notes-accented-tip')}], "help": S88L10n.t('ui-model-adds-acid-slides-and-accents-tip')},
  {"name": "VELOCITY", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "curve", "label": S88L10n.t('ui-model-curve-label'), "min": -100, "max": 100, "def": 0, "help": S88L10n.t('ui-model-softer-or-harder-tip')}, {"id": "every", "label": S88L10n.t('ui-model-accent-every-label'), "min": 0, "max": 16, "def": 4, "help": S88L10n.t('ui-model-accent-the-notes-on-every-nth-tip')}, {"id": "amount", "label": S88L10n.t('ui-model-accent-label'), "min": 0, "max": 60, "def": 20, "help": S88L10n.t('ui-model-how-much-louder-an-accent-is-tip')}, {"id": "random", "label": S88L10n.t('ui-model-random-label'), "min": 0, "max": 100, "def": 0, "help": S88L10n.t('ui-model-of-random-variation-tip')}], "help": S88L10n.t('ui-model-shapes-how-hard-notes-play-tip')},
  {"name": "HUMANIZE", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "time", "label": S88L10n.t('ui-model-time-ms-label'), "min": 0, "max": 40, "def": 8, "help": S88L10n.t('ui-model-early-or-late-at-most-tip')}, {"id": "vel", "label": S88L10n.t('ui-model-velocity-label-2'), "min": 0, "max": 50, "def": 10, "help": S88L10n.t('ui-model-softer-or-harder-at-most-tip')}], "help": S88L10n.t('ui-model-plays-a-little-like-a-person-tip')},
  {"name": "THIN", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "chance", "label": S88L10n.t('ui-model-chance-label'), "min": 0, "max": 100, "def": 30, "help": S88L10n.t('ui-model-of-notes-dropped-tip')}, {"id": "keep", "label": S88L10n.t('ui-model-keep-beats-label'), "min": 0, "max": 1, "def": 1, "list": ["OFF", "ON"], "help": S88L10n.t('ui-model-never-drop-a-note-on-the-tip')}], "help": S88L10n.t('ui-model-drops-notes-at-random-tip')},
  {"name": "ROLL", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "chance", "label": S88L10n.t('ui-model-chance-label'), "min": 0, "max": 100, "def": 25, "help": S88L10n.t('ui-model-of-notes-rolled-tip')}, {"id": "count", "label": S88L10n.t('ui-model-count-label'), "min": 2, "max": 8, "def": 3, "help": S88L10n.t('ui-model-hits-in-a-step-tip')}, {"id": "decay", "label": S88L10n.t('ui-model-decay-label'), "min": 0, "max": 100, "def": 30, "help": S88L10n.t('ui-model-each-hit-softer-by-tip')}], "help": S88L10n.t('ui-model-turns-notes-into-rolls-tip')},
  {"name": "ECHO", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "time", "label": S88L10n.t('ui-model-time-label'), "min": 0, "max": 8, "def": 3, "list": ["1/16", "1/8 T", "1/8", "1/8 DOT", "1/4 T", "1/4", "1/4 DOT", "1/2", "1 BAR"], "help": S88L10n.t('ui-model-between-repeats-tip')}, {"id": "repeats", "label": S88L10n.t('ui-model-repeats-label'), "min": 1, "max": 8, "def": 2, "help": S88L10n.t('ui-model-how-many-tip')}, {"id": "decay", "label": S88L10n.t('ui-model-decay-label'), "min": 0, "max": 100, "def": 40, "help": S88L10n.t('ui-model-each-repeat-softer-by-tip')}, {"id": "pitch", "label": S88L10n.t('ui-model-pitch-label'), "min": -12, "max": 12, "def": 0, "help": S88L10n.t('ui-model-semitones-per-repeat-tip')}], "help": S88L10n.t('ui-model-repeats-notes-as-midi-tip')},
  {"name": "DEVELOP", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "word", "label": S88L10n.t('ui-model-word-label'), "min": 0, "max": 31, "def": 0, "list": ["AGAIN", "UP", "SLOW", "HEAD", "FLIPPED", "BACKWARDS", "OCTAVES", "BUSIER", "SPARSER", "HALF", "PEDAL", "WALKS", "EIGHTHS", "GROWS", "LANDS", "CARRIES", "ANSWER", "SHORTER", "LATER", "LONGER", "DOUBLED", "PICKUP", "NO PICK", "PADS", "RINGS", "CHUGS", "PICKS", "HATS", "RIDE", "FILL", "STOPS", "OUT"], "help": S88L10n.t('ui-model-what-happens-to-the-bar-the-tip')}, {"id": "every", "label": S88L10n.t('ui-model-every-label'), "min": 1, "max": 16, "def": 4, "help": S88L10n.t('ui-model-a-cycle-of-this-many-bars-tip')}, {"id": "on", "label": S88L10n.t('ui-model-on-bar-label'), "min": 1, "max": 16, "def": 4, "help": S88L10n.t('ui-model-the-bar-of-the-cycle-it-tip')}], "help": S88L10n.t('ui-model-develops-the-bar-the-way-the-tip')},
  {"name": "JOIN", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "gap", "label": S88L10n.t('ui-model-gap-label'), "min": 0, "max": 8, "def": 1, "help": S88L10n.t('ui-model-join-notes-at-most-this-many-tip')}, {"id": "pitch", "label": S88L10n.t('ui-model-pitch-label'), "min": 0, "max": 2, "def": 0, "list": ["SAME", "NEAR", "ANY"], "help": S88L10n.t('ui-model-which-notes-join-the-same-pitch-tip')}, {"id": "vel", "label": S88L10n.t('ui-model-velocity-label'), "min": 0, "max": 1, "def": 0, "list": ["FIRST", "LOUDEST"], "help": S88L10n.t('ui-model-the-joined-note-s-velocity-tip')}], "help": S88L10n.t('ui-model-ties-repeated-or-neighbouring-notes-into-tip')},
  {"name": "SPLIT", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "how", "label": S88L10n.t('ui-model-how-label'), "min": 0, "max": 1, "def": 0, "list": ["COUNT", "GRID"], "help": S88L10n.t('ui-model-into-a-count-of-pieces-or-tip')}, {"id": "count", "label": S88L10n.t('ui-model-count-label'), "min": 2, "max": 8, "def": 2, "help": S88L10n.t('ui-model-pieces-per-note-tip')}, {"id": "shape", "label": S88L10n.t('ui-model-velocity-label'), "min": 0, "max": 3, "def": 0, "list": ["FLAT", "FALLING", "RISING", "ACCENT FIRST"], "help": S88L10n.t('ui-model-the-pieces-velocities-tip')}, {"id": "gate", "label": S88L10n.t('ui-model-gate-label'), "min": 10, "max": 100, "def": 80, "help": S88L10n.t('ui-model-each-piece-s-length-tip')}], "help": S88L10n.t('ui-model-divides-each-note-into-repeats-tip')},
  {"name": "USER", "kind": "rew", "modes": [0, 1, 3], "text": null, "params": [{"id": "k1", "label": S88L10n.t('ui-model-k1-label'), "min": 0, "max": 127, "def": 64, "help": S88L10n.t('ui-model-the-design-s-first-setting-tip')}, {"id": "k2", "label": S88L10n.t('ui-model-k2-label'), "min": 0, "max": 127, "def": 64, "help": S88L10n.t('ui-model-the-design-s-second-setting-tip')}, {"id": "k3", "label": S88L10n.t('ui-model-k3-label'), "min": 0, "max": 127, "def": 64, "help": S88L10n.t('ui-model-the-design-s-third-setting-tip')}, {"id": "k4", "label": S88L10n.t('ui-model-k4-label'), "min": 0, "max": 127, "def": 64, "help": S88L10n.t('ui-model-the-design-s-fourth-setting-tip')}], "help": S88L10n.t('ui-model-a-mangle-of-your-own-made-tip')}
];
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
// override any of it. The JSON stores names (an index loads too; an older song's AUTO REMIX loads as AUTO).
// Generated from ui/transitions by tools/spl_transitions.mjs
M.TX_OPS = ["STUTTER","SLOWDOWN","SPEEDUP","HALF","DOUBLE","REVERSE","SHUFFLE","SCRATCH","GATE","BUILD","ECHOOUT","FILTERDROP","PICKUP","AUTO","CHOPPER","SPLICER","DRY","REST"];
M.TRANSITIONS = [
  {"name":"STUTTER","icon":"rx:STUTTER","pad":"rx:STUTTER","colour":"t0","tip":S88L10n.t('transition-stutter-tip'),"op":"STUTTER"},
  {"name":"SLOWDOWN","icon":"rx:SLOWDOWN","pad":"rx:SLOWDOWN","colour":"t4","tip":S88L10n.t('transition-slowdown-tip'),"op":"SLOWDOWN"},
  {"name":"SPEED UP","icon":"rx:SPEED UP","pad":"rx:SPEED UP","colour":"t1","tip":S88L10n.t('transition-speed-up-tip'),"op":"SPEEDUP"},
  {"name":"HALF TIME","icon":"rx:HALF TIME","pad":"rx:HALF TIME","colour":"t5","tip":S88L10n.t('transition-half-time-tip'),"op":"HALF"},
  {"name":"DOUBLE TIME","icon":"rx:DOUBLE TIME","pad":"rx:DOUBLE TIME","colour":"t2","tip":S88L10n.t('transition-double-time-tip'),"op":"DOUBLE"},
  {"name":"REVERSE","icon":"rx:REVERSE","pad":"rx:REVERSE","colour":"t6","tip":S88L10n.t('transition-reverse-tip'),"op":"REVERSE"},
  {"name":"SHUFFLE","icon":"rx:SHUFFLE","pad":"rx:SHUFFLE","colour":"t3","tip":S88L10n.t('transition-shuffle-tip'),"op":"SHUFFLE"},
  {"name":"SCRATCH","icon":"rx:SCRATCH","pad":"rx:SCRATCH","colour":"t7","tip":S88L10n.t('transition-scratch-tip'),"op":"SCRATCH"},
  {"name":"GATE","icon":"rx:GATE","pad":"rx:GATE","colour":"t3","tip":S88L10n.t('transition-gate-tip'),"op":"GATE"},
  {"name":"BUILD","icon":"rx:BUILD","pad":"rx:BUILD","colour":"t1","tip":S88L10n.t('transition-build-tip'),"op":"BUILD"},
  {"name":"ECHO OUT","icon":"rx:ECHO OUT","pad":"rx:ECHO OUT","colour":"t4","tip":S88L10n.t('transition-echo-out-tip'),"op":"ECHOOUT"},
  {"name":"FILTER DROP","icon":"rx:FILTER DROP","pad":"rx:FILTER DROP","colour":"t5","tip":S88L10n.t('transition-filter-drop-tip'),"op":"FILTERDROP"},
  {"name":"PICKUP","icon":"rx:PICKUP","pad":"rx:PICKUP","colour":"t6","tip":S88L10n.t('transition-pickup-tip'),"op":"PICKUP"},
  {"name":"AUTO","icon":"rx:AUTO REMIX","pad":"rx:AUTO REMIX","colour":"plus","tip":S88L10n.t('transition-auto-tip'),"op":"AUTO"},
  {"name":"CHOPPER","icon":"rx:CHOPPER","pad":"rx:CHOPPER","colour":"t0","tip":S88L10n.t('transition-chopper-tip'),"op":"CHOPPER"},
  {"name":"SPLICER","icon":"rx:SPLICER","pad":"rx:SPLICER","colour":"t2","tip":S88L10n.t('transition-splicer-tip'),"op":"SPLICER"},
  {"name":"BRAKE","icon":"rx:BRAKE","pad":"rx:BRAKE","colour":"t4","tip":S88L10n.t('transition-brake-tip')},
  {"name":"BOUNCE","icon":"rx:BOUNCE","pad":"rx:BOUNCE","colour":"t2","tip":S88L10n.t('transition-bounce-tip')},
  {"name":"BACKSPIN","icon":"rx:BACKSPIN","pad":"rx:BACKSPIN","colour":"t6","tip":S88L10n.t('transition-backspin-tip')},
  {"name":"VAPOUR","icon":"rx:VAPOUR","pad":"rx:VAPOUR","colour":"t5","tip":S88L10n.t('transition-vapour-tip')},
  {"name":"TRIPWIRE","icon":"rx:TRIPWIRE","pad":"rx:TRIPWIRE","colour":"t0","tip":S88L10n.t('transition-tripwire-tip')},
  {"name":"RATCHET","icon":"rx:RATCHET","pad":"rx:RATCHET","colour":"t1","tip":S88L10n.t('transition-ratchet-tip')},
  {"name":"TAKEOFF","icon":"rx:TAKEOFF","pad":"rx:TAKEOFF","colour":"t3","tip":S88L10n.t('transition-takeoff-tip')},
  {"name":"BREATH","icon":"rx:BREATH","pad":"rx:BREATH","colour":"t7","tip":S88L10n.t('transition-breath-tip')},
  {"name":"DROPIFY","icon":"rx:BUILD","pad":"rx:BUILD","colour":"t1","tip":S88L10n.t('transition-dropify-tip')},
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
M.EQ_PARAMS = [{ id: 'eqLow', name: S88L10n.t('ui-model-eq-low-label'), key: 'low', def: 64 }, { id: 'eqMid', name: S88L10n.t('ui-model-eq-mid-label'), key: 'mid', def: 64 },
  { id: 'eqMidF', name: S88L10n.t('ui-model-eq-mid-freq-label'), key: 'midF', def: 55 }, { id: 'eqHigh', name: S88L10n.t('ui-model-eq-high-label'), key: 'high', def: 64 }];
const eqParams = (/** @type {number} */ t) => M.EQ_PARAMS.forEach(q => M.PARAMS.push({ id: 't' + (t + 1) + '_' + q.id, name: 'T' + (t + 1) + ' ' + q.name, min: 0, max: 127, def: q.def, track: t, at: ['eq', q.key] }));
for (let t = 0; t < M.LEGACY_TRACKS; ++t) { stripParams(t); eqParams(t); }
M.PARAMS.push({ id: 'master', name: 'MASTER', min: 0, max: 100, def: 85, at: ['master'] });
for (let k = 0; k < M.LEGACY_FX; ++k) M.PARAMS.push({ id: 'return' + 'ABCDEFGH'[k], name: 'RETURN ' + 'ABCDEFGH'[k], min: 0, max: 100, def: 0, at: ['fx', k, 'ret'] });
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
// (section 35) each GROUP's LEVEL, PAN, SEND A..C, then the master EQ's LOW, MID, MID FREQ, HIGH
M.GROUP_PARAMS = [{ id: 'level', name: 'LEVEL', min: 0, max: 100, def: 80, at: ['level'] }, { id: 'pan', name: 'PAN', min: -100, max: 100, def: 0, at: ['pan'] },
  { id: 'sendA', name: 'SEND A', min: 0, max: 100, def: 0, at: ['sends', 0] }, { id: 'sendB', name: 'SEND B', min: 0, max: 100, def: 0, at: ['sends', 1] }, { id: 'sendC', name: 'SEND C', min: 0, max: 100, def: 0, at: ['sends', 2] }];
for (let g = 0; g < M.MAX_GROUPS; ++g) M.GROUP_PARAMS.forEach(q => M.PARAMS.push({ id: 'g' + (g + 1) + '_' + q.id, name: 'GROUP ' + (g + 1) + ' ' + q.name, min: q.min, max: q.max, def: q.def, group: g, at: ['groups', g].concat(q.at) }));
M.EQ_PARAMS.forEach(q => M.PARAMS.push({ id: 'masterEq' + q.id.slice(2), name: 'MASTER ' + q.name, min: 0, max: 127, def: q.def, at: ['mix', 'eq', q.key] }));
M.NUM_LEGACY_PARAMS = M.PARAMS.length; // 273: preserved verbatim for pre-merge WASM compatibility
// Extended tracks (17..32), FX returns (D..H), and Group VCA gains appended after legacy indices 0..272
for (let t = M.LEGACY_TRACKS; t < M.MAX_TRACKS; ++t) { stripParams(t); eqParams(t); }
for (let k = M.LEGACY_FX; k < M.MAX_FX; ++k) M.PARAMS.push({ id: 'return' + 'ABCDEFGH'[k], name: 'RETURN ' + 'ABCDEFGH'[k], min: 0, max: 100, def: 0, at: ['fx', k, 'ret'] });
for (let g = 0; g < M.MAX_GROUPS; ++g) M.PARAMS.push({ id: 'g' + (g + 1) + '_vca', name: 'GROUP ' + (g + 1) + ' VCA', min: 0, max: 200, def: 100, group: g, at: ['groups', g, 'vca'] });
M.NUM_PARAMS = M.PARAMS.length;
for (let t = 0; t < M.MAX_TRACKS; ++t) M.PARAMS.push({ id: 't' + (t + 1) + '_mute', name: 'T' + (t + 1) + ' MUTE', min: 0, max: 1, def: 0, track: t, at: ['mute'], perform: true });
// by id ('t3_cutoff', 'master'), or by track and key as the perform page names them (t -1: the master's)
/** @type {Record<string, string>} */
const PERFORM_KEYS = { LEVEL: 'level', PAN: 'pan', CUTOFF: 'cutoff', RES: 'res', DRIVE: 'drive', ENV: 'env', DECAY: 'decay', AGE: 'age', SENDA: 'sendA', SENDB: 'sendB', SENDC: 'sendC', MUTE: 'mute',
  MASTER: 'master', RETURNA: 'returnA', RETURNB: 'returnB', RETURNC: 'returnC', STUTTER: 'stutter', STUTTERLEN: 'stutterLen',
  REMIXMODE: 'remixMode', REMIXLEN: 'remixLen', REMIXMIX: 'remixMix', EQLO: 'eqLow', EQMID: 'eqMid', EQMIDF: 'eqMidF', EQHI: 'eqHigh' };
M.paramIndex = (a, key) => {
  if (typeof a === 'string') return M.PARAMS.findIndex(q => q.id === a);
  const k = PERFORM_KEYS[String(key).toUpperCase().replace(/[^A-Z]/g, '')] || key;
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
M.octave = (s, tr) => { s ||= M.song; return s && (s.tuning || tr && tr.tuning) && M.octaveOf ? M.octaveOf(s, tr) : null; };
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
  const sc = M.scaleSteps(st.scale) || M.SCALES.MAJOR; if (sc.length < 7) return [root, root + 7];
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
  STRUCK: { pos: 64, posY: 64, posZ: 64, damp: 50, snap: 50, cons: 0 }, NET: { pos: 0, posY: 0, posZ: 0 },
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
// sings CUBE: the song's load (schema.js S.migrate) and the engine's (Model.cpp opFrom) say so before these fill in
// a new singer's BREATH (docs/VOICE.md 6.1): SUNG's middle, breathy (a song without it sings it at 0, as it did)
M.SING_BREATH = 50;
M.SING_DEFAULTS = { engine: 6, glottis: 0, len: 0, rd: 0.8, effort: 50, singRing: 15, open: 0, tongue: 0, nasal: 0, growl: 0, fry: 0, vibRate: 5.5, vibDelay: 250,
  vibReg: 60, style: 0, scoop: 15, overshoot: 40, diction: 50, legato: 50, just: 0, scatter: 40, spread: 20, blend: 50, stage: 40, inhale: 0, whistle: 0, wharm: 8, shape: 50, vsq: 0 };
// THE SINGER's (engine 6, docs/SINGER.md "In the engine") as she was recorded: what moves her is set from here. CONS is how
// far her consonants lead the beat, RING the air over 7.5 kHz: 100 is as much as there is in her voice under it, and without it she is not breathy. PHRASING is how
// much of a singer's own time, slides, vibrato and level she brings to the notes; whose (phraseAs) goes with the genre
M.SINGER_DEFAULTS = { engine: 6, voiceType: 2, choir: 1, harmony: 0, breath: 50, effort: 50, singRing: 100, cons: 50, vel: 50, vibRate: 5.5, vibDelay: 500, phrasing: 80 };
// There are two of them, a woman and a man, each with a card (ui/cards). The voice type says who sings: a tenor's throat or a
// longer one is his (singsLow in src/stellate88/Model.h is the same)
M.singsLow = o => (M.VOICE_LEN[o.voiceType ?? 1] || 17.5) >= 16;
/** a singer at rest: hers, or his, who has no RING @param {boolean} [his] @returns {Record<string, number>} */
M.singerRest = his => ({ ...M.SINGER_DEFAULTS, ...(his ? { voiceType: 1, singRing: 0 } : {}) });
/** the operator THE SINGERs sing, of a patch's (Model.h, singerOf): one of them, or a group @returns {any} */
M.singerOf = patch => (patch?.ops || []).find((/** @type {any} */ o) => o?.type === 'VOICE' && o.engine === M.SINGER_DEFAULTS.engine && !((o.seng?.[0] ?? -1) >= 0));
/** is he in it, alone or in a group? (his card is brought when a song first has him) @returns {boolean} */
M.hasMan = tr => [tr, ...(tr?.sounds || [])].some((/** @type {any} */ s) => { const o = M.singerOf(s?.patch); return !!o && (M.singsLow(o) || (!!o.mixed && o.choir > 1)); });
/** who sings a track: 'woman', 'man' or '' */
M.singerOn = tr => { const o = M.singerOf(tr?.patch) || (tr?.sounds || []).map((/** @type {any} */ s) => M.singerOf(s?.patch)).find(Boolean); return !o ? '' : M.singsLow(o) ? 'man' : 'woman'; };
/** is a part his, by its voice type and its notes? A tenor's or a bass's is, unless most of it lies outside D2 to E4, where
 * his tunes lie: then it is hers @param {number | undefined} voiceType @param {number[]} notes */
M.isHis = (voiceType, notes) => M.singsLow({ voiceType }) && notes.filter(n => n >= 38 && n <= 64).length * 2 >= notes.length;
// WHO SUNG IS, for a woman's part and for a man's: 5 the old voice, 6 THE SINGER. This line is the switch (docs/SINGER.md, "The
// switch"): with 6 the genres that one person sings, the songs whose scripts ask for `voice.sung`, and a new VOICE (a woman) are
// hers and his. After it: node tools/make_songs.js
M.SUNG = { woman: 6, man: 6 };
/** is a woman's part THE SINGER's, or, with his, a man's? */
M.sungIsNew = (his = false) => M.SUNG[his ? 'man' : 'woman'] === M.SINGER_DEFAULTS.engine;
/** a sound's VOICE operators sung by her, or by him, as they are at rest. as: whose way of phrasing (M.band.PHRASINGS) */
M.giveHer = (patch, as = 1, his = false) => {
  for (const o of patch.ops || []) if (o && o.type === 'VOICE') {
    const voiceType = M.singsLow(o) === his ? o.voiceType ?? 1 : his ? 1 : 2;
    Object.assign(o, M.singerRest(his), { phraseAs: as, voiceType }); delete o.style; delete o.seng;
  }
  patch.speech = Object.assign({}, patch.speech, { vib: 0, glide: 0 });
  patch.filter = 0;
  return patch;
};
// (the singers' COARSE and FINE, singCoarse and singFine, are not among them: missing is 0, and no song is written with them
// until they move)
M.op = o => Object.assign({ type: 'OFF', wave: 0, pos: 0, ratio: 3, fine: 0, fixed: 0, hz: 440, level: 100, fb: 0, unison: 1, detune: 12, pan: 0, pw: 50,
  bend: 0, sample: '', rrMode: 1, slice: -1, start: 0, rev: 0, keytrack: 1, vel: 50, vowel: 0, cons: 100, breath: 0, env: env(2, 400, 80, 300),
  table: 'SAW', posY: 0, posZ: 0, morph: M.morph(), damp: 40, snap: 50, choir: 1, harmony: 0, voiceType: 1, ...M.SING_DEFAULTS,
  sub: 0, dens: 50, pmod: 100, partials: [100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, o && o.type ? M.opTypeDefaults(o.type) : {}, o,
  o && o.morph ? { morph: M.morph(o.morph) } : {});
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
  p.ops = (o && o.ops || []).map(M.op); while (p.ops.length < 4) p.ops.push(M.op({}));
  M.cubeOps(p); // (docs/CUBE.md: an OSC's plain and combined waves, and a PD operator, are shapes of the one oscillator)
  M.opChainsV4(p, false); // (a sound kept before version 4 with a MANGLE operator: its chain on the operator it acted on)
  p.lfo = (o && o.lfo || []).slice(0, M.NUM_LFOS).map(lfo); while (p.lfo.length < M.NUM_LFOS) p.lfo.push(lfo(p.lfo.length === 1 ? { shape: 7, rate: 30 } : {}));
  p.mod = (o && o.mod || []).slice(0, M.MAX_ROUTES).map(route); while (p.mod.length < 6) p.mod.push(route());
  return p;
};
// an LFO: div (section 31; an older song's `sync` read as its division and dropped), depth (LFO n AMOUNT's base), glide,
// steps (DRAWN's drawn table, 16 or 32 steps -100..100; none: the old drawn curve), phase (degrees; absent, 0)
/** @param {Init} [o] @returns {Lfo} */
function lfo(o) {
  const l = /** @type {Lfo} */ (Object.assign({ shape: 0, rate: 50, div: 0, delay: 0, retrig: 1, uni: 0, depth: 100, glide: 0, steps: [], table: 'LFO SHAPES', pos: 0, posY: 0, posZ: 0 }, o)); // (table, pos, posY: a CUBE LFO's set and where it stands, docs/CUBE.md)
  if (o && o.div == null && o.sync != null) l.div = M.lfoDivOfSync(o.sync);
  delete l.sync;
  l.steps = Array.isArray(l.steps) ? l.steps.slice(0, 32) : [];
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
  const r = await fetch('banks/' + file + '.bin?rom=' + PARTS?.stamp, { cache: 'force-cache' });
  if (!r.ok || !r.body) throw Error(S88L10n.t('ui-model-banks-file-status-error', { file: String(file), status: String(r.status) }));
  const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if (b.byteLength !== size) throw Error(S88L10n.t('ui-model-banks-file-is-not-whole-error', { file: String(file) }));
  return undone(b);
}
const packed = () => !!PARTS && typeof DecompressionStream === 'function';
// The worklet, waveform display and offline renderer use the same indexes.
const indexes=/** @type {Map<string, Promise<string>>} */ (new Map());
M.bankIndex=(file,base='')=>{
  const read=()=>fetch(base+file).then(r=>{if (!r.ok) throw Error(file+': '+r.status); return r.text();});
  if (base || !window.S88Web || window.S88Web.native) return read();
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
  throw new Error(S88L10n.t('ui-model-a-bank-has-no-data-error'));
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
  if (base || !window.S88Web || window.S88Web.native) return read();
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
M.loadLibrary = async (base = '') => {
  // (on the native machine the sound chips load their own, a line of the machine's: this is the screen's copy)
  const native = !!(window.S88Web && window.S88Web.native);
  BOOT.begin('samples', native ? S88L10n.t('ui-model-samples-cpu-a-label') : S88L10n.t('ui-model-sample-rom-label'));
  let lib = /** @type {BankFile | null} */ (null);
  try {
    const meta = /** @type {SampleMeta[]} */ (JSON.parse(await M.bankIndex('samples.json',base)));
    const bank = lib = await M.bank('samples', base), { bytes } = bank;
    BOOT.set('samples', { bytes });
    M.samples = meta.filter(m => (m.offset + m.len) * 2 <= bytes).map(m => M.recording({ ...m, slices: null }, async () => floats16(await bank.read(m.offset * 2, m.len * 2))));
  } catch (e) { M.samples = []; BOOT.fail('samples', 'The sample library (samples.wav) could not be read: ' + (e && /** @type {any} */ (e).message || e), 'Sounds made from samples will be silent. Reinstall, or reload to try again.'); }
  if (!M.samples.length) M.samples.push(synthSample('BLIP', 60, 0.3));
  else { const { bytes } = /** @type {BankFile} */ (lib); BOOT.done('samples', M.bytesText(bytes) + ', ' + M.samples.length + ' SAMPLES', { bytes, count: M.samples.length }); }
  await M.loadTables(base);
  M.libraryLoaded = true;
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

// ======================================================================= wavetables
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
// wavetable sets: { name, cat, frames: [Float32Array(256)] }. The ROM from tables.json + tables.wav, or the
// built-in SAW, SQUARE and DRAWN sets; a song's own (song.tables, base64 int8 frames) are found by name first.
M.TABLE_ROM = ['SAW', 'SQUARE', 'DRAWN'].map((name, k) => ({ name, cat: 'BASIC', dims: [8, 1, 1], frames: M.tables.slice(k * 8, k * 8 + 8) }));
// (docs/CUBE.md) the generated sets: frames the oscillator works out (exact at any pitch). X is the shape, Y a setting of
// it (a pulse's width, a PD wave's DCW). Their frames here are pictures (each shape at Y's two ends: dims [shapes, 2, 1]);
// and LFO SHAPES, the row a CUBE LFO starts from. Tables.cpp's builtinTableRom makes the same
// NOISE is a meta cube: a generator (noise) at one end, a wave at the other, and both between
M.GEN = { BASICS: ['SINE', 'TRIANGLE', 'SAW', 'PULSE'], COMBINED: ['TRI&SAW', 'PULSE&SAW', 'PULSE&TRI', 'PULSE&TRI&SAW'], PD: M.PD_SHAPES, NOISE: ['NOISE', 'WAVE'] };
// whether a sound plays from the sample or wavetable ROMs (38 MB): the generated sets (GEN: BASICS, which the old
// oscillators became, and the rest) are the engine's own, so a phone studio using only those opens without a download
M.needsBanks = (/** @type {{ops?: {type: string, table?: string}[]} | null | undefined} */ p) => !!(p && p.ops && p.ops.some(o => ['SAMPLE', 'GRAIN', 'VECTOR'].includes(o.type) || (o.type === 'TABLE' && !(String(o.table) in M.GEN))));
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
M.loadTables = async (base = '') => {
  BOOT.begin('tables', window.S88Web && window.S88Web.native ? S88L10n.t('ui-model-tables-cpu-a-label') : S88L10n.t('ui-model-wavetable-rom-label'));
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
  } catch (e) { BOOT.done('tables', 'NOT FOUND, ' + M.TABLE_ROM.length + ' BUILT-IN SETS', { count: M.TABLE_ROM.length, warn: true }); } // (no ROM file: the built-in sets)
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
  const bassNote = low + (((p.bass - low) % per) + per) % per, pcs = /** @type {number[]} */ ([]);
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
  const d0 = last && last.deg ? (ROMANS.find(([r]) => /** @type {string} */ (last.deg).replace(/^[b#]+/, '').toUpperCase().startsWith(r)) || [0, 1])[1] - 1 : 0;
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
// song v3: a pattern carries its mangles and lanes (an old single lane {dst: index, vals} is taken as one lane)
M.pattern = (name, len, notes, lanes) => ({ name, len, notes: notes.map(note), mangles: [],
  lanes: Array.isArray(lanes) ? lanes : lanes && lanes.dst ? [{ dst: M.LANE_FROM_V2[lanes.dst] || 'CUTOFF', vals: lanes.vals, play: 'LOOP', on: 1 }] : [] });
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
M.newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
// Song defaults (sections 1 and 11 of docs/STELLATE88.md); the screen's NEW SONG starts from M.initSong(): version 3, a scene
// of every track's first pattern placed once for four bars, a chord sequence of the key's tonic under it
M.SONG_DEFAULTS = () => ({ v: 4, progs: [], sections: [], perform: { smooth: 'STEP', stutter: 0, stutterLen: 2 }, tables: [], seed: 1,
  mix: M.MIX_DEFAULTS(), remix: M.REMIX_DEFAULTS() });
M.initSong = (n = 8) => Object.assign(M.SONG_DEFAULTS(), { name: 'NEW SONG', id: M.newId(), bpm: 120, swing: 50, swingDiv: 16, key: 0, scale: 'MINOR', master: 85,
  tracks: Array.from({ length: n }, (_, i) => M.newTrack(i)),
  scenes: [{ id: 's1', name: 'A', color: 'GREEN', pats: Array(n).fill(0), prog: 'p1' }], sections: [{ scene: 's1', bars: 4 }],
  progs: [{ id: 'p1', name: 'CHORDS', chords: [{ deg: 'i', q: 'MIN', beats: 16 }], home: { deg: 'i', q: 'MIN', beats: 16 } }],
  // the chain A, B, C: the echo in A feeds the hall in C (3.1)
  fx: [{ type: 'PING-PONG', p: [50, 45, 50, 70], ret: 50, sync: 1, div: 3, feed: 35 }, { type: 'OFF', p: [50, 50, 50, 50], ret: 0, sync: 0, div: 0, feed: 0 }, { type: 'HALL', p: [60, 20, 50, 80], ret: 60, sync: 0, div: 0, feed: 0 }],
  limits: {} }); // (limits: none, everything free: os/app/limits.js)
// A song in, in place: the screen's old names, one insert as a list; one that does not say its version is taken as version 2,
// its missing fields filled (version 1 is no longer read)
M.migrateSong = song => {
  if (!song || !song.tracks) return song;
  song.tracks.forEach(t => { if (t.perfDecay != null) { if (t.decay == null) t.decay = t.perfDecay; delete t.perfDecay; } }); // (the screen's old name)
  song.tracks.forEach(M.migrateInserts); // one insert, before there could be more
  if (song.v >= 2) return song; // version 2 is left as it is: what is missing, the engine reads as its default
  song.tracks.forEach(t => {
    if (!t.mangles) t.mangles = []; if (t.decay == null) t.decay = 50;
    (t.patterns || []).forEach((/** @type {Pattern} */ p) => (p.notes || []).forEach(n => { if (n.g == null) n.g = 0; if (n.a == null) n.a = 0; }));
  });
  /** @type {Record<string, any>} */
  const d = { prog: { text: '', bars: 2 }, perform: { smooth: 'STEP', stutter: 0, stutterLen: 2 }, tables: [], seed: 1 }; // (version 2's)
  for (const k of Object.keys(d)) if (song[k] == null) song[k] = d[k];
  if (!song.id) song.id = M.newId();
  song.v = 2;
  return song;
};

/** @returns {any} a version 2 song's shape (the bridge's load migrates it) */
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
    M.newTrack(6, { name: 'SINGER', mode: 0, patch: M.patch({ name: 'Alto, sung', ops: [M.op({ type: 'VOICE', ...M.singerRest(), phraseAs: 3, env: env(1, 0, 100, 50) })], filter: 0, width: 70, speech: { rate: 100, size: 100, vib: 0, glide: 0 } }),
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
    { dst: 1, vals: Array.from({ length: 32 }, (_, k) => 40 + Math.round(40 * Math.sin(k / 32 * Math.PI))) })];
  /** @type {(s: number, notes: number[], l: number, v?: number) => number[][]} */
  const ch = (s, notes, l, v) => notes.map(n => [s, n, l, v || 85]);
  T[2].patterns = [P('CHORDS', 64, [...ch(0, [62, 65, 69, 72], 14), ...ch(16, [58, 62, 65, 69], 14), ...ch(32, [60, 64, 67, 71], 14), ...ch(48, [57, 60, 64, 67], 12), ...ch(60, [57, 61, 64, 67], 4, 70)])];
  T[3].patterns = [P('SWELL', 64, [[0, 50, 32, 80], [0, 57, 32, 70], [0, 62, 32, 70], [32, 48, 32, 80], [32, 55, 32, 70], [32, 64, 32, 70]])];
  T[5].patterns = [P('HOOK', 32, [[0, 74, 3], [3, 72, 1], [4, 69, 4], [10, 67, 2], [12, 69, 4], [16, 74, 2], [18, 76, 2], [20, 77, 6], [28, 76, 2], [30, 74, 2]])];
  T[6].patterns = [P('SING', 64, [[0, 62, 3], [4, 62, 2], [6, 65, 2], [8, 69, 6], [16, 67, 3], [20, 65, 3], [24, 64, 6], [32, 62, 3], [36, 60, 2], [38, 62, 6], [48, 57, 3], [52, 60, 8]])];
  T[7].patterns = [P('DRIP', 32, [[0, 74, 2, 80], [3, 81, 2, 60, 70], [6, 77, 2, 70], [11, 72, 2, 60, 60], [16, 69, 2, 80], [21, 76, 2, 60], [26, 74, 4, 70, 80]])];
  const clips = /** @type {{ t: number; bar: number; p: number; len: number }[]} */ ([]);
  /** @type {(t: number, bar: number, n: number, len: number, p?: number) => void} */
  const put = (t, bar, n, len, p = 0) => { for (let b = bar; b < bar + n; b += len) clips.push({ t, bar: b, p, len }); };
  put(4, 0, 16, 2); put(7, 0, 4, 2); put(0, 2, 6, 1); put(0, 8, 7, 1); put(0, 15, 1, 1, 1); put(1, 4, 12, 2); put(3, 4, 12, 4); put(2, 8, 8, 4); put(6, 8, 8, 4); put(5, 12, 4, 2);
  const scenes = [{ name: 'INTRO', pats: [2, 0, 0, 0, 0, 0, 0, 0], on: [1, 0, 0, 1, 1, 0, 0, 1] }, { name: 'GROOVE', pats: [0, 0, 0, 0, 0, 0, 0, 0], on: [1, 1, 0, 1, 1, 0, 0, 1] },
    { name: 'SONG', pats: [0, 0, 0, 0, 0, 0, 0, 0], on: [1, 1, 1, 1, 1, 0, 1, 0] }, { name: 'PEAK', pats: [0, 0, 0, 0, 1, 0, 0, 0], on: [1, 1, 1, 1, 1, 1, 1, 1] }];
  T.forEach(t => { if (t.sends) t.sends = [t.sends[1], t.sends[2], t.sends[0]]; }); // (written hall first above: the hall in C, the chain A B C, 3.1)
  return { name: 'RIVER', bpm: 104, swing: 56, swingDiv: 16, key: 2, scale: 'DORIAN', tracks: T, clips, loop: [0, 16], scenes, fx: [
    { type: 'PING-PONG', p: [45, 45, 50, 70], ret: 70, sync: 1, div: 3 }, { type: 'ENSEMBLE', p: [30, 50, 80, 60], ret: 60, sync: 0 }, { type: 'HALL', p: [70, 25, 50, 80], ret: 80, sync: 0 }], master: 85,
    ...M.SONG_DEFAULTS(), v: 2, id: M.newId(), prog: { text: 'i VII VI v', bars: 4 } }; // (its parts are made from the clips)
}
M.newSong = () => { M.song = demo(); return M.song; };
M.songJSON = () => JSON.stringify(M.song);
// a song in (JSON text or an object): M.migrateSong, then filled with defaults
M.loadSong = json => {
  M.song = typeof json === 'string' ? JSON.parse(json) : json;
  M.migrateSong(M.song);
  M.song.tracks.forEach(t => { if (t.patch) t.patch = M.patch(t.patch); if (t.kit) t.kit = t.kit.map(M.patch); });
  if (!M.song.tables) M.song.tables = [];
};

// ======================================================================= LFO shapes (pure; the engine uses them too)
/** @param {LfoShape} L @param {number} rateAdd @param {LfoState} v @param {number} k @param {number} dt @param {number} bpm @returns {number} */
function lfoValue(L, rateAdd, v, k, dt, bpm) {
  const div = L.div != null ? L.div : M.lfoDivOfSync(/** @type {number} */ (L.sync)), hz = div ? bpm / 60 / LFO_DIV_BEATS[div] : 0.02 * 2 ** (clamp(L.rate + rateAdd, L.rate < 0 ? M.LFO_RATE_LOW : 0, 127) / 127 * 12), off = (L.phase || 0) / 360;
  const prev = (v.lfoPh[k] + off) % 1; v.lfoPh[k] = (v.lfoPh[k] + hz * dt) % 1; const p = (v.lfoPh[k] + off) % 1;
  if (p < prev) { v.lfoHold[k + 2] = v.lfoHold[k]; v.lfoHold[k] = Math.random() * 2 - 1; }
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
      if (!n) { y = M.tables[16][Math.floor(p * 256)]; break; }
      const x = p * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, g = (L.glide || 0) / 100, cur = st[i] / 100, prev = st[(i + n - 1) % n] / 100;
      y = g > 0 && f < g ? prev + (cur - prev) * (f / g) : cur; break; }
    case 12: { const g = (L.glide || 0) / 100, a = v.lfoHold[k + 2], b = v.lfoHold[k]; y = g > 0 && p < g ? a + (b - a) * (p / g) : b; break; }
    case 13: y = M.cubeAt(L.table || 'LFO SHAPES', L.pos || 0, L.posY || 0, p, L.posZ || 0); break; // CUBE: its set's frames, where it stands
  }
  // (a shape past 12 leaves y undefined, and the value NaN, as it always has)
  if (L.uni) y = (/** @type {number} */ (y) + 1) / 2;
  return /** @type {number} */ (y) * (L.delay ? clamp(v.lfoT * 1000 / L.delay, 0, 1) : 1);
}
M.lfoShapeAt = (shape, p, L) => { const v = { lfoPh: [0], lfoHold: [0.6, 0, -0.4, 0], lfoT: 1 }; v.lfoPh[0] = p - 1e-9; return lfoValue(Object.assign({ rate: 0 }, L || {}, { shape, div: 0, delay: 0, uni: 0 }), 0, v, 0, 1e-9, 120); };
// an LFO's picture over `cycles` cycles, pts + 1 points: its shape, and for the random ones a stepped random line from a fixed
// seed (the same picture every time: what the shape does, not the dice a voice throws)
M.lfoPicture = (L, cycles, pts) => {
  const out = [], shape = L.shape | 0, rand = shape === 6 || shape === 7 || shape === 12, n = Math.ceil(cycles);
  let seed = 0x2545F491;
  const nx = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
  const lv = Array.from({ length: n + 2 }, nx);
  for (let i = 0; i <= pts; ++i) {
    const t = i / pts * cycles, c = Math.min(Math.floor(t), n - 1), p = t - c;
    if (!rand) { out.push(M.lfoShapeAt(shape, p % 1 || 0.0001, L)); continue; }
    const a = lv[c], b = lv[c + 1], g = (L.glide || 0) / 100;
    out.push(shape === 6 ? b : shape === 7 ? a + (b - a) * p * p * (3 - 2 * p) : g > 0 && p < g ? a + (b - a) * p / g : b);
  }
  return out;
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
// internals the sound engine shares
M._internal = { W_NOISE, W_METAL, W_TABLE, SYNC_BEATS, LFO_DIV_BEATS, DIV_STEPS, ECHO_BEATS, PH, synthSample, lfoValue, vowelArc, lfo, route };
if (typeof module === 'object' && module.exports) module.exports = M;
})();
