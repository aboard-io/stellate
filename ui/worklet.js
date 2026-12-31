// STELLATE 88 in the browser: the engine (s88engine.js + .wasm, the same C++ as the plugin) in an AudioWorklet.
// ui/web-backend.js loads s88engine.js and then this file into the worklet (one global scope), hands over the
// .wasm, compiled, in processorOptions, and talks over the port (postMessage only: no SharedArrayBuffer, so it works
// from a plain static server and inside a claude.ai artifact).
//   main -> worklet: {type: 'call', id, cmd, args}  {type: 'library' | 'tables', id, json, bytes}  {type: 'midi', status, d1, d2}
//                    {type: 'card', id, name, json, bytes}: a card of samples put in (no bytes: taken out; THE GM CARD, section 58)
//                    (bytes, in these three: the file's, or the number of them alone, and then the engine says what it wants of it)
//                    {type: 'pieces', list: [[id, bytes or null, reason?], ...]}: what it wanted  {type: 'settled', id}: answered when it lacks none
//                    {type: 'clock', on?, msgs?: [[status, d1, d2, frame]]}: MIDI clock in (section 60; on: it leads)
//   worklet -> main: {type: 'ready'}  {type: 'result', id, json}  {type: 'spent', list}: the buffers of what was put in, done with
//                    {type: 'need', list: [[id, file, at, bytes], ...]}: pieces of the files the song reads (src/stellate88/Pieces.h)
//                    {type: 'cardStatus', file, why}: a current request completed, with a reason on failure
//                    {type: 'status', text, wall, behind}: about 30 a second, its JSON's bytes; the wall's clock here, and the least the sound was
//                    behind it since the last, both in seconds (ui/sound-buffer.js counts the gaps from them)
//                    With shared memory (the option `status`: ui/status.js) there is no such message: the numbers are written there, and
//                    {type: 'stir'} says that there are some, to a page that sleeps. Without it, and with the option `numbers`, the same
//                    message has `words` in place of `text`, and comes only when something has changed. {type: 'glitches', ...}: what went wrong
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
// Wait for cards before the first attack, with the same deadline as samples.
// Keep releases behind their attacks even when a request times out.
const STARTS = /^(play|launchScene|settled)$/, AFTER = /^(stop|locate|transport|queuePattern)$/, WAITS = 2;
const SONG = /^(setSong|replaceSong|backToOwn|restoreSong)$/;
const EDIT = /^(editSong|setValues|gmProgram)$/;
const HANDS = /^(noteOn|noteOff|liveNoteOn|liveNoteOff|keyIn|midi|say|allOff|allOffSoft)$/;
const SWEEPS = 16; // (blocks: how long the engine takes to go, 45 ms)
// REST (docs/REST.md): after so many seconds of silence with nothing told, the engine is asked whether it would do anything by itself. If not
// it is left alone, and whatever is told next wakes it before the next block. Silence is what is under -114 dB; no echo waits that long
const SILENT = 2e-6, RESTS = 10;
const STIR = { type: 'stir' }, BELL = 6; // (in the status's shared memory: ui/status.js has the rest)
const ASLEEP = { type: 'asleep' };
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
/** The chores, in a turn of their own between two blocks, with nobody's help: process() rings, and the wait that it ends goes on once
 *  process() is done. (As above, what waits does not keep the processor.) @param {WeakRef<S88Processor>} its @param {Int32Array} H */
async function awaitBell(its, H) {
  for (let rung = Atomics.load(H, BELL); ;) {
    await /** @type {any} */ (Atomics).waitAsync(H, BELL, rung).value;
    const p = its.deref();
    if (!p || p.disposed) return;
    rung = Atomics.load(H, BELL);
    p.owed = false;
    if (p.m) try { p.tidy(); } catch (e) { /** @type {any} */ (globalThis).S88Faults?.post(p.port, e, 'the engine\'s chores'); }
  }
}
// One abrupt step makes two opposite second differences. Compare the pair
// with the 48 on each side, including across a block boundary. A fifth of
// full scale rules out small ticks. A regular edge (saw, square) gets time
// to repeat before we tell the page.
class StepMeter {
  diff = new Float32Array(128);
  level = new Float32Array(128);
  n = 0; last = 0; slope = 0;
  edge = 0; at = -Infinity; pending = 0; worst = 0; count = 0;
  pendingWall = 0; wall = 0;

  reset() {
    this.n = this.last = this.slope = this.pending = this.count = this.worst = 0;
    this.at = -Infinity;
  }

