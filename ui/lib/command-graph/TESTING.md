# Testing an app with a command graph

A command graph lists what a person can ask an app to do. In a notes app,
a button and a shortcut can both send `notes:rename`. If undo loses the title,
start with that command.

Run the cheapest test that can catch the mistake you might have made. Skip
tests for work the change cannot affect. Keep the page closed throughout
the cycle of trying and improving.

## 1. Run commands in Node

Run every command with its examples and with arguments generated from its
input schema. Check that it succeeds or says why. The graph's `can` returns
`true` or a reason. If the app has a `when` condition, expect a reason
whenever it's false.

Here `notes` holds the app's [commands and initial state](README.md) for one note.
Check the whole document after undo. A title can come back without its tags.

```js
import assert from 'node:assert/strict';
import { acts, createEngine, stroll } from 'command-graph';

const start = () => createEngine({ parts: [notes] });
const graph = start();
const before = structuredClone(graph.slices.notes);
const result = graph.run('notes:rename', { title: 'Shopping' });
assert.ok(result.ok, result.why);
assert.equal(graph.slices.notes.title, 'Shopping');
assert.ok(graph.run('undo').ok);
assert.deepEqual(graph.slices.notes, before);
assert.equal(graph.history.canUndo, false);
```

For a small graph, `explore([notes])` tries the reachable states. Check
`broken` for faults and `some` for inputs it only sampled.

For a walk, [`stroll`](walk.js) chooses random commands from a seed and
checks your rules after each step. Here `acts` supplies argument generators.
Run each command on the fresh graph supplied for that walk.

```js
const seed = 41;
const commands = acts(graph).map(({ name, make }) => ({
  name, make, do(g, args) {
    const r = g.run(name, args);
    assert.ok(r.ok || r.why, name);
  },
}));
const rules = { title(g) { if (!g.slices.notes.title) return 'Missing title'; } };
const { broken } = await stroll({ seed, start, acts: commands, rules });
if (broken) assert.fail(JSON.stringify({ seed, ...broken }));
```

The failure prints the seed and `way`, the shortest command list found by
replaying and dropping steps. If `again` is false, the fault didn't recur.

## 2. Work the controls in Node

A stage runs the page's own handlers and code for locating things. Copying
the rules into a test checks the copy. Give the [hand](README.md#the-hand)
a row or a value. Avoid pixels so the log plays at another window size.

```js
const wide = makeNotesStage({ width: 900 });
const narrow = makeNotesStage({ width: 360 });
assert.ok(wide.hand.drag('notes', { row: 0 }, { row: 2 }).ok);
narrow.hand.play(wide.hand.log);
assert.deepEqual(narrow.world().notes, wide.world().notes);
```

One undo should reverse the whole gesture and restore the exact document. On a
fresh stage, cancel halfway through a drag. Use `assert.strictEqual` to
check that the document is still the same object. Undo should remain empty.

### Test each kind of control once

A slider has few states and pointer events. List the steps between states.
`tour` finds paths over every reachable step. `follow` runs them on the control.

```js
const slider = { start: 'free', states: {
  free: { down: 'held' },
  held: { move: 'held', up: 'free', cancel: 'free' },
} };
```

Use `pairs` to cover every pair of conditions, such as touch in a scrolling
list. One tour needed 27 combinations out of 432. At each slider, check only
the wiring. Does text size change while line spacing stays put?

### Check the tests

Plant a fault by hand. Pick the next row, lose a release or undo the wrong
edit. Trust the test once it fails for that fault. If it passes, mend the
test first. Restore the code and check again.

```js
import { planted, ratchet, smells } from 'command-graph/testing';

const faulty = planted(source, 'pick(row)', 'pick(row + 1)'); // requires one match
```

List places that capture the pointer themselves. Their count may only fall.
Keep the lower count as the next limit.

```js
const check = ratchet('Pointer captures', places.length, savedLimit);
assert.ok(check.ok, check.say);
saveLimit(check.kept);
```

Apply the same ratchet to startup bytes, long functions and words written
directly in code. Before calling a failure old or new, run the same test on
the previous version. Keep a list of known failures that can only shrink.

### Use all the real content

Our chord editor passed every test and showed “undefined” under every chord
in a hundred songs. Those songs used the other of two allowed ways to write
the same fact. The fixtures covered only one.

Include every allowed form in the fixtures. Check all visible and spoken
text across the entire collection, including accessible names and announcements.

```js
for (const note of allNotes) {
  const { visible, spoken } = renderNote(note);
  assert.deepEqual(smells(visible + '\n' + spoken), [], note.id);
}
```

`smells` returns lines containing the words `undefined`, `NaN` or `null`,
or the text `[object Object]`.

### Try a whole job

Use a [rehearsal](README.md#rehearsal) to see how well work goes. Find a
note, rename it, file it and change your mind about the folder. After a
change, can you still finish? How many steps does it take?

Count commands sent, paints, bytes produced or voices playing. Measure elapsed
time only on a quiet machine.

## 3. Look at the real page once

Before handing it over, look at what you changed with the data you changed.
Check what covers what. Leave the old page open across a server update.
Request a file from the new version. Check that the page refuses it and
explains why.

## 4. Ask a person

List what the simulation misses. Give someone a short device check.

- Drag with a finger. Open the phone keyboard. Can you still see the title?
- Listen to the screen reader say the title. Check any sound the app makes.

Ask a different person or model to review the change. Check each report
against the code. One reviewer found thirteen real faults and got three
numbers wrong.

For pictures or sound, hide the labels. Present each pair in both orders.
Count a choice only if the judge picks the same version both ways.

| Question | Tool | Cost | What it cannot see |
| --- | --- | --- | --- |
| Did undo restore the document? | Graph and seeded walk in Node | Milliseconds | Pointer handling |
| Does the control work here? | Hand and tour in Node | Milliseconds | What covers what |
| Can I finish the job easily? | Rehearsal | Seconds per round | What people want to do |
| Does the change work on screen? | Real page and real data | One visit | Other devices |
| Can I use it by touch or ear? | Person with a device | A person's time | Every command sequence |
