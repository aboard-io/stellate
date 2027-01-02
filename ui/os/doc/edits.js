// STELLATE 88 song kernel: the composed edits (song version 3). Each takes the song (never changes it) and returns
// Op[], so undo and the tests see only the three primitive ops. Tracks, patterns, scenes and sections keep what points
// at them right: removing a pattern moves the scenes that name a later one; removing a scene removes its sections.
// Defines window.S88Edits.
(function (root) {
'use strict';
const O = root.S88Ops || require('./ops.js');
const TYPES = root.S88SubTypes || require('./sub-types.js'), LIFE = root.S88SubLife || require('./sub-life.js');
const NM = () => root.S88Names || require('./names.js'); // (what a new scene is called)
const E = /** @type {S88EditsApi} */ ({});
const M = () => root.S88;
const clone = O.clone;
/** @param {number} t @param {...(string | number)} rest @returns {Path} */
const T = (t, ...rest) => ['tracks', t, ...rest];
/** @param {Song} s */
const newId = s => { const used = new Set(s.scenes.map(x => x.id)); let n = s.scenes.length + 1; while (used.has('s' + n)) n++; return 's' + n; };
E.newSceneId = newId;
// a song holds at most 64 scenes (schema.js): a command that makes one is not offered when it is full
E.MAX_SCENES = 64;
E.sceneRoom = s => s.scenes.length < E.MAX_SCENES;
E.SCENES_FULL = 'The song has 64 different parts, the most it holds. Remove one first';

// ======================================================================= tracks (the scenes follow their tracks)
/** @param {Song} s @param {(t: number) => number} map @param {number} [fill] */
const remapScenes = (s, map, fill = -1) => {
  /** @type {Op[]} */ const ops = [];
  s.scenes.forEach((sc, k) => {
    // (and the pads each drops on a drum track: a scene's padMute, 0 where a track has none)
    /** @type {['pats' | 'padMute', number][]} */ ([['pats', fill], ['padMute', 0]]).forEach(([key, f]) => {
      const was = sc[key]; if (!was) return;
      /** @type {number[]} */ const out = []; was.forEach((v, t) => { const n = map(t); if (n >= 0) out[n] = v; });
      for (let i = 0; i < out.length; ++i) if (out[i] === undefined) out[i] = f;
      if (!O.equal(out, was)) ops.push(O.set(['scenes', k, key], out));
    });
  });
  // the sections' sound changes and per-section vowels follow their tracks (section 22)
  (s.sections || []).forEach((x, k) => {
    if (Array.isArray(x.pc)) {
      /** @type {number[]} */ const out = []; x.pc.forEach((v, t) => { const n = map(t); if (n >= 0) out[n] = v; });
      for (let i = 0; i < out.length; ++i) if (out[i] === undefined) out[i] = -1;
      while (out.length && out[out.length - 1] < 0) out.pop();
      if (!O.equal(out, x.pc)) ops.push(out.length ? O.set(['sections', k, 'pc'], out) : O.set(['sections', k, 'pc'], undefined));
    }
    if (Array.isArray(x.vowel)) {
      /** @type {string[]} */ const out = []; x.vowel.forEach((v, t) => { const n = map(t); if (n >= 0) out[n] = v; });
      for (let i = 0; i < out.length; ++i) if (out[i] === undefined) out[i] = '';
      while (out.length && !out[out.length - 1]) out.pop();
      if (!O.equal(out, x.vowel)) ops.push(out.length ? O.set(['sections', k, 'vowel'], out) : O.set(['sections', k, 'vowel'], undefined));
    }
  });
  // the KEY ZONES follow their tracks (section 59); a zone of a track removed goes with it
  if (Array.isArray(s.zones) && s.zones.length) {
    const z = s.zones.map(x => Object.assign({}, x, { t: map(x.t) })).filter(x => x.t >= 0);
    if (!O.equal(z, s.zones)) ops.push(z.length ? O.set(['zones'], z) : O.set(['zones'], undefined));
  }
  return ops;
};
// A zero or missing entry follows the kit when its length changes.
E.padLength = (p,pad) => p.padSteps?.[pad] || p.len;
E.setPadLength = (s,t,p,pad,value) => {
  const old=s.tracks[t].patterns[p].padSteps;
  return [O.set(T(t,'patterns',p,'padSteps'),Array.from({length:M().padsOf(s.tracks[t])},(_,k)=>k===pad?value:old?.[k]||0))];
};
E.gridLength = (p,drums) => drums && p.padSteps ? Math.max(p.len,...p.padSteps) : p.len;
// the pads a drum track silences live: its padMute, and every pad a solo leaves out (bit n: pad n)
E.livePads = tr => !tr || tr.mode !== 3 ? 0 : ((tr.padMute || 0) | (tr.padSolo ? ~tr.padSolo : 0)) & ((1 << M().padsOf(tr)) - 1);
// the pads a scene drops on track t
E.scenePads = (sc, t) => sc && sc.padMute ? (sc.padMute[t] | 0) & 0xFFFF : 0;
E.addTrack = (s, o = {}) => {
  if (s.tracks.length >= (M().MAX_TRACKS || 16)) return [];
  const i = s.tracks.length, tr = M().newTrack(i, Object.assign({ patch: M().patch({}) }, o));
  tr.midiCh = Math.min(16, i + 1); tr.color = M().COLORS[i % 8];
  delete /** @type {{ mangles?: unknown }} */ (tr).mangles; tr.inserts ??= [];
  tr.patterns = tr.patterns.map(E.fillPattern);
  if (tr.mode === 3 && !tr.kit) tr.kit = Array.from({ length: 8 }, (_, k) => M().patch({ name: 'PAD ' + (k + 1), note: 36 + k }));
  // it plays its first pattern in every scene
  return [O.insert(['tracks'], i, tr)].concat(s.scenes.map((sc, k) => O.set(['scenes', k, 'pats'], sc.pats.concat(Array(Math.max(0, i - sc.pats.length)).fill(-1), [0]))));
};
// the KEYs of COMPRESSORs and NOISE GATEs name a track by its place (section 35): they follow it (a key on a track
// removed listens to itself again): a hook the desk's logic fills (E.keyRemap, ui/os/app/desk.js; none in node tools)
/** @type {null | ((s: Song, map: (t: number) => number) => Op[])} */
E.keyRemap = null; // (the kernel calls up to no page: a page puts its logic in here)
/** @param {Song} s @param {(t: number) => number} map @returns {Op[]} */
const remapKeys = (s, map) => {
  const ops = E.keyRemap ? E.keyRemap(s, map) : window.S88App?.remapKeys ? window.S88App.remapKeys(s, map) : [];
  const song = /** @type {any} */ (s);
  const lanes = /** @type {any[]} */ (song.automation || []);
  const next = lanes.flatMap(l => {
    const q = l.target;
    if (['master', 'bus', 'send'].includes(q.module) || q.track == null) return [l];
    if (map(q.track) === q.track) return [l];
    const track = map(q.track);
    return track < 0 ? [] : [{ ...l, target: { ...q, track } }];
  });
  if (next.length !== lanes.length || next.some((l, i) => l !== lanes[i])) {
    ops.push(O.set(['automation'], next));
  }
  // Picture cords follow the track, including through a move or duplication.
  /** @param {any[]} patch */
  const through = patch => patch.some((/** @type {any} */ r) => map(r.track) !== r.track) && patch.flatMap((/** @type {any} */ r) => map(r.track) < 0 ? [] : [{ ...r, track: map(r.track) }]);
  /** @param {any} shot @param {(string|number)[]} path */
  const route = (shot, path, of = 'objects') => {
    if (!Array.isArray(shot?.objects)) return;
    shot.objects.forEach((/** @type {any} */ o, /** @type {number} */ i) => {
      const next = Array.isArray(o.patch) && through(o.patch);
      if (next) ops.push(O.set([...path, of, i, 'patch'], next));
    });
  };
  s.sections.forEach((_, i) => {
    const at = ['sections', i, 'picture'], p = song.sections[i].picture, mine = p?.mine;
    route(p, at);
    if (!mine) return;
    route({ objects: mine.more }, [...at, 'mine'], 'more');
    for (const [id, x] of Object.entries(mine.things || {})) if (x?.patch) { const next = through(x.patch); if (next) ops.push(O.set([...at, 'mine', 'things', id, 'patch'], next)); }
  });
  if (Array.isArray(song.film?.scenes)) song.film.scenes.forEach((/** @type {any} */ sc, /** @type {number} */ i) => route(sc, ['film','scenes',i]));
  return ops;
};
/** Limit the factor once, so even the fastest and slowest points keep their proportions. */
E.tempoFactors = s => {
  const speeds = [s.bpm, ...(s.tempo || []).map(p => p.bpm)];
  return [M().BPM_MIN / Math.min(...speeds), M().BPM_MAX / Math.max(...speeds)];
};
/** Scale from the start of a drag or a run of taps, against what the last move left in the song.
 * A return to the starting value restores even digits beyond the usual precision. */
E.tempoTo = (s, bpm, cell = 0, current = s) => {
  const to = M().bpmIn(bpm);
  if (!s.tempo?.length) return to === current.bpm ? [] : [O.set(['bpm'], to)];
  const [lo, hi] = E.tempoFactors(s), by = Math.max(lo, Math.min(hi, to / M().tempoAt(s, cell)));
  const scale = (/** @type {number} */ v) => by === 1 ? v : Math.round(v * by * 1000) / 1000;
  const base = scale(s.bpm), points = by === 1 ? s.tempo : s.tempo.map(p => ({ ...p, bpm: scale(p.bpm) }));
  return base === current.bpm && O.equal(points, current.tempo) ? [] : [O.set(['bpm'], base), O.set(['tempo'], points)];
};
// ======================================================================= PLAYS INTO: several tracks on one track's instrument
// (src/stellate88/Hands.cpp says what is shared.) One step only: the track named plays its own instrument, so there
// are no loops and no chains; notes go to notes and drums to drums.
/** the track whose instrument track t plays, -1 its own: as the engine reads it (Model.cpp, linkTracks)
 * @param {Song} s @param {number} t */
E.playsInto = (s, t) => { const to = s.tracks[t]?.playsInto ?? -1; return to >= 0 && inLimits(s, to) && !E.whyNotInto(s, t, to, true) ? to : -1; };
// (a track past the most that the song may have is silent, and nothing can play on it: trackOpen in SongLimits.h)
const inLimits = (/** @type {Song} */ s, /** @type {number} */ t) => !((s.limits?.tracks || 0) > 0) || t < /** @type {any} */ (s.limits).tracks;
/** the tracks that play into track t @param {Song} s @param {number} t @returns {number[]} */
E.handsOf = (s, t) => s.tracks.map((_, k) => k).filter(k => k !== t && E.playsInto(s, k) === t);
/** why track t cannot play into track to, '' when it can (set: it is written so already, so only what never can be is asked)
 * @param {Song} s @param {number} t @param {number} to @param {boolean} [set] */
E.whyNotInto = (s, t, to, set) => {
  const a = s.tracks[t], b = s.tracks[to];
  if (!a || !b) return 'There is no such track';
  if (t === to) return a.name + ' cannot play into itself';
  if (a.mode === 4 || b.mode === 4) return 'An AUDIO track has no instrument to share';
  if ((a.mode === 3) !== (b.mode === 3)) return 'Notes play into notes, and drums into drums';
  if ((b.playsInto ?? -1) >= 0) return b.name + ' plays into another track itself';
  if (set) return '';
  if (!inLimits(s, to)) return b.name + ' is past the number of tracks this song may have';
  // (its take was made without these notes. What played on it before is in the take)
  if (b.freeze && a.playsInto !== to) return b.name + ' is frozen. Unfreeze it first';
  const k = s.tracks.findIndex((x, i) => i !== t && x.playsInto === t); if (k >= 0) return s.tracks[k].name + ' plays into ' + a.name;
  return '';
};
/** track t plays track to's instrument, or its own (-1) @param {Song} s @param {number} t @param {number} to @returns {Op[]} */
E.playInto = (s, t, to) => to < 0 ? ((s.tracks[t]?.playsInto ?? -1) < 0 ? [] : [O.set(T(t, 'playsInto'), undefined)])
  : E.whyNotInto(s, t, to) || s.tracks[t].playsInto === to ? [] : [O.set(T(t, 'playsInto'), to)];
// What names a track by its place: the one it plays into, the one whose words it sings, the one whose echo or hum it is.
// They follow the track they name; one whose track is removed plays, or sings, for itself again
/** @type {('playsInto' | 'wordsFrom')[]} */
const NAMES = ['playsInto', 'wordsFrom'];
/** @param {Song} s @param {(t: number) => number} map @returns {Op[]} */
const remapInto = (s, map) => s.tracks.flatMap((x, t) => NAMES.flatMap(key => {
  const to = x[key] ?? -1; if (to < 0 || map(t) < 0) return [];
  const n = map(to); return n === to ? [] : [O.set(T(t, key), n < 0 ? undefined : n)];
}));
/** The settings that follow a MIDI controller name a place: those in the list at PREFIX go with what stands there, and with what is gone
 * @param {Path} path @param {any} knobs @param {string} prefix @param {(n: number) => number} map its new place in the list, or -1 @returns {Op[]} */
E.followKnobs = (path, knobs, prefix, map) => {
  const next = /** @type {Record<string, string>} */ ({}); let ch = false;
  for (const [cc, at] of Object.entries(knobs || {})) {
    const m = String(at).startsWith(prefix + '.') && /^(\d+)(.*)$/.exec(String(at).slice(prefix.length + 1)), n = m ? map(+m[1]) : 0;
    if (!m || n === +m[1]) next[cc] = /** @type {string} */ (at); else { ch = true; if (n >= 0) next[cc] = `${prefix}.${n}${m[2]}`; }
  }
  return ch ? [O.set(path, next)] : [];
};
// what else names a track by its place, in the song and in its tracks' sounds: each follows it. Of a track removed it is what it is
// when nobody has chosen one (its own words, the whole mix, the master); a list of tracks, or a voice's ear for another, is without it
/** @param {any} s @param {(t: number) => number} map @param {any} [room] @returns {Op[]} */
const remapNames = (s, map, room = s) => { // (room: the song with what the machines in the Room have already followed)
  /** @type {Op[]} */ const ops = [];
  const one = (/** @type {Path} */ path) => { const t = O.get(s, path); if (!(t >= 0)) return; const n = map(t); if (n !== t) ops.push(O.set(path, n)); };
  const list = (/** @type {Path} */ path, /** @type {(x: any) => any} */ f) => { const l = O.get(path[2] === 'host' ? room : s, path); if (!Array.isArray(l)) return; const n = l.map(f).filter(x => x !== null); if (!O.equal(n, l)) ops.push(O.set(path, n)); };
  const heard = (/** @type {Path} */ path) => list(path.concat('trackIn'), x => (map(x[0]) < 0 ? null : [map(x[0]), ...x.slice(1)]));
  const sound = (/** @type {any} */ x, /** @type {Path} */ path) => { if (x?.patch) heard(path.concat('patch')); (x?.kit || []).forEach((/** @type {any} */ p, /** @type {number} */ k) => p && heard(path.concat('kit', k))); };
  const follow = (/** @type {any} */ v) => {
    for (const key of ['in','key','channel']) {
      const m = /^track:(\d+)$/.exec(v?.[key]);
      if (m) {
        const n = map(+m[1]);
        v = { ...v, [key]:n < 0 ? '' : 'track:'+n };
      }
    }
    if (!v?.moves) return v;
    const moves = { ...v.moves };
    for (const k in moves) {
      const n = moves[k]?.track;
      if (!(n >= 0)) continue;
      if (map(n) < 0) delete moves[k];
      else moves[k] = { ...moves[k], track: map(n) };
    }
    return { ...v, moves };
  };
  if (s.videoLab) {
    const lab = root.S88VideoLab || require('./video-lab.js');
    const next = lab.remap(s.videoLab, map);
    if (!O.equal(next, s.videoLab)) ops.push(O.set(['videoLab'], next));
  }
  const raster=s.optics?.raster;
  if (raster) {
    const next=follow(raster);
    if (!O.equal(raster,next)) ops.push(O.set(['optics','raster'],next));
  }
  s.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => {
    if (map(t) < 0) return;
    if (tr.host?.id === 'tabletop' && tr.host.state.cables) {
      const lost = new Set(), gone = new Set();
      for (const thing of tr.host.state.things)
        if (thing.seq?.track >= 0 && map(thing.seq.track) < 0) lost.add(thing.slot);
      s.tracks.forEach((/** @type {any} */ x, /** @type {number} */ i) => {
        if (map(i) < 0) gone.add(x.host?.id === 'stand' ? x.host.state.slot : x.stands);
      });
      for (const [i,x] of s.tracks.entries()) {
        if (map(i) >= 0) gone.delete(x.host?.id === 'stand' ? x.host.state.slot : x.stands);
      }
      list(T(t,'host','state','cables'), c =>
        c[4] !== 'clock' && (lost.has(c[0]) || gone.has(c[2])) ? null : c);
    }
    if (tr.host?.id === 'tabletop') list(T(t, 'host', 'state', 'things'), thing => {
      if (thing.seq?.track >= 0) return { ...thing, seq:{ ...thing.seq, track:map(thing.seq.track) } };
      if (!thing.video) return thing;
      const video = follow(thing.video);
      if (thing.kind === 'scope') {
        const next = { ...video };
        for (const key of ['A','B']) if (Number.isInteger(video[key]?.t)) {
          const n = map(video[key].t);
          if (n < 0) delete next[key];
          else next[key] = { ...video[key], t:n };
        }
        return { ...thing, video:next };
      }
      if (Array.isArray(video.bank)) return { ...thing, video: { ...video, bank: video.bank.map((/** @type {any} */ b) => ({ ...b, item: follow(b?.item) })) } };
      return { ...thing, video };
    });
    one(T(t, 'band', 'layer', 'of')); sound(tr, T(t));
    (tr.sounds || []).forEach((/** @type {any} */ x, /** @type {number} */ k) => sound(x, T(t, 'sounds', k)));
    // (a machine of a rack is a sound, and may have others of its own)
    for (const id in tr.units || {}) { sound(tr.units[id], T(t, 'units', id)); (tr.units[id].sounds || []).forEach((/** @type {any} */ x, /** @type {number} */ k) => sound(x, T(t, 'units', id, 'sounds', k))); }
  });
  // (what a part of Machine Builder plays: the lab's own, and a track's)
  const parts = (/** @type {Path} */ path) => (O.get(s, path) || []).forEach((/** @type {any} */ p, /** @type {number} */ k) => { if (!(p?.voice >= 0)) return; const n = map(p.voice); if (n !== p.voice) ops.push(O.set(path.concat(k, 'voice'), n < 0 ? undefined : n)); });
  parts(['labs', 'builder', 'parts']);
  s.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => { if (map(t) >= 0 && tr.host?.id === 'builder') parts(T(t, 'host', 'state', 'parts')); });
  one(['remix', 'target']); one(['tapeTable', 'from']);
  (s.drawings?.motion || []).forEach((/** @type {any} */ x, /** @type {number} */ k) => x && one(['drawings', 'motion', k, 'track']));
  (s.loops || []).forEach((/** @type {any} */ _, /** @type {number} */ k) => one(['loops', k, 'track']));
  // the band that wrote it: who plays each part, who came later, and the layers over a part
  list(['band', 'members'], x => (x >= 0 ? map(x) : x));
  list(['band', 'added'], x => (map(x.track) < 0 ? null : { ...x, track: map(x.track) }));
  list(['band', 'layers'], x => (map(x.track) < 0 || map(x.of) < 0 ? null : { ...x, track: map(x.track), of: map(x.of) }));
  return ops;
};
/** Everything in the song that names a track. The machines in the Room follow their inserts first, and what else stands there is
 * read as they left it: two changes of one list would undo each other. @param {Song} s @param {(t: number) => number} map @returns {Op[]} */
