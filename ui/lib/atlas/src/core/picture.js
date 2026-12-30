// @ts-check
// THE MARKS OF WHAT IS SEEN: the steps of walk.js as rectangles, words and pictures in the window's units, back to front,
// and the held headings, which are hit first. No page in it. MIT
import * as A from '../../math.js';
import { clip, cut, howMuch, moreText, padOf, stepBelow, suffix, wrap } from './label.js';
import { PARTS } from './look.js';
import { pageOf } from './page.js';

/** @typedef {import('../../index.js').Op} Op */
/** @typedef {import('./gather.js').Label} Label */
/** @typedef {import('./walk.js').Seen} Seen */
/** @typedef {import('./heads.js').HeadAt} HeadAt */
/** @typedef {import('../../index.js').Rect} Rect */
/** @typedef {import('../../scene.js').Bar} Bar */
/** @typedef {import('./page.js').Setting & { top: number,
 *   icon: ((like: string) => string) | undefined }} Setting */
/** The words that are written on one box: where, in what ink, and whose
 * @typedef {{ d: Rect, top: number, color: string, note: string, sign: string, a: number, id: string }} On */

/** @param {import('./walk.js').Step[]} steps @param {Setting} o
 * @returns {{ list: Op[], bars: Bar[], names: number }} names: from here on it is the held names of rows and
 *   columns, which lie over all the rest */
function picture(steps, o) {
  /** @type {Op[]} */ const list = [];
  /** @type {Op[]} */ const last = [];
  /** @type {Bar[]} */ const bars = [];
  /** a row that is chosen, whose name is drawn over it @type {Seen | null} */ let framed = null;
  for (const { do: what, n } of steps) {
    if (what === 'box') {
      box(n, o, list);
      if (n.chosen && n.named) framed = n;
    }
    else if (what === 'head') {
      if (!n.laid && !n.held.gone && n.inside > 0.01 && !n.face?.bare) page(n, o, list);
      // (a row has its frame over what is in it, which comes to its edges)
      if (n.chosen && n.row && !n.named && !n.heads.length) list.push(chosen(n.d, n.id, n.look, o));
      if (n.heads.length) {
        heads(n, o, last, bars);
        if (framed) {
          // (its name may be held a little left of it)
          const { d, id, look } = framed, x = Math.min(d.x, ...n.heads.filter(q => q.id === id).map(q => q.x));
          last.push(chosen({ ...d, x, w: d.x + d.w - x }, id, look, o));
          framed = null;
        }
      }
      heading(n, o, list, bars);
    } else {
      list.push({ op: 'rect', ...n.d, r: round(n.d, n.look.corner, o.type.unit), color: n.look.now, a: n.a, id: n.id });
      if (n.chosen) list.push(chosen(n.d, n.id, n.look, o));
      list.push(...named(n.label, { ...n, color: n.look.ink, note: n.look.note, sign: n.look.sign }, o));
    }
  }
  const names = list.length;
  return { list: list.concat(last), bars, names };
}
/** The corner of a box: never more than a tenth of it @param {Rect} d @param {number} corner @param {number} U */
const round = (d, corner, U) => Math.min(corner * U, 0.1 * Math.min(d.w, d.h));
/** The frame round what is chosen, just outside its box @param {Rect} d @param {string} id @param {Seen['look']} look @param {Setting} o
 * @returns {Op} */
function chosen(d, id, look, { type: { unit: U } }) {
  return { op: 'rect', x: d.x - U, y: d.y - U, w: d.w + 2 * U, h: d.h + 2 * U, r: round(d, look.corner, U) + U,
    line: look.frameWidth * U, color: look.frame, a: 1, id: id + ' chosen' };
}
/** where the picture of a media file is @param {Seen} n @param {Setting} o @returns {string} */
const pictureOf = ({ c, i, id, depth }, { space }) =>
  /** @type {number} */ (c.more[i]) & 8 && depth > 0 && space.source.picture ? space.source.picture(id, c.rev) : '';

