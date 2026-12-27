// SOMEBODY AT A RACK, on a desk and on a phone: a voice patched in an empty case, a silent patch made to sound, a patch made to move by
// itself. In each they change their mind. They listen as one does, and use what the app offers when it has it.
//   node tools/compose/patching.cjs                       every job, on both screens
//   JOB=silent SCREEN=phone LOG=1 node tools/compose/patching.cjs     one of them, motion by motion
'use strict';
const { spawn } = require('child_process');
const { rack } = require('./rack-desk.cjs');
const has = (d, ...l) => l.filter(c => !d.cables().includes(c)).map(c => 'no ' + c), not = (d, ...l) => l.filter(c => d.cables().includes(c)).map(c => 'still ' + c);
const LOUD = 0.01, near = (a, b, by) => Math.abs(a - b) <= by;

/** a job: do(d) is done by the hand; check(d) says what is missing, or nothing */
const JOBS = {
  /** a bass: a saw through a low pass, struck by an envelope; then the filter is another one, and the end is shorter */
  voice: {
    async do(d) {
      await d.begin(); d.listen();
      d.lift('VCA IN 1'); const f = await d.add('LADDER'); d.pull(f + ' IN'); d.cable('OSCILLATOR SAW', f + ' IN'); d.listen(); d.turn(f + ' CUTOFF', 2);
      d.lift('VCA CV 1'); const e = await d.add('ENVELOPE'); d.cable(e + ' OUT', f + ' CV 1'); d.listen();
      // no: the other filter, and shorter
      d.swap(f); await d.add('DIODE FILTER'); d.turn(e + ' RELEASE', 90); d.listen();
    },
    check: d => [...has(d, 'OSCILLATOR SAW > DIODE FILTER IN', 'DIODE FILTER OUT > VCA IN 1', 'KEYS GATE > ENVELOPE GATE', 'ENVELOPE OUT > VCA CV 1', 'ENVELOPE OUT > DIODE FILTER CV 1', 'VCA OUT 1 > OUTPUT IN 1'),
      ...not(d, 'OSCILLATOR TRI > VCA IN 1', 'KEYS GATE > VCA CV 1'), ...(near(d.knob('ENVELOPE RELEASE'), 90, 12) ? [] : ['the end is long']), ...(d.hears().peak > LOUD ? [] : ['silent'])],
  },
  /** five patches that make no sound, each for its own reason: it is found, and mended with the least that mends it */
  silent: {
    async do(d) {
      d.left = [];
      for (const [name, spoil] of Object.entries(FAULTS)) {
        await d.fault(spoil); if (d.listen().peak > LOUD) { d.left.push(name + ' was not silent'); continue; }
        for (let i = 0; i < 4 && d.mend(); ++i) if (d.listen().peak > LOUD) break;
        if (d.hears().peak < LOUD) await find(d); if (d.hears().peak < LOUD) d.left.push(name + ' is silent still');
      }
    },
    check: d => d.left,
  },
  /** a tone that changes by itself; slower; no, not the tone, the width; and not so much */
  moves: {
    async do(d) {
      await d.begin(); d.lift('VCA IN 1'); const f = await d.add('LADDER'); d.pull(f + ' IN'); d.cable('OSCILLATOR PULSE', f + ' IN');
      d.lift(f + ' CV 1'); const l = await d.add('LFO'); d.listen(2); d.turn(l + ' RATE', 0.5); d.listen(2);
      d.pull(f + ' CV 1', 'OSCILLATOR PWM'); d.listen(2); d.turn('OSCILLATOR PWM AMT', 18); d.listen(2);
    },
    check: d => [...has(d, 'LFO SINE > OSCILLATOR PWM', 'LADDER OUT > VCA IN 1'), ...not(d, 'LFO SINE > LADDER CV 1'), ...(d.hears(2).moves > 0.05 ? [] : ['it stands still']), ...(near(d.knob('LFO RATE'), 0.5, 0.06) ? [] : ['not slower'])],
  },
  /** held back until the rest was done: a line of notes that plays by itself, each with its own envelope. Then another oscillator */
  tune: {
    async do(d) {
      await d.begin(); const c = await d.add('CLOCK'); let q, e;
      if (d.take) { d.take(c + ' CLOCK'); q = await d.add('SEQUENCER'); d.lift('VCA CV 1'); e = await d.add('ENVELOPE'); }
      else { q = await d.add('SEQUENCER'); d.cable(c + ' CLOCK', q + ' CLOCK'); e = await d.add('ENVELOPE'); d.pull('VCA CV 1'); d.cable(e + ' OUT', 'VCA CV 1'); }
      d.cable(q + ' CV', 'OSCILLATOR V/OCT'); d.cable(q + ' GATE', e + ' GATE'); d.turn(q + ' CV 2', 7); d.turn(q + ' CV 3', 12); d.listen(2);
      // no: a richer sound
      if (d.swap) { d.swap('OSCILLATOR'); await d.add('COMPLEX OSC'); } else { d.remove('OSCILLATOR'); const o = await d.add('COMPLEX OSC'); d.cable(o + ' OUT', 'VCA IN 1'); d.cable(q + ' CV', o + ' V/OCT'); }
      d.listen(2);
    },
    check: d => [...has(d, 'CLOCK CLOCK > SEQUENCER CLOCK', 'SEQUENCER GATE > ENVELOPE GATE', 'ENVELOPE OUT > VCA CV 1', 'SEQUENCER CV > COMPLEX OSC V/OCT', 'COMPLEX OSC OUT > VCA IN 1'), ...not(d, 'KEYS GATE > VCA CV 1'), ...(near(d.knob('SEQUENCER CV 2'), 7, 1) ? [] : ['one note']), ...(d.hears(2).peak > LOUD ? [] : ['silent'])],
  },
};
/** [what is done to a voice that sounds, by the panels' names] */
const FAULTS = {
  'a cable out': d => d.quiet('unwire', 'VCA CV 1'), 'a level down': d => d.quiet('knob', 'OUTPUT LEVEL 1', 0), 'a filter shut': d => { d.quiet('knob', 'LADDER CUTOFF', 0.1); d.quiet('knob', 'LADDER CV 1 AMT', -8); },
  'the wrong input': d => { d.quiet('unwire', 'LADDER IN'); d.quiet('wire', 'OSCILLATOR SAW', 'LADDER CV 2'); }, 'nothing at the way out': d => d.quiet('unwire', 'OUTPUT IN 1'),
};
/** how a fault is found with no help: from the way out back, each cable is put where it can be heard alone, until one sounds; then the
 * module after it is looked at: an input with no cable gets one, a knob that is down is turned up, until it is heard */
