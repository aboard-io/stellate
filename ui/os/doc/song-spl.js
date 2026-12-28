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
const X = /** @type {any} */ ({});
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], LETTER = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
const PADS = ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN HAT', 'TOM', 'RIM', 'BELL'];
const MODES = /** @type {Record<string, number>} */ ({ POLY: 0, MONO: 1, DRUMS: 3, AUDIO: 4 });
const isObj = (/** @type {any} */ v) => !!v && typeof v === 'object' && !Array.isArray(v);
const same = (/** @type {any} */ a, /** @type {any} */ b) => {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!isObj(a) || !isObj(b)) return false;
  const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(q => q in b && same(a[q], b[q]));
};
const clone = O.clone;

// ---- the defaults: what a song that leaves a field out is taken to mean (schema.js), so leaving it out loses nothing
const opBase = () => M.op({}), lfoBase = (/** @type {number} */ i) => M.patch({}).lfo[i], routeBase = () => M.route({});
const patchBase = () => { const p = M.patch({}); delete p.ops; delete p.lfo; delete p.mod; return p; };
/** the sound of a new track: one oscillator, a saw */
const startPatch = () => { const p = M.patch({}); p.ops[0].type = 'OSC'; p.ops[0].wave = 2; return p; };
const trackBase = (/** @type {number} */ i, /** @type {number} */ mode) => { const t = M.newTrack(i, { mode }); delete t.patch; delete t.kit; delete t.patterns; return t; };
const songBase = () => ({ swing: 50, swingDiv: 16, key: 0, scale: 'MINOR', master: 85, perform: { smooth: 'STEP' }, tables: [], curScene: 0 });

/** what of v differs from its default d, a map field by field @returns {any} */
const less = (/** @type {any} */ v, /** @type {any} */ d) => {
  const out = /** @type {Record<string, any>} */ ({});
  for (const k of Object.keys(v)) {
    if (v[k] === undefined || (k in d && same(v[k], d[k]))) continue;
    out[k] = isObj(v[k]) && isObj(d[k]) ? less(v[k], d[k]) : v[k];
  }
  return out;
};
/** the default with what is given over it, a map field by field @returns {any} */
const more = (/** @type {any} */ d, /** @type {any} */ v) => {
  const out = clone(d);
  for (const k of Object.keys(v)) out[k] = isObj(v[k]) && isObj(d[k]) ? more(d[k], v[k]) : clone(v[k]);
  return out;
};
/** a list with each item as its difference, the plain ones at its end left off */
const lessList = (/** @type {any[]} */ list, /** @type {(i: number) => any} */ base, /** @type {number} */ least) => {
  const out = list.map((x, i) => less(x, base(i)));
  while (out.length && (list.length <= least) && !Object.keys(out[out.length - 1]).length) out.pop();
  return out;
};
const moreList = (/** @type {any} */ list, /** @type {(i: number) => any} */ base, /** @type {number} */ least) => {
  const out = (Array.isArray(list) ? list : []).map((x, i) => more(base(i), x));
  while (out.length < least) out.push(base(out.length));
  return out;
};

// ---- a sound
const lessPatch = (/** @type {any} */ p) => {
  const { ops, lfo, mod, ...rest } = p, out = less(rest, patchBase());
  const o = lessList(ops || [], opBase, 4), l = lessList(lfo || [], lfoBase, 4), m = lessList(mod || [], routeBase, 6);
  if (o.length) out.ops = o; if (l.length) out.lfo = l; if (m.length) out.mod = m;
  return out;
};
const morePatch = (/** @type {any} */ p) => {
  const { ops, lfo, mod, ...rest } = p || {}, out = more(patchBase(), rest);
  out.ops = moreList(ops, opBase, 4); out.lfo = moreList(lfo, lfoBase, 4); out.mod = moreList(mod, routeBase, 6);
  return out;
};

// ---- a clip or a comp's lane that plays a recording the program comes with: by its name in the text, by its number in the song
const R = window.S88Recordings, every = (/** @type {any} */ t, /** @type {(c: any) => any} */ f) => ({ ...t, ...(t.clips ? { clips: t.clips.map(f) } : {}), ...(t.comps ? { comps: t.comps.map((/** @type {any} */ k) => ({ ...k, lanes: (k.lanes || []).map(f) })) } : {}) });
const byName = (/** @type {any} */ c) => { const r = R.of(c.media); if (!r) return c; const { media, ...rest } = c; void media; return { recording: r.name, ...rest }; };
const byNumber = (/** @type {any} */ c) => { if (!c || c.recording == null) return c; const { recording, ...rest } = c, r = R.named(recording); if (!r) throw new Error(S88L10n.t('ui-song-spl-no-recording-is-called-recording-there-error', { recording: String(recording), value: String(R.list.map((/** @type {any} */ x) => x.name).join(', ')) })); return { media: r.id, ...rest }; };

