// STELLATE 88 in a browser: the backend that stands in for the plugin's. It runs the engine (WebAssembly, the same
// C++ as the plugin) in an AudioWorklet (worklet.js) and provides what its host provides inside an app:
//   window.S88Web.call(cmd, ...args) -> Promise   (an app: the native function "s88")
//   window.S88Web.addEventListener('s88status', fn)  fn(json text), about 30 times a second (an app: the "s88status" event)
// plus start() (the audio, after a click), context(), midi(status, d1, d2) and enableMidi() (Web MIDI keyboards).
// Engine commands go to the worklet; the platform's (songs and presets in IndexedDB, downloads for export, a file
// input for import, decoding audio files) are answered here, by the names an app answers them.
// Loaded after model.js and before bridge.js, only when there is no window.__S88_APP__.
(function () {
'use strict';
if (window.__S88_APP__) return;
const M = window.S88 = window.S88 || /** @type {any} */ ({}), log = window.S88Faults || console;
/** @type {Record<string, Set<(json: string) => void>>} */
const listeners = { s88status: new Set() };
/** @type {Map<number, { done: (v: any) => void, owner: AudioWorkletNode, what: string }>} */
const pending = new Map(); // (each answer the engine's JSON, as EngineCall's, and the node it was asked of)
let nextId = 1, midiOn = false, midiShut = false;
/** who the MIDI keyboards play (ui/midi-io.js) @type {any} */ let hands = null;
/** @type {AudioContext | null} */
let ctx = null;
/** @type {AudioWorkletNode | null} */
let node = null;
/** @type {Promise<void> | null} */
let booted = null;
/** @type {{ stream: MediaStream, src: MediaStreamAudioSourceNode } | null} */
let mic = null;
// MIDI out and clock in (section 60): Web MIDI's side (ui/midi-io.js), made with the worklet
/** @type {any} */
let midiIO = null;
// Engine taps transport: SharedArrayBuffer when cross-origin isolated, otherwise reusable transferable ArrayBuffers.
const TAP_BYTES = 8 * (24 + 2048 * 16); // TapBank::PACK_BYTES
const TAP_SAB_BYTES = 64 + TAP_BYTES * 2;
/** @type {ArrayBuffer[]} */
const tapTransfer = [];
const canTapSab = () => typeof SharedArrayBuffer !== 'undefined' && typeof Atomics !== 'undefined' && !!(/** @type {any} */ (globalThis).crossOriginIsolated);
/** @type {SharedArrayBuffer | null} */
let tapSab = null;
/** @type {Int32Array | null} */
let tapSabHdr = null;
/** @type {Uint8Array | null} */
let tapSabData = null;
/** @type {Uint8Array | null} */
let tapSabCopy = null;
let tapSabSeq = 0;
let tapPoolSent = false;
let tapActive = 0;
/** @type {ReturnType<typeof setInterval> | null} */
let tapPollTimer = null;
/** @type {Array<(bytes: Uint8Array, len: number) => void>} */
const tapByteListeners = [];

function emitTapBytes(/** @type {Uint8Array} */ bytes, /** @type {number} */ len) {
  for (const fn of tapByteListeners) fn(bytes, len);
}
function ensureTapTransport() {
  if (!node) return;
  if (canTapSab()) {
    if (!tapSab) {
      tapSab = new SharedArrayBuffer(TAP_SAB_BYTES);
      tapSabHdr = new Int32Array(tapSab, 0, 16);
      tapSabData = new Uint8Array(tapSab, 64);
      tapSabCopy = new Uint8Array(TAP_BYTES);
      tapSabSeq = 0;
      node.port.postMessage({ type: 'tapSab', sab: tapSab });
    }
  } else if (!tapPoolSent) {
    tapPoolSent = true;
    tapSabCopy = new Uint8Array(TAP_BYTES);
    const bufs = [new ArrayBuffer(TAP_BYTES), new ArrayBuffer(TAP_BYTES), new ArrayBuffer(TAP_BYTES)];
    node.port.postMessage({ type: 'tapPool', bufs }, bufs);
  }
}
/** What was read of a sound that is not heard yet waits for it, in buffers used again and again @type {{ at: number, len: number, bytes: Uint8Array }[]} */
const tapLater = [], tapSpare = /** @type {typeof tapLater} */ ([]);
function pollTapSab() {
  const now = performance.now();
  while (tapLater.length && tapLater[0].at <= now) { const q = /** @type {typeof tapLater[0]} */ (tapLater.shift()); emitTapBytes(q.bytes, q.len); tapSpare.push(q); }
  if (!tapSabHdr || !tapSabData || !tapSabCopy || tapActive <= 0) return;
  const seq = Atomics.load(tapSabHdr, 0);
  if (seq === tapSabSeq) return;
  const slot = seq & 1, slotBytes = tapSabCopy.byteLength;
  const len = Atomics.load(tapSabHdr, 1 + slot);
  // The producer cannot reuse the slot until this copy is acknowledged.
  const start = slot * slotBytes;
  for (let i = 0; i < len; ++i) tapSabCopy[i] = tapSabData[start + i];
  tapSabSeq = seq;
  Atomics.store(tapSabHdr, 4, seq);
  const late = (aheadOf(node)?.ready() || 0) * 128000 / (ctx?.sampleRate || 48000);
  if (late < 16 && !tapLater.length) return emitTapBytes(tapSabCopy, len);
  const q = tapSpare.pop() || { at: 0, len: 0, bytes: new Uint8Array(0) };
  if (q.bytes.length < len) q.bytes = new Uint8Array(len * 2);
  q.bytes.set(tapSabCopy.subarray(0, len)); q.len = len; q.at = now + late;
  tapLater.push(q);
}
function syncTapPoll() {
  if (tapActive > 0 && tapSabHdr && !tapPollTimer) {
    tapPollTimer = setInterval(pollTapSab, 16);
  } else if ((tapActive <= 0 || !tapSabHdr) && tapPollTimer) {
    clearInterval(tapPollTimer);
    tapPollTimer = null;
  }
}

const toBase64 = (/** @type {ArrayBufferView} */ buf) => { const u = new Uint8Array(/** @type {ArrayBufferLike} */ (buf.buffer || buf), buf.byteOffset || 0, buf.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, /** @type {number[]} */ (/** @type {unknown} */ (u.subarray(i, i + 0x8000)))); return btoa(s); }; // (apply reads the bytes as a list)
/** @returns {Uint8Array<ArrayBuffer>} */
const fromBase64 = (/** @type {string} */ b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; ++i) u[i] = s.charCodeAt(i); return u; };

// What the engine was told that a new one must be told again, and when it was last told anything (ui/sound-carry.js)
const Carry = window.S88SoundCarry, journal = Carry.journal();
let told = 0, toldAt = -Infinity;
/** to the engine that is heard @param {any} msg @param {Transferable[]} [transfer] */
function send(msg, transfer) {
  if (Carry.changes(msg)) { ++told; toldAt = performance.now(); }
  if (msg.type === 'midi' || HANDS.test(msg.cmd)) { handAt = performance.now(); keepReady(); }
  journal.note(msg);
  /** @type {AudioWorkletNode} */ (node).port.postMessage(msg, transfer || []);
}
/** one node asked, and its answer (its JSON, as EngineCall's)
 *  @type {(owner: AudioWorkletNode, msg: any, transfer?: Transferable[]) => Promise<any>} */
const ask = (owner, msg, transfer) => new Promise(done => {
  const id = nextId++; pending.set(id, { done, owner, what: String(msg.cmd || msg.type) });
  if (owner === node) send({ ...msg, id }, transfer); else owner.port.postMessage({ ...msg, id }, transfer || []);
});
/** the engine that is heard asked @param {Record<string, unknown>} msg @param {Transferable[]} [transfer] @returns {Promise<any>} */
function post(msg, transfer) {
  if (node === bare && msg.cmd === 'getSong') return Promise.resolve(null); // (a restart that failed may not take the page's song from it)
  const owner = /** @type {AudioWorkletNode} */ (node), result = ask(owner, msg, transfer);
  const cmd = String(msg.cmd), args = /** @type {any[]} */ (msg.args || []);
  if (/^(setSong|replaceSong)$/.test(cmd)) void rehearsal?.want(String(args[0]));
  else if (cmd === 'editSong' && (args[0] || []).some((/** @type {any} */ e) => e[0][2] !== 'patterns')) rehearseNew(); // (a song opened may come so, by its parts)
  else if (cmd === 'setValues' && SOUNDS.test(JSON.stringify(args[0].map((/** @type {any} */ e) => e[0])))) { clearTimeout(soon); soon = setTimeout(rehearseNew, 500); } // (a knob, once it rests)
  if (msg.type === 'takePut' || /^(setSong|replaceSong|setValues|editSong|audioPut)$/.test(cmd)) {
    releaseSingers();
    sungJobs(owner);
  }
  return result;
}
/** a take's part k from the engine, or from the page's storage if the engine does not have that part now @param {number} take @param {number} k */
const takePart = async (take, k) => {
  const part = await post({ type: 'takePart', take, k });
  if (part) return part;
  if (!M.takes?.some(t => t.id === take && t.away)) return null;
  return window.S88Web?.recordings?.localPart(take, k) ?? null;
};
const sungJobs = (/** @type {AudioWorkletNode} */ owner) => ask(owner, { type: 'call', cmd: 'sungJobs', args: [] }).then(jobs => {
  for (const job of jobs || []) void sungWork(job, owner);
});

// The rehearsal (ui/rehearsal.js): a song's sounds, and a sound changed since, played to nobody first
const SOUNDS = /"(patch|kit|sounds|inserts|fx)"/, PLAY_WAITS = 400; // (ms, the most a Play waits for the sounds to be struck)
const safari = /^((?!chrome|chromium|android|crios|fxios).)*safari/i.test(navigator.userAgent);
const phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches || (/** @type {any} */ (navigator).deviceMemory || 8) < 4;
const MEMORY = phone ? 128 : 256; // (MB, the most an engine may take for a large song: it begins with 64, src/stellate88/Heap.h)
const playing = () => !!(M.status && M.status.transport && M.status.transport.playing);
/** @type {any} */
let rehearsal = null, soon = /** @type {ReturnType<typeof setTimeout> | undefined} */ (undefined), plays = 0;
/** an engine of its own on an offline context @param {{ seconds: number, ms: number, strikes: [number, number][], memory?: number }} o */
async function stage({ seconds, ms, strikes, memory }) {
  const rate = /** @type {AudioContext} */ (ctx).sampleRate, ac = new OfflineAudioContext(2, rate * seconds, rate);
  await programs(ac);
  const n = new AudioWorkletNode(ac, 's88', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { program, memory: memory ?? MEMORY, rehearsal: { ms, strikes } } });
  n.connect(ac.destination);
  return {
    node: n,
    context: ac,
    close: () => { try { n.disconnect(); } catch { /* ignore */ } try { if (ac.state !== 'closed' && 'close' in ac && typeof ac.close === 'function') void ac.close(); } catch { /* ignore */ } },
    render: () => ac.startRendering(),
  };
}
const rehearseNew = () => { if (rehearsal && M.song && M.songForEngine && rehearsal.fresh(M.song).length) void rehearsal.want(M.songForEngine()); };

// Where the browser keeps too little sound ready the engine runs in a Worker, ahead of it (ui/sound-ahead.js): as far ahead as the
// Buffer setting says while a song only plays, and close by while a hand plays, something is recorded or a clock is followed.
const HANDS = /^(noteOn|noteOff|liveNoteOn|liveNoteOff|keyIn|pitchBend|fourthTouch|restOn)$/, HAND_RESTS = 10000; // (ms after the last note)
let handAt = -Infinity;
/** what the engine is, in the order it is loaded. (A changed file needs a new tag: tools/cache_tags.mjs) @type {[string, ...string[]]} */
const ENGINE = ['s88engine.js?v=1227', 'clockin.js?3', 'status.js?1', 'worklet.js?35'];
// Pass the same query to workers so their imports match the compiled module.
const engineTag = ENGINE[0].slice(ENGINE[0].indexOf('?'));
const engineWasm = 's88engine.wasm' + engineTag;
/** @type {WeakSet<BaseAudioContext>} */
const thin = new WeakSet(); // (the sounds opened whose worklet only copies)
const aheadOf = (/** @type {any} */ n) => (n ? n.ahead : null);
function keepReady() {
  const a = aheadOf(node); if (!a || !ctx || !buffer) return;
  const t = M.status?.transport, live = !t?.playing || t.rec || mic || midiIO?.config().src === 1 || performance.now() - handAt < HAND_RESTS;
  a.playing(playing());
  const was = a.late(); a.want(Math.ceil(buffer.ready(!!live) * ctx.sampleRate / 128));
  if (mic && a.late() !== was) roundTrip();
}
/** seconds from the engine to the ear, as far as the browser says: what is kept ready, and the way out */
const latency = () => { const c = /** @type {any} */ (ctx); return c ? (aheadOf(node)?.late() || 0) + (+c.baseLatency || 0) + (+c.outputLatency || 0) : 0; };
/** an engine to play on a sound that is open @param {AudioContext} ac @param {number} inputs @param {Int32Array | null} [over] @param {number} [most] MB
 *  @param {{ status?: SharedArrayBuffer, numbers?: boolean }} [how] how it tells what it does (ui/status.js; else as text) */
