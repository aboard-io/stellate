// STELLATE 88 core: WORDS, the lyrics over the notes (docs/STELLATE88.md 21 and 40) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const C = window.S88C;
const O = window.S88Ops;
const E = window.S88Edits;
const S = window.S88Schema;
const Doc = window.S88Doc;
const A = window.S88App;
const W = A.W = /** @type {WordsApi} */ ({});
W.editing = () => false; W.openLyric = () => {}; W.startEdit = () => false; // (an editor's: a page that shows the words fills them in)
const clamp = Host.clamp, rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const PH = () => /** @type {any} */ (window).S88PhonemesI18n;
// (as os/core/phonemes-i18n.js has them, which waits until something is sung in one that the engine does not know)
W.LANGS = ['EN', 'LA', 'JA', 'ES', 'KO', 'FR', 'DE', 'IT', 'PT', 'IPA'];
W.LANG_NAMES = ['ENGLISH', 'CHURCH LATIN', 'JAPANESE', 'SPANISH', 'KOREAN', 'FRENCH', 'GERMAN', 'ITALIAN', 'PORTUGUESE', 'IPA'];
W.VOWELS = M.VOWELS;
W.VOWEL_NAMES = M.VOWEL_NAMES;
W.vowel = tr => (tr && tr.vowel && M.VOWELS.includes(tr.vowel)) ? tr.vowel : 'WORDS';
W.vowelAt = (s, t, k) => M.vowelAt(s, t, k);
// ======================================================================= what the engine says (asked once a version)
let ver = 0;
Doc.listeners.push(() => { ver++; });
/** @type {Map<string, { v: unknown, done: boolean }>} */
const memo = new Map();
/** @type {Map<string, unknown>} */
const last = new Map();
/** @template T @param {string} key @param {string | null} keep @param {() => Promise<unknown>} call @param {(r: unknown) => boolean} ok (r is a T) @param {() => T} local @returns {T} */
const ask = (key, keep, call, ok, local) => {
  let e = memo.get(key);
  if (!e) {
    e = { v: null, done: false };
    const e1 = e; memo.set(key, e); if (memo.size > 400) memo.delete(/** @type {string} */ (memo.keys().next().value));
    /** @type {Promise<unknown> | null} */ let p = null;
    try { p = typeof M.call === 'function' ? call() : null; } catch (x) { p = null; }
    if (p && typeof p.then === 'function') p.then((/** @type {unknown} */ r) => { e1.v = r; e1.done = true; if (keep && ok(r)) last.set(keep, r); }, () => { e1.done = true; });
    else e.done = true;
  }
  if (e.done && ok(e.v)) return /** @type {T} */ (e.v);
  const k = keep ? last.get(keep) : null;
  return k && ok(k) ? /** @type {T} */ (k) : local();
};
W.ver = () => ver;
W.lang = tr => tr && tr.lang && W.LANGS.includes(tr.lang) ? tr.lang : 'EN';
W.sings = tr => !!tr && tr.mode !== 3 && !!tr.patch && M.layers(tr.patch).some((/** @type {Operator} */ o) => o && o.type === 'VOICE');
W.text = n => n && n.ph ? '/' + n.ph + '/' : (n && n.w) || '';
// the kind a note's text is: 0 sings, 1 carries the vowel on, 2 a breath
W.kindOf = n => n.ph ? 0 : n.w === '_' ? 2 : !n.w || n.w === '-' ? 1 : 0;
/** @type {(n: Note) => WordInfo} */
const localNote = n => ({ w: W.text(n) || '-', kind: W.kindOf(n), ph: '', src: '', unknown: false, word: '', wph: '', onset: 0, stress: 0, lead: n.cl == null ? -1 : n.cl, ev: [] });
// what each note of pattern p of track t sings: [{w, kind, ph, src (D the dictionary, R the rules, L Latin, J kana, S the
// song's own, N the note's own), unknown, word, wph, onset (ms), stress, lead, ev: [[phone, stress, flags, start, dur]], from}]
W.notes = (t, p) => {
  const tr = M.song.tracks[t], q = tr && tr.patterns[p]; if (!q) return [];
  const n = q.notes.length, ok = (/** @type {unknown} */ r) => Array.isArray(r) && r.length === n;
  return ask('w:' + t + ':' + p + ':' + ver, 'w:' + t + ':' + p + ':' + n, () => { if (M.flush) M.flush(); return M.call('words', t, p); }, ok, () => q.notes.map(localNote));
};
// typed text as the syllables a note each (the engine's for EN/LA/JA when available; S88PhonemesI18n for all 10 languages & fallback)
const localSplit = (/** @type {string} */ text, /** @type {string} */ lang) => {
  const phI18n = PH();
  if (phI18n && typeof phI18n.splitLyric === 'function') return phI18n.splitLyric(text, lang);
  /** @type {WordSyl[]} */
  const out = [];
  for (const m of String(text).match(/\/[^/]*\/?|[^\s/]+/g) || []) {
    if (m[0] === '/') { const ph = m.replace(/\//g, '').trim().toUpperCase(); if (ph) out.push({ w: '/' + ph + '/', ph }); continue; }
    const t = m.replace(/^[,.;:!?"()]+|[,.;:!?"()]+$/g, ''); if (!t) continue;
    if (t === '-' || t === '_') { out.push({ w: t }); continue; }
    const parts = t.split('-').filter(Boolean), cont = t.endsWith('-');
    parts.forEach((x, k) => out.push({ w: x.toLowerCase() + (k < parts.length - 1 || cont ? '-' : ''), word: parts.join('').toLowerCase() }));
  }
  return out;
};
const ENGINE_LANGS = new Set(['EN', 'LA', 'JA']);
W.split = (text, lang) => {
  const code = String(lang || 'EN').toUpperCase();
  if (!ENGINE_LANGS.has(code)) return localSplit(text, code);
  return ask('s:' + code + ':' + text, null, () => M.call('lyricSplit', text, code), Array.isArray, () => localSplit(text, code));
};
W.splitNow = (text, lang) => { // the answer itself (WRITE in the pop-up writes what the engine says)
  const code = String(lang || 'EN').toUpperCase();
  if (!ENGINE_LANGS.has(code)) return Promise.resolve(localSplit(text, code));
  const e = memo.get('s:' + code + ':' + text);
  if (e && e.done && Array.isArray(e.v)) return Promise.resolve(e.v);
  /** @type {Promise<unknown> | null} */ let p = null; try { p = M.call ? M.call('lyricSplit', text, code) : null; } catch (x) { p = null; }
  return p && p.then ? p.then((/** @type {unknown} */ r) => Array.isArray(r) ? r : localSplit(text, code), () => localSplit(text, code)) : Promise.resolve(localSplit(text, code));
};
// a word's sounds: as sung here, where from, and the dictionary's own ({word, ph, src, alts, rules})
W.pron = (word, lang) => ask('p:' + lang + ':' + word + ':' + ver, null, () => M.call('pron', word, lang), r => !!r && typeof r === 'object' && typeof /** @type {{ ph?: unknown }} */ (r).ph === 'string', () => {
  const phI18n = PH();
  if (phI18n && typeof phI18n.g2p === 'function') { const r = phI18n.g2p(word, lang); return { word, ph: r.ph.join(' '), src: r.src, alts: [], rules: '' }; }
  return { word, ph: '', src: '', alts: [], rules: '' };
});
W.SRC = { D: 'FROM THE DICTIONARY', R: 'GUESSED FROM ITS LETTERS', L: 'CHURCH LATIN', J: 'JAPANESE', E: 'SPANISH', K: 'KOREAN', F: 'FRENCH', G: 'GERMAN', I: 'ITALIAN', P: 'PORTUGUESE', A: 'IPA', S: "THIS SONG'S OWN", N: 'ITS OWN SOUNDS', '-': 'THE VOWEL CARRIED ON', _: 'A BREATH' };
// ======================================================================= the notes as a line: onsets in time order
// groups of indexes into the pattern's notes (a chord's notes together, the highest first); only: the indexes to use
W.onsets = (pat, only) => {
  const idx = only ? only.filter(i => pat.notes[i]) : pat.notes.map((_, i) => i);
  return S.onsets(idx.map(i => pat.notes[i])).map((/** @type {number[]} */ g) => g.map(k => idx[k]));
};
// syllables as text to retype ("hal-le-lu-jah love - me"): one that ends in a hyphen goes on into the next
W.join = toks => toks.reduce((s, t, k) => {
  const prev = k ? toks[k - 1] : '', on = prev.length > 1 && prev.endsWith('-') && prev[0] !== '/';
  return s + (!k || on ? '' : ' ') + t;
}, '');
/** what each onset sings, '-' where it has no word @type {(pat: Pattern, groups: number[][]) => string[]} */
const tokens = (pat, groups) => groups.map(g => g.map(i => W.text(pat.notes[i])).find(Boolean) || '-');
// the words on a line of notes
W.lineText = (pat, groups) => {
  const toks = tokens(pat, groups);
  while (toks.length && toks[toks.length - 1] === '-') toks.pop();
  return W.join(toks);
};
// a syllable as note fields (empty ones go). The engine's splitter gives the sounds of each word beside it: the note keeps the word,
// and its sounds only where they are all there is, or were typed in /slashes/
/** @type {(y: Partial<WordSyl> | null | undefined) => Partial<Note>} */
const fields = y => {
  const w = String(y?.w || ''), ph = y?.ph && (!w || w[0] === '/') ? String(y.ph).slice(0, 64) : undefined;
  return { w: ph || !w ? undefined : w.slice(0, 24), ph };
};
// a track singing another's words: those words copied onto its own notes first (it then sings its own)
/** @type {(c: CommandCtx, groups: number[][]) => Op[]} */
const ownWords = (c, groups) => {
  if (!(/** @type {number} */ (c.tr.wordsFrom) >= 0)) return [];
  const info = W.notes(c.t, c.p), ops = E.setNotes(c.s, c.t, c.p, c.pat.notes.map((_, i) => i), (n, i) => { const x = info[i]; return x && x.from != null ? fields(x.kind === 1 ? { w: '-' } : x.kind === 2 ? { w: '_' } : { w: x.w }) : {}; });
  void groups;
  return ops.concat([O.set(['tracks', c.t, 'wordsFrom'], -1)]);
};
// the syllables written onto the notes, an onset each, on its top note: its chord-mates share it (a chord-mate whose
// own word was the old top's shares it from now on; one with a word of its own keeps it); notes past the last syllable
// lose theirs
W.write = (c, idxs, syl) => {
  const groups = W.onsets(c.pat, idxs), pre = ownWords(c, groups), d0 = pre.length ? O.applyAll(c.s, pre) : c.s, ns = d0.tracks[c.t].patterns[c.p].notes, set = new Map();
  groups.forEach((g, k) => { const top = W.text(ns[g[0]]); set.set(g[0], fields(syl[k])); g.slice(1).forEach(i => { if (W.text(ns[i]) && W.text(ns[i]) === top) set.set(i, fields(null)); }); });
  return pre.concat(E.setNotes(d0, c.t, c.p, [...set.keys()], (n, i) => set.get(i)));
};
// one note's syllable retyped: words, or its sounds in /slashes/ (that note alone: its chord-mates without a word share it)
W.retype = (c, i, value) => {
  const v = String(value == null ? '' : value).trim(), m = /^\/(.*)\/?$/.exec(v);
  const y = m ? { ph: m[1].replace(/\//g, '').trim().toUpperCase().replace(/\s+/g, ' ') } : { w: v.toLowerCase() };
  const pre = ownWords(c, []), d0 = pre.length ? O.applyAll(c.s, pre) : c.s;
  return pre.concat(E.setNotes(d0, c.t, c.p, [i], () => fields(y)));
};
// ======================================================================= the words of a section (docs/STELLATE88.md 21)
// They are on its pattern's notes and nowhere else, and start at its first note. Notes past the last word hold its vowel, or are
// silent; words past the last note are kept in the pattern (wordsLeft). So sections that share a pattern share its words.
/** a pattern's onsets that are heard: those before its end @param {Pattern} pat */
const heard = pat => W.onsets(pat, pat.notes.flatMap((n, i) => n.s < pat.len ? [i] : []));
W.line = pat => {
  const groups = heard(pat), toks = tokens(pat, groups), all = toks.length;
  let n = all;
  while (n && /^[-_]$/.test(toks[n - 1])) n--;
  const left = pat.wordsLeft || '';
  return { text: W.join(toks.slice(0, n).concat(left ? [left] : [])), left, notes: all, over: n ? all - n : 0,
    silent: n < all && toks[n] === '_' };
};
W.sections = (s, t) => s.sections.map((x, k) => {
  const p = E.sceneOf(s, k)?.pats[t] ?? -1, pat = s.tracks[t].patterns[p];
  return { k, p: pat ? p : -1, ...(pat ? W.line(pat) : { text: '', left: '', notes: 0, over: 0, silent: false }) };
});
W.sharing = (s, t, p) => s.sections.flatMap((_, k) => p >= 0 && E.sceneOf(s, k)?.pats[t] === p ? [k] : []);
/** syllables onto pattern p from its first note @type {(c: CommandCtx, p: number, syl: Partial<WordSyl>[], silent?: boolean) => Op[]} */
const lay = (c, p, syl, silent) => {
  const T = ['tracks', c.t], pat = c.tr.patterns[p], groups = heard(pat), left = syl.slice(groups.length);
  const all = groups.map((_, k) => syl[k] || (silent && syl.length ? { w: '_' } : null));
  const ops = W.write({ ...c, p, pat }, groups.flat(), all), over = W.join(left.map(W.text)).slice(0, 2000);
  if ((pat.wordsLeft || '') !== over) ops.push(O.set([...T, 'patterns', p, 'wordsLeft'], over || undefined));
  // (words of the track itself would go on over the patterns that have none)
  if (c.tr.lyric) ops.push(O.set([...T, 'lyric'], ''), O.set([...T, 'word'], 0));
  return ops;
};
/** the words after an onset moved along the notes by one: held on over the next note, or back from a held one. What has no note then is
 *  kept (wordsLeft), and comes back when there is one @param {CommandCtx} c @param {number} i @param {number} by */
const slid = (c, i, by) => {
  const at = heard(c.pat).findIndex(g => g.includes(i)), x = W.line(c.pat), toks = tokens(c.pat, heard(c.pat));
  while (toks.length && /^[-_]$/.test(toks[toks.length - 1])) toks.pop();
  if (at < 0 || at >= toks.length || (by < 0 && toks[at + 1] !== '-')) return null;
  toks.splice(at + 1, by < 0 ? 1 : 0, ...(by < 0 ? [] : ['-']));
  const syl = toks.map(w => /** @type {Partial<WordSyl>} */ (w[0] === '/' ? { ph: w.slice(1, -1) } : { w })).concat(x.left ? W.split(x.left, W.lang(c.tr)) : []);
  return lay(c, c.p, syl, x.silent);
};

// ======================================================================= a first tune for words that have none
// Words can be typed where a section has no notes. They are sung on a plain tune then: a line to its own bars, a breath after it, a
// note of the chord on the strong beats and steps of the scale between them. The same words and seed give the same tune.
/** the last one made, which another may take the place of @type {{ notes: Note[], lines: Partial<WordSyl>[][], seed: number } | null} */ let tuned = null;
/** the keys that sound at a step of a section, below THE singer, as pitch classes @param {Song} s @param {number} k @param {number} t @param {number} step sixteenths */
const under = (s, k, t, step) => {
  const at = E.sectionStart(s, k) * 16 + step, ch = /** @type {any} */ (window).S88Lock.chordAt(s, at).chord, pats = E.sceneOf(s, k)?.pats || [], on = new Set();
  s.tracks.forEach((tr, i) => {
    const q = tr.patterns[pats[i] ?? -1], div = [2, 1, 0.5, 4 / 3, 2 / 3][tr.div ?? 1];
    if (!q || i === t || tr.mode === 3 || tr.mode === 4) return;
    const here = step / div % q.len;
    for (const n of q.notes) if (n.s <= here + 0.5 && n.s + (n.l ?? 1) > here + 0.5) on.add(n.n % 12);
  });
  return on.size > 1 ? on : new Set(ch.tones.map((/** @type {number} */ x) => (ch.root + x + 120) % 12));
};
/** @param {Song} s @param {number} k @param {number} t @param {Partial<WordSyl>[][]} lines @param {number} seed @returns {Note[]} */
const tune = (s, k, t, lines, seed) => {
  let q = (seed * 9301 + 49297) >>> 0 || 1;
  const r = () => (q = (q * 1664525 + 1013904223) >>> 0) / 4294967296;
  const tr = s.tracks[t], div = [2, 1, 0.5, 4 / 3, 2 / 3][tr.div ?? 1], bars = s.sections[k].bars, all = Math.min(256, bars * 16 / div), beat = 4 / div;
  const sung = tr.patterns.flatMap(p => p.notes.map(n => n.n)).sort((a, b) => a - b), her = M.singerOf(tr.patch);
  const voice = her && M.SINGERS[her.singer];
  const home = sung[sung.length >> 1] ?? (voice ? Math.round((voice.low + voice.high) / 2) : 67), room = all / lines.length;
  r(); r();
  let n = home, dir = r() < 0.5 ? 1 : -1;
  /** @type {Note[]} */ const out = [];
  lines.forEach((line, i) => {
    // (as slow as it goes, and a breath at the end)
    const unit = [beat, beat / 2, beat / 4].find(u => u >= 1 && Math.floor(u) === u && line.length * u <= room - u) || 1, start = Math.round(i * room);
    line.forEach((_, j) => {
      const at = start + j * unit, last = j === line.length - 1;
      if (at >= Math.min(all, start + room)) return;
      const strong = at % (beat * 2) < 0.01 || last, on = under(s, k, t, at * div), stay = !j || r() < 0.2, fits = (/** @type {number} */ x) => (stay || x !== n) && M.inScale(x, /** @type {any} */ (s), tr) && (!strong || on.has(((x % 12) + 12) % 12));
      if (n > home + 5 || (n >= home && r() < 0.35)) dir = -1; else if (n < home - 4 || r() < 0.35) dir = 1;
      let to = n + (stay ? 0 : dir);
      for (let d = 0; d < 12; ++d) { if (fits(to + d * dir)) { to += d * dir; break; } if (fits(to - d * dir)) { to -= d * dir; break; } }
      n = Math.max(0, Math.min(127, to));
      out.push(M.note({ s: at, n, l: last ? Math.max(1, Math.min(unit * 2, Math.round(start + room) - at - 1)) : unit, v: strong ? 104 : 94 }));
    });
  });
  return out;
};
/** the lines of a text: as they are written, or else some eight syllables each @param {Partial<WordSyl>[]} syl */
const inLines = syl => {
  /** @type {Partial<WordSyl>[][]} */ const out = [];
  const n = Math.max(1, Math.round(syl.length / 8)), each = Math.ceil(syl.length / n);
  for (let i = 0; i < syl.length; i += each) out.push(syl.slice(i, i + each));
  return out;
};
/** a section takes words and a tune when it has no notes, or only the tune that was made last */
const tuneless = (/** @type {Pick<CommandCtx, 's' | 't' | 'tr'>} */ c, /** @type {number} */ k) => {
  const p = E.sceneOf(c.s, k)?.pats[c.t] ?? -1, bare = (/** @type {Note[]} */ l) => l.map(n => [n.s, n.n, n.l]), ns = c.tr.patterns[p]?.notes || [];
  return !ns.length || !!tuned && O.equal(bare(ns), bare(tuned.notes));
};
W.tuned = (c, k) => tuneless(c, k) && (W.sections(c.s, c.t)[k]?.notes || 0) > 0;

/** several patterns' words, one after another @type {(c: CommandCtx, list: [number, Partial<WordSyl>[]][]) => Op[]} */
const layAll = (c, list) => {
  /** @type {Op[]} */ const ops = [];
  let s = c.s;
  for (const [p, syl] of list) { const o = lay({ ...c, s, tr: s.tracks[c.t] }, p, syl); ops.push(...o); s = O.applyAll(s, o); }
  return ops;
};
// a lyric as verses: apart by an empty line, or else a line each. A line in [brackets] is a heading, and is not sung
W.verses = text => {
  const plain = String(text).slice(0, 8000).replace(/\r/g, '').replace(/^[ \t]*\[[^\]\n]*\][ \t]*$/gm, '').trim();
  return plain.split(/\n[ \t]*\n/.test(plain) ? /\n(?:[ \t]*\n)+/ : /\n/).map(v => v.replace(/\s+/g, ' ').trim()).filter(Boolean);
};
/** a verse for each section that has notes: sections that share notes and now differ in words get notes of their own @param {CommandCtx} c
 *  @param {number[]} ks @param {Partial<WordSyl>[][]} syl */
const each = (c, ks, syl) => {
  /** @type {Op[]} */ const ops = [];
  /** @type {{ from: number, p: number, text: string }[]} */ const put = [];
  let s = c.s;
  const add = (/** @type {Op[]} */ more) => { ops.push(...more); s = O.applyAll(s, more); }, now = (/** @type {number} */ k) => E.sceneOf(s, k)?.pats[c.t] ?? -1;
  ks.forEach((k, i) => {
    const words = i < ks.length - 1 ? syl[i] : syl.slice(i).flat(), text = W.join(words.map(W.text)), from = now(k), same = put.find(x => x.from === from && x.text === text);
    if (same) { if (same.p !== from) add(E.setCell(s, k, c.t, same.p, true)); return; }
    if (put.some(x => x.p === from)) add(E.copyCell(s, k, c.t));
    // (no room for notes of its own: the words before it are let be)
    if (put.some(x => x.p === now(k))) return;
    put.push({ from, p: now(k), text });
    add(lay({ ...c, s, tr: s.tracks[c.t] }, now(k), words));
  });
  return ops;
};
/** the patterns of track t that have notes, in the order the song first plays them @param {Song} s @param {number} t */
const inOrder = (s, t) => [...new Set(W.sections(s, t).map(x => x.p))].filter(p => p >= 0 && s.tracks[t].patterns[p].notes.length);
const ARPA = /^\s*\/?\s*([A-Za-z]{1,2}[012]?\s*)+\/?\s*$/;
// ======================================================================= the commands
/** after words were put in: a second voice for them, and the next section that has none @param {CommandCtx} c @param {number} [k] */
const onward = (c, k) => {
  const x = W.sections(c.s, c.t).find(q => q.k !== k && q.notes && !q.text);
  return [...k != null && W.tuned(c, k) ? [{ command: 'words.tune', args: { k }, why: 'Another tune for these words' }] : [],
    ...k != null && W.sharing(c.s, c.t, W.sections(c.s, c.t)[k]?.p).length > 1 ? [{ command: 'cell.copyNotes', args: { k, t: c.t, open: false }, why: 'Other words here than where these notes come again' }] : [],
    ...x ? [{ command: 'words.section', args: { k: x.k }, ask: ['text'], why: 'This section has notes and no words' }] : [],
    ...C.can('voice.member.add', { sings: 3 }) ? [{ command: 'voice.member.add', args: { sings: 3 }, why: 'A harmony, with the same words' }] : []];
};
const hasNote = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!c.pat.notes[a.i];
const noteArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => c.pat.notes.length ? { i: rnd(r, c.pat.notes.length) } : null;
C.need('words.note', hasNote, 'the note it names (i)');
/** why there is nothing to write words under, or '' @param {CommandCtx} c @param {CommandArgs} a */
const openNo = (c, a) => {
  const tr = c.s.tracks[a.t ?? c.t], p = a.k == null ? tr?.cur : E.sceneOf(c.s, a.k)?.pats[a.t ?? c.t];
  return !tr ? 'There is no such track' : tr.mode === 3 ? 'Drum hits sing no words' : p == null ? 'There is no such section' : tr.patterns[p]?.notes.length ? '' : 'This track has no notes there. Write some first';
};
C.defs('notes', [
  { id: 'words.open', args: { k: 'int?', t: 'int?' }, label: 'LYRIC', short: 'LYRIC', icon: 'pVoice', tip: 'Type the words for the notes picked, or for the whole pattern. Of a section and a track: its pattern is put in hand first',
    when: (c, a) => !openNo(c, a), whyNot: openNo, gen: () => ({}), examples: [{ say: 'the words of the first section, on the second track', args: { k: 0, t: 1 } }],
    run: (c, a) => {
      const t = a.t ?? c.t, p = a.k == null ? c.s.tracks[t].cur : E.sceneOf(c.s, a.k)?.pats[t] ?? c.s.tracks[t].cur;
      if (t !== c.t) A.selectTrack(t);
      if (p !== c.s.tracks[t].cur) C.exec('pattern.hand', { t, value: p }, { history: false });
      W.openLyric(C.ctx(), a.k);
    } },
  { id: 'words.set', whyNot: c => c.drum ? 'Drums sing no words. Choose a track with notes' : 'Choose notes of this pattern, by their numbers, and a syllable for each', args: { idxs: 'list', syl: 'list' }, label: 'WRITE THE WORDS', icon: 'pencil', when: (c, a) => !c.drum && Array.isArray(a.idxs) && a.idxs.length > 0 && a.idxs.every(i => !!c.pat.notes[i]) && Array.isArray(a.syl),
    tip: 'Put the syllables typed onto the notes, one a note', gen: (c, r) => c.pat.notes.length ? { idxs: c.pat.notes.map((_, i) => i).filter(() => r() < 0.7).concat([0]), syl: ['la', 'lu-', 'ly', '-', '_', 'oh'].slice(rnd(r, 3)).map(w => ({ w })) } : null,
    run: (c, a) => W.write(c, a.idxs, a.syl) },
  { id: 'words.section', outside: 'the sound engine finds the syllables', args: { k: 'int', silent: 'bool?', syl: 'list?', text: 'str' }, writes: ['tracks'], label: 'WORDS OF A SECTION', icon: 'pVoice',
    tip: 'The words of a section, from its first note on. Sections with the same notes sing the same words',
    when: (c, a) => !c.drum && (W.sections(c.s, c.t)[a.k]?.notes || 0) > 0,
    whyNot: (c, a) => c.drum ? 'Drum hits sing no words' : c.s.sections[a.k] ? 'This track has no notes in that section' : 'There is no such section',
    gen: (c, r) => { const l = c.drum ? [] : W.sections(c.s, c.t).filter(x => x.notes); return l.length ? { k: l[rnd(r, l.length)].k, text: ['la lu- ly oh', 'river run', ''][rnd(r, 3)], silent: r() < 0.3 } : null; },
    next: (c, a) => onward(c, a.k),
    run: (c, a) => {
      const x = W.sections(c.s, c.t)[a.k], text = String(a.text).trim().slice(0, 2000);
      return lay(c, x.p, !text ? [] : a.syl?.length ? a.syl : W.split(text, W.lang(c.tr)), a.silent ?? x.silent);
    } },
  // syl: the syllables of each line of the text, where the caller has them from the engine
  { id: 'words.tune', outside: 'the sound engine finds the syllables', args: { k: 'int', seed: 'int?', syl: 'list?', text: 'str?' }, writes: ['tracks', 'scenes', 'sections'], label: 'A TUNE FOR THE WORDS', short: 'TUNE', icon: 'random', requires: ['!drum'],
    tip: 'Words for a section without notes, and a plain tune in the key to sing them on. Again gives another tune',
    when: (c, a) => !c.drum && !!c.s.sections[a.k] && tuneless(c, a.k) && !!(a.text?.trim() || W.tuned(c, a.k)) && ((E.sceneOf(c.s, a.k)?.pats[c.t] ?? -1) >= 0 || c.tr.patterns.length < E.PATTERNS_MAX),
    whyNot: (c, a) => c.drum ? 'Drum hits sing no words' : !c.s.sections[a.k] ? 'There is no such section' : !tuneless(c, a.k) ? 'This section has a tune already'
      : a.text?.trim() || W.tuned(c, a.k) ? 'This track holds 64 patterns at most' : 'Type the words first',
    gen: (c, r) => { const l = c.drum ? [] : c.s.sections.flatMap((_, k) => (tuneless(c, k) ? [k] : [])); return l.length ? { k: l[rnd(r, l.length)], text: ['river run\nriver stay', 'la lu- ly oh'][rnd(r, 2)], seed: 1 + rnd(r, 99) } : null; },
    next: (c, a) => onward(c, a.k),
    run: (c, a) => {
      const text = String(a.text || '').trim().slice(0, 2000), typed = text.split('\n').map(x => x.trim()).filter(Boolean), given = /** @type {Partial<WordSyl>[][]} */ (a.syl || []);
      const read = given.length ? given : typed.map(x => W.split(x, W.lang(c.tr)));
      const lines = !text ? /** @type {NonNullable<typeof tuned>} */ (tuned).lines : read.length > 1 ? read.filter(l => l.length) : inLines(read.flat());
      if (!lines.length) return [];
      const seed = a.seed ?? (text ? tuned && W.tuned(c, a.k) ? tuned.seed : 1 : (tuned?.seed || 0) + 1);
      let s = c.s;
      /** @type {Op[]} */ const ops = [], add = (/** @type {Op[]} */ more) => { ops.push(...more); s = O.applyAll(s, more); };
      const spb = 16 / [2, 1, 0.5, 4 / 3, 2 / 3][c.tr.div ?? 1], len = Math.min(256, Math.round(c.s.sections[a.k].bars * spb));
      if ((E.sceneOf(s, a.k)?.pats[c.t] ?? -1) < 0) {
        const pi = c.tr.patterns.length;
        add([O.insert(['tracks', c.t, 'patterns'], pi, M.newPattern(E.nextPatternName(c.tr), len)), ...E.setCell(s, a.k, c.t, pi, false)]);
      }
      const p = /** @type {Scene} */ (E.sceneOf(s, a.k)).pats[c.t], notes = tune(c.s, a.k, c.t, lines, seed);
      add([O.set(['tracks', c.t, 'patterns', p, 'len'], len), O.set(['tracks', c.t, 'patterns', p, 'notes'], notes)]);
      tuned = { notes, lines, seed };
      return ops.concat(lay({ ...c, s, tr: s.tracks[c.t] }, p, lines.flat()));
    } },
  { id: 'words.shift', args: { by: 'int?', i: 'int' }, label: (c, a) => a.by < 0 ? 'HOLD IT LESS' : 'HOLD THE SYLLABLE', icon: (c, a) => a.by < 0 ? 'left' : 'right', requires: ['!drum', 'words.note'],
    tip: (c, a) => a.by < 0 ? 'The words after this one move back a note' : 'Sing it over the next note too. The words after it move on a note',
    when: (c, a) => !c.drum && !!slid(c, a.i, a.by < 0 ? -1 : 1), whyNot: (c, a) => a.by < 0 ? 'This syllable is not held' : 'There is no word on this note',
    gen: (c, r) => { const x = noteArgs(c, r); return x && Object.assign(x, { by: r() < 0.7 ? 1 : -1 }); },
    next: (c, a) => [{ command: 'words.shift', args: { i: a.i, by: a.by < 0 ? 1 : -1 }, why: 'Back to how it was held' }, { command: 'words.shift', args: { i: a.i, by: a.by < 0 ? -1 : 1 }, why: 'One note more of the same' }],
    run: (c, a) => slid(c, a.i, a.by < 0 ? -1 : 1) || [] },
  // syl: the syllables of each verse, where the caller has them from the engine
  { id: 'words.flow', outside: 'the sound engine finds the syllables', args: { syl: 'list?', text: 'str' }, writes: ['tracks', 'scenes', 'sections'], label: 'A WHOLE LYRIC', icon: 'pVoice', requires: ['!drum'],
    tip: 'A whole lyric, a verse a section, each from its first note on. An empty line goes between verses. No text takes the words away',
    when: c => !c.drum && inOrder(c.s, c.t).length > 0, whyNot: c => c.drum ? 'Drum hits sing no words' : 'This track has no notes in the song',
    gen: (c, r) => ({ text: ['la lu- ly oh', 'river run\nriver stay', ''][rnd(r, 3)] }),
    next: c => onward(c),
    run: (c, a) => {
      const verses = W.verses(a.text), at = inOrder(c.s, c.t), syl = verses.map((v, i) => a.syl?.[i]?.length ? a.syl[i] : W.split(v, W.lang(c.tr)));
      if (!verses.length) return layAll(c, at.map(p => [p, []]));
      // (more verses than tunes: a verse for each section then, and what is over is the last one's)
      const ks = W.sections(c.s, c.t).filter(x => x.notes).map(x => x.k);
      if (syl.length > at.length && ks.length > at.length) return each(c, ks.slice(0, syl.length), syl);
      return layAll(c, at.slice(0, syl.length).map((p, i, l) => [p, i < l.length - 1 ? syl[i] : syl.slice(i).flat()]));
    } },
  { id: 'track.lyric', args: {}, label: 'LYRIC', noIcon: 'text', requires: ['!drum'], tip: 'Words for playing by hand, one a note. The words of a song are on its notes: words.section', value: { path: c => ['tracks', c.t, 'lyric'] }, gen: (c, r) => ({ value: ['la lu ly', 'oh river', ''][rnd(r, 3)] }) },
  { id: 'track.word', args: {}, label: 'NEXT WORD', noIcon: 'a number', requires: ['!drum'], tip: 'Which word of the lyric is sung next. 0 is the first', value: { path: c => ['tracks', c.t, 'word'] }, gen: (c, r) => ({ value: rnd(r, 8) }) },
  { id: 'note.word', args: { i: 'int' }, label: 'RETYPE THE SYLLABLE', icon: 'rename', requires: ['!drum', 'words.note'], tip: 'Retype what this note sings, or its sounds in slashes',
    prompt: { title: 'THE SYLLABLE', text: 'What this note sings. A hyphen after it goes on into the next note. Sounds go in slashes like /HH AY1/', value: (c, a) => W.text(c.pat.notes[a.i]), max: 64, upper: false },
    gen: (c, r) => { const x = noteArgs(c, r); return x && Object.assign(x, { value: ['la', 'hal-', '-', '_', '/HH AY1/', 'oh'][rnd(r, 6)] }); }, run: (c, a) => W.retype(c, a.i, a.value) },
  { id: 'words.edit', args: { i: 'int' }, label: 'TYPE THE WORDS', icon: 'rename', requires: ['!drum', 'words.note'], tip: 'Type the word above this note. Space or a hyphen goes on to the next',
    gen: noteArgs, run: (c, a) => { W.startEdit(W.target(c, a.i)); } },
  { id: 'voice.say', args: {}, label: 'SAY IT', short: 'SAY IT', icon: 'speaker', tip: 'Speak the words of this pattern once', gen: () => ({}), run: c => { if (M.say) M.say(c.t); } },
  { id: 'note.lead', args: { i: 'int', value: 'int' }, label: 'CONSONANTS EARLY', noIcon: "a drag on the word's left edge", requires: ['!drum', 'words.note'], tip: 'How early its consonants start before the beat',
    gen: (c, r) => { const x = noteArgs(c, r); return x && Object.assign(x, { value: r() < 0.2 ? -1 : rnd(r, 250) }); },
    run: (c, a) => E.setNote(c.s, c.t, c.p, a.i, { cl: a.value == null || a.value < 0 ? undefined : clamp(Math.round(a.value), 0, 400) }) },
  { id: 'words.pron', whyNot: 'Give a word, and its sounds as they are written there', args: { word: 'str' }, label: 'SAY IT THIS WAY', icon: 'rename', when: (c, a) => typeof a.word === 'string' && /^[a-z'\u0080-￿]+$/.test(a.word) && (a.value === undefined || ARPA.test(a.value)),
    tip: 'How this word sounds everywhere in this song, in sounds like R IY1 D',
    prompt: { title: 'SAY IT THIS WAY', text: 'Its sounds, as the dictionary writes them. A vowel has 1 when it is stressed', value: (c, a) => ((c.s.pron || {})[a.word]) || W.pron(a.word, W.lang(c.tr)).ph, max: 64 },
    gen: (c, r) => ({ word: ['read', 'live', 'tomato', 'river'][rnd(r, 4)], value: ['R IY1 D', 'L AY1 V', 'T AH0 M AA1 T OW2', 'R IH1 V ER0'][rnd(r, 4)] }),
    run: (c, a) => { const v = String(a.value).replace(/\//g, ' ').trim().toUpperCase().replace(/\s+/g, ' '); return c.s.pron ? [O.set(['pron', a.word], v)] : [O.set(['pron'], { [a.word]: v })]; } },
  { id: 'words.unpron', whyNot: (_c, a) => 'No sounds are kept for ' + a.word, args: { word: 'str' }, label: 'AS THE DICTIONARY HAS IT', icon: 'init', when: (c, a) => !!(c.s.pron && c.s.pron[a.word] != null), tip: 'This word goes back to how the dictionary says it',
    gen: c => { const k = Object.keys(c.s.pron || {}); return k.length ? { word: k[0] } : null; }, needs: () => ['words.pron', { word: 'read', value: 'R IY1 D' }],
    run: (c, a) => Object.keys(/** @type {Record<string, string>} */ (c.s.pron)).length === 1 ? [O.set(['pron'], undefined)] : [O.set(['pron', a.word], undefined)] },
  { id: 'track.lang', args: {}, label: 'LANGUAGE', short: 'LANGUAGE', noIcon: 'a choice', requires: ['!drum'], tip: 'Choose the language used to pronounce the words',
    value: { path: c => ['tracks', c.t, 'lang'], show: v => Math.max(0, W.LANGS.indexOf(v || 'EN')), unshow: i => W.LANGS[i] || 'EN', choices: () => W.LANG_NAMES }, gen: (c, r) => ({ value: W.LANGS[rnd(r, W.LANGS.length)] }) },
  { id: 'track.vowel', args: {}, label: 'SING A VOWEL', short: 'VOWEL', noIcon: 'a choice', requires: ['!drum'],
    tip: 'Sing words, or sing every note on one vowel (Ah, Eh, Ee, Oh, Oo) while keeping the words',
    value: { path: c => ['tracks', c.t, 'vowel'], show: v => Math.max(0, W.VOWELS.indexOf(v || 'WORDS')), unshow: i => W.VOWELS[i] || 'WORDS',
      map: v => M.vowelNorm(v) || 'WORDS', choices: () => W.VOWEL_NAMES },
    gen: (c, r) => ({ value: W.VOWELS[rnd(r, W.VOWELS.length)] }) },
  { id: 'section.vowel', args: { k: 'int', t: 'int?', value: 'str' }, writes: ['sections'], label: 'SECTION VOWEL', short: 'VOWEL', noIcon: 'a choice',
    tip: 'Sing words or one vowel in this section alone, keeping the words. Empty uses the track setting',
    when: (c, a) => { const t = a.t ?? c.t; return !!c.s.sections[a.k] && !!c.s.tracks[t] && c.s.tracks[t].mode !== 3 && (a.value === '' || M.vowelNorm(a.value) != null); },
    whyNot: (c, a) => { const t = a.t ?? c.t; return !c.s.sections[a.k] ? 'There is no such section' : !c.s.tracks[t] ? 'There is no such track' : c.s.tracks[t].mode === 3 ? 'Drum hits sing no vowels' : 'Choose Words, Ah, Eh, Ee, Oh, Oo, or empty for the track setting'; },
    gen: (c, r) => { const t = c.s.tracks.findIndex(x => x.mode !== 3); return t < 0 || !c.s.sections.length ? null : { k: rnd(r, c.s.sections.length), t, value: ['', ...W.VOWELS][rnd(r, W.VOWELS.length + 1)] }; },
    run: (c, a) => E.setSectionVowel(c.s, a.k, a.t ?? c.t, a.value === '' ? '' : (M.vowelNorm(a.value) || '')) },
  { id: 'track.wordsFrom', args: {}, label: 'SAME WORDS AS', short: 'WORDS', noIcon: 'a choice', requires: ['!drum'], tip: "Sing another track's words, each note the syllable sounding as it starts",
    // (its value is the choice's place, 0 its own, then track + 1; a choice of itself
    // is no choice: back to its own. The song keeps the track, -1 its own)
    value: { path: c => ['tracks', c.t, 'wordsFrom'], show: v => v == null || v < 0 ? 0 : v + 1, map: (v, c) => { const t = (v | 0) - 1; return t === c.t ? -1 : t; },
      choices: c => ['ITS OWN'].concat(M.song.tracks.map((x, k) => k === (c || C.ctx()).t ? '(' + x.name + ')' : x.name)) },
    gen: (c, r) => ({ value: rnd(r, M.song.tracks.length + 1) }) },
]);
C.defs('track', [
  { id: 'track.playsInto', args: { t: 'int?' }, label: 'PLAYS INTO', short: 'INTO', noIcon: 'a choice', tip: "Play another track's instrument: a piano's two hands on one piano",
    // (its value counts as track.wordsFrom's: 0 its own, then track + 1)
    when: (c, a) => { const t = a.t ?? c.t, to = (a.value | 0) - 1; return !!c.s.tracks[t] && (a.value == null || to < 0 || !E.whyNotInto(c.s, t, to)); },
    whyNot: (c, a) => E.whyNotInto(c.s, a.t ?? c.t, (a.value | 0) - 1),
    value: { path: (c, a) => ['tracks', a?.t ?? c.t, 'playsInto'], show: v => v == null || v < 0 ? 0 : v + 1, map: v => v > 0 ? (v | 0) - 1 : undefined,
      choices: () => ['ITS OWN'].concat(M.song.tracks.map(x => x.name)) },
    gen: (c, r) => ({ value: rnd(r, M.song.tracks.length + 1) }) },
  // (the same singer, with patterns as long and nothing in them)
  { id: 'words.track', args: {}, writes: ['tracks', 'scenes', 'sections', 'micro', 'tables'], label: 'A SECOND TRACK FOR OTHER WORDS', short: 'SECOND TRACK', icon: 'plus', requires: ['!drum', 'tracks.room'],
    tip: 'One track sings one line of words. This makes a second with the same singer, and its notes and words are for you to write', whyNot: () => 'It takes a track of its own, and the song has all ' + A.maxTracks() + '. Remove one first',
    gen: () => ({}),
    run: c => {
      const n = c.t + 1, empty = c.tr.patterns.map(p => E.newPattern(p.name, p.len)), names = new Set(c.s.tracks.map(x => x.name));
      let i = 2; while (names.has(c.tr.name.slice(0, 21) + ' ' + i)) i++;
      A.U.track = n;
      return E.duplicateTrack(c.s, c.t).concat(O.set(['tracks', n, 'patterns'], empty), O.set(['tracks', n, 'name'], c.tr.name.slice(0, 21) + ' ' + i), O.set(['tracks', n, 'lyric'], ''), O.set(['tracks', n, 'word'], 0),
        O.set(['tracks', n, 'wordsFrom'], undefined));
    } },
]);
// ======================================================================= the words above the notes (NOTES's roll)
// Each onset's word sits on its top note's top edge (a chord shares it); a note with a word of its own shows it above
// itself, moved along when another word is in the way. A melisma is a line from the syllable before to the note's end,
// as in sheet music. Words come from the notes (or, singing another track's words, from what the engine says).
/** @type {(c: CommandCtx, i: number) => string} */
const own = (c, i) => { const n = c.pat.notes[i]; if (!n) return ''; if (/** @type {number} */ (c.tr.wordsFrom) >= 0) { const x = W.notes(c.t, c.p)[i]; return x && x.from != null ? (x.kind === 1 ? '' : x.kind === 2 ? '_' : x.w) : ''; } return W.text(n); };
// the onset's shared word: the highest note's that has one
const sharedOf = (/** @type {CommandCtx} */ c, /** @type {number[]} */ g) => { for (const i of g) if (own(c, i)) return i; return g[0]; };
// the note a click on note i edits: its own word, or (it has none) its chord's
W.target = (c, i) => { const g = W.onsets(c.pat).find(x => x.includes(i)) || [i]; return own(c, i) ? i : sharedOf(c, g); };
// what to draw: [{i (the note it sits on), e (the note it edits), txt, top}] an onset at a time
W.labels = c => {
  const q = c.pat;
  /** @type {WordLabel[]} */
  const out = [];
  W.onsets(q).forEach(g => {
    const sh = sharedOf(c, g), st = own(c, sh);
    out.push({ i: g[0], e: sh, txt: st, top: true, g });
    if (/** @type {number} */ (c.tr.wordsFrom) >= 0) { // (borrowed: a lower place's word when it is not the top's)
      g.slice(1).forEach(i => { const t = own(c, i); if (t && t !== st) out.push({ i, e: i, txt: t, top: false, g }); });
    } else g.slice(1).forEach(i => { if (i !== sh && W.text(q.notes[i])) out.push({ i, e: i, txt: W.text(q.notes[i]), top: false, g }); });
  });
  return out;
};
W.shows = tr => !!tr && tr.mode !== 3 && (W.sings(tr) || tr.patterns.some(q => q.notes.some(n => n.w || n.ph)));
// ======================================================================= typing the words in place (spec 21.x)
// a typing session is one undo step: the store's seal (at each key's release) waits until it ends
{ const seal0 = Doc.seal; Doc.seal = () => { if (W.editing()) return; seal0(); }; }
// ======================================================================= the menus: WORDS (LYRIC, SAY IT, the language, the words of another track) and SAY IT AS
W.menuItems = c => {
  const lang = W.lang(c.tr), vowel = W.vowel(c.tr), from = c.tr.wordsFrom;
  /** @type {MenuItem[]} */
  const head = [{ cmd: 'words.open', label: 'LYRIC…' }, { cmd: 'voice.say', label: 'SAY IT' }, { sep: true, label: 'SING' }];
  return head
    .concat(W.VOWELS.map((v, k) => ({ cmd: 'track.vowel', args: { value: v }, label: W.VOWEL_NAMES[k] ?? v, on: vowel === v, icon: vowel === v ? 'check' : null })))
    .concat([{ sep: true, label: 'LANGUAGE' }])
    .concat(W.LANGS.map((l, k) => ({ cmd: 'track.lang', args: { value: l }, label: W.LANG_NAMES[k] ?? l, on: lang === l, icon: lang === l ? 'check' : null })))
    .concat([{ sep: true, label: 'SAME WORDS AS' }, { cmd: 'track.wordsFrom', args: { value: 0 }, label: 'ITS OWN', icon: !(/** @type {number} */ (from) >= 0) ? 'check' : null }])
    .concat(/** @type {MenuItem[]} */ (M.song.tracks.map((x, k) => k === c.t || x.mode === 3 ? null : { cmd: 'track.wordsFrom', args: { value: k + 1 }, label: x.name, icon: from === k ? 'check' : null }).filter(Boolean)));
};
W.pronItems = (c, word, x) => {
  const pr = W.pron(word, W.lang(c.tr));
  return /** @type {MenuItem[]} */ ([{ cmd: 'words.pron', args: { word }, label: 'SAY IT AS…' }, { cmd: 'words.unpron', args: { word }, label: 'AS THE DICTIONARY HAS IT' }])
    .concat((pr.alts || []).filter(a => a !== x.wph).map(a => ({ cmd: 'words.pron', args: { word, value: a }, label: a })));
};
// ======================================================================= the syllable a note shows
W.label = (c, i) => { const L = W.labels(c).find(x => x.i === i || (!x.top && x.e === i)); return L ? L.txt : ''; };
// the words a track sings, for a line of text (SOUND's button): its pattern's syllables joined
W.summary = tr => { const q = tr.patterns[tr.cur || 0] || tr.patterns[0]; if (!q || !q.notes.length) return ''; return W.lineText(q, W.onsets(q)); };
})();
