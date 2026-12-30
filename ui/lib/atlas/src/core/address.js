// @ts-check
// WHERE ONE IS, AS AN ADDRESS: #/in/song/t3/notes?with=song/mix&set=acme/review:mine=true. `in` is open, `at` is only chosen.
// set: the settings that a link is to give to others. MIT
const code = (/** @type {string} */ s) => encodeURIComponent(s).replace(/%2F/g, '/').replace(/%3A/g, ':');
/** @param {unknown} n @returns {n is number} */ const finite = n => Number.isFinite(n);
const round = (/** @type {number} */ n) => String(Math.round(n * 10000) / 10000);
/** @typedef {import('../../../../../types/shell.js').Place} Place */
/** where the eye is over a thing: what of it is in the middle of the window, in parts of its box, and how wide it is seen @typedef {{ x: number, y: number, wide: number }} Eye */
/** @param {Place & { eye?: { readonly [K in keyof Eye]?: unknown } | undefined }} p @param {Readonly<Record<string, unknown>>} [set] @returns {string} */
function write(p, set = {}) {
  const { x, y, wide } = p.eye ?? {};
  const eye = !p.open && finite(x) && finite(y) && finite(wide) && wide > 0 ? [`eye=${round(x)},${round(y)},${round(wide)}`] : [];
  const more = [...p.with.map(w => 'with=' + code(w)), ...eye,
    ...Object.entries(set).map(([k, v]) => `set=${code(k)}=${code(JSON.stringify(v))}`)];
  return (p.id || p.with.length ? `#/${p.open ? 'in' : 'at'}/${code(p.id)}` : '#/') + (more.length ? '?' + more.join('&') : '');
}
const MOST_WITH = 32;
/** null: it is not an address of ours @param {string} s
 * @returns {{ id: string, open: boolean, with: string[], eye?: Eye, set: Record<string, unknown> } | null} */
function read(s) {
  if (s === '' || s === '#') return { id: '', open: false, with: [], set: {} };
  const m = /^#\/(?:(in|at)\/([^?]*))?(?:\?(.*))?$/.exec(s);
  if (!m) return null;
  const of = (/** @type {string} */ name) => (m[3] || '').split('&').filter(q => q.startsWith(name)).map(q => q.slice(name.length));
  try {
    const id = decodeURIComponent(m[2] || ''), withAll = of('with=').map(decodeURIComponent);
    const seen = /** @type {Set<string>} */ (new Set()), withList = /** @type {string[]} */ ([]);
    for (const w of withAll) {
      if (!w || seen.has(w)) continue;
      seen.add(w);
      withList.push(w);
      if (withList.length >= MOST_WITH) break;
    }
    /** @type {Record<string, unknown>} */ const set = {};
    for (const q of of('set=')) {
      const i = q.indexOf('=');
      if (i <= 0) continue;
      try {
        const k = decodeURIComponent(q.slice(0, i)), v = /** @type {unknown} */ (JSON.parse(decodeURIComponent(q.slice(i + 1))));
        if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype') set[k] = v;
      } catch { /* ignore one malformed setting */ }
    }
    /** @type {Eye | undefined} */ let eye;
    const rawEye = of('eye=').at(-1);
    if (rawEye && m[1] !== 'in') {
      const [x, y, wide, ...more] = decodeURIComponent(rawEye).split(',').map(Number);
      if (!more.length && finite(x) && finite(y) && finite(wide) && wide > 0) eye = { x, y, wide };
    }
    return { id, open: m[1] === 'in', with: withList, ...(eye ? { eye } : {}), set };
  } catch { return null; }
}
export { read, write };