/** A box with its edge, and what is on it when it is closed @param {Seen} n @param {Setting} o @param {Op[]} list */
function box(n, o, list) {
  const { type, space } = o, U = type.unit, { d, id, open, a, look, label } = n;
  const r = round(d, open > 0 ? look.cornerOpen : look.corner, U);
  list.push({ op: 'rect', ...d, r, color: look.now, a, id });
  // (what is open has its edge, whether its heading is held or not: its ground is nearly that of what it is in, and without
  // a line one could not see where it ends)
  if (n.depth > 0 && open > 0 && look.rimWidth && n.kind !== 'record') list.push({ op: 'rect', ...d, r,
    line: look.rimWidth * U, color: look.rim, a: a * A.smooth(open), id: id + ' edge' });
  if (n.depth > 0 && open < 1 && look.edgeWidth) list.push({ op: 'rect', ...d, r, line: look.edgeWidth * U,
    color: look.edge, a: a * (1 - A.smooth(open)), id: id + ' edge' });
  // (all but 1 of it lies on the box and not in it: there it would touch the heading)
  if (n.depth > 0 && look.lineWidth) list.push({ op: 'rect', x: d.x, y: d.y - (look.lineWidth - 1) * U,
    w: d.w, h: look.lineWidth * U, r: 0, color: look.line, a, id: id + ' line' });
  const frame = () => n.chosen && !n.named && !(n.heads.length && open > 0) && !(n.row && open > 0) && list.push(chosen(d, id, look, o));
  if (!n.face?.bare) frame();
  if (label === false) return;

  // a media file shows what it is on its face, under its name, and that same picture grows with it as it opens
  const src = pictureOf(n, o);
  if (src && n.inside < a) {
    const p = Math.max(2 * U, Math.min(padOf(d.w, U), 8 * U)), w = d.w - 2 * p;
    const roof = label ? label.lines.length * label.size * 1.2 + (label.sub ? 15 * U : 0) + p * 2 : p;
    const h = d.h - roof - p;
    if (w >= 28 * U && h >= 14 * U) list.push({ op: 'image', x: d.x + p, y: d.y + roof, w, h,
      a: a * (1 - A.underOf(open)), src, id: id + ' picture' });
  }
  const color = look.ink;
  /** its picture has nothing in it at this size */ let blank = !n.face;
  if (n.face?.bare) {
    const more = n.face.closed ? a * (1 - A.underOf(open)) : a;
    if (more > 0.01) list.push(...n.face({ ...d, unit: U, ink: color, measure: type.wide, a: more, on: look.fill }));
    // (its picture comes to its edges, so its frame is over that)
    frame();
  } else if (n.face && !(n.face.closed && open > 0.5)) {
    const p = padOf(d.w, U), roof = d.y + n.head.bar * A.smooth(open);
    const under = label ? firstLine(label, d, n.top, U) + (label.lines.length - .7) * label.size * 1.2 : d.y;
    const y = Math.max(under, roof) + 3 * U;
    const drawn = n.face({ x: d.x + p, y, w: d.w - 2 * p, h: d.y + d.h - p - y, unit: U, ink: color, measure: type.wide,
      a: n.face.closed ? a * (1 - A.underOf(open)) : a, on: open > 0.5 ? look.paper : look.fill,
      wrap: (/** @type {string} */ text, /** @type {number} */ w, /** @type {number} */ h) =>
        wrap(type, text, 11 * U, w, Math.min(2, Math.floor(h / (13.2 * U))), 500) });
    list.push(...drawn);
    blank = drawn.length > 0 && drawn.every(q => q.op === 'drawing' && q.marks.length === 0);
  }
  if (open > 0 || !n.depth || !label) return;
  if (!label.lines.length) { if (blank && !src && type.whole) alone(n, o, list); return; }
  const on = { d, top: n.top, color, note: look.note, sign: look.sign, a, id };
  list.push(...named(label, on, o));
  if (n.face || src || n.kind === 'record' || label.per || label.sub) return;
  const { c, i } = n, inside = space.source.inside, clipped = d.y < n.top || d.x < 0 || d.x + d.w > o.win.w;
  if (clipped && !inside) return;
  const put = noteOn(on, U), at = restOf(label, on, o);
  const note = /** @type {string} */ (c.notes[i]), many = PARTS[n.kind] ? '' : howMuch(/** @type {number} */ ((c.much ?? c.size)[i]), note);
  if (many && !clipped) {
    const w = type.wide(many, 400) * (11 * U);
    if (at.pad + at.first + 10 * U + w + at.pad <= d.w) list.push(put(many, d.x + d.w - at.pad - w, at.line, w + 1));
  }
  if (at.rows < 1 || at.w < 32 * U) return;
  const names = inside?.call(space.source, id);
  if (names?.length) list.push(...insideOf(names, at, put, o));
  else if (!clipped && at.w >= 60 * U) {
    const said = (note === 'KB' ? '' : note) || n.names.filter(Boolean).join(', ');
    if (said && said !== label.lines.join(' ')) list.push(...saying(said, { ...at, x: d.x + at.pad }, put, o));
  }
}

