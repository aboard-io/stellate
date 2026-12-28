// STELLATE 88: the VSE-88's interface (docs/STELLATE88.md 43.17). window.S88Vse: every call the screen makes to the
// video chip, by name, in plain values (numbers, strings, byte arrays), never the chip's memory. As ui/bridge.js is for
// the sound engine: the chip's driver (os/video/driver.js) is written against this and never sees what is behind it.
//
// Behind it, a BACKEND: an object with the calls below. Here, the chip as its own WebAssembly module (ui/vse88.js,
// src/vse88/VseApi.cpp; the only code on the screen's side that knows the module's functions and its heap). A port
// gives its own with S88Vse.use(backend): the plugin's or a phone's native chip, the same C++ (src/vse88) compiled in.
// tests/ui/vse.js checks no other file on the screen's side reaches the module.
//
// ============================================================================ the protocol
// Loading
//   load() -> Promise                 the chip, from the backend (or the module: its factory, VSE88, or ui/vse88.js)
//   ready() -> bool   state: OFF|LOADING|ON|NONE   why: the reason when NONE
//   useFactory(f)   wasmBinary         the module's factory and its bytes, handed in (the tests, a host loading no scripts)
//   use(backend)   backend()          a backend of the calls below in place of the module (a port's); the one in
// Running (all the chip's own state: nothing is drawn until tick)
//   start(fps, wide) -> {w, h}        the chip anew at 30 or 25 frames a second, 320x200 or WIDE 384x216 (43.16)
//   set(ch, param, v)                 a channel's parameter (P below)     master(param, v)  the master's (MS below)
//   text(ch, str)                     a channel's WORDS (ASCII, at most 255)
//   title(line1, line2, sung, frac, dots)  the karaoke title (each line at most 120)
//   crawl(str|null, speed, bg, fg)    the news crawl, or none
//   cart(on)                          TYPE CARTRIDGE 1 in its slot
//   disk(on)                          FACES DISK 1 in the drive
//   clip(slot, clip|null) -> frames   a clip memory slot: {pal: 256 x 12-bit colours, frames: [64000 bytes, ...],
//                                     cycle: [{lo, hi, rate, beat, rev, on}, at most 4]}; the frames that fitted (0: emptied)
//   cycle(slot, ranges)               a slot's colour cycling alone (43.18), its frames and palette kept
//   prog(ch, slot, ints|null) -> bool a channel's pixel microcode (43.20): slot 0 its USER source, 1 its USER effect,
//                                     2 its USER wipe; ints as S88Pix.encode makes them (null: none). false: refused
//   scene(slot, ints|null) -> bool    MOTION and SOLID (43.33): a scene list (S88Motion.encode's) into a clip slot, which
//                                     the chip draws each frame a CLIP channel plays the slot (null: none). false: refused
//   sceneTime(slot, t)                the slot's scene's time now, in 256ths of a sixteenth
//   sceneDraw(slot, t) -> {px, cost, pixels, tris} | null   the slot's scene drawn now at t (the tests)
//   pitch([{start, len, note}])       the karaoke pitch bars now
//   noteOn(ch, note, vel)   noteOff(ch, note)   allOff()
//   tick() -> bool                    a frame period; true if it drew a new picture
// Reading
//   stats() -> {cost, next, budget, drawn, frame, vram}   the last frame's cost, the next's, the budget a frame, frames
//                                     drawn, the frame number, the video RAM in use (bytes)
//   opacity(ch) -> 0..255   note(ch) -> -1|pitch   checksum() -> uint32 (the picture's)
//   rgba(copy) -> Uint8Array          the picture, w x h x 4 (copy false: a view, good until the next call)
//   wipeCount()  wipeFamilies()  wipeFamily(i)  wipeName(i)  familyName(f)   the pattern generator's wipes
//   wipeIcon(i, w, h) -> Uint8Array   a wipe's ramp, w x h, 0..255
//   type(font, size, str) -> {w, h, mask, width} | null   one line of the type ROM's letters (PAINT's TEXT, 43.18): a
//                                     coverage mask, w x h, 0..255, left 8 px in, its baseline at size * 5 / 4 + 4;
//                                     width: what the line takes (a backend without it: null)
(function () {
'use strict';
const X = window.S88Vse = /** @type {S88VseApi} */ ({});

// the parameters by number (src/vse88/VseApi.cpp's VseParam, VseMaster)
X.P = { GEN: 0, SEED: 1, SPEED: 2, FADER: 3, BLEND: 4, MUTE: 5, SOLO: 6, ENV_ON: 7, A: 8, D: 9, S: 10, R: 11, X: 12, Y: 13, ZOOM: 14,
  LEVEL: 15, WIPE: 16, WIPE_POS: 17, CLIP: 18, LOOP_A: 19, LOOP_B: 20, PINGPONG: 21,
  WIPE_SOFT: 22, WIPE_BORDER: 23, WIPE_BCOL: 24, WIPE_REV: 25, FONT: 26, LOOK: 27, K0: 28,
  ROT_X: 36, ROT_Y: 37, ROT_Z: 38, EYE: 39, CLIP_BEATS: 40, SONG_STEP: 41,
  CLIP_AGE: 42, CLIP_RATE: 43, CLIP_OFFSET: 44, CLIP_REPEAT: 45, CLIP_REVERSE: 46, CLIP_HOLD: 47, MIRROR: 48, HUE_STEP: 49, JOIN: 50, STRIDE: 51, ALTERNATE: 52, FLIP: 53, CLOCK_TEMPO: 54 }; // (the DVE, 43.19: 1024ths of a turn; the eye 64..1024 pixels)
X.MS = { TRAILS: 0, ECHO: 1, ECHO_MIX: 2, STROBE: 3, SCAN: 4, PULSE: 5, TEMPO: 6, AA: 7, PREVIEW_FRAME: 8 }; // (TEMPO: hundredths of a beat a minute; AA: ANTIALIAS 0..2, 43.36)

// ======================================================================= the WebAssembly backend (the module's own calls)
// The type ROM is ASCII. Fold common accents and printer's punctuation before
// counting bytes, otherwise É reads as I and the second title can start mid-line.
/** @param {string} s */
function romText(s) {
  if (!/[^\x00-\x7f]/.test(s)) return s;
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, '-')
    .replace(/\u00a0/g, ' ').replace(/[^\x00-\x7f]/gu, '?');
}
/** @returns {VseChip} */
const wasm = (/** @type {VseModule} */ m) => {
  let w = 320, h = 200;
  const put = (/** @type {unknown} */ str) => { const p = m._vse_buf(), b = romText(String(str ?? '')).slice(0, 255); for (let i = 0; i < b.length; ++i) m.HEAPU8[p + i] = b.charCodeAt(i); return b.length; };
  const read = (/** @type {number} */ n) => { const p = m._vse_buf(); let r = ''; for (let i = 0; i < n; ++i) r += String.fromCharCode(m.HEAPU8[p + i]); return r; };
  // a slot's colour cycling: cleared, then each range in order (at most four; on unless it says 0)
  const cycle = (/** @type {number} */ slot, /** @type {VidCycle[] | undefined} */ l) => {
    if (!m._vse_clip_cycle_clear) return;
    m._vse_clip_cycle_clear(slot);
    for (const r of (l || []).slice(0, 4)) m._vse_clip_cycle_add(slot, r.lo | 0, r.hi | 0, r.rate | 0, r.beat ? 1 : 0, r.rev ? 1 : 0, r.on == null || r.on ? 1 : 0);
  };
  return {
    start(fps, wide) { if (m._vse_size) { m._vse_size(wide ? 1 : 0); w = m._vse_w(); h = m._vse_h(); } m._vse_init(fps); return { w, h }; },
    set: (ch, p, v) => m._vse_set(ch, p, v | 0),
    master: (p, v) => m._vse_master(p, v | 0),
    text: (ch, s) => m._vse_text(ch, put(s)),
    title(l1, l2, sung, frac, dots) {
      const a = romText(l1).slice(0, 120), b = romText(l2).slice(0, 120);
      const count = romText(l1.slice(0, Math.max(0, sung))).length;
      put(a + b);
      m._vse_title(a.length, b.length, count, frac | 0, dots | 0);
    },
    crawl: (s, speed, bg, fg) => m._vse_crawl(s == null ? 0 : put(s), speed | 0, bg | 0, fg | 0),
    cart: on => { if (m._vse_cart) m._vse_cart(on ? 1 : 0); },
    disk: on => { if (m._vse_disk) m._vse_disk(on ? 1 : 0); },
    clip(slot, c) {
      if (!c || !c.frames || !c.frames.length) { m._vse_clip_alloc(slot, 0); return 0; }
      const n = m._vse_clip_alloc(slot, c.frames.length), pal = m._vse_clip_pal(slot) >> 1;
      for (let k = 0; k < 256; ++k) m.HEAPU16[pal + k] = c.pal[k] | 0;
      for (let f = 0; f < n; ++f) m.HEAPU8.set(c.frames[f], m._vse_clip_frame(slot, f));
      cycle(slot, c.cycle);
      return n;
    },
    cycle,
    scene(slot, ints) {
      if (!m._vse_scene || !m._vse_scene_buf || !m.HEAP32) return false;
      if (!ints || !ints.length) { m._vse_scene(slot, 0); return true; }
      m.HEAP32.set(ints, m._vse_scene_buf(ints.length) >> 2); return m._vse_scene(slot, ints.length) === 1;
    },
    sceneTime: (slot, t) => { if (m._vse_scene_time) m._vse_scene_time(slot, t | 0); },
    sceneDraw(slot, t) { if (!m._vse_scene_draw) return null; const cost = m._vse_scene_draw(slot, t | 0), p = m._vse_scene_px(slot); return { px: m.HEAPU8.slice(p, p + 64000), cost, pixels: m._vse_scene_stat(0), tris: m._vse_scene_stat(1) }; },
    pitch(bars) { m._vse_pitch_clear(); for (const b of bars || []) m._vse_pitch_add(b.start | 0, b.len | 0, b.note | 0); },
    noteOn: (ch, n, v) => m._vse_note_on(ch, n, v),
    noteOff: (ch, n) => m._vse_note_off(ch, n),
    allOff: () => m._vse_all_off(),
    tick: sample => (sample && m._vse_sample ? m._vse_sample() : m._vse_tick()) !== 0,
    stats: () => ({ layers:m._vse_layer_cost ? [0,1,2,3].map(i=>m._vse_layer_cost(i)) : undefined, cost: m._vse_cost(), next: m._vse_next_cost(), budget: m._vse_budget(), drawn: m._vse_frames_drawn(), frame: m._vse_frame_no(), vram: m._vse_vram() }),
    opacity: ch => m._vse_opacity(ch),
    note: ch => m._vse_note(ch),
    checksum: () => m._vse_checksum() >>> 0,
    rgba(copy) { const p = m._vse_rgba(); return copy ? m.HEAPU8.slice(p, p + w * h * 4) : m.HEAPU8.subarray(p, p + w * h * 4); },
    wipeCount: () => m._vse_wipe_count(),
    wipeFamilies: () => m._vse_wipe_families(),
    wipeFamily: i => m._vse_wipe_family(i),
    wipeName: i => read(m._vse_wipe_name(i)),
    familyName: f => read(m._vse_wipe_family_name(f)),
    wipeIcon(i, iw, ih) {
      // Match the dimensions the chip actually writes into its icon buffer.
      iw=Math.max(1,Math.min(64,iw|0)); ih=Math.max(1,Math.min(40,ih|0));
      const p = m._vse_wipe_icon(i, iw, ih);
      return m.HEAPU8.slice(p, p + iw * ih);
    },
    prog(ch, slot, ints) { if (!m._vse_prog || !m._vse_ibuf || !m.HEAP32) return false; if (!ints || !ints.length) { m._vse_prog(ch, slot, 0); return true; } m.HEAP32.set(ints.slice(0, 3 + 64 * 5), m._vse_ibuf() >> 2); return m._vse_prog(ch, slot, Math.min(ints.length, 3 + 64 * 5)) === 1; },
    type(font, size, str) { if (!m._vse_type) return null; const p = m._vse_type(font | 0, size | 0, put(str)); return { w, h, mask: m.HEAPU8.slice(p, p + w * h), width: m._vse_type_w() }; },
  };
};

// ======================================================================= loading
/** @type {VseChip | null} */
let be = null;
/** @type {Promise<void> | null} */
let loading = null;
X.state = 'OFF'; // OFF, LOADING, ON, NONE (no chip here)
X.why = '';
X.SCRIPT_MS = 8000;
X.factory = null; X.wasmBinary = null;
X.useFactory = f => { X.factory = f; if (!be) { loading = null; X.state = 'OFF'; } }; // (a load waiting on a script that never came is dropped)
X.use = b => { be = b; loading = null; X.state = b ? 'ON' : 'OFF'; X.why = ''; };
X.ready = () => !!be;
X.backend = () => be;
// Previews use their own memory, frame counter and program slots.
const factory = /** @returns {VseFactory | null} */ () => X.factory || (typeof window !== 'undefined' && window.VSE88) || null;
X.independent = async () => {
  const f = factory();
  if (!f) throw new Error(S88L10n.t('ui-vse-the-vse-88-is-unavailable-for-error'));
  const m = await f(X.wasmBinary ? { wasmBinary: X.wasmBinary, print() {}, printErr() {} } : { print() {}, printErr() {} });
  return wasm(/** @type {VseModule} */ (m));
};
X.load = () => {
  if (be || loading) return loading;
  X.state = 'LOADING';
  // (the native machine's host loads no scripts by element: there the module is not in the build. A script that never
  // answers is given up after SCRIPT_MS, so the start-up line can never wait for ever)
  const native = !!(window.S88Web && window.S88Web.native);
  const script = () => /** @type {Promise<void>} */ (new Promise((res, rej) => {
    if (factory() || native || typeof document === 'undefined' || !document.createElement || !document.body) return res();
    const s = document.createElement('script'), t = setTimeout(() => rej(new Error(S88L10n.t('ui-vse-vse88-js-did-not-answer-error'))), X.SCRIPT_MS);
    s.src = 'vse88.js'; s.onload = () => { clearTimeout(t); res(); }; s.onerror = () => { clearTimeout(t); rej(new Error(S88L10n.t('ui-vse-vse88-js-did-not-load-error'))); }; document.body.appendChild(s);
  }));
  loading = script().then(() => {
    if (!factory()) throw new Error(S88L10n.t('ui-vse-the-vse-88-is-not-in-error'));
    return X.independent();
  }).then(b => { be = b; X.state = 'ON'; }, e => { X.state = 'NONE'; X.why = String(e && e.message || e); loading = null; });
  return loading;
};

// ======================================================================= the calls, to whichever backend is in
// (each by name: the checker sees them as calls of unknown arguments)
/** @typedef {Record<keyof VseChip, (...a: unknown[]) => unknown>} VseCalls */
for (const k of /** @type {(keyof VseChip)[]} */ (['start', 'set', 'master', 'text', 'title', 'crawl', 'cart', 'clip', 'cycle', 'pitch', 'noteOn', 'noteOff', 'allOff', 'tick', 'stats',
  'opacity', 'note', 'checksum', 'rgba', 'wipeCount', 'wipeFamilies', 'wipeFamily', 'wipeName', 'familyName', 'wipeIcon']))
  /** @type {VseCalls} */ (/** @type {unknown} */ (X))[k] = (...a) => /** @type {VseCalls} */ (/** @type {unknown} */ (be))[k](...a);
// (disk: a backend of before FACES DISK 1 has no drive)
X.disk = on => { const b = /** @type {Partial<VseChip>} */ (be); if (b.disk) b.disk(on); };
// (type: a backend may not have it)
X.type = (font, size, str) => be && be.type ? be.type(font, size, str) : null;
// (scene, sceneTime, sceneDraw: a backend without MOTION's drawing takes no scene, 43.33)
X.scene = (slot, ints) => be && be.scene ? be.scene(slot, ints) : false;
X.sceneTime = (slot, t) => { if (be && be.sceneTime) be.sceneTime(slot, t); };
X.sceneDraw = (slot, t) => be && be.sceneDraw ? be.sceneDraw(slot, t) : null;
// (prog: a backend without the pixel microcode takes none)
X.prog = (ch, slot, ints) => be && be.prog ? be.prog(ch, slot, ints) : false;
})();