function engineOn(ac, inputs, over = null, most = MEMORY, how = {}) {
  const memory = Math.min(most, MEMORY);
  if (thin.has(ac)) return /** @type {AudioWorkletNode} */ (window.S88Ahead.node(ac, { files: ENGINE, program, memory, inputs, blocks: 8, status: how.status }));
  return new AudioWorkletNode(ac, 's88', { numberOfInputs: inputs, numberOfOutputs: 1, outputChannelCount: [2], ...(inputs ? { channelCount: 2, channelCountMode: 'explicit' } : {}), processorOptions: { program, memory, ...how, ...(over ? { over: over.buffer } : {}), turns: !!inputs } });
}

const B = window.S88Boot; // the start-up log (ui/model.js): what loads here, when, and what it found
let unplugged = false;
/** @type {any} */
let buffer = null; // (how much sound is kept ready: ui/sound-buffer.js)
/** what else sounds on the page's audio: engines of the labs' own, and sources @type {Set<unknown>} */
const guests = new Set();
/** the sound opened, with the buffer that is wanted, and its worklet's programs in it */
function openSound(/** @type {AudioContextLatencyCategory | number} */ hint = buffer ? buffer.hint : 'interactive') {
  const ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: hint });
  // (what the page itself plays on it, a sample tried or a tone: it is not closed under one)
  for (const make of /** @type {const} */ (['createBufferSource', 'createOscillator', 'createConstantSource'])) {
    if (!ac[make]) continue;
    const was = /** @type {() => any} */ (ac[make].bind(ac));
    /** @type {any} */ (ac)[make] = () => {
      const source = was(), start = source.start.bind(source);
      source.start = (/** @type {any[]} */ ...at) => { guests.add(source); source.addEventListener('ended', () => guests.delete(source)); start(...at); };
      return source;
    };
  }
  if (buffer && window.S88Ahead?.wanted(ac, hint, safari)) thin.add(ac);
  ac.addEventListener('statechange', () => {
    if (ac !== ctx) return;
    restartMeter();
    if (/** @type {string} */ (ac.state) === 'interrupted') { wanted = true; armWake(); }
    else if (ac.state === 'running') wanted = false;
  });
  return ac;
}
const programs = async (/** @type {BaseAudioContext} */ ac) => {
  if (thin.has(ac)) return ac.audioWorklet.addModule('sound-ahead.js?5');
  await ac.audioWorklet.addModule('faults.js').catch(() => {}); // (first: it tells what the rest let go of, and they work without it)
  for (const f of ENGINE) await ac.audioWorklet.addModule(f);
};
// The sound opened again with another buffer. A new engine is made beside the one that is heard and given all it holds; only then,
// and only if nothing has sounded or been asked for meanwhile, is it the one that is heard. If anything goes wrong the old one goes on.
const QUIET = 700, PREPARE = 20000, WAKES = 1500, ANSWERS = 2000; // (ms: nothing told for that long first; at most to prepare, to start, to answer)
function restartMeter() {
  node?.port.postMessage({ type: 'restart', hidden: document.hidden });
  window.S88Web?.glitches?.reset();
}
let statusAt = -Infinity, beats = -1, asleep = false; // (asleep: without shared memory the engine says that it rests)
// Whether a status was made after the engine's last answer about the song, or after another engine was put in place (ui/bridge.js, onStatus).
// By the engine's own count of its statuses, or, where the sound is made ahead, of the blocks that have been heard
let markOf = /** @type {any} */ (null), markAt = 0;
const statusOrder = {
  answered() { const a = aheadOf(node), ring = node && follows.get(node)?.ring; markOf = node; markAt = a ? a.heard() + a.ready() + 14 : ring ? ring.beats() + 2 : 0; },
  /** (by where the engine was when the page read it, not by where the engine is now: a page that is busy reads late) */
  fresh() {
    if (markOf !== node || !node) return true;
    const f = follows.get(node);
    if (f && f.seen() < markAt) return false;
    markOf = null; return true;
  },
  /** what there is by now is read, without waiting for a frame */
  look() { if (node) follows.get(node)?.look(); },
  runs: () => !!ctx && ctx.state === 'running',
};
/** the engine is there: it says so thirty times a second, also when it has nothing to say */
const lives = () => {
  const from = node && (aheadOf(node) || follows.get(node)?.ring), now = from ? from.beats() : -1;
  if (now !== beats) { beats = now; statusAt = performance.now(); }
  return asleep || performance.now() - statusAt < 300;
};
/** whether the engine could be taken away now, with nobody the wiser */
const atRest = () => !!ctx && ctx.state === 'running' && !mic && !place && !comparison && !reviving && !unplugged && !guests.size
  && lives() && performance.now() - toldAt > QUIET && !Carry.atWork(M.status);
