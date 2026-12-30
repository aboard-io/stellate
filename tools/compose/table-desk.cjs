// A song with an empty track for the Room.
// - table(bpm): public command-graph desk for guest scripts (tools/compose/table-guest.cjs).
// - roomDesk({ screen, bpm }): mounts the real 3D Room (ui/table/page.js + HUD + tape sheet)
//   in node at desk (1440x900, mouse) or phone (390x844, touch), driving real pointer events
//   and DOM clicks with honest motion, idle, menu, scroll, travel and help counting.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { deskHost } = require('./host.cjs');
const { sit } = require('./session.cjs');

const ROOT = path.resolve(__dirname, '../..');

/** @param {number} [bpm] */
async function table(bpm = 100) {
  const b = await sit(), win = deskHost(), A = win.S88App, T = win.S88Tabletop;
  const run = async (/** @type {string} */ id, /** @type {DeskArgs} */ args = {}) => {
    const result = await b.run(id, args);
    if (process.env.LOG) process.stderr.write(id + ' ' + JSON.stringify(args) + '\n');
    if (!result.ok) throw Error(id + ': ' + result.why);
  };
  await run('song.bpm', { value: bpm });
  await run('track.add', { mode: 0 });
  A.U.track = b.song().tracks.length - 1;
  b.log.length = 0;
  return {
    ...b,
    run,
    A,
    T,
    table: () => A.tabletop(),
    tape: () => b.song().tapeTable,
    called: (/** @type {DeskThing | undefined} */ t) => {
      if (!t) throw Error('Missing table component');
      return T.called(A.tabletop(), t);
    },
  };
}

// ---- Minimal stub DOM + 2D Canvas + WebGL2 for mounting the real 3D Room in node
function make2dCtx() {
  return {
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter',
    font: '', textAlign: 'left', textBaseline: 'alphabetic',
    setTransform() {}, clearRect() {}, fillRect() {}, strokeRect() {},
    beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, stroke() {}, fillText() {},
    createLinearGradient() { return { addColorStop() {} }; },
    measureText(/** @type {unknown} */ s) { return { width: String(s || '').length * 7 }; },
  };
}

function makeWebGL2() {
  let texSeq = 0;
  const gl = {
    VERTEX_SHADER: 0x8B31, FRAGMENT_SHADER: 0x8B30, COMPILE_STATUS: 0x8B81,
    ARRAY_BUFFER: 0x8892, ELEMENT_ARRAY_BUFFER: 0x8893, STATIC_DRAW: 0x88E4, DYNAMIC_DRAW: 0x88E8,
    FLOAT: 0x1406, UNSIGNED_INT: 0x1405, UNSIGNED_BYTE: 0x1401,
    TEXTURE_2D: 0x0DE1, TEXTURE_CUBE_MAP: 0x8513, TEXTURE_CUBE_MAP_POSITIVE_X: 0x8515,
    TEXTURE0: 0x84C0, TEXTURE1: 0x84C1, TEXTURE2: 0x84C2, TEXTURE3: 0x84C3, TEXTURE4: 0x84C4, TEXTURE5: 0x84C5,
    RGBA: 0x1908, RGBA8: 0x8058, SRGB8_ALPHA8: 0x8C43, RED: 0x1903, R8: 0x8229,
    DEPTH_COMPONENT: 0x1902, DEPTH_COMPONENT24: 0x81A6, DEPTH_ATTACHMENT: 0x8D00,
    COLOR_ATTACHMENT0: 0x8CE0, FRAMEBUFFER: 0x8D40, RENDERBUFFER: 0x8D41,
    TEXTURE_MIN_FILTER: 0x2801, TEXTURE_MAG_FILTER: 0x2800, TEXTURE_WRAP_S: 0x2802, TEXTURE_WRAP_T: 0x2803,
    TEXTURE_COMPARE_MODE: 0x884C, COMPARE_REF_TO_TEXTURE: 0x884E,
    LINEAR: 0x2601, LINEAR_MIPMAP_LINEAR: 0x2703, NEAREST: 0x2600,
    REPEAT: 0x2901, CLAMP_TO_EDGE: 0x812F, UNPACK_ALIGNMENT: 0x0CF5,
    DEPTH_TEST: 0x0B71, BLEND: 0x0BE2, SCISSOR_TEST: 0x0C11, CULL_FACE: 0x0B44, POLYGON_OFFSET_FILL: 0x8037,
    COLOR_BUFFER_BIT: 0x4000, DEPTH_BUFFER_BIT: 0x0100,
    SRC_ALPHA: 0x0302, ONE_MINUS_SRC_ALPHA: 0x0303, ONE: 1, ZERO: 0, SRC_COLOR: 0x0300,
    LESS: 0x0201, LEQUAL: 0x0203, TRIANGLES: 4, TRIANGLE_STRIP: 5, NONE: 0,
    MAX_VERTEX_UNIFORM_VECTORS: 0x8DFB, MAX_FRAGMENT_UNIFORM_VECTORS: 0x8DFD,
    calls: 0, isContextLost: () => false, getParameter: () => 512, getExtension: () => null, getError: () => 0,
    createProgram: () => ({}), createShader: () => ({}),
    shaderSource() {}, compileShader() {}, attachShader() {}, linkProgram() {}, useProgram() {},
    getShaderParameter: () => true, getShaderInfoLog: () => '', getUniformLocation: (/** @type {unknown} */ _p, /** @type {string} */ n) => ({ n }),
    createVertexArray: () => ({}), bindVertexArray() {}, deleteVertexArray() {},
    createBuffer: () => ({}), bindBuffer() {}, bufferData() {}, bufferSubData() {}, deleteBuffer() {},
    enableVertexAttribArray() {}, vertexAttribPointer() {}, vertexAttribDivisor() {},
    createTexture: () => ({ id: ++texSeq }), activeTexture() {}, bindTexture() {},
    texImage2D() {}, texSubImage2D() {}, texParameteri() {}, generateMipmap() {}, pixelStorei() {}, deleteTexture() {},
    createFramebuffer: () => ({}), bindFramebuffer() {}, framebufferTexture2D() {}, drawBuffers() {},
    createRenderbuffer: () => ({}), bindRenderbuffer() {}, renderbufferStorage() {}, framebufferRenderbuffer() {},
    viewport() {}, scissor() {}, clearColor() {}, clear() {},
    enable() {}, disable() {}, depthMask() {}, colorMask() {}, depthFunc() {}, blendFunc() {}, polygonOffset() {},
    uniform1i() {}, uniform1f() {}, uniform2f() {}, uniform2fv() {}, uniform3f() {}, uniform3fv() {},
    uniform4f() {}, uniform4fv() {}, uniformMatrix4fv() {},
    drawArrays() {}, drawElements() {}, drawArraysInstanced() {}, drawElementsInstanced() {},
  };
  /** @param {PropertyKey} key @returns {key is keyof typeof gl} */
  const known = key => Object.hasOwn(gl, key);
  return new Proxy(gl, {
    get(target, prop) {
      if (known(prop)) return target[prop];
      if (typeof prop === 'string' && /^[A-Z0-9_]+$/.test(prop)) return 1;
      return () => {};
    },
  });
}

