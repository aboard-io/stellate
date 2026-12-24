// STELLATE 88 core: Free-Form linear tracks (Audio & MIDI) and timeline marker commands.
// Pure command layer (zero DOM drawing): every change emits undoable Ops via S88Ops.
// Math & clip transforms live in ui/os/doc/freeform.js (S88FreeForm).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const C = window.S88C;
const O = window.S88Ops;
const E = window.S88Edits;
const A = window.S88App;
const U = /** @type {any} */ (window.S88State.U);
const FF = /** @type {any} */ (window).S88FreeForm;
const clamp = Host.clamp;

const MAX_CLIPS = 512;
const MAX_MARKERS = 512;
const MAX_NOTES = 8192;

const ffState = () => {
  if (!U.freeform) U.freeform = { clip: 0, note: -1, ruler: 'BEATS', snap: 0 };
  return U.freeform;
};

const trackIdx = (c, a) => (a.t == null ? c.t : a.t | 0);
const trackOf = (c, a) => c.s.tracks[trackIdx(c, a)];
const isFree = (c, a) => { const tr = trackOf(c, a); return !!(tr && tr.free); };
const clipsOf = tr => (tr && Array.isArray(tr.freeClips) ? tr.freeClips : []);

const findClipIndex = (tr, a) => {
  const list = clipsOf(tr);
  if (a.id != null) return list.findIndex(x => x && x.id === a.id);
  if (a.k != null) return a.k | 0;
  return clamp(ffState().clip | 0, 0, Math.max(0, list.length - 1));
};

const clipOf = (c, a) => {
  const tr = trackOf(c, a);
  if (!tr) return null;
  const i = findClipIndex(tr, a);
  return clipsOf(tr)[i] || null;
};

const byStart = (a, b) => (a.start - b.start) || String(a.id || '').localeCompare(String(b.id || ''));

const putClips = (c, t, list, pick) => {
  if (list.length > MAX_CLIPS) {
    Host.say('A free-form track holds ' + MAX_CLIPS + ' clips at most');
    return [];
  }
  const sorted = list.slice().sort(byStart);
  ffState().clip = pick ? Math.max(0, sorted.indexOf(pick)) : -1;
  return [O.set(['tracks', t, 'freeClips'], sorted)];
};

const replaceClip = (c, a, next) => {
  const t = trackIdx(c, a), tr = c.s.tracks[t];
  if (!tr || !next) return [];
  const list = clipsOf(tr).slice();
  const i = findClipIndex(tr, a);
  if (i < 0 || i >= list.length || O.equal(list[i], next)) return [];
  list[i] = next;
  return putClips(c, t, list, next);
};

const CLIP_SETTINGS = {
  name: 'text',
  color: 'color',
  start: [0, 1e6],
  dur: [0.001, 1e6],
  offset: [0, 1e6],
  rate: [0.0625, 16],
  pitchSemi: [-48, 48],
  gainDb: [-60, 24],
  fadeIn: [0, 1e6],
  fadeOut: [0, 1e6],
  fadeCurve: 'curve',
  loop: [0, 1],
  mute: [0, 1],
  media: [0, 0x7FFFFFFF],
  warpPts: 'warp',
  notes: 'notes',
  cc: 'cc',
};

const applyClipSettings = (clip, patch) => {
  const o = { ...clip };
  for (const k of Object.keys(patch || {})) {
    const rule = CLIP_SETTINGS[k];
    if (!rule) throw new Error('a free-form clip has no ' + k);
    if (Array.isArray(rule)) o[k] = clamp(Number(patch[k]) || 0, rule[0], rule[1]);
    else if (rule === 'text') o[k] = String(patch[k] || '').slice(0, 40);
    else if (rule === 'color') o[k] = String(patch[k] || '').slice(0, 16);
    else if (rule === 'curve') o[k] = FF.FADE_CURVES.includes(patch[k]) ? patch[k] : 'EQUAL';
    else if (rule === 'warp') o[k] = FF.normalizeWarpPts(patch[k]);
    else if (rule === 'notes' || rule === 'cc') o[k] = Array.isArray(patch[k]) ? patch[k] : [];
  }
  return FF.tidyClip(o);
};

const whyNotFree = (c, a) => {
  const tr = trackOf(c, a);
  if (!tr) return 'No such track';
  return tr.free ? '' : 'This track is not a free-form track';
};

const whyNotClip = (c, a) => {
  const why = whyNotFree(c, a);
  if (why) return why;
  return clipOf(c, a) ? '' : 'Select a free-form clip first';
};

const baseClip = {
  writes: ['tracks.*.freeClips'],
  whyNot: whyNotClip,
  gen: () => null,
};

