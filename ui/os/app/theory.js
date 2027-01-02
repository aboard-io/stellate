// STELLATE 88 app: MUSIC OF THE WORLD in the song (docs/THEORY-PLAN.md). The rhythms, scales and tunings of
// ui/spl/theory, used: a rhythm on a drum track of its own, with its drums, its cycle as the song's metre; a scale as
// the song's, its exact notes under the keys; a tuning. What they are is S88World's (os/music/world.js).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, A = window.S88App, C = window.S88C, O = window.S88Ops, E = window.S88Edits, L = window.S88L, W = window.S88World;
let wait = /** @type {Promise<WorldThing[]> | null} */ (null);
/** the whole shelf, read once */
A.worldReady = () => wait || (wait = L.fetchJSON('spl/theory/index.json').then((/** @type {any} */ v) => { if (Array.isArray(v)) W.put(v); else wait = null; return W.all(); }));
const gcd = (/** @type {number} */ a, /** @type {number} */ b) => { while (b) [a, b] = [b, a % b]; return a; };
const empty = (/** @type {Track} */ tr) => tr.patterns.every(p => !p.notes.length) && !(/** @type {any} */ (tr).clips || []).length;

/** a rhythm's drums, each a pad of a kit @param {WorldThing} r */
A.worldKit = r => (r.kit || []).map((d, k) => {
  const [kit, pad] = d.from.split('/'), all = window.S88Library.named(L.presets.kits || [], kit), p = all && (all.kit || []).find((/** @type {any} */ x) => String(x.name).toUpperCase() === pad.toUpperCase());
  if (!p) throw new Error('No drum ' + d.from);
  return M.patch(Object.assign({ note: 36 + k }, A.clone(p), { name: d.name, note: Math.max(0, Math.min(127, (p.note == null ? 36 + k : p.note) + (d.by || 0))) }));
});
/** a rhythm as a pattern @param {WorldThing} r */
A.worldPattern = r => {
  const len = W.steps(r), rows = W.lengths(r), notes = W.hits(r).map(h => ({ s: h.s, n: h.n, l: 1, v: h.v, ...(h.o ? { o: h.o } : {}) }));
  return /** @type {any} */ ({ name: 'A', len, notes, mangles: [], lanes: [], ...(rows ? { padSteps: rows.concat(Array(Math.max(0, 8 - rows.length)).fill(len)) } : {}) });
};
/** the song with a rhythm in it, as ops. alone: nothing else is in the song, so its tempo and its length are the rhythm's
 * @param {Song} s @param {WorldThing} r @param {boolean} [keepTempo] @param {Note[]} [made] its hits, where they are not the shelf's (a lesson's own) */
A.worldRhythmOps = (s, r, keepTempo, made) => {
  const /** @type {Op[]} */ ops = [], go = (/** @type {Op[]} */ l) => { ops.push(...l); d = O.applyAll(d, l); }; let d = s;
  let t = W.trackOf(s); const own = t >= 0; if (t < 0) { const sel = A.U.track; t = s.tracks[sel] && s.tracks[sel].mode === 3 && empty(s.tracks[sel]) ? sel : s.tracks.findIndex(x => x.mode === 3 && empty(x)); }
  const alone = s.tracks.every((x, i) => (own && i === t) || empty(x));
  if (t < 0) { if (s.tracks.length >= A.maxTracks()) return null; t = s.tracks.length; go(E.addTrack(s, { name: W.trackName(r), mode: 3 })); }
  const kit = A.worldKit(r); while (kit.length < M.MIN_PADS) kit.push(M.patch({ name: 'PAD ' + (kit.length + 1), note: 36 + kit.length }));
  const P = ['tracks', t], p = d.tracks[t].cur || 0;
  go([O.set(P.concat('name'), W.trackName(r)), O.replaceSound(P.concat('kit'), kit), O.set(P.concat('div'), r.triple ? 3 : 1)]);
  go(E.replacePattern(d, t, p, Object.assign(A.worldPattern(r), made ? { notes: made.filter(n => n.n < kit.length && n.s < W.steps(r)) } : {})));
  go([O.set(['meter'], W.meter(r)), remember({ scale: '', tuning: '', ...d.theory, rhythm: r.id }, r)]);
  if (alone) {
    const len = W.steps(r) * (r.triple ? 4 / 3 : 1), bars = Math.round(len * 16 / gcd(len, 16)) / 16;
    if (!keepTempo) go([O.set(['bpm'], W.bpm(r)), O.set(['swing'], 50)]);
    go(d.sections.map((_, k) => O.set(['sections', k, 'bars'], Math.min(256, bars))));
  }
  return { ops, t };
};
/** whether the song's tuning came with its scale, and goes with it: one chosen by itself stays @param {any} s */
const ofScale = s => { const x = W.now(s).scale, name = s.tuning?.name || ''; return !!s.tuning && !s.theory?.tuning && (!!x && name === String(x.name).slice(0, 24) || /^0 [\d. ]+$/.test(name)); };
/** a scale in a tuning whose octave is not twelve keys: its notes as half steps, each on the key of the tuning nearest to it, and the tuning stays */
const inHalves = (/** @type {number[]} */ steps) => steps.map(v => Math.round(v * 1000) / 1000).filter(v => v < 12).join(' ');
/** a scale as somebody writes it (os/music/scales.js), as ops: the song moved to it, and its cents where they lie between the keys
 * @param {any} c @param {string} text @returns {Op[]} */