  /** @param {Float32Array} samples @param {number} wait
   *  @param {number} wall @param {number} budget */
  scan(samples, wait, wall, budget) {
    let n = this.n, last = this.last, slope = this.slope, peak = 0;
    const d = this.diff, x = this.level;
    this.worst = this.count = 0;
    for (let i = 0; i < samples.length; ++i, ++n) {
      const y = samples[i], change = y - last;
      peak = Math.max(peak, Math.abs(y));
      x[n & 127] = y;
      d[n & 127] = change - slope;
      last = y; slope = change;
      const k = n - 49, a = d[k & 127];
      if (Math.abs(a) < 0.2 || k < 50) continue;
      const b = d[(k + 1) & 127];
      if (Math.abs(b) < .2 || a * b >= 0 || Math.abs(a + b) > Math.abs(a) / 6) continue;
      const size = Math.min(Math.abs(a), Math.abs(b));
      let left = 0, right = 0, j = 1;
      for (; j <= 48; ++j) {
        if (12 * Math.abs(d[(k - j) & 127]) > size ||
            12 * Math.abs(d[(k + 1 + j) & 127]) > size) break;
        left = Math.max(left, Math.abs(x[(k - j) & 127]));
        right = Math.max(right, Math.abs(x[(k + j) & 127]));
      }
      if (j <= 48 || left < .005 || right < .005) continue;
      const repeats = n - this.at <= wait && Math.abs(size - this.edge) < size * .15;
      if (!repeats) this.flush();
      this.pending = repeats ? 0 : size;
      this.pendingWall = wall + (i - 49) * budget / samples.length;
      this.at = n;
      this.edge = size;
    }
    if (n - this.at > wait) this.flush();
    this.n = n; this.last = last; this.slope = slope;
    return peak;
  }

  flush() {
    if (this.pending) {
      ++this.count;
      if (this.pending > this.worst) {
        this.worst = this.pending;
        this.wall = this.pendingWall;
      }
      this.pending = 0;
    }
  }
}

class Glitch {
  count = 0; amount = 0; wall = 0; blocks = 0; call = ''; callMs = 0;
  /** @param {number} amount @param {number} wall */
  add(amount, wall, blocks = 0, count = 1) {
    this.count += count;
    if (amount < this.amount) return false;
    this.amount = amount; this.wall = wall; this.blocks = blocks;
    return true;
  }
}

// All times here are ms. Only report() makes objects, between blocks.
class GlitchMeter {
  gap = new Glitch(); slow = new Glitch();
  silence = new Glitch(); jump = new Glitch(); dry = new Glitch(); // (dry: none was ready, ui/sound-ahead.js)
  left = new StepMeter(); right = new StepMeter();
  blocks = 0; total = 0; peak = 0; sent = -Infinity;
  run = 0; call = ''; callMs = 0; playing = false;
  loud = false; zeros = 0; since = 0;
  last = -Infinity; start = 0; end = 0; low = Infinity;
  base = NaN; rise = 0; where = 0; before = 0;
  hidden = false;

  /** @param {number} rate */
  constructor(rate) {
    this.budget = this.most = 128000 / rate; // (most: what a block may take, which is more where the sound is made ahead)
    this.wait = .03 * rate;
  }

  reset() {
    this.last = -Infinity;
    this.call = ''; this.callMs = 0;
    this.loud = false;
    this.zeros = this.run = 0;
    this.left.reset(); this.right.reset();
  }

  /** The least delay in a window tracks the clocks even when blocks
   *  come in bursts. Move the floor with drift, freeze it for a rise.
   *  @param {number} wall @param {number} audio */
  clock(wall, audio) {
    if (wall - this.last > 500 || wall < this.last) {
      if (this.last !== -Infinity) this.reset();
      this.start = audio + 1000;
      this.end = this.start + 250;
      this.base = NaN; this.low = Infinity; this.rise = 0;
    }
    this.last = wall;
    if (audio < this.start || this.hidden) return;
    const delay = wall - audio;
    this.low = Math.min(this.low, delay);
    if (delay - this.base <= 3 || !Number.isFinite(this.base)) this.before = wall;
    if (audio < this.end) return;
    const by = this.low - this.base;
    if (by > 3 && !this.rise) {
      this.rise = by; this.where = this.before;
    } else {
      if (by > 3) this.gap.add(Math.min(by, this.rise), this.where);
      this.base = by > 0 && by <= 3 ? this.base + by * .25 : this.low;
      this.rise = 0;
    }
    this.low = Infinity; this.end += 250;
  }

  /** @param {number} wall @param {number} ms */
  time(wall, ms) {
    this.total += ms; ++this.blocks;
    this.peak = Math.max(ms, this.peak);
    if (ms > this.most) {
      const s = this.slow;
      const blocks = Math.max(s.blocks, ++this.run);
      if (s.add(ms, wall, blocks)) {
        s.call = this.call; s.callMs = this.callMs;
      }
      s.blocks = blocks;
    } else this.run = 0;
    this.call = ''; this.callMs = 0;
  }

