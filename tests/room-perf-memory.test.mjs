// Focused unit tests for Room phone performance & older iPhone memory bounds:
// DPR/shadow cap, cutaway single-target filter, visible-key culling, label TTL,
// rehearsal 64 MB phone cap & idle context close, and transient FBO release.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/** @param {string} p */
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

/** @typedef {(ev: { type: string }) => void} EventFn */
function makeEventTarget() {
  /** @type {Map<string, Set<EventFn>>} */
  const listeners = new Map();
  return {
    hidden: false,
    /** @param {string} type @param {EventFn} fn */
    addEventListener(type, fn) {
      let set = listeners.get(type);
      if (!set) { set = new Set(); listeners.set(type, set); }
      set.add(fn);
    },
    /** @param {string} type @param {EventFn} fn */
    removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
    /** @param {string} type */
    dispatch(type) { for (const fn of [...(listeners.get(type) || [])]) fn({ type }); },
    /** @param {string} type */
    count(type) { return listeners.get(type)?.size || 0; },
  };
}

function makeFakeGl() {
  let seq = 1;
  const deleted = { textures: 0, framebuffers: 0, programs: 0, vaos: 0 };
  /** @type {{ textures: number; framebuffers: number; texSizes: [number, number][] }} */
  const created = { textures: 0, framebuffers: 0, texSizes: [] };
  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, TEXTURE_2D: 4,
    TEXTURE0: 10, TEXTURE1: 11, TEXTURE2: 12, TEXTURE3: 13,
    RGBA: 20, RGBA8: 21, UNSIGNED_BYTE: 22, RED: 23, R8: 24,
    DEPTH_COMPONENT: 25, DEPTH_COMPONENT24: 26, UNSIGNED_INT: 27,
    DEPTH_ATTACHMENT: 28, COLOR_ATTACHMENT0: 29, FRAMEBUFFER: 30,
    TEXTURE_MIN_FILTER: 31, TEXTURE_MAG_FILTER: 32, TEXTURE_WRAP_S: 33, TEXTURE_WRAP_T: 34,
    LINEAR: 35, NEAREST: 36, CLAMP_TO_EDGE: 37, REPEAT: 38,
    TEXTURE_COMPARE_MODE: 39, COMPARE_REF_TO_TEXTURE: 40, NONE: 0,
    DEPTH_TEST: 41, BLEND: 42, TRIANGLES: 43, ARRAY_BUFFER: 44, ELEMENT_ARRAY_BUFFER: 45,
    STATIC_DRAW: 46, DYNAMIC_DRAW: 47, FLOAT: 48, RGBA32F: 49, SRGB8_ALPHA8: 50,
    TEXTURE_MAX_ANISOTROPY_EXT: 51,
    createProgram: () => ({ id: seq++ }),
    deleteProgram: () => { deleted.programs++; },
    createShader: () => ({ id: seq++ }),
    shaderSource() {}, compileShader() {}, deleteShader() {}, attachShader() {}, linkProgram() {},
    getShaderParameter: () => true, getShaderInfoLog: () => '',
    getUniformLocation: () => ({ id: seq++ }),
    createVertexArray: () => ({ id: seq++ }),
    deleteVertexArray: () => { deleted.vaos++; },
    bindVertexArray() {},
    createBuffer: () => ({ id: seq++ }),
    deleteBuffer() {}, bindBuffer() {}, bufferData() {}, bufferSubData() {},
    enableVertexAttribArray() {}, vertexAttribPointer() {}, vertexAttribDivisor() {},
    createTexture: () => { created.textures++; return { id: seq++ }; },
    deleteTexture: () => { deleted.textures++; },
    bindTexture() {}, activeTexture() {}, pixelStorei() {}, generateMipmap() {},
    /** @param {number} _t @param {number} _l @param {number} _i @param {number} w @param {number} h */
    texImage2D(_t, _l, _i, w, h) { created.texSizes.push([w, h]); },
    texSubImage2D() {}, texStorage2D() {}, texParameteri() {},
    createFramebuffer: () => { created.framebuffers++; return { id: seq++ }; },
    deleteFramebuffer: () => { deleted.framebuffers++; },
    bindFramebuffer() {}, framebufferTexture2D() {}, drawBuffers() {},
    viewport() {}, disable() {}, enable() {}, useProgram() {},
    uniform1i() {}, uniform1f() {}, uniform2f() {}, uniform3f() {}, uniform3fv() {}, uniform4f() {}, uniform4fv() {}, uniformMatrix4fv() {},
    drawArrays() {}, drawElements() {}, drawElementsInstanced() {}, drawArraysInstanced() {},
    getExtension: () => null,
    isContextLost: () => false,
    _created: created, _deleted: deleted,
  };
  return gl;
}

