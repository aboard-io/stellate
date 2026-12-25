// What a hand does to the things on the Table (ui/table/hands.js), with Rapier in node: the same twice, and no two in one place
// when the rule has read what it left (ui/table/solid.js).   node tests/table/hands.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { T, Solid } from './drawn.mjs';

globalThis.S88RapierModule = import(new URL('../../ui/lib/rapier/rapier.js', import.meta.url));
vm.runInThisContext(readFileSync(new URL('../../ui/table/hands.js', import.meta.url), 'utf8'), { filename: 'ui/table/hands.js' });
const Hands = globalThis.S88TableHands; assert(await Hands.load());
let chance = 11; const dice = () => { chance = (chance * 16807) % 2147483647; return chance / 2147483647; };
const table = (things, more = {}) => T.state({ things: things.map(([kind, x, y, turn = 0], slot) => ({ slot, kind, x, y, turn })), mics: [[-300, 300, 40], [300, 300, 40]], ...more });
const put = (s, is) => T.acts.place(s, is), at = (s, slot) => T.at(s, slot);

// ---- shoved by weight
let s = table([['fan', -40, 0], ['out', 0, 0]]), q = put(s, Hands.push(T, s, [], 'g0', 20, 0));
assert(Math.abs(at(q, 0).x - 20) < 1 && at(q, 1).x > 30, 'a fan pushes the little box before it: ' + JSON.stringify(q.things.map(t => [t.x, t.y])));
s = table([['fan', -110, 0], ['the-drop', 0, 0]]); q = put(s, Hands.push(T, s, [], 'g0', 60, 0)); assert(at(q, 1).x === 0 && at(q, 0).x < -70, 'no fan pushes a piano');
s = table([['ball', 0, 0], ['fan', 60, 0]]); const none = Hands.push(T, s, [], 'g0', 0.02, 0); assert.equal(none.things.length + none.mics.length, 0, 'what nobody touched is where it was');
s = table([['fan', 0, 0], ['harp', 60, 0]]); q = put(s, Hands.push(T, s, [], 'g1', 60, 0, 90)); assert(Math.abs(at(q, 1).turn - 90) < 2, 'it turns in the hand: ' + at(q, 1).turn);
// ---- a belt stops what is pushed into it, a tape too
s = table([['fan', -50, 0], ['fan', 50, 0], ['the-drop', 0, 160], ['ball', 0, 40]], { strings: [[0, 0, 1, 0, 100, 1]] }); assert(s.strings[0][5]); q = put(s, Hands.push(T, s, [], 'g3', 0, -40)); assert(at(q, 3).y > 0 || q.strings.length, 'the belt holds, or its fans come along');
const loop = [['box', 40, 0, 0, 1.6, 80, 9, 0, 0]]; s = T.state({ things: [{ slot: 0, kind: 'tape', x: 0, y: 0 }, { slot: 1, kind: 'fan', x: 70, y: 0 }] }, loop); q = T.acts.place(s, Hands.push(T, s, loop, 'g1', 15, 0), loop); assert(at(q, 1).x > 50 && at(q, 0).x === 0, 'the tape stops a fan: ' + at(q, 1).x);

// ---- any table, any shove: the same twice, still at the end, and what the rule makes of it is next to what the hand left
const kinds = T.THINGS.map(k => k.id).filter(k => k !== 'tape'); let most = 0, sum = 0, n = 0, slow = 0;
for (let i = 0; i < 120; ++i) {
  s = table(Array.from({ length: 3 + Math.floor(dice() * 7) }, () => [kinds[Math.floor(dice() * kinds.length)], dice() * 160 - 80, dice() * 160 - 80, dice() * 360]), { mics: [[dice() * 90, dice() * 90, 45], [-60, 60, 45]] });
  const t = s.things[Math.floor(dice() * s.things.length)], x = dice() * 200 - 100, y = dice() * 200 - 100, from = performance.now(), is = Hands.push(T, s, [], 'g' + t.slot, x, y); slow = Math.max(slow, performance.now() - from);
  if (i < 30) assert.deepEqual(Hands.push(T, s, [], 'g' + t.slot, x, y), is, 'the same shove, the same places');
  // Test the hand's own answer, before the command can move anything.
  const raw = T.bodies(s);
  for (const [slot, x, y, turn] of is.things)
    Object.assign(raw.find(b => b.id === 'g' + slot), { x, y, turn });
  for (const [k, x, y] of is.mics)
    Object.assign(raw.find(b => b.id === 'm' + k), { x, y });
  raw.forEach((a, k) => assert(Solid.clear(a, raw.slice(k + 1), 0), a.id));
  const after = put(s, is), all = T.bodies(after);
  for (const [slot, a, b] of is.things) { const r = at(after, slot), d = Math.hypot(r.x - a, r.y - b); most = Math.max(most, d); sum += d; ++n; }
  all.forEach((a, k) => all.slice(k + 1).forEach(b => assert(Solid.gap(a, b) > -0.05, `${a.id} is in ${b.id}`)));
}
assert(most < 5, 'no jump when the hand lets go: ' + most);
console.log(`ok: 120 shoves; the rule moved what the hand left by ${(sum / n).toFixed(2)} cm in the mean, ${most.toFixed(1)} at most; the longest took ${slow.toFixed(0)} ms`);
process.exit(0);
