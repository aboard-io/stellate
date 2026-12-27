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
  duo: { size: 15, walls: 35, ear: 20, seats: [[-32, 20, 'voice lead'], [32, 22, 'keys guitar piano pad']], rest: { from: -60, to: 60, depth: 65, bow: 10 } },
  quartet: { size: 25, walls: 45, ear: 25, seats: [[-60, 25, 'lead violin'], [-22, 32, 'keys pad piano'], [22, 32, 'voice viola'], [60, 25, 'bass cello'], [0, 70, 'drums']], rest: { from: -75, to: 75, depth: 75, bow: 10 } },
  orchestra: { size: 70, walls: 55, ear: 30, seats: [[-70, 15, 'violin lead'], [-30, 18, 'strings pad'], [30, 18, 'viola'], [68, 15, 'cello bass'], [-25, 48, 'flute oboe keys'], [25, 48, 'clarinet bassoon'], [-55, 52, 'harp piano guitar'], [35, 72, 'horn brass trumpet trombone'], [-10, 90, 'drums timpani'], [0, 8, 'voice']], rest: { from: -60, to: 60, depth: 50, bow: 15 } },
  church: { size: 95, walls: 80, ear: 45, seats: [[0, 20, 'voice lead'], [-85, 85, 'keys organ piano'], [0, 95, 'drums']], rest: { from: -70, to: 70, depth: 45, bow: 20 } },
  around: { size: 20, walls: 40, ear: 0, drums: true, seats: [[0, 8, 'kick bass'], [-22, 6, 'snare clap rim'], [-70, 5, 'hat hihat shaker'], [-85, 25, 'crash cymbal'], [80, 18, 'ride bell'], [-15, 25, 'high tom'], [35, 22, 'mid tom perc'], [70, 5, 'low floor tom']], rest: { from: -90, to: 90, depth: 35, bow: 20 } },
  line: { size: 40, walls: 40, ear: 30, seats: [], rest: { from: -90, to: 90, depth: 25, bow: 0 } },
};
// </spl>
/** @typedef {{ t?: number, pad?: number, g?: number }} Strip */
const DEFAULTS = { on: 1, bus: 0, size: 40, walls: 40, ear: 30, mix: 100 }, KEYS = ['size', 'walls', 'ear', 'mix'];
/** how deep one stands who has just come on: there it is as loud as it was */
const FRONT = 25;
const song = () => M.song, of = (s = song()) => ({ ...DEFAULTS, on: s?.stage ? 1 : 0, ...s?.stage });

// ======================================================================= who and where
/** where a strip is in the song @param {Strip} a @returns {(string | number)[]} */
const pathOf = a => a.g != null ? ['buses', a.g] : a.pad != null ? ['tracks', a.t ?? 0, 'kit', a.pad, 'strip'] : ['tracks', a.t ?? 0];
const read = (/** @type {any} */ s, /** @type {Strip} */ a) => a.pad != null ? s.tracks[a.t ?? -1]?.kit?.[a.pad] && A.padStrip(s.tracks[a.t ?? 0], a.pad) : a.g != null ? s.buses?.[a.g] : s.tracks[a.t ?? -1];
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
/** it is on the stage, and the stage is on: its pan is a place there @param {Strip} a */
const stands = (a, s = song()) => !!s?.stage && of(s).on !== 0 && !!at(a, s);
/** all that stand: the strips, and the drums that have places of their own */
const standing = (s = song()) => strips(s).flatMap(a => [a, ...(a.t != null && s.tracks[a.t].mode === 3 ? drums(s, a.t) : [])]).filter(a => at(a, s));

