// STELLATE 88 core: CAMERAS AND GLASS ON THE TABLE (docs/ROOM-PLAN.md, 2). What a camera, a kaleidoscope and a screen are told: which thing to
// look at, what to show, which LFO of the Table's track moves a dial, and where on the film of the song a camera's picture is shown. Where they
// stand and how their dials are set are the Table's own commands (ui/os/app/tabletop.js), and so are the lanes of a dial (tabletop.gesture).
// What it all does with light is ui/room/optics.js. No drawing here.
(function () {
'use strict';
const { S88: M, S88C: C, S88App: A, S88Ops: O } = /** @type {any} */ (window), T = /** @type {any} */ (window).S88Tabletop;
const msg = /** @type {any} */ (window).S88L10n.t, icon = 'pVid', AIMS = ['camera', 'kaleidoscope'], LFOS = 8, SWAYS = 32, LEAST = 1 / 16, FRONT = 3;

const room = (/** @type {any} */ s) => s.tracks.findIndex((/** @type {any} */ x) => x.host?.id === T.ID);
const read = (/** @type {any} */ s) => { const t = room(s); return t < 0 ? null : T.state(s.tracks[t].host.state, T.loop(s)); };
const swaysOf = (/** @type {any} */ s) => s.optics?.sways || [];
/** a thing by its slot or its name @param {any} q @param {any} v */
const find = (q, v) => (q == null || v == null ? null : T.at(q, typeof v === 'string' ? T.slotFor(q, v) : v));
/** a dial that names a thing by its slot, 0 for none: where it is set for that slot */
const points = (/** @type {any} */ t, /** @type {string} */ key, /** @type {number} */ slot) => { const d = T.dial(T.kind(t.kind), key); return (slot + 1 - d.lo) / (d.hi - d.lo) * 100; };
const filmOf = (/** @type {any} */ t) => 'camera:' + t.slot;
const set = (/** @type {any} */ c, /** @type {any} */ q, /** @type {any} */ t, /** @type {string} */ key, /** @type {number} */ value) => { const next = T.acts.set(q, { slot: t.slot, key, value }, T.loop(c.s)); return typeof next === 'string' ? { why: next } : { ops: [O.set(['tracks', room(c.s), 'host', 'state'], next)] }; };
const round = (/** @type {number} */ v) => Math.round(v * 1e4) / 1e4;

/** what each does: { ops } or { why } */
const DOES = /** @type {Record<string, (c: any, a: any) => any>} */ ({
  /** a camera, or a kaleidoscope, at a thing. at: none, and it looks straight on */
  aim(c, a) {
    const q = read(c.s); if (!q) return { why: msg('tabletop-why-no-table') }; const t = find(q, a.slot); if (!t || !AIMS.includes(t.kind)) return { why: msg('optics-why-no-camera') };
    const to = a.at == null ? null : find(q, a.at); if (a.at != null && !to) return { why: msg('tabletop-why-no-thing') }; if (to && to.slot === t.slot) return { why: msg('optics-why-itself') };
    return set(c, q, t, 'AIM', points(t, 'AIM', to ? to.slot : -1));
  },
  /** what a screen shows. film: a camera; none, and it is the first there is */
  show(c, a) {
    const q = read(c.s); if (!q) return { why: msg('tabletop-why-no-table') }; const t = find(q, a.slot); if (!t || t.kind !== 'screen') return { why: msg('optics-why-no-screen') };
    const of = a.film == null ? null : find(q, a.film); if (a.film != null && !(of && AIMS.includes(of.kind))) return { why: msg('optics-why-no-camera') };
    return set(c, q, t, 'SHOWS', points(t, 'SHOWS', of ? of.slot : -1));
  },
  /** a dial of any thing moved by an LFO of the Table's track, so far each way, in hundredths of the dial. amount 0: no more */
  sway(c, a) {
    const q = read(c.s); if (!q) return { why: msg('tabletop-why-no-table') }; const t = find(q, a.slot); if (!t) return { why: msg('tabletop-why-no-thing') };
    if (!T.dial(T.kind(t.kind), a.key)) return { why: msg('tabletop-why-no-dial') }; if (!(a.lfo >= 1 && a.lfo <= LFOS)) return { why: msg('optics-why-no-lfo', { most: LFOS }) };
    const was = swaysOf(c.s), rest = was.filter((/** @type {any} */ x) => !(x[0] === t.slot && x[1] === a.key && x[2] === a.lfo) && T.at(q, x[0])), v = Math.max(-100, Math.min(100, a.amount)); // (what moved a thing that is gone goes too)
    if (v && rest.length >= SWAYS) return { why: msg('optics-why-many', { most: SWAYS }) };
    return { ops: [O.set(['optics'], { ...(c.s.optics || {}), sways: v ? [...rest, [t.slot, a.key, a.lfo, v]] : rest })] };
  },
  /** a camera's film into a scene, from a beat of it on. Where another camera is shown on that layer it is cut there, and the rest of its time is this one's */
  film(c, a) {
    const q = read(c.s); if (!q) return { why: msg('tabletop-why-no-table') }; const t = find(q, a.slot); if (!t || !AIMS.includes(t.kind)) return { why: msg('optics-why-no-camera') };
    const F = A.film, i = a.i ?? 0, shot = F.shotAt(c.s, { i }); if (!shot) return { why: msg('optics-why-no-scene') };
    const all = F.beatsOf(c.s, { i }), at = round(Math.max(0, Math.min(all - LEAST, a.at ?? 0))), layer = a.layer ?? FRONT; let end = a.len > 0 ? Math.min(all, at + a.len) : all;
    const ops = F.inScene(c, { i }, (/** @type {any[]} */ l) => {
      for (let k = l.length; k--;) { const o = l[k]; if (o.kind !== 'CLIP' || !/^camera:/.test(o.clip || '') || (o.layer || 0) !== layer) continue; const from = o.at || 0, to = o.len > 0 ? from + o.len : all; if (to <= at || from >= end) continue; if (from < at) { o.len = round(at - from); if (!(a.len > 0)) end = Math.min(end, to); } else if (from > at && !(a.len > 0)) end = Math.min(end, from); else if (to > end) { o.at = round(end); o.len = round(to - end); } else l.splice(k, 1); }
      const POSE = { x: 50, y: 50, w: 100, h: 100, scale: 100, rot: 0, opacity: 100 };
      l.push({ kind: 'CLIP', id: F.fresh(F.shots(c.s, { i }), 'o')(), clip: filmOf(t), name: T.called(q, t), clipLook: 'RAW', color: '#ffffff', layer, visible: true, at, len: end >= all ? 0 : round(end - at), start: { ...POSE }, end: { ...POSE } });
    });
    return { ops };
  },
});
const NEED = (/** @type {any} */ like, /** @type {string} */ kind) => (/** @type {any} */ c) => { const q = read(c.s); return !q ? ['tabletop.use', { preset: 'drums' }] : q.things.some(like) ? null : ['tabletop.add', { kind }]; };
const camera = (/** @type {any} */ x) => AIMS.includes(x.kind), first = (/** @type {any} */ c, /** @type {any} */ like) => read(c.s)?.things.find(like);
const act = (/** @type {string} */ name, /** @type {any} */ args, /** @type {any} */ more) => ({
  id: 'optics.' + name, args, writes: ['tracks'], icon, label: () => msg('optics-' + name), tip: () => msg('optics-' + name + '-tip'),
  when: (/** @type {any} */ c, /** @type {any} */ a) => Object.keys(args).some(k => !args[k].endsWith('?') && a[k] == null) || !DOES[name](c, a).why,
  whyNot: (/** @type {any} */ c, /** @type {any} */ a) => DOES[name](c, a).why || '',
  run: (/** @type {any} */ c, /** @type {any} */ a) => { const ops = DOES[name](c, a).ops; return ops && ops.length ? ops : null; }, ...more });
C.about({ 'optics.aim.slot': { tip: 'A camera or a kaleidoscope, by its name on the Table' }, 'optics.aim.at': { tip: 'The thing it looks at: Snare drum. Without it, straight on' }, 'optics.show.film': { tip: 'The camera, by its name. Without it, the first there is' },
  'optics.sway.lfo': { tip: 'Which LFO of the Table\u2019s track, from 1' }, 'optics.sway.amount': { tip: 'How far each way, in hundredths of the dial. 0: no more' }, 'optics.film.i': { tip: 'The scene, from 0' }, 'optics.film.at': { tip: 'The beat of the scene it comes in on' }, 'optics.film.layer': { tip: 'From 0, the front, to 3, behind all' } });
C.defs('optics', [
  act('aim', { slot: 'int|str', at: 'int|str?' }, { needs: NEED(camera, 'camera'), gen: (/** @type {any} */ c) => { const t = first(c, camera), o = t && first(c, (/** @type {any} */ x) => x.slot !== t.slot); return t && o ? { slot: t.slot, at: o.slot } : null; }, examples: [{ say: 'the camera at the snare drum', args: { slot: 'Film camera', at: 'Snare drum' } }] }),
  act('show', { slot: 'int|str', film: 'int|str?' }, { needs: NEED((/** @type {any} */ x) => x.kind === 'screen', 'screen'), gen: (/** @type {any} */ c) => { const t = first(c, (/** @type {any} */ x) => x.kind === 'screen'); return t ? { slot: t.slot } : null; } }),
  act('sway', { slot: 'int|str', key: 'str', lfo: 'int', amount: 'num' }, { writes: ['optics'], needs: NEED(camera, 'camera'), gen: (/** @type {any} */ c, /** @type {any} */ r) => { const t = first(c, camera); return t ? { slot: t.slot, key: 'HIGH', lfo: 1, amount: 5 + Math.floor(r() * 40) } : null; } }),
  act('film', { slot: 'int|str', i: 'int?', at: 'num?', len: 'num?', layer: 'int?' }, { writes: ['film', 'sections.*.picture'], needs: NEED(camera, 'camera'), gen: (/** @type {any} */ c) => { const t = first(c, camera); return t ? { slot: t.slot, i: 0 } : null; } }),
]);
A.optics = { sways: () => swaysOf(M.song), filmOf, AIMS };
})();
