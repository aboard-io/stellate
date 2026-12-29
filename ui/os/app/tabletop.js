// STELLATE 88 core: THE TABLE's commands (docs/TABLE.md). What each does to the table is in ui/os/core/tabletop.js; here it
// is found on its track, done as one edit, and said why not. No drawing: the page is ui/table/page.js.
(function () {
'use strict';
const { S88: M, S88C: C, S88App: A, S88Ops: O, S88Edits: E, S88Host: Host } = /** @type {any} */ (window), T = /** @type {any} */ (window).S88Tabletop;
const msg = /** @type {any} */ (window).S88L10n.t, ID = T.ID, icon = 'fx:MODLAB';

/** the track the table is on: the one asked for, the open one, or the first that has it. -1: none @param {any} song @param {any} [t] */
const trackOf = (song, t) => {
  const has = (/** @type {any} */ k) => song.tracks[k]?.host?.id === ID;
  if (t != null) return has(t) ? t : -1;
  return song.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ k) => has(k));
};
/** the table as it is now, or null @param {any} [t] */
const now = t => { const k = trackOf(M.song, t); return k < 0 ? null : read(M.song, k); };
const NONE = () => msg('tabletop-why-no-table');
/** the song's loop of tape as it stands about the tape machine's box: where the box is in it ([x, y] of the Tape Table, the free
 *  place nearest its middle), and all of it as solids, from the box. Null: no tape
 *  @type {{ of: any, is: any }} */ const laid = { of: null, is: null };
const loopOf = (/** @type {any} */ tape) => {
  if (!tape || !(tape.things || []).length) return null;
  if (laid.of === tape) return laid.is;
  const P = /** @type {any} */ (window).S88TapePath, Solid = /** @type {any} */ (window).S88TableSolid, path = P.solve(tape), n = Math.min(400, Math.ceil(path.length / 7));
  const on = Array.from({ length: n }, (_, i) => P.point(path, i / n));
  const all = [...tape.things.filter((/** @type {any} */ x) => P.wraps(x)).map((/** @type {any} */ x) => ['cylinder', x.x, x.y, 0, P.radius(x) + 0.6, Math.max(8, (x.z || 0) + 4)]),
    ...on.map((a, i) => { const b = on[(i + 1) % n], z = Math.min(a.z, b.z); return ['box', (a.x + b.x) / 2, (a.y + b.y) / 2, Math.max(0, z - 2.7), Math.hypot(a.x - b.x, a.y - b.y) + 0.8, 1.6, 5.4 + Math.abs(a.z - b.z), Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, 0]; })];
  const box = Solid.near({ id: 'box', x: 0, y: 0, turn: 0, solids: T.kind('tape').solids }, [{ id: 'tape', x: 0, y: 0, turn: 0, solids: all }]);
  laid.of = tape; laid.is = { box, solids: all.map(q => [q[0], q[1] - box[0], q[2] - box[1], ...q.slice(3)]) }; return laid.is;
};
/** the tape's solids in a song, for the placing of everything. more: the machine is about to be put there, and brings a tape */
const loop = (/** @type {any} */ song, more = false) => loopOf(song.tapeTable || (more ? fresh() : null))?.solids || [];
T.loop = loop;
const read = (/** @type {any} */ song, /** @type {number} */ t) => T.state(song.tracks[t].host.state, loop(song));
/** a tape for a table that is to have the machine, in a song that has none @type {any} */ let made = null;
const fresh = () => (made && made.bpm === M.song.bpm ? made.tape : (made = { bpm: M.song.bpm, tape: A.tapeBuild(A.tapeTables[0]) }).tape);
const strung = (/** @type {any} */ c, /** @type {any} */ s) => (!c.s.tapeTable && s.things.some((/** @type {any} */ t) => t.kind === 'tape') ? [O.set(['tapeTable'], JSON.parse(JSON.stringify(fresh())))] : []);
/** act NAME on the table of track a.t: { t, next } or { why } */
const doing = (/** @type {any} */ c, /** @type {string} */ name, /** @type {any} */ a) => {
  const there = trackOf(c.s, a.t), first = there < 0 && a.t == null && ['add', 'bring'].includes(name), t = first ? c.t : there; if (t < 0 || !c.s.tracks[t]) return { why: NONE() };
  if (name === 'add' && a.singer != null && !M.SINGERS[a.singer]) return { why:msg('stand-why-voice') };
  const solo = name === 'add' && (T.kind(a.kind)?.shelf === 'singers' || T.stands.makesSound(a.kind));
  const cabinet = name === 'add' && ['machine', 'desk', 'looper'].includes(a.kind);
  if (c.s.tracks.length + Number(first) + Number(solo) > A.maxTracks()) return { why: msg('tabletop-why-tracks') };
  const s = first ? (solo || cabinet ? T.stands.empty() : bare()) : read(c.s, t), by = { ...a };
  let patch;
  if (a.lab != null && name === 'add') {
    if (a.kind !== 'machine' || a.insert != null) return { why:msg('desk-why-unknown') };
    patch = T.stands.patchLab(c.s,first ? c.s.tracks.length : t,a.lab);
    if (patch.why) return patch;
    by.insert = patch.insert;
  } else if (name === 'add' && a.kind === 'machine') {
    const lab = T.stands.unplaced(c.s, s).find((/** @type {any} */ q) => !a.insert || q.insert === a.insert);
    if (!lab) return { why: msg('desk-why-no-lab') };
    by.insert = lab.insert;
  }
  for (const k of ['slot', 'from', 'to']) if (typeof a[k] === 'string' && name !== 'from' && (name === 'tie' || k === 'slot')) { by[k] = T.slotFor(s, a[k]); if (by[k] == null) return { why: msg('tabletop-why-no-name', { name: a[k], names: s.things.map((/** @type {any} */ x) => T.called(s, x)).join(', ') }) }; }
  if (name === 'add' && T.kind(a.kind)?.shelf === 'singers' && c.s.tracks.length >= A.maxTracks())
    return { why: msg('tabletop-why-tracks') };
  const next = T.acts[name](s, by, loop(c.s, a.kind === 'tape' || (name === 'bring' && !!T.START.find((/** @type {any} */ p) => p.id === a.preset)?.things.some((/** @type {any} */ x) => x.kind === 'tape'))));
  if (typeof next === 'string') return { why:next };
  const socket = name === 'take' && T.at(s,by.slot)?.insert;
  const remove = socket && T.stands.labs(c.s).find((/** @type {any} */ l) =>
    l.insert === socket && l.args.g >= 0 && l.args.g === T.stands.roomBus(c.s));
  return { t,next,first,patch,remove,slot:by.slot,solo };
};
/** a table with nothing on it but the way in and the way out: what the first thing is stood on */
const bare = () => { const s = T.state(T.START.find((/** @type {any} */ p) => p.id === 'first')); return s.things.filter((/** @type {any} */ x) => !T.plain(x.kind)).reduce((/** @type {any} */ q, /** @type {any} */ x) => T.acts.take(q, { slot: x.slot }), s); };
/** the track's sound goes through the table @param {number} t @param {any} state */
const hosted = (t, state) => O.set(['tracks', t, 'host'], { id: ID, v: state.v, name: msg('tabletop-title').slice(0, 24), notes: 'KEYS', state });
/** the thing whose hits are to be written down: the one asked for, or the first that has any @param {any} s @param {any} a */
const printed = (s, a) => s.things.find((/** @type {any} */ x) => T.kind(x.kind).prints && (a.slot == null || x.slot === T.slotFor(s, a.slot)));
const LONGEST = 16; // bars: as many as one pattern holds
/** a television that a command names, and why what it reads from the tape cannot be kept @param {any} c @param {any} a */
const tvOf = (c, a) => { const q = trackOf(c.s) < 0 ? null : read(c.s, trackOf(c.s)), t = q && a.slot != null ? T.at(q, typeof a.slot === 'string' ? T.slotFor(q, a.slot) : a.slot) : null; return t && t.kind === 'screen' ? t : null; };
const clipNo = (/** @type {any} */ c, /** @type {any} */ a) => { const t = tvOf(c, a); if (!t) return msg('screen-why-none'); if (!(T.meant(T.dial(T.kind('screen'), 'HEAD'), T.value(t, 'HEAD')) > 0)) return msg('screen-why-straight'); if (A.tapeNow()?.state !== 'PLAY') return msg('screen-why-no-tape'); if (!/** @type {any} */ (window).S88LabStore.screen('television')) return A.labFilm.SCREEN; const n = A.labFilm.count(); return (a.to || 1) > n ? A.labFilm.SCENE : ''; };
const printNo = (/** @type {any} */ c, /** @type {any} */ a) => {
  const t = trackOf(c.s, a.t); if (t < 0) return NONE();
  if (!printed(read(c.s, t), a)) return msg('tabletop-why-no-hits');
  if (!M.call) return msg('tabletop-why-no-engine');
  return c.s.tracks.length >= A.maxTracks() ? msg('tabletop-why-tracks') : '';
};
const NEEDS = () => ['room.use', {}];
const slotOf = (/** @type {any} */ c, /** @type {(t: any) => any} */ f) => { const t = trackOf(c.s), s = t < 0 ? null : read(c.s, t); return s?.things.find(f)?.slot; };
const dialed = (/** @type {any} */ t) => T.kind(t.kind).dials.length > 0;
/** a command that is one act on the table @param {string} name @param {any} args @param {(c: any, r: any) => any} gen @param {any} [more] */
const act = (name, args, gen, more = {}) => ({
  id: 'room.' + name, args: { ...args, t: 'int?' }, writes: ['tracks'], icon, needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
  label: () => msg('tabletop-' + name), tip: () => msg('tabletop-' + name + '-tip'),
  when: (/** @type {any} */ c, /** @type {any} */ a) => (trackOf(c.s, a.t) >= 0 || ['add', 'bring'].includes(name)) && (Object.keys(args).some(k => !String(args[k]).endsWith('?') && a[k] == null) || !doing(c, name, a).why),
  whyNot: (/** @type {any} */ c, /** @type {any} */ a) => doing(c, name, a).why || '',
  gen: (/** @type {any} */ c, /** @type {any} */ r) => { const a = gen(c, r); return a && Object.keys(args).every(k => String(args[k]).endsWith('?') || a[k] != null) ? a : null; }, // (nothing there to do it to: nothing)
  run: (/** @type {any} */ c, /** @type {any} */ a) => {
    const d = doing(c, name, a);
    if (!d.next) return null;
    // insert.remove follows the other sockets, removes this case and
    // remaps learned knobs, all using the addresses before the edit.
    if (d.remove) return C.get('insert.remove').run(c,d.remove.args);
    const beforeSlots = new Set((d.first || d.t < 0 ? [] : read(c.s, d.t)?.things || []).map((/** @type {TableThing} */ q) => q.slot));
    const addedMachines = (/** @type {TableState | null | undefined} */ tbl) =>
      new Set((tbl?.things || []).filter((/** @type {TableThing} */ q) => q.kind === 'machine' && !beforeSlots.has(q.slot)).map((/** @type {TableThing} */ q) => q.slot));
    if (d.patch) {
      const place = d.first ? T.stands.kept(c.s, d.next)
        : [O.set(['tracks', d.t, 'host', 'state'], d.next)];
      const combined = [...place, ...d.patch.ops];
      if (a.x == null && a.y == null) {
        const nextSong = O.applyAll(c.s, combined);
        const tidied = T.stands.arrangeLabs(nextSong, d.next, addedMachines(d.next));
        if (tidied !== d.next) {
          const place2 = d.first ? T.stands.kept(c.s, tidied)
            : [O.set(['tracks', d.t, 'host', 'state'], tidied)];
          return [...place2, ...d.patch.ops];
        }
      }
      return combined;
    }
    if (d.first && name === 'add' && ['machine', 'desk'].includes(a.kind)) {
      const tidied = a.kind === 'machine' && a.x == null && a.y == null ? T.stands.arrangeLabs(c.s, d.next, addedMachines(d.next)) : d.next;
      return T.stands.kept(c.s, tidied);
    }
    const ops = [];
    let nextTable = d.next;
    if (name === 'add' && a.kind === 'machine' && a.x == null && a.y == null) {
      nextTable = T.stands.arrangeLabs(c.s, nextTable, addedMachines(nextTable));
    }
    // Sounding Room things added via room.add get a track in Arrange with an editable pattern.
    const addedSound = name === 'add' && T.stands.makesSound(a.kind) && T.kind(a.kind)?.shelf !== 'singers';
    const newThing = addedSound ? nextTable.things.at(-1) : null;
    if (addedSound && newThing && T.stands.PLAYED.includes(a.kind)) {
      const out = nextTable.things.find((/** @type {any} */ o) => o.kind === 'out')?.slot;
      const strings = nextTable.strings.filter((/** @type {any} */ q) => !(q[0] === newThing.slot && q[2] === out));
      nextTable = T.stands.answers(T.state({ ...nextTable, strings, room: nextTable.room || T.stands.ROOM }, loop(c.s)), newThing.slot);
    }
    if (d.first) {
      ops.push(...strung(c, nextTable), ...T.stands.kept(c.s, nextTable));
    } else if (!O.equal(nextTable, c.s.tracks[d.t].host.state)) {
      ops.push(...strung(c, nextTable), O.set(['tracks', d.t, 'host', 'state'], nextTable));
    }
    if (name === 'take') {
      T.seq?.take(c.s, nextTable, ops);
      const desk = c.s.optics?.raster;
      for (const port of ['in', 'key']) {
        const m = /^(camera|synth|scope):(\d+)$/.exec(desk?.[port]);
        if (m && !T.at(nextTable, +m[2])) ops.push(O.set(['optics', 'raster', port], ''));
      }
      const gone = T.stands.at(c.s, d.slot).filter((/** @type {number} */ k) => k !== d.t);
      const removedThing = T.at(read(c.s, d.t), d.slot);
      const removeBound = gone.length === 1 && removedThing && (T.stands.makesSound(removedThing.kind) || removedThing.kind === T.stands.SYNTH) && c.s.tracks.length > gone.length;
      if (removeBound) {
        let cur = O.applyAll(c.s, ops);
        for (const k of [...gone].sort((x, y) => y - x)) {
          const rm = E.removeTrack(cur, k);
          ops.push(...rm);
          cur = O.applyAll(cur, rm);
        }
      } else {
        ops.unshift(...T.stands.left(c.s, nextTable));
      }
    }
    if (name === 'add' && T.kind(a.kind).shelf === 'singers')
      ops.push(...T.stands.sing(O.applyAll(c.s, ops), T.at(nextTable, nextTable.chosen), a.singer));
    else if (addedSound && newThing) {
      const cur = O.applyAll(c.s, ops);
      if (cur.tracks.length < A.maxTracks()) {
        const title = T.called(nextTable, newThing).slice(0, 24);
        const bind = a.kind === T.stands.SPEAKER
          ? { stands: newThing.slot }
          : { host: T.stands.stands(newThing.slot, title) };
        const more = E.addTrack(cur, { name: title, mode: 0, patterns: [E.newPattern('A', 16)], ...bind });
        ops.push(...more, ...T.stands.connect(O.applyAll(cur, more), cur.tracks.length));
      }
    }
    if (name === 'preset')
      ops.push(...T.stands.changeVoice(c.s, T.at(nextTable, T.slotFor(nextTable, a.slot)), a.name));
    return ops;
  }, ...more });
