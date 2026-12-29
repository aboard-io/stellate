// STELLATE 88 core: MORE THAN ONE NOTE AT A TIME on a track that sings (docs/STELLATE88.md 21): the logic and commands, no drawing.
// A track has one line of words. What becomes of the notes under the tune, or of a second voice, is one choice, kept in the track
// (manyVoices, .how):
//   TOGETHER  every note of a chord sings the same syllable
//   DOUBLE    the line twice, on the same note or an octave apart, by two singers who are never quite together
//   ECHO      the same words again some beats later, on a track of its own
//   TOP       the top note alone; the notes under it stay in the pattern, and are silent
//   THIRD     a second voice a third above the tune or below it, with the same words, on a track of its own
//   HUM       the top note has the words, and the notes under it hum, on a track of their own
// The track of an echo or a hum says whose it is (voiceOf). Nothing is written on it by hand: a rule makes its notes from the
// other's after every change, in the same undo step. Different words at once want a second track: words.track makes one.
(function () {
'use strict';
const M = window.S88, C = window.S88C, O = window.S88Ops, E = window.S88Edits, Doc = window.S88Doc, A = window.S88App, W = A.W;
const HOWS = /** @type {ManyVoices['how'][]} */ (['TOGETHER', 'DOUBLE', 'ECHO', 'THIRD', 'TOP', 'HUM']);
W.HOWS = HOWS;
const MOST = 8, TIMED = /** @type {const} */ (['div', 'lang', 'cur', 'groove', 'shuffle', 'clock']);
/** the notes under the top one are silent @param {string | undefined} how */ const alone = how => how === 'TOP' || how === 'HUM';
/** it takes a second track @param {string | undefined} how */ const apart = how => how === 'ECHO' || how === 'HUM' || how === 'THIRD';
const T = (/** @type {number} */ t, /** @type {(string | number)[]} */ ...more) => ['tracks', t, ...more];

/** the operator of a track that sings, and where it is @param {Track | undefined} tr @returns {{ o: any, i: number, one: boolean } | null} */
const singer = tr => {
  const ops = M.layers(tr?.patch), her = M.singerOf(tr?.patch), i = her ? ops.indexOf(her) : ops.findIndex((/** @type {any} */ o) => o?.type === 'VOICE');
  return i < 0 ? null : { o: ops[i], i, one: !!her }; // (one: THE SINGER, whose group shares the notes of a chord)
};
const chords = (/** @type {Track} */ tr) => tr.patterns.reduce((n, p) => Math.max(n, ...W.onsets(p).map(g => g.length)), 0);
W.chords = chords;
W.how = tr => {
  const s = singer(tr);
  return tr.manyVoices?.how || (s?.one && (s.o.choir | 0) < 2 ? 'TOP' : 'TOGETHER');
};
W.second = (s, t) => s.tracks.findIndex(x => x.voiceOf === t);

// ======================================================================= the notes of a second voice
/** the same line, so many steps later. What would begin after the end is not sung @param {Pattern} p @param {number} by @returns {Note[]} */
const echo = (p, by) => p.notes.flatMap(n => {
  const at = Math.round((n.s + (n.o || 0) / 100 + by) * 100) / 100, s = Math.floor(at + 1e-6);
  return n.s >= p.len || s >= p.len ? [] : [M.note({ ...n, s, o: Math.round((at - s) * 100), l: Math.min(n.l ?? 1, p.len - s), id: 0, lines: [] })];
});
/** the notes under the tune, on one vowel from each breath to the next @param {Pattern} p @param {string} vowel @returns {Note[]} */
const hum = (p, vowel) => {
  let end = -1;
  return W.onsets(p).flatMap(g => g.slice(1).filter(i => p.notes[i].s < p.len).map((i, k) => {
    const n = p.notes[i], on = n.s <= end + 0.01;
    if (k === 0) end = n.s + (n.l ?? 1);
    return M.note({ s: n.s, n: n.n, l: n.l, v: n.v, o: n.o, ...(k ? {} : { w: on ? '-' : vowel }) });
  }));
};
/** the tune a third away, in the key: three or four keys, whichever the scale has @param {Song} s @param {Track} lead @param {Pattern} p @param {boolean} above @returns {Note[]} */
const third = (s, lead, p, above) => W.onsets(p).flatMap(g => {
  const n = p.notes[g[0]], per = M.perOctave(s, lead), word = p.notes[g.find(i => W.text(p.notes[i])) ?? g[0]];
  if (n.s >= p.len) return [];
  const near = [4, 3, 5].map(d => n.n + Math.round(d * per / 12) * (above ? 1 : -1)), to = near.find(x => M.inScale(x, /** @type {any} */ (s), lead)) ?? near[0];
  return to < 0 || to > 127 ? [] : [M.note({ ...n, n: to, w: word.w, ph: word.ph, id: 0, lines: [] })];
});
/** @param {Song} s @param {Track} lead @param {Pattern} p @returns {Pattern} */
const derived = (s, lead, p) => {
  const m = /** @type {ManyVoices} */ (lead.manyVoices), beat = 4 / (M._internal.DIV_STEPS[lead.div ?? 1] || 1);
  const notes = m.how === 'ECHO' ? echo(p, (m.beats ?? 2) * beat) : m.how === 'THIRD' ? third(s, lead, p, m.third === 'ABOVE') : hum(p, m.hum === 'AH' ? 'ah' : 'ooh');
  return { ...E.newPattern(p.name, p.len), notes: notes.map(n => { const { ink, ...q } = /** @type {any} */ (n); return q; }), mangles: m.how !== 'HUM' ? O.clone(p.mangles || []) : [] };
};
W.echoLoses = tr => tr.manyVoices?.how !== 'ECHO' ? 0
  : tr.patterns.reduce((n, p) => n + p.notes.filter(x => x.s < p.len).length - echo(p, (tr.manyVoices?.beats ?? 2) * 4 / (M._internal.DIV_STEPS[tr.div ?? 1] || 1)).length, 0);

// ======================================================================= what is made from the choice, after every change
/** the notes under the top one silent, or heard again @param {Song} s @param {number} t @param {boolean} quiet @returns {Op[]} */
const under = (s, t, quiet) => s.tracks[t].patterns.flatMap((p, i) => W.onsets(p).flatMap(g => g.flatMap((k, rank) => {
  const n = p.notes[k], want = quiet && rank ? 0 : n.p === 0 ? 100 : n.p;
  return want === n.p ? [] : [O.set(T(t, 'patterns', i, 'notes', k, 'p'), want)];
})));
/** as many singers as the choice needs @param {Song} s @param {number} t @param {number} least @returns {Op[]} */
const enough = (s, t, least) => {
  const v = singer(s.tracks[t]), n = Math.min(v?.one ? MOST : 4, least);
  return v && (v.o.choir | 0) < n ? [O.set(T(t, 'patch', 'ops', v.i, 'choir'), n)] : [];
};
/** @param {Song} s @param {number} t the one with the words @param {number} f the one that follows @returns {Op[]} */
const follow = (s, t, f) => {
  const lead = s.tracks[t], tr = s.tracks[f], same = tr.patterns.length === lead.patterns.length, made = lead.patterns.map(p => derived(s, lead, p));
  const is = (/** @type {Pattern} */ a, /** @type {Pattern} */ b) => a.name === b.name && a.len === b.len && O.equal(a.notes, b.notes) && O.equal(a.mangles || [], b.mangles);
  const ops = !same ? [O.set(T(f, 'patterns'), made)] : made.flatMap((p, i) => is(tr.patterns[i], p) ? [] : [O.set(T(f, 'patterns', i), p)]);
  for (const k of TIMED) if (!O.equal(tr[k], lead[k])) ops.push(O.set(T(f, k), lead[k]));
  s.scenes.forEach((sc, k) => { const p = sc.pats[t] ?? -1; if ((sc.pats[f] ?? -1) !== p) ops.push(O.set(['scenes', k, 'pats', f], p)); });
  return ops;
};
/** @param {Song} s @returns {Op[]} */
const settle = s => {
  /** @type {Op[]} */ const ops = [];
  const add = (/** @type {Op[]} */ more) => { ops.push(...more); s = O.applyAll(s, more); };
  s.tracks.forEach((tr, t) => {
    const lead = tr.voiceOf == null || tr.voiceOf < 0 ? null : s.tracks[tr.voiceOf];
    // (whoever it followed sings another way now: it is a track like any other)
    if (lead !== null && (!lead || !apart(lead.manyVoices?.how) || W.second(s, /** @type {number} */ (tr.voiceOf)) !== t)) add([O.set(T(t, 'voiceOf'), undefined)]);
  });
  s.tracks.forEach((tr, t) => {
    const m = tr.manyVoices;
    if (!m) return;
    const f = W.second(s, t);
    if (apart(m.how) && f < 0) return add([O.set(T(t, 'manyVoices'), undefined), ...(alone(m.how) ? under(s, t, false) : [])]);
    if (alone(m.how)) add(under(s, t, true));
    if (m.how === 'TOGETHER' && singer(tr)?.one) add(enough(s, t, chords(tr)));
    if (m.how === 'DOUBLE') add(enough(s, t, singer(tr)?.one ? 2 * Math.max(1, chords(tr)) : 2));
    if (f < 0) return;
    add(follow(s, t, f));
    if (m.how === 'HUM' && singer(s.tracks[f])?.one) add(enough(s, f, chords(s.tracks[f])));
  });
  return ops;
};
/** every op writes the notes of a track that follows another @param {Song} s @param {Op[]} [ops] */
const byHand = (s, ops) => !!ops?.length && ops.every(o => o.path[0] === 'tracks' && o.path[2] === 'patterns' && (s.tracks[/** @type {number} */ (o.path[1])]?.voiceOf ?? -1) >= 0);
Doc.rules.push((was, s, ops) => {
  if (was && was.tracks === s.tracks && was.scenes === s.scenes && was.key === s.key && was.scale === s.scale && was.tuning === s.tuning || !s.tracks?.some(x => x.manyVoices || (x.voiceOf ?? -1) >= 0)) return null;
  if (was && byHand(s, ops)) return { no: 'These notes follow the track that has the words. Change them there' };
  const more = settle(s);
  return more.length ? more : null;
});

// ======================================================================= the choice
/** what a singer is set to for it, over what they were @param {{ o: any, one: boolean }} v @param {ManyVoices} m */
const asked = (v, m) => m.how !== 'DOUBLE' ? {} : m.apart === 'OCTAVE'
  // (a group of THE SINGER takes its octave as a woman and a man: a low tune an octave up would come down to the same note)
  ? { choir: Math.max(2, v.o.choir | 0), harmony: v.one ? 0 : 1, mixed: v.one ? 1 : 0 } : { choir: Math.max(2, v.o.choir | 0), harmony: 0, mixed: 0 };
/** @param {CommandCtx} c @param {ManyVoices} to @returns {Op[]} */
const choose = (c, to) => {
  /** @type {Op[]} */ const ops = [];
  let s = c.s, t = c.t;
  const add = (/** @type {Op[]} */ more) => { ops.push(...more); s = O.applyAll(s, more); }, at = (/** @type {number} */ i, /** @type {any} */ set) => Object.entries(set).map(([k, v]) => O.set(T(t, 'patch', 'ops', i, k), v));
  const was = s.tracks[t].manyVoices, v = singer(s.tracks[t]);
  if (v && was?.was) add(at(v.i, was.was));
  if (alone(was?.how) && !alone(to.how)) add(under(s, t, false));
  const f = W.second(s, t);
  if (f >= 0 && !apart(to.how)) { add(E.removeTrack(s, f)); if (f < t) A.U.track = --t; }
  const now = singer(s.tracks[t]), o = now?.o || {};
  add([O.set(T(t, 'manyVoices'), { ...to, was: { choir: o.choir ?? 1, harmony: o.harmony ?? 0, mixed: o.mixed ?? 0 } })]);
  if (now) add(at(now.i, asked(now, to)));
  if (apart(to.how)) {
    if (f < 0) add(E.duplicateTrack(s, t).concat(O.set(T(t + 1, 'chalk'), undefined), O.set(T(t + 1, 'voiceOf'), t), O.set(T(t + 1, 'manyVoices'), undefined), O.set(T(t + 1, 'wordsFrom'), undefined), O.set(T(t + 1, 'level'), Math.round((s.tracks[t].level ?? 80) * 0.75))));
    const tag = { ECHO: ' ECHO', THIRD: ' HARMONY' }[/** @type {string} */ (to.how)] || ' HUM';
    add([O.set(T(W.second(s, t), 'name'), s.tracks[t].name.slice(0, 24 - tag.length) + tag)]);
  }
  return ops;
};
const full = (/** @type {CommandCtx} */ c) => c.s.tracks.length >= A.maxTracks();
const FULL = 'It takes a track of its own, and the song has all ' + A.maxTracks() + '. Remove one first';
const notesOn = (/** @type {Track} */ tr) => tr.patterns.some(p => p.notes.length > 0);
C.defs('notes', [
  { id: 'words.voices', args: { how: 'str', beats: 'num?', apart: 'str?', hum: 'str?', third: 'str?' }, writes: ['tracks', 'scenes', 'sections'], label: 'MORE THAN ONE NOTE AT A TIME', short: 'VOICES', noIcon: 'a choice', requires: ['!drum'],
    tip: 'Who sings a chord, or a second voice: together, the line doubled, an echo of it, a third above or below, the top note only, or a hum under it',
    when: (c, a) => !c.drum && !!singer(c.tr) && !((c.tr.voiceOf ?? -1) >= 0) && HOWS.includes(a.how) && !(apart(a.how) && (W.second(c.s, c.t) < 0 && full(c) || !notesOn(c.tr))),
    whyNot: (c, a) => (c.tr.voiceOf ?? -1) >= 0 ? 'This track follows another. Choose it on the track that has the words' : !singer(c.tr) ? 'Nobody sings on this track'
      : !HOWS.includes(a.how) ? 'how is ' + HOWS.join(', ') : apart(a.how) && !notesOn(c.tr) ? 'This track has no notes for a second voice to follow' : FULL,
    gen: (c, r) => ({ how: HOWS[Math.floor(r() * HOWS.length)], beats: 1 + Math.floor(r() * 4), apart: r() < 0.5 ? 'SAME' : 'OCTAVE', hum: r() < 0.5 ? 'OO' : 'AH', third: r() < 0.5 ? 'ABOVE' : 'BELOW' }),
    next: (c, a) => (a.how === 'THIRD' ? [{ command: 'words.voices', args: { how: 'THIRD', third: c.tr.manyVoices?.third === 'ABOVE' ? 'BELOW' : 'ABOVE' }, why: 'The same on the other side of the tune' }]
      : a.how === 'ECHO' ? [1, 2, 4].filter(b => b !== c.tr.manyVoices?.beats).map(beats => ({ command: 'words.voices', args: { how: 'ECHO', beats }, why: 'Another distance' }))
      : [{ command: 'words.voices', args: { how: 'THIRD' }, why: 'A harmony, with the same words' }]),
    run: (c, a) => {
      const m = /** @type {Partial<ManyVoices>} */ (c.tr.manyVoices || {});
      return choose(c, { how: a.how, beats: Math.max(0.25, Math.min(32, a.beats ?? m.beats ?? 2)), apart: a.apart ?? m.apart ?? 'SAME', hum: a.hum ?? m.hum ?? 'OO', third: a.third ?? m.third ?? 'BELOW' });
    } },
  // (the same singer, with patterns as long and nothing in them)
  { id: 'words.track', args: {}, writes: ['tracks', 'scenes', 'sections'], label: 'A SECOND TRACK FOR OTHER WORDS', short: 'SECOND TRACK', icon: 'plus', requires: ['!drum', 'tracks.room'],
    tip: 'One track sings one line of words. This makes a second with the same singer, and its notes and words are for you to write', whyNot: () => FULL,
    gen: () => ({}),
    run: c => {
      const n = c.t + 1, empty = c.tr.patterns.map(p => E.newPattern(p.name, p.len)), names = new Set(c.s.tracks.map(x => x.name));
      let i = 2; while (names.has(c.tr.name.slice(0, 21) + ' ' + i)) i++;
      const was = c.tr.manyVoices?.was, v = singer(c.tr);
      A.U.track = n;
      return E.duplicateTrack(c.s, c.t).concat(O.set(T(n, 'patterns'), empty), O.set(T(n, 'name'), c.tr.name.slice(0, 21) + ' ' + i), O.set(T(n, 'lyric'), ''), O.set(T(n, 'word'), 0),
        O.set(T(n, 'wordsFrom'), undefined), O.set(T(n, 'manyVoices'), undefined), v && was ? Object.entries(was).map(([k, x]) => O.set(T(n, 'patch', 'ops', v.i, k), x)) : []);
    } },
]);
})();
