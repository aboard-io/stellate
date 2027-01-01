// @ts-check
import assert from 'node:assert/strict';
import test from 'node:test';
import { FaultError, createCommandMap, createEngine, foretell, part, roleAllowed, sweep } from '../index.js';

test('foretell / preview reports diffs, nested calls, effects, undo, and availability flips without mutating state', () => {
  const doc = part({
    name: 'doc',
    state: { status: 'draft', meta: { owner: 'ada', score: 1 }, note: '' },
    effects: {
      notify: { doc: 'Notify reviewer', does: async () => 'sent' },
    },
    commands: {
      stamp: {
        doc: 'Stamp note',
        touch: 'inner',
        input: { type: 'object', properties: { note: { type: 'string' } }, required: ['note'] },
        does: (ctx, a) => ({ set: { note: a.note }, back: [['stamp', { note: ctx.state.note }]] }),
      },
      submit: {
        doc: 'Submit for review',
        can: ctx => ctx.state.status === 'draft' || 'Already submitted',
        does: ctx => ({
          set: { status: 'review', meta: { ...ctx.state.meta, score: 2 } },
          run: [['stamp', { note: 'submitted' }]],
          later: [{ effect: 'notify', input: { id: 1 }, done: 'notified' }],
          say: 'Submitted',
          back: [['reopen', {}]],
        }),
      },
      notified: {
        doc: 'Record notification',
        touch: 'inner',
        does: () => ({}),
      },
      reopen: {
        doc: 'Return to draft',
        can: ctx => ctx.state.status === 'review' || 'Only in review',
        does: ctx => ({ set: { status: 'draft', meta: { ...ctx.state.meta, score: 1 } } }),
      },
      approve: {
        doc: 'Approve document',
        can: ctx => ctx.state.status === 'review' || 'Must submit first',
        does: () => ({ set: { status: 'approved' } }),
      },
    },
  });

  const engine = createEngine({ parts: [doc] });
  let heard = 0, changed = 0;
  engine.heard(() => { ++heard; });
  engine.on(() => { ++changed; });

  const p = foretell(engine, 'doc:submit', {});
  assert.equal(p.ok, true);
  assert.equal(p.said, 'Submitted');
  assert.equal(p.canUndo, true);
  assert.deepEqual(p.calls, [
    ['doc:submit', {}],
    ['doc:stamp', { note: 'submitted' }],
  ]);
  assert.deepEqual(
    p.changes.map(c => `${c.part}${c.path}:${JSON.stringify(c.before)}->${JSON.stringify(c.after)}`).sort(),
    [
      'doc/meta/score:1->2',
      'doc/note:""->"submitted"',
      'doc/status:"draft"->"review"',
    ],
  );
  assert.equal(p.later.length, 1);
  assert.equal(p.later[0]?.effect, 'doc:notify');
  assert.equal(p.later[0]?.done, 'doc:notified');
  assert.deepEqual([...p.enabled].sort(), ['doc:approve', 'doc:reopen']);
  assert.deepEqual(p.disabled, ['doc:submit']);

  // Nothing on the live engine was mutated or notified.
  assert.equal(engine.slices.doc.status, 'draft');
  assert.equal(engine.slices.doc.note, '');
  assert.equal(engine.log.length, 0);
  assert.equal(engine.history.canUndo, false);
  assert.equal(heard, 0);
  assert.equal(changed, 0);

  // Refused command preview returns ok: false with why.
  const nope = engine.preview('doc:approve', {});
  assert.equal(nope.ok, false);
  assert.equal(nope.why, 'Must submit first');
  assert.deepEqual(nope.changes, []);
  assert.deepEqual(nope.calls, []);

  // Previewing undo after a real command works cleanly.
  assert.equal(engine.run('doc:submit', {}).ok, true);
  const undoPreview = engine.preview('undo');
  assert.equal(undoPreview.ok, true);
  assert.equal(undoPreview.slices.doc.status, 'draft');
  assert.equal(engine.slices.doc.status, 'review');
});

