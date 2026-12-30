// AN LFO'S PICTURE (ui/kit/lfo-shape.js), each of its handles taken hold of on a true song: every step between its states, by a hand with no
// page. One drag is one step of undo, one taken back changes nothing, a handle stands where its setting says, and the line that is drawn is
// what the LFO gives.
//   node tests/gestures/lfo-shape.test.mjs
import assert from 'node:assert/strict';
import { begin } from '../../tools/compose/session.cjs';
import { follow, pairs } from '../../ui/lib/command-graph/index.js';
import { glass } from './glass.mjs';

const { M, C } = await begin(), { S88App: A, S88Doc: Doc, S88D: D, S88L10n: L } = window;
const T = 2, two = (/** @type {number} */ n) => String(+n.toFixed(2)), Units = { number: two, percent: two, degrees: two, ms: two, seconds: two }, W = 600, H = 160, WAY = { left: 100, top: 100, width: W, height: H }, NOTE = { left: 100, top: 290, width: W, height: 54 };
// what each handle holds, and which way a hand has to go for more of it
const HOLDS = { point1: ['pts', 'both'], bend1: ['pts', 'up'], phase: ['phase', 'across'], skew: ['skew', 'across'], rate: ['rate', 'across'], smooth: ['glide', 'across'], depth: ['depth', 'up'], wait: ['wait', 'across'], fade: ['delay', 'across'] };
const MET = { by: ['mouse', 'pen', 'touch'], handle: Object.keys(HOLDS), kind: ['stock', 'drawn'], time: ['free', 'synced'], up: [false, true], runs: ['note', 'once'] };
const machine = c => {
  const finger = c.by === 'touch', way = HOLDS[c.handle][1], end = { cancel: 'rest', ...finger && { second: 'lost' } }, go = { ...way !== 'up' && { side: 'turning' }, ...way !== 'across' && { height: 'turning' } };
  return { start: 'rest', states: { rest: { down: 'held', key: 'rest' }, held: { ...go, up: 'rest', ...end }, turning: { ...go, past: 'turning', home: 'turning', up: 'rest', ...end }, ...finger && { lost: { stray: 'lost', upAll: 'rest' } } } };
};
const first = () => {
  const l = M.song.tracks[T]?.patch.lfo[0];
  if (!l) throw Error('Missing LFO');
  return l;
};
const text = () => JSON.stringify(first()), lfo = () => M.lfo(first());
function start(c) {
  const s = A.INIT.song(), had = { shape: 1, depth: 60, rate: 60, div: c.time === 'synced' ? 5 : 0, phase: 90, glide: 20, skew: 10, uni: c.up ? 1 : 0, wait: 300, delay: 500, once: c.runs === 'once' ? 1 : 0 };
  s.tracks[T].patch.lfo = [0, 1, 2, 3].map(() => M.lfo(c.kind === 'drawn' ? { ...had, shape: 11, pts: [[0, -80, 0], [300, 70, 40], [700, -20, -30]] } : had)); Doc.load(s);
  const g = glass(['ui/kit/frames.js', 'ui/kit/hold.js', 'ui/kit/plain.js', 'ui/kit/lfo-shape.js'], { S88: M, S88D: D, S88L10n: L, S88Units: Units, S88Doc: Doc });
  const run = (/** @type {string} */ id, /** @type {object} */ args, /** @type {string} */ merge) => C.exec(id, { k: 0, ...args }, { at: { track: T }, ...merge && { merge } }), p = g.win.S88LfoShape.plot({ name: 'LFO 1', song: `tracks.${T}.patch.lfo.0`, lfo, run, bpm: () => 120 });
  g.root.append(p.el); const [way, note] = p.el.querySelectorAll('.rg-shape'); way.box = WAY; note.box = NOTE; way.clientWidth = W; way.clientHeight = H; p.redraw();
  const at = id => p.el.querySelectorAll('i').find(e => e.dataset.k === 'lfoh.' + id);
  return { c, g, p, at, way, hand: g.hand(c.by), other: g.hand('touch'), was: text(), x: 0, y: 0 };
}
const more = r => HOLDS[r.c.handle][1], go = (r, x, y) => r.hand.move(r.hand.x + x, r.hand.y + y);
const does = {
  down(r) { const e = r.at(r.c.handle), b = e.parentElement.box; r.was = text(); r.x = b.left + parseFloat(e.style.left) / 100 * b.width; r.y = b.top + b.height - parseFloat(e.style.bottom) / 100 * b.height; r.hand.down(e, r.x, r.y); },
  side: r => go(r, 40, 0), height: r => go(r, 0, -24), past(r) { go(r, more(r) === 'up' ? 0 : 900, more(r) === 'across' ? 0 : -900); }, home: r => r.hand.move(r.x, r.y), up: r => r.hand.up(), cancel: r => r.hand.cancel(),
  second: r => r.other.down(r.g.root, 5, 5), stray: r => go(r, 15, 15), upAll(r) { r.other.up(); r.hand.up(); r.g.wait(5); },
  key(r) { r.was = text(); r.at(r.c.handle).focus(); r.g.key(more(r) === 'up' ? 'ArrowDown' : 'ArrowLeft'); r.g.key(more(r) === 'up' ? 'ArrowDown' : 'ArrowLeft'); }
};
const look = (r, { from, by, to }) => {
  const now = text(), same = now === r.was, l = lfo(), e = r.at(r.c.handle), hands = to === 'held' || to === 'turning', key = r.c.handle === 'rate' && l.div ? 'div' : HOLDS[r.c.handle][0], old = JSON.parse(r.was);
  if (!!r.g.win.S88Plain.dragging !== hands) return hands ? 'nothing says that a hand has it' : 'it still says that a hand has it';
  if (!e) return 'the handle is gone';
  if ((by === 'cancel' || to === 'lost' || to === 'held') && !same) return 'nothing should have changed: ' + now;
  // (a stock shape becomes points with the first that is moved, and what it gives is the same. Away and back is as before in what is held)
  if (by === 'home' && r.c.handle !== 'rate' && r.c.kind === 'drawn' && !same) return `back where it began, and it is ${now}, from ${r.was}`;
  if (from === 'held' && ['side', 'height'].includes(by) && same) return 'it moved nothing';
  if (!same && key !== 'pts') for (const k of Object.keys(l)) if (k !== key && JSON.stringify(l[k]) !== JSON.stringify(M.lfo(old)[k])) return `it moved ${k} too`;
  if (by === 'up' && !same) { const put = text(); C.exec('edit.undo'); if (text() !== r.was) return `one Undo leaves ${text()}, not ${r.was}`; C.exec('edit.redo'); if (text() !== put) return 'and Redo is not what was undone'; r.p.redraw(); }
  if (by === 'key' && same && l[key] > (key === 'glide' ? 0 : key === 'skew' ? -100 : 0)) return 'the arrow did nothing';
  for (const q of r.p.el.querySelectorAll('i')) { const x = parseFloat(q.style.left), y = parseFloat(q.style.bottom); if (!(x >= -0.01 && x <= 100.01 && y >= -0.01 && y <= 100.01) && !hands) return `${q.dataset.k} is drawn at ${x}, ${y}`; if (+q.getAttribute('aria-valuenow') < +q.getAttribute('aria-valuemin') || +q.getAttribute('aria-valuenow') > +q.getAttribute('aria-valuemax')) return q.dataset.k + ' says it is past its end'; }
  return '';
};
let wrong = 0, ways = 0, steps = 0; const rows = pairs(MET), whole = Object.values(MET).reduce((n, l) => n * l.length, 1);
for (const c of rows) {
  const w = await follow({ machine: machine(c), start: () => start(c), does, look }); ways += w.ways; steps += w.steps;
  if (w.never.length) { ++wrong; console.log('FAIL nothing leads to ' + w.never); }
  for (const b of w.broken) { ++wrong; console.log(`FAIL ${Object.entries(c).map(q => q.join(' ')).join(', ')}\n     ${b.way.join(', ')}: ${b.why}`); }
}
console.log(wrong ? wrong + ' FAILED' : `ok   an LFO's handles: every step between their states, in ${rows.length} of ${whole} settings: ${ways} gestures, ${steps} steps`);

