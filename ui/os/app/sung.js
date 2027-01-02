// STELLATE 88 core: the notes sung in a recording (docs/PITCH.md): found in it, put in tune, moved and timed. Each edit is a
// command; no drawing. The arithmetic is ui/os/doc/sung.js, and the engine makes the sound from clip.sung by itself.
//   t      the track (none given: the one in front)       k   the clip on it (none given: the one chosen)
//   notes  their numbers, 'all' the clip plays, or none given: those chosen
//   was    a drag gives the notes as they were when it began, so nothing is lost on the way
(function () {
'use strict';
const Host = window.S88Host, M = window.S88, U = window.S88State.U, C = window.S88C, O = window.S88Ops, E = window.S88Edits;
const A = window.S88App, K = window.S88Clips, N = window.S88Sung, clamp = Host.clamp;
const LONG = 600, CHORDS = 0.5; // (seconds listened to in one go; how much like chords is too much)

// ---- where a command works
const take = (/** @type {number} */ id) => (M.takes || []).find(t => t.id === id);
const T = { rate: (/** @type {number} */ id) => take(id)?.rate || 48000, len: (/** @type {number} */ id) => take(id)?.frames || 0 };
/** @type {Song | null} */ let clockOf = null; /** @type {any} */ let clockNow = null;
const clock = (/** @type {Song} */ s) => { if (clockOf !== s) { clockOf = s; clockNow = K.clock(s, M.tempoMap ? M.tempoMap(s) : null); } return clockNow; };
const tOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.t ?? c.t;
const trackOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => c.s.tracks[tOf(c, a)];
const clipsOf = (/** @type {any} */ tr) => (tr && tr.mode === 4 ? tr.clips || [] : []);
/** the clip a command means: the one said, the one chosen, or the first */
const kOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { if (a.k != null) return a.k; const l = clipsOf(trackOf(c, a)), k = U.audio ? U.audio.clip : 0; return l[k] ? k : 0; };
const clipOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => clipsOf(trackOf(c, a))[kOf(c, a)];
const geo = (/** @type {CommandCtx} */ c, /** @type {any} */ x) => K.geo(x, T, clock(c.s));

// ---- what is chosen: some notes of one clip
const st = () => { if (!U.sung) U.sung = { key: '', sel: [] }; return U.sung; };
const keyOf = (/** @type {number} */ t, /** @type {number} */ k, /** @type {any} */ x) => [t, k, x.media].join(':');
const chosen = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const x = clipOf(c, a); return x && st().key === keyOf(tOf(c, a), kOf(c, a), x) ? st().sel.filter((/** @type {number} */ i) => N.notes(x)[i]) : []; };
const choose = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a, /** @type {number[]} */ sel) => { st().key = keyOf(tOf(c, a), kOf(c, a), clipOf(c, a)); st().sel = [...new Set(sel)].sort((x, y) => x - y); };
const playedBy = (/** @type {CommandCtx} */ c, /** @type {any} */ x) => { const g = geo(c, x); return N.played(x, g.from, g.len); };
/** the notes a command changes. or: what none chosen means */
const idxOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a, or = 'none') => {
  const x = clipOf(c, a), all = N.notes(x);
  if (Array.isArray(a.notes)) return a.notes.filter((/** @type {any} */ i) => Number.isInteger(i) && all[i]);
  const sel = a.notes === 'all' ? [] : chosen(c, a);
  return sel.length ? sel : a.notes === 'all' || or === 'all' ? playedBy(c, x) : [];
};

// ---- when a command can run, and what stops it
const here = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const x = clipOf(c, a); return !!x && !x.comp && !!take(x.media); };
const some = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => here(c, a) && N.notes(clipOf(c, a)).length > 0;
const picked = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => some(c, a) && idxOf(c, a).length > 0;
const WHY = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
  const tr = trackOf(c, a), x = clipOf(c, a);
  if (!tr || tr.mode !== 4) return 'Choose a track of recordings first';
  if (!x) return 'There is no clip here';
  if (x.comp) return 'This part belongs to a comp. Flatten the comp first';
  if (!take(x.media)) return 'This recording is not here';
  return N.notes(x).length ? 'Choose some notes first' : 'Find the notes in this recording first';
};