const follows = (s, map) => {
  const keys = remapKeys(s, map), room = keys.some(o => o.path[2] === 'host') ? O.applyAll(s, keys) : s;
  if (s.transformLinks?.length) {
    const links = s.transformLinks.flatMap(l => {
      const sourceTrack = map(l.sourceTrack);
      if (sourceTrack < 0) return [];
      const kept = l.targetTracks.map((ti, i) => [map(ti), i]).filter(([ti, i]) => i === 0 || ti >= 0);
      if (kept.length === l.targetTracks.length) return [{ ...l, sourceTrack, targetTracks: kept.map(([ti]) => ti) }];
      const { outputs, voicesMade } = l;
      return [{
        ...l, sourceTrack, targetTracks: kept.map(([ti]) => ti),
        ...(outputs ? { outputs: kept.map(([, i]) => outputs[i] || []) } : {}),
        ...(voicesMade ? { voicesMade: kept.slice(1).map(([, i]) => voicesMade[i - 1]) } : {}),
      }];
    });
    keys.push(O.set(['transformLinks'], links));
  }
  return keys.concat(remapInto(s, map), remapNames(s, map, room));
};
// Removing the Room track and switching off the Room use the same edits.
E.roomBus = s => s.buses?.findIndex(b => b.room === 1) ?? -1;
E.away = (s,t) => s.tracks[t].host?.id === 'stand'
  ? O.set(T(t,'host'),null) : O.set(T(t,'stands'),undefined);
E.disconnect = (s,t,g = E.roomBus(s)) => {
  const tr = s.tracks[t];
  if (tr.roomOut == null) return [];
  const ops = [O.set(T(t,'roomOut'),undefined)];
  // Preserve a manual change of output made while seated.
  if (g >= 0 && tr.out === g+1) ops.push(O.set(T(t,'out'),tr.roomOut));
  return ops;
};
E.leaveRoom = s => {
  const g = E.roomBus(s);
  return s.tracks.flatMap((tr,t) => [
    ...(tr.host?.id === 'stand' || tr.stands != null ? [E.away(s,t)] : []),
    ...E.disconnect(s,t,g),
    ...(tr.detached ? [O.set(T(t,'detached'),undefined)] : []),
  ]);
};
// Shared by commands which can remove a track, including a generated voice
// or a seated player. follows and remapScenes also repair references to it.
E.removeTrackWrites = ['tracks', 'scenes', 'sections', 'zones', 'transformLinks', 'automation',
  'buses.*.inserts', 'mix.inserts', 'loss.*.inserts', 'film', 'videoLab', 'optics', 'score', 'labs.builder',
  'remix.target', 'tapeTable.from', 'drawings', 'loops.*.track', 'band'];
