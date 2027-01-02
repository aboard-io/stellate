// STELLATE 88 core: WHAT A THING OF THE LIBRARY DOES TO THE SONG: a kept sound or kit, a groove, a mangle, a chain, a circuit, an aging machine,
// an operator, an insert, a send effect. library.use and library.forget (shelves.js) do it with this, and the page's hearing of them
// (ui/browse.js) tries the same edits on a song of its own. No drawing here. Defines A.libraryUse:
//   turn()                 a choice begun: a function that is true until another is, or cancel(), or another song is open
//   can(e)                 is E one of these?
//   put(e, t, k, current)  the edits that put E on track T, in part K of the song: { ops, said, hear }, or null when it was given up (hear: 1 when
//                          nothing plays, 2 always). It throws what to say
//   part(t, i, p, whole)   those of a part I of a sound or of a pattern, on pattern P of T, as a function of a song. whole: in a song that is
//                          only heard, its sound too: whole(item) gives the edits of one
//   made(e, as, t, add)    the edits of one that was turned while it was heard, as it is now: { patch }, { kit }, { insert } or { send, name }
//   insert(i), fx(i), adds(s, t, list), circuit(m, t, p)   what these are made of
//   whole                  a sound of a list as sound.put takes it, by the list: a wave, a General MIDI sound, a recording under the keys, a drone
//   mine(id), forget(id)   what a person has kept: is this one? and thrown away
(function () {
'use strict';
const Host = window.S88Host, C = window.S88C, A = window.S88App, M = window.S88, O = window.S88Ops, L = window.S88L, E = window.S88Edits, Lib = window.S88Library;
const msg = window.S88L10n.t, nice = (/** @type {string} */ s) => /** @type {any} */ (window).S88Settings.nice(s), W = /** @type {any} */ (window);
const PARTS = new Set(['chains', 'effects', 'wear', 'mangles', 'grooves', 'ops']);
const fail = (/** @type {string} */ name) => new Error(msg('browse-did-not-load', { name }));
const presets = async (/** @type {string} */ kind) => { await L.presetsReady(kind); return /** @type {any[]} */ (L.loadPresets(kind) || []); };
const of = (/** @type {any} */ e) => e.item || (/^aging:/.test(e.id) ? { kind: 'wear', ref: e.id.slice(6), name: e.name } : null);
let turns = 0;
const turn = () => { const mine = ++turns, song = M.song.id; return () => mine === turns && song === M.song.id; };
/** an effect as an insert of a sound */
const insert = async (/** @type {any} */ i) => {
  if (i.lab) return M.insert({ type: i.lab });
  const p = Lib.named(await presets(i.kind), i.name);
  return p && (p.insert || (p.fx && M.INSERT_TYPES.some(t => t.name === p.fx.type) ? { type: p.fx.type, p: p.fx.p, mix: 60 } : null));
};
const fx = async (/** @type {any} */ i) => (Lib.named(await presets('fx'), i.name) || {}).fx;
const chainOf = async (/** @type {any} */ i) => Lib.named(/** @type {any[]} */ (await L.fetchJSON('presets/chains.json') || []), i.name);
/** the ops that put effects at the end of a sound's own @param {any} s @param {number} t @param {any[]} l */
const adds = (s, t, l) => {
  const next = (s.tracks[t].inserts || []).filter((/** @type {any} */ x) => x && x.type !== 'OFF').concat(l);
  if (next.length > 15) return [O.set(['tracks', t, 'inserts'], next)];
  const grid = M.gridOf(s.tracks[t], next);
  return [O.set(['tracks', t, 'inserts'], grid.inserts), O.set(['tracks', t, 'joins'], grid.joins)];
};
/** the ops that put a built circuit M at the end of sound T, set to P @param {any} m @param {number} t @param {any[]} [p] */
const circuit = (m, t, p) => (/** @type {any} */ s) => { const mc = (s.micro || []).slice(); let n = mc.findIndex((/** @type {any} */ x) => x && x.name === m.name && x.spl === m.spl); if (n < 0) { if (mc.length >= 64) throw new Error(msg('browse-song-is-full-of-effects', { most: 64 })); n = mc.push(m) - 1; } return [O.set(['micro'], mc), ...adds(s, t, [M.insert({ type: 'USER', prog: n, p: (p && p.length === (m.knobs || []).length ? p : m.defaults || [50, 50, 50, 50]).slice(0, 16) })])]; };
/** the ops that put a chain's shared effects on buses of the song, and what sound T sends to them @param {any} s @param {number} t @param {any} c @param {any[]} list */
const chainSends = (s, t, c, list) => {
  const own = window.S88SendsToBuses.buildReturns({ fxOrder: c.fxOrder, tracks: [{ sends: c.sends.slice() }], fx: c.fx.map((/** @type {string} */ n, /** @type {number} */ k) => { const f = n && (Lib.named(list, n) || {}).fx; return f ? { ret: 70, ...f, feed: (c.feeds || [])[k] || 0 } : { type: 'OFF' }; }) });
  const had = s.buses || [], n = own.buses.length, at = had.length, all = at + n;
  if (n !== c.fx.filter(Boolean).length) throw fail(c.name);
  if (all > M.MAX_BUSES) throw new Error(msg('browse-max-buses', { count: M.MAX_BUSES }));
  if (!n) return [];
  c.fx.filter(Boolean).forEach((/** @type {string} */ name, /** @type {number} */ k) => { const bus = own.buses[k]; if (bus) bus.name = name.slice(0, 24); });
  const later = (/** @type {number[]} */ l) => (l || []).length ? Array(at).fill(0).concat(l) : [];
  return [O.set(['buses'], had.concat(own.buses.map((/** @type {any} */ b) => ({ ...b, sends: later(b.sends), sendPre: later(b.sendPre) })))),
    O.set(['tracks', t, 'sends'], Array.from({ length: all }, (_, k) => k < at ? (s.tracks[t].sends || [])[k] || 0 : own.tracks[0].sends[k - at] || 0))];
};
// ---- a groove
/** the pattern that track T plays in part K, or -1 @param {any} s @param {number} k @param {number} t */
const patAt = (s, k, t) => { const p = E.sceneOf(s, k)?.pats[t] ?? -1; return p >= 0 && s.tracks[t].patterns[p] ? p : -1; };
const written = (/** @type {any} */ s, /** @type {number} */ t, /** @type {number} */ k) => { const p = s.tracks[t].patterns[patAt(s, k, t)]; return !!(p?.notes.length || p?.mangles?.length); };
/** Where a groove goes, which is a beat and its bass line: the one that fits it on the track in front, and the other where nothing
 *  is written yet. A line of one's own is not written over while the drums still wait for a beat. @param {any} s @param {number} t @param {number} k @returns {number[]} */
function groovePlaces(s, t, k) {
  const first = (/** @type {(tr: any, n: number) => boolean} */ f) => s.tracks.findIndex(f);
  if (s.tracks[t].mode === 4) return [first(tr => tr.mode === 3)].filter(n => n >= 0 && patAt(s, k, n) >= 0);
  const drums = first((tr, n) => tr.mode === 3 && patAt(s, k, n) >= 0 && !written(s, n, k));
  if (s.tracks[t].mode !== 3) return drums < 0 ? [t] : written(s, t, k) ? [drums] : [drums, t];
  const bass = first((tr, n) => tr.mode < 3 && /bass/i.test(tr.name) && patAt(s, k, n) >= 0 && !written(s, n, k));
  return bass < 0 ? [t] : [t, bass];
}
/** the ops of a groove in part K, and the tracks it is on. A song with no note yet takes its tempo too, unless it has one of its own
 * @param {any} s @param {number} t @param {any} i @param {any} x @param {number} k */
function groove(s, t, i, x, k) {
  const half = (/** @type {number} */ n) => (s.tracks[n].mode === 3 ? x.drums : x.bass), on = groovePlaces(s, t, k).filter(half);
  if (!on.length) throw new Error(msg('browse-has-no-bass-line', { name: i.name })); // (one that somebody kept can be a beat alone)
  const empty = !s.tracks.some((/** @type {any} */ tr) => tr.clips?.length || tr.patterns.some((/** @type {any} */ p) => p.notes.length));
  const ops = on.flatMap(n => {
    const p = patAt(s, k, n), tr = s.tracks[n];
    if (p >= 0) return E.replacePattern(s, n, p, O.clone(half(n)));
    // (the track in front rests in this part: it is given a pattern of its own to play there)
    return [O.set(['tracks', n, 'patterns'], tr.patterns.concat({ mangles: [], lanes: [], ...O.clone(half(n)) })), ...E.setCell(s, k, n, tr.patterns.length)];
  });
  if (x.swing >= 50 && x.swing <= 75) ops.push(O.set(['swing'], x.swing));
  if (empty && x.bpm && s.bpm === (W.S88DawBlank?.().bpm ?? 110)) ops.push(O.set(['bpm'], x.bpm)); // (the tempo of an empty song: ui/daw-blank.js)
  return { on, ops };
}
/** @param {number} t @param {any} i @param {number} p @param {((item: any) => Promise<(s: any) => any[]>) | null} [whole] @returns {Promise<(s: any) => any[]>} */
async function part(t, i, p, whole) {
  if (i.kind === 'effects') { const m = await L.fetchJSON('micro/' + i.ref + '.json'); if (!m) throw fail(i.name); return circuit(m, t); }
  if (i.kind === 'wear') { const c = A.AGING.find((/** @type {any} */ x) => x.id === i.ref); if (!c) throw new Error(msg('browse-is-not-here', { name: i.name })); return s => adds(s, t, c.units.map((/** @type {any} */ u) => M.insert({ ...u, on: 1 }))); }
  if (i.kind === 'chains') {
    const c = await chainOf(i); if (!c) throw fail(i.name);
    const ins = await presets('inserts'), all = await presets('fx'), sound = c.sound && Lib.items().find((/** @type {any} */ x) => x.name === (c.sound.patch || c.sound.kit) && x.kind === (c.sound.kit ? 'kits' : 'patches')), put = whole && sound ? await whole(sound) : () => [];
    const list = c.inserts.map((/** @type {string} */ n) => Lib.named(ins, n)?.insert);
    if (list.some((/** @type {any} */ x) => !x?.type)) throw fail(c.name);
    return s => { const grid = M.gridOf(null, list.map((/** @type {any} */ x) => M.insert(x))); return put(s).concat(O.set(['tracks', t, 'inserts'], grid.inserts), O.set(['tracks', t, 'joins'], grid.joins), O.set(['tracks', t, 'width'], c.width ?? 100), ...chainSends(s, t, c, all)); };
  }
  const x = Lib.named(await presets(i.kind), i.name); if (!x) throw fail(i.name);
  if (i.kind === 'mangles') return () => [O.set(['tracks', t, 'patterns', p, 'mangles'], O.clone(x.mangles || []))];
  return s => { const tr = s.tracks[t]; if (tr.mode === 3 || tr.mode === 4) throw new Error(msg('browse-not-the-drums')); return whole ? [O.replaceSound(['tracks', t, 'patch'], M.patch({ name: i.name.slice(0, 24), algo: 11, ops: [O.clone(x.op)] }))] : [O.set(['tracks', t, 'patch', 'ops', loudest(tr.patch)], M.op(O.clone(x.op)))]; };
}
/** the operator of a sound that is heard most, the first of equals @param {any} p */
const loudest = p => { let k = -1; const l = M.layers(p); l.forEach((o, i) => { if (o && o.type && o.type !== 'OFF' && (k < 0 || (o.level ?? 100) > (l[k]?.level ?? 100))) k = i; }); return Math.max(0, k); };
const can = (/** @type {any} */ e) => { const i = of(e); return !!(e.kept?.sound || i && (PARTS.has(i.kind) || i.kind === 'inserts' || i.kind === 'fx')); };
/** @param {any} e @param {number} t @param {number} k @param {() => boolean} current @returns {Promise<{ ops: any[], said: string, hear?: number } | null>} */
async function put(e, t, k, current) {
  const i = of(e), named = (/** @type {number} */ n) => nice(String(M.song.tracks[n].name)), track = named(t), drums = M.song.tracks[t].mode === 3;
  if (e.kept?.sound) {
    if (!!e.kept.sound.kit !== drums || M.song.tracks[t].mode === 4) throw new Error(msg(e.kept.sound.kit ? 'browse-a-kit-goes-on-the-drums' : 'browse-not-the-drums'));
    return { ops: window.S88Hosts.soundOps(M.song, t, kitNotes(O.clone(e.kept.sound))), said: msg('browse-is-now', { track, name: e.name }), hear: 2 };
  }
  const part0 = () => nice(String(E.sceneOf(M.song, k)?.name || msg('daw-unnamed-part')).replace(/ [A-D]$|\/\d+$| \*$/, ''));
  if (i.kind === 'grooves') {
    const x = Lib.named(await presets('grooves'), i.name); if (!current()) return null; if (!x) throw fail(i.name);
    const { on, ops } = groove(M.song, t, i, x, k); return { ops, said: msg('browse-is-on-in-part', { name: e.name, track: new Intl.ListFormat(window.S88L10n.lang()).format(on.map(named)), part: part0() }), hear: 1 };
  }
  if (PARTS.has(i.kind)) {
    const p = i.kind === 'mangles' ? patAt(M.song, k, t) : 0; if (p < 0) throw new Error(msg('browse-rests-here', { track, part: part0() }));
    const ops = await part(t, i, p); if (!current()) return null;
    return { ops: ops(M.song), said: i.kind === 'mangles' ? msg('browse-is-on-in-part', { name: e.name, track, part: part0() }) : msg('browse-is-on', { name: e.name, track }), hear: 1 };
  }
  const q = i.kind === 'inserts' ? await insert(i) : await fx(i); if (!current()) return null;
  if (!q?.type || q.type === 'OFF') throw fail(e.name);
  if (i.kind === 'inserts') return { ops: adds(M.song, t, [M.insert(q)]), said: msg('browse-is-on', { name: e.name, track }) };
  const ops = A.sentTo(M.song, t, { preset: { ret: 60, ...q } }, 40); if (!ops.length) throw new Error(msg('browse-max-buses', { count: M.MAX_BUSES }));
  return { ops, said: msg('browse-is-sent-to', { track, effect: e.name }) };
}
/** @param {any} e @param {any} w @param {number} t @param {boolean} [add] */
function made(e, w, t, add) {
  const s = M.song, name = e.name.toUpperCase().slice(0, 24);
  // (its place in the sample's grid is not its place here)
  if (w.insert) { const { cell, ...x } = O.clone(w.insert); void cell; return adds(s, t, [M.insert(x)]); }
  if (w.send) {
    const ops = A.sentTo(s, t, { type: w.send.type, name: w.name }, 40), fresh = ops.some((/** @type {any} */ o) => o.path[0] === 'buses'), all = s.buses || [];
    // (on a bus of its own, or in the place of the same effect)
    const k = fresh ? all.length : all.findIndex((/** @type {any} */ b) => b.inserts?.[0]?.type === w.send.type);
    if (k >= 0) ops.push(O.set(['buses', k, 'inserts', 0], { ...O.clone(w.send), cell: all[k]?.inserts?.[0]?.cell ?? 0 }));
    return ops;
  }
  const sound = /** @type {any} */ (O.clone(w.kit ? { kit: w.kit } : { patch: w.patch })), card = e.item?.kind === 'gm';
  if (w.host) sound.host = O.clone(w.host);
  if (!add) return C.exec('sound.put', { sound, name, card }, { at: { track: t } }) !== false;
  if (s.tracks.length >= A.maxTracks()) throw new Error(msg('preset-tracks-full', { limit: A.maxTracks() }));
  const mono = /^(Bass|Woodwind)$/i.test(e.family) || e.item?.group === 'Lead', ops = E.addTrack(s, { ...sound, name, mode: w.kit ? 3 : mono ? 1 : 0 });
  return card && !s.machine?.gm ? ops.concat(O.set(['machine'], { ...s.machine, gm: 1 })) : ops;
}
/** a kept kit has a note for each pad @param {{ patch?: any, kit?: any[] }} w */
const kitNotes = w => w.kit ? { kit: w.kit.map((p, k) => M.patch({ note: 36 + k, ...p })) } : w;
const plain = (/** @type {string} */ name, /** @type {any} */ op) => M.patch({ name: name.slice(0, 24), algo: 11, filter: 0, cut: 127, ops: [op] });
/** @type {Record<string, (i: any) => any>} */
const whole = {
  waves: i => ({ patch: plain(i.name, M.op({ type: 'TABLE', table: i.ref, pos: 64, posY: 64, posZ: 64, env: { a: 4, d: 500, s: 90, r: 300 } })) }),
  recordings: i => ({ patch: plain(i.name, M.op({ type: 'SAMPLE', sample: i.ref, env: { a: 2, d: 1500, s: 90, r: 250 } })) }),
  gm: i => ({ patch: W.S88GmTable.patch(i.ref - 1, { patches: L.loadPresets('patches'), name: i.name }) }),
  drones: i => { const d = W.S88Hosts.get('drone'); return { patch: null, host: { id: 'drone', v: d.v, name: i.name.slice(0, 24), notes: d.notes || 'KEYS', state: O.clone(W.S88DroneVoices.preset(i.ref)) } }; }
};
// ---- what a person has kept
const MINE = /^(mine:(patches|kits|songs|instruments)\/|spl:mine\/)(.+)$/;
const mine = (/** @type {string} */ id) => MINE.test(String(id));
/** gone for good: false when there was none @param {string} id */
async function forget(id) {
  const [, , kind, name] = /** @type {any} */ (MINE.exec(id)), gone = () => { Host.say(msg('browse-is-not-here', { name })); return false; };
  if (!kind) return window.S88Scripts.all().includes(name) ? C.exec('macro.remove', { name }, { confirmed: true }) !== false : gone();
  if (kind === 'instruments') { if (!window.S88Hosts.saved().some((/** @type {any} */ x) => x.name === name)) return gone(); await window.S88Hosts.forget(name); return true; }
  const all = await (kind === 'songs' ? L.api('listSongs') : L.api('listPresets', kind)).catch(() => null);
  if (!(all || []).some((/** @type {any} */ x) => x.name === name)) return gone();
  if (kind === 'songs') await L.api('deleteSong', name); else { await L.api('deletePreset', kind, name); await L.refreshUser(kind); }
  return true;
}
A.libraryUse = { turn, cancel: () => { ++turns; }, can, put, made, part, whole, insert, fx, adds, circuit, chainOf, mine, forget };
})();
