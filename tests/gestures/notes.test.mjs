// THE GRID OF NOTES under each tool, every step of a press (ui/daw-note-hands.js, ui/daw-note-space.js), with no page. A press is the
// same few states whichever tool is in hand: held, going, let go or taken away. What may be so of all of them is looked at in every
// step; what each tool means is the manual's table (ui/docs/notes.md, "The tools"), once each. Conditions meet two by two.
//   node tests/gestures/notes.test.mjs
import { createRequire } from 'node:module';
import { follow, pairs } from '../../ui/lib/command-graph/index.js';

const require = createRequire(import.meta.url), say = s => process.stdout.write(s + '\n');
const { desk } = require('../../tools/compose/desk.cjs'), d = await desk(), { M, C } = d, D = window.S88Doc, E = window.S88Edits, G = d.grid, R = window.S88App.U.roll;
const copy = v => JSON.parse(JSON.stringify(v)), CHOSEN = { keys: 2, mono: 1, drum: 0 };
await C.run('song.init');
/** two notes that touch, one of them long, and one by itself. The spare hit is on an odd step so a two-step move never lands on its twin */
const LIES = { keys: [[2, 62, 2], [4, 62, 4], [10, 67, 2], [2, 65, 2]], mono: [[2, 62, 2], [4, 62, 4], [10, 67, 2]], drum: [[2, 2, 1], [5, 2, 1], [10, 5, 1]] };
const song = {};
for (const kind of Object.keys(LIES)) { d.U.t = CHOSEN[kind]; d.run('track.select', { t: d.U.t }); G.anew(); d.run('note.add', { notes: LIES[kind].map(([s, n, l]) => ({ s, n, l })) }); song[kind] = JSON.stringify(M.song); await C.run('song.init'); }

const MET = { kind: ['keys', 'mono', 'drum'], 
  // (what a press is depends on the tool and on what lies under it together, so the two are one condition)
  press: ['select', 'draw', 'brush', 'eraser', 'scissors', 'glue', 'loudness', 'line'].flatMap(tool => ['empty', 'note', 'chosen', 'edge'].map(on => tool + ' ' + on)),
  keys: ['', 'shift', 'alt', 'own'], snap: [1, 2, 0], way: ['along', 'up', 'both', 'far'] };