A.scaleOps = (c, text) => {
  const r = /** @type {any} */ (S88Scale.read(text, c.s)), s = c.s, key = r.key ?? s.key ?? 0, move = /** @type {any} */ (C.get('song.modulate'));
  // (a name that is not the usual one of its notes, as Bhairav thaat: the song keeps the name that was chosen)
  const other = !r.id && r.name !== 'My scale' && r.name !== S88Scale.called(r.steps);
  const x = r.id ? W.inSong(s, r.id) : W.compact({ kind: 'scale', ...(other ? { id: 'scale/named/' + r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: r.name, steps: r.steps.map((/** @type {number} */ v) => v * 100), period: 1200 } : { id: '', name: '', steps: r.steps.map((/** @type {number} */ v) => v * 100), period: 1200 }) });
  if (!x) return [];
  const between = r.steps.some((/** @type {number} */ v) => v % 1), th = { rhythm: '', tuning: '', ...s.theory, scale: x.id };
  if (between) x.name ||= r.steps.map((/** @type {number} */ v) => Math.round(v * 100) / 100).join(' ').slice(0, 24).replace(/ [\d.]*$/, (/** @type {string} */ t) => r.steps.join(' ').length > 24 ? '' : t);
  const stays = !!M.octave(s) && !ofScale(s);
  const ops = /** @type {Op[]} */ (move.run(c, { key, scale: stays && between ? inHalves(r.steps) : W.nearest(x, M.SCALES) }));
  if (stays) return s.theory || x.id ? ops.concat(remember(th, x.id ? x : undefined)) : ops;
  if (between) ops.push(O.set(['tuning'], W.tuning(x)), remember({ ...th, tuning: '' }, x.id ? x : undefined));
  else { if (ofScale(s)) ops.push(O.set(['tuning'], null)); if (s.theory || x.id) ops.push(remember(th, x.id ? x : undefined)); }
  return ops;
};
/** a scale of the shelf, or its tuning alone. A tuning that was chosen stays under a scale that has all its notes on the keys
 * @param {Song} s @param {WorldThing} x @param {boolean} [tuningOnly] @returns {Op[]} */
