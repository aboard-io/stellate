// A NUMBER THAT IS DRAGGED OR PRESSED (ui/kit/plain.js number: the tempo in the bar): every step between its states, by a hand with no
// page. A press opens what it has; a drag up or to the right is more, down or to the left is less, and is no press.
//   node tests/gestures/number.test.mjs
import { follow, pairs } from '../../ui/lib/command-graph/index.js';
import { glass } from './glass.mjs';

// runs: the song plays on under the hand, and its tempo with it, so what it is as the hand comes down is not what it is at the first move
const MET = { by: ['mouse', 'pen', 'touch'], first: [120, 103.27], keeps: [true, false], heard: [false, true], runs: [false, true] };
const machine = c => {
  const finger = c.by === 'touch', end = { cancel: 'rest', ...finger && { second: 'lost' } };
  return { start: 'rest', states: {
    rest: { down: 'held' },
    held: { nudge: 'held', rise: 'turning', side: 'turning', ...!finger && { fine: 'turning' }, up: 'rest', ...end },
    turning: { rise: 'turning', side: 'turning', home: 'turning', past: 'turning', up: 'rest', ...end },
    ...finger && { lost: { stray: 'lost', upAll: 'rest' } },
  } };
};
function start(c) {
  const song = { bpm: c.first, steps: 0 }, S88Doc = { mark: () => ({}), gather() {}, provisional() { const was = song.bpm; return { keep() { if (song.bpm !== was) ++song.steps; }, cancel() { song.bpm = was; } }; } };
  const g = glass(['ui/kit/hold.js', 'ui/kit/typed.js', 'ui/kit/plain.js'], c.keeps ? { S88Doc } : {}), P = g.win.S88Plain;
  const r = { c, g, song, opened: 0, done: 0, hand: g.hand(c.by), other: g.hand('touch'), was: c.first, stepsWas: 0 };
  // (as ui/daw.js has it: all of a drag is reckoned from the song and the place in it at which the hand came down)
  const hold = id => { r.held = { id, bpm: song.bpm, by: c.runs ? 1 + g.win.performance.now() / 1e4 : 1 }; return r.tempo(); };
  r.tempo = () => song.bpm * r.held.by;
  r.e = P.number({ min: 1, max: 1000, step: 1, value: hold, set: (v, id) => { if (r.held.id !== id) hold(id); song.bpm = v === r.held.bpm * r.held.by ? r.held.bpm : v / r.held.by; }, open: () => { r.opened++; }, done: () => { r.done++; }, class: 'b' }, 'BPM');
  g.root.append(r.e); r.e.box = { left: 100, top: 20, width: 80, height: 40 }; g.wait(20); return r;
}
const go = (r, x, y, o) => r.hand.move(r.hand.x + x, r.hand.y + y, o);
const does = {
  down(r) { r.was = r.song.bpm; r.stepsWas = r.song.steps; r.openedWas = r.opened; r.hand.down(r.e, 140, 40); r.g.wait(300); }, nudge: r => r.hand.move(141, 41), rise: r => go(r, 0, -20), side: r => go(r, 20, 0), fine: r => go(r, 0, -20, { shiftKey: true }),
  home: r => r.hand.move(140, 40), past(r) { go(r, 0, -4000); r.top = r.tempo(); go(r, 0, 8000); }, up(r) { r.hand.up(); r.g.doc.send(r.e, new r.g.win.Event('click', {})); }, cancel: r => r.hand.cancel(),
  second(r) { r.other.down(r.g.root, 300, 500); }, stray: r => go(r, 15, 15), upAll(r) { r.other.up(); r.hand.up(); r.g.wait(5); },
};
const look = (r, { from, by, to }) => {
  const { song, was, c } = r, first = was * (r.held?.by ?? 1), now = r.held ? r.tempo() : was, near = (a, b) => Math.abs(a - b) < 1e-6; if (c.heard) r.g.wait(20);
  if (!!r.g.win.S88Plain.dragging !== (to === 'turning')) return to === 'turning' ? 'nothing says that a hand has it' : 'it says that a hand has it';
  if (r.e.classList.contains('turning') !== (to === 'turning')) return 'it looks ' + (to === 'turning' ? 'at rest' : 'as if turned');
  if ((by === 'cancel' || to === 'lost' || to === 'held' || by === 'home') && song.bpm !== was) return `it stands at ${song.bpm}, and was ${was}`;
  if (from === 'held' && (by === 'rise' || by === 'side') && !near(now, Math.round(first + 10))) return `20 px made ${first} into ${now}`;
  if (from === 'held' && by === 'fine' && Math.abs(now - first - 1) > 0.06) return `finely, 20 px made ${first} into ${now}`;
  if (by === 'past' && (!near(r.top, 1000) || !near(now, 1))) return `the ends are ${now} and ${r.top}`;
  if (by === 'up' && c.keeps && song.steps - r.stepsWas !== (song.bpm === was ? 0 : 1)) return `one drag is ${song.steps - r.stepsWas} steps of undo`;
  if (by === 'up' && r.opened - r.openedWas !== (from === 'held' ? 1 : 0)) return from === 'held' ? 'a press opened nothing' : 'a drag opened it';
  return '';
};
const rows = pairs(MET); let ways = 0, steps = 0, wrong = 0;
for (const c of rows) {
  const w = await follow({ machine: machine(c), start: () => start(c), does, look }); ways += w.ways; steps += w.steps;
  if (w.never.length) { ++wrong; console.log('FAIL nothing leads to ' + w.never); }
  for (const b of w.broken) { ++wrong; console.log(`FAIL ${Object.entries(c).map(q => q.join(' ')).join(', ')}\n     ${b.way.join(', ')}: ${b.why}`); }
}
console.log(wrong ? wrong + ' FAILED' : `ok   a number that is dragged or pressed: ${rows.length} settings, ${ways} gestures, ${steps} steps`);
process.exit(wrong ? 1 : 0);
