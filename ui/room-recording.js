// RECORDINGS, as a room: one row of recordings on the song's bars. Clips are moved, trimmed, slid, split, looped, faded and
// turned round on the picture of their sound; the microphone or the line is recorded, once or round and round, and the best of
// each take is swiped into one; a recording's own tempo is found and it keeps to the song's.
// Every edit is a command (clip.*, comp.*, audio.*, loop.monitor), one step of undo. The arithmetic is ui/os/doc/clips.js, the
// sound itself ui/takes.js. Fills S88Rooms.made.recording.
(function () {
'use strict';
const { h, icon } = window.S88Plain, Plain = window.S88Plain, Rooms = window.S88Rooms;
const M = window.S88, C = window.S88C, A = window.S88App, Doc = window.S88Doc, K = window.S88Clips;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), song = () => M.song, r2 = v => Math.round(v * 100) / 100;
const PEAK = 64, RULE = 24, HEAD = 20, LANE = 50, GAP = 8, INK = '#1c1e21', SOFT = '#6d7378', HOT = '#d2330f';
const LANES = ['#3566bf', '#27855a', '#b8740a', '#b83e80', '#7350bd', '#1b7d90', '#a93a38', '#555a60']; // (a take's colour, so its part can be found in the row above)
const MODES = [['FULL', 'Any sound'], ['BEATS', 'Drums'], ['TONES', 'One voice'], ['TEXTURE', 'Soft'], ['REPITCH', 'Like tape']];
let TK = null;
// what stays between visits: how close it is seen, the tool, the grid, how it records
const P = { t: -1, px: 0, x: 0, tool: 'move', snap: 4, cur: 0, mark: -1, comp: '', lane: -1, laneY: 0, solo: -1, input: 'off', round: 0, count: 1, grid: 2, amount: 100 };
const T = { rate: id => { const t = TK.info(id); return t ? t.rate : 48000; }, len: id => { const t = TK.info(id); return t ? t.frames : 0; } };
let clockOf = null, clockNow = null; const clock = () => { if (clockOf !== song()) { clockOf = song(); clockNow = K.clock(clockOf, M.tempoMap ? M.tempoMap(clockOf) : null); } return clockNow; };
const here = c => !!TK.info(c.media), geo = c => (here(c) ? K.geo(c, T, clock()) : null);

// ======================================================================= the picture of a sound: loudest and quietest of every 64 frames
const pics = new Map(); let drawn = () => {};
function peaks(id) {
  const p = pics.get(id); if (p) return p.data;
  const t = TK.info(id); if (!t) return null;
  const e = { data: null }, d = new Float32Array(Math.ceil(t.frames / PEAK) * 2); pics.set(id, e);
  TK.read(id, (x, at) => { for (let i = 0, n = x.length / 2, b = at / PEAK; i < n; ++b) { let lo = 0, hi = 0; for (const z = Math.min(n, i + PEAK); i < z; ++i) { const l = Math.min(x[i * 2], x[i * 2 + 1]), u = Math.max(x[i * 2], x[i * 2 + 1]); if (l < lo) lo = l; if (u > hi) hi = u; } d[b * 2] = lo; d[b * 2 + 1] = hi; } return new Promise(ok => setTimeout(ok, 0)); }) // (a part at a time: the music goes on)
    .then(() => { e.data = d; drawn(); }, () => { pics.delete(id); });
  return null;
}
/** a clip's sound between two pixels, as loud as it is heard: its level and its fades are in the picture. step(x): the song there */
function wave(g, c, G, x0, x1, y, ht, step, W, ink) {
  const d = peaks(c.media), mid = y + ht / 2, amp = ht / 2 * Math.pow(10, (c.gain || 0) / 20), a = Math.max(Math.floor(x0), 0), b = Math.min(Math.ceil(x1), W); g.fillStyle = ink;
  if (!d) { g.fillRect(a, mid, Math.max(0, b - a), 1); return; }
  const frame = v => { const p = clamp(Math.floor(v / G.len + 1e-9), 0, G.loops - 1), u = clamp(v - p * G.len, 0, G.len); return c.rev ? G.from + G.len - u : G.from + u; };
  const fi = c.fadeIn || 0, fo = c.fadeOut || 0, all = G.len * G.loops; let v0 = G.at(step(a)), f0 = frame(v0);
  for (let x = a; x < b; ++x) {
    const v1 = G.at(step(x + 1)), f1 = frame(v1); let p = Math.floor(Math.min(f0, f1) / PEAK), q = Math.ceil(Math.max(f0, f1) / PEAK), lo = 0, hi = 0; if (q <= p || q - p > all / PEAK / 2) q = p + 1; // (where a loop begins again, not the whole sound at once)
    for (let i = Math.max(0, p), by = Math.max(1, Math.floor((q - p) / 64)); i < q && i * 2 < d.length; i += by) { if (d[i * 2] < lo) lo = d[i * 2]; if (d[i * 2 + 1] > hi) hi = d[i * 2 + 1]; }
    const e = (fi && v0 < fi ? clamp(v0 / fi, 0, 1) : 1) * (fo && all - v0 < fo ? clamp((all - v0) / fo, 0, 1) : 1) * amp, up = clamp(hi * e, 0, ht / 2 - 2), dn = clamp(-lo * e, 0, ht / 2 - 2);
    g.fillRect(x, mid - up, 1, Math.max(1, up + dn)); v0 = v1; f0 = f1;
  }
}
// ---- what a recording says of itself, its attacks and its tempo: found by a worker, once each
const listened = new Map();
function listen(id) {
  if (listened.has(id)) return listened.get(id);
  const p = (async () => {
    const t = TK.info(id), n = Math.min(t.frames, t.rate * 1200), x = new Float32Array(n);
    await TK.read(id, (d, at) => { for (let i = 0; i * 2 < d.length && at + i < n; ++i) { const m = (d[i * 2] + d[i * 2 + 1]) / 2; x[at + i] = Math.abs(m) > 5e-8 ? m : d[i * 2]; } }); // (left and right turned over against each other would be silence)
    const w = new Worker('clip-analysis.js'); try { return await new Promise((ok, no) => { w.onmessage = e => (e.data.error ? no(new Error(e.data.error)) : ok(e.data)); w.onerror = e => no(new Error(e.message || 'it stopped')); w.postMessage({ x, rate: t.rate }, [x.buffer]); }); } finally { w.terminate(); }
  })();
  listened.set(id, p); p.catch(() => listened.delete(id)); return p;
}
/** the browser's input, by its own name for it */
async function openInput(id) { await M.audioInput(false); if (M.start) M.start(); return !!await M.audioInput(true, id && id !== 'any' ? id : undefined); }

async function room(el, g) {
  await Rooms.need('room-recording.css'); if (!window.S88Takes) await Rooms.need('takes.js'); TK = window.S88Takes; await TK.ready();
  let gone = false, W = 0, HT = 0, drag = null, rec = null, inputs = [], heardSelf = false, asked = 0, was = false;
  const say = t => { status.textContent = t; };
  // ======================================================================= the row, and its commands
  const rows = () => song().tracks.map((t, i) => (t.mode === 4 ? i : -1)).filter(i => i >= 0), track = () => song().tracks[P.t], isRow = () => !!track() && track().mode === 4;
  const clips = () => (isRow() ? track().clips || [] : []), comps = () => (isRow() && track().comps) || [], comp = () => comps().find(c => c.id === P.comp) || null;
  const sel = () => (A.U.audio && A.U.audio.clip != null ? A.U.audio.clip : -1), pickClip = k => { A.U.audio = { sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1, ...(A.U.audio || {}), clip: k }; }, chosen = () => clips()[sel()] || null;
  const color = () => g.color(P.t), snapped = s => (P.snap ? Math.round(s / P.snap) * P.snap : s);
  /** a command on this row. how: { merge, history, label } */
  function run(id, args, how) { const n = Doc.errors.length, ok = C.exec(id, args || {}, { at: { track: P.t }, ...(how || {}) }) !== false; if (!ok && Doc.errors.length > n) say('That can’t be done here'); draw(); return ok; }
  const ready = () => { const c = chosen(); if (!c) { say('Choose a clip first'); return null; } if (c.comp) { say('This is made of takes. Choose their parts below it, or make it one clip'); return null; } if (!here(c)) { say('This recording is not here'); return null; } return c; };
  const act = {
    split() { if (ready()) run('clip.split', { at: snapped(P.cur) }); }, copy() { if (ready()) run('clip.dup', P.snap ? { grid: P.snap } : {}); }, blend() { if (ready()) run('clip.crossfade'); },
    remove() { const c = ready(); if (!c) return; if (P.mark >= 0 && c.marks && c.marks[P.mark]) { const i = P.mark; P.mark = -1; run('clip.unmark', { i }); } else run('clip.remove'); },
    rev() { if (ready()) run('clip.reverse'); }, mute() { if (ready()) run('clip.mute'); },
    nudge(d) { const c = ready(); if (c) run('clip.move', { at: Math.max(0, c.at + d) }, { merge: 'clip-nudge:' + P.t }); },
    turn(key, d, id) { const c = ready(); if (c) run('clip.set', { set: { [key]: (c[key] || 0) + d } }, { merge: id + P.t }); },
    pick(d) { const n = clips().length; if (!n) return; pickClip(clamp(sel() + d, 0, n - 1)); P.mark = -1; const c = chosen(), G = geo(c); show(c.at); draw(); panel(); say((c.name || (TK.info(c.media) || {}).name || 'Recording') + ', bar ' + where(c.at) + (G ? ' to ' + where(G.end) : '')); },
    mark(f) { const c = ready(); if (!c) return; const G = geo(c), at = f != null ? f : G.from + G.at(P.cur) % G.len; if (run('clip.mark', f != null ? { frame: f } : { at: P.cur })) P.mark = ((chosen() || {}).marks || []).findIndex(m => Math.abs(m[0] - at) < 2); draw(); },
  };
  const where = s => { const b = Math.floor(s / 16 + 1e-6), q = Math.floor((s - b * 16) / 4 + 1e-6); return b + 1 + (q > 0 ? '.' + (q + 1) : ''); };
  /** something found by listening, done to the clip that was chosen when it began, wherever it is by then */
  async function hear(fn) { const c = ready(), t = P.t; if (!c) return; say('Listening'); try { const a = await listen(c.media), k = clips().indexOf(c); if (gone || P.t !== t) return; if (k < 0) return say('The clip changed. Try again'); pickClip(k); fn(c, a); panel(); } catch (e) { say('That could not be heard: ' + (e && e.message || e)); } }
  const inside = (c, hits) => { const G = geo(c), l = hits.filter(q => q >= G.from - 1 && q <= G.from + G.len); return l.length > 4000 ? l.filter((_, i) => i % Math.ceil(l.length / 4000) === 0) : l; };
  /** a mode that keeps attacks wants to know where they are: found by itself, not a step of undo */
  async function attacks() { const c = chosen(), t = P.t; if (!c || c.comp || !here(c) || c.lock === 0 || (c.hits || []).length || !['BEATS', 'FULL'].includes(c.mode || 'FULL')) return; const a = await listen(c.media).catch(() => null), k = clips().indexOf(c); if (!a || k < 0 || P.t !== t) return; const hits = inside(c, a.hits); if (hits.length) run('clip.set', { k, set: { hits } }, { history: false }); }
  const sure = a => (a.tempo.sure < 0.4 ? ', but check it by ear' : '');
  const tempo = {
    find: () => hear((c, a) => { if (!a.tempo) return say('It has no steady tempo. Set it by hand'); run('clip.fit', { bpm: a.tempo.bpm, down: a.tempo.down, hits: inside(c, a.hits) }); say('It is at ' + a.tempo.bpm.toFixed(1) + sure(a) + '. Now it keeps to the song'); }),
    by: m => { const c = ready(), bpm = c && (c.bpm || 120) * m; if (!c) return; if (bpm < 20 || bpm > 300) return say('A tempo is 20 to 300'); run('clip.fit', { bpm }, { label: 'CLIP TEMPO' }); },
    straight: () => hear((c, a) => { if (c.rev) return say('Turn it forwards first'); if (run('clip.straighten', { grid: P.grid, amount: P.amount, hits: inside(c, a.hits) })) say('Its notes are on the grid'); }),
  };
  const takes = {
    quiet() { if (P.solo >= 0) takes.solo(P.solo); },
    solo(k) { const c = comp(); if (!c) return; P.solo = P.solo === k ? -1 : k; run('comp.audition', { id: c.id, ...(P.solo < 0 ? {} : { lane: P.solo }) }, { history: false }); say(P.solo < 0 ? 'The parts you chose play' : c.lanes[k].name + ' plays alone'); panel(); },
    choose(lane, from, to) { takes.quiet(); run('comp.choose', { id: P.comp, lane, ...(from == null ? {} : { from, to }) }); },
    make(len, label) { takes.quiet(); if (run('comp.make', { name: 'Takes ' + (comps().length + 1), ...(len ? { len } : {}) }, label ? { label } : {})) { const l = comps(); if (l.length) { P.comp = l[l.length - 1].id; P.lane = 0; P.laneY = 0; pickClip(-1); const c = l[l.length - 1]; if (W && c.len * P.px < W * 0.5) { P.px = W * 0.7 / c.len; P.x = Math.max(0, c.at - W * 0.15 / P.px); } } panel(); draw(); } },
    async one() {
      const c = comp(), t = P.t; if (!c) return; takes.quiet(); say('Making it one clip');
      try { const all = new Map(); for (const l of c.lanes) if (!all.has(l.media)) all.set(l.media, await TK.whole(l.media)); const f = K.flatten(c, T, clock(), m => all.get(m)); if (!f) return say('These takes were recorded at different rates, so they can’t be one clip'); const id = await TK.add({ name: c.name, rate: f.rate, bpm: c.bpm }, f.data); if (!(id > 0)) return say('There is no room for it'); if (gone || P.t !== t || !comp()) return; run('comp.flatten', { id: c.id, media: id }); P.comp = ''; panel(); say('One clip now. Undo brings the takes back'); } catch (e) { say('That did not work: ' + (e && e.message || e)); }
    },
    remove() { const c = comp(); if (!c) return; takes.quiet(); P.comp = ''; run('comp.remove', { id: c.id }); },
  };
  // ======================================================================= a row, a file, a recording
  function go(t) { takes.quiet(); P.t = t; pickClip(clips().length ? 0 : -1); P.mark = P.lane = -1; P.laneY = 0; P.comp = (comps()[0] || { id: '' }).id; g.U.t = A.U.track = t; }
  function addRow() { const n = song().tracks.length; g.act('track.add', { mode: 4 }); if (song().tracks.length === n) return false; go(song().tracks.length - 1); g.paint(); return true; }
  async function files(list, at) {
    const good = [...list].filter(f => /^audio\//.test(f.type) || /\.(wav|aif|aiff|mp3|m4a|aac|ogg|oga|flac|opus|webm)$/i.test(f.name)); if (!good.length) return say('That is not a sound file'); if (!isRow() && !addRow()) return say('The song is full');
    const t = P.t; let s = Math.max(0, at), got = 0, bad = '';
    for (const f of good) { say('Loading ' + f.name); try { const id = await TK.fromFile(f); if (gone || P.t !== t) return; if (!run('clip.add', { clip: { media: id, at: s, lock: 0, bpm: song().bpm, name: String(f.name).replace(/\.[^.]*$/, '').slice(0, 40) } })) break; got++; const e = geo(chosen()).end; s = P.snap ? Math.ceil(e / P.snap - 1e-6) * P.snap : e; } catch (e) { bad = String(e && e.message || e); } }
    say(bad || (got > 1 ? got + ' files added' : got ? 'Added' : '')); TK.sync(); if (got === 1 && geo(chosen()).end > S(W)) all(); g.paint();
  }
  /** what can be recorded from. Their names are only given once one has been allowed */
  async function look() { try { inputs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.label); } catch { inputs = []; } }
  async function input(id) { P.input = id; if (id === 'off') { if (heardSelf) await self(); await M.audioInput(false); return panel(); } const ok = await openInput(id); if (!ok) { P.input = 'off'; say('There is no microphone here, or it was not allowed'); } else await look(); if (!gone) panel(); else M.audioInput(false); return ok; }
  const self = () => Promise.resolve(C.exec('loop.monitor')).then(() => { heardSelf = !!M.looper.monitor; if (heardSelf && P.input === 'off') { P.input = 'any'; look(); } panel(); });
  async function record() {
    if (rec) return stop(); if (!isRow() && !addRow()) return; const from = Math.floor(P.cur / 16), to = P.round ? from + P.round : -1, bars = g.bars();
    if (from >= bars) return say('The song ends at bar ' + bars + '. Start earlier'); if (to > bars) return say('The song ends before that. Start earlier, or go round fewer bars');
    if (g.playing()) C.exec('transport.stop'); takes.quiet(); if (P.input === 'off' && !await input('any')) return;
    rec = { t: P.t, from, to, clips: clips().length, on: false, waited: 0, late: 0, prev: -1, armed: false }; M.transport.mode = 'SONG';
    const ok = await C.exec('audio.record', { from, count: P.count }, { at: { track: P.t } }); if (!ok) { rec = null; panel(); return say('It can’t record here'); }
    say(P.count ? 'Counting in' : 'Recording'); panel();
  }
  const stop = () => { C.exec('audio.recStop'); if (g.playing()) C.exec('transport.stop'); };
  /** round and round: once the last bar is reached the engine is told where to go at its end, which it does to the sample */
  function round() {
    const r = rec; if (r.to < 0 || !g.playing()) return; const bar = (M.heardSteps ? M.heardSteps() : 0) / 16 % g.bars();
    if (r.prev >= 0 && (bar < r.prev - 0.3 || (r.prev < r.from - 0.05 && bar >= r.from - 0.05))) r.armed = false;
    if (!r.armed && r.on && bar >= r.to - 1 + 0.05 && bar < r.to - 0.02) { r.armed = true; M.locate({ bar: r.from }); } r.prev = bar;
  }
  /** it is over when the engine says so, its clip is in the song and its sound is known here */
  function watch() {
    const r = rec; if (!r) return; round(); const a = M.audioRec || {}; if (a.state === 2 && !r.on) { r.on = true; say('Recording'); }
    if (a.state !== 0 || a.armed || !(r.on || r.waited++ > 200)) return;
    const l = song().tracks[r.t] ? song().tracks[r.t].clips || [] : []; if (l.length <= r.clips && r.late++ < 120) return; if (l.some(c => !here(c)) && r.late++ < 600) return;
    rec = null; if (gone || P.t !== r.t) return; let k = -1; l.forEach((c, i) => { if (Math.abs(c.at - r.from * 16) < 1e-6 && (k < 0 || c.media > l[k].media)) k = i; }); if (l.length <= r.clips) k = -1; pickClip(k);
    if (k >= 0 && r.to > 0 && (l[k].passes || []).length) { takes.make((r.to - r.from) * 16, 'RECORD TAKES'); const n = comp(); if (n) say(n.lanes.length + ' takes. Swipe over the best of each'); } else say(k >= 0 ? 'Recorded' : 'Nothing was recorded'); TK.sync(); g.goBar(r.from); g.paint();
  }
  // ======================================================================= the drawing
  const cv = h('canvas', { tabindex: 0, 'data-k': 'rec.view', role: 'application', 'aria-label': 'Recordings on the song’s bars. Square brackets choose a clip, arrows move it and turn its level, S splits, D copies, R turns it round, X blends, 0 silences, Delete takes it away. With takes, up and down choose one and Enter uses it here' });
  const none = h('div', { class: 'none rec-none' }), view = h('div', { class: 'fill rec-view' }, cv, none), status = h('span', { class: 'rec-say', role: 'status' }), bar = h('div', { class: 'rbar' }), mods = h('div', { class: 'rec-mods', 'data-scroll': 'rec' });
  const X = s => (s - P.x) * P.px, S = x => P.x + x / P.px, coarse = () => matchMedia('(pointer: coarse)').matches;
  const clipH = () => (comp() ? clamp(HT * 0.36, 84, 170) : Math.max(80, HT - RULE - 12)), laneTop = () => RULE + 5 + clipH() + GAP, laneRoom = () => { const k = comp(); return k ? Math.max(0, k.lanes.length * LANE - (HT - laneTop() - 4)) : 0; };
  const end = () => Math.max(g.bars() * 16, ...clips().map(c => { const G = geo(c); return G ? G.end : c.at + 16; })), show = s => { if (s < P.x || s > S(W) - 4) P.x = Math.max(0, s - W / P.px * 0.2); };
  const zoom = (f, x = W / 2) => { const s = S(x); P.px = clamp(P.px * f, 0.3, 3000); P.x = Math.max(0, s - x / P.px); draw(); }, all = () => { P.x = 0; P.px = clamp(W / (end() + 2), 0.3, 3000); draw(); };
  const draw = drawn = () => { if (!asked && !gone) asked = requestAnimationFrame(() => { asked = 0; if (!gone) picture(); }); };
  /** where a frame of a clip is on the song */
  const spot = (c, G, f) => (G.lock ? c.at + G.beat(f) - G.beat(G.from) : G.place(f - G.from));
  function picture() {
    const r = view.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (r.width < 10) return; const first = !P.px; W = r.width; HT = r.height; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(HT * d)) { cv.width = Math.round(W * d); cv.height = Math.round(HT * d); } if (first) { P.px = W / Math.min(end() + 2, W < 640 ? 64 : 256); }
    const c2 = cv.getContext('2d'); c2.setTransform(d, 0, 0, d, 0, 0); c2.fillStyle = '#fbfbfa'; c2.fillRect(0, 0, W, HT); c2.font = '600 12px "Avenir Next", system-ui, sans-serif'; c2.textBaseline = 'middle';
    // the song's bars, its parts along the top
    let step = 16; while (step * P.px < 46) step *= 2; const fine = [0.25, 0.5, 1, 2, 4, 16].find(q => q * P.px > 9) || step, songEnd = g.bars() * 16;
    for (let s = Math.floor(P.x / fine) * fine; X(s) < W; s += fine) { c2.fillStyle = Math.abs(s / 16 - Math.round(s / 16)) < 1e-6 ? '#c6cccc' : s % 4 ? '#eff1f1' : '#e3e7e7'; c2.fillRect(Math.round(X(s)), RULE, 1, HT); }
    c2.fillStyle = '#e9ecec'; c2.fillRect(0, 0, W, RULE); if (X(songEnd) < W) { c2.fillStyle = 'rgba(28,30,33,.09)'; c2.fillRect(Math.max(0, X(songEnd)), 0, W, HT); }
    c2.fillStyle = INK; let last = -99; (song().sections || []).forEach((_, k) => { const x = X(g.secStart(k) * 16); if (x > W || x < -400) return; c2.fillStyle = '#9aa1a1'; c2.fillRect(Math.round(x), 0, 1, RULE); });
    for (let s = Math.floor(P.x / step) * step; X(s) < W; s += step) { const x = X(s); if (x < last + 24) continue; last = x; const k = (song().sections || []).findIndex((_, i) => g.secStart(i) * 16 === s); c2.fillStyle = INK; c2.fillText(String(s / 16 + 1), x + 5, RULE / 2 + 1); if (k >= 0) { const n = g.secName(k), room = Math.min(g.secBars(k) * 16, step) * P.px - 40; let t = n; while (t && c2.measureText(t).width > room) t = t.slice(0, -1); if (t.length > 2 || t === n) { c2.fillStyle = SOFT; c2.fillText(t, x + 12 + c2.measureText(String(s / 16 + 1)).width, RULE / 2 + 1); } } }
    if (rec || P.round) { const a = X((rec ? rec.from : Math.floor(P.cur / 16)) * 16), n = rec ? (rec.to > 0 ? rec.to - rec.from : 0) : P.round; if (n) { c2.fillStyle = 'rgba(210,51,15,.13)'; c2.fillRect(a, 0, n * 16 * P.px, HT); } }
    const top = RULE + 5, ht = clipH(), list = clips(), row = color();
    const short = (t, w) => { if (c2.measureText(t).width <= w) return t; while (t && c2.measureText(t + '…').width > w) t = t.slice(0, -1); return t.length > 1 ? t + '…' : ''; };
    const one = (c, k) => {
      const G = geo(c), x0 = X(c.at), x1 = G ? X(G.end) : X(c.at + 16); if (x1 < 0 || x0 > W) return; const on = k === sel(), kk = c.comp && comps().find(q => q.id === c.comp), lane = kk ? (P.solo >= 0 ? P.solo : (kk.parts.filter(p => kk.at + p.q <= c.at + 0.5).pop() || kk.parts[0]).lane) : 0, col = kk ? LANES[(kk.lanes[lane] || {}).col || 0] : c.col != null ? LANES[c.col] : row, w = Math.max(2, x1 - x0), t = TK.info(c.media);
      c2.globalAlpha = c.mute ? 0.4 : 1; c2.save(); c2.beginPath(); c2.roundRect(x0, top, w, ht, Math.min(9, w / 2)); c2.clip(); c2.fillStyle = '#fff'; c2.fillRect(x0, top, w, ht); c2.globalAlpha *= 0.17; c2.fillStyle = col; c2.fillRect(x0, top, w, ht); c2.globalAlpha = c.mute ? 0.4 : 1; c2.fillRect(x0, top, w, HEAD);
      c2.fillStyle = '#fff'; c2.fillText(short((kk ? kk.lanes[lane].name : c.name || (t && t.name) || 'Not here') + (c.rev ? ', backwards' : '') + (c.pitch ? ', ' + (c.pitch > 0 ? '+' : '') + r2(c.pitch) : '') + (c.loops > 1 ? ', ' + c.loops + ' times' : '') + (c.mute ? ', silent' : ''), Math.min(W, x1) - Math.max(0, x0) - 14), Math.max(6, x0 + 8), top + HEAD / 2 + 1);
      if (G) {
        wave(c2, c, G, x0, x1, top + HEAD, ht - HEAD, S, W, col); for (let p = 1; p < G.loops; ++p) { c2.fillStyle = '#fff'; c2.fillRect(X(G.place(p * G.len + 1e-7)) - 1, top + HEAD, 2, ht); }
        if (on && P.tool === 'warp' && G.loops === 1 && !c.rev) { c2.fillStyle = INK; for (const f of c.hits || []) { const x = X(spot(c, G, f)); if (x > -2 && x < W + 2 && f >= G.from) c2.fillRect(x, top + ht - 9, 1.5, 9); } }
        if (on && G.loops === 1 && !c.rev) (c.marks || []).forEach((m, i) => { const x = X(spot(c, G, m[0])); if (x < x0 - 1 || x > x1 + 1) return; c2.fillStyle = i === P.mark ? HOT : INK; c2.fillRect(x - 0.75, top + HEAD, 1.5, ht); c2.beginPath(); c2.moveTo(x - 6, top + HEAD); c2.lineTo(x + 6, top + HEAD); c2.lineTo(x, top + HEAD + 10); c2.fill(); });
        const fi = c.fadeIn ? X(G.place(c.fadeIn)) : x0, fo = c.fadeOut ? X(G.place(G.len * G.loops - c.fadeOut)) : x1; c2.strokeStyle = INK; c2.lineWidth = 1.5; c2.beginPath(); if (fi > x0 + 2) { c2.moveTo(x0, top + ht); c2.lineTo(fi, top + HEAD); } if (fo < x1 - 2) { c2.moveTo(fo, top + HEAD); c2.lineTo(x1, top + ht); } c2.stroke();
        if (on && !c.comp && w > 40) for (const x of [clamp(fi, x0 + 9, x1 - 9), clamp(fo, x0 + 9, x1 - 9)]) { c2.beginPath(); c2.arc(x, top + HEAD + 9, 6, 0, 7); c2.fillStyle = '#fff'; c2.fill(); c2.strokeStyle = INK; c2.lineWidth = 2; c2.stroke(); }
      }
      c2.restore(); c2.globalAlpha = 1; if (on) { c2.strokeStyle = INK; c2.lineWidth = 2.5; c2.beginPath(); c2.roundRect(x0, top, w, ht, Math.min(9, w / 2)); c2.stroke(); }
    };
    list.forEach((c, k) => { if (k !== sel()) one(c, k); }); if (chosen()) one(chosen(), sel());
    // the takes, one under another; the parts that play are in their colour
    const k = comp(); if (k) {
      c2.save(); c2.beginPath(); c2.rect(0, laneTop(), W, HT); c2.clip();
      k.lanes.forEach((l, i) => {
        const y = laneTop() + i * LANE - P.laneY, c = { media: l.media, at: k.at, from: l.from, len: Math.max(1, T.len(l.media) - l.from), lock: k.lock, bpm: k.bpm }; if (y > HT || y + LANE < laneTop() || !here(c)) return;
        const G = geo(c), a = X(k.at), b = X(Math.min(G.end, k.at + k.len)), hh = LANE - 6, col = LANES[l.col || 0]; c2.save(); c2.beginPath(); c2.roundRect(a, y, Math.max(2, b - a), hh, 8); c2.clip(); c2.fillStyle = '#eceeee'; c2.fillRect(a, y, b - a, hh); wave(c2, c, G, a, b, y, hh, S, W, '#a5acac');
        const lit = (from, to) => { const p = X(k.at + from), q = Math.min(b, X(k.at + to)); if (q <= p) return; c2.save(); c2.beginPath(); c2.rect(p, y, q - p, hh); c2.clip(); c2.fillStyle = '#fff'; c2.fillRect(p, y, q - p, hh); c2.globalAlpha = 0.24; c2.fillStyle = col; c2.fillRect(p, y, q - p, hh); c2.globalAlpha = 1; wave(c2, c, G, p, q, y, hh, S, W, col); c2.restore(); };
        if (P.solo >= 0) { if (P.solo === i) lit(0, k.len); } else k.parts.forEach((p, j) => { if (p.lane === i) lit(p.q, k.parts[j + 1] ? k.parts[j + 1].q : k.len); });
        if (drag && drag.kind === 'swipe' && drag.lane === i && drag.moved) lit(Math.min(drag.a, drag.b), Math.max(drag.a, drag.b));
        c2.restore(); const nx = Math.max(6, a + 6), nw = c2.measureText(l.name).width + 12; c2.fillStyle = col; c2.beginPath(); c2.roundRect(nx, y + 5, nw, 17, 5); c2.fill(); c2.fillStyle = '#fff'; c2.fillText(l.name, nx + 6, y + 14); if (i === P.lane) { c2.strokeStyle = INK; c2.lineWidth = 2; c2.beginPath(); c2.roundRect(a, y, Math.max(2, b - a), hh, 8); c2.stroke(); }
      }); c2.restore();
    }
    c2.fillStyle = INK; c2.fillRect(X(P.cur) - 0.75, 0, 1.5, HT); c2.beginPath(); c2.moveTo(X(P.cur) - 6, 0); c2.lineTo(X(P.cur) + 6, 0); c2.lineTo(X(P.cur), 9); c2.fill();
    if (g.playing()) { const s = (M.heardSteps ? M.heardSteps() : 0) % (g.bars() * 16); c2.fillStyle = HOT; c2.fillRect(X(s) - 1, 0, 2, HT); if (rec && rec.on) { c2.fillStyle = 'rgba(210,51,15,.2)'; c2.fillRect(X(rec.from * 16), top, Math.max(0, X(s) - X(rec.from * 16)), ht); } }
  }
  // ======================================================================= by hand
  function under(x, y) {
    const e = coarse() ? 18 : 7, top = RULE + 5, ht = clipH(); if (y < RULE) return { kind: 'cursor' };
    const k = comp(); if (k && y > laneTop()) { const i = Math.floor((y - laneTop() + P.laneY) / LANE), s = S(x); return i >= 0 && i < k.lanes.length && s >= k.at && s <= k.at + k.len ? { kind: 'swipe', lane: i } : { kind: 'pan' }; }
    if (y < top || y > top + ht) return { kind: 'pan' }; const l = clips(), n = sel(), order = l.map((_, i) => i).sort((a, b) => (a === n ? -1 : b === n ? 1 : b - a));
    for (const i of order) {
      const c = l[i], G = geo(c), x0 = X(c.at), x1 = X(G ? G.end : c.at + 16), on = i === n; if (x < x0 - (on ? e : 0) || x > x1 + (on ? e : 0)) continue; if (!G || c.comp) return { kind: 'clip', i };
      if (on) {
        if (P.tool === 'warp') { if (G.loops > 1 || c.rev) return { kind: 'clip', i }; let best = -1, d = e + 2; (c.marks || []).forEach((m, j) => { const q = Math.abs(X(spot(c, G, m[0])) - x); if (q < d) { d = q; best = j; } }); return best >= 0 ? { kind: 'mark', i, m: best } : { kind: 'spot', i }; }
        const dot = x => clamp(x, x0 + 9, x1 - 9), fi = dot(c.fadeIn ? X(G.place(c.fadeIn)) : x0), fo = dot(c.fadeOut ? X(G.place(G.len * G.loops - c.fadeOut)) : x1), high = y > top + HEAD - 3 && y < top + HEAD + 14 + e / 2; if (high && x1 - x0 > 40) { if (Math.abs(x - fi) < e + 2) return { kind: 'fadeIn', i }; if (Math.abs(x - fo) < e + 2) return { kind: 'fadeOut', i }; }
        const w = Math.min(e, (x1 - x0) / 4 + e / 2); if (x < x0 + w) return { kind: 'start', i }; if (x > x1 - w) return { kind: 'end', i };
      }
      return { kind: P.tool === 'slide' ? 'slip' : 'clip', i };
    }
    return { kind: 'pan' };
  }
  const CURSOR = { cursor: 'text', pan: 'grab', clip: 'move', slip: 'ew-resize', start: 'col-resize', end: 'col-resize', fadeIn: 'pointer', fadeOut: 'pointer', mark: 'ew-resize', spot: 'crosshair', swipe: 'crosshair' }, fingers = new Map(), at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * HT / r.height]; };
  const cursorTo = s => { P.cur = clamp(s, 0, end()); draw(); };
  function down(e) {
    if (e.button) return; e.stopPropagation(); const [x, y] = at(e); cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [x, y]); cv.focus({ preventScroll: true });
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; drag = { kind: 'pinch', d: Math.abs(a[0] - b[0]) || 1, px: P.px, mid: S((a[0] + b[0]) / 2) }; return; }
    const u = under(x, y), s = S(x), c = u.i != null ? clips()[u.i] : null; Plain.dragging = true; drag = { ...u, x, y, s, px0: P.x, y0: P.laneY, was: c, moved: false, key: 'clip-drag:' + Date.now() };
    if (c) { if (sel() !== u.i) P.mark = -1; pickClip(u.i); if (c.comp) P.comp = c.comp; } if (u.kind === 'cursor') cursorTo(snapped(s)); if (u.kind === 'mark') P.mark = u.m;
    if (u.kind === 'swipe') { const k = comp(); P.lane = u.lane; drag.a0 = s - k.at; drag.a = drag.b = clamp(snapped(s) - k.at, 0, k.len); } draw();
  }
  function moved(e) {
    const [x, y] = at(e), D = drag; if (!D) { cv.style.cursor = CURSOR[under(x, y).kind] || ''; return; } if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [x, y]);
    if (D.kind === 'pinch') { if (fingers.size < 2) return; const [a, b] = [...fingers.values()]; P.px = clamp(D.px * (Math.abs(a[0] - b[0]) || 1) / D.d, 0.3, 3000); P.x = Math.max(0, D.mid - (a[0] + b[0]) / 2 / P.px); return draw(); }
    if (!D.moved && Math.abs(x - D.x) < 4 && Math.abs(y - D.y) < 4) return; D.moved = true; const s = S(x), free = e.altKey || e.metaKey, sn = q => (free ? q : snapped(q)), c = D.was;
    if (D.kind === 'pan') { P.x = Math.max(0, D.px0 - (x - D.x) / P.px); P.laneY = clamp(D.y0 - (y - D.y), 0, laneRoom()); return draw(); }
    if (D.kind === 'cursor') return cursorTo(sn(s));
    if (D.kind === 'swipe') { const k = comp(); if (!k) return; D.a = clamp(sn(D.a0 + k.at) - k.at, 0, k.len); D.b = clamp(sn(s) - k.at, 0, k.len); return draw(); }
    if (!c || c.comp || !here(c)) return; const G = geo(c), go1 = (id, args, label) => run(id, { k: sel(), was: c, ...args }, { merge: D.key, ...(label ? { label } : {}) }), by = s - D.s;
    if (D.kind === 'clip') go1('clip.move', { at: Math.max(0, free || !P.snap ? c.at + by : Math.abs(c.at / P.snap - Math.round(c.at / P.snap)) > 1e-6 ? c.at + Math.round(by / P.snap) * P.snap : snapped(c.at + by)) }); // (one that is off the grid keeps its distance from it)
    else if (D.kind === 'start') go1('clip.trim', { start: sn(s) }); else if (D.kind === 'end') go1('clip.trim', { end: sn(s) }); else if (D.kind === 'slip') go1('clip.slip', { by: (c.rev ? 1 : -1) * by * (G.len * G.loops / G.steps) }); else if (D.kind === 'mark') go1('clip.markMove', { i: D.m, at: sn(s) });
    else if (D.kind === 'fadeIn' || D.kind === 'fadeOut') { const len = G.len * G.loops, v = clamp(G.at(clamp(s, c.at, G.end - 1e-9)), 0, len); run('clip.set', { k: sel(), set: D.kind === 'fadeIn' ? { fadeIn: v } : { fadeOut: len - v } }, { merge: D.key, label: 'CLIP FADE' }); }
  }
  function up(e) {
    fingers.delete(e.pointerId); const D = drag; if (!D) return; if (D.kind === 'pinch') { if (!fingers.size) { drag = null; Plain.dragging = false; } return; } drag = null; Plain.dragging = false;
    if (D.kind === 'swipe') { const k = comp(); if (k && D.moved && Math.abs(D.b - D.a) > 0.02) takes.choose(D.lane, D.a, D.b); else if (k) { const p = k.parts.filter(q => q.q <= D.a + 1e-9).pop(), i = k.parts.indexOf(p); if (p && p.lane !== D.lane) takes.choose(D.lane, p.q, k.parts[i + 1] ? k.parts[i + 1].q : k.len); } } // (a press takes the whole part under it)
    else if (!D.moved && D.kind !== 'mark') { cursorTo(snapped(D.s)); if (D.kind === 'pan') { pickClip(-1); P.mark = -1; } }
    if (!D.moved && D.kind !== 'mark' && D.kind !== 'swipe' && !rec) g.goBar(Math.floor(P.cur / 16)); g.paint();
  }
  function twice(e) { const [x, y] = at(e), u = under(x, y); if (u.kind !== 'spot') return; const c = clips()[u.i], G = geo(c); let f = G.from + G.at(S(x)); const near = (c.hits || []).reduce((b, q) => (Math.abs(q - f) < Math.abs(b - f) ? q : b), Infinity); if (Math.abs(near - f) * G.steps / G.len * P.px < 10) f = near; act.mark(Math.round(f)); } // (on an attack, when there is one close by)
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', moved); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('dblclick', twice);
  view.addEventListener('wheel', e => { e.preventDefault(); e.stopPropagation(); if (e.ctrlKey || e.metaKey) return zoom(Math.exp(-e.deltaY * 0.01), at(e)[0]); if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && laneRoom() && at(e)[1] > laneTop()) P.laneY = clamp(P.laneY + e.deltaY, 0, laneRoom()); else P.x = Math.max(0, P.x + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / P.px); draw(); }, { passive: false });
  el.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; view.classList.add('over'); }); el.addEventListener('dragleave', () => view.classList.remove('over')); el.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); view.classList.remove('over'); const r = cv.getBoundingClientRect(); files(e.dataTransfer.files, snapped(Math.max(0, S(e.clientX - r.left)))); });
  function keys(e) {
    if (e.target !== cv || !isRow()) return false; const k = e.key, mod = e.metaKey || e.ctrlKey, step = e.shiftKey ? 16 : P.snap || 0.25; if (mod && k.toLowerCase() === 'd') { act.copy(); return true; } if (mod || e.altKey) return false;
    if (k === 'Delete' || k === 'Backspace') act.remove();
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { const d = k === 'ArrowLeft' ? -step : step, c = chosen(); if (c && P.mark >= 0 && c.marks && c.marks[P.mark]) run('clip.markMove', { i: P.mark, at: spot(c, geo(c), c.marks[P.mark][0]) + d }, { merge: 'mark-nudge' }); else if (c && !c.comp) act.nudge(d); else { cursorTo(P.cur + d); show(P.cur); } }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { const d = k === 'ArrowUp' ? 1 : -1; if (comp() && !(chosen() && !chosen().comp)) { P.lane = clamp(P.lane - d, 0, comp().lanes.length - 1); say(comp().lanes[P.lane].name); const y = P.lane * LANE; P.laneY = clamp(P.laneY, y + LANE - (HT - laneTop() - 4), y); P.laneY = clamp(P.laneY, 0, laneRoom()); draw(); panel(); } else act.turn('gain', d, 'clip-gain:'); }
    else if (k === 'Enter' && comp() && P.lane >= 0) { const c = comp(), q = clamp(P.cur - c.at, 0, c.len), i = c.parts.reduce((a, p, j) => (p.q <= q + 1e-9 ? j : a), 0); takes.choose(P.lane, q >= c.len ? 0 : q, c.parts[i + 1] ? c.parts[i + 1].q : c.len); }
    else if (k === 's') act.split(); else if (k === 'd') act.copy(); else if (k === 'r') act.rev(); else if (k === 'x') act.blend(); else if (k === 'm') act.mark(); else if (k === '0') act.mute(); else if (k === ',') act.turn('pitch', -1, 'clip-pitch:'); else if (k === '.') act.turn('pitch', 1, 'clip-pitch:');
    else if (k === '[') act.pick(-1); else if (k === ']') act.pick(1); else if (k === '+' || k === '=') zoom(1.4, X(P.cur)); else if (k === '-') zoom(1 / 1.4, X(P.cur)); else if (k === 'Home') { cursorTo(0); P.x = 0; } else if (k === 'End') { cursorTo(end()); show(P.cur); } else return false;
    return true;
  }
  // ======================================================================= the controls
  const knob = (id, label, v, o, set) => window.S88Controls.control({ id: 'rec.' + id, label, value: v, done: g.paint, ...o, set });
  const list = (label, items, now, pick, about) => h('label', { title: about }, label, h('select', { class: 'pl-pick', 'data-k': 'rec.' + label, onchange: e => pick(items[e.target.selectedIndex][0]) }, items.map(([v, t]) => h('option', { selected: String(v) === String(now) }, t))));
  const lamp = (label, on, press, l = '#ffd023', about) => h('button', { type: 'button', class: 'lamp', 'data-k': 'rec.' + label, 'aria-pressed': String(!!on), style: { '--l': l }, title: about, onclick: press }, label), big = (label, press, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': 'rec.' + label, title: o.about, disabled: o.off, onclick: press }, o.icon && icon(o.icon, 16), label);
  const text = (label, v, done) => h('label', { class: 'fld' }, h('b', null, label), h('input', { class: 'pl-in', value: v, maxlength: 40, 'data-k': 'rec.' + label, onchange: e => done(e.target.value.trim()) }));
  const level = h('i'), meter = h('div', { class: 'rec-meter', role: 'meter', 'aria-label': 'How loud the input is', 'aria-valuemin': -60, 'aria-valuemax': 0 }, level), time = h('b');
  const recorder = () => { const bar1 = Math.floor(P.cur / 16) + 1; time.textContent = rec ? 'Stop' : 'Record at bar ' + bar1; return h('div', { class: 'rec-go' }, h('button', { type: 'button', class: 'rec-b', 'data-k': 'rec.go', 'aria-pressed': String(!!rec), 'aria-label': rec ? 'Stop recording' : 'Record from bar ' + bar1, onclick: record }, h('span')), h('div', null, time, meter)); };
  const ways = () => [['off', 'None'], ['any', 'The computer’s input'], ...inputs.map(d => [d.deviceId, d.label])];
  function modules() {
    const c = chosen(), k = comp(), out = [], set = (o, label) => (v, id) => run('clip.set', { set: o(v) }, { label, merge: 'rec' + id });
    out.push({ id: 'rec.in', name: 'Record', icon: 'voice', most: 4, sections: [{ w: [2, 3, 4], body: recorder, list: [list('Input', ways(), P.input, input, 'What is recorded: a microphone, or what is plugged in'), list('Takes', [[0, 'One'], [1, 'Round 1 bar'], [2, 'Round 2 bars'], [4, 'Round 4 bars'], [8, 'Round 8 bars']], P.round, v => { P.round = v; draw(); }, 'Go round some bars, a new take each time'), list('Count in', [[0, 'None'], [1, '1 bar'], [2, '2 bars'], [4, '4 bars']], P.count, v => { P.count = v; }), lamp('Hear yourself', heardSelf, self, '#7fe08a', 'Plays the input back to you. Wear headphones')] }] });
    if (c && !c.comp) {
      const rate = T.rate(c.media), all = here(c) ? geo(c) : null, len = all ? all.len * all.loops : rate, most = Math.max(10, Math.min(20000, len / rate * 1000)), ms = v => (v < 1000 ? Math.round(v) + ' ms' : (v / 1000).toFixed(1) + ' s'), cube = v => Math.cbrt(clamp(v, 0, most) / most) * 100, back = v => (v / 100) ** 3 * most; // (short fades want most of the dial)
      const tune = knob('cents', 'Fine tune', ((c.pitch || 0) - Math.round(c.pitch || 0)) * 100, { min: -50, max: 50, def: 0, step: 1, mid: true, format: v => Math.round(v) + ' ct' }, set(v => ({ pitch: Math.round(c.pitch || 0) + v / 100 }), 'TUNE CLIP'));
      const fade = (key, label) => knob(key, label, cube((c[key] || 0) / rate * 1000), { def: 0, format: v => ms(back(v)) }, set(v => ({ [key]: Math.round(back(v) * rate / 1000) }), 'CLIP FADE'));
      out.push({ id: 'rec.clip', name: 'Clip', icon: 'audio', actsW: 84, acts: [lamp('Backwards', c.rev, act.rev)], sections: [{ list: [
        knob('gain', 'Level', c.gain || 0, { min: -60, max: 24, def: 0, step: 0.5, mid: true, format: v => (v > 0 ? '+' : '') + r2(v) + ' dB' }, set(v => ({ gain: v }), 'CLIP GAIN')), knob('pitch', 'Pitch', c.pitch || 0, { min: -24, max: 24, def: 0, step: 1, mid: true, format: v => (v > 0 ? '+' : '') + r2(v) }, set(v => ({ pitch: v }), 'TRANSPOSE CLIP')),
        knob('loops', 'Times', c.loops || 1, { min: 1, max: 16, def: 1, step: 1, format: v => Math.round(v) + (v > 1 ? ' times' : ' time') }, set(v => ({ loops: Math.round(v) }), 'LOOP CLIP')), fade('fadeIn', 'Fade in'), fade('fadeOut', 'Fade out'), tune] }],
        more: () => [{ name: 'This clip', list: [text('Name', c.name || (TK.info(c.media) || {}).name || '', v => { run('clip.set', { set: { name: v } }); g.paint(); }), list('Fade shape', [[0, 'Smooth'], [1, 'Even loudness'], [2, 'Straight']], c.curve || 0, v => { run('clip.set', { set: { curve: v } }); }), lamp('Silent', c.mute, act.mute, '#ff6a55')] }] });
      out.push({ id: 'rec.cut', name: 'Cut', sections: [{ w: [3, 3, 3], body: () => h('div', { class: 'rec-cut' }, big('Split here', act.split, { about: 'Cut it in two at the line' }), big('Copy', act.copy), big('Blend', act.blend, { about: 'Fade it into the clip it meets' }), big('Delete', act.remove, { icon: 'bin' })) }] });
      const lock = c.lock !== 0, soft = c.mode === 'TEXTURE'; out.push({ id: 'rec.tempo', name: 'Tempo', icon: 'loop', sections: [{ list: [list('Speed', [[1, 'Keeps to the song'], [0, 'Its own']], lock ? 1 : 0, v => { run('clip.set', { set: { lock: v } }); attacks(); g.paint(); }), h('div', { class: 'rec-one' }, big('Find its tempo', tempo.find, { about: 'Listens to it, and puts its first beat on a bar' })), knob('bpm', 'Its tempo', c.bpm || 120, { min: 20, max: 300, step: 0.1, format: v => v.toFixed(1), done: () => { attacks(); g.paint(); } }, set(v => ({ lock: 1, bpm: v }), 'CLIP TEMPO'))] }],
        more: () => [{ name: 'What it is', list: [list('Kind of sound', MODES, c.mode || 'FULL', v => { run('clip.set', { set: { mode: v } }, { label: 'WARP MODE' }); attacks(); g.paint(); }), h('div', { class: 'rec-one' }, big('Half', () => tempo.by(0.5)), big('Double', () => tempo.by(2))), soft && knob('grain', 'Size', c.grain || 100, { min: 10, max: 500, def: 100, format: ms }, set(v => ({ grain: v }), 'GRAIN')), soft && knob('flux', 'Scatter', c.flux == null ? 25 : c.flux, { def: 25 }, set(v => ({ flux: v }), 'SCATTER'))] },
          { name: 'Straighten', list: [list('To every', [[4, 'Beat'], [2, 'Half beat'], [1, 'Quarter beat']], P.grid, v => { P.grid = v; }), h('div', { class: 'rec-one' }, big('Straighten', tempo.straight, { about: 'Moves its notes on to the grid' })), knob('amount', 'How far', P.amount, { min: 1, def: 100, format: v => Math.round(v) + '%' }, v => { P.amount = v; }), (c.marks || []).length > 0 && h('div', { class: 'rec-one' }, big('Clear the pins', () => { P.mark = -1; run('clip.unmark'); g.paint(); }))] }] });
      if ((c.passes || []).length) out.push({ el: h('div', { class: 'card rec-tip' }, h('p', null, 'This went round ' + (c.passes.length + 1) + ' times.'), big('Show its takes', () => takes.make())), w: [2, 2, 3] });
    } else if (k) {
      const l = k.lanes[P.lane]; out.push({ id: 'rec.takes', name: 'Takes', most: 4, sections: [{ list: [text('Name', k.name, v => { run('comp.set', { id: k.id, name: v }); g.paint(); }), h('div', { class: 'rec-one' }, big('Make one clip', takes.one, { about: 'The parts you chose, as one recording' })), knob('fade', 'Blend', k.fade, { max: 500, def: 10, format: v => Math.round(v) + ' ms' }, (v, id) => run('comp.set', { id: k.id, fade: v }, { merge: 'rec' + id })), h('div', { class: 'rec-one' }, h('button', { type: 'button', class: 'pl-b', 'aria-label': 'Delete the takes', 'data-k': 'rec.takes.del', onclick: () => { takes.remove(); g.paint(); } }, icon('bin', 16), 'Delete'))] }] });
      if (l) out.push({ id: 'rec.take', name: l.name, most: 4, sections: [{ list: [text('Its name', l.name, v => { run('comp.set', { id: k.id, lane: P.lane, laneName: v }); g.paint(); }), lamp('Hear it alone', P.solo === P.lane, () => takes.solo(P.lane), LANES[l.col || 0]), h('div', { class: 'rec-one' }, big('Use all of it', () => { takes.choose(P.lane); g.paint(); }))] }] });
      else out.push({ el: h('p', { class: 'none' }, 'Swipe over a take to use that part of it.'), w: [2, 2, 99] });
    } else out.push({ el: h('p', { class: 'none' }, clips().length ? 'Choose a clip. Drag it to move it, its ends to trim it, and the dots in its corners to fade it.' : ''), w: [2, 4, 99] });
    return out;
  }
  function panel() { if (gone || Plain.dragging) return; g.keep(() => { mods.replaceChildren(); mods.classList.remove('grid-lay', 'phone', 'beyond'); g.D.lay(mods, modules()); }); }
  const file = h('input', { type: 'file', accept: 'audio/*,.wav,.aif,.aiff,.flac', multiple: true, hidden: true, onchange: e => { files(e.target.files, snapped(P.cur)); e.target.value = ''; } });
  function top() {
    const l = rows(), nm = i => g.nice(song().tracks[i].name); bar.replaceChildren(h('h2', null, isRow() ? nm(P.t) : 'Recordings'),
      l.length > 1 ? h('select', { class: 'pl-pick', 'aria-label': 'Row', 'data-k': 'rec.row', onchange: e => { go(+e.target.value); g.paint(); } }, l.map(i => h('option', { value: i, selected: i === P.t }, nm(i)))) : '',
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'rec.file', onclick: () => file.click() }, icon('plus', 16), 'Add a file'), file, status, h('span', { class: 'sp' }),
      Plain.choice('What a drag does', [['move', 'Move'], ['slide', 'Slide'], ['warp', 'Pin']], P.tool, v => { P.tool = v; P.mark = -1; if (v === 'warp') { attacks(); say('Double-click to pin a place, then drag it'); } else say(v === 'slide' ? 'Drag to move the sound inside its clip' : ''); g.paint(); }),
      h('select', { class: 'pl-pick', 'aria-label': 'Snap to', 'data-k': 'rec.snap', onchange: e => { P.snap = +e.target.value; } }, [[16, 'Bars'], [4, 'Beats'], [1, 'Quarter beats'], [0, 'No grid']].map(([v, t]) => h('option', { value: v, selected: v === P.snap }, t))),
      h('span', { class: 'rec-zoom' }, h('button', { type: 'button', class: 'pl-b', 'aria-label': 'Further', 'data-k': 'rec.out', onclick: () => zoom(1 / 1.6) }, '−'), h('button', { type: 'button', class: 'pl-b', 'aria-label': 'Closer', 'data-k': 'rec.inn', onclick: () => zoom(1.6) }, '+'), h('button', { type: 'button', class: 'pl-b', 'data-k': 'rec.all', onclick: all }, 'All')));
  }
  function empty() {
    const l = rows(); none.hidden = isRow() && clips().length > 0; none.classList.toggle('soft', isRow());
    none.replaceChildren(...(isRow() ? [h('p', null, 'Press Record, or drop a sound file here.')] : [h('p', null, l.length ? g.nice(track().name) + ' plays notes, not recordings.' : 'No row of this song plays recordings yet.'), ...l.map(i => h('button', { type: 'button', class: 'pl-b', onclick: () => { go(i); g.paint(); } }, 'Open ' + g.nice(song().tracks[i].name))), h('button', { type: 'button', class: 'pl-b', 'data-k': 'rec.new', disabled: song().tracks.length >= A.maxTracks(), onclick: addRow }, icon('plus', 16), 'Add a row for recordings')]));
  }
  // ======================================================================= in, round and out
  el.append(bar, view, mods); { const l = rows(), t = g.U.t; if (song().tracks[t] && song().tracks[t].mode === 4) go(t); else if (l.length) go(l.includes(P.t) ? P.t : l[0]); else P.t = t; } P.cur = clamp(P.cur, 0, end());
  const size = new ResizeObserver(() => { draw(); panel(); }); size.observe(view); const takesWere = M.onTakes; const onTakes = M.onTakes = () => { if (takesWere) takesWere(); if (!gone) { draw(); if (!drag) panel(); } };
  const paint = () => { if (drag) return draw(); if (g.U.t !== P.t && song().tracks[g.U.t]) { if (song().tracks[g.U.t].mode === 4) go(g.U.t); else { takes.quiet(); P.t = g.U.t; P.comp = ''; } } if (P.t >= song().tracks.length) P.t = song().tracks.length - 1; if (sel() >= clips().length) pickClip(clips().length - 1); if (P.comp && !comp()) P.comp = ''; if (!P.comp && comps().length) P.comp = comps()[0].id; if (P.lane >= 0 && !comp()) P.lane = -1; top(); empty(); panel(); draw(); };
  const tick = () => {
    if (gone) return; requestAnimationFrame(tick); watch(); const on = g.playing(), a = M.audioRec || {}; if (on || was) draw(); was = on;
    const db = P.input === 'off' ? -60 : clamp(20 * Math.log10(Math.max(a.input || 0, 1e-3)), -60, 0); level.style.transform = `scaleX(${(1 + db / 60).toFixed(3)})`; level.classList.toggle('hot', db > -1); meter.setAttribute('aria-valuenow', Math.round(db));
    if (rec) { const s = Math.floor((a.frames || 0) / (M.sampleRate ? M.sampleRate() : 48000)), t = rec.on ? 'Stop ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : 'Counting in'; if (time.textContent !== t) time.textContent = t; }
    else { const t = 'Record at bar ' + (Math.floor(P.cur / 16) + 1); if (time.textContent !== t) time.textContent = t; }
  };
  paint(); requestAnimationFrame(tick); const lost = TK.lost(song()); if (lost.length) say('Bringing back ' + lost.length + (lost.length > 1 ? ' recordings' : ' recording')); TK.sync(); look().then(() => { if (!gone) panel(); });
  return { paint, keys, close: () => { if (rec) stop(); takes.quiet(); if (heardSelf) C.exec('loop.monitor'); if (P.input !== 'off') { M.audioInput(false); P.input = 'off'; } gone = true; Plain.dragging = false; size.disconnect(); drawn = () => {}; if (M.onTakes === onTakes) M.onTakes = takesWere; } };
}
Rooms.made.recording = room;
})();