/** A closed box with no name and no picture in it has the sign of its kind, in the middle @param {Seen} n @param {Setting} o
 * @param {Op[]} list */
function alone({ d, look, a, id, top, sign, kind }, o, list) {
  const U = o.type.unit, size = Math.min(16 * U, 0.7 * d.w, 0.7 * d.h);
  if (size < 8 * U || d.y < top) return;
  list.push(...signAt(sign || kind, d.x + (d.w - 1.1 * size) / 2, d.y + d.h / 2 + 0.36 * size, size, { color: look.ink, sign: look.sign, a, id }, o));
}
/** The first line of a name in its box: at the top left, or in the middle of a low one; it keeps to what is in sight of the
 * box @param {Label} l @param {Rect} d @param {number} top @param {number} U */
function firstLine(l, d, top, U) {
  const high = l.lines.length * l.size * 1.2 + (l.sub ? 11 * 1.35 * U : 0);
  const p = Math.min(padOf(d.w, U), Math.max(1 * U, (d.h - high) / 2));
  return Math.min(Math.max(d.y, top) + p, d.y + d.h - p - high) + l.size * 0.92;
}
/** A name on its box @param {Label} l @param {On} on @param {Setting} o @returns {Op[]} */
function named(l, on, o) {
  if (l.per) return listed(l, on, o);
  const { type } = o, U = type.unit, { d, top, color, note, sign, a, id } = on, pad = padOf(d.w, U);
  const beside = l.sign ? 1.45 * l.size : 0;
  const wide = beside + Math.max(l.sub ? type.wide(l.sub, 400) * 11 * U : 0,
    ...l.lines.map(t => type.wide(t, l.weight) * l.size));
  const x = beside + Math.min(Math.max(d.x, 0) + pad, Math.max(d.x + pad, d.x + d.w - pad - wide));
  const y = firstLine(l, d, top, U);
  // (no half a line under a heading that is held)
  if (top > o.top + 0.5 && y - l.size * 0.92 < top - 0.5) {
    const one = l.lines.length > 1 || l.sub ? cut(type, l.lines.join(''), l.size, d.w - 2 * pad, l.weight) : '';
    return one.length > 2 ? named({ lines: [one], size: l.size, weight: l.weight }, on, o) : [];
  }
  /** @type {Op[]} */ const out = beside ? signAt(l.sign || '', x - beside, y, l.size, { color, sign, a, id }, o) : [];
  l.lines.forEach((text, k) => out.push({ op: 'text', x, y: y + k * l.size * 1.2, size: l.size, weight: l.weight, color, a,
    text, most: d.w, id, role: 'face' }));
  if (l.sub) out.push({ op: 'text', x, y: y + l.lines.length * l.size * 1.2 + 1 * U, size: 11 * U, weight: 400, color: note,
    a, text: l.sub, most: d.w, id, role: 'note' });
  return out;
}
/** A short list stays in sight as long as its box has room for it @param {Label} l @param {On} on @param {Setting} o
 * @returns {Op[]} */
