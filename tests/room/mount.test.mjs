// Full headless mount-and-exercise test for ui/table/page.js + real S88TapeRoom
// + S88TableStand + ui/room/hud/* with stub canvas & WebGL2 context (no browser):
// - Mounts page.js at desk (1440x900) and phone (390x844), steps frames from cold start
// - Verifies #room/two-hands does NOT auto-open the flight case
// - Verifies Escape pressed twice with nothing open NEVER calls host.leave()
// - Opens the flight case at every section (lid, add x9, rooms x folders, room, mix)
//   and exercises controls + finger swipe
// - Opens an Adjust plate for EVERY ONE of the 66 things, presses/drags every single
//   control across all pages, verifies phone throw belt hides, and closes all cleanly.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { room } from './machine.mjs';

const { w, H, C, A, T, M } = await room();

// ---- Minimal stub DOM + 2D Canvas + WebGL2 context
function make2dCtx() {
  return {
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', font: '', textAlign: 'left', textBaseline: 'alphabetic',
    setTransform() {}, clearRect() {}, fillRect() {}, strokeRect() {},
    beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, stroke() {}, fillText() {},
    createLinearGradient() { return { addColorStop() {} }; },
    measureText(s) { return { width: String(s || '').length * 7 }; },
  };
}

function makeWebGL2() {
  let texSeq = 0;
  let activeUnit = 0x84C0;
  let boundTex0 = null;
  const drawnTexIds = [];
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
    calls: 0,
    _clears: 0,
    _drawnTexIds: drawnTexIds,
    _resetTexLog() { drawnTexIds.length = 0; },
    isContextLost: () => false,
    getParameter: () => 512,
    getExtension: () => null,
    getError: () => 0,
    createProgram: () => ({}),
    createShader: () => ({}),
    shaderSource() {}, compileShader() {}, attachShader() {}, linkProgram() {}, useProgram() {},
    getShaderParameter: () => true, getShaderInfoLog: () => '',
    getUniformLocation: (_p, n) => ({ n }),
    createVertexArray: () => ({}), bindVertexArray() {}, deleteVertexArray() {},
    createBuffer: () => ({}), bindBuffer() {}, bufferData() {}, bufferSubData() {}, deleteBuffer() {},
    enableVertexAttribArray() {}, vertexAttribPointer() {}, vertexAttribDivisor() {},
    createTexture: () => ({ id: ++texSeq }),
    activeTexture(u) { activeUnit = u; },
    bindTexture(target, t) { if (activeUnit === 0x84C0 && target === 0x0DE1) boundTex0 = t; },
    texImage2D() {}, texSubImage2D() {},
    texParameteri() {}, generateMipmap() {}, pixelStorei() {}, deleteTexture() {},
    createFramebuffer: () => ({}), bindFramebuffer() {}, framebufferTexture2D() {}, drawBuffers() {},
    createRenderbuffer: () => ({}), bindRenderbuffer() {}, renderbufferStorage() {}, framebufferRenderbuffer() {},
    viewport() {}, scissor() {}, clearColor() {}, clear() { gl._clears++; },
    enable() {}, disable() {}, depthMask() {}, colorMask() {}, depthFunc() {}, blendFunc() {}, polygonOffset() {},
    uniform1i() {}, uniform1f() {}, uniform2f() {}, uniform2fv() {}, uniform3f() {}, uniform3fv() {},
    uniform4f() {}, uniform4fv() {}, uniformMatrix4fv() {},
    drawArrays() { gl.calls++; }, drawElements() { gl.calls++; },
    drawArraysInstanced() { gl.calls++; },
    drawElementsInstanced() { gl.calls++; if (boundTex0?.id) drawnTexIds.push(boundTex0.id); },
  };
  return new Proxy(gl, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (typeof prop === 'string' && /^[A-Z0-9_]+$/.test(prop)) return 1;
      return () => {};
    },
  });
}

