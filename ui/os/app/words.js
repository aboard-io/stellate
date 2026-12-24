// STELLATE 88 core: WORDS, the lyrics over the notes (docs/STELLATE88.md 21 and 40) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const U = window.S88State.U;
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
W.LANGS = (PH() && PH().LANGS) || ['EN', 'LA', 'JA', 'ES', 'KO', 'FR', 'DE', 'IT', 'PT', 'IPA'];
W.LANG_NAMES = (PH() && PH().LANG_NAMES) || ['ENGLISH', 'CHURCH LATIN', 'JAPANESE', 'SPANISH', 'KOREAN', 'FRENCH', 'GERMAN', 'ITALIAN', 'PORTUGUESE', 'IPA'];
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
W.sings = tr => !!tr && tr.mode !== 3 && !!tr.patch && (tr.patch.ops || []).some((/** @type {Operator} */ o) => o && o.type === 'VOICE');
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
// the words on a line of notes as text to retype ("hal-le-lu-jah love - me")
W.lineText = (pat, groups) => {
  const toks = groups.map(g => { const n = pat.notes[g.find(i => W.text(pat.notes[i])) != null ? /** @type {number} */ (g.find(i => W.text(pat.notes[i]))) : g[0]]; return W.text(n) || '-'; });
  while (toks.length && toks[toks.length - 1] === '-') toks.pop();
  let s = '';
  toks.forEach((t, k) => { const prev = k ? toks[k - 1] : ''; s += !k ? t : (prev.length > 1 && prev.endsWith('-') && prev[0] !== '/' ? '' : ' ') + t; });
  return s;
};
// a syllable as note fields (empty ones go)
/** @type {(y: Partial<WordSyl> | null | undefined) => Partial<Note>} */
const fields = y => { const w = y && y.w ? String(y.w).slice(0, 24) : undefined, ph = y && y.ph ? String(y.ph).slice(0, 64) : undefined; return { w: ph ? undefined : w, ph }; };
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
const ARPA = /^\s*\/?\s*([A-Za-z]{1,2}[012]?\s*)+\/?\s*$/;
// ======================================================================= the commands
const hasNote = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!c.pat.notes[a.i];
const noteArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => c.pat.notes.length ? { i: rnd(r, c.pat.notes.length) } : null;
C.need('words.note', hasNote, 'the note it names (i)');
C.defs('notes', [
  { id: 'words.open', args: {}, label: 'LYRIC', short: 'LYRIC', icon: 'pVoice', requires: ['!drum', 'notes'], tip: 'Type the words for the notes picked, or for the whole pattern',
    gen: () => ({}), run: c => { W.openLyric(c); } },
  { id: 'words.set', args: { idxs: 'list', syl: 'list' }, label: 'WRITE THE WORDS', icon: 'pencil', when: (c, a) => !c.drum && Array.isArray(a.idxs) && a.idxs.length > 0 && a.idxs.every(i => !!c.pat.notes[i]) && Array.isArray(a.syl),
    tip: 'Put the syllables typed onto the notes, one a note', gen: (c, r) => c.pat.notes.length ? { idxs: c.pat.notes.map((_, i) => i).filter(() => r() < 0.7).concat([0]), syl: ['la', 'lu-', 'ly', '-', '_', 'oh'].slice(rnd(r, 3)).map(w => ({ w })) } : null,
    run: (c, a) => W.write(c, a.idxs, a.syl) },
  // a whole lyric, over every pattern of the track in the order the song plays them, so a later scene goes on where the one before
  // stopped; it starts again when it runs out. syl: its syllables where the caller has them from the engine
  { id: 'words.flow', args: { syl: 'list?', text: 'str' }, writes: ['tracks'], label: 'WORDS OVER THE SONG', icon: 'pVoice', requires: ['!drum'], tip: 'A lyric over every pattern of this track, in the order the song plays them. No text takes the words away',
    gen: (c, r) => ({ text: ['la lu- ly oh', 'river run', ''][rnd(r, 3)] }),
    run: (c, a) => { const text = String(a.text).trim().slice(0, 2000), syl = !text ? [] : a.syl && a.syl.length ? a.syl : W.split(text, W.lang(c.tr)), ops = [O.set(['tracks', c.t, 'lyric'], text), O.set(['tracks', c.t, 'word'], 0)];
      const order = [...new Set(c.s.sections.map(x => E.sceneOf(c.s, c.s.sections.indexOf(x))?.pats[c.t] ?? -1).concat(c.tr.cur || 0, c.tr.patterns.map((_, i) => i)))].filter(p => !!c.tr.patterns[p]);
      let d = O.applyAll(c.s, ops), at = 0;
      for (const p of order) { const tr = d.tracks[c.t], pat = tr.patterns[p], idxs = pat.notes.map((_, i) => i), n = W.onsets(pat).length; if (!n) continue;
        const o = W.write({ ...c, s: d, tr, p, pat }, idxs, Array.from({ length: n }, (_, k) => syl.length ? syl[(at + k) % syl.length] : null)); at += n; ops.push(...o); d = O.applyAll(d, o); }
      return ops; } },
  { id: 'track.lyric', args: {}, label: 'LYRIC', noIcon: 'text', requires: ['!drum'], tip: 'The words a singing track takes, one a note, where its notes have none of their own', value: { path: c => ['tracks', c.t, 'lyric'] }, gen: (c, r) => ({ value: ['la lu ly', 'oh river', ''][rnd(r, 3)] }) },
  { id: 'track.word', args: {}, label: 'NEXT WORD', noIcon: 'a number', requires: ['!drum'], tip: 'Which word of the lyric is sung next. 0 is the first', value: { path: c => ['tracks', c.t, 'word'] }, gen: (c, r) => ({ value: rnd(r, 8) }) },
  { id: 'note.word', args: { i: 'int' }, label: 'RETYPE THE SYLLABLE', icon: 'rename', requires: ['!drum', 'words.note'], tip: 'Retype what this note sings, or its sounds in slashes',
    prompt: { title: 'THE SYLLABLE', text: 'What this note sings. A hyphen after it goes on into the next note. Sounds go in slashes like /HH AY1/', value: (c, a) => W.text(c.pat.notes[a.i]), max: 64, upper: false },
    gen: (c, r) => { const x = noteArgs(c, r); return x && Object.assign(x, { value: ['la', 'hal-', '-', '_', '/HH AY1/', 'oh'][rnd(r, 6)] }); }, run: (c, a) => W.retype(c, a.i, a.value) },
  { id: 'words.edit', args: { i: 'int' }, label: 'TYPE THE WORDS', icon: 'rename', requires: ['!drum', 'words.note'], tip: 'Type the word above this note. Space or a hyphen goes on to the next',
    gen: noteArgs, run: (c, a) => { W.startEdit(W.target(c, a.i)); } },
  { id: 'menu.words', screen: 'It opens a list on the page', args: { open: 'fn?' }, label: 'WORDS', icon: 'pVoice', requires: ['!drum'], tip: 'The words: LYRIC, SAY IT, the language, the words of another track', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'menu.pron', args: {}, label: 'SAY IT AS', icon: 'caret', requires: ['!drum'], tip: "How this word is said: the song's own way, or the dictionary's", gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'voice.say', args: {}, label: 'SAY IT', short: 'SAY IT', icon: 'speaker', tip: 'Speak the words of this pattern once', gen: () => ({}), run: c => { if (M.say) M.say(c.t); } },
  { id: 'note.lead', args: { i: 'int', value: 'int' }, label: 'CONSONANTS EARLY', noIcon: "a drag on the word's left edge", requires: ['!drum', 'words.note'], tip: 'How early its consonants start before the beat',
    gen: (c, r) => { const x = noteArgs(c, r); return x && Object.assign(x, { value: r() < 0.2 ? -1 : rnd(r, 250) }); },
    run: (c, a) => E.setNote(c.s, c.t, c.p, a.i, { cl: a.value == null || a.value < 0 ? undefined : clamp(Math.round(a.value), 0, 400) }) },
  { id: 'words.pick', args: { i: 'int' }, label: 'SHOW ITS WORD', noIcon: 'a click on a word', when: (c, a) => a.i === -1 || hasNote(c, a), tip: "Show how this note's word is sung, or put it away",
    gen: (c, r) => r() < 0.2 ? { i: -1 } : noteArgs(c, r), run: (c, a) => { U.words.pick = a.i; } },
  { id: 'words.pron', args: { word: 'str' }, label: 'SAY IT THIS WAY', icon: 'rename', when: (c, a) => typeof a.word === 'string' && /^[a-z'\u0080-￿]+$/.test(a.word) && (a.value === undefined || ARPA.test(a.value)),
    tip: 'How this word sounds everywhere in this song, in sounds like R IY1 D',
    prompt: { title: 'SAY IT THIS WAY', text: 'Its sounds, as the dictionary writes them. A vowel has 1 when it is stressed', value: (c, a) => ((c.s.pron || {})[a.word]) || W.pron(a.word, W.lang(c.tr)).ph, max: 64 },
    gen: (c, r) => ({ word: ['read', 'live', 'tomato', 'river'][rnd(r, 4)], value: ['R IY1 D', 'L AY1 V', 'T AH0 M AA1 T OW2', 'R IH1 V ER0'][rnd(r, 4)] }),
    run: (c, a) => { const v = String(a.value).replace(/\//g, ' ').trim().toUpperCase().replace(/\s+/g, ' '); return c.s.pron ? [O.set(['pron', a.word], v)] : [O.set(['pron'], { [a.word]: v })]; } },
  { id: 'words.unpron', args: { word: 'str' }, label: 'AS THE DICTIONARY HAS IT', icon: 'init', when: (c, a) => !!(c.s.pron && c.s.pron[a.word] != null), tip: 'This word goes back to how the dictionary says it',
    gen: c => { const k = Object.keys(c.s.pron || {}); return k.length ? { word: k[0] } : null; }, needs: () => ['words.pron', { word: 'read', value: 'R IY1 D' }],
    run: (c, a) => Object.keys(/** @type {Record<string, string>} */ (c.s.pron)).length === 1 ? [O.set(['pron'], undefined)] : [O.set(['pron', a.word], undefined)] },
  { id: 'track.lang', args: {}, label: 'LANGUAGE', short: 'LANGUAGE', noIcon: 'a choice', requires: ['!drum'], tip: 'The language its words are in: English, church Latin or Japanese',
    value: { path: c => ['tracks', c.t, 'lang'], show: v => Math.max(0, W.LANGS.indexOf(v || 'EN')), unshow: i => W.LANGS[i] || 'EN', choices: () => W.LANG_NAMES }, gen: (c, r) => ({ value: W.LANGS[rnd(r, W.LANGS.length)] }) },
  { id: 'track.wordsFrom', args: {}, label: 'SAME WORDS AS', short: 'WORDS', noIcon: 'a choice', requires: ['!drum'], tip: "Sing another track's words, each note the syllable sounding as it starts",
    // (its value is the choice's place, as vid.from's and vid.karaFrom's: 0 its own, then track + 1; a choice of itself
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
  const lang = W.lang(c.tr), from = c.tr.wordsFrom;
  return /** @type {MenuItem[]} */ ([{ cmd: 'words.open', label: 'LYRIC…' }, { cmd: 'voice.say', label: 'SAY IT' }, { sep: true, label: 'LANGUAGE' }])
    .concat(W.LANGS.map((l, k) => ({ cmd: 'track.lang', args: { value: l }, label: W.LANG_NAMES[k], on: lang === l, icon: lang === l ? 'check' : null })))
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
