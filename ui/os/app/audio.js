// STELLATE 88 core: AUDIO, the takes (docs/STELLATE88.md 41) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const L = window.S88L;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const E = window.S88Edits;
const clamp = Host.clamp;
const A = window.S88App;
const msg = window.S88L10n.t;
 // (no tab: SAMPLE's, SOUND's and ARRANGE's way in)
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// the editor's tools, in the engine's names (Audio.h AUDIO_EDIT_NAMES); sel: needs a selection
/** @type {AudioTool[]} */
const TOOLS = [{ op: 'CUT', icon: 'del', sel: true, tip: 'Cut the selection out, onto the clipboard' }, { op: 'COPY', icon: 'dup', tip: 'Copy the selection (or the take) onto the clipboard' },
  { op: 'PASTE', icon: 'import', tip: 'Paste the clipboard at the selection (over it, if any)' }, { op: 'SILENCE', icon: 'mute', tip: 'Silence the selection (or the take)' },
  { op: 'REVERSE', icon: 'flip', tip: 'Reverse the selection (or the take)' }, { op: 'NORMALISE', icon: 'stairs', tip: 'Raise the selection (or the take) to full scale' },
  { op: 'FADE IN', icon: 'smooth', tip: 'Fade the selection (or the take) in' }, { op: 'FADE OUT', icon: 'slide', tip: 'Fade the selection (or the take) out' },
  { op: 'GAIN', icon: 'speaker', tip: 'Change the level of the selection (or the take) by GAIN' }, { op: 'CROP', icon: 'ruler', sel: true, tip: 'Keep the selection, nothing else' },
  { op: 'STRETCH', icon: 'full', tip: () => 'Make the selection (or the take) ' + stretchBy() + ' times longer at its own pitch, its attacks dissolved' }];
A.AUDIO_TOOLS = TOOLS;
/** what APPLY renders in: an insert of the track by its place, or -1, its EQ */
const fxSrc = (/** @type {number} */ k) => k < 0 ? 'EQ' : 'INSERT ' + (k + 1);
// STRETCH's window: how much of the sound each moment of it blurs together (frames; the engine's stretchTake)
const WINDOWS = [4096, 16384, 65536], STRETCH_SECS = 1200;
const stretchBy = () => { const v = st().by; return v == null ? 8 : v; };
const st = () => { if (!U.audio) U.audio = { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 }; return U.audio; };
const isAudio = (/** @type {CommandCtx} */ c) => c.tr.mode === 4;
const clips = (/** @type {CommandCtx} */ c) => /** @type {AudioClip[]} */ (c.tr.clips || []);
const clipOf = (/** @type {CommandCtx} */ c) => clips(c)[st().clip];
const takeOf = (/** @type {number} */ id) => (M.takes || []).find(x => x.id === id);
// a take's frames a second (none there: any)
const rateOf = (/** @type {{ media: number } | null | undefined} */ cl) => { const t = cl && takeOf(cl.media); return (t && t.rate) || 48000; };
const takeFrames = (/** @type {{ media: number } | null | undefined} */ cl) => { const t = cl && takeOf(cl.media); return t ? t.frames : 0; };
const selOk = () => { const s = st().sel; return !!(s && s[1] > s[0]); };
// a clip's length on the song in sixteenths (locked: its bars at its bpm; free: its seconds at the song's tempo)
A.clipSteps = (/** @type {AudioClip} */ cl, /** @type {number} */ bpm) => {
  const fr = Math.max(0, (cl.len && cl.len > 0 ? cl.len : Math.max(0, takeFrames(cl) - (cl.from || 0)))) * Math.max(1, cl.loops || 1), secs = fr / rateOf(cl);
  return secs / (60 / (cl.lock === 0 ? bpm : (cl.bpm || 120)) / 4);
};
const fmtStep = (/** @type {number} */ v) => { const b = Math.floor(v / 16), q = Math.floor((v % 16) / 4), r = Math.floor(v % 4); return (b + 1) + '.' + (q + 1) + (r ? '.' + (r + 1) : ''); }; // (a splice leaves a clip between the steps: the step it starts in)
const fmtSecs = (/** @type {number} */ f, /** @type {number} */ rate) => (f / rate).toFixed(f < rate * 10 ? 2 : 1) + ' S';
// where a new clip goes: after the track's last clip, on the next bar
const nextAt = (/** @type {CommandCtx} */ c) => { let e = 0; for (const cl of clips(c)) e = Math.max(e, (cl.at || 0) + A.clipSteps(cl, c.s.bpm || 120)); return Math.ceil(e / 16) * 16; };
/** ops on the track's recordings: the song is made as long as they are @param {CommandCtx} c @param {Op[]} ops @returns {Op[]} */
const fitted = (c, ops) => window.S88Cells.fitted(c.s, ops, Host.say);
const place = (/** @type {CommandCtx} */ c, /** @type {number} */ id, /** @type {number | null | undefined} */ at = undefined) => {
  const t = takeOf(id), T = ['tracks', c.t, 'clips'];
  if (!t || clips(c).length >= 256) return [];
  const cl = { media: id, at: at != null ? at : nextAt(c), from: 0, len: 0, loops: 1, fadeIn: 0, fadeOut: 0, gain: 0, lock: 1, bpm: t.bpm || c.s.bpm || 120 };
  st().clip = clips(c).length; st().sel = null;
  Host.say(t.name + ' on bar ' + (Math.floor(cl.at / 16) + 1));
  return fitted(c, [O.set(T, clips(c).concat([cl]))]);
};
// the takes the history points at (the song's, and every song an undo or a redo can bring back), the rest let go
let importing = false, pending = false;
/** the recordings of a song that came and is not open yet @type {number[]} */ let coming = [];
A.audioGc = () => {
  if (importing) { pending = true; return; }
  if (!M.audioGc) return;
  pending = false;
  const Doc = window.S88Doc, ids = new Set([...L.mediaOf(M.song), ...coming]);
  if (A.clipboardAudio) ids.add(A.clipboardAudio.media);
  const re = /"(?:media|firstMedia|latestMedia|worn)":(\d+)/g;
  for (const e of Doc.history.concat(Doc.future)) {
    const s = JSON.stringify(e);
    let m;
    while ((m = re.exec(s))) ids.add(+m[1]);
    for (const op of (e.ops || []).concat(e.inv || [])) {
      if (op.op === 'set' && /^(media|firstMedia|latestMedia|worn)$/.test(String(op.path.at(-1))))
        ids.add(op.value);
    }
  }
  return M.audioGc([...ids]);
};
window.S88Doc?.listeners.push((why, ops) => {
  if (why === 'load') delete A.clipboardAudio;
  if (why === 'load' && coming.length && L.mediaOf(M.song).some((/** @type {number} */ id) => coming.includes(id))) coming = [];
  if (why === 'load' || M.takes?.length && ops.some(op => !op.path.length)) setTimeout(A.audioGc, 0);
});

