// A composer at the graph, with no page: each command it runs is kept with its answer, so that the way to a piece can be
// weighed. Used by the minuets beside this file. node tools/compose/minuet-0.cjs
'use strict';
const path = require('path');
/** the piece, in the line that phrase.put reads, a bar between bars @type {Record<string, string[]>} */
const PIECE = {
  tune: ['d5 [g5 f#5] [g5 a5]', '[g5 e5] c5@2', 'c5 [f#5 e5] [f#5 g5]', '[f#5 d5] b4@2', 'b4 [e5 d5] [e5 f#5]', '[g5 f#5 e5 d5] c5 b4', '[a4 b4] [c#5 d5] [e5 c#5]', 'd5@3'],
  bass: ['g3 [b3 d4] b3', 'c3 [e3 g3] e3', 'f#3 [a3 c4] a3', 'b2 [d3 f#3] d3', 'e3 [g3 b3] g3', 'a2 [c3 e3] c3', 'a2 g3 e3', 'd3 [a3 f#3] d3'],
  tune2: ['[d5 g5 b5 a5] [g5 f#5] [g5 a5]', '[g5 f#5 e5 d5] c5@2', '[c5 f#5 a5 g5] [f#5 e5] [f#5 g5]', '[f#5 e5 d5 c5] b4@2', '[b4 e5 g5 f#5] [e5 d5] [e5 f#5]', '[g5 f#5 e5 d5] [c5 d5 c5 b4] [a4 b4]', '[a4 b4 c#5 d5] [e5 f#5 g5 e5] [c#5 a4]', 'd5@3'],
  tune3: ['[d5 e5] [f#5 e5] [d5 c5]', 'b4 [d5 g5] b5', '[e5 f#5] [g#5 f#5] [e5 d5]', 'c5 [e5 a5] c6', '[c6 b5] [a5 g5] [f#5 e5]', 'd5 [g5 b5] [a5 g5]', '[g5 a5] [b4,g5] [a4,f#5]', '[g4,b4,g5]@3'],
  bass3: ['d3 [f#3 a3] c4', 'g3 [b3 d4] b3', 'e3 [g#3 b3] d4', 'a3 [c4 e4] c4', 'f#3 [a3 d4] c4', 'b2 d3 c3', 'd3 d4 d3', 'g3 d3 g2'],
};
async function begin() {
  const engine = process.env.S88_ENGINE_DIR; if (engine) process.env.S88_ENGINE_DIR = path.resolve(engine);
  const H = require('../../tests/headless').boot(); await H.ready;
  const C = window.S88C, M = window.S88, O = window.S88Ops, P = window.S88Phrase, log = [];
  let said = []; const say = window.S88Host.say; window.S88Host.say = (...a) => { said.push(String(a[0])); return say?.(...a); };
  const run = async (id, args = {}, o = {}) => {
    const was = M.song, front = JSON.stringify(C.front()); said = [];
    let r; try { r = await C.exec(id, args, o); } catch (e) { r = 'threw: ' + e.message; }
    const line = { id, args, o, r, said: said.slice(), wrote: M.song !== was && !O.equal(was, M.song), moved: JSON.stringify(C.front()) !== front };
    log.push(line); return r;
  };
  return { H, C, M, P, log, run, song: () => M.song };
}
/** the notes of some bars of three beats, as numbers: what a hand must work out when a command takes only those */
const numbers = (P, bars, at = 0) => bars.flatMap((bar, k) => { const r = P.read(bar, { key: 7, scale: 'MAJOR', bar: 12 }); if (!r.ok) throw Error(bar + ': ' + r.error); return r.notes.map(n => ({ s: at + k * 12 + n.s, n: n.n, l: n.l })); });
/** how it went */
function weigh(log) {
  const count = f => log.filter(f).length, of = l => JSON.stringify(l.args);
  const refused = l => l.r === false || typeof l.r === 'string' && l.r.startsWith('threw');
  let nums = 0; const look = v => { if (typeof v === 'number') ++nums; else if (v && typeof v === 'object') Object.values(v).forEach(look); }; log.forEach(l => look(l.args));
  return { commands: log.length, wrote: count(l => l.wrote), 'only to get there': count(l => !l.wrote && !refused(l)), refused: count(refused), 'refused, and why': count(l => refused(l) && l.said.length), 'numbers worked out': nums, 'letters typed': log.reduce((n, l) => n + l.id.length + of(l).length, 0) };
}
/** a session by C.run, the contract of the command-graph package: every answer says ok, or why not and what to try */
async function sit() {
  const b = await begin(), log = [];
  const run = async (id, args = {}) => {
    const was = b.M.song, r = await b.C.run(id, args);
    log.push({ id, args, r: r.ok ? true : false, answer: r, said: [r.said || r.why || ''].filter(Boolean), wrote: b.M.song !== was && r.changed });
    return r;
  };
  /** how many of the commands had just been offered: with the same words, or with only the notes left to give */
  const taken = () => log.filter((l, i) => (log[i - 1]?.next || []).some(h => h.command === l.id && (h.ask?.length ? Object.entries(h.args || {}).every(([k, v]) => l.args[k] === v || k === 'bar') : window.S88Ops.equal(h.args, l.args)))).length;
  return { ...b, log, run, taken, next: () => b.C.help.next() };
}
/** what was played, for eyes: each hand's bars, and how loud */
const show = s => { const Q = window.S88Piece, h = Q.hands(s, 0), end = Q.long(s); return [h.right, h.left].map(t => { const l = Q.notes(s, t, 0, end); return { notes: l.length, soft: Math.min(...l.map(n => n.v)), loud: Math.max(...l.map(n => n.v)) }; }); };
module.exports = { PIECE, begin, numbers, show, sit, weigh };