E.removeTrack = (s, i) => {
  if (s.tracks.length <= 1 || !s.tracks[i]) return [];
  /** @param {number} t */
  const map = t => t === i ? -1 : t > i ? t - 1 : t;
  // (with the track that is the room goes the place of everybody who stands in it: they play their own sounds again)
  const left = s.tracks[i].host?.id === 'tabletop'
    ? E.leaveRoom(s) : [];
  return left.concat(follows(s, map), remapScenes(s, map), [O.remove(['tracks'], i)]);
};
// A copied voice must have a private program and table, even for layered racks.
/** @param {any} s @param {any} copy @returns {Op[] | null} */
function copyDesigns(s, copy) {
  const ops = /** @type {Op[]} */ ([]), tables = s.tables || [];
  const names = new Set(tables.map((/** @type {any} */ x) => x.name));
  const copies = new Map();
  for (const op of copy.patch?.ops || []) {
    if (op.type !== 'TABLE') continue;
    const table = tables.find((/** @type {any} */ x) => x.name === op.table);
    const entry = s.micro?.[table?.design];
    if (!entry?.graph) continue;
    if (!copies.has(table)) {
      const design = s.micro.length + copies.size, index = tables.length + copies.size;
      if (design >= 64 || index >= 64) return null;
      let n = 2, name;
      do { name = table.name.slice(0, 20) + ' ' + n++; } while (names.has(name));
      names.add(name);
      copies.set(table, name);
      ops.push(O.insert(['micro'], design, clone(entry)),
        O.insert(['tables'], index, { ...clone(table), name, design }));
    }
    op.table = copies.get(table);
  }
  return ops;
}
// The unit of reuse is the music together with the input it was made from.
E.boundPattern = (s, t, p) => {
  const pat = s.tracks[t]?.patterns[p];
  if (!pat) throw new Error('Choose a pattern');
  return s.transformLinks?.length ? root.S88App.transforms.portable(s, t, p) : pat;
};
E.duplicateTrack = (s, i) => {
  if (s.tracks.length >= (M().MAX_TRACKS || 16) || !s.tracks[i]) return [];
  /** @param {number} t */
  const map = t => t > i ? t + 1 : t;
  // (the tracks' names for each other first: the copy is of the track as it is after that)
  const names = follows(s, map), c = clone(O.applyAll(s, names).tracks[i]);
  if (!c) return [];
  if (s.transformLinks?.length) c.patterns.forEach((pat, p) => {
    const tx = E.boundPattern(s, i, p).transform;
    if (tx) pat.transform = clone(tx);
  });
  // A bounce belongs to the track that was printed. The copy is heard, and can be printed for itself.
  if (c.bounce) { if (c.bounce.mute != null || c.bounce.solo != null) { c.mute = c.bounce.mute || 0; c.solo = c.bounce.solo || 0; } delete c.bounce; }
  // One Table per song. The copy plays the same instrument.
  if (c.host?.id === 'tabletop') { delete c.host; c.playsInto = i; }
  // Hosted plug-ins on a duplicated track need distinct slot uids so two tracks never share one worker.
  const freshUid = () => 'p' + (M().newId ? M().newId() : Math.random().toString(36).slice(2, 10));
  if (Array.isArray(c.extPlugins)) for (const ep of c.extPlugins) if (ep && typeof ep === 'object') ep.uid = freshUid();
  if (Array.isArray(c.inserts)) for (const ins of c.inserts) if (ins?.ext && typeof ins.ext === 'object') ins.ext.uid = freshUid();
  // Keep the source slot until standSyncRule copies the body.

  const designs = copyDesigns(s, c);
  if (!designs) return [];
  c.name = (c.name.slice(0, 22) + ' 2'); c.midiCh = Math.min(16, s.tracks.length + 1);
  // the copy plays what the original does in every scene, and changes sound/vowel where it does
  const pcs = (s.sections || []).flatMap((x, k) => {
    /** @type {Op[]} */ const out = [];
    if (Array.isArray(x.pc) && x.pc.length > i) { const v = x.pc.slice(); v.splice(i + 1, 0, x.pc[i]); out.push(O.set(['sections', k, 'pc'], v)); }
    if (Array.isArray(x.vowel) && x.vowel.length > i) { const v = x.vowel.slice(); v.splice(i + 1, 0, x.vowel[i] ?? ''); out.push(O.set(['sections', k, 'vowel'], v)); }
    return out;
  });
  const zones = Array.isArray(s.zones) && s.zones.some(x => x.t > i) ? [O.set(['zones'], s.zones.map(x => x.t > i ? Object.assign({}, x, { t: x.t + 1 }) : x))] : []; // (the KEY ZONES follow their tracks)
  const scenes = s.scenes.map((sc, k) => {
    const v = sc.pats.slice();
    v.splice(i + 1, 0, sc.pats[i] ?? -1);
    return O.set(['scenes', k, 'pats'], v.slice(0, s.tracks.length + 1));
  });
  const mutes = s.scenes.flatMap((sc, k) => {
    if (!sc.padMute || sc.padMute.length <= i) return [];
    const v = sc.padMute.slice();
    v.splice(i + 1, 0, sc.padMute[i] | 0);
    return [O.set(['scenes', k, 'padMute'], v.slice(0, s.tracks.length + 1))];
  });
  return names.concat(designs, zones,
    [O.insert(['tracks'], i + 1, c)], scenes, pcs, mutes);
};
E.moveTrack = (s, from, to) => {
  const n = s.tracks.length; if (from === to || from < 0 || to < 0 || from >= n || to >= n) return [];
  /** @param {number} t */
  const map = t => { if (t === from) return to; if (from < to && t > from && t <= to) return t - 1; if (from > to && t >= to && t < from) return t + 1; return t; };
  return follows(s, map).concat([O.move(['tracks'], from, 1, to)], remapScenes(s, map));
};

// ======================================================================= track sounds (docs/STELLATE88.md 22)
// A track's sounds: other sounds it switches to where a section sends a sound change (sound 0 is its own).
/** @param {Song} s @param {number} t @param {(now: number, k: number) => number} f @returns {Op[]} */
const pcOps = (s, t, f) => (s.sections || []).map((x, k) => {
  const pc = Array.isArray(x.pc) ? x.pc.slice() : [];
  const now = pc[t] != null ? pc[t] : -1, want = f(now, k);
  if (want === now) return null;
  while (pc.length <= t) pc.push(-1);
  pc[t] = want;
  while (pc.length && pc[pc.length - 1] < 0) pc.pop();
  return O.set(['sections', k, 'pc'], pc.length ? pc : undefined);
}).filter(x => x !== null);
// section k sends track t sound v (-1: no change)
E.setPc = (s, k, t, v) => { const x = s.sections[k]; if (!x || !s.tracks[t] || v < -1 || v > (s.tracks[t].sounds || []).length) return []; return pcOps(s, t, (now, j) => j === k ? v : now); };
// section k sings track t on vowel v ('' inherits the track's choice)
E.setSectionVowel = (s, k, t, v) => {
  const x = s.sections[k];
  if (!x || !s.tracks[t]) return [];
  const list = Array.isArray(x.vowel) ? x.vowel.slice() : [];
  const now = list[t] || '', want = v || '';
  if (want === now) return [];
  while (list.length <= t) list.push('');
  list[t] = want;
  while (list.length && !list[list.length - 1]) list.pop();
  return [O.set(['sections', k, 'vowel'], list.length ? list : undefined)];
};
// the track's sound kept as a new track sound (a copy: edit the sound on, and switch between them)
E.addSound = (s, t) => {
  const tr = s.tracks[t]; if (!tr || (tr.sounds || []).length >= (M().MAX_SOUNDS || 15)) return [];
  /** @type {Sound} */ const g = { name: String((tr.patch && tr.patch.name) || tr.name || 'SOUND').slice(0, 24) };
  if (tr.mode === 3) { g.kit = clone(tr.kit || []); if (tr.patch) g.patch = clone(tr.patch); } else g.patch = clone(tr.patch);
  return [O.set(T(t, 'sounds'), (tr.sounds || []).concat([g]))];
};
// sound p to the front, so SOUND edits it: it and the track's own sound change places, and the sound changes with
// them (what plays where stays the same: the song's start, which plays sound 0, now asks for p)
// (one that waited may say less than one in front must: what is missing is filled in)
const whole = (/** @type {any} */ p) => M()?.patch ? M().patch(clone(p)) : clone(p);
E.editSound = (s, t, p) => {
  const tr = s.tracks[t], snds = (tr && tr.sounds) || [];
  if (!snds[p - 1]) return [];
  const g = snds[p - 1];
  /** @type {Sound} */ const own = { name: String((tr.patch && tr.patch.name) || tr.name || 'SOUND').slice(0, 24) };
  if (tr.mode === 3) { own.kit = clone(tr.kit || []); if (tr.patch) own.patch = clone(tr.patch); } else own.patch = clone(tr.patch);
  const next = snds.slice(); next[p - 1] = own;
  const ops = [O.replaceSound(T(t, 'sounds'), next)];
  if (g.patch) ops.push(O.replaceSound(T(t, 'patch'), whole(g.patch)));
  if (tr.mode === 3 && g.kit) ops.push(O.replaceSound(T(t, 'kit'), g.kit.map(whole)));
  const first = (s.sections || []).findIndex(x => Array.isArray(x.pc) && x.pc[t] >= 0);
  return ops.concat(pcOps(s, t, (now, k) => now === p ? 0 : now === 0 ? p : (k === 0 && first !== 0 ? p : now)));
};
// sound p goes; the sections that asked for it ask for nothing, the later ones move down
E.removeSound = (s, t, p) => {
  const tr = s.tracks[t], snds = (tr && tr.sounds) || [];
  if (!snds[p - 1]) return [];
  const path = T(t, 'sounds');
  return [snds.length === 1 ? O.set(path, undefined) : O.remove(path, p - 1)].concat(pcOps(s, t, now => now === p ? -1 : now > p ? now - 1 : now));
};

