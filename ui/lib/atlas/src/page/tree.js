// @ts-check
// THE THINGS AS THE PAGE ASKS FOR THEM. What is open, what is chosen and what a shell shows is asked for as long as it is so.
// Until a thing has come another stands in its place, with its id, and the state may name it already. MIT
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** @template T @typedef {import('../../../../../types/data.js').Reading<T>} Reading */
/** the things as they are read: src/core/data.js @typedef {ReturnType<typeof import('../core/data.js').read>} Read */
/** @typedef {ReturnType<typeof createTree>} Tree */

/** @param {Read} data @param {{ loading: string, lost: string }} o the names of one that has not come, and of one that could not be had */
function createTree(data, o) {
  /** the lists that a shell looks at @type {Map<string, { stop: () => void, turn: number }>} */ const lists = new Map();
  /** the things that must be here, those that were asked for together in one look @type {Map<string, { r: Reading<readonly Thing[]> | null, stop: () => void, ids: Set<string> }>} */ const looks = new Map();
  /** the last that was known of each of them @type {Map<string, Thing>} */ const last = new Map();
  /** those that stand for another @type {WeakSet<Thing>} */ const waits = new WeakSet();
  let turn = 0;
  /** @param {string} id @returns {Thing | null} */
  function thing(id) {
    const t = data.thing(id), was = last.get(id);
    if (t) { if (was && was !== t) last.set(id, t); return t; }
    const name = looks.get(id)?.r?.state === 'failed' ? o.lost : o.loading;
    if (was && (!waits.has(was) || was.name === name)) return was;
    if (data.is(id) !== 'asked') return null;
    const s = /** @type {Thing} */ (Object.freeze({ id, name, kind: '', size: 1, up: null, count: 0 }));
    waits.add(s);
    last.set(id, s);
    return s;
  }
  return {
    thing, up: data.up,
    /** (the first 200: no shell has more tabs) @param {string} id @returns {readonly string[]} */
    kids(id) {
      const l = lists.get(id);
      if (l) l.turn = turn;
      else {
        const own = { stop: () => {}, turn };
        lists.set(id, own);
        own.stop = data.children(id, { from: 0, limit: 200 }, () => {});
      }
      return data.kids(id).slice(0, 200);
    },
    /** how the asking for one goes: a Reading, or null @param {string} id @returns {Reading<readonly Thing[]> | null} */
    reading: id => looks.get(id)?.r ?? null,
    /** whether it only stands for one that has not come @param {Thing} t */
    waits: t => waits.has(t),
    begin() { ++turn; },
    /** A picture has been made. These must be here, and what they are in; what else was looked at is let go @param {readonly string[]} ids */
    end(ids) {
      for (const [id, l] of lists) if (l.turn !== turn) { lists.delete(id); l.stop(); }
      const want = new Set(ids);
      for (const id of want) { const up = data.up(id); if (up !== null) want.add(up); }
      const more = [...want].filter(id => !looks.has(id) && data.is(id) !== 'gone' && data.source.get);
      if (more.length) {
        const look = { r: /** @type {Reading<readonly Thing[]> | null} */ (null), stop: () => {}, ids: new Set(more) };
        for (const id of more) looks.set(id, look);
        look.stop = data.things(more, (/** @type {Reading<readonly Thing[]>} */ r) => { look.r = r; });
      }
      for (const [id, l] of looks) if (!want.has(id)) { looks.delete(id); l.ids.delete(id); if (!l.ids.size) l.stop(); }
      for (const id of last.keys()) if (!want.has(id)) last.delete(id);
      for (const id of want) { const t = data.thing(id); if (t) last.set(id, t); }
    },
    /** what another knew of the things that must be here stands until this one knows better @param {{ last: ReadonlyMap<string, Thing>, waits: (t: Thing) => boolean }} other */
    keep(other) { for (const [id, t] of other.last) if (!other.waits(t)) last.set(id, t); },
    last,
    close() { for (const l of [...lists.values(), ...looks.values()]) l.stop(); lists.clear(); looks.clear(); last.clear(); },
  };
}
export { createTree };