// ======================================================================= put there
const round = (/** @type {number} */ v) => Math.round(v * 10) / 10;
/** the edits that put strip A at a place, or in the wings (null) @param {any} s @param {Strip} a @param {{ x?: number, depth?: number } | null} to @returns {any[]} */
function put(s, a, to) {
  const x = read(s, a), P = pathOf(a), next = /** @type {any} */ ({ depth: to ? round(clamp(to.depth ?? x.depth ?? FRONT, 0, 100)) : null });
  if (to?.x != null) next.pan = round(clamp(to.x - home(s, a), -100, 100));
  if (a.pad != null && !s.tracks[a.t ?? 0].kit[a.pad].strip) return to ? [O.set(P, { ...x, ...next })] : [];
  return Object.entries(next).filter(([k, v]) => (x[k] ?? null) !== v).map(([k, v]) => O.set([...P, k], v));
}
/** the stage itself: there, and with these settings @param {any} s @param {any} [some] @returns {any[]} */
const set = (s, some = {}) => s.stage ? Object.entries(some).filter(([k, v]) => of(s)[/** @type {'on'} */ (k)] !== v).map(([k, v]) => O.set(['stage', k], v)) : [O.set(['stage'], { ...DEFAULTS, ...some })];
/** the song with some of it changed, to ask about before it is so */
const as = (/** @type {any} */ s, /** @type {any} */ some) => ({ ...s, stage: { ...of(s), ...some } });
/** where nobody stands yet everybody comes on, each where its pan is @param {any} s */
const enter = s => standing(s).length ? [] : strips(s).flatMap(a => put(s, a, {}));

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
  if (!kit) for (const a of all) if (a.t != null && s.tracks[a.t].mode === 3) for (const b of drums(s, a.t)) if (read(s, b).depth != null) ops.push(...put(s, b, null));
  row.forEach((a, i) => { const x = row.length > 1 ? from + (to - from) * i / (row.length - 1) : (from + to) / 2; ops.push(...put(s, a, { x: Math.round(x), depth: Math.round(depth + bow * (1 - (x / 100) ** 2)) })); });
  return ops;
}

