// @ts-check
// Every check in skills/rehearsal/CHECKS.md, under its number: each finds the fault that it is for, and is quiet without it.
// The last test holds that list, this file and what the package gives against one another.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import * as all from '../index.js';
/** @import { Asked, Goal, Json, JsonObject, LogLine, Part, TraceRule } from '../index.js' */
const { agree, asItems, checkup, clashes, compare, coupling, createEngine, createHand, createHelp, createLive, detour, drift, explore, follow, fuzz, goalPaths, habits, idle, manners, measure, mentions, outline, pairs, part, planted, ratchet, regroup, rehearse, replay, residue, sheet, stroll, structure, sweep, tour, traps, vouch } = all;

/** A shop. `slip` names the one thing that is wrong with it. @param {string} [slip] */
const shop = (slip = '') => part({
  name: 'shop',
  state: { tea: 0, stage: 'open' },
  commands: {
    put: { doc: 'Set the cups of tea', input: { type: 'object', properties: { n: { type: 'integer', minimum: 0, maximum: 2 } }, required: ['n'] }, examples: [{ say: 'two cups', args: { n: 2 } }],
      can: c => c.state.stage === 'open' || 'It is paid', does: (c, a) => ({ set: { tea: a.n }, back: [['put', { n: slip === 'undo' ? 0 : c.state.tea }]] }) },
    pay: { doc: 'Pay', roles: ['buyer'], examples: [{ say: 'pay', args: {} }], needs: c => c.state.stage === 'open' ? [['put', { n: slip === 'help' ? 0 : 1 }]] : [],
      can: c => slip === 'never' ? 'Closed' : c.state.stage !== 'open' ? 'It is paid' : c.state.tea > 0 || 'The basket is empty', does: () => ({ set: { stage: 'paid' }, ...(slip !== 'back' && { back: [['turn', { to: 'open' }]] }) }) },
    send: { doc: 'Send', roles: ['clerk'], can: c => c.state.stage === 'paid' || (slip === 'order' && c.state.tea > 0 && c.state.stage === 'open') || 'It is not paid', does: c => ({ set: { stage: 'sent' }, back: [['turn', { to: c.state.stage }]] }) },
    turn: { doc: 'Back to where it was', touch: 'inner', input: { type: 'object', properties: { to: { type: 'string' } }, required: ['to'] }, does: (c, a) => ({ set: { stage: a.to }, back: [['turn', { to: c.state.stage }]] }) },
    lose: { doc: 'Lose it', touch: slip === 'trap' ? 'tap' : 'inner', does: () => ({ set: { stage: 'lost' } }) },
  },
});
/** @type {(s: Readonly<Record<string, JsonObject>>) => string} */
const node = s => String(s['shop']?.['stage']);
/** @type {Goal[]} */ const goals = [{ id: 'sent', name: 'Get tea sent', done: s => s['shop']?.['stage'] === 'sent' }];
/** @type {TraceRule[]} */ const trace = [{ id: 'pay-first', kind: 'before', step: 'sent', by: 'shop:pay' }];
/** @param {readonly Part[]} parts @param {readonly [string, Json?][]} calls @returns {Asked[]} */
function heard(parts, calls) {
  /** @type {Asked[]} */ const l = []; const e = createEngine({ parts }); e.heard(q => { l.push(q); });
  for (const [id, args] of calls) e.run(id, args);
  return l;
}

