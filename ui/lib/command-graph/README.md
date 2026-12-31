# command-graph

Commands as data, for any program. No dependencies, no build, plain modules.

The **map** (the command graph) says what can be done. **Help** says what to do next and why a command was refused.
The **hand** shows how a person does it. A **tour** checks that each control works.
A **rehearsal** asks how well the work goes.

[Rehearse in Node](skills/rehearsal/SKILL.md) with the page closed. Give a hand a goal and a plan, then check the path it takes against real application state. A missing observation is a reason to extend the map. Screenshots and browser automation belong in separate rendering tests.

See [Testing an app with a command graph](TESTING.md) for checks from a single undo to a whole job on a phone.

Everything that can be done is a command with a name, an input schema, a check (`can`, which says *why not*) and a pure function that says what
is to change (`does`). From that alone come undo, a log that plays again, tools for an agent, key lists, and proofs: every state that the
commands can bring about is visited, and what breaks is told by the shortest way there.

```js
import { createEngine, explore, replay } from 'command-graph';

const cart = {
  name: 'cart', state: { tea: 0 },
  commands: {
    put: {
      doc: 'So many cups of tea', keys: 'T',
      input: { type: 'object', properties: { n: { type: 'integer', minimum: 0, maximum: 9 } }, required: ['n'] },
      can: (c, a) => c.state.tea !== a.n || `There are ${a.n} already`,
      does: (c, a) => ({ set: { tea: a.n }, back: [['put', { n: c.state.tea }]] }),
    },
  },
};

const e = createEngine({ parts: [cart] });
e.run('cart:put', { n: 2 });                    // { ok: true }
e.run('cart:put', { n: 2 });                    // { ok: false, why: 'There are 2 already' }
e.run('undo');
replay({ parts: [cart] }, e.log).slices;        // the same state, and nobody is asked

const g = explore([cart]);                      // every state: { whole: true, states: 10, broken: null, … }
```

| | |
|---|---|
| `createEngine`, `replay` | runs commands, all or nothing, one at a time; what waits is an *effect* whose answer is a command |
| `explore` | every state, by every command, each answer in any order. `whole` is true only when nothing was left out; `some` names the inputs that were only sampled, and `words` says what to try for them |
| `fuzz` | far by chance, then the fewest steps that still break it |
| `tour`, `follow`, `pairs` | a control as a few states: the fewest gestures over every step between them, walked on the real thing, and conditions so chosen that every two meet |
| `stroll`, `acts` | the same walk over the *real* thing: a page in Playwright, a server, anything that takes its time, looked at by your rules after each step |
| `clashes`, `keyOf`, `keyName` | one press that means two things, less the pairs that you give a reason for; a reason no longer needed is told too |
| `createHelp` | what a person asks: `find` a command by any words, `about` one, the `way` to one that cannot be done yet, what to do `next` and why, and the `friction` of a session |
| `createHand` | what a pointer does, as commands: press, drag, rest, scroll, pinch, on a named thing at a place in its own terms, with no page needed |
| `rehearse`, `compare`, `sheet` | play the same tasks before and after a change, see where the effort went, and give guests a list of commands |
| `vouch` | proves the help: no hint that can never be done, no need that is not enough, no example that works nowhere |
| `asItems` | the graph as items for a map |
| `command-graph/page` | `look()`: what must be so on any page. Where the focus is, one dialog at a time, no wider than the window, everything named and large enough |