let imports = Promise.resolve(false);
/** the recordings of a song kept, and the song that plays them: nothing is opened */
A.keepRecorded = async came => { /** @type {any} */ let song = null; await A.openRecorded(came, () => true, (/** @type {any} */ s) => { coming = L.mediaOf(s); song = s; return true; }); return song; };
A.openRecorded = ({ song, media }, current, open) => {
  if (!media?.length) return Promise.resolve(current() && open(song));
  const accept = async () => {
    if (!current()) return false;
    const checked = window.S88Schema.readSong(song);
    await /** @type {any} */ (window).S88Takes?.ready();
    if (!current()) return false;
    importing = true;
    let opened = false;
    try {
      const map = await M.audioIn(media);
      const missing = media.find(m => !map[m.id]);
      if (missing) throw Error('There is no room for the recording ' + missing.name);
      opened = current() && open(L.remapMedia(checked, map));
      return opened;
    } finally {
      importing = false;
      if (!opened || pending) {
        await A.audioGc();
        await M.refreshTakes();
      }
    }
  };
  imports = imports.then(accept, accept);
  return imports;
};
/** A clip's fixed notes (docs/PITCH.md) after an edit that moves the take's frames. A note the edit goes through is let go.
 * @param {any[]} notes @param {string} op @param {number} from @param {number} to @param {number} grown how much longer the take is */
