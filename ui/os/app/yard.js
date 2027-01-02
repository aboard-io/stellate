// S88App.yard: the commands of The Yard (docs/YARD.md), yard.*: what is in it (ui/os/core/lab-yard.js), when it plays (ui/os/core/yard-player.js),
// what it has played as an ordinary pattern, and the track it stands on. No drawing: the page is ui/yard.js.
//   A.yard.target(t)         the track that its notes are written to: the one said, the one it plays, the one that is open; -1
//   A.yard.plan(t, o)        what is kept: { notes, len, lane? }. o: { fresh: from the start, not what was just played, state, song }
//   A.yard.stood(song, whole)  the song with the yard on its track in place of the track's patterns (ui/os/app/yard-stand.js)
(function () {
'use strict';
const W = /** @type {any} */ (window), M = W.S88, A = W.S88App, O = W.S88Ops, K = W.S88SeqKit, Store = W.S88LabStore, Y = W.S88Yard, World = W.S88YardWorld, P = W.S88YardPlayer, msg = W.S88L10n.t; if (!Y || !P) return;
const can = (/** @type {number} */ t) => { const tr = M.song.tracks[t]; return !!tr && tr.mode !== 4 && tr.mode !== 2; }, st = () => Store.state('yard');
const target = (/** @type {number | undefined} */ t) => (t != null ? (can(t) ? t : -1) : can(st().track) ? st().track : can(A.U.track) ? A.U.track : M.song.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ i) => can(i)));
const plan = (/** @type {number} */ t, /** @type {any} */ o = {}) => {
  const s = o.state || st(), song = o.song || M.song, e = K.env(song, t), per = World.perBeat(e, song), long = e.span / per, bars = Math.max(1, Math.min(s.bars, Math.floor(K.MOST / e.span))), past = o.fresh ? null : P.played({ ...s, bars }, song);
  const beats = past ? past.beats : bars * long, len = Math.round(beats * per); return { len, notes: World.notes(s, e, past ? past.events : World.tape(s, beats), len, song, (/** @type {number} */ at, /** @type {number} */ n) => P.held(song, t, at, n)) };
};
const notesOf = (/** @type {any} */ r) => r.notes.map((/** @type {any} */ q) => ({ p: 100, c: 0, r: 1, o: 0, g: 0, a: 0, ...q }));
/** (every scene plays it, so that it is heard through the song whether its track had anything there or not) */
/** @type {any} */ let last = null;
const stood = (/** @type {any} */ song, whole = false) => {
  const s = st(), t = s.track, now = song.tracks[t]; if (!now || !World.on) return song;
  // (what it plays is worked out a little at a time: until it is, what stood before goes on)
  const e = K.env(song, t), beats = Math.min(s.bars, Math.floor(K.MOST / e.span)) * e.span / World.perBeat(e, song); if (whole || World.warm(s, beats, () => M.commit())) last = { t, of: W.S88Doc.loads, r: plan(t, { fresh: true, state: s, song }) }; else if (!last || last.t !== t || last.of !== W.S88Doc.loads) return song; /* (of another song) */ const r = last.r;
  const p = now.cur ?? 0, pick = (/** @type {any} */ x) => (/** @type {number} */ v, /** @type {number} */ i) => (i === t ? x : v);
  return [O.set(['scenes'], song.scenes.map((/** @type {any} */ c) => ({ ...c, pats: c.pats.map(pick(p)) }))), O.set(['sections'], song.sections.map((/** @type {any} */ c) => (c.pc ? { ...c, pc: c.pc.map(pick(-1)) } : c))), O.set(['tracks', t, 'patterns'], now.patterns.map((/** @type {any} */ pat) => { const next = { ...pat, len: r.len, notes: notesOf(r), lanes: [], subs: [] }; delete next.mangles; delete next.shaped; return next; }))].reduce((all, op) => O.apply(all, op), song);
};
A.yard = { target, plan, stood };

