// What the tests of the machines share: one of them beside the piano, reaching over its strings, and how worn that is by now.
import { T, table } from './harness.mjs';

/** where each stands beside the grand, looking which way, and how far it reaches: in its curved side, over the strings; the tuner at the keys, over the pins; the boot by a leg */
export const PLACES = { axe: [-30, 70, 270, 84], anvil: [50, 30, 270, 60], mallets: [-30, 72, 270, 80], tuner: [-152, -25, 0, 48], boot: [-114, 98, 270, 28] };
/** set: dials in their units. piano: the piano's own. Its lid is off for the anvil, which comes from over it */
export const beside = (kind, set = {}, pins = [], others = [], piano = kind === 'anvil' ? { LID: 100 } : {}) => {
  const k = T.kind(kind), [x, y, turn, far] = PLACES[kind], dials = Object.fromEntries(Object.entries({ REACH: far, NOISE: 0, ...set }).filter(([id]) => T.dial(k, id)).map(([id, v]) => [id, T.asked(T.dial(k, id), v)]));
  const s = table([['piano', 0, 0, piano], [kind, x, y, dials, turn], ['out', 170, 0], ...others], [[0, 0, 2, 0]], { from: 'KEYS', chosen: 0, bars: 32 });
  return T.state({ ...s, things: s.things.map(t => (t.slot === 1 ? { ...t, pins } : t)) });
};
/** [[what, which, how]] */
export const worn = e => { const l = e.call('tabletopWorn', 0, 0, 0), out = []; for (let i = 0; i < l.length; i += 3) out.push([T.WORN[l[i]], l[i + 1], l[i + 2]]); return out; };
