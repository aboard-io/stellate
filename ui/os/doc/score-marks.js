// WHAT THE SIGNS IN A SCORE ASK FOR, whichever file they came from (musicxml.js reads them; tools/import_midi.mjs imports with
// the same reader). No files, no screen and no song. Times are in quarter notes. Defines window.S88ScoreMarks.
//   slurs()                    which notes come under a slur: { note(x) } is told each note as it is read
//   join(note)                 how a note is begun: 1 slurred from the one before, 2 a stroke or tongue of its own, 3 lifted off after
//   length(note)               how much of its written time it sounds
//   ornament(note, o)          a turn, trill or mordent as the notes it stands for
//   loudness(marks, end)       { at(t), hit(t), curve } from marks and hairpins: how loud, how much one note is leaned on
//   tempoWords(words, bars)    rit., accel. and a tempo as [{t, by}], and a fermata's wait: how fast against the tempo
//   phrases(parts, bars)       where the phrases begin; tunes(parts, phrases) who has the tune in each
(function (root) {
'use strict';
const X = /** @type {any} */ ({});
/** @typedef {{t: number, d: number, n: number, v: number, j?: number}} Note */
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));

// ======================================================================= slurs and how a note is begun
/** a part's slurs as its notes go by. A slur belongs to the voice it began in: another voice on the staff is not under it */
X.slurs = () => {
  const open = /** @type {Map<string, string>} */ (new Map());
  return {
    /** @param {{voice: string, start: string[], stop: string[]}} x the slurs that begin and end at a note
     *  @returns {boolean} whether it is slurred from the note before */
    note(x) {
      const under = [...open.values()].includes(x.voice);
      for (const k of x.stop) open.delete(k);
      for (const k of x.start) open.set(k, x.voice);
      return under;
    },
    /** nothing hangs over a double bar that is jumped from */
    shut() { open.clear(); }
  };
};
X.SLURRED = 1; X.STROKE = 2; X.LIFTED = 3;
/** @param {{under?: boolean, dot?: boolean, wedge?: boolean}} x */
X.join = x => x.under ? X.SLURRED : x.dot || x.wedge ? X.LIFTED : X.STROKE;
/** the share of its time a note sounds: a dot takes less off under a slur (one bow, the notes parted) @param {any} x */
X.length = x => {
  if (x.wedge) return 0.4;
  if (x.dot) return x.under || x.ten || x.slurs ? 0.82 : 0.6;
  return 1;
};

// ======================================================================= ornaments
const SHARPS = [5, 0, 7, 2, 9, 4, 11], WHITE = [0, 2, 4, 5, 7, 9, 11];
/** the seven notes of a key signature, as pitch classes @param {number} fifths */
const scaleOf = fifths => WHITE.map(p => {
  if (fifths > 0 && SHARPS.indexOf(p) < fifths) return (p + 1) % 12;
  if (fifths < 0 && SHARPS.slice().reverse().indexOf(p) < -fifths) return (p + 11) % 12;
  return p;
});
/** the next note of the key above (1) or below (-1), or as an accidental over the sign says */
const beside = (/** @type {number} */ n, /** @type {number} */ way, /** @type {number[]} */ scale) => {
  for (let k = 1; k <= 3; ++k) if (scale.includes((((n + way * k) % 12) + 12) % 12)) return n + way * k;
  return n + way * 2;
};
/** The notes an ornament stands for, all under one bow. `o`: fifths, the seconds a quarter note takes, above: whether a trill
 *  begins on the note over it, as it did until about 1800
 *  @param {any} x @param {{fifths: number, quarter: number, above?: boolean}} o @returns {any[]} */