const within = (/** @type {number} */ ms, /** @type {Promise<any>} */ p, why = 'It took too long') => {
  /** @type {any} */ let timer;
  return Promise.race([p, new Promise((_, no) => { timer = setTimeout(() => no(new Error(why)), ms); })]).finally(() => clearTimeout(timer));
};
/** @param {AudioContextLatencyCategory | number} hint @returns {Promise<boolean>} whether it was changed */
async function reopenSound(hint) {
  if (aheadOf(node)) { keepReady(); return true; } // (nothing to open again)
  const old = ctx, was = node, words = told;
  if (!old || !was || !program || !atRest()) return false;
  const still = () => { if (ctx !== old || node !== was || told !== words || !atRest()) throw new Error('It is wanted now'); };
  const ac = openSound(hint), woken = ac.resume(); // (at once, while a press that asked for it still counts)
  /** @type {AudioWorkletNode | null} */ let made = null;
  const prepare = async () => {
    await within(WAKES, woken, 'It did not start');
    await programs(ac); still();
    const sink = /** @type {any} */ (old).sinkId;
    if (sink && typeof (/** @type {any} */ (ac).setSinkId) === 'function') await /** @type {any} */ (ac).setSinkId(sink);
    const next = plug(ac); made = next.node;
    await next.ready;
    const to = (/** @type {any} */ m, /** @type {Transferable[]} */ t = []) => Promise.race([ask(next.node, m, t), next.failed]);
    await Carry.fill(to, { roms, cards: ownCards(), from: (/** @type {any} */ m) => ask(was, m), still });
    for (const m of journal.again(M.status)) { still(); await to(m); }
    still();
  };
  try { await within(PREPARE, prepare()); still(); } catch (e) {
    if (made) drop(made);
    ac.close().catch(() => {}); return false;
  }
  ctx = ac; node = made;
  renewed();
  try { was.disconnect(); } catch (e) { /* not connected */ }
  // (questions the old one was asked are answered before it goes)
  const asked = [...pending.values()].filter(p => p.owner === was);
  const answered = new Promise(ok => { const look = setInterval(() => { if (![...pending.values()].some(p => asked.includes(p))) { clearInterval(look); ok(null); } }, 20); setTimeout(() => { clearInterval(look); ok(null); }, ANSWERS); });
  void answered.then(() => { drop(was); old.close().catch(() => {}); });
  void sungJobs(/** @type {AudioWorkletNode} */ (/** @type {unknown} */ (made)));
  return true;
}
// The page is going for good. Safari keeps a gone page's worklet, and with it an engine of 100 MB and more at every reload, unless the
// engine is let go first. A message would come too late (it goes by way of this thread), so a flag in shared memory says it, and the
// page waits for the answer: 16 blocks, about 45 ms, and never longer than PARTING.
const PARTING = 150; // (ms)
const flags = /** @type {WeakMap<AudioWorkletNode, Int32Array>} */ (new WeakMap());
function farewell() {
  if (aheadOf(node)) return void node?.port.close(); // (its worker goes, and all that it had)
  const over = safari && node && flags.get(node);
  if (!over || !ctx) return;
  Atomics.store(over, 0, 1);
  Atomics.notify(over, 0); // (asleep, or silent, its thread is woken by this: ui/worklet.js, awaitEnd)
  if ((ctx.state !== 'running' || unplugged) && !('waitAsync' in Atomics)) return;
  const from = performance.now();
  while (!Atomics.load(over, 1) && performance.now() - from < PARTING);
  drop(/** @type {AudioWorkletNode} */ (node));
}
/** a node done with: its questions answered with null, so nothing waits on them for ever @param {AudioWorkletNode} n */
function drop(n) {
  follows.delete(n);
  n.onprocessorerror = n.port.onmessage = null;
  try { n.disconnect(); } catch (e) { /* not connected */ }
  n.port.postMessage({ type: 'dispose' });
  n.port.close(); // (what was said is still heard)
  for (const [id, p] of pending) if (p.owner === n) { pending.delete(id); p.done(null); }
}
/** another engine is heard: the taps begin again, asked for by whoever watches (ui/bridge.js) */
function renewed() {
  beats = -1; asleep = false; statusOrder.answered(); follows.get(/** @type {AudioWorkletNode} */ (node))?.wake();
  tapLater.length = 0;
  tapSab = null; tapSabHdr = null; tapSabData = null; tapSabCopy = null; tapSabSeq = 0; tapPoolSent = false; tapActive = 0; syncTapPoll();
  hands?.forget();
  for (const fn of listeners.s88renewed || []) fn('');
}
/** the cards of samples put in since the start (THE GM CARD) */
const ownCards = () => Object.entries(M.cardBytes || {}).filter(([, c]) => c && c.json).map(([name, c]) => ({ name, json: c.json, blob: c.blob }));
/** the engine's own files have come */
let came = () => {}; const here = /** @type {Promise<void>} */ (new Promise(ok => { came = ok; }));
async function boot() {
  B.begin('audio', 'AUDIO OUT');
  let store = null; try { store = window.localStorage; } catch (e) { /* not allowed here */ }
  buffer = window.S88SoundBuffer && !document.body?.dataset?.script ? window.S88SoundBuffer.create({ store, reopen: reopenSound, changed: () => { const M = /** @type {any} */ (window).S88; if (M && M.onSoundBuffer) M.onSoundBuffer(); } }) : null;
  const ac = ctx = openSound(); // (ac: the same, while it starts)
  // (not on a phone: it is a second engine, 270 MB in Safari, and a page past what a phone allows is closed. docs/SOUND-BUFFER.md)
  // (nor in Safari on a Mac: it keeps such an engine for as long as the page is open, hundreds of MB for each new sound)
  if (window.S88Rehearsal && typeof OfflineAudioContext !== 'undefined' && !phone && !safari && !document.body?.dataset?.script)
    rehearsal = window.S88Rehearsal.create({ stage, small: phone, may: () => !!program, told: (/** @type {any} */ x) => { /** @type {any} */ (M).rehearsed = x; } });
  // iPhone and iPad (Safari 17+): play through the ring/silent switch, as a music app does (the default 'auto' is
  // muted by it, as a web page's beeps are)
  try { const nav = /** @type {Navigator & { audioSession?: { type: string } }} */ (navigator); if (nav.audioSession) nav.audioSession.type = 'playback'; } catch (e) { /* older Safari */ }
  // A browser starts audio only after a click, a tap or a key (and some run the worklet only then): the first one
  // anywhere starts it. iOS counts a finger's lifting (pointerup, touchend) as the gesture, not its press, so both
  // are listened for, and the listeners stay until the sound is running.
  armWake();
  // the page hidden (another app, the home screen, the phone locked) and back: on a phone or a tablet the sound is
  // suspended while hidden (iOS would cut it off mid-buffer anyway) and resumed on return; a call or an alarm
  // (iOS's 'interrupted' state) likewise. If iOS wants a fresh tap before it plays again, the next tap does it.
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const away = () => { if (!touch || !ctx || ctx.state !== 'running') return; wanted = true; ctx.suspend().catch(() => {}); };
  const back = () => { if (!ctx || !wanted || document.visibilityState === 'hidden') return;
    if (ctx.state === 'running') return void attend();
    armWake(); // (at once: iOS may leave the answer to resume() open for ever, and then only a tap will do)
    ctx.resume().then(() => { if (ctx && ctx.state === 'running') { wanted = false; disarm(); attend(); } }, () => {}); };
  document.addEventListener('visibilitychange', () => {
    restartMeter();
    document.visibilityState === 'hidden' ? away() : back();
  });
  // The page going away (a reload, another address, the tab closed), on every machine: silent at once. (Paul: "when
  // I reload the page it loads and then plays a second of audio ... from the song that was playing before": Safari
  // ran the old page's worklet on while the new one loaded.) The engine is taken off the speakers there and then and
  // its clock stopped; a page Safari keeps to come back to (the back button) is put back as it was.
  window.addEventListener('pagehide', e => {
    if (!ctx) return;
    if (!e.persisted) farewell();
    if (node && !unplugged) { try { node.disconnect(); unplugged = true; } catch (err) { /* not connected */ } }
    if (ctx.state === 'running') { wanted = true; ctx.suspend().catch(() => {}); }
    if (!e.persisted) ctx.close().catch(() => {});
  });
  window.addEventListener('pageshow', e => {
    if (e.persisted && unplugged && node && ctx && ctx.state !== 'closed') { node.connect(speakers(ctx)); unplugged = false; }
    back();
  });
  window.addEventListener('focus', back);
  B.begin('engine', 'ENGINE');
  const studio=!!document.body?.dataset?.script; // (the page that runs song scripts)
  if (!studio) M.bank('tables').catch(() => {}); // (on its way early)
  const L = window.S88Loading?.after, W = 's88engine.wasm'; // (how much of it has come: ui/kit/loading.js. The song is seen before it is here)
  if (!studio) L?.need(W, 3300);
  const loaded = programs(ctx);
  if (phone && !studio) await window.S88Loading?.scripts; // (on a narrow line the page's own scripts come first, and the song is seen sooner)
  let size = 0; // (compiled while it comes, where the browser can)
  [program] = await Promise.all([fetch(engineWasm, { cache: 'no-store' }).then(async r => {
    if (!r.ok) throw new Error(W + ': ' + r.status);
    if (r.body && WebAssembly.compileStreaming && typeof TransformStream === 'function')
      return WebAssembly.compileStreaming(new Response(r.body.pipeThrough(new TransformStream({ transform(b, c) { L?.at(W, size += b.length); c.enqueue(b); } })), { headers: { 'Content-Type': 'application/wasm' } }));
    const wasm = await r.arrayBuffer(); size = wasm.byteLength; return WebAssembly.compile(wasm);
  }), loaded]);
  came();
  B.set('engine', { detail: 'WASM ' + M.bytesText(size), bytes: size });
  const first = plug(ctx), ready = first.ready; node = first.node;
  const IO = /** @type {any} */ (window).S88MidiIO;
  if (IO) hands = IO.handOver(
    (/** @type {number} */ status, /** @type {number} */ d1, /** @type {number} */ d2) => { if (node) send({ type: 'midi', status, d1, d2 }); },
    // (in the same line as the keys: the engine knows who plays before it has the key)
    (/** @type {number} */ selected, /** @type {boolean} */ byChannel) => send({ type: 'call', cmd: 'settings', args: [{ selected, byChannel: byChannel ? 1 : 0 }] }));
  if (IO) midiIO = IO.create({ // (to the node there is now: a revived one too)
    post: send, call: (/** @type {string} */ c, /** @type {unknown[]} */ ...a) => call(c, ...a),
    midi: (/** @type {number} */ st, /** @type {number} */ d1, /** @type {number} */ d2) => { if (midiShut) return; const M = /** @type {any} */ (window).S88; if (M?.onMidiIn?.(st, d1, d2)) return; send({ type: 'midi', status: st, d1, d2 }); hands?.heard(st, d1, d2); }, // (M.onMidiIn: a knob that follows a controller, ui/midi-knobs.js)
    now: () => performance.now(),
    sysex: (/** @type {Uint8Array} */ b) => { const M = /** @type {any} */ (window).S88; if (M && M.onMidiSysex) M.onMidiSysex(b); }, // (spec 70: a voice or a bank in)
    // a time on performance.now()'s clock as the audio's frame, and back: when a frame is heard (the output's own
    // timestamp where the browser gives one, else now plus the latency it reports)
    frameOf: (/** @type {number} */ ms) => { const ac0 = /** @type {AudioContext} */ (ctx); return Math.round((ac0.currentTime + (ms - performance.now()) / 1000) * ac0.sampleRate); },
    msOf: (/** @type {number} */ f) => { const ac0 = /** @type {AudioContext} */ (ctx);
      const ts = typeof ac0.getOutputTimestamp === 'function' ? ac0.getOutputTimestamp() : null;
      if (ts && ts.performanceTime && ts.contextTime != null) return ts.performanceTime + (f / ac0.sampleRate - ts.contextTime) * 1000;
      return performance.now() + (f / ac0.sampleRate - ac0.currentTime + (ac0.outputLatency || 0) + (ac0.baseLatency || 0)) * 1000;
    },
  });
  const said = () => B.done('audio', ac.sampleRate + ' HZ' + (ac.state === 'running' ? '' : ', WAITING FOR A TAP'), { rate: ac.sampleRate, waiting: ac.state !== 'running' });
  said(); if (ctx.state !== 'running') ctx.addEventListener('statechange', () => { if (ac.state === 'running') B.set('audio', { detail: ac.sampleRate + ' HZ', waiting: false }); });
  await ready; // (the worklet compiled and instantiated the WebAssembly)
  B.done('engine', 'WASM ' + M.bytesText(size) + ', RUNNING'); L?.done(W);
  if (studio) return;
  // The ROMs (38 MB of samples and wave cubes) stream in behind: the machine starts on the engine alone, with the song
  // that the page has by then (firstSong, or the one that was kept), and the song is sent again once they are in, so sounds made from them are heard from then on.
  banked = loadBanks().then(() => { if (typeof M.resendSong === 'function') { M.resendSong(); if (M.flush) M.flush(); } });
  banked.catch(e => { const tbl = B.line('tables'), id = tbl && tbl.state === 'busy' ? 'tables' : 'samples';
    B.fail(id, 'The sound banks could not be read: ' + String(e && e.message || e), 'Sounds made from samples and wave cubes will be silent. Reload to try again.'); });
}
/** the ROMs in the engine (after boot: they stream in behind it) @type {Promise<void> | null} */
let banked = null;

// The engine is given the banks' lists, and says what the song reads of the files (src/stellate88/Pieces.h). The page reads each
// piece when an engine wants it, and keeps none of them (M.bank)
async function loadBanks() {
  const B=window.S88Boot; let bad = null;
  for (const [type, id, name] of /** @type {const} */ ([['library', 'samples', 'SAMPLE ROM'], ['tables', 'tables', 'Wave cube bank']])) {
    B.begin(id, name);
    try {
      const file = await M.bank(id), r = await post({ type, json: file.json, bytes: file.bytes });
      if (r && typeof r === 'object' && r.error) throw r.told && window.S88Faults ? window.S88Faults.told(new Error(r.error)) : new Error(r.error);
      roms[type === 'library' ? 'lib' : 'tables'] = file;
      B.done(id);
    } catch (e) { bad = bad || e; if (id === 'tables') throw bad; } // (without the one the other is still of use)
  }
  if (bad) throw bad;
}

/** Share a singer’s file with offline renders while the song still uses it.
 *  @type {Map<string, Promise<Blob>>} */
const nets = new Map();
const singerFiles = (/** @type {RawSong} */ song = M.song) => new Set((song?.tracks || [])
  .filter(tr => !tr.freeze).flatMap(M.trackSingers).map(M.singerFile));
// Mirror StudioPieces::eachPatch, including the graphs inside drum zones.
// The export may be the first engine to see this song.
function cardFilesFor(/** @type {RawSong} */ song = M.song) {
  const files = singerFiles(song);
  const vox = 'cards/vox-ml.bin';
  /** @param {unknown} inst @param {boolean} ml */
  function graph(inst, ml) {
    /** @type {unknown} */
    let raw = inst;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch { return; }
    }
    if (!raw || typeof raw !== 'object') return;
    if ('zones' in raw && Array.isArray(raw.zones)) {
      for (const z of raw.zones) graph(z && typeof z === 'object' && 'inst' in z ? z.inst : z, ml);
    }
    if ('parts' in raw && Array.isArray(raw.parts)) {
      for (const part of raw.parts) if (part && typeof part === 'object' && part.kind === 'ddsp') {
        const { coreA = 0, program = 0, coreB = 0, morphTarget = 56 } = part.set || {};
        // Match Studio::lookUp and DdspExciter::learned for both slots.
        for (const [core, prog] of [[coreA, program], [coreB, morphTarget]]) {
          const c = Math.sign(core) * Math.round(Math.abs(core)), p = Math.round(prog);
          if (ml && c === 7) files.add(vox);
          if (c === 0 && (p < 128 || p > 191)) files.add('cards/neural9-morph.bin');
        }
      }
    }
  }
  /** @param {{ ops?: ReadonlyArray<{ engine?: number; seng?: readonly number[]; type?: string; inst?: unknown }> } | null | undefined} patch */
  function scan(patch) {
    for (const op of patch?.ops || []) {
      const ml = op?.engine === 4 || Boolean(op?.seng?.includes(4));
      if (op?.type === 'BUILT') graph(op.inst, ml);
      if (op?.type === 'VOICE' && ml) files.add(vox);
    }
  }
  for (const track of song?.tracks || []) {
    if (track.freeze) continue;
    for (const sound of [track, ...(track.sounds || [])]) {
      scan(sound.patch);
      for (const pad of sound.kit || []) scan(pad);
      for (const layer of sound.layers || []) scan(layer.patch);
    }
  }
  return files;
}
function releaseSingers() {
  if (!nets.size) return;
  const keep = singerFiles();
  for (const f of nets.keys()) if (f.startsWith('cards/singer-') && !keep.has(f)) nets.delete(f);
}
/** what the page says of a SINGER's card: offer a retry if the download failed (ui/daw-lyrics.js)
 *  @param {string} file @param {'loading' | 'in' | 'missing'} state */
function singerCard(file, state, why = '') {
  const who = M.SINGERS.findIndex((_, id) => M.singerFile(id) === file); if (who < 0) return;
  M.singerCards[who] = { state, why }; if (M.onSingerCard) M.onSingerCard(state);
}
/** @param {string} file */
function net(file) {
  let p = nets.get(file); if (p) return p;
  p = fetch(file, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(file + ': ' + r.status); return (window.S88Loading?.after.count(file, r) || r).blob(); });
  nets.set(file, p);
  p.catch(e => { if (nets.get(file) !== p) return; nets.delete(file); log.warn('card '+file, e); });
  return p;
}
/** Try a singer again @param {number} [who] */
async function loadSinger(who = 0) {
  const file = M.singerFile(who);
  try {
    singerCard(file,'loading');
    const b = await net(file);
    const result = await post({ type: 'card', name: file.slice(6,-4), json:'{}', bytes:b.size });
    if (!result || result.error || result.in === false) throw new Error(result?.error || file);
    singerCard(file,'in');
    return true;
  } catch (e) { singerCard(file,'missing',String(e)); return false; }
}
/** the cards' files that an engine here has been given the list of @type {Map<string, Blob>} */
const cardFiles = new Map();
/** @type {WeakSet<Promise<Blob>>} */
const lateHooked = new WeakSet();
/** @param {string} file */
function cardName(file) {
  if (file === 'cards/vox-ml.bin') return 'VOX ML';
  if (file === 'cards/neural9-morph.bin') return 'Neural 9 Morph';
  const stem = file.replace(/^cards\/|\.bin$/g, '');
  if (stem.startsWith('singer-')) {
    const label = stem.slice(7);
    return label[0].toUpperCase() + label.slice(1);
  }
  return stem;
}
/** @param {string} why */
function cardReason(why) {
  const s = String(why || '').replace(/^(Type|Range)?Error:\s*/i, '').replace(/^cards\/[^:]+:\s*/i, '').trim();
  if (/timed?\s*out/i.test(s)) return 'timed out';
  if (/failed to fetch|network|offline|load failed/i.test(s)) return 'offline';
  if (s === '404' || /\b404\b/.test(s)) return 'not found';
  return s || 'unavailable';
}
/** When a slow download finishes after the playback wait, ask the engine to take it live.
 *  @param {string} file @param {Promise<Blob>} loading @param {MessagePort | undefined} targetPort */
