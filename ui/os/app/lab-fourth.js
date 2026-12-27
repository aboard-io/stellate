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
/** one of the parts of a KIND */
const some = (/** @type {Rnd} */ r, /** @type {string} */ kind, /** @type {(w: any) => any} */ f) => { const w = pick(r, of(kind)); return w ? f(w) : null; };
const place = { by: 'int?', at: 'num?', on: 'int?', x: 'num?', y: 'num?', to: 'num?', far: 'num?' };
/** somewhere a part goes, as a hand would find it */
const spot = (/** @type {Rnd} */ r, /** @type {any} */ p) => {
  const f = W.S88FourthPlate.fit(st(), p, 20 + 200 * r(), 20 + 90 * r()), q = f && f.part;
  return q ? Object.fromEntries(Object.keys(place).filter(k => q[k] != null).map(k => [k, q[k]])) : null;
};
const some8 = (/** @type {Rnd} */ r, keyed = false) => [0, 3, 6, 8, 11, 14].filter(() => r() < 0.7).map(s => ({ s, l: 1, v: 40 + n(r, 80), ...(keyed ? { n: 60 + n(r, 24) } : {}) }));

/** the chord of a step of the song, as pitch classes: by the workstation's own lock (ui/os/doc/lock.js) */
const tones = (/** @type {number} */ step) => { const c = W.S88Lock.chordAt(M.song, step).chord; return { root: M_(c.root - (c.lift || 0)), all: c.tones.map((/** @type {number} */ x) => M_(c.root + x)) }; };
const M_ = (/** @type {number} */ v) => ((v % 12) + 12) % 12;
/** a key drawn to the lock of S, as the engine draws it: the nearest, and the lower of two */
const drawn = (/** @type {any} */ s, /** @type {number} */ key, /** @type {number} */ step) => {
  if (s.lock === 'OFF') return key;
  const all = s.lock === 'CHORD' ? tones(step).all : (M.scaleSteps(M.song.scale) || M.SCALES.MAJOR).map((/** @type {number} */ x) => M_(x + (M.song.key || 0)));
  for (let d = 0; d <= 6; ++d) for (const way of [-d, d]) if (all.includes(M_(key + way))) return key + way;
  return key;
};
/** the keys that a bellows holds */
const chord = (/** @type {any} */ p, /** @type {number} */ step) => {
  const { root, all } = tones(step), out = [];
  if (p.voices === 1) return [p.low + M_(root - p.low)];
  for (let k = p.low; out.length < p.voices && k < 120; ++k) if (all.includes(M_(k))) out.push(k);
  return out;
};
/** what it does between two sixteenths of the song: [{ at, meant, how, part (its id), pin (its id there), lane, kind }], kind 2 a pluck, 3 a miss, 4 a blow, 5 its rattle, 6 the bellows up, 7 down, 8 a pluck's or a blow's note is over; 7 and 8 have the MEANT of what they end. 9, 10 a clutch slips, and holds
 * @param {any} s @param {number} from @param {number} to */
const happens = (s, from, to) => Promise.resolve(M.call('fourthHits', F.spec(s), from, to)).then((/** @type {any} */ l) => {
  const out = [], P = F.plate(s), list = (/** @type {string} */ kind) => P.order.filter((/** @type {any} */ v) => v.kind === kind), box = list('box'), hammers = list('hammer'), airs = list('bellows'), clutches = list('clutch');
  for (let i = 0; i + 6 < (l?.length || 0); i += 7) {
    const kind = l[i + 6], w = kind > 8 ? clutches.find((/** @type {any} */ v) => v.out === l[i + 3]) : (kind === 6 || kind === 7 ? airs : kind === 4 || kind === 5 || (kind === 8 && l[i + 5] === F.TONGUES) ? hammers : box)[l[i + 3]];
    if (kind >= 2 && w) out.push({ at: l[i], meant: l[i + 1], how: l[i + 2], part: w.id, pin: l[i + 4], lane: l[i + 5], kind });
  }
  return out;
});
A.fourthHappens = happens;
const LONGEST = 16;
/** a recorded drum near what a hammer strikes, for the kit of what is printed */
const NEAR = /** @type {Record<string, string>} */ ({ skin: 'KICK', snare: 'SNARE', tom: 'CONGA', hat: 'HAT CLOSED', openhat: 'HAT OPEN', crash: 'GONG', ride: 'GONG',
  cowbell: 'AGOGO', block: 'CLAVES', bell: 'AGOGO', tambourine: 'TAMBOURINE' });