/** @typedef {{ type: string; target?: StubEl | null; currentTarget?: StubEl | null; button?: number; detail?: number; pointerId?: number; pointerType?: string; clientX?: number; clientY?: number; key?: string; defaultPrevented?: boolean; preventDefault(): void; stopPropagation(): void }} StubEvent */
/** @typedef {{ hidden: boolean; activeElement: StubEl | null; body: StubEl; listeners: Map<string, Array<(ev: StubEvent) => void>>; createElement(tag: string): StubEl; createDocumentFragment(): StubEl; createTextNode(t: string): string; querySelector(sel: string): StubEl | null; querySelectorAll(sel: string): StubEl[]; addEventListener(type: string, fn: (ev: StubEvent) => void): void; removeEventListener(type: string, fn: (ev: StubEvent) => void): void }} StubDoc */

/** @param {StubEl} el @param {string} sel @returns {boolean} */
function matchesSel(el, sel) {
  const parts = sel.split(',').map(s => s.trim()).filter(Boolean);
  if (parts.length > 1) return parts.some(p => matchesSel(el, p));
  const chain = sel.trim().split(/\s+/);
  if (chain.length > 1) {
    const last = chain[chain.length - 1];
    if (!last || !matchesSel(el, last)) return false;
    const rest = chain.slice(0, -1).join(' ');
    for (let up = el.parentNode; up; up = up.parentNode) {
      if (matchesSel(up, rest)) return true;
    }
    return false;
  }
  if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
  const dm = /^\[data-([a-z-]+)="([^"]+)"\]$/.exec(sel);
  if (dm && dm[1] && dm[2] != null) {
    const key = dm[1].replace(/-([a-z])/g, (_, /** @type {string} */ c) => c.toUpperCase());
    return el.dataset[key] === dm[2];
  }
  const roleM = /^\[role=([^\]]+)\]$/.exec(sel);
  if (roleM && roleM[1]) return el.getAttribute('role') === roleM[1].replace(/^"|"$/g, '');
  if (sel === 'button:not(:disabled)') return el.tagName === 'BUTTON' && !el.disabled;
  return el.tagName.toLowerCase() === sel.toLowerCase();
}

