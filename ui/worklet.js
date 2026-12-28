// STELLATE 88 in the browser: the engine (s88engine.js + .wasm, the same C++ as the plugin) in an AudioWorklet.
// ui/web-backend.js loads s88engine.js and then this file into the worklet (one global scope), hands over the
// .wasm, compiled, in processorOptions, and talks over the port (postMessage only: no SharedArrayBuffer, so it works
// from a plain static server and inside a claude.ai artifact).
//   main -> worklet: {type: 'call', id, cmd, args}  {type: 'library' | 'tables', id, json, bytes}  {type: 'midi', status, d1, d2}
//                    {type: 'card', id, name, json, bytes}: a card of samples put in (no bytes: taken out; THE GM CARD, section 58)
//                    (bytes, in these three: the file's, or the number of them alone, and then the engine says what it wants of it)
//                    {type: 'pieces', list: [[id, bytes or null], ...]}: what it wanted  {type: 'settled', id}: answered when it lacks none
//                    {type: 'clock', on?, msgs?: [[status, d1, d2, frame]]}: MIDI clock in (section 60; on: it leads)
//   worklet -> main: {type: 'ready'}  {type: 'result', id, json}  {type: 'spent', list}: the buffers of what was put in, done with
//                    {type: 'need', list: [[id, file, at, bytes], ...]}: pieces of the files the song reads (src/stellate88/Pieces.h)
//                    {type: 'status', text, wall, behind}: about 30 a second, its JSON's bytes; the wall's clock here, and the least the sound was
//                    behind it since the last, both in seconds (ui/sound-buffer.js counts the gaps from them)
//                    {type: 'heard', tracks}: a rehearsal's (ui/rehearsal.js), in place of the status: the tracks that have sounded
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
// PLAY waits for the sounds that are on their way, and what is said to the transport after it waits behind it. Notes played by hand
// and the knobs do not wait. Two seconds at most: then it plays with what it has
const STARTS = /^(play|launchScene|settled)$/, AFTER = /^(stop|locate|transport|queuePattern)$/, WAITS = 2;
const SWEEPS = 16; // (blocks: how long the engine takes to go, 45 ms)
const TURN = { type: 'turn' }; // (one, always the same: process() makes nothing)
/** With the sound asleep, as it is before the first press, no block comes to see the page's flag. The flag can wake this thread
 *  itself, where the browser has waitAsync; and a wait that runs out is the pause between two steps. (What waits here must not be what
 *  keeps the processor.) @param {WeakRef<S88Processor>} its @param {Int32Array | null} over */
