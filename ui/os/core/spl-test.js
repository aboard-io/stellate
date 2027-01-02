// STELLATE 88 system software: tests written in SPL (docs/SPL-TESTS.md). The language reads `test "name" ...
// end` and `expect` (ui/os/core/spl.js); here is what judges an EXPECT, what makes up values for a test that
// must hold for any, and what runs a test: its file's lines first, then its own, from the same start each
// time, so no test knows another.
//
//   test "a fifth up and a fifth down" for n in any_pitch()
//     expect transpose([n], 7) | transpose(_, -7) is [n]
//   end
//
// Nothing here reaches a song or a sound: whoever runs the tests gives an SplTestEnv (ui/os/app/spl-test.js
// does, for the page, the console and tools/spl-test.mjs alike). Defines window.S88SplTest.
(function () {
  'use strict';
  const P = window.S88Spl;
  /** rows a table has before a quick run takes only some of them */
  const LONG = 60;
  /** how many times a test FOR ANY is tried, and how far a failure is made simpler */
  const TRIES = 100,
    SIMPLER = 400;
  /**
   * the steps one case may take: enough for any library, and a loop with no end stops within a second or two
   */
  const STEPS = 20000000;
  const NOTHING = 'The test expects nothing. Say what must hold with expect';
  const show = P.show,
    isList = Array.isArray;
  /** @param {unknown} x @returns {x is object} */ const isMap = x => x != null && typeof x === 'object' && !isList(x);
  /** @param {unknown} x @returns {x is number} */ const isNum = x => typeof x === 'number';
  /** @typedef {[number, number, ...unknown[]]} NoteRow */
  /** @typedef {{ how: string, o?: string, not?: boolean, act?: unknown }} ExpectNode */
  /** @typedef {{ song(): unknown, past?: { mark(): number, back(m: number): void, forward(n: number): void }, expected?(): void }} JudgeHost */
  /** @typedef {{ h: JudgeHost, N?: Record<string, number>, F?: Record<string, (R: SplRuntime, l: number, ...a: unknown[]) => unknown> }} SplRuntime */
  /** @typedef {{ song: unknown, mark: number }} ChangeMark */
  /** @typedef {object} InputMap */

  // ---------------------------------------------------------------- the judge
  /** a value short enough to read in a report @param {unknown} v @param {number} [most] */
  const brief = (v, most = 300) => {
    const s = ops.said(v);
    return s.length > most ? s.slice(0, most) + ' ... (' + s.length + ' letters)' : s;
  };
  /**
   * The first place two values differ, or null. close: how far apart two numbers may be.
   * @param {unknown} want @param {unknown} got @param {number} [close] @param {string} [at]
   * Partial maps in HAS may omit fields. Lists always match in full.
   * @param {number} [depth] @param {boolean} [partial]
   * @returns {{ at: string, want: unknown, got: unknown } | null}
   */
  function differ(want, got, close = 0, at = '', depth = 0, partial = false) {
    ops.work(0, 1);
    if (ops.eq(want, got)) return null;
    ops.checkDepth(depth);
    if (isNum(want) && isNum(got)) {
      if (Number.isNaN(want) && Number.isNaN(got)) return null;
      return Math.abs(want - got) <= close ? null : { at, want, got };
    }
    if (isList(want) && isList(got)) {
      ops.work(0, Math.min(want.length, got.length));
      for (let i = 0; i < Math.min(want.length, got.length); ++i) {
        const d = differ(want[i], got[i], close, at + '[' + i + ']', depth + 1);
        if (d) return d;
      }
      if (want.length === got.length) return null;
      return { at: at + ' (how many)', want: want.length, got: got.length };
    }
    if (isMap(want) && isMap(got)) {
      const keys = ops.names(want);
      const fields = partial ? keys : new Set([...keys, ...ops.names(got)]);
      for (const k of fields) {
        const d = differ(Reflect.get(want, k), Reflect.get(got, k), close, at + '.' + k, depth + 1, partial);
        if (d) return d;
      }
      return null;
    }
    return { at, want, got };
  }
  /**
   * a map that has at least these fields, all the way down
   * @param {unknown} part @param {unknown} whole @returns {boolean}
   */
  const within = (part, whole) => !differ(part, whole, 0, '', 0, true);

  /** @type {Record<string, number>} */
  const LETTERS = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  /** a pitch as a number: 60, or "C4" (null: neither) @param {unknown} x @returns {number | null} */
  const pitchOf = x => {
    if (isNum(x)) return x;
    const m = /^([a-g])([#b]*)(-?\d+)$/i.exec(show(x));
    if (!m || !m[1] || m[2] == null || m[3] == null) return null;
    const base = LETTERS[m[1].toLowerCase()];
    if (base == null) return null;
    const bend = [...m[2]].reduce((n, c) => n + (c === '#' ? 1 : -1), 0);
    return base + bend + 12 * (Number(m[3]) + 1);
  };
  /** @param {unknown} n */
  const pitchName = n =>
    isNum(n) && Number.isInteger(n) && n >= 0 && n < 128
      ? (NAMES[n % 12] || '') + (Math.floor(n / 12) - 1)
      : String(n);
  /** notes as rows of [step, pitch, length, loudness], first to last and low to high; null: not notes
   * @param {unknown} xs @returns {NoteRow[] | null} */
  const rowsOf = xs => {
    if (!isList(xs)) return null;
    ops.work(0, xs.length);
    for (const x of xs) if (isList(x)) ops.work(0, x.length);
    /** @type {NoteRow[]} */
    const rows = [];
    for (const x of xs) {
      if (isMap(x)) {
        const s = Reflect.get(x, 's'), p = pitchOf(Reflect.get(x, 'n'));
        if (!isNum(s) || !isNum(p)) return null;
        rows.push([s, p, Reflect.get(x, 'l'), Reflect.get(x, 'v')]);
      } else if (isList(x)) {
        const s = x[0], p = pitchOf(x[1]);
        if (!isNum(s) || !isNum(p)) return null;
        rows.push([s, p, ...x.slice(2)]);
      } else return null;
    }
    return rows.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  };
  /** @param {NoteRow[]} rows @param {number} wide */
  const rowsText = (rows, wide) => {
    const text = rows.map(r => {
      const row = r.slice(0, wide).map((x, i) => (i === 1 ? pitchName(x) : brief(x)));
      return '[' + ops.join(row, ', ') + ']';
    });
    return show('[' + ops.join(text, ', ') + ']');
  };

  /** the parts of a song two of its states differ in, as they are written in a script: tracks[2].level
   * @param {unknown} a @param {unknown} b @param {string} at @param {string[]} out */
  function changes(a, b, at, out) {
    if (out.length > 40 || !differ(a, b)) return out;
    const deep = (isList(a) && isList(b)) || (isMap(a) && isMap(b));
    if (!deep) {
      out.push(at);
      return out;
    }
    if (isList(a) && isList(b)) {
      if (a.length !== b.length) {
        out.push(at);
        return out;
      }
      a.forEach((x, i) => changes(x, b[i], at + '[' + i + ']', out));
      return out;
    }
    if (isMap(a) && isMap(b)) {
      for (const k of new Set([...ops.names(a), ...ops.names(b)]))
        changes(Reflect.get(a, k), Reflect.get(b, k), at ? at + '.' + k : k, out);
    }
    return out;
  }
  /** @param {string} part @param {string} path */
  const under = (part, path) =>
    path === part || (path.startsWith(part) && /^[.[]/.test(path.slice(part.length)));

  /** @param {unknown} v @returns {unknown} */ const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  /**
   * What is wrong, or null. want, got: what was expected and what came, in SPL's own words; note: what helps
   * to see why.
   * @param {ExpectNode} m the EXPECT as read @param {unknown[]} v what its parts came to @param {unknown} error what it
   * failed with
   * @returns {{ want: string, got: string, note?: string } | null}
   */
  function wrong(m, v, error) {
    const [got, want] = v;
    if (m.how === 'fails') {
      const words = show(want);
      if (!error)
        return {
          want: 'it fails, saying ' + brief(words),
          got: m.act ? 'the command ran' : 'it gave ' + brief(got),
        };
      const errMsg = error && typeof error === 'object' && 'message' in error ? Reflect.get(error, 'message') : null;
      const said = show(errMsg || error);
      return ops.has(ops.lower(said), ops.lower(words))
        ? null
        : { want: 'it fails, saying ' + brief(words), got: 'it failed, saying ' + brief(said) };
    }
    if (m.how === 'true') return got ? null : { want: 'something that holds', got: brief(got) };
    if (m.how === 'cmp') return compares(m.o || '', got, want);
    if (m.how === 'is') {
      const d = differ(want, got);
      if (m.not) return d ? null : { want: 'anything but ' + brief(want), got: 'just that' };
      if (!d) return null;
      const close = isNum(d.want) && isNum(d.got) && Math.abs(d.want - d.got) < 1e-6;
      const note = [place(d), close ? 'for numbers this close, say near' : ''].filter(Boolean).join('; ');
      return { want: brief(want), got: brief(got), ...(note ? { note } : {}) };
    }
    if (m.how === 'near') {
      const far = v[2] == null ? 0.001 : ops.number(v[2]),
        d = differ(want, got, far);
      const note = d ? place(d) : '';
      return d ? { want: brief(want) + ', within ' + far, got: brief(got), ...(note ? { note } : {}) } : null;
    }
    if (m.how === 'between') {
      if (!isNum(got)) return { want: 'a number', got: brief(got) };
      return got >= ops.number(want) && got <= ops.number(v[2])
        ? null
        : { want: 'from ' + brief(want) + ' to ' + brief(v[2]), got: brief(got) };
    }
    if (m.how === 'has') {
      if (has(got, want)) return null;
      if (!isMap(got) || !isMap(want)) return { want: 'it has ' + brief(want), got: brief(got) };
      // (of a big map, only the fields asked about that are not so)
      const off = ops.names(want).filter(k => !within(Reflect.get(want, k), Reflect.get(got, k)));
      const only = (/** @type {object} */ x) => Object.fromEntries(off.map(k => [k, Reflect.get(x, k) ?? null]));
      return { want: 'it has ' + brief(only(want)), got: brief(only(got)) };
    }
    if (m.how === 'plays') return plays(got, want);
    if (m.how === 'repeats') return repeats(got, want);
    return null;
  }
  /** @param {{ at: string, want: unknown, got: unknown }} d */
  const place = d =>
    d.at
      ? 'at ' + d.at.replace(/^\./, '') + ': wanted ' + brief(d.want, 80) + ', got ' + brief(d.got, 80)
      : '';
  /** @param {string} o @param {unknown} a @param {unknown} b @returns {{ want: string, got: string, note?: string } | null} */
  function compares(o, a, b) {
    if (o === '==' || o === '!=') {
      const same = ops.eq(a, b);
      if (same === (o === '==')) return null;
      // (== asks whether two lists are one list; IS looks inside them)
      const note =
        o === '==' && !differ(a, b) ? 'they hold the same, but are not one and the same: say is' : '';
      return { want: o === '==' ? brief(b) : 'anything but ' + brief(b), got: brief(a), ...(note ? { note } : {}) };
    }
    const holds =
      isNum(a) && isNum(b) ? ops.order(o, a, b) : typeof a === 'string' && typeof b === 'string' ? ops.order(o, a, b) : null;
    if (holds === null) return { want: 'two numbers or two texts', got: brief(a) + ' and ' + brief(b) };
    return holds ? null : { want: o + ' ' + brief(b), got: brief(a) };
  }
  /** @param {unknown} xs @param {unknown} x */
  const has = (xs, x) => {
    if (isList(xs)) return xs.some(y => within(x, y));
    if (isMap(xs) && isMap(x)) return within(x, xs);
    return (typeof xs === 'string' || isMap(xs)) && ops.has(xs, x);
  };
  /** @param {unknown} got @param {unknown} want */
  function plays(got, want) {
    if (typeof want === 'string') {
      const names = show(want).split(/[\s|,]+/).filter(Boolean),
        wanted = names.map(pitchOf);
      const badIdx = wanted.indexOf(null), odd = badIdx >= 0 ? names[badIdx] : undefined;
      if (odd) return { want: 'the names of pitches, as C4', got: brief(odd) };
      if (isList(got)) ops.work(0, got.length);
      const flat = isList(got) && got.every(x => pitchOf(x) != null),
        rows = flat ? null : rowsOf(got);
      if (!flat && !rows) return { want: 'notes, or pitches', got: brief(got) };
      const heard = flat ? got.map(pitchOf) : (rows || []).map(r => r[1]);
      if (!differ(wanted, heard)) return null;
      return {
        want: ops.join(wanted.map(pitchName), ' '),
        got: ops.join(heard.map(pitchName), ' ') || 'nothing',
      };
    }
    const rows = rowsOf(got),
      wanted = rowsOf(want);
    if (!wanted) return { want: 'rows of [step, pitch, length], or the names of pitches', got: brief(want) };
    if (!rows) return { want: 'notes', got: brief(got) };
    // (only as much of each note as the rows say: [step, pitch] leaves lengths and loudness alone)
    const wide = Math.max(2, ...wanted.map(r => r.length)),
      cut = rows.map((r, i) => r.slice(0, (wanted[i] || []).length || wide));
    const d = differ(wanted, cut, 1e-6);
    return d ? { want: rowsText(wanted, wide), got: rowsText(rows, wide) } : null;
  }
  /** @param {unknown} xs @param {unknown} n */
  function repeats(xs, n) {
    if (!isNum(n) || !(n > 0)) return { want: 'a number of steps over 0', got: brief(n) };
    const notes = isList(xs) && xs.length > 0 && xs.every(isMap) ? rowsOf(xs) : null;
    if (notes) {
      /** @type {Map<number, string[]>} */ const bars = new Map();
      for (const [s, ...rest] of notes) {
        const k = Math.floor(s / n);
        if (!bars.has(k)) bars.set(k, []);
        bars.get(k)?.push(ops.join([s - k * n, ...rest], ' '));
      }
      const last = Math.max(...bars.keys()),
        first = ops.join(bars.get(0) || [], ', ');
      if (last < 1) return { want: 'more than one time round of ' + n + ' steps', got: 'one' };
      for (let k = 1; k <= last; ++k)
        if (!ops.eq(ops.join(bars.get(k) || [], ', '), first))
          return {
            want: 'the same every ' + n + ' steps',
            got: 'the time round from step ' + k * n + ' is another',
          };
      return null;
    }
    if (!isList(xs) && typeof xs !== 'string') return { want: 'a list, a text or notes', got: brief(xs) };
    if (xs.length <= n) return { want: 'more than ' + n + ' of them', got: String(xs.length) };
    for (let i = n; i < xs.length; ++i)
      if (differ(xs[i - n], xs[i]))
        return {
          want: 'the same every ' + n,
          got:
            'place ' +
            i +
            ' has ' +
            brief(xs[i], 60) +
            ', place ' +
            (i - n) +
            ' has ' +
            brief(xs[i - n], 60),
        };
    return null;
  }

  /** the song before, after, undone and done again: only the parts named may differ, and each of them must
   * @param {SplRuntime} R @param {ExpectNode} _m @param {unknown[]} v @param {ChangeMark | null} was */
  function changed(R, _m, v, was) {
    if (!was) return null;
    const h = R.h,
      now = clone(h.song()),
      moved = changes(was.song, now, '', []),
      parts = v.slice(1).map(x => show(x));
    const wanted = parts.length ? ops.join(parts, ', ') : 'nothing';
    const extra = moved.filter(p => !parts.some(q => under(q, p))),
      missed = parts.filter(q => !moved.some(p => under(p, q)));
    if (extra.length)
      return {
        want: 'only ' + wanted + ' changes',
        got: extra.slice(0, 6).join(', ') + (extra.length > 6 ? ' and more' : '') + ' changed',
      };
    if (missed.length) return { want: wanted + ' changes', got: ops.join(missed, ', ') + ' stayed as it was' };
    if (!h.past || !moved.length) return null;
    const steps = h.past.mark() - was.mark;
    h.past.back(was.mark);
    const left = changes(was.song, clone(h.song()), '', []);
    if (left.length)
      return { want: 'undo gives the song back', got: left.slice(0, 6).join(', ') + ' stayed changed' };
    h.past.forward(steps);
    const again = changes(now, clone(h.song()), '', []);
    return again.length
      ? { want: 'redo makes the change again', got: again.slice(0, 6).join(', ') + ' came out another way' }
      : null;
  }

  /** @type {SplJudge} */
  const judge = {
    before: (R, m) =>
      m.how === 'changes' ? { song: clone(R.h.song()), mark: R.h.past ? R.h.past.mark() : 0 } : null,
    after: (R, L, m, v, error, was) => {
      R.h.expected?.();
      /** @type {{ want: string, got: string, note?: string } | null} */
      const w = m.how === 'changes' ? changed(R, m, v, was) : wrong(m, v, error);
      if (!w) return;
      const e = new Error('EXPECTED ' + w.want + ', GOT ' + w.got + (w.note ? ' (' + w.note + ')' : ''));
      throw Object.assign(e, { line: L, explicit: true, expect: w });
    },
  };
  const ops = P.judge(judge);

  // ---------------------------------------------------------------- values made up: any_int(0, 127) and the
  // rest A maker is a plain map ({any: "int", from: 0, to: 127}), so a script can hold one, print one and
  // put one in another. What is drawn is kept as a tree beside its value, so that a failure can be made
  // simpler step by step: nearer to nought, fewer in the list, earlier among the choices.
  /** @typedef {{ any: 'int' | 'number', from: number, to: number, home?: number }} NumMaker */
  /** @typedef {{ any: 'of', of: unknown[] }} OfMaker */
  /** @typedef {{ any: 'text', most: number }} TextMaker */
  /** @typedef {{ any: 'list', of: unknown, most: number }} ListMaker */
  /** @typedef {{ any: 'map', of: object }} MapMaker */
  /** @typedef {{ any: 'row', of: unknown[] }} RowMaker */
  /** @typedef {{ any: 'made', of: unknown, by: unknown }} MadeMaker */
  /** @typedef {ListMaker | MapMaker | RowMaker | MadeMaker} WholeMaker */
  /** @typedef {NumMaker | OfMaker | TextMaker | WholeMaker} PlainMaker */
  /** @typedef {{ kind: 'num', g: NumMaker, raw: number, value: number } | { kind: 'of', g: OfMaker, raw: number, value: unknown } | { kind: 'text', g: TextMaker, raw: number[], value: string } | { kind: 'whole', g: WholeMaker, raw: Drawn[], value: unknown } | { kind: 'none', g: null, raw: unknown, value: unknown }} Drawn */
  const KINDS = new Set([
    'int',
    'number',
    'pitch',
    'flag',
    'of',
    'list',
    'text',
    'notes',
    'made',
    'map',
    'row',
  ]);
  /** @param {unknown} g */ const isMaker = g => isMap(g) && typeof Reflect.get(g, 'any') === 'string' && KINDS.has(String(Reflect.get(g, 'any')));
  /** a source of chance of a test's own, the same for the same seed (mulberry32) @param {number} seed */
  const chance = seed => {
    let s = seed | 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  /** a seed from words, so a test has the same one on every machine @param {string} words */
  const seedOf = words => {
    let h = 2166136261;
    for (let i = 0; i < words.length; ++i) h = Math.imul(h ^ words.charCodeAt(i), 16777619);
    return (h >>> 0) % 1000000;
  };
  const NOTE = {
    any: 'map',
    of: {
      s: { any: 'int', from: 0, to: 63 },
      n: { any: 'int', from: 24, to: 96 },
      l: { any: 'int', from: 1, to: 16 },
      v: { any: 'int', from: 1, to: 127 },
    },
  };
  /** the maker a shorthand stands for, or null when not a maker @param {unknown} g @returns {PlainMaker | null} */
  function plain(g) {
    if (isList(g) && g.some(isMaker)) return { any: 'row', of: g };
    if (!isMap(g)) return null;
    const kind = Reflect.get(g, 'any');
    if (kind === 'pitch') return { any: 'int', from: 0, to: 127, home: 60 };
    if (kind === 'flag') return { any: 'of', of: [false, true] };
    if (kind === 'notes') { const m = Reflect.get(g, 'most'); return isNum(m) ? { any: 'list', of: NOTE, most: m } : null; }
    if (kind === 'int' || kind === 'number') {
      const from = Reflect.get(g, 'from'), to = Reflect.get(g, 'to'), home = Reflect.get(g, 'home');
      return isNum(from) && isNum(to) ? { any: kind, from, to, ...(isNum(home) ? { home } : {}) } : null;
    }
    if (kind === 'of') { const of = Reflect.get(g, 'of'); return isList(of) ? { any: 'of', of } : null; }
    if (kind === 'text') { const m = Reflect.get(g, 'most'); return isNum(m) ? { any: 'text', most: m } : null; }
    if (kind === 'list') { const m = Reflect.get(g, 'most'); return isNum(m) ? { any: 'list', of: Reflect.get(g, 'of'), most: m } : null; }
    if (kind === 'map') { const of = Reflect.get(g, 'of'); return isMap(of) ? { any: 'map', of } : null; }
    if (kind === 'row') { const of = Reflect.get(g, 'of'); return isList(of) ? { any: 'row', of } : null; }
    if (kind === 'made') return { any: 'made', of: Reflect.get(g, 'of'), by: Reflect.get(g, 'by') };
    return null;
  }
  /** where a number is at its simplest: nought, or the end of its reach nearest to it @param {NumMaker} g */
  const homeOf = g => Math.min(g.to, Math.max(g.from, g.home || 0));

  /**
   * @param {unknown} asked
   * @param {() => number} rnd @param {(f: unknown, a: unknown[]) => unknown} call @returns {Drawn}
   */
  function draw(asked, rnd, call) {
    const g = plain(asked);
    if (!g) return { kind: 'none', g: null, raw: asked, value: P.copy(asked) };
    if (g.any === 'int' || g.any === 'number') {
      // (one in five stands at an edge or at home: where mistakes are)
      const edge = rnd() < 0.2 ? [g.from, g.to, homeOf(g)][Math.floor(rnd() * 3)] : null;
      const x =
        g.any === 'int'
          ? g.from + Math.floor(rnd() * (g.to - g.from + 1))
          : g.from + rnd() * (g.to - g.from);
      return { kind: 'num', g, raw: edge ?? x, value: edge ?? x };
    }
    if (g.any === 'of') {
      const idx = Math.floor(rnd() * g.of.length);
      return { kind: 'of', g, raw: idx, value: P.copy(g.of[idx]) };
    }
    if (g.any === 'text') {
      const raw = Array.from({ length: Math.floor(rnd() * (g.most + 1)) }, () => 32 + Math.floor(rnd() * 95));
      return { kind: 'text', g, raw, value: String.fromCharCode(...raw) };
    }
    if (g.any === 'list')
      return whole(
        g,
        Array.from({ length: Math.floor(rnd() * (g.most + 1)) }, () => draw(g.of, rnd, call)),
        call,
      );
    if (g.any === 'map')
      return whole(
        g,
        Object.keys(g.of).map(k => draw(Reflect.get(g.of, k), rnd, call)),
        call,
      );
    // (a list with makers in it: a row, each of its places drawn)
    if (g.any === 'row')
      return whole(
        g,
        g.of.map(x => draw(x, rnd, call)),
        call,
      );
    if (g.any === 'made') return whole(g, [draw(g.of, rnd, call)], call);
    return { kind: 'none', g: null, raw: asked, value: P.copy(asked) };
  }
  /**
   * a value made of others
   * @param {WholeMaker} g @param {Drawn[]} raw @param {(f: unknown, a: unknown[]) => unknown} call @returns {Drawn}
   */
  const whole = (g, raw, call) => {
    const values = raw.map(d => P.copy(d.value));
    const value =
      g.any === 'list' || g.any === 'row'
        ? values
        : g.any === 'map'
          ? Object.fromEntries(Object.keys(g.of).map((k, i) => [k, values[i]]))
          : call(g.by, values);
    return { kind: 'whole', g, raw, value };
  };
  /**
   * the same thing, simpler: the simplest first
   * @param {Drawn} d @param {(f: unknown, a: unknown[]) => unknown} call @returns {Drawn[]}
   */
  function simpler(d, call) {
    if (d.kind === 'none') return [];
    if (d.kind === 'num') {
      const g = d.g, raw = d.raw, home = homeOf(g), out = [home];
      if (g.any === 'number' && raw !== Math.trunc(raw)) out.push(Math.trunc(raw));
      for (let gap = (raw - home) / 2; Math.abs(gap) >= (g.any === 'int' ? 1 : 1e-3); gap /= 2)
        out.push(g.any === 'int' ? raw - Math.trunc(gap) : raw - gap);
      if (g.any === 'int') out.push(raw - Math.sign(raw - home));
      return [...new Set(out)]
        .filter(x => x !== raw && x >= g.from && x <= g.to && Math.abs(x - home) < Math.abs(raw - home))
        .map(x => ({ kind: 'num', g, raw: x, value: x }));
    }
    if (d.kind === 'of') {
      const g = d.g, raw = d.raw;
      return [0, raw >> 1, raw - 1]
        .filter((x, i, all) => x >= 0 && x < raw && all.indexOf(x) === i)
        .map(x => ({ kind: 'of', g, raw: x, value: P.copy(g.of[x]) }));
    }
    if (d.kind === 'text') {
      const g = d.g, raw = d.raw;
      /** @type {Drawn[]} */ const out = [];
      for (let n = raw.length; n > 0; n = Math.floor(n / 2))
        for (let at = 0; at < raw.length; at += n) {
          const r = raw.filter((_x, i) => i < at || i >= at + n);
          out.push({ kind: 'text', g, raw: r, value: String.fromCharCode(...r) });
        }
      return out;
    }
    const g = d.g, raw = d.raw;
    /** @type {Drawn[]} */ const out = [];
    if (g.any === 'list')
      for (let n = raw.length; n > 0; n = Math.floor(n / 2))
        for (let at = 0; at < raw.length; at += n)
          out.push(whole(g, raw.filter((_x, i) => i < at || i >= at + n), call));
    raw.forEach((x, i) => {
      for (const y of simpler(x, call))
        out.push(whole(g, raw.map((z, j) => (j === i ? y : z)), call));
    });
    return out;
  }

  /**
   * a function of the tests' own, as a script calls it
   * @param {string} names @param {(line: number, ...a: unknown[]) => unknown} f @param {boolean} [waits]
   * @returns {SplNative} names: "a b=" (b may be left out, and is then none) */
  const native = (names, f, waits) => ({
    params: names
      .split(' ')
      .filter(Boolean)
      .map(n => ({
        name: n.replace('=', ''),
        type: null,
        default: n.endsWith('=') ? { k: 'lit', v: null } : null,
      })),
    run: (/** @type {unknown} */ _R, /** @type {number} */ line, /** @type {unknown[]} */ ...a) =>
      f(line, ...a.map(x => (x && typeof x === 'object' && Reflect.get(x, 'absent') === true ? null : x))),
    waits: !!waits,
  });
  /** @param {number} line @param {string} why @returns {never} */
  const stop = (line, why) => {
    throw Object.assign(new Error(why), { line, explicit: true });
  };
  /** @param {number} l @param {unknown} from @param {unknown} to @param {string} any */
  const reach = (l, from, to, any) =>
    isNum(from) && isNum(to) && from <= to
      ? { any, from, to }
      : stop(l, 'any_' + any + ' wants two numbers, the smaller first');
  /** @param {number} l @param {unknown} n @param {number} most */
  const upTo = (l, n, most) =>
    n == null
      ? most
      : isNum(n) && n >= 0 && n <= 4096
        ? Math.floor(n)
        : stop(l, 'at most how many? 0 to 4096');
  /** @type {Record<string, SplNative>} */
  const MAKERS = {
    any_int: native('from to', (l, a, b) => reach(l, isNum(a) ? Math.ceil(a) : a, isNum(b) ? Math.floor(b) : b, 'int')),
    any_number: native('from to', (l, a, b) => reach(l, a, b, 'number')),
    any_pitch: native('', () => ({ any: 'pitch' })),
    any_flag: native('', () => ({ any: 'flag' })),
    any_of: native('choices', (l, xs) =>
      isList(xs) && xs.length ? { any: 'of', of: xs } : stop(l, 'any_of wants a list with something in it'),
    ),
    any_list: native('of most=', (l, of, n) => ({ any: 'list', of, most: upTo(l, n, 12) })),
    any_text: native('most=', (l, n) => ({ any: 'text', most: upTo(l, n, 16) })),
    any_notes: native('most=', (l, n) => ({ any: 'notes', most: upTo(l, n, 12) })),
    any_map: native('of', (l, of) =>
      isMap(of) ? { any: 'map', of } : stop(l, 'any_map wants a map of makers'),
    ),
    any_made: native('of by', (_l, of, by) => ({ any: 'made', of, by })),
    // a function given its values as a list, for what holds for functions that take one, two or nine
    call_with: {
      ...native('f values', () => null),
      run: (
        /** @type {SplRuntime} */ R,
        /** @type {number} */ l,
        /** @type {unknown} */ f,
        /** @type {unknown} */ values,
      ) =>
        isList(values) ? P.callValue(R, l, f, values) : stop(l, 'call_with wants a function and a list'),
    },
    // the same for a function that runs commands, which call() refuses: by its name, "library::function"
    run_with: {
      ...native('name values', () => null, true),
      run: async (
        /** @type {SplRuntime} */ R,
        /** @type {number} */ l,
        /** @type {unknown} */ f,
        /** @type {unknown} */ values,
      ) => {
        if (!isList(values) || typeof f !== 'string') return stop(l, 'run_with wants a name and a list');
        const arity = R.N?.[f], fn = R.F?.[f];
        if (arity === undefined || !fn) return stop(l, 'No function ' + f);
        if (values.length !== arity) return stop(l, f + ' takes ' + arity);
        return fn(R, l, ...values);
      },
    },
  };

  // ---------------------------------------------------------------- running
  /** @param {string} src @returns {SplTestFile} */
  function read(src) {
    const p = P.parse(src);
    return {
      src,
      parsed: p,
      tests: p.ok ? p.tests || [] : [],
      error: p.ok ? null : { line: p.line || 0, error: p.error || '' },
    };
  }
  /** a file's text cut to what stands on one line, for a report @param {string} src @param {number} line */
  const lineOf = (src, line) => (src.split('\n')[line - 1] || '').replace(/\s+#.*$/, '').trim();

  /**
   * One test. Each of its cases starts from the same place: the environment made anew, the file's own lines
   * run, then
   * the test's. A case that fails does not stop the others in a table; a test FOR ANY stops at the first,
   * made simpler.
   * @param {SplTestFile} file @param {SplTest} test @param {SplTestEnv} env @param {SplTestOptions} [opts]
   * @returns {Promise<SplTestResult>}
   */
  async function run(file, test, env, opts = {}) {
    const t0 = env.now(),
      seed = opts.seed ?? seedOf((opts.file || '') + '|' + test.name);
    /** @type {SplTestResult} */ const res = {
      name: test.name,
      line: test.line,
      ok: true,
      cases: 0,
      expects: 0,
      ms: 0,
      failures: [],
      of: 0,
    };
    const done = () => {
      res.ms = env.now() - t0;
      res.ok = !res.failures.length;
      return res;
    };
    /** @param {Partial<SplTestFailure>} f */ const bad = f => {
      res.failures.push({ line: test.line, error: '', source: '', out: [], ...f });
    };
    const top = file.parsed,
      known = top.defs || {},
      body = P.parse('\n'.repeat(test.from - 1) + test.text, undefined, known);
    if (!top.ok) {
      bad({ ...(top.line !== undefined ? { line: top.line } : {}), ...(top.error !== undefined ? { error: top.error } : {}) });
      return done();
    }
    if (!body.ok) {
      bad({ ...(body.line !== undefined ? { line: body.line } : {}), ...(body.error !== undefined ? { error: body.error } : {}), source: lineOf(file.src, body.line || 0) });
      return done();
    }
    /** @type {SplGiven | null} */ let given;
    try {
      given = P.given(test, known);
    } catch (e) {
      bad({ error: e instanceof Error ? e.message : String(e), source: lineOf(file.src, test.line) });
      return done();
    }
    const natives = { ...MAKERS, ...env.natives };
    /** the file's lines, then some more @param {unknown[]} more @param {{ defs?: object, uses?: string[], imports?: unknown[] }} extra @returns {SplProgram} */
    const program = (more, extra) => ({
      ok: true,
      src: file.src,
      prog: [...(top.prog || []), ...more],
      defs: { ...known, ...(extra.defs || {}) },
      uses: [...(top.uses || []), ...(extra.uses || [])],
      imports: [...(top.imports || []), ...(extra.imports || [])],
    });
    /** @param {unknown[]} more @param {{ defs?: object, uses?: string[], imports?: unknown[] }} extra @param {SplSession} sess */
    const go = async (more, extra, sess) => {
      env.begin();
      const host = {
        ...env.host,
        natives,
        ...(opts.file !== undefined ? { file: opts.file } : {}),
        steps: STEPS,
        touch: (/** @type {string} */ f) => env.touch?.(f),
        expected: () => {
          res.expects++;
        },
      };
      return P.run(program(more, extra), host, sess);
    };
    const fresh = () => ({ ...session(opts.sess), strict: !opts.sess });

    /** @param {(string | string[])[]} targets @param {unknown[]} values @returns {{ lets: unknown[], inputs: InputMap }} */
    const named = (targets, values) => {
      /** @type {InputMap} */
      const inputs = {};
      targets.forEach((to, i) => {
        const val = values[i];
        if (isList(to))
          to.forEach((n, j) => {
            Reflect.set(inputs, n, isList(val) ? (val[j] ?? null) : null);
          });
        else Reflect.set(inputs, to, val);
      });
      const lets = Object.entries(inputs).map(([n, v]) => ({
        k: 'let',
        n,
        e: { k: 'lit', v: P.copy(v) },
        line: test.line,
        cs: null,
      }));
      return { lets, inputs };
    };
    let loose = false;
    /** one case: what went wrong, or null @param {unknown[]} lets @returns {Promise<SplTestFailure | null>} */
    const one = async lets => {
      const before = res.expects,
        r = await go([...lets, ...(body.prog || [])], body, fresh());
      // (one of the values made up may leave nothing to say, an empty list with no notes to look at: one
      // that does is enough)
      if (r.ok && (res.expects > before || loose)) return null;
      if (r.ok) return { line: test.line, error: NOTHING, source: '', out: r.out };
      // (a mistake in a library is told at the line of the test that led to it: the stack says the rest)
      const mine = (r.frames || []).find(
        f => !f.file || f.file === '<script>' || f.file === env.host.file || f.file === opts.file,
      );
      const line = mine?.line || r.line || test.line,
        late = /more than \d+ steps/.test(r.error || '');
      return {
        line,
        error: late ? 'It did not end: ' + r.error : r.error || '',
        source: lineOf(file.src, line),
        out: r.out,
        ...(r.expect !== undefined ? { expect: r.expect } : {}),
        ...((r.frames || []).length > 1 && r.stack !== undefined ? { stack: r.stack } : {}),
      };
    };

    if (!given) {
      res.cases = res.of = 1;
      const f = await one([]);
      if (f) bad(f);
      return done();
    }
    // what the cases are given: worked out once, after the file's own lines
    const sess = fresh(),
      lists = await go(given.prog, {}, sess);
    if (!lists.ok) {
      bad({
        ...(lists.line !== undefined ? { line: lists.line } : {}),
        ...(lists.error !== undefined ? { error: lists.error } : {}),
        source: lineOf(file.src, lists.line || test.line),
        out: lists.out,
      });
      return done();
    }
    const rawSources = sess.vars.get('(given)');
    /** @type {unknown[]} */
    const sources = isList(rawSources) ? rawSources : [];
    const call = lists.call || (() => null);
    if (!sources.some(isMaker)) {
      if (sources.some(xs => !isList(xs))) {
        bad({ error: 'for wants a list, or one of the any_ makers', source: lineOf(file.src, test.line) });
        return done();
      }
      // (every row of the first list with every row of the next)
      /** @type {unknown[][]} */
      let rows = [[]];
      for (const xs of sources) {
        if (isList(xs)) rows = rows.flatMap(a => xs.map(x => [...a, x]));
      }
      res.of = rows.length;
      if (!rows.length)
        bad({
          error: 'The list it goes over is empty, so nothing was tried',
          source: lineOf(file.src, test.line),
        });
      const from = opts.from || 0,
        to = Math.min(rows.length, opts.to ?? rows.length);
      // (a quick run takes one row in so many of a long table, another lot each day: tools/spl-test.mjs --some)
      const { every = 1, turn = 0 } = rows.length > LONG ? opts : {};
      for (let i = from; i < to; ++i) {
        const row = rows[i];
        if (!row || i % every !== turn % every) continue;
        const { lets, inputs } = named(given.targets, row),
          f = await one(lets);
        res.cases++;
        opts.onCase?.(inputs);
        if (f) bad({ ...f, inputs, at: i });
        // (a long table hands the rest back, so other hands can share it)
        if (opts.budget && env.now() - t0 > opts.budget && i + 1 < to) {
          res.next = i + 1;
          break;
        }
      }
      return done();
    }
    const tries = (res.of = opts.tries || TRIES);
    loose = true;
    const makers = sources.map(g => (isMaker(g) ? g : isList(g) ? { any: 'of', of: g } : g));
    for (let i = 0; i < tries; ++i) {
      const rnd = chance(seed + Math.imul(i, 0x9e3779b1));
      /** @type {Drawn[]} */
      let drawn = makers.map(g => draw(g, rnd, call)),
        f = await one(
          named(
            given.targets,
            drawn.map(d => d.value),
          ).lets,
        );
      res.cases++;
      if (!f) continue;
      const first = named(
        given.targets,
        drawn.map(d => d.value),
      ).inputs;
      // simpler, as long as it still fails
      for (let left = SIMPLER, found = true; found && left > 0; ) {
        found = false;
        for (let k = 0; k < drawn.length && !found; ++k) {
          const dk = drawn[k];
          if (!dk) continue;
          for (const s of simpler(dk, call)) {
            if (--left < 0) break;
            const next = drawn.map((d, j) => (j === k ? s : d)),
              g = await one(
                named(
                  given.targets,
                  next.map(d => d.value),
                ).lets,
              );
            if (g) {
              drawn = next;
              f = g;
              found = true;
              break;
            }
          }
        }
      }
      const { inputs } = named(
        given.targets,
        drawn.map(d => d.value),
      );
      bad({ ...f, inputs, ...(differ(first, inputs) ? { first } : {}), seed, at: i });
      break;
    }
    if (!res.failures.length && !res.expects) bad({ error: NOTHING, source: lineOf(file.src, test.line) });
    return done();
  }
  /**
   * a session of a test's own: what the console has made, copied, or nothing
   * @param {SplSession} [from] @returns {SplSession}
   */
  const session = from => ({
    vars: new Map([...(from ? from.vars : [])].map(([k, v]) => [k, P.copy(v)])),
    defs: Object.assign(Object.create(null), from ? from.defs : null),
    loaded: new Set(from ? from.loaded : []),
    rng: 88,
  });

  // ---------------------------------------------------------------- what is said of it
  /**
   * a test's name with what its case was given put in: "{name} is a third"
   * @param {string} name @param {object} inputs
   */
  const caseName = (name, inputs) => {
    const said = name.replace(/\{(\w+)\}/g, (all, k) => {
      if (!Object.hasOwn(inputs, k)) return all;
      const v = Reflect.get(inputs, k);
      return typeof v === 'string' ? v : brief(v, 60);
    });
    return said !== name ? said : name + ' (' + givenText(inputs) + ')';
  };
  /** @param {object} inputs */
  const givenText = inputs =>
    Object.entries(inputs)
      .map(([k, v]) => k + ': ' + brief(v, 120))
      .join(', ');
  /**
   * a result in lines, as the runner, the console and the page all print it
   * @param {SplTestResult} r @param {string} [file]
   */
  function say(r, file = '') { // ('-': say no place, for a test just typed)
    const at = (/** @type {number} */ line) =>
      file === '-' ? '' : (file ? file + ':' : 'line ') + line + '  ';
    if (r.ok) return ['ok    ' + at(r.line) + r.name + (r.of > 1 ? ' (' + r.of + ' cases)' : '')];
    const out = [];
    for (const f of r.failures.slice(0, 5)) {
      const table = f.inputs && f.seed == null;
      out.push('FAIL  ' + at(f.line || r.line) + (table ? caseName(r.name, f.inputs || {}) : r.name));
      if (f.source) out.push('        ' + f.source);
      if (f.expect) out.push('        wanted  ' + f.expect.want, '        got     ' + f.expect.got);
      if (f.expect?.note) out.push('        ' + f.expect.note);
      if (!f.expect) out.push('        ' + f.error);
      if (f.inputs && !table) out.push('        with    ' + givenText(f.inputs));
      if (f.first) out.push('        first seen with ' + givenText(f.first));
      if (f.seed != null) out.push('        try ' + ((f.at || 0) + 1) + ' of ' + r.of + ', seed ' + f.seed);
      for (const l of (f.stack || '').split('\n').filter(Boolean)) out.push('      ' + l);
      for (const l of (f.out || []).slice(-5)) out.push('        it said ' + l);
    }
    if (r.failures.length > 5) out.push('        and ' + (r.failures.length - 5) + ' more of its cases');
    return out;
  }

  // ---------------------------------------------------------------- a test typed at a prompt
  /**
   * an environment with a song of nothing, where no other has been given: the language and the libraries
   * alone
   * @param {SplHost} host @returns {SplTestEnv}
   */
  const bare = host => ({
    begin() {},
    natives: {},
    now: () => Date.now(),
    host: {
      song: () => ({}),
      here: () => ({}),
      has: () => false,
      check: () => [],
      exec: () => false,
      whyNot: () => '',
      lib: host.lib,
    },
  });
  /** @type {((host: SplHost) => Promise<SplTestEnv>) | null} */ let making = null;
  /**
   * where tests typed in a session run: ui/os/app/spl-test.js gives the machine's own
   * @param {(host: SplHost) => Promise<SplTestEnv>} f
   */
  const use = f => {
    making = f;
  };
  /**
   * the tests in what was just typed, run on what the session knows
   * @param {string} src @param {SplHost} host
   * @param {SplSession} sess @param {SplResult} r @returns {Promise<SplResult>} */
  async function typed(src, host, sess, r) {
    const file = read(src),
      env = making ? await making(host) : bare(host);
    // (what was typed around the test has been run already, and what it made is in the session)
    file.parsed = { ...file.parsed, prog: [], defs: {}, uses: [], imports: [] };
    sess.tests = sess.tests || new Map();
    /** @type {string[]} */
    const said = [];
    /** @type {SplTestFailure | null} */
    let failed = null;
    try {
      for (const t of file.tests) {
        sess.tests.set(t.name, src);
        const one = await run(file, t, env, { sess });
        said.push(...say(one, '-'));
        if (!one.ok) failed = failed || one.failures[0] || null;
      }
    } finally {
      env.end?.();
    }
    if (!failed) return { ...r, out: r.out.concat(said) };
    return { ...r, ok: false, error: said.join('\n'), ...(failed.line !== undefined ? { line: failed.line } : {}) };
  }

  /**
   * the tests typed in a session, run again: all of them, or those whose names have these words
   * @param {string} words @param {SplHost} host @param {SplSession} sess
   */
  async function again(words, host, sess) {
    const want = ops.lower(words || '');
    const mine = [...(sess.tests || [])].filter(([name]) => name.toLowerCase().includes(want));
    /** @type {string[]} */
    const out = [];
    let bad = 0;
    if (!mine.length) return { count: 0, bad, out };
    const env = making ? await making(host) : bare(host);
    try {
      for (const [name, src] of mine) {
        const file = read(src), t = file.tests.find(x => x.name === name);
        if (!t) continue;
        file.parsed = { ...file.parsed, prog: [], defs: {}, uses: [], imports: [] };
        const one = await run(file, t, env, { sess });
        out.push(...say(one, '-'));
        if (!one.ok) ++bad;
      }
    } finally {
      env.end?.();
    }
    return { count: mine.length, bad, out };
  }

  // ---------------------------------------------------------------- a sound, measured
  /** the energy of a sound by frequency (a plain radix-2 transform of windowed pieces, added up)
   * @param {Float32Array} x @param {number} rate */
  function spectrum(x, rate) {
    const N = 4096,
      half = N / 2,
      power = new Float64Array(half),
      re = new Float64Array(N),
      im = new Float64Array(N);
    // (forty pieces at most, spread over the whole: enough to say where the energy lies)
    const hop = Math.max(half, Math.floor((x.length - N) / 40));
    for (let at = 0; at + N <= Math.max(x.length, N); at += hop) {
      for (let i = 0; i < N; ++i) {
        re[i] = (x[at + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
        im[i] = 0;
      }
      for (let i = 1, j = 0; i < N; ++i) {
        let bit = N >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) {
          const t = re[i] ?? 0;
          re[i] = re[j] ?? 0;
          re[j] = t;
        }
      }
      for (let len = 2; len <= N; len <<= 1) {
        const a = (-2 * Math.PI) / len,
          wr = Math.cos(a),
          wi = Math.sin(a),
          h = len >> 1;
        for (let i = 0; i < N; i += len)
          for (let k = 0, cr = 1, ci = 0; k < h; ++k) {
            const p = i + k,
              q = p + h,
              rq = re[q] ?? 0,
              iq = im[q] ?? 0,
              rp = re[p] ?? 0,
              ip = im[p] ?? 0,
              tr = rq * cr - iq * ci,
              ti = rq * ci + iq * cr;
            re[q] = rp - tr;
            im[q] = ip - ti;
            re[p] = rp + tr;
            im[p] = ip + ti;
            const nr = cr * wr - ci * wi;
            ci = cr * wi + ci * wr;
            cr = nr;
          }
      }
      for (let i = 1; i < half; ++i) {
        const ri = re[i] ?? 0, ii = im[i] ?? 0;
        power[i] = (power[i] ?? 0) + ri * ri + ii * ii;
      }
    }
    const hz = rate / N;
    let all = 0,
      sum = 0,
      top = 0,
      low = 0,
      high = 0;
    for (let i = 1; i < half; ++i) {
      const pi = power[i] ?? 0;
      all += pi;
      sum += pi * i * hz;
      if (pi > (power[top] ?? 0)) top = i;
      if (i * hz < 250) low += pi;
      if (i * hz > 4000) high += pi;
    }
    return {
      centre: all ? sum / all : 0,
      strongest: all ? top * hz : 0,
      low: all ? low / all : 0,
      high: all ? high / all : 0,
    };
  }
  const QUIET = 0.001; // (-60 dB: what counts as sounding)
  /**
   * what a sound is, in numbers a test can hold it to
   * @param {Float32Array} L @param {Float32Array} R @param {number} rate
   */
  function measure(L, R, rate) {
    const n = L.length,
      block = Math.round(rate / 20),
      mono = new Float32Array(n),
      two = (/** @type {number} */ x) => Math.round(x * 100) / 100;
    let peak = 0,
      broken = 0,
      over = 0,
      first = -1,
      last = -1,
      side = 0,
      mid = 0,
      sum = 0,
      loud = 0,
      away = 0;
    for (let i = 0; i < n; ++i) {
      const l = L[i] ?? 0,
        r = R[i] ?? 0;
      if (!Number.isFinite(l) || !Number.isFinite(r)) {
        ++broken;
        continue;
      }
      const a = Math.max(Math.abs(l), Math.abs(r));
      if (a > peak) peak = a;
      if (a >= 1) ++over;
      if (a > QUIET) {
        if (first < 0) first = i;
        last = i;
      }
      const m = (l + r) / 2;
      mono[i] = m;
      mid += m * m;
      side += ((l - r) * (l - r)) / 4;
      away += m;
    }
    // the level over the parts that sound, so a short sound with silence after it is not called quiet
    for (let at = 0; at < n; at += block) {
      let e = 0;
      for (let i = at; i < Math.min(n, at + block); ++i) {
        const l = L[i] ?? 0, r = R[i] ?? 0;
        if (Number.isFinite(l) && Number.isFinite(r)) e += (l * l + r * r) / 2;
      }
      e /= Math.min(block, n - at);
      if (e > QUIET * QUIET) {
        sum += e;
        ++loud;
      }
    }
    const db = (/** @type {number} */ e) => (e > 1e-12 ? two(10 * Math.log10(e)) : -120),
      s = spectrum(mono, rate);
    return {
      seconds: two(n / rate),
      silent: last < 0,
      broken,
      peak: Math.round(peak * 1e4) / 1e4,
      over,
      loudness: loud ? db(sum / loud) : -120,
      starts: first < 0 ? null : Math.round((first / rate) * 1000) / 1000,
      ends: last < 0 ? null : Math.round(((last + 1) / rate) * 1000) / 1000,
      centre: Math.round(s.centre),
      strongest: Math.round(s.strongest),
      low: two(s.low),
      high: two(s.high),
      width: mid + side ? two(side / (mid + side)) : 0,
      drift: Math.round((away / n) * 1e4) / 1e4,
    };
  }

  window.S88SplTest = {
    TRIES,
    STEPS,
    read,
    run,
    say,
    caseName,
    typed,
    again,
    use,
    bare,
    native,
    stop,
    measure,
    seedOf,
    MAKERS,
  };
})();