/** that kit: a pad for each thing struck, by name, and plain ones after them */
const printKit = (/** @type {string[]} */ struck) => A.INIT.kit().map((/** @type {any} */ pad, /** @type {number} */ k) => {
  const what = struck[k];
  return !what ? pad : M.patch({ name: msg('fourth-sound-' + what), note: 36 + k, filter: 0, ...(/hat/.test(what) ? { choke: 1 } : {}),
    ops: [M.op({ type: 'SAMPLE', sample: NEAR[what], keytrack: 0, rrMode: 1, env: M.env(0, 3000, 100, 150) })] });
});
const printNo = (/** @type {any} */ c, /** @type {any} */ a) => {
  if (a.t != null && !Store.raw('fourth', a.t)) return msg('fourth-why-track'); const s = st(a.t);
  if (!s.parts.some((/** @type {any} */ p) => (p.notes || []).length)) return msg('fourth-why-bare'); if (!M.call) return msg('fourth-why-no-engine');
  const more = new Set(s.parts.filter((/** @type {any} */ p) => p.notes && p.notes.length).map((/** @type {any} */ p) => p.kind)).size;
  return c.s.tracks.length + more > A.maxTracks() ? msg('fourth-why-tracks') : '';
};
A.labCommands('fourth', { track: true, what: msg('fourth-the') }, [
  { id: 'fourth.use', act: 'use', args: { value: 'str?' }, ...words('use'), noIcon: 'a list', choices: () => F.START.map((/** @type {any} */ p) => ({ label: p.name, value: p.id })), get: () => st().preset, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: F.START[n(r, F.START.length)].id }) },
  { id: 'fourth.add', act: 'add', args: { kind: 'str', teeth: 'int?', what: 'str?', ...place, mesh: 'bool?' }, ...words('add'), icon: 'plus', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const kind = pick(r, F.KINDS), p = F.part(kind, st().next, { teeth: 8 + n(r, 24) }), at = spot(r, p); return at && { kind, teeth: p.teeth, ...at, mesh: true }; } },
  { id: 'fourth.place', act: 'place', args: { part: 'int', ...place, mesh: 'bool?' }, ...words('place'), noIcon: 'a move', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const p = pick(r, st().parts), at = p && spot(r, p); return at && { part: p.id, ...at, mesh: true }; } },
  { id: 'fourth.take', act: 'take', args: { part: 'int' }, ...words('take'), icon: 'trash', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const p = pick(r, st().parts); return p ? { part: p.id } : null; } },
  { id: 'fourth.chain', act: 'chain', args: { part: 'int', from: 'int?' }, ...words('chain'), icon: 'link', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'adder', w => ({ part: w.id, from: 1 })) },
  { id: 'fourth.sound', act: 'sound', args: { part: 'int', value: 'str?' }, ...words('sound'), noIcon: 'a list', choices: () => Object.keys(F.SOUNDS).map(k => ({ label: msg('fourth-sound-' + k), value: k })),
    get: (/** @type {any} */ _c, /** @type {any} */ a) => (F.find(st(a && a.t), a && a.part) || {}).what || '', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'hammer', w => ({ part: w.id, value: pick(r, Object.keys(F.SOUNDS)) })) },
  { id: 'fourth.plays', act: 'plays', args: { part: 'int', track: 'int?', note: 'int?' }, ...words('plays'), noIcon: 'a list', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const p = pick(r, st().parts.filter(F.writes)); return p ? { part: p.id, track: n(r, M.song.tracks.length) } : null; } },
  { id: 'fourth.notes', act: 'notes', args: { part: 'int', value: 'list', len: 'int?' }, ...words('notes'), noIcon: 'a list of notes', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, pick(r, ['box', 'hammer', 'bellows']), w => ({ part: w.id, len: 16, value: some8(r, w.kind === 'box') })) },
  { id: 'fourth.step', act: 'step', args: { part: 'int', step: 'int', v: 'int?', l: 'num?' }, ...words('step'), noIcon: 'a step', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, pick(r, ['hammer', 'bellows']), w => ({ part: w.id, step: n(r, w.len), v: n(r, 128) })) },
  { id: 'fourth.bare', act: 'bare', args: { part: 'int?' }, ...words('bare'), icon: 'trash' },
  { id: 'fourth.back', act: 'back', args: {}, ...words('back'), icon: 'undo' },
  { id: 'fourth.play', args: {}, ...words('play'), noIcon: 'a word', when: () => P.able(), whyNot: () => msg('fourth-why-browser'), on: () => !!P.run, writes: [], gen: () => ({}), run: () => P.start() },
  { id: 'fourth.stop', args: {}, ...words('stop'), noIcon: 'a word', when: () => !!(P.run || P.busy), whyNot: () => msg('fourth-why-still'), writes: [], gen: () => ({}), run: () => { P.stop(); return null; } },
  { id: 'fourth.keep', args: {}, ...words('keep'), icon: 'down', writes: ['tracks', 'scenes'], when: () => !F.keep(st(), M.song, O, E).error, whyNot: () => msg('fourth-why-tracks'), gen: () => ({}), run: () => F.keep(st(), M.song, O, E).ops },
  { id: 'fourth.print', args: { t: 'int?' }, ...words('print'), icon: 'down', writes: ['tracks', 'scenes'], gen: () => null, when: (/** @type {any} */ c, /** @type {any} */ a) => !printNo(c, a), whyNot: printNo,
    run: (/** @type {any} */ _c, /** @type {any} */ a) => {
      const song = M.song, s = st(a.t), whole = F.bars(s), len = Math.min(LONGEST, Math.ceil(whole)) * 16, low = (F.boxOf(s) || { low: 48 }).low;
      const comb = s.comb;
      // (the second time round: by then all of it goes as it will go on)
      return happens(s, len - 0.5, 2 * len + 64).then((/** @type {any[]} */ heard) => {
        const all = heard.map((/** @type {any} */ e) => ({ ...e, at: e.at - len, meant: e.meant - len }));
        if (M.song !== song) throw new Error(msg('fourth-why-changed'));
        /** @type {any[][]} */ const lists = [[], [], []];
        const struck = [...new Set(s.parts.filter((/** @type {any} */ p) => p.kind === 'hammer').map((/** @type {any} */ p) => p.what))];
        for (const e of all) {
          // (what stands in this round and sounds nearer to the next is written before its first step: the pattern goes round)
          const near = Math.floor(Math.max(0, e.at) + 0.5), round = near >= len ? len : 0, q = near - round, k = e.kind === 2 ? 0 : e.kind === 4 ? 1 : e.kind === 6 ? 2 : -1, p = F.find(s, e.part);
          // (a round begins a hair before its first step, so that what falls just there is in one round and not in two, or none)
          if (k < 0 || !p || e.meant < -0.05 || e.meant >= len - 0.05 || q >= len) continue;
          // (as an instrument that it plays is told of it, FourthHand.cpp posts(): as loud, as long, and of the chord where its pin stands)
          const over = all.find((/** @type {any} */ x) => x.kind === (k === 2 ? 7 : 8) && x.part === e.part && x.pin === e.pin && x.meant === e.meant && x.at >= e.at);
          const lasts = Math.max(0.01, Math.min(256, Math.round(((over ? over.at : len) - e.at) * 100) / 100)), stands = (e.meant < -0.02 ? e.meant + len : Math.max(0, e.at - e.meant > 0.25 ? e.at : e.meant)) + 1e-6; // (of the first round's chords)
          const o = Math.max(-50, Math.min(50, Math.round((e.at - round - q) * 100))), put = (/** @type {number} */ key, /** @type {number} */ l, /** @type {number} */ v) => lists[k].push(M.note({ s: q, o, n: key, l, v: Math.round(Math.max(1, Math.min(127, v))) }));
          if (k === 0) put(drawn(s, low + e.lane, stands), lasts, 127 * (e.how * (comb.held ? 1 : (1 + comb.stiff) / comb.stiff) + comb.gap) / 0.4);
          else if (k === 1) put(struck.indexOf(p.what), 1, 127 * Math.sqrt(e.how / 640));
          else for (const key of chord(p, stands)) put(key, lasts, 127 * (0.25 + 0.6 * e.how));
        }
        if (!lists.some(l => l.length)) throw new Error(msg('fourth-why-silent'));
        /** @type {any[]} */ let ops = []; const patterns = (/** @type {any[]} */ notes) => [{ ...E.newPattern('A', len), notes }];
        const add = (/** @type {any} */ o) => { ops = ops.concat(E.addTrack(ops.length ? O.applyAll(song, ops) : song, o)); };
        if (lists[0].length) add({ name: msg('fourth-track'), mode: 0, patterns: patterns(lists[0]) });
        if (lists[1].length) add({ name: msg('fourth-track-drum'), mode: 3, kit: printKit(struck), patterns: patterns(lists[1]) });
        if (lists[2].length) add({ name: msg('fourth-track-air'), mode: 0, patterns: patterns(lists[2]) });
        window.S88Doc.dispatch(ops, { label: msg('fourth-do-print') }); A.selectTrack(M.song.tracks.length - 1);
        const count = lists.reduce((q, l) => q + l.length, 0); Host.say(msg(whole > LONGEST ? 'fourth-printed-part' : 'fourth-printed', { count, bars: len / 16, whole })); return { notes: count, bars: len / 16 };
      });
    } },
]);
})();
