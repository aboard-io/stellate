// Four real-user jobs inside the Room, performed strictly by presses alone
// (DOM button clicks & canvas pointer presses/drags — ZERO direct C.exec calls):
//   (a) add a cello, turn it, mute the piano
//   (b) go to another room and back, nothing lost
//   (c) make the piano's lid half open and its sound softer, then undo both
//   (d) throw a brick, mend
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { room } from './machine.mjs';

const { w, C, A, T, M } = await room();

// ---- Minimal stub DOM + 2D Canvas + WebGL2 context (same headless harness as mount.test.mjs)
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
    getShaderParameter: () => true, getShaderInfoLog: () => '', getUniformLocation: (_p, n) => ({ n }),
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
    drawArrays() { gl.calls++; }, drawElements() { gl.calls++; },
    drawArraysInstanced() { gl.calls++; }, drawElementsInstanced() { gl.calls++; },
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
  click() { this.dispatchEvent({ type: 'click', detail: 0, preventDefault() {}, stopPropagation() {} }); }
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
  const dm = /^\[data-([a-z-]+)="([^"]+)"\]$/.exec(sel);
  if (dm) {
    const key = dm[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    return el.dataset[key] === dm[2];
  }
  return el.tagName.toLowerCase() === sel.toLowerCase();
}

const doc = {
  hidden: false, activeElement: null,
  createElement(tag) { const e = new StubEl(tag, doc); e._w = 1440; e._h = 900; return e; },
  createDocumentFragment() { return new StubEl('fragment', doc); },
  createTextNode(t) { return String(t); },
};
doc.body = new StubEl('body', doc);

const rafQueue = [];
const winListeners = new Map();
let nowMs = 1000;
let roomsStand = null;
let holdEnd = null;

class StubImage {
  set src(v) { this._src = v; if (this.onload) this.onload(); }
  get src() { return this._src || ''; }
}
const addWinListener = (t, fn) => { if (!winListeners.has(t)) winListeners.set(t, []); winListeners.get(t).push(fn); };
const remWinListener = (t, fn) => { if (winListeners.has(t)) winListeners.set(t, winListeners.get(t).filter(f => f !== fn)); };

Object.assign(globalThis, {
  document: doc, Image: StubImage, devicePixelRatio: 2,
  requestAnimationFrame: fn => { rafQueue.push(fn); return rafQueue.length; },
  cancelAnimationFrame: () => {},
  matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
  IntersectionObserver: class { constructor(cb) { this.cb = cb; } observe() { this.cb([{ isIntersecting: true }]); } disconnect() {} },
  addEventListener: addWinListener, removeEventListener: remWinListener,
});
Object.assign(w, {
  document: doc, Image: StubImage, devicePixelRatio: 2,
  requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: () => {},
  matchMedia: globalThis.matchMedia,
  addEventListener: addWinListener, removeEventListener: remWinListener,
  S88Rooms: { stand(api) { roomsStand = api; } },
  S88TableHands: { load() {}, ready: () => false, make: () => null, push: () => null },
  S88VideoPlay: { revision: 0, release() {} },
  S88VideoPanel: { shown: () => false, close() {} },
  S88BenchPanel: { shown: () => false, close() {} },
  S88Hold: { start: (_ev, o) => { holdEnd = o.end; return true; } },
});

const LOAD_ORDER = [
  'ui/kit/plain.js', 'ui/music-labels.js', 'ui/tape-studio.js', 'ui/tape-stuffs.js',
  'ui/tape-materials.js', 'ui/tape-batch.js', 'ui/tape-room.js', 'ui/table/tape.js',
  'ui/table/stand.js', 'ui/table/piano-roll.js', 'ui/table/piano-hand.js', 'ui/table/grip-hand.js',
  'ui/table/players.js', 'ui/table/throw-hand.js', 'ui/room/synth-hand.js',
  'ui/room/hud/springs.js', 'ui/room/hud/sound.js', 'ui/room/hud/label.js',
  'ui/room/hud/slide.js', 'ui/room/hud/switch.js', 'ui/room/hud/choice.js',
  'ui/room/hud/panel.js', 'ui/room/hud/ring.js', 'ui/room/hud/tray.js',
  'ui/room/hud/focus.js', 'ui/room/hud/hud.js', 'ui/table/page.js',
];
w.S88RoomSynth ||= { look: { shapes: () => ({}), draw() {} }, laid: new Map(), under: () => null };
w.S88RoomLive ||= { stop() {}, has: () => false, touch: () => false };
for (const f of LOAD_ORDER) {
  if (f === 'ui/kit/plain.js' && w.S88Plain?.h) continue;
  if (f === 'ui/music-labels.js' && w.S88Units) continue;
  vm.runInThisContext(readFileSync(f, 'utf8'), { filename: f });
}
w.S88TapeRoom.feed = () => ({ now: () => ({ state: 'EMPTY', turns: [], swings: [], heads: [], taking: [] }), map() {}, barks() {}, end() {} });