function listed(l, { d, top, color, a, id }, { type, win }) {
  const per = l.per || 1, lh = l.lh || 0, wide = l.wide || 0, pad = padOf(d.w, type.unit);
  const long = Math.min(per, l.lines.length) * lh;
  const y0 = Math.max(d.y + pad, Math.min(Math.max(d.y, top) + pad, d.y + d.h - pad - long)) + 0.92 * l.size;
  return l.lines.flatMap((text, k) => {
    const y = y0 + (k % per) * lh;
    return y - l.size > top - 0.5 && y < win.h + l.size ? [/** @type {Op} */ ({ op: 'text',
      x: d.x + pad + Math.floor(k / per) * wide, y, size: l.size, weight: l.weight, color, a, text, most: wide, id,
      role: 'face' })] : [];
  });
}
/** A kind's sign, on the same line as its name: 1.1 of the letters' size @param {string} sign @param {number} x
 * @param {number} y @param {number} size @param {{ color: string, sign: string, a: number, id: string }} n @param {Setting} o
 * @returns {Op[]} */
function signAt(sign, x, y, size, { color, sign: ink, a, id }, { icon }) {
  if (sign.startsWith('part:')) {
    const [text = ''] = PARTS[sign.slice(5)] ?? [];
    return [{ op: 'text', x, y, size: size * (text.length > 1 ? 0.8 : 1), weight: 700, color: ink, a, text,
      most: size * 1.4, id, role: 'sign' }];
  }
  const path = icon?.(sign);
  return path ? [{ op: 'sign', path, x, y: y - size * 0.91, size: size * 1.1, color, a, say: sign, id: id + ' sign' }] : [];
}

// ---- A closed box with room to spare says more than its name: how much it is, where the heading will say it, and below
// what it is or what is in it
/** the room under a name. line: where the name's first line is, and `first` how wide. x, y, w: where the first line under it
 * goes. rows: how many @typedef {{ line: number, first: number, pad: number, x: number, y: number, w: number,
 *   rows: number, lh: number }} Rest */
/** @param {Label} l @param {On} on @param {Setting} o @returns {Rest} */
function restOf(l, { d, top }, { type, win }) {
  const U = type.unit, pad = padOf(d.w, U), lh = 1.35 * (11 * U), line = firstLine(l, d, top, U);
  const y = line + (l.lines.length - 1) * l.size * 1.2 + .3 * l.size + lh, x = Math.max(0, d.x) + pad;
  // (under the last line there is as much as over the first)
  const foot = d.y + d.h - pad - 0.28 * 11 * U;
  return { line, first: (l.sign ? 1.45 * l.size : 0) + type.wide(l.lines[0] ?? '', l.weight) * l.size, pad, x, y,
    w: Math.min(d.x + d.w, win.w) - pad - x, rows: Math.floor((foot - y) / lh + 1e-6) + 1, lh };
}
/** @typedef {(text: string, x: number, y: number, most: number) => Op} Put */
/** @param {On} on @param {number} U @returns {Put} */
const noteOn = ({ note, a, id }, U) => (text, x, y, most) =>
  ({ op: 'text', x, y, size: 11 * U, weight: 400, color: note, a, text, most, id, role: 'note' });
/** the names that the source says are in it @param {string[]} names @param {Rest} at @param {Put} put
 * @param {Setting} o @returns {Op[]} */
function insideOf(names, at, put, { type, space }) {
  const size = 11 * type.unit, { x, y, w } = at, rows = Math.min(6, at.rows), all = names.length;
  if (rows === 1 && all > 1) {
    const more = moreText(space.source, all - 1), wide = type.wide(more, 400) * size;
    const [first = ''] = names;
    if (type.wide(first, 400) * size + wide + at.pad <= w)
      return [put(first, x, y, w - wide - at.pad), put(more, x + w - wide, y, wide + 1)];
  }
  /** @type {Op[]} */ const out = [];
  let k = 0;
  while (k < all && out.length < rows) {
    const spare = rows - out.length;
    if (out.length && spare === 1 && all - k > 1) break;
    const lines = wrap(type, /** @type {string} */ (names[k]), size, w, spare > 2 || k === all - 1 ? Math.min(2, spare) : 1, 400);
    if (!lines.length) break;
    for (const line of lines) out.push(put(line, x, y + out.length * at.lh, w));
    ++k;
  }
  if (k < all && out.length < rows) {
    const line = cut(type, moreText(space.source, all - k), size, w, 400);
    if (line) out.push(put(line, x, y + out.length * at.lh, w));
  }
  return out;
}
/** As many whole words as go in the line, and the last line says that there is more @param {string} said @param {Rest} at
 * @param {Put} put @param {Setting} o @returns {Op[]} */