  /** @param {number} wall @param {Float32Array} l @param {Float32Array} r
   *  @param {boolean} sound */
  mix(wall, l, r, sound) {
    let peak = 0;
    if (sound) {
      peak = Math.max(this.left.scan(l, this.wait, wall, this.budget),
        this.right.scan(r, this.wait, wall, this.budget));
    }
    if (!peak || !Number.isFinite(peak)) {
      if (!this.zeros) this.since = wall;
      if (sound || !this.zeros) { this.left.reset(); this.right.reset(); }
      ++this.zeros;
    } else {
      const loud = peak >= .02;
      if (this.playing && this.loud && this.zeros && loud)
        this.silence.add(this.zeros * this.budget, this.since, this.zeros);
      this.zeros = 0; this.loud = loud && this.playing;
      const count = Math.max(this.left.count, this.right.count);
      if (count) {
        const step = this.left.worst > this.right.worst ? this.left : this.right;
        this.jump.add(step.worst, step.wall, 0, count);
      }
    }
    if (!this.playing) this.loud = false;
  }

  /** @param {number} wall */
  report(wall) {
    if ((wall >= this.sent && wall - this.sent < 1000) || !this.blocks) return;
    this.sent = wall;
    const avg = this.total / this.blocks, peak = this.peak;
    this.total = this.peak = this.blocks = 0;
    if (!(this.gap.count || this.slow.count || this.jump.count || this.silence.count || this.dry.count)) return;
    const items = [];
    for (const kind of /** @type {const} */ (['gap', 'dry', 'slow', 'silence', 'jump'])) {
      if (this[kind].count) {
        items.push({ kind, ...this[kind] });
        this[kind].count = this[kind].amount = this[kind].blocks = 0;
      }
    }
    return { avg, peak, items };
  }
}

