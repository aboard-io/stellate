// STELLATE 88, the native machine: what CPU A gives DMAOS so its JavaScript (ui/) runs unmodified in QuickJS
// (spec 13.3, stage 1). The little of a browser DMAOS touches: a window and a document with one screen (a canvas whose
// 2D context is the VDP-88's blitter), little off-screen canvases, Image (PNG), timers, requestAnimationFrame at the
// VDP-88's vblank, performance.now (machine time), localStorage (a file), fetch (ui/'s files), TextEncoder/Decoder,
// atob/btoa, Blob/Response/CompressionStream (zlib), console. And the backend: window.S88Web, the same interface
// ui/web-backend.js gives a browser, its commands going straight to the command port (SEQ-88 and the FDC-88).
// Natives are on __s88 (src/machine/CpuA.cpp); the machine calls in through __host. Loaded first.
(function () {
'use strict';
const N = globalThis.__s88;
const g = globalThis;
g.window = g; g.self = g; g.globalThis = g;

// ======================================================================= console
const fmt = v => { if (typeof v === 'string') return v; if (v && v.stack) return String(v.message || v) + '\n' + v.stack; try { return JSON.stringify(v); } catch (e) { return String(v); } };
const say = lvl => (...a) => N.log(lvl, a.map(fmt).join(' '));
g.console = { log: say(0), info: say(0), debug: say(0), warn: say(1), error: say(2), trace: say(0) };

// ======================================================================= time: machine time, timers, frames
let now = 0;
g.performance = { now: () => now };
const timers = new Map(); let nextTimer = 1;
g.setTimeout = (f, ms, ...a) => { const id = nextTimer++; timers.set(id, { at: now + Math.max(0, +ms || 0), f, a, id }); return id; };
g.setInterval = (f, ms, ...a) => { const id = nextTimer++, every = Math.max(1, +ms || 0); timers.set(id, { at: now + every, f, a, id, every }); return id; };
g.clearTimeout = g.clearInterval = id => { timers.delete(id); };
g.queueMicrotask = f => { Promise.resolve().then(f); };
let raf = [], rafId = 1;
g.requestAnimationFrame = f => { raf.push({ f, id: rafId }); return rafId++; };
g.cancelAnimationFrame = id => { raf = raf.filter(r => r.id !== id); };
const guard = (f, ...a) => { try { return f(...a); } catch (e) { console.error(e); return undefined; } };
// due timers, oldest first; -> the time the next one is due (Infinity: none)
function runTimers() {
  for (let n = 0; n < 10000; ++n) {
    let due = null;
    for (const t of timers.values()) if (t.at <= now && (!due || t.at < due.at || (t.at === due.at && t.id < due.id))) due = t;
    if (!due) break;
    if (due.every) due.at += due.every; else timers.delete(due.id);
    guard(due.f, ...due.a);
  }
  let next = Infinity; for (const t of timers.values()) next = Math.min(next, t.at);
  return next;
}

// ======================================================================= colours: CSS to the VDP-88's palette
const colours = new Map();
const clamp255 = v => Math.max(0, Math.min(255, Math.round(+v || 0)));
function colour(s) { // -> [palette index, alpha 0..255] (alpha 0: draws nothing)
  if (typeof s !== 'string') return [0, 0];
  let c = colours.get(s);
  if (c) return c;
  let r = 0, gr = 0, b = 0, a = 255; const t = s.trim().toLowerCase();
  let m;
  if ((m = /^#([0-9a-f]{3,8})$/.exec(t))) {
    const h = m[1];
    if (h.length === 3 || h.length === 4) { r = parseInt(h[0] + h[0], 16); gr = parseInt(h[1] + h[1], 16); b = parseInt(h[2] + h[2], 16); if (h.length === 4) a = parseInt(h[3] + h[3], 16); }
    else { r = parseInt(h.slice(0, 2), 16); gr = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16); if (h.length === 8) a = parseInt(h.slice(6, 8), 16); }
  } else if ((m = /^rgba?\(([^)]*)\)$/.exec(t))) {
    const p = m[1].split(/[\s,\/]+/).filter(Boolean);
    r = clamp255(p[0]); gr = clamp255(p[1]); b = clamp255(p[2]); if (p.length > 3) a = clamp255((p[3].endsWith('%') ? parseFloat(p[3]) / 100 : +p[3]) * 255);
  } else if (t === 'transparent') a = 0;
  else if (t === 'white') { r = gr = b = 255; }
  const q = v => Math.round(v * 15 / 255);
  c = [N.colour(q(r) << 8 | q(gr) << 4 | q(b)), a];
  colours.set(s, c);
  return c;
}
const fonts = new Map();
const fontOf = css => { let f = fonts.get(css); if (f === undefined) fonts.set(css, f = N.font(String(css))); return f; };
// a font at k framebuffer pixels a unit (LO-RES at two dots a pixel: 11px is Departure Mono 22, 22px its 44): the
// character ROM's face of that pixel size, and how much wider than its size in units it draws ([font, units a
// framebuffer pixel])
const NATIVE_PX = [11, 22, 8, 16, 16, 44]; // (Fonts88.h's F_DEP11, F_DEP22, F_SILK8, F_SILK16, F_PIX16B, F_DEP44)
const fontAt = (css, k) => {
  css = String(css); const m = /(\d+(?:\.\d+)?)px/.exec(css), px = m ? +m[1] : 11, dev = px * (k || 1);
  const f = fontOf(m ? css.replace(m[0], (Math.round(dev * 2) / 2) + 'px') : css), nat = NATIVE_PX[f] || dev;
  return [f, px / nat];
};

// ======================================================================= surfaces: the screen and little canvases
const reg = typeof FinalizationRegistry !== 'undefined' ? new FinalizationRegistry(id => N.free(id)) : null;
class Ctx2D {
  constructor(canvas) {
    this.canvas = canvas; this._st = { tf: [1, 0, 0, 1, 0, 0], alpha: 1, fill: '#000', font: '10px sans-serif', clip: null }; this._stack = []; this._path = [];
    this.imageSmoothingEnabled = false; this.textBaseline = 'alphabetic'; this.textAlign = 'left'; this.lineWidth = 1; this.strokeStyle = '#000';
  }
  get _s() { return this.canvas._surf(); }
  // state
  get globalAlpha() { return this._st.alpha; } set globalAlpha(v) { v = +v; if (v >= 0 && v <= 1) this._st.alpha = v; }
  get fillStyle() { return this._st.fill; } set fillStyle(v) { this._st.fill = v; }
  get font() { return this._st.font; } set font(v) { this._st.font = String(v); }
  save() { this._stack.push(Object.assign({}, this._st, { tf: this._st.tf.slice() })); }
  restore() { const s = this._stack.pop(); if (!s) return; const clipWas = this._st.clip; this._st = s; if (clipWas !== s.clip) this._applyClip(); }
  setTransform(a, b, c, d, e, f) { if (a && typeof a === 'object') { const m = a; this._st.tf = [m.a, m.b, m.c, m.d, m.e, m.f]; } else this._st.tf = [+a, +b, +c, +d, +e, +f]; }
  resetTransform() { this._st.tf = [1, 0, 0, 1, 0, 0]; }
  translate(x, y) { const t = this._st.tf; t[4] += t[0] * x; t[5] += t[3] * y; }
  scale(x, y) { const t = this._st.tf; t[0] *= x; t[3] *= y; }
  getTransform() { const [a, b, c, d, e, f] = this._st.tf; return { a, b, c, d, e, f }; }
  _x(x) { return Math.round(this._st.tf[0] * x + this._st.tf[4]); }
  _y(y) { return Math.round(this._st.tf[3] * y + this._st.tf[5]); }
  _a() { return Math.round(this._st.alpha * 255); }
  _applyClip() { const c = this._st.clip; if (c) N.clip(this._s, c[0], c[1], c[2], c[3]); else N.clip(this._s, 0, 0, -1, -1); }
  // rectangles
  fillRect(x, y, w, h) {
    const x0 = this._x(x), y0 = this._y(y), x1 = this._x(x + w), y1 = this._y(y + h);
    const X = Math.min(x0, x1), Y = Math.min(y0, y1), W = Math.abs(x1 - x0), H = Math.abs(y1 - y0);
    const f = this._st.fill;
    if (f && f._pat) { N.pattern(this._s, X, Y, W, H, f._pat._surf(), this._a()); return; }
    const [ci, a] = colour(f); const al = Math.round(a * this._st.alpha);
    if (al > 0) N.fill(this._s, X, Y, W, H, ci, al);
  }
  clearRect(x, y, w, h) { const x0 = this._x(x), y0 = this._y(y); N.clear(this._s, x0, y0, this._x(x + w) - x0, this._y(y + h) - y0); }
  strokeRect(x, y, w, h) { const [ci, a] = colour(this.strokeStyle); const al = Math.round(a * this._st.alpha), x0 = this._x(x), y0 = this._y(y), x1 = this._x(x + w), y1 = this._y(y + h);
    if (al > 0) { N.fill(this._s, x0, y0, x1 - x0, 1, ci, al); N.fill(this._s, x0, y1 - 1, x1 - x0, 1, ci, al); N.fill(this._s, x0, y0, 1, y1 - y0, ci, al); N.fill(this._s, x1 - 1, y0, 1, y1 - y0, ci, al); } }
  // paths: rectangles (all gfx.js makes), filled as one run or used as the clip
  beginPath() { this._path.length = 0; }
  rect(x, y, w, h) { const x0 = this._x(x), y0 = this._y(y); this._path.push(x0, y0, this._x(x + w) - x0, this._y(y + h) - y0); }
  fill() {
    const f = this._st.fill;
    if (f && f._pat) { for (let i = 0; i < this._path.length; i += 4) N.pattern(this._s, this._path[i], this._path[i + 1], this._path[i + 2], this._path[i + 3], f._pat._surf(), this._a()); return; }
    const [ci, a] = colour(f); const al = Math.round(a * this._st.alpha);
    if (al > 0 && this._path.length) N.rects(this._s, this._path, ci, al);
  }
  clip() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const p = this._path;
    for (let i = 0; i < p.length; i += 4) { x0 = Math.min(x0, p[i]); y0 = Math.min(y0, p[i + 1]); x1 = Math.max(x1, p[i] + p[i + 2]); y1 = Math.max(y1, p[i + 1] + p[i + 3]); }
    if (!p.length) { x0 = y0 = x1 = y1 = 0; }
    const c = this._st.clip;
    if (c) { x0 = Math.max(x0, c[0]); y0 = Math.max(y0, c[1]); x1 = Math.min(x1, c[2]); y1 = Math.min(y1, c[3]); }
    this._st.clip = [x0, y0, Math.max(x0, x1), Math.max(y0, y1)]; this._applyClip();
  }
  moveTo() { N.unsupported('moveTo'); } lineTo() { N.unsupported('lineTo'); } arc() { N.unsupported('arc'); } closePath() {} stroke() { N.unsupported('stroke'); }
  // text: the VDP-88's character ROM
  measureText(s) { const k = Math.abs(this._st.tf[0]) || 1, [f, u] = fontAt(this._st.font, k); return { width: N.measure(f, String(s)) * u, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }; }
  fillText(s, x, y) {
    s = String(s); const k = Math.abs(this._st.tf[0]) || 1, [f, u] = fontAt(this._st.font, k), [ci, a] = colour(this._st.fill), al = Math.round(a * this._st.alpha); if (al <= 0) return;
    if (this.textAlign === 'center' || this.textAlign === 'right' || this.textAlign === 'end') { const w = N.measure(f, s) * u; x -= this.textAlign === 'center' ? w / 2 : w; }
    N.text(this._s, f, this._x(x), this._y(y), s, ci, al);
  }
  // bitmaps
  drawImage(img, a1, a2, a3, a4, a5, a6, a7, a8) {
    const src = img && img._surf ? img._surf() : -1; if (src < 0) return;
    const iw = img.width, ih = img.height; let sx = 0, sy = 0, sw = iw, sh = ih, dx, dy, dw, dh;
    if (a5 !== undefined) { sx = a1; sy = a2; sw = a3; sh = a4; dx = a5; dy = a6; dw = a7; dh = a8; }
    else if (a3 !== undefined) { dx = a1; dy = a2; dw = a3; dh = a4; } else { dx = a1; dy = a2; dw = iw; dh = ih; }
    const x0 = this._x(dx), y0 = this._y(dy);
    N.copy(this._s, src, Math.round(sx), Math.round(sy), Math.round(sw), Math.round(sh), x0, y0, this._x(dx + dw) - x0, this._y(dy + dh) - y0, this._a());
  }
  createPattern(img) { return img && img._surf ? { _pat: img, setTransform() {} } : null; }
  getImageData(x, y, w, h) { return { width: w, height: h, data: new Uint8ClampedArray(Math.max(0, w * h * 4)) }; }
  putImageData() { N.unsupported('putImageData'); }
}
class Canvas {
  constructor(w, h, id) { this._w = w; this._h = h; this._id = id === undefined ? -1 : id; this._ctx = null; this.style = {}; this._on = {}; this.tagName = 'CANVAS'; }
  get width() { return this._w; } set width(v) { v = Math.max(0, v | 0); if (v !== this._w) { this._w = v; this._resize(); } }
  get height() { return this._h; } set height(v) { v = Math.max(0, v | 0); if (v !== this._h) { this._h = v; this._resize(); } }
  // a canvas resized forgets its context's state, as a browser's does; the screen (id 0) is the VDP-88's framebuffer,
  // which takes the video mode's size (HI-RES 1024x640, LO-RES 320x200: gfx.js sets the screen to the mode's pixels)
  _resize() {
    if (this._id >= 0) N.resize(this._id, this._w, this._h);
    if (this._ctx) { this._ctx._st = { tf: [1, 0, 0, 1, 0, 0], alpha: 1, fill: '#000', font: '10px sans-serif', clip: null }; this._ctx._stack = []; this._ctx._path = []; }
    if (this._id === 0) { g.innerWidth = this._w; g.innerHeight = this._h; }
  }
  _surf() { if (this._id < 0) { this._id = N.surface(this._w, this._h); if (reg) reg.register(this, this._id); } return this._id; }
  getContext(kind) { return kind === '2d' ? (this._ctx || (this._ctx = new Ctx2D(this))) : null; }
  getBoundingClientRect() { return { left: 0, top: 0, x: 0, y: 0, width: this._w, height: this._h, right: this._w, bottom: this._h }; }
  addEventListener(n, f) { (this._on[n] || (this._on[n] = [])).push(f); }
  removeEventListener(n, f) { if (this._on[n]) this._on[n] = this._on[n].filter(x => x !== f); }
  _emit(n, e) { for (const f of (this._on[n] || []).slice()) guard(f, e); }
  focus() {} blur() {} setPointerCapture() {} releasePointerCapture() {} remove() {}
}
const screen = new Canvas(1024, 640, 0);
screen.id = 'scr';
g.devicePixelRatio = 1; g.innerWidth = 1024; g.innerHeight = 640;