async function awaitEnd(its, over) {
  const wait = /** @type {any} */ (Atomics).waitAsync;
  if (!over || !wait) return;
  await wait(over, 0, 0).value;
  if (!Atomics.load(over, 0)) return; // (woken because this engine is done with, and its page stays)
  while (its.deref()?.part()) await wait(over, 1, 0, 2).value;
}
class S88Processor extends AudioWorkletProcessor {
  /** @param {{ processorOptions: { words: Record<string,string>, program: WebAssembly.Module, rehearsal?: Rehearsal, over?: SharedArrayBuffer, memory?: number, turns?: boolean } }} options */
  constructor({ processorOptions: said }) {
    super();
    this.words = said.words;
    /** @type {S88EngineModule | null} */
    this.m = null;
    /** @type {any[]} */
    this.waiting = [];
    /** @type {EnginePieces | null} */
    this.pieces = null;
    this.due = /** @type {Set<number>} */ (new Set()); // (the pieces asked for)
    this.held = /** @type {any[]} */ ([]); // (a PLAY that waits for them, and what came after it)
    this.again = /** @type {any[]} */ ([]); // (the commands that read them, to be given again)
    this.until = 0; // (and the time they wait to)
    this.disposed = false;
    this.frames = 0;
    this.ticks = 0;
    this.behind = Infinity;
    // The engine's chores (its status: a song that a recorded note changes is made again there) are done between two blocks, in a turn
    // of their own, never in process(), which allocates nothing. A worklet has no timer and no MessageChannel, so the page sends the
    // word back (turns: this one's page does). One that is not played as it is made does them where it is
    this.owed = false; // (asked for, and not done yet)
    this.wall = 0;
    this.turns = !!said.turns;
    this.sweeps = 0;
    this.dust = /** @type {Uint8Array | null} */ (null);
    /** shared with the page: [the page is going, the engine is let go] */
    this.over = said.over ? new Int32Array(said.over) : null;
    void awaitEnd(new WeakRef(this), this.over);
    /** @type {(Rehearsal & { from: number, done: number, heard: Set<number> }) | null} */
    this.rehearsal = said.rehearsal ? { ...said.rehearsal, from: 0, done: 0, heard: new Set() } : null;
    /** @type {WorkletTiming} */
    this.js = { ms: 0, peak: 0, late: 0, blocks: 0, slow: /** @type {{ cmd: string, ms: number } | null} */ (null) }; // (the whole process(): the engine, the copies, the status; since the last cpu call)
    // MIDI clock in (section 60, ui/clockin.js, loaded before this file): on, it leads the engine as a host's clock does
    this.clock = globalThis.S88ClockIn ? new globalThis.S88ClockIn.ClockIn() : null;
    this.clockOn = false;
    /** @type {number[][]} */
    this.clockQ = [];
    // Engine taps (src/stellate88/Taps.h): zero work when tapActive === 0.
    this.tapActive = 0;
    this.tapFrames = 0;

    /** @type {Int32Array | null} */
    this.tapSabHdr = null;
    /** @type {Uint8Array | null} */
    this.tapSabData = null;
    this.tapSabSlotBytes = 0;
    this.tapSabSeq = 0;
    /** @type {{type:string, buf:ArrayBuffer, bytes:Uint8Array, len:number}[]} */
    this.tapPool = [];
    /** @type {ArrayBuffer[]} */
    this.tapTransfer = [];
    this.port.onmessage = e => {
      if(e.data.type==='dispose'){this.letGo();if(this.over)Atomics.notify(this.over,0);return;}
      if(e.data.type==='turn'){this.owed=false;if(this.m)this.tidy();return;}
      if(this.m)try{this.take(e.data);}catch(x){/** @type {any} */ (globalThis).S88Faults?.post(this.port,x,'the engine\'s '+(e.data.cmd||e.data.type));throw x;}
      else this.waiting.push(e.data);
    };
    globalThis.S88Engine.of(said.program, { print() {}, printErr() {} }).then(m => {
      if(this.disposed)return;
      this.m = m;
      if (said.memory) m._s88_heap_top?.(said.memory * 1048576);
      m._s88_init(sampleRate, 128);
      if (globalThis.S88Engine.pieces) this.pieces = globalThis.S88Engine.pieces(m);
      this.port.postMessage({ type: 'ready', sampleRate });
      for (const d of this.waiting) this.take(d);
      this.waiting = [];
    }, err => { /** @type {any} */ (globalThis).S88Faults?.post(this.port, err, 'the engine did not start'); this.port.postMessage({ type: 'error', message: String(err) }); });
  }

  /** the engine and all its memory let go. Safari keeps the worklet of a page that is gone, with whatever it still holds */
  letGo() {
    this.disposed = true;
    this.waiting = this.held = this.again = this.tapPool = this.tapTransfer = this.clockQ = [];
    this.m = this.pieces = this.rehearsal = this.clock = this.tapSabHdr = this.tapSabData = null;
    this.port.onmessage = null; // (with a listener, and open, it would keep this)
    this.port.close();
  }

  /** short-lived memory asked for, so that the browser clears up now, while this thread still runs: what is let go is given back only
   *  then, and never once the thread has ended @param {number} n */
  sweep(n) {
    for (let i = 0; i < n; ++i) this.dust = new Uint8Array(4 << 20);
    this.dust = null;
  }

