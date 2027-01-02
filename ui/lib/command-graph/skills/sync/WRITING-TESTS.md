# Writing tests with command-graph

Write **rules**, not scripts. A script tries the one path you thought of. A rule is tried in every state the app can reach, and the shortest way to break it is found for you.

## Before you write one

Run `checkup(parts)`. Without a line from you it already proves that undo restores everything, that commands are deterministic, that effects may fail and arrive in any order, that no command throws, and that help is true. **Do not write tests for those.** Spend your effort on what only this app knows:

| The app knows | Write it as |
| --- | --- |
| what must always be true | `always` |
| what must come before what | `trace` with `node` |
| what people come to do | `goals`, each with `done` |
| what the server really answers | `answers` |
| which inputs matter (the longest name, zero, the limit) | `words` |
| which commands are opposites | `residue`, run both ways round |
| a fault that somebody met | `replay` of their log |

## One file for an app

```js
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkup, createEngine, part } from 'command-graph';
import { residue } from 'command-graph/testing';

// In an app: import { parts } from '../src/map.js';
const order = part({
  name: 'order',
  state: { lines: [], stage: 'draft' },
  commands: {
    add: {
      doc: 'Add a line to the order',
      input: { type: 'object', properties: { sku: { enum: ['tea', 'milk'] } }, required: ['sku'] },
      examples: [{ say: 'add tea', args: { sku: 'tea' } }],
      can: (c, a) => (c.state.stage === 'draft' ? !c.state.lines.includes(a.sku) || 'It is on the order already' : 'The order is approved'),
      does: (c, a) => ({ set: { lines: [...c.state.lines, a.sku] }, back: [['drop', { sku: a.sku }]] }),
    },
    drop: {
      doc: 'Take a line off the order',
      input: { type: 'object', properties: { sku: { enum: ['tea', 'milk'] } }, required: ['sku'] },
      examples: [{ say: 'take tea off', args: { sku: 'tea' } }],
      can: (c, a) => (c.state.stage === 'draft' ? c.state.lines.includes(a.sku) || 'It is not on the order' : 'The order is approved'),
      does: (c, a) => ({ set: { lines: c.state.lines.filter(x => x !== a.sku) }, back: [['restore', { lines: c.state.lines }]] }),
    },
    restore: {
      doc: 'Put the lines back as they were',
      touch: 'inner',
      input: { type: 'object', properties: { lines: { type: 'array', items: { type: 'string' } } }, required: ['lines'] },
      does: (c, a) => ({ set: { lines: a.lines }, back: [['restore', { lines: c.state.lines }]] }),
    },
    approve: {
      doc: 'Approve the order',
      can: c => (c.state.stage !== 'draft' ? 'It is approved already' : c.state.lines.length > 0 || 'There is nothing on it'),
      needs: c => (c.state.stage === 'draft' ? [['add', { sku: 'tea' }]] : []),
      does: () => ({ set: { stage: 'approved' }, back: [['reopen']] }),
    },
    reopen: { doc: 'Make it a draft again', touch: 'inner', does: () => ({ set: { stage: 'draft' }, back: [['approve']] }) },
  },
});
const parts = [order];

test('every state that can be reached keeps the rules', () => {
  const { findings, whole } = checkup(parts, {
    always: s => s.order.stage === 'draft' || s.order.lines.length > 0 || 'an empty order was approved',
    node: s => s.order.stage,
    trace: [{ id: 'not-without-a-line', kind: 'before', step: 'approved', by: 'order:add' }],
    goals: [{ id: 'approved', name: 'Get an order approved', done: s => s.order.stage === 'approved' }],
  });
  assert.deepEqual(findings.filter(f => f.level === 'bug'), []);
  assert.ok(whole); // otherwise this proves less than it seems to
});

test('a line that is added and taken off leaves nothing behind', () => {
  const graph = createEngine({ parts });
  const before = graph.slices.order;
  for (const command of ['order:add', 'order:drop']) assert.ok(graph.run(command, { sku: 'milk' }).ok, command);
  assert.deepEqual(residue(before, graph.slices.order), []);
});

test('a refusal tells the user what to do', () => {
  const graph = createEngine({ parts });
  assert.deepEqual(graph.run('order:approve'), { ok: false, why: 'There is nothing on it' });
});
```

## See it fail

A test that has never failed has proved nothing. Put the fault in, see red, take it out:

```js
import assert from 'node:assert/strict';
import { explore, part } from 'command-graph';
import { planted } from 'command-graph/testing';

const source = `c => c.state.tea > 0 || 'The basket is empty'`;
const rule = s => !s.cart.paid || s.cart.tea > 0 || 'paid for nothing';
const cart = can => part({
  name: 'cart',
  state: { tea: 0, paid: false },
  commands: {
    add: { doc: 'Add a cup', can: c => (c.state.tea < 2 && !c.state.paid) || 'No more', does: c => ({ set: { tea: c.state.tea + 1 } }) },
    pay: { doc: 'Pay', can, does: () => ({ set: { paid: true } }) },
  },
});
const load = text => new Function(`return ${text}`)();
assert.equal(explore([cart(load(source))], { always: rule }).broken, null);
const wrong = explore([cart(load(planted(source, '> 0', '>= 0')))], { always: rule }).broken;
assert.equal(wrong.why, 'paid for nothing');
assert.deepEqual(wrong.way.map(s => s.command), ['cart:pay']);
```

For a small app, editing the rule by hand and running the test once is enough. Say in your report that you did.

## A fault from a user becomes a test

1. Ask for the log. Keep it whole as JSON: `engine.log` to play it again, or what `engine.heard` tells if refusals matter.
2. `replay({ parts }, log)` must show the fault. If it does not, the fault is outside the Map: in the view, the server, or state the Map does not hold.
3. Write the **rule** that was broken as `always` or `trace`, and see `checkup` find it by itself, often by a shorter way than the user's.
4. Fix it. Keep the rule. Keep the log only if the rule cannot say what went wrong.

## Mistakes that models make

- **Repeating `does` in the test.** `assert.equal(after.total, before.total + a.price)` copies the code, and is wrong whenever it is. State what must hold whatever the command does.
- **Copying app rules into a stage, a hand or a player.** Then the copy is tested. Drive the real parts and the real handlers.
- **Checking the field that changed.** Compare the whole slice: the fault is in the field beside it.
- **Loosening the test to get green**: a wider rule, a lower `most`, a command left out with `only`, a new saved outline. If the rule is wrong, say so to the owner and change it on its own.
- **Believing `whole: false`.** Strings are tried as `a` and `b` until you give `words`.
- **A browser for a question about state.** Ask the Map. Open the page once, at the end, for what only eyes can see.
- **One test per command.** `explore` has done them all. Write one per rule.
