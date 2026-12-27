// STELLATE 88 core: THE FOURTH HAND's commands (docs/FOURTH-HAND.md). The machine is in the song as song.labs.fourth, or it
// is track t's instrument (t); what can be done to it is ui/os/core/lab-fourth.js, its sound ui/os/core/fourth-player.js.
// No drawing: the page is ui/fourth-hand.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, A = /** @type {any} */ (window.S88App), O = window.S88Ops, E = window.S88Edits, Host = window.S88Host;
const F = W.S88Fourth, P = W.S88FourthPlayer, Store = W.S88LabStore, msg = W.S88L10n.t; if (!F || !Store) return;
/** @typedef {() => number} Rnd */
const st = (/** @type {number | undefined} */ t = undefined) => Store.state('fourth', t), n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k), round = (/** @type {number} */ v) => Math.round(v * 100) / 100;
const words = (/** @type {string} */ id) => ({ label: () => msg('fourth-do-' + id), tip: () => msg('fourth-do-' + id + '-tip') });
const pick = (/** @type {Rnd} */ r, /** @type {any[]} */ l) => l[n(r, l.length)], of = (/** @type {string} */ kind) => st().parts.filter((/** @type {any} */ p) => p.kind === kind);
/** one of the parts of a KIND, and one of what is in its LIST */
const some = (/** @type {Rnd} */ r, /** @type {string} */ kind, /** @type {(w: any, p: any) => any} */ f, list = '') => { const w = pick(r, of(kind).filter((/** @type {any} */ p) => !list || p[list].length)); return w ? f(w, list ? pick(r, w[list]) : null) : null; };
const high = (/** @type {Rnd} */ r) => round(0.1 + 0.25 * r()), place = { by: 'int?', at: 'num?', on: 'int?', x: 'num?', y: 'num?', to: 'num?' };
/** somewhere a part goes, as a hand would find it */
const spot = (/** @type {Rnd} */ r, /** @type {any} */ p) => { const f = W.S88FourthPlate.fit(st(), p, 20 + 72 * r(), 20 + 72 * r()), q = f && f.part; return q ? Object.fromEntries(Object.keys(place).filter(k => q[k] != null).map(k => [k, q[k]])) : null; };

/** what it does between two sixteenths of the song: [{ at, meant, how, part (its id), pin (its id there), lane, kind }], kind 2 a pluck, 3 a miss, 4 a blow, 5 its rattle
 * @param {any} s @param {number} from @param {number} to */
const happens = (s, from, to) => Promise.resolve(M.call('fourthHits', F.spec(s), from, to)).then((/** @type {any} */ l) => {
  const out = [], P = F.plate(s), discs = P.order.filter((/** @type {any} */ v) => v.kind === 'pins'), cams = P.order.filter((/** @type {any} */ v) => v.kind === 'cam');
  for (let i = 0; i + 6 < (l?.length || 0); i += 7) { const kind = l[i + 6], w = (kind > 3 ? cams : discs)[l[i + 3]]; if (kind >= 2 && w) out.push({ at: l[i], meant: l[i + 1], how: l[i + 2], part: w.id, pin: ((kind > 3 ? w.p.falls : w.p.pins)[l[i + 4]] || {}).id, lane: l[i + 5], kind }); } return out; });