X.ornament = (x, o) => {
  const scale = scaleOf(o.fifths), up = beside(x.n, 1, scale), down = beside(x.n, -1, scale), secs = x.d * o.quarter, sign = x.orn;
  /** @param {number[]} keys @param {number} each @param {number} from */
  const run = (keys, each, from) => keys.map((n, i) => ({ ...x, n, orn: undefined, at: from + i * each, d: each, under: i > 0 || x.under, start: false, stop: false, dot: false, soft: n !== x.n }));
  if (sign === 'trill') {
    const pairs = Math.floor(secs / 0.17); if (pairs < 1) return [x];
    const keys = Array.from({ length: pairs * 2 }, (_, i) => (i % 2 === 0) === !!o.above ? up : x.n);
    if (keys[keys.length - 1] !== x.n) keys.push(x.n);
    return run(keys, x.d / keys.length, x.at);
  }
  if (sign === 'mordent' || sign === 'prall') {
    const each = Math.min(x.d / 4, 0.085 / o.quarter), other = sign === 'prall' ? up : down;
    const [a, b, c] = run([x.n, other, x.n], each, x.at); return [a, b, { ...c, d: x.d - 2 * each, start: x.start }];
  }
  if (sign === 'turn' || sign === 'back turn') {
    // (after its note, where it is drawn between two notes: the note is held, and the turn leads on to the next)
    const four = sign === 'turn' ? [up, x.n, down, x.n] : [down, x.n, up, x.n], at = x.turnAt ?? x.at, left = x.at + x.d - at;
    const each = Math.min(left / 4, 0.14 / o.quarter), from = x.turnAt === undefined ? x.at : x.at + x.d - 4 * each;
    const turn = run(four, each, from);
    if (x.turnAt === undefined) { turn[3].d = x.d - 3 * each; turn[3].start = x.start; return turn; }
    turn[0].under = true; return [{ ...x, orn: undefined, d: from - x.at }, ...turn];
  }
  return [x];
};

// ======================================================================= loudness
const LEVEL = /** @type {Record<string, number>} */ ({ pppp: 28, ppp: 34, pp: 42, p: 54, mp: 66, mf: 78, f: 92, ff: 104, fff: 114, ffff: 120 });
const LEAN = /** @type {Record<string, number>} */ ({ sf: 18, sfz: 18, fz: 18, rf: 13, rfz: 13, sff: 24, sffz: 24, ffz: 24 });
// a note leaned on, and what follows it
const DROP = /** @type {Record<string, [string, string]>} */ ({ fp: ['f', 'p'], fzp: ['f', 'p'], sfp: ['f', 'p'], sfpp: ['f', 'pp'], ffp: ['ff', 'p'], fpp: ['f', 'pp'] });
X.LEVEL = LEVEL;
/** @param {{t: number, x: string, v?: number}[]} marks a level (v: as the file has it), a stress, '<' or '>' a hairpin and '!' its end, '<~' '>~' cresc. and dim. in words
 *  @param {number} [first] how loud it is before any mark */