function loadTapeRoom({ coarse = false, deviceMemory = 8 } = {}) {
  const doc = makeEventTarget();
  const gl = makeFakeGl();
  const canvas = {
    width: 390, height: 844, clientWidth: 390, clientHeight: 844,
    getContext: () => gl,
    addEventListener() {}, removeEventListener() {},
  };
  const ctx = vm.createContext({
    console, setTimeout, clearTimeout, Math, Float32Array, Uint8Array, Uint32Array, Map, Set, Object, Array, Number, String,
    document: doc,
    navigator: { deviceMemory },
    devicePixelRatio: 3,
    /** @param {string} q */
    matchMedia: q => ({ matches: coarse && /pointer:\s*coarse/.test(q) }),
    performance: { now: () => 0 },
    S88TapePath: { wraps: () => false, hangs: () => false, LOGS: [] },
    S88TapeStudio: {
      LIT: '', AROUND: '',
      make: () => ({ level: 0.8, style: 0, clear: [0, 0, 0], room: () => [-400, -400, 400, 400], state: { roof: 272, railY: 260 }, bounds() {}, begin() {}, floor() {}, draw() {}, sun: () => ({ sun: [0, 100, 0], lvp: new Float32Array(16) }), light() {}, like: () => 0 }),
      stand: () => ({ eye: [0, 100, 200], look: [0, 50, 0] }),
    },
    S88TapeBatch: {
      VERT: '', count() {},
      make: () => ({ mesh: (/** @type {object} */ m) => ({ ...m, drop() {} }), set() {}, each() {}, end() {} }),
    },
    S88TapeMaterials: { MOVED: '', SEEN: '', MADE: '', FIRST: 20, NUMBER: { skin: 20, enamel: 21, rubber: 22, cord: 23 }, KIND: { skin: 1 }, CLEAR: [], picture: () => ({ take() {}, bind() {} }) },
    S88TapeHeads: { shapes: () => ({}), shine: () => null, solids: () => [] },
    S88RoomOptics: { release() {}, depthOf: (/** @type {ReturnType<typeof makeFakeGl>} */ g) => [g.DEPTH_COMPONENT24, g.DEPTH_COMPONENT, g.UNSIGNED_INT, g.DEPTH_ATTACHMENT] },
  });
  ctx.window = ctx;
  vm.runInContext(read('ui/tape-room.js'), ctx, { filename: 'ui/tape-room.js' });
  /** @type {{ isPhone(): boolean; make(canvas: object): { dprCap: number; shadowSize: number; end(): void }; cutawaySolids(solids: unknown[], win: object, target: number): [object, null, number, number[], number, null, { kind: string; one: number; id: number }][] }} */
  const api = Object(Reflect.get(ctx, 'S88TapeRoom'));
  return { api, canvas, gl, doc };
}

