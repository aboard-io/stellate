// @ts-check
// WHAT KIND A THING IS. The kind that is named on it beats a match, and the last match wins. MIT
/** @typedef {import('../../../../../types/plugin.js').Kind} Kind */
/** @param {ReadonlyMap<string, { owner: string, kind: Kind }>} all */
function createKinds(all) {
  const NONE = Object.freeze(/** @type {Kind} */ ({ name: 'Thing' }));
  /** @param {any} t @returns {{ id: string, owner: string, by: 'name' | 'match' | 'nothing', kind: Kind }} */
  function of(t) {
    const named = t && all.get(t.kind);
    if (named) return { id: t.kind, owner: named.owner, by: 'name', kind: named.kind };
    let got = null;
    if (t) for (const [id, q] of all) {
      const m = q.kind.match;
      if (!m || m.data && !m.data.every(k => t.data != null && typeof t.data === 'object' && k in t.data)) continue;
      if (m.ends && !m.ends.some(e => t.name.toLowerCase().endsWith(e.toLowerCase()))) continue;
      if (m.data || m.ends) got = { id, owner: q.owner, by: /** @type {const} */ ('match'), kind: q.kind };
    }
    return got || { id: t?.kind || '', owner: '', by: 'nothing', kind: NONE };
  }
  return {
    of,
    /** what a shell goes by. What has children, and nobody says more of, is a list @param {any} t @returns {import('../../../../../types/plugin.js').Is} */
    is: t => of(t).kind.is || (t?.count && !of(t).kind.open ? 'list' : 'thing'),
    /** its name for a person, one of it or many @param {any} t @param {number} [n] */
    word(t, n = 1) { const w = of(t).kind.name; return typeof w === 'string' ? w : w[n === 1 ? 0 : 1]; },
  };
}
export { createKinds };