// ======================================================================= patterns
E.fillPattern = q => Object.assign({ mangles: [], lanes: [] }, q);
E.newPattern = (name, len) => ({ name, len, notes: [], mangles: [], lanes: [] });
E.PATTERNS_MAX = 64;
E.nextPatternName = tr => {
  const names=new Set(tr.patterns.map(q=>q.name.toUpperCase()));
  for (let i=0;;i++) {
    const name=(i<26?'':String.fromCharCode(64+Math.floor(i/26)))+String.fromCharCode(65+i%26);
    if (!names.has(name)) return name;
  }
};
E.addPattern = (s, t, name, len) => {
  const tr = s.tracks[t]; if (tr.patterns.length >= E.PATTERNS_MAX) return [];
  return [O.insert(T(t, 'patterns'), tr.patterns.length, E.newPattern(name, len)), O.set(T(t, 'cur'), tr.patterns.length)];
};
// the scenes that name track t's pattern indexes: map(old) -> new or -1 (a removed pattern: the track rests)
/** @param {Song} s @param {number} t @param {(p: number) => number} map */
const remapPatterns = (s, t, map) => {
  /** @type {Op[]} */ const ops = [];
  if (s.transformLinks?.length) {
    const links = s.transformLinks.flatMap(l => {
      if (l.sourceTrack !== t) {
        if (!l.targetTracks.includes(t) || map(0) === 0) return [l];
        const kept = l.targetTracks.map((ti, i) => [ti, i]).filter(([ti, i]) => i === 0 || ti !== t);
        const { outputs, voicesMade } = l;
        return [{
          ...l, targetTracks: kept.map(([ti]) => ti),
          ...(outputs ? { outputs: kept.map(([, i]) => outputs[i] || []) } : {}),
          ...(voicesMade ? { voicesMade: kept.slice(1).map(([, i]) => voicesMade[i - 1]) } : {}),
        }];
      }
      const sourcePattern = map(l.sourcePattern ?? 0);
      return sourcePattern < 0 ? [] : [{ ...l, sourcePattern }];
    });
    ops.push(O.set(['transformLinks'], links));
  }
  s.scenes.forEach((sc, k) => { const v = sc.pats[t]; if (v != null && v >= 0) { const n = map(v); if (n !== v) ops.push(O.set(['scenes', k, 'pats', t], n)); } });
  return ops;
};
/** an id that no pattern has, and no clip says it was cut from (cells.js) @param {any} s */
E.freshId = s => { let n = 0; for (const tr of s.tracks) for (const q of tr.patterns) { n = Math.max(n, q.id || 0); for (const x of q.spans || []) n = Math.max(n, x.of || 0); } return n + 1; };
/** a pattern that is somebody's own from here on: the clips in it are none of those that it was copied from (cells.js). q: the copy, which is changed @param {any} s @param {any} q */
E.ownPattern = (s, q) => {
  let id = E.freshId(s);
  const to = new Map();
  delete q.id; delete q.made;
  for (const x of q.spans || []) { if (!to.has(x.of)) to.set(x.of, id++); x.of = to.get(x.of); }
  return q;
};
E.duplicatePattern = (s, t, p) => {
  const tr = s.tracks[t]; if (tr.patterns.length >= E.PATTERNS_MAX) return [];
  const q = E.ownPattern(s, clone(E.boundPattern(s, t, p))), root=q.name.slice(0,7)+'+';
  q.name=root;
  for (let n=2;tr.patterns.some(p=>p.name===q.name);n++) q.name=root+n;
  return remapPatterns(s, t, k => k > p ? k + 1 : k).concat([O.insert(T(t, 'patterns'), p + 1, q), O.set(T(t, 'cur'), p + 1)]);
};
E.deletePattern = (s, t, p) => {
  const tr = s.tracks[t]; if (tr.patterns.length <= 1) return [];
  const c0 = tr.cur || 0, cur = c0 > p ? c0 - 1 : c0 === p ? Math.max(0, p - 1) : c0;
  return remapPatterns(s, t, k => k === p ? -1 : k > p ? k - 1 : k).concat([O.set(T(t, 'cur'), Math.min(cur, tr.patterns.length - 2)), O.remove(T(t, 'patterns'), p)]);
};
/** @param {number[]} vals @param {number} len */
const fit = (vals, len) => Array.from({ length: len }, (_, i) => vals[i] != null ? vals[i] : -1);
// Store handle positions alongside ordinary GLIDE values. The sound chip
// reads those values directly, including the return to the first handle.
E.sketchLane = (lane,points) => {
  const n=points.length, handles=points.flatMap((v,i)=>v>=0?[i]:[]);
  const vals=points.slice();
  handles.forEach((a,j)=>{
    const b=handles[(j+1)%handles.length], span=(b-a+n)%n||n;
    for(let k=1;k<span;k++) vals[(a+k)%n]=Math.round(points[a]+(points[b]-points[a])*k/span);
  });
  return {...lane,handles,vals,on:1,shape:'GLIDE',intensity:100,play:'LOOP'};
};
// A recording or a subsequent step edit can replace the interpolated
// values. In that case expose the actual written steps as editable points.
E.laneHandles = lane => {
  const {handles,vals}=lane;
  if (handles?.length && lane.play==='LOOP' && lane.shape==='GLIDE' && lane.intensity===100) {
    const points=vals.map((v,i)=>handles.includes(i)?v:-1);
    if (O.equal(E.sketchLane(lane,points).vals,vals)) return handles;
  }
  return vals.flatMap((v,i)=>v>=0?[i]:[]);
};
/** @param {Lane} lane @param {number} len */
function stretchSketch(lane,len) {
  if (!lane.handles?.length || E.laneHandles(lane)!==lane.handles) return null;
  const points=Array(len).fill(-1);
  for (const i of lane.handles) points[Math.floor(i*len/lane.vals.length)]=lane.vals[i];
  return {...E.sketchLane(lane,points),on:lane.on??1};
}
E.setPatternLength = (s,t,p,len) => E.resizePattern(s.tracks[t],t,p,len);
/** the settings of a track that follow a controller, without those that are gone with their effect or their drum; undefined: all are there @param {Track} tr @returns {Record<string, string> | undefined} */
E.knobsThere = tr => {
  const all = Object.entries(/** @type {Record<string, string>} */ (tr.midiKnobs || {})), there = all.filter(([, p]) => { const k = String(p).split('.'); return !/^(inserts|kit)$/.test(k[0] || '') || !!O.get(tr, [k[0] || '', Number(k[1])]); });
  return there.length === all.length ? undefined : Object.fromEntries(there);
};
/** a lane for a pattern of LEN steps @param {Lane} l @param {number} len @returns {Lane} */
E.laneIn = (l, len) => l.steps || l.vals.length === len ? l : stretchSketch(l, len) || { ...l, vals: fit(l.vals, len) };
E.resizePattern = (tr,t,p,len) => {
  const q = tr.patterns[p];
  const grid=tr.mode===3 && q.padSteps?Math.max(len,...q.padSteps):len;
  // a SUB past the new end is cut there; one that starts past it goes (its shown notes stay, past the end)
  /** @type {Op[]} */ const subs = [];
  (q.subs || []).forEach((u, k) => { if (u.s >= grid) subs.push(O.remove(T(t, 'patterns', p, 'subs'), k)); else if (u.s + u.len > grid) subs.push(O.set(T(t, 'patterns', p, 'subs', k, 'len'), grid - u.s)); });
  return [O.set(T(t, 'patterns', p, 'len'), len)].concat(q.lanes.flatMap((l,j)=>{
    if (l.steps) return [];
    const sketch=stretchSketch(l,len), path=T(t,'patterns',p,'lanes',j);
    return [sketch?O.set(path,sketch):O.set(path.concat('vals'),fit(l.vals,len))];
  }), subs.reverse());
};
// A pattern that clips are written in has the whole of their music beside its notes, where the notes do not tell it (srcs: cells.js).
// What is done to all of a pattern's music is done to that as well
/** a pattern's own music, and what it has beside it: each with its place in the pattern @param {Pattern} pat @returns {{ at: Path, q: any }[]} */
E.musics = pat => [{ at: [], q: pat }, .../** @type {any} */ (pat).srcs?.map((/** @type {any} */ q, /** @type {number} */ j) => ({ at: ['srcs', j], q })) || []];
/** a pattern whose notes were written anew: a clip in it is what it shows now, and nothing of the old music is left beside it */
E.anew = pat => {
  const { srcs, spans, ...rest } = pat;
  if (!spans) return srcs ? rest : pat;
  return { ...rest, spans: spans.map((/** @type {any} */ { src, plays, stop, nat, rest: _, ...q }) => q) };
};
/** @param {Song} s @param {number} t @param {number} p @param {string[]} keys @returns {Op[]} what is there of these goes */
const without = (s, t, p, keys) => keys.filter(k => /** @type {any} */ (s.tracks[t].patterns[p])[k] !== undefined).map(k => O.set(T(t, 'patterns', p, k), undefined));
E.clearPattern = (s, t, p) => {
  const q = /** @type {any} */ (s.tracks[t].patterns[p]);
  return [O.set(T(t, 'patterns', p, 'notes'), []), O.set(T(t, 'patterns', p, 'lanes'), []), ...q.srcs && q.spans ? [O.set(T(t, 'patterns', p, 'spans'), E.anew(q).spans)] : [], ...without(s, t, p, ['subs', 'srcs'])];
};
// a groove (or any pattern) into this one: its notes, its length and its SUBs (none if it has none)
E.replacePattern = (s, t, p, q) => {
  const len = q.len || s.tracks[t].patterns[p].len;
  const ops = [O.set(T(t, 'patterns', p, 'notes'), q.notes.map(n => M().note(n))), ...without(s, t, p, ['subs', 'spans', 'srcs', 'made'])];
  if (s.tracks[t].mode===3 && (q.padSteps || s.tracks[t].patterns[p].padSteps))
    ops.push(O.set(T(t,'patterns',p,'padSteps'),q.padSteps?.slice()));
  const d = O.applyAll(s, ops);
  const grid=s.tracks[t].mode===3 && q.padSteps?Math.max(len,...q.padSteps):len;
  const subs = (q.subs || []).filter(u => u.s + u.len <= grid);
  return ops.concat(E.setPatternLength(d, t, p, len), subs.length ? [O.set(T(t, 'patterns', p, 'subs'), clone(subs))] : []);
};

// ======================================================================= notes (indexes into pattern.notes)
/** @param {number} t @param {number} p */
const NP = (t, p) => T(t, 'patterns', p, 'notes');
E.addNotes = (s, t, p, notes) => notes.length ? [O.splice(NP(t, p), s.tracks[t].patterns[p].notes.length, 0, notes.map(n => M().note(n)))] : [];
// (a chord sings the word on its top note: a note that goes leaves its word to those that stay, so no word is lost or moves on)
E.removeNotes = (s, t, p, idxs) => {
  const gone = new Set(idxs), ns = s.tracks[t].patterns[p].notes, at = (/** @type {Note} */ n) => n.s + (n.o || 0) / 100;
  const heirs = /** @type {Set<number>} */ (new Set()), words = [...gone].filter(i => ns[i]?.w || ns[i]?.ph).sort((a, b) => ns[b].n - ns[a].n).flatMap(i => {
    const stay = ns.flatMap((n, k) => !gone.has(k) && !heirs.has(k) && !n.w && !n.ph && Math.abs(at(n) - at(ns[i])) < 1e-6 ? [k] : []);
    if (!stay.length) return [];
    const heir = stay.reduce((a, b) => ns[b].n > ns[a].n ? b : a);
    heirs.add(heir);
    return E.setNote(s, t, p, heir, { w: ns[i].w || undefined, ph: ns[i].ph || undefined });
  });
  return words.concat([...gone].sort((a, b) => b - a).map(i => O.remove(NP(t, p), i)));
};
E.setNote = (s, t, p, i, fields) => Object.entries(fields).filter(([k, v]) => /** @type {Record<string, any>} */ (s.tracks[t].patterns[p].notes[i])[k] !== v).map(([k, v]) => O.set(NP(t, p).concat(i, k), v));
E.setNotes = (s, t, p, idxs, fn) => idxs.flatMap(i => E.setNote(s, t, p, i, fn(s.tracks[t].patterns[p].notes[i], i)));
/** a note cut off another goes on with its vowel: the word is said once @template {Partial<Note>} N @param {N} n */
E.unsaid = n => { if (n.w !== '_') { delete n.w; delete n.ph; } return n; };
// split each note into n repeats; join runs of the same pitch that touch into one note
E.splitNotes = (s, t, p, idxs, n = 2) => {
  const ns = s.tracks[t].patterns[p].notes;
  /** @type {Note[]} */ const add = [];
  const len = (/** @type {Note} */ nt) => nt.l != null ? nt.l : 1;
  const ops = E.setNotes(s, t, p, idxs.filter(i => len(ns[i]) >= 2), nt => ({ l: Math.max(1, Math.floor(len(nt) / n)) }));
  idxs.forEach(i => { const nt = ns[i], l = len(nt); if (l < 2) return; const each = Math.max(1, Math.floor(l / n)); for (let k = 1; k < n; ++k) add.push(E.unsaid(Object.assign({}, nt, { s: nt.s + k * each, l: k === n - 1 ? l - each * (n - 1) : each }))); });
  return ops.concat(add.length ? [O.splice(NP(t, p), ns.length, 0, add.map(x => M().note(x)))] : []);
};
E.joinNotes = (s, t, p, idxs) => {
  const ns = s.tracks[t].patterns[p].notes;
  /** @type {Record<number, number[]>} */ const byPitch = {};
  const len = (/** @type {Note} */ nt) => nt.l != null ? nt.l : 1;
  idxs.forEach(i => (byPitch[ns[i].n] = byPitch[ns[i].n] || []).push(i));
  /** @type {[number, number][]} */ const set = [];
  /** @type {number[]} */ const gone = [];
  for (const list of Object.values(byPitch)) {
    list.sort((a, b) => ns[a].s - ns[b].s);
    let head = list[0];
    for (let k = 1; k < list.length; ++k) { const h = ns[head], nx = ns[list[k]]; if (nx.s <= h.s + (set.find(x => x[0] === head) || [0, len(h)])[1]) { const l = Math.max((set.find(x => x[0] === head) || [0, len(h)])[1], nx.s + len(nx) - h.s); const e = set.find(x => x[0] === head); if (e) e[1] = l; else set.push([head, l]); gone.push(list[k]); } else head = list[k]; }
  }
  return set.flatMap(([i, l]) => E.setNote(s, t, p, i, { l })).concat(E.removeNotes(s, t, p, gone));
};