test('tape-room caps DPR to 2 and shadow map FBO to 1024 on phone/coarse pointer', () => {
  const phoneEnv = loadTapeRoom({ coarse: true });
  const phoneRoom = phoneEnv.api.make(phoneEnv.canvas);
  assert.equal(phoneEnv.api.isPhone(), true);
  assert.equal(phoneRoom.dprCap, 2);
  assert.equal(phoneRoom.shadowSize, 1024);
  assert(phoneEnv.gl._created.texSizes.some(([w, h]) => w === 1024 && h === 1024), '1024 shadow map created');
  assert(!phoneEnv.gl._created.texSizes.some(([w, h]) => w === 2048 && h === 2048), 'no 2048 shadow map on phone');
  phoneRoom.end();

  const deskEnv = loadTapeRoom({ coarse: false, deviceMemory: 8 });
  const deskRoom = deskEnv.api.make(deskEnv.canvas);
  assert.equal(deskEnv.api.isPhone(), false);
  assert.equal(deskRoom.dprCap, 3);
  assert.equal(deskRoom.shadowSize, 2048);
  assert(deskEnv.gl._created.texSizes.some(([w, h]) => w === 2048 && h === 2048), '2048 shadow map created on desktop');
  deskRoom.end();
});

test('tape-room cutaway filter selects only the active piano/works object', () => {
  const { api } = loadTapeRoom({ coarse: true });
  const solids = [
    [{}, null, 1, [1, 1, 1], 0, null, { kind: 'piano', one: 0, id: 0 }],
    [{}, null, 1, [1, 1, 1], 0, null, { kind: 'piano', one: 2, id: 2 }],
    [{}, null, 1, [1, 1, 1], 0, null, { kind: 'snare', one: 1, id: 1 }],
    [{}, null, 1, [1, 1, 1], 0, null, { kind: 'mic', one: 0, id: 100 }],
    [{}, null, 1, [1, 1, 1], 0, null, { kind: 'room-player', one: 0, id: 0 }],
  ];
  const byTarget = api.cutawaySolids(solids, { rect: [0, 0, 100, 100] }, 2);
  assert.equal(byTarget.length, 1);
  assert.equal(byTarget[0]?.[6].one, 2);
  assert.equal(byTarget[0]?.[6].kind, 'piano');

  const byWindowSlot = api.cutawaySolids(solids, { rect: [0, 0, 100, 100], slot: 0 }, 2);
  assert.equal(byWindowSlot.length, 1);
  assert.equal(byWindowSlot[0]?.[6].one, 0);
  assert.equal(byWindowSlot[0]?.[6].kind, 'piano');
});