  /** One step of the end, when the page has said that it is going: the engine is let go, and the last step answers the page
   *  (ui/web-backend.js, farewell) @returns {boolean} whether there are more */
  part() {
    const over = /** @type {Int32Array} */ (this.over);
    if (this.sweeps >= SWEEPS) return false;
    if (!this.sweeps) this.letGo();
    this.sweep(8);
    if (++this.sweeps < SWEEPS) return true;
    Atomics.store(over, 1, 1);
    return false;
  }

  /** a string in the engine's memory (the caller frees it) @param {string} s */
  str(s) {
    const m = /** @type {S88EngineModule} */ (this.m), n = m.lengthBytesUTF8(s) + 1; let p = m._malloc(n);
    if (!p && m._s88_heap_ask?.(n)) p = m._malloc(n); // (a song that needs more memory than there is)
    if (!p) throw new Error(this.words.memory); // (place 0 is not free)
    m.stringToUTF8(s, p, n);
    return p;
  }

  /** a command to the engine, its answer let go @param {string} cmd @param {...unknown} args */
  tell(cmd, ...args) {
    const m = /** @type {S88EngineModule} */ (this.m), a = this.str(cmd), b = this.str(JSON.stringify(args));
    m._s88_call(a, b); m._free(a); m._free(b);
  }

  /** A rehearsal's block, before it is made: every sound struck once and let go, then the song. false: its time is up (a page cannot
   *  stop an offline context, so it stops itself) @param {number} n */
  rehearse(n) {
    const R = /** @type {NonNullable<S88Processor['rehearsal']>} */ (this.rehearsal), now = globalThis.__s88now(), held = 0.25 * sampleRate;
    if (!R.done) { R.from = now; for (const [t, key] of R.strikes) this.tell('noteOn', t, key, 100); }
    if (R.done < held && R.done + n >= held) { for (const [t, key] of R.strikes) this.tell('noteOff', t, key); this.tell('play'); }
    R.done += n;
    return now - R.from <= R.ms;
  }

  /** a message from the page, once the engine is there: now, or when the sounds have come @param {any} d */
  take(d) {
    if (d.type === 'pieces') return this.come(d.list);
    const what = d.type === 'call' ? d.cmd : d.type;
    if (this.due.size && STARTS.test(what) || this.held.length && AFTER.test(what)) { this.held.push(d); return; }
    this.handle(d);
    this.want();
  }

  /** what the engine lacks, asked for */
  want() {
    const list = this.pieces && !this.rehearsal ? this.pieces.need() : [];
    if (!list.length) return;
    if (!this.due.size) this.until = currentTime + WAITS;
    for (const [id] of list) this.due.add(id);
    this.port.postMessage({ type: 'need', list });
  }

  /** the pieces that have come, put in (null: one that cannot), and then what waited for them @param {[number, ArrayBuffer | null][]} list */
  come(list) {
    const P = /** @type {EnginePieces} */ (this.pieces);
    for (const [id, b] of list) { P.put(id, b && new Uint8Array(b)); this.due.delete(id); }
    this.back(list.map(x => x[1]));
    P.done();
    this.want();
    if (!this.due.size) this.goOn();
  }
  /** What was put into the engine goes back to the page, which clears up as it works. This thread makes so little that its own heap
   *  may keep them for as long as the page is open @param {(ArrayBuffer | null)[]} bufs */
  back(bufs) {
    const list = /** @type {ArrayBuffer[]} */ (bufs.filter(b => b && b.byteLength));
    if (list.length) this.port.postMessage({ type: 'spent', list }, list);
  }
  goOn() {
    const held = [...this.again, ...this.held]; this.again = []; this.held = []; this.due.clear();
    for (const d of held) this.take(d);
  }

