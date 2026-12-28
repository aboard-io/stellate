// A page that plays without a sound card. A test's browser that opens the sound opens it on the speakers of whoever works at this
// computer, muted or not, and when it is late the sound card stops for a moment for everybody (macOS says so in its log: "skipping
// cycle due to overload"). Here the audio worklet runs in a worker at the pace of the clock, and the sound goes nowhere. Meters, play
// line and answers are the real engine's.
//   await silent(page)      before page.goto
const WORKER = `'use strict';
let port; const Made = {}; self.AudioWorkletProcessor = class { constructor() { this.port = port; } }; self.registerProcessor = (name, c) => { Made[name] = c; };
self.currentTime = self.currentFrame = 0;
self.onmessage = ({ data: d }) => {
  if (d.stop) return self.close();
  if ('hold' in d) return void (self.held = d.hold);
  port = d.port; self.sampleRate = d.rate; for (const f of d.files) try { importScripts(f); } catch (e) { if (!/faults/.test(f)) throw e; }
  const p = new Made[d.name]({ processorOptions: d.options }), out = [[new Float32Array(128), new Float32Array(128)]]; let from = performance.now();
  const go = setInterval(() => {
    if (self.held) return;
    const now = performance.now(); if (now - from - currentTime * 1000 > 200) from = now - currentTime * 1000 - 10;
    while (currentTime * 1000 < now - from) { if (!p.process([[]], out)) return clearInterval(go), self.close(); self.currentFrame += 128; self.currentTime = self.currentFrame / d.rate; }
  }, 8);
};`;
/** in the page, before anything of its own: what the browser has for sound is replaced */
function replace(/** @type {string} */ worker) {
  const W = /** @type {any} */ (window), Offline = W.OfflineAudioContext;
  class Context extends Offline {
    #state = 'suspended'; #dead = ''; #still = 0; #from = performance.now(); workers = /** @type {Worker[]} */ ([]); files = /** @type {string[]} */ ([]);
    constructor() { super(2, 128, 48000); (W.SILENT ||= { contexts: [], workers: 0 }).contexts.push(this); }
    get state() { return this.#state; }
    /** a sound card that is gone and does not say so (tests/browser/sound-returns.mjs) */
    get dead() { return this.#dead; }
    set dead(/** @type {string} */ v) { this.#still = this.currentTime; this.#dead = v; this.#hold(); }
    #hold() { for (const w of this.workers) w.postMessage({ hold: !!this.#dead || this.#state === 'suspended' }); }
    get currentTime() { return this.#dead ? this.#still : this.#state === 'running' ? (performance.now() - this.#from) / 1000 : 0; }
    get baseLatency() { return 128 / 48000; }
    get outputLatency() { return 0; }
    get audioWorklet() { return { addModule: async (/** @type {string} */ f) => { this.files.push(new URL(f, location.href).href); } }; }
    #to(/** @type {string} */ s) { if (this.#state === s || this.#state === 'closed') return; this.#state = s; this.dispatchEvent(new Event('statechange')); }
    async resume() { this.#to('running'); this.#hold(); } async suspend() { this.#to('suspended'); this.#hold(); } async close() { this.#to('closed'); }
  }
  W.AudioContext = W.webkitAudioContext = Context;
  const at = URL.createObjectURL(new Blob([worker], { type: 'text/javascript' }));
  const Real = W.AudioWorkletNode;
  W.AudioWorkletNode = function (/** @type {any} */ ctx, /** @type {string} */ name, /** @type {any} */ o) {
    if (!(ctx instanceof Context)) return new Real(ctx, name, o);
    const n = ctx.createGain(), { port1, port2 } = new MessageChannel(), w = new Worker(at); ++W.SILENT.workers; ctx.workers.push(w);
    w.onerror = e => { console.error('silent worklet: ' + e.message); n.onprocessorerror?.(e); };
    w.postMessage({ name, rate: ctx.sampleRate, files: ctx.files, options: o.processorOptions, port: port2 }, [port2]);
    const say = port1.postMessage.bind(port1); port1.postMessage = (/** @type {any} */ m, /** @type {any} */ t) => { say(m, t || []); if (m.type === 'dispose') { --W.SILENT.workers; setTimeout(() => w.postMessage({ stop: true }), 300); } };
    Object.defineProperty(n, 'port', { value: port1, configurable: true }); return n;
  };
}
/** @param {any} page */
export const silent = page => page.addInitScript({ content: `(${replace})(${JSON.stringify(WORKER)})` });