test('piano look and piano-hand cull off-screen keys with a 2-key margin on narrow viewports', () => {
  /** @typedef {{ LOW: number; KEYS: number; keyAt(k: number): number; setVisibleKeys?: unknown; body(P: object, t: object, o: object): void; draw(P: object, t: object): void }} PianoLookSpec */
  /** @type {PianoLookSpec | null} */
  let pianoLook = null;
  const getLook = () => {
    if (!pianoLook) throw new Error('pianoLook not registered');
    return pianoLook;
  };
  const ctx = vm.createContext({
    console, Math, Map, Set, Object, Array, Number, String,
    /** @param {string} _name @param {PianoLookSpec} spec */
    S88TableLook: (_name, spec) => { pianoLook = spec; },
    S88TablePlayMap: { spot: (/** @type {object} */ _spec, /** @type {string} */ _what, /** @type {number} */ k) => [0, 74, getLook().keyAt(k)], touch: () => null },
    S88PianoLife: {
      /** @param {PianoLookSpec} _look @param {object} P @param {object} t */
      stand: (_look, P, t) => _look.body(P, t, { key: () => ({ off: false, hammer: true, damper: true, gone: 0, went: 0, bare: 0 }), rest() {} }),
      marks() {},
    },
    S88Tabletop: {
      /** @param {{ things?: { slot: number }[] } | null | undefined} s @param {number} slot */
      at: (s, slot) => s?.things?.find(x => x.slot === slot) || null,
      kind: () => ({ lays: ['bolt'], dials: [{ id: 'LID', name: 'Lid' }] }),
      value: () => 66.7,
      /** @param {number} v @param {number} lo @param {number} hi */
      clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
    },
    S88: { noteName: (/** @type {number} */ n) => 'N' + n },
    S88C: { when: () => false, exec() {} },
    S88Plain: {},
    S88L10n: { t: (/** @type {string} */ k) => k },
    S88PianoRoll: { make: () => ({ begin() {}, move() {}, end() {}, free() {}, sets: () => [] }) },
    setTimeout, clearTimeout,
    performance: { now: () => 0 },
  });
  ctx.window = ctx;
  vm.runInContext(read('ui/table/things/piano/look.js'), ctx, { filename: 'ui/table/things/piano/look.js' });
  vm.runInContext(read('ui/table/piano-hand.js'), ctx, { filename: 'ui/table/piano-hand.js' });
  const look = getLook();
  assert(typeof look.setVisibleKeys === 'function');

  // Verify piano-hand.follow() computes [minK - 2, maxK + 2] for keys visible inside a 390px phone viewport.
  /** @type {unknown[]} */
  const winCalls = [];
  /** @type {unknown[]} */
  const targetCalls = [];
  const stand = {
    look: () => look,
    /** @param {number} _slot @param {number[]} pt */
    spot: (_slot, pt) => pt,
    works: () => false,
  };
  const room = {
    state: { w: 390, h: 844, locked: false },
    // Place key 60 at x=195 px, scaled at 20 px/cm so ~11 keys fit inside [-40, 430].
    /** @param {number[]} pt */
    at: pt => [195 + ((pt[2] ?? 0) - look.keyAt(60)) * 20, 500, 1],
    /** @param {unknown} q */
    window: q => winCalls.push(q),
    /** @param {unknown} s */
    windowTarget: s => targetCalls.push(s),
    held() {},
  };
  /** @type {{ make(opts: object): { follow(): void; off(): void } }} */
  const tablePiano = Object(Reflect.get(ctx, 'S88TablePiano'));
  const hand = tablePiano.make({
    run() {}, says() {}, hush() {}, stand, room,
    table: () => ({ chosen: 0, things: [{ slot: 0, kind: 'piano', lies: [], set: { LID: 66.7 } }] }),
    choose() {}, press() {}, paint() {}, kept() {},
  });

  // Measure which keys/hammers/dampers pianoLook submits after follow().
  const renderSubmitted = () => {
    /** @type {(number | undefined)[]} */
    const keys = [];
    /** @type {(number | undefined)[]} */
    const hammers = [];
    /** @type {(number | undefined)[]} */
    const dampers = [];
    const P = {
      /** @param {string} name @param {unknown} _m @param {unknown} _c @param {{ z?: number; x?: number; size?: number[] } | undefined} o */
      part(name, _m, _c, o) {
        if (name === 'black' || /^w(\d+|Low|Top)$/.test(name)) keys.push(o?.z);
        if (name === 'head') hammers.push(o?.x);
        if (name === 'damper') dampers.push(o?.size?.[0]);
      },
      /** @param {unknown} _o @param {() => void} fn */
      in(_o, fn) { fn(); },
      cut() {},
    };
    look.draw(P, {
      slot: 0, px: 10, dt: 0.016, keep: {}, lies: [], told: [], more: () => 0,
      made: () => 'hammerFelt', at: () => 66.7, eye: [-150, 100, 0],
      detached: () => 0,
    });
    return { keys, hammers, dampers };
  };

  // Without culling: all 88 keys are submitted.
  const full = renderSubmitted();
  assert.equal(full.keys.length, 88);

  // With phone follow(): only visible keys + 2-key margin on each side are submitted.
  hand.follow();
  const culled = renderSubmitted();
  let minVis = Infinity, maxVis = -Infinity;
  for (let n = look.LOW; n < look.LOW + look.KEYS; ++n) {
    const x = room.at([0, 74, look.keyAt(n)])[0] ?? NaN;
    if (x >= -40 && x <= 430) { minVis = Math.min(minVis, n); maxVis = Math.max(maxVis, n); }
  }
  const wantCount = Math.min(look.LOW + look.KEYS - 1, maxVis + 2) - Math.max(look.LOW, minVis - 2) + 1;
  assert(wantCount < 40 && wantCount > 10, `sanity check expected count ${wantCount}`);
  assert.equal(culled.keys.length, wantCount, `expected ${wantCount} culled keys, got ${culled.keys.length}`);
  assert.equal(culled.hammers.length, wantCount);
  assert.equal(culled.dampers.length, wantCount);
  assert(targetCalls.includes(0));
  assert(winCalls.length > 0);

  // On desktop wide viewport: culling clears, all 88 keys submit again, and projection breaks early (does not project all 88 keys).
  room.state.w = 1440; room.state.h = 900;
  let projCalls = 0;
  const origAt = room.at;
  room.at = p => { projCalls++; return origAt(p); };
  hand.follow();
  assert.equal(renderSubmitted().keys.length, 88);
  assert(projCalls < 50, `desktop close follow() should break early instead of projecting all 88 keys (got ${projCalls})`);
  // On far views (not close to keys): skips the 88-key loop completely (only near() check).
  projCalls = 0;
  room.at = (/** @type {number[]} */ p) => { projCalls++; return [720 + (p[2] ?? 0) * 0.5, 450, 0.9]; };
  hand.follow();
  room.at = origAt;
  assert(projCalls <= 4, `far view follow() should skip 88-key projection loop (got ${projCalls})`);

  // Replacing a zoomed piano slot with a non-piano clears look.visibleKeys so the next piano isn't clipped.
  room.state.w = 390; room.state.h = 844;
  let currentKind = 'piano';
  const stand2 = { ...stand, look: (/** @type {string} */ k) => (k === 'piano' ? look : {}) };
  const hand2 = tablePiano.make({
    run() {}, says() {}, hush() {}, stand: stand2, room,
    table: () => ({ chosen: 0, things: [{ slot: 0, kind: currentKind, lies: [], set: { LID: 66.7 } }] }),
    choose() {}, press() {}, paint() {}, kept() {},
  });
  hand2.follow();
  assert(renderSubmitted().keys.length < 40, 'zoomed piano culls off-screen keys');
  currentKind = 'drums';
  hand2.follow();
  assert.equal(renderSubmitted().keys.length, 88, 'replacing zoomed piano slot clears visibleKeys so next piano renders all 88 keys');
  hand2.off();
  hand.off();
});

