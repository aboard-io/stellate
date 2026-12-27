// WHAT A POINTER DOES, AS COMMANDS: pointer.press, twice, rest, over, drag, scroll and pinch, on a named thing at a place in its own
// terms (a step and a pitch of the notes). The hand is C.hand (ui/os/core/ask.js); a view says what can be pointed at with
// C.hand.put(name, surface), in a page or with none. pointer.log reads what was done, and pointer.play does it again.
// And what the hand does says what would help it: the hints here are read from its log. One kind teaches a shorter way (pointer.show),
// at the moment when the longer one has just been taken; the other finishes what has plainly been begun.
(function () {
'use strict';
const C = window.S88C, hand = () => C.hand;
const KEYS = 'str?'; // ('shift', 'alt', 'own', or several: 'shift alt')
const held = (/** @type {any} */ s) => (s ? Object.fromEntries(String(s).split(/[ +]+/).map(k => [k, true])) : undefined);
const there = (/** @type {any} */ c, /** @type {any} */ a) => hand().things.includes(a.on) && !(a.keys && /[^ +]/.test(String(a.keys).replace(/shift|alt|own|touch/g, '')));
const why = (/** @type {any} */ c, /** @type {any} */ a) => (hand().things.includes(a.on) ? 'The keys are shift, alt, own and touch' : `There is no ${a.on} in front. There is ${hand().things.join(', ') || 'nothing to point at'}`);
const walk = 'a view that can be pointed at';
/** what it did, or no and why @param {any} l */
const told = l => { if (l && !l.ok) { window.S88Host.say(l.why); return false; } return l; };
/** @param {string} id @param {string} label @param {string} tip @param {any} args @param {(a: any) => any} run */
const one = (id, label, tip, args, run) => ({ id: 'pointer.' + id, args: { on: 'str', ...args }, label, tip, noIcon: 'a motion, not a button', goes: true, words: ['mouse', 'finger', 'hand', 'motion'], when: there, whyNot: why, walk, gen: () => null, run: (/** @type {any} */ c, /** @type {any} */ a) => told(run(a)) });
const AT = { at: 'obj?', keys: KEYS };
/** the shorter ways @type {Record<string, { label: string, say: string, why: string }>} */
const WAYS = {
  run: { label: 'DRAW A RUN', say: 'Take the Line, or hold Shift with the pencil: one stroke writes a note at each step it passes', why: 'Those notes went by step. One stroke of the Line writes them all' },
  shape: { label: 'DRAW A NEW LINE', say: 'Take the Line, or hold Shift with the pencil, and draw over the notes. They keep their rhythm and take the line', why: 'Those notes were moved one at a time. One stroke of the Line moves them all' },
  move: { label: 'MOVE A NOTE', say: 'Drag a note up or down to change its pitch. It keeps its length', why: 'That note was taken out and written again. It can be dragged to its new pitch' },
  twice: { label: 'TAKE A NOTE OUT', say: 'Press a note twice to take it out. The pencil can stay in your hand', why: 'You changed to the eraser and back. A double press takes a note out with any tool' },
  hands: { label: 'CHANGE HANDS', say: 'Press a faint note of the other hand, and that hand comes to the front', why: 'You went up to the tracks to change hands. The other hand is on this grid already' },
};
/** the ways that were shown: they are not offered again @type {Set<string>} */ const shown = new Set();
/** what the last motions were, for a way that is shorter @param {any} s */
function shorter(s) {
  const lastAt = (/** @type {any[]} */ m, /** @type {(x: any) => boolean} */ f) => { let i = m.length - 1; while (i >= 0 && !f(m[i])) --i; return i; };
  const l = hand().log.slice(-40), /** @type {string[]} */ out = [], wrote = (/** @type {any} */ m) => m?.did.includes('note.add') && m.at && !m.keys?.shift && !m.keys?.alt;
  const end = l.slice(-3), rub = lastAt(l, m => m.did.includes('notes.erase')), after = rub < 0 ? [] : l.slice(rub + 1);
  if (end.length === 3 && end.every(wrote)) {
    const by = end.slice(1).map((m, i) => m.at.n - end[i].at.n), far = end.slice(1).map((m, i) => m.at.s - end[i].at.s);
    if (far[0] > 0 && far[0] === far[1] && by[0] * by[1] > 0 && by.every(v => Math.abs(v) < 3)) out.push('run');
  }
  const moved = (/** @type {any} */ m) => m?.hand === 'drag' && m.did.includes('notes.set') && m.at?.s != null && m.to && Math.abs(m.at.s - m.to.s) < 0.5 && m.at.n !== m.to.n;
  if (l.slice(-2).length === 2 && l.slice(-2).every(moved)) out.push('shape');
  if (rub >= 0 && after.length < 5 && after.some(m => wrote(m) && l[rub].at && Math.abs(m.at.s - l[rub].at.s) < 0.01)) out.push('move');
  if (rub >= 0 && after.length < 5 && l[rub].hand === 'press' && after.some(m => m.did.includes('roll.draw')) && l.slice(0, rub).some(m => m.did.includes('roll.eraser'))) out.push('twice');
  const two = window.S88Piece.hands(s, window.S88App.U.track), trips = l.filter(m => m.did.includes('track.select'));
  if (two.left >= 0 && two.right >= 0 && l.slice(-3).some(m => m.did.includes('track.select')) && trips.length) out.push('hands');
  return out.filter(w => !shown.has(w));
}
/** how many steps of the scale up from the bottom, or null for a note outside it @param {any} s @param {number} n */
const step = (s, n) => { if (!window.S88.inScale(n, s)) return null; let k = 0; for (let q = 0; q < n; ++q) if (window.S88.inScale(q, s)) ++k; return k; };
/** a figure that has begun again, here or some steps higher or lower: the rest of it @param {any} s */
function begun(s) {
  const last = hand().log.filter(m => m.hand !== 'scroll').pop(), Q = window.S88Piece, h = Q.hands(s, window.S88App.U.track), t = window.S88App.U.track;
  if (!last?.did.includes('note.add') || h.left < 0 || h.right < 0 || t !== h.left && t !== h.right) return null;
  const bar = Q.metre(s).bar, all = Q.notes(s, t, 0, Q.long(s)), k = window.S88App.U.arrange?.at || 0, from = s.sections.slice(0, k).reduce((/** @type {number} */ v, /** @type {any} */ q) => v + q.bars * 16, 0);
  const now = from + last.at.s, b = Math.floor(now / bar);
  const of = (/** @type {number} */ a, /** @type {number} */ n) => all.filter((/** @type {any} */ x) => x.s >= a * bar && x.s < (a + n) * bar).map((/** @type {any} */ x) => ({ s: x.s - a * bar, l: x.l, k: step(s, x.n) }));
  for (const n of [2, 1]) {
    const at = b - b % n, mine = of(at, n);
    if (at < n || mine.length < 3) continue;
    for (let a = at - n; a >= Math.max(0, at - 8); a -= n) {
      const was = of(a, n), by = was[0]?.k == null || mine[0].k == null ? null : mine[0].k - was[0].k;
      if (by === null || was.length <= mine.length || !mine.every((x, i) => x.s === was[i].s && Math.abs(x.l - was[i].l) < 0.1 && x.k !== null && x.k - was[i].k === by)) continue;
      const bars = n === 1 ? String(a + 1) : `${a + 1}-${a + n}`, far = Math.abs(by), name = ['', 'a step', 'a third', 'a fourth', 'a fifth', 'a sixth', 'a seventh', 'an octave'][far] || `${far} steps`;
      return { command: 'score.copy', args: { bars, to: at + 1, step: by, hand: t === h.left ? 'left' : 'right' }, why: `This has begun like bar${n > 1 ? 's' : ''} ${bars}${by ? `, ${name} ${by > 0 ? 'higher' : 'lower'}` : ''}. The rest can follow it` };
    }
  }
  return null;
}
C.hints('pointer', c => { const f = begun(c.s); return [...f ? [f] : [], ...shorter(c.s).map(way => ({ command: 'pointer.show', args: { way }, why: WAYS[way].why }))]; });
C.defs('global', [
  one('press', 'PRESS', 'Press a thing, at a place of it', AT, a => hand().press(a.on, a.at, held(a.keys))),
  one('twice', 'PRESS TWICE', 'Press a thing twice, at a place of it', AT, a => hand().twice(a.on, a.at, held(a.keys))),
  one('rest', 'PRESS AND HOLD', 'Rest on a thing, or press it with the right button: its menu', AT, a => hand().rest(a.on, a.at, held(a.keys))),
  one('over', 'POINT AT', 'Move the pointer over a thing', AT, a => hand().over(a.on, a.at, held(a.keys))),
  one('drag', 'DRAG', 'Drag from one place of a thing to another', { at: 'obj', to: 'obj', via: 'list?', keys: KEYS }, a => hand().drag(a.on, a.at, a.to, held(a.keys), a.via)),
  one('scroll', 'SCROLL', 'Scroll a thing by so many pixels', { x: 'num?', y: 'num?' }, a => hand().scroll(a.on, { x: a.x, y: a.y })),
  one('pinch', 'PINCH', 'Make what is in a thing larger or smaller: 2 is twice as large', { by: 'num', at: 'obj?' }, a => hand().pinch(a.on, a.by, a.at)),
  { id: 'pointer.show', args: { way: 'str' }, goes: true, label: (c, a) => WAYS[a.way]?.label || 'SHOW ME', icon: 'hand', tip: (c, a) => WAYS[a.way]?.say || 'A shorter way to do what was just done', words: ['how', 'shortcut', 'faster', 'teach'],
    when: (c, a) => !!WAYS[a.way], whyNot: () => `The ways are ${Object.keys(WAYS).join(', ')}`, gen: (c, r) => ({ way: Object.keys(WAYS)[Math.floor(r() * Object.keys(WAYS).length)] }), run: (c, a) => { shown.add(a.way); window.S88Host.say(WAYS[a.way].say); } },
  { id: 'pointer.play', args: { log: 'list' }, label: 'PLAY MOTIONS AGAIN', noIcon: 'for scripts', goes: true, tip: 'The motions of a log again, in order. It stops at the first that cannot be done', walk, gen: () => null,
    run: (c, a) => { const l = hand().play(a.log), bad = l.find(x => !x.ok); if (bad) { window.S88Host.say(`Motion ${l.length}, ${bad.hand} ${bad.on}: ${bad.why}`); return false; } return /** @type {any} */ ({ done: l.length }); } },
  { id: 'pointer.log', args: { most: 'int?' }, label: 'READ THE MOTIONS', noIcon: 'for scripts', goes: true, tip: 'What the pointer did last, what came of each motion, and where the work went', walk: 'it only reads', gen: () => null,
    run: (c, a) => { const l = hand().log; return /** @type {any} */ ({ friction: hand().friction(), motions: l.slice(-(a.most ?? 50)) }); } },
]);
})();
