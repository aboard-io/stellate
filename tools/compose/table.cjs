// REHEARSALS AT THE TABLE: a loop of tape laid, a clockwork set to it, both in time with the song; each with a change of mind. A hand
// does them with no screen (table-desk.cjs), at the desk's window and the phone's.
//   node tools/compose/table.cjs        JOB=time SCREEN=phone LOG=1 node tools/compose/table.cjs
'use strict';
const { spawn } = require('child_process'), { table } = require('./table-desk.cjs');
/** what is led where, by name */
const led = d => d.table().strings.filter(q => !q[5]).map(q => [q[0], q[2]].map(k => d.called(d.table().things.find(t => t.slot === k))).join(' > '));
const has = (d, ...l) => l.filter(x => !led(d).includes(x)).map(x => 'no ' + x), not = (d, ...l) => l.filter(x => led(d).includes(x)).map(x => 'still ' + x);
const clock = d => { const t = d.table().things.find(x => x.kind === 'mainspring'); return t ? window.S88Tabletop.value(t, 'CLOCK') : -1; };
/** the tape's own page, for what the table's has not */
const there = (d, k, f) => { if (d.has(k)) return f(); d.press('open'); d.open(); f(); d.back(); };
const string = (d, from, to) => { const i = d.table().strings.findIndex(q => q[0] === d.thing(from).slot && q[2] === d.thing(to).slot); return 's' + i; };

const JOBS = {
  /** a loop of the track laid on an empty table. Then another layout, no wind, and six bars */
  loop: {
    async do(d) {
      d.press('tape'); if (!d.has('lay')) d.choose('Tape machine'); there(d, 'loop', () => d.menu('loop', '8 bars'));
      if (!d.has('lay')) d.choose('Tape machine'); d.menu('lay', 'Pendulum'); d.choose('Fan'); d.press('take');
      d.choose('Tape machine'); if (d.has('loop')) d.menu('loop', '6 bars'); else there(d, 'bars', () => d.turn('bars', 6));
    },
    check: d => [...has(d, 'Way in > Tape machine', 'Tape machine > Way out'), ...(d.tape().name === 'PENDULUM' ? [] : ['the first layout']), ...(d.tape().bars === 6 ? [] : [d.tape().bars + ' bars']), ...(d.table().things.some(t => t.kind === 'fan') ? ['the fan is there'] : [])],
  },
  /** the clockwork set beside the tape, and one of its drums led onto the loop. Then another drum, and another beat */
  clockwork: {
    async do(d) {
      d.press('tape'); d.menu('add', 'Clockwork drum machine');
      d.lead('Snare', 'Tape machine'); const s = string(d, 'Snare', 'Tape machine'); if (!d.has('untie')) { if (!d.has(s)) d.choose('Snare'); d.press(s); }
      if (d.has('from')) d.menu('from', 'Big drum'); else { d.press('untie'); d.lead('Big drum', 'Tape machine'); } if (!d.has('patterns')) d.none(); d.menu('patterns', 'Funk');
    },
    check: d => [...has(d, 'Big drum > Tape machine'), ...not(d, 'Snare > Tape machine'), ...(clock(d) === 0 ? [] : ['the clockwork goes by itself']), ...(d.hand.log.some(l => l.did.includes('tabletop.pattern')) ? [] : ['the same beat'])],
  },
  /** a tape and a clockwork that each go by themselves: both in time with the song, the loop four bars. Then three */
  time: {
    async do(d) {
      d.press('tape'); d.menu('add', 'Clockwork drum machine'); d.quiet('tapeTable.lock', { value: 'FREE' }); d.quiet('tapeTable.secs', { value: 9.1 }); d.quiet('tabletop.set', { slot: d.thing('Spring drive').slot, key: 'CLOCK', value: 50 }); d.quiet('song.bpm', { value: 92 }); d.fresh();
      if (d.has('inTime')) d.press('inTime'); else { d.choose('Spring drive'); d.press('Keeps time:0'); d.choose('Tape machine'); there(d, 'Clock:BARS', () => d.press('Clock:BARS')); }
      if (!d.has('loop')) d.choose('Tape machine'); there(d, 'loop', () => d.menu('loop', '4 bars')); if (!d.has('open') && !d.has('loop')) d.choose('Tape machine'); there(d, 'loop', () => d.menu('loop', '3 bars'));
    },
    check: d => [...(d.tape().lock === 'BARS' ? [] : ['the tape goes by its own clock']), ...(d.tape().bars === 3 ? [] : [d.tape().bars + ' bars']), ...(clock(d) === 0 ? [] : ['the clockwork goes by itself'])],
  },
  /** held back until the rest was done: a wheel of one's own, turned by a spring and struck onto the tape. Then the fan is led there
   * in its place, and the loop is two bars */
  own: {
    async do(d) {
      const T = window.S88Tabletop; d.press('tape'); d.menu('add', 'Spring drive'); d.menu('add', 'Peg wheel'); const wheel = () => d.called(d.table().things.find(t => t.kind === 'pegwheel')), w = d.thing(wheel()), s = d.thing('Spring drive');
      const far = T.rim(s) + T.rim(w) + 1; // (where something is in the way, another side is tried)
      for (const [x, y] of [[far, 0], [-far, 0], [0, far], [0, -far]]) { d.move(wheel(), s.x + x, s.y + y); if (T.trains(d.table())[w.slot]?.root === s.slot) break; }
      d.lead(wheel(), 'Tape machine'); const q = string(d, wheel(), 'Tape machine'); if (!d.has('untie')) { if (!d.has(q)) d.choose(wheel()); d.press(q); }
      if (d.has('from')) d.menu('from', 'Fan'); else { d.press('untie'); d.lead('Fan', 'Tape machine'); }
      if (!d.has('loop') && !d.has('open')) d.choose('Tape machine'); there(d, 'loop', () => d.has('bars') ? d.turn('bars', 2) : d.menu('loop', '2 bars'));
    },
    check: d => { const T = window.S88Tabletop, l = d.table().things, w = l.find(t => t.kind === 'pegwheel'), s = l.find(t => t.kind === 'mainspring'); return [...(w && s && T.trains(d.table())[w.slot]?.root === s.slot ? [] : ['the spring does not turn the wheel']), ...has(d, 'Fan > Tape machine'), ...(led(d).some(x => x.startsWith(d.called(w)) && x.endsWith('Tape machine')) ? ['the wheel is still on it'] : []), ...(d.tape().bars === 2 ? [] : [d.tape().bars + ' bars'])]; },
  },
};

