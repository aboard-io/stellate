// @ts-check
// THE PEN (types/pen.d.ts): what a kind draws with. It writes down marks, in px at type 1 from the top left of its box, and any
// target draws them: WebGL, a canvas, SVG or letters in a terminal. Words are measured with what the target measures with. A
// drawing is made once for a size and kept. No page in it. MIT
import * as Sheet from '../../sheet.js';
import { cut, letters, lines } from './words.js';

/** @typedef {import('../../../../../types/pen.js').Pen} Pen */
/** @typedef {import('../../../../../types/pen.js').Level} Level */
/** @typedef {import('../../../../../types/pen.js').TextLook} TextLook */
/** @typedef {import('./ops.js').Mark} Mark */

/** how many marks a drawing may have, by how much room it has. Each letter is one @type {Record<Level, number>} */
const BUDGET = { name: 60, glance: 60, face: 400, page: 2000, open: 2000 };
const SIZES = /** @type {const} */ (['note', 'text', 'name', 'title', 'figure', 'display']);
const TYPE = { steps: [11, 12, 14, 17, 21, 26], line: 1.4, weight: { heading: 700, opens: 600, leaf: 500, note: 400 } };
/** where the line that letters stand on is, from their top, at size 1 */ const STAND = 0.92;

/** What a pen needs. sign: the path of a sign, in a square of 24. paint: the name of a color as the look knows it, for a name
 * inside a plug-in and for `kind`. base: the picture that this one is drawn over. budget: the most marks
 * @template T what is drawn
 * @typedef {{ measure: import('./ops.js').Measure, look?: import('./ops.js').DrawLook, sign?: (name: string) => string | undefined,
 *   paint?: (name: string, word?: boolean) => string, base?: ((pen: Pen, thing: T) => void) | null, budget?: number }} PenOptions */
/** What was drawn. count: how many marks. over: there were more than it may have, and those are left out. words: what is
 * written in it, for whoever cannot see it. faults: what it asked for that is not there
 * @typedef {{ marks: Mark[], w: number, h: number, count: number, over: boolean, words: string[], faults: string[] }} Drawing */

/** what each mark may be told @type {Readonly<Record<'rect' | 'line' | 'text', readonly string[]>>} */
const OPTIONS = { rect: ['fill', 'edge', 'width', 'corner'], line: ['ink', 'width'], text: ['size', 'weight', 'ink', 'align', 'most'] };

/** @template T @param {(pen: Pen, thing: T) => void} how @param {T} thing @param {number} w @param {number} h @param {PenOptions<T>} o
 * @returns {Drawing} */
