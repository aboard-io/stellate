// A song as SPL, both ways. write(song) gives a script anyone can read and edit: the tempo and key, the chords, the
// scenes and their order, a track's notes a line a bar, then the sounds, each as what differs from an empty one. The
// script ends in song.put, whose value build(data) makes a whole song again (the machine and the Studio both have it).
//   a note       [step, pitch, length, velocity, {more}]: "D2" or a number; on a drum track "KICK", "SNARE" ... or a pad's
//                number. What is left off the end is 1 step long at 100
//   a scene      the pattern each track plays, by its place (0 the first), -1 for a rest
//   a clip       of a recording the program comes with: recording: "to-the-river", its name (recordings.js), for its number
// The songs the machine comes with are kept this way (ui/spl/songs), and any song can be. Defines window.S88SongSpl.
(function () {
'use strict';
const M = window.S88, S = window.S88Schema, O = window.S88Ops, E = window.S88Edits;
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const PADS = ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN HAT', 'TOM', 'RIM', 'BELL'];
/** @type {Record<string, number>} */
const MODES = { POLY: 0, MONO: 1, DRUMS: 3, AUDIO: 4 };
/** @param {unknown} v @returns {v is object} */
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
/** @param {object} o @param {string} k @returns {unknown} */
const get = (o, k) => Reflect.get(o, k);
/** @param {object} o @param {string} k @param {unknown} v */
const set = (o, k, v) => { Reflect.set(o, k, v); };
/** @param {unknown} a @param {unknown} b @returns {boolean} */
const same = (a, b) => {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!isObj(a) || !isObj(b)) return false;
  const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(q => q in b && same(get(a, q), get(b, q)));
};
const clone = O.clone;

// ---- the defaults: what a song that leaves a field out is taken to mean (schema.js), so leaving it out loses nothing
const opBase = () => M.op({});
/** @param {number} i @returns {Lfo} */
const lfoBase = i => M.patch({}).lfo[i] || { shape: 0, rate: 50, phase: 0, div: 0, delay: 0, retrig: 1, uni: 0, depth: 100, glide: 0, steps: [], table: 'LFO SHAPES', pos: 0, posY: 0, posZ: 0 };
const routeBase = () => M.route({});
const patchBase = () => { const p = M.patch({}); Reflect.deleteProperty(p, 'ops'); Reflect.deleteProperty(p, 'lfo'); Reflect.deleteProperty(p, 'mod'); return p; };
/** the sound of a new track: one oscillator, a saw */
const startPatch = () => { const p = M.patch({}); const op0 = p.ops?.[0]; if (op0) { op0.type = 'OSC'; op0.wave = 2; } return p; };
/** @param {number} i @param {number} mode */
const trackBase = (i, mode) => { const t = M.newTrack(i, { mode }); Reflect.deleteProperty(t, 'patch'); Reflect.deleteProperty(t, 'kit'); Reflect.deleteProperty(t, 'patterns'); return t; };
const songBase = () => ({ swing: 50, swingDiv: 16, key: 0, scale: 'MINOR', master: 85, perform: { smooth: 'STEP' }, tables: [], curScene: 0 });

/** what of v differs from its default d, a map field by field @param {object} v @param {object} d @returns {object} */
const less = (v, d) => {
  const out = {};
  for (const k of Object.keys(v)) {
    const vk = get(v, k), dk = get(d, k);
    if (vk === undefined || (k in d && same(vk, dk))) continue;
    set(out, k, isObj(vk) && isObj(dk) ? less(vk, dk) : vk);
  }
  return out;
};
/** the default with what is given over it, a map field by field
 * @template {object} D @template {object} V
 * @param {D} d @param {V} v @returns {D & V} */
const more = (d, v) => {
  /** @type {D & V} */
  const out = Object.assign(clone(d), clone(v));
  for (const k of Object.keys(v)) {
    const vk = get(v, k), dk = get(d, k);
    if (isObj(vk) && isObj(dk)) set(out, k, more(dk, vk));
  }
  return out;
};
/** a list with each item as its difference, the plain ones at its end left off @param {readonly object[]} list @param {(i: number) => object} base @param {number} least @returns {object[]} */
const lessList = (list, base, least) => {
  const out = list.map((x, i) => less(x, base(i)));
  while (out.length && (list.length <= least) && !Object.keys(out[out.length - 1] || {}).length) out.pop();
  return out;
};
/** @template {object} T @param {unknown} list @param {(i: number) => T} base @param {number} least @returns {T[]} */
const moreList = (list, base, least) => {
  const out = (Array.isArray(list) ? list : []).map((x, i) => more(base(i), isObj(x) ? x : {}));
  while (out.length < least) out.push(base(out.length));
  return out;
};

// ---- a sound
/** @param {Patch} p @returns {object} */
const lessPatch = p => {
  const { ops, lfo, mod, ...rest } = p, out = less(rest, patchBase());
  const o = lessList(ops || [], opBase, 4), l = lessList(lfo || [], lfoBase, 4), m = lessList(mod || [], routeBase, 6);
  if (o.length) set(out, 'ops', o); if (l.length) set(out, 'lfo', l); if (m.length) set(out, 'mod', m);
  return out;
};
/** @param {unknown} p @returns {Patch} */
const morePatch = p => {
  const src = isObj(p) ? p : {};
  const ops = get(src, 'ops'), lfo = get(src, 'lfo'), mod = get(src, 'mod');
  const rest = Object.fromEntries(Object.entries(src).filter(([k]) => k !== 'ops' && k !== 'lfo' && k !== 'mod'));
  const out = more(patchBase(), rest);
  if (out.instrument) {
    if (ops !== undefined || 'algo' in src) throw Error('An instrument cannot also have an operator graph');
    Reflect.deleteProperty(out, 'algo');
  }
  else out.ops = moreList(ops, opBase, 4);
  out.lfo = moreList(lfo, lfoBase, 4); out.mod = moreList(mod, routeBase, 6);
  return out;
};

const PLUGIN_DEFAULT_MACROS = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
/** concise SPL representation of a hosted plugin descriptor: keeps stateRef/macroMap/frozenHash, drops inline binary/base64 state blobs @param {unknown} p @returns {object} */
const slimPlugin = p => {
  if (!isObj(p)) return {};
  const out = {};
  for (const k of Object.keys(p)) {
    if (k === 'stateBlob' || k === 'stateData') continue;
    const v = get(p, k);
    if (v === undefined || v === '') continue;
    if (k === 'macros' && Array.isArray(v) && same(v, PLUGIN_DEFAULT_MACROS)) continue;
    if (k === 'macroNames' && Array.isArray(v) && v.every((x, i) => !x || x === 'Macro ' + (i + 1))) continue;
    if (k === 'macroMap' && Array.isArray(v) && !v.some(Boolean)) continue;
    if (k === 'frozenMediaId' && v === 0) continue;
    if (k === 'preferFreeze' && v === 0) continue;
    if (k === 'latencySamples' && v === 0) continue;
    if (k === 'bypass' && v === 0) continue;
    set(out, k, v);
  }
  return out;
};
// ---- a clip or a comp's lane that plays a recording the program comes with: by its name in the text, by its number in the song
const R = window.S88Recordings;
/** @param {object} t @param {(c: unknown) => unknown} f @returns {object} */
const every = (t, f) => {
  const clips = get(t, 'clips'), comps = get(t, 'comps');
  return {
    ...t,
    ...(Array.isArray(clips) ? { clips: clips.map(f) } : {}),
    ...(Array.isArray(comps) ? { comps: comps.map(k => {
      if (!isObj(k)) return k;
      const lanes = get(k, 'lanes');
      return { ...k, lanes: Array.isArray(lanes) ? lanes.map(f) : [] };
    }) } : {}),
  };
};
/** @param {unknown} c @returns {unknown} */
const byName = c => {
  if (!isObj(c)) return c;
  const media = get(c, 'media');
  if (typeof media !== 'number') return c;
  const r = R.of(media);
  if (!r) return c;
  const rest = Object.fromEntries(Object.entries(c).filter(([k]) => k !== 'media'));
  return { recording: r.name, ...rest };
};
/** @param {unknown} c @returns {unknown} */
const byNumber = c => {
  if (!isObj(c)) return c;
  const recording = get(c, 'recording');
  if (recording == null) return c;
  const r = R.named(String(recording));
  if (!r) throw new Error('No recording is called "' + String(recording) + '". There is ' + R.list.map(x => x.name).join(', '));
  const rest = Object.fromEntries(Object.entries(c).filter(([k]) => k !== 'recording'));
  return { media: r.id, ...rest };
};

// ---- a note as a row
/** @param {number} n */
const pitchName = n => (NAMES[n % 12] || 'C') + (Math.floor(n / 12) - 1);
/** @param {Note} x @param {string} kind */
const row = (x, kind) => {
  const { s, n, l, v, ...rest } = x, extra = less(rest, M.note({}));
  const at = kind === 'drums' ? PADS[n] || n : kind === 'pitch' && Number.isInteger(n) && n >= 12 ? pitchName(n) : n;
  /** @type {unknown[]} */
  const r = [s, at, l == null ? 1 : l, v == null ? 100 : v];
  if (Object.keys(extra).length) r.push(extra);
  else { if (r[3] === 100) { r.pop(); if (r[2] === 1) r.pop(); } }
  return r;
};
/** @param {unknown} w @param {boolean} drums @param {string} where @returns {number} */
const pitchOf = (w, drums, where) => {
  const read = window.S88Spl?.pitchOf;
  if (!read) throw new Error(where + ': no reader of notes is here');
  return read(w, drums ? [] : null, where);
};
/** @param {unknown} r @param {boolean} drums @param {string} where @returns {Note} */
const noteOf = (r, drums, where) => {
  if (isObj(r)) {
    const rn = get(r, 'n');
    return M.note({ ...r, n: pitchOf(rn == null ? 60 : rn, drums, where) });
  }
  if (!Array.isArray(r) || r.length < 2) throw new Error(where + ': a note is [step, pitch, length, velocity]');
  const last = r[r.length - 1], extra = isObj(last) ? last : {}, a = isObj(last) ? r.slice(0, -1) : r;
  return M.note({ s: a[0], n: pitchOf(a[1], drums, where), l: a[2] == null ? 1 : a[2], v: a[3] == null ? 100 : a[3], ...extra });
};

/** a song's data (what song.put is given) as a whole song; an Error in a person's words where it cannot be one @param {unknown} data @returns {Song} */
function build(data) {
  if (!isObj(data)) throw new Error('song.put wants a song: {name: "MINE", bpm: 120, tracks: [...]}');
  // The score writer omits v. A score with fixed sends or groups and no buses predates v5.
  if (!('v' in data) && !('buses' in data) && ('fx' in data || 'groups' in data)) throw new Error(M.earlySong);
  // SPL spells track modes by name. Resolve them before the song reader
  // sees a track, while malformed lists are still visible to it.
  const source = get(data, 'tracks');
  const rawTracks = Array.isArray(source) ? source.map((d, i) => {
    if (!isObj(d)) return d;
    const name = get(d, 'mode');
    if (typeof name !== 'string') return d;
    const mode = MODES[name.toUpperCase()];
    if (mode === undefined) throw new Error((get(d, 'name') || 'Track ' + (i + 1)) + ': the mode is one of ' + Object.keys(MODES).join(', '));
    return { ...d, mode };
  }) : source;
  const problem = M.songInputError({ v: M.SONG_VERSION, ...data, tracks: rawTracks });
  if (problem) throw new Error(problem);
  if (!Array.isArray(rawTracks) || !rawTracks.length) throw new Error('A song needs a list of tracks');
  /** @type {RawSong} */
  const s = more(songBase(), { ...data, tracks: [] });
  s.v = M.SONG_VERSION;
  const name = get(data, 'name'), bpm = get(data, 'bpm');
  s.name = typeof name === 'string' && name || 'UNTITLED';
  s.bpm = typeof bpm === 'number' && bpm || 120;
  if (!s.id) s.id = M.newId();
  /** @type {Track[]} */
  const builtTracks = rawTracks.map((d, i) => {
    if (!isObj(d)) throw new Error('Track ' + (i + 1) + ' is not a track: {name: "BASS", patterns: [...]}');
    const rawMode = get(d, 'mode'), rawName = get(d, 'name');
    const mode = typeof rawMode === 'number' ? rawMode : 0;
    const who = String(rawName || 'Track ' + (i + 1));
    const converted = every(d, byNumber);
    const patch = get(converted, 'patch'), kit = get(converted, 'kit'), sounds = get(converted, 'sounds'), patterns = get(converted, 'patterns');
    const rest = Object.fromEntries(Object.entries(converted).filter(([k]) => k !== 'patch' && k !== 'kit' && k !== 'sounds' && k !== 'patterns'));
    const t = more(trackBase(i, mode), rest), drums = mode === 3;
    t.mode = mode;
    t.patch = patch === null ? null : patch ? morePatch(patch) : startPatch(); // (one with no sound of its own has a new track's, never silence)
    t.kit = Array.isArray(kit) ? kit.map(morePatch) : drums && kit === undefined ? Array.from({ length: 8 }, (_, k) => ({ ...startPatch(), name: 'PAD ' + (k + 1), note: 36 + k })) : null;
    if (Array.isArray(sounds)) t.sounds = sounds.map(g => {
      if (!isObj(g)) return { name: 'SOUND' };
      const gp = get(g, 'patch'), gk = get(g, 'kit');
      const gname = get(g, 'name');
      return { name: typeof gname === 'string' ? gname : 'SOUND', ...g, ...(gp ? { patch: morePatch(gp) } : {}), ...(Array.isArray(gk) ? { kit: gk.map(morePatch) } : {}) };
    });
    const patSrc = Array.isArray(patterns) && patterns.length ? patterns : [{}];
    t.patterns = patSrc.map((p, k) => {
      const pObj = isObj(p) ? p : {};
      /** @type {Pattern} */
      const patBase = { name: String.fromCharCode(65 + k % 26), len: 16, notes: [], mangles: [], lanes: [] };
      /** @type {Note[]} */
      const emptyNotes = [];
      const q = more(patBase, { ...pObj, notes: emptyNotes });
      const where = who + ', pattern ' + q.name;
      const pNotes = get(pObj, 'notes'), pSubs = get(pObj, 'subs');
      q.notes = (Array.isArray(pNotes) ? pNotes : []).map(r => noteOf(r, drums, where));
      if (Array.isArray(pSubs)) q.subs = pSubs.map(u => {
        if (!isObj(u)) { /** @type {Sub} */ const empty = { s: 0, len: 1, lo: 0, hi: 127, vars: [] }; return empty; }
        const uVars = get(u, 'vars');
        /** @type {Sub} */
        const sub = {
          s: 0, len: 1, lo: 0, hi: 127,
          ...clone(u),
          vars: (Array.isArray(uVars) ? uVars : []).map(v => {
            const vObj = isObj(v) ? v : {};
            const vNotes = get(vObj, 'notes');
            const rep = get(vObj, 'rep');
            return { rep: typeof rep === 'number' ? rep : 1, ...vObj, notes: (Array.isArray(vNotes) ? vNotes : []).map(r => noteOf(r, drums, where + ', a SUB')) };
          }),
        };
        return sub;
      });
      return q;
    });
    return t;
  });
  s.tracks = builtTracks;
  // PLAYS INTO names its track, or counts from 0; a track that plays into another and has no sound of its own keeps a copy
  builtTracks.forEach((t, i) => {
    const rawInto = get(t, 'playsInto');
    if (typeof rawInto === 'string') {
      const to = builtTracks.findIndex(x => x.name === rawInto);
      if (to < 0) throw new Error(t.name + ' plays into ' + rawInto + ', and no track has that name');
      t.playsInto = to;
    }
    const into = t.playsInto;
    if (typeof into !== 'number' || !(into >= 0)) return;
    const to = builtTracks[into], no = E.whyNotInto({ tracks: builtTracks }, i, into, true);
    if (no) throw new Error(t.name + ' cannot play into track ' + (into + 1) + ': ' + no);
    const orig = rawTracks[i];
    if (to && isObj(orig)) {
      if (get(orig, 'patch') === undefined) t.patch = clone(to.patch);
      if (get(orig, 'kit') === undefined) t.kit = to.kit === undefined ? null : clone(to.kit);
    }
  });
  return S.readSong(s);
}

// ===================================================================== writing
const WIDE = 112;
/** @type {Set<string>} */
let words = new Set();
/** @param {string} k */
const word = k => /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) && !words.has(k) ? k : JSON.stringify(k);
/** a long run of one number, as list(HOW MANY, IT): a lane held still, or in a few steps; '' where it is not one @param {unknown[]} v @returns {string} */
const runs = v => {
  if (v.length < 8 || !v.every(x => typeof x === 'number')) return '';
  /** @type {[number, number][]} */
  const r = [];
  for (const x of v) {
    const last = r[r.length - 1];
    if (last && last[1] === x) last[0]++; else r.push([1, x]);
  }
  return r.length <= 4 && v.length >= r.length * 4 ? r.map(([n, x]) => 'list(' + n + ', ' + x + ')').join(' + ') : '';
};
/** @param {unknown} v @returns {string} */
const flat = v => v == null ? 'none' : Array.isArray(v) ? runs(v) || '[' + v.map(flat).join(', ') + ']'
  : isObj(v) ? '{' + Object.keys(v).filter(k => get(v, k) !== undefined).map(k => word(k) + ': ' + flat(get(v, k))).join(', ') + '}' : JSON.stringify(v);