/** hits as the engine gives them, as notes @param {any} hits @param {number} len @param {(n: number) => number} as */
const notesOf = (hits, len, as = n => n) => { // (a hit in the last half step is the next round's first)
  const list = []; for (let i = 0; i + 2 < (hits?.length || 0); i += 3) { const at = hits[i], q = Math.floor(at + 0.5); if (q < len) list.push(M.note({ s: q, o: Math.round((at - q) * 100), n: as(hits[i + 1]), l: 1, v: Math.round(20 + 107 * hits[i + 2]) })); } return list;
};
const pegged = (/** @type {any} */ t) => !!T.kind(t.kind).pins, hammers = (/** @type {any} */ t) => pegged(t) && !!T.dial(T.kind(t.kind), 'STRIKES'), wheelOf = (/** @type {any} */ c, /** @type {any} */ t = undefined, like = pegged) => { const k = trackOf(c.s, t), s = k < 0 ? null : read(c.s, k); return s?.things.find(like); };
const wheels = { needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 || !wheelOf(c) ? ['room.use', { preset: 'drums' }] : null) };
const made_ = (/** @type {any} */ t) => !!T.kind(t.kind).made;
const strung_ = (/** @type {any} */ t) => !!T.kind(t.kind).lays, laid_ = (/** @type {any} */ t) => strung_(t) && t.lies.length > 0,
  played_ = (/** @type {any} */ t) => !!T.kind(t.kind).strings, // (a finger rests on a string and plucks it: a piano's, a clavinet's)
  LAYS = () => [...new Map(T.THINGS.flatMap((/** @type {any} */ k) => (k.lays || []).map((/** @type {string} */ w) => [w, k.takes?.find((/** @type {any} */ q) => q.what === w)?.name || msg('tabletop-lays-' + w)]))).entries()],
  /** something that may be laid on, or done to, what is there */
  some_ = (/** @type {any} */ c, /** @type {any} */ r) => { const t = wheelOf(c, undefined, strung_); if (!t) return null; const k = T.kind(t.kind), what = k.lays[Math.floor(r() * k.lays.length)], q = k.takes?.find((/** @type {any} */ x) => x.what === what); return { slot: t.slot, what, key: q ? Math.round(q.lo + (q.hi - q.lo) * r()) : 40 + Math.floor(r() * 40), along: 20 + Math.floor(r() * 60) }; };
const pianos = { needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 || !wheelOf(c, undefined, laid_) ? ['room.use', { preset: 'piano-prepared' }] : null) };
/** a hand on the strings: the engine feels it, and the song does not change @param {string} name @param {any} args @param {(a: any) => number[]} says */
const hand = (name, args, says) => ({ id: 'room.' + name, args: { ...args, t: 'int?' }, icon, ...pianos, label: () => msg('tabletop-' + name), tip: () => msg('tabletop-' + name + '-tip'),
  when: (/** @type {any} */ c, /** @type {any} */ a) => trackOf(c.s, a.t) >= 0 && (a.slot == null || !!wheelOf(c, a.t, t => t.slot === a.slot && played_(t))), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => (trackOf(c.s, a.t) < 0 ? NONE() : msg('tabletop-why-no-strings')),
  gen: (/** @type {any} */ c, /** @type {any} */ r) => { const slot = slotOf(c, played_); return slot == null ? null : { slot, key: 40 + Math.floor(r() * 40), along: 20 + Math.floor(r() * 60) }; },
  run: (/** @type {any} */ c, /** @type {any} */ a) => { const i = /** @type {any} */ (M).hosts?.partOf?.(trackOf(c.s, a.t), 0) ?? -1; if (i < 0 || !M.call) return null; M.start?.(); return Promise.resolve(M.call('tabletopHand', i, 0, a.slot, name.toUpperCase(), ...says(a))).then(() => null); } });
