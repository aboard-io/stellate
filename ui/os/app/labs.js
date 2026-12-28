// STELLATE 88 core: what the labs' commands have in common. A lab's state and what can be done to it are in ui/os/core/lab-store.js;
// here they become commands, NAME.set and NAME.choose for its settings, NAME.put and NAME.clear for the whole, and one for each act.
// The labs' own files (ui/os/app/lab-*.js) say how each is called. No drawing.
(function () {
'use strict';
const A = /** @type {any} */ (window.S88App), C = window.S88C, O = window.S88Ops, Store = /** @type {any} */ (window).S88LabStore;
const pick = (/** @type {() => number} */ r, /** @type {any[]} */ l) => l[Math.floor(r() * l.length)];
/** the commands of lab ID. o: { icon, track: it can be a track's instrument too (t), what: 'the drone' }; list: its acts, each a command's
 * spec with `act` (its name here and there), and `choices(state)` where its value is one of a list; or any other command, as it is
 * @param {string} id @param {any} o @param {any[]} list */
A.labCommands = (id, o, list) => {
  const lab = Store.get(id); if (!lab) return; const T = o.track ? { t: 'int?' } : {}, writes = o.writes || (o.track ? ['labs', 'tracks.*.host'] : ['labs']);
  const at = (/** @type {any} */ a) => Store.state(id, a && a.t), there = (/** @type {any} */ a) => !a || a.t == null || !!Store.raw(id, a.t), away = S88L10n.t('ui-labs-that-track-does-not-have-what-notice', { what: String(o.what) });
  const setting = (/** @type {any} */ a) => lab.setting(at(a), a && a.control), named = (/** @type {any} */ s, /** @type {boolean} */ yes) => lab.keys(s).filter((/** @type {string} */ k) => { const x = lab.setting(s, k); return x && !!x.names === yes; });
  /** a value in its range that the lab still will not have as things stand (lab.no), in words */
  const stop = (/** @type {any} */ a) => (lab.no && lab.no(at(a), a)) || '';
  /** @type {any[]} */ const specs = [
    { id: id + '.set', args: { control: 'str', ...T }, label: (/** @type {any} */ _c, /** @type {any} */ a) => (setting(a) || { name: 'SET' }).name, noIcon: 'a value', tip: S88L10n.t('ui-labs-set-one-of-its-controls-by-tip'),
      when: (/** @type {any} */ _c, /** @type {any} */ a) => { const x = there(a) && setting(a); return !!x && !x.names && (a.value === undefined || Store.kept(x, a.value) !== undefined && !stop(a)); }, whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (!there(a) ? away : !setting(a) ? S88L10n.t('ui-labs-there-is-no-control-called-control-why-1', { control: String(a.control) }) : setting(a).names ? S88L10n.t('ui-labs-that-one-is-a-choice-id-why-1', { id: String(id) }) : stop(a) || S88L10n.t('ui-labs-value-is-not-a-value-for-why-1', { value: String(a.value) })),
      gen: (/** @type {any} */ _c, /** @type {any} */ r) => { const s = at(null), k = pick(r, named(s, false)), x = lab.setting(s, k); return { control: k, value: x.int ? Math.round(x.lo + r() * (x.hi - x.lo)) : x.lo + r() * (x.hi - x.lo) }; },
      value: { path: (/** @type {any} */ _c, /** @type {any} */ a) => Store.base(id, a.t).concat((setting(a) || { path: [] }).path), min: (/** @type {any} */ _c, /** @type {any} */ a) => (setting(a) || {}).lo, max: (/** @type {any} */ _c, /** @type {any} */ a) => (setting(a) || {}).hi,
        def: (/** @type {any} */ _c, /** @type {any} */ a) => { const x = setting(a); return x && (Store.raw(id, a.t) ? x.def : Store.at(at(a), x.path)); }, fmtOf: (/** @type {any} */ _c, /** @type {any} */ a) => { const x = setting(a); return (x && x.show) || String; },
        map: (/** @type {any} */ v, /** @type {any} */ _c, /** @type {any} */ a) => Store.kept(setting(a), v), prep: (/** @type {any} */ _c, /** @type {any} */ a) => (Store.raw(id, a.t) ? [] : Store.opsTo(id, at(a), a.t)),
        also: (/** @type {any} */ _c, /** @type {any} */ a, /** @type {any} */ v) => { const x = setting(a), more = lab.follow && a.t == null ? lab.follow(at(a), Store.change(id, at(a), 'set', { control: a.control, value: v }).state) : []; return x.also ? x.also(at(a), v).map((/** @type {any} */ [p, q]) => O.set(Store.base(id, a.t).concat(p), q)).concat(more) : more; } } },
    { id: id + '.choose', act: 'choose', args: { control: 'str', value: 'str?' }, label: (/** @type {any} */ _c, /** @type {any} */ a) => (setting(a) || { name: 'CHOOSE' }).name, noIcon: 'a list', tip: S88L10n.t('ui-labs-choose-one-of-a-control-s-tip'),
      choices: (/** @type {any} */ _s, /** @type {any} */ a) => ((setting(a) || {}).names || []), get: (/** @type {any} */ _c, /** @type {any} */ a) => { const x = setting(a); return x && x.names ? Store.nameOf(x, Store.at(at(a), x.path)) : ''; },
      gen: (/** @type {any} */ _c, /** @type {any} */ r) => { const s = at(null), l = named(s, true), k = l.length && pick(r, l); return k ? { control: k, value: pick(r, lab.setting(s, k).names) } : null; } },
    { id: id + '.put', act: 'put', args: { value: 'obj' }, label: S88L10n.t('ui-labs-put-label'), noIcon: 'for scripts', tip: S88L10n.t('ui-labs-everything-what-is-set-to-at-tip', { what: String(o.what) }), gen: () => ({ value: Store.clone(at(null)) }) },
    { id: id + '.clear', args: {}, label: S88L10n.t('ui-labs-put-away-label'), icon: 'trash', tip: S88L10n.t('ui-labs-take-what-out-of-the-song-tip', { what: String(o.what) }), writes: ['labs'], when: () => !!Store.raw(id), whyNot: S88L10n.t('ui-labs-it-is-not-in-the-song-why-1'), gen: () => ({}), run: () => [O.set(['labs', id], undefined)] },
    ...list];
  // two of these are the lab's own way to name a thing: left out where it has none
  C.defs(id, specs.filter(s => !((s.id === id + '.choose' && !named(at(null), true).length) || (s.id === id + '.set' && !named(at(null), false).length))).map(s => {
    if (!s.act) return s; const { act, choices, ...spec } = s;
    return Object.assign({ writes, gen: () => ({}), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (!there(a) ? away : Store.change(id, at(a), act, a).no),
      when: (/** @type {any} */ _c, /** @type {any} */ a) => there(a) && ((!!choices && a.value === undefined) || !Store.change(id, at(a), act, a).no), run: (/** @type {any} */ _c, /** @type {any} */ a) => Store.ops(id, act, a, a.t).ops,
      ...(choices && { opts: (/** @type {any} */ _c, /** @type {any} */ a) => choices(at(a), a).map((/** @type {any} */ x) => (x && typeof x === 'object' ? x : { label: String(x), value: x })) }) }, spec, { args: { ...spec.args, ...T } });
  }));
};
A.labs = () => Store.all();
/** the track a lab's sound or notes go to: T when it takes an instrument, or, with none said, PREFER, or the first that does; -1 for none */
A.labTrack = (/** @type {number | null | undefined} */ t, prefer = 0) => { const l = window.S88.song.tracks, ok = (/** @type {number} */ i) => !!l[i] && l[i].mode !== 3 && l[i].mode !== 4; return t != null ? (ok(t) ? t : -1) : ok(prefer) ? prefer : l.findIndex((_, i) => ok(i)); };
/** a lab's notes as a new pattern on track t, the one it plays, as ops; more: { subs } */
A.labNotes = (/** @type {number} */ t, /** @type {string} */ name, /** @type {any[]} */ notes, /** @type {number} */ len, more = {}) => {
  const tr = window.S88.song.tracks[t], k = tr.patterns.length; if (k >= 64) { window.S88Host.say(S88L10n.t('ui-labs-a-track-holds-64-patterns-at-notice')); return []; }
  const pat = Object.assign({}, window.S88Edits.newPattern(name.slice(0, 24), Math.max(16, Math.ceil(len / 16) * 16)), Store.clone(more), { notes: notes.map(n => Object.assign({ p: 100, c: 0, r: 1, o: 0, g: 0, a: 0 }, n)) });
  return [O.insert(['tracks', t, 'patterns'], k, pat), O.set(['tracks', t, 'cur'], k)];
};
})();