  /** @param {any} d */
  handle(d) {
    const m = /** @type {S88EngineModule} */ (this.m);
    if (d.type === 'call') {
      // (a call that throws still answers, so the screen's promise for it never hangs: COMPOSE waits on SMART MIX's)
      let json, a = 0, b = 0;
      const c0 = globalThis.__s88now();
      try { a = this.str(d.cmd); b = this.str(JSON.stringify(d.args || [])); json = m.UTF8ToString(m._s88_call(a, b)); } catch (e) { /** @type {any} */ (globalThis).S88Faults?.post(this.port, e, 'the engine\'s ' + d.cmd); json = JSON.stringify({ told: true, error: d.cmd + ': ' + String(e && /** @type {any} */ (e).message || e) }); }
      m._free(a); m._free(b);
      if (this.pieces && this.pieces.lacked() && (d.tries = (d.tries || 0) + 1) < 3) { // (it reads a sound that is not here: given again when that is)
        this.want();
        if (this.due.size) { this.again.push(d); return; }
      }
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
        if (typeof d.bytes === 'number') json = String(/** @type {EnginePieces} */ (this.pieces).list(d.type, d.json, d.bytes));
        else {
          const bytes = new Uint8Array(d.bytes), j = this.str(d.json), p = m._malloc(Math.max(1, bytes.length));
          if (!p) throw new Error(this.words.size.replace('%s', String(bytes.length >> 20)));
          m.HEAPU8.set(bytes, p);
          const ok = (d.type === 'library' ? m._s88_load_library : m._s88_load_tables)(j, p, bytes.length);
          m._free(j); m._free(p);
          json = ok ? 'true' : 'false';
          this.back([d.bytes]);
        }
      } catch (e) { /** @type {any} */ (globalThis).S88Faults?.post(this.port, e, 'the engine\'s ' + d.type); json = JSON.stringify({ told: true, error: d.type + ': ' + String(e && /** @type {any} */ (e).message || e) }); }
      this.port.postMessage({ type: 'result', id: d.id, json });
    } else if (d.type === 'card') { // (answers the card's own line of the cards' list, as the engine's `card` call does)
      let json;
      try {
        const alone = typeof d.bytes === 'number', size = alone ? d.bytes : d.bytes ? d.bytes.byteLength : 0;
        const nm = this.str(d.name || 'GM'), j = this.str(d.json || '{}'), p = size && !alone ? m._malloc(size) : 0;
        if (size && !alone && !p) throw new Error(this.words.size.replace('%s', String(size >> 20)));
        if (p) { m.HEAPU8.set(new Uint8Array(d.bytes), p); this.back([d.bytes]); }
        const took = m._s88_load_card(nm, j, p, size); // (a card the engine refuses is not in, whatever its name)
        m._free(nm); m._free(j); if (p) m._free(p);
        const a = this.str('cards'), b = this.str('[]'), all = JSON.parse(m.UTF8ToString(m._s88_call(a, b)));
        m._free(a); m._free(b);
        json = JSON.stringify(all[d.name] || { in: !!took });
      } catch (e) { /** @type {any} */ (globalThis).S88Faults?.post(this.port, e, 'the engine\'s card of samples'); json = JSON.stringify({ told: true, error: this.words.card.replace('%s', () => String(e && /** @type {any} */ (e).message || e)) }); }
      this.port.postMessage({ type: 'result', id: d.id, json });
    } else if (d.type === 'settled') {
      this.port.postMessage({ type: 'result', id: d.id, json: 'true' });
    } else if (d.type === 'takePart') { // (a part of a take's frames out, 44.12; none: null)
      const p = m._s88_take_part(d.take | 0, d.k | 0) >> 2, x = p ? m.HEAPF32.slice(p, p + m._s88_take_part_frames(d.take | 0, d.k | 0) * 2) : null;
      this.port.postMessage({ type: 'result', id: d.id, json: 'null', data: x }, x ? [x.buffer] : []);
    } else if (d.type === 'takePut') { // (and in: its id, or -1)
      const x = d.data, p = m._malloc(Math.max(4, x.length * 4)); let id = -1, j = 0;
      try { j = this.str(JSON.stringify(d.meta || {})); } catch (e) { /* (-1) */ }
      if (p && !j) m._free(p);
      else if (p) { m.HEAPF32.set(x, p >> 2); id = m._s88_take_put(d.take | 0, j, p, x.length >> 1); m._free(p); }
      m._free(j);
      this.port.postMessage({ type: 'result', id: d.id, json: String(id) });
      this.back([x.buffer]);
    } else if (d.type === 'midi') {
      m._s88_midi(0, d.status | 0, d.d1 | 0, d.d2 | 0);
    } else if (d.type === 'clock') {
      if (d.on !== undefined) { this.clockOn = !!d.on && !!this.clock; if (this.clock) this.clock.reset(); this.clockQ = []; if (!this.clockOn && m._s88_host_clock) m._s88_host_clock(0, 0, 0, 0); }
      if (this.clockOn && Array.isArray(d.msgs)) for (const x of d.msgs) this.clockQ.push(x);
      if (d.id != null) this.port.postMessage({ type: 'result', id: d.id, json: 'true' });
    } else if (d.type === 'tapSab') {
      if (d.sab) {
        this.tapSabHdr = new Int32Array(d.sab, 0, 16);
        this.tapSabSlotBytes = (d.sab.byteLength - 64) >> 1;
        this.tapSabData = new Uint8Array(d.sab, 64);
        this.tapSabSeq = 0;
      } else { this.tapSabHdr = null; this.tapSabData = null; this.tapSabSlotBytes = 0; }
    } else if (d.type === 'tapPool') {
      if (Array.isArray(d.bufs)) for (const b of d.bufs) if (b && b.byteLength) this.tapPool.push({
        type: 'tap', buf: b, bytes: new Uint8Array(b), len: 0,
      });
    } else if (d.type === 'tapReturn') {
      if (d.buf && d.buf.byteLength) this.tapPool.push(d);
    } else if (d.type === 'tapWatch') {
      let ans;
      if (m._s88_tap_watch) {
        const id = m._s88_tap_watch(d.placeKind | 0, d.index | 0, d.slot | 0, d.kind | 0);
        const err = id < 0 && m._s88_tap_error ? m.UTF8ToString(m._s88_tap_error()) : '';
        this.tapActive = m._s88_tap_active ? m._s88_tap_active() : (id >= 0 ? this.tapActive + 1 : this.tapActive);
        if (this.tapSabHdr) Atomics.store(this.tapSabHdr, 3, this.tapActive);
        ans = err ? { id, error: err } : { id };
      } else {
        ans = { id: -1, error: this.words.taps };
      }
      this.port.postMessage({ type: 'result', id: d.id, json: JSON.stringify(ans) });
    } else if (d.type === 'tapStop') {
      let ok = false;
      if (m._s88_tap_stop) {
        ok = !!m._s88_tap_stop(d.tapId | 0);
        this.tapActive = m._s88_tap_active ? m._s88_tap_active() : Math.max(0, this.tapActive - (ok ? 1 : 0));
        if (this.tapActive === 0) { this.tapFrames = 0; }
        if (this.tapSabHdr) Atomics.store(this.tapSabHdr, 3, this.tapActive);
      }
      if (d.id != null) this.port.postMessage({ type: 'result', id: d.id, json: ok ? 'true' : 'false' });
    }
  }

  /** the engine's chores, and how it stands, to the page */
  tidy() {
    const m = /** @type {S88EngineModule} */ (this.m);
    if (this.due.size && currentTime > this.until) this.goOn(); // (the page did not bring them)
    const p = m._s88_status(++this.ticks % 8 === 0 ? 1 : 0), R = this.rehearsal;
    if (R) { // (nobody looks at it: only which tracks have sounded)
      const before = R.heard.size; JSON.parse(m.UTF8ToString(p)).meters.forEach((/** @type {number} */ x, /** @type {number} */ t) => { if (x > 0) R.heard.add(t); });
      if (R.heard.size > before) this.port.postMessage({ type: 'heard', tracks: [...R.heard] });
      return;
    }
    this.want(); // (a song that the engine makes itself, as the loops and the scenes do)
    // (its bytes, given away: 30 strings a second would stay here, as in back())
    const text = m.HEAPU8.slice(p, m.HEAPU8.indexOf(0, p));
    this.port.postMessage({ type: 'status', text, wall: this.wall, behind: this.behind }, [text.buffer]);
    this.behind = Infinity;
    if (this.clockOn && this.clock) { const c = this.clock.state(currentFrame / sampleRate); this.port.postMessage({ type: 'clockin', lock: c.lock, bpm: c.bpm, playing: c.playing }); }
  }

  /** @param {Float32Array[][]} inputs @param {Float32Array[][]} outputs */
  process(inputs, outputs) {
    if (this.disposed && !(this.over && this.sweeps < SWEEPS && Atomics.load(this.over, 0))) return false;
    if (this.over && Atomics.load(this.over, 0)) { // (the page is going: ui/web-backend.js waits for this answer)
      return this.part();
    }
    const m = this.m, out = outputs[0];
    if (!m || !out || !out[0]) return true;
    const n = out[0].length, t0 = globalThis.__s88now();
    this.behind = Math.min(this.behind, t0 / 1000 - currentTime);
    if (this.rehearsal && !this.rehearse(n)) { this.letGo(); return false; }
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
    if (m._s88_midi_out && !this.rehearsal) { // MIDI out (section 60): the block's, to the page, which sends each at its frame
      const k = m._s88_midi_out();
      if (k > 0) { const p = m._s88_midi_out_data() >> 2; this.port.postMessage({ type: 'midiout', frame: currentFrame, ev: m.HEAP32.slice(p, p + 3 * k) }); }
    }
    const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
    const samples = m.HEAPF32;
    for (let i = 0; i < n; ++i) out[0][i] = samples[l + i];
    if (out[1]) for (let i = 0; i < n; ++i) out[1][i] = samples[r + i];
    if (this.tapActive > 0 && m._s88_tap_pack && m._s88_tap_data) {
      this.tapFrames += 30 * n;
      if (this.tapFrames >= sampleRate) {
        this.tapFrames %= sampleRate;
        // Leave unread hits in the engine until the consumer owns a free buffer.
        const hdr = this.tapSabHdr;
        const ready = hdr ? Atomics.load(hdr, 4) === this.tapSabSeq : this.tapPool.length > 0;
        const len = ready ? m._s88_tap_pack(-1) : 0;
        if (len > 0) {
          const ptr = m._s88_tap_data(), heap = m.HEAPU8;
          if (hdr && this.tapSabData && len <= this.tapSabSlotBytes) {
            const seq = (this.tapSabSeq + 1) | 0;
            const slot = seq & 1, start = slot * this.tapSabSlotBytes;
            for (let i = 0; i < len; ++i) this.tapSabData[start + i] = heap[ptr + i];
            Atomics.store(hdr, 1 + slot, len);
            Atomics.store(hdr, 0, seq);
            this.tapSabSeq = seq;
          } else {
            const packet = this.tapPool.pop();
            if (packet) {
              for (let i = 0; i < len; ++i) packet.bytes[i] = heap[ptr + i];
              packet.len = len;
              packet.type = 'tap';
              this.tapTransfer[0] = packet.buf;
              this.port.postMessage(packet, this.tapTransfer);
            }
          }
        }
      }
    }
    this.frames += n;
    if (this.frames >= sampleRate / 30) { // the status, as the plugin's editor sends it; the tape's picture every so often
      this.frames = 0;
      this.wall = t0 / 1000;
      if (!this.turns) this.tidy();
      else if (!this.owed) { this.owed = true; this.port.postMessage(TURN); }
      if (this.rehearsal) return true;
    }
    const ms = globalThis.__s88now() - t0, J = this.js;
    J.ms += ms; J.blocks++; if (ms > J.peak) J.peak = ms; if (ms > n * 1000 / sampleRate + (realClock ? 0 : 1)) J.late++; // (a millisecond clock: late only by more than its grain)
    return true;
  }
}
registerProcessor('s88', S88Processor);
