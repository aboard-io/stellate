// STELLATE 88: THE STAGE (docs/BANDSTAND.md, src/stellate88/Stage.h). The strips of the mix stand at places that are heard. A strip's
// left-right is its own pan and nothing else, so the mixer and the stage cannot disagree; the one new number is its depth, 0 at
// the front to 100 at the back. A strip with no depth is off the stage, in the wings, and plays as it always did.
// Who can stand there: what plays straight into the stage's place, the whole song or one bus. A track in a group stands where its
// group does; the drums of a kit may each have a place. Draws nothing. Its settings are commands, and S88App.stage is read by the page.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = W.S88, C = W.S88C, A = W.S88App, O = W.S88Ops, msg = W.S88L10n.t;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
// <spl stages> made by tools/content.mjs from ui/spl/rooms/stages.spl: change it there
const PRESETS = {
  duo: { size: 15, walls: 35, ear: 20, seats: [[-32, 20, 'voice lead'], [32, 22, 'keys guitar piano pad']], rest: { from: -60, to: 60, depth: 50, bow: 10 } },
  quartet: { size: 25, walls: 45, ear: 25, seats: [[-60, 25, 'lead violin'], [-22, 32, 'keys pad piano'], [22, 32, 'voice viola'], [60, 25, 'bass cello'], [0, 42, 'drums']], rest: { from: -75, to: 75, depth: 55, bow: 10 } },
  orchestra: { size: 70, walls: 55, ear: 30, seats: [[-70, 15, 'violin lead'], [-30, 18, 'strings pad'], [30, 18, 'viola'], [68, 15, 'cello bass'], [-25, 48, 'flute oboe keys'], [25, 48, 'clarinet bassoon'], [-55, 52, 'harp piano guitar'], [35, 62, 'horn brass trumpet trombone'], [-10, 50, 'drums timpani'], [0, 8, 'voice']], rest: { from: -60, to: 60, depth: 42, bow: 15 } },
  church: { size: 95, walls: 55, ear: 30, seats: [[0, 15, 'voice lead'], [-75, 36, 'keys organ piano'], [0, 30, 'drums']], rest: { from: -70, to: 70, depth: 22, bow: 12 } },
  around: { size: 20, walls: 40, ear: 0, drums: true, seats: [[0, 20, 'kick bass'], [-22, 16, 'snare clap rim'], [-70, 5, 'hat hihat shaker'], [-85, 20, 'crash cymbal'], [80, 18, 'ride bell'], [-15, 25, 'high tom'], [35, 22, 'mid tom perc'], [70, 5, 'low floor tom']], rest: { from: -90, to: 90, depth: 22, bow: 20 } },
  line: { size: 40, walls: 40, ear: 30, seats: [], rest: { from: -90, to: 90, depth: 25, bow: 0 } },
};
// </spl>
/** @typedef {{ t?: number, pad?: number, g?: number, v?: number }} Strip */
const DEFAULTS = { on: 1, bus: 0, size: 40, walls: 40, ear: 30, mix: 100, level: 50, aspect: 50 }, KEYS = ['size', 'walls', 'ear', 'mix', 'level'];
const LFO_DEF = { shape: 0, rate: 32, sync: 1, size: 40, tilt: 20, phase: 0 };
const lfoOf = (/** @type {unknown} */ q) => ({ ...LFO_DEF, ...(q && typeof q === 'object' ? q : {}) });
/** how deep one stands who has just come on: there it is as loud as it was */
const FRONT = 25;
const song = () => M.song, of = (s = song()) => ({ ...DEFAULTS, on: s?.stage ? 1 : 0, ...s?.stage });