/** the clip with these notes, as one change @param {CommandCtx} c @param {CommandArgs} a @param {readonly SungNote[]} list @returns {Op[]} */
const keep = (c, a, list) => {
  const x = clipOf(c, a), n = N.put(x, list);
  return O.equal(x.sung, n.sung) ? [] : [O.set(['tracks', tOf(c, a), 'clips', kOf(c, a), 'sung'], n.sung)];
};
const from = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.was || N.notes(clipOf(c, a));

// ======================================================================= the right pitches: the song's tuning, key and scale
/** the pitch a key of the keyboard plays on a track, in semitones (60 is C4), or null when it plays nothing */
const pitchOf = (/** @type {Song} */ s, /** @type {any} */ tr, /** @type {number} */ n) => /** @type {any} */ (window).S88TuningLine.pitchOf(s, tr, n);
/** @type {Map<string, number[]>} */ const kept = new Map();
/** the pitches a note may be put on, from the lowest. to: 'key' (the song's key and scale), 'scale' (the scale and key given), 'semitone' (every key) */
const pitches = (/** @type {Song} */ s, /** @type {any} */ tr, /** @type {any} */ a = {}) => {
  const tune = tr?.tuning || s.tuning, to = a.to || 'key', key = to === 'scale' && a.key != null ? a.key : s.key || 0, scale = to === 'scale' && isScale(a.scale) ? a.scale : s.scale;
  const id = JSON.stringify([tune || 0, s.ref || 0, tr?.mode === 3, s.key, to === 'semitone' ? 0 : [key, scale]]), was = kept.get(id); if (was) return was;
  const twelve = !tune || !tune.scale?.length || (tune.size || tune.map?.length || tune.scale.length) === 12; // (a scale of another size is its own scale: all its steps are right)
  const out = new Set(/** @type {number[]} */ ([]));
  for (let n = 0; n < 128; ++n) { if (to !== 'semitone' && twelve && !M.inScale(n, { ...s, key, scale })) continue; const p = pitchOf(s, tr, n); if (p != null && p >= 0 && p <= 127) out.add(Math.round(p * 1000) / 1000); }
  const list = [...out].sort((x, y) => x - y); if (kept.size > 20) kept.clear(); kept.set(id, list); return list;
};
const TO = ['key', 'scale', 'semitone'], isScale = (/** @type {any} */ v) => !!M.scaleSteps(v);

// ======================================================================= listening: the engine finds the notes, away from the page
/** what is known of each recording. busy: the listen under way; curve, sure, chords: what the last one heard; why: what stopped it @type {Map<number, any>} */
const heard = new Map();
const of = (/** @type {number} */ media) => { if (!heard.has(media)) heard.set(media, {}); return heard.get(media); };
const CANNOT = 'This version cannot listen for notes yet', NONE = 'No notes were found. The pitch may be too unsteady, or there is only speech or noise', MANY = 'This sounds like chords. Only one note at a time can be put in tune: a voice, a flute, a bass';
/** @param {number} media @param {number} at @param {number} len @returns {Promise<any>} */
const ask = async (media, at, len) => {
  /** @type {any} */ let r = null;
  try { r = await M.call('sungFind', { media, from: at, len }); } catch (e) { return { error: String(e && /** @type {any} */ (e).message || e) }; }
  if (!r || typeof r !== 'object') return { cannot: true, error: CANNOT }; // (an engine without it answers nothing)
  return r.error || !Array.isArray(r.notes) ? { error: String(r.error || CANNOT) } : r;
};
const learn = (/** @type {number} */ media, /** @type {any} */ r, /** @type {number} */ at, /** @type {number} */ len) =>
  Object.assign(of(media), {
    curve: r.curve && Array.isArray(r.curve.semis) ? r.curve : null,
    sure: r.sure ?? 1, chords: r.chords ?? 0,
    at, len, found: N.notes(N.found({}, r.notes, at, len)),
  });
