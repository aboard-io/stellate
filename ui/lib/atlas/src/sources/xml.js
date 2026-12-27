// @ts-check
// ANY XML AS A MAP: a bill, a law, a paper, a book. The browser reads it. What has a number or a heading of its own is a thing,
// what only wraps others is not one, and words that stand between things are things too, so that nothing in the document is ever
// left out. A reference inside it (`idref`, or `href="#…"`) leads there (flow.js). MIT
import { fromTree } from './rows.js';

const NAME = 'num,enum,heading,header,head,title,label,caption', LINE = 120;
const words = (/** @type {Node | null} */ n) => (n?.textContent || '').replace(/\s+/g, ' ').trim();
const brief = (/** @type {string} */ s) => s.length > LINE ? s.slice(0, s.lastIndexOf(' ', LINE) + 1 || LINE).trim() + '…' : s;

/** @param {Element | Document | string} xml @param {{ name?: string }} [how] name: the elements that name what they are in, as a selector
 * @returns {import('../../../../../types/data.js').Source} */
function fromXML(xml, how = {}) {
  const doc = typeof xml === 'string' ? new DOMParser().parseFromString(xml, 'application/xml') : xml;
  const bad = doc.querySelector('parsererror');
  if (bad) throw Error('This is not XML: ' + words(bad));
  const top = /** @type {Element} */ ('documentElement' in doc ? doc.documentElement : doc), name = how.name || NAME;
  const names = (/** @type {any} */ n) => [...n.children || []].filter(c => c.matches(name)), rest = (/** @type {Node} */ n) => [...n.childNodes].filter(c => words(c) && [1, 3, 4].includes(c.nodeType) && !(/** @type {any} */ (c).matches?.(name) && !holds.has(/** @type {any} */ (c))));
  /** what is a thing, and what holds one: found once, from the names up @type {Set<Node>} */ const is = new Set(), /** @type {Set<Node>} */ holds = new Set();
  for (const n of top.querySelectorAll(name)) if (n.parentElement && !n.parentElement.closest(name)) is.add(n.parentElement);
  for (const n of is) for (let up = n.parentNode; up && !holds.has(up); up = up.parentNode) holds.add(up);
  /** @type {Map<string, any>} */ const by = new Map(), /** @type {Map<Node, string>} */ ids = new Map(), /** @type {Map<Node, number>} */ order = new Map();
  /** @param {Node} n @returns {Node[]} */
  const kids = n => holds.has(n) ? rest(n).flatMap(c => is.has(c) || !holds.has(c) ? [c] : kids(c)) : [];
  (function walk(/** @type {any} */ n, /** @type {string} */ id) {
    id = n.id && !by.has(n.id) ? n.id : id;
    by.set(id, n); ids.set(n, id);
    kids(n).forEach((c, i) => { order.set(c, i); walk(c, `${id}/${/** @type {any} */ (c).localName ?? 'text'}-${i + 1}`); });
  })(top, top.localName);
  const thingAt = (/** @type {Element | null | undefined} */ n) => { while (n && !ids.has(n)) n = n.parentElement; return n ? ids.get(n) : undefined; };
  /** what is meant by a reference: the id may stand on something inside a thing */
  const marked = new Map([...top.querySelectorAll('[id]')].map(n => [n.id, n]));
  const refs = new Map();
  for (const r of top.querySelectorAll('[idref],[href^="#"]')) {
    const from = thingAt(r), to = thingAt(marked.get(r.getAttribute('idref') ?? decodeURIComponent((r.getAttribute('href') || '').slice(1))));
    if (from && to && from !== to) refs.set(from, (refs.get(from) || new Set()).add(to));
  }
  const at = (/** @type {string} */ id) => by.get(id);
  return { ...fromTree(/** @type {any} */ (top), /** @type {Record<string, (n: any) => any>} */ ({
    id: n => /** @type {string} */ (ids.get(n)), children: kids, kind: n => n.localName ?? 'text', order: n => order.get(n) ?? 0, size: n => words(n).length,
    name: n => names(n).map(words).filter(Boolean).join(' ') || brief(words(n)) || 'Untitled',
    data: n => ({ to: [...refs.get(ids.get(n)) || []] }),
  })), async content(/** @type {string} */ id) {
    const l = at(id) ? rest(at(id)) : [], loose = l.some(c => c.nodeType !== 1), lines = loose ? [[...at(id).childNodes].filter(c => c.nodeType !== 1 || l.includes(c)).map(c => c.textContent).join('').replace(/\s+/g, ' ').trim()] : l.map(words);
    return { type: 'text', lines, from: 0, total: lines.length };
  } };
}
export { fromXML };
