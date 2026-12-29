// @ts-check
// DATA SET TO BE READ, in so many letters across and so many lines down (docs/ZUI-DESIGN.md, "The form of data").
// Letters keep the size at which they are read, and what they say is fitted to the box: it is wrapped, set beside itself in columns, or cut with
// a last line that says how much is left. It is never made smaller until nobody can read it. No page in it. MIT
/** single values, each with its name: [name, value, class]
 * @typedef {{ record: Array<[string, string, string]> }} RecordForm */
/** like things: what the columns are called, whether they are numbers, and the cells
 * @typedef {{ table: { names: string[], right: boolean[], rows: string[][] } }} TableForm */
/** values with no names. right: they are numbers
 * @typedef {{ list: string[], right?: boolean }} ListForm */
/** @typedef {RecordForm | TableForm | ListForm} Form */
/** spans: [line, from, to, class]. more: how many are not shown, of `of`. used: the longest line
 * @typedef {{ lines: string[], spans: Array<[number, number, number, string]>, more: number, of: number }} Laid */

/** what a loop inside a list reads of it, which is there @param {readonly string[]} l @param {number} i */
const cell = (l, i) => /** @type {string} */ (l[i]);
const GAP = 2, LEAST = 6, NAMES = 24, WORDS = 'comment';
/** where a text can be cut, at n or one before: never between the two halves of a letter @param {string} s @param {number} n */
const joint = (s, n) => n > 1 && /[\ud800-\udbff]/.test(s[n - 1] || '') ? n - 1 : n;
const cut = (/** @type {string} */ s, /** @type {number} */ n) =>
  s.length > n ? s.slice(0, joint(s, Math.max(0, n - 1))).trimEnd() + '\u2026' : s;

/** a text in lines of n letters at the most, broken between words, and in a word when it is longer than a line
 * @param {string} text @param {number} n @returns {string[]} */
function wrap(text, n) {
  /** @type {string[]} */ const out = [];
  for (const part of text.split('\n')) {
    let line = '';
    for (let word of part.split(/\s+/)) {
      while (word.length > n) {
        if (line) { out.push(line); line = ''; }
        const at = joint(word, n);
        out.push(word.slice(0, at));
        word = word.slice(at);
      }
      if (line && line.length + 1 + word.length > n) { out.push(line); line = word; }
      else line = line ? line + ' ' + word : word;
    }
    out.push(line);
  }
  return out;
}

/** Names at the left and values beside them, all from one edge. Where that leaves no room, a name is over its value
 * @param {RecordForm['record']} pairs @param {number} across @param {number} down @returns {Laid} */
function record(pairs, across, down) {
  const long = Math.min(NAMES, Math.max(...pairs.map(p => p[0].length))), over = across - long - GAP < 12;
  const at = over ? GAP : long + GAP, wide = Math.max(2, across - at);
  /** @type {Laid} */ const o = { lines: [], spans: [], more: 0, of: pairs.length };
  for (const [i, [name, value, cls]] of pairs.entries()) {
    const l = wrap(value, wide), need = l.length + (over ? 1 : 0), left = down - o.lines.length;
    // (the last line is kept for how many more there are. A long value may be cut, when three lines of it can be read)
    const room = i === pairs.length - 1 ? left : left - 1;
    let show = l;
    if (need > room) {
      const n = room - (over ? 1 : 0);
      if (n < Math.min(3, l.length)) { o.more = pairs.length - i; break; }
      show = l.slice(0, n);
      show[n - 1] = cut(show.at(-1) + '\u2026\u2026', wide).replace(/\u2026+$/, '\u2026');
    }
    const key = cut(name, over ? across : long);
    if (over) { o.spans.push([o.lines.length, 0, key.length, WORDS]); o.lines.push(key); }
    show.forEach((t, k) => {
      const n = o.lines.push((over || k ? '' : key).padEnd(at) + t) - 1;
      if (!over && !k) o.spans.push([n, 0, key.length, WORDS]);
      if (cls) o.spans.push([n, at, at + t.length, cls]);
    });
  }
  return last(o, across);
}