A.sungMoved = (notes, op, from, to, grown) => {
  const shift = (/** @type {any} */ n, /** @type {number} */ by) => {
    const m = { ...n, a: n.a + by, b: n.b + by };
    if (n.start != null) m.start = n.start + by;
    if (n.end != null) m.end = n.end + by;
    return m;
  };
  const before = (/** @type {any} */ n) => n.b <= from, after = (/** @type {any} */ n) => n.a >= to;
  if (op === 'CROP') return notes.filter(n => n.a >= from && n.b <= to).map(n => shift(n, -from));
  if (op === 'REVERSE') return notes.filter(n => before(n) || after(n) || (n.a >= from && n.b <= to)).map(n => {
    if (before(n) || after(n)) return n;
    const m = { ...n, a: from + to - n.b, b: from + to - n.a };
    delete m.start; delete m.end;
    if (n.end != null) m.start = from + to - n.end;
    if (n.start != null) m.end = from + to - n.start;
    return m;
  }).sort((x, y) => x.a - y.a);
  if (op === 'CUT' || op === 'PASTE' || op === 'STRETCH') return notes.filter(n => before(n) || after(n)).map(n => before(n) ? n : shift(n, grown));
  return notes;
};
// an edit of the chosen clip's take: a new take, the clip pointed at it (its trim kept inside the new length)
/** @param {CommandCtx} c @param {string} op @param {object} [opts] @returns {Promise<Op[]>} */
async function edit(c, op, opts) {
  const cl = clipOf(c), s = st().sel, k = st().clip; if (!cl) return [];
  const n = takeFrames(cl), from = s ? clamp(s[0], 0, n) : 0, to = s ? clamp(s[1], 0, n) : (op === 'PASTE' ? 0 : n);
  if (op === 'STRETCH') {
    const long = (to - from) * stretchBy();
    if (long > STRETCH_SECS * rateOf(cl)) { Host.say('That would last ' + Math.round(long / rateOf(cl) / 60) + ' minutes, and ' + STRETCH_SECS / 60 + ' is the most. Stretch it less, or select less'); return []; }
    opts = { by: stretchBy(), window: WINDOWS[st().window ?? 1] };
  }
  const id = await M.audioEdit(cl.media, op, from, to, Object.assign({ gain: st().gain, track: c.t, at: cl.at || 0 }, opts || {}));
  if (!(id > 0)) { Host.say(op === 'PASTE' ? 'Nothing to paste, or no room for it' : op === 'STRETCH' ? 'No room for it. Stretch it less, or select less' : 'That edit was refused'); return []; }
  await M.refreshTakes();
  if (op === 'COPY') { Host.say('Copied ' + fmtSecs(to - from, rateOf(cl))); return []; }
  const n2 = takeFrames({ media: id }), T = ['tracks', c.t, 'clips', k], ops = [O.set(T.concat('media'), id)];
  // Keep joins in source frames, including joins carried along by later edits.
  const cuts = (cl.cuts || []).flatMap(f => {
    if (op === 'CROP') return [f - from];
    if (f < from) return [f];
    if (f >= to) return [f + n2 - n];
    if (op === 'REVERSE') return [from + to - f];
    if (['CUT', 'PASTE', 'SILENCE', 'STRETCH'].includes(op)) return [];
    return [f];
  });
  if (op !== 'CROP') cuts.push(from, to + n2 - n);
  const joins = [...new Set(cuts.filter(f => f > 0 && f < n2))].sort((a,b) => a - b);
  if (joins.length || cl.cuts) ops.push(O.set(T.concat('cuts'), joins));
  if (cl.sung?.notes) {
    const notes = A.sungMoved(cl.sung.notes, op, from, to, n2 - n);
    if (notes !== cl.sung.notes) ops.push(O.set(T.concat('sung'), { ...cl.sung, notes }));
  }
  if (op === 'CROP') { ops.push(O.set(T.concat('from'), 0), O.set(T.concat('len'), 0)); st().sel = null; }
  else if ((cl.len || 0) > 0 || (cl.from || 0) > 0) { const f2 = Math.min(cl.from || 0, Math.max(0, n2 - 1)); if (f2 !== cl.from) ops.push(O.set(T.concat('from'), f2)); if (cl.len && cl.len > 0 && f2 + cl.len > n2) ops.push(O.set(T.concat('len'), Math.max(0, n2 - f2))); }
  if (op === 'STRETCH') { if (cl.len && cl.len > 0) ops.push(O.set(T.concat('len'), Math.min(n2 - (cl.from || 0), cl.len + n2 - n))); if (s) st().sel = [from, to + n2 - n]; }
  if (op === 'CUT') st().sel = null;
  if (op === 'PASTE') { const got = n2 - n + (to - from); st().sel = [from, from + Math.max(0, got)]; }
  Host.say(op + (s ? ' ' + fmtSecs(to - from, rateOf(cl)) : '') + ': a new take. UNDO brings the old one back');
  return fitted(c, ops);
}
/** a sound file's name on a clip, and on a row */
const plain = (/** @type {{ name: string }} */ f) => f.name.replace(/\.[^.]*$/, '').slice(0, 40) || msg('clips-recording');
/** a sound file kept as a recording of the song: its number. It throws what is wrong with the file, in words @param {File} f @returns {Promise<number>} */
A.keepSound = async f => {
  const library = window.S88Takes, id = library ? await library.fromFile(f) : await M.audioImport(window.S88PNG.toB64(new Uint8Array(await f.arrayBuffer())), plain(f));
  if (!(id > 0)) throw new Error("Couldn't read " + (f.name || 'that file') + ', or there is no room for it');
  if (!library) await M.refreshTakes();
  return id;
};
const importNo = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
  const tr = c.s.tracks[a.t ?? c.t];
  return a.add ? c.s.tracks.length >= A.maxTracks() ? msg('files-the-song-has-all-the-rows') : L.notHanded(a) : !tr ? 'There is no such track' : tr.mode !== 4 ? 'Make this an AUDIO track first' : (tr.clips || []).length >= 256 ? 'A track holds 256 clips' : L.notHanded(a);
};
/** sound files, each a take, and a clip of each on a track, one after another @param {CommandCtx} c @param {CommandArgs} a @returns {Promise<Op[]>} */
async function importTakes(c, a) {
  const song = c.s.id, t = a.t ?? c.t, grid = a.grid ?? 16, files = await L.allHanded(a, L.SOUNDS), list = (/** @type {string[]} */ x) => window.S88L10n.list?.(x) ?? x.join(', '), K = window.S88Clips;
  /** @type {string[]} */
  const bad = [];
  /** @type {{ media: number, name: string }[]} */
  const got = [];
  if (files.length) Host.say(msg('files-reading', { name: list(files.map(f => f.name)) }));
  for (const f of files) try { got.push({ media: await A.keepSound(f), name: plain(f) }); } catch { bad.push(f.name); }
  const no = bad.length ? msg('files-cannot-read', { files: list(bad) }) : '', s = M.song;
  if (!got[0]) { if (no) Host.say(no); return []; }
  const why = s.id !== song ? 'The song is another one now' : importNo({ ...c, s }, { t, add: a.add });
  if (why) { Host.say(why); return []; }
  const row = a.add ? s.tracks.length : t, had = a.add ? [] : s.tracks[t]?.clips || [], clock = K.clock(s, M.tempoMap ? M.tempoMap(s) : null), T = { rate: (/** @type {number} */ id) => rateOf({ media: id }), len: (/** @type {number} */ id) => takeFrames({ media: id }) };
  let at = a.at ?? had.reduce((/** @type {number} */ e, /** @type {any} */ x) => Math.max(e, Math.ceil(K.geo(x, T, clock).end / grid - 1e-6) * grid), 0);
  const first = at, clips = got.slice(0, 256 - had.length).map(x => {
    const clip = K.tidy({ media: x.media, at, name: x.name, lock: a.free ? 0 : 1, bpm: (!a.free && takeOf(x.media)?.bpm) || s.bpm || 120 });
    at = Math.ceil(K.geo(clip, T, clock).end / grid - 1e-6) * grid; return clip;
  });
  // (as many of them as the song has room for)
  for (let n = clips.length; n > 0; --n) {
    const on = clips.slice(0, n), all = had.concat(on).sort((/** @type {any} */ x, /** @type {any} */ y) => x.at - y.at), names = on.map((/** @type {any} */ x) => x.name);
    const ops = window.S88Cells.fitted(s, a.add ? window.S88Edits.addTrack(s, { name: names[0].slice(0, 24), mode: 4, clips: all }) : [O.set(['tracks', t, 'clips'], all)], n === 1 ? Host.say : undefined);
    const said = msg('files-dropped-in-row', { files: list(names), count: n, bar: Math.floor(first / 16) + 1 });
    if (ops.length) return A.sayOnEdit(ops, () => {
      if (a.add) A.selectTrack(row);
      if (A.U.track === row) { st().clip = all.indexOf(on.at(-1)); st().sel = null; }
      Host.say(no ? msg('app-two-sentences', { first: said, second: no }) : said);
    });
  }
  return [];
}
// ---- a part of a recording, or of a file, by itself
const PART = 65536, HEARD = 30; // (frames the engine hands over at a time; seconds heard at most)
/** the frames of a take from one to another, left and right, backwards when it is played so @param {number} id @param {number} from @param {number} len @param {boolean} [rev] */
const framesOf = async (id, from, len, rev) => {
  const left = new Float32Array(len), right = new Float32Array(len), library = window.S88Takes;
  for (let i = 0; i < len;) {
    const k = Math.floor((from + i) / PART), off = (from + i) % PART;
    const x = library?.part ? await library.part(id, k) : new Float32Array(window.S88PNG.fromB64(await M.call('audioPcm', id, k * PART, Math.min(takeOf(id)?.frames || 0, (k + 1) * PART))).buffer);
    const n = Math.min(len - i, (x?.length || 0) / 2 - off); if (!x || !(n > 0)) return null;
    for (let j = 0; j < n; ++j) { const to = rev ? len - 1 - i - j : i + j; left[to] = x[2 * (off + j)] ?? 0; right[to] = x[2 * (off + j) + 1] ?? 0; }
    i += n;
  }
  return { left, right, rate: rateOf({ media: id }) };
};
/** what a file came to, as long as it is held @type {WeakMap<File, { left: Float32Array, right: Float32Array, rate: number }>} */
const decoded = new WeakMap();
const soundIn = async (/** @type {File} */ f) => { const had = decoded.get(f) || await Host.decode(await f.arrayBuffer()); if (had) decoded.set(f, had); return had; };
/** @param {CommandArgs} a @returns {Promise<S88Sound | null>} */
const soundOf = async a => {
  const how = { gain: a.gain ?? 1, secs: a.secs ?? HEARD };
  if (a.media != null) {
    const all = takeFrames(/** @type {{ media: number }} */ (/** @type {unknown} */ (a))), from = clamp(Math.round(a.from || 0), 0, all);
    const got = await framesOf(a.media, from, Math.round(Math.min(a.len || all - from, all - from, HEARD * rateOf(/** @type {any} */ (a)))), !!a.rev);
    if (!got) Host.say(msg('clip-editor-missing'));
    return got && { ...got, ...how };
  }
  const f = await L.handed(a, L.SOUNDS), got = f && await soundIn(f);
  if (f && !got) Host.say(msg('files-cannot-read', { files: f.name }));
  return got && { ...got, ...how };
};
const hearNo = (/** @type {CommandArgs} */ a) => a.media != null ? !takeOf(a.media) ? 'There is no such take' : (a.from || 0) >= takeFrames(/** @type {any} */ (a)) || a.len != null && a.len < 1 ? 'There is nothing there in the recording' : '' : L.notHanded(a);
const hasTake = (/** @type {CommandCtx} */ c) => !!(clipOf(c) && takeOf(clipOf(c).media));
/** @type {Record<string, AudioClipField>} */
const CLIPF = { at: ['AT', 0, 1 << 20, 0, 4, 'Where the clip starts, by the beat'], loops: ['LOOPS', 1, 64, 1, 1, 'How many times the clip plays, end to end'],
  gain: ['GAIN', -60, 24, 0, 0.5, 'The clip\'s level, in dB'], fadeIn: ['FADE IN', 0, 48000 * 30, 0, 480, 'A fade in from the clip\'s start'],
  fadeOut: ['FADE OUT', 0, 48000 * 30, 0, 480, 'A fade out to the clip\'s end'], lock: ['LOCK', 0, 1, 1, 1, 'Locked, the clip keeps its bars at any tempo. Free, it plays at its own speed'] };
