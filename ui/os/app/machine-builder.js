// STELLATE 88 core: MACHINE BUILDER commands. The machine is in the song as song.labs.builder, or on track t as its instrument.
// What can be done to it is ui/os/core/machine-builder.js, its sound ui/os/core/machine-player.js.
// No drawing: the page is ui/machine-builder.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, A = /** @type {any} */ (window.S88App), O = window.S88Ops, E = window.S88Edits, Host = window.S88Host;
const F = W.S88MachineBuilder, P = W.S88MachinePlayer, Store = W.S88LabStore, msg = W.S88L10n.t; if (!F || !Store) return;
/** @typedef {() => number} Rnd */
const st = (/** @type {number | undefined} */ t = undefined) => Store.state('builder', t), n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k);
const words = (/** @type {string} */ id) => ({ label: () => msg('builder-do-' + id), tip: () => msg('builder-do-' + id + '-tip') });
const pick = (/** @type {Rnd} */ r, /** @type {any[]} */ l) => l[n(r, l.length)], of = (/** @type {string} */ kind) => st().parts.filter((/** @type {any} */ p) => p.kind === kind);
const some = (/** @type {Rnd} */ r, /** @type {string} */ kind, /** @type {(w: any) => any} */ f) => { const w = pick(r, of(kind)); return w ? f(w) : null; };
/** why no finger can be put on a wheel, or '' @param {CommandCtx} c @param {CommandArgs} a */
const touchNo = (c, a) => a.wheel < 0 ? '' : a.t == null ? (P.run ? '' : msg('builder-why-still')) : !c.s.tracks[a.t] ? 'There is no such track' : a.unit || W.S88Hosts.partOf(a.t, 0) >= 0 ? '' : 'This track does not play a machine of the Machine Builder';
const place = { by: 'int?', at: 'num?', on: 'int?', x: 'num?', y: 'num?', to: 'num?', far: 'num?' };
const spot = (/** @type {Rnd} */ r, /** @type {any} */ p) => {
  const f = W.S88MachinePlate.fit(st(), p, 20 + 200 * r(), 20 + 90 * r()), q = f && f.part;
  return q ? Object.fromEntries(Object.keys(place).filter(k => q[k] != null).map(k => [k, q[k]])) : null;
};
const some8 = (/** @type {Rnd} */ r, keyed = false) => [0, 3, 6, 8, 11, 14].filter(() => r() < 0.7).map(s => ({ s, l: 1, v: 40 + n(r, 80), ...(keyed ? { n: 60 + n(r, 24) } : {}) }));

const tones = (/** @type {number} */ step) => { const c = W.S88Lock.chordAt(M.song, step).chord; return { root: M_(c.root - (c.lift || 0)), all: c.tones.map((/** @type {number} */ x) => M_(c.root + x)) }; };
const M_ = (/** @type {number} */ v) => ((v % 12) + 12) % 12;
const drawn = (/** @type {any} */ s, /** @type {number} */ key, /** @type {number} */ step) => {
  if (s.lock === 'OFF') return key;
  const all = s.lock === 'CHORD' ? tones(step).all : (M.scaleSteps(M.song.scale) || M.SCALES.MAJOR).map((/** @type {number} */ x) => M_(x + (M.song.key || 0)));
  for (let d = 0; d <= 6; ++d) for (const way of [-d, d]) if (all.includes(M_(key + way))) return key + way;
  return key;
};
const chord = (/** @type {any} */ p, /** @type {number} */ step) => {
  const { root, all } = tones(step), out = [];
  if (p.voices === 1) return [p.low + M_(root - p.low)];
  for (let k = p.low; out.length < p.voices && k < 120; ++k) if (all.includes(M_(k))) out.push(k);
  return out;
};
const happens = (/** @type {any} */ s, /** @type {number} */ from, /** @type {number} */ to) => Promise.resolve(M.call('fourthHits', F.spec(s), from, to)).then((/** @type {any} */ l) => {
  const out = [], P = F.plate(s), list = (/** @type {string} */ kind) => P.order.filter((/** @type {any} */ v) => v.kind === kind), box = list('box'), hammers = list('hammer'), airs = list('bellows'), clutches = list('clutch');
  for (let i = 0; i + 6 < (l?.length || 0); i += 7) {
    const kind = l[i + 6], w = kind > 8 ? clutches.find((/** @type {any} */ v) => v.out === l[i + 3]) : (kind === 6 || kind === 7 ? airs : kind === 4 || kind === 5 || (kind === 8 && l[i + 5] === F.TONGUES) ? hammers : box)[l[i + 3]];
    if (kind >= 2 && w) out.push({ at: l[i], meant: l[i + 1], how: l[i + 2], part: w.id, pin: l[i + 4], lane: l[i + 5], kind });
  }
  return out;
});
A.builderHappens = happens;
const LONGEST = 16;
const NEAR = /** @type {Record<string, string>} */ ({ skin: 'KICK', snare: 'SNARE', tom: 'CONGA', hat: 'HAT CLOSED', openhat: 'HAT OPEN', crash: 'GONG', ride: 'GONG',
  cowbell: 'AGOGO', block: 'CLAVES', bell: 'AGOGO', tambourine: 'TAMBOURINE' });
