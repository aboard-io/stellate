// PURL (docs/UNRULY.md): knitting. A tune is cast on, a note to a stitch, and every row works the loops of the row under it. Knit says the
// note again. Purl says it from the back of the cloth, upside down. A slipped stitch is not worked, so the note before it lasts. Yarn over is a
// hole, and the loop that is made in it is a new note. Two together are a chord. A cable crosses two loops, and they stay crossed: a tune
// that is cabled comes home when the cable does. Knitted flat, every other row is worked backwards. A dropped stitch runs down as a ladder
// until it is picked up.
// The state: { cast: [a step of the scale, or null for none], chart: ['kkpp', ...] what each stitch is, over and over, gauge: steps to a stitch,
//   flat: 1 for there and back, 0 for round and round, lean: how far the chart moves over in each row, climb: steps up with each repeat,
//   yarns: how many colours, stripe: rows of each, ladders: [{ c, from, to: a row, or -1 while it still runs }] }
// Film: { rows: [{ r, back, yarn, cells: [{ c, kind, t, d: its loop or null, ladder }] }], w, h, gauge }
(function (root) {
'use strict';
if (!root.S88SeqKit && typeof require !== 'undefined') require('./seq-kit.js');
const K = root.S88SeqKit, { hash, whole, mod } = K;
/** @param {string} id @param {Record<string, string | number>} [o] */
const msg = (id, o) => (o ? root.S88L10n.t(id, o) : root.S88L10n.t(id));
/** @param {unknown} o @param {string} k @returns {unknown} */
const prop = (o, k) => (o && typeof o === 'object' && k in o ? Reflect.get(o, k) : undefined);
const KINDS = 'kpsotc', WIDE = 16, HIGH = 21, LADDERS = 8, ROWS = 99999, YARN = [0, 7, -7];
/** @type {Record<string, string>} */
const NAMES = { k: 'purl-k', p: 'purl-p', s: 'purl-s', o: 'purl-o', t: 'purl-t', c: 'purl-c' };
/** @typedef {{ c: number, from: number, to: number }} Ladder
 * @typedef {SeqBaseState & { gauge: number, flat: number, lean: number, climb: number, yarns: number, stripe: number, cast: (number | null)[], chart: string[], ladders: Ladder[] }} PurlState */
// <spl purl> made by tools/content.mjs from ui/spl/rooms/purl.spl: change it there
const PRESETS = [
  { id: 'cable', say: 'purl-p-cable', make: () => ({ seed: 4, cast: [0, 4, 7, 9, 7, 4, 2, 4], chart: ['kkkkpkkp', 'kckkpkkp', 'kkkkpkkp', 'kkckpkop'], gauge: 2, flat: 0, lean: 0, climb: 0, yarns: 1, stripe: 2 }) },
  { id: 'rib', say: 'purl-p-rib', make: () => ({ seed: 1, cast: [0, 0, 4, 0, 7, 4, 0, 9, 7, 4, 2, 4], chart: ['kkpp', 'kkpp', 'kspp', 'kkpc'], gauge: 1, flat: 0, lean: 1, climb: 0, yarns: 2, stripe: 4 }) },
  { id: 'lace', say: 'purl-p-lace', make: () => ({ seed: 16, cast: [0, 7, 4, 9, 11, 7, 14, 9], chart: ['koksk', 'kkoks', 'sktko', 'kokks'], gauge: 2, flat: 1, lean: 1, climb: 1, yarns: 2, stripe: 3 }) },
  { id: 'moss', say: 'purl-p-moss', make: () => ({ seed: 30, cast: [0, 2, 4, 7, 9, 7, 4], chart: ['kp', 'pk', 'kp', 'pc'], gauge: 1, flat: 1, lean: 0, climb: 2, yarns: 3, stripe: 2 }) },
];
// </spl>
/** @param {unknown} l @returns {string[]} */
const chartOf = l => { const q = (Array.isArray(l) ? l : []).slice(0, 8).map(r => [...String(r)].filter(c => KINDS.includes(c)).join('').slice(0, WIDE)).filter(Boolean); if (!q.length) return ['k']; const w = Math.max(...q.map(r => r.length)); return q.map(r => r.padEnd(w, 'k')); };
/** what is worked at row r, column c @param {PurlState} s @param {number} r @param {number} c */
const kindAt = (s, r, c) => { const row = s.chart[r % s.chart.length] || 'k'; return row[mod(c - s.lean * r, row.length)] || 'k'; };
/** @param {PurlState} s @param {number} r @param {number} c */
const laddered = (s, r, c) => s.ladders.some(q => q.c === c && r >= q.from && (q.to < 0 || r < q.to));
/** @param {PurlState} s @param {SeqEnv} e @param {number} from @param {number} len */
function run(s, e, from, len) {
  const W = s.cast.length, g = s.gauge, start = from * e.span, end = start + len, L = s.cast.slice();
  /** @type {SeqNote[]} */
  const notes = [];
  /** @type {{ r: number, back: boolean, yarn: number, cells: { c: number, kind: string, t: number, d: number | null, ladder: boolean, under: boolean, to: number, plays: boolean }[] }[]} */
  const rows = [];
  /** @type {number[]} */
  const lane = new Array(len).fill(0);
  const mid = (() => { const l = s.cast.filter(d => d != null); return l.length ? Math.round((Math.min(...l) + Math.max(...l)) / 2) : 0; })();
  /** @type {SeqNote | null} */
  let held = null;
  for (let r = 0; r * W * g < end; ++r) {
    const back = !!s.flat && r % 2 === 1, yarn = Math.floor(r / s.stripe) % s.yarns, shift = (YARN[yarn] ?? 0) + s.climb * (Math.floor(r / s.chart.length) % 4);
    /** @type {{ c: number, kind: string, t: number, d: number | null, ladder: boolean, under: boolean, to: number, plays: boolean }[]} */
    const cells = [];
    let taken = -1, over = -1, open = 0;
    for (let k = 0; k < W; ++k) {
      const c = back ? W - 1 - k : k, at = (r * W + k) * g - start, kind = kindAt(s, r, c), next = back ? c - 1 : c + 1, ladder = laddered(s, r, c), under = c === taken || (c === over && kind === 'k'), v = s.loud * (k === 0 ? 1.12 : mod(at, e.beat) === 0 ? 1.02 : .88);
      /** @type {[number, number, number][]} */
      const beat = [];
      if (ladder || c === taken) { if (ladder) ++open; } else if (kind === 'o') { ++open; const a = L[mod(c - 1, W)] ?? null, b = L[mod(c + 1, W)] ?? null; L[c] = a == null ? b : b == null ? a : Math.round((a + b) / 2) + (hash(s.seed, r, c) < .5 ? 0 : 1); }
      else if (kind === 's') { if (held) held.l += g; }
      else if (L[c] != null) {
        if (kind === 'c' && next >= 0 && next < W) { const q = L[c] ?? null; L[c] = L[next] ?? null; L[next] = q; over = next; }
        const d = L[c]; if (d != null) {
          /** @type {[number, number, number]} */
          const first = kind === 'p' ? [2 * mid - d, .72, .55] : [d, kind === 'c' ? 1.15 : 1, .92];
          beat.push(first);
          const dn = next >= 0 && next < W ? L[next] : null;
          if (kind === 't' && dn != null) { beat.push([dn, .9, 1.9]); first[2] = 1.9; taken = next; }
        }
      }
      for (const [d, f, long] of beat) { const q = { s: at, n: K.key(e, d + shift, s.low), l: g * long, v: v * f }; notes.push(q); held = q; }
      if (at > -W * g * 6) cells.push({ c, kind, t: at, d: L[c] ?? null, ladder, under, to: next, plays: beat.length > 0 });
      for (let x = Math.max(0, at); x < Math.min(len, at + g); ++x) lane[x] = 127 * open / W;
    }
    if (cells.length) rows.push({ r, back, yarn, cells });
  }
  for (const q of notes) if (q.s < 0) q.s = -1; // (worked before the window)
  return { notes, lane, film: { rows, w: W, h: s.chart.length, gauge: g, mid } };
}
/** @param {unknown} l @returns {(number | null)[]} */
const casts = l => (Array.isArray(l) ? l : []).slice(0, WIDE).map(d => (d == null ? null : whole(d, -HIGH, HIGH, 0)));
K.define({
  id: 'purl', title: 'Purl', presets: PRESETS, run, NAMES, KINDS, kindAt,
  own: [['gauge', 'purl-gauge', 'purl-gauge-tip', 1, 4, 2], ['flat', 'purl-flat', 'purl-flat-tip', 0, 1, 0, v => msg(v ? 'purl-back' : 'purl-round')], ['lean', 'purl-lean', 'purl-lean-tip', -3, 3, 0], ['climb', 'purl-climb', 'purl-climb-tip', -3, 3, 0], ['yarns', 'purl-yarns', 'purl-yarns-tip', 1, 3, 1], ['stripe', 'purl-stripe', 'purl-stripe-tip', 1, 8, 2]],
  /** @param {unknown} o @param {SeqBaseState} s @returns {PurlState} */
  read(o, s) {
    const c = casts(prop(o, 'cast')), rawLadders = prop(o, 'ladders');
    return {
      ...s,
      gauge: whole(prop(s, 'gauge'), 1, 4, 2), flat: whole(prop(s, 'flat'), 0, 1, 0), lean: whole(prop(s, 'lean'), -3, 3, 0),
      climb: whole(prop(s, 'climb'), -3, 3, 0), yarns: whole(prop(s, 'yarns'), 1, 3, 1), stripe: whole(prop(s, 'stripe'), 1, 8, 2),
      cast: c.length >= 2 ? c : [0, 4, 7, 4],
      chart: chartOf(prop(o, 'chart')),
      ladders: (Array.isArray(rawLadders) ? rawLadders : []).slice(0, LADDERS).map(q => ({ c: whole(prop(q, 'c'), 0, WIDE - 1, 0), from: whole(prop(q, 'from'), 0, ROWS, 0), to: whole(prop(q, 'to'), -1, ROWS, -1) })),
    };
  },
  acts: {
    cast: (s, a) => { const l = Array.isArray(a.value) ? a.value : String(a.value || '').trim().split(/[\s,]+/).map(q => (q === '-' || q === '.' ? null : Number(q))); if (l.length < 2 || l.some(d => d != null && (typeof d !== 'number' || !Number.isFinite(d)))) return msg('purl-no-cast'); s.cast = casts(l); s.ladders = s.ladders.filter(q => q.c < s.cast.length); return undefined; },
    note: (s, a) => { if (typeof a.stitch !== 'number' || !Number.isInteger(a.stitch) || a.stitch < 1 || a.stitch > s.cast.length) return msg('purl-no-stitch', { n: a.stitch ?? 0 }); s.cast[a.stitch - 1] = a.value == null ? null : whole(a.value, -HIGH, HIGH, 0); return undefined; },
    stitch: (s, a) => { const y = (a.row ?? 0) - 1, x = (a.stitch ?? 0) - 1, row = s.chart[y], ch = row?.[x]; if (!row || !ch) return msg('purl-no-stitch', { n: a.stitch ?? 0 }); const is = a.kind == null ? (KINDS[(KINDS.indexOf(ch) + 1) % KINDS.length] ?? 'k') : String(a.kind).toLowerCase(); if (!KINDS.includes(is) || is.length !== 1) return msg('purl-no-kind', { name: String(a.kind ?? '') }); s.chart[y] = row.slice(0, x) + is + row.slice(x + 1); return undefined; },
    chart: (s, a) => { const l = Array.isArray(a.value) ? a.value : String(a.value || '').trim().split(/[\s/]+/); if (!l.length || l.some(r => typeof r !== 'string' || !/^[kpsotc]{1,16}$/i.test(r))) return msg('purl-no-chart'); s.chart = chartOf(l.map(r => String(r).toLowerCase())); return undefined; },
    // (the same stitch once more: picked up)
    drop: (s, a) => { const c = (a.stitch ?? 0) - 1, r = whole(a.row, 1, ROWS, 1) - 1; if (!(c >= 0 && c < s.cast.length)) return msg('purl-no-stitch', { n: a.stitch ?? 0 }); const q = s.ladders.find(x => x.c === c && r >= x.from && (x.to < 0 || r < x.to)); if (q) { if (r === q.from) s.ladders.splice(s.ladders.indexOf(q), 1); else q.to = r; return undefined; } if (s.ladders.length >= LADDERS) return msg('purl-full'); s.ladders.push({ c, from: r, to: -1 }); return undefined; },
    mend: s => { if (!s.ladders.length) return msg('purl-whole'); s.ladders = []; return undefined; },
  },
});
})(typeof window !== 'undefined' ? window : globalThis);