/** @typedef {() => number} Rnd */
const pick = (/** @type {Rnd} */ r, /** @type {any[]} */ l) => l[Math.floor(r() * l.length)], n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k), words = (/** @type {string} */ id) => ({ label: () => msg('yard-do-' + id), tip: () => msg('yard-do-' + id + '-tip') });
const some = (/** @type {Rnd} */ r, /** @type {any} */ f, only = '') => { const l = st().things.filter((/** @type {any} */ t) => !only || t.kind === only); return l.length ? f(pick(r, l).id) : null; };
const keepNo = (/** @type {any} */ a) => { const t = target(a.t); if (t < 0) return msg('yard-no-track'); if (M.song.tracks[t].patterns.length >= 64) return msg('yard-many'); if (!World.on) return ''; return plan(t, { fresh: a.fresh }).notes.length ? '' : msg('yard-nothing'); };
const lockNo = (/** @type {any} */ a) => (a.to != null && !A.lock.made(M.song, String(a.to)) ? msg(W.S88World.all('scale').length ? 'lock-unknown' : 'lock-waits') : a.pull != null && !(a.pull >= 0 && a.pull <= 100) ? msg('hand-bad-value', { low: 0, high: 100 }) : '');
A.labCommands('yard', { what: msg('yard-title'), icon: 'hand' }, [
  { id: 'yard.start', outside: 'it wakes the sound, and waits for it', args: {}, ...words('start'), icon: 'play', writes: [], gen: () => null, when: () => !P.on && !P.busy, whyNot: () => msg('yard-is-on'), run: () => { void P.start(); return null; } },
  { id: 'yard.stop', args: {}, ...words('stop'), icon: 'stop', writes: [], gen: () => null, when: () => P.on || P.busy, whyNot: () => msg('yard-is-off'), run: () => { P.stop(); return null; } },
  { id: 'yard.use', act: 'use', args: { value: 'str?' }, ...words('use'), noIcon: 'a list', choices: () => Y.presets.map((/** @type {any} */ p) => ({ label: msg(p.say), value: p.id })), get: () => st().preset || '', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: pick(r, Y.presets).id }) },
  { id: 'yard.add', act: 'add', args: { kind: 'str', note: 'int?', loud: 'int?', x: 'int?', y: 'int?', vx: 'int?', vy: 'int?', every: 'int?', long: 'int?', lean: 'int?', wide: 'int?', turn: 'num?', hits: 'int?', steps: 'int?', chord: 'int?', drops: 'int?', fast: 'int?', tilt: 'int?' }, ...words('add'), icon: 'plus', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ kind: pick(r, Object.keys(Y.KINDS)), x: n(r, 161), y: n(r, 101) }) },
  { id: 'yard.place', act: 'place', args: { id: 'int', x: 'int?', y: 'int?' }, ...words('place'), noIcon: 'a move', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, (/** @type {number} */ id) => ({ id, x: n(r, 161), y: n(r, 101) })) },
  { id: 'yard.throw', act: 'throw', args: { id: 'int', vx: 'int?', vy: 'int?', x: 'int?', y: 'int?' }, ...words('throw'), noIcon: 'a move', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, (/** @type {number} */ id) => ({ id, vx: n(r, 101) - 50, vy: n(r, 101) - 50 }), 'ball') },
  { id: 'yard.take', act: 'take', args: { id: 'int' }, ...words('take'), icon: 'trash', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, (/** @type {number} */ id) => ({ id })) },
  { id: 'yard.empty', act: 'empty', args: {}, ...words('empty'), icon: 'trash' },
  { id: 'yard.sway', act: 'sway', args: { to: 'str', rate: 'num?', depth: 'int?', shape: 'str?' }, ...words('sway'), icon: 'fx:MODLAB', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ to: pick(r, Y.swayed(st())), rate: 1 + n(r, 16), depth: n(r, 101) }) },
  { id: 'yard.still', act: 'still', args: { to: 'str' }, ...words('still'), icon: 'trash', gen: () => (st().lfos.length ? { to: st().lfos[0].to } : null) },
  { id: 'yard.strum', args: { id: 'int' }, ...words('strum'), noIcon: 'a touch', writes: [], when: (/** @type {any} */ _c, /** @type {any} */ a) => st().things.some((/** @type {any} */ t) => t.id === a.id && t.kind !== 'fly'), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => msg('yard-no-thing', { n: a.id }), gen: () => null, run: (/** @type {any} */ _c, /** @type {any} */ a) => { void P.strum(a.id); return null; } },
  // (the app's own lock, for the voice that is on no track: a track has one already, track.lock)
  { id: 'yard.lock', args: { to: 'str?', pull: 'num?' }, ...words('lock'), icon: 'scale', writes: ['labs'], when: (/** @type {any} */ _c, /** @type {any} */ a) => !lockNo(a), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => lockNo(a), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ to: pick(r, ['free', 'semi', 'key', 'chord']) }),
    run: (/** @type {any} */ _c, /** @type {any} */ a) => { const s = Store.clone(st()), lock = { ...(s.lock || {}), ...(a.to != null && A.lock.made(M.song, String(a.to))), ...(a.pull != null && { pull: a.pull }) }; return Store.opsTo('yard', { ...s, lock }); } },
  { id: 'yard.keep', outside: 'it keeps something on this computer', args: { t: 'int?', fresh: 'bool?' }, writes: ['tracks.*.patterns', 'tracks.*.cur'], ...words('keep'), icon: 'noteRepeat', gen: () => ({}), when: (/** @type {any} */ _c, /** @type {any} */ a) => !keepNo(a), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => keepNo(a), run: (/** @type {any} */ _c, /** @type {any} */ a) => { const go = () => { const why = keepNo(a); if (why) { W.S88Host.say(why); return []; } const t = target(a.t), r = plan(t, { fresh: a.fresh }); return A.labNotes(t, msg('yard-title'), r.notes, r.len); }; return World.on ? go() : World.ready().then(go); } },
]);
})();