X.loudness = (marks, first = 74) => {
  const list = marks.slice().sort((a, b) => a.t - b.t || (a.x === '!' ? -1 : b.x === '!' ? 1 : 0));
  const hits = /** @type {[number, number][]} */ ([]), curve = /** @type {[number, number][]} */ ([]);
  const levels = list.flatMap(({ t, x, v }) => LEVEL[x] ? [{ t, v: v || LEVEL[x] }] : DROP[x] ? [{ t, v: LEVEL[DROP[x][1]] }] : []);
  const start = levels[0] && levels[0].t < 1 ? levels[0].v : first;
  let base = start, now = start, open = /** @type {any} */ (null), eased = /** @type {any} */ (null);
  curve.push([-1e9, now]);
  // after a hairpin that arrives at no mark the music goes back, in eight beats, to where the last mark put it
  const ease = (/** @type {number} */ t) => {
    if (!eased) return;
    const k = clamp((t - eased.t) / 8, 0, 1); now = eased.v + (base - eased.v) * k;
    curve.push([Math.min(t, eased.t + 8), now]); eased = null;
  };
  // a hairpin goes to the mark at its end, if that is the way it points; else about a mark louder or softer
  const shut = (/** @type {number} */ t) => {
    if (!open) return;
    const { t: a, up } = open, next = levels.find(l => l.t >= t - 0.26 && l.t <= t + 1.01 && l.t > a);
    const lands = next && next.v !== now && next.v > now === up, aim = lands ? next.v - (up ? 4 : -4) : clamp(now + (up ? 14 : -14), Math.max(30, base - 22), Math.min(116, base + 22));
    curve.push([a, now], [t, aim]); now = aim; open = null; if (!lands) eased = { t, v: aim };
  };
  for (const { t, x, v } of list) {
    if (x === '!') { shut(t); continue; }
    if (x[0] === '<' || x[0] === '>') { shut(t); ease(t); open = { t, up: x[0] === '<', words: x[1] === '~' }; continue; }
    if (LEAN[x]) { hits.push([t, LEAN[x]]); continue; }
    if (!LEVEL[x] && !DROP[x]) continue;
    shut(open && open.words ? Math.min(t, open.t + 16) : t); ease(t);
    if (DROP[x]) hits.push([t, LEVEL[DROP[x][0]] - LEVEL[DROP[x][1]]]);
    now = base = DROP[x] ? LEVEL[DROP[x][1]] : v || LEVEL[x]; curve.push([t, curve[curve.length - 1][1]], [t, now]);
  }
  if (open) shut(open.t + 8);
  ease(Infinity);
  const at = (/** @type {number} */ t) => {
    let i = 0; while (i + 1 < curve.length && curve[i + 1][0] <= t + 1e-6) ++i;
    const a = curve[i], b = curve[i + 1]; if (!b || a[0] < -1e8 || b[0] - a[0] < 1e-6) return a[1];
    return b[1] === a[1] ? a[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
  };
  const hit = (/** @type {number} */ t) => hits.reduce((m, [q, v]) => Math.abs(q - t) < 0.04 ? Math.max(m, v) : m, 0);
  return { at, hit, curve: curve.filter(p => p[0] > -1e8) };
};
/** words that are a hairpin, or null @param {string} text */
X.swellWord = text => /\b(cresc|crescendo|augmentez|en augmentant)/i.test(text) ? '<~'
  : /\b(dim|dimin|decresc|diminuendo|morendo|perdendosi|calando|smorz)/i.test(text) ? '>~' : null;

// ======================================================================= time
const SLOWER = /\b(rit|ritard|ritardando|rall|rallentando|ralentir|calando|morendo|slentando|allarg)/i;
const FASTER = /\b(accel|accell|accelerando|string|stringendo|en serrant)/i, HELD = /\b(ritenuto|riten|retenu|retenir|meno mosso|sostenuto)/i;
const BACK = /\ba\s*tempo|tempo\s*(i\b|1|primo)|au mouv|\bmouv/i;
/** How fast against the tempo, step by step: a rit. slows until a tempo, the next tempo or three bars on; a fermata waits.
 *  @param {{t: number, text: string}[]} words @param {{t: number, d: number}[]} fermatas @param {number[]} news where a tempo is printed @param {number} end */
X.tempoWords = (words, fermatas, news, end) => {
  const out = /** @type {{t: number, by: number}[]} */ ([]), stops = words.filter(w => BACK.test(w.text)).map(w => w.t).concat(news, end).sort((a, b) => a - b);
  for (const w of words) {
    const slow = SLOWER.test(w.text), fast = FASTER.test(w.text), held = HELD.test(w.text); if (!slow && !fast && !held || BACK.test(w.text) && !slow) continue;
    const to = Math.min(stops.find(t => t > w.t + 0.1) ?? end, w.t + 12), aim = fast ? 1.15 : /molto|beaucoup|très/i.test(w.text) ? 0.68 : /poco|un peu/i.test(w.text) ? 0.87 : 0.78;
    if (held) out.push({ t: w.t, by: Math.max(aim, 0.85) });
    else for (let k = 0, n = Math.max(1, Math.round(to - w.t)); k < n; ++k) out.push({ t: w.t + (to - w.t) * k / n, by: 1 + (aim - 1) * (k + 1) / n });
    if (to < end - 0.01) out.push({ t: to, by: 1 });
  }
  for (const f of fermatas) {
    const now = out.filter(x => x.t <= f.t + 1e-6).pop()?.by ?? 1, stop = f.t + f.d;
    for (let i = out.length; i--;) if (out[i].t > f.t - 1e-6 && out[i].t < stop - 1e-6) out.splice(i, 1);
    out.push({ t: f.t, by: now * 0.7 }); if (stop < end - 0.01 && !out.some(x => Math.abs(x.t - stop) < 1e-6)) out.push({ t: stop, by: out.some(x => x.t > stop) || now === 1 ? 1 : now });
    out.sort((a, b) => a.t - b.t);
  }
  return out.sort((a, b) => a.t - b.t);
};

// ======================================================================= the music's shape, where nothing is printed
/** Where the phrases begin. A phrase wants to be four bars; it ends on a long note, before a rest, where a slur does, or at a
 *  double bar, and an upbeat belongs to what follows it. @param {{notes: Note[]}[]} parts @param {{t: number, len: number}[]} bars
 *  @param {number[]} [doubles] where double bars, repeats and headings are @returns {number[]} */
X.phrases = (parts, bars, doubles = []) => {
  const end = bars.length ? bars[bars.length - 1].t + bars[bars.length - 1].len : 0; if (!end) return [];
  const bar = bars.map(b => b.len).sort((a, b) => a - b)[bars.length >> 1], onsets = [...new Set(parts.flatMap(p => p.notes.map(x => Math.round(x.t * 48) / 48)))].sort((a, b) => a - b);
  const reach = parts.map(p => { let far = 0; return p.notes.slice().sort((a, b) => a.t - b.t).map(x => { const gap = x.t - far, last = far; far = Math.max(far, x.t + x.d); return { t: x.t, gap: last ? gap : 0, j: x.j, x }; }); });
  // how much each place sounds like a beginning
  const worth = new Map(onsets.map(t => [t, 0]));
  reach.forEach(list => {
    const typical = list.map(q => q.x.d).sort((a, b) => a - b)[list.length >> 1] || 1;
    list.forEach((q, i) => {
      const k = Math.round(q.t * 48) / 48; let s = 0; const was = list[i - 1];
      if (q.gap > 0.2) s += Math.min(1.5, q.gap); else if (was && was.x.d > typical * 1.8) s += 0.8;
      if (q.j === 1) s -= 1.2;
      worth.set(k, (worth.get(k) || 0) + s / parts.length);
    });
  });
  for (const t of doubles) for (const k of worth.keys()) if (Math.abs(k - t) < 0.01) worth.set(k, (worth.get(k) || 0) + 4);
  const want = bar * (bar < 2.6 ? 8 : 4), first = onsets[0] ?? 0, places = onsets.filter(t => t > first + 0.5);
  // the best way through: each phrase near its length, each beginning a good place
  const best = [{ t: first, cost: 0, from: -1 }];
  for (const t of [...places, end]) {
    let cost = Infinity, from = 0;
    for (let i = best.length; i--;) {
      const long = t - best[i].t; if (long > want * 2.6) break; if (long < want * 0.45 && t < end) continue;
      const c = best[i].cost + 3 * Math.abs(Math.log2(long / want)) + (Math.abs(long / want - Math.round(long / want * 2) / 2) < 0.02 ? 0 : 0.7);
      if (c < cost) { cost = c; from = i; }
    }
    if (cost < Infinity) best.push({ t, cost: cost - (t < end ? worth.get(t) || 0 : 0), from });
  }
  const out = /** @type {number[]} */ ([]); let i = best.length - 1; if (best[i].t < end) return [first];
  for (i = best[i].from; i >= 0; i = best[i].from) out.unshift(best[i].t);
  return out;
};
/** Who has the tune in each phrase: the part whose line is most like the tunes already heard, else the one marked to come out, else
 *  the highest that moves as a tune does. @param {{notes: Note[], solo?: number[]}[]} parts @param {number[]} starts @param {number} end @returns {number[]} */
X.tunes = (parts, starts, end) => {
  const known = /** @type {string[]} */ ([]);
  return starts.map((a, k) => {
    const b = starts[k + 1] ?? end, inside = parts.map(p => p.notes.filter(x => x.t >= a - 0.01 && x.t < b - 0.01).sort((x, y) => x.t - y.t || y.n - x.n).filter((x, i, l) => !i || x.t - l[i - 1].t > 0.02));
    const high = Math.max(...inside.map(l => l.length ? l.reduce((s, x) => s + x.n, 0) / l.length : 0));
    const print = inside.map(l => l.slice(1).map((x, i) => (((x.n - l[i].n) % 12) + 12) % 12 + ':' + Math.round((x.t - l[i].t) * 4)));
    const score = inside.map((l, i) => {
      if (l.length < 3) return -9;
      const runs = print[i].slice(2).map((_, q) => print[i].slice(q, q + 3).join()), old = runs.length ? runs.filter(r => known.includes(r)).length / runs.length : 0;
      const mean = l.reduce((s, x) => s + x.n, 0) / l.length, each = (b - a) / l.length, moves = new Set(l.map(x => x.n)).size / Math.min(8, l.length);
      const covers = l.reduce((s, x) => s + x.d, 0) / (b - a);
      return 3 * old - (high - mean) * 0.055 + Math.min(1, moves) + Math.min(1, covers) - (each < 0.3 ? 0.5 : 0) + (parts[i].solo || []).some(t => t >= a - 1 && t < b) * 1.5;
    });
    const who = score.indexOf(Math.max(...score));
    for (let q = 0; q + 2 < print[who].length; ++q) known.push(print[who].slice(q, q + 3).join());
    return who;
  });
};
/** a direction that asks its part to come out @param {string} text */
X.solo = text => /\b(solo|cantabile|cant\.|espress|dolce|en dehors|marcato il canto|expressif)/i.test(text);
root.S88ScoreMarks = X;
if (typeof module !== 'undefined') module.exports = X;
})(typeof window === 'undefined' ? globalThis : window);