const tidyNote = raw => ({
  t: Math.max(0, Number(raw && raw.t) || 0),
  dur: Math.max(0.001, Number(raw && raw.dur) || 0.25),
  pitch: clamp(Math.round(Number(raw && raw.pitch) || 60), 0, 127),
  vel: clamp(Math.round(Number(raw && raw.vel) || 100), 1, 127),
  chan: clamp(Math.round(Number(raw && raw.chan) || 0), 0, 15),
  bend: clamp(Number(raw && raw.bend) || 0, -8192, 8191),
});

C.defs('freeform', [
  {
    id: 'track.addFree',
    args: { freeKind: 'str?', timeBase: 'str?', fps: 'num?', name: 'str?' },
    writes: ['tracks', 'scenes.*.pats', 'sections.*.pc'],
    requires: ['tracks.room'],
    label: (c, a) => 'ADD FREE ' + (a.freeKind === 'AUDIO' ? 'AUDIO' : 'MIDI') + ' TRACK',
    icon: (c, a) => (a.freeKind === 'AUDIO' ? 'mAUDIO' : 'mPOLY'),
    tip: 'Add a free-form linear track that runs continuously alongside session tracks',
    whyNot: () => 'The song has all ' + A.maxTracks() + ' tracks. Remove one first',
    gen: (c, r) => ({ freeKind: r() < 0.5 ? 'MIDI' : 'AUDIO', timeBase: FF.TIME_BASES[Math.floor(r() * FF.TIME_BASES.length)] }),
    run: (c, a) => {
      const s = c.s, n = s.tracks.length;
      if (n >= A.maxTracks()) return [];
      const freeKind = a.freeKind === 'AUDIO' ? 'AUDIO' : 'MIDI';
      const timeBase = FF.TIME_BASES.includes(a.timeBase) ? a.timeBase : (freeKind === 'AUDIO' ? 'BEATS' : 'SECONDS');
      const fps = clamp(Number(a.fps) || 30, 23.976, 60);
      const name = String(a.name || (freeKind === 'AUDIO' ? 'FREE AUD ' : 'FREE MIDI ') + (n + 1)).slice(0, 24);
      const extra = {
        name,
        mode: freeKind === 'AUDIO' ? 4 : 0,
        follow: 'OFF',
        free: 1,
        freeKind,
        timeBase,
        fps,
        autoMode: 'READ',
        freeClips: [],
        vca: 0,
        sendPre: [0, 0, 0],
        ...(freeKind === 'AUDIO' ? { clips: [] } : {}),
      };
      const baseOps = E.addTrack(s, extra).map(x =>
        (x.op === 'set' && x.path[0] === 'scenes' && x.path[2] === 'pats'
          ? O.set(x.path, x.value.slice(0, -1).concat(-1))
          : x)
      );
      const pcOps = (s.sections || [])
        .map((sec, k) => (Array.isArray(sec.pc) && sec.pc.length === n ? O.set(['sections', k, 'pc'], sec.pc.concat([-1])) : null))
        .filter(Boolean);
      U.track = n;
      ffState().clip = 0;
      return baseOps.concat(pcOps);
    },
  },
  {
    id: 'track.setTimeBase',
    args: { t: 'int?', timeBase: 'str', fps: 'num?', convert: 'bool?' },
    writes: ['tracks.*.timeBase', 'tracks.*.fps', 'tracks.*.freeClips'],
    when: (c, a) => !!trackOf(c, a) && FF.TIME_BASES.includes(a.timeBase),
    whyNot: (c, a) => (!trackOf(c, a) ? 'No such track' : 'Timebase must be SECONDS, BEATS or SMPTE'),
    label: 'SET TIMEBASE',
    icon: 'metro',
    tip: 'Switch a track timebase between SECONDS, BEATS, and SMPTE (optionally converting clip positions)',
    gen: () => null,
    run: (c, a) => {
      const t = trackIdx(c, a), tr = c.s.tracks[t];
      const oldTB = tr.timeBase || 'SECONDS';
      const nextTB = a.timeBase;
      const ops = [O.set(['tracks', t, 'timeBase'], nextTB)];
      if (a.fps != null) ops.push(O.set(['tracks', t, 'fps'], clamp(Number(a.fps) || 30, 23.976, 60)));
      if (a.convert !== false && tr.free && Array.isArray(tr.freeClips) && tr.freeClips.length && oldTB !== nextTB) {
        const nextClips = tr.freeClips.map(cl => FF.convertClipTimeBase(cl, oldTB, nextTB, c.s));
        ops.push(O.set(['tracks', t, 'freeClips'], nextClips));
      }
      return ops;
    },
  },
  {
    id: 'track.autoMode',
    args: { t: 'int?', autoMode: 'str' },
    writes: ['tracks.*.autoMode'],
    when: (c, a) => !!trackOf(c, a) && FF.AUTO_MODES.includes(a.autoMode),
    whyNot: (c, a) => (!trackOf(c, a) ? 'No such track' : 'Mode must be READ, TOUCH, LATCH or WRITE'),
    label: 'AUTOMATION MODE',
    icon: 'follow',
    tip: 'Set a track automation mode: READ, TOUCH, LATCH, or WRITE',
    gen: () => null,
    run: (c, a) => [O.set(['tracks', trackIdx(c, a), 'autoMode'], a.autoMode)],
  },
  {
    id: 'free.clipAdd',
    args: { t: 'int?', clip: 'obj' },
    writes: ['tracks.*.freeClips'],
    when: (c, a) => isFree(c, a) && !!a.clip && clipsOf(trackOf(c, a)).length < MAX_CLIPS,
    whyNot: (c, a) => whyNotFree(c, a) || ('A free-form track holds ' + MAX_CLIPS + ' clips at most'),
    label: 'ADD FREE CLIP',
    icon: 'plus',
    tip: 'Add a continuous free-form MIDI or Audio clip at any floating-point position',
    gen: () => null,
    run: (c, a) => {
      const t = trackIdx(c, a), tr = c.s.tracks[t];
      const next = FF.tidyClip(a.clip);
      return putClips(c, t, clipsOf(tr).concat([next]), next);
    },
  },
  {
    id: 'free.clipMove',
    args: { t: 'int?', k: 'int?', id: 'str?', start: 'num', was: 'obj?' },
    ...baseClip,
    when: (c, a) => isFree(c, a) && !!(a.was || clipOf(c, a)),
    label: 'MOVE FREE CLIP',
    icon: 'hand',
    tip: 'Move a free-form clip to any floating-point position without grid quantization',
    run: (c, a) => {
      const base = a.was || clipOf(c, a);
      return replaceClip(c, a, FF.moveClip(base, a.start));
    },
  },
  {
    id: 'free.clipResize',
    args: { t: 'int?', k: 'int?', id: 'str?', start: 'num?', dur: 'num?', offset: 'num?', was: 'obj?' },
    ...baseClip,
    when: (c, a) => isFree(c, a) && !!(a.was || clipOf(c, a)),
    label: 'RESIZE FREE CLIP',
    icon: 'ruler',
    tip: 'Resize or trim a free-form clip non-destructively (start, dur, offset)',
    run: (c, a) => {
      const base = a.was || clipOf(c, a);
      return replaceClip(c, a, FF.resizeClip(base, a.start, a.dur, a.offset));
    },
  },
  {
    id: 'free.clipSplit',
    args: { t: 'int?', k: 'int?', id: 'str?', at: 'num' },
    ...baseClip,
    when: (c, a) => isFree(c, a) && !!clipOf(c, a),
    label: 'SPLIT FREE CLIP',
    icon: 'del',
    tip: 'Split a free-form clip at any floating-point time position',
    run: (c, a) => {
      const t = trackIdx(c, a), tr = c.s.tracks[t], cl = clipOf(c, a);
      const parts = FF.splitClip(cl, a.at);
      if (parts.length < 2) {
        Host.say('Split point must lie inside the clip');
        return [];
      }
      const next = clipsOf(tr).filter(x => x !== cl).concat(parts);
      return putClips(c, t, next, parts[1]);
    },
  },
  {
    id: 'free.clipSet',
    args: { t: 'int?', k: 'int?', id: 'str?', set: 'obj' },
    ...baseClip,
    when: (c, a) => isFree(c, a) && !!clipOf(c, a) && !!a.set && Object.keys(a.set).every(k => CLIP_SETTINGS[k]),
    label: 'EDIT FREE CLIP',
    noIcon: 'settings',
    tip: 'Update clip properties: gainDb, fadeIn, fadeOut, fadeCurve, rate, pitchSemi, loop, mute, name, color, media',
    run: (c, a) => replaceClip(c, a, applyClipSettings(clipOf(c, a), a.set)),
  },
  {
    id: 'free.clipRemove',
    args: { t: 'int?', k: 'int?', id: 'str?' },
    ...baseClip,
    when: (c, a) => isFree(c, a) && !!clipOf(c, a),
    label: 'REMOVE FREE CLIP',
    icon: 'trash',
    tip: 'Remove a free-form clip from the track',
    run: (c, a) => {
      const t = trackIdx(c, a), tr = c.s.tracks[t], i = findClipIndex(tr, a);
      const list = clipsOf(tr).filter((_, idx) => idx !== i);
      return putClips(c, t, list, null);
    },
  },
  {
    id: 'free.clipWarp',
    args: { t: 'int?', k: 'int?', id: 'str?', warpPts: 'list' },
    ...baseClip,
    when: (c, a) => isFree(c, a) && !!clipOf(c, a) && Array.isArray(a.warpPts),
    label: 'WARP FREE CLIP',
    icon: 'pin',
    tip: 'Set piecewise-linear warp markers [[src, dst], ...] on a free-form clip',
    run: (c, a) => replaceClip(c, a, FF.tidyClip({ ...clipOf(c, a), warpPts: FF.normalizeWarpPts(a.warpPts) })),
  },
  {
    id: 'free.noteAdd',
    args: { t: 'int?', k: 'int?', id: 'str?', note: 'obj' },
    ...baseClip,
    when: (c, a) => {
      const cl = clipOf(c, a);
      return isFree(c, a) && !!cl && !!a.note && (cl.notes || []).length < MAX_NOTES;
    },
    label: 'ADD FREE NOTE',
    icon: 'plus',
    tip: 'Add a continuous floating-point MIDI note to a free-form clip',
    run: (c, a) => {
      const cl = clipOf(c, a), n = tidyNote(a.note);
      const notes = (cl.notes || []).concat([n]).sort((p, q) => (p.t - q.t) || (p.pitch - q.pitch));
      ffState().note = notes.indexOf(n);
      return replaceClip(c, a, FF.tidyClip({ ...cl, notes }));
    },
  },
  {
    id: 'free.noteEdit',
    args: { t: 'int?', k: 'int?', id: 'str?', i: 'int', note: 'obj' },
    ...baseClip,
    when: (c, a) => {
      const cl = clipOf(c, a);
      return isFree(c, a) && !!cl && !!(cl.notes && cl.notes[a.i]) && !!a.note;
    },
    label: 'EDIT FREE NOTE',
    icon: 'hand',
    tip: 'Edit timing, duration, pitch, velocity, channel, or bend of a free-form MIDI note',
    run: (c, a) => {
      const cl = clipOf(c, a);
      const notes = cl.notes.slice();
      const updated = tidyNote({ ...notes[a.i], ...a.note });
      notes[a.i] = updated;
      notes.sort((p, q) => (p.t - q.t) || (p.pitch - q.pitch));
      ffState().note = notes.indexOf(updated);
      return replaceClip(c, a, FF.tidyClip({ ...cl, notes }));
    },
  },
  {
    id: 'free.noteRemove',
    args: { t: 'int?', k: 'int?', id: 'str?', i: 'int' },
    ...baseClip,
    when: (c, a) => {
      const cl = clipOf(c, a);
      return isFree(c, a) && !!cl && !!(cl.notes && cl.notes[a.i]);
    },
    label: 'REMOVE FREE NOTE',
    icon: 'trash',
    tip: 'Delete a note from a free-form MIDI clip',
    run: (c, a) => {
      const cl = clipOf(c, a);
      const notes = cl.notes.filter((_, idx) => idx !== a.i);
      ffState().note = -1;
      return replaceClip(c, a, FF.tidyClip({ ...cl, notes }));
    },
  },
  {
    id: 'marker.add',
    args: { id: 'str?', name: 'str?', timeBase: 'str?', at: 'num', color: 'str?' },
    writes: ['markers'],
    when: c => (c.s.markers || []).length < MAX_MARKERS,
    whyNot: () => 'A song holds ' + MAX_MARKERS + ' markers at most',
    label: 'ADD MARKER',
    icon: 'pin',
    tip: 'Place a named marker on the timeline in SECONDS, BEATS, or SMPTE',
    gen: (c, r) => ({ name: 'M' + Math.floor(r() * 99), timeBase: 'BEATS', at: +(r() * 16).toFixed(2) }),
    run: (c, a) => {
      const list = Array.isArray(c.s.markers) ? c.s.markers.slice() : [];
      const mk = FF.makeMarker({ id: a.id, name: a.name || ('M' + (list.length + 1)), timeBase: a.timeBase || ffState().ruler || 'BEATS', at: a.at, color: a.color });
      if (list.some(x => x && x.id === mk.id)) mk.id = FF.newId('mk');
      list.push(mk);
      list.sort((p, q) => FF.markerToSeconds(p, c.s) - FF.markerToSeconds(q, c.s));
      return [O.set(['markers'], list)];
    },
  },
  {
    id: 'marker.remove',
    args: { id: 'str?', index: 'int?' },
    writes: ['markers'],
    when: (c, a) => {
      const list = c.s.markers || [];
      if (a.id != null) return list.some(x => x && x.id === a.id);
      return a.index != null && a.index >= 0 && a.index < list.length;
    },
    whyNot: () => 'No matching marker to remove',
    label: 'REMOVE MARKER',
    icon: 'trash',
    tip: 'Remove a marker from the song timeline',
    gen: () => null,
    run: (c, a) => {
      const list = (c.s.markers || []).filter((x, i) => (a.id != null ? x.id !== a.id : i !== a.index));
      return [O.set(['markers'], list)];
    },
  },
]);
})();