A.sung = {
  of, clip: clipOf, geo, pitches, pitchOf, chosen, played: playedBy, T,
  words: { cannot: CANNOT, none: NONE, many: MANY },
  /** whether the engine can listen @returns {Promise<boolean>} */
  able: async () => { try { const r = /** @type {any} */ (await M.call('sungState', {})); return !!r && typeof r === 'object' && 'ready' in r; } catch { return false; } },
  /** the measured pitch of a recording whose notes are known, asked for once. It is not in the song @returns {Promise<boolean>} whether there is something new to draw */
  curve: async (/** @type {any} */ x) => {
    const h = of(x.media); if (h.curve || h.asked || h.busy) return false; h.asked = true;
    const [at, len] = part(x), r = await ask(x.media, at, len); if (r.error) return false; learn(x.media, r, at, len); return true;
  },
  /** What a fresh listen would replace, including cuts, joins and missing notes. */
  replacesEdits: (/** @type {any} */ x) => {
    const [at, len] = part(x), h = of(x.media);
    const heard = N.notes(x).filter(n => n.b > at && n.a < at + len);
    if (h.at === at && h.len === len) return !O.equal(heard, h.found);
    return heard.some(N.edited);
  },
  /** the listen under way for a recording is let go: what it finds is not used */
  stop: (/** @type {number} */ media) => { const h = of(media); if (!h.busy) return false; h.busy.stopped = true; h.busy.end(null); h.busy = null; return true; },
};
/** what to listen to: all of a recording, or, of a long one, what the clip plays @returns {[number, number]} */
const part = (/** @type {any} */ x) => { const all = T.len(x.media), at = x.from || 0; return all <= LONG * T.rate(x.media) ? [0, all] : [at, Math.min(x.len || all - at, all - at)]; };
/** @param {CommandCtx} c @param {CommandArgs} a @returns {Promise<Op[]>} */
const find = async (c, a) => {
  const t = tOf(c, a), k = kOf(c, a), x = clipOf(c, a), h = of(x.media), song = M.song.id, [at, len] = part(x);
  if (h.busy) A.sung.stop(x.media);
  /** @type {any} */ const job = { since: performance.now() }, stopped = new Promise(ok => { job.end = ok; }); h.busy = job; h.why = '';
  const r = /** @type {any} */ (await Promise.race([ask(x.media, at, len), stopped]));
  if (job.stopped || !r) return [];
  h.busy = null;
  const no = r.error ? r.error : (r.chords ?? 0) > CHORDS ? MANY : !r.notes.length ? NONE : '';
  if (no) { h.why = no; h.kind = r.cannot ? 'cannot' : r.error ? 'error' : r.notes.length ? 'many' : 'none'; throw new Error(no); }
  learn(x.media, r, at, len);
  const now = C.ctx(), y = clipsOf(now.s.tracks[t])[k];
  if (M.song.id !== song || !y || y.media !== x.media) { Host.say('That clip has gone. Its notes were not kept'); return []; }
  const all = N.found(y, r.notes, at, len), list = N.notes(all), count = playedBy(now, all).length; st().key = ''; st().sel = [];
  Host.say(count === 1 ? 'Found 1 note' : 'Found ' + count + ' notes');
  return [O.set(['tracks', t, 'clips', k, 'sung'], { v: 1, notes: list })];
};