function saying(said, at, put, { type }) {
  const size = 11 * type.unit, rows = Math.min(3, at.rows), over = (/** @type {string} */ t) =>
    type.wide(t, 400) * size > at.w;
  /** @type {Op[]} */ const out = [];
  let left = said;
  while (out.length < rows && left) {
    let line = left;
    if (out.length < rows - 1 && over(line)) {
      const words = left.split(' ');
      line = words.shift() || '';
      while (words.length && !over(line + ' ' + words[0])) line += ' ' + words.shift();
    }
    const text = clip(type, line, size, at.w, 400);
    if (text.length < 3) break;
    out.push(put(text, at.x, at.y + out.length * at.lh, at.w));
    left = text === line ? left.slice(line.length).trim() : '';
  }
  return out;
}

// ---- An open thing
/** the names of its rows and columns, over what is in it @param {Seen} n @param {Setting} o @param {Op[]} list
 * @param {Bar[]} bars */
function heads(n, o, list, bars) {
  const { type } = o, U = type.unit, { look, id } = n, a = n.inside;
  if (a < 0.01) return;
  const roomOf = (/** @type {HeadAt} */ q) => q.w - 2 * Math.min(6 * U, q.w * 0.06) - (q.color && q.w > 40 * U ? 11 * U : 0);
  // (the names of the columns are of one size: the largest that all of them go in with, down to the least)
  const tops = n.heads.filter(q => q.side === 'top' && !q.color);
  const even = Math.max(11 * U, Math.min(15 * U, ...tops.map(q => q.h * 0.62), ...tops.map(q => roomOf(q) / type.wide(q.name, 700))));
  /** the rows of one kind too: a name goes in on one line, or on two where its row is high enough */
  const rows = (/** @type {boolean} */ colored) => {
    const l = n.heads.filter(q => q.side === 'left' && !!q.color === colored);
    let z = Math.max(11 * U, Math.min((colored ? 16 : 13) * U, ...l.map(q => q.h * 0.55)));
    const goes = (/** @type {HeadAt} */ q) => {
      const room = roomOf(q), wide = (/** @type {string} */ t) => type.wide(t, 700) * z;
      return wide(q.name) <= room || q.h > 2.6 * z && wide(q.name) < 1.7 * room && q.name.split(' ').every(w => wide(w) <= room);
    };
    while (z > 11 * U && !l.every(goes)) z = Math.max(11 * U, z - U);
    return z;
  };
  const sizes = { top: even, colored: rows(true), plain: rows(false) };
  for (const q of n.heads) {
    const own = q.id || id, key = `${id} head ${q.side} ${q.name}`;
    // (what is held covers what goes by under it)
    if (q.stuck || q.side === 'left') list.push({ op: 'rect', x: q.x, y: q.y, w: q.w, h: q.h, r: Math.min(6 * U, q.h / 4),
      color: look.paper, a, id: key });
    if (q.on) list.push({ op: 'rect', x: q.x, y: q.y, w: q.w, h: q.h, r: Math.min(6 * U, q.h / 4), color: q.color || look.bar, a: a * 0.16, id: key + ' on' });
    bars.push({ id: own, x: q.x, y: q.y, w: q.w, h: q.h, column: q.column, opens: q.opens });
    // (the name is in the middle of what is in sight of a row)
    const y0 = Math.max(q.y, 0), y1 = Math.min(q.y + q.h, o.win.h), high = y1 - y0;
    if (high < 2 * U) continue;
    const mark = q.color && q.w > 40 * U ? 11 * U : 0, pad = Math.min(6 * U, q.w * 0.06), room = roomOf(q);
    if (mark) list.push({ op: 'rect', x: q.x + pad, y: y0 + Math.min(4 * U, high * .15), w: 4 * U,
      h: high - 2 * Math.min(4 * U, high * .15), r: 2 * U, color: q.color, a, id: key + ' color' });
    const size = sizes[q.side === 'top' ? 'top' : q.color ? 'colored' : 'plain'];
    let lines = [q.name];
    const wide = (/** @type {number} */ z) => type.wide(q.name, 700) * z;
    if (wide(size) > room && q.h > 2.45 * size) lines = wrap(type, q.name, size, room, 2, 700);
    // (a row without a name would be worse than one whose name is cut)
    if (!lines.length || lines.length === 1 && wide(size) > room) lines = [clip(type, q.name, size, room, 700)];
    if (!lines.length || !lines[0]) continue;
    // (a row that is leaving takes its name with it over the edge, at its size)
    const need = lines.length * 1.2 * size, middle = high >= need ? y0 + high / 2 : q.y < y0 ? y1 - need / 2 : y0 + need / 2;
    const y = middle - (lines.length - 1) * 0.6 * size + 0.35 * size;
    const from = (/** @type {string} */ t) => q.end ? q.x + q.w - pad - type.wide(t, 700) * size : q.x + pad + mark;
    lines.forEach((text, i) => list.push({ op: 'text', x: from(text), y: y + i * 1.2 * size, size, weight: 700,
      color: look.pageInk, a, text, most: room + 1, id: own, role: 'heading' }));
  }
  if (!n.chosen) return;
  const x = Math.min(n.d.x, ...n.heads.filter(q => q.side === 'left').map(q => q.x));
  list.push(chosen({ ...n.d, x, w: n.d.x + n.d.w - x }, id, look, o));
}
/** what it is or says, when there are no things in it to show @param {Seen} n @param {Setting} o @param {Op[]} list */
function page(n, o, list) {
  const { d, head: { bar }, inside: a, id, name, held } = n, U = o.type.unit, src = pictureOf(n, o);
  if (src) list.push({ op: 'image', x: d.x + 8 * U, y: d.y + bar + 4 * U, w: d.w - 16 * U, h: d.h - bar - 12 * U, a, src,
    id: id + ' picture' });
  else if (n.text && !n.face) list.push(...pageOf(o, n.kind === 'record' ? { id, name, s: d, top: n.top, bar: 0, a, look: n.look }
    : { id, name, s: d, top: held.y + held.h, bar, a, look: n.look }));
}
/** Its heading: from where its name was when it was closed to its row, which is held at the edge as long as there is
 * something of it to see @param {Seen} n @param {Setting} o @param {Op[]} list @param {Bar[]} bars */
