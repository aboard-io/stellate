// S88App.lock: the lock of a track (os/doc/lock.js says what one is): its commands, and the choices a page shows for it.
// The sheet of the Handwriting room and the note editor use this one. Draws nothing.
(function () {
'use strict';
const { S88: M, S88App: A, S88Ops: O, S88C: C, S88Lock: K, S88World: W } = window;
const msg = /** @type {any} */ (window).S88L10n.t;
const tOf = (c, a) => a.t ?? c.t, own = 'own/'; // (the program's own scales: own/LYDIAN)

/** what a choice puts in a lock; null: it is not known, or the shelf has not come yet */
function made(s, to) {
  if (['free', 'semi', 'key', 'chord'].includes(to)) return { to };
  if (to.startsWith(own)) { const l = M.scaleSteps(to.slice(4)); return l ? { to, name: S88Scale.name(to.slice(4)), steps: l.map(v => v * 100) } : null; }
  const x = W.inSong(s, to);
  return x && x.steps?.length ? K.keep(x) : null;
}
/** the name of a lock, as a button says it */
function nameOf(s, k) {
  if (k.to === 'free') return msg('lock-free');
  if (k.to === 'semi') return msg('lock-semi');
  if (k.to === 'chord') return msg('lock-chord');
  if (k.to === 'key') { const th = W.now(s).scale; return M.NOTE_NAMES[s.key || 0] + ' ' + (th ? th.name : S88Scale.name(s.scale)); }
  return k.name || k.to;
}
/** the choices, like with like: [{ name, list: [{ to, label, about }] }] */
function choices(s) {
  const say = to => ({ to, label: nameOf(s, { to }), about: msg('lock-' + to + '-about') });
  const of = l => l.map(x => ({ to: x.id, label: x.name, about: [x.place, x.use].filter(Boolean).join('. ') }));
  const scales = W.records(s, 'scale').filter(x => x.steps?.length), tunings = W.records(s, 'tuning').filter(x => x.steps?.length), pure = x => x.ratios?.length;
  const regions = [...new Set(scales.map(x => x.region))].filter(Boolean).sort();
  return [
    { id: 'song', name: msg('lock-song'), list: ['key', 'chord', 'semi', 'free'].map(say) },
    { id: 'scales', name: msg('lock-scales'), list: M.scaleChoices(s.scale).filter(n => n !== 'CHROMATIC').map(n => ({ to: own + n, label: S88Scale.name(n), about: '' })) },
    { id: 'ratios', name: msg('lock-ratios'), list: of(tunings.filter(pure)) },
    ...regions.map(r => ({ id: r, name: r, list: of(scales.filter(x => x.region === r)) })),
    { id: 'tunings', name: msg('lock-tunings'), list: of(tunings.filter(x => !pure(x))) },
  ].filter(g => g.list.length);
}
/** a key put on a track's lines at a step of the song: { n, x } with x the bend to a line that is between two keys */
function put(s, t, step, n, tr = s.tracks[t]) {
  const k = K.of(tr);
  if (tr.mode === 3 || k.to === 'free' || k.to === 'semi' || !k.pull) return { n };
  const lines = K.linesAt(s, tr, k, step), c = K.tuned(s, tr, K.follow(s, tr, step, n));
  if (!lines.length || c == null) return { n };
  const w = K.write(s, tr, step, lines[K.nearest(lines, c)].c);
  return w ? { n: w.n, ...Math.abs(w.off) > 2 ? { x: { b: [0, Math.round(w.off * 10) / 1000] } } : {} } : { n };
}

const bad = (c, a) => {
  const t = tOf(c, a);
  if (!c.s.tracks[t]) return msg('hand-no-track');
  if (a.to != null && !made(c.s, String(a.to))) return W.all('scale').length ? msg('lock-unknown') : msg('lock-waits');
  for (const [k, lo, hi] of [['pull', 0, 100], ['time', 0, 100], ['grid', .25, 16]]) if (a[k] != null && !(a[k] >= lo && a[k] <= hi)) return msg('hand-bad-value', { low: lo, high: hi });
  return '';
};
C.defs('track', [
  { id: 'track.lock', args: { to: 'str?', pull: 'num?', grid: 'num?', time: 'num?', t: 'int?' }, writes: ['tracks.*.lock', 'tracks.*.snap'], icon: 'scale',
    label: () => msg('lock-set'), tip: () => msg('lock-set-tip'), when: (c, a) => !bad(c, a), whyNot: bad,
    gen: (c, r) => (r() < .5 ? { to: ['free', 'semi', 'key', 'chord'][Math.floor(r() * 4)] } : { pull: Math.floor(r() * 101), time: Math.floor(r() * 101) }),
    run(c, a) {
      const t = tOf(c, a), tr = c.s.tracks[t], was = K.of(tr), { name, steps, period, names, up, down, ...rest } = was;
      const next = { ...(a.to != null ? { ...rest, ...made(c.s, String(a.to)) } : was) };
      for (const k of ['pull', 'grid', 'time']) if (a[k] != null) next[k] = a[k];
      if (a.grid!=null) next.rhythm=window.S88Rhythm.regular(a.grid,window.S88Piece.metre(c.s).bar);
      const snap = next.to === 'free' ? 0 : 1; // (SNAP TO SCALE is the same thing, said shorter)
      return [O.set(['tracks', t, 'lock'], next), ...(tr.snap ?? 1) === snap ? [] : [O.set(['tracks', t, 'snap'], snap)]];
    } },
]);
// Snap a heard key without applying Follow a second time. Only the residual
// between the line and its nearest keyboard key belongs in a bend.
function row(s, t, step, n) {
  const tr = s.tracks[t];
  if (!window.S88Heard.follows(tr)) return put(s, t, step, n);
  return put(s, t, step, n, { ...tr, follow: 'OFF' });
}
A.lock = { row, made, nameOf, choices, put, of: t => K.of(M.song.tracks[t]) };
})();