A part can come from elsewhere and be joined to yours. [zoom-atlas](https://github.com/ftrain/zoom-atlas/blob/main/docs/ZUI-EARTH.md) has one for a map of the earth
with time as a line to drag along (`earthPart`): its commands, keys and undo go into the same engine, log and proofs.

`explore` proves the commands. It does not prove the page that draws them, and that is what `stroll` is for.

## Several views, one document

The list and the map each run commands and read the document. Neither calls the
other. Put what must follow from a change in one pure rule. Look at what is
there afterward. A replacement can keep the old pin. A copy needs its own.

Here the shop sets aside one bag per order, however many cups there are.
Use the cart above.

```js
const bags = { name: 'bags', state: { held: false }, commands: {
  turn: { doc: 'Hold or release a bag', touch: 'inner',
    does: c => ({ set: { held: !c.state.held }, back: [['turn']] }) }
} };
const shop = { parts: [cart, bags], derive(before, after) {
  return before.cart !== after.cart && (after.cart.tea > 0) !== after.bags.held
    ? [['bags:turn']] : [];
} };
const order = createEngine(shop);
order.run('cart:put', { n: 2 });  // two cups, one bag
order.run('undo');               // no cups, no bag
replay(shop, order.log).slices;   // the same
```

`derive` gets the state before and after a command and all it ran. It runs
once if the state changed. Return calls by full name. Give each edit a `back`.
Give all that follows in one list: a proof asks the rule again about what it did itself, and a further change is a fault.
One refusal stops the lot. `can` tries the same rule. Undo runs the `back` calls.
Redo and replay run the rule again. Only the original request goes in the log.

## Types

`part()` gives back what it is given, and reads the types from it: `c.state` from `state`, and `a` from `input`, with its defaults filled in.
Nothing is declared twice. `createEngine({ parts: [cart] }).slices.cart` then has the type of its state, and so do `derive`, `always` and `world`.

```js
const cart = part({ name: 'cart', state: { items: 0 }, commands: {
  add: { doc: 'Add some', input: { type: 'object', properties: { n: { type: 'integer' } }, required: ['n'] },
    does: (c, a) => ({ set: { items: c.state.items + a.n } }) },     // both are numbers. `a.m` or `items: 'two'` is told by tsc
} });
```

There is no `any` in the package. `npm run types` checks the code, the published types against the code, and what must be refused.

## While a command waits

Send the document revision with the input of a `later` effect. Give each edit
a fresh revision. In the `done` command compare `a.input.rev` with `c.state.rev`.
If they differ, return only `{ say: 'The note changed. Try again.' }` from
`does`. The answer was received. Nothing is written.

## Help

A command that says why not is polite. One that says what to do about it is a help. A command may say more of itself:

```js
pay: {
  doc: 'Pays for the basket', words: ['buy', 'checkout'], examples: [{ say: 'pay for all of it', args: {} }],
  can: c => c.state.tea > 0 || 'The basket is empty',
  needs: () => [['put', { n: 1 }]],                                    // what to do first, when it cannot be done
  next: () => [{ command: 'send', why: 'It is paid and still here' }],   // what goes well after it
  spares: ['put'],                                                       // it does a row of these at once
  does: …
}
const help = createHelp(engine);
help.find('how do I check out');   // [{ id: 'cart:pay', example, … }]
engine.run('cart:pay');            // { ok: false, why: 'The basket is empty' }
help.next();                       // [{ command: 'cart:put', args: { n: 1 }, why: 'Then Pay can be done' }]
help.friction();                   // { asked: 9, made: 3, went: 4, refused: 2, again: [{ command, times, instead }], … }
```

`hints(ctx)` of a part says what it would do as things stand, whatever was done last. `next` gives only what can be done now.

**Read the friction and change the commands, not the help.** Do a real piece of work with nothing but the graph, then look at `friction()`: many
that only go somewhere (`goes`) want an argument that says where; the same command in a row wants one that does it at once; many numbers given want
words that say what is meant; a refusal without a way wants `needs`. Then do the same work again. It is how these fields were found.

The help reads anything with `registry.commands`, `can` and `context`, so a program that keeps a registry of its own can use it too.

## The hand

A press, a drag, a tool taken up and a scroll are commands too. A log of commands alone leaves out most of what a person does: the way to the
tool, the look for the place, the press that did nothing. So give the things on a page to a hand:

```js
const hand = createHand({ heard: engine.heard, goes: id => id === 'list:tool' });
hand.put('rows', { box: () => ({ x, y, w, h }), point: ({ row }) => …, place: p => …, down, move, up, scroll });
hand.drag('rows', { row: 0 }, { row: 2 });   // { ok, did: ['list:move'], travel: 40 }
hand.press('rows', { row: 7 });              // { ok: false, why: 'It is out of sight. Scroll to it first' }
hand.reach('rows', { row: 7 });              // scrolls, and that is a line of the log as well
hand.friction();                             // { motions, made, about, idle, refused, between, scrolls, travel, goings }
hand.play(log);                              // the same again, in a window of any size, or with none
```

A place is in the thing's own terms, never in pixels. Give it the code that your page runs, not a copy of it, and what the hand does in a test is
what it does on the page.

In the page itself the real pointer writes the same log. `hand.saw(motion, f)` is a motion that is over at once. A drag takes a while, and commands
come of it on the way: `const m = hand.begin(motion)` when it starts, and `m.end({ to })` when it is let go, make one line of all that. `m.drop()`
forgets it. A stroke that is not straight has the places on its way: `hand.drag('rows', from, to, keys, via)`. A command that comes late, because
something had to load, is told to the motion that asked for it.

What is asked for by another way, such as a key or a script, is not the hand's: `hand.apart(() => engine.run('list:up'))`.

A mouse that only goes over things is written too: `{ hand: 'over', on, at, via, travel }` from where it rested to where it rests next, `via` the
things on its way. Nothing need come of it. Where something does, as in a menu whose choice is the one the mouse is at, that is a command
like any other. What comes late is never told to a pointer that merely went by.

## Rehearsal

To give an agent this skill, copy the [rehearsal folder](skills/rehearsal/) into the directory where it looks for skills.

A tour proves that every step of a control works. A rehearsal follows a player through a whole job and
repeats it after a change to see whether the job got easier.

1. **Choose tasks.** The builder writes down real jobs and how to tell when each is done. Hold one back from tuning.
2. **Play.** Give each scripted player a fresh copy of the app without a page. Let it use the commands, the hand and help.
3. **Read the log.** Where did the hand travel, scroll or switch tools and views? Which commands were refused? Where did help fall silent?
4. **Change the graph.** Give a command an argument that saves a trip, explain a refusal, offer a hint or add a tool.
5. **Play the same tasks again.** Compare each player with its earlier try. Check that the held task still works.
   If a player can no longer finish, the change is worse. Stop when a round no longer shortens the work.
6. **Let others play.** Give guests the task and only the command sheet as a guide. Show them what each step did and what help offered.
   Ask each for three things they missed. Every wish needs the step in the log that prompted it.

In a note editor, scripts wrote a simple pattern and grew it into a piano piece for two hands. Others laid down a base track
and adjusted it, or wrote chord progressions over many sessions. A script could write the same piece in seconds every time.
The hand had to scroll to reach notes outside the window. Showing more rows of the grid helped more than any new tool.

The guests were several language models. In a second round each got its own log and everyone's wish lists, ranked the wishes
and pointed out faults. The builder checked each fault in the code before fixing it. The numbers measure effort.
The owner of the app judges the beauty of the result by ear and eye.

Suppose the cart above started with just an `add` button. How much work does `put` save?

```js
import { rehearse, compare } from 'command-graph';

const add = { doc: 'Add one cup', does: c => ({ set: { tea: c.state.tea + 1 } }) };
const round = commands => rehearse({
  tasks: [{ name: 'tea', ask: 'Put two cups in the basket',
    done: w => w.tea === 2 || 'Expected two cups' }],
  players: [{ name: 'shopper', play(task, { graph }) {
    if (graph.registry.commands.has('cart:put')) graph.run('cart:put', { n: 2 });
    else { graph.run('cart:add'); graph.run('cart:add'); }
  } }],
  stage() {
    const graph = createEngine({ parts: [{ ...cart, commands }], now: () => 0 });
    return { graph, world: () => graph.slices.cart, close: () => graph.close() };
  },
});
const before = await round({ add }), after = await round({ add, ...cart.commands });
console.table(compare(before, after).shorter);  // steps fell from 2 to 1
```

Give each task and player a distinct name. Each pair gets a take in `takes` and a row of counts in `table`.
The player gets `{ name, ask }`. Only the builder sees `done` and `held`. Set `held: true` to check the outcome
and leave that task out of comparisons of effort. A stage can supply its own `registry` and `heard` in place of `graph`.
`compare` lists changes by measure in `shorter` and `longer`. It names the pairs that `gained` or `lost` a result.
Any loss sets `worse` to true.

Each request is one entry in `take.steps`, including refusals. With `help`, each step has `next`, the suggestions it drew.
`answered` means there was a suggestion. `silent` lists the steps, from 1, after which there was none, and `unsaid` those that no suggestion
had named just before. A stage where things take time has `settled(f)`: the suggestions are read again then. With a `hand`, the take also
keeps its motion `log` and `friction`. A scroll can take a motion without a command.

The guest sheet comes from the public commands, with `?` beside optional arguments. Leave the source code out.
An async player can pass `task.ask` and `sheet(stage.graph)` to a model and return
`{ wishes: [{ step: 2, wish: 'Let me set the quantity at once' }] }`. The package never calls a model.

Skip a rehearsal when you need to prove a state is unreachable, check how a page looks or find out what real people
want to do. Use `explore`, look at the page or watch people work.

## Development

The types, with what each part is for, are in `index.d.ts`. After `npm install`, `npm run types` checks the code as strictly as TypeScript can,
and `npm test` runs the tests. `node test/page.browser.js` tests the page rules, and wants Playwright beside it.

Zoom Atlas has this as a git submodule in `ui/lib/command-graph`, for its pages are served with no build.

The key check with reasons and the walk over a real page are ideas of TinyLittleOffice. The engine comes from Zoom Atlas. MIT

## Give a command map to an interface

`createCommandMap(engine)` describes the public commands as JSON for a zoomable interface, a hand in Node or a custom view. With the cart above:

```js
import { createCommandMap } from 'command-graph';

const map = createCommandMap(e);
const item = map.read().find(x => x.key === 'cart:put');
console.log(item.fields, item.why);
const stop = map.subscribe(() => console.log(map.read()));
await map.run(item.key, { n: 3 });
stop();
```

An entry's `enabled` and `why` describe running it with the values shown. Leave fields editable when an input is missing. A command's help comes from `doc`. Input properties become fields, and an entire scalar argument is edited as `value`. Choices keep their original JSON values. An engine with its own renderer can also use `createHelp(engine)` to suggest paths.

Supply `{placements}` to choose which controls appear. An array or a function returning one can give the same command several stable keys, translated labels, current field values, group and presentation data. For example:

```js
const presets = createCommandMap(e, { placements: () => [
  { key: 'one', command: 'cart:put', bind: { n: 1 }, label: 'One cup', group: 'Tea' },
  { key: 'count', command: 'cart:put', group: 'Tea', meta: { icon: 'cup' },
    fields: [{ name: 'n', label: 'Cups', kind: 'number', value: e.slices.cart.tea, min: 0, max: 9, step: 1 }] }
] });
await presets.run('one');
```

`read()` gives detached, frozen items. `run(key, fields, {group})` looks up the placement again, accepts only its editable fields, checks availability with the host and calls the public command. Send one group per drag to undo a gesture in one step. Bindings are fixed, and an explicit `fields: []` hides any remaining inputs. The host owns validation and permissions. An adapter can supply a registry, `can`, synchronous or async `run`, optional `pressed(id, bind)` and `heard` for subscriptions. See [the contract](index.d.ts) and [portable tests](test/map.test.js).

Hosts that compute choices or limits from a bound argument can implement `fields(id, bind)`. The map asks again on submit, even if another view edited the data in the meantime. Return `undefined` for ordinary schema inference.

The default graphical interface lives in Zoom Atlas. With both packages installed:

```js
import { createCommandAtlas } from 'zoom-atlas';
const app = createCommandAtlas('#workspace', e); // or pass presets
// When the host closes:
app.destroy();
```

Atlas groups public commands, shows their help and builds a form from the fields. Opening a command only inspects it. A custom view and Atlas can share one map and one undo history. The engine and rehearsals work without Atlas.

### Use the same commands in several views

```js
import { selectCommands } from 'command-graph';
const quick = selectCommands(presets, ['one']);
const editable = selectCommands(presets, item => item.fields.length > 0);
```

Pass placement keys or a predicate over current items. Each view keeps map order, subscriptions, gesture groups and shared history. If a placement disappears or leaves the selection, an old control gets a refusal when it tries to run. Selection governs presentation only. Other views can still reach the same command, and permissions belong in the host.

## Compiling an editor from source

A recipe editor has two jobs. Project the editable source into controls, and
build an output from that source. In a print shop, a template might contain
one label and a copy count. The print proof can contain 48 labels. A template
edit should reach all 48 copies. Moving one label on the final sheet belongs
to a separate document. Make the handoff explicit and keep the template.

```js
import { compileMap, createPreview } from 'command-graph';

const controls = compileMap(engine, {
  project: () => [
    { key: 'copies', command: 'press:copies', group: 'Layout' },
    ...source().copies === 1
      ? [{ key: 'pair', command: 'press:copies', group: 'Layout', bind: { value: 2 } }]
      : [],
  ],
  views: [{ key: 'sheet', label: 'Print sheet', groups: ['Layout'], role: 'proof' }],
});

const proof = createPreview({
  build: snapshot => imposeLabels(snapshot),
  publish: sheet => queueForNextFrame(sheet),
  failed: error => report(error),
});
const off = controls.subscribe(() => proof.request(structuredClone(source())));
// When leaving the editor call off() and proof.cancel().
```

The host supplies the engine, observation, imposition algorithm, scheduler and
error reporting. A host with its own engine adapter can pass a map factory
accepting `{ placements }` instead of the engine. The compiler is intentionally
small. It cannot infer the domain's rules from command names.

* Keep **keys** stable and translate **labels**. A gesture, a button and an
  agent can share a placement. Supply its bounds and current choices from the
  same evidence that the command checks. Re-read before invoking it.
* `viewPlan` is data. By default it has one entry per initial public group.
  For a changing roster declare the stable views explicitly. Their controls
  remain live. Recompile to change the set of views. A renderer such as Zoom
  Atlas can attach a custom editor by role.
* Give the builder an immutable snapshot including any seed. The queue runs
  one job at a time, skips superseded work and ignores late replies. Publishing
  is synchronous. Keep the last good result until the host can switch safely.
  Cancel invalidates work already running. It cannot retract a result already
  handed to the host. Use a separate confirmed command to commit the output.
* Rehearse one source change, a reversal and a delayed reply. Compare the
  actual proof with the committed output. Check that undo restores the
  source and that changing a choice changes what is rendered. A changed
  label alone is weak evidence. See [the print test](test/compiler.test.js).