function watchLateCard(file, loading, targetPort) {
  if (!targetPort || lateHooked.has(loading)) return;
  lateHooked.add(loading);
  loading.then(blob => {
    if (nets.get(file) !== loading) return;
    if (typeof post === 'function' && node && targetPort === node.port)
      void post({ type: 'card', name: file.slice(6, -4), json: '{}', bytes: blob.size });
    else if (!node || targetPort === node.port)
      targetPort.postMessage({ type: 'card', id: 0, name: file.slice(6, -4), json: '{}', bytes: blob.size });
  }, () => {});
}
/** Audio time can be stopped (notably before an offline render). Bound the
 * page wait too, including reading the response body. @param {string} file @param {number} wait @param {MessagePort} [targetPort] */
async function cardBytes(file, wait, targetPort) {
  const loading = net(file);
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  let timedOut = false;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => { timedOut = true; reject(new Error('Timed out')); }, wait);
    });
    return await Promise.race([loading.then(b => b.arrayBuffer()), timeout]);
  } catch (e) {
    if (timedOut) watchLateCard(file, loading, targetPort);
    else if (nets.get(file) === loading) nets.delete(file);
    throw e;
  } finally { clearTimeout(timer); }
}
/** @type {Map<string, { name: string, reason: string }>} */
const failedCards = new Map();
let failedAt = 0;
/** @param {{file:string, why:string}} status */
function cardStatus({file, why}) {
  singerCard(file, why ? 'missing' : 'in', why);
  if (!why) { failedCards.delete(file); return; }
  const pending = nets.get(file);
  if (pending) watchLateCard(file, pending, node?.port);
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - failedAt > 1500) failedCards.clear();
  failedAt = now;
  const name = cardName(file), reason = cardReason(why);
  failedCards.set(file, { name, reason });
  const names = [...failedCards.values()].map(x => x.name).join(', ');
  window.S88Host?.say(window.S88L10n.t('voice-card-failed', {file: names, why: reason}));
}
/** a piece of a file, as an engine asked for it @param {string} file @param {number} at @param {number} bytes @param {number} [wait] @param {MessagePort} [targetPort] */
async function piece(file, at, bytes, wait = 2000, targetPort) {
  if (file.startsWith('take/')) { // (a part of a long recording, as ui/takes.js keeps it: a part is 65536 frames)
    const storage = window.S88Web?.recordings;
    if (!storage) throw Error('Recording storage unavailable');
    const x = await storage.stored(+file.slice(5), at);
    return x.byteLength === x.buffer.byteLength ? x.buffer : x.slice().buffer;
  }
  if (file.startsWith('cards/')) return cardBytes(file, wait, targetPort);
  const card = cardFiles.get(file); if (card) return card.slice(at, at + bytes).arrayBuffer();
  return (await M.bank(/** @type {'samples' | 'tables'} */ (file))).read(at, bytes);
}
/** what an engine lacks, sent to it (null: it cannot be had) @param {MessagePort} port @param {[number, string, number, number][]} list */
async function give(port, list) {
  // (the banks' at once; a net when it has come over the network, and a recording's part when it is read)
  const alone = list.filter(x => /^(cards|take)\//.test(x[1])), rest = list.filter(x => !alone.includes(x));
  // (the page says how much of it has come, if it takes long: ui/kit/loading.js)
  const L = port === node?.port ? window.S88Loading?.after : null, named = (/** @type {typeof list[number]} */ [id, file]) => /^cards\//.test(file) ? file : 'piece ' + id;
  for (const x of list) L?.need(named(x), x[3] / 1024, x[3]);
  const send = async (/** @type {typeof list} */ l, wait = 2000) => {
    if (!l.length) return;
    if (port === node?.port) for (const [,file] of l) singerCard(file,'loading');
    const got = await Promise.all(l.map(async x => {
      const [id, ...what] = x;
      try { return /** @type {const} */ ([id, await piece(...what, wait, port)]); }
      catch (e) { return /** @type {const} */ ([id, null, String(e)]); }
      finally { L?.done(named(x)); }
    }));
    port.postMessage({ type: 'pieces', list: got }, /** @type {ArrayBuffer[]} */ (got.map(x => x[1]).filter(Boolean)));
  };
  // Stream recordings in parallel. Bound the extra buffers for phone cards.
  const cards = alone.filter(x => phone && x[1].startsWith('cards/'));
  const groups = alone.filter(x => !cards.includes(x)).map(x => [x]);
  // Share the deadline on phones. A stalled first download must leave
  // time for the other players, without buffering every card at once.
  const serial = async () => {
    const until = performance.now() + 2000;
    for (const [i, card] of cards.entries())
      await send([card], Math.max(0, until - performance.now()) / (cards.length - i));
  };
  await Promise.all([send(rest),serial(),...groups.map(g => send(g))]);
  if (node && port === node.port && list.some(x => x[1].startsWith('take/')) && /"sung":/.test(JSON.stringify(M.song?.tracks.map((/** @type {any} */ t) => t.clips)))) void sungJobs(node); // (a sung clip waited for all of its take)
}

// LISTEN ON (docs/CONSOLES.md): a radio, a car, a club between the engine and the speakers, from ui/presets/speakers.json:
// filters, and one channel where that place has one. Only what is heard here: an export comes from the engine
/** @type {AudioNode | null} */
let place = null;
// Insert a temporary comparison bus before Listen on. The engine output
// and all taps remain untouched, including the one used for recording.
const destination = (/** @type {AudioContext} */ ac) => place || ac.destination;
let comparison = /** @type {{mine:GainNode, output:GainNode, reset:()=>void} | null} */ (null);
const speakers = (/** @type {AudioContext} */ ac) => comparison?.mine || destination(ac);
function compare(/** @type {()=>void} */ reset) {
  const ac = ctx;
  if (!node || !ac || comparison) return null;
  const mine = ac.createGain(), reference = ac.createGain(), output = ac.createGain();
  reference.gain.value = 0;
  node.disconnect(destination(ac));
  node.connect(mine).connect(output).connect(destination(ac));
  reference.connect(output);
  comparison = { mine, output, reset };
  return { mine, reference, output, release() {
    if (comparison?.mine !== mine) return;
    comparison = null;
    output.disconnect();
    if (!node || unplugged) return;
    node.disconnect(mine);
    node.connect(destination(ac));
  } };
}
/** @type {any} */ (M).listenOn = (/** @type {{ mono?: number, gain?: number, bands: { type: BiquadFilterType, hz: number, q?: number, db?: number }[] } | null} */ x) => {
  const ac = ctx; if (!ac || !node) return;
  const endNode = comparison?.output || node;
  try { endNode.disconnect(destination(ac)); } catch (e) { /* not connected */ } if (place) place.disconnect(); place = null;
  if (x) {
    const g = new GainNode(ac, { gain: Math.pow(10, (x.gain || 0) / 20), channelCount: x.mono ? 1 : 2, channelCountMode: 'explicit' }); /** @type {AudioNode} */ let end = g;
    for (const b of x.bands) { /* (a pass filter's Q is in dB here) */ const f = new BiquadFilterNode(ac, { type: b.type, frequency: b.hz, Q: /pass/.test(b.type) ? 20 * Math.log10(b.q ?? Math.SQRT1_2) : 1, gain: b.db || 0 }); end.connect(f); end = f; }
    end.connect(ac.destination); place = g;
  }
  endNode.connect(destination(ac));
};
/** (61.5) what the recorders place a take earlier by: the way out to the ear, and the microphone's own, as reported */
function roundTrip() {
  const c = ctx, tr = /** @type {any} */ (mic?.stream.getAudioTracks()[0]), st = tr && tr.getSettings ? tr.getSettings() : {};
  if (c) post({ type: 'call', cmd: 'loopIo', args: [{ io: Math.round((latency() + (+st.latency || 0)) * c.sampleRate) }] }).catch(() => {});
}
// the worklet's node, made (at the start, and again after a failure), its messages wired; resolves once its engine runs
/** the engine's program, compiled once: every engine here and in a worker shares it, and no one keeps its bytes @type {WebAssembly.Module | null} */
let program = null;
/** @type {{ lib?: BankFile, tables?: BankFile }} */
const roms = {};
/** the engine said no, in its own words @param {string} what @param {any} why */
const refused = (what, why) => log.warn('the engine refused ' + what, new Error(String(why)));
const utf8 = new TextDecoder();
/** a status, from its bytes @param {Uint8Array} bytes */
const said = bytes => utf8.decode(bytes);

// ---- THE STATUS (docs/REST.md). The engine writes what has changed into shared memory; the page reads it as it draws, thirty times a
// second at most, and while nothing changes it asks for no frame: the engine sends it one word when there is something again. Without
// shared memory the same numbers come in a message, when something has changed.
const LOOKS = 30, IDLE = 250; // (ms between two looks, less a little for the frame; with nothing new for so long, the page sleeps)
/** @type {WeakMap<AudioWorkletNode, { ring: any, reader: any, wake: () => void, look: () => void, seen: () => number }>} */
const follows = new WeakMap();
/** what came, to whoever listens @param {any} status an object, or the text @param {{ wall: number, behind: number, dry?: number, now: number, due: number, glitches?: any }} d */
function heardStatus(status, d) {
  statusAt = performance.now(); asleep = false;
  for (const fn of listeners.s88status) fn(status);
  keepReady();
  const st = M.status;
  window.S88Web?.glitches?.status(statusAt, d, st?.transport.bar);
  if (buffer && st) buffer.look({ wall: d.wall, behind: d.behind, dry: d.dry, heard: st.voices > 0 || playing(), rest: atRest() });
}
/** @param {AudioWorkletNode} n @param {SharedArrayBuffer} sab */
function follow(n, sab) {
  const ring = window.S88Status.ring(sab), reader = window.S88Status.reader(), a = aheadOf(n);
  let due = 0, last = -Infinity, came = -Infinity, owed = false, beats = 0, later = /** @type {ReturnType<typeof setTimeout> | undefined} */ (undefined);
  const said = () => {
    const now = ring.beats(), missed = Math.max(0, now - beats - 1); beats = now;
    const rate = /** @type {AudioContext} */ (ctx).sampleRate, T = ring.T;
    return { wall: T[0], behind: T[1], now: T[2], due: T[3] - missed * 1000 / 30, dry: a ? a.dry() * 128 / rate : undefined };
  };
  let seen = -1; // (where the engine was, before the newest status that was handed on was read)
  const look = () => {
    ring.playing(playing());
    const at = a ? a.heard() : ring.beats();
    if (ring.read(reader, a ? at : 0)) { owed = true; came = performance.now(); }
    if (!owed) { seen = at; return; }
    if (n !== node || n === bare) return;
    owed = false; seen = at; heardStatus(reader.status(), said());
  };
  const sleep = () => {
    if (!ring.sleep()) return false;
    // (a buffer that was chosen is opened when all is quiet: with no status to try it at, a clock does, slowly)
    clearTimeout(later);
    const wait = () => { if (n !== node || due || !buffer?.waits) return; lives(); buffer.look({ ...said(), heard: false, rest: atRest() }); later = setTimeout(wait, 1000); };
    if (buffer?.waits) later = setTimeout(wait, 1000);
    return true;
  };
  const frame = (/** @type {number} */ now) => {
    due = 0;
    if (!follows.has(n)) return;
    if (now - last < LOOKS - 5) { due = requestAnimationFrame(frame); return; }
    last = now; look();
    if (document.hidden) return hidden();
    if (performance.now() - came > IDLE && !ring.waits() && !(owed && n !== bare) && sleep()) return;
    due = requestAnimationFrame(frame);
  };
  // (a page that is not seen gets no frames: it is told each time)
  const hidden = () => {
    cancelAnimationFrame(due); due = 0; look();
    clearTimeout(later);
    if (!ring.sleep()) later = setTimeout(hidden, 30);
  };
  const wake = () => {
    if (document.hidden) return hidden();
    if (due) return;
    clearTimeout(later); ring.awake(); came = performance.now(); due = requestAnimationFrame(frame);
  };
  document.addEventListener('visibilitychange', () => { if (follows.has(n)) wake(); });
  follows.set(n, { ring, reader, wake, look, seen: () => seen }); wake();
}

/** @param {AudioContext} ac @returns {{ node: AudioWorkletNode, ready: Promise<void>, failed: Promise<never> }} */
function plug(ac) {
  const over = canTapSab() ? new Int32Array(new SharedArrayBuffer(8)) : null;
  const status = canTapSab() ? new SharedArrayBuffer(window.S88Status.bytes) : undefined, plain = window.S88Status.reader();
  const n = engineOn(ac, 1, over, MEMORY, status ? { status } : { numbers: true }); // (the input: the microphone, section 44)
  if (status) follow(n, status);
  if (over && !aheadOf(n)) flags.set(n, over);
  n.connect(ac === ctx ? speakers(ac) : ac.destination);
  let fail = (/** @type {Error} */ _) => {}; const failed = /** @type {Promise<never>} */ (new Promise((_, no) => { fail = no; })); failed.catch(() => {});
  let started = false;
  const stopped = (/** @type {Error} */ error) => {
    fail(error);
    if (started && n === node) void revive();
  };
  n.onprocessorerror = () => stopped(new Error('The engine stopped'));
  /** @type {Promise<void>} */
  const ready = new Promise(resolve => {
    n.port.onmessage = e => {
      const d = e.data;
      if (d.type === 'result') { const p = pending.get(d.id); if (p) { pending.delete(d.id); const r = d.data || JSON.parse(d.json); if (r?.error && Object.keys(r).length === 1) refused(p.what, r.error); p.done(r); } return; }
      if (d.type === 'ready') { started = true; return resolve(); }
      if (d.type === 'error') return stopped(new Error(d.message));
      if (d.type === 'stir') return void follows.get(n)?.wake();
      if (d.type === 'turn') {
        if (n === node) { statusAt = performance.now(); asleep = false; }
        d.playing = playing();
        return n.port.postMessage(d);
      }
      if (d.type === 'need') return void give(n.port, d.list);
      if (n !== node) { if (d.type === 'tap') n.port.postMessage({ ...d, type: 'tapReturn' }, [d.buf]); return; } // (one not yet heard, or no more)
      if (d.type === 'cardStatus') return cardStatus(d);
      if (d.type === 'asleep') { asleep = true; return; }
      if (n === bare) return;
      if (d.type === 'status') {
        if (d.words) plain.take(d.words);
        heardStatus(d.text ? said(d.text) : plain.status(), d);
      } else if (d.type === 'glitches') {
        window.S88Web?.glitches?.status(performance.now(), d, M.status?.transport.bar);
      } else if (d.type === 'tap') {
        const buf = d.buf, len = d.len | 0;
        try {
          if (tapActive && tapSabCopy && len > 0 && len <= TAP_BYTES) {
            for (let i = 0; i < len; ++i) tapSabCopy[i] = d.bytes[i];
            emitTapBytes(tapSabCopy, len);
          }
        } finally {
          d.type = 'tapReturn';
          tapTransfer[0] = buf;
          n.port.postMessage(d, tapTransfer);
        }
      } else if (d.type === 'midiout' || d.type === 'clockin') { if (midiIO) midiIO.fromWorklet(d); }
    };
  });
  return { node: n, ready: Promise.race([ready, failed]), failed };
}
// The worklet failed (an exception out of its process(): the browser stops that node for good, and before this the
// sound was gone until a reload; Paul, 2026-12-12: "the audio cuts out and I have to reload"). A new node with the
// same engine: the ROMs and cards put back in, the song sent again whole (the bridge's M.resendSong), and what was said to it since
// it started; M.onRevive says so on the screen. Its recordings went with it: ui/takes.js has those it kept.
let reviving = false;
/** an engine that has not been given the page's song yet: nothing it says about a song is so @type {AudioWorkletNode | null} */
let bare = null;
/** @param {{ place: any[] | null } | null} [asked] a Play that the old engine never answered, and where from */
async function revive(asked = null) {
  if (reviving || !ctx || !program) return;
  reviving = true;
  M.stopPreview?.();
  const st = M.status, was = playing(), again = journal.again(st); // (playing: it plays on)
  try {
    const dead = /** @type {AudioWorkletNode} */ (node), next = plug(ctx); node = bare = next.node;
    drop(dead); renewed();
    await within(30000, next.ready);
    const to = (/** @type {any} */ m, /** @type {Transferable[]} */ t = []) =>
      within(30000, Promise.race([ask(next.node, m, t), next.failed]));
    await Carry.fill(to, { roms, cards: ownCards() });
    if (typeof M.resendSong === 'function') { M.openPerformance?.(); M.resendSong(); if (M.flush) M.flush(); }
    bare = null; statusOrder.answered(); follows.get(node)?.wake();
    for (const m of again) await to(m);
    hands?.forget(); // (what was said again may name an older track)
    if (asked && !was) { if (asked.place) await to({ type: 'call', cmd: 'locate', args: asked.place }); await to({ type: 'call', cmd: 'play', args: [] }); }
    if (was && st?.transport.mode === 'SONG') await to({ type: 'call', cmd: 'locate', args: [{ bar: st.transport.bar }] });
    if (was) await to({ type: 'call', cmd: 'play', args: [] });
    M.revived = (M.revived || 0) + 1;
    if (typeof M.onRevive === 'function') M.onRevive();
  } catch (e) {
    log.error('the engine could not be started again', e);
    window.dispatchEvent(new CustomEvent('s88soundfailed', {
      detail: () => { start(); void revive(); }
    }));
  }
  finally { reviving = false; }
}

// Safari may say that the sound runs when it does not: the phone was locked, or another app spoke, and its clock stands still. So a
// Play, and a page come back to, look whether it moves. If not it is stopped and started, and if that is no help another is opened,
// with an engine that plays on from the same bar.
const MOVES = 700, STIRS = 1200; // (ms to look at it; at most to start it again)
let attending = false, toPlace = /** @type {any[] | null} */ (null), playAsked = /** @type {{ place: any[] | null } | null} */ (null);
const pause = (/** @type {number} */ ms) => new Promise(ok => setTimeout(ok, ms));
/** whether the sound's own clock went on in a while. (While the page is hidden nobody knows, and nobody hears) */
async function moves(ms = MOVES) {
  const ac = ctx, n = node, a = aheadOf(n), at = () => (a ? a.beats() : /** @type {AudioContext} */ (ac).currentTime), was = at();
  for (let i = 0; i < ms / 50; ++i) { await pause(50); if (ctx !== ac || node !== n || document.hidden || at() !== was) return true; }
  return false;
}
async function attend() {
  if (attending || reviving || !program || unplugged) return;
  attending = true;
  try {
    if (await moves()) return;
    const old = /** @type {AudioContext} */ (ctx), state = old.state;
    log.warn('the sound stood still (' + state + '), and is started again');
    window.S88Web?.glitches?.stood?.(state);
    armWake();
    if (state === 'running') await Promise.race([old.suspend().catch(() => {}), pause(STIRS)]);
    await Promise.race([old.resume().catch(() => {}), pause(STIRS)]);
    if (ctx !== old || await moves()) return;
    if (/** @type {string} */ (old.state) !== 'running') return; // (it waits for a tap, and the next one wakes it)
    const ac = openSound(); void ac.resume().catch(() => {});
    await programs(ac);
    ctx = ac; armWake();
    await revive(playAsked);
    old.close().catch(() => {});
  } catch (e) { log.error('the sound could not be started again', e); } finally { attending = false; }
}

function start() {
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  return true;
}
// the gesture that starts (or restarts) the sound: every kind of press and release, until the context runs
let armed = false, wanted = false;
const WAKE = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
function wake() {
  start();
  if (ctx && ctx.state === 'running') disarm();
  else if (ctx) ctx.resume().then(() => { if (/** @type {AudioContext} */ (ctx).state === 'running') disarm(); }, () => {});
}
function disarm() { if (!armed) return; armed = false; for (const w of pressed) for (const t of WAKE) w.removeEventListener(t, wake, true); }
// (a room is a window of its own, and a press in it is not heard here. On an iPhone only the end of a touch may start the sound:
// a room opened by its address was silent until something outside it was touched)
/** @type {Set<Window>} */ const pressed = new Set(typeof window === 'undefined' ? [] : [window]);
/** @param {Window} w a room's window: a press in it starts the sound, too, until it goes */
function wakeFrom(w) {
  if (pressed.has(w)) return;
  pressed.add(w);
  if (armed) for (const t of WAKE) w.addEventListener(t, wake, true);
  w.addEventListener('pagehide', () => { pressed.delete(w); for (const t of WAKE) w.removeEventListener(t, wake, true); }, { once: true });
}
function armWake() { if (armed || typeof window === 'undefined') return; armed = true; for (const w of pressed) for (const t of WAKE) w.addEventListener(t, wake, true); }

// ------------------------------------------------------------------ storage: IndexedDB
/** @type {Promise<IDBDatabase> | null} */
let dbp = null;
const db = () => dbp || (dbp = new Promise((resolve, reject) => {
  const r = indexedDB.open('stellate88', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('songs', { keyPath: 'name' }); r.result.createObjectStore('presets', { keyPath: 'key' }); };
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
}));
/** a transaction on a store: what fn's request found (the records as they were put), else true @returns {Promise<unknown>} */
const tx = async (/** @type {'songs' | 'presets'} */ store, /** @type {IDBTransactionMode} */ mode, /** @type {(s: IDBObjectStore) => IDBRequest} */ fn) => { const d = await db(); return new Promise((resolve, reject) => {
  const t = d.transaction(store, mode), s = t.objectStore(store), r = fn(s);
  t.oncomplete = () => resolve(r && 'result' in r ? r.result : true);
  t.onerror = event => reject(/** @type {IDBRequest} */ (event.target).error || t.error);
  t.onabort = () => reject(t.error || new Error('Storage transaction aborted'));
}); };
const safe = (/** @type {unknown} */ s) => String(s || 'UNTITLED').replace(/[\/\\:*?"<>|]/g, '').trim().slice(0, 64) || 'UNTITLED';

// ------------------------------------------------------------------ files: downloads and a file input
/** @param {string} name @param {Uint8Array} bytes @param {string} [mime] */
function download(name, bytes, mime) {
  const url = URL.createObjectURL(new Blob([bytes.buffer instanceof ArrayBuffer ? /** @type {Uint8Array<ArrayBuffer>} */ (bytes) : bytes.slice()], { type: mime || 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.style.display = 'none';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
/** @param {string[] | null} [exts] @returns {Promise<{ name: string, base64: string }[] | null>} */
function pickFiles(exts) { // several at once: [{name, base64}] or null
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file'; input.multiple = true;
    if (exts && exts.length) input.accept = exts.map(e => '.' + e).join(',');
    input.style.display = 'none';
    input.onchange = async () => {
      const fs = Array.from(input.files || []); input.remove();
      if (!fs.length) return resolve(null);
      resolve(await Promise.all(fs.map(async f => ({ name: f.name, base64: toBase64(new Uint8Array(await f.arrayBuffer())) }))));
    };
    input.oncancel = () => { input.remove(); resolve(null); };
    document.body.appendChild(input);
    input.click();
  });
}
/** @param {string[] | null} [exts] @returns {Promise<{ name: string, base64: string } | null>} */
function pickFile(exts) {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    if (exts && exts.length) input.accept = exts.map(e => '.' + e).join(',');
    input.style.display = 'none';
    input.onchange = async () => {
      const f = input.files && input.files[0]; input.remove();
      if (!f) return resolve(null);
      resolve({ name: f.name, base64: toBase64(new Uint8Array(await f.arrayBuffer())) });
    };
    input.oncancel = () => { input.remove(); resolve(null); };
    document.body.appendChild(input);
    input.click();
  });
}

// ------------------------------------------------------------------ the platform's commands (an app's, here)
/** @typedef {{ name: string, modified: number, png: string }} SongRec a song as the store keeps it */
/** @typedef {{ key: string, kind: string, name: string, modified: number, json: unknown }} PresetRec a preset as the store keeps it */
// <platform>
/** @type {Record<string, (...args: any[]) => unknown>} */
const platform = { // (each called with the engine call's arguments, as EngineCall's)
    async settings(/** @type {unknown} */ o) {
      const r = await post({ type: 'call', cmd: 'settings', args: [o || null] });
      return Object.assign(r || {}, { plugin: false, wrapper: 'Web', sampleRate: ctx ? ctx.sampleRate : 48000 });
    },
    async importSample(/** @type {string} */ b64, /** @type {string | undefined} */ name) { // any audio file the browser can decode, to the engine
      const at = await post({ type: 'call', cmd: 'importWav', args: [b64, name || 'SAMPLE'] }); // (a WAV or AIFF, read by the engine, keeps its own rate)
      // Only an unrecognized format warrants a second decoder. A failed
      // engine call or a memory refusal must reach the importer unchanged.
      if (at !== -1) return at;
      const buf = await /** @type {AudioContext} */ (ctx).decodeAudioData(fromBase64(b64).buffer).catch(() => null); // (after boot: there is one)
      if (!buf) return -1;
      // Encode complete groups of three bytes so the blocks concatenate
      // without padding. Only the last block can be short.
      const channels = buf.numberOfChannels === 2 ? 2 : 1;
      const source = Array.from({length:buf.numberOfChannels}, (_,c)=>buf.getChannelData(c));
      const ch0 = source[0], ch1 = source[1];
      const block = new Float32Array(8190 * channels);
      const parts = [];
      for (let at=0; at<buf.length; at+=8190) {
        const count = Math.min(8190,buf.length-at);
        for (let i=0; i<count; i++) {
          if (channels===2 && ch0 && ch1) {
            block[2*i]=ch0[at+i]??0;
            block[2*i+1]=ch1[at+i]??0;
          } else {
            let sum = 0;
            for (const data of source) sum += (data[at+i]??0)/source.length;
            block[i]=sum;
          }
        }
        parts.push(toBase64(block.subarray(0,count*channels)));
      }
      return post({type:'call',cmd:'importPcm',args:[parts.join(''),buf.sampleRate,name||'SAMPLE',channels]});
    },
    // a card of samples (THE GM CARD, section 58): its files fetched here (the plugin and the native machine read them
    // themselves) and handed to the engine; the page keeps the file, for the engines and its pictures of the samples (M.cardBytes)
    async card(/** @type {string} */ name, /** @type {unknown} */ on) {
      const nm = String(name || 'GM'), file = 'cards/' + nm.toLowerCase();
      if (on === 0 || on === false) { delete M.cardBytes[nm]; return post({ type: 'card', name: nm, json: '{}', bytes: 0 }); }
      try {
        const [json, blob] = await Promise.all([fetch(file + '.json').then(r => { if (!r.ok) throw new Error(file + '.json: ' + r.status); return r.text(); }),
          fetch(file + '.bin').then(r => { if (!r.ok) throw new Error(file + '.bin: ' + r.status); return r.blob(); })]);
        cardFiles.set(nm, blob);
        M.cardBytes[nm] = { json, blob, samples: (JSON.parse(json).samples || []).filter((/** @type {{ len: number }} */ z) => z.len > 0) };
        return post({ type: 'card', name: nm, json, bytes: blob.size });
      } catch (e) { log.warn('the card ' + nm, e); return { error: String(e && /** @type {any} */ (e).message || e) }; }
    },
    // the AUDIO track (section 44): long files and non-WAV imports stream through chunked S88Takes.put (no 600 s cap, no monolithic PCM base64)
    async audioImport(/** @type {string} */ b64, /** @type {string | undefined} */ name) {
      const takes = window.S88Web?.recordings;
      const title = String(name || 'TAKE').slice(0, 40);
      /** @type {Uint8Array<ArrayBuffer> | null} */
      let raw = fromBase64(b64);
      const wav = window.S88Clips?.wavSource?.(raw.buffer, raw.byteLength);
      if (takes?.put && wav && wav.frames > 4 * 65536) {
        const { rate, frames, start, align, decode } = wav;
        const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
        try {
          const got = await takes.put(0, { name: title, rate }, frames, (/** @type {number} */ k) => {
            const count = Math.min(65536, frames - k * 65536);
            return decode(view, start + k * 65536 * align, count);
          });
          return got > 0 ? got : -1;
        } finally {
          raw = null;
        }
      }
      const id = await post({ type: 'call', cmd: 'audioImport', args: [b64, title] });
      if (id !== -1) { raw = null; return id; }
      /** @type {AudioBuffer | null} */
      let buf = await /** @type {AudioContext} */ (ctx).decodeAudioData(raw.buffer).catch(() => null);
      raw = null;
      if (!buf) return -1;
      if (takes && 'putDecoded' in takes && typeof takes.putDecoded === 'function') {
        try {
          const got = await takes.putDecoded({ name: title, rate: buf.sampleRate }, buf);
          return typeof got === 'number' && got > 0 ? got : -1;
        } finally {
          buf = null;
        }
      }
      const PART = 65536, frames = buf.length, rate = buf.sampleRate;
      /** @type {Float32Array | null} */
      let l = buf.getChannelData(0);
      /** @type {Float32Array | null} */
      let r = buf.numberOfChannels > 1 ? buf.getChannelData(1) : l;
      if (takes?.put) {
        try {
          const got = await takes.put(0, { name: title, rate }, frames, (/** @type {number} */ k) => {
            const from = k * PART, count = Math.max(0, Math.min(PART, frames - from)), out = new Float32Array(count * 2);
            if (l && r) for (let i = 0; i < count; ++i) { out[i * 2] = l[from + i] ?? 0; out[i * 2 + 1] = r[from + i] ?? 0; }
            if (from + count >= frames) { l = r = null; buf = null; }
            return out;
          });
          return got > 0 ? got : -1;
        } finally {
          l = r = null; buf = null;
        }
      }
      let takeId = 0;
      for (let from = 0; from < frames; from += PART) {
        const count = Math.min(PART, frames - from), out = new Float32Array(count * 2);
        for (let i = 0; i < count; ++i) { out[i * 2] = l[from + i] ?? 0; out[i * 2 + 1] = r[from + i] ?? 0; }
        const meta = { name: title, rate, ...(from ? { more: 1 } : {}), ...(from + count < frames ? { open: 1 } : {}) };
        takeId = await post({ type: 'takePut', take: takeId, meta, data: out }, [out.buffer]);
        if (!(takeId > 0)) break;
      }
      l = r = null; buf = null;
      return takeId > 0 ? takeId : -1;
    },
    // the microphone into the worklet's input (the recorder's), asked for the first time it is wanted; off: let go
    async audioInput(/** @type {boolean} */ on, /** @type {string} */ device) { // (device: the input's own name for itself, or the browser's choice)
      const setSession = (/** @type {'playback' | 'play-and-record'} */ type) => {
        try { if ('audioSession' in navigator && navigator.audioSession && typeof navigator.audioSession === 'object') Object.assign(navigator.audioSession, { type }); } catch (e) { /* older Safari */ }
      };
      const errName = (/** @type {unknown} */ err) => (err instanceof Error ? err.name : (err && typeof err === 'object' && 'name' in err ? String(err.name) : ''));
      if (!on) {
        if (mic) { mic.src.disconnect(); mic.stream.getTracks().forEach(t => t.stop()); mic = null; }
        setSession('playback');
        return false;
      }
      if (mic) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
      setSession('play-and-record');
      let stream;
      try {
        const base = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, ...(device ? { deviceId: { exact: device } } : {}) };
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: { ...base, channelCount: 2 } });
        } catch (err) {
          const code = errName(err);
          if (code === 'OverconstrainedError' || code === 'ConstraintNotSatisfiedError') {
            try { stream = await navigator.mediaDevices.getUserMedia({ audio: base }); }
            catch (err2) {
              const code2 = errName(err2);
              if (device && (code2 === 'OverconstrainedError' || code2 === 'ConstraintNotSatisfiedError')) stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              else throw err2;
            }
          } else throw err;
        }
        const src = /** @type {AudioContext} */ (ctx).createMediaStreamSource(stream); src.connect(/** @type {AudioWorkletNode} */ (node)); mic = { stream, src };
        keepReady(); roundTrip();
        return true; // (after boot)
      } catch (e) {
        stream?.getTracks().forEach(t => t.stop());
        mic = null;
        setSession('playback');
        return false;
      }
    },
    async listSongs() {
      // (Safari's IndexedDB can fail to open and never say so: the start-up line waited for ever. After 4 s, none)
      const all = /** @type {SongRec[]} */ (await Promise.race([tx('songs', 'readonly', s => s.getAll()), new Promise(res => setTimeout(() => res([]), 4000))]));
      return all.sort((a, b) => a.name < b.name ? -1 : 1).map(x => ({ name: x.name, modified: x.modified, png: x.png }));
    },
    createSong: (/** @type {string} */ name, /** @type {string} */ png) => tx('songs', 'readwrite', s => s.add({ name: safe(name), modified: Date.now(), png })).then(() => true),
    saveSong: (/** @type {string} */ name, /** @type {string} */ png) => tx('songs', 'readwrite', s => s.put({ name: safe(name), modified: Date.now(), png })).then(() => true),
    loadSong: async (/** @type {string} */ name) => { const r = /** @type {SongRec | undefined} */ (await tx('songs', 'readonly', s => s.get(safe(name)))); return r ? r.png : null; },
    deleteSong: (/** @type {string} */ name) => tx('songs', 'readwrite', s => s.delete(safe(name))).then(() => true),
    async listPresets(/** @type {string} */ kind) {
      const all = /** @type {PresetRec[]} */ (await tx('presets', 'readonly', s => s.getAll()));
      return all.filter(x => x.kind === safe(kind)).sort((a, b) => a.name < b.name ? -1 : 1).map(x => ({ name: x.name, modified: x.modified, json: x.json }));
    },
    savePreset: (/** @type {string} */ kind, /** @type {string} */ name, /** @type {string | object} */ json) => tx('presets', 'readwrite', s => s.put({ key: safe(kind) + '/' + safe(name), kind: safe(kind), name: safe(name), modified: Date.now(),
      json: typeof json === 'string' ? JSON.parse(json) : json })).then(() => true),
    deletePreset: (/** @type {string} */ kind, /** @type {string} */ name) => tx('presets', 'readwrite', s => s.delete(safe(kind) + '/' + safe(name))).then(() => true),
    exportFile(/** @type {string} */ name, /** @type {string} */ b64, /** @type {string | undefined} */ mime) { const n = safe(name); download(n, fromBase64(b64), mime); return n; },
    importFile: (/** @type {string[] | undefined} */ exts) => pickFile(exts),
    importFiles: (/** @type {string[] | undefined} */ exts) => pickFiles(exts),
    // the clipboard and the keyboard (the screen uses navigator.clipboard and its own textarea in a browser: these
    // answer the same calls the plugin's do)
    clipboardSet: (/** @type {unknown} */ s) => navigator.clipboard ? navigator.clipboard.writeText(String(s)).then(() => true, () => false) : false,
    clipboardGet: () => navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText().catch(() => null) : null,
    keyFocus: () => true,
};
// </platform>