A.worldScaleOps = (s, x, tuningOnly) => {
  const none = { rhythm: '', scale: '', tuning: '' }, stays = !tuningOnly && !!s.tuning && !ofScale(s), tuning = W.tuning(x);
  if (stays && M.octave(s) && (x.period || 1200) === 1200) return [O.set(['scale'], inHalves(x.steps.map((/** @type {number} */ v) => v / 100))), remember({ ...none, ...s.theory, scale: x.id }, x)];
  if (stays && !tuning) return [O.set(['scale'], W.nearest(x, M.SCALES)), remember({ ...none, ...s.theory, scale: x.id }, x)];
  return [...(tuningOnly ? [] : [O.set(['scale'], W.nearest(x, M.SCALES))]), O.set(['tuning'], tuning), remember({ ...none, ...s.theory, ...(tuningOnly ? { tuning: x.id } : { scale: x.id, tuning: '' }) }, x)];
};
// ---- softened singers and sung syllables for examples with words
const SINGERS = /** @type {Record<string, { cons: number, vib: number, cut: number }>} */ ({
  'Cantor, sung': { cons: 50, vib: 14, cut: 82 },
  'Low chant, sung': { cons: 45, vib: 12, cut: 78 },
});
const VEL = { strong: 74, weak: 60 };
/** a sung preset, softened @param {string} name @param {Record<string, any>} [more] */
const soft = (name, more) => {
  const p = L.presetNamed('patches', name), s = SINGERS[name];
  if (!p || !L.patchFrom) return null;
  const q = L.patchFrom(p);
  if (M.singerOf(q)) { delete q.lyric; return q; } // (THE SINGER is soft enough)
  if (!s) return q;
  const op = (q.ops || []).find((/** @type {any} */ o) => o && o.type === 'VOICE');
  if (!op) return q;
  Object.assign(op, { style: 0, choir: 1, cons: s.cons, breath: 50 }, more || {});
  delete q.lyric;
  Object.assign(q, { filter: 1, cut: s.cut, res: 0, speech: Object.assign({}, q.speech, { vib: s.vib, glide: 50 }) });
  return q;
};
/** does a sound sing words? @param {string} name */
A.worldSings = name => !!SINGERS[name] || /^(Alto|Alto trio|Soprano), sung$/.test(name);
A.worldSoft = soft;

/** map a part's sung words and phonetic overrides onto its notes @param {any} raw @param {any[]} notes */
function wordNotes(raw, notes) {
  const words = String(raw.words || '').split(/\s+/).filter(w => w && w !== '|');
  const say = new Map(), strong = new Set();
  notes.forEach((n, i) => {
    const w = words[i] == null ? '' : words[i];
    if (w === '-') return;
    const isStrong = w[0] === '\'', word = isStrong ? w.slice(1) : w, bare = word.replace(/-$/, '');
    say.set(n.s, { w: word, ph: raw.say && raw.say[bare] || '' });
    if (isStrong) strong.add(n.s);
  });
  return notes.map((n, i) => {
    const c = say.get(n.s);
    return M.note(Object.assign({}, n, {
      v: strong.has(n.s) ? VEL.strong : VEL.weak,
      w: c ? c.w : words[i] ? '-' : '',
    }, c && c.ph ? { ph: c.ph } : {}));
  });
}