const printKit = (/** @type {string[]} */ struck) => A.INIT.kit().map((/** @type {any} */ pad, /** @type {number} */ k) => {
  const what = struck[k];
  return !what ? pad : M.patch({ name: msg('builder-sound-' + what), note: 36 + k, filter: 0, ...(/hat/.test(what) ? { choke: 1 } : {}),
    ops: [M.op({ type: 'SAMPLE', sample: NEAR[what], keytrack: 0, rrMode: 1, env: M.env(0, 3000, 100, 150) })] });
});
const refuse = (/** @type {string} */ why) => { Host.say(why); return false; };
const printNo = (/** @type {any} */ c, /** @type {any} */ a) => {
  if (a.t != null && !Store.raw('builder', a.t)) return msg('builder-why-track'); const s = st(a.t);
  if (!s.parts.some((/** @type {any} */ p) => (p.notes || []).length)) return msg('builder-why-bare'); if (!M.call) return msg('builder-why-no-engine');
  const more = new Set(s.parts.filter((/** @type {any} */ p) => p.notes && p.notes.length).map((/** @type {any} */ p) => p.kind)).size;
  return c.s.tracks.length + more > A.maxTracks() ? msg('builder-why-tracks') : '';
};

/** open a Room slot (clockwork or builder track), a builder track, or a named preset/saved machine into Machine Builder */
const openState = (/** @type {any} */ song, /** @type {any} */ a) => {
  const cur = st(), saved = cur.saved ? Store.clone(cur.saved) : undefined;
  if (a.t != null) {
    const tr = song.tracks[a.t];
    if (tr?.host?.id === 'builder') {
      const s = F.from(F.read(Store.clone(tr.host.state)), tr);
      s.name = tr.name;
      if (tr.stands >= 0) s.roomSlot = tr.stands;
      if (saved) s.saved = saved;
      return s;
    }
    return null;
  }
  if (a.slot != null) {
    const T = W.S88Tabletop, rt = song.tracks.findIndex((/** @type {any} */ tr) => tr.host?.id === T?.ID);
    if (rt < 0 || !T) return null;
    const tbl = T.state(song.tracks[rt].host.state, T.loop(song));
    const thing = T.at(tbl, a.slot);
    if (!thing) return null;
    // Check if a builder track already stands at this slot
    const bt = song.tracks.find((/** @type {any} */ tr) => tr.host?.id === 'builder' && tr.stands === a.slot);
    if (bt) {
      const s = F.from(F.read(Store.clone(bt.host.state)), bt);
      s.name = bt.name; s.roomSlot = a.slot;
      if (saved) s.saved = saved;
      return s;
    }
    const built = F.fromRoom(thing, song);
    if (built) { if (saved) built.saved = saved; return built; }
    return null;
  }
  if (a.id != null) {
    if ((saved && Object.hasOwn(saved, a.id)) || F.START.some((/** @type {any} */ p) => p.id === a.id)) return F.start(a.id, saved);
  }
  return null;
};