const can = c => !(c.kind === 'drum' && /edge|scissors|glue|line/.test(c.press || '')), whole = c => { const [tool, on] = c.press.split(' '); return { ...c, tool, on }; };
/** a press: a tremble of the hand is no drag */
const MACHINE = { start: 'rest', states: {
  rest: { down: 'held', twice: 'rest' }, held: { tremble: 'held', go: 'going', up: 'rest', cancel: 'rest' }, going: { go: 'going', home: 'going', up: 'rest', cancel: 'rest' },
} };
const all = () => d.pat().notes, plain = l => JSON.stringify(l.map(n => [n.s, n.o || 0, n.n, n.l, n.x || null]).sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[3] - b[3] || a[1] - b[1]));
function start(c, free = false) { // (free: the note that has nothing beside it on its row)
  D.load(JSON.parse(song[c.kind])); D.clearHistory?.(); d.U.t = CHOSEN[c.kind]; d.U.k = 0; d.U.len = 0; G.anew(); d.run('track.select', { t: d.U.t }); d.run('roll.' + c.tool); R.snap = c.snap;
  const l = LIES[c.kind], touched = c.on === 'empty' ? -1 : c.on === 'edge' ? 1 : free ? 3 : 0; d.run('sel.set', { idxs: c.on === 'chosen' ? [touched, 2] : c.on === 'edge' ? [1, 2] : [] });
  G.see(l[0][1]); const [s, n, long] = touched < 0 ? [12, l[0][1], 1] : l[touched], from = c.on === 'edge' ? G.at(s + long, n, 0) : G.at(s, n); if (c.on === 'edge') from.x -= 3;
  return { c, from, touched, p: { ...from }, before: copy(all()), moves: 0 };
}
const event = (r, p = r.p) => ({ ...p, shiftKey: r.c.keys === 'shift', altKey: r.c.keys === 'alt', metaKey: r.c.keys === 'own', ctrlKey: false });
const to = (r, x, y) => { const a = { ...r.p }; for (let i = 1; i <= 4; ++i) { r.p = { x: a.x + (x - a.x) * i / 4, y: a.y + (y - a.y) * i / 4 }; G.move(event(r)); } };
const fresh = r => { r.before = copy(all()); r.song = JSON.stringify(M.song); r.depth = D.history.length; r.p = { ...r.from }; };
const does = {
  down(r) { fresh(r); G.down(event(r)); }, tremble(r) { to(r, r.from.x + 1, r.from.y + 1); },
  go(r) { ++r.moves; const w = G.step, h = G.row, { way } = r.c; if (way === 'far') to(r, r.from.x + (r.moves % 2 ? 9000 : -9000), r.from.y + (r.moves % 2 ? -9000 : 9000)); else to(r, r.p.x + (way === 'up' ? 0 : 2 * w), r.p.y - (way === 'along' ? 0 : 2 * h)); },
  home(r) { to(r, r.from.x, r.from.y); }, up(r) { r.shown = plain(G.now().notes); G.up(event(r)); }, cancel(r) { G.cancel(); },
  twice(r) { fresh(r); for (let i = 0; i < 2; ++i) { G.down(event(r)); G.up(event(r)); } },
};
const AT_ONCE = ['scissors', 'glue']; // (a press with these is done as it goes down)
const look = (r, { by, to: state }) => {
  const { c } = r, l = all(), grid = d.pat().len, now = JSON.stringify(M.song), wrote = D.history.length - r.depth;
  if (AT_ONCE.includes(c.tool) || c.tool === 'loudness') { if (by === 'cancel' || state !== 'rest') return ''; }
  if (state !== 'rest' && now !== r.song) return 'it is written before it is let go';
  if (by === 'cancel' && now !== r.song) return 'taken away, it has changed the song';
  const shaping = c.tool === 'draw' && c.keys === 'shift' && c.kind !== 'drum';
  if (state === 'going' && c.on === 'chosen' && ['select', 'draw', 'brush'].includes(c.tool) && !shaping) { // (what is moved together keeps its shape, at the edge of the grid too)
    const shown = G.now(), two = [...shown.on].map(i => shown.notes[i]).sort((a, b) => E.noteStart(a) - E.noteStart(b)), was = [r.before[0], r.before[2]], lies = l => E.noteStart(l[1]) - E.noteStart(l[0]);
    if (two.length !== 2) return `moving two notes, ${two.length} are shown chosen`;
    if (Math.abs(lies(two) - lies(was)) > 0.011 || two[1].n - two[0].n !== was[1].n - was[0].n) return `two notes moved together have come apart: ${plain(two)}`;
  }
  if (by === 'up' && G.box) return 'its box is still drawn';
  if (state === 'rest' && plain(G.now().notes) !== plain(l)) return 'what is drawn is not the song';
  if (by === 'up' && !AT_ONCE.includes(c.tool) && plain(l) !== r.shown && !(c.tool === 'eraser' || r.moves === 0)) return `it showed ${r.shown} and wrote ${plain(l)}`;
  if (by === 'up' && wrote > 1) return `one gesture is ${wrote} steps of undo`;
  // A note begins in the pattern and may ring past its end.
  for (const n of l) if (!(n.s >= 0 && n.s < grid && E.noteStart(n) < grid && n.l > 0 && n.n >= 0 && n.n < 128)) return 'a note outside the grid: ' + JSON.stringify(n);
  for (const a of l) for (const b of l) if (a !== b && a.n === b.n && E.noteStart(a) <= E.noteStart(b) && E.noteStart(a) + (c.kind === 'drum' ? 0.5 : a.l) > E.noteStart(b) + 0.011) return `two notes on one key at once: ${JSON.stringify(a)} ${JSON.stringify(b)}`;
  if (d.sel().some(i => i < 0 || i >= l.length)) return 'a note is chosen that is not there';
  if (by === 'up' && wrote === 1) { const after = plain(l); D.undo(); const back = JSON.stringify(M.song) === r.song; D.redo(); if (!back) return 'Undo does not put it back'; if (plain(all()) !== after) return 'Redo does not do it again'; }
  return '';
};
let wrong = 0, ways = 0, steps = 0; const rows = pairs(MET, can).map(whole), said = {};
for (const c of rows) {
  const w = await follow({ machine: MACHINE, start: () => start(c), does, look }); ways += w.ways; steps += w.steps;
  for (const b of w.broken) { ++wrong; const k = b.why.replace(/[\d.,-]+/g, '#').slice(0, 60); (said[k] ||= []).push(`${c.kind}, ${c.press}, ${c.keys || 'no key'}, snap ${c.snap}, ${c.way}: ${b.way.join(', ')}: ${b.why}`); }
}
for (const l of Object.values(said)) { say(`FAIL ${l.length} times. ${l[0].slice(0, 420)}`); for (const x of l.slice(1, 3)) say('       ' + x.slice(0, 200)); }