function drawing(how, thing, w, h, o) {
  /** @type {Drawing} */ const out = { marks: [], w, h, count: 0, over: false, words: [], faults: [] };
  const type = { ...TYPE, ...o.look?.type, weight: { ...TYPE.weight, ...o.look?.type?.weight } };
  const most = o.budget ?? BUDGET.face, paint = o.paint || (name => name);
  let based = false;
  /** @param {number} n how many marks it is @param {Mark} m */
  const put = (n, m) => {
    if (out.over || out.count + n > most) { out.over = true; return; }
    out.count += n;
    out.marks.push(m);
  };
  /** a number that is none would go on into every sum @param {string} what @param {number[]} l */
  const sure = (what, ...l) => {
    if (!l.every(Number.isFinite)) throw TypeError(`pen.${what} was given ${l.join(', ')}, and not only numbers`);
  };
  /** an option that a mark does not know is a mistake, and not nothing @param {keyof typeof OPTIONS} what @param {object} q */
  const only = (what, q) => {
    for (const k in q) if (!OPTIONS[what].includes(k)) {
      throw TypeError(`"${k}" is not something ${what}() takes. It takes ${OPTIONS[what].join(', ')}`);
    }
  };
  const ALIGNS = ['start', 'center', 'centre', 'end'];
  const setAs = (/** @type {TextLook} */ q) => {
    only('text', q);
    if (q.align !== undefined && !ALIGNS.includes(q.align)) throw TypeError(`"${q.align}" is not an align. It takes ${ALIGNS.join(', ')}`);
    const size = type.steps[SIZES.indexOf(q.size || 'text')], weight = type.weight[q.weight || 'leaf'];
    if (!size || !weight) throw TypeError(`there is no text of size ${q.size} and weight ${q.weight}`);
    return { size, weight, wide: (/** @type {string} */ t) => o.measure(t, weight) * size };
  };
  /** @type {Pen} */
  const pen = {
    w, h,
    rect(x, y, rw, rh, q = {}) {
      const { width = 1, corner = 0, edge } = q, fill = q.fill || (edge ? '' : 'ink');
      only('rect', q);
      sure('rect', x, y, rw, rh, width, corner);
      if (rw <= 0 || rh <= 0) return;
      const box = { x, y, w: rw, h: rh, r: corner, a: 1 };
      if (fill) put(1, { op: 'rect', ...box, color: paint(fill) });
      if (edge && width > 0) put(1, { op: 'rect', ...box, line: width, color: paint(edge) });
    },
    line(points, q = {}) {
      const { width = 1, ink = 'ink' } = q;
      only('line', q);
      sure('line', width, ...points);
      if (points.length % 2) throw TypeError('pen.line was given an x with no y');
      if (points.length > 3) put(points.length / 2 - 1, { op: 'line', points: [...points], width, color: paint(ink), a: 1 });
    },
    text(words, x, y, q = {}) {
      const { size, weight, wide } = setAs(q), room = q.most ?? Infinity;
      sure('text', x, y);
      const text = cut(String(words).replace(/\s+/g, ' '), wide, room), long = wide(text);
      const end = q.most === undefined ? 0 : q.most, by = q.align === 'end' ? end - long : q.align === 'center' || q.align === 'centre' ? (end - long) / 2 : 0;
      if (text.trim()) {
        put(letters(text).length, { op: 'text', x: x + by, y: y + STAND * size, size, weight, color: paint(q.ink || 'ink', true), a: 1,
          text, most: Math.max(long, 0), role: 'line' });
        out.words.push(text);
      }
      return long;
    },
    wrap(words, x, y, room, rows, q = {}) {
      const { size, wide } = setAs(q), high = size * type.line, l = lines(String(words), wide, room, rows);
      sure('wrap', x, y, room, rows);
      l.forEach((t, i) => pen.text(t, x, y + i * high, { ...q, most: room }));
      return l.length * high;
    },
    sign(name, x, y, size, ink = 'ink') {
      sure('sign', x, y, size);
      const path = o.sign?.(name);
      if (path) put(1, { op: 'sign', path, x, y, size, color: paint(ink), a: 1, say: name });
      else out.faults.push('there is no sign ' + name);
    },
    image(src, x, y, iw, ih, say, until) {
      sure('image', x, y, iw, ih);
      if (src == null || src === '' || iw <= 0 || ih <= 0) return;
      if (typeof src !== 'string') throw TypeError('pen.image was given a src that is not text');
      put(1, { op: 'image', src, x, y, w: iw, h: ih, a: 1, say, ...until && until !== src ? { until } : {} });
      if (say) out.words.push(say);
    },
    sheet(sheet, x, y, sw, sh) {
      sure('sheet', x, y, sw, sh);
      const why = Sheet.wrong(sheet);
      if (why) { out.faults.push('a sheet cannot be set: ' + why); return; }
      const [note, text, name] = /** @type {readonly [number, number, number, ...number[]]} */ (type.steps);
      const laid = Sheet.lay(sheet, sw, sh, o.measure, [name, text, note]);
      for (const m of laid.marks) {
        const color = m.ink[0] === '#' ? m.ink : paint(m.ink, m.op !== 'rect');
        if (m.op === 'rect') put(1, { op: 'rect', x: x + m.x, y: y + m.y, w: m.w, h: m.h, r: 0, color, a: 1 });
        else {
          put(letters(m.text).length, { op: 'text', x: x + m.x, y: y + m.y, size: m.size, weight: m.weight, color, a: 1,
            text: m.text, most: m.w, role: 'line' });
          out.words.push(m.text);
        }
      }
    },
    measure: (words, q = {}) => setAs(q).wide(words),
    base() {
      if (based) throw Error('pen.base was called twice');
      based = true;
      o.base?.(pen, thing);
    },
  };
  how(Object.freeze(pen), thing);
  return out;
}

/** A drawing at its place, as one mark @param {Drawing} d
 * @param {{ x: number, y: number, unit?: number, a?: number, id?: string }} at @returns {Extract<Mark, { op: 'drawing' }>} */
const placed = (d, { x, y, unit = 1, a = 1, id }) => ({ op: 'drawing', marks: d.marks, x, y, w: d.w, h: d.h, unit, a, ...id === undefined ? {} : { id } });

/** Marks in the window's units, with nothing nested, for a target that knows no drawings
 * @param {readonly Mark[]} list @returns {Mark[]} */
function flat(list) {
  return list.flatMap(q => {
    if (q.op !== 'drawing') return [q];
    const k = q.unit, x = (/** @type {number} */ v) => q.x + v * k, y = (/** @type {number} */ v) => q.y + v * k;
    const inside = flat(q.marks).map(m => {
      if (m.op === 'unclip' || m.op === 'drawing') return m;
      if (m.op === 'clip') return { ...m, x: x(m.x), y: y(m.y), w: m.w * k, h: m.h * k };
      const a = m.a * q.a;
      if (m.op === 'line') return { ...m, a, width: m.width * k, points: m.points.map((v, i) => i % 2 ? y(v) : x(v)) };
      const at = { a, x: x(m.x), y: y(m.y) };
      if (m.op === 'text') return { ...m, ...at, size: m.size * k, most: m.most * k };
      if (m.op === 'sign') return { ...m, ...at, size: m.size * k };
      if (m.op === 'image') return { ...m, ...at, w: m.w * k, h: m.h * k };
      return { ...m, ...at, w: m.w * k, h: m.h * k, r: m.r * k, ...(m.line === undefined ? {} : { line: m.line * k }) };
    });
    return [/** @type {Mark} */ ({ op: 'clip', x: q.x, y: q.y, w: q.w * k, h: q.h * k }), ...inside, { op: 'unclip' }];
  });
}
export { drawing, placed, flat, BUDGET };