// ======================================================================= the song: scenes and sections
E.sceneOf = (s, k) => s.scenes.find(x => x.id === (s.sections[k] || {}).scene);
E.sceneIndex = (s, id) => s.scenes.findIndex(x => x.id === id);
// a section that is not the first of its scene is a ghost
// The outline marks a later appearance. Editing any appearance, including
// the first, changes the same scene until that section is unlinked.
E.sceneSections = (s,k) => {
  const uses=/** @type {number[]} */ ([]), section=s.sections[k];
  if (section) s.sections.forEach((q,i)=>{ if (q.scene===section.scene) uses.push(i); });
  return uses;
};
E.isGhost = (s, k) => s.sections.findIndex(x => x.scene === s.sections[k].scene) < k;
// the tracks' patterns now (a muted track resting) as a new scene, named for what it does (names.js): o.at, the section
// it will be placed as (o.bars long), or none: by its music alone
E.captureScene = (s, o = {}) => {
  if (!E.sceneRoom(s)) return [];
  const n = s.scenes.length, pats = s.tracks.map((t,i) => t.mute ? -1 : o.editing?.t === i ? o.editing.p : t.cur || 0);
  const name = NM().nameFor(s, pats, o.at == null ? -1 : o.at, o.bars || 4);
  /** @type {Scene} */ const sc = { id: newId(s), name, color: o.color || 't' + (n % 8), pats };
  const pads = s.tracks.map(E.livePads); if (pads.some(x => x)) sc.padMute = pads; // (the pads muted live, dropped in the scene)
  return [O.insert(['scenes'], n, sc)];
};
E.deleteScene = (s, k) => {
  if (s.scenes.length <= 1) return [];
  const id = s.scenes[k].id;
  /** @type {Op[]} */ const ops = [];
  for (let j = s.sections.length - 1; j >= 0; --j) if (s.sections[j].scene === id) ops.push(O.remove(['sections'], j));
  ops.push(O.remove(['scenes'], k));
  const cs = s.curScene || 0; if (cs >= k && cs > 0) ops.push(O.set(['curScene'], cs - 1));
  return ops;
};
// a scene now (stopped): its patterns are the tracks', resting tracks muted; it is the current scene
E.sceneNow = (s, k) => {
  const sc = s.scenes[k];
  /** @type {Op[]} */ const ops = [];
  s.tracks.forEach((t, i) => { const p = sc.pats[i]; if (p != null && p >= 0 && t.patterns[p] && t.cur !== p) ops.push(O.set(T(i, 'cur'), p)); });
  if (s.curScene !== k) ops.push(O.set(['curScene'], k));
  return ops;
};
E.addSection = (s, at, scene, bars) => [O.insert(['sections'], at, { scene, bars })];
E.removeSection = (s, k) => [O.remove(['sections'], k)];
E.moveSection = (s, k, to) => to === k || to < 0 || to >= s.sections.length ? [] : [O.move(['sections'], k, 1, to)];
/** the parts that are one, by their names (BUILD 1/1, BUILD 1/2), around one of them: [first, last] */
E.runOf = (s, k) => {
  const of = (/** @type {number} */ i) => /^(.+)\/\d+$/.exec(s.sections[i] ? E.sceneOf(s, i)?.name || '' : '')?.[1], name = of(k); let a = k, b = k;
  if (name) { while (of(a - 1) === name) --a; while (of(b + 1) === name) ++b; }
  return [a, b];
};
/** a whole run made so many bars long, each of its parts by its share */
E.runBars = (s, k, bars) => {
  const [a, b] = E.runOf(s, k), l = s.sections.slice(a, b + 1), was = l.reduce((n, x) => n + x.bars, 0); let had = 0, put = 0;
  return l.flatMap((x, i) => { had += x.bars; const to = Math.min(bars - (l.length - 1 - i), Math.max(put + 1, Math.round(had / was * bars))), n = to - put; put = to; return E.sectionBars(s, a + i, n); });
};
E.sectionBars = (s, k, bars) => s.sections[k].bars === bars ? [] : [O.set(['sections', k, 'bars'], bars)];
/** the same part once more, as the part AT (after itself, unless it is said) */
E.ghostSection = (s, k, at = k + 1) => [madeOf(k, O.insert(['sections'], at, clone(s.sections[k])))];
/** (which part it was made of, for the lines that go with it: score-follow.js) @param {number} k @param {any} op @returns {Op} */
const madeOf = (k, op) => ({ ...op, of: k });
E.copySection = (s, k) => {
  const sc = E.sceneOf(s, k);
  if (!sc || !E.sceneRoom(s) || s.sections.length >= 512) return [];
  const copy = Object.assign(clone(sc), { id: newId(s), name: NM().copyName(s, sc.name), color: 't' + (s.scenes.length % 8) });
  return [O.insert(['scenes'], s.scenes.length, copy), madeOf(k, O.insert(['sections'], k + 1, Object.assign(clone(s.sections[k]), { scene: copy.id })))];
};
// A private pattern for this occurrence, even when the first occurrence has repeats.
E.copyCell = (s, k, t) => {
  const sc = E.sceneOf(s, k), tr = s.tracks[t], p = sc?.pats[t] ?? -1, source = tr?.patterns[p];
  if (!source || tr.patterns.length >= E.PATTERNS_MAX) return [];
  const shared = E.sceneSections(s,k).length>1;
  const pi = tr.patterns.length, assign = E.setCell(s, k, t, pi, shared);
  if (!assign.length) return [];
  const copy = E.ownPattern(s, clone(E.boundPattern(s, t, p))), names = new Set(tr.patterns.map(p => p.name));
  for (let n = 2; ; ++n) {
    const name = source.name.slice(0, 16 - String(n).length - 1) + ' ' + n;
    if (!names.has(name)) { copy.name = name; break; }
  }
  return [O.insert(T(t, 'patterns'), pi, copy), ...assign, O.set(T(t, 'cur'), pi)];
};
// One appearance gets its own scene, retaining the same pattern references.
E.SCENES_MAX = 64; // (the schema's: a scene made for one section waits for room)
E.unlinkSection = (s, k) => {
  const sc = E.sceneOf(s, k); if (!sc || !E.sceneRoom(s) || E.sceneSections(s,k).length<2) return [];
  const copy = Object.assign(clone(sc), { id: newId(s), name: NM().copyName(s, sc.name) }); // (VERSE: VERSE 2)
  return [O.insert(['scenes'], s.scenes.length, copy), O.set(['sections', k, 'scene'], copy.id)];
};
// a track's pattern in a section: its scene's (the ghosts follow), or alone: a new scene for that section only
E.setCell = (s, k, t, p, alone) => {
  const sc = E.sceneOf(s, k); if (!sc) return [];
  if (!alone) { const i = E.sceneIndex(s, sc.id); return sc.pats[t] === p ? [] : [O.set(['scenes', i, 'pats', t], p)]; }
  if (!E.sceneRoom(s)) return [];
  const copy = Object.assign(clone(sc), { id: newId(s), name: NM().copyName(s, sc.name) }); copy.pats[t] = p;
  return [O.insert(['scenes'], s.scenes.length, copy), O.set(['sections', k, 'scene'], copy.id)];
};
// a pad of a drum track dropped (or played again) in a section: in its scene (the ghosts follow), or alone: a new
// scene for that section only
E.setCellPad = (s, k, t, pad, alone) => {
  const sc = E.sceneOf(s, k); if (!sc || pad < 0 || pad >= M().padsOf(s.tracks[t])) return [];
  const pm = (sc.padMute || []).slice(); while (pm.length <= t) pm.push(0); pm[t] = (pm[t] | 0) ^ (1 << pad);
  if (!alone) return [O.set(['scenes', E.sceneIndex(s, sc.id), 'padMute'], pm)];
  if (!E.sceneRoom(s)) return [];
  const copy = Object.assign(clone(sc), { id: newId(s), name: (String(sc.name || '').slice(0, 13) + ' *'), padMute: pm });
  return [O.insert(['scenes'], s.scenes.length, copy), O.set(['sections', k, 'scene'], copy.id)];
};
E.songBars = s => s.sections.reduce((a, x) => a + x.bars * (x.repeat || 1), 0);
E.sectionAt = (s, bar) => { let b = 0; for (let k = 0; k < s.sections.length; ++k) { const n = s.sections[k].bars * (s.sections[k].repeat || 1); if (bar < b + n) return { k, start: b }; b += n; } return null; };
E.sectionStart = (s, k) => s.sections.slice(0, k).reduce((a, x) => a + x.bars * (x.repeat || 1), 0);

// ======================================================================= a pattern's mangles and lanes
/** @param {number} t @param {number} p */
const MP = (t, p) => T(t, 'patterns', p, 'mangles');
E.addMangle = (s, t, p, m) => [O.insert(MP(t, p), s.tracks[t].patterns[p].mangles.length, m)];
E.removeMangle = (s, t, p, i) => {
  const q = s.tracks[t].patterns[p];
  /** @type {Op[]} */ const ops = [];
  // lanes that move this mangle's parameters go with it; later ones are renumbered
  for (let j = q.lanes.length - 1; j >= 0; --j) { const m = /^MANGLE (\d+) (.+)$/.exec(q.lanes[j].dst); if (!m) continue; const n = +m[1]; if (n === i) ops.push(O.remove(T(t, 'patterns', p, 'lanes'), j)); else if (n > i) ops.push(O.set(T(t, 'patterns', p, 'lanes', j, 'dst'), 'MANGLE ' + (n - 1) + ' ' + m[2])); }
  return ops.concat([O.remove(MP(t, p), i)]);
};
E.moveMangle = (s, t, p, i, to) => {
  const q = s.tracks[t].patterns[p]; if (to < 0 || to >= q.mangles.length || to === i) return [];
  /** @type {Op[]} */ const ops = [O.move(MP(t, p), i, 1, to)];
  q.lanes.forEach((l, j) => { const m = /^MANGLE (\d+) (.+)$/.exec(l.dst); if (!m) return; const n = +m[1], nn = n === i ? to : n === to ? i : n; if (nn !== n) ops.push(O.set(T(t, 'patterns', p, 'lanes', j, 'dst'), 'MANGLE ' + nn + ' ' + m[2])); });
  return ops;
};
/** a chain of mangles that was changed is changed in the music beside the notes too, where that had the same chain (a rule of
 * the document: notes.js). A lane that moves a mangle goes with it, or away @param {Song | null} was @param {Song} is @returns {Op[] | null} */
E.sameMangles = (was, is) => {
  if (!was || was.tracks === is.tracks) return null;
  /** @type {Op[]} */ const ops = [];
  is.tracks.forEach((tr, t) => { if (tr !== was.tracks[t]) tr.patterns.forEach((/** @type {any} */ q, p) => {
    const o = /** @type {any} */ (was.tracks[t]?.patterns[p]), chain = o?.mangles || [], now = q.mangles || [];
    if (!q.srcs || !o || q === o || O.equal(chain, now) || !O.equal(q.srcs, o.srcs)) return;
    const to = chain.map((/** @type {any} */ m, /** @type {number} */ i) => { const n = now.findIndex((/** @type {any} */ x) => O.equal(x, m)); return n < 0 && now.length === chain.length ? i : n; });
    q.srcs.forEach((/** @type {any} */ src, /** @type {number} */ j) => {
      if (!O.equal(src.mangles || [], chain)) return;
      const at = T(t, 'patterns', p, 'srcs', j), lanes = (src.lanes || []).flatMap((/** @type {any} */ l) => {
        const m = /^MANGLE (\d+) (.+)$/.exec(l.dst), n = m ? to[+m[1]] ?? -1 : 0;
        return !m ? [l] : n < 0 ? [] : [{ ...l, dst: 'MANGLE ' + n + ' ' + m[2] }];
      });
      ops.push(O.set(at.concat('mangles'), clone(now)));
      if (!O.equal(lanes, src.lanes || [])) ops.push(O.set(at.concat('lanes'), lanes));
    });
  }); });
  return ops.length ? ops : null;
};
// ONE PITCH IS PLAYED ONCE AT A TIME. A note that is written, moved, made longer, pasted, painted or recorded never lies over another
// at its own pitch: the later of two cuts the earlier one short, and one that begins where another begins takes its place. All
// that writes notes comes through here, as it is a rule of the document (notes.js). What was there before an edit and is not
// changed by it stays as it was, so an old song with notes over one another opens, and sounds, as it did
const TOGETHER = 0.125; // (of a step: as good as the same place)
/** two hits at one place that are both meant: they do not play on the same passes, or a SUB tells them apart @param {any} a @param {any} b */
const bothMeant = (a, b) => (a.c || 0) !== (b.c || 0) || (a.p ?? 100) !== (b.p ?? 100) || (a.group || 0) !== (b.group || 0) || (a.vc || 1) !== (b.vc || 1) || !!a.lines?.length !== !!b.lines?.length;
/** the same note, in all that says where it sounds @param {Note} a @param {Note} b */
const sameSound = (a, b) => a.n === b.n && a.s === b.s && a.l === b.l && (a.o || 0) === (b.o || 0) && (a.c || 0) === (b.c || 0) && (a.p ?? 100) === (b.p ?? 100);
/** which of the notes NOW were not in WAS. Of several that sound the same, those that were there are the first ones. What is
 * the same object in the same place is not looked at, so one dragged note costs one note @param {Note[]} was @param {Note[]} now @returns {Set<number>} */
