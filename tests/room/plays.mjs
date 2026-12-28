// WHAT IS HEARD, KIND BY KIND, and THE COMMANDS THAT SAY WHAT THEY NEED: two parts of the proof that walks do not reach by chance.
//   kinds(m, part, of)      every kind in a room of its own with four notes to play (and a mainspring's belt, if no note plays it and it takes one): finite, under the limit, and heard if notes play it
//   starts(m, part, of, all) every whole table: the same, dying away when stopped, and at the same place after a jump. all: with the jump, which is most of the work
//   commands(m)             every command of the room from an empty song: what it needs is done, what it would be given is given, and then it does something.
//                         stuck: why the graph does not lead to it. That is no fault, for the command says why not; but nobody is led there
import { KINDS, RELATIONS, plays, before } from './map.mjs';
import { sounds } from './sound.mjs';
import { holds } from './holds.mjs';

const belts = RELATIONS.find(r => r.id === 'belts');
const NOTES = [{ s: 0, n: 60, l: 3 }, { s: 4, n: 55, l: 3 }, { s: 8, n: 64, l: 3 }, { s: 12, n: 48, l: 3 }].map(q => ({ ...q, v: 110 }));
export async function kinds(m, part = 0, of = 1) {
  const out = []; for (const [i, k] of KINDS.entries()) {
    if (i % of !== part || k.class === 'end') continue; m.fresh(); m.w.S88State.U.track = 1; const steps = [['note.add', { notes: NOTES }], ['room.add', { kind: k.id, x: 0, y: 0 }]];
    steps.push(['room.from', { value: 'KEYS' }]); // (its own sound stays out of the room: what is heard is the thing)
    if (belts.says(k) && !plays(k) && !k.gear?.drives) steps.push(['room.add', { kind: 'mainspring', x: 90, y: 60 }], belts.ask(m, 1, k, { slot: 3 }));
    if (k.id === 'robot') steps[1][1].turn = 270, steps.push(['room.add', { kind: 'piano', x: 0, y: -184, turn: 270 }]); // it sits at a piano, and is heard by it
    const wrong = []; for (const [id, a] of [...before(k.id), ...steps]) { const r = await m.did(id, a); if (!r.ok) wrong.push({ rule: 'done', says: `${id}: ${r.why}` }); }
    const r = await sounds(m, { secs: 1, still: plays(k) ? 2 : 0, heard: plays(k) && k.id !== 'speaker' }); out.push({ of: k.id, steps, wrong: [...wrong, ...r.wrong], peak: r.peak, first: r.first, core: r.core });
  } return out;
}
export async function starts(m, part = 0, of = 1, all = false) {
  const out = []; for (const [i, p] of m.T.START.entries()) {
    if (i % of !== part) continue; m.fresh(); const steps = [['room.use', { preset: p.id }]], r0 = await m.did(...steps[0]), wrong = holds(m, r0), long = p.things.length < 8;
    const r = await sounds(m, { secs: all ? 4 : 0.5, still: all ? 2 : 0, jump: all, heard: false }); out.push({ of: p.id, steps, wrong: [...wrong, ...r.wrong], peak: r.peak, first: r.first, core: r.core, long });
  } return out;
}
export async function commands(m, part = 0, of = 1) {
  const list = m.C.all().filter(c => /^(room|stand)\./.test(c.id)), out = [];
  for (const [i, c] of list.entries()) {
    if (i % of !== part) continue; m.fresh(); const steps = [], wrong = []; let changed = false, stuck = ''; const no = says => { stuck ||= says; };
    for (let tries = 0; ; ++tries) { // (what it needs, and what that needs)
      const n = c.needs?.(m.C.ctx(), {}); if (!n?.length) break; if (tries > 4) { no('what it needs is never there: ' + JSON.stringify(n)); break; }
      for (const [id, a] of Array.isArray(n[0]) ? n : [n]) { const r = await m.did(id, a || {}); steps.push([id, a || {}]); for (const e of holds(m, r)) wrong.push({ ...e, step: steps.length }); if (!r.ok) { no(`it needs ${id}, which says ${r.why}`); tries = 9; } }
      if (tries > 4) break;
    }
    if (!c.gen) { out.push({ of: c.id, steps, wrong, stuck: 'it has no example' }); continue; } if (wrong.length) { out.push({ of: c.id, steps, wrong, stuck }); continue; }
    let x = 7 + i, r = () => (x = (x * 16807) % 2147483647) / 2147483647, a = null; for (let k = 0; k < 8 && !a; ++k) a = c.gen(m.C.ctx(), r);
    if (!a) no('what it needs has been done, and it has nothing to be given');
    else { const q = await m.did(c.id, a); steps.push([c.id, a]); changed = q.now !== q.was; for (const e of holds(m, q)) wrong.push({ ...e, step: steps.length }); if (!q.ok) no(`what it needs has been done, and it says no to its own example: ${q.why}`); }
    out.push({ of: c.id, steps, wrong, changed, stuck });
  } return out;
}
