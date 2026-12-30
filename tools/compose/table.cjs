// THE TABLE by command graph. These jobs used to drive the removed DOM panels.
//   node tools/compose/table.cjs        JOB=time LOG=1 node tools/compose/table.cjs
'use strict';
const { spawnSync } = require('node:child_process'), { table } = require('./table-desk.cjs');
/** @typedef {Awaited<ReturnType<typeof table>>} TableDesk */
/** what is led where, by name */
const link = (/** @type {TableDesk} */ d, /** @type {DeskTable['strings'][number]} */ q) => [q[0], q[2]].map(k => d.called(d.table().things.find(t => t.slot === k))).join(' > ');
const led = (/** @type {TableDesk} */ d) => d.table().strings.filter(q => !q[5]).map(q => link(d, q));
const has = (/** @type {TableDesk} */ d, /** @type {string[]} */ ...l) => l.filter(x => !led(d).includes(x)).map(x => 'no ' + x), not = (/** @type {TableDesk} */ d, /** @type {string[]} */ ...l) => l.filter(x => led(d).includes(x)).map(x => 'still ' + x);
const clock = (/** @type {TableDesk} */ d) => { const t = d.table().things.find(x => x.kind === 'mainspring'); return t ? d.T.value(t, 'CLOCK') : -1; };

/** @param {TableDesk} d @param {string} from @param {string} [instead] */
const lead = async (d, from, instead) => {
  const to = 'Tape machine';
  if (instead == null) return d.run('room.tie', { from, to });
  const string = d.table().strings.findIndex(q => !q[5] && link(d, q) === instead + ' > ' + to);
  if (string < 0) throw Error('No lead from ' + instead);
  await d.run('room.tie', { from, to, instead: string });
};

/** @type {Record<string, { do(d:TableDesk): Promise<void>, check(d:TableDesk): string[] }>} */
const JOBS = {
  loop: {
    async do(d) {
      await d.run('room.tape.bars', { value: 8 });
      if (d.tape().bars !== 8) throw Error('Could not lay an eight-bar loop');
      await d.run('room.tape.use', { value: 'PENDULUM' });
      await d.run('room.take', { slot: 'Fan' });
      await d.run('room.tape.bars', { value: 6 });
    },
    check: d => [...has(d, 'Way in > Tape machine', 'Tape machine > Way out'), ...(d.tape().name === 'PENDULUM' ? [] : ['the first layout']), ...(d.tape().bars === 6 ? [] : [d.tape().bars + ' bars']), ...(d.table().things.some(t => t.kind === 'fan') ? ['the fan is there'] : [])],
  },
  clockwork: {
    async do(d) {
      await d.run('room.bring', { preset: 'drums' });
      await lead(d, 'Snare');
      await lead(d, 'Big drum', 'Snare');
      await d.run('room.pattern', { name: 'FUNK' });
    },
    check: d => [...has(d, 'Big drum > Tape machine'), ...not(d, 'Snare > Tape machine'), ...(clock(d) === 0 ? [] : ['the clockwork goes by itself']), ...(d.log.some(l => l.id === 'room.pattern' && l.wrote) ? [] : ['the same beat'])],
  },
  time: {
    async do(d) {
      await d.run('room.bring', { preset: 'drums' });
      await d.run('room.tape.lock', { value: 'FREE' });
      await d.run('room.tape.secs', { value: 9.1 });
      await d.run('room.set', { slot: 'Spring drive', key: 'CLOCK', value: 50 });
      await d.run('song.bpm', { value: 92 });
      if (d.tape().lock !== 'FREE' || clock(d) !== 50) throw Error('Could not start the two clocks independently');
      await d.run('room.inTime');
      if (d.tape().lock !== 'BARS' || clock(d) !== 0) throw Error('The clocks did not follow the song');
      await d.run('room.tape.bars', { value: 4 });
      if (d.tape().bars !== 4) throw Error('Could not set four bars');
      await d.run('room.tape.bars', { value: 3 });
    },
    check: d => [...(d.tape().lock === 'BARS' ? [] : ['the tape goes by its own clock']), ...(d.tape().bars === 3 ? [] : [d.tape().bars + ' bars']), ...(clock(d) === 0 ? [] : ['the clockwork goes by itself'])],
  },
  own: {
    async do(d) {
      const T = d.T;
      await d.run('room.add', { kind: 'mainspring' });
      await d.run('room.add', { kind: 'pegwheel' });
      const w = d.table().things.find(t => t.kind === 'pegwheel'), s = d.table().things.find(t => t.kind === 'mainspring');
      if (!w || !s) throw Error("Missing wheel or spring");
      const far = T.rim(s) + T.rim(w) + 1;
      for (const [dx = 0, dy = 0] of [[far, 0], [-far, 0], [0, far], [0, -far]]) {
        await d.run('room.move', { slot: w.slot, x: s.x + dx, y: s.y + dy });
        if (T.trains(d.table())[w.slot]?.root === s.slot) break;
      }
      const name = d.called(T.at(d.table(), w.slot));
      await lead(d, name);
      await lead(d, 'Fan', name);
      await d.run('room.tape.bars', { value: 2 });
    },
    check: d => { const T = d.T, l = d.table().things, w = l.find(t => t.kind === 'pegwheel'), s = l.find(t => t.kind === 'mainspring'); return [...(w && s && T.trains(d.table())[w.slot]?.root === s.slot ? [] : ['the spring does not turn the wheel']), ...has(d, 'Fan > Tape machine'), ...(led(d).some(x => x.startsWith(d.called(w)) && x.endsWith('Tape machine')) ? ['the wheel is still on it'] : []), ...(d.tape().bars === 2 ? [] : [d.tape().bars + ' bars'])]; },
  },
};

async function one(/** @type {string} */ name) {
  const job = JOBS[name];
  if (!job) throw Error("Unknown job " + name);
  const d = await table();
  await d.run('room.use', { preset: 'tape', notes: false });
  await job.do(d);
  const left = job.check(d);
  process.stdout.write(`${name}, graph: ${left.length ? 'NOT DONE: ' + left.join('; ') : 'done'} | commands ${d.log.length}, changed ${d.log.filter(l => l.wrote).length}\n`);
  if (left.length) process.exitCode = 1;
}

if (process.env.JOB) one(process.env.JOB).then(() => process.exit(), e => { process.stderr.write(e.stack + '\n'); process.exit(1); });
else {
  for (const JOB of Object.keys(JOBS)) {
    const p = spawnSync(process.execPath, [__filename], { env: { ...process.env, JOB }, stdio: 'inherit' });
    if (p.status !== 0) process.exitCode = 1;
  }
  process.stdout.write('Hand trials (desk and phone): BLOCKED for loop, clockwork, time and own. The 3D Room replaced the DOM controls.\n');
}
