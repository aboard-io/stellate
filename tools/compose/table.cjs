// REHEARSALS AT THE TABLE THROUGH THE GRAPH: a loop of tape laid, a clockwork set to it, both in
// time with the song, and a wheel built from parts; each with a change of mind.
//   node tools/compose/table.cjs        JOB=time node tools/compose/table.cjs
'use strict';
const { spawn } = require('child_process');
const { table } = require('./table-desk.cjs');

/** What is led where, by name. @param {any} d */
const led = d => d.table().strings
  .filter((/** @type {number[]} */ q) => !q[5])
  .map((/** @type {number[]} */ q) => [q[0], q[2]]
    .map(k => d.called(d.table().things.find((/** @type {any} */ t) => t.slot === k)))
    .join(' > '));

/** @param {any} d @param {...string} expected */
const has = (d, ...expected) => expected.filter(x => !led(d).includes(x)).map(x => 'no ' + x);
/** @param {any} d @param {...string} unwanted */
const not = (d, ...unwanted) => unwanted.filter(x => led(d).includes(x)).map(x => 'still ' + x);
/** @param {any} d */
const clock = d => {
  const t = d.table().things.find((/** @type {any} */ x) => x.kind === 'mainspring');
  return t ? window.S88Tabletop.value(t, 'CLOCK') : -1;
};

/** @type {Record<string, { do: (d: any, log: string[]) => Promise<void>, check: (d: any, log: string[]) => string[] }>} */
const JOBS = {
  /** A loop of the track laid on an empty table. Then another layout, no wind, and six bars. */
  loop: {
    async do(d, log) {
      const go = (/** @type {string} */ id, /** @type {Record<string, unknown>} */ a) => { log.push(id); d.run(id, a); };
      go('room.use', { preset: 'tape' });
      go('room.tape.bars', { value: 8 });
      go('room.tape.use', { value: 'PENDULUM' });
      go('room.take', { slot: d.thing('Fan').slot });
      go('room.tape.bars', { value: 6 });
    },
    check: d => [
      ...has(d, 'Way in > Tape machine', 'Tape machine > Way out'),
      ...(d.tape().name === 'PENDULUM' ? [] : ['the first layout']),
      ...(d.tape().bars === 6 ? [] : [d.tape().bars + ' bars']),
      ...(d.table().things.some((/** @type {any} */ t) => t.kind === 'fan') ? ['the fan is there'] : []),
    ],
  },

  /** The clockwork set beside the tape, and one of its drums led onto the loop. Then another drum, and another beat. */
  clockwork: {
    async do(d, log) {
      const go = (/** @type {string} */ id, /** @type {Record<string, unknown>} */ a) => { log.push(id); d.run(id, a); };
      go('room.use', { preset: 'tape' });
      go('room.bring', { preset: 'drums' });
      go('room.tie', { from: d.thing('Snare').slot, to: d.thing('Tape machine').slot });
      go('room.tie', {
        from: d.thing('Big drum').slot,
        to: d.thing('Tape machine').slot,
        instead: 'Snare',
      });
      go('room.pattern', { name: 'Funk' });
    },
    check: (d, log) => [
      ...has(d, 'Big drum > Tape machine'),
      ...not(d, 'Snare > Tape machine'),
      ...(clock(d) === 0 ? [] : ['the clockwork goes by itself']),
      ...(log.includes('room.pattern') ? [] : ['the same beat']),
    ],
  },

  /** A tape and a clockwork that each go by themselves: both in time with the song, four bars, then three. */
  time: {
    async do(d, log) {
      const go = (/** @type {string} */ id, /** @type {Record<string, unknown>} */ a) => { log.push(id); d.run(id, a); };
      go('room.use', { preset: 'tape' });
      go('room.bring', { preset: 'drums' });
      d.quiet('room.tape.lock', { value: 'FREE' });
      d.quiet('room.tape.secs', { value: 9.1 });
      d.quiet('room.set', { slot: d.thing('Spring drive').slot, key: 'CLOCK', value: 50 });
      d.quiet('song.bpm', { value: 92 });
      d.fresh();
      go('room.inTime', {});
      go('room.tape.bars', { value: 4 });
      go('room.tape.bars', { value: 3 });
    },
    check: d => [
      ...(d.tape().lock === 'BARS' ? [] : ['the tape goes by its own clock']),
      ...(d.tape().bars === 3 ? [] : [d.tape().bars + ' bars']),
      ...(clock(d) === 0 ? [] : ['the clockwork goes by itself']),
    ],
  },

  /** A wheel turned by a spring and struck onto the tape. Then the fan is led there in its place, and two bars. */
  own: {
    async do(d, log) {
      const T = window.S88Tabletop;
      const go = (/** @type {string} */ id, /** @type {Record<string, unknown>} */ a) => { log.push(id); d.run(id, a); };
      go('room.use', { preset: 'tape' });
      go('room.add', { kind: 'mainspring' });
      go('room.add', { kind: 'pegwheel' });
      const w = d.table().things.find((/** @type {any} */ t) => t.kind === 'pegwheel');
      const s = d.thing('Spring drive');
      const far = T.rim(s) + T.rim(w) + 1;
      for (const [dx, dy] of [[far, 0], [-far, 0], [0, far], [0, -far]]) {
        go('room.move', { slot: w.slot, x: s.x + dx, y: s.y + dy });
        if (T.trains(d.table())[w.slot]?.root === s.slot) break;
      }
      go('room.tie', { from: w.slot, to: d.thing('Tape machine').slot });
      go('room.tie', {
        from: d.thing('Fan').slot,
        to: d.thing('Tape machine').slot,
        instead: d.called(w),
      });
      go('room.tape.bars', { value: 2 });
    },
    check: d => {
      const T = window.S88Tabletop;
      const things = d.table().things;
      const w = things.find((/** @type {any} */ t) => t.kind === 'pegwheel');
      const s = things.find((/** @type {any} */ t) => t.kind === 'mainspring');
      return [
        ...(w && s && T.trains(d.table())[w.slot]?.root === s.slot ? [] : ['the spring does not turn the wheel']),
        ...has(d, 'Fan > Tape machine'),
        ...(led(d).some((/** @type {string} */ x) => x.startsWith(d.called(w)) && x.endsWith('Tape machine'))
          ? ['the wheel is still on it'] : []),
        ...(d.tape().bars === 2 ? [] : [d.tape().bars + ' bars']),
      ];
    },
  },
};