test('hud label cache trims idle TTL to 90 frames on phones (vs 360 on desktop) and clears on hidden', () => {
  const doc = makeEventTarget();
  /** @param {boolean} coarse */
  const makeCtx = coarse => {
    const c = vm.createContext({
      console, Math, Map, Set, Object, Array, Number, String,
      document: Object.assign(doc, {
        createElement: () => ({ width: 0, height: 0, getContext: () => ({ setTransform() {}, clearRect() {}, fillRect() {}, fillText() {}, measureText: (/** @type {string} */ s) => ({ width: s.length * 6 }) }) }),
      }),
      navigator: { deviceMemory: coarse ? 2 : 8 },
      /** @param {string} q */
      matchMedia: q => ({ matches: coarse && /pointer:\s*coarse/.test(q) }),
      devicePixelRatio: 2,
    });
    c.window = c;
    vm.runInContext(read('ui/room/hud/label.js'), c, { filename: 'ui/room/hud/label.js' });
    /** @type {{ cache(room: object): { ttl: number; badge(k: string, t: string, s: string, w: number, h: number): void; size(): number; sweep(): void; end(): void } }} */
    const lbl = Object(Reflect.get(c, 'S88HudLabel'));
    return lbl;
  };
  let drops = 0;
  const room = { picture: () => ({ tex: {}, again() {}, drop() { drops++; } }) };

  const phoneCache = makeCtx(true).cache(room);
  assert.equal(phoneCache.ttl, 90);
  phoneCache.badge('k1', 'Piano', '', 80, 40);
  assert.equal(phoneCache.size(), 1);
  for (let i = 0; i < 90; ++i) phoneCache.sweep();
  assert.equal(phoneCache.size(), 1, 'still alive at frame 90');
  for (let i = 0; i < 45; ++i) phoneCache.sweep();
  assert.equal(phoneCache.size(), 0, 'evicted after 90-frame idle TTL on phone');
  assert.equal(drops, 1);
  phoneCache.badge('k2', 'Snare', '', 80, 40);
  doc.hidden = true; doc.dispatch('visibilitychange');
  assert.equal(phoneCache.size(), 0, 'cleared on visibilitychange hidden');
  doc.hidden = false;
  phoneCache.end();

  const deskCache = makeCtx(false).cache(room);
  assert.equal(deskCache.ttl, 360);
  deskCache.badge('d1', 'Grand', '', 80, 40);
  for (let i = 0; i < 180; ++i) deskCache.sweep();
  assert.equal(deskCache.size(), 1, 'desktop keeps entries past 90/180 frames');
  for (let i = 0; i < 270; ++i) deskCache.sweep();
  assert.equal(deskCache.size(), 0, 'desktop evicts after 360-frame idle TTL');
  deskCache.end();
});