async function one(name, screen) {
  const d = await table({ screen }); await d.begin();
  await JOBS[name].do(d); const left = JOBS[name].check(d);
  if (process.env.LOG) for (const l of d.hand.log) process.stderr.write([l.ok ? (l.did.length ? '•' : ' ') : '✗', l.hand, l.on, JSON.stringify(l.at ?? l.by ?? ''), l.to ? '→ ' + JSON.stringify(l.to) : '', l.did.join(' '), l.why || ''].join(' ') + '\n');
  return `${name}, ${screen}: ${left.length ? 'NOT DONE: ' + left.join('; ') : 'done'} | ${Object.entries(d.weigh()).map(([k, v]) => `${k} ${v}`).join(', ')}`;
}
if (process.env.JOB) one(process.env.JOB, process.env.SCREEN || 'desk').then(l => { process.stdout.write(l + '\n'); process.exit(0); }, e => { process.stdout.write(`${process.env.JOB}, ${process.env.SCREEN || 'desk'}: ERR ${e.stack}\n`); process.exit(1); });
else (async () => {
  const jobs = Object.keys(JOBS).flatMap(JOB => ['desk', 'phone'].map(SCREEN => ({ JOB, SCREEN })));
  const out = await Promise.all(jobs.map(j => new Promise(f => { const p = spawn(process.execPath, [__filename], { env: { ...process.env, ...j } }); let t = ''; p.stdout.on('data', x => { t += x; }); p.on('close', () => f(t)); })));
  process.stdout.write(out.join(''));
})();