A.fourthHappens = happens;
const LONGEST = 16;
const printNo = (/** @type {any} */ c, /** @type {any} */ a) => {
  if (a.t != null && !Store.raw('fourth', a.t)) return msg('fourth-why-track'); const s = st(a.t);
  if (!s.parts.some((/** @type {any} */ p) => (p.pins || p.falls || []).length)) return msg('fourth-why-bare'); if (!M.call) return msg('fourth-why-no-engine');
  const more = Number(s.parts.some((/** @type {any} */ p) => p.pins && p.pins.length)) + Number(s.parts.some((/** @type {any} */ p) => p.falls && p.falls.length));
  return c.s.tracks.length + more > A.maxTracks() ? msg('fourth-why-tracks') : '';
};
A.labCommands('fourth', { track: true, what: msg('fourth-the') }, [
  { id: 'fourth.use', act: 'use', args: { value: 'str?' }, ...words('use'), noIcon: 'a list', choices: () => F.START.map((/** @type {any} */ p) => ({ label: p.name, value: p.id })), get: () => st().preset, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: F.START[n(r, F.START.length)].id }) },
  { id: 'fourth.add', act: 'add', args: { kind: 'str', teeth: 'int?', ...place, mesh: 'bool?' }, ...words('add'), icon: 'plus', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const kind = pick(r, F.KINDS), p = F.part(kind, st().next, { teeth: 8 + n(r, 24) }), at = spot(r, p); return at && { kind, teeth: p.teeth, ...at, mesh: true }; } },
  { id: 'fourth.place', act: 'place', args: { part: 'int', ...place, mesh: 'bool?' }, ...words('place'), noIcon: 'a move', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const p = pick(r, st().parts), at = p && spot(r, p); return at && { part: p.id, ...at, mesh: true }; } },
  { id: 'fourth.take', act: 'take', args: { part: 'int' }, ...words('take'), icon: 'trash', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const p = pick(r, st().parts); return p ? { part: p.id } : null; } },
  { id: 'fourth.chain', act: 'chain', args: { part: 'int', from: 'int?' }, ...words('chain'), icon: 'link', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'adder', w => ({ part: w.id, from: 1 })) },
  { id: 'fourth.sound', act: 'sound', args: { part: 'int', value: 'str?' }, ...words('sound'), noIcon: 'a list', choices: () => F.SOUNDS.map((/** @type {string} */ k) => ({ label: msg('fourth-sound-' + k), value: k })), get: (/** @type {any} */ _c, /** @type {any} */ a) => (F.find(st(a && a.t), a && a.part) || {}).what || '', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'cam', w => ({ part: w.id, value: pick(r, F.SOUNDS) })) },
  { id: 'fourth.stairs', act: 'stairs', args: { part: 'int', value: 'str' }, ...words('stairs'), noIcon: 'a list of numbers', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'snail', w => ({ part: w.id, value: [0, n(r, 7) - 3, n(r, 7) - 3, n(r, 7) - 3].join(' ') })) },
  { id: 'fourth.pin', act: 'pin', args: { part: 'int', turn: 'num', tongue: 'int?', high: 'num?' }, ...words('pin'), icon: 'plus', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'pins', w => ({ part: w.id, turn: n(r, 16) / 16, tongue: n(r, F.TONGUES), high: high(r) })) },
  { id: 'fourth.move', act: 'move', args: { part: 'int', pin: 'int', turn: 'num?', tongue: 'int?', high: 'num?' }, ...words('move'), noIcon: 'a move', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'pins', (w, p) => ({ part: w.id, pin: p.id, turn: n(r, 16) / 16, high: high(r) }), 'pins') },
  { id: 'fourth.unpin', act: 'unpin', args: { part: 'int', pin: 'int' }, ...words('unpin'), icon: 'trash', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'pins', (w, p) => ({ part: w.id, pin: p.id }), 'pins') },
  { id: 'fourth.bare', act: 'bare', args: { part: 'int?' }, ...words('bare'), icon: 'trash' },
  { id: 'fourth.step', act: 'step', args: { part: 'int', turn: 'num', high: 'num?' }, ...words('step'), icon: 'plus', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'cam', w => ({ part: w.id, turn: n(r, 16) / 16, high: high(r) })) },
  { id: 'fourth.restep', act: 'restep', args: { part: 'int', step: 'int', turn: 'num?', high: 'num?' }, ...words('restep'), noIcon: 'a move', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'cam', (w, p) => ({ part: w.id, step: p.id, turn: n(r, 16) / 16, high: high(r) }), 'falls') },
  { id: 'fourth.unstep', act: 'unstep', args: { part: 'int', step: 'int' }, ...words('unstep'), icon: 'trash', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'cam', (w, p) => ({ part: w.id, step: p.id }), 'falls') },
  { id: 'fourth.play', args: {}, ...words('play'), noIcon: 'a word', when: () => P.able(), whyNot: () => msg('fourth-why-browser'), on: () => !!P.run, writes: [], gen: () => ({}), run: () => P.start() },
  { id: 'fourth.stop', args: {}, ...words('stop'), noIcon: 'a word', when: () => !!(P.run || P.busy), whyNot: () => msg('fourth-why-still'), writes: [], gen: () => ({}), run: () => { P.stop(); return null; } },
  { id: 'fourth.keep', args: {}, ...words('keep'), icon: 'down', writes: ['tracks', 'scenes'], when: () => !F.keep(st(), M.song, O, E).error, whyNot: () => msg('fourth-why-tracks'), gen: () => ({}), run: () => F.keep(st(), M.song, O, E).ops },
  { id: 'fourth.print', args: { t: 'int?' }, ...words('print'), icon: 'down', writes: ['tracks', 'scenes'], gen: () => null, when: (/** @type {any} */ c, /** @type {any} */ a) => !printNo(c, a), whyNot: printNo,
    run: (/** @type {any} */ _c, /** @type {any} */ a) => {
      const song = M.song, s = st(a.t), whole = F.bars(s), len = Math.min(LONGEST, Math.ceil(whole)) * 16, keys = new Map(s.parts.filter((/** @type {any} */ p) => p.kind === 'pins').map((/** @type {any} */ p) => [p.id, F.notes(s, p)])), HIT = /** @type {Record<string, number>} */ ({ drum: 36, bell: 56, block: 76 });
      return happens(s, -0.5, len).then((/** @type {any[]} */ all) => {
        if (M.song !== song) throw new Error(msg('fourth-why-changed'));
        /** @type {any[][]} */ const lists = [[], []];
        for (const e of all) {
          if (e.kind === 3 || e.kind === 5 || e.meant < -1e-6) continue; const q = Math.floor(Math.max(0, e.at) + 0.5), drum = e.kind === 4; if (q >= len || (!drum && !(e.lane >= 0 && e.lane < F.TONGUES))) continue;
          lists[drum ? 1 : 0].push(M.note({ s: q, o: Math.max(-50, Math.min(50, Math.round((e.at - q) * 100))), n: drum ? HIT[(F.find(s, e.part) || {}).what] || 36 : keys.get(e.part)[e.lane], l: drum ? 1 : 2, v: Math.round(Math.max(1, Math.min(127, drum ? 18 + e.how / 4 : 20 + 360 * e.how))) }));
        }
        if (!lists.some(l => l.length)) throw new Error(msg('fourth-why-silent'));
        /** @type {any[]} */ let ops = []; const patterns = (/** @type {any[]} */ notes) => [{ ...E.newPattern('A', len), notes }];
        const add = (/** @type {any} */ o) => { ops = ops.concat(E.addTrack(ops.length ? O.applyAll(song, ops) : song, o)); };
        if (lists[0].length) add({ name: msg('fourth-track'), mode: 0, patterns: patterns(lists[0]) });
        if (lists[1].length) add({ name: msg('fourth-track-drum'), mode: 3, kit: A.INIT.kit(), patterns: patterns(lists[1]) });
        window.S88Doc.dispatch(ops, { label: msg('fourth-do-print') }); A.selectTrack(M.song.tracks.length - 1);
        const count = lists[0].length + lists[1].length; Host.say(msg(whole > LONGEST ? 'fourth-printed-part' : 'fourth-printed', { count, bars: len / 16, whole })); return { notes: count, bars: len / 16 };
      });
    } },
]);
})();