// Lightweight engine physics stub ONLY for throwing a brick in Job (d)
let brickThrown = false;
M.hosts = { ...M.hosts, partOf: () => 0 };
M.call = async (fn) => {
  if (fn === 'tabletopThrow') { brickThrown = true; return 1; }
  if (fn === 'tabletopLies') return [-1, 18, 12, 3.3, 0, 0, 0, 1];
  return [];
};

function stepFrames(count = 3) {
  for (let i = 0; i < count; ++i) {
    nowMs += 17;
    const fns = rafQueue.splice(0);
    for (const fn of fns) fn(nowMs);
  }
}

const stageEl = doc.createElement('div');
doc.body.append(stageEl);
let isPlaying = false;
let leftCount = 0;
M.stop = () => { isPlaying = false; };
const host = {
  leave: () => { leftCount++; w.S88Table.stop(); },
  play: () => { isPlaying = !isPlaying; },
  playing: () => isPlaying,
  undo: () => C.exec('edit.undo'), canUndo: () => C.when('edit.undo'),
  bar: () => '1.1', selectedTrack: () => 0, toast: () => {},
  roomStarts: () => T.START.map(s => ({ table: s.id, name: s.name, src: { folder: s.folder || 'first' } })),
};
w.S88Table.mount(stageEl, host);
let canvas = stageEl.querySelector('.rh-canvas');
const Tray = w.S88HudTray;
const Panel = w.S88HudPanel;
const Choice = w.S88HudChoice;
const Ring = w.S88HudRing;

let ptrSeq = 1;
const tapCanvas = (x, y) => {
  const id = ++ptrSeq;
  canvas.dispatchEvent({ type: 'pointerdown', pointerId: id, button: 0, clientX: x, clientY: y, pointerType: 'mouse', preventDefault() {}, stopPropagation() {} });
  canvas.dispatchEvent({ type: 'pointerup', pointerId: id, button: 0, clientX: x, clientY: y, pointerType: 'mouse', preventDefault() {}, stopPropagation() {} });
  stepFrames(3);
};
const dragCanvas = (x0, y0, x1, y1) => {
  const id = ++ptrSeq;
  canvas.dispatchEvent({ type: 'pointerdown', pointerId: id, button: 0, clientX: x0, clientY: y0, pointerType: 'mouse', preventDefault() {}, stopPropagation() {} });
  canvas.dispatchEvent({ type: 'pointermove', pointerId: id, button: 0, clientX: x1, clientY: y1, pointerType: 'mouse', preventDefault() {}, stopPropagation() {} });
  canvas.dispatchEvent({ type: 'pointerup', pointerId: id, button: 0, clientX: x1, clientY: y1, pointerType: 'mouse', preventDefault() {}, stopPropagation() {} });
  stepFrames(3);
};
const clickBtn = sel => {
  const btn = stageEl.querySelector(sel);
  assert(btn, `button not found: ${sel}`);
  btn.click();
  stepFrames(3);
};
const ringPos = (thing, actionId) => {
  const r = w.S88Table.page.room;
  const m = r.middle('g' + thing.slot);
  const p = r.at([m[0], m[1], m[2]]);
  const toks = Ring.layout(Ring.actionsFor(thing, T, C, A), p[0], p[1], { w: 1440, h: 900 }, 1);
  const tok = toks.find(t => t.id === actionId);
  assert(tok, `ring action ${actionId} missing`);
  return [tok.cx, tok.cy];
};