class S88Processor extends AudioWorkletProcessor {
  /** @param {{ processorOptions: { program: WebAssembly.Module, rehearsal?: Rehearsal, over?: SharedArrayBuffer, status?: SharedArrayBuffer, numbers?: boolean, memory?: number, turns?: boolean, ahead?: boolean } }} options */
  constructor({ processorOptions: said }) {
    super();
    /** @type {S88EngineModule | null} */
    this.m = null;
    /** @type {any[]} */
    this.waiting = [];
    /** @type {EnginePieces | null} */
    this.pieces = null;
    /** @type {{ type?: string; cmd?: string; args?: unknown[]; id?: number; atFrame?: number; scheduled?: boolean; release?: boolean; status?: number; d2?: number }[]} */
    this.replay = [];
    /** @type {Map<number, string>} */
    this.cards = new Map();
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
    // word back. The ahead worker services the same request between blocks in its own loop.
    this.owed = false; // (asked for, and not done yet)
    this.statusDue = false;
    this.wall = 0;
    this.turns = !!said.turns;
    // Only the main output has a page to take the log.
    this.ahead = !!said.ahead; // (made ahead, in a worker: ui/sound-ahead.js, which has the audio's own clock)
    this.meter = (this.turns || this.ahead) && !said.rehearsal ? new GlitchMeter(sampleRate) : null;
    this.dueWall = 0;
    // The status as numbers (ui/status.js): through shared memory, or in a message of its own when there is something new
    this.ring = said.status ? /** @type {any} */ (globalThis).S88Status.ring(said.status) : null;
    this.numbers = !!said.status || !!said.numbers;
    this.block = 0; // (made ahead: which block of sound this is)
    this.quiet = 0; // (blocks of silence since the last thing told)
    this.asleep = false;
    this.bell = this.turns && this.ring && typeof /** @type {any} */ (Atomics).waitAsync === 'function' ? this.ring.H : null;
    if (this.bell) void awaitBell(new WeakRef(this), this.bell);
    this.sweeps = 0;
    this.dust = /** @type {Uint8Array | null} */ (null);
    /** shared with the page: [the page is going, the engine is let go] */
    this.over = said.over ? new Int32Array(said.over) : null;
    void awaitEnd(new WeakRef(this), this.over);
    /** @type {(Rehearsal & { from: number, done: number, released: boolean, heard: Set<number> }) | null} */
    this.rehearsal = said.rehearsal ? { ...said.rehearsal, from: 0, done: 0, released: false, heard: new Set() } : null;
    /** @type {WorkletTiming} */
    this.js = { ms: 0, peak: 0, late: 0, blocks: 0, slow: /** @type {{ cmd: string, ms: number } | null} */ (null) }; // (the whole process(): the engine, the copies, the status; since the last cpu call)
    // MIDI clock in (section 60, ui/clockin.js, loaded before this file): on, it leads the engine as a host's clock does
    this.clock = globalThis.S88ClockIn ? new globalThis.S88ClockIn.ClockIn() : null;
    this.clockOn = false;
    this.clockState = { valid: false, playing: false, bpm: 0, pos: 0 };
    this.clockHead = 0;
    // postMessage snapshots the packet before returning. Prebuild an exact
    // view for every Engine::maxMidiOut count, sharing power-of-two buffers
    // so a single tick never causes a whole maximum block to be cloned.
    this.midiOut = { type: 'midiout', frame: 0, ev: new Int32Array(0) };
    this.events = [this.midiOut.ev];
    let storage = new Int32Array(3);
    for (let k = 1; k <= 1024; ++k) {
      if (3 * k > storage.length) storage = new Int32Array(2 * storage.length);
      this.events.push(storage.subarray(0, 3 * k));
    }
    /** @type {number[][]} */
    this.clockQ = [];
    // Engine taps (src/stellate88/Taps.h): zero work when tapActive === 0.
    this.tapActive = 0;
    this.tapFrames = 0;
    this.tapDue = false;

    /** @type {Int32Array | null} */
    this.tapSabHdr = null;
    /** @type {Uint8Array | null} */
    this.tapSabData = null;
    this.tapSabSlotBytes = 0;
    this.tapSabSeq = 0;
    /** @type {{type:string, buf:ArrayBuffer, bytes:Uint8Array, len:number}[]} */
    this.tapPool = [];
    /** @type {ArrayBuffer[]} */
    this.tapTransfer = [new ArrayBuffer(0)];
    this.port.onmessage = e => {
      if(e.data.type==='dispose'){this.letGo();if(this.over)Atomics.notify(this.over,0);return;}
      if (e.data.type === 'restart') {
        if (this.meter) { this.meter.reset(); this.meter.hidden = e.data.hidden; }
        return;
      }
      if (e.data.type !== 'turn') this.rouse();
      if (e.data.type === 'turn') {
        this.owed = false;
        if (this.asleep) return; // ASLEEP already reached the page. Status would signal a wake.
        if (this.meter) this.meter.playing = e.data.playing;
        if (this.m) this.tidy();
        return;
      }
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

  /** something is told: the next block is made */
  rouse() {
    this.quiet = 0;
    if (!this.asleep) return;
    this.asleep = false; // a pending turn still owns the next tidy()
    if (this.meter) this.meter.reset();
  }
  /** a silent block more: is it time to rest? @param {S88EngineModule} m */
  drowse(m) {
    if (++this.quiet * 128 < RESTS * sampleRate) return;
    this.quiet -= 100; // (if not now, asked again in a quarter of a second or so)
    if (!m._s88_resting || this.rehearsal || this.clockOn || this.tapActive || this.replay.length || this.due.size || this.held.length || this.again.length || !m._s88_resting()) return;
    this.asleep = true;
    this.statusDue = false;
    if (!this.ring) this.port.postMessage(ASLEEP);
  }

  /** the engine and all its memory let go. Safari keeps the worklet of a page that is gone, with whatever it still holds */
  letGo() {
    this.disposed = true;
    this.tapDue = this.statusDue = false;
    this.waiting.length = this.replay.length = this.held.length = this.again.length = this.tapPool.length = this.tapTransfer.length = this.clockQ.length = this.events.length = 0;
    this.m = this.pieces = this.rehearsal = this.clock = this.tapSabHdr = this.tapSabData = null;
    if (this.bell) { Atomics.add(this.bell, BELL, 1); Atomics.notify(this.bell, BELL); }
    this.ring = this.bell = null;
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
    if (!p) throw new Error('no memory'); // (place 0 is not free)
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
    if (!R.done) R.from = now;
    if (R.done < held && R.done + n >= held) this.frames = sampleRate;
    R.done += n;
    return now - R.from <= R.ms;
  }

  /** a message from the page, once the engine is there: now, or when the sounds have come @param {any} d */
  take(d) {
    if (d.type === 'pieces') return this.come(d.list);
    const what = d.type === 'call' ? d.cmd : d.type;
    // A sample can still be in flight after the last card arrives. Keep
    // releases in order with attacks already waiting for that sample.
    if (((this.cards.size || this.held.some(h => HANDS.test(h.cmd || h.type))) && HANDS.test(what)) ||
        (this.due.size && STARTS.test(what)) || (this.held.length && AFTER.test(what))) {
      d.atFrame = currentFrame;
      this.held.push(d);
      return;
    }
    // New live input supersedes the delay. Finish the older events first
    // so an early release cannot strand a scheduled attack.
    if (this.replay.length) {
      if (what === 'stop') this.cancelReplay();
      else if (HANDS.test(what)) this.dispatch(Infinity);
      else if (STARTS.test(what) || AFTER.test(what)) {
        d.atFrame = this.replay[this.replay.length - 1]?.atFrame ?? currentFrame;
        this.replay.push(d);
        return;
      }
    }
    this.handle(d);
    this.want();
  }

  // Drop future attacks. Dispatch releases for notes already sounding.
  cancelReplay() {
    for (const d of this.replay) {
      if (d.scheduled && (d.release || /^(allOff|allOffSoft)$/.test(d.cmd || ''))) this.handle(d);
      if (!d.scheduled && d.id != null) this.port.postMessage({type:'result', id:d.id, json:'false'});
    }
    this.replay.length = 0;
  }

  /** Reconcile by request ID before allowing any deferred commands to run.
   * @param {string} change
   * @param {readonly [readonly (string | number)[], ...unknown[]][]} edits */
  want(change = '', edits = [], opening = false) {
    const refresh = !!change && this.due.size > 0;
    const list = this.pieces && !this.rehearsal ? this.pieces.need(refresh) : [];
    // Another track can retain this request after the instrument changes.
    // Parameter edits such as a level slider keep the performance.
    // A start waiting for assets and its attacks were requested together
    // for the previous score. A lone live key can follow a same-card edit.
    const queuedStart = SONG.test(change) && this.held.some(d => d.cmd === 'play' || d.cmd === 'launchScene');
    let abandoned = queuedStart || opening || change === 'restoreSong' || change === 'gmProgram';
    if (!abandoned && EDIT.test(change)) abandoned = edits.some(([path]) => {
      if (path[0] !== 'tracks') return false;
      if (path.length <= 2) return true;
      if (path[2] !== 'patch') return false;
      if (path.length === 3) return true;
      return path[3] === 'ops' && (path.length <= 5 || ['engine','inst','type'].includes(String(path[5])));
    });
    if (refresh) {
      const pending = new Set(list.map(p => p[0]));
      for (const id of this.due) if (!pending.has(id)) {
        this.due.delete(id);
        this.cards.delete(id);
        abandoned = true;
      }
    }
    if (abandoned) {
      this.cancelReplay();
      for (const old of this.held) if (old.id != null)
        this.port.postMessage({ type:'result', id:old.id, json:'false' });
      this.held.length = 0;
    }
    const fresh = refresh ? list.filter(p => !this.due.has(p[0])) : list;
    if (!fresh.length) {
      if (refresh && !this.due.size && this.again.length) this.goOn();
      return;
    }
    if (!this.due.size) this.until = currentTime + WAITS;
    for (const [id, file] of fresh) {
      this.due.add(id);
      if (file.startsWith('cards/')) this.cards.set(id, file);
    }
    this.port.postMessage({ type: 'need', list: fresh });
  }

  /** the pieces that have come, put in (null: one that cannot), and then what waited for them @param {[number, ArrayBuffer | null, string?][]} list */
  come(list) {
    const P = /** @type {EnginePieces} */ (this.pieces);
    for (const [id, b, reason] of list) {
      const file = this.cards.get(id);
      const accepted = P.put(id, b && new Uint8Array(b));
      this.due.delete(id);
      this.cards.delete(id);
      // Only acknowledge a current request. A late reply cannot change
      // the message for a timed-out card or its replacement.
      if (file) this.port.postMessage({ type: 'cardStatus', file, why: accepted ? '' : reason || 'Card unavailable' });
    }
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
    // Keep the spacing of a short performance without replaying seconds
    // of history. Accept scheduled commands now, then dispatch by block.
    const hands = held.filter(d => HANDS.test(d.cmd || d.type));
    const first = hands[0]?.atFrame;
    const span = hands[hands.length - 1]?.atFrame - first;
    const scale = span > 0 ? Math.min(1, sampleRate / (4 * span)) : 1;
    let delay = 0, release = 0;
    for (const d of held) {
      if (d.atFrame != null && HANDS.test(d.cmd || d.type)) {
        const midi = d.type === 'midi' ? d.status & 240 : 0;
        const down = /^(noteOn|liveNoteOn)$/.test(d.cmd) || (d.cmd === 'keyIn' && d.args[2] !== 0) ||
          (midi === 144 && d.d2);
        const up = /^(noteOff|liveNoteOff)$/.test(d.cmd) || (d.cmd === 'keyIn' && d.args[2] === 0) ||
          midi === 128 || (midi === 144 && !d.d2);
        delay = Math.max(delay, (d.atFrame - first) * scale, up ? release : 0);
        // Two quick taps can share one input frame. Give each attack
        // time to sound, even if the preceding release was delayed.
        if (down) release = delay + .035 * sampleRate;
        if (delay) {
          d.atFrame = currentFrame + delay;
          d.scheduled = true;
          d.release = up;
          this.replay.push(d);
          if (d.id != null) this.port.postMessage({ type: 'result', id: d.id, json: 'true' });
          continue;
        }
      }
      this.take(d);
    }
  }

  /** @param {number} frame */
  dispatch(frame) {
    while (this.replay.length && (this.replay[0]?.atFrame ?? Infinity) <= frame) this.handle(this.replay.shift());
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
      if (json === 'true' && (SONG.test(d.cmd) || EDIT.test(d.cmd)))
        this.want(d.cmd, d.args?.[0], (d.cmd === 'setSong' || d.cmd === 'replaceSong') && !!d.args?.[1]);
      if (this.pieces && this.pieces.lacked() && (d.tries = (d.tries || 0) + 1) < 3) { // (it reads a sound that is not here: given again when that is)
        this.want();
        if (this.due.size) { this.again.push(d); return; }
      }
      { const ms = globalThis.__s88now() - c0;
        if (this.meter) { this.meter.call = d.cmd; this.meter.callMs = ms; }
        if (ms > (this.js.slow ? this.js.slow.ms : 0))
          this.js.slow = { cmd: d.cmd, ms: Math.round(ms) };
      }
      if (this.rehearsal && d.cmd === 'transport') {
        for (const [t, key] of this.rehearsal.strikes) this.tell('noteOn', t, key, 100);
      }
      if (d.cmd === 'cpu') { // (the worklet's own part: its whole process(), the clock, the engine's heap)
        try { const r = JSON.parse(json); r.worklet = this.js; r.clock = CLOCK; r.heap = m.HEAPF32.buffer.byteLength; r.block = 128; json = JSON.stringify(r); } catch (e) { /* the engine's answer as it was */ }
        this.js = { ms: 0, peak: 0, late: 0, blocks: 0, slow: null };
      }
      if (!d.scheduled) this.port.postMessage({ type: 'result', id: d.id, json });
    } else if (d.type === 'library' || d.type === 'tables') {
      // (a failure answers, saying why: before, a load that threw (memory refused, as an iPad's Safari may) left the
      // start-up line BUSY for ever)
      let json;
      try {
        if (typeof d.bytes === 'number') json = String(/** @type {EnginePieces} */ (this.pieces).list(d.type, d.json, d.bytes));
        else {
          const bytes = new Uint8Array(d.bytes), j = this.str(d.json), p = m._malloc(Math.max(1, bytes.length));
          if (!p) throw new Error('no memory for ' + (bytes.length >> 20) + ' MB');
          m.HEAPU8.set(bytes, p);
          const ok = (d.type === 'library' ? m._s88_load_library : m._s88_load_tables)(j, p, bytes.length);
          m._free(j); m._free(p);
          json = ok ? 'true' : 'false';
          this.back([d.bytes]);
        }
      } catch (e) { /** @type {any} */ (globalThis).S88Faults?.post(this.port, e, 'the engine\'s ' + d.type); json = JSON.stringify({ told: true, error: d.type + ': ' + String(e && /** @type {any} */ (e).message || e) }); }
      this.port.postMessage({ type: 'result', id: d.id, json });
    } else if (d.type === 'card') { // (answers the card's own line of the cards' list, as the engine's `card` call does)
      let json, nm = 0, j = 0, p = 0, a = 0, b = 0;
      try {
        const alone = typeof d.bytes === 'number', size = alone ? d.bytes : d.bytes ? d.bytes.byteLength : 0;
        nm = this.str(d.name || 'GM');
        j = this.str(d.json || '{}');
        if (size && !alone) {
          p = m._malloc(size);
          if (!p && m._s88_heap_ask?.(size)) p = m._malloc(size);
          if (!p) throw new Error('no memory for ' + (size >> 20) + ' MB');
          m.HEAPU8.set(new Uint8Array(d.bytes), p);
          this.back([d.bytes]);
        }
        const took = m._s88_load_card(nm, j, p, size);
        m._free(p);
        p = 0;
        a = this.str('cards');
        b = this.str('[]');
        const all = JSON.parse(m.UTF8ToString(m._s88_call(a, b)));
        json = JSON.stringify(all[d.name] || { in: !!took });
      } catch (e) { /** @type {any} */ (globalThis).S88Faults?.post(this.port, e, 'the engine\'s card of samples'); json = JSON.stringify({ told: true, error: 'card: ' + String(e && /** @type {any} */ (e).message || e) }); }
      finally {
        m._free(nm); m._free(j); m._free(p); m._free(a); m._free(b);
      }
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
      if (d.on !== undefined) { this.clockOn = !!d.on && !!this.clock; if (this.clock) this.clock.reset(); this.clockQ.length = this.clockHead = 0; if (!this.clockOn && m._s88_host_clock) m._s88_host_clock(0, 0, 0, 0); }
      if (this.clockOn && Array.isArray(d.msgs)) {
        // Keep equal-frame messages in arrival order, including across batches.
        const q = this.clockQ;
        if (this.clockHead) { q.splice(0, this.clockHead); this.clockHead = 0; }
        for (const x of d.msgs) q.push(x);
        q.sort((a, b) => a[3] - b[3]);
      }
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
        ans = { id: -1, error: 'Engine taps require a rebuilt WebAssembly module.' };
      }
      this.port.postMessage({ type: 'result', id: d.id, json: JSON.stringify(ans) });
    } else if (d.type === 'tapStop') {
      let ok = false;
      if (m._s88_tap_stop) {
        ok = !!m._s88_tap_stop(d.tapId | 0);
        this.tapActive = m._s88_tap_active ? m._s88_tap_active() : Math.max(0, this.tapActive - (ok ? 1 : 0));
        if (this.tapActive === 0) { this.tapFrames = 0; this.tapDue = false; }
        if (this.tapSabHdr) Atomics.store(this.tapSabHdr, 3, this.tapActive);
      }
      if (d.id != null) this.port.postMessage({ type: 'result', id: d.id, json: ok ? 'true' : 'false' });
    }
  }

