// Inline comp lanes in Arrange/Voice/Clips, pinch-to-zoom wiring on .wave-editor and .rec-lanes,
// Safari mic OverconstrainedError + audioSession fallback, and chunked audioImport / heard().
// node tests/audio-editor-comp-pinch.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { glass } from './gestures/glass.mjs';
import headless from './headless.js';

const H = headless.boot();
await H.ready;
const { S88: M, S88App: A, S88Doc: D, S88C: C, S88Clips: K, S88Ops: O, S88L10n: L10n } = window;

// ----------------------------------------------------------------------- helper: canvas stub
function makeCtx(log = []) {
  return new Proxy({
    fillRect: (...a) => log.push(['fillRect', ...a]),
    fillText: (...a) => log.push(['fillText', ...a]),
    clearRect: () => {},
    measureText: s => ({ width: String(s).length * 7 }),
  }, { get: (o, k) => (k in o ? o[k] : () => {}) });
}

// ----------------------------------------------------------------------- 1. Inline comp lanes + pinch-to-zoom
const audioLen = 96000;
const pcm = new Float32Array(audioLen).fill(0.2);
const media = await M.call('audioPut', 0, { rate: 48000, name: 'CompTake' }, Buffer.from(pcm.buffer).toString('base64'));
assert.ok(media > 0);
await M.refreshTakes();

const pinchHooks = [];
const pinchStub = {
  on(el, opts) {
    const rec = { el, opts, stopped: false };
    pinchHooks.push(rec);
    return () => { rec.stopped = true; };
  },
  keys: () => () => {},
  through: () => {},
  turned: () => 1,
  leaves: () => {},
  over: false,
};

const TK = {
  info: id => M.takes.find(t => t.id === id),
  PEAK: 64,
  picture: () => new Float32Array(Math.ceil((audioLen / 2) / 64) * 2).fill(0.2),
  read: async () => {},
  outlined: () => {},
  heard: async () => ({ hits: [1200, 12000], tempo: null }),
  inside: (_, hits) => hits,
  part: async () => pcm,
  ready: async () => {},
  sync() {},
  lost: () => [],
};

const dawPage = glass([
  'ui/kit/plain.js',
  'ui/kit/hold.js',
  'ui/kit/wave-view.js',
  'ui/daw-clips.js',
  'ui/daw-marks.js',
  'ui/daw-tracks.js',
  'ui/daw-voice.js',
  'ui/room-recording.js',
], {
  S88: M, S88App: A, S88Doc: D, S88C: C, S88Clips: K, S88Ops: O, S88Edits: window.S88Edits,
  S88Cells: window.S88Cells, S88L10n: L10n, S88Takes: TK, S88Pinch: pinchStub,
  S88Units: window.S88Units || { db: v => `${v} dB`, semitones: v => `${v} st`, ms: v => `${v} ms`, seconds: v => `${v} s`, percent: v => `${v}%`, number: v => String(v) },
  S88SynthIcons: { of: () => ({ id: 'audio', name: 'Audio' }) },
  S88DrumIcons: { of: () => 'drum' },
  S88Frames: { alone: x => x, sees: () => true },
  S88Piece: window.S88Piece || { metre: () => ({ bar: 16, beat: 4 }) },
  S88Controls: { control: o => dawPage.el('div', { 'data-k': o.k }) },
  S88DawHands: () => ({
    unit: () => 1, snapName: () => 'Bar', snaps: () => [], clips: () => [], withIt: () => '',
    among: () => false, hears: (_c, onclick) => ({ onclick }), pressPart: () => {}, wasDragged: () => false,
    follows: () => {}, kept: null, paste: () => {}, choose: () => {},
  }),
  S88Daw: { plug: () => {} },
  S88Rooms: { made: {}, need: async () => {} },
  devicePixelRatio: 1,
  matchMedia: () => ({ matches: false }),
});

const drawLog = [];
const proto = Object.getPrototypeOf(dawPage.root);
Object.assign(proto, {
  clientWidth: 960,
  clientHeight: 400,
  getContext: () => makeCtx(drawLog),
});

H.write(s => {
  s.bpm = 120;
  s.sections = [{ scene: s.scenes[0].id, bars: 4, repeat: 1 }];
  s.tracks = [M.newTrack(0, { mode: 4, name: 'Vox', clips: [{ media, at: 0, lock: 0, passes: [24000] }] })];
  s.scenes.forEach(x => { x.pats = [0]; });
});
C.front({ track: 0, clip: 0 });
assert.ok(C.exec('comp.make', { t: 0, k: 0, len: 4 }));
const comp = M.song.tracks[0].comps[0];
assert.ok(comp && comp.lanes.length >= 2);
C.front({ track: 0, clip: 0 });