// ======================================================================= to and from ordinary notes
/** where a note is heard on the song, each time round: [start, end] in sixteenths */
const spans = (/** @type {any} */ x, /** @type {any} */ g, /** @type {any} */ n) => {
  const u = (/** @type {number} */ f) => clamp(x.rev ? g.from + g.len - f : f - g.from, 0, g.len), p = u(N.start(n)), q = u(N.end(n)), lo = Math.min(p, q), hi = Math.max(p, q);
  return hi <= lo ? [] : Array.from({ length: g.loops }, (_, i) => [g.place(i * g.len + lo + 1e-6), g.place(i * g.len + hi - 1e-6)]);
};
A.sung.spans = spans;
/** the sung notes of a clip as notes of the keyboard, in quarters from the song's start */
const asNotes = (/** @type {CommandCtx} */ c, /** @type {any} */ x, /** @type {number[]} */ idx) => {
  const g = geo(c, x), curve = of(x.media).curve, all = N.notes(x), tr = c.s.tracks[c.t], keys = Array.from({ length: 128 }, (_, n) => pitchOf(c.s, tr, n));
  const selected = idx.flatMap(i => {
    const note = all[i];
    return note ? [{ note, loud: (N.loudest(curve, note.a, note.b) ?? 0) + (note.gain || 0) }] : [];
  }), top = Math.max(...selected.map(x => x.loud));
  const key = (/** @type {number} */ p) => { let best = 60, d = 1e9; keys.forEach((q, n) => { if (q != null && Math.abs(q - p) < d) { d = Math.abs(q - p); best = n; } }); return best; };
  return selected.flatMap(({ note, loud }) => spans(x, g, note).map(([s, e]) => ({ t: s / 4, d: Math.max(0.02, (e - s) / 4), n: key(N.pitch(note)), v: Math.round(clamp(112 + (loud - top) * 2.2, 20, 127)) }))).sort((p, q) => p.t - q.t);
};
/** the notes put on a track that is there: what it plays in those parts of the song gives way to them. fresh: the song with them on a track of their own, last */
const into = (/** @type {any} */ fresh, /** @type {number} */ t) => {
  const last = fresh.tracks.length - 1, tr = fresh.tracks[t], add = fresh.tracks[last], DIV = [2, 1, 0.5, 4 / 3, 2 / 3], by = DIV[add.div ?? 1] / DIV[tr.div ?? 1], n0 = tr.patterns.length;
  if (n0 + add.patterns.length > E.PATTERNS_MAX) throw new Error('That track has no room for ' + add.patterns.length + ' more patterns');
  for (const p of add.patterns) {
    if (p.len * by > 256 || !Number.isInteger(p.len * by)) throw new Error('That track’s steps are of another size. Use a new track');
    p.len *= by; p.lanes = []; p.notes = p.notes.map((/** @type {any} */ n) => { const s = (n.s + (n.o || 0) / 100) * by, q = Math.floor(s + 1e-6), o = Math.round((s - q) * 100), { o: _, ...rest } = n; void _; return { ...rest, s: q, l: n.l * by, ...(o ? { o } : {}) }; });
  }
  tr.patterns.push(...add.patterns);
  for (const sc of fresh.scenes) { const p = sc.pats[last]; if (p >= 0) sc.pats[t] = n0 + p; sc.pats.length = last; }
  fresh.tracks.pop(); return fresh;
};
/** @param {CommandCtx} c @param {CommandArgs} a */
const write = async (c, a) => {
  const x = clipOf(c, a), idx = idxOf(c, a, 'all'), notes = asNotes({ ...c, t: tOf(c, a) }, x, idx), L = window.S88L, S = window.S88Score, song = M.song, name = String(a.name || (x.name || trackOf(c, a).name) + ' notes').slice(0, 21);
  await Promise.all(['patches', 'kits'].map(k => L.presetsReady(k)));
  if (M.song !== song) throw new Error('The song changed meanwhile. Try again');
  const score = { name, tempos: [{ t: 0, bpm: song.bpm || 120 }], meters: [], keys: [], marks: [], parts: [{ id: 'p', name, program: 0, drums: false, notes }] };
  const room = a.to == null ? song : { ...song, tracks: song.tracks.slice(0, 16) }, made = S.toSong(score, { patches: L.loadPresets('patches') || [], kits: L.loadPresets('kits') || [], into: room });
  if (!A.setSong(a.to == null ? made.song : into(made.song, a.to), null, { opening: false, label: 'WRITE THE NOTES', quiet: true })) throw new Error(A.songNo);
  Host.say(notes.length === 1 ? 'Wrote 1 note' : 'Wrote ' + notes.length + ' notes'); return { notes: notes.length, track: a.to ?? M.song.tracks.length - 1 };
};
/** the pitch of the notes of a track under each sung note: the one it shares most time with @param {CommandCtx} c @param {CommandArgs} a @returns {Op[]} */
const match = (c, a) => {
  const x = clipOf(c, a), g = geo(c, x), src = window.S88Score.fromSong(c.s).parts.find((/** @type {any} */ p) => p.t === a.from), list = src ? src.notes : [], sung = from(c, a); let missed = 0;
  const out = N.change(sung, idxOf(c, a, 'all'), (/** @type {any} */ n) => {
    const at = spans(x, g, n)[0], here1 = N.pitch(n); if (!at) return n;
    let best = null, most = 0.05; for (const q of list) { const share = Math.min(at[1], (q.t + q.d) * 4) - Math.max(at[0], q.t * 4), p = pitchOf(c.s, c.s.tracks[a.from], q.n); if (p != null && share > 0 && (share > most + 0.01 || (best != null && Math.abs(share - most) <= 0.01 && Math.abs(p - here1) < Math.abs(best - here1)))) { best = p; most = share; } }
    if (best == null) { ++missed; return n; }
    return { ...n, to: a.octave ? best + 12 * Math.round((here1 - best) / 12) : best };
  });
  if (missed) Host.say(missed === 1 ? '1 note has nothing to match, and stays' : missed + ' notes have nothing to match, and stay');
  return keep(c, a, out);
};

