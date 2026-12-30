// The manual's search: words in, sections of the manual out, best first. Pure (tests/manual.test.mjs), and offline: the
// text of every section is ui/docs/search.json, made by tools/docs_index.mjs, and is read at the first search (by ui/doc-search-worker.js).
//
// A section is found when it has every word asked for (the start of a word is enough: "rever" finds reverb). Where no
// section has them all, those with the most of them are given, and a word found nowhere is tried with one letter wrong.
// Rank is BM25 over the text, with more for a word in the heading or the chapter's title, and most for a heading that
// is what was typed. Words found side by side, as they were typed, count for more. Defines S88DocSearch.
(function (root) {
'use strict';
const fold = s => {
  const t = String(s).normalize('NFKC').toLowerCase();
  return /[^\0-\x7f]/.test(t)
    ? t.normalize('NFD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g, '').normalize('NFC')
    : t;
};
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const cjkSeg = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('zh', { granularity: 'word' })
  : null;
const WORD_RE = /[\p{L}\p{N}\p{M}#]+(?:[._-][\p{L}\p{N}\p{M}#]+)*/gu;
/** the words of a text, each with where it starts. note.add gives note.add, note and add. Supports Unicode and CJK scripts. */
/** @param {string} text */
function words(text) {
  const raw = String(text);
  /** @type {[string, number, number][]} */ const out = [];
  let m;
  WORD_RE.lastIndex = 0;
  while ((m = WORD_RE.exec(raw))) {
    const chunk = m[0], base = m.index;
    if (CJK.test(chunk)) {
      const fWhole = fold(chunk);
      if (fWhole) out.push([fWhole, base, chunk.length]);
      const segs = cjkSeg ? [...cjkSeg.segment(chunk)].filter(s => s.isWordLike) : [];
      if (segs.length) {
        for (const s of segs) {
          const fs = fold(s.segment);
          if (fs && fs !== fWhole) out.push([fs, base + s.index, s.segment.length]);
          if (s.segment.length > 2 && CJK.test(s.segment)) {
            for (let i = 0; i < s.segment.length - 1; ++i) {
              const bi = fold(s.segment.slice(i, i + 2));
              if (bi) out.push([bi, base + s.index + i, 2]);
            }
          }
        }
      } else if (chunk.length > 1) {
        for (let i = 0; i < chunk.length - 1; ++i) {
          const bi = fold(chunk.slice(i, i + 2));
          if (bi) out.push([bi, base + i, 2]);
        }
      }
      continue;
    }
    const f = fold(chunk);
    if (!f) continue;
    out.push([f, base, chunk.length]);
    if (/[._-]/.test(chunk)) {
      let at = base;
      for (const p of chunk.split(/[._-]/)) {
        const fp = fold(p);
        if (fp) out.push([fp, at, p.length]);
        at += p.length + 1;
      }
    }
  }
  return out;
}
const COMMON = new Set('a an and are as at be by for from how i in is it its my of on or that the this to what when where with do does can'.split(' '));
/** the words asked for: small words count only in a short question: "for loop" */
/** @param {string} q */
function asked(q) {
  const raw = String(q);
  /** @type {string[]} */ const all = [];
  /** @type {Set<string>} */ const seen = new Set();
  WORD_RE.lastIndex = 0;
  let m;
  while ((m = WORD_RE.exec(raw))) {
    const chunk = m[0];
    if (CJK.test(chunk)) {
      const segs = cjkSeg ? [...cjkSeg.segment(chunk)].filter(s => s.isWordLike) : [];
      if (segs.length > 1) {
        for (const s of segs) {
          const fs = fold(s.segment);
          if (fs && !seen.has(fs)) { seen.add(fs); all.push(fs); }
        }
        continue;
      }
    }
    const f = fold(chunk);
    if (f && !seen.has(f)) { seen.add(f); all.push(f); }
  }
  const big = all.filter(w => !COMMON.has(w));
  return big.length && all.length > 2 ? big : all;
}
/** one letter added, dropped, changed or swapped? */
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) ++i; let x = a.length, y = b.length; while (x > i && y > i && a[x - 1] === b[y - 1]) { --x; --y; }
  return Math.max(x, y) - i <= 1 || (x - i === 2 && y - i === 2 && a[i] === b[i + 1] && a[i + 1] === b[i]);
}
/** a task is looked for more often than a word of SPL or a line of the reference */
const FOR = { intro: 1.9, studio: 1.9, composer: 1.6, play: 1.6, modeler: 1.4, shared: 1.4 };
const stem = w => (w.length > 4 && /^[a-z]+$/.test(w) ? w.replace(/(ies|es|s|ing|ed|e)$/, '') : w);

/** index: ui/docs/index.json; sections: [chapter's place, heading's id, heading, text] */
function make(index, sections) {
  const has = new Map(), size = new Float32Array(sections.length), titles = index.map(d => fold(d.title)), heads = sections.map(s => fold(s[2])); let total = 0;
  sections.forEach(([at, , head, text], n) => {
    const seen = new Map(), add = (t, k) => { for (const [w] of words(t)) seen.set(w, (seen.get(w) || 0) + k); };
    add(text, 1); add(head, 5); add(index[at].title, 2); let len = 0; for (const [w, k] of seen) { len += k; let l = has.get(w); if (!l) has.set(w, l = []); l.push(n, k); } size[n] = len; total += len;
  });
  const vocab = [...has.keys()].sort(), mean = total / Math.max(1, sections.length);
  const from = w => { let lo = 0, hi = vocab.length; while (lo < hi) { const m = (lo + hi) >> 1; if (vocab[m] < w) lo = m + 1; else hi = m; } return lo; };
  /** the vocabulary a typed word stands for: [word, weight] */
  function meant(w) {
    const out = new Map(), start = (s, k) => { for (let i = from(s); i < vocab.length && vocab[i].startsWith(s); ++i) out.set(vocab[i], Math.max(out.get(vocab[i]) || 0, vocab[i] === w ? 1 : k * (s.length / vocab[i].length))); };
    start(w, 0.7); const s = stem(w); if (s !== w && s.length > 2) start(s, 0.6);
    if (!out.size && w.length > 3) for (const v of vocab) if (near(w, v)) out.set(v, 0.4); return out;
  }
  /** @returns {{ list: {at: number, id: string, head: string, title: string, score: number, words: string[]}[], count: number, all: boolean }} */
  function find(q, { limit = 40, part = '' } = {}) {
    const ask = asked(q), score = new Map(), hits = new Map(), used = new Set(), whole = fold(q).trim().replace(/\s+/g, ' ');
    ask.forEach((w, i) => { const best = new Map(); for (const [v, k] of meant(w)) { used.add(v); const l = has.get(v), idf = Math.log(1 + (sections.length - l.length / 2 + 0.5) / (l.length / 2 + 0.5)); for (let j = 0; j < l.length; j += 2) { const n = l[j], f = l[j + 1], b = k * idf * f * 2.2 / (f + 1.2 * (0.35 + 0.65 * size[n] / mean)); if (b > (best.get(n) || 0)) best.set(n, b); } }
      for (const [n, b] of best) { score.set(n, (score.get(n) || 0) + b); hits.set(n, (hits.get(n) || 0) | (1 << (i % 30))); } });
    const bits = x => { let c = 0; for (; x; x &= x - 1) ++c; return c; }; let most = 0; for (const h of hits.values()) most = Math.max(most, bits(h));
    let list = []; for (const [n, s] of score) { if (bits(hits.get(n)) < most) continue; const at = sections[n][0], d = index[at]; if (part && d.part !== part) continue;
      let k = 1; if (heads[n] === whole) k = sections[n][1] ? 3 : 4; else if (heads[n].startsWith(whole + ' ')) k = 1.6; else if (!sections[n][1] && titles[at].includes(whole)) k = 1.8; if (/^index-/.test(d.name)) k *= 0.15; else k *= FOR[d.part] || 1; if (/^lib-/.test(d.name)) k *= 0.75; list.push([n, s * k]); }
    list.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    // (several words: more, among the best, for a section that has them side by side)
    if (ask.length > 1) { for (const x of list.slice(0, 80)) { const t = ' ' + fold(sections[x[0]][3]).replace(/[^\p{L}\p{N}#._]+/gu, ' ') + ' ', i = t.indexOf(' ' + whole); if (i >= 0) x[1] *= 1.7; } list.sort((a, b) => b[1] - a[1] || a[0] - b[0]); }
    const count = list.length;
    return { count, all: most === ask.length, words: [...used], list: list.slice(0, limit).map(([n, s]) => ({ n, at: sections[n][0], id: sections[n][1], head: sections[n][2], title: index[sections[n][0]].title, score: s })) };
  }
  /** the passage of section n that has the most of the words: [[text, marked]] */
  function passage(n, q, long = 190) {
    const text = sections[n][3], want = new Set(asked(q).flatMap(w => [...meant(w).keys()])), at = words(text).filter(w => want.has(w[0])).sort((a, b) => a[1] - b[1] || b[2] - a[2]).filter((w, i, l) => !i || w[1] >= l[i - 1][1] + l[i - 1][2] || w[1] > l[i - 1][1] && w[2] > l[i - 1][2]);
    let best = 0, top = 0; for (let i = 0; i < at.length; ++i) { const kinds = new Set(); for (let j = i; j < at.length && at[j][1] < at[i][1] + long - 30; ++j) kinds.add(at[j][0]); if (kinds.size > top) { top = kinds.size; best = i; } }
    let a = at.length ? Math.max(0, at[best][1] - 40) : 0; if (a) { const stop = text.lastIndexOf('. ', at[best][1]); const sp = text.indexOf(' ', a); a = stop >= a - 30 && stop > 0 ? stop + 2 : sp >= 0 && sp < at[best][1] ? sp + 1 : a; }
    let b = Math.min(text.length, a + long); if (b < text.length) { const sp = text.lastIndexOf(' ', b); if (sp > a + 20) b = sp; } const out = a ? [['… ', false]] : []; let p = a;
    for (const [, i, len] of at) { if (i < p || i + len > b) continue; if (i > p) out.push([text.slice(p, i), false]); out.push([text.slice(i, i + len), true]); p = i + len; }
    out.push([text.slice(p, b) + (b < text.length ? ' …' : ''), false]); return out;
  }
  return { find, passage, size: sections.length };
}
/** the places that Q is found at, best first @returns {{ name: string, title: string, head: string, at: string }[]} */
const look = (engine, index, q) => engine.find(q, { limit: 60 }).list.map(x => ({ name: index[x.at].name, title: x.title, head: x.head, at: x.id }));
root.S88DocSearch = { make, look, words, near };
})(typeof window !== 'undefined' ? window : globalThis);