test('roles validation and actor-scoped CommandMap enforce role permissions', async () => {
  assert.throws(() => createEngine({
    parts: [part({
      name: 'bad',
      commands: {
        a: { doc: 'Bad roles', roles: [''], does: () => ({}) },
      },
    })],
  }), FaultError);

  assert.equal(roleAllowed(undefined, 'viewer'), true);
  assert.equal(roleAllowed(['editor'], undefined), true);
  assert.equal(roleAllowed(['editor'], 'editor'), true);
  assert.equal(roleAllowed(['editor'], 'viewer'), false);
  assert.equal(roleAllowed(['editor'], ['viewer', 'editor']), true);
  assert.equal(roleAllowed(['editor'], '*'), true);

  const flow = part({
    name: 'flow',
    state: { published: false, edits: 0 },
    commands: {
      edit: { doc: 'Edit draft', roles: ['editor'], does: ctx => ({ set: { edits: ctx.state.edits + 1 } }) },
      publish: { doc: 'Publish', roles: ['approver'], does: () => ({ set: { published: true } }) },
      ping: { doc: 'Public ping', does: () => ({ say: 'pong' }) },
    },
  });
  const engine = createEngine({ parts: [flow] });

  const editorMap = createCommandMap(engine, { actor: 'editor' });
  assert.deepEqual(editorMap.read().map(i => i.key).sort(), ['flow:edit', 'flow:ping']);
  assert.deepEqual(editorMap.read().find(i => i.key === 'flow:edit')?.roles, ['editor']);
  assert.equal((await editorMap.run('flow:publish')).ok, false);
  assert.equal((await editorMap.run('flow:edit')).ok, true);

  const adminMap = createCommandMap(engine, { actor: '*' });
  assert.deepEqual(adminMap.read().map(i => i.key).sort(), ['flow:edit', 'flow:ping', 'flow:publish']);
  assert.equal((await adminMap.run('flow:publish')).ok, true);
  assert.equal(engine.slices.flow.published, true);
});

test('sweep reaches gated commands via BFS and needs() chaining and reports defects', () => {
  const app = part({
    name: 'app',
    state: { opened: false, armed: false, fired: false, tab: 'a' },
    commands: {
      open: {
        doc: 'Open gate',
        can: ctx => !ctx.state.opened || 'Already open',
        does: () => ({ set: { opened: true }, back: [['close', {}]] }),
      },
      close: {
        doc: 'Close gate',
        can: ctx => ctx.state.opened || 'Already closed',
        does: () => ({ set: { opened: false } }),
      },
      arm: {
        doc: 'Arm trigger',
        input: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] },
        can: (ctx, a) => (ctx.state.opened && a.code === 'SECRET') || 'Must open with SECRET code',
        needs: () => [['open', {}]],
        examples: [{ say: 'Arm with secret', args: { code: 'SECRET' } }],
        does: () => ({ set: { armed: true } }),
      },
      fire: {
        doc: 'Fire trigger',
        can: ctx => ctx.state.armed || 'Must arm first',
        needs: () => [['arm', { code: 'SECRET' }]],
        does: () => ({ set: { fired: true } }),
      },
      switchTab: {
        doc: 'Stay on tab (navigation)',
        goes: true,
        does: () => ({}),
      },
      noop: {
        doc: 'Silent broken command',
        does: () => ({}),
      },
      dead: {
        doc: 'Never enabled',
        can: () => 'Permanently disabled',
        does: () => ({}),
      },
    },
  });

  const report = sweep([app]);
  assert.equal(report.total, 7);
  assert.deepEqual([...report.reached].sort(), ['app:arm', 'app:close', 'app:fire', 'app:noop', 'app:open', 'app:switchTab']);
  assert.deepEqual(report.unreached, ['app:dead']);
  assert.equal(report.defects.length, 1);
  assert.equal(report.defects[0]?.command, 'app:noop');
  assert.equal(report.defects[0]?.kind, 'silent');

  // Non-mutating when passed a live engine.
  const live = createEngine({ parts: [app] });
  const liveReport = sweep(live, { only: id => id !== 'app:noop' && id !== 'app:dead' });
  assert.equal(liveReport.unreached.length, 0);
  assert.equal(liveReport.defects.length, 0);
  assert.equal(live.slices.app.opened, false);
  assert.equal(live.log.length, 0);
});
