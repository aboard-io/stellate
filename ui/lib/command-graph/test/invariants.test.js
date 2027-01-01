// @ts-check
import assert from 'node:assert/strict';
import test from 'node:test';
import { auditTrace, checkTrace, explore, fuzz, part } from '../index.js';

test('checkTrace checks before, never, within, and eventually rules accurately', () => {
  // before: step requires prior approval transition
  const beforeRule = /** @type {const} */ ({ id: 'approved-first', kind: 'before', step: 'paid', by: 'approve' });
  assert.equal(checkTrace(beforeRule, [{ to: 'draft' }, { to: 'review', by: 'approve' }, { to: 'paid', by: 'pay' }]).status, 'observed');
  const badBefore = checkTrace(beforeRule, [{ to: 'draft' }, { to: 'paid', by: 'pay' }]);
  assert.equal(badBefore.status, 'violation');
  assert.equal(badBefore.index, 1);
  assert.deepEqual(badBefore.witness, [{ to: 'draft' }, { to: 'paid', by: 'pay' }]);

  // never: forbidden cannot occur after step (allowed before step)
  const neverRule = /** @type {const} */ ({ id: 'no-reopen', kind: 'never', step: 'closed', forbidden: 'draft' });
  assert.equal(checkTrace(neverRule, [{ to: 'draft' }, { to: 'closed' }]).status, 'observed');
  const badNever = checkTrace(neverRule, [{ to: 'draft' }, { to: 'closed' }, { to: 'draft' }]);
  assert.equal(badNever.status, 'violation');
  assert.equal(badNever.index, 2);

  // within: oldest pending deadline survives loops through origin!
  const withinRule = /** @type {const} */ ({ id: 'sla', kind: 'within', step: 'review', targets: ['done'], within: 2 });
  assert.equal(checkTrace(withinRule, [{ to: 'review' }, { to: 'done' }]).status, 'observed');
  // Loop back to review at index 1 does NOT reset pending=0 -> at index 2 (2 - 0 >= 2) it violates!
  const loopViolation = checkTrace(withinRule, [{ to: 'review' }, { to: 'review' }, { to: 'other' }]);
  assert.equal(loopViolation.status, 'violation');
  assert.equal(loopViolation.index, 2);
  // Pending while open, violation once ended.
  assert.equal(checkTrace(withinRule, [{ to: 'review' }], false).status, 'pending');
  assert.equal(checkTrace(withinRule, [{ to: 'review' }], true).status, 'violation');

  // eventually: must reach target before trace ends
  const eventuallyRule = /** @type {const} */ ({ id: 'closes', kind: 'eventually', step: 'open', targets: ['closed'] });
  assert.equal(checkTrace(eventuallyRule, [{ to: 'open' }], false).status, 'pending');
  assert.equal(checkTrace(eventuallyRule, [{ to: 'open' }], true).status, 'violation');
  assert.equal(checkTrace(eventuallyRule, [{ to: 'open' }, { to: 'working' }, { to: 'closed' }], true).status, 'observed');

  // auditTrace runs multiple rules together
  const report = auditTrace([beforeRule, neverRule], [{ to: 'draft' }, { to: 'closed' }], true);
  assert.deepEqual(report.map(r => [r.id, r.status]), [
    ['approved-first', 'untested'],
    ['no-reopen', 'observed'],
  ]);
});

test('explore and fuzz enforce temporal trace invariants and shrink witnesses', () => {
  const ticket = part({
    name: 'ticket',
    state: { status: 'new', edits: 0 },
    commands: {
      edit: { doc: 'Edit draft', can: ctx => ctx.state.status === 'new' || 'Not new', does: ctx => ({ set: { edits: ctx.state.edits + 1 } }) },
      approve: { doc: 'Approve ticket', can: ctx => ctx.state.status === 'new' || 'Not new', does: () => ({ set: { status: 'approved' } }) },
      ship: { doc: 'Ship ticket (bug: skips approval)', can: ctx => ctx.state.status !== 'shipped' || 'Already shipped', does: () => ({ set: { status: 'shipped' } }) },
    },
  });

  const rule = /** @type {const} */ ({ id: 'must-approve', kind: 'before', step: 'shipped', by: 'ticket:approve' });
  const explored = explore([ticket], {
    most: 50,
    node: s => s.ticket.status,
    trace: [rule],
  });
  assert.ok(explored.broken);
  assert.match(explored.broken.why, /must-approve/);
  assert.deepEqual(explored.broken.way, [{ command: 'ticket:ship', args: {} }]);

  const fuzzed = fuzz([ticket], {
    seed: 2,
    steps: 50,
    node: s => s.ticket.status,
    trace: [rule],
  });
  assert.ok(fuzzed.broken);
  assert.deepEqual(fuzzed.broken.way, [{ command: 'ticket:ship', args: {} }]);

  // Terminal `eventually` invariant caught when explore finds a stuck state that never reached target.
  const stuckApp = part({
    name: 'job',
    state: { status: 'open' },
    commands: {
      stall: { doc: 'Move to stalled', can: ctx => ctx.state.status === 'open' || 'Not open', does: () => ({ set: { status: 'stalled' } }) },
    },
  });
  const stuckExplored = explore([stuckApp], {
    node: s => s.job.status,
    trace: [{ id: 'must-finish', kind: 'eventually', step: 'open', targets: ['done'] }],
  });
  assert.ok(stuckExplored.broken);
  assert.match(stuckExplored.broken.why, /must-finish/);
});
