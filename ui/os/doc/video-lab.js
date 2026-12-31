// Picture settings in song units. A numeric row holds low, high, default and integer flag.
// Choice rows start with their default. Empty rows hold free text.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @returns {PictureSpec[string]} @param {number} low @param {number} high @param {number} value */
const range = (low, high, value = low, integer = false) => [low, high, value, integer];
const unit = range(0, 1), full = range(0, 1, 1), half = range(0, 1, .5);
const signed = range(-1, 1, 0), turn = range(-360, 360, 0), bit = range(0, 1, 0, true);
const center = { x: half, y: half }, shift = { dx: signed, dy: signed };
const mirrors = { mirrorX: bit, mirrorY: bit }, signal = range(0, 3, 0, true);
const color = range(0, 0xffffff, 0, true), white = range(0, 0xffffff, 0xffffff, true);
const size = range(.01, 16, 1), period = range(1/64, 64, 1);
const trackIndex = range(-1, 65535, -1, true);
const words = {
  ...center, text: [], lyrics: trackIndex, face: [], size: range(.001, 2, .12),
  spacing: signed, outline: unit, color: white, stroke: color,
  path: ['line', 'arc', 'circle', 'wave'], bend: signed,
  unit: ['all', 'letter', 'word'], period, stagger: signed,
};
/** @type {Record<string, PictureSpec>} */
const kinds = {
  feedback: { ...center, ...shift, turn, zoom: range(.1, 4, 1.01), decay: half, drift: signed },
  kaleidoscope: { ...center, ...mirrors, sectors: range(1, 64, 6, true), angle: turn },
  warp: { ...center, wave: unit, frequency: range(.1, 80, 4), lens: signed,
    twirl: signed, flow: unit, displacement: signed, signal },
  color: { hue: turn, curve: range(.1, 5, 1), gradient: unit, dark: color, light: white,
    cycle: signed, steps: range(2, 256, 256, true), solarize: full, invert: full },
  key: { ...center, signal, cutoff: half, softness: unit, invert: bit, radius: range(0, 2, 1) },
  echo: { trails: half, freeze: bit, stutter: bit, period, slit: unit, direction: turn },
  analog: { scan: half, tear: unit, noise: unit, tape: unit, pixel: range(1, 128, 1, true) },
  edge: { amount: half, threshold: unit, glow: unit, radius: range(0, 32, 2) },
  tile: { ...shift, ...mirrors, turn, columns: range(1, 32, 2, true), rows: range(1, 32, 2, true) },
  words,
  paint: { ...center, size, sheet: range(0, 65535, 0, true), first: range(0, 65535, 0, true), period },
};
const layer = {
  name: [], mute: bit, solo: bit, opacity: full, blend: ['over', 'add', 'screen', 'multiply', 'difference'],
  x: range(-2, 3, .5), y: range(-2, 3, .5), size, turn,
};
const beat = range(0, 1e7);
const clip = { source: [], at: beat, len: range(1/1024, 1e7, 4), offset: range(-1e7, 1e7, 0),
  rate: range(1/256, 256, 1), loop: beat, fadeIn: beat, fadeOut: beat, inElapsed: beat, outElapsed: beat };
const socket = { source: [], mode: ['mix', 'key'], level: full, cutoff: half, softness: unit };
const insert = { on: range(0, 1, 1, true), wet: full, cross: range(0, Number.MAX_SAFE_INTEGER, 0, true) };
const route = { target: [], by: ['beat', 'lfo', 'envelope', 'level', 'band', 'note'],
  track: trackIndex, index: range(0, 127, 0, true), depth: signed };