// ---- a note as a row
const pitchName = (/** @type {number} */ n) => NAMES[n % 12] + (Math.floor(n / 12) - 1);
const row = (/** @type {any} */ x, /** @type {string} */ kind) => {
  const { s, n, l, v, ...rest } = x, extra = less(rest, M.note({}));
  const at = kind === 'drums' ? PADS[n] || n : kind === 'pitch' && Number.isInteger(n) && n >= 12 ? pitchName(n) : n;
  const r = [s, at, l == null ? 1 : l, v == null ? 100 : v];
  if (Object.keys(extra).length) r.push(extra);
  else { if (r[3] === 100) { r.pop(); if (r[2] === 1) r.pop(); } }
  return r;
};
const pitchOf = (/** @type {any} */ w, /** @type {boolean} */ drums, /** @type {string} */ where) => {
  if (typeof w === 'number') return w;
  const t = String(w).trim();
  if (drums) { const k = PADS.indexOf(t.toUpperCase()); if (k >= 0) return k; throw new Error(S88L10n.t('ui-song-spl-where-no-pad-called-t-use-error', { where: String(where), t: String(t), value: String(PADS.join(', ')) })); }
  const m = /^([A-Ga-g])([#sb]?)(-?\d+)$/.exec(t);
  const n = m ? LETTER[m[1].toUpperCase()] + (m[2] === 'b' ? -1 : m[2] ? 1 : 0) + (Number(m[3]) + 1) * 12 : -1;
  if (n < 0 || n > 127) throw new Error(S88L10n.t('ui-song-spl-where-t-is-not-a-pitch-error', { where: String(where), t: String(t) }));
  return n;
};
const noteOf = (/** @type {any} */ r, /** @type {boolean} */ drums, /** @type {string} */ where) => {
  if (isObj(r)) return M.note({ ...r, n: pitchOf(r.n == null ? 60 : r.n, drums, where) });
  if (!Array.isArray(r) || r.length < 2) throw new Error(S88L10n.t('ui-song-spl-where-a-note-is-step-pitch-error', { where: String(where) }));
  const last = r[r.length - 1], extra = isObj(last) ? last : {}, a = isObj(last) ? r.slice(0, -1) : r;
  return M.note({ s: a[0], n: pitchOf(a[1], drums, where), l: a[2] == null ? 1 : a[2], v: a[3] == null ? 100 : a[3], ...extra });
};

/** a song's data (what song.put is given) as a whole song; an Error in a person's words where it cannot be one @returns {any} */
X.build = (/** @type {any} */ data) => {
  if (!isObj(data)) throw new Error(S88L10n.t('ui-song-spl-song-put-wants-a-song-name-error'));
  if (!Array.isArray(data.tracks) || !data.tracks.length) throw new Error(S88L10n.t('ui-song-spl-a-song-needs-a-list-of-error'));
  const s = more(songBase(), { ...data, tracks: [] });
  s.v = 4; s.name = data.name || 'UNTITLED'; s.bpm = data.bpm || 120; if (!s.id) s.id = M.newId();
  s.tracks = data.tracks.map((/** @type {any} */ d, /** @type {number} */ i) => {
    if (!isObj(d)) throw new Error(S88L10n.t('ui-song-spl-track-value-is-not-a-track-error', { value: String((i + 1)) }));
    const mode = typeof d.mode === 'string' ? MODES[d.mode.toUpperCase()] : d.mode || 0, who = String(d.name || 'Track ' + (i + 1));
    if (mode === undefined) throw new Error(S88L10n.t('ui-song-spl-who-the-mode-is-one-of-error', { who: String(who), value: String(Object.keys(MODES).join(', ')) }));
    const { patch, kit, sounds, patterns, ...rest } = every(d, byNumber), t = more(trackBase(i, mode), rest), drums = mode === 3;
    t.mode = mode;
    t.patch = patch === null ? null : patch ? morePatch(patch) : startPatch(); // (one with no sound of its own has a new track's, never silence)
    t.kit = kit ? kit.map(morePatch) : drums && kit === undefined ? Array.from({ length: 8 }, (_, k) => ({ ...startPatch(), name: 'PAD ' + (k + 1), note: 36 + k })) : null;
    if (sounds) t.sounds = sounds.map((/** @type {any} */ g) => ({ ...g, ...(g.patch ? { patch: morePatch(g.patch) } : {}), ...(g.kit ? { kit: g.kit.map(morePatch) } : {}) }));
    t.patterns = (patterns && patterns.length ? patterns : [{}]).map((/** @type {any} */ p, /** @type {number} */ k) => {
      const q = more({ name: String.fromCharCode(65 + k % 26), len: 16, notes: [], mangles: [], lanes: [] }, { ...p, notes: [] }), where = who + ', pattern ' + q.name;
      q.notes = (p.notes || []).map((/** @type {any} */ r) => noteOf(r, drums, where));
      if (p.subs) q.subs = p.subs.map((/** @type {any} */ u) => ({ ...clone(u), vars: (u.vars || []).map((/** @type {any} */ v) => ({ ...v, notes: (v.notes || []).map((/** @type {any} */ r) => noteOf(r, drums, where + ', a SUB')) })) }));
      return q;
    });
    return t;
  });
  // PLAYS INTO names its track, or counts from 0; a track that plays into another and has no sound of its own keeps a copy
  s.tracks.forEach((/** @type {any} */ t, /** @type {number} */ i) => {
    if (typeof t.playsInto === 'string') {
      const to = s.tracks.findIndex((/** @type {any} */ x) => x.name === t.playsInto);
      if (to < 0) throw new Error(S88L10n.t('ui-song-spl-name-plays-into-plays-into-and-error', { name: String(t.name), playsInto: String(t.playsInto) }));
      t.playsInto = to;
    }
    if (!(t.playsInto >= 0)) return;
    const to = s.tracks[t.playsInto], no = E.whyNotInto(s, i, t.playsInto, true); if (no) throw new Error(S88L10n.t('ui-song-spl-name-cannot-play-into-track-value-error', { name: String(t.name), value: String((t.playsInto + 1)), no: String(no) }));
    if (data.tracks[i].patch === undefined) t.patch = clone(to.patch);
    if (data.tracks[i].kit === undefined) t.kit = clone(to.kit);
  });
  const out = S.migrate(s), bad = S.validate(out);
  if (bad.length) throw new Error(S88L10n.t('ui-song-spl-this-is-not-a-song-yet-error', { value: String(bad[0]) }));
  return out;
};

// ===================================================================== writing
const WIDE = 112;
let words = /** @type {Set<string>} */ (new Set());
const word = (/** @type {string} */ k) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) && !words.has(k) ? k : JSON.stringify(k);
/** a long run of one number, as list(HOW MANY, IT): a lane held still, or in a few steps; '' where it is not one */
const runs = (/** @type {any[]} */ v) => {
  if (v.length < 8 || !v.every(x => typeof x === 'number')) return '';
  const r = /** @type {number[][]} */ ([]); for (const x of v) if (r.length && r[r.length - 1][1] === x) r[r.length - 1][0]++; else r.push([1, x]);
  return r.length <= 4 && v.length >= r.length * 4 ? r.map(([n, x]) => 'list(' + n + ', ' + x + ')').join(' + ') : '';
};
const flat = (/** @type {any} */ v) => /** @type {string} */ (v == null ? 'none' : Array.isArray(v) ? runs(v) || '[' + v.map(flat).join(', ') + ']'
  : isObj(v) ? '{' + Object.keys(v).filter(k => v[k] !== undefined).map(k => word(k) + ': ' + flat(v[k])).join(', ') + '}' : JSON.stringify(v));
/** a value on one line if it fits, else a line an item (as many to a line as fit) */
const text = (/** @type {any} */ v, /** @type {string} */ pad = '', /** @type {number} */ used = 0) => {
  const one = flat(v); if (typeof v !== 'object' || v === null || pad.length + used + one.length <= WIDE) return one;
  const list = Array.isArray(v), inner = pad + '  ', lines = [''];
  for (const k of list ? v.keys() : Object.keys(v).filter(q => v[q] !== undefined)) {
    const head = list ? '' : word(String(k)) + ': ', item = head + text(v[k], inner, head.length + 1), at = lines.length - 1;
    if (!item.includes('\n') && lines[at] && !lines[at].includes('\n') && inner.length + lines[at].length + item.length + 3 <= WIDE) lines[at] += ', ' + item;
    else if (!lines[at]) lines[at] = item; else lines.push(item);
  }
  return (list ? '[' : '{') + '\n' + lines.map(l => inner + l + ',\n').join('') + pad + (list ? ']' : '}');
};
/** a pattern's notes, a line a bar */
const bars = (/** @type {any[]} */ notes, /** @type {string} */ kind, /** @type {string} */ pad) => {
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

/** the language's own words, which no name or bare key may be (core/spl.js has them) @type {string[] | null} */
X.reserved = null;
const reserved = () => X.reserved || (X.reserved = [...(window.S88Spl?.KEYWORDS || []), ...(window.S88Spl?.FUNCS || [])]);
/** a song as a script @param {any} song @param {{ about?: string }} [o] @returns {string} */
X.write = (song, o = {}) => {
  words = new Set(reserved());
  const s = S.migrate(song), used = new Set(['data']), out = /** @type {string[]} */ ([]);
  const name = (/** @type {string} */ from, /** @type {string} */ or) => {
    let n = String(from || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || or; if (!/^[a-z]/.test(n)) n = or + '_' + n;
    if (words.has(n)) n += '_track';
    let k = 2, m = n; while (used.has(m)) m = n + '_' + k++; used.add(m); return m;
  };
  const total = (s.sections || []).reduce((/** @type {number} */ a, /** @type {any} */ x) => a + x.bars * (x.repeat || 1), 0);
  out.push('# ' + s.name + ': ' + s.bpm + ' BPM, ' + (M.NOTE_NAMES || NAMES)[s.key || 0] + ' ' + s.scale + ', ' + s.tracks.length + ' tracks, ' + total + ' bars');
  if (o.about) { let line = '#'; for (const w of o.about.split(/\s+/)) { if (line.length + w.length > WIDE) { out.push(line); line = '#'; } line += ' ' + w; } out.push(line); }
  out.push('# Change anything and RUN. A note is [step, pitch, length, velocity]; the length is 1 and the velocity 100 when left off.',
    '# A sound says only what differs from an empty one.', '');
  const { tracks, scenes, sections, progs, band, v, mixWas: under, console: desk, ...rest } = /** @type {any} */ (s), song0 = less(rest, songBase()); void v; void under; void desk; // (a console's settings are written as settings)
  if (song0.mix) song0.mix = less(s.mix, M.MIX_DEFAULTS());
  if (song0.mix && !Object.keys(song0.mix).length) delete song0.mix;
  const lines = (/** @type {any[]} */ list) => '[\n' + list.map(x => '  ' + text(x, '  ', 1) + ',\n').join('') + ']';
  out.push('let data = ' + text({ name: s.name, bpm: s.bpm, ...song0 }, '', 11), '');
  if (progs && progs.length) out.push('# ---- chords: a degree of the key, its quality and its length in beats', 'data.progs = ' + lines(progs), '');
  out.push('# ---- scenes: the pattern each track plays (0 is its first, -1 a rest)', 'data.scenes = ' + lines(scenes), '',
    '# ---- the song: its scenes in order', 'data.sections = [\n' + sections.map((/** @type {any} */ x) => {
    const sc = scenes.find((/** @type {any} */ q) => q.id === x.scene), l = '  ' + text(x, '  ', 1) + ',';
    return (l.includes('\n') ? '  # ' + (sc.name || '') + '\n' + l : l + ' # ' + (sc.name || '')) + '\n'; }).join('') + ']', '');
  const sounds = /** @type {string[]} */ ([]), vars = /** @type {string[]} */ ([]), modeName = (/** @type {number} */ m) => Object.keys(MODES).find(k => MODES[k] === m) || m;
  tracks.forEach((/** @type {any} */ t, /** @type {number} */ i) => {
    const { patch: ownPatch, kit: ownKit, sounds: other, patterns, mode, name: called, kindWas, mixWas, mic, ...mix } = t, into = E.playsInto(s, i), its = tracks[into];
    const patch = its && same(ownPatch, its.patch) ? null : ownPatch, kit = its && same(ownKit, its.kit) ? null : ownKit, // (the same sound twice is said once)
      drums = mode === 3, id = name(called, 'track');
    vars.push(id); void kindWas; void mixWas; void mic; // (what it was before is no part of the song's text)
    const top = every(less(mix, trackBase(i, mode)), byName), kind = drums ? 'drums' : 'pitch';
    if (its && tracks.filter((/** @type {any} */ x) => x.name === its.name).length === 1) top.playsInto = its.name;
    let line = '# ---- ' + (i + 1) + ' ' + called + '\nlet ' + id + ' = ' + text({ name: called, mode: modeName(mode), ...top }, '', 8 + id.length) + '\n' + id + '.patterns = [\n';
    for (const p of patterns) {
      const { notes, subs, mangles, lanes, shaped, ...head } = p, tail = /** @type {any} */ ({}); void shaped; // (the notes, then what is done to them)
      if (mangles && mangles.length) tail.mangles = mangles; if (lanes && lanes.length) tail.lanes = lanes;
      if (subs && subs.length) tail.subs = subs.map((/** @type {any} */ u) => ({ ...u, vars: u.vars.map((/** @type {any} */ x) => ({ ...x, notes: x.notes.map((/** @type {any} */ n) => row(n, 'number')) })) }));
      const keys = (/** @type {any} */ x) => Object.keys(x).map(k => word(k) + ': ' + text(x[k], '   ', k.length + 3)).join(', ');
      line += '  {' + keys(head) + (notes.length ? ', notes: ' + bars(notes, kind, '  ') : '') + (Object.keys(tail).length ? ',\n   ' + keys(tail).replace(/, (?=lanes: |subs: |mangles: )/g, ',\n   ') : '') + '},\n';
    }
    out.push(line + ']', '');
    // (what the track cannot play is left out: a drum track's own patch, a melodic track's kit)
    let snd = '';
    if (drums && !(its && !kit)) snd += id + '.kit = ' + (kit ? lines(kit.map(lessPatch)) : 'none') + '\n';
    if (!drums && patch) { snd += id + '.patch = ' + text(lessPatch(patch), '', id.length + 9) + '\n'; }
    if (other && other.length) snd += id + '.sounds = ' + lines(other.map((/** @type {any} */ g) => ({ ...g, ...(g.patch ? { patch: lessPatch(g.patch) } : {}), ...(g.kit ? { kit: g.kit.map(lessPatch) } : {}) }))) + '\n';
    if (snd) sounds.push('# ' + called + '\n' + snd);
  });
  out.push('# ---- the sounds', ...sounds);
  if (band) out.push('# ---- what the band composer keeps, to write this song again or carry it on', 'data.band = ' + text(band, '', 12), '');
  out.push('data.tracks = [' + vars.join(', ') + ']', 'song.put value=data', '');
  return out.join('\n');
};

/** a song as it compares: every default filled in, what a track cannot play left out (the tests) */
X.plain = (/** @type {any} */ song) => {
  const s = S.migrate(song), f = more(songBase(), s);
  if (f.mix) f.mix = more(M.MIX_DEFAULTS(), f.mix);
  f.tracks = s.tracks.map((/** @type {any} */ t, /** @type {number} */ i) => {
    const drums = t.mode === 3, q = more(trackBase(i, t.mode), t);
    q.patch = drums || !t.patch ? null : morePatch(t.patch); q.kit = drums && t.kit ? t.kit.map(morePatch) : null;
    if (t.sounds) q.sounds = t.sounds.map((/** @type {any} */ g) => ({ ...g, ...(g.patch ? { patch: morePatch(g.patch) } : {}), ...(g.kit ? { kit: g.kit.map(morePatch) } : {}) }));
    q.patterns.forEach((/** @type {any} */ p) => { p.notes = p.notes.map(M.note); if (p.subs && !p.subs.length) delete p.subs; for (const u of p.subs || []) for (const x of u.vars) x.notes = x.notes.map(M.note); });
    return q;
  });
  return f;
};
/** any value as SPL writes it (an instrument's preset: os/core/hosts.js) */
X.value = (/** @type {any} */ v, used = 0) => { words = new Set(reserved()); return text(v, '', used); };
/** whether a script needs nothing of the machine but song.put (the Studio runs it itself) */
X.alone = (/** @type {string} */ src) => !/^\s*(use\s|(?!song\.put\b)[a-z][a-zA-Z0-9]*\.[a-zA-Z]+(?!\s*=[^=])(\s|$))/m.test(String(src).replace(/#.*$/gm, ''))
  && /^\s*song\.put\b/m.test(src);
window.S88SongSpl = X;
})();