function freshOf(was, now) {
  /** @type {Set<number>} */ const fresh = new Set();
  let from = 0, wasTo = was.length, to = now.length;
  while (from < wasTo && from < to && was[from] === now[from]) ++from;
  while (wasTo > from && to > from && was[wasTo - 1] === now[to - 1]) { --wasTo; --to; }
  // (by a number for its place, and in the few that share it by the whole of what it says. more: how many there are than before)
  /** @type {Map<number, { note: Note, more: number }[]>} */ const others = new Map();
  /** @param {Note} n @param {number} by */
  const count = (n, by) => {
    const key = n.s * 1024 + n.n, list = others.get(key), had = list?.find(x => sameSound(x.note, n));
    if (had) had.more += by; else if (list) list.push({ note: n, more: by }); else others.set(key, [{ note: n, more: by }]);
  };
  const still = wasTo === to;
  for (let i = from; i < wasTo; ++i) if (!still || was[i] !== now[i]) count(was[i], -1);
  for (let i = from; i < to; ++i) if (!still || was[i] !== now[i]) count(now[i], 1);
  let left = 0;
  for (const list of others.values()) for (const x of list) if (x.more > 0) left += x.more;
  for (let i = now.length; left && i--;) {
    const x = others.get(now[i].s * 1024 + now[i].n)?.find(q => q.more > 0 && sameSound(q.note, now[i]));
    if (x) { --x.more; --left; fresh.add(i); }
  }
  return fresh;
}
/** what puts the notes NOW right, where they have come from WAS: { cut: [index, length][], gone: index[], words: [from, to][] }
 * @param {Note[]} was @param {Note[]} now @param {number} mode the track's */
E.overlaps = (was, now, mode) => {
  const fresh = freshOf(was, now), pitches = new Set([...fresh].map(i => now[i].n));
  /** only the rows with something new in them @type {Map<number, number[]>} */ const rows = new Map();
  if (fresh.size) now.forEach((n, i) => {
    if (!pitches.has(n.n)) return;
    const row = rows.get(n.n); if (row) row.push(i); else rows.set(n.n, [i]);
  });
  const cut = /** @type {[number, number][]} */ ([]), gone = /** @type {Set<number>} */ (new Set()), words = /** @type {[number, number][]} */ ([]);
  if (!fresh.size) return { cut, gone: [], words };
  for (const row of rows.values()) {
    if (row.length < 2) continue;
    row.sort((a, b) => E.noteStart(now[a]) - E.noteStart(now[b]) || a - b);
    // at the same place: the one just written stays, and of two of those the longer, or the last
    for (let k = 0; k < row.length; ++k) for (let j = k + 1; j < row.length && E.noteStart(now[row[j]]) - E.noteStart(now[row[k]]) < TOGETHER; ++j) {
      const a = row[k], b = row[j], fa = fresh.has(a), fb = fresh.has(b);
      if (gone.has(a) || gone.has(b) || !fa && !fb || bothMeant(now[a], now[b])) continue;
      const stays = fa !== fb ? fa ? a : b : (now[a].l ?? 1) > (now[b].l ?? 1) ? a : b, goes = stays === a ? b : a;
      gone.add(goes);
      if ((now[goes].w || now[goes].ph) && !now[stays].w && !now[stays].ph) words.push([goes, stays]);
    }
    if (mode === 3) continue; // (a drum is struck: its length is the sound's)
    const left = row.filter(i => !gone.has(i));
    left.forEach((a, k) => {
      const from = E.noteStart(now[a]), end = from + (now[a].l ?? 1);
      for (let j = k + 1; j < left.length; ++j) {
        const b = left[j], at = E.noteStart(now[b]), over = end - at;
        if (over < 0.005) break;
        if (at - from < TOGETHER || !fresh.has(a) && !fresh.has(b) || bothMeant(now[a], now[b])) continue;
        if ((mode === 1 || mode === 2) && over <= 1.005) break; // (in a line of one voice this is a tie: held on into the next step)
        cut.push([a, Math.max(0.01, Math.round((at - from) * 100) / 100)]);
        break;
      }
    });
  }
  return { cut, gone: [...gone].sort((a, b) => a - b), words };
};
/** the notes of one pattern put right, as ops @param {Song} is @param {number} t @param {number} p @param {Note[]} was @returns {Op[]} */
E.cleared = (is, t, p, was) => {
  const now = is.tracks[t].patterns[p].notes, { cut, gone, words } = E.overlaps(was, now, is.tracks[t].mode);
  return cut.map(([i, l]) => O.set(NP(t, p).concat(i, 'l'), l))
    .concat(words.flatMap(([a, b]) => E.setNote(is, t, p, b, { w: now[a].w || undefined, ph: now[a].ph || undefined })))
    .concat(gone.slice().reverse().map(i => O.remove(NP(t, p), i)));
};
/** the rule itself @param {Song | null} was @param {Song} is @param {Op[]} [ops] @returns {Op[] | null} */
E.oneAtATime = (was, is, ops = []) => {
  if (!was || was.tracks === is.tracks) return null;
  const seen = /** @type {Set<string>} */ (new Set()), out = /** @type {Op[]} */ ([]);
  // (which of a SUB's ways is shown is no edit: its notes come and go as they were written)
  const shown = new Set(ops.filter(o => o.path[4] === 'subs' && o.path[6] === 'sel').map(o => o.path[1] + '.' + o.path[3]));
  for (const { path } of ops) {
    if (path[0] !== 'tracks' || path[2] !== 'patterns' || path.length < 4 || path.length > 4 && path[4] !== 'notes') continue;
    const [, t, , p] = /** @type {[string, number, string, number]} */ (/** @type {unknown} */ (path)), k = t + '.' + p;
    if (seen.has(k) || shown.has(k)) continue;
    seen.add(k);
    const a = was.tracks[t]?.patterns[p]?.notes, b = is.tracks[t]?.patterns[p]?.notes;
    if (a && b && a !== b) out.push(...E.cleared(is, t, p, a));
  }
  for (const o of out) E.byRule.add(o);
  return out.length ? out : null;
};
/** the ops that the rule put in itself: what was chosen by its number is counted again after them (notes.js) */
E.byRule = /** @type {WeakSet<Op>} */ (new WeakSet());
/** @param {number} t @param {number} p */
const LP = (t, p) => T(t, 'patterns', p, 'lanes');
E.addLane = (s, t, p, dst, play = 'LOOP') => [O.insert(LP(t, p), s.tracks[t].patterns[p].lanes.length, { dst, vals: Array(s.tracks[t].patterns[p].len).fill(-1), play, on: 1 })];
// Retain the end of an independent take so sweeping the length back and
// forth is reversible. Linking to the part resumes ordinary pattern trims.
E.setLaneLength = (s,t,p,j,steps) => {
  const pat=s.tracks[t].patterns[p], lane=pat.lanes[j], len=steps||pat.len;
  const all=lane.vals.concat(lane.tail||[]);
  const sketch=stretchSketch(lane,len);
  const next=sketch||{...lane,vals:fit(all,len)};
  if (steps) next.steps=steps; else delete next.steps;
  if (!sketch && steps && all.length>len) next.tail=all.slice(len,256); else delete next.tail;
  return [O.set(LP(t,p).concat(j),next)];
};
E.setLaneVals = (s, t, p, j, vals) => O.equal(s.tracks[t].patterns[p].lanes[j].vals, vals) ? [] : [O.set(LP(t, p).concat(j, 'vals'), vals)];