/** @param {PictureSpec} spec */
function defaults(spec) {
  return Object.fromEntries(Object.entries(spec).map(([key, row]) =>
    [key, typeof row[0] === 'number' ? row[2] : row[0] ?? '']));
}
/** @param {object} item @param {PictureSpec} spec @param {string[]} [other] */
function fields(item, spec, other = []) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  if (Object.keys(item).some(k => !Object.hasOwn(spec, k) && !other.includes(k))) return false;
  return Object.entries(spec).every(([key, row]) => {
    const v = Reflect.get(item, key);
    if (typeof row[0] === 'number') return Number.isFinite(v) && v >= row[0] && v <= row[1]
      && (!row[3] || Number.isInteger(v));
    return typeof v === 'string' && (row.length ? row.some(x => x === v) : v.length <= 4096);
  });
}
/** @param {PictureTrack} t @param {string} address @returns {PictureControl | null} */
function control(t, address) {
  const prefix = 'vid.lab.' + t.id + '.';
  if (typeof address !== 'string' || !address.startsWith(prefix)) return null;
  const path = address.slice(prefix.length).split('.');
  const key = path.pop() || '';
  /** @param {object} owner @param {PictureSpec} spec */
  const found = (owner, spec) => {
    const row = spec[key];
    return row && Object.hasOwn(spec, key) ? { owner, key, spec: row } : null;
  };
  if (!path.length) return found(t, layer);
  const [kind, id = ''] = path;
  if (!/^(0|[1-9]\d*)$/.test(id)) return null;
  if (kind === 'clip') {
    const c = t.clips.find(x => x.id === +id);
    if (c && path.length === 2) return found(c, clip);
    if (c?.words && path.length === 3 && path[2] === 'words') return found(c.words, words);
  }
  if (path.length !== 2) return null;
  const input = t.signals[+id];
  if (kind === 'signal' && input) return found(input, socket);
  const s = kind === 'stage' && t.stages.find(x => x.id === +id);
  return s ? found(s, insert) || found(s, kinds[s.kind] ?? {}) : null;
}
const media = /^(?:film|words|(?:camera|scope|synth|paint):\d+|clip:(?:own:[\da-f]{16}|[\w.-]+)|photo:[^/\\]+)$/;
/** @param {PictureLab} lab @param {number} count */
function check(lab, count) {
  if (!Number.isSafeInteger(lab.next) || lab.next < 1) return false;
  const ids = new Set();
  /** @param {number} id */
  const fresh = id => {
    if (!Number.isSafeInteger(id) || id <= 0 || id >= lab.next || ids.has(id)) return false;
    ids.add(id);
    return true;
  };
  return Array.from(lab.tracks).every(t => {
    if (!fields(t, layer, ['id','clips','stages','signals','routes']) || !fresh(t.id)
        || ![t.clips,t.stages,t.signals,t.routes].every(Array.isArray)
        || t.signals.length > 4 || t.stages.length > 8) return false;
    for (const s of t.signals) {
      if (!fields(s, socket) || s.source === 'words') return false;
      if (!['self','feedback',''].includes(s.source) && !media.test(s.source)
          && !lab.tracks.some(o => o?.id !== t.id && s.source === 'track:' + o?.id)) return false;
    }
    for (const c of t.clips) {
      if (!fields(c, clip, ['id','warp','words']) || !fresh(c.id) || !media.test(c.source)
          || c.inElapsed > c.fadeIn || c.outElapsed > c.fadeOut || !Array.isArray(c.warp)) return false;
      if (c.source === 'words' ? !c.words || !fields(c.words, words) || Number(c.words.lyrics) >= count
          : c.words !== undefined) return false;
      let x = 0, y = 0;
      for (const pair of c.warp) {
        if (!Array.isArray(pair) || pair.length !== 2 || !Number.isFinite(pair[0]) || !Number.isFinite(pair[1])
            || pair[0] <= x || pair[0] > c.len || pair[1] <= y || pair[1] > 1e7) return false;
        [x, y] = pair;
      }
    }
    const earlier = new Set([0]);
    for (const s of t.stages) {
      if (!s || !fresh(s.id) || typeof s.kind !== 'string' || !Object.hasOwn(kinds, s.kind)
          || !fields(s, { ...insert, ...kinds[s.kind] }, ['kind','id']) || !earlier.has(s.cross)
          || (s.kind === 'words' && Number(s.lyrics) >= count)) return false;
      earlier.add(s.id);
    }
    return Array.from(t.routes).every(r => {
      if (!fields(r, route) || r.track >= count) return false;
      const dest = control(t, r.target);
      return dest && dest.key !== 'cross' && typeof dest.spec[0] === 'number';
    });
  });
}
/** @param {unknown} lab @param {number} count @returns {lab is PictureLab} */
function valid(lab, count) {
  if (!lab || typeof lab !== 'object' || !('tracks' in lab)
      || !('next' in lab) || !('shape' in lab) || !Array.isArray(lab.tracks)
      || typeof lab.next !== 'number' || typeof lab.shape !== 'string') return false;
  return fields(lab, { shape: ['wide', 'tall', 'square'] }, ['next','tracks'])
    && check({ tracks:lab.tracks, next:lab.next, shape:lab.shape }, count);
}
/** @param {PictureLab} lab @param {(index:number)=>number} map */
function remap(lab, map) {
  const next = root.S88Ops.clone(lab);
  for (const t of next.tracks) {
    t.routes = t.routes.filter(r => r.track < 0 || (r.track = map(r.track)) >= 0);
    for (const w of [...t.stages, ...t.clips.map(c => c.words)]) {
      if (w && Number(w.lyrics) >= 0) w.lyrics = map(Number(w.lyrics));
    }
  }
  return next;
}
// Anchors measure distance from the clip start, before rate and loop.
// Beyond the last anchor the clock resumes at unit slope.
/** @param {PictureClip} c @param {number} local */
function distance(c, local) {
  let x = 0, y = 0;
  for (const [a,b] of c.warp) {
    if (local <= a) return y + (local-x)*(b-y)/(a-x);
    x = a; y = b;
  }
  return y + local - x;
}
/** @param {PictureClip} c @param {number} local */
function sourceBeat(c, local) {
  const value = c.offset + c.rate * distance(c, local);
  return c.loop ? ((value % c.loop) + c.loop) % c.loop : value;
}
// Elapsed beats let an edit cut through a ramp without changing its slope.
/** @param {PictureClip} c @param {number} local */
function opacity(c, local) {
  if (local < 0 || local >= c.len) return 0;
  const head = c.fadeIn ? (local + c.inElapsed) / c.fadeIn : 1;
  const tail = c.fadeOut ? (c.len - local + c.outElapsed) / c.fadeOut : 1;
  return Math.min(1, head, tail);
}
/** @param {PictureClip} c @param {number} from @param {number} to */
function cut(c, from, to) {
  const start = distance(c, from);
  /** @type {[number,number][]} */
  const warp = [];
  if (from < 0 && c.warp.length) warp.push([-from, -start]);
  for (const [x,y] of c.warp) {
    if (x <= from) continue;
    if (x > to) {
      warp.push([to-from, distance(c,to)-start]);
      break;
    }
    warp.push([x-from, y-start]);
  }
  const len = to-from;
  const head = Math.max(0, c.inElapsed + from);
  const tail = Math.max(0, c.outElapsed + (c.len - to));
  return { ...c, at: c.at + from, len, offset: c.offset + start*c.rate, warp,
    ...(c.words && {words: {...c.words}}),
    fadeIn: head < c.fadeIn ? c.fadeIn : 0, inElapsed: head < c.fadeIn ? head : 0,
    fadeOut: tail < c.fadeOut ? c.fadeOut : 0, outElapsed: tail < c.fadeOut ? tail : 0 };
}
const api = { kinds, defaults, control, valid, remap, sourceBeat, opacity, cut };
root.S88VideoLab = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
