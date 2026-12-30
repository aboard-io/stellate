// The rehearsal (ui/rehearsal.js): what is new in a song is struck, then played, on an engine of its own (ui/worklet.js) that says only
// what has sounded and stops itself. A Play waits for the striking at most; whatever goes wrong its engine is let go.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { worklet } from './worklet-scope.mjs';
const require = createRequire(import.meta.url), R = require('../ui/rehearsal.js'), ui = f => new URL('../ui/' + f, import.meta.url), wait = ms => new Promise(r => setTimeout(r, ms));
const song = JSON.parse(readFileSync(ui('songs/river.json'), 'utf8')), text = JSON.stringify(song);
/** an offline context's engine that never was one: it answers, and is told what to do next by hand */
const actor = (o = {}) => { let signal = () => {};
  const started = new Promise(resolve => { signal = () => resolve(undefined); });
  const a = { started, let: 0, asked: [], heard(tracks) { n.port.onmessage?.({ data: { type: 'heard', tracks } }); } }; let end = () => {};
  const n = { port: { postMessage(m) { if (m.type === 'dispose') return void ++a.let; a.asked.push(m.cmd); setTimeout(() => n.port.onmessage?.({ data: { type: 'result', id: m.id, json: String(m.cmd !== 'setSong' || o.takes !== false) } }), 0); }, close() { a.closed = true; } } };
  a.fall = () => n.onprocessorerror?.(); a.end = () => end();
  a.stage = async x => { a.with = x; setTimeout(() => n.port.onmessage?.({ data: { type: o.wakes === false ? 'error' : 'ready' } }), 0); return { node: n, render: () => new Promise(ok => { a.on = true; end = ok; signal(); }) }; }; return a; };

{ // the engine as shipped: every sound struck at once, then the song, nothing of it told but what has sounded; and it ends by its own clock
  const wasmBinary = readFileSync(ui('s88engine.wasm')), engine = await require('../ui/s88engine.js')({ wasmBinary, print() {}, printErr() {} }), strikes = R.strikes(song);
  const w = await worklet({ engine, options: { rehearsal: { ms: 1000, strikes } } }); await w.ask({ type: 'call', cmd: 'setSong', args: [text] }); await w.ask({ type: 'call', cmd: 'transport', args: [{ mode: 'SONG' }] });
  assert.ok(w.turn(80, 0)); const heard = w.said.findLast(d => d.type === 'heard').tracks; for (const [t] of strikes) assert.ok(heard.includes(t), 'track ' + t + ' has sounded within a quarter of a second');
  assert.ok(w.turn(300, 900)); assert.ok(!w.said.some(d => /status|midiout/.test(d.type)));
  assert.equal(w.turn(1, 1001), false, 'its time is up'); assert.equal(w.p.m, null); }
{ // one that goes well: a Play waits for the striking and no longer, and the same sounds are not rehearsed again
  const a = actor(); let stages = 0; const r = R.create({ stage: x => { ++stages; return a.stage(x); } });
  const over = r.want(text); assert.ok(r.running); await a.started; assert.deepEqual(a.asked, ['setSong', 'transport']); assert.equal(a.with.seconds, 12);
  let went = false; const play = r.ready(5000).then(() => { went = true; }); await wait(20); assert.equal(went, false);
  a.heard(song.tracks.map((_, t) => t)); await play; assert.ok(r.running, 'the song goes on being rehearsed'); a.end(); await over;
  assert.ok(!R.strikes(song).some(([t]) => t === 8), 'a track with no sound is not waited for'); assert.equal(a.let, 1); assert.ok(a.closed); assert.equal(r.fresh(song).length, 0); await r.want(text); assert.equal(stages, 1);
  const turned = structuredClone(song); turned.tracks[1].patch.cut = 31; assert.equal(r.fresh(turned).length, 0, 'a knob turned is the same work');
  turned.tracks[1].patch.ops[0].unison = 4; turned.tracks[1].patch.ops[1].type = 'PHYS'; turned.tracks[1].patch.ops[1].wave = 9; assert.ok(r.fresh(turned).length > 0, 'another kind of sound is not'); }
{ // a Play waits so long and no longer; what was not heard is not taken for known
  const a = actor(), r = R.create({ stage: a.stage }), over = r.want(text); await a.started; const from = Date.now(); await r.ready(60); assert.ok(Date.now() - from < 200);
  a.heard([1]); a.end(); await over; assert.ok(r.fresh(song).length > 0); await r.ready(5000); }