// ------------------------------------------------------------------ the second engine (compute.js), for long sums
// SMART MIX plays every sound to measure it (1.3 s the first time, 0.15 s after), and in the worklet that silenced the
// sound and held Play and Stop behind it. A Worker's engine does it instead, given the song: one with only the ROMs'
// sounds (the band's, or a song with no recorded samples or audio clips) mixes there exactly as in the worklet. It
// starts at the first such call; if it cannot start, the worklet answers as before.
/** @type {Promise<Worker | null> | null} */
let compute = null;
let computeId = 1;
/** @type {Map<number, (v: any) => void>} */
const computePending = new Map(); // (each answer the engine's JSON)
// It is an engine of its own, as large as the one that is heard, so it goes when it has had nothing to do for a while.
const COMPUTE_RESTS = 6000;
let computeUsers = 0, computeRest = 0;
function computeLeave() {
  clearTimeout(computeRest);
  if (computeUsers || computePending.size || !compute) return;
  computeRest = window.setTimeout(async () => {
    const was = compute, w = await was;
    if (computeUsers || computePending.size || compute !== was || !w) return;
    compute = null;
    w.terminate();
  }, COMPUTE_RESTS);
}
/** some work with it: it stays until WORK is done @template T @param {(w: Worker | null) => Promise<T>} work */
async function withCompute(work) {
  ++computeUsers;
  clearTimeout(computeRest);
  try { return await work(await computeEngine()); } finally { --computeUsers; computeLeave(); }
}
const computeEngine = () => compute || (compute = Promise.resolve(window.S88Later?.sure()).then(() => new Promise((resolve, reject) => {
  if (typeof Worker === 'undefined') return reject(new Error('no Worker'));
  const w = new Worker('compute.js' + engineTag);
  w.onmessage = e => {
    const d = e.data || {};
    if (d.type === 'sungProgress') {
      const json = JSON.stringify({ media: d.media, progress: d.percent / 100 });
      for (const fn of listeners.sungProgress || []) fn(json);
    } else if (d.type === 'ready') resolve(w);
    else if (d.type === 'error') reject(new Error(d.message));
    else if (d.type === 'result') { const done = computePending.get(d.id); if (done) { computePending.delete(d.id); done(d.data || JSON.parse(d.json)); } }
  };
  w.onerror = e => {
    const error = e.message || 'compute.js did not load';
    for (const done of computePending.values()) done({ error });
    computePending.clear();
    compute = null;
    reject(new Error(error));
  };
  w.postMessage({ type: 'init', rate: ctx ? ctx.sampleRate : 48000, program });
})).catch(e => { log.warn('the second engine did not start, so SMART MIX stays in the first', e); compute = Promise.resolve(null); return null; }));
// One recording in the worker at a time. Transfer the parts one by one so
// there is never a second copy of a long take on the page's heap.
let sungQueue = Promise.resolve();
function sungWork(/** @type {any} */ job, /** @type {AudioWorkletNode | null} */ owner) {
  const work = sungQueue.then(() => withCompute(async w => {
    if (!w || node !== owner) throw new Error('Pitch worker unavailable');
    const ask = (/** @type {string} */ cmd, /** @type {any[]} */ args, /** @type {Float32Array} */ data = new Float32Array()) =>
      new Promise((/** @type {(v: any) => void} */ resolve) => {
        const id = computeId++;
        computePending.set(id, resolve);
        w.postMessage({ type: 'call', id, cmd, args, data }, [data.buffer]);
      });
    const take = job.media;
    const list = await post({ type: 'call', cmd: 'audioList', args: [] });
    const m = list.find((/** @type {any} */ x) => x.id === take && x.kind === 'AUDIO');
    if (!m) throw new Error('Missing recording');
    try {
      for (let k = 0; k * 65536 < m.frames; ++k) {
        const x = await takePart(take, k);
        const meta = { rate: m.rate, more: +!!k, open: +((k + 1) * 65536 < m.frames) };
        if (!x || await ask('sungPart', [meta], x) !== 1) throw new Error('Could not read recording');
      }
      if (!job.ticket) return await ask('sungFind', [{ ...job, original: take, media: 1 }]);
      if (await ask('sungBuild', [job]) !== 1) throw new Error('Could not tune recording');
      for (const part of job.parts) {
        const data = await ask('sungRead', [part]);
        if (!data?.buffer || owner !== node) throw new Error('Missing fixed part');
        // The editor can hear a short piece before the worklet takes ownership.
        // A preview failure must never cancel the actual edit.
        try { window.S88Web?.onSungPart?.(job, part * 65536, data); }
        catch (e) { log.warn('the sung preview', e); }
        await post({ type: 'takePut', take, meta: { ticket: job.ticket, part }, data }, [data.buffer]);
      }
    } finally {
      if (compute && await compute === w) await ask('sungFree', []);
    }
  }));
  sungQueue = work.then(() => {}, () => {});
  return work.catch(e => {
    if (job.ticket && node === owner) void post({ type: 'call', cmd: 'sungCancel', args: [job.ticket] });
    return { error: String(e) };
  });
}

