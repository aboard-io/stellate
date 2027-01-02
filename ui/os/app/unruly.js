// S88App.unruly: the commands of the four unruly sequencers (docs/UNRULY.md), frogs.* tide.* purl.* proof.*: what can be done to each
// (ui/os/core/lab-frogs.js, -tide, -purl, -proof) and, for each, keep: what it plays as an ordinary pattern of any track, and what moves
// with it as a lane. No drawing: the page is ui/unruly.js.
//   A.unruly.env(t)                 what a machine has to know of track t of the song
//   A.unruly.track(t)               t if a machine can play it, or the track that is open, or the first it can; -1
//   A.unruly.plan(id, t, o)         what it plays on t. o: { from }
//   A.unruly.listen(id, t, o)       hear that in place of the track's own patterns, the song's as it was; with no id, no more. o: { half(), when it goes on: how many halves of its
//                                   ring have gone by, to() }
//   A.unruly.now                    what is heard so: { id, t, to, goes, half }. take(id, { t, to, goes }) hears it from here on, until the song stops or drop()
//   A.unruly.moves(t)               what a lane of track t may move
(function () {
'use strict';
const W = /** @type {any} */ (window), M = W.S88, A = W.S88App, O = W.S88Ops, C = W.S88C, K = W.S88SeqKit, Store = W.S88LabStore, msg = W.S88L10n.t; if (!K || !Store) return;
const IDS = ['frogs', 'tide', 'purl', 'proof'];
const can = (/** @type {number} */ t) => { const tr = M.song.tracks[t]; return !!tr && tr.mode !== 4 && tr.mode !== 2; };
const track = (/** @type {number | undefined} */ t) => (t != null && t >= 0 ? (can(t) ? t : -1) : can(A.U.track) ? A.U.track : Math.max(M.song.tracks.findIndex((/** @type {any} */ q, /** @type {number} */ i) => can(i) && q.mode !== 3), M.song.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ i) => can(i))));
const env = (/** @type {number} */ t) => K.env(M.song, t), plan = (/** @type {string} */ id, /** @type {number} */ t, o = {}) => K.play(id, env(t), o);
const moves = (/** @type {number} */ t) => { const tr = M.song.tracks[t]; return tr ? A.laneDsts({ s: M.song, t, tr, drum: tr.mode === 3, p: tr.cur ?? 0, pat: tr.patterns[tr.cur ?? 0] }) : []; };
const lane = (/** @type {any} */ r, /** @type {string} */ to) => ({ dst: to, shape: 'GLIDE', intensity: 100, on: 1, play: 'LOOP', vals: r.lane });
const notesOf = (/** @type {any} */ r) => r.notes.map((/** @type {any} */ q) => ({ p: 100, c: 0, r: 1, o: 0, g: 0, a: 0, ...q }));
/** bar B of all that a machine will ever play, counted from where it is set to begin: { r: the bars it is one of, at: which of them } */
const barAt = (/** @type {string} */ id, /** @type {any} */ e, /** @type {number} */ b) => { const s = Store.state(id), n = K.barsOf(s, e), w = Math.floor(b / n), far = Math.min(K.FAR, s.from + w * n); return { r: K.play(id, e, { from: far }), at: b - w * n }; };
/** the bars in half a ring */
const halfOf = (/** @type {string} */ id, /** @type {any} */ e) => Math.max(1, Math.min(8, Math.floor(K.MOST / e.span / 2), Math.max(2, K.barsOf(Store.state(id), e))));
/** what goes round while the machine goes on: a pattern of two halves. While one is heard the other is what comes after it, so the engine
 * always has the next bars before it wants them. HALF: how many halves have gone by */
