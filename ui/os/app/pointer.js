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
const why = (/** @type {any} */ c, /** @type {any} */ a) => (hand().things.includes(a.on) ? 'Use shift, alt, own or touch, separately or together.' : `There is no ${a.on} here. You can point at ${hand().things.join(', ') || 'nothing yet'}.`);
const walk = 'a view that can be pointed at';
/** what it did, or no and why @param {any} l */
const told = l => { if (l && !l.ok) { window.S88Host.say(l.why); return false; } return l; };
/** @param {string} id @param {string} label @param {string} tip @param {any} args @param {(a: any) => any} run */
const one = (id, label, tip, args, run) => ({ id: 'pointer.' + id, args: { on: 'str', ...args }, label, tip, noIcon: 'a motion, not a button', goes: true, words: ['mouse', 'finger', 'hand', 'motion'], when: there, whyNot: why, walk, gen: () => null, run: (/** @type {any} */ c, /** @type {any} */ a) => told(run(a)) });
const AT = { at: 'obj?', keys: KEYS };
/** the shorter ways @type {Record<string, { label: string, say: string, why: string }>} */
const WAYS = {
  run: { label: 'DRAW A RUN', say: 'Choose Line, or hold Shift with the pencil, and drag to the right from a rest. The notes have equal lengths.', why: 'You entered three notes in succession. Line draws an evenly spaced run in one stroke.' },
  shape: { label: 'CHANGE PITCHES TOGETHER', say: 'Choose Line, or hold Shift with the pencil, and drag from a sounding note. Draw the new pitches. The notes keep their rhythm.', why: 'You changed two pitches separately. Line changes several in one stroke.' },
  move: { label: 'MOVE A NOTE', say: 'Drag a note up or down to change its pitch without changing its length.', why: 'You added a note where you erased one. To change just the pitch, drag the note.' },
  length: { label: 'CHANGE HOW LONG A NOTE IS', say: 'Drag the right end of a note to make it shorter or longer.', why: 'You added the same note with another length. You can drag its right end instead.' },
  twice: { label: 'ERASE A NOTE', say: 'With the pencil, brush or selection tool, press a note twice to erase it.', why: 'You can erase a note without switching from the pencil.' },
  hands: { label: 'EDIT THE OTHER HAND', say: 'Press a faint note to edit the other hand.', why: 'When you can see the other hand’s notes, you can select that hand here.' },
};
/** the ways that were shown: they are not offered again @type {Set<string>} */ const shown = new Set();
/** what the last motions were, for a way that is shorter @param {any} s */
function shorter(s) {
  const lastAt = (/** @type {any[]} */ m, /** @type {(x: any) => boolean} */ f) => { let i = m.length - 1; while (i >= 0 && !f(m[i])) --i; return i; };
  const l = hand().log.slice(-40), /** @type {string[]} */ out = [], wrote = (/** @type {any} */ m) => m?.did.includes('note.add') && m.at && !m.keys?.shift && !m.keys?.alt;
  const Q = window.S88Piece, A = window.S88App, k = A.U.arrange?.at || 0, from = s.sections.slice(0, k).reduce((/** @type {number} */ v, /** @type {any} */ q) => v + q.bars * 16, 0), till = from + (s.sections[k]?.bars || 0) * 16;
  const mine = s.tracks[A.U.track]?.mode === 3 ? [] : Q.notes(s, A.U.track, from, till);
  const end = l.slice(-3), rub = lastAt(l, m => m.did.includes('notes.erase')), after = rub < 0 ? [] : l.slice(rub + 1);
  if (end.length === 3 && end.every(wrote)) {
    const by = end.slice(1).map((m, i) => m.at.n - end[i].at.n), far = end.slice(1).map((m, i) => m.at.s - end[i].at.s);
    if (far[0] > 0 && far[0] === far[1] && end.every(m => mine.some(n => Math.abs(n.s - from - m.at.s) < 0.01 && Math.abs(n.l - far[0]) < 0.1)) && by[0] * by[1] > 0 && by.every(v => Math.abs(v) < 3)) out.push('run');
  }
  const moved = (/** @type {any} */ m) => m?.hand === 'drag' && m.did.includes('notes.set') && m.at?.s != null && m.to && Math.abs(m.at.s - m.to.s) < 0.5 && m.at.n !== m.to.n;
  // (said after the second, while there may be a third)
  if (l.slice(-2).length === 2 && l.slice(-2).every(moved)) out.push('shape');
  const anew = rub >= 0 && after.length < 5 && l[rub].at ? after.find(m => wrote(m) && Math.abs(m.at.s - l[rub].at.s) < 0.01) : null;
  if (anew) out.push(anew.at.n === l[rub].at.n ? 'length' : 'move');
  if (rub >= 0 && after.length < 5 && l[rub].hand === 'press' && after.some(m => m.did.includes('roll.draw')) && l.slice(0, rub).some(m => m.did.includes('roll.eraser'))) out.push('twice');
  const two = window.S88Piece.hands(s, window.S88App.U.track), trips = l.filter(m => m.did.includes('track.select'));
  if (two.left >= 0 && two.right >= 0 && mine.length && Q.notes(s, A.U.track === two.left ? two.right : two.left, from, till).length && l.slice(-3).some(m => m.did.includes('track.select')) && trips.length) out.push('hands');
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
      return { command: 'score.copy', args: { bars, to: at + 1, step: by, hand: t === h.left ? 'left' : 'right', rest: true }, why: `The opening matches bar${n > 1 ? 's' : ''} ${bars}${by ? `, ${name} ${by > 0 ? 'higher' : 'lower'}` : ''}. Copying replaces the whole passage in this hand.` };
    }
  }
  return null;
}
C.hints('pointer', c => { const f = begun(c.s); return [...f ? [f] : [], ...shorter(c.s).map(way => ({ command: 'pointer.show', args: { way }, why: WAYS[way].why }))]; });
C.defs('global', [
  one('press', 'PRESS', 'Press at the chosen position.', AT, a => hand().press(a.on, a.at, held(a.keys))),
  one('twice', 'PRESS TWICE', 'Press twice at the chosen position.', AT, a => hand().twice(a.on, a.at, held(a.keys))),
  one('rest', 'PRESS AND HOLD', 'Press and hold or right-click to open the menu.', AT, a => hand().rest(a.on, a.at, held(a.keys))),
  one('over', 'POINT AT', 'Move the pointer to the chosen position.', AT, a => hand().over(a.on, a.at, held(a.keys))),
  one('drag', 'DRAG', 'Drag from the starting position to the finishing position.', { at: 'obj', to: 'obj', via: 'list?', keys: KEYS }, a => hand().drag(a.on, a.at, a.to, held(a.keys), a.via)),
  one('scroll', 'SCROLL', 'Scroll horizontally or vertically by the given number of pixels.', { x: 'num?', y: 'num?' }, a => hand().scroll(a.on, { x: a.x, y: a.y })),
  one('pinch', 'PINCH', 'Zoom in or out. Use 2 to double the size.', { by: 'num', at: 'obj?' }, a => hand().pinch(a.on, a.by, a.at)),
  { id: 'pointer.show', args: { way: 'str' }, goes: true, label: (c, a) => WAYS[a.way]?.label || 'SHOW A SHORTCUT', icon: 'hand', tip: (c, a) => WAYS[a.way]?.say || 'Show a shortcut for a recent edit.', words: ['how', 'shortcut', 'faster', 'teach'],
    when: (c, a) => !!WAYS[a.way], whyNot: () => `Choose a shortcut from ${Object.keys(WAYS).join(', ')}.`, gen: (c, r) => ({ way: Object.keys(WAYS)[Math.floor(r() * Object.keys(WAYS).length)] }), run: (c, a) => { shown.add(a.way); window.S88Host.say(WAYS[a.way].say); } },
  { id: 'pointer.play', args: { log: 'list' }, label: 'REPEAT POINTER ACTIONS', noIcon: 'for scripts', goes: true, tip: 'Repeat the recorded actions in order. Stop if an action fails.', walk, gen: () => null, when: (c, a) => !a.log || a.log.every((/** @type {any} */ x) => x && x.hand), whyNot: () => 'A log is what pointer.log reads: each {hand, on, ...}',
    run: (c, a) => { const l = hand().play(a.log), bad = l.find(x => !x.ok); if (bad) { window.S88Host.say(`Action ${l.length} failed (${bad.hand} ${bad.on}). ${bad.why}`); return false; } return /** @type {any} */ ({ done: l.length }); } },
  { id: 'pointer.log', args: { most: 'int?' }, label: 'READ POINTER ACTIONS', noIcon: 'for scripts', goes: true, tip: 'List recent pointer actions, their results and a summary of the activity.', walk: 'it only reads', gen: () => null,
    run: (c, a) => { const l = hand().log; return /** @type {any} */ ({ friction: hand().friction(), motions: l.slice(-(a.most ?? 50)) }); } },
]);
})();
