// STELLATE 88 page: PLACE (docs/STELLATE88.md 67, 68; docs/HIG.md 13). Where each track sits around the listener, as a
// cube: the stage. X is AZIMUTH (round the head, wrapped: past BEHIND on one side is BEHIND on the other), Y DISTANCE (in
// log metres, as the ear hears it), Z HEIGHT; the point is the selected track, in its colour, the other placed tracks
// named places. Its motion is a path: the pattern's three place lanes, one round a pattern, made by a gesture (REC, or
// Cmd and a drag; RETRACE) or WANDER (once round the head), taken away by STILL. Beside it what is not a place: PLACE
// (OFF, PHONES or SPEAKERS), DOPPLER, AIR; the three numbers under MORE. A drag on a track that is OFF puts it on
// PHONES (docs/HIG.md 11). No tab: MIX's header opens it. The commands are the core's (os/app/vintage.js, os/app/mix.js).
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C, A = window.S88App;
const U = V.U;
V.add({ key: 'place', name: 'PLACE', icon: 'bullseye', parent: 'mix', tip: 'Where each track sits around you: ears or speakers', draw });
const KEYS = ['az', 'dist', 'el'];
/** what is heard at a place: a wave quieter and duller the further off (the field the cube draws; the strip says where,
 * in degrees and metres) @param {number} x @param {number} y @param {number} z */
const heard = (x, y, z) => { const g = 1 - 0.85 * y / 127, hi = 1 - y / 127; return { wave: (/** @type {number} */ q) => g * (Math.sin(2 * Math.PI * 2 * q) + 0.6 * hi * Math.sin(2 * Math.PI * 9 * q)) / 1.6 }; };

/** a place's three axes of a track's PLACE @param {PlaceSettings} q */
const at = q => { const P = A.placeAxes; return [P.x(q.az), P.y(q.dist), P.z(q.el)]; };
// the stage, described (LO-RES PLACE draws the same, LO.cube): the selected track the point (a drag of a track that is
// OFF puts it on PHONES, in the same step), the other placed tracks named places, its motion the path, and while the
// song plays where its lanes have it now (live)
/** @returns {CubeDesc} */
V.placeCube = () => {
  const s = M.song, t = U.track, tr = V.tr(), P = A.placeAxes, mv = A.placePath(s, t), col = G.TRACK[t % 8], ps = mv ? A.playStep(t) : null;
  const put = (/** @type {number} */ a) => (/** @type {number} */ v, /** @type {string | undefined} */ mg) => {
    const o = mg ? { merge: mg } : {}, key = KEYS[a], val = a === 0 ? P.az(v) : a === 1 ? P.m(v) : P.el(v);
    if (A.placeOf(V.tr()).render === 'OFF') C.exec('place.render', { value: 'PHONES' }, o); // (a track moved is heard where it is moved to)
    C.exec('place.value', { key, value: val }, o); };
  // (a track not yet placed: heard where it is put and put there, one undo step either way)
  const pb = (/** @type {number} */ a) => ({ get: () => at(A.placeOf(V.tr()))[a], set: (/** @type {number} */ v) => put(a)(v, 'place.set:' + K.now()), min: 0, max: 127, cmd: 'place.value', args: { key: KEYS[a] }, put: put(a) });
  const marks = s.tracks.map((q, i) => ({ q: A.placeOf(q), i })).filter(o => o.i !== t && o.q.render !== 'OFF').map(o => ({ name: s.tracks[o.i].name, at: at(o.q) }));
  return { dims: [8, 5, 3], wrap: [true, false, false], axes: ['AZIMUTH', 'DISTANCE', 'HEIGHT'], col, title: tr.name, read: (x, y, z) => heard(x, y, z), point: [pb(0), pb(1), pb(2)], marks,
    fmt: [v => { const az = P.az(v); return Math.abs(az) >= 175 ? 'BEHIND' : az ? (az < 0 ? 'L' : 'R') + Math.abs(az) : 'AHEAD'; }, v => P.m(v) + ' M', v => P.el(v) + '°'],
    live: ps != null ? A.placeAt(s, t, ps) : null, // (the song playing: where the lanes have it now)
    paths: mv ? [{ places: mv.places, loop: 0 }] : [], wander: { cmd: 'place.orbit' }, record: { cmd: 'place.path' }, audition: { cmd: 'sound.audition' } };
};