const ring = (/** @type {string} */ id, /** @type {any} */ e, /** @type {number} */ half) => {
  const h = halfOf(id, e), notes = [], vals = []; for (const x of [0, 1]) { const own = half % 2 === x ? half : half + 1; for (let b = 0; b < h; ++b) { const { r, at } = barAt(id, e, own * h + b), a = at * e.span; for (const q of r.notes) if (q.s >= a && q.s < a + e.span) notes.push({ ...q, s: q.s - a + (x * h + b) * e.span }); vals.push(...r.lane.slice(a, a + e.span)); } }
  return { notes: K.finish(notes, e, 2 * h * e.span), lane: vals, len: 2 * h * e.span };
};
/** @param {string} [id] @param {number} [t] @param {any} [o] */
const listen = (id, t = 0, o = {}) => {
  if (!id) { for (const k of IDS) A.audition.hold('unruly ' + k); return; } const tr = M.song.tracks[t], p = tr.cur ?? 0;
  A.audition.hold('unruly ' + id, { t, p, pat: tr.patterns[p], stays: true, play: (/** @type {any} */ song) => {
    const half = o.half ? o.half() : null, e = K.env(song, t), r = half == null ? K.play(id, e) : ring(id, e, half), to = o.to && o.to(), now = song.tracks[t]; if (!now) return song;
    // (every scene plays it, so that it is heard through the song whether its track had anything there or not)
    return [O.set(['scenes'], song.scenes.map((/** @type {any} */ c) => ({ ...c, pats: c.pats.map((/** @type {number} */ x, /** @type {number} */ i) => (i === t ? p : x)) }))), O.set(['sections'], song.sections.map((/** @type {any} */ c) => (c.pc ? { ...c, pc: c.pc.map((/** @type {number} */ x, /** @type {number} */ i) => (i === t ? -1 : x)) } : c))), O.set(['tracks', t, 'patterns'], now.patterns.map((/** @type {any} */ pat) => { const next = { ...pat, len: r.len, notes: notesOf(r), lanes: to ? [lane(r, to)] : [], subs: [] }; delete next.mangles; delete next.shaped; return next; }))].reduce((all, op) => O.apply(all, op), song);
  } });
};
// ---- a machine heard while the song runs. A track that rests in the scene that plays is started, and rests again when another is chosen
const now = { id: '', t: -1, to: '', goes: true, half: 0, woke: -1, ran: false, from: 0 }, GRACE = 2000;
const rest = () => { if (now.woke >= 0 && A.playing()) M.queuePattern?.(now.woke, -1); now.woke = -1; };
/** what is not told stays as it was */
const take = (/** @type {string} */ id, /** @type {{ t?: number, to?: string, goes?: boolean }} */ { t = now.id === id ? now.t : track(undefined), to, goes } = {}) => {
  if (now.id && (now.id !== id || now.t !== t)) rest();
  if (now.id && now.id !== id) listen();
  if (now.id !== id || now.t !== t || goes != null && goes !== now.goes) now.half = 0;
  if (now.id !== id) Object.assign(now, { ran: A.playing(), from: W.S88Host.now() });
  Object.assign(now, { id, t, to: to ?? (now.id === id ? now.to : ''), goes: goes ?? (now.id === id ? now.goes : true) });
  listen(id, t, { half: () => (now.goes ? now.half : null), to: () => now.to }); M.flush?.();
};
const drop = () => { if (!now.id) return; rest(); now.id = ''; listen(); M.flush?.(); };
const beforeStatus = M.onStatus;
M.onStatus = (/** @type {any} */ st) => {
  beforeStatus?.(st); if (!now.id) return;
  if (!A.playing()) { if (now.ran || W.S88Host.now() - now.from > GRACE) drop(); return; }
  now.ran = true; const { id, t } = now, tr = M.song.tracks[t], step = M.playSteps[t]; if (!tr) return drop();
  if (!A.audition.holds('unruly ' + id)) return take(id); // (a song was loaded, or taken back further than this)
  if (now.woke !== t && step < 0 && M.transport.mode === 'PATTERN' && M.transport.posSteps > 1) { now.woke = t; M.queuePattern?.(t, tr.cur ?? 0); }
  if (now.goes && step >= 0) { const e = env(t); if (Math.floor(step / (halfOf(id, e) * e.span)) % 2 !== now.half % 2) { ++now.half; M.commit?.(); } }
};
const TITLES = /** @type {any} */ ({ frogs: 'frogs-title', tide: 'tide-title', purl: 'purl-title', proof: 'proof-title' }), ICONS = /** @type {any} */ ({ frogs: 'rx:BOUNCE', tide: 'fx:VERBLAB', purl: 'grid16', proof: 'studioFux' });
A.unruly = { IDS, env, track, plan, ring, halfOf, barAt, TITLES, listen, now, take, drop, moves, holds: (/** @type {string} */ id) => A.audition.holds('unruly ' + id) };