// ======================================================================= SUBs (section 19): a rectangle of a pattern whose
// notes change as it loops. The shown variant is the pattern's own notes inside the rectangle; the others are kept in
// the SUB, steps from its first step and rows from its lowest row. Showing another variant swaps them.
/** @param {number} t @param {number} p */
const SP = (t, p) => T(t, 'patterns', p, 'subs');
E.SUB_MAX = 8; E.VAR_MAX = 16; E.REP_MAX = 16;
E.subsOverlap = (a, b) => a.s < b.s + b.len && b.s < a.s + a.len && a.lo <= b.hi && b.lo <= a.hi;
// The step is the editing anchor. The offset, in hundredths of a step, places the onset.
E.noteStart = n => Math.max(0, n.s + (n.o || 0) / 100);
E.subInside = (u, n) => n.s >= u.s && n.s < u.s + u.len && n.n >= u.lo && n.n <= u.hi;
// where a rectangle can go in pattern q (skip: a SUB of its own to leave out): inside the pattern, over no other SUB
E.subFits = (q, r, skip = -1) => r.len >= 1 && r.s >= 0 && r.s + r.len <= E.gridLength(q,true) && r.lo >= 0 && r.hi <= 127 && r.lo <= r.hi && !(q.subs || []).some((u, k) => k !== skip && E.subsOverlap(u, r));
/** @param {SubRect} u @param {Note} n @returns {Note} */
const toVar = (u, n) => Object.assign({}, n, { s: n.s - u.s, n: n.n - u.lo });
/** @param {SubRect} u @param {Note} n @returns {Note} */
const fromVar = (u, n) => M().note(Object.assign({}, n, { s: n.s + u.s, n: n.n + u.lo }));
// the variant playing on a pass of the pattern (the engine's Sub::variantAt)
E.variantPosition = (u, pass) => {
  if (TYPES.of(u).own) return { index:u.sel || 0, repeat:1, count:1 };
  const total = u.vars.reduce((a,v) => a + (v.rep || 1), 0);
  let offset = total ? ((pass % total) + total) % total : 0;
  for (let i=0;i<u.vars.length;i++) {
    const count = u.vars[i].rep || 1;
    if (offset < count) return { index:i, repeat:offset+1, count };
    offset -= count;
  }
  return { index:0, repeat:1, count:1 };
};
E.variantAt = (u, pass) => E.variantPosition(u,pass).index;
// a variant's notes where they play in the pattern (the shown one: the pattern's own inside the rectangle)
E.variantNotes = (q, k, v) => { const u = (q.subs || [])[k]; return v === (u.sel || 0) ? q.notes.filter(n => E.subInside(u, n)) : u.vars[v].notes.map(n => fromVar(u, n)); };
// A cycle keeps A on the grid. Bound the rectangle by both ends of every edit.
// Unchanged notes caught inside the rectangle must also play on every pass.
E.makeCycle = (q, passes, target = -1) => {
  const prior = q.subs?.[target];
  if (prior?.sel) return 'Show A in Notes to revise this SUB';
  if (!prior && (q.subs || []).length >= E.SUB_MAX) return 'All eight SUBs are in use';
  let s = E.gridLength(q,true), last = -1, lo = 127, hi = 0;
  // Unchanged notes keep their object identity even when an insertion or removal
  // moves them in the list. Compare membership, never the new array positions.
  const original = new Set(q.notes);
  /** @param {Note} n */
  const include = n => {
    s = Math.min(s, n.s); last = Math.max(last, n.s);
    lo = Math.min(lo, n.n); hi = Math.max(hi, n.n);
  };
  for (const pass of passes.slice(1)) {
    const variant = new Set(pass.notes);
    for (const n of q.notes) if (!variant.has(n)) include(n);
    for (const n of pass.notes) if (!original.has(n)) include(n);
  }
  if (prior) {
    s = Math.min(s, prior.s); last = Math.max(last, prior.s + prior.len - 1);
    lo = Math.min(lo, prior.lo); hi = Math.max(hi, prior.hi);
  }
  if (last < 0) return 'No notes would change';
  const rect = { s, len: last - s + 1, lo, hi };
  if (!E.subFits(q, rect, target)) return 'The cycle overlaps another SUB';
  const vars = passes.map(({ rep, notes }, i) => ({ rep, notes: i ? notes.filter(n => E.subInside(rect, n)).map(n => toVar(rect, n)) : [] }));
  if (q.notes.filter(n => E.subInside(rect, n)).length > 1024 || vars.some(v => v.notes.length > 1024)) return 'Choose a smaller phrase';
  return { ...rect, vars, sel: 0 };
};
// Lift the old variations into the same rectangle as a new proposal. Notes
// newly enclosed by the rectangle must still sound in every saved variation.
E.expandCycle = (q, k, rect) => {
  const u = /** @type {Sub} */ (q.subs?.[k]);
  const extra = q.notes.filter(n => E.subInside(rect, n) && !E.subInside(u, n));
  const vars = u.vars.map(({rep, notes}, i) => ({ rep, notes: i ?
    notes.map(n => toVar(rect, { ...n, s: n.s + u.s, n: n.n + u.lo })).concat(extra.map(n => toVar(rect,n))) : [] }));
  return { ...E.subRect(rect), vars, sel: 0 };
};
// ---- its type (sub-types.js): the notes in the box carry over, and what the old type kept waits for the way back
const drumOf = (/** @type {Song} */ s, /** @type {number} */ t) => s.tracks[t].mode === 3;
E.subType = u => TYPES.of(u).id;
/** what a type's enter and leave work with (sub-types.js) @param {Song} s @param {number} t @param {number} p @param {number} k */
function typeWork(s, t, p, k) {
  const q = s.tracks[t].patterns[p], u = /** @type {Sub[]} */ (q.subs)[k], at = SP(t, p).concat(k), v = u.sel || 0, notes = shownOf(q, k);
  return { s, t, p, k, q, u, at, notes, drum: drumOf(s, t), set: (/** @type {string} */ f, /** @type {any} */ value) => [O.set(at.concat(f), value)],
    // the shown notes into the SUB, and out again
    putAway: () => notes.length ? [O.set(NP(t, p), q.notes.filter(n => !notes.includes(n))), O.set(at.concat('vars', v, 'notes'), u.vars[v].notes.concat(notes.map(n => toVar(u, n))))] : [],
    takeOut: () => u.vars[v].notes.length ? [O.set(NP(t, p), q.notes.concat(u.vars[v].notes.map(n => fromVar(u, n)))), O.set(at.concat('vars', v, 'notes'), [])] : [],
    // no lines and groups, in any variant
    plain: () => {
      const strip = (/** @type {{ notes: Note[] }} */ w, /** @type {Path} */ path, /** @type {Note[]} */ of) => { const l = of.filter(n => n.id || n.lines || n.group); return l.length ? [O.set(path, changed(/** @type {Pattern} */ (w), new Map(l.map(n => [n, unruled(n)]))))] : []; };
      return strip(q, NP(t, p), notes).concat(...u.vars.map((w, i) => strip(w, at.concat('vars', i, 'notes'), w.notes).concat(w.groups ? [O.set(at.concat('vars', i, 'groups'), undefined)] : [])));
    } };
}
E.setSubType = (s, t, p, k, id) => {
  const u = (s.tracks[t].patterns[p].subs || [])[k], to = TYPES.get(id); if (!u || !to || TYPES.of(u).id === id) return [];
  const from = TYPES.of(u), out = from.leave ? from.leave(typeWork(s, t, p, k)) : [], d = out.length ? O.applyAll(s, out) : s;
  return out.concat(to.enter ? to.enter(typeWork(d, t, p, k)) : [], [O.set(SP(t, p).concat(k, 'type'), id === 'NOTES' ? undefined : id)]);
};
/** @param {Note} n */
const unruled = n => ({ id: undefined, lines: undefined, group: undefined, place: undefined, ...(n.p === 0 && (n.lines || []).some(x => x.then !== 'STOP') ? { p: 100 } : {}) });
// a LIFE SUB's rule, cells and settings (sub-life.js); a SUB of another type becomes one
E.setLife = (s, t, p, k, by) => {
  const ops = E.setSubType(s, t, p, k, 'LIFE'), d = ops.length ? O.applyAll(s, ops) : s, u = (d.tracks[t].patterns[p].subs || [])[k]; if (!u) return [];
  const life = LIFE.change(u.life, by); if (!life) return [];
  return O.equal(life, u.life) ? ops : ops.concat([O.set(SP(t, p).concat(k, 'life'), life)]);
};
// how often a track's pattern has played through before section sec: a LIFE SUB goes on from there (the engine's secPlays)
E.playsBefore = (s, t, sec) => {
  const tr = s.tracks[t], pat = (/** @type {number} */ i) => { const sc = s.scenes.find(x => x.id === s.sections[i].scene); return sc ? sc.pats[t] ?? -1 : -1; }, p = s.sections[sec] ? pat(sec) : -1; let n = 0;
  if (p < 0 || !tr.patterns[p] || tr.clock === 'FREE') return 0;
  const div = M()._internal.DIV_STEPS[tr.div ?? 1];
  for (let i = 0; i < sec; ++i) if (pat(i) === p) n += Math.ceil((s.sections[i].bars || 1) * (s.sections[i].repeat || 1) * 16 / div / tr.patterns[p].len - 1e-9);
  return n;
};
// a new SUB: variant A is the notes already inside the rectangle
E.addSub = (s, t, p, r) => {
  const q = s.tracks[t].patterns[p];
  /** @type {Sub} */ const u = { s: r.s, len: r.len, lo: r.lo, hi: r.hi, sel: 0, vars: [{ rep: 1, notes: [] }] };
  if (!E.subFits(q, u) || (q.subs || []).length >= E.SUB_MAX) return [];
  return q.subs ? [O.insert(SP(t, p), q.subs.length, u)] : [O.set(SP(t, p), [u])];
};
// show variant v in the grid: the shown one's notes go into the SUB, v's come out into the pattern
E.showVariant = (s, t, p, k, v) => {
  const q = s.tracks[t].patterns[p], u = q.subs && q.subs[k]; if (!u || TYPES.of(u).own || !u.vars[v] || v === (u.sel || 0)) return [];
  const shown = q.notes.filter(n => E.subInside(u, n)), rest = q.notes.filter(n => !E.subInside(u, n));
  return [O.set(NP(t, p), rest.concat(u.vars[v].notes.map(n => fromVar(u, n)))), O.set(SP(t, p).concat(k, 'vars', u.sel || 0, 'notes'), shown.map(n => toVar(u, n))), O.set(SP(t, p).concat(k, 'vars', v, 'notes'), []), O.set(SP(t, p).concat(k, 'sel'), v)];
};
// a variant after the shown one, empty (or a copy of the shown one), shown
E.addVariant = (s, t, p, k, dup) => {
  const q = s.tracks[t].patterns[p], u = q.subs && q.subs[k]; if (!u || TYPES.of(u).own || u.vars.length >= E.VAR_MAX) return [];
  const at = (u.sel || 0) + 1, v = dup ? { ...(u.vars[u.sel || 0].groups ? { groups: clone(u.vars[u.sel || 0].groups) } : {}), rep: u.vars[u.sel || 0].rep || 1, notes: q.notes.filter(n => E.subInside(u, n)).map(n => toVar(u, n)) } : { rep: 1, notes: [] };
  /** @type {Op[]} */ const ops = [O.insert(SP(t, p).concat(k, 'vars'), at, v)];
  return ops.concat(E.showVariant(O.applyAll(s, ops), t, p, k, at));
};
// a variant gone (the shown one: its neighbour shown first); the last one stays
E.removeVariant = (s, t, p, k, v) => {
  const q = s.tracks[t].patterns[p], u = q.subs && q.subs[k]; if (!u || TYPES.of(u).own || !u.vars[v] || u.vars.length <= 1) return [];
  let ops = v === (u.sel || 0) ? E.showVariant(s, t, p, k, v > 0 ? v - 1 : v + 1) : [];
  const d = O.applyAll(s, ops), sel = (d.tracks[t].patterns[p].subs || [])[k].sel || 0;
  ops = ops.concat([O.remove(SP(t, p).concat(k, 'vars'), v)]);
  return sel > v ? ops.concat([O.set(SP(t, p).concat(k, 'sel'), sel - 1)]) : ops;
};
// a variant moved to another place in the chain (the shown one stays shown)
E.moveVariant = (s, t, p, k, from, to) => {
  const u = (s.tracks[t].patterns[p].subs || [])[k]; if (!u || TYPES.of(u).own || from === to || from < 0 || to < 0 || from >= u.vars.length || to >= u.vars.length) return [];
  const sel = u.sel || 0, map = (/** @type {number} */ i) => i === from ? to : from < to && i > from && i <= to ? i - 1 : from > to && i >= to && i < from ? i + 1 : i;
  return [O.move(SP(t, p).concat(k, 'vars'), from, 1, to)].concat(map(sel) !== sel ? [O.set(SP(t, p).concat(k, 'sel'), map(sel))] : []);
};
E.setRepeat = (s, t, p, k, v, rep) => { const u = (s.tracks[t].patterns[p].subs || [])[k]; if (!u || !u.vars[v]) return []; rep = Math.max(1, Math.min(E.REP_MAX, Math.round(rep))); return u.vars[v].rep === rep ? [] : [O.set(SP(t, p).concat(k, 'vars', v, 'rep'), rep)]; };
// ---- the lines and the groups of the shown variant (section 19.1). A line goes from one note to another: when the first
// PLAYS or RESTS, the second is made to PLAY or to STOP. A group plays n of its notes a pass: at RANDOM, IN TURN by place,
// or SHUFFLEd. Notes are named by where they are, [step, key].
const shownOf = (/** @type {Pattern} */ q, /** @type {number} */ k) => { const u = (q.subs || [])[k]; return u ? q.notes.filter(n => E.subInside(u, n)) : []; };
const noteAt = (/** @type {Pattern} */ q, /** @type {number} */ k, /** @type {NoteAt} */ at) => shownOf(q, k).find(n => n.s === at[0] && n.n === at[1]);
E.subLines = (q, k) => { const l = shownOf(q, k); return l.flatMap(to => (to.lines || []).flatMap(x => l.filter(n => n.id === x.from).map(from => ({ from, to, when: x.when || 'PLAYS', then: x.then || 'PLAY' })))); };
E.subGroups = (q, k) => {
  const l = shownOf(q, k), u = (q.subs || [])[k], gs = u && u.vars[u.sel || 0].groups || [];
  return [...new Set(l.map(n => n.group || 0))].filter(Boolean).sort((a, b) => a - b).map(g => ({ g, how: gs[g - 1]?.how || 'RANDOM', n: gs[g - 1]?.n || 1, notes: l.filter(n => n.group === g).sort((a, b) => (a.place || 0) - (b.place || 0) || E.noteStart(a) - E.noteStart(b)) }));
};
/** the pattern's notes with some changed: [note, its new fields (undefined takes one away)] @param {Pattern} q @param {Map<Note, Partial<Note>>} by @returns {Note[]} */
const changed = (q, by) => q.notes.map(n => { const o = by.get(n); if (!o) return n; const x = /** @type {any} */ ({ ...n, ...o }); for (const f of Object.keys(o)) if (x[f] === undefined) delete x[f]; return x; });
// a line from one note to another, or (null) none: one between two notes takes the place of the last
E.setLine = (s, t, p, k, from, to, line) => {
  if (line) { const ops = E.setSubType(s, t, p, k, 'LINKS'); if (ops.length) { const then = E.setLine(O.applyAll(s, ops), t, p, k, from, to, line); return then.length ? ops.concat(then) : []; } }
  const q = s.tracks[t].patterns[p], a = noteAt(q, k, from), b = noteAt(q, k, to); if (!a || !b) return [];
  const id = a.id || Math.max(0, ...shownOf(q, k).map(n => n.id || 0)) + 1, rest = (b.lines || []).filter(x => x.from !== id);
  if (id > 1024 || (line && rest.length >= 48) || (!line && rest.length === (b.lines || []).length)) return [];
  const lines = line ? rest.concat({ from: id, when: line.when || 'PLAYS', then: line.then || 'PLAY' }) : rest;
  // a note that always plays has no use for a line that plays it: it now waits for the line, and is itself again without one
  const told = lines.some(x => x.then !== 'STOP'), was = (b.lines || []).some(x => x.then !== 'STOP'), p1 = !b.group && told && !was && b.p !== 0 && (b.p ?? 100) >= 100 ? { p: 0 } : !told && was && b.p === 0 ? { p: 100 } : {};
  const by = new Map([[a, /** @type {Partial<Note>} */ ({ id })]]); by.set(b, { ...by.get(b), ...p1, lines: lines.length ? lines : undefined });
  return [O.set(NP(t, p), changed(q, by))];
};
E.clearLines = (s, t, p, k, to) => { const q = s.tracks[t].patterns[p], b = noteAt(q, k, to); return b && b.lines ? [O.set(NP(t, p), changed(q, new Map([[b, { lines: undefined, ...(b.p === 0 && b.lines.some(x => x.then !== 'STOP') ? { p: 100 } : {}) }]])))] : []; };
E.freeGroup = (q, k) => { const used = E.subGroups(q, k).map(x => x.g); for (let g = 1; g <= 8; ++g) if (!used.includes(g)) return g; return 0; };
// group g's way of picking, how many it picks and (notes) its members, in their order
E.setGroup = (s, t, p, k, g, o) => {
  const type = E.setSubType(s, t, p, k, 'LINKS'); if (type.length && g >= 1 && g <= 8) return type.concat(E.setGroup(O.applyAll(s, type), t, p, k, g, o));
  const q = s.tracks[t].patterns[p], u = (q.subs || [])[k]; if (!u || !(g >= 1 && g <= 8)) return [];
  const v = u.sel || 0, had = u.vars[v].groups || [], now = had[g - 1] || { how: 'RANDOM', n: 1 }, /** @type {Op[]} */ ops = [];
  const next = { how: o.how || now.how || 'RANDOM', n: Math.max(1, Math.min(64, Math.round(o.n || now.n || 1))) };
  if (!had[g - 1] || next.how !== now.how || next.n !== now.n) ops.push(O.set(SP(t, p).concat(k, 'vars', v, 'groups'), Array.from({ length: Math.max(g, had.length) }, (_, i) => i === g - 1 ? next : had[i] || { how: 'RANDOM', n: 1 })));
  if (o.notes) {
    const mine = o.notes.map(at => noteAt(q, k, at)).filter(n => !!n), by = /** @type {Map<Note, Partial<Note>>} */ (new Map());
    for (const n of shownOf(q, k)) if (n.group === g && !mine.includes(n)) by.set(n, { group: undefined, place: undefined });
    mine.forEach((n, i) => by.set(/** @type {Note} */ (n), { group: g, place: i + 1 }));
    if (by.size) ops.unshift(O.set(NP(t, p), changed(q, by)));
  }
  return ops;
};
E.ungroup = (s, t, p, k, g) => { const q = s.tracks[t].patterns[p], l = shownOf(q, k).filter(n => n.group === g); return l.length ? [O.set(NP(t, p), changed(q, new Map(l.map(n => [n, { group: undefined, place: undefined }]))))] : []; };
E.subTell = (u, notes) => TYPES.of(u).id === 'LINKS' && notes.some(n => E.subInside(u, n) && ((n.group || 0) > 0 || (n.lines || []).length > 0));
// the SUB back into plain notes: the shown variant stays, the others go, and its lines and groups with them
// (a SUB that makes its own: the notes it plays when the pattern has played `plays` times)
E.dissolveSub = (s, t, p, k, plays = 0) => { const q = s.tracks[t].patterns[p]; if (!q.subs || !q.subs[k]) return []; const y = TYPES.of(q.subs[k]);
  if (y.own) return [O.set(NP(t, p), q.notes.concat(y.notes(s, drumOf(s, t), q.subs[k], plays, s.tracks[t]).map((/** @type {Note} */ n) => M().note(n)))), q.subs.length === 1 ? O.set(SP(t, p), undefined) : O.remove(SP(t, p), k)];
  const l = shownOf(q, k).filter(n => n.id || n.lines || n.group), plain = l.length ? [O.set(NP(t, p), changed(q, new Map(l.map(n => [n, { id: undefined, lines: undefined, group: undefined, place: undefined }]))))] : [];
  return plain.concat(q.subs.length === 1 ? [O.set(SP(t, p), undefined)] : [O.remove(SP(t, p), k)]); };