// ======================================================================= the commands
const writes = ['stage', 'tracks.*.pan', 'tracks.*.depth', 'tracks.*.kit.*.strip', 'buses.*.pan', 'buses.*.depth'], icon = 'vidStadium', ids = Object.keys(PRESETS);
const strip = { t: 'int?', pad: 'int?', g: 'int?' }, pick = (/** @type {any} */ a) => a.g != null ? { g: a.g } : a.pad != null ? { t: a.t, pad: a.pad } : { t: a.t };
const mine = (/** @type {any} */ c, /** @type {any} */ a) => pick({ ...a, t: a.t ?? c.t }), some = (/** @type {any} */ c, /** @type {() => number} */ r) => { const l = strips(c.s); return l.length ? { ...l[Math.floor(r() * l.length)] } : null; };
const nameOf = (/** @type {any} */ s, /** @type {Strip} */ a) => a.g != null ? s.buses?.[a.g]?.name : a.pad != null ? A.padName(s.tracks[a.t ?? 0], a.pad) : s.tracks[a.t ?? 0]?.name;
const free = (/** @type {any} */ c, /** @type {any} */ a) => whyNot(c.s, mine(c, a));
C.defs('mix', [
  { id: 'stage.on', place: 'stage.on', toggles: true, args: {}, writes, icon, label: () => msg('stage-on'), tip: () => msg('stage-on-tip'), on: (/** @type {any} */ c) => of(c.s).on !== 0, gen: () => ({}),
    run: (/** @type {any} */ c) => of(c.s).on ? [O.set(['stage', 'on'], 0)] : [...set(c.s, { on: 1 }), ...enter(as(c.s, { on: 1 }))] },
  { id: 'stage.bus', place: 'stage.bus', args: { value: 'int' }, writes, icon: 'mixRoute', label: () => msg('stage-bus'), tip: () => msg('stage-bus-tip'), get: (/** @type {any} */ c) => of(c.s).bus,
    opts: (/** @type {any} */ c) => [msg('stage-whole'), ...(c.s.buses || []).map((/** @type {any} */ b) => b.name)].map((label, value) => ({ label, value })),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !a.value || a.value > 0 && !!c.s.buses?.[a.value - 1], whyNot: () => msg('stage-no-bus'), gen: () => ({ value: 0 }),
    run: (/** @type {any} */ c, /** @type {any} */ a) => [...set(c.s, { on: 1, bus: a.value }), ...enter(as(c.s, { on: 1, bus: a.value }))] },
  ...KEYS.map(k => ({ id: 'stage.' + k, args: {}, writes, noIcon: 'a bar', label: () => msg('stage-' + k), tip: () => msg(`stage-${k}-tip`),
    value: { path: () => ['stage', k], def: DEFAULTS[/** @type {'size'} */ (k)], prep: (/** @type {any} */ c) => c.s.stage ? [] : [...set(c.s), ...enter(as(c.s, {}))] }, gen: (/** @type {any} */ c, /** @type {() => number} */ r) => ({ value: Math.floor(r() * 101) }) })),
  { id: 'stage.place', args: { ...strip, x: 'num?', depth: 'num?' }, writes, icon: 'hand', label: () => msg('stage-place'), tip: () => msg('stage-place-tip'), when: (/** @type {any} */ c, /** @type {any} */ a) => !free(c, a), whyNot: free,
    gen: (/** @type {any} */ c, /** @type {() => number} */ r) => { const a = some(c, r); return a && { ...a, x: Math.floor(r() * 201) - 100, depth: Math.floor(r() * 101) }; },
    run: (/** @type {any} */ c, /** @type {any} */ a) => [...set(c.s, { on: 1 }), ...put(c.s, mine(c, a), { x: a.x, depth: a.depth })] },
  { id: 'stage.depth', args: { ...strip, value: 'num' }, place: ['tracks.$t.depth', 'buses.$g.depth', 'tracks.$t.kit.$pad.strip.depth'], writes, noIcon: 'a bar', label: () => msg('stage-depth'), tip: (/** @type {any} */ c, /** @type {any} */ a) => msg('stage-depth-tip', { name: nameOf(c.s, mine(c, a)) || '' }),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !free(c, a), whyNot: free, get: (/** @type {any} */ c, /** @type {any} */ a) => read(c.s, mine(c, a))?.depth ?? FRONT,
    gen: (/** @type {any} */ c, /** @type {() => number} */ r) => { const a = some(c, r); return a && { ...a, value: Math.floor(r() * 101) }; },
    run: (/** @type {any} */ c, /** @type {any} */ a) => [...set(c.s, { on: 1 }), ...put(c.s, mine(c, a), { depth: a.value })] },
  { id: 'stage.leave', args: strip, writes, icon: 'cross', label: () => msg('stage-leave'), tip: () => msg('stage-leave-tip'), when: (/** @type {any} */ c, /** @type {any} */ a) => read(c.s, mine(c, a))?.depth != null, whyNot: () => msg('stage-not-on'),
    needs: () => ['stage.place', { t: 0, x: 0, depth: FRONT }], gen: (/** @type {any} */ c) => standing(c.s)[0] || null, run: (/** @type {any} */ c, /** @type {any} */ a) => put(c.s, mine(c, a), null) },
  { id: 'stage.preset', args: { id: 'str' }, writes, icon, label: () => msg('stage-preset'), tip: () => msg('stage-preset-tip'), when: (/** @type {any} */ c, /** @type {any} */ a) => Object.hasOwn(PRESETS, a.id ?? ids[0]), whyNot: () => msg('stage-no-preset', { list: ids.join(', ') }),
    gen: (/** @type {any} */ c, /** @type {() => number} */ r) => ({ id: ids[Math.floor(r() * ids.length)] }),
    run: (/** @type {any} */ c, /** @type {any} */ a) => { const q = /** @type {any} */ (PRESETS)[a.id], room = { on: 1, size: q.size, walls: q.walls, ear: q.ear, mix: q.mix ?? 100 }; return [...set(c.s, room), ...seat(as(c.s, room), q)]; } },
]);
A.stage = { DEFAULTS, KEYS, PRESETS, FRONT, of, on: (s = song()) => !!s?.stage && of(s).on !== 0, at, stands, strips, drums, standing, whyNot, pathOf, nameOf };
})();
