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
/** the models that shape their own notes (kind::ownsEnvelope, Kinds.h). WIND and BRASS do too, but take the four stages as the
 * player's breath, all but the drones; and so does a BUILT instrument with a learned part in it */
const OWN = ['FM6', 'FM4', 'PIANO', 'GUITAR', 'STRUCK', 'NET', 'HAND', 'DRUM'], DRONES = window.S88.KINDS.WIND.models.indexOf('DRONES');
D.envOwn = (/** @type {any} */ o) => !!o && (OWN.includes(o.type) || (o.type === 'WIND' && (o.wave | 0) === DRONES) || (o.type === 'BUILT' && !o.inst?.parts?.some((/** @type {any} */ q) => q?.kind === 'ddsp')));
/** sounds that end as they do when the key is up, whatever Release says, until it is set by hand (env.ring) */
const ends = (/** @type {any} */ o) => !!o && (!!window.S88.KINDS[o.type] || o.type === 'VOICE' || o.type === 'DRUM');
D.envKinds = (/** @type {any} */ o) => (D.envOwn(o) ? ['NATURAL', ...D.ENV_KINDS] : D.ENV_KINDS);
const natural = (/** @type {any} */ e, /** @type {any} */ o) => D.envOwn(o) && !e?.over && !drawn(e).length;
D.envShown = (/** @type {any} */ e, /** @type {any} */ o) => (natural(e, o) ? { ...e, a: 0, s: 100 } : e);
/** @typedef {[number, number, number]} EnvPoint */
/** @param {any} e @returns {EnvPoint[]} */
const drawn = e => (e && Array.isArray(e.pts) ? e.pts : []);
const turns = (/** @type {any} */ e) => e.loop === 'REPEAT' || e.loop === 'ALTERNATE';

D.envKind = (/** @type {any} */ e, /** @type {any} */ o) => {
  const p = drawn(e), n = p.length, sus = e?.sus ?? -1;
  if (natural(e, o)) return 'NATURAL';
  if (!n) return 'ADSR';
  if (turns(e)) return 'LOOP';
  if (e.loop === 'HOLD') return 'DRAWN';
  if (n === 2 && p[0][1] === 100 && sus === 1) return 'CURVE';
  if (n === 2 && p[0][1] === 100 && p[1][1] === 0 && sus < 0) return 'AD';
  if (n === 4 && sus === 3 && p[0][1] === 0 && p[1][1] === 100 && p[2][1] === 100) return 'DAHDSR';
  return 'DRAWN';
};
D.envPoints = (/** @type {any} */ e) => {
  const p = drawn(e);
  return p.length ? p.map(q => /** @type {EnvPoint} */ ([q[0], q[1], q[2] || 0])) : /** @type {EnvPoint[]} */ ([[e?.a ?? 2, 100, 0], [e?.d ?? 400, e?.s ?? 80, FALL]]);
};
D.envGate = (/** @type {any} */ e) => {
  const p = drawn(e);
  if (!p.length) return 1;
  if (turns(e)) return Math.min(p.length - 1, Math.max(0, e.le ?? -1));
  if ((e.sus ?? -1) >= 0 && e.loop !== 'HOLD') return Math.min(p.length - 1, e.sus);
  return p[p.length - 1][1] > 0 || e.loop === 'HOLD' ? p.length - 1 : -1;
};
D.envBend = (/** @type {number} */ x, /** @type {number} */ bend) => {
  const k = bend / 100 * 6;
  return Math.abs(bend) < 0.1 ? x : (1 - Math.exp(-k * x)) / (1 - Math.exp(-k));
};

