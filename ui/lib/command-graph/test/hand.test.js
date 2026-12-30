// A hand as commands: a list of eight rows, four of them in sight, moved and struck out by a pointer that has no page
import assert from 'node:assert/strict';
import test from 'node:test';
import { createEngine, createHand, part } from '../index.js';
/** @import { Asked, Motion } from '../index.js' */

const ROW = 20, SEEN = 80;
/** a hand, and what tells it of a command that was done */
function heard() {
  /** @type {(q: Asked) => void} */ let hear = () => {};
  const hand = createHand({ heard: f => { hear = f; } });
  return { hand, tell: (/** @type {string} */ command) => hear({ command, ok: true, changed: true }) };
}
function desk() {
  const list = part({
    name: 'list', state: { rows: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], tool: 'move' },
    commands: {
      tool: { doc: 'Take a tool', input: { type: 'object', properties: { tool: { type: 'string' } }, required: ['tool'] }, does: (_, { tool }) => ({ set: { tool } }) },
      move: { doc: 'Move a row', input: { type: 'object', properties: { from: { type: 'integer' }, to: { type: 'integer' } }, required: ['from', 'to'] },
        does: ({ state }, { from, to }) => { const rows = [...state.rows]; rows.splice(to, 0, ...rows.splice(from, 1)); return { set: { rows } }; } },
      strike: { doc: 'Take a row out', input: { type: 'object', properties: { i: { type: 'integer' } }, required: ['i'] }, does: ({ state }, { i }) => ({ set: { rows: state.rows.filter((_, k) => k !== i) } }) },
    },
  });
  const e = createEngine({ parts: [list] }), hand = createHand({ heard: e.heard, goes: id => id === 'list:tool' });
  let top = 0, from = -1;
  const row = (/** @type {{ y: number }} */ q) => Math.floor((q.y + top) / ROW), state = () => e.slices.list;
  hand.put('rows', {
    box: () => ({ x: 0, y: 40, w: 200, h: SEEN }), point: (/** @type {{ row: number }} */ { row }) => row < state().rows.length ? { x: 100, y: (row + 0.5) * ROW - top } : null, place: p => ({ row: row(p) }),
    down(q) { from = row(q); if (state().tool === 'strike') e.run('list:strike', { i: from }); },
    up(q) { if (state().tool === 'move' && row(q) !== from) e.run('list:move', { from, to: row(q) }); },
    scroll(_, y) { top = Math.max(0, Math.min(state().rows.length * ROW - SEEN, top + y)); },
  });
  for (const [i, tool] of ['move', 'strike'].entries()) hand.put(tool, { box: () => ({ x: i * 40, y: 0, w: 40, h: 40 }), down: () => e.run('list:tool', { tool }) });
  return { e, hand, state };
}

