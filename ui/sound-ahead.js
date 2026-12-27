// THE SOUND MADE AHEAD (docs/SOUND-BUFFER.md). Safari gives a page 2.7 ms of sound at a time whatever it is asked for, so an engine
// that runs in its audio worklet has 2.7 ms for each block, and any stop longer than a few of them is heard. Here the engine runs in
// a Worker instead and keeps a ring of blocks filled in shared memory; the worklet only copies them out. How many are kept ready can
// change at any moment (web-backend.js: many while a song only plays, few under a hand), with the same engine and the same sound.
//   the page      S88Ahead.node(ac, {program, memory, inputs}) -> an AudioWorkletNode whose port is the engine's, as if it ran there
//                 node.ahead: want(blocks), ready() blocks, late() seconds between the engine and the worklet, dry() blocks missed,
//                 playing(on): whether what is missed counts
//   the worker    ui/worklet.js's own processor, in a scope made to look like a worklet's
//   the worklet   's88-ahead': copies a block, says that it has
// The engine's clock (currentFrame) is the audio's at the time that a block will be heard, so MIDI out and a clock in need nothing.
// Its status is held until then too: meters, lamps, clocks and the play line go with what is heard.
(root => {
'use strict';
const SIZE = 128, BLOCKS = 256, INS = 32, MOST = 240;
// the head: blocks made, blocks read, a count that wakes the worker, messages sent to it, blocks to keep ready, where a new stretch
// begins (what was made before it is not wanted any more), the end, blocks missed, the microphone's blocks, whether it is on, and whether the
// page says that the song plays
const MADE = 0, READ = 1, BEAT = 2, SENT = 3, WANT = 4, CUT = 5, END = 6, DRY = 7, MIC = 8, MICON = 9, PLAY = 10;
const BASE = 0, WALL = 1, BEHIND = 2; // (the audio's frame less the ring's; the worklet's clock, and how far the sound was behind it)
const HEAD = 128, BYTES = HEAD + (BLOCKS + INS) * 2 * SIZE * 4;
/** @type {(H: Int32Array, k: number) => number} */
const load = (H, k) => Atomics.load(H, k);
/** @param {SharedArrayBuffer} sab */
const open = sab => {
  /** @param {number} from @param {number} n */
  const list = (from, n) => Array.from({ length: n }, (_, k) => [0, 1].map(c => new Float32Array(sab, HEAD + ((from + k) * 2 + c) * SIZE * 4, SIZE)));
  return { H: new Int32Array(sab, 0, 16), T: new Float64Array(sab, 64, 8), out: list(0, BLOCKS), mic: list(BLOCKS, INS) };
};

// ======================================================================= the worklet
if (typeof root.registerProcessor === 'function') root.registerProcessor('s88-ahead', class extends root.AudioWorkletProcessor {
  constructor(/** @type {any} */ o) {
    super();
    Object.assign(this, open(o.processorOptions.sab));
    this.at = this.ins = this.n = 0;
    this.low = Infinity; this.dry = false; this.l = this.r = 0; // (the last sample there was)
  }
  /** makes nothing @param {Float32Array[][]} inputs @param {Float32Array[][]} outputs */
  process(inputs, outputs) {
    const { H, T, out, mic } = /** @type {any} */ (this);
    if (load(H, END)) return false;
    const l = outputs[0][0], r = outputs[0][1] || l, made = load(H, MADE), cut = load(H, CUT);
    let at = this.at;
    if (at < made) {
      const jump = cut > at && cut < made, b = out[(jump ? cut : at) & (BLOCKS - 1)], bl = b[0], br = b[1];
      if (jump) { // (a Stop: what was made for before it goes, and the new comes in over it)
        const a = out[at & (BLOCKS - 1)], al = a[0], ar = a[1];
        for (let i = 0; i < SIZE; ++i) { const k = (i + 1) / SIZE; l[i] = al[i] + (bl[i] - al[i]) * k; r[i] = ar[i] + (br[i] - ar[i]) * k; }
        at = cut;
      } else if (this.dry) for (let i = 0; i < SIZE; ++i) { const k = (i + 1) / SIZE; l[i] = bl[i] * k; r[i] = br[i] * k; }
      else for (let i = 0; i < SIZE; ++i) { l[i] = bl[i]; r[i] = br[i]; }
      this.l = l[SIZE - 1]; this.r = r[SIZE - 1]; this.dry = false;
      T[BASE] = root.currentFrame - at * SIZE;
      Atomics.store(H, READ, this.at = at + 1);
    } else if (at) { // (none ready: the sound goes down, not off)
      if (!this.dry) for (let i = 0; i < SIZE; ++i) { const k = 1 - (i + 1) / SIZE; l[i] = this.l * k; r[i] = this.r * k; }
      this.dry = true;
      Atomics.add(H, DRY, 1);
    }
    const inp = inputs[0];
    if (inp && inp[0] && inp[0].length === SIZE) {
      const m = mic[this.ins & (INS - 1)]; m[0].set(inp[0]); m[1].set(inp[1] || inp[0]);
      Atomics.store(H, MIC, ++this.ins); H[MICON] = 1;
    } else H[MICON] = 0;
    const now = Date.now() / 1000; this.low = Math.min(this.low, now - root.currentTime);
    if (++this.n % 12 === 0) { T[WALL] = now; T[BEHIND] = this.low; this.low = Infinity; }
    Atomics.add(H, BEAT, 1);
    if (made - this.at < 12 || !(at & 3)) Atomics.notify(H, BEAT); // (one in four does, with plenty ready)
    return true;
  }
});

// ======================================================================= the worker
else if (typeof root.importScripts === 'function') {
  /** what leaves nothing in the ring of what was there. (A new place while it plays is gone to at the end of the bar, by the engine) */
  const STOPS = /^(stop|allOff)$/;
  /** @type {any} */ let P = null, R = /** @type {any} */ (null);
  let got = 0, ins = 0, played = 0, blocks = 0, dry = 0, wall = 0;
  const held = /** @type {any[]} */ ([]); // (statuses, each with the block it was made after)
  const nothing = /** @type {Float32Array[][]} */ ([[]]);
  const silent = [[new Float32Array(SIZE), new Float32Array(SIZE)]];
  const frameOf = (/** @type {number} */ k) => R.T[BASE] + (k - Math.max(0, R.H[CUT] - load(R.H, READ))) * SIZE;
  const port = {
    onmessage: /** @type {((e: any) => void) | null} */ (null),
    postMessage(/** @type {any} */ m, /** @type {any} */ t) {
      if (m.type === 'status') {
        m.dry = load(R.H, DRY); m.wall = R.T[WALL]; m.behind = R.T[BEHIND] + m.dry * SIZE / root.sampleRate;
        held.push([blocks, m, t]); return;
      }
      // (a note's end is never sent for before its beginning, when what lay between them was dropped)
      if (m.type === 'midiout') m.frame = played = Math.max(played, m.frame);
      root.postMessage(m, t || []);
      if (m.type === 'ready') setTimeout(run, 0);
    },
    close() { P = null; Atomics.store(R.H, END, 1); root.close(); },
  };
  /** the statuses whose sound has been read out, or all */
  const tell = (/** @type {boolean} */ all) => { const at = load(R.H, READ); while (held.length && (all || held[0][0] < at)) { const [, m, t] = held.shift(); m.now = m.due = root.__s88now(); root.postMessage(m, t); } };
  /** the log of what went wrong (ui/glitches.js): blocks that were not ready, and the audio's own stops, by its own clock */
  function watch() {
    const g = P && P.meter; if (!g) return;
    const { H, T } = R, was = dry, now = root.__s88now();
    g.playing = !!H[PLAY]; g.most = Math.max(1, H[WANT]) * g.budget;
    dry = load(H, DRY);
    if (dry > was && g.playing) g.dry.add((dry - was) * g.budget, now, dry - was);
    if (T[WALL] !== wall) { wall = T[WALL]; g.clock(now, now - T[BEHIND] * 1000); }
  }
  function make() {
    const { H, out, mic } = R, k = blocks; let inputs = nothing;
    root.currentFrame = frameOf(k); root.currentTime = root.currentFrame / root.sampleRate;
    if (H[MICON]) { // (as many come in as go out. After more were kept ready than now, those that waited are too old)
      const have = load(H, MIC); if (have - ins > H[WANT] + 2 || have - ins > INS - 4) ins = have - 1;
      inputs = ins < have ? [mic[ins++ & (INS - 1)]] : silent;
    }
    if (!P.process(inputs, [out[k & (BLOCKS - 1)]])) return false;
    Atomics.store(H, MADE, ++blocks);
    return true;
  }
  /** Blocks made until there are enough, then asleep until one is read or a message comes. A message is heard only once this returns,
   *  and whoever sends one counts it first: with one on its way there is no sleep, and its own handler comes back here */
  function run() {
    if (!P || !P.m) return;
    const H = R.H;
    for (;;) {
      const beat = load(H, BEAT);
      watch();
      for (;;) {
        const at = load(H, READ), ready = blocks - Math.max(at, H[CUT]); // (after a Stop only what is new counts)
        if (ready >= H[WANT] || blocks - at > BLOCKS - 8 || ready > 1 && load(H, SENT) !== got) break;
        if (!make()) return;
      }
      tell(false);
      if (!P || load(H, END)) return;
      if (load(H, SENT) !== got) return;
      Atomics.wait(H, BEAT, beat, 250);
    }
  }
  root.onmessage = (/** @type {any} */ e) => {
    const d = e.data;
    if (d.type === 'ahead') {
      try { root.importScripts('faults.js'); } catch { /* it works without it */ }
      R = open(d.sab); root.sampleRate = d.rate; root.currentFrame = root.currentTime = 0;
      root.AudioWorkletProcessor = class { constructor() { /** @type {any} */ (this).port = port; } };
      /** @type {any} */ let Made; root.registerProcessor = (/** @type {string} */ _, /** @type {any} */ c) => { Made = c; };
      root.importScripts(...d.files);
      P = new Made({ processorOptions: { program: d.program, memory: d.memory, ahead: true } });
      return;
    }
    ++got;
    if (port.onmessage) port.onmessage(e);
    if (!P) return;
    if (d.type === 'call' && STOPS.test(d.cmd)) { Atomics.store(R.H, CUT, blocks); tell(true); }
    run();
  };
}

// ======================================================================= the page
else {
  const X = /** @type {any} */ ({ SIZE, MOST });
  /** whether the browser gives a block or so whatever it is asked for, and has what this needs. (Firefox says so too, and keeps more)
   *  @param {any} ac @param {unknown} asked its latencyHint @param {boolean} safari */
  X.wanted = (ac, asked, safari) => typeof SharedArrayBuffer !== 'undefined' && !!root.crossOriginIsolated && typeof root.Worker === 'function'
    && (safari || !/firefox|fxios/i.test(root.navigator.userAgent) && typeof asked === 'number' && ac.baseLatency > 0 && ac.baseLatency < 0.005);
  /** @param {any} ac @param {{ files: string[], program: WebAssembly.Module, memory: number, inputs: number, blocks?: number }} o */
  X.node = (ac, o) => {
    const sab = new SharedArrayBuffer(BYTES), { H } = open(sab), rate = ac.sampleRate;
    H[WANT] = o.blocks || 8;
    const n = new root.AudioWorkletNode(ac, 's88-ahead', { numberOfInputs: o.inputs, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit', processorOptions: { sab } });
    const w = new root.Worker('sound-ahead.js?2');
    const wake = () => { Atomics.add(H, BEAT, 1); Atomics.notify(H, BEAT); };
    w.postMessage({ type: 'ahead', sab, rate, files: o.files, program: o.program, memory: o.memory });
    const port = {
      onmessage: /** @type {((e: any) => void) | null} */ (null),
      postMessage(/** @type {any} */ m, /** @type {any} */ t) {
        Atomics.add(H, SENT, 1);
        try { w.postMessage(m, t || []); } catch (e) { Atomics.sub(H, SENT, 1); throw e; }
        wake();
      },
      close() { port.onmessage = w.onmessage = w.onerror = null; Atomics.store(H, END, 1); wake(); w.terminate(); },
    };
    w.onmessage = (/** @type {any} */ e) => { if (port.onmessage) port.onmessage(e); };
    w.onerror = (/** @type {any} */ e) => { if (n.onprocessorerror) n.onprocessorerror(e); };
    Object.defineProperty(n, 'port', { value: port });
    n.ahead = {
      want(/** @type {number} */ blocks) { const k = Math.max(2, Math.min(MOST, blocks)); if (H[WANT] === k) return; H[WANT] = k; wake(); },
      ready: () => load(H, MADE) - load(H, READ),
      late: () => H[WANT] * SIZE / rate,
      dry: () => load(H, DRY),
      playing(/** @type {boolean} */ on) { H[PLAY] = on ? 1 : 0; },
    };
    return n;
  };
  root.S88Ahead = X;
}
})(/** @type {any} */ (globalThis));