// (the song playing, from MIX's button: there too when the engine's tally shows nothing of the song's own in memory,
// that is no recorded samples, audio clips or cubes, which only the worklet's engine has)
const ownOnly = () => { const f = window.S88Web && window.S88Web.budgetRaw, r = f ? f() : null; return !!(r && Array.isArray(r.items)) && !r.items.some(it => /^(userSamples|longSamples|audio|cubes)$/.test(it.kind)); };
const offThread = (/** @type {string} */ cmd, /** @type {any[]} */ args) => { // (args: the call's, as EngineCall's)
  if (cmd === 'scala' || cmd === 'fourthHits') return true;
  if (cmd !== 'smartMix') return false;
  const o = args[0] && typeof args[0] === 'object' ? args[0] : {};
  if (o.song != null) return true;
  if (!M.songForEngine || !ownOnly()) return false;
  args[0] = Object.assign({}, o, { song: M.songForEngine() });
  return true;
};
/** what the page keeps itself: it waits for no engine */
const KEPT = /^((list|save|delete)(Songs?|Presets?)|(create|load)Song|exportFile|importFiles?|clipboard[GS]et|keyFocus)$/;
/** @type {EngineCall} */
async function call(cmd, ...args) {
  if (cmd === 'play' || cmd === 'stop') comparison?.reset();
  if (KEPT.test(cmd)) return platform[cmd](...args);
  await (booted || (booted = boot()));
  if (cmd === 'sungFind') return sungWork({ media: args[0]?.media, from: args[0]?.from, len: args[0]?.len }, node);
  if (platform[cmd]) return platform[cmd](...args);
  // SMART MIX asked to listen: in an engine of its own, with the song's recordings and cards; if it cannot, by the notes
  if (cmd === 'smartMix' && args[0] && args[0].listen && /** @type {any} */ (M).smartListen) {
    const { listen: _, ...opts } = args[0];
    try { return await /** @type {any} */ (M).smartListen(opts); }
    catch (e) { log.warn('SMART MIX could not listen, so it goes by the notes', e); args = [opts, ...args.slice(1)]; }
  }
  if (offThread(cmd, args)) {
    const r = await withCompute(async w => w && new Promise((/** @type {(v: any) => void} */ resolve) => {
      const id = computeId++;
      computePending.set(id, resolve);
      w.postMessage({ type: 'call', id, cmd, args });
    }));
    if (r && !r.error) return r;
  }
  if (cmd === 'locate') toPlace = args;
  if (cmd === 'stop') playAsked = null;
  if (cmd === 'play') { playAsked = { place: toPlace }; toPlace = null; attend(); } // (what a dead engine was asked, the next one does)
  if (cmd === 'play' || cmd === 'stop') { // (a Play waits a moment for sounds not made before to be struck: a hand's notes never do)
    const mine = ++plays;
    if (cmd === 'play' && rehearsal?.running) { await rehearsal.ready(PLAY_WAITS); if (mine !== plays) return false; }
  }
  return post({ type: 'call', cmd, args });
}