test('rehearsal caps phone WASM heap to 64 MB and closes idle context after inactivity', async () => {
  const doc = makeEventTarget();
  const ctx = vm.createContext({
    console, setTimeout, clearTimeout, Date, Promise, Error, Map, Set, JSON,
    document: doc,
  });
  ctx.window = ctx;
  vm.runInContext(read('ui/rehearsal.js'), ctx, { filename: 'ui/rehearsal.js' });
  /** @type {{ PHONE_MEMORY_MB: number; create(opts: object): { want(song: string): Promise<void>; hasIdleContext: boolean; dispose(): void } }} */
  const R = Object(Reflect.get(ctx, 'S88Rehearsal'));
  assert.equal(R.PHONE_MEMORY_MB, 64);

  /** @type {{ memory?: number }[]} */
  const stageArgs = [];
  let ctxClosed = 0;
  let stageClosed = 0;
  const fakeAc = { state: 'running', close() { this.state = 'closed'; ctxClosed++; } };
  const makeNode = () => {
    const port = {
      /** @type {((ev: { data: object }) => void) | null} */
      onmessage: null,
      /** @param {{ type: string; id?: number }} d */
      postMessage(d) {
        if (d.type === 'call') setTimeout(() => port.onmessage?.({ data: { type: 'result', id: d.id, json: 'true' } }), 0);
        if (d.type === 'dispose') {}
      },
      close() {},
    };
    return {
      port, context: fakeAc, disconnect() {},
      kick() { port.onmessage?.({ data: { type: 'ready' } }); },
    };
  };
  const reh = R.create({
    small: true,
    idleMs: 25,
    /** @param {{ memory?: number }} opts */
    async stage(opts) {
      stageArgs.push(opts);
      const node = makeNode();
      setTimeout(() => node.kick(), 0);
      return {
        node, context: fakeAc,
        close() { stageClosed++; },
        render: async () => {
          node.port.onmessage?.({ data: { type: 'heard', tracks: [0] } });
        },
      };
    },
  });
  const song = JSON.stringify({
    tracks: [{ patch: { ops: [{ type: 'OSC', wave: 'SAW', level: 80 }] }, patterns: [{ notes: [{ n: 60 }] }] }],
    buses: [],
  });
  await reh.want(song);
  assert.equal(stageArgs.length, 1);
  assert.equal(stageArgs[0]?.memory, 64, 'phone rehearsal passes 64 MB memory cap');
  assert.equal(reh.hasIdleContext, true);
  await new Promise(ok => setTimeout(ok, 60));
  assert.equal(reh.hasIdleContext, false, 'idle context released after inactivity');
  assert.equal(ctxClosed, 1);
  assert.equal(stageClosed, 1);
  reh.dispose();
});