/** a value on one line if it fits, else a line an item (as many to a line as fit) @param {unknown} v @param {string} [pad] @param {number} [used] @returns {string} */
const text = (v, pad = '', used = 0) => {
  const one = flat(v); if (typeof v !== 'object' || v === null || pad.length + used + one.length <= WIDE) return one;
  const list = Array.isArray(v), inner = pad + '  ', lines = [''];
  const keys = list ? Array.from(v.keys(), String) : Object.keys(v).filter(q => get(v, q) !== undefined);
  for (const k of keys) {
    const val = list ? v[Number(k)] : get(v, k);
    const head = list ? '' : word(k) + ': ', item = head + text(val, inner, head.length + 1), at = lines.length - 1;
    const cur = lines[at] || '';
    if (!item.includes('\n') && cur && !cur.includes('\n') && inner.length + cur.length + item.length + 3 <= WIDE) lines[at] = cur + ', ' + item;
    else if (!cur) lines[at] = item; else lines.push(item);
  }
  return (list ? '[' : '{') + '\n' + lines.map(l => inner + l + ',\n').join('') + pad + (list ? ']' : '}');
};
/** a pattern's notes, a line a bar @param {readonly Note[]} notes @param {string} kind @param {string} pad */
const bars = (notes, kind, pad) => {
  // (in the order the song keeps them: notes that go back a bar start a line of their own)
  let out = '[\n', line = '', was = -1;
  const put = () => { if (line) out += pad + '  ' + line.trimEnd() + '\n'; line = ''; };
  for (const x of notes) {
    const b = Math.floor(x.s / 16), r = flat(row(x, kind));
    if (b !== was || pad.length + 2 + line.length + r.length + 1 > WIDE) put();
    line += r + ', '; was = b;
  }
  put();
  return out + pad + ']';
};

