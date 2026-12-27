// STELLATE 88 core: A BAND IN A ROOM (docs/ROOM.md). A track of the song stands at one thing on the Table and plays it: that thing is the
// track's instrument, kept as its host `stand` (ui/os/core/tabletop.js), so its own sound is still there when it leaves. The room itself
// is the Table's (`tabletop.room`). No drawing: who plays what is said at the thing (ui/table/players.js) and at the track's header.
(function () {
'use strict';
const { S88: M, S88C: C, S88App: A, S88Ops: O, S88Edits: E } = /** @type {any} */ (window), T = /** @type {any} */ (window).S88Tabletop;
const msg = /** @type {any} */ (window).S88L10n.t, ID = 'stand', icon = 'fx:SPACE';

/** what can be played by a track's notes, in the order it is offered */
const PLAYED = ['piano', 'clavinet', 'trombone', 'clarinet', 'cello', 'guitar', 'snare', 'marimba', 'vibraphone', 'harp', 'gong', 'chimes', 'tongues', 'springdrum', 'pipes'];
/** a track is put at the thing its name, its sound or its kit is most like */
const LIKE = /** @type {[RegExp, string][]} */ ([[/TROMB|TRUMP|HORN|TUBA|BRASS/, 'trombone'], [/CLARI|OBOE|SAX|FLUTE|REED|WOODW/, 'clarinet'], [/CLAV|HARPSI/, 'clavinet'], [/VIBR|VIBES/, 'vibraphone'], [/MARIM|XYLO|KALIM|MALLET/, 'marimba'],
  [/CELLO|VIOL|BASS|STRING|BOW/, 'cello'], [/GUIT|LUTE|BANJO|UKU/, 'guitar'], [/HARP/, 'harp'], [/GONG|TAM/, 'gong'], [/CHIME|BELL/, 'chimes'], [/SNARE|DRUM|KIT|BEAT/, 'snare']]);
const likeOf = (/** @type {any} */ tr) => { if (!tr) return 'piano'; if (tr.mode === 3) return 'snare'; for (const w of [tr.name, tr.patch?.name]) { const x = LIKE.find(q => q[0].test(String(w || '').toUpperCase())); if (x) return x[1]; } return 'piano'; };

const room = (/** @type {any} */ s) => s.tracks.findIndex((/** @type {any} */ x) => x.host?.id === T.ID);
const read = (/** @type {any} */ s) => { const t = room(s); return t < 0 ? null : T.state(s.tracks[t].host.state, T.loop(s)); };
const slotAt = (/** @type {any} */ s, /** @type {number} */ t) => (s.tracks[t]?.host?.id === ID ? s.tracks[t].host.state?.slot ?? -1 : -1);
/** the tracks that play what is at a slot @param {any} s @param {number} slot @returns {number[]} */
const at = (s, slot) => s.tracks.map((/** @type {any} */ _, /** @type {number} */ k) => k).filter((/** @type {number} */ k) => slotAt(s, k) === slot);
const stands = (/** @type {number} */ slot, /** @type {any} */ name, start = '') => ({ id: ID, v: 1, name: String(name).slice(0, 24), notes: 'KEYS', state: { slot, ...(start ? { start } : {}) } });
/** the tracks that stand where there is nothing any more play their own sound again. next: the Table as it will be, or null @param {any} s @param {any} next @returns {any[]} */
const left = (s, next) => s.tracks.flatMap((/** @type {any} */ _, /** @type {number} */ k) => { const q = slotAt(s, k); return q >= 0 && !(next && T.at(next, q)) ? [O.set(['tracks', k, 'host'], null)] : []; });

// ---- where a band stands: the piano behind, the rest before it, the pair of microphones in front of all
const ROOM = { w: 800, d: 600, h: 300, walls: 'WOOD', mix: 50 }, MICS = [[-34, 230, 150], [34, 230, 150]];
const SPOTS = /** @type {Record<string, number[]>} */ ({ piano: [40, -130], clavinet: [-200, -120], trombone: [-190, 40], clarinet: [-90, 110], cello: [-60, 40], guitar: [100, 120], snare: [200, 60], marimba: [220, -150], vibraphone: [230, 150] });
/** a table with nothing on it, and the room about it */
const empty = () => T.state({ from: 'KEYS', things: [], strings: [], mics: MICS, chosen: -1, room: ROOM });
/** kind stood in the room: { next, slot } or { why } @param {any} s @param {string} kind @param {any} a */
const stood = (s, kind, a) => {
  const spot = SPOTS[kind] || [0, 60], was = s || empty(), next = T.acts.add(was.room ? was : { ...was, room: ROOM }, { kind, x: a.x ?? spot[0], y: a.y ?? spot[1], turn: a.turn }, []);
  if (typeof next === 'string') return { why: next };
  const slot = next.things.at(-1).slot;
  // (untied: what a string leads to the song no microphone hears. And what the Table's own track plays, it still plays)
  return { slot, next: T.state({ ...next, strings: next.strings.filter((/** @type {any} */ q) => q[0] !== slot && q[2] !== slot), chosen: s && s.chosen >= 0 ? s.chosen : slot }) };
};
/** the Table's state set, on its track or on a new one that is the room's @param {any} s @param {any} next @returns {any[]} */
const kept = (s, next) => {
  const t = room(s); if (t >= 0) return [O.set(['tracks', t, 'host', 'state'], next)];
  return E.addTrack(s, { name: msg('stand-room').slice(0, 24), mode: 0, patterns: [E.newPattern('A', 16)], host: { id: T.ID, v: next.v, name: msg('stand-room').slice(0, 24), notes: 'KEYS', state: next } });
};
const full = (/** @type {any} */ s, /** @type {number} */ more) => s.tracks.length + more > A.maxTracks() ? msg('tabletop-why-tracks') : '';
/** why track t can play nothing in the room, '' if it can @param {any} s @param {number} t */
const cannot = (s, t) => {
  const x = s.tracks[t]; if (!x) return msg('tabletop-why-no-track');
  if (x.host?.id === T.ID) return msg('stand-why-room'); if (x.mode === 4) return msg('stand-why-audio'); if (x.freeze) return msg('print-frozen');
  return (x.playsInto ?? -1) >= 0 ? msg('stand-why-into') : '';
};
const NAMES = (/** @type {any} */ s, /** @type {any} */ v) => { const q = read(s); return q == null ? null : typeof v === 'string' ? T.slotFor(q, v) : v; };

/** what each does: { ops } or { why } */
const DOES = {
  /** track a.t's instrument into the room, its notes and effects as they are */
  put(/** @type {any} */ c, /** @type {any} */ a) {
    const s = c.s, t = a.t ?? c.t, no = cannot(s, t) || (room(s) < 0 ? full(s, 1) : ''); if (no) return { why: no };
    if (a.kind != null && !PLAYED.includes(a.kind)) return { why: msg('tabletop-why-no-thing') };
    const kind = a.kind || likeOf(s.tracks[t]), here = read(s), idle = a.x == null && here?.things.find((/** @type {any} */ x) => x.kind === kind && !at(s, x.slot).length);
    if (idle) return DOES.by(c, { slot: idle.slot, track: t }); // (one stands there that nobody plays)
    const q = stood(here, kind, a); if (q.why) return q;
    return { ops: [...kept(s, q.next), O.set(['tracks', t, 'host'], stands(q.slot, T.called(q.next, T.at(q.next, q.slot))))] };
  },
  /** another instrument, and a track to play it */
  add(/** @type {any} */ c, /** @type {any} */ a) {
    const s = c.s, no = full(s, room(s) < 0 ? 2 : 1); if (no) return { why: no };
    if (!PLAYED.includes(a.kind)) return { why: msg('tabletop-why-no-thing') };
    const q = stood(read(s), a.kind, a); if (q.why) return q;
    const name = T.called(q.next, T.at(q.next, q.slot)), ops = kept(s, q.next);
    return { ops: [...ops, ...E.addTrack(O.applyAll(s, ops), { name: name.slice(0, 24), mode: 0, patterns: [E.newPattern('A', 16)], host: stands(q.slot, name) })] };
  },
  /** who plays a thing: a track, in place of whoever did, or nobody */
  by(/** @type {any} */ c, /** @type {any} */ a) {
    if (a.fresh) { // (a track is made, and then it is as any other)
      const no = full(c.s, 1), q = read(c.s), x = q && T.at(q, NAMES(c.s, a.slot)); if (no) return { why: no };
      const made = E.addTrack(c.s, { name: String(x ? T.called(q, x) : '').slice(0, 24), mode: 0, patterns: [E.newPattern('A', 16)] }), s = O.applyAll(c.s, made), r = /** @type {any} */ (DOES.by({ ...c, s }, { slot: a.slot, track: c.s.tracks.length }));
      return r.why ? r : { ops: [...made, ...r.ops] };
    }
    const s = c.s, q = read(s), slot = NAMES(s, a.slot), x = q && T.at(q, slot); if (!q) return { why: msg('tabletop-why-no-table') };
    if (!x || !PLAYED.includes(x.kind)) return { why: msg('tabletop-why-not-there') };
    const none = a.track == null || a.track < 0, no = none ? '' : cannot(s, a.track); if (no) return { why: no };
    const ops = at(s, slot).filter(k => k !== a.track).map(k => O.set(['tracks', k, 'host'], null)); if (none) return { ops };
    if (slotAt(s, a.track) !== slot) ops.push(O.set(['tracks', a.track, 'host'], stands(slot, T.called(q, x))));
    // (a string would take it from the microphones; and there is a room as soon as somebody stands in it)
    const out = q.things.find((/** @type {any} */ o) => o.kind === 'out')?.slot, strings = q.strings.filter((/** @type {any} */ o) => !(o[0] === slot && o[2] === out));
    if (strings.length !== q.strings.length || !q.room) ops.unshift(O.set(['tracks', room(s), 'host', 'state'], T.state({ ...q, strings, room: q.room || ROOM }, T.loop(s))));
    return { ops };
  },
  /** track a.t plays its own sound again. What it stood at stays, and listens */
  leave(/** @type {any} */ c, /** @type {any} */ a) { const t = a.t ?? c.t; return slotAt(c.s, t) < 0 ? { why: msg('stand-why-not-in') } : { ops: [O.set(['tracks', t, 'host'], null)] }; },
};
const does = (/** @type {'put' | 'add' | 'by' | 'leave'} */ name, /** @type {any} */ args, /** @type {any} */ more) => ({
  id: 'stand.' + name, args, writes: ['tracks', 'scenes'], icon, label: () => msg('stand-' + name), tip: () => msg('stand-' + name + '-tip'),
  when: (/** @type {any} */ c, /** @type {any} */ a) => Object.keys(args).some(k => !args[k].endsWith('?') && a[k] == null) || !/** @type {any} */ (DOES[name](c, a)).why,
  whyNot: (/** @type {any} */ c, /** @type {any} */ a) => /** @type {any} */ (DOES[name](c, a)).why || '',
  run: (/** @type {any} */ c, /** @type {any} */ a) => { const ops = /** @type {any} */ (DOES[name](c, a)).ops; return ops && ops.length ? ops : null; }, ...more });
const kinds = () => PLAYED.map(k => ({ label: T.kind(k).title, value: k })), some = (/** @type {any} */ c) => { const q = read(c.s); return q?.things.find((/** @type {any} */ x) => PLAYED.includes(x.kind))?.slot; };
const SPOT = { x: 'num?', y: 'num?', turn: 'num?' }, WHO = { tip: 'The track, from 0. Without it, nobody' };
C.about({ 'stand.put.kind': { tip: 'What it stands at: trombone. Without it, what is most like its sound' }, 'stand.add.kind': { tip: 'What it is: trombone' }, 'stand.by.track': WHO, 'stand.by.fresh': { tip: 'True: a new track plays it' }, 'stand.by.slot': { tip: 'A thing by its name on the table: Trombone, or its number' } });
C.defs('stand', [
  does('put', { t: 'int?', kind: 'str?', ...SPOT }, { opts: kinds, gen: (/** @type {any} */ c) => { const t = c.s.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ k) => !cannot(c.s, k)); return t < 0 ? null : { t }; } }),
  does('add', { kind: 'str', ...SPOT }, { opts: kinds, gen: () => ({ kind: 'trombone' }), examples: [{ say: 'a trombone in the room', args: { kind: 'trombone' } }] }),
  does('by', { slot: 'int|str', track: 'int?', fresh: 'bool?' }, { needs: (/** @type {any} */ c) => (some(c) == null ? ['stand.add', { kind: 'trombone' }] : null), gen: (/** @type {any} */ c) => { const slot = some(c); return slot == null ? null : { slot }; } }),
  does('leave', { t: 'int?' }, { needs: (/** @type {any} */ c) => (c.s.tracks.some((/** @type {any} */ _, /** @type {number} */ k) => slotAt(c.s, k) >= 0) ? null : ['stand.add', { kind: 'trombone' }]), gen: (/** @type {any} */ c) => { const t = c.s.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ k) => slotAt(c.s, k) >= 0); return t < 0 ? null : { t }; } }),
]);