// ---- the manual's table: what each tool does, and nothing else
/** how many notes more, and of those that were there: moved in time, in pitch, longer; and what is chosen */
const TABLE = [
  ...['select', 'draw', 'brush'].flatMap(tool => [[tool, 'note', '', 'press', 'chosen'], [tool, 'note', '', 'drag', 'moved'], [tool, 'edge', '', 'drag', 'longer'], [tool, 'note', '', 'twice', 'gone'], [tool, 'note', 'alt', 'drag', 'copied']]),
  ['select', 'note', 'shift', 'press', 'chosen'], ['select', 'note', 'shift', 'drag', 'moved'], ['select', 'chosen', '', 'drag', 'both moved'],
  ['select', 'empty', '', 'press', 'nothing'], ['select', 'empty', '', 'twice', 'one more'], ['select', 'empty', '', 'drag', 'nothing'], ['draw', 'empty', 'own', 'drag', 'nothing'], ['draw', 'empty', '', 'press', 'one more'], ['draw', 'empty', '', 'drag', 'one more, longer'],
  ['brush', 'empty', '', 'press', 'one more'], ['brush', 'empty', '', 'drag', 'several more'], ['line', 'empty', '', 'press', 'one more'], ['line', 'empty', '', 'drag', 'several more'], ['eraser', 'empty', '', 'press', 'nothing'],
  ['eraser', 'note', '', 'press', 'gone'], ['eraser', 'note', '', 'drag', 'two gone'], ['line', 'note', '', 'drag', 'reshaped'], ['draw', 'note', 'shift', 'drag', 'reshaped'], ['scissors', 'edge', '', 'middle', 'cut'], ['glue', 'note', '', 'press', 'joined'], ['loudness', 'note', '', 'drag', 'louder'],
];
const is = (r, a, b) => {
  const more = b.length - a.length, same = plain(a) === plain(b), one = b[r.touched], was = a[r.touched];
  if (r.touched < 0) return { nothing: same, 'one more': more === 1, 'one more, longer': more === 1 && b.at(-1).l > 2, 'several more': more > 1 };
  if (!one || more < 0) return { gone: more === -1, 'two gone': more === -2, joined: more === -1 && one.l > was.l };
  return { chosen: same && d.sel().includes(r.touched), moved: more === 0 && !same && one.s !== was.s && one.l === was.l, longer: more === 0 && one.l > was.l && one.s === was.s, copied: more === 1 && plain(b.slice(0, a.length)) === plain(a),
    'both moved': [r.touched, 2].every(i => b[i].s === a[i].s + 2), reshaped: more === 0 && !same && b.every((n, i) => n.s === a[i].s && n.l === a[i].l), cut: more === 1 && !same, louder: more === 0 && one.v > was.v };
};
for (const [tool, on, keys, how, meant] of TABLE) {
  const r = start({ kind: 'keys', tool, on, keys, snap: 1, way: meant === 'louder' ? 'up' : 'along' }, /moved|copied/.test(meant)); if (how === 'middle') { r.from.x -= 2 * G.step; r.p = { ...r.from }; }
  if (how === 'twice') does.twice(r); else { does.down(r); if (how === 'drag') { does.go(r); } does.up(r); }
  if (!is(r, r.before, all())[meant]) { ++wrong; say(`FAIL the manual says that ${tool} on ${on}${keys && ' with ' + keys}, ${how}, is: ${meant}. ${plain(r.before)} became ${plain(all())}, chosen ${d.sel()}`); }
}