// ======================================================================= who and where
/** where a strip is in the song @param {Strip} a @returns {(string | number)[]} */
const pathOf = a => a.g != null ? ['buses', a.g] : a.v != null ? ['tracks', a.t ?? 0, 'voicePlaces', a.v] : a.pad != null ? ['tracks', a.t ?? 0, 'kit', a.pad, 'strip'] : ['tracks', a.t ?? 0];
/** @typedef {{depth?: number | null, height?: number, pan?: number, x?: number, level?: number, out?: number | undefined, spaceLfo?: SpaceLfo | null, lfo?: SpaceLfo}} Position */
/** @returns {Position | undefined} */
const read = (/** @type {Song} */ s, /** @type {Strip} */ a) => a.v != null ? s.tracks[a.t ?? -1]?.voicePlaces?.[a.v] : a.pad != null ? s.tracks[a.t ?? -1]?.kit?.[a.pad] && A.padStrip(s.tracks[a.t ?? 0], a.pad) : a.g != null ? s.buses?.[a.g] : s.tracks[a.t ?? -1];
/** a bus that something plays into. (The others are only sent to: an echo, a reverb) */
const isGroup = (/** @type {any} */ s, /** @type {number} */ g) => [...s.tracks, ...(s.buses || [])].some(x => (x.out || 0) === g + 1);
/** why a strip cannot stand on the stage, or '' @param {any} s @param {Strip} a @returns {string} */
function whyNot(s, a) {
  const x = read(s, a), to = of(s).bus;
  if (!x) return msg('stage-no-strip');
  if (a.g != null && (a.g + 1 === to || (x.out || 0) !== to)) return msg('stage-not-here');
  if (a.g != null) return '';
  const tr = s.tracks[a.t ?? 0];
  if (W.S88Edits.playsInto?.(s, a.t) >= 0) return msg('stage-notes-only');
  return (tr.out || 0) === to ? '' : msg('stage-in-group');
}
/** every strip that can stand there: the tracks, then the groups @returns {Strip[]} */
const strips = (s = song()) => [...s.tracks.map((/** @type {any} */ _, /** @type {number} */ t) => ({ t })), ...(s.buses || []).map((/** @type {any} */ _, /** @type {number} */ g) => ({ g })).filter((/** @type {any} */ a) => isGroup(s, a.g) || s.buses[a.g].depth != null)].filter(a => !whyNot(s, a));
/** the drums of a kit that sound @param {any} s @param {number} t @returns {Strip[]} */
const drums = (s, t) => (s.tracks[t]?.kit || []).slice(0, M.padsOf(s.tracks[t])).flatMap((/** @type {any} */ p, /** @type {number} */ pad) => p && (p.ops || []).some((/** @type {any} */ o) => o.type !== 'OFF') ? [{ t, pad }] : []);
/** a drum stands left or right of its kit, as its pan is in the kit's: where the kit is @param {any} s @param {Strip} a */
const home = (s, a) => (a.pad != null ? s.tracks[a.t ?? 0].pan || 0 : 0);
/** where one stands: { x, depth }, or null in the wings @param {Strip} a */
const at = (a, s = song()) => { const x = read(s, a); return x && x.depth != null && !whyNot(s, a) ? { x: clamp((x.pan || 0) + home(s, a), -100, 100), depth: x.depth } : null; };
/** full 3D placement: { x, depth, height, lfo }, or null in the wings @param {Strip} a */
const at3d = (a, s = song()) => {
  const x = read(s, a);
  if (!x || x.depth == null || whyNot(s, a)) return null;
  return a.v != null ? { x: clamp(x.x || 0, -100, 100), depth: x.depth, height: clamp(x.height || 0, -100, 100), lfo: lfoOf(x.lfo) }
    : { x: clamp((x.pan || 0) + home(s, a), -100, 100), depth: x.depth, height: clamp(x.height || 0, -100, 100), lfo: lfoOf(x.spaceLfo) };
};
/** it is on the stage, and the stage is on: its pan is a place there @param {Strip} a */
const stands = (a, s = song()) => !!s?.stage && of(s).on !== 0 && !!at(a, s);
/** all that stand: the strips, and the drums that have places of their own */
const standing = (s = song()) => strips(s).flatMap(a => [a, ...(a.t != null && s.tracks[a.t].mode === 3 ? drums(s, a.t) : [])]).filter(a => at(a, s));

