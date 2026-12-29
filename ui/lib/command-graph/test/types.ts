// What the types let through and what they refuse. tsc reads this file and nobody runs it. MIT
import { createEngine, explore, part, type Given } from '../index.js';

type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
const sure = <T extends true>(): T | void => {};

const cart = part({
  name: 'cart',
  state: { items: 0, note: '' },
  commands: {
    add: {
      doc: 'Adds some', input: { type: 'object', properties: { n: { type: 'integer', minimum: 1, maximum: 3 }, soft: { type: 'boolean', default: false }, by: { enum: ['a', 'b'] } }, required: ['n'] },
      examples: [{ say: 'Two', args: { n: 2 } }],
      can: (c, a) => c.state.items + a.n < 9 || 'It is full',
      does: (c, a) => { sure<Same<typeof a.by, 'a' | 'b' | undefined>>(); sure<Same<typeof a.soft, boolean>>(); return { set: { items: c.state.items + a.n }, back: [['add', { n: a.n }]] }; },
    },
    clear: { doc: 'Empties it', does: c => ({ set: { items: 0, note: c.state.note } }) },
  },
});
const e = createEngine({ parts: [cart] });
sure<Same<typeof e.slices.cart.items, number>>();
explore([cart], { always: s => s.cart.items >= 0 });
sure<Same<Given<{ type: 'array', items: { type: 'number' } }>, readonly number[]>>();

// ---- what must be refused. Each of these is a slip that somebody made
// @ts-expect-error a state has only what it begins with
part({ name: 'a', state: { n: 0 }, commands: { set: { doc: 'x', does: () => ({ set: { m: 1 } }) } } });
// @ts-expect-error and of its own kind
part({ name: 'a', state: { n: 0 }, commands: { set: { doc: 'x', does: () => ({ set: { n: 'one' } }) } } });
// @ts-expect-error the state has no such name
part({ name: 'a', state: { n: 0 }, commands: { set: { doc: 'x', can: c => c.state.m > 0 || 'no', does: () => ({}) } } });
// @ts-expect-error a command that takes nothing is given nothing
part({ name: 'a', commands: { set: { doc: 'x', does: (_, a) => ({ say: a.n }) } } });
// @ts-expect-error there is no such type in a schema
part({ name: 'a', commands: { set: { doc: 'x', input: { type: 'txt' }, does: () => ({}) } } });
// @ts-expect-error an example that the schema does not take
part({ name: 'a', commands: { set: { doc: 'x', input: { type: 'object', properties: { n: { type: 'integer' } }, required: ['n'] }, examples: [{ say: 'One', args: { n: 'one' } }], does: () => ({}) } } });
// @ts-expect-error `can` says true or why not
part({ name: 'a', commands: { set: { doc: 'x', can: () => false, does: () => ({}) } } });
// @ts-expect-error nothing that waits
part({ name: 'a', commands: { set: { doc: 'x', does: async () => ({}) } } });
// @ts-expect-error a function is no JSON
e.run('cart:add', { n: () => 1 });
// @ts-expect-error there is no such part
e.slices.basket;
// @ts-expect-error nobody writes in a state
e.slices.cart.items = 4;
// @ts-expect-error a rule reads the states by their types as well
createEngine({ parts: [cart], derive: (_, now) => now.cart.items === 'many' ? [] : [['cart:clear']] });
