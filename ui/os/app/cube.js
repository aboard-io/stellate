// STELLATE 88 core: Record a wave cube (docs/STELLATE88.md 20) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const E = window.S88Edits;
const A = window.S88App;
const DIMS = [8, 4, 8];
// ---- the song's cubes among the table sets: read-only (as the ROM's), their frames the engine's pictures
/** @type {Record<number, Float32Array[] | 'wait' | null>} */
const pics = {};
// (plain arrays: the drawing reads them by index as it does a frame)
const blank = /** @type {Float32Array[]} */ (/** @type {unknown} */ (Array.from({ length: 256 }, () => new Array(256).fill(0))));
const picsOf = (/** @type {number} */ id) => {
  const have = pics[id];
  if (Array.isArray(have)) return have;
  if (pics[id] !== 'wait' && M.audioCubePicture) {
    pics[id] = 'wait';
    Promise.resolve(M.audioCubePicture(id)).then(v => { pics[id] = Array.isArray(v) && v.length ? v.map(D.b64ToFrame) : null; }).catch(() => { pics[id] = null; });
  }
  return blank;
};
const sets0 = D.tableSets;
D.tableSets = (/** @type {CubeSong} */ song) => sets0(song).concat(((song && song.cubes) || []).map(cb => ({ name: cb.name, rom: true, cube: true, media: cb.media, dims: DIMS.slice(), frames: picsOf(cb.media) })));
// a name no set has: the source's, then CUBE, then a number
A.cubeName = (/** @type {CubeSong} */ song, /** @type {string | null | undefined} */ base) => {
  const have = new Set(D.tableSets(song).map(s => s.name)), b = (String(base || 'MY').toUpperCase().slice(0, 18) + ' CUBE').trim();
  if (!have.has(b)) return b;
  for (let i = 2; i < 100; ++i) if (!have.has(b.slice(0, 21) + ' ' + i)) return b.slice(0, 21) + ' ' + i;
  return b;
};
// the sound that plays a cube as the cards' presets do: KEY across X (29 over the point 64: the keys it was made at),
// VELOCITY up Y, the mod envelope along Z (from the start's frame to the last as it decays), its own amp envelope held
A.cubePatch = (/** @type {string} */ name) => {
  const p = /** @type {OperatorPatch} */ (M.patch({ name: name.slice(0, 24), algo: 11, filter: 0 }));
  // (Z, TIME, walked by the operator's MORPH envelope from the strike at 0 to the end, as the ROM cards' cubes are: 14.8)
  Object.assign(p.ops[0], { type: 'TABLE', table: name, pos: 64, posY: 0, posZ: 127, vel: 75, level: 100, env: { a: 2, d: 3000, s: 70, r: 300 },
    morph: { on: 1, mode: 'ENV', from: 0, stages: [], loop: 0, env: { a: 0, d: 4000, s: 0, r: 300 }, depth: -100, axis: 'Z' } });
  for (let k = 1; k < p.ops.length; ++k) p.ops[k].type = 'OFF';
  p.mod[0] = M.route({ src: 6, dst: 'TABLE X', amt: 29 }); p.mod[1] = M.route({ src: 5, dst: 'TABLE Y', amt: 100 });
  return p;
};
// one undo step: the cube into the song, and its sound on a new track (or, with every track taken, on the source's)
A.cubeOps = (/** @type {Song} */ s, /** @type {number} */ id, /** @type {string} */ name, /** @type {number | null} */ src) => {
  const ops = [O.set(['cubes'], (s.cubes || []).concat([{ name, media: id, dims: DIMS.slice() }]))], p = A.cubePatch(name);
  let where = 'no track: choose it on a TABLE operator';
  if (s.tracks.length < A.maxTracks()) { ops.push(...E.addTrack(s, { name: name.slice(0, 24), mode: 0, patch: p })); where = 'track ' + (s.tracks.length + 1); }
  else if (src != null && s.tracks[src] && (s.tracks[src].mode === 0 || s.tracks[src].mode === 1)) { ops.push(O.replaceSound(['tracks', src, 'patch'], p)); if (s.tracks[src].host) ops.push(O.set(['tracks', src, 'host'], null)); where = 'track ' + (src + 1); }
  Host.say(name + ' made, playing on ' + where);
  return ops;
};
const busy = () => !!(M.cubeJob && M.cubeJob.state === 1) || !!A.cubeBusy;
C.defs('global', [
  { id: 'cube.capture', outside: 'it takes what was heard out of the sound engine', args: {}, label: 'Record a wave cube', icon: 'cube16', when: c => (c.tr.mode === 0 || c.tr.mode === 1) && !busy() && (c.s.cubes || []).length < 16,
    whyNot: c => busy() ? 'A cube is being made' : (c.s.cubes || []).length >= 16 ? 'The song has sixteen cubes' : 'Only a POLY or MONO track has a sound to hold',
    on: () => busy(), tip: 'The track\'s sound held at 8 keys and 4 velocities, as a cube', gen: () => ({}),
    run: async c => {
      const name = A.cubeName(c.s, c.tr.name), t = c.t; A.cubeBusy = true; Host.say('Making ' + name + ': 32 notes');
      try { const id = await M.audioCube(t, name); if (!(id > 0)) { Host.say('No cube: no room for it'); return []; } return A.cubeOps(M.song, id, name, t); }
      finally { A.cubeBusy = false; }
    } },
]);
C.defs('audio', [
  { id: 'audio.cube', args: {}, label: 'Wave cube', icon: 'cube16', when: c => c.tr.mode === 4 && !!((c.tr.clips || [])[U.audio && U.audio.clip | 0]) && !busy() && (c.s.cubes || []).length < 16,
    whyNot: c => busy() ? 'A cube is being made' : (c.s.cubes || []).length >= 16 ? 'The song has sixteen cubes' : 'Choose a clip first',
    tip: 'The selection (or the clip) as a cube: one note, its moments and softer ones', gen: () => ({}),
    run: async c => {
      const a = U.audio, cl = (c.tr.clips || [])[a.clip | 0], take = cl && (M.takes || []).find(x => x.id === cl.media); if (!cl || !take) return [];
      const from = a.sel ? a.sel[0] : (cl.from || 0), to = a.sel ? a.sel[1] : (cl.len > 0 ? (cl.from || 0) + cl.len : take.frames), name = A.cubeName(c.s, take.name);
      A.cubeBusy = true;
      try { const id = await M.audioCubeTake(cl.media, from, to, name); if (!(id > 0)) { Host.say('No cube: it has no pitch, or there is no room'); return []; } return A.cubeOps(M.song, id, name, null); }
      finally { A.cubeBusy = false; }
    } },
]);
})();