// The VDP-88's pixel rule (ui/os/toolkit/gfx.js uses it when it is there): lines, polylines, dotted paths, filled polygons,
// discs and rings rasterised in the blitter, the same pixels gfx.js would make, drawn into the screen's context state
const ink = c => { const ctx = screen.getContext('2d'), [ci, a] = colour(window.S88G ? window.S88G.col(c) : c); return [ctx._s, ci, Math.round(a * ctx._st.alpha)]; };
g.S88Blitter = {
  lines(pts, c, wd, close, on, off) { const [s, ci, a] = ink(c); if (a > 0) N.pxLines(s, pts, wd, !!close, on | 0, off | 0, ci, a); },
  fillPoly(pts, c) { const [s, ci, a] = ink(c); if (a > 0) N.pxFillPoly(s, pts, ci, a); },
  disc(x, y, r, c) { const [s, ci, a] = ink(c); if (a > 0) N.pxDisc(s, x, y, r, ci, a); },
  ring(x, y, r, c, wd, a0, a1) { const [s, ci, a] = ink(c); if (a > 0) N.pxRing(s, x, y, r, wd, a0, a1, ci, a); },
};

// Image: PNGs (the floppies' pictures): data: addresses, or files of ui/
g.Image = class Image {
  constructor() { this._id = -1; this.width = 0; this.height = 0; this.naturalWidth = 0; this.naturalHeight = 0; this.complete = false; this.onload = null; this.onerror = null; }
  get src() { return this._src || ''; }
  set src(v) {
    this._src = v = String(v); let bytes = null;
    const m = /^data:[^;,]*;base64,(.*)$/.exec(v);
    if (m) bytes = N.fromBase64(m[1]); else bytes = N.readFile(v.replace(/^\.?\//, ''));
    const r = bytes ? N.decodePng(bytes) : null;
    this.complete = true;
    if (r) { this._id = r[0]; this.width = this.naturalWidth = r[1]; this.height = this.naturalHeight = r[2]; if (reg) reg.register(this, r[0]); setTimeout(() => this.onload && this.onload(), 0); }
    else setTimeout(() => this.onerror && this.onerror(new Error('not a PNG')), 0);
  }
  _surf() { return this._id; }
  decode() { return this._id >= 0 ? Promise.resolve() : Promise.reject(new Error('not a PNG')); }
};

// ======================================================================= document, window, location
const winOn = {};
g.addEventListener = (n, f) => { (winOn[n] || (winOn[n] = [])).push(f); };
g.removeEventListener = (n, f) => { if (winOn[n]) winOn[n] = winOn[n].filter(x => x !== f); };
const winEmit = (n, e) => { for (const f of (winOn[n] || []).slice()) guard(f, e); };
const element = tag => ({ tagName: String(tag).toUpperCase(), style: {}, dataset: {}, classList: { add() {}, remove() {}, contains: () => false }, addEventListener() {}, removeEventListener() {},
  appendChild(c) { return c; }, remove() {}, click() {}, setAttribute() {}, insertAdjacentHTML() {} });
g.document = {
  getElementById: id => (id === 'scr' ? screen : null),
  querySelector: q => (q === 'canvas' || q === '#scr' ? screen : null),
  createElement: tag => (String(tag).toLowerCase() === 'canvas' ? new Canvas(300, 150) : element(tag)),
  body: Object.assign(element('body'), { appendChild: c => c }),
  documentElement: element('html'),
  fonts: { load: () => Promise.resolve([]), ready: Promise.resolve() },
  currentScript: null, hidden: false, visibilityState: 'visible',
  addEventListener: g.addEventListener, removeEventListener: g.removeEventListener,
};
g.location = { hash: '', search: '', href: 's88://ui/index.html', protocol: 's88:', pathname: '/index.html', reload() {} };
g.history = { replaceState() {}, pushState() {} };
g.navigator = { userAgent: 'STELLATE 88 (native)', platform: 'MacIntel', language: 'en' };

// ======================================================================= storage, files, text, bytes
g.localStorage = {
  getItem: k => N.storeGet(String(k)), setItem: (k, v) => N.storeSet(String(k), String(v)), removeItem: k => N.storeRemove(String(k)),
  clear: () => N.storeKeys().forEach(k => N.storeRemove(k)), key: i => N.storeKeys()[i] || null, get length() { return N.storeKeys().length; },
};
const toU8 = x => x instanceof Uint8Array ? x : x instanceof ArrayBuffer ? new Uint8Array(x) : ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : new Uint8Array(N.utf8Encode(String(x)));
const own = u => { const c = new Uint8Array(u.length); c.set(u); return c; };
g.TextEncoder = class TextEncoder { get encoding() { return 'utf-8'; } encode(s = '') { return new Uint8Array(N.utf8Encode(String(s))); } };
g.TextDecoder = class TextDecoder { constructor(l) { this.encoding = l || 'utf-8'; } decode(b) { if (!b) return ''; const u = toU8(b); return N.utf8Decode(own(u).buffer); } };
g.btoa = s => N.btoa(String(s));
g.atob = s => N.atob(String(s));
g.Blob = class Blob {
  constructor(parts = [], o = {}) { const us = parts.map(p => p instanceof Blob ? p._u : toU8(p)); const n = us.reduce((a, u) => a + u.length, 0); this._u = new Uint8Array(n); let k = 0; for (const u of us) { this._u.set(u, k); k += u.length; } this.type = o.type || ''; }
  get size() { return this._u.length; }
  arrayBuffer() { return Promise.resolve(own(this._u).buffer); }
  text() { return Promise.resolve(N.utf8Decode(own(this._u).buffer)); }
  stream() { const u = this._u; return { _u: u, pipeThrough: t => ({ _u: t._run(u) }) }; }
};
class ZStream { constructor(fmt, compress) { this.fmt = fmt || 'deflate'; this.compress = compress; } _run(u) { const r = N.zlib(own(u).buffer, this.fmt, this.compress); if (!r) throw new TypeError('bad ' + this.fmt + ' data'); return new Uint8Array(r); } }
g.CompressionStream = class CompressionStream extends ZStream { constructor(f) { super(f, true); } };
g.DecompressionStream = class DecompressionStream extends ZStream { constructor(f) { super(f, false); } };
class Response {
  constructor(body, o = {}) { this._u = body == null ? new Uint8Array(0) : body._u ? body._u : toU8(body); this.status = o.status || 200; this.ok = this.status >= 200 && this.status < 300; }
  arrayBuffer() { return Promise.resolve(own(this._u).buffer); }
  text() { return Promise.resolve(N.utf8Decode(own(this._u).buffer)); }
  json() { return this.text().then(JSON.parse); }
  blob() { return Promise.resolve(new g.Blob([this._u])); }
}
g.Response = Response;
const blobs = new Map(); let blobN = 1;
g.URL = class URL { constructor(u) { this.href = String(u); } static createObjectURL(b) { const k = 'blob:s88/' + blobN++; blobs.set(k, b); return k; } static revokeObjectURL(k) { blobs.delete(k); } };
// fetch: the files of ui/ (the machine's ROM disk), read through the FDC-88's host side
g.fetch = url => {
  const p = String(url && url.url || url).replace(/^s88:\/\/ui\//, '').replace(/^\.?\//, '').replace(/[?#].*$/, '');
  if (blobs.has(p)) return Promise.resolve(new Response(blobs.get(p)));
  const b = N.readFile(p);
  return Promise.resolve(b ? new Response(new Uint8Array(b)) : new Response(null, { status: 404 }));
};

// ======================================================================= the backend: the command port (as ui/web-backend.js)
const listeners = { s88status: new Set() };
const decode = r => (r == null ? null : JSON.parse(r));
g.S88Web = {
  call: (cmd, ...args) => new Promise((resolve, reject) => { try { resolve(decode(N.call(String(cmd), JSON.stringify(args)))); } catch (e) { reject(e); } }),
  addEventListener: (name, fn) => { (listeners[name] || (listeners[name] = new Set())).add(fn); },
  removeEventListener: (name, fn) => { listeners[name] && listeners[name].delete(fn); },
  start: () => true,
  context: () => ({ state: 'running', sampleRate: N.sampleRate() }),
  ready: () => Promise.resolve(),
  midi: (status, d1, d2) => N.midi(status, d1, d2),
  enableMidi: () => Promise.resolve(true), // CoreMIDI: every source is always in (IO-88)
  // MIDI out (spec 60): the destinations by name (ui/midi-io.js's ports()), and the setup: each port's destination to
  // the IO-88 (MidiOut88), the clock, the offsets and whose clock leads to the engine (M.midiSetup's, as the browser's)
  midiPorts: () => JSON.parse(N.midiPorts()),
  midiSetup: c => {
    N.midiRoute(JSON.stringify([0, 1, 2, 3].map(p => String((c.out || [])[p] || ''))));
    const clock = (c.clock || []).reduce((m, on, p) => m | (on ? 1 << p : 0), 0), offsets = (c.offset || []).map(x => Math.max(-500, Math.min(500, Math.round(+x || 0))));
    N.call('midiOut', JSON.stringify([{ clock, offsets, clockIn: c.src === 1 ? 1 : 0 }]));
    return { out: [0, 1, 2, 3].map(p => String((c.out || [])[p] || '')), offset: offsets, clock: c.clock || [0, 0, 0, 0], src: c.src === 1 ? 1 : 0, clockIn: c.clockIn || '' };
  },
  native: true,
  // the machine's start-up log: its devices as they came up (src/machine/Stellate88.cpp), for the start-up screen
  machineLog: Object.assign(() => JSON.parse(N.machineLog()), { version: () => N.machineLogVersion() }),
};
// the keyboard and the clipboard (ui/bridge.js's M.clipboard and M.keyFocus): SDL's clipboard (a headless run: the
// machine's own copy), and SDL's text input on while a text field is open (textOn: its text events will come)
let textOn = false;
g.S88Web.clipboard = { write: s => N.clipboardSet(String(s)), read: () => N.clipboardGet() };
g.S88Web.keyFocus = on => { textOn = !!N.textInput(!!on); return textOn; };
// the start-up screen's mode, when the machine says (a headless run: off, unless --boot)
if (N.bootMode()) g.S88BootMode = N.bootMode();

// ======================================================================= the machine calls in here
const mods = m => ({ shiftKey: !!(m & 1), altKey: !!(m & 2), ctrlKey: !!(m & 4), metaKey: !!(m & 8) });
const ui = () => g.STELLATE88_UI;
g.__host = {
  tick(ms) { now = Math.max(now, ms); return runTimers(); },
  frame(ms) { now = Math.max(now, ms); const q = raf; raf = []; for (const r of q) guard(r.f, now); return runTimers(); },
  status(json) { for (const fn of listeners.s88status) guard(fn, json); },
  // a mouse, a finger or a pen (IO-88): a PointerEvent; DMAOS follows the primary pointer, as a browser's mouse
  pointer(type, x, y, button, buttons, m, id = 1, kind = 'mouse', pressure = 0.5, tiltX = 0, tiltY = 0, primary = true) {
    if (!primary) return;
    const e = Object.assign({ type: 'pointer' + type, clientX: x, clientY: y, offsetX: x, offsetY: y, pointerId: id, pointerType: kind, isPrimary: primary, pressure, tiltX, tiltY,
      width: 1, height: 1, button, buttons, detail: 1, target: screen, preventDefault() {}, stopPropagation() {} }, mods(m));
    screen._emit('pointer' + type, e);
  },
  wheel(x, y, dx, dy, m) { screen._emit('wheel', Object.assign({ type: 'wheel', clientX: x, clientY: y, deltaX: dx, deltaY: dy, deltaMode: 0, target: screen, preventDefault() {}, stopPropagation() {} }, mods(m))); },
  key(type, key, code, m, repeat) {
    // a text field open and the window's text input on: a key that types a character comes again as text (below), as
    // the input method makes it (an accent from option-E then E, kana): its key is not typed twice
    const K = g.S88K;
    if (textOn && type === 'keydown' && K && K.edit && !(m & (4 | 8)) && K.printable && K.printable(key)) return;
    winEmit(type, Object.assign({ type, key, code, repeat: !!repeat, target: screen, preventDefault() {}, stopPropagation() {} }, mods(m)));
  },
  text(s) { const K = g.S88K; if (K && K.edit) guard(() => K.typeText(s)); }, // the window's text input (SDL_EVENT_TEXT_INPUT)
  command(id) { // the menu bar: DMAOS's own commands
    const C = g.S88C; if (!C) return false;
    // Edit's Undo, Redo, Cut, Copy, Paste and Select All: the open text field's, else the keys they stand for (cmd-Z
    // undoes the song; cmd-C, X, V, A are the notes' on NOTES)
    const K = g.S88K, fieldCmd = { 'edit.undo': 'undo', 'edit.redo': 'redo', 'edit.cut': 'cut', 'edit.copy': 'copy', 'edit.paste': 'paste', 'edit.selectAll': 'selectAll' }[id];
    if (fieldCmd && K && K.edit) { guard(() => K.editCmd(fieldCmd)); return true; }
    const asKey = { 'edit.cut': 'x', 'edit.copy': 'c', 'edit.paste': 'v', 'edit.selectAll': 'a' }[id];
    if (asKey) { for (const type of ['keydown', 'keyup']) winEmit(type, Object.assign({ type, key: asKey, code: 'Key' + asKey.toUpperCase(), repeat: false, target: screen, preventDefault() {}, stopPropagation() {} }, mods(8))); return true; }
    // view.lores toggles the video mode (LO-RES 320x200 / HI-RES 1024x640): gfx.js resizes the screen, the framebuffer follows
    if (id === 'file.save' || id === 'file.export' || id === 'edit.undo' || id === 'edit.redo' || id === 'file.new' || id === 'file.open' || id === 'view.lores') { guard(() => C.exec(id, {})); return true; }
    return false;
  },
  // files from the Finder (a double-click, a drop on the Dock icon), the Open menu or a drop on the window: the first
  // song among them opens, as a drop on a browser's page does (ui/os/shell/drop.js, V.openFiles). names[i] goes with bufs[i]
  async openFiles(names, bufs) {
    const U = ui(); if (!U || !U.V.openFiles) return false;
    try { const r = await U.V.openFiles(names.map((name, i) => ({ name, bytes: new Uint8Array(bufs[i]) }))); g.__host.lastOpen = r; return r.ok; }
    catch (e) { console.error(e); return false; }
  },
  openFloppy(name, bytes) { return g.__host.openFiles([name], [bytes]); },
  // files held over the window (SDL's drop position): DROP TO LOAD, until they are dropped or stop moving
  dragOver(n) { const U = ui(); if (U && U.V.dragOver) U.V.dragOver(n | 0); },
  dragEnd() { const U = ui(); if (U && U.V.dragEnd) U.V.dragEnd(); },
  errors: () => (ui() && ui().V.errors.length) | 0,
};
})();
