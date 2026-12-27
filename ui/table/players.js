// A BAND IN A ROOM, as it is said on the Table's page (docs/ROOM.md): who plays a thing, at the thing itself, and the room about them:
// its size, its walls and one slider from dry to room. All of it is commands (ui/os/app/stand.js); ui/table/page.js puts these in its place.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
/** @param {any} on what the page gives: its buttons, its sets, its slider and how it runs a command */
const make = ({ btn, set, byDrag, run, say, choose }) => {
  const { S88: M, S88C: C, S88App: A, S88Tabletop: T, S88Plain: P } = root, S = T.stands;
  const track = k => msg('stand-track', { name: M.song.tracks[k].name, index: k + 1 }), can = t => S.PLAYED.includes(t.kind) || t.kind === S.SYNTH;
  /** who plays thing T, and the menu that changes it. Null: nobody can */
  const at = t => {
    if (!can(t)) return null; const who = A.standBy(t.slot), names = who.map(track).join(', '), by = track_ => () => run('stand.by', { slot: t.slot, ...(track_ == null ? {} : { track: track_ }) });
    const menu = e => P.menu(e, [...M.song.tracks.map((_, k) => k).filter(k => who.includes(k) || !S.cannot(M.song, k) && (t.kind !== S.SYNTH || S.rackAt(M.song, k))).map(k => ({ label: track(k), on: who.includes(k), go: by(k) })), '-',
      ...t.kind === S.SYNTH ? [] : [{ label: msg('stand-new'), off: M.song.tracks.length >= A.maxTracks(), go: () => run('stand.by', { slot: t.slot, fresh: true }) }], { label: msg('stand-nobody'), on: !who.length, go: by(null) }], { label: msg('stand-by') });
    return btn(who.length ? msg('stand-played', { name: names }) : msg('stand-nobody'), 'down', menu, { menu: true, k: 'who', tip: msg('stand-by-tip') });
  };
  const SIZES = [['booth', 400, 300, 240], ['studio', 900, 700, 320], ['hall', 2000, 2600, 900], ['church', 3000, 4000, 1500]];
  const nearest = q => SIZES.reduce((a, b) => (Math.abs(Math.log(b[1] * b[2] / (q.w * q.d))) < Math.abs(Math.log(a[1] * a[2] / (q.w * q.d))) ? b : a))[0];
  const sized = id => { const z = SIZES.find(x => x[0] === id); run('room.size', { w: z[1], d: z[2], h: z[3] }); };
  /** the room, if it has walls */
  const about = s => {
    const q = s.room; if (!q) return null;
    return set(msg('stand-room'), byDrag(msg('room-mix'), q.mix, 0, 100, v => root.S88Units.percent(v), (mix, g) => run('room.size', { mix }, g), { def: 50, about: msg('room-mix-tip') }),
      P.choice(msg('room-size'), SIZES.map(z => [z[0], msg('room-size-' + z[0])]), nearest(q), sized),
      P.choice(msg('room-walls'), T.WALLS.map(w => [w, msg('room-walls-' + w.toLowerCase())]), q.walls, walls => run('room.size', { walls })));
  };
  /** another player: what it plays, stood in the room with a track of its own */
  const add = kind => { if (run('stand.add', { kind }) === false) return; const t = A.tabletop().things.at(-1); choose('g' + t.slot); say(msg('stand-played', { name: track(A.standBy(t.slot)[0]) })); };
  /** the tracks whose own synth can stand here as itself, and does not yet */
  const free = () => M.song.tracks.map((_, k) => k).filter(k => S.rackAt(M.song, k) && !S.cannot(M.song, k) && S.slotAt(M.song, k) < 0);
  const put = k => { if (run('stand.put', { t: k, kind: S.SYNTH }) !== false) choose('g' + A.standOf(k).slot); };
  const synths = () => free().map(k => ({ label: track(k), go: () => put(k) }));
  /** what can be played, with somebody to play it; then a heading for the same without */
  const kinds = () => { const l = root.S88C.when('stand.add', { kind: 'piano' }) ? A.standKinds().filter(k => k.value !== S.SYNTH).map(k => ({ label: k.label, go: () => add(k.value) })) : []; return l.length ? [{ head: msg('room-with-player') }, ...l, { head: msg('room-alone') }] : []; };
  /** the room itself: how large it is, or none */
  const rooms = () => { const now = A.tabletop()?.room; return [...SIZES.map(z => ({ label: msg('room-size-' + z[0]), on: !!now && nearest(now) === z[0], go: () => sized(z[0]) })), { label: msg('room-none'), on: !now, go: () => run('room.size', { off: true }) }, '-']; };
  /** the track that hands on the page play: whoever stands at the thing they are at, or the Table's own */
  const hand = (slot, own) => A.standBy(slot)[0] ?? own;
  /** what a knob of the rack at a synth is called; and a rod turns another, from a menu */
  const knobs = slot => { const k = A.standBy(slot)[0]; return k == null ? [] : root.S88Hosts.params(M.song, k).filter(p => !p.main && p.node); }, knob = (slot, key) => knobs(slot).find(p => p.key === key)?.name || key;
  const turns = t => (t.kind !== S.SYNTH || !t.knob && !knobs(t.slot).length ? null : btn(t.knob ? msg('stand-turns', { knob: knob(t.slot, t.knob) }) : msg('stand-turns-loud'), 'down', e => P.menu(e, [{ label: msg('stand-turns-loud'), on: !t.knob, go: () => run('stand.knob', { slot: t.slot }) }, '-', ...knobs(t.slot).map(p => ({ label: p.name, on: p.key === t.knob, go: () => run('stand.knob', { slot: t.slot, key: p.key }) }))], { label: msg('stand-knob') }), { menu: true, k: 'knob', tip: msg('stand-knob-tip') }));
  /** whether a synth hears the room in its own input. Null: it has none */
  const hears = t => (t.kind !== S.SYNTH || !t.hears && !C.when('stand.hear', { slot: t.slot }) ? null : btn(msg('stand-hear'), null, () => run('stand.hear', { slot: t.slot, on: !t.hears }), { on: !!t.hears, k: 'hears', tip: msg('stand-hear-tip') }));
  /** the rack's own page, where every knob can be reached without a hand in the picture. Null: it is no synth, or nobody's */
  const panel = t => { const k = t.kind === S.SYNTH ? A.standBy(t.slot)[0] : null; return k == null ? null : btn(msg('stand-panel'), null, () => { const { page } = (root.parent.S88Surface || root.S88Surface); page.g.U.t = k; page.enter('room:face'); }, { tip: msg('stand-panel-tip'), k: 'panel' }); };
  /** where its loudspeaker is, in numbers */
  const speaker = t => {
    if (!t.horn) return null; const [x, y, turn] = t.horn, w = t.turn * Math.PI / 180, go = (k, v, g) => run('stand.speaker', { slot: t.slot, [k]: v }, g), cm = v => msg('tabletop-cm', { value: Math.round(v) });
    return set(msg('stand-its-speaker'), byDrag(msg('tabletop-across'), t.x + x * Math.cos(w) - y * Math.sin(w), -400, 400, cm, (v, g) => go('x', v, g)), byDrag(msg('tabletop-toward'), t.y + x * Math.sin(w) + y * Math.cos(w), -400, 400, cm, (v, g) => go('y', v, g)),
      byDrag(msg('tabletop-faces'), ((t.turn + turn) % 360 + 360) % 360, 0, 359, v => Math.round(v) + '°', (v, g) => go('turn', v, g)));
  };
  return { at, about, kinds, synths, rooms, hand, knob, turns, hears, panel, speaker };
};
root.S88TablePlayers = { make };
})(typeof window !== 'undefined' ? window : globalThis);