/** @typedef {() => number} Rnd */
const pick = (/** @type {Rnd} */ r, /** @type {any[]} */ l) => l[Math.floor(r() * l.length)], n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k), st = (/** @type {string} */ id) => Store.state(id);
const words = (/** @type {string} */ label, /** @type {string} */ tip) => ({ label: () => msg(label), tip: () => msg(tip) });
/** the steps of the scale that track t's pattern plays, first voice only, for a machine that starts from a tune */
const tune = (/** @type {number} */ t, /** @type {number} */ low) => { const tr = M.song.tracks[t], pat = tr && tr.patterns[tr.cur ?? 0], e = env(t), at = new Map(); for (const q of (pat && pat.notes) || []) { const was = at.get(q.s); if (!was || (q.v || 100) > (was.v || 100)) at.set(q.s, q); } return { e, notes: [...at.values()].sort((a, b) => a.s - b.s).map(q => ({ s: Math.floor(q.s), l: q.l || 1, d: K.degree(e, q.n, low) })) }; };
const near = (/** @type {{ d: number }[]} */ l) => { const by = l.length ? -7 * Math.round((l.reduce((a, q) => a + q.d, 0) / l.length - 4) / 7) : 0; return by; };
const from = (/** @type {string} */ act, /** @type {any} */ a) => { // (told a value, it takes it; else the tune of a track)
  if (a.value != null) return a; const t = track(a.t); if (t < 0) return a; const { e, notes } = tune(t, st(act === 'cast' ? 'purl' : 'proof').low); if (!notes.length) return a; const by = near(notes);
  if (act === 'cast') return { ...a, value: notes.slice(0, 16).map(q => q.d + by) }; return { ...a, value: notes.filter(q => q.s < e.span).map(q => [q.s, q.d + by, q.l]) };
};
const taking = (/** @type {string} */ id, /** @type {string} */ act) => ({ whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (a.value == null && track(a.t) >= 0 && !tune(track(a.t), 60).notes.length ? msg('unruly-no-tune') : Store.change(id, st(id), act, from(act, a)).no), when: (/** @type {any} */ _c, /** @type {any} */ a) => !Store.change(id, st(id), act, from(act, a)).no, run: (/** @type {any} */ _c, /** @type {any} */ a) => Store.ops(id, act, from(act, a)).ops });
const common = (/** @type {string} */ id) => [
  { id: id + '.use', act: 'use', args: { value: 'str?' }, ...words('unruly-do-use', 'unruly-do-use-tip'), noIcon: 'a list', choices: () => Store.get(id).presets.map((/** @type {any} */ p) => ({ label: msg(p.say), value: p.id })), get: () => st(id).preset || '', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: pick(r, Store.get(id).presets).id }) },
  { id: id + '.next', act: 'next', args: { by: 'int?' }, ...words('unruly-do-next', 'unruly-do-next-tip'), icon: 'noteLater' },
  { id: id + '.roll', act: 'roll', args: {}, ...words('unruly-do-roll', 'unruly-do-roll-tip'), icon: 'dice' },
  { id: id + '.hear', args: { t: 'int?', to: 'str?', goes: 'bool?', on: 'bool?' }, writes: ['tracks.*.cur'], ...words('unruly-start', 'unruly-do-hear-tip'), icon: 'loop', on: () => now.id === id && A.playing(), gen: () => ({}),
    examples: [{ say: 'hear this machine go round', args: {} }, { say: 'let it move the filter too', args: { to: 'CUTOFF' } }],
    when: (/** @type {any} */ _c, /** @type {any} */ a) => a.on === false || !hearNo(a), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => hearNo(a),
    run: (/** @type {any} */ _c, /** @type {any} */ a) => {
      if (a.on === false) { if (A.playing()) A.transport('STOP'); drop(); return null; }
      const was = A.playing(); take(id, { ...(a.t != null || now.id !== id ? { t: track(a.t) } : {}), to: a.to, goes: a.goes });
      // (the scene that is open goes round: a song starts every pattern again at each of its sections, and the machine would begin again with it)
      if (!was) C.exec('transport.loop', {});
      return null;
    } },
  { id: id + '.keep', args: { t: 'int?', from: 'int?', to: 'str?' }, writes: ['tracks.*.patterns', 'tracks.*.cur'], ...words('unruly-do-keep', 'unruly-do-keep-tip'), icon: 'noteRepeat', gen: () => ({}),
    when: (/** @type {any} */ _c, /** @type {any} */ a) => !keepNo(id, a), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => keepNo(id, a),
    run: (/** @type {any} */ _c, /** @type {any} */ a) => { const t = track(a.t), r = plan(id, t, { from: a.from == null ? undefined : a.from - 1 }); return A.labNotes(t, msg(TITLES[id]) + ' ' + (r.from + 1), r.notes, r.len, a.to ? { lanes: [lane(r, a.to)] } : {}); } },
];
const hearNo = (/** @type {any} */ a) => { const t = track(a.t); return t < 0 ? msg('unruly-no-track') : a.to && !moves(t).includes(a.to) ? msg('unruly-no-move', { name: a.to }) : ''; };
const keepNo = (/** @type {string} */ id, /** @type {any} */ a) => { const t = track(a.t); if (t < 0) return msg('unruly-no-track'); if (a.from != null && !(a.from >= 1 && a.from <= K.FAR + 1)) return msg('unruly-last'); if (a.to && !moves(t).includes(a.to)) return msg('unruly-no-move', { name: a.to }); if (M.song.tracks[t].patterns.length >= 64) return msg('unruly-many'); return plan(id, t, { from: a.from == null ? undefined : a.from - 1 }).notes.length ? '' : msg('unruly-silent'); };
/** @type {Record<string, any[]>} */
const OWN = {
  frogs: [
    { id: 'frogs.add', act: 'add', args: { x: 'int?', y: 'int?', note: 'int?' }, ...words('frogs-do-add', 'frogs-do-add-tip'), icon: 'plus', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ x: n(r, 101), y: n(r, 101), note: n(r, 22) }) },
    { id: 'frogs.place', act: 'place', args: { frog: 'int', x: 'int?', y: 'int?', note: 'int?' }, ...words('frogs-do-place', 'frogs-do-place-tip'), noIcon: 'a move', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => (st('frogs').frogs.length ? { frog: 1 + n(r, st('frogs').frogs.length), x: n(r, 101), y: n(r, 101) } : null) },
    { id: 'frogs.take', act: 'take', args: { frog: 'int' }, ...words('frogs-do-take', 'frogs-do-take-tip'), icon: 'trash', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => (st('frogs').frogs.length ? { frog: 1 + n(r, st('frogs').frogs.length) } : null) },
    { id: 'frogs.heron', act: 'heron', args: { bar: 'int?', x: 'int?', y: 'int?' }, ...words('frogs-do-heron', 'frogs-do-heron-tip'), icon: 'fx:DELAYLAB', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ bar: n(r, 8), x: n(r, 101), y: n(r, 101) }) },
    { id: 'frogs.calm', act: 'calm', args: {}, ...words('frogs-do-calm', 'frogs-do-calm-tip'), icon: 'trash' },
  ],
  tide: [
    { id: 'tide.add', act: 'add', args: { x: 'int?', y: 'int?', note: 'int?' }, ...words('tide-do-add', 'tide-do-add-tip'), icon: 'plus', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ x: n(r, 101), y: n(r, 101), note: n(r, 22) }) },
    { id: 'tide.place', act: 'place', args: { rock: 'int', x: 'int?', y: 'int?', note: 'int?' }, ...words('tide-do-place', 'tide-do-place-tip'), noIcon: 'a move', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => (st('tide').rocks.length ? { rock: 1 + n(r, st('tide').rocks.length), x: n(r, 101), y: n(r, 101) } : null) },
    { id: 'tide.take', act: 'take', args: { rock: 'int' }, ...words('tide-do-take', 'tide-do-take-tip'), icon: 'trash', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => (st('tide').rocks.length ? { rock: 1 + n(r, st('tide').rocks.length) } : null) },
    { id: 'tide.surge', act: 'surge', args: { bar: 'int?', step: 'int?' }, ...words('tide-do-surge', 'tide-do-surge-tip'), icon: 'fx:VERBLAB', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ bar: n(r, 8), step: n(r, 16) }) },
    { id: 'tide.calm', act: 'calm', args: {}, ...words('tide-do-calm', 'tide-do-calm-tip'), icon: 'trash' },
  ],
  purl: [
    { id: 'purl.cast', args: { t: 'int?', value: 'any?' }, writes: ['labs'], ...words('purl-do-cast', 'purl-do-cast-tip'), icon: 'import', gen: () => ({ value: '0 4 7 4 9 7' }), ...taking('purl', 'cast') },
    { id: 'purl.note', act: 'note', args: { stitch: 'int', value: 'int?' }, ...words('purl-do-note', 'purl-do-note-tip'), noIcon: 'a move', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ stitch: 1 + n(r, st('purl').cast.length), value: n(r, 14) }) },
    { id: 'purl.stitch', act: 'stitch', args: { row: 'int', stitch: 'int', kind: 'str?' }, ...words('purl-do-stitch', 'purl-do-stitch-tip'), noIcon: 'a cell', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ row: 1 + n(r, st('purl').chart.length), stitch: 1 + n(r, st('purl').chart[0].length), kind: pick(r, [...'kpsotc']) }) },
    { id: 'purl.chart', act: 'chart', args: { value: 'any' }, ...words('purl-do-chart', 'purl-do-chart-tip'), noIcon: 'for scripts', gen: () => ({ value: 'kkpp/kkpp/kcpp' }) },
    { id: 'purl.drop', act: 'drop', args: { stitch: 'int', row: 'int' }, ...words('purl-do-drop', 'purl-do-drop-tip'), icon: 'noteLater', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ stitch: 1 + n(r, st('purl').cast.length), row: 1 + n(r, 12) }) },
    { id: 'purl.mend', act: 'mend', args: {}, ...words('purl-do-mend', 'purl-do-mend-tip'), icon: 'link' },
  ],
  proof: [
    { id: 'proof.axiom', args: { t: 'int?', value: 'any?' }, writes: ['labs'], ...words('proof-do-axiom', 'proof-do-axiom-tip'), icon: 'import', gen: () => ({ value: [[0, 0, 4], [4, 2, 4], [8, 4, 6]] }), ...taking('proof', 'axiom') },
    { id: 'proof.note', act: 'note', args: { step: 'int', value: 'int' }, ...words('proof-do-note', 'proof-do-note-tip'), noIcon: 'a cell', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ step: n(r, 16), value: n(r, 10) }) },
    { id: 'proof.strike', act: 'strike', args: { line: 'int' }, ...words('proof-do-strike', 'proof-do-strike-tip'), icon: 'eraser', gen: () => ({ line: 2 }) },
    { id: 'proof.because', act: 'because', args: { line: 'int', why: 'str' }, ...words('proof-do-because', 'proof-do-because-tip'), noIcon: 'a list', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ line: 2, why: pick(r, Store.get('proof').RULES)[0] }) },
    { id: 'proof.rest', act: 'rest', args: { line: 'int', on: 'int', and: 'int?' }, ...words('proof-do-rest', 'proof-do-rest-tip'), icon: 'link', gen: () => ({ line: 3, on: 1 }) },
    { id: 'proof.clean', act: 'clean', args: {}, ...words('proof-do-clean', 'proof-do-clean-tip'), icon: 'trash' },
  ],
};
for (const id of IDS) A.labCommands(id, { what: msg(TITLES[id]), icon: ICONS[id] }, [...common(id), ...OWN[id]]);
})();