/** an example's parts, each on a track of its own, keeping notes, bends, scale, tuning and words @param {Song} s @param {WorldThing} x */
A.worldExampleOps = (s, x) => {
  const q = W.score(x), y = /** @type {any} */ (x), rawParts = Array.isArray(y.parts) ? y.parts : [];
  const alone = s.tracks.every(empty), /** @type {Op[]} */ ops = [];
  const go = (/** @type {Op[]} */ l) => { ops.push(...l); d = O.applyAll(d, l); };
  let d = s, first = -1;
  const baseScale = y.scale ? (W.inSong(s, y.scale) || W.get(y.scale)) : null;
  const ownScale = y.scale || y.steps ? Object.assign({}, baseScale || x, y.steps ? { steps: y.steps } : {}) : null;
  const sameShelf = !!baseScale && baseScale === W.get(baseScale.id) &&
    (!y.steps || JSON.stringify(y.steps) === JSON.stringify(baseScale.steps));
  const scaleRec = sameShelf ? baseScale : ownScale;
  const tuning = typeof y.tuning === 'string' ? W.inSong(s, y.tuning) : null;
  const rawTune = typeof y.tuning === 'object' ? y.tuning : null;
  const source = tuning || scaleRec;
  const target = rawTune || (source?.steps ? W.tuning(source) : null);
  const key = y.bends || y.keyed ? (s.key > 6 ? s.key - 12 : s.key || 0) : 0;
  if (alone) {
    if (scaleRec?.steps) go(A.worldScaleOps(d, scaleRec, W.sort(scaleRec) === 'tuning'));
    if (tuning) go(A.worldScaleOps(d, tuning, true));
    if (rawTune) go([O.set(['tuning'], rawTune)]);
  }
  const placed = /** @type {number[]} */ ([]);
  for (let pi = 0; pi < q.parts.length; ++pi) {
    const part = q.parts[pi], raw = rawParts[pi] || {}, hasWords = !!raw.words;
    let t = d.tracks.findIndex((tr, i) => tr.mode < 2 && i > first && empty(tr));
    if (t < 0) {
      if (d.tracks.length >= A.maxTracks()) return null;
      t = d.tracks.length;
      go(E.addTrack(d, { name: part.name, mode: 0 }));
    }
    first = t; placed.push(t);
    const trOps = [
      O.set(['tracks', t, 'name'], part.name),
      O.set(['tracks', t, 'mode'], 0),
      O.set(['tracks', t, 'div'], 1)
    ];
    const lvl = raw.set && raw.set.level != null ? raw.set.level : raw.level;
    if (lvl != null) trOps.push(O.set(['tracks', t, 'level'], lvl));
    if (hasWords) trOps.push(O.set(['tracks', t, 'lang'], raw.lang || 'EN'), O.set(['tracks', t, 'sends'], [0, 0, 16]));
    go(trOps);
    const p = L.presetNamed('patches', part.sound);
    const patch = hasWords ? soft(part.sound) : p && L.patchFrom ? L.patchFrom(p) : null;
    if (patch) {
      // Keep the intervals between the operators, and leave the preset alone.
      const fine = (part.tune || 0) + (raw.set && raw.set.fine || 0);
      if (fine && patch.instrument) patch.tuningCents = (patch.tuningCents || 0) + fine;
      else if (fine) for (const op of patch.ops) if (op.type !== 'OFF') op.fine = (op.fine || 0) + fine;
      go([O.replaceSound(['tracks', t, 'patch'], patch)]);
    }
    /** @type {Note[]} */
    let notes = hasWords ? wordNotes(raw, part.notes) : part.notes;
    const bends = y.bends && y.bends[part.name];
    const destination = d.tracks[t].tuning || d.tuning;
    if (bends || key || source || rawTune) {
      notes = notes.map((n, i) => {
        const [late, curve] = bends?.[i] || [0, null];
        const out = { ...n, n: Math.max(0, Math.min(127, n.n + key)) };
        if (late) out.o = late;
        // Bends are relative to the pitch the destination key already plays.
        const pitch = (/** @type {any} */ tuning) => window.S88TuningLine.placeOf({ key: s.key, ref: s.ref, tuning }, null, out.n);
        const want = pitch(target);
        const have = pitch(destination);
        const shift = (source || rawTune) && want != null && have != null ? want - have : 0;
        const bend = curve || (shift ? [0, 0] : null);
        if (bend) {
          const b = bend.map((/** @type {number} */ z, /** @type {number} */ k) =>
            k % 2 ? Math.round((z + shift) * 1e5) / 1e5 : z);
          out.x = { ...out.x, b };
        }
        return out;
      });
    }
    go(E.replacePattern(d, t, d.tracks[t].cur || 0, /** @type {any} */ ({ len: q.len, notes })));
  }
  // Part numbers belong to the example. The free tracks in a song need not be adjacent.
  placed.forEach((t, i) => {
    const to = placed[rawParts[i]?.playsInto];
    if (to != null) go(E.playInto(d, t, to));
  });
  if (alone) {
    go([O.set(['bpm'], x.bpm), ...d.sections.map((_, k) => O.set(['sections', k, 'bars'], Math.max(1, Math.ceil(q.len / 16))))]);
  }
  return { ops, t: first };
};
/** a scale's own way up and down, and its phrases, on a track of its own @param {Song} s @param {WorldThing} x */
const phraseOps = (s, x) => {
  let t = s.tracks.findIndex(tr => tr.mode < 2 && empty(tr));
  let d = s; const /** @type {Op[]} */ ops = [], go = (/** @type {Op[]} */ l) => { ops.push(...l); d = O.applyAll(d, l); };
  if (t < 0) { if (s.tracks.length >= A.maxTracks()) return []; t = s.tracks.length; go(E.addTrack(s, { name: W.trackName(x), mode: 0 })); }
  const preset = L.presetNamed('patches', A.worldSound(x));
  if (preset) go([O.replaceSound(['tracks', t, 'patch'], L.patchFrom(preset))]);
  const notes = W.phrase(x, 60 + (W.fits(x) ? s.key || 0 : 0));
  const end = Math.max(16, ...notes.map(n => n.s + n.l)), len = Math.min(256, Math.ceil(end / 16) * 16);
  go([O.set(['tracks', t, 'name'], W.trackName(x)), O.set(['tracks', t, 'mode'], 0), O.set(['tracks', t, 'div'], 1)]);
  go(E.replacePattern(d, t, d.tracks[t].cur || 0, /** @type {any} */ ({ len, notes: notes.filter(n => n.s < len) })));
  if (d.tracks.every((tr, i) => i === t || empty(tr))) go(d.sections.map((_, k) => O.set(['sections', k, 'bars'], len / 16)));
  return ops;
};
// what a scale or a tuning is heard on: the nearest instrument we have to one that plays it
const SOUND = /** @type {[RegExp, string][]} */ ([
  [/india/, 'Sitar, model'],
  [/arab|iran|turkey/, 'Oud, model'],
  [/japan|korea/, 'Koto, model'],
  [/china/, 'Flute, model'],
  [/java|bali/, 'Gamelan, FM'],
  [/ethiopia/, 'Harp, model'],
  [/west-africa\/gyil/, 'Marimba, model'],
  [/west-africa/, 'Harp, model'],
  [/zimbabwe/, 'Kalimba, model'],
  [/uganda/, 'Xylophone, model'],
  [/thailand|mozambique/, 'Marimba, model'],
  [/bohlen/, 'Clarinet, model'],
  [/^tuning/, 'Pipe organ, model'],
]);
A.worldSound = x => (SOUND.find(q => q[0].test(x.id)) || [null, 'Grand piano, model'])[1];
/** a song of its own that plays a thing, to hear it with the open song left alone @param {WorldThing} x */
A.worldSong = async x => {
  await Promise.all([L.presetsReady('kits'), L.presetsReady('patches')]); let s = /** @type {Song} */ (JSON.parse(JSON.stringify(A.INIT.song()))); const was = A.U.track; A.U.track = 0;
  try {
    if (W.sort(x) === 'rhythm') { const r = A.worldRhythmOps(s, x); if (r) s = O.applyAll(s, r.ops); }
    else if (W.sort(x) === 'example') { const r = A.worldExampleOps(s, x); if (r) s = O.applyAll(s, r.ops); }
    else {
      s = O.applyAll(s, A.worldScaleOps(s, x, W.sort(x) === 'tuning'));
      s.bpm = 96;
      s = O.applyAll(s, phraseOps(s, x));
    }
  } finally { A.U.track = was; }
  return s;
};
/** the scale the song keeps to, or null */
A.worldNow = () => W.now(M.song);

