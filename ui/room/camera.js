// CAMERAS IN THE ROOM (docs/ROOM-PLAN.md, 2): what is worked out, with no picture. Film has 25 pictures a second, counted from the song's first
// beat. snapshot(on, frame) says where all stands in one of them: the Table with every dial where the song's lanes and LFOs have taken it, how far
// each wheel has turned, and where each camera is and looks. It is a function of the song and the number of the picture alone, with no clock and
// no chance, so played, jumped to and exported it is the same. What draws it is render() in ui/tape-room.js; ui/room/camera-film.js asks for both.
// Defines window.S88RoomCamera.
(function (root) {
'use strict';
const TAU = Math.PI * 2, RAD = Math.PI / 180, FPS = 25, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), fract = v => v - Math.floor(v), mix = (a, b, f) => a + (b - a) * f, soft = f => f * f * (3 - 2 * f);
const T = () => root.S88Tabletop, sub = (a, b) => a.map((v, i) => v - b[i]), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
/** chance that is always the same: 0..1 for a number and another */
const dice = (a, b = 0) => { let x = (Math.imul(a | 0, 7919) + Math.imul(b | 0, 104729) + 12345) >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
/** the picture of the film that is shown at a beat, and the beat a picture is of */
const frameAt = (beat, bpm) => Math.max(0, Math.floor(beat * 60 / bpm * FPS + 1e-6)), beatOf = (frame, bpm) => frame / FPS * bpm / 60;

/** an LFO of the song at a beat, -1..1 (0..1 if it only goes up), as if it had run since the song began */
function lfo(L, beat, bpm) {
  const M = root.S88, beats = M._internal.LFO_DIV_BEATS[L.div || 0], hz = 0.02 * 2 ** (clamp(L.rate ?? 64, Math.min(0, L.rate ?? 64), 127) / 127 * 12), at = (L.div ? beat / beats : beat * 60 / bpm * hz) + (L.phase || 0) / 360, p = fract(at), n = Math.floor(at), held = k => dice(k, 77) * 2 - 1, s = L.shape | 0;
  const y = s === 6 ? held(n) : s === 7 ? mix(held(n - 1), held(n), soft(p)) : s === 12 ? mix(held(n - 1), held(n), L.glide > 0 ? clamp(p / (L.glide / 100), 0, 1) : 1) : M.lfoShapeAt(s, p || 0.0001, L) || 0;
  return (L.uni ? (y + 1) / 2 : y) * (L.depth ?? 100) / 100;
}
/** a lane as the engine reads it (Tabletop.cpp, laneAt) */
function lane(l, pos, before) {
  let i = 0; while (i < l.length && l[i] <= pos) i += 2; if (!i) return before; const a = l[i - 2], v = l[i - 1]; if (i >= l.length || l[i] - a > 1) return v; return v + (l[i + 1] - v) * (pos - a) / Math.max(1e-9, l[i] - a);
}

/** the Table of a song, to be asked where all is at a place in it (in sixteenths; null: nothing plays) */
function at(song) {
  const X = T(), k = song?.tracks?.findIndex(q => q.host?.id === 'tabletop') ?? -1; if (k < 0) return null;
  return from(X.state(song.tracks[k].host.state, X.loop?.(song)), { bpm: Number(song.bpm) || 120, lfos: song.tracks[k].patch?.lfo || [], sways: song.optics?.sways || [], routes: song.tracks[k].patch?.mod || [] });
}
function from(s, { bpm = 120, lfos = [], sways = [], routes = [] } = {}) {
  const X = T(), kind = t => X.kind(t.kind), trains = X.trains(s), thing = slot => X.at(s, slot), hands = s.things.filter(t => kind(t).main).slice(0, 8);
  const ways = t => sways.filter(q => q[0] === t.slot).concat(routes.flatMap(r => { const m = /^INSERT 1 P(\d)$/.exec(r.dst || ''), l = /^LFO ?(\d)$/.exec(String(root.S88?.MOD_SRCS?.[r.src] ?? r.src ?? '')); return m && l && hands[m[1] - 1] === t ? [[t.slot, kind(t).main, +l[1], r.amt]] : []; }));
  const moves = new Map(s.things.map(t => [t.slot, { lanes: (s.gestures || []).filter(g => g[0] === t.slot), ways: ways(t) }]));
  /** a dial, 0..100, with all that moves it */
  const raw = (t, id, pos) => {
    let v = X.value(t, id); const m = pos == null ? null : moves.get(t.slot); if (!m) return v;
    for (const g of m.lanes) if (g[1] === id) v = lane(g[2], pos, v);
    for (const [, key, n, amount] of m.ways) if (key === id && lfos[n - 1]) v = clamp(v + lfo(lfos[n - 1], pos / 4, bpm) * amount, 0, 100);
    return v;
  };
  const value = (t, id, pos) => X.meant(X.dial(kind(t), id), raw(t, id, pos));
  /** the dials of a thing that the song moves */
  const moved = t => { const m = moves.get(t.slot); return [...new Set([...m.lanes.map(g => g[1]), ...m.ways.map(w => w[1])])]; };
  /** where the first wheel of a train is, in steps of its rim, and how many a second (Mainspring.h) */
  const drive = (t, pos) => {
    if (t?.kind !== 'mainspring' || pos == null) return [0, 0]; const clock = value(t, 'CLOCK', pos), hand = value(t, 'HAND', pos), late = value(t, 'BEAT', pos) / 100, speed = clock === 1 ? value(t, 'SPEED', pos) : clock === 0 ? bpm : 0, p = pos * speed / bpm;
    const n = Math.floor(p * 0.5), u = p * 0.5 - n; return [2 * (n + (u < late ? u / late * 0.5 : 0.5 + (u - late) / (1 - late) * 0.5)) + hand, speed / 15];
  };
  /** how often a wheel of a train has gone round */
  const turned = (slot, pos) => { const q = trains[slot], t = thing(slot); return q && t ? drive(thing(q.root), pos)[0] * q.sign * q.ratio / X.steps(t) : 0; };
  /** a place on a thing, [along, how high, across], as [x, y, how high] in the room */
  const spot = (t, p) => { const a = t.turn * RAD, c = Math.cos(a), z = Math.sin(a); return [t.x + p[0] * c - p[2] * z, t.y + p[0] * z + p[2] * c, p[1]]; };
  const middle = t => (['screen','cloth'].includes(t.kind) ? [t.x,t.y,Math.max(value(t,'RISE',null),value(t,'SIZE',null)*9/32+5)] : t.kind === 'camera' ? [t.x, t.y, value(t, 'HIGH', null)] : [t.x, t.y, kind(t).size[2] * 0.55]);
  const aimed = (t, pos) => { const n = Math.round(value(t, 'AIM', pos)) - 1; return n >= 0 && n !== t.slot ? thing(n) : null; };
  /** its lens at the eyepiece of a kaleidoscope (where that is: ui/table/things/kaleidoscope/look.js) */
  const NEARLY = 17, PITCH = 0.306, eyepiece = o => ({ eye: spot(o, [0, 27 + Math.sin(PITCH) * NEARLY, 14 + Math.cos(PITCH) * NEARLY]), to: spot(o, [0, 27 - Math.sin(PITCH) * 25, 14 - Math.cos(PITCH) * 25]) });
  /** where a camera is and what it looks at, at once */
  const now = (t, pos) => {
    const o = aimed(t, pos); if (o?.kind === 'kaleidoscope' && value(t, 'THROUGH', pos) === 1) return { ...eyepiece(o), on: o, set: true };
    const high = value(t, 'HIGH', pos), face = t.turn * RAD, boom = value(t, 'BOOM', pos), a = face + value(t, 'ROUND', pos) * RAD + turned(t.slot, pos) * TAU / value(t, 'GEARED', pos), eye = [t.x + Math.cos(a) * boom, t.y + Math.sin(a) * boom, high];
    return { eye, to: o ? middle(o) : [t.x + Math.cos(face) * 60, t.y + Math.sin(face) * 60, high * 0.7], on: o, set: false };
  };
  const still = t => { const m = moves.get(t.slot); return !m.lanes.length && !m.ways.length && !(trains[t.slot] && trains[t.slot].root !== t.slot); };
  /** where it is and looks. What it looks at it follows as lazily as LAZY says: where its aim has been over the last while, less and less of it.
   *  That is asked of the song and not remembered, so a jump finds it the same */
  const pose = (t, pos) => {
    const q = now(t, pos), lazy = pos != null && !q.set ? value(t, 'LAZY', pos) : 0; let to = q.to;
    if (lazy > 0.05 && !still(t)) { const N = 24; let sum = 0; to = [0, 0, 0]; for (let i = 0; i < N; ++i) { const f = (i + 0.5) / N, w = Math.exp(-3 * f) * (1 - f), p = now(t, Math.max(0, pos - f * lazy * 3)).to; sum += w; to = to.map((v, j) => v + p[j] * w); } to = to.map(v => v / sum); }
    const far = Math.max(1, Math.hypot(...sub(to, q.eye))), d = unit(sub(to, q.eye)), k = q.set ? 0 : RAD, yaw = Math.atan2(d[1], d[0]) + value(t, 'PAN', pos) * k, up = clamp(Math.asin(clamp(d[2], -1, 1)) + value(t, 'TILT', pos) * k, -1.5, 1.5);
    return { eye: q.eye, to: [q.eye[0] + Math.cos(yaw) * Math.cos(up) * far, q.eye[1] + Math.sin(yaw) * Math.cos(up) * far, q.eye[2] + Math.sin(up) * far], far, on: q.on, lens: 2 * Math.atan(12 / value(t, 'LENS', pos)) }; // (a film 24 mm high)
  };
  const cameras = () => s.things.filter(t => t.kind === 'camera'), restless = s.things.some(t => moved(t).length), size = Math.max(0, ...s.things.map(t => t.slot + 1)), calm = { ...s, chosen: -1 };
  /** picture number `frame` of the film: { frame, secs, pos, table, told, cameras: { slot: { eye, to, far, lens, focus, open, light } } }. told is as
   *  the engine tells it, as much of it as the song alone can say: how its wheels stand. (A marble that rolls, a hammer on its way down: at rest) */
  const snapshot = frame => {
    const pos = beatOf(frame, bpm) * 4, table = !restless ? calm : { ...calm, things: s.things.map(t => { const l = moved(t); return l.length ? { ...t, set: { ...t.set, ...Object.fromEntries(l.map(id => [id, raw(t, id, pos)])) } } : t; }) };
    const told = { exact: true, pos, loose: [], things: Array.from({ length: size }, (_, i) => { const t = thing(i), d = t && kind(t).gear ? drive(t, pos) : [0, 0]; return [0, 0, 0, d[0], d[1] || 0.01]; }) }; // (never quite still: a long step then sets every wheel where it is, and does not lead it there)
    return { frame, secs: frame / FPS, pos, table, told, on: self, cameras: Object.fromEntries(cameras().map(t => [t.slot, { ...pose(t, pos), focus: value(t, 'FOCUS', pos), open: value(t, 'OPEN', pos) / 100, light: 2 ** value(t, 'LIGHT', pos) }])) };
  };
  const self = { state: s, bpm, value, raw, moved, turned, pose, middle, aimed, cameras, thing, spot, snapshot };
  return self;
}

let key = [], its = null;
const Camera = root.S88RoomCamera = { FPS, frameAt, beatOf, lfo, lane, at, from, dice,
  /** what is being filmed, while it is: { on, pos, by: the camera whose picture it is } */ taking: null,
  /** the page's own song, as it stands now */
  live() { const song = root.S88?.song, n = root.S88?.status?.tabletop; if (!song) return null; const is = [song.tracks, song.optics, song.bpm]; if (is.some((v, i) => v !== key[i])) { key = is; its = at(song); } return its && { on: its, pos: n && root.S88App?.playing?.() ? n.pos : null }; },
  /** a camera as its look draws it: { eye, to } in its own [along, how high, across], high, boom. Null: it is the one that films, and is not in its own picture @param {any} t */
  stands(t) {
    const q = Camera.taking || Camera.live(), o = q && q.on.thing(t.slot); if (q?.by != null && q.by === t.slot) return null; if (o?.kind !== 'camera') return { eye: [0, t.v('HIGH'), 0], to: [60, t.v('HIGH') * 0.7, 0], high: t.v('HIGH'), boom: 0 };
    const p = q.on.pose(o, q.pos), a = o.turn * RAD, c = Math.cos(a), z = Math.sin(a), own = ([x, y, h]) => { const u = x - o.x, w = y - o.y; return [u * c + w * z, h, w * c - u * z]; }, eye = own(p.eye); return { eye, to: own(p.to), high: eye[1], boom: Math.hypot(eye[0], eye[2]) };
  } };
})(typeof window !== 'undefined' ? window : globalThis);
