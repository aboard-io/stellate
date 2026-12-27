// A SHAPE ONE LINE HIGH (ui/kit/plain.js strip: an envelope, an EQ, a filter), its corners taken hold of: every step between its states,
// by a hand with no page. A corner that goes both ways holds two settings, so one drag is still one step, and what is taken back is both.
//   node tests/gestures/strip.test.mjs
import { follow, pairs } from '../../ui/lib/command-graph/index.js';
import { glass } from './glass.mjs';

// (typed finely: they lie between the steps that a hand makes, and only what is moved may be rounded)
const FIRST = { cut: 40.25, res: 30.75 }, W = 200, AT = { left: 60, top: 100 };
const MET = { by: ['mouse', 'pen', 'touch'], corner: ['both', 'across', 'up'], open: [true, false], keeps: [true, false], heard: [false, true] };
const machine = c => {
  const finger = c.by === 'touch', end = { cancel: 'rest', ...finger && { second: 'lost' } };
  return { start: 'rest', states: {
    rest: { down: 'held', right: 'rest', left: 'rest', upArrow: 'rest', twice: 'rest' },
    held: { side: 'turning', height: 'turning', ...!finger && { fine: 'turning' }, up: 'rest', ...end },
    turning: { side: 'turning', height: 'turning', home: 'turning', past: 'turning', up: 'rest', ...end },
    ...finger && { lost: { stray: 'lost', upAll: 'rest' } },
  } };
};
const both = v => ({ cut: v.cut, res: v.res });
function start(c) {
  const song = { ...FIRST, steps: 0 }, S88Doc = { mark: () => ({}), gather() {}, provisional() { const was = both(song); return { keep() { if (song.cut !== was.cut || song.res !== was.res) ++song.steps; }, cancel() { Object.assign(song, was); } }; } };
  const g = glass(['ui/kit/hold.js', 'ui/kit/typed.js', 'ui/kit/plain.js'], c.keeps ? { S88Doc } : {}), P = g.win.S88Plain, told = [];
  const part = (k, label) => P.range({ id: k, label, value: FIRST[k], min: 0, max: 100, def: 50, fine: 0.05, format: v => String(+v.toFixed(2)), set: v => { song[k] = v; told.push(k); }, done() { r.done.push(k); } });
  const r = { c, g, song, told, done: [], hand: g.hand(c.by), other: g.hand('touch'), was: both(song), stepsWas: 0 }, parts = { cut: part('cut', 'Cutoff'), res: part('res', 'Resonance') };
  const e = P.strip({ label: 'Filter', open: c.open, flip() {}, parts, path: f => [[0, 0.5], [f.cut, f.res], [1, 0]], handles: [{ label: 'Corner', at: f => [f.cut, f.res], ...c.corner !== 'up' && { x: ['cut', 1] }, ...c.corner !== 'across' && { y: 'res' } }] });
  g.root.append(e); const way = e.childNodes.find(k => k.classList?.contains('rg-shape')); way.box = { ...AT, width: W, height: 30 }; const dot = way.childNodes.find(k => k.tagName === 'I'); dot.box = { left: 136, top: 115, width: 9, height: 9 };
  g.wait(20); return Object.assign(r, { e, dot, parts });
}
const go = (r, x, y, o) => r.hand.move(r.hand.x + x, r.hand.y + y, o);
const does = {
  down(r) { r.was = both(r.song); r.stepsWas = r.song.steps; r.hand.down(r.dot, 140, 119); }, side: r => go(r, 20, 0), height: r => go(r, 0, -22), fine: r => go(r, 20, -22, { shiftKey: true }),
  home: r => r.hand.move(140, 119), past(r) { go(r, 900, -900); go(r, -1800, 1800); }, up: r => r.hand.up(), cancel: r => r.hand.cancel(),
  second(r) { r.other.down(r.g.root, 300, 500); }, stray: r => go(r, 15, 15), upAll(r) { r.other.up(); r.hand.up(); r.g.wait(5); },
  right: r => { r.was = both(r.song); r.dot.focus(); r.g.key('ArrowRight'); }, left: r => { r.was = both(r.song); r.dot.focus(); r.g.key('ArrowLeft'); }, upArrow: r => { r.was = both(r.song); r.dot.focus(); r.g.key('ArrowUp'); },
  twice: r => { r.hand.twice(r.dot, 140, 119); },
};
const look = (r, { from, by, to }) => {
  const { c, song, was } = r, hands = ['held', 'turning'].includes(to), x = c.corner !== 'up', y = c.corner !== 'across', same = song.cut === was.cut && song.res === was.res, all = `${song.cut} and ${song.res}, from ${was.cut} and ${was.res}`;
  if (c.heard) r.g.wait(20); // (or the page draws later than the hand goes)
  if (!!r.g.win.S88Plain.dragging !== hands) return hands ? 'nothing says that a hand has it' : 'it still says that a hand has it';
  if (r.e.classList.contains('turning') !== hands) return 'it looks ' + (hands ? 'at rest' : 'as if turned');
  for (const k of ['cut', 'res']) if (+r.parts[k].getAttribute('aria-valuenow') !== song[k]) return `${k} shows ${r.parts[k].getAttribute('aria-valuenow')} and the song has ${song[k]}`;
  if ((by === 'cancel' || to === 'lost') && !same) return `taken back, it stands at ${all}`;
  if (to === 'held' && !same) return 'a press moved it: ' + all;
  if (by === 'home' && !same) return `the hand is back where it began, and it stands at ${all}`;
  if (from === 'held' && by === 'side' && song.res !== was.res) return `a drag along changed what goes up and down: ${all}`;
  if (from === 'held' && by === 'height' && song.cut !== was.cut) return `a drag up changed what goes along: ${all}`;
  if (!x && song.cut !== was.cut && by !== 'twice' || !y && song.res !== was.res && by !== 'twice') return `it moved a setting that it does not hold: ${all}`;
  if (from === 'held' && by === 'side' && x && Math.abs(song.cut - was.cut - 10) > 0.6) return `a tenth of its width moved it ${song.cut - was.cut}`;
  if (from === 'held' && by === 'height' && y && Math.abs(song.res - was.res - 20) > 0.6) return `22 px up moved it ${song.res - was.res}`;
  if (from === 'held' && by === 'fine' && x && Math.abs(song.cut - was.cut - 2) > 0.6) return `finely it moved ${song.cut - was.cut}`;
  if (by === 'up' && c.keeps && song.steps - r.stepsWas !== (same ? 0 : 1)) return `one drag is ${song.steps - r.stepsWas} steps of undo`;
  if (by === 'right' && x && !(song.cut > was.cut) || by === 'left' && x && !(song.cut < was.cut) || by === 'upArrow' && y && !(song.res > was.res)) return `an arrow left it at ${all}`;
  if (by === 'twice' && (x && song.cut !== 50 || y && song.res !== 50)) return `a double press put it at ${all}`;
  const f = r.parts, near = (k, side) => Math.abs(parseFloat(r.dot.style[side]) - f[k].share * 100) < 0.02;
  if (!r.dot.style.left || !near('cut', 'left') || !near('res', 'bottom')) return `the corner is drawn at ${r.dot.style.left}, ${r.dot.style.bottom}, and its settings are at ${song.cut}, ${song.res}`;
  return '';
};
const rows = pairs(MET), whole = Object.values(MET).reduce((n, l) => n * l.length, 1); let ways = 0, steps = 0, wrong = 0;
for (const c of rows) {
  const w = await follow({ machine: machine(c), start: () => start(c), does, look }); ways += w.ways; steps += w.steps;
  if (w.never.length) { ++wrong; console.log('FAIL nothing leads to ' + w.never); }
  for (const b of w.broken) { ++wrong; console.log(`FAIL ${Object.entries(c).map(q => q.join(' ')).join(', ')}\n     ${b.way.join(', ')}: ${b.why}`); }
}
console.log(wrong ? wrong + ' FAILED' : `ok   the shape in a line: every step between its states, in ${rows.length} of ${whole} settings: ${ways} gestures, ${steps} steps`);
process.exit(wrong ? 1 : 0);