// needs (the walk's way in, tests/ui/walk.js): an AUDIO track first, then a clip on it (a take recorded)
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} */
const audNeeds = c => { if (!isAudio(c)) return ['track.mode', { v: 3 }]; if (clipOf(c) && takeOf(clipOf(c).media)) return null;
  const k = clips(c).findIndex(cl => takeOf(cl.media)); if (k >= 0) return ['audio.clip', { k }]; // (a clip whose take is here)
  const tk = (M.takes || []).find(t => t.kind === 'AUDIO'); return tk ? ['audio.place', { id: tk.id }] : ['audio.import', {}]; };
C.need('audio.track', isAudio, 'an AUDIO track in front');
/** why nothing can be recorded, or '' @param {CommandCtx} c @param {CommandArgs} a */
const recNo = (c, a) => !isAudio(c) ? 'Make this an AUDIO track first' : M.audioRec && M.audioRec.state > 0 ? 'It is recording already. Stop it first' : a.loop && !(a.from >= 0 && a.to > a.from) ? 'Say which bars go round: from, and to after it' : '';
/** @typedef {{ from: number, to: number, began: boolean, waited: number, prev: number, told: boolean }} Turning */
/** bars that go round while they are recorded: once the last is reached the engine is told where to go on at its end, and does so to the
 * sample. It is over when the recorder says so @param {Turning} r */