/** One heading, and a line for each. The widest columns give way first
 * @param {TableForm['table']} t @param {number} across @param {number} down @returns {Laid} */
function table(t, across, down) {
  const w = t.names.map((n, i) => Math.max(n.length, ...t.rows.map(r => cell(r, i).length)));
  const sum = () => w.reduce((a, b) => a + b, GAP * (w.length - 1));
  // (columns that do not fit even when they are narrow are left out from the right, and the heading says so)
  let most = w.length;
  while (most > 1 && most * (LEAST + GAP) - GAP > across - 2) --most;
  const left = w.length - most;
  w.length = most;
  const room = across - (left ? 2 : 0);
  while (sum() > room) {
    const i = w.indexOf(Math.max(...w)), second = Math.max(LEAST, ...w.filter((_, k) => k !== i));
    const was = /** @type {number} */ (w[i]), want = was - (sum() - room), to = Math.max(1, want, was > second ? second : was - 1);
    if (to >= was) break;
    w[i] = to;
  }
  const row = (/** @type {string[]} */ r) => w.map((n, i) => t.right[i] ? cut(cell(r, i), n).padStart(n) : cut(cell(r, i), n).padEnd(n)).join(' '.repeat(GAP)).trimEnd();
  const n = t.rows.length <= down - 1 ? t.rows.length : Math.max(0, down - 2), head = row(t.names) + (left ? ' \u2026' : '');
  /** @type {Laid} */ const o = { lines: [head, ...t.rows.slice(0, n).map(row)], spans: [[0, 0, head.length, WORDS]], more: t.rows.length - n, of: t.rows.length };
  return last(o, across);
}

/** One under another, and in as many columns as there is room for, down and then across. Numbers go across
 * @param {ListForm} f @param {number} across @param {number} down @returns {Laid} */
function list(f, across, down) {
  const l = f.list, w = Math.min(across, l.reduce((a, s) => Math.max(a, s.length), 1)), cols = Math.max(1, Math.floor((across + GAP) / (w + GAP)));
  /** @type {Laid} */ const o = { lines: [], spans: [], more: 0, of: l.length };
  if (cols === 1 && !f.right) { // (what is longer than a line goes on under itself)
    for (const [i, q] of l.entries()) {
      const part = wrap(q, Math.max(2, across - GAP)).map((t, k) => k ? '  ' + t : t);
      if (o.lines.length + part.length > (i === l.length - 1 ? down : down - 1)) { o.more = l.length - i; break; }
      o.lines.push(...part);
    }
    return last(o, across);
  }
  const use = Math.min(cols, f.right ? cols : Math.ceil(l.length / Math.min(down, Math.max(4, Math.ceil(l.length / cols)))));
  let rows = Math.ceil(l.length / use);
  if (rows > down) rows = Math.max(0, down - 1);
  const n = Math.min(l.length, rows * use);
  for (let r = 0; r < rows; ++r) {
    const line = /** @type {string[]} */ ([]);
    for (let c = 0; c < use; ++c) { const k = f.right ? r * use + c : c * rows + r; if (k < n) line.push(f.right ? cut(cell(l, k), w).padStart(w) : cut(cell(l, k), w).padEnd(w)); }
    o.lines.push(line.join(' '.repeat(GAP)).trimEnd());
  }
  o.more = l.length - n;
  return last(o, across);
}
/** @param {Laid} o @param {number} across @returns {Laid} */
function last(o, across) {
  if (!o.more) return o;
  const t = cut(o.more === o.of ? `${o.of} in it` : `${o.more} more`, across);
  o.spans.push([o.lines.length, 0, t.length, WORDS]);
  o.lines.push(t);
  return o;
}
/** @param {Form} form @param {number} across letters in a line @param {number} down lines @returns {Laid} */
function lay(form, across, down) {
  const a = Math.max(4, Math.floor(across)), d = Math.max(1, Math.floor(down));
  return 'record' in form ? record(form.record, a, d) : 'table' in form ? table(form.table, a, d) : list(form, a, d);
}
export { lay, wrap };
