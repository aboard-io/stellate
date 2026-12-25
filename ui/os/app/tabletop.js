// STELLATE 88 core: THE TABLE's commands (docs/TABLE.md). What each does to the table is in ui/os/core/tabletop.js; here it
// is found on its track, done as one edit, and said why not. No drawing: the page is ui/table/page.js.
(function () {
'use strict';
const { S88: M, S88C: C, S88App: A, S88Ops: O, S88Edits: E, S88Host: Host } = /** @type {any} */ (window), T = /** @type {any} */ (window).S88Tabletop;
const msg = /** @type {any} */ (window).S88L10n.t, ID = T.ID, icon = 'fx:SPACE';

/** the track the table is on: the one asked for, the open one, or the first that has it. -1: none @param {any} song @param {any} [t] */
const trackOf = (song, t) => {
  const has = (/** @type {any} */ k) => song.tracks[k]?.host?.id === ID;
  if (t != null) return has(t) ? t : -1;
  return song.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ k) => has(k));
};
/** the table as it is now, or null @param {any} [t] */
const now = t => { const k = trackOf(M.song, t); return k < 0 ? null : T.state(M.song.tracks[k].host.state); };
const NONE = () => msg('tabletop-why-no-table');
/** what stands there that is not the Table's own: the tape's posts and logs, [x, y, how far about it] @param {any} song @param {any} s @param {any} a */
const taken = (song, s, a) => {
  const tape = s.things.find((/** @type {any} */ t) => t.kind === 'tape');
  if (!tape || !song.tapeTable || tape.slot === a.slot) return [];
  const P = /** @type {any} */ (window).S88TapePath;
  return song.tapeTable.things.filter((/** @type {any} */ x) => P.wraps(x) && !P.hangs(x)).map((/** @type {any} */ x) => [tape.x + x.x, tape.y + x.y, P.radius(x) + 3]);
};
/** act NAME on the table of track a.t: { t, next } or { why } */
const doing = (/** @type {any} */ c, /** @type {string} */ name, /** @type {any} */ a) => {
  const t = trackOf(c.s, a.t); if (t < 0) return { why: NONE() };
  const s = T.state(c.s.tracks[t].host.state), next = T.acts[name](s, a, taken(c.s, s, a));
  return typeof next === 'string' ? { why: next } : { t, next };
};
/** the thing whose hits are to be written down: the one asked for, or the first that has any @param {any} s @param {any} a */
const printed = (s, a) => s.things.find((/** @type {any} */ x) => T.kind(x.kind).prints && (a.slot == null || x.slot === a.slot));
const printNo = (/** @type {any} */ c, /** @type {any} */ a) => {
  const t = trackOf(c.s, a.t); if (t < 0) return NONE();
  if (!printed(T.state(c.s.tracks[t].host.state), a)) return msg('tabletop-why-no-hits');
  if (!M.call) return msg('tabletop-why-no-engine');
  return c.s.tracks.length >= A.maxTracks() ? msg('tabletop-why-tracks') : '';
};
const NEEDS = () => ['tabletop.use', {}];
const slotOf = (/** @type {any} */ c, /** @type {(t: any) => any} */ f) => { const t = trackOf(c.s), s = t < 0 ? null : T.state(c.s.tracks[t].host.state); return s?.things.find(f)?.slot; };
const dialed = (/** @type {any} */ t) => T.kind(t.kind).dials.length > 0;
/** a command that is one act on the table @param {string} name @param {any} args @param {(c: any, r: any) => any} gen @param {any} [more] */
const act = (name, args, gen, more = {}) => ({
  id: 'tabletop.' + name, args: { ...args, t: 'int?' }, writes: ['tracks'], icon, needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
  label: () => msg('tabletop-' + name), tip: () => msg('tabletop-' + name + '-tip'),
  when: (/** @type {any} */ c, /** @type {any} */ a) => trackOf(c.s, a.t) >= 0 && (Object.keys(args).some(k => !String(args[k]).endsWith('?') && a[k] == null) || !doing(c, name, a).why),
  whyNot: (/** @type {any} */ c, /** @type {any} */ a) => doing(c, name, a).why || '',
  gen, run: (/** @type {any} */ c, /** @type {any} */ a) => { const d = doing(c, name, a); return d.next ? [O.set(['tracks', d.t, 'host', 'state'], d.next)] : null; }, ...more });
const chosen = (/** @type {any} */ c) => ({ slot: slotOf(c, dialed) });

