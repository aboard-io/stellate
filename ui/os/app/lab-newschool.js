// STELLATE 88 core: NEW SCHOOL's commands: the written notes of a track patched into a thing in the film (ui/new-school.js). A cable
// takes a signal of a track (its gate, pitch, velocity, decay, or a sine on the beat) to a socket of the thing (its gate, size, turn,
// glow, scan height, or the frame of a clip), by an amount. The cables are the thing's own (its `patch`), so they go where it goes.
// i is the scene, from 0; id is the thing in it, or its place from the back, as in the film's own commands. No drawing.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, C = window.S88C, A = /** @type {any} */ (window.S88App), N = W.S88NewSchool, F = A.labFilm; if (!N || !F) return;
/** @typedef {() => number} Rnd */
const MOST = 6, SIGNALS = Object.keys(N.signals).filter(k => k !== 'LINE'), PORTS = Object.keys(N.ports), n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k), up = (/** @type {any} */ x) => String(x || '').toUpperCase();
const objects = (/** @type {any} */ a) => ((a.i >= 0 && a.i < F.count() && F.shot(a.i)) || {}).objects || [], thing = (/** @type {any} */ a) => (typeof a.id === 'number' ? objects(a)[a.id] : objects(a).find((/** @type {any} */ o) => o.id === a.id)), cables = (/** @type {any} */ a) => { const o = thing(a); return o && Array.isArray(o.patch) ? o.patch : []; };
const amount = (/** @type {any} */ v, /** @type {number} */ d) => (v == null ? d : Math.max(-100, Math.min(100, Math.round(v))));
/** what is wrong with a cable, or '' */
const wrong = (/** @type {any} */ a, /** @type {any} */ c) => (!M.song.tracks[c.track] ? 'There is no track ' + (c.track + 1) : !SIGNALS.includes(c.signal) ? 'A signal is ' + SIGNALS.join(', ') : !PORTS.includes(c.port) ? 'A socket is ' + PORTS.join(', ') : c.port === 'RATE' && thing(a).kind !== 'CLIP' ? 'Only a clip has frames' : '');
const plugged = (/** @type {any} */ a) => ({ track: a.track, signal: up(a.signal), port: up(a.port), amount: amount(a.amount, up(a.port) === 'GATE' ? 100 : 65) });
const moved = (/** @type {any} */ a) => { const c = cables(a)[a.k]; return c && { track: a.track == null ? c.track : a.track, signal: a.signal == null ? c.signal : up(a.signal), port: a.port == null ? c.port : up(a.port), amount: amount(a.amount, c.amount) }; };
const NONE = 'Choose a thing in the scene first', edit = (/** @type {any} */ a, /** @type {(l: any[]) => void} */ fn) => F.edit(a.i, (/** @type {any} */ sc) => { const o = typeof a.id === 'number' ? sc.objects[a.id] : sc.objects.find((/** @type {any} */ x) => x.id === a.id), l = Array.isArray(o.patch) ? o.patch : []; fn(l); o.patch = l; });
const film = () => ['song.edit', { ops: [window.S88Ops.set(['film'], { scenes: [{ id: 's1', name: 'SCENE 1', bars: 4, bg: '#050914', trans: { mode: 'CUT', beats: 1 }, objects: [{ id: 'o1', kind: 'RING', name: 'Ring', layer: 0, patch: [{ track: 0, signal: 'GATE', port: 'SCALE', amount: 50 }] }] }] })] }];
const at = (/** @type {(a: any) => boolean} */ ok) => { for (let i = 0; i < F.count(); ++i) for (let id = 0; id < objects({ i }).length; ++id) if (ok({ i, id })) return { i, id }; return null; };
const base = { writes: F.writes, needs: film };
C.defs('newSchool', [
  { ...base, id: 'newSchool.plug', args: { i: 'int', id: 'any', track: 'int', signal: 'str', port: 'str', amount: 'int?' }, label: 'PATCH', noIcon: 'a cord', tip: 'A cable from a signal of a track to a socket of a thing in the film: its notes move the picture. Six at most',
    when: (/** @type {any} */ _c, /** @type {any} */ a) => !!thing(a) && cables(a).length < MOST && !wrong(a, plugged(a)), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (!thing(a) ? NONE : cables(a).length >= MOST ? 'A thing takes six cables' : wrong(a, plugged(a))),
    gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const p = at(a => cables(a).length < MOST); return p && { ...p, track: n(r, M.song.tracks.length), signal: SIGNALS[n(r, SIGNALS.length)], port: PORTS[n(r, 5)], amount: n(r, 201) - 100 }; }, run: (/** @type {any} */ _c, /** @type {any} */ a) => edit(a, l => { l.push(plugged(a)); }) },
  { ...base, id: 'newSchool.move', args: { i: 'int', id: 'any', k: 'int', track: 'int?', signal: 'str?', port: 'str?', amount: 'int?' }, label: 'CHANGE A CABLE', noIcon: 'settings', tip: 'Another track, signal, socket or amount (-100 to 100) for cable k, counted from 0',
    when: (/** @type {any} */ _c, /** @type {any} */ a) => { const c = moved(a); return !!c && !wrong(a, c); }, whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => { const c = moved(a); return !thing(a) ? NONE : !c ? 'It has no such cable' : wrong(a, c); },
    gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const p = at(a => cables(a).length > 0); return p && { ...p, k: 0, amount: n(r, 201) - 100 }; }, run: (/** @type {any} */ _c, /** @type {any} */ a) => edit(a, l => { l[a.k] = moved(a); }) },
  { ...base, id: 'newSchool.unplug', args: { i: 'int', id: 'any', k: 'int?' }, label: 'UNPLUG', icon: 'del', tip: 'Take cable k out, counted from 0, or all of them',
    when: (/** @type {any} */ _c, /** @type {any} */ a) => (a.k == null ? cables(a).length > 0 : !!cables(a)[a.k]), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (thing(a) ? 'It has no such cable' : NONE), gen: () => { const p = at(a => cables(a).length > 0); return p && { ...p, k: 0 }; }, run: (/** @type {any} */ _c, /** @type {any} */ a) => edit(a, l => { l.splice(a.k || 0, a.k == null ? l.length : 1); }) },
]);
})();
