// The Studio's audio clips (docs/machine/recording.md 44.9 to 44.11): the clip page (address over=clips/<track>) and the
// clips drawn on the timeline. Every edit is a function of clip-ops.js sent through the document as one undo step.
// Defines window.S88ClipPage: open(track) close() isOpen() track() at(track) addTrack() timeline(wrap, barWidth) command(words)
(function (root) {
'use strict';
const M = root.S88, Doc = root.S88Doc, O = root.S88Ops, K = root.S88Clips, TK = root.S88Takes, H = () => root.S88SplHome;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), song = () => M.song, say = t => { if (P.out) P.out.textContent = t; else if (H()) H().toast(t); };
const T = { rate: id => { const t = TK.info(id); return t ? t.rate : 48000; }, len: id => { const t = TK.info(id); return t ? t.frames : 0; } };
let clockOf = null, clockNow = null; const C = () => { if (clockOf !== song()) { clockOf = song(); clockNow = K.clock(clockOf, M.tempoMap(clockOf)); } return clockNow; };
const here = c => !!TK.info(c.media), lenOf = c => here(c) ? K.geo(c, T, C()) : null;
const P = { dlg: null, t: 0, sel: -1, px: 12, x: 0, tool: 'move', snap: 1, cur: 0, mark: -1, comp: '', lane: -1, audition: -1, out: null, drag: null, rec: null };
const COL = ['--blue', '--green', '--amber', '--red', '--violet', '--cyan', '--mut', '--ink'];
let css = null; const color = n => { if (!css) css = getComputedStyle(document.documentElement); return css.getPropertyValue(n).trim() || '#1D5BFF'; };

// ======================================================================= the pictures: loudest and quietest of every 64 frames
const PEAK = 64, pics = new Map();
function picture(id) {
  const p = pics.get(id); if (p) return p.data;
  const t = TK.info(id); if (!t) return null;
  const e = { data: null }; pics.set(id, e);
  const d = new Float32Array(Math.ceil(t.frames / PEAK) * 2);
  TK.read(id, (x, at) => { for (let i = 0, n = x.length / 2, b = at / PEAK; i < n; ++b) { let lo = 0, hi = 0; for (const e2 = Math.min(n, i + PEAK); i < e2; ++i) { const l = x[i * 2], r = x[i * 2 + 1]; if (l < lo) lo = l; if (l > hi) hi = l; if (r < lo) lo = r; if (r > hi) hi = r; } d[b * 2] = lo; d[b * 2 + 1] = hi; } return new Promise(ok => setTimeout(ok, 0)); })
    .then(() => { e.data = d; draw(); strips(); }, () => { pics.delete(id); });
  return null;
}
/** a clip's sound in a box: x0.. are pixels, step(px) the song there */
function wave(g, c, G, x0, x1, y, h, step, left, right, ink) {
  const d = picture(c.media); g.fillStyle = ink; const mid = y + h / 2, amp = h / 2 * Math.pow(10, (c.gain || 0) / 20), a = Math.max(Math.floor(x0), left), b = Math.min(Math.ceil(x1), right);
  if (!d) { g.fillRect(a, mid, Math.max(0, b - a), 1); return; }
  const frame = v => { const p = clamp(Math.floor(v / G.len + 1e-9), 0, G.loops - 1), u = clamp(v - p * G.len, 0, G.len); return c.rev ? G.from + G.len - u : G.from + u; };
  const fi = c.fadeIn || 0, fo = c.fadeOut || 0, all = G.len * G.loops; let v0 = G.at(step(a)), f0 = frame(v0);
  for (let x = a; x < b; ++x) {
    const v1 = G.at(step(x + 1)), f1 = frame(v1); let p = Math.floor(Math.min(f0, f1) / PEAK), q = Math.ceil(Math.max(f0, f1) / PEAK), lo = 0, hi = 0; if (q <= p) q = p + 1;
    if (q - p > all / PEAK / 2) q = p + 1;
    const by = Math.max(1, Math.floor((q - p) / 64)); for (let i = Math.max(0, p); i < q && i * 2 < d.length; i += by) { if (d[i * 2] < lo) lo = d[i * 2]; if (d[i * 2 + 1] > hi) hi = d[i * 2 + 1]; }
    const e = (fi && v0 < fi ? clamp(v0 / fi, 0, 1) : 1) * (fo && all - v0 < fo ? clamp((all - v0) / fo, 0, 1) : 1) * amp;
    g.fillRect(x, mid - clamp(hi * e, 0, h / 2), 1, Math.max(1, clamp(hi * e, 0, h / 2) + clamp(-lo * e, 0, h / 2))); v0 = v1; f0 = f1;
  }
}

// ======================================================================= edits
const track = () => song().tracks[P.t], isAudio = () => track() && track().mode === 4, clips = () => (isAudio() ? track().clips || [] : []), comps = () => (track() && track().comps) || [];
const send = (ops, label, merge) => { const ok = Doc.dispatch(ops, { label, ...(merge ? { merge } : {}) }); if (!ok) say('That could not be done.' + (Doc.errors.length ? ' ' + Doc.errors[Doc.errors.length - 1] : '')); draw(); inspect(); return ok; };
/** the track's clips replaced; pick: the clip selected after (the object itself) */
function put(list, label, pick, merge) {
  if (list.length > 256) { say('A track has 256 clips at most.'); return false; }
  const l = list.slice().sort((a, b) => a.at - b.at || 0); if (pick !== undefined) P.sel = pick ? l.indexOf(pick) : -1;
  return send([O.set(['tracks', P.t, 'clips'], l)], label, merge);
}
const change = (k, c, label, merge) => { const l = clips().slice(); l[k] = c; return put(l, label, c, merge); };
const chosen = () => clips()[P.sel] || null;
const own = c => { if (c && c.comp) { say('This part belongs to a comp. Choose its parts in the lanes, or flatten the comp.'); return false; } return true; };
const grid = () => P.snap, snapped = s => (grid() ? Math.round(s / grid()) * grid() : s);
const act = {
  split() { const c = chosen(); if (!c || !own(c)) return c ? 0 : say('Select a clip first.'); const at = snapped(P.cur), l = K.split(c, at, T, C()); if (l.length < 2) return say('Put the cursor inside the clip first.'); const all = clips().filter(x => x !== c).concat(l); put(all, 'SPLIT CLIP', l.find(x => x.at >= at - 1e-6) || l[l.length - 1]); },
  duplicate() { const c = chosen(); if (!c || !own(c)) return; const g = lenOf(c), n = { ...c, at: g ? (grid() ? Math.ceil((g.end - 1e-6) / grid()) * grid() : g.end) : c.at + 16 }; put([...clips(), n], 'DUPLICATE CLIP', n); },
  remove() { const c = chosen(); if (P.mark >= 0 && c && c.marks && c.marks[P.mark]) { const k = P.mark; P.mark = -1; return change(P.sel, K.dropMark(c, k, T, C()), 'REMOVE MARKER'); } if (!c || !own(c)) return; put(clips().filter(x => x !== c), 'DELETE CLIP', null); },
  reverse() { const c = chosen(); if (c && own(c)) change(P.sel, { ...c, rev: c.rev ? 0 : 1 }, 'REVERSE CLIP'); },
  mute() { const c = chosen(); if (c && own(c)) change(P.sel, { ...c, mute: c.mute ? 0 : 1 }, 'MUTE CLIP'); },
  crossfade() {
    const c = chosen(), l = clips(); if (!c || !own(c)) return; if (!here(c)) return;
    const by = l.filter(x => x !== c && here(x) && !x.comp), end = lenOf(c).end; let b = by.filter(x => x.at > c.at && x.at <= end + 0.05).sort((p, q) => p.at - q.at)[0], a = c;
    if (!b) { a = by.filter(x => x.at < c.at && lenOf(x).end >= c.at - 0.05).sort((p, q) => q.at - p.at)[0]; b = c; }
    const r = a && b && K.crossfade(a, b, 20, T, C()); if (!r) return say('A crossfade needs two clips that meet or overlap, with more sound past the join.');
    put(l.map(x => (x === a ? r[0] : x === b ? r[1] : x)), 'CROSSFADE', c === a ? r[0] : r[1]);
  },
  nudge(d) { const c = chosen(); if (c && own(c)) change(P.sel, K.move(c, c.at + d), 'MOVE CLIP', 'clip-nudge:' + P.t); },
  gain(d) { const c = chosen(); if (c && own(c)) change(P.sel, { ...c, gain: clamp((c.gain || 0) + d, -60, 24) }, 'CLIP GAIN', 'clip-gain:' + P.t); },
  pitch(d) { const c = chosen(); if (c && own(c)) change(P.sel, { ...c, pitch: clamp((c.pitch || 0) + d, -48, 48) }, 'TRANSPOSE CLIP', 'clip-pitch:' + P.t); },
  pick(d) { const n = clips().length; if (n) { P.sel = clamp(P.sel + d, 0, n - 1); P.mark = -1; const c = chosen(); show(c.at); draw(); inspect(); } },
  mark() { const c = chosen(); if (!c || !own(c) || !here(c)) return; const g = lenOf(c); if (P.cur <= c.at || P.cur >= g.end) return say('Put the cursor inside the clip first.'); if (c.rev) return say('Markers are set with the clip forwards. Reverse it after.'); const v = g.at(P.cur) % g.len, f = g.from + v, n = K.addMark(c, f, T, C()); P.mark = (n.marks || []).findIndex(m => Math.abs(m[0] - f) < 2); change(P.sel, n, 'ADD MARKER'); },
};
const undo = d => { const l = d > 0 ? Doc.redo() : Doc.undo(); P.sel = Math.min(P.sel, clips().length - 1); if (l) say((d > 0 ? 'Redone: ' : 'Undone: ') + l.toLowerCase()); draw(); inspect(); };

// ---- what the recording says: attacks and tempo, by the worker
const heard = new Map();
function listen(id) {
  if (heard.has(id)) return heard.get(id);
  const p = (async () => {
    const t = TK.info(id), n = Math.min(t.frames, t.rate * 1200), x = new Float32Array(n);
    await TK.read(id, (d, at) => { for (let i = 0; i * 2 < d.length && at + i < n; ++i) x[at + i] = Math.abs(d[i * 2] + d[i * 2 + 1]) > 1e-7 || d[i * 2] === 0 ? (d[i * 2] + d[i * 2 + 1]) / 2 : d[i * 2]; });
    const w = new Worker('clip-analysis.js'); try { return await new Promise((ok, no) => { w.onmessage = e => (e.data.error ? no(new Error(e.data.error)) : ok(e.data)); w.onerror = e => no(new Error(e.message || 'the analysis stopped')); w.postMessage({ x, rate: t.rate }, [x.buffer]); }); } finally { w.terminate(); }
  })();
  heard.set(id, p); p.catch(() => heard.delete(id)); return p;
}
/** runs fn on the clip selected when it began, wherever it is once the answer comes */
async function hear(fn) {
  const c = chosen(), t = P.t; if (!c || !own(c) || !here(c)) return; say('Listening');
  try { const a = await listen(c.media); if (P.t !== t) return; const k = clips().indexOf(c); if (k < 0) return say('The clip changed. Try again.'); P.sel = k; fn(c, a); } catch (e) { say('Not analysed. ' + (e && e.message || e)); }
}
const thin = (c, hits) => { const g = lenOf(c), l = hits.filter(h => h >= g.from - 1 && h <= g.from + g.len); return l.length > 4000 ? l.filter((_, i) => i % Math.ceil(l.length / 4000) === 0) : l; };
const warp = {
  /** a clip fitted to the song in a mode that keeps attacks, and none known: found without being asked for, not a step of the history */
  auto: async () => {
    const c = chosen(), t = P.t; if (!c || !own(c) || !here(c) || c.lock === 0 || (c.hits || []).length || !['BEATS', 'FULL'].includes(c.mode || 'FULL')) return;
    const a = await listen(c.media).catch(() => null), l = (song().tracks[t] || {}).clips || [], k = l.indexOf(c); if (!a || k < 0) return;
    const g = K.geo(c, T, C()), h = a.hits.filter(x => x >= g.from - 1 && x <= g.from + g.len).slice(0, 20000); if (!h.length) return;
    Doc.dispatch([O.set(['tracks', t, 'clips', k, 'hits'], h)], { label: 'FIND ATTACKS', history: false }); if (P.t === t) { draw(); inspect(); }
  },
  hits: () => hear((c, a) => { const h = thin(c, a.hits); if (!h.length) return say('No attacks found.'); change(P.sel, { ...c, hits: h }, 'FIND ATTACKS'); say(h.length + ' attacks.' + (a.tempo ? ' Tempo about ' + a.tempo.bpm.toFixed(2) + ' BPM' + (a.tempo.sure < 0.4 ? ', not sure' : '') + '.' : '')); }),
  tempo: () => hear((c, a) => { if (!a.tempo) return say('No steady tempo found. Set it by hand, or add markers.'); change(P.sel, { ...K.fit(c, a.tempo.bpm, a.tempo.down, T, C()), hits: thin(c, a.hits) }, 'FIT TEMPO'); say(a.tempo.bpm.toFixed(2) + ' BPM' + (a.tempo.sure < 0.4 ? ', not sure: check it by ear' : '') + '. Its first downbeat is on a bar. Half and Double correct a tempo that is out by two.'); }),
  scale: m => { const c = chosen(); if (!c || !own(c) || !here(c)) return; const bpm = (c.bpm || 120) * m; if (bpm < 20 || bpm > 300) return say('A clip is 20 to 300 BPM.'); change(P.sel, { ...c, lock: 1, bpm, marks: [] }, 'CLIP TEMPO'); },
  straight: () => hear((c, a) => { if (c.rev) return say('Straighten the clip forwards. Reverse it after.'); const n = K.straighten({ ...c, hits: c.hits && c.hits.length ? c.hits : thin(c, a.hits) }, P.grid || 2, (P.amount == null ? 100 : P.amount) / 100, T, C()); if (!n) return say('There is nothing to straighten.'); if (!n.mode) n.mode = 'BEATS'; change(P.sel, n, 'STRAIGHTEN'); say(n.marks.length + ' markers, on the grid.'); }),
  clear: () => { const c = chosen(); if (c && own(c)) { P.mark = -1; change(P.sel, K.tidy({ ...c, marks: [] }), 'CLEAR MARKERS'); } },
};

// ======================================================================= comps
const comp = () => comps().find(c => c.id === P.comp) || null;
/** a comp changed, and the clips it plays made again, in one step */
function putComp(c, label, merge) {
  const l = comps().slice(), k = l.findIndex(x => x.id === c.id); if (k < 0) l.push(c); else l[k] = c; P.comp = c.id;
  if (P.sel >= 0 && chosen() && chosen().comp) P.sel = -1;
  const list = clips().filter(x => x.comp !== c.id).concat(K.compClips(c, T, C(), P.audition)).sort((a, b) => a.at - b.at); if (list.length > 256) return say('A track has 256 clips at most.');
  return send([O.set(['tracks', P.t, 'comps'], l), O.set(['tracks', P.t, 'clips'], list)], label, merge);
}
const comping = {
  make() { const c = chosen(); if (!c || !(c.passes || []).length) return say('Select a recording made round a loop.'); const g = lenOf({ ...c, passes: null }), len = c.looped || 16 * Math.max(1, Math.round((g.at ? K.geo({ ...c, len: c.passes[0] - (c.from || 0) }, T, C()).steps : 16) / 16)), n = K.compOf(c, len, T, C(), 'Comp ' + (comps().length + 1)); P.sel = -1; P.audition = -1; P.comp = n.id; return send([O.set(['tracks', P.t, 'comps'], [...comps(), n]), O.set(['tracks', P.t, 'clips'], clips().filter(x => x !== c).concat(K.compClips(n, T, C())).sort((a, b) => a.at - b.at))], 'MAKE COMP'); },
  audition(k) { const c = comp(); if (!c) return; P.audition = P.audition === k ? -1 : k; Doc.dispatch([O.set(['tracks', P.t, 'clips'], clips().filter(x => x.comp !== c.id).concat(K.compClips(c, T, C(), P.audition)).sort((a, b) => a.at - b.at))], { label: 'AUDITION', history: false }); draw(); inspect(); say(P.audition < 0 ? 'The comp plays.' : c.lanes[k].name + ' alone plays.'); },
  async flatten() {
    const c = comp(), t = P.t; if (!c) return; comping.quiet(); say('Flattening');
    try { const all = new Map(); for (const l of c.lanes) if (!all.has(l.media)) all.set(l.media, await TK.whole(l.media)); const f = K.flatten(c, T, C(), m => all.get(m)); if (!f) return say('The lanes have different sample rates, so they cannot be made one sound.'); const id = await TK.add({ name: c.name, rate: f.rate, bpm: c.bpm }, f.data);
      if (!(id > 0)) return say('There is no room for the new sound.'); if (P.t !== t || !comp()) return; const n = { media: id, at: c.at, lock: c.lock, bpm: c.bpm, name: c.name }; P.comp = ''; const l = clips().filter(x => x.comp !== c.id).concat(n).sort((a, b) => a.at - b.at); P.sel = l.indexOf(n);
      send([O.set(['tracks', t, 'comps'], comps().filter(x => x.id !== c.id)), O.set(['tracks', t, 'clips'], l)], 'FLATTEN COMP'); say('One clip now. Undo brings the lanes back.'); } catch (e) { say('Not flattened. ' + (e && e.message || e)); }
  },
  quiet() { if (P.audition >= 0) comping.audition(P.audition); },
  remove() { const c = comp(); if (!c) return; P.audition = -1; P.comp = ''; send([O.set(['tracks', P.t, 'comps'], comps().filter(x => x.id !== c.id)), O.set(['tracks', P.t, 'clips'], clips().filter(x => x.comp !== c.id))], 'DELETE COMP'); },
};

// ======================================================================= files in, tracks, recording
function addTrack() {
  const s = song(); if (s.tracks.length >= (M.MAX_TRACKS || 8)) { say('A song has ' + (M.MAX_TRACKS || 8) + ' tracks at most.'); return -1; }
  const t = M.newTrack(s.tracks.length, { name: 'AUDIO ' + (s.tracks.length + 1), mode: 4, patch: M.patch({}), clips: [] });
  if (!Doc.dispatch([O.set(['tracks'], s.tracks.concat([t])), O.set(['scenes'], (s.scenes || []).map(x => ({ ...x, pats: (x.pats || []).concat([-1]) })))], { label: 'ADD AUDIO TRACK' })) { say('The track could not be added.'); return -1; }
  P.t = s.tracks.length; P.sel = -1; P.comp = ''; if (H()) { H().ui.active_track = P.t; H().render(); } return P.t;
}
const audioTrack = () => isAudio() || addTrack() >= 0;
async function files(list, at) {
  const good = [...list].filter(f => /^audio\//.test(f.type) || /\.(wav|aif|aiff|mp3|m4a|aac|ogg|oga|flac|opus|webm)$/i.test(f.name)); if (!good.length) return say('Drop sound files here.');
  if (!audioTrack()) return; const t = P.t; let s = at, got = 0, bad = '';
  for (const f of good) { say('Loading ' + f.name); try { const id = await TK.fromFile(f), c = { media: id, at: Math.max(0, s), lock: 0, bpm: song().bpm, name: String(f.name).replace(/\.[^.]*$/, '').slice(0, 40) }; if (!song().tracks[t]) return; const l = [...(song().tracks[t].clips || []), c].sort((a, b) => a.at - b.at); P.t = t; if (!put(l, 'ADD AUDIO', c)) return; ++got; s = snapped(lenOf(c).end + (P.snap ? P.snap / 2 - 1e-6 : 0)); } catch (e) { bad = String(e && e.message || e); } }
  say(bad || (got > 1 ? got + ' files added.' : 'Added.')); root.setTimeout(TK.sync, 0); draw(); inspect(); if (H()) H().render();
}
const isPlaying = () => !!(M.transport && M.transport.playing);
async function record(loop) {
  if (P.rec) { M.audioRecStop(); if (isPlaying()) M.stop(); return; }
  if (!audioTrack()) return; comping.quiet();
  const u = H().ui, bar = Math.floor(P.cur / 16); let from = bar, to = -1;
  if (loop) { if (u.loop) { from = Math.floor(u.loop.start_bar); to = Math.max(from + 1, Math.ceil(u.loop.end_bar)); } else { to = from + (P.loopBars || 4); } }
  const all = (song().sections || []).reduce((a, x) => a + (x.bars || 4) * (x.repeat || 1), 0); if (from >= all || to > all) return say('The song ends at bar ' + all + '. Add a section, or put the cursor earlier.');
  if (!(await M.audioInput(true))) return say('There is no microphone to record from, or this page may not use it.');
  await TK.ready(); if (M.start) M.start(); if (isPlaying()) M.stop();
  P.rec = { t: P.t, from, to, clips: clips().length, was: u.loop }; if (loop) u.loop = { kind: 'bar', start_bar: from, end_bar: to, label: 'Bars ' + (from + 1) + ' to ' + to, sec: -1, bar: from, chord: -1 };
  M.transport.mode = 'SONG'; const ok = await M.audioRecord(P.t, from, -1, 1);
  if (!ok) { P.rec = null; return say('Not recording: there is no room, or the track is not an audio track.'); } say(loop ? 'Recording bars ' + (from + 1) + ' to ' + to + ', over and over. Record again to stop.' : 'Recording from bar ' + (from + 1) + ', after a bar of count-in. Record again to stop.'); inspect();
}
/** the recording is over once the engine says so and its clip is in the song */
function recWatch() {
  const r = P.rec; if (!r) return; const a = M.audioRec || {};
  if (a.state === 2) r.on = true; if (r.on && P.out) { const s = Math.floor(a.frames / (M.sampleRate ? M.sampleRate() : 48000)); if (s !== r.said) { r.said = s; P.out.textContent = 'Recording ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); } }
  if (a.state !== 0 || a.armed || !(r.on || r.waited++ > 200)) { r.waited = r.waited || 0; return; }
  const l = song().tracks[r.t] ? song().tracks[r.t].clips || [] : []; if (l.length <= r.clips && (r.late = (r.late || 0) + 1) < 120) return;
  if (l.some(c => !here(c)) && (r.wait = (r.wait || 0) + 1) < 600) return; // (the clip is in the song before the take's length is known here)
  P.rec = null; M.audioInput(false); if (P.t !== r.t) return; let k = -1; l.forEach((c, i) => { if (Math.abs(c.at - r.from * 16) < 1e-6 && (k < 0 || c.media > l[k].media)) k = i; }); P.sel = k;
  if (k >= 0 && r.to > 0 && (l[k].passes || []).length) { const c = l[k], n = K.compOf(c, (r.to - r.from) * 16, T, C(), 'Comp ' + (comps().length + 1)); P.comp = n.id; P.audition = -1; P.sel = -1; send([O.set(['tracks', P.t, 'comps'], [...comps(), n]), O.set(['tracks', P.t, 'clips'], l.filter(x => x !== c).concat(K.compClips(n, T, C())).sort((x, y) => x.at - y.at))], 'RECORD TAKES'); say(n.lanes.length + ' takes. Drag across a lane to use that part of it.'); }
  else say(k >= 0 ? 'Recorded.' : 'Nothing was recorded.'); draw(); inspect(); if (H()) H().render();
}

// ======================================================================= the canvas
const RULE = 22, MARK = 18, LANE = 46, coarse = () => root.matchMedia && root.matchMedia('(pointer: coarse)').matches;
let cv = null, W = 0, HT = 0; const X = s => (s - P.x) * P.px, S = x => P.x + x / P.px;
const clipH = () => (comp() ? Math.max(90, Math.min(170, HT * 0.4)) : Math.max(100, Math.min(320, HT - RULE - 10)));
const bars = () => Math.max(1, (song().sections || []).reduce((a, x) => a + (x.bars || 4) * (x.repeat || 1), 0));
const most = () => Math.max(bars() * 16, ...clips().map(c => (here(c) ? lenOf(c).end : c.at + 16))) + 16;
const show = s => { if (s < P.x || s > S(W) - 4) P.x = Math.max(0, s - W / P.px * 0.2); };
const zoom = (f, x = W / 2) => { const s = S(x); P.px = clamp(P.px * f, 0.4, 3000); P.x = Math.max(0, s - x / P.px); draw(); };
let asked = 0; const draw = () => { if (cv && !asked) asked = requestAnimationFrame(() => { asked = 0; paint(); }); };
function paint() {
  if (!cv) return; const r = cv.parentElement.getBoundingClientRect(), d = devicePixelRatio || 1; css = null;
  if (W !== r.width || HT !== r.height || cv.width !== Math.round(r.width * d)) { W = r.width; HT = r.height; cv.width = Math.round(W * d); cv.height = Math.round(HT * d); }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = color('--bg'); g.fillRect(0, 0, W, HT); g.font = '11px ' + (color('--sans') || 'sans-serif'); g.textBaseline = 'middle';
  // the ruler and the grid
  const ink = color('--ink'), mut = color('--mut'), lineC = color('--line'); let step = 16; while (step * P.px < 48) step *= 2; const fine = [0.25, 0.5, 1, 2, 4, 16].find(q => q * P.px > 9) || step;
  for (let s = Math.floor(P.x / fine) * fine; X(s) < W; s += fine) { g.fillStyle = Math.abs(s / 16 - Math.round(s / 16)) < 1e-6 ? mut : lineC; g.fillRect(Math.round(X(s)), s % step ? RULE : RULE - 6, 1, HT); }
  g.fillStyle = color('--surf'); g.fillRect(0, 0, W, RULE); g.fillStyle = ink; g.fillRect(0, RULE - 1, W, 1); for (let s = Math.floor(P.x / step) * step; X(s) < W; s += step) g.fillText(String(s / 16 + 1), X(s) + 3, RULE / 2);
  const top = RULE + 5, h = clipH(), list = clips();
  const one = (c, k) => {
    const G = lenOf(c), x0 = X(c.at), x1 = G ? X(G.end) : X(c.at + 16); if (x1 < 0 || x0 > W) return; const on = k === P.sel, col = color(COL[c.col != null ? c.col : c.comp ? 4 : P.t % 6]);
    g.globalAlpha = c.mute ? 0.4 : 1; g.fillStyle = color('--surf'); g.fillRect(x0, top, x1 - x0, h); g.fillStyle = col; g.fillRect(x0, top, x1 - x0, MARK); g.save(); g.beginPath(); g.rect(Math.max(0, x0), top, Math.min(W, x1) - Math.max(0, x0), h); g.clip();
    const t = TK.info(c.media); g.fillStyle = c.col === 2 || c.col === 5 || (c.col == null && !c.comp && P.t % 6 === 2) ? '#111' : '#fff'; g.fillText((c.name || (t && t.name) || 'Recording not here') + (c.rev ? ', reversed' : '') + (c.pitch ? ' ' + (c.pitch > 0 ? '+' : '') + c.pitch : '') + (c.loops > 1 ? ' x' + c.loops : ''), Math.max(4, x0 + 5), top + MARK / 2);
    if (G) {
      wave(g, c, G, x0, x1, top + MARK, h - MARK, S, 0, W, ink); for (let p = 1; p < G.loops; ++p) { g.fillStyle = col; g.fillRect(X(G.place(p * G.len + 1e-7)), top + MARK, 1, h); }
      if (on && G.loops === 1 && !c.rev) { const at = f => X(c.lock === 0 ? G.place(f - G.from) : c.at + G.beat(f) - G.beat(G.from)); if (P.tool === 'warp') { g.fillStyle = mut; for (const f of c.hits || []) { const x = at(f); if (x > -2 && x < W + 2 && f >= G.from) g.fillRect(x, top + MARK, 1, 7); } } (c.marks || []).forEach((m, i) => { const x = at(m[0]); if (x < x0 - 1 || x > x1 + 1) return; g.fillStyle = i === P.mark ? color('--red') : color('--amber'); g.fillRect(x - 0.5, top + MARK, 1.5, h); g.beginPath(); g.moveTo(x - 6, top + MARK); g.lineTo(x + 6, top + MARK); g.lineTo(x, top + MARK + 9); g.fill(); }); }
      g.strokeStyle = col; g.lineWidth = 1.5; const fi = c.fadeIn ? X(G.place(c.fadeIn)) : x0, fo = c.fadeOut ? X(G.place(G.len * G.loops - c.fadeOut)) : x1; g.beginPath(); g.moveTo(x0, top + h); g.lineTo(fi, top + MARK); g.moveTo(fo, top + MARK); g.lineTo(x1, top + h); g.stroke();
      if (on && !c.comp) { g.fillStyle = col; for (const x of [Math.max(fi, x0 + 4), Math.min(fo, x1 - 4)]) { g.beginPath(); g.arc(x, top + MARK + 6, 5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.stroke(); } }
    }
    g.restore(); g.globalAlpha = 1; g.strokeStyle = on ? ink : col; g.lineWidth = on ? 2.5 : 1; g.strokeRect(x0, top, x1 - x0, h);
  };
  list.forEach((c, k) => { if (k !== P.sel) one(c, k); }); if (chosen()) one(chosen(), P.sel);
  const k = comp(); if (k) {
    const y0 = top + h + 8, used = q => { let l = k.parts[0].lane; for (const p of k.parts) if (p.q <= q + 1e-9) l = p.lane; return l; };
    k.lanes.forEach((l, i) => {
      const y = y0 + i * LANE - P.laneY, c = { media: l.media, at: k.at, from: l.from, len: Math.max(1, T.len(l.media) - l.from), lock: k.lock, bpm: k.bpm }; if (y > HT || y + LANE < y0 - LANE || !here(c)) return;
      const G = lenOf(c), a = X(k.at), b = X(Math.min(G.end, k.at + k.len)), col = color(COL[l.col || 0]); g.fillStyle = color('--surf'); g.fillRect(a, y, b - a, LANE - 4);
      k.parts.forEach((p, j) => { if (p.lane !== i) return; const e = k.parts[j + 1] ? k.parts[j + 1].q : k.len; g.globalAlpha = 0.3; g.fillStyle = col; g.fillRect(X(k.at + p.q), y, (e - p.q) * P.px, LANE - 4); g.globalAlpha = 1; });
      if (P.drag && P.drag.kind === 'swipe' && P.drag.lane === i) { g.globalAlpha = 0.5; g.fillStyle = col; g.fillRect(X(k.at + Math.min(P.drag.a, P.drag.b)), y, Math.abs(P.drag.b - P.drag.a) * P.px, LANE - 4); g.globalAlpha = 1; }
      wave(g, c, G, a, b, y, LANE - 4, S, 0, W, P.audition < 0 || P.audition === i ? ink : mut); g.strokeStyle = i === P.lane ? ink : col; g.lineWidth = i === P.lane ? 2 : 1; g.strokeRect(a, y, b - a, LANE - 4); g.fillStyle = col; g.fillRect(Math.max(0, a), y, 5, LANE - 4); g.fillStyle = ink; g.fillText(l.name + (P.audition === i ? ', alone' : ''), Math.max(9, a + 9), y + 9); void used;
    });
  }
  if (!isAudio()) { g.fillStyle = mut; g.fillText('This track plays notes. Drop a sound file here, or record, and it goes on a new audio track.', 12, RULE + 40); } else if (!list.length) { g.fillStyle = mut; g.fillText('Drop sound files here, or press Record.', 12, RULE + 40); }
  g.fillStyle = color('--blue'); g.fillRect(X(P.cur) - 0.5, 0, 1.5, HT); if (isPlaying()) { const s = M.heardSteps ? M.heardSteps() : M.transport.posSteps || 0, all = bars() * 16; g.fillStyle = color('--red'); g.fillRect(X(s % all) - 0.5, 0, 1.5, HT); }
}
/** what is under the pointer */
function under(x, y) {
  const e = coarse() ? 18 : 7, top = RULE + 5, h = clipH(); if (y < RULE) return { kind: 'cursor' };
  const k = comp(); if (k && y > top + h + 8) { const i = Math.floor((y - top - h - 8 + P.laneY) / LANE), s = S(x); return i >= 0 && i < k.lanes.length && s >= k.at && s <= k.at + k.len ? { kind: 'swipe', lane: i } : { kind: 'pan' }; }
  if (y < top || y > top + h) return { kind: 'pan' }; const l = clips(), order = l.map((_, i) => i).sort((a, b) => (a === P.sel ? -1 : b === P.sel ? 1 : b - a));
  for (const i of order) {
    const c = l[i], G = lenOf(c), x0 = X(c.at), x1 = X(G ? G.end : c.at + 16); if (x < x0 - (i === P.sel ? e : 0) || x > x1 + (i === P.sel ? e : 0)) continue; if (!G || c.comp) return { kind: 'clip', i };
    if (i === P.sel) {
      if (P.tool === 'warp' && G.loops === 1 && !c.rev) { const at = f => X(c.lock === 0 ? G.place(f - G.from) : c.at + G.beat(f) - G.beat(G.from)); let best = -1, d = e + 2; (c.marks || []).forEach((m, j) => { const q = Math.abs(at(m[0]) - x); if (q < d) { d = q; best = j; } }); if (best >= 0) return { kind: 'mark', i, m: best }; return { kind: 'spot', i }; }
      const fi = Math.max(c.fadeIn ? X(G.place(c.fadeIn)) : x0, x0 + 4), fo = Math.min(c.fadeOut ? X(G.place(G.len * G.loops - c.fadeOut)) : x1, x1 - 4), high = y > top + MARK - 3 && y < top + MARK + 8 + e; if (high && Math.abs(x - fi) < e + 1) return { kind: 'fadeIn', i }; if (high && Math.abs(x - fo) < e + 1) return { kind: 'fadeOut', i };
      const w = Math.min(e, (x1 - x0) / 4 + e / 2); if (x < x0 + w) return { kind: 'start', i }; if (x > x1 - w) return { kind: 'end', i };
    }
    return { kind: P.tool === 'slip' ? 'slip' : 'clip', i };
  }
  return { kind: 'pan' };
}
const CURSOR = { cursor: 'text', pan: 'grab', clip: 'move', slip: 'ew-resize', start: 'col-resize', end: 'col-resize', fadeIn: 'pointer', fadeOut: 'pointer', mark: 'ew-resize', spot: 'crosshair', swipe: 'crosshair' };
const spot = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const fingers = new Map();
function down(e) {
  if (e.button) return; const [x, y] = spot(e); cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [x, y]); cv.focus({ preventScroll: true });
  if (fingers.size === 2) { const [a, b] = [...fingers.values()]; P.drag = { kind: 'pinch', d: Math.abs(a[0] - b[0]) || 1, px: P.px, mid: S((a[0] + b[0]) / 2) }; return; }
  const u = under(x, y), s = S(x), c = u.i != null ? clips()[u.i] : null; P.drag = { ...u, x, y, s, px0: P.x, y0: P.laneY, was: c, list: clips(), moved: false, key: 'clip-drag:' + Date.now() };
  if (u.i != null) { if (P.sel !== u.i) P.mark = -1; P.sel = u.i; if (c.comp) { P.comp = c.comp; } inspect(); }
  if (u.kind === 'cursor') P.cur = Math.max(0, snapped(s)); if (u.kind === 'mark') { P.mark = u.m; } if (u.kind === 'swipe') { const k = comp(); P.lane = u.lane; P.drag.a = P.drag.b = clamp(snapped(s) - k.at, 0, k.len); P.drag.a0 = s - k.at; inspect(); } draw();
}
function moved(e) {
  const [x, y] = spot(e), D = P.drag; if (!D) { cv.style.cursor = CURSOR[under(x, y).kind] || ''; return; } if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [x, y]);
  if (D.kind === 'pinch') { if (fingers.size < 2) return; const [a, b] = [...fingers.values()]; P.px = clamp(D.px * (Math.abs(a[0] - b[0]) || 1) / D.d, 0.4, 3000); P.x = Math.max(0, D.mid - (a[0] + b[0]) / 2 / P.px); draw(); return; }
  if (!D.moved && Math.abs(x - D.x) < 4 && Math.abs(y - D.y) < 4) return; D.moved = true; const s = S(x), free = e.altKey || e.metaKey, sn = q => (free ? q : snapped(q)), c = D.was, base = clips();
  if (D.kind === 'pan') { P.x = Math.max(0, D.px0 - (x - D.x) / P.px); P.laneY = clamp(D.y0 - (y - D.y), 0, laneRoom()); draw(); return; }
  if (D.kind === 'cursor') { P.cur = Math.max(0, sn(s)); draw(); return; }
  if (D.kind === 'swipe') { const k = comp(); D.b = clamp(sn(s) - k.at, 0, k.len); D.a = sn(D.a0 + k.at) - k.at; D.a = clamp(D.a, 0, k.len); draw(); return; }
  if (!c || c.comp || !here(c)) return; let n = c, label = 'MOVE CLIP';
  if (D.kind === 'clip') n = K.move(c, free ? c.at + s - D.s : P.snap && Math.abs(c.at / P.snap - Math.round(c.at / P.snap)) > 1e-6 ? c.at + Math.round((s - D.s) / P.snap) * P.snap : snapped(c.at + s - D.s));
  else if (D.kind === 'start') { n = K.trimStart(c, sn(s), T, C()); label = 'TRIM CLIP'; } else if (D.kind === 'end') { n = K.trimEnd(c, sn(s), T, C()); label = 'TRIM CLIP'; }
  else if (D.kind === 'slip') { const G = lenOf(c); n = K.slip(c, (c.rev ? 1 : -1) * (s - D.s) * (G.len * G.loops / G.steps), T, C()); label = 'SLIP CLIP'; }
  else if (D.kind === 'fadeIn' || D.kind === 'fadeOut') { const G = lenOf(c), all = G.len * G.loops, v = clamp(G.at(clamp(s, c.at, G.end - 1e-9)), 0, all); n = K.tidy(D.kind === 'fadeIn' ? { ...c, fadeIn: Math.min(v, all - (c.fadeOut || 0)) } : { ...c, fadeOut: Math.min(all - v, all - (c.fadeIn || 0)) }); label = 'CLIP FADE'; }
  else if (D.kind === 'mark') { n = K.moveMark(c, D.m, sn(s), T, C()); label = 'MOVE MARKER'; } else return;
  const l = base.slice(); l[P.sel] = n; put(l, label, n, D.key);
}
function up(e) {
  fingers.delete(e.pointerId); const D = P.drag; if (!D) return; if (D.kind === 'pinch') { if (!fingers.size) P.drag = null; return; } P.drag = null;
  if (D.kind === 'swipe') { const k = comp(); if (k && D.moved && Math.abs(D.b - D.a) > 0.02) { const n = K.choose(k, D.lane, D.a, D.b); P.audition = -1; putComp(n, 'CHOOSE TAKE'); } else if (k) { const p = k.parts.filter(q => q.q <= D.a + 1e-9).pop(), i = k.parts.indexOf(p), end = k.parts[i + 1] ? k.parts[i + 1].q : k.len; if (p && p.lane !== D.lane) { P.audition = -1; putComp(K.choose(k, D.lane, p.q, end), 'CHOOSE TAKE'); } } }
  else if (!D.moved && D.kind !== 'cursor' && D.kind !== 'mark') { P.cur = Math.max(0, snapped(D.s)); if (D.kind === 'pan') { P.sel = -1; P.mark = -1; inspect(); } }
  if (D.moved && H()) H().render(); draw();
}
const laneRoom = () => { const k = comp(); return k ? Math.max(0, k.lanes.length * LANE - (HT - RULE - 13 - clipH())) : 0; };
function twice(e) { const [x, y] = spot(e), u = under(x, y); if (u.kind !== 'spot' || !P.dlg) return; const c = clips()[u.i], G = lenOf(c); let f = G.from + G.at(S(x)); const near = (c.hits || []).reduce((b, h) => (Math.abs(h - f) < Math.abs(b - f) ? h : b), Infinity); if (Math.abs(near - f) * G.steps / G.len * P.px < 10) f = near; const n = K.addMark(c, f, T, C()); P.mark = (n.marks || []).findIndex(m => Math.abs(m[0] - Math.round(f)) < 2); change(u.i, n, 'ADD MARKER'); }
function keys(e) {
  if (e.target.closest('input, select')) return; const k = e.key, mod = e.metaKey || e.ctrlKey; let ok = true; const g = P.snap || 0.25;
  if (mod && k.toLowerCase() === 'z') undo(e.shiftKey ? 1 : -1); else if (mod && k.toLowerCase() === 'd') act.duplicate(); else if (mod || e.altKey) ok = false;
  else if (k === 'Delete' || k === 'Backspace') act.remove(); else if (k === ' ' && !e.target.closest('button')) play();
  else if (e.target !== cv) ok = false;
  else if (k === 'ArrowLeft' || k === 'ArrowRight') { const d = (k === 'ArrowLeft' ? -1 : 1) * g * (e.shiftKey ? 16 / g : 1); if (P.mark >= 0 && chosen() && chosen().marks) { const c = chosen(), G = lenOf(c), n = K.moveMark(c, P.mark, c.at + G.beat(c.marks[P.mark][0]) - G.beat(G.from) + d, T, C()); change(P.sel, n, 'MOVE MARKER', 'mark-nudge'); } else if (chosen()) act.nudge(d); else { P.cur = Math.max(0, P.cur + d); show(P.cur); draw(); } }
  else if (k === 'ArrowUp' || k === 'ArrowDown') { const d = k === 'ArrowUp' ? 1 : -1; if (comp() && P.lane >= 0 && !chosen()) { P.lane = clamp(P.lane - d, 0, comp().lanes.length - 1); inspect(); draw(); } else act.gain(d); }
  else if (k === 's') act.split(); else if (k === 'd') act.duplicate(); else if (k === 'r') act.reverse(); else if (k === 'x') act.crossfade(); else if (k === 'm') act.mark(); else if (k === '0') act.mute(); else if (k === ',') act.pitch(-1); else if (k === '.') act.pitch(1); else if (k === '[') act.pick(-1); else if (k === ']') act.pick(1); else if (k === '+' || k === '=') zoom(1.4, X(P.cur)); else if (k === '-') zoom(1 / 1.4, X(P.cur)); else if (k === 'Home') { P.cur = 0; P.x = 0; draw(); }
  else if (k === 'Enter' && comp() && P.lane >= 0) { const c = comp(), q = clamp(P.cur - c.at, 0, c.len), p = c.parts.filter(z => z.q <= q + 1e-9).pop(), i = c.parts.indexOf(p), end = c.parts[i + 1] ? c.parts[i + 1].q : c.len; P.audition = -1; putComp(K.choose(c, P.lane, q, end), 'CHOOSE TAKE'); } else ok = false;
  if (ok) { e.preventDefault(); e.stopPropagation(); }
}
const play = () => { if (isPlaying()) { M.stop(); } else { if (M.start) M.start(); if (M.flush) M.flush(); M.transport.mode = 'SONG'; M.locate({ bar: Math.floor(P.cur / 16) }); M.play(); } };

// ======================================================================= the dialog
const num = (n, l, min, max, step, v, unit = '') => `<label>${l}<input type="number" name="${n}" min="${min}" max="${max}" step="${step}" value="${v}">${unit}</label>`, sel = (n, l, list, v) => `<label>${l}<select name="${n}">${list.map(([a, b]) => `<option value="${a}"${String(a) === String(v) ? ' selected' : ''}>${b}</option>`).join('')}</select></label>`, btn = (a, l, x = '') => `<button type="button" class="btn" data-a="${a}" ${x}>${l}</button>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), r2 = v => Math.round(v * 100) / 100;
const MODES = [['FULL', 'Full mix'], ['BEATS', 'Beats'], ['TONES', 'Tones'], ['TEXTURE', 'Texture'], ['REPITCH', 'As tape']];
/** the panel under the canvas: the clip selected, or the comp's lane */
function inspect() {
  const box = P.dlg && P.dlg.querySelector('[data-panel]'); if (!box) return; const at = document.activeElement, had = at && box.contains(at) ? at.name || (at.dataset.a ? '@' + at.dataset.a : '') : '';
  const c = chosen(), k = comp(); let h = '';
  if (c && !c.comp) {
    const ms = f => r2((f || 0) * 1000 / T.rate(c.media)), t = TK.info(c.media);
    h = `<fieldset><legend>Clip</legend><label>Name<input type="text" name="name" maxlength="40" value="${esc(c.name || (t && t.name) || '')}"></label>${num('gain', 'Gain, dB', -60, 24, 0.5, r2(c.gain || 0))}${num('pitch', 'Transpose, semitones', -48, 48, 'any', r2(c.pitch || 0))}${num('loops', 'Times', 1, 64, 1, c.loops || 1)}
      ${num('fadeIn', 'Fade in, ms', 0, 600000, 1, ms(c.fadeIn))}${num('fadeOut', 'Fade out, ms', 0, 600000, 1, ms(c.fadeOut))}${sel('curve', 'Fade shape', [[0, 'Smooth'], [1, 'Equal power'], [2, 'Straight']], c.curve || 0)}
      ${btn('reverse', 'Reverse', `aria-pressed="${!!c.rev}"`)}${btn('mute', 'Mute', `aria-pressed="${!!c.mute}"`)}${(c.passes || []).length ? btn('comp-make', 'Make a comp') : ''}</fieldset>
      <fieldset><legend>Warp</legend><label class="tick"><input type="checkbox" name="lock"${c.lock !== 0 ? ' checked' : ''}> Follow the song's tempo</label>${num('bpm', 'Its tempo', 20, 300, 0.01, r2(c.bpm || 120))}${btn('half', 'Half')}${btn('double', 'Double')}${sel('mode', 'Mode', MODES, c.mode || 'FULL')}
      ${c.mode === 'TEXTURE' ? num('grain', 'Grain, ms', 10, 500, 1, c.grain || 100) + num('flux', 'Scatter, %', 0, 100, 1, c.flux == null ? 25 : c.flux) : ''}${btn('tempo', 'Find tempo')}${btn('hits', 'Find attacks')}${sel('grid', 'To', [[4, 'Quarters'], [2, 'Eighths'], [1, 'Sixteenths']], P.grid || 2)}${num('amount', 'Strength, %', 1, 100, 1, P.amount == null ? 100 : P.amount)}${btn('straight', 'Straighten')}${btn('mark', 'Marker at the cursor')}${(c.marks || []).length ? btn('clear', 'Clear ' + c.marks.length + ' marker' + (c.marks.length > 1 ? 's' : '')) : ''}</fieldset>`;
  } else if (k) {
    const l = k.lanes[P.lane];
    h = `<fieldset><legend>Comp</legend><label>Name<input type="text" name="comp-name" maxlength="24" value="${esc(k.name)}"></label>${num('comp-fade', 'Crossfade, ms', 0, 500, 1, k.fade)}${btn('flatten', 'Flatten')}${btn('comp-remove', 'Delete comp')}<p class="note">Drag across a lane to use that part of it. Click a lane to use it for the whole part under the pointer.</p></fieldset>
      ${l ? `<fieldset><legend>Lane</legend><label>Name<input type="text" name="lane-name" maxlength="24" value="${esc(l.name)}"></label>${sel('lane-col', 'Colour', ['Blue', 'Green', 'Amber', 'Red', 'Violet', 'Cyan', 'Grey', 'Black'].map((n, i) => [i, n]), l.col || 0)}${btn('audition', 'Hear it alone', `aria-pressed="${P.audition === P.lane}"`)}${btn('lane-all', 'Use all of it')}</fieldset>` : ''}`;
  } else h = '<p class="note">Select a clip. Drag it to move, its edges to trim, the dots at its top corners to fade.</p>';
  box.innerHTML = h; if (had) { const n = had[0] === '@' ? box.querySelector(`[data-a="${had.slice(1)}"]`) : box.querySelector(`[name="${had}"]`); if (n) n.focus({ preventScroll: true }); }
  const q = x => P.dlg.querySelector(x); q('[name=track]').innerHTML = song().tracks.map((t, i) => `<option value="${i}"${i === P.t ? ' selected' : ''}>${i + 1} ${esc(t.name || '')}</option>`).join(''); for (const b of P.dlg.querySelectorAll('[data-a=record], [data-a=takes]')) b.setAttribute('aria-pressed', String(!!P.rec)); for (const b of P.dlg.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === P.tool));
}
function field(e) {
  const n = e.target.name, v = e.target.value, x = Number(v), c = chosen(); if (n === 'track') return at(x); if (n === 'snap') { P.snap = x; return; } if (n === 'grid') { P.grid = x; return; } if (n === 'amount') { P.amount = clamp(x || 100, 1, 100); return; }
  if (n === 'files') { files(e.target.files, P.cur); e.target.value = ''; return; }
  if (n.startsWith('comp-') || n.startsWith('lane-')) { const k = comp(); if (!k) return; const lane = d => ({ ...k, lanes: k.lanes.map((l, i) => (i === P.lane ? { ...l, ...d } : l)) }); return putComp(n === 'comp-name' ? { ...k, name: v || 'Comp' } : n === 'comp-fade' ? { ...k, fade: clamp(x || 0, 0, 500) } : lane(n === 'lane-name' ? { name: v || 'Take' } : { col: x }), 'EDIT COMP'); }
  if (!c || !own(c)) return; if (e.target.type === 'number' && (v === '' || !Number.isFinite(x))) return inspect(); const lim = (lo, hi) => clamp(x, lo, hi), fr = () => Math.max(0, Math.round(x * T.rate(c.media) / 1000)), all = here(c) ? lenOf(c).len * lenOf(c).loops : 0, set = d => change(P.sel, K.tidy({ ...c, ...d }), 'EDIT CLIP');
  if (n === 'name') set({ name: v }); else if (n === 'gain') set({ gain: lim(-60, 24) }); else if (n === 'pitch') set({ pitch: lim(-48, 48) }); else if (n === 'loops') set({ loops: Math.round(lim(1, 64)) });
  else if (n === 'fadeIn') set({ fadeIn: Math.min(fr(), all) }); else if (n === 'fadeOut') set({ fadeOut: Math.min(fr(), all) }); else if (n === 'curve') set({ curve: x }); else if (n === 'mode') { change(P.sel, { ...c, mode: v }, 'WARP MODE'); warp.auto(); }
  else if (n === 'grain') set({ grain: lim(10, 500) }); else if (n === 'flux') set({ flux: lim(0, 100) }); else if (n === 'lock') { set({ lock: e.target.checked ? 1 : 0 }); warp.auto(); } else if (n === 'bpm') { set({ lock: 1, bpm: lim(20, 300) }); warp.auto(); }
}
const BUTTON = { close, record: () => record(false), takes: () => record(true), play, split: act.split, duplicate: act.duplicate, delete: act.remove, crossfade: act.crossfade, reverse: act.reverse, mute: act.mute, undo: () => undo(-1), redo: () => undo(1), in: () => zoom(1.6), out: () => zoom(1 / 1.6), all: () => { P.x = 0; P.px = clamp(W / most(), 0.4, 3000); draw(); }, tempo: warp.tempo, hits: warp.hits, straight: warp.straight, clear: warp.clear, mark: act.mark, half: () => warp.scale(0.5), double: () => warp.scale(2),
  'comp-make': comping.make, 'comp-remove': comping.remove, flatten: comping.flatten, audition: () => comping.audition(P.lane), 'lane-all': () => { const k = comp(); if (k) { P.audition = -1; putComp({ ...k, parts: [{ lane: P.lane, q: 0 }] }, 'CHOOSE TAKE'); } }, add: () => P.dlg.querySelector('[name=files]').click() };
function open(t) {
  if (P.dlg) return at(t); P.t = clamp(t == null ? (H() ? H().ui.active_track | 0 : 0) : t, 0, song().tracks.length - 1); P.sel = -1; P.mark = -1; P.lane = -1; P.laneY = 0; P.audition = -1; P.comp = (comps()[0] || { id: '' }).id;
  const d = P.dlg = document.createElement('dialog'); d.className = 'studio-dialog sheet clip-sheet'; d.setAttribute('aria-label', 'Audio clips');
  d.innerHTML = `<header><h2>Audio clips</h2><label class="tick">Track <select name="track" aria-label="Track"></select></label>${btn('close', 'Close')}</header>
    <div class="clip-tools" role="toolbar" aria-label="Clip tools">${btn('add', 'Add files')}<input type="file" name="files" accept="audio/*,.wav,.aif,.aiff,.flac" multiple hidden>${btn('record', 'Record')}${btn('takes', 'Record takes')}${btn('play', 'Play')}
      <span class="clip-set">${['Move', 'Slip', 'Warp'].map(x => `<button type="button" class="btn" data-tool="${x.toLowerCase()}" aria-pressed="false">${x}</button>`).join('')}</span>${btn('split', 'Split')}${btn('duplicate', 'Duplicate')}${btn('crossfade', 'Crossfade')}${btn('delete', 'Delete')}${btn('undo', 'Undo')}${btn('redo', 'Redo')}
      ${sel('snap', 'Snap', [[16, 'Bar'], [4, 'Beat'], [1, '1/16'], [0.5, '1/32'], [0, 'Off']], P.snap)}<span class="clip-set">${btn('out', '−', 'aria-label="Zoom out"')}${btn('in', '+', 'aria-label="Zoom in"')}${btn('all', 'All', 'aria-label="Show the whole song"')}</span></div>
    <div class="clip-view"><canvas tabindex="0" role="application" aria-label="Clips on the song. Arrow keys move the selected clip, S splits, D duplicates, R reverses, X crossfades, M adds a marker, comma and full stop transpose."></canvas></div>
    <div class="clip-panel" data-panel></div><footer><output role="status"></output></footer>`;
  document.body.append(d); cv = d.querySelector('canvas'); P.out = d.querySelector('output');
  d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tool) { P.tool = b.dataset.tool; P.mark = -1; inspect(); draw(); } else if (BUTTON[b.dataset.a]) BUTTON[b.dataset.a](); });
  d.addEventListener('change', field); d.addEventListener('keydown', e => { keys(e); e.stopPropagation(); }); d.oncancel = e => { e.preventDefault(); close(); };
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', moved); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('dblclick', twice);
  cv.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || e.metaKey) return zoom(Math.exp(-e.deltaY * 0.01), spot(e)[0]); if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && comp() && spot(e)[1] > RULE + clipH()) P.laneY = clamp(P.laneY + e.deltaY, 0, laneRoom()); else P.x = Math.max(0, P.x + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / P.px); draw(); }, { passive: false });
  d.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }); d.addEventListener('drop', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); files(e.dataTransfer.files, snapped(Math.max(0, S(e.clientX - r.left)))); });
  P.size = new ResizeObserver(draw); P.size.observe(cv.parentElement); d.showModal(); inspect(); paint(); P.px = clamp(W / Math.min(most(), 16 * 16), 0.4, 3000); const tick = () => { if (P.dlg !== d) return; recWatch(); if (isPlaying() || P.wasOn) draw(); P.wasOn = isPlaying(); requestAnimationFrame(tick); }; requestAnimationFrame(tick); cv.focus(); if (H()) H().render(); const gone = TK.lost(song()); if (gone.length) say(gone.length + ' recording' + (gone.length > 1 ? 's are' : ' is') + ' not here yet.');
}
function close() { const d = P.dlg; if (!d) return; if (P.rec) record(false); comping.quiet(); P.dlg = null; P.out = null; cv = null; P.size.disconnect(); d.close(); d.remove(); if (H()) H().render(); }
function at(t) { if (!P.dlg || t == null || !song().tracks[t] || t === P.t) return; comping.quiet(); P.t = t; P.sel = -1; P.mark = -1; P.lane = -1; P.laneY = 0; P.comp = (comps()[0] || { id: '' }).id; if (H()) { H().ui.active_track = t; H().render(); } inspect(); draw(); }

// ======================================================================= on the timeline: each audio track's clips across its row
let shown = null;
function strips() { if (shown && shown.wrap.isConnected) timeline(shown.wrap, shown.barW); }
function timeline(wrap, barW) {
  shown = { wrap, barW };
  wrap.querySelectorAll('.lane-row.row-track[data-track]').forEach(row => {
    const t = Number(row.dataset.track), tr = song().tracks[t], body = row.querySelector('.lane-body'); let box = body && body.querySelector(':scope > .tl-clips'); if (!body || !tr || tr.mode !== 4 || !row.classList.contains('mode-arrange')) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('div'); box.className = 'tl-clips'; body.append(box); }
    box.innerHTML = ''; (tr.clips || []).forEach((c, i) => {
      const G = here(c) ? lenOf(c) : null, w = Math.max(3, (G ? G.steps : 16) / 16 * barW), b = document.createElement('button'); b.type = 'button'; b.className = 'tl-clip' + (c.mute ? ' is-muted' : ''); b.style.left = c.at / 16 * barW + 'px'; b.style.width = w + 'px'; const inf = TK.info(c.media); b.title = b.ariaLabel = (c.name || (inf && inf.name) || 'Recording not here') + ', bar ' + (Math.floor(c.at / 16) + 1) + '. Drag to move, click to edit.';
      if (G) { const v = document.createElement('canvas'), n = Math.min(4000, Math.round(w)); v.width = n; v.height = 60; wave(v.getContext('2d'), c, G, 0, n, 0, 60, x => c.at + x / n * G.steps, 0, n, color('--ink')); b.append(v); }
      let from = null; b.onpointerdown = e => { if (e.button) return; e.stopPropagation(); from = { x: e.clientX, moved: false, at: c.at }; b.setPointerCapture(e.pointerId); };
      b.onpointermove = e => { if (!from || c.comp) return; const d = e.clientX - from.x; if (!from.moved && Math.abs(d) < 5) return; from.moved = true; from.at = Math.max(0, Math.round((c.at + d / barW * 16) / (e.altKey ? 0.25 : 1)) * (e.altKey ? 0.25 : 1)); b.style.left = from.at / 16 * barW + 'px'; };
      b.onpointerup = () => { const f = from; from = null; if (f && f.moved) { P.t = t; const n = { ...c, at: f.at }, l = (song().tracks[t].clips || []).map(x => (x === c ? n : x)); Doc.dispatch([O.set(['tracks', t, 'clips'], l.sort((p, q) => p.at - q.at))], { label: 'MOVE CLIP' }); H().render(); b.dataset.moved = '1'; } };
      b.onpointercancel = () => { from = null; b.style.left = c.at / 16 * barW + 'px'; };
      b.onclick = e => { e.stopPropagation(); if (b.dataset.moved) return; open(t); const k = clips().indexOf(c); P.sel = k; if (c.comp) P.comp = c.comp; show(c.at); inspect(); draw(); }; box.append(b);
    });
  });
}

// ======================================================================= the words
const USAGE = 'clips [open <track>] | clips list | clip <n> gain <dB> | pitch <semitones> | rev | mute | mode <beats|tones|texture|full|repitch> | move <bar> | split <bar> | loops <n> | tempo <bpm|find> | straighten | delete';
/** @param {string[]} w words after `clip` or `clips` @returns {string} what to say; throws with the reason */
function command(w, t = H().ui.active_track | 0) {
  const a = String(w[0] || 'open').toLowerCase(); if (a === 'open') { open(w[1] ? Number(w[1]) - 1 : t); return 'The clip page.'; }
  if (P.dlg) t = P.t; P.t = t; const l = clips(); if (!l.length) throw new Error('This track has no audio clips.'); if (a === 'list') return l.map((c, i) => i + 1 + ' ' + (c.name || (TK.info(c.media) || {}).name || 'clip') + ', bar ' + r2(c.at / 16 + 1)).join(' · ');
  const k = Number(a) - 1, c = l[k], v = String(w[1] || '').toLowerCase(), x = Number(w[2]); if (!c) throw new Error('Usage: ' + USAGE); if (c.comp) throw new Error('Clip ' + a + ' belongs to a comp.'); P.sel = k; const need = (lo, hi) => { if (!Number.isFinite(x) || x < lo || x > hi || w[2] == null) throw new Error(v + ' wants a number from ' + lo + ' to ' + hi + '.'); return x; }, set = d => change(k, K.tidy({ ...c, ...d }), 'CLIP ' + v.toUpperCase());
  if (v === 'gain') set({ gain: need(-60, 24) }); else if (v === 'pitch') set({ pitch: need(-48, 48) }); else if (v === 'loops') set({ loops: Math.round(need(1, 64)) }); else if (v === 'rev') act.reverse(); else if (v === 'mute') act.mute(); else if (v === 'delete') act.remove();
  else if (v === 'mode') { const m = String(w[2] || '').toUpperCase(); if (!['BEATS', 'TONES', 'TEXTURE', 'FULL', 'REPITCH'].includes(m)) throw new Error('The modes are beats, tones, texture, full and repitch.'); set({ mode: m }); warp.auto(); } else if (v === 'move') set({ at: (need(1, 9999) - 1) * 16 });
  else if (v === 'split') { P.cur = (need(1, 9999) - 1) * 16; const sn = P.snap; P.snap = 0; act.split(); P.snap = sn; } else if (v === 'tempo') { if (w[2] === 'find') warp.tempo(); else { set({ lock: 1, bpm: need(20, 300) }); warp.auto(); } } else if (v === 'straighten') warp.straight(); else throw new Error('Usage: ' + USAGE);
  return 'Clip ' + a + ': ' + v + (w[2] ? ' ' + w[2] : '') + '.';
}
Doc.listeners.push(() => { if (P.dlg) { P.t = clamp(P.t, 0, song().tracks.length - 1); P.sel = Math.min(P.sel, clips().length - 1); if (P.comp && !comp()) P.comp = (comps()[0] || { id: '' }).id; draw(); } });
{ const was = M.onTakes; M.onTakes = () => { if (was) was(); draw(); strips(); if (P.dlg && !P.drag) inspect(); }; }
root.S88ClipPage = { open, close, at, isOpen: () => !!P.dlg, track: () => P.t, addTrack, timeline, command, USAGE, files, state: P };
})(window);
