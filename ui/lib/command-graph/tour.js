// @ts-check
// A CONTROL AS A FEW STATES, and the fewest gestures that prove it. A slider, a grid of notes or a menu is at rest, asked, held, turned...
// and a press, a move or a wait takes it from one to another. `tour` walks every one of those steps once, so the work grows with the
// steps and not with the ways through them. `pairs` does the same for the conditions a control is met in: a finger or a mouse, lying or
// standing, in a list that scrolls. Every two of them meet, and never all of them with all. MIT

/** every way between states, walked: each way begins at the start, and ends there when it can
 *  @param {import('./index.js').Machine} m @returns {import('./index.js').Tour} */
function tour(m) {
  const left = new Set(), of = (/** @type {string} */ s) => m.states[s] || {}, key = (/** @type {string} */ s, /** @type {string} */ by) => s + '\n' + by;
  for (const [s, q] of Object.entries(m.states)) for (const [by, to] of Object.entries(q)) {
    if (!m.states[to]) throw new Error(`${s} goes by ${by} to ${to}, which is no state`);
    left.add(key(s, by));
  }
  /** the shortest way from a state to what is wanted @param {string} from @param {(s: string, by: string, to: string) => boolean} want */
  const way = (from, want) => {
    const seen = new Set([from]), next = /** @type {{ at: string, steps: import('./index.js').TourStep[] }[]} */ ([{ at: from, steps: [] }]);
    for (const q of next) for (const [by, to] of Object.entries(m.states[q.at] || {})) {
      const steps = [...q.steps, { from: q.at, by, to }];
      if (want(q.at, by, to)) return steps;
      if (!seen.has(to)) { seen.add(to); next.push({ at: to, steps }); }
    }
    return null;
  };
  const ways = [], fresh = (/** @type {string} */ s, /** @type {string} */ by) => left.has(key(s, by));
  for (let first = way(m.start, fresh); first; first = way(m.start, fresh)) {
    const steps = [...first]; let at = first.reduce((_, q) => q.to, m.start);
    for (const q of steps) left.delete(key(q.from, q.by));
    // (on by what was not walked yet, for as long as that is the next step, and home)
    while (at !== m.start) {
      const on = Object.entries(of(at)).find(([by]) => fresh(at, by)); if (!on) break;
      left.delete(key(at, on[0])); steps.push({ from: at, by: on[0], to: on[1] }); at = on[1];
    }
    if (at !== m.start) { const home = way(at, (_, _by, to) => to === m.start); if (home) { steps.push(...home); for (const q of home) left.delete(key(q.from, q.by)); } }
    ways.push(steps);
  }
  const met = new Set(ways.flat().flatMap(q => [q.from, q.to])); met.add(m.start);
  return { ways, never: Object.keys(m.states).filter(s => !met.has(s)) };
}

/** every two conditions together at least once @template {Record<string, readonly any[]>} T @param {T} of
 *  @param {(c: any) => boolean} [can] which of them can be at all @returns {{ [K in keyof T]: T[K][number] }[]} */
function pairs(of, can = () => true) {
  const names = Object.keys(of);
  let all = /** @type {any[]} */ ([{}]);
  for (const n of names) all = all.flatMap(c => (of[n] || []).map(v => ({ ...c, [n]: v })));
  all = all.filter(can);
  const two = (/** @type {any} */ c) => names.flatMap((a, i) => names.slice(i + 1).map(b => JSON.stringify([a, of[a]?.indexOf(c[a]), b, of[b]?.indexOf(c[b])])));
  const left = new Set(all.flatMap(two)), chosen = [];
  while (left.size || !chosen.length && all.length) {
    let best = all[0], most = -1;
    for (const c of all) { const n = two(c).filter(p => left.has(p)).length; if (n > most) { most = n; best = c; } }
    chosen.push(best); for (const p of two(best)) left.delete(p);
    if (!most) break;
  }
  return chosen;
}

/** Walk the real thing over its tour. `start` makes it anew for each way, `does` has what each step is, and `look` says what is wrong
 *  after a step, or nothing. What is told is the first fault of each way, with the steps to it
 *  @param {import('./index.js').Walk} o @returns {Promise<import('./index.js').Walked>} */
async function follow(o) {
  const { ways, never } = tour(o.machine), broken = []; let steps = 0;
  for (const way of ways) {
    const real = await o.start(), done = [];
    for (const step of way) {
      done.push(step.by); ++steps;
      let why; try { const does = o.does[step.by]; if (!does) throw new Error('nothing does ' + step.by); await does(real, step); why = await o.look(real, step); } catch (e) { why = String(/** @type {any} */ (e)?.message ?? e); }
      if (why) { broken.push({ way: done, state: step.to, why }); break; }
    }
  }
  return { ways: ways.length, steps, never, broken };
}
export { follow, pairs, tour };