/** CHANGE to the envelope E of the operator O, with what it takes for it to be heard there @returns {any} */
D.envTouch = (/** @type {any} */ o, /** @type {any} */ e, /** @type {any} */ change) => {
  const given = (/** @type {string} */ k) => change[k] != null, own = D.envOwn(o), out = { ...change }, pts = 'pts' in change ? change.pts : e?.pts;
  if (own && !('over' in change) && ['a', 'd', 's', 'r'].some(given) && natural(e, o) && !pts?.length) {
    // (a drum circuit's own decay is this one's: alone, it makes the drum longer or shorter)
    if (o.type === 'DRUM' && !['a', 's', 'r'].some(given)) return out;
    Object.assign(out, { a: 0, s: 100, ...change, over: 1 });
  }
  // (a decay is heard only where there is somewhere to go down to)
  if (own && !pts?.length && given('d') && change.s == null && (out.s ?? e?.s) === 100) out.s = 50;
  if (ends(o) && !('ring' in change)) {
    const next = { ...e, ...change, pts }, gate = pts?.length ? D.envGate(next) : 1;
    if (given('r') || (change.pts?.length && (gate < 0 || gate < pts.length - 1))) out.ring = 1;
  }
  return out;
};
const NONE = { pts: null, sus: null, ls: null, le: null, loop: null, inv: null, beats: null };
/** what the four stages would be of an envelope with points */
const stages = (/** @type {any} */ e) => {
  const p = drawn(e), kind = D.envKind(e), r = e?.r ?? 300;
  if (!p.length) return { a: e?.a ?? 2, d: e?.d ?? 400, s: e?.s ?? 80, r };
  if (kind === 'DAHDSR') return { a: p[1][0], d: p[3][0], s: p[3][1], r };
  if (kind === 'LOOP' && p.length > 1) return { a: p[0][0], d: p[1][0], s: p[1][1], r };
  // (up to its highest point, then on to where it waits)
  const gate = D.envGate(e), last = gate < 0 ? p.length - 1 : gate, top = p.reduce((b, q, i) => (i <= last && q[1] > p[b][1] ? i : b), 0), sum = (/** @type {number} */ from, /** @type {number} */ to) => p.slice(from, to).reduce((t, q) => t + q[0], 0);
  return { a: sum(0, top + 1), d: sum(top + 1, last + 1) || 300, s: gate < 0 ? 0 : p[last][1], r };
};
D.envAs = (/** @type {any} */ e0, /** @type {string} */ kind, /** @type {any} */ o) => {
  if (D.envKind(e0, o) === kind) return {};
  if (kind === 'NATURAL') return { ...NONE, over: null, ring: null };
  const own = D.envOwn(o), e = D.envShown(e0, o);
  const { a, d, s, r } = stages(e), beats = e?.beats ? 1 : null, points = (/** @type {number[][]} */ pts, /** @type {number} */ sus, /** @type {object} */ more = {}) => ({ ...NONE, pts, sus, beats, r, ...(own && { over: 1 }), ...(ends(o) && (sus < 0 || sus < pts.length - 1) && { ring: 1 }), ...more });
  if (kind === 'ADSR') return { ...NONE, a: Math.min(a, 10000), d: Math.min(d, 10000), s, r, ...(own && { over: 1 }) };
  if (kind === 'DAHDSR') return points([[0, 0, 0], [a, 100, 0], [beats ? 250 : 120, 100, 0], [d, s, FALL]], 3);
  if (kind === 'AD') return points([[a, 100, 0], [d, 0, FALL]], -1);
  if (kind === 'CURVE') return points([[a, 100, 0], [d, s, FALL]], 1);
  // (down and up again, far enough to be heard)
  if (kind === 'LOOP') return points([[a, 100, 0], [Math.max(d, 80), Math.min(s, 30), 40], [Math.max(d, 80), 100, -40]], -1, { ls: 0, le: 2, loop: 'REPEAT' });
  // (the same line with one more point on it to take hold of)
  const p = D.envPoints(e), half = s + (100 - s) * (1 - D.envBend(0.3, FALL));
  if (drawn(e).length > 2 && turns(e)) return { loop: 'NONE', ls: -1, le: -1, sus: e.le, ...(ends(o) && e.le < drawn(e).length - 1 && { ring: 1 }) };
  return points(p.length === 2 ? [[a, 100, 0], [Math.round(d * 0.3), Math.round(half), 25], [Math.round(d * 0.7), s, 60]] : [...p, [Math.max(1, Math.round(r / 2)), Math.round(s / 3), 40]], 2);
};

/** envelopes whose times are in thousandths of a beat, as the engine plays them at BPM */
const inMs = (/** @type {any} */ e, /** @type {number} */ bpm) => (e?.beats && drawn(e).length ? { ...e, pts: drawn(e).map(q => [q[0] * 60 / bpm, q[1], q[2] || 0]) } : e);
D.envMs = inMs;
/** the fields that put its times in beats, or back in milliseconds: the same at this tempo */
D.envInBeats = (/** @type {any} */ e, /** @type {boolean} */ on, /** @type {number} */ bpm) => (!!e?.beats === on || !drawn(e).length ? {} : { beats: on ? 1 : null, pts: drawn(e).map(q => [Math.min(30000, Math.round(on ? q[0] * bpm / 60 : q[0] * 60 / bpm)), q[1], q[2] || 0]) });
/** each sound as it was sent before, so that one that has not changed is seen to be the same @type {WeakMap<object, { bpm: number, sound: any }>} */
const kept = new WeakMap();
const sound = (/** @type {any} */ p, /** @type {number} */ bpm) => {
  if (!p || !(p.menv?.beats || window.S88.layers(p).some((/** @type {any} */ o) => o?.env?.beats))) return p;
  const was = kept.get(p);
  if (was?.bpm === bpm) return was.sound;
  const made = { ...p, menv: inMs(p.menv, bpm) };
  if (p.ops) made.ops = p.ops.map((/** @type {any} */ o) =>
    o?.env?.beats ? { ...o, env: inMs(o.env, bpm) } : o);
  kept.set(p, { bpm, sound: made });
  return made;
};
D.envPlayed = (/** @type {any} */ song) => {
  const bpm = song?.bpm || 120;
  let any = false;
  const tracks = (song?.tracks || []).map((/** @type {any} */ t) => {
    const patch = sound(t.patch, bpm), kit = t.kit?.map((/** @type {any} */ p) => sound(p, bpm));
    if (patch === t.patch && !kit?.some((/** @type {any} */ p, /** @type {number} */ i) => p !== t.kit[i])) return t;
    any = true;
    return { ...t, patch, ...(kit && { kit }) };
  });
  return any ? { ...song, tracks } : song;
};
/** @type {any} */ (window.S88).envPlayed = D.envPlayed; // (for bridge.js, which is loaded before)
})();
