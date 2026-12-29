// @ts-check
// WHAT KIND A THING IS. The kind that is named on it beats a match, and the last match wins. MIT
/** @typedef {import('../../../../../types/plugin.js').Kind} Kind */
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** what is known of a kind of thing @typedef {{ id: string, owner: string, by: 'name' | 'match' | 'nothing', kind: Kind }} Known */
/** @param {ReadonlyMap<string, { owner: string, kind: Kind }>} all */
function createKinds(all) {
  const NONE = Object.freeze(/** @type {Kind} */ ({ name: 'Thing' }));
  /** @param {Thing | null | undefined} t @returns {Known} */
  function of(t) {
    const own = t && all.get(t.kind);
    if (own) return { id: t.kind, owner: own.owner, by: 'name', kind: own.kind };
    /** @type {Known | null} */ let got = null;
    const data = t?.data;
    if (t) for (const [id, q] of all) {
      const m = q.kind.match;
      if (!m || m.data && !m.data.every(k => typeof data === 'object' && data !== null && k in data)) continue;
      if (m.ends && !m.ends.some(e => t.name.toLowerCase().endsWith(e.toLowerCase()))) continue;
      if (m.data || m.ends) got = { id, owner: q.owner, by: 'match', kind: q.kind };
    }
    return got || { id: t?.kind || '', owner: '', by: 'nothing', kind: NONE };
  }
  return {
    of,
    /** what a shell goes by. What has children, and nobody says more of, is a list @param {Thing | null | undefined} t @returns {import('../../../../../types/plugin.js').Is} */
    is: t => of(t).kind.is || (t?.count && !of(t).kind.open ? 'list' : 'thing'),
    /** its name for a person, one of it or many @param {Thing | null | undefined} t @param {number} [n] @returns {string} */
    word(t, n = 1) { const w = of(t).kind.name; return typeof w === 'string' ? w : w[n === 1 ? 0 : 1]; },
  };
}
/** @typedef {ReturnType<typeof createKinds>} Kinds */
export { createKinds };