C.defs('tabletop', [
  { id: 'tabletop.use', args: { t: 'int?', preset: 'str?', notes: 'bool?' }, writes: ['tracks'], icon,
    label: () => msg('tabletop-use'), tip: () => msg('tabletop-use-tip'),
    opts: () => T.START.map((/** @type {any} */ p) => ({ label: p.name, value: p.id })),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !!c.s.tracks[a.t ?? c.t] && (a.preset == null || T.START.some((/** @type {any} */ p) => p.id === a.preset)),
    whyNot: (/** @type {any} */ c, /** @type {any} */ a) => msg(c.s.tracks[a.t ?? c.t] ? 'tabletop-why-no-preset' : 'tabletop-why-no-track'),
    gen: () => ({ preset: 'first' }),
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const t = a.t ?? c.t, p = T.START.find((/** @type {any} */ x) => x.id === (a.preset || 'first')), had = c.s.tracks[t].host, state = T.state(p);
      if (a.notes) state.from = 'KEYS';
      const ops = [O.set(['tracks', t, 'host'], { id: ID, v: state.v, name: msg('tabletop-title').slice(0, 24), notes: 'KEYS', state })];
      // (one table in a song: it is moved here, not made twice)
      c.s.tracks.forEach((/** @type {any} */ x, /** @type {number} */ k) => { if (k !== t && x.host?.id === ID) ops.unshift(O.set(['tracks', k, 'host'], null)); });
      void had;
      return ops;
    } },
  { id: 'tabletop.off', args: { t: 'int?' }, writes: ['tracks'], icon, needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    label: () => msg('tabletop-off-it'), tip: () => msg('tabletop-off-it-tip'), when: (/** @type {any} */ c, /** @type {any} */ a) => trackOf(c.s, a.t) >= 0, whyNot: NONE, gen: () => ({}),
    run: (/** @type {any} */ c, /** @type {any} */ a) => [O.set(['tracks', trackOf(c.s, a.t), 'host'], null)] },
  act('add', { kind: 'str', x: 'num?', y: 'num?', turn: 'num?' }, () => ({ kind: 'fan', x: 30, y: 30 }), { opts: () => T.THINGS.map((/** @type {any} */ k) => ({ label: k.title, value: k.id })) }),
  act('take', { slot: 'int' }, chosen),
  act('move', { slot: 'int', x: 'num', y: 'num' }, (c, r) => ({ ...chosen(c), x: r() * 80 - 40, y: r() * 80 - 40 })),
  act('turn', { slot: 'int', value: 'num' }, (c, r) => ({ ...chosen(c), value: Math.floor(r() * 360) })),
  act('set', { slot: 'int', key: 'str', value: 'num' }, (c, r) => { const slot = chosen(c).slot, s = now(), t = s && T.at(s, slot); return t ? { slot, key: T.kind(t.kind).main, value: Math.floor(r() * 100) } : null; }),
  act('preset', { slot: 'int', name: 'str' }, c => { const slot = chosen(c).slot, s = now(), t = s && T.at(s, slot); return t ? { slot, name: T.kind(t.kind).presets[0][0] } : null; }),
  act('tie', { from: 'int', to: 'int', fromEnd: 'int?', toEnd: 'int?', level: 'num?', belt: 'bool?' }, c => ({ from: slotOf(c, t => t.kind === 'in'), to: chosen(c).slot })),
  act('untie', { string: 'int' }, () => ({ string: 0 })),
  act('string', { string: 'int', value: 'num' }, (_c, r) => ({ string: 0, value: Math.floor(r() * 100) })),
  act('choose', { slot: 'int' }, chosen),
  act('mic', { k: 'int', x: 'num?', y: 'num?', z: 'num?' }, (_c, r) => ({ k: Math.floor(r() * 2), x: Math.floor(r() * 60) - 30 })),
  act('cloth', { value: 'bool?' }, () => ({})),
  act('bars', { value: 'int' }, (_c, r) => ({ value: [1, 2, 4, 8, 16][Math.floor(r() * 5)] }), { opts: () => [1, 2, 4, 8, 16].map(n => ({ label: String(n), value: n })) }),
  act('level', { value: 'num' }, (_c, r) => ({ value: Math.floor(r() * 120) })),
  act('light', { value: 'num' }, (_c, r) => ({ value: Math.floor(r() * 100) })),
  act('from', { value: 'str' }, (_c, r) => ({ value: r() < 0.5 ? 'TRACK' : 'KEYS' }), { opts: () => [{ label: msg('tabletop-from-track'), value: 'TRACK' }, { label: msg('tabletop-from-keys'), value: 'KEYS' }] }),
  act('gesture', { slot: 'int', key: 'str', list: 'list' }, () => null, { noGen: true }),
  { id: 'tabletop.print', args: { slot: 'int?', t: 'int?' }, writes: ['tracks'], icon, noGen: true, needs: (/** @type {any} */ c) => (trackOf(c.s) < 0 ? NEEDS() : null),
    label: () => msg('tabletop-print'), tip: () => msg('tabletop-print-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !printNo(c, a), whyNot: printNo,
    run: (/** @type {any} */ c, /** @type {any} */ a) => {
      const song = M.song, t = trackOf(c.s, a.t), s = T.state(c.s.tracks[t].host.state), x = printed(s, a), len = 16 * s.bars;
      return Promise.resolve(M.call('tabletopHits', T.spec(s, c.s), x.slot, 0, len, c.s.bpm, -1)).then((/** @type {any} */ hits) => {
        if (M.song !== song) throw new Error(msg('tabletop-why-changed'));
        // (a hit in the last half step is the next round's first)
        const list = []; for (let i = 0; i + 2 < (hits?.length || 0); i += 3) { const at = hits[i], q = Math.floor(at + 0.5); if (q < len) list.push(M.note({ s: q, o: Math.round((at - q) * 100), n: hits[i + 1], l: 1, v: Math.round(20 + 107 * hits[i + 2]) })); }
        if (!list.length) throw new Error(msg('tabletop-why-no-hits'));
        const title = T.kind(x.kind).title;
        A.addTrack({ name: title.slice(0, 24), mode: 0, patterns: [{ ...E.newPattern('A', len), notes: list }] }, { label: msg('tabletop-print') });
        Host.say(msg('tabletop-printed', { count: list.length })); return { notes: list.length, track: M.song.tracks.length - 1 };
      });
    } },
  act('forget', { slot: 'int?', key: 'str?' }, () => ({})),
]);
A.tabletop = now;
A.tabletopTrack = (/** @type {any} */ t) => trackOf(M.song, t);
})();