// ------------------------------------------------------------------ a third engine, off line (RENDER KARAOKE, 43.30)
// The same engine on the page's own thread, with the ROMs and the cards in use, THE SINGER's too (not a song's
// recorded samples or audio clips), run a block at a time by whoever asked: it plays no sound, and its samples and status are read as it goes.
//   offline(rate) -> Promise<{rate, call(cmd, ...args) -> answer, process(n) -> [left, right] (n at most 128; views,
//                            good until the next call), status() -> the status, free()}>
/** what an export's own engine needs (ui/export-worker.js): the program, the ROMs, the cards in use; the files are shared, not copied */
async function exportRoms(/** @type {RawSong} */ song = M.song) {
  await (booted || (booted = boot()));
  if (banked) await banked.catch(() => {});
  const need = async (/** @type {string} */ f) => { const r = await fetch(f, { cache: 'no-store' }); if (!r.ok) throw new Error(f + ': ' + r.status); return r.arrayBuffer(); };
  const had = await Promise.all([...cardFilesFor(song)].map(async file => ({
    name: file.slice(6, -4), blob: await net(file)
  })));
  return { program: program || await need(engineWasm).then(b => WebAssembly.compile(b)), lib: await roms.lib?.whole(), tables: await roms.tables?.whole(), cards: [...had, ...ownCards()] };
}
async function offline(/** @type {number} */ rate, /** @type {RawSong} */ song = M.song) {
  const G = /** @type {any} */ (globalThis);
  if (typeof G.S88Engine !== 'function') await new Promise((res, rej) => { const s = document.createElement('script'); s.src = ENGINE[0]; s.onload = res; s.onerror = () => rej(new Error('s88engine.js did not load')); document.body.appendChild(s); });
  // (its calls answer at once, so the files are in hand while there is one: the page's own thread cannot wait for a piece)
  const r = await exportRoms(song), inHand = async (/** @type {any} */ f) => (f && f.blob ? { ...f, buf: await f.blob.arrayBuffer() } : f);
  const [lib, tables] = await Promise.all([r.lib || M.bank('samples').then(b => b.whole()), r.tables || M.bank('tables').then(b => b.whole())].map(async f => inHand(await f)));
  let m = await G.S88Engine.of(r.program, { print() {}, printErr() {} });
  const str = (/** @type {string} */ s) => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); if (!p) throw new Error('no memory'); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(rate, 128);
  let P = G.S88Engine.pieces(m), read = P.open({ lib, tables, cards: await Promise.all(r.cards.map(inHand)) });
  // (the chores a page's engine does between two blocks: what the song before had goes, and what this one had no room for comes)
  let since = 0;
  const chores = () => { if (since && (++since === 8 || since === 40 || since % 160 === 0)) P.run(read, () => m._s88_status(0)); if (since > 1000) since = 0; };
  return {
    rate,
    call: (/** @type {string} */ cmd, /** @type {unknown[]} */ ...args) => { if (cmd === 'setSong') since = 1; const a = str(cmd), b = str(JSON.stringify(args)); try { return JSON.parse(P.run(read, () => m.UTF8ToString(m._s88_call(a, b)))); } finally { m._free(a); m._free(b); } },
    process: (/** @type {number} */ n) => { m._s88_process(n); chores(); const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2; return [m.HEAPF32.subarray(l, l + n), m.HEAPF32.subarray(r, r + n)]; },
    status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))),
    free: () => { m = P = read = null; },
  };
}

// A read-only tap. The worklet still feeds the speakers directly.
/** what is heard, for the scope and the spectrum: the wave, each side's, and its bands
 * @type {{source:AudioWorkletNode,meter:AnalyserNode,splitter:ChannelSplitterNode|null,anaL:AnalyserNode|null,anaR:AnalyserNode|null,samples:Float32Array<ArrayBuffer>,samplesL:Float32Array<ArrayBuffer>,samplesR:Float32Array<ArrayBuffer>,bins:Uint8Array<ArrayBuffer>}|null} */