function heading(n, o, list, bars) {
  const { d, held, id, name, open, a, look } = n, { type, win } = o, U = type.unit, { y, h, end, stuck } = held;
  if (!held.show || held.folds > 0.5) return;
  const l = n.label || null, way = A.smooth(2 * open), from = l ? l.size : held.size;
  const said = stuck && n.over ? n.over + n.title : n.title, path = n.chain || said !== name;
  const weight = open < 0.5 && l ? l.weight : 700, low = Math.min(win.h, d.y + d.h, stuck ? y + h : Infinity);
  let z = Math.min(from + (held.size - from) * way, (low - y) / 1.25);
  if (z < 11 * U) return;

  // Spend space on the final name before a sign or an ancestor.
  const last = type.wide(name, weight);
  if (path && last * z > end - held.x) z = 11 * U;
  const need = path ? Math.max(18 * U, last * z) : 18 * U;
  const sign = end - held.x >= need + 1.45 * z ? n.sign : '';
  const x = held.x + (sign ? 1.45 * z : 0), room = end - x;
  const two = type.wide(said, weight) * z > room && Math.min(h, low - y) >= 26.4 * U;
  if (two) z = Math.min(z, h / 2.4, (low - y) / 2.4);
  const y1 = y + h / 2 + z * 0.35, y0 = l ? firstLine(l, d, n.top, U) : d.y;
  const baseline = A.clamp(y0 + (y1 - y0) * way, y + 0.92 * z, low - 0.28 * z);
  const lines = two && (!path || last * z > room) ? wrap(type, name, z, room, 2, weight) : [];
  if (!lines.length)
    lines.push(path ? suffix(type, said, z, room, weight, name) : cut(type, said, z, room, weight));
  // (what is open has its name, a small one or a cut one before none)
  if (!lines[0] && type.whole) {
    z = Math.min(z, Math.max(11 * U, room / last));
    lines[0] = clip(type, name, z, room, weight);
  }
  if (!lines[0]) return;
  if (stuck) {
    bars.push({ id, x: d.x, y, w: d.w, h });
    list.push(...row(n, o));
  }
  const color = look.pageInk;
  if (sign) list.push(...signAt(sign, held.x, baseline, z, { color, sign: look.pageSign, a, id }, o));
  lines.forEach((text, i) => list.push({ op: 'text', x, y: lines.length === 1 ? baseline : y + (.92 + 1.2 * i) * z,
    size: z, weight, color, a, text, most: room, id, role: 'heading' }));
  if (n.inside > 0.01 && lines[0] === said)
    list.push(...beside(n, { x: x + type.wide(said, weight) * z + 10 * U, end, y: baseline, size: z, color: look.pageNote }, o));
}
/** The row of a heading that is held, over what lies under it. Its frame begins there, or the box would be open at the top
 * @param {Seen} n @param {Setting} o @returns {Op[]} */