const said = [];
const g = {
  U: { t: 0, k: 0, tab: 'notes', zoom: 1, from: 0, ppb: 120, lanes: new Set(), kits: new Set(), everyDrum: new Set(), comps: new Set(), mark: null, bus: null, shut: false },
  X: { top: () => [], under: () => [], own: () => [], laneKey: (t, p) => p < 0 ? t : `${t}.${p}`, menu: () => {}, laneMenu: () => {}, stretch: () => {}, played: () => new Map() },
  moves: { lanes: () => [] },
  nice: x => x,
  color: () => '#3566bf',
  tint: () => '#e8eef9',
  bars: () => 4,
  barWide: () => 120,
  zoomFor: () => 1,
  starts: () => [0],
  perBar: () => 16,
  secStart: () => 0,
  secBars: s => s.bars || 4,
  secName: () => 'Part 1',
  patAt: () => -1,
  trackSaid: () => 'Vox',
  fitted: s => s,
  where: () => 0,
  playing: () => false,
  goBar: () => {},
  holdName: () => {},
  sized: cv => makeCtx(drawLog),
  seat: () => {},
  panText: v => String(v),
  set: () => () => {},
  act: (id, args, merge) => C.exec(id, args, merge ? { merge } : {}),
  edit: (ops, label) => D.dispatch(ops, { label }),
  clipSpans: t => (M.song.tracks[t]?.clips || []).map((c, i) => ({ i, name: c.name || 'Clip ' + (i + 1), from: c.at / 16, to: (c.at + 16) / 16 })),
  say: x => said.push(x),
  paint: () => {},
};
g.marks = dawPage.win.S88DawMarks(g);
g.TR = dawPage.win.S88DawTracks(g);

// Comp clip badge in Arrange (daw-marks.js)
const clipNodes = g.marks.clips(0, 120, 60);
const compClipBtn = clipNodes.find(n => n.classList?.contains?.('comp-clip'));
const compToggleBtn = clipNodes.find(n => n.classList?.contains?.('comp-toggle'));
assert.ok(compClipBtn, 'comp clip carries .comp-clip class');
assert.ok(compToggleBtn, 'comp clip renders .comp-toggle header/toggle button');
assert.equal(compToggleBtn.getAttribute('aria-expanded'), 'false');
compToggleBtn.click();
assert.ok(g.TR.openComps.has(0), 'clicking .comp-toggle expands inline comp lanes');

// Inline comp lanes rendered beneath audio track in Arrange (daw-tracks.js)
const box = dawPage.el('div');
dawPage.root.append(box);
const arranged = g.TR.arrange(box);
assert.ok(arranged.length === 1);
const surf = arranged[0];
assert.ok(surf.querySelector(`[data-k="comp.${comp.id}.flatten"]`), 'inline comp header has Flatten');
assert.ok(surf.querySelector(`[data-k="comp.${comp.id}.remove"]`), 'inline comp header has Delete takes');
const laneSegs = surf.querySelectorAll('.comp-seg');
assert.equal(laneSegs.length, comp.lanes.length, 'each take lane renders inline');

// Per-lane audition lamp toggles comp.audition
const audBtn = surf.querySelector(`[data-k="comp.${comp.id}.lane.0.audition"]`);
assert.ok(audBtn);
audBtn.click();
assert.equal(M.song.tracks[0].clips.length, 1, 'auditioning lane 0 solos it');
assert.equal(M.song.tracks[0].clips[0].from, comp.lanes[0].from);

// Swipe range selection on inline lane 0 calls comp.choose(from, to)
const seg0 = surf.querySelector(`[data-k="comp.${comp.id}.lane.0"]`);
assert.ok(seg0);
seg0.getBoundingClientRect = () => ({ left: 0, top: 0, width: 120, height: 42, right: 120, bottom: 42 });
dawPage.hand('mouse').down(seg0, 30, 20).move(60, 20).move(90, 20).up();
const partsAfter = M.song.tracks[0].comps[0].parts;
assert.ok(partsAfter.some(p => p.lane === 0 && p.q > 0 && p.q < 4), 'swiping lane selects subrange via comp.choose: ' + JSON.stringify(partsAfter));

// Comp inspector in daw-voice.js recordings card
const card = dawPage.win.S88DawVoice.recordings(g, 0)[0];
assert.ok(card);
const cardBody = card.sections[0].body();
assert.ok(cardBody.querySelector('.rec-comp'), 'recordings card shows inline comp summary');
assert.ok(cardBody.querySelector('[data-k="rec.comp.flatten"]'), 'recordings card exposes Flatten');
assert.ok(cardBody.querySelector('[data-k="rec.comp.remove"]'), 'recordings card exposes Delete takes');