/** place or update the current Machine Builder state in the Room (creating/updating a builder track and seating it in the Room) */
const toRoomOps = (/** @type {any} */ song, /** @type {any} */ a) => {
  const T = W.S88Tabletop;
  if (!T || !T.stands) return { error: msg('builder-why-no-engine'), ops: [] };
  const s = Store.raw('builder') ? st() : st(a.t);
  const cleanState = Store.clone(s);
  delete cleanState.saved;
  const targetSlot = a.slot ?? s.roomSlot;
  // Case 1: updating an existing builder track
  let existingT = a.t != null && song.tracks[a.t]?.host?.id === 'builder' ? a.t : -1;
  if (existingT < 0 && targetSlot != null) {
    existingT = song.tracks.findIndex((/** @type {any} */ tr) => tr.host?.id === 'builder' && tr.stands === targetSlot);
  }
  if (existingT >= 0) {
    const seat = song.tracks[existingT].stands;
    if (seat >= 0) cleanState.roomSlot = seat;
    const mounted = F.mounts(cleanState, song.tracks[existingT], existingT);
    const ops = [O.set(['tracks', existingT, 'host', 'state'], mounted.state), ...mounted.ops];
    if (s.name) ops.push(O.set(['tracks', existingT, 'name'], s.name.slice(0, 24)));
    ops.push(...T.stands.connect(song,existingT));
    // Ensure it stands in the Room
    const after = O.applyAll(song, ops);
    if (!(after.tracks[existingT].stands >= 0)) {
      const rt0 = after.tracks.findIndex((/** @type {any} */ tr) => tr.host?.id === T.ID);
      if (rt0 < 0 && after.tracks.length >= A.maxTracks()) return { error: msg('builder-why-tracks'), ops: [] };
      const tbl0 = rt0 >= 0 ? T.state(after.tracks[rt0].host.state, T.loop(after)) : T.stands.empty();
      const base = tbl0.room ? tbl0 : { ...tbl0, room: T.stands.ROOM };
      const added = T.acts.add(base, { kind: 'speaker', x: a.x ?? 0, y: a.y ?? 60, turn: a.turn, set: { LEVEL: Math.round(Math.max(5, Math.min(100, (after.tracks[existingT].level ?? 80) / 2))) } }, T.loop(after));
      if (typeof added === 'string') return { error: added, ops: [] };
      const slot = added.things.at(-1).slot;
      const cleanNext = T.state({ ...added, strings: added.strings.filter((/** @type {any} */ q) => q[0] !== slot && q[2] !== slot) });
      if (rt0 >= 0) ops.push(O.set(['tracks', rt0, 'host', 'state'], cleanNext));
      else ops.push(...E.addTrack(after, { name: msg('stand-room').slice(0, 24), mode: 0, patterns: [E.newPattern('A', 16)], host: { id: T.ID, v: cleanNext.v, name: msg('stand-room').slice(0, 24), notes: 'KEYS', state: cleanNext } }));
      ops.push(O.set(['tracks', existingT, 'stands'], slot));
      ops.push(O.set(['tracks', existingT, 'host', 'state', 'roomSlot'], slot));
      if (Store.raw('builder')) ops.push(O.set(['labs', 'builder', 'roomSlot'], slot));
      return { ops, track: existingT, slot };
    }
    return { ops, track: existingT };
  }
  // A physical clockwork is a source for a new design. Keep it and all its links.
  const rt = song.tracks.findIndex((/** @type {any} */ tr) => tr.host?.id === T.ID);
  const tbl = rt >= 0 ? T.state(song.tracks[rt].host.state, T.loop(song)) : null;
  const oldThing = tbl && targetSlot != null ? T.at(tbl, targetSlot) : null;
  const needTracks = 1 + (rt < 0 ? 1 : 0);
  if (song.tracks.length + needTracks > A.maxTracks()) return { error: msg('builder-why-tracks'), ops: [] };
  const kept = F.keep(s, song, O, E);
  if (kept.error) return { error: kept.error, ops: [] };
  const ops = [...kept.ops];
  const newT = kept.track;
  const after = O.applyAll(song, ops);
  const seatPos = oldThing ? { x: oldThing.x + 65, y: oldThing.y, turn: oldThing.turn } : a;
  // Standard fresh placement into Room (creates Room if absent, seats builder track at a speaker cabinet)
  const roomState = tbl || T.stands.empty();
  const added = T.acts.add(roomState.room ? roomState : { ...roomState, room: T.stands.ROOM }, { kind: 'speaker', x: seatPos.x ?? 0, y: seatPos.y ?? 60, turn: seatPos.turn, set: { LEVEL: Math.round(Math.max(5, Math.min(100, (after.tracks[newT].level ?? 80) / 2))) } }, T.loop(after));
  if (typeof added === 'string') return { error: added, ops: [] };
  const slot = added.things.at(-1).slot;
  const cleanNext = T.state({ ...added, strings: added.strings.filter((/** @type {any} */ q) => q[0] !== slot && q[2] !== slot) });
  if (rt >= 0) ops.push(O.set(['tracks', rt, 'host', 'state'], cleanNext));
  else ops.push(...E.addTrack(after, { name: msg('stand-room').slice(0, 24), mode: 0, patterns: [E.newPattern('A', 16)], host: { id: T.ID, v: cleanNext.v, name: msg('stand-room').slice(0, 24), notes: 'KEYS', state: cleanNext } }));
  ops.push(...T.stands.connect(after,newT));
  ops.push(O.set(['tracks', newT, 'stands'], slot));
  ops.push(O.set(['tracks', newT, 'host', 'state', 'roomSlot'], slot));
  if (Store.raw('builder')) ops.push(O.set(['labs', 'builder', 'roomSlot'], slot));
  return { ops, track: newT, slot };
};