/** @param {string} name @param {'desk' | 'phone'} screen */
async function one(name, screen) {
  const d = await table({ screen });
  await d.begin();
  /** @type {string[]} */
  const log = [];
  await JOBS[name].do(d, log);
  const left = JOBS[name].check(d, log);
  const metrics = Object.entries(d.weigh()).map(([k, v]) => `${k} ${v}`).join(', ');
  return {
    ok: left.length === 0,
    line: `${name}, ${screen}: ${left.length ? 'NOT DONE: ' + left.join('; ') : 'done'} | ${metrics}`,
  };
}

if (process.env.JOB) {
  const screen = process.env.SCREEN === 'phone' ? 'phone' : 'desk';
  one(process.env.JOB, screen).then(
    r => { process.stdout.write(r.line + '\n'); process.exit(r.ok ? 0 : 1); },
    e => { process.stdout.write(`${process.env.JOB}, ${screen}: ERR ${e.stack}\n`); process.exit(1); },
  );
} else {
  (async () => {
    const jobs = Object.keys(JOBS).flatMap(JOB => ['desk', 'phone'].map(SCREEN => ({ JOB, SCREEN })));
    const results = await Promise.all(jobs.map(j => new Promise(done => {
      const p = spawn(process.execPath, [__filename], { env: { ...process.env, ...j } });
      let text = '';
      p.stdout.on('data', x => { text += x; });
      p.on('close', code => done({ text, code }));
    })));
    for (const r of results) process.stdout.write(r.text);
    if (results.some(r => r.code !== 0)) process.exit(1);
  })();
}
