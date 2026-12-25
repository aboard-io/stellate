// A JSON file as a tree of its keys and values, for the map (docs/ZUI.md, 16). It is made when someone goes in, not when the index is built. MIT
import { createRequire } from 'node:module';
const MOST = 60000, FAN = 40, short = (s, n = 48) => s.length > n ? s.slice(0, n - 1) + '\u2026' : s, esc = k => String(k).replace(/~/g, '~0').replace(/\//g, '~1');
const isBox = v => v !== null && typeof v === 'object', kindOf = v => Array.isArray(v) ? 'list' : isBox(v) ? 'object' : 'value';
/** what a thing in a list is called: by the words it has for itself, after its number */
const titleOf = v => { if (!isBox(v) || Array.isArray(v)) return ''; for (const k of ['name', 'title', 'label', 'id', 'key', 'type', 'kind']) if (typeof v[k] === 'string' && v[k]) return short(v[k], 40); return ''; };

// ---- HOW DATA IS READ. A single value is a line and not a box: a box is for what has something in it. What is said of it here is its form;
// ui/lib/atlas/reading.js sets that in the room there is
const R = createRequire(import.meta.url)('../../ui/lib/atlas/reading.js');
/** as wide as it is when nothing presses: for the outline, for search, and to weigh it */
const LONG = 72, CELL = 120, ROWS = 400;
const plain = v => typeof v === 'string' ? v || '\u201c\u201d' : String(v);
const classOfValue = v => typeof v === 'number' ? 'number' : typeof v === 'boolean' || v === null ? 'keyword' : '';
/** @typedef {{ lines: string[], spans: Array<[number, number, number, string]>, form: any }} Face */
/** @param {any} form @returns {Face} */
const faceOf = form => {
  // (nothing is cut here, and a list goes straight down: this is what search and the outline have)
  if (form.list && !form.right) return { lines: form.list.flatMap(q => R.wrap(q, LONG).map((t, i) => (i ? '  ' : '') + t)), spans: [], form };
  const l = R.lay(form, form.table ? 1e4 : LONG, 1e6);
  return { lines: l.lines, spans: l.spans, form };
};
/** what each is called, and what it is @param {Array<[string, any]>} run */
export const recordFace = run => faceOf({ record: run.map(([k, v]) => [short(String(k), 40), plain(v), classOfValue(v)]) });
/** one value after another @param {any[]} v */
export const listFace = v => faceOf({ list: v.map(plain), right: v.every(q => typeof q === 'number') });
/** Things that all have the same few single values are a table: a line each, with one heading. null: it is not one
 * @param {any[]} v @returns {Face | null} */
export function tableOf(v) {
  if (v.length < 2 || v.length > ROWS || !v.every(q => isBox(q) && !Array.isArray(q))) return null;
  const keys = [...new Set(v.flatMap(q => Object.keys(q)))];
  if (!keys.length || keys.length > 8 || v.some(q => Object.values(q).some(isBox))) return null;
  if (v.reduce((n, q) => n + Object.keys(q).length, 0) < 0.6 * keys.length * v.length) return null;
  const cell = q => q === undefined ? '' : short(plain(q).replace(/\s+/g, ' '), CELL);
  return faceOf({ table: { names: keys.map(k => short(k, 24)), right: keys.map(k => v.every(q => q[k] === undefined || typeof q[k] === 'number')), rows: v.map(q => keys.map(k => cell(q[k]))) } });
}

/** @param {string} text @returns {boolean} whether there is anything in it to go into */
export function hasParts(text) { const c = /\S/.exec(text)?.[0]; if (c !== '{' && c !== '[') return false; try { const v = JSON.parse(text); return Object.keys(v).length > 0; } catch { return false; } }

/** Fills `root` (the file's own node) with what is in the text. make: makes a node under another, from { id, name, kind, note, size, value } */
export function grow(text, root, rel, make) {
  let left = MOST;
  /** @typedef {[string, any]} Entry */
  /** one thing made, with the keys that lead to it, and what is read in it when that is not its JSON */
  const put = (node, o, way, face = null) => {
    --left;
    const n = make(node, o);
    n.way = way;
    if (face) n.face = face;
    return n;
  };
  /** A run of single values is one thing: a list of what each is called and what it is.
   * @param {any} node @param {string} at @param {Entry[]} run @param {string[]} way @param {boolean} all */
  const record = (node, at, run, way, all) => {
    const face = recordFace(run), first = run[0][0], last = run[run.length - 1][0];
    const names = run.map(e => e[0]).join(', ');
    const n = put(node, {
      id: `j:${rel}#${at}/${run.length > 1 ? '{' + esc(first) + '}' : esc(first)}`, kind: 'record',
      name: short(all ? 'Values' : names, 60), note: '', size: face.lines.length,
      value: run.length > 1 ? Object.fromEntries(run) : run[0][1],
    }, [...way, first], face);
    n.wayTo = [...way, last];
    for (const [k] of run) n.holds = [...n.holds || [], `j:${rel}#${at}/${esc(k)}`];
  };
  /** @param {any} node @param {string} at @param {Entry[]} entries @param {boolean} list @param {string[]} way */
  const fill = (node, at, entries, list, way = []) => {
    if (entries.length > FAN * 1.5 && !(list && tableOf(entries.map(e => e[1])))) return ranges(node, at, entries, list, way);
    for (let i = 0; i < entries.length; ++i) {
      if (left <= 0) return;
      const [k, v] = entries[i];
      if (!isBox(v)) {
        let j = i;
        while (j + 1 < entries.length && !isBox(entries[j + 1][1])) ++j;
        record(node, at, entries.slice(i, j + 1), way, i === 0 && j === entries.length - 1);
        i = j;
      } else thing(node, at, k, v, list, [...way, k]);
    }
  };
  /** A long list goes in by ranges, each of them named by its ends */
  const ranges = (node, at, entries, list, way) => {
    let per = FAN;
    while (Math.ceil(entries.length / per) > FAN) per *= FAN;
    for (let i = 0; i < entries.length; i += per) {
      const l = entries.slice(i, i + per), a = l[0], b = l[l.length - 1];
      const end = (/** @type {Entry} */ e) => short(list && titleOf(e[1]) || String(e[0]), 24);
      const n = put(node, {
        id: `j:${rel}#${at}/[${i}]`, name: end(a) + ' \u2013 ' + end(b), kind: 'range', size: 0,
        note: list ? `${a[0]} to ${b[0]}` : l.length + ' keys', value: list ? l.map(e => e[1]) : Object.fromEntries(l),
      }, [...way, String(a[0])]);
      n.wayTo = [...way, String(b[0])];
      fill(n, at + `/[${i}]`, l, list, way);
    }
  };
  /** an object or a list, by what it has in it */
  const thing = (node, at, k, v, inList, way) => {
    const many = Array.isArray(v), own = Object.entries(v), kind = many ? 'list' : 'object', title = inList ? titleOf(v) : '';
    // (a thing in a list goes by its own name. Its number is beside it: it says only where in the list it is)
    const name = !inList ? short(String(k), 60) : title || (many ? 'List ' + k : short(own.slice(0, 3).map(e => e[0]).join(', '), 40) || 'Nothing');
    const place = inList ? 'no. ' + k : '', count = (/** @type {string} */ what) => [place, what].filter(Boolean).join(', ');
    const id = `j:${rel}#${at}/${esc(k)}`, base = { id, name, kind, value: v };
    if (!own.length) return void put(node, { ...base, note: count('empty'), size: 1 }, way, listFace([many ? 'an empty list' : 'nothing in it']));
    const table = many && tableOf(v);
    if (table) return void put(node, { ...base, kind: 'table', note: count(own.length + ' rows'), size: table.lines.length }, way, table);
    if (own.every(e => !isBox(e[1]))) {
      const face = many ? listFace(v) : recordFace(own);
      return void put(node, { ...base, note: many ? count(own.length + ' items') : place, size: face.lines.length }, way, face);
    }
    fill(put(node, { ...base, note: many ? count(own.length + ' items') : place, size: 0 }, way), at + '/' + esc(k), own, many, way);
  };
  const v = JSON.parse(text); fill(root, '', Object.entries(v), Array.isArray(v));
}

/** The lines a value is on in the text of its file, by the keys that lead to it: [first, one after the last], or null. The text has been parsed before, so it is JSON @param {string} text @param {string[]} way @returns {[number, number] | null} */
export function locate(text, way) {
  let i = 0; const ws = () => { while (i < text.length && ' \n\r\t'.includes(text[i])) ++i; }, str = () => { const a = i++; while (i < text.length && text[i] !== '"') i += text[i] === '\\' ? 2 : 1; return text.slice(a, ++i); };
  const skip = () => { ws(); if (text[i] === '"') { str(); return; } let d = 0; for (; i < text.length; ) { const c = text[i]; if (c === '"') { str(); continue; } if (c === '{' || c === '[') ++d; else if (c === '}' || c === ']') { if (!d) return; ++i; if (!--d) return; continue; } else if (!d && (c === ',' || ' \n\r\t'.includes(c))) return; ++i; } };
  let from = 0; for (const key of way) {
    ws(); const list = text[i] === '['; if (!list && text[i] !== '{') return null; ++i; let n = 0, hit = -1;
    for (;;) { ws(); if (i >= text.length || text[i] === '}' || text[i] === ']') break; const at = i; let k = String(n++); if (!list) { k = JSON.parse(str()); ws(); ++i; ws(); } if (k === key) { hit = at; from = at; const v = i; if (list) { i = v; break; } /* (of a key written twice the last is the one that counts) */ skip(); const end = i; let again = -1; const back = i; for (;;) { ws(); if (text[i] !== ',') break; ++i; ws(); const a2 = i, k2 = JSON.parse(str()); ws(); ++i; ws(); if (k2 === key) { again = i; from = a2; } skip(); } i = again >= 0 ? again : v; void end; void back; break; } skip(); ws(); if (text[i] === ',') ++i; }
    if (hit < 0) return null;
  }
  skip(); const line = (/** @type {number} */ at) => { let n = 0; for (let k = text.indexOf('\n'); k >= 0 && k < at; k = text.indexOf('\n', k + 1)) ++n; return n; }; return [line(from), line(Math.max(from, i - 1)) + 1];
}
