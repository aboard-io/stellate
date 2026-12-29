// STELLATE 88: MIDI clock in (docs/STELLATE88.md 60). Another machine's clock (24 ticks a beat, start, continue,
// stop, song position) read into a tempo and a place for the engine, as a plugin's host gives them (setHostClock).
// Runs in the AudioWorklet (ui/worklet.js loads it before itself; web-backend.js forwards the ticks, each at its frame)
// and in node (tests/clockin.test.mjs). Times are seconds on the audio's clock.
//
// The tempo: a straight line fitted through the last beat of ticks (least squares), so a tick early or late by a few
// ms moves it little; a gap of half a second starts the fit again. LOCK: a fit of half a beat or more whose ticks lie
// within a quarter of a tick of it. The place: the ticks counted from the start (or the song position), and between
// them the time since the last; what the engine is given glides to it (never jumps: the engine would hear a jump as a
// locate), unless it is a whole sixteenth out.
(function (root) {
'use strict';
const WINDOW = 24;           // ticks in the tempo's fit: a beat
const LOST = 0.5;            // s without a tick: the clock is gone (stopped, or the cable out; two and a half ticks, of a clock under 12 BPM)
const SLOWEST = 3;           // s: no tick is longer (2.5 at 1 BPM)
const GLIDE = 0.25;          // s over which the place given closes on the place counted
const PULL = 0.04;           // the most the tempo given leans to close it (4%)

class ClockIn {
  constructor() {
    this.ts = new Float64Array(WINDOW + 1); this.used = 0; // the last ticks' times
    this.running = false;
    this.pending = 0;  // 1 start, 2 continue: playing from the next tick
    this.base = 0;     // the song position the count starts from (sixteenths)
    this.count = 0;    // ticks since it started
    this.lastT = -1;
    this.period = 0;   // s a tick, as fitted (0: none yet)
    this.before = 0;   // s between the last two ticks
    this.fell = -1;    // the ticks counted when the clock was thought gone (-1: it was not)
    this.jitter = 0;   // s, the ticks' spread about the fit (rms)
    this.lock = false;
    this.pos = 0;      // the place given the engine (sixteenths), at posT
    this.posT = -1;
    this.rate = 0;     // sixteenths a second given with it
  }
  reset() { Object.assign(this, new ClockIn()); }
  get lost() { return Math.max(LOST, 2.5 * this.period); }
  get bpm() { return this.period > 0 ? 60 / (this.period * 24) : 0; }
  /** a message: its status and data bytes, at time t (s) @param {number} st @param {number} d1 @param {number} d2 @param {number} t */
  message(st, d1, d2, t) {
    if (st === 0xF8) this.tick(t);
    else if (st === 0xFA) this.start();
    else if (st === 0xFB) this.cont();
    else if (st === 0xFC) this.stop(t);
    else if (st === 0xF2) this.spp(((d2 & 127) << 7) | (d1 & 127));
  }
  start() { this.fell = -1; this.base = 0; this.pending = 1; this.running = false; }
  cont() { this.fell = -1; this.pending = 2; this.running = false; }
  /** @param {number} t */
  stop(t) { this.fell = -1; if (this.running) this.pos = this.place(t); this.running = false; this.pending = 0; }
  /** the song position: MIDI beats, a sixteenth each @param {number} beats */
  spp(beats) { this.base = beats; if (!this.running) this.pos = beats; else this.count = -1; }
  /** @param {number} t */
  tick(t) {
    const ts = this.ts;
    const gap = this.lastT >= 0 ? t - this.lastT : 0;
    if (gap > this.lost) { // (a gap: the fit starts again; a second as long as the first is no gap but a slow clock)
      const slow = gap < SLOWEST && this.before > LOST && Math.abs(gap - this.before) < 0.3 * gap;
      this.used = 0; this.lock = false;
      if (slow) { ts[0] = this.lastT - this.before; ts[1] = this.lastT; this.used = 2; }
      if (slow && this.fell >= 0 && !this.pending) { this.count = this.fell + 1; this.running = true; this.fell = -1; } // (it was only slow: it goes on)
    }
    this.before = gap;
    if (this.used === ts.length) { ts.copyWithin(0, 1); --this.used; }
    ts[this.used++] = t;
    this.fit();
    if (this.pending) { this.pending = 0; this.running = true; this.count = 0; this.pos = this.base; this.posT = t; this.rate = this.period > 0 ? 1 / (this.period * 6) : 8; }
    else if (this.running) { if (++this.count === 0) this.pos = this.base; } // (a song position while running: from this tick)
    this.lastT = t;
  }
  fit() {
    const ts = this.ts, n = this.used;
    if (n < 2) return;
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; ++i) { const y = ts[i] - ts[0]; sx += i; sy += y; sxx += i * i; sxy += i * y; }
    const k = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    if (!(k > 0)) return;
    const b = (sy - k * sx) / n;
    let e = 0;
    for (let i = 0; i < n; ++i) { const r = ts[i] - ts[0] - (b + k * i); e += r * r; }
    this.period = k;
    this.jitter = Math.sqrt(e / n);
    this.lock = n >= WINDOW / 2 && this.jitter < k / 4;
  }
  /** where the ticks say it is at time t (sixteenths) @param {number} t @returns {number} */
  place(t) {
    if (!this.running) return this.pos;
    const frac = this.period > 0 ? Math.min(1, Math.max(0, (t - this.lastT) / this.period)) : 0;
    return this.base + (Math.max(0, this.count) + frac) / 6;
  }
  /** the engine's clock at time t (the start of a block): valid (a tempo known), playing, bpm and the place. The
   *  place moves on from the last call at the tempo given then, so it is where the engine will be
   *  @param {number} t @param {{ valid: boolean, playing: boolean, bpm: number, pos: number }} [out] reusable result */
  advance(t, out = { valid: false, playing: false, bpm: 0, pos: 0 }) {
    if (this.running && this.lastT >= 0 && t - this.lastT > this.lost) { const n = this.count; this.stop(this.lastT + this.period); this.fell = n; this.lock = false; }
    if (!this.running) {
      this.posT = t;
      out.valid = this.period > 0; out.playing = false; out.bpm = this.bpm || 120; out.pos = this.pos;
      return out;
    }
    if (this.posT >= 0 && t > this.posT) this.pos += (t - this.posT) * this.rate;
    this.posT = t;
    const want = this.place(t), err = want - this.pos, r0 = this.period > 0 ? 1 / (this.period * 6) : 8;
    if (Math.abs(err) >= 1) { this.pos = want; this.rate = r0; } // (a sixteenth out: lost, so there at once)
    else this.rate = r0 * (1 + Math.max(-PULL, Math.min(PULL, err / GLIDE / r0)));
    out.valid = out.playing = true; out.bpm = this.rate * 15; out.pos = this.pos;
    return out;
  }
  /** for the screen @param {number} t */
  state(t) { return { lock: this.lock && t - this.lastT < this.lost, bpm: Math.round(this.bpm * 10) / 10, playing: this.running, pos: this.place(t) }; }
}
const api = { ClockIn, WINDOW, LOST };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.S88ClockIn = api;
})(/** @type {any} */ (typeof globalThis !== 'undefined' ? globalThis : this));