// ---- a SUB's box resized or moved. The pattern's notes never move and never go: the box only decides which of them
// are the shown variant. So a box grown takes in the notes it now covers, one shrunk lets go of the ones it no longer
// covers (plain notes again), and one moved leaves the notes under its old place as plain notes and takes in the ones
// under its new place. The other variants: moved, they go with the box (they are kept from its corner); resized, each
// of their notes stays where it plays, and one the box no longer covers is dropped (where it grew, they are silent).
/** @type {(keyof SubRect)[]} */
const RECT = ['s', 'len', 'lo', 'hi'];
E.subRect = u => ({ s: u.s, len: u.len, lo: u.lo, hi: u.hi });
E.sameRect = (a, b) => RECT.every(f => a[f] === b[f]);
// where a box can be in pattern q (SUB k left out): inside the pattern and rows 0 to top, over no other SUB
/** @param {Pattern} q @param {number} k @param {SubRect} r @param {number} top */
const placeOk = (q, k, r, top) => r.len >= 1 && r.lo <= r.hi && r.lo >= 0 && r.hi <= top && E.subFits(q, r, k);
// the other variants' notes for box r, each where it plays now: [{v, notes, dropped}]
/** @param {Sub} u @param {SubRect} r */
const rebase = (u, r) => u.vars.map((x, v) => {
  if (v === (u.sel || 0) && !TYPES.of(u).own) return null; // (one that makes its own notes keeps them all)
  const notes = x.notes.map(n => Object.assign({}, n, { s: n.s + u.s - r.s, n: n.n + u.lo - r.lo })).filter(n => n.s >= 0 && n.s < r.len && n.n >= 0 && n.n <= r.hi - r.lo);
  return { v, notes, dropped: x.notes.length - notes.length };
}).filter(x => x !== null);
// how many notes of the other variants a resize to r drops
E.subDrops = (q, k, r) => { const u = (q.subs || [])[k]; return u ? rebase(u, r).reduce((a, x) => a + x.dropped, 0) : 0; };
E.resizeSub = (s, t, p, k, r, top = 127) => {
  const q = s.tracks[t].patterns[p], u = (q.subs || [])[k]; if (!u || E.sameRect(u, r) || !placeOk(q, k, r, top)) return [];
  const at = SP(t, p).concat(k), ops = RECT.filter(f => u[f] !== r[f]).map(f => O.set(at.concat(f), r[f]));
  const corner = u.s !== r.s || u.lo !== r.lo;
  if (u.life && u.life.cells) ops.push(O.set(at.concat('life'), LIFE.rebase(s, drumOf(s, t), u, r, s.tracks[t])));
  rebase(u, r).forEach(x => { if (corner || x.dropped) ops.push(O.set(at.concat('vars', x.v, 'notes'), x.notes)); });
  return ops;
};
// a SUB resized with its notes fitted to its new length, those of every variant: 'tile' repeats them along it, 'stretch' spreads them
E.refitSub = (s, t, p, k, r, top = 127, how = 'tile') => {
  const q = s.tracks[t].patterns[p], u = (q.subs || [])[k], ops = E.resizeSub(s, t, p, k, r, top); if (!u || !ops.length || r.len === u.len || TYPES.of(u).own) return ops;
  if (how === 'tile' && r.len < u.len) return ops;
  const q1 = O.applyAll(s, ops).tracks[t].patterns[p], u1 = /** @type {Sub} */ ((q1.subs || [])[k]), by = r.len / u.len;
  /** the notes of a box, counted from its first step @param {Note[]} was as they were @param {Note[]} now after the resize */
  const fit = (was, now) => how === 'stretch' ? was.filter(n => n.n >= 0 && n.n <= r.hi - r.lo).map(n => { const at = Math.min(r.len - 1, Math.max(0, Math.round(n.s * by))); return Object.assign({}, n, { s: at, l: Math.max(1, Math.min(r.len - at, Math.round((n.l || 1) * by))) }); })
    : Array.from({ length: Math.ceil(r.len / u.len) }, (_, i) => now.filter(n => n.s < u.len && n.s + i * u.len < r.len).map(n => Object.assign({}, n, { s: n.s + i * u.len, l: Math.min(n.l || 1, r.len - n.s - i * u.len) }, i ? { id: 0, lines: [] } : {}))).flat();
  const rel = (/** @type {Note[]} */ ns, /** @type {Sub} */ b) => ns.filter(n => E.subInside(b, n)).map(n => Object.assign({}, n, { s: n.s - b.s, n: n.n - r.lo }));
  const goes = (/** @type {Note} */ n) => E.subInside(u1, n) || how === 'stretch' && E.subInside(u, n) && n.n >= r.lo && n.n <= r.hi;
  ops.push(O.set(NP(t, p), q1.notes.filter(n => !goes(n)).concat(fit(rel(q.notes, u), rel(q1.notes, u1)).map(n => Object.assign(n, { s: n.s + r.s, n: n.n + r.lo })))));
  u1.vars.forEach((v, i) => { if (i !== (u1.sel || 0)) ops.push(O.set(SP(t, p).concat(k, 'vars', i, 'notes'), fit((u.vars[i].notes || []).map(n => Object.assign({}, n, { n: n.n + u.lo - r.lo })), v.notes || []))); });
  return ops;
};
E.moveSub = (s, t, p, k, to, top = 127) => {
  const q = s.tracks[t].patterns[p], u = (q.subs || [])[k]; if (!u) return [];
  const r = { s: to.s, len: u.len, lo: to.lo, hi: to.lo + u.hi - u.lo };
  if (E.sameRect(u, r) || !placeOk(q, k, r, top)) return [];
  return /** @type {(keyof SubRect)[]} */ (['s', 'lo', 'hi']).filter(f => u[f] !== r[f]).map(f => O.set(SP(t, p).concat(k, f), r[f]));
};
// the nearest box to want that SUB k can reach from where it is, an edge (or, moving, the whole box) a step at a time:
// it stops at the pattern's edges, at row top, and where another SUB is. move: want keeps the box's size
E.subReach = (q, k, want, top = 127, move = false) => {
  const u = (q.subs || [])[k]; if (!u) return null;
  /** @type {SubRect} */ let r = E.subRect(u);
  // (also: a field that moves with f, by sign times as much: the box's end stays where it is while its start moves)
  /** @param {keyof SubRect} f @param {number} to @param {keyof SubRect} [also] @param {number} [sign] */
  const walk = (f, to, also, sign = 1) => { while (r[f] !== to) { const d = to > r[f] ? 1 : -1, n = Object.assign({}, r, { [f]: r[f] + d }); if (also) n[also] += d * sign; if (!placeOk(q, k, n, top)) break; r = n; } };
  if (move) { walk('s', Math.round(want.s)); walk('lo', Math.round(want.lo), 'hi', 1); return r; }
  walk('s', Math.min(Math.round(want.s), u.s + u.len - 1), 'len', -1);
  walk('len', Math.max(1, Math.round(want.s + want.len) - r.s));
  walk('hi', Math.max(r.lo, Math.round(want.hi)));
  walk('lo', Math.min(r.hi, Math.round(want.lo)));
  return r;
};

root.S88Edits = E;
if (typeof module !== 'undefined' && module.exports) module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