/** Keep only the private records still named by the song, including a guide
 * left behind when the player chooses another rhythm.
 * @param {NonNullable<Song['theory']>} th @param {WorldThing} [x] */
function remember(th, x) {
  const ids = [th.rhythm, th.scale, th.tuning, th.guide, th.example];
  const own = (th.own || []).filter(r => ids.includes(r.id) && r.id !== x?.id);
  if (x && x !== W.get(x.id) && (th.own?.includes(x) || !window.S88TheoryShelf?.get(x.id))) own.push(x);
  if (own.length) th.own = own;
  else delete th.own;
  return O.set(['theory'], ids.some(Boolean) ? th : null);
}

/** @param {CommandArgs} a */
function got(a) {
  if (!a.thing) return W.inSong(M.song, a.id);
  const r = a.thing;
  const kind = r.pulses ? 'rhythm' : r.bpm ? 'melody' : r.kind === 'tuning' ? 'tuning' : 'scale';
  const slug = String(r.name || 'mine').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mine';
  const id = a.id || kind + '/mine/' + slug;
  return { ...r, id };
}
C.defs('global', [
  { id: 'theory.use', outside: 'it waits for a book to come', args: { id: 'str?', thing: 'obj?', play: 'bool?', tempo: 'bool?', notes: 'list?', swing: 'num?' }, label: 'USE A THING OF THE SHELF', icon: 'star', tip: 'Put a rhythm, a scale, a tuning or an example of the theory shelf in the song, by its name there: rhythm/north-india/tintal',
    when: (c, a) => !!(a.id || a.thing), whyNot: 'Say which one, as in id="rhythm/north-india/tintal"', gen: (c, r) => { const l = W.all(); return { id: l.length ? l[Math.floor(r() * l.length)].id : 'rhythm/north-india/tintal' }; },
    run: async (c, a) => {
      await Promise.all([A.worldReady(), L.presetsReady('kits'), L.presetsReady('patches')]); const x = got(a); if (!x) { Host.say('The shelf has no ' + a.id); return []; }
      if (a.thing && !W.valid(x)) { Host.say('Check the record and its size'); return []; }
      const s = M.song, kind = W.sort(x); /** @type {Op[]} */ let ops = [];
      if (kind === 'rhythm') { const r = A.worldRhythmOps(s, x, a.tempo === false, a.notes); if (!r) { Host.say(A.maxTracks() + ' tracks is the most'); return []; } ops = r.ops; if (a.swing) ops = ops.concat(O.set(['swing'], a.swing)); setTimeout(() => A.selectTrack(r.t), 0); }
      else if (kind === 'example') { const r = A.worldExampleOps(s, x); if (!r) { Host.say(A.maxTracks() + ' tracks is the most'); return []; } ops = r.ops; }
      else { ops = A.worldScaleOps(s, x, kind === 'tuning'); if (a.play) ops = ops.concat(phraseOps(O.applyAll(s, ops), x)); }
      if (kind === 'example' && a.thing) {
        const th = { rhythm: '', scale: '', tuning: '', ...O.applyAll(s, ops).theory, example: x.id };
        ops.push(remember(th, x));
      }
      Host.say(kind === 'example' ? x.name + ' is in the song' : 'The song is in ' + x.name); if (a.play) setTimeout(() => { if (!A.playing || !A.playing()) C.exec('transport.play'); }, 0);
      return ops;
    } },
  { id: 'scale.write', args: { text: 'str' }, label: 'WRITE A SCALE', icon: 'pencil', words: ['scale', 'mode', 'raga', 'maqam', 'custom scale', 'type'],
    tip: 'Put the song in any scale: by its name, or by its notes. The notes and chords move with it',
    examples: [{ say: 'a mode, on a key', args: { text: 'D dorian' } }, { say: 'by its notes, in semitones over the key', args: { text: '0 1 4 5 7 8 11' } }, { say: 'with notes between the keys', args: { text: '0 2 3.5 5 7 9 10.5' } }, { say: 'by its degrees', args: { text: '1 2 b3 4 5 6 b7' } }, { say: 'a mode of any scale', args: { text: 'harmonic minor mode 5' } }],
    spares: ['song.scale', 'song.modulate'], when: (c, a) => !S88Scale.read(a.text, c.s).error, whyNot: (c, a) => S88Scale.read(a.text, c.s).error || '',
    gen: (c, r) => { const l = S88Scale.all(); return { text: r() < 0.7 ? l[Math.floor(r() * l.length)].name : ['D dorian', '0 2 3.5 5 7 9 10.5', '1 2 b3 4 5 6 b7', '0 1 4 5 7 8 11'][Math.floor(r() * 4)] }; },
    run: (c, a) => A.scaleOps(c, a.text) },
  { id: 'theory.clear', args: { what: 'str?' }, label: 'LET GO OF THE THEORY', icon: 'trash', tip: 'Leave a rhythm\'s cycle, a scale or a tuning: rhythm, scale, tuning, or all of them. The notes stay', requires: undefined,
    when: (c, a) => a.what == null || ['rhythm', 'scale', 'tuning'].includes(a.what), whyNot: 'It lets go of a rhythm, a scale or a tuning', gen: (c, r) => ({ what: ['rhythm', 'scale', 'tuning'][Math.floor(r() * 3)] }),
    run: (c, a) => {
      const th = /** @type {NonNullable<Song['theory']>} */ ({ rhythm: '', scale: '', tuning: '', guide: '', ...c.s.theory });
      const all = !a.what, ops = /** @type {Op[]} */ ([]);
      if (all || a.what === 'rhythm') { th.rhythm = ''; if (c.s.meter) ops.push(O.set(['meter'], null)); }
      // (a tuning that came with the scale goes with it; one that was chosen stays)
      if (all || a.what === 'tuning' || a.what === 'scale' && ofScale(c.s)) { th.tuning = ''; if (c.s.tuning) ops.push(O.set(['tuning'], null)); }
      if (all || a.what === 'scale') th.scale = '';
      if (all) delete th.example;
      return ops.concat(c.s.theory ? [remember(th)] : []); } },
  { id: 'theory.guide', outside: 'it waits for a book to come', place: 'theory.guide', placeArg: 'id', args: { id: 'str?' }, label: 'A TIMELINE AS A GUIDE', icon: 'ruler', tip: 'Show where a timeline falls, a clave or a bell, behind the drum editor\'s steps, to write against. Nothing is played. With no name, no guide',
    when: (c, a) => !a.id || !W.all().length || (W.inSong(M.song, a.id) || { pulses: 0 }).pulses > 0, whyNot: 'It takes a rhythm of the shelf, as in id="rhythm/caribbean/son-clave-3-2"', gen: () => ({ id: 'rhythm/caribbean/son-clave-3-2' }),
    run: async (c, a) => {
      await A.worldReady();
      if (a.id && !W.inSong(M.song, a.id)?.pulses) { Host.say('The shelf has no ' + a.id); return []; }
      return [remember({ rhythm: '', scale: '', tuning: '', ...M.song.theory, guide: a.id || '' })];
    } },
  { id: 'theory.fit', args: { t: 'int?' }, label: 'MOVE NOTES INTO THE SCALE', icon: 'noteRowsScale', tip: 'Move each note of the pattern to the nearest one the scale has. A scale with one way up and another down gives each note the way it is going',
    when: (c, a) => { const tr = c.s.tracks[a.t != null ? a.t : c.t]; return !!tr && tr.mode < 2 && tr.patterns[tr.cur || 0].notes.length > 0; }, whyNot: 'There are no notes in this pattern', gen: () => ({}),
    run: (c, a) => { const t = a.t != null ? a.t : c.t, tr = c.s.tracks[t], p = tr.cur || 0, o = M.octave(c.s, tr), sc = o ? null : W.now(c.s).scale, key = c.s.key || 0, notes = tr.patterns[p].notes, line = notes.map((n, i) => ({ n: n.n, s: n.s, i })).sort((x, y) => x.s - y.s || x.n - y.n);
      const ok = (/** @type {number} */ n, /** @type {number} */ way) => { if (!sc) return o ? o.in(n) : M.inScale(n, { key, scale: c.s.scale || 'MINOR' }); const q = W.say(sc, n - key); return q.in && (way > 0 ? q.up : way < 0 ? q.down : q.up || q.down); };
      return line.flatMap((x, k) => { const next = line.slice(k + 1).find(y => y.s > x.s), way = next ? Math.sign(next.n - x.n) : 0; if (ok(x.n, way)) return []; for (let d = 1; d < (o ? o.per : 12) / 2 + 1; ++d) for (const g of way < 0 ? [-d, d] : [d, -d]) if (ok(x.n + g, way)) return [O.set(['tracks', t, 'patterns', p, 'notes', x.i, 'n'], Math.max(0, Math.min(127, x.n + g)))]; return []; }); } },
  { id: 'theory.why', outside: 'it waits for a book to come', args: {}, label: 'WHY DOES THIS WORK', icon: 'mHELP', tip: 'What the song is made of, named: its cycle, the lines it shares with other music, its scale, its feel', gen: () => ({}),
    run: async c => { await A.worldReady(); const found = W.why(c.s); return /** @type {any} */ ({ found }); } },
]);
})();