class StubEl {
  /** @param {string} tag @param {StubDoc} doc @param {number} w @param {number} h */
  constructor(tag, doc, w, h) {
    this.tagName = tag.toUpperCase();
    this.ownerDocument = doc;
    /** @type {StubEl[]} */
    this.children = [];
    /** @type {StubEl | null} */
    this.parentNode = null;
    /** @type {Map<string, string>} */
    this.attrs = new Map();
    /** @type {Record<string, string>} */
    this.dataset = {};
    /** @type {Record<string, string | ((k: string, v: string) => void)>} */
    this.style = { left: '', top: '', width: '', height: '', display: '', transform: '', setProperty() {} };
    /** @type {Map<string, Array<(ev: StubEvent) => void>>} */
    this.listeners = new Map();
    this.className = '';
    this.hidden = false;
    this.disabled = false;
    this.tabIndex = 0;
    this._text = '';
    this.innerHTML = '';
    this.width = 0;
    this.height = 0;
    this._w = w;
    this._h = h;
    this.scrollTop = 0;
    this.scrollLeft = 0;
    /** @type {{ left: number; top: number; width: number; height: number } | null} */
    this._box = null;
    /** @type {object | null} */
    this._gl = null;
    /** @type {object | null} */
    this._ctx2d = null;
    this.classList = {
      add: (/** @type {string[]} */ ...cs) => {
        for (const c of cs) if (c && !this.className.split(/\s+/).includes(c)) this.className = (this.className + ' ' + c).trim();
      },
      remove: (/** @type {string[]} */ ...cs) => {
        this.className = this.className.split(/\s+/).filter(c => c && !cs.includes(c)).join(' ');
      },
      toggle: (/** @type {string} */ c, /** @type {boolean} */ f) => {
        if (f) this.classList.add(c); else this.classList.remove(c);
      },
      contains: (/** @type {string} */ c) => this.className.split(/\s+/).includes(c),
    };
  }
  get parentElement() { return this.parentNode; }
  /** @returns {boolean} */
  get isConnected() { return Boolean(this.parentNode || this === this.ownerDocument.body); }
  /** @returns {StubEl | null} */
  get firstChild() { return this.children[0] || null; }
  /** @returns {StubEl | null} */
  get lastChild() { return this.children[this.children.length - 1] || null; }
  /** @returns {StubEl | null} */
  get firstElementChild() { return this.children[0] || null; }
  get clientWidth() { return this._box ? this._box.width : this._w; }
  get clientHeight() { return this._box ? this._box.height : this._h; }
  get offsetWidth() { return this.clientWidth; }
  get offsetHeight() { return this.clientHeight; }
  get offsetLeft() { return this._box ? this._box.left : 0; }
  get offsetTop() { return this._box ? this._box.top : 0; }
  get scrollWidth() { return this.clientWidth; }
  get scrollHeight() { return Math.max(this.clientHeight, this.children.length * 40); }
  /** @returns {string} */
  get textContent() {
    if (this.children.length === 0) return this._text;
    return [this._text, ...this.children.map(c => c.textContent)].filter(Boolean).join(' ').trim();
  }
  /** @param {string} v */
  set textContent(v) { this._text = String(v ?? ''); this.children.length = 0; }
  getBoundingClientRect() {
    if (this._box) {
      const b = this._box;
      return { left: b.left, top: b.top, width: b.width, height: b.height, right: b.left + b.width, bottom: b.top + b.height };
    }
    return { left: 0, top: 0, width: this._w, height: this._h, right: this._w, bottom: this._h };
  }
  getClientRects() { return this.hidden ? [] : [this.getBoundingClientRect()]; }
  /** @param {string} k @param {string} v */
  setAttribute(k, v) {
    this.attrs.set(k, String(v));
    if (k === 'class') this.className = String(v);
    if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-([a-z])/g, (_, /** @type {string} */ c) => c.toUpperCase())] = String(v);
  }
  /** @param {string} k */
  removeAttribute(k) { this.attrs.delete(k); }
  /** @param {string} k */
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  /** @param {string} k */
  hasAttribute(k) { return this.attrs.has(k); }
  /** @param {(StubEl | string | null | undefined | (StubEl | string | null | undefined)[])[]} kids */
  append(...kids) {
    for (const k of kids.flat()) {
      if (!k) continue;
      if (typeof k === 'string') { this._text += (this._text ? ' ' : '') + k; continue; }
      if (k.tagName === 'FRAGMENT') { this.append(...k.children); continue; }
      k.parentNode = this;
      k._w = this._w; k._h = this._h;
      this.children.push(k);
    }
  }
  /** @param {StubEl} k */
  appendChild(k) { this.append(k); return k; }
  /** @param {(StubEl | string | null | undefined | (StubEl | string | null | undefined)[])[]} kids */
  replaceChildren(...kids) { this.children.length = 0; this._text = ''; this.append(...kids); }
  /** @param {(StubEl | string | null | undefined)[]} kids */
  after(...kids) {
    const p = this.parentNode;
    if (!p) return;
    const i = p.children.indexOf(this);
    if (i < 0) return;
    for (const k of kids) {
      if (k && typeof k !== 'string') { k.parentNode = p; p.children.splice(i + 1, 0, k); }
    }
  }
  remove() {
    if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this);
    this.parentNode = null;
  }
  /** @param {StubEl | null | undefined} node */
  contains(node) { let cur = node || null; while (cur) { if (cur === this) return true; cur = cur.parentNode; } return false; }
  /** @param {string} sel */
  matches(sel) { return matchesSel(this, sel); }
  /** @param {string} sel @returns {StubEl | null} */
  closest(sel) {
    /** @type {StubEl | null} */
    let cur = this;
    while (cur) { if (cur.matches(sel)) return cur; cur = cur.parentNode; }
    return null;
  }
  /** @param {string} type @param {(ev: StubEvent) => void} fn */
  addEventListener(type, fn) {
    const list = this.listeners.get(type);
    if (list) list.push(fn); else this.listeners.set(type, [fn]);
  }
  /** @param {string} type @param {(ev: StubEvent) => void} fn */
  removeEventListener(type, fn) {
    const list = this.listeners.get(type);
    if (list) this.listeners.set(type, list.filter(f => f !== fn));
  }
  /** @param {StubEvent} ev */
  dispatchEvent(ev) {
    ev.target = this;
    ev.currentTarget = this;
    for (const fn of (this.listeners.get(ev.type) || []).slice()) fn(ev);
  }
  click() {
    this.dispatchEvent({ type: 'click', detail: 1, button: 0, preventDefault() {}, stopPropagation() {} });
  }
  setPointerCapture() {}
  focus() { this.ownerDocument.activeElement = this; }
  /** @param {string} sel @returns {StubEl | null} */
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  /** @param {string} sel @returns {StubEl[]} */
  querySelectorAll(sel) {
    /** @type {StubEl[]} */
    const out = [];
    /** @param {StubEl} n */
    const walk = n => {
      for (const c of n.children) {
        if (matchesSel(c, sel)) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  /** @param {string} kind */
  getContext(kind) {
    if (kind === 'webgl2') return this._gl || (this._gl = makeWebGL2());
    if (kind === '2d') return this._ctx2d || (this._ctx2d = make2dCtx());
    return null;
  }
}

const ROOM_LOAD_ORDER = [
  'ui/kit/plain.js', 'ui/kit/icons.js', 'ui/kit/controls.js',
  'ui/music-labels.js', 'ui/tape-studio.js', 'ui/tape-stuffs.js',
  'ui/tape-materials.js', 'ui/tape-batch.js', 'ui/tape-room.js',
  'ui/table/tape.js', 'ui/table/play-map.js', 'ui/table/stand.js',
  'ui/table/piano-roll.js', 'ui/table/piano-hand.js', 'ui/table/grip-hand.js',
  'ui/table/players.js', 'ui/table/throw-hand.js', 'ui/room/synth-hand.js',
  'ui/room/cables.js',
  'ui/room/hud/springs.js', 'ui/room/hud/sound.js', 'ui/room/hud/label.js',
  'ui/room/hud/slide.js', 'ui/room/hud/switch.js', 'ui/room/hud/choice.js',
  'ui/room/hud/panel.js', 'ui/room/hud/ring.js', 'ui/room/hud/tray.js',
  'ui/room/hud/focus.js', 'ui/room/hud/hud.js', 'ui/table/page.js',
];

/** @param {unknown} v @returns {v is DeskRoomRuntime} */
function isRoomRuntime(v) {
  return !!v && typeof v === 'object' && 'S88Table' in v && 'S88HudTray' in v && 'S88HudPanel' in v && 'S88HudRing' in v;
}

/**
 * Mount the real 3D Room in node at desk (1440x900, mouse) or phone (390x844, touch).
 * Every UI gesture sends real pointer/click events and counts motions, idle moves,
 * menus opened, page/sheet scrolls, pixel travel, refusals and command-graph help.
 * @param {{ screen?: 'desk' | 'phone'; bpm?: number }} [o]
 */
async function roomDesk({ screen = 'desk', bpm = 100 } = {}) {
  const phone = screen === 'phone';
  const vw = phone ? 390 : 1440;
  const vh = phone ? 844 : 900;
  const pointerType = phone ? 'touch' : 'mouse';

  const b = await sit();
  const baseWin = deskHost();
  const { C, M } = b;
  const A = baseWin.S88App;
  const T = baseWin.S88Tabletop;

  /** @type {StubDoc} */
  const doc = {
    hidden: false,
    activeElement: null,
    listeners: new Map(),
    get body() { return body; },
    createElement(tag) { return new StubEl(tag, doc, vw, vh); },
    createDocumentFragment() { return new StubEl('fragment', doc, vw, vh); },
    createTextNode(t) { return String(t); },
    querySelector(sel) { return doc.body.querySelector(sel); },
    querySelectorAll(sel) { return doc.body.querySelectorAll(sel); },
    addEventListener(type, fn) {
      const list = doc.listeners.get(type);
      if (list) list.push(fn); else doc.listeners.set(type, [fn]);
    },
    removeEventListener(type, fn) {
      const list = doc.listeners.get(type);
      if (list) doc.listeners.set(type, list.filter(f => f !== fn));
    },
  };
  const body = new StubEl('body', doc, vw, vh);

  /** @type {Array<(ms: number) => void>} */
  const rafQueue = [];
  /** @type {Map<string, Array<(ev: StubEvent) => void>>} */
  const winListeners = new Map();
  let nowMs = 1000;

  class StubImage {
    _src = '';
    /** @type {(() => void) | null} */
    onload = null;
    /** @param {string} v */
    set src(v) { this._src = v; if (this.onload) this.onload(); }
    get src() { return this._src; }
  }
  const addWin = (/** @type {string} */ t, /** @type {(ev: StubEvent) => void} */ fn) => {
    const list = winListeners.get(t);
    if (list) list.push(fn); else winListeners.set(t, [fn]);
  };
  const remWin = (/** @type {string} */ t, /** @type {(ev: StubEvent) => void} */ fn) => {
    const list = winListeners.get(t);
    if (list) winListeners.set(t, list.filter(f => f !== fn));
  };

  const envPatch = {
    document: doc,
    Node: StubEl,
    Element: StubEl,
    HTMLElement: StubEl,
    Image: StubImage,
    innerWidth: vw,
    innerHeight: vh,
    devicePixelRatio: phone ? 2 : 1,
    CSS: { escape: (/** @type {string} */ s) => String(s).replace(/([^\w-])/g, '\\$1') },
    DOMRect: class {
      /** @param {number} [x] @param {number} [y] @param {number} [w] @param {number} [h] */
      constructor(x = 0, y = 0, w = 0, h = 0) {
        this.x = x; this.y = y; this.left = x; this.top = y;
        this.width = w; this.height = h; this.right = x + w; this.bottom = y + h;
      }
    },
    requestAnimationFrame: (/** @type {(ms: number) => void} */ fn) => { rafQueue.push(fn); return rafQueue.length; },
    cancelAnimationFrame: () => {},
    matchMedia: (/** @type {string} */ q) => ({
      matches: /prefers-reduced-motion/.test(q) ? true : phone && /coarse|max-width/.test(q),
      addEventListener() {},
      removeEventListener() {},
    }),
    IntersectionObserver: class {
      /** @param {(entries: Array<{ isIntersecting: boolean }>) => void} cb */
      constructor(cb) { this.cb = cb; }
      observe() { this.cb([{ isIntersecting: true }]); }
      disconnect() {}
    },
    addEventListener: addWin,
    removeEventListener: remWin,
  };
  Object.assign(globalThis, envPatch);
  Object.assign(baseWin, envPatch, {
    S88Rooms: { stand() {} },
    S88TableHands: { load() {}, ready: () => false, make: () => null, push: () => null },
    S88VideoPlay: { revision: 0, release() {} },
    S88VideoPanel: { shown: () => false, close() {} },
    S88BenchPanel: { shown: () => false, close() {} },
    S88Hold: { start: () => true },
    S88RoomSynth: { look: { shapes: () => ({}), draw() {} }, laid: new Map(), under: () => null },
    S88RoomLive: { stop() {}, has: () => false, touch: () => false },
    S88RoomOptics: { draw() {}, release() {}, depthOf: () => null },
  });

  for (const rel of ROOM_LOAD_ORDER) {
    vm.runInThisContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { filename: rel });
  }
  if (!isRoomRuntime(baseWin)) throw Error('Room UI failed to load');
  const win = baseWin;
  win.S88TapeRoom.feed = () => ({ now: () => ({ state: 'EMPTY', turns: [], swings: [], heads: [], taking: [] }), map() {}, barks() {}, end() {} });

  const stepFrames = (count = 3) => {
    for (let i = 0; i < count; ++i) {
      nowMs += 17;
      const fns = rafQueue.splice(0);
      for (const fn of fns) fn(nowMs);
    }
  };

  // Initial song setup (empty track for the Room)
  await b.run('song.bpm', { value: bpm });
  await b.run('track.add', { mode: 0 });
  A.U.track = b.song().tracks.length - 1;

  const stageEl = doc.createElement('div');
  doc.body.append(stageEl);
  win.S88Table.mount(stageEl, {
    leave: () => { win.S88Table.stop(); },
    play: () => {},
    playing: () => false,
    undo: () => C.exec('edit.undo', {}),
    canUndo: () => Boolean(C.when?.('edit.undo', {})),
    bar: () => '1.1',
    selectedTrack: () => A.U.track,
    toast: () => {},
    roomStarts: () => T.START.map(s => ({ table: s.id, name: s.name || s.id, src: { folder: 'first' } })),
  });
  const canvas = stageEl.querySelector('.rh-canvas');
  if (!canvas) throw Error('Mounted room canvas missing');
  const page = win.S88Table.page;
  if (!page) throw Error('Mounted room page missing');

  // ---- Honest hand metrics: pointer travel, motions, idle, menus, scrolls, refusals, help offers
  const metrics = { motions: 0, idle: 0, refused: 0, menus: 0, scrolls: 0, travel: 0, offers: 0, blank: 0 };
  let measuring = false;
  let lastX = vw * 0.5;
  let lastY = vh * 0.5;
  let ptrSeq = 1;

  const rawExec = C.exec.bind(C);
  C.exec = (id, args, options) => {
    const res = rawExec(id, args, options);
    if (measuring) {
      if (res === false) {
        ++metrics.refused;
      } else {
        ++metrics.offers;
        const next = C.help?.next({ most: 3 }) || [];
        if (!next.some(h => /^room\./.test(h.command))) ++metrics.blank;
      }
    }
    return res;
  };

  /** @param {number} x @param {number} y */
  const moveHandTo = (x, y) => {
    if (measuring) metrics.travel += Math.hypot(x - lastX, y - lastY);
    lastX = x;
    lastY = y;
  };

  /** @param {() => void} act @param {boolean} [countIdle] */
  const measureMotion = (act, countIdle = true) => {
    const was = M.song;
    act();
    if (measuring) {
      ++metrics.motions;
      if (countIdle && M.song === was) ++metrics.idle;
    }
  };

  /** @param {number} x @param {number} y @param {{ button?: number }} [opts] */
  const tapCanvas = (x, y, opts = {}) => {
    const button = opts.button ?? 0;
    const pt = button === 2 ? 'mouse' : pointerType;
    moveHandTo(x, y);
    measureMotion(() => {
      const id = ++ptrSeq;
      canvas.dispatchEvent({ type: 'pointerdown', pointerId: id, button, clientX: x, clientY: y, pointerType: pt, preventDefault() {}, stopPropagation() {} });
      canvas.dispatchEvent({ type: 'pointerup', pointerId: id, button, clientX: x, clientY: y, pointerType: pt, preventDefault() {}, stopPropagation() {} });
      stepFrames(3);
    });
  };

  /** @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {number} [steps] */
  const dragCanvas = (x0, y0, x1, y1, steps = 6) => {
    moveHandTo(x0, y0);
    measureMotion(() => {
      const id = ++ptrSeq;
      canvas.dispatchEvent({ type: 'pointerdown', pointerId: id, button: 0, clientX: x0, clientY: y0, pointerType, preventDefault() {}, stopPropagation() {} });
      for (let i = 1; i <= steps; ++i) {
        const mx = x0 + (x1 - x0) * (i / steps);
        const my = y0 + (y1 - y0) * (i / steps);
        moveHandTo(mx, my);
        canvas.dispatchEvent({ type: 'pointermove', pointerId: id, button: 0, clientX: mx, clientY: my, pointerType, preventDefault() {}, stopPropagation() {} });
      }
      canvas.dispatchEvent({ type: 'pointerup', pointerId: id, button: 0, clientX: x1, clientY: y1, pointerType, preventDefault() {}, stopPropagation() {} });
      stepFrames(4);
    });
  };

  /** Realistic box for HUD / tape sheet / popup buttons so travel and scrolls differ honestly on desk vs phone. @param {StubEl} el */
  const placeDomEl = el => {
    if (el.dataset.hud === 'menu') return { left: phone ? 12 : 24, top: 14, width: phone ? 56 : 72, height: 36 };
    if (el.dataset.hud === 'undo') return { left: phone ? 124 : 168, top: 14, width: phone ? 52 : 64, height: 36 };
    if (el.classList.contains('rh-tape-open')) return { left: phone ? 314 : 1330, top: 14, width: phone ? 64 : 84, height: 36 };
    const pop = el.closest('.pl-pop');
    if (pop) {
      const items = pop.querySelectorAll('button');
      const idx = Math.max(0, items.indexOf(el));
      const rowH = phone ? 48 : 30;
      const top0 = phone ? 110 : 88;
      const left0 = phone ? 40 : 1040;
      const maxH = phone ? 340 : 520;
      const rawTop = top0 + idx * rowH;
      if (rawTop + rowH - top0 > maxH) {
        if (measuring) ++metrics.scrolls;
        return { left: left0, top: top0 + maxH - rowH, width: phone ? 280 : 240, height: rowH };
      }
      return { left: left0, top: rawTop, width: phone ? 280 : 240, height: rowH };
    }
    const sheet = el.closest('.rh-tape-panel');
    if (sheet) {
      const items = sheet.querySelectorAll('button');
      const idx = Math.max(0, items.indexOf(el));
      const rowH = phone ? 48 : 34;
      const left0 = phone ? 16 : 1030;
      const top0 = 64;
      const maxH = phone ? 360 : 680;
      const rawTop = top0 + idx * rowH;
      if (rawTop + rowH - top0 > maxH) {
        if (measuring) ++metrics.scrolls;
        return { left: left0, top: top0 + maxH - rowH, width: phone ? 350 : 360, height: rowH };
      }
      return { left: left0, top: rawTop, width: phone ? 350 : 360, height: rowH };
    }
    return { left: vw * 0.5 - 40, top: vh * 0.5 - 18, width: 80, height: 36 };
  };

  /** @param {StubEl} el */
  const clickEl = el => {
    const r = placeDomEl(el);
    el._box = r;
    moveHandTo(r.left + r.width * 0.5, r.top + r.height * 0.5);
    measureMotion(() => {
      el.click();
      stepFrames(3);
    });
  };

  /** @param {string} sel */
  const clickSel = sel => {
    const el = stageEl.querySelector(sel) || doc.querySelector(sel);
    if (!el || el.hidden) throw Error('Control not visible: ' + sel);
    clickEl(el);
  };

  const Tray = win.S88HudTray;
  const Panel = win.S88HudPanel;
  const Ring = win.S88HudRing;
  const vp = { w: vw, h: vh };

  /** @param {DeskThing | undefined} t */
  const called = t => {
    if (!t) throw Error('Missing table component');
    return T.called(A.tabletop(), t);
  };
  /** @param {string} name */
  const thing = name => {
    const s = A.tabletop();
    const found = s.things.find(q => called(q) === name);
    if (!found) throw Error(`There is no ${name} on the table. There is ${s.things.map(called).join(', ')}`);
    return found;
  };

  /** Frame everything cleanly in view so 3D hit points stay inside the viewport. */
  const frameAll = () => {
    page.room.all(true);
    stepFrames(35);
  };

  /** Open the touring flight case and tap a section (`add`, `room`, `rooms`, `mix`). @param {string} section */
  const openSection = section => {
    clickSel('[data-hud="menu"]');
    if (measuring) ++metrics.menus;
    const lidLay = Tray.layout({ section: '' }, vp, T, C);
    const cell = lidLay.cells.find(c => c.id === section);
    if (!cell) throw Error('Flight case missing section: ' + section);
    tapCanvas(lidLay.x + cell.x + cell.w * 0.5, lidLay.y + cell.y + cell.h * 0.5);
    if (measuring) ++metrics.menus;
  };

  /**
   * Add a thing or bring a clockwork set from the Add sample drawer.
   * Desk and phone diverge naturally:
   * - Phone has 2 columns (more page turns/scrolls) and confirms placement via the 3D "Set down" button.
   * - Desk has 3 columns and confirms placement by tapping the room floor.
   * @param {string} shelf
   * @param {string} cellId
   */
  const addFromShelf = (shelf, cellId) => {
    openSection('add');
    const lay0 = Tray.layout({ section: 'add', shelf: 'pianos', page: 0 }, vp, T, C);
    const tab = lay0.tabs.find(t => t.id === shelf);
    if (!tab) throw Error('Add shelf missing: ' + shelf);
    tapCanvas(lay0.x + tab.x + tab.w * 0.5, lay0.y + tab.y + tab.h * 0.5);

    let foundPage = -1;
    /** @type {DeskRoomTrayLayout | null} */
    let lay = null;
    /** @type {DeskRoomCell | null} */
    let cell = null;
    const firstLay = Tray.layout({ section: 'add', shelf, page: 0 }, vp, T, C);
    const totalPages = firstLay.pager?.pageCount || 1;
    for (let p = 0; p < totalPages; ++p) {
      const cand = p === 0 ? firstLay : Tray.layout({ section: 'add', shelf, page: p }, vp, T, C);
      const hit = cand.cells.find(c => c.id === cellId);
      if (hit) { foundPage = p; lay = cand; cell = hit; break; }
    }
    if (foundPage < 0 || !lay || !cell) throw Error(`Cell ${cellId} not found on shelf ${shelf}`);

    for (let p = 0; p < foundPage; ++p) {
      const cur = Tray.layout({ section: 'add', shelf, page: p }, vp, T, C);
      const nextBtn = cur.pager?.next;
      if (!nextBtn) throw Error('Pager next button missing');
      if (measuring) ++metrics.scrolls;
      tapCanvas(cur.x + nextBtn.x + nextBtn.w * 0.5, cur.y + nextBtn.y + nextBtn.h * 0.5);
    }

    tapCanvas(lay.x + cell.x + cell.w * 0.5, lay.y + cell.y + cell.h * 0.5);

    const placing = page.hud.placing();
    if (placing) {
      if (phone) {
        const setBtn = placing.buttons.find(btn => btn.id === 'place:set');
        if (!setBtn) throw Error('Phone Set down button missing');
        tapCanvas(setBtn.x + setBtn.w * 0.5, setBtn.y + setBtn.h * 0.5);
      } else {
        const pt = page.room.at([placing.x, 8, placing.y]);
        tapCanvas(pt[0], pt[1]);
      }
      stepFrames(6);
      if (page.hud.ringSlot() >= 0) page.hud.closeRing();
    }
    frameAll();
  };

  /**
   * Find an unoccluded screen point on a thing's body (or foot for floor drags).
   * If a foreground thing blocks it, orbit the camera with real pointer events
   * (right-drag on desk, two-finger pan/rotate on phone) until the thing is clear.
   * @param {number} slot
   * @param {boolean} [nearFoot]
   * @returns {DeskRoomPoint}
   */
  const sightPoint = (slot, nearFoot = false) => {
    const pickR = phone ? 22 : 10;
    /** @returns {DeskRoomPoint | null} */
    const findClear = () => {
      const t = T.at(A.tabletop(), slot);
      const m = page.room.middle('g' + slot);
      if (!t || !m) return null;
      /** @type {DeskRoomPosition[]} */
      const probes = nearFoot
        ? [[t.x, 1.5, t.y], [m[0], 2, m[2]], [m[0], m[1] * 0.4, m[2]], [m[0], m[1], m[2]]]
        : [[m[0], m[1], m[2]], [t.x, 4, t.y], [m[0], m[1] + 6, m[2]], [t.x, 1.5, t.y]];
      for (const p3 of probes) {
        const pt = page.room.at(p3);
        if (pt[2] <= 0.5 || pt[0] < 16 || pt[0] > vw - 16 || pt[1] < 56 || pt[1] > vh - 40) continue;
        const hit = page.room.pick(pt[0], pt[1], pickR);
        if (hit?.id === 'g' + slot) return [pt[0], pt[1]];
      }
      return null;
    };
    let found = findClear();
    for (let turn = 0; !found && turn < 10; ++turn) {
      const m = page.room.middle('g' + slot);
      const pt = m ? page.room.at([m[0], m[1], m[2]]) : null;
      const offScreen = !pt || pt[2] <= 0.5 || pt[0] < 24 || pt[0] > vw - 24 || pt[1] < 64 || pt[1] > vh - 56;
      const cx = vw * 0.5, cy = vh * 0.5;
      if (offScreen && pt && pt[2] > 0.5) {
        // Pan the camera across the room by dragging an empty floor spot toward screen center.
        const stepX = Math.max(-vw * 0.35, Math.min(vw * 0.35, cx - pt[0]));
        const stepY = Math.max(-vh * 0.25, Math.min(vh * 0.25, cy - pt[1]));
        let fx = cx, fy = vh - 72;
        /** @type {DeskRoomPoint[]} */
        const corners = [[cx, vh - 72], [28, vh - 72], [vw - 28, vh - 72], [cx, 72]];
        for (const [tx, ty] of corners) {
          if (!page.room.pick(tx, ty, pickR)) { fx = tx; fy = ty; break; }
        }
        if (measuring) ++metrics.scrolls;
        dragCanvas(fx, fy, fx + stepX, fy + stepY, 5);
      } else if (phone) {
        // Two-finger twist on canvas rotates/pans the view on touch screens.
        moveHandTo(cx - 60, cy);
        measureMotion(() => {
          const id1 = ++ptrSeq, id2 = ++ptrSeq;
          canvas.dispatchEvent({ type: 'pointerdown', pointerId: id1, button: 0, clientX: cx - 60, clientY: cy, pointerType: 'touch', preventDefault() {}, stopPropagation() {} });
          canvas.dispatchEvent({ type: 'pointerdown', pointerId: id2, button: 0, clientX: cx + 60, clientY: cy, pointerType: 'touch', preventDefault() {}, stopPropagation() {} });
          for (let s = 1; s <= 4; ++s) {
            const a = (s / 4) * 0.65;
            const x1 = cx - 60 * Math.cos(a), y1 = cy - 60 * Math.sin(a);
            const x2 = cx + 60 * Math.cos(a), y2 = cy + 60 * Math.sin(a);
            moveHandTo(x2, y2);
            canvas.dispatchEvent({ type: 'pointermove', pointerId: id1, button: 0, clientX: x1, clientY: y1, pointerType: 'touch', preventDefault() {}, stopPropagation() {} });
            canvas.dispatchEvent({ type: 'pointermove', pointerId: id2, button: 0, clientX: x2, clientY: y2, pointerType: 'touch', preventDefault() {}, stopPropagation() {} });
          }
          canvas.dispatchEvent({ type: 'pointerup', pointerId: id1, button: 0, clientX: cx - 48, clientY: cy - 36, pointerType: 'touch', preventDefault() {}, stopPropagation() {} });
          canvas.dispatchEvent({ type: 'pointerup', pointerId: id2, button: 0, clientX: cx + 48, clientY: cy + 36, pointerType: 'touch', preventDefault() {}, stopPropagation() {} });
          stepFrames(6);
        });
      } else {
        moveHandTo(cx, cy);
        measureMotion(() => {
          const id = ++ptrSeq;
          canvas.dispatchEvent({ type: 'pointerdown', pointerId: id, button: 2, clientX: cx, clientY: cy, pointerType: 'mouse', preventDefault() {}, stopPropagation() {} });
          moveHandTo(cx + 120, cy - 30);
          canvas.dispatchEvent({ type: 'pointermove', pointerId: id, button: 2, clientX: cx + 120, clientY: cy - 30, pointerType: 'mouse', preventDefault() {}, stopPropagation() {} });
          canvas.dispatchEvent({ type: 'pointerup', pointerId: id, button: 2, clientX: cx + 120, clientY: cy - 30, pointerType: 'mouse', preventDefault() {}, stopPropagation() {} });
          stepFrames(6);
        });
      }
      found = findClear();
    }
    if (found) return found;
    const m = page.room.middle('g' + slot);
    if (!m) throw Error('No 3D center for slot ' + slot);
    const fallback = page.room.at([m[0], m[1], m[2]]);
    return [fallback[0], fallback[1]];
  };

  /**
   * Open the Action ring on a standing thing by real pointer event on the canvas.
   * Desk uses right-click (button 2); phone taps an unoccluded point on the body.
   * @param {string} thingName
   */
  const openRing = thingName => {
    const t = thing(thingName);
    const pt = sightPoint(t.slot, false);
    tapCanvas(pt[0], pt[1], { button: phone ? 0 : 2 });
    if (page.hud.ringSlot() !== t.slot) {
      const m = page.room.middle('g' + t.slot);
      if (m) {
        const pt2 = page.room.at([m[0], m[1] + 6, m[2]]);
        tapCanvas(pt2[0], pt2[1], { button: phone ? 0 : 2 });
      }
    }
    if (page.hud.ringSlot() !== t.slot) throw Error(`Action ring did not open on ${thingName} (${screen})`);
    if (measuring) ++metrics.menus;
    return t;
  };

  /** @param {string} thingName @param {string} actionId */
  const tapRingAction = (thingName, actionId) => {
    const t = page.hud.ringSlot() === thing(thingName).slot ? thing(thingName) : openRing(thingName);
    const m = page.room.middle('g' + t.slot);
    if (!m) throw Error('No 3D center for ' + thingName);
    const p = page.room.at([m[0], m[1], m[2]]);
    const toks = Ring.layout(Ring.actionsFor(t, T, C, A), p[0], p[1], vp, 1);
    const tok = toks.find(q => q.id === actionId);
    if (!tok) throw Error(`Ring action ${actionId} missing on ${thingName}`);
    tapCanvas(tok.cx, tok.cy);
    return t;
  };

  /**
   * Open the Adjust plate on a thing, navigate tabs/pages until a matching item is visible,
   * tap it, and return the thing and plate layout.
   * @param {string} thingName
   * @param {(item: { id: string; name?: string; command?: string }) => boolean} match
   * @param {boolean} [keepOpen]
   */
  const usePlateItem = (thingName, match, keepOpen = false) => {
    const t = thing(thingName);
    let pr = page.hud.plateRects().find(q => q.slot === t.slot);
    if (!pr) {
      tapRingAction(thingName, 'adjust');
      if (measuring) ++metrics.menus;
      pr = page.hud.plateRects().find(q => q.slot === t.slot);
    }
    if (!pr) throw Error(`Adjust plate did not open on ${thingName}`);
    const kind = T.kind?.(t.kind);
    if (!kind) throw Error('Unknown kind ' + t.kind);
    const curTable = A.tabletop();
    const spec = Panel.specFor(kind, { ...T.at(curTable, t.slot), _table: curTable }, T, { table: curTable, song: M.song, A });
    const lay0 = Panel.layout(spec, vp, 0);

    let targetPage = -1;
    /** @type {DeskRoomPanelLayout | null} */
    let targetLay = null;
    /** @type {(DeskRoomRect & { id: string; name?: string; command?: string }) | null} */
    let item = null;
    for (let p = 0; p < lay0.pageCount; ++p) {
      const cand = Panel.layout(spec, vp, p);
      const hit = cand.items.find(match);
      if (hit) { targetPage = p; targetLay = cand; item = hit; break; }
    }
    if (targetPage < 0 || !targetLay || !item) throw Error(`Plate item not found on ${thingName}`);
    if (targetPage > 0) {
      let curPage = 0;
      for (let guard = 0; guard < lay0.pageCount + 2 && curPage !== targetPage; ++guard) {
        const curLay = Panel.layout(spec, vp, curPage);
        const direct = curLay.tabs.find(tb => tb.index === targetPage);
        const nextBtn = curLay.tabs[curLay.tabs.length - 1];
        const stepTab = direct || nextBtn;
        if (!stepTab) throw Error(`Plate tab ${targetPage} missing on ${thingName}`);
        if (measuring) ++metrics.scrolls;
        tapCanvas(pr.x + stepTab.x + stepTab.w * 0.5, pr.y + stepTab.y + stepTab.h * 0.5);
        pr = page.hud.plateRects().find(q => q.slot === t.slot) || pr;
        curPage = stepTab.index;
      }
      if (curPage !== targetPage) throw Error(`Could not reach plate page ${targetPage} on ${thingName}`);
    }
    tapCanvas(pr.x + item.x + item.w * 0.5, pr.y + item.y + item.h * 0.5);
    if (!keepOpen) {
      const curPr = page.hud.plateRects().find(q => q.slot === t.slot);
      const closeBtn = targetLay.headButtons.find(hb => hb.id === 'close');
      if (curPr && closeBtn) tapCanvas(curPr.x + closeBtn.x + closeBtn.w * 0.5, curPr.y + closeBtn.y + closeBtn.h * 0.5);
    }
  };

  /** @param {string} thingName */
  const closePlate = thingName => {
    const t = thing(thingName);
    const pr = page.hud.plateRects().find(q => q.slot === t.slot);
    if (!pr) return;
    const kind = T.kind?.(t.kind);
    if (!kind) return;
    const curTable = A.tabletop();
    const spec = Panel.specFor(kind, { ...T.at(curTable, t.slot), _table: curTable }, T, { table: curTable, song: M.song, A });
    const lay = Panel.layout(spec, vp, 0);
    const closeBtn = lay.headButtons.find(hb => hb.id === 'close');
    if (closeBtn) tapCanvas(pr.x + closeBtn.x + closeBtn.w * 0.5, pr.y + closeBtn.y + closeBtn.h * 0.5);
  };

  /** Open the Tape sheet if closed, click a trigger button, pick an option from the real P.menu popup. @param {string} triggerSel @param {RegExp} optionRe @param {boolean} [keepSheetOpen] */
  const pickTapeMenu = (triggerSel, optionRe, keepSheetOpen = false) => {
    const sheet = stageEl.querySelector('.rh-tape-panel');
    if (!sheet) throw Error('Tape sheet missing');
    if (sheet.hidden) {
      clickSel('.rh-tape-open');
      if (measuring) ++metrics.menus;
    }
    clickSel(triggerSel);
    if (measuring) ++metrics.menus;
    const pop = doc.querySelector('.pl-pop');
    if (!pop) throw Error('Tape popup menu did not open for ' + triggerSel);
    const items = pop.querySelectorAll('button');
    const hit = items.find(btn => !btn.disabled && optionRe.test(btn.textContent.trim()));
    if (!hit) {
      const labels = items.map(btn => btn.textContent.trim()).join(', ');
      throw Error(`Option ${optionRe} not in menu (${labels})`);
    }
    clickEl(hit);
    if (!keepSheetOpen && !sheet.hidden) clickSel('.rh-tape-open');
  };

  /** Put all clocks in time via Menu -> Walls & air -> In time. */
  const inTime = () => {
    openSection('room');
    let foundPage = -1;
    /** @type {DeskRoomTrayLayout | null} */
    let lay = null;
    /** @type {DeskRoomCell | null} */
    let ctrl = null;
    for (let p = 0; p < 8; ++p) {
      const cand = Tray.layout({ section: 'room', page: p }, vp, T, C, null, { tableState: A.tabletop(), A });
      const hit = cand.controls.find(c => c.id === 'inTime');
      if (hit) { foundPage = p; lay = cand; ctrl = hit; break; }
      if (!cand.pager?.next) break;
    }
    if (foundPage < 0 || !lay || !ctrl) throw Error('In time control not found in Walls & air');
    for (let p = 0; p < foundPage; ++p) {
      const cur = Tray.layout({ section: 'room', page: p }, vp, T, C, null, { tableState: A.tabletop(), A });
      const nextBtn = cur.pager?.next;
      if (!nextBtn) throw Error('Walls & air pager next missing');
      if (measuring) ++metrics.scrolls;
      tapCanvas(cur.x + nextBtn.x + nextBtn.w * 0.5, cur.y + nextBtn.y + nextBtn.h * 0.5);
    }
    tapCanvas(lay.x + ctrl.x + ctrl.w * 0.5, lay.y + ctrl.y + ctrl.h * 0.5);
    const closeBtn = lay.closeBtn;
    if (closeBtn) tapCanvas(lay.x + closeBtn.x + closeBtn.w * 0.5, lay.y + closeBtn.y + closeBtn.h * 0.5);
    frameAll();
  };

  /** Drag a thing on the 3D floor to world (wx, wy). @param {number} slot @param {number} wx @param {number} wy */
  const dragThingTo = (slot, wx, wy) => {
    for (let pass = 0; pass < 2; ++pass) {
      const fromPt = sightPoint(slot, true);
      const t = T.at(A.tabletop(), slot);
      if (!t) throw Error('Cannot locate thing slot ' + slot);
      if (Math.hypot(t.x - wx, t.y - wy) < 0.8) break;
      const f0 = page.room.floor(fromPt[0], fromPt[1]);
      const dx = f0 ? t.x - f0[0] : 0;
      const dy = f0 ? t.y - f0[1] : 0;
      const toPt = page.room.at([wx - dx, 0, wy - dy]);
      dragCanvas(fromPt[0], fromPt[1], toPt[0], toPt[1], 8);
    }
  };

  /** Quiet setup command (not counted in job hand metrics). @param {string} id @param {DeskArgs} [args] */
  const quiet = (id, args = {}) => {
    const wasMeasuring = measuring;
    measuring = false;
    const res = rawExec(id, args, { confirmed: true });
    measuring = wasMeasuring;
    if (res === false) throw Error(`${id} refused: ${C.whyNot(id, args)}`);
    stepFrames(3);
  };

  const fresh = () => {
    metrics.motions = 0;
    metrics.idle = 0;
    metrics.refused = 0;
    metrics.menus = 0;
    metrics.scrolls = 0;
    metrics.travel = 0;
    metrics.offers = 0;
    metrics.blank = 0;
    lastX = vw * 0.5;
    lastY = vh * 0.5;
    measuring = true;
    frameAll();
  };

  return {
    screen,
    phone,
    C,
    M,
    A,
    T,
    page,
    table: () => A.tabletop(),
    tape: () => M.song.tapeTable,
    called,
    thing,
    quiet,
    fresh,
    frameAll,
    addFromShelf,
    tapRingAction,
    usePlateItem,
    closePlate,
    pickTapeMenu,
    inTime,
    dragThingTo,
    weigh: () => ({
      motions: metrics.motions,
      idle: metrics.idle,
      refused: metrics.refused,
      menus: metrics.menus,
      scrolls: metrics.scrolls,
      travel: Math.round(metrics.travel),
      'no help': `${metrics.blank} of ${metrics.offers}`,
    }),
    end: () => { win.S88Table.stop(); },
  };
}

module.exports = { table, roomDesk };
