// @ts-check
// A TEXT, TO READ. Only the lines in sight are elements, so a file of any length opens at once. In a narrow window every
// line is wrapped: what goes on hangs under its own line, with a sign before it, and nothing is read sideways. How tall
// a line is is guessed from its length, and known when it has been drawn; the line at the top stays where it is. MIT

/** @typedef {import('./space.js').Text} Text */

/** Narrower than this, lines are wrapped */
const NARROW = 760;
/** how many lines before and after those in sight are elements too */
const SPARE = 10;

/** How far a line is in: its own spaces, in columns @param {string} s */
function indentOf(s) {
  let n = 0;
  for (const c of s) {
    if (c === ' ') n += 1;
    else if (c === '\t') n += 2;
    else break;
  }
  return n;
}
/** Where what goes on from a line begins: two in from the line, and never past a third of the width
 * @param {string} s @param {number} columns */
const hangOf = (s, columns) => Math.min(indentOf(s) + 2, Math.max(2, Math.floor(columns / 3)));

/** About how many rows a line takes @param {string} s @param {number} columns */
function rowsOf(s, columns) {
  let wide = 0;
  for (let i = 0; i < s.length; ++i) {
    const c = s.charCodeAt(i);
    wide += c === 9 || c >= 0x1100 && c < 0xfb00 ? 2 : 1;
  }
  if (wide <= columns) return 1;
  // (words are not cut, so a row is not full: a twentieth is lost)
  const room = Math.max(4, (columns - hangOf(s, columns)) * 0.95);
  return 1 + Math.ceil((wide - columns * 0.95) / room);
}

/** The tops of lines whose heights differ, in rows. Nothing of a page is in it.
 * @param {number} total */
function tops(total) {
  const rows = new Float64Array(total).fill(1);
  const top = new Float64Array(total + 1);
  /** what is read of them, inside them @param {Float64Array} l @param {number} i */
  const nth = (l, i) => /** @type {number} */ (l[i]);
  let good = 0;
  /** @param {number} upto */
  function sum(upto) {
    for (; good < upto; ++good) top[good + 1] = nth(top, good) + nth(rows, good);
  }
  return {
    /** @param {number} i @param {number} n */
    set(i, n) {
      if (rows[i] === n) return false;
      rows[i] = n;
      good = Math.min(good, i);
      return true;
    },
    /** @param {number} i */
    rows: i => nth(rows, i),
    /** @param {number} i */
    top(i) {
      sum(i);
      return nth(top, i);
    },
    get all() {
      sum(total);
      return nth(top, total);
    },
    /** the line that is at a height @param {number} y */
    at(y) {
      sum(total);
      let a = 0, b = total;
      while (a + 1 < b) {
        const m = (a + b) >> 1;
        if (nth(top, m) <= y) a = m;
        else b = m;
      }
      return a;
    },
  };
}

/**
 * @param {HTMLElement} box
 * @param {{
 *   name: string, row: number, note?: string, focus?: boolean,
 *   top?: number, at?: number, to?: number,
 *   text: (a: number, b: number) => Text, retry: () => void,
 *   make: (tag: string, attrs: Record<string, string | number | boolean | null | undefined | (() => void)>, ...inside: (Node | string | null)[]) => HTMLElement
 * }} o  `top`: the row to begin at. `at`, `to`: the lines of the part that was asked for
 */