// ======================================================================= heard by itself: a pitch, and a note as it was tuned
/** the note whose tuned voice is listened for: the engine makes it in parts, and the first 600 ms of it are kept as they come
 * @type {{ t: number, k: number, i: number, media: number, sung?: any, left?: Float32Array, right?: Float32Array, rate: number, got: number, until: number, over?: (ok: boolean) => void } | null} */
let waits = null;
let rung = -1; // (the pitch of the tone that was asked for last)
const clipNow = (/** @type {NonNullable<typeof waits>} */ w) => { const x = clipsOf(M.song.tracks[w.t])[w.k]; return x && x.media === w.media && N.notes(x)[w.i] ? x : null; };
/** @param {{ media: number, sung: any }} job @param {number} from @param {Float32Array} data left and right in turn */
const madePart = (job, from, data) => {
  const w = waits, x = w && w.media === job.media && clipNow(w); if (!w || !x || !O.equal(x.sung, job.sung)) return;
  const g = K.geo(x, T, clock(M.song)), n = N.notes(x)[w.i], a = Math.max(g.from, N.start(n)), b = Math.min(g.from + g.len, N.end(n));
  const len = Math.min(b - a, Math.round(g.rate * 0.6)), start = x.rev ? b - len : a, lo = Math.max(start, from), hi = Math.min(start + len, from + data.length / 2); if (hi <= lo) return;
  if (!w.left || !w.right || !O.equal(w.sung, job.sung)) { w.sung = job.sung; w.left = new Float32Array(len); w.right = new Float32Array(len); w.rate = g.rate; w.got = 0; }
  for (let f = lo; f < hi; ++f) { const to = x.rev ? b - f - 1 : f - start; w.left[to] = data[(f - from) * 2] ?? 0; w.right[to] = data[(f - from) * 2 + 1] ?? 0; }
  w.got += hi - lo; voiceReady();
};
/** it is heard once it is all there, if it is still what the clip says */
const voiceReady = () => {
  const w = waits, x = w && clipNow(w); if (!w?.over || !w.left || w.got < w.left.length || !x || !O.equal(x.sung, w.sung)) return;
  waits = null; if (A.playing() || Host.now() > w.until) return w.over(false);
  void A.beside.sound('sung', { left: w.left, right: w.right, rate: w.rate, gain: 0.65, fade: 0.01 }).then(w.over);
};
const listenFor = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
  waits?.over?.(false); Host.sungParts(madePart);
  const w = /** @type {NonNullable<typeof waits>} */ ({ t: tOf(c, a), k: kOf(c, a), i: a.note, media: clipOf(c, a).media, rate: 48000, got: 0, until: 0 });
  return waits = w;
};
const hearNo = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.key != null ? trackOf(c, a) && pitchOf(c.s, trackOf(c, a), a.key) != null ? '' : 'This key plays nothing here'
  : a.note == null ? a.pitch >= 0 && a.pitch <= 127 ? '' : 'Say a note of the recording, a key or a pitch' : !some(c, a) ? WHY(c, a) : N.notes(clipOf(c, a))[a.note] ? '' : 'There is no such note';

// ======================================================================= the commands
const one = { t: 'int?', k: 'int?' }, many = { ...one, notes: 'list|str?' }, was = { was: 'list?' };
const WALK = 'a recording with its notes found (sung.find)', base = { writes: ['tracks.*.clips'], whyNot: WHY, walk: WALK, gen: () => null };
const plays = (/** @type {any} */ tr) => !!tr && tr.mode !== 3 && tr.mode !== 4, rangeOk = (/** @type {CommandArgs} */ a) => Object.keys(N.SETTINGS).some(k => a[k] != null);
const least = (/** @type {any} */ g) => Math.round(g.rate * 0.02); // (a note is never shorter than 20 ms)
/** the frame of the take heard at a place on the song, the first time round */
const frameAt = (/** @type {any} */ x, /** @type {any} */ g, /** @type {number} */ s) => { const v = g.at(s), u = v - Math.max(0, Math.min(g.loops - 1, Math.floor(v / g.len))) * g.len; return x.rev ? g.from + g.len - u : g.from + u; };
A.sung.frameAt = frameAt;