// ======================================================================= put there
const round = (/** @type {number} */ v) => Math.round(v * 10) / 10;
/** the edits that put strip A at a place, or in the wings (null) @param {Song} s @param {Strip} a @param {{ x?: number, depth?: number, height?: number, lfo?: SpaceLfo } | null} to @returns {Op[]} */
function put(s, a, to) {
  const x = read(s, a), P = pathOf(a);
  if (!x) return [];
  if (a.v != null) {
    const next = { ...x, ...(to?.x != null ? { x: round(clamp(to.x, -100, 100)) } : {}), ...(to?.depth != null ? { depth: round(clamp(to.depth, 0, 100)) } : {}), ...(to?.height != null ? { height: round(clamp(to.height, -100, 100)) } : {}), ...(to?.lfo != null ? { lfo: to.lfo } : {}) };
    return JSON.stringify(x) === JSON.stringify(next) ? [] : [O.set(P, next)];
  }
  /** @type {Position} */
  const next = { depth: to ? round(clamp(to.depth ?? x.depth ?? FRONT, 0, 100)) : null };
  if (to?.x != null) next.pan = round(clamp(to.x - home(s, a), -100, 100));
  if (to?.height != null) next.height = round(clamp(to.height, -100, 100));
  if (to?.lfo != null) next.spaceLfo = to.lfo;
  if (!to) {
    if (x.height) next.height = 0;
    if (x.spaceLfo) next.spaceLfo = null;
  }
  if (a.pad != null && !s.tracks[a.t ?? 0]?.kit?.[a.pad]?.strip) return to ? [O.set(P, { ...x, ...next })] : [];
  const before = new Map(Object.entries(x));
  const ops = Object.entries(next).filter(([k, v]) => JSON.stringify(before.get(k) ?? null) !== JSON.stringify(v))
    .map(([k, v]) => O.set([...P, k], v));
  if (!to && a.t != null && a.pad == null && s.tracks[a.t]?.voicePlaces) ops.push(O.set([...P, 'voicePlaces'], null));
  return ops;
}
/** the stage itself: there, and with these settings @param {any} s @param {any} [some] @returns {any[]} */
const set = (s, some = {}) => s.stage ? Object.entries(some).filter(([k, v]) => of(s)[/** @type {'on'} */ (k)] !== v).map(([k, v]) => O.set(['stage', k], v)) : [O.set(['stage'], { ...DEFAULTS, ...some })];
/** the song with some of it changed, to ask about before it is so */
const as = (/** @type {any} */ s, /** @type {any} */ some) => ({ ...s, stage: { ...of(s), ...some } });
/** where nobody stands yet everybody comes on, each where its pan is @param {any} s */
const enter = s => standing(s).length ? [] : strips(s).flatMap(a => put(s, a, {}));

// ======================================================================= as loud as it was
/** how strong a sound comes from a place, against 1 in the middle of the mix: StageSpace and StageSource::aim (Stage.cpp), in short. Of a kit the air takes more: its cymbals @param {any} q @param {number} x @param {number} depth @param {boolean} kit */
function strength(q, x, depth, kit) {
  const deep = 3 * 10 ** (q.size / 100), front = 1 + deep * (0.1 + 1.4 * q.ear / 100), par = front + deep / 4;
  const far = Math.hypot(x / 100 * 0.7 * deep, front + depth / 100 * deep) / par, there = Math.min(4, far ** -1.4) / (1 + (kit ? 0.03 * depth / 100 * deep : 0)) + 0.2 * (q.walls / 100) ** 1.6 * far ** 0.6;
  return 1 + (there - 1) * q.mix / 100;
}
const balance = (/** @type {number} */ x) => (Math.min(1, 1 - x / 100) ** 2 + Math.min(1, 1 + x / 100) ** 2) / 2;
/** how strong the strips are together, from their faders and their places and never from what they play, so that it holds still @param {any} s */
function power(s) {
  const q = of(s), gain = q.on ? 10 ** ((q.level - 50) * 0.024 * q.mix / 100) : 1; let sum = 0;
  for (const a of strips(s)) {
    if (whyNot(s, a)) continue;
    const kit = a.t != null && s.tracks[a.t].mode === 3 ? drums(s, a.t) : [], all = kit.some(b => read(s, b)?.depth != null) ? kit : [a];
    for (const b of all) {
      const x = clamp((read(s, b)?.pan || 0) + home(s, b), -100, 100), p = q.on && (at(b, s) || at(a, s));
      sum += ((read(s, a)?.level ?? 80) / 100) ** 2 / all.length * (p ? strength(q, x, p.depth, a.t != null && s.tracks[a.t].mode === 3) * gain : balance(x));
    }
  }
  return sum;
}
/** the edits of a stage that is new, and its level with them: the song goes on as loud as it was @param {any} s @param {any[]} ops @returns {any[]} */
function levelled(s, ops) {
  const next = ops.reduce((/** @type {any} */ x, op) => O.apply(x, op), s), was = power(s), now = power(next); // (at the level that it has)
  if (!(was > 0 && now > 0)) return ops;
  return [...ops, O.set(['stage', 'level'], Math.round(10 * clamp(of(next).level + 10 * Math.log10(was / now) / 0.24, 0, 100)) / 10)];
}

