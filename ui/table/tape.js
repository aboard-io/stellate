// THE TAPE IN THE ROOM (docs/ROOM.md, docs/TAPE-TABLE.md): the hand on its heads, posts, logs, magnets and marbles, what is said of
// each under the picture, and the loop as a length of time. The page (ui/table/page.js) has the room, what is chosen and the finger;
// this has what is particular to tape. It changes nothing itself: every press and drag is one of the commands of
// ui/os/app/tape-table.js, and one drag is one step of undo.
//   const parts = S88TableTape.make({ run, btn, set, say, says, hush, room, table, taped, choose, sel, paint, canvas, stage })
// A part is called by its number, which stays its own whatever is taken away: h0..h3 the heads, t7 the thing with the number 7. The
// picture and the path know it by its place in the list: at(id) and named(id) go from one to the other.
// Drag a head along the tape, a post or a log anywhere, the arrows beside what is chosen up and down, the ring round a log to turn it,
// the tape itself to pull it by hand, a marble to put it down or, let go on the move, to roll it.
// Defines window.S88TableTape.
(function (/** @type {Window & typeof globalThis} */ root) {
'use strict';
const msg = root.S88L10n.t, Path = root.S88TapePath, Time = root.S88TapeTime;
/** @param {TapeTableState} table @param {string} id */
const stopOf = (table, id) => { const stop = Time.item(table, id); if (!stop) throw new TypeError('Missing tape stop'); return stop; };
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const nice = (/** @type {string} */ t) => (t[0] || '') + t.slice(1).toLowerCase();
/** @type {Record<string, string>} */
const TAPE_W = {
  'is-post': 'room-tape-is-post', 'is-hook': 'room-tape-is-hook', 'is-pulley': 'room-tape-is-pulley', 'is-weight': 'room-tape-is-weight',
  'is-pine': 'room-tape-is-pine', 'is-birch': 'room-tape-is-birch', 'is-oak': 'room-tape-is-oak', 'is-sandpaper': 'room-tape-is-sandpaper',
  'is-stone': 'room-tape-is-stone', 'is-glass': 'room-tape-is-glass', 'is-felt': 'room-tape-is-felt', 'is-iron': 'room-tape-is-iron',
  'is-tin': 'room-tape-is-tin', 'is-ice': 'room-tape-is-ice', 'is-honey': 'room-tape-is-honey', 'is-magnet': 'room-tape-is-magnet',
  'is-marble': 'room-tape-is-marble', 'is-cam': 'room-tape-is-cam', 'is-hammer': 'room-tape-is-hammer', 'is-arm': 'room-tape-is-arm',
  'is-roller': 'room-tape-is-roller', 'is-pinch': 'room-tape-is-pinch', 'is-mark': 'room-tape-is-mark',
  'does-holds': 'room-tape-does-holds', 'does-wears': 'room-tape-does-wears', 'does-moves': 'room-tape-does-moves', 'does-marks': 'room-tape-does-marks',
  'head-off': 'room-tape-head-off', 'head-off-about': 'room-tape-head-off-about', 'head-play': 'room-tape-head-play', 'head-play-about': 'room-tape-head-play-about',
  'head-record': 'room-tape-head-record', 'head-record-about': 'room-tape-head-record-about', 'head-erase': 'room-tape-head-erase', 'head-erase-about': 'room-tape-head-erase-about',
  'head-loss': 'room-tape-head-loss', 'head-loss-about': 'room-tape-head-loss-about',
  'fault-bias': 'room-tape-fault-bias', 'fault-drive': 'room-tape-fault-drive', 'fault-dc': 'room-tape-fault-dc', 'fault-unsteady': 'room-tape-fault-unsteady',
  'fault-worn': 'room-tape-fault-worn', 'fault-dirt': 'room-tape-fault-dirt', 'fault-cakes': 'room-tape-fault-cakes', 'fault-tilt': 'room-tape-fault-tilt',
  'fault-magnet': 'room-tape-fault-magnet', 'fault-loose': 'room-tape-fault-loose', 'fault-crack': 'room-tape-fault-crack', 'fault-left': 'room-tape-fault-left',
  'fault-right': 'room-tape-fault-right', 'fault-hum': 'room-tape-fault-hum', 'fault-cross': 'room-tape-fault-cross',
  level: 'room-tape-level', pan: 'room-tape-pan', place: 'room-tape-place', height: 'room-tape-height', size: 'room-tape-size',
  strength: 'room-tape-strength', swing: 'room-tape-swing', 'swing-time': 'room-tape-swing-time', 'swings-every': 'room-tape-swings-every',
  'strikes-every': 'room-tape-strikes-every', 'turns-every': 'room-tape-turns-every', every: 'room-tape-every', seconds: 'room-tape-seconds',
  weight: 'room-tape-weight', lump: 'room-tape-lump', spring: 'room-tape-spring', stick: 'room-tape-stick', force: 'room-tape-force',
  bunch: 'room-tape-bunch', press: 'room-tape-press', rough: 'room-tape-rough', wobble: 'room-tape-wobble', turning: 'room-tape-turning',
  face: 'room-tape-face', floor: 'room-tape-floor', tilt: 'room-tape-tilt', rocks: 'room-tape-rocks', leans: 'room-tape-leans',
  dish: 'room-tape-dish', speed: 'room-tape-speed', splice: 'room-tape-splice', hiss: 'room-tape-hiss', feedback: 'room-tape-feedback',
  keep: 'room-tape-keep', sound: 'room-tape-sound', 'in-time': 'room-tape-in-time', 'on-it': 'room-tape-on-it', 'by-the-tape': 'room-tape-by-the-tape',
  records: 'room-tape-records', waiting: 'room-tape-waiting', held: 'room-tape-held', dry: 'room-tape-dry',
};
/** @type {Record<string, string>} */
const TAPE_OLD = {
  'a-beat-less': 'tape-table-a-beat-less', 'a-beat-more': 'tape-table-a-beat-more', 'a-drone': 'tape-table-a-drone',
  'a-drone-from-the-drone-lab': 'tape-table-a-drone-from-the-drone-lab', 'a-held-chord': 'tape-table-a-held-chord',
  'a-sound-for-the-tape': 'tape-table-a-sound-for-the-tape', 'add-a-sound': 'tape-table-add-a-sound', after: 'tape-table-after',
  'after-what': 'tape-table-after-what', backwards: 'tape-table-backwards', by: 'tape-table-by', 'by-hand': 'tape-table-by-hand',
  clean: 'tape-table-clean', clock: 'tape-table-clock', condition: 'tape-table-condition', 'drag-up-and-down': 'tape-table-drag-up-and-down',
  erase: 'tape-table-erase', fault: 'tape-table-fault', flick: 'tape-table-flick', 'folds-back-and-forth': 'tape-table-folds-back-and-forth',
  head: 'tape-table-head', hold: 'tape-table-hold', 'how-long': 'tape-table-how-long', 'how-long-the-loop-is': 'tape-table-how-long-the-loop-is',
  'how-often': 'tape-table-how-often', 'it-is': 'tape-table-it-is', 'keep-it-in-beats-go-by': 'tape-table-keep-it-in-beats-go-by',
  'kept-whatever-moves': 'tape-table-kept-whatever-moves', 'let-it-go': 'tape-table-let-it-go', 'let-laps-go-by-unheard': 'tape-table-let-laps-go-by-unheard',
  loop: 'tape-table-loop', 'the-songs': 'tape-table-the-songs', 'its-own': 'tape-table-its-own', 'made-of': 'tape-table-made-of',
  'more-tape': 'tape-table-more-tape', 'not-kept': 'tape-table-not-kept', nothing: 'tape-table-nothing',
  'nothing-on-the-tape-yet': 'tape-table-nothing-on-the-tape-yet', 'one-long-run': 'tape-table-one-long-run', overdub: 'tape-table-overdub',
  'own-time': 'tape-table-own-time', posts: 'tape-table-posts', record: 'tape-table-record', 'record-a-chord-or-a-drone': 'tape-table-record-a-chord-or-a-drone',
  records: 'tape-table-records', 'rocks-every': 'tape-table-rocks-every', 'run-on': 'tape-table-run-on', 'running-on': 'tape-table-running-on',
  'set-up': 'tape-table-set-up', 'shift-while-you-drag-free': 'tape-table-shift-while-you-drag-free', snap: 'tape-table-snap',
  'snap-to': 'tape-table-snap-to', 'something-wrong-with-it': 'tape-table-something-wrong-with-it', 'start-again': 'tape-table-start-again',
  stopped: 'tape-table-stopped', 'take-away': 'tape-table-take-away', 'take-the-tape-off': 'tape-table-take-the-tape-off',
  tape: 'tape-table-tape', 'the-song': 'tape-table-the-song', 'the-whole-loop': 'tape-table-the-whole-loop', time: 'tape-table-time',
  'turn-when-the-song-is-stopped': 'tape-table-turn-when-the-song-is-stopped', turning: 'tape-table-turning', 'up-and-down': 'tape-table-up-and-down',
  'what-it-is-counted-from': 'tape-table-what-it-is-counted-from', 'what-it-records': 'tape-table-what-it-records', 'whole-bars': 'tape-table-whole-bars',
};
/** @param {string} id */
const w = id => { const k = Object.hasOwn(TAPE_W, id) ? TAPE_W[id] : ''; return k ? msg(k) : id; };
/** @param {string} id */
const old = id => { const k = Object.hasOwn(TAPE_OLD, id) ? TAPE_OLD[id] : ''; return k ? msg(k) : id; };
/** @param {TapeHeadItem | TapeThingItem | null | undefined} t @returns {t is TapeThingItem} */
const isLog = t => !!t && 'x' in t && Path.LOGS.includes(t.kind);
const PLACED = ['MAGNET', 'HAMMER', 'PINCH', 'MARK'], LIFTS = ['POST', 'HOOK', 'PULLEY', 'WEIGHT'], HEADS = ['OFF', 'PLAY', 'RECORD', 'ERASE', 'LOSS'];
const is = (/** @type {string} */ kind) => w('is-' + kind.toLowerCase());

/** @param {TableTapeOptions} on @returns {TableTapeController} */
function make(on) {
  const { run, btn, set, say, says, room, taped, choose, sel, paint, canvas, stage } = on, M = root.S88, A = root.S88App, C = root.S88C, P = root.S88Plain, K = root.S88Controls, h = P.h;
  /** @returns {TapeTableState | null} */
  const tape = () => (taped() ? /** @type {TapeTableState | null} */ (M.song.tapeTable) : null);
  const now = () => A.tapeNow() || {}, Kit = A.tapeKit;
  const at = (/** @type {string} */ id) => { const t = tape(); return t && id ? Kit.placeOf(t, id) : id; };
  const named = (/** @type {string} */ id) => { const t = tape(); return t && id ? Kit.nameOf(t, id) : id; };
  const mine = (/** @type {string} */ id) => id[0] === 't' || id[0] === 'h';
  /** @param {string} id @returns {TapeHeadItem | TapeThingItem | null} */
  const item = id => { const t = tape(), k = +at(id).slice(1); return t ? (id[0] === 'h' ? t.heads[k] : t.things[k]) ?? null : null; };
  const no = (/** @type {string} */ id) => +id.slice(1);
  const ids = () => { const t = tape(); return t ? [...t.heads.map((_, k) => 'h' + k), ...Kit.numbers(t).map(n => 't' + n)] : []; };
  const called = (/** @type {string} */ id) => { const t = tape(); if (!t) return ''; if (id[0] === 'h') return msg('tape-table-head-number', { index: no(id) + 1 }); const x = item(id); if (!x) return ''; const same = t.things.filter(q => q.kind === x.kind); return is(x.kind) + (same.length > 1 ? ' ' + (same.indexOf(/** @type {TapeThingItem} */ (x)) + 1) : ''); };
  const placeName = (/** @type {string} */ id) => called(named(id));

  // ------------------------------------------------------------------ lengths, as tape and as time
  const time = (/** @type {number} */ s) => { const all = Math.round(s), minutes = Math.floor(all / 60), seconds = all % 60; if (s < 59.95) return root.S88Units.seconds(s, { upTo: 1 }); return seconds ? msg('tape-table-minutes-seconds', { minutes, seconds }) : msg('tape-table-minutes', { minutes }); };
  const metres = (/** @type {number} */ cm) => { const m = cm / 100; return msg('unit-m', { value: root.S88Units.number(m, { places: m < 10 ? 2 : m < 100 ? 1 : 0 }) }); };
  const lasts = () => metres(A.tapeLength()) + '\u2002' + (tape()?.lock === 'FREE' ? '' : Time.say(A.tapeSteps()) + '\u2002') + time(A.tapeSecs());
  const how = (/** @type {TapeSectionItem} */ x) => (A.tapeSteps() ? Time.say(x.steps) : time(x.secs));
  const before = (/** @type {string} */ id) => A.tapeSections([at(id)]).find(x => x.b === at(id) && x.a !== at(id));

  // ------------------------------------------------------------------ the controls
  /** @param {string} id @param {Record<string, unknown>} [args] */
  const tip = (id, args) => ({ tip: C.tipOf(id, args), off: !C.when(id, args) });
  /** a control for a command that is a value @param {string} id @param {Record<string, unknown>} args @param {string} label @param {{ look?: string, min?: number, max?: number, def?: number, step?: number, mid?: boolean, size?: string, icon?: string, hue?: string, format?: (v: number) => string }} [o] */
  const dial = (id, args, label, o = {}) => {
    const c = C.get(id);
    if (!c || !K) return h('span');
    const v = c.value, r = v ? C.range(id, args) : c.range, fmt = v && v.fmt;
    return K.control({ k: o.look || id.split('.')[1], id: id + Object.values(args).map(q => '.' + q).join(''), label: w(label), value: v ? C.getValue(id, args) : c.get?.(C.ctx(), args), min: o.min ?? r?.min, max: o.max ?? r?.max, def: o.def ?? r?.def, step: o.step || (v && v.step) || r?.step || 1, about: C.tipOf(id, args), mid: o.mid, size: o.size, icon: o.icon, hue: o.hue, format: o.format || fmt || undefined, set: (/** @type {number} */ value, /** @type {string} */ drag) => run(id, { ...args, value }, 'tape' + drag), done: paint });
  };
  const lab = (/** @type {string} */ word, /** @type {Array<Node | string | null | undefined | false>} */ ...kids) => h('div', { class: 'tt-lab' }, h('span', null, word), ...kids);
  /** @param {string} label @param {string} k @param {string} says_ @param {(e: HTMLElement) => ReadonlyArray<PlainMenuItem | '-' | null | undefined | false>} menu @param {TablePanelBtnOpts} [more] */
  const pickOne = (label, k, says_, menu, more = {}) => btn(says_, 'down', e => P.menu(e, menu(e), { label }), { menu: true, k, name: label, ...more });
  const swing = (/** @type {number} */ v) => { const cm = v * A.tapeLength(); return cm < 100 ? msg('tabletop-cm', { value: Math.round(cm) }) : metres(cm); };
  /** the lengths a stretch may be made, from a to b @param {HTMLElement} e @param {string} a @param {string} b */
  const lengths = (e, a, b) => {
    const t = tape(); if (!t) return;
    const x = A.tapeSections([at(a), at(b)]).find(q => q.a === at(a) && q.b === at(b)), n = A.tapeSteps(), headItem = { head: msg('tape-table-from-to', { from: called(a), to: called(b) }) };
    if (!n) { P.menu(e, [headItem, { label: old('keep-it-in-beats-go-by'), go: () => run('room.tape.lock', { value: 'BARS' }) }], { label: old('how-long') }); return; }
    const part = x ? x.steps : Time.gap(stopOf(t, at(a)).at, stopOf(t, at(b)).at, n), kept = Number(C.get('room.tape.section')?.get?.(C.ctx(), { from: a, to: b }) || 0), go = (/** @type {number} */ value) => run('room.tape.section', { from: a, to: b, value }), g = t.grid || 4, near = Math.max(g, Time.near(part, g)), beat = kept || near;
    P.menu(e, [headItem, ...(Math.abs(part - near) > 0.01 && near < n ? [{ label: Time.say(near), go: () => go(near) }] : []), { label: old('a-beat-more'), off: beat + 4 >= n, go: () => go(beat + 4) }, { label: old('a-beat-less'), off: beat - 4 <= 0, go: () => go(beat - 4) }, '-', ...Time.LENGTHS.filter(l => l[1] < n).map(([label, v]) => ({ label, on: Math.abs(kept - v) < 1e-3, go: () => go(v) })), '-', { label: old('let-it-go'), off: !kept, go: () => go(0) }], { label: old('how-long') });
  };
  /** what is chosen, as so long after another @param {string} id */
  const timing = id => {
    const t = tape(), x = item(id), n = A.tapeSteps(); if (!t || !n || !x || Path.free(x) || x.off) return null;
    const prev = before(id);
    const from = x.after && Time.item(t, x.after) ? named(x.after) : prev ? named(prev.a) : ''; if (!from) return null;
    const gap = (/** @type {string} */ q) => Time.gap(stopOf(t, at(q)).at, x.at, n), part = gap(from), kept = x.after === at(from) ? ((x.gap ?? 0) < 0 ? (x.gap ?? 0) + n : (x.gap ?? 0)) : 0, off = kept && Math.abs(part - kept) > 0.01, stops = Time.stops(t, ids().map(at).filter(q => q[0] === 'h' || t.things[+q.slice(1)]?.kind !== 'POST')).map(named).filter(q => q !== id);
    return set(w('in-time'), lab(old('after'), pickOne(old('after-what'), 'after', called(from), () => stops.map(q => ({ label: called(q), on: q === from, go: () => run('room.tape.section', { from: q, to: id, value: Math.max(t.grid || 1, Time.near(gap(q), t.grid || 1)) }) })), { tip: old('what-it-is-counted-from') })),
      lab(old('by'), btn(Time.say(kept || part), 'down', e => lengths(e, from, id), { menu: true, k: 'gap', on: !!kept, name: old('how-long'), tip: C.tipOf('room.tape.section') })), h('span', { class: 'tt-note' + (off ? ' bad' : '') }, off ? msg('tape-table-does-not-fit', { length: Time.say(part) }) : old(kept ? 'kept-whatever-moves' : 'not-kept')));
  };
  /** a tap, a turn or a swing: by the song, or by its own seconds @param {number} k @param {TapeThingItem} x @param {string} [label] */
  const often = (k, x, label = 'every') => { const a = { k }, opts = /** @type {Array<{ value: number, label: string }>} */ (C.get('room.tape.every')?.opts?.(C.ctx(), a) || []), one = opts.find(o => Math.abs(o.value - (x.every || 0)) < 1e-3), word = (/** @type {{ value: number, label: string }} */ o) => (o.value ? nice(o.label) : old('own-time')); return lab(w(label), pickOne(old('how-often'), 'every', one ? word(one) : Time.say(x.every || 0), () => opts.map(o => ({ label: word(o), on: o === one, go: () => run('room.tape.every', { k, value: o.value }) })), { on: (x.every ?? 0) > 0, tip: C.tipOf('room.tape.every') })); };
  /** the floor the marbles roll on, as the tape has it */
  const floor = () => { const t = tape(); if (!t) return null; const rocks = (t.rocks ?? 0) > 0; return set(w('floor'), dial('room.tape.tilt', {}, 'tilt', { max: 6, icon: 'y', hue: 'space' }), rocks ? null : dial('room.tape.rock', {}, 'rocks', { max: 30, look: 'time', icon: 'clock', hue: 'time' }),
    lab(old('rocks-every'), pickOne(old('how-often'), 'rocks', rocks ? Time.say(t.rocks ?? 0) : old('own-time'), () => /** @type {Array<{ value: number, label: string }>} */ (C.get('room.tape.rocks')?.opts?.(C.ctx(), {}) || []).map(o => ({ label: o.value ? nice(o.label) : old('own-time'), on: Math.abs(o.value - (t.rocks || 0)) < 1e-3, go: () => run('room.tape.rocks', { value: o.value }) })), { on: rocks, tip: C.tipOf('room.tape.rocks') })), dial('room.tape.lean', {}, 'leans', { look: 'time', icon: 'dial' }), dial('room.tape.dish', {}, 'dish', { look: 'wide', icon: 'wide' })); };
  /** a marble sent off without a hand on it: each time another way @param {number} k */
  const fling = k => { const a = 0.9 + (tape()?.flicks || []).length * 2.4; return run('room.tape.flick', { k, vx: Math.cos(a) * 85, vy: Math.sin(a) * 85 }); };

  // ---- a head: what it does, where, and what can be wrong with it: each its dial, and what it starts as
  const percent = (/** @type {number} */ v) => root.S88Units.percent(v * 100), BIASED = ['bias', 'dc', 'unsteady', 'drive'], kept = { k: -1, has: /** @type {Set<string>} */ (new Set()) };
  /** @type {Record<string, [{ look?: string, min?: number, max?: number, def?: number, step?: number, mid?: boolean, size?: string, icon?: string, hue?: string, format?: (v: number) => string }, number]>} */
  const FAULTS = {
    bias: [{ size: 'big', icon: 'drive', hue: 'level' }, 1], drive: [{ icon: 'drive', hue: 'grit', format: v => msg('unit-db', { value: '+' + Math.round(v) }) }, 8], dc: [{ icon: 'dial' }, 0.5], unsteady: [{ icon: 'dots', hue: 'move' }, 0.5],
    worn: [{ icon: 'grit', hue: 'grit' }, 0.5], dirt: [{ icon: 'dots', hue: 'grit' }, 0.4], cakes: [{ icon: 'dots', hue: 'grit' }, 0.5], tilt: [{ mid: true, def: 0, icon: 'dial', hue: 'space', format: v => Math.round(v * 100) / 100 + '\u00b0' }, 0.4], magnet: [{ icon: 'touch' }, 0.5], loose: [{ icon: 'dial', hue: 'move' }, 0.5], crack: [{ icon: 'grit', hue: 'grit' }, 0.5],
    left: [{ icon: 'sides', hue: 'level' }, 0], right: [{ icon: 'sides', hue: 'level' }, 0], hum: [{ icon: 'dots', hue: 'grit' }, 0.4], cross: [{ icon: 'sides' }, 0.5] };
  /** @param {string} id @returns {Array<HTMLElement | false | null>} */
  const head = id => {
    const k = no(id), x = /** @type {TapeHeadItem | null} */ (item(id)); if (!x) return [];
    const a = { k }, H = root.S88TapeHeads, has = { ...H.GOOD, ...x.set }, writes = x.kind === 'RECORD' || x.kind === 'ERASE';
    const could = Object.keys(FAULTS).filter(q => (writes ? !['cakes', 'hum', 'cross', 'magnet'].includes(q) : !BIASED.includes(q)) && !(x.kind === 'ERASE' && ['tilt', 'unsteady'].includes(q)));
    const shows = could.filter(q => has[q] !== H.GOOD[q] || (kept.k === k && kept.has.has(q)) || (writes && q === 'bias')); if (kept.k !== k) { kept.k = k; kept.has = new Set(); } shows.forEach(q => kept.has.add(q)); // (one turned back to nothing stays while this head is chosen)
    const states = Object.keys(H.PRESETS[x.kind] || {}), state = A.tapeHeadState(x), word = (/** @type {string} */ n) => nice(n).replace('dc', 'DC'), caked = (now().works || []).slice(k * 4, k * 4 + 2);
    const wrong = (x.kind === 'PLAY' || writes) && set(old('condition'), lab(old(writes ? 'set-up' : 'it-is'), pickOne(old('condition'), 'state', state ? word(state) : old('by-hand'), () => states.map(n => ({ label: word(n), on: n === state, go: () => { kept.has.clear(); run('room.tape.headState', { k, value: n }); } })), { tip: C.tipOf('room.tape.headState') })),
      ...shows.map(q => dial('room.tape.headSet', { k, what: q }, 'fault-' + q, { look: 'drive', format: percent, ...FAULTS[q]?.[0] })),
      shows.length < could.length && btn(old('fault'), 'plus', e => P.menu(e, could.filter(q => !shows.includes(q)).map(q => ({ label: w('fault-' + q), go: () => run('room.tape.headSet', { k, what: q, value: FAULTS[q]?.[1] }) })), { label: old('something-wrong-with-it') }), { menu: true, k: 'fault', name: old('something-wrong-with-it') }),
      ((has.dirt ?? 0) > 0 || caked.some(v => v > 0.5)) && btn(old('clean'), 'clear', () => run('room.tape.clean', { k }), { tip: C.tipOf('room.tape.clean'), k: 'clean' }));
    return [set(called(id), h('div', { class: 'tt-wide' }, P.choice(old('head'), HEADS.map(q => /** @type {[string, string]} */ ([q, w('head-' + q.toLowerCase())])), x.kind, value => run('room.tape.headKind', { k, value })), h('p', { class: 'tt-note' }, w('head-' + x.kind.toLowerCase() + '-about'))), dial('room.tape.headLevel', a, 'level', { size: 'big', look: 'level' }), (x.kind === 'PLAY' || x.kind === 'LOSS') && dial('room.tape.headPan', a, 'pan', { mid: true, look: 'pan', def: 0 }), dial('room.tape.headAt', a, 'place', { look: 'time', icon: 'x', format: swing })), timing(id), wrong];
  };
  // ---- a thing that the tape goes round, or that does something to it
  /** @param {string} id @returns {Array<HTMLElement | false | null>} */
  const thing = id => {
    const x = /** @type {TapeThingItem | null} */ (item(id)); if (!x) return [];
    const k = no(id), a = { k };
    /** @param {TapeThingItem} q @param {string} [size_] */
    const high = (q, size_) => dial('room.tape.height', a, 'height', { min: q.kind === 'POST' ? 5.3 : 20, max: q.kind === 'POST' ? 120 : 225, ...(size_ ? { size: size_ } : {}), look: 'wide', icon: 'y', hue: 'space', format: v => (v < 99.5 ? msg('tabletop-cm', { value: Math.round(v * 10) / 10 }) : metres(v)) });
    const push = (/** @type {string} */ label) => dial('room.tape.press', a, label, { size: 'big', look: 'drive', icon: 'touch' }), size = () => dial('room.tape.size', a, 'size', { icon: 'wide', hue: 'space' }), place = () => dial('room.tape.place', a, 'place', { look: 'time', icon: 'x', format: swing }), secs = (/** @type {string} */ label, /** @type {number} */ min) => !((x.every ?? 0) > 0) && dial('room.tape.period', a, label, { min, max: 30, icon: 'clock', hue: 'time' });
    const away = btn(old('take-away'), 'bin', () => { const tp = taped(); if (run('room.tape.take', a) !== false && tp) choose('g' + tp.slot); }, { ...tip('room.tape.take', a), k: 'take' });
    /** @type {Record<string, () => Array<HTMLElement | false | null>>} */
    const byKind = {
      MAGNET: () => [dial('room.tape.strength', a, 'strength', { size: 'big', look: 'level', icon: 'drive', hue: 'grit' }), dial('room.tape.dist', a, 'height', { min: 0.5, icon: 'y', hue: 'space' }), secs('swing-time', 0.5), often(k, x, 'swings-every'), dial('room.tape.swing', a, 'swing', { look: 'wide', icon: 'wide' }), place()],
      POST: () => [high(x, 'big'), size()], HOOK: () => [high(x, 'big')], PULLEY: () => [high(x, 'big'), size()], WEIGHT: () => [push('weight'), high(x)],
      MARBLE: () => [push('weight'), size(), btn(old('flick'), 'fwd', () => fling(k), { tip: C.tipOf('room.tape.flick'), k: 'flick' })],
      CAM: () => [push('lump'), !((x.every ?? 0) > 0) && dial('room.tape.spin', a, 'turning', { min: 0, max: 60, def: 22, look: 'speed', icon: 'loop' }), often(k, x, 'strikes-every'), size()],
      ARM: () => [push('spring'), size()], ROLLER: () => [push('stick'), size()], MARK: () => [place()],
      HAMMER: () => [push('force'), often(k, x), secs('seconds', 0.2), place()], PINCH: () => [push('bunch'), often(k, x), secs('seconds', 0.2), place()],
    };
    const all = byKind[x.kind] || (() => [lab(old('made-of'), pickOne(old('made-of'), 'material', is(x.kind), () => Path.LOGS.map(kind => ({ label: is(kind), on: kind === x.kind, go: () => run('room.tape.material', { k, value: kind }) })), { tip: C.tipOf('room.tape.material') })), push('press'), dial('room.tape.rough', a, x.kind === 'STONE' ? 'wobble' : 'rough', { look: 'grit', icon: 'grit', hue: 'grit' }), !((x.every ?? 0) > 0) && dial('room.tape.spin', a, 'turning', { min: -10, max: 10, mid: true, def: 0, look: 'speed', icon: 'loop' }), often(k, x, 'turns-every'), dial('room.tape.turn', a, 'face', { look: 'time', icon: 'dial' }), size()]);
    return [set(called(id), ...all(), away), x.kind === 'MARBLE' ? floor() : timing(id)];
  };
  // ---- the tape itself
  const sounds = (/** @type {HTMLElement} */ e) => {
    const D = root.S88DroneVoices, presets = D?.PRESETS || null;
    /** @type {Array<PlainMenuItem | '-'>} */
    const items = [{ head: old('a-held-chord') }, ...A.tapeChords.map(c => ({ label: nice(c.name), go: () => run('room.tape.chord', { value: c.id }) }))];
    if (presets) items.push('-', { label: old('a-drone-from-the-drone-lab'), sub: true, go: () => { root.setTimeout(() => P.menu(e, presets.map(p => ({ label: p.name, go: () => run('room.tape.drone', { value: p.id }) })), { label: old('a-drone') })); } });
    P.menu(e, items, { label: old('a-sound-for-the-tape') });
  };
  const longer = (/** @type {HTMLElement} */ e) => {
    /** @param {number} m @param {number} [folds] */
    const more = (m, folds) => ({ label: msg(folds ? 'tape-table-metres-out-and-back' : 'tape-table-metres-more', { metres: m }), go: () => { run('room.tape.more', { value: m, ...(folds ? { folds } : {}) }); room?.all(true); } });
    P.menu(e, [{ head: old('folds-back-and-forth') }, ...[10, 50, 150, 340].map(m => more(m)), { head: old('one-long-run') }, ...[10, 50, 150].map(m => more(m, 1))], { label: old('more-tape') });
  };
  const ahead = (/** @type {HTMLElement} */ e) => { if ((now().later ?? 0) > 0) { run('room.tape.later'); return; } P.menu(e, [{ head: old('let-laps-go-by-unheard') }, ...[1, 5, 20, 100].map(v => ({ label: msg('tape-table-laps', { count: v }), go: () => run('room.tape.later', { value: v }) }))], { label: old('run-on') }); };
  const more = (/** @type {HTMLElement} */ e) => P.menu(e, [{ label: old('erase'), off: !C.when('room.tape.erase'), go: () => run('room.tape.erase') }, { label: old('take-the-tape-off'), off: !C.when('room.tape.clear'), go: () => run('room.tape.clear') }, { label: old('turn-when-the-song-is-stopped'), on: !!tape()?.always, go: () => run('room.tape.always') }], { label: msg('app-more') });
  /** what there is to put by the tape, by what it does: for the page's shelf @returns {PlainMenuItem[]} */
  const shelf = () => (tape() ? A.tapeKinds.does.flatMap(([does, kinds]) => { const l = kinds.filter(kind => C.when('room.tape.add', { kind })); return l.length ? [{ head: w('does-' + does.toLowerCase()) }, ...l.map(kind => ({ label: is(kind), go: () => add(kind) }))] : []; }) : []);
  const add = (/** @type {string} */ kind) => { const had = new Set(ids()), v = room && room.state.view, o = taped(), near = o && v && v.d < 400 ? Path.nearest(Path.solve(o.tape), v.x, v.y) : null; if (run('room.tape.add', { kind, ...(near && v && near.d < v.d / 2 && !Path.hangs({ kind }) ? { at: near.s } : {}) }) === false) return; const id = ids().find(q => !had.has(q)); if (id) choose(id); };
  const says_ = () => {
    const n = now(), st = n.state || 'EMPTY', t = tape(); if (st === 'EMPTY') return lasts() + '\u2002\u2002' + old('nothing-on-the-tape-yet'); if (st === 'ARMED') return w('waiting');
    if (st === 'REC') return msg('room-tape-recording', { done: root.S88Units.percent((n.done || 0) * 100) });
    return [lasts(), (n.later ?? 0) > 0 ? msg('room-tape-to-go', { count: Math.max(1, Math.ceil(n.later ?? 0)) }) : msg('room-tape-lap', { lap: Math.floor(n.laps || 0) + 1 }), msg('room-tape-left', { left: root.S88Units.percent((n.left ?? 1) * 100) }), t?.hold ? w('held') : '', n.dry ? w('dry') : ''].filter(Boolean).join('\u2002\u2002');
  };
  const facts = h('p', { class: 'tt-note tb-facts' });
  const itself = () => {
    const t = tape(); if (!t) return [];
    const n = now(), st = n.state, rec = st === 'ARMED' || st === 'REC', free = t.lock === 'FREE', records = t.heads.some(x => x.kind === 'RECORD'), tracks = M.song.tracks, buses = M.song.buses || [], from = (/** @type {number} */ v) => (v === -1 ? old('the-song') : v === -2 ? old('nothing') : tracks[v]?.name || msg('tape-table-track', { index: v + 1 }));
    /** @param {string} word @param {string | null} ic @param {string} id @param {boolean} [on_] */
    const act = (word, ic, id, on_) => btn(old(word), ic, () => run(id), { ...tip(id), ...(on_ !== undefined ? { on: on_ } : {}), k: word });
    const posts = ids().filter(id => item(id)?.kind === 'POST'), others = ids().filter(id => !posts.includes(id)), many = posts.length > 6; facts.textContent = says_();
    return [set(msg('tabletop-tape'), facts, btn(rec ? w(st === 'ARMED' ? 'waiting' : 'records') : old('record'), null, () => run('room.tape.record'), { ...tip('room.tape.record'), cls: 'tt-rec', on: rec, k: 'record' }), btn(old('add-a-sound'), 'plus', sounds, { menu: true, off: !C.when('room.tape.chord', {}), tip: C.when('room.tape.chord', {}) ? old('record-a-chord-or-a-drone') : C.whyNot('room.tape.chord', {}), k: 'sounds' }),
        act('overdub', null, 'room.tape.dub', !!n.dub), act('hold', null, 'room.tape.hold', !!t.hold), btn(old(t.run ? 'turning' : 'stopped'), 'loop', () => run('room.tape.run'), { ...tip('room.tape.run'), on: !!t.run, k: 'run' }), act('backwards', 'undo', 'room.tape.back', !!t.back), btn(old((n.later ?? 0) > 0 ? 'running-on' : 'run-on'), 'fwd', ahead, { ...tip('room.tape.later'), menu: true, on: (n.later ?? 0) > 0, k: 'later' }), act('start-again', 'undo', 'room.tape.again'), btn(msg('app-more'), 'more', more, { menu: true, k: 'more' })),
      time_(),
      set(old('loop'), lab(old('records'), pickOne(old('what-it-records'), 'from', from(t.from), () => [-1, ...tracks.keys(), -2].map(v => ({ label: from(v), on: t.from === v, go: () => run('room.tape.from', { value: v }) })), { tip: C.tipOf('room.tape.from') })), btn(msg('tabletop-tape-lay'), 'down', e => P.menu(e, A.tapeTables.map(q => ({ label: q.name, on: t.name === q.id, go: () => { run('room.tape.use', { value: q.id }); room?.all(true); say(q.about); } })), { label: msg('tabletop-tape-lay') }), { menu: true, k: 'lay' }), btn(old('more-tape'), 'plus', longer, { ...tip('room.tape.more', { value: 10 }), menu: true, k: 'more-tape' }),
        free || !t.tape ? dial('room.tape.speed', {}, 'speed', { min: 2, max: 80, look: 'speed', format: v => msg('room-tape-cm-a-second', { value: Math.round(v * 10) / 10 }) }) : null, dial('room.tape.cut', {}, 'splice', { look: 'time', icon: 'sides' })),
      set(w('sound'), dial('room.tape.level', {}, 'level', { size: 'big' }), dial('room.tape.hiss', {}, 'hiss', { look: 'grit', hue: 'grit', icon: 'dots' }), records && dial('room.tape.feed', {}, 'feedback'), records && dial('room.tape.keep', {}, 'keep', { icon: 'copies', hue: 'move' }), ...buses.map((b, slot) => K && C.when('room.tape.send', { slot }) ? send(b, slot) : null)),
      t.things.some(Path.free) ? floor() : null,
      set(w('on-it'), ...others.concat(many ? [] : posts).map(id => btn(called(id), null, () => choose(id), { k: 'part' + id })), many ? btn(msg('tape-table-posts-count', { count: posts.length }), 'down', e => P.menu(e, posts.map(id => ({ label: called(id), go: () => choose(id) })), { label: old('posts') }), { menu: true, k: 'posts' }) : null, btn(msg('app-add'), 'plus', e => P.menu(e, shelf(), { label: w('by-the-tape') }), { menu: true, k: 'add-part' }))];
  };
  const send = (/** @type {Bus} */ b, /** @type {number} */ slot) => K ? K.control({ k: 'sends', id: 'room.tape.send.' + slot, label: b.name || '', value: C.getValue('room.tape.send', { slot }), min: 0, max: 100, def: 0, step: 1, about: C.tipOf('room.tape.send', { slot }), set: (/** @type {number} */ value, /** @type {string} */ drag) => run('room.tape.send', { slot, value }, 'tape' + drag), done: paint }) : null;

  // ------------------------------------------------------------------ the loop as a length of time, from the first head round to it again
  const lane = h('div', { class: 'tt-lane' });
  /** a stretch with no room for its length on it has it in its title */
  const wordy = () => { for (const e of lane.querySelectorAll('.tt-span span')) if (e instanceof HTMLElement && e.parentElement) e.hidden = e.parentElement.clientWidth < (e.textContent?.length ?? 0) * 7.4 + 28; };
  const seen = root.ResizeObserver ? new root.ResizeObserver(wordy) : null; seen?.observe(lane);
  const rule = () => {
    const t = tape(); if (!t) return; const n = A.tapeSteps(), s = at(sel()), l = A.tapeSections(mine(sel()) ? [s] : []), h0 = l.findIndex(x => x.a[0] === 'h'), first = l[Math.max(0, h0)]?.at ?? 0, from = (/** @type {number} */ x) => { const d = x - first; return d - Math.floor(d); };
    const parts = l.length > 1 ? l.flatMap(x => { const a = from(x.at), b = a + x.part; return b > 1 + 1e-9 ? [{ x, a, b: 1, big: 1 - a >= b - 1 }, { x, a: 0, b: b - 1, big: b - 1 > 1 - a }] : [{ x, a, b, big: true }]; }) : [], beats = n / 4;
    lane.className = 'tt-lane' + (n ? beats <= 64 ? ' beats' : '' : ' free'); lane.style.setProperty('--beat', n && beats <= 64 ? 100 / beats + '%' : '100%'); lane.style.setProperty('--bar', n && beats <= 1024 ? 400 / beats + '%' : '100%');
    lane.replaceChildren(...parts.map(({ x, a, b, big }) => { const off = Math.abs(x.off) > 0.01, fromName = placeName(x.a), toName = placeName(x.b), lenName = how(x);
      return h('button', { type: 'button', class: 'tt-span' + (x.kept ? ' kept' : '') + (off ? ' bad' : '') + ([x.a, x.b].includes(s) ? ' on' : ''), style: `left:${a * 100}%;width:${(b - a) * 100}%`, 'data-k': 'span.' + x.a + '.' + x.b + (big ? '' : '+'), tabindex: big ? 0 : -1, title: off ? msg('tape-table-stretch-off', { from: fromName, to: toName, length: lenName, kept: Time.say(x.kept) }) : msg(x.kept ? 'tape-table-stretch-kept' : 'tape-table-stretch', { from: fromName, to: toName, length: lenName }), 'aria-label': msg(x.kept ? 'tape-table-stretch-kept-say' : 'tape-table-stretch-say', { from: fromName, to: toName, length: lenName }), onclick: (/** @type {MouseEvent} */ ev) => { if (ev.currentTarget instanceof HTMLElement) lengths(ev.currentTarget, named(x.a), named(x.b)); } }, big ? h('span', null, lenName) : ''); }),
      ...l.map(x => h('button', { type: 'button', class: 'tt-stop k' + stopOf(t, x.a).kind + (x.a === s ? ' on' : ''), style: `left:${from(x.at) * 100}%`, 'data-k': 'stop.' + x.a, title: placeName(x.a), 'aria-label': placeName(x.a), onclick: () => choose(named(x.a)) }, x.a[0] === 'h' ? String(+x.a.slice(1) + 1) : placeName(x.a)[0]))); wordy();
  };
  /** only the lane: what a part's own page has of the loop's time */
  const lane_ = () => { rule(); const e = set(old('time'), lane); e?.classList.add('tb-time'); return e; };
  const time_ = () => {
    const t = tape(); if (!t) return null;
    const n = A.tapeSteps(), free = t.lock === 'FREE', grid = Time.GRIDS.find(g => Math.abs(g[1] - (t.grid ?? 4)) < 1e-3); rule();
    const e = set(old('time'), lane, lab(old('clock'), P.choice(old('clock'), [['BARS', old('the-songs')], ['FREE', old('its-own')]], free ? 'FREE' : 'BARS', value => run('room.tape.lock', { value }))),
      lab(old('the-whole-loop'), pickOne(old('how-long-the-loop-is'), 'loop', n ? Time.say(n) : time(A.tapeSecs()), () => A.tapeLoops().map(q => (q === '-' ? q : { ...q, label: q.label || time(q.secs), go: () => { run(q.run[0], q.run[1]); room?.all(true); } })), { tip: C.tipOf('room.tape.bars') })),
      n ? lab(old('snap'), pickOne(old('snap-to'), 'grid', grid ? grid[0] : Time.say(t.grid ?? 4), () => [...Time.GRIDS.map(([label, value]) => ({ label, on: grid?.[1] === value, go: () => run('room.tape.grid', { value }) })), '-', { label: old('shift-while-you-drag-free'), off: true }], { tip: C.tipOf('room.tape.grid') })) : null); e?.classList.add('tb-time'); return e;
  };
  /** all there is to a part, or to the tape itself (''). many: one of a list of them, which has the loop's time once @param {string} id @param {boolean} [many] @returns {HTMLElement[]} */
  const sets = (id, many) => (!tape() ? [] : id ? (item(id) ? [...(id[0] === 'h' ? head(id) : thing(id)), many ? null : lane_()] : []) : itself()).filter(/** @returns {x is HTMLElement} */ x => Boolean(x));

  // ------------------------------------------------------------------ the hand
  const path = () => { const tp = taped(); return Path.solve(tp ? tp.tape : /** @type {TapeTableState} */ (tape())); };
  const screen = (/** @type {TapeSolvedPath} */ p, /** @type {number} */ s) => { const q = Path.point(p, s); return room ? room.at([q.x, q.z, q.y]) : /** @type {TableVec3} */ ([0, 0, 0]); };
  /** the nearest place on the tape to a point of the floor, but not across to another stretch of it that only passes by */
  const reach = (/** @type {TapeSolvedPath} */ p) => Math.min(0.12, Math.max(36, (room?.state.view.d ?? 100) / 4) / p.length);
  const along = (/** @type {TapeSolvedPath} */ p, /** @type {TableVec2} */ xy, /** @type {number} */ from) => { const q = Path.nearest(p, xy[0], xy[1]); let e = q.s - from; e -= Math.round(e); const wide = reach(p); if (Math.abs(e) < wide) return q.s; let best = from, d = Infinity; for (let i = -60; i <= 60; ++i) { const s = from + i / 120 * wide, c = Path.point(p, s), l = Math.hypot(c.x - xy[0], c.y - xy[1]); if (l < d) { d = l; best = s; } } return d < q.d + 6 ? best : q.s; };
  /** up in the air there is no floor to go by: the place on the tape nearest to a point of the picture, near where it was */
  const beside = (/** @type {TapeSolvedPath} */ p, /** @type {TableVec2} */ xy, /** @type {number} */ from) => {
    let best = from, d = Infinity; const wide = reach(p); for (let i = -80; i <= 80; ++i) { const s = from + i / 80 * wide, [x, y, z] = screen(p, s); if (z < 0.5) continue; const l = Math.hypot(x - xy[0], y - xy[1]) + Math.abs(i) * 0.02; if (l < d) { d = l; best = s; } }
    const e = wide / 80, a = screen(p, best - e), b = screen(p, best + e), x = b[0] - a[0], y = b[1] - a[1], l2 = x * x + y * y; return l2 > 0.01 ? best + e * (2 * clamp(((xy[0] - a[0]) * x + (xy[1] - a[1]) * y) / l2, 0, 1) - 1) : best; };
  /** the tape under a finger, if it is near enough to take hold of */
  const onTape = (/** @type {TableVec2} */ xy, /** @type {number} */ px) => { if (!room) return null; const p = path(), n = Math.min(6000, Math.ceil(p.length / 2)); let best = null, d = px; for (let i = 0; i < n; ++i) { const [x, y, z] = screen(p, i / n); if (z < 0.5 || room.state.unit / z < 1.5) continue; const l = Math.hypot(x - xy[0], y - xy[1]) - 2.5 * room.state.unit / z; if (l < d) { d = l; best = i / n; } } return best == null ? null : { s: best, path: p }; };
  /** @type {TapePartDrag | null} */
  let waiting = null; // (the last hand that was laid on the tape)
  const hold = (/** @type {TapePartDrag} */ q, /** @type {number} */ cm) => { q.held = true; canvas.style.cursor = 'grabbing'; run('room.tape.pull', { cm, hold: true }); };
  /** what a finger has hold of: a part, the ring round the log that is chosen, or the tape. null: nothing of the tape's @param {TableVec2} xy @param {boolean} touch @param {TapeRoomPick | null} got @returns {TapePartDrag | null} */
  const begin = (xy, touch, got) => {
    const t = tape(), o = taped(); if (!t || !room || !o) return null; const f = room.floor(xy[0], xy[1]), log = sel()[0] === 't' ? item(sel()) : null;
    if (isLog(log) && f && (!got || got.id === at(sel()))) { const x = log.x + o.x, y = log.y + o.y, d = Math.hypot(f[0] - x, f[1] - y), r = Path.radius(log); if (d > r + 0.1 && d < r + (touch ? 5 : 3.4) && !(got && got.d < 0)) return { what: 'turn', pick: sel(), k: no(sel()), a: Math.atan2(f[1] - y, f[0] - x), turn: log.turn || 0 }; }
    if (!got) {
      const by = now().state === 'PLAY' ? onTape(xy, touch ? 16 : 8) : null; if (!by) return null;
      /** @type {TapePartDrag} */
      const q = { what: 'pull', pick: 'g' + o.slot, s: by.s, path: by.path };
      waiting = q; q.wait = setTimeout(() => hold(q, 0), 160); return q;
    }
    if (!mine(got.id)) return null;
    const pick = got.all.length > 1 && got.all.includes(at(sel())) ? sel() : named(got.id), x = item(pick); if (!x) return null; const k = no(pick), q = { pick, k, group: got.all.length > 1 ? got.all : null }; // (what is chosen can be moved, however near the others are)
    if (pick[0] === 'h' || PLACED.includes(x.kind)) { const p = path(), c = Path.point(p, x.at), mid = room.floor(xy[0], xy[1], c.z), air = p.parts.some(r => r.z0 !== Path.MID || r.z1 !== Path.MID), up = air ? room.at([c.x, c.z, c.y]) : null; return { ...q, what: 'along', up: c.z, air: up ? [up[0] - xy[0], up[1] - xy[1]] : false, dx: mid ? c.x - mid[0] : 0, dy: mid ? c.y - mid[1] : 0 }; }
    const tx = /** @type {TapeThingItem} */ (x);
    const ball = Path.free(tx), up = ball ? 1.7 : Path.hangs(tx) || (tx.z ?? 0) > 0 ? Path.height(tx) : 5, mid = room.floor(xy[0], xy[1], up), here = ball ? room.where(+at(pick).slice(1)) : { x: tx.x + o.x, y: tx.y + o.y };
    return { ...q, what: 'move', ball, up, dx: mid ? here.x - mid[0] : 0, dy: mid ? here.y - mid[1] : 0 };
  };
  /** @param {TapePartDrag} q @param {TableVec2} xy @param {PointerEvent} ev @param {string} id */
  const move = (q, xy, ev, id) => {
    const o = taped(); if (!o || !room) return;
    if (q.what === 'pull' && q.path) { clearTimeout(q.wait); const s = beside(q.path, xy, q.s ?? 0), cm = (s - (q.s ?? 0)) * q.path.length; if (q.held && Math.abs(cm) < 0.02) return; q.s = s; hold(q, cm); return; }
    if (q.what === 'turn') { const f = room.floor(xy[0], xy[1]), x = item(q.pick); if (!f || !x || !('x' in x)) return; const a = Math.atan2(f[1] - x.y - o.y, f[0] - x.x - o.x), value = (((q.turn ?? 0) + ((q.a ?? 0) - a) * 180 / Math.PI) % 360 + 360) % 360; run('room.tape.turn', { k: q.k, value }, id); says(xy, Math.round(value) + '\u00b0'); return; }
    const f = room.floor(xy[0], xy[1], q.up), x = item(q.pick); if (!x || (!f && !q.air)) return;
    /** @type {TableVec2 | null} */
    const to = f ? [f[0] + (q.dx ?? 0), f[1] + (q.dy ?? 0)] : null;
    if (q.what === 'move' && to) { if (q.ball) (q.trail = q.trail || []).push([ev.timeStamp, to[0], to[1]]); run('room.tape.move', { k: q.k, x: to[0] - o.x, y: to[1] - o.y, snap: !ev.shiftKey && !q.ball }, id); if (!q.ball) { says(xy, lasts()); rule(); } return; }
    const p = path(), s = q.air ? beside(p, [xy[0] + q.air[0], xy[1] + q.air[1]], q.s ?? x.at) : to ? along(p, to, q.s ?? x.at) : (q.s ?? x.at); q.s = s; run(q.pick[0] === 'h' ? 'room.tape.headAt' : 'room.tape.place', { k: q.k, value: ev.shiftKey ? s : A.tapeSnap(at(q.pick), s) }, id);
    const b = before(q.pick); if (b) says(xy, msg('room-tape-after', { length: how(b), name: placeName(b.a) })); rule();
  };
  /** let go of. On the move, a marble goes on as it was going @param {TapePartDrag} q @param {PointerEvent} ev @param {string} id */
  const end = (q, ev, id) => {
    if (q.what === 'pull') { clearTimeout(q.wait); if (q.held) run('room.tape.pull', { cm: 0 }); return; }
    const l = (q.trail || []).filter(c => ev.timeStamp - c[0] < 110); const a = l[0], b = l.at(-1); if (l.length < 2 || !a || !b) return; const s = Math.max(0.016, (b[0] - a[0]) / 1000), vx = (b[1] - a[1]) / s, vy = (b[2] - a[2]) / s; if (Math.hypot(vx, vy) > 6) run('room.tape.flick', { k: q.k, vx, vy }, id);
  };
  // ---- the arrows beside what is chosen: up and down
  const lift = h('button', { type: 'button', class: 'tt-lift', hidden: true, title: old('up-and-down'), 'aria-label': old('drag-up-and-down'), tabindex: -1, html: '<svg width="18" height="26" viewBox="0 0 18 26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3v20M3.5 8.5L9 3l5.5 5.5M3.5 17.5L9 23l5.5-5.5"/></svg>' });
  /** @type {{ pick: string, z: number, y: number, by: number, id: string } | null} */
  let raising = null;
  let raised = 0;
  if (room) stage.append(lift);
  const lifts = () => { const x = tape() && sel()[0] === 't' ? item(sel()) : null; if (!room || !x || !LIFTS.includes(x.kind)) { lift.hidden = true; return; } const m = room.middle(at(sel())), c = m && room.at([m[0], m[1], m[2]]); if (!m || !c || c[2] < 0.5) { lift.hidden = true; return; } const r = Math.max(18, (m[3] + 2) * room.state.unit / c[2]); lift.hidden = false; lift.style.transform = `translate(${Math.round(clamp(c[0] + r + 8, 4, canvas.clientWidth - 48))}px, ${Math.round(clamp(c[1] - 24, 4, canvas.clientHeight - 52))}px)`; };
  lift.addEventListener('pointerdown', ev => { if (!room) return; const id = sel(), m = room.middle(at(id)), it = item(id); if (!m || !it) return; ev.preventDefault(); ev.stopPropagation(); lift.setPointerCapture(ev.pointerId); raising = { pick: id, z: Path.height(it), y: ev.clientY, by: room.at([m[0], m[1], m[2]])[2] / room.state.unit / Math.max(0.35, Math.cos(room.state.view.pitch)), id: 'lift' + (++raised) }; P.dragging = true; room.held(true); });
  lift.addEventListener('pointermove', ev => { if (!raising) return; const it = item(raising.pick); if (!it) return; run('room.tape.height', { k: no(raising.pick), value: raising.z + (raising.y - ev.clientY) * raising.by, snap: !ev.shiftKey }, raising.id); const r = canvas.getBoundingClientRect(); const cur = item(raising.pick); if (cur) says([ev.clientX - r.left - 90, ev.clientY - r.top], msg('tape-table-hangs', { height: Math.round(Path.height(cur)), length: lasts() })); rule(); });
  for (const n of ['pointerup', 'pointercancel']) lift.addEventListener(n, () => { if (!raising || !room) return; raising = null; P.dragging = false; room.held(false); on.hush(); paint(); });

  // ------------------------------------------------------------------ the keys, for a part or for the tape. true: it was for them
  /** @param {KeyboardEvent} ev */
  const key = ev => {
    const id = sel(), t = tape(), tp = taped(); if (!t || !tp || !room) return false; const big = ev.shiftKey ? 5 : 1;
    /** @type {Record<string, TableVec2>} */
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const d = arrows[ev.key];
    if (id === 'g' + tp.slot && (ev.key === '[' || ev.key === ']') && C.when('room.tape.pull', { cm: 1 })) { run('room.tape.pull', { cm: (ev.key === ']' ? 2 : -2) * big }); return true; }
    const x = mine(id) ? item(id) : null; if (!x) return false; const k = no(id), h_ = id[0] === 'h', cm = Math.max(0.5, Math.round(room.state.view.d / 200 * 2) / 2) * big, set_ = h_ ? 'room.tape.headAt' : 'room.tape.place', on_ = h_ || PLACED.includes(x.kind);
    if (d && on_) { const by = d[0] - d[1], n = A.tapeSteps(), g = t.grid ?? 4, s = n && g ? A.tapeSnap(at(id), x.at + by * g * big / n) : x.at + by * cm / A.tapeLength(); if (Math.abs(s - x.at) > 1e-9) run(set_, { k, value: s }, 'key:' + id); }
    else if (d && Path.free(x)) run('room.tape.flick', { k, vx: d[0] * 30 * big, vy: d[1] * 30 * big });
    else if (d && 'x' in x) run('room.tape.move', { k, x: x.x + d[0] * cm, y: x.y + d[1] * cm }, 'key:' + id);
    else if ((ev.key === '[' || ev.key === ']') && isLog(x)) run('room.tape.turn', { k, value: ((x.turn || 0) + (ev.key === ']' ? 5 : -5) * big + 360) % 360 }, 'key:' + id);
    else if ((ev.key === 'PageUp' || ev.key === 'PageDown') && LIFTS.includes(x.kind)) run('room.tape.height', { k, value: Path.height(x) + (ev.key === 'PageUp' ? 2 : -2) * big }, 'key:' + id);
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && !h_) { if (run('room.tape.take', { k }) !== false) choose('g' + tp.slot); } else return false;
    say(called(id) + ', ' + lasts()); return true;
  };
  let told = 0;
  /** each frame: the arrows go with what is chosen, and what the tape is doing is said four times a second @param {number} ms */
  const frame = ms => { lifts(); if (ms - told > 250 && facts.isConnected && tape()) { told = ms; const s = says_(); if (facts.textContent !== s) facts.textContent = s; } };
  return { ids, at, named, mine, called, sets, shelf, begin, move, end, key, frame, stamp: () => { const n = now(); return [n.state, !!n.dub, (n.later ?? 0) > 0, !!n.dry].join(); }, off() { if (waiting) clearTimeout(waiting.wait); seen?.disconnect(); lift.remove(); } };
}
root.S88TableTape = { make };
})(window);