test('1 every state is tried against what must always be so', () => {
  assert.equal(explore([shop()], { always: s => s.shop.stage === 'open' || s.shop.tea > 0 }).broken, null);
  assert.ok(explore([shop()], { always: s => s.shop.tea < 2 }).broken);
});
test('2 what breaks is told by the shortest way', () => {
  assert.deepEqual(explore([shop()], { always: s => s.shop.stage !== 'paid' }).broken?.way.map(s => s.command), ['shop:put', 'shop:pay']);
});
test('3 an undo that does not give back what was, and a command that is not the same twice', () => {
  assert.match(explore([shop('undo')]).broken?.why ?? '', /./);
  let n = 0;
  assert.ok(explore([part({ name: 'dice', state: { n: 0 }, commands: { roll: { doc: 'Roll', does: () => ({ set: { n: ++n } }) } } })]).broken);
});
/** @param {boolean} careful */
const mail = careful => part({
  name: 'mail', state: { asked: 0, got: 0, top: 0, busy: 0 },
  effects: { fetch: { doc: 'Fetch', does: async () => null } },
  commands: {
    ask: { doc: 'Ask', can: c => c.state.asked < 2 || 'Enough', does: c => ({ set: { asked: c.state.asked + 1, busy: 1 }, later: [{ effect: 'fetch', input: { rev: c.state.asked + 1 }, done: 'came', failed: 'lost' }] }) },
    came: { doc: 'It came', touch: 'inner', does: (c, a) => { const rev = Number(/** @type {{ input: { rev: number } }} */ (/** @type {unknown} */ (a)).input.rev); return careful && rev < c.state.got ? { set: { busy: 0 } } : { set: { got: rev, top: Math.max(rev, c.state.top), busy: 0 } }; } },
    lost: { doc: 'It failed', touch: 'inner', does: c => careful ? { set: { busy: 0 } } : { set: { got: c.state.got } } },
  },
});
test('4 answers from outside fail, and come in any order', () => {
  /** @param {boolean} careful */
  const idle = careful => explore([mail(careful)], { always: (s, waits) => waits.length > 0 || s.mail.busy === 0 || 'busy for ever' }).broken;
  assert.equal(idle(true), null);
  assert.ok(idle(false)?.way.some(s => s.why !== undefined), 'the failure');
  /** @param {boolean} careful */
  const last = careful => explore([mail(careful)], { always: s => s.mail.got === s.mail.top || 'old news' }); assert.equal(last(true).broken, null);
  assert.ok(last(false).broken?.way.some(s => s.wait === 1), 'the later one first');
});
test('5 where there is too much to try all, far by chance, and again from the start when the work is finished', () => {
  for (const seed of [1, 2, 3, 4, 5]) assert.equal(fuzz([shop('order')], { seed, node, trace }).broken?.way.at(-1)?.command, 'shop:send');
  assert.equal(fuzz([shop()], { node, trace }).broken, null);
});
test('6 what must come first, also where two ways lead to what looks the same', () => {
  assert.equal(explore([shop()], { node, trace }).broken, null);
  assert.match(explore([shop('order')], { node, trace }).broken?.why ?? '', /pay-first/);
  const ready = (/** @type {string} */ doc) => ({ doc, can: (/** @type {{ state: { at: string } }} */ c) => c.state.at === 'new' || 'Not new', does: () => ({ set: { at: 'ready' } }) });
  const desk = part({ name: 'desk', state: { at: 'new' }, commands: { approve: ready('Approve'), skip: ready('Skip'), ship: { doc: 'Ship', can: c => c.state.at === 'ready' || 'Not ready', does: () => ({ set: { at: 'shipped' } }) } } });
  for (const rule of /** @type {TraceRule[]} */ ([{ kind: 'before', step: 'shipped', by: 'desk:approve' }])) {
    const g = explore([desk], { node: s => s.desk.at, trace: [rule] });
    assert.deepEqual(g.broken?.way.map(s => s.command), ['desk:skip', 'desk:ship']);
  }
  // (and a rule that holds does not go on for ever: what it remembers has an end)
  const light = part({ name: 'light', state: { on: false }, commands: { turn: { doc: 'Turn', does: c => ({ set: { on: !c.state.on } }) } } });
  const g = explore([light], { node: s => String(s.light.on), trace: [{ kind: 'within', step: 'true', targets: ['false'], within: 2 }, { kind: 'eventually', step: 'true', targets: ['false'] }, { kind: 'never', step: 'true', forbidden: 'gone' }] });
  assert.deepEqual([g.whole, g.broken], [true, null]);
});
test('7 a thing and its opposite leave nothing behind', () => {
  assert.deepEqual(residue({ rows: ['a'] }, { rows: ['a', 'a'] }), ['/rows/1']);
  assert.deepEqual(residue({ rows: ['a'] }, { rows: ['a'] }), []);
});
test('8 what throws, does nothing, or is offered and then refused', () => {
  const bad = part({ name: 'bad', state: { n: 0 }, commands: {
    falls: { doc: 'Falls', does: () => { throw Error('oh'); } }, nothing: { doc: 'Nothing', does: () => ({}) }, fine: { doc: 'Fine', does: c => ({ set: { n: 1 - c.state.n } }) },
    asks: { doc: 'Falls when asked', can: () => { throw Error('oh'); }, does: () => ({}) } } });
  const kinds = Object.fromEntries(sweep([bad]).defects.map(d => [d.command, d.kind]));
  assert.deepEqual(kinds, { 'bad:falls': 'crash', 'bad:asks': 'crash', 'bad:nothing': 'silent' });
  assert.deepEqual(sweep([shop()]).defects, []);
  // (an engine's own `can` tries the command, so only a host that answers for itself can promise what it does not do)
  const real = createEngine({ parts: [shop()] });
  const host = { registry: real.registry, slices: real.slices, context: real.context, aside: real.aside, can: () => /** @type {const} */ (true) };
  assert.ok(sweep(host).defects.some(d => d.command === 'shop:pay' && d.kind === 'offered-refused'));
});
test('9 a walk over the real thing', async () => {
  const walked = await stroll({ seed: 3, steps: 60, start: () => ({ n: 0 }), acts: [{ name: 'add', do: r => { ++r.n; } }, { name: 'drop', do: r => { r.n = 0; } }], rules: { small: r => r.n > 2 ? 'too many' : undefined } });
  assert.deepEqual(walked.broken?.way.map(s => s.act), ['add', 'add', 'add']);
});
test('10 the log of a fault is its test', () => {
  const e = createEngine({ parts: [shop()] }); e.run('shop:put', { n: 1 }); e.run('shop:pay');
  const log = /** @type {LogLine[]} */ (JSON.parse(JSON.stringify(e.log)));
  assert.deepEqual(replay({ parts: [shop()] }, log).slices, e.slices);
  assert.throws(() => replay({ parts: [shop('never')] }, log), /Closed/);
});
test('11 what can never be done', () => {
  assert.deepEqual([explore([shop()]).never, explore([shop('never')]).never], [[], ['shop:pay', 'shop:send']]);
});
test('12 states with no way on', () => {
  const at = (/** @type {string} */ slip) => { const g = explore([shop(slip)]); return new Set(g.stuck.map(i => g.states[i]?.state.shop.stage)); };
  assert.deepEqual(at(''), new Set(['sent']));
});
test('13 states from which the Goal is lost', () => {
  const good = explore([shop()]), bad = explore([shop('trap')]);
  assert.deepEqual(traps(good, goals), []);
  assert.ok(traps(bad, goals).length);
  assert.deepEqual(measure(structure(bad, { node, goals })).unfinishable, ['lost']);
  // (a state from which something can still be done, and never the Goal)
  const ring = part({ name: 'ring', state: { at: 'in' }, commands: { out: { doc: 'Out', can: c => c.state.at === 'in' || 'Out', does: () => ({ set: { at: 'a' } }) }, go: { doc: 'Go', can: c => c.state.at !== 'in' || 'In', does: c => ({ set: { at: c.state.at === 'a' ? 'b' : 'a' } }) }, end: { doc: 'End', can: c => c.state.at === 'in' || 'Out', does: () => ({ set: { at: 'end' } }) } } });
  assert.equal(traps(explore([ring]), [{ id: 'end', name: 'End', done: s => s['ring']?.['at'] === 'end' }]).length, 2);
});
test('14 15 16 one way only, circles and depth, and work that changes hands', () => {
  const roles = (/** @type {string} */ id) => createEngine({ parts: [shop()] }).registry.commands.get(id)?.command.roles;
  const m = measure(structure(explore([shop()]), { node, goals, roles }));
  assert.deepEqual(m.bridges, ['open -> paid: shop:pay', 'paid -> sent: shop:send']);
  assert.deepEqual([m.depth, m.cycles, m.handoffs], [2, [], 1]);
  assert.equal(measure(structure(explore([shop()]))).cycles.length, 1, 'cups go up and down');
});
/** Two parts, and a command that is in the wrong one: `b:lock` opens and closes what is in `a`. */
const two = () => [
  part({ name: 'a', state: { on: false, n: 0 }, commands: {
    up: { doc: 'Up', can: c => c.state.on && c.state.n === 0 || 'No', does: () => ({ set: { n: 1 } }) }, down: { doc: 'Down', can: c => c.state.on && c.state.n === 1 || 'No', does: () => ({ set: { n: 0 } }) },
    set: { doc: 'Set', touch: 'inner', input: { type: 'object', properties: { on: { type: 'boolean' } }, required: ['on'] }, does: (_, a) => ({ set: { on: a.on } }) } } }),
  part({ name: 'b', state: { on: false, x: 0 }, commands: {
    lock: { doc: 'Lock', does: c => ({ set: { on: !c.state.on }, run: [['a:set', { on: !c.state.on }]] }) },
    left: { doc: 'Left', can: c => c.state.x === 0 || 'No', does: () => ({ set: { x: 1 } }) }, right: { doc: 'Right', can: c => c.state.x === 1 || 'No', does: () => ({ set: { x: 0 } }) } } }),
];
test('17 what belongs together by what it opens and closes', () => {
  const g = explore(two()); assert.equal(g.broken, null);
  const r = regroup(coupling(g));
  assert.deepEqual(r.groups, [['a:down', 'a:up', 'b:lock'], ['b:left', 'b:right']]);
  assert.deepEqual(r.strays.map(s => [s.command, s.toward]), [['b:lock', 'a']]);
});
test('18 how many steps a Goal takes', () => {
  const e = createEngine({ parts: [shop()] }), [way] = goalPaths(e, /** @type {Goal} */ (goals[0]));
  assert.deepEqual(way?.steps.map(s => s[0]), ['shop:put', 'shop:pay', 'shop:send']);
  assert.equal(outline(explore([shop()]), { goals }).goals['sent'], 3);
});
test('19 how far real work went round', () => {
  const goal = /** @type {Goal} */ (goals[0]), calls = /** @type {[string, Json?][]} */ ([['shop:pay'], ['shop:put', { n: 2 }], ['shop:put', { n: 1 }], ['undo'], ['shop:pay'], ['shop:send'], ['shop:pay']]);
  const log = heard([shop()], calls), d = detour({ parts: [shop()] }, log, goal);
  assert.deepEqual([d.reached, d.taken, d.refused, d.undone, d.shortest, d.extra], [true, 6, 1, 1, 3, 3]);
  // (the engine's own log has no refusals. A way that no example shows is found because somebody went it)
  const e = createEngine({ parts: [shop()] }); for (const [id, args] of calls) e.run(id, args);
  assert.deepEqual([detour({ parts: [shop()] }, e.log, goal).taken, detour({ parts: [shop()] }, e.log, goal).extra], [5, 2]);
  const bare = part({ name: 'bare', state: { n: 0 }, commands: { set: { doc: 'Set', input: { type: 'object', properties: { n: { type: 'integer' } }, required: ['n'] }, does: (_, a) => ({ set: { n: a.n } }) } } });
  assert.equal(detour({ parts: [bare] }, [{ command: 'bare:set', args: { n: 7 }, ok: true }], s => s['bare']?.['n'] === 7).extra, 0);
  const short = detour({ parts: [shop()] }, log.slice(0, 2), goal);
  assert.deepEqual([short.reached, short.extra, short.shortest], [false, null, 3]);
});
test('20 21 the same again and again, and what is refused most', () => {
  const log = heard([shop()], [['shop:pay'], ['shop:pay'], ['shop:put', { n: 1 }], ['shop:put', { n: 2 }], ['shop:put', { n: 1 }]]), f = createHelp(createEngine({ parts: [shop()] })).friction(log);
  assert.deepEqual([f.again[0]?.command, f.again[0]?.times, f.why['shop:pay: The basket is empty']], ['shop:put', 3, 2]);
});
test('22 help that is right', () => {
  assert.deepEqual(vouch([shop()]).wrong, []);
  assert.match(vouch([shop('help')]).wrong.join(), /shop:pay needs put/);
});
test('23 where the pointer went', () => {
  const hand = createHand(); hand.put('far', { box: () => ({ x: 300, y: 0, w: 10, h: 10 }), down: () => {} }); hand.put('near', { box: () => ({ x: 0, y: 0, w: 10, h: 10 }) }); hand.press('near'); hand.press('far');
  const f = hand.friction(); assert.ok(f.travel === 300 && f.idle === 2);
});
test('24 25 the same work before and after, by somebody who has only the sheet', async () => {
  /** @param {string} slip */
  const round = slip => rehearse({
    stage: () => { const graph = createEngine({ parts: [shop(slip)] }); return { graph, world: () => graph.slices.shop }; },
    tasks: [{ name: 'tea', ask: 'Get tea sent', done: w => w.stage === 'sent' || 'Not sent' }],
    players: [{ name: 'guest', play: (_, { graph }) => { for (const id of ['put', 'pay', 'send']) if (sheet(graph).includes('shop:' + id)) graph.run('shop:' + id, id === 'put' ? { n: 1 } : {}); } }],
  });
  const before = await round('');
  assert.equal(before.table[0]?.done, true);
  assert.equal(compare(before, await round('never')).worse, true);
});
test('26 what is done after what, and so belongs in one menu', () => {
  const l = ['a:cut', 'b:paste', 'a:cut', 'b:paste', 'b:bold', 'b:thin'].map(command => ({ command, ok: true }));
  const h = habits([l, [{ command: 'a:cut', ok: true }, { command: 'a:look', ok: true }, { command: 'b:bold', ok: false }, { command: 'b:paste', ok: true }]], { skip: id => id === 'a:look' });
  assert.deepEqual([h.used['a:cut'], h.links[0]], [3, { from: 'a:cut', to: 'b:paste', weight: 3 }]);
  assert.deepEqual(regroup(h.links).strays.map(s => [s.command, s.toward]), [['a:cut', 'b'], ['b:paste', 'a']]);
});
test('27 28 every way through a control, and every two conditions together', async () => {
  const machine = { start: 'up', states: { up: { press: 'down' }, down: { lift: 'up' } } };
  assert.equal(tour(machine).ways.length, 1);
  const walked = await follow({ machine, start: () => ({ at: 'up' }), does: { press: r => { r.at = 'down'; }, lift: () => {} }, look: (r, s) => r.at === s.to ? null : 'It is still ' + r.at });
  assert.equal(walked.broken[0]?.why, 'It is still down');
  assert.ok(pairs({ a: [1, 2], b: [1, 2], c: [1, 2] }).length < 8);
});
test('29 30 one key for two things, and a promise that the command does not keep', () => {
  assert.equal(clashes([{ id: 'a', keys: 'T' }, { id: 'b', keys: 'T' }]).twice.length, 1);
  const e = createEngine({ parts: [shop()] });
  assert.equal(agree([{ canPay: true }], { pay: { says: t => t.canPay, ask: () => ['shop:pay'] } }, e.can).differ.length, 1);
});
test('31 what a change did to the shape of the app', () => {
  const was = /** @type {ReturnType<typeof outline>} */ (JSON.parse(JSON.stringify(outline(explore([shop()]), { goals, node }))));
  assert.deepEqual([drift(was, outline(explore([shop()]), { goals, node })).same, drift(was, outline(explore([shop()]), { goals, node })).worse], [true, []]);
  const never = drift(was, outline(explore([shop('never')]), { goals, node }));
  assert.deepEqual(never.goals, [{ id: 'sent', before: 3, after: null }]);
  assert.deepEqual(never.worse.slice(0, 3), ['shop:pay can never be done', 'shop:send can never be done', 'sent can no longer be reached']);
  const trap = drift(was, outline(explore([shop('trap')]), { goals, node }));
  assert.deepEqual([trap.added.commands, trap.added.nodes], [['shop:lose'], ['lost']]);
  assert.match(trap.worse.join(), /no Goal can be reached/);
  // (a skip past paying is a shorter way: nothing that a user loses, and there to be seen)
  const order = drift(was, outline(explore([shop('order')]), { goals, node }));
  assert.deepEqual([order.worse, order.added.moves, order.goals], [[], ['open -> sent: shop:send'], [{ id: 'sent', before: 3, after: 2 }]]);
});
test('32 a count that may only go down', () => {
  const now = outline(explore([shop('trap')]), { goals }).counts, was = outline(explore([shop()]), { goals }).counts;
  assert.equal(ratchet('Lost', now.trapped, was.trapped).ok, false);
});
test('33 a test that sees the fault it is for', () => assert.equal(planted('a + b', '+', '-'), 'a - b'));
test('34 the graph as things to draw', () => {
  const items = asItems(explore([shop()])); assert.ok(items.length > 3 && items.some(i => i.data.to.length));
});

