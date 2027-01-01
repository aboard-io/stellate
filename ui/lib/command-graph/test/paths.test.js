// @ts-check
import assert from 'node:assert/strict';
import test from 'node:test';
import { createEngine, findPaths, goalPaths, matchGoals, part } from '../index.js';

test('findPaths finds shortest and k-shortest weighted paths, handoffs, and blocked edges', () => {
  const edges = [
    { id: 'submit', from: 'draft', to: 'review', weight: 1, roles: ['author'] },
    { id: 'fast', from: 'draft', to: 'published', weight: 5, roles: ['admin'], can: false },
    { id: 'auto-check', from: 'review', to: 'checked', weight: 0.3, auto: true },
    { id: 'approve', from: 'checked', to: 'published', weight: 1, roles: ['approver'] },
    { id: 'revise', from: 'checked', to: 'draft', weight: 6, roles: ['approver'] },
    { id: 'self-approve', from: 'review', to: 'published', weight: 3, roles: ['author'] },
  ];

  const one = findPaths(edges, { from: 'draft', goal: 'published', actor: 'author' });
  assert.equal(one.length, 1);
  assert.deepEqual(one[0]?.edges.map(e => e.id), ['submit', 'auto-check', 'approve']);
  assert.equal(one[0]?.handoffs, 1);
  assert.deepEqual(one[0]?.blocked, ['approve']);

  const many = findPaths(edges, { from: 'draft', goal: 'published', most: 3 });
  assert.equal(many.length, 3);
  assert.deepEqual(many.map(r => r.edges.map(e => e.id)), [
    ['submit', 'auto-check', 'approve'],
    ['submit', 'self-approve'],
    ['fast'],
  ]);
  assert.equal(many[1]?.handoffs, 0);

  // Forbidding handoffs for 'author' picks the author-only route.
  const noHandoff = findPaths(edges, { from: 'draft', goal: 'published', actor: 'author', allowHandoffs: false });
  assert.equal(noHandoff.length, 1);
  assert.deepEqual(noHandoff[0]?.edges.map(e => e.id), ['submit', 'self-approve']);
  assert.equal(noHandoff[0]?.handoffs, 0);
  assert.deepEqual(noHandoff[0]?.blocked, []);

  // Targeting a specific edge via predicate.
  const byEdge = findPaths(edges, { from: 'draft', goal: e => e.id === 'revise' });
  assert.deepEqual(byEdge[0]?.edges.map(e => e.id), ['submit', 'auto-check', 'revise']);

  // Starting at goal: empty route by default, non-empty cycle when nonEmpty: true.
  const atZero = findPaths(edges, { from: 'draft', goal: 'draft' });
  assert.deepEqual(atZero[0]?.edges, []);
  const roundTrip = findPaths(edges, { from: 'draft', goal: 'draft', nonEmpty: true });
  assert.deepEqual(roundTrip[0]?.edges.map(e => e.id), ['submit', 'auto-check', 'revise']);
});

test('goalPaths searches a live engine without mutation and supports custom weights and actors', () => {
  const order = part({
    name: 'order',
    state: { stage: 'new', rush: false },
    commands: {
      review: { doc: 'Review order', roles: ['ops'], can: ctx => ctx.state.stage === 'new' || 'Not new', does: () => ({ set: { stage: 'reviewed' } }) },
      ship: { doc: 'Ship order', roles: ['ops'], can: ctx => ctx.state.stage === 'reviewed' || 'Review first', does: () => ({ set: { stage: 'shipped' } }) },
      express: { doc: 'Express ship', roles: ['vip'], can: ctx => ctx.state.stage === 'new' || 'Not new', does: () => ({ set: { stage: 'shipped', rush: true } }) },
    },
  });
  const engine = createEngine({ parts: [order] });
  const shipped = { id: 'shipped', name: 'Ship the order', done: (/** @type {Readonly<Record<string, import('../index.js').JsonObject>>} */ s) => s['order']?.['stage'] === 'shipped' };

  const routes = goalPaths(engine, shipped, { most: 2 });
  assert.equal(routes.length, 2);
  assert.deepEqual(routes[0]?.steps, [['order:express', {}]]);
  assert.deepEqual(routes[1]?.steps, [['order:review', {}], ['order:ship', {}]]);
  assert.equal(engine.slices.order.stage, 'new');

  // Weighted preference or actor restriction picks the ops path first.
  const opsOnly = goalPaths(engine, shipped, { actor: 'ops' });
  assert.equal(opsOnly.length, 1);
  assert.deepEqual(opsOnly[0]?.steps, [['order:review', {}], ['order:ship', {}]]);
});

test('matchGoals ranks declared Goals with stemming and synonyms', () => {
  const goals = [
    { id: 'approve-invoice', name: 'Approve invoice', words: ['payment', 'signoff'] },
    { id: 'release-build', name: 'Release build', words: ['deploy'] },
    { id: 'cancel-order', name: 'Cancel order', words: ['refund'] },
  ];
  const signOff = matchGoals(goals, 'How do I sign off an invoice?');
  assert.equal(signOff[0]?.goal.id, 'approve-invoice');

  const ship = matchGoals(goals, 'ship the build');
  assert.equal(ship[0]?.goal.id, 'release-build');

  const drop = matchGoals(goals, 'drop this order');
  assert.equal(drop[0]?.goal.id, 'cancel-order');
});
