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
const some = (/** @type {Rnd} */ r, /** @type {(q: number, p: any, w: any) => any} */ f) => { const q = st().wheels[0].pins.length ? 0 : 1, w = st().wheels[q], p = w.pins[n(r, w.pins.length)]; return p ? f(q + 1, p, w) : null; };

/** what the wheels do between two sixteenths of the song: [{ at, meant, how, wheel, pin (its id), lane, kind }], kind 2 a pluck, 3 a miss, 4 a blow
 * @param {any} s @param {number} from @param {number} to */
const happens = (s, from, to) => Promise.resolve(M.call('fourthHits', F.spec(s), from, to)).then((/** @type {any} */ l) => {
  const out = []; for (let i = 0; i + 6 < (l?.length || 0); i += 7) if (l[i + 6] >= 2) out.push({ at: l[i], meant: l[i + 1], how: l[i + 2], wheel: l[i + 3] + 1, pin: (s.wheels[l[i + 3]].pins[l[i + 4]] || {}).id, lane: l[i + 5], kind: l[i + 6] }); return out; });
A.fourthHappens = happens;
const LONGEST = 16;
const printNo = (/** @type {any} */ c, /** @type {any} */ a) => {
  if (a.t != null && !Store.raw('fourth', a.t)) return msg('fourth-why-track'); const s = st(a.t);
  if (!s.wheels.some((/** @type {any} */ w) => w.pins.length)) return msg('fourth-why-bare'); if (!M.call) return msg('fourth-why-no-engine');
  const pins = s.wheels.flatMap((/** @type {any} */ w) => w.pins), more = Number(pins.some((/** @type {any} */ p) => !p.drum)) + Number(pins.some((/** @type {any} */ p) => p.drum));
  return c.s.tracks.length + more > A.maxTracks() ? msg('fourth-why-tracks') : '';
};
A.labCommands('fourth', { track: true, what: msg('fourth-the') }, [
  { id: 'fourth.use', act: 'use', args: { value: 'str?' }, ...words('use'), noIcon: 'a list', choices: () => F.START.map((/** @type {any} */ p) => ({ label: p.name, value: p.id })), get: () => st().preset, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: F.START[n(r, F.START.length)].id }) },
  { id: 'fourth.pin', act: 'pin', args: { wheel: 'int', at: 'num', tongue: 'int?', drum: 'bool?', high: 'num?' }, ...words('pin'), icon: 'plus', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ wheel: 1 + n(r, 2), at: n(r, 16), tongue: n(r, F.TONGUES), high: round(0.1 + 0.25 * r()) }) },
  { id: 'fourth.move', act: 'move', args: { wheel: 'int', pin: 'int', at: 'num?', tongue: 'int?', drum: 'bool?', high: 'num?' }, ...words('move'), noIcon: 'a move', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, (wheel, p) => ({ wheel, pin: p.id, at: n(r, 16), high: round(0.1 + 0.25 * r()) })) },
  { id: 'fourth.unpin', act: 'unpin', args: { wheel: 'int', pin: 'int' }, ...words('unpin'), icon: 'trash', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, (wheel, p) => ({ wheel, pin: p.id })) },
  { id: 'fourth.bare', act: 'bare', args: { wheel: 'int?' }, ...words('bare'), icon: 'trash' },
  { id: 'fourth.play', args: {}, ...words('play'), noIcon: 'a word', when: () => P.able(), whyNot: () => msg('fourth-why-browser'), on: () => !!P.run, writes: [], gen: () => ({}), run: () => P.start() },
  { id: 'fourth.stop', args: {}, ...words('stop'), noIcon: 'a word', when: () => !!(P.run || P.busy), whyNot: () => msg('fourth-why-still'), writes: [], gen: () => ({}), run: () => { P.stop(); return null; } },
  { id: 'fourth.keep', args: {}, ...words('keep'), icon: 'down', writes: ['tracks', 'scenes'], when: () => !F.keep(st(), M.song, O, E).error, whyNot: () => msg('fourth-why-tracks'), gen: () => ({}), run: () => F.keep(st(), M.song, O, E).ops },
  { id: 'fourth.print', args: { t: 'int?' }, ...words('print'), icon: 'down', writes: ['tracks', 'scenes'], noGen: true, when: (/** @type {any} */ c, /** @type {any} */ a) => !printNo(c, a), whyNot: printNo,
    run: (/** @type {any} */ _c, /** @type {any} */ a) => {
      const song = M.song, s = st(a.t), whole = F.bars(s), len = Math.min(LONGEST, whole) * 16;
      return happens(s, -0.5, len).then((/** @type {any[]} */ all) => {
        if (M.song !== song) throw new Error(msg('fourth-why-changed'));
        /** @type {any[][]} */ const lists = [[], []];
        for (const e of all) {
          if (e.kind === 3 || e.meant < -1e-6) continue; const q = Math.floor(Math.max(0, e.at) + 0.5), drum = e.kind === 4; if (q >= len || (drum && e.how < 60)) continue; // (a rattle after the blow is left out)
          lists[drum ? 1 : 0].push(M.note({ s: q, o: Math.max(-50, Math.min(50, Math.round((e.at - q) * 100))), n: drum ? 36 : s.low + e.lane, l: drum ? 1 : 2, v: Math.round(Math.max(1, Math.min(127, drum ? 18 + e.how / 4 : 20 + 360 * e.how))) }));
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