// ---- points come and go, steps are drawn across, and the line is what the LFO gives
const test = (/** @type {string} */ name, /** @type {()=>void} */ check) => { try { check(); console.log('ok  ', name); } catch (e) { ++wrong; console.log('FAIL', name, String(e)); } };
const plain = { by: 'mouse', handle: 'point1', kind: 'drawn', time: 'free', up: false, runs: 'note' };
test('pressed twice the line gets a point and a point goes, each one step', () => {
  const r = start(plain), n = () => lfo().pts.length; r.g.doc.send(r.way, new r.g.win.Event('dblclick', { clientX: 250, clientY: 130 }));
  assert.equal(n(), 4); assert.equal(r.p.el.querySelectorAll('i').filter(e => e.dataset.k.startsWith('lfoh.point')).length, 4); C.exec('edit.undo'); assert.equal(n(), 3); r.p.redraw();
  r.at('point1').focus(); r.g.key('Delete'); assert.equal(n(), 2); C.exec('edit.undo'); assert.equal(n(), 3);
});
test('a mouse takes a new point out of the line in one press, and a press alone adds none', () => {
  const r = start(plain), was = text(), y = 260 - 160 * (M.lfoPoints(lfo().pts, 0.5) / 2 + 0.5), x = 100 + 300 * (0.5 + 0.05 * 0.98);
  r.hand.down(r.way, x, y); r.hand.up(); assert.equal(text(), was);
  r.hand.down(r.way, x, y); r.hand.move(x, y - 30); r.hand.move(x, y - 40); r.hand.up();
  assert.equal(lfo().pts.length, 4); assert.ok(Math.abs((lfo().pts[2]?.[1] ?? NaN) - (M.lfoPoints(JSON.parse(was).pts, 0.5) * 100 + 50)) < 2, text());
  C.exec('edit.undo'); assert.equal(text(), was);
  r.p.redraw(); r.hand.down(r.way, x, y); r.hand.move(x, y - 30); r.hand.cancel(); assert.equal(text(), was);
});
test('a fast hand draws every step that it passes, in one step of undo', () => {
  const r = start(plain); C.exec('lfo.put', { k: 0, lfo: { shape: 11, pts: [], steps: Array(8).fill(0), skew: 0 } }, { at: { track: T } }); r.p.redraw(); const was = text();
  r.hand.down(r.way, 101, 259); r.hand.move(100 + W / 2 - 1, 101); r.hand.up();
  const s = lfo().steps; assert.ok((s[0] ?? 0) < -90 && (s[7] ?? 0) > 90 && s.every((v, i) => !i || v > (s[i - 1] ?? NaN)), s.join()); C.exec('edit.undo'); assert.equal(text(), was);
});
test('the line that is drawn is what the LFO gives, at its depth, and up only stands on the floor', () => {
  for (const up of [false, true]) {
    const r = start({ ...plain, up }), l = lfo(), d = r.way.querySelector('path.l') || r.way.querySelectorAll('path').find(e => e.getAttribute('class') === 'l'), ys = [...d.getAttribute('d').matchAll(/[ML][\d.]+ ([-\d.]+)/g)].map(m => 1 - m[1] / 100), want = M.lfoPicture({ ...l, phase: 0 }, 2, ys.length - 1);
    ys.forEach((y, i) => assert.ok(Math.abs(y - (up ? l.depth / 100 * ((want[i] ?? NaN) + 1) / 2 : 0.5 + l.depth / 200 * (want[i] ?? NaN))) < 0.001, i + ': ' + y));
  }
});
process.exit(wrong ? 1 : 0);