function turning(r) {
  const look = () => {
    const rec = M.audioRec, bar = M.heardSteps() / 16 % Math.max(1, E.songBars(M.song));
    if (rec.state > 0) r.began = true;
    if (!rec.state && !rec.armed && (r.began || ++r.waited > 300)) return void M.statusTo.delete(look);
    if (!A.playing()) return;
    if (r.prev >= 0 && (bar < r.prev - 0.3 || r.prev < r.from - 0.05 && bar >= r.from - 0.05)) r.told = false;
    if (!r.told && rec.state === 2 && bar >= r.to - 0.95 && bar < r.to - 0.02) { r.told = true; M.locate({ bar: r.from }); }
    r.prev = bar;
  };
  M.statusTo.add(look);
}
C.defs('audio', [
  { id: 'audio.import', outside: 'it reads a file', screen: 'It asks for a file', writes: ['tracks', 'scenes', 'sections'], needs: c => isAudio(c) ? null : ['track.mode', { v: 3 }], args: { file: 'str?', data: 'str?', name: 'str?', files: 'list?', t: 'int?', add: 'bool?', at: 'num?', grid: 'int?', free: 'bool?' }, label: (c, a) => a.free ? 'ADD AUDIO' : 'IMPORT AUDIO', short: 'IMPORT', icon: 'import',
    tip: 'Import a WAV, AIFF or FLAC as a take, with a clip on the next bar. Several follow each other, each on a bar. With no file it asks for one',
    examples: [{ say: 'put these recordings on a row of their own, from bar 5', args: { files: [{ file: 'verse' }, { file: 'chorus' }], add: true, at: 64, free: true } }],
    when: (c, a) => !importNo(c, a) && (a.grid == null || a.grid > 0), whyNot: (c, a) => importNo(c, a) || 'The grid is a number of sixteenths, 16 a bar', gen: () => ({}), run: importTakes },
  { id: 'audio.hear', outside: 'it is heard, and may ask for a file', screen: 'It asks for a file', args: { media: 'int?', from: 'num?', len: 'num?', rev: 'bool?', file: 'str?', data: 'str?', name: 'str?', gain: 'num?', secs: 'num?' }, writes: [], goes: true,
    label: 'HEAR A RECORDING', short: 'HEAR', icon: 'speaker', tip: 'Hear a recording of the song by itself, or a part of it: from and len in its own frames, rev backwards. Or a sound file: its bytes in base 64 (data), or the key it is held by (file). Neither: it asks for one. At most 30 seconds',
    examples: [{ say: 'let me hear the first second of that take', args: { media: 1, from: 0, len: 48000 } }],
    when: (c, a) => !hearNo(a), whyNot: (c, a) => hearNo(a), gen: (c, r) => { const ts = (M.takes || []).filter(t => t.kind === 'AUDIO'); return ts.length ? { media: ts[rnd(r, ts.length)].id, from: 0, len: 2048 } : null; }, run: (c, a) => A.beside.sound('audio', soundOf(a)) },
  { id: 'audio.place', whyNot: (c, a) => !isAudio(c) ? 'Choose an AUDIO track' : takeOf(a.id) ? (clips(c).length < 256 ? 'This take is not audio' : 'A track holds 256 clips') : 'There is no such take', writes: ['tracks.*.clips', 'scenes', 'sections'], needs: audNeeds, args: { id: 'int', at: 'num?' }, label: 'PUT THE TAKE ON THE TRACK', icon: 'plus', when: (c, a) => { const t = takeOf(a.id); return isAudio(c) && !!t && t.kind === 'AUDIO' && clips(c).length < 256; },
    tip: (c, a) => { const t = takeOf(a.id); return t ? 'Put ' + t.name + ' (' + fmtSecs(t.frames, t.rate) + ') on the track, after its last clip' : 'Put a take of the pool on the track, after its last clip'; },
    gen: (c, r) => { const ts = (M.takes || []).filter(t => t.kind === 'AUDIO'); return ts.length ? { id: ts[rnd(r, ts.length)].id } : null; }, run: (c, a) => place(c, a.id, a.at) },
  { id: 'audio.clip', whyNot: c => clips(c).length ? 'This track has clips 1 to ' + clips(c).length : 'This track has no clips of sound', writes: [], needs: audNeeds, args: { k: 'int' }, label: 'A CLIP', icon: 'mAUDIO', when: (c, a) => !!clips(c)[a.k], tip: (c, a) => { const cl = clips(c)[a.k], t = cl && takeOf(cl.media); return cl ? 'Choose the clip on ' + fmtStep(cl.at || 0) + (t ? ', ' + t.name : '') : 'Choose a clip of the track to work on'; },
    gen: (c, r) => clips(c).length ? { k: rnd(r, clips(c).length) } : null, run: (c, a) => { if (st().clip !== a.k) st().sel = null; st().clip = a.k; } },
  { id: 'audio.value', whyNot: c => clipOf(c) ? 'A clip has no such setting' : 'Choose a clip first', needs: audNeeds, args: { key: 'str' }, label: 'A CLIP SETTING', noIcon: 'a field', when: (c, a) => !!clipOf(c) && !!CLIPF[a.key], tip: (c, a) => (CLIPF[a.key] || [])[5] || 'Turn one setting of the clip',
    value: { path: (c, a) => ['tracks', c.t, 'clips', st().clip, a.key], step: 1,
      also: (c, a, v) => { const l = fitted(c, [O.set(['tracks', c.t, 'clips', st().clip, a.key], v)]); return l.length > 0 && l.slice(1); } },
    gen: (c, r) => { const keys = Object.keys(CLIPF), key = keys[rnd(r, keys.length)], f = CLIPF[key]; return clipOf(c) ? { key, value: key === 'gain' ? -6 + rnd(r, 12) : f[1] + rnd(r, Math.min(64, f[2] - f[1] + 1)) * f[4] } : null; } },
  { id: 'audio.select', whyNot: 'Choose a clip first', writes: [], needs: audNeeds, args: { from: 'int', to: 'int' }, label: 'SELECT', icon: 'ruler', when: c => hasTake(c), tip: 'Drag across the waveform to select', gen: (c, r) => { const n = takeFrames(clipOf(c)); if (!n) return null; const a = rnd(r, n); return { from: a, to: Math.min(n, a + 1 + rnd(r, 48000)) }; },
    run: (c, a) => { const n = takeFrames(clipOf(c)), x = clamp(Math.min(a.from, a.to), 0, n), y = clamp(Math.max(a.from, a.to), 0, n); st().sel = y > x ? [x, y] : null; } },
  { id: 'audio.selectAll', whyNot: c => isAudio(c) ? 'Choose a clip first' : 'Choose an AUDIO track', writes: [], needs: audNeeds, args: {}, label: 'SELECT ALL', short: 'ALL', icon: 'check', when: c => hasTake(c), tip: 'Select the whole take', gen: () => ({}), run: c => { st().sel = [0, takeFrames(clipOf(c))]; } },
  { id: 'audio.selectNone', whyNot: 'Nothing is selected', writes: [], needs: c => audNeeds(c) || ['audio.selectAll', {}], args: {}, label: 'SELECT NOTHING', short: 'NONE', icon: 'del', when: () => !!st().sel, tip: 'Clear the selection', gen: () => ({}), run: () => { st().sel = null; } },
  { id: 'audio.edit', outside: 'the engine works out the recording', writes: ['tracks.*.clips', 'scenes', 'sections'], args: { op: 'str' }, label: (c, a) => a.op || 'EDIT', short: (c, a) => a.op, icon: (c, a) => (TOOLS.find(x => x.op === a.op) || { icon: 'pencil' }).icon,
    when: (c, a) => { const t = TOOLS.find(x => x.op === a.op); return !!t && hasTake(c) && (!t.sel || selOk()); }, whyNot: 'Select part of the waveform first',
    tip: (c, a) => { const t = (TOOLS.find(x => x.op === a.op) || {}).tip; return typeof t === 'function' ? t() : t || ''; }, needs: () => ['audio.selectAll', {}], gen: (c, r) => ({ op: TOOLS[rnd(r, TOOLS.length)].op }), run: (c, a) => edit(c, a.op) },
  { id: 'audio.gain', writes: [], needs: audNeeds, args: { value: 'num' }, label: 'GAIN BY', noIcon: 'a field', tip: 'What GAIN changes the selection by, in dB', get: () => st().gain, gen: (c, r) => ({ value: -12 + rnd(r, 24) }), run: (c, a) => { st().gain = clamp(+a.value || 0, -48, 24); } },
  { id: 'audio.stretchBy', writes: [], needs: audNeeds, args: { value: 'num' }, label: 'STRETCH BY', noIcon: 'a field', tip: 'How many times longer STRETCH makes the selection, 1.5 to 1000', get: stretchBy, gen: (c, r) => ({ value: 2 + rnd(r, 15) }), run: (c, a) => { st().by = clamp(Math.round((+a.value || 8) * 2) / 2, 1.5, 1000); } },
  { id: 'audio.window', writes: [], needs: audNeeds, args: { value: 'int' }, label: 'STRETCH WINDOW', noIcon: 'a choice', tip: 'How smooth STRETCH is. SHORT keeps some of the movement; LONG melts it into one wash', get: () => st().window ?? 1,
    gen: (c, r) => ({ value: rnd(r, WINDOWS.length) }), run: (c, a) => { st().window = clamp(a.value | 0, 0, WINDOWS.length - 1); } },
  { id: 'audio.fx', writes: [], needs: audNeeds, args: { value: 'int' }, label: 'THE EFFECT', noIcon: 'a choice', tip: 'What APPLY renders in: one of the track\'s inserts by its place, from 0, or -1, its EQ', get: () => st().fx | 0,
    gen: (c, r) => ({ value: rnd(r, (c.tr.inserts || []).length + 1) - 1 }), run: (c, a) => { st().fx = Math.max(-1, a.value | 0); } },
  { id: 'audio.effect', outside: 'the engine works out the recording', writes: ['tracks.*.clips', 'scenes', 'sections'], needs: c => audNeeds(c) || ['audio.fx', { value: -1 }], args: {}, label: 'APPLY THE EFFECT', short: 'APPLY', icon: 'bake', when: c => { const ins = (c.tr.inserts || [])[st().fx]; return hasTake(c) && (st().fx === -1 || !!(ins && ins.type !== 'OFF')); },
    whyNot: 'Set that insert on the track first (MIX), then apply it', tip: () => 'Render ' + fxSrc(st().fx | 0) + ' into the selection (or the take), as it sounds', gen: () => ({}),
    run: c => { const k = st().fx | 0, effect = k === -1 ? { eq: c.tr.eq || {} } : (c.tr.inserts || [])[k]; return edit(c, 'EFFECT', { effect }); } },
  { id: 'audio.trim', writes: ['tracks.*.clips', 'scenes', 'sections'], needs: c => audNeeds(c) || (selOk() ? null : ['audio.selectAll', {}]), args: {}, label: 'TRIM TO THE SELECTION', short: 'TRIM', icon: 'ruler', when: c => hasTake(c) && selOk(), whyNot: 'Select part of the waveform first', tip: 'The clip plays the selection only (the take is kept whole)', gen: () => ({}),
    run: c => { const [a, b] = /** @type {[number, number]} */ (st().sel), T = ['tracks', c.t, 'clips', st().clip]; return fitted(c, [O.set(T.concat('from'), a), O.set(T.concat('len'), b - a)]); } },
  { id: 'audio.untrim', whyNot: c => !isAudio(c) ? 'Choose an AUDIO track' : clipOf(c) ? 'The clip plays its whole take already' : 'Choose a clip first', writes: ['tracks.*.clips', 'scenes', 'sections'], needs: c => audNeeds(c) || ['audio.trim', {}], args: {}, label: 'PLAY THE WHOLE TAKE', short: 'WHOLE', icon: 'jump', when: c => { const cl = clipOf(c); return !!cl && ((cl.from || 0) > 0 || (cl.len || 0) > 0); }, tip: 'The clip plays its whole take again', gen: () => ({}),
    run: c => { const T = ['tracks', c.t, 'clips', st().clip]; return fitted(c, [O.set(T.concat('from'), 0), O.set(T.concat('len'), 0)]); } },
  { id: 'audio.recIn', writes: [], needs: audNeeds, args: { value: 'int' }, label: 'PUNCH IN', noIcon: 'a field', tip: 'The bar the recording starts on', get: () => st().in, gen: (c, r) => ({ value: 1 + rnd(r, 16) }), run: (c, a) => { st().in = clamp(a.value | 0, 1, 999); if (st().out && st().out <= st().in) st().out = st().in + 1; } },
  { id: 'audio.recOut', writes: [], needs: audNeeds, args: { value: 'int' }, label: 'PUNCH OUT', noIcon: 'a field', tip: 'The bar it stops on (OFF: when you press STOP)', get: () => st().out, gen: (c, r) => ({ value: rnd(r, 16) }), run: (c, a) => { st().out = a.value > 0 ? clamp(a.value | 0, st().in + 1, 999) : 0; } },
  { id: 'audio.recCount', writes: [], needs: audNeeds, args: { value: 'int' }, label: 'COUNT IN', noIcon: 'a field', tip: 'Bars of click before the punch in', get: () => st().count, gen: (c, r) => ({ value: rnd(r, 5) }), run: (c, a) => { st().count = clamp(a.value | 0, 0, 4); } },
  { id: 'audio.record', outside: 'it listens to a microphone', needs: c => isAudio(c) ? null : ['track.mode', { v: 3 }], args: { from: 'num?', to: 'num?', count: 'int?', loop: 'bool?' }, label: 'RECORD', short: 'RECORD', icon: 'rec', when: (c, a) => !recNo(c, a), whyNot: recNo,
    examples: [{ say: 'record the third bar and the fourth, round and round', args: { from: 2, to: 4, loop: true } }],
    tip: (_c, a) => a.loop ? 'Record bars ' + ((a.from ?? 0) + 1) + ' to ' + a.to + ' round and round until STOP. Each time round is a take' : 'Count in ' + st().count + ' bar' + (st().count === 1 ? '' : 's') + ', then record from bar ' + st().in + (st().out ? ' to bar ' + st().out : ' until STOP'), gen: () => ({}),
    run: async (c, a) => {
      M.transport.mode = 'SONG'; // (a recording goes along the song, not into the part that goes round)
      const record = () => M.audioRecord(c.t, a.from ?? st().in - 1, a.from != null ? (a.loop ? -1 : a.to ?? -1) : st().out ? st().out - 1 : -1, a.count ?? st().count);
      const ok = await M.mic.start('take', record, c.t);
      if (ok === 'cancelled') return false;
      if (ok === 'denied') { Host.say(window.S88L10n.t('recording-there-is-no-microphone-here-or')); return false; }
      if (ok && a.loop) turning({ from: a.from, to: a.to, began: false, waited: 0, prev: -1, told: false });
      if (a.from == null || !ok) Host.say(ok ? (st().count ? 'Counting in' : 'Recording') : 'No room to record');
      return ok;
    } },
  { id: 'audio.recStop', whyNot: 'Nothing is being recorded', needs: () => ['audio.record', {}], args: {}, label: 'STOP RECORDING', short: 'STOP', icon: 'stop', when: () => !!(M.audioRec && M.audioRec.state > 0), tip: 'Stop: the take goes on the track from the punch in', gen: () => ({}), run: () => { M.audioRecStop(); M.stop(); } },
]);
// ---------------------------------------------------------------- the waveforms, from the engine, kept by take and width
/** @type {Map<string, { data: number[] | null }>} */
const peaks = new Map();
/** @param {number} id @param {number} from @param {number} to @param {number} cols @returns {number[] | null} */
function peaksOf(id, from, to, cols) {
  const k = id + ':' + from + ':' + to + ':' + cols, p = peaks.get(k);
  if (p) return p.data;
  peaks.set(k, { data: null });
  if (peaks.size > 64) peaks.delete(/** @type {string} */ (peaks.keys().next().value));
  Promise.resolve(M.audioPeaks(id, from, to, cols)).then(d => { if (Array.isArray(d)) peaks.set(k, { data: d }); });
  return null;
}
// what the page's drawing reads
A.audioParts = { rateOf, TOOLS, st, takeOf, fmtStep, fmtSecs, CLIPF, peaksOf };
})();