function mount(box, o) {
  const { make, row } = o;
  const el = make('div', { class: 'cv', style: `--row:${row}px`, tabindex: 0, role: 'region', 'aria-label': o.name });
  const sheet = make('div', { class: 'lines' });
  el.append(sheet);
  box.append(el);

  /** @type {Map<number, HTMLElement>} */ const here = new Map();
  /** @type {ReturnType<typeof tops> | null} */ let place = null;
  let gone = false, asked = false, begun = false, narrow = false, columns = 80, guessed = /** @type {Set<number>} */ (new Set()), wide = 0;
  let at = o.at ?? -1, to = o.to ?? -1;

  function later() {
    if (asked || gone) return;
    asked = true;
    requestAnimationFrame(paint);
  }
  const wait = () => setTimeout(later, 30);

  /** What is not a text: a picture, a sound, nothing @param {Text} t */
  function other(t) {
    if (t.type === 'image' || t.type === 'audio') {
      const audio = t.type === 'audio' && t.file;
      el.classList.add('media');
      el.replaceChildren(
        make('img', { src: t.url, alt: o.name, class: t.file ? 'made' : null }),
        ...audio ? [make('audio', { controls: true, preload: 'metadata', src: t.file, 'aria-label': 'Play ' + o.name })] : [],
        ...t.note ? [make('p', {}, t.note)] : [],
      );
      return;
    }
    const open = t.url ? make('p', {}, make('a', { href: t.url, download: o.name }, 'Open the file')) : null;
    el.replaceChildren(make('div', { class: 'pad' }, o.name + (o.note ? ', ' + o.note : '') + ' has nothing to read.', open));
  }

  /** @param {string} words @param {() => void} after */
  const again = (words, after) => make('button', {
    type: 'button',
    class: 'again',
    onclick: () => {
      o.retry();
      after();
      later();
    },
  }, words);

  /** Some of a long text did not come: it is said where it is missing, once @param {number} y */
  function lostLine(y) {
    if (sheet.querySelector('.again')) return;
    const e = make('div', { class: 'ln', style: `top:${y}px` }, again('These lines did not load. Try again', () => e.remove()));
    sheet.append(e);
  }

  /** @param {Text} t @param {number} i a line that has come */
  function line(t, i) {
    const s = /** @type {string} */ (t.lines[i]), n = t.nums[i];
    // (one line of the file may be several here: its number is said once)
    const number = n == null ? i + 1 : n === t.nums[i - 1] ? '' : n + 1;
    const e = make('div', { class: i >= at && i < to ? 'ln hot' : 'ln', 'data-n': number });
    if (narrow) e.style.setProperty('--hang', hangOf(s, columns) + 'ch');
    let p = 0;
    for (const [, a, b, kind] of t.spans.get(i) || []) {
      if (a > p) e.append(s.slice(p, a));
      e.append(make('span', { class: t.classes[kind] }, s.slice(a, b)));
      p = b;
    }
    e.append(s.slice(p) || (p ? '' : ' '));
    return e;
  }

  /** How wide the window is, in letters. Everything is laid anew when that changes */
  function measure() {
    if (el.clientWidth === wide) return;
    wide = el.clientWidth;
    narrow = wide < NARROW;
    el.classList.toggle('wrap', narrow);
    const probe = make('div', { class: 'ln', 'data-n': '' }, make('span', {}, '0'.repeat(50)));
    sheet.append(probe);
    const letter = /** @type {HTMLElement} */ (probe.firstElementChild).getBoundingClientRect().width / 50;
    const style = getComputedStyle(probe), sides = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    probe.remove();
    columns = Math.max(8, Math.floor((wide - sides) / letter));
    for (const e of here.values()) e.remove();
    here.clear();
    guessed = new Set();
    if (!narrow) place = null;
  }

  function paint() {
    asked = false;
    if (gone) return;
    const keep = begun && place ? place.at(el.scrollTop / row) : -1;
    const into = keep >= 0 && place ? el.scrollTop - place.top(keep) * row : 0;
    const flat = begun && !place ? el.scrollTop / row : -1;
    measure();

    const y = el.scrollTop / row, high = el.clientHeight / row;
    let a = Math.max(0, (place ? keep : Math.floor(y)) - SPARE), b = a + Math.ceil(high) + 2 * SPARE;
    const t = o.text(a, b);
    if (t.whole && at < 0) {
      // (what is a part of a file comes with its lines there)
      at = /** @type {number} */ (t.at);
      to = /** @type {number} */ (t.to);
      later();
      return;
    }
    if (t.total < 0 && !t.failed) return void wait();
    if (t.failed && !t.lines.length) {
      const back = () => el.replaceChildren(sheet);
      el.replaceChildren(make('div', { class: 'pad' }, 'Could not load ' + o.name + '.', make('p', {}, again('Try again', back))));
      return;
    }
    if (t.type !== 'text') return other(t);
    if (!place) place = tops(t.total);
    const p = place;
    if (narrow) guess(t, a);

    // the first time, where it was left or the part that was asked for; after that, the same line stays at the top
    const first = !begun ? (at >= 0 ? Math.max(0, at - 2) : o.top ?? 0) : keep >= 0 ? keep : Math.floor(flat);
    begun = true;
    sheet.style.height = p.all * row + 'px';
    const want = p.top(Math.min(first, t.total)) * row + into;
    if (Math.abs(el.scrollTop - want) > 1) el.scrollTop = want;

    a = Math.max(0, p.at(el.scrollTop / row) - SPARE);
    b = Math.min(t.total - 1, p.at((el.scrollTop + el.clientHeight) / row) + SPARE);
    if (b >= 0) o.text(a, b);
    for (const [i, e] of here) if (i < a || i > b) {
      e.remove();
      here.delete(i);
    }
    /** @type {number[]} */ const fresh = [];
    for (let i = a; i <= b; ++i) {
      if (t.lines[i] == null) {
        if (t.failed) lostLine(p.top(i) * row);
        else wait();
        continue;
      }
      if (here.has(i)) continue;
      const e = line(t, i);
      sheet.append(e);
      here.set(i, e);
      fresh.push(i);
    }
    if (narrow) settle(fresh);
    for (const [i, e] of here) e.style.top = p.top(i) * row + 'px';
  }

  /** The lines that have come, near what is in sight, get a height from their length @param {Text} t @param {number} a */
  function guess(t, a) {
    if (!place) return;
    const near = Math.floor(a / 500);
    for (let k = Math.max(0, near - 1); k <= near + 1; ++k) {
      const from = k * 500, end = Math.min(t.total, from + 500);
      if (guessed.has(k) || from >= t.total || t.lines[from] == null || t.lines[end - 1] == null) continue;
      guessed.add(k);
      for (let i = from; i < end; ++i) place.set(i, rowsOf(/** @type {string} */ (t.lines[i]), columns));
    }
  }

  /** What was drawn is as tall as it is. The line at the top does not move for it @param {number[]} fresh */
  function settle(fresh) {
    if (!place) return;
    const p = place, first = p.at(el.scrollTop / row), was = p.top(first);
    const tall = fresh.map(i => /** @type {HTMLElement} */ (here.get(i)).offsetHeight);
    let moved = false;
    fresh.forEach((i, k) => {
      if (p.set(i, Math.max(1, Math.round(/** @type {number} */ (tall[k]) / row)))) moved = true;
    });
    if (!moved) return;
    sheet.style.height = p.all * row + 'px';
    const by = (p.top(first) - was) * row;
    if (by) el.scrollTop += by;
    later();
  }

  el.addEventListener('scroll', later, { passive: true });
  const sized = new ResizeObserver(later);
  sized.observe(el);
  paint();
  if (o.focus !== false) el.focus({ preventScroll: true });
  return {
    /** the line at the top, to come back to */
    get top() {
      return place ? place.at(el.scrollTop / row) : 0;
    },
    /** whether it was opened at one of its parts */
    get part() {
      return at >= 0;
    },
    close() {
      gone = true;
      sized.disconnect();
    },
  };
}

export { mount, tops, rowsOf, hangOf };