test('a drag is one motion, with the command that came of it', () => {
  const { hand, state } = desk(), r = hand.drag('rows', { row: 0 }, { row: 2 });
  assert.deepEqual([r.ok, r.did, state().rows.join('')], [true, ['list:move'], 'bcadefgh']);
});
test('what is out of sight is scrolled to first, and that is work', () => {
  const { hand, state } = desk();
  hand.press('strike');
  assert.match(hand.press('rows', { row: 7 }).why, /out of sight/);
  assert.equal(state().rows.length, 8);
  assert.equal(hand.reach('rows', { row: 7 })?.hand, 'scroll');
  assert.equal(hand.reach('rows', { row: 7 }), null);
  assert.equal(hand.press('rows', { row: 7 }).ok, true);
  assert.equal(state().rows.join(''), 'abcdefg');
  const f = hand.friction();
  assert.deepEqual([f.motions, f.made, f.about, f.refused, f.scrolls, f.between], [4, 1, 2, 1, 1, 1]);
  assert.deepEqual(f.goings, [['list:tool', 1], ['scroll', 1]]);
});
test('a press of which nothing comes is told apart, and so is one that has nowhere to go', () => {
  const { hand } = desk();
  hand.press('rows', { row: 1 });
  assert.equal(hand.friction().idle, 1);
  assert.match(hand.press('rows', { row: 99 }).why, /no place/);
  assert.match(hand.press('lamp').why, /There is no lamp here. There is rows, move, strike/);
});
test('the log, as JSON, does the same again', () => {
  const a = desk(), b = desk();
  a.hand.drag('rows', { row: 0 }, { row: 3 });
  a.hand.press('strike');
  a.hand.press('rows', { row: 1 });
  b.hand.play(/** @type {Motion[]} */ (JSON.parse(JSON.stringify(a.hand.log))));
  assert.deepEqual(b.state(), a.state());
  assert.deepEqual(b.hand.log, a.hand.log);
  assert.throws(() => b.hand.play([{ hand: /** @type {Motion['hand']} */ (/** @type {string} */ ('wave')), on: 'rows' }]), /can't wave/);
});
test('what a real pointer did is written in the same words', () => {
  const { e, hand } = desk();
  hand.saw({ hand: 'press', on: 'strike', travel: 12.4 }, () => e.run('list:tool', { tool: 'strike' }));
  assert.deepEqual(hand.log, [{ hand: 'press', on: 'strike', ok: true, travel: 12, did: ['list:tool'] }]);
});
test('what comes late is told to the press that asked for it', async () => {
  const { hand, tell } = heard();
  hand.put('open', { box: () => ({ x: 0, y: 0, w: 40, h: 40 }), down: () => { Promise.resolve().then(() => tell('file:open')); } });
  assert.deepEqual(hand.press('open').did, []);
  await null;
  assert.deepEqual([hand.log[0]?.did, hand.friction().idle], [['file:open'], 0]);
});
test('a stroke that is not straight goes by the places that it is given, and plays again', () => {
  const go = () => { const at = /** @type {[x: number, y: number][]} */ ([]), hand = createHand(); hand.put('sheet', { box: () => ({ x: 0, y: 0, w: 100, h: 100 }), point: (/** @type {{ x: number, y: number }} */ p) => p, move: e => at.push([e.x, e.y]) }); return { at, hand }; };
  const a = go(), b = go(), r = a.hand.drag('sheet', { x: 0, y: 0 }, { x: 60, y: 0 }, undefined, [{ x: 30, y: 40 }]);
  assert.deepEqual([r.travel, a.at.length, a.at[5]], [100, 12, [30, 40]]);
  b.hand.play(/** @type {Motion[]} */ (JSON.parse(JSON.stringify(a.hand.log))));
  assert.deepEqual(b.at, a.at);
});
test('a real drag is written as one motion, with all that came of it from its press on', () => {
  const { hand, tell } = heard();
  const m = hand.begin({ hand: 'press', on: 'notes', at: { s: 0 } }); assert(m);
  tell('sel:set');
  assert.equal(hand.begin({ hand: 'press', on: 'other' }), null);
  tell('notes:set');
  const l = m.end({ hand: 'drag', to: { s: 4 }, travel: 56.4 });
  assert.deepEqual(l, { hand: 'drag', on: 'notes', at: { s: 0 }, to: { s: 4 }, ok: true, travel: 56, did: ['sel:set', 'notes:set'] });
  assert.equal(m.end(), null);
  const dropped = hand.begin({ hand: 'press', on: 'notes' }); assert(dropped); dropped.drop();
  assert.equal(hand.log.length, 1);
});
test('a command asked for at each step of a drag is told once, and again where another came between', () => {
  const { hand, tell } = heard();
  const m = hand.begin({ hand: 'press', on: 'notes' }); assert(m);
  for (const command of ['keys:hear', 'keys:hear', 'keys:hear', 'notes:add', 'keys:hear']) tell(command);
  assert.deepEqual(m.end()?.did, ['keys:hear', 'notes:add', 'keys:hear']);
});

test('what comes late is told to what asked for it, and not to a pointer that merely went by since', () => {
  const { hand, tell } = heard();
  hand.saw({ hand: 'press', on: 'desk', at: { row: 1 } }, () => {}); hand.saw({ hand: 'over', on: 'desk', at: { row: 3 } }, () => {});
  tell('list:came'); assert.deepEqual(hand.log.map(l => l.did), [['list:came'], []]);
  // (but of one that brought something about, as in a menu, it is)
  hand.saw({ hand: 'over', on: 'menu', at: { row: 1 } }, () => tell('menu:at')); tell('menu:shown');
  assert.deepEqual(hand.log.at(-1)?.did, ['menu:at', 'menu:shown']);
});
test('what is asked for by another way is not told to the last motion, nor what comes late of it', () => {
  const { hand, tell } = heard();
  hand.put('desk', { box: () => ({ x: 0, y: 0, w: 40, h: 40 }), down: () => {} }); hand.press('desk');
  assert.equal(hand.apart(() => { tell('list:up'); return 7; }), 7); tell('list:came');
  assert.deepEqual([hand.log.map(l => l.did), hand.friction().idle], [[[]], 1]);
  hand.press('desk'); tell('list:late'); assert.deepEqual(hand.log.map(l => l.did), [[], ['list:late']]);
});