// Comp inspector in daw-clips.js editor (replaces hidden detail panel)
const detail = dawPage.el('div');
dawPage.root.append(detail);
await dawPage.win.S88DawClips.editor(detail, g, 0, true);
assert.ok(detail.querySelector('.comp-editor'), 'daw-clips editor renders inline comp summary for comp clips');
assert.ok(detail.querySelector(`[data-k="comp.${comp.id}.flatten"]`), 'comp editor exposes Flatten');

// Delete takes inline in Arrange removes the comp
const rmBtn = surf.querySelector(`[data-k="comp.${comp.id}.remove"]`);
rmBtn.click();
assert.equal(M.song.tracks[0].comps.length, 0, 'inline Delete takes removes comp');

// Pinch-to-zoom on .wave-editor canvas (daw-clips.js)
H.write(s => {
  s.tracks = [M.newTrack(0, { mode: 4, name: 'Vox', clips: [{ media, at: 0, lock: 0 }] })];
  s.scenes.forEach(x => { x.pats = [0]; });
});
A.U.audio = { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 };
pinchHooks.length = 0;
const edBody = dawPage.el('div');
dawPage.root.append(edBody);
await dawPage.win.S88DawClips.editor(edBody, g, 0, false);
await new Promise(setImmediate);
const waveCv = edBody.querySelector('.wave-editor canvas[role="application"]');
assert.ok(waveCv);
const wavePinch = pinchHooks.find(h => h.el === waveCv);
assert.ok(wavePinch, 'S88Pinch.on wired to .wave-editor canvas');
assert.equal(wavePinch.opts.can(2), true, 'can zoom in when span > 16');
assert.equal(wavePinch.opts.can(0.5), false, 'cannot zoom out past full clip');
waveCv.getBoundingClientRect = () => ({ left: 0, top: 0, width: 360, height: 160, right: 360, bottom: 160 });
wavePinch.opts.by(4, 180, 80, 180, 80);
assert.equal(wavePinch.opts.can(0.5), true, 'can zoom back out after zooming in');

// Pinch-to-zoom on .rec-lanes (room-recording.js) and detail stays visible on comp clip
H.write(s => {
  s.tracks = [M.newTrack(0, { mode: 4, name: 'Vox', clips: [{ media, at: 0, lock: 0, passes: [24000] }] })];
  s.scenes.forEach(x => { x.pats = [0]; });
});
assert.ok(C.exec('comp.make', { t: 0, k: 0, len: 4 }));
pinchHooks.length = 0;
const roomBody = dawPage.el('div');
dawPage.root.append(roomBody);
const recRoom = await dawPage.win.S88Rooms.made.recording(roomBody, g);
await new Promise(setImmediate);
const recLanes = roomBody.querySelector('.rec-lanes');
const recDetail = roomBody.querySelector('.rec-editor');
assert.ok(recLanes);
assert.equal(recDetail.hidden, false, 'detail panel remains visible for comp clips in recording room');
assert.ok(recDetail.querySelector('.comp-editor'), 'recording room detail shows inline comp editor');
const lanesPinch = pinchHooks.find(h => h.el === recLanes);
assert.ok(lanesPinch, 'S88Pinch.on wired to .rec-lanes');
assert.equal(lanesPinch.opts.can(2), true);
assert.equal(lanesPinch.opts.can(0.5), false);
recLanes.getBoundingClientRect = () => ({ left: 0, top: 0, width: 360, height: 100, right: 360, bottom: 100 });
lanesPinch.opts.by(2, 180, 50, 180, 50);
assert.equal(lanesPinch.opts.can(0.5), true, 'horizontal pinch zoom narrows take lane span');
recRoom.close();
assert.equal(lanesPinch.stopped, true, 'room.close() unsubscribes S88Pinch on .rec-lanes');