  /** Pack watched engine taps between audio blocks (FFT + binary framing never run inside process()). @param {S88EngineModule} m */
  packTaps(m) {
    if (!(this.tapActive > 0 && m._s88_tap_pack && m._s88_tap_data)) return;
    // Leave unread hits in the engine until the consumer owns a free buffer.
    const hdr = this.tapSabHdr;
    const ready = hdr ? Atomics.load(hdr, 4) === this.tapSabSeq : this.tapPool.length > 0;
    const len = ready ? m._s88_tap_pack(-1) : 0;
    if (len <= 0) return;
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

  /** the engine's chores, and how it stands, to the page */
  tidy() {
    const m = /** @type {S88EngineModule} */ (this.m);
    if (this.tapDue) { this.tapDue = false; this.packTaps(m); }
    const R = this.rehearsal;
    if (!this.statusDue && !R) return;
    this.statusDue = false;
    if (this.replay.length) this.dispatch(currentFrame);
    if (this.due.size && currentTime >= this.until) {
      // Retire each card in the engine before replaying queued commands.
      // Ordinary streamed samples can still arrive after playback starts.
      if (this.cards.size) this.come(Array.from(this.cards.keys(), id => [id, null, 'Timed out']));
      if (this.due.size && !this.cards.size) this.goOn();
    }
    const full = ++this.ticks % 8 === 0 && this.quiet * 128 < sampleRate ? 1 : 0; // (the tape's picture, not of a silence that grows)
    if (this.numbers && !R && m._s88_status_numbers) return this.tellNumbers(m, m._s88_status_numbers, full);
    const p = m._s88_status(full);
    if (R) { // (nobody looks at it: only which tracks have sounded)
      if (!R.released && R.done >= sampleRate * .25) {
        R.released = true;
        for (const [t, key] of R.strikes) this.tell('noteOff', t, key);
        this.tell('play');
      }
      const before = R.heard.size; JSON.parse(m.UTF8ToString(p)).meters.forEach((/** @type {number} */ x, /** @type {number} */ t) => { if (x > 0) R.heard.add(t); });
      if (R.heard.size > before) this.port.postMessage({ type: 'heard', tracks: [...R.heard] });
      return;
    }
    this.want(); // (a song that the engine makes itself, as the loops and the scenes do)
    // (its bytes, given away: 30 strings a second would stay here, as in back())
    const text = m.HEAPU8.slice(p, m.HEAPU8.indexOf(0, p));
    const now = this.meter ? globalThis.__s88now() : 0;
    this.port.postMessage({ type: 'status', text, wall: this.wall, behind: this.behind,
      now, due: this.dueWall, glitches: this.meter?.report(now) }, [text.buffer]);
    this.behind = Infinity;
    this.tellClock();
  }

  /** the same, as numbers: what has changed @param {S88EngineModule} m @param {(full: number) => number} said @param {number} full */
  tellNumbers(m, said, full) {
    this.want();
    const ring = this.ring, now = this.meter ? globalThis.__s88now() : 0;
    if (ring) {
      if (this.meter && this.turns) this.meter.playing = ring.plays();
      if (!this.ahead) ring.beat(this.wall, this.behind, now, this.dueWall);
      if (!ring.room()) m._s88_idle(); // (the page has stopped reading: later it is told of all that changed)
      else {
        const p = said(full) >> 2;
        if (p && ring.write(m.HEAP32, p, this.block)) this.port.postMessage(STIR);
      }
      const report = this.meter?.report(now);
      if (report) this.port.postMessage({ type: 'glitches', now, due: this.dueWall, glitches: report });
    } else {
      const p = said(full) >> 2, glitches = this.meter?.report(now);
      if (p || glitches) {
        const words = p ? m.HEAP32.slice(p, p + m.HEAP32[p]) : null;
        this.port.postMessage({ type: 'status', words, wall: this.wall, behind: this.behind, now, due: this.dueWall, glitches }, words ? [words.buffer] : []);
      }
    }
    this.behind = Infinity;
    this.tellClock();
  }
  tellClock() {
    if (this.clockOn && this.clock) { const c = this.clock.state(currentFrame / sampleRate); this.port.postMessage({ type: 'clockin', lock: c.lock, bpm: c.bpm, playing: c.playing }); }
  }

  /** @param {Float32Array[][]} inputs @param {Float32Array[][]} outputs */
  process(inputs, outputs) {
    if (this.disposed) return this.sweeps > 0 && this.sweeps < SWEEPS;
    if (this.over && Atomics.load(this.over, 0)) {
      // awaitEnd does the collection between blocks. Without waitAsync,
      // drop the references and acknowledge directly, without a sweep.
      if (typeof /** @type {any} */ (Atomics).waitAsync === 'function') return true;
      this.letGo();
      Atomics.store(this.over, 1, 1);
      return false;
    }
    const m = this.m, out = outputs[0];
    if (!m || !out || !out[0]) return true;
    const n = out[0].length, inp = inputs && inputs[0];
    if (this.asleep) {
      if (!(inp && inp[0])) { // (what it is given to fill is silent already)
        this.frames += n;
        if (this.frames >= sampleRate / 30) { this.frames = 0; if (this.ring && !this.ahead) this.ring.lives(); }
        return true;
      }
      this.rouse();
    }
    const t0 = globalThis.__s88now();
    const meter = this.meter;
    if (meter && !this.ahead) meter.clock(t0, currentTime * 1000);
    this.behind = Math.min(this.behind, t0 / 1000 - currentTime);
    if (this.rehearsal && !this.rehearse(n)) { this.letGo(); return false; }
    // the microphone, when the page has connected it (section 44: the AUDIO track's recorder); mono is both sides
    if (m._s88_input) {
      if (inp && inp[0] && inp[0].length === n) {
        const h = m.HEAPF32;
        h.set(inp[0], m._s88_in_left() >> 2); h.set(inp[1] || inp[0], m._s88_in_right() >> 2);
        m._s88_input(1);
      } else m._s88_input(0);
    }
    if (this.clockOn && this.clock && m._s88_host_clock) { // (the ticks due by this block's end, then where the clock says it is)
      const C = this.clock, end = currentFrame + n;
      const q = this.clockQ;
      while (this.clockHead < q.length && q[this.clockHead][3] < end) {
        const x = q[this.clockHead++];
        C.message(x[0], x[1], x[2], x[3] / sampleRate);
      }
      const h = C.advance(currentFrame / sampleRate, this.clockState);
      m._s88_host_clock(h.valid ? 1 : 0, h.playing ? 1 : 0, h.bpm, h.pos);
    }
    m._s88_process(n);
    if (m._s88_midi_out && !this.rehearsal) { // MIDI out (section 60): the block's, to the page, which sends each at its frame
      const k = m._s88_midi_out();
      if (k > 0) {
        const p = m._s88_midi_out_data() >> 2, ev = this.events[k];
        for (let i = 0; i < ev.length; ++i) ev[i] = m.HEAP32[p + i];
        this.midiOut.frame = currentFrame;
        this.midiOut.ev = ev;
        this.port.postMessage(this.midiOut);
      }
    }
    const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
    // The heap can move between blocks. Copy from the current one directly.
    const heap = m.HEAPF32, L = out[0], R = out[1];
    let sound = false, loud = false;
    for (let i = 0; i < n; ++i) {
      const a = heap[l + i], b = heap[r + i];
      L[i] = a;
      if (R) R[i] = b;
      if (!loud && (a !== 0 || b !== 0)) {
        sound = true;
        loud = a > SILENT || a < -SILENT || b > SILENT || b < -SILENT;
      }
    }
    if (loud || inp && inp[0]) this.quiet = 0; else this.drowse(m);
    if (meter) meter.mix(t0, out[0], out[1] || out[0], sound);
    if (this.tapActive > 0 && m._s88_tap_pack && m._s88_tap_data) {
      this.tapFrames += 30 * n;
      if (this.tapFrames >= sampleRate) {
        this.tapFrames %= sampleRate;
        this.tapDue = true;
      }
    }
    this.frames += n;
    if (this.frames >= sampleRate / 30) { // the status, as the plugin's editor sends it; the tape's picture every so often
      this.frames = 0;
      this.wall = t0 / 1000;
      // OfflineAudioContext can finish the entire song before the page echoes a turn.
      if (this.rehearsal) { this.tidy(); return true; }
      if (!this.asleep) this.statusDue = true;
    }
    if ((this.statusDue || this.tapDue) && !this.asleep && !this.owed) {
      this.owed = true;
      if (this.statusDue) this.dueWall = t0;
      if (this.bell) { Atomics.add(this.bell, BELL, 1); Atomics.notify(this.bell, BELL); }
      else if (!this.ahead) this.port.postMessage(TURN);
    }
    const ms = globalThis.__s88now() - t0, J = this.js;
    if (meter) meter.time(t0, ms);
    J.ms += ms; J.blocks++; if (ms > J.peak) J.peak = ms; if (ms > n * 1000 / sampleRate + (realClock ? 0 : 1)) J.late++; // (a millisecond clock: late only by more than its grain)
    return true;
  }
}
registerProcessor('s88', S88Processor);
