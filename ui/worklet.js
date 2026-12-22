// STELLATE 88 in the browser: the engine (s88engine.js + .wasm, the same C++ as the plugin) in an AudioWorklet.
// ui/web-backend.js loads s88engine.js and then this file into the worklet (one global scope), hands over the
// .wasm's bytes in processorOptions, and talks over the port (postMessage only: no SharedArrayBuffer, so it works
// from a plain static server and inside a claude.ai artifact).
//   main -> worklet: {type: 'call', id, cmd, args}  {type: 'library' | 'tables', id, json, bytes}  {type: 'midi', status, d1, d2}
//                    {type: 'card', id, name, json, bytes}: a card of samples put in (no bytes: taken out; THE GM CARD, section 58)
//                    {type: 'clock', on?, msgs?: [[status, d1, d2, frame]]}: MIDI clock in (section 60; on: it leads)
//   worklet -> main: {type: 'ready'}  {type: 'result', id, json}  {type: 'status', json} (about 30 a second)
//                    {type: 'midiout', frame, ev: Int32Array (3 a message: frame in the block, port << 8 | bytes,
//                    b0 << 16 | b1 << 8 | b2)}: MIDI out, a block's; {type: 'clockin', lock, bpm, playing} with the status
/* global S88Engine, sampleRate, registerProcessor, AudioWorkletProcessor */
/* global currentTime, currentFrame */
// An AudioWorklet's scope has no performance clock, and the engine's timing (SMART MIX measures how long its renders
// take: std::chrono, emscripten_get_now) asks for one: without this the call throws and its answer never comes. The
// audio clock stands in (it is only ever a measurement).
// MEMORY's CPU (src/stellate88/Prof.h): the engine times each part of a block by the page's clock, __s88now: the real
// performance.now where this scope has one, else Date.now (a millisecond clock: true on average over a second of blocks)
const realClock = typeof globalThis.performance !== 'undefined' && typeof globalThis.performance.now === 'function';
const perf = globalThis.performance;
globalThis.__s88now = perf && typeof perf.now === 'function' ? () => perf.now() : Date.now;
const CLOCK = realClock ? 'performance.now' : 'Date.now (1 ms)';
if (typeof globalThis.performance === 'undefined') globalThis.performance = /** @type {any} */ ({ now: () => (typeof currentTime === 'number' ? currentTime : 0) * 1000 });
class S88Processor extends AudioWorkletProcessor {
  /** @param {{ processorOptions: { wasm: ArrayBuffer } }} options */
  constructor(options) {
    super();
    /** @type {S88EngineModule | null} */
    this.m = null;
    /** @type {any[]} */
    this.waiting = [];
    this.disposed = false;
    this.frames = 0;
    this.ticks = 0;
    /** @type {WorkletTiming} */
    this.js = { ms: 0, peak: 0, late: 0, blocks: 0, slow: /** @type {{ cmd: string, ms: number } | null} */ (null) }; // (the whole process(): the engine, the copies, the status; since the last cpu call)
    // MIDI clock in (section 60, ui/clockin.js, loaded before this file): on, it leads the engine as a host's clock does
    this.clock = globalThis.S88ClockIn ? new globalThis.S88ClockIn.ClockIn() : null;
    this.clockOn = false;
    /** @type {number[][]} */
    this.clockQ = [];
    this.port.onmessage = e => {
      if(e.data.type==='dispose'){this.disposed=true;this.waiting=[];this.m=null;this.port.close();return;}
      if(this.m)this.handle(e.data);
      else this.waiting.push(e.data);
    };
    globalThis.S88Engine({ wasmBinary: options.processorOptions.wasm, print() {}, printErr() {} }).then(m => {
      if(this.disposed)return;
      this.m = m;
      m._s88_init(sampleRate, 128);
      this.port.postMessage({ type: 'ready', sampleRate });
      for (const d of this.waiting) this.handle(d);
      this.waiting = [];
    }, err => this.port.postMessage({ type: 'error', message: String(err) }));
  }

