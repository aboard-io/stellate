// A GUEST COMPOSES: a list of commands and hand motions from a file is played on the simulated desk, and each says what came of it and
// what the app would suggest next. The sheet is all that a guest needs to know.
//   node tools/compose/guest.cjs --sheet             what can be asked for, written from the graph
//   node tools/compose/guest.cjs STEPS.json          { steps: [["score.begin", { ... }], ["hand.note", { s, n, l }], ...] }
'use strict';
const fs = require('fs'), { desk } = require('./desk.cjs'), w = s => process.stdout.write(s + '\n');
const HAND = {
  'hand.tool': 'Take a tool: { tool: "draw" | "line" | "select" | "brush" | "eraser" }',
  'hand.turn': 'Bring the other hand to the front: { to: "right" | "left" }',
  'hand.note': 'With the pencil, write one note: { s, n, l }. s is the start in sixteenths from 0, n the pitch by MIDI number, l its length in sixteenths',
  'hand.line': 'One stroke of the Line, from a place to others: { points: [[s, n], [s, n], ...] }. It begins on a rest: a run. It begins on a note: the notes there keep their rhythm and take the line',
  'hand.move': 'Drag a note to another pitch or time: { s, n, to: [s, n] }',
  'hand.out': 'Press a note twice: it goes. { s, n }',
};
(async () => {
  const d = await desk(), { C, hand } = d;
  if (process.argv[2] === '--sheet') {
    for (const [k, v] of Object.entries(HAND)) w(`${k}  ${v}`);
    for (const c of Object.keys(require('../../ui/spl/commands.json')).filter(id => /^score\./.test(id))) {
      const a = C.help.about(c), l = C.argsOf(c, {}, { now: false });
      w(`${c}  ${a.doc || a.tip || C.describe(c, {}).tip}`);
      for (const q of l) w(`    ${q.name}${q.optional ? '?' : ''}: ${q.type}${q.tip ? '. ' + q.tip : ''}${q.choices ? ' [' + q.choices.map(x => (x && x.value) ?? x).join(', ') + ']' : ''}`);
      for (const x of a.examples || []) w(`    e.g. ${x.say}: ${JSON.stringify(x.args || x.input)}`);
    }
    process.exit();
  }
  const { steps } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), at = q => hand.reach('notes', q);
  /** the part that a place of the piece is in comes to the front, and the place is counted from its start */
  const here = v => { let from = 0; for (const [k, q] of d.song().sections.entries()) { const long = q.bars * 16; if (v < from + long) { if (d.U.k !== k) d.go(k, d.U.t); return v - from; } from += long; } return v; };
  const does = {
    'hand.tool': a => hand.press('roll.' + a.tool), 'hand.turn': a => d.hand2(a.to), 'hand.note': a => d.note(here(a.s), a.n, a.l),
    'hand.line': a => { const p = a.points.map(([s, n]) => ({ s: here(a.points[0][0]) + s - a.points[0][0], n })); for (const q of p) at(q); return hand.drag('notes', p[0], p.at(-1), undefined, p.slice(1, -1)); },
    'hand.move': a => { const s = here(a.s), to = { s: s + a.to[0] - a.s, n: a.to[1] }; at({ s, n: a.n }); at(to); return hand.drag('notes', { s, n: a.n }, to); },
    'hand.out': a => { const s = here(a.s); at({ s, n: a.n }); return hand.twice('notes', { s, n: a.n }); },
  };
  let bad = 0, changed = 0, i = 0;
  for (const [id, args = {}] of steps) {
    const was = d.song(); let r;
    try { r = does[id] ? does[id](args) || { ok: true } : id.startsWith('hand.') ? { ok: false, why: `There is no ${id}` } : await C.run(id, args); } catch (e) { r = { ok: false, why: e.message }; }
    if (id === 'score.begin') { d.U.k = d.U.t = 0; d.run('track.select', { t: 0 }); }
    const other = d.song() !== was; if (!r.ok) ++bad; if (other) ++changed;
    const next = C.help.next({ most: 2 }).map(q => `${q.command} ${JSON.stringify(q.args || {})}: ${q.why}`);
    w(`${++i}. ${id} ${JSON.stringify(args)}\n   ${r.ok ? (other ? r.said || 'done' : 'nothing changed' + (r.said ? ': ' + r.said : '')) : 'NO: ' + r.why}${next.length ? '\n   suggests ' + next.join('\n   suggests ') : ''}`);
  }
  const all = window.S88Piece.bars(d.song());
  w(`\nTHE PIECE: ${d.song().name}, ${all} bars`);
  for (let b = 1; b <= all; b += 4) { const r = await C.run('score.read', { bars: `${b}-${Math.min(all, b + 3)}` }); for (const [k, v] of Object.entries(r.gave || {})) w(`${k} ${b}: ${v}`); }
  w(`\n${steps.length} steps, ${bad} refused, ${changed} changed the piece`);
  process.exit();
})().catch(e => { w(String(e.stack)); process.exit(1); });