for (const [why, o, go] of [['the engine does not start', { wakes: false }], ['the song is refused', { takes: false }], ['it falls over', {}, a => a.fall()]]) {
  const a = actor(o), r = R.create({ stage: a.stage }), over = r.want(text); await wait(20); go?.(a); await over; assert.equal(a.let, 1, why); assert.ok(a.closed, why); assert.equal(r.running, false, why); await r.ready(5000); }
{ // one that never answers is given up, its engine let go if it comes after all; and the newest song put on meanwhile comes next
  const whole = R.WHOLE; R.WHOLE = { seconds: 12, ms: -2900 }; const slow = actor(), quick = actor(); let first = true, come = () => {}; const r = R.create({ stage: x => first ? (first = false, new Promise(ok => { come = () => slow.stage(x).then(ok); })) : quick.stage(x) });
  const over = r.want(text); const other = structuredClone(song); other.tracks[0].patch.ops[0].type = 'PHYS'; void r.want('{}'); void r.want(JSON.stringify(other)); await over; await quick.started; assert.ok(quick.asked.includes('setSong')); quick.end(); come(); await wait(20); assert.equal(slow.let, 1); R.WHOLE = whole; }
{ // a phone: a small one, and none under a song that plays
  const a = actor(); let plays = true; const r = R.create({ stage: a.stage, small: true, may: () => !plays }); await r.want(text); assert.equal(a.with, undefined); plays = false; void r.want(text); await a.started; assert.ok(a.with.seconds < 2 && a.with.ms < 2000); a.end(); }
{ // a second rehearsal before idleMs closes the previous idle stage and AudioContext immediately
  let closedStages = 0, closedCtx = 0;
  const makeIdleStage = () => {
    /** @type {{ started: Promise<unknown>; heard(t: number[]): void; end(): void; stage(x: object): Promise<object> }} */
    const a = Object(actor());
    const ctx = { state: 'running', close() { this.state = 'closed'; closedCtx++; } };
    return {
      a,
      /** @param {object} x */
      stage: async x => {
        const s = await a.stage(x);
        return { ...s, context: ctx, close() { closedStages++; } };
      },
    };
  };
  const s1 = makeIdleStage(), s2 = makeIdleStage();
  let call = 0;
  const r = R.create({ idleMs: 5000, stage: (/** @type {object} */ x) => (++call === 1 ? s1.stage(x) : s2.stage(x)) });
  const p1 = r.want(text);
  await s1.a.started; s1.a.heard(song.tracks.map((/** @type {unknown} */ _, /** @type {number} */ t) => t)); s1.a.end(); await p1;
  assert.equal(r.hasIdleContext, true);
  assert.equal(closedStages, 0);
  const other = structuredClone(song); other.tracks[0].patch.ops[0].type = 'PHYS';
  const p2 = r.want(JSON.stringify(other));
  await s2.a.started;
  assert.equal(closedStages, 1, 'second rehearsal closes prior idle stage immediately');
  assert.equal(closedCtx, 1, 'second rehearsal closes prior idle AudioContext immediately');
  s2.a.heard([0]); s2.a.end(); await p2;
  r.dispose();
  assert.equal(closedStages, 2);
  assert.equal(closedCtx, 2); }
console.log('ok   a song\'s sounds are rehearsed, within bounds, and a Play waits a moment at most');
process.exit(0);