/** what a strip is, in the words a seat asks for @param {any} s @param {Strip} a */
function words(s, a) {
  if (a.pad != null) return String(s.tracks[a.t ?? 0].kit[a.pad].name || '').toLowerCase().replace(/hi-?hat/, 'hat').split(/[^a-z]+/);
  const x = a.g != null ? s.buses[a.g] : s.tracks[a.t ?? 0], name = String(x.name || '').toLowerCase(), p = x.patch;
  const sings = /sing|vox|vocal|choir|soprano|alto|tenor/.test(name) || (p?.ops || []).some((/** @type {any} */ o) => o.type === 'VOICE');
  const role = x.role && x.role !== 'AUTO' ? x.role.toLowerCase() : x.mode === 3 || /drum|kit|perc/.test(name) ? 'drums' : sings ? 'voice' : x.mode === 4 ? 'audio' : /bass|sub/.test(name) ? 'bass' : '';
  return [role, ...name.split(/[^a-z]+/)];
}
/** a preset: who sits where, then the rest @param {any} s @param {any} q @returns {any[]} */
function seat(s, q) {
  const all = strips(s), kit = q.drums ? all.find(a => a.t != null && s.tracks[a.t].mode === 3) : null, left = new Set(kit ? drums(s, kit.t ?? 0) : all), ops = /** @type {any[]} */ ([]);
  // (with the drums round the head, their kit is in the middle and the others stand behind them)
  if (kit) { ops.push(...put(s, kit, { x: 0, depth: 10 })); s = { ...s, tracks: s.tracks.map((/** @type {any} */ tr, /** @type {number} */ t) => t === kit.t ? { ...tr, pan: 0 } : tr) }; }
  for (const [x, depth, who] of q.seats) {
    const a = who.split(' ').map((/** @type {string} */ w) => [...left].find(b => words(s, b).includes(w))).find(Boolean);
    if (a) { left.delete(a); ops.push(...put(s, a, { x, depth })); }
  }
  const { from, to, depth, bow } = q.rest, row = kit ? [...left, ...all.filter(a => a !== kit)] : [...left];
  if (!kit) for (const a of all) if (a.t != null && s.tracks[a.t].mode === 3) for (const b of drums(s, a.t)) if (read(s, b)?.depth != null) ops.push(...put(s, b, null));
  row.forEach((a, i) => { const x = row.length > 1 ? from + (to - from) * i / (row.length - 1) : (from + to) / 2; ops.push(...put(s, a, { x: Math.round(x), depth: Math.round(depth + bow * (1 - (x / 100) ** 2)) })); });
  return ops;
}