test('35 names in a manual or in a page that are no command any more, and commands that nothing names', () => {
  const said = mentions(createEngine({ parts: [shop()] }), { 'help.md': 'First `shop:put`,\nthen `shop:paid`. See http://x.y/shop:zip', 'page.js': "run('shop:send'); run('shop:turn')" });
  assert.deepEqual(said, { unknown: [{ id: 'shop:paid', file: 'help.md', line: 2, like: 'shop:pay' }], absent: ['shop:pay'] });
});

test('36 every command that is asked for is held against the rules', () => {
  const live = (/** @type {boolean} */ slip) => {
    let doc = { name: 'a' };
    const e = createLive({ holds: { doc: { get: () => doc, put: d => { doc = d; } } }, context: () => doc, check: true, rules: [...manners, { id: 'named', says: 'It has a name', always: s => !!s['doc'].name }] });
    e.add('doc', { clear: { doc: 'Clear the name', acts: () => { doc = { name: slip ? '' : 'none' }; } } });
    e.run('doc:clear');
    return e.broken.map(b => [b.command, b.rule, b.why]);
  };
  assert.deepEqual(live(false), []);
  assert.deepEqual(live(true), [['doc:clear', 'named', 'It has a name']]);
});
test('37 a rule that cannot fail is found', () => {
  assert.deepEqual(idle(manners), []);
  const says = 'n is small';
  assert.deepEqual(idle([{ id: 'n', says, always: s => s['n'] < 9, breaks: [{ after: { n: 9 } }], fits: [{ after: { n: 8 } }] }]), []);
  assert.match(idle([{ id: 'n', says, always: () => true, breaks: [{ after: { n: 9 } }] }])[0]?.why ?? '', /finds nothing wrong/);
  assert.match(idle([{ id: 'n', says, always: s => s['n'] < 9 }])[0]?.why ?? '', /no case that breaks it/);
});