function row({ id, d, held: { y, h, big }, look, a, chosen }, { type: { unit: U } }) {
  /** @type {Op[]} */
  const out = [{ op: 'rect', x: d.x, y, w: d.w, h, r: 0, color: look.paper, a, id: id + ' head' }];
  if (big > 1) out.push({ op: 'rect', x: d.x, y: y + h - 1, w: d.w, h: 1, r: 0, color: look.bar, a,
    id: id + ' head line' });
  const left = d.y + d.h - y, thick = (chosen ? look.frameWidth : look.rimWidth) * U, more = chosen ? thick : 0;
  if (left > h && thick) out.push({ op: 'rect', x: d.x - more, y, w: d.w + (chosen ? 2 * thick : 0), h: left + more,
    r: round(d, look.cornerOpen, U) + more, line: thick, color: chosen ? look.frame : look.rim, a, id: id + ' held line' });
  return out;
}
/** What is said beside a heading: how much is in it at the right, and between them what it is
 * @param {Seen} n @param {{ x: number, end: number, y: number, size: number, color: string }} at @param {Setting} o
 * @returns {Op[]} */
function beside(n, at, o) {
  const { type, space, win } = o, { c, i, d, id, head, held } = n, U = type.unit, a = n.inside, note = /** @type {string} */ (c.notes[i]);
  const size = Math.min(at.size, Math.max(11 * U, Math.min(stepBelow(head.step) * U, held.size * 0.92)));
  const many = PARTS[n.kind] ? '' : howMuch(/** @type {number} */ ((c.much ?? c.size)[i]), note), wide = many ? type.wide(many, 500) * size : 0;
  /** @type {Op[]} */ const out = [];
  let end = at.end;
  if (many && end - wide > at.x && d.x + d.w <= win.w) {
    out.push({ op: 'text', x: end - wide, y: at.y, size, weight: 500, color: at.color, a, text: many, most: wide, id,
      role: 'note' });
    end = end - wide - 12 * U;
  }
  // (what the sheet of a file says first is not said twice)
  if (n.text && !n.face && !pictureOf(n, o) && !n.has && note
    && space.text(id, 0).sheet?.about === note) return out;
  const lost = n.lost ? space.source.more?.(n.lost) ?? n.lost + ' too small to show' : '';
  const said = [lost, note === 'KB' ? '' : note].filter(Boolean).join('  ');
  const text = said && end - at.x > 60 * U ? clip(type, said, size, end - at.x, 400) : '';
  if (text.length > 9 || text && text === said) out.push({ op: 'text', x: at.x, y: at.y, size, weight: 400,
    color: at.color, a, text, most: end - at.x, id, role: 'note' });
  return out;
}

export { picture };