// =============================================================================
// JOB (a): Add a cello, turn it, mute the piano — by presses alone!
// =============================================================================
roomsStand.go('piano-prepared');
stepFrames(4);
let jobA = 0;
{
  // 1. Menu
  clickBtn('[data-hud="menu"]'); jobA++;
  // 2. Add (in touring case)
  const lidLay = Tray.layout({ section: '' }, { w: 1440, h: 900 }, T, C);
  const addCell = lidLay.cells.find(c => c.id === 'add');
  tapCanvas(lidLay.x + addCell.x + addCell.w * 0.5, lidLay.y + addCell.y + addCell.h * 0.5); jobA++;
  // 3. Strings tab (in Sample drawer)
  const addLay0 = Tray.layout({ section: 'add', shelf: 'pianos', page: 0 }, { w: 1440, h: 900 }, T, C);
  const strTab = addLay0.tabs.find(t => t.id === 'strings');
  tapCanvas(addLay0.x + strTab.x + strTab.w * 0.5, addLay0.y + strTab.y + strTab.h * 0.5); jobA++;
  // 4. Cello cell (starts placement)
  const strLay = Tray.layout({ section: 'add', shelf: 'strings', page: 0 }, { w: 1440, h: 900 }, T, C);
  const celloCell = strLay.cells.find(c => c.id === 'cello');
  tapCanvas(strLay.x + celloCell.x + celloCell.w * 0.5, strLay.y + celloCell.y + celloCell.h * 0.5); jobA++;
  // 5. Tap floor to place Cello (auto-opens Action ring on Cello!)
  tapCanvas(820, 480); jobA++;
  const cello = A.tabletop().things.find(t => t.kind === 'cello');
  assert(cello, 'Job (a): cello should be added by floor tap');
  const turnBefore = cello.turn;
  // 6. Tap Turn on Cello's Action ring
  const [tx, ty] = ringPos(cello, 'turn');
  tapCanvas(tx, ty); jobA++;
  assert.notEqual(A.tabletop().things.find(t => t.kind === 'cello').turn, turnBefore, 'Job (a): cello should have turned');
  // 7. Menu -> 8. Mix -> 9. Mute piano's track
  clickBtn('[data-hud="menu"]'); jobA++;
  const mixCell = lidLay.cells.find(c => c.id === 'mix');
  tapCanvas(lidLay.x + mixCell.x + mixCell.w * 0.5, lidLay.y + mixCell.y + mixCell.h * 0.5); jobA++;
  const mixLay = Tray.layout({ section: 'mix', mixTab: 'levels', page: 0 }, { w: 1440, h: 900 }, T, C, null, { tableState: A.tabletop(), song: M.song, A });
  const trStrip = mixLay.strips.find(s => s.muteBtn);
  assert(trStrip, 'Job (a): Mix should show piano track strip with Mute button');
  tapCanvas(mixLay.x + trStrip.muteBtn.x + trStrip.muteBtn.w * 0.5, mixLay.y + trStrip.muteBtn.y + trStrip.muteBtn.h * 0.5); jobA++;
  assert(M.song.tracks[trStrip.track].mute, 'Job (a): piano track should now be muted');
  // Close Mix cleanly via Put away catch before Job (b)
  tapCanvas(mixLay.x + mixLay.closeBtn.x + 20, mixLay.y + mixLay.closeBtn.y + 20);
}

// =============================================================================
// JOB (b): Go to another room and back, nothing lost — by presses alone!
// =============================================================================
const beforeRoomSnapshot = JSON.stringify(A.tabletop().things.map(t => [t.kind, t.turn]));
const beforeMuteSnapshot = JSON.stringify(M.song.tracks.map(tr => Boolean(tr.mute)));
let jobB = 0;
{
  // 1. Menu
  clickBtn('[data-hud="menu"]'); jobB++;
  // 2. Rooms (in touring case)
  const lidLay = Tray.layout({ section: '' }, { w: 1440, h: 900 }, T, C);
  const roomsCell = lidLay.cells.find(c => c.id === 'rooms');
  tapCanvas(lidLay.x + roomsCell.x + roomsCell.w * 0.5, lidLay.y + roomsCell.y + roomsCell.h * 0.5); jobB++;
  // 3. Pick another room in Proof book
  const bookLay = Tray.layout({ section: 'rooms', folder: 'first', page: 0 }, { w: 1440, h: 900 }, T, C);
  const other = bookLay.cells.find(c => c.command === 'room.use' && c.id !== 'piano-prepared');
  assert(other, 'Job (b): proof book should list another room');
  tapCanvas(bookLay.x + other.x + other.w * 0.5, bookLay.y + other.y + other.h * 0.5); jobB++;
  assert.notEqual(JSON.stringify(A.tabletop().things.map(t => [t.kind, t.turn])), beforeRoomSnapshot, 'Job (b): room should have switched');
  // 4. Undo on heads-up bar -> straight back with nothing lost!
  clickBtn('[data-hud="undo"]'); jobB++;
  assert.equal(JSON.stringify(A.tabletop().things.map(t => [t.kind, t.turn])), beforeRoomSnapshot, 'Job (b): returning must restore all things without loss');
  assert.equal(JSON.stringify(M.song.tracks.map(tr => Boolean(tr.mute))), beforeMuteSnapshot, 'Job (b): returning must preserve mute state too');
}

