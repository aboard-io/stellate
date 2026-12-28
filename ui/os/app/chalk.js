// S88App.chalk (docs/HANDWRITING.md): the song's commands for what is drawn on the sheet. What a mark is and which notes it
// makes is os/doc/chalk.js; what its lines are, os/doc/lock.js. The room and a script use the same commands. Draws nothing.
(function () {
'use strict';
const { S88: M, S88App: A, S88Ops: O, S88Edits: E, S88C: C, S88L: L, S88Chalk: K } = window;
const msg = /** @type {any} */ (window).S88L10n.t, icon = 'pencil';
const tOf = (c, a) => a.t ?? c.t;

// ---------------------------------------------------------------- the chalks of the box: a sound, and how its hand goes
const BOX = {
  melody: { sound: 'Violin, model', how: 'slide', to: 'key', pull: 80, mode: 0 },
  voice: { sound: 'Alto, sung', how: 'slide', to: 'key', pull: 80, mode: 0 },
  flute: { sound: 'Flute, model', how: 'slide', to: 'key', pull: 80, mode: 0 },
  keys: { sound: S88L10n.t('ui-chalk-tine-piano-model-notice'), how: 'keys', to: 'key', pull: 100, mode: 0 },
  bells: { sound: 'Vibraphone, model', how: 'keys', to: 'chord', pull: 100, mode: 0 },
  chords: { sound: S88L10n.t('ui-chalk-soft-saw-pad-notice'), how: 'slide', to: 'chord', pull: 100, mode: 0 },
  bass: { sound: S88L10n.t('ui-chalk-fretless-bass-model-notice'), how: 'slide', to: 'chord', pull: 90, mode: 0 },
  drums: { kit: S88L10n.t('ui-chalk-room-kit-model-notice'), how: 'keys', mode: 3 },
};
const name = id => msg('chalk-box-' + id);
const recordOf = q => L.presetNamed(q.kit ? 'kits' : 'patches', q.kit || q.sound);
/** an instrument that goes on sounding slides, one that is struck has keys. (A mono track, a bass, a lead and a voice slide) */
function howOf(tr) {
  if (tr.mode === 3) return 'keys';
  if (tr.mode === 1 || ['BASS', 'LEAD', 'VOICE'].includes(tr.role)) return 'slide';
  return /violin|viola|cello|string|flute|sax|voice|choir|sung|lead|pad|organ|horn|trumpet|clarinet|oboe|whistle|bow/i.test(tr.patch?.name || tr.name) ? 'slide' : 'keys';
}
const inkOf = tr => ({ ...K.of(tr), ...tr.chalk ? {} : { how: howOf(tr) } });
const set = (t, ink) => O.set(['tracks', t, 'chalk'], ink);

// ---------------------------------------------------------------- what can be wrong
const onTrack = (c, a) => { const tr = c.s.tracks[tOf(c, a)]; return !tr ? msg('hand-no-track') : tr.mode === 4 ? msg('chalk-audio') : ''; };
const strokesOf = (c, a) => inkOf(c.s.tracks[tOf(c, a)]).strokes;
const some = (c, a) => onTrack(c, a) || (strokesOf(c, a).length ? '' : msg('chalk-none'));
const picked = (c, a) => some(c, a) || (a.list && !a.list.every(i => Number.isInteger(i) && i >= 0 && i < strokesOf(c, a).length) ? msg('chalk-pick') : '');
const tooMany = l => { const w = K.wrong(l); return w === 'full' ? msg('chalk-full', { marks: K.MOST, points: K.POINTS }) : w ? msg('chalk-bad') : ''; };
const drawError = (c, a) => onTrack(c, a) || (!a.strokes?.length ? msg('chalk-bad') : K.wrong(a.strokes) === 'bad' ? msg('chalk-bad') : tooMany(strokesOf(c, a).concat(a.strokes)));
const boxError = (c, a) => !BOX[a.kind] ? msg('chalk-no-such') : c.s.tracks.length >= A.maxTracks() ? msg('hand-no-tracks') : !recordOf(BOX[a.kind]) ? msg('chalk-waits') : '';
const saveError = (c, a) => {
  if (a.t != null) return some(c, a) && !(c.s.tracks[a.t] && K.of(c.s.tracks[a.t]).put.length) ? some(c, a) : K.saved(c.s, a.t) ? msg('chalk-is-saved') : '';
  const l = K.drawn(c.s); return !l.length ? msg('chalk-none') : l.every(t => K.saved(c.s, t)) ? msg('chalk-is-saved') : '';
};
let whyNot = '';
const tick = r => ({ k: 0, m: [Math.floor(r() * 64) * 32, 4800 + Math.floor(r() * 24) * 100, 90, Math.floor(r() * 8 + 66) * 32, 6000, 100] });
const needsInk = c => (K.drawn(c.s).length ? null : ['chalk.draw', { t: 0, strokes: [{ k: 0, m: [0, 50, 90] }] }]);
/** how far each mark is seen from where the hand put it: the rubber rubs what is seen */
function seen(s, t) {
  return K.all(s, t).map(r => {
    const raw = K.points(r.q), l = r.path || (r.dots?.length && r.dots.map(d => [d.at, d.c ?? raw[0][1], 0])), drum = s.tracks[t].mode === 3;
    if (!l || l.length < 2 || r.roll) return l && l.length === 1 && !drum ? () => [l[0][0] - raw[0][0], l[0][1] - raw[0][1]] : () => [0, 0];
    return x => { const f = (x - raw[0][0]) / Math.max(1e-6, raw.at(-1)[0] - raw[0][0]), i = Math.max(0, Math.min(l.length - 1, Math.round(f * (l.length - 1)))); let j = 0; while (j < raw.length - 2 && raw[j + 1][0] < x) ++j; const a = raw[j], b = raw[j + 1], g = b[0] > a[0] ? Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))) : 0; return drum ? [l[i][0] - x, 0] : [l[i][0] - x, l[i][1] - a[1] - (b[1] - a[1]) * g]; };
  });
}