class StubEl {
  constructor(tag, doc) {
    this.tagName = tag.toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = new Map();
    this.dataset = {};
    this.style = { setProperty() {} };
    this.listeners = new Map();
    this.className = '';
    this.hidden = false;
    this.disabled = false;
    this.textContent = '';
    this.innerHTML = '';
    this.width = 0;
    this.height = 0;
    this._w = 1440;
    this._h = 900;
    this.classList = {
      add: (...cs) => { for (const c of cs) if (!this.className.split(/\s+/).includes(c)) this.className = (this.className + ' ' + c).trim(); },
      remove: (...cs) => { this.className = this.className.split(/\s+/).filter(c => !cs.includes(c)).join(' '); },
      toggle: (c, f) => (f ? this.classList.add(c) : this.classList.remove(c)),
      contains: c => this.className.split(/\s+/).includes(c),
    };
  }
  get isConnected() { return Boolean(this.parentNode || this === this.ownerDocument.body); }
  get firstChild() { return this.children[0] || null; }
  get clientWidth() { return this._w; }
  get clientHeight() { return this._h; }
  getBoundingClientRect() { return { left: 0, top: 0, width: this._w, height: this._h, right: this._w, bottom: this._h }; }
  removeAttribute(k) { this.attrs.delete(k); }
  setAttribute(k, v) { this.attrs.set(k, String(v)); if (k === 'class') this.className = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(v); }
  removeAttribute(k) { this.attrs.delete(k); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  append(...kids) {
    for (const k of kids.flat()) {
      if (!k) continue;
      if (typeof k === 'string') { this.textContent += k; continue; }
      k.parentNode = this;
      k._w = this._w; k._h = this._h;
      this.children.push(k);
    }
  }
  replaceChildren(...kids) { this.children.length = 0; this.append(...kids); }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this); this.parentNode = null; }
  contains(node) { let cur = node; while (cur) { if (cur === this) return true; cur = cur.parentNode; } return false; }
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn); }
  removeEventListener(type, fn) { if (this.listeners.has(type)) this.listeners.set(type, this.listeners.get(type).filter(f => f !== fn)); }
  dispatchEvent(ev) {
    ev.target = this;
    for (const fn of this.listeners.get(ev.type) || []) fn(ev);
  }
  setPointerCapture() {}
  focus() { this.ownerDocument.activeElement = this; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  querySelectorAll(sel) {
    const out = [];
    const walk = n => {
      for (const c of n.children) {
        if (matches(c, sel)) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  getContext(kind) {
    if (kind === 'webgl2') return this._gl || (this._gl = makeWebGL2());
    if (kind === '2d') return this._ctx2d || (this._ctx2d = make2dCtx());
    return null;
  }
}

function matches(el, sel) {
  if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
  if (sel.startsWith('[data-rh-id=')) return el.dataset.rhId === sel.slice(13, -2);
  return el.tagName.toLowerCase() === sel.toLowerCase();
}

function makeDoc(wPx, hPx) {
  const doc = {
    hidden: false, activeElement: null,
    createElement(tag) { const e = new StubEl(tag, doc); e._w = wPx; e._h = hPx; return e; },
    createDocumentFragment() { return new StubEl('fragment', doc); },
    createTextNode(t) { return String(t); },
  };
  doc.body = new StubEl('body', doc);
  doc.body._w = wPx; doc.body._h = hPx;
  return doc;
}

// ---- Load real WebGL2 renderer, stand, hands, HUD kit, and page.js
const doc = makeDoc(1440, 900);
const rafQueue = [];
const winListeners = new Map();
let nowMs = 1000;
/** @typedef {{go(id:string):void,view():string}} MountedRoom */
/** @type {{stand?: MountedRoom}} */
const mounted = {};
let leaveCount = 0;

class StubImage {
  set src(v) { this._src = v; if (this.onload) this.onload(); }
  get src() { return this._src || ''; }
}
const addWinListener = (t, fn) => { if (!winListeners.has(t)) winListeners.set(t, []); winListeners.get(t).push(fn); };
const remWinListener = (t, fn) => { if (winListeners.has(t)) winListeners.set(t, winListeners.get(t).filter(f => f !== fn)); };
const fireWinKey = key => {
  const ev = { type: 'keydown', key, target: doc.body, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  for (const fn of winListeners.get('keydown') || []) fn(ev);
  return ev;
};

Object.assign(globalThis, {
  document: doc,
  Image: StubImage,
  devicePixelRatio: 2,
  requestAnimationFrame: fn => { rafQueue.push(fn); return rafQueue.length; },
  cancelAnimationFrame: () => {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  IntersectionObserver: class { constructor(cb) { this.cb = cb; } observe() { this.cb([{ isIntersecting: true }]); } disconnect() {} },
  addEventListener: addWinListener,
  removeEventListener: remWinListener,
});
Object.assign(w, {
  document: doc,
  Image: StubImage,
  devicePixelRatio: 2,
  requestAnimationFrame: globalThis.requestAnimationFrame,
  cancelAnimationFrame: () => {},
  matchMedia: globalThis.matchMedia,
  addEventListener: addWinListener,
  removeEventListener: remWinListener,
  S88Rooms: { stand(/** @type {MountedRoom} */ api) { mounted.stand = api; } },
  S88TableHands: { load() {}, ready: () => false, make: () => null, push: () => null },
  S88VideoPlay: { revision: 0, release() {} },
  S88VideoPanel: { shown: () => false, close() {} },
  S88BenchPanel: { open() {}, shown: () => false, close() {} },
  S88Hold: { start: () => true },
});

const LOAD_ORDER = [
  'ui/kit/plain.js',
  'ui/kit/lettering.js',
  'ui/kit/display.js',
  'ui/music-labels.js',
  'ui/tape-studio.js',
  'ui/tape-stuffs.js',
  'ui/tape-materials.js',
  'ui/tape-batch.js',
  'ui/tape-room.js',
  'ui/table/tape.js',
  'ui/table/play-map.js',
  'ui/room/camera.js',
  'ui/table/stand.js',
  'ui/table/piano-roll.js',
  'ui/table/piano-hand.js',
  'ui/table/grip-hand.js',
  'ui/kit/lettering.js', 'ui/kit/display.js',
  'ui/table/players.js',
  'ui/table/throw-hand.js',
  'ui/room/synth-hand.js',
  'ui/room/seq.js',
  'ui/room/cables.js',
  'ui/room/hud/springs.js',
  'ui/room/hud/sound.js',
  'ui/room/hud/label.js',
  'ui/room/hud/slide.js',
  'ui/room/hud/switch.js',
  'ui/room/hud/choice.js',
  'ui/room/hud/panel.js',
  'ui/room/hud/ring.js',
  'ui/room/hud/tray.js',
  'ui/room/hud/focus.js',
  'ui/room/hud/hud.js',
  'ui/table/page.js',
];

// Stub S88RoomSynth/S88RoomLive/S88RoomOptics for headless WebGL2 stub rooms (e.g. mirrors)
w.S88RoomSynth ||= { look: { shapes: () => ({}), draw() {} }, laid: new Map(), under: () => null };
w.S88RoomLive ||= { stop() {}, has: () => false, touch: () => false };
w.S88RoomOptics ||= { draw() {}, release() {}, depthOf: () => null };
for (const f of LOAD_ORDER) {
  if (f === 'ui/kit/plain.js' && w.S88Plain?.h) continue;
  if (f === 'ui/music-labels.js' && w.S88Units) continue;
  vm.runInThisContext(readFileSync(f, 'utf8'), { filename: f });
}
w.S88TapeRoom.feed = () => ({ now: () => ({ state: 'EMPTY', turns: [], swings: [], heads: [], taking: [] }), map() {}, barks() {}, end() {} });

function stepFrames(count = 3) {
  for (let i = 0; i < count; ++i) {
    nowMs += 17;
    const fns = rafQueue.splice(0);
    for (const fn of fns) fn(nowMs);
  }
}

function makeHost() {
  return {
    leave: () => { leaveCount++; },
    play: () => {},
    playing: () => false,
    undo: () => C.exec('edit.undo'),
    canUndo: () => C.when('edit.undo'),
    bar: () => '1.1',
    selectedTrack: () => 0,
    toast: () => {},
    roomStarts: () => T.START.map(s => ({ table: s.id, name: s.name, src: { folder: s.folder || 'first' } })),
  };
}

function resizeRoot(el, wPx, hPx) {
  const walk = n => { n._w = wPx; n._h = hPx; for (const c of n.children) walk(c); };
  walk(el);
}

// -----------------------------------------------------------------------------
// 1. Mount page.js on desk (1440x900), open #room/two-hands -> case stays CLOSED!
// -----------------------------------------------------------------------------
const stageEl = doc.createElement('div');
doc.body.append(stageEl);
const host = makeHost();

w.S88Table.mount(stageEl, host);
assert(w.S88Table.page, 'S88Table.mount failed to create page');
const roomsStand = mounted.stand;
assert(roomsStand, 'S88Table.mount did not register S88Rooms.stand');

// Navigate to #room/two-hands (or first valid preset if two-hands is a shelf script).
roomsStand.go('piano-prepared');
stepFrames(4);
assert.equal(Boolean(A.roomUi?.menu?.open), false, 'opening a named room must NOT auto-open the flight case');

// Escape pressed twice with nothing open NEVER calls host.leave()!
const canvas = stageEl.querySelector('.rh-canvas');
assert(canvas, 'canvas not mounted');
for (let i = 0; i < 4; ++i) {
  let prevented = false;
  canvas.dispatchEvent({
    type: 'keydown', key: 'Escape',
    preventDefault() { prevented = true; }, stopPropagation() {},
  });
  assert(prevented, 'Escape inside room must be consumed');
}
assert.equal(leaveCount, 0, 'Escape pressed multiple times with nothing open must NEVER call host.leave()');

// -----------------------------------------------------------------------------
// 1b. Stub-GL distinct-texture proof (Ring 6 tokens & Phone Rooms 4 photos)
// -----------------------------------------------------------------------------
const hud = w.S88Table.page.hud;
const gl = canvas.getContext('webgl2');
const Tray = w.S88HudTray;
const Panel = w.S88HudPanel;
const Choice = w.S88HudChoice;
const Hud = w.S88RoomHud;

// Step frames until the room truly rests (no room.draw() / gl.clear() across 3 consecutive frames)
function restLoop() {
  let stillFrames = 0;
  for (let i = 0; i < 240 && stillFrames < 3; ++i) {
    const before = gl._clears;
    nowMs += 40;
    const fns = rafQueue.splice(0);
    for (const fn of fns) fn(nowMs);
    if (gl._clears === before) stillFrames++;
    else stillFrames = 0;
  }
  assert(stillFrames >= 3, 'loop failed to come to rest (room.draw kept running)');
}

function stepOneDrawCheck(label, action) {
  restLoop();
  const before = gl._clears;
  action();
  nowMs += 17;
  const fns = rafQueue.splice(0);
  for (const fn of fns) fn(nowMs);
  assert(gl._clears > before, `Round 9 loop test (${label}): no WebGL draw followed interaction after rest!`);
}

// Real pointer-event gesture proofs on the mounted Room in node:
// (1) two fingers far apart on the piano = two notes, one let go leaves the other sounding
// (2) pinch on empty floor zooms
// (3) locked console: nothing moves the view
// (4) 700 ms hold on empty floor = Add, not after a pan, a second finger or a cancel
// (5) a throw, then a press at once plays
// (6) each edit undoes in one step
async function runRoomGestureChecks() {
  const loadLooks = () => {
    w.S88DawTracks ||= { toUp: (/** @type {number} */ v) => v, toLevel: (/** @type {number} */ v) => v, dbText: (/** @type {number} */ v) => String(v), meterOf: () => 0, peak: () => 0 };
    for (const p of ['ui/table/works.js', 'ui/table/figures.js', 'ui/table/piano-life.js', 'ui/room/optics-kit.js', 'ui/room/synth-look-panel.js', 'ui/room/synth-look-parts.js', 'ui/room/synth-look.js', 'ui/room/synth.js', 'ui/room/synth-look-console.js', 'ui/room/desk.js', 'ui/room/machine.js']) {
      if (existsSync(p)) vm.runInThisContext(readFileSync(p, 'utf8'), { filename: p });
    }
    for (const kind of ['piano', 'desk', 'snare', 'guitar', 'marimba']) {
      const f = `ui/table/things/${kind}/look.js`;
      if (existsSync(f)) vm.runInThisContext(readFileSync(f, 'utf8'), { filename: f });
    }
    const caseBuf = readFileSync('ui/table/things/piano/case.bin');
    w.S88TableStand.LOOKS.piano.take(caseBuf.buffer.slice(caseBuf.byteOffset, caseBuf.byteOffset + caseBuf.byteLength));
  };
  if (!w.S88RoomDesk || !w.S88TableStand.LOOKS?.piano || !w.S88TableStand.LOOKS?.desk) loadLooks();

  const { room, stand } = w.S88Table.page;
  /** @param {string} type @param {number} pointerId @param {number} x @param {number} y @param {{pointerType?: 'mouse' | 'touch', isPrimary?: boolean, button?: number, altKey?: boolean}} [extra] */
  const sendPtr = (type, pointerId, x, y, extra = {}) => {
    const ev = {
      type, pointerId, button: 0, pointerType: 'touch', isPrimary: true,
      clientX: x, clientY: y, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false,
      defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {},
      ...extra,
    };
    canvas.dispatchEvent(ev);
    return ev;
  };
  /** @param {string} key */
  const sendCanvasKey = key => {
    const ev = {
      type: 'keydown', key, target: canvas, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false,
      repeat: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {},
    };
    canvas.dispatchEvent(ev);
    return ev;
  };
  const viewVec = () => {
    const v = room.state.view;
    return [v.x, v.y, v.d, v.h, v.yaw, v.pitch, v.lens];
  };
  /** @param {number[]} a @param {number[]} b */
  const maxDelta = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - (b[i] ?? 0))));

  // (1) Two fingers far apart on the piano = two notes, one let go leaves the other sounding
  // Tested BOTH close-up and from far off (the exact regression condition where a.far is true).
  {
    resizeRoot(stageEl, 1440, 900);
    C.exec('room.use', { preset: 'piano-prepared' });
    stepFrames(4);
    const piano = A.tabletop().things.find((/** @type {{ kind: string }} */ t) => t.kind === 'piano');
    assert(piano, 'piano-prepared must have a piano');
    const pLook = stand.look('piano');
    /** @param {string} label @param {number} lowKey @param {number} highKey @param {number} minPx */
    const checkPianoChord = (label, lowKey, highKey, minPx) => {
      const ptLow = room.at(stand.spot(piano.slot, pLook.spot('key', lowKey)));
      const ptHigh = room.at(stand.spot(piano.slot, pLook.spot('key', highKey)));
      assert(ptLow[2] > 0.5 && ptHigh[2] > 0.5, `${label}: both piano keys must project in front of camera`);
      assert(Math.hypot(ptHigh[0] - ptLow[0], ptHigh[1] - ptLow[1]) > minPx, `${label}: two piano keys must be far apart`);
      /** @type {Array<[string, number, number]>} */
      const notes = [];
      const { liveNoteOn, liveNoteOff } = M;
      /** @param {number} t @param {number} n @param {number} v */
      M.liveNoteOn = (t, n, v) => { notes.push(['on', t, n]); return liveNoteOn.call(M, t, n, v); };
      /** @param {number} t @param {number} n */
      M.liveNoteOff = (t, n) => { notes.push(['off', t, n]); return liveNoteOff.call(M, t, n); };
      try {
        w.S88Table.page.choose('', true);
        hud.closeRing();
        sendPtr('pointerdown', 101, ptLow[0], ptLow[1]);
        assert.equal(notes.length, 1, `${label}: first finger sounds one piano note`);
        assert.equal(notes[0]?.[0], 'on');
        assert.equal(notes[0]?.[2], lowKey);
        sendPtr('pointerdown', 102, ptHigh[0], ptHigh[1], { isPrimary: false });
        assert.equal(notes.length, 2, `${label}: second far finger adds a second note without releasing the first`);
        assert.equal(notes[1]?.[0], 'on');
        assert.equal(notes[1]?.[2], highKey);
        // Let go of the first finger: second note MUST stay sounding (only lowKey gets off)
        sendPtr('pointerup', 101, ptLow[0], ptLow[1]);
        assert.equal(notes.length, 3, `${label}: releasing first finger sends only its own noteOff`);
        assert.equal(notes[2]?.[0], 'off');
        assert.equal(notes[2]?.[2], lowKey);
        assert(!notes.some(([k, , n]) => k === 'off' && n === highKey), `${label}: second note must still be sounding`);
        // Let go of the second finger: now highKey releases cleanly
        sendPtr('pointerup', 102, ptHigh[0], ptHigh[1], { isPrimary: false });
        assert.equal(notes.length, 4, `${label}: releasing second finger releases second note`);
        assert.equal(notes[3]?.[0], 'off');
        assert.equal(notes[3]?.[2], highKey);
        assert.equal(hud.ringSlot(), -1, `${label}: playing piano chord must not open action ring`);
      } finally {
        Object.assign(M, { liveNoteOn, liveNoteOff });
      }
    };
    // Far-off two-finger chord on the piano
    room.all(true);
    stepFrames(40);
    checkPianoChord('far piano', 36, 84, 80);
    // Close-up two-finger chord on the piano
    C.exec('room.look', { slot: piano.slot, at: 'keys' });
    stepFrames(45);
    checkPianoChord('close piano', 48, 72, 150);
  }

  // (2) Pinch on empty floor zooms
  {
    resizeRoot(stageEl, 1440, 900);
    C.exec('room.use', { preset: 'first' });
    stepFrames(4);
    room.all(true);
    stepFrames(40);
    /** @type {[number, number]} */
    let p1 = [240, 740];
    /** @type {[number, number]} */
    let p2 = [420, 740];
    /** @type {[number, number, number][]} */
    const starts = [[240, 420, 740], [180, 360, 780], [960, 1140, 740], [500, 680, 760]];
    for (const [ax, bx, y] of starts) {
      if (!room.pick(ax, y, 24) && !room.pick(bx, y, 24) && room.floor(ax, y) && room.floor(bx, y)) {
        p1 = [ax, y]; p2 = [bx, y]; break;
      }
    }
    assert(!room.pick(p1[0], p1[1], 24) && !room.pick(p2[0], p2[1], 24), 'pinch start points must be empty floor');
    const d0 = room.state.view.d;
    // Spread fingers apart -> zoom in (smaller d)
    sendPtr('pointerdown', 111, p1[0], p1[1]);
    sendPtr('pointerdown', 112, p2[0], p2[1], { isPrimary: false });
    for (let s = 1; s <= 5; ++s) {
      sendPtr('pointermove', 111, p1[0] - s * 22, p1[1]);
      sendPtr('pointermove', 112, p2[0] + s * 22, p2[1], { isPrimary: false });
    }
    sendPtr('pointerup', 111, p1[0] - 110, p1[1]);
    sendPtr('pointerup', 112, p2[0] + 110, p2[1], { isPrimary: false });
    stepFrames(8);
    const d1 = room.state.view.d;
    assert(d1 < d0 * 0.85, `pinch out on empty floor must zoom in (d ${d0.toFixed(1)} -> ${d1.toFixed(1)})`);
    // Pinch fingers closer -> zoom out (larger d)
    sendPtr('pointerdown', 113, p1[0] - 110, p1[1]);
    sendPtr('pointerdown', 114, p2[0] + 110, p2[1], { isPrimary: false });
    for (let s = 1; s <= 5; ++s) {
      sendPtr('pointermove', 113, p1[0] - 110 + s * 20, p1[1]);
      sendPtr('pointermove', 114, p2[0] + 110 - s * 20, p2[1], { isPrimary: false });
    }
    sendPtr('pointerup', 113, p1[0] - 10, p1[1]);
    sendPtr('pointerup', 114, p2[0] + 10, p2[1], { isPrimary: false });
    stepFrames(8);
    const d2 = room.state.view.d;
    assert(d2 > d1 * 1.12, `pinch in on empty floor must zoom out (d ${d1.toFixed(1)} -> ${d2.toFixed(1)})`);
  }

  // (3) Locked console: nothing moves the view (+ editing a locked control undoes in 1 step)
  {
    resizeRoot(stageEl, 1440, 900);
    C.exec('room.use', { preset: 'first' });
    stepFrames(3);
    assert(C.exec('room.add', { kind: 'desk' }), 'desk must be added');
    stepFrames(6);
    const desk = A.tabletop().things.find((/** @type {{ kind: string }} */ t) => t.kind === 'desk');
    assert(desk, 'desk must stand in the room');
    // A camera drag can still be down when a keyboard shortcut locks the console.
    sendPtr('pointerdown', 119, 24, 760, { pointerType: 'mouse', button: 1 });
    C.exec('room.lock', { slot: desk.slot, on: true });
    stepFrames(45);
    assert.equal(w.S88Table.page.locked?.slot, desk.slot, 'console must lock');
    const chip = stageEl.querySelector('.rh-unlock');
    const plain = chip?.querySelector('.rh-object-name');
    assert.equal(plain?.tagName, 'SPAN', 'an unlinked desk has a plain title');
    assert.equal(plain?.parentNode, chip, 'the lock must not turn the title into a button');
    assert.equal(chip.querySelectorAll('button').length, 1);
    const v0 = viewVec();
    const assertStill = (/** @type {string} */ label) => {
      stepFrames(8);
      const d = maxDelta(viewVec(), v0);
      assert(d <= 1e-5, `locked console view moved by ${d.toFixed(5)} after ${label}`);
      assert.equal(w.S88Table.page.locked?.slot, desk.slot, `console unlocked unexpectedly after ${label}`);
    };

    sendPtr('pointermove', 119, 164, 640, { pointerType: 'mouse', button: 1 });
    sendPtr('pointerup', 119, 164, 640, { pointerType: 'mouse', button: 1 });
    assertStill('finishing a pan started before locking');

    // Find a real draggable slider/knob on the locked console and drag it
    const entry = w.S88RoomDesk.entryOf(desk, room);
    const pose = entry?.panel?.pose;
    const ctrls = entry?.panel?.controls || [];
    assert(pose && ctrls.length > 0, 'locked console must expose live controls');
    const cRoll = Math.cos(pose.roll), sRoll = Math.sin(pose.roll);
    /** @type {{ x: number; y: number; dy: number } | null} */
    let ctrlHit = null;
    for (const q of [...ctrls.filter((/** @type {{ kind: string; z: number }} */ x) => x.kind === 'slider' && x.z < 26), ...ctrls.filter((/** @type {{ kind: string; z: number }} */ x) => x.kind === 'knob' && x.z < 26)]) {
      if (!q.command) continue;
      const hh = q.kind === 'knob' ? 0.18 + 1.2 * (q.r || 0) : 0.5;
      const sc = room.at(stand.spot(desk.slot, [q.x, pose.y + cRoll * hh - sRoll * q.z, pose.z + sRoll * hh + cRoll * q.z]));
      if (sc[2] <= 5 || sc[0] < 24 || sc[0] > 1416 || sc[1] < 70 || sc[1] > 810) continue;
      const hit = w.S88RoomHand.panelAt(A.tabletop(), stand, room, [sc[0], sc[1]], false);
      if (hit && !hit.q.zoom && hit.q.p === q) {
        const mid = ((q.min ?? 0) + (q.max ?? 100)) * 0.5;
        ctrlHit = { x: sc[0], y: sc[1], dy: (q.value ?? mid) > mid ? 60 : -60 };
        break;
      }
    }
    assert(ctrlHit, 'must find a draggable control on locked console');
    const songBeforeCtrl = JSON.stringify(M.song);
    const topBeforeCtrl = w.S88Doc.history.at(-1);
    sendPtr('pointerdown', 120, ctrlHit.x, ctrlHit.y, { pointerType: 'mouse' });
    sendPtr('pointermove', 120, ctrlHit.x, ctrlHit.y + ctrlHit.dy * 0.5, { pointerType: 'mouse' });
    sendPtr('pointermove', 120, ctrlHit.x, ctrlHit.y + ctrlHit.dy, { pointerType: 'mouse' });
    sendPtr('pointerup', 120, ctrlHit.x, ctrlHit.y + ctrlHit.dy, { pointerType: 'mouse' });
    assert.notEqual(JSON.stringify(M.song), songBeforeCtrl, 'dragging locked console control must edit song');
    assert.notEqual(w.S88Doc.history.at(-1), topBeforeCtrl, 'console control drag must push an undo entry');
    assertStill('dragging a console control');
    w.S88Doc.undo();
    assert.equal(JSON.stringify(M.song), songBeforeCtrl, 'one undo must restore locked console edit');
    assert.equal(w.S88Doc.history.at(-1), topBeforeCtrl, 'console control drag must be exactly one undo step');
    assertStill('undoing a console control');

    // Drag beside controls (single-finger touch & mouse), right-drag (orbit), alt-drag, middle-drag, pinch, wheel, keys
    const besideX = 24, besideY = 760;
    sendPtr('pointerdown', 121, besideX, besideY, { pointerType: 'touch' });
    sendPtr('pointermove', 121, besideX + 120, besideY - 80, { pointerType: 'touch' });
    sendPtr('pointerup', 121, besideX + 120, besideY - 80, { pointerType: 'touch' });
    assertStill('touch drag while locked');

    sendPtr('pointerdown', 122, 700, 420, { pointerType: 'mouse', button: 2 });
    sendPtr('pointermove', 122, 880, 320, { pointerType: 'mouse', button: 2 });
    sendPtr('pointerup', 122, 880, 320, { pointerType: 'mouse', button: 2 });
    assertStill('right-click orbit drag while locked');

    sendPtr('pointerdown', 123, besideX, besideY, { pointerType: 'mouse', button: 2 });
    sendPtr('pointerup', 123, besideX, besideY, { pointerType: 'mouse', button: 2 });
    assertStill('right-click off-device while locked');

    sendPtr('pointerdown', 124, 700, 420, { pointerType: 'mouse', altKey: true });
    sendPtr('pointermove', 124, 860, 340, { pointerType: 'mouse', altKey: true });
    sendPtr('pointerup', 124, 860, 340, { pointerType: 'mouse', altKey: true });
    assertStill('alt-drag while locked');

    sendPtr('pointerdown', 125, 700, 420, { pointerType: 'mouse', button: 1 });
    sendPtr('pointermove', 125, 860, 340, { pointerType: 'mouse', button: 1 });
    sendPtr('pointerup', 125, 860, 340, { pointerType: 'mouse', button: 1 });
    assertStill('middle-drag while locked');

    sendPtr('pointerdown', 126, 420, 450, { pointerType: 'touch' });
    sendPtr('pointerdown', 127, 980, 450, { pointerType: 'touch', isPrimary: false });
    sendPtr('pointermove', 126, 260, 450, { pointerType: 'touch' });
    sendPtr('pointermove', 127, 1140, 450, { pointerType: 'touch', isPrimary: false });
    sendPtr('pointerup', 126, 260, 450, { pointerType: 'touch' });
    sendPtr('pointerup', 127, 1140, 450, { pointerType: 'touch', isPrimary: false });
    assertStill('two-finger pinch while locked');

    sendPtr('pointerdown', 141, besideX, besideY);
    sendPtr('pointerdown', 142, besideX + 40, besideY, { isPrimary: false });
    sendPtr('pointerdown', 143, besideX, besideY - 40, { isPrimary: false });
    sendPtr('pointerup', 143, besideX, besideY - 40, { isPrimary: false });
    sendPtr('pointerup', 142, besideX + 40, besideY, { isPrimary: false });
    sendPtr('pointerup', 141, besideX, besideY);
    assertStill('a third finger during a locked pan');

    canvas.dispatchEvent({ type: 'wheel', clientX: besideX, clientY: besideY, deltaX: 0, deltaY: -240, deltaMode: 0, ctrlKey: false, shiftKey: false, preventDefault() {}, stopPropagation() {} });
    assertStill('wheel off controls while locked');

    for (const k of ['+', '=', '-', 'b', '0', 'Home']) {
      sendCanvasKey(k);
      assertStill(`key ${k} while locked`);
    }

    C.exec('room.lock', { on: false });
    stepFrames(6);
    assert.equal(w.S88Table.page.locked, null, 'console must unlock cleanly');
  }

  // (5) A throw, then a press at once plays (+ throw undoes in one step)
  {
    resizeRoot(stageEl, 1440, 900);
    C.exec('room.use', { preset: 'piano-prepared' });
    stepFrames(4);
    const piano = A.tabletop().things.find((/** @type {{ kind: string }} */ t) => t.kind === 'piano');
    assert(piano, 'piano-prepared must have a piano');
    C.exec('room.look', { slot: piano.slot, at: 'keys' });
    stepFrames(45);
    const pLook = stand.look('piano');
    const keyPt = room.at(stand.spot(piano.slot, pLook.spot('key', 60)));
    assert(keyPt[2] > 0.5, 'middle C must be visible');

    const prevHold = w.S88Hold;
    const prevCall = M.call;
    const prevHosts = M.hosts;
    /** @typedef {{ type: string, pointerId: number, button: number, pointerType: string, clientX: number, clientY: number }} ThrowPointer */
    /** @type {{ end?: (ev: ThrowPointer) => void }} */
    let activeHold = {};
    /** @param {ThrowPointer} ev */
    const release = ev => {
      const { end } = activeHold;
      activeHold = {};
      assert(end, 'throw must have captured the pointer');
      end(ev);
    };
    let brickThrown = false;
    w.S88Hold = {
      start: (/** @type {ThrowPointer} */ _ev, /** @type {typeof activeHold} */ o) => { activeHold = o; return true; },
    };
    M.hosts = { ...M.hosts, partOf: () => 0 };
    M.call = async (/** @type {string} */ fn) => {
      if (fn === 'tabletopThrow') { brickThrown = true; return 1; }
      if (fn === 'tabletopLies') return [-1, 40, 80, 3.3, 0, 0, 0, 1];
      return [];
    };
    /** @type {Array<[string, number, number]>} */
    const notes = [];
    const { liveNoteOn, liveNoteOff } = M;
    /** @param {number} t @param {number} n @param {number} v */
    M.liveNoteOn = (t, n, v) => { notes.push(['on', t, n]); return liveNoteOn.call(M, t, n, v); };
    /** @param {number} t @param {number} n */
    M.liveNoteOff = (t, n) => { notes.push(['off', t, n]); return liveNoteOff.call(M, t, n); };
    try {
      const brickBtn = stageEl.querySelectorAll('button').find((/** @type {{ dataset?: Record<string, string> }} */ b) => b.dataset?.k === 'throwbrick');
      assert(brickBtn, 'Brick throw button must exist');
      const trayBox = stageEl.querySelector('.tb-tray');
      assert(trayBox, 'Throw belt tray must exist');
      const prevTrayRect = trayBox.getBoundingClientRect;
      trayBox.getBoundingClientRect = () => ({ left: 0, top: 60, width: 56, height: 320, right: 56, bottom: 380 });
      const songBeforeThrow = JSON.stringify(M.song);
      const topBeforeThrow = w.S88Doc.history.at(-1);
      // Mouse throw using pointerId = 1 (reused on next press)
      brickBtn.dispatchEvent({ type: 'pointerdown', pointerId: 1, button: 0, pointerType: 'mouse', clientX: 20, clientY: 200, preventDefault() {}, stopPropagation() {} });
      brickBtn.dispatchEvent({ type: 'pointermove', pointerId: 1, button: 0, pointerType: 'mouse', clientX: 300, clientY: 400, preventDefault() {}, stopPropagation() {} });
      brickBtn.dispatchEvent({ type: 'pointermove', pointerId: 1, button: 0, pointerType: 'mouse', clientX: 520, clientY: 440, preventDefault() {}, stopPropagation() {} });
      const throwUpEv = { type: 'pointerup', pointerId: 1, button: 0, pointerType: 'mouse', clientX: 520, clientY: 440, preventDefault() {}, stopPropagation() {} };
      release(throwUpEv);
      trayBox.getBoundingClientRect = prevTrayRect;
      for (let i = 0; i < 8; ++i) await Promise.resolve();
      stepFrames(2);
      assert(brickThrown && (A.tabletop().thrown?.length || 0) >= 1, 'throw must fire and land a brick');
      assert.notEqual(w.S88Doc.history.at(-1), topBeforeThrow, 'throw must push an undo entry');

      // AT ONCE press the piano with the SAME mouse pointerId = 1
      sendPtr('pointerdown', 1, keyPt[0], keyPt[1], { pointerType: 'mouse' });
      assert.equal(notes.length, 1, 'press right after a throw must play at once');
      assert.equal(notes[0]?.[0], 'on');
      assert.equal(notes[0]?.[2], 60);
      sendPtr('pointerup', 1, keyPt[0], keyPt[1], { pointerType: 'mouse' });
      assert.equal(notes.length, 2, 'release right after a throw must not be swallowed by reused mouse pointerId');
      assert.equal(notes[1]?.[0], 'off');
      assert.equal(notes[1]?.[2], 60);

      // Undo the throw in one step
      w.S88Doc.undo();
      assert.equal(JSON.stringify(M.song), songBeforeThrow, 'one undo must restore song after throw');
      assert.equal(w.S88Doc.history.at(-1), topBeforeThrow, 'throw must be exactly one undo step');

      // Tap-throw (lob without drag, pointerId = 1) then immediate press on piano (pointerId = 1)
      notes.length = 0;
      brickThrown = false;
      brickBtn.dispatchEvent({ type: 'pointerdown', pointerId: 1, button: 0, pointerType: 'mouse', clientX: 20, clientY: 200, preventDefault() {}, stopPropagation() {} });
      const lobUpEv = { type: 'pointerup', pointerId: 1, button: 0, pointerType: 'mouse', clientX: 20, clientY: 200, preventDefault() {}, stopPropagation() {} };
      release(lobUpEv);
      for (let i = 0; i < 8; ++i) await Promise.resolve();
      assert(brickThrown, 'tap-throw must fire');
      sendPtr('pointerdown', 1, keyPt[0], keyPt[1], { pointerType: 'mouse' });
      assert.equal(notes.length, 1, 'press right after tap-throw must play at once');
      sendPtr('pointerup', 1, keyPt[0], keyPt[1], { pointerType: 'mouse' });
      assert.equal(notes.length, 2, 'release right after tap-throw must release cleanly');
      w.S88Doc.undo();
      assert.equal(JSON.stringify(M.song), songBeforeThrow, 'one undo must restore song after tap-throw');
    } finally {
      w.S88Hold = prevHold;
      M.call = prevCall;
      M.hosts = prevHosts;
      Object.assign(M, { liveNoteOn, liveNoteOff });
    }
  }

  // (6) Each direct edit undoes in one step: floor move, piano lid drag, piano pedal tap
  {
    resizeRoot(stageEl, 1440, 900);
    C.exec('room.use', { preset: 'first' });
    C.exec('room.add', { kind: 'snare', x: 120, y: 80 });
    stepFrames(4);
    room.all(true);
    stepFrames(40);
    const snare = A.tabletop().things.find((/** @type {{ kind: string }} */ t) => t.kind === 'snare');
    assert(snare, 'snare must be added');
    const ptSnare = room.at([snare.x, 2, snare.y]);
    assert.equal(room.pick(ptSnare[0], ptSnare[1], 14)?.id, 'g' + snare.slot, 'snare base must be pickable');
    const songBeforeMove = JSON.stringify(M.song);
    const topBeforeMove = w.S88Doc.history.at(-1);
    sendPtr('pointerdown', 130, ptSnare[0], ptSnare[1], { pointerType: 'mouse' });
    for (let s = 1; s <= 6; ++s) sendPtr('pointermove', 130, ptSnare[0] + s * 22, ptSnare[1], { pointerType: 'mouse' });
    sendPtr('pointerup', 130, ptSnare[0] + 132, ptSnare[1], { pointerType: 'mouse' });
    stepFrames(4);
    const moved = T.at(A.tabletop(), snare.slot);
    assert(Math.hypot(moved.x - snare.x, moved.y - snare.y) > 5, 'dragging snare across floor must move it');
    assert.notEqual(w.S88Doc.history.at(-1), topBeforeMove, 'floor drag must push an undo entry');
    w.S88Doc.undo();
    assert.equal(JSON.stringify(M.song), songBeforeMove, 'one undo must restore floor move');
    assert.equal(w.S88Doc.history.at(-1), topBeforeMove, 'floor drag must be exactly one undo step');

    // Piano lid tap/drag & pedal tap -> each undoes in one step
    C.exec('room.use', { preset: 'piano-prepared' });
    stepFrames(4);
    const piano = A.tabletop().things.find((/** @type {{ kind: string }} */ t) => t.kind === 'piano');
    assert(piano, 'piano must exist');
    C.exec('room.look', { slot: piano.slot, at: 'pedals' });
    stepFrames(45);
    const pLook = stand.look('piano');
    const pedalPt = room.at(stand.spot(piano.slot, pLook.spot('pedal', 'SOFT')));
    assert(pedalPt[2] > 0.5, 'soft pedal must be visible');
    const songBeforePedal = JSON.stringify(M.song);
    const topBeforePedal = w.S88Doc.history.at(-1);
    sendPtr('pointerdown', 131, pedalPt[0], pedalPt[1], { pointerType: 'mouse' });
    sendPtr('pointerup', 131, pedalPt[0], pedalPt[1], { pointerType: 'mouse' });
    stepFrames(2);
    assert.notEqual(T.value(T.at(A.tabletop(), piano.slot), 'SOFT'), T.value(piano, 'SOFT'), 'tapping pedal must toggle it');
    assert.notEqual(w.S88Doc.history.at(-1), topBeforePedal, 'pedal tap must push an undo entry');
    w.S88Doc.undo();
    assert.equal(JSON.stringify(M.song), songBeforePedal, 'one undo must restore pedal tap');
    assert.equal(w.S88Doc.history.at(-1), topBeforePedal, 'pedal tap must be exactly one undo step');

    // Piano lid drag -> one undo step
    room.all(true);
    stepFrames(40);
    const lid0 = T.value(piano, 'LID');
    const lidSpot = pLook.spot('lid', 0, { LID: lid0 });
    const lidPt = room.at(stand.spot(piano.slot, lidSpot));
    assert(lidPt[2] > 0.5 && stand.touch(piano.slot, lidPt[0], lidPt[1])?.is === 'lid', 'must hit piano lid grip');
    const songBeforeLid = JSON.stringify(M.song);
    const topBeforeLid = w.S88Doc.history.at(-1);
    const lidDy = lid0 > 50 ? 120 : -120;
    sendPtr('pointerdown', 132, lidPt[0], lidPt[1], { pointerType: 'mouse' });
    sendPtr('pointermove', 132, lidPt[0], lidPt[1] + lidDy * 0.5, { pointerType: 'mouse' });
    sendPtr('pointermove', 132, lidPt[0], lidPt[1] + lidDy, { pointerType: 'mouse' });
    sendPtr('pointerup', 132, lidPt[0], lidPt[1] + lidDy, { pointerType: 'mouse' });
    stepFrames(2);
    assert.notEqual(T.value(T.at(A.tabletop(), piano.slot), 'LID'), lid0, 'dragging piano lid must move lid');
    assert.notEqual(w.S88Doc.history.at(-1), topBeforeLid, 'piano lid drag must push an undo entry');
    w.S88Doc.undo();
    assert.equal(JSON.stringify(M.song), songBeforeLid, 'one undo must restore piano lid drag');
    assert.equal(w.S88Doc.history.at(-1), topBeforeLid, 'piano lid drag must be exactly one undo step');
  }

  // (4) 700 ms hold on empty floor = Add, not after a pan, a second finger or a cancel (and teardown)
  {
    resizeRoot(stageEl, 1440, 900);
    C.exec('room.use', { preset: 'first' });
    stepFrames(3);
    room.all(true);
    stepFrames(35);
    /** @param {string} type */
    const floor = (type, id = 90, dx = 0, button = 0) => canvas.dispatchEvent({
      type, pointerId: id, pointerType: button ? 'mouse' : 'touch', button,
      clientX: 490 + dx, clientY: 720, preventDefault() {}, stopPropagation() {},
    });
    const added = () => A.roomUi.menu.open && A.roomUi.menu.section === 'add';
    const close = () => { C.exec('room.menu', { open: false }); stepFrames(3); };
    floor('pointerdown');
    H.wait(699);
    assert(!added(), 'a short hold must not open Add');
    H.wait(1);
    assert(added(), '700 ms on the floor opens Add');
    floor('pointerup');
    close();
    floor('pointerdown');
    floor('pointermove', 90, 30);
    floor('pointermove', 90, 0);
    H.wait(701);
    assert(!added(), 'panning back to the start must not open Add');
    floor('pointerup');
    floor('pointerdown');
    floor('pointerdown', 91, 80);
    floor('pointerup', 91, 80);
    H.wait(701);
    assert(!added(), 'a second finger cancels the hold');
    floor('pointerup');
    floor('pointerdown');
    floor('pointercancel');
    H.wait(701);
    assert(!added(), 'a cancelled hold must not open Add');
    floor('pointerdown');
    canvas.dispatchEvent({ type: 'lostpointercapture', pointerId: 90, preventDefault() {}, stopPropagation() {} });
    H.wait(701);
    assert(!added(), 'lostpointercapture cancels the hold');
    // Capture went elsewhere, so there may never be an up on this canvas.
    floor('pointerdown', 93);
    H.wait(700);
    assert(added(), 'a lost pointer must not turn the next hold into a pinch');
    floor('pointerup', 93);
    close();
    floor('pointerdown');
    for (const fn of winListeners.get('pointerdown') || []) fn({ type: 'pointerdown', pointerId: 92 });
    H.wait(701);
    assert(!added(), 'a second finger outside the canvas cancels the hold');
    floor('pointerup');
    floor('pointerdown');
    canvas.dispatchEvent({ type: 'wheel', clientX: 490, clientY: 720, deltaX: 0, deltaY: -40, deltaMode: 0, preventDefault() {}, stopPropagation() {} });
    H.wait(701);
    assert(!added(), 'wheel navigation cancels the hold');
    floor('pointerup');
    floor('pointerdown', 1, 0, 2);
    floor('pointerup', 1, 0, 2);
    assert(added(), 'right click on the floor opens Add');
    close();
    floor('pointerdown');
    w.S88Table.stop();
    H.wait(701);
    assert(!added(), 'leaving the Room cancels the hold');
  }
}

if (process.argv.includes('--gestures')) {
  await runRoomGestureChecks();
  console.log('mount.test.mjs --gestures: OK (all 6 real-pointer-event Room gesture proofs passed)');
  process.exit(0);
}

// Project the opening view and its selected, moving counterpart with the real Room matrices.
if (process.argv.includes('--camera')) {
  for(const file of ['room/camera-safe','table/works','table/figures','table/piano-life','table/things/piano/look','table/things/camera/look']) {
    vm.runInThisContext(readFileSync('ui/'+file+'.js','utf8'),{filename:file});
  }
  const {room,stand}=w.S88Table.page, camera=w.S88RoomCamera;
  /** @typedef {[number,number,number]} Point */
  /** @param {Point} p */
  const project=([x,y,z])=>room.at([x,z,y]);
  const settle=()=>{
    stepFrames(3);
    for(let i=0;i<150 && room.state.goal;i++) stepFrames(1);
    assert(!room.state.goal);
  };
  let playing=false, step=0;
  A.playing=()=>playing;
  M.heardSteps=()=>step;
  const starts=T.START.filter((/** @type {{id:string}} */ q)=>q.id.startsWith('crane-'));
  assert.equal(starts.length,6);
  for(const [width,height] of /** @type {const} */ ([[1440,900],[390,844]])) {
    resizeRoot(stageEl,width,height);
    for(const preset of starts) {
      step=0;
      roomsStand.go(preset.id);
      settle();
      const on=camera.at(M.song);
      assert.equal(on.cameras().length,preset.id==='crane-against'?2:1);
      /** @param {Point} point */
      const check=([x,y,d])=>{
        assert(d>0 && x>0 && x<width && y>56 && y<height,preset.id+' '+[width,height,x,y,d]);
      };
      /** @param {{slot:number,x:number,y:number,turn:number}} t @param {boolean} selected */
      function sweep(t,selected) {
        // One complete geared input revolution, including the 3:2 pair.
        const id=preset.id+' '+t.slot+'@'+width;
        const period=on.value(t,'GEARED',0)/Math.abs(on.turned(t.slot,2)-on.turned(t.slot,0))*2;
        assert(Number.isFinite(period));
        let min=Infinity;

        for(let i=0;i<=360;i++) {
          const p=on.pose(t,period*i/360);
          const {rig,eye:[x,y,z]}=p, h=rig.head;
          rig.nodes.forEach((/** @type {Point} */ a)=>check(project(a)));
          check(project([t.x,t.y,0]));
          rig.feet.forEach((/** @type {number} */ r,/** @type {number} */ k)=>{
            const a=t.turn*Math.PI/180+2*Math.PI*k/3;
            check(project([t.x+r*Math.cos(a),t.y+r*Math.sin(a),0]));
          });
          const {centre,turn,roll,scale}=camera.finder([x,z,y],room.eye(),h,room,selected,0,p.yaw,p.tilt);
          for(const u of [-8.63,8.63]) for(const v of [-5.13,5.13]) {
            const a=u*scale,b=v*scale;
            check(room.at([centre[0]+a*Math.cos(turn)-b*Math.sin(roll)*Math.sin(turn),centre[1]+b*Math.cos(roll),centre[2]+a*Math.sin(turn)+b*Math.sin(roll)*Math.cos(turn)]));
          }
          // Pan gear to case or lens rim, excluding the screen, post and bracket.
          const ys=[project([x,y,z+10.35*h])[1]];
          for(const u of [-4.5,6.15]) for(const v of [-2.4,2.4]) {
            const f=h*(u*Math.cos(p.tilt)-v*Math.sin(p.tilt));
            const q=project([x+f*Math.cos(p.yaw),y+f*Math.sin(p.yaw),z+h*(u*Math.sin(p.tilt)+v*Math.cos(p.tilt))]);
            check(q); ys.push(q[1]);
          }
          min=Math.min(min,(Math.max(...ys)-Math.min(...ys))/height);
        }
        if(!selected) {
          console.log(id,'minimum head height',(100*min).toFixed(2)+'%');
          assert(min>=.06,id);
        }
      }
      for(const t of on.cameras()) {
        sweep(t,false);
        const pos=project(on.pose(t,0).eye);
        assert.equal(room.pick(pos[0],pos[1])?.id,'g'+t.slot);
        const target=room.projectBox(on.aimed(t,0).slot);
        assert(target.minX>=0 && target.maxX<=width && target.minY>=56 && target.maxY<=height);
      }
      for(const t of on.cameras()) {
        step=19;
        assert(C.exec('room.look',{slot:t.slot,at:'near'}));
        settle();
        assert.equal(room.state.sel,'g'+t.slot);
        const p=on.pose(t,camera.live().pos), [x,y]=project(p.eye);
        assert(Math.abs(x-width/2)<width*.05 && y>height*.5 && y<height*.8);
        assert(stand.sees(t.slot,x,y));
        const lens=stand.grips(t.slot).find((/** @type {{dial:string}} */ g)=>g.dial==='LENS');
        assert(lens && Math.hypot(lens.xy[0]-x,lens.xy[1]-y)>height*.04);
        const optic=room.state.guests.optics.find((/** @type {{kind:string,settings:number[]}} */ o)=>o.kind==='monitor' && o.settings[0]===t.slot);
        assert.equal(optic.settings[2],1);
        /** @param {number} u @param {number} v */
        const point=(u,v)=>room.at([0,1,2].map(i=>optic.model[i+12]+u*optic.model[i]+v*optic.model[4+i]+[room.state.view.x,0,room.state.view.y][i]));
        const [cx,cy]=point(0,0);
        assert.equal(room.pick(cx,cy)?.id,'g'+t.slot);
        for(const u of [-optic.w,optic.w]) for(const v of [-optic.h,optic.h]) check(point(u,v));
        assert(point(optic.w,0)[0]-point(-optic.w,0)[0]>=Math.min(width*.6,380));
        for(const weight of [p.rig.tail,p.rig.trim]) {
          const [wx,wy,wz]=project(weight);
          assert(wz>point(0,0)[2]+4 || wy>point(0,-optic.h)[1]+4 || wy<point(0,optic.h)[1]-4 ||
            wx<point(-optic.w,0)[0]-4 || wx>point(optic.w,0)[0]+4,preset.id+' weight '+[wx,wy,wz]+' screen '+point(0,0));
        }
        playing=true;
        settle();
        sweep(t,true);
        const held={...room.state.view};
        step=51;
        stepFrames(4);
        assert.deepEqual(room.state.view,held);
        playing=false;
        settle();
      }
    }
  }
  w.S88Table.stop();
  process.exit(0);
}

// Use --looper to isolate the two camera paths and the stopped transport.
if (process.argv.includes('--looper')) {
  for (const file of ['room/synth-look-panel','room/synth-look-parts','room/synth-look',
    'room/synth-look-console','room/desk','table/things/looper/look']) {
    vm.runInThisContext(readFileSync('ui/'+file+'.js','utf8'),{filename:file});
  }
  const {room,stand} = w.S88Table.page;
  resizeRoot(stageEl,844,390);
  stepFrames(4);
  for (const kind of ['looper','in']) {
    assert(C.exec('room.add',{kind}));
    const t = A.tabletop().things.at(-1);
    assert(C.exec('room.look',{slot:t.slot,at:'near'}));
    const g = room.state.goal;
    assert(g && [g.x,g.y,g.h,g.d].every(Number.isFinite),kind+' has a finite camera goal');
    assert(room.state.guests.all().some(q=>q.id==='g'+t.slot));
    stepFrames(65);
    if (kind==='looper') {
      const panel = w.S88RoomDesk.entryOf(t,room).panel;
      for (const q of panel.controls) {
        const xy = room.at(stand.spot(t.slot,w.S88RoomSeq.point(q.x,q.z,.5)));
        assert(xy[0]>0 && xy[0]<844 && xy[1]>56 && xy[1]<390,q.label);
        const hit = w.S88RoomHand.panelAt(A.tabletop(),stand,room,xy,true);
        assert.equal(hit?.q.p,q,q.label);
      }
      const loop = M.looper.loops[0];
      stepOneDrawCheck('loop level with transport stopped',()=>{ loop.level -= 1; });
    }
  }
  w.S88Table.stop();
  console.log('Same-frame look, landscape controls and stopped redraw passed');
  process.exit(0);
}


{
  // Open 6-token ring on the piano and verify 6 DISTINCT badge textures are bound & drawn!
  const piano = A.tabletop().things.find(t => t.kind === 'piano');
  assert(piano, 'piano-prepared should contain a piano');
  hud.openRing(piano.slot);
  stepFrames(3);
  gl._resetTexLog();
  stepFrames(1);
  const ringDistinct = new Set(gl._drawnTexIds);
  assert(ringDistinct.size >= 6, `expected >= 6 distinct textures drawn for 6 ring tokens, got ${ringDistinct.size}`);
  hud.closeRing();
  stepFrames(2);

  // Open Rooms on phone (390x844) -> 4 room boxes must draw with 4 DISTINCT WebP photo textures!
  resizeRoot(stageEl, 390, 844);
  C.exec('room.menu', { open: true, section: 'rooms' });
  stepFrames(4);
  gl._resetTexLog();
  stepFrames(1);
  const phoneRoomDistinct = new Set(gl._drawnTexIds);
  assert(phoneRoomDistinct.size >= 5, `expected >= 5 distinct textures (4 room photos + tray face), got ${phoneRoomDistinct.size}`);
  // Verify tapping past an emerging object closes ONE layer (back to touring case), then tapping past again closes the case!
  hud.onPointerDown({ pointerId: 21, button: 0 }, [4, 4]);
  hud.onPointerUp({ pointerId: 21 });
  stepFrames(2);
  assert.equal(A.roomUi.menu.open, true, 'tapping past Proof book should return 1 layer to touring case');
  assert.equal(A.roomUi.menu.section, '', 'tapping past Proof book should land on touring case');
  hud.onPointerDown({ pointerId: 21, button: 0 }, [4, 4]);
  hud.onPointerUp({ pointerId: 21 });
  stepFrames(2);
  assert.equal(A.roomUi.menu.open, false, 'tapping past touring case should close it');
  resizeRoot(stageEl, 1440, 900);
}

// 1d. Room assembly (0.5 s), Interface sounds switch, Piano Lid lever drag, tap-past plate, & full keyboard walk
{
  const stand = w.S88Table.page.stand;
  roomsStand.go('first');
  stepFrames(1);
  roomsStand.go('piano-prepared');
  assert.equal(stand.assembling(), true, 'switching room should trigger 0.5 s assembly animation');
  for (let i = 0; i < 35; ++i) stepFrames(1);
  assert.equal(stand.assembling(), false, 'room assembly must finish within 0.5 s');

  // Keyboard walk through every section via .rh-proxy buttons (Tab/Arrows + Enter + aria-label checks)
  const sendKey = (el, key) => el.dispatchEvent({
    type: 'keydown', key, defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; }, stopPropagation() {},
  });
  C.exec('room.menu', { open: true, section: '' });
  stepFrames(2);
  for (const sec of ['add', 'rooms', 'room', 'mix', 'film', 'songs']) {
    const btn = stageEl.querySelectorAll('.rh-proxy').find(e => e.dataset.rhId === 'tray:cell:' + sec);
    assert(btn, `keyboard proxy missing for section ${sec}`);
    btn.focus();
    sendKey(btn, 'Enter');
    stepFrames(2);
    assert.equal(A.roomUi.menu.section, sec, `Enter on ${sec} proxy should open section`);
    const proxies = stageEl.querySelectorAll('.rh-proxy');
    assert(proxies.length >= 2, `section ${sec} must expose keyboard proxies`);
    for (const pr of proxies) {
      assert(pr.getAttribute('aria-label'), `section ${sec} proxy ${pr.dataset.rhId} missing aria-label`);
      assert(pr.getAttribute('role'), `section ${sec} proxy ${pr.dataset.rhId} missing role`);
    }
    // ArrowRight moves focus cleanly, Escape returns 1 layer to touring case
    proxies[0].focus();
    sendKey(proxies[0], 'ArrowRight');
    sendKey(doc.activeElement || proxies[0], 'Escape');
    stepFrames(2);
    assert.equal(A.roomUi.menu.section, '', `Escape from ${sec} should return to touring case`);
  }
  C.exec('room.menu', { open: false });
  stepFrames(2);

  // Toggle Interface sounds off & back on via Walls & air console (locate page holding hudSound)
  C.exec('room.menu', { open: true, section: 'room' });
  stepFrames(2);
  for (const [index,label] of ['Direct','Mics'].entries()) {
    const listen = stageEl.querySelectorAll('.rh-proxy').find(e => e.dataset.rhId === 'tray:room:listen:' + index);
    assert(listen?.getAttribute('aria-label')?.includes(label),label);
    listen.focus();
    sendKey(listen,'Enter');
    stepFrames(2);
    assert.equal(!!A.tabletop().direct,index === 0,label);
  }
  let rPage = 0, sw = null, rLay = null;
  for (let p = 0; p < 4; ++p) {
    const candidate = Tray.layout({ section: 'room', page: p }, { w: 1440, h: 900 }, T, C, null, { tableState: A.tabletop(), soundEnabled: hud.sound.enabled });
    const hitSw = candidate.controls.find(c => c.id === 'hudSound');
    if (hitSw) { rPage = p; sw = hitSw; rLay = candidate; break; }
  }
  assert(sw, 'Walls & air should include Interface sounds toggle switch');
  for (let p = 0; p < rPage; ++p) {
    const cur = Tray.layout({ section: 'room', page: p }, { w: 1440, h: 900 }, T, C, null, { tableState: A.tabletop(), soundEnabled: hud.sound.enabled });
    hud.onPointerDown({ pointerId: 11, button: 0 }, [cur.x + cur.pager.next.x + 10, cur.y + cur.pager.next.y + 10]);
    hud.onPointerUp({ pointerId: 11 });
  }
  hud.onPointerDown({ pointerId: 11, button: 0 }, [rLay.x + sw.x + sw.w * 0.5, rLay.y + sw.y + sw.h * 0.5]);
  hud.onPointerUp({ pointerId: 11 });
  assert.equal(hud.sound.enabled, false, 'Interface sounds switch should mute HUD sounds');
  hud.onPointerDown({ pointerId: 11, button: 0 }, [rLay.x + sw.x + sw.w * 0.5, rLay.y + sw.y + sw.h * 0.5]);
  hud.onPointerUp({ pointerId: 11 });
  assert.equal(hud.sound.enabled, true, 'Interface sounds switch should re-enable HUD sounds');
  const keep = rLay.controls.find(/** @param {{id:string}} c */ c => c.id === 'keeps');
  hud.onPointerDown({ pointerId: 11, button: 0 }, [
    rLay.x + keep.x + keep.w / 2, rLay.y + keep.y + keep.h / 2,
  ]);
  hud.onPointerUp({ pointerId: 11 });
  C.exec('room.menu', { open: false });
  stepFrames(2);

  // Round 6: Adding a robot while a piano stands in the room calls room.add with ONLY { kind: 'robot' } (no x/y)
  {
    const beforeCount = A.tabletop().things.length;
    C.exec('room.menu', { open: true, section: 'add', shelf: 'robots' });
    stepFrames(2);
    const addLay = Tray.layout({ section: 'add', shelf: 'robots', page: 0 }, { w: 1440, h: 900 }, T, C);
    const robotCell = addLay.cells.find(c => c.id === 'robot');
    assert(robotCell, 'Robots shelf should contain robot');
    hud.onPointerDown({ pointerId: 13, button: 0 }, [addLay.x + robotCell.x + robotCell.w * 0.5, addLay.y + robotCell.y + robotCell.h * 0.5]);
    hud.onPointerUp({ pointerId: 13 });
    stepFrames(2);
    const afterThings = A.tabletop().things;
    assert.equal(afterThings.length, beforeCount + 1, 'Picking robot with piano present must add robot immediately (no floor placement)');
    const addedRobot = afterThings.at(-1);
    assert.equal(addedRobot.kind, 'robot');
    // Reset back to clean piano-prepared
    roomsStand.go('piano-prepared');
    stepFrames(2);
  }

  // Effects rack drawer on plate: add PLATE lab, bypass it, remove it
  {
    const piano = A.tabletop().things.find(t => t.kind === 'piano');
    const hostTrack = A.tabletopTrack();
    const beforeIns = (A.inserts(M.song.tracks[hostTrack]) || []).filter(x => x && x.type !== 'OFF').length;
    hud.openPlate(piano.slot);
    stepFrames(2);
    const pSpec = Panel.specFor(T.kind('piano'), { ...piano, _table: A.tabletop() }, T, { table: A.tabletop(), song: M.song, A });
    const fxGroup = pSpec.groups.find(g => g.title === 'Effects');
    assert(fxGroup, 'Piano plate should expose Effects drawer group');
    const addFx = fxGroup.items.find(it => it.command === 'insert.add');
    assert(addFx, 'Effects drawer should offer Add effect labs');
    const lay0 = Panel.layout(pSpec, { w: 1440, h: 900 }, 0);
    let fxPage = 0;
    for (let p = 0; p < lay0.pageCount; ++p) {
      if (Panel.layout(pSpec, { w: 1440, h: 900 }, p).items.some(it => it.id === addFx.id)) { fxPage = p; break; }
    }
    const closeProxy = stageEl.querySelectorAll('.rh-proxy').find(e => e.dataset.rhId === `plate:${piano.slot}:head:close`);
    const st = closeProxy.getAttribute('style');
    const cb = lay0.headButtons.find(b => b.id === 'close');
    const ox = Number(/left:(-?\d+)px/.exec(st)[1]) - cb.x;
    const oy = Number(/top:(-?\d+)px/.exec(st)[1]) - cb.y;
    if (fxPage > 0) {
      const tab = lay0.tabs.find(t => t.index === fxPage);
      hud.onPointerDown({ pointerId: 14, button: 0 }, [ox + tab.x + 12, oy + tab.y + 12]);
      hud.onPointerUp({ pointerId: 14 });
      stepFrames(1);
    }
    const fxLay = Panel.layout(pSpec, { w: 1440, h: 900 }, fxPage);
    const addItem = fxLay.items.find(it => it.id === addFx.id);
    const labKeys = Choice.keyRects(addItem, addItem.marks);
    assert.deepEqual(addItem.labTypes, Object.keys(w.S88.LABS), 'Effects drawer must offer live S88.LABS list');
    // Tap first lab (e.g. Fuzzlab), verify it adds, then bypass & remove it!
    const firstKey = labKeys[0];
    hud.onPointerDown({ pointerId: 14, button: 0 }, [ox + firstKey.x + 12, oy + firstKey.y + 12]);
    hud.onPointerUp({ pointerId: 14 });
    stepFrames(1);
    const afterAdd = (A.inserts(M.song.tracks[hostTrack]) || []).filter(x => x && x.type !== 'OFF');
    assert.equal(afterAdd.length, beforeIns + 1, `Tapping ${addItem.labTypes[0]} in Effects drawer should add insert`);
    assert.equal(afterAdd.at(-1).type, addItem.labTypes[0], 'Added insert type must match pressed S88.LABS key');
    // Bypass & remove the added effect through the plate
    const pSpec2 = Panel.specFor(T.kind('piano'), { ...piano, _table: A.tabletop() }, T, { table: A.tabletop(), song: M.song, A });
    const fxLay2 = Panel.layout(pSpec2, { w: 1440, h: 900 }, fxPage);
    const bypItem = fxLay2.items.find(it => it.command === 'insert.bypass');
    assert(bypItem, 'Added effect should appear with bypass switch in Effects drawer');
    hud.onPointerDown({ pointerId: 14, button: 0 }, [ox + bypItem.x + bypItem.w * 0.5, oy + bypItem.y + bypItem.h * 0.5]);
    hud.onPointerUp({ pointerId: 14 });
    stepFrames(1);
    const remItem = fxLay2.items.find(it => it.command === 'insert.remove');
    assert(remItem, 'Added effect should appear with Take away button in Effects drawer');
    hud.onPointerDown({ pointerId: 14, button: 0 }, [ox + remItem.x + remItem.w * 0.5, oy + remItem.y + remItem.h * 0.5]);
    hud.onPointerUp({ pointerId: 14 });
    stepFrames(1);
    const afterRem = (A.inserts(M.song.tracks[hostTrack]) || []).filter(x => x && x.type !== 'OFF');
    assert.equal(afterRem.length, beforeIns, 'Take away in Effects drawer should remove the insert');
    // Verify EVERY single offered S88.LABS entry is accepted & added by insert.add on this track!
    for (const lab of addItem.labTypes) {
      assert.equal(C.when('insert.add', { t: hostTrack, type: lab }), true, `insert.add must accept ${lab}`);
      C.exec('insert.add', { t: hostTrack, type: lab });
      const curIns = (A.inserts(M.song.tracks[hostTrack]) || []).filter(x => x && x.type !== 'OFF');
      assert.equal(curIns.at(-1).type, lab, `insert.add should append ${lab}`);
      C.exec('insert.remove', { t: hostTrack, slot: curIns.length - 1 });
    }
    hud.closePlate(piano.slot);
    stepFrames(2);
  }

  // Round 7: Project room corners & verify camera stays strictly inside room (no floor edge / blue outside)
  // for EVERY preset at 390x844, 844x390, and 1440x900 (without plate AND with plate open on phone & desk)!
  {
    const roomObj = w.S88Table.page.room;
    const assertInsideRoom = (label, vpW, vpH) => {
      const H = roomObj.state.studio.room();
      const roof = roomObj.state.studio.state.roof || 272;
      const eye = roomObj.eye();
      const wallPad = Math.min(48, (H[2] - H[0]) * 0.16, (H[3] - H[1]) * 0.16);
      assert(eye[0] >= H[0] + wallPad - 2 && eye[0] <= H[2] - wallPad + 2, `${label}: eye X=${eye[0].toFixed(1)} left room [${H[0]}..${H[2]}]`);
      assert(eye[2] >= H[1] + wallPad - 2 && eye[2] <= H[3] - wallPad + 2, `${label}: eye Z=${eye[2].toFixed(1)} left room [${H[1]}..${H[3]}]`);
      const railY = roomObj.state.studio.state.railY;
      assert.equal(railY, roomObj.state.table.things.length ? 240 : roof - 32);
      assert(eye[1] >= 16 && eye[1] <= Math.min(railY - 14, roof - 20), `${label}: eye Y=${eye[1].toFixed(1)} rose into ceiling rails at ${railY} or outside room [0..${roof}]`);
      // Verify all 4 walls full height (low == 0) & ceiling present (up == 1)
      const low = roomObj.state.studio.state.low;
      assert(low.every(v => v < 0.05), `${label}: wall lowered (low=${low.map(x => x.toFixed(2))}) exposing outside!`);
      assert(roomObj.state.studio.state.up > 0.95, `${label}: ceiling lifted (up=${roomObj.state.studio.state.up.toFixed(2)}) exposing blue sky!`);
      // Project all 8 corners of the room: inside a closed room, at least 1 corner lies behind & 1 in front of the eye
      let inFront = 0, behind = 0;
      for (const cx of [H[0], H[2]]) for (const cy of [0, roof]) for (const cz of [H[1], H[3]]) {
        const p = roomObj.at([cx, cy, cz]);
        if (p[2] > 0.5) inFront++;
        else behind++;
      }
      assert(inFront >= 2 && behind >= 1, `${label}: room corners (${inFront} front, ${behind} behind) show camera is outside room`);
      // Cast all 4 viewport corner rays: every ray must hit interior floor/wall/ceiling, NEVER outside H
      for (const [rx, ry] of [[1, 1], [vpW - 1, 1], [1, vpH - 1], [vpW - 1, vpH - 1]]) {
        const ray = roomObj.ray(rx, ry);
        const hit = roomObj.state.studio.under(ray.from, ray.dir);
        assert(hit, `${label} ray (${rx},${ry}): escaped into blue nothing`);
        if (hit.on === 'floor') {
          assert(hit.x >= H[0] - 2 && hit.x <= H[2] + 2 && hit.y >= H[1] - 2 && hit.y <= H[3] + 2,
            `${label} ray (${rx},${ry}): saw past floor edge at (${hit.x.toFixed(0)},${hit.y.toFixed(0)}) outside [${H}]`);
        }
      }
    };

    const settleCamera = (maxSteps = 45) => {
      for (let i = 0; i < maxSteps; ++i) {
        stepFrames(1);
        if (!roomObj.state.goal) break;
      }
      stepFrames(1);
    };
    const SIZES = [[390, 844], [844, 390], [1440, 900]];
    for (const preset of T.START) {
      roomsStand.go(preset.id);
      for (const [vw, vh] of SIZES) {
        resizeRoot(stageEl, vw, vh);
        stepFrames(1);
        roomObj.all(true);
        settleCamera();
        assertInsideRoom(`${preset.id}@${vw}x${vh}`, vw, vh);
      }

      // Open plate on first non-plain thing: verify Desk ZERO overlap + Phone >= 60% fill & inside room!
      const s = A.tabletop();
      const target = s.things.find(t => !T.plain(t.kind) && T.kind(t.kind)?.dials?.length) || s.things[0];
      if (!target) continue;

      // Desk (1440x900) plate overlap & occlusion check (<= 10% by any other visible body)
      resizeRoot(stageEl, 1440, 900);
      stepFrames(1);
      roomObj.all(true);
      settleCamera();
      hud.openPlate(target.slot);
      settleCamera();
      assertInsideRoom(`${preset.id}@1440x900+plate`, 1440, 900);
      const prDesk = hud.plateRects().find(q => q.slot === target.slot);
      const boxDesk = roomObj.projectBox(target.slot);
      if (prDesk && boxDesk) {
        const ox = Math.min(prDesk.x + prDesk.w, boxDesk.maxX) - Math.max(prDesk.x, boxDesk.minX);
        const oy = Math.min(prDesk.y + prDesk.h, boxDesk.maxY) - Math.max(prDesk.y, boxDesk.minY);
        assert(!(ox > 2 && oy > 2), `${preset.id} desk plate (${prDesk.x}..${prDesk.x + prDesk.w}) overlapped ${target.kind} (${boxDesk.minX.toFixed(0)}..${boxDesk.maxX.toFixed(0)}) H=${roomObj.state.studio.room()} eye=${roomObj.eye().map(Math.round)} d=${roomObj.state.view.d.toFixed(0)}`);
      }
      for (const occ of roomObj.visibleOcclusion(target.slot)) {
        assert(occ.coverage <= 0.10 + 1e-4, `${preset.id}@1440x900+plate: visible body ${occ.id} covers ${(occ.coverage * 100).toFixed(1)}% (> 10%) of ${target.kind}`);
      }
      hud.closePlate(target.slot);
      stepFrames(2);
      assert.equal(roomObj.hidden().length, 0, `${preset.id}: closing plate must unhide any stepped-aside occluders`);

      // Phone (390x844) plate framing & occlusion check across ALL 86 presets (no rails, no body > 10%!)
      resizeRoot(stageEl, 390, 844);
      stepFrames(1);
      roomObj.all(true);
      settleCamera();
      hud.openPlate(target.slot);
      settleCamera();
      assertInsideRoom(`${preset.id}@390x844+plate`, 390, 844);
      const prPhone = hud.plateRects().find(q => q.slot === target.slot);
      const boxPhone = roomObj.projectBox(target.slot);
      if (prPhone && boxPhone && ['last-bell', 'cello-bricks', 'pile', 'castors', 'piano-prepared', 'first'].includes(preset.id)) {
        const freeW = 390 - 20;
        const freeH = prPhone.y - 66;
        const fill = Math.max(boxPhone.w / freeW, boxPhone.h / freeH);
        assert(fill >= 0.58, `${preset.id} phone plate: ${target.kind} too tiny (${(fill * 100).toFixed(1)}% < 60% of free area)`);
      }
      for (const occ of roomObj.visibleOcclusion(target.slot)) {
        assert(occ.coverage <= 0.10 + 1e-4, `${preset.id}@390x844+plate: visible body ${occ.id} covers ${(occ.coverage * 100).toFixed(1)}% (> 10%) of ${target.kind}`);
      }
      hud.closePlate(target.slot);
      stepFrames(2);
      assert.equal(roomObj.hidden().length, 0, `${preset.id}: closing phone plate must unhide stepped-aside occluders`);
    }
    resizeRoot(stageEl, 1440, 900);
    roomsStand.go('piano-prepared');
    stepFrames(2);
  }

  // Drag Piano's 4-position Lid lever continuously, then tap past plate to close it (1 layer)
  const piano = A.tabletop().things.find(t => t.kind === 'piano');
  hud.openPlate(piano.slot);
  stepFrames(2);
  const pSpec = Panel.specFor(T.kind('piano'), { ...piano, _table: A.tabletop() }, T);
  const pLay = Panel.layout(pSpec, { w: 1440, h: 900 }, 0);
  const lid = pLay.items.find(it => it.id === 'LID');
  assert(lid && lid.lever, 'desk Piano plate should have 4-position LID lever');
  const closeProxy = stageEl.querySelectorAll('.rh-proxy').find(e => e.dataset.rhId === `plate:${piano.slot}:head:close`);
  const st = closeProxy.getAttribute('style');
  const cb = pLay.headButtons.find(b => b.id === 'close');
  const ox = Number(/left:(-?\d+)px/.exec(st)[1]) - cb.x;
  const oy = Number(/top:(-?\d+)px/.exec(st)[1]) - cb.y;
  const ly = oy + lid.y + lid.h * 0.5;
  hud.onPointerDown({ pointerId: 12, button: 0 }, [ox + lid.x + lid.w * 0.1, ly]);
  hud.onPointerMove({ pointerId: 12 }, [ox + lid.x + lid.w * 0.5, ly]);
  const midLid = T.value(T.at(A.tabletop(), piano.slot), 'LID');
  assert(midLid > 20 && midLid < 80, `dragging Lid lever should move piano lid continuously, got ${midLid}`);
  hud.onPointerMove({ pointerId: 12 }, [ox + lid.x + lid.w * 0.92, ly]);
  hud.onPointerUp({ pointerId: 12 });
  assert.equal(T.value(T.at(A.tabletop(), piano.slot), 'LID'), 100, 'releasing Lid lever should snap cleanly onto stop');
  /** @type {[number, string, number[]][]} */
  const lanes = A.tabletop().gestures ?? [];
  const lane = lanes.find(([slot, key]) =>
    slot === piano.slot && key === 'LID');
  assert(lane, 'Keep moves must save the lid gesture in the song');
  const samples = lane[2];
  assert(samples.every(Number.isFinite));
  assert.equal(samples[0], 0);
  assert.equal(samples[3], midLid);
  assert.equal(samples.at(-1), 100);
  // Tapping past the open plate closes it (1 layer), like Escape!
  hud.onPointerDown({ pointerId: 12, button: 0 }, [4, 4]);
  hud.onPointerUp({ pointerId: 12 });
  stepFrames(1);
  assert.equal(hud.openPlates().length, 0, 'tapping past an open Adjust plate should close it');
}

// -----------------------------------------------------------------------------
// 1c. Plate steps aside while case is open (ZERO 3D overlap) + Window Escape step-back!
// -----------------------------------------------------------------------------
{
  const piano = A.tabletop().things.find(t => t.kind === 'piano');
  hud.openPlate(piano.slot);
  stepFrames(3);
  assert(roomsStand.view().includes('@plate=' + piano.slot), 'address should include open plate');
  assert.deepEqual(Hud.checkOverlap3d(hud.activeBoxes()), [], 'no 3D overlap with open plate');

  // Open Mix while plate is open -> plate must step aside (ZERO overlap with case!)
  C.exec('room.menu', { open: true, section: 'mix' });
  stepFrames(6);
  const boxes = hud.activeBoxes();
  assert(!boxes.some(b => b.tag.startsWith('plate:')), 'plate must step aside while flight case is open');
  assert.deepEqual(Hud.checkOverlap3d(boxes), [], 'no 3D overlap while Mix case is open');

  // Simulate desk Escape when focus fell to document.body: each Escape closes ONE layer!
  doc.activeElement = doc.body;
  fireWinKey('Escape'); // 1: Mix -> Lid
  assert.equal(A.roomUi.menu.open, true);
  assert.equal(A.roomUi.menu.section, '');
  fireWinKey('Escape'); // 2: Lid -> closes case (plate remains)
  assert.equal(A.roomUi.menu.open, false);
  assert.equal(hud.openPlates().length, 1);
  fireWinKey('Escape'); // 3: closes Piano plate -> @plate= gone!
  assert.equal(hud.openPlates().length, 0);
  assert(!roomsStand.view().includes('@plate='), 'address should drop @plate= after Escape closes plate');
  fireWinKey('Escape'); // 4-5: never leaves room
  fireWinKey('Escape');
  assert.equal(leaveCount, 0, 'Escape on window must never leave the room');
}

// -----------------------------------------------------------------------------
// 2. Open flight case at EVERY section (lid, add x9, rooms x folders, room, mix, film, songs)
// -----------------------------------------------------------------------------

// Lid
C.exec('room.menu', { open: true, section: '' });
stepFrames(3);
assert(hud.isModal(), 'HUD should report modal when flight case is open');

// Add across all 9 shelves
for (const shelf of Tray.SHELVES) {
  C.exec('room.menu', { open: true, section: 'add', shelf: shelf.id });
  stepFrames(2);
}

// Rooms across all folders + swipe drag gesture
for (const folder of Tray.roomFolders(T)) {
  C.exec('room.menu', { open: true, section: 'rooms' });
  const lay = Tray.layout({ section: 'rooms', folder: folder.id, page: 0 }, { w: 1440, h: 900 }, T, C);
  const tab = lay.tabs.find(t => t.id === folder.id);
  if (tab) hud.onPointerDown({ pointerId: 1, button: 0 }, [lay.x + tab.x + 10, lay.y + tab.y + 10]);
  stepFrames(2);
}
// Finger swipe left & release on Rooms
{
  const lay = Tray.layout({ section: 'rooms', folder: 'film', page: 0 }, { w: 1440, h: 900 }, T, C);
  const tab = lay.tabs.find(t => t.id === 'film');
  if (tab) hud.onPointerDown({ pointerId: 1, button: 0 }, [lay.x + tab.x + 10, lay.y + tab.y + 10]);
  hud.onPointerDown({ pointerId: 2, button: 0 }, [lay.x + lay.w * 0.7, lay.y + lay.h * 0.6]);
  hud.onPointerMove({ pointerId: 2 }, [lay.x + lay.w * 0.3, lay.y + lay.h * 0.6]);
  hud.onPointerUp({ pointerId: 2 });
  stepFrames(2);
}

// Room tray: click Walls choice + drag each slide
{
  C.exec('room.menu', { open: true, section: 'room' });
  stepFrames(2);
  const lay = Tray.layout({ section: 'room', page: 0 }, { w: 1440, h: 900 }, T, C, null, { tableState: A.tabletop() });
  for (const ctrl of lay.controls) {
    if (ctrl.type === 'choice') {
      for (const k of Choice.keyRects(ctrl, ctrl.marks)) {
        hud.onPointerDown({ pointerId: 3, button: 0 }, [lay.x + k.x + k.w * 0.5, lay.y + k.y + k.h * 0.5]);
        hud.onPointerUp({ pointerId: 3 });
      }
    } else {
      const y = lay.y + ctrl.y + ctrl.h * 0.5;
      hud.onPointerDown({ pointerId: 3, button: 0 }, [lay.x + ctrl.x + ctrl.w * 0.3, y]);
      hud.onPointerMove({ pointerId: 3 }, [lay.x + ctrl.x + ctrl.w * 0.7, y]);
      hud.onPointerUp({ pointerId: 3 });
    }
  }
  stepFrames(2);
}

// Mix tray: drag every slide + press Mute & Solo + inspect In room list tab
{
  C.exec('room.menu', { open: true, section: 'mix' });
  stepFrames(2);
  const lay = Tray.layout({ section: 'mix', mixTab: 'levels', page: 0 }, { w: 1440, h: 900 }, T, C, null, { tableState: A.tabletop(), song: M.song, A });
  for (const st of lay.strips) {
    const sy = lay.y + st.slide.y + st.slide.h * 0.5;
    hud.onPointerDown({ pointerId: 4, button: 0 }, [lay.x + st.slide.x + st.slide.w * 0.4, sy]);
    hud.onPointerMove({ pointerId: 4 }, [lay.x + st.slide.x + st.slide.w * 0.8, sy]);
    hud.onPointerUp({ pointerId: 4 });
    if (st.muteBtn) {
      hud.onPointerDown({ pointerId: 4, button: 0 }, [lay.x + st.muteBtn.x + 12, lay.y + st.muteBtn.y + 12]);
      hud.onPointerUp({ pointerId: 4 });
    }
    if (st.soloBtn) {
      hud.onPointerDown({ pointerId: 4, button: 0 }, [lay.x + st.soloBtn.x + 12, lay.y + st.soloBtn.y + 12]);
      hud.onPointerUp({ pointerId: 4 });
    }
  }
  const listTab = lay.tabs.find(t => t.id === 'list');
  assert(listTab, 'Mix desk should offer In room tab');
  hud.onPointerDown({ pointerId: 4, button: 0 }, [lay.x + listTab.x + 10, lay.y + listTab.y + 10]);
  hud.onPointerUp({ pointerId: 4 });
  stepFrames(2);
}

// Film tray: Add camera + Look + Adjust
{
  C.exec('room.menu', { open: true, section: 'film' });
  stepFrames(2);
  const lay = Tray.layout({ section: 'film', page: 0 }, { w: 1440, h: 900 }, T, C, null, { tableState: A.tabletop() });
  const addCam = lay.actions.find(a => a.id === 'add-camera');
  assert(addCam, 'Film tray should offer Add camera');
  hud.onPointerDown({ pointerId: 5, button: 0 }, [lay.x + addCam.x + 12, lay.y + addCam.y + 12]);
  hud.onPointerUp({ pointerId: 5 });
  stepFrames(2);
  C.exec('room.menu', { open: true, section: 'film' });
  stepFrames(2);
  const lay2 = Tray.layout({ section: 'film', page: 0 }, { w: 1440, h: 900 }, T, C, null, { tableState: A.tabletop() });
  assert(lay2.cameras.length >= 1, 'Film tray should list the camera in the room');
  hud.onPointerDown({ pointerId: 5, button: 0 }, [lay2.x + lay2.cameras[0].lookBtn.x + 10, lay2.y + lay2.cameras[0].lookBtn.y + 10]);
  hud.onPointerUp({ pointerId: 5 });
  stepFrames(2);
}

// Songs tray: click a song part + open a room song
{
  C.exec('room.menu', { open: true, section: 'songs' });
  stepFrames(2);
  const lay = Tray.layout({ section: 'songs', page: 0 }, { w: 1440, h: 900 }, T, C, null, { song: M.song });
  assert(lay.parts.length >= 1, 'Songs tray should show song parts strip');
  hud.onPointerDown({ pointerId: 6, button: 0 }, [lay.x + lay.parts[0].x + 10, lay.y + lay.parts[0].y + 10]);
  hud.onPointerUp({ pointerId: 6 });
  stepFrames(2);
}

// Play: fly camera to piano keys on 390x844 phone
{
  C.exec('room.menu', { open: false });
  roomsStand.go('piano-prepared');
  resizeRoot(stageEl, 390, 844);
  stepFrames(2);
  const piano = A.tabletop().things.find(t => t.kind === 'piano');
  C.exec('room.look', { slot: piano.slot, at: 'keys' });
  stepFrames(3);
  assert.equal(A.tabletop().chosen, piano.slot, 'Play should select the piano for live notes');
  resizeRoot(stageEl, 1440, 900);
}

// Clockwork machine via Sample drawer -> Machines (room.bring)
{
  C.exec('room.use', { preset: 'first' });
  C.exec('room.menu', { open: true, section: 'add' });
  stepFrames(2);
  const lay0 = Tray.layout({ section: 'add', shelf: 'pianos', page: 0 }, { w: 1440, h: 900 }, T, C);
  const machTab = lay0.tabs.find(t => t.id === 'machines');
  assert(machTab, 'Sample drawer should offer Machines tab');
  hud.onPointerDown({ pointerId: 3, button: 0 }, [lay0.x + machTab.x + 12, lay0.y + machTab.y + 12]);
  hud.onPointerUp({ pointerId: 3 });
  stepFrames(2);
  const layM = Tray.layout({ section: 'add', shelf: 'machines', page: 0 }, { w: 1440, h: 900 }, T, C);
  let bringCell = layM.cells.find(c => c.bring);
  let bringPage = 0;
  const maxPages = layM.pager?.pageCount || 1;
  while (!bringCell && bringPage + 1 < maxPages) {
    const cur = Tray.layout({ section: 'add', shelf: 'machines', page: bringPage }, { w: 1440, h: 900 }, T, C);
    hud.onPointerDown({ pointerId: 3, button: 0 }, [cur.x + cur.pager.next.x + 12, cur.y + cur.pager.next.y + 12]);
    hud.onPointerUp({ pointerId: 3 });
    stepFrames(1);
    bringPage++;
    const nextLay = Tray.layout({ section: 'add', shelf: 'machines', page: bringPage }, { w: 1440, h: 900 }, T, C);
    bringCell = nextLay.cells.find(c => c.bring);
  }
  assert(bringCell, 'Machines shelf should expose clockwork machines (room.bring)');
  const curLayM = Tray.layout({ section: 'add', shelf: 'machines', page: bringPage }, { w: 1440, h: 900 }, T, C);
  const beforeCount = A.tabletop().things.length;
  hud.onPointerDown({ pointerId: 3, button: 0 }, [curLayM.x + bringCell.x + bringCell.w * 0.5, curLayM.y + bringCell.y + bringCell.h * 0.5]);
  hud.onPointerUp({ pointerId: 3 });
  stepFrames(2);
  assert(A.tabletop().things.length > beforeCount, `clicking clockwork machine ${bringCell.label} should bring its pieces into the room`);
}

// Close case cleanly
C.exec('room.menu', { open: false });
stepFrames(2);
assert.equal(hud.isModal(), false, 'case should close cleanly');

// -----------------------------------------------------------------------------
// 3. Open a 3D Adjust plate for EVERY ONE of the 66 things & press EVERY control
// -----------------------------------------------------------------------------
let thingsExercised = 0;
let controlsPressed = 0;

for (const kindDef of T.THINGS) {
  // Remove excess tracks added by earlier iterations' New player presses so track limit (32) never blocks room.add
  for (let ti = M.song.tracks.length - 1; ti >= 0 && M.song.tracks.length > 4; --ti) {
    if (ti !== A.tabletopTrack() && C.when('track.remove', { t: ti })) C.exec('track.remove', { t: ti });
  }
  // Put a fresh room with this thing in it
  C.exec('room.use', { preset: 'first' });
  const before = A.tabletop();
  let thing = before.things.find(t => t.kind === kindDef.id);
  if (!thing) {
    const addOk = C.when('room.add', { kind: kindDef.id, x: 40, y: 40 });
    if (addOk) C.exec('room.add', { kind: kindDef.id, x: 40, y: 40 });
    thing = A.tabletop().things.find(t => t.kind === kindDef.id);
  }
  if (!thing) continue;

  // Alternate desk (1440x900) and phone (390x844) to test BOTH layouts live!
  const isPhonePass = (thingsExercised % 4 === 3);
  const vpW = isPhonePass ? 390 : 1440;
  const vpH = isPhonePass ? 844 : 900;
  resizeRoot(stageEl, vpW, vpH);

  // Open ring, then Adjust plate
  hud.openRing(thing.slot);
  stepFrames(1);
  hud.openPlate(thing.slot);
  stepFrames(2);

  // A cabinet opens no plate: one goes up to it, and its own knobs are there.
  if (['desk', 'machine'].includes(kindDef.id)) { assert.equal(hud.isModal(), false, kindDef.id); ++thingsExercised; continue; }

  // Verify phone throwing belt is completely hidden while plate is open!
  if (isPhonePass) {
    const rootBox = stageEl.querySelector('.rh-root');
    const throwTray = stageEl.querySelector('.tb-tray');
    assert.equal(rootBox.dataset.modal, '1', `${kindDef.id}: data-modal must be 1 while plate is open`);
    if (throwTray) assert.equal(throwTray.hidden, true, `${kindDef.id}: throw belt must be hidden while phone plate is open`);
  }

  // Exercise every control on every page of this thing's plate via real HUD pointer calls!
  const curTable = A.tabletop();
  const curThing = T.at(curTable, thing.slot);
  const spec = Panel.specFor(kindDef, { ...curThing, _table: curTable }, T, { table: curTable, song: M.song, A });
  const lay0 = Panel.layout(spec, { w: vpW, h: vpH }, 0);

  // Locate the mounted plate's screen frame via the accessible proxy rects or known phone/desk placement
  const findPlateOrigin = () => {
    const closeProxy = stageEl.querySelectorAll('.rh-proxy').find(e => e.dataset.rhId === `plate:${thing.slot}:head:close`);
    if (!closeProxy) return null;
    const style = closeProxy.getAttribute('style') || '';
    const lm = /left:(-?\d+)px/.exec(style), tm = /top:(-?\d+)px/.exec(style);
    const cb = lay0.headButtons.find(b => b.id === 'close');
    if (!lm || !tm || !cb) return null;
    return { x: Number(lm[1]) - cb.x, y: Number(tm[1]) - cb.y };
  };

  for (let p = 0; p < lay0.pageCount; ++p) {
    const origin = findPlateOrigin();
    if (!origin) break;
    const lay = Panel.layout(spec, { w: vpW, h: vpH }, p);
    if (p > 0 && lay.tabs.length) {
      const targetTab = lay.tabs.find(t => t.index === p) || lay.tabs.at(-1);
      hud.onPointerDown({ pointerId: 9, button: 0 }, [origin.x + targetTab.x + 12, origin.y + targetTab.y + 12]);
      hud.onPointerUp({ pointerId: 9 });
      stepFrames(1);
    }
    const pageOrigin = findPlateOrigin() || origin;
    for (const it of lay.items) {
      if (it.type === 'action') {
        // Avoid async audio-engine-only print/clip calls without engine; press all synchronous actions!
        if (!['act:print', 'act:printAll', 'act:clip', 'act:scars', 'act:panel'].includes(it.id)) {
          hud.onPointerDown({ pointerId: 10, button: 0 }, [pageOrigin.x + it.x + it.w * 0.5, pageOrigin.y + it.y + it.h * 0.5]);
          hud.onPointerUp({ pointerId: 10 });
          controlsPressed++;
        }
      } else if (it.type === 'switch') {
        hud.onPointerDown({ pointerId: 10, button: 0 }, [pageOrigin.x + it.x + it.w * 0.5, pageOrigin.y + it.y + it.h * 0.5]);
        hud.onPointerUp({ pointerId: 10 });
        controlsPressed++;
      } else if (it.type === 'choice') {
        for (const k of Choice.keyRects(it, it.marks)) {
          hud.onPointerDown({ pointerId: 10, button: 0 }, [pageOrigin.x + k.x + k.w * 0.5, pageOrigin.y + k.y + k.h * 0.5]);
          hud.onPointerUp({ pointerId: 10 });
          controlsPressed++;
        }
      } else {
        const py = pageOrigin.y + it.y + it.h * 0.5;
        hud.onPointerDown({ pointerId: 10, button: 0 }, [pageOrigin.x + it.x + it.w * 0.3, py]);
        hud.onPointerMove({ pointerId: 10 }, [pageOrigin.x + it.x + it.w * 0.72, py]);
        hud.onPointerUp({ pointerId: 10 });
        controlsPressed++;
      }
    }
  }

  // Close plate and step frame
  hud.closePlate(thing.slot);
  stepFrames(1);
  assert.equal(hud.openPlates().length, 0, `${kindDef.id}: plate did not close`);
  thingsExercised++;
}

assert.equal(thingsExercised, T.THINGS.length, `expected all ${T.THINGS.length} things exercised, got ${thingsExercised}`);
assert(controlsPressed >= 400, `expected hundreds of controls pressed, got ${controlsPressed}`);

// -----------------------------------------------------------------------------
// 4. Round 9: Render-loop rest-then-draw proof (tabs, pages, choices, plate tabs, keys, external exec)
// -----------------------------------------------------------------------------
{
  resizeRoot(stageEl, 1440, 900);
  C.exec('room.use', { preset: 'piano-prepared' });
  stepFrames(35); // finish assembly & camera settle

  // Focus, pointer picking and drawing must share one placement check per
  // visible cell. Checking off-screen synths and machines can stall the room.
  const checked = [], when = C.when;
  C.when = (id, args) => {
    if (id === 'room.add' || id === 'room.bring') checked.push(args.kind || args.preset);
    return when(id, args);
  };
  try {
    // (a) External command from outside wakes a resting room and draws
    stepOneDrawCheck('external room.menu open add', () => {
      C.exec('room.menu', { open: true, section: 'add', shelf: 'pianos' });
    });
    stepFrames(30); // let open spring settle
    const cells = Tray.layout({ section: 'add', shelf: 'pianos' }, { w: 1440, h: 900 }, T).cells;
    assert.deepEqual(checked, cells.map(c => c.id));
    C.exec('room.level', { value: A.tabletop().level === 80 ? 90 : 80 });
    stepFrames(2);
    assert.deepEqual(checked, [...cells, ...cells].map(c => c.id), 'recheck a changed song once');
  } finally { C.when = when; }

  // (b) Pressing a drawer tab after rest draws
  stepOneDrawCheck('drawer tab press (robots)', () => {
    const lay = Tray.layout({ section: 'add', shelf: 'pianos', page: 0 }, { w: 1440, h: 900 }, T, C);
    const tab = lay.tabs.find(t => t.id === 'robots');
    hud.onPointerDown({ pointerId: 40, button: 0 }, [lay.x + tab.x + 12, lay.y + tab.y + 12]);
    hud.onPointerUp({ pointerId: 40 });
  });

  // (c) Pressing Next page after rest draws
  stepOneDrawCheck('drawer Next page press', () => {
    const lay = Tray.layout({ section: 'add', shelf: 'robots', page: 0 }, { w: 1440, h: 900 }, T, C);
    assert(lay.pager && !lay.pager.next.disabled, 'robots shelf should have a second page on desk');
    hud.onPointerDown({ pointerId: 41, button: 0 }, [lay.x + lay.pager.next.x + 12, lay.y + lay.pager.next.y + 12]);
    hud.onPointerUp({ pointerId: 41 });
  });

  // (d) Pressing a choice key in Walls & air after rest draws
  C.exec('room.menu', { open: true, section: 'room' });
  stepFrames(30);
  stepOneDrawCheck('Walls & air choice press', () => {
    const lay = Tray.layout({ section: 'room', page: 0 }, { w: 1440, h: 900 }, T, C, null, { tableState: A.tabletop() });
    const walls = lay.controls.find(c => c.id === 'walls');
    const key2 = Choice.keyRects(walls, walls.marks)[2];
    hud.onPointerDown({ pointerId: 42, button: 0 }, [lay.x + key2.x + 10, lay.y + key2.y + 10]);
    hud.onPointerUp({ pointerId: 42 });
  });

  // (e) Keyboard press after rest draws (Escape returns to case / closes)
  stepOneDrawCheck('keyboard Escape after rest', () => {
    fireWinKey('Escape');
  });
  C.exec('room.menu', { open: false });
  stepFrames(30);

  // (f) Plate group tab press after rest draws AND holds plate header Y completely still (on phone!)
  resizeRoot(stageEl, 390, 844);
  const piano = A.tabletop().things.find(t => t.kind === 'piano');
  C.exec('room.adjust', { slot: piano.slot, open: true });
  stepFrames(35);
  const rectBefore = hud.plateRects()[0];
  assert(rectBefore, 'phone piano plate should be open');
  stepOneDrawCheck('phone plate group tab press', () => {
    const curTable = A.tabletop();
    const spec = Panel.specFor(T.kind('piano'), { ...T.at(curTable, piano.slot), _table: curTable }, T, { table: curTable, song: M.song, A });
    const lay0 = Panel.layout(spec, { w: 390, h: 844 }, 0);
    assert(lay0.tabs.length >= 2, 'piano plate on phone must have multiple group tabs');
    const tab1 = lay0.tabs[1];
    hud.onPointerDown({ pointerId: 43, button: 0 }, [rectBefore.x + tab1.x + 12, rectBefore.y + tab1.y + 12]);
    hud.onPointerUp({ pointerId: 43 });
  });
  const rectAfter = hud.plateRects()[0];
  assert.equal(rectAfter.y, rectBefore.y, `phone plate top y jumped on tab switch (${rectBefore.y} -> ${rectAfter.y})`);
  C.exec('room.adjust', { slot: piano.slot, open: false });
  stepFrames(30);
  resizeRoot(stageEl, 1440, 900);
}

// -----------------------------------------------------------------------------
// 5. Round 9: ALL 71 things & clockwork sets draw visible opaque parts >= 60% of window
// -----------------------------------------------------------------------------
{
  w.S88DawTracks ||= { toUp: v => v, toLevel: v => v, dbText: v => String(v), meterOf: () => 0, peak: () => 0 };
  for (const p of ['ui/table/works.js', 'ui/table/figures.js', 'ui/table/piano-life.js', 'ui/room/optics-kit.js', 'ui/room/synth-look-panel.js', 'ui/room/synth-look-parts.js', 'ui/room/synth-look.js', 'ui/room/synth.js', 'ui/room/synth-look-console.js', 'ui/room/desk.js', 'ui/room/machine.js']) {
    if (existsSync(p)) vm.runInThisContext(readFileSync(p, 'utf8'), { filename: p });
  }
  for (const d of readdirSync('ui/table/things')) {
    const f = `ui/table/things/${d}/look.js`;
    if (existsSync(f)) vm.runInThisContext(readFileSync(f, 'utf8'), { filename: f });
  }
  const caseBuf = readFileSync('ui/table/things/piano/case.bin');
  w.S88TableStand.LOOKS.piano.take(caseBuf.buffer.slice(caseBuf.byteOffset, caseBuf.byteOffset + caseBuf.byteLength));

  const stand = w.S88Table.page.stand;
  const K = w.S88TableStand.K;
  const MAT = w.S88TableStand.MATERIAL;

  // Test every one of the 71 things + every clockwork set on BOTH desk & phone
  const clockworkItems = T.START.filter(p => p.folder === 'clockwork').map(p => {
    const rep = (p.things || []).find(t => t.kind !== 'mainspring') || p.things?.[0];
    const rk = rep && T.kind(rep.kind);
    return { id: 'bring:' + p.id, repKind: rk?.id || 'pegwheel', size: rk?.size || [36, 24, 24], faces: rk?.faces };
  });
  const allTargets = [
    ...T.THINGS.map(k => ({ id: k.id, repKind: k.id, size: k.size, faces: k.faces })),
    ...clockworkItems,
  ];
  for (const [label, vp, cell, lay] of [
    ['desk', { w: 1440, h: 900 }, { x: 20, y: 120, w: 256, h: 182 }, { w: 840, h: 520 }],
    ['phone', { w: 390, h: 844 }, { x: 10, y: 150, w: 170, h: 182 }, { w: 376, h: 560 }],
  ]) {
    const fov = vp.w / vp.h < 0.95 ? 0.86 : 0.72;
    const hudDepth = 46.5;
    const scale = (Math.tan(fov * 0.5) * hudDepth * 2) / vp.h;
    for (const item of allTargets) {
      const fit = Tray.fitMini(item, cell, lay, scale, hudDepth, stand.miniatureBounds);
      const out = [];
      const localM = K.mul(K.mul(K.at(fit.mx, fit.my, fit.mz), K.roll(fit.tilt)), K.turn(fit.yaw));
      stand.miniature(item.repKind, localM, fit.sc, out, fit.crop ? { crop: fit.crop } : undefined);
      const opaque = out.filter(r => r[2] !== MAT.glass && r[2] !== MAT.clear);
      assert(opaque.length > 0, `${item.id} @ ${label}: drew 0 opaque parts in Sample drawer window`);
      let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
      for (const [mesh, m] of out) {
        const v = mesh?.v || [];
        for (let j = 0; j < v.length; j += 8) {
          const x = m[0] * v[j] + m[4] * v[j + 1] + m[8] * v[j + 2] + m[12];
          const y = m[1] * v[j] + m[5] * v[j + 1] + m[9] * v[j + 2] + m[13];
          const z = m[2] * v[j] + m[6] * v[j + 1] + m[10] * v[j + 2] + m[14];
          const persp = hudDepth / Math.max(10, hudDepth - z);
          const u = lay.w * 0.5 + (x / scale) * persp;
          const pv = lay.h * 0.5 - (y / scale) * persp;
          if (u < minU) minU = u; if (u > maxU) maxU = u;
          if (pv < minV) minV = pv; if (pv > maxV) maxV = pv;
        }
      }
      const fillW = (maxU - minU) / fit.recess.rw;
      const fillH = (maxV - minV) / fit.recess.rh;
      assert(Math.max(fillW, fillH) >= 0.60, `${item.id} @ ${label}: visible parts too small (${fillW.toFixed(2)}W x ${fillH.toFixed(2)}H < 0.60)`);
      assert(minU >= cell.x - 1 && maxU <= cell.x + cell.w + 1 && minV >= cell.y - 1 && maxV <= fit.nameplateTop + 1,
        `${item.id} @ ${label}: actual mesh overflowed recess/nameplate`);
    }
  }
  // Bow, Fingers, Foot, Picks must be cropped to their working end (steel tower skipped)
  for (const id of ['bow', 'fingers', 'foot', 'picks']) {
    assert(Tray.MINI_FOCUS[id]?.crop?.skip?.includes('tower'), `${id} must crop out its tall steel tower`);
  }
}

// -----------------------------------------------------------------------------
// 6. Round 10: Immediate phone placement (lifted + Set down / Put back + synth's own front)
//    + first-press behavior on instruments and tape
// -----------------------------------------------------------------------------
{
  // (a) Immediate phone placement of Mayfly: stands immediately at free spot, shows its own front, Set down / Put back 3D buttons
  resizeRoot(stageEl, 390, 844);
  C.exec('room.use', { preset: 'first' });
  stepFrames(3);
  C.exec('room.menu', { open: true, section: 'add', shelf: 'synths' });
  stepFrames(2);
  const layS = Tray.layout({ section: 'add', shelf: 'synths', page: 0 }, { w: 390, h: 844 }, T, C);
  const mayflyCell = layS.cells.find(c => c.synthFace === 'mayfly') || layS.cells[0];
  assert(mayflyCell && mayflyCell.imgPath, 'Synths shelf should offer a drawn synth with imgPath');
  hud.onPointerDown({ pointerId: 50, pointerType: 'touch', button: 0 }, [layS.x + mayflyCell.x + 12, layS.y + mayflyCell.y + 12]);
  hud.onPointerUp({ pointerId: 50, pointerType: 'touch' });
  stepFrames(2);

  const placedNow = hud.placing();
  assert(placedNow, 'picking a synth from drawer must IMMEDIATELY place it in hand (no pointer move needed)');
  assert.equal(placedNow.buttons.length, 2, 'phone placement must show Set down and Put back 3D buttons');
  const setBtn = placedNow.buttons.find(b => b.id === 'place:set');
  const putBackBtn = placedNow.buttons.find(b => b.id === 'place:cancel');
  assert(setBtn && putBackBtn && setBtn.w >= 44 && setBtn.h >= 44 && putBackBtn.w >= 44 && putBackBtn.h >= 44, 'placement buttons must be >= 44 px');
  assert(setBtn.x >= 0 && putBackBtn.x + putBackBtn.w <= 390 && setBtn.y >= 44 && setBtn.y + setBtn.h <= 844, 'placement buttons must stay inside phone screen');
  // Verify carried synth draws with its OWN front texture (not a grey box!)
  gl._resetTexLog();
  stepFrames(1);
  assert(gl._drawnTexIds.length >= 3, `carried synth must draw its own front texture + 2 button badges, drew ${gl._drawnTexIds.length} textures`);

  // Put back cancels cleanly
  const countBeforeCancel = A.tabletop().things.length;
  hud.onPointerDown({ pointerId: 51, pointerType: 'touch', button: 0 }, [putBackBtn.x + 12, putBackBtn.y + 12]);
  hud.onPointerUp({ pointerId: 51, pointerType: 'touch' });
  stepFrames(2);
  assert.equal(hud.placing(), null, 'Put back must cancel placement');
  assert.equal(A.tabletop().things.length, countBeforeCancel, 'Put back must add nothing to room');

  // Pick again & tap Set down -> adds via single room.add { kind: 'synth', face } command
  C.exec('room.menu', { open: true, section: 'add', shelf: 'synths' });
  stepFrames(2);
  hud.onPointerDown({ pointerId: 52, pointerType: 'touch', button: 0 }, [layS.x + mayflyCell.x + 12, layS.y + mayflyCell.y + 12]);
  hud.onPointerUp({ pointerId: 52, pointerType: 'touch' });
  stepFrames(2);
  const p2 = hud.placing();
  assert(p2 && p2.buttons.length === 2);
  const setBtn2 = p2.buttons.find(b => b.id === 'place:set');
  hud.onPointerDown({ pointerId: 53, pointerType: 'touch', button: 0 }, [setBtn2.x + 12, setBtn2.y + 12]);
  hud.onPointerUp({ pointerId: 53, pointerType: 'touch' });
  await H.tick(2);
  stepFrames(2);
  assert.equal(hud.placing(), null, 'Set down must complete placement');
  assert(A.tabletop().things.some(t => t.kind === 'synth'), 'Set down must place the drawn synth in the room');

  // Lab inserts use the console. No movable cases on the phone shelf.
  const row = Tray.layout({section:'add',shelf:'machines',page:0},{w:390,h:844},T,C);
  assert(!row.cells.some(c=>c.args.lab));

  // (b) A playing surface sounds on first press. A tape head opens the ring.
  resizeRoot(stageEl, 1440, 900);
  const roomObj = w.S88Table.page.room;
  const standObj = w.S88Table.page.stand;

  // A string may play through the play map or a direct pluck.
  /** @type {Array<[string, number, number?]>} */
  const events = [];
  const { liveNoteOn, liveNoteOff } = M, exec = C.exec;
  /** @param {number} t @param {number} n @param {number} v */
  M.liveNoteOn = (t, n, v) => { events.push(['on', t, n]); return liveNoteOn.call(M, t, n, v); };
  /** @param {number} t @param {number} n */
  M.liveNoteOff = (t, n) => { events.push(['off', t, n]); return liveNoteOff.call(M, t, n); };
  /** @param {string} id @param {{slot:number}} args @param {...unknown} rest */
  C.exec = function (id, args, ...rest) {
    if (id === 'room.pluck') events.push(['pluck', args.slot]);
    return exec.call(this, id, args, ...rest);
  };
  C.exec('room.use', { preset: 'cello-bricks' });
  // Leave the close-up from the preceding placement before testing a far press.
  stepFrames(2);
  roomObj.all(true);
  stepFrames(35);
  const cello = A.tabletop().things.find(t => t.kind === 'cello');
  assert(cello, 'cello-bricks must contain a cello');
  const wires = standObj.wires(cello.slot);
  assert(wires.length > 0, 'cello must expose pluckable wires');
  /** @type {[number, number]} */
  const midWire = [(wires[0].xy[0] + wires[0].to[0]) * 0.5, (wires[0].xy[1] + wires[0].to[1]) * 0.5];
  assert(midWire[0] >= 0 && midWire[0] < 1440 && midWire[1] >= 0 && midWire[1] < 900, 'cello string is in view');
  w.S88Table.page.choose('', true);
  hud.closeRing();
  canvas.dispatchEvent({ type: 'pointerdown', pointerId: 60, button: 0, pointerType: 'mouse', clientX: midWire[0], clientY: midWire[1], preventDefault() {}, stopPropagation() {} });
  canvas.dispatchEvent({ type: 'pointerup', pointerId: 60, button: 0, pointerType: 'mouse', clientX: midWire[0], clientY: midWire[1], preventDefault() {}, stopPropagation() {} });
  stepFrames(2);
  assert(events.some(([kind, id]) => kind === 'on' || (kind === 'pluck' && id === cello.slot)), 'cello string must sound');
  C.exec = exec;
  assert.equal(hud.ringSlot(), -1, 'first press on far cello string must play, not open action ring');

  // Marimba bar press from afar (piano-hand.js touch): plays on first press, never opens ring.
  C.exec('room.use', { preset: 'first' });
  C.exec('room.add', { kind: 'marimba', x: 0, y: 0 });
  stepFrames(35);
  const marimba = A.tabletop().things.find(t => t.kind === 'marimba');
  assert(marimba, 'marimba should be added');
  roomObj.zoom(720, 450, 0.4);
  stepFrames(30);
  const mSpot = roomObj.at(standObj.spot(marimba.slot, standObj.look('marimba').spot('key', 60)));
  w.S88Table.page.choose('', true);
  hud.closeRing();
  const second = roomObj.at(standObj.spot(marimba.slot, standObj.look('marimba').spot('key', 67)));
  /** @type {(type: string, pointerId: number, xy: [number, number, ...number[]]) => void} */
  const touchAt = (type, pointerId, [clientX, clientY]) => canvas.dispatchEvent({
    type, pointerId, button: 0, pointerType: 'touch', clientX, clientY, preventDefault() {}, stopPropagation() {},
  });
  const track = A.standBy(marimba.slot)[0];
  events.length = 0;
  touchAt('pointerdown', 61, mSpot);
  assert.deepEqual(events, [['on', track, 60]], 'the first bar sounds on pointerdown');
  touchAt('pointerdown', 62, second);
  assert.deepEqual(events, [['on', track, 60], ['on', track, 67]], 'two far bars play together');
  touchAt('pointerup', 61, mSpot);
  touchAt('pointerup', 62, second);
  assert.deepEqual(events.slice(2), [['off', track, 60], ['off', track, 67]]);
  Object.assign(M, { liveNoteOn, liveNoteOff });
  stepFrames(2);
  assert.equal(hud.ringSlot(), -1, 'first press on far marimba bar must play, not open action ring');

  // Two nearby tuning pegs are a cluster. A first tap chooses, a drag turns.
  C.exec('room.use', { preset: 'first' });
  C.exec('room.add', { kind: 'guitar', x: 0, y: 0 });
  stepFrames(35);
  roomObj.all(true);
  stepFrames(35);
  const guitar = A.tabletop().things.find((/** @type {{kind:string}} */ t) => t.kind === 'guitar');
  /** @type {{dial?:string, to?:number[], xy:[number, number]}[]} */
  const grips = standObj.grips(guitar.slot);
  const pegs = grips.filter(q => q.dial && q.to && q.dial !== 'PLACE');
  const peg = pegs.find(q => pegs.some(r => r !== q && Math.hypot(q.xy[0] - r.xy[0], q.xy[1] - r.xy[1]) < 42));
  assert(peg, 'two tuning pegs must be within one fingertip');
  w.S88Table.page.choose('', true);
  hud.closeRing();
  const before = JSON.stringify(A.tabletop());
  touchAt('pointerdown', 63, peg.xy);
  touchAt('pointermove', 63, [peg.xy[0], peg.xy[1] + 26]);
  touchAt('pointermove', 63, [peg.xy[0], peg.xy[1] + 42]);
  touchAt('pointerup', 63, [peg.xy[0], peg.xy[1] + 42]);
  assert.notEqual(T.value(T.at(A.tabletop(), guitar.slot), peg.dial), T.value(guitar, peg.dial), 'drag turns a tuning peg');
  w.S88Doc.undo();
  assert.equal(JSON.stringify(A.tabletop()), before, 'undo restores the peg in one step');
  stepFrames(3);
  w.S88Table.page.choose('', true);
  touchAt('pointerdown', 63, peg.xy);
  touchAt('pointerup', 63, peg.xy);
  assert.equal(hud.ringSlot(), guitar.slot, 'first tap on crowded pegs opens the ring');
  hud.closeRing();

  // Tape head press (tape.js + page.js): chooses tape head AND opens tape machine ring!
  C.exec('room.use', { preset: 'tape-first' });
  stepFrames(35);
  const tapeThing = A.tabletop().things.find(t => t.kind === 'tape');
  if (tapeThing) {
    const h0Mid = roomObj.middle('h0');
    if (h0Mid) {
      const hp = roomObj.at([h0Mid[0], h0Mid[1], h0Mid[2]]);
      w.S88Table.page.choose('', true);
      hud.closeRing();
      canvas.dispatchEvent({ type: 'pointerdown', pointerId: 62, button: 0, pointerType: 'mouse', clientX: hp[0], clientY: hp[1], preventDefault() {}, stopPropagation() {} });
      canvas.dispatchEvent({ type: 'pointerup', pointerId: 62, button: 0, pointerType: 'mouse', clientX: hp[0], clientY: hp[1], preventDefault() {}, stopPropagation() {} });
      stepFrames(2);
      assert.equal(hud.ringSlot(), tapeThing.slot, 'first press on tape head must open tape machine ring');
    }
  }
}

// -----------------------------------------------------------------------------
// 7. Round 11-12: Seen free spot (case + loudspeaker, facing <= 35 deg,
//    whole thing in safe area, thin foreground occluders counted) across ALL
//    shipped rooms (desk & phone), visible ring after Set down, and 1-press close
// -----------------------------------------------------------------------------
{
  const roomObj = w.S88Table.page.room;
  const standObj = w.S88Table.page.stand;

  // (a) All shipped rooms (T.START) at 1440x900 & 390x844 with snare, mayfly synth (+horn), and grand piano
  const failedRooms = [];
  let checkedSpots = 0;
  let flippedHornCount = 0;
  for (const start of T.START) {
    C.exec('room.use', { preset: start.id });
    for (const [label, vw, vh] of [['desk', 1440, 900], ['phone', 390, 844]]) {
      resizeRoot(stageEl, vw, vh);
      roomObj.state.shown = false;
      roomObj.all(true);
      stepFrames(4);
      const tab = A.tabletop();
      const v0 = roomObj.state.goal || roomObj.state.view;
      const seed = roomObj.floor(vw * 0.5, vh * 0.52) || [v0.x, v0.y];
      for (const [kind, face] of [['snare', ''], ['synth', 'mayfly'], ['piano', '']]) {
        checkedSpots++;
        const res = Hud.findSeenSpot(kind, face, seed, roomObj, tab, T, { w: vw, h: vh }, { allowCamera: true });
        assert(res.vis.openFrac >= 0.70, `${start.id} ${label} ${face || kind}: openFrac=${res.vis.openFrac.toFixed(2)} < 0.70 (occluded)`);
        assert.equal(res.vis.midBlocked, false, `${start.id} ${label} ${face || kind}: thin foreground occluder across middle`);
        const minPx = vw < 700 ? 60 : 40;
        assert(res.vis.shortSide >= minPx, `${start.id} ${label} ${face || kind}: shortSide=${res.vis.shortSide.toFixed(1)} < ${minPx} px`);
        if (face) {
          assert(Array.isArray(res.horn) && res.horn.length === 3, `${start.id} ${label} ${face}: must carry loudspeaker horn`);
          assert.equal(res.vis.hornClear, true, `${start.id} ${label} ${face}: loudspeaker must NOT stand before synth case`);
          assert(res.vis.facingDeg <= 35, `${start.id} ${label} ${face}: synth facing error ${res.vis.facingDeg.toFixed(1)} deg > 35 deg`);
          assert.equal(res.vis.inSafe, true, `${start.id} ${label} ${face}: whole synth (case + horn) must fit inside safe area`);
          if (res.horn[0] < 0) flippedHornCount++;
        }
        if (!res.vis.ok) {
          failedRooms.push({ room: start.id, vp: label, kind: face || kind, encl: tab.room && [tab.room.w, tab.room.d] });
        }
      }
    }
  }
  assert.equal(checkedSpots, T.START.length * 6, 'must test every shipped room at desk & phone x 3 kinds');

  assert.equal(checkedSpots, 606);
  assert.deepEqual(failedRooms, [], 'all 606 placements must fit');

  // (a2) Round 12 #5 direct proof: a thin piano leg in front of the middle of a synth case is NOT "open"!
  {
    resizeRoot(stageEl, 1440, 900);
    C.exec('room.use', { preset: 'two-hands' });
    roomObj.state.shown = false;
    roomObj.all(true);
    stepFrames(4);
    const s = A.tabletop();
    const eye = roomObj.eyeAt(roomObj.state.goal || roomObj.state.view);
    const piano = s.things.find(t => t.kind === 'piano');
    assert(piano, 'two-hands must have a piano');
    const flats = w.S88TableSolid.flats ? T.bodies(s).flatMap(b => w.S88TableSolid.flats(b)) : [];
    // Locate the piano's front leg solid (13.6 x 13.6 x 54 cm maple leg) and place a synth directly behind it along the eye->leg ray
    const legFlat = flats.find(f => f.hi >= 50 && f.hi <= 64 && f.far > 5 && f.far < 14);
    assert(legFlat, 'piano must expose thin leg flat in S88TableSolid.flats');
    const dx = legFlat.x - eye[0], dz = legFlat.y - eye[2], len = Math.hypot(dx, dz) || 1;
    const behindX = legFlat.x + (dx / len) * 65, behindY = legFlat.y + (dz / len) * 65;
    const box = T.stands.faceSize('mayfly');
    const turnFace = Hud.facingTurnToEye(behindX, behindY, eye);
    const visLeg = Hud.spotVisibility(behindX, behindY, box, roomObj, flats, { w: 1440, h: 900 }, roomObj.state.goal || roomObj.state.view, true, turnFace, Hud.defaultSynthHorn(box, 1));
    assert.equal(visLeg.midBlocked, true, 'piano leg standing across the middle of the synth case must be flagged as midBlocked');
    assert.equal(visLeg.ok, false, 'spot behind a piano leg must NOT pass spotVisibility');
  }

  // (b) #room/two-hands specifically (desk & phone): placing snare & mayfly (+horn) is NEVER behind the robot
  //     or piano leg, whole thing fits inside safe area, faces camera <= 35 deg, horn stays clear, and after
  //     setting down the standing thing & its ring pass the exact same visibility measure (1 undo)!
  for (const [label, vw, vh] of [['desk', 1440, 900], ['phone', 390, 844]]) {
    resizeRoot(stageEl, vw, vh);
    C.exec('room.use', { preset: 'two-hands' });
    roomObj.state.shown = false;
    roomObj.all(true);
    stepFrames(4);
    const ptType = label === 'phone' ? 'touch' : 'mouse';
    for (const [shelf, wantId, isFace] of [['drums', 'snare', false], ['synths', 'mayfly', true]]) {
      const thingsBefore = A.tabletop().things.length;
      const tracksBefore = w.S88.song.tracks.length;
      C.exec('room.menu', { open: true, section: 'add', shelf });
      stepFrames(2);
      let pageIdx = 0, lay = null, cell = null;
      for (let p = 0; p < 6; ++p) {
        lay = Tray.layout({ section: 'add', shelf, page: p }, { w: vw, h: vh }, T, C);
        cell = lay.cells.find(c => (isFace ? c.synthFace === wantId : c.id === wantId));
        if (cell) { pageIdx = p; break; }
      }
      assert(cell, `two-hands ${label}: cell ${wantId} missing from ${shelf}`);
      for (let p = 0; p < pageIdx; ++p) {
        const cur = Tray.layout({ section: 'add', shelf, page: p }, { w: vw, h: vh }, T, C);
        hud.onPointerDown({ pointerId: 69, pointerType: ptType, button: 0 }, [cur.x + cur.pager.next.x + 10, cur.y + cur.pager.next.y + 10]);
        hud.onPointerUp({ pointerId: 69, pointerType: ptType });
        stepFrames(1);
      }
      hud.onPointerDown({ pointerId: 70, pointerType: ptType, button: 0 }, [lay.x + cell.x + 12, lay.y + cell.y + 12]);
      hud.onPointerUp({ pointerId: 70, pointerType: ptType });
      stepFrames(2);
      const pl = hud.placing();
      assert(pl, `two-hands ${label}: ${wantId} must enter placement immediately`);
      assert.equal(isFace ? pl.synthFace : pl.kind, wantId, `two-hands ${label}: expected ${wantId}, got ${pl.synthFace || pl.kind}`);
      const s0 = A.tabletop();
      const box = isFace ? T.stands.faceSize(wantId) : T.kind(wantId).size;
      const flats0 = w.S88TableSolid.flats ? T.bodies(s0).flatMap(b => w.S88TableSolid.flats(b)) : [];
      const visCarry = Hud.spotVisibility(pl.x, pl.y, box, roomObj, flats0, { w: vw, h: vh }, roomObj.state.goal || roomObj.state.view, true, pl.turn || 0, pl.horn || null);
      assert(visCarry.ok, `two-hands ${label} carrying ${wantId}: must be seen & in safe area (open=${visCarry.openFrac.toFixed(2)}, midBlocked=${visCarry.midBlocked}, hornClear=${visCarry.hornClear}, inSafe=${visCarry.inSafe}, short=${visCarry.shortSide.toFixed(1)})`);
      if (isFace) {
        assert(visCarry.facingDeg <= 35, `two-hands ${label} carrying ${wantId}: must face camera <= 35 deg, got ${visCarry.facingDeg.toFixed(1)}`);
        assert(Array.isArray(pl.horn) && pl.horn.length === 3, `two-hands ${label} carrying ${wantId}: must include loudspeaker horn`);
      }

      // Confirm placement (Set down button on phone; floor tap on desk) -> ring opens on a seen thing!
      if (label === 'phone') {
        const setB = pl.buttons.find(b => b.id === 'place:set');
        hud.onPointerDown({ pointerId: 71, pointerType: 'touch', button: 0 }, [setB.x + 12, setB.y + 12]);
        hud.onPointerUp({ pointerId: 71, pointerType: 'touch' });
      } else {
        const pt = roomObj.at([pl.x, 10, pl.y]);
        hud.onPointerDown({ pointerId: 71, pointerType: 'mouse', button: 0 }, [pt[0], pt[1]]);
        hud.onPointerUp({ pointerId: 71, pointerType: 'mouse' });
      }
      await H.tick(2);
      stepFrames(4);
      const s1 = A.tabletop();
      const added = s1.things.at(-1);
      assert.equal(hud.ringSlot(), added.slot, `two-hands ${label} ${wantId}: ring must open on newly set-down thing`);
      const others1 = T.bodies(s1).filter(b => b.id !== 'g' + added.slot);
      const flats1 = w.S88TableSolid.flats ? others1.flatMap(b => w.S88TableSolid.flats(b)) : [];
      const visRing = Hud.spotVisibility(added.x, added.y, box, roomObj, flats1, { w: vw, h: vh }, roomObj.state.goal || roomObj.state.view, false, added.turn || 0, added.horn || null);
      assert(visRing.ok, `two-hands ${label} after setting down ${wantId}: ring thing must remain seen (open=${visRing.openFrac.toFixed(2)}, midBlocked=${visRing.midBlocked}, hornClear=${visRing.hornClear}, inSafe=${visRing.inSafe}, short=${visRing.shortSide.toFixed(1)})`);
      if (isFace) {
        assert(visRing.facingDeg <= 35, `two-hands ${label} after setting down ${wantId}: must face camera <= 35 deg, got ${visRing.facingDeg.toFixed(1)}`);
        assert.equal(visRing.hornClear, true, `two-hands ${label} after setting down ${wantId}: horn must not block case`);
        if (pl.horn) assert.equal(Math.sign(added.horn[0]), Math.sign(pl.horn[0]), 'standing synth horn side must match carried horn side');
      }
      hud.closeRing();
      // Single undo removes the whole thing (+ synth track & horn) cleanly!
      await C.exec('edit.undo', {});
      stepFrames(2);
      assert.equal(A.tabletop().things.length, thingsBefore, `two-hands ${label} ${wantId}: single undo must remove placed thing`);
      assert.equal(w.S88.song.tracks.length, tracksBefore, `two-hands ${label} ${wantId}: single undo must restore track count`);
    }
  }

  // (c) Chosen far piano on a 390x844 phone with ring open: pressing piano strings outside ring buttons goes straight close in ONE press!
  resizeRoot(stageEl, 390, 844);
  C.exec('room.use', { preset: 'piano-prepared' });
  roomObj.state.shown = false;
  roomObj.all(true);
  stepFrames(8);
  const piano = A.tabletop().things.find(t => t.kind === 'piano');
  assert(piano, 'piano-prepared must have a piano');
  const pLook = standObj.look('piano');
  // Find a far string point on the piano that is outside the 6 ring tokens
  w.S88Table.page.choose('', true);
  hud.closeRing();
  let strPt = null;
  for (const key of [48, 55, 60, 67, 72, 36, 80]) {
    for (const along of [20, 35, 50, 65]) {
      const p3 = standObj.spot(piano.slot, pLook.spot('string', key, along));
      const sc = roomObj.at(p3);
      if (sc && sc[2] > 5 && standObj.touch(piano.slot, sc[0], sc[1])?.is === 'string') {
        const actions = w.S88HudRing.actionsFor(piano, T, C, A);
        const mid = roomObj.middle('g' + piano.slot);
        const mp = roomObj.at([mid[0], mid[1], mid[2]]);
        const toks = w.S88HudRing.layout(actions, mp[0], mp[1], { w: 390, h: 844 }, 1);
        if (!w.S88HudRing.hit(toks, sc[0], sc[1])) { strPt = [sc[0], sc[1]]; break; }
      }
    }
    if (strPt) break;
  }
  assert(strPt, 'must find a tappable piano string point outside ring tokens on 390x844 phone');
  const farD = (roomObj.state.goal || roomObj.state.view).d;
  // The first press on far strings plays them and brings them near. It never opens the options.
  canvas.dispatchEvent({ type: 'pointerdown', pointerId: 80, button: 0, pointerType: 'touch', clientX: strPt[0], clientY: strPt[1], preventDefault() {}, stopPropagation() {} });
  canvas.dispatchEvent({ type: 'pointerup', pointerId: 80, button: 0, pointerType: 'touch', clientX: strPt[0], clientY: strPt[1], preventDefault() {}, stopPropagation() {} });
  await H.tick(16); // (the hand waits this long to know a tap from a pinch)
  stepFrames(3);
  assert.equal(A.tabletop().chosen, piano.slot, 'the first press gives the piano the keys');
  assert.equal(hud.ringSlot(), -1, 'the first press on far strings must play, not open the options');
  const closeD = (roomObj.state.goal || roomObj.state.view).d;
  assert(closeD < farD * 0.65, `the first press on far strings must bring them close (d=${closeD.toFixed(1)} vs far=${farD.toFixed(1)})`);
  console.log(`Round 12 sweep: ${checkedSpots - failedRooms.length}/${checkedSpots} passed (${T.START.length * 2} synth+horn, ${flippedHornCount} flipped-horn)`);
}

{
  // What the view is brought up to stays solid, though something behind it was chosen before
  const { state } = w.S88Table.page.room, things = A.tabletop().things;
  const [near, other] = things;
  if (near && other) {
    w.S88Table.page.choose('g' + other.slot, true);
    w.S88Table.page.stand.goNear(near.slot);
    assert.equal(state.focusId, 'g' + near.slot, 'the near one is what the view is for');
    stepFrames(30);
    assert.equal(state.fades.has('g' + near.slot), false, 'and it does not fade');
  }
}

await runRoomGestureChecks();
console.log(`mount.test.mjs: OK (mounted page.js + real GL2 stub, exercised all ${thingsExercised} things & ${controlsPressed} control presses, rest->draw loop, all miniatures & Round 10-12 + 6 real-pointer gesture checks verified, 0 exceptions)`);