// =============================================================================
// JOB (c): Make piano's lid half open and its sound softer, then undo both!
// =============================================================================
roomsStand.go('piano-prepared');
stepFrames(4);
let jobC = 0;
{
  const piano = A.tabletop().things.find(t => t.kind === 'piano');
  const lid0 = T.value(piano, 'LID');
  const soft0 = T.value(piano, 'SOFT');
  // 1. Tap piano on canvas -> opens Action ring
  const m = w.S88Table.page.room.middle('g' + piano.slot);
  const p = w.S88Table.page.room.at([m[0], m[1], m[2]]);
  tapCanvas(p[0], p[1]); jobC++;
  // 2. Tap Adjust on Action ring -> opens Adjust plate
  const [ax, ay] = ringPos(piano, 'adjust');
  tapCanvas(ax, ay); jobC++;
  const pr = w.S88Table.page.hud.plateRects().find(q => q.slot === piano.slot);
  assert(pr, 'Job (c): Piano Adjust plate should be open');
  const pSpec = Panel.specFor(T.kind('piano'), { ...piano, _table: A.tabletop() }, T, { table: A.tabletop(), song: M.song, A });
  const pLay = Panel.layout(pSpec, { w: 1440, h: 900 }, 0);
  // 3. Press Half open on 4-position LID lever
  const lidCtrl = pLay.items.find(it => it.id === 'LID');
  assert(lidCtrl, 'Job (c): LID lever should stand on page 0 of desk plate');
  const halfKey = Choice.keyRects(lidCtrl, lidCtrl.marks).find(k => /half/i.test(k.label));
  assert(halfKey, 'Job (c): LID lever must have Half open stop');
  tapCanvas(pr.x + halfKey.x + halfKey.w * 0.5, pr.y + halfKey.y + halfKey.h * 0.5); jobC++;
  const lidAfter = T.value(T.at(A.tabletop(), piano.slot), 'LID');
  assert.notEqual(lidAfter, lid0, 'Job (c): lid should be half open');
  // 4. Drag Soft pedal slide up (softer sound)
  const softCtrl = pLay.items.find(it => it.id === 'SOFT');
  assert(softCtrl, 'Job (c): Soft pedal slide should stand on page 0');
  const sy = pr.y + softCtrl.y + softCtrl.h * 0.5;
  dragCanvas(pr.x + softCtrl.x + 20, sy, pr.x + softCtrl.x + softCtrl.w * 0.85, sy); jobC++;
  const softAfter = T.value(T.at(A.tabletop(), piano.slot), 'SOFT');
  assert(softAfter > soft0 + 10, 'Job (c): sound should be softer');
  // 5. Undo softer sound
  clickBtn('[data-hud="undo"]'); jobC++;
  assert.equal(T.value(T.at(A.tabletop(), piano.slot), 'SOFT'), soft0, 'Job (c): first undo should restore soft pedal');
  assert.equal(T.value(T.at(A.tabletop(), piano.slot), 'LID'), lidAfter, 'Job (c): lid should still be half open after first undo');
  // 6. Undo half-open lid
  clickBtn('[data-hud="undo"]'); jobC++;
  assert.equal(T.value(T.at(A.tabletop(), piano.slot), 'LID'), lid0, 'Job (c): second undo should restore lid');
  // Close plate via Close button before Job (d)
  const closeBtn = pLay.headButtons.find(b => b.id === 'close');
  tapCanvas(pr.x + closeBtn.x + 20, pr.y + closeBtn.y + 20);
}

// =============================================================================
// JOB (d): Throw a brick, mend — by presses alone!
// =============================================================================
let jobD = 0;
{
  const piano = A.tabletop().things.find(t => t.kind === 'piano');
  const mendsBefore = piano.mends || 0;
  // 1. Menu, Throw: the belt is brought out, and the case is shut
  const belt = stageEl.querySelector('.tb-tray');
  assert(belt.hidden, 'Job (d): the things to throw are put away until they are asked for');
  clickBtn('[data-hud="menu"]'); jobD++;
  const lidLay = Tray.layout({ section: '' }, { w: 1440, h: 900 }, T, C);
  const throwCell = lidLay.cells.find((/** @type {{ id: string }} */ c) => c.id === 'throw');
  tapCanvas(lidLay.x + throwCell.x + throwCell.w * 0.5, lidLay.y + throwCell.y + throwCell.h * 0.5); jobD++;
  assert(!belt.hidden, 'Job (d): Throw in the Menu brings them out');
  // Brick, on the belt
  const brickBtn = belt.querySelector('[data-k="throwbrick"]');
  assert(brickBtn, 'Job (d): Brick button should stand on throw belt');
  brickBtn.click(); jobD++;
  for (let i = 0; i < 12; ++i) await Promise.resolve();
  stepFrames(3);
  assert(brickThrown, 'Job (d): brick throw should have fired');
  assert(A.tabletop().thrown?.length >= 1, 'Job (d): thrown brick should lie in the room');
  // 2. Tap piano on canvas -> opens Action ring
  const m = w.S88Table.page.room.middle('g' + piano.slot);
  const p = w.S88Table.page.room.at([m[0], m[1], m[2]]);
  tapCanvas(p[0], p[1]); jobD++;
  // 3. Tap Mend on Action ring
  const [mx, my] = ringPos(piano, 'mend');
  tapCanvas(mx, my); jobD++;
  assert.equal(T.at(A.tabletop(), piano.slot).mends, mendsBefore + 1, 'Job (d): Mend should mend the piano');
  assert(!(T.at(A.tabletop(), piano.slot).worn?.length), 'Job (d): Mend should clear any wear');
}