// ----------------------------------------------------------------------- 2. Safari mic hardening + chunked audioImport (ui/web-backend.js)
const micCalls = [];
const stoppedTracks = [];
const audioSession = { type: 'playback' };
let micMode = 'overconstrained';
const fakeStream = {
  getTracks: () => [{ stop: () => stoppedTracks.push(true) }],
  getAudioTracks: () => [{ getSettings: () => ({ latency: 0 }) }],
};
const putCalls = [];
const fakeTakes = {
  put: async (id, meta, frames, readPart) => {
    const chunks = [];
    for (let k = 0; k * 65536 < frames; ++k) {
      const ch = await readPart(k);
      assert.ok(ch.length <= 65536 * 2, 'chunk never exceeds 65,536 stereo frames');
      chunks.push(ch.length / 2);
    }
    putCalls.push({ id, meta, frames, total: chunks.reduce((a, b) => a + b, 0), chunks });
    return 77;
  },
};
const postCmds = [];
const fakePort = {
  onmessage: null,
  postMessage(msg) {
    postCmds.push(msg.cmd || msg.type);
    if (msg.type === 'call' && msg.cmd === 'audioImport') {
      queueMicrotask(() => fakePort.onmessage?.({ data: { type: 'result', id: msg.id, json: '-1' } }));
    } else if (msg.id != null) {
      queueMicrotask(() => fakePort.onmessage?.({ data: { type: 'result', id: msg.id, json: 'true' } }));
    }
  },
  close() {},
};
class FakeAudioContext {
  constructor() {
    this.sampleRate = 48000;
    this.state = 'running';
    this.destination = {};
    this.audioWorklet = { addModule: async () => {} };
  }
  addEventListener() {}
  createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
  async decodeAudioData() {
    const rate = 1000, length = 650 * rate; // 650 s (> 600 s old cap, > 4 * 65536 frames)
    const ch0 = new Float32Array(length);
    ch0[length - 1] = 0.75;
    return { sampleRate: rate, length, numberOfChannels: 1, getChannelData: () => ch0 };
  }
  resume() { return Promise.resolve(); }
  suspend() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}
class FakeWorkletNode {
  constructor() { this.port = fakePort; }
  connect() {}
  disconnect() {}
}
const wbCtx = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  performance: { now: () => Date.now() },
  Promise, Uint8Array, Float32Array, Int16Array, DataView, ArrayBuffer, Map, Set, WeakMap, WeakSet,
  Math, JSON, Object, Array, Number, String, Boolean, Error, CustomEvent: class { constructor(t) { this.type = t; } },
  atob: s => Buffer.from(s, 'base64').toString('binary'),
  btoa: s => Buffer.from(s, 'binary').toString('base64'),
  TextDecoder, URL, Blob, Response, TransformStream: undefined,
  fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0), body: null }),
  WebAssembly: { compile: async () => ({}), compileStreaming: undefined },
  AudioContext: FakeAudioContext,
  AudioWorkletNode: FakeWorkletNode,
  navigator: {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1',
    audioSession,
    mediaDevices: {
      async getUserMedia(c) {
        micCalls.push(c);
        if (micMode === 'overconstrained' && c.audio && typeof c.audio === 'object' && 'channelCount' in c.audio) {
          const e = new Error('Overconstrained');
          e.name = 'OverconstrainedError';
          throw e;
        }
        if (micMode === 'deny') {
          const e = new Error('Denied');
          e.name = 'NotAllowedError';
          throw e;
        }
        return fakeStream;
      },
    },
  },
  document: {
    hidden: false,
    visibilityState: 'visible',
    body: { dataset: { script: '1' } },
    addEventListener() {},
    createElement: () => ({ style: {}, click() {}, remove() {} }),
  },
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent() {},
  matchMedia: () => ({ matches: true }),
  S88: {
    takes: [],
    cardBytes: {},
    bytesText: n => n + ' B',
    bank: async () => ({ json: '{}', bytes: 0 }),
    sampleRate: () => 48000,
    onTakes() {},
  },
  S88SoundCarry: { changes: () => false, journal: () => ({ note() {}, again: () => [] }), atWork: () => false, fill: async () => {} },
  S88Boot: { begin() {}, set() {}, done() {}, fail() {}, line: () => null },
  S88Status: { bytes: 64, reader: () => ({}), ring: () => ({ beats: () => 0, playing() {}, read: () => false, T: [0, 0, 0, 0] }) },
  S88Takes: fakeTakes,
  S88Clips: { wavSource: () => null },
};
wbCtx.window = wbCtx;
wbCtx.globalThis = wbCtx;
vm.runInNewContext(readFileSync(new URL('../ui/web-backend.js', import.meta.url), 'utf8'), wbCtx, { filename: 'web-backend.js' });
// Simulate worklet ready as soon as plug() attaches onmessage.
const readyTick = setInterval(() => {
  if (fakePort.onmessage) { clearInterval(readyTick); fakePort.onmessage({ data: { type: 'ready' } }); }
}, 2);
await wbCtx.S88Web.ready();

// Safari OverconstrainedError fallback + audioSession play-and-record / playback
assert.equal(await wbCtx.S88Web.call('audioInput', true), true);
assert.equal(audioSession.type, 'play-and-record');
assert.equal(micCalls.length, 2, 'retried after OverconstrainedError');
assert.equal('channelCount' in micCalls[0].audio, true);
assert.equal('channelCount' in micCalls[1].audio, false);