test('camera-gl and tape-room release transient FBOs and shadow textures on hidden and teardown', () => {
  // camera-gl FBO release on visibilitychange hidden and end()
  const camDoc = makeEventTarget();
  const camGl = makeFakeGl();
  const camCtx = vm.createContext({
    console, Math, Map, Object, Error,
    document: camDoc,
    S88RoomCamera: {},
    S88RoomOptics: { depthOf: (/** @type {ReturnType<typeof makeFakeGl>} */ g) => [g.DEPTH_COMPONENT24, g.DEPTH_COMPONENT, g.UNSIGNED_INT, g.DEPTH_ATTACHMENT] },
  });
  camCtx.window = camCtx;
  vm.runInContext(read('ui/room/camera-gl.js'), camCtx, { filename: 'ui/room/camera-gl.js' });
  /** @type {{ gl(g: ReturnType<typeof makeFakeGl>): { take(room: object, x: object, opts: object, w: number, h: number, n: number): void; end(): void } }} */
  const roomCam = Object(Reflect.get(camCtx, 'S88RoomCamera'));
  const cam = roomCam.gl(camGl);
  const fakeRoom = { render: () => ({ near: 1, end: 1000, far: 100 }) };
  cam.take(fakeRoom, {}, { focus: 1, open: 0, light: 1 }, 64, 64, 1);
  assert.equal(camGl._created.framebuffers, 1);
  assert.equal(camGl._created.textures, 2);
  camDoc.hidden = true;
  camDoc.dispatch('visibilitychange');
  assert.equal(camGl._deleted.framebuffers, 1, 'camera-gl FBO deleted on hidden');
  assert.equal(camGl._deleted.textures, 2, 'camera-gl colour+depth textures deleted on hidden');
  camDoc.hidden = false;
  cam.take(fakeRoom, {}, { focus: 1, open: 0, light: 1 }, 64, 64, 1);
  cam.end();
  assert.equal(camGl._deleted.framebuffers, 2, 'camera-gl FBO deleted on teardown');
  assert.equal(camGl._deleted.textures, 4, 'camera-gl textures deleted on teardown');
  assert.equal(camDoc.count('visibilitychange'), 0, 'listener removed on teardown');

  // tape-room shadow FBO/texture release on visibilitychange hidden and teardown
  const env = loadTapeRoom({ coarse: true });
  const room = env.api.make(env.canvas);
  const fbBefore = env.gl._deleted.framebuffers;
  const texBefore = env.gl._deleted.textures;
  env.doc.hidden = true;
  env.doc.dispatch('visibilitychange');
  assert(env.gl._deleted.framebuffers > fbBefore, 'tape-room shadow FBO deleted on hidden');
  assert(env.gl._deleted.textures > texBefore, 'tape-room shadow texture deleted on hidden');
  room.end();
  assert.equal(env.doc.count('visibilitychange'), 0, 'tape-room listener removed on teardown');
});

