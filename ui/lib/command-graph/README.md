# command-graph

Commands as data, for any program. No dependencies, no build, plain modules.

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
| `stroll`, `acts` | the same walk over the *real* thing: a page in Playwright, a server, anything that takes its time, looked at by your rules after each step |
| `clashes`, `keyOf`, `keyName` | one press that means two things, less the pairs that you give a reason for; a reason no longer needed is told too |
| `createHelp` | what a person asks: `find` a command by any words, `about` one, the `way` to one that cannot be done yet, what to do `next` and why, and the `friction` of a session |
| `vouch` | proves the help: no hint that can never be done, no need that is not enough, no example that works nowhere |
| `asItems` | the graph as items for a map |
| `command-graph/page` | `look()`: what must be so on any page. Where the focus is, one dialog at a time, no wider than the window, everything named and large enough |

`explore` proves the commands. It does not prove the page that draws them, and that is what `stroll` is for.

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

The types, with what each part is for, are in `index.d.ts`. `npx tsc -p .` checks the code and the types, as strictly as
TypeScript can. `npm test` runs the tests; `node test/page.browser.js` those of the page rules, with Playwright.

The key check with reasons and the walk over a real page are ideas of TinyLittleOffice. The engine comes from Zoom Atlas. MIT
