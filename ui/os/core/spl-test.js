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
  /** how many times a test FOR ANY is tried, and how far a failure is made simpler */
  const TRIES = 100,
    SIMPLER = 400;
  /**
   * the steps one case may take: enough for any library, and a loop with no end stops within a second or two
   */
  const STEPS = 20000000;
  const NOTHING = S88L10n.t('ui-spl-test-the-test-expects-nothing-say-what-error');
  const show = P.show,
    isList = Array.isArray;
  /** @param {any} x */ const isMap = x => x != null && typeof x === 'object' && !isList(x);
  /** @param {any} x */ const isNum = x => typeof x === 'number';

  // ---------------------------------------------------------------- the judge
  /** a value short enough to read in a report @param {any} v @param {number} [most] */
  const brief = (v, most = 300) => {
    const s = typeof v === 'string' ? JSON.stringify(v) : show(v);
    return s.length > most ? s.slice(0, most) + ' ... (' + s.length + ' letters)' : s;
  };
  /**
   * The first place two values differ, or null. close: how far apart two numbers may be.
   * @param {any} want @param {any} got @param {number} [close] @param {string} [at]
   * @returns {{ at: string, want: any, got: any } | null}
   */
  function differ(want, got, close = 0, at = '') {
    if (want === got || (want == null && got == null)) return null;
    if (isNum(want) && isNum(got)) {
      if (Number.isNaN(want) && Number.isNaN(got)) return null;
      return Math.abs(want - got) <= close ? null : { at, want, got };
    }
    if (isList(want) && isList(got)) {
      for (let i = 0; i < Math.min(want.length, got.length); ++i) {
        const d = differ(want[i], got[i], close, at + '[' + i + ']');
        if (d) return d;
      }
      if (want.length === got.length) return null;
      return { at: at + ' (how many)', want: want.length, got: got.length };
    }
    if (isMap(want) && isMap(got)) {
      for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) {
        const d = differ(want[k], got[k], close, at + '.' + k);
        if (d) return d;
      }
      return null;
    }
    return { at, want, got };
  }
  /**
   * a map that has at least these fields, all the way down
   * @param {any} part @param {any} whole @returns {boolean}
   */
  const within = (part, whole) =>
    isMap(part) && isMap(whole)
      ? Object.keys(part).every(k => within(part[k], whole[k]))
      : !differ(part, whole);

  const LETTERS = /** @type {Record<string, number>} */ ({ c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 });
  const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  /** a pitch as a number: 60, or "C4" (null: neither) @param {any} x */
  const pitchOf = x => {
    if (isNum(x)) return x;
    const m = /^([a-g])([#b]*)(-?\d+)$/i.exec(String(x));
    if (!m) return null;
    const bend = [...m[2]].reduce((n, c) => n + (c === '#' ? 1 : -1), 0);
    return LETTERS[m[1].toLowerCase()] + bend + 12 * (Number(m[3]) + 1);
  };
  /** @param {number | null} n */
  const pitchName = n =>
    n != null && Number.isInteger(n) && n >= 0 && n < 128
      ? NAMES[n % 12] + (Math.floor(n / 12) - 1)
      : String(n);
  /** notes as rows of [step, pitch, length, loudness], first to last and low to high; null: not notes
   * @param {any} xs @returns {number[][] | null} */
  const rowsOf = xs => {
    if (!isList(xs)) return null;
    const rows = xs.map(x =>
      isMap(x) ? [x.s, pitchOf(x.n), x.l, x.v] : isList(x) ? [x[0], pitchOf(x[1]), ...x.slice(2)] : null,
    );
    if (rows.some(r => !r || !isNum(r[0]) || !isNum(r[1]))) return null;
    return /** @type {number[][]} */ (rows).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  };
  /** @param {number[][]} rows @param {number} wide */
  const rowsText = (rows, wide) =>
    '[' +
    rows
      .map(r => {
        const row = r.slice(0, wide).map((x, i) => (i === 1 ? pitchName(x) : brief(x)));
        return '[' + row.join(', ') + ']';
      })
      .join(', ') +
    ']';

  /** the parts of a song two of its states differ in, as they are written in a script: tracks[2].level
   * @param {any} a @param {any} b @param {string} at @param {string[]} out */
  function changes(a, b, at, out) {
    if (out.length > 40 || !differ(a, b)) return out;
    const deep = (isList(a) && isList(b)) || (isMap(a) && isMap(b));
    if (!deep) {
      out.push(at);
      return out;
    }
    if (isList(a)) {
      if (a.length !== b.length) {
        out.push(at);
        return out;
      }
      a.forEach((x, i) => changes(x, b[i], at + '[' + i + ']', out));
      return out;
    }
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
      changes(a[k], b[k], at ? at + '.' + k : k, out);
    return out;
  }
  /** @param {string} part @param {string} path */
  const under = (part, path) =>
    path === part || (path.startsWith(part) && /^[.[]/.test(path.slice(part.length)));

  /** @param {any} v */ const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  /**
   * What is wrong, or null. want, got: what was expected and what came, in SPL's own words; note: what helps
   * to see why.
   * @param {any} m the EXPECT as read @param {any[]} v what its parts came to @param {any} error what it
   * failed with
   * @returns {{ want: string, got: string, note?: string } | null}
   */
  function wrong(m, v, error) {
    const [got, want] = v;
    if (m.how === 'fails') {
      const words = String(want);
      if (!error)
        return {
          want: S88L10n.t('ui-spl-test-it-fails-saying-value-error', { value: String(brief(words)) }),
          got: m.act ? S88L10n.t('ui-spl-test-the-command-ran-error') : S88L10n.t('ui-spl-test-it-gave-value-error', { value: String(brief(got)) }),
        };
      const said = String(error.message || error);
      return said.toLowerCase().includes(words.toLowerCase())
        ? null
        : { want: S88L10n.t('ui-spl-test-it-fails-saying-value-error', { value: String(brief(words)) }), got: S88L10n.t('ui-spl-test-it-failed-saying-value-error', { value: String(brief(said)) }) };
    }
    if (m.how === 'true') return got ? null : { want: S88L10n.t('ui-spl-test-something-that-holds-error'), got: brief(got) };
    if (m.how === 'cmp') return compares(m.o, got, want);
    if (m.how === 'is') {
      const d = differ(want, got);
      if (m.not) return d ? null : { want: S88L10n.t('ui-spl-test-anything-but-value-error', { value: String(brief(want)) }), got: S88L10n.t('ui-spl-test-just-that-error') };
      if (!d) return null;
      const close = isNum(d.want) && isNum(d.got) && Math.abs(d.want - d.got) < 1e-6;
      return {
        want: brief(want),
        got: brief(got),
        note: [place(d), close ? 'for numbers this close, say near' : ''].filter(Boolean).join('; '),
      };
    }
    if (m.how === 'near') {
      const far = v[2] == null ? 0.001 : v[2],
        d = differ(want, got, far);
      return d ? { want: S88L10n.t('ui-spl-test-value-within-far-error', { value: String(brief(want)), far: String(far) }), got: brief(got), note: place(d) } : null;
    }
    if (m.how === 'between') {
      if (!isNum(got)) return { want: S88L10n.t('ui-spl-test-a-number-error'), got: brief(got) };
      return got >= want && got <= v[2]
        ? null
        : { want: S88L10n.t('ui-spl-test-from-value-to-value2-error', { value: String(brief(want)), value2: String(brief(v[2])) }), got: brief(got) };
    }
    if (m.how === 'has') {
      if (has(got, want)) return null;
      if (!isMap(got) || !isMap(want)) return { want: S88L10n.t('ui-spl-test-it-has-value-error', { value: String(brief(want)) }), got: brief(got) };
      // (of a big map, only the fields asked about that are not so)
      const off = Object.keys(want).filter(k => !within(want[k], got[k]));
      const only = (/** @type {any} */ x) => Object.fromEntries(off.map(k => [k, x[k] ?? null]));
      return { want: S88L10n.t('ui-spl-test-it-has-value-error', { value: String(brief(only(want))) }), got: brief(only(got)) };
    }
    if (m.how === 'plays') return plays(got, want);
    if (m.how === 'repeats') return repeats(got, want);
    return null;
  }
  /** @param {{ at: string, want: any, got: any }} d */
  const place = d =>
    d.at
      ? 'at ' + d.at.replace(/^\./, '') + ': wanted ' + brief(d.want, 80) + ', got ' + brief(d.got, 80)
      : '';
  /** @param {string} o @param {any} a @param {any} b */
  function compares(o, a, b) {
    if (o === '==' || o === '!=') {
      const same = a === b || (a == null && b == null);
      if (same === (o === '==')) return null;
      // (== asks whether two lists are one list; IS looks inside them)
      const note =
        o === '==' && !differ(a, b) ? 'they hold the same, but are not one and the same: say is' : undefined;
      return { want: o === '==' ? brief(b) : S88L10n.t('ui-spl-test-anything-but-value-error', { value: String(brief(b)) }), got: brief(a), note };
    }
    const alike = (isNum(a) && isNum(b)) || (typeof a === 'string' && typeof b === 'string');
    if (!alike) return { want: S88L10n.t('ui-spl-test-two-numbers-or-two-texts-error'), got: S88L10n.t('ui-spl-test-value-and-value2-error', { value: String(brief(a)), value2: String(brief(b)) }) };
    const holds = o === '<' ? a < b : o === '<=' ? a <= b : o === '>' ? a > b : a >= b;
    return holds ? null : { want: o + ' ' + brief(b), got: brief(a) };
  }
  /** @param {any} xs @param {any} x */
  const has = (xs, x) =>
    typeof xs === 'string'
      ? xs.includes(String(x))
      : isList(xs)
        ? xs.some(y => within(x, y))
        : isMap(xs)
          ? isMap(x)
            ? within(x, xs)
            : Object.hasOwn(xs, String(x))
          : false;
  /** @param {any} got @param {any} want */
  function plays(got, want) {
    if (typeof want === 'string') {
      const names = want.split(/[\s|,]+/).filter(Boolean),
        wanted = names.map(pitchOf);
      const odd = names[wanted.indexOf(null)];
      if (odd) return { want: S88L10n.t('ui-spl-test-the-names-of-pitches-as-c4-error'), got: brief(odd) };
      const flat = isList(got) && got.every(x => pitchOf(x) != null),
        rows = flat ? null : rowsOf(got);
      if (!flat && !rows) return { want: S88L10n.t('ui-spl-test-notes-or-pitches-error'), got: brief(got) };
      const heard = flat ? got.map(pitchOf) : (rows || []).map(r => r[1]);
      if (!differ(wanted, heard)) return null;
      return {
        want: wanted.map(n => pitchName(/** @type {number} */ (n))).join(' '),
        got: heard.map(pitchName).join(' ') || 'nothing',
      };
    }
    const rows = rowsOf(got),
      wanted = rowsOf(want);
    if (!wanted) return { want: S88L10n.t('ui-spl-test-rows-of-step-pitch-length-or-error'), got: brief(want) };
    if (!rows) return { want: 'notes', got: brief(got) };
    // (only as much of each note as the rows say: [step, pitch] leaves lengths and loudness alone)
    const wide = Math.max(2, ...wanted.map(r => r.length)),
      cut = rows.map((r, i) => r.slice(0, (wanted[i] || []).length || wide));
    const d = differ(wanted, cut, 1e-6);
    return d ? { want: rowsText(wanted, wide), got: rowsText(rows, wide) } : null;
  }
  /** @param {any} xs @param {any} n */
  function repeats(xs, n) {
    if (!isNum(n) || !(n > 0)) return { want: S88L10n.t('ui-spl-test-a-number-of-steps-over-0-error'), got: brief(n) };
    const notes = isList(xs) && xs.length > 0 && xs.every(isMap) ? rowsOf(xs) : null;
    if (notes) {
      /** @type {Map<number, string[]>} */ const bars = new Map();
      for (const [s, ...rest] of notes) {
        const k = Math.floor(s / n);
        bars.set(k, [...(bars.get(k) || []), [s - k * n, ...rest].join(' ')]);
      }
      const last = Math.max(...bars.keys()),
        first = (bars.get(0) || []).join(', ');
      if (last < 1) return { want: S88L10n.t('ui-spl-test-more-than-one-time-round-of-error', { n: String(n) }), got: 'one' };
      for (let k = 1; k <= last; ++k)
        if ((bars.get(k) || []).join(', ') !== first)
          return {
            want: S88L10n.t('ui-spl-test-the-same-every-n-steps-error', { n: String(n) }),
            got: S88L10n.t('ui-spl-test-the-time-round-from-step-value-error', { value: String(k * n) }),
          };
      return null;
    }
    if (!isList(xs) && typeof xs !== 'string') return { want: S88L10n.t('ui-spl-test-a-list-a-text-or-notes-error'), got: brief(xs) };
    if (xs.length <= n) return { want: S88L10n.t('ui-spl-test-more-than-n-of-them-error', { n: String(n) }), got: String(xs.length) };
    for (let i = n; i < xs.length; ++i)
      if (differ(xs[i - n], xs[i]))
        return {
          want: S88L10n.t('ui-spl-test-the-same-every-n-error', { n: String(n) }),
          got:
            S88L10n.t('ui-spl-test-place-i-has-value-place-value2-error', { i: String(i), value: String(brief(xs[i], 60)), value2: String((i - n)), value22: String(brief(xs[i - n], 60)) }),
        };
    return null;
  }

  /** the song before, after, undone and done again: only the parts named may differ, and each of them must
   * @param {any} R @param {any} m @param {any[]} v @param {any} was */
  function changed(R, m, v, was) {
    const h = R.h,
      now = clone(h.song()),
      moved = changes(was.song, now, '', []),
      parts = v.slice(1).map(String);
    const wanted = parts.length ? parts.join(', ') : 'nothing';
    const extra = moved.filter(p => !parts.some(q => under(q, p))),
      missed = parts.filter(q => !moved.some(p => under(q, p)));
    if (extra.length)
      return {
        want: S88L10n.t('ui-spl-test-only-wanted-changes-error', { wanted: String(wanted) }),
        got: S88L10n.t('ui-spl-test-value-value2-yes-and-more-no-error', { value: String(extra.slice(0, 6).join(', ')), value2: (extra.length > 6) ? 'yes' : 'no' }),
      };
    if (missed.length) return { want: S88L10n.t('ui-spl-test-wanted-changes-error', { wanted: String(wanted) }), got: S88L10n.t('ui-spl-test-value-stayed-as-it-was-error', { value: String(missed.join(', ')) }) };
    if (!h.past || !moved.length) return null;
    const steps = h.past.mark() - was.mark;
    h.past.back(was.mark);
    const left = changes(was.song, clone(h.song()), '', []);
    if (left.length)
      return { want: S88L10n.t('ui-spl-test-undo-gives-the-song-back-error'), got: S88L10n.t('ui-spl-test-value-stayed-changed-error', { value: String(left.slice(0, 6).join(', ')) }) };
    h.past.forward(steps);
    const again = changes(now, clone(h.song()), '', []);
    return again.length
      ? { want: S88L10n.t('ui-spl-test-redo-makes-the-change-again-error'), got: S88L10n.t('ui-spl-test-value-came-out-another-way-error', { value: String(again.slice(0, 6).join(', ')) }) }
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
      const e = new Error(S88L10n.t('ui-spl-test-expected-want-got-got-value-error', { want: String(w.want), got: String(w.got), value: String(w.note ? ' (' + w.note + ')' : '') }));
      throw Object.assign(e, { line: L, explicit: true, expect: w });
    },
  };
  P.judge(judge);

  // ---------------------------------------------------------------- values made up: any_int(0, 127) and the
  // rest A maker is a plain map ({any: "int", from: 0, to: 127}), so a script can hold one, print one and
  // put one in another. What is drawn is kept as a tree beside its value, so that a failure can be made
  // simpler step by step: nearer to nought, fewer in the list, earlier among the choices.
  /** @typedef {{ g: any, raw: any, value: any }} Drawn */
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
  /** @param {any} g */ const isMaker = g => isMap(g) && KINDS.has(g.any);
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
  /** the maker a shorthand stands for @param {any} g */
  const plain = g =>
    isList(g) && g.some(isMaker)
      ? { any: 'row', of: g }
      : !isMap(g)
        ? g
        : g.any === 'pitch'
          ? { any: 'int', from: 0, to: 127, home: 60 }
          : g.any === 'flag'
            ? { any: 'of', of: [false, true] }
            : g.any === 'notes'
              ? { any: 'list', of: NOTE, most: g.most }
              : g;
  /** where a number is at its simplest: nought, or the end of its reach nearest to it @param {any} g */
  const homeOf = g => Math.min(g.to, Math.max(g.from, g.home || 0));

  /**
   * @param {any} asked
   * @param {() => number} rnd @param {(f: any, a: any[]) => any} call @returns {Drawn}
   */
  function draw(asked, rnd, call) {
    const g = plain(asked);
    if (!isMaker(g)) return { g: null, raw: g, value: P.copy(g) };
    if (g.any === 'int' || g.any === 'number') {
      // (one in five stands at an edge or at home: where mistakes are)
      const edge = rnd() < 0.2 ? [g.from, g.to, homeOf(g)][Math.floor(rnd() * 3)] : null;
      const x =
        g.any === 'int'
          ? g.from + Math.floor(rnd() * (g.to - g.from + 1))
          : g.from + rnd() * (g.to - g.from);
      return leaf(g, edge ?? x);
    }
    if (g.any === 'of') return leaf(g, Math.floor(rnd() * g.of.length));
    if (g.any === 'text')
      return leaf(
        g,
        Array.from({ length: Math.floor(rnd() * (g.most + 1)) }, () => 32 + Math.floor(rnd() * 95)),
      );
    if (g.any === 'list')
      return whole(
        g,
        Array.from({ length: Math.floor(rnd() * (g.most + 1)) }, () => draw(g.of, rnd, call)),
        call,
      );
    if (g.any === 'map')
      return whole(
        g,
        Object.keys(g.of).map(k => draw(g.of[k], rnd, call)),
        call,
      );
    // (a list with makers in it: a row, each of its places drawn)
    if (g.any === 'row')
      return whole(
        g,
        g.of.map((/** @type {any} */ x) => draw(x, rnd, call)),
        call,
      );
    return whole(g, [draw(g.of, rnd, call)], call);
  }
  /** @param {any} g @param {any} raw @returns {Drawn} */
  const leaf = (g, raw) => ({
    g,
    raw,
    value: g.any === 'of' ? P.copy(g.of[raw]) : g.any === 'text' ? String.fromCharCode(...raw) : raw,
  });
  /**
   * a value made of others
   * @param {any} g @param {Drawn[]} raw @param {(f: any, a: any[]) => any} call @returns {Drawn}
   */
  const whole = (g, raw, call) => {
    const values = raw.map(d => P.copy(d.value));
    const value =
      g.any === 'list' || g.any === 'row'
        ? values
        : g.any === 'map'
          ? Object.fromEntries(Object.keys(g.of).map((k, i) => [k, values[i]]))
          : call(g.by, values);
    return { g, raw, value };
  };
  /**
   * the same thing, simpler: the simplest first
   * @param {Drawn} d @param {(f: any, a: any[]) => any} call @returns {Drawn[]}
   */
  function simpler(d, call) {
    const { g, raw } = d;
    if (!g) return [];
    if (g.any === 'int' || g.any === 'number') {
      const home = homeOf(g),
        out = [home];
      if (g.any === 'number' && raw !== Math.trunc(raw)) out.push(Math.trunc(raw));
      for (let gap = (raw - home) / 2; Math.abs(gap) >= (g.any === 'int' ? 1 : 1e-3); gap /= 2)
        out.push(g.any === 'int' ? raw - Math.trunc(gap) : raw - gap);
      if (g.any === 'int') out.push(raw - Math.sign(raw - home));
      return [...new Set(out)]
        .filter(x => x !== raw && x >= g.from && x <= g.to && Math.abs(x - home) < Math.abs(raw - home))
        .map(x => leaf(g, x));
    }
    if (g.any === 'of')
      return [0, raw >> 1, raw - 1]
        .filter((x, i, all) => x >= 0 && x < raw && all.indexOf(x) === i)
        .map(x => leaf(g, x));
    const text = g.any === 'text',
      put = (/** @type {any[]} */ r) => (text ? leaf(g, r) : whole(g, r, call)),
      out = [];
    if (text || g.any === 'list')
      for (let n = raw.length; n > 0; n = Math.floor(n / 2))
        for (let at = 0; at < raw.length; at += n)
          out.push(
            put(raw.filter((/** @type {any} */ _x, /** @type {number} */ i) => i < at || i >= at + n)),
          );
    if (!text)
      raw.forEach((/** @type {Drawn} */ x, /** @type {number} */ i) => {
        for (const y of simpler(x, call))
          out.push(put(raw.map((/** @type {Drawn} */ z, /** @type {number} */ j) => (j === i ? y : z))));
      });
    return out;
  }

  /**
   * a function of the tests' own, as a script calls it
   * @param {string} names @param {(line: number, ...a: any[]) => any} f @param {boolean} [waits]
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
    run: (/** @type {any} */ _R, /** @type {number} */ line, /** @type {any[]} */ ...a) =>
      f(line, ...a.map(x => (x && x.absent === true ? null : x))),
    waits: !!waits,
  });
  /** @param {number} line @param {string} why @returns {never} */
  const stop = (line, why) => {
    throw Object.assign(new Error(why), { line, explicit: true });
  };
  /** @param {number} l @param {any} from @param {any} to @param {string} any */
  const reach = (l, from, to, any) =>
    isNum(from) && isNum(to) && from <= to
      ? { any, from, to }
      : stop(l, S88L10n.t('ui-spl-test-any-any-wants-two-numbers-the-error', { any: String(any) }));
  /** @param {number} l @param {any} n @param {number} most */
  const upTo = (l, n, most) =>
    n == null
      ? most
      : isNum(n) && n >= 0 && n <= 4096
        ? Math.floor(n)
        : stop(l, S88L10n.t('ui-spl-test-at-most-how-many-0-to-error'));
  /** @type {Record<string, SplNative>} */
  const MAKERS = {
    any_int: native('from to', (l, a, b) => reach(l, Math.ceil(a), Math.floor(b), 'int')),
    any_number: native('from to', (l, a, b) => reach(l, a, b, 'number')),
    any_pitch: native('', () => ({ any: 'pitch' })),
    any_flag: native('', () => ({ any: 'flag' })),
    any_of: native('choices', (l, xs) =>
      isList(xs) && xs.length ? { any: 'of', of: xs } : stop(l, S88L10n.t('ui-spl-test-any-of-wants-a-list-with-error')),
    ),
    any_list: native('of most=', (l, of, n) => ({ any: 'list', of, most: upTo(l, n, 12) })),
    any_text: native('most=', (l, n) => ({ any: 'text', most: upTo(l, n, 16) })),
    any_notes: native('most=', (l, n) => ({ any: 'notes', most: upTo(l, n, 12) })),
    any_map: native('of', (l, of) =>
      isMap(of) ? { any: 'map', of } : stop(l, S88L10n.t('ui-spl-test-any-map-wants-a-map-of-error')),
    ),
    any_made: native('of by', (l, of, by) => ({ any: 'made', of, by })),
    // a function given its values as a list, for what holds for functions that take one, two or nine
    call_with: {
      ...native('f values', () => null),
      run: (
        /** @type {any} */ R,
        /** @type {number} */ l,
        /** @type {any} */ f,
        /** @type {any} */ values,
      ) =>
        isList(values) ? P.callValue(R, l, f, values) : stop(l, S88L10n.t('ui-spl-test-call-with-wants-a-function-and-error')),
    },
    // the same for a function that runs commands, which call() refuses: by its name, "library::function"
    run_with: {
      ...native('name values', () => null, true),
      run: async (
        /** @type {any} */ R,
        /** @type {number} */ l,
        /** @type {any} */ f,
        /** @type {any} */ values,
      ) => {
        if (!isList(values)) return stop(l, S88L10n.t('ui-spl-test-run-with-wants-a-name-and-error'));
        if (R.N[f] === undefined) return stop(l, S88L10n.t('ui-spl-test-no-function-f-error', { f: String(f) }));
        if (values.length !== R.N[f]) return stop(l, S88L10n.t('ui-spl-test-f-takes-f2-error', { f: String(f), f2: String(R.N[f]) }));
        return R.F[f](R, l, ...values);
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
      bad({ line: top.line, error: top.error });
      return done();
    }
    if (!body.ok) {
      bad({ line: body.line, error: body.error, source: lineOf(file.src, body.line || 0) });
      return done();
    }
    /** @type {SplGiven | null} */ let given;
    try {
      given = P.given(test, known);
    } catch (e) {
      bad({ error: /** @type {Error} */ (e).message, source: lineOf(file.src, test.line) });
      return done();
    }
    const natives = { ...MAKERS, ...env.natives };
    /** the file's lines, then some more @param {any[]} more @param {any} extra @returns {SplProgram} */
    const program = (more, extra) => ({
      ok: true,
      src: file.src,
      prog: [...(top.prog || []), ...more],
      defs: { ...known, ...(extra.defs || {}) },
      uses: [...(top.uses || []), ...(extra.uses || [])],
      imports: [...(top.imports || []), ...(extra.imports || [])],
    });
    /** @param {any[]} more @param {any} extra @param {SplSession} sess */
    const go = async (more, extra, sess) => {
      env.begin();
      const host = {
        ...env.host,
        natives,
        file: opts.file,
        steps: STEPS,
        touch: (/** @type {string} */ f) => env.touch?.(f),
        expected: () => {
          res.expects++;
        },
      };
      return P.run(program(more, extra), host, sess);
    };
    const fresh = () => ({ ...session(opts.sess), strict: !opts.sess });

    /** @type {(targets: any, values: any[]) => { lets: any[], inputs: Record<string, any> }} */
    const named = (targets, values) => {
      /** @type {Record<string, any>} */ const inputs = {};
      targets.forEach((/** @type {string | string[]} */ to, /** @type {number} */ i) => {
        if (isList(to))
          to.forEach((n, j) => {
            inputs[n] = isList(values[i]) ? (values[i][j] ?? null) : null;
          });
        else inputs[to] = values[i];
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
    /** one case: what went wrong, or null @param {any[]} lets @returns {Promise<SplTestFailure | null>} */
    const one = async lets => {
      const before = res.expects,
        r = await go([...lets, ...(body.prog || [])], body, fresh());
      // (one of the values made up may leave nothing to say, an empty list with no notes to look at: one
      // that does is enough)
      if (r.ok && (res.expects > before || loose)) return null;
      if (r.ok) return { line: test.line, error: NOTHING, source: '', out: r.out };
      // (a mistake in a library is told at the line of the test that led to it: the stack says the rest)
      const mine = (r.frames || []).find(
        (/** @type {any} */ f) =>
          !f.file || f.file === '<script>' || f.file === env.host.file || f.file === opts.file,
      );
      const line = mine?.line || r.line || test.line,
        late = /MORE THAN \d+ STEPS/.test(r.error || '');
      return {
        line,
        error: late ? S88L10n.t('ui-spl-test-it-did-not-end-error-error', { error: String(r.error) }) : r.error || '',
        source: lineOf(file.src, line),
        out: r.out,
        expect: r.expect,
        stack: (r.frames || []).length > 1 ? r.stack : undefined,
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
      lists = await go(given.prog, given, sess);
    if (!lists.ok) {
      bad({
        line: lists.line,
        error: lists.error,
        source: lineOf(file.src, lists.line || test.line),
        out: lists.out,
      });
      return done();
    }
    const sources = sess.vars.get('(given)'),
      call = lists.call || (() => null);
    if (!sources.some(isMaker)) {
      if (sources.some((/** @type {any} */ xs) => !isList(xs))) {
        bad({ error: S88L10n.t('ui-spl-test-for-wants-a-list-or-one-error'), source: lineOf(file.src, test.line) });
        return done();
      }
      // (every row of the first list with every row of the next)
      /** @type {any[][]} */ const rows = sources.reduce(
        (/** @type {any[][]} */ all, /** @type {any[]} */ xs) => all.flatMap(a => xs.map(x => [...a, x])),
        [[]],
      );
      res.of = rows.length;
      if (!rows.length)
        bad({
          error: S88L10n.t('ui-spl-test-the-list-it-goes-over-is-error'),
          source: lineOf(file.src, test.line),
        });
      const from = opts.from || 0,
        to = Math.min(rows.length, opts.to ?? rows.length);
      for (let i = from; i < to; ++i) {
        const { lets, inputs } = named(given.targets, rows[i]),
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
    const makers = sources.map((/** @type {any} */ g) => (isMaker(g) ? g : { any: 'of', of: g }));
    for (let i = 0; i < tries; ++i) {
      const rnd = chance(seed + Math.imul(i, 0x9e3779b1));
      let drawn = /** @type {Drawn[]} */ (makers.map((/** @type {any} */ g) => draw(g, rnd, call))),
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
        for (let k = 0; k < drawn.length && !found; ++k)
          for (const s of simpler(drawn[k], call)) {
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
      const { inputs } = named(
        given.targets,
        drawn.map(d => d.value),
      );
      bad({ ...f, inputs, first: differ(first, inputs) ? first : undefined, seed, at: i });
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
   * @param {string} name @param {Record<string, any>} inputs
   */
  const caseName = (name, inputs) => {
    const said = name.replace(/\{(\w+)\}/g, (all, k) =>
      Object.hasOwn(inputs, k) ? (typeof inputs[k] === 'string' ? inputs[k] : brief(inputs[k], 60)) : all,
    );
    return said !== name ? said : name + ' (' + givenText(inputs) + ')';
  };
  /** @param {Record<string, any>} inputs */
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
   */
  const bare = (/** @type {SplHost} */ host) =>
    /** @type {SplTestEnv} */ ({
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
    const said = [];
    let failed = null;
    try {
      for (const t of file.tests) {
        sess.tests.set(t.name, src);
        const one = await run(file, t, env, { sess });
        said.push(...say(one, '-'));
        if (!one.ok) failed = failed || one.failures[0];
      }
    } finally {
      env.end?.();
    }
    if (!failed) return { ...r, out: r.out.concat(said) };
    return { ...r, ok: false, error: said.join('\n'), line: failed.line };
  }

  /**
   * the tests typed in a session, run again: all of them, or those whose names have these words
   * @param {string} words @param {SplHost} host @param {SplSession} sess
   */
  async function again(words, host, sess) {
    const want = String(words || '').toLowerCase();
    const mine = [...(sess.tests || [])].filter(([name]) => name.toLowerCase().includes(want));
    const out = /** @type {string[]} */ ([]);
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
          const t = re[i];
          re[i] = re[j];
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
              tr = re[q] * cr - im[q] * ci,
              ti = re[q] * ci + im[q] * cr;
            re[q] = re[p] - tr;
            im[q] = im[p] - ti;
            re[p] += tr;
            im[p] += ti;
            const nr = cr * wr - ci * wi;
            ci = cr * wi + ci * wr;
            cr = nr;
          }
      }
      for (let i = 1; i < half; ++i) power[i] += re[i] * re[i] + im[i] * im[i];
    }
    const hz = rate / N;
    let all = 0,
      sum = 0,
      top = 0,
      low = 0,
      high = 0;
    for (let i = 1; i < half; ++i) {
      all += power[i];
      sum += power[i] * i * hz;
      if (power[i] > power[top]) top = i;
      if (i * hz < 250) low += power[i];
      if (i * hz > 4000) high += power[i];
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
      const l = L[i],
        r = R[i];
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
      mono[i] = (l + r) / 2;
      mid += mono[i] * mono[i];
      side += ((l - r) * (l - r)) / 4;
      away += mono[i];
    }
    // the level over the parts that sound, so a short sound with silence after it is not called quiet
    for (let at = 0; at < n; at += block) {
      let e = 0;
      for (let i = at; i < Math.min(n, at + block); ++i)
        if (Number.isFinite(L[i]) && Number.isFinite(R[i])) e += (L[i] * L[i] + R[i] * R[i]) / 2;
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