C.defs('audio', [
  { ...base, id: 'sung.find', args: one, label: 'FIND THE NOTES', icon: 'ear', walk: 'an engine that listens', when: here, tip: 'Listen to a recording and find the notes sung or played in it, one at a time. The recording is not changed', run: find },
  { ...base, id: 'sung.stop', writes: [], args: one, label: 'STOP LISTENING', icon: 'stop', when: (c, a) => here(c, a) && !!of(clipOf(c, a).media).busy, whyNot: 'Nothing is being listened to', tip: 'Stop finding the notes of a recording. What it has already is kept', run: (c, a) => { A.sung.stop(clipOf(c, a).media); } },
  { id: 'sung.hear', outside: 'it is heard', writes: [], goes: true, args: { ...one, note: 'int?', key: 'int?', pitch: 'num?', voice: 'bool?' }, label: 'HEAR A PITCH', icon: 'speaker', walk: WALK,
    tip: 'Hear the pitch of a note found in a recording on a plain tone, or of a key, or any pitch (60 is middle C). voice: the start of the note as it was tuned, if the engine has made it within 600 ms',
    examples: [{ say: 'let me hear the first note', args: { note: 0 } }, { say: 'what does middle C sound like here', args: { key: 60 } }],
    when: (c, a) => !hearNo(c, a), whyNot: hearNo, gen: () => ({ pitch: 60 }),
    run: async (c, a) => {
      if (a.voice && a.note != null) {
        if (A.playing()) return false;
        const at = { t: tOf(c, a), k: kOf(c, a), i: a.note, media: clipOf(c, a).media }, w = waits && !waits.over && O.equal(at, { t: waits.t, k: waits.k, i: waits.i, media: waits.media }) ? waits : listenFor(c, a);
        w.until = Host.now() + 600; M.flush?.();
        return new Promise((/** @type {(ok: boolean) => void} */ done) => {
          w.over = done; setTimeout(() => { if (waits === w) { waits = null; done(false); } }, 600);
          voiceReady();
        });
      }
      const p = a.key != null ? pitchOf(c.s, trackOf(c, a), a.key) : a.note != null ? N.pitch(N.notes(clipOf(c, a))[a.note]) : a.pitch;
      if (a.note != null) { const w = waits; if (!w || w.over || w.i !== a.note || w.t !== tOf(c, a) || w.k !== kOf(c, a)) listenFor(c, a); if (A.beside.on === 'sung' && Math.abs(p - rung) <= 0.01) return true; }
      rung = p;
      return A.beside.sound('sung', { tones: [{ hz: 440 * 2 ** ((p - 69) / 12) }] });
    } },
  { ...base, id: 'sung.select', writes: [], args: many, label: 'CHOOSE NOTES', icon: 'noteSelect', when: some, tip: 'Choose notes found in a recording: their numbers, or all. With an empty list, none', run: (c, a) => choose(c, a, idxOf(c, a)) },
  { ...base, id: 'sung.snap', args: { ...many, to: 'str?', key: 'int?', scale: 'str?', amount: 'num?', drift: 'num?', ...was }, label: 'TUNE', icon: 'noteQuantise', when: (c, a) => some(c, a) && (a.to == null || TO.includes(a.to)) && (a.scale == null || isScale(a.scale)),
    whyNot: (c, a) => some(c, a) ? 'It goes to the key, a scale, or the nearest semitone' : WHY(c, a), tip: 'Bring notes to the nearest right pitch, by so much of the way: 0 is as sung, 100 is exact',
    run: (c, a) => keep(c, a, N.snap(from(c, a), idxOf(c, a, 'all'), pitches(c.s, trackOf(c, a), a), a.amount ?? 100, a.drift)) },
  { ...base, id: 'sung.move', args: { ...many, by: 'num?', cents: 'num?', steps: 'int?', to: 'num?', snap: 'str?', ...was }, label: 'MOVE THE NOTES', icon: 'hand', when: (c, a) => picked(c, a) && (a.by ?? a.cents ?? a.steps ?? a.to) != null && (a.snap == null || TO.includes(a.snap)),
    whyNot: (c, a) => picked(c, a) ? 'Say how far, or to which pitch' : WHY(c, a), tip: 'Move notes up or down: by semitones, cents or steps of the scale, or to a pitch. They can land on the key or on semitones',
    run: (c, a) => {
      const scale = pitches(c.s, trackOf(c, a)), right = a.snap ? pitches(c.s, trackOf(c, a), { to: a.snap }) : null;
      return keep(c, a, N.change(from(c, a), idxOf(c, a), (/** @type {any} */ n) => {
        const p0 = a.to ?? (a.steps ? N.stepped(scale, N.pitch(n), a.steps) : N.pitch(n)), p = p0 + (a.by || 0) + (a.cents || 0) / 100;
        return { ...n, to: right ? N.nearest(right, p) : p };
      }));
    } },
  { ...base, id: 'sung.set', args: { ...many, drift: 'num?', vib: 'num?', bend: 'num?', gain: 'num?', throat: 'num?' }, label: 'SHAPE THE NOTES', noIcon: 'settings', when: (c, a) => some(c, a) && rangeOk(a), whyNot: (c, a) => some(c, a) ? 'Say what to set: drift, vib, bend, gain or throat' : WHY(c, a),
    tip: 'How much of a note’s own movement stays: its slow drift, its vibrato and its slide in. With them its level and the size of the throat',
    run: (c, a) => { const set = Object.fromEntries(Object.keys(N.SETTINGS).filter(k => a[k] != null).map(k => [k, a[k]])); return keep(c, a, N.set(N.notes(clipOf(c, a)), idxOf(c, a, 'all'), set)); } },
  { ...base, id: 'sung.time', args: { ...many, start: 'num?', end: 'num?', by: 'num?', ...was }, label: 'MOVE IN TIME', icon: 'ruler', when: (c, a) => picked(c, a) && (a.start ?? a.end ?? a.by) != null, whyNot: (c, a) => picked(c, a) ? 'Say where it starts or ends, or how far it moves' : WHY(c, a),
    tip: 'Where a note starts and ends on the song, or how far notes move, in sixteenths. A note stops at its neighbour',
    run: (c, a) => {
      const x = clipOf(c, a), g = geo(c, x), l = from(c, a), idx = idxOf(c, a), n = l[idx[0]]; if (!n) return [];
      if (a.by) { const [s] = spans(x, g, n)[0] || [x.at], d = frameAt(x, g, s + a.by) - frameAt(x, g, s); return keep(c, a, N.shift(l, idx, d, g.all)); }
      let s = a.start == null ? null : frameAt(x, g, a.start), e = a.end == null ? null : frameAt(x, g, a.end); if (x.rev) [s, e] = [e, s];
      return keep(c, a, N.time(l, idx[0], s, e, g.all, least(g)));
    } },
  { ...base, id: 'sung.quantise', args: { ...many, grid: 'num?', amount: 'num?' }, label: 'NOTES TO THE GRID', icon: 'noteQuantise', when: (c, a) => some(c, a) && !clipOf(c, a).rev && !(/** @type {number} */ (a.grid) <= 0), whyNot: (c, a) => some(c, a) ? clipOf(c, a).rev ? 'Do this with the clip forwards. Reverse it after' : 'The grid is a number of sixteenths' : WHY(c, a),
    tip: 'Move the start of each note to the nearest line of the grid (in sixteenths), by so much of the way. Notes that touch go on touching',
    run: (c, a) => { const x = clipOf(c, a), g = geo(c, x), q = a.grid || 2, line = (/** @type {number} */ f) => frameAt(x, g, Math.round(g.place(clamp(f - g.from, 0, g.len)) / q) * q); return keep(c, a, N.quantise(N.notes(x), idxOf(c, a, 'all'), line, a.amount ?? 100, g.all, least(g))); } },
  { ...base, id: 'sung.split', args: { ...many, at: 'num?' }, label: 'SPLIT THE NOTE', icon: 'noteSplit', when: picked, tip: 'Cut a note in two at a place on the song, or in the middle. For when two notes were taken for one',
    run: (c, a) => {
      const x = clipOf(c, a), g = geo(c, x), l = N.notes(x), i = idxOf(c, a)[0], n = l[i];
      if (!n) return [];
      const f = a.at == null ? (n.a + n.b) / 2 : N.sungAt(n, frameAt(x, g, a.at)), out = N.split(l, i, f, (/** @type {number} */ p, /** @type {number} */ q) => N.middle(of(x.media).curve, p, q), least(g));
      if (out === l) { Host.say('Cut inside the note'); return []; } choose(c, a, [i, i + 1]); return keep(c, a, out);
    } },
  { ...base, id: 'sung.join', args: many, label: 'JOIN THE NOTES', icon: 'noteJoin', when: (c, a) => picked(c, a) && N.notes(clipOf(c, a)).length > 1, tip: 'Make neighbours one note. One note alone is joined to the next. For when one note was taken for two',
    run: (c, a) => { const x = clipOf(c, a), i = idxOf(c, a), out = N.join(N.notes(x), i, (/** @type {number} */ p, /** @type {number} */ q) => N.middle(of(x.media).curve, p, q)); if (out.length === N.notes(x).length) { Host.say('There is no note beside it to join'); return []; } choose(c, a, [Math.min(...i)]); return keep(c, a, out); } },
  { ...base, id: 'sung.remove', args: many, label: 'NOT A NOTE', icon: 'eraser', when: picked, tip: 'Forget a note that was found. Its sound stays, as it was sung', run: (c, a) => { const i = idxOf(c, a); choose(c, a, []); return keep(c, a, N.remove(N.notes(clipOf(c, a)), i)); } },
  { ...base, id: 'sung.reset', args: many, label: 'RESTORE NOTES', icon: 'undo', when: picked,
    tip: 'Restore the original pitch, timing, loudness and voice settings of the chosen notes. Give notes=all for all notes',
    run: (c, a) => keep(c, a, N.reset(N.notes(clipOf(c, a)), idxOf(c, a))) },
  { ...base, id: 'sung.notes', writes: undefined, args: { ...many, to: 'int?', name: 'str?' }, label: 'WRITE THE NOTES', icon: 'pencil', when: (c, a) => some(c, a) && (a.to == null ? c.s.tracks.length < 16 : plays(c.s.tracks[a.to]) && c.s.tracks.length < 16), whyNot: (c, a) => !some(c, a) ? WHY(c, a) : c.s.tracks.length >= 16 ? 'The song has 16 tracks, the most there can be' : 'Choose a track that plays notes',
    tip: 'Write what was sung as ordinary notes, with loudness as velocity, on a new track or on one that is there', run: write },
  { ...base, id: 'sung.match', args: { ...many, from: 'int', octave: 'bool?', ...was }, label: 'MATCH A TRACK', icon: 'link', when: (c, a) => some(c, a) && plays(c.s.tracks[a.from]), whyNot: (c, a) => some(c, a) ? 'Choose a track that plays notes' : WHY(c, a), tip: 'Move each note to the one another track plays with it. With octave, to that note in the octave it was sung in', run: match },
  { ...base, id: 'sung.harmony', writes: ['tracks', 'scenes.*.pats'], args: { ...one, by: 'int?', name: 'str?' }, label: 'ADD A HARMONY', icon: 'layers', when: (c, a) => some(c, a) && c.s.tracks.length < A.maxTracks(), whyNot: (c, a) => some(c, a) ? 'The song has ' + A.maxTracks() + ' tracks. Remove one first' : WHY(c, a),
    tip: 'A new track with the same clip, its notes moved by steps of the scale: 2 is a third above, -2 a third below',
    run: (c, a) => { const x = clipOf(c, a), scale = pitches(c.s, trackOf(c, a)), l = N.notes(x), by = clamp(a.by ?? 2, -21, 21), up = N.change(l, l.map((/** @type {any} */ _, /** @type {number} */ i) => i), (/** @type {any} */ n) => ({ ...n, to: N.stepped(scale, N.nearest(scale, N.pitch(n)), by) }));
      A.addTrack({ name: String(a.name || 'HARMONY').slice(0, 21), mode: 4, clips: [N.put(x, up)] }, { label: 'ADD A HARMONY' }); } },
]);
})();