const steps = (/** @type {any} */ p) => p.steps || 16 * (p.brings?.bars || 4), noted = (/** @type {any} */ q) => q.notes.map((/** @type {number[]} */ n) => M.note({ s: Math.floor(n[0]), o: Math.round((n[0] % 1) * 100), n: n[1], l: n[2], v: n[3] }));
/** the tracks that a start brought and nobody has written on since: they go with it when another is begun @param {any} s @returns {number[]} */
const brought = s => s.tracks.map((/** @type {any} */ _, /** @type {number} */ k) => k).filter((/** @type {number} */ k) => {
  const h = s.tracks[k].host, p = h?.id === ID && h.state?.start && T.START.find((/** @type {any} */ x) => x.id === h.state.start), q = p && p.players?.find((/** @type {any} */ x) => x.slot === h.state.slot);
  return q && s.tracks[k].patterns.length === 1 && O.equal(s.tracks[k].patterns[0].notes, noted(q));
});
/** a start with players: their tracks, after the Table is on track t of s @param {any} s @param {any} p @param {boolean} [alone] nothing else is in the song @returns {any[]} */
const players = (s, p, alone = false) => {
  let now = s; const ops = /** @type {any[]} */ ([]);
  for (const q of p.players || []) {
    const x = p.things.find((/** @type {any} */ o) => o.slot === q.slot), title = T.kind(x.kind).title.slice(0, 24), long = steps(p);
    const lanes = (q.lanes || []).map((/** @type {any} */ l) => ({ play: 'LOOP', on: 1, shape: 'GLIDE', ...l }));
    // (a long one is in parts, a scene for each: a pattern holds sixteen bars at most)
    const parts = p.parts ? p.parts.map((/** @type {number} */ bars, /** @type {number} */ k) => { const from = 16 * p.parts.slice(0, k).reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0), to = from + 16 * bars; return { ...E.newPattern('ABCDEFGH'[k], 16 * bars), notes: noted({ notes: q.notes.filter((/** @type {number[]} */ n) => n[0] >= from && n[0] < to).map((/** @type {number[]} */ n) => [n[0] - from, ...n.slice(1)]) }) }; }) : null;
    const more = E.addTrack(now, { name: title, mode: 0, patterns: parts || [{ ...E.newPattern('A', long), lanes, notes: noted(q) }], host: stands(q.slot, title, p.id), ...(q.level != null ? { level: q.level } : {}), ...(q.pan != null ? { pan: q.pan } : {}) });
    now = O.applyAll(now, more); ops.push(...more);
  }
  if (p.parts && alone) { // (the song is this piece: a scene for each of its parts, one after another)
    const first = now.scenes[0], rest = p.parts.slice(1).map((/** @type {number} */ _, /** @type {number} */ k) => ({ ...first, id: first.id + '-' + (k + 2), name: 'ABCDEFGH'[k + 1], color: 't' + (k + 1), pats: first.pats.map((/** @type {number} */ v, /** @type {number} */ t) => (now.tracks[t].patterns.length === p.parts.length ? k + 1 : v)) }));
    const more = [...rest.map((/** @type {any} */ sc, /** @type {number} */ k) => O.insert(['scenes'], now.scenes.length + k, sc)), O.set(['sections'], p.parts.map((/** @type {number} */ bars, /** @type {number} */ k) => ({ ...now.sections[0], scene: k ? rest[k - 1].id : first.id, bars })))];
    ops.push(...more);
  }
  return ops;
};
T.stands = { left, players, brought, at, slotAt, cannot, PLAYED, ID };
/** who plays what is at a slot, and what a track stands at: { slot, name } or null */
A.standBy = (/** @type {number} */ slot) => at(M.song, slot);
A.standOf = (/** @type {number} */ t) => { const slot = slotAt(M.song, t), q = slot >= 0 && read(M.song), x = q && T.at(q, slot); return x ? { slot, name: T.called(q, x) } : null; };
A.standKinds = kinds; A.standLike = (/** @type {number} */ t) => likeOf(M.song.tracks[t]);
})();