test('checkup: an app that is right has no bug, and is told what to check next', () => {
  const r = checkup([shop()], { goals, node, trace, always: () => true });
  assert.deepEqual([r.ok, r.whole, r.findings], [true, true, []]);
  assert.deepEqual(r.next.map(n => n.check), ['roleAllowed', 'habits', 'drift', 'rehearse']);
  assert.equal(r.shape?.handoffs, 1);
  const bare = checkup([shop()]);
  assert.deepEqual(bare.next.map(n => n.check).slice(0, 3), ['explore', 'checkTrace', 'goalPaths']);
  assert.match(bare.findings[0]?.what ?? '', /Say with a Goal/);
  assert.ok(JSON.stringify(r));
});
test('checkup: each slip is found by the check that is for it, with the way there', () => {
  /** @param {string} slip */
  const found = slip => checkup([shop(slip)], { goals, node, trace, saved: outline(explore([shop()]), { goals, node }) });
  assert.deepEqual(found('').findings, []);
  for (const [slip, check] of [['undo', 'explore'], ['order', 'explore'], ['never', 'goalPaths'], ['help', 'vouch']]) {
    const r = found(slip ?? ''); assert.equal(r.ok, false, slip);
    assert.ok(r.findings.some(f => f.check === check && f.level === 'bug'), `${slip} by ${check}`);
  }
  assert.deepEqual(found('back').findings.map(f => [f.level, f.check, f.what]), [['look', 'preview', 'undo passes over shop:pay: give `back`, or `goes` if it only moves about']]);
  const trap = found('trap');
  assert.ok(trap.findings.some(f => f.check === 'explore' && f.way?.at(-1) === 'shop:lose'));
  assert.ok(trap.findings.some(f => f.check === 'drift'));
  assert.ok(checkup(two()).findings.some(f => f.check === 'regroup' && /b:lock is tied more to a/.test(f.what)));
});
test('checkup: where not all was seen, an absence is no bug, and it says what to give', () => {
  const pad = part({ name: 'pad', state: { text: '' }, effects: { save: { doc: 'Save', does: async () => null } }, commands: {
    type: { doc: 'Type', input: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] }, does: (_, a) => ({ set: { text: a.text } }) },
    boast: { doc: 'Boast', can: c => c.state.text === 'best' || 'Say best first', does: () => ({ set: { text: '' } }) } } });
  const r = checkup([pad]);
  assert.deepEqual([r.ok, r.whole], [true, false]);
  assert.ok(r.findings.some(f => f.level === 'look' && /boast can never be done in any state that was tried/.test(f.what)));
  assert.match(r.next[0]?.why ?? '', /pad:type text/);
  assert.ok(r.next.some(n => /pad:save/.test(n.why)) && r.next.some(n => /no example \(pad:type\)/.test(n.why)));
  assert.equal(checkup([pad], { words: { text: ['best'] } }).whole, true);
});
test('checkup: real work tells where it was hard', () => {
  const log = heard([shop()], [['shop:pay'], ['shop:put', { n: 1 }], ['shop:put', { n: 2 }], ['shop:put', { n: 1 }], ['shop:pay'], ['shop:send']]);
  const said = checkup([shop()], { goals, logs: [log] }).findings.map(f => `${f.check}: ${f.what}`);
  assert.deepEqual(said, ['friction: refused 1 times: shop:pay: The basket is empty', 'friction: shop:put was done 3 times in a row, and nothing does that at once', 'detour: the Goal sent took 3.0 steps more than the shortest way, over 1 log']);
});
test('checkup: what the app adds to its engine is there too', () => {
  const derive = (/** @type {{ readonly [k: string]: unknown }} */ a, /** @type {{ readonly [k: string]: unknown }} */ b) => a === b ? [] : [];
  assert.equal(checkup([shop()], { goals, engine: { derive } }).ok, true);
  const open = part({ name: 'door', state: { n: 0 }, commands: { go: { doc: 'Go', can: c => c.world === 'day' || 'It is night', does: c => ({ set: { n: 1 - c.state.n }, back: [['go']] }) } } });
  assert.deepEqual(checkup([open], { engine: { world: () => 'day' } }).findings, []);
  assert.equal(checkup([open]).ok, false);
});

test('the list of checks, these tests and the package say the same', () => {
  const list = fs.readFileSync(new URL('../skills/rehearsal/CHECKS.md', import.meta.url), 'utf8'), here = fs.readFileSync(new URL(import.meta.url), 'utf8');
  const rows = [...list.matchAll(/^\| (\d+) \|[^|]*\|([^|]*)\|/gm)], tested = [...here.matchAll(/^test\('((?:\d+ )+)/gm)].flatMap(m => (m[1] ?? '').trim().split(' '));
  assert.deepEqual(rows.map(m => m[1]), tested);
  assert.deepEqual(tested, Array.from({ length: 37 }, (_, i) => String(i + 1)));
  const names = rows.flatMap(m => [...(m[2] ?? '').matchAll(/`([a-zA-Z]+)[`(]/g)].map(x => x[1] ?? ''));
  assert.ok(names.length >= 34);
  assert.deepEqual(names.filter(n => !(n in all)), []);
});
