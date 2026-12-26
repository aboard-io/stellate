// MIDI clock in (ui/clockin.js, docs/STELLATE88.md 60): the tempo from ticks a few ms early or late, a tempo change
// followed, LOCK with steady ticks and not with wild ones, start, stop, song position and continue, a lost clock, and
// the place given the engine block by block: where the ticks say, and never a jump (the engine would locate).
//   node tests/clockin.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { ClockIn } = require('../ui/clockin.js');
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const SR = 48000, BLOCK = 128, DT = BLOCK / SR;

// a clock at bpm from time t0 for beats, each tick off by up to +-jit s; blocks run between, the engine's view kept
function run(c, { bpm, beats, t0, jit = 0, start = false, log = null, tempo = null }) {
  const ticks = [];
  let t = t0, b = bpm;
  for (let k = 0; k < beats * 24; ++k) { if (tempo && k === tempo.at) b = tempo.bpm; ticks.push(t + (rnd() * 2 - 1) * jit); t += 60 / (b * 24); }
  if (start) c.message(0xFA, 0, 0, t0 - 0.001);
  let i = 0, now = Math.ceil(t0 / DT) * DT;
  const end = t;
  for (; now < end; now += DT) {
    while (i < ticks.length && ticks[i] < now + DT) c.message(0xF8, 0, 0, ticks[i++]);
    const h = c.advance(now);
    if (log) log.push({ now, ...h });
  }
  return now;
}

{ // steady 120 with +-1.5 ms of jitter
  const c = new ClockIn(), log = [];
  run(c, { bpm: 120, beats: 8, t0: 1, jit: 0.0015, start: true, log });
  check(Math.abs(c.bpm - 120) < 0.3, '120 BPM with 1.5 ms of jitter reads ' + c.bpm.toFixed(2));
  check(c.state(log[log.length - 1].now).lock, 'locked');
  check(log.at(-1).playing && log.at(-1).valid, 'playing, after a start');
  // the place: within a twentieth of a sixteenth of the truth once settled, and continuous block to block
  let worst = 0, jump = 0;
  for (let k = 1; k < log.length; ++k) {
    const truth = (log[k].now - 1) * 120 / 15;
    if (log[k].now > 3) worst = Math.max(worst, Math.abs(log[k].pos - truth));
    jump = Math.max(jump, Math.abs(log[k].pos - (log[k - 1].pos + DT * log[k - 1].bpm / 15)));
  }
  check(worst < 0.05, 'the place within 0.05 of a sixteenth of the ticks: ' + worst.toFixed(4));
  check(jump < 1e-9, 'never a jump: each block where the last block\'s tempo took it (' + jump.toExponential(1) + ')');
}

{ // a tempo change: 120 to 140 four beats in
  const c = new ClockIn(), log = [];
  run(c, { bpm: 120, beats: 8, t0: 0, jit: 0.001, start: true, log, tempo: { at: 96, bpm: 140 } });
  check(Math.abs(c.bpm - 140) < 0.5, 'a change to 140 followed within four beats: ' + c.bpm.toFixed(2));
  const settle = log.filter(x => x.now > 60 / 120 * 4 + 60 / 140 * 2);
  check(settle.every(x => Math.abs(x.bpm - 140) < 140 * 0.1), 'the tempo given settles near 140');
}

for (const [bpm, beats] of [[1000, 40], [300, 12], [20, 3], [4, 2], [1, 2]]) { // as slow and as fast as a song goes
  const c = new ClockIn(), log = [];
  run(c, { bpm, beats: 1, t0: 1 }); // (it ticks before it starts, as most do)
  const t0 = 1 + 60 / bpm; run(c, { bpm, beats, t0, jit: 0.0005, start: true, log });
  check(Math.abs(c.bpm / bpm - 1) < 0.02 && log.slice(-4).every(x => x.valid && x.playing) && Math.abs(log.at(-1).pos - (log.at(-1).now - t0) * bpm / 15) < 0.1, bpm + ' BPM is followed: ' + c.bpm.toFixed(2));
}

{ // started with its first tick, at 1 BPM: it is thought gone between the first two, and goes on when the third says that it was only slow
  const c = new ClockIn(), log = [];
  run(c, { bpm: 1, beats: 1, t0: 1, start: true, log });
  check(log.at(-1).playing && Math.abs(log.at(-1).pos - 4) < 0.2, '1 BPM from its first tick: ' + log.at(-1).pos.toFixed(2) + ' of 4 sixteenths in');
}

{ // wild ticks: no lock
  const c = new ClockIn();
  run(c, { bpm: 120, beats: 4, t0: 0, jit: 0.012, start: true });
  check(!c.state(c.lastT).lock, '12 ms of jitter at 120: no lock');
}

{ // stop, song position, continue
  const c = new ClockIn();
  let t = run(c, { bpm: 100, beats: 2, t0: 0, start: true });
  c.message(0xFC, 0, 0, t);
  const h = c.advance(t + 0.1);
  check(!h.playing && Math.abs(h.pos - 8) < 0.2, 'STOP: stopped, where it was (' + h.pos.toFixed(2) + ')');
  c.message(0xF2, 32, 0, t + 0.2); // (32 sixteenths: bar 3)
  check(c.advance(t + 0.2).pos === 32, 'SONG POSITION 32: the place, stopped');
  c.message(0xFB, 0, 0, t + 0.3);
  check(!c.advance(t + 0.3).playing, 'CONTINUE: not yet, until the next tick');
  c.message(0xF8, 0, 0, t + 0.31);
  const k = c.advance(t + 0.31);
  check(k.playing && Math.abs(k.pos - 32) < 1e-9, 'the next tick: playing from 32');
  const log = [];
  run(c, { bpm: 100, beats: 1, t0: t + 0.31 + 60 / 2400, log });
  check(Math.abs(log.at(-1).pos - 36) < 0.1, 'a beat later: 36 (' + log.at(-1).pos.toFixed(3) + ')');
}

{ // start from the top again; a lost clock stops
  const c = new ClockIn();
  const t = run(c, { bpm: 120, beats: 2, t0: 0, start: true });
  c.message(0xFA, 0, 0, t);
  c.message(0xF8, 0, 0, t + 0.01);
  check(c.advance(t + 0.01).pos === 0, 'START: from 0 at the first tick');
  const h = c.advance(t + 0.7);
  check(!h.playing && !c.state(t + 0.7).lock, 'no tick for 0.7 s: stopped, no lock');
}

{ // before a tick: nothing to follow
  const c = new ClockIn();
  check(!c.advance(0).valid, 'no clock yet: not valid (the machine keeps its own tempo)');
}
console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
