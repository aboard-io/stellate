// WHAT KIND OF ENVELOPE IT IS. The engine has two (docs/STELLATE88.md 64): four stages, and up to sixteen points with curves, a point
// it waits at and a loop. Of these the page makes six, and which one an envelope is can be read from it: nothing is written for it.
// A sound that shapes its own notes (a piano, a guitar, a bell, FM's operators, a drum's circuit) has a seventh before them, NATURAL:
// it plays as it does. Any other kind is laid over that (env.over), and begins as a shape that changes nothing: open at once, and full.
//   ADSR     the four stages                          DAHDSR   four points: a delay, up, a hold, down to where it waits
//   AD       up and away, whatever the key does       CURVE    the four stages with each bent as one likes
//   LOOP     round and round while the key is down    DRAWN    any other line of points
// OP, the operator it belongs to, tells whether the sound shapes its own notes; without it (the free envelope) there is no NATURAL.
//   D.envKind(env, op)      its kind            D.envAs(env, kind, op)   the fields that make it that kind, as env.put takes them: as near
//   D.envKinds(op)          those it can be     D.envTouch(op, env, change)   CHANGE, with what makes it heard on OP
//   D.envShown(env, op)     the envelope as it is drawn: a NATURAL one's numbers do nothing, so it is drawn open
//   D.envAlong(f, was, first, to)   a stage of one layer when the first layer's is moved
//   D.envPoints(env)        [[time, level, bend], ...] to where it waits and on     to what it was as the kind can be
//   D.envGate(env)          the point after which it waits for the key to go up, or -1
//   D.envBend(x, bend)      how far a leg is, x of the way through it, as the engine bends it (Mseg.h)
//   D.envInBeats(env, on, bpm)   the fields that put its times in beats, or back
//   D.envPlayed(song)       the song with the times that are in beats in milliseconds: what the engine is sent
(function () {
'use strict';
const D = window.S88D;
const FALL = 77;   // (the bend of the four stages' fall, exp(-4.6 x))
D.ENV_KINDS = ['ADSR', 'DAHDSR', 'AD', 'CURVE', 'LOOP', 'DRAWN'];
/** @typedef {[number, number, number]} EnvPoint
 * @typedef {Partial<Env>} EnvLike
 * @typedef {{ type?: string, wave?: number }} OpLike
 * @typedef {{ a?: number, d?: number, s?: number, r?: number, pts?: number[][] | null, sus?: number | null, ls?: number | null, le?: number | null, loop?: string | null, inv?: number | null, beats?: number | null, over?: number | null, ring?: number | null }} EnvPatch */
/** the models that shape their own notes (kind::ownsEnvelope, Kinds.h). WIND and BRASS do too, but take the four stages as the
 * player's breath, all but the drones */
const OWN = ['FM6', 'FM4', 'PIANO', 'GUITAR', 'STRUCK', 'NET', 'HAND', 'DRUM', 'BUILT'];
const DRONES = window.S88.KINDS.WIND?.models.indexOf('DRONES') ?? -1;
/** @param {OpLike | null | undefined} o */
D.envOwn = o => !!o && ((o.type !== undefined && OWN.includes(o.type)) || (o.type === 'WIND' && ((o.wave ?? 0) | 0) === DRONES));
/** sounds that end as they do when the key is up, whatever Release says, until it is set by hand (env.ring) @param {OpLike | null | undefined} o */
const ends = o => !!o && ((o.type !== undefined && !!window.S88.KINDS[o.type]) || o.type === 'VOICE' || o.type === 'DRUM');
/** @param {OpLike | null | undefined} o */
D.envKinds = o => (D.envOwn(o) ? ['NATURAL', ...D.ENV_KINDS] : D.ENV_KINDS);
/** @param {EnvLike | null | undefined} e @returns {EnvPoint[]} */
const drawn = e => (e && Array.isArray(e.pts) ? e.pts.map(q => [q[0] ?? 0, q[1] ?? 0, q[2] ?? 0]) : []);
/** @param {EnvLike | null | undefined} e @param {OpLike | null | undefined} [o] */
const natural = (e, o) => D.envOwn(o) && !e?.over && !drawn(e).length;
/** @param {EnvLike | null | undefined} e @param {OpLike | null | undefined} [o] */
D.envShown = (e, o) => (natural(e, o) ? { ...e, a: 0, s: 100 } : e);
/** a stage (a, d, s or r) of one layer when the first layer's goes from FIRST to TO: a level by as much, a time by as many times @param {string} f @param {number} was @param {number} first @param {number} to */
D.envAlong = (f, was, first, to) => Math.max(0, Math.min(f === 's' ? 100 : 10000, Math.round(f === 's' ? was + to - first : first > 0 ? was * to / first : to)));
/** @param {EnvLike | null | undefined} e */
const turns = e => e?.loop === 'REPEAT' || e?.loop === 'ALTERNATE';

/** @param {EnvLike | null | undefined} e @param {OpLike | null | undefined} [o] */
D.envKind = (e, o) => {
  const p = drawn(e), n = p.length, sus = e?.sus ?? -1;
  if (natural(e, o)) return 'NATURAL';
  if (!n) return 'ADSR';
  if (turns(e)) return 'LOOP';
  if (e?.loop === 'HOLD') return 'DRAWN';
  const p0 = p[0], p1 = p[1], p2 = p[2];
  if (n === 2 && p0?.[1] === 100 && sus === 1) return 'CURVE';
  if (n === 2 && p0?.[1] === 100 && p1?.[1] === 0 && sus < 0) return 'AD';
  if (n === 4 && sus === 3 && p0?.[1] === 0 && p1?.[1] === 100 && p2?.[1] === 100) return 'DAHDSR';
  return 'DRAWN';
};
/** @param {EnvLike | null | undefined} e @returns {EnvPoint[]} */
D.envPoints = e => {
  const p = drawn(e);
  return p.length ? p.map(q => [q[0], q[1], q[2] || 0]) : [[e?.a ?? 2, 100, 0], [e?.d ?? 400, e?.s ?? 80, FALL]];
};
/** @param {EnvLike | null | undefined} e */
D.envGate = e => {
  const p = drawn(e);
  if (!p.length) return 1;
  if (turns(e)) return Math.min(p.length - 1, Math.max(0, e?.le ?? -1));
  if (e && (e.sus ?? -1) >= 0 && e.loop !== 'HOLD') return Math.min(p.length - 1, e.sus ?? 0);
  const last = p[p.length - 1];
  return (last && last[1] > 0) || e?.loop === 'HOLD' ? p.length - 1 : -1;
};
D.envBend = (/** @type {number} */ x, /** @type {number} */ bend) => {
  const k = bend / 100 * 6;
  return Math.abs(bend) < 0.1 ? x : (1 - Math.exp(-k * x)) / (1 - Math.exp(-k));
};

/** CHANGE to the envelope E of the operator O, with what it takes for it to be heard there
 * @param {OpLike | null | undefined} o @param {EnvLike | null | undefined} e @param {EnvPatch} change @returns {EnvPatch} */
D.envTouch = (o, e, change) => {
  /** @param {'a' | 'd' | 's' | 'r'} k */
  const given = k => change[k] != null;
  const own = D.envOwn(o);
  /** @type {EnvPatch} */
  const out = { ...change };
  const pts = 'pts' in change ? (change.pts ?? undefined) : e?.pts;
  if (own && !('over' in change) && (given('a') || given('d') || given('s') || given('r')) && natural(e, o) && !pts?.length) {
    // (a drum circuit's own decay is this one's: alone, it makes the drum longer or shorter)
    if (o?.type === 'DRUM' && !given('a') && !given('s') && !given('r')) return out;
    Object.assign(out, { a: 0, s: 100, ...change, over: 1 });
  }
  // (a decay is heard only where there is somewhere to go down to)
  if (own && !pts?.length && given('d') && change.s == null && (out.s ?? e?.s) === 100) out.s = 50;
  if (ends(o) && !('ring' in change)) {
    /** @type {EnvLike} */
    const next = { ...e, ...(pts ? { pts } : {}), ...(change.sus != null ? { sus: change.sus } : {}), ...(change.le != null ? { le: change.le } : {}), ...(change.loop != null ? { loop: change.loop } : {}) };
    const gate = pts?.length ? D.envGate(next) : 1;
    if (given('r') || (change.pts?.length && pts && (gate < 0 || gate < pts.length - 1))) out.ring = 1;
  }
  return out;
};
/** @type {EnvPatch} */
const NONE = { pts: null, sus: null, ls: null, le: null, loop: null, inv: null, beats: null };
/** what the four stages would be of an envelope with points @param {EnvLike | null | undefined} e */
const stages = e => {
  const p = drawn(e), kind = D.envKind(e), r = e?.r ?? 300;
  if (!p.length) return { a: e?.a ?? 2, d: e?.d ?? 400, s: e?.s ?? 80, r };
  const p0 = p[0], p1 = p[1], p3 = p[3];
  if (kind === 'DAHDSR' && p1 && p3) return { a: p1[0], d: p3[0], s: p3[1], r };
  if (kind === 'LOOP' && p0 && p1) return { a: p0[0], d: p1[0], s: p1[1], r };
  // (up to its highest point, then on to where it waits)
  const gate = D.envGate(e), last = gate < 0 ? p.length - 1 : gate;
  const top = p.reduce((b, q, i) => (i <= last && q[1] > (p[b]?.[1] ?? -Infinity) ? i : b), 0);
  const sum = (/** @type {number} */ from, /** @type {number} */ to) => p.slice(from, to).reduce((t, q) => t + q[0], 0);
  return { a: sum(0, top + 1), d: sum(top + 1, last + 1) || 300, s: gate < 0 ? 0 : (p[last]?.[1] ?? 0), r };
};
/** @param {EnvLike | null | undefined} e0 @param {string} kind @param {OpLike | null | undefined} [o] @returns {EnvPatch} */
D.envAs = (e0, kind, o) => {
  if (D.envKind(e0, o) === kind) return {};
  if (kind === 'NATURAL') return { ...NONE, over: null, ring: null };
  const own = D.envOwn(o), e = D.envShown(e0, o);
  const { a, d, s, r } = stages(e), beats = e?.beats ? 1 : null;
  /** @param {number[][]} pts @param {number} sus @param {EnvPatch} [more] @returns {EnvPatch} */
  const points = (pts, sus, more = {}) => ({ ...NONE, pts, sus, beats, r, ...(own && { over: 1 }), ...(ends(o) && (sus < 0 || sus < pts.length - 1) && { ring: 1 }), ...more });
  if (kind === 'ADSR') return { ...NONE, a: Math.min(a, 10000), d: Math.min(d, 10000), s, r, ...(own && { over: 1 }) };
  if (kind === 'DAHDSR') return points([[0, 0, 0], [a, 100, 0], [beats ? 250 : 120, 100, 0], [d, s, FALL]], 3);
  if (kind === 'AD') return points([[a, 100, 0], [d, 0, FALL]], -1);
  if (kind === 'CURVE') return points([[a, 100, 0], [d, s, FALL]], 1);
  // (down and up again, far enough to be heard)
  if (kind === 'LOOP') return points([[a, 100, 0], [Math.max(d, 80), Math.min(s, 30), 40], [Math.max(d, 80), 100, -40]], -1, { ls: 0, le: 2, loop: 'REPEAT' });
  // (the same line with one more point on it to take hold of)
  const p = D.envPoints(e), half = s + (100 - s) * (1 - D.envBend(0.3, FALL));
  if (drawn(e).length > 2 && turns(e)) { const le = e?.le ?? -1; return { loop: 'NONE', ls: -1, le: -1, sus: le, ...(ends(o) && le < drawn(e).length - 1 && { ring: 1 }) }; }
  return points(p.length === 2 ? [[a, 100, 0], [Math.round(d * 0.3), Math.round(half), 25], [Math.round(d * 0.7), s, 60]] : [...p, [Math.max(1, Math.round(r / 2)), Math.round(s / 3), 40]], 2);
};

/** envelopes whose times are in thousandths of a beat, as the engine plays them at BPM
 * @template {EnvLike | null | undefined} E @param {E} e @param {number} bpm @returns {E} */
const inMs = (e, bpm) => (e?.beats && drawn(e).length ? { ...e, pts: drawn(e).map(q => [q[0] * 60 / bpm, q[1], q[2] || 0]) } : e);
D.envMs = inMs;
/** the fields that put its times in beats, or back in milliseconds: the same at this tempo
 * @param {EnvLike | null | undefined} e @param {boolean} on @param {number} bpm @returns {EnvPatch} */
D.envInBeats = (e, on, bpm) => (!!e?.beats === on || !drawn(e).length ? {} : { beats: on ? 1 : null, pts: drawn(e).map(q => [Math.min(30000, Math.round(on ? q[0] * bpm / 60 : q[0] * 60 / bpm)), q[1], q[2] || 0]) });
/** each sound as it was sent before, so that one that has not changed is seen to be the same @type {WeakMap<object, { bpm: number, sound: Patch }>} */
const kept = new WeakMap();
/** @param {Patch | null | undefined} p @param {number} bpm @returns {Patch | null | undefined} */
const sound = (p, bpm) => {
  if (!p || !(p.menv?.beats || window.S88.layers(p).some(o => o?.env?.beats))) return p;
  const was = kept.get(p);
  if (was?.bpm === bpm) return was.sound;
  /** @type {Patch} */
  const made = p.ops
    ? { ...p, menv: inMs(p.menv, bpm), ops: p.ops.map(o => (o?.env?.beats ? { ...o, env: inMs(o.env, bpm) } : o)) }
    : { ...p, menv: inMs(p.menv, bpm) };
  kept.set(p, { bpm, sound: made });
  return made;
};
/** @param {Song} song @returns {Song} */
D.envPlayed = song => {
  const bpm = song?.bpm || 120;
  let changed = false;
  const tracks = (song?.tracks || []).map(t => {
    const patch = sound(t.patch, bpm), kit = t.kit?.map(p => sound(p, bpm));
    if (patch === t.patch && !kit?.some((p, i) => p !== t.kit?.[i])) return t;
    changed = true;
    return { ...t, patch, ...(kit && { kit }) };
  });
  return changed ? { ...song, tracks } : song;
};
window.S88.envPlayed = D.envPlayed; // (for bridge.js, which is loaded before)
})();