/** the program's genres that have a drummer */
const plays_ = (/** @type {any} */ t) => !!T.kind(t.kind).roll, rolled_ = (/** @type {any} */ t) => plays_(t) && !!t.roll;
const players = { needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 || !wheelOf(c, undefined, rolled_) ? ['room.use', { preset: 'ruin' }] : null) };
const repairs = { needs: (/** @type {any} */ c) => !wornOut(c, {}) ? ['room.use', { preset: 'recital' }] : null };
const wornOut = (/** @type {any} */ c, /** @type {any} */ a) => wheelOf(c, a.t, (/** @type {any} */ x) => T.hurts(T.kind(x.kind)) && (a.slot == null || x.slot === a.slot));
/** a roll cut for a piano: of a track's notes, all through the song, or of notes as they are given ([at, note, long, how hard, ...] in
 *  sixteenths). { t, next } or { why } */
const cutting = (/** @type {any} */ c, /** @type {any} */ a) => {
  const t = trackOf(c.s, a.t); if (t < 0) return { why: NONE() }; const s = read(c.s, t), x = wheelOf(c, a.t, (/** @type {any} */ q) => plays_(q) && (a.slot == null || q.slot === T.slotFor(s, a.slot))); if (!x) return { why: msg('tabletop-why-no-roll') };
  let roll = /** @type {any} */ (null);
  if (a.track != null) {
    const of = c.s.tracks[a.track]; if (!of || a.track === t) return { why: msg('tabletop-why-no-track') };
    // (a track that is muted has its roll too: it is muted so that only the piano plays it)
    const sc = /** @type {any} */ (window).S88Score.fromSong({ ...c.s, tracks: c.s.tracks.map((/** @type {any} */ q, /** @type {number} */ k) => (k === a.track ? { ...q, mute: 0 } : q)) });
    roll = T.punched(sc.parts.filter((/** @type {any} */ p) => p.t === a.track), { name: of.name || '', pedal: a.pedal ?? true });
  } else roll = { name: a.name || '', notes: a.notes || [], length: a.length };
  const next = T.acts.roll(s, { slot: x.slot, roll: { ...roll, again: a.again ? 1 : 0, ...(a.length ? { length: a.length } : {}) } }, loop(c.s)); return typeof next === 'string' ? { why: next } : { t, next };
};
A.tabletopCut = cutting;
const beats = () => { const all = M.band?.genres() || []; if (kept.of !== all) Object.assign(kept, { of: all, list: all.filter((/** @type {any} */ g) => Object.values(M.band.drumsOf(g.name)).some(l => /[^.]/.test(String(l)))) }); return kept.list; };
const kept = /** @type {{ of: any, list: any[] }} */ ({ of: null, list: [] });
A.tabletopBeats = beats;
/** act.beat on the table a.t of what LANES are, or why not @param {any} c @param {any} a @param {any} is */
const beat = (c, a, is) => { const t = trackOf(c.s, a.t); if (t < 0) return { why: NONE() }; if (typeof is === 'string') return { why: is }; const next = T.acts.beat(read(c.s, t), is, loop(c.s)); return typeof next === 'string' ? { why: next } : { t, next }; };
/** a genre's bar: what is written big is struck hard, and what falls between the beats a little softer */
const beating = (/** @type {any} */ c, /** @type {any} */ a) => {
  const named = beats().find((/** @type {any} */ q) => q.name.toLowerCase() === String(a.name || '').toLowerCase()), g = named && M.band.stellateGenre(named.name); if (!g) return beat(c, a, msg('tabletop-why-no-beat'));
  const p = M.band.pulse(g.meter), every = p.starts || [0], high = (/** @type {string} */ ch, /** @type {number} */ i) => clamp_((ch === 'X' || ch === '#' ? 96 : /[go?,]/.test(ch) ? 30 : 74) - (every.includes(i) ? 0 : i % 2 ? 22 : 9));
  const lanes = Object.fromEntries(Object.entries(g.drums).map(([k, l]) => [k, [...String(l)].slice(0, p.steps).map((ch, i) => (/[.\s-]/.test(ch) ? null : [i, high(ch, i)])).filter(Boolean)]));
  return beat(c, a, { lanes, count: p.steps, over: p.transport, swing: g.feel?.div === 8 ? 50 : g.feel?.swing || 50 + (g.swing || 0) / 4 });
};
const clamp_ = (/** @type {number} */ v) => Math.max(1, Math.min(100, Math.round(v)));
/** the lane a drum track's pad is, by its name, or by its place in the kit */
const LANE = /** @type {[RegExp, string][]} */ ([[/KICK|SURDO|BASS|\bBD\b/, 'K'], [/SNARE|CAIXA|\bSD\b/, 'S'], [/CLAP|SNAP/, 'C'], [/OPEN|CRASH/, 'O'], [/HAT|SHAK|MARAC|GANZ/, 'H'], [/TOM|CONGA|BONGO|REPINI/, 'T'], [/RIM|STICK|CLAVE|BLOCK|TAMBORIM/, 'R'], [/BELL|RIDE|COW|AGOGO|TRIANG/, 'B']]);
const drummed = (/** @type {any} */ c, /** @type {number} */ k) => { const x = c.s.tracks[k]; return x && x.mode === 3 && x.host?.id !== ID && x.patterns?.some((/** @type {any} */ p) => p.notes?.length); };
const learning = (/** @type {any} */ c, /** @type {any} */ a) => {
  if (!drummed(c, a.track)) return beat(c, a, msg('tabletop-why-no-drums')); const x = c.s.tracks[a.track], pat = x.patterns.find((/** @type {any} */ p) => p.notes?.length), count = Math.max(3, Math.min(16, pat.len || 16)), from = Math.max(0, a.bar || 0) * count, lanes = /** @type {Record<string, any[]>} */ ({});
  for (const n of pat.notes) { const i = n.s - from; if (i < 0 || i >= count || n.mute) continue; const name = String(x.kit?.[n.n]?.name || '').toUpperCase(), k = LANE.find(q => q[0].test(name))?.[1] || 'KSCHOTRB'[n.n % 8]; (lanes[k] = lanes[k] || []).push([(i + (n.o || 0) / 100 + count) % count, clamp_((n.v ?? 100) / 1.27)]); }
  return beat(c, a, { lanes, count });
};
/** a start that brings more players than the song has tracks for */
const crowded = (/** @type {any} */ c, /** @type {any} */ a) => c.s.tracks.length - T.stands.brought(c.s).filter((/** @type {number} */ k) => k !== (a.t ?? c.t)).length + (T.START.find((/** @type {any} */ p) => p.id === a.preset)?.players?.length || 0) > A.maxTracks();
const chosen = (/** @type {any} */ c) => ({ slot: slotOf(c, dialed) });

/** what goes by a clock of its own, and not the song's: slots @param {any} song @returns {number[]} */
const astray = song => { const t = trackOf(song), s = t < 0 ? null : read(song, t); return !s ? [] : s.things.filter((/** @type {any} */ x) => (x.kind === 'tape' ? song.tapeTable?.lock === 'FREE' : T.kind(x.kind).gear?.drives && T.dial(T.kind(x.kind), 'CLOCK') && T.value(x, 'CLOCK') > 25)).map((/** @type {any} */ x) => x.slot); };
A.tabletopAstray = () => astray(M.song);