// ---- where the very place, distance or order of the presses matters
const take = (tool, kind = 'keys') => start({ kind, tool, on: 'note', keys: '', snap: 1 });
const press = p => { G.down(p); G.up(p); };
const chosen = (...idxs) => d.sel().length === idxs.length && idxs.every(i => d.sel().includes(i));
const check = (ok, why) => { if (!ok) { ++wrong; say('FAIL ' + why); } };
{
  const r = take('draw', 'drum'); press(r.from);
  check(plain(all()) === plain(r.before.slice(1)), 'one press of the pencil should take out just the hit under it');
}
{
  take('select'); const end = G.at(6, 63);
  G.down(G.at(1, 61)); G.move(end); G.up(end);
  check(chosen(0, 1), `the box should choose 0 and 1, chose [${d.sel()}]`);
}
{
  const r = take('loudness'); d.run('notes.set', { to: [[0, { v: 80 }]] });
  does.down(r); to(r, r.from.x, r.from.y - 10); does.up(r);
  check(r.before[0].v === 80 && all()[0]?.v === 90 && plain(all()) === plain(r.before), `ten pixels up from 80 should give 90, got ${all()[0]?.v}`);
}
{
  const r = take('eraser'), end = G.at(5, 62);
  G.down(r.from); G.move(end);
  const { out } = G.now();
  check(out.size === 2 && out.has(0) && out.has(1) && plain(all()) === plain(r.before), `the eraser should show just 0 and 1 going before release, showed [${[...out]}]`);
  G.up(end);
}
for (const last of [0, 2]) {
  const r = take('select'), a = r.from, b = G.at(10, 67);
  press(a); press({ ...b, shiftKey: true });
  check(chosen(0, 2), `Shift should add 2 to 0, chose [${d.sel()}]`);
  press(last === 0 ? a : b);
  check(plain(all()) === plain(r.before) && chosen(last), `after 0 and Shift-2, a press should choose ${last} alone and erase nothing`);
}
{
  const r = take('line'); press(G.at(15, 62));
  check(plain(all()) === plain(r.before.concat({ s: 15, n: 62, l: 1 })), 'Line should write one step at the end of the pattern');
}
{
  const r = take('line'), end = G.at(4, 65);
  G.down(G.at(10, 67)); G.move(end); G.up(end);
  check(plain(all()) === plain(r.before.map((n, i) => i === 1 ? { ...n, n: 65 } : n)), 'Line going left should change the pitch at step 4 to 65 and keep the rhythm');
}
say(wrong ? wrong + ' FAILED' : `ok   the grid of notes: every step of a press in ${rows.length} of ${Object.values(MET).reduce((n, l) => n * l.length, 1)} settings (${ways} gestures, ${steps} steps), and ${TABLE.length} lines of the manual's table`);
process.exit(wrong ? 1 : 0);