C.defs('chalk', [
  { id: 'chalk.new', args: { kind: 'str', name: 'str?', lock: 'str?' }, writes: ['tracks', 'scenes.*.pats'], icon,
    label: () => msg('chalk-new'), tip: () => msg('chalk-new-tip'), when: (c, a) => !boxError(c, a), whyNot: boxError,
    gen: (c, r) => ({ kind: Object.keys(BOX)[Math.floor(r() * Object.keys(BOX).length)] }),
    run(c, a) {
      const q = BOX[a.kind], rec = recordOf(q), names = new Set(c.s.tracks.map(tr => tr.name));
      let as = a.name || name(a.kind); for (let n = 2; names.has(as); ++n) as = (a.name || name(a.kind)) + ' ' + n;
      const sound = q.kit ? { kit: rec.kit.map((x, k) => M.patch(Object.assign({ note: 36 + k }, A.clone(x)))) } : { patch: L.patchFrom(rec) };
      const to = q.to && (a.lock ? A.lock.made(c.s, a.lock) : { to: q.to });
      return E.addTrack(c.s, { name: as.slice(0, 24), mode: q.mode, follow: 'OFF', ...sound, chalk: { how: q.how, hide: 0, strokes: [], put: [], sum: 0 }, lock: { to: 'semi', ...to, pull: q.pull ?? 100, grid: 1, time: q.mode === 3 ? 60 : 30 } })
        .map(x => (x.op === 'set' && x.path[2] === 'pats' ? O.set(x.path, x.value.slice(0, -1).concat(-1)) : x)); // (it plays nowhere until it is saved to the grid)
    } },
  { id: 'chalk.draw', args: { strokes: 'list', t: 'int?' }, writes: ['tracks.*.chalk'], icon,
    label: () => msg('chalk-draw'), tip: () => msg('chalk-draw-tip'), when: (c, a) => !drawError(c, a), whyNot: drawError,
    gen: (c, r) => ({ strokes: [tick(r)] }),
    run(c, a) { const t = tOf(c, a), ink = inkOf(c.s.tracks[t]); return [set(t, { ...ink, strokes: ink.strokes.concat(a.strokes) })]; } },
  { id: 'chalk.rub', args: { path: 'list', wide: 'num', high: 'num', t: 'int?' }, writes: ['tracks.*.chalk'], icon: 'erase', needs: needsInk,
    label: () => msg('chalk-rub'), tip: () => msg('chalk-rub-tip'),
    when: (c, a) => !some(c, a) && a.path?.length > 0 && a.path.every(p => p?.length === 2 && p.every(Number.isFinite)) && a.wide > 0 && a.high > 0, whyNot: (c, a) => some(c, a) || msg('chalk-bad'),
    gen: (c, r) => ({ path: [[r() * 32, 5000 + r() * 2000]], wide: 1, high: 200 }),
    run(c, a) { const t = tOf(c, a), ink = inkOf(c.s.tracks[t]), left = K.rub(ink.strokes, a.path, a.wide, a.high, seen(c.s, t)); return left.length === ink.strokes.length && left.every((q, i) => q === ink.strokes[i]) ? [] : [set(t, { ...ink, strokes: left })]; } },
  { id: 'chalk.remove', args: { list: 'list?', t: 'int?' }, writes: ['tracks.*.chalk'], icon: 'trash', needs: needsInk,
    label: () => msg('chalk-remove'), tip: () => msg('chalk-remove-tip'), when: (c, a) => !picked(c, a), whyNot: picked, gen: () => ({}),
    run(c, a) { const t = tOf(c, a), ink = inkOf(c.s.tracks[t]); return [set(t, { ...ink, strokes: a.list ? ink.strokes.filter((_, i) => !a.list.includes(i)) : [] })]; } },
  { id: 'chalk.change', args: { list: 'list?', by: 'num?', up: 'num?', wide: 'num?', flip: 'bool?', back: 'bool?', copy: 'bool?', t: 'int?' }, writes: ['tracks.*.chalk'], icon: 'hand', needs: needsInk,
    label: (c, a) => msg(a.copy ? 'chalk-copy' : 'chalk-change'), tip: () => msg('chalk-change-tip'),
    when: (c, a) => !picked(c, a) && (a.wide == null || (a.wide > 0 && a.wide <= 64)) && !(a.copy && tooMany(strokesOf(c, a).concat(a.list ? a.list.map(i => strokesOf(c, a)[i]) : strokesOf(c, a)))),
    whyNot: (c, a) => picked(c, a) || (a.copy && tooMany(strokesOf(c, a).concat(strokesOf(c, a)))) || msg('hand-bad-value', { low: 0, high: 64 }),
    gen: (c, r) => ({ by: Math.floor(r() * 16), up: Math.floor(r() * 12) * 100, copy: r() < .5 }),
    run(c, a) {
      const t = tOf(c, a), ink = inkOf(c.s.tracks[t]), list = a.list || ink.strokes.map((_, i) => i), made = K.change(list.map(i => ink.strokes[i]), a);
      return [set(t, { ...ink, strokes: a.copy ? ink.strokes.concat(made) : ink.strokes.map((q, i) => { const j = list.indexOf(i); return j < 0 ? q : made[j]; }) })];
    } },
  { id: 'chalk.straighten', args: { value: 'num', list: 'list?', t: 'int?' }, writes: ['tracks.*.chalk'], icon: 'scale', needs: needsInk,
    label: () => msg('chalk-straighten'), tip: () => msg('chalk-straighten-tip'), when: (c, a) => !picked(c, a) && a.value >= 0 && a.value <= 100, whyNot: (c, a) => picked(c, a) || msg('hand-bad-value', { low: 0, high: 100 }),
    gen: (c, r) => ({ value: Math.floor(r() * 101) }),
    run(c, a) { const t = tOf(c, a), ink = inkOf(c.s.tracks[t]); return [set(t, { ...ink, strokes: ink.strokes.map((q, i) => (a.list && !a.list.includes(i) ? q : { ...q, q: a.value })) })]; } },
  { id: 'chalk.set', args: { how: 'str?', hide: 'bool?', t: 'int?' }, writes: ['tracks.*.chalk'], icon,
    label: () => msg('chalk-set'), tip: () => msg('chalk-set-tip'), when: (c, a) => !onTrack(c, a) && (a.how == null || ['slide', 'keys'].includes(a.how)), whyNot: (c, a) => onTrack(c, a) || msg('chalk-bad'),
    gen: (c, r) => ({ how: r() < .5 ? 'slide' : 'keys' }),
    run(c, a) { const t = tOf(c, a), ink = inkOf(c.s.tracks[t]); return [set(t, { ...ink, ...a.how ? { how: a.how } : {}, ...a.hide != null ? { hide: a.hide ? 1 : 0 } : {} })]; } },
  { id: 'chalk.save', args: { t: 'int?' }, writes: ['tracks', 'scenes', 'sections'], icon: 'pPattern', needs: needsInk,
    label: () => msg('chalk-save'), tip: () => msg('chalk-save-tip'), when: (c, a) => !saveError(c, a), whyNot: saveError, gen: () => ({}),
    run(c, a) {
      let w = c.s; const ops = [];
      whyNot = '';
      for (const t of a.t != null ? [a.t] : K.drawn(c.s)) {
        if (K.saved(w, t)) continue;
        const r = K.write(w, t);
        if ('why' in r) { whyNot = r.why === 'full' ? msg('chalk-too-many') : r.why; window.S88Host.say(whyNot); return false; }
        ops.push(...r.ops); w = O.applyAll(w, r.ops);
      }
      return ops;
    } },
]);

Object.assign(A, { chalk: { BOX: Object.keys(BOX), name, howOf, inkOf, why: () => whyNot, ready: () => Promise.all(['patches', 'kits'].map(k => L.presetsReady(k))) } });
})();