// HI-RES's stage holds every placed track as a point of its own (the kit's several points): a press chooses the track,
// a drag moves it, one undo step; the same points as MIX's STAGE, seen round the head (MIX sees the half in front)
/** @returns {Partial<CubeDesc>} */
function stagePoints() {
  const s = M.song, t0 = U.track, P = A.placeAxes;
  const pb = (/** @type {number} */ t, /** @type {number} */ a) => { const put = (/** @type {number} */ v, /** @type {string | undefined} */ mg) => { if (U.track !== t) V.selectTrack(t); const o = mg ? { merge: mg } : {};
      if (A.placeOf(V.tr()).render === 'OFF') C.exec('place.render', { value: 'PHONES' }, o);
      C.exec('place.value', { key: KEYS[a], value: a === 0 ? P.az(v) : a === 1 ? P.m(v) : P.el(v) }, o); };
    return { get: () => at(A.placeOf(M.song.tracks[t]))[a], set: (/** @type {number} */ v) => put(v, 'place.set:' + K.now()), put, min: 0, max: 127, cmd: 'place.value', args: { key: KEYS[a] } }; };
  const ts = s.tracks.map((_, t) => t).filter(t => t === t0 || A.placeOf(s.tracks[t]).render !== 'OFF');
  return { marks: [], chosen: ts.indexOf(t0), choose: j => { const t = ts[j]; if (t != null && t !== U.track) V.selectTrack(t); },
    points: ts.map(t => ({ id: 't' + t, name: s.tracks[t].name, col: /** @type {Colour} */ (G.TRACK[t % 8]), point: [0, 1, 2].map(a => pb(t, a)), live: t === t0 ? V.placeCube().live : null })) };
}
/** @param {{ x: number, y: number, w: number, h: number }} r */
function draw(r) {
  const s = M.song, t = U.track, tr = V.tr(), p = A.placeOf(tr), mv = A.placePath(s, t), col = G.TRACK[t % 8];
  const b = V.header(r, 'PLACE', 'bullseye', { col: G.tc(t, 'd'), back: 'mix', actions: [mv && { id: 'pl.still', cmd: 'place.still' }, { id: 'pl.reset', cmd: 'place.reset' }] });
  K.elide('pl.track', b.hx, r.y + 13, b.hw, tr.name + (p.render === 'OFF' ? ' · WHERE ITS PAN PUTS IT' : ' · ' + p.render), 'white', 'ui');
  const sw = 232, gap = 8, cw = b.w - sw - gap - 12, ch = b.h - 12, x0 = b.x + 6;
  // ---- the stage: the selected track the point, the others named places, its motion the path
  K.owner(col);
  K.cube('pl.cube', x0, b.y + 6, cw, ch, Object.assign(V.placeCube(), { view: 'wire', views: ['wire', 'slices', 'torus', 'ribbon'] }, stagePoints()));
  // ---- what is not a place: how it is heard, and the three numbers under MORE
  const px = x0 + cw + gap, pw = b.x + b.w - px - 6, open = K.isMore('place');
  const rows = /** @type {FormCell[]} */ ([{ cmd: 'place.render' }, [{ cmd: 'place.doppler' }, { cmd: 'place.air' }]].concat(open ? KEYS.map(key => Object.assign({ cmd: 'place.value', args: { key }, label: A.PLACE_FIELDS[key][0] }, key === 'dist' ? { step: 0.5, fmt: (/** @type {number} */ v) => v + ' M' } : {})) : []));
  const pr = K.panel(px, b.y + 6, pw, K.formHeight(rows) + 36, 'HOW IT IS HEARD', { icon: 'bullseye', own: col, right: 64 });
  K.more('place', px + pw - 60, b.y + 8, 54, { tip: 'AZIMUTH, DISTANCE and HEIGHT as numbers' });
  K.form('pl.form', pr, rows);
  K.owner(null);
}
})();
