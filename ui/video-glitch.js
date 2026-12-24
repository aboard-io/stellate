// The film's breaker, on the page: ui/video-glitch.wasm (src/vse88/Glitch.cpp), which writes a picture as a real JPEG file,
// damages the file and decodes it, and which moves pictures by another's vectors as a datamosh does. Everything is by the
// picture, the settings and the seed, on a picture of one size (640 x 360) whatever the stage's, so the film exported is the
// film seen. About 4 ms a picture; it is on the page's thread and never on the sound's. Defines window.S88VideoGlitch.
(function (root) {
'use strict';
const W = 640, H = 360, BYTES = W * H * 4;
/** @type {any} */
let g = null;
/** @type {Promise<boolean> | null} */
let loading = null;
/** @type {any} */
let out = null;
/** @type {any} */
let small = null;

/** a canvas read back often: kept in memory and not on the graphics card @param {number} w @param {number} h */
function canvas(w, h) {
  const c = root.document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  return { c, ctx };
}
/** @param {BufferSource} [bytes] the module, where it is not fetched (the tests) */
function load(bytes) {
  if (loading) return loading;
  loading = (async () => {
    const wasm = bytes || await (await fetch('video-glitch.wasm')).arrayBuffer();
    const { instance } = await WebAssembly.instantiate(wasm, { env: { emscripten_notify_memory_growth() {} } });
    const made = /** @type {any} */ (instance.exports);
    made._initialize();
    made.gl_size(W, H);
    g = made;
    if (typeof CustomEvent === 'function') root.dispatchEvent(new CustomEvent('video-picture'));
    return true;
  })();
  loading.catch(() => { loading = null; });
  return loading;
}
/** a picture's bytes in the module. (Its memory may have moved, so they are asked for each time) @param {number} i */
const pic = i => new Uint8ClampedArray(g.memory.buffer, g.gl_pic(i), BYTES);
/** @param {number} i @param {{ ctx: any }} from */
const put = (i, from) => pic(i).set(from.ctx.getImageData(0, 0, W, H).data);
/** what came out, on a canvas. Its alpha is nought where the file was whole */
function shown() {
  out = out || { ...canvas(W, H), image: null };
  out.image = out.image || out.ctx.createImageData(W, H);
  out.image.data.set(pic(2));
  out.ctx.putImageData(out.image, 0, 0);
  return out.c;
}
/** which blocks are the second picture's already, one pixel a block */
function second() {
  const cols = g.gl_cols(), rows = g.gl_rows(), n = cols * rows;
  small = small || { ...canvas(cols, rows), image: null };
  small.image = small.image || small.ctx.createImageData(cols, rows);
  const from = new Uint8Array(g.memory.buffer, g.gl_state(), n), d = small.image.data;
  for (let i = 0; i < n; i++) d[i * 4 + 3] = from[i] === 1 ? 255 : 0;
  small.ctx.putImageData(small.image, 0, 0);
  return small.c;
}
const part = (/** @type {number} */ v) => Math.max(0, Math.min(1, v / 100));

/** the wipes: how each takes the first picture's file over. run is in blocks of 16 pixels, 40 to a row */
const TAKES = {
  JPEG: { quality: 32, run: 40, spread: 0.45, flips: 0.7, drift: 0.05, table: 0.1, down: 0.45 },
  TABLES: { quality: 55, run: 40, spread: 0.25, flips: 0.1, drift: 0, table: 1, down: 0.1 },
  FLOOD: { quality: 38, run: 40, spread: 0.7, flips: 0.15, drift: 0.12, table: 0, down: 0 },
  TEAR: { quality: 30, run: 10, spread: 0.3, flips: 0.9, drift: 0, table: 0.1, down: 0.8 },
};
/** the first picture's file as the second takes it over
 * @param {{ ctx: any }} a @param {{ ctx: any }} b @param {number} t @param {string} kind @param {number} amount 0 to 1
 * @param {number} seed @param {number} [soft] how long each part is broken, 0 to 100, 24 as it was made */
function take(a, b, t, kind, amount, seed, soft = 24) {
  const k = TAKES[/** @type {keyof typeof TAKES} */ (kind)] || TAKES.JPEG;
  put(0, a);
  put(1, b);
  const spread = Math.max(0.05, Math.min(1, k.spread * (0.4 + soft / 40)));
  g.gl_take(k.quality, k.run, t, spread, k.flips * amount, k.drift * amount, k.table * amount, k.down, seed);
  return { broken: shown(), second: second() };
}
/** one picture broken. what: the effect's name; amount, a and b from 0 to 100
 * @param {{ ctx: any }} from @param {string} what @param {number} amount @param {number} a @param {number} b @param {number} seed */
function broken(from, what, amount, a, b, seed) {
  put(0, from);
  const k = part(amount), x = part(a), y = part(b);
  // (how far damage can go before the reader falls into step again: a quarter of a row, up to eight rows)
  const run = Math.round(10 * Math.pow(32, y));
  if (what === 'JPEG') g.gl_break(Math.round(70 - x * 68), run, k, 0, 0, 0, k * 0.25, seed);
  else if (what === 'TABLES') g.gl_break(Math.round(80 - x * 70), 40, 0, 0, k, 0, 0, seed);
  else if (what === 'DRIFT') g.gl_break(60, run, 0, k * k * 0.12 + k * 0.004, 0, 0, 0, seed);
  else if (what === 'ORDER') g.gl_break(75, Math.max(1, Math.round(1 + x * 39)), 0, 0, 0, k, 0, seed);
  else if (what === 'SORT') g.gl_sort(Math.round(x * 200), Math.round(Math.min(255, x * 200 + 40 + k * 215)), Math.round(4 + k * k * 420), y > 0.5 ? 1 : 0, seed);
  return shown();
}
/** @param {string} what is it one of those above? */
const breaks = what => ['JPEG', 'TABLES', 'DRIFT', 'ORDER', 'SORT'].includes(what);

// ---- the datamosh: a decoder's memory, which is run on from picture to picture. A mosh is asked for by where it is, and one
// that is further on, or was left, is run again from its beginning
/** @type {Map<string, { step: number, acc: Uint8ClampedArray, was: Uint8ClampedArray, vx: Int16Array, vy: Int16Array }>} */
const moshes = new Map();
/** @param {{ key: string, step: number, most: number, first: () => { ctx: any } | null,
 *   at: (step: number) => { ctx: any } | null, gain: number, rest: number, fresh: (step: number) => number, seed: number }} q
 *   first: the picture the decoder has. at: the second film's at a step. null: it is not here yet
 * @returns {any} the picture, or null when there is none yet */
function mosh(q) {
  let m = moshes.get(q.key);
  if (!m || m.step > q.step) {
    const a = q.first(), b = q.at(0);
    if (!a || !b) return null;
    const cells = g.gl_cols() * g.gl_rows();
    m = { step: 0, acc: new Uint8ClampedArray(BYTES), was: new Uint8ClampedArray(BYTES), vx: new Int16Array(cells), vy: new Int16Array(cells) };
    m.acc.set(a.ctx.getImageData(0, 0, W, H).data);
    m.was.set(b.ctx.getImageData(0, 0, W, H).data);
    moshes.set(q.key, m);
    if (moshes.size > 6) moshes.delete(/** @type {string} */ (moshes.keys().next().value));
  }
  const cells = m.vx.length;
  const vector = (/** @type {number} */ i) => new Int16Array(g.memory.buffer, g.gl_vectors(i), cells);
  pic(3).set(m.acc);
  pic(2).set(m.acc);
  pic(4).set(m.was);
  vector(0).set(m.vx);
  vector(1).set(m.vy);
  let left = q.most;
  while (m.step < q.step && left-- > 0) {
    const b = q.at(m.step + 1);
    if (!b) break;
    put(5, b);
    g.gl_motion();
    g.gl_move(q.gain, q.rest, q.fresh(m.step + 1), q.seed);
    g.gl_copy(5, 4);
    m.step++;
  }
  m.acc.set(pic(3));
  m.was.set(pic(4));
  m.vx.set(vector(0));
  m.vy.set(vector(1));
  return shown();
}
/** the damaged file itself, as a decoder is given it (the tests, and a picture kept) */
const file = () => {
  const at = g.gl_file();
  return new Uint8Array(g.memory.buffer, at, g.gl_fileSize()).slice();
};
root.S88VideoGlitch = { W, H, load, ready: () => !!g, canvas, take, broken, breaks, mosh, file, forget: () => moshes.clear(),
  /** the module, for what tests it */ raw: () => g };
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