// =============================================================================
// JOB (e): Leave & come back (Songs -> Out -> In), and switch rooms while playing!
// =============================================================================
let jobE = 0;
{
  // 1. Open Menu -> Songs (Score) -> select a song part, then leave via Out!
  clickBtn('[data-hud="menu"]'); jobE++;
  const lidLay = Tray.layout({ section: '' }, { w: 1440, h: 900 }, T, C);
  const songsCell = lidLay.cells.find(c => c.id === 'songs');
  tapCanvas(lidLay.x + songsCell.x + songsCell.w * 0.5, lidLay.y + songsCell.y + songsCell.h * 0.5); jobE++;
  const scoreLay = Tray.layout({ section: 'songs', page: 0 }, { w: 1440, h: 900 }, T, C, null, { song: M.song });
  assert(scoreLay.parts.length >= 1, 'Job (e): Score should show song parts');
  tapCanvas(scoreLay.x + scoreLay.parts[0].x + 20, scoreLay.y + scoreLay.parts[0].y + 20); jobE++;
  // Leave the room by pressing Out on heads-up bar
  clickBtn('[data-hud="out"]'); jobE++;
  assert.equal(leftCount, 1, 'Job (e): Out should leave the room');
  assert.equal(stageEl.children.length, 0, 'Job (e): leaving must remove ALL HUD & room nodes (no HUD left behind)');
  assert.equal(A.roomUi.menu.open, false, 'Job (e): leaving must close roomUi menu state');
  assert.equal(A.roomUi.plates.length, 0, 'Job (e): leaving must clear open plates');

  // Come back in (mount cleanly, no stray HUD open!)
  w.S88Table.mount(stageEl, host);
  canvas = stageEl.querySelector('.rh-canvas');
  roomsStand.go('piano-prepared');
  stepFrames(3);
  assert.equal(w.S88Table.page.hud.isModal(), false, 'Job (e): returning to room must not leave old menu/plate open');

  // Start playing, then switch to another room while playing -> sound stops cleanly & no HUD left behind!
  clickBtn('[data-hud="play"]'); jobE++;
  assert.equal(isPlaying, true, 'Job (e): Play button should start playback');
  clickBtn('[data-hud="menu"]'); jobE++;
  const roomsCell = lidLay.cells.find(c => c.id === 'rooms');
  tapCanvas(lidLay.x + roomsCell.x + roomsCell.w * 0.5, lidLay.y + roomsCell.y + roomsCell.h * 0.5); jobE++;
  const bookLay = Tray.layout({ section: 'rooms', folder: 'first', page: 0 }, { w: 1440, h: 900 }, T, C);
  const nextRoom = bookLay.cells.find(c => c.command === 'room.use' && c.id !== 'piano-prepared');
  tapCanvas(bookLay.x + nextRoom.x + nextRoom.w * 0.5, bookLay.y + nextRoom.y + nextRoom.h * 0.5); jobE++;
  assert.equal(isPlaying, false, 'Job (e): switching rooms while playing must stop sound cleanly');
  assert.equal(w.S88Table.page.hud.isModal(), false, 'Job (e): switching rooms must leave no HUD open');
  assert.equal(w.S88Table.page.hud.openPlates().length, 0, 'Job (e): switching rooms must leave no stale plates');
}

w.S88Table.stop();
console.log(`jobs.test.mjs: OK — presses: (a) add/turn cello + mute piano = ${jobA}, (b) switch room & back = ${jobB}, (c) lid + softer + undo both = ${jobC}, (d) throw brick + mend = ${jobD}, (e) leave/return & switch while playing = ${jobE}`);