test('cutawayBatch slices r.joint rows, renewed does not double-fire, camera-film loads without S88Footage, and hud.off calls labels.end', () => {
  // C1: cutawayBatch in tape-room.js must slice r.joint rows so cutawayBatch.set never clobbers main batch r.batch
  const tapeRoomSrc = read('ui/tape-room.js');
  assert.match(tapeRoomSrc, /cutawayBatch\.set\(only\.map\(r\s*=>\s*\(r\.fixed\s*\|\|\s*r\.joint\s*\?\s*r\.slice\(\)\s*:\s*r\)\)/,
    'cutawayBatch must slice r.joint rows before set()');
  // Exercise real tape-batch.js to verify slicing r.joint preserves main batch's r.batch pointer
  const gl = makeFakeGl();
  const bCtx = vm.createContext({ console, Math, Float32Array, Uint8Array, Uint16Array, Uint32Array, Map, Set, WeakMap, Object, Array, Number, String });
  bCtx.window = bCtx;
  vm.runInContext(read('ui/tape-batch.js'), bCtx, { filename: 'ui/tape-batch.js' });
  /** @type {{ make(g: unknown): { mesh(m: object): object; set(rows: unknown[], clear: (m: number) => boolean): void } }} */
  const Batch = Object(Reflect.get(bCtx, 'S88TapeBatch'));
  const mainB = Batch.make(gl), cutB = Batch.make(gl);
  const m = mainB.mesh({ v: new Float32Array(24), i: new Uint16Array([0, 1, 2]) });
  /** @type {unknown[] & { joint?: number; batch?: unknown }} */
  const jointRow = [m, new Float32Array(16), 20, [1, 1, 1], 1, null, { kind: 'piano', one: 0, id: 1 }];
  jointRow.joint = 1;
  mainB.set([jointRow], () => false);
  const mainTag = jointRow.batch;
  assert.ok(mainTag, 'main batch tags r.batch');
  cutB.set([jointRow.slice()], () => false);
  assert.equal(jointRow.batch, mainTag, 'slicing r.joint keeps main batch tag intact');

  // C5: tape-room renewed fires multiple subscribers once each and supports unsubscribe
  const env = loadTapeRoom({ coarse: false });
  /** @type {Map<string, Set<() => void>>} */
  const cEv = new Map();
  const canvas = {
    ...env.canvas,
    /** @param {string} k @param {() => void} fn */
    addEventListener(k, fn) { (cEv.get(k) || cEv.set(k, new Set()).get(k))?.add(fn); },
    /** @param {string} k @param {() => void} fn */
    removeEventListener(k, fn) { cEv.get(k)?.delete(fn); },
  };
  /** @type {{ renewed(fn: () => void): () => void; end(): void }} */
  const room = Object(env.api.make(canvas));
  let c1 = 0, c2 = 0;
  const off1 = room.renewed(() => { c1++; });
  const off2 = room.renewed(() => { c2++; });
  for (const fn of cEv.get('webglcontextrestored') || []) fn();
  assert.deepEqual([c1, c2], [1, 1], 'each renewed callback runs once on webglcontextrestored');
  off2();
  for (const fn of cEv.get('webglcontextrestored') || []) fn();
  assert.deepEqual([c1, c2], [2, 1], 'unsubscribed renewed callback does not fire again');
  off1();
  room.end();

  // C2: hud.js off() calls labels.end() and unsubscribes renewed (no manual prev?.() chaining)
  const hudSrc = read('ui/room/hud/hud.js');
  assert.match(hudSrc, /const offRenewed\s*=\s*room\?\.renewed\s*\?\s*room\.renewed\(/, 'hud stores renewed unsubscribe handle');
  assert.doesNotMatch(hudSrc, /const prev = room\.state\.renewed/, 'hud does not manually double-chain room.state.renewed');
  assert.match(hudSrc, /function off\(\)[\s\S]*offRenewed\?\.\(\);[\s\S]*labels\.end\(\);/, 'hud.off() unsubscribes renewed and calls labels.end()');

  // C4: camera-film.js loads cleanly without S88Footage
  const cfCtx = vm.createContext({
    console, setTimeout, clearTimeout, Math, Map, Set, Object, Array, Number, String,
    document: makeEventTarget(),
  });
  cfCtx.window = cfCtx;
  vm.runInContext(read('ui/room/camera.js'), cfCtx, { filename: 'ui/room/camera.js' });
  vm.runInContext(read('ui/room/camera-film.js'), cfCtx, { filename: 'ui/room/camera-film.js' });
  assert.equal(typeof Object(Reflect.get(cfCtx, 'S88RoomFilm')).film, 'function', 'camera-film loads without S88Footage');
});