const reserved = () => X.reserved || (X.reserved = [...(window.S88Spl?.KEYWORDS || []), ...(window.S88Spl?.FUNCS || [])]);
/** a song as a script @param {Song | SongData | RawSong} song @param {{ about?: string }} [o] @returns {string} */
function write(song, o = {}) {
  words = new Set(reserved());
  const s = S.readSong(song), used = new Set(['data']);
  /** @type {string[]} */
  const out = [];
  /** @param {string} from @param {string} or */
  const name = (from, or) => {
    let n = String(from || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || or; if (!/^[a-z]/.test(n)) n = or + '_' + n;
    if (words.has(n)) n += '_track';
    let k = 2, m = n; while (used.has(m)) m = n + '_' + k++; used.add(m); return m;
  };
  const total = (s.sections || []).reduce((a, x) => a + x.bars * (x.repeat || 1), 0);
  out.push('# ' + s.name + ': ' + s.bpm + ' BPM, ' + (M.NOTE_NAMES || NAMES)[s.key || 0] + ' ' + s.scale + ', ' + s.tracks.length + ' tracks, ' + total + ' bars');
  if (o.about) { let line = '#'; for (const w of o.about.split(/\s+/)) { if (line.length + w.length > WIDE) { out.push(line); line = '#'; } line += ' ' + w; } out.push(line); }
  out.push('# Change anything and RUN. A note is [step, pitch, length, velocity]; the length is 1 and the velocity 100 when left off.',
    '# A sound says only what differs from an empty one.', '');
  const { tracks, scenes, sections, progs, band, v, ...rest } = s; void v;
  Reflect.deleteProperty(rest, 'mixWas'); Reflect.deleteProperty(rest, 'console'); // (a console's settings are written as settings)
  const song0 = less(rest, songBase());
  if (get(song0, 'mix') && s.mix) {
    const mDiff = less(s.mix, M.MIX_DEFAULTS());
    if (Object.keys(mDiff).length) set(song0, 'mix', mDiff); else Reflect.deleteProperty(song0, 'mix');
  }
  /** @param {readonly unknown[]} list */
  const lines = list => '[\n' + list.map(x => '  ' + text(x, '  ', 1) + ',\n').join('') + ']';
  // (in one order, whichever way the song was made: what it is first, then the rest by name)
  const first = ['name', 'bpm', 'swing', 'swingDiv', 'key', 'scale', 'prog'];
  /** @param {string} k */
  const place = k => (first.indexOf(k) + 1 || 99);
  const data0 = { name: s.name, bpm: s.bpm, ...song0 };
  out.push('let data = ' + text(Object.fromEntries(Object.keys(data0).sort((a, b) => place(a) - place(b) || (a < b ? -1 : 1)).map(k => [k, get(data0, k)])), '', 11), '');
  if (progs && progs.length) out.push('# ---- chords: a degree of the key, its quality and its length in beats', 'data.progs = ' + lines(progs), '');
  out.push('# ---- scenes: the pattern each track plays (0 is its first, -1 a rest)', 'data.scenes = ' + lines(scenes), '',
    '# ---- the song: its scenes in order', 'data.sections = [\n' + sections.map(x => {
    const sc = scenes.find(q => q.id === x.scene), l = '  ' + text(x, '  ', 1) + ',';
    return (l.includes('\n') ? '  # ' + (sc?.name || '') + '\n' + l : l + ' # ' + (sc?.name || '')) + '\n'; }).join('') + ']', '');
  /** @type {string[]} */
  const sounds = [];
  /** @type {string[]} */
  const vars = [];
  /** @param {number} m */
  const modeName = m => Object.keys(MODES).find(k => MODES[k] === m) || m;
  tracks.forEach((t, i) => {
    const { patch: ownPatch, kit: ownKit, sounds: other, patterns, mode, name: called, kindWas, mixWas, mic, ...mix } = t, into = E.playsInto(s, i), its = tracks[into];
    const patch = its && same(ownPatch, its.patch) ? null : ownPatch, kit = its && same(ownKit, its.kit) ? null : ownKit, // (the same sound twice is said once)
      drums = mode === 3, id = name(called, 'track');
    vars.push(id); void kindWas; void mixWas; void mic; // (what it was before is no part of the song's text)
    const top = every(less(mix, trackBase(i, mode)), byName), kind = drums ? 'drums' : 'pitch';
    const rawExt = get(top, 'extPlugins');
    if (Array.isArray(rawExt)) set(top, 'extPlugins', rawExt.map(slimPlugin));
    const rawIns = get(top, 'inserts');
    if (Array.isArray(rawIns)) set(top, 'inserts', rawIns.map(x => (isObj(x) && isObj(get(x, 'ext')) ? { ...x, ext: slimPlugin(get(x, 'ext')) } : x)));
    if (get(top, 'vowel') === 'WORDS') Reflect.deleteProperty(top, 'vowel');
    if (its && tracks.filter(x => x.name === its.name).length === 1) set(top, 'playsInto', its.name);
    let line = '# ---- ' + (i + 1) + ' ' + called + '\nlet ' + id + ' = ' + text({ name: called, mode: modeName(mode), ...top }, '', 8 + id.length) + '\n' + id + '.patterns = [\n';
    for (const p of patterns) {
      const { notes, subs, mangles, lanes, shaped, ...head } = p;
      const tail = {}; void shaped; // (the notes, then what is done to them)
      if (mangles && mangles.length) set(tail, 'mangles', mangles); if (lanes && lanes.length) set(tail, 'lanes', lanes);
      if (subs && subs.length) set(tail, 'subs', subs.map(u => ({ ...u, vars: u.vars.map(x => ({ ...x, notes: x.notes.map(n => row(n, 'number')) })) })));
      /** @param {object} x */
      const keys = x => Object.keys(x).map(k => word(k) + ': ' + text(get(x, k), '   ', k.length + 3)).join(', ');
      line += '  {' + keys(head) + (notes.length ? ', notes: ' + bars(notes, kind, '  ') : '') + (Object.keys(tail).length ? ',\n   ' + keys(tail).replace(/, (?=lanes: |subs: |mangles: )/g, ',\n   ') : '') + '},\n';
    }
    out.push(line + ']', '');
    // (what the track cannot play is left out: a drum track's own patch, a melodic track's kit)
    let snd = '';
    if (drums && !(its && !kit)) snd += id + '.kit = ' + (kit ? lines(kit.map(lessPatch)) : 'none') + '\n';
    if (!drums && patch) { snd += id + '.patch = ' + text(lessPatch(patch), '', id.length + 9) + '\n'; }
    if (other && other.length) snd += id + '.sounds = ' + lines(other.map(g => ({ ...g, ...(g.patch ? { patch: lessPatch(g.patch) } : {}), ...(g.kit ? { kit: g.kit.map(lessPatch) } : {}) }))) + '\n';
    if (snd) sounds.push('# ' + called + '\n' + snd);
  });
  out.push('# ---- the sounds', ...sounds);
  if (band) out.push('# ---- what the band composer keeps, to write this song again or carry it on', 'data.band = ' + text(band, '', 12), '');
  out.push('data.tracks = [' + vars.join(', ') + ']', 'song.put value=data', '');
  return out.join('\n');
}

/** a song as it compares: every default filled in, what a track cannot play left out (the tests) @param {Song | SongData | RawSong} song @returns {Song} */
function plain(song) {
  const s = S.readSong(song);
  /** @type {Song} */
  const out = more(songBase(), s);
  if (out.mix) out.mix = more(M.MIX_DEFAULTS(), out.mix);
  out.tracks = s.tracks.map((t, i) => {
    const drums = t.mode === 3, q = more(trackBase(i, t.mode), t);
    q.patch = drums || !t.patch ? null : morePatch(t.patch); q.kit = drums && t.kit ? t.kit.map(morePatch) : null;
    if (t.sounds) q.sounds = t.sounds.map(g => ({ ...g, ...(g.patch ? { patch: morePatch(g.patch) } : {}), ...(g.kit ? { kit: g.kit.map(morePatch) } : {}) }));
    q.patterns.forEach(p => { p.notes = p.notes.map(M.note); if (p.subs && !p.subs.length) delete p.subs; for (const u of p.subs || []) for (const x of u.vars) x.notes = x.notes.map(M.note); });
    return q;
  });
  return out;
}
/** any value as SPL writes it (an instrument's preset: os/core/hosts.js) @param {unknown} v @param {number} [used] */
const value = (v, used = 0) => { words = new Set(reserved()); return text(v, '', used); };
/** whether a script needs nothing of the machine but song.put (the Studio runs it itself) @param {string} src */
const alone = src => !/^\s*(use\s|(?!song\.put\b)[a-z][a-zA-Z0-9]*\.[a-zA-Z]+(?!\s*=[^=])(\s|$))/m.test(String(src).replace(/#.*$/gm, ''))
  && /^\s*song\.put\b/m.test(src);

/** @type {S88SongSplApi} */
const X = { reserved: null, build, write, plain, value, alone };
window.S88SongSpl = X;
})();