const THING = { tip: 'A thing by its name on the table: Tape machine, or its number' }, PRESET = { tip: 'A whole table by its id: drums' };
C.about({
  ...Object.fromEntries(['make', 'take', 'move', 'turn', 'set', 'preset', 'choose', 'read', 'shift', 'pin', 'unpin', 'slide'].map(k => [`room.${k}.slot`, THING])), 'room.use.preset': PRESET, 'room.bring.preset': PRESET,
  'room.add.lab': { tip: 'A new effect on the Room bus, for example DELAYLAB',
    opts: () => Object.keys(M.LABS) },
  'room.add.insert': { tip: 'Lab socket, for example t0.0.DELAYLAB' }, 'room.add.kind': { tip: 'What it is: fan' }, 'room.add.face': { tip: 'Which drawn synth, by its id: walnut' }, 'room.add.horn': { tip: 'Loudspeaker [x, y, turn] beside a synth case, in cm' }, 'room.add.x': { tip: 'Centimetres across, from the middle' }, 'room.add.y': { tip: 'Centimetres toward you, from the middle' }, 'room.move.x': { tip: 'Centimetres across, from the middle' }, 'room.move.y': { tip: 'Centimetres toward you, from the middle' },
  'room.make.part': { tip: 'The part: BELL, BAR, STRINGS, HAMMERS, STICKS' }, 'room.make.of': { tip: 'The material: maple' }, 'room.make.one': { tip: 'Which of them, from 0. None: all' },
  'room.set.key': { tip: 'The dial by its id: SPEED. READ says them' }, 'room.set.value': { tip: 'How far it is turned', min: 0, max: 100 },
  'room.tie.from': { tip: 'What is led: a thing by its name' }, 'room.tie.to': { tip: 'What it is led into: a thing by its name' }, 'room.tie.belt': { tip: 'True: a belt, that one turns the other by' }, 'room.tie.level': { tip: 'How much of it', min: 0, max: 100 }, 'room.tie.instead': { tip: 'What it takes the place of: the thing that is led there now, or the number of its string' },
  'room.size.w': { tip: 'How wide it is, in centimeters', min: 200, max: 4000 }, 'room.size.d': { tip: 'How deep it is, in centimeters', min: 200, max: 4000 }, 'room.size.h': { tip: 'How high it is, in centimeters', min: 200, max: 1500 }, 'room.size.walls': { tip: 'Choose from ' + T.WALLS.join(', ') }, 'room.size.mix': { tip: 'How much of the room microphones to hear with the song', min: 0, max: 100 }, 'room.size.off': { tip: 'True: no room, as a table of its own' },
  'room.untie.string': { tip: 'Its number, from 0. READ says them' }, 'room.pattern.name': { tip: 'A genre: FUNK' },
  'room.lock.slot': THING,
  'room.lock.on': { tip: 'True to lock in, false to unlock and step back' },
  'room.lock.pan': { tip: 'Centimetres left or right along a wide device, clamped to its edges' },
});
// Whole songs share the starts' addresses. Only the page has a library and a Room to enter.
const piece = (/** @type {string} */ id) => id && !T.START.some((/** @type {any} */ p) => p.id === id) && A.splPaths['room/' + id];
async function openPiece(/** @type {string} */ id) {
  if (A.shelves) {
    await A.shelves.ready();
    const shelves = A.shelves, e = shelves.get('room/' + id);
    if (!e) return false;
    const open = () => shelves.use(e, 0);
    if (!window.S88L.songChanged()) return open();
    Host.confirm({ title: e.name, text: msg('tabletop-replace', { song: M.song.name, piece: msg('tablething-start-' + id) }), ok: msg('app-open') }, open);
    return 'asked';
  }
  const src = await window.S88L.fetchText('spl/' + piece(id) + '.spl');
  return !!src && (await A.runHere(src, {}, msg('tablething-start-' + id))).ok;
}
// A song that nobody has touched: track for track, chord for chord, what one
// of the empty songs begins with, and still under the name that it was given.
const UNNAMED = /^(NEW SONG|UNTITLED|)$/i;
const plain = (/** @type {any} */ s) => {
  const q = S88Schema.migrate(O.clone(s));
  return JSON.stringify([q.tracks, q.progs, q.sections.map((/** @type {any} */ x) => x.bars), q.scenes.length]);
};
const untouched = (/** @type {any} */ s) => {
  if (!UNNAMED.test(s.name || '') || s.tracks.some((/** @type {any} */ t) => t.host || t.lyric)) return false;
  const now = plain(s), blank = /** @type {any} */ (window).S88DawBlank;
  return [blank, A.INIT.song, () => M.initSong(s.tracks.length)].some(make => make && plain(make()) === now);
};
// It takes the room's name, and the starters that the room has no use for go.
// (a title holds 24 letters: a longer one ends with a whole word)
const titled = (/** @type {string} */ id) => {
  const name = T.START.find((/** @type {any} */ x) => x.id === id).name;
  return name.length > 24 ? name.slice(0, 25).replace(/\s+\S*$/, '') : name;
};
const roomSong = (/** @type {any} */ c, /** @type {any} */ a, /** @type {string} */ name) => {
  let s = c.s, to = a.t ?? c.t; const ops = [O.set(['name'], name), O.set(['tracks', to, 'name'], 'ROOM')];
  for (let k = s.tracks.length - 1; k >= 0; --k) if (k !== to) {
    const l = E.removeTrack(s, k); s = O.applyAll(s, l); ops.push(...l); if (k < to) --to;
  }
  return { ops, s: O.applyAll(c.s, ops), t: to };
};
C.defs('tabletop', [
  { id: 'room.use', args: { t: 'int?', preset: 'str?', notes: 'bool?' }, writes: ['name', 'tracks', 'scenes', 'tapeTable', 'bpm', 'key', 'scale', 'sections', 'mix'], icon,
    label: () => msg('tabletop-use'), tip: () => msg('tabletop-use-tip'),
    opts: () => T.START.map((/** @type {any} */ p) => ({ label: p.name, value: p.id })).concat(A.splFiles.room.map((/** @type {string} */ id) => ({ label: '♪ ' + msg('tablething-start-' + id), value: id }))),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !!c.s.tracks[a.t ?? c.t] && (a.preset == null || T.START.some((/** @type {any} */ p) => p.id === a.preset)) && !crowded(c, a) || !!piece(a.preset),
    whyNot: (/** @type {any} */ c, /** @type {any} */ a) => msg(!c.s.tracks[a.t ?? c.t] ? 'tabletop-why-no-track' : crowded(c, a) ? 'tabletop-why-tracks' : 'tabletop-why-no-preset'),
    gen: () => ({ preset: 'first' }),
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      if (piece(a.preset)) return openPiece(a.preset);
      if (a.preset && untouched(c.s)) {
        const next = roomSong(c, a, titled(a.preset));
        return [...next.ops, ...C.get('room.use').run({ ...c, s: next.s, t: next.t }, { ...a, t: next.t })];
      }
      // (a room that takes another's place takes over the title too)
      if (a.preset && trackOf(c.s) >= 0 && T.START.some((/** @type {any} */ x) => x.id !== a.preset && titled(x.id) === c.s.name)) {
        const name = O.set(['name'], titled(a.preset));
        return [name, ...C.get('room.use').run({ ...c, s: O.applyAll(c.s, [name]) }, a)];
      }
      // (the players that the last start brought go, if nothing was written on them)
      const gone = T.stands.brought(c.s).filter((/** @type {number} */ k) => k !== (a.t ?? c.t)).reverse(); if (gone.length) {
        let s = c.s, to = a.t ?? c.t; const ops = []; for (const k of gone) { const l = E.removeTrack(s, k); s = O.applyAll(s, l); ops.push(...l); if (k < to) --to; }
        const scenes = T.stands.cleared(s); s = O.applyAll(s, scenes); ops.push(...scenes);
        return [...ops, ...C.get('room.use').run({ ...c, s, t: to }, { ...a, t: to })];
      }
      const t = a.t ?? c.t, p = T.START.find((/** @type {any} */ x) => x.id === (a.preset || 'first')), laid_out = p.tape ? C.get('room.tape.use').run(c, { value: p.tape }) : [], S = laid_out.length ? O.applyAll(c.s, laid_out) : c.s, state = T.state(p, loop(S, p.things.some((/** @type {any} */ x) => x.kind === 'tape')));
      if (a.notes) state.from = 'KEYS';
      // (some tables bring something to play. A track that has notes of its own keeps them)
      const bare = !c.s.tracks[t].patterns?.some((/** @type {any} */ q) => q.notes?.length), riff = p.riff && bare ? [O.set(['tracks', t, 'patterns'], [{ ...E.newPattern('A', p.riff.steps), notes: p.riff.notes.map((/** @type {number[]} */ q) => M.note({ s: q[0], n: q[1], l: q[2], v: q[3], o: q[4] || 0 })) }])] : [];
      // (and the time and the key it is made for, to a song in which nothing plays yet)
      const empty = p.brings && c.s.tracks.every((/** @type {any} */ x) => !x.patterns?.some((/** @type {any} */ q) => q.notes?.length)), brings = empty ? Object.entries(p.brings).map(([k, v]) => (k === 'patch' ? O.set(['tracks', t, 'patch'], M.patch(v)) : O.set(k === 'bars' ? ['sections', 0, 'bars'] : [k], v))) : []; // (bars: how long its first section is; patch: what the track plays into it)
      const crowd = p.players?.length || 0, ops = [...laid_out, ...strung({ ...c, s: S }, state), ...riff, ...brings, hosted(t, state)];
      // (one table in a song: it is moved here, not made twice)
      c.s.tracks.forEach((/** @type {any} */ x, /** @type {number} */ k) => { if (k !== t && x.host?.id === ID) ops.unshift(O.set(['tracks', k, 'host'], null)); });
      ops.unshift(...T.stands.left(c.s, null)); // (who stood at the old one plays its own sound again)
      return crowd ? [...ops, ...T.stands.players(O.applyAll(c.s, ops), p, !!empty)] : ops;
    } },
  { id: 'room.off', args: { t: 'int?' }, writes: ['tracks'], icon, needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    label: () => msg('tabletop-off-it'), tip: () => msg('tabletop-off-it-tip'), when: (/** @type {any} */ c, /** @type {any} */ a) => trackOf(c.s, a.t) >= 0, whyNot: NONE, gen: () => ({}),
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const t = trackOf(c.s,a.t);
      return [...T.stands.left(c.s,null),
        O.set(['tracks',t,'host'],null)];
    } },
  (() => {
    const base = act('add', { kind: 'str', singer:'int?', x: 'num?', y: 'num?', turn: 'num?', face: 'str?', horn: 'list?', insert: 'str?', lab: 'str?' }, () => ({ kind: 'fan', x: 30, y: 30 }), {
      writes: ['tracks', 'scenes', 'tapeTable', 'micro', 'tables', 'buses'],
      opts: () => T.THINGS.map((/** @type {any} */ k) => ({ label: k.title, value: k.id })),
    });
    return {
      ...base,
      when: (/** @type {any} */ c, /** @type {any} */ a) => (a.face != null ? !T.stands.faceWhy(c.s, a) : base.when(c, a)),
      whyNot: (/** @type {any} */ c, /** @type {any} */ a) => (a.face != null ? T.stands.faceWhy(c.s, a) : base.whyNot(c, a)),
      run: (/** @type {any} */ c, /** @type {any} */ a) => (a.face != null ? T.stands.addFace(c, a) : base.run(c, a)),
    };
  })(),
  act('take', { slot: 'int|str' }, chosen, { writes: ['tracks','scenes','buses','automation','zones','film','stage','micro','tables','midiKnobs','optics','chords','progs','sections'], examples: [{ say: 'no fan', args: { slot: 'Fan' } }] }),
  act('move', { slot: 'int|str', x: 'num', y: 'num' }, (c, r) => ({ ...chosen(c), x: r() * 80 - 40, y: r() * 80 - 40 })),
  act('place', { things: 'list?', mics: 'list?' }, () => null, { noGen: true }),
  act('turn', { slot: 'int|str', value: 'num' }, (c, r) => ({ ...chosen(c), value: Math.floor(r() * 360) })),
  act('set', { slot: 'int|str', key: 'str', value: 'num' }, (c, r) => { const slot = chosen(c).slot, s = now(), t = s && T.at(s, slot); return t ? { slot, key: T.kind(t.kind).main, value: Math.floor(r() * 100) } : null; }),
  act('preset', { slot: 'int|str', name: 'str' }, c => { const slot = chosen(c).slot, s = now(), t = s && T.at(s, slot); const first = t && T.kind(t.kind).presets?.[0]; return first ? { slot, name: first[0] } : null; }),
  act('tie', { from: 'int|str', to: 'int|str', fromEnd: 'int?', toEnd: 'int?', level: 'num?', belt: 'bool?', instead: 'int|str?' }, c => ({ from: slotOf(c, t => t.kind === 'in'), to: chosen(c).slot }), { examples: [{ say: 'the snare onto the tape', args: { from: 'Snare', to: 'Tape machine' } }, { say: 'another drum on it instead', args: { from: 'Big drum', to: 'Tape machine', instead: 'Snare' } }] }),
  act('untie', { string: 'int' }, () => ({ string: 0 })),
  act('string', { string: 'int', value: 'num' }, (_c, r) => ({ string: 0, value: Math.floor(r() * 100) })),
  act('choose', { slot: 'int|str' }, chosen),
  act('mic', { k: 'int', x: 'num?', y: 'num?', z: 'num?' }, (_c, r) => ({ k: Math.floor(r() * 2), x: Math.floor(r() * 60) - 30 })),
  act('pour', { x: 'num', y: 'num', grams: 'num' }, () => ({ x: 0, y: 0, grams: 20 })),
  act('cloth', { value: 'bool?' }, () => ({})),
  act('bars', { value: 'int' }, (_c, r) => ({ value: [1, 2, 4, 8, 16, 32, 64][Math.floor(r() * 7)] }), { opts: () => [1, 2, 4, 8, 16, 32, 64].map(n => ({ label: String(n), value: n })) }),
  act('listen', { direct: 'bool?' }, () => ({})),
  act('level', { value: 'num' }, (_c, r) => ({ value: Math.floor(r() * 120) })),
  act('room', { w: 'num?', d: 'num?', h: 'num?', walls: 'str?', mix: 'num?', off: 'bool?' }, (_c, r) => ({ mix: Math.floor(r() * 100) }), { id: 'room.size', label: () => msg('stand-room'), opts: () => T.WALLS.map((/** @type {string} */ w) => ({ label: msg('room-walls-' + w.toLowerCase()), value: w })), examples: [{ say: 'the most room sound', args: { mix: 100 } }, { say: 'a church', args: { w: 2400, d: 3000, h: 1200, walls: 'STONE' } }] }),
  act('light', { value: 'num' }, (_c, r) => ({ value: Math.floor(r() * 100) })),
  act('style', { value: 'str' }, (_c, r) => ({ value: T.STYLES[Math.floor(r() * T.STYLES.length)] }), {
    opts: () => T.STYLES.map((/** @type {string} */ s) => ({ label: msg('room-style-' + s.toLowerCase()), value: s })),
  }),
  act('from', { value: 'str' }, (_c, r) => ({ value: r() < 0.5 ? 'TRACK' : 'KEYS' }), { opts: () => [{ label: msg('tabletop-from-track'), value: 'TRACK' }, { label: msg('tabletop-from-keys'), value: 'KEYS' }] }),
  act('gesture', { slot: 'int|str', key: 'str', list: 'list' }, () => null, { noGen: true }),
  { id: 'room.print', args: { slot: 'int|str?', t: 'int?' }, writes: ['tracks'], icon, gen: () => null, needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    label: () => msg('tabletop-print'), tip: () => msg('tabletop-print-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !printNo(c, a), whyNot: printNo,
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const song = M.song, t = trackOf(c.s, a.t), s = read(c.s, t), x = printed(s, a), len = 16 * Math.min(s.bars, LONGEST);
      return Promise.resolve(M.call('tabletopHits', T.spec(s, c.s), x.slot, 0, len, c.s.bpm, -1)).then((/** @type {any} */ hits) => {
        if (M.song !== song) throw new Error(msg('tabletop-why-changed'));
        const list = notesOf(hits, len);
        if (!list.length) throw new Error(msg('tabletop-why-no-hits'));
        const title = T.kind(x.kind).title;
        A.addTrack({ name: title.slice(0, 24), mode: 0, patterns: [{ ...E.newPattern('A', len), notes: list }] }, { label: msg('tabletop-print') });
        if (M.song.tracks.length <= song.tracks.length) return false;
        Host.say(msg('tabletop-printed', { count: list.length })); return { notes: list.length, track: M.song.tracks.length - 1 };
      });
    } },
  // ---- what a television reads from the tape, for the film: one lap of it, 64 pictures (ui/videotape.js makes them)
  { id: 'room.clip', args: { slot: 'int|str', to: 'int?' }, writes: ['film', 'sections.*.picture', 'sections.*.entrance'], icon: 'save', label: () => msg('screen-clip'), tip: () => msg('screen-clip-tip'), gen: () => null, needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !clipNo(c, a), whyNot: clipNo,
    run: async (/** @type {any} */ c, /** @type {any} */ a) => { const t = tvOf(c, a), k = T.kind('screen'), v = (/** @type {string} */ id) => Math.round(T.meant(T.dial(k, id), T.value(t, id))); return A.labFilm.add((a.to || 1) - 1, await /** @type {any} */ (window).S88LabStore.screen('television')({ shows: v('SHOWS'), head: v('HEAD'), name: T.called(read(c.s, trackOf(c.s)), t) })); } },
  // ---- the clockwork: whole machines, wheels and their pegs
  act('bring', { preset: 'str' }, () => ({ preset: 'drums' }), { writes: ['tracks', 'tapeTable'], opts: () => T.START.map((/** @type {any} */ p) => ({ label: p.name, value: p.id })) }),
  act('shift', { slot: 'int|str', x: 'num', y: 'num' }, (c, r) => ({ ...chosen(c), x: Math.round(r() * 80 - 40), y: Math.round(r() * 80 - 40) })),
  act('pin', { slot: 'int|str', step: 'num', high: 'num?' }, (c, r) => ({ slot: slotOf(c, pegged), step: Math.floor(r() * 16), high: 40 + Math.floor(r() * 60) }), wheels),
  act('unpin', { slot: 'int|str', step: 'num' }, c => { const t = wheelOf(c); return t?.pins.length ? { slot: t.slot, step: t.pins[0][0] } : null; }, wheels),
  act('slide', { slot: 'int|str', step: 'num', to: 'num', high: 'num?' }, (c, r) => { const t = wheelOf(c); return t?.pins.length ? { slot: t.slot, step: t.pins[0][0], to: t.pins[0][0] + r() * 0.5 } : null; }, wheels),
  act('pins', { slot: 'int|str', list: 'list' }, () => null, { noGen: true }),
  act('pegs', { wheels: 'any' }, () => null, { noGen: true }),
  // ---- what lies on a piano's strings, and what was done to an instrument
  act('lay', { slot: 'int|str', what: 'str', key: 'num', along: 'num' }, (c, r) => some_(c, r), { ...pianos, opts: () => LAYS().map(([value, label]) => ({ label, value })) }),
  act('make', { slot: 'int|str', part: 'str', of: 'str', one: 'int?' }, (c, r) => { const t = wheelOf(c, undefined, made_), q = t && T.kind(t.kind).made[0]; return q ? { slot: t.slot, part: q.part, of: q.of[1 + Math.floor(r() * (q.of.length - 1))] } : null; }, { needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 || !wheelOf(c, undefined, made_) ? ['room.use', { preset: 'piano-prepared' }] : null),
    opts: () => [...new Set(T.THINGS.flatMap((/** @type {any} */ k) => (k.made || []).flatMap((/** @type {any} */ q) => q.of)))].map(of => ({ label: msg('tabletop-of-' + of), value: of })), examples: [{ say: 'a wooden bell on the trombone', args: { slot: 'Trombone', part: 'BELL', of: 'maple' } }, { say: 'one bar of the marimba in glass', args: { slot: 'Marimba', part: 'BAR', one: 12, of: 'glass' } }] }),
  act('carry', { slot: 'int|str', one: 'int', key: 'num?', along: 'num?' }, (c, r) => { const t = wheelOf(c, undefined, laid_), n = some_(c, r); return t && n ? { slot: t.slot, one: 0, along: n.along } : null; }, pianos),
  act('lift', { slot: 'int|str', one: 'int?' }, c => { const slot = slotOf(c, laid_); return slot == null ? null : { slot, one: 0 }; }, pianos),
  { id: 'room.play', args: { slot: 'int|str?', note: 'int', how: 'num?', held: 'num?', t: 'int?' }, writes: [], icon,
    needs: (/** @type {CommandCtx} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    label: () => msg('tabletop-play'), tip: () => msg('tabletop-play-tip'),
    when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
      const tr = trackOf(c.s, a.t); if (tr < 0) return false;
      const s = read(c.s, tr);
      const sl = a.slot == null ? s.chosen : (typeof a.slot === 'string' ? T.slotFor(s, a.slot) : a.slot);
      const x = sl != null ? T.at(s, sl) : null;
      return !!x && T.playable(x.kind) && a.note >= 0 && a.note <= 127;
    },
    whyNot: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (trackOf(c.s, a.t) < 0 ? NONE() : msg('tabletop-why-unplayable')),
    gen: (/** @type {CommandCtx} */ c) => {
      const tr = trackOf(c.s); if (tr < 0) return null;
      const x = read(c.s, tr).things.find((/** @type {TableThing} */ q) => T.playable(q.kind));
      return x ? { slot: x.slot, note: 60, how: 92, held: 220 } : null;
    },
    examples: [{ say: 'play middle C on the harpsichord', args: { slot: 'Harpsichord', note: 60, how: 90, held: 300 } }],
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
      const own = trackOf(c.s, a.t), s = read(c.s, own);
      const sl = a.slot == null ? s.chosen : (typeof a.slot === 'string' ? T.slotFor(s, a.slot) : a.slot);
      const tr = (sl != null ? A.standBy(sl)[0] : null) ?? own;
      const vel = Math.max(1, Math.min(127, Math.round(a.how ?? 96)));
      const note = Math.max(0, Math.min(127, Math.round(a.note)));
      if (M.start) M.start();
      M.liveNoteOn(tr, note, vel);
      const ms = a.held == null ? 240 : Math.max(0, Math.min(8000, Number(a.held) || 0));
      if (ms > 0) setTimeout(() => M.liveNoteOff(tr, note), ms);
      else M.liveNoteOff(tr, note);
      return { slot: sl, track: tr, note, how: vel };
    } },
  hand('pluck', { slot: 'int', key: 'int', along: 'num', how: 'num?' }, a => [a.key, clamp_(a.along) / 100, clamp_(a.how ?? 60) / 100]),
  hand('finger', { slot: 'int', key: 'int', along: 'num', press: 'num?' }, a => [a.key, clamp_(a.along) / 100, (a.press === 0 ? 0 : clamp_(a.press ?? 60)) / 100]),
  { ...hand('hit', { slot: 'int', part: 'int?', along: 'num?', how: 'num?' }, a => [a.part ?? 0, clamp_(a.along ?? 50) / 100, clamp_(a.how ?? 60) / 100]),
    when: (/** @type {any} */ c, /** @type {any} */ a) => trackOf(c.s, a.t) >= 0 && (a.slot == null || !!wheelOf(c, a.t, t => t.slot === a.slot)),
    whyNot: (/** @type {any} */ c, /** @type {any} */ a) => (trackOf(c.s, a.t) < 0 ? NONE() : msg('tabletop-why-not-there')),
    gen: (/** @type {any} */ c, /** @type {any} */ r) => { const slot = slotOf(c, () => true); return slot == null ? null : { slot, part: 0, along: 50, how: 30 + Math.floor(r() * 60) }; } },
  { id: 'room.pattern', args: { name: 'str', t: 'int?' }, writes: ['tracks'], icon, needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    label: () => msg('tabletop-pattern'), tip: () => msg('tabletop-pattern-tip'),
    opts: () => beats().map((/** @type {any} */ g) => ({ label: g.name, value: g.name })),
    when: (/** @type {any} */ c, /** @type {any} */ a) => trackOf(c.s, a.t) >= 0 && (a.name == null || !beating(c, a).why), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => beating(c, a).why || '',
    gen: (/** @type {any} */ c, /** @type {any} */ r) => { const l = beats(); return slotOf(c, hammers) != null && l.length ? { name: l[Math.floor(r() * l.length)].name } : null; },
    run: (/** @type {any} */ c, /** @type {any} */ a) => { const d = beating(c, a); return d.next ? [O.set(['tracks', d.t, 'host', 'state'], d.next)] : null; } },
  { id: 'room.learn', args: { track: 'int', bar: 'int?', t: 'int?' }, writes: ['tracks'], icon, needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    label: () => msg('tabletop-learn'), tip: () => msg('tabletop-learn-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => trackOf(c.s, a.t) >= 0 && (a.track == null || !learning(c, a).why), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => learning(c, a).why || '',
    gen: (/** @type {any} */ c) => { const k = c.s.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ i) => drummed(c, i)); return k >= 0 && slotOf(c, hammers) != null ? { track: k } : null; },
    run: (/** @type {any} */ c, /** @type {any} */ a) => { const d = learning(c, a); return d.next ? [O.set(['tracks', d.t, 'host', 'state'], d.next)] : null; } },
  { id: 'room.printAll', args: { t: 'int?' }, writes: ['tracks'], icon, gen: () => null, needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    label: () => msg('tabletop-print-all'), tip: () => msg('tabletop-print-all-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => trackOf(c.s, a.t) >= 0 && !!wheelOf(c, a.t, hammers) && !printNo(c, a), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => (trackOf(c.s, a.t) < 0 ? NONE() : !wheelOf(c, a.t, hammers) ? msg('tabletop-why-no-pegs') : printNo(c, a)),
    run: async (/** @type {any} */ c, /** @type {any} */ a) => {
      const song = M.song, s = read(c.s, trackOf(c.s, a.t)), len = 16 * Math.min(s.bars, LONGEST), spec = T.spec(s, c.s), list = /** @type {any[]} */ ([]);
      for (const x of s.things.filter(hammers)) { const pad = 'KSCHOTRB'.indexOf(T.WANTS[Math.round(T.meant(T.dial(T.kind(x.kind), 'STRIKES'), T.value(x, 'STRIKES')))][0]); list.push(...notesOf(await M.call('tabletopHits', spec, x.slot, 0, len, c.s.bpm, -1), len, () => pad)); }
      if (M.song !== song) throw new Error(msg('tabletop-why-changed')); if (!list.length) throw new Error(msg('tabletop-why-no-hits'));
      const kit = /** @type {any} */ (window).S88Library?.named(/** @type {any} */ (window).S88L?.presets?.kits || [], 'Room kit, model')?.kit;
      A.addTrack({ name: msg('tabletop-drums-track').slice(0, 24), mode: 3, ...(kit ? { kit: kit.map((/** @type {any} */ p, /** @type {number} */ k) => M.patch(Object.assign({ note: 36 + k }, A.clone(p)))) } : {}), patterns: [{ ...E.newPattern('A', len), notes: list.sort((p, q) => p.s - q.s || p.n - q.n) }] }, { label: msg('tabletop-print-all') });
      Host.say(msg('tabletop-printed', { count: list.length })); return { notes: list.length, track: M.song.tracks.length - 1 };
    } },
  // ---- in time: the tape and the clockwork by the song's clock, whatever they went by
  { id: 'room.inTime', args: {}, writes: ['tracks', 'tapeTable'], icon: 'clock', needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    label: () => msg('tabletop-intime'), tip: () => msg('tabletop-intime-tip'), when: (/** @type {any} */ c) => astray(c.s).length > 0, whyNot: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NONE() : msg('tabletop-why-in-time')), gen: () => ({}),
    run: (/** @type {any} */ c) => {
      const t = trackOf(c.s), s = read(c.s, t), off = astray(c.s), tape = c.s.tapeTable, ops = /** @type {any[]} */ ([]), wheels_ = s.things.filter((/** @type {any} */ x) => off.includes(x.slot) && x.kind !== 'tape');
      if (wheels_.length) ops.push(O.set(['tracks', t, 'host', 'state'], T.state({ ...s, things: s.things.map((/** @type {any} */ x) => (wheels_.includes(x) ? { ...x, set: { ...x.set, CLOCK: 0 } } : x)) }, loop(c.s))));
      if (off.some((/** @type {number} */ k) => T.at(s, k).kind === 'tape')) { // (as many whole bars as it is nearest to)
        const n = Math.max(1, Math.round(A.tapeSecs(c.s) * (c.s.bpm || 120) / 240)); ops.push(O.set(['tapeTable', 'lock'], 'BARS'), ...C.get('room.tape.bars').run({ ...c, s: { ...c.s, tapeTable: { ...tape, lock: 'BARS' } } }, { value: n }));
      }
      return ops;
    } },
  { id: 'room.read', args: { slot: 'int|str?' }, writes: [], noIcon: 'words', goes: true, walk: 'it only reads', label: () => msg('tabletop-read'), tip: () => msg('tabletop-read-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => trackOf(c.s) >= 0 && (a.slot == null || !doing(c, 'choose', a).why), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => doing(c, 'choose', a).why || NONE(), gen: () => ({}),
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const s = read(c.s, trackOf(c.s)), x = a.slot == null ? null : T.at(s, T.slotFor(s, a.slot)), name = (/** @type {number} */ k) => T.called(s, T.at(s, k)), tape = c.s.tapeTable && s.things.some((/** @type {any} */ t) => t.kind === 'tape');
      return /** @type {any} */ (x ? { at: [x.x, x.y], dials: T.kind(x.kind).dials.map((/** @type {any} */ d) => `${d.id} ${T.value(x, d.id)} (${T.shown(d, T.value(x, d.id))})`), ...(x.pins ? { pegs: x.pins } : {}) }
        : { things: s.things.map((/** @type {any} */ t) => `${T.called(s, t)} at ${t.x}, ${t.y}`), strings: s.strings.map((/** @type {any} */ q, /** @type {number} */ i) => `${i}: ${name(q[0])} ${q[5] ? '=' : '>'} ${name(q[2])}`), ...(tape ? { tape: c.s.tapeTable.lock === 'FREE' ? `its own time, ${Math.round(A.tapeSecs(c.s) * 10) / 10} s` : `${c.s.tapeTable.bars} bars` } : {}), 'not in time': astray(c.s).map(name) });
    } },
  act('forget', { slot: 'int|str?', key: 'str?' }, () => ({})),
  // ---- the paper in a player piano, and what has become of the piano (docs/TABLE.md)
  { id: 'room.roll', args: { slot: 'int|str?', track: 'int?', notes: 'list?', name: 'str?', length: 'num?', again: 'bool?', pedal: 'bool?', t: 'int?' }, writes: ['tracks'], icon, ...players,
    label: () => msg('tabletop-roll'), tip: () => msg('tabletop-roll-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => trackOf(c.s, a.t) >= 0 && (a.track == null && a.notes == null || !cutting(c, a).why), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => cutting(c, a).why || '',
    gen: (/** @type {any} */ c, /** @type {any} */ r) => { const slot = slotOf(c, plays_); return slot == null ? null : { slot, again: true, length: 16, notes: Array.from({ length: 8 }, (_, i) => [i * 2, 48 + Math.floor(r() * 24), 1.5, 90]).flat() }; },
    run: (/** @type {any} */ c, /** @type {any} */ a) => { const d = cutting(c, a); return d.next ? [O.set(['tracks', d.t, 'host', 'state'], d.next)] : null; } },
  // ---- thrown (the engine says where it goes and what is heard of it: ui/table/throw.js. Once it lies still the song keeps where)
  act('throw', { what: 'str', slot: 'int|str?', to: 'list?', from: 'list?', way: 'list?', spin: 'list?', when: 'num?', one: 'int?', lies: 'list?' }, () => null, { noGen: true, opts: () => T.THROWS.map((/** @type {string} */ w) => ({ label: msg('tabletop-throws-' + w), value: w })),
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const d = doing(c, 'throw', a), Throw = /** @type {any} */ (window).S88TableThrow, song = M.song; if (!d.next) return null; if (a.lies || a.what.startsWith('slot:')) return [O.set(['tracks', d.t, 'host', 'state'], d.next)];
      const i = /** @type {any} */ (M).hosts?.partOf?.(d.t, 0) ?? -1; if (i < 0 || !M.call) throw new Error(msg('tabletop-why-no-throw'));
      const spot = (/** @type {any} */ q, /** @type {number} */ n) => Array.isArray(q) && q.length >= n && q.every(Number.isFinite) ? q : null, s = read(c.s, d.t), slot = typeof a.slot === 'string' ? T.slotFor(s, a.slot) : a.slot;
      const way = spot(a.from, 3) && spot(a.way, 3) ? { from: a.from, way: a.way } : Throw.aim(T, s, { what: a.what, slot, to: spot(a.to, 2) });
      return Throw.throws((/** @type {string} */ what, /** @type {any[]} */ ...more) => Promise.resolve(M.call(what, i, 0, ...more)), T, s, { ...way, what: a.what, one: a.one }).then((/** @type {any} */ lies) => {
        if (M.song !== song) throw new Error(msg('tabletop-why-changed')); if (!lies) return a.one != null ? C.exec('room.gather', { one: a.one, t: d.t }) : null; // (it went off the table)
        return C.exec('room.throw', { t: d.t, what: a.what, lies, ...(a.one != null ? { one: a.one } : {}) });
      });
    } }),
  act('gather', { one: 'int?' }, () => null, { noGen: true }),
  act('unroll', { slot: 'int|str' }, c => { const slot = slotOf(c, rolled_); return slot == null ? null : { slot }; }, players),
  act('tear', { slot: 'int|str', at: 'num', key: 'int?', size: 'num?' }, (c, r) => { const t = wheelOf(c, undefined, rolled_); return t ? { slot: t.slot, at: r() * t.roll.length, key: 40 + Math.floor(r() * 40), size: 10 + Math.floor(r() * 60) } : null; }, players),
  act('wear', { slot: 'int|str', what: 'str', which: 'int?', how: 'num?' }, (c, r) => {
    const t = wornOut(c, {});
    if (!t) return null;
    const { slot, kind } = t, k = T.kind(kind);
    if (k.wear) {
      const what = Object.keys(k.wear).find(key => k.wear[key].depth);
      if (what) return { slot, what, which: k.wear[what].at, how: k.wear[what].depth };
    }
    if (k.shelf === 'singers') return { slot, what: 'turned', how: 1 };
    if (kind === 'robot') return { slot, what: 'finger', which: 4, how: 1 };
    if (kind === 'automaton') return { slot, what: 'jaw', how: 1 };
    return { slot, what: 'string', which: 40 + Math.floor(r() * 40), how: 1 };
  }, {
    ...repairs, opts: () => T.WORN
      .filter((/** @type {string} */ w) => w !== 'joint' && !/\d/.test(w))
      .map((/** @type {string} */ w) => ({ label: msg('tabletop-worn-' + w), value: w }))
  }),
  act('mend', { slot: 'int|str?' }, c => { const t = wornOut(c, {}); return t ? { slot: t.slot } : null; }, repairs),
  act('scars', { slot: 'int|str?', list: 'list?', broken: 'list?' }, () => null, { ...repairs, noGen: true,
    when: (/** @type {any} */ c, /** @type {any} */ a) => trackOf(c.s, a.t) >= 0 && !!wornOut(c, a) && (!!a.list || !!M.call), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => (trackOf(c.s, a.t) < 0 ? NONE() : !wornOut(c, a) ? msg('tabletop-why-no-wear') : msg('tabletop-why-no-engine')),
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const song = M.song, t = trackOf(c.s, a.t), slot = wornOut(c, a).slot; if (a.list) return [O.set(['tracks', t, 'host', 'state'], T.acts.scars(read(c.s, t), { slot, list: a.list, broken: a.broken }))];
      const i = /** @type {any} */ (M).hosts?.partOf?.(t, 0) ?? -1; if (i < 0) return null;
      // (the engine says how it is by now, and that is written down as one edit)
      return Promise.all([M.call('tabletopWorn', i, 0, slot), M.call('tabletopBroken', i, 0, slot)]).then((/** @type {any} */ [l, b]) => {
        if (M.song !== song) throw new Error(msg('tabletop-why-changed')); const list = []; for (let k = 0; k + 2 < (l?.length || 0); k += 3) list.push([T.WORN[l[k]], l[k + 1], l[k + 2]]);
        return C.exec('room.scars', { slot, list, broken: T.shards(b), t });
      });
    } }),
  // ---- inside the Room: menu case, adjust plates, and camera framing (ui/room/hud/)
  { id: 'room.menu', args: { open: 'bool?', section: 'str?', shelf: 'str?' }, writes: [], icon,
    label: () => 'Room menu', tip: () => 'Open or close the flight-case menu inside the Room',
    opts: () => ['add', 'rooms', 'room', 'mix', 'film', 'songs'].map(value => ({ label: value[0].toUpperCase() + value.slice(1), value })),
    when: (_c, a) => a.section == null || ['', 'add', 'rooms', 'room', 'mix', 'film', 'songs'].includes(String(a.section)),
    whyNot: () => 'Choose a section from add, rooms, room, mix, film, or songs.',
    gen: () => ({ open: true, section: 'add' }),
    run: (_c, a) => {
      const ui = A.roomUi;
      const open = a.open ?? (a.section != null ? true : !ui.menu.open);
      ui.menu = { open: !!open, section: open ? String(a.section ?? ui.menu.section ?? '') : '', shelf: open ? String(a.shelf ?? ui.menu.shelf ?? '') : '' };
      ui.emit?.('menu', ui.menu);
      return ui.menu;
    } },
  { id: 'room.adjust', args: { slot: 'int|str?', open: 'bool?', t: 'int?' }, writes: [], icon,
    needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    label: () => 'Adjust thing', tip: () => 'Open or close the 3D adjustment plate beside a thing',
    when: (/** @type {any} */ c, /** @type {any} */ a) => {
      if (a.open === false && a.slot == null) return true;
      const t = trackOf(c.s, a.t); if (t < 0) return false;
      const s = read(c.s, t);
      if (a.slot == null) return s.things.some((/** @type {any} */ x) => T.kind(x.kind).dials.length > 0);
      const slot = typeof a.slot === 'string' ? T.slotFor(s, a.slot) : a.slot;
      return slot != null && !!T.at(s, slot);
    },
    whyNot: (/** @type {any} */ c, /** @type {any} */ a) => (trackOf(c.s, a.t) < 0 ? NONE() : a.slot != null ? msg('tabletop-why-not-there') : 'There is nothing in the Room to adjust.'),
    gen: (/** @type {any} */ c) => { const slot = slotOf(c, dialed); return slot == null ? null : { slot, open: true }; },
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const ui = A.roomUi;
      if (a.open === false && a.slot == null) { ui.plates = []; ui.emit?.('adjust', { plates: [] }); return { plates: [] }; }
      const s = read(c.s, trackOf(c.s, a.t));
      const slot = a.slot == null ? slotOf(c, dialed) : (typeof a.slot === 'string' ? T.slotFor(s, a.slot) : a.slot);
      if (slot == null || !T.at(s, slot)) return null;
      const want = a.open ?? !ui.plates.includes(slot);
      ui.plates = want ? [...ui.plates.filter((/** @type {number} */ k) => k !== slot), slot] : ui.plates.filter((/** @type {number} */ k) => k !== slot);
      ui.emit?.('adjust', { slot, open: want, plates: ui.plates.slice() });
      return { slot, open: want, plates: ui.plates.slice() };
    } },
  { id: 'room.look', args: { at: 'str?', slot: 'int|str?', t: 'int?' }, writes: [], icon,
    needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    label: () => 'Look at', tip: () => 'Frame the whole room, a thing, or its keys and pedals',
    opts: () => ['all', 'keys', 'pedals', 'near', 'lock', 'back'].map(value => ({ label: value[0].toUpperCase() + value.slice(1), value })),
    when: (/** @type {any} */ c, /** @type {any} */ a) => {
      const t = trackOf(c.s, a.t); if (t < 0) return false;
      if (a.at != null && !['all', 'keys', 'pedals', 'near', 'lock', 'back'].includes(String(a.at))) return false;
      if (a.slot != null) { const s = read(c.s, t); const slot = typeof a.slot === 'string' ? T.slotFor(s, a.slot) : a.slot; if (slot == null || !T.at(s, slot)) return false; }
      return true;
    },
    whyNot: (/** @type {any} */ c, /** @type {any} */ a) => (trackOf(c.s, a.t) < 0 ? NONE() : a.at != null && !['all', 'keys', 'pedals', 'near', 'lock', 'back'].includes(String(a.at)) ? 'Choose all, keys, pedals, near, lock, or back.' : msg('tabletop-why-not-there')),
    gen: () => ({ at: 'all' }),
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      if (a.at === 'lock') return C.get('room.lock').run(c, { slot: a.slot, on: true, t: a.t });
      const s = read(c.s, trackOf(c.s, a.t));
      const slot = a.slot == null ? null : (typeof a.slot === 'string' ? T.slotFor(s, a.slot) : a.slot);
      const goal = { at: String(a.at || (slot != null ? 'near' : 'all')), slot };
      A.roomUi.look = goal;
      A.roomUi.emit?.('look', goal);
      return goal;
    } },
  { id: 'room.lock', args: { slot: 'int|str?', on: 'bool?', pan: 'num?', t: 'int?' }, writes: [], icon,
    needs: (/** @type {CommandCtx} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    label: () => msg('room-lock'), tip: () => msg('room-lock-tip'),
    when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
      if (a.on === false) return true;
      const t = trackOf(c.s, a.t); if (t < 0) return false;
      const s = read(c.s, t);
      const canLockThing = (/** @type {TableThing | null | undefined} */ x) => !!x && (['desk', 'machine', 'synth', 'stepseq', 'drumgrid', 'looper', 'glitch', 'screen'].includes(x.kind) || !!x.seq || (T.kind(x.kind)?.dials?.length ?? 0) > 0 || !!T.kind(x.kind)?.near);
      if (a.slot == null) return s.things.some(canLockThing);
      const slot = typeof a.slot === 'string' ? T.slotFor(s, a.slot) : a.slot;
      return slot != null && canLockThing(T.at(s, slot));
    },
    whyNot: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
      const t = trackOf(c.s, a.t); if (t < 0) return NONE();
      const s = read(c.s, t);
      if (a.slot != null) {
        const slot = typeof a.slot === 'string' ? T.slotFor(s, a.slot) : a.slot;
        return slot == null || !T.at(s, slot) ? msg('tabletop-why-not-there') : msg('room-lock-why-not');
      }
      return msg('room-lock-why-none');
    },
    gen: (/** @type {CommandCtx} */ c) => {
      const t = trackOf(c.s); if (t < 0) return null;
      const s = read(c.s, t);
      const x = s.things.find((/** @type {TableThing} */ q) => ['desk', 'machine', 'synth', 'screen'].includes(q.kind) || (T.kind(q.kind)?.dials?.length ?? 0) > 0);
      return x ? { slot: x.slot, on: true } : null;
    },
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
      const ui = A.roomUi;
      if (a.on === false) {
        ui.lock = { on: false, slot: null, pan: 0 };
        ui.emit?.('lock', ui.lock);
        return ui.lock;
      }
      const t = trackOf(c.s, a.t); if (t < 0) return null;
      const s = read(c.s, t);
      const canLockThing = (/** @type {TableThing | null | undefined} */ x) => !!x && (['desk', 'machine', 'synth', 'stepseq', 'drumgrid', 'looper', 'glitch', 'screen'].includes(x.kind) || !!x.seq || (T.kind(x.kind)?.dials?.length ?? 0) > 0 || !!T.kind(x.kind)?.near);
      let slot = a.slot == null ? null : (typeof a.slot === 'string' ? T.slotFor(s, a.slot) : a.slot);
      if (slot == null) {
        if (a.on == null && ui.lock?.on) {
          ui.lock = { on: false, slot: null, pan: 0 };
          ui.emit?.('lock', ui.lock);
          return ui.lock;
        }
        const preferred = (s.chosen >= 0 && canLockThing(T.at(s, s.chosen)) ? T.at(s, s.chosen) : null)
          || s.things.find((/** @type {TableThing} */ q) => ['desk', 'machine', 'synth', 'screen', 'stepseq', 'drumgrid', 'looper', 'glitch'].includes(q.kind))
          || s.things.find(canLockThing);
        slot = preferred ? preferred.slot : null;
      }
      if (slot == null || !canLockThing(T.at(s, slot))) return null;
      const want = a.on ?? !(ui.lock?.on && ui.lock.slot === slot);
      ui.lock = want
        ? { on: true, slot, pan: Number.isFinite(a.pan) ? Number(a.pan) : (ui.lock?.slot === slot ? ui.lock.pan : null) }
        : { on: false, slot: null, pan: 0 };
      ui.emit?.('lock', ui.lock);
      return ui.lock;
    } },
  { id: 'room.transform', args: { slot: 'int', program: 'obj?', preset: 'str?' }, writes: ['tracks.*.host.state'], icon: 'tx:program',
    needs: (/** @type {CommandCtx} */ c) => (trackOf(c.s) < 0 || !read(c.s, trackOf(c.s)).things.length ? ['room.use', { preset: 'drums' }] : null),
    label: () => msg('tx-title'), tip: () => 'Assign a transformation program to a machine slot in the Room',
    when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const t = trackOf(c.s); return t >= 0 && !!T.at(read(c.s, t), a.slot); },
    whyNot: () => 'Open the Room and choose a machine slot first',
    gen: (/** @type {CommandCtx} */ c) => { const t = trackOf(c.s); return { slot: t < 0 ? 0 : read(c.s, t).things[0]?.slot ?? 0 }; },
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
      const t = trackOf(c.s); if (t < 0) return false;
      const cur = read(c.s, t);
      const prog = a.program || a.preset ? A.transforms.resolve(M.song, a) : null;
      if ((a.program || a.preset) && (!prog || !A.transforms.valid(M.song, prog))) return false;
      const next = T.setTransform(cur, a.slot, prog);
      if (JSON.stringify(next) === JSON.stringify(cur)) return []; // nothing to undo
      return [O.set(['tracks', t, 'host', 'state'], next)];
    } },
]);
/** @type {number | null} */
const noSlot = null;
A.roomUi = { menu: { open: false, section: '', shelf: '' }, plates: /** @type {number[]} */ ([]), look: { at: 'all', slot: /** @type {number | null} */ (null) }, lock: { on: false, slot: noSlot, pan: 0 }, emit: /** @type {any} */ (null) };
// what somebody at the table might do next
C.hints('tabletop', (/** @type {any} */ c) => {
  const t = trackOf(c.s); if (t < 0 || !C.help.asked.slice(-3).some((/** @type {any} */ q) => /^room\./.test(q.command))) return []; // (to somebody at the table)
  const s = read(c.s, t), off = astray(c.s), name = (/** @type {any} */ x) => T.called(s, x), of = (/** @type {string} */ k) => s.things.find((/** @type {any} */ x) => x.kind === k), tape = of('tape'), drum = s.things.find(hammers), l = /** @type {any[]} */ ([]);
  if (off.length) l.push({ command: 'room.inTime', args: {}, why: msg('tabletop-hint-astray', { name: name(T.at(s, off[0])) }) });
  if (!tape) l.push({ command: 'room.add', args: { kind: 'tape' }, why: msg('tabletop-hint-tape') });
  else if (!s.strings.some((/** @type {any} */ q) => q[2] === tape.slot)) l.push({ command: 'room.tie', args: { from: drum ? name(drum) : name(of('in') || s.things[0]), to: name(tape) }, why: msg('tabletop-hint-unled') });
  if (!drum) l.push({ command: 'room.bring', args: { preset: 'drums' }, why: msg('tabletop-hint-clockwork') });
  else if (tape && !s.strings.some((/** @type {any} */ q) => q[2] === tape.slot && hammers(T.at(s, q[0])))) l.push({ command: 'room.tie', args: { from: name(drum), to: name(tape) }, why: msg('tabletop-hint-drum', { name: name(drum) }) });
  else l.push({ command: 'room.pattern', args: {}, ask: ['name'], why: msg('tabletop-hint-beat') });
  return l;
});
/** the song's tape as it stands on the Table, for the picture: moved to where the machine is, or null */
const tapes = { of: null, x: 0, y: 0, is: /** @type {any} */ (null) };
A.tabletopTape = (/** @type {any} */ s) => {
  const t = s?.things.find((/** @type {any} */ x) => x.kind === 'tape'), tape = M.song.tapeTable, loop = t && loopOf(tape); if (!loop) return null;
  const x = t.x - loop.box[0], y = t.y - loop.box[1]; if (tapes.of === tape && tapes.x === x && tapes.y === y) return tapes.is;
  Object.assign(tapes, { of: tape, x, y, is: { slot: t.slot, x, y, tape: { ...tape, things: tape.things.map((/** @type {any} */ q) => ({ ...q, x: (q.x || 0) + x, y: (q.y || 0) + y })) } } }); return tapes.is;
};
/** the tape strung another way stays where it is in the room: its place is told from the machine's, so the machine goes to where
 *  there is room beside it now (a rule of S88Doc, ui/os/app/wakes.js). Another tape laid out is laid out afresh */
A.tabletopRule = (/** @type {any} */ was, /** @type {any} */ is) => {
  const a = was?.tapeTable, b = is.tapeTable; if (!a || !b || a === b || a.name !== b.name || (a.things === b.things && a.way === b.way)) return null;
  const t = trackOf(is), raw = t < 0 ? null : is.tracks[t].host.state, i = raw ? raw.things.findIndex((/** @type {any} */ x) => x.kind === 'tape') : -1; if (i < 0 || was.tracks[t]?.host?.state !== raw) return null;
  const from = loopOf(a)?.box, to = loopOf(b)?.box, x = raw.things[i]; if (!from || !to) return null;
  // (and what the longer tape would run into makes way)
  const things = raw.things.map((/** @type {any} */ q) => (q === x ? { ...x, x: Math.round((x.x + to[0] - from[0]) * 10) / 10, y: Math.round((x.y + to[1] - from[1]) * 10) / 10 } : q)), next = T.state({ ...raw, things }, loop(is));
  return JSON.stringify(next) === JSON.stringify(raw) ? null : [O.set(['tracks', t, 'host', 'state'], next)];
};
A.tabletop = now;
A.tabletopTrack = (/** @type {any} */ t) => trackOf(M.song, t);
})();