// ======================================================================= one after another round the same path
/** who goes round with strip A: the voices of its track where they stand apart, or all that stand @param {Song} s @param {Strip} a @returns {Strip[]} */
const company = (s, a) => {
  const { t } = a, apart = t != null && a.pad == null ? s.tracks[t]?.voicePlaces : null;
  if (t != null && apart?.length) return apart.map((/** @type {unknown} */ _, /** @type {number} */ v) => ({ t, v }));
  const all = standing(s);
  return all.length ? all : strips(s);
};
const moves = (/** @type {Song} */ s, /** @type {Strip} */ a) => { const r = read(s, a); return lfoOf(a.v != null ? r?.lfo : r?.spaceLfo); };
const after = (/** @type {number} */ i, /** @type {number} */ n) => Math.round(i / n * 360) % 360;
/** do they all make one movement, each the same way behind the one before? @param {Strip} a @param {Song} s */
const inCanon = (a, s = song()) => {
  const all = company(s, a).map(x => moves(s, x)), lead = all[0];
  return all.length > 1 && !!lead?.shape && all.every((x, i) => x.phase === after(i, all.length) && ['shape', 'rate', 'sync', 'size', 'tilt'].every(k => Reflect.get(x, k) === Reflect.get(lead, k)));
};

// ======================================================================= the commands
/** turned on; and if nobody stood there, everybody comes on @param {any} s @param {any} [more] */
const on = (s, more = {}) => { const q = { on: 1, ...more }, come = enter(as(s, q)), ops = [...set(s, q), ...come]; return come.length ? levelled(s, ops) : ops; };
/** @type {['depth' | 'height', number, number, number][]} */
const axes = [['depth', FRONT, 0, 101], ['height', 0, -100, 201]];
const writes = ['stage', 'tracks.*.pan', 'tracks.*.depth', 'tracks.*.height', 'tracks.*.spaceLfo', 'tracks.*.voicePlaces', 'tracks.*.kit.*.strip', 'buses.*.pan', 'buses.*.depth', 'buses.*.height', 'buses.*.spaceLfo'], icon = 'vidStadium', ids = Object.keys(PRESETS);
const strip = { t: 'int?', pad: 'int?', g: 'int?', v: 'int?' }, pick = (/** @type {CommandArgs} */ a) => a.g != null ? { g: a.g } : a.v != null ? { t: a.t, v: a.v } : a.pad != null ? { t: a.t, pad: a.pad } : { t: a.t };
const mine = (/** @type {any} */ c, /** @type {any} */ a) => pick({ ...a, t: a.t ?? c.t }), some = (/** @type {any} */ c, /** @type {() => number} */ r) => { const l = strips(c.s); return l.length ? { ...l[Math.floor(r() * l.length)] } : null; };
const nameOf = (/** @type {any} */ s, /** @type {Strip} */ a) => a.g != null ? s.buses?.[a.g]?.name : a.pad != null ? A.padName(s.tracks[a.t ?? 0], a.pad) : s.tracks[a.t ?? 0]?.name;
const free = (/** @type {any} */ c, /** @type {any} */ a) => whyNot(c.s, mine(c, a));
C.defs('mix', [
  { id: 'stage.on', place: 'stage.on', toggles: true, args: {}, writes, icon, label: () => msg('stage-on'), tip: () => msg('stage-on-tip'), on: (/** @type {any} */ c) => of(c.s).on !== 0, gen: () => ({}),
    run: (/** @type {any} */ c) => of(c.s).on ? [O.set(['stage', 'on'], 0)] : on(c.s) },
  { id: 'stage.bus', place: 'stage.bus', args: { value: 'int' }, writes, icon: 'mixRoute', label: () => msg('stage-bus'), tip: () => msg('stage-bus-tip'), get: (/** @type {any} */ c) => of(c.s).bus,
    opts: (/** @type {any} */ c) => [msg('stage-whole'), ...(c.s.buses || []).map((/** @type {any} */ b) => b.name)].map((label, value) => ({ label, value })),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !a.value || a.value > 0 && !!c.s.buses?.[a.value - 1], whyNot: () => msg('stage-no-bus'), gen: () => ({ value: 0 }),
    run: (/** @type {any} */ c, /** @type {any} */ a) => on(c.s, { bus: a.value }) },
  ...[...KEYS, 'aspect'].map(k => ({ id: 'stage.' + k, args: {}, writes, noIcon: 'a bar', label: () => msg('stage-' + k), tip: () => msg(`stage-${k}-tip`),
    value: { path: () => ['stage', k], def: Object.entries(DEFAULTS).find(([name]) => name === k)?.[1], prep: (/** @type {CommandCtx} */ c) => c.s.stage ? [] : on(c.s) }, gen: (/** @type {CommandCtx} */ _c, /** @type {() => number} */ r) => ({ value: Math.floor(r() * 101) }) })),
  { id: 'stage.place', args: { ...strip, x: 'num?', depth: 'num?', height: 'num?' }, writes, icon: 'hand', label: () => msg('stage-place'), tip: () => msg('stage-place-tip'), when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !free(c, a), whyNot: free,
    gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const a = some(c, r); return a && { ...a, x: Math.floor(r() * 201) - 100, depth: Math.floor(r() * 101), height: Math.floor(r() * 201) - 100 }; },
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => [...set(c.s, { on: 1 }), ...put(c.s, mine(c, a), { x: a.x, depth: a.depth, height: a.height })] },
  ...axes.map(([k, def, lo, span]) => ({
    id: 'stage.' + k, args: { ...strip, value: 'num' }, place: [`tracks.$t.${k}`, `buses.$g.${k}`, `tracks.$t.kit.$pad.strip.${k}`], writes, noIcon: 'a bar',
    label: () => msg('stage-' + k), tip: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => msg(`stage-${k}-tip`, { name: nameOf(c.s, mine(c, a)) || '' }),
    when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !free(c, a), whyNot: free, get: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => read(c.s, mine(c, a))?.[k] ?? def,
    gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const a = some(c, r); return a && { ...a, value: lo + Math.floor(r() * span) }; },
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => [...set(c.s, { on: 1 }), ...put(c.s, mine(c, a), { [k]: Number(a.value) })]
  })),
  { id: 'stage.lfo', args: { ...strip, shape: 'int?', rate: 'num?', sync: 'int?', size: 'num?', tilt: 'num?', phase: 'num?' }, writes, icon: 'wave', label: () => msg('stage-lfo'), tip: () => msg('stage-lfo-tip'),
    when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !free(c, a), whyNot: free,
    gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const a = some(c, r); return a && { ...a, shape: 1 + Math.floor(r() * 6), rate: Math.floor(r() * 101), size: 25 + Math.floor(r() * 55) }; },
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
      const t = mine(c, a), r = read(c.s, t), u = lfoOf(t.v != null ? r?.lfo : r?.spaceLfo), n = (/** @type {string} */ k, /** @type {number} */ d, /** @type {number} */ lo, /** @type {number} */ hi) => a[k] != null ? round(clamp(Number(a[k]), lo, hi)) : d;
      return [...set(c.s, { on: 1 }), ...put(c.s, t, { lfo: { shape: Math.round(n('shape', u.shape, 0, 6)), rate: n('rate', u.rate, 0, 100), sync: a.sync != null ? (a.sync ? 1 : 0) : u.sync, size: n('size', u.size, 0, 100), tilt: n('tilt', u.tilt, -90, 90), phase: a.phase != null ? round((Number(a.phase) % 360 + 360) % 360) : u.phase } })];
    } },
  { id: 'stage.split', args: { t: 'int?', count: 'int?' }, writes, icon: 'hand', label: () => msg('stage-split'), tip: () => msg('stage-split-tip'),
    when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const t = Number(a.t ?? c.t); const tr = c.s.tracks[t]; return !!tr && tr.mode !== 3 && !whyNot(c.s, { t }); },
    whyNot: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => whyNot(c.s, { t: Number(a.t ?? c.t) }) || msg('stage-not-here'),
    gen: (/** @type {CommandCtx} */ c) => { const a = strips(c.s).find(x => x.t != null && c.s.tracks[x.t]?.mode !== 3); return a ? { t: a.t, count: 4 } : null; },
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
      const t = Number(a.t ?? c.t), tr = c.s.tracks[t];
      if (!tr) return [];
      let defN = 4;
      for (const o of tr.patch?.ops || []) if (o?.type === 'VOICE' && o.choir > 1) defN = clamp(Math.round(o.choir), 2, 8);
      const n = a.count != null ? clamp(Math.round(Number(a.count)), 0, 8) : (tr.voicePlaces?.length ? 0 : defN);
      if (n < 2) return [O.set(['tracks', t, 'voicePlaces'], null)];
      const cur = tr.voicePlaces || [], cx = tr.pan || 0, cz = tr.depth ?? FRONT, cy = tr.height || 0;
      const list = Array.from({ length: n }, (_, i) => cur[i] || {
        x: round(clamp(cx + ((i / (n - 1)) * 2 - 1) * 62, -95, 95)),
        height: round(clamp(cy + ((i % 2 ? 1 : -1) * 26), -80, 80)),
        depth: round(clamp(cz + Math.abs((i / (n - 1)) * 2 - 1) * 22, 5, 95)),
        lfo: { ...LFO_DEF }
      });
      return [...set(c.s, { on: 1 }), ...(tr.depth == null ? put(c.s, { t }, { depth: FRONT }) : []), O.set(['tracks', t, 'voicePlaces'], list)];
    } },
  { id: 'stage.canon', toggles: true, args: strip, writes, icon: 'wave', label: () => msg('stage-canon'), tip: () => msg('stage-canon-tip'),
    on: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => inCanon(mine(c, a), c.s),
    when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => company(c.s, mine(c, a)).length > 1, whyNot: () => msg('stage-canon-alone'),
    gen: (/** @type {CommandCtx} */ c) => company(c.s, { t: c.t }).length > 1 ? {} : null,
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
      const own = mine(c, a), all = company(c.s, own), off = inCanon(own, c.s), first = moves(c.s, own);
      const lead = first.shape ? first : all.map(x => moves(c.s, x)).find(x => x.shape) || { ...first, shape: 1 };
      return [...set(c.s, { on: 1 }), ...enter(as(c.s, { on: 1 })), ...all.flatMap((x, i) => put(c.s, x, { lfo: { ...lead, size: lead.size || LFO_DEF.size, phase: off ? 0 : after(i, all.length) } }))];
    } },
  { id: 'stage.leave', args: strip, writes, icon: 'del', label: () => msg('stage-leave'), tip: () => msg('stage-leave-tip'), when: (/** @type {any} */ c, /** @type {any} */ a) => read(c.s, mine(c, a))?.depth != null, whyNot: () => msg('stage-not-on'),
    needs: () => ['stage.place', { t: 0, x: 0, depth: FRONT }], gen: (/** @type {any} */ c) => standing(c.s)[0] || null, run: (/** @type {any} */ c, /** @type {any} */ a) => put(c.s, mine(c, a), null) },
  { id: 'stage.preset', args: { id: 'str' }, writes, icon, label: () => msg('stage-preset'), tip: () => msg('stage-preset-tip'), when: (/** @type {any} */ c, /** @type {any} */ a) => Object.hasOwn(PRESETS, a.id ?? ids[0]), whyNot: () => msg('stage-no-preset', { list: ids.join(', ') }),
    gen: (/** @type {any} */ c, /** @type {() => number} */ r) => ({ id: ids[Math.floor(r() * ids.length)] }),
    run: (/** @type {any} */ c, /** @type {any} */ a) => { const q = /** @type {any} */ (PRESETS)[a.id], room = { on: 1, size: q.size, walls: q.walls, ear: q.ear, mix: q.mix ?? 100 }; return levelled(c.s, [...set(c.s, room), ...seat(as(c.s, room), q)]); } },
]);
A.stage = { DEFAULTS, KEYS, PRESETS, FRONT, LFO_DEF, lfoOf, of, on: (s = song()) => !!s?.stage && of(s).on !== 0, at, at3d, stands, strips, drums, standing, whyNot, pathOf, nameOf, inCanon };
})();
