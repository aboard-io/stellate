// A BAND IN A ROOM, as it is said on the Table's page (docs/ROOM.md): who plays a thing, at the thing itself, and the room about them:
// its size, its walls and one slider from dry to room. All of it is commands (ui/os/app/stand.js); ui/table/page.js puts these in its place.
(function (/** @type {Window & typeof globalThis} */ root) {
'use strict';
const msg = root.S88L10n.t;
// A rack is a view of the owner's inserts. A stand points to the close
// signal and the tabletop track to the pair. Never copy DSP into a thing.
/** @param {Song} song @param {number} owner @param {(tr: Track) => Array<Insert | null | undefined>} inserts @returns {TableRackRow[]} */
function racks(song, owner, inserts) {
  if (owner < 0) return [];
  return song.tracks.flatMap((tr, t) => {
    const host = tr.host;
    if (t !== owner && host?.id !== 'stand') return [];
    const hostState = /** @type {{ slot?: number } | undefined} */ (host?.state);
    return [{ t, slot: t === owner ? null : (hostState?.slot ?? null), name: tr.name,
      units: inserts(tr).flatMap((x, slot) => x && x.type !== 'OFF'
        ? [{ slot, type: x.type, on: x.on !== 0, mix: x.mix ?? 100, ...(x.p ? { p: x.p } : {}), ...(x.mode !== undefined ? { mode: x.mode } : {}), ...(x.sync !== undefined ? { sync: x.sync } : {}), ...(x.prog !== undefined ? { prog: x.prog } : {}) }] : []) }];
  });
}
/** @param {TablePlayersOptions} on what the page gives: its buttons, its sets, its slider and how it runs a command @returns {TablePlayersController} */
const make = ({ btn, set, byDrag, run, say, choose }) => {
  const { S88: M, S88C: C, S88App: A, S88Tabletop: T, S88Plain: P } = root, S = T.stands;
  const track = (/** @type {number} */ k) => msg('stand-track', { name: M.song.tracks[k]?.name || '', index: k + 1 }), can = (/** @type {TableThing} */ t) => S.PLAYED.includes(t.kind) || [S.SYNTH, S.SPEAKER].includes(t.kind);
  /** who plays thing T, and the menu that changes it. Null: nobody can @param {TableThing} t */
  const at = t => {
    if (!can(t)) return null; const who = A.standBy(t.slot), names = who.map(track).join(', '), by = (/** @type {number | null} */ track_) => () => run('stand.by', { slot: t.slot, ...(track_ == null ? {} : { track: track_ }) });
    /** @param {HTMLElement} e */
    const menu = e => P.menu(e, [...M.song.tracks.map((_, k) => k).filter(k => who.includes(k) || !S.cannot(M.song, k) && (t.kind !== S.SYNTH || S.rackAt(M.song, k))).map(k => ({ label: track(k), on: who.includes(k), go: by(k) })), '-',
      ...(t.kind === S.SYNTH ? [] : [{ label: msg('stand-new'), off: M.song.tracks.length >= A.maxTracks(), go: () => run('stand.by', { slot: t.slot, fresh: true }) }]), { label: msg('stand-nobody'), on: !who.length, go: by(null) }], { label: msg('stand-by') });
    return btn(who.length ? msg('stand-played', { name: names }) : msg('stand-nobody'), 'down', menu, { menu: true, k: 'who', tip: msg('stand-by-tip') });
  };
  /** @type {Array<[string, number, number, number]>} */
  const SIZES = [['booth', 400, 300, 240], ['studio', 900, 700, 320], ['hall', 2000, 2600, 900], ['church', 3000, 4000, 1500]];
  const nearest = (/** @type {TableRoomBox} */ q) => SIZES.reduce((a, b) => (Math.abs(Math.log(b[1] * b[2] / (q.w * q.d))) < Math.abs(Math.log(a[1] * a[2] / (q.w * q.d))) ? b : a))[0];
  const sized = (/** @type {string} */ id) => { const z = SIZES.find(x => x[0] === id); if (z) run('room.size', { w: z[1], d: z[2], h: z[3] }); };
  /** @type {Record<string, string>} */
  const WALL_KEY = { curtain: 'room-walls-curtain', wood: 'room-walls-wood', plaster: 'room-walls-plaster', stone: 'room-walls-stone', felt: 'room-walls-felt', glass: 'room-walls-glass' };
  /** @type {Record<string, string>} */
  const SIZE_KEY = { booth: 'room-size-booth', studio: 'room-size-studio', hall: 'room-size-hall', church: 'room-size-church' };
  /** @param {string} a @param {string} b @returns {[string, string]} */
  const pair = (a, b) => [a, b];
  /** the room, if it has walls @param {TableState} s */
  const about = s => {
    const q = s.room; if (!q) return null;
    const walls = P.choice(msg('room-walls'), T.WALLS.map(w => { const wk = Object.hasOwn(WALL_KEY, w.toLowerCase()) ? WALL_KEY[w.toLowerCase()] : ''; return pair(w, wk ? msg(wk) : w); }), q.walls, walls_ => run('room.size', { walls: walls_ }));
    walls.classList.add('tb-finishes');
    return set(msg('stand-room'), byDrag(msg('room-mix'), q.mix, 0, 100, v => root.S88Units.percent(v), (mix, g) => run('room.size', { mix }, g), { def: 50, about: msg('room-mix-tip') }),
      P.choice(msg('room-size'), SIZES.map(z => { const zk = Object.hasOwn(SIZE_KEY, z[0]) ? SIZE_KEY[z[0]] : ''; return pair(z[0], zk ? msg(zk) : z[0]); }), nearest(q), sized),
      walls);
  };
  /** @type {Set<string>} */
  const expanded = new Set();
  const snapshot = () => racks(M.song, A.tabletopTrack(), A.inserts);
  /** @param {number | null} slot @returns {HTMLElement[]} */
  const rack = slot => snapshot().filter(row => row.slot === slot).flatMap(({ t, units: rowUnits }) => {
    const name = track(t), { h } = P, addLabel = msg('mixer-add-effect-to', { name });
    const available = () => [...new Set(['PLATE', 'ROOM', 'HALL', ...root.S88D.INSERTS])].filter(type => type !== 'OFF' && root.S88C.when('insert.add', { t, type }));
    /** @param {TableRackUnit} x */
    const unit = x => {
      const atArgs = { t, slot: x.slot }, id = 'rack-' + t + '-' + x.slot;
      const label = msg('mixer-effect-of', { effect: x.type, track: name });
      const params = root.S88D.insertParams(x, M.song);
      const face = h('div', { class: 'tb-unit' },
        btn(x.type, null, () => run('insert.bypass', atArgs), { on: x.on, name: label, tip: msg(x.on ? 'mixer-turn-off' : 'mixer-turn-on'), k: id }),
        byDrag(msg('tabs-mix'), x.mix, 0, 100, v => root.S88Units.percent(v),
          (value, g) => run('insert.mix', { ...atArgs, value: Math.round(value) }, id + g), { def: 100, about: label, id }),
        btn(null, 'bin', () => run('insert.remove', atArgs), { name: msg('app-remove') + ' ' + label, k: id + '-remove' }));
      const key = id + '-' + x.type;
      const controls = params.length ? h('details', { class: 'tb-params' },
        h('summary', null, msg('mod-settings')), ...params.map((q, k) =>
          byDrag(q.label, x.p?.[k] ?? q.def, q.min ?? 0, q.max ?? 100,
            v => q.list?.[Math.round(v)] ?? String(v),
            (value, g) => run('insert.param', { ...atArgs, k, value }, key + '-' + k + g),
            { id: key + '-' + k, def: q.def, about: q.help || q.label, step: q.step || 1 }))) : null;
      if (controls instanceof HTMLDetailsElement) {
        controls.open = expanded.has(key);
        controls.ontoggle = () => { if (controls.open) expanded.add(key); else expanded.delete(key); };
      }
      return h('div', { class: 'tb-case', 'data-unit': x.type }, face, controls);
    };
    const section = set(msg('mixer-effects') + ' · ' + name, ...rowUnits.map(unit),
      btn(msg('districts-add-effect'), 'down', el => P.menu(el, available().map(type =>
        ({ label: type, go: () => run('insert.add', { t, type }) })), { label: addLabel }),
        { menu: true, k: 'rack-add-' + t, name: addLabel, off: !available().length }));
    if (!section) return [];
    section.classList.add('tb-rack');
    return [section];
  });
  /** another player: what it plays, stood in the room with a track of its own @param {string} kind */
  const add = kind => { if (run('stand.add', { kind }) === false) return; const t = A.tabletop()?.things.at(-1); if (!t) return; choose('g' + t.slot); const first = A.standBy(t.slot)[0]; if (first != null) say(msg('stand-played', { name: track(first) })); };
  /** the tracks whose own synth can stand here as itself, and does not yet */
  const free = () => M.song.tracks.map((_, k) => k).filter(k => S.rackAt(M.song, k) && !S.cannot(M.song, k) && S.slotAt(M.song, k) < 0);
  const put = (/** @type {number} */ k) => { if (run('stand.put', { t: k, kind: S.SYNTH }) !== false) { const st = A.standOf(k); if (st) choose('g' + st.slot); } };
  const synths = () => free().map(k => ({ label: track(k), go: () => put(k) }));
  /** what can be played, with somebody to play it; then a heading for the same without @returns {PlainMenuItem[]} */
  const kinds = () => { const l = root.S88C.when('stand.add', { kind: 'piano' }) ? A.standKinds().filter(k => S.PLAYED.includes(k.value)).map(k => ({ label: k.label, go: () => add(k.value) })) : []; return l.length ? [{ head: msg('room-with-player') }, ...l, { head: msg('room-alone') }] : []; };
  /** the room itself: how large it is, or none @returns {Array<PlainMenuItem | '-'>} */
  const rooms = () => { const now = A.tabletop()?.room; return [...SIZES.map(z => { const zk = Object.hasOwn(SIZE_KEY, z[0]) ? SIZE_KEY[z[0]] : ''; return { label: zk ? msg(zk) : z[0], on: !!now && nearest(now) === z[0], go: () => sized(z[0]) }; }), { label: msg('room-none'), on: !now, go: () => run('room.size', { off: true }) }, '-']; };
  /** the track that hands on the page play: whoever stands at the thing they are at, or the Table's own @param {number} slot @param {number} own */
  const hand = (slot, own) => A.standBy(slot)[0] ?? own;
  /** what a knob of the rack at a synth is called; and a rod turns another, from a menu @param {number} slot @returns {Array<{ key: string, name: string, main?: boolean, node?: unknown }>} */
  const knobs = slot => { const k = A.standBy(slot)[0]; return k == null ? [] : /** @type {Array<{ key: string, name: string, main?: boolean, node?: unknown }>} */ (root.S88Hosts.params(M.song, k)).filter(p => !p.main && p.node); };
  const knob = (/** @type {number} */ slot, /** @type {string} */ key) => knobs(slot).find(p => p.key === key)?.name || key;
  /** @param {TableThing} t */
  const turns = t => (t.kind !== S.SYNTH || !t.knob && !knobs(t.slot).length ? null : btn(t.knob ? msg('stand-turns', { knob: knob(t.slot, t.knob) }) : msg('stand-turns-loud'), 'down', e => P.menu(e, [{ label: msg('stand-turns-loud'), on: !t.knob, go: () => run('stand.knob', { slot: t.slot }) }, '-', ...knobs(t.slot).map(p => ({ label: p.name, on: p.key === t.knob, go: () => run('stand.knob', { slot: t.slot, key: p.key }) }))], { label: msg('stand-knob') }), { menu: true, k: 'knob', tip: msg('stand-knob-tip') }));
  /** whether a synth hears the room in its own input. Null: it has none @param {TableThing} t */
  const hears = t => (t.kind !== S.SYNTH || !t.hears && !C.when('stand.hear', { slot: t.slot }) ? null : btn(msg('stand-hear'), null, () => run('stand.hear', { slot: t.slot, on: !t.hears }), { on: !!t.hears, k: 'hears', tip: msg('stand-hear-tip') }));
  /** the rack's own page, where every knob can be reached without a hand in the picture. Null: it is no synth, or nobody's @param {TableThing} t */
  const panel = t => { const k = t.kind === S.SYNTH ? A.standBy(t.slot)[0] : null; return k == null ? null : btn(msg('stand-panel'), null, () => { const surface = /** @type {{ page?: { g: { U: { t: number } }; enter(name: string): void } } | undefined} */ (/** @type {unknown} */ (root.parent?.S88Surface || root.S88Surface)); if (surface?.page) { surface.page.g.U.t = k; surface.page.enter('room:face'); } }, { tip: msg('stand-panel-tip'), k: 'panel' }); };
  /** where its loudspeaker is, in numbers @param {TableThing} t */
  const speaker = t => {
    if (!t.horn) return null; const [x, y, turn] = t.horn, w = t.turn * Math.PI / 180, go = (/** @type {string} */ k, /** @type {number} */ v, /** @type {string} */ g) => run('stand.speaker', { slot: t.slot, [k]: v }, g), cm = (/** @type {number} */ v) => msg('tabletop-cm', { value: Math.round(v) });
    return set(msg('stand-its-speaker'), byDrag(msg('tabletop-across'), t.x + x * Math.cos(w) - y * Math.sin(w), -400, 400, cm, (v, g) => go('x', v, g)), byDrag(msg('tabletop-toward'), t.y + x * Math.sin(w) + y * Math.cos(w), -400, 400, cm, (v, g) => go('y', v, g)),
      byDrag(msg('tabletop-faces'), ((t.turn + turn) % 360 + 360) % 360, 0, 359, v => Math.round(v) + '°', (v, g) => go('turn', v, g)));
  };
  // A cabinet addresses a stand by the instrument's stable slot. Zero is
  // the pair. A removed stand leaves its cabinet empty until repatched.
  const strip = (/** @type {TableThing} */ t) => Math.round(T.value(t, 'STRIP') * T.MOST / 100) - 1;
  const target = (/** @type {TableThing} */ t) => strip(t) < 0 ? null : strip(t);
  const units = (/** @type {TableThing} */ t) => snapshot().filter(row => row.slot === target(t)).flatMap(row => row.units);
  /** @param {TableThing} t */
  const cabinet = t => {
    const rows = snapshot(), label = T.dial(T.kind(t.kind), 'STRIP').name;
    const menu = (/** @type {HTMLElement} */ el) => P.menu(el, rows.map(row => ({
      label: track(row.t), on: target(t) === row.slot,
      go: () => run('room.set', { slot: t.slot, key: 'STRIP', value: row.slot == null ? 0 : (row.slot + 1) * 100 / T.MOST }),
    })), { label });
    const chosen = rows.find(row => row.slot === target(t));
    const head = btn(label + ' · ' + (chosen ? track(chosen.t) : msg('stand-nobody')), 'down', menu,
      { menu: true, k: 'rack-strip-' + t.slot });
    return head ? [head, ...rack(target(t))] : rack(target(t));
  };
  return { at, about, kinds, synths, rooms, hand, knob, turns, hears, panel, speaker, snapshot, rack, cabinet, units };
};
root.S88TablePlayers = { make, racks };
})(/** @type {Window & typeof globalThis} */ (typeof window !== 'undefined' ? window : globalThis));
