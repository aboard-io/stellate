// REHEARSALS AT THE ROOM (desk 1440x900 mouse and phone 390x844 touch):
// a loop of tape laid, a clockwork set to it, both in time with the song, and a wheel built from
// parts; each driven by real pointer events, menus, paging/scrolls and travel counting on the
// mounted 3D Room in node.
//   node tools/compose/table.cjs        JOB=time SCREEN=phone node tools/compose/table.cjs
'use strict';
const { spawnSync } = require('node:child_process');
const { roomDesk } = require('./table-desk.cjs');

/** @typedef {Awaited<ReturnType<typeof roomDesk>>} RoomDesk */

/** @param {RoomDesk} d @param {DeskTable['strings'][number]} q */
const link = (d, q) => [q[0], q[2]].map(k => d.called(d.table().things.find(t => t.slot === k))).join(' > ');
/** @param {RoomDesk} d */
const led = d => d.table().strings.filter(q => !q[5]).map(q => link(d, q));
/** @param {RoomDesk} d @param {string[]} l */
const has = (d, ...l) => l.filter(x => !led(d).includes(x)).map(x => 'no ' + x);
/** @param {RoomDesk} d @param {string[]} l */
const not = (d, ...l) => l.filter(x => led(d).includes(x)).map(x => 'still ' + x);
/** @param {RoomDesk} d */
const clock = d => {
  const t = d.table().things.find(x => x.kind === 'mainspring');
  return t ? d.T.value(t, 'CLOCK') : -1;
};

/**
 * Lead one thing onto Tape machine through its real Adjust plate Cords tab,
 * optionally untying a previous sender first.
 * @param {RoomDesk} d
 * @param {string} from
 * @param {string} [instead]
 */
function lead(d, from, instead) {
  const to = 'Tape machine';
  if (instead != null) {
    d.usePlateItem(instead, it => it.command === 'room.untie' && Boolean(it.name?.includes(to)));
  }
  const want = from + ' > ' + to;
  for (let tries = 0; tries < 10 && !led(d).includes(want); ++tries) {
    d.usePlateItem(from, it => it.id === 'act:tie', true);
  }
  d.closePlate(from);
  if (!led(d).includes(want)) throw Error('Could not lead ' + want);
}