async function find(d) {
  const chain = ['OUTPUT IN 1', 'VCA IN 1', 'LADDER IN'], outs = { 'OUTPUT IN 1': 'VCA OUT 1', 'VCA IN 1': 'LADDER OUT', 'LADDER IN': 'OSCILLATOR SAW' }, sounds = () => d.listen().peak > LOUD;
  let bad = null;
  for (const z of chain) {
    if (!d.cables().some(c => c.endsWith(' > ' + z))) { d.cable(outs[z], z); if (sounds()) return; }
    d.cable(outs[z], 'OUTPUT IN 2'); const heard = sounds(); d.pull('OUTPUT IN 2'); if (heard) { bad = z; break; }
  }
  const m = bad ? bad.replace(/ IN( 1)?$/, '') : 'OSCILLATOR';
  for (const [k, up] of { OUTPUT: [['LEVEL 1', 70]], VCA: [['CV AMT 1', 100]], LADDER: [['CUTOFF', 4], ['CV 1 AMT', 3]] }[m] || []) if (d.knob(`${m} ${k}`) < up * 0.5) { d.turn(`${m} ${k}`, up); if (sounds()) return; }
  if (m === 'VCA') { d.cable('ENVELOPE OUT', 'VCA CV 1'); sounds(); }
}

async function one(name, screen) {
  const d = await rack({ screen }), R = window.S88Racks, NT = window.S88Micro.NODES; d.hears = secs => R.hear(d.graph(), { secs }) || { peak: 0, moves: 0 };
  /** the patch is changed by nobody's hand */
  d.quiet = (how, a, b) => { const g = JSON.parse(JSON.stringify(d.graph())), p = d.part(a, how === 'wire' ? 'out' : 'in'), z = how === 'wire' && d.part(b, 'in');
    if (how === 'knob') R.param(g, NT, { id: p.knob.node, name: p.knob.param, value: b / R.dial(p.knob, g.nodes.find(n => n.id === p.knob.node).type, p.module.name).scale });
    else if (z) R.wire(g, NT, { from: p.jack.node, out: p.jack.port, to: z.jack.node, in: z.jack.port }); else R.unwire(g, NT, { to: p.jack.node, in: p.jack.port });
    const e = R.editOps(d.song(), window.S88RackTracks.rackOf(d.song(), d.state.t).at, g); if (e.error) throw Error(e.error); window.S88Doc.dispatch(e.ops, { label: 'FAULT' }); };
  let voice = null;
  d.fault = async spoil => {
    if (!voice) { await d.begin(); const f = await d.add('LADDER'), e = await d.add('ENVELOPE'); d.quiet('wire', 'OSCILLATOR SAW', f + ' IN'); d.quiet('wire', f + ' OUT', 'VCA IN 1'); d.quiet('wire', 'KEYS GATE', e + ' GATE'); d.quiet('wire', e + ' OUT', 'VCA CV 1'); d.quiet('wire', e + ' OUT', f + ' CV 1'); d.hand.clear(); d.state.offers = d.state.blank = 0; voice = window.S88RackTracks.rackOf(d.song(), d.state.t).e; }
    d.run('rack.patch', { entry: voice }); spoil(d);
  };
  await JOBS[name].do(d); const left = JOBS[name].check(d);
  if (process.env.LOG) for (const l of d.hand.log) process.stderr.write([l.ok ? (l.did.length ? '•' : ' ') : '✗', l.hand, l.on, JSON.stringify(l.at ?? l.by ?? ''), l.to ? '→ ' + JSON.stringify(l.to) : '', l.did.join(' '), l.why || ''].join(' ') + '\n');
  return `${name}, ${screen}: ${left.length ? 'NOT DONE: ' + left.join('; ') : 'done'} | ${Object.entries(d.weigh()).map(([k, v]) => `${k} ${v}`).join(', ')}`;
}
if (process.env.JOB) one(process.env.JOB, process.env.SCREEN || 'desk').then(l => { process.stdout.write(l + '\n'); process.exit(0); }, e => { process.stdout.write(`${process.env.JOB}: ERR ${e.stack}\n`); process.exit(1); });
else (async () => {
  const jobs = Object.keys(JOBS).flatMap(JOB => ['desk', 'phone'].map(SCREEN => ({ JOB, SCREEN })));
  const out = await Promise.all(jobs.map(j => new Promise(f => { const p = spawn(process.execPath, [__filename], { env: { ...process.env, ...j } }); let t = ''; p.stdout.on('data', x => { t += x; }); p.on('close', () => f(t)); })));
  process.stdout.write(out.join(''));
})();