assert.equal(await wbCtx.S88Web.call('audioInput', false), false);
assert.equal(audioSession.type, 'playback');
assert.equal(stoppedTracks.length, 1);

micMode = 'deny';
assert.equal(await wbCtx.S88Web.call('audioInput', true), false);
assert.equal(audioSession.type, 'playback', 'restores playback when getUserMedia fails');

// Chunked non-WAV audioImport without 600 s truncation or audioImportPcm
const importedId = await wbCtx.S88Web.call('audioImport', Buffer.from('NOT_A_WAV').toString('base64'), 'LongPodcast');
assert.equal(importedId, 77);
assert.equal(putCalls.length, 1);
assert.equal(putCalls[0].frames, 650000, 'full 650 s preserved without 600 s truncation');
assert.equal(putCalls[0].total, 650000, 'all chunks streamed through S88Takes.put');
assert.ok(!postCmds.includes('audioImportPcm'), 'never falls back to monolithic base64 audioImportPcm');

// ----------------------------------------------------------------------- 3. Incremental chunked heard() (ui/takes.js)
const PART = 65536, testRate = 4000, testFrames = 5 * PART; // 327,680 frames (> LONG = 4 * PART) = 81.92 s
const partsMap = new Map();
for (let k = 0; k * PART < testFrames; ++k) {
  const n = Math.min(PART, testFrames - k * PART), arr = new Float32Array(n * 2);
  // Crisp periodic kick/click every 0.5 s (120 BPM)
  for (let i = 0; i < n; ++i) {
    const f = k * PART + i;
    const posInBeat = f % (testRate / 2);
    const v = posInBeat < 40 ? 0.8 * Math.exp(-posInBeat / 12) * Math.sin(posInBeat * 0.4) : 0;
    arr[i * 2] = arr[i * 2 + 1] = v;
  }
  partsMap.set(k, arr);
}
const tkCtx = {
  console, setTimeout, clearTimeout, Promise, Map, Set, Array, Object, Math, Number, String, Error,
  Float32Array, Float64Array, Int16Array, Int32Array, Uint8Array,
  IDBKeyRange: { bound: (a, b) => [a, b] },
  Worker: class { constructor() { throw new Error('chunked heard() must not spawn Worker for long takes'); } },
  indexedDB: {
    open() {
      const req = {
        result: {
          transaction() {
            const tx = {
              objectStore: name => name === 'takes'
                ? { getAll: () => ({ result: [] }), add() {}, put() {}, delete() {} }
                : { get: ([, k]) => ({ result: partsMap.get(k) }), put() {}, delete() {} },
            };
            queueMicrotask(() => tx.oncomplete?.());
            return tx;
          },
        },
      };
      queueMicrotask(() => req.onsuccess?.());
      return req;
    },
  },
  S88L10n: { t: k => k },
  S88: {
    takes: [{ id: 501, name: 'LongBeat', rate: testRate, frames: testFrames, away: 1 }],
    call: async () => 502,
    refreshTakes: async () => {},
  },
  S88Web: {
    takePart: async (_id, k) => partsMap.get(k),
    takePut: async id => id,
  },
};
tkCtx.window = tkCtx;
tkCtx.globalThis = tkCtx;
vm.runInNewContext(readFileSync(new URL('../ui/takes.js', import.meta.url), 'utf8'), tkCtx, { filename: 'takes.js' });
await tkCtx.S88Takes.ready();

const analysis = await tkCtx.S88Takes.heard(501, 50);
assert.ok(analysis.hits.length >= 20, 'detected attacks across long take: ' + analysis.hits.length);
assert.ok(analysis.tempo && Math.abs(analysis.tempo.bpm - 120) < 2, 'detected ~120 BPM: ' + JSON.stringify(analysis.tempo));

// Also verify putDecoded releases channel data after last chunk
let calls = 0;
const decBuf = {
  length: 1000,
  sampleRate: 48000,
  numberOfChannels: 1,
  getChannelData: () => { ++calls; return new Float32Array(1000).fill(0.1); },
};
let gotTake = null;
tkCtx.S88Web.takePut = async (_id, meta, x) => { gotTake = { meta, len: x.length }; return 600; };
assert.equal(await tkCtx.S88Takes.putDecoded({ name: 'ShortDecoded' }, decBuf), 600);
assert.equal(calls, 1);
assert.equal(gotTake.len, 2000);

console.log('ok   audio-editor-comp-pinch');