  /** a string in the engine's memory (the caller frees it) @param {string} s */
  str(s) {
    const m = /** @type {S88EngineModule} */ (this.m), n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n);
    m.stringToUTF8(s, p, n);
    return p;
  }

  /** a message from the page, once the engine is there @param {any} d */
  handle(d) {
    const m = /** @type {S88EngineModule} */ (this.m);
    if (d.type === 'call') {
      // (a call that throws still answers, so the screen's promise for it never hangs: COMPOSE waits on SMART MIX's)
      let json;
      const a = this.str(d.cmd), b = this.str(JSON.stringify(d.args || []));
      const c0 = globalThis.__s88now();
      try { json = m.UTF8ToString(m._s88_call(a, b)); } catch (e) { json = JSON.stringify({ error: d.cmd + ': ' + String(e && /** @type {any} */ (e).message || e) }); }
      m._free(a); m._free(b);
      { const ms = globalThis.__s88now() - c0; if (ms > (this.js.slow ? this.js.slow.ms : 0)) this.js.slow = { cmd: d.cmd, ms: Math.round(ms) }; } // (a call answered between blocks holds the sound up: the slowest since the last cpu call, by name)
      if (d.cmd === 'cpu') { // (the worklet's own part: its whole process(), the clock, the engine's heap)
        try { const r = JSON.parse(json); r.worklet = this.js; r.clock = CLOCK; r.heap = m.HEAPF32.buffer.byteLength; r.block = 128; json = JSON.stringify(r); } catch (e) { /* the engine's answer as it was */ }
        this.js = { ms: 0, peak: 0, late: 0, blocks: 0, slow: null };
      }
      this.port.postMessage({ type: 'result', id: d.id, json });
    } else if (d.type === 'library' || d.type === 'tables') {
      // (a failure answers, saying why: before, a load that threw (memory refused, as an iPad's Safari may) left the
      // start-up line BUSY for ever)
      let json;
      try {
        const bytes = new Uint8Array(d.bytes), j = this.str(d.json), p = m._malloc(Math.max(1, bytes.length));
        if (!p) throw new Error('no memory for ' + (bytes.length >> 20) + ' MB');
        m.HEAPU8.set(bytes, p);
        const ok = (d.type === 'library' ? m._s88_load_library : m._s88_load_tables)(j, p, bytes.length);
        m._free(j); m._free(p);
        json = ok ? 'true' : 'false';
      } catch (e) { json = JSON.stringify({ error: d.type + ': ' + String(e && /** @type {any} */ (e).message || e) }); }
      this.port.postMessage({ type: 'result', id: d.id, json });
    } else if (d.type === 'card') { // (answers the card's own line of the cards' list, as the engine's `card` call does)
      let json;
      try {
        const bytes = new Uint8Array(d.bytes || new ArrayBuffer(0)), nm = this.str(d.name || 'GM'), j = this.str(d.json || '{}'), p = bytes.length ? m._malloc(bytes.length) : 0;
        if (bytes.length && !p) throw new Error('no memory for ' + (bytes.length >> 20) + ' MB');
        if (p) m.HEAPU8.set(bytes, p);
        m._s88_load_card(nm, j, p, bytes.length);
        m._free(nm); m._free(j); if (p) m._free(p);
        const a = this.str('cards'), b = this.str('[]'), all = JSON.parse(m.UTF8ToString(m._s88_call(a, b)));
        m._free(a); m._free(b);
        json = JSON.stringify(all[d.name] || { in: false });
      } catch (e) { json = JSON.stringify({ error: 'card: ' + String(e && /** @type {any} */ (e).message || e) }); }
      this.port.postMessage({ type: 'result', id: d.id, json });
    } else if (d.type === 'takePart') { // (a take in floating point, a part of its frames out, 44.12; none: null)
      const p = m._s88_take_part ? m._s88_take_part(d.take | 0, d.k | 0) >> 2 : 0, x = p ? m.HEAPF32.slice(p, p + 131072) : null;
      this.port.postMessage({ type: 'result', id: d.id, json: 'null', data: x }, x ? [x.buffer] : []);
    } else if (d.type === 'takePut') { // (and in: its id, or -1)
      const x = d.data, p = m._malloc(Math.max(4, x.length * 4)), j = this.str(JSON.stringify(d.meta || {})); let id = -1;
      if (p) { m.HEAPF32.set(x, p >> 2); id = m._s88_take_put(d.take | 0, j, p, x.length >> 1); m._free(p); }
      m._free(j);
      this.port.postMessage({ type: 'result', id: d.id, json: String(id) });
    } else if (d.type === 'midi') {
      m._s88_midi(0, d.status | 0, d.d1 | 0, d.d2 | 0);
    } else if (d.type === 'clock') {
      if (d.on !== undefined) { this.clockOn = !!d.on && !!this.clock; if (this.clock) this.clock.reset(); this.clockQ = []; if (!this.clockOn && m._s88_host_clock) m._s88_host_clock(0, 0, 0, 0); }
      if (this.clockOn && Array.isArray(d.msgs)) for (const x of d.msgs) this.clockQ.push(x);
    }
  }

  /** @param {Float32Array[][]} inputs @param {Float32Array[][]} outputs */
  process(inputs, outputs) {
    if(this.disposed)return false;
    const m = this.m, out = outputs[0];
    if (!m || !out || !out[0]) return true;
    const n = out[0].length, t0 = globalThis.__s88now();
    // the microphone, when the page has connected it (section 44: the AUDIO track's recorder); mono is both sides
    const inp = inputs && inputs[0];
    if (m._s88_input) {
      if (inp && inp[0] && inp[0].length === n) {
        const l = m._s88_in_left() >> 2, r = m._s88_in_right() >> 2;
        m.HEAPF32.set(inp[0], l); m.HEAPF32.set(inp[1] || inp[0], r);
        m._s88_input(1);
      } else m._s88_input(0);
    }
    if (this.clockOn && this.clock && m._s88_host_clock) { // (the ticks due by this block's end, then where the clock says it is)
      const C = this.clock, end = currentFrame + n;
      this.clockQ.sort((a, b) => a[3] - b[3]);
      while (this.clockQ.length && this.clockQ[0][3] < end) { const x = /** @type {number[]} */ (this.clockQ.shift()); C.message(x[0], x[1], x[2], x[3] / sampleRate); }
      const h = C.advance(currentFrame / sampleRate);
      m._s88_host_clock(h.valid ? 1 : 0, h.playing ? 1 : 0, h.bpm, h.pos);
    }
    m._s88_process(n);
    if (m._s88_midi_out) { // MIDI out (section 60): the block's, to the page, which sends each at its frame
      const k = m._s88_midi_out();
      if (k > 0) { const p = m._s88_midi_out_data() >> 2; this.port.postMessage({ type: 'midiout', frame: currentFrame, ev: m.HEAP32.slice(p, p + 3 * k) }); }
    }
    const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
    out[0].set(m.HEAPF32.subarray(l, l + n));
    if (out[1]) out[1].set(m.HEAPF32.subarray(r, r + n));
    this.frames += n;
    if (this.frames >= sampleRate / 30) { // the status, as the plugin's editor sends it; the tape's picture every so often
      this.frames = 0;
      const json = m.UTF8ToString(m._s88_status(++this.ticks % 8 === 0 ? 1 : 0));
      this.port.postMessage({ type: 'status', json });
      if (this.clockOn && this.clock) { const c = this.clock.state(currentFrame / sampleRate); this.port.postMessage({ type: 'clockin', lock: c.lock, bpm: c.bpm, playing: c.playing }); }
    }
    const ms = globalThis.__s88now() - t0, J = this.js;
    J.ms += ms; J.blocks++; if (ms > J.peak) J.peak = ms; if (ms > n * 1000 / sampleRate + (realClock ? 0 : 1)) J.late++; // (a millisecond clock: late only by more than its grain)
    return true;
  }
}
registerProcessor('s88', S88Processor);
