// THE INFO SLIDER, every step between its states (ui/kit/plain.js range, under ui/kit/hold.js), by a hand with no page. What it is met
// in, a mouse or a finger, lying or standing, in a list that scrolls or not, for a number of the song or one apart from it, is taken two by two and never all with all.
//   node tests/gestures/slider.test.mjs
import { follow, pairs } from '../../ui/lib/command-graph/index.js';
import { glass } from './glass.mjs';

const LONG = 200, AT = { left: 20, top: 100 }, LOW = 0, HIGH = 100, MADE = 30, FIRST = 50.25; // (typed finely: between two steps of a hand)
const MET = { by: ['mouse', 'pen', 'touch'], stands: [false, true], scrolls: ['no', 'x', 'y'], on: ['name', 'number'], apart: [false, true], usual: [true, false], keeps: [true, false] };
const can = c => (c.by === 'touch') || (c.scrolls === 'no');

/** its states, as it is met. aside: a finger has it, and went across it, so it is no press any more. asked: a finger is down, and it may only be going to scroll. lost: a second finger is down */
const machine = c => {
  const finger = c.by === 'touch', asks = finger && c.scrolls !== 'no', along = c.stands ? 'y' : 'x', up = c.on === 'number' ? 'typing' : 'rest';
  const end = { cancel: 'rest', ...finger && { second: 'lost' } };
  return { start: 'rest', states: {
    rest: { down: asks ? 'asked' : 'held', arrow: 'rest', fineArrow: 'rest', home: 'rest', end: 'rest', twice: c.usual ? 'rest' : 'typing', digit: 'typing', enter: 'typing' },
    ...asks && { asked: { wait: 'held', scroll: 'passing', across: along === c.scrolls ? 'aside' : 'turning', up, ...end }, passing: { more: 'passing', up: 'rest', cancel: 'rest', second: 'lost' } },
    held: { on: 'turning', ...!finger && { fine: 'fine' }, up, ...end },
    ...asks && along === c.scrolls && { aside: { on: 'turning', up: 'rest', ...end } },
    turning: { on: 'turning', back: 'turning', past: 'turning', ...!finger && { fine: 'fine' }, up: 'rest', ...end },
    ...!finger && { fine: { fine: 'fine', on: 'turning', up: 'rest', cancel: 'rest' } },
    ...finger && { lost: { stray: 'lost', upAll: 'rest' } },
    typing: { type: 'rest', nonsense: 'rest', escape: 'rest', leave: 'rest' },
  } };
};
function start(c) {
  const song = { v: FIRST, steps: 0, taken: 0 }, S88Doc = { mark: () => ({}), gather() {}, provisional() { const was = song.v; return { keep() { if (song.v !== was) ++song.steps; }, cancel() { if (!c.apart) song.v = was; ++song.taken; } }; } };
  const g = glass(['ui/kit/hold.js', 'ui/kit/typed.js', 'ui/kit/plain.js'], c.keeps ? { S88Doc } : {}), list = g.el('div'), sets = [];
  list.box = { ...AT, width: 300, height: 300 }; Object.assign(list, { clientWidth: 300, clientHeight: 300, scrollWidth: c.scrolls === 'x' ? 900 : 300, scrollHeight: c.scrolls === 'y' ? 900 : 300, scrolls: { overflowX: 'auto', overflowY: 'auto' } }); g.root.append(list);
  const e = g.win.S88Plain.range({ id: 'level', label: 'Level', value: FIRST, min: LOW, max: HIGH, up: c.stands, fine: 0.1, ...c.usual && { def: MADE }, format: v => String(+v.toFixed(1)), parse: t => (t.trim() === '' ? NaN : Number(t)), set: (v, id) => { sets.push({ v, id }); song.v = v; }, done() { ++r.done; } });
  e.box = c.stands ? { ...AT, width: 42, height: LONG } : { ...AT, width: LONG, height: 42 }; e.lastChild.box = c.stands ? { left: 24, top: 104, width: 34, height: 20 } : { left: 180, top: 110, width: 34, height: 20 }; list.append(e);
  const r = { c, g, e, song, sets, done: 0, hand: g.hand(c.by), other: g.hand('touch'), want: FIRST, was: FIRST, from: 0, dir: '' }; e.focus(); return r;
}
/** along the bar the way that makes it more, and across it */
const by = (r, n, off = 0) => (r.c.stands ? [r.hand.x + off, r.hand.y - n] : [r.hand.x + n, r.hand.y + off]);
const shown = r => +r.e.getAttribute('aria-valuenow'), box = r => r.e.querySelector('input');
const does = {
  down(r) { r.was = shown(r); r.from = r.sets.length; const o = r.e.lastChild.box; if (r.c.on === 'number') r.hand.down(r.e, o.left + 9, o.top + 9); else r.hand.down(r.e, AT.left + 21, AT.top + (r.c.stands ? 150 : 21)); },
  on(r) { r.hand.move(...by(r, 20)); }, back(r) { r.hand.move(...by(r, -30)); }, past(r) { r.hand.move(...by(r, 900)); r.hand.move(...by(r, -900)); }, fine(r) { r.hand.move(...by(r, 20), { shiftKey: true }); },
  wait: r => r.g.wait(400), scroll(r) { const x = r.c.scrolls === 'x'; r.hand.move(r.hand.x + (x ? 20 : 0), r.hand.y + (x ? 0 : 20)); }, more: r => does.scroll(r),
  across(r) { const x = r.c.scrolls !== 'x'; r.hand.move(r.hand.x + (x ? 20 : 0), r.hand.y - (x ? 0 : 20)); },
  up: r => r.hand.up(), cancel: r => r.hand.cancel(), second(r) { r.other.down(r.g.root, 300, 500); }, stray(r) { r.hand.move(r.hand.x + 15, r.hand.y + 15); }, upAll(r) { r.other.up(); r.hand.up(); r.g.wait(5); },
  arrow: r => r.g.key('ArrowUp'), fineArrow: r => r.g.key('ArrowUp', { shiftKey: true }), home: r => r.g.key('Home'), end: r => r.g.key('End'), digit: r => r.g.key('7'), enter: r => r.g.key('Enter'), twice(r) { r.hand.twice(r.e, AT.left + 21, AT.top + (r.c.stands ? 150 : 21)); },
  type(r) { box(r).value = '64.5'; r.g.key('Enter'); }, nonsense(r) { box(r).value = 'loud'; r.g.key('Enter'); }, escape(r) { box(r).value = '3'; r.g.key('Escape'); }, leave(r) { box(r).value = '12'; r.g.root.focus(); },
};
let before = FIRST, steps = 0;
const look = (r, { from, by: did, to }) => {
  const v = shown(r), hands = ['held', 'aside', 'turning', 'fine'].includes(to), P = r.g.win.S88Plain, was = did === 'down' ? r.was : before, stepsWas = did === 'down' ? r.song.steps : steps; before = v; steps = r.song.steps;
  if (!!box(r) !== (to === 'typing')) return box(r) ? 'it asks for a number' : 'it asks for no number';
  if (!!P.dragging !== hands) return hands ? 'nothing says that a hand has it' : 'it still says that a hand has it';
  if (r.e.classList.contains('turning') !== hands) return 'it looks ' + (hands ? 'at rest' : 'as if turned');
  if (v < LOW || v > HIGH) return 'it goes out of its range: ' + v;
  if (r.song.v !== v) return `it shows ${v} and the song has ${r.song.v}`;
  if (did === 'cancel' || to === 'lost') { if (v !== r.was) return `taken back, it stands at ${v} and not ${r.was}`; }
  if (['asked', 'passing', 'held', 'aside'].includes(to) && v !== r.was) return 'it turned under a finger that was passing';
  if (did === 'on' && !(v > was || v === HIGH)) return `it went from ${was} to ${v}`;
  if (did === 'on' && from === 'held' && Math.abs(v - was - 10) > 1) return `a tenth of its length moved it ${v - was}`;
  if (did === 'back' && !(v < was || v === LOW)) return `back, it went from ${was} to ${v}`;
  if (did === 'fine' && from === 'held' && Math.abs(v - was - 2) > 0.3) return `finely it moved ${v - was}`;
  if (did === 'arrow' && Math.abs(v - Math.min(HIGH, was + 1)) > 0.051) return `an arrow took it from ${was} to ${v}`;
  const goes = { home: LOW, end: HIGH, type: 64.5, leave: 12, ...r.c.usual && { twice: MADE } }[did]; if (goes != null && v !== goes) return `${did} put it at ${v}`;
  if (['nonsense', 'escape'].includes(did) && v !== was) return `${did} changed it to ${v}`;
  if (did === 'up' && v !== was) return 'letting go moved it';
  if (did === 'up' && r.c.keeps && !r.c.apart && ['turning', 'fine'].includes(from) && r.song.steps - stepsWas !== (v !== r.was ? 1 : 0)) return `one drag is ${r.song.steps - stepsWas} steps of undo`;
  if (hands && new Set(r.sets.slice(r.from).map(q => q.id)).size > 1) return 'one drag is told as several';
  return '';
};
const rows = pairs(MET, can), whole = Object.values(MET).reduce((n, l) => n * l.length, 1); let ways = 0, walked = 0, wrong = 0;
for (const c of rows) {
  const w = await follow({ machine: machine(c), start: () => { before = FIRST; steps = 0; return start(c); }, does, look }); ways += w.ways; walked += w.steps;
  if (w.never.length) { ++wrong; console.log('FAIL nothing leads to ' + w.never); }
  for (const b of w.broken) { ++wrong; console.log(`FAIL ${Object.entries(c).map(q => q.join(' ')).join(', ')}\n     ${b.way.join(', ')}: ${b.why}`); }
}
console.log(wrong ? wrong + ' FAILED' : `ok   the info slider: every step between its states, in ${rows.length} of ${whole} settings: ${ways} gestures, ${walked} steps`);
process.exit(wrong ? 1 : 0);