/** @type {Record<string, { do(d: RoomDesk): Promise<void>; check(d: RoomDesk): string[] }>} */
const JOBS = {
  /** A loop of the track laid on an empty table. Then another layout, no wind, and six bars. */
  loop: {
    async do(d) {
      d.pickTapeMenu('.tb-time [data-k="tape.loop"]', /^8\s*bars?$/i, true);
      if (d.tape().bars !== 8) throw Error('Could not lay an eight-bar loop');
      d.pickTapeMenu('[data-k="tape.lay"]', /^pendulum$/i, false);
      d.tapRingAction('Fan', 'take');
      d.pickTapeMenu('.tb-time [data-k="tape.loop"]', /^6\s*bars?$/i, false);
    },
    check: d => [
      ...has(d, 'Way in > Tape machine', 'Tape machine > Way out'),
      ...(d.tape().name === 'PENDULUM' ? [] : ['the first layout']),
      ...(d.tape().bars === 6 ? [] : [d.tape().bars + ' bars']),
      ...(d.table().things.some(t => t.kind === 'fan') ? ['the fan is there'] : []),
    ],
  },

  /** The clockwork set beside the tape, and one of its drums led onto the loop. Then another drum, and another beat. */
  clockwork: {
    async do(d) {
      d.addFromShelf('machines', 'bring:drums');
      lead(d, 'Snare');
      lead(d, 'Big drum', 'Snare');
      const pins = () => JSON.stringify(d.table().things.map(t => t.pins));
      const before = pins();
      d.usePlateItem('Big drum', it => it.id === 'act:pattern');
      if (pins() === before) throw Error('Next pattern did not change the beat');
    },
    check: d => [
      ...has(d, 'Big drum > Tape machine'),
      ...not(d, 'Snare > Tape machine'),
      ...(clock(d) === 0 ? [] : ['the clockwork goes by itself']),
    ],
  },

  /** A tape and a clockwork that each go by themselves: both in time with the song, four bars, then three. */
  time: {
    async do(d) {
      d.quiet('room.bring', { preset: 'drums' });
      d.quiet('room.tape.lock', { value: 'FREE' });
      d.quiet('room.tape.secs', { value: 9.1 });
      d.quiet('room.set', { slot: d.thing('Spring drive').slot, key: 'CLOCK', value: 50 });
      d.quiet('song.bpm', { value: 92 });
      if (d.tape().lock !== 'FREE' || clock(d) !== 50) throw Error('Could not start the two clocks independently');
      d.fresh();
      d.inTime();
      if (d.tape().lock !== 'BARS' || clock(d) !== 0) throw Error('The clocks did not follow the song');
      d.pickTapeMenu('.tb-time [data-k="tape.loop"]', /^4\s*bars?$/i, true);
      if (d.tape().bars !== 4) throw Error('Could not set four bars');
      d.pickTapeMenu('.tb-time [data-k="tape.loop"]', /^3\s*bars?$/i, false);
    },
    check: d => [
      ...(d.tape().lock === 'BARS' ? [] : ['the tape goes by its own clock']),
      ...(d.tape().bars === 3 ? [] : [d.tape().bars + ' bars']),
      ...(clock(d) === 0 ? [] : ['the clockwork goes by itself']),
    ],
  },

  /** A wheel turned by a spring and struck onto the tape. Then the fan is led there in its place, and two bars. */
  own: {
    async do(d) {
      const T = d.T;
      d.addFromShelf('machines', 'mainspring');
      d.addFromShelf('machines', 'pegwheel');
      const w = d.table().things.find(t => t.kind === 'pegwheel');
      const s = d.table().things.find(t => t.kind === 'mainspring');
      if (!w || !s) throw Error('Missing wheel or spring');
      const far = T.rim(s) + T.rim(w) + 0.8;
      /** @type {Array<[number, number]>} */
      const offsets = [0, 45, 90, 135, 180, 225, 270, 315].map(deg => {
        const rad = deg * Math.PI / 180;
        return [Math.cos(rad) * far, Math.sin(rad) * far];
      });
      for (const [dx, dy] of offsets) {
        d.dragThingTo(w.slot, s.x + dx, s.y + dy);
        if (T.trains(d.table())[w.slot]?.root === s.slot) break;
      }
      d.frameAll();
      const wheelName = d.called(T.at(d.table(), w.slot));
      lead(d, wheelName);
      lead(d, 'Fan', wheelName);
      d.pickTapeMenu('.tb-time [data-k="tape.loop"]', /^2\s*bars?$/i, false);
    },
    check: d => {
      const T = d.T;
      const things = d.table().things;
      const w = things.find(t => t.kind === 'pegwheel');
      const s = things.find(t => t.kind === 'mainspring');
      return [
        ...(w && s && T.trains(d.table())[w.slot]?.root === s.slot ? [] : ['the spring does not turn the wheel']),
        ...has(d, 'Fan > Tape machine'),
        ...(w && led(d).some(x => x.startsWith(d.called(w)) && x.endsWith('Tape machine'))
          ? ['the wheel is still on it'] : []),
        ...(d.tape().bars === 2 ? [] : [d.tape().bars + ' bars']),
      ];
    },
  },
};

/** @param {string} name @param {'desk' | 'phone'} screen */
async function one(name, screen) {
  const job = JOBS[name];
  if (!job) throw Error('Unknown job ' + name);
  const d = await roomDesk({ screen });
  try {
    d.quiet('room.use', { preset: 'tape', notes: false });
    d.fresh();
    await job.do(d);
    const left = job.check(d);
    const metrics = Object.entries(d.weigh()).map(([k, v]) => `${k} ${v}`).join(', ');
    process.stdout.write(`${name}, ${screen}: ${left.length ? 'NOT DONE: ' + left.join('; ') : 'done'} | ${metrics}\n`);
    if (left.length) process.exitCode = 1;
  } finally {
    d.end();
  }
}

if (process.env.JOB) {
  const screen = process.env.SCREEN === 'phone' ? 'phone' : 'desk';
  one(process.env.JOB, screen).then(
    () => process.exit(Number(process.exitCode || 0)),
    e => {
      const msg = e instanceof Error ? (e.stack || e.message) : String(e);
      process.stderr.write(`${process.env.JOB}, ${screen}: ERR ${msg}\n`);
      process.exit(1);
    },
  );
} else {
  for (const JOB of Object.keys(JOBS)) {
    for (const SCREEN of ['desk', 'phone']) {
      const p = spawnSync(process.execPath, [__filename], { env: { ...process.env, JOB, SCREEN }, stdio: 'inherit' });
      if (p.status !== 0) process.exitCode = 1;
    }
  }
}