let scope=null;
function initScopeTap() {
  if (!node || !ctx || !ctx.createAnalyser) { scope = null; return null; }
  const fft = 2048;
  const meter = ctx.createAnalyser();
  meter.fftSize = fft;
  meter.smoothingTimeConstant = 0.72;
  node.connect(meter);
  let anaL = null, anaR = null, splitter = null;
  if (typeof ctx.createChannelSplitter === 'function') {
    try {
      splitter = ctx.createChannelSplitter(2);
      anaL = ctx.createAnalyser();
      anaR = ctx.createAnalyser();
      anaL.fftSize = fft;
      anaR.fftSize = fft;
      anaL.smoothingTimeConstant = 0.72;
      anaR.smoothingTimeConstant = 0.72;
      node.connect(splitter);
      splitter.connect(anaL, 0);
      splitter.connect(anaR, 1);
    } catch (_) {
      anaL = null; anaR = null; splitter = null;
    }
  }
  scope = {
    source: node,
    meter,
    splitter,
    anaL,
    anaR,
    samples: new Float32Array(meter.fftSize),
    samplesL: new Float32Array(meter.fftSize),
    samplesR: new Float32Array(meter.fftSize),
    bins: new Uint8Array(meter.frequencyBinCount),
  };
  return scope;
}
window.S88Web = {
  engineTag,
  memoryMiB: MEMORY, statusOrder,
  // Count borrowers without handing a test a reference to their nodes.
  get guestCount() { return guests.size; },
  // a take by its frames (section 44.12): part k of it (65536 frames at most, interleaved) or null; a piece put in
  takePart: async (/** @type {number} */ take, /** @type {number} */ k) => { await (booted || (booted = boot())); return takePart(take, k); },
  takePut: async (/** @type {number} */ take, /** @type {any} */ meta, /** @type {Float32Array} */ x) => { await (booted || (booted = boot())); const data = x.slice(); return post({ type: 'takePut', take, meta, data }, [data.buffer]); },
  // Keep preview transport, patch state and automation out of the project.
  /** @param {string} json @param {(steps:number)=>void} position @param {()=>void} ended */
  previewSong(json,position,ended){
    if(!ctx||!program)throw new Error('Audio is still starting');
    const n=engineOn(ctx,0);
    let playing=false;
    n.onprocessorerror=ended;
    n.port.onmessage=({data})=>{
      if(data.type==='turn')return n.port.postMessage(data);
      if(data.type==='need')return void give(n.port,data.list);
      if(data.type==='error')return ended();
      if(data.type==='result'){
        const result=JSON.parse(data.json);
        if(result===false||result?.error)return ended();
      }
      if(data.type==='status'){
        const t=JSON.parse(said(data.text)).transport;
        if(t.playing){playing=true;position(t.posSteps);}
        else if(playing)ended();
      }
    };
    guests.add(n);
    n.connect(ctx.destination);
    for (const [type, bank] of /** @type {const} */ ([['tables', roms.tables], ['library', roms.lib]]))
      if (bank) n.port.postMessage({type, id:type, json:bank.json, bytes:bank.bytes});
    for(const [cmd,...args] of [['setSong',json,1],['transport',{mode:'SONG'}],['play']])
      n.port.postMessage({type:'call',cmd,args,id:cmd});
    return ()=>{
      guests.delete(n);
      n.onprocessorerror=n.port.onmessage=null;
      n.port.postMessage({type:'dispose'});
      n.disconnect();
      n.port.close();
    };
  },
  // An engine of its own beside the project's, wave cubes and all, for a lab that plays (the Drone Lab). Its sound goes
  // where the caller connects it. status: about 30 a second; failed: once, and the engine is gone.
  // samples(): the sample ROM and the neural cards too, once they are in.
  // card(name): a card of samples (M.CARD_BITS) put in
  // settled(): answered once it has every piece of the files that its song reads
  // memory: the most it may take, in MB, where that is less than the project's
  /** @param {{ memory?: number, signal?: AbortSignal, status?: (s: any) => void, failed?: (why: string) => void }} [o] */
  async engine(o = {}) { // (while there is one, the page's audio is not opened again under it)
    await window.S88Web?.ready();
    o.signal?.throwIfAborted();
    const ac = /** @type {AudioContext} */ (ctx);
    start();
    const waves = await M.bank('tables');
    const n = engineOn(ac, 0, null, o.memory);
    let id = 0, gone = false;
    /** @type {Map<number, (x: any) => void>} */ const waiting = new Map();
    guests.add(n);
    // A removed room cannot run another timer to return its guest.
    const dispose = () => {
      if (gone) return;
      gone = true;
      o.signal?.removeEventListener('abort', dispose);
      guests.delete(n);
      n.onprocessorerror = n.port.onmessage = null;
      n.port.postMessage({ type: 'dispose' });
      n.disconnect();
      n.port.close();
      for (const f of waiting.values()) f(null);
      waiting.clear();
    };
    o.signal?.addEventListener('abort', dispose, { once: true });
    if (o.signal?.aborted) { dispose(); o.signal.throwIfAborted(); }
    const fail = (/** @type {string} */ why) => { if (gone) return; dispose(); if (o.failed) o.failed(why); };
    const ask = (/** @type {any} */ m, /** @type {Transferable[]} */ t = []) => new Promise(done => { if (gone) return done(null); m.id = ++id; waiting.set(m.id, done); n.port.postMessage(m, t); });
    n.onprocessorerror = () => fail('The engine stopped');
    n.port.onmessage = ({ data }) => {
      if (data.type === 'error') fail(data.message);
      else if (data.type === 'result') { const f = waiting.get(data.id); waiting.delete(data.id); if (f) f(JSON.parse(data.json)); }
      else if (data.type === 'turn') n.port.postMessage(data);
      else if (data.type === 'need') void give(n.port, data.list);
      else if (data.type === 'status' && o.status) o.status(JSON.parse(said(data.text)));
    };
    ask({ type: 'tables', json: waves.json, bytes: waves.bytes });
    const samples = async () => {
      await window.S88Web?.banks?.();
      if (roms.lib) await ask({ type: 'library', json: roms.lib.json, bytes: roms.lib.bytes });
    };
    // (a card of samples that a song asks for by its bit in song.machine: this engine does not have the project's)
    const card = async (/** @type {string} */ name) => {
      const file = 'cards/' + name.toLowerCase();
      const c = M.cardBytes[name] || await Promise.all([fetch(file + '.json').then(r => r.text()), fetch(file + '.bin').then(r => r.blob())]).then(([json, blob]) => ({ json, blob, samples: [] }));
      cardFiles.set(name, c.blob);
      await ask({ type: 'card', name, json: c.json, bytes: c.blob.size });
    };
    const takePut = (/** @type {number} */ take, /** @type {object} */ meta, /** @type {Float32Array} */ x) => {
      const data = x.slice();
      return ask({ type: 'takePut', take, meta, data }, [data.buffer]);
    };
    return { samples, card, takePut, settled: () => ask({ type: 'settled' }), node: n, context: ac, call: (/** @type {string} */ cmd, /** @type {unknown[]} */ ...args) => ask({ type: 'call', cmd, args }), dispose };
  },
  masterScope(){
    if (!node || !ctx || ctx.state!=='running' || !ctx.createAnalyser) return null;
    if (scope?.source!==node) initScopeTap();
    if (!scope) return null;
    scope.meter.getFloatTimeDomainData(/** @type {any} */ (scope.samples));
    return scope.samples;
  },
  masterSpectrum(){
    if (!node || !ctx || ctx.state!=='running' || !ctx.createAnalyser) return null;
    if (scope?.source!==node) initScopeTap();
    if (!scope) return null;
    scope.meter.getByteFrequencyData(/** @type {any} */ (scope.bins));
    return scope.bins;
  },
  masterScopeData(){
    if (!node || !ctx || ctx.state!=='running' || !ctx.createAnalyser) return null;
    if (scope?.source!==node) initScopeTap();
    if (!scope) return null;
    scope.meter.getFloatTimeDomainData(/** @type {any} */ (scope.samples));
    if (scope.anaL && scope.anaR) {
      scope.anaL.getFloatTimeDomainData(/** @type {any} */ (scope.samplesL));
      scope.anaR.getFloatTimeDomainData(/** @type {any} */ (scope.samplesR));
    } else {
      scope.samplesL.set(scope.samples);
      scope.samplesR.set(scope.samples);
    }
    scope.meter.getByteFrequencyData(/** @type {any} */ (scope.bins));
    return {
      mono: scope.samples,
      l: scope.samplesL,
      r: scope.samplesR,
      bins: scope.bins,
      sampleRate: ctx.sampleRate || 48000,
    };
  },
  offline, exportRoms, cardFilesFor, settled: () => post({ type: 'settled' }), loadSinger, compare,
  budgetRaw: null, // (the memory budget as the screen last read it: os/app/budget.js puts it in; the engine calls up to no screen)
  call,
  addEventListener: (name, fn) => { (listeners[name] || (listeners[name] = new Set())).add(fn); },
  removeEventListener: (name, fn) => { listeners[name] && listeners[name].delete(fn); },
  start,
  wakeFrom,
  context: () => ctx,
  soundBuffer: () => buffer, // (ui/sound-buffer.js)
  latency, // (seconds from the engine to the ear)
  ahead: () => aheadOf(node)?.late() || 0, // (seconds that the engine is ahead of the browser: ui/sound-ahead.js)
  output: () => node, // (what plays the song, to look at)
  revive, // (the engine's node made again, as after a failure: what onprocessorerror runs; the tests run it by hand)
  async loadStudioBanks() {
    await Promise.all([M.loadLibrary(),loadBanks()]);
  },
  firstSong: async () => (new URLSearchParams(location.search).get('demo') === 'river' && await fetch('songs/river.json').then(r => r.ok ? r.text() : null).catch(() => null)) || JSON.stringify(M.initSong(4)),
  ready: () => booted || (booted = boot()),
  banks: async () => { await (booted || (booted = boot())); await banked; }, // (the ROMs in the engine: the bridge waits on them before it reads the engine's samples)
  midi: (status, d1, d2) => node && send({ type: 'midi', status, d1, d2 }),
  async enableMidi() { // a MIDI keyboard on the computer, as the plugin gets MIDI from the host; and the ports out (section 60)
    midiShut = false;
    if (midiOn || !navigator.requestMIDIAccess) return midiOn;
    if (booted) await booted.catch(() => {}); // (the worklet, which MIDI out comes from)
    // (spec 70: with system-exclusive, for FM voices in and out; a browser that refuses it gets the notes alone)
    const access = await navigator.requestMIDIAccess({ sysex: true }).catch(() => navigator.requestMIDIAccess());
    if (midiIO) midiIO.attach(access);
    return (midiOn = true);
  },
  disableMidi() { midiShut = true; hands?.off(); }, // (and no key is left sounding)
  /** which track the keyboards play. MOVED: another was chosen */
  keysPlay(t, byChannel, zoned) { if (node) hands?.to(t, byChannel, zoned); },
  keysMoved(t, zoned) { if (node) hands?.moved(t, zoned); },
  midiPorts: () => (midiIO ? midiIO.ports() : { inputs: [], outputs: [] }),
  midiSetup: (/** @type {any} */ c) => (midiIO ? midiIO.setup(c) : null),
  midiClock: () => (midiIO ? midiIO.clock() : null),
  midiSysex: (/** @type {ArrayLike<number>} */ b, /** @type {number} */ port) => (midiIO ? midiIO.sysex(b, port) : 0),
  tapMode: () => (canTapSab() ? 'sab' : 'transfer'),
  onTapBytes: (/** @type {(bytes: Uint8Array, len: number) => void} */ fn) => { tapByteListeners.push(fn); },
  async tapWatch(placeKind, index, slot, kind, hz) {
    if (booted) await booted.catch(() => {});
    if (!node) return { id: -1, error: 'The audio engine is not ready.' };
    ensureTapTransport();
    const owner = node, res = await post({ type: 'tapWatch', placeKind, index, slot, kind, hz });
    if (owner !== node) return { id: -1, error: 'Another engine is heard now.' };
    if (res && typeof res.id === 'number' && res.id >= 0) { tapActive++; syncTapPoll(); }
    return res || { id: -1, error: 'Engine taps did not respond.' };
  },
  tapStop(id) {
    if (!node) return;
    tapActive = Math.max(0, tapActive - 1);
    if (!tapActive && tapSabHdr) {
      tapSabSeq = Atomics.load(tapSabHdr, 0);
      Atomics.store(tapSabHdr, 4, tapSabSeq);
    }
    syncTapPoll();
    node.port.postMessage({ type: 'tapStop', tapId: id });
  },
};
if (!document.body?.dataset?.script) B.behind = ['samples', 'tables']; // (the ROMs stream in behind: the start does not wait for them)
// A missing worklet reply must not leave the page loading forever. The time counts from when the engine has come: on a slow line that alone
// takes longer, and the page shows how far it is.
{ const boots = boot(); booted = Promise.race([boots, here.then(() => within(30000, boots)), within(600000, boots)]); }
booted.catch(e => {
  window.S88Loading?.after.done('s88engine.wasm'); // (nobody waits for it now)
  window.dispatchEvent(new Event('s88soundfailed'));
  log.error('the engine could not start', e);
  const busy = (/** @type {string} */ k) => { const l = B.line(k); return !!l && l.state === 'busy'; };
  const why = String(e && e.message || e), id = busy('engine') ? 'engine' : busy('audio') ? 'audio' : busy('tables') ? 'tables' : busy('samples') ? 'samples' : 'engine';
  if (id === 'engine' && ctx && busy('audio')) B.done('audio', ctx.sampleRate + ' HZ', { rate: ctx.sampleRate }); // (the output is there; the engine is not)
  B.fail(id, (id === 'audio' ? 'The browser gave no audio output: ' : 'The sound engine did not start: ') + why,
    id === 'audio' ? 'Check that this browser can play sound, then try again.' : 'Reload to try again. A recent Chrome, Safari or Firefox is needed.');
});
})();