A.labCommands('builder', { track: true, what: msg('builder-the') }, [
  { id: 'builder.use', act: 'use', args: { value: 'str?' }, ...words('use'), noIcon: 'a list', choices: (/** @type {any} */ s) => [
    ...F.START.map((/** @type {any} */ p) => ({ label: p.name, value: p.id, group: p.group })),
    ...Object.entries((s && s.saved) || {}).map(([id, v]) => ({ label: v.name || id, value: id, group: 'saved' })),
  ], get: () => st().preset, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: F.START[n(r, F.START.length)].id }) },
  { id: 'builder.save', act: 'save', args: { name: 'str', id: 'str?' }, ...words('save'), icon: 'down', gen: () => ({ name: 'Custom machine' }) },
  { id: 'builder.open', args: { slot: 'int?', t: 'int?', id: 'str?' }, ...words('open'), icon: 'open', writes: ['labs'],
    when: (/** @type {any} */ c, /** @type {any} */ a) => !!openState(c.s, a), whyNot: () => msg('builder-why-no-start', { name: '' }), gen: () => ({ id: 'pegwheel' }),
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const next = openState(c.s, a);
      return next ? Store.opsTo('builder', next, undefined, 'put') : [];
    } },
  { id: 'builder.toRoom', args: { slot: 'int?', t: 'int?', x: 'num?', y: 'num?', turn: 'num?' }, ...words('to-room'), icon: 'plus',
    writes: ['tracks', 'scenes', 'labs', 'sections', 'automation', 'zones', 'film', 'stage', 'micro', 'tables', 'midiKnobs', 'progs'],
    when: (/** @type {any} */ c, /** @type {any} */ a) => !toRoomOps(c.s, a).error, whyNot: (/** @type {any} */ c, /** @type {any} */ a) => toRoomOps(c.s, a).error || '',
    gen: () => ({}),
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const r = toRoomOps(c.s, a);
      if (r.error) { Host.say(r.error); return []; }
      return r.ops;
    } },
  { id: 'builder.add', act: 'add', args: { kind: 'str', teeth: 'int?', what: 'str?', ...place, mesh: 'bool?' }, ...words('add'), icon: 'plus', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const kind = pick(r, F.KINDS), p = F.part(kind, st().next, { teeth: 8 + n(r, 24) }), at = spot(r, p); return at && { kind, teeth: p.teeth, ...at, mesh: true }; } },
  { id: 'builder.place', act: 'place', args: { part: 'int', ...place, mesh: 'bool?' }, ...words('place'), noIcon: 'a move', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const p = pick(r, st().parts), at = p && spot(r, p); return at && { part: p.id, ...at, mesh: true }; } },
  { id: 'builder.take', act: 'take', args: { part: 'int' }, ...words('take'), icon: 'trash', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const p = pick(r, st().parts); return p ? { part: p.id } : null; } },
  { id: 'builder.chain', act: 'chain', args: { part: 'int', from: 'int?' }, ...words('chain'), icon: 'link', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'adder', w => ({ part: w.id, from: 1 })) },
  { id: 'builder.sound', act: 'sound', args: { part: 'int', value: 'str?' }, ...words('sound'), noIcon: 'a list', choices: () => Object.keys(F.SOUNDS).map(k => ({ label: msg('builder-sound-' + k), value: k })),
    get: (/** @type {any} */ _c, /** @type {any} */ a) => (F.find(st(a && a.t), a && a.part) || {}).what || '', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, 'hammer', w => ({ part: w.id, value: pick(r, Object.keys(F.SOUNDS)) })) },
  { id: 'builder.plays', act: 'plays', args: { part: 'int', track: 'int?', note: 'int?' }, ...words('plays'), noIcon: 'a list', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const p = pick(r, st().parts.filter(F.writes)); return p ? { part: p.id, track: n(r, M.song.tracks.length) } : null; } },
  { id: 'builder.notes', act: 'notes', args: { part: 'int', value: 'list', len: 'int?' }, ...words('notes'), noIcon: 'a list of notes', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, pick(r, ['box', 'hammer', 'bellows']), w => ({ part: w.id, len: 16, value: some8(r, w.kind === 'box') })) },
  { id: 'builder.step', act: 'step', args: { part: 'int', step: 'int', v: 'int?', l: 'num?' }, ...words('step'), noIcon: 'a step', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => some(r, pick(r, ['hammer', 'bellows']), w => ({ part: w.id, step: n(r, w.len), v: n(r, 128) })) },
  { id: 'builder.bare', act: 'bare', args: { part: 'int?' }, ...words('bare'), icon: 'trash' },
  { id: 'builder.back', act: 'back', args: {}, ...words('back'), icon: 'undo' },
  { id: 'builder.transform', args: { program: 'obj?', preset: 'str?', t: 'int?' }, icon: 'tx:program', label: () => msg('tx-title'), tip: () => 'Assign a transformation program to this machine',
    writes: ['labs', 'tracks.*.host'], gen: () => ({ preset: 'canon' }),
    run: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => {
      const s = Store.clone(st(a.t));
      const prog = a.program || a.preset ? A.transforms.resolve(M.song, a) : null;
      if ((a.program || a.preset) && (!prog || !A.transforms.valid(M.song, prog))) return false;
      if (prog) s.transform = prog; else delete s.transform;
      return a.t != null && M.song.tracks[a.t]?.host?.id === 'builder'
        ? [O.set(['tracks', a.t, 'host', 'state'], s)]
        : M.song.labs
          ? [O.set(['labs', 'builder'], s)]
          : [O.set(['labs'], { builder: s })];
    } },
  { id: 'builder.play', args: {}, ...words('play'), noIcon: 'a word', when: () => P.able(), whyNot: () => msg('builder-why-browser'), on: () => !!P.run, writes: [], gen: () => ({}), run: () => P.start() },
  { id: 'builder.stop', args: {}, ...words('stop'), noIcon: 'a word', when: () => !!(P.run || P.busy), whyNot: () => msg('builder-why-still'), writes: [], gen: () => ({}), run: () => { P.stop(); return null; } },
  { id: 'builder.touch', args: { wheel: 'int', turn: 'num?', far: 'num?', t: 'int?', unit: 'str?' }, label: 'A FINGER ON A WHEEL', noIcon: 'a drag on the drawing', words: ['turn', 'scratch', 'hold', 'push'], writes: [],
    tip: 'Hold a wheel of the machine and draw it round by hand: how far it has been drawn, in radians. Wheel -1 lets it go. The song stays as it is',
    when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !touchNo(c, a), whyNot: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => touchNo(c, a), gen: () => ({ wheel: 0, turn: 0.5, far: 8 }),
    examples: [{ say: 'hold the first wheel and draw it half a radian on', args: { wheel: 0, turn: 0.5, far: 20 } }, { say: 'let it go', args: { wheel: -1 } }],
    run: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => {
      const wheel = a.wheel, turn = a.turn ?? 0, far = a.far ?? 8;
      if (a.t == null) P.touch(wheel, turn, far); else if (a.unit) M.call('fourthTouch', a.t, W.S88RackNet.slotName(a.unit), wheel, turn, far); else M.call('fourthTouch', W.S88Hosts.partOf(a.t, 0), 0, wheel, turn, far);
      return W.S88C.SAME; // (the song stays as it is)
    } },
  { id: 'builder.keep', args: {}, ...words('keep'), icon: 'down', writes: ['tracks', 'scenes'], when: () => !F.keep(st(), M.song, O, E).error, whyNot: () => msg('builder-why-tracks'), gen: () => ({}), run: () => F.keep(st(), M.song, O, E).ops },
  { id: 'builder.print', outside: 'it takes what was heard out of the sound engine', args: { t: 'int?' }, ...words('print'), icon: 'down', writes: ['tracks', 'scenes'], gen: () => ({}), when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !printNo(c, a), whyNot: printNo,
    run: (/** @type {any} */ _c, /** @type {any} */ a) => {
      const song = M.song, s = st(a.t), whole = F.bars(s), len = Math.min(LONGEST, Math.ceil(whole)) * 16, low = (F.boxOf(s) || { low: 48 }).low;
      const comb = s.comb;
      return happens(s, len - 0.5, 2 * len + 64).then((/** @type {any[]} */ heard) => {
        const all = heard.map((/** @type {any} */ e) => ({ ...e, at: e.at - len, meant: e.meant - len }));
        if (M.song !== song) return refuse(msg('builder-why-changed'));
        /** @type {any[][]} */ const lists = [[], [], []];
        const struck = [...new Set(s.parts.filter((/** @type {any} */ p) => p.kind === 'hammer').map((/** @type {any} */ p) => p.what))];
        for (const e of all) {
          const near = Math.floor(Math.max(0, e.at) + 0.5), round = near >= len ? len : 0, q = near - round, k = e.kind === 2 ? 0 : e.kind === 4 ? 1 : e.kind === 6 ? 2 : -1, p = F.find(s, e.part);
          if (k < 0 || !p || e.meant < -0.05 || e.meant >= len - 0.05 || q >= len) continue;
          const over = all.find((/** @type {any} */ x) => x.kind === (k === 2 ? 7 : 8) && x.part === e.part && x.pin === e.pin && x.meant === e.meant && x.at >= e.at);
          const lasts = Math.max(0.01, Math.min(256, Math.round(((over ? over.at : len) - e.at) * 100) / 100)), stands = (e.meant < -0.02 ? e.meant + len : Math.max(0, e.at - e.meant > 0.25 ? e.at : e.meant)) + 1e-6;
          const o = Math.max(-50, Math.min(50, Math.round((e.at - round - q) * 100))), put = (/** @type {number} */ key, /** @type {number} */ l, /** @type {number} */ v) => lists[k].push(M.note({ s: q, o, n: key, l, v: Math.round(Math.max(1, Math.min(127, v))) }));
          if (k === 0) put(drawn(s, low + e.lane, stands), lasts, 127 * (e.how * (comb.held ? 1 : (1 + comb.stiff) / comb.stiff) + comb.gap) / 0.4);
          else if (k === 1) put(struck.indexOf(p.what), 1, 127 * Math.sqrt(e.how / 640));
          else for (const key of chord(p, stands)) put(key, lasts, 127 * (0.25 + 0.6 * e.how));
        }
        if (!lists.some(l => l.length)) return refuse(msg('builder-why-silent'));
        if (s.transform && W.S88Transforms) {
          const txCtx = A.transforms.ctxOf(song, 0);
          for (const i of [0, 1, 2]) {
            const list = lists[i];
            if (!list || !list.length) continue;
            const ctx = { ...txCtx, drums: i === 1 };
            const res = W.S88Transforms.run(s.transform, list, ctx);
            lists[i] = res.notes.map(A.transforms.schemaNote);
          }
        }
        /** @type {any[]} */ let ops = []; const patterns = (/** @type {any[]} */ notes) => {
          const size = s.transform ? A.transforms.lengthFor(notes, len, A.transforms.ctxOf(song, 0).barSteps) : len;
          return [{ ...E.newPattern('A', size), notes }];
        };
        const add = (/** @type {any} */ o) => { ops = ops.concat(E.addTrack(ops.length ? O.applyAll(song, ops) : song, o)); };
        if (lists[0].length) add({ name: msg('builder-track'), mode: 0, patterns: patterns(lists[0]) });
        if (lists[1].length) add({ name: msg('builder-track-drum'), mode: 3, kit: printKit(struck), patterns: patterns(lists[1]) });
        if (lists[2].length) add({ name: msg('builder-track-air'), mode: 0, patterns: patterns(lists[2]) });
        if (!window.S88Doc.dispatch(ops, { label: msg('builder-do-print') })) return false;
        A.selectTrack(M.song.tracks.length - 1);
        const count = lists.reduce((q, l) => q + l.length, 0); Host.say(msg(whole > LONGEST ? 'builder-printed-part' : 'builder-printed', { count, bars: len / 16, whole })); return { notes: count, bars: len / 16 };
      });
    } },
]);
})();
